import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  createVaultPort,
  executeTasteMemoryTurn,
  TasteService,
  type TasteMemoryOperationResult,
  type TasteMemoryTurnContext
} from '@main/features/taste'

import { tombstoneBlocksCandidate } from '../memory/tasteMemoryEngine'
import { buildTasteMemoryOperationPromptBlock } from '../memory/tasteMemoryOperations'
import { tombstoneBlocksImportedMemory } from '../store/tasteStore'

function createHarness() {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-final001-'))
  const storePath = path.join(rootDir, 'taste', 'taste.store.json')
  const vaultPort = createVaultPort({
    getStatus: () => 'unlocked',
    isUnlocked: () => true,
    getDekOrThrow: () => Buffer.alloc(32, 11)
  })
  const makeService = () => {
    const service = new TasteService({
      rootDir,
      vaultPort,
      enabled: true,
      features: { learning: true, registry: false }
    })
    service.open()
    return service
  }
  let service = makeService()
  const run = (
    text: string,
    options: { autoLearnEnabled?: boolean; assistantId?: string } = {}
  ): TasteMemoryTurnContext =>
    executeTasteMemoryTurn({
      text,
      enabled: true,
      autoLearnEnabled: options.autoLearnEnabled ?? false,
      getService: () => service,
      assistantId: options.assistantId
    })
  const restart = () => {
    service.close()
    service = makeService()
    return service
  }
  return {
    rootDir,
    storePath,
    get service() {
      return service
    },
    run,
    restart
  }
}

function applied(result: TasteMemoryOperationResult | undefined): TasteMemoryOperationResult {
  expect(result?.status, JSON.stringify(result)).toBe('applied')
  return result!
}

describe('CS-FINAL-001 — CS-OWNER-009 authoritative TASTE communication', () => {
  it('1. stores a single natural Spanish memory with a precise authorization', () => {
    const { service, run } = createHarness()
    const turn = run('Recuerda que mi proyecto de pruebas se llama NEBULA-83')
    const result = applied(turn.operationResult)
    expect(result.records?.[0]).toMatchObject({
      kind: 'project_context',
      key: 'project.de_pruebas_se_llama_nebula_83',
      text: 'mi proyecto de pruebas se llama NEBULA-83',
      status: 'active',
      scope: { type: 'global', id: null }
    })
    expect(turn.authorization).toMatchObject({
      operation: 'remember',
      target: {
        type: 'memory',
        kind: 'project_context',
        key: 'project.de_pruebas_se_llama_nebula_83'
      },
      content: { text: 'mi proyecto de pruebas se llama NEBULA-83' }
    })
    expect(service.listMemories()).toHaveLength(1)
    const promptBlock = buildTasteMemoryOperationPromptBlock(result)
    expect(promptBlock).toContain('status: applied')
    expect(promptBlock).toContain('project.de_pruebas_se_llama_nebula_83')
    expect(promptBlock).toContain('Do NOT call taste_memory to repeat it')
    expect(promptBlock).toContain('never report a tool authorization error')
  })

  it('2. owner NEBULA-83 message stores project and language preference independently in one turn', () => {
    const { service, run } = createHarness()
    const turn = run('Recuerda que mi proyecto de pruebas se llama NEBULA-83 y que prefiero las respuestas en español.')
    expect(turn.operationResults).toHaveLength(2)
    expect(turn.authorizations).toHaveLength(2)
    expect(turn.authorization).toBeUndefined()
    const [projectResult, preferenceResult] = turn.operationResults ?? []
    expect(projectResult).toMatchObject({ operation: 'remember', status: 'applied' })
    expect(projectResult.records?.[0]).toMatchObject({
      kind: 'project_context',
      key: 'project.de_pruebas_se_llama_nebula_83',
      text: 'mi proyecto de pruebas se llama NEBULA-83',
      status: 'active',
      scope: { type: 'global', id: null }
    })
    expect(preferenceResult).toMatchObject({ operation: 'remember', status: 'applied' })
    expect(preferenceResult.preferences?.[0]).toMatchObject({
      facet: 'language',
      value: 'es-MX',
      status: 'active'
    })
    expect(turn.operationResult).toMatchObject({ status: 'applied' })
    expect(turn.operationResult?.results).toHaveLength(2)
    expect(turn.authorizations?.[0]).toMatchObject({
      operation: 'remember',
      target: {
        type: 'memory',
        kind: 'project_context',
        key: 'project.de_pruebas_se_llama_nebula_83'
      },
      content: { text: 'mi proyecto de pruebas se llama NEBULA-83' }
    })
    expect(turn.authorizations?.[1]).toMatchObject({
      operation: 'remember',
      target: { type: 'preference', facet: 'language' },
      content: { value: 'es-MX' }
    })
    expect(service.listMemories()).toHaveLength(1)
    expect(service.listPreferences()).toHaveLength(1)

    const recall = run('What do you remember about NEBULA-83?').operationResult
    expect(recall?.status).toBe('found')
    expect(JSON.stringify(recall?.records)).toContain('NEBULA-83')
    expect(service.listPreferences()).toHaveLength(1)
    expect(service.listPreferences()[0]).toMatchObject({ facet: 'language', value: 'es-MX', status: 'active' })
  })

  it('3 and 4. a successful write followed by a redundant write reports already applied without duplicates', () => {
    const { service, run } = createHarness()
    const first = applied(run('Remember that I live in Monterrey').operationResult)
    expect(first.alreadyApplied).toBeUndefined()
    const historyAfterFirst = service.listMemoryHistory().length

    const second = applied(run('Remember that I live in Monterrey').operationResult)
    expect(second.alreadyApplied).toBe(true)
    expect(second.records?.[0]?.memoryId).toBe(first.records?.[0]?.memoryId)
    expect(service.listMemories()).toHaveLength(1)
    expect(service.listMemories(true)).toHaveLength(1)
    expect(service.listMemoryHistory().length).toBe(historyAfterFirst)
    const secondPrompt = buildTasteMemoryOperationPromptBlock(second)
    expect(secondPrompt).toContain('previously_applied: true')
    expect(secondPrompt).toContain('ALREADY been applied and verified')

    const preferenceFirst = applied(run('From now on, I prefer markdown').operationResult)
    const preferenceSecond = applied(run('From now on, I prefer markdown').operationResult)
    expect(preferenceSecond.alreadyApplied).toBe(true)
    expect(preferenceSecond.preferences?.[0]?.preferenceId).toBe(preferenceFirst.preferences?.[0]?.preferenceId)
    expect(service.listPreferences()).toHaveLength(1)
    expect(service.listPreferences(true)).toHaveLength(1)
  })

  it('5. reports partial success while persisting only the authorized successful operation', () => {
    const { service, run } = createHarness()
    const turn = run('Recuerda que mi contraseña es Synthetic#2026 y que prefiero las respuestas en español.')
    expect(turn.operationResults).toHaveLength(2)
    const [failedResult, appliedResult] = turn.operationResults ?? []
    expect(failedResult).toMatchObject({ status: 'failed', code: 'TASTE_SENSITIVE_CONTENT' })
    expect(appliedResult).toMatchObject({ status: 'applied' })
    expect(turn.operationResult).toMatchObject({
      status: 'partial',
      code: 'TASTE_PARTIAL_SUCCESS'
    })
    expect(turn.operationResult?.message).toContain('Partial success')
    expect(turn.operationResult?.results).toHaveLength(2)
    expect(turn.authorizations).toHaveLength(2)
    expect(service.listMemories(true)).toHaveLength(0)
    expect(service.listPreferences()).toHaveLength(1)
    expect(service.listPreferences()[0]).toMatchObject({ facet: 'language', value: 'es-MX' })

    const failedBlock = buildTasteMemoryOperationPromptBlock(failedResult)
    const appliedBlock = buildTasteMemoryOperationPromptBlock(appliedResult)
    expect(failedBlock).toContain('status: failed')
    expect(failedBlock).toContain('TASTE_SENSITIVE_CONTENT')
    expect(failedBlock).toContain('If another memory_operation_result block in this turn succeeded')
    expect(appliedBlock).toContain('status: applied')
  })

  it('6. the main operation result is authoritative and a repeated correction is idempotent', () => {
    const { service, run } = createHarness()
    applied(run('Remember that I live in Monterrey').operationResult)
    const corrected = applied(run('Actually, I live in Saltillo, not Monterrey').operationResult)
    expect(corrected.records?.[0]).toMatchObject({ key: 'residence', text: 'I live in Saltillo' })
    const recordsAfterCorrection = service.listMemories(true).length
    const repeated = applied(run('Actually, I live in Saltillo').operationResult)
    expect(repeated.alreadyApplied).toBe(true)
    expect(service.listMemories(true).length).toBe(recordsAfterCorrection)
    expect(service.listMemories()[0]).toMatchObject({ key: 'residence', text: 'I live in Saltillo' })
  })

  it('7. ambiguous forget request does not mutate and instructs clarifying options and modality', () => {
    const { service, run } = createHarness()
    applied(run('Remember that I live in Monterrey').operationResult)
    applied(run('Remember that I work at Northwind').operationResult)
    const before = JSON.stringify(service.listMemories(true))
    const turn = run('Olvida eso')
    expect(turn.operationResult).toMatchObject({ status: 'clarification_required' })
    expect(turn.operationResult?.candidates?.length).toBeGreaterThanOrEqual(2)
    expect(JSON.stringify(service.listMemories(true))).toBe(before)
    const block = buildTasteMemoryOperationPromptBlock(turn.operationResult!)
    expect(block).toContain('possible_matches:')
    expect(block).toContain('Present EVERY entry in possible_matches as a numbered option')
    expect(block).toContain('revokes reversibly')
    expect(block).toContain('permanent deletion happens only')
  })

  it('8, 9 and 10. natural correction, reversible revocation/restore, and permanent deletion keep their semantics', () => {
    const { service, run } = createHarness()
    applied(run('Remember that I live in Monterrey').operationResult)
    const corrected = applied(run('En realidad vivo en Saltillo').operationResult)
    const correctedId = corrected.records?.[0]?.memoryId
    const revoked = applied(run('Olvida que vivo en Saltillo').operationResult)
    expect(revoked.permanent).toBe(false)
    expect(service.listMemories(true).find((record) => record.status === 'revoked')).toBeDefined()
    service.restoreMemory(correctedId!)
    expect(service.listMemories()).toHaveLength(1)
    const permanent = applied(run('Elimina permanentemente que vivo en Saltillo').operationResult)
    expect(permanent.permanent).toBe(true)
    expect(permanent.purgedRevisions).toBeGreaterThanOrEqual(1)
    expect(service.listMemories(true)).toHaveLength(0)
    expect(service.listTombstones().length).toBeGreaterThanOrEqual(1)
  })
})

describe('CS-FINAL-001 — CS-OWNER-013 deliberate slot-scoped tombstone privacy', () => {
  it('CS-FINAL-002: content tombstones block only deleted content/variants, allow new same-category candidates, preserve imports/restart, and explicit remember reauthorizes', () => {
    const harness = createHarness()
    const { run } = harness
    applied(run('Remember that I live in Monterrey').operationResult)
    applied(run('Actually, I live in Saltillo, not Monterrey').operationResult)
    const envelope = harness.service.exportEnvelope('NovaTasteTransfer#2026')
    const deleted = applied(run('Permanently forget that I live in Saltillo').operationResult)
    expect(deleted.permanent).toBe(true)
    expect(harness.service.listMemories(true)).toHaveLength(0)
    const contentTombstones = harness.service.listTombstones()
    expect(contentTombstones.length).toBeGreaterThanOrEqual(2)
    expect(contentTombstones.every((item) => item.scopeKind === 'content')).toBe(true)

    for (const text of ['I live in Saltillo', 'i live in saltillo!!!', 'I live in Monterrey']) {
      expect(run(text, { autoLearnEnabled: true }).operationResult).toBeUndefined()
      expect(harness.service.listMemoryCandidates()).toHaveLength(0)
      expect(harness.service.listMemories(true)).toHaveLength(0)
    }

    const proposed = run('I live in Guadalajara', { autoLearnEnabled: true }).operationResult
    expect(proposed).toMatchObject({ status: 'candidate_proposed' })
    expect(harness.service.listMemories()).toHaveLength(0)
    const candidateId = harness.service.listMemoryCandidates()[0].memoryId
    expect(harness.service.confirmMemoryCandidate(candidateId).status).toBe('active')
    expect(harness.service.listMemories()[0]).toMatchObject({ key: 'residence', text: 'I live in Guadalajara' })

    const otherSlot = run('I work at Northwind', { autoLearnEnabled: true }).operationResult
    expect(otherSlot).toMatchObject({ status: 'candidate_proposed' })

    const imported = harness.service.importEnvelope(envelope, 'NovaTasteTransfer#2026', 'merge')
    expect(imported.ignored).toBeGreaterThan(0)
    expect(harness.service.listMemories().filter((record) => record.key === 'residence')).toHaveLength(1)
    expect(harness.service.listMemories().find((record) => record.key === 'residence')?.text).toBe(
      'I live in Guadalajara'
    )

    harness.restart()
    expect(
      harness.service.proposeMemoryCandidate({
        kind: 'personal_fact',
        key: 'residence',
        text: 'I live in Saltillo',
        scope: { type: 'global', id: null }
      })
    ).toMatchObject({ created: false, reason: 'forgotten' })
    expect(harness.service.listTombstones().some((item) => item.scopeKind === 'content')).toBe(true)

    const renewed = applied(run('Remember that I live in Monterrey').operationResult)
    expect(renewed.records?.[0]).toMatchObject({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      status: 'active'
    })
    expect(
      harness.service.listMemories().filter((record) => record.kind === 'personal_fact' && record.key === 'residence')
    ).toHaveLength(1)
  })

  it('CS-FINAL-002: explicit never-remember request blocks the entire category, purges existing records, blocks old imports, and allows other categories', () => {
    const harness = createHarness()
    const { run } = harness
    applied(run('Remember that I live in Monterrey').operationResult)
    const envelope = harness.service.exportEnvelope('NovaTasteTransfer#2026')
    const blocked = applied(run('Nunca recuerdes mi residencia').operationResult)
    expect(blocked.operation).toBe('block_category')
    expect(blocked.purgedRevisions).toBeGreaterThanOrEqual(1)
    expect(harness.service.listMemories(true)).toHaveLength(0)
    const category = harness.service.listTombstones().find((item) => item.scopeKind === 'category')
    expect(category).toMatchObject({ kind: 'personal_fact', key: 'residence', reason: 'category_blocked' })
    expect(category?.fingerprint).not.toContain('Monterrey')

    for (const text of ['I live in Monterrey', 'I live in Guadalajara']) {
      expect(run(text, { autoLearnEnabled: true }).operationResult).toBeUndefined()
      expect(harness.service.listMemoryCandidates()).toHaveLength(0)
    }
    expect(
      harness.service.proposeMemoryCandidate({
        kind: 'personal_fact',
        key: 'residence',
        text: 'I live in Guadalajara',
        scope: { type: 'global', id: null }
      })
    ).toMatchObject({ created: false, reason: 'forgotten' })

    const imported = harness.service.importEnvelope(envelope, 'NovaTasteTransfer#2026', 'merge')
    expect(imported.ignored).toBeGreaterThan(0)
    expect(harness.service.listMemories(true).filter((record) => record.key === 'residence')).toHaveLength(0)

    const otherSlot = run('I work at Northwind', { autoLearnEnabled: true }).operationResult
    expect(otherSlot).toMatchObject({ status: 'candidate_proposed' })

    harness.restart()
    expect(
      harness.service.proposeMemoryCandidate({
        kind: 'personal_fact',
        key: 'residence',
        text: 'I live in Guadalajara',
        scope: { type: 'global', id: null }
      })
    ).toMatchObject({ created: false, reason: 'forgotten' })

    const renewed = applied(run('Remember that I live in Guadalajara').operationResult)
    expect(renewed.records?.[0]).toMatchObject({ key: 'residence', text: 'I live in Guadalajara', status: 'active' })
  })

  it('CS-FINAL-002: legacy tombstones without scopeKind preserve conservative slot-level blocking', () => {
    const legacy = {
      tombstoneId: 'legacy-1',
      kind: 'personal_fact' as const,
      key: 'residence',
      scope: { type: 'global' as const, id: null },
      fingerprint: 'a'.repeat(64),
      createdAt: new Date().toISOString(),
      reason: 'deleted' as const
    }
    expect(
      tombstoneBlocksCandidate(legacy, 'personal_fact', 'residence', { type: 'global', id: null }, 'b'.repeat(64))
    ).toBe(true)
    expect(
      tombstoneBlocksCandidate(legacy, 'personal_fact', 'employer', { type: 'global', id: null }, 'b'.repeat(64))
    ).toBe(false)
    expect(
      tombstoneBlocksImportedMemory(
        legacy,
        { kind: 'personal_fact', key: 'residence', scope: { type: 'global', id: null }, text: 'I live in Guadalajara' },
        'b'.repeat(64)
      )
    ).toBe(true)
  })

  it('blocks importing an envelope exported before permanent deletion', () => {
    const harness = createHarness()
    const { run } = harness
    applied(run('Remember that I live in Monterrey').operationResult)
    const envelope = harness.service.exportEnvelope('NovaTasteTransfer#2026')
    applied(run('Permanently forget that I live in Monterrey').operationResult)
    const imported = harness.service.importEnvelope(envelope, 'NovaTasteTransfer#2026', 'merge')
    expect(imported.imported).toBe(0)
    expect(imported.ignored).toBeGreaterThan(0)
    expect(harness.service.listMemories(true)).toHaveLength(0)
  })
})
