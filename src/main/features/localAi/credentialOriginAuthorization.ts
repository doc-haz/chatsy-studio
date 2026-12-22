import { createHash, randomBytes } from 'node:crypto'

/**
 * Single-use, short-lived main-issued authorizations for binding an existing
 * LOCAL AI credential to an origin that main observed working with that exact
 * secret. Renderer input alone can never mint or replay these receipts.
 */
const AUTHORIZATION_TTL_MS = 5 * 60 * 1000
const MAX_AUTHORIZATIONS = 256

interface LocalAiCredentialOriginAuthorization {
  readonly providerId: string
  readonly keyId: string
  readonly origins: readonly string[]
  readonly secretFingerprint: string
  readonly expiresAtMs: number
}

const authorizations = new Map<string, LocalAiCredentialOriginAuthorization>()

export function fingerprintLocalAiCredentialSecret(secret: string): string {
  return createHash('sha256').update(secret.trim(), 'utf8').digest('hex')
}

function purgeExpired(nowMs: number): void {
  for (const [token, record] of authorizations) {
    if (record.expiresAtMs <= nowMs) authorizations.delete(token)
  }
}

export function issueLocalAiCredentialOriginAuthorization(input: {
  readonly providerId: string
  readonly keyId: string
  readonly origins: readonly string[]
  readonly secret: string
}): string | undefined {
  const origins = [...new Set(input.origins.filter((origin) => origin.length > 0))].sort()
  if (!input.providerId || !input.keyId || !input.secret.trim() || origins.length === 0) {
    return undefined
  }
  const nowMs = Date.now()
  purgeExpired(nowMs)
  while (authorizations.size >= MAX_AUTHORIZATIONS) {
    const oldest = authorizations.keys().next()
    if (oldest.done) break
    authorizations.delete(oldest.value)
  }
  const token = randomBytes(32).toString('base64url')
  authorizations.set(token, {
    providerId: input.providerId,
    keyId: input.keyId,
    origins,
    secretFingerprint: fingerprintLocalAiCredentialSecret(input.secret),
    expiresAtMs: nowMs + AUTHORIZATION_TTL_MS
  })
  return token
}

export function consumeLocalAiCredentialOriginAuthorization(
  token: string,
  expected: {
    readonly providerId: string
    readonly keyId: string
    readonly secret: string
  }
): string[] | undefined {
  const nowMs = Date.now()
  purgeExpired(nowMs)
  const record = authorizations.get(token)
  if (!record) return undefined
  if (record.expiresAtMs <= nowMs) {
    authorizations.delete(token)
    return undefined
  }
  if (
    record.providerId !== expected.providerId ||
    record.keyId !== expected.keyId ||
    record.secretFingerprint !== fingerprintLocalAiCredentialSecret(expected.secret)
  ) {
    return undefined
  }
  authorizations.delete(token)
  return [...record.origins]
}
