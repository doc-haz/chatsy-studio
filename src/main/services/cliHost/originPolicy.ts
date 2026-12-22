/**
 * Single main-process authority for canonicalizing and validating CLI config
 * destination origins. Any value that cannot be proven to be an unambiguous
 * absolute HTTP(S) origin is rejected.
 */

export type CliOriginErrorCode =
  | 'unsupported_format'
  | 'parse_error'
  | 'ambiguous_config'
  | 'unverifiable_destination'
  | 'invalid_destination'
  | 'invalid_reference'

export class CliConfigSecurityError extends Error {
  constructor(
    readonly code: CliOriginErrorCode,
    message: string
  ) {
    super(message)
    this.name = 'CliConfigSecurityError'
  }
}

const TEMPLATE_VALUE_RE = /\$\{|\$[A-Za-z_(]|\{\{|%[A-Za-z_][A-Za-z0-9_]*%/

function hasWhitespaceOrControlCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index)
    if (code <= 0x20 || (code >= 0x7f && code <= 0x9f)) return true
  }
  return false
}

/**
 * Canonicalize an absolute HTTP(S) URL to its origin. Rejects credentials in
 * the URL, whitespace/control characters, backslashes, unresolved templates and
 * every non-HTTP(S) or malformed value.
 */
export function canonicalizeHttpOrigin(value: unknown, label = 'destination'): string {
  if (typeof value !== 'string') {
    throw new CliConfigSecurityError('unverifiable_destination', `The ${label} must be a string URL`)
  }
  const trimmed = value.trim()
  if (!trimmed) {
    throw new CliConfigSecurityError('unverifiable_destination', `The ${label} is empty`)
  }
  if (trimmed !== value || hasWhitespaceOrControlCharacters(trimmed)) {
    throw new CliConfigSecurityError('invalid_destination', `The ${label} contains whitespace or control characters`)
  }
  if (trimmed.includes('\\')) {
    throw new CliConfigSecurityError('invalid_destination', `The ${label} contains an escaped separator`)
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new CliConfigSecurityError('invalid_destination', `The ${label} must be an absolute HTTP(S) URL`)
  }
  if (TEMPLATE_VALUE_RE.test(trimmed) || trimmed.includes('$')) {
    throw new CliConfigSecurityError(
      'unverifiable_destination',
      `The ${label} contains an unresolved variable reference`
    )
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new CliConfigSecurityError('invalid_destination', `The ${label} is not a valid URL`)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new CliConfigSecurityError('invalid_destination', `The ${label} must use HTTP or HTTPS`)
  }
  if (!parsed.hostname || parsed.origin === 'null') {
    throw new CliConfigSecurityError('invalid_destination', `The ${label} has no valid host`)
  }
  if (parsed.username || parsed.password) {
    throw new CliConfigSecurityError('invalid_destination', `The ${label} must not contain URL credentials`)
  }

  return parsed.origin
}

export function tryCanonicalizeHttpOrigin(value: unknown, label = 'destination'): string | undefined {
  try {
    return canonicalizeHttpOrigin(value, label)
  } catch {
    return undefined
  }
}

export function canonicalizeOriginList(origins: readonly unknown[], label = 'origin'): string[] {
  const normalized = new Set<string>()
  for (const origin of origins) {
    if (typeof origin !== 'string') {
      throw new CliConfigSecurityError('invalid_reference', `The ${label} binding contains a non-string origin`)
    }
    const canonical = canonicalizeHttpOrigin(origin, label)
    if (canonical !== origin) {
      throw new CliConfigSecurityError('invalid_reference', `The ${label} binding is not canonical`)
    }
    normalized.add(canonical)
  }
  return [...normalized].sort()
}
