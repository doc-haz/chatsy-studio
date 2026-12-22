import { createHash } from 'node:crypto'

import type { ModelContextProfileV1 } from '@shared/data/types/taste'

import type { TasteResolutionResult } from '../resolution/tasteResolver'

export const TASTE_DEFAULT_MAX_TOKENS = 1200 as const
export const TASTE_CONSERVATIVE_CONTEXT_WINDOW = 8192 as const
export const TASTE_CONTEXT_BUDGET_RATIO = 0.15 as const

export interface TasteCompiledContext {
  readonly block: string
  readonly includedFacets: string[]
  readonly omittedFacets: string[]
  readonly estimatedTokens: number
  readonly contentHash: string
  readonly delivery: 'supported' | 'unknown'
}

export interface TasteCompileOptions {
  readonly resolved: TasteResolutionResult
  readonly profile: ModelContextProfileV1
  readonly maxTokens?: number
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

function effectiveContextWindow(profile: ModelContextProfileV1): number {
  if (profile.contextWindow.state === 'unknown' || profile.contextWindow.value === null) {
    return TASTE_CONSERVATIVE_CONTEXT_WINDOW
  }
  return profile.contextWindow.value
}

export function compileTasteContext(options: TasteCompileOptions): TasteCompiledContext {
  const budget = Math.max(
    0,
    Math.min(
      options.maxTokens ?? TASTE_DEFAULT_MAX_TOKENS,
      Math.floor(effectiveContextWindow(options.profile) * TASTE_CONTEXT_BUDGET_RATIO)
    )
  )
  const entries = Object.entries(options.resolved.facets).sort(([left], [right]) => left.localeCompare(right))
  const included: string[] = []
  const omitted: string[] = []
  const lines: string[] = []
  let used = 0

  for (const [facet, value] of entries) {
    const line = `- ${facet}: ${JSON.stringify(value)}`
    const cost = estimateTokens(line)
    if (used + cost > budget) {
      omitted.push(facet)
      continue
    }
    included.push(facet)
    lines.push(line)
    used += cost
  }

  const block = lines.join('\n')
  const contentHash = createHash('sha256').update(block).digest('hex')
  return {
    block,
    includedFacets: included,
    omittedFacets: omitted,
    estimatedTokens: used,
    contentHash,
    delivery: included.length > 0 ? 'supported' : 'unknown'
  }
}
