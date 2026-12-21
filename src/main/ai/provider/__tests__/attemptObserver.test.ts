import { describe, expect, it } from 'vitest'

import type { ProviderAttemptFactV1 } from '@shared/data/types/universalRegistry'

import {
  ATTEMPT_OBSERVER_CONTRACT_VERSION,
  createNoopProviderAttemptObserver,
  isProviderAttemptFactV1,
  noopProviderAttemptObserver
} from '../attemptObserver'

const capturedAt = new Date().toISOString()

const validFact: ProviderAttemptFactV1 = {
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

describe('ProviderAttemptObserver contract', () => {
  it('exposes the contract version and a stable no-op observer', () => {
    expect(ATTEMPT_OBSERVER_CONTRACT_VERSION).toBe(1)
    expect(createNoopProviderAttemptObserver()).toBe(noopProviderAttemptObserver)
  })

  it('records a valid fact without side effects', () => {
    expect(() => noopProviderAttemptObserver.record(validFact)).not.toThrow()
  })

  it('validates facts with the shared schema', () => {
    expect(isProviderAttemptFactV1(validFact)).toBe(true)
    expect(isProviderAttemptFactV1({ ...validFact, content: 'secret' })).toBe(false)
    expect(
      isProviderAttemptFactV1({
        ...validFact,
        publisher: {
          publisherId: { value: null, state: 'unknown', capturedAt },
          publisherName: validFact.publisher.publisherName
        }
      })
    ).toBe(false)
  })
})
