import type { ModelContextProfileV1 } from '@shared/data/types/taste'
import type { Claim } from '@shared/data/types/universalRegistry'

import { compileTasteContext } from '../context/tasteContextCompiler'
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

export function buildTasteContextBlock(scope?: string | TasteResolutionContext): string | undefined {
  try {
    if (!isTasteEnabled()) return undefined
    const service = getTasteService()
    if (!service) return undefined
    const context: TasteResolutionContext = typeof scope === 'string' ? { assistantId: scope } : (scope ?? {})
    const resolved = resolveTastePreferences(service.getStore(), context)
    return buildTastePromptBlock(resolved)
  } catch {
    return undefined
  }
}
