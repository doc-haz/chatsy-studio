import fs from 'node:fs'
import path from 'node:path'

import { app } from 'electron'

import { application } from '@application'
import { loggerService } from '@logger'

import {
  computeVaultBinding,
  computeVaultFingerprint,
  isPersistentUnlockModality,
  isUnlockModality,
  TrustedDeviceStore,
  type CurrentAuthorizationDescription,
  type PersistentUnlockModality,
  type PublicCurrentAuthorization,
  type TrustedDeviceAuthorizationSummary,
  type UnlockModality
} from './trustedDevice'
import { createElectronSecretProtector, type OsSecretProtector } from './trustedDeviceStorage'
import {
  assertMasterPassword,
  CredentialVaultError,
  createVaultFile,
  createVaultTrustToken,
  isVaultToken,
  isValidVaultFile,
  MIN_MASTER_PASSWORD_LENGTH,
  openFromToken,
  openString,
  rewrapVaultFile,
  sealString,
  sealToToken,
  unlockVaultFile,
  type VaultFileV1
} from './vaultCore'

const logger = loggerService.withContext('CredentialVault')

export type CredentialVaultStatus = 'uninitialized' | 'locked' | 'unlocked'
export type CredentialVaultUnlockMode = UnlockModality

export interface CredentialVaultPaths {
  readonly vaultFile: string
  readonly backupDir: string
  readonly trustedDeviceDir: string
}

export interface CredentialVaultTestPaths {
  readonly vaultFile: string
  readonly backupDir: string
  readonly trustedDeviceDir?: string
  readonly protector?: OsSecretProtector
  readonly now?: () => Date
}

export interface CredentialVaultPublicStatus {
  readonly status: CredentialVaultStatus
  readonly vaultFile: string
  readonly backupDir: string
  readonly hasVaultFile: boolean
  readonly portable: boolean
  readonly minPasswordLength: number
  readonly lastError?: string
  readonly generation?: number
  readonly updatedAt?: string
  readonly unlockMode: CredentialVaultUnlockMode
  readonly trustedDeviceAvailable: boolean
  readonly trustedDeviceBackend?: string
  readonly trustedDeviceReason?: 'unavailable' | 'insecure_backend' | 'unsupported_platform' | 'not_ready'
  readonly currentAuthorization?: PublicCurrentAuthorization
  readonly trustedDeviceError?: string
}

type VaultListener = (status: CredentialVaultPublicStatus) => void

function isPackaged(): boolean {
  try {
    return Boolean(app?.isPackaged)
  } catch {
    return false
  }
}

function isPortableLayout(): boolean {
  try {
    return Boolean(application.getPath('app.portable.root'))
  } catch {
    return false
  }
}

function defaultPaths(): CredentialVaultPaths {
  try {
    return {
      vaultFile: application.getPath('feature.credentials.vault_file'),
      backupDir: application.getPath('feature.credentials.backup_dir'),
      trustedDeviceDir: application.getPath('feature.credentials.trusted_device_dir')
    }
  } catch {
    try {
      const root = path.join(app.getPath('userData'), 'Credentials')
      return {
        vaultFile: path.join(root, 'vault.json'),
        backupDir: path.join(root, 'backups'),
        trustedDeviceDir: path.join(app.getPath('appData'), 'ChatsyStudio', 'trusted-devices')
      }
    } catch {
      const root = path.resolve(process.cwd(), '.chatsy-test-credentials')
      return {
        vaultFile: path.join(root, 'vault.json'),
        backupDir: path.join(root, 'backups'),
        trustedDeviceDir: path.join(root, 'trusted-devices')
      }
    }
  }
}

/**
 * Process-wide master-password vault manager.
 *
 * The DEK lives in memory only while unlocked and is zeroed on lock/shutdown.
 * The vault file never contains the master password or unwrapped keys.
 * Trusted-device authorizations are stored separately on the host under HOST
 * OS-protected storage and wrap the DEK under a random key plus vault-bound
 * AAD; they are never included in the portable profile or encrypted backups.
 */
export class CredentialVaultManager {
  private pathsOverride: CredentialVaultPaths | null = null
  private testProtector: OsSecretProtector | undefined
  private testClock: (() => Date) | undefined
  private trustedStore: TrustedDeviceStore | null = null
  private vaultFile: VaultFileV1 | null = null
  private fileLoaded = false
  private dek: Buffer | null = null
  private listeners = new Set<VaultListener>()
  private lastError: string | undefined
  private trustedDeviceError: string | undefined
  private activeUnlockMode: UnlockModality = 'always_ask'
  private manualLocked = false

  public getPaths(): CredentialVaultPaths {
    return this.pathsOverride ?? defaultPaths()
  }

  /** Test-only: isolate vault and trusted-device paths without touching the real layout. */
  public configureForTesting(paths: CredentialVaultTestPaths | null): void {
    this.clearDek()
    this.listeners.clear()
    this.vaultFile = null
    this.fileLoaded = false
    this.lastError = undefined
    this.trustedDeviceError = undefined
    this.activeUnlockMode = 'always_ask'
    this.manualLocked = false
    this.trustedStore = null
    this.testProtector = paths?.protector
    this.testClock = paths?.now
    this.pathsOverride = paths
      ? {
          vaultFile: paths.vaultFile,
          backupDir: paths.backupDir,
          trustedDeviceDir: paths.trustedDeviceDir ?? path.join(path.dirname(paths.vaultFile), 'trusted-devices')
        }
      : null
  }

  private now(): Date {
    return this.testClock ? this.testClock() : new Date()
  }

  private getTrustedStore(): TrustedDeviceStore {
    if (!this.trustedStore) {
      this.trustedStore = new TrustedDeviceStore({
        directory: this.getPaths().trustedDeviceDir,
        protector: this.testProtector ?? createElectronSecretProtector(),
        now: this.testClock
      })
    }
    return this.trustedStore
  }

  private readVaultFileFromDisk(): VaultFileV1 | null {
    const { vaultFile } = this.getPaths()
    if (!fs.existsSync(vaultFile)) {
      this.vaultFile = null
      this.fileLoaded = true
      return null
    }
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(vaultFile, 'utf8'))
      if (!isValidVaultFile(parsed)) {
        throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El archivo del almacén de credenciales no es válido')
      }
      this.vaultFile = parsed
      this.fileLoaded = true
      return parsed
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      logger.error('Credential vault file could not be read', error as Error)
      this.vaultFile = null
      this.fileLoaded = true
      return null
    }
  }

  private ensureLoaded(): void {
    if (!this.fileLoaded) this.readVaultFileFromDisk()
  }

  public refreshFromDisk(): void {
    if (this.dek) return
    this.fileLoaded = false
    this.readVaultFileFromDisk()
  }

  public getStatus(): CredentialVaultStatus {
    this.ensureLoaded()
    if (this.dek) return 'unlocked'
    return this.vaultFile ? 'locked' : 'uninitialized'
  }

  private currentAuthorizationDescription(): CurrentAuthorizationDescription {
    if (!this.vaultFile) return { status: 'none' }
    try {
      return this.getTrustedStore().describeCurrent(this.vaultFile, this.now())
    } catch {
      return { status: 'corrupt' }
    }
  }

  private resolveUnlockMode(current: CurrentAuthorizationDescription): CredentialVaultUnlockMode {
    if (this.dek) return this.activeUnlockMode
    if (current.status === 'active' && current.modality) return current.modality
    return 'always_ask'
  }

  public getPublicStatus(): CredentialVaultPublicStatus {
    this.ensureLoaded()
    const paths = this.getPaths()
    const current = this.currentAuthorizationDescription()
    let availability: ReturnType<TrustedDeviceStore['getStatus']>
    try {
      availability = this.getTrustedStore().getStatus()
    } catch {
      availability = { available: false, reason: 'unavailable' }
    }
    return {
      status: this.getStatus(),
      vaultFile: paths.vaultFile,
      backupDir: paths.backupDir,
      hasVaultFile: this.vaultFile !== null,
      portable: isPackaged() && isPortableLayout(),
      minPasswordLength: MIN_MASTER_PASSWORD_LENGTH,
      ...(this.lastError ? { lastError: this.lastError } : {}),
      ...(this.vaultFile ? { generation: this.vaultFile.generation, updatedAt: this.vaultFile.updatedAt } : {}),
      unlockMode: this.resolveUnlockMode(current),
      trustedDeviceAvailable: availability.available,
      ...(availability.backend ? { trustedDeviceBackend: availability.backend } : {}),
      ...(availability.reason ? { trustedDeviceReason: availability.reason } : {}),
      ...(current.status !== 'none' ? { currentAuthorization: current } : {}),
      ...(this.trustedDeviceError ? { trustedDeviceError: this.trustedDeviceError } : {})
    }
  }

  public hasVaultFile(): boolean {
    this.ensureLoaded()
    return this.vaultFile !== null
  }

  public isUnlocked(): boolean {
    return this.dek !== null
  }

  /** True when writes must not fall back to plaintext at rest. */
  public requiresEncryptedSecrets(): boolean {
    if (isPackaged()) return true
    this.ensureLoaded()
    return this.vaultFile !== null
  }

  public onChange(listener: VaultListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit(): void {
    const status = this.getPublicStatus()
    for (const listener of this.listeners) {
      try {
        listener(status)
      } catch (error) {
        logger.warn('Credential vault listener failed', error as Error)
      }
    }
  }

  private persistVaultFile(file: VaultFileV1): void {
    const { vaultFile } = this.getPaths()
    const directory = path.dirname(vaultFile)
    fs.mkdirSync(directory, { recursive: true })
    const temp = `${vaultFile}.tmp-${process.pid}`
    try {
      fs.writeFileSync(temp, JSON.stringify(file, null, 2), { mode: 0o600 })
      fs.renameSync(temp, vaultFile)
    } catch (error) {
      try {
        fs.rmSync(temp, { force: true })
      } catch {
        // Best-effort temp cleanup; the target vault file is never partially written.
      }
      throw error
    }
    try {
      fs.chmodSync(vaultFile, 0o600)
    } catch {
      // chmod is not meaningful on every Windows filesystem; ignore.
    }
  }

  private rotateTrustTokenSync(now: Date): VaultFileV1 {
    if (!this.vaultFile) throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén no está configurado')
    const updated: VaultFileV1 = {
      ...this.vaultFile,
      trust: createVaultTrustToken(),
      updatedAt: now.toISOString(),
      generation: this.vaultFile.generation + 1
    }
    try {
      this.persistVaultFile(updated)
    } catch {
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_PERSISTENCE_FAILED',
        'No se pudo actualizar el estado de confianza del almacén'
      )
    }
    this.vaultFile = updated
    return updated
  }

  /**
   * Rotate the vault trust token and delete host-local authorizations for the
   * previous token. Throws when the vault update cannot be persisted; callers
   * decide whether that must abort the operation (unlock/re-auth) or only be
   * recorded (manual lock must still clear the in-memory DEK).
   */
  private revokeCurrentTrustedAuthorization(now: Date): boolean {
    this.ensureLoaded()
    if (!this.vaultFile) return false
    const store = this.getTrustedStore()
    if (!store.hasAuthorizationForVault(this.vaultFile)) return false
    const previousFingerprint = computeVaultFingerprint(this.vaultFile)
    const previousToken = this.vaultFile.trust?.token
    const previousBinding = previousToken ? computeVaultBinding(previousFingerprint, previousToken) : null
    try {
      this.rotateTrustTokenSync(now)
    } catch (error) {
      // Even when the vault file cannot be updated, delete the old host records
      // so a failed manual lock/revocation cannot leave auto-unlock usable.
      try {
        store.deleteRecordsForFingerprint(previousFingerprint)
        if (previousBinding) store.revoke(previousBinding)
      } catch {
        // Preserve the original failure.
      }
      throw error
    }
    try {
      store.deleteRecordsForFingerprint(previousFingerprint)
    } catch (error) {
      logger.warn('Trusted-device cleanup failed after vault token rotation', error as Error)
    }
    if (previousBinding) {
      try {
        store.revoke(previousBinding)
      } catch (error) {
        // The rotated token already makes the old record cryptographically invalid.
        logger.warn('Corrupt trusted-device record cleanup failed after vault token rotation', error as Error)
      }
    }
    return true
  }

  private createTrustedAuthorization(dek: Buffer, modality: PersistentUnlockModality, now: Date): void {
    if (!this.vaultFile) throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén no está configurado')
    const store = this.getTrustedStore()
    if (!store.getStatus().available) {
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_UNAVAILABLE',
        'El almacenamiento protegido del sistema operativo no está disponible en este equipo'
      )
    }
    const previousFingerprint = computeVaultFingerprint(this.vaultFile)
    const previousToken = this.vaultFile.trust?.token
    const previousBinding = previousToken ? computeVaultBinding(previousFingerprint, previousToken) : null
    const updated = this.rotateTrustTokenSync(now)
    let summary: TrustedDeviceAuthorizationSummary
    try {
      summary = store.createAuthorization(updated, dek, modality, now)
    } catch (error) {
      if (error instanceof CredentialVaultError) throw error
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_PERSISTENCE_FAILED',
        'No se pudo guardar la autorización local en este equipo'
      )
    }
    try {
      store.deleteRecordsForFingerprint(previousFingerprint, summary.id)
    } catch (error) {
      logger.warn('Old trusted-device authorization cleanup failed', error as Error)
    }
    if (previousBinding && previousBinding !== summary.id) {
      try {
        store.revoke(previousBinding)
      } catch (error) {
        logger.warn('Old corrupt trusted-device authorization cleanup failed', error as Error)
      }
    }
  }

  /** Create a new vault and leave it unlocked. Caller runs legacy migration. */
  public initialize(password: string): CredentialVaultPublicStatus {
    this.ensureLoaded()
    if (this.vaultFile) {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El almacén de credenciales ya existe')
    }
    const { file, dek } = createVaultFile(password)
    this.persistVaultFile(file)
    this.vaultFile = file
    this.dek = dek
    this.fileLoaded = true
    this.lastError = undefined
    this.trustedDeviceError = undefined
    this.activeUnlockMode = 'always_ask'
    this.manualLocked = false
    logger.info('Credential vault initialized')
    this.emit()
    return this.getPublicStatus()
  }

  public unlock(password: string, modality: UnlockModality = 'always_ask'): CredentialVaultPublicStatus {
    if (!isUnlockModality(modality)) {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'Modalidad de desbloqueo inválida')
    }
    this.ensureLoaded()
    if (!this.vaultFile) {
      throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén de credenciales aún no se ha configurado')
    }
    const now = this.now()
    if (isPersistentUnlockModality(modality)) {
      let available = false
      try {
        available = this.getTrustedStore().getStatus().available
      } catch {
        available = false
      }
      if (!available) {
        const error = new CredentialVaultError(
          'TRUSTED_DEVICE_UNAVAILABLE',
          'El almacenamiento protegido del sistema operativo no está disponible; usa la contraseña maestra sin recordar en este equipo'
        )
        this.lastError = error.message
        throw error
      }
    }
    let dek: Buffer
    try {
      dek = unlockVaultFile(this.vaultFile, password)
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      logger.warn('Credential vault unlock failed')
      throw error
    }
    try {
      if (isPersistentUnlockModality(modality)) {
        this.createTrustedAuthorization(dek, modality, now)
      } else {
        this.revokeCurrentTrustedAuthorization(now)
      }
    } catch (error) {
      dek.fill(0)
      this.lastError = error instanceof Error ? error.message : 'No se pudo configurar el desbloqueo'
      throw error
    }
    this.clearDek()
    this.dek = dek
    this.activeUnlockMode = modality
    this.manualLocked = false
    this.lastError = undefined
    this.trustedDeviceError = undefined
    logger.info('Credential vault unlocked')
    this.emit()
    return this.getPublicStatus()
  }

  /**
   * Attempt a startup unlock using a host-local trusted-device authorization.
   * Never throws for missing/expired/corrupt/unavailable authorizations; the
   * caller falls back to requesting the master password.
   */
  public tryAutoUnlock(now: Date = this.now()): boolean {
    if (this.manualLocked) return false
    this.ensureLoaded()
    if (this.dek) return true
    if (!this.vaultFile) return false
    try {
      const result = this.getTrustedStore().tryUnlockCurrent(this.vaultFile, now)
      if (!result.ok) {
        this.trustedDeviceError =
          result.reason === 'corrupt' || result.reason === 'invalid'
            ? 'La autorización local de este equipo no es válida o está dañada'
            : undefined
        return false
      }
      this.clearDek()
      this.dek = result.dek
      this.activeUnlockMode = result.modality
      this.lastError = undefined
      this.trustedDeviceError = undefined
      logger.info('Credential vault auto-unlocked from trusted device authorization')
      this.emit()
      return true
    } catch {
      this.trustedDeviceError = 'La autorización local de este equipo no es válida o está dañada'
      return false
    }
  }

  public clearDek(): void {
    if (this.dek) {
      this.dek.fill(0)
      this.dek = null
    }
  }

  public lock(): CredentialVaultPublicStatus {
    this.ensureLoaded()
    const wasUnlocked = this.dek !== null
    this.clearDek()
    this.manualLocked = true
    this.activeUnlockMode = 'always_ask'
    if (wasUnlocked) logger.info('Credential vault locked')
    try {
      this.revokeCurrentTrustedAuthorization(this.now())
      this.trustedDeviceError = undefined
    } catch (error) {
      this.trustedDeviceError = 'No se pudo revocar por completo la autorización local; vuelve a intentarlo'
      logger.warn('Credential vault manual lock could not revoke trusted-device authorization', error as Error)
    }
    if (wasUnlocked || this.listeners.size > 0) this.emit()
    return this.getPublicStatus()
  }

  public changePassword(newPassword: string): CredentialVaultPublicStatus {
    assertMasterPassword(newPassword)
    const dek = this.requireDek()
    this.ensureLoaded()
    if (!this.vaultFile) throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén no está configurado')
    const previousFingerprint = computeVaultFingerprint(this.vaultFile)
    const updated = rewrapVaultFile(this.vaultFile, dek, newPassword, this.now())
    this.persistVaultFile(updated)
    this.vaultFile = updated
    this.activeUnlockMode = 'always_ask'
    this.lastError = undefined
    this.trustedDeviceError = undefined
    try {
      this.getTrustedStore().deleteRecordsForFingerprint(previousFingerprint)
    } catch (error) {
      // The new wrappedKey/salt and rotated trust token already invalidate old records cryptographically.
      logger.warn('Old trusted-device authorization cleanup failed after password change', error as Error)
    }
    logger.info('Credential vault master password changed')
    this.emit()
    return this.getPublicStatus()
  }

  private requireDek(): Buffer {
    this.ensureLoaded()
    if (!this.dek) {
      if (!this.vaultFile) {
        throw new CredentialVaultError(
          'VAULT_UNINITIALIZED',
          'Configura una contraseña maestra para el almacén de credenciales'
        )
      }
      throw new CredentialVaultError('VAULT_LOCKED', 'El almacén de credenciales está bloqueado')
    }
    return this.dek
  }

  /** Internal codec hook: returns the live DEK or throws a typed vault error. */
  public getDekOrThrow(): Buffer {
    return this.requireDek()
  }

  public sealString(plaintext: string, aad: string): string {
    return sealString(this.requireDek(), plaintext, aad)
  }

  public openString(sealed: string, aad: string): string {
    return openString(this.requireDek(), sealed, aad)
  }

  public sealToken(plaintext: string, aad: string): string {
    return sealToToken(this.requireDek(), plaintext, aad)
  }

  public openToken(token: string, aad: string): string {
    return openFromToken(this.requireDek(), token, aad)
  }

  public isVaultToken(value: string): boolean {
    return isVaultToken(value)
  }

  public getVaultFileSnapshot(): VaultFileV1 | null {
    this.ensureLoaded()
    return this.vaultFile
  }

  /** Export the encrypted vault file (wrapped key only) for backup. */
  public exportVaultFileCopy(): string {
    this.ensureLoaded()
    if (!this.vaultFile) throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén no está configurado')
    return JSON.stringify(this.vaultFile, null, 2)
  }

  /** Restore a vault file from an encrypted backup. Keeps the vault locked. */
  public restoreVaultFile(content: string): CredentialVaultPublicStatus {
    let parsed: unknown
    try {
      parsed = JSON.parse(content)
    } catch {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El respaldo del almacén no es válido')
    }
    if (!isValidVaultFile(parsed)) {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El respaldo del almacén no es válido')
    }
    this.clearDek()
    this.persistVaultFile(parsed)
    this.vaultFile = parsed
    this.fileLoaded = true
    this.lastError = undefined
    this.trustedDeviceError = undefined
    this.activeUnlockMode = 'always_ask'
    this.manualLocked = false
    logger.info('Credential vault restored from backup')
    this.emit()
    return this.getPublicStatus()
  }

  public listTrustedDeviceAuthorizations(): TrustedDeviceAuthorizationSummary[] {
    this.ensureLoaded()
    return this.getTrustedStore().list(this.vaultFile, this.now())
  }

  public revokeCurrentTrustedDeviceAuthorization(): CredentialVaultPublicStatus {
    this.ensureLoaded()
    const now = this.now()
    this.revokeCurrentTrustedAuthorization(now)
    if (isPersistentUnlockModality(this.activeUnlockMode)) this.activeUnlockMode = 'always_ask'
    this.trustedDeviceError = undefined
    this.emit()
    return this.getPublicStatus()
  }

  public revokeTrustedDeviceAuthorization(id: string): CredentialVaultPublicStatus {
    this.ensureLoaded()
    const store = this.getTrustedStore()
    const info = store.inspect(id)
    if (!info.exists) return this.getPublicStatus()
    const currentFingerprint = this.vaultFile ? computeVaultFingerprint(this.vaultFile) : null
    const currentToken = this.vaultFile?.trust?.token
    const currentBinding =
      currentFingerprint && currentToken ? computeVaultBinding(currentFingerprint, currentToken) : null
    const matchesCurrent =
      id === currentBinding ||
      (info.vaultFingerprint !== null && currentFingerprint !== null && info.vaultFingerprint === currentFingerprint)
    if (matchesCurrent) {
      if (this.vaultFile) this.revokeCurrentTrustedAuthorization(this.now())
      store.revoke(id)
      if (isPersistentUnlockModality(this.activeUnlockMode)) this.activeUnlockMode = 'always_ask'
    } else {
      store.revoke(id)
    }
    this.trustedDeviceError = undefined
    this.emit()
    return this.getPublicStatus()
  }

  public forgetAllTrustedDeviceAuthorizations(): CredentialVaultPublicStatus {
    this.ensureLoaded()
    const now = this.now()
    let failure: unknown = null
    if (this.vaultFile) {
      try {
        this.rotateTrustTokenSync(now)
      } catch (error) {
        failure = error
      }
    }
    try {
      this.getTrustedStore().forgetAll()
    } catch (error) {
      failure ??= error
    }
    if (failure) {
      throw failure instanceof CredentialVaultError
        ? failure
        : new CredentialVaultError(
            'TRUSTED_DEVICE_PERSISTENCE_FAILED',
            'No se pudieron olvidar todas las autorizaciones locales'
          )
    }
    if (isPersistentUnlockModality(this.activeUnlockMode)) this.activeUnlockMode = 'always_ask'
    this.trustedDeviceError = undefined
    this.emit()
    return this.getPublicStatus()
  }

  public restoreStrictMode(): CredentialVaultPublicStatus {
    this.ensureLoaded()
    const now = this.now()
    this.clearDek()
    this.manualLocked = true
    this.activeUnlockMode = 'always_ask'
    let failure: unknown = null
    if (this.vaultFile) {
      try {
        this.rotateTrustTokenSync(now)
      } catch (error) {
        failure = error
      }
    }
    try {
      this.getTrustedStore().forgetAll()
    } catch (error) {
      failure ??= error
    }
    if (failure) {
      this.trustedDeviceError =
        failure instanceof CredentialVaultError
          ? failure.message
          : 'No se pudo restaurar el modo estricto por completo; vuelve a intentarlo'
      logger.warn('Strict mode cleanup incomplete', failure instanceof Error ? failure : undefined)
    } else {
      this.trustedDeviceError = undefined
    }
    this.emit()
    return this.getPublicStatus()
  }

  public async shutdown(): Promise<void> {
    this.clearDek()
    this.activeUnlockMode = 'always_ask'
    this.listeners.clear()
  }
}

export const credentialVault = new CredentialVaultManager()

export function isCredentialVaultError(error: unknown): error is CredentialVaultError {
  return error instanceof CredentialVaultError
}
