import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import type * as TasteFeatureModule from '@main/features/taste'
import { TasteService as RealTasteService, TasteStoreError, createVaultPort } from '@main/features/taste'

import { executeTasteMemoryTurn } from '../memory/tasteMemoryOperations'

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

const TRANSFER_PASSWORD = 'Transfer-Password-A1!'

function createHarness() {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-auth-'))
  const storePath = path.join(rootDir, 'taste', 'taste.store.json')
  const service = new RealTasteService({
    rootDir,
    vaultPort: createVaultPort({
      getStatus: () => 'unlocked',
      isUnlocked: () => true,
      getDekOrThrow: () => Buffer.alloc(32, 9)
    }),
    enabled: true,
    features: { learning: true, registry: false }
  })
  service.open()
  holder.service = service
  holder.enabled = true
  const run = (
    text: string,
    options: {
      enabled?: boolean
      autoLearnEnabled?: boolean
      locked?: boolean
      assistantId?: string
    } = {}
  ) =>
    executeTasteMemoryTurn({
      text,
      enabled: options.enabled ?? true,
      autoLearnEnabled: options.autoLearnEnabled ?? false,
      getService: () => {
        if (options.locked) throw new TasteStoreError('TASTE_LOCKED', 'Credential Vault is locked')
        return service
      },
      assistantId: options.assistantId
    })
  const tool = async (
    input: Parameters<typeof executeTasteMemoryTool>[0],
    turn: ReturnType<typeof executeTasteMemoryTurn>,
    options: { assistantId?: string; includeResult?: boolean } = {}
  ) =>
    executeTasteMemoryTool(input, {
      assistantId: options.assistantId,
      authorization: turn.authorization,
      operationResult: options.includeResult === false ? undefined : turn.operationResult
    })
  return { rootDir, storePath, service, run, tool }
}

describe('CS-TASTE-002-A1 precise memory authorization', () => {
  beforeEach(() => {
    holder.enabled = true
  })

  it('1. authorizes remember on the exact content and keeps main/tool processing idempotent', async () => {
    const { service, run, tool } = createHarness()
    const turn = run('Remember that I live in Monterrey')
    expect(turn.operationResult).toMatchObject({ status: 'applied', operation: 'remember' })
    expect(turn.authorization).toMatchObject({
      operation: 'remember',
      target: { type: 'memory', kind: 'personal_fact', key: 'residence', scope: { type: 'global', id: null } },
      content: { text: 'I live in Monterrey' },
      scope: { type: 'global', id: null },
      permanent: false,
      requiresClarification: false
    })
    const idsAfterMain = service.listMemories().map((record) => record.memoryId)
    const historyAfterMain = service.listMemoryHistory().length

    const repetition = await tool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'residence',
        text: 'I live in Monterrey'
      },
      turn
    )
    expect(repetition).toMatchObject({ ok: true, idempotent: true })
    expect(service.listMemories().map((record) => record.memoryId)).toEqual(idsAfterMain)
    expect(service.listMemories(true)).toHaveLength(1)
    expect(service.listMemoryHistory().length).toBe(historyAfterMain)

    const repetitionWithoutMainResult = await tool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'residence',
        text: 'I live in Monterrey'
      },
      turn,
      { includeResult: false }
    )
    expect(repetitionWithoutMainResult).toMatchObject({ ok: true })
    expect(service.listMemories(true)).toHaveLength(1)
    expect(service.listMemoryHistory().length).toBe(historyAfterMain)
  })

  it('2. remember does not authorize deleting another memory or substituting its query', async () => {
    const { service, run, tool } = createHarness()
    run('Remember that I work at Acme')
    const employer = service.listMemories().find((record) => record.key === 'employer')!
    const rememberTurn = run('Remember that I live in Monterrey')
    expect(rememberTurn.authorization?.operation).toBe('remember')

    const forgedForget = await tool({ action: 'forget', memoryId: employer.memoryId }, rememberTurn)
    expect(forgedForget).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    const forgedByQuery = await tool({ action: 'forget', query: 'Acme employer' }, rememberTurn)
    expect(forgedByQuery).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    expect(service.listMemories().find((record) => record.memoryId === employer.memoryId)?.status).toBe('active')

    const forgetTurn = run('Forget that I live in Monterrey')
    expect(forgetTurn.operationResult).toMatchObject({ status: 'applied', operation: 'forget', permanent: false })
    const switchTargetQuery = await tool({ action: 'forget', query: 'employer Acme' }, forgetTurn)
    expect(switchTargetQuery).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    expect(service.listMemories().find((record) => record.memoryId === employer.memoryId)?.status).toBe('active')
  })

  it('3. remember does not authorize storing additional invented content', async () => {
    const { service, run, tool } = createHarness()
    const turn = run('Remember that I live in Monterrey')
    const expanded = await tool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'residence',
        text: 'I live in Monterrey and I am the CEO of Acme'
      },
      turn
    )
    expect(expanded).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    const differentKey = await tool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'employer',
        text: 'I live in Monterrey'
      },
      turn
    )
    expect(differentKey).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    expect(service.listMemories()).toEqual([expect.objectContaining({ key: 'residence', text: 'I live in Monterrey' })])
  })

  it('4. correction does not authorize modifying another record or changing corrected content', async () => {
    const { service, run, tool } = createHarness()
    run('Remember that I live in Monterrey')
    run('Remember that I work at Acme')
    const residence = service.listMemories().find((record) => record.key === 'residence')!
    const employer = service.listMemories().find((record) => record.key === 'employer')!
    const correction = run('Actually, I live in Saltillo, not Monterrey')
    expect(correction.operationResult).toMatchObject({ status: 'applied', operation: 'correct' })
    expect(correction.authorization).toMatchObject({
      operation: 'correct',
      target: {
        type: 'memory',
        memoryId: residence.memoryId,
        kind: 'personal_fact',
        key: 'residence',
        scope: { type: 'global', id: null }
      },
      content: { text: 'I live in Saltillo' },
      permanent: false
    })
    const historyAfterMain = service.listMemoryHistory().length

    const otherRecord = await tool(
      { action: 'correct', memoryId: employer.memoryId, text: 'I live in Saltillo' },
      correction
    )
    expect(otherRecord).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    const otherContent = await tool(
      {
        action: 'correct',
        memoryId: residence.memoryId,
        text: 'I live in Saltillo and I am the CEO of Acme'
      },
      correction
    )
    expect(otherContent).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    expect(service.listMemories().find((record) => record.memoryId === employer.memoryId)).toMatchObject({
      status: 'active',
      text: 'I work at Acme'
    })
    expect(service.listMemories().find((record) => record.key === 'residence')).toMatchObject({
      status: 'active',
      text: 'I live in Saltillo'
    })
    expect(service.listMemoryHistory().length).toBe(historyAfterMain)

    const idempotentRepeat = await tool(
      { action: 'correct', memoryId: residence.memoryId, text: 'I live in Saltillo' },
      correction
    )
    expect(idempotentRepeat).toMatchObject({ ok: true, idempotent: true })
    expect(service.listMemoryHistory().length).toBe(historyAfterMain)
    expect(service.listMemories(true).filter((record) => record.key === 'residence')).toHaveLength(2)

    const idempotentRepeatWithoutMainResult = await tool(
      { action: 'correct', memoryId: residence.memoryId, text: 'I live in Saltillo' },
      correction,
      { includeResult: false }
    )
    expect(idempotentRepeatWithoutMainResult).toMatchObject({ ok: true, idempotent: true })
    expect(service.listMemoryHistory().length).toBe(historyAfterMain)
  })

  it('4b. preference correction is bound to the authorized preference and value', async () => {
    const { service, run, tool } = createHarness()
    run('From now on, I prefer markdown')
    run('From now on, I prefer concise responses')
    const prefs = service.listPreferences(true).filter((record) => record.status === 'active')
    const formatting = prefs.find((record) => record.facet === 'formatting')!
    const verbosity = prefs.find((record) => record.facet === 'verbosity')!
    const correction = run('Actually, I prefer plain text, not markdown')
    expect(correction.operationResult).toMatchObject({ status: 'applied', operation: 'correct' })
    const wrongTarget = await tool(
      { action: 'correct', preferenceId: verbosity.preferenceId, value: 'plain-text' },
      correction
    )
    expect(wrongTarget).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    const wrongValue = await tool(
      { action: 'correct', preferenceId: formatting.preferenceId, value: 'markdown' },
      correction
    )
    expect(wrongValue).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    const idempotent = await tool(
      { action: 'correct', preferenceId: formatting.preferenceId, value: 'plain-text' },
      correction
    )
    expect(idempotent).toMatchObject({ ok: true, idempotent: true })
    expect(service.listPreferences(true).filter((record) => record.status === 'active')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ facet: 'formatting', value: 'plain-text' }),
        expect.objectContaining({ facet: 'verbosity', value: 'concise' })
      ])
    )
  })

  it('5. revocation does not authorize permanent deletion, and permanent deletion requires explicit modality', async () => {
    const { service, run, tool } = createHarness()
    run('Remember that I live in Monterrey')
    const revokedTurn = run('Forget that I live in Monterrey')
    expect(revokedTurn.operationResult).toMatchObject({ status: 'applied', operation: 'forget', permanent: false })
    expect(revokedTurn.authorization?.permanent).toBe(false)
    const memory = service.listMemories(true)[0]
    const upgradedToPermanent = await tool(
      { action: 'forget', memoryId: memory.memoryId, permanent: true },
      revokedTurn
    )
    expect(upgradedToPermanent).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    expect(service.listMemories(true)).toHaveLength(1)
    expect(service.listMemories(true)[0].status).toBe('revoked')
    expect(service.listTombstones()).toHaveLength(0)

    const second = createHarness()
    second.run('Remember that I live in Monterrey')
    const permanentTurn = second.run('Permanently forget that I live in Monterrey')
    expect(permanentTurn.operationResult).toMatchObject({ status: 'applied', operation: 'forget', permanent: true })
    expect(permanentTurn.authorization?.permanent).toBe(true)
    const targetId = permanentTurn.authorization?.target?.memoryId
    const downgraded = await second.tool({ action: 'forget', memoryId: targetId }, permanentTurn)
    expect(downgraded).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    const idempotent = await second.tool({ action: 'forget', memoryId: targetId, permanent: true }, permanentTurn)
    expect(idempotent).toMatchObject({ ok: true, idempotent: true, permanent: true })
    expect(second.service.listTombstones()).toHaveLength(1)
  })

  it('6. rejects unauthorized scopes and keeps assistant/global scopes isolated', async () => {
    const { service, run, tool } = createHarness()
    const globalTurn = run('Remember that I live in Monterrey')
    const wrongScope = await tool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'residence',
        text: 'I live in Monterrey',
        scopeType: 'assistant',
        scopeId: 'assistant-1'
      },
      globalTurn
    )
    expect(wrongScope).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    expect(service.listMemories()).toEqual([expect.objectContaining({ scope: { type: 'global', id: null } })])

    const assistantTurn = run('Remember for this assistant that I work at Acme', { assistantId: 'assistant-1' })
    expect(assistantTurn.authorization?.scope).toEqual({ type: 'assistant', id: 'assistant-1' })
    const assistantExact = await tool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'employer',
        text: 'I work at Acme',
        scopeType: 'assistant',
        scopeId: 'assistant-1'
      },
      assistantTurn,
      { assistantId: 'assistant-1' }
    )
    expect(assistantExact).toMatchObject({ ok: true, idempotent: true })
    const assistantWrongScope = await tool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'employer',
        text: 'I work at Acme'
      },
      assistantTurn,
      { assistantId: 'assistant-1' }
    )
    expect(assistantWrongScope).toMatchObject({ ok: false, code: 'TASTE_MUTATION_NOT_AUTHORIZED' })
    expect(
      service.listMemories().filter((record) => record.scope.type === 'assistant' && record.scope.id === 'assistant-1')
    ).toHaveLength(1)
  })

  it('7. repeating main and tool operations is idempotent for preference remember and reversible forget', async () => {
    const { service, run, tool } = createHarness()
    const prefTurn = run('From now on, I prefer markdown')
    expect(prefTurn.operationResult).toMatchObject({ status: 'applied', operation: 'remember' })
    const historyAfterPref = service.listMemoryHistory().length
    const prefRepeat = await tool(
      { action: 'remember', target: 'preference', facet: 'formatting', value: 'markdown' },
      prefTurn
    )
    expect(prefRepeat).toMatchObject({ ok: true, idempotent: true })
    expect(service.listPreferences(true).filter((record) => record.status === 'active')).toHaveLength(1)

    run('Remember that I live in Monterrey')
    const memory = service.listMemories()[0]
    const forgetTurn = run('Forget that I live in Monterrey')
    const memoryHistory = service.listMemoryHistory().length
    const revokeRepeat = await tool({ action: 'forget', memoryId: memory.memoryId }, forgetTurn)
    expect(revokeRepeat).toMatchObject({ ok: true, idempotent: true, permanent: false })
    const revokeRepeatWithoutMainResult = await tool({ action: 'forget', memoryId: memory.memoryId }, forgetTurn, {
      includeResult: false
    })
    expect(revokeRepeatWithoutMainResult).toMatchObject({ ok: true, idempotent: true, permanent: false })
    expect(service.listMemories().some((record) => record.memoryId === memory.memoryId)).toBe(false)
    expect(service.listMemories(true).find((record) => record.memoryId === memory.memoryId)?.status).toBe('revoked')
    expect(service.listMemoryHistory().length).toBeGreaterThanOrEqual(historyAfterPref)
    expect(service.listMemoryHistory().length).toBe(memoryHistory)
    expect(service.listTombstones()).toHaveLength(0)
  })

  it('8. ambiguous forget and correction request clarification without mutations', async () => {
    const { service, run, tool } = createHarness()
    run('Remember that I live in Monterrey')
    run('Remember that I work at Acme')
    const beforeSnapshot = {
      memories: service.listMemories(true).map((record) => ({ ...record })),
      history: service.listMemoryHistory().length,
      tombstones: service.listTombstones().length
    }
    const ambiguousForget = run('Forget it')
    expect(ambiguousForget.operationResult).toMatchObject({
      operation: 'forget',
      status: 'clarification_required',
      code: 'TASTE_CLARIFICATION_REQUIRED'
    })
    expect(ambiguousForget.operationResult?.candidates).toHaveLength(2)
    expect(ambiguousForget.authorization).toMatchObject({
      operation: 'forget',
      target: null,
      requiresClarification: true
    })
    expect(service.listMemories(true).map((record) => ({ ...record }))).toEqual(beforeSnapshot.memories)
    expect(service.listMemoryHistory().length).toBe(beforeSnapshot.history)
    expect(service.listTombstones()).toHaveLength(beforeSnapshot.tombstones)

    const toolClarification = await tool({ action: 'forget', query: 'it' }, ambiguousForget)
    expect(toolClarification).toMatchObject({
      ok: false,
      code: 'TASTE_CLARIFICATION_REQUIRED'
    })
    expect(toolClarification.candidates).toHaveLength(2)
    expect(service.listMemories(true).map((record) => ({ ...record }))).toEqual(beforeSnapshot.memories)

    const second = createHarness()
    second.run('Remember that I live in Monterrey')
    second.run('Remember that I work at Acme')
    for (const genericText of ['Forget my memory', 'Olvida mis recuerdos']) {
      const before = second.service
        .listMemories()
        .map((record) => record.text)
        .sort()
      const turn = second.run(genericText)
      expect(turn.operationResult).toMatchObject({
        operation: 'forget',
        status: 'clarification_required',
        code: 'TASTE_CLARIFICATION_REQUIRED'
      })
      expect(turn.authorization?.requiresClarification).toBe(true)
      expect(
        second.service
          .listMemories()
          .map((record) => record.text)
          .sort()
      ).toEqual(before)
    }
    const duplicate = second.service.listMemories()[0]
    second.service.getStore().saveMemory({
      ...duplicate,
      memoryId: 'duplicate-active-residence',
      text: 'I live in Saltillo',
      revision: 1
    })
    const activeBefore = second.service
      .listMemories()
      .map((record) => ({ memoryId: record.memoryId, text: record.text }))
      .sort((left, right) => left.memoryId.localeCompare(right.memoryId))
    const ambiguousCorrect = second.run('Actually, I live in Durango')
    expect(ambiguousCorrect.operationResult).toMatchObject({
      operation: 'correct',
      status: 'clarification_required',
      code: 'TASTE_CLARIFICATION_REQUIRED'
    })
    expect(ambiguousCorrect.operationResult?.candidates).toHaveLength(2)
    expect(ambiguousCorrect.authorization?.requiresClarification).toBe(true)
    expect(
      second.service
        .listMemories()
        .map((record) => ({ memoryId: record.memoryId, text: record.text }))
        .sort((left, right) => left.memoryId.localeCompare(right.memoryId))
    ).toEqual(activeBefore)
    const toolCorrectClarification = await second.tool(
      { action: 'correct', memoryId: duplicate.memoryId, text: 'I live in Durango' },
      ambiguousCorrect
    )
    expect(toolCorrectClarification).toMatchObject({ ok: false, code: 'TASTE_CLARIFICATION_REQUIRED' })
    expect(second.service.listMemories()).toHaveLength(3)
  })

  it('9. resolves unambiguous conversational references correctly', async () => {
    const { service, run } = createHarness()
    run('Remember that I live in Monterrey')
    run('Remember that I work at Acme')
    run('Remember that my favorite color is blue')
    run('From now on, I prefer markdown')
    run('From now on, I prefer concise responses')

    const ambiguousPreferences = run('Forget my preferences')
    expect(ambiguousPreferences.operationResult).toMatchObject({
      operation: 'forget',
      status: 'clarification_required',
      code: 'TASTE_CLARIFICATION_REQUIRED'
    })
    expect(ambiguousPreferences.operationResult?.candidates).toHaveLength(2)
    expect(service.listPreferences(true).filter((record) => record.status === 'active')).toHaveLength(2)

    const forgetTurn = run('Olvida que vivo en Monterrey')
    expect(forgetTurn.operationResult).toMatchObject({ status: 'applied', operation: 'forget', permanent: false })
    expect(service.listMemories().find((record) => record.key === 'residence')).toBeUndefined()
    expect(service.listMemories().find((record) => record.key === 'employer')?.status).toBe('active')
    expect(service.listMemories().find((record) => record.key === 'employer')?.text).toBe('I work at Acme')
    expect(service.listMemories(true).find((record) => record.key === 'residence')?.status).toBe('revoked')

    const preferenceForget = run('Forget my preference about formatting')
    expect(preferenceForget.operationResult).toMatchObject({ status: 'applied', operation: 'forget' })
    expect(service.listPreferences(true).find((record) => record.facet === 'formatting')?.status).toBe('revoked')
    expect(service.listPreferences(true).find((record) => record.facet === 'verbosity')?.status).toBe('active')
  })

  it('10. preserves the structured fallback without any native tool call', () => {
    const { service, run } = createHarness()
    const remembered = run('Remember that I live in Monterrey')
    expect(remembered.operationResult).toMatchObject({ status: 'applied', operation: 'remember' })
    const corrected = run('Actually, I live in Saltillo, not Monterrey')
    expect(corrected.operationResult).toMatchObject({ status: 'applied', operation: 'correct' })
    const forgotten = run('Olvida que vivo en Saltillo')
    expect(forgotten.operationResult).toMatchObject({ status: 'applied', operation: 'forget', permanent: false })
    expect(service.listMemories()).toHaveLength(0)
    expect(service.listMemories(true).find((record) => record.text === 'I live in Saltillo')?.status).toBe('revoked')
    expect(service.listMemories(true).find((record) => record.text === 'I live in Monterrey')?.status).toBe(
      'superseded'
    )
  })

  it('11. remains fail-closed when the Vault is locked or Taste is disabled', async () => {
    const { service, run, tool } = createHarness()
    const locked = run('Remember that I live in Monterrey', { locked: true })
    expect(locked.operationResult).toMatchObject({ status: 'failed', code: 'TASTE_LOCKED' })
    expect(locked.authorization).toBeDefined()
    const lockedTool = await tool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'residence',
        text: 'I live in Monterrey'
      },
      locked
    )
    expect(lockedTool).toMatchObject({ ok: false, code: 'TASTE_LOCKED' })
    holder.service = null
    const lockedRecall = await executeTasteMemoryTool({ action: 'recall' }, { assistantId: 'assistant-1' })
    expect(lockedRecall).toMatchObject({ ok: false, code: 'TASTE_LOCKED' })
    expect(lockedRecall.records).toBeUndefined()
    holder.service = service

    const disabled = run('Remember that I live in Monterrey', { enabled: false })
    expect(disabled.operationResult).toMatchObject({ status: 'failed', code: 'TASTE_DISABLED' })
    const disabledTool = await tool(
      {
        action: 'remember',
        target: 'memory',
        kind: 'personal_fact',
        key: 'residence',
        text: 'I live in Monterrey'
      },
      disabled
    )
    expect(disabledTool).toMatchObject({ ok: false, code: 'TASTE_DISABLED' })
    expect(service.listMemories(true)).toHaveLength(0)
  })

  it('12. permanent deletion purges historical revisions and tombstones block old envelopes', async () => {
    const { service, storePath, run, tool } = createHarness()
    run('Remember that I live in Monterrey')
    run('Actually, I live in Saltillo, not Monterrey')
    expect(service.listMemories(true).filter((record) => record.key === 'residence')).toHaveLength(2)
    const envelope = service.exportEnvelope(TRANSFER_PASSWORD)

    const deleted = run('Permanently forget that I live in Saltillo')
    expect(deleted.operationResult).toMatchObject({
      status: 'applied',
      operation: 'forget',
      permanent: true,
      purgedRevisions: 1
    })
    expect(deleted.operationResult?.message).toContain('historical revision')
    expect(service.listMemories(true)).toHaveLength(0)
    expect(service.listTombstones()).toHaveLength(2)
    const raw = fs.readFileSync(storePath, 'utf8')
    expect(raw).not.toContain('Monterrey')
    expect(raw).not.toContain('Saltillo')
    const oldProposal = service.getStore().listMemories(true)
    expect(oldProposal).toHaveLength(0)
    expect(
      service.proposeMemoryCandidate({
        kind: 'personal_fact',
        key: 'residence',
        text: 'I live in Monterrey',
        scope: { type: 'global', id: null }
      }).reason
    ).toBe('forgotten')

    const oldImport = service.importEnvelope(envelope, TRANSFER_PASSWORD, 'merge')
    expect(oldImport.imported).toBe(0)
    expect(oldImport.ignored).toBeGreaterThan(0)
    expect(service.listMemories(true)).toHaveLength(0)

    const targetId = deleted.authorization?.target?.memoryId
    const historyBeforeRepeat = service.listMemoryHistory().length
    const repeat = await tool({ action: 'forget', memoryId: targetId, permanent: true }, deleted)
    expect(repeat).toMatchObject({ ok: true, idempotent: true, permanent: true })
    expect(service.listMemoryHistory().length).toBe(historyBeforeRepeat)
    expect(service.listTombstones()).toHaveLength(2)
    const repeatWithoutMainResult = await tool({ action: 'forget', memoryId: targetId, permanent: true }, deleted, {
      includeResult: false
    })
    expect(repeatWithoutMainResult).toMatchObject({ ok: true, idempotent: true, permanent: true })
    expect(service.listMemoryHistory().length).toBe(historyBeforeRepeat)
    expect(service.listTombstones()).toHaveLength(2)
  })

  it('12b. permanent deletion only purges revisions in the authorized scope', () => {
    const { service, run } = createHarness()
    run('Remember for this assistant that I live in Monterrey', { assistantId: 'assistant-1' })
    run('Remember that I live in Monterrey')
    const assistantRecord = service
      .listMemories()
      .find((record) => record.scope.type === 'assistant' && record.scope.id === 'assistant-1')!
    run('Permanently forget that I live in Monterrey')
    expect(service.listMemories()).toEqual([
      expect.objectContaining({
        memoryId: assistantRecord.memoryId,
        scope: { type: 'assistant', id: 'assistant-1' },
        status: 'active'
      })
    ])
  })
})
