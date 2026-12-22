import { getAdapter } from '@shared/cliConfig'
import type { CliConfigConnection } from '@shared/cliConfig'
import { CLI_CONFIG_REDACTED_API_KEY, normalizeUrl } from '@shared/cliConfig'
import type { ApiKeyEntry, Provider } from '@shared/data/types/provider'
import { maskApiKey } from '@shared/utils/api'

function providerBaseUrls(provider: Provider, cliTool: string): string[] {
  const adapter = getAdapter(cliTool)
  if (adapter) return adapter.providerBaseUrls(provider)
  const baseUrls: string[] = []
  for (const config of Object.values(provider.endpointConfigs ?? {})) {
    const baseUrl = normalizeUrl(config?.baseUrl)
    if (baseUrl) baseUrls.push(baseUrl)
  }
  return baseUrls
}

export function cliConfigConnectionMatchesProvider(
  cliTool: string,
  connection: CliConfigConnection | null,
  provider: Provider,
  apiKeys: ApiKeyEntry[] | undefined,
  expectedModel?: string
): boolean {
  if (!connection) return true
  const baseUrl = normalizeUrl(connection.baseUrl)
  if (!baseUrl) return false

  if (!providerBaseUrls(provider, cliTool).includes(baseUrl)) {
    return false
  }

  if (expectedModel && connection.model !== expectedModel) {
    return false
  }

  if (!connection.apiKey) {
    return true
  }

  if (!apiKeys?.length) {
    return true
  }

  const validKeys = new Set<string>()
  for (const entry of apiKeys) {
    if (entry.isEnabled) validKeys.add(maskApiKey(entry.key))
  }
  if (validKeys.size === 0) return true
  if (connection.apiKey === CLI_CONFIG_REDACTED_API_KEY) return true
  return validKeys.has(maskApiKey(connection.apiKey))
}
