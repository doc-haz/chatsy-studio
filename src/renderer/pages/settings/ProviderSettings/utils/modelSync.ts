import { isEmpty } from 'es-toolkit/compat'

import { dataApiService } from '@data/DataApiService'
import { loggerService } from '@logger'
import { ipcApi } from '@renderer/ipc'
import type { CreateModelDto } from '@shared/data/api/schemas/models'
import type { ConcreteApiPaths } from '@shared/data/api/types'
import {
  type EndpointType as RuntimeEndpointType,
  type ListedModels,
  MODEL_CAPABILITY,
  type Model,
  type ModelCapability,
  parseUniqueModelId
} from '@shared/data/types/model'
import type { Provider } from '@shared/data/types/provider'
import { orderModelCapabilities } from '@shared/utils/model'
import { isNewApiProvider } from '@shared/utils/provider'

const logger = loggerService.withContext('ProviderModelSync')

export type ModelSyncErrorCode = 'NO_ENABLED_API_KEY'

export class ModelSyncError extends Error {
  constructor(
    message: string,
    public readonly code: ModelSyncErrorCode,
    public readonly meta?: Record<string, unknown>
  ) {
    super(message)
    this.name = 'ModelSyncError'
  }
}

type ProviderResolveModelsPath = Extract<ConcreteApiPaths, `/providers/${string}/models:resolve`>
type ModelSyncProviderEndpointSource = Pick<Provider, 'id' | 'presetProviderId' | 'defaultChatEndpoint'>

export function resolveCreateModelEndpointTypes(
  provider: ModelSyncProviderEndpointSource | null | undefined,
  model: Pick<Model, 'endpointTypes'>
): RuntimeEndpointType[] | undefined {
  if (model.endpointTypes?.length) {
    return [...model.endpointTypes]
  }

  if (!provider || !isNewApiProvider(provider as Provider)) {
    return undefined
  }

  return provider.defaultChatEndpoint ? [provider.defaultChatEndpoint] : undefined
}

function getRawModelId(model: Pick<Partial<Model>, 'apiModelId' | 'id'>): string {
  return model.apiModelId ?? (model.id ? parseUniqueModelId(model.id).modelId : '')
}

export function toCreateModelDto(
  providerId: string,
  model: Model,
  endpointTypes?: RuntimeEndpointType[]
): CreateModelDto {
  const modelId = getRawModelId(model)
  const resolvedEndpointTypes = endpointTypes?.length ? endpointTypes : model.endpointTypes
  // API-detected capabilities/modalities may differ from the static catalog (or a
  // model may have no catalog row at all). Forward them for both custom and
  // preset-backed rows: ModelService stores only differences from the resolved
  // baseline, so catalog-equal values stay unfrozen while detected metadata wins.
  const capabilities = model.capabilities?.length ? model.capabilities : undefined

  return {
    providerId,
    modelId,
    name: model.name,
    group: model.group,
    ...(capabilities ? { capabilities: orderModelCapabilities([...capabilities]) } : {}),
    ...(model.inputModalities?.length ? { inputModalities: [...model.inputModalities] } : {}),
    ...(model.outputModalities?.length ? { outputModalities: [...model.outputModalities] } : {}),
    ...(resolvedEndpointTypes?.length ? { endpointTypes: [...resolvedEndpointTypes] } : {}),
    // Discovered rather than registry-supplied for local providers — Ollama's window comes from
    // `/api/show`, and dropping it here leaves the row without one, so no `num_ctx` is ever sent.
    ...(model.contextWindow ? { contextWindow: model.contextWindow } : {})
  }
}

/**
 * Enrich raw v2 models from `ipcApi.request('ai.provider.model.list', …)` with registry
 * metadata fetched via `/providers/:id/models:resolve`. The IPC already
 * returns v2 `Partial<Model>` (with `apiModelId`, `endpointTypes`, etc.)
 * — this layer overlays preset capabilities/limits/pricing that aren't
 * available from the upstream provider SDK.
 */
async function enrichFetchedModels(providerId: string, fetchedModels: Partial<Model>[]): Promise<Model[]> {
  const filteredModels = fetchedModels.filter((model) => !isEmpty(model.name))
  if (filteredModels.length === 0) {
    return []
  }

  const resolveModelsPath: ProviderResolveModelsPath = `/providers/${providerId}/models:resolve`
  const resolved = (await dataApiService.get(resolveModelsPath, {
    query: {
      ids: filteredModels.map((model) => model.apiModelId ?? '').filter(Boolean)
    }
  })) as Model[]

  const resolvedMap = new Map<string, Model>()
  for (const model of resolved) {
    const key = model.apiModelId ?? parseUniqueModelId(model.id).modelId
    if (!resolvedMap.has(key)) {
      resolvedMap.set(key, model)
    }
  }

  const REGISTRY_FIELDS = [
    'name',
    'presetModelId',
    'description',
    'group',
    'capabilities',
    'inputModalities',
    'outputModalities',
    'endpointTypes',
    'contextWindow',
    'maxOutputTokens',
    'maxInputTokens',
    'reasoning',
    'pricing',
    'family',
    'ownedBy'
  ] as const

  return filteredModels.map((fetched) => {
    const base = fetched as Model
    const apiId = fetched.apiModelId ?? ''
    // `resolveModels` keys every result by the exact raw id it was sent, so an exact lookup always hits —
    // no fuzzy fallback needed (a slash/dot-stripping fallback used to overlay siblings onto one canonical
    // row, collapsing their distinct display names).
    const registry = resolvedMap.get(apiId)

    if (!registry) {
      return base
    }

    const merged = { ...base }
    // Fetchers use the raw id when the API has no display name; only then use the registry name.
    const keepFetchedName = !!base.name && base.name !== base.apiModelId

    for (const field of REGISTRY_FIELDS) {
      if (field === 'capabilities') {
        // Official API metadata wins; the static catalog only fills categories
        // the API did not declare (e.g. a sparse `/models` response).
        const capabilities = mergeCapabilitiesWithRegistry(base, registry.capabilities)
        if (capabilities) {
          merged.capabilities = capabilities
        }
        continue
      }
      if (field === 'endpointTypes' && base.endpointTypes?.length) {
        continue
      }
      if (field === 'name' && keepFetchedName) {
        continue
      }
      if (field === 'inputModalities' && base.inputModalities?.length) {
        continue
      }
      if (field === 'outputModalities' && base.outputModalities?.length) {
        continue
      }
      if (
        (field === 'contextWindow' || field === 'maxOutputTokens' || field === 'maxInputTokens') &&
        base[field] !== undefined
      ) {
        continue
      }
      if (field === 'description' && base.description) {
        continue
      }
      const value = registry[field]
      if (value !== undefined && value !== null && !(Array.isArray(value) && value.length === 0)) {
        ;(merged as Record<string, unknown>)[field] = value
      }
    }

    return merged
  })
}

const INPUT_DERIVED_CAPABILITIES = new Set<ModelCapability>([
  MODEL_CAPABILITY.IMAGE_RECOGNITION,
  MODEL_CAPABILITY.AUDIO_RECOGNITION,
  MODEL_CAPABILITY.VIDEO_RECOGNITION,
  MODEL_CAPABILITY.FILE_INPUT
])

const OUTPUT_DERIVED_CAPABILITIES = new Set<ModelCapability>([
  MODEL_CAPABILITY.IMAGE_GENERATION,
  MODEL_CAPABILITY.AUDIO_GENERATION,
  MODEL_CAPABILITY.VIDEO_GENERATION,
  MODEL_CAPABILITY.EMBEDDING,
  MODEL_CAPABILITY.RERANK
])

function mergeCapabilitiesWithRegistry(
  fetched: Pick<Partial<Model>, 'capabilities' | 'inputModalities' | 'outputModalities'>,
  registryCapabilities: readonly ModelCapability[] | undefined
): ModelCapability[] | undefined {
  const detected = fetched.capabilities ?? []
  if (detected.length === 0) {
    return registryCapabilities?.length ? orderModelCapabilities(registryCapabilities) : undefined
  }

  const merged = [...detected]
  const seen = new Set(merged)
  const hasDeclaredInput = !!fetched.inputModalities?.length
  const hasDeclaredOutput = !!fetched.outputModalities?.length
  // Architecture input+output means the API declared the full capability surface;
  // catalog flags not confirmed by it are stale, not additive.
  const hasAuthoritativeMetadata = hasDeclaredInput && hasDeclaredOutput

  for (const capability of registryCapabilities ?? []) {
    if (seen.has(capability)) continue
    if (hasAuthoritativeMetadata) continue
    if (hasDeclaredInput && INPUT_DERIVED_CAPABILITIES.has(capability)) continue
    if (hasDeclaredOutput && OUTPUT_DERIVED_CAPABILITIES.has(capability)) continue
    merged.push(capability)
    seen.add(capability)
  }
  return orderModelCapabilities(merged)
}

/**
 * Sync provider models: ask main to list upstream models (main reads keys
 * from DB), then enrich via the registry-resolve endpoint. `throwOnError`
 * surfaces upstream failures so the UI can show a real reason rather than
 * a silent empty list.
 */
export async function fetchResolvedProviderModels(providerId: string): Promise<ListedModels<Model>> {
  try {
    logger.info('Fetching provider models via IPC', { providerId })
    const { models: fetched, skippedModels } = await ipcApi.request('ai.provider.model.list', {
      providerId,
      throwOnError: true
    })
    logger.info('Fetched provider models', { providerId, fetchedModelCount: fetched.length })
    // Enrichment rebuilds the array, so the notice main reported alongside the
    // models is carried onto the result.
    const models = await enrichFetchedModels(providerId, fetched)
    return skippedModels ? { models, skippedModels } : { models }
  } catch (error) {
    logger.error('Failed to fetch and resolve provider models', {
      providerId,
      errorType: error instanceof Error ? error.name : typeof error
    })
    throw error
  }
}
