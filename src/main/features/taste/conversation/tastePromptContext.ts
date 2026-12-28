import { application } from '@application'
import type { ModelContextProfileV1, TasteMemoryRecordV1 } from '@shared/data/types/taste'
import type { Claim } from '@shared/data/types/universalRegistry'

import { compileTasteContext } from '../context/tasteContextCompiler'
import { buildTasteMemoryPromptBlock } from '../context/tasteMemoryCompiler'
import { normalizeMemoryText } from '../memory/tasteMemoryFingerprint'
import { buildTasteMemoryOperationPromptBlock } from '../memory/tasteMemoryOperations'
import {
  resolveTastePreferences,
  type TasteResolutionContext,
  type TasteResolutionResult
} from '../resolution/tasteResolver'
import { getTasteService, isTasteEnabled } from '../tasteRuntime'

function unknownClaim<T>(reason: string): Claim<T> {
  return { value: null, state: 'unknown', reason, capturedAt: new Date().toISOString() }
}

export function conservativeTasteProfile(): ModelContextProfileV1 {
  return {
    contextWindow: unknownClaim<number>('no capability evidence'),
    maxOutputTokens: unknownClaim<number>('no capability evidence'),
    supportsStreaming: unknownClaim<boolean>('no capability evidence'),
    supportsTools: unknownClaim<boolean>('no capability evidence'),
    supportsVision: unknownClaim<boolean>('no capability evidence'),
    supportsReasoning: unknownClaim<boolean>('no capability evidence'),
    supportsStructuredOutput: unknownClaim<boolean>('no capability evidence'),
    capabilityContractVersion: 1
  }
}

export function buildTastePromptBlock(
  resolved: TasteResolutionResult,
  profile: ModelContextProfileV1 = conservativeTasteProfile()
): string | undefined {
  const compiled = compileTasteContext({ resolved, profile })
  if (!compiled.block) return undefined
  return `<user_taste>\n${compiled.block}\n</user_taste>`
}

const PROFILE_VALUE_KEYS = [
  ['app.user.name', 'name'],
  ['app.user.last_name', 'last_name'],
  ['app.user.nickname', 'nickname'],
  ['app.user.username', 'username'],
  ['app.user.profession', 'profession'],
  ['app.user.about', 'about'],
  ['app.user.personal_preferences', 'preference'],
  ['app.user.custom_instructions', 'instruction'],
  ['agent.language', 'language'],
  ['app.user.timezone', 'timezone'],
  ['app.user.regional_format', 'regional_format'],
  ['app.user.response_tone', 'response_style'],
  ['app.user.response_length', 'verbosity'],
  ['app.user.response_style', 'response_style']
] as const

function getProfileContextValues(): Array<{ keyHint: string; value: string }> {
  try {
    const preferences = application.get('PreferenceService') as unknown as { get: (key: string) => unknown }
    if (preferences.get('app.user.profile_context_enabled') !== true) return []
    const values: Array<{ keyHint: string; value: string }> = []
    for (const [key, keyHint] of PROFILE_VALUE_KEYS) {
      const value = preferences.get(key)
      if (typeof value === 'string' && value.trim().length >= 2) {
        values.push({ keyHint, value: normalizeMemoryText(value) })
      }
    }
    return values
  } catch {
    return []
  }
}

function memoryDuplicatesProfile(
  memory: TasteMemoryRecordV1,
  profileValues: ReadonlyArray<{ keyHint: string; value: string }>
): boolean {
  if (profileValues.length === 0) return false
  const text = normalizeMemoryText(memory.text)
  const key = normalizeMemoryText(memory.key.replace(/[._-]+/g, ' '))
  return profileValues.some(({ keyHint, value }) => {
    if (text === value) return true
    const keyRelevant =
      key.includes(keyHint) ||
      (keyHint === 'name' && /\b(name|nombre|llamo|call)\b/.test(key)) ||
      (keyHint === 'language' && /\b(language|idioma|respond|responde)\b/.test(key)) ||
      (keyHint === 'preference' && /\b(preference|preferencia|prefer)\b/.test(key)) ||
      (keyHint === 'instruction' && /\b(instruction|instruccion|instrucciones)\b/.test(key))
    if (!keyRelevant) return false
    return new RegExp(`(^|[^a-z0-9])${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(text)
  })
}

function buildRetrievedMemoryBlock(
  service: ReturnType<typeof getTasteService>,
  context: TasteResolutionContext
): string | undefined {
  if (!service || typeof service.searchMemories !== 'function' || typeof service.listMemories !== 'function')
    return undefined
  const scope = {
    projectId: context.projectId,
    assistantId: context.assistantId,
    agentId: context.agentId,
    taskId: context.taskId
  }
  const query = context.query?.trim()
  const scored = service.searchMemories({ query: query || undefined, context: scope, limit: query ? 6 : 4 })
  const profileValues = getProfileContextValues()
  const records = scored.map((item) => item.record).filter((record) => !memoryDuplicatesProfile(record, profileValues))
  if (records.length === 0) return undefined
  return buildTasteMemoryPromptBlock(records, { maxTokens: context.memoryMaxTokens })
}

export function buildTasteContextBlock(scope?: string | TasteResolutionContext): string | undefined {
  const context: TasteResolutionContext = typeof scope === 'string' ? { assistantId: scope } : (scope ?? {})
  const operationResults =
    context.memoryOperations && context.memoryOperations.length > 0
      ? context.memoryOperations
      : context.memoryOperation
        ? context.memoryOperation.results && context.memoryOperation.results.length > 0
          ? context.memoryOperation.results
          : [context.memoryOperation]
        : []
  const operationBlocks = operationResults.map((result) => buildTasteMemoryOperationPromptBlock(result))
  let operationBlock = operationBlocks.length > 0 ? operationBlocks.join('\n\n') : undefined
  if (operationResults.length > 1) {
    const successCount = operationResults.filter(
      (result) => result.status === 'applied' || result.status === 'found' || result.status === 'empty'
    ).length
    if (successCount > 0 && successCount < operationResults.length) {
      operationBlock = `${operationBlock}\n\nINSTRUCTION: PARTIAL SUCCESS in this turn. Report each memory_operation_result block separately and explicitly: state which operations were applied or already applied, and which failed, were rejected, or need clarification. Never claim a failed operation succeeded, and never omit or contradict a verified success.`
    }
  }
  const blocks: string[] = []
  try {
    if (!isTasteEnabled()) {
      return operationBlock
    }
    const service = getTasteService()
    if (!service) return operationBlock
    const resolved = resolveTastePreferences(service.getStore(), context)
    const tasteBlock = buildTastePromptBlock(resolved)
    if (tasteBlock) blocks.push(tasteBlock)
    if (operationBlock !== undefined) {
      // memory retrieval still runs for context, but operation result explains
      // verified mutations/recall explicitly.
    }
    const memoryBlock = buildRetrievedMemoryBlock(service, context)
    if (memoryBlock) blocks.push(memoryBlock)
    if (operationBlock) blocks.push(operationBlock)
    return blocks.length > 0 ? blocks.join('\n\n') : undefined
  } catch {
    if (operationBlock) blocks.push(operationBlock)
    return blocks.length > 0 ? blocks.join('\n\n') : undefined
  }
}
