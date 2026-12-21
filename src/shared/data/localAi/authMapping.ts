import type { LocalAiAuthContract, LocalAiAuthMode } from '@shared/data/types/localAiContract'
import type { AuthConfig } from '@shared/data/types/provider'

const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/
const FORBIDDEN_AUTH_HEADERS = new Set([
  'host',
  'proxy-authorization',
  'proxy-connection',
  'connection',
  'content-length',
  'transfer-encoding',
  'upgrade',
  'cookie',
  'cookie2',
  'set-cookie'
])

export function isValidLocalAiHeaderName(value: string): boolean {
  if (!value || !HEADER_NAME_PATTERN.test(value)) return false
  return !FORBIDDEN_AUTH_HEADERS.has(value.toLowerCase())
}

/**
 * OD-04 / LAI-01 mapping onto the existing AuthConfig union. `none` persists
 * an explicit optional api-key auth config with no keys and no header/prefix.
 */
export function localAiAuthContractToAuthConfig(contract: LocalAiAuthContract): AuthConfig {
  switch (contract.mode) {
    case 'none':
      return { type: 'api-key', required: false }
    case 'bearer':
      return { type: 'api-key', required: true, headerName: 'Authorization', prefix: 'Bearer ' }
    case 'custom_header':
      return {
        type: 'api-key',
        required: true,
        headerName: contract.headerName,
        prefix: contract.prefix
      }
  }
}

/**
 * Reverse mapping used by settings/runtime. Legacy `{ type: 'api-key' }` rows
 * (including migrated CHATSY HOME configurations) are interpreted as bearer
 * when they carry a key, and as none when they do not. This keeps migrated
 * credentials working without rekeying or rewriting secrets.
 */
export function authConfigToLocalAiAuthContract(
  authConfig: AuthConfig | null | undefined,
  options: { hasKey: boolean }
): LocalAiAuthContract {
  if (!authConfig) {
    return { mode: 'none' }
  }
  if (authConfig.type !== 'api-key') {
    return { mode: 'none' }
  }
  if (authConfig.required === false) {
    return { mode: 'none' }
  }
  const headerName = authConfig.headerName?.trim()
  const prefix = authConfig.prefix ?? ''
  if (headerName && headerName.toLowerCase() !== 'authorization') {
    return { mode: 'custom_header', headerName, prefix }
  }
  if (headerName?.toLowerCase() === 'authorization' && prefix && !/^bearer\s$/i.test(prefix)) {
    // Non-Bearer Authorization schemes cannot be represented by the canonical
    // bearer map; preserve them as a custom Authorization header.
    return { mode: 'custom_header', headerName: 'Authorization', prefix }
  }
  if (headerName?.toLowerCase() === 'authorization' && /^bearer\s$/i.test(prefix)) {
    return { mode: 'bearer' }
  }
  if (options.hasKey) {
    return { mode: 'bearer' }
  }
  return { mode: 'none' }
}

export function resolveLocalAiAuthMode(authConfig: AuthConfig | null | undefined, hasKey: boolean): LocalAiAuthMode {
  return authConfigToLocalAiAuthContract(authConfig, { hasKey }).mode
}

export interface LocalAiResolvedAuthHeaders {
  readonly mode: LocalAiAuthMode
  readonly headers: Record<string, string>
}

/**
 * Build the exact auth headers for a LOCAL AI request. Failures are expressed
 * with a stable code so the transport layer can map them to `AUTH_REQUIRED`.
 */
export function buildLocalAiAuthHeaders(
  authConfig: AuthConfig | null | undefined,
  apiKey: string | undefined,
  options: { hasStoredKey: boolean }
): LocalAiResolvedAuthHeaders {
  const contract = authConfigToLocalAiAuthContract(authConfig, { hasKey: options.hasStoredKey || Boolean(apiKey) })
  if (contract.mode === 'none') {
    return { mode: 'none', headers: {} }
  }
  const key = apiKey ?? ''
  if (!key) {
    return { mode: contract.mode, headers: {} }
  }
  if (contract.mode === 'bearer') {
    return { mode: 'bearer', headers: { Authorization: `Bearer ${key}` } }
  }
  if (!contract.headerName || !isValidLocalAiHeaderName(contract.headerName)) {
    return { mode: contract.mode, headers: {} }
  }
  return {
    mode: contract.mode,
    headers: {
      [contract.headerName]: `${contract.prefix ?? ''}${key}`
    }
  }
}

export const LOCAL_AI_SENSITIVE_EXTRA_HEADER_NAMES = new Set([
  'authorization',
  'proxy-authorization',
  'host',
  'cookie',
  'cookie2',
  'set-cookie'
])

/** Case-insensitive contract patterns for potentially sensitive custom headers. */
export const LOCAL_AI_SENSITIVE_EXTRA_HEADER_PATTERNS = [
  '*api-key*',
  '*token*',
  '*secret*',
  '*password*',
  'x-auth*'
] as const

const SENSITIVE_HEADER_FRAGMENTS = ['api-key', 'api_key', 'apikey', 'token', 'secret', 'password'] as const

export function isSensitiveExtraHeaderName(name: string): boolean {
  const normalized = name.trim().toLowerCase()
  if (!normalized) return false
  if (LOCAL_AI_SENSITIVE_EXTRA_HEADER_NAMES.has(normalized)) return true
  if (normalized.startsWith('x-auth')) return true
  return SENSITIVE_HEADER_FRAGMENTS.some((fragment) => normalized.includes(fragment))
}

/** Names only (never values) of sensitive custom headers for advisory detection. */
export function listSensitiveExtraHeaderNames(
  extraHeaders: Record<string, string | null | undefined> | null | undefined
): string[] {
  if (!extraHeaders) return []
  const names: string[] = []
  for (const [name, value] of Object.entries(extraHeaders)) {
    if (typeof value === 'string' && isSensitiveExtraHeaderName(name)) names.push(name)
  }
  return names
}

export function hasSensitiveExtraHeaders(
  extraHeaders: Record<string, string | null | undefined> | null | undefined
): boolean {
  return listSensitiveExtraHeaderNames(extraHeaders).length > 0
}
