import { providerService } from '@main/data/services/ProviderService'
import type { AuthConfig, Provider } from '@shared/data/types/provider'

import { resolveLocalAiRuntimeAuth, type LocalAiRuntimeAuthResolution } from './auth'
import { LocalAiTransportError } from './errors'
import { localAiHasCredentialBindingForOrigin, localAiHasLegacySecretHeaders } from './settings'

export interface ResolveLocalAiProviderAuthOptions {
  readonly apiKeyOverride?: string
  /** Exact destination origin; stored keys are only usable when bound to it. */
  readonly targetOrigin?: string
  readonly routeOnly?: boolean
}

/**
 * Resolve LOCAL AI auth for a provider row. `none` never touches stored keys;
 * bearer/custom resolve the selected key through ProviderService and fail
 * closed when the vault is locked, no credential exists, or the stored key is
 * not bound to the destination origin by the main-owned per-key binding.
 */
export function resolveLocalAiProviderAuth(
  provider: Pick<Provider, 'id' | 'settings'>,
  options: ResolveLocalAiProviderAuthOptions = {}
): { readonly authConfig: AuthConfig | null; readonly resolution: LocalAiRuntimeAuthResolution } {
  if (localAiHasLegacySecretHeaders(provider.settings)) {
    throw new LocalAiTransportError(
      'POLICY_BLOCKED',
      'policy',
      'El proveedor tiene cabeceras sensibles fuera del almacén de credenciales; migra la credencial antes de continuar'
    )
  }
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

  const targetOrigin = options.targetOrigin
  if (!targetOrigin) {
    throw new LocalAiTransportError(
      'POLICY_BLOCKED',
      'policy',
      'No se pudo determinar el origen de destino para usar la credencial guardada'
    )
  }
  if (!localAiHasCredentialBindingForOrigin(provider.settings, targetOrigin)) {
    throw new LocalAiTransportError(
      'AUTH_REQUIRED',
      'auth',
      'La credencial guardada no está vinculada a este destino; vuelve a introducirla para autorizarlo',
      { retriable: false }
    )
  }

  const apiKey = providerService.resolveApiKey(provider.id, options.apiKeyOverride, {
    requiredOrigin: targetOrigin
  }).value

  return {
    authConfig,
    resolution: resolveLocalAiRuntimeAuth({
      authConfig,
      apiKey,
      hasStoredKey: Boolean(apiKey)
    })
  }
}
