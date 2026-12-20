/**
 * Normalize provider-declared model metadata (OpenRouter, OpenRouter-compatible
 * catalogues, Vercel Gateway, Copilot, …) into Cherry model capability fields.
 *
 * The upstream `/models` shapes vary and evolve; every accessor below is
 * defensive and only trusts explicit, well-shaped metadata. Provider-specific
 * fetchers call this before their own fallback heuristics so API declarations
 * win over id patterns and static catalog rows.
 */

import {
  ENDPOINT_TYPE,
  endpointImpliedCapability,
  MODALITY,
  MODEL_CAPABILITY,
  type EndpointType,
  type Modality,
  type ModelCapability
} from '@shared/data/types/model'
import { orderModelCapabilities } from '@shared/utils/model'

export interface OfficialModelMetadata {
  capabilities?: ModelCapability[]
  inputModalities?: Modality[]
  outputModalities?: Modality[]
  endpointTypes?: EndpointType[]
  contextWindow?: number
  maxOutputTokens?: number
}

const MODALITY_ORDER: readonly Modality[] = [
  MODALITY.TEXT,
  MODALITY.IMAGE,
  MODALITY.AUDIO,
  MODALITY.VIDEO,
  MODALITY.VECTOR
]

const MODALITY_ALIASES: Record<string, Modality> = {
  text: MODALITY.TEXT,
  image: MODALITY.IMAGE,
  audio: MODALITY.AUDIO,
  video: MODALITY.VIDEO,
  vector: MODALITY.VECTOR,
  embedding: MODALITY.VECTOR,
  embeddings: MODALITY.VECTOR
}

const INPUT_CAPABILITY_BY_TOKEN: Record<string, ModelCapability> = {
  image: MODEL_CAPABILITY.IMAGE_RECOGNITION,
  audio: MODEL_CAPABILITY.AUDIO_RECOGNITION,
  video: MODEL_CAPABILITY.VIDEO_RECOGNITION,
  file: MODEL_CAPABILITY.FILE_INPUT,
  files: MODEL_CAPABILITY.FILE_INPUT,
  pdf: MODEL_CAPABILITY.FILE_INPUT
}

const OUTPUT_CAPABILITY_BY_TOKEN: Record<string, ModelCapability> = {
  image: MODEL_CAPABILITY.IMAGE_GENERATION,
  audio: MODEL_CAPABILITY.AUDIO_GENERATION,
  video: MODEL_CAPABILITY.VIDEO_GENERATION,
  embedding: MODEL_CAPABILITY.EMBEDDING,
  embeddings: MODEL_CAPABILITY.EMBEDDING,
  vector: MODEL_CAPABILITY.EMBEDDING,
  rerank: MODEL_CAPABILITY.RERANK,
  reranker: MODEL_CAPABILITY.RERANK,
  reranking: MODEL_CAPABILITY.RERANK
}

const PARAMETER_CAPABILITIES: Record<string, ModelCapability> = {
  tools: MODEL_CAPABILITY.FUNCTION_CALL,
  tool_use: MODEL_CAPABILITY.FUNCTION_CALL,
  tool_calls: MODEL_CAPABILITY.FUNCTION_CALL,
  tool_choice: MODEL_CAPABILITY.FUNCTION_CALL,
  function_call: MODEL_CAPABILITY.FUNCTION_CALL,
  function_calling: MODEL_CAPABILITY.FUNCTION_CALL,
  parallel_tool_calls: MODEL_CAPABILITY.FUNCTION_CALL,
  reasoning: MODEL_CAPABILITY.REASONING,
  include_reasoning: MODEL_CAPABILITY.REASONING,
  reasoning_effort: MODEL_CAPABILITY.REASONING,
  thinking: MODEL_CAPABILITY.REASONING,
  structured_output: MODEL_CAPABILITY.STRUCTURED_OUTPUT,
  structured_outputs: MODEL_CAPABILITY.STRUCTURED_OUTPUT,
  response_format: MODEL_CAPABILITY.STRUCTURED_OUTPUT,
  json_schema: MODEL_CAPABILITY.STRUCTURED_OUTPUT
}

const CAPABILITY_ALIASES: Record<string, ModelCapability> = {
  'function-call': MODEL_CAPABILITY.FUNCTION_CALL,
  function_call: MODEL_CAPABILITY.FUNCTION_CALL,
  function_calling: MODEL_CAPABILITY.FUNCTION_CALL,
  tools: MODEL_CAPABILITY.FUNCTION_CALL,
  tool_use: MODEL_CAPABILITY.FUNCTION_CALL,
  'tool-use': MODEL_CAPABILITY.FUNCTION_CALL,
  tool_calls: MODEL_CAPABILITY.FUNCTION_CALL,
  tool_calling: MODEL_CAPABILITY.FUNCTION_CALL,
  tool: MODEL_CAPABILITY.FUNCTION_CALL,
  trained_for_tool_use: MODEL_CAPABILITY.FUNCTION_CALL,
  reasoning: MODEL_CAPABILITY.REASONING,
  thinking: MODEL_CAPABILITY.REASONING,
  reasoning_effort: MODEL_CAPABILITY.REASONING,
  'image-recognition': MODEL_CAPABILITY.IMAGE_RECOGNITION,
  image_recognition: MODEL_CAPABILITY.IMAGE_RECOGNITION,
  'image-input': MODEL_CAPABILITY.IMAGE_RECOGNITION,
  vision: MODEL_CAPABILITY.IMAGE_RECOGNITION,
  'image-generation': MODEL_CAPABILITY.IMAGE_GENERATION,
  image_generation: MODEL_CAPABILITY.IMAGE_GENERATION,
  'audio-input': MODEL_CAPABILITY.AUDIO_RECOGNITION,
  'audio-recognition': MODEL_CAPABILITY.AUDIO_RECOGNITION,
  audio_recognition: MODEL_CAPABILITY.AUDIO_RECOGNITION,
  'audio-generation': MODEL_CAPABILITY.AUDIO_GENERATION,
  audio_generation: MODEL_CAPABILITY.AUDIO_GENERATION,
  'audio-transcript': MODEL_CAPABILITY.AUDIO_TRANSCRIPT,
  audio_transcript: MODEL_CAPABILITY.AUDIO_TRANSCRIPT,
  transcription: MODEL_CAPABILITY.AUDIO_TRANSCRIPT,
  'video-input': MODEL_CAPABILITY.VIDEO_RECOGNITION,
  'video-recognition': MODEL_CAPABILITY.VIDEO_RECOGNITION,
  video_recognition: MODEL_CAPABILITY.VIDEO_RECOGNITION,
  'video-generation': MODEL_CAPABILITY.VIDEO_GENERATION,
  video_generation: MODEL_CAPABILITY.VIDEO_GENERATION,
  embedding: MODEL_CAPABILITY.EMBEDDING,
  embeddings: MODEL_CAPABILITY.EMBEDDING,
  rerank: MODEL_CAPABILITY.RERANK,
  reranker: MODEL_CAPABILITY.RERANK,
  reranking: MODEL_CAPABILITY.RERANK,
  'structured-output': MODEL_CAPABILITY.STRUCTURED_OUTPUT,
  structured_output: MODEL_CAPABILITY.STRUCTURED_OUTPUT,
  structured_outputs: MODEL_CAPABILITY.STRUCTURED_OUTPUT,
  'file-input': MODEL_CAPABILITY.FILE_INPUT,
  file_input: MODEL_CAPABILITY.FILE_INPUT,
  'code-execution': MODEL_CAPABILITY.CODE_EXECUTION,
  'file-search': MODEL_CAPABILITY.FILE_SEARCH,
  'computer-use': MODEL_CAPABILITY.COMPUTER_USE
}

const ENDPOINT_ALIASES: Record<string, EndpointType> = {
  openai: ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
  'openai:chat-completions': ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
  'openai-chat-completions': ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
  chat_completions: ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
  claude_api: ENDPOINT_TYPE.ANTHROPIC_MESSAGES,
  gemini_api: ENDPOINT_TYPE.GOOGLE_GENERATE_CONTENT,
  google_generate_content: ENDPOINT_TYPE.GOOGLE_GENERATE_CONTENT,
  '/chat/completions': ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
  'chat/completions': ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
  'openai:responses': ENDPOINT_TYPE.OPENAI_RESPONSES,
  'openai-responses': ENDPOINT_TYPE.OPENAI_RESPONSES,
  responses: ENDPOINT_TYPE.OPENAI_RESPONSES,
  '/responses': ENDPOINT_TYPE.OPENAI_RESPONSES,
  anthropic: ENDPOINT_TYPE.ANTHROPIC_MESSAGES,
  'anthropic:messages': ENDPOINT_TYPE.ANTHROPIC_MESSAGES,
  'anthropic-messages': ENDPOINT_TYPE.ANTHROPIC_MESSAGES,
  messages: ENDPOINT_TYPE.ANTHROPIC_MESSAGES,
  '/messages': ENDPOINT_TYPE.ANTHROPIC_MESSAGES,
  embedding: ENDPOINT_TYPE.OPENAI_EMBEDDINGS,
  embeddings: ENDPOINT_TYPE.OPENAI_EMBEDDINGS,
  'openai:embeddings': ENDPOINT_TYPE.OPENAI_EMBEDDINGS,
  'openai-embeddings': ENDPOINT_TYPE.OPENAI_EMBEDDINGS,
  '/embeddings': ENDPOINT_TYPE.OPENAI_EMBEDDINGS,
  image: ENDPOINT_TYPE.OPENAI_IMAGE_GENERATION,
  images: ENDPOINT_TYPE.OPENAI_IMAGE_GENERATION,
  'image-generation': ENDPOINT_TYPE.OPENAI_IMAGE_GENERATION,
  'openai:image-generations': ENDPOINT_TYPE.OPENAI_IMAGE_GENERATION,
  'openai-image-generation': ENDPOINT_TYPE.OPENAI_IMAGE_GENERATION,
  '/images/generations': ENDPOINT_TYPE.OPENAI_IMAGE_GENERATION,
  '/images/models': ENDPOINT_TYPE.OPENAI_IMAGE_GENERATION,
  'images/models': ENDPOINT_TYPE.OPENAI_IMAGE_GENERATION,
  'image-edit': ENDPOINT_TYPE.OPENAI_IMAGE_EDIT,
  '/images/edits': ENDPOINT_TYPE.OPENAI_IMAGE_EDIT,
  rerank: ENDPOINT_TYPE.JINA_RERANK,
  reranker: ENDPOINT_TYPE.JINA_RERANK,
  reranking: ENDPOINT_TYPE.JINA_RERANK,
  'jina-rerank': ENDPOINT_TYPE.JINA_RERANK,
  '/rerank': ENDPOINT_TYPE.JINA_RERANK,
  transcription: ENDPOINT_TYPE.OPENAI_AUDIO_TRANSCRIPTION,
  'audio-transcription': ENDPOINT_TYPE.OPENAI_AUDIO_TRANSCRIPTION,
  '/audio/transcriptions': ENDPOINT_TYPE.OPENAI_AUDIO_TRANSCRIPTION,
  'audio-translation': ENDPOINT_TYPE.OPENAI_AUDIO_TRANSLATION,
  '/audio/translations': ENDPOINT_TYPE.OPENAI_AUDIO_TRANSLATION,
  'text-to-speech': ENDPOINT_TYPE.OPENAI_TEXT_TO_SPEECH,
  speech: ENDPOINT_TYPE.OPENAI_TEXT_TO_SPEECH,
  '/audio/speech': ENDPOINT_TYPE.OPENAI_TEXT_TO_SPEECH,
  video: ENDPOINT_TYPE.OPENAI_VIDEO_GENERATION,
  'video-generation': ENDPOINT_TYPE.OPENAI_VIDEO_GENERATION,
  'openai-video': ENDPOINT_TYPE.OPENAI_VIDEO_GENERATION,
  '/videos': ENDPOINT_TYPE.OPENAI_VIDEO_GENERATION,
  '/video/generations': ENDPOINT_TYPE.OPENAI_VIDEO_GENERATION,
  'gemini:generate-content': ENDPOINT_TYPE.GOOGLE_GENERATE_CONTENT,
  'google-generate-content': ENDPOINT_TYPE.GOOGLE_GENERATE_CONTENT
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeToken(value: string): string {
  return value.trim().toLowerCase()
}

function readPositiveNumber(...values: unknown[]): number | undefined {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return value
    }
  }
  return undefined
}

function readStringItems(value: unknown): string[] {
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => normalizeToken(item))
      .filter(Boolean)
  }
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (typeof item !== 'string') return []
    const token = normalizeToken(item)
    return token ? [token] : []
  })
}

function readModalityTokens(value: unknown): string[] {
  if (typeof value === 'string') return readStringItems(value)
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    const token =
      typeof item === 'string' ? item : isRecord(item) && typeof item.type === 'string' ? item.type : undefined
    if (!token) return []
    const normalized = normalizeToken(token)
    return normalized ? [normalized] : []
  })
}

function modalitiesFromTokens(tokens: readonly string[]): Modality[] {
  const modalities: Modality[] = []
  for (const token of tokens) {
    const modality = MODALITY_ALIASES[token]
    if (modality && !modalities.includes(modality)) {
      modalities.push(modality)
    }
  }
  return modalities
}

function parseArchitectureModality(value: unknown): { input: string[]; output: string[] } | undefined {
  if (typeof value !== 'string') return undefined
  const separatorIndex = value.indexOf('->')
  if (separatorIndex === -1) return undefined
  const split = (part: string) =>
    part
      .split('+')
      .map((token) => normalizeToken(token))
      .filter(Boolean)
  return {
    input: split(value.slice(0, separatorIndex)),
    output: split(value.slice(separatorIndex + 2))
  }
}

function readEndpointTypes(value: unknown): EndpointType[] {
  const values = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',').map((item) => item.trim())
      : []
  const endpointTypes: EndpointType[] = []
  for (const item of values) {
    if (typeof item !== 'string') continue
    const endpointType = endpointTypeFromPath(item)
    if (endpointType && !endpointTypes.includes(endpointType)) {
      endpointTypes.push(endpointType)
    }
  }
  return endpointTypes
}

function endpointTypeFromPath(value: string): EndpointType | undefined {
  const normalized = normalizeToken(value)
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '')
  if (!normalized) return undefined

  const alias = ENDPOINT_ALIASES[normalized]
  if (alias) return alias

  if (normalized.includes('/images/edits')) return ENDPOINT_TYPE.OPENAI_IMAGE_EDIT
  if (normalized.includes('/images/models') || normalized.includes('/images/generations')) {
    return ENDPOINT_TYPE.OPENAI_IMAGE_GENERATION
  }
  if (normalized.includes('/embeddings')) return ENDPOINT_TYPE.OPENAI_EMBEDDINGS
  if (normalized.includes('/rerank')) return ENDPOINT_TYPE.JINA_RERANK
  if (normalized.includes('/audio/transcriptions')) return ENDPOINT_TYPE.OPENAI_AUDIO_TRANSCRIPTION
  if (normalized.includes('/audio/translations')) return ENDPOINT_TYPE.OPENAI_AUDIO_TRANSLATION
  if (normalized.includes('/audio/speech')) return ENDPOINT_TYPE.OPENAI_TEXT_TO_SPEECH
  if (normalized.endsWith('/chat/completions')) return ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS
  if (normalized.endsWith('/messages')) return ENDPOINT_TYPE.ANTHROPIC_MESSAGES
  if (normalized.endsWith('/responses')) return ENDPOINT_TYPE.OPENAI_RESPONSES
  if (normalized.endsWith('/completions')) return ENDPOINT_TYPE.OPENAI_TEXT_COMPLETIONS
  if (normalized.endsWith('/videos') || normalized.includes('/video/generations')) {
    return ENDPOINT_TYPE.OPENAI_VIDEO_GENERATION
  }
  return undefined
}

function addCapabilityFromType(
  value: unknown,
  capabilities: Set<ModelCapability>,
  inputModalities: Set<Modality>,
  outputModalities: Set<Modality>
): void {
  if (typeof value !== 'string') return
  const token = normalizeToken(value)
  if (!token) return
  switch (token) {
    case 'embedding':
    case 'embeddings':
    case 'embed':
      capabilities.add(MODEL_CAPABILITY.EMBEDDING)
      outputModalities.add(MODALITY.VECTOR)
      break
    case 'image':
    case 'image-generation':
    case 'image_generation':
    case 'text-to-image':
    case 'text_to_image':
      capabilities.add(MODEL_CAPABILITY.IMAGE_GENERATION)
      outputModalities.add(MODALITY.IMAGE)
      break
    case 'image-to-image':
    case 'image_to_image':
    case 'image-edit':
    case 'image_edit_generation':
      capabilities.add(MODEL_CAPABILITY.IMAGE_GENERATION)
      inputModalities.add(MODALITY.IMAGE)
      outputModalities.add(MODALITY.IMAGE)
      break
    case 'video':
    case 'video-generation':
    case 'video_generation':
    case 'text-to-video':
    case 'text_to_video':
    case 'image-to-video':
    case 'image_to_video':
      capabilities.add(MODEL_CAPABILITY.VIDEO_GENERATION)
      outputModalities.add(MODALITY.VIDEO)
      if (token === 'image-to-video' || token === 'image_to_video') inputModalities.add(MODALITY.IMAGE)
      break
    case 'speech':
    case 'text-to-speech':
    case 'text_to_speech':
    case 'audio-generation':
    case 'audio_generation':
    case 'tts':
    case 't2a':
      capabilities.add(MODEL_CAPABILITY.AUDIO_GENERATION)
      outputModalities.add(MODALITY.AUDIO)
      break
    case 'transcription':
    case 'speech-to-text':
    case 'speech_to_text':
    case 'audio-transcription':
    case 'audio_transcription':
    case 'stt':
      capabilities.add(MODEL_CAPABILITY.AUDIO_TRANSCRIPT)
      inputModalities.add(MODALITY.AUDIO)
      outputModalities.add(MODALITY.TEXT)
      break
    case 'rerank':
    case 'reranker':
    case 'reranking':
      capabilities.add(MODEL_CAPABILITY.RERANK)
      break
    case 'vlm':
      capabilities.add(MODEL_CAPABILITY.IMAGE_RECOGNITION)
      inputModalities.add(MODALITY.IMAGE)
      break
    case 'chat':
    case 'language':
    case 'text':
    case 'llm':
    case 'completion':
    case 'model':
    case 'markitdown':
    case 'none':
      break
  }
}

function addCapabilityAlias(capabilities: Set<ModelCapability>, token: string): void {
  const capability = CAPABILITY_ALIASES[token]
  if (capability) capabilities.add(capability)
}

function applyModalitiesFromCapabilities(
  capabilities: ReadonlySet<ModelCapability>,
  inputModalities: Set<Modality>,
  outputModalities: Set<Modality>
): void {
  if (capabilities.has(MODEL_CAPABILITY.IMAGE_RECOGNITION)) inputModalities.add(MODALITY.IMAGE)
  if (capabilities.has(MODEL_CAPABILITY.AUDIO_RECOGNITION)) inputModalities.add(MODALITY.AUDIO)
  if (capabilities.has(MODEL_CAPABILITY.AUDIO_TRANSCRIPT)) {
    inputModalities.add(MODALITY.AUDIO)
    outputModalities.add(MODALITY.TEXT)
  }
  if (capabilities.has(MODEL_CAPABILITY.VIDEO_RECOGNITION)) inputModalities.add(MODALITY.VIDEO)
  if (capabilities.has(MODEL_CAPABILITY.IMAGE_GENERATION)) outputModalities.add(MODALITY.IMAGE)
  if (capabilities.has(MODEL_CAPABILITY.AUDIO_GENERATION)) outputModalities.add(MODALITY.AUDIO)
  if (capabilities.has(MODEL_CAPABILITY.VIDEO_GENERATION)) outputModalities.add(MODALITY.VIDEO)
  if (capabilities.has(MODEL_CAPABILITY.EMBEDDING)) outputModalities.add(MODALITY.VECTOR)
}

function orderModalities(modalities: ReadonlySet<Modality>): Modality[] {
  return [
    ...MODALITY_ORDER.filter((modality) => modalities.has(modality)),
    ...[...modalities].filter((modality) => !MODALITY_ORDER.includes(modality))
  ]
}

export function extractOfficialModelMetadata(raw: unknown): OfficialModelMetadata {
  if (!isRecord(raw)) return {}

  const capabilities = new Set<ModelCapability>()
  const inputModalities = new Set<Modality>()
  const outputModalities = new Set<Modality>()
  const endpointTypes: EndpointType[] = []

  const addEndpointTypes = (values: readonly EndpointType[]) => {
    for (const endpointType of values) {
      if (!endpointTypes.includes(endpointType)) endpointTypes.push(endpointType)
      const implied = endpointImpliedCapability(endpointType)
      if (implied) capabilities.add(implied)
    }
  }

  const architecture = isRecord(raw.architecture) ? raw.architecture : undefined
  let inputTokens = readModalityTokens(architecture?.input_modalities ?? raw.input_modalities)
  let outputTokens = readModalityTokens(architecture?.output_modalities ?? raw.output_modalities)

  if (inputTokens.length === 0 && outputTokens.length === 0) {
    const parsedModality = parseArchitectureModality(architecture?.modality)
    if (parsedModality) {
      inputTokens = parsedModality.input
      outputTokens = parsedModality.output
    }
  }

  for (const token of inputTokens) {
    const capability = INPUT_CAPABILITY_BY_TOKEN[token]
    if (capability) capabilities.add(capability)
  }
  for (const token of outputTokens) {
    const capability = OUTPUT_CAPABILITY_BY_TOKEN[token]
    if (capability) capabilities.add(capability)
  }
  for (const modality of modalitiesFromTokens(inputTokens)) inputModalities.add(modality)
  for (const modality of modalitiesFromTokens(outputTokens)) outputModalities.add(modality)

  // OpenRouter / OpenAI metadata: supported_parameters (array or descriptor record).
  const params = raw.supported_parameters
  const parameterKeys =
    Array.isArray(params) || isRecord(params)
      ? Array.isArray(params)
        ? readStringItems(params)
        : Object.keys(params).map(normalizeToken)
      : []
  for (const key of parameterKeys) {
    const capability = PARAMETER_CAPABILITIES[key]
    if (capability) capabilities.add(capability)
  }

  // OpenRouter reasoning descriptor and compatible boolean/object flags.
  const reasoning = raw.reasoning
  if (
    reasoning === true ||
    (isRecord(reasoning) &&
      ['supported_efforts', 'default_effort', 'default_enabled', 'mandatory', 'supports_max_tokens', 'enabled'].some(
        (key) => key in reasoning
      ) &&
      reasoning.enabled !== false) ||
    (typeof reasoning === 'string' && !['none', 'false', 'disabled'].includes(normalizeToken(reasoning)))
  ) {
    capabilities.add(MODEL_CAPABILITY.REASONING)
  }

  // OpenRouter / Vercel tags expose task declarations not present in architecture.
  for (const token of readStringItems(Array.isArray(raw.tags) ? raw.tags : undefined)) {
    addCapabilityAlias(capabilities, token)
    if (token === 'image-input') inputModalities.add(MODALITY.IMAGE)
    if (token === 'audio-input') inputModalities.add(MODALITY.AUDIO)
    if (token === 'video-input') inputModalities.add(MODALITY.VIDEO)
    if (token === 'image-generation') outputModalities.add(MODALITY.IMAGE)
    if (token === 'video-generation') outputModalities.add(MODALITY.VIDEO)
    if (token === 'audio-generation') outputModalities.add(MODALITY.AUDIO)
  }

  // Vercel-style explicit modelType / type and LM Studio-style type fields.
  for (const value of [raw.modelType, raw.model_type, raw.sub_type, raw.task, raw.type]) {
    addCapabilityFromType(value, capabilities, inputModalities, outputModalities)
  }
  // AIHubMix declares comma-separated `types` and `features`.
  for (const token of readStringItems(raw.types)) {
    addCapabilityFromType(token, capabilities, inputModalities, outputModalities)
  }
  for (const token of readStringItems(raw.features)) {
    addCapabilityAlias(capabilities, token)
  }
  if (raw.tool_call === true || raw.tool_calling === true || raw.function_calling === true) {
    capabilities.add(MODEL_CAPABILITY.FUNCTION_CALL)
  }
  if (raw.structured_output === true || raw.structured_outputs === true) {
    capabilities.add(MODEL_CAPABILITY.STRUCTURED_OUTPUT)
  }

  // Generic capabilities arrays/objects (Ollama, LM Studio, Copilot, custom gateways).
  const declaredCapabilities = raw.capabilities
  if (Array.isArray(declaredCapabilities)) {
    for (const token of readStringItems(declaredCapabilities)) addCapabilityAlias(capabilities, token)
  } else if (isRecord(declaredCapabilities)) {
    for (const [key, value] of Object.entries(declaredCapabilities)) {
      if (value === true) addCapabilityAlias(capabilities, normalizeToken(key))
    }
    const supports = declaredCapabilities.supports
    if (isRecord(supports)) {
      for (const [key, value] of Object.entries(supports)) {
        if (value === true) addCapabilityFromSupportFlag(normalizeToken(key), capabilities)
      }
    }
    const type = declaredCapabilities.type
    if (typeof type === 'string') addCapabilityFromType(type, capabilities, inputModalities, outputModalities)
  }

  // Endpoint declarations: OpenRouter `endpoints`, Poe/CommandCode `supported_endpoints`.
  for (const source of [raw.endpoints, raw.supported_endpoints]) {
    addEndpointTypes(readEndpointTypes(source))
  }

  applyModalitiesFromCapabilities(capabilities, inputModalities, outputModalities)

  const limits = isRecord(raw.capabilities) && isRecord(raw.capabilities.limits) ? raw.capabilities.limits : undefined
  const contextWindow = readPositiveNumber(
    raw.context_length,
    raw.context_window,
    raw.max_context_length,
    raw.max_context_window,
    limits?.max_context_window_tokens,
    limits?.max_context_length,
    limits?.context_window
  )
  const maxOutputTokens = readPositiveNumber(
    raw.max_output_tokens,
    raw.max_output,
    limits?.max_output_tokens,
    limits?.max_tokens,
    limits?.max_completion_tokens
  )

  const metadata: OfficialModelMetadata = {}
  if (capabilities.size > 0) metadata.capabilities = orderModelCapabilities([...capabilities])
  if (inputModalities.size > 0) metadata.inputModalities = orderModalities(inputModalities)
  if (outputModalities.size > 0) metadata.outputModalities = orderModalities(outputModalities)
  if (endpointTypes.length > 0) metadata.endpointTypes = endpointTypes
  if (contextWindow !== undefined) metadata.contextWindow = contextWindow
  if (maxOutputTokens !== undefined) metadata.maxOutputTokens = maxOutputTokens
  return metadata
}

function addCapabilityFromSupportFlag(key: string, capabilities: Set<ModelCapability>): void {
  const capability = CAPABILITY_ALIASES[key]
  if (capability) {
    capabilities.add(capability)
    return
  }
  if (key === 'structured_outputs' || key === 'structured_output' || key === 'response_format') {
    capabilities.add(MODEL_CAPABILITY.STRUCTURED_OUTPUT)
  }
  if (key === 'reasoning_effort' || key === 'include_reasoning') {
    capabilities.add(MODEL_CAPABILITY.REASONING)
  }
  if (key === 'tool_choice' || key === 'parallel_tool_calls') {
    capabilities.add(MODEL_CAPABILITY.FUNCTION_CALL)
  }
}

export function mergeOfficialModelMetadata(
  ...parts: Array<OfficialModelMetadata | undefined | null>
): OfficialModelMetadata {
  const capabilities = new Set<ModelCapability>()
  const inputModalities = new Set<Modality>()
  const outputModalities = new Set<Modality>()
  const endpointTypes: EndpointType[] = []
  let contextWindow: number | undefined
  let maxOutputTokens: number | undefined

  for (const part of parts) {
    if (!part) continue
    for (const capability of part.capabilities ?? []) capabilities.add(capability)
    for (const modality of part.inputModalities ?? []) inputModalities.add(modality)
    for (const modality of part.outputModalities ?? []) outputModalities.add(modality)
    for (const endpointType of part.endpointTypes ?? []) {
      if (!endpointTypes.includes(endpointType)) endpointTypes.push(endpointType)
    }
    contextWindow ??= part.contextWindow
    maxOutputTokens ??= part.maxOutputTokens
  }

  const metadata: OfficialModelMetadata = {}
  if (capabilities.size > 0) metadata.capabilities = orderModelCapabilities([...capabilities])
  if (inputModalities.size > 0) metadata.inputModalities = orderModalities(inputModalities)
  if (outputModalities.size > 0) metadata.outputModalities = orderModalities(outputModalities)
  if (endpointTypes.length > 0) metadata.endpointTypes = endpointTypes
  if (contextWindow !== undefined) metadata.contextWindow = contextWindow
  if (maxOutputTokens !== undefined) metadata.maxOutputTokens = maxOutputTokens
  return metadata
}
