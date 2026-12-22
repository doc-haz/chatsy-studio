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

const SECRET_KEY_RE =
  /^(?:api[-_]?key|auth[-_]?token|access[-_]?token|refresh[-_]?token|id[-_]?token|secret|password|authorization|proxy[-_]?authorization|x[-_]api[-_]key|x[-_]goog[-_]api[-_]key|anthropic[-_]auth[-_]token|anthropic[-_]api[-_]key|openai[-_]api[-_]key|cherry[-_]studio[-_]api[-_]key|z[-_]ai[-_]api[-_]key|.*(?:_api_key|_auth_token|_access_token|_refresh_token|_secret|_password|_token))$/i

const SECRET_VALUE_RE =
  /(?:sk-[A-Za-z0-9_-]{8,}|cs-sk-[A-Za-z0-9_-]+|cs-internal-[A-Za-z0-9_-]+|cs-agent-[A-Za-z0-9_-]+|csb-[A-Za-z0-9_-]+|CV1:[A-Za-z0-9+/=_-]+|ghp_[A-Za-z0-9]{12,}|github_pat_[A-Za-z0-9_]{12,}|AIza[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|Bearer\s+[A-Za-z0-9._~+/=-]{8,})/gi

const AUTH_FILE_TARGET_RE = /(?:^|[-_])(?:auth|credentials|secrets?)(?:$|[-_])/i

function isSecretKey(key: string): boolean {
  return SECRET_KEY_RE.test(key.trim())
}

function hasSecretValue(value: string): boolean {
  SECRET_VALUE_RE.lastIndex = 0
  return SECRET_VALUE_RE.test(value)
}

function scrubRawString(text: string): string {
  return text.replace(SECRET_VALUE_RE, REDACTED_VALUE)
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
        const current = stack[stack.length - 1]
        if (current.has(raw)) return true
        current.add(raw)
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

function stripJsoncComments(text: string): string {
  return text.replace(/^\s*\/\/.*$/gm, '')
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
      out[key] = REDACTED_VALUE
    } else {
      out[key] = redactObject(entry)
    }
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

  if (filePath.endsWith('.json') || filePath.endsWith('.jsonc') || text.trimStart().startsWith('{')) {
    if (hasDuplicateJsonKeys(text)) return REDACTED_UNPARSEABLE
    try {
      const parsed = JSON.parse(stripJsoncComments(text))
      const redacted = redactObject(parsed)
      const comments = text.split(/\r?\n/).filter((line) => /^\s*\/\//.test(line))
      const body = JSON.stringify(redacted, null, 2)
      return comments.length > 0 ? `${comments.join('\n')}\n${body}` : body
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
