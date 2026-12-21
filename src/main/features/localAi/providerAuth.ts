import { providerService } from '@main/data/services/ProviderService'
import type { AuthConfig, Provider } from '@shared/data/types/provider'

import { resolveLocalAiRuntimeAuth, type LocalAiRuntimeAuthResolution } from './auth'

export interface ResolveLocalAiProviderAuthOptions {
  readonly apiKeyOverride?: string
  /** Already resolved key (config builder path) to avoid rotating the key twice. */
  readonly resolvedApiKey?: string
  readonly routeOnly?: boolean
}

/**
 * Resolve LOCAL AI auth for a provider row. `none` never touches stored keys;
 * bearer/custom resolve the selected key through ProviderService and fail
 * closed when the vault is locked or no credential exists.
 */
export function resolveLocalAiProviderAuth(
  provider: Pick<Provider, 'id'>,
  options: ResolveLocalAiProviderAuthOptions = {}
): { readonly authConfig: AuthConfig | null; readonly resolution: LocalAiRuntimeAuthResolution } {
  const authConfig = providerService.getAuthConfig(provider.id)
  const isExplicitNone = authConfig?.type === 'api-key' && authConfig.required === false

  if (isExplicitNone) {
    return {
      authConfig,
      resolution: resolveLocalAiRuntimeAuth({ authConfig, apiKey: undefined, hasStoredKey: false, routeOnly: true })
    }
  }

  if (options.routeOnly) {
    return {
      authConfig,
      resolution: resolveLocalAiRuntimeAuth({ authConfig, apiKey: undefined, hasStoredKey: false, routeOnly: true })
    }
  }

  let apiKey = options.resolvedApiKey
  if (apiKey === undefined) {
    apiKey = providerService.resolveApiKey(provider.id, options.apiKeyOverride).value
  }

  return {
    authConfig,
    resolution: resolveLocalAiRuntimeAuth({
      authConfig,
      apiKey,
      hasStoredKey: Boolean(apiKey)
    })
  }
}
