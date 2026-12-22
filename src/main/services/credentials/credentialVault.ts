import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { app } from 'electron'

import { application } from '@application'
import { loggerService } from '@logger'

import {
  computeVaultBinding,
  computeVaultFingerprint,
  isPersistentUnlockModality,
  isUnlockModality,
  readSystemBootId,
  TrustedDeviceStore,
  type CurrentAuthorizationDescription,
  type DeleteFingerprintResult,
  type PersistentUnlockModality,
  type PublicCurrentAuthorization,
  type TemporalObservation,
  type TrustedDeviceAuthorizationSummary,
  type TrustedDeviceUnlockFailureReason,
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
  readonly uptimeSeconds?: () => number
  readonly bootId?: () => string | null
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
  readonly strictMode: boolean
  readonly trustedDeviceAvailable: boolean
  readonly trustedDeviceBackend?: string
  readonly trustedDeviceReason?: 'unavailable' | 'insecure_backend' | 'unsupported_platform' | 'not_ready'
  readonly currentAuthorization?: PublicCurrentAuthorization
  readonly trustedDeviceError?: string
}

type VaultListener = (status: CredentialVaultPublicStatus) => void

interface TrustedAuthorizationRevocationOutcome {
  readonly attempted: boolean
  readonly tokenRotated: boolean
  readonly cleanupOk: boolean
  readonly storeState: DeleteFingerprintResult['directoryState']
  readonly failClosed: boolean
  readonly error?: CredentialVaultError
}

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

function trustedDeviceErrorMessage(reason: TrustedDeviceUnlockFailureReason): string | undefined {
  switch (reason) {
    case 'none':
    case 'expired':
      return undefined
    case 'corrupt':
    case 'invalid':
      return 'La autorización local de este equipo no es válida o está dañada'
    case 'unavailable':
      return 'El almacenamiento protegido del sistema operativo no está disponible en este equipo'
    case 'store_unreadable':
      return 'El directorio de autorizaciones locales no es legible; se requiere la contraseña maestra'
    case 'clock_absent':
      return 'La autorización local no tiene un estado temporal confiable; vuelve a autenticarte con la contraseña maestra'
    case 'clock_corrupt':
      return 'El estado temporal de la autorización local está dañado; se requiere la contraseña maestra'
    case 'clock_rollback':
    case 'clock_future':
      return 'Se detectó una inconsistencia en el reloj del sistema; se requiere la contraseña maestra'
    case 'clock_restart':
      return 'El equipo se reinició o la continuidad temporal no se pudo verificar; vuelve a autenticarte con la contraseña maestra'
    case 'clock_persist_failed':
      return 'No se pudo guardar el estado temporal de la autorización; se requiere la contraseña maestra'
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
  private testUptime: (() => number) | undefined
  private testBootId: (() => string | null) | undefined
  private trustedStore: TrustedDeviceStore | null = null
  private vaultFile: VaultFileV1 | null = null
  private fileLoaded = false
  private dek: Buffer | null = null
  private listeners = new Set<VaultListener>()
  private lastError: string | undefined
  private trustedDeviceError: string | undefined
  private activeUnlockMode: UnlockModality = 'always_ask'
  private manualLocked = false
  private autoUnlockFailed = false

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
    this.autoUnlockFailed = false
    this.trustedStore = null
    this.testProtector = paths?.protector
    this.testClock = paths?.now
    this.testUptime = paths?.uptimeSeconds
    this.testBootId = paths?.bootId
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

  private uptimeSeconds(): number {
    if (this.testUptime) return this.testUptime()
    try {
      return os.uptime()
    } catch {
      return 0
    }
  }

  private observation(now: Date = this.now()): TemporalObservation {
    return { wallNowMs: now.getTime(), uptimeSeconds: this.uptimeSeconds() }
  }

  private bootId(): string | null {
    return this.testBootId ? this.testBootId() : readSystemBootId()
  }

  private getTrustedStore(): TrustedDeviceStore {
    if (!this.trustedStore) {
      this.trustedStore = new TrustedDeviceStore({
        directory: this.getPaths().trustedDeviceDir,
        protector: this.testProtector ?? createElectronSecretProtector(),
        now: this.testClock,
        uptimeSeconds: () => this.uptimeSeconds(),
        bootId: () => this.bootId()
      })
    }
    return this.trustedStore
  }

  private revocationMarkerPath(): string {
    return path.join(path.dirname(this.getPaths().vaultFile), 'vault.trust-revocation.json')
  }

  private hasPendingRevocation(): boolean {
    try {
      fs.lstatSync(this.revocationMarkerPath())
      return true
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return false
      return true
    }
  }

  private writePendingRevocation(): boolean {
    const markerPath = this.revocationMarkerPath()
    const temp = `${markerPath}.tmp-${process.pid}-${Date.now()}`
    try {
      fs.mkdirSync(path.dirname(markerPath), { recursive: true })
      fs.writeFileSync(temp, JSON.stringify({ version: 1, reason: 'trusted-device-revocation-pending' }, null, 2), {
        mode: 0o600
      })
      fs.renameSync(temp, markerPath)
      try {
        fs.chmodSync(markerPath, 0o600)
      } catch {
        // Advisory on Windows filesystems.
      }
      return true
    } catch {
      try {
        fs.rmSync(temp, { force: true })
      } catch {
        // Ignore cleanup failure.
      }
      return false
    }
  }

  private clearPendingRevocation(): boolean {
    try {
      fs.rmSync(this.revocationMarkerPath(), { force: true })
      return true
    } catch {
      return false
    }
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

  public isStrictMode(): boolean {
    this.ensureLoaded()
    return this.vaultFile?.trust?.strictMode === true
  }

  private currentAuthorizationDescription(): CurrentAuthorizationDescription {
    if (!this.vaultFile) return { status: 'none' }
    // Strict portable mode does not consult or use host-local authorizations.
    if (this.isStrictMode()) return { status: 'none' }
    try {
      return this.getTrustedStore().verifyCurrent(this.vaultFile, this.observation())
    } catch {
      return { status: 'unverified', reason: 'store_unreadable' }
    }
  }

  private resolveUnlockMode(current: CurrentAuthorizationDescription): CredentialVaultUnlockMode {
    if (this.dek) return this.activeUnlockMode
    if (this.isStrictMode() || this.autoUnlockFailed) return 'always_ask'
    if (current.status === 'active' && current.modality) return current.modality
    return 'always_ask'
  }

  public getPublicStatus(): CredentialVaultPublicStatus {
    this.ensureLoaded()
    const paths = this.getPaths()
    let current = this.currentAuthorizationDescription()
    if (this.autoUnlockFailed && current.status === 'active') {
      current = { ...current, status: 'unverified', reason: 'auto_unlock_failed' }
    }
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
      strictMode: this.isStrictMode(),
      trustedDeviceAvailable: availability.available,
      ...(availability.backend ? { trustedDeviceBackend: availability.backend } : {}),
      ...(availability.reason ? { trustedDeviceReason: availability.reason } : {}),
      ...(current.status !== 'none' ? { currentAuthorization: current } : {}),
      ...(this.trustedDeviceError || this.hasPendingRevocation()
        ? {
            trustedDeviceError:
              this.trustedDeviceError ??
              'Existe una revocación de confianza pendiente; se requiere la contraseña maestra'
          }
        : {})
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

  private rotateTrustTokenSync(now: Date, options: { strictMode?: boolean } = {}): VaultFileV1 {
    if (!this.vaultFile) throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén no está configurado')
    const strictMode = options.strictMode ?? this.vaultFile.trust?.strictMode === true
    const updated: VaultFileV1 = {
      ...this.vaultFile,
      trust: {
        ...createVaultTrustToken(),
        ...(strictMode ? { strictMode: true } : {})
      },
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
   * Cryptographically invalidate the current vault trust token whenever a token
   * exists, independent of whether host-local records can be enumerated or read.
   * Cleanup of host files is best-effort; if both token rotation and cleanup
   * fail the operation is not fail-closed and callers must propagate an error.
   */
  private revokeCurrentTrustedAuthorization(now: Date): TrustedAuthorizationRevocationOutcome {
    this.ensureLoaded()
    if (!this.vaultFile?.trust) {
      return {
        attempted: false,
        tokenRotated: false,
        cleanupOk: true,
        storeState: 'absent',
        failClosed: true
      }
    }
    const previousFingerprint = computeVaultFingerprint(this.vaultFile)
    const previousBinding = computeVaultBinding(previousFingerprint, this.vaultFile.trust.token)
    let tokenRotated = false
    let rotationError: CredentialVaultError | undefined
    try {
      this.rotateTrustTokenSync(now)
      tokenRotated = true
    } catch (error) {
      rotationError =
        error instanceof CredentialVaultError
          ? error
          : new CredentialVaultError(
              'TRUSTED_DEVICE_PERSISTENCE_FAILED',
              'No se pudo actualizar el estado de confianza del almacén'
            )
    }

    let cleanupOk = false
    let storeState: DeleteFingerprintResult['directoryState'] = 'absent'
    try {
      const store = this.getTrustedStore()
      const deleted = store.deleteRecordsForFingerprint(previousFingerprint)
      storeState = deleted.directoryState
      cleanupOk = deleted.ok
      if (deleted.directoryState === 'readable') {
        try {
          store.revoke(previousBinding)
        } catch {
          cleanupOk = false
        }
      }
      if (deleted.directoryState === 'absent') cleanupOk = true
    } catch (error) {
      storeState =
        error instanceof CredentialVaultError && error.code === 'TRUSTED_DEVICE_STORE_UNREADABLE'
          ? 'unreadable'
          : 'unreadable'
      cleanupOk = false
    }

    // Token rotation is the cryptographic revocation guarantee. Deleting host
    // records is secondary cleanup: a surviving copy cannot unlock a rotated
    // vault, while a failed token rotation must never be reported as success
    // even if host files happened to be deleted.
    const failClosed = tokenRotated
    if (tokenRotated && cleanupOk) {
      return { attempted: true, tokenRotated, cleanupOk, storeState, failClosed }
    }
    if (tokenRotated && !cleanupOk) {
      return {
        attempted: true,
        tokenRotated,
        cleanupOk,
        storeState,
        failClosed,
        error: new CredentialVaultError(
          'TRUSTED_DEVICE_STORE_UNREADABLE',
          'No se pudieron limpiar los archivos de autorización locales; el perfil actualizado ya invalidó las autorizaciones anteriores'
        )
      }
    }
    if (!tokenRotated && cleanupOk) {
      return {
        attempted: true,
        tokenRotated,
        cleanupOk,
        storeState,
        failClosed,
        error:
          rotationError ??
          new CredentialVaultError(
            'TRUSTED_DEVICE_PERSISTENCE_FAILED',
            'No se pudo actualizar el token de confianza; los registros locales se eliminaron pero la revocación criptográfica no se guardó'
          )
      }
    }
    return {
      attempted: true,
      tokenRotated,
      cleanupOk,
      storeState,
      failClosed,
      error:
        rotationError ??
        new CredentialVaultError(
          'TRUSTED_DEVICE_PERSISTENCE_FAILED',
          'No se pudo garantizar la revocación persistente de la autorización local'
        )
    }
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
    const updated = this.rotateTrustTokenSync(now, { strictMode: false })
    let summary: TrustedDeviceAuthorizationSummary
    try {
      summary = store.createAuthorization(updated, dek, modality, this.observation(now))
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
    this.clearPendingRevocation()
    this.activeUnlockMode = 'always_ask'
    this.manualLocked = false
    this.autoUnlockFailed = false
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
      if (this.isStrictMode()) {
        const error = new CredentialVaultError(
          'TRUSTED_DEVICE_STRICT_MODE',
          'El modo estricto está activo y no permite autorizaciones persistentes en este equipo'
        )
        this.lastError = error.message
        throw error
      }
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
    let pendingTrustedDeviceError: string | undefined
    try {
      if (isPersistentUnlockModality(modality)) {
        this.createTrustedAuthorization(dek, modality, now)
        if (!this.clearPendingRevocation()) {
          pendingTrustedDeviceError =
            'No se pudo limpiar el marcador de revocación pendiente; el desbloqueo automático permanecerá bloqueado'
        }
      } else {
        const outcome = this.revokeCurrentTrustedAuthorization(now)
        if (!outcome.failClosed) {
          this.writePendingRevocation()
          throw (
            outcome.error ??
            new CredentialVaultError(
              'TRUSTED_DEVICE_PERSISTENCE_FAILED',
              'No se pudo garantizar la persistencia de la revocación; vuelve a intentarlo'
            )
          )
        }
        const markerCleared = this.clearPendingRevocation()
        pendingTrustedDeviceError = outcome.error?.message
        if (!markerCleared) {
          pendingTrustedDeviceError =
            'No se pudo limpiar el marcador de revocación pendiente; el desbloqueo automático permanecerá bloqueado'
        }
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
    this.autoUnlockFailed = false
    this.lastError = undefined
    this.trustedDeviceError = pendingTrustedDeviceError
    logger.info('Credential vault unlocked')
    this.emit()
    return this.getPublicStatus()
  }

  /**
   * Attempt a startup unlock using a host-local trusted-device authorization.
   * Never throws for missing/expired/corrupt/clock-inconsistent/unavailable
   * authorizations; the caller falls back to requesting the master password.
   */
  public tryAutoUnlock(now: Date = this.now()): boolean {
    if (this.manualLocked) return false
    this.ensureLoaded()
    if (this.dek) return true
    if (!this.vaultFile) return false
    if (this.isStrictMode()) {
      this.trustedDeviceError = undefined
      return false
    }
    if (this.hasPendingRevocation()) {
      this.trustedDeviceError = 'Existe una revocación de confianza pendiente; se requiere la contraseña maestra'
      this.autoUnlockFailed = true
      return false
    }
    try {
      const result = this.getTrustedStore().tryUnlockCurrent(this.vaultFile, this.observation(now))
      if (!result.ok) {
        this.trustedDeviceError = trustedDeviceErrorMessage(result.reason)
        this.autoUnlockFailed = result.reason !== 'none' && result.reason !== 'expired'
        return false
      }
      this.clearDek()
      this.dek = result.dek
      this.activeUnlockMode = result.modality
      this.autoUnlockFailed = false
      this.lastError = undefined
      this.trustedDeviceError = undefined
      logger.info('Credential vault auto-unlocked from trusted device authorization')
      this.emit()
      return true
    } catch {
      this.trustedDeviceError = 'La autorización local de este equipo no es válida o está dañada'
      this.autoUnlockFailed = true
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
    this.autoUnlockFailed = false
    if (wasUnlocked) logger.info('Credential vault locked')
    const outcome = this.revokeCurrentTrustedAuthorization(this.now())
    let markerBlocked = false
    if (!outcome.failClosed) {
      markerBlocked = this.writePendingRevocation()
    } else {
      this.clearPendingRevocation()
    }
    this.trustedDeviceError = outcome.error?.message
    if (!outcome.failClosed && !markerBlocked) {
      this.trustedDeviceError =
        'No se pudo garantizar la revocación persistente ni escribir el marcador de bloqueo; vuelve a intentarlo antes de cerrar la aplicación'
    }
    if (outcome.error) {
      logger.warn('Credential vault manual lock reported a trusted-device revocation warning', outcome.error)
    }
    if (wasUnlocked || this.listeners.size > 0) this.emit()
    if (!outcome.failClosed) {
      throw (
        outcome.error ??
        new CredentialVaultError(
          'TRUSTED_DEVICE_PERSISTENCE_FAILED',
          'No se pudo garantizar la revocación persistente de la autorización local; el almacén quedó bloqueado en memoria'
        )
      )
    }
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
    this.autoUnlockFailed = false
    this.lastError = undefined
    this.trustedDeviceError = undefined
    this.clearPendingRevocation()
    try {
      const store = this.getTrustedStore()
      store.deleteRecordsForFingerprint(previousFingerprint)
      store.removeTemporalState(previousFingerprint)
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
    this.autoUnlockFailed = false
    logger.info('Credential vault restored from backup')
    this.emit()
    return this.getPublicStatus()
  }

  public listTrustedDeviceAuthorizations(): TrustedDeviceAuthorizationSummary[] {
    this.ensureLoaded()
    return this.getTrustedStore().list(this.vaultFile, this.observation())
  }

  public revokeCurrentTrustedDeviceAuthorization(): CredentialVaultPublicStatus {
    this.ensureLoaded()
    const now = this.now()
    const outcome = this.revokeCurrentTrustedAuthorization(now)
    if (outcome.attempted && !outcome.tokenRotated) {
      if (!outcome.failClosed) this.writePendingRevocation()
      this.trustedDeviceError = outcome.error?.message
      throw (
        outcome.error ??
        new CredentialVaultError(
          'TRUSTED_DEVICE_PERSISTENCE_FAILED',
          'No se pudo revocar criptográficamente la autorización actual'
        )
      )
    }
    if (outcome.cleanupOk) this.clearPendingRevocation()
    this.trustedDeviceError = outcome.error?.message
    if (isPersistentUnlockModality(this.activeUnlockMode)) this.activeUnlockMode = 'always_ask'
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
    if (id === currentBinding) {
      const outcome = this.revokeCurrentTrustedAuthorization(this.now())
      if (outcome.attempted && !outcome.tokenRotated) {
        if (!outcome.failClosed) this.writePendingRevocation()
        this.trustedDeviceError = outcome.error?.message
        throw (
          outcome.error ??
          new CredentialVaultError(
            'TRUSTED_DEVICE_PERSISTENCE_FAILED',
            'No se pudo revocar criptográficamente la autorización actual'
          )
        )
      }
      let cleanupError: CredentialVaultError | undefined
      try {
        store.revoke(id)
      } catch (error) {
        if (error instanceof CredentialVaultError) cleanupError = error
      }
      if (outcome.cleanupOk && !cleanupError) this.clearPendingRevocation()
      this.trustedDeviceError = outcome.error?.message ?? cleanupError?.message
      if (isPersistentUnlockModality(this.activeUnlockMode)) this.activeUnlockMode = 'always_ask'
    } else {
      // Individual revocation semantics: remove only this row. Residual rows
      // for the same fingerprint cannot unlock because their binding/AAD does
      // not match the current vault trust token.
      store.revoke(id)
      this.trustedDeviceError = undefined
    }
    this.emit()
    return this.getPublicStatus()
  }

  public forgetAllTrustedDeviceAuthorizations(): CredentialVaultPublicStatus {
    this.ensureLoaded()
    const now = this.now()
    let failure: unknown = null
    let tokenRotated = false
    if (this.vaultFile?.trust) {
      try {
        this.rotateTrustTokenSync(now)
        tokenRotated = true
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
      if (!tokenRotated) this.writePendingRevocation()
      const error =
        failure instanceof CredentialVaultError
          ? failure
          : new CredentialVaultError(
              'TRUSTED_DEVICE_PERSISTENCE_FAILED',
              'No se pudieron olvidar todas las autorizaciones locales'
            )
      this.trustedDeviceError = error.message
      throw error
    }
    this.clearPendingRevocation()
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
    this.autoUnlockFailed = false
    let failure: unknown = null
    let tokenRotated = false
    if (this.vaultFile) {
      try {
        this.rotateTrustTokenSync(now, { strictMode: true })
        tokenRotated = true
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
      if (!tokenRotated) this.writePendingRevocation()
      this.trustedDeviceError =
        failure instanceof CredentialVaultError
          ? failure.message
          : 'No se pudo restaurar el modo estricto por completo; vuelve a intentarlo'
      logger.warn('Strict mode cleanup incomplete', failure instanceof Error ? failure : undefined)
    } else {
      this.clearPendingRevocation()
      this.trustedDeviceError = undefined
    }
    this.emit()
    return this.getPublicStatus()
  }

  public disableStrictMode(): CredentialVaultPublicStatus {
    this.ensureLoaded()
    if (!this.vaultFile) throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén no está configurado')
    if (!this.isStrictMode()) return this.getPublicStatus()
    const now = this.now()
    const updated: VaultFileV1 = {
      ...this.vaultFile,
      trust: {
        ...(this.vaultFile.trust ?? createVaultTrustToken()),
        strictMode: false
      },
      updatedAt: now.toISOString(),
      generation: this.vaultFile.generation + 1
    }
    try {
      this.persistVaultFile(updated)
    } catch {
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_PERSISTENCE_FAILED',
        'No se pudo desactivar el modo estricto en el perfil actual'
      )
    }
    this.vaultFile = updated
    this.trustedDeviceError = undefined
    this.emit()
    return this.getPublicStatus()
  }

  public async shutdown(): Promise<void> {
    if (this.vaultFile?.trust && !this.isStrictMode()) {
      try {
        this.getTrustedStore().touchTemporalState(this.vaultFile, this.observation())
      } catch {
        // Best-effort temporal observation during orderly shutdown.
      }
    }
    this.clearDek()
    this.manualLocked = true
    this.activeUnlockMode = 'always_ask'
    this.listeners.clear()
  }
}

export const credentialVault = new CredentialVaultManager()

export function isCredentialVaultError(error: unknown): error is CredentialVaultError {
  return error instanceof CredentialVaultError
}
