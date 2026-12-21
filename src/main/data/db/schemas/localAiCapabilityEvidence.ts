/**
 * LOCAL AI capability evidence (MISIÓN 022 — índice de migración reservado 0063).
 *
 * Append-only evidence rows are keyed by opaque IDs and sanitized endpoint
 * fingerprints. They never store prompts, response bodies, tokens or raw URLs.
 * Older evidence for the same (providerId, modelId, capability) is superseded
 * with `supersededAt` instead of being deleted.
 */
import { index, sqliteTable, text } from 'drizzle-orm/sqlite-core'

import { createUpdateTimestamps } from './_columnHelpers'

export const localAiCapabilityEvidenceTable = sqliteTable(
  'local_ai_capability_evidence',
  {
    evidenceId: text().primaryKey(),
    providerId: text().notNull(),
    modelId: text().notNull(),
    capability: text().notNull(),
    state: text().notNull(),
    value: text({ mode: 'json' }).$type<unknown>(),
    source: text().notNull(),
    probeId: text(),
    probeVersion: text(),
    testedAt: text(),
    endpointFingerprint: text(),
    note: text(),
    supersededAt: text(),
    ...createUpdateTimestamps
  },
  (t) => [
    index('local_ai_cap_evidence_provider_model_idx').on(t.providerId, t.modelId),
    index('local_ai_cap_evidence_capability_idx').on(t.providerId, t.modelId, t.capability)
  ]
)

export type LocalAiCapabilityEvidenceRow = typeof localAiCapabilityEvidenceTable.$inferSelect
export type InsertLocalAiCapabilityEvidenceRow = typeof localAiCapabilityEvidenceTable.$inferInsert
