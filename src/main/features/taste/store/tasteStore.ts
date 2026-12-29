import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import * as z from 'zod'

import {
  TasteConflictV1Schema,
  TasteExportPayloadV1Schema,
  TasteHistoryEntryV1Schema,
  TasteMemoryHistoryEntryV1Schema,
  TasteMemoryRecordV1Schema,
  TastePortableEnvelopeV1Schema,
  TastePreferenceRecordV1Schema,
  TasteRevocationV1Schema,
  TasteTombstoneV1Schema,
  type TasteConflictV1,
  type TasteExportPayloadV1,
  type TasteHistoryEntryV1,
  type TasteMemoryHistoryAction,
  type TasteMemoryHistoryEntryV1,
  type TasteMemoryKind,
  type TasteMemoryRecordV1,
  type TastePortableEnvelopeV1,
  type TastePreferenceRecordV1,
  type TasteRevocationV1,
  type TasteScopeRef,
  type TasteTombstoneReason,
  type TasteTombstoneV1
} from '@shared/data/types/taste'

import {
  assertTransferPasswordPolicy,
  createTransferKdf,
  deriveTasteKey,
  deriveTransferKey,
  openTastePayload,
  sealTastePayload,
  validateTransferKdf,
  type TasteTransferKdf
} from '../crypto/tasteCrypto'
import {
  computeCategoryTombstoneFingerprint,
  computeMemoryFingerprint,
  tombstoneMatchesSlot,
  tombstoneScopeKind
} from '../memory/tasteMemoryFingerprint'

export const TASTE_STORE_FORMAT = 'chatsy-taste-store' as const
export const TASTE_STORE_VERSION = 2 as const
export const TASTE_STORE_VERSION_MEMORY = 3 as const
export const TASTE_STORE_AAD = 'chatsy:taste:store:v1' as const

export type TasteKeyProvider = () => Buffer

export type TasteStoreErrorCode =
  | 'TASTE_DISABLED'
  | 'TASTE_KDF_UNSUPPORTED'
  | 'TASTE_LOCKED'
  | 'TASTE_PASSWORD_WEAK'
  | 'TASTE_SENSITIVE_CONTENT'
  | 'TASTE_NOT_FOUND'
  | 'TASTE_STORE_CORRUPT'
  | 'TASTE_STORE_VERSION_UNSUPPORTED'
  | 'TASTE_VALIDATION_FAILED'

export class TasteStoreError extends Error {
  public readonly code: TasteStoreErrorCode

  constructor(code: TasteStoreErrorCode, message?: string) {
    super(message ?? code)
    this.name = 'TasteStoreError'
    this.code = code
  }
}

function assertStoreTransferPassword(password: string): void {
  try {
    assertTransferPasswordPolicy(password)
  } catch (error) {
    throw new TasteStoreError('TASTE_PASSWORD_WEAK', error instanceof Error ? error.message : undefined)
  }
}

const SealedPayloadSchema = z.strictObject({
  v: z.literal(1),
  iv: z.string().min(1),
  tag: z.string().min(1),
  data: z.string().min(1)
})

const LegacyStoreRecordTableSchema = z.enum(['preference', 'history', 'conflict', 'revocation'])

const StoreRecordTableSchema = z.enum([
  'preference',
  'history',
  'conflict',
  'revocation',
  'memory',
  'memory_history',
  'tombstone'
])

const LegacyStoreRecordSchema = z.strictObject({
  id: z.string().min(1),
  table: LegacyStoreRecordTableSchema,
  sealed: SealedPayloadSchema
})

const StoreRecordSchema = z.strictObject({
  id: z.string().min(1),
  table: StoreRecordTableSchema,
  sealed: SealedPayloadSchema
})

const TasteStoreFileV2Schema = z.strictObject({
  format: z.literal(TASTE_STORE_FORMAT),
  version: z.literal(TASTE_STORE_VERSION),
  spaceId: z.string().min(1),
  keyEpoch: z.number().int().positive(),
  tskFingerprint: z.string().min(1),
  revision: z.number().int().nonnegative(),
  updatedAt: z.iso.datetime(),
  wrappedTsk: SealedPayloadSchema,
  records: z.array(LegacyStoreRecordSchema)
})

const TasteStoreFileV3Schema = z.strictObject({
  format: z.literal(TASTE_STORE_FORMAT),
  version: z.literal(TASTE_STORE_VERSION_MEMORY),
  spaceId: z.string().min(1),
  keyEpoch: z.number().int().positive(),
  tskFingerprint: z.string().min(1),
  revision: z.number().int().nonnegative(),
  updatedAt: z.iso.datetime(),
  wrappedTsk: SealedPayloadSchema,
  records: z.array(StoreRecordSchema)
})

const TasteStoreFileSchema = z.union([TasteStoreFileV2Schema, TasteStoreFileV3Schema])

const TasteStorePayloadV1Schema = z.strictObject({
  spaceId: z.string().min(1),
  revision: z.number().int().nonnegative(),
  updatedAt: z.iso.datetime(),
  preferences: z.array(TastePreferenceRecordV1Schema),
  history: z.array(TasteHistoryEntryV1Schema),
  conflicts: z.array(TasteConflictV1Schema),
  revocations: z.array(TasteRevocationV1Schema),
  memories: z.array(TasteMemoryRecordV1Schema),
  memoryHistory: z.array(TasteMemoryHistoryEntryV1Schema),
  tombstones: z.array(TasteTombstoneV1Schema)
})

type TasteStorePayloadV1 = z.infer<typeof TasteStorePayloadV1Schema>
type TasteStoreFile = z.infer<typeof TasteStoreFileSchema>
type TasteStoreRecord = z.infer<typeof StoreRecordSchema>

const KEK_INFO = 'chatsy-taste/v1/local-wrap'
const CONTENT_INFO = 'chatsy-taste/v1/content'
const SYNC_INFO = 'chatsy-taste/v1/sync'
const FINGERPRINT_INFO = 'chatsy-taste/v1/fingerprint'

function keyboxAad(spaceId: string, keyEpoch: number): string {
  return `chatsy-taste/v1/keybox|${spaceId}|${keyEpoch}`
}

function recordAad(spaceId: string, table: string, id: string, keyEpoch: number): string {
  return `chatsy-taste/v1/record|${spaceId}|${table}|${id}|${keyEpoch}`
}

function objectAad(spaceId: string, objectId: string, keyEpoch: number): string {
  return `chatsy-taste/v1/object|${spaceId}|${objectId}|${keyEpoch}`
}

function transferAad(spaceId: string, keyEpoch: number, kdf: TasteTransferKdf, objectId: string): string {
  return `chatsy-taste/v1/transfer|${spaceId}|${keyEpoch}|${kdf.algorithm}|${kdf.version}|${kdf.n}|${kdf.r}|${kdf.p}|${kdf.salt}|${objectId}`
}

function fingerprintTsk(tsk: Buffer): string {
  return createHmac('sha256', tsk).update(FINGERPRINT_INFO).digest('hex')
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const entries = Object.entries(value as Record<string, unknown>).sort(([left], [right]) => left.localeCompare(right))
  return `{${entries.map(([key, nested]) => `${JSON.stringify(key)}:${stableStringify(nested)}`).join(',')}}`
}

function preferenceContentHash(record: TastePreferenceRecordV1): string {
  return createHash('sha256').update(stableStringify(record)).digest('hex')
}

function memoryContentHash(record: TasteMemoryRecordV1): string {
  return createHash('sha256').update(stableStringify(record)).digest('hex')
}

function deriveKekLocal(dek: Buffer, spaceId: string): Buffer {
  return deriveTasteKey(dek, spaceId, KEK_INFO)
}

function deriveKContent(tsk: Buffer, table: string, id: string, keyEpoch: number): Buffer {
  return deriveTasteKey(tsk, `${table}|${id}|${keyEpoch}`, CONTENT_INFO)
}

function deriveKSync(tsk: Buffer, spaceId: string): Buffer {
  return deriveTasteKey(tsk, spaceId, SYNC_INFO)
}

export interface TasteImportResult {
  readonly imported: number
  readonly conflicts: number
  readonly ignored: number
  readonly revision: number
}

export interface TasteStoreOptions {
  readonly filePath: string
  readonly keyProvider: TasteKeyProvider
}

export function tombstoneBlocksImportedMemory(
  tombstone: TasteTombstoneV1,
  record: Pick<TasteMemoryRecordV1, 'kind' | 'key' | 'scope' | 'text'>,
  fingerprint: string
): boolean {
  const scopeKind = tombstoneScopeKind(tombstone)
  if (scopeKind === 'content') return tombstone.fingerprint === fingerprint
  if (scopeKind === 'category') {
    return (
      tombstoneMatchesSlot(tombstone, record.kind, record.key, record.scope) || tombstone.fingerprint === fingerprint
    )
  }
  // Historical tombstones without scopeKind remain indeterminate: preserve the
  // conservative slot-level protection instead of silently weakening it.
  return tombstone.fingerprint === fingerprint || tombstoneMatchesSlot(tombstone, record.kind, record.key, record.scope)
}

export class TasteStore {
  private payload: TasteStorePayloadV1 | null = null
  private tsk: Buffer | null = null
  private keyEpoch = 1
  private storeVersion: typeof TASTE_STORE_VERSION | typeof TASTE_STORE_VERSION_MEMORY = TASTE_STORE_VERSION

  constructor(private readonly options: TasteStoreOptions) {}

  public open(): void {
    const file = this.readFileFromDisk()
    if (!file) {
      this.payload = this.createEmptyPayload()
      this.tsk = randomBytes(32)
      this.keyEpoch = 1
      this.storeVersion = TASTE_STORE_VERSION
      return
    }
    this.loadFromFile(file)
  }

  public isOpen(): boolean {
    return this.payload !== null
  }

  public isUnlocked(): boolean {
    return this.payload !== null && this.tsk !== null
  }

  public close(): void {
    this.payload = null
    this.tsk = null
  }

  public getSpaceId(): string {
    return this.requirePayload().spaceId
  }

  public getRevision(): number {
    return this.requirePayload().revision
  }

  public listPreferences(includeRevoked = false): TastePreferenceRecordV1[] {
    const preferences = this.requirePayload().preferences
    return includeRevoked ? [...preferences] : preferences.filter((record) => record.status !== 'revoked')
  }

  public getPreference(preferenceId: string): TastePreferenceRecordV1 | null {
    return this.requirePayload().preferences.find((record) => record.preferenceId === preferenceId) ?? null
  }

  public listHistory(): TasteHistoryEntryV1[] {
    return [...this.requirePayload().history]
  }

  public listConflicts(): TasteConflictV1[] {
    return [...this.requirePayload().conflicts]
  }

  public listRevocations(): TasteRevocationV1[] {
    return [...this.requirePayload().revocations]
  }

  public listMemories(includeInactive = false): TasteMemoryRecordV1[] {
    const memories = this.requirePayload().memories
    return includeInactive ? [...memories] : memories.filter((record) => record.status === 'active')
  }

  public getMemory(memoryId: string): TasteMemoryRecordV1 | null {
    return this.requirePayload().memories.find((record) => record.memoryId === memoryId) ?? null
  }

  public listMemoryHistory(): TasteMemoryHistoryEntryV1[] {
    return [...this.requirePayload().memoryHistory]
  }

  public listTombstones(): TasteTombstoneV1[] {
    return [...this.requirePayload().tombstones]
  }

  public getStoreFormatVersion(): number {
    return this.storeVersion
  }

  public saveMemory(record: TasteMemoryRecordV1): TasteMemoryRecordV1 {
    const parsed = this.parseMemory(record)
    const payload = this.requirePayload()
    const existingIndex = payload.memories.findIndex((item) => item.memoryId === parsed.memoryId)
    const isUpdate = existingIndex >= 0
    if (isUpdate) {
      payload.memories[existingIndex] = parsed
    } else {
      payload.memories.push(parsed)
    }
    payload.memoryHistory.push(this.createMemoryHistory(parsed, isUpdate ? 'update' : 'create', 'owner'))
    this.touch(payload)
    this.save()
    return parsed
  }

  public supersedeMemory(oldMemoryId: string, replacement: TasteMemoryRecordV1, note?: string): TasteMemoryRecordV1 {
    const payload = this.requirePayload()
    const parsedReplacement = this.parseMemory(replacement)
    if (parsedReplacement.memoryId === oldMemoryId) {
      throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'replacement must use a new memoryId')
    }
    const oldIndex = payload.memories.findIndex((item) => item.memoryId === oldMemoryId)
    if (oldIndex < 0) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'memory not found')
    const oldRecord = payload.memories[oldIndex]
    const now = new Date().toISOString()
    const superseded = this.parseMemory({
      ...oldRecord,
      status: 'superseded',
      supersededBy: parsedReplacement.memoryId,
      revision: oldRecord.revision + 1,
      updatedAt: now
    })
    payload.memories[oldIndex] = superseded
    payload.memoryHistory.push(this.createMemoryHistory(superseded, 'supersede', 'owner', note))
    const existingIndex = payload.memories.findIndex((item) => item.memoryId === parsedReplacement.memoryId)
    if (existingIndex >= 0) {
      payload.memories[existingIndex] = parsedReplacement
      payload.memoryHistory.push(this.createMemoryHistory(parsedReplacement, 'update', 'owner', note))
    } else {
      payload.memories.push(parsedReplacement)
      payload.memoryHistory.push(this.createMemoryHistory(parsedReplacement, 'create', 'owner', note))
    }
    this.touch(payload)
    this.save()
    return parsedReplacement
  }

  public confirmMemoryCandidate(candidateId: string, note?: string): TasteMemoryRecordV1 {
    const payload = this.requirePayload()
    const candidateIndex = payload.memories.findIndex((item) => item.memoryId === candidateId)
    if (candidateIndex < 0) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'memory candidate not found')
    const candidate = payload.memories[candidateIndex]
    if (candidate.status !== 'proposed') return candidate
    const now = new Date().toISOString()
    for (let index = 0; index < payload.memories.length; index++) {
      const record = payload.memories[index]
      if (
        record.memoryId !== candidate.memoryId &&
        record.status === 'active' &&
        record.kind === candidate.kind &&
        record.key === candidate.key &&
        record.scope.type === candidate.scope.type &&
        record.scope.id === candidate.scope.id
      ) {
        const superseded = this.parseMemory({
          ...record,
          status: 'superseded',
          supersededBy: candidate.memoryId,
          revision: record.revision + 1,
          updatedAt: now
        })
        payload.memories[index] = superseded
        payload.memoryHistory.push(this.createMemoryHistory(superseded, 'supersede', 'owner', note))
      }
    }
    const activated = this.parseMemory({
      ...candidate,
      status: 'active',
      revision: candidate.revision + 1,
      updatedAt: now,
      supersededBy: null
    })
    payload.memories[candidateIndex] = activated
    payload.memoryHistory.push(this.createMemoryHistory(activated, 'confirm', 'owner', note))
    this.touch(payload)
    this.save()
    return activated
  }

  public setMemoryStatus(
    memoryId: string,
    status: 'active' | 'revoked',
    action: TasteMemoryHistoryAction,
    note?: string
  ): TasteMemoryRecordV1 {
    const payload = this.requirePayload()
    const index = payload.memories.findIndex((item) => item.memoryId === memoryId)
    if (index < 0) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'memory not found')
    const current = payload.memories[index]
    const updated = this.parseMemory({
      ...current,
      status,
      revision: current.revision + 1,
      updatedAt: new Date().toISOString(),
      ...(status === 'active' ? { supersededBy: null } : {})
    })
    payload.memories[index] = updated
    payload.memoryHistory.push(this.createMemoryHistory(updated, action, 'owner', note))
    this.touch(payload)
    this.save()
    return updated
  }

  public deleteMemoryRecord(
    memoryId: string,
    reason: TasteTombstoneReason = 'deleted',
    note?: string,
    options: { purgeRevisions?: boolean } = {}
  ): { record: TasteMemoryRecordV1; tombstone: TasteTombstoneV1; purged: TasteMemoryRecordV1[] } {
    const payload = this.requirePayload()
    const index = payload.memories.findIndex((item) => item.memoryId === memoryId)
    if (index < 0) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'memory not found')
    const record = payload.memories[index]
    const purgeRevisions = options.purgeRevisions !== false
    const sameSlot = (left: TasteMemoryRecordV1, right: TasteMemoryRecordV1): boolean =>
      left.kind === right.kind &&
      left.key === right.key &&
      left.scope.type === right.scope.type &&
      left.scope.id === right.scope.id

    // Permanent deletion purges the target record and every historical revision
    // of the same fact: supersede chains (old records pointing at a purged id)
    // and records sharing the same slot (kind + key + scope). This removes old
    // values retained as superseded/revoked/proposed records without touching
    // other scopes or unrelated slots. Candidate rejection opts out so rejecting
    // a proposed candidate never deletes the active memory in the same slot.
    const purgedIds = new Set<string>([record.memoryId])
    if (purgeRevisions) {
      let changed = true
      while (changed) {
        changed = false
        for (const candidate of payload.memories) {
          if (purgedIds.has(candidate.memoryId)) continue
          const linkedBySupersede = Boolean(candidate.supersededBy && purgedIds.has(candidate.supersededBy))
          const linkedBySlot = payload.memories.some(
            (purged) => purgedIds.has(purged.memoryId) && sameSlot(purged, candidate)
          )
          if (linkedBySupersede || linkedBySlot) {
            purgedIds.add(candidate.memoryId)
            changed = true
          }
        }
      }
    }

    const purged = payload.memories.filter((item) => purgedIds.has(item.memoryId))
    payload.memories = payload.memories.filter((item) => !purgedIds.has(item.memoryId))

    const now = new Date().toISOString()
    const targetFingerprint = computeMemoryFingerprint(record.kind, record.key, record.scope, record.text)
    const tombstones: TasteTombstoneV1[] = []
    for (const item of purged) {
      const fingerprint = computeMemoryFingerprint(item.kind, item.key, item.scope, item.text)
      const exists =
        payload.tombstones.some((existing) => existing.fingerprint === fingerprint) ||
        tombstones.some((existing) => existing.fingerprint === fingerprint)
      if (exists) continue
      tombstones.push({
        tombstoneId: randomUUID(),
        kind: item.kind,
        key: item.key,
        scope: { ...item.scope },
        fingerprint,
        createdAt: now,
        reason,
        scopeKind: 'content'
      })
    }
    payload.tombstones.push(...tombstones)
    for (const item of purged) {
      payload.memoryHistory.push(
        this.createMemoryHistory({ ...item, revision: item.revision + 1 }, 'delete', 'owner', note ?? reason)
      )
    }
    this.touch(payload)
    this.save()
    const targetTombstone = tombstones.find((tombstone) => tombstone.fingerprint === targetFingerprint)
    if (!targetTombstone) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'tombstone rejected')
    return { record, tombstone: targetTombstone, purged }
  }

  public addTombstone(tombstone: TasteTombstoneV1): TasteTombstoneV1 {
    const parsed = this.parseTombstone(tombstone)
    const payload = this.requirePayload()
    if (!payload.tombstones.some((item) => item.tombstoneId === parsed.tombstoneId)) {
      payload.tombstones.push(parsed)
      this.touch(payload)
      this.save()
    }
    return parsed
  }

  public addCategoryBlockTombstone(
    kind: TasteMemoryKind,
    key: string,
    scope: TasteScopeRef,
    reason: TasteTombstoneReason = 'category_blocked'
  ): TasteTombstoneV1 {
    const payload = this.requirePayload()
    const existing = payload.tombstones.find(
      (item) => tombstoneScopeKind(item) === 'category' && tombstoneMatchesSlot(item, kind, key, scope)
    )
    if (existing) return existing
    const tombstone = this.parseTombstone({
      tombstoneId: randomUUID(),
      kind,
      key,
      scope: { ...scope },
      fingerprint: computeCategoryTombstoneFingerprint(kind, key, scope),
      createdAt: new Date().toISOString(),
      reason,
      scopeKind: 'category'
    })
    payload.tombstones.push(tombstone)
    this.touch(payload)
    this.save()
    return tombstone
  }

  public removeTombstones(predicate: (tombstone: TasteTombstoneV1) => boolean): number {
    const payload = this.requirePayload()
    const before = payload.tombstones.length
    payload.tombstones = payload.tombstones.filter((tombstone) => !predicate(tombstone))
    const removed = before - payload.tombstones.length
    if (removed > 0) {
      this.touch(payload)
      this.save()
    }
    return removed
  }

  public savePreference(record: TastePreferenceRecordV1): TastePreferenceRecordV1 {
    const parsed = this.parsePreference(record)
    const payload = this.requirePayload()
    const existingIndex = payload.preferences.findIndex((item) => item.preferenceId === parsed.preferenceId)
    const isUpdate = existingIndex >= 0
    if (isUpdate) {
      payload.preferences[existingIndex] = parsed
    } else {
      payload.preferences.push(parsed)
    }
    payload.history.push(this.createHistory(parsed, isUpdate ? 'update' : 'create', 'owner'))
    this.touch(payload)
    this.save()
    return parsed
  }

  public setPreferenceStatus(preferenceId: string, status: TastePreferenceRecordV1['status']): TastePreferenceRecordV1 {
    const payload = this.requirePayload()
    const updated = this.changePreferenceStatus(payload, preferenceId, status, 'update', 'owner')
    this.touch(payload)
    this.save()
    return updated
  }

  public revokePreference(preferenceId: string, reason?: string): TastePreferenceRecordV1 {
    const payload = this.requirePayload()
    const updated = this.changePreferenceStatus(payload, preferenceId, 'revoked', 'revoke', 'owner')
    payload.revocations.push({
      revocationId: randomUUID(),
      preferenceId,
      revokedAt: new Date().toISOString(),
      ...(reason ? { reason } : {}),
      epoch: updated.revision
    })
    this.touch(payload)
    this.save()
    return updated
  }

  private changePreferenceStatus(
    payload: TasteStorePayloadV1,
    preferenceId: string,
    status: TastePreferenceRecordV1['status'],
    action: TasteHistoryEntryV1['action'],
    actor: TasteHistoryEntryV1['actor']
  ): TastePreferenceRecordV1 {
    const index = payload.preferences.findIndex((item) => item.preferenceId === preferenceId)
    if (index < 0) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'preference not found')
    const current = payload.preferences[index]
    const updated: TastePreferenceRecordV1 = {
      ...current,
      status,
      revision: current.revision + 1,
      updatedAt: new Date().toISOString()
    }
    const parsed = this.parsePreference(updated)
    payload.preferences[index] = parsed
    payload.history.push(this.createHistory(parsed, action, actor))
    return parsed
  }

  public recordConflict(preferenceIds: string[], reason?: string): TasteConflictV1 {
    if (preferenceIds.length < 2) {
      throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'a conflict requires at least two preferences')
    }
    const payload = this.requirePayload()
    const conflict: TasteConflictV1 = {
      conflictId: randomUUID(),
      preferenceIds: [...preferenceIds],
      state: 'open',
      createdAt: new Date().toISOString(),
      ...(reason ? { resolution: reason } : {})
    }
    payload.conflicts.push(conflict)
    this.touch(payload)
    this.save()
    return conflict
  }

  public resolveConflict(conflictId: string, resolution: string): TasteConflictV1 {
    const payload = this.requirePayload()
    const index = payload.conflicts.findIndex((item) => item.conflictId === conflictId)
    if (index < 0) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'conflict not found')
    const updated: TasteConflictV1 = {
      ...payload.conflicts[index],
      state: 'resolved',
      resolvedAt: new Date().toISOString(),
      resolution
    }
    payload.conflicts[index] = updated
    this.touch(payload)
    this.save()
    return updated
  }

  public exportEnvelope(transferPassword: string): TastePortableEnvelopeV1 {
    assertStoreTransferPassword(transferPassword)
    const payload = this.requirePayload()
    const tsk = this.requireTsk()
    const objectId = `obj_${randomUUID()}`
    const exportPayload: TasteExportPayloadV1 = {
      exportedAt: new Date().toISOString(),
      preferences: payload.preferences,
      history: payload.history,
      conflicts: payload.conflicts,
      revocations: payload.revocations,
      memories: payload.memories,
      memoryHistory: payload.memoryHistory,
      tombstones: payload.tombstones
    }
    const parsedPayload = TasteExportPayloadV1Schema.safeParse(exportPayload)
    if (!parsedPayload.success) {
      throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'export payload rejected by allowlist')
    }
    const kdf = createTransferKdf()
    const keybox = sealTastePayload(
      deriveTransferKey(transferPassword, kdf),
      tsk.toString('base64'),
      transferAad(payload.spaceId, this.keyEpoch, kdf, objectId)
    )
    const sealed = sealTastePayload(
      deriveKSync(tsk, payload.spaceId),
      JSON.stringify(parsedPayload.data),
      objectAad(payload.spaceId, objectId, this.keyEpoch)
    )
    const parsed = TastePortableEnvelopeV1Schema.safeParse({
      format: 'chatsy-taste-portable',
      version: 2,
      spaceId: payload.spaceId,
      keyEpoch: this.keyEpoch,
      objectId,
      tskFingerprint: fingerprintTsk(tsk),
      kdf,
      keybox,
      sealed
    })
    if (!parsed.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'export envelope rejected')
    return parsed.data
  }

  public importEnvelope(
    envelope: TastePortableEnvelopeV1,
    transferPassword: string,
    mode: 'merge' | 'replace' = 'merge'
  ): TasteImportResult {
    assertStoreTransferPassword(transferPassword)
    const raw = envelope as unknown as { version?: unknown; kdf?: unknown }
    if (!raw || raw.version !== 2 || typeof raw.kdf !== 'object' || raw.kdf === null) {
      throw new TasteStoreError('TASTE_KDF_UNSUPPORTED', 'unsupported or downgraded transfer format')
    }
    const parsed = TastePortableEnvelopeV1Schema.safeParse(envelope)
    if (!parsed.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'import envelope invalid')
    const incoming = parsed.data
    try {
      validateTransferKdf(incoming.kdf)
    } catch {
      throw new TasteStoreError('TASTE_KDF_UNSUPPORTED', 'unsupported or downgraded transfer KDF parameters')
    }
    let tsk: Buffer
    try {
      tsk = Buffer.from(
        openTastePayload(
          deriveTransferKey(transferPassword, incoming.kdf),
          incoming.keybox,
          transferAad(incoming.spaceId, incoming.keyEpoch, incoming.kdf, incoming.objectId)
        ),
        'base64'
      )
    } catch {
      throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'transfer keybox failed authentication')
    }
    if (tsk.length !== 32 || fingerprintTsk(tsk) !== incoming.tskFingerprint) {
      throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'transfer fingerprint mismatch')
    }
    let plaintext: string
    try {
      plaintext = openTastePayload(
        deriveKSync(tsk, incoming.spaceId),
        incoming.sealed,
        objectAad(incoming.spaceId, incoming.objectId, incoming.keyEpoch)
      )
    } catch {
      throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'import payload failed authentication')
    }
    const importPayload = TasteExportPayloadV1Schema.safeParse(JSON.parse(plaintext))
    if (!importPayload.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'import payload rejected')

    if (!fs.existsSync(this.options.filePath) && this.isEmptyPayload()) {
      this.tsk = tsk
      this.keyEpoch = incoming.keyEpoch
      this.payload = {
        spaceId: incoming.spaceId,
        revision: 0,
        updatedAt: new Date().toISOString(),
        preferences: importPayload.data.preferences,
        history: importPayload.data.history,
        conflicts: importPayload.data.conflicts,
        revocations: importPayload.data.revocations,
        memories: importPayload.data.memories,
        memoryHistory: importPayload.data.memoryHistory,
        tombstones: importPayload.data.tombstones
      }
      this.touch(this.payload)
      this.save()
      return {
        imported: importPayload.data.preferences.length + importPayload.data.memories.length,
        conflicts: 0,
        ignored: 0,
        revision: this.payload.revision
      }
    }

    const payload = this.requirePayload()
    if (incoming.spaceId !== payload.spaceId) {
      throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'import spaceId does not match this Taste Space')
    }
    if (fingerprintTsk(this.requireTsk()) !== incoming.tskFingerprint) {
      throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'import would silently substitute an existing space')
    }
    return this.applyImportedPayload(payload, importPayload.data, mode)
  }

  private applyImportedPayload(
    payload: TasteStorePayloadV1,
    importPayload: TasteExportPayloadV1,
    mode: 'merge' | 'replace'
  ): TasteImportResult {
    if (mode === 'replace') {
      payload.preferences = []
      payload.history = []
      payload.conflicts = []
      payload.revocations = []
      payload.memories = []
      payload.memoryHistory = []
    }

    const revokedIds = new Set(payload.revocations.map((revocation) => revocation.preferenceId))
    for (const revocation of importPayload.revocations) {
      revokedIds.add(revocation.preferenceId)
      if (!payload.revocations.some((item) => item.revocationId === revocation.revocationId)) {
        payload.revocations.push(revocation)
      }
      const index = payload.preferences.findIndex((item) => item.preferenceId === revocation.preferenceId)
      if (index >= 0 && payload.preferences[index].status !== 'revoked') {
        const current = payload.preferences[index]
        const revoked = this.parsePreference({
          ...current,
          status: 'revoked',
          revision: current.revision + 1,
          updatedAt: new Date().toISOString()
        })
        payload.preferences[index] = revoked
        payload.history.push(this.createHistory(revoked, 'revoke', 'migration'))
      }
    }

    let imported = 0
    let conflicts = 0
    let ignored = 0
    for (const record of importPayload.preferences) {
      if (revokedIds.has(record.preferenceId)) {
        ignored += 1
        continue
      }
      const local = payload.preferences.find((item) => item.preferenceId === record.preferenceId)
      if (!local) {
        const importedRecord = this.parsePreference({
          ...record,
          revision: record.revision + 1,
          updatedAt: new Date().toISOString()
        })
        payload.preferences.push(importedRecord)
        payload.history.push(this.createHistory(importedRecord, 'import', 'migration'))
        imported += 1
        continue
      }
      if (local.status === 'revoked') {
        ignored += 1
        continue
      }
      if (record.revision > local.revision) {
        const index = payload.preferences.indexOf(local)
        const importedRecord = this.parsePreference({
          ...record,
          revision: record.revision + 1,
          updatedAt: new Date().toISOString()
        })
        payload.preferences[index] = importedRecord
        payload.history.push(this.createHistory(importedRecord, 'import', 'migration'))
        imported += 1
        continue
      }
      if (record.revision === local.revision && JSON.stringify(record.value) !== JSON.stringify(local.value)) {
        payload.conflicts.push({
          conflictId: randomUUID(),
          preferenceIds: [local.preferenceId, record.preferenceId],
          state: 'open',
          createdAt: new Date().toISOString()
        })
        conflicts += 1
        continue
      }
      ignored += 1
    }

    // CS-TASTE-002: tombstones are merged first so an imported revocation or
    // permanent deletion cannot be undone by an active memory in the same
    // portable envelope (historical v2 envelopes simply carry empty arrays).
    for (const tombstone of importPayload.tombstones) {
      if (!payload.tombstones.some((item) => item.fingerprint === tombstone.fingerprint)) {
        payload.tombstones.push(this.parseTombstone(tombstone))
      }
    }

    const activeRevokedFingerprints = new Set(
      payload.memories
        .filter((record) => record.status === 'revoked' || record.status === 'superseded')
        .map((record) => computeMemoryFingerprint(record.kind, record.key, record.scope, record.text))
    )
    for (const record of importPayload.memories) {
      const fingerprint = computeMemoryFingerprint(record.kind, record.key, record.scope, record.text)
      if (
        (payload.tombstones.some((item) => tombstoneBlocksImportedMemory(item, record, fingerprint)) ||
          activeRevokedFingerprints.has(fingerprint)) &&
        record.status !== 'revoked'
      ) {
        ignored += 1
        continue
      }
      const local = payload.memories.find((item) => item.memoryId === record.memoryId)
      if (!local) {
        const importedRecord = this.parseMemory({
          ...record,
          revision: record.revision + 1,
          updatedAt: new Date().toISOString()
        })
        payload.memories.push(importedRecord)
        payload.memoryHistory.push(this.createMemoryHistory(importedRecord, 'import', 'migration'))
        imported += 1
        continue
      }
      if (local.status === 'revoked' || local.status === 'superseded') {
        ignored += 1
        continue
      }
      if (record.status === 'revoked') {
        const revoked = this.parseMemory({
          ...local,
          status: 'revoked',
          revision: Math.max(local.revision, record.revision) + 1,
          updatedAt: new Date().toISOString()
        })
        payload.memories[payload.memories.indexOf(local)] = revoked
        payload.memoryHistory.push(this.createMemoryHistory(revoked, 'revoke', 'migration'))
        imported += 1
        continue
      }
      if (record.revision > local.revision) {
        const index = payload.memories.indexOf(local)
        const importedRecord = this.parseMemory({
          ...record,
          revision: record.revision + 1,
          updatedAt: new Date().toISOString()
        })
        payload.memories[index] = importedRecord
        payload.memoryHistory.push(this.createMemoryHistory(importedRecord, 'import', 'migration'))
        imported += 1
        continue
      }
      if (record.revision === local.revision && (record.text !== local.text || record.status !== local.status)) {
        payload.conflicts.push({
          conflictId: randomUUID(),
          preferenceIds: [local.memoryId, record.memoryId],
          state: 'open',
          createdAt: new Date().toISOString()
        })
        conflicts += 1
        continue
      }
      ignored += 1
    }
    this.touch(payload)
    this.save()
    return { imported, conflicts, ignored, revision: payload.revision }
  }

  private isEmptyPayload(): boolean {
    const payload = this.payload
    if (!payload) return false
    return (
      payload.revision === 0 &&
      payload.preferences.length === 0 &&
      payload.history.length === 0 &&
      payload.conflicts.length === 0 &&
      payload.revocations.length === 0 &&
      payload.memories.length === 0 &&
      payload.memoryHistory.length === 0 &&
      payload.tombstones.length === 0
    )
  }

  public createSnapshot(snapshotPath: string): void {
    this.save()
    fs.copyFileSync(this.options.filePath, snapshotPath)
  }

  public restoreFromSnapshot(snapshotPath: string): void {
    const file = this.readFileFromDiskAt(snapshotPath)
    if (!file) throw new TasteStoreError('TASTE_STORE_CORRUPT', 'snapshot not found')
    this.loadFromFile(file)
    this.save()
  }

  public recoverFromBackup(): boolean {
    const backupPath = `${this.options.filePath}.bak`
    if (!fs.existsSync(backupPath)) return false
    const file = this.readFileFromDiskAt(backupPath)
    if (!file) return false
    this.loadFromFile(file)
    this.save()
    return true
  }

  private loadFromFile(file: TasteStoreFile): void {
    const dek = this.requireKey()
    const kek = deriveKekLocal(dek, file.spaceId)
    let tsk: Buffer
    try {
      tsk = Buffer.from(openTastePayload(kek, file.wrappedTsk, keyboxAad(file.spaceId, file.keyEpoch)), 'base64')
    } catch {
      throw new TasteStoreError('TASTE_STORE_CORRUPT', 'TASTE root key could not be unwrapped')
    }
    if (tsk.length !== 32) throw new TasteStoreError('TASTE_STORE_CORRUPT', 'TASTE root key is invalid')
    if (fingerprintTsk(tsk) !== file.tskFingerprint) {
      throw new TasteStoreError('TASTE_STORE_CORRUPT', 'TASTE space fingerprint mismatch')
    }

    const preferences: TastePreferenceRecordV1[] = []
    const history: TasteHistoryEntryV1[] = []
    const conflicts: TasteConflictV1[] = []
    const revocations: TasteRevocationV1[] = []
    const memories: TasteMemoryRecordV1[] = []
    const memoryHistory: TasteMemoryHistoryEntryV1[] = []
    const tombstones: TasteTombstoneV1[] = []
    for (const record of file.records) {
      let plaintext: string
      try {
        plaintext = openTastePayload(
          deriveKContent(tsk, record.table, record.id, file.keyEpoch),
          record.sealed,
          recordAad(file.spaceId, record.table, record.id, file.keyEpoch)
        )
      } catch {
        throw new TasteStoreError('TASTE_STORE_CORRUPT', 'TASTE record failed authentication')
      }
      const json: unknown = JSON.parse(plaintext)
      switch (record.table) {
        case 'preference': {
          const parsedRecord = TastePreferenceRecordV1Schema.safeParse(json)
          if (!parsedRecord.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'preference rejected')
          preferences.push(parsedRecord.data)
          break
        }
        case 'history': {
          const parsedRecord = TasteHistoryEntryV1Schema.safeParse(json)
          if (!parsedRecord.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'history rejected')
          history.push(parsedRecord.data)
          break
        }
        case 'conflict': {
          const parsedRecord = TasteConflictV1Schema.safeParse(json)
          if (!parsedRecord.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'conflict rejected')
          conflicts.push(parsedRecord.data)
          break
        }
        case 'revocation': {
          const parsedRecord = TasteRevocationV1Schema.safeParse(json)
          if (!parsedRecord.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'revocation rejected')
          revocations.push(parsedRecord.data)
          break
        }
        case 'memory': {
          const parsedRecord = TasteMemoryRecordV1Schema.safeParse(json)
          if (!parsedRecord.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'memory rejected')
          memories.push(parsedRecord.data)
          break
        }
        case 'memory_history': {
          const parsedRecord = TasteMemoryHistoryEntryV1Schema.safeParse(json)
          if (!parsedRecord.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'memory history rejected')
          memoryHistory.push(parsedRecord.data)
          break
        }
        case 'tombstone': {
          const parsedRecord = TasteTombstoneV1Schema.safeParse(json)
          if (!parsedRecord.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'tombstone rejected')
          tombstones.push(parsedRecord.data)
          break
        }
      }
    }
    this.tsk = tsk
    this.keyEpoch = file.keyEpoch
    this.storeVersion = file.version
    this.payload = {
      spaceId: file.spaceId,
      revision: file.revision,
      updatedAt: file.updatedAt,
      preferences,
      history,
      conflicts,
      revocations,
      memories,
      memoryHistory,
      tombstones
    }
  }

  private requirePayload(): TasteStorePayloadV1 {
    if (!this.payload) throw new TasteStoreError('TASTE_LOCKED', 'TASTE store is not open')
    return this.payload
  }

  private requireTsk(): Buffer {
    if (!this.tsk) throw new TasteStoreError('TASTE_LOCKED', 'TASTE root key is unavailable')
    return this.tsk
  }

  private requireKey(): Buffer {
    try {
      return this.options.keyProvider()
    } catch (error) {
      if (error instanceof TasteStoreError) throw error
      throw new TasteStoreError('TASTE_LOCKED', 'TASTE key is unavailable')
    }
  }

  private parsePreference(record: TastePreferenceRecordV1): TastePreferenceRecordV1 {
    const parsed = TastePreferenceRecordV1Schema.safeParse(record)
    if (!parsed.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'preference rejected')
    return parsed.data
  }

  private parseMemory(record: TasteMemoryRecordV1): TasteMemoryRecordV1 {
    const parsed = TasteMemoryRecordV1Schema.safeParse(record)
    if (!parsed.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'memory rejected')
    return parsed.data
  }

  private parseTombstone(tombstone: TasteTombstoneV1): TasteTombstoneV1 {
    const parsed = TasteTombstoneV1Schema.safeParse(tombstone)
    if (!parsed.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'tombstone rejected')
    return parsed.data
  }

  private createEmptyPayload(): TasteStorePayloadV1 {
    return {
      spaceId: `tsp_${randomUUID()}`,
      revision: 0,
      updatedAt: new Date().toISOString(),
      preferences: [],
      history: [],
      conflicts: [],
      revocations: [],
      memories: [],
      memoryHistory: [],
      tombstones: []
    }
  }

  private createHistory(
    record: TastePreferenceRecordV1,
    action: TasteHistoryEntryV1['action'],
    actor: TasteHistoryEntryV1['actor']
  ): TasteHistoryEntryV1 {
    return {
      historyId: randomUUID(),
      preferenceId: record.preferenceId,
      revision: record.revision,
      action,
      actor,
      at: new Date().toISOString(),
      contentHash: preferenceContentHash(record)
    }
  }

  private createMemoryHistory(
    record: TasteMemoryRecordV1,
    action: TasteMemoryHistoryAction,
    actor: TasteMemoryHistoryEntryV1['actor'],
    note?: string
  ): TasteMemoryHistoryEntryV1 {
    return {
      historyId: randomUUID(),
      memoryId: record.memoryId,
      revision: record.revision,
      action,
      actor,
      at: new Date().toISOString(),
      contentHash: memoryContentHash(record),
      ...(note ? { note } : {})
    }
  }

  private touch(payload: TasteStorePayloadV1): void {
    payload.revision += 1
    payload.updatedAt = new Date().toISOString()
  }

  private readFileFromDisk(): TasteStoreFile | null {
    return this.readFileFromDiskAt(this.options.filePath)
  }

  private readFileFromDiskAt(filePath: string): TasteStoreFile | null {
    if (!fs.existsSync(filePath)) return null
    let raw: string
    try {
      raw = fs.readFileSync(filePath, 'utf8')
    } catch {
      throw new TasteStoreError('TASTE_STORE_CORRUPT', 'TASTE store is not readable')
    }
    let parsedJson: unknown
    try {
      parsedJson = JSON.parse(raw)
    } catch {
      throw new TasteStoreError('TASTE_STORE_CORRUPT', 'TASTE store is not valid JSON')
    }
    const file = TasteStoreFileSchema.safeParse(parsedJson)
    if (!file.success) throw new TasteStoreError('TASTE_STORE_VERSION_UNSUPPORTED', 'unsupported TASTE store file')
    return file.data
  }

  private save(): void {
    const payload = this.requirePayload()
    const tsk = this.requireTsk()
    const dek = this.requireKey()
    const wrappedTsk = sealTastePayload(
      deriveKekLocal(dek, payload.spaceId),
      tsk.toString('base64'),
      keyboxAad(payload.spaceId, this.keyEpoch)
    )
    const needsV3 =
      this.storeVersion === TASTE_STORE_VERSION_MEMORY ||
      payload.memories.length > 0 ||
      payload.memoryHistory.length > 0 ||
      payload.tombstones.length > 0
    const records: TasteStoreRecord[] = []
    const sealRecord = (table: z.infer<typeof StoreRecordTableSchema>, id: string, value: unknown) => {
      records.push({
        id,
        table,
        sealed: sealTastePayload(
          deriveKContent(tsk, table, id, this.keyEpoch),
          JSON.stringify(value),
          recordAad(payload.spaceId, table, id, this.keyEpoch)
        )
      })
    }
    for (const record of payload.preferences) sealRecord('preference', record.preferenceId, record)
    for (const record of payload.history) sealRecord('history', record.historyId, record)
    for (const record of payload.conflicts) sealRecord('conflict', record.conflictId, record)
    for (const record of payload.revocations) sealRecord('revocation', record.revocationId, record)
    if (needsV3) {
      for (const record of payload.memories) sealRecord('memory', record.memoryId, record)
      for (const record of payload.memoryHistory) sealRecord('memory_history', record.historyId, record)
      for (const record of payload.tombstones) sealRecord('tombstone', record.tombstoneId, record)
    }

    const common = {
      format: TASTE_STORE_FORMAT,
      spaceId: payload.spaceId,
      keyEpoch: this.keyEpoch,
      tskFingerprint: fingerprintTsk(tsk),
      revision: payload.revision,
      updatedAt: payload.updatedAt,
      wrappedTsk
    }
    const file: TasteStoreFile = needsV3
      ? { ...common, version: TASTE_STORE_VERSION_MEMORY, records }
      : { ...common, version: TASTE_STORE_VERSION, records: records as never }
    this.storeVersion = needsV3 ? TASTE_STORE_VERSION_MEMORY : TASTE_STORE_VERSION
    const target = this.options.filePath
    fs.mkdirSync(path.dirname(target), { recursive: true })
    if (fs.existsSync(target)) {
      fs.copyFileSync(target, `${target}.bak`)
    }
    const temp = `${target}.${process.pid}.tmp`
    fs.writeFileSync(temp, JSON.stringify(file), 'utf8')
    fs.renameSync(temp, target)
  }
}
