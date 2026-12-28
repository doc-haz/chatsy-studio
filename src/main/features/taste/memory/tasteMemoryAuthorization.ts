import type { TasteMemoryKind, TasteScopeRef } from '@shared/data/types/taste'

import { normalizeMemoryText } from './tasteMemoryFingerprint'

export type TasteMemoryAuthorizedOperation = 'remember' | 'correct' | 'forget'

export interface TasteMemoryAuthorizedTarget {
  readonly type: 'memory' | 'preference'
  readonly memoryId?: string
  readonly preferenceId?: string
  readonly kind?: TasteMemoryKind
  readonly key?: string
  readonly facet?: string
  readonly scope: TasteScopeRef
}

export interface TasteMemoryAuthorizedContent {
  readonly text?: string
  readonly value?: unknown
}

/**
 * CS-TASTE-002-A1: precise, per-turn authorization derived by main from the
 * current explicit user request. The native tool may only reproduce this exact
 * operation (same target, content/value, scope and modality); it can never
 * widen, substitute or contradict what main authorized.
 */
export interface TasteMemoryAuthorization {
  readonly operation: TasteMemoryAuthorizedOperation
  readonly target: TasteMemoryAuthorizedTarget | null
  readonly content: TasteMemoryAuthorizedContent | null
  readonly scope: TasteScopeRef | null
  readonly permanent: boolean
  readonly requiresClarification: boolean
  readonly clarificationMessage?: string
  readonly reason?: string
}

export function cloneTasteScope(scope: TasteScopeRef): TasteScopeRef {
  return { type: scope.type, id: scope.id }
}

export function sameTasteScope(
  left: TasteScopeRef | null | undefined,
  right: TasteScopeRef | null | undefined
): boolean {
  if (!left || !right) return false
  return left.type === right.type && (left.id ?? null) === (right.id ?? null)
}

export function sameAuthorizedText(left: unknown, right: unknown): boolean {
  if (typeof left !== 'string' || typeof right !== 'string') return false
  const normalizedLeft = normalizeMemoryText(left)
  const normalizedRight = normalizeMemoryText(right)
  return normalizedLeft.length > 0 && normalizedLeft === normalizedRight
}

function normalizeAuthorizationValue(value: unknown): unknown {
  if (value === undefined) return { __undefined: true }
  if (typeof value === 'number' && Number.isNaN(value)) return { __nan: true }
  if (Array.isArray(value)) return value.map((entry) => normalizeAuthorizationValue(entry))
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, normalizeAuthorizationValue(record[key])])
    )
  }
  return value
}

export function stableAuthorizationValueKey(value: unknown): string {
  return JSON.stringify(normalizeAuthorizationValue(value))
}

export function sameAuthorizedValue(left: unknown, right: unknown): boolean {
  return stableAuthorizationValueKey(left) === stableAuthorizationValueKey(right)
}

export function authorizeTargetIsMemory(
  target: TasteMemoryAuthorizedTarget | null | undefined
): target is TasteMemoryAuthorizedTarget & { kind: TasteMemoryKind; key: string } {
  return Boolean(target && target.type === 'memory' && target.kind && target.key)
}

export function authorizeTargetIsPreference(
  target: TasteMemoryAuthorizedTarget | null | undefined
): target is TasteMemoryAuthorizedTarget & { facet: string } {
  return Boolean(target && target.type === 'preference' && target.facet)
}
