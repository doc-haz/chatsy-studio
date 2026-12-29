import type { TasteMemoryRecordV1, TastePreferenceRecordV1, TasteScopeRef } from '@shared/data/types/taste'

import { formatTasteMemoryLine } from '../context/tasteMemoryCompiler'
import { TasteStoreError } from '../store/tasteStore'
import type { TasteService } from '../tasteService'
import {
  cloneTasteScope,
  sameAuthorizedValue,
  sameTasteScope,
  type TasteMemoryAuthorization,
  type TasteMemoryAuthorizedOperation
} from './tasteMemoryAuthorization'
import { tokenizeMemoryText, type TasteMemoryScopeContext } from './tasteMemoryEngine'
import { normalizeMemoryText } from './tasteMemoryFingerprint'
import {
  extractAutoLearningCandidates,
  parseTasteMemoryIntent,
  parseTasteMemoryIntents,
  suggestedScopeForHint,
  type TasteMemoryIntent,
  type TasteMemoryLanguage
} from './tasteMemoryIntent'
import { resolveMemoryCorrectionTarget, resolveTasteMemoryForgetTarget } from './tasteMemoryResolution'

export type TasteMemoryOperationStatus =
  | 'applied'
  | 'found'
  | 'empty'
  | 'failed'
  | 'partial'
  | 'candidate_proposed'
  | 'clarification_required'

export type TasteMemoryOperationName = 'remember' | 'recall' | 'correct' | 'forget' | 'candidate' | 'block_category'

export interface TasteMemoryOperationResult {
  readonly operation: TasteMemoryOperationName
  readonly status: TasteMemoryOperationStatus
  readonly code?: string
  readonly message: string
  readonly records?: readonly TasteMemoryRecordV1[]
  readonly preferences?: readonly TastePreferenceRecordV1[]
  readonly candidates?: readonly (TasteMemoryRecordV1 | TastePreferenceRecordV1)[]
  readonly supersededIds?: readonly string[]
  readonly purgedRevisions?: number
  readonly permanent?: boolean
  readonly alreadyApplied?: boolean
  readonly results?: readonly TasteMemoryOperationResult[]
  readonly language?: TasteMemoryLanguage
}

export interface TasteMemoryTurnContext {
  readonly query: string
  readonly operationResult?: TasteMemoryOperationResult
  readonly authorization?: TasteMemoryAuthorization
  /** CS-FINAL-001: every independently authorized and verified operation in a multi-operation message. */
  readonly operationResults?: readonly TasteMemoryOperationResult[]
  readonly authorizations?: readonly TasteMemoryAuthorization[]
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

function failure(
  operation: TasteMemoryOperationName,
  code: string,
  message: string,
  language?: TasteMemoryLanguage
): TasteMemoryOperationResult {
  return { operation, status: 'failed', code, message, ...(language ? { language } : {}) }
}

function clarificationRequired(
  operation: TasteMemoryOperationName,
  message: string,
  candidates: readonly (TasteMemoryRecordV1 | TastePreferenceRecordV1)[],
  language?: TasteMemoryLanguage
): TasteMemoryOperationResult {
  return {
    operation,
    status: 'clarification_required',
    code: 'TASTE_CLARIFICATION_REQUIRED',
    message,
    candidates,
    ...(language ? { language } : {})
  }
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

function buildRememberAuthorization(
  intent: Extract<TasteMemoryIntent, { action: 'remember' }>,
  context: TasteMemoryScopeContext
): TasteMemoryAuthorization {
  const scope = resolveScope(intent.scopeHint, context)
  if (!intent.target) {
    return {
      operation: 'remember',
      target: null,
      content: null,
      scope: null,
      permanent: false,
      requiresClarification: false,
      reason: 'empty_content'
    }
  }
  if (intent.target.type === 'memory' && intent.target.memory) {
    return {
      operation: 'remember',
      target: {
        type: 'memory',
        kind: intent.target.memory.kind,
        key: intent.target.memory.key,
        scope: cloneTasteScope(scope)
      },
      content: { text: intent.target.memory.text },
      scope: cloneTasteScope(scope),
      permanent: false,
      requiresClarification: false
    }
  }
  if (intent.target.type === 'preference' && intent.target.preference) {
    return {
      operation: 'remember',
      target: {
        type: 'preference',
        facet: intent.target.preference.facet,
        scope: cloneTasteScope(scope)
      },
      content: { value: intent.target.preference.value },
      scope: cloneTasteScope(scope),
      permanent: false,
      requiresClarification: false
    }
  }
  return {
    operation: 'remember',
    target: null,
    content: null,
    scope: null,
    permanent: false,
    requiresClarification: false,
    reason: 'empty_content'
  }
}

function runRemember(
  service: TasteService,
  intent: Extract<TasteMemoryIntent, { action: 'remember' }>,
  context: TasteMemoryScopeContext
): { operationResult: TasteMemoryOperationResult; authorization: TasteMemoryAuthorization } {
  const authorization = buildRememberAuthorization(intent, context)
  if (!intent.target || !authorization.target || !authorization.scope || !authorization.content) {
    return {
      operationResult: failure(
        'remember',
        'TASTE_EMPTY_CONTENT',
        'No memory content was provided; nothing was saved. Ask the user what to remember.',
        intent.language
      ),
      authorization
    }
  }
  const scope = authorization.scope
  try {
    if (intent.target.type === 'preference' && intent.target.preference) {
      const preferenceTarget = intent.target.preference
      const existing = service
        .listPreferences(true)
        .find(
          (record) =>
            record.status === 'active' &&
            record.facet === preferenceTarget.facet &&
            sameTasteScope(record.scope, scope) &&
            sameAuthorizedValue(record.value, preferenceTarget.value)
        )
      if (existing) {
        return {
          operationResult: {
            operation: 'remember',
            status: 'applied',
            alreadyApplied: true,
            message: `Preference ${existing.facet} was already saved with this value; no duplicate was created.`,
            preferences: [existing],
            language: intent.language
          },
          authorization
        }
      }
      const saved = service.rememberPreferenceExplicit({
        facet: preferenceTarget.facet,
        scope,
        value: preferenceTarget.value,
        source: 'owner_explicit'
      })
      const verified = verifyPersistedPreference(service, saved.preferenceId)
      if (!verified || verified.status !== 'active') {
        return {
          operationResult: failure(
            'remember',
            'TASTE_VERIFY_FAILED',
            'The preference could not be verified; nothing was saved.',
            intent.language
          ),
          authorization
        }
      }
      return {
        operationResult: {
          operation: 'remember',
          status: 'applied',
          message: `Saved preference ${verified.facet}.`,
          preferences: [verified],
          language: intent.language
        },
        authorization
      }
    }
    if (intent.target.type === 'memory' && intent.target.memory) {
      const memoryTarget = intent.target.memory
      const existing = service
        .listMemories()
        .find(
          (record) =>
            record.status === 'active' &&
            record.kind === memoryTarget.kind &&
            record.key === memoryTarget.key &&
            sameTasteScope(record.scope, scope) &&
            normalizeMemoryText(record.text) === normalizeMemoryText(memoryTarget.text)
        )
      if (existing) {
        return {
          operationResult: {
            operation: 'remember',
            status: 'applied',
            alreadyApplied: true,
            message: `Memory "${existing.key}" was already saved with this value; no duplicate was created.`,
            records: [existing],
            language: intent.language
          },
          authorization
        }
      }
      const saved = service.rememberMemory({
        kind: memoryTarget.kind,
        key: memoryTarget.key,
        text: memoryTarget.text,
        scope,
        source: 'chat'
      })
      const verified = verifyPersistedMemory(service, saved.memoryId)
      if (!verified || verified.status !== 'active') {
        return {
          operationResult: failure(
            'remember',
            'TASTE_VERIFY_FAILED',
            'The memory could not be verified; nothing was saved.',
            intent.language
          ),
          authorization
        }
      }
      return {
        operationResult: {
          operation: 'remember',
          status: 'applied',
          message: `Saved ${verified.kind.replace('_', ' ')} memory "${verified.key}".`,
          records: [verified],
          language: intent.language
        },
        authorization
      }
    }
    return {
      operationResult: failure(
        'remember',
        'TASTE_EMPTY_CONTENT',
        'No supported memory target was found; nothing was saved.',
        intent.language
      ),
      authorization
    }
  } catch (error) {
    return { operationResult: fromError('remember', error, intent.language), authorization }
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

function clarificationAuthorization(
  operation: TasteMemoryAuthorizedOperation,
  message: string
): TasteMemoryAuthorization {
  return {
    operation,
    target: null,
    content: null,
    scope: null,
    permanent: false,
    requiresClarification: true,
    clarificationMessage: message,
    reason: 'ambiguous_target'
  }
}

function unresolvedAuthorization(operation: TasteMemoryAuthorizedOperation, reason: string): TasteMemoryAuthorization {
  return {
    operation,
    target: null,
    content: null,
    scope: null,
    permanent: false,
    requiresClarification: false,
    reason
  }
}

function runCorrect(
  service: TasteService,
  intent: Extract<TasteMemoryIntent, { action: 'correct' }>,
  context: TasteMemoryScopeContext,
  options: { autoLearnEnabled: boolean }
): { operationResult: TasteMemoryOperationResult; authorization: TasteMemoryAuthorization } {
  if (!intent.newTarget) {
    return {
      operationResult: failure(
        'correct',
        'TASTE_EMPTY_CONTENT',
        'No corrected information was provided; nothing was changed.',
        intent.language
      ),
      authorization: unresolvedAuthorization('correct', 'empty_content')
    }
  }
  const scope = resolveScope(intent.scopeHint, context)
  try {
    const resolution = resolveMemoryCorrectionTarget(service, intent, context)
    if (resolution.kind === 'ambiguous') {
      return {
        operationResult: clarificationRequired('correct', resolution.message, resolution.candidates, intent.language),
        authorization: clarificationAuthorization('correct', resolution.message)
      }
    }
    if (resolution.kind === 'not_found') {
      if (!intent.explicit && options.autoLearnEnabled) {
        if (intent.newTarget.type === 'preference' && intent.newTarget.preference) {
          const candidate = service.proposePreferenceCandidate({
            facet: intent.newTarget.preference.facet,
            scope,
            value: intent.newTarget.preference.value,
            source: 'owner_correction'
          })
          return {
            operationResult: {
              operation: 'candidate',
              status: 'candidate_proposed',
              message: `Preference candidate proposed (not active): ${candidate.facet}.`,
              preferences: [candidate],
              language: intent.language
            },
            authorization: unresolvedAuthorization('correct', 'candidate_only')
          }
        }
        if (intent.newTarget.type === 'memory' && intent.newTarget.memory) {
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
              operationResult: {
                operation: 'candidate',
                status: 'candidate_proposed',
                message: `Memory candidate proposed (not active): ${outcome.record.key}.`,
                records: [outcome.record],
                language: intent.language
              },
              authorization: unresolvedAuthorization('correct', 'candidate_only')
            }
          }
          const code = outcome.reason === 'forgotten' ? 'TASTE_FORGOTTEN' : 'TASTE_NOT_FOUND'
          return {
            operationResult: failure(
              'correct',
              code,
              outcome.reason === 'forgotten'
                ? 'This information was previously forgotten and requires explicit renewed authorization to be learned again.'
                : 'No matching active memory was found to correct; nothing was changed.',
              intent.language
            ),
            authorization: unresolvedAuthorization('correct', 'not_found')
          }
        }
      }
      return {
        operationResult: failure(
          'correct',
          'TASTE_NOT_FOUND',
          intent.newTarget.type === 'preference'
            ? 'No matching active preference was found to correct; nothing was changed.'
            : 'No matching active memory was found to correct; nothing was changed.',
          intent.language
        ),
        authorization: unresolvedAuthorization('correct', 'not_found')
      }
    }

    if (resolution.kind === 'preference' && intent.newTarget.type === 'preference' && intent.newTarget.preference) {
      const existing = resolution.record
      const newValue = intent.newTarget.preference.value
      const authorization: TasteMemoryAuthorization = {
        operation: 'correct',
        target: {
          type: 'preference',
          preferenceId: existing.preferenceId,
          facet: existing.facet,
          scope: cloneTasteScope(existing.scope)
        },
        content: { value: newValue },
        scope: cloneTasteScope(existing.scope),
        permanent: false,
        requiresClarification: false
      }
      if (sameAuthorizedValue(existing.value, newValue)) {
        return {
          operationResult: {
            operation: 'correct',
            status: 'applied',
            alreadyApplied: true,
            message: `Preference ${existing.facet} already had this value; no duplicate revision was created.`,
            preferences: [existing],
            language: intent.language
          },
          authorization
        }
      }
      const updated = service.correctPreference(existing.preferenceId, newValue)
      const verified = verifyPersistedPreference(service, updated.preferenceId)
      const expectedValue = typeof newValue === 'string' ? newValue : JSON.stringify(newValue ?? '')
      if (
        !verified ||
        verified.status !== 'active' ||
        verified.preferenceId !== existing.preferenceId ||
        preferenceValueText(verified) !== expectedValue
      ) {
        return {
          operationResult: failure(
            'correct',
            'TASTE_VERIFY_FAILED',
            'The correction could not be verified; nothing was changed.',
            intent.language
          ),
          authorization
        }
      }
      return {
        operationResult: {
          operation: 'correct',
          status: 'applied',
          message: `Corrected preference ${verified.facet}.`,
          preferences: [verified],
          supersededIds: [existing.preferenceId],
          language: intent.language
        },
        authorization
      }
    }

    if (resolution.kind === 'memory' && intent.newTarget.type === 'memory' && intent.newTarget.memory) {
      const existing = resolution.record
      const replacement = intent.newTarget.memory
      const authorization: TasteMemoryAuthorization = {
        operation: 'correct',
        target: {
          type: 'memory',
          memoryId: existing.memoryId,
          kind: replacement.kind,
          key: replacement.key,
          scope: cloneTasteScope(existing.scope)
        },
        content: { text: replacement.text },
        scope: cloneTasteScope(existing.scope),
        permanent: false,
        requiresClarification: false
      }
      if (
        existing.kind === replacement.kind &&
        existing.key === replacement.key &&
        normalizeMemoryText(existing.text) === normalizeMemoryText(replacement.text)
      ) {
        return {
          operationResult: {
            operation: 'correct',
            status: 'applied',
            alreadyApplied: true,
            message: `Memory "${existing.key}" already had this value; no duplicate revision was created.`,
            records: [existing],
            language: intent.language
          },
          authorization
        }
      }
      const updated = service.supersedeMemoryWithCorrection(existing.memoryId, {
        kind: replacement.kind,
        key: replacement.key,
        text: replacement.text,
        scope: existing.scope,
        source: 'chat'
      })
      const verified = verifyPersistedMemory(service, updated.memoryId)
      const superseded = verifyPersistedMemory(service, existing.memoryId)
      if (!verified || verified.status !== 'active' || !superseded || superseded.status !== 'superseded') {
        return {
          operationResult: failure(
            'correct',
            'TASTE_VERIFY_FAILED',
            'The correction could not be verified; nothing was changed.',
            intent.language
          ),
          authorization
        }
      }
      return {
        operationResult: {
          operation: 'correct',
          status: 'applied',
          message: `Corrected memory ${verified.key}; previous value superseded.`,
          records: [verified],
          supersededIds: [existing.memoryId],
          language: intent.language
        },
        authorization
      }
    }

    return {
      operationResult: failure(
        'correct',
        'TASTE_EMPTY_CONTENT',
        'No supported correction target was found; nothing was changed.',
        intent.language
      ),
      authorization: unresolvedAuthorization('correct', 'empty_content')
    }
  } catch (error) {
    return {
      operationResult: fromError('correct', error, intent.language),
      authorization: unresolvedAuthorization('correct', 'error')
    }
  }
}

function runForget(
  service: TasteService,
  intent: Extract<TasteMemoryIntent, { action: 'forget' }>,
  context: TasteMemoryScopeContext
): { operationResult: TasteMemoryOperationResult; authorization: TasteMemoryAuthorization } {
  try {
    const resolution = resolveTasteMemoryForgetTarget(service, intent, context)
    if (resolution.kind === 'ambiguous') {
      return {
        operationResult: clarificationRequired('forget', resolution.message, resolution.candidates, intent.language),
        authorization: clarificationAuthorization('forget', resolution.message)
      }
    }
    if (resolution.kind === 'not_found') {
      return {
        operationResult: failure(
          'forget',
          'TASTE_NOT_FOUND',
          'No matching active memory or preference was found; nothing was forgotten.',
          intent.language
        ),
        authorization: unresolvedAuthorization('forget', 'not_found')
      }
    }

    if (resolution.kind === 'preference') {
      const preference = resolution.record
      const authorization: TasteMemoryAuthorization = {
        operation: 'forget',
        target: {
          type: 'preference',
          preferenceId: preference.preferenceId,
          facet: preference.facet,
          scope: cloneTasteScope(preference.scope)
        },
        content: { value: preference.value },
        scope: cloneTasteScope(preference.scope),
        permanent: false,
        requiresClarification: false
      }
      const revoked = service.revokePreference(preference.preferenceId, 'forgotten via conversation')
      const verified = verifyPersistedPreference(service, revoked.preferenceId)
      if (!verified || verified.status !== 'revoked') {
        return {
          operationResult: failure(
            'forget',
            'TASTE_VERIFY_FAILED',
            'The revocation could not be verified; nothing was changed.',
            intent.language
          ),
          authorization
        }
      }
      return {
        operationResult: {
          operation: 'forget',
          status: 'applied',
          message:
            'Preference revoked (reversible). Deleting a preference does not automatically delete the original conversation.',
          preferences: [verified],
          permanent: false,
          language: intent.language
        },
        authorization
      }
    }

    const memory = resolution.record
    const permanent = resolution.permanent
    const authorization: TasteMemoryAuthorization = {
      operation: 'forget',
      target: {
        type: 'memory',
        memoryId: memory.memoryId,
        kind: memory.kind,
        key: memory.key,
        scope: cloneTasteScope(memory.scope)
      },
      content: { text: memory.text },
      scope: cloneTasteScope(memory.scope),
      permanent,
      requiresClarification: false
    }

    if (permanent) {
      const deleted = service.deleteMemory(memory.memoryId, 'permanently deleted via conversation')
      const purgedIds = new Set(deleted.purged.map((record) => record.memoryId))
      const remaining = service.listMemories(true).filter((record) => purgedIds.has(record.memoryId))
      const tombstonePersisted = service
        .listTombstones()
        .some((tombstone) => tombstone.tombstoneId === deleted.tombstone.tombstoneId)
      if (remaining.length > 0 || !tombstonePersisted) {
        return {
          operationResult: failure(
            'forget',
            'TASTE_VERIFY_FAILED',
            'Permanent deletion could not be verified; nothing was changed.',
            intent.language
          ),
          authorization
        }
      }
      const purgedRevisions = Math.max(0, deleted.purged.length - 1)
      return {
        operationResult: {
          operation: 'forget',
          status: 'applied',
          message:
            purgedRevisions > 0
              ? `Memory permanently deleted (content purged, including ${purgedRevisions} historical revision(s) of the same fact) and a non-relearning tombstone was recorded. Deleting a memory does not automatically delete the original conversation.`
              : 'Memory permanently deleted (content purged) and a non-relearning tombstone was recorded. Deleting a memory does not automatically delete the original conversation.',
          records: [deleted.record],
          purgedRevisions,
          permanent: true,
          language: intent.language
        },
        authorization
      }
    }

    const revoked = service.revokeMemory(memory.memoryId, 'forgotten via conversation')
    const verified = verifyPersistedMemory(service, revoked.memoryId)
    if (!verified || verified.status !== 'revoked') {
      return {
        operationResult: failure(
          'forget',
          'TASTE_VERIFY_FAILED',
          'The revocation could not be verified; nothing was changed.',
          intent.language
        ),
        authorization
      }
    }
    return {
      operationResult: {
        operation: 'forget',
        status: 'applied',
        message:
          'Memory revoked (reversible; it stays out of future prompts). Deleting a memory does not automatically delete the original conversation.',
        records: [verified],
        permanent: false,
        language: intent.language
      },
      authorization
    }
  } catch (error) {
    return {
      operationResult: fromError('forget', error, intent.language),
      authorization: unresolvedAuthorization('forget', 'error')
    }
  }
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

function operationName(action: TasteMemoryIntent['action']): TasteMemoryOperationResult['operation'] {
  return action === 'none' ? 'remember' : action
}

function aggregateBatchResults(results: readonly TasteMemoryOperationResult[]): TasteMemoryOperationResult {
  if (results.length === 1) return results[0]
  const succeeded = results.filter(
    (result) => result.status === 'applied' || result.status === 'found' || result.status === 'empty'
  ).length
  const failed = results.length - succeeded
  const status: TasteMemoryOperationStatus =
    succeeded === results.length
      ? 'applied'
      : succeeded === 0
        ? results.some((result) => result.status === 'clarification_required')
          ? 'clarification_required'
          : 'failed'
        : 'partial'
  const parts = results.map(
    (result, index) =>
      `(${index + 1}) ${result.status}${result.alreadyApplied ? ' (already applied)' : ''}: ${result.message}`
  )
  const message =
    status === 'partial'
      ? `Partial success: ${succeeded} of ${results.length} operations applied; ${failed} failed or rejected. ${parts.join(' ')}`
      : status === 'applied'
        ? `All ${results.length} operations were verified and applied. ${parts.join(' ')}`
        : `No operation was applied. ${parts.join(' ')}`
  return {
    operation: results[0].operation,
    status,
    ...(status === 'partial' ? { code: 'TASTE_PARTIAL_SUCCESS' } : {}),
    message,
    records: results.flatMap((result) => result.records ?? []),
    preferences: results.flatMap((result) => result.preferences ?? []),
    ...(results.some((result) => result.candidates?.length)
      ? { candidates: results.flatMap((result) => result.candidates ?? []) }
      : {}),
    ...(results.some((result) => result.supersededIds?.length)
      ? { supersededIds: results.flatMap((result) => result.supersededIds ?? []) }
      : {}),
    ...(results.some((result) => result.purgedRevisions)
      ? { purgedRevisions: results.reduce((sum, result) => sum + (result.purgedRevisions ?? 0), 0) }
      : {}),
    ...(results.every((result) => result.permanent === true) ? { permanent: true } : {}),
    results,
    ...(results[0].language ? { language: results[0].language } : {})
  }
}

function runBlockCategory(
  service: TasteService,
  intent: Extract<TasteMemoryIntent, { action: 'block_category' }>,
  context: TasteMemoryScopeContext
): TasteMemoryOperationResult {
  const scope = resolveScope(intent.scopeHint, context)
  try {
    const { tombstone, purged } = service.blockMemoryCategory({ kind: intent.kind, key: intent.key, scope })
    const verified = service.listTombstones().find((item) => item.tombstoneId === tombstone.tombstoneId)
    if (!verified || verified.scopeKind !== 'category') {
      return failure(
        'block_category',
        'TASTE_VERIFY_FAILED',
        'The category block could not be verified; nothing was changed.',
        intent.language
      )
    }
    return {
      operation: 'block_category',
      status: 'applied',
      message: `The "${intent.key}" memory category is now blocked from automatic learning for this scope${purged.length > 0 ? `; ${purged.length} existing memory revision(s) were permanently purged` : ''}. Other categories are unchanged.`,
      ...(purged.length > 0 ? { purgedRevisions: purged.length } : {}),
      language: intent.language
    }
  } catch (error) {
    return fromError('block_category', error, intent.language)
  }
}

export function executeTasteMemoryTurn(input: TasteMemoryExecutionInput): TasteMemoryTurnContext {
  const query = input.text
  const intents = parseTasteMemoryIntents(input.text)
  const intent = intents[0] ?? parseTasteMemoryIntent(input.text)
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
    const disabled = failure(
      intent.action,
      'TASTE_DISABLED',
      'Taste Engine is disabled; no memory was saved, disclosed, corrected, or forgotten.',
      intent.language
    )
    const disabledAuth = intent.action === 'remember' ? buildRememberAuthorization(intent, scopeContext) : undefined
    if (intents.length > 1) {
      const results = intents.map((item) =>
        failure(
          operationName(item.action),
          'TASTE_DISABLED',
          'Taste Engine is disabled; no memory was saved, disclosed, corrected, or forgotten.',
          item.language
        )
      )
      const authorizations = intents
        .filter((item): item is Extract<TasteMemoryIntent, { action: 'remember' }> => item.action === 'remember')
        .map((item) => buildRememberAuthorization(item, scopeContext))
      return {
        query,
        operationResult: aggregateBatchResults(results),
        operationResults: results,
        authorizations
      }
    }
    return {
      query,
      operationResult: disabled,
      ...(disabledAuth ? { authorization: disabledAuth } : {})
    }
  }

  let service: TasteService | null
  try {
    service = input.getService()
  } catch (error) {
    if (intents.length > 1) {
      const results = intents.map((item) => fromError(operationName(item.action), error, item.language))
      const authorizations = intents
        .filter((item): item is Extract<TasteMemoryIntent, { action: 'remember' }> => item.action === 'remember')
        .map((item) => buildRememberAuthorization(item, scopeContext))
      return {
        query,
        operationResult: aggregateBatchResults(results),
        operationResults: results,
        authorizations
      }
    }
    return {
      query,
      operationResult: fromError(intent.action, error, intent.language),
      ...(intent.action === 'remember' ? { authorization: buildRememberAuthorization(intent, scopeContext) } : {})
    }
  }
  if (!service) {
    if (intents.length > 1) {
      const results = intents.map((item) =>
        failure(
          operationName(item.action),
          'TASTE_LOCKED',
          'Credential Vault is locked; no memory was disclosed or changed.',
          item.language
        )
      )
      const authorizations = intents
        .filter((item): item is Extract<TasteMemoryIntent, { action: 'remember' }> => item.action === 'remember')
        .map((item) => buildRememberAuthorization(item, scopeContext))
      return {
        query,
        operationResult: aggregateBatchResults(results),
        operationResults: results,
        authorizations
      }
    }
    return {
      query,
      operationResult: failure(
        intent.action,
        'TASTE_LOCKED',
        'Credential Vault is locked; no memory was disclosed or changed.',
        intent.language
      ),
      ...(intent.action === 'remember' ? { authorization: buildRememberAuthorization(intent, scopeContext) } : {})
    }
  }

  if (intents.length > 1) {
    const results: TasteMemoryOperationResult[] = []
    const authorizations: TasteMemoryAuthorization[] = []
    for (const item of intents) {
      if (item.action === 'remember') {
        const { operationResult, authorization } = runRemember(service, item, scopeContext)
        results.push(operationResult)
        authorizations.push(authorization)
      } else if (item.action === 'correct') {
        const { operationResult, authorization } = runCorrect(service, item, scopeContext, {
          autoLearnEnabled: input.autoLearnEnabled
        })
        results.push(operationResult)
        authorizations.push(authorization)
      } else if (item.action === 'forget') {
        const { operationResult, authorization } = runForget(service, item, scopeContext)
        results.push(operationResult)
        authorizations.push(authorization)
      } else if (item.action === 'recall') {
        const operationResult = executeRecall(service, item, scopeContext)
        results.push(operationResult)
        authorizations.push(unresolvedAuthorization('forget', 'read_only'))
      } else {
        results.push(
          failure('remember', 'TASTE_EMPTY_CONTENT', 'No supported memory operation was found.', item.language)
        )
        authorizations.push(unresolvedAuthorization('remember', 'empty_content'))
      }
    }
    const aggregate = aggregateBatchResults(results)
    const alignedAuthorizations = authorizations.filter((_, index) => results[index]?.operation !== 'recall')
    return {
      query,
      operationResult: aggregate,
      operationResults: results,
      authorizations: alignedAuthorizations
    }
  }

  if (intent.action === 'remember') {
    const { operationResult, authorization } = runRemember(service, intent, scopeContext)
    return { query, operationResult, authorization }
  }
  if (intent.action === 'recall') {
    return { query, operationResult: executeRecall(service, intent, scopeContext) }
  }
  if (intent.action === 'correct') {
    const { operationResult, authorization } = runCorrect(service, intent, scopeContext, {
      autoLearnEnabled: input.autoLearnEnabled
    })
    return { query, operationResult, authorization }
  }
  if (intent.action === 'forget') {
    const { operationResult, authorization } = runForget(service, intent, scopeContext)
    return { query, operationResult, authorization }
  }
  if (intent.action === 'block_category') {
    return { query, operationResult: runBlockCategory(service, intent, scopeContext) }
  }
  return { query, operationResult: failure('remember', 'TASTE_ERROR', 'Unsupported memory operation.') }
}

function escapePromptText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function formatPromptPreference(preference: TastePreferenceRecordV1): string {
  return `- [preference] ${preference.facet}: ${JSON.stringify(escapePromptText(typeof preference.value === 'string' ? preference.value : JSON.stringify(preference.value)))} (scope=${preference.scope.type}${preference.scope.id ? `:${preference.scope.id}` : ''})`
}

export function buildTasteMemoryOperationPromptBlock(result: TasteMemoryOperationResult): string {
  const lines: string[] = []
  lines.push(`operation: ${result.operation}`)
  lines.push(`status: ${result.status}`)
  if (result.alreadyApplied) lines.push('previously_applied: true')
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
      lines.push(formatPromptPreference(preference))
    }
  }
  if (result.candidates && result.candidates.length > 0) {
    lines.push('possible_matches:')
    for (const candidate of result.candidates) {
      if ('memoryId' in candidate) lines.push(formatTasteMemoryLine(candidate))
      else lines.push(formatPromptPreference(candidate))
    }
  }
  if (result.supersededIds && result.supersededIds.length > 0) {
    lines.push(`superseded_count: ${result.supersededIds.length}`)
  }
  if (result.purgedRevisions && result.purgedRevisions > 0) {
    lines.push(`purged_historical_revisions: ${result.purgedRevisions}`)
  }
  if (result.status === 'candidate_proposed') {
    lines.push(
      'INSTRUCTION: This is only a proposed candidate, not active memory. Mention briefly and naturally that it awaits confirmation in Settings -> Información personal -> Taste, or omit if not relevant. Never treat it as active.'
    )
  } else if (result.status === 'clarification_required') {
    lines.push(
      'INSTRUCTION: The request is AMBIGUOUS and NOTHING was changed. Present EVERY entry in possible_matches as a numbered option with its friendly description and saved content, then ask the user which specific option to choose. Never reply "choose an option" without listing the options. Clarify that forgetting via chat only revokes reversibly (it can be restored); permanent deletion happens only when the user explicitly requests permanent deletion. Do not guess, do not select the most recent item, and never claim that anything was saved, corrected, revoked, or permanently deleted.'
    )
  } else if (result.status === 'partial') {
    lines.push(
      'INSTRUCTION: This turn had PARTIAL SUCCESS. Treat every memory_operation_result block as authoritative and report each operation separately: clearly state which operations were applied or already applied, and which failed or were rejected. Never present a failed operation as saved and never hide a successful one.'
    )
  } else if (result.status === 'failed') {
    lines.push(
      'INSTRUCTION: The memory operation FAILED. Never claim that information was saved, corrected, or forgotten. If another memory_operation_result block in this turn succeeded, report that other success separately. Briefly and truthfully explain this failure using the verified code above.'
    )
  } else if (result.status === 'found' || result.status === 'empty') {
    lines.push(
      'INSTRUCTION: Answer the recall request using ONLY the verified items listed above (or state that none are stored). Never invent or infer memories not listed.'
    )
  } else if (result.operation === 'block_category') {
    lines.push(
      'INSTRUCTION: The user explicitly blocked this entire memory category from automatic learning. Confirm briefly that automatic learning/import for this category is blocked and that existing category memories were purged if reported above. Do not claim this was only a single memory deletion. Do not call taste_memory for this request.'
    )
  } else if (result.operation === 'remember') {
    lines.push(
      result.alreadyApplied
        ? 'INSTRUCTION: This exact operation had ALREADY been applied and verified by CHATSY; no duplicate was created. This result is authoritative. Confirm briefly the verified state. Do NOT call taste_memory to repeat it, and never report a failure or TASTE_MUTATION_NOT_AUTHORIZED for this already-applied operation.'
        : 'INSTRUCTION: The memory write was verified and persisted by CHATSY before the model runs; this result is authoritative. Confirm briefly and naturally what was remembered. Do NOT call taste_memory to repeat it; if you already called it, report this verified result and never report a tool authorization error for it. Do not claim any other item was saved.'
    )
  } else if (result.operation === 'correct') {
    lines.push(
      result.alreadyApplied
        ? 'INSTRUCTION: This exact correction had ALREADY been applied and verified; no duplicate revision was created. Confirm briefly the existing verified value. Do NOT call taste_memory to repeat it and never report a tool authorization error for it.'
        : 'INSTRUCTION: The correction was verified and the previous value was superseded. Confirm briefly the new value. Do not repeat the superseded value as current. This result is authoritative; do not call taste_memory to repeat it.'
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
