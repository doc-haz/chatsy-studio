import { providerService } from '@main/data/services/ProviderService'

import { CREDENTIAL_SCOPES } from './credentialScopes'
import { isVaultToken } from './vaultCore'
import { openWebSearchSecret, parseProviderApiKeyRef, presetOrigins } from './webSearchCredentialSanitizer'

export {
  collectWebSearchEffectiveOrigins,
  createWebSearchProviderApiKeyRef,
  exportWebSearchProviderOverridesForBackup,
  projectWebSearchProviderOverridesForRenderer,
  sanitizeWebSearchProviderOverridesForStorage
} from './webSearchCredentialSanitizer'

function providerKeyRefAllowsOrigins(providerId: string, effectiveOrigins: readonly string[]): boolean {
  const allowed = new Set(presetOrigins(providerId))
  if (providerId === 'exa') {
    for (const origin of presetOrigins('exa-mcp')) allowed.add(origin)
  }
  return effectiveOrigins.every((origin) => allowed.has(origin))
}

export function resolveWebSearchApiKeys(
  providerId: string,
  entries: readonly string[] | undefined,
  requiredOrigins?: readonly string[]
): string[] {
  if (!entries?.length) return []
  const resolved: string[] = []
  for (const rawEntry of entries) {
    if (typeof rawEntry !== 'string') continue
    const entry = rawEntry.trim()
    if (!entry) continue
    const providerRef = parseProviderApiKeyRef(entry)
    if (providerRef) {
      if (providerRef.providerId !== providerId) continue
      if (requiredOrigins?.length && !providerKeyRefAllowsOrigins(providerId, requiredOrigins)) continue
      try {
        const matched = providerService
          .getApiKeys(providerRef.providerId, { enabled: true })
          .find((candidate) => candidate.id === providerRef.keyId && candidate.isEnabled)
        const key = matched?.key.trim()
        if (key) resolved.push(key)
      } catch {
        // Provider/key no longer available (or vault locked): resolve to no key.
      }
      continue
    }
    if (isVaultToken(entry)) {
      const secret = openWebSearchSecret(
        providerId,
        CREDENTIAL_SCOPES.webSearchApiKey(providerId),
        entry,
        requiredOrigins
      )
      if (secret) resolved.push(secret)
      continue
    }
    // Pre-migration plaintext stored by older builds (or unit fixtures); this
    // branch is main-process-only and never reaches the renderer.
    resolved.push(entry)
  }
  return resolved
}

export function resolveWebSearchBasicAuthPassword(
  providerId: string,
  value: string | undefined,
  requiredOrigins?: readonly string[]
): string {
  const trimmed = (value ?? '').trim()
  if (!trimmed) return ''
  if (!isVaultToken(trimmed)) return trimmed
  return (
    openWebSearchSecret(
      providerId,
      CREDENTIAL_SCOPES.webSearchBasicAuthPassword(providerId),
      trimmed,
      requiredOrigins
    ) ?? ''
  )
}
