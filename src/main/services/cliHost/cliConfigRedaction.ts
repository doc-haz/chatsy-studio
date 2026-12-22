import { parse as parseToml } from 'smol-toml'
import { parse as parseYaml } from 'yaml'

import type { CliConfigReadFile } from './configWriter'

interface CliConfigWriteEntry {
  readonly target: string
  readonly content?: string | null
  readonly delete?: boolean
}

const REDACTED_VALUE = '[REDACTED]'
const REDACTED_UNPARSEABLE = '[REDACTED_UNPARSEABLE_CONFIG]'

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

const SECRET_VALUE_RE =
  /(?:sk-[A-Za-z0-9_-]{6,}|pk_live_[A-Za-z0-9_-]{8,}|rk_live_[A-Za-z0-9_-]{8,}|cs-sk-[A-Za-z0-9_-]+|cs-internal-[A-Za-z0-9_-]+|cs-agent-[A-Za-z0-9_-]+|csb-[A-Za-z0-9_-]+|CV1:[A-Za-z0-9+/=_-]+|gh[pousr]_[A-Za-z0-9]{12,}|github_pat_[A-Za-z0-9_]{12,}|AKIA[0-9A-Z]{16}|AIza[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|Bearer\s+[A-Za-z0-9._~+/=-]{8,}|Basic\s+[A-Za-z0-9+/=]{8,})/gi

const AUTH_FILE_TARGET_RE = /(?:^|[-_])(?:auth|credentials|secrets?)(?:$|[-_])/i

function normalizeKeyForClassification(key: string): string {
  return key
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase()
}

function isSecretKey(key: string): boolean {
  const normalized = normalizeKeyForClassification(key)
  if (!normalized || BENIGN_TOKEN_KEYS.has(normalized)) return false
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
        const decoded = decodeJsonStringLiteral(raw)
        const current = stack[stack.length - 1]
        if (current.has(decoded)) return true
        current.add(decoded)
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
 * String-aware JSONC comment stripper. Removes both `//` line comments and `/* *\/`
 * block comments outside JSON string literals without altering URLs like `https://...`.
 * Always fails closed if a block comment is unterminated.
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

function redactTomlText(text: string): string {
  try {
    parseToml(text)
  } catch {
    return hasSecretValue(text) ? REDACTED_UNPARSEABLE : scrubRawString(text)
  }
  return text
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trimStart()
      if (trimmed.startsWith('#'))
        return hasSecretValue(line) ? `${line.slice(0, line.indexOf('#'))}# ${REDACTED_VALUE}` : line
      const m = /^(\s*([A-Za-z0-9_.-]+|"[^"]+"|'[^']+')\s*=\s*)(.+)$/.exec(line)
      if (!m) return hasSecretValue(line) ? scrubRawString(line) : line
      const key = m[2].replace(/^["']|["']$/g, '')
      if (isSecretKey(key) && m[3].trim() !== '""' && m[3].trim() !== "''") {
        return `${m[1]}"${REDACTED_VALUE}"`
      }
      return hasSecretValue(m[3]) ? `${m[1]}${scrubRawString(m[3])}` : line
    })
    .join('\n')
}

function redactYamlText(text: string): string {
  try {
    parseYaml(text)
  } catch {
    return hasSecretValue(text) ? REDACTED_UNPARSEABLE : scrubRawString(text)
  }
  return text
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trimStart()
      if (trimmed.startsWith('#'))
        return hasSecretValue(line) ? `${line.slice(0, line.indexOf('#'))}# ${REDACTED_VALUE}` : line
      const m = /^(\s*([A-Za-z0-9_.-]+|"[^"]+"|'[^']+')\s*:\s*)(.+)$/.exec(line)
      if (!m) return hasSecretValue(line) ? scrubRawString(line) : line
      const key = m[2].replace(/^["']|["']$/g, '')
      const val = m[3].trim()
      if (isSecretKey(key) && val !== '' && val !== '""' && val !== "''" && val !== 'null' && val !== '~') {
        return `${m[1]}"${REDACTED_VALUE}"`
      }
      return hasSecretValue(m[3]) ? `${m[1]}${scrubRawString(m[3])}` : line
    })
    .join('\n')
}

function redactEnvText(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trimStart()
      if (trimmed.startsWith('#'))
        return hasSecretValue(line) ? `${line.slice(0, line.indexOf('#'))}# ${REDACTED_VALUE}` : line
      const m = /^(\s*(?:export\s+)?([A-Za-z0-9_]+)\s*=\s*)(.+)$/.exec(line)
      if (!m) return hasSecretValue(line) ? scrubRawString(line) : line
      if (isSecretKey(m[2]) && m[3].trim() !== '') {
        return `${m[1]}${REDACTED_VALUE}`
      }
      return hasSecretValue(m[3]) ? `${m[1]}${scrubRawString(m[3])}` : line
    })
    .join('\n')
}

function redactFileContent(file: CliConfigReadFile): string | null {
  if (file.content === null) return null
  const text = file.content
  const filePath = (file.path ?? '').toLowerCase()
  const trimmed = text.trimStart()

  if (
    filePath.endsWith('.json') ||
    filePath.endsWith('.jsonc') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/*')
  ) {
    if (hasDuplicateJsonKeys(text)) return REDACTED_UNPARSEABLE
    try {
      const stripped = stripJsoncComments(text)
      const parsed = JSON.parse(stripped)
      const redacted = redactObject(parsed)
      // Always emit sanitized structured JSON without re-attaching raw comments (R01).
      return JSON.stringify(redacted, null, 2)
    } catch {
      return REDACTED_UNPARSEABLE
    }
  }
  if (filePath.endsWith('.toml')) return redactTomlText(text)
  if (filePath.endsWith('.yaml') || filePath.endsWith('.yml')) return redactYamlText(text)
  if (filePath.endsWith('.env')) return redactEnvText(text)
  if (AUTH_FILE_TARGET_RE.test(file.target)) return REDACTED_VALUE
  return scrubRawString(text)
}

/**
 * Structured, fail-closed redaction for `code_cli.read_config` responses.
 * Never returns raw API keys, Vault sentinels, `cs-sk-`, `cs-internal-`, `csb-`,
 * `CV1:` tokens or unparseable secret-bearing files to the renderer.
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
    if (isSecretKey(key) && typeof entry === 'string' && entry.trim() !== '' && entry !== REDACTED_VALUE) {
      return `Credential field "${key}" cannot be persisted via IPC write (${pathLabel})`
    }
    const nested = detectSecretInObject(entry, `${pathLabel}.${key}`)
    if (nested) return nested
  }
  return undefined
}

/**
 * Fail-closed guard for `code_cli.write_config`. Rejects duplicate JSON keys,
 * raw credential fields, Vault sentinels, broker/gateway tokens and opaque
 * re-hydration placeholders before any file hits disk.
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
    const looksJson = targetLower.endsWith('json') || targetLower.endsWith('config') || text.trimStart().startsWith('{')
    if (looksJson && text.trimStart().startsWith('{')) {
      if (hasDuplicateJsonKeys(text)) {
        throw new Error(`Refused write_config for "${file.target}": duplicate JSON keys are forbidden`)
      }
      let parsed: unknown
      try {
        parsed = JSON.parse(stripJsoncComments(text))
      } catch {
        throw new Error(`Refused write_config for "${file.target}": invalid JSON payload`)
      }
      const err = detectSecretInObject(parsed, file.target)
      if (err) throw new Error(err)
      continue
    }
    if (AUTH_FILE_TARGET_RE.test(file.target)) {
      throw new Error(`Refused write_config for "${file.target}": direct auth file writes are forbidden`)
    }
    for (const line of text.split(/\r?\n/)) {
      const m = /^\s*(?:export\s+)?([A-Za-z0-9_.-]+|"[^"]+"|'[^']+')\s*[:=]\s*(.+)$/.exec(line)
      if (!m) continue
      const key = m[1].replace(/^["']|["']$/g, '')
      const val = m[2].trim().replace(/^["']|["']$/g, '')
      if (isSecretKey(key) && val !== '' && val !== 'null' && val !== '~') {
        throw new Error(`Refused write_config for "${file.target}": credential field "${key}" is forbidden`)
      }
    }
  }
}
