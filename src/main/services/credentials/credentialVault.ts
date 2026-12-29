import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { app, safeStorage } from 'electron'

import { application } from '@application'
import { loggerService } from '@logger'

import {
  addRecoveryKeyToVaultFile,
  assertMasterPassword,
  CredentialVaultError,
  createVaultFile,
  hasRecoveryKey,
  isVaultToken,
  isValidVaultFile,
  MIN_MASTER_PASSWORD_LENGTH,
  openFromToken,
  openString,
  rewrapVaultFile,
  safeEqual,
  sealString,
  sealToToken,
  unlockVaultFile,
  unlockVaultFileWithRecoveryKey,
  type VaultFile
} from './vaultCore'

const logger = loggerService.withContext('CredentialVault')

export type CredentialVaultStatus = 'uninitialized' | 'locked' | 'unlocked'

export const AUTO_LOCK_OPTIONS = [5, 15, 30, 60] as const
export type AutoLockMinutes = (typeof AUTO_LOCK_OPTIONS)[number] | null
export const DEFAULT_AUTO_LOCK_MINUTES: Exclude<AutoLockMinutes, null> = 15

function isAutoLockMinutes(value: unknown): value is AutoLockMinutes {
  return value === null || (typeof value === 'number' && (AUTO_LOCK_OPTIONS as readonly number[]).includes(value))
}

export interface CredentialVaultPaths {
  readonly vaultFile: string
  readonly backupDir: string
}

export interface CredentialVaultPublicStatus {
  readonly status: CredentialVaultStatus
  readonly vaultFile: string
  readonly backupDir: string
  readonly hasVaultFile: boolean
  readonly portable: boolean
  readonly remembered: boolean
  readonly rememberAvailable: boolean
  readonly minPasswordLength: number
  readonly autoLockMinutes: AutoLockMinutes
  readonly hasRecoveryKey: boolean
  readonly lastError?: string
  readonly generation?: number
  readonly updatedAt?: string
  readonly vaultVersion?: 1 | 2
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
      backupDir: application.getPath('feature.credentials.backup_dir')
    }
  } catch {
    try {
      const root = path.join(app.getPath('userData'), 'Credentials')
      return { vaultFile: path.join(root, 'vault.json'), backupDir: path.join(root, 'backups') }
    } catch {
      const root = path.resolve(process.cwd(), '.chatsy-test-credentials')
      return { vaultFile: path.join(root, 'vault.json'), backupDir: path.join(root, 'backups') }
    }
  }
}

/**
 * Process-wide master-password vault manager.
 *
 * The DEK lives in memory only while unlocked and is zeroed on lock/shutdown.
 * The vault file never contains the master password, the Recovery Key or unwrapped keys.
 */
export class CredentialVaultManager {
  private pathsOverride: CredentialVaultPaths | null = null
  private vaultFile: VaultFile | null = null
  private fileLoaded = false
  private dek: Buffer | null = null
  private listeners = new Set<VaultListener>()
  private lastError: string | undefined
  private autoLockMinutes: AutoLockMinutes = DEFAULT_AUTO_LOCK_MINUTES
  private settingsLoaded = false
  private autoLockTimer: ReturnType<typeof setTimeout> | null = null
  private activeOperations = 0
  private resetInProgress = false

  private assertNotResetting(): void {
    if (this.resetInProgress) {
      throw new CredentialVaultError('VAULT_BUSY', 'Hay un restablecimiento del almacén de credenciales en curso')
    }
  }

  /** Serialize a destructive vault reset and reject incompatible concurrent operations. */
  public beginResetExclusive(): () => void {
    this.ensureLoaded()
    if (this.resetInProgress || this.activeOperations > 0) {
      throw new CredentialVaultError('VAULT_BUSY', 'Hay operaciones del almacén de credenciales en curso')
    }
    this.resetInProgress = true
    this.clearAutoLockTimer()
    let released = false
    return () => {
      if (released) return
      released = true
      this.resetInProgress = false
      if (this.dek && !this.autoLockTimer) this.scheduleAutoLock()
    }
  }

  public installResetVault(newPassword: string): {
    status: CredentialVaultPublicStatus
    recoveryKey: string
  } {
    if (!this.resetInProgress) {
      throw new CredentialVaultError('VAULT_BUSY', 'El restablecimiento del almacén no está autorizado')
    }
    const created = createVaultFile(newPassword, { generateRecoveryKey: true })
    if (!created.recoveryKey) {
      created.dek.fill(0)
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'No se pudo generar la nueva Recovery Key')
    }
    try {
      this.persistVaultFile(created.file)
    } catch (error) {
      created.dek.fill(0)
      throw error
    }
    this.clearAutoLockTimer()
    this.clearDek()
    this.vaultFile = created.file
    this.dek = created.dek
    this.fileLoaded = true
    this.lastError = undefined
    try {
      const remembered = this.getRememberedKeyPath()
      if (fs.existsSync(remembered)) fs.unlinkSync(remembered)
    } catch (error) {
      logger.warn('Remembered vault password could not be removed during reset', error as Error)
    }
    this.loadSettings()
    this.scheduleAutoLock()
    logger.info('Credential vault reset; new vault initialized', {
      version: created.file.version,
      hasRecoveryKey: hasRecoveryKey(created.file)
    })
    this.emit()
    return { status: this.getPublicStatus(), recoveryKey: created.recoveryKey }
  }

  public installRestoredVaultFromSnapshot(content: string): CredentialVaultPublicStatus {
    if (!this.resetInProgress) {
      throw new CredentialVaultError('VAULT_BUSY', 'La restauración del almacén no está autorizada')
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(content)
    } catch {
      throw new CredentialVaultError(
        'VAULT_RESET_SNAPSHOT_INVALID',
        'El Vault del respaldo de restablecimiento no es válido'
      )
    }
    if (!isValidVaultFile(parsed)) {
      throw new CredentialVaultError(
        'VAULT_RESET_SNAPSHOT_INVALID',
        'El Vault del respaldo de restablecimiento no es válido'
      )
    }
    this.clearAutoLockTimer()
    this.clearDek()
    this.persistVaultFile(parsed)
    this.vaultFile = parsed
    this.fileLoaded = true
    this.lastError = undefined
    try {
      const remembered = this.getRememberedKeyPath()
      if (fs.existsSync(remembered)) fs.unlinkSync(remembered)
    } catch (error) {
      logger.warn('Remembered vault password could not be removed during restore', error as Error)
    }
    this.loadSettings()
    logger.info('Credential vault restored from reset snapshot')
    this.emit()
    return this.getPublicStatus()
  }

  public getPaths(): CredentialVaultPaths {
    return this.pathsOverride ?? defaultPaths()
  }

  /** Test-only: isolate vault paths without touching the real portable layout. */
  public configureForTesting(paths: CredentialVaultPaths | null): void {
    this.resetInProgress = false
    this.lock()
    this.clearAutoLockTimer()
    this.pathsOverride = paths
    this.vaultFile = null
    this.fileLoaded = false
    this.lastError = undefined
    this.autoLockMinutes = DEFAULT_AUTO_LOCK_MINUTES
    this.settingsLoaded = false
    this.activeOperations = 0
  }

  private getSettingsPath(): string {
    return path.join(path.dirname(this.getPaths().vaultFile), 'vault-settings.json')
  }

  private loadSettings(): void {
    if (this.settingsLoaded) return
    this.settingsLoaded = true
    const settingsPath = this.getSettingsPath()
    try {
      if (!fs.existsSync(settingsPath)) {
        this.autoLockMinutes = DEFAULT_AUTO_LOCK_MINUTES
        return
      }
      const parsed = JSON.parse(fs.readFileSync(settingsPath, 'utf8')) as { autoLockMinutes?: unknown }
      this.autoLockMinutes = isAutoLockMinutes(parsed.autoLockMinutes)
        ? parsed.autoLockMinutes
        : DEFAULT_AUTO_LOCK_MINUTES
    } catch {
      this.autoLockMinutes = DEFAULT_AUTO_LOCK_MINUTES
      logger.warn('Credential vault settings could not be read; using defaults')
    }
  }

  private writeFileAtomically(filePath: string, content: string): void {
    const directory = path.dirname(filePath)
    fs.mkdirSync(directory, { recursive: true })
    const temp = `${filePath}.tmp-${process.pid}-${randomBytes(6).toString('hex')}`
    let fd: number | null = null
    try {
      fd = fs.openSync(temp, 'wx', 0o600)
      fs.writeFileSync(fd, content, { encoding: 'utf8' })
      fs.fsyncSync(fd)
      fs.closeSync(fd)
      fd = null
      fs.renameSync(temp, filePath)
      try {
        fs.chmodSync(filePath, 0o600)
      } catch {
        // chmod is not meaningful on every Windows filesystem; ignore.
      }
      try {
        const dirFd = fs.openSync(directory, 'r')
        try {
          fs.fsyncSync(dirFd)
        } finally {
          fs.closeSync(dirFd)
        }
      } catch {
        // Directory fsync is best-effort and unavailable on some platforms.
      }
    } catch (error) {
      if (fd !== null) {
        try {
          fs.closeSync(fd)
        } catch {
          // Ignore cleanup failure; the original file remains untouched.
        }
      }
      try {
        if (fs.existsSync(temp)) fs.unlinkSync(temp)
      } catch {
        // Ignore cleanup failure.
      }
      throw error
    }
  }

  private persistVaultFile(file: VaultFile): void {
    this.writeFileAtomically(this.getPaths().vaultFile, JSON.stringify(file, null, 2))
  }

  private persistSettingsFile(): void {
    this.writeFileAtomically(
      this.getSettingsPath(),
      JSON.stringify({ version: 1, autoLockMinutes: this.autoLockMinutes }, null, 2)
    )
  }

  private readVaultFileFromDisk(): VaultFile | null {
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

  public getPublicStatus(): CredentialVaultPublicStatus {
    this.ensureLoaded()
    this.loadSettings()
    const paths = this.getPaths()
    return {
      status: this.getStatus(),
      vaultFile: paths.vaultFile,
      backupDir: paths.backupDir,
      hasVaultFile: this.vaultFile !== null,
      portable: isPackaged() && isPortableLayout(),
      remembered: this.hasRememberedPassword(),
      rememberAvailable: this.isRememberAvailable(),
      minPasswordLength: MIN_MASTER_PASSWORD_LENGTH,
      autoLockMinutes: this.autoLockMinutes,
      hasRecoveryKey: this.vaultFile ? hasRecoveryKey(this.vaultFile) : false,
      ...(this.lastError ? { lastError: this.lastError } : {}),
      ...(this.vaultFile
        ? {
            generation: this.vaultFile.generation,
            updatedAt: this.vaultFile.updatedAt,
            vaultVersion: this.vaultFile.version
          }
        : {})
    }
  }

  private getRememberedKeyPath(): string {
    return path.join(path.dirname(this.getPaths().vaultFile), 'remembered-key.bin')
  }

  /** Uses OS keystore (Windows DPAPI) via Electron safeStorage; never stores plaintext. */
  public isRememberAvailable(): boolean {
    try {
      return (
        typeof safeStorage?.isEncryptionAvailable === 'function' &&
        safeStorage.isEncryptionAvailable() &&
        typeof safeStorage.encryptString === 'function' &&
        typeof safeStorage.decryptString === 'function'
      )
    } catch {
      return false
    }
  }

  public hasRememberedPassword(): boolean {
    try {
      return fs.existsSync(this.getRememberedKeyPath())
    } catch {
      return false
    }
  }

  public saveRememberedPassword(password: string): boolean {
    this.assertNotResetting()
    if (!this.isRememberAvailable()) return false
    const filePath = this.getRememberedKeyPath()
    fs.mkdirSync(path.dirname(filePath), { recursive: true })
    const encrypted = safeStorage.encryptString(password)
    const temp = `${filePath}.${process.pid}.${Date.now()}.tmp`
    fs.writeFileSync(temp, encrypted, { mode: 0o600 })
    fs.renameSync(temp, filePath)
    try {
      fs.chmodSync(filePath, 0o600)
    } catch {
      // ignore chmod on filesystems that don't enforce POSIX modes
    }
    this.emit()
    return true
  }

  public forgetRememberedPassword(): CredentialVaultPublicStatus {
    this.assertNotResetting()
    const filePath = this.getRememberedKeyPath()
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    } catch (error) {
      logger.warn('Failed to remove remembered vault key', error as Error)
    }
    this.emit()
    return this.getPublicStatus()
  }

  /** Safe startup auto-unlock; fails closed to locked state if moved to another PC/user. */
  public tryAutoUnlockRemembered(): boolean {
    this.assertNotResetting()
    if (this.getStatus() !== 'locked') return false
    if (!this.hasRememberedPassword()) return false
    if (!this.isRememberAvailable()) return false
    try {
      const encrypted = fs.readFileSync(this.getRememberedKeyPath())
      const password = safeStorage.decryptString(encrypted)
      if (!password) return false
      this.unlock(password)
      logger.info('Credential vault auto-unlocked via OS keystore')
      return true
    } catch {
      logger.warn('Remembered vault key could not be decrypted on this machine; vault remains locked')
      return false
    }
  }

  private syncRememberedPassword(password: string): void {
    if (!this.hasRememberedPassword()) return
    try {
      if (!this.saveRememberedPassword(password)) this.forgetRememberedPassword()
    } catch (error) {
      logger.warn('Remembered vault password could not be updated', error as Error)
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

  private clearAutoLockTimer(): void {
    if (this.autoLockTimer) {
      clearTimeout(this.autoLockTimer)
      this.autoLockTimer = null
    }
  }

  private scheduleAutoLock(): void {
    this.clearAutoLockTimer()
    if (!this.dek) return
    this.loadSettings()
    const minutes = this.autoLockMinutes
    if (minutes === null) return
    const timer = setTimeout(() => {
      this.autoLockTimer = null
      if (!this.dek) return
      if (this.activeOperations > 0) {
        this.scheduleAutoLock()
        return
      }
      logger.info('Credential vault auto-locked after inactivity', { autoLockMinutes: minutes })
      this.lock()
    }, minutes * 60_000)
    timer.unref?.()
    this.autoLockTimer = timer
  }

  public touchActivity(): void {
    this.assertNotResetting()
    if (!this.dek) return
    this.scheduleAutoLock()
  }

  public beginOperation(): () => void {
    this.assertNotResetting()
    this.activeOperations += 1
    this.touchActivity()
    let ended = false
    return () => {
      if (ended) return
      ended = true
      this.activeOperations = Math.max(0, this.activeOperations - 1)
      if (this.dek) this.scheduleAutoLock()
    }
  }

  public async withActivity<T>(operation: () => Promise<T> | T): Promise<T> {
    const end = this.beginOperation()
    try {
      return await operation()
    } finally {
      end()
    }
  }

  public setAutoLockMinutes(minutes: AutoLockMinutes): CredentialVaultPublicStatus {
    this.assertNotResetting()
    if (!isAutoLockMinutes(minutes)) {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'Intervalo de bloqueo automático inválido')
    }
    this.ensureLoaded()
    if (!this.vaultFile) {
      throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén de credenciales aún no se ha configurado')
    }
    this.loadSettings()
    const previous = this.autoLockMinutes
    this.autoLockMinutes = minutes
    try {
      this.persistSettingsFile()
    } catch (error) {
      this.autoLockMinutes = previous
      throw error
    }
    if (this.dek) this.scheduleAutoLock()
    logger.info('Credential vault auto-lock setting updated', { autoLockMinutes: minutes })
    this.emit()
    return this.getPublicStatus()
  }

  /** Create a new vault and leave it unlocked. Caller runs legacy migration. */
  public initialize(
    password: string,
    options: { generateRecoveryKey?: boolean } = {}
  ): { status: CredentialVaultPublicStatus; recoveryKey?: string } {
    this.assertNotResetting()
    this.ensureLoaded()
    if (this.vaultFile) {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El almacén de credenciales ya existe')
    }
    const created = createVaultFile(password, { generateRecoveryKey: options.generateRecoveryKey })
    try {
      this.persistVaultFile(created.file)
    } catch (error) {
      created.dek.fill(0)
      throw error
    }
    this.vaultFile = created.file
    this.dek = created.dek
    this.fileLoaded = true
    this.lastError = undefined
    this.loadSettings()
    this.scheduleAutoLock()
    logger.info('Credential vault initialized', {
      version: created.file.version,
      hasRecoveryKey: hasRecoveryKey(created.file)
    })
    this.emit()
    return {
      status: this.getPublicStatus(),
      ...(created.recoveryKey ? { recoveryKey: created.recoveryKey } : {})
    }
  }

  private validatePasswordWrap(file: VaultFile, password: string, expectedDek: Buffer): void {
    if (!isValidVaultFile(file)) {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El archivo del almacén de credenciales no es válido')
    }
    const verified = unlockVaultFile(file, password)
    try {
      if (!safeEqual(verified, expectedDek)) {
        throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'La clave del almacén no coincide tras la actualización')
      }
    } finally {
      verified.fill(0)
    }
  }

  private validateRecoveryWrap(file: VaultFile, recoveryKey: string, expectedDek: Buffer): void {
    const verified = unlockVaultFileWithRecoveryKey(file, recoveryKey)
    try {
      if (!safeEqual(verified, expectedDek)) {
        throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'La Recovery Key no coincide tras la actualización')
      }
    } finally {
      verified.fill(0)
    }
  }

  private migrateV1ToV2(password: string, dek: Buffer): void {
    if (!this.vaultFile || this.vaultFile.version !== 1) return
    const current = this.vaultFile
    const migrated = rewrapVaultFile(current, dek, password)
    this.validatePasswordWrap(migrated, password, dek)
    this.persistVaultFile(migrated)
    this.vaultFile = migrated
    logger.info('Credential vault format migrated to v2')
  }

  public unlock(password: string): CredentialVaultPublicStatus {
    this.assertNotResetting()
    this.ensureLoaded()
    if (!this.vaultFile) {
      throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén de credenciales aún no se ha configurado')
    }
    let dek: Buffer
    try {
      dek = unlockVaultFile(this.vaultFile, password)
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      logger.warn('Credential vault unlock failed')
      throw error
    }
    this.clearDek()
    this.dek = dek
    this.lastError = undefined
    try {
      this.migrateV1ToV2(password, dek)
    } catch (error) {
      logger.warn('Credential vault v1 migration deferred after write or validation failure', error as Error)
    }
    this.scheduleAutoLock()
    logger.info('Credential vault unlocked')
    this.emit()
    return this.getPublicStatus()
  }

  public clearDek(): void {
    if (this.dek) {
      this.dek.fill(0)
      this.dek = null
    }
  }

  public lock(): CredentialVaultPublicStatus {
    this.assertNotResetting()
    const wasUnlocked = this.dek !== null
    this.clearAutoLockTimer()
    this.clearDek()
    if (wasUnlocked) logger.info('Credential vault locked')
    if (wasUnlocked || this.listeners.size > 0) this.emit()
    return this.getPublicStatus()
  }

  private verifyCurrentPassword(currentPassword: string, dek: Buffer): void {
    if (!this.vaultFile) {
      throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén de credenciales aún no se ha configurado')
    }
    let verified: Buffer
    try {
      verified = unlockVaultFile(this.vaultFile, currentPassword)
    } catch (error) {
      if (error instanceof CredentialVaultError && error.code === 'VAULT_INVALID_PASSWORD') {
        throw new CredentialVaultError('VAULT_INVALID_PASSWORD', 'Contraseña maestra actual incorrecta')
      }
      throw error
    }
    try {
      if (!safeEqual(verified, dek)) {
        throw new CredentialVaultError('VAULT_INVALID_PASSWORD', 'Contraseña maestra actual incorrecta')
      }
    } finally {
      verified.fill(0)
    }
  }

  public changePassword(currentPassword: string, newPassword: string): CredentialVaultPublicStatus {
    this.assertNotResetting()
    assertMasterPassword(newPassword)
    const dek = this.requireDek()
    this.ensureLoaded()
    if (!this.vaultFile) throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén no está configurado')
    this.verifyCurrentPassword(currentPassword, dek)
    const updated = rewrapVaultFile(this.vaultFile, dek, newPassword)
    this.validatePasswordWrap(updated, newPassword, dek)
    this.persistVaultFile(updated)
    this.vaultFile = updated
    this.lastError = undefined
    this.syncRememberedPassword(newPassword)
    this.scheduleAutoLock()
    logger.info('Credential vault master password changed')
    this.emit()
    return this.getPublicStatus()
  }

  public generateRecoveryKey(currentPassword: string): {
    status: CredentialVaultPublicStatus
    recoveryKey: string
  } {
    this.assertNotResetting()
    const dek = this.requireDek()
    this.ensureLoaded()
    if (!this.vaultFile) throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén no está configurado')
    this.verifyCurrentPassword(currentPassword, dek)
    const result = addRecoveryKeyToVaultFile(this.vaultFile, dek, { password: currentPassword })
    this.validatePasswordWrap(result.file, currentPassword, dek)
    this.validateRecoveryWrap(result.file, result.recoveryKey, dek)
    this.persistVaultFile(result.file)
    this.vaultFile = result.file
    this.lastError = undefined
    this.scheduleAutoLock()
    logger.info('Credential vault recovery key generated')
    this.emit()
    return { status: this.getPublicStatus(), recoveryKey: result.recoveryKey }
  }

  public recoverWithRecoveryKey(recoveryKey: string, newPassword: string): CredentialVaultPublicStatus {
    this.assertNotResetting()
    assertMasterPassword(newPassword)
    this.ensureLoaded()
    if (!this.vaultFile) {
      throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén de credenciales aún no se ha configurado')
    }
    const currentFile = this.vaultFile
    const recoveredDek = unlockVaultFileWithRecoveryKey(currentFile, recoveryKey)
    try {
      const updated = rewrapVaultFile(currentFile, recoveredDek, newPassword)
      this.validatePasswordWrap(updated, newPassword, recoveredDek)
      this.persistVaultFile(updated)
      this.clearDek()
      this.dek = recoveredDek
      this.vaultFile = updated
      this.lastError = undefined
      this.syncRememberedPassword(newPassword)
      this.scheduleAutoLock()
      logger.info('Credential vault access recovered with recovery key')
      this.emit()
      return this.getPublicStatus()
    } catch (error) {
      if (this.dek !== recoveredDek) recoveredDek.fill(0)
      throw error
    }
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

  public getVaultFileSnapshot(): VaultFile | null {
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
    this.assertNotResetting()
    let parsed: unknown
    try {
      parsed = JSON.parse(content)
    } catch {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El respaldo del almacén no es válido')
    }
    if (!isValidVaultFile(parsed)) {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El respaldo del almacén no es válido')
    }
    this.clearAutoLockTimer()
    this.clearDek()
    this.persistVaultFile(parsed)
    this.vaultFile = parsed
    this.fileLoaded = true
    this.lastError = undefined
    logger.info('Credential vault restored from backup')
    this.emit()
    return this.getPublicStatus()
  }

  public async shutdown(): Promise<void> {
    this.clearAutoLockTimer()
    this.clearDek()
    this.listeners.clear()
  }
}

export const credentialVault = new CredentialVaultManager()

export function isCredentialVaultError(error: unknown): error is CredentialVaultError {
  return error instanceof CredentialVaultError
}
