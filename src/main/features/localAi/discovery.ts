import * as z from 'zod'

import {
  LMStudioModelsResponseSchema,
  OllamaShowResponseSchema,
  OllamaTagsResponseSchema,
  OmlxModelStatusResponseSchema,
  OpenAIModelsResponseSchema,
  OVMSConfigResponseSchema
} from '@main/ai/provider/listModelsSchemas'
import { getLocalAiTemplate, type LocalAiDiscoveryKind } from '@shared/data/localAi/localAiDefaults'
import type { LocalAiCapability, LocalAiCapabilityEvidenceSource } from '@shared/data/types/localAiContract'

import { LocalAiTransportError } from './errors'
import type { LocalAiFetch } from './security/localAiFetch'

export interface LocalAiCapabilityDeclaration {
  readonly capability: LocalAiCapability
  readonly state: 'DECLARED' | 'UNKNOWN' | 'UNSUPPORTED' | 'NOT_TESTED' | 'VERIFIED'
  readonly value?: unknown
  readonly source: LocalAiCapabilityEvidenceSource
  readonly note?: string
}

export interface LocalAiModelDescriptor {
  readonly wireModelId: string
  readonly displayName?: string
  readonly contextWindow?: number
  readonly supportsStreaming?: boolean
  readonly inputModalities?: readonly string[]
  readonly outputModalities?: readonly string[]
  readonly capabilities?: readonly LocalAiCapabilityDeclaration[]
  readonly metadataVersion?: string
}

export interface DiscoverLocalAiModelsOptions {
  readonly baseUrl: string
  readonly engineHint?: string
  readonly headers: Record<string, string>
  readonly fetchImpl: LocalAiFetch
  readonly signal?: AbortSignal
  readonly maxBytes?: number
}

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '')
}

function stripApiVersion(url: string): string {
  return trimTrailingSlash(url).replace(/\/(?:v\d+|api)(?:\/v\d+)?$/i, '')
}

function stripOllamaSuffix(url: string): string {
  return trimTrailingSlash(url).replace(/\/(?:v1|api)$/i, '')
}

function resolveDiscoveryKind(engineHint: string | undefined): LocalAiDiscoveryKind {
  return getLocalAiTemplate(engineHint)?.discovery ?? 'openai'
}

async function readJsonResponse(response: Response): Promise<unknown> {
  if (response.status === 401) {
    throw new LocalAiTransportError('AUTH_REQUIRED', 'auth', 'El servidor requiere autenticación', {
      statusCode: 401,
      retriable: false
    })
  }
  if (response.status === 403) {
    throw new LocalAiTransportError('AUTH_FAILED', 'auth', 'El servidor rechazó la credencial', {
      statusCode: 403,
      retriable: false
    })
  }
  if (response.status < 200 || response.status >= 300) {
    throw new LocalAiTransportError('HTTP_STATUS', 'http', `El servidor respondió HTTP ${response.status}`, {
      statusCode: response.status,
      retriable: response.status >= 500 || response.status === 429
    })
  }
  let text: string
  try {
    text = await response.text()
  } catch (error) {
    if (error instanceof LocalAiTransportError) throw error
    throw new LocalAiTransportError('INVALID_RESPONSE', 'http', 'No fue posible leer la respuesta del servidor')
  }
  try {
    return JSON.parse(text)
  } catch {
    throw new LocalAiTransportError('INVALID_RESPONSE', 'protocol', 'La respuesta no es JSON válido')
  }
}

async function requestJson(
  options: DiscoverLocalAiModelsOptions,
  url: string,
  method: 'GET' | 'POST' = 'GET',
  body?: unknown
): Promise<unknown> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await options.fetchImpl(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: options.signal,
    cache: 'no-store'
  })
  return readJsonResponse(response)
}

function declared(
  capability: LocalAiCapability,
  value?: unknown,
  source: LocalAiCapabilityEvidenceSource = 'provider_metadata'
): LocalAiCapabilityDeclaration {
  return {
    capability,
    state: 'DECLARED',
    source,
    ...(value !== undefined ? { value } : {})
  }
}

function positiveInt(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined
}

function stringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const strings = value.filter((entry): entry is string => typeof entry === 'string')
  return strings.length > 0 ? strings : undefined
}

function readBooleanFlag(source: unknown, keys: readonly string[]): boolean | undefined {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return undefined
  const record = source as Record<string, unknown>
  for (const key of keys) {
    if (record[key] === true) return true
    if (record[key] === false) return false
  }
  return undefined
}

function readCapabilityTokens(source: unknown): string[] {
  if (Array.isArray(source)) return source.filter((entry): entry is string => typeof entry === 'string')
  if (source && typeof source === 'object') {
    return Object.entries(source as Record<string, unknown>)
      .filter(([, value]) => value === true)
      .map(([key]) => key)
  }
  return []
}

function capabilityFromToken(token: string): LocalAiCapability | undefined {
  const normalized = token.toLowerCase()
  if (
    ['tools', 'tool_calling', 'tool_use', 'tool_call', 'function_calling', 'trained_for_tool_use'].includes(normalized)
  ) {
    return 'tool_calling'
  }
  if (['reasoning', 'thinking', 'reasoning_effort'].includes(normalized)) return 'reasoning'
  if (['vision', 'image', 'image_recognition', 'image-input'].includes(normalized)) return 'vision'
  if (['embedding', 'embeddings'].includes(normalized)) return 'embeddings'
  if (['structured_output', 'structured_outputs', 'response_format', 'json_schema'].includes(normalized)) {
    return 'structured_output'
  }
  if (['streaming', 'stream'].includes(normalized)) return 'streaming'
  if (['audio', 'multimodality'].includes(normalized)) return 'multimodality'
  return undefined
}

function dedupeDescriptors(descriptors: LocalAiModelDescriptor[]): LocalAiModelDescriptor[] {
  const seen = new Set<string>()
  const result: LocalAiModelDescriptor[] = []
  for (const descriptor of descriptors) {
    if (descriptor.wireModelId.length === 0) {
      throw new LocalAiTransportError(
        'INVALID_RESPONSE',
        'protocol',
        'El servidor devolvió un identificador de modelo vacío'
      )
    }
    if (seen.has(descriptor.wireModelId)) continue
    seen.add(descriptor.wireModelId)
    result.push(descriptor)
  }
  return result
}

function parseOpenAIEntry(entry: Record<string, unknown>): LocalAiModelDescriptor {
  const wireModelId = entry.id
  if (typeof wireModelId !== 'string') {
    throw new LocalAiTransportError('INVALID_RESPONSE', 'protocol', 'Entrada de modelo sin identificador')
  }
  const capabilities: LocalAiCapabilityDeclaration[] = []
  const seenCapabilities = new Set<LocalAiCapability>()
  const addCapability = (capability: LocalAiCapability, value?: unknown): void => {
    if (seenCapabilities.has(capability)) return
    seenCapabilities.add(capability)
    capabilities.push(declared(capability, value))
  }

  const tokens = [...readCapabilityTokens(entry.capabilities), ...(stringArray(entry.supported_parameters) ?? [])]
  for (const token of tokens) {
    const capability = capabilityFromToken(token)
    if (capability === 'streaming') continue
    if (capability) addCapability(capability)
  }

  const architectureRaw = entry.architecture
  const architecture =
    architectureRaw && typeof architectureRaw === 'object' ? (architectureRaw as Record<string, unknown>) : undefined
  const inputModalities =
    stringArray(entry.input_modalities) ?? stringArray(architecture?.input_modalities) ?? undefined
  const outputModalities =
    stringArray(entry.output_modalities) ?? stringArray(architecture?.output_modalities) ?? undefined
  if (inputModalities?.some((value) => value.toLowerCase() === 'image')) addCapability('vision')
  if (inputModalities?.some((value) => value.toLowerCase() === 'audio' || value.toLowerCase() === 'video')) {
    addCapability('multimodality', inputModalities)
  }

  const contextWindow =
    positiveInt(entry.context_length) ??
    positiveInt(entry.contextWindow) ??
    positiveInt(entry.max_model_len) ??
    positiveInt(architecture?.context_length)
  if (contextWindow !== undefined) addCapability('context_window', { tokens: contextWindow })

  const supportsStreaming =
    readBooleanFlag(entry.capabilities, ['streaming', 'supports_streaming']) ??
    readBooleanFlag(entry, ['streaming', 'supports_streaming'])
  if (supportsStreaming !== undefined) addCapability('streaming', supportsStreaming)

  return {
    wireModelId: wireModelId,
    ...(typeof entry.name === 'string' && entry.name.length > 0 && entry.name !== wireModelId
      ? { displayName: entry.name }
      : {}),
    ...(contextWindow !== undefined ? { contextWindow } : {}),
    ...(supportsStreaming !== undefined ? { supportsStreaming } : {}),
    ...(inputModalities ? { inputModalities } : {}),
    ...(outputModalities ? { outputModalities } : {}),
    ...(capabilities.length > 0 ? { capabilities } : {}),
    metadataVersion: 'openai-models'
  }
}

async function discoverOpenAI(options: DiscoverLocalAiModelsOptions): Promise<LocalAiModelDescriptor[]> {
  const baseUrl = trimTrailingSlash(options.baseUrl)
  const raw = await requestJson(options, `${baseUrl}/models`)
  const parsed = OpenAIModelsResponseSchema.safeParse(raw)
  if (!parsed.success) {
    throw new LocalAiTransportError('INVALID_RESPONSE', 'protocol', 'La lista de modelos no tiene el formato esperado')
  }
  const descriptors = parsed.data.data.map((entry) => parseOpenAIEntry(entry as Record<string, unknown>))
  return dedupeDescriptors(descriptors)
}

async function discoverOllama(options: DiscoverLocalAiModelsOptions): Promise<LocalAiModelDescriptor[]> {
  const root = stripOllamaSuffix(options.baseUrl)
  const rawTags = await requestJson(options, `${root}/api/tags`)
  const parsedTags = OllamaTagsResponseSchema.safeParse(rawTags)
  if (!parsedTags.success) {
    throw new LocalAiTransportError('INVALID_RESPONSE', 'protocol', 'La lista de modelos de Ollama no es válida')
  }
  const tags = parsedTags.data.models
  for (const tag of tags) {
    if (typeof tag.name !== 'string' || tag.name.length === 0) {
      throw new LocalAiTransportError('INVALID_RESPONSE', 'protocol', 'Ollama devolvió un modelo sin identificador')
    }
  }
  const descriptors: LocalAiModelDescriptor[] = []
  for (const tag of tags) {
    const capabilities = new Map<LocalAiCapability, LocalAiCapabilityDeclaration>()
    for (const token of tag.capabilities ?? []) {
      const capability = capabilityFromToken(token)
      if (capability) capabilities.set(capability, declared(capability))
    }
    let contextWindow: number | undefined
    let showCapabilities: unknown
    let showVersion: string | undefined
    try {
      const rawShow = await requestJson(options, `${root}/api/show`, 'POST', { model: tag.name })
      const parsedShow = OllamaShowResponseSchema.safeParse(rawShow)
      if (parsedShow.success) {
        const modelInfo = parsedShow.data.model_info
        const architecture = modelInfo?.['general.architecture']
        if (typeof architecture === 'string') {
          const length = modelInfo?.[`${architecture}.context_length`]
          contextWindow = positiveInt(length)
        }
        const showRecord = rawShow as Record<string, unknown>
        showCapabilities = showRecord.capabilities
        if (typeof showRecord.model_format === 'string') showVersion = showRecord.model_format
      }
    } catch (error) {
      // A model that cannot be inspected still belongs to the list; it keeps
      // UNKNOWN context/capabilities without discarding the model.
      if (error instanceof LocalAiTransportError && (error.code === 'CANCELLED' || error.code === 'AUTH_REQUIRED')) {
        throw error
      }
    }
    for (const token of readCapabilityTokens(showCapabilities)) {
      const capability = capabilityFromToken(token)
      if (capability) capabilities.set(capability, declared(capability))
    }
    if (contextWindow !== undefined) {
      capabilities.set('context_window', declared('context_window', { tokens: contextWindow }))
    }
    const hasVision = capabilities.has('vision')
    descriptors.push({
      wireModelId: tag.name,
      ...(contextWindow !== undefined ? { contextWindow } : {}),
      ...(hasVision ? { inputModalities: ['text', 'image'] } : {}),
      ...(capabilities.size > 0 ? { capabilities: [...capabilities.values()] } : {}),
      metadataVersion: showVersion ?? 'ollama'
    })
  }
  return dedupeDescriptors(descriptors)
}

async function discoverLmStudio(options: DiscoverLocalAiModelsOptions): Promise<LocalAiModelDescriptor[]> {
  const root = stripApiVersion(options.baseUrl)
  let raw: unknown
  try {
    raw = await requestJson(options, `${root}/api/v1/models`)
  } catch (error) {
    if (error instanceof LocalAiTransportError && (error.statusCode === 404 || error.statusCode === 405)) {
      // Older LM Studio builds do not expose /api/v1/models. Only this expected
      // absence falls back to the OpenAI-compatible endpoint; auth/TLS/5xx
      // errors are never hidden.
      return discoverOpenAI(options)
    }
    throw error
  }
  const parsed = LMStudioModelsResponseSchema.safeParse(raw)
  if (!parsed.success) {
    throw new LocalAiTransportError('INVALID_RESPONSE', 'protocol', 'La lista de modelos de LM Studio no es válida')
  }
  const descriptors = parsed.data.models.map((entry) => {
    const wireModelId = entry.key
    const capabilities: LocalAiCapabilityDeclaration[] = []
    if (entry.capabilities?.trained_for_tool_use === true) capabilities.push(declared('tool_calling'))
    if (entry.capabilities?.vision === true) capabilities.push(declared('vision'))
    const contextWindow =
      positiveInt(entry.max_context_length) ?? positiveInt(entry.loaded_instances?.[0]?.config?.context_length)
    if (contextWindow !== undefined) capabilities.push(declared('context_window', { tokens: contextWindow }))
    const streaming = readBooleanFlag((entry as Record<string, unknown>).capabilities, ['streaming'])
    if (streaming !== undefined) capabilities.push(declared('streaming', streaming))
    if (entry.type === 'embedding') capabilities.push(declared('embeddings'))
    return {
      wireModelId,
      ...(entry.display_name && entry.display_name !== wireModelId ? { displayName: entry.display_name } : {}),
      ...(contextWindow !== undefined ? { contextWindow } : {}),
      ...(entry.capabilities?.vision === true ? { inputModalities: ['text', 'image'] } : {}),
      ...(capabilities.length > 0 ? { capabilities } : {}),
      ...(streaming !== undefined ? { supportsStreaming: streaming } : {}),
      metadataVersion: 'lmstudio-native'
    } satisfies LocalAiModelDescriptor
  })
  return dedupeDescriptors(descriptors)
}

async function discoverOvms(options: DiscoverLocalAiModelsOptions): Promise<LocalAiModelDescriptor[]> {
  const root = stripApiVersion(options.baseUrl)
  const raw = await requestJson(options, `${root}/v1/config`)
  const parsed = OVMSConfigResponseSchema.safeParse(raw)
  if (!parsed.success) {
    throw new LocalAiTransportError('INVALID_RESPONSE', 'protocol', 'La configuración de OVMS no es válida')
  }
  return dedupeDescriptors(
    Object.keys(parsed.data).map((wireModelId) => ({
      wireModelId,
      metadataVersion: 'ovms-config'
    }))
  )
}

async function discoverOmlx(options: DiscoverLocalAiModelsOptions): Promise<LocalAiModelDescriptor[]> {
  const root = stripApiVersion(options.baseUrl)
  const raw = await requestJson(options, `${root}/v1/models/status`)
  const parsed = OmlxModelStatusResponseSchema.safeParse(raw)
  if (!parsed.success) {
    throw new LocalAiTransportError('INVALID_RESPONSE', 'protocol', 'El estado de modelos de oMLX no es válido')
  }
  const descriptors: LocalAiModelDescriptor[] = []
  for (const entry of parsed.data.models) {
    if (entry.is_hidden === true) continue
    if ((entry.config_model_type ?? '').startsWith('diffusion')) continue
    if (entry.model_type && !['llm', 'vlm', 'markitdown'].includes(entry.model_type)) continue
    const contextWindow = positiveInt(entry.max_context_window)
    const capabilities: LocalAiCapabilityDeclaration[] = []
    if (contextWindow !== undefined) capabilities.push(declared('context_window', { tokens: contextWindow }))
    if (entry.model_type === 'vlm') capabilities.push(declared('vision'))
    descriptors.push({
      wireModelId: entry.id,
      ...(entry.model_alias && entry.model_alias !== entry.id ? { displayName: entry.model_alias } : {}),
      ...(contextWindow !== undefined ? { contextWindow } : {}),
      ...(entry.model_type === 'vlm' ? { inputModalities: ['text', 'image'] } : {}),
      ...(capabilities.length > 0 ? { capabilities } : {}),
      metadataVersion: 'omlx-status'
    })
  }
  return dedupeDescriptors(descriptors)
}

/**
 * Discover models through the adapter selected by the declared engine hint.
 * The hint only chooses endpoint paths; absent metadata is never invented.
 */
export async function discoverLocalAiModels(options: DiscoverLocalAiModelsOptions): Promise<LocalAiModelDescriptor[]> {
  const kind = resolveDiscoveryKind(options.engineHint)
  switch (kind) {
    case 'ollama':
      return discoverOllama(options)
    case 'lmstudio':
      return discoverLmStudio(options)
    case 'ovms':
      return discoverOvms(options)
    case 'omlx':
      return discoverOmlx(options)
    case 'openai':
    default:
      return discoverOpenAI(options)
  }
}

export const LocalAiModelDescriptorSchema = z.object({
  wireModelId: z.string().min(1),
  displayName: z.string().optional(),
  contextWindow: z.number().int().positive().optional(),
  supportsStreaming: z.boolean().optional(),
  inputModalities: z.array(z.string()).optional(),
  outputModalities: z.array(z.string()).optional()
})
