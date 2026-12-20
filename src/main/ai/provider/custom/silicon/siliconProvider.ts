import { OpenAICompatibleChatLanguageModel, OpenAICompatibleEmbeddingModel } from '@ai-sdk/openai-compatible'
import type { EmbeddingModelV3, ImageModelV3, LanguageModelV3, ProviderV3 } from '@ai-sdk/provider'
import type { FetchFunction } from '@ai-sdk/provider-utils'
import { loadApiKey, withoutTrailingSlash } from '@ai-sdk/provider-utils'

import { formatApiHost } from '@shared/utils/api'

import { SiliconImageModel } from './SiliconImageModel'

export const SILICON_PROVIDER_NAME = 'silicon' as const
/** International default base; `/v1` is added by the shared host formatter when no override is supplied. */
export const SILICON_DEFAULT_BASE_URL = 'https://api.siliconflow.com' as const

export interface SiliconProviderSettings {
  apiKey?: string
  baseURL?: string
  headers?: Record<string, string>
  fetch?: FetchFunction
  includeUsage?: boolean
}

export interface SiliconProvider extends ProviderV3 {
  (modelId: string): LanguageModelV3
  languageModel(modelId: string): LanguageModelV3
  chatModel(modelId: string): LanguageModelV3
  embeddingModel(modelId: string): EmbeddingModelV3
  textEmbeddingModel(modelId: string): EmbeddingModelV3
  imageModel(modelId: string): ImageModelV3
}

export function createSiliconProvider(settings: SiliconProviderSettings = {}): SiliconProvider {
  // The provider config layer already formats configured endpoints (including
  // custom overrides and `#` version opt-outs), so only the bare default roots
  // are formatted here. That also keeps direct extension callers on the exact
  // `https://api.siliconflow.com` default without duplicating `/v1`.
  const configuredBaseURL = settings.baseURL ?? SILICON_DEFAULT_BASE_URL
  const normalizedBaseURL = withoutTrailingSlash(configuredBaseURL)
  const baseURL =
    normalizedBaseURL === SILICON_DEFAULT_BASE_URL || normalizedBaseURL === 'https://api.siliconflow.cn'
      ? formatApiHost(normalizedBaseURL)
      : configuredBaseURL
  const { fetch: customFetch } = settings
  const url = ({ path }: { path: string; modelId: string }) => `${withoutTrailingSlash(baseURL)}${path}`
  const headers = () => ({
    Authorization: `Bearer ${loadApiKey({
      apiKey: settings.apiKey,
      environmentVariableName: 'SILICONFLOW_API_KEY',
      description: 'SiliconFlow'
    })}`,
    ...settings.headers
  })

  const createChatModel = (modelId: string) =>
    new OpenAICompatibleChatLanguageModel(modelId, {
      provider: `${SILICON_PROVIDER_NAME}.chat`,
      url,
      headers,
      fetch: customFetch,
      includeUsage: settings.includeUsage
    })

  const createEmbeddingModel = (modelId: string) =>
    new OpenAICompatibleEmbeddingModel(modelId, {
      provider: `${SILICON_PROVIDER_NAME}.embedding`,
      url,
      headers,
      fetch: customFetch
    })

  const provider = (modelId: string) => createChatModel(modelId)
  provider.specificationVersion = 'v3' as const
  provider.languageModel = createChatModel
  provider.chatModel = createChatModel
  provider.embeddingModel = createEmbeddingModel
  provider.textEmbeddingModel = createEmbeddingModel
  provider.imageModel = (modelId: string) =>
    new SiliconImageModel(modelId, {
      provider: `${SILICON_PROVIDER_NAME}.image`,
      url,
      headers,
      fetch: customFetch
    })

  return provider
}
