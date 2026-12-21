import { describe, expect, it, vi } from 'vitest'

import type { ProviderAttemptObserver } from '@main/ai/provider/attemptObserver'
import { ProviderAttemptFactV1Schema } from '@shared/data/types/universalRegistry'

import { buildLocalAiAttemptFact, emitLocalAiAttemptFact } from '../attemptFacts'

describe('LOCAL AI sanitized attempt facts', () => {
  it('builds a frozen-contract ProviderAttemptFactV1 without secrets, content or inferred publisher', () => {
    const fact = buildLocalAiAttemptFact({
      providerInstanceAlias: 'local-provider-1',
      engineHint: 'ollama',
      origin: 'http://127.0.0.1:11434/v1?api_key=SYNTH-NOT-A-REAL-SECRET',
      transportClass: 'same_device',
      operation: 'chat',
      outcome: 'success',
      modelId: 'qwen3:8b',
      startedAt: '2026-12-21T10:00:00.000Z',
      endedAt: '2026-12-21T10:00:01.000Z'
    })
    expect(ProviderAttemptFactV1Schema.safeParse(fact).success).toBe(true)
    expect(fact.contentCaptured).toBe(false)
    expect(fact.accessService.endpointOrigin).toMatchObject({
      value: 'http://127.0.0.1:11434',
      state: 'configured'
    })
    expect(fact.publisher.publisherId.state).toBe('unknown')
    expect(fact.publisher.publisherId.reason).toBeTruthy()
    expect(fact.publisher.publisherName.value).toBeNull()
    expect(fact.inferenceEndpoint.reportedBackend).toMatchObject({ state: 'unknown', value: null })
    expect(fact.model.modelId).toMatchObject({ value: 'qwen3:8b', state: 'configured' })
    expect(JSON.stringify(fact)).not.toContain('SYNTH-NOT-A-REAL-SECRET')
    expect(JSON.stringify(fact)).not.toContain('?api_key')
  })

  it('records failures with sanitized error codes and emits through ProviderAttemptObserver', () => {
    const observer: ProviderAttemptObserver = { record: vi.fn() }
    const fact = buildLocalAiAttemptFact({
      providerInstanceAlias: 'local-provider-1',
      origin: 'https://remote.example.test/v1',
      transportClass: 'remote',
      operation: 'stream',
      outcome: 'failure',
      errorCode: 'TIMEOUT_IDLE',
      modelId: 'model-x',
      startedAt: '2026-12-21T10:00:00.000Z',
      endedAt: '2026-12-21T10:00:05.000Z'
    })
    emitLocalAiAttemptFact(fact, observer)
    expect(observer.record).toHaveBeenCalledWith(fact)
    expect(fact).toMatchObject({
      operation: 'stream',
      outcome: 'failure',
      errorCode: 'TIMEOUT_IDLE',
      contentCaptured: false
    })
  })
})
