import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { TasteLearningEngine } from '../learning/tasteLearningEngine'
import { TasteStore, TasteStoreError } from '../store/tasteStore'

const KEY = Buffer.alloc(32, 11)

function createEngine() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-learning-'))
  const store = new TasteStore({ filePath: path.join(dir, 'store.json'), keyProvider: () => KEY })
  store.open()
  return { store, engine: new TasteLearningEngine(store) }
}

describe('TasteLearningEngine', () => {
  it('creates a proposed candidate from a correction and activates it on confirmation', () => {
    const { engine } = createEngine()
    const candidate = engine.captureCorrection({
      facet: 'response_style',
      scope: { type: 'global', id: null },
      value: 'concise',
      source: 'owner_correction'
    })
    expect(candidate.status).toBe('proposed')
    const confirmed = engine.confirmCandidate(candidate.preferenceId)
    expect(confirmed.status).toBe('active')
  })

  it('records explicit owner preferences as active and deduplicates them', () => {
    const { engine } = createEngine()
    const first = engine.captureCorrection({
      facet: 'language',
      scope: { type: 'global', id: null },
      value: 'es-MX',
      source: 'owner_explicit'
    })
    const second = engine.captureCorrection({
      facet: 'language',
      scope: { type: 'global', id: null },
      value: 'es-MX',
      source: 'owner_explicit'
    })
    expect(first.status).toBe('active')
    expect(second.preferenceId).toBe(first.preferenceId)
  })

  it('rejects model/provider keys in preference values', () => {
    const { engine } = createEngine()
    expect(() =>
      engine.captureCorrection({
        facet: 'formatting',
        scope: { type: 'global', id: null },
        value: { providerId: 'chatsy-home' },
        source: 'owner_explicit'
      })
    ).toThrow(TasteStoreError)
  })

  it('requires an id for scoped preferences and none for global', () => {
    const { engine } = createEngine()
    expect(() =>
      engine.captureCorrection({
        facet: 'formatting',
        scope: { type: 'project', id: null },
        value: 'markdown',
        source: 'owner_explicit'
      })
    ).toThrow(TasteStoreError)
    expect(() =>
      engine.captureCorrection({
        facet: 'formatting',
        scope: { type: 'global', id: 'unexpected' },
        value: 'markdown',
        source: 'owner_explicit'
      })
    ).toThrow(TasteStoreError)
  })
})
