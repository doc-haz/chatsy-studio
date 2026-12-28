import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  compileTasteMemoryContext,
  TASTE_MEMORY_DEFAULT_MAX_TOKENS,
  TasteService,
  TasteStoreError,
  createVaultPort,
  executeTasteMemoryTurn,
  type TasteMemoryTurnContext,
  type TasteMemoryOperationResult
} from '@main/features/taste'

function createHarness() {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-memory-conversation-'))
  const storePath = path.join(rootDir, 'taste', 'taste.store.json')
  const vaultPort = createVaultPort({
    getStatus: () => 'unlocked',
    isUnlocked: () => true,
    getDekOrThrow: () => Buffer.alloc(32, 5)
  })
  const service = new TasteService({
    rootDir,
    vaultPort,
    enabled: true,
    features: { learning: true, registry: false }
  })
  service.open()
  const run = (
    text: string,
    options: {
      enabled?: boolean
      autoLearnEnabled?: boolean
      locked?: boolean
      assistantId?: string
    } = {}
  ): TasteMemoryTurnContext =>
    executeTasteMemoryTurn({
      text,
      enabled: options.enabled ?? true,
      autoLearnEnabled: options.autoLearnEnabled ?? false,
      getService: () => {
        if (options.locked) {
          throw new TasteStoreError('TASTE_LOCKED', 'Credential Vault is locked')
        }
        return service
      },
      assistantId: options.assistantId
    })
  return { rootDir, storePath, service, run }
}

function applied(result: TasteMemoryOperationResult | undefined): TasteMemoryOperationResult {
  expect(result?.status, JSON.stringify(result)).toBe('applied')
  return result!
}

describe('TASTE conversational memory operations', () => {
  it('executes natural remember, recall, correction and forget in Spanish and English with verified results', () => {
    const { service, run } = createHarness()
    const remembered = applied(run('Remember that I live in Monterrey').operationResult)
    expect(remembered.records?.[0].text).toBe('I live in Monterrey')
    expect(service.listMemories()).toHaveLength(1)

    const recall = run('What do you remember about me?').operationResult
    expect(recall?.status).toBe('found')
    expect(recall?.records?.[0].text).toBe('I live in Monterrey')

    const corrected = applied(run('Actually, I live in Saltillo, not Monterrey').operationResult)
    expect(corrected.records?.[0].text).toBe('I live in Saltillo')
    expect(corrected.supersededIds).toHaveLength(1)
    expect(service.listMemories()).toHaveLength(1)
    expect(service.listMemories()[0].text).toBe('I live in Saltillo')

    const forgotten = applied(run('Olvida que vivo en Saltillo').operationResult)
    expect(forgotten.permanent).toBe(false)
    expect(service.listMemories()).toHaveLength(0)
    expect(
      service.listMemories(true).some((record) => record.status === 'revoked' && record.text === 'I live in Saltillo')
    ).toBe(true)
    expect(forgotten.message).toContain('original conversation')
  })

  it('handles natural preference remember and correction through the preference architecture', () => {
    const { service, run } = createHarness()
    const saved = applied(run('From now on, I prefer markdown').operationResult)
    expect(saved.preferences?.[0]).toMatchObject({ facet: 'formatting', value: 'markdown', status: 'active' })
    const corrected = applied(run('Actually, I prefer plain text').operationResult)
    expect(corrected.preferences?.[0]).toMatchObject({ facet: 'formatting', value: 'plain-text', status: 'active' })
    expect(service.listPreferences(true).filter((record) => record.status === 'active')).toHaveLength(1)
  })

  it('supports permanent deletion with content-free tombstone and blocks automatic relearning', () => {
    const { service, storePath, run } = createHarness()
    applied(run('Remember that I live in Monterrey').operationResult)
    const deleted = applied(run('Permanently forget that I live in Monterrey').operationResult)
    expect(deleted.permanent).toBe(true)
    expect(service.listMemories(true)).toHaveLength(0)
    expect(service.listTombstones()).toHaveLength(1)
    const raw = fs.readFileSync(storePath, 'utf8')
    expect(raw).not.toContain('Monterrey')

    const learning = run('I live in Monterrey', { autoLearnEnabled: true })
    expect(learning.operationResult).toBeUndefined()
    expect(service.listMemoryCandidates()).toHaveLength(0)

    applied(run('Remember that I live in Monterrey').operationResult)
    expect(service.listMemories()).toHaveLength(1)
  })

  it('keeps automatic learning disabled by default and proposes candidates only when opted in', () => {
    const { service, run } = createHarness()
    const disabled = run('I live in Monterrey', { autoLearnEnabled: false })
    expect(disabled.operationResult).toBeUndefined()
    expect(service.listMemories(true)).toHaveLength(0)
    expect(service.listMemoryCandidates()).toHaveLength(0)

    const optedIn = run('I live in Guadalajara', { autoLearnEnabled: true }).operationResult
    expect(optedIn?.status).toBe('candidate_proposed')
    expect(service.listMemoryCandidates()).toHaveLength(1)
    expect(service.listMemories()).toHaveLength(0)
    const candidate = service.listMemoryCandidates()[0]
    const confirmed = service.confirmMemoryCandidate(candidate.memoryId)
    expect(confirmed.status).toBe('active')
    expect(service.listMemories()).toHaveLength(1)
    expect(service.listMemories()[0].text).toBe('I live in Guadalajara')
  })

  it('does not auto-learn sensitive, quoted, third-party or temporary content', () => {
    const { service, run } = createHarness()
    for (const text of [
      'I have diabetes',
      'My password is Synthetic#2026',
      'The document says "I live in Monterrey"',
      'My friend lives in Monterrey',
      'I live in Monterrey today',
      'Maybe I live in Monterrey'
    ]) {
      const result = run(text, { autoLearnEnabled: true })
      expect(result.operationResult, text).toBeUndefined()
    }
    expect(service.listMemoryCandidates()).toHaveLength(0)
    expect(service.listMemories(true)).toHaveLength(0)
  })

  it('returns verified failure when engine is disabled, Vault is locked, content is empty or sensitive, or forget matches nothing', () => {
    const { service, run } = createHarness()
    const disabled = run('Remember that I live in Monterrey', { enabled: false }).operationResult
    expect(disabled).toMatchObject({ status: 'failed', code: 'TASTE_DISABLED' })
    const locked = run('Remember that I live in Monterrey', { locked: true }).operationResult
    expect(locked).toMatchObject({ status: 'failed', code: 'TASTE_LOCKED' })
    expect(locked?.records).toBeUndefined()
    expect(locked?.preferences).toBeUndefined()
    const empty = run('Remember this').operationResult
    expect(empty).toMatchObject({ status: 'failed', code: 'TASTE_EMPTY_CONTENT' })
    const sensitive = run('Remember my password is Synthetic#2026').operationResult
    expect(sensitive).toMatchObject({ status: 'failed', code: 'TASTE_SENSITIVE_CONTENT' })
    const missing = run('Forget that I live in Atlantis').operationResult
    expect(missing).toMatchObject({ status: 'failed', code: 'TASTE_NOT_FOUND' })
    expect(service.listMemories()).toHaveLength(0)
  })

  it('isolates assistant scopes and supports recall of persisted memories after reopening the store', () => {
    const { rootDir, service, run } = createHarness()
    applied(run('Remember for this assistant that I live in Monterrey', { assistantId: 'assistant-1' }).operationResult)
    const assistantMemory = service.listMemories()[0]
    expect(assistantMemory.scope).toEqual({ type: 'assistant', id: 'assistant-1' })
    const other = run('Do you remember where I live?', { assistantId: 'assistant-2' }).operationResult
    expect(other?.status).toBe('empty')
    const same = run('Do you remember where I live?', { assistantId: 'assistant-1' }).operationResult
    expect(same?.status).toBe('found')
    expect(same?.records?.[0].text).toBe('I live in Monterrey')

    service.close()
    const reopened = new TasteService({
      rootDir,
      vaultPort: createVaultPort({
        getStatus: () => 'unlocked',
        isUnlocked: () => true,
        getDekOrThrow: () => Buffer.alloc(32, 5)
      }),
      enabled: true,
      features: { learning: true, registry: false }
    })
    reopened.open()
    expect(reopened.listMemories()).toHaveLength(1)
  })

  it('bounds compiled memory context by token budget and records omitted ids', () => {
    const { service, run } = createHarness()
    applied(run('Remember that I live in Monterrey').operationResult)
    const longText = `I live in ${'X'.repeat(4000)}`
    const records = [
      ...service.listMemories(),
      {
        ...service.listMemories()[0],
        memoryId: 'long-memory',
        key: 'long_fact',
        text: longText
      }
    ]
    const compiled = compileTasteMemoryContext({ memories: records, maxTokens: 120 })
    expect(compiled.estimatedTokens).toBeLessThanOrEqual(120)
    expect(compiled.includedMemoryIds).toContain(service.listMemories()[0].memoryId)
    expect(compiled.omittedMemoryIds).toContain('long-memory')
    expect(compiled.block).not.toContain(longText)
    expect(compiled.omittedMemoryIds.length).toBeGreaterThan(0)
    expect(TASTE_MEMORY_DEFAULT_MAX_TOKENS).toBe(800)
  })
})
