import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto'

export const TASTE_CRYPTO_VERSION = 1 as const

const KEY_BYTES = 32
const IV_BYTES = 12
const TAG_BYTES = 16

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
  public readonly code: 'TASTE_KEY_INVALID' | 'TASTE_PAYLOAD_CORRUPT'

  constructor(code: TasteCryptoError['code'], message?: string) {
    super(message ?? code)
    this.name = 'TasteCryptoError'
    this.code = code
  }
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
