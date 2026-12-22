import type { WebSearchProviderOverride, WebSearchProviderOverrides } from '@shared/data/preference/preferenceTypes'
import { WEB_SEARCH_PROVIDER_PRESET_MAP } from '@shared/data/presets/webSearchProviders'

import { CREDENTIAL_SCOPES } from './credentialScopes'
import { credentialVault } from './credentialVault'
import { isVaultToken } from './vaultCore'

const PROVIDER_API_KEY_REF_PREFIX = 'provider:'

export interface SealedWebSearchSecret {
  readonly v: 1
  readonly providerId: string
  readonly value: string
  readonly origins?: string[]
}

export function urlOrigins(value: string | undefined): string[] {
  const trimmed = value?.trim()
  if (!trimmed) return []
  try {
    const url = new URL(trimmed)
    return url.protocol === 'http:' || url.protocol === 'https:' ? [url.origin] : []
  } catch {
    return []
  }
}

export function presetOrigins(providerId: string): string[] {
  const preset = (WEB_SEARCH_PROVIDER_PRESET_MAP as Record<string, { capabilities: readonly { apiHost?: string }[] }>)[
    providerId
  ]
  if (!preset) return []
  const origins = new Set<string>()
  for (const capability of preset.capabilities) {
    for (const origin of urlOrigins(capability.apiHost)) origins.add(origin)
  }
  return [...origins].sort()
}

/** Origins the provider may actually call given its preset plus current override hosts. */
export function collectWebSearchEffectiveOrigins(providerId: string, override?: WebSearchProviderOverride): string[] {
  const origins = new Set<string>(presetOrigins(providerId))
  for (const capability of Object.values(override?.capabilities ?? {})) {
    for (const origin of urlOrigins(capability?.apiHost)) origins.add(origin)
  }
  return [...origins].sort()
}

/** Origins a provider credential is authorized for at sealing time. */
function authorizedOriginsAtSealTime(providerId: string, override?: WebSearchProviderOverride): string[] {
  const origins = new Set<string>(collectWebSearchEffectiveOrigins(providerId, override))
  // The Exa key is intentionally shared with ExaMCP; allow both official hosts.
  if (providerId === 'exa') {
    for (const origin of presetOrigins('exa-mcp')) origins.add(origin)
  }
  return [...origins].sort()
}

export function sealWebSearchSecret(providerId: string, scope: string, value: string, origins: string[]): string {
  const payload: SealedWebSearchSecret = { v: 1, providerId, value, origins }
  return credentialVault.sealToken(JSON.stringify(payload), scope)
}

export function openWebSearchSecret(
  providerId: string,
  scope: string,
  token: string,
  requiredOrigins?: readonly string[]
): string | undefined {
  try {
    const parsed: unknown = JSON.parse(credentialVault.openToken(token, scope))
    if (!parsed || typeof parsed !== 'object') return undefined
    const payload = parsed as Partial<SealedWebSearchSecret>
    if (payload.v !== 1 || payload.providerId !== providerId || typeof payload.value !== 'string') return undefined
    if (requiredOrigins?.length) {
      const allowed = new Set(Array.isArray(payload.origins) ? payload.origins : [])
      if (!requiredOrigins.every((origin) => allowed.has(origin))) return undefined
    }
    return payload.value
  } catch {
    return undefined
  }
}

export function createWebSearchProviderApiKeyRef(providerId: string, keyId: string): string {
  return `${PROVIDER_API_KEY_REF_PREFIX}${encodeURIComponent(providerId)}:${encodeURIComponent(keyId)}`
}

export function parseProviderApiKeyRef(value: string): { providerId: string; keyId: string } | undefined {
  if (!value.startsWith(PROVIDER_API_KEY_REF_PREFIX)) return undefined
  const remainder = value.slice(PROVIDER_API_KEY_REF_PREFIX.length)
  const separator = remainder.indexOf(':')
  if (separator <= 0 || separator === remainder.length - 1) return undefined
  try {
    const providerId = decodeURIComponent(remainder.slice(0, separator))
    const keyId = decodeURIComponent(remainder.slice(separator + 1))
    if (!providerId || !keyId) return undefined
    return { providerId, keyId }
  } catch {
    return undefined
  }
}

/**
 * Convert plaintext credentials submitted through the renderer into vault tokens
 * before the preference is stored, cached, or broadcast. Existing opaque refs
 * (provider key refs and vault tokens) pass through unchanged.
 */
export function sanitizeWebSearchProviderOverridesForStorage(
  overrides: WebSearchProviderOverrides
): WebSearchProviderOverrides {
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) return {}
  const sanitized: WebSearchProviderOverrides = {}
  for (const [providerId, rawOverride] of Object.entries(overrides)) {
    if (!rawOverride || typeof rawOverride !== 'object' || Array.isArray(rawOverride)) continue
    const override = rawOverride
    const next: WebSearchProviderOverride = { ...override }
    const authorizedOrigins = authorizedOriginsAtSealTime(providerId, override)

    if (Array.isArray(override.apiKeys)) {
      const apiKeys: string[] = []
      for (const rawKey of override.apiKeys) {
        if (typeof rawKey !== 'string') continue
        const trimmed = rawKey.trim()
        if (!trimmed) continue
        if (parseProviderApiKeyRef(trimmed) || isVaultToken(trimmed)) {
          apiKeys.push(trimmed)
          continue
        }
        apiKeys.push(
          sealWebSearchSecret(providerId, CREDENTIAL_SCOPES.webSearchApiKey(providerId), trimmed, authorizedOrigins)
        )
      }
      next.apiKeys = apiKeys
    }

    if (typeof override.basicAuthPassword === 'string') {
      const trimmed = override.basicAuthPassword.trim()
      if (!trimmed) {
        next.basicAuthPassword = ''
      } else if (isVaultToken(trimmed)) {
        next.basicAuthPassword = trimmed
      } else {
        next.basicAuthPassword = sealWebSearchSecret(
          providerId,
          CREDENTIAL_SCOPES.webSearchBasicAuthPassword(providerId),
          trimmed,
          authorizedOrigins
        )
      }
    }

    sanitized[providerId as keyof WebSearchProviderOverrides] = next
  }
  return sanitized
}

function hasPlaintextWebSearchSecrets(overrides: WebSearchProviderOverrides): boolean {
  for (const override of Object.values(overrides)) {
    if (!override || typeof override !== 'object') continue
    for (const rawKey of override.apiKeys ?? []) {
      if (typeof rawKey !== 'string') continue
      const trimmed = rawKey.trim()
      if (trimmed && !parseProviderApiKeyRef(trimmed) && !isVaultToken(trimmed)) return true
    }
    const password = typeof override.basicAuthPassword === 'string' ? override.basicAuthPassword.trim() : ''
    if (password && !isVaultToken(password)) return true
  }
  return false
}

/**
 * Project a preference value for reads/broadcasts. Never expose a plaintext
 * credential even if an old/unmigrated row is still present: seal it when the
 * vault is unlocked, or fail closed when it is not.
 */
export function projectWebSearchProviderOverridesForRenderer(
  overrides: WebSearchProviderOverrides | null | undefined
): WebSearchProviderOverrides {
  if (!overrides || typeof overrides !== 'object') return {}
  if (!hasPlaintextWebSearchSecrets(overrides)) return overrides
  if (!credentialVault.isUnlocked()) return {}
  try {
    return sanitizeWebSearchProviderOverridesForStorage(overrides)
  } catch {
    return {}
  }
}

/** Decrypt vault token references to raw values while exporting an encrypted backup snapshot. */
export function exportWebSearchProviderOverridesForBackup(
  overrides: WebSearchProviderOverrides
): WebSearchProviderOverrides {
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) return {}
  const exported: WebSearchProviderOverrides = {}
  for (const [providerId, rawOverride] of Object.entries(overrides)) {
    if (!rawOverride || typeof rawOverride !== 'object') continue
    const override: WebSearchProviderOverride = { ...rawOverride }
    if (Array.isArray(override.apiKeys)) {
      override.apiKeys = override.apiKeys.map((entry) => {
        if (!entry.trim() || !isVaultToken(entry)) return entry
        return openWebSearchSecret(providerId, CREDENTIAL_SCOPES.webSearchApiKey(providerId), entry) ?? entry
      })
    }
    if (typeof override.basicAuthPassword === 'string' && isVaultToken(override.basicAuthPassword)) {
      override.basicAuthPassword =
        openWebSearchSecret(
          providerId,
          CREDENTIAL_SCOPES.webSearchBasicAuthPassword(providerId),
          override.basicAuthPassword
        ) ?? override.basicAuthPassword
    }
    exported[providerId as keyof WebSearchProviderOverrides] = override
  }
  return exported
}
