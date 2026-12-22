import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import type { TastePreferenceRecordV1 } from '@shared/data/types/taste'

import { resolveTastePreferences } from '../resolution/tasteResolver'
import { TasteStore } from '../store/tasteStore'

const KEY = Buffer.alloc(32, 9)

function preference(overrides: Partial<TastePreferenceRecordV1>): TastePreferenceRecordV1 {
  const now = new Date().toISOString()
  return {
    preferenceId: 'preference',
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

function createStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-resolver-'))
  const store = new TasteStore({ filePath: path.join(dir, 'store.json'), keyProvider: () => KEY })
  store.open()
  return store
}

describe('resolveTastePreferences', () => {
  it('applies the most specific scope', () => {
    const store = createStore()
    store.savePreference(preference({ preferenceId: 'global', facet: 'language', value: 'es-MX' }))
    store.savePreference(
      preference({ preferenceId: 'project', facet: 'language', scope: { type: 'project', id: 'p1' }, value: 'en-US' })
    )
    store.savePreference(
      preference({ preferenceId: 'task', facet: 'verbosity', scope: { type: 'task', id: 't1' }, value: 'low' })
    )
    const result = resolveTastePreferences(store, { projectId: 'p1', taskId: 't1' })
    expect(result.facets.language).toBe('en-US')
    expect(result.facets.verbosity).toBe('low')
    expect(result.contentHash).toHaveLength(64)
  })

  it('reports a conflict instead of guessing between equal-specificity values', () => {
    const store = createStore()
    store.savePreference(preference({ preferenceId: 'a', facet: 'language', value: 'es-MX' }))
    store.savePreference(preference({ preferenceId: 'b', facet: 'language', value: 'en-US' }))
    const result = resolveTastePreferences(store, {})
    expect(result.facets.language).toBeUndefined()
    expect(result.conflicts).toHaveLength(1)
  })

  it('ignores revoked preferences and unrelated scopes', () => {
    const store = createStore()
    store.savePreference(preference({ preferenceId: 'revoked', facet: 'language', value: 'es-MX' }))
    store.revokePreference('revoked')
    store.savePreference(
      preference({
        preferenceId: 'other',
        facet: 'formatting',
        scope: { type: 'project', id: 'p2' },
        value: 'markdown'
      })
    )
    const result = resolveTastePreferences(store, { projectId: 'p1' })
    expect(result.facets).toEqual({})
    expect(result.conflicts).toHaveLength(0)
  })
})
