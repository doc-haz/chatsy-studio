import type { TransportTimeouts, LocalAiAuthContract } from '@shared/data/types/localAiContract'

/**
 * MISIÓN 022 — LOCAL AI shared constants.
 *
 * These values are consumed by both main and renderer. They are not part of the
 * frozen OLA 0 contracts; the frozen contract types are imported from
 * `@shared/data/types/localAiContract`.
 */

/** OD-03 approved defaults. Configurable per provider; never silently changed for remote providers. */
export const LOCAL_AI_DEFAULT_TIMEOUTS: Readonly<TransportTimeouts> = Object.freeze({
  connectMs: 10_000,
  firstByteMs: 180_000,
  idleMs: 180_000,
  totalMs: 1_800_000,
  discoveryMs: 30_000
})

/** Safe configurable bounds for persisted LOCAL AI timeouts. */
export const LOCAL_AI_TIMEOUT_BOUNDS = Object.freeze({
  connectMs: { min: 500, max: 300_000 },
  firstByteMs: { min: 500, max: 3_600_000 },
  idleMs: { min: 500, max: 3_600_000 },
  totalMs: { min: 1_000, max: 21_600_000 },
  discoveryMs: { min: 500, max: 600_000 }
} as const)

export const LOCAL_AI_ENGINE_HINTS = [
  'llama_cpp',
  'ollama',
  'lmstudio',
  'openai_compatible',
  'vllm',
  'localai',
  'jan',
  'ovms',
  'gpustack',
  'omlx',
  'rapid-mlx',
  'litellm',
  'basalt',
  'strata',
  'custom',
  'unknown'
] as const

export type LocalAiEngineHint = (typeof LOCAL_AI_ENGINE_HINTS)[number]

export type LocalAiDiscoveryKind = 'ollama' | 'lmstudio' | 'ovms' | 'omlx' | 'openai'

export interface LocalAiTemplate {
  readonly id: LocalAiEngineHint
  /** i18n key under `localAi.templates.*` */
  readonly nameKey: string
  readonly hintKey: string
  readonly discovery: LocalAiDiscoveryKind
  /** Suggested editable base URL. Absent means the user must provide one. */
  readonly suggestedBaseUrl?: string
  readonly defaultEndpointType: 'openai-chat-completions' | 'ollama-chat'
  readonly adapterFamily?: string
  readonly compatibility: 'NOT_VERIFIED'
}

/**
 * Editable templates. Selecting one only records `engineHint` and suggests an
 * endpoint; it never declares compatibility, capabilities, or creates a preset
 * row. Templates are not seeded into user profiles.
 */
export const LOCAL_AI_TEMPLATES: readonly LocalAiTemplate[] = Object.freeze([
  {
    id: 'llama_cpp',
    nameKey: 'localAi.templates.llama_cpp.name',
    hintKey: 'localAi.templates.llama_cpp.hint',
    discovery: 'openai',
    suggestedBaseUrl: 'http://127.0.0.1:8080/v1',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'ollama',
    nameKey: 'localAi.templates.ollama.name',
    hintKey: 'localAi.templates.ollama.hint',
    discovery: 'ollama',
    suggestedBaseUrl: 'http://127.0.0.1:11434',
    defaultEndpointType: 'ollama-chat',
    adapterFamily: 'ollama',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'lmstudio',
    nameKey: 'localAi.templates.lmstudio.name',
    hintKey: 'localAi.templates.lmstudio.hint',
    discovery: 'lmstudio',
    suggestedBaseUrl: 'http://127.0.0.1:1234/v1',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'openai_compatible',
    nameKey: 'localAi.templates.openai_compatible.name',
    hintKey: 'localAi.templates.openai_compatible.hint',
    discovery: 'openai',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'vllm',
    nameKey: 'localAi.templates.vllm.name',
    hintKey: 'localAi.templates.vllm.hint',
    discovery: 'openai',
    suggestedBaseUrl: 'http://127.0.0.1:8000/v1',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'localai',
    nameKey: 'localAi.templates.localai.name',
    hintKey: 'localAi.templates.localai.hint',
    discovery: 'openai',
    suggestedBaseUrl: 'http://127.0.0.1:8080/v1',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'jan',
    nameKey: 'localAi.templates.jan.name',
    hintKey: 'localAi.templates.jan.hint',
    discovery: 'openai',
    suggestedBaseUrl: 'http://127.0.0.1:1337/v1',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'ovms',
    nameKey: 'localAi.templates.ovms.name',
    hintKey: 'localAi.templates.ovms.hint',
    discovery: 'ovms',
    suggestedBaseUrl: 'http://127.0.0.1:8000/v3',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'gpustack',
    nameKey: 'localAi.templates.gpustack.name',
    hintKey: 'localAi.templates.gpustack.hint',
    discovery: 'openai',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'omlx',
    nameKey: 'localAi.templates.omlx.name',
    hintKey: 'localAi.templates.omlx.hint',
    discovery: 'omlx',
    suggestedBaseUrl: 'http://127.0.0.1:8000/v1',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'rapid-mlx',
    nameKey: 'localAi.templates.rapid-mlx.name',
    hintKey: 'localAi.templates.rapid-mlx.hint',
    discovery: 'openai',
    suggestedBaseUrl: 'http://127.0.0.1:8000/v1',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'litellm',
    nameKey: 'localAi.templates.litellm.name',
    hintKey: 'localAi.templates.litellm.hint',
    discovery: 'openai',
    suggestedBaseUrl: 'http://127.0.0.1:4000/v1',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'basalt',
    nameKey: 'localAi.templates.basalt.name',
    hintKey: 'localAi.templates.basalt.hint',
    discovery: 'openai',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'strata',
    nameKey: 'localAi.templates.strata.name',
    hintKey: 'localAi.templates.strata.hint',
    discovery: 'openai',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  },
  {
    id: 'custom',
    nameKey: 'localAi.templates.custom.name',
    hintKey: 'localAi.templates.custom.hint',
    discovery: 'openai',
    defaultEndpointType: 'openai-chat-completions',
    adapterFamily: 'openai-compatible',
    compatibility: 'NOT_VERIFIED'
  }
])

export function getLocalAiTemplate(engineHint: string | undefined): LocalAiTemplate | undefined {
  return LOCAL_AI_TEMPLATES.find((template) => template.id === engineHint)
}

export const LOCAL_AI_AUTH_MODE_LABELS: Record<LocalAiAuthContract['mode'], string> = {
  none: 'localAi.auth.mode.none',
  bearer: 'localAi.auth.mode.bearer',
  custom_header: 'localAi.auth.mode.custom_header'
}

/** Resolve effective timeouts with OD-03 defaults for any omitted field. */
export function resolveLocalAiTimeouts(overrides?: Partial<TransportTimeouts>): TransportTimeouts {
  return {
    connectMs: overrides?.connectMs ?? LOCAL_AI_DEFAULT_TIMEOUTS.connectMs,
    firstByteMs: overrides?.firstByteMs ?? LOCAL_AI_DEFAULT_TIMEOUTS.firstByteMs,
    idleMs: overrides?.idleMs ?? LOCAL_AI_DEFAULT_TIMEOUTS.idleMs,
    totalMs: overrides?.totalMs ?? LOCAL_AI_DEFAULT_TIMEOUTS.totalMs,
    discoveryMs: overrides?.discoveryMs ?? LOCAL_AI_DEFAULT_TIMEOUTS.discoveryMs
  }
}
