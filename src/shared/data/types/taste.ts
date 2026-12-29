import * as z from 'zod'

import { claimSchema } from './universalRegistry'

export const TASTE_CONTRACT_VERSION = 1 as const

export const TASTE_IPC_NAMESPACE = 'taste' as const

export const TASTE_FEATURE_FLAGS = {
  engine: 'taste.engine.enabled',
  learning: 'taste.learning.enabled',
  registry: 'taste.registry.enabled',
  memoryAutoLearn: 'taste.memory.autolearn.enabled',
  performance: 'taste.performance.enabled',
  clinical: 'taste.clinical.enabled',
  autoactivate: 'taste.autoactivate.enabled',
  syncDrive: 'taste.sync.drive.enabled',
  syncOneDrive: 'taste.sync.onedrive.enabled'
} as const

export type TasteFeatureFlag = (typeof TASTE_FEATURE_FLAGS)[keyof typeof TASTE_FEATURE_FLAGS]

export const TASTE_FEATURE_FLAG_DEFAULTS: Readonly<Record<TasteFeatureFlag, false>> = Object.freeze({
  [TASTE_FEATURE_FLAGS.engine]: false,
  [TASTE_FEATURE_FLAGS.learning]: false,
  [TASTE_FEATURE_FLAGS.registry]: false,
  [TASTE_FEATURE_FLAGS.memoryAutoLearn]: false,
  [TASTE_FEATURE_FLAGS.performance]: false,
  [TASTE_FEATURE_FLAGS.clinical]: false,
  [TASTE_FEATURE_FLAGS.autoactivate]: false,
  [TASTE_FEATURE_FLAGS.syncDrive]: false,
  [TASTE_FEATURE_FLAGS.syncOneDrive]: false
})

export const TASTE_GLOBAL_LANGUAGE_PREFERENCE = null

export const TASTE_OWNER_SPACE_INITIAL_LANGUAGE = 'es-MX'

export const TASTE_CLINICAL_P2_ENABLED_DEFAULT = false

export const TASTE_KNOWLEDGE_AUTOAPPLY_DEFAULT = false

export const TASTE_DATA_CLASSES = [
  'user_preference',
  'personal_memory',
  'performance_metric',
  'clinical_knowledge'
] as const

export const TasteDataClassSchema = z.enum(TASTE_DATA_CLASSES)

export type TasteDataClass = z.infer<typeof TasteDataClassSchema>

export const TASTE_SCOPE_TYPES = ['global', 'project', 'assistant', 'agent', 'task'] as const

export const TasteScopeTypeSchema = z.enum(TASTE_SCOPE_TYPES)

export type TasteScopeType = z.infer<typeof TasteScopeTypeSchema>

export const TASTE_CORE_FACETS = [
  'language',
  'response_style',
  'formatting',
  'verbosity',
  'code_style',
  'explanation_depth'
] as const

export const TasteFacetIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z][a-z0-9_.-]*$/)

export type TasteFacetId = z.infer<typeof TasteFacetIdSchema>

export const TASTE_PREFERENCE_STATUSES = ['active', 'proposed', 'revoked'] as const

export const TastePreferenceStatusSchema = z.enum(TASTE_PREFERENCE_STATUSES)

export const TASTE_PREFERENCE_PROVENANCE = [
  'owner_explicit',
  'owner_correction',
  'conversation_candidate',
  'migration',
  'imported'
] as const

export const TastePreferenceProvenanceSchema = z.enum(TASTE_PREFERENCE_PROVENANCE)

export const TasteScopeRefSchema = z.strictObject({
  type: TasteScopeTypeSchema,
  id: z.string().min(1).nullable()
})

export type TasteScopeRef = z.infer<typeof TasteScopeRefSchema>

export const TastePreferenceRecordV1Schema = z.strictObject({
  preferenceId: z.string().min(1),
  facet: TasteFacetIdSchema,
  scope: TasteScopeRefSchema,
  value: z.unknown(),
  confidence: z.number().min(0).max(1),
  provenance: TastePreferenceProvenanceSchema,
  status: TastePreferenceStatusSchema,
  revision: z.number().int().nonnegative(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  dataClass: z.literal('user_preference')
})

export type TastePreferenceRecordV1 = z.infer<typeof TastePreferenceRecordV1Schema>

// ---------------------------------------------------------------------------
// Personal memory (CS-TASTE-002). Personal memory is part of the same encrypted
// TASTE store but stays typed separately from preferences: facts, project
// context, recurring workflows and user instructions have their own record,
// lifecycle and history schemas.
// ---------------------------------------------------------------------------

export const TASTE_MEMORY_KINDS = ['personal_fact', 'project_context', 'workflow', 'user_instruction'] as const

export const TasteMemoryKindSchema = z.enum(TASTE_MEMORY_KINDS)

export type TasteMemoryKind = z.infer<typeof TasteMemoryKindSchema>

export const TASTE_MEMORY_STATUSES = ['active', 'proposed', 'superseded', 'revoked'] as const

export const TasteMemoryStatusSchema = z.enum(TASTE_MEMORY_STATUSES)

export type TasteMemoryStatus = z.infer<typeof TasteMemoryStatusSchema>

export const TASTE_MEMORY_PROVENANCE = [
  'owner_explicit',
  'owner_correction',
  'conversation_candidate',
  'migration',
  'imported'
] as const

export const TasteMemoryProvenanceSchema = z.enum(TASTE_MEMORY_PROVENANCE)

export type TasteMemoryProvenance = z.infer<typeof TasteMemoryProvenanceSchema>

export const TASTE_MEMORY_SOURCES = ['chat', 'panel', 'tool', 'import', 'migration'] as const

export const TasteMemorySourceSchema = z.enum(TASTE_MEMORY_SOURCES)

export type TasteMemorySource = z.infer<typeof TasteMemorySourceSchema>

export const TasteMemoryKeySchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9][a-z0-9_.-]*$/)

export const TasteMemoryTextSchema = z.string().trim().min(1).max(2000)

export const TasteMemoryRecordV1Schema = z.strictObject({
  memoryId: z.string().min(1),
  kind: TasteMemoryKindSchema,
  key: TasteMemoryKeySchema,
  text: TasteMemoryTextSchema,
  scope: TasteScopeRefSchema,
  confidence: z.number().min(0).max(1),
  provenance: TasteMemoryProvenanceSchema,
  status: TasteMemoryStatusSchema,
  revision: z.number().int().nonnegative(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  supersededBy: z.string().min(1).nullable().optional(),
  source: TasteMemorySourceSchema.optional(),
  dataClass: z.literal('personal_memory')
})

export type TasteMemoryRecordV1 = z.infer<typeof TasteMemoryRecordV1Schema>

export const TASTE_MEMORY_HISTORY_ACTIONS = [
  'create',
  'update',
  'supersede',
  'confirm',
  'restore',
  'revoke',
  'delete',
  'import',
  'conflict_resolve'
] as const

export const TasteMemoryHistoryActionSchema = z.enum(TASTE_MEMORY_HISTORY_ACTIONS)

export type TasteMemoryHistoryAction = z.infer<typeof TasteMemoryHistoryActionSchema>

export const TasteMemoryHistoryEntryV1Schema = z.strictObject({
  historyId: z.string().min(1),
  memoryId: z.string().min(1),
  revision: z.number().int().nonnegative(),
  action: TasteMemoryHistoryActionSchema,
  actor: z.enum(['owner', 'system', 'migration']),
  at: z.iso.datetime(),
  contentHash: z.string().min(1),
  note: z.string().min(1).optional()
})

export type TasteMemoryHistoryEntryV1 = z.infer<typeof TasteMemoryHistoryEntryV1Schema>

export const TASTE_TOMBSTONE_REASONS = ['deleted', 'revoked', 'imported', 'category_blocked'] as const

export const TasteTombstoneReasonSchema = z.enum(TASTE_TOMBSTONE_REASONS)

export type TasteTombstoneReason = z.infer<typeof TasteTombstoneReasonSchema>

export const TASTE_TOMBSTONE_SCOPES = ['content', 'category', 'legacy'] as const

export const TasteTombstoneScopeSchema = z.enum(TASTE_TOMBSTONE_SCOPES)

export type TasteTombstoneScope = z.infer<typeof TasteTombstoneScopeSchema>

/**
 * Content-free tombstone for forgotten memories. Contains no readable memory
 * text. `content` blocks the exact normalized content, `category` blocks the
 * whole kind+key+scope slot, and omitted/`legacy` preserves the historical
 * indeterminate slot-level protection of older stores.
 */
export const TasteTombstoneV1Schema = z.strictObject({
  tombstoneId: z.string().min(1),
  kind: TasteMemoryKindSchema,
  key: TasteMemoryKeySchema,
  scope: TasteScopeRefSchema,
  fingerprint: z.string().min(16),
  createdAt: z.iso.datetime(),
  reason: TasteTombstoneReasonSchema,
  scopeKind: TasteTombstoneScopeSchema.optional()
})

export type TasteTombstoneV1 = z.infer<typeof TasteTombstoneV1Schema>

export const TASTE_HISTORY_ACTIONS = ['create', 'update', 'revoke', 'import', 'conflict_resolve'] as const

export const TasteHistoryActionSchema = z.enum(TASTE_HISTORY_ACTIONS)

export const TASTE_HISTORY_ACTORS = ['owner', 'system', 'migration'] as const

export const TasteHistoryActorSchema = z.enum(TASTE_HISTORY_ACTORS)

export const TasteHistoryEntryV1Schema = z.strictObject({
  historyId: z.string().min(1),
  preferenceId: z.string().min(1),
  revision: z.number().int().nonnegative(),
  action: TasteHistoryActionSchema,
  actor: TasteHistoryActorSchema,
  at: z.iso.datetime(),
  contentHash: z.string().min(1),
  note: z.string().min(1).optional()
})

export type TasteHistoryEntryV1 = z.infer<typeof TasteHistoryEntryV1Schema>

export const TASTE_CONFLICT_STATES = ['open', 'resolved', 'dismissed'] as const

export const TasteConflictStateSchema = z.enum(TASTE_CONFLICT_STATES)

export const TasteConflictV1Schema = z.strictObject({
  conflictId: z.string().min(1),
  preferenceIds: z.array(z.string().min(1)).min(2),
  state: TasteConflictStateSchema,
  createdAt: z.iso.datetime(),
  resolvedAt: z.iso.datetime().nullable().optional(),
  resolution: z.string().min(1).optional()
})

export type TasteConflictV1 = z.infer<typeof TasteConflictV1Schema>

export const TasteRevocationV1Schema = z.strictObject({
  revocationId: z.string().min(1),
  preferenceId: z.string().min(1),
  revokedAt: z.iso.datetime(),
  reason: z.string().min(1).optional(),
  epoch: z.number().int().nonnegative()
})

export type TasteRevocationV1 = z.infer<typeof TasteRevocationV1Schema>

export const TASTE_DELIVERY_STATUSES = ['supported', 'unsupported', 'unknown'] as const

export const TasteDeliveryStatusSchema = z.enum(TASTE_DELIVERY_STATUSES)

export type TasteDeliveryStatus = z.infer<typeof TasteDeliveryStatusSchema>

export const ModelContextProfileV1Schema = z.strictObject({
  contextWindow: claimSchema(z.number().int().positive()),
  maxOutputTokens: claimSchema(z.number().int().positive()),
  supportsStreaming: claimSchema(z.boolean()),
  supportsTools: claimSchema(z.boolean()),
  supportsVision: claimSchema(z.boolean()),
  supportsReasoning: claimSchema(z.boolean()),
  supportsStructuredOutput: claimSchema(z.boolean()),
  capabilityContractVersion: z.number().int().positive()
})

export type ModelContextProfileV1 = z.infer<typeof ModelContextProfileV1Schema>

export const TASTE_FORBIDDEN_EXPORT_KEYS = [
  'apikey',
  'api_key',
  'token',
  'secret',
  'password',
  'credential',
  'url',
  'endpoint',
  'providerid',
  'modelid',
  'conversationid',
  'prompt',
  'response',
  'message',
  'messages',
  'content'
] as const

function findForbiddenExportKey(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findForbiddenExportKey(item)
      if (found) return found
    }
    return null
  }
  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      if ((TASTE_FORBIDDEN_EXPORT_KEYS as readonly string[]).includes(key.toLowerCase())) return key
      const found = findForbiddenExportKey(nested)
      if (found) return found
    }
  }
  return null
}

const TasteSealedPayloadSchema = z.strictObject({
  v: z.literal(1),
  iv: z.string().min(1),
  tag: z.string().min(1),
  data: z.string().min(1)
})

export const TasteExportPayloadV1Schema = z
  .strictObject({
    exportedAt: z.iso.datetime(),
    preferences: z.array(TastePreferenceRecordV1Schema),
    history: z.array(TasteHistoryEntryV1Schema),
    conflicts: z.array(TasteConflictV1Schema),
    revocations: z.array(TasteRevocationV1Schema),
    memories: z.array(TasteMemoryRecordV1Schema).optional().default([]),
    memoryHistory: z.array(TasteMemoryHistoryEntryV1Schema).optional().default([]),
    tombstones: z.array(TasteTombstoneV1Schema).optional().default([])
  })
  .superRefine((payload, context) => {
    const forbidden = findForbiddenExportKey(payload)
    if (forbidden) {
      context.addIssue({ code: 'custom', message: `forbidden export key: ${forbidden}` })
    }
  })

export type TasteExportPayloadV1 = z.infer<typeof TasteExportPayloadV1Schema>

export const TasteTransferKdfSchema = z.strictObject({
  algorithm: z.literal('scrypt'),
  version: z.literal(1),
  n: z.number().int().positive(),
  r: z.number().int().positive(),
  p: z.number().int().positive(),
  keylen: z.number().int().positive(),
  salt: z.string().min(1)
})

export const TastePortableEnvelopeV1Schema = z.strictObject({
  format: z.literal('chatsy-taste-portable'),
  version: z.literal(2),
  spaceId: z.string().min(1),
  keyEpoch: z.number().int().positive(),
  objectId: z.string().min(1),
  tskFingerprint: z.string().min(1),
  kdf: TasteTransferKdfSchema,
  keybox: TasteSealedPayloadSchema,
  sealed: TasteSealedPayloadSchema
})

export type TastePortableEnvelopeV1 = z.infer<typeof TastePortableEnvelopeV1Schema>
