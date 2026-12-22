import fs from 'node:fs'
import path from 'node:path'

import { parse as parseToml } from 'smol-toml'
import { parse as parseYaml } from 'yaml'

import { application } from '@application'
import { loggerService } from '@logger'
import { getRawShellEnv } from '@main/utils/shellEnv'
import type { CodeCliConfigs, UnifiedPreferenceKeyType } from '@shared/data/preference/preferenceTypes'
import { CLI_OWN_LOGIN_PROVIDER_ID } from '@shared/types/codeCli'

const logger = loggerService.withContext('RetireManagedCliCredentials')
const CODE_CLI_CONFIGS_PREF_KEY = 'feature.code_cli.configs' as UnifiedPreferenceKeyType

export interface RetireManagedCliCredentialsOptions {
  beforeWrite?: () => Promise<void> | void
  onBeforeRename?: (filePath: string) => Promise<void> | void
}

export interface RetireManagedCliCredentialsReport {
  readonly cleanedFiles: string[]
  readonly manualCleanupRequired: Array<{ readonly file: string; readonly reason: string }>
  readonly rotationRequired: boolean
  readonly exposureNotice: string
  readonly preferencesUpdated: boolean
}

let migrationInFlight = false

export function assertCliCredentialMigrationNotInProgress(): void {
  if (migrationInFlight) {
    throw new Error('CLI credential migration is in progress; retry launch after completion')
  }
}

function isManagedProviderKey(key: string): boolean {
  return /^cherry[-_]/i.test(key) || key === 'cherry-studio-codemate-gateway'
}

function isManagedEnvKey(key: string): boolean {
  return (
    key.startsWith('CHERRY_') ||
    key === 'ANTHROPIC_AUTH_TOKEN' ||
    key === 'ANTHROPIC_BASE_URL' ||
    key === 'ANTHROPIC_MODEL'
  )
}

function hasDuplicateJsonKeys(text: string): boolean {
  // Lightweight stack-based scanner for duplicate keys within any JSON object literal.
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
    if (ch === '[') {
      expectKey = false
    }
    i += 1
  }
  return false
}

function stripJsoncComments(text: string): string {
  return text.replace(/^\s*\/\/.*$/gm, '')
}

function safeParseJson(text: string): { ok: true; value: Record<string, unknown> } | { ok: false; reason: string } {
  if (hasDuplicateJsonKeys(text)) return { ok: false, reason: 'duplicate_json_keys' }
  try {
    const parsed = JSON.parse(stripJsoncComments(text))
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, reason: 'invalid_json_root' }
    }
    return { ok: true, value: parsed as Record<string, unknown> }
  } catch {
    return { ok: false, reason: 'invalid_json' }
  }
}

function stripCherryObjectEntries(obj: Record<string, unknown>): { changed: boolean; value: Record<string, unknown> } {
  let changed = false
  const out: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(obj)) {
    if (isManagedProviderKey(key) || key === 'cherryManaged' || key === 'cherry_managed' || key === 'CHERRY_MANAGED') {
      changed = true
      continue
    }
    if (key === 'x-cherry-studio' && entry === true) {
      changed = true
      continue
    }
    if (Array.isArray(entry)) {
      const filtered = entry.filter((item) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return true
        const rec = item as Record<string, unknown>
        if (rec['x-cherry-studio'] === true) return false
        if (typeof rec.name === 'string' && isManagedProviderKey(rec.name)) return false
        if (typeof rec.displayName === 'string' && rec.displayName.startsWith('[Cherry Studio]')) return false
        if (typeof rec.id === 'string' && isManagedProviderKey(rec.id)) return false
        return true
      })
      if (filtered.length !== entry.length) changed = true
      out[key] = filtered
      continue
    }
    if (entry && typeof entry === 'object') {
      const sub = stripCherryObjectEntries(entry as Record<string, unknown>)
      if (sub.changed) changed = true
      out[key] = sub.value
      continue
    }
    out[key] = entry
  }
  return { changed, value: out }
}

function transformJsonFile(
  filePath: string,
  text: string
): { kind: 'unchanged' } | { kind: 'updated'; content: string } | { kind: 'manual'; reason: string } {
  const parsed = safeParseJson(text)
  if (!parsed.ok) return { kind: 'manual', reason: parsed.reason }

  const base = path.basename(filePath).toLowerCase()
  const dir = path.basename(path.dirname(filePath)).toLowerCase()
  const commentLines = text.split(/\r?\n/).filter((line) => /^\s*\/\//.test(line))
  const data: Record<string, unknown> = { ...parsed.value }
  let changed = false

  // Claude Code settings.json & Qwen settings.json
  if (data.env && typeof data.env === 'object' && !Array.isArray(data.env)) {
    const env = data.env as Record<string, unknown>
    for (const key of Object.keys(env)) {
      if (isManagedEnvKey(key)) {
        delete env[key]
        changed = true
      }
    }
  }

  // Codex auth.json
  if (dir === 'codex' && base === 'auth.json') {
    for (const key of Object.keys(data)) {
      if (key === 'OPENAI_API_KEY' || key === 'CHERRY_STUDIO_API_KEY' || isManagedEnvKey(key)) {
        delete data[key]
        changed = true
      }
    }
  }

  // OpenCode / generic top-level legacy model reference
  if (typeof data.model === 'string' && /^cherry[-_]/i.test(data.model)) {
    delete data.model
    changed = true
  }

  // GLM credentials.json (restore previous base_url and strip managed key)
  if (base === 'credentials.json' && (data.cherry_managed === true || data.cherryManaged === true)) {
    const previous = data.cherry_previous as Record<string, unknown> | undefined
    if (previous && typeof previous === 'object' && typeof previous.base_url === 'string') {
      data.base_url = previous.base_url
    }
    delete data.cherry_managed
    delete data.cherryManaged
    delete data.cherry_previous
    delete data.z_ai_api_key
    delete data.api_key
    delete data.apiKey
    delete data.model
    changed = true
  }

  // OpenClaw gateway auth token holding a legacy Cherry gateway key
  if (data.gateway && typeof data.gateway === 'object' && !Array.isArray(data.gateway)) {
    const gw = data.gateway as Record<string, unknown>
    if (gw.auth && typeof gw.auth === 'object' && !Array.isArray(gw.auth)) {
      const auth = gw.auth as Record<string, unknown>
      if (typeof auth.token === 'string' && /^(?:cs-sk-|cs-internal-|csb-)/.test(auth.token)) {
        delete auth.token
        changed = true
      }
    }
  }

  // Snow config.json (restore previous baseUrl and strip managed key)
  if (dir === 'snow' && data.cherryManaged) {
    const previous = data.cherryPrevious as Record<string, unknown> | undefined
    delete data.cherryManaged
    delete data.cherryPrevious
    if (data.snowcfg && typeof data.snowcfg === 'object' && !Array.isArray(data.snowcfg)) {
      const snowcfg = data.snowcfg as Record<string, unknown>
      if (previous && typeof previous === 'object' && typeof previous.baseUrl === 'string') {
        snowcfg.baseUrl = previous.baseUrl
      }
      if (snowcfg.apiKey) delete snowcfg.apiKey
    }
    changed = true
  }

  // Cline providers.json
  if (data.providers && typeof data.providers === 'object' && !Array.isArray(data.providers)) {
    const providers = data.providers as Record<string, unknown>
    for (const [name, value] of Object.entries(providers)) {
      if (
        isManagedProviderKey(name) ||
        (value && typeof value === 'object' && (value as Record<string, unknown>).cherryManaged === true)
      ) {
        delete providers[name]
        changed = true
      }
    }
  }

  const recursive = stripCherryObjectEntries(data)
  if (recursive.changed) changed = true

  if (!changed) return { kind: 'unchanged' }
  const serialized = JSON.stringify(recursive.value, null, 2)
  const withComments = commentLines.length > 0 ? `${commentLines.join('\n')}\n${serialized}\n` : `${serialized}\n`
  return { kind: 'updated', content: withComments }
}

function transformTomlFile(
  text: string
): { kind: 'unchanged' } | { kind: 'updated'; content: string } | { kind: 'manual'; reason: string } {
  try {
    parseToml(text)
  } catch {
    return { kind: 'manual', reason: 'invalid_toml' }
  }

  const lines = text.split(/\r?\n/)
  const out: string[] = []
  let skippingSection = false
  let pendingArrayHeader: string[] | null = null
  let pendingArrayBody: string[] = []
  let changed = false

  const flushArrayBlock = () => {
    if (!pendingArrayHeader) return
    const blockText = [...pendingArrayHeader, ...pendingArrayBody].join('\n')
    const isManaged = /name\s*=\s*["']cherry[-_]/i.test(blockText)
    if (isManaged) {
      changed = true
    } else {
      out.push(...pendingArrayHeader, ...pendingArrayBody)
    }
    pendingArrayHeader = null
    pendingArrayBody = []
  }

  for (const line of lines) {
    const trimmed = line.trim()
    if (/^\[\[[^\]]+\]\]$/.test(trimmed)) {
      flushArrayBlock()
      skippingSection = false
      pendingArrayHeader = [line]
      continue
    }
    if (/^\[[^\]]+\]$/.test(trimmed)) {
      flushArrayBlock()
      const sectionName = trimmed.slice(1, -1).trim()
      if (/(?:^|\.)cherry[-_]/i.test(sectionName)) {
        skippingSection = true
        changed = true
      } else {
        skippingSection = false
        out.push(line)
      }
      continue
    }
    if (pendingArrayHeader) {
      pendingArrayBody.push(line)
      continue
    }
    if (skippingSection) {
      changed = true
      continue
    }
    if (
      /^(?:model_provider|active_model)\s*=\s*["']cherry[-_]/i.test(trimmed) ||
      /^model\s*=\s*["']cherry-model["']$/i.test(trimmed) ||
      /^api_key\s*=\s*["']\$\{?CHERRY_/i.test(trimmed)
    ) {
      changed = true
      continue
    }
    out.push(line)
  }
  flushArrayBlock()

  if (!changed) return { kind: 'unchanged' }
  const cleaned = out.join('\n').replace(/\n{3,}/g, '\n\n')
  try {
    parseToml(cleaned)
  } catch {
    return { kind: 'manual', reason: 'toml_post_cleanup_invalid' }
  }
  return { kind: 'updated', content: cleaned.endsWith('\n') ? cleaned : `${cleaned}\n` }
}

function transformYamlFile(
  text: string
): { kind: 'unchanged' } | { kind: 'updated'; content: string } | { kind: 'manual'; reason: string } {
  try {
    const parsed = parseYaml(text)
    if (parsed !== null && parsed !== undefined && typeof parsed !== 'object') {
      return { kind: 'manual', reason: 'invalid_yaml_root' }
    }
  } catch {
    return { kind: 'manual', reason: 'invalid_yaml' }
  }

  const lines = text.split(/\r?\n/)
  const isGooseManaged = /^\s*CHERRY_MANAGED\s*:\s*true\s*$/m.test(text)
  const out: string[] = []
  let skipIndent: number | null = null
  let changed = false

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      if (skipIndent === null) out.push(line)
      continue
    }
    if (trimmed.startsWith('#')) {
      if (skipIndent === null) out.push(line)
      continue
    }
    const indent = line.search(/\S/)
    if (skipIndent !== null) {
      if (indent > skipIndent) {
        changed = true
        continue
      }
      skipIndent = null
    }
    const keyMatch = /^([A-Za-z0-9_.-]+|"[^"]+"|'[^']+')\s*:(.*)$/.exec(trimmed)
    const rawKey = keyMatch ? keyMatch[1].replace(/^["']|["']$/g, '') : ''
    if (
      isManagedProviderKey(rawKey) ||
      rawKey === 'CHERRY_MANAGED' ||
      rawKey.startsWith('CHERRY_') ||
      (isGooseManaged && ['GOOSE_PROVIDER', 'GOOSE_MODEL', 'OPENAI_HOST', 'OPENAI_API_KEY'].includes(rawKey)) ||
      /^\$\{?CHERRY_/.test(keyMatch?.[2].trim() ?? '') ||
      /api_key\s*:\s*["']?\$\{?CHERRY_/i.test(trimmed) ||
      /cherry-studio-codemate-gateway/i.test(trimmed)
    ) {
      skipIndent = indent
      changed = true
      continue
    }
    out.push(line)
  }

  if (!changed) return { kind: 'unchanged' }
  const cleaned = out.join('\n')
  return { kind: 'updated', content: cleaned.endsWith('\n') ? cleaned : `${cleaned}\n` }
}

function transformEnvFile(text: string): { kind: 'unchanged' } | { kind: 'updated'; content: string } {
  const lines = text.split(/\r?\n/)
  const kept: string[] = []
  let changed = false
  for (const line of lines) {
    if (/^\s*(?:export\s+)?CHERRY_[A-Z0-9_]*\s*=/.test(line)) {
      changed = true
      continue
    }
    kept.push(line)
  }
  if (!changed) return { kind: 'unchanged' }
  const out = kept.join('\n')
  return { kind: 'updated', content: out.endsWith('\n') ? out : `${out}\n` }
}

function discoverCandidateFiles(env: Record<string, string>): string[] {
  const safeGetPath = (key: string, filename?: string): string | undefined => {
    try {
      return application.getPath(key as never, filename)
    } catch {
      return undefined
    }
  }
  const home = env.HOME || env.USERPROFILE || process.env.HOME || process.env.USERPROFILE || ''
  const xdg = env.XDG_CONFIG_HOME || safeGetPath('external.xdg.config') || (home ? path.join(home, '.config') : '')
  const roaming = env.APPDATA || safeGetPath('external.windows.roaming') || ''

  const dirsOrFiles: Array<string | undefined> = [
    env.CLAUDE_CONFIG_DIR ? path.join(env.CLAUDE_CONFIG_DIR, 'settings.json') : undefined,
    home ? path.join(home, '.claude', 'settings.json') : undefined,
    env.CODEX_HOME ? path.join(env.CODEX_HOME, 'config.toml') : undefined,
    env.CODEX_HOME ? path.join(env.CODEX_HOME, 'auth.json') : undefined,
    env.OPENCODE_CONFIG,
    env.HERMES_HOME ? path.join(env.HERMES_HOME, 'config.yaml') : undefined,
    env.HERMES_HOME ? path.join(env.HERMES_HOME, '.env') : undefined,
    env.OPENCLAW_STATE_DIR ? path.join(env.OPENCLAW_STATE_DIR, 'openclaw.json') : undefined,
    safeGetPath('external.openclaw.config', 'openclaw.json'),
    env.DSH_HOME ? path.join(env.DSH_HOME, 'settings.yaml') : undefined,
    env.DSH_HOME ? path.join(env.DSH_HOME, '.credentials.yaml') : undefined,
    env.VIBE_HOME ? path.join(env.VIBE_HOME, 'config.toml') : undefined,
    env.VIBE_HOME ? path.join(env.VIBE_HOME, '.env') : undefined,
    env.QWEN_HOME ? path.join(env.QWEN_HOME, 'settings.json') : undefined,
    env.KIMI_CODE_HOME ? path.join(env.KIMI_CODE_HOME, 'config.toml') : undefined,
    env.PI_CODING_AGENT_DIR ? path.join(env.PI_CODING_AGENT_DIR, 'models.json') : undefined,
    env.MINIMAX_DATA_DIR ? path.join(env.MINIMAX_DATA_DIR, 'config.yaml') : undefined,
    env.CODEBUDDY_CONFIG_DIR ? path.join(env.CODEBUDDY_CONFIG_DIR, 'models.json') : undefined,
    env.COPILOT_HOME ? path.join(env.COPILOT_HOME, 'providers.json') : undefined,
    safeGetPath('external.kilo.config') ? path.join(safeGetPath('external.kilo.config')!, 'kilo.jsonc') : undefined,
    xdg ? path.join(xdg, 'kilo', 'kilo.jsonc') : undefined,
    home ? path.join(home, '.factory', 'settings.json') : undefined,
    home ? path.join(home, '.config', 'poolside', 'settings.yaml') : undefined,
    env.GROK_HOME ? path.join(env.GROK_HOME, 'config.toml') : undefined,
    safeGetPath('external.omp.agent') ? path.join(safeGetPath('external.omp.agent')!, 'models.yml') : undefined,
    safeGetPath('external.goose.config') ? path.join(safeGetPath('external.goose.config')!, 'config.yaml') : undefined,
    roaming && process.platform === 'win32'
      ? path.join(roaming, 'Block', 'goose', 'config', 'config.yaml')
      : xdg
        ? path.join(xdg, 'goose', 'config.yaml')
        : undefined,
    env.CLINE_DATA_DIR ? path.join(env.CLINE_DATA_DIR, 'settings', 'providers.json') : undefined,
    safeGetPath('external.cline.data')
      ? path.join(safeGetPath('external.cline.data')!, 'settings', 'providers.json')
      : undefined,
    env.ZCODE_HOME ? path.join(env.ZCODE_HOME, 'v2', 'config.json') : undefined,
    env.SNOW_CONFIG_DIR ? path.join(env.SNOW_CONFIG_DIR, 'config.json') : undefined,
    safeGetPath('external.glm_acp.config')
      ? path.join(safeGetPath('external.glm_acp.config')!, 'credentials.json')
      : undefined,
    xdg ? path.join(xdg, 'glm-acp-agent', 'credentials.json') : undefined
  ]

  return [...new Set(dirsOrFiles.filter((p): p is string => Boolean(p)))]
}

function updateCodeCliPreferences(): boolean {
  let prefs: {
    get: (k: UnifiedPreferenceKeyType) => unknown
    set: (k: UnifiedPreferenceKeyType, v: unknown) => Promise<void> | void
  }
  try {
    prefs = application.get('PreferenceService') as typeof prefs
  } catch {
    return false
  }
  const current = prefs.get(CODE_CLI_CONFIGS_PREF_KEY) as CodeCliConfigs | undefined
  if (!current || typeof current !== 'object') return false

  let changed = false
  const next: Record<string, unknown> = {}
  for (const [tool, config] of Object.entries(current)) {
    if (!config || typeof config !== 'object') {
      next[tool] = config
      continue
    }
    const providers = (config.providers ?? {}) as Record<string, unknown>
    const filteredProviders: Record<string, unknown> = {}
    let removedProvider = false
    for (const [providerId, entry] of Object.entries(providers)) {
      if (providerId === CLI_OWN_LOGIN_PROVIDER_ID) {
        filteredProviders[providerId] = entry
      } else {
        removedProvider = true
      }
    }
    const hasNative = Object.hasOwn(filteredProviders, CLI_OWN_LOGIN_PROVIDER_ID)
    const nextCurrent =
      config.current === CLI_OWN_LOGIN_PROVIDER_ID
        ? CLI_OWN_LOGIN_PROVIDER_ID
        : hasNative
          ? CLI_OWN_LOGIN_PROVIDER_ID
          : null
    if (removedProvider || nextCurrent !== config.current) {
      changed = true
      next[tool] = { ...config, current: nextCurrent, providers: filteredProviders }
    } else {
      next[tool] = config
    }
  }
  if (!changed) return false
  void prefs.set(CODE_CLI_CONFIGS_PREF_KEY, next)
  return true
}

/**
 * Conservatively retires legacy Cherry-managed CLI credential entries from disk
 * and preferences without leaking secrets, following symlinks, or leaving partial writes.
 */
export async function retireManagedCliCredentials(
  options: RetireManagedCliCredentialsOptions = {}
): Promise<RetireManagedCliCredentialsReport> {
  if (migrationInFlight) {
    throw new Error('CLI credential migration is already in progress')
  }
  migrationInFlight = true
  const cleanedFiles: string[] = []
  const manualCleanupRequired: Array<{ file: string; reason: string }> = []
  const stagedWrites: Array<{ target: string; tmp: string; backup: string; original: string; content: string }> = []
  const renamed: Array<{ target: string; backup: string; original: string }> = []

  try {
    const shellEnv = await getRawShellEnv().catch(() => ({}))
    const candidates = discoverCandidateFiles(shellEnv)

    for (const filePath of candidates) {
      let stat: fs.Stats
      try {
        stat = fs.lstatSync(filePath)
      } catch {
        continue
      }
      if (stat.isSymbolicLink()) {
        manualCleanupRequired.push({ file: filePath, reason: 'symlink_manual_cleanup_required' })
        continue
      }
      if (!stat.isFile()) continue

      const original = fs.readFileSync(filePath, 'utf8')
      const ext = path.extname(filePath).toLowerCase()
      const base = path.basename(filePath).toLowerCase()

      let result: { kind: 'unchanged' } | { kind: 'updated'; content: string } | { kind: 'manual'; reason: string }
      if (ext === '.json' || ext === '.jsonc') {
        result = transformJsonFile(filePath, original)
      } else if (ext === '.toml') {
        result = transformTomlFile(original)
      } else if (ext === '.yaml' || ext === '.yml') {
        result = transformYamlFile(original)
      } else if (base === '.env') {
        result = transformEnvFile(original)
      } else {
        continue
      }

      if (result.kind === 'manual') {
        manualCleanupRequired.push({ file: filePath, reason: `manual_cleanup_required:${result.reason}` })
      } else if (result.kind === 'updated') {
        stagedWrites.push({
          target: filePath,
          tmp: `${filePath}.chatsy-retire-${process.pid}.tmp`,
          backup: `${filePath}.chatsy-retire-${process.pid}.bak`,
          original,
          content: result.content
        })
      }
    }

    if (options.beforeWrite) {
      await options.beforeWrite()
    }

    // Phase 1: write all temporary files and backups before renaming any target.
    for (const item of stagedWrites) {
      await fs.promises.writeFile(item.tmp, item.content, 'utf8')
      await fs.promises.writeFile(item.backup, item.original, 'utf8')
    }

    // Phase 2: rename each staged temp file; roll back ALL targets on any failure.
    for (const item of stagedWrites) {
      await options.onBeforeRename?.(item.target)
      await fs.promises.rename(item.tmp, item.target)
      renamed.push({ target: item.target, backup: item.backup, original: item.original })
      cleanedFiles.push(item.target)
    }

    // Phase 3: remove backup copies after every rename succeeded.
    for (const item of stagedWrites) {
      if (fs.existsSync(item.backup)) await fs.promises.unlink(item.backup)
    }

    const preferencesUpdated = updateCodeCliPreferences()
    const rotationRequired = cleanedFiles.length > 0 || manualCleanupRequired.length > 0
    const exposureNotice = rotationRequired
      ? 'Legacy CLI configuration entries were retired or flagged for manual cleanup; rotate any previously exposed provider API keys.'
      : 'No legacy managed CLI credentials required rotation.'

    logger.info('Completed legacy CLI credential retirement scan', {
      cleanedCount: cleanedFiles.length,
      manualCleanupCount: manualCleanupRequired.length,
      rotationRequired,
      preferencesUpdated
    })

    return {
      cleanedFiles,
      manualCleanupRequired,
      rotationRequired,
      exposureNotice,
      preferencesUpdated
    }
  } catch (error) {
    // Full atomic rollback via backup rename (falling back to exact content restore if rename throws).
    for (const item of renamed.reverse()) {
      try {
        await fs.promises.rename(item.backup, item.target)
      } catch {
        try {
          await fs.promises.writeFile(item.target, item.original, 'utf8')
        } catch {
          // Best-effort rollback continuation for remaining files.
        }
      }
    }
    for (const item of stagedWrites) {
      for (const scratch of [item.tmp, item.backup]) {
        try {
          if (fs.existsSync(scratch)) await fs.promises.unlink(scratch)
        } catch {
          // Ignore cleanup failure for missing scratch file.
        }
      }
    }
    throw error
  } finally {
    migrationInFlight = false
  }
}
