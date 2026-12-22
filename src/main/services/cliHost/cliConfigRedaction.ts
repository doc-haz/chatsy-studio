import { parse as parseToml, stringify as stringifyToml } from 'smol-toml'
import { parseDocument as parseYamlDocument, stringify as stringifyYaml } from 'yaml'

import type { CliConfigReadFile } from './configWriter'

interface CliConfigWriteEntry {
  readonly target: string
  readonly content?: string | null
  readonly delete?: boolean
}

const REDACTED_VALUE = '[REDACTED]'
const REDACTED_UNPARSEABLE = '[REDACTED_UNPARSEABLE_CONFIG]'

// Zero-width, bidi, format, combining-invisible and control characters that can spoof key names.
const FORMAT_CHAR_RE = /\p{Cf}/u

function isInvisibleChar(ch: string): boolean {
  const cp = ch.codePointAt(0)
  if (cp === undefined) return false
  if (cp <= 0x1f || cp === 0x7f) return true
  if (
    cp === 0x00ad ||
    cp === 0x034f ||
    cp === 0x061c ||
    cp === 0x180e ||
    cp === 0x3164 ||
    cp === 0xfeff ||
    cp === 0xffa0
  ) {
    return true
  }
  if ((cp >= 0x200b && cp <= 0x200f) || (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2060 && cp <= 0x206f)) {
    return true
  }
  return FORMAT_CHAR_RE.test(ch)
}

const BENIGN_TOKEN_KEYS = new Set([
  'max_tokens',
  'max_output_tokens',
  'max_completion_tokens',
  'context_tokens',
  'input_tokens',
  'output_tokens',
  'total_tokens',
  'prompt_tokens',
  'completion_tokens',
  'cached_tokens',
  'reasoning_tokens',
  'cache_read_input_tokens',
  'cache_creation_input_tokens',
  'token_count',
  'token_limit',
  'token_budget',
  'tokens_per_second',
  'tokenizer',
  'tokenizer_config'
])

const SECRET_KEY_SEGMENTS = new Set([
  'apikey',
  'accesskey',
  'secretkey',
  'privatekey',
  'encryptionkey',
  'masterkey',
  'signingkey',
  'token',
  'secret',
  'password',
  'passwd',
  'pwd',
  'credential',
  'credentials',
  'authorization',
  'cookie',
  'cookies',
  'bearer',
  'jwt',
  'pat',
  'sessionid',
  'signature'
])

const SECRET_KEY_PATTERNS =
  /(?:api_key|access_key|secret_key|private_key|encryption_key|master_key|signing_key|client_secret|webhook_secret|signing_secret|auth_token|access_token|refresh_token|id_token|api_token|bearer_token|session_token|bot_token|oauth_token|proxy_authorization|set_cookie|x_api_key|x_goog_api_key|x_auth_token|service_account_key)/

// Secondary defense-in-depth value scanner (never relied upon as primary structural boundary).
const SECRET_VALUE_RE =
  /(?:sk-[A-Za-z0-9_-]{6,}|pk_live_[A-Za-z0-9_-]{8,}|rk_live_[A-Za-z0-9_-]{8,}|cs-sk-[A-Za-z0-9_-]+|cs-internal-[A-Za-z0-9_-]+|cs-agent-[A-Za-z0-9_-]+|csb-[A-Za-z0-9_-]+|CV1:[A-Za-z0-9+/=_-]+|gh[pousr]_[A-Za-z0-9]{12,}|github_pat_[A-Za-z0-9_]{12,}|AKIA[0-9A-Z]{16}|AIza[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|Bearer\s+[A-Za-z0-9._~+/=-]{8,}|Basic\s+[A-Za-z0-9+/=]{8,})/gi

const AUTH_FILE_TARGET_RE = /(?:^|[-_])(?:auth|credentials|secrets?)(?:$|[-_])/i

function hasInvisibleUnicode(value: string): boolean {
  for (const ch of value) {
    if (isInvisibleChar(ch)) return true
  }
  return false
}

function stripInvisibleUnicode(value: string): string {
  let out = ''
  for (const ch of value) {
    if (!isInvisibleChar(ch)) out += ch
  }
  return out
}

function canonicalDuplicateKey(rawKey: string): string {
  return stripInvisibleUnicode(rawKey).normalize('NFKC').trim()
}

function normalizeKeyForClassification(key: string): string {
  return stripInvisibleUnicode(key)
    .normalize('NFKC')
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase()
}

function isSecretKey(key: string): boolean {
  const hasInvisible = hasInvisibleUnicode(key)
  // Any key containing invisible/zero-width/bidi/format Unicode is treated as suspicious (fail-closed).
  if (hasInvisible) return true
  const normalized = normalizeKeyForClassification(key)
  if (!normalized) return false
  if (BENIGN_TOKEN_KEYS.has(normalized)) return false
  if (SECRET_KEY_PATTERNS.test(normalized)) return true
  const segments = normalized.split('_')
  return segments.some((segment) => SECRET_KEY_SEGMENTS.has(segment))
}

function hasSecretValue(value: string): boolean {
  SECRET_VALUE_RE.lastIndex = 0
  return SECRET_VALUE_RE.test(value)
}

function scrubRawString(text: string): string {
  SECRET_VALUE_RE.lastIndex = 0
  return text.replace(SECRET_VALUE_RE, REDACTED_VALUE)
}

function decodeJsonStringLiteral(raw: string): string {
  try {
    return JSON.parse(`"${raw}"`) as string
  } catch {
    return raw
  }
}

function hasDuplicateJsonKeys(text: string): boolean {
  const stack: Array<Set<string>> = []
  let i = 0
  let expectKey = false
  while (i < text.length) {
    const ch = text[i]
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      i += 1
      continue
    }
    if (ch === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i += 1
      continue
    }
    if (ch === '/' && text[i + 1] === '*') {
      i += 2
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i += 1
      i += 2
      continue
    }
    if (ch === '{') {
      stack.push(new Set())
      expectKey = true
      i += 1
      continue
    }
    if (ch === '}') {
      stack.pop()
      expectKey = false
      i += 1
      continue
    }
    if (ch === ',') {
      expectKey = stack.length > 0
      i += 1
      continue
    }
    if (ch === '"') {
      let j = i + 1
      let raw = ''
      while (j < text.length) {
        if (text[j] === '\\') {
          raw += text[j] + (text[j + 1] ?? '')
          j += 2
          continue
        }
        if (text[j] === '"') break
        raw += text[j]
        j += 1
      }
      let k = j + 1
      while (k < text.length && /\s/.test(text[k])) k += 1
      if (expectKey && stack.length > 0 && text[k] === ':') {
        const canonical = canonicalDuplicateKey(decodeJsonStringLiteral(raw))
        const current = stack[stack.length - 1]
        if (current.has(canonical)) return true
        current.add(canonical)
        expectKey = false
      }
      i = j + 1
      continue
    }
    if (ch === '[') expectKey = false
    i += 1
  }
  return false
}

/**
 * String-aware JSONC comment stripper. Removes `//` and `/* *\/` comments outside
 * JSON string literals without mutating URLs like `https://...`. Fails closed on
 * unterminated block comments.
 */
function stripJsoncComments(text: string): string {
  let out = ''
  let i = 0
  let inString = false
  while (i < text.length) {
    const ch = text[i]
    if (inString) {
      out += ch
      if (ch === '\\' && i + 1 < text.length) {
        out += text[i + 1]
        i += 2
        continue
      }
      if (ch === '"') inString = false
      i += 1
      continue
    }
    if (ch === '"') {
      inString = true
      out += ch
      i += 1
      continue
    }
    if (ch === '/' && text[i + 1] === '/') {
      i += 2
      while (i < text.length && text[i] !== '\n') i += 1
      continue
    }
    if (ch === '/' && text[i + 1] === '*') {
      i += 2
      let closed = false
      while (i < text.length) {
        if (text[i] === '*' && text[i + 1] === '/') {
          i += 2
          closed = true
          break
        }
        i += 1
      }
      if (!closed) {
        throw new Error('Unterminated JSONC block comment')
      }
      continue
    }
    out += ch
    i += 1
  }
  return out
}

function redactSecretContainer(value: unknown): unknown {
  if (typeof value === 'string') return value === '' ? value : REDACTED_VALUE
  if (Array.isArray(value)) return value.map(redactSecretContainer)
  if (!value || typeof value !== 'object') return value
  const out: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    out[key] = redactSecretContainer(entry)
  }
  return out
}

function redactObject(value: unknown): unknown {
  if (typeof value === 'string') {
    return hasSecretValue(value) ? scrubRawString(value) : value
  }
  if (Array.isArray(value)) {
    return value.map(redactObject)
  }
  if (!value || typeof value !== 'object') return value
  const out: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (isSecretKey(key) && entry !== null && entry !== undefined && entry !== '') {
      out[key] =
        typeof entry === 'object'
          ? Array.isArray(entry)
            ? [REDACTED_VALUE]
            : redactSecretContainer(entry)
          : REDACTED_VALUE
    } else {
      out[key] = redactObject(entry)
    }
  }
  return out
}

function hasDuplicateKeysInObject(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasDuplicateKeysInObject)
  if (!value || typeof value !== 'object') return false
  const seen = new Set<string>()
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const canonical = canonicalDuplicateKey(key)
    if (seen.has(canonical)) return true
    seen.add(canonical)
    if (hasDuplicateKeysInObject(entry)) return true
  }
  return false
}

function hasUnquotedHashComment(text: string): boolean {
  let quote: '"' | "'" | '`' | null = null
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quote) {
      if (ch === '\\' && quote !== "'") {
        i += 1
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '#') return true
  }
  return false
}

interface DotenvEntry {
  readonly key: string
  readonly value: string
  readonly multiline: boolean
}

/**
 * Strict multiline dotenv parser. Supports `export`, single/double/backtick quotes
 * spanning multiple lines, and strips all `#` comment lines. Throws on unterminated
 * quotes, malformed lines or normalized duplicate keys.
 */
function parseDotenvEntries(text: string): DotenvEntry[] {
  const entries: DotenvEntry[] = []
  const seen = new Set<string>()
  let i = 0

  while (i < text.length) {
    while (i < text.length && (text[i] === ' ' || text[i] === '\t' || text[i] === '\r' || text[i] === '\n')) i += 1
    if (i >= text.length) break
    if (text[i] === '#') {
      while (i < text.length && text[i] !== '\n') i += 1
      continue
    }
    if (text.startsWith('export', i) && (text[i + 6] === ' ' || text[i + 6] === '\t')) {
      i += 6
      while (i < text.length && (text[i] === ' ' || text[i] === '\t')) i += 1
    }
    const keyStart = i
    while (i < text.length && text[i] !== '=' && text[i] !== '\r' && text[i] !== '\n') i += 1
    if (text[i] !== '=') {
      throw new Error('Malformed dotenv entry')
    }
    const key = text.slice(keyStart, i).trim()
    if (!key) throw new Error('Empty dotenv key')
    const canonical = canonicalDuplicateKey(key)
    if (seen.has(canonical)) throw new Error('Duplicate dotenv key')
    seen.add(canonical)
    i += 1 // skip '='

    while (i < text.length && (text[i] === ' ' || text[i] === '\t')) i += 1
    const first = text[i]
    let value = ''
    let multiline = false
    if (first === '"' || first === "'" || first === '`') {
      const quote = first
      i += 1
      let closed = false
      while (i < text.length) {
        const ch = text[i]
        if (ch === '\\' && quote === '"' && i + 1 < text.length) {
          value += text[i + 1]
          i += 2
          continue
        }
        if (ch === quote) {
          closed = true
          i += 1
          break
        }
        if (ch === '\n' || ch === '\r') multiline = true
        value += ch
        i += 1
      }
      if (!closed) throw new Error('Unterminated quoted dotenv value')
      while (i < text.length && (text[i] === ' ' || text[i] === '\t')) i += 1
      if (i < text.length && text[i] === '#') {
        while (i < text.length && text[i] !== '\n') i += 1
      }
      if (i < text.length && text[i] !== '\r' && text[i] !== '\n') {
        throw new Error('Unexpected trailing characters in dotenv value')
      }
    } else {
      const valStart = i
      while (i < text.length && text[i] !== '\r' && text[i] !== '\n') {
        if (text[i] === '#') {
          const prev = text[i - 1]
          if (i === valStart || prev === ' ' || prev === '\t') break
        }
        i += 1
      }
      value = text.slice(valStart, i).trim()
      if (text[i] === '#') {
        while (i < text.length && text[i] !== '\n') i += 1
      }
    }
    entries.push({ key, value, multiline })
  }
  return entries
}

function redactTomlText(text: string): string {
  try {
    const parsed = parseToml(text)
    if (hasDuplicateKeysInObject(parsed)) return REDACTED_UNPARSEABLE
    const redacted = redactObject(parsed) as Record<string, unknown>
    return stringifyToml(redacted)
  } catch {
    return REDACTED_UNPARSEABLE
  }
}

function redactYamlText(text: string): string {
  try {
    const doc = parseYamlDocument(text, { strict: true, uniqueKeys: true })
    if (doc.errors.length > 0) return REDACTED_UNPARSEABLE
    const parsed = doc.toJS({ maxAliasCount: 50 })
    if (hasDuplicateKeysInObject(parsed)) return REDACTED_UNPARSEABLE
    const redacted = redactObject(parsed)
    return stringifyYaml(redacted)
  } catch {
    return REDACTED_UNPARSEABLE
  }
}

function redactEnvText(text: string): string {
  try {
    const entries = parseDotenvEntries(text)
    return entries
      .map(({ key, value, multiline }) => {
        if (isSecretKey(key) && value !== '') return `${key}=${REDACTED_VALUE}`
        const safe = hasSecretValue(value) ? scrubRawString(value) : value
        return multiline ? `${key}=${JSON.stringify(safe)}` : `${key}=${safe}`
      })
      .join('\n')
  } catch {
    return REDACTED_UNPARSEABLE
  }
}

function isJsonLike(filePath: string, trimmed: string): boolean {
  return (
    filePath.endsWith('.json') ||
    filePath.endsWith('.jsonc') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/*')
  )
}

function redactFileContent(file: CliConfigReadFile): string | null {
  if (file.content === null) return null
  const text = file.content
  const filePath = (file.path ?? '').toLowerCase()
  const trimmed = text.trimStart()

  if (AUTH_FILE_TARGET_RE.test(file.target) && !isJsonLike(filePath, trimmed)) {
    return REDACTED_VALUE
  }

  if (isJsonLike(filePath, trimmed)) {
    if (hasDuplicateJsonKeys(text)) return REDACTED_UNPARSEABLE
    try {
      const stripped = stripJsoncComments(text)
      const parsed = JSON.parse(stripped)
      if (hasDuplicateKeysInObject(parsed)) return REDACTED_UNPARSEABLE
      const redacted = redactObject(parsed)
      // Structural serialization only: never re-attach raw comments.
      return JSON.stringify(redacted, null, 2)
    } catch {
      return REDACTED_UNPARSEABLE
    }
  }
  if (filePath.endsWith('.toml')) return redactTomlText(text)
  if (filePath.endsWith('.yaml') || filePath.endsWith('.yml')) return redactYamlText(text)
  if (filePath.endsWith('.env')) return redactEnvText(text)
  if (AUTH_FILE_TARGET_RE.test(file.target)) return REDACTED_VALUE
  // Fail closed on unknown/unstructured formats so arbitrary secrets cannot pass through unparsed.
  return hasSecretValue(text) ? REDACTED_UNPARSEABLE : REDACTED_UNPARSEABLE
}

/**
 * Structural, fail-closed redaction for `code_cli.read_config`.
 * Uses strict parsers and canonical re-serialization across JSON/JSONC (objects and root arrays),
 * YAML (incl. block scalars), TOML (incl. multiline strings) and dotenv (incl. multiline values),
 * stripping all comments and normalizing invisible Unicode characters in key names.
 */
export function redactCliConfigFilesForRenderer(files: readonly CliConfigReadFile[]): CliConfigReadFile[] {
  return files.map((file) => ({
    ...file,
    content: redactFileContent(file)
  }))
}

function detectSecretInObject(value: unknown, pathLabel: string): string | undefined {
  if (typeof value === 'string') {
    if (hasSecretValue(value)) return `Secret material is forbidden in IPC write (${pathLabel})`
    return undefined
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = detectSecretInObject(value[i], `${pathLabel}[${i}]`)
      if (hit) return hit
    }
    return undefined
  }
  if (!value || typeof value !== 'object') return undefined
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (isSecretKey(key) && entry !== null && entry !== undefined && entry !== '' && entry !== REDACTED_VALUE) {
      return `Credential field "${stripInvisibleUnicode(key)}" cannot be persisted via IPC write (${pathLabel})`
    }
    const nested = detectSecretInObject(entry, `${pathLabel}.${stripInvisibleUnicode(key)}`)
    if (nested) return nested
  }
  return undefined
}

/**
 * Structural, fail-closed guard for `code_cli.write_config`.
 * Validates JSON/JSONC (objects and root arrays), YAML, TOML and dotenv with strict parsers,
 * rejects duplicate/invisible-Unicode-spoofed keys, comments, raw credentials, Vault/broker
 * tokens, opaque re-hydration placeholders, malformed payloads and direct auth-file writes.
 */
export function assertNoSecretsForCliConfigWrite(files: readonly CliConfigWriteEntry[]): void {
  for (const file of files) {
    if (file.delete || file.content == null) continue
    const text = file.content
    if (hasSecretValue(text)) {
      throw new Error(`Refused write_config for "${file.target}": secret or token material is forbidden`)
    }
    if (text.includes('__CHERRY_') || text.includes(REDACTED_VALUE)) {
      throw new Error(`Refused write_config for "${file.target}": redacted placeholders cannot be written back`)
    }
    const targetLower = file.target.toLowerCase()
    const trimmed = text.trimStart()
    const looksJson =
      targetLower.endsWith('json') ||
      targetLower.endsWith('jsonc') ||
      targetLower.endsWith('config') ||
      trimmed.startsWith('{') ||
      trimmed.startsWith('[') ||
      trimmed.startsWith('//') ||
      trimmed.startsWith('/*')

    if (
      trimmed.startsWith('{') ||
      trimmed.startsWith('[') ||
      trimmed.startsWith('//') ||
      trimmed.startsWith('/*') ||
      targetLower.endsWith('json') ||
      targetLower.endsWith('jsonc')
    ) {
      if (hasDuplicateJsonKeys(text)) {
        throw new Error(`Refused write_config for "${file.target}": duplicate JSON keys are forbidden`)
      }
      let parsed: unknown
      try {
        parsed = JSON.parse(stripJsoncComments(text))
      } catch {
        throw new Error(`Refused write_config for "${file.target}": invalid JSON payload`)
      }
      if (hasDuplicateKeysInObject(parsed)) {
        throw new Error(`Refused write_config for "${file.target}": duplicate JSON keys are forbidden`)
      }
      const err = detectSecretInObject(parsed, file.target)
      if (err) throw new Error(err)
      continue
    }

    if (AUTH_FILE_TARGET_RE.test(file.target)) {
      throw new Error(`Refused write_config for "${file.target}": direct auth file writes are forbidden`)
    }

    if (targetLower.endsWith('.toml') || targetLower.endsWith('-config')) {
      if (hasUnquotedHashComment(text)) {
        throw new Error(`Refused write_config for "${file.target}": comments are forbidden in structured config writes`)
      }
      // Try TOML first, then YAML (for targets ending with `-config` such as hermes-config / goose-config).
      let parsed: unknown
      let parsedOk = false
      if (targetLower.endsWith('.toml')) {
        try {
          parsed = parseToml(text)
          parsedOk = true
        } catch {
          throw new Error(`Refused write_config for "${file.target}": invalid TOML payload`)
        }
      } else {
        try {
          const doc = parseYamlDocument(text, { strict: true, uniqueKeys: true })
          if (doc.errors.length === 0) {
            parsed = doc.toJS({ maxAliasCount: 50 })
            parsedOk = true
          }
        } catch {
          // Fall through to TOML attempt
        }
        if (!parsedOk) {
          try {
            parsed = parseToml(text)
            parsedOk = true
          } catch {
            throw new Error(`Refused write_config for "${file.target}": invalid or unsupported config payload`)
          }
        }
      }
      if (hasDuplicateKeysInObject(parsed)) {
        throw new Error(`Refused write_config for "${file.target}": duplicate config keys are forbidden`)
      }
      const err = detectSecretInObject(parsed, file.target)
      if (err) throw new Error(err)
      continue
    }

    if (targetLower.endsWith('.yaml') || targetLower.endsWith('.yml')) {
      if (hasUnquotedHashComment(text)) {
        throw new Error(`Refused write_config for "${file.target}": comments are forbidden in structured config writes`)
      }
      let parsed: unknown
      try {
        const doc = parseYamlDocument(text, { strict: true, uniqueKeys: true })
        if (doc.errors.length > 0) throw new Error('Invalid YAML')
        parsed = doc.toJS({ maxAliasCount: 50 })
      } catch {
        throw new Error(`Refused write_config for "${file.target}": invalid YAML payload`)
      }
      if (hasDuplicateKeysInObject(parsed)) {
        throw new Error(`Refused write_config for "${file.target}": duplicate YAML keys are forbidden`)
      }
      const err = detectSecretInObject(parsed, file.target)
      if (err) throw new Error(err)
      continue
    }

    if (targetLower.endsWith('.env') || targetLower.endsWith('-env')) {
      if (hasUnquotedHashComment(text)) {
        throw new Error(`Refused write_config for "${file.target}": comments are forbidden in dotenv config writes`)
      }
      let entries: DotenvEntry[]
      try {
        entries = parseDotenvEntries(text)
      } catch {
        throw new Error(`Refused write_config for "${file.target}": invalid dotenv payload`)
      }
      for (const entry of entries) {
        if (isSecretKey(entry.key) && entry.value !== '') {
          throw new Error(
            `Refused write_config for "${file.target}": credential field "${stripInvisibleUnicode(entry.key)}" is forbidden`
          )
        }
        if (hasSecretValue(entry.value)) {
          throw new Error(`Refused write_config for "${file.target}": secret or token material is forbidden`)
        }
      }
      continue
    }

    if (looksJson) {
      throw new Error(`Refused write_config for "${file.target}": invalid or unsupported config payload`)
    }
    throw new Error(`Refused write_config for "${file.target}": unsupported config format`)
  }
}
