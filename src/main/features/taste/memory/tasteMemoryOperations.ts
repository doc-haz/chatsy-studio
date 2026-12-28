import type { TasteMemoryRecordV1, TastePreferenceRecordV1, TasteScopeRef } from '@shared/data/types/taste'

import { formatTasteMemoryLine } from '../context/tasteMemoryCompiler'
import { TasteStoreError } from '../store/tasteStore'
import type { TasteService } from '../tasteService'
import { tokenizeMemoryText, type TasteMemoryScopeContext } from './tasteMemoryEngine'
import {
  extractAutoLearningCandidates,
  parseTasteMemoryIntent,
  suggestedScopeForHint,
  type TasteMemoryIntent,
  type TasteMemoryLanguage,
  type TasteMemoryTarget
} from './tasteMemoryIntent'

export type TasteMemoryOperationStatus = 'applied' | 'found' | 'empty' | 'failed' | 'candidate_proposed'

export type TasteMemoryOperationName = 'remember' | 'recall' | 'correct' | 'forget' | 'candidate'

export interface TasteMemoryOperationResult {
  readonly operation: TasteMemoryOperationName
  readonly status: TasteMemoryOperationStatus
  readonly code?: string
  readonly message: string
  readonly records?: readonly TasteMemoryRecordV1[]
  readonly preferences?: readonly TastePreferenceRecordV1[]
  readonly supersededIds?: readonly string[]
  readonly permanent?: boolean
  readonly language?: TasteMemoryLanguage
}

export interface TasteMemoryTurnContext {
  readonly query: string
  readonly operationResult?: TasteMemoryOperationResult
}

export interface TasteMemoryExecutionInput {
  readonly text: string
  readonly enabled: boolean
  readonly autoLearnEnabled: boolean
  readonly getService: () => TasteService | null
  readonly assistantId?: string
  readonly agentId?: string
  readonly projectId?: string
  readonly taskId?: string
}

function scopeMatchesContext(scope: TasteScopeRef, context: TasteMemoryScopeContext): boolean {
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

function preferenceMatchesTokens(preference: TastePreferenceRecordV1, queryTokens: readonly string[]): number {
  if (queryTokens.length === 0) return 1
  const recordTokens = new Set(
    tokenizeMemoryText(
      `${preference.facet} ${preferenceValueText(preference)} ${JSON.stringify(preference.value ?? '')}`
    )
  )
  let matches = 0
  for (const token of queryTokens) {
    if (recordTokens.has(token)) matches += 1
  }
  return matches
}

function memoryMatchesTokens(record: TasteMemoryRecordV1, queryTokens: readonly string[]): number {
  if (queryTokens.length === 0) return 1
  const recordTokens = new Set(tokenizeMemoryText(`${record.kind} ${record.key} ${record.text}`))
  let matches = 0
  for (const token of queryTokens) {
    if (recordTokens.has(token)) matches += 1
  }
  return matches
}

function failure(
  operation: TasteMemoryOperationName,
  code: string,
  message: string,
  language?: TasteMemoryLanguage
): TasteMemoryOperationResult {
  return { operation, status: 'failed', code, message, ...(language ? { language } : {}) }
}

function fromError(
  operation: TasteMemoryOperationName,
  error: unknown,
  language?: TasteMemoryLanguage
): TasteMemoryOperationResult {
  if (error instanceof TasteStoreError) {
    const message =
      error.code === 'TASTE_LOCKED'
        ? 'Credential Vault is locked; no memory was disclosed or changed.'
        : error.code === 'TASTE_SENSITIVE_CONTENT'
          ? 'Sensitive credential or secret content cannot be stored as memory.'
          : error.code === 'TASTE_NOT_FOUND'
            ? 'No matching active memory was found; nothing was changed.'
            : error.message || error.code
    return failure(operation, error.code, message, language)
  }
  return failure(operation, 'TASTE_ERROR', error instanceof Error ? error.message : String(error), language)
}

function resolveScope(hint: 'global' | 'assistant', context: TasteMemoryScopeContext): TasteScopeRef {
  return suggestedScopeForHint(hint, context)
}

function verifyPersistedMemory(service: TasteService, memoryId: string): TasteMemoryRecordV1 | null {
  return service.listMemories(true).find((record) => record.memoryId === memoryId) ?? null
}

function verifyPersistedPreference(service: TasteService, preferenceId: string): TastePreferenceRecordV1 | null {
  return service.listPreferences(true).find((record) => record.preferenceId === preferenceId) ?? null
}

function executeRemember(
  service: TasteService,
  intent: Extract<TasteMemoryIntent, { action: 'remember' }>,
  context: TasteMemoryScopeContext
): TasteMemoryOperationResult {
  if (!intent.target) {
    return failure(
      'remember',
      'TASTE_EMPTY_CONTENT',
      'No memory content was provided; nothing was saved. Ask the user what to remember.',
      intent.language
    )
  }
  const scope =
    intent.scopeHint === 'assistant' ? resolveScope(intent.scopeHint, context) : { type: 'global' as const, id: null }
  try {
    if (intent.target.type === 'preference' && intent.target.preference) {
      const saved = service.rememberPreferenceExplicit({
        facet: intent.target.preference.facet,
        scope,
        value: intent.target.preference.value,
        source: 'owner_explicit'
      })
      const verified = verifyPersistedPreference(service, saved.preferenceId)
      if (!verified || verified.status !== 'active') {
        return failure(
          'remember',
          'TASTE_VERIFY_FAILED',
          'The preference could not be verified; nothing was saved.',
          intent.language
        )
      }
      return {
        operation: 'remember',
        status: 'applied',
        message: `Saved preference ${verified.facet}.`,
        preferences: [verified],
        language: intent.language
      }
    }
    if (intent.target.type === 'memory' && intent.target.memory) {
      const saved = service.rememberMemory({
        kind: intent.target.memory.kind,
        key: intent.target.memory.key,
        text: intent.target.memory.text,
        scope,
        source: 'chat'
      })
      const verified = verifyPersistedMemory(service, saved.memoryId)
      if (!verified || verified.status !== 'active') {
        return failure(
          'remember',
          'TASTE_VERIFY_FAILED',
          'The memory could not be verified; nothing was saved.',
          intent.language
        )
      }
      return {
        operation: 'remember',
        status: 'applied',
        message: `Saved ${verified.kind.replace('_', ' ')} memory "${verified.key}".`,
        records: [verified],
        language: intent.language
      }
    }
    return failure(
      'remember',
      'TASTE_EMPTY_CONTENT',
      'No supported memory target was found; nothing was saved.',
      intent.language
    )
  } catch (error) {
    return fromError('remember', error, intent.language)
  }
}

function executeRecall(
  service: TasteService,
  intent: Extract<TasteMemoryIntent, { action: 'recall' }>,
  context: TasteMemoryScopeContext
): TasteMemoryOperationResult {
  try {
    const allActivePreferences = service
      .listPreferences(true)
      .filter((record) => record.status === 'active' && scopeMatchesContext(record.scope, context))
    const allActiveMemories = service
      .listMemories()
      .filter((record) => record.status === 'active' && scopeMatchesContext(record.scope, context))
    const queryTokens = intent.query ? tokenizeMemoryText(intent.query) : []
    let memories: TasteMemoryRecordV1[]
    let preferences: TastePreferenceRecordV1[]
    if (intent.all || !intent.query) {
      memories = allActiveMemories
        .slice()
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .slice(0, 50)
      preferences = allActivePreferences
        .slice()
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .slice(0, 50)
    } else {
      memories = service.searchMemories({ query: intent.query, context, limit: 8 }).map((item) => item.record)
      preferences = allActivePreferences
        .map((record) => ({ record, score: preferenceMatchesTokens(record, queryTokens) }))
        .filter((item) => item.score > 0)
        .sort((left, right) => right.score - left.score || right.record.updatedAt.localeCompare(left.record.updatedAt))
        .slice(0, 8)
        .map((item) => item.record)
    }
    if (memories.length === 0 && preferences.length === 0) {
      return {
        operation: 'recall',
        status: 'empty',
        message: 'No matching memories or preferences are stored.',
        records: [],
        preferences: [],
        language: intent.language
      }
    }
    return {
      operation: 'recall',
      status: 'found',
      message: `Found ${memories.length} memories and ${preferences.length} preferences.`,
      records: memories,
      preferences,
      language: intent.language
    }
  } catch (error) {
    return fromError('recall', error, intent.language)
  }
}

function findMemoryForCorrection(
  service: TasteService,
  target: TasteMemoryTarget | null,
  oldHint: string | null,
  content: string,
  context: TasteMemoryScopeContext
): TasteMemoryRecordV1 | null {
  const active = service
    .listMemories()
    .filter((record) => record.status === 'active' && scopeMatchesContext(record.scope, context))
  const wanted = target?.memory
  if (wanted) {
    const exactSlot = active.find(
      (record) =>
        record.kind === wanted.kind &&
        record.key === wanted.key &&
        (oldHint
          ? memoryMatchesTokens(record, tokenizeMemoryText(oldHint)) > 0 ||
            (record.kind === wanted.kind && record.key === wanted.key)
          : true)
    )
    if (exactSlot) return exactSlot
    const byKindKey = active
      .filter((record) => record.kind === wanted.kind && record.key === wanted.key)
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    if (byKindKey[0]) return byKindKey[0]
  }
  const hintTokens = tokenizeMemoryText(oldHint ?? content)
  if (hintTokens.length > 0) {
    const scored = active
      .map((record) => ({ record, score: memoryMatchesTokens(record, hintTokens) }))
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score || right.record.updatedAt.localeCompare(left.record.updatedAt))
    if (scored[0]) return scored[0].record
  }
  if (wanted) {
    const sameKind = active
      .filter((record) => record.kind === wanted.kind)
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    if (sameKind.length === 1) return sameKind[0]
  }
  return null
}

function executeCorrect(
  service: TasteService,
  intent: Extract<TasteMemoryIntent, { action: 'correct' }>,
  context: TasteMemoryScopeContext,
  options: { autoLearnEnabled: boolean; originalText: string }
): TasteMemoryOperationResult {
  if (!intent.newTarget) {
    return failure(
      'correct',
      'TASTE_EMPTY_CONTENT',
      'No corrected information was provided; nothing was changed.',
      intent.language
    )
  }
  const scope =
    intent.scopeHint === 'assistant' ? resolveScope(intent.scopeHint, context) : ({ type: 'global', id: null } as const)
  try {
    if (intent.newTarget.type === 'preference' && intent.newTarget.preference) {
      const active = service
        .listPreferences(true)
        .filter((record) => record.status === 'active' && scopeMatchesContext(record.scope, context))
      const queryTokens = tokenizeMemoryText(intent.oldHint ?? intent.newTarget.preference.value)
      const exactFacet = active
        .filter((record) => record.facet === intent.newTarget!.preference!.facet)
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
      const tokenMatch = active
        .map((record) => ({ record, score: preferenceMatchesTokens(record, queryTokens) }))
        .filter((item) => item.score > 0)
        .sort((left, right) => right.score - left.score || right.record.updatedAt.localeCompare(left.record.updatedAt))
      const existing = exactFacet[0] ?? tokenMatch[0]?.record ?? null
      if (!existing) {
        if (!intent.explicit && options.autoLearnEnabled) {
          try {
            const candidate = service.proposePreferenceCandidate({
              facet: intent.newTarget.preference.facet,
              scope,
              value: intent.newTarget.preference.value,
              source: 'owner_correction'
            })
            return {
              operation: 'candidate',
              status: 'candidate_proposed',
              message: `Preference candidate proposed (not active): ${candidate.facet}.`,
              preferences: [candidate],
              language: intent.language
            }
          } catch (error) {
            return fromError('correct', error, intent.language)
          }
        }
        return failure(
          'correct',
          'TASTE_NOT_FOUND',
          'No matching active preference was found to correct; nothing was changed.',
          intent.language
        )
      }
      const updated = service.correctPreference(existing.preferenceId, intent.newTarget.preference.value)
      const verified = verifyPersistedPreference(service, updated.preferenceId)
      if (
        !verified ||
        verified.status !== 'active' ||
        preferenceValueText(verified) !== intent.newTarget.preference.value
      ) {
        return failure(
          'correct',
          'TASTE_VERIFY_FAILED',
          'The correction could not be verified; nothing was changed.',
          intent.language
        )
      }
      return {
        operation: 'correct',
        status: 'applied',
        message: `Corrected preference ${verified.facet}.`,
        preferences: [verified],
        supersededIds: [existing.preferenceId],
        language: intent.language
      }
    }

    if (intent.newTarget.type === 'memory' && intent.newTarget.memory) {
      const existing = findMemoryForCorrection(service, intent.newTarget, intent.oldHint, intent.content, context)
      if (!existing) {
        if (!intent.explicit && options.autoLearnEnabled) {
          const outcome = service.proposeMemoryCandidate({
            kind: intent.newTarget.memory.kind,
            key: intent.newTarget.memory.key,
            text: intent.newTarget.memory.text,
            scope,
            source: 'chat',
            confidence: 0.55
          })
          if (outcome.created && outcome.record) {
            return {
              operation: 'candidate',
              status: 'candidate_proposed',
              message: `Memory candidate proposed (not active): ${outcome.record.key}.`,
              records: [outcome.record],
              language: intent.language
            }
          }
          return failure(
            'correct',
            outcome.reason === 'forgotten' ? 'TASTE_FORGOTTEN' : 'TASTE_NOT_FOUND',
            outcome.reason === 'forgotten'
              ? 'This information was previously forgotten and requires explicit renewed authorization to be learned again.'
              : 'No matching active memory was found to correct; nothing was changed.',
            intent.language
          )
        }
        return failure(
          'correct',
          'TASTE_NOT_FOUND',
          'No matching active memory was found to correct; nothing was changed.',
          intent.language
        )
      }
      const updated = service.supersedeMemoryWithCorrection(existing.memoryId, {
        kind: intent.newTarget.memory.kind,
        key: intent.newTarget.memory.key,
        text: intent.newTarget.memory.text,
        scope: existing.scope,
        source: 'chat'
      })
      const verified = verifyPersistedMemory(service, updated.memoryId)
      const superseded = verifyPersistedMemory(service, existing.memoryId)
      if (!verified || verified.status !== 'active' || !superseded || superseded.status !== 'superseded') {
        return failure(
          'correct',
          'TASTE_VERIFY_FAILED',
          'The correction could not be verified; nothing was changed.',
          intent.language
        )
      }
      return {
        operation: 'correct',
        status: 'applied',
        message: `Corrected memory ${verified.key}; previous value superseded.`,
        records: [verified],
        supersededIds: [existing.memoryId],
        language: intent.language
      }
    }
    return failure(
      'correct',
      'TASTE_EMPTY_CONTENT',
      'No supported correction target was found; nothing was changed.',
      intent.language
    )
  } catch (error) {
    return fromError('correct', error, intent.language)
  }
}

function prefersPreferenceFromText(text: string): boolean {
  return /\b(?:preference|preferencia|preferencias)\b/i.test(text)
}

function prefersMemoryFromText(text: string): boolean {
  return /\b(?:memory|memories|recuerdo|recuerdos|fact|fact|dato|datos)\b/i.test(text)
}

function executeForget(
  service: TasteService,
  intent: Extract<TasteMemoryIntent, { action: 'forget' }>,
  context: TasteMemoryScopeContext
): TasteMemoryOperationResult {
  try {
    const activePreferences = service
      .listPreferences(true)
      .filter((record) => record.status === 'active' && scopeMatchesContext(record.scope, context))
    const activeMemories = service
      .listMemories()
      .filter((record) => record.status === 'active' && scopeMatchesContext(record.scope, context))
    const wantsPreference = intent.target?.type === 'preference' || prefersPreferenceFromText(intent.raw)
    const wantsMemory = intent.target?.type === 'memory' || prefersMemoryFromText(intent.raw)
    let selectedPreference: TastePreferenceRecordV1 | null = null
    let selectedMemory: TasteMemoryRecordV1 | null = null

    if (intent.generic) {
      if (wantsPreference && !wantsMemory) {
        selectedPreference = [...activePreferences].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null
      } else if (wantsMemory && !wantsPreference) {
        selectedMemory = [...activeMemories].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null
      } else {
        const latestPreference =
          [...activePreferences].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null
        const latestMemory = [...activeMemories].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null
        if (latestMemory && (!latestPreference || latestMemory.updatedAt >= latestPreference.updatedAt)) {
          selectedMemory = latestMemory
        } else {
          selectedPreference = latestPreference
        }
      }
    } else {
      const referenceTokens = tokenizeMemoryText(
        intent.reference ?? intent.target?.preference?.value ?? intent.target?.memory?.text ?? ''
      )
      if (intent.target?.type === 'preference' && intent.target.preference) {
        const wanted = intent.target.preference
        selectedPreference =
          activePreferences.find(
            (record) =>
              record.facet === wanted.facet &&
              (preferenceValueText(record) === wanted.value ||
                parseLooseValue(wanted.value) === preferenceValueText(record))
          ) ?? null
        if (!selectedPreference) {
          const scored = activePreferences
            .map((record) => ({ record, score: preferenceMatchesTokens(record, referenceTokens) }))
            .filter((item) => item.score > 0)
            .sort((a, b) => b.score - a.score || b.record.updatedAt.localeCompare(a.record.updatedAt))
          selectedPreference = scored[0]?.record ?? null
        }
      } else if (intent.target?.type === 'memory' && intent.target.memory) {
        const wanted = intent.target.memory
        const byKey = activeMemories
          .filter((record) => record.kind === wanted.kind && record.key === wanted.key)
          .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        selectedMemory =
          activeMemories.find(
            (record) => record.kind === wanted.kind && record.key === wanted.key && record.text === wanted.text
          ) ??
          byKey[0] ??
          null
        if (!selectedMemory) {
          const scored = activeMemories
            .map((record) => ({ record, score: memoryMatchesTokens(record, referenceTokens) }))
            .filter((item) => item.score > 0)
            .sort((a, b) => b.score - a.score || b.record.updatedAt.localeCompare(a.record.updatedAt))
          selectedMemory = scored[0]?.record ?? null
        }
      } else if (referenceTokens.length > 0) {
        if (!wantsMemory || wantsPreference) {
          const prefScored = activePreferences
            .map((record) => ({ record, score: preferenceMatchesTokens(record, referenceTokens) }))
            .filter((item) => item.score > 0)
            .sort((a, b) => b.score - a.score || b.record.updatedAt.localeCompare(a.record.updatedAt))
          if (prefScored[0]) selectedPreference = prefScored[0].record
        }
        if (!wantsPreference || wantsMemory) {
          const memoryScored = activeMemories
            .map((record) => ({ record, score: memoryMatchesTokens(record, referenceTokens) }))
            .filter((item) => item.score > 0)
            .sort((a, b) => b.score - a.score || b.record.updatedAt.localeCompare(a.record.updatedAt))
          if (memoryScored[0] && (!selectedPreference || (memoryScored[0].score >= 2 && !wantsPreference))) {
            selectedMemory = memoryScored[0].record
          }
        }
      }
    }

    if (!selectedPreference && !selectedMemory) {
      return failure(
        'forget',
        'TASTE_NOT_FOUND',
        'No matching active memory or preference was found; nothing was forgotten.',
        intent.language
      )
    }

    if (selectedPreference) {
      const revoked = service.revokePreference(selectedPreference.preferenceId, 'forgotten via conversation')
      const verified = verifyPersistedPreference(service, revoked.preferenceId)
      if (!verified || verified.status !== 'revoked') {
        return failure(
          'forget',
          'TASTE_VERIFY_FAILED',
          'The revocation could not be verified; nothing was changed.',
          intent.language
        )
      }
      return {
        operation: 'forget',
        status: 'applied',
        message:
          'Preference revoked (reversible). Deleting a preference does not automatically delete the original conversation.',
        preferences: [verified],
        permanent: false,
        language: intent.language
      }
    }

    const memory = selectedMemory as TasteMemoryRecordV1
    if (intent.permanent) {
      const deleted = service.deleteMemory(memory.memoryId, 'permanently deleted via conversation')
      const remaining = service.listMemories(true).find((record) => record.memoryId === memory.memoryId)
      if (remaining) {
        return failure(
          'forget',
          'TASTE_VERIFY_FAILED',
          'Permanent deletion could not be verified; nothing was changed.',
          intent.language
        )
      }
      return {
        operation: 'forget',
        status: 'applied',
        message:
          'Memory permanently deleted (content purged) and a non-relearning tombstone was recorded. Deleting a memory does not automatically delete the original conversation.',
        records: [deleted.record],
        permanent: true,
        language: intent.language
      }
    }
    const revoked = service.revokeMemory(memory.memoryId, 'forgotten via conversation')
    const verified = verifyPersistedMemory(service, revoked.memoryId)
    if (!verified || verified.status !== 'revoked') {
      return failure(
        'forget',
        'TASTE_VERIFY_FAILED',
        'The revocation could not be verified; nothing was changed.',
        intent.language
      )
    }
    return {
      operation: 'forget',
      status: 'applied',
      message:
        'Memory revoked (reversible; it stays out of future prompts). Deleting a memory does not automatically delete the original conversation.',
      records: [verified],
      permanent: false,
      language: intent.language
    }
  } catch (error) {
    return fromError('forget', error, intent.language)
  }
}

function parseLooseValue(value: string): string {
  return value.trim().replace(/^["'“”]+|["'“”]+$/g, '')
}

function executeAutoLearning(service: TasteService, text: string): TasteMemoryOperationResult | undefined {
  const candidates = extractAutoLearningCandidates(text)
  const createdMemories: TasteMemoryRecordV1[] = []
  const createdPreferences: TastePreferenceRecordV1[] = []
  for (const candidate of candidates.slice(0, 2)) {
    try {
      if (candidate.target.type === 'preference' && candidate.target.preference) {
        const record = service.proposePreferenceCandidate({
          facet: candidate.target.preference.facet,
          scope: { type: 'global', id: null },
          value: candidate.target.preference.value,
          source: 'owner_correction',
          confidence: candidate.confidence
        })
        if (record.status === 'proposed' && record.provenance === 'conversation_candidate') {
          createdPreferences.push(record)
        }
        continue
      }
      if (candidate.target.type === 'memory' && candidate.target.memory) {
        const outcome = service.proposeMemoryCandidate({
          kind: candidate.target.memory.kind,
          key: candidate.target.memory.key,
          text: candidate.target.memory.text,
          scope: { type: 'global', id: null },
          source: 'chat',
          confidence: candidate.confidence
        })
        if (outcome.created && outcome.record) createdMemories.push(outcome.record)
      }
    } catch {
      // Automatic learning is best-effort and must never break the conversation.
    }
  }
  if (createdMemories.length === 0 && createdPreferences.length === 0) return undefined
  return {
    operation: 'candidate',
    status: 'candidate_proposed',
    message: `Stored ${createdMemories.length + createdPreferences.length} learning candidate(s) as proposed, pending owner confirmation.`,
    records: createdMemories,
    preferences: createdPreferences,
    language: 'unknown'
  }
}

export function executeTasteMemoryTurn(input: TasteMemoryExecutionInput): TasteMemoryTurnContext {
  const query = input.text
  const intent = parseTasteMemoryIntent(input.text)
  const scopeContext: TasteMemoryScopeContext = {
    assistantId: input.assistantId,
    agentId: input.agentId,
    projectId: input.projectId,
    taskId: input.taskId
  }

  if (intent.action === 'none') {
    if (!input.autoLearnEnabled) return { query }
    let service: TasteService | null
    try {
      service = input.getService()
    } catch {
      return { query }
    }
    if (!service) return { query }
    try {
      const operationResult = executeAutoLearning(service, input.text)
      return operationResult ? { query, operationResult } : { query }
    } catch {
      return { query }
    }
  }

  if (!input.enabled) {
    return {
      query,
      operationResult: failure(
        intent.action,
        'TASTE_DISABLED',
        'Taste Engine is disabled; no memory was saved, disclosed, corrected, or forgotten.',
        intent.language
      )
    }
  }

  let service: TasteService | null
  try {
    service = input.getService()
  } catch (error) {
    return { query, operationResult: fromError(intent.action, error, intent.language) }
  }
  if (!service) {
    return {
      query,
      operationResult: failure(
        intent.action,
        'TASTE_LOCKED',
        'Credential Vault is locked; no memory was disclosed or changed.',
        intent.language
      )
    }
  }

  let operationResult: TasteMemoryOperationResult
  switch (intent.action) {
    case 'remember':
      operationResult = executeRemember(service, intent, scopeContext)
      break
    case 'recall':
      operationResult = executeRecall(service, intent, scopeContext)
      break
    case 'correct':
      operationResult = executeCorrect(service, intent, scopeContext, {
        autoLearnEnabled: input.autoLearnEnabled,
        originalText: input.text
      })
      break
    case 'forget':
      operationResult = executeForget(service, intent, scopeContext)
      break
    default:
      operationResult = failure('remember', 'TASTE_ERROR', 'Unsupported memory operation.')
  }
  return { query, operationResult }
}

function escapePromptText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function buildTasteMemoryOperationPromptBlock(result: TasteMemoryOperationResult): string {
  const lines: string[] = []
  lines.push(`operation: ${result.operation}`)
  lines.push(`status: ${result.status}`)
  if (result.code) lines.push(`code: ${result.code}`)
  lines.push(`verified_summary: ${escapePromptText(result.message)}`)
  if (result.records && result.records.length > 0) {
    lines.push('records:')
    for (const record of result.records) {
      lines.push(formatTasteMemoryLine(record))
    }
  }
  if (result.preferences && result.preferences.length > 0) {
    lines.push('preferences:')
    for (const preference of result.preferences) {
      lines.push(
        `- [preference] ${preference.facet}: ${JSON.stringify(escapePromptText(typeof preference.value === 'string' ? preference.value : JSON.stringify(preference.value)))} (scope=${preference.scope.type}${preference.scope.id ? `:${preference.scope.id}` : ''})`
      )
    }
  }
  if (result.supersededIds && result.supersededIds.length > 0) {
    lines.push(`superseded_count: ${result.supersededIds.length}`)
  }
  if (result.status === 'candidate_proposed') {
    lines.push(
      'INSTRUCTION: This is only a proposed candidate, not active memory. Mention briefly and naturally that it awaits confirmation in Settings -> Información personal -> Taste, or omit if not relevant. Never treat it as active.'
    )
  } else if (result.status === 'failed') {
    lines.push(
      'INSTRUCTION: The memory operation FAILED. Never claim that information was saved, corrected, or forgotten. Briefly and truthfully explain the failure using the verified code above.'
    )
  } else if (result.status === 'found' || result.status === 'empty') {
    lines.push(
      'INSTRUCTION: Answer the recall request using ONLY the verified items listed above (or state that none are stored). Never invent or infer memories not listed.'
    )
  } else if (result.operation === 'remember') {
    lines.push(
      'INSTRUCTION: The memory write was verified and persisted. Confirm briefly and naturally what was remembered. Do not claim any other item was saved.'
    )
  } else if (result.operation === 'correct') {
    lines.push(
      'INSTRUCTION: The correction was verified and the previous value was superseded. Confirm briefly the new value. Do not repeat the superseded value as current.'
    )
  } else if (result.operation === 'forget') {
    lines.push(
      result.permanent
        ? 'INSTRUCTION: The memory was permanently deleted. Confirm briefly and note that the original conversation is not deleted automatically. Do not claim the memory is merely hidden if deletion succeeded.'
        : 'INSTRUCTION: The revocation was verified. Confirm briefly that the memory/preference is no longer active and note that the original conversation is not deleted automatically.'
    )
  }
  return `<memory_operation_result status="${result.status}" operation="${result.operation}">\n${lines.join('\n')}\n</memory_operation_result>`
}
