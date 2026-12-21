import { createHash, randomUUID } from 'node:crypto'

import { and, asc, eq, isNull, type SQL } from 'drizzle-orm'

import {
  localAiCapabilityEvidenceTable,
  type LocalAiCapabilityEvidenceRow
} from '@data/db/schemas/localAiCapabilityEvidence'
import type { DbType } from '@data/db/types'
import {
  LocalAiCapabilityEvidenceSchema,
  type LocalAiCapability,
  type LocalAiCapabilityEvidence
} from '@shared/data/types/localAiContract'

import type { LocalAiModelDescriptor } from './discovery'

/** Sanitized fingerprint of origin + protocol; never includes path/query/credentials. */
export function computeEndpointFingerprint(origin: string, protocol: string): string {
  const sanitizedOrigin = origin.replace(/\/+$/, '')
  return `sha256:${createHash('sha256').update(`${sanitizedOrigin}|${protocol}`, 'utf8').digest('hex')}`
}

function rowToEvidence(row: LocalAiCapabilityEvidenceRow): LocalAiCapabilityEvidence {
  return {
    evidenceId: row.evidenceId,
    providerId: row.providerId,
    modelId: row.modelId,
    capability: row.capability as LocalAiCapability,
    state: row.state as LocalAiCapabilityEvidence['state'],
    ...(row.value !== null && row.value !== undefined ? { value: row.value } : {}),
    source: row.source as LocalAiCapabilityEvidence['source'],
    ...(row.probeId ? { probeId: row.probeId } : {}),
    ...(row.probeVersion ? { probeVersion: row.probeVersion } : {}),
    ...(row.testedAt ? { testedAt: row.testedAt } : {}),
    ...(row.endpointFingerprint ? { endpointFingerprint: row.endpointFingerprint } : {}),
    ...(row.note ? { note: row.note } : {})
  }
}

export function listCapabilityEvidence(
  db: DbType,
  filters: { providerId?: string; modelId?: string; includeSuperseded?: boolean } = {}
): LocalAiCapabilityEvidence[] {
  const conditions: SQL[] = []
  if (filters.providerId) conditions.push(eq(localAiCapabilityEvidenceTable.providerId, filters.providerId))
  if (filters.modelId) conditions.push(eq(localAiCapabilityEvidenceTable.modelId, filters.modelId))
  if (!filters.includeSuperseded) conditions.push(isNull(localAiCapabilityEvidenceTable.supersededAt))

  const rows = db
    .select()
    .from(localAiCapabilityEvidenceTable)
    .where(conditions.length === 0 ? undefined : and(...conditions))
    .orderBy(asc(localAiCapabilityEvidenceTable.createdAt))
    .all()

  const evidence: LocalAiCapabilityEvidence[] = []
  for (const row of rows) {
    const parsed = LocalAiCapabilityEvidenceSchema.safeParse(rowToEvidence(row))
    if (parsed.success) evidence.push(parsed.data)
  }
  return evidence
}

export interface RecordCapabilityEvidenceInput extends Omit<LocalAiCapabilityEvidence, 'evidenceId'> {
  readonly evidenceId?: string
}

/**
 * Append new evidence and mark any prior active evidence for the same
 * (providerId, modelId, capability) as superseded. Invalid evidence is rejected
 * by the frozen OLA 0 schema.
 */
export function recordCapabilityEvidence(db: DbType, input: RecordCapabilityEvidenceInput): LocalAiCapabilityEvidence {
  const evidence: LocalAiCapabilityEvidence = LocalAiCapabilityEvidenceSchema.parse({
    ...input,
    evidenceId: input.evidenceId ?? randomUUID()
  })
  const now = Date.now()
  db.transaction((tx) => {
    tx.update(localAiCapabilityEvidenceTable)
      .set({ supersededAt: new Date(now).toISOString(), updatedAt: now })
      .where(
        and(
          eq(localAiCapabilityEvidenceTable.providerId, evidence.providerId),
          eq(localAiCapabilityEvidenceTable.modelId, evidence.modelId),
          eq(localAiCapabilityEvidenceTable.capability, evidence.capability),
          isNull(localAiCapabilityEvidenceTable.supersededAt)
        )
      )
      .run()
    tx.insert(localAiCapabilityEvidenceTable)
      .values({
        evidenceId: evidence.evidenceId,
        providerId: evidence.providerId,
        modelId: evidence.modelId,
        capability: evidence.capability,
        state: evidence.state,
        value: evidence.value ?? null,
        source: evidence.source,
        probeId: evidence.probeId ?? null,
        probeVersion: evidence.probeVersion ?? null,
        testedAt: evidence.testedAt ?? null,
        endpointFingerprint: evidence.endpointFingerprint ?? null,
        note: evidence.note ?? null,
        supersededAt: null
      })
      .run()
  })
  return evidence
}

/**
 * Persist initial provider-declared metadata evidence after model discovery or
 * manual save. Missing fields are NOT persisted as supported.
 */
export function recordDescriptorEvidence(
  db: DbType,
  input: {
    providerId: string
    modelId: string
    endpointFingerprint: string
    descriptor: LocalAiModelDescriptor
  }
): LocalAiCapabilityEvidence[] {
  const declared = input.descriptor.capabilities ?? []
  const recorded: LocalAiCapabilityEvidence[] = []
  for (const declaration of declared) {
    recorded.push(
      recordCapabilityEvidence(db, {
        providerId: input.providerId,
        modelId: input.modelId,
        capability: declaration.capability,
        state: declaration.state,
        ...(declaration.value !== undefined ? { value: declaration.value } : {}),
        source: declaration.source,
        endpointFingerprint: input.endpointFingerprint,
        ...(declaration.note ? { note: declaration.note } : {})
      })
    )
  }
  return recorded
}

/** Supersede all VERIFIED/UNSUPPORTED evidence when endpoint/model/protocol changes. */
export function supersedeModelEvidence(db: DbType, providerId: string, modelId: string): void {
  const now = Date.now()
  db.update(localAiCapabilityEvidenceTable)
    .set({ supersededAt: new Date(now).toISOString(), updatedAt: now })
    .where(
      and(
        eq(localAiCapabilityEvidenceTable.providerId, providerId),
        eq(localAiCapabilityEvidenceTable.modelId, modelId),
        isNull(localAiCapabilityEvidenceTable.supersededAt)
      )
    )
    .run()
}
