import { randomUUID } from 'node:crypto'

import { TasteFacetIdSchema, type TastePreferenceRecordV1, type TasteScopeRef } from '@shared/data/types/taste'

import { TasteStoreError, type TasteStore } from '../store/tasteStore'

export type TasteLearningSource = 'owner_explicit' | 'owner_correction'

export interface TasteCorrectionInput {
  readonly facet: string
  readonly scope: TasteScopeRef
  readonly value: unknown
  readonly source: TasteLearningSource
  readonly confidence?: number
}

const FORBIDDEN_VALUE_KEYS = new Set([
  'providerid',
  'modelid',
  'runtimeid',
  'endpoint',
  'apikey',
  'api_key',
  'token',
  'secret',
  'password',
  'url'
])

function findForbiddenKey(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findForbiddenKey(item)
      if (found) return found
    }
    return null
  }
  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      if (FORBIDDEN_VALUE_KEYS.has(key.toLowerCase())) return key
      const found = findForbiddenKey(nested)
      if (found) return found
    }
  }
  return null
}

function sameValue(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

export class TasteLearningEngine {
  constructor(private readonly store: TasteStore) {}

  public captureCorrection(input: TasteCorrectionInput): TastePreferenceRecordV1 {
    const facet = TasteFacetIdSchema.safeParse(input.facet)
    if (!facet.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'invalid facet')
    this.assertScope(input.scope)
    const forbidden = findForbiddenKey(input.value)
    if (forbidden) {
      throw new TasteStoreError('TASTE_VALIDATION_FAILED', `preference value contains forbidden key: ${forbidden}`)
    }
    const duplicate = this.store
      .listPreferences(true)
      .find(
        (record) =>
          record.facet === facet.data &&
          record.scope.type === input.scope.type &&
          record.scope.id === input.scope.id &&
          sameValue(record.value, input.value) &&
          record.status !== 'revoked'
      )
    if (duplicate) return duplicate

    const now = new Date().toISOString()
    const record: TastePreferenceRecordV1 = {
      preferenceId: randomUUID(),
      facet: facet.data,
      scope: { ...input.scope },
      value: input.value,
      confidence: input.confidence ?? 1,
      provenance: input.source,
      status: input.source === 'owner_explicit' ? 'active' : 'proposed',
      revision: 1,
      createdAt: now,
      updatedAt: now,
      dataClass: 'user_preference'
    }
    return this.store.savePreference(record)
  }

  public confirmCandidate(preferenceId: string): TastePreferenceRecordV1 {
    const record = this.store.getPreference(preferenceId)
    if (!record) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'candidate not found')
    if (record.status !== 'proposed') return record
    return this.store.setPreferenceStatus(preferenceId, 'active')
  }

  public rejectCandidate(preferenceId: string): TastePreferenceRecordV1 {
    return this.store.revokePreference(preferenceId, 'candidate rejected')
  }

  private assertScope(scope: TasteScopeRef): void {
    if (scope.type === 'global') {
      if (scope.id !== null) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'global scope must not have an id')
      return
    }
    if (!scope.id) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'scoped preference requires an id')
  }
}
