import {
  authConfigToLocalAiAuthContract,
  buildLocalAiAuthHeaders,
  isSensitiveExtraHeaderName,
  isValidLocalAiHeaderName
} from '@shared/data/localAi/authMapping'
import type { LocalAiAuthMode } from '@shared/data/types/localAiContract'
import type { AuthConfig } from '@shared/data/types/provider'

import { LocalAiTransportError } from './errors'

export interface LocalAiRuntimeAuthResolution {
  readonly mode: LocalAiAuthMode
  readonly headers: Record<string, string>
  /** Value handed to SDK providerSettings.apiKey. Never exposed to the renderer. */
  readonly sdkApiKey: string
  readonly requiresKey: boolean
}

/**
 * Resolve the exact headers for a LOCAL AI provider request. `none` never sends
 * a key even if a stale vault entry exists; bearer/custom require a key and fail
 * closed when it is unavailable.
 */
export function resolveLocalAiRuntimeAuth(options: {
  authConfig: AuthConfig | null | undefined
  apiKey: string | undefined
  hasStoredKey: boolean
  routeOnly?: boolean
}): LocalAiRuntimeAuthResolution {
  const contract = authConfigToLocalAiAuthContract(options.authConfig, {
    hasKey: options.hasStoredKey || Boolean(options.apiKey)
  })
  if (contract.mode === 'none') {
    return { mode: 'none', headers: {}, sdkApiKey: '', requiresKey: false }
  }
  if (contract.mode === 'custom_header') {
    if (!contract.headerName || !isValidLocalAiHeaderName(contract.headerName)) {
      throw new LocalAiTransportError('POLICY_BLOCKED', 'auth', 'Cabecera de autenticación no válida')
    }
  }
  const key = options.apiKey?.trim()
  if (!key) {
    if (options.routeOnly) {
      return { mode: contract.mode, headers: {}, sdkApiKey: '', requiresKey: true }
    }
    throw new LocalAiTransportError('AUTH_REQUIRED', 'auth', 'Se requiere una credencial para este proveedor', {
      retriable: false
    })
  }
  const built = buildLocalAiAuthHeaders(options.authConfig, key, { hasStoredKey: true })
  if (Object.keys(built.headers).length === 0) {
    if (options.routeOnly) {
      return { mode: built.mode, headers: {}, sdkApiKey: '', requiresKey: true }
    }
    throw new LocalAiTransportError('AUTH_REQUIRED', 'auth', 'Se requiere una credencial válida para este proveedor', {
      retriable: false
    })
  }
  // For bearer we let the SDK send Authorization Bearer and also put the exact
  // header in providerSettings.headers; for custom headers apiKey is cleared so
  // no duplicate Bearer header is ever emitted.
  const sdkApiKey = built.mode === 'bearer' ? key : ''
  return {
    mode: built.mode,
    headers: built.headers,
    sdkApiKey,
    requiresKey: true
  }
}

/** Remove any auth-like headers from a plain header record (case-insensitive). */
export function stripAuthLikeHeaders(
  headers: Record<string, string> | undefined,
  authHeaderName?: string
): Record<string, string> {
  const result: Record<string, string> = {}
  const custom = authHeaderName?.trim().toLowerCase()
  for (const [name, value] of Object.entries(headers ?? {})) {
    const lower = name.toLowerCase()
    if (
      isSensitiveExtraHeaderName(name) ||
      lower === 'authorization' ||
      lower === 'x-api-key' ||
      (custom && lower === custom)
    ) {
      continue
    }
    result[name] = value
  }
  return result
}

/** Sanitize extraHeaders for LOCAL AI providers; secrets belong only to the vault. */
export function sanitizeLocalAiExtraHeaders(
  headers: Record<string, string> | undefined,
  authHeaderName?: string
): Record<string, string> {
  return stripAuthLikeHeaders(headers, authHeaderName)
}
