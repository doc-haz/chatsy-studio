import type { ApiKeyEntry, AuthConfig, AuthType } from '@shared/data/types/provider'

import { credentialVault, isCredentialVaultError } from './credentialVault'
import { CredentialVaultError, openBuffer, sealBuffer, type SealedValueV1 } from './vaultCore'

/**
 * Encrypted storage envelopes for `user_provider.api_keys` and `auth_config`.
 *
 * Metadata (key ids/labels/enabled flags and auth type) stays clear so the
 * provider list remains usable while the vault is locked; secret material is
 * sealed with AES-256-GCM under the vault DEK and bound to the provider id by
 * additional authenticated data (AAD).
 */

export interface SealedApiKeysEnvelope extends SealedValueV1 {
  readonly __chatsyVault: 1
  readonly kind: 'apiKeys'
  readonly meta: Array<Omit<ApiKeyEntry, 'key'>>
}

export interface SealedAuthConfigEnvelope extends SealedValueV1 {
  readonly __chatsyVault: 1
  readonly kind: 'authConfig'
  readonly authType?: AuthType
}

export type SealedProviderEnvelope = SealedApiKeysEnvelope | SealedAuthConfigEnvelope

const API_KEYS_AAD = (providerId: string) => `chatsy:provider:${providerId}:api_keys:v1`
const AUTH_CONFIG_AAD = (providerId: string) => `chatsy:provider:${providerId}:auth_config:v1`

function isAeadEnvelope(value: unknown): value is SealedValueV1 & { __chatsyVault: 1; kind: string } {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Record<string, unknown>
  return (
    candidate.__chatsyVault === 1 &&
    candidate.v === 1 &&
    typeof candidate.kind === 'string' &&
    typeof candidate.iv === 'string' &&
    typeof candidate.tag === 'string' &&
    typeof candidate.data === 'string'
  )
}

export function isSealedApiKeys(value: unknown): value is SealedApiKeysEnvelope {
  return isAeadEnvelope(value) && value.kind === 'apiKeys' && Array.isArray((value as SealedApiKeysEnvelope).meta)
}

export function isSealedAuthConfig(value: unknown): value is SealedAuthConfigEnvelope {
  return isAeadEnvelope(value) && value.kind === 'authConfig'
}

export function isEncryptedProviderValue(value: unknown): boolean {
  return isSealedApiKeys(value) || isSealedAuthConfig(value)
}

/** Encode API keys for persistence, encrypting values whenever the vault is required. */
export function encodeProviderApiKeys(providerId: string, apiKeys: ApiKeyEntry[]): ApiKeyEntry[] {
  if (apiKeys.length === 0) return []
  if (!credentialVault.requiresEncryptedSecrets()) return apiKeys
  const dek = requireVaultDekForWrite()
  const meta = apiKeys.map(({ id, label, isEnabled }) => ({
    id,
    ...(label !== undefined ? { label } : {}),
    isEnabled
  }))
  const sealed = sealBuffer(dek, Buffer.from(JSON.stringify(apiKeys), 'utf8'), API_KEYS_AAD(providerId))
  const envelope: SealedApiKeysEnvelope = {
    ...sealed,
    __chatsyVault: 1,
    kind: 'apiKeys',
    meta
  }
  return envelope as unknown as ApiKeyEntry[]
}

/** Decode API keys. With `allowLockedMetadata`, returns clear metadata only while locked. */
export function decodeProviderApiKeys(providerId: string, stored: unknown, allowLockedMetadata = false): ApiKeyEntry[] {
  if (Array.isArray(stored)) {
    const keys = stored as ApiKeyEntry[]
    if (credentialVault.requiresEncryptedSecrets() && !credentialVault.isUnlocked()) {
      if (!allowLockedMetadata) requireVaultDekForRead()
      return keys.map((entry) => ({ ...entry, key: '' }))
    }
    return keys
  }
  if (!isSealedApiKeys(stored)) {
    if (stored == null) return []
    return []
  }
  if (!credentialVault.isUnlocked()) {
    if (!allowLockedMetadata) {
      requireVaultDekForRead()
    }
    return stored.meta.map((entry) => ({ ...entry, key: '' }))
  }
  const dek = requireVaultDekForRead()
  const decoded = JSON.parse(openBuffer(dek, stored, API_KEYS_AAD(providerId)).toString('utf8')) as ApiKeyEntry[]
  return Array.isArray(decoded) ? decoded : []
}

function authConfigContainsSecret(authConfig: AuthConfig): boolean {
  switch (authConfig.type) {
    case 'oauth':
      return Boolean(authConfig.accessToken || authConfig.refreshToken)
    case 'iam-aws':
      return Boolean(authConfig.accessKeyId || authConfig.secretAccessKey)
    case 'iam-gcp':
      return Boolean(authConfig.credentials && Object.keys(authConfig.credentials).length > 0)
    default:
      return false
  }
}

/** Encode auth config for persistence. */
export function encodeProviderAuthConfig(
  providerId: string,
  authConfig: AuthConfig | null | undefined
): AuthConfig | null {
  if (authConfig == null) return null
  if (!authConfigContainsSecret(authConfig)) return authConfig
  if (!credentialVault.requiresEncryptedSecrets()) return authConfig
  const dek = requireVaultDekForWrite()
  const sealed = sealBuffer(dek, Buffer.from(JSON.stringify(authConfig), 'utf8'), AUTH_CONFIG_AAD(providerId))
  const envelope: SealedAuthConfigEnvelope = {
    ...sealed,
    __chatsyVault: 1,
    kind: 'authConfig',
    ...(authConfig.type ? { authType: authConfig.type } : {})
  }
  return envelope as unknown as AuthConfig
}

/** Decode auth config. With `allowLockedMetadata`, returns a type-only shell while locked. */
export function decodeProviderAuthConfig(
  providerId: string,
  stored: unknown,
  allowLockedMetadata = false
): AuthConfig | null {
  if (stored == null) return null
  if (isSealedAuthConfig(stored)) {
    if (!credentialVault.isUnlocked()) {
      if (!allowLockedMetadata) requireVaultDekForRead()
      return lockedAuthConfigShell(stored.authType)
    }
    const dek = requireVaultDekForRead()
    return JSON.parse(openBuffer(dek, stored, AUTH_CONFIG_AAD(providerId)).toString('utf8')) as AuthConfig
  }
  if (isAeadEnvelope(stored)) {
    // Wrong envelope kind or corrupted metadata: fail closed for credential reads.
    if (!allowLockedMetadata) requireVaultDekForRead()
    return null
  }
  const authConfig = stored as AuthConfig
  if (
    credentialVault.requiresEncryptedSecrets() &&
    !credentialVault.isUnlocked() &&
    authConfigContainsSecret(authConfig)
  ) {
    if (!allowLockedMetadata) requireVaultDekForRead()
    return lockedAuthConfigShell(authConfig.type)
  }
  return authConfig
}

function lockedAuthConfigShell(authType: AuthType | undefined): AuthConfig | null {
  switch (authType) {
    case undefined:
      return null
    case 'api-key':
      return { type: 'api-key' }
    case 'oauth':
      return { type: 'oauth', clientId: '' }
    case 'iam-aws':
      return { type: 'iam-aws', region: '' }
    case 'api-key-aws':
      return { type: 'api-key-aws', region: '' }
    case 'iam-gcp':
      return { type: 'iam-gcp', project: '', location: '' }
    case 'iam-azure':
      return { type: 'iam-azure', apiVersion: '' }
    default:
      return null
  }
}

function requireVaultDekForWrite(): Buffer {
  // Triggers the appropriate VAULT_UNINITIALIZED / VAULT_LOCKED error.
  return credentialVault.getDekOrThrow()
}

function requireVaultDekForRead(): Buffer {
  return credentialVault.getDekOrThrow()
}

export function isVaultCredentialError(error: unknown): error is CredentialVaultError {
  return isCredentialVaultError(error) || error instanceof CredentialVaultError
}
