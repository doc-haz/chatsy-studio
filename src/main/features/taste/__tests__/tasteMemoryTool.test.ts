import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { TasteService } from '@main/features/taste'
import type * as TasteFeatureModule from '@main/features/taste'
import { TasteService as RealTasteService, createVaultPort } from '@main/features/taste'

const holder = vi.hoisted(() => ({
  service: null as RealTasteService | null,
  enabled: true
}))

vi.mock('@main/features/taste', async (importOriginal) => {
  const actual = await importOriginal<typeof TasteFeatureModule>()
  return {
    ...actual,
    isTasteEnabled: () => holder.enabled,
    getTasteService: () => holder.service
  }
})

const { executeTasteMemoryTool } = await import('@main/ai/tools/adapters/aiSdk/builtin/TasteMemoryTool')

function createService() {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-memory-tool-'))
  const service = new RealTasteService({
    rootDir,
    vaultPort: createVaultPort({
      getStatus: () => 'unlocked',
      isUnlocked: () => true,
      getDekOrThrow: () => Buffer.alloc(32, 8)
    }),
    enabled: true,
    features: { learning: true, registry: false }
  })
  service.open()
  return service
}

describe('TASTE native memory tool', () => {
  let service: TasteService

  beforeEach(() => {
    service = createService()
    holder.service = service
    holder.enabled = true
  })

  it('supports explicit remember, recall, correct and forget with verified results', async () => {
    const remember = await executeTasteMemoryTool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'codeword',
        text: 'The synthetic codeword is aurora'
      },
      { assistantId: 'assistant-1', mutationAllowed: true }
    )
    expect(remember.ok).toBe(true)
    expect(service.listMemories()).toHaveLength(1)

    const recall = await executeTasteMemoryTool({ action: 'recall', query: 'codeword' }, { mutationAllowed: false })
    expect(recall.ok).toBe(true)
    expect(JSON.stringify(recall.records)).toContain('aurora')

    const memoryId = service.listMemories()[0].memoryId
    const corrected = await executeTasteMemoryTool(
      { action: 'correct', memoryId, text: 'The synthetic codeword is borealis' },
      { mutationAllowed: true }
    )
    expect(corrected.ok).toBe(true)
    expect(service.listMemories()[0].text).toBe('The synthetic codeword is borealis')

    const forgotten = await executeTasteMemoryTool(
      { action: 'forget', memoryId: service.listMemories()[0].memoryId, permanent: true },
      { mutationAllowed: true }
    )
    expect(forgotten.ok).toBe(true)
    expect(forgotten.permanent).toBe(true)
    expect(service.listMemories()).toHaveLength(0)
    expect(service.listTombstones()).toHaveLength(1)
  })

  it('supports typed preference remember and forget', async () => {
    const saved = await executeTasteMemoryTool(
      { action: 'remember', target: 'preference', facet: 'formatting', value: 'markdown' },
      { mutationAllowed: true }
    )
    expect(saved.ok).toBe(true)
    const pref = service.listPreferences()[0]
    const revoked = await executeTasteMemoryTool(
      { action: 'forget', preferenceId: pref.preferenceId },
      { mutationAllowed: true }
    )
    expect(revoked.ok).toBe(true)
    expect(service.listPreferences()).toHaveLength(0)
  })

  it('denies mutations unless the current user message explicitly authorized them', async () => {
    const denied = await executeTasteMemoryTool(
      { action: 'remember', target: 'memory', kind: 'personal_fact', key: 'codeword', text: 'aurora' },
      { mutationAllowed: false }
    )
    expect(denied.ok).toBe(false)
    expect(denied.code).toBe('TASTE_MUTATION_NOT_AUTHORIZED')
    expect(service.listMemories()).toHaveLength(0)

    const deniedForget = await executeTasteMemoryTool(
      { action: 'forget', memoryId: 'missing' },
      { mutationAllowed: false }
    )
    expect(deniedForget.code).toBe('TASTE_MUTATION_NOT_AUTHORIZED')
  })

  it('fails closed when disabled, locked or called with invalid input', async () => {
    holder.enabled = false
    const disabled = await executeTasteMemoryTool(
      { action: 'remember', target: 'memory', kind: 'personal_fact', key: 'codeword', text: 'aurora' },
      { mutationAllowed: true }
    )
    expect(disabled).toMatchObject({ ok: false, code: 'TASTE_DISABLED' })
    holder.enabled = true
    holder.service = null
    const locked = await executeTasteMemoryTool({ action: 'recall' }, { mutationAllowed: true })
    expect(locked).toMatchObject({ ok: false, code: 'TASTE_LOCKED' })
    expect(locked.records).toBeUndefined()
    holder.service = service
    const invalid = await executeTasteMemoryTool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'bad',
        text: 'my password is Synthetic#2026'
      },
      { mutationAllowed: true }
    )
    expect(invalid).toMatchObject({ ok: false, code: 'TASTE_SENSITIVE_CONTENT' })
    expect(service.listMemories()).toHaveLength(0)
  })
})
