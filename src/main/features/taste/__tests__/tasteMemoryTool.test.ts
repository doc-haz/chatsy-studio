import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { TasteService } from '@main/features/taste'
import type * as TasteFeatureModule from '@main/features/taste'
import { TasteService as RealTasteService, createVaultPort, type TasteMemoryAuthorization } from '@main/features/taste'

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

const GLOBAL_SCOPE = { type: 'global' as const, id: null }

function memoryAuthorization(
  operation: TasteMemoryAuthorization['operation'],
  input: {
    kind: string
    key: string
    text: string
    memoryId?: string
    permanent?: boolean
  }
): TasteMemoryAuthorization {
  return {
    operation,
    target: {
      type: 'memory',
      ...(input.memoryId ? { memoryId: input.memoryId } : {}),
      kind: input.kind as never,
      key: input.key,
      scope: GLOBAL_SCOPE
    },
    content: { text: input.text },
    scope: GLOBAL_SCOPE,
    permanent: input.permanent ?? false,
    requiresClarification: false
  }
}

function preferenceAuthorization(
  operation: TasteMemoryAuthorization['operation'],
  input: { facet: string; value: unknown; preferenceId?: string }
): TasteMemoryAuthorization {
  return {
    operation,
    target: {
      type: 'preference',
      ...(input.preferenceId ? { preferenceId: input.preferenceId } : {}),
      facet: input.facet,
      scope: GLOBAL_SCOPE
    },
    content: { value: input.value },
    scope: GLOBAL_SCOPE,
    permanent: false,
    requiresClarification: false
  }
}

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

  it('supports explicit remember, recall, correct and forget with precise authorizations', async () => {
    const remember = await executeTasteMemoryTool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'codeword',
        text: 'The synthetic codeword is aurora'
      },
      {
        assistantId: 'assistant-1',
        authorization: memoryAuthorization('remember', {
          kind: 'personal_fact',
          key: 'codeword',
          text: 'The synthetic codeword is aurora'
        })
      }
    )
    expect(remember.ok).toBe(true)
    expect(service.listMemories()).toHaveLength(1)

    const recall = await executeTasteMemoryTool({ action: 'recall', query: 'codeword' }, { assistantId: 'assistant-1' })
    expect(recall.ok).toBe(true)
    expect(JSON.stringify(recall.records)).toContain('aurora')

    const memoryId = service.listMemories()[0].memoryId
    const corrected = await executeTasteMemoryTool(
      { action: 'correct', memoryId, text: 'The synthetic codeword is borealis' },
      {
        assistantId: 'assistant-1',
        authorization: memoryAuthorization('correct', {
          memoryId,
          kind: 'personal_fact',
          key: 'codeword',
          text: 'The synthetic codeword is borealis'
        })
      }
    )
    expect(corrected.ok).toBe(true)
    expect(service.listMemories()[0].text).toBe('The synthetic codeword is borealis')

    const forgotten = await executeTasteMemoryTool(
      { action: 'forget', memoryId: service.listMemories()[0].memoryId, permanent: true },
      {
        assistantId: 'assistant-1',
        authorization: memoryAuthorization('forget', {
          memoryId: service.listMemories()[0].memoryId,
          kind: 'personal_fact',
          key: 'codeword',
          text: 'The synthetic codeword is borealis',
          permanent: true
        })
      }
    )
    expect(forgotten.ok).toBe(true)
    expect(forgotten.permanent).toBe(true)
    expect(service.listMemories()).toHaveLength(0)
    expect(service.listMemories(true)).toHaveLength(0)
    expect(service.listTombstones()).toHaveLength(2)
  })

  it('supports typed preference remember and forget', async () => {
    const saved = await executeTasteMemoryTool(
      { action: 'remember', target: 'preference', facet: 'formatting', value: 'markdown' },
      {
        assistantId: 'assistant-1',
        authorization: preferenceAuthorization('remember', { facet: 'formatting', value: 'markdown' })
      }
    )
    expect(saved.ok).toBe(true)
    const pref = service.listPreferences()[0]
    const revoked = await executeTasteMemoryTool(
      { action: 'forget', preferenceId: pref.preferenceId },
      {
        assistantId: 'assistant-1',
        authorization: preferenceAuthorization('forget', {
          preferenceId: pref.preferenceId,
          facet: 'formatting',
          value: 'markdown'
        })
      }
    )
    expect(revoked.ok).toBe(true)
    expect(service.listPreferences()).toHaveLength(0)
  })

  it('denies mutations without a matching precise authorization', async () => {
    const rememberInput = {
      action: 'remember' as const,
      target: 'memory' as const,
      kind: 'personal_fact' as const,
      key: 'codeword',
      text: 'aurora'
    }
    const denied = await executeTasteMemoryTool(rememberInput, { assistantId: 'assistant-1' })
    expect(denied.ok).toBe(false)
    expect(denied.code).toBe('TASTE_MUTATION_NOT_AUTHORIZED')
    expect(service.listMemories()).toHaveLength(0)

    const deniedWrongContent = await executeTasteMemoryTool(
      { ...rememberInput, text: 'aurora and invented extra content' },
      {
        assistantId: 'assistant-1',
        authorization: memoryAuthorization('remember', {
          kind: 'personal_fact',
          key: 'codeword',
          text: 'aurora'
        })
      }
    )
    expect(deniedWrongContent).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    expect(service.listMemories()).toHaveLength(0)

    const deniedForget = await executeTasteMemoryTool(
      { action: 'forget', memoryId: 'missing' },
      { assistantId: 'assistant-1' }
    )
    expect(deniedForget.code).toBe('TASTE_MUTATION_NOT_AUTHORIZED')
  })

  it('fails closed when disabled, locked or called with invalid input', async () => {
    const rememberInput = {
      action: 'remember' as const,
      target: 'memory' as const,
      kind: 'personal_fact' as const,
      key: 'codeword',
      text: 'aurora'
    }
    const rememberAuth = memoryAuthorization('remember', {
      kind: 'personal_fact',
      key: 'codeword',
      text: 'aurora'
    })
    holder.enabled = false
    const disabled = await executeTasteMemoryTool(rememberInput, {
      assistantId: 'assistant-1',
      authorization: rememberAuth
    })
    expect(disabled).toMatchObject({ ok: false, code: 'TASTE_DISABLED' })
    holder.enabled = true
    holder.service = null
    const locked = await executeTasteMemoryTool({ action: 'recall' }, { assistantId: 'assistant-1' })
    expect(locked).toMatchObject({ ok: false, code: 'TASTE_LOCKED' })
    expect(locked.records).toBeUndefined()
    const lockedRemember = await executeTasteMemoryTool(rememberInput, {
      assistantId: 'assistant-1',
      authorization: rememberAuth
    })
    expect(lockedRemember).toMatchObject({ ok: false, code: 'TASTE_LOCKED' })
    holder.service = service
    const invalid = await executeTasteMemoryTool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'bad',
        text: 'my password is Synthetic#2026'
      },
      {
        assistantId: 'assistant-1',
        authorization: memoryAuthorization('remember', {
          kind: 'personal_fact',
          key: 'bad',
          text: 'my password is Synthetic#2026'
        })
      }
    )
    expect(invalid).toMatchObject({ ok: false, code: 'TASTE_SENSITIVE_CONTENT' })
    expect(service.listMemories()).toHaveLength(0)
  })
})
