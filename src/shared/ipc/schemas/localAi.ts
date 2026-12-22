import * as z from 'zod'

import {
  LOCAL_AI_CAPABILITIES,
  LOCAL_AI_CAPABILITY_STATES,
  LocalAiCapabilityEvidenceSchema,
  LocalAiCapabilityEvidenceSourceSchema,
  LocalAiCapabilitySchema,
  LocalAiErrorSchema,
  TransportTimeoutsSchema
} from '@shared/data/types/localAiContract'
import { NetworkPolicyDecisionSchema, NetworkTransportClassSchema } from '@shared/data/types/networkPolicy'
import { LocalAiEngineHintSchema } from '@shared/data/types/provider'

import { defineRoute } from '../define'

const localAiAuthInputSchema = z.object({
  mode: z.enum(['none', 'bearer', 'custom_header']),
  /** Sent in-memory only for probe/test/save; never persisted in plaintext nor returned. */
  secret: z.string().max(8192).optional(),
  headerName: z.string().min(1).max(128).optional(),
  prefix: z.string().max(64).optional()
})

const capabilityDeclarationSchema = z.object({
  capability: LocalAiCapabilitySchema,
  state: z.enum(LOCAL_AI_CAPABILITY_STATES),
  value: z.unknown().optional(),
  source: LocalAiCapabilityEvidenceSourceSchema,
  note: z.string().min(1).max(500).optional()
})

const modelDescriptorSchema = z.object({
  wireModelId: z.string().min(1).max(512),
  displayName: z.string().max(512).optional(),
  contextWindow: z.number().int().positive().optional(),
  supportsStreaming: z.boolean().optional(),
  inputModalities: z.array(z.string().max(64)).max(16).optional(),
  outputModalities: z.array(z.string().max(64)).max(16).optional(),
  capabilities: z.array(capabilityDeclarationSchema).max(32).optional(),
  metadataVersion: z.string().max(128).optional()
})

const localAiEndpointTypeSchema = z.enum([
  'openai-chat-completions',
  'ollama-chat',
  'openai-responses',
  'anthropic-messages'
])

const localAiFlagsSchema = z.object({
  master: z.boolean(),
  wizard: z.boolean(),
  diagnostics: z.boolean(),
  capabilityProbes: z.boolean(),
  chatsyHomeMigration: z.boolean(),
  legacyChatsyHomeSeed: z.boolean()
})

const migrationInspectionSchema = z.object({
  exists: z.boolean(),
  classification: z.enum(['AUSENTE', 'PRISTINE_SEED', 'CUSTOM_OR_REFERENCED', 'AMBIGUA']),
  alreadyMigrated: z.boolean(),
  errorCode: z.string().max(64).optional()
})

const migrationReportSchema = z.object({
  classification: z.enum(['AUSENTE', 'PRISTINE_SEED', 'CUSTOM_OR_REFERENCED', 'AMBIGUA']),
  migrated: z.boolean(),
  idempotent: z.boolean(),
  providerId: z.string().optional(),
  disabledPristine: z.boolean().optional(),
  snapshotWritten: z.boolean().optional(),
  errorCode: z.string().max(64).optional()
})

const negativeResultSchema = z.object({
  ok: z.literal(false),
  error: LocalAiErrorSchema,
  origin: z.string().optional(),
  transportClass: NetworkTransportClassSchema.optional(),
  decision: NetworkPolicyDecisionSchema.optional()
})

export const localAiRequestSchemas = {
  'local_ai.status': defineRoute({
    input: z.void(),
    output: z.object({
      flags: localAiFlagsSchema,
      migration: z.object({
        enabled: z.boolean(),
        inspection: migrationInspectionSchema
      })
    })
  }),
  'local_ai.classify_endpoint': defineRoute({
    input: z.object({ baseUrl: z.string().min(1).max(2048) }),
    output: z.union([
      z.object({
        ok: z.literal(true),
        origin: z.string().min(1),
        transportClass: NetworkTransportClassSchema,
        decision: NetworkPolicyDecisionSchema
      }),
      z.object({
        ok: z.literal(false),
        error: LocalAiErrorSchema
      })
    ])
  }),
  'local_ai.probe': defineRoute({
    input: z.object({
      baseUrl: z.string().min(1).max(2048),
      engineHint: LocalAiEngineHintSchema.optional(),
      auth: localAiAuthInputSchema,
      timeouts: TransportTimeoutsSchema.partial().optional(),
      consentPrivateNetwork: z.boolean().optional(),
      /** Optional existing provider whose stored key may be used in-memory for the probe. */
      existingProviderId: z.string().min(1).max(128).optional()
    }),
    output: z.union([
      z.object({
        ok: z.literal(true),
        origin: z.string().min(1),
        transportClass: NetworkTransportClassSchema,
        decision: NetworkPolicyDecisionSchema,
        latencyMs: z.number().nonnegative(),
        models: z.array(modelDescriptorSchema),
        /** Single-use, short-lived authorization to bind a matching stored key to this origin. */
        credentialOriginAuthorization: z.string().min(1).max(512).optional(),
        protocolCandidates: z.array(
          z.object({
            protocol: localAiEndpointTypeSchema,
            state: z.enum(['VERIFIED', 'DECLARED', 'UNSUPPORTED', 'UNKNOWN', 'NOT_TESTED']),
            note: z.string().max(300).optional()
          })
        )
      }),
      negativeResultSchema
    ])
  }),
  'local_ai.test_generation': defineRoute({
    input: z.object({
      baseUrl: z.string().min(1).max(2048),
      engineHint: LocalAiEngineHintSchema.optional(),
      endpointType: localAiEndpointTypeSchema,
      modelId: z.string().min(1).max(512),
      auth: localAiAuthInputSchema,
      timeouts: TransportTimeoutsSchema.partial().optional(),
      consentPrivateNetwork: z.boolean().optional(),
      consentRemoteCost: z.boolean().optional(),
      stream: z.boolean().optional(),
      existingProviderId: z.string().min(1).max(128).optional()
    }),
    output: z.union([
      z.object({
        ok: z.literal(true),
        completed: z.boolean(),
        streamingObserved: z.boolean(),
        latencyMs: z.number().nonnegative(),
        origin: z.string().min(1),
        transportClass: NetworkTransportClassSchema,
        decision: NetworkPolicyDecisionSchema,
        /** Single-use, short-lived receipt issued by main only when completed. */
        generationReceipt: z.string().min(1).max(256).optional(),
        /** Single-use, short-lived authorization to bind a matching stored key to this origin. */
        credentialOriginAuthorization: z.string().min(1).max(512).optional()
      }),
      negativeResultSchema
    ])
  }),
  'local_ai.save_provider': defineRoute({
    input: z.object({
      name: z.string().trim().min(1).max(120),
      engineHint: LocalAiEngineHintSchema.optional(),
      endpointType: localAiEndpointTypeSchema,
      adapterFamily: z.string().min(1).max(64).optional(),
      baseUrl: z.string().min(1).max(2048),
      auth: localAiAuthInputSchema,
      timeouts: TransportTimeoutsSchema.partial().optional(),
      localOnly: z.boolean().optional(),
      networkConsent: z.boolean().optional(),
      models: z.array(modelDescriptorSchema).min(1).max(200),
      /** Main-issued receipt from `local_ai.test_generation`; never renderer claims. */
      generationReceipt: z.string().min(1).max(256).optional(),
      enabled: z.boolean().optional()
    }),
    output: z.union([
      z.object({
        ok: z.literal(true),
        providerId: z.string().min(1),
        models: z.array(z.string()),
        evidenceCount: z.number().int().nonnegative()
      }),
      z.object({
        ok: z.literal(false),
        error: LocalAiErrorSchema
      })
    ])
  }),
  'local_ai.list_capability_evidence': defineRoute({
    input: z.object({
      providerId: z.string().min(1).max(128).optional(),
      modelId: z.string().min(1).max(512).optional(),
      includeSuperseded: z.boolean().optional()
    }),
    output: z.object({ evidence: z.array(LocalAiCapabilityEvidenceSchema) })
  }),
  'local_ai.migration_status': defineRoute({
    input: z.void(),
    output: z.object({
      enabled: z.boolean(),
      inspection: migrationInspectionSchema
    })
  }),
  'local_ai.migration_run': defineRoute({
    input: z.object({ confirm: z.literal(true) }),
    output: migrationReportSchema
  })
} as const

export const LOCAL_AI_CAPABILITY_KEYS = LOCAL_AI_CAPABILITIES
export type LocalAiAuthInputDto = z.infer<typeof localAiAuthInputSchema>
export type LocalAiModelDescriptorDto = z.infer<typeof modelDescriptorSchema>
export type LocalAiEndpointTypeDto = z.infer<typeof localAiEndpointTypeSchema>
