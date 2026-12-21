import * as z from 'zod'

import {
  NETWORK_TRANSPORT_CLASSES,
  NetworkTransportClassSchema,
  type NetworkTransportClass,
  SanitizedHttpOriginSchema
} from './networkPolicy'

export const LOCAL_AI_CONTRACT_VERSION = 1 as const

export const LOCAL_AI_CONTRACT_VERSION_TAG = `local-ai-contract/v${LOCAL_AI_CONTRACT_VERSION}` as const

export const LOCAL_AI_IPC_NAMESPACE = 'local_ai' as const

export const LOCAL_AI_CAPABILITY_EVIDENCE_MIGRATION_INDEX = 63 as const

export const LOCAL_AI_FEATURE_FLAGS = {
  master: 'feature.local_ai.enabled',
  wizard: 'feature.local_ai.wizard.enabled',
  diagnostics: 'feature.local_ai.diagnostics.enabled',
  capabilityProbes: 'feature.local_ai.capability_probes.enabled',
  chatsyHomeMigration: 'feature.local_ai.chatsy_home_migration.enabled',
  legacyChatsyHomeSeed: 'feature.chatsy_home.legacy_seed.enabled'
} as const

export type LocalAiFeatureFlag = (typeof LOCAL_AI_FEATURE_FLAGS)[keyof typeof LOCAL_AI_FEATURE_FLAGS]

export const LOCAL_AI_FEATURE_FLAG_DEFAULTS: Readonly<Record<LocalAiFeatureFlag, false>> = Object.freeze({
  [LOCAL_AI_FEATURE_FLAGS.master]: false,
  [LOCAL_AI_FEATURE_FLAGS.wizard]: false,
  [LOCAL_AI_FEATURE_FLAGS.diagnostics]: false,
  [LOCAL_AI_FEATURE_FLAGS.capabilityProbes]: false,
  [LOCAL_AI_FEATURE_FLAGS.chatsyHomeMigration]: false,
  [LOCAL_AI_FEATURE_FLAGS.legacyChatsyHomeSeed]: false
})

export const LocalAiTransportClassSchema = NetworkTransportClassSchema

export const LOCAL_AI_TRANSPORT_CLASSES = NETWORK_TRANSPORT_CLASSES

export type LocalAiTransportClass = NetworkTransportClass

export const TRANSPORT_TIMEOUT_FIELDS = ['connectMs', 'firstByteMs', 'idleMs', 'totalMs', 'discoveryMs'] as const

export const TransportTimeoutsSchema = z.strictObject({
  connectMs: z.number().int().positive(),
  firstByteMs: z.number().int().positive(),
  idleMs: z.number().int().positive(),
  totalMs: z.number().int().positive(),
  discoveryMs: z.number().int().positive()
})

export type TransportTimeouts = z.infer<typeof TransportTimeoutsSchema>

export const LOCAL_AI_CAPABILITIES = [
  'chat',
  'streaming',
  'reasoning',
  'tool_calling',
  'structured_output',
  'vision',
  'embeddings',
  'context_window',
  'multimodality'
] as const

export const LocalAiCapabilitySchema = z.enum(LOCAL_AI_CAPABILITIES)

export type LocalAiCapability = z.infer<typeof LocalAiCapabilitySchema>

export const LOCAL_AI_CAPABILITY_STATES = ['VERIFIED', 'DECLARED', 'UNSUPPORTED', 'UNKNOWN', 'NOT_TESTED'] as const

export const LocalAiCapabilityStateSchema = z.enum(LOCAL_AI_CAPABILITY_STATES)

export type LocalAiCapabilityState = z.infer<typeof LocalAiCapabilityStateSchema>

export const LOCAL_AI_CAPABILITY_EVIDENCE_SOURCES = [
  'probe',
  'operator_declared',
  'provider_metadata',
  'registry_declared',
  'legacy_unverified'
] as const

export const LocalAiCapabilityEvidenceSourceSchema = z.enum(LOCAL_AI_CAPABILITY_EVIDENCE_SOURCES)

export type LocalAiCapabilityEvidenceSource = z.infer<typeof LocalAiCapabilityEvidenceSourceSchema>

export const LocalAiCapabilityEvidenceSchema = z
  .strictObject({
    evidenceId: z.string().min(1),
    providerId: z.string().min(1),
    modelId: z.string().min(1),
    capability: LocalAiCapabilitySchema,
    state: LocalAiCapabilityStateSchema,
    value: z.unknown().optional(),
    source: LocalAiCapabilityEvidenceSourceSchema,
    probeId: z.string().min(1).optional(),
    probeVersion: z.string().min(1).optional(),
    testedAt: z.iso.datetime().optional(),
    endpointFingerprint: z
      .string()
      .min(1)
      .refine((value) => !value.includes('://'), {
        message: 'endpointFingerprint must be sanitized and must not contain a URL'
      })
      .optional(),
    note: z.string().min(1).optional()
  })
  .superRefine((evidence, context) => {
    if (evidence.state === 'VERIFIED' && (evidence.source !== 'probe' || !evidence.probeId || !evidence.testedAt)) {
      context.addIssue({
        code: 'custom',
        message: 'VERIFIED evidence requires source=probe, probeId and testedAt'
      })
    }
    if (evidence.state === 'UNKNOWN' && !evidence.note) {
      context.addIssue({
        code: 'custom',
        message: 'UNKNOWN evidence requires a sanitized note explaining the reason'
      })
    }
  })

export type LocalAiCapabilityEvidence = z.infer<typeof LocalAiCapabilityEvidenceSchema>

export const LOCAL_AI_AUTH_MODES = ['none', 'bearer', 'custom_header'] as const

export const LocalAiAuthModeSchema = z.enum(LOCAL_AI_AUTH_MODES)

export type LocalAiAuthMode = z.infer<typeof LocalAiAuthModeSchema>

export const LocalAiAuthContractSchema = z
  .strictObject({
    mode: LocalAiAuthModeSchema,
    headerName: z.string().min(1).optional(),
    prefix: z.string().optional()
  })
  .superRefine((auth, context) => {
    if (auth.mode === 'none' && (auth.headerName !== undefined || auth.prefix !== undefined)) {
      context.addIssue({ code: 'custom', message: 'none mode must not declare headerName or prefix' })
    }
    if (auth.mode === 'bearer' && (auth.headerName !== undefined || auth.prefix !== undefined)) {
      context.addIssue({ code: 'custom', message: 'bearer mode uses the canonical Authorization header' })
    }
    if (auth.mode === 'custom_header' && (auth.headerName === undefined || auth.prefix === undefined)) {
      context.addIssue({ code: 'custom', message: 'custom_header mode requires headerName and prefix' })
    }
  })

export type LocalAiAuthContract = z.infer<typeof LocalAiAuthContractSchema>

export interface LocalAiAuthConfigMapping {
  none: { type: 'api-key'; required: false }
  bearer: { type: 'api-key'; required: true; headerName: 'Authorization'; prefix: 'Bearer ' }
  custom_header: { type: 'api-key'; required: true; headerName: string; prefix: string }
}

export const LOCAL_AI_ERROR_CODES = [
  'POLICY_BLOCKED',
  'DNS_FAILURE',
  'DNS_BLOCKED',
  'CONNECTION_REFUSED',
  'TLS_ERROR',
  'TIMEOUT_CONNECT',
  'TIMEOUT_FIRST_BYTE',
  'TIMEOUT_IDLE',
  'TIMEOUT_TOTAL',
  'TIMEOUT_DISCOVERY',
  'AUTH_REQUIRED',
  'AUTH_FAILED',
  'HTTP_STATUS',
  'INVALID_RESPONSE',
  'PROTOCOL_MISMATCH',
  'UNSUPPORTED_CAPABILITY',
  'REDIRECT_BLOCKED',
  'SIZE_LIMIT',
  'CANCELLED',
  'UNKNOWN'
] as const

export const LocalAiErrorCodeSchema = z.enum(LOCAL_AI_ERROR_CODES)

export type LocalAiErrorCode = z.infer<typeof LocalAiErrorCodeSchema>

export const LOCAL_AI_ERROR_PHASES = [
  'policy',
  'dns',
  'connect',
  'tls',
  'http',
  'auth',
  'protocol',
  'stream',
  'capability',
  'cancelled',
  'unknown'
] as const

export const LocalAiErrorPhaseSchema = z.enum(LOCAL_AI_ERROR_PHASES)

export type LocalAiErrorPhase = z.infer<typeof LocalAiErrorPhaseSchema>

export const LocalAiErrorSchema = z.strictObject({
  code: LocalAiErrorCodeSchema,
  phase: LocalAiErrorPhaseSchema,
  message: z.string().min(1).optional(),
  retriable: z.boolean().optional()
})

export type LocalAiError = z.infer<typeof LocalAiErrorSchema>

export const LocalAiEndpointOriginSchema = SanitizedHttpOriginSchema
