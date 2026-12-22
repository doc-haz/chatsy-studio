import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import type { ProviderAttemptFactV1 } from '@shared/data/types/universalRegistry'

import { TasteRegistryRecorder } from '../registry/tasteRegistryRecorder'
import { TasteStoreError } from '../store/tasteStore'

const capturedAt = new Date().toISOString()

function fact(): ProviderAttemptFactV1 {
  return {
    factId: 'fact-1',
    attemptId: 'attempt-1',
    createdAt: capturedAt,
    runtime: { runtimeId: 'chatsy.chat', runtimeName: 'CHATSY STUDIO' },
    accessService: {
      providerInstanceAlias: 'hmac:provider-alias',
      serviceKind: 'custom_openai_compatible',
      endpointOrigin: { value: 'http://localhost:11434', state: 'configured', capturedAt },
      networkScope: { value: 'same_device', state: 'configured', capturedAt }
    },
    publisher: {
      publisherId: { value: null, state: 'unknown', reason: 'not declared', capturedAt },
      publisherName: { value: null, state: 'unknown', reason: 'not declared', capturedAt }
    },
    model: {
      modelId: { value: 'llama3', state: 'configured', capturedAt },
      modelRevision: { value: null, state: 'unknown', reason: 'not reported', capturedAt }
    },
    inferenceEndpoint: {
      endpointOrigin: { value: 'http://localhost:11434', state: 'configured', capturedAt }
    },
    operation: 'chat',
    outcome: 'success',
    contentCaptured: false
  }
}

function createRecorder() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-registry-'))
  return new TasteRegistryRecorder(path.join(dir, 'registry.jsonl'))
}

describe('TasteRegistryRecorder', () => {
  it('appends immutable facts and reads them back', () => {
    const recorder = createRecorder()
    recorder.record(fact())
    recorder.record({ ...fact(), factId: 'fact-2' })
    expect(recorder.list()).toHaveLength(2)
    expect(recorder.get('fact-1')?.model.modelId.value).toBe('llama3')
  })

  it('rejects facts carrying content', () => {
    const recorder = createRecorder()
    expect(() => recorder.record({ ...fact(), content: 'secret' } as unknown as ProviderAttemptFactV1)).toThrow(
      TasteStoreError
    )
  })
})
