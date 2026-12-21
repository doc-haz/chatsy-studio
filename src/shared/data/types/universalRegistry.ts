import * as z from 'zod'

import { NetworkTransportClassSchema, SanitizedHttpOriginSchema } from './networkPolicy'

export const UNIVERSAL_REGISTRY_CONTRACT_VERSION = 1 as const

export const PROVIDER_ATTEMPT_FACT_CONTRACT_VERSION = 1 as const

export const UNIVERSAL_REGISTRY_FIVE_LEVELS = [
  'runtime',
  'access_service',
  'publisher',
  'model',
  'inference_endpoint'
] as const

export type UniversalRegistryLevel = (typeof UNIVERSAL_REGISTRY_FIVE_LEVELS)[number]

export const CLAIM_STATES = ['configured', 'requested', 'provider_reported', 'observed', 'catalog', 'unknown'] as const

export const ClaimStateSchema = z.enum(CLAIM_STATES)

export type ClaimState = z.infer<typeof ClaimStateSchema>

export interface Claim<T> {
  readonly value: T | null
  readonly state: ClaimState
  readonly source?: string
  readonly reason?: string
  readonly capturedAt: string
}

export function claimSchema<T extends z.ZodType>(valueSchema: T) {
  return z
    .strictObject({
      value: valueSchema.nullable(),
      state: ClaimStateSchema,
      source: z.string().min(1).optional(),
      reason: z.string().min(1).optional(),
      capturedAt: z.iso.datetime()
    })
    .superRefine((claim, context) => {
      if (claim.state === 'unknown' && !claim.reason) {
        context.addIssue({ code: 'custom', message: 'unknown claims require a reason' })
      }
    })
}

export function makeUnknownClaim<T>(reason: string): Claim<T> {
  return {
    value: null,
    state: 'unknown',
    reason,
    capturedAt: new Date().toISOString()
  }
}

export const RuntimeRefSchema = z.strictObject({
  runtimeId: z.string().min(1),
  runtimeName: z.string().min(1),
  runtimeVersion: z.string().min(1).optional()
})

export const AccessServiceRefSchema = z.strictObject({
  providerInstanceAlias: z.string().min(1),
  serviceKind: z.string().min(1),
  adapterFamily: z.string().min(1).optional(),
  endpointOrigin: claimSchema(SanitizedHttpOriginSchema),
  networkScope: claimSchema(NetworkTransportClassSchema)
})

export const PublisherRefSchema = z.strictObject({
  publisherId: claimSchema(z.string().min(1)),
  publisherName: claimSchema(z.string().min(1))
})

export const ModelRefSchema = z.strictObject({
  modelId: claimSchema(z.string().min(1)),
  modelRevision: claimSchema(z.string().min(1)),
  modelVariant: claimSchema(z.string().min(1)).optional()
})

export const InferenceEndpointRefSchema = z.strictObject({
  endpointOrigin: claimSchema(SanitizedHttpOriginSchema),
  region: claimSchema(z.string().min(1)).optional(),
  reportedBackend: claimSchema(z.string().min(1)).optional()
})

export const PROVIDER_ATTEMPT_OPERATIONS = ['chat', 'stream', 'embeddings', 'other'] as const

export const ProviderAttemptOperationSchema = z.enum(PROVIDER_ATTEMPT_OPERATIONS)

export type ProviderAttemptOperation = z.infer<typeof ProviderAttemptOperationSchema>

export const PROVIDER_ATTEMPT_OUTCOMES = ['success', 'failure', 'cancelled'] as const

export const ProviderAttemptOutcomeSchema = z.enum(PROVIDER_ATTEMPT_OUTCOMES)

export type ProviderAttemptOutcome = z.infer<typeof ProviderAttemptOutcomeSchema>

export const ProviderAttemptUsageSchema = z.strictObject({
  inputTokens: z.number().int().nonnegative().optional(),
  outputTokens: z.number().int().nonnegative().optional(),
  cachedInputTokens: z.number().int().nonnegative().optional(),
  costUsd: z.number().nonnegative().optional()
})

export const ProviderAttemptReasoningSchema = z.strictObject({
  requested: claimSchema(z.boolean()),
  resolved: claimSchema(z.boolean())
})

export const ProviderAttemptFactV1Schema = z.strictObject({
  factId: z.string().min(1),
  attemptId: z.string().min(1),
  parentRequestId: z.string().min(1).nullable().optional(),
  createdAt: z.iso.datetime(),
  startedAt: z.iso.datetime().nullable().optional(),
  endedAt: z.iso.datetime().nullable().optional(),
  runtime: RuntimeRefSchema,
  accessService: AccessServiceRefSchema,
  publisher: PublisherRefSchema,
  model: ModelRefSchema,
  inferenceEndpoint: InferenceEndpointRefSchema,
  operation: ProviderAttemptOperationSchema,
  outcome: ProviderAttemptOutcomeSchema,
  errorCode: z.string().min(1).optional(),
  usage: ProviderAttemptUsageSchema.optional(),
  reasoning: ProviderAttemptReasoningSchema.optional(),
  contentCaptured: z.literal(false)
})

export type ProviderAttemptFactV1 = z.infer<typeof ProviderAttemptFactV1Schema>
