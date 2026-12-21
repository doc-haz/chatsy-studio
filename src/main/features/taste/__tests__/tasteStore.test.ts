import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import type { TastePreferenceRecordV1 } from '@shared/data/types/taste'

import { TasteStore, TasteStoreError } from '../store/tasteStore'

const KEY = Buffer.alloc(32, 7)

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

function createStore(keyProvider: () => Buffer = () => KEY) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-'))
  const filePath = path.join(dir, 'taste.store.json')
  const store = new TasteStore({ filePath, keyProvider })
  store.open()
  return { store, filePath, dir }
}

function sameSpaceStore(sourceFile: string, dir: string): TasteStore {
  const filePath = path.join(dir, 'same-space.store.json')
  fs.copyFileSync(sourceFile, filePath)
  const store = new TasteStore({ filePath, keyProvider: () => KEY })
  store.open()
  return store
}

describe('TasteStore', () => {
  it('persists encrypted preferences with TSK wrapping and reloads them', () => {
    const { store, filePath } = createStore()
    store.savePreference(preference())
    const raw = fs.readFileSync(filePath, 'utf8')
    expect(raw).not.toContain('es-MX')
    expect(raw).not.toContain('language')
    expect(raw).toContain('"version":2')
    expect(raw).toContain('wrappedTsk')

    const reopened = new TasteStore({ filePath, keyProvider: () => KEY })
    reopened.open()
    expect(reopened.listPreferences()).toHaveLength(1)
    expect(reopened.listPreferences()[0].value).toBe('es-MX')
    expect(reopened.listHistory()).toHaveLength(1)
  })

  it('fails closed when the key is unavailable', () => {
    const { store, filePath } = createStore()
    store.savePreference(preference())
    const locked = new TasteStore({
      filePath,
      keyProvider: () => {
        throw new TasteStoreError('TASTE_LOCKED')
      }
    })
    expect(() => locked.open()).toThrow(TasteStoreError)
  })

  it('revokes preferences and keeps them out of the active list', () => {
    const { store } = createStore()
    store.savePreference(preference())
    store.revokePreference('preference-1', 'changed my mind')
    expect(store.listPreferences()).toHaveLength(0)
    expect(store.listPreferences(true)).toHaveLength(1)
    expect(store.listRevocations()).toHaveLength(1)
  })

  it('exports an authenticated envelope without plaintext and rejects tampering', () => {
    const { store, filePath, dir } = createStore()
    store.savePreference(preference())
    const envelope = store.exportEnvelope()
    expect(JSON.stringify(envelope)).not.toContain('es-MX')
    expect(JSON.stringify(envelope)).not.toContain('language')
    expect(envelope.version).toBe(2)

    const target = sameSpaceStore(filePath, dir)
    expect(() => target.importEnvelope({ ...envelope, sealed: { ...envelope.sealed, data: 'AAAA' } })).toThrow(
      TasteStoreError
    )
  })

  it('rejects an import from a different Taste Space', () => {
    const source = createStore().store
    source.savePreference(preference())
    const target = createStore().store
    expect(() => target.importEnvelope(source.exportEnvelope())).toThrow(TasteStoreError)
  })

  it('imports new preferences and detects conflicts within the same space', () => {
    const { store: source, filePath, dir } = createStore()
    source.savePreference(preference({ preferenceId: 'base' }))
    const baseCopy = path.join(dir, 'base.store.json')
    fs.copyFileSync(filePath, baseCopy)

    source.savePreference(preference({ preferenceId: 'shared', value: 'es-MX' }))
    const target = sameSpaceStore(baseCopy, dir)
    target.savePreference(preference({ preferenceId: 'shared', value: 'en-US' }))
    const conflict = target.importEnvelope(source.exportEnvelope())
    expect(conflict.conflicts).toBe(1)
    expect(target.listConflicts()).toHaveLength(1)

    const fresh = sameSpaceStore(baseCopy, dir)
    const imported = fresh.importEnvelope(source.exportEnvelope())
    expect(imported.imported).toBe(1)
    expect(fresh.getPreference('shared')?.value).toBe('es-MX')
  })

  it('never reactivates a revoked preference from an import', () => {
    const { store: source, filePath, dir } = createStore()
    source.savePreference(preference({ preferenceId: 'shared', value: 'es-MX' }))
    const target = sameSpaceStore(filePath, dir)
    target.revokePreference('shared', 'owner revoked')

    const result = target.importEnvelope(source.exportEnvelope())
    expect(result.ignored).toBeGreaterThanOrEqual(1)
    expect(target.getPreference('shared')?.status).toBe('revoked')
  })

  it('rejects a record whose AAD identity was tampered with', () => {
    const { store, filePath } = createStore()
    store.savePreference(preference())
    const file = JSON.parse(fs.readFileSync(filePath, 'utf8')) as { records: { id: string }[] }
    file.records[0].id = 'tampered-id'
    fs.writeFileSync(filePath, JSON.stringify(file), 'utf8')

    const reopened = new TasteStore({ filePath, keyProvider: () => KEY })
    expect(() => reopened.open()).toThrow(TasteStoreError)
  })

  it('recovers from the encrypted backup', () => {
    const { store, filePath } = createStore()
    store.savePreference(preference())
    store.savePreference(preference({ preferenceId: 'second', facet: 'formatting', value: 'markdown' }))
    fs.writeFileSync(filePath, 'corrupted', 'utf8')
    expect(store.recoverFromBackup()).toBe(true)
    expect(store.listPreferences()).toHaveLength(1)
  })
})
