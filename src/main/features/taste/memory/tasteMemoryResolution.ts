import type { TasteMemoryRecordV1, TastePreferenceRecordV1, TasteScopeRef } from '@shared/data/types/taste'

import type { TasteService } from '../tasteService'
import { sameTasteScope } from './tasteMemoryAuthorization'
import { tokenizeMemoryText, type TasteMemoryScopeContext } from './tasteMemoryEngine'
import { normalizeMemoryText } from './tasteMemoryFingerprint'
import {
  suggestedScopeForHint,
  type TasteMemoryIntent,
  type TasteMemoryIntentPayload,
  type TastePreferenceIntent
} from './tasteMemoryIntent'

export type TasteMemoryReferenceCandidate = TasteMemoryRecordV1 | TastePreferenceRecordV1

export type TasteCorrectionResolution =
  | { readonly kind: 'memory'; readonly record: TasteMemoryRecordV1 }
  | { readonly kind: 'preference'; readonly record: TastePreferenceRecordV1 }
  | {
      readonly kind: 'ambiguous'
      readonly candidates: readonly TasteMemoryReferenceCandidate[]
      readonly message: string
    }
  | { readonly kind: 'not_found' }

export type TasteForgetResolution =
  | { readonly kind: 'memory'; readonly record: TasteMemoryRecordV1; readonly permanent: boolean }
  | { readonly kind: 'preference'; readonly record: TastePreferenceRecordV1 }
  | {
      readonly kind: 'ambiguous'
      readonly candidates: readonly TasteMemoryReferenceCandidate[]
      readonly message: string
    }
  | { readonly kind: 'not_found' }

export function resolveMemoryScopeForIntent(
  hint: 'global' | 'assistant',
  context: TasteMemoryScopeContext
): TasteScopeRef {
  return suggestedScopeForHint(hint, context)
}

export function scopeMatchesMemoryContext(scope: TasteScopeRef, context: TasteMemoryScopeContext): boolean {
  switch (scope.type) {
    case 'global':
      return true
    case 'project':
      return Boolean(context.projectId) && scope.id === context.projectId
    case 'assistant':
      return Boolean(context.assistantId) && scope.id === context.assistantId
    case 'agent':
      return Boolean(context.agentId) && scope.id === context.agentId
    case 'task':
      return Boolean(context.taskId) && scope.id === context.taskId
    default:
      return false
  }
}

function preferenceValueText(preference: TastePreferenceRecordV1): string {
  return typeof preference.value === 'string' ? preference.value : JSON.stringify(preference.value ?? '')
}

function parseLooseValue(value: string): string {
  return value.trim().replace(/^["'“”]+|["'“”]+$/g, '')
}

function preferenceValuesMatch(preference: TastePreferenceRecordV1, wanted: unknown): boolean {
  const current = preferenceValueText(preference)
  const target = typeof wanted === 'string' ? wanted : JSON.stringify(wanted ?? '')
  return current === target || parseLooseValue(target) === current
}

function memoryTokenSet(record: TasteMemoryRecordV1): Set<string> {
  return new Set(tokenizeMemoryText(`${record.kind} ${record.key} ${record.text}`))
}

function preferenceTokenSet(record: TastePreferenceRecordV1): Set<string> {
  return new Set(tokenizeMemoryText(`${record.facet} ${preferenceValueText(record)}`))
}

function countMatches(tokens: readonly string[], tokenSet: ReadonlySet<string>): number {
  let matches = 0
  for (const token of tokens) {
    if (tokenSet.has(token)) matches += 1
  }
  return matches
}

function memoryMatchScore(record: TasteMemoryRecordV1, tokens: readonly string[]): number {
  return countMatches(tokens, memoryTokenSet(record))
}

function preferenceMatchScore(record: TastePreferenceRecordV1, tokens: readonly string[]): number {
  return countMatches(tokens, preferenceTokenSet(record))
}

type Picked<T> =
  | { readonly kind: 'unique'; readonly item: T }
  | { readonly kind: 'ambiguous'; readonly tied: readonly T[] }
  | { readonly kind: 'none' }

function pickUniqueTop<T extends { readonly score: number }>(items: readonly T[]): Picked<T> {
  if (items.length === 0) return { kind: 'none' }
  let topScore = -Infinity
  for (const item of items) {
    if (item.score > topScore) topScore = item.score
  }
  const tied = items.filter((item) => item.score === topScore)
  if (tied.length > 1) return { kind: 'ambiguous', tied }
  return { kind: 'unique', item: tied[0] }
}

function activePreferencesInScope(
  service: TasteService,
  intent: Extract<TasteMemoryIntent, { action: 'correct' | 'forget' }>,
  context: TasteMemoryScopeContext
): TastePreferenceRecordV1[] {
  const active = service.listPreferences(true).filter((record) => record.status === 'active')
  if (intent.scopeHint === 'assistant') {
    const scope = resolveMemoryScopeForIntent('assistant', context)
    return active.filter((record) => sameTasteScope(record.scope, scope))
  }
  return active.filter((record) => scopeMatchesMemoryContext(record.scope, context))
}

function activeMemoriesInScope(
  service: TasteService,
  intent: Extract<TasteMemoryIntent, { action: 'correct' | 'forget' }>,
  context: TasteMemoryScopeContext
): TasteMemoryRecordV1[] {
  const active = service.listMemories().filter((record) => record.status === 'active')
  if (intent.scopeHint === 'assistant') {
    const scope = resolveMemoryScopeForIntent('assistant', context)
    return active.filter((record) => sameTasteScope(record.scope, scope))
  }
  return active.filter((record) => scopeMatchesMemoryContext(record.scope, context))
}

function resolveCorrectionMemory(
  pool: readonly TasteMemoryRecordV1[],
  wanted: TasteMemoryIntentPayload,
  oldHint: string | null
): TasteCorrectionResolution {
  const hintTokens = oldHint ? tokenizeMemoryText(oldHint) : []
  const exactSlot = pool.filter((record) => record.kind === wanted.kind && record.key === wanted.key)
  if (exactSlot.length > 0) {
    if (hintTokens.length > 0) {
      const scored = exactSlot
        .map((record) => ({ record, score: memoryMatchScore(record, hintTokens) }))
        .filter((item) => item.score > 0)
      const picked = pickUniqueTop(scored)
      if (picked.kind === 'unique') return { kind: 'memory', record: picked.item.record }
      if (picked.kind === 'ambiguous') {
        return {
          kind: 'ambiguous',
          candidates: picked.tied.map((item) => item.record),
          message:
            'Multiple active memories match the referenced value for this correction; ask the user which specific memory to correct before retrying. Nothing was changed.'
        }
      }
      return { kind: 'not_found' }
    }
    if (exactSlot.length === 1) return { kind: 'memory', record: exactSlot[0] }
    return {
      kind: 'ambiguous',
      candidates: exactSlot,
      message:
        'Multiple active memories share this slot; ask the user which specific memory to correct before retrying. Nothing was changed.'
    }
  }

  const fallbackTokens = oldHint ? hintTokens : tokenizeMemoryText(wanted.text)
  if (fallbackTokens.length === 0) return { kind: 'not_found' }
  const scored = pool
    .map((record) => ({ record, score: memoryMatchScore(record, fallbackTokens) }))
    .filter((item) => item.score > 0)
  const picked = pickUniqueTop(scored)
  if (picked.kind === 'ambiguous') {
    return {
      kind: 'ambiguous',
      candidates: picked.tied.map((item) => item.record),
      message:
        'Multiple active memories match this correction request; ask the user which specific memory to correct before retrying. Nothing was changed.'
    }
  }
  if (picked.kind === 'none') return { kind: 'not_found' }
  const minimumScore = oldHint ? 1 : 2
  if (picked.item.score < minimumScore) return { kind: 'not_found' }
  return { kind: 'memory', record: picked.item.record }
}

function resolveCorrectionPreference(
  pool: readonly TastePreferenceRecordV1[],
  wanted: TastePreferenceIntent,
  oldHint: string | null
): TasteCorrectionResolution {
  const hintTokens = oldHint ? tokenizeMemoryText(oldHint) : []
  const exactFacet = pool.filter((record) => record.facet === wanted.facet)
  if (exactFacet.length > 0) {
    if (hintTokens.length > 0) {
      const scored = exactFacet
        .map((record) => ({ record, score: preferenceMatchScore(record, hintTokens) }))
        .filter((item) => item.score > 0)
      const picked = pickUniqueTop(scored)
      if (picked.kind === 'unique') return { kind: 'preference', record: picked.item.record }
      if (picked.kind === 'ambiguous') {
        return {
          kind: 'ambiguous',
          candidates: picked.tied.map((item) => item.record),
          message:
            'Multiple active preferences match the referenced value for this correction; ask the user which specific preference to correct before retrying. Nothing was changed.'
        }
      }
      return { kind: 'not_found' }
    }
    if (exactFacet.length === 1) return { kind: 'preference', record: exactFacet[0] }
    return {
      kind: 'ambiguous',
      candidates: exactFacet,
      message:
        'Multiple active preferences share this facet; ask the user which specific preference to correct before retrying. Nothing was changed.'
    }
  }

  const fallbackTokens = oldHint
    ? hintTokens
    : tokenizeMemoryText(typeof wanted.value === 'string' ? wanted.value : JSON.stringify(wanted.value ?? ''))
  if (fallbackTokens.length === 0) return { kind: 'not_found' }
  const scored = pool
    .map((record) => ({ record, score: preferenceMatchScore(record, fallbackTokens) }))
    .filter((item) => item.score > 0)
  const picked = pickUniqueTop(scored)
  if (picked.kind === 'ambiguous') {
    return {
      kind: 'ambiguous',
      candidates: picked.tied.map((item) => item.record),
      message:
        'Multiple active preferences match this correction request; ask the user which specific preference to correct before retrying. Nothing was changed.'
    }
  }
  if (picked.kind === 'none') return { kind: 'not_found' }
  return { kind: 'preference', record: picked.item.record }
}

export function resolveMemoryCorrectionTarget(
  service: TasteService,
  intent: Extract<TasteMemoryIntent, { action: 'correct' }>,
  context: TasteMemoryScopeContext
): TasteCorrectionResolution {
  const target = intent.newTarget
  if (!target) return { kind: 'not_found' }
  if (target.type === 'memory' && target.memory) {
    return resolveCorrectionMemory(activeMemoriesInScope(service, intent, context), target.memory, intent.oldHint)
  }
  if (target.type === 'preference' && target.preference) {
    return resolveCorrectionPreference(
      activePreferencesInScope(service, intent, context),
      target.preference,
      intent.oldHint
    )
  }
  return { kind: 'not_found' }
}

function resolvePreferenceForget(
  pool: readonly TastePreferenceRecordV1[],
  wanted: TastePreferenceIntent,
  referenceTokens: readonly string[]
): TasteForgetResolution {
  const exact = pool.filter((record) => record.facet === wanted.facet && preferenceValuesMatch(record, wanted.value))
  if (exact.length === 1) return { kind: 'preference', record: exact[0] }
  if (exact.length > 1) {
    return {
      kind: 'ambiguous',
      candidates: exact,
      message:
        'Multiple active preferences match this forget request; ask the user which specific preference to forget before retrying. Nothing was changed.'
    }
  }
  if (referenceTokens.length === 0) return { kind: 'not_found' }
  const scored = pool
    .map((record) => ({ record, score: preferenceMatchScore(record, referenceTokens) }))
    .filter((item) => item.score > 0)
  const picked = pickUniqueTop(scored)
  if (picked.kind === 'ambiguous') {
    return {
      kind: 'ambiguous',
      candidates: picked.tied.map((item) => item.record),
      message:
        'Multiple active preferences match this forget request; ask the user which specific preference to forget before retrying. Nothing was changed.'
    }
  }
  if (picked.kind === 'none') return { kind: 'not_found' }
  return { kind: 'preference', record: picked.item.record }
}

function resolveMemoryForget(
  pool: readonly TasteMemoryRecordV1[],
  wanted: TasteMemoryIntentPayload,
  referenceText: string,
  permanent: boolean
): TasteForgetResolution {
  const normalizedWanted = normalizeMemoryText(wanted.text)
  const exact = pool.filter(
    (record) =>
      record.kind === wanted.kind && record.key === wanted.key && normalizeMemoryText(record.text) === normalizedWanted
  )
  if (exact.length === 1) return { kind: 'memory', record: exact[0], permanent }
  if (exact.length > 1) {
    return {
      kind: 'ambiguous',
      candidates: exact,
      message:
        'Multiple active memories match this forget request; ask the user which specific memory to forget before retrying. Nothing was changed.'
    }
  }
  const referenceTokens = tokenizeMemoryText(referenceText)
  if (referenceTokens.length === 0) return { kind: 'not_found' }
  const scored = pool
    .map((record) => ({ record, score: memoryMatchScore(record, referenceTokens) }))
    .filter((item) => item.score > 0)
  const picked = pickUniqueTop(scored)
  if (picked.kind === 'ambiguous') {
    return {
      kind: 'ambiguous',
      candidates: picked.tied.map((item) => item.record),
      message:
        'Multiple active memories match this forget request; ask the user which specific memory to forget before retrying. Nothing was changed.'
    }
  }
  if (picked.kind === 'none') return { kind: 'not_found' }
  return { kind: 'memory', record: picked.item.record, permanent }
}

function resolveReferenceForget(
  preferences: readonly TastePreferenceRecordV1[],
  memories: readonly TasteMemoryRecordV1[],
  referenceTokens: readonly string[],
  permanent: boolean,
  subject: 'memory' | 'preference' | 'any'
): TasteForgetResolution {
  if (referenceTokens.length === 0) return { kind: 'not_found' }
  const preferenceScored = preferences
    .map((record) => ({
      candidate: { kind: 'preference' as const, record },
      score: preferenceMatchScore(record, referenceTokens)
    }))
    .filter((item) => item.score > 0)
  const memoryScored = memories
    .map((record) => ({
      candidate: { kind: 'memory' as const, record },
      score: memoryMatchScore(record, referenceTokens)
    }))
    .filter((item) => item.score > 0)
  const combined = [...preferenceScored, ...memoryScored]
  const picked = pickUniqueTop(combined)
  if (picked.kind === 'none') return { kind: 'not_found' }
  if (picked.kind === 'ambiguous') {
    return {
      kind: 'ambiguous',
      candidates: picked.tied.map((item) => item.candidate.record),
      message: `Multiple active ${subject === 'any' ? 'memories or preferences' : `${subject === 'memory' ? 'memories' : 'preferences'}`} match this forget request; ask the user which specific item to forget before retrying. Nothing was changed.`
    }
  }
  const chosen = picked.item.candidate
  return chosen.kind === 'preference'
    ? { kind: 'preference', record: chosen.record }
    : { kind: 'memory', record: chosen.record, permanent }
}

export function resolveTasteMemoryForgetTarget(
  service: TasteService,
  intent: Extract<TasteMemoryIntent, { action: 'forget' }>,
  context: TasteMemoryScopeContext
): TasteForgetResolution {
  const allPreferences = activePreferencesInScope(service, intent, context)
  const allMemories = activeMemoriesInScope(service, intent, context)
  const rawText = intent.raw
  const wantsPreference = intent.target?.type === 'preference' || /\b(?:preferences?|preferencias?)\b/i.test(rawText)
  const wantsMemory =
    intent.target?.type === 'memory' || /\b(?:memory|memories|memorias?|recuerdos?|facts?|datos?)\b/i.test(rawText)

  if (intent.generic) {
    const preferences = wantsMemory && !wantsPreference ? [] : allPreferences
    const memories = wantsPreference && !wantsMemory ? [] : allMemories
    const candidates: TasteMemoryReferenceCandidate[] = [...preferences, ...memories]
    if (candidates.length === 0) return { kind: 'not_found' }
    if (candidates.length === 1) {
      const only = candidates[0]
      if ('preferenceId' in only) return { kind: 'preference', record: only }
      return { kind: 'memory', record: only, permanent: intent.permanent }
    }
    return {
      kind: 'ambiguous',
      candidates,
      message: `Multiple active ${
        preferences.length > 0 && memories.length > 0
          ? 'memories or preferences'
          : preferences.length > 0
            ? 'preferences'
            : 'memories'
      } match this generic forget request; ask the user which specific item to forget before retrying. Nothing was changed.`
    }
  }

  const referenceText = intent.reference ?? intent.target?.memory?.text ?? intent.target?.preference?.value ?? ''
  const referenceTokens = tokenizeMemoryText(typeof referenceText === 'string' ? referenceText : '')

  if (intent.target?.type === 'preference' && intent.target.preference) {
    return resolvePreferenceForget(allPreferences, intent.target.preference, referenceTokens)
  }
  if (intent.target?.type === 'memory' && intent.target.memory) {
    return resolveMemoryForget(
      allMemories,
      intent.target.memory,
      typeof intent.reference === 'string' ? intent.reference : intent.target.memory.text,
      intent.permanent
    )
  }

  const preferences = wantsMemory && !wantsPreference ? [] : allPreferences
  const memories = wantsPreference && !wantsMemory ? [] : allMemories
  return resolveReferenceForget(
    preferences,
    memories,
    referenceTokens,
    intent.permanent,
    preferences.length > 0 && memories.length > 0
      ? 'any'
      : preferences.length > 0
        ? 'preference'
        : memories.length > 0
          ? 'memory'
          : 'any'
  )
}
