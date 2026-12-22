import { application } from '@application'
import { providerService } from '@main/data/services/ProviderService'
import { CREDENTIAL_SCOPES } from '@main/services/credentials/credentialScopes'
import { credentialVault } from '@main/services/credentials/credentialVault'
import { isVaultToken } from '@main/services/credentials/vaultCore'
import {
  CLI_CONFIG_FILE_SPECS,
  CLI_CONFIG_REDACTED_API_KEY,
  FILE_CONFIGURED_CLI_TOOL_IDS,
  getCliConfigTargets,
  type CliConfigTarget,
  type CliConfigWriteFile,
  type FileConfiguredCli
} from '@shared/cliConfig'
import type { Provider } from '@shared/data/types/provider'
import { gatewayClientOrigin } from '@shared/utils/apiGateway'

import type { CliConfigReadFile } from './configWriter'

const PLACEHOLDER_SECRET_VALUE = '<redacted>'
const VAULT_TOKEN_RE = /CV1:[A-Za-z0-9_-]+/g

interface CliConfigSecretTokenPayload {
  readonly v: 1
  readonly secret: string
  readonly origins: string[]
  readonly providerId?: string
  readonly keyId?: string
}

interface KnownCliSecret {
  readonly value: string
  readonly origins: string[]
  readonly providerId?: string
  readonly keyId?: string
}

const URL_RE = /\bhttps?:\/\/[^\s"'<>`\\)]+/gi

export function collectOriginsFromText(text: string): string[] {
  const origins = new Set<string>()
  for (const match of text.matchAll(URL_RE)) {
    try {
      const url = new URL(match[0])
      if (url.protocol === 'http:' || url.protocol === 'https:') origins.add(url.origin)
    } catch {
      // Ignore malformed URL-like strings in free-form config content.
    }
  }
  return [...origins].sort()
}

function collectProviderOrigins(provider: Provider): string[] {
  const origins = new Set<string>()
  for (const endpoint of Object.values(provider.endpointConfigs ?? {})) {
    const baseUrl = endpoint?.baseUrl
    if (!baseUrl) continue
    for (const origin of collectOriginsFromText(baseUrl)) origins.add(origin)
  }
  return [...origins].sort()
}

function collectKnownCliSecrets(): KnownCliSecret[] {
  const secrets: KnownCliSecret[] = []
  try {
    for (const provider of providerService.list({})) {
      let entries: Array<{ id: string; key?: string }> = []
      try {
        entries = providerService.getApiKeys(provider.id)
      } catch {
        continue
      }
      const origins = collectProviderOrigins(provider)
      for (const entry of entries) {
        const value = entry.key?.trim()
        if (!value || value.length < 4) continue
        secrets.push({ value, origins, providerId: provider.id, keyId: entry.id })
      }
    }
  } catch {
    // No reachable provider database (e.g. early startup/tests): structural redaction still applies.
  }

  try {
    const preferences = application.get('PreferenceService')
    const gatewayKey = preferences.get('feature.api_gateway.api_key')
    if (typeof gatewayKey === 'string' && gatewayKey.trim().length >= 4) {
      const host = preferences.get('feature.api_gateway.host') || '127.0.0.1'
      const port = preferences.get('feature.api_gateway.port') || 23333
      secrets.push({
        value: gatewayKey.trim(),
        origins: collectOriginsFromText(gatewayClientOrigin(host, port))
      })
    }
  } catch {
    // Preference service unavailable.
  }

  return secrets
}

function cliToolsOwningTarget(target: CliConfigTarget): FileConfiguredCli[] {
  const owners: FileConfiguredCli[] = []
  for (const tool of FILE_CONFIGURED_CLI_TOOL_IDS) {
    try {
      if (getCliConfigTargets(tool).includes(target)) owners.push(tool)
    } catch {
      // Ignore unknown/retired tools.
    }
  }
  return owners
}

function allowedOriginsForTarget(
  target: CliConfigTarget,
  files: readonly CliConfigReadFile[],
  extraOrigins: readonly string[] = []
): string[] {
  const ownerTools = new Set(cliToolsOwningTarget(target))
  const origins = new Set<string>(extraOrigins)
  for (const file of files) {
    if (!file.content) continue
    const sharesOwner = cliToolsOwningTarget(file.target).some((tool) => ownerTools.has(tool))
    if (sharesOwner) {
      for (const origin of collectOriginsFromText(file.content)) origins.add(origin)
    }
  }
  return [...origins].sort()
}

function sealConfigSecretToken(
  target: CliConfigTarget,
  value: string,
  origins: readonly string[],
  metadata: { providerId?: string; keyId?: string } = {}
): string {
  if (!credentialVault.isUnlocked()) return CLI_CONFIG_REDACTED_API_KEY
  const payload: CliConfigSecretTokenPayload = {
    v: 1,
    secret: value,
    origins: [...new Set(origins)].sort(),
    ...(metadata.providerId ? { providerId: metadata.providerId } : {}),
    ...(metadata.keyId ? { keyId: metadata.keyId } : {})
  }
  return credentialVault.sealToken(JSON.stringify(payload), CREDENTIAL_SCOPES.cliConfigSecret(target))
}

function normalizeFieldName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '')
}

const SENSITIVE_FIELD_SUFFIXES = [
  'apikey',
  'apitoken',
  'authtoken',
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'sessiontoken',
  'bearertoken',
  'token',
  'password',
  'passwd',
  'passphrase',
  'secret',
  'secretkey',
  'privatekey',
  'accesskey',
  'secretaccesskey',
  'authorization'
] as const

const NON_SECRET_FIELD_SUFFIXES = [
  'env',
  'ref',
  'reference',
  'name',
  'id',
  'url',
  'host',
  'path',
  'file',
  'type',
  'mode',
  'header',
  'prefix',
  'label',
  'limit',
  'length',
  'size',
  'count',
  'format',
  'field',
  'date',
  'at'
] as const

function isSensitiveFieldName(name: string, allowGenericKey = false): boolean {
  const normalized = normalizeFieldName(name)
  if (!normalized) return false
  if (normalized === 'key') return allowGenericKey
  if (NON_SECRET_FIELD_SUFFIXES.some((suffix) => normalized.endsWith(suffix))) return false
  return SENSITIVE_FIELD_SUFFIXES.some((suffix) => normalized.endsWith(suffix))
}

function shouldRedactValue(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return false
  if (trimmed === CLI_CONFIG_REDACTED_API_KEY || trimmed === PLACEHOLDER_SECRET_VALUE) return false
  if (isVaultToken(trimmed)) return false
  if (/^\$\{[^}]+\}$/.test(trimmed) || /^\$[A-Za-z_][A-Za-z0-9_]*$/.test(trimmed)) return false
  if (
    ['true', 'false', 'null', 'undefined', 'no-key-required', 'ollama', 'lmstudio', 'gpustack'].includes(
      trimmed.toLowerCase()
    )
  ) {
    return false
  }
  return true
}

function redactJsonContent(
  target: CliConfigTarget,
  content: string,
  origins: readonly string[],
  allowGenericKey: boolean
): string {
  return content.replace(
    /("(?:[^"\\]|\\.)*"\s*:\s*)("(?:[^"\\]|\\.)*")/g,
    (match, prefix: string, quotedValue: string) => {
      let key: string
      try {
        key = JSON.parse(prefix.slice(0, prefix.lastIndexOf(':'))) as string
      } catch {
        return match
      }
      if (!isSensitiveFieldName(key, allowGenericKey)) return match
      let value: string
      try {
        value = JSON.parse(quotedValue) as string
      } catch {
        return match
      }
      if (!shouldRedactValue(value)) return match
      return `${prefix}${JSON.stringify(sealConfigSecretToken(target, value.trim(), origins))}`
    }
  )
}

function quoteDecodedValue(quoted: string): string {
  if (quoted.startsWith('"')) {
    try {
      const decoded = JSON.parse(quoted) as unknown
      return typeof decoded === 'string' ? decoded : quoted.slice(1, -1)
    } catch {
      return quoted.slice(1, -1)
    }
  }
  return quoted.slice(1, -1).replace(/''/g, "'")
}

function mapContentLines(content: string, transform: (line: string) => string): string {
  return content
    .split('\n')
    .map((line) => (line.endsWith('\r') ? `${transform(line.slice(0, -1))}\r` : transform(line)))
    .join('\n')
}

function redactYamlContent(
  target: CliConfigTarget,
  content: string,
  origins: readonly string[],
  allowGenericKey: boolean
): string {
  return mapContentLines(content, (line) => {
    const match = line.match(
      /^(\s*(?:-\s+)?)(?:"((?:[^"\\]|\\.)*)"|'((?:[^']|'')*)'|([A-Za-z0-9_.$/-]+))(\s*:\s*)(.*)$/
    )
    if (!match) return line
    const [, lead, doubleQuotedKey, singleQuotedKey, bareKey, separator, rest] = match
    const key = doubleQuotedKey ?? singleQuotedKey ?? bareKey ?? ''
    if (!isSensitiveFieldName(key, allowGenericKey)) return line
    const renderedKey =
      doubleQuotedKey !== undefined
        ? `"${doubleQuotedKey}"`
        : singleQuotedKey !== undefined
          ? `'${singleQuotedKey}'`
          : bareKey

    const quotedMatch = rest.match(/^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*')(\s*(?:#.*)?)$/)
    if (quotedMatch) {
      const quoted = quotedMatch[1]
      const value = quoteDecodedValue(quoted)
      if (!shouldRedactValue(value)) return line
      const quote = quoted.startsWith('"') ? '"' : "'"
      return `${lead}${renderedKey}${separator}${quote}${sealConfigSecretToken(target, value.trim(), origins)}${quote}${quotedMatch[2]}`
    }

    if (!rest || /^[{[|>]/.test(rest.trimStart())) return line
    const commentMatch = rest.match(/^(.*?)(\s+#.*)$/)
    const rawValue = (commentMatch ? commentMatch[1] : rest).trim()
    const trailing = commentMatch ? commentMatch[2] : ''
    if (!shouldRedactValue(rawValue)) return line
    return `${lead}${renderedKey}${separator}${sealConfigSecretToken(target, rawValue, origins)}${trailing}`
  })
}

function redactTomlContent(
  target: CliConfigTarget,
  content: string,
  origins: readonly string[],
  allowGenericKey: boolean
): string {
  return mapContentLines(content, (line) => {
    const match = line.match(/^(\s*)((?:"[^"]+"|'[^']+'|[A-Za-z0-9_.-]+))(\s*=\s*)(.*)$/)
    if (!match) return line
    const [, lead, rawKey, separator, rest] = match
    const key = rawKey.replace(/^["']|["']$/g, '')
    if (!isSensitiveFieldName(key, allowGenericKey)) return line

    const quotedMatch = rest.match(/^("(?:[^"\\]|\\.)*"|'[^']*')(\s*(?:#.*)?)$/)
    if (quotedMatch) {
      const quoted = quotedMatch[1]
      const value = quoteDecodedValue(quoted)
      if (!shouldRedactValue(value)) return line
      const quote = quoted.startsWith('"') ? '"' : "'"
      return `${lead}${rawKey}${separator}${quote}${sealConfigSecretToken(target, value.trim(), origins)}${quote}${quotedMatch[2]}`
    }

    if (!rest || /^[[{]/.test(rest.trimStart())) return line
    const commentMatch = rest.match(/^(.*?)(\s+#.*)$/)
    const rawValue = (commentMatch ? commentMatch[1] : rest).trim()
    const trailing = commentMatch ? commentMatch[2] : ''
    if (!shouldRedactValue(rawValue)) return line
    return `${lead}${rawKey}${separator}${JSON.stringify(sealConfigSecretToken(target, rawValue, origins))}${trailing}`
  })
}

function redactDotenvContent(
  target: CliConfigTarget,
  content: string,
  origins: readonly string[],
  allowGenericKey: boolean
): string {
  return mapContentLines(content, (line) => {
    const match = line.match(/^(\s*(?:export\s+)?)([A-Za-z_][A-Za-z0-9_]*)(\s*=\s*)(.*)$/)
    if (!match) return line
    const [, lead, key, separator, rest] = match
    if (!isSensitiveFieldName(key, allowGenericKey)) return line

    const quotedMatch = rest.match(/^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*')(.*)$/)
    if (quotedMatch) {
      const quoted = quotedMatch[1]
      const value = quoteDecodedValue(quoted)
      if (!shouldRedactValue(value)) return line
      const quote = quoted.startsWith('"') ? '"' : "'"
      return `${lead}${key}${separator}${quote}${sealConfigSecretToken(target, value.trim(), origins)}${quote}${quotedMatch[2]}`
    }

    const commentMatch = rest.match(/^(.*?)(\s+#.*)$/)
    const rawValue = (commentMatch ? commentMatch[1] : rest).trim()
    const trailing = commentMatch ? commentMatch[2] : ''
    if (!shouldRedactValue(rawValue)) return line
    return `${lead}${key}${separator}${sealConfigSecretToken(target, rawValue, origins)}${trailing}`
  })
}

const GENERIC_KEY_SECRET_TARGETS = new Set<CliConfigTarget>([
  'codex-auth',
  'dsh-credentials',
  'glm-credentials',
  'hermes-env',
  'vibe-env'
])

function redactStructuredSecrets(target: CliConfigTarget, content: string, origins: readonly string[]): string {
  const language = CLI_CONFIG_FILE_SPECS[target].language
  const allowGenericKey = GENERIC_KEY_SECRET_TARGETS.has(target)
  switch (language) {
    case 'json':
      return redactJsonContent(target, content, origins, allowGenericKey)
    case 'yaml':
      return redactYamlContent(target, content, origins, allowGenericKey)
    case 'toml':
      return redactTomlContent(target, content, origins, allowGenericKey)
    case 'dotenv':
      return redactDotenvContent(target, content, origins, allowGenericKey)
  }
}

/** Replace stored secrets in CLI config files with target-bound opaque vault tokens. */
export function redactCliConfigReadFiles(files: readonly CliConfigReadFile[]): CliConfigReadFile[] {
  const knownSecrets = collectKnownCliSecrets()
  const sortedKnownSecrets = [...knownSecrets].sort((left, right) => right.value.length - left.value.length)

  return files.map((file) => {
    if (file.content === null) return file
    let content = file.content
    const targetOrigins = allowedOriginsForTarget(file.target, files)

    for (const secret of sortedKnownSecrets) {
      if (!content.includes(secret.value)) continue
      const origins = allowedOriginsForTarget(file.target, files, [...targetOrigins, ...secret.origins])
      const token = sealConfigSecretToken(file.target, secret.value, origins, {
        providerId: secret.providerId,
        keyId: secret.keyId
      })
      content = content.split(secret.value).join(token)
    }

    content = redactStructuredSecrets(file.target, content, allowedOriginsForTarget(file.target, files, targetOrigins))
    return content === file.content ? file : { ...file, content }
  })
}

function parseSecretToken(target: CliConfigTarget, token: string): CliConfigSecretTokenPayload {
  if (!isVaultToken(token) || !credentialVault.isUnlocked()) {
    throw new Error('The CLI config credential reference is not available')
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(credentialVault.openToken(token, CREDENTIAL_SCOPES.cliConfigSecret(target)))
  } catch {
    throw new Error('The CLI config credential reference is invalid')
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('The CLI config credential reference is invalid')
  }
  const payload = parsed as Partial<CliConfigSecretTokenPayload>
  if (
    payload.v !== 1 ||
    typeof payload.secret !== 'string' ||
    payload.secret.length === 0 ||
    !Array.isArray(payload.origins) ||
    !payload.origins.every((origin) => typeof origin === 'string')
  ) {
    throw new Error('The CLI config credential reference is invalid')
  }
  return payload as CliConfigSecretTokenPayload
}

/**
 * Resolve opaque CLI config secret references on write only when the complete
 * effective config still targets origins authorized for that reference. Rejects
 * the renderer placeholder outright so it can never be used to pull a key out of main.
 */
export async function hydrateCliConfigWriteFiles(
  cliTool: FileConfiguredCli,
  files: readonly CliConfigWriteFile[],
  readConfigFiles: (targets: readonly CliConfigTarget[]) => Promise<CliConfigReadFile[]>
): Promise<CliConfigWriteFile[]> {
  for (const file of files) {
    const content = 'content' in file ? file.content : undefined
    if (typeof content === 'string' && content.includes(CLI_CONFIG_REDACTED_API_KEY)) {
      throw new Error('The redacted CLI API key placeholder cannot be written directly')
    }
  }

  const tokensByTarget = new Map<CliConfigTarget, Set<string>>()
  let hasTokens = false
  for (const file of files) {
    const content = 'content' in file ? file.content : undefined
    if (typeof content !== 'string') continue
    const matches = content.match(VAULT_TOKEN_RE)
    if (!matches?.length) continue
    hasTokens = true
    const unique = new Set(matches)
    tokensByTarget.set(file.target, unique)
  }
  if (!hasTokens) return [...files]

  const payloads = new Map<string, { target: CliConfigTarget; payload: CliConfigSecretTokenPayload }>()
  for (const [target, tokens] of tokensByTarget) {
    for (const token of tokens) {
      payloads.set(`${target}:${token}`, { target, payload: parseSecretToken(target, token) })
    }
  }

  const configuredTargets = getCliConfigTargets(cliTool)
  const diskFiles = await readConfigFiles(configuredTargets)
  const effectiveContent = new Map<CliConfigTarget, string>()
  for (const file of diskFiles) {
    if (file.content !== null) effectiveContent.set(file.target, file.content)
  }
  for (const file of files) {
    if ('delete' in file) effectiveContent.delete(file.target)
    else if (typeof file.content === 'string') effectiveContent.set(file.target, file.content)
  }
  const effectiveOrigins = new Set<string>()
  for (const content of effectiveContent.values()) {
    for (const origin of collectOriginsFromText(content)) effectiveOrigins.add(origin)
  }

  for (const { payload } of payloads.values()) {
    const allowedOrigins = new Set(payload.origins)
    for (const origin of effectiveOrigins) {
      if (!allowedOrigins.has(origin)) {
        throw new Error('The CLI config credential reference is not valid for this destination')
      }
    }
  }

  return files.map((file) => {
    const content = 'content' in file ? file.content : undefined
    if (typeof content !== 'string') return file
    const tokens = tokensByTarget.get(file.target)
    if (!tokens?.size) return file
    let hydrated = content
    for (const token of tokens) {
      const entry = payloads.get(`${file.target}:${token}`)
      if (!entry) continue
      hydrated = hydrated.split(token).join(entry.payload.secret)
    }
    return { target: file.target, content: hydrated }
  })
}

export function isCliConfigSecretTarget(target: CliConfigTarget): boolean {
  return target in CLI_CONFIG_FILE_SPECS
}
