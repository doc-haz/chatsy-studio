import { credentialVault } from './credentialVault'
import { openBuffer, sealBuffer, type SealedValueV1 } from './vaultCore'

/**
 * Preference keys whose values may contain credentials. These are sealed at
 * rest when the portable/encrypted credential policy is active. Non-sensitive
 * preferences stay plaintext for diagnostics/backup compatibility.
 */
export const SENSITIVE_PREFERENCE_KEYS = [
  'data.backup.nutstore.token',
  'data.backup.s3.access_key_id',
  'data.backup.s3.secret_access_key',
  'data.backup.webdav.pass',
  'data.integration.joplin.token',
  'data.integration.notion.api_key',
  'data.integration.siyuan.token',
  'data.integration.yuque.token',
  'feature.api_gateway.api_key',
  // Structured preferences that carry nested API keys / passwords / tokens.
  'chat.web_search.provider_overrides',
  'feature.file_processing.overrides',
  'feature.binary.install_settings',
  'feature.code_cli.configs'
] as const

export type SensitivePreferenceKey = (typeof SENSITIVE_PREFERENCE_KEYS)[number]

const SENSITIVE_PREFERENCE_KEY_SET = new Set<string>(SENSITIVE_PREFERENCE_KEYS)

export interface SealedPreferenceEnvelope extends SealedValueV1 {
  readonly __chatsyVault: 1
  readonly kind: 'preference'
}

export function isSensitivePreferenceKey(key: string): key is SensitivePreferenceKey {
  return SENSITIVE_PREFERENCE_KEY_SET.has(key)
}

const preferenceAad = (key: string) => `chatsy:preference:${key}:v1`

export function isSealedPreferenceValue(value: unknown): value is SealedPreferenceEnvelope {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Record<string, unknown>
  return (
    candidate.__chatsyVault === 1 &&
    candidate.kind === 'preference' &&
    candidate.v === 1 &&
    typeof candidate.iv === 'string' &&
    typeof candidate.tag === 'string' &&
    typeof candidate.data === 'string'
  )
}

function isPlainEmpty(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return true
  if (Array.isArray(value) && value.length === 0) return true
  if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) return true
  return false
}

/** Prepare a preference value for SQLite persistence. */
export function encodePreferenceValue(key: string, value: unknown): unknown {
  if (!isSensitivePreferenceKey(key) || isPlainEmpty(value)) return value
  if (!credentialVault.requiresEncryptedSecrets()) return value
  const dek = credentialVault.getDekOrThrow()
  const sealed = sealBuffer(dek, Buffer.from(JSON.stringify(value), 'utf8'), preferenceAad(key))
  const envelope: SealedPreferenceEnvelope = {
    ...sealed,
    __chatsyVault: 1,
    kind: 'preference'
  }
  return envelope
}

/** Decode a preference value, falling back to the default while locked. */
export function decodePreferenceValue<T>(key: string, stored: unknown, defaultValue: T): T {
  if (!isSealedPreferenceValue(stored)) {
    if (isSensitivePreferenceKey(key) && credentialVault.requiresEncryptedSecrets() && !credentialVault.isUnlocked()) {
      // Never expose legacy plaintext secrets while the vault is locked; the
      // migration seals them once the owner initializes/unlocks the vault.
      return defaultValue
    }
    return (stored ?? defaultValue) as T
  }
  if (!credentialVault.isUnlocked()) return defaultValue
  try {
    const dek = credentialVault.getDekOrThrow()
    return JSON.parse(openBuffer(dek, stored, preferenceAad(key)).toString('utf8')) as T
  } catch {
    return defaultValue
  }
}

/** Whether a value held in the preference cache/row is still legacy plaintext. */
export function isLegacyPlaintextPreferenceValue(key: string, stored: unknown): boolean {
  return isSensitivePreferenceKey(key) && !isSealedPreferenceValue(stored) && !isPlainEmpty(stored)
}
