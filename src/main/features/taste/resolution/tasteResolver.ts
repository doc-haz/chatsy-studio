import { createHash } from 'node:crypto'

import type { TasteConflictV1, TastePreferenceRecordV1 } from '@shared/data/types/taste'

import type { TasteMemoryOperationResult } from '../memory/tasteMemoryOperations'
import type { TasteStore } from '../store/tasteStore'

export interface TasteResolutionContext {
  readonly projectId?: string
  readonly assistantId?: string
  readonly agentId?: string
  readonly taskId?: string
  /** CS-TASTE-002: current conversational query used for bounded relevant memory retrieval. */
  readonly query?: string
  /** CS-TASTE-002: optional memory context token cap. */
  readonly memoryMaxTokens?: number
  /** CS-TASTE-002: verified result of an explicit memory operation for this turn. */
  readonly memoryOperation?: TasteMemoryOperationResult
  /** CS-FINAL-001: verified results of every explicit memory operation in a multi-operation turn. */
  readonly memoryOperations?: readonly TasteMemoryOperationResult[]
}

export interface TasteResolutionResult {
  readonly facets: Record<string, unknown>
  readonly applied: TastePreferenceRecordV1[]
  readonly conflicts: TasteConflictV1[]
  readonly contentHash: string
}

const SCOPE_PRIORITY: Record<TastePreferenceRecordV1['scope']['type'], number> = {
  task: 5,
  agent: 4,
  assistant: 3,
  project: 2,
  global: 1
}

function matchesScope(record: TastePreferenceRecordV1, context: TasteResolutionContext): boolean {
  switch (record.scope.type) {
    case 'global':
      return true
    case 'project':
      return Boolean(context.projectId) && record.scope.id === context.projectId
    case 'assistant':
      return Boolean(context.assistantId) && record.scope.id === context.assistantId
    case 'agent':
      return Boolean(context.agentId) && record.scope.id === context.agentId
    case 'task':
      return Boolean(context.taskId) && record.scope.id === context.taskId
    default:
      return false
  }
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))
  return `{${entries.map(([key, nested]) => `${JSON.stringify(key)}:${stableStringify(nested)}`).join(',')}}`
}

export function resolveTastePreferences(store: TasteStore, context: TasteResolutionContext): TasteResolutionResult {
  const candidates = store
    .listPreferences()
    .filter((record) => record.status === 'active' && matchesScope(record, context))
  const conflicts: TasteConflictV1[] = []
  const facets: Record<string, unknown> = {}
  const applied: TastePreferenceRecordV1[] = []

  const byFacet = new Map<string, TastePreferenceRecordV1[]>()
  for (const record of candidates) {
    const list = byFacet.get(record.facet) ?? []
    list.push(record)
    byFacet.set(record.facet, list)
  }

  for (const [facet, records] of byFacet) {
    const sorted = [...records].sort((left, right) => {
      const priority = SCOPE_PRIORITY[right.scope.type] - SCOPE_PRIORITY[left.scope.type]
      if (priority !== 0) return priority
      return right.revision - left.revision
    })
    const winner = sorted[0]
    const samePriority = sorted.filter(
      (record) =>
        SCOPE_PRIORITY[record.scope.type] === SCOPE_PRIORITY[winner.scope.type] &&
        record.scope.id === winner.scope.id &&
        record.preferenceId !== winner.preferenceId
    )
    const conflict = samePriority.find((record) => stableStringify(record.value) !== stableStringify(winner.value))
    if (conflict) {
      conflicts.push({
        conflictId: `resolution:${facet}`,
        preferenceIds: [winner.preferenceId, conflict.preferenceId],
        state: 'open',
        createdAt: new Date().toISOString()
      })
      continue
    }
    facets[facet] = winner.value
    applied.push(winner)
  }

  const contentHash = createHash('sha256').update(stableStringify(facets)).digest('hex')
  return { facets, applied, conflicts, contentHash }
}
