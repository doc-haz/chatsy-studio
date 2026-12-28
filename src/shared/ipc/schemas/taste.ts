import * as z from 'zod'

import {
  TasteConflictV1Schema,
  TasteHistoryEntryV1Schema,
  TasteMemoryKeySchema,
  TasteMemoryKindSchema,
  TasteMemoryRecordV1Schema,
  TasteMemoryTextSchema,
  TastePortableEnvelopeV1Schema,
  TastePreferenceRecordV1Schema,
  TasteScopeRefSchema
} from '@shared/data/types/taste'
import { ProviderAttemptFactV1Schema } from '@shared/data/types/universalRegistry'

import { defineRoute } from '../define'

const TasteStatusSchema = z.strictObject({
  enabled: z.boolean(),
  unlocked: z.boolean(),
  spaceId: z.string().nullable(),
  revision: z.number().int().nullable(),
  preferenceCount: z.number().int().nonnegative(),
  candidateCount: z.number().int().nonnegative(),
  conflictCount: z.number().int().nonnegative(),
  memoryCount: z.number().int().nonnegative(),
  memoryCandidateCount: z.number().int().nonnegative(),
  tombstoneCount: z.number().int().nonnegative()
})

const TasteImportSummarySchema = z.strictObject({
  imported: z.number().int().nonnegative(),
  conflicts: z.number().int().nonnegative(),
  ignored: z.number().int().nonnegative(),
  revision: z.number().int().nonnegative()
})

export const tasteRequestSchemas = {
  'taste.status': defineRoute({
    input: z.void(),
    output: TasteStatusSchema
  }),
  'taste.list_preferences': defineRoute({
    input: z.strictObject({ includeRevoked: z.boolean() }),
    output: z.array(TastePreferenceRecordV1Schema)
  }),
  'taste.list_candidates': defineRoute({
    input: z.void(),
    output: z.array(TastePreferenceRecordV1Schema)
  }),
  'taste.list_history': defineRoute({
    input: z.strictObject({ limit: z.number().int().positive().max(500) }),
    output: z.array(TasteHistoryEntryV1Schema)
  }),
  'taste.list_conflicts': defineRoute({
    input: z.void(),
    output: z.array(TasteConflictV1Schema)
  }),
  'taste.list_receipts': defineRoute({
    input: z.strictObject({ limit: z.number().int().positive().max(500) }),
    output: z.array(ProviderAttemptFactV1Schema)
  }),
  'taste.set_preference': defineRoute({
    input: z.strictObject({
      facet: z.string().min(1),
      scope: TasteScopeRefSchema,
      value: z.unknown(),
      source: z.enum(['owner_explicit', 'owner_correction']),
      confidence: z.number().min(0).max(1).optional()
    }),
    output: TastePreferenceRecordV1Schema
  }),
  'taste.confirm_candidate': defineRoute({
    input: z.strictObject({ preferenceId: z.string().min(1) }),
    output: TastePreferenceRecordV1Schema
  }),
  'taste.revoke_preference': defineRoute({
    input: z.strictObject({ preferenceId: z.string().min(1), reason: z.string().min(1).optional() }),
    output: TastePreferenceRecordV1Schema
  }),
  'taste.resolve_conflict': defineRoute({
    input: z.strictObject({ conflictId: z.string().min(1), resolution: z.string().min(1) }),
    output: TasteConflictV1Schema
  }),
  'taste.export': defineRoute({
    input: z.strictObject({ transferPassword: z.string().min(12) }),
    output: TastePortableEnvelopeV1Schema
  }),
  'taste.import': defineRoute({
    input: z.strictObject({
      envelope: TastePortableEnvelopeV1Schema,
      transferPassword: z.string().min(12),
      mode: z.literal('merge')
    }),
    output: TasteImportSummarySchema
  }),
  'taste.list_memories': defineRoute({
    input: z.strictObject({
      includeInactive: z.boolean().optional(),
      query: z.string().max(500).optional()
    }),
    output: z.array(TasteMemoryRecordV1Schema)
  }),
  'taste.remember_memory': defineRoute({
    input: z.strictObject({
      kind: TasteMemoryKindSchema,
      key: TasteMemoryKeySchema,
      text: TasteMemoryTextSchema,
      scope: TasteScopeRefSchema,
      source: z.enum(['panel', 'chat', 'tool']).optional(),
      confidence: z.number().min(0).max(1).optional()
    }),
    output: TasteMemoryRecordV1Schema
  }),
  'taste.update_memory': defineRoute({
    input: z.strictObject({
      memoryId: z.string().min(1),
      kind: TasteMemoryKindSchema.optional(),
      key: TasteMemoryKeySchema.optional(),
      text: TasteMemoryTextSchema,
      scope: TasteScopeRefSchema.optional()
    }),
    output: TasteMemoryRecordV1Schema
  }),
  'taste.revoke_memory': defineRoute({
    input: z.strictObject({ memoryId: z.string().min(1), reason: z.string().min(1).optional() }),
    output: TasteMemoryRecordV1Schema
  }),
  'taste.restore_memory': defineRoute({
    input: z.strictObject({ memoryId: z.string().min(1) }),
    output: TasteMemoryRecordV1Schema
  }),
  'taste.delete_memory': defineRoute({
    input: z.strictObject({ memoryId: z.string().min(1), reason: z.string().min(1).optional() }),
    output: z.strictObject({ memoryId: z.string().min(1), deleted: z.literal(true) })
  }),
  'taste.list_memory_candidates': defineRoute({
    input: z.void(),
    output: z.array(TasteMemoryRecordV1Schema)
  }),
  'taste.confirm_memory_candidate': defineRoute({
    input: z.strictObject({ memoryId: z.string().min(1) }),
    output: TasteMemoryRecordV1Schema
  }),
  'taste.reject_memory_candidate': defineRoute({
    input: z.strictObject({ memoryId: z.string().min(1) }),
    output: TasteMemoryRecordV1Schema
  })
} as const
