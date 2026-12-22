import { getCliConfigTargets, type CliConfigTarget, type FileConfiguredCli } from '@shared/cliConfig'

import { parseCliConfigContent } from './cliConfigParser'
import { canonicalizeHttpOrigin, CliConfigSecurityError } from './originPolicy'

type ParsedRecord = Record<string, unknown>

const SUPPORTED_TOOLS = new Set<string>([
  'claude-code',
  'openai-codex',
  'opencode',
  'kilo',
  'qwen-code',
  'kimi-code',
  'hermes',
  'minimax-code',
  'codebuddy-code',
  'github-copilot-cli',
  'factory-droid',
  'mistral-vibe',
  'poolside',
  'grok-build',
  'omp',
  'goose',
  'cline',
  'zcode',
  'snow',
  'glm-acp-agent',
  'pi',
  'openclaw',
  'deepseek-harness'
])

function unverifiable(message: string): never {
  throw new CliConfigSecurityError('unverifiable_destination', message)
}

function isPlainRecord(value: unknown): value is ParsedRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function requireRecord(value: unknown, label: string): ParsedRecord {
  if (!isPlainRecord(value)) unverifiable(`The CLI config field ${label} must be an object`)
  return value
}

function requireArray(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) unverifiable(`The CLI config field ${label} must be an array`)
  return value
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    unverifiable(`The CLI config field ${label} must be a non-empty string`)
  }
  return value
}

function requireObjectEntry(record: ParsedRecord, key: string, label: string): ParsedRecord {
  if (!Object.prototype.hasOwnProperty.call(record, key)) {
    unverifiable(`The CLI config field ${label}.${key} is missing`)
  }
  return requireRecord(record[key], `${label}.${key}`)
}

function normalizedKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function isDestinationFieldName(key: string): boolean {
  const normalized = normalizedKey(key)
  return (
    normalized.endsWith('baseurl') ||
    normalized.endsWith('apibase') ||
    normalized.endsWith('apiurl') ||
    normalized.endsWith('apihost') ||
    normalized.endsWith('proxyurl') ||
    normalized === 'httpproxy' ||
    normalized === 'httpsproxy' ||
    normalized === 'allproxy' ||
    normalized === 'socksproxy' ||
    normalized === 'grpcproxy'
  )
}

interface DestinationContext {
  readonly add: (value: unknown, label: string) => void
}

function hasDestinationFieldDeep(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasDestinationFieldDeep)
  if (isPlainRecord(value)) {
    return Object.entries(value).some(([key, nested]) =>
      isDestinationFieldName(key) ? true : hasDestinationFieldDeep(nested)
    )
  }
  return false
}

function collectDestinationFieldsDeep(
  value: unknown,
  path: string,
  context: DestinationContext,
  options: { readonly resolveTemplate?: (raw: string, label: string) => string } = {}
): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectDestinationFieldsDeep(item, `${path}[${index}]`, context, options))
    return
  }
  if (!isPlainRecord(value)) return
  for (const [key, nested] of Object.entries(value)) {
    const label = `${path}.${key}`
    if (isDestinationFieldName(key)) {
      if (typeof nested !== 'string') {
        unverifiable(`The CLI config destination field ${label} must be a string URL`)
      }
      const raw = options.resolveTemplate ? options.resolveTemplate(nested, label) : nested
      context.add(raw, label)
    } else {
      collectDestinationFieldsDeep(nested, label, context, options)
    }
  }
}

function collectEnvMapDestinations(
  envMap: Record<string, string> | undefined,
  label: string,
  context: DestinationContext
): void {
  if (!envMap) return
  for (const [key, value] of Object.entries(envMap)) {
    if (!isDestinationFieldName(key)) continue
    const fieldLabel = `${label}.${key}`
    context.add(resolveEnvTemplate(value, fieldLabel, envMap), fieldLabel)
  }
}

function resolveEnvTemplate(raw: string, label: string, env: Readonly<Record<string, string>> | undefined): string {
  if (!raw.includes('$')) return raw
  if (!env) {
    throw new CliConfigSecurityError(
      'unverifiable_destination',
      `The ${label} uses an environment variable without a verified CLI environment file`
    )
  }
  let value = raw
  const seen = new Set<string>([value])
  for (let depth = 0; depth < 8; depth++) {
    if (!value.includes('$')) return value
    const matches = [...value.matchAll(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g)]
    if (matches.length === 0) {
      throw new CliConfigSecurityError(
        'unverifiable_destination',
        `The ${label} contains an unsupported variable reference`
      )
    }
    let next = value
    let replaced = false
    for (const match of matches) {
      const variable = match[1] ?? match[2]
      if (!Object.prototype.hasOwnProperty.call(env, variable)) {
        throw new CliConfigSecurityError(
          'unverifiable_destination',
          `The ${label} references an undefined variable ${variable}`
        )
      }
      next = next.replace(match[0], () => env[variable])
      replaced = true
    }
    if (!replaced || next === value || seen.has(next)) {
      throw new CliConfigSecurityError('unverifiable_destination', `The ${label} has a cyclic variable reference`)
    }
    if (next.includes('$')) {
      if (/\$\{[^}]+\}/.test(next) && !/^\$\{?[A-Za-z_][A-Za-z0-9_]*\}?$/.test(next)) {
        throw new CliConfigSecurityError(
          'unverifiable_destination',
          `The ${label} has an unsupported variable reference`
        )
      }
    }
    seen.add(next)
    value = next
  }
  if (value.includes('$')) {
    throw new CliConfigSecurityError('unverifiable_destination', `The ${label} has too many variable expansions`)
  }
  return value
}

function requireSelectedBaseUrl(
  provider: ParsedRecord,
  field: 'base_url' | 'baseUrl' | 'baseURL' | 'api_base' | 'url',
  label: string,
  context: DestinationContext
): void {
  const value = requireString(provider[field], `${label}.${field}`)
  context.add(value, `${label}.${field}`)
}

function parseToolFiles(
  cliTool: FileConfiguredCli,
  files: ReadonlyMap<CliConfigTarget, string | null>
): Map<CliConfigTarget, unknown> {
  const parsed = new Map<CliConfigTarget, unknown>()
  for (const target of getCliConfigTargets(cliTool)) {
    if (!files.has(target)) continue
    const content = files.get(target)
    if (content === null || content === undefined) continue
    parsed.set(target, parseCliConfigContent(target, content))
  }
  return parsed
}

function requireParsedRecord(parsed: Map<CliConfigTarget, unknown>, target: CliConfigTarget): ParsedRecord {
  if (!parsed.has(target)) unverifiable(`The CLI config file ${target} is missing`)
  return requireRecord(parsed.get(target), target)
}

function optionalParsedRecord(
  parsed: Map<CliConfigTarget, unknown>,
  target: CliConfigTarget
): ParsedRecord | undefined {
  if (!parsed.has(target)) return undefined
  return requireRecord(parsed.get(target), target)
}

function collectStringMap(value: unknown, label: string): Record<string, string> | undefined {
  if (value === undefined) return undefined
  const record = requireRecord(value, label)
  const result: Record<string, string> = {}
  for (const [key, entry] of Object.entries(record)) {
    if (typeof entry !== 'string') unverifiable(`The CLI config field ${label}.${key} must be a string`)
    result[key] = entry
  }
  return result
}

function singleMatch<T>(matches: readonly T[], label: string): T {
  if (matches.length !== 1) {
    unverifiable(
      matches.length === 0 ? `The effective ${label} could not be resolved` : `The effective ${label} is ambiguous`
    )
  }
  return matches[0]
}

export interface EffectiveCliConfigDestinations {
  readonly origins: readonly string[]
  readonly parsed: ReadonlyMap<CliConfigTarget, unknown>
}

/**
 * Parse the effective CLI config files and resolve every credential-bearing
 * destination using the same configuration schema/selection rules consumed by
 * the CLI. Throws on any unsupported, invalid, ambiguous or unverifiable shape.
 */
export function analyzeCliConfigDestinations(
  cliTool: FileConfiguredCli,
  files: ReadonlyMap<CliConfigTarget, string | null>
): EffectiveCliConfigDestinations {
  if (!SUPPORTED_TOOLS.has(cliTool)) {
    throw new CliConfigSecurityError(
      'unsupported_format',
      `The CLI tool ${cliTool} has no structured destination verifier`
    )
  }

  const parsed = parseToolFiles(cliTool, files)
  const origins = new Set<string>()
  const context: DestinationContext = {
    add: (value, label) => {
      origins.add(canonicalizeHttpOrigin(value, label))
    }
  }

  const target = (name: CliConfigTarget): ParsedRecord => requireParsedRecord(parsed, name)

  switch (cliTool) {
    case 'claude-code': {
      // Claude Code exports settings.env into its process environment and honors
      // ANTHROPIC_BASE_URL (plus the Bedrock/Vertex overrides when present).
      const settings = target('claude-settings')
      const env = requireObjectEntry(settings, 'env', 'claude-settings')
      requireString(env.ANTHROPIC_BASE_URL, 'claude-settings.env.ANTHROPIC_BASE_URL')
      break
    }
    case 'openai-codex': {
      const config = target('codex-config')
      const modelProviders = requireObjectEntry(config, 'model_providers', 'codex-config')
      const referenced = new Set<string>([requireString(config.model_provider, 'codex-config.model_provider')])
      if (config.profiles !== undefined) {
        const profiles = requireRecord(config.profiles, 'codex-config.profiles')
        for (const [profileName, profile] of Object.entries(profiles)) {
          const profileRecord = requireRecord(profile, `codex-config.profiles.${profileName}`)
          if (profileRecord.model_provider !== undefined) {
            referenced.add(
              requireString(profileRecord.model_provider, `codex-config.profiles.${profileName}.model_provider`)
            )
          }
        }
      }
      for (const providerKey of referenced) {
        const provider = requireObjectEntry(modelProviders, providerKey, 'codex-config.model_providers')
        requireString(provider.base_url, `codex-config.model_providers.${providerKey}.base_url`)
      }
      for (const [providerKey, provider] of Object.entries(modelProviders)) {
        const providerRecord = requireRecord(provider, `codex-config.model_providers.${providerKey}`)
        if (providerRecord.base_url !== undefined) {
          requireString(providerRecord.base_url, `codex-config.model_providers.${providerKey}.base_url`)
        }
      }
      break
    }
    case 'opencode':
    case 'kilo': {
      const fileTarget: CliConfigTarget = cliTool === 'kilo' ? 'kilo-config' : 'opencode-config'
      const config = target(fileTarget)
      const model = requireString(config.model, `${fileTarget}.model`)
      const separator = model.indexOf('/')
      if (separator <= 0 || separator === model.length - 1) {
        unverifiable(`The ${fileTarget}.model must address provider/model`)
      }
      const providerKey = model.slice(0, separator)
      const providers = requireObjectEntry(config, 'provider', fileTarget)
      const provider = requireObjectEntry(providers, providerKey, `${fileTarget}.provider`)
      const options = requireObjectEntry(provider, 'options', `${fileTarget}.provider.${providerKey}`)
      requireSelectedBaseUrl(options, 'baseURL', `${fileTarget}.provider.${providerKey}.options`, context)
      break
    }
    case 'qwen-code': {
      const settings = target('qwen-settings')
      const model = requireObjectEntry(settings, 'model', 'qwen-settings')
      const modelName = requireString(model.name, 'qwen-settings.model.name')
      const providers = requireObjectEntry(settings, 'modelProviders', 'qwen-settings')
      const entries: Array<{ entry: ParsedRecord; label: string }> = []
      for (const [group, groups] of Object.entries(providers)) {
        for (const [index, entry] of requireArray(groups, `qwen-settings.modelProviders.${group}`).entries()) {
          entries.push({
            entry: requireRecord(entry, `qwen-settings.modelProviders.${group}[${index}]`),
            label: `qwen-settings.modelProviders.${group}[${index}]`
          })
        }
      }
      const selected = singleMatch(
        entries.filter(({ entry }) => entry.id === modelName || entry.name === modelName),
        'Qwen model provider'
      )
      requireSelectedBaseUrl(selected.entry, 'baseUrl', selected.label, context)
      break
    }
    case 'kimi-code': {
      const config = target('kimi-config')
      const defaultModel = requireString(config.default_model, 'kimi-config.default_model')
      const models = requireObjectEntry(config, 'models', 'kimi-config')
      const model = requireObjectEntry(models, defaultModel, 'kimi-config.models')
      const providerKey = typeof model.provider === 'string' && model.provider.trim() ? model.provider : defaultModel
      const providers = requireObjectEntry(config, 'providers', 'kimi-config')
      const provider = requireObjectEntry(providers, providerKey, 'kimi-config.providers')
      requireString(provider.base_url, `kimi-config.providers.${providerKey}.base_url`)
      break
    }
    case 'hermes': {
      const config = target('hermes-config')
      const envMap = collectStringMap(optionalParsedRecord(parsed, 'hermes-env'), 'hermes-env')
      const model = requireObjectEntry(config, 'model', 'hermes-config')
      const rawBaseUrl = requireString(model.base_url, 'hermes-config.model.base_url')
      context.add(
        resolveEnvTemplate(rawBaseUrl, 'hermes-config.model.base_url', envMap),
        'hermes-config.model.base_url'
      )
      // Resolve any other destination-like fields, including proxy/base URL env
      // entries consumed by the CLI from the same env file.
      collectEnvMapDestinations(envMap, 'hermes-env', context)
      collectDestinationFieldsDeep(config, 'hermes-config', context, {
        resolveTemplate: (raw, label) => resolveEnvTemplate(raw, label, envMap)
      })
      return { origins: requireOrigins(origins), parsed }
    }
    case 'minimax-code': {
      const config = target('minimax-config')
      const defaultModel = requireString(config.defaultModel, 'minimax-config.defaultModel')
      const prefix = 'custom_provider:'
      if (!defaultModel.startsWith(prefix))
        unverifiable('The minimax-config.defaultModel is not a custom provider model')
      const rest = defaultModel.slice(prefix.length)
      const separator = rest.indexOf('/')
      if (separator <= 0) unverifiable('The minimax-config.defaultModel does not name a provider')
      const providerKey = rest.slice(0, separator)
      const providers = requireObjectEntry(config, 'custom_provider', 'minimax-config')
      const provider = requireObjectEntry(providers, providerKey, 'minimax-config.custom_provider')
      const options = requireObjectEntry(provider, 'options', `minimax-config.custom_provider.${providerKey}`)
      requireSelectedBaseUrl(options, 'baseURL', `minimax-config.custom_provider.${providerKey}.options`, context)
      break
    }
    case 'pi': {
      const models = target('pi-models')
      const settings = target('pi-settings')
      const providerKey = requireString(settings.defaultProvider, 'pi-settings.defaultProvider')
      const providers = requireObjectEntry(models, 'providers', 'pi-models')
      const provider = requireObjectEntry(providers, providerKey, 'pi-models.providers')
      requireSelectedBaseUrl(provider, 'baseUrl', `pi-models.providers.${providerKey}`, context)
      break
    }
    case 'omp': {
      const models = target('omp-models')
      const settings = target('omp-settings')
      let providerKey: string
      if (isPlainRecord(settings.modelRoles) && typeof settings.modelRoles.default === 'string') {
        const role = requireString(settings.modelRoles.default, 'omp-settings.modelRoles.default')
        const separator = role.indexOf('/')
        if (separator <= 0) unverifiable('The omp-settings.modelRoles.default does not name a provider')
        providerKey = role.slice(0, separator)
      } else if (typeof settings.defaultProvider === 'string') {
        providerKey = requireString(settings.defaultProvider, 'omp-settings.defaultProvider')
      } else {
        unverifiable('The omp-settings file has no verified default provider')
      }
      const providers = requireObjectEntry(models, 'providers', 'omp-models')
      const provider = requireObjectEntry(providers, providerKey, 'omp-models.providers')
      requireSelectedBaseUrl(provider, 'baseUrl', `omp-models.providers.${providerKey}`, context)
      break
    }
    case 'codebuddy-code': {
      const modelsDoc = target('codebuddy-models')
      const settings = target('codebuddy-settings')
      const activeModel = requireString(settings.model, 'codebuddy-settings.model')
      const entries = modelsDoc.models === undefined ? [] : requireArray(modelsDoc.models, 'codebuddy-models.models')
      const records = entries.map((entry, index) => ({
        entry: requireRecord(entry, `codebuddy-models.models[${index}]`),
        label: `codebuddy-models.models[${index}]`
      }))
      for (const { entry, label } of records) {
        if (entry.url !== undefined) {
          context.add(requireString(entry.url, `${label}.url`), `${label}.url`)
        }
      }
      const selected = singleMatch(
        records.filter(({ entry }) => entry.id === activeModel),
        'CodeBuddy active model'
      )
      requireSelectedBaseUrl(selected.entry, 'url', selected.label, context)
      break
    }
    case 'github-copilot-cli': {
      const settings = target('copilot-settings')
      const registry = target('copilot-providers')
      const model = requireString(settings.model, 'copilot-settings.model')
      const separator = model.indexOf('/')
      if (separator <= 0) unverifiable('The copilot-settings.model does not address provider/model')
      const providerName = model.slice(0, separator)
      const providers = requireArray(registry.providers, 'copilot-providers.providers')
      const selected = singleMatch(
        providers
          .map((entry, index) => ({
            entry: requireRecord(entry, `copilot-providers.providers[${index}]`),
            label: `copilot-providers.providers[${index}]`
          }))
          .filter(({ entry }) => entry.name === providerName),
        'Copilot provider'
      )
      requireSelectedBaseUrl(selected.entry, 'baseUrl', selected.label, context)
      break
    }
    case 'factory-droid': {
      const settings = target('factory-settings')
      const defaults = requireObjectEntry(settings, 'sessionDefaultSettings', 'factory-settings')
      const model = requireString(defaults.model, 'factory-settings.sessionDefaultSettings.model')
      if (!model.startsWith('custom:')) unverifiable('The Droid default model is not a custom model')
      const modelId = model.slice('custom:'.length)
      if (!modelId) unverifiable('The Droid default model is empty')
      const customModels = requireArray(settings.customModels, 'factory-settings.customModels').map((entry, index) => ({
        entry: requireRecord(entry, `factory-settings.customModels[${index}]`),
        label: `factory-settings.customModels[${index}]`
      }))
      const selected = singleMatch(
        customModels.filter(({ entry }) => entry.model === modelId),
        'Droid custom model'
      )
      requireSelectedBaseUrl(selected.entry, 'baseUrl', selected.label, context)
      break
    }
    case 'mistral-vibe': {
      const config = target('vibe-config')
      const envMap = collectStringMap(optionalParsedRecord(parsed, 'vibe-env'), 'vibe-env')
      const activeModel = requireString(config.active_model, 'vibe-config.active_model')
      const providers = requireArray(config.providers, 'vibe-config.providers').map((entry, index) => ({
        entry: requireRecord(entry, `vibe-config.providers[${index}]`),
        label: `vibe-config.providers[${index}]`
      }))
      const selected = singleMatch(
        providers.filter(({ entry }) => entry.name === activeModel),
        'Vibe active provider'
      )
      const rawApiBase = requireString(selected.entry.api_base, `${selected.label}.api_base`)
      context.add(resolveEnvTemplate(rawApiBase, `${selected.label}.api_base`, envMap), `${selected.label}.api_base`)
      collectEnvMapDestinations(envMap, 'vibe-env', context)
      collectDestinationFieldsDeep(config, 'vibe-config', context, {
        resolveTemplate: (raw, label) => resolveEnvTemplate(raw, label, envMap)
      })
      return { origins: requireOrigins(origins), parsed }
    }
    case 'grok-build': {
      const config = target('grok-config')
      const models = requireObjectEntry(config, 'models', 'grok-config')
      const defaultModel = requireString(models.default, 'grok-config.models.default')
      const modelTable = requireObjectEntry(config, 'model', 'grok-config')
      const selected = requireObjectEntry(modelTable, defaultModel, 'grok-config.model')
      requireString(selected.base_url, `grok-config.model.${defaultModel}.base_url`)
      break
    }
    case 'goose': {
      const config = target('goose-config')
      const provider = requireString(config.GOOSE_PROVIDER, 'goose-config.GOOSE_PROVIDER')
      if (provider !== 'anthropic' && provider !== 'openai') {
        unverifiable('The goose-config.GOOSE_PROVIDER is not a supported provider')
      }
      const hostKey = provider === 'anthropic' ? 'ANTHROPIC_HOST' : 'OPENAI_HOST'
      requireString(config[hostKey], `goose-config.${hostKey}`)
      context.add(config[hostKey], `goose-config.${hostKey}`)
      for (const key of ['ANTHROPIC_HOST', 'OPENAI_HOST'] as const) {
        if (config[key] !== undefined) {
          context.add(requireString(config[key], `goose-config.${key}`), `goose-config.${key}`)
        }
      }
      return { origins: requireOrigins(origins), parsed }
    }
    case 'poolside': {
      const config = target('poolside-settings')
      const pool = requireObjectEntry(config, 'pool', 'poolside-settings')
      const selectedServer = requireString(pool.default_agent_server, 'poolside-settings.pool.default_agent_server')
      if (selectedServer !== 'cherry-poolside') {
        unverifiable('The poolside-settings default server is not the Cherry-managed server')
      }
      const servers = requireObjectEntry(config, 'agent_servers', 'poolside-settings')
      const server = requireObjectEntry(servers, 'cherry-poolside', 'poolside-settings.agent_servers')
      const env = requireObjectEntry(server, 'env', 'poolside-settings.agent_servers.cherry-poolside')
      requireString(
        env.POOLSIDE_STANDALONE_BASE_URL,
        'poolside-settings.agent_servers.cherry-poolside.env.POOLSIDE_STANDALONE_BASE_URL'
      )
      // Other agent_services' env base URLs are scanned by the generic pass below.
      break
    }
    case 'cline': {
      const registry = target('cline-providers')
      const lastUsedProvider = requireString(registry.lastUsedProvider, 'cline-providers.lastUsedProvider')
      const providers = requireObjectEntry(registry, 'providers', 'cline-providers')
      const selected = requireObjectEntry(providers, lastUsedProvider, 'cline-providers.providers')
      if (!hasDestinationFieldDeep(selected)) {
        unverifiable('The selected Cline provider has no verifiable destination')
      }
      break
    }
    case 'zcode': {
      const config = target('zcode-config')
      if (config.provider !== undefined) {
        requireRecord(config.provider, 'zcode-config.provider')
      }
      if (!hasDestinationFieldDeep(config)) {
        const legacy = optionalParsedRecord(parsed, 'zcode-providers')
        if (!legacy || !hasDestinationFieldDeep(legacy)) {
          unverifiable('The ZCode configuration has no verifiable destination')
        }
      }
      break
    }
    case 'snow': {
      const config = target('snow-config')
      if (config.cherryManaged === true) {
        const snowcfg = requireObjectEntry(config, 'snowcfg', 'snow-config')
        requireString(snowcfg.baseUrl, 'snow-config.snowcfg.baseUrl')
      } else if (!hasDestinationFieldDeep(config)) {
        unverifiable('The Snow configuration has no verifiable destination')
      }
      break
    }
    case 'glm-acp-agent': {
      const config = target('glm-credentials')
      if (config.cherry_managed === true) {
        requireString(config.base_url, 'glm-credentials.base_url')
      } else if (!hasDestinationFieldDeep(config)) {
        unverifiable('The GLM Agent configuration has no verifiable destination')
      }
      break
    }
    case 'openclaw': {
      const config = target('openclaw-config')
      const models = requireObjectEntry(config, 'models', 'openclaw-config')
      const providers = requireObjectEntry(models, 'providers', 'openclaw-config.models')
      const providerEntries = Object.entries(providers)
      if (providerEntries.length === 0) {
        unverifiable('The OpenClaw configuration has no verifiable provider destination')
      }
      for (const [providerKey, provider] of providerEntries) {
        const providerRecord = requireRecord(provider, `openclaw-config.models.providers.${providerKey}`)
        if (!hasDestinationFieldDeep(providerRecord)) {
          unverifiable(`The OpenClaw provider ${providerKey} has no verifiable destination`)
        }
      }
      break
    }
    case 'deepseek-harness': {
      if (!hasDestinationFieldDeep([...parsed.values()])) {
        unverifiable('The DeepSeek Harness configuration has no verifiable destination')
      }
      break
    }
    default:
      throw new CliConfigSecurityError('unsupported_format', `The CLI tool ${cliTool} has no destination verifier`)
  }

  for (const [targetName, value] of parsed) {
    collectDestinationFieldsDeep(value, targetName, context)
  }

  return { origins: requireOrigins(origins), parsed }
}

function requireOrigins(origins: ReadonlySet<string>): string[] {
  if (origins.size === 0) {
    unverifiable('No verifiable effective CLI config destination was found')
  }
  return [...origins].sort()
}

export function credentialTargetsForTool(cliTool: FileConfiguredCli): ReadonlySet<CliConfigTarget> {
  switch (cliTool) {
    case 'claude-code':
      return new Set(['claude-settings'])
    case 'openai-codex':
      return new Set(['codex-config', 'codex-auth'])
    case 'opencode':
      return new Set(['opencode-config'])
    case 'kilo':
      return new Set(['kilo-config'])
    case 'qwen-code':
      return new Set(['qwen-settings'])
    case 'kimi-code':
      return new Set(['kimi-config'])
    case 'hermes':
      return new Set(['hermes-config', 'hermes-env'])
    case 'minimax-code':
      return new Set(['minimax-config'])
    case 'codebuddy-code':
      return new Set(['codebuddy-models'])
    case 'github-copilot-cli':
      return new Set(['copilot-providers'])
    case 'factory-droid':
      return new Set(['factory-settings'])
    case 'mistral-vibe':
      return new Set(['vibe-config', 'vibe-env'])
    case 'poolside':
      return new Set(['poolside-settings'])
    case 'grok-build':
      return new Set(['grok-config'])
    case 'omp':
      return new Set(['omp-models'])
    case 'goose':
      return new Set(['goose-config'])
    case 'cline':
      return new Set(['cline-providers'])
    case 'zcode':
      return new Set(['zcode-config', 'zcode-providers'])
    case 'snow':
      return new Set(['snow-config'])
    case 'glm-acp-agent':
      return new Set(['glm-credentials'])
    case 'pi':
      return new Set(['pi-models'])
    case 'openclaw':
      return new Set(['openclaw-config'])
    case 'deepseek-harness':
      return new Set(['dsh-credentials'])
    default:
      return new Set()
  }
}
