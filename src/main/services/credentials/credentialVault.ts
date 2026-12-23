import fs from 'node:fs'
import path from 'node:path'

import { app, safeStorage } from 'electron'

import { application } from '@application'
import { loggerService } from '@logger'

import {
  assertMasterPassword,
  CredentialVaultError,
  createVaultFile,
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
  readonly lastError?: string
  readonly generation?: number
  readonly updatedAt?: string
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
 * The vault file never contains the master password or unwrapped keys.
 */
export class CredentialVaultManager {
  private pathsOverride: CredentialVaultPaths | null = null
  private vaultFile: VaultFileV1 | null = null
  private fileLoaded = false
  private dek: Buffer | null = null
  private listeners = new Set<VaultListener>()
  private lastError: string | undefined

  public getPaths(): CredentialVaultPaths {
    return this.pathsOverride ?? defaultPaths()
  }

  /** Test-only: isolate vault paths without touching the real portable layout. */
  public configureForTesting(paths: CredentialVaultPaths | null): void {
    this.lock()
    this.pathsOverride = paths
    this.vaultFile = null
    this.fileLoaded = false
    this.lastError = undefined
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

  public getPublicStatus(): CredentialVaultPublicStatus {
    this.ensureLoaded()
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
      ...(this.lastError ? { lastError: this.lastError } : {}),
      ...(this.vaultFile ? { generation: this.vaultFile.generation, updatedAt: this.vaultFile.updatedAt } : {})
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
    fs.writeFileSync(temp, JSON.stringify(file, null, 2), { mode: 0o600 })
    fs.renameSync(temp, vaultFile)
    try {
      fs.chmodSync(vaultFile, 0o600)
    } catch {
      // chmod is not meaningful on every Windows filesystem; ignore.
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
    logger.info('Credential vault initialized')
    this.emit()
    return this.getPublicStatus()
  }

  public unlock(password: string): CredentialVaultPublicStatus {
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
    const wasUnlocked = this.dek !== null
    this.clearDek()
    if (wasUnlocked) logger.info('Credential vault locked')
    if (wasUnlocked || this.listeners.size > 0) this.emit()
    return this.getPublicStatus()
  }

  public changePassword(newPassword: string): CredentialVaultPublicStatus {
    assertMasterPassword(newPassword)
    const dek = this.requireDek()
    this.ensureLoaded()
    if (!this.vaultFile) throw new CredentialVaultError('VAULT_UNINITIALIZED', 'El almacén no está configurado')
    const updated = rewrapVaultFile(this.vaultFile, dek, newPassword)
    this.persistVaultFile(updated)
    this.vaultFile = updated
    if (this.hasRememberedPassword()) {
      this.saveRememberedPassword(newPassword)
    }
    this.lastError = undefined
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
    logger.info('Credential vault restored from backup')
    this.emit()
    return this.getPublicStatus()
  }

  public async shutdown(): Promise<void> {
    this.clearDek()
    this.listeners.clear()
  }
}

export const credentialVault = new CredentialVaultManager()

export function isCredentialVaultError(error: unknown): error is CredentialVaultError {
  return error instanceof CredentialVaultError
}
