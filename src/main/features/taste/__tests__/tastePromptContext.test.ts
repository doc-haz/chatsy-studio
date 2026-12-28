import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { TastePreferenceRecordV1 } from '@shared/data/types/taste'

const { isTasteEnabled, getTasteService } = vi.hoisted(() => ({
  isTasteEnabled: vi.fn(),
  getTasteService: vi.fn()
}))

vi.mock('../tasteRuntime', () => ({
  isTasteEnabled,
  getTasteService,
  resetTasteRuntime: vi.fn()
}))

const { buildTasteContextBlock, buildTastePromptBlock } = await import('@main/features/taste')

const now = new Date().toISOString()

const preference: TastePreferenceRecordV1 = {
  preferenceId: 'p1',
  facet: 'language',
  scope: { type: 'global', id: null },
  value: 'es-MX',
  confidence: 1,
  provenance: 'owner_explicit',
  status: 'active',
  revision: 1,
  createdAt: now,
  updatedAt: now,
  dataClass: 'user_preference'
}

describe('taste prompt context', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns undefined when the feature flag is disabled', () => {
    isTasteEnabled.mockReturnValue(false)
    expect(buildTasteContextBlock()).toBeUndefined()
  })

  it('compiles active preferences into a user_taste block', () => {
    isTasteEnabled.mockReturnValue(true)
    getTasteService.mockReturnValue({ getStore: () => ({ listPreferences: () => [preference] }) })
    const block = buildTasteContextBlock('assistant-1')
    expect(block).toContain('<user_taste>')
    expect(block).toContain('language')
    expect(block).toContain('es-MX')
  })

  it('fails soft when the service throws', () => {
    isTasteEnabled.mockReturnValue(true)
    getTasteService.mockImplementation(() => {
      throw new Error('locked')
    })
    expect(buildTasteContextBlock()).toBeUndefined()
  })

  it('builds the block from a resolved result', () => {
    const block = buildTastePromptBlock({
      facets: { language: 'es-MX' },
      applied: [],
      conflicts: [],
      contentHash: 'hash'
    })
    expect(block).toContain('<user_taste>')
  })

  it('CS-FINAL-001 renders every authorized operation and adds a partial-success instruction', () => {
    isTasteEnabled.mockReturnValue(true)
    getTasteService.mockReturnValue({ getStore: () => ({ listPreferences: () => [] }) })
    const block = buildTasteContextBlock({
      assistantId: 'assistant-1',
      memoryOperations: [
        {
          operation: 'remember',
          status: 'failed',
          code: 'TASTE_SENSITIVE_CONTENT',
          message: 'Sensitive content rejected.'
        },
        {
          operation: 'remember',
          status: 'applied',
          message: 'Preference language saved.',
          preferences: [preference]
        }
      ]
    })
    expect(block).toContain('operation: remember')
    expect(block).toContain('status: failed')
    expect(block).toContain('status: applied')
    expect(block).toContain('TASTE_SENSITIVE_CONTENT')
    expect(block).toContain('INSTRUCTION: PARTIAL SUCCESS in this turn.')
  })

  it('CS-FINAL-001 clarification instruction lists numbered options and distinguishes revocation from permanent deletion', () => {
    isTasteEnabled.mockReturnValue(true)
    getTasteService.mockReturnValue({ getStore: () => ({ listPreferences: () => [] }) })
    const block = buildTasteContextBlock({
      assistantId: 'assistant-1',
      memoryOperation: {
        operation: 'forget',
        status: 'clarification_required',
        message: 'Multiple active memories match; nothing was changed.',
        candidates: []
      }
    })
    expect(block).toContain('Present EVERY entry in possible_matches as a numbered option')
    expect(block).toContain('revokes reversibly')
    expect(block).toContain('permanent deletion happens only')
  })
})
