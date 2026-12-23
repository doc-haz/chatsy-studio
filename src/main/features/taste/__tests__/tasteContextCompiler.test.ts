import { describe, expect, it } from 'vitest'

import type { ModelContextProfileV1 } from '@shared/data/types/taste'

import { compileTasteContext, TASTE_DEFAULT_MAX_TOKENS } from '../context/tasteContextCompiler'
import type { TasteResolutionResult } from '../resolution/tasteResolver'

function claim<T>(value: T) {
  return { value, state: 'configured' as const, capturedAt: new Date().toISOString() }
}

function unknownClaim(reason: string) {
  return { value: null, state: 'unknown' as const, reason, capturedAt: new Date().toISOString() }
}

function profile(contextWindow: number | null): ModelContextProfileV1 {
  return {
    contextWindow: contextWindow === null ? unknownClaim('not reported') : claim(contextWindow),
    maxOutputTokens: unknownClaim('not reported'),
    supportsStreaming: unknownClaim('not reported'),
    supportsTools: unknownClaim('not reported'),
    supportsVision: unknownClaim('not reported'),
    supportsReasoning: unknownClaim('not reported'),
    supportsStructuredOutput: unknownClaim('not reported'),
    capabilityContractVersion: 1
  }
}

function resolved(facets: Record<string, unknown>): TasteResolutionResult {
  return { facets, applied: [], conflicts: [], contentHash: 'hash' }
}

describe('compileTasteContext', () => {
  it('uses a conservative window when the context is unknown', () => {
    const result = compileTasteContext({ resolved: resolved({ language: 'es-MX' }), profile: profile(null) })
    expect(result.includedFacets).toEqual(['language'])
    expect(result.estimatedTokens).toBeLessThanOrEqual(TASTE_DEFAULT_MAX_TOKENS)
    expect(result.delivery).toBe('supported')
  })

  it('omits facets that do not fit the budget and stays deterministic', () => {
    const huge = 'x'.repeat(20_000)
    const first = compileTasteContext({
      resolved: resolved({ formatting: 'markdown', language: 'es-MX', verbosity: huge }),
      profile: profile(8192)
    })
    const second = compileTasteContext({
      resolved: resolved({ verbosity: huge, language: 'es-MX', formatting: 'markdown' }),
      profile: profile(8192)
    })
    expect(first.omittedFacets).toContain('verbosity')
    expect(first.contentHash).toBe(second.contentHash)
    expect(first.block).not.toContain(huge)
  })

  it('reports unknown delivery when there is nothing to inject', () => {
    const result = compileTasteContext({ resolved: resolved({}), profile: profile(8192) })
    expect(result.delivery).toBe('unknown')
    expect(result.block).toBe('')
  })
})
