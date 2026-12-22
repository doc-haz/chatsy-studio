import { parse as parseToml, stringify as stringifyToml } from 'smol-toml'
import { Lexer as YamlLexer, parseDocument as parseYamlDocument, stringify as stringifyYaml } from 'yaml'

import { CLI_CONFIG_FILE_SPECS, type CliConfigLanguage, type CliConfigTarget } from '@shared/cliConfig'

import type { CliConfigReadFile } from './configWriter'

interface CliConfigWriteEntry {
  readonly target: string
  readonly content?: string | null
  readonly delete?: boolean
}

const REDACTED_VALUE = '[REDACTED]'
const REDACTED_UNPARSEABLE = '[REDACTED_UNPARSEABLE_CONFIG]'

// Exact allowlist of benign metadata keys containing the substring "token".
// Checked strictly on clean ASCII normalized keys before compact substring matching.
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

// Compact (separator-stripped, lowercased) sensitive substrings.
// Closes separator splitting (`to-ken`, `tok.en`), plurals (`tokens`, `myTokens`) and suffixes (`token1`).
const SECRET_COMPACT_SUBSTRINGS = [
  'token',
  'apikey',
  'accesskey',
  'secretkey',
  'privatekey',
  'encryptionkey',
  'masterkey',
  'signingkey',
  'serviceaccountkey',
  'secret',
  'password',
  'passwd',
  'credential',
  'authorization',
  'cookie',
  'bearer',
  'sessionid',
  'signature'
]

// Short abbreviations matched only as exact underscore-separated segments to avoid false positives (`path`, `dispatch`).
const SECRET_SHORT_SEGMENTS = new Set(['pwd', 'jwt', 'pat'])

// Secondary defense-in-depth value scanner (never relied upon as primary structural boundary).
const SECRET_VALUE_RE =
  /(?:sk-[A-Za-z0-9_-]{6,}|pk_live_[A-Za-z0-9_-]{8,}|rk_live_[A-Za-z0-9_-]{8,}|cs-sk-[A-Za-z0-9_-]+|cs-internal-[A-Za-z0-9_-]+|cs-agent-[A-Za-z0-9_-]+|csb-[A-Za-z0-9_-]+|CV1:[A-Za-z0-9+/=_-]+|gh[pousr]_[A-Za-z0-9]{12,}|github_pat_[A-Za-z0-9_]{12,}|AKIA[0-9A-Z]{16}|AIza[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|Bearer\s+[A-Za-z0-9._~+/=-]{8,}|Basic\s+[A-Za-z0-9+/=]{8,})/gi

const AUTH_FILE_TARGET_RE = /(?:^|[-_])(?:auth|credentials|secrets?)(?:$|[-_])/i

const FORMAT_CHAR_RE = /\p{Cf}/u

function hasNonAsciiOrUnsafeKeyChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    // Lone UTF-16 surrogates, control chars, or any non-ASCII code unit (covers combining marks,
    // zero-width/bidi/format chars, fullwidth, Cyrillic/Greek homoglyphs).
    if (code <= 0x1f || code >= 0x7f || (code >= 0xd800 && code <= 0xdfff)) {
      return true
    }
  }
  return FORMAT_CHAR_RE.test(value)
}

function stripUnsafeCharsForMessage(value: string): string {
  let out = ''
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code >= 0x20 && code < 0x7f) out += value[i]
  }
  return out || '<non-ascii-key>'
}

function canonicalDuplicateKey(rawKey: string): string {
  let cleaned = ''
  for (let i = 0; i < rawKey.length; i++) {
    const code = rawKey.charCodeAt(i)
    if (code >= 0xd800 && code <= 0xdfff) continue
    if (code <= 0x1f || code === 0x7f) continue
    if (
      code === 0x00ad ||
      code === 0x034f ||
      code === 0x061c ||
      code === 0x180e ||
      code === 0x3164 ||
      code === 0xfeff
    ) {
      continue
    }
    if (
      (code >= 0x200b && code <= 0x200f) ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2060 && code <= 0x206f)
    ) {
      continue
    }
    cleaned += rawKey[i]
  }
  return cleaned
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
}

function normalizeAsciiSnake(key: string): string {
  return key
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase()
}

function normalizeAsciiCompact(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

function isSecretKey(key: string): boolean {
  // Fail-closed on ANY non-ASCII, combining mark, zero-width, bidi, homoglyph, control char or lone surrogate.
  if (hasNonAsciiOrUnsafeKeyChar(key)) return true
  const snake = normalizeAsciiSnake(key)
  if (!snake) return false
  if (BENIGN_TOKEN_KEYS.has(snake)) return false
  const compact = normalizeAsciiCompact(key)
  if (SECRET_COMPACT_SUBSTRINGS.some((sub) => compact.includes(sub))) return true
  const segments = snake.split('_')
  return segments.some((segment) => SECRET_SHORT_SEGMENTS.has(segment))
}

function hasSecretValue(value: string): boolean {
  SECRET_VALUE_RE.lastIndex = 0
  return SECRET_VALUE_RE.test(value)
}

function scrubRawString(text: string): string {
  SECRET_VALUE_RE.lastIndex = 0
  return text.replace(SECRET_VALUE_RE, REDACTED_VALUE)
}

function resolveTargetLanguage(target: string): CliConfigLanguage | undefined {
  if (Object.hasOwn(CLI_CONFIG_FILE_SPECS, target)) {
    return CLI_CONFIG_FILE_SPECS[target as CliConfigTarget].language
  }
  return undefined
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

function hasJsoncComment(text: string): boolean {
  let i = 0
  let inString = false
  while (i < text.length) {
    const ch = text[i]
    if (inString) {
      if (ch === '\\' && i + 1 < text.length) {
        i += 2
        continue
      }
      if (ch === '"') inString = false
      i += 1
      continue
    }
    if (ch === '"') {
      inString = true
      i += 1
      continue
    }
    if (ch === '/' && (text[i + 1] === '/' || text[i + 1] === '*')) return true
    i += 1
  }
  return false
}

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
      if (!closed) throw new Error('Unterminated JSONC block comment')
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

/**
 * Exact TOML 1.0 lexical comment detector. Tracks basic/literal single-line and
 * triple-quoted multiline strings (including backslash escapes inside basic strings)
 * so apostrophes/quotes inside strings never mask a trailing `# comment`.
 */
function hasTomlComment(text: string): boolean {
  let state: 'none' | 'basic' | 'basic-multi' | 'literal' | 'literal-multi' = 'none'
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (state === 'none') {
      if (ch === '#') return true
      if (ch === '"' && text[i + 1] === '"' && text[i + 2] === '"') {
        state = 'basic-multi'
        i += 2
      } else if (ch === "'" && text[i + 1] === "'" && text[i + 2] === "'") {
        state = 'literal-multi'
        i += 2
      } else if (ch === '"') {
        state = 'basic'
      } else if (ch === "'") {
        state = 'literal'
      }
      continue
    }
    if (state === 'basic') {
      if (ch === '\\') {
        i += 1
        continue
      }
      if (ch === '"') state = 'none'
      continue
    }
    if (state === 'basic-multi') {
      if (ch === '\\') {
        i += 1
        continue
      }
      if (ch === '"' && text[i + 1] === '"' && text[i + 2] === '"') {
        // Handle up to 2 extra quotes at the end of a multiline basic string (TOML 1.0).
        if (text[i + 3] === '"' && text[i + 4] === '"' && text[i + 5] !== '"') {
          i += 4
        } else if (text[i + 3] === '"' && text[i + 4] !== '"') {
          i += 3
        } else {
          i += 2
        }
        state = 'none'
      }
      continue
    }
    if (state === 'literal') {
      if (ch === "'") state = 'none'
      continue
    }
    // literal-multi
    if (ch === "'" && text[i + 1] === "'" && text[i + 2] === "'") {
      if (text[i + 3] === "'" && text[i + 4] === "'" && text[i + 5] !== "'") {
        i += 4
      } else if (text[i + 3] === "'" && text[i + 4] !== "'") {
        i += 3
      } else {
        i += 2
      }
      state = 'none'
    }
  }
  return false
}

/**
 * Exact YAML comment detector using the `yaml` package's real lexer stream.
 * Distinguishes real `# comments` from `#` inside block scalars or quoted strings,
 * and avoids apostrophe-induced state desynchronization (`note: it's fine`).
 */
function hasYamlComment(text: string): boolean {
  const lexer = new YamlLexer()
  for (const token of lexer.lex(text)) {
    if (token.startsWith('#')) return true
  }
  return false
}

interface DotenvEntry {
  readonly key: string
  readonly value: string
  readonly multiline: boolean
}

interface DotenvParseResult {
  readonly entries: DotenvEntry[]
  readonly hasComment: boolean
}

function parseDotenvEntries(text: string): DotenvParseResult {
  const entries: DotenvEntry[] = []
  const seen = new Set<string>()
  let hasComment = false
  let i = 0

  while (i < text.length) {
    while (i < text.length && (text[i] === ' ' || text[i] === '\t' || text[i] === '\r' || text[i] === '\n')) i += 1
    if (i >= text.length) break
    if (text[i] === '#') {
      hasComment = true
      while (i < text.length && text[i] !== '\n') i += 1
      continue
    }
    if (text.startsWith('export', i) && (text[i + 6] === ' ' || text[i + 6] === '\t')) {
      i += 6
      while (i < text.length && (text[i] === ' ' || text[i] === '\t')) i += 1
    }
    const keyStart = i
    while (i < text.length && text[i] !== '=' && text[i] !== '\r' && text[i] !== '\n') i += 1
    if (text[i] !== '=') throw new Error('Malformed dotenv entry')
    const key = text.slice(keyStart, i).trim()
    if (!key) throw new Error('Empty dotenv key')
    const canonical = canonicalDuplicateKey(key)
    if (seen.has(canonical)) throw new Error('Duplicate dotenv key')
    seen.add(canonical)
    i += 1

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
        hasComment = true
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
        hasComment = true
        while (i < text.length && text[i] !== '\n') i += 1
      }
    }
    entries.push({ key, value, multiline })
  }
  return { entries, hasComment }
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
    const { entries } = parseDotenvEntries(text)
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
  const specLanguage = resolveTargetLanguage(file.target)

  // R01-N10A: direct auth/credential targets are ALWAYS totally redacted regardless of file shape.
  if (AUTH_FILE_TARGET_RE.test(file.target)) {
    return REDACTED_VALUE
  }

  // R01-N10B: specLanguage ALWAYS takes precedence over file extension so read and write agree.
  if (specLanguage === 'json' || (!specLanguage && isJsonLike(filePath, trimmed))) {
    if (hasDuplicateJsonKeys(text)) return REDACTED_UNPARSEABLE
    try {
      const stripped = stripJsoncComments(text)
      const parsed = JSON.parse(stripped)
      if (hasDuplicateKeysInObject(parsed)) return REDACTED_UNPARSEABLE
      return JSON.stringify(redactObject(parsed), null, 2)
    } catch {
      return REDACTED_UNPARSEABLE
    }
  }
  if (specLanguage === 'toml' || (!specLanguage && filePath.endsWith('.toml'))) return redactTomlText(text)
  if (specLanguage === 'yaml' || (!specLanguage && (filePath.endsWith('.yaml') || filePath.endsWith('.yml')))) {
    return redactYamlText(text)
  }
  if (specLanguage === 'dotenv' || (!specLanguage && filePath.endsWith('.env'))) return redactEnvText(text)
  return REDACTED_UNPARSEABLE
}

/**
 * Structural, fail-closed redaction for `code_cli.read_config`.
 * Selects parser strictly from `CLI_CONFIG_FILE_SPECS[target].language` with
 * canonical re-serialization across JSON/JSONC, YAML, TOML and dotenv, stripping
 * all comments and failing closed on any non-ASCII/invisible/homoglyph/surrogate key.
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
      return `Credential field "${stripUnsafeCharsForMessage(key)}" cannot be persisted via IPC write (${pathLabel})`
    }
    const nested = detectSecretInObject(entry, `${pathLabel}.${stripUnsafeCharsForMessage(key)}`)
    if (nested) return nested
  }
  return undefined
}

/**
 * Structural, fail-closed guard for `code_cli.write_config`.
 * Enforces direct auth-target rejection BEFORE format dispatch, selects the parser
 * strictly by `CLI_CONFIG_FILE_SPECS[target].language` (never falling back from YAML
 * to TOML or vice versa), rejects comments in JSONC/YAML/TOML/dotenv, and blocks
 * non-ASCII/invisible/homoglyph/surrogate/separated/pluralized credential keys.
 */
export function assertNoSecretsForCliConfigWrite(files: readonly CliConfigWriteEntry[]): void {
  for (const file of files) {
    if (file.delete || file.content == null) continue
    const text = file.content

    // R01-N7: enforce direct auth-target prohibition BEFORE any format dispatch.
    if (AUTH_FILE_TARGET_RE.test(file.target)) {
      throw new Error(`Refused write_config for "${file.target}": direct auth file writes are forbidden`)
    }
    if (hasSecretValue(text)) {
      throw new Error(`Refused write_config for "${file.target}": secret or token material is forbidden`)
    }
    if (text.includes('__CHERRY_') || text.includes(REDACTED_VALUE)) {
      throw new Error(`Refused write_config for "${file.target}": redacted placeholders cannot be written back`)
    }

    const specLanguage = resolveTargetLanguage(file.target)
    const targetLower = file.target.toLowerCase()
    const trimmed = text.trimStart()
    const language: CliConfigLanguage | undefined =
      specLanguage ??
      (targetLower.endsWith('.toml')
        ? 'toml'
        : targetLower.endsWith('.yaml') || targetLower.endsWith('.yml')
          ? 'yaml'
          : targetLower.endsWith('.env') || targetLower.endsWith('-env')
            ? 'dotenv'
            : trimmed.startsWith('{') ||
                trimmed.startsWith('[') ||
                trimmed.startsWith('//') ||
                trimmed.startsWith('/*') ||
                targetLower.endsWith('json') ||
                targetLower.endsWith('jsonc')
              ? 'json'
              : undefined)

    if (language === 'json') {
      if (hasJsoncComment(text)) {
        throw new Error(`Refused write_config for "${file.target}": comments are forbidden in JSON config writes`)
      }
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

    if (language === 'toml') {
      if (hasTomlComment(text)) {
        throw new Error(`Refused write_config for "${file.target}": comments are forbidden in TOML config writes`)
      }
      let parsed: unknown
      try {
        parsed = parseToml(text)
      } catch {
        throw new Error(`Refused write_config for "${file.target}": invalid TOML payload`)
      }
      if (hasDuplicateKeysInObject(parsed)) {
        throw new Error(`Refused write_config for "${file.target}": duplicate TOML keys are forbidden`)
      }
      const err = detectSecretInObject(parsed, file.target)
      if (err) throw new Error(err)
      continue
    }

    if (language === 'yaml') {
      if (hasYamlComment(text)) {
        throw new Error(`Refused write_config for "${file.target}": comments are forbidden in YAML config writes`)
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

    if (language === 'dotenv') {
      let parsedEnv: DotenvParseResult
      try {
        parsedEnv = parseDotenvEntries(text)
      } catch {
        throw new Error(`Refused write_config for "${file.target}": invalid dotenv payload`)
      }
      if (parsedEnv.hasComment) {
        throw new Error(`Refused write_config for "${file.target}": comments are forbidden in dotenv config writes`)
      }
      for (const entry of parsedEnv.entries) {
        if (isSecretKey(entry.key) && entry.value !== '') {
          throw new Error(
            `Refused write_config for "${file.target}": credential field "${stripUnsafeCharsForMessage(entry.key)}" is forbidden`
          )
        }
        if (hasSecretValue(entry.value)) {
          throw new Error(`Refused write_config for "${file.target}": secret or token material is forbidden`)
        }
      }
      continue
    }

    throw new Error(`Refused write_config for "${file.target}": unsupported config format`)
  }
}
