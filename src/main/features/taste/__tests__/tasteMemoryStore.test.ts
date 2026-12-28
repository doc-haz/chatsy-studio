import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { TasteExportPayloadV1Schema, type TastePreferenceRecordV1 } from '@shared/data/types/taste'

import { TasteMemoryEngine } from '../memory/tasteMemoryEngine'
import { computeMemoryFingerprint } from '../memory/tasteMemoryFingerprint'
import { TasteStore, TasteStoreError, TASTE_STORE_VERSION, TASTE_STORE_VERSION_MEMORY } from '../store/tasteStore'

const KEY = Buffer.alloc(32, 21)
const TRANSFER_PASSWORD = 'Transfer-Password-024F!'

function tempStore(key: Buffer = KEY) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-memory-store-'))
  const filePath = path.join(dir, 'taste.store.json')
  const store = new TasteStore({ filePath, keyProvider: () => key })
  store.open()
  return { dir, filePath, store, engine: new TasteMemoryEngine(store) }
}

function preference(overrides: Partial<TastePreferenceRecordV1> = {}): TastePreferenceRecordV1 {
  const now = new Date().toISOString()
  return {
    preferenceId: 'preference-1',
    facet: 'language',
    scope: { type: 'global', id: null },
    value: 'es-MX',
    confidence: 1,
    provenance: 'owner_explicit',
    status: 'active',
    revision: 1,
    createdAt: now,
    updatedAt: now,
    dataClass: 'user_preference',
    ...overrides
  }
}

describe('TASTE memory store evolution', () => {
  it('keeps preference-only stores at historical version 2 and upgrades to version 3 when memory is stored', () => {
    const { filePath, store, engine } = tempStore()
    store.savePreference(preference())
    const v2Raw = fs.readFileSync(filePath, 'utf8')
    expect(v2Raw).toContain('"version":2')
    expect(store.getStoreFormatVersion()).toBe(TASTE_STORE_VERSION)

    const saved = engine.remember({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    const v3Raw = fs.readFileSync(filePath, 'utf8')
    expect(v3Raw).toContain('"version":3')
    expect(v3Raw).not.toContain('Monterrey')
    expect(store.getStoreFormatVersion()).toBe(TASTE_STORE_VERSION_MEMORY)

    const reopened = new TasteStore({ filePath, keyProvider: () => KEY })
    reopened.open()
    expect(reopened.listPreferences()).toHaveLength(1)
    expect(reopened.listMemories()).toHaveLength(1)
    expect(reopened.listMemories()[0]).toMatchObject({ memoryId: saved.memoryId, text: 'I live in Monterrey' })
    expect(reopened.listMemoryHistory().length).toBeGreaterThan(0)
  })

  it('reads a historical encrypted v2 store and preserves its preferences', () => {
    const { filePath, store } = tempStore()
    store.savePreference(preference())
    const historical = fs.readFileSync(filePath)
    const snapshotDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-historical-'))
    const historicalPath = path.join(snapshotDir, 'taste.store.json')
    fs.writeFileSync(historicalPath, historical)

    const reopened = new TasteStore({ filePath: historicalPath, keyProvider: () => KEY })
    reopened.open()
    expect(reopened.getStoreFormatVersion()).toBe(2)
    expect(reopened.listPreferences()).toHaveLength(1)
    expect(reopened.listMemories()).toEqual([])
    const reopenedEngine = new TasteMemoryEngine(reopened)
    reopenedEngine.remember({
      kind: 'project_context',
      key: 'project.stack',
      text: 'The project uses TypeScript',
      scope: { type: 'global', id: null }
    })
    expect(JSON.parse(fs.readFileSync(historicalPath, 'utf8')).version).toBe(3)
  })

  it('encrypts memory records separately and rejects tampered memory records', () => {
    const { filePath, engine } = tempStore()
    const saved = engine.remember({
      kind: 'user_instruction',
      key: 'instruction.no_emojis',
      text: 'Never use emojis in replies',
      scope: { type: 'global', id: null }
    })
    const raw = fs.readFileSync(filePath, 'utf8')
    expect(raw).not.toContain('emojis')
    expect(raw).not.toContain('instruction.no_emojis')
    const parsed = JSON.parse(raw) as { records: Array<{ id: string; table: string; sealed: unknown }> }
    expect(parsed.records.some((record) => record.table === 'memory' && record.id === saved.memoryId)).toBe(true)
    const memoryRecord = parsed.records.find((record) => record.table === 'memory')!
    memoryRecord.id = 'tampered-id'
    fs.writeFileSync(filePath, JSON.stringify(parsed), 'utf8')
    const reopened = new TasteStore({ filePath, keyProvider: () => KEY })
    expect(() => reopened.open()).toThrow(TasteStoreError)
  })

  it('supersedes corrected memories, removes the old value from active retrieval, and keeps history', () => {
    const { store, engine } = tempStore()
    const first = engine.remember({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    const corrected = engine.supersedeWithCorrection(first.memoryId, {
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Saltillo',
      scope: { type: 'global', id: null }
    })
    expect(engine.listMemories()).toEqual([
      expect.objectContaining({ memoryId: corrected.memoryId, text: 'I live in Saltillo' })
    ])
    expect(engine.listMemories(true).find((record) => record.memoryId === first.memoryId)?.status).toBe('superseded')
    expect(engine.search({ query: 'where do I live' })[0]?.record.text).toBe('I live in Saltillo')
    expect(store.listMemoryHistory().map((entry) => entry.action)).toContain('supersede')
  })

  it('distinguishes reversible revocation from permanent deletion with a content-free tombstone', () => {
    const { filePath, store, engine } = tempStore()
    const first = engine.remember({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    const revoked = engine.revokeMemory(first.memoryId, 'wrong data')
    expect(revoked.status).toBe('revoked')
    expect(engine.listMemories()).toHaveLength(0)
    const restored = engine.restoreMemory(first.memoryId)
    expect(restored.status).toBe('active')

    const deleted = engine.deleteMemory(first.memoryId, 'permanent request')
    expect(deleted.record.memoryId).toBe(first.memoryId)
    expect(engine.getMemory(first.memoryId)).toBeNull()
    const tombstones = store.listTombstones()
    expect(tombstones).toHaveLength(1)
    expect(tombstones[0].fingerprint).toBe(
      computeMemoryFingerprint('personal_fact', 'residence', { type: 'global', id: null }, 'I live in Monterrey')
    )
    const raw = fs.readFileSync(filePath, 'utf8')
    expect(raw).not.toContain('Monterrey')
    expect(raw).not.toContain(tombstones[0].fingerprint)
  })

  it('prevents automatic relearning of forgotten information until explicit renewed authorization', () => {
    const { engine } = tempStore()
    const first = engine.remember({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    engine.deleteMemory(first.memoryId, 'forgotten')
    const blocked = engine.proposeCandidate({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    expect(blocked.created).toBe(false)
    expect(blocked.reason).toBe('forgotten')
    expect(engine.listCandidates()).toHaveLength(0)

    const renewed = engine.remember({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null },
      source: 'chat'
    })
    expect(renewed.status).toBe('active')
    expect(engine.listTombstones()).toHaveLength(0)
  })

  it('creates proposed candidates for contradictory auto-learning and supersedes on confirmation', () => {
    const { engine } = tempStore()
    const active = engine.remember({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    const outcome = engine.proposeCandidate({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Saltillo',
      scope: { type: 'global', id: null },
      confidence: 0.65
    })
    expect(outcome.created).toBe(true)
    expect(outcome.record?.status).toBe('proposed')
    expect(engine.search({ query: 'live' }).map((item) => item.record.memoryId)).toEqual([active.memoryId])

    const confirmed = engine.confirmCandidate(outcome.record!.memoryId)
    expect(confirmed.status).toBe('active')
    expect(engine.listMemories()).toHaveLength(1)
    expect(engine.listMemories()[0].text).toBe('I live in Saltillo')
    expect(engine.listMemories(true).find((record) => record.memoryId === active.memoryId)?.status).toBe('superseded')
  })

  it('retrieves relevant memories, respects scope, and avoids unrelated memories', () => {
    const { engine } = tempStore()
    engine.remember({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    engine.remember({
      kind: 'project_context',
      key: 'project.stack',
      text: 'My project uses TypeScript and Electron',
      scope: { type: 'project', id: 'p1' }
    })
    engine.remember({
      kind: 'user_instruction',
      key: 'instruction.no_emojis',
      text: 'Never use emojis in replies',
      scope: { type: 'global', id: null }
    })
    expect(engine.search({ query: 'where do I live' })[0].record.key).toBe('residence')
    expect(engine.search({ query: 'what stack does my project use', context: { projectId: 'p1' } })[0].record.key).toBe(
      'project.stack'
    )
    expect(
      engine
        .search({ query: 'what stack does my project use', context: { projectId: 'p2' } })
        .some((item) => item.record.key === 'project.stack')
    ).toBe(false)
    const unrelated = engine.search({ query: 'explain photosynthesis in plants' })
    expect(unrelated.some((item) => item.record.key === 'residence')).toBe(false)
    expect(unrelated.some((item) => item.record.key === 'project.stack')).toBe(false)
  })

  it('exports and imports memories in the portable envelope and accepts historical payloads without memories', () => {
    const first = tempStore()
    first.engine.remember({
      kind: 'personal_fact',
      key: 'employer',
      text: 'I work at Acme',
      scope: { type: 'global', id: null }
    })
    const saved = first.engine.remember({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Monterrey',
      scope: { type: 'global', id: null }
    })
    first.engine.deleteMemory(saved.memoryId, 'forgotten')
    const second = tempStore(Buffer.alloc(32, 22))
    const envelope = first.store.exportEnvelope(TRANSFER_PASSWORD)
    const serialized = JSON.stringify(envelope)
    expect(serialized).not.toContain('Monterrey')
    expect(serialized).not.toContain('Acme')
    expect(envelope.version).toBe(2)
    const imported = second.store.importEnvelope(envelope, TRANSFER_PASSWORD)
    expect(imported.imported).toBeGreaterThanOrEqual(1)
    expect(second.engine.listMemories().some((record) => record.text === 'I work at Acme')).toBe(true)
    expect(second.store.listTombstones()).toHaveLength(1)
    expect(
      second.engine.proposeCandidate({
        kind: 'personal_fact',
        key: 'residence',
        text: 'I live in Monterrey',
        scope: { type: 'global', id: null }
      }).reason
    ).toBe('forgotten')

    // Historical payload shape without the CS-TASTE-002 fields.
    const historicalPayload = {
      exportedAt: new Date().toISOString(),
      preferences: [preference()],
      history: [],
      conflicts: [],
      revocations: []
    }
    expect(TasteExportPayloadV1Schema.parse(historicalPayload).memories).toEqual([])
    expect(TasteExportPayloadV1Schema.parse(historicalPayload).tombstones).toEqual([])
  })
})
