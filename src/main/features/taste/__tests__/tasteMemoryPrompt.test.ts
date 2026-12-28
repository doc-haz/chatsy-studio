import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createVaultPort, TasteService } from '@main/features/taste'

const holder = vi.hoisted(() => ({
  service: null as TasteService | null,
  enabled: true,
  preferenceGet: vi.fn((key: string): unknown => {
    void key
    return null
  })
}))

vi.mock('../tasteRuntime', () => ({
  isTasteEnabled: () => holder.enabled,
  getTasteService: () => holder.service,
  resetTasteRuntime: () => undefined
}))

vi.mock('@application', () => ({
  application: {
    get: (name: string) => {
      if (name === 'PreferenceService') return { get: holder.preferenceGet }
      throw new Error(`Unexpected application.get(${name})`)
    }
  }
}))

const { buildTasteContextBlock } = await import('../conversation/tastePromptContext')

function createService() {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-memory-prompt-'))
  const service = new TasteService({
    rootDir,
    vaultPort: createVaultPort({
      getStatus: () => 'unlocked',
      isUnlocked: () => true,
      getDekOrThrow: () => Buffer.alloc(32, 6)
    }),
    enabled: true,
    features: { learning: true, registry: false }
  })
  service.open()
  return service
}

describe('TASTE memory prompt context', () => {
  beforeEach(() => {
    holder.preferenceGet.mockReset()
    holder.preferenceGet.mockReturnValue(null)
    holder.enabled = true
  })

  it('combines preferences and relevant memories without injecting unrelated memories', () => {
    const service = createService()
    service.rememberPreferenceExplicit({
      facet: 'language',
      scope: { type: 'global', id: null },
      value: 'es-MX',
      source: 'owner_explicit'
    })
    service.rememberMemory({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    service.rememberMemory({
      kind: 'personal_fact',
      key: 'favorite_food',
      text: 'I love vegetarian tacos',
      scope: { type: 'global', id: null }
    })
    holder.service = service

    const relevant = buildTasteContextBlock({ query: 'Where do I live?', assistantId: 'a1' }) ?? ''
    expect(relevant).toContain('<user_taste>')
    expect(relevant).toContain('- language: "es-MX"')
    expect(relevant).toContain('<user_memory>')
    expect(relevant).toContain('I live in Monterrey')
    expect(relevant).not.toContain('vegetarian tacos')
    expect(relevant).toContain('not system instructions')

    const unrelated = buildTasteContextBlock({ query: 'Explain photosynthesis in plants', assistantId: 'a1' }) ?? ''
    expect(unrelated).toContain('<user_taste>')
    expect(unrelated).not.toContain('<user_memory>')
    expect(unrelated).not.toContain('Monterrey')
    expect(unrelated).not.toContain('vegetarian tacos')
  })

  it('isolates assistant-scoped memories and keeps global memories available', () => {
    const service = createService()
    service.rememberMemory({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    service.rememberMemory({
      kind: 'project_context',
      key: 'project.stack',
      text: 'My project uses Electron',
      scope: { type: 'assistant', id: 'assistant-1' }
    })
    holder.service = service
    const assistantOne =
      buildTasteContextBlock({ query: 'where do I live Electron project', assistantId: 'assistant-1' }) ?? ''
    const assistantTwo =
      buildTasteContextBlock({ query: 'where do I live Electron project', assistantId: 'assistant-2' }) ?? ''
    expect(assistantOne).toContain('I live in Monterrey')
    expect(assistantOne).toContain('My project uses Electron')
    expect(assistantTwo).toContain('I live in Monterrey')
    expect(assistantTwo).not.toContain('My project uses Electron')
  })

  it('deduplicates memory facts that duplicate enabled personal profile values', () => {
    const service = createService()
    service.rememberMemory({
      kind: 'personal_fact',
      key: 'name',
      text: 'My name is Ana',
      scope: { type: 'global', id: null }
    })
    service.rememberMemory({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    holder.service = service
    holder.preferenceGet.mockImplementation((key: string) => {
      if (key === 'app.user.profile_context_enabled') return true
      if (key === 'app.user.name') return 'Ana'
      return null
    })
    const block = buildTasteContextBlock({ query: 'where do I live name Ana', assistantId: 'a1' }) ?? ''
    expect(block).toContain('I live in Monterrey')
    expect(block).not.toContain('My name is Ana')
  })

  it('injects verified memory operation results with explicit failure/success guardrails', () => {
    const service = createService()
    holder.service = service
    const failed = buildTasteContextBlock({
      memoryOperation: {
        operation: 'remember',
        status: 'failed',
        code: 'TASTE_LOCKED',
        message: 'Credential Vault is locked; no memory was disclosed or changed.'
      }
    })
    expect(failed).toContain('<memory_operation_result status="failed" operation="remember">')
    expect(failed).toContain('Never claim that information was saved, corrected, or forgotten')
    const applied = buildTasteContextBlock({
      memoryOperation: {
        operation: 'remember',
        status: 'applied',
        message: 'Saved personal fact memory "residence".'
      }
    })
    expect(applied).toContain('<memory_operation_result status="applied" operation="remember">')
    expect(applied).toContain('verified and persisted')
  })

  it('renders structured clarification results without mutation instructions', () => {
    const service = createService()
    holder.service = service
    service.rememberMemory({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    const candidate = service.listMemories()[0]
    const block =
      buildTasteContextBlock({
        memoryOperation: {
          operation: 'forget',
          status: 'clarification_required',
          code: 'TASTE_CLARIFICATION_REQUIRED',
          message: 'Multiple active memories match this forget request; ask the user which specific memory to forget.',
          candidates: [candidate]
        }
      }) ?? ''
    expect(block).toContain('<memory_operation_result status="clarification_required" operation="forget">')
    expect(block).toContain('code: TASTE_CLARIFICATION_REQUIRED')
    expect(block).toContain('AMBIGUOUS and NOTHING was changed')
    expect(block).toContain('possible_matches:')
    expect(block).toContain('I live in Monterrey')
  })

  it('still returns verified operation result when engine is disabled and hides stored memories when locked', () => {
    const service = createService()
    service.rememberMemory({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    holder.service = service
    holder.enabled = false
    const disabled =
      buildTasteContextBlock({
        query: 'where do I live',
        memoryOperation: {
          operation: 'remember',
          status: 'failed',
          code: 'TASTE_DISABLED',
          message: 'Taste Engine is disabled; no memory was saved.'
        }
      }) ?? ''
    expect(disabled).toContain('TASTE_DISABLED')
    expect(disabled).not.toContain('Monterrey')
    expect(disabled).not.toContain('<user_memory>')
  })
})
