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

describe('TasteStore', () => {
  it('persists encrypted preferences and reloads them with the same key', () => {
    const { store, filePath } = createStore()
    store.savePreference(preference())
    const raw = fs.readFileSync(filePath, 'utf8')
    expect(raw).not.toContain('es-MX')
    expect(raw).not.toContain('language')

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

  it('exports an allowlisted envelope and imports it with conflict detection', () => {
    const source = createStore().store
    source.savePreference(preference({ preferenceId: 'shared', value: 'es-MX' }))
    const target = createStore().store
    target.savePreference(preference({ preferenceId: 'shared', value: 'en-US' }))
    const result = target.importEnvelope(source.exportEnvelope())
    expect(result.conflicts).toBe(1)
    expect(target.listConflicts()).toHaveLength(1)

    const fresh = createStore().store
    const imported = fresh.importEnvelope(source.exportEnvelope())
    expect(imported.imported).toBe(1)
    expect(fresh.getPreference('shared')?.value).toBe('es-MX')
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
