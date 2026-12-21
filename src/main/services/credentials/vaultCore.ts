import { createCipheriv, createDecipheriv, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

/**
 * CHATSY credential vault cryptographic primitives.
 *
 * Design:
 * - A random 256-bit data-encryption key (DEK) protects every secret with
 *   AES-256-GCM (authenticated encryption, unique random 96-bit IV per value).
 * - The DEK is wrapped by a key-encryption key (KEK) derived from the master
 *   password with scrypt (memory-hard KDF). The master password is never stored.
 * - The vault file only stores KDF parameters, salt and the wrapped DEK.
 *
 * This module is intentionally free of Electron/DB imports so it can be unit
 * tested with fixed vectors and reused by migration/backup code.
 */

export const VAULT_FILE_VERSION = 1
export const VAULT_CIPHER = 'aes-256-gcm' as const
export const VAULT_KDF = 'scrypt' as const
export const VAULT_TOKEN_PREFIX = 'CV1:'
export const VAULT_AAD_WRAP = 'chatsy-vault:v1:wrap-key'
export const VAULT_BACKUP_FORMAT = 'chatsy-credential-backup' as const
export const VAULT_BACKUP_VERSION = 1 as const
export const VAULT_BACKUP_AAD = 'chatsy-vault-backup:v1'

export interface EncryptedCredentialBackupV1 {
  readonly format: typeof VAULT_BACKUP_FORMAT
  readonly version: typeof VAULT_BACKUP_VERSION
  readonly exportedAt: string
  readonly cipher: typeof VAULT_CIPHER
  readonly kdf: ScryptParams
  readonly iv: string
  readonly tag: string
  readonly data: string
}

export const SCRYPT_DEFAULTS = {
  N: 32768,
  r: 8,
  p: 1,
  keyLength: 32
} as const

export interface ScryptParams {
  readonly name: typeof VAULT_KDF
  readonly salt: string
  readonly N: number
  readonly r: number
  readonly p: number
  readonly keyLength: number
}

export interface AeadPayload {
  readonly iv: string
  readonly tag: string
  readonly data: string
}

export interface VaultTrustStateV1 {
  readonly version: 1
  readonly token: string
  /** Persisted strict-portable policy: blocks persistent host authorizations. */
  readonly strictMode?: boolean
}

export interface VaultFileV1 {
  readonly version: typeof VAULT_FILE_VERSION
  readonly cipher: typeof VAULT_CIPHER
  readonly kdf: ScryptParams
  readonly wrappedKey: AeadPayload
  readonly createdAt: string
  readonly updatedAt: string
  readonly generation: number
  /**
   * Optional host-trust binding token (v0.3.2+). It is not a secret: it only
   * invalidates previous trusted-device authorizations when the vault is
   * rotated (manual lock, password change or global revocation). Older vault
   * files without it remain valid and are upgraded lazily.
   */
  readonly trust?: VaultTrustStateV1
}

export interface SealedValueV1 extends AeadPayload {
  readonly v: 1
}

export type VaultErrorCode =
  | 'VAULT_UNINITIALIZED'
  | 'VAULT_LOCKED'
  | 'VAULT_INVALID_PASSWORD'
  | 'VAULT_MALFORMED_FILE'
  | 'VAULT_MALFORMED_SECRET'
  | 'VAULT_WEAK_PASSWORD'
  | 'TRUSTED_DEVICE_UNAVAILABLE'
  | 'TRUSTED_DEVICE_INVALID'
  | 'TRUSTED_DEVICE_CORRUPT'
  | 'TRUSTED_DEVICE_PERSISTENCE_FAILED'
  | 'TRUSTED_DEVICE_STORE_UNREADABLE'
  | 'TRUSTED_DEVICE_CLOCK_INCONSISTENT'
  | 'TRUSTED_DEVICE_STRICT_MODE'

export class CredentialVaultError extends Error {
  constructor(
    readonly code: VaultErrorCode,
    message: string
  ) {
    super(message)
    this.name = 'CredentialVaultError'
  }
}

export const MIN_MASTER_PASSWORD_LENGTH = 8

export function assertMasterPassword(password: string): void {
  if (typeof password !== 'string' || password.length < MIN_MASTER_PASSWORD_LENGTH) {
    throw new CredentialVaultError(
      'VAULT_WEAK_PASSWORD',
      `La contraseña maestra debe tener al menos ${MIN_MASTER_PASSWORD_LENGTH} caracteres`
    )
  }
}

function deriveKek(password: string, salt: Buffer, params: Pick<ScryptParams, 'N' | 'r' | 'p' | 'keyLength'>): Buffer {
  const maxmem = Math.max(64 * 1024 * 1024, params.N * params.r * 256)
  return scryptSync(password, salt, params.keyLength, {
    N: params.N,
    r: params.r,
    p: params.p,
    maxmem
  })
}

function encryptAead(key: Buffer, plaintext: Buffer, aad: string): AeadPayload {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(aad, 'utf8'))
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const tag = cipher.getAuthTag()
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: ciphertext.toString('base64')
  }
}

function decryptAead(key: Buffer, payload: AeadPayload, aad: string): Buffer {
  const iv = Buffer.from(payload.iv, 'base64')
  const tag = Buffer.from(payload.tag, 'base64')
  const data = Buffer.from(payload.data, 'base64')
  if (iv.length !== 12 || tag.length !== 16) {
    throw new CredentialVaultError('VAULT_MALFORMED_SECRET', 'Formato criptográfico inválido')
  }
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAAD(Buffer.from(aad, 'utf8'))
  decipher.setAuthTag(tag)
  try {
    return Buffer.concat([decipher.update(data), decipher.final()])
  } catch {
    throw new CredentialVaultError('VAULT_MALFORMED_SECRET', 'No se pudo autenticar el dato cifrado')
  }
}

const SCRYPT_MAX_MEMORY_BYTES = 64 * 1024 * 1024
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/

function isValidScryptSalt(value: unknown): value is string {
  if (typeof value !== 'string' || !BASE64_PATTERN.test(value)) return false
  const decoded = Buffer.from(value, 'base64')
  return decoded.length >= 16 && decoded.length <= 64
}

export function createVaultTrustToken(): VaultTrustStateV1 {
  return {
    version: 1,
    token: randomBytes(32).toString('base64')
  }
}

export function isValidVaultTrustState(value: unknown): value is VaultTrustStateV1 {
  if (!value || typeof value !== 'object') return false
  const state = value as Partial<VaultTrustStateV1>
  if (state.version !== 1 || typeof state.token !== 'string' || !BASE64_PATTERN.test(state.token)) return false
  if (state.strictMode !== undefined && typeof state.strictMode !== 'boolean') return false
  return Buffer.from(state.token, 'base64').length === 32
}

function isValidScryptParams(kdf: unknown): kdf is ScryptParams {
  if (!kdf || typeof kdf !== 'object') return false
  const params = kdf as Partial<ScryptParams>
  if (
    params.name !== VAULT_KDF ||
    !isValidScryptSalt(params.salt) ||
    !Number.isInteger(params.N) ||
    !Number.isInteger(params.r) ||
    !Number.isInteger(params.p) ||
    !Number.isInteger(params.keyLength) ||
    (params.N as number) < 16384 ||
    (params.N as number) > 1048576 ||
    ((params.N as number) & ((params.N as number) - 1)) !== 0 ||
    (params.r as number) < 8 ||
    (params.r as number) > 32 ||
    (params.p as number) < 1 ||
    (params.p as number) > 4 ||
    params.keyLength !== 32
  ) {
    return false
  }
  // scrypt uses approximately 128 * N * r bytes. Keep manipulated local vaults/backups
  // from forcing multi-gigabyte allocations while preserving the default 32 MiB cost.
  return 128 * (params.N as number) * (params.r as number) <= SCRYPT_MAX_MEMORY_BYTES
}

export function isValidVaultFile(value: unknown): value is VaultFileV1 {
  if (!value || typeof value !== 'object') return false
  const file = value as Partial<VaultFileV1>
  if (file.version !== VAULT_FILE_VERSION || file.cipher !== VAULT_CIPHER) return false
  const kdf = file.kdf
  if (!isValidScryptParams(kdf)) return false
  const wrapped = file.wrappedKey
  if (
    !wrapped ||
    typeof wrapped.iv !== 'string' ||
    typeof wrapped.tag !== 'string' ||
    typeof wrapped.data !== 'string'
  ) {
    return false
  }
  if (file.trust !== undefined && !isValidVaultTrustState(file.trust)) return false
  return typeof file.createdAt === 'string' && typeof file.updatedAt === 'string' && Number.isInteger(file.generation)
}

export function createVaultFile(password: string, now: Date = new Date()): { file: VaultFileV1; dek: Buffer } {
  assertMasterPassword(password)
  const salt = randomBytes(16)
  const kdf: ScryptParams = {
    name: VAULT_KDF,
    salt: salt.toString('base64'),
    ...SCRYPT_DEFAULTS
  }
  const kek = deriveKek(password, salt, kdf)
  const dek = randomBytes(32)
  try {
    const wrappedKey = encryptAead(kek, dek, VAULT_AAD_WRAP)
    const timestamp = now.toISOString()
    return {
      file: {
        version: VAULT_FILE_VERSION,
        cipher: VAULT_CIPHER,
        kdf,
        wrappedKey,
        createdAt: timestamp,
        updatedAt: timestamp,
        generation: 1,
        trust: createVaultTrustToken()
      },
      dek
    }
  } finally {
    kek.fill(0)
  }
}

export function unlockVaultFile(file: VaultFileV1, password: string): Buffer {
  if (!isValidVaultFile(file)) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El archivo del almacén de credenciales no es válido')
  }
  const salt = Buffer.from(file.kdf.salt, 'base64')
  const kek = deriveKek(password, salt, file.kdf)
  try {
    const dek = decryptAead(kek, file.wrappedKey, VAULT_AAD_WRAP)
    if (dek.length !== 32) {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'La clave del almacén no es válida')
    }
    return dek
  } catch (error) {
    if (error instanceof CredentialVaultError && error.code === 'VAULT_MALFORMED_SECRET') {
      throw new CredentialVaultError('VAULT_INVALID_PASSWORD', 'Contraseña maestra incorrecta')
    }
    throw error
  } finally {
    kek.fill(0)
  }
}

export function rewrapVaultFile(
  file: VaultFileV1,
  dek: Buffer,
  newPassword: string,
  now: Date = new Date()
): VaultFileV1 {
  assertMasterPassword(newPassword)
  if (!isValidVaultFile(file)) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El archivo del almacén de credenciales no es válido')
  }
  const salt = randomBytes(16)
  const kdf: ScryptParams = {
    name: VAULT_KDF,
    salt: salt.toString('base64'),
    ...SCRYPT_DEFAULTS
  }
  const kek = deriveKek(newPassword, salt, kdf)
  try {
    return {
      ...file,
      kdf,
      wrappedKey: encryptAead(kek, dek, VAULT_AAD_WRAP),
      updatedAt: now.toISOString(),
      generation: file.generation + 1,
      // A master-password change invalidates every previous trusted-device
      // authorization (new wrappedKey/salt and rotated trust token) while
      // preserving an explicit strict-portable policy.
      trust: {
        ...createVaultTrustToken(),
        ...(file.trust?.strictMode ? { strictMode: true } : {})
      }
    }
  } finally {
    kek.fill(0)
  }
}

export function sealBuffer(dek: Buffer, plaintext: Buffer, aad: string): SealedValueV1 {
  if (dek.length !== 32) throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'Clave de cifrado inválida')
  return { v: 1, ...encryptAead(dek, plaintext, aad) }
}

export function openBuffer(dek: Buffer, payload: SealedValueV1, aad: string): Buffer {
  if (dek.length !== 32) throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'Clave de cifrado inválida')
  return decryptAead(dek, payload, aad)
}

export function sealString(dek: Buffer, plaintext: string, aad: string): string {
  return JSON.stringify(sealBuffer(dek, Buffer.from(plaintext, 'utf8'), aad))
}

export function openString(dek: Buffer, sealed: string, aad: string): string {
  let parsed: unknown
  try {
    parsed = JSON.parse(sealed)
  } catch {
    throw new CredentialVaultError('VAULT_MALFORMED_SECRET', 'Dato cifrado inválido')
  }
  if (!parsed || typeof parsed !== 'object' || (parsed as SealedValueV1).v !== 1) {
    throw new CredentialVaultError('VAULT_MALFORMED_SECRET', 'Dato cifrado inválido')
  }
  return openBuffer(dek, parsed as SealedValueV1, aad).toString('utf8')
}

export function sealToToken(dek: Buffer, plaintext: string, aad: string): string {
  const sealed = sealBuffer(dek, Buffer.from(plaintext, 'utf8'), aad)
  return VAULT_TOKEN_PREFIX + Buffer.from(JSON.stringify(sealed), 'utf8').toString('base64url')
}

export function isVaultToken(value: string): boolean {
  return typeof value === 'string' && value.startsWith(VAULT_TOKEN_PREFIX)
}

export function openFromToken(dek: Buffer, token: string, aad: string): string {
  if (!isVaultToken(token)) {
    throw new CredentialVaultError('VAULT_MALFORMED_SECRET', 'Token cifrado inválido')
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.from(token.slice(VAULT_TOKEN_PREFIX.length), 'base64url').toString('utf8'))
  } catch {
    throw new CredentialVaultError('VAULT_MALFORMED_SECRET', 'Token cifrado inválido')
  }
  if (!parsed || typeof parsed !== 'object' || (parsed as SealedValueV1).v !== 1) {
    throw new CredentialVaultError('VAULT_MALFORMED_SECRET', 'Token cifrado inválido')
  }
  return openBuffer(dek, parsed as SealedValueV1, aad).toString('utf8')
}

export function encryptCredentialBackup(
  backupPassword: string,
  plaintext: string,
  now: Date = new Date()
): EncryptedCredentialBackupV1 {
  assertMasterPassword(backupPassword)
  const salt = randomBytes(16)
  const kdf: ScryptParams = {
    name: VAULT_KDF,
    salt: salt.toString('base64'),
    ...SCRYPT_DEFAULTS
  }
  const kek = deriveKek(backupPassword, salt, kdf)
  try {
    const payload = encryptAead(kek, Buffer.from(plaintext, 'utf8'), VAULT_BACKUP_AAD)
    return {
      format: VAULT_BACKUP_FORMAT,
      version: VAULT_BACKUP_VERSION,
      exportedAt: now.toISOString(),
      cipher: VAULT_CIPHER,
      kdf,
      ...payload
    }
  } finally {
    kek.fill(0)
  }
}

export function isValidCredentialBackup(value: unknown): value is EncryptedCredentialBackupV1 {
  if (!value || typeof value !== 'object') return false
  const file = value as Partial<EncryptedCredentialBackupV1>
  return (
    file.format === VAULT_BACKUP_FORMAT &&
    file.version === VAULT_BACKUP_VERSION &&
    file.cipher === VAULT_CIPHER &&
    typeof file.exportedAt === 'string' &&
    typeof file.iv === 'string' &&
    typeof file.tag === 'string' &&
    typeof file.data === 'string' &&
    isValidScryptParams(file.kdf)
  )
}

export function decryptCredentialBackup(file: EncryptedCredentialBackupV1, backupPassword: string): string {
  if (!isValidCredentialBackup(file)) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El respaldo de credenciales no es válido')
  }
  const salt = Buffer.from(file.kdf.salt, 'base64')
  const kek = deriveKek(backupPassword, salt, file.kdf)
  try {
    try {
      return decryptAead(kek, file, VAULT_BACKUP_AAD).toString('utf8')
    } catch (error) {
      if (error instanceof CredentialVaultError) {
        throw new CredentialVaultError('VAULT_INVALID_PASSWORD', 'Contraseña de respaldo incorrecta')
      }
      throw error
    }
  } finally {
    kek.fill(0)
  }
}

/** Constant-time equality for non-secret verification helpers/tests. */
export function safeEqual(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b)
}
