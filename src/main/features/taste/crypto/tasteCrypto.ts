import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export const TASTE_CRYPTO_VERSION = 1 as const

export const TASTE_TRANSFER_KDF_VERSION = 1 as const
export const TASTE_TRANSFER_SCRYPT_N = 32768
export const TASTE_TRANSFER_SCRYPT_R = 8
export const TASTE_TRANSFER_SCRYPT_P = 1
export const TASTE_TRANSFER_KEYLEN = 32
export const TASTE_TRANSFER_SALT_BYTES = 16
export const TASTE_TRANSFER_PASSWORD_MIN_LENGTH = 12
export const TASTE_TRANSFER_PASSWORD_MAX_LENGTH = 1024
const TASTE_TRANSFER_MAXMEM = 64 * 1024 * 1024

export interface TasteTransferKdfProfile {
  readonly id: 'scrypt-v1'
  readonly algorithm: 'scrypt'
  readonly version: typeof TASTE_TRANSFER_KDF_VERSION
  readonly n: number
  readonly r: number
  readonly p: number
  readonly keylen: number
}

export const TASTE_TRANSFER_KDF_PROFILES = Object.freeze([
  {
    id: 'scrypt-v1',
    algorithm: 'scrypt',
    version: TASTE_TRANSFER_KDF_VERSION,
    n: TASTE_TRANSFER_SCRYPT_N,
    r: TASTE_TRANSFER_SCRYPT_R,
    p: TASTE_TRANSFER_SCRYPT_P,
    keylen: TASTE_TRANSFER_KEYLEN
  }
] as const) satisfies readonly TasteTransferKdfProfile[]

const KEY_BYTES = 32
const IV_BYTES = 12
const TAG_BYTES = 16

export interface TasteTransferKdf {
  readonly algorithm: 'scrypt'
  readonly version: typeof TASTE_TRANSFER_KDF_VERSION
  readonly n: number
  readonly r: number
  readonly p: number
  readonly keylen: number
  readonly salt: string
}

export function deriveTasteKey(secret: Buffer, salt: Buffer | string, info: string): Buffer {
  const derived = hkdfSync('sha256', secret, salt, info, KEY_BYTES)
  return Buffer.from(derived)
}

export interface TasteSealedPayload {
  readonly v: typeof TASTE_CRYPTO_VERSION
  readonly iv: string
  readonly tag: string
  readonly data: string
}

export class TasteCryptoError extends Error {
  public readonly code: 'TASTE_KEY_INVALID' | 'TASTE_PAYLOAD_CORRUPT' | 'TASTE_KDF_UNSUPPORTED' | 'TASTE_PASSWORD_WEAK'

  constructor(code: TasteCryptoError['code'], message?: string) {
    super(message ?? code)
    this.name = 'TasteCryptoError'
    this.code = code
  }
}

function characterClasses(value: string): number {
  let classes = 0
  if (/[a-z]/.test(value)) classes += 1
  if (/[A-Z]/.test(value)) classes += 1
  if (/[0-9]/.test(value)) classes += 1
  if (/[^A-Za-z0-9]/.test(value)) classes += 1
  return classes
}

export function assertTransferPasswordPolicy(password: string): void {
  if (password.length < TASTE_TRANSFER_PASSWORD_MIN_LENGTH) {
    throw new TasteCryptoError('TASTE_PASSWORD_WEAK', 'transfer password is too short')
  }
  if (password.length > TASTE_TRANSFER_PASSWORD_MAX_LENGTH) {
    throw new TasteCryptoError('TASTE_PASSWORD_WEAK', 'transfer password is too long')
  }
  if (characterClasses(password) < 3 || /^(.)\1+$/.test(password)) {
    throw new TasteCryptoError('TASTE_PASSWORD_WEAK', 'transfer password does not meet the entropy policy')
  }
}

export function createTransferKdf(): TasteTransferKdf {
  return {
    algorithm: 'scrypt',
    version: TASTE_TRANSFER_KDF_VERSION,
    n: TASTE_TRANSFER_SCRYPT_N,
    r: TASTE_TRANSFER_SCRYPT_R,
    p: TASTE_TRANSFER_SCRYPT_P,
    keylen: TASTE_TRANSFER_KEYLEN,
    salt: randomBytes(TASTE_TRANSFER_SALT_BYTES).toString('base64')
  }
}

export function validateTransferKdf(kdf: TasteTransferKdf): void {
  const salt = Buffer.from(kdf.salt, 'base64')
  const authorized = TASTE_TRANSFER_KDF_PROFILES.some(
    (profile) =>
      profile.algorithm === kdf.algorithm &&
      profile.version === kdf.version &&
      profile.n === kdf.n &&
      profile.r === kdf.r &&
      profile.p === kdf.p &&
      profile.keylen === kdf.keylen
  )
  const memoryBytes = 128 * kdf.n * kdf.r
  if (!authorized || salt.length < 16 || salt.length > 64 || memoryBytes > TASTE_TRANSFER_MAXMEM) {
    throw new TasteCryptoError('TASTE_KDF_UNSUPPORTED', 'unsupported or downgraded transfer KDF parameters')
  }
}

export function deriveTransferKey(password: string, kdf: TasteTransferKdf): Buffer {
  validateTransferKdf(kdf)
  return scryptSync(password, Buffer.from(kdf.salt, 'base64'), kdf.keylen, {
    N: kdf.n,
    r: kdf.r,
    p: kdf.p,
    maxmem: TASTE_TRANSFER_MAXMEM
  })
}

function assertKey(key: Buffer): void {
  if (!Buffer.isBuffer(key) || key.length !== KEY_BYTES) {
    throw new TasteCryptoError('TASTE_KEY_INVALID', 'TASTE requires a 32-byte key')
  }
}

export function isTasteSealedPayload(value: unknown): value is TasteSealedPayload {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Record<string, unknown>
  return (
    candidate.v === TASTE_CRYPTO_VERSION &&
    typeof candidate.iv === 'string' &&
    typeof candidate.tag === 'string' &&
    typeof candidate.data === 'string'
  )
}

export function sealTastePayload(key: Buffer, plaintext: string, aad: string): TasteSealedPayload {
  assertKey(key)
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(aad, 'utf8'))
  const data = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  if (tag.length !== TAG_BYTES) throw new TasteCryptoError('TASTE_PAYLOAD_CORRUPT')
  return {
    v: TASTE_CRYPTO_VERSION,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: data.toString('base64')
  }
}

export function openTastePayload(key: Buffer, sealed: TasteSealedPayload, aad: string): string {
  assertKey(key)
  if (!isTasteSealedPayload(sealed)) throw new TasteCryptoError('TASTE_PAYLOAD_CORRUPT')
  const iv = Buffer.from(sealed.iv, 'base64')
  const tag = Buffer.from(sealed.tag, 'base64')
  const data = Buffer.from(sealed.data, 'base64')
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
    throw new TasteCryptoError('TASTE_PAYLOAD_CORRUPT')
  }
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAAD(Buffer.from(aad, 'utf8'))
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
  } catch {
    throw new TasteCryptoError('TASTE_PAYLOAD_CORRUPT')
  }
}

export function constantTimeEqual(left: Buffer, right: Buffer): boolean {
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}
