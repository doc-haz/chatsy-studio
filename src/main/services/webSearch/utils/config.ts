import { providerService } from '@main/data/services/ProviderService'
import {
  collectWebSearchEffectiveOrigins,
  resolveWebSearchApiKeys,
  resolveWebSearchBasicAuthPassword
} from '@main/services/credentials/webSearchCredentialRefs'
import type {
  PreferenceDefaultScopeType,
  PreferenceKeyType,
  WebSearchCapability,
  WebSearchProvider,
  WebSearchProviderOverrides
} from '@shared/data/preference/preferenceTypes'
import {
  PRESETS_WEB_SEARCH_PROVIDERS,
  WEB_SEARCH_PROVIDER_PRESET_MAP,
  type WebSearchProviderPreset
} from '@shared/data/presets/webSearchProviders'
import type { WebSearchExecutionConfig, WebSearchResolvedConfig } from '@shared/data/types/webSearch'
import { normalizeWebSearchCutoffLimit } from '@shared/data/types/webSearch'

import { WebSearchConfigError } from '../WebSearchConfigError'

export interface WebSearchPreferenceReader {
  get<K extends PreferenceKeyType>(key: K): PreferenceDefaultScopeType[K] | Promise<PreferenceDefaultScopeType[K]>
}

// searchImages has no persisted default provider: there is no chat dispatch consumer for it
// yet, so callers must always pass an explicit provider id for that capability.
const DEFAULT_PROVIDER_KEY_BY_CAPABILITY = {
  searchKeywords: 'chat.web_search.default_search_keywords_provider',
  fetchUrls: 'chat.web_search.default_fetch_urls_provider'
} as const satisfies Partial<Record<WebSearchCapability, PreferenceKeyType>>

function trimString(value: string): string {
  return value.trim()
}

function trimStringList(values: readonly string[]): string[] {
  return values.map(trimString).filter(Boolean)
}

export async function getProviderOverrides(
  preferences: WebSearchPreferenceReader
): Promise<WebSearchProviderOverrides> {
  const providerOverrides = await preferences.get('chat.web_search.provider_overrides')
  return providerOverrides || {}
}

function getWebSearchProviderPresetById(providerId: WebSearchProvider['id']): WebSearchProviderPreset {
  if (!Object.hasOwn(WEB_SEARCH_PROVIDER_PRESET_MAP, providerId)) {
    throw new WebSearchConfigError('provider_unknown', `Unknown web search provider: ${providerId}`)
  }

  return {
    id: providerId,
    ...WEB_SEARCH_PROVIDER_PRESET_MAP[providerId]
  }
}

interface ResolvedWebSearchCredentials {
  readonly apiKeys: string[]
  readonly basicAuthPassword: string
}

function resolveWebSearchCredentials(
  providerId: WebSearchProvider['id'],
  override?: WebSearchProviderOverrides[WebSearchProvider['id']]
): ResolvedWebSearchCredentials {
  const requiredOrigins = collectWebSearchEffectiveOrigins(providerId, override)
  return {
    apiKeys: resolveWebSearchApiKeys(providerId, override?.apiKeys, requiredOrigins),
    basicAuthPassword: resolveWebSearchBasicAuthPassword(providerId, override?.basicAuthPassword, requiredOrigins)
  }
}

function mergeWebSearchProviderPreset(
  preset: WebSearchProviderPreset,
  override: WebSearchProviderOverrides[WebSearchProvider['id']] | undefined,
  credentials: ResolvedWebSearchCredentials
): WebSearchProvider {
  return {
    id: preset.id,
    name: preset.name,
    type: preset.type,
    apiKeys: credentials.apiKeys,
    capabilities: preset.capabilities.map((capability) => {
      const apiHostOverride = override?.capabilities?.[capability.feature]?.apiHost

      if (capability.apiHost === undefined || apiHostOverride === undefined) {
        return capability
      }

      return {
        ...capability,
        apiHost: trimString(apiHostOverride)
      }
    }),
    engines: override?.engines ? trimStringList(override.engines) : [],
    basicAuthUsername: trimString(override?.basicAuthUsername ?? ''),
    basicAuthPassword: trimString(credentials.basicAuthPassword)
  }
}

/**
 * `exa-mcp` and `exa` are both backed by the Exa API but expose separate provider
 * presets. The user configures the key once under "Exa"; when `exa-mcp` has no
 * keys of its own, share the `exa` provider's keys so MCP searches authenticate too.
 */
function inheritExaMcpApiKeys(provider: WebSearchProvider, exaKeys: readonly string[]): WebSearchProvider {
  if (provider.id !== 'exa-mcp' || provider.apiKeys.length > 0 || exaKeys.length === 0) {
    return provider
  }

  return { ...provider, apiKeys: [...exaKeys] }
}

/**
 * Zhipu web search authenticates with the same key as the Zhipu model provider, so its
 * settings section deliberately has no key input and points users at model provider
 * settings instead. Read that key at search time rather than mirroring it into a second
 * store, so rotating or disabling it there takes effect here too.
 */
function inheritZhipuModelProviderApiKeys(
  provider: WebSearchProvider,
  override?: WebSearchProviderOverrides[WebSearchProvider['id']]
): WebSearchProvider {
  if (provider.id !== 'zhipu') {
    return provider
  }

  // The model-provider key is only authorized for Zhipu's official host(s).
  const authorizedOrigins = new Set(collectWebSearchEffectiveOrigins('zhipu'))
  if (collectWebSearchEffectiveOrigins('zhipu', override).some((origin) => !authorizedOrigins.has(origin))) {
    return { ...provider, apiKeys: [] }
  }

  let modelProviderKeys: string[] = []
  try {
    modelProviderKeys = trimStringList(providerService.getApiKeys('zhipu', { enabled: true }).map((entry) => entry.key))
  } catch {
    // No Zhipu model provider row: the user simply has not configured Zhipu at all.
    return { ...provider, apiKeys: [] }
  }

  return { ...provider, apiKeys: modelProviderKeys }
}

function resolveInheritedExaMcpApiKeys(providerOverrides: WebSearchProviderOverrides): string[] {
  const combinedOrigins = [
    ...collectWebSearchEffectiveOrigins('exa', providerOverrides.exa),
    ...collectWebSearchEffectiveOrigins('exa-mcp', providerOverrides['exa-mcp'])
  ]
  return resolveWebSearchApiKeys('exa', providerOverrides.exa?.apiKeys, combinedOrigins)
}

export function resolveProviders(providerOverrides: WebSearchProviderOverrides): WebSearchProvider[] {
  const credentialsByProvider = new Map<WebSearchProvider['id'], ResolvedWebSearchCredentials>()
  for (const preset of PRESETS_WEB_SEARCH_PROVIDERS) {
    credentialsByProvider.set(preset.id, resolveWebSearchCredentials(preset.id, providerOverrides[preset.id]))
  }
  const exaKeys = resolveInheritedExaMcpApiKeys(providerOverrides)
  return PRESETS_WEB_SEARCH_PROVIDERS.map((preset) => {
    const provider = mergeWebSearchProviderPreset(
      preset,
      providerOverrides[preset.id],
      credentialsByProvider.get(preset.id) ?? { apiKeys: [], basicAuthPassword: '' }
    )
    return inheritZhipuModelProviderApiKeys(inheritExaMcpApiKeys(provider, exaKeys), providerOverrides[preset.id])
  })
}

export async function getRuntimeConfig(preferences: WebSearchPreferenceReader): Promise<WebSearchExecutionConfig> {
  const [maxResults, excludeDomains, method, cutoffLimit] = await Promise.all([
    preferences.get('chat.web_search.max_results'),
    preferences.get('chat.web_search.exclude_domains'),
    preferences.get('chat.web_search.compression.method'),
    preferences.get('chat.web_search.compression.cutoff_limit')
  ])

  return {
    maxResults: Math.max(1, maxResults),
    excludeDomains,
    compression: {
      method,
      cutoffLimit: normalizeWebSearchCutoffLimit(cutoffLimit)
    }
  }
}

export async function getResolvedConfig(preferences: WebSearchPreferenceReader): Promise<WebSearchResolvedConfig> {
  const [providerOverrides, runtime] = await Promise.all([
    getProviderOverrides(preferences),
    getRuntimeConfig(preferences)
  ])

  return {
    providers: resolveProviders(providerOverrides),
    runtime,
    providerOverrides
  }
}

export async function getProviderById<TProviderId extends WebSearchProvider['id']>(
  providerId: TProviderId,
  preferences: WebSearchPreferenceReader
): Promise<WebSearchProvider & { id: TProviderId }> {
  const providerOverrides = await getProviderOverrides(preferences)
  const override = providerOverrides[providerId]
  const preset = getWebSearchProviderPresetById(providerId)
  const exaKeys = resolveInheritedExaMcpApiKeys(providerOverrides)

  const provider = mergeWebSearchProviderPreset(preset, override, resolveWebSearchCredentials(providerId, override))

  return inheritZhipuModelProviderApiKeys(inheritExaMcpApiKeys(provider, exaKeys), override) as WebSearchProvider & {
    id: TProviderId
  }
}

export async function getProviderForCapability(
  requestedProviderId: WebSearchProvider['id'] | undefined,
  capability: WebSearchCapability,
  preferences: WebSearchPreferenceReader
): Promise<WebSearchProvider> {
  const defaultProviderKey = capability === 'searchImages' ? undefined : DEFAULT_PROVIDER_KEY_BY_CAPABILITY[capability]
  const providerId = requestedProviderId ?? (defaultProviderKey ? await preferences.get(defaultProviderKey) : undefined)

  if (!providerId) {
    throw new WebSearchConfigError(
      'provider_not_configured',
      `Default web search provider is not configured for capability ${capability}`
    )
  }

  const provider = await getProviderById(providerId, preferences)

  if (!provider.capabilities.some((providerCapability) => providerCapability.feature === capability)) {
    throw new WebSearchConfigError(
      'capability_unsupported',
      `Web search provider ${providerId} does not support capability ${capability}`
    )
  }

  return provider
}

/**
 * Permanent configuration failures are typed at their owning boundary so callers never infer
 * retryability from error-message text.
 */
export function isPermanentWebSearchConfigError(error: unknown): error is WebSearchConfigError {
  return error instanceof WebSearchConfigError
}
