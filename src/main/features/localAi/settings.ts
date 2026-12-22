import {
  hasSensitiveExtraHeaders,
  isSensitiveExtraHeaderName,
  isValidLocalAiHeaderName,
  listSensitiveExtraHeaderNames
} from '@shared/data/localAi/authMapping'
import {
  LOCAL_AI_DEFAULT_TIMEOUTS,
  LOCAL_AI_TIMEOUT_BOUNDS,
  resolveLocalAiTimeouts,
  type LocalAiEngineHint
} from '@shared/data/localAi/localAiDefaults'
import { TRANSPORT_TIMEOUT_FIELDS, type TransportTimeouts } from '@shared/data/types/localAiContract'
import type { EndpointType } from '@shared/data/types/model'
import type {
  ApiKeyEntry,
  AuthConfig,
  EndpointConfigOverride,
  LocalAiProviderSettings,
  Provider,
  ProviderSettings
} from '@shared/data/types/provider'

export class LocalAiValidationError extends Error {
  constructor(
    public readonly field: string,
    message: string
  ) {
    super(message)
    this.name = 'LocalAiValidationError'
  }
}

export function isLocalAiProvider(provider: Pick<Provider, 'settings'> | null | undefined): boolean {
  return Boolean(provider?.settings?.localAi)
}

export function getLocalAiEngineHint(settings: ProviderSettings | null | undefined): LocalAiEngineHint {
  return settings?.localAi?.engineHint ?? 'unknown'
}

/**
 * Validate persisted timeout overrides. Values outside the documented safe
 * bounds are rejected, never silently clamped.
 */
export function validateLocalAiTimeoutOverrides(timeouts: unknown): Partial<TransportTimeouts> {
  if (timeouts == null) return {}
  if (typeof timeouts !== 'object' || Array.isArray(timeouts)) {
    throw new LocalAiValidationError('localAi.timeouts', 'Los timeouts deben ser un objeto')
  }
  const input = timeouts as Record<string, unknown>
  for (const key of Object.keys(input)) {
    if (!(TRANSPORT_TIMEOUT_FIELDS as readonly string[]).includes(key)) {
      throw new LocalAiValidationError(`localAi.timeouts.${key}`, 'Campo de timeout desconocido')
    }
  }
  const result: Partial<TransportTimeouts> = {}
  for (const field of TRANSPORT_TIMEOUT_FIELDS) {
    const value = input[field]
    if (value === undefined || value === null) continue
    if (typeof value !== 'number' || !Number.isInteger(value) || !Number.isFinite(value)) {
      throw new LocalAiValidationError(`localAi.timeouts.${field}`, 'El timeout debe ser un entero en milisegundos')
    }
    const bounds = LOCAL_AI_TIMEOUT_BOUNDS[field]
    if (value < bounds.min || value > bounds.max) {
      throw new LocalAiValidationError(
        `localAi.timeouts.${field}`,
        `El timeout debe estar entre ${bounds.min} y ${bounds.max} ms`
      )
    }
    result[field] = value
  }
  return result
}

export function resolveEffectiveLocalAiTimeouts(settings: ProviderSettings | null | undefined): TransportTimeouts {
  return resolveLocalAiTimeouts(settings?.localAi?.timeouts)
}

function hasControlOrWhitespace(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code <= 0x1f || code === 0x7f || value[index].trim() === '') return true
  }
  return false
}

export function validateLocalAiEndpointUrl(rawUrl: string): string | undefined {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) return 'La dirección está vacía'
  if (hasControlOrWhitespace(rawUrl)) return 'La dirección contiene caracteres no válidos'
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    return 'La dirección no es una URL válida'
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return 'Solo se permiten direcciones http:// o https://'
  }
  if (parsed.username || parsed.password) {
    return 'La dirección no puede incluir usuario ni contraseña'
  }
  if (parsed.search || parsed.hash) {
    return 'La dirección no puede incluir parámetros de consulta ni fragmentos'
  }
  if (!parsed.hostname) return 'La dirección no incluye un host'
  return undefined
}

export function validateAuthConfigForLocalAi(authConfig: AuthConfig | null | undefined): void {
  if (!authConfig) return
  if (authConfig.type !== 'api-key') {
    throw new LocalAiValidationError(
      'authConfig',
      'LOCAL AI solo admite autenticación none, Bearer o cabecera personalizada'
    )
  }
  const hasHeader = authConfig.headerName !== undefined
  const hasPrefix = authConfig.prefix !== undefined
  if (authConfig.required === false) {
    if (hasHeader || hasPrefix) {
      throw new LocalAiValidationError('authConfig', 'El modo sin autenticación no admite cabecera ni prefijo')
    }
    return
  }
  if (!authConfig.headerName || !isValidLocalAiHeaderName(authConfig.headerName)) {
    throw new LocalAiValidationError('authConfig.headerName', 'La cabecera de autenticación no es válida')
  }
  if (authConfig.prefix !== undefined && typeof authConfig.prefix !== 'string') {
    throw new LocalAiValidationError('authConfig.prefix', 'El prefijo de autenticación debe ser texto')
  }
}

export function validateEndpointConfigs(endpointConfigs: unknown): void {
  if (endpointConfigs == null) return
  if (typeof endpointConfigs !== 'object' || Array.isArray(endpointConfigs)) {
    throw new LocalAiValidationError('endpointConfigs', 'La configuración de endpoints no es válida')
  }
  for (const [endpointType, config] of Object.entries(endpointConfigs as Record<string, EndpointConfigOverride>)) {
    if (!config || typeof config !== 'object') continue
    if (config.baseUrl === undefined) continue
    const error = validateLocalAiEndpointUrl(config.baseUrl)
    if (error) {
      throw new LocalAiValidationError(`endpointConfigs.${endpointType}.baseUrl`, error)
    }
  }
}

/**
 * Reject potentially sensitive custom headers (case-insensitive contract
 * patterns) when a value is being written. `null` values are RFC 7396 removals
 * used by explicit cleanup/migration patches and do not store a secret.
 */
export function validateLocalAiExtraHeaders(
  extraHeaders: Record<string, string | null | undefined> | null | undefined
): void {
  if (!extraHeaders) return
  for (const [name, value] of Object.entries(extraHeaders)) {
    if (value === null || value === undefined) continue
    if (isSensitiveExtraHeaderName(name)) {
      throw new LocalAiValidationError(
        'providerSettings.extraHeaders',
        'Las credenciales deben guardarse en el almacén de credenciales, no en cabeceras adicionales'
      )
    }
  }
}

/** Advisory detection for legacy rows; returns metadata only, never values. */
export function inspectLocalAiSecretHeaders(settings: ProviderSettings | null | undefined): {
  readonly needsSecretMigration: boolean
  readonly sensitiveHeaderNames: string[]
} {
  if (!settings?.localAi) return { needsSecretMigration: false, sensitiveHeaderNames: [] }
  const sensitiveHeaderNames = listSensitiveExtraHeaderNames(settings.extraHeaders)
  return { needsSecretMigration: sensitiveHeaderNames.length > 0, sensitiveHeaderNames }
}

export function localAiHasLegacySecretHeaders(settings: ProviderSettings | null | undefined): boolean {
  if (!settings?.localAi) return false
  return settings.localAi.needsSecretMigration === true || hasSensitiveExtraHeaders(settings.extraHeaders)
}

export function validateLocalAiProviderSettings(settings: ProviderSettings | null | undefined): void {
  if (!settings?.localAi) return
  const localAi: LocalAiProviderSettings = settings.localAi
  validateLocalAiTimeoutOverrides(localAi.timeouts)
  validateLocalAiExtraHeaders(settings.extraHeaders)
  const bindings = localAi.credentialOriginBindings
  if (!bindings) return
  for (const [keyId, origins] of Object.entries(bindings)) {
    if (!keyId || !Array.isArray(origins) || origins.length === 0) {
      throw new LocalAiValidationError(
        'localAi.credentialOriginBindings',
        'El enlace de credenciales con el origen autorizado no es válido'
      )
    }
    for (const origin of origins) {
      if (parseLocalAiOrigin(origin) !== origin) {
        throw new LocalAiValidationError(
          'localAi.credentialOriginBindings',
          'El enlace de credenciales con el origen autorizado no es válido'
        )
      }
    }
  }
}

/**
 * Keep only renderer-writable LOCAL AI fields from a Data API create/update
 * payload. Migration provenance, network grants and probe receipts are owned
 * exclusively by the main process.
 */
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function sanitizeLocalAiSettingsForRenderer(localAi: unknown): ProviderSettings['localAi'] | null | undefined {
  if (localAi === undefined) return undefined
  if (localAi === null) return null
  if (!isPlainRecord(localAi)) return undefined
  const writable = new Set(['engineHint', 'createdBy', 'timeouts', 'localOnly'])
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(localAi)) {
    if (!writable.has(key)) continue
    if (key === 'createdBy' && value === 'migration') continue
    result[key] = value
  }
  return result
}

export function sanitizeProviderSettingsForRenderer(settings: unknown): ProviderSettings | null | undefined {
  if (settings === undefined) return undefined
  if (settings === null) return null
  if (!isPlainRecord(settings)) return undefined
  if (!Object.prototype.hasOwnProperty.call(settings, 'localAi')) return settings
  const { localAi, ...rest } = settings
  const sanitized = sanitizeLocalAiSettingsForRenderer(localAi)
  const next: Record<string, unknown> = { ...rest }
  if (sanitized !== undefined && sanitized !== null) next.localAi = sanitized
  return next
}

/** Resolve the primary endpoint base URL persisted in a provider row. */
export function collectProviderEndpointUrls(
  endpointConfigs: Partial<Record<EndpointType, EndpointConfigOverride>> | null | undefined
): string[] {
  if (!endpointConfigs) return []
  return Object.values(endpointConfigs)
    .map((config) => config?.baseUrl)
    .filter((value): value is string => typeof value === 'string' && value.length > 0)
}

/** Parse an exact HTTP(S) origin from a LOCAL AI endpoint URL. */
export function parseLocalAiOrigin(baseUrl: string | null | undefined): string | null {
  if (!baseUrl || validateLocalAiEndpointUrl(baseUrl) !== undefined) return null
  try {
    const parsed = new URL(baseUrl)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.origin : null
  } catch {
    return null
  }
}

/** Main-owned origin set authorized for a LOCAL AI provider endpoint configuration. */
export function collectLocalAiAuthorizedOrigins(
  endpointConfigs: Partial<Record<EndpointType, EndpointConfigOverride>> | null | undefined
): string[] {
  const origins = new Set<string>()
  for (const raw of collectProviderEndpointUrls(endpointConfigs)) {
    const origin = parseLocalAiOrigin(raw)
    if (origin) origins.add(origin)
  }
  return [...origins].sort()
}

/**
 * Build the main-owned per-key origin binding. A key is bound only when the
 * credential was explicitly provided for the currently configured origins.
 */
export function buildLocalAiCredentialBindingsForOrigins(
  apiKeys: readonly Pick<ApiKeyEntry, 'id'>[] | null | undefined,
  origins: readonly string[]
): Record<string, string[]> | undefined {
  if (!apiKeys || apiKeys.length === 0) return undefined
  const uniqueOrigins = [...new Set(origins)].sort()
  if (uniqueOrigins.length === 0) return undefined
  return Object.fromEntries(apiKeys.map((entry) => [entry.id, uniqueOrigins]))
}

export function buildLocalAiCredentialBindings(
  apiKeys: readonly Pick<ApiKeyEntry, 'id'>[] | null | undefined,
  endpointConfigs: Partial<Record<EndpointType, EndpointConfigOverride>> | null | undefined
): Record<string, string[]> | undefined {
  return buildLocalAiCredentialBindingsForOrigins(apiKeys, collectLocalAiAuthorizedOrigins(endpointConfigs))
}

export function localAiHasCredentialBindingForOrigin(
  settings: ProviderSettings | null | undefined,
  origin: string | null | undefined
): boolean {
  if (!settings?.localAi || !origin) return false
  const bindings = settings.localAi.credentialOriginBindings
  if (!bindings) return false
  return Object.values(bindings).some((origins) => Array.isArray(origins) && origins.includes(origin))
}

export function localAiIsCredentialKeyBoundToOrigin(
  settings: ProviderSettings | null | undefined,
  keyId: string,
  origin: string | null | undefined
): boolean {
  if (!settings?.localAi || !keyId || !origin) return false
  const origins = settings.localAi.credentialOriginBindings?.[keyId]
  return Array.isArray(origins) && origins.includes(origin)
}

/** Set or clear the authorized origins of one key without touching other keys. */
export function withLocalAiCredentialBinding(
  settings: ProviderSettings | null | undefined,
  keyId: string,
  origins: readonly string[] | undefined
): ProviderSettings | null | undefined {
  if (!settings?.localAi) return settings
  const localAi: LocalAiProviderSettings = { ...settings.localAi }
  const bindings = { ...localAi.credentialOriginBindings }
  if (origins && origins.length > 0) {
    bindings[keyId] = [...origins]
  } else {
    delete bindings[keyId]
  }
  if (Object.keys(bindings).length > 0) {
    localAi.credentialOriginBindings = bindings
  } else {
    delete localAi.credentialOriginBindings
  }
  return { ...settings, localAi }
}

/** Replace the complete per-key origin binding map for a LOCAL AI provider. */
export function withLocalAiCredentialBindings(
  settings: ProviderSettings | null | undefined,
  apiKeys: readonly Pick<ApiKeyEntry, 'id'>[] | null | undefined,
  endpointConfigs: Partial<Record<EndpointType, EndpointConfigOverride>> | null | undefined
): ProviderSettings | null | undefined {
  if (!settings?.localAi) return settings
  const localAi: LocalAiProviderSettings = { ...settings.localAi }
  delete localAi.credentialOriginBindings
  const bindings = buildLocalAiCredentialBindings(apiKeys, endpointConfigs)
  if (bindings) localAi.credentialOriginBindings = bindings
  return { ...settings, localAi }
}

/** Replace the complete per-key origin binding map with main-computed bindings. */
export function withLocalAiCredentialBindingMap(
  settings: ProviderSettings | null | undefined,
  bindings: Record<string, readonly string[]> | undefined
): ProviderSettings | null | undefined {
  if (!settings?.localAi) return settings
  const localAi: LocalAiProviderSettings = { ...settings.localAi }
  const normalized = Object.fromEntries(
    Object.entries(bindings ?? {})
      .filter(([keyId, origins]) => keyId.length > 0 && origins.length > 0)
      .map(([keyId, origins]) => [keyId, [...new Set(origins)].sort()])
  )
  if (Object.keys(normalized).length > 0) {
    localAi.credentialOriginBindings = normalized
  } else {
    delete localAi.credentialOriginBindings
  }
  return { ...settings, localAi }
}

export const LOCAL_AI_DEFAULTS = LOCAL_AI_DEFAULT_TIMEOUTS
