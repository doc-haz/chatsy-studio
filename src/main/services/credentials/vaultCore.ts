import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

/**
 * CHATSY credential vault cryptographic primitives.
 *
 * Design:
 * - A random 256-bit data-encryption key (DEK) protects every secret with
 *   AES-256-GCM (authenticated encryption, unique random 96-bit IV per value).
 * - The DEK is wrapped by a key-encryption key (KEK) derived from the master
 *   password with scrypt (memory-hard KDF). The master password is never stored.
 * - Optionally, the same DEK is independently wrapped by a KEK derived from a
 *   256-bit CSPRNG Recovery Key. Both mechanisms use separate salts, KDF
 *   invocations and AAD contexts; neither can derive the other.
 * - Vault format v1 remains readable for migration. New and migrated vaults
 *   use v2.
 *
 * This module is intentionally free of Electron/DB imports so it can be unit
 * tested with fixed vectors and reused by migration/backup code.
 */

export const VAULT_FILE_VERSION = 2
export const VAULT_FILE_VERSION_V1 = 1
export const VAULT_CIPHER = 'aes-256-gcm' as const
export const VAULT_KDF = 'scrypt' as const
export const VAULT_TOKEN_PREFIX = 'CV1:'
export const VAULT_AAD_WRAP_V1 = 'chatsy-vault:v1:wrap-key'
export const VAULT_AAD_WRAP_V2 = 'chatsy-vault:v2:wrap-key'
export const VAULT_AAD_RECOVERY_WRAP = 'chatsy-vault:v2:recovery-key'
export const VAULT_BACKUP_FORMAT = 'chatsy-credential-backup' as const
export const VAULT_BACKUP_VERSION = 1 as const
export const VAULT_BACKUP_AAD = 'chatsy-vault-backup:v1'
export const RECOVERY_KEY_PREFIX = 'CSRK1'
export const RECOVERY_KEY_BYTES = 32
export const RECOVERY_KEY_ENTROPY_BITS = RECOVERY_KEY_BYTES * 8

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

export interface RecoveryKeyEnvelope {
  readonly kdf: ScryptParams
  readonly wrappedKey: AeadPayload
  readonly createdAt: string
}

export interface VaultFileV1 {
  readonly version: typeof VAULT_FILE_VERSION_V1
  readonly cipher: typeof VAULT_CIPHER
  readonly kdf: ScryptParams
  readonly wrappedKey: AeadPayload
  readonly createdAt: string
  readonly updatedAt: string
  readonly generation: number
}

export interface VaultFileV2 {
  readonly version: typeof VAULT_FILE_VERSION
  readonly cipher: typeof VAULT_CIPHER
  readonly kdf: ScryptParams
  readonly wrappedKey: AeadPayload
  readonly recovery?: RecoveryKeyEnvelope
  readonly createdAt: string
  readonly updatedAt: string
  readonly generation: number
}

export type VaultFile = VaultFileV1 | VaultFileV2

export interface SealedValueV1 extends AeadPayload {
  readonly v: 1
}

export type VaultErrorCode =
  | 'VAULT_UNINITIALIZED'
  | 'VAULT_LOCKED'
  | 'VAULT_INVALID_PASSWORD'
  | 'VAULT_INVALID_RECOVERY_KEY'
  | 'VAULT_RECOVERY_NOT_CONFIGURED'
  | 'VAULT_MALFORMED_FILE'
  | 'VAULT_MALFORMED_SECRET'
  | 'VAULT_WEAK_PASSWORD'
  | 'VAULT_BUSY'
  | 'VAULT_RESET_CONFIRMATION_INVALID'
  | 'VAULT_RESET_SNAPSHOT_INVALID'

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

function deriveKek(
  secret: string | Buffer,
  salt: Buffer,
  params: Pick<ScryptParams, 'N' | 'r' | 'p' | 'keyLength'>
): Buffer {
  const maxmem = Math.max(64 * 1024 * 1024, params.N * params.r * 256)
  return scryptSync(secret, salt, params.keyLength, {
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

function isValidScryptSalt(value: unknown): value is string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return false
  const decoded = Buffer.from(value, 'base64')
  return decoded.length >= 16 && decoded.length <= 64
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

function isValidAeadPayload(value: unknown): value is AeadPayload {
  if (!value || typeof value !== 'object') return false
  const payload = value as Partial<AeadPayload>
  if (typeof payload.iv !== 'string' || typeof payload.tag !== 'string' || typeof payload.data !== 'string') {
    return false
  }
  return Buffer.from(payload.iv, 'base64').length === 12 && Buffer.from(payload.tag, 'base64').length === 16
}

function isValidRecoveryEnvelope(value: unknown): value is RecoveryKeyEnvelope {
  if (!value || typeof value !== 'object') return false
  const envelope = value as Partial<RecoveryKeyEnvelope>
  return (
    isValidScryptParams(envelope.kdf) &&
    isValidAeadPayload(envelope.wrappedKey) &&
    typeof envelope.createdAt === 'string'
  )
}

export function isValidVaultFile(value: unknown): value is VaultFile {
  if (!value || typeof value !== 'object') return false
  const file = value as Partial<VaultFile> & { recovery?: unknown }
  if (file.version !== VAULT_FILE_VERSION_V1 && file.version !== VAULT_FILE_VERSION) return false
  if (file.cipher !== VAULT_CIPHER) return false
  if (!isValidScryptParams(file.kdf)) return false
  if (!isValidAeadPayload(file.wrappedKey)) return false
  if (file.version === VAULT_FILE_VERSION && file.recovery !== undefined && !isValidRecoveryEnvelope(file.recovery)) {
    return false
  }
  return (
    typeof file.createdAt === 'string' &&
    typeof file.updatedAt === 'string' &&
    Number.isInteger(file.generation) &&
    (file.generation as number) >= 1
  )
}

export function hasRecoveryKey(file: VaultFile): boolean {
  return file.version === VAULT_FILE_VERSION && file.recovery !== undefined
}

function createPasswordWrap(
  password: string,
  dek: Buffer
): {
  kdf: ScryptParams
  wrappedKey: AeadPayload
} {
  assertMasterPassword(password)
  const salt = randomBytes(16)
  const kdf: ScryptParams = {
    name: VAULT_KDF,
    salt: salt.toString('base64'),
    ...SCRYPT_DEFAULTS
  }
  const kek = deriveKek(password, salt, kdf)
  try {
    return { kdf, wrappedKey: encryptAead(kek, dek, VAULT_AAD_WRAP_V2) }
  } finally {
    kek.fill(0)
  }
}

const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const RECOVERY_KEY_KEY_CHARS = 52
const RECOVERY_KEY_CHECKSUM_BYTES = 5
const RECOVERY_KEY_CHECKSUM_CHARS = 8
const RECOVERY_KEY_BODY_CHARS = RECOVERY_KEY_KEY_CHARS + RECOVERY_KEY_CHECKSUM_CHARS
const RECOVERY_KEY_DOMAIN = 'chatsy-vault-recovery-key:v1'

function encodeCrockfordBase32(bytes: Buffer): string {
  let buffer = 0
  let bits = 0
  let output = ''
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte
    bits += 8
    while (bits >= 5) {
      bits -= 5
      output += CROCKFORD_ALPHABET[(buffer >>> bits) & 31]
    }
    buffer &= (1 << bits) - 1
  }
  if (bits > 0) output += CROCKFORD_ALPHABET[(buffer << (5 - bits)) & 31]
  return output
}

function decodeCrockfordBase32(input: string): Buffer | null {
  let buffer = 0
  let bits = 0
  const bytes: number[] = []
  for (const char of input) {
    const value = CROCKFORD_ALPHABET.indexOf(char)
    if (value < 0) return null
    buffer = (buffer << 5) | value
    bits += 5
    while (bits >= 8) {
      bits -= 8
      bytes.push((buffer >>> bits) & 0xff)
    }
    buffer &= (1 << bits) - 1
  }
  if (bits > 0 && buffer !== 0) return null
  return Buffer.from(bytes)
}

function recoveryKeyChecksum(keyBytes: Buffer): Buffer {
  return createHash('sha256')
    .update(`${RECOVERY_KEY_DOMAIN}\0`)
    .update(keyBytes)
    .digest()
    .subarray(0, RECOVERY_KEY_CHECKSUM_BYTES)
}

function encodeRecoveryKey(keyBytes: Buffer): string {
  if (keyBytes.length !== RECOVERY_KEY_BYTES) {
    throw new CredentialVaultError('VAULT_MALFORMED_SECRET', 'Longitud de Recovery Key inválida')
  }
  const body = encodeCrockfordBase32(keyBytes) + encodeCrockfordBase32(recoveryKeyChecksum(keyBytes))
  const groups = body.match(/.{1,5}/g) ?? []
  return `${RECOVERY_KEY_PREFIX}-${groups.join('-')}`
}

function parseRecoveryKey(input: string): Buffer | null {
  if (typeof input !== 'string') return null
  const cleaned = input
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '')
  const body = cleaned.startsWith(RECOVERY_KEY_PREFIX) ? cleaned.slice(RECOVERY_KEY_PREFIX.length) : cleaned
  if (body.length !== RECOVERY_KEY_BODY_CHARS) return null
  const keyPart = body.slice(0, RECOVERY_KEY_KEY_CHARS)
  const checksumPart = body.slice(RECOVERY_KEY_KEY_CHARS)
  const keyBytes = decodeCrockfordBase32(keyPart)
  if (!keyBytes || keyBytes.length !== RECOVERY_KEY_BYTES) return null
  if (encodeCrockfordBase32(keyBytes) !== keyPart) {
    keyBytes.fill(0)
    return null
  }
  const checksum = decodeCrockfordBase32(checksumPart)
  if (!checksum || checksum.length !== RECOVERY_KEY_CHECKSUM_BYTES) {
    keyBytes.fill(0)
    return null
  }
  const expected = recoveryKeyChecksum(keyBytes)
  if (!timingSafeEqual(checksum, expected)) {
    keyBytes.fill(0)
    return null
  }
  return keyBytes
}

export function generateRecoveryKey(): string {
  const keyBytes = randomBytes(RECOVERY_KEY_BYTES)
  try {
    return encodeRecoveryKey(keyBytes)
  } finally {
    keyBytes.fill(0)
  }
}

export function isValidRecoveryKey(value: string): boolean {
  const keyBytes = parseRecoveryKey(value)
  if (!keyBytes) return false
  keyBytes.fill(0)
  return true
}

function createRecoveryEnvelope(
  dek: Buffer,
  now: Date
): {
  recovery: RecoveryKeyEnvelope
  recoveryKey: string
} {
  const keyBytes = randomBytes(RECOVERY_KEY_BYTES)
  const salt = randomBytes(16)
  const kdf: ScryptParams = {
    name: VAULT_KDF,
    salt: salt.toString('base64'),
    ...SCRYPT_DEFAULTS
  }
  let kek: Buffer | null = null
  try {
    kek = deriveKek(keyBytes, salt, kdf)
    const wrappedKey = encryptAead(kek, dek, VAULT_AAD_RECOVERY_WRAP)
    return {
      recovery: { kdf, wrappedKey, createdAt: now.toISOString() },
      recoveryKey: encodeRecoveryKey(keyBytes)
    }
  } finally {
    keyBytes.fill(0)
    kek?.fill(0)
  }
}

export interface CreateVaultFileOptions {
  readonly now?: Date
  readonly generateRecoveryKey?: boolean
}

export function createVaultFile(
  password: string,
  options: CreateVaultFileOptions = {}
): { file: VaultFileV2; dek: Buffer; recoveryKey?: string } {
  assertMasterPassword(password)
  const now = options.now ?? new Date()
  const dek = randomBytes(32)
  const wrap = createPasswordWrap(password, dek)
  const recoveryResult = options.generateRecoveryKey ? createRecoveryEnvelope(dek, now) : null
  const timestamp = now.toISOString()
  return {
    file: {
      version: VAULT_FILE_VERSION,
      cipher: VAULT_CIPHER,
      kdf: wrap.kdf,
      wrappedKey: wrap.wrappedKey,
      ...(recoveryResult ? { recovery: recoveryResult.recovery } : {}),
      createdAt: timestamp,
      updatedAt: timestamp,
      generation: 1
    },
    dek,
    ...(recoveryResult ? { recoveryKey: recoveryResult.recoveryKey } : {})
  }
}

function wrapAadForVersion(version: VaultFile['version']): string {
  return version === VAULT_FILE_VERSION_V1 ? VAULT_AAD_WRAP_V1 : VAULT_AAD_WRAP_V2
}

export function unlockVaultFile(file: VaultFile, password: string): Buffer {
  if (!isValidVaultFile(file)) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El archivo del almacén de credenciales no es válido')
  }
  const salt = Buffer.from(file.kdf.salt, 'base64')
  const kek = deriveKek(password, salt, file.kdf)
  try {
    const dek = decryptAead(kek, file.wrappedKey, wrapAadForVersion(file.version))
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

export function unlockVaultFileWithRecoveryKey(file: VaultFile, recoveryKey: string): Buffer {
  if (!isValidVaultFile(file)) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El archivo del almacén de credenciales no es válido')
  }
  if (file.version !== VAULT_FILE_VERSION || !file.recovery) {
    throw new CredentialVaultError(
      'VAULT_RECOVERY_NOT_CONFIGURED',
      'Este almacén no tiene una Recovery Key configurada'
    )
  }
  const keyBytes = parseRecoveryKey(recoveryKey)
  if (!keyBytes) {
    throw new CredentialVaultError('VAULT_INVALID_RECOVERY_KEY', 'Recovery Key incorrecta')
  }
  const salt = Buffer.from(file.recovery.kdf.salt, 'base64')
  let kek: Buffer | null = null
  try {
    kek = deriveKek(keyBytes, salt, file.recovery.kdf)
    const dek = decryptAead(kek, file.recovery.wrappedKey, VAULT_AAD_RECOVERY_WRAP)
    if (dek.length !== 32) {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'La clave del almacén no es válida')
    }
    return dek
  } catch (error) {
    if (error instanceof CredentialVaultError && error.code === 'VAULT_MALFORMED_SECRET') {
      throw new CredentialVaultError('VAULT_INVALID_RECOVERY_KEY', 'Recovery Key incorrecta')
    }
    throw error
  } finally {
    keyBytes.fill(0)
    kek?.fill(0)
  }
}

export function rewrapVaultFile(
  file: VaultFile,
  dek: Buffer,
  newPassword: string,
  now: Date = new Date()
): VaultFileV2 {
  assertMasterPassword(newPassword)
  if (!isValidVaultFile(file)) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El archivo del almacén de credenciales no es válido')
  }
  if (dek.length !== 32) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'Clave de cifrado inválida')
  }
  const wrap = createPasswordWrap(newPassword, dek)
  const recovery = file.version === VAULT_FILE_VERSION && file.recovery ? { recovery: file.recovery } : {}
  return {
    version: VAULT_FILE_VERSION,
    cipher: VAULT_CIPHER,
    kdf: wrap.kdf,
    wrappedKey: wrap.wrappedKey,
    ...recovery,
    createdAt: file.createdAt,
    updatedAt: now.toISOString(),
    generation: file.generation + 1
  }
}

export interface AddRecoveryKeyOptions {
  readonly password?: string
  readonly now?: Date
}

export function addRecoveryKeyToVaultFile(
  file: VaultFile,
  dek: Buffer,
  options: AddRecoveryKeyOptions = {}
): { file: VaultFileV2; recoveryKey: string } {
  if (!isValidVaultFile(file)) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El archivo del almacén de credenciales no es válido')
  }
  if (dek.length !== 32) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'Clave de cifrado inválida')
  }
  const now = options.now ?? new Date()
  let baseFile: VaultFileV2
  if (file.version === VAULT_FILE_VERSION_V1) {
    if (typeof options.password !== 'string') {
      throw new CredentialVaultError(
        'VAULT_INVALID_PASSWORD',
        'Se requiere la contraseña maestra para actualizar el formato del almacén'
      )
    }
    const wrap = createPasswordWrap(options.password, dek)
    baseFile = {
      version: VAULT_FILE_VERSION,
      cipher: VAULT_CIPHER,
      kdf: wrap.kdf,
      wrappedKey: wrap.wrappedKey,
      createdAt: file.createdAt,
      updatedAt: now.toISOString(),
      generation: file.generation
    }
  } else {
    baseFile = file
  }
  const { recovery, recoveryKey } = createRecoveryEnvelope(dek, now)
  return {
    file: {
      ...baseFile,
      recovery,
      updatedAt: now.toISOString(),
      generation: baseFile.generation + 1
    },
    recoveryKey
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
