import type { LocalAiCapability, LocalAiCapabilityState } from '@shared/data/types/localAiContract'
import type { NetworkPolicyDecision, NetworkTransportClass } from '@shared/data/types/networkPolicy'
import type { LocalAiEndpointTypeDto } from '@shared/ipc/schemas/localAi'

export const TRANSPORT_LABEL_KEYS: Record<NetworkTransportClass, string> = {
  same_device: 'localAi.transport.same_device',
  lan: 'localAi.transport.lan',
  remote: 'localAi.transport.remote',
  unknown: 'localAi.transport.unknown'
}

export const DECISION_LABEL_KEYS: Record<NetworkPolicyDecision, string> = {
  allowed_loopback: 'localAi.decision.allowed_loopback',
  allowed_granted_origin: 'localAi.decision.allowed_granted_origin',
  requires_user_consent: 'localAi.decision.requires_user_consent',
  blocked_unsupported_scheme: 'localAi.decision.blocked_unsupported_scheme',
  blocked_embedded_credentials: 'localAi.decision.blocked_embedded_credentials',
  blocked_metadata: 'localAi.decision.blocked_metadata',
  blocked_private_network: 'localAi.decision.blocked_private_network',
  blocked_remote_http: 'localAi.decision.blocked_remote_http',
  blocked_dns_rebinding: 'localAi.decision.blocked_dns_rebinding',
  blocked_redirect: 'localAi.decision.blocked_redirect'
}

export const AUTH_MODE_LABEL_KEYS = {
  none: 'localAi.auth.mode.none',
  bearer: 'localAi.auth.mode.bearer',
  custom_header: 'localAi.auth.mode.custom_header'
} as const

export const CAPABILITY_LABEL_KEYS: Record<LocalAiCapability, string> = {
  chat: 'localAi.capabilities.chat',
  streaming: 'localAi.capabilities.streaming',
  reasoning: 'localAi.capabilities.reasoning',
  tool_calling: 'localAi.capabilities.tool_calling',
  structured_output: 'localAi.capabilities.structured_output',
  vision: 'localAi.capabilities.vision',
  embeddings: 'localAi.capabilities.embeddings',
  context_window: 'localAi.capabilities.context_window',
  multimodality: 'localAi.capabilities.multimodality'
}

export const CAPABILITY_STATE_LABEL_KEYS: Record<LocalAiCapabilityState, string> = {
  VERIFIED: 'localAi.capabilityState.VERIFIED',
  DECLARED: 'localAi.capabilityState.DECLARED',
  UNSUPPORTED: 'localAi.capabilityState.UNSUPPORTED',
  UNKNOWN: 'localAi.capabilityState.UNKNOWN',
  NOT_TESTED: 'localAi.capabilityState.NOT_TESTED'
}

export const PROTOCOL_LABEL_KEYS: Record<LocalAiEndpointTypeDto, string> = {
  'openai-chat-completions': 'localAi.wizard.protocol.protocols.openai-chat-completions',
  'ollama-chat': 'localAi.wizard.protocol.protocols.ollama-chat',
  'openai-responses': 'localAi.wizard.protocol.protocols.openai-responses',
  'anthropic-messages': 'localAi.wizard.protocol.protocols.anthropic-messages'
}

export const TIMEOUT_FIELD_LABEL_KEYS = {
  connectMs: 'localAi.timeouts.field.connectMs',
  firstByteMs: 'localAi.timeouts.field.firstByteMs',
  idleMs: 'localAi.timeouts.field.idleMs',
  totalMs: 'localAi.timeouts.field.totalMs',
  discoveryMs: 'localAi.timeouts.field.discoveryMs'
} as const

export const WIZARD_STEP_TITLE_KEYS = [
  'localAi.wizard.steps.1.title',
  'localAi.wizard.steps.2.title',
  'localAi.wizard.steps.3.title',
  'localAi.wizard.steps.4.title',
  'localAi.wizard.steps.5.title',
  'localAi.wizard.steps.6.title',
  'localAi.wizard.steps.7.title',
  'localAi.wizard.steps.8.title',
  'localAi.wizard.steps.9.title',
  'localAi.wizard.steps.10.title'
] as const

export const WIZARD_STEP_DESCRIPTION_KEYS = [
  'localAi.wizard.steps.1.description',
  'localAi.wizard.steps.2.description',
  'localAi.wizard.steps.3.description',
  'localAi.wizard.steps.4.description',
  'localAi.wizard.steps.5.description',
  'localAi.wizard.steps.6.description',
  'localAi.wizard.steps.7.description',
  'localAi.wizard.steps.8.description',
  'localAi.wizard.steps.9.description',
  'localAi.wizard.steps.10.description'
] as const

export const ERROR_CODE_KEYS = {
  POLICY_BLOCKED: 'localAi.errors.POLICY_BLOCKED',
  DNS_FAILURE: 'localAi.errors.DNS_FAILURE',
  DNS_BLOCKED: 'localAi.errors.DNS_BLOCKED',
  CONNECTION_REFUSED: 'localAi.errors.CONNECTION_REFUSED',
  TLS_ERROR: 'localAi.errors.TLS_ERROR',
  TIMEOUT_CONNECT: 'localAi.errors.TIMEOUT_CONNECT',
  TIMEOUT_FIRST_BYTE: 'localAi.errors.TIMEOUT_FIRST_BYTE',
  TIMEOUT_IDLE: 'localAi.errors.TIMEOUT_IDLE',
  TIMEOUT_TOTAL: 'localAi.errors.TIMEOUT_TOTAL',
  TIMEOUT_DISCOVERY: 'localAi.errors.TIMEOUT_DISCOVERY',
  AUTH_REQUIRED: 'localAi.errors.AUTH_REQUIRED',
  AUTH_FAILED: 'localAi.errors.AUTH_FAILED',
  HTTP_STATUS: 'localAi.errors.HTTP_STATUS',
  INVALID_RESPONSE: 'localAi.errors.INVALID_RESPONSE',
  PROTOCOL_MISMATCH: 'localAi.errors.PROTOCOL_MISMATCH',
  UNSUPPORTED_CAPABILITY: 'localAi.errors.UNSUPPORTED_CAPABILITY',
  REDIRECT_BLOCKED: 'localAi.errors.REDIRECT_BLOCKED',
  SIZE_LIMIT: 'localAi.errors.SIZE_LIMIT',
  CANCELLED: 'localAi.errors.CANCELLED',
  UNKNOWN: 'localAi.errors.UNKNOWN'
} as const
