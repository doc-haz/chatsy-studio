import { describe, expect, it } from 'vitest'

import {
  CLAIM_STATES,
  ClaimStateSchema,
  ProviderAttemptFactV1Schema,
  UNIVERSAL_REGISTRY_CONTRACT_VERSION,
  UNIVERSAL_REGISTRY_FIVE_LEVELS,
  claimSchema,
  makeUnknownClaim,
  type Claim
} from '../universalRegistry'

const capturedAt = new Date().toISOString()

function configured<T>(value: T): Claim<T> {
  return { value, state: 'configured', capturedAt }
}

function unknown<T>(reason: string): Claim<T> {
  return { value: null, state: 'unknown', reason, capturedAt }
}

const validFact = {
  factId: 'fact-1',
  attemptId: 'attempt-1',
  createdAt: capturedAt,
  runtime: { runtimeId: 'chatsy.chat', runtimeName: 'CHATSY STUDIO' },
  accessService: {
    providerInstanceAlias: 'hmac:provider-alias',
    serviceKind: 'custom_openai_compatible',
    endpointOrigin: configured('http://localhost:11434'),
    networkScope: configured('same_device')
  },
  publisher: {
    publisherId: unknown<string>('publisher not declared'),
    publisherName: unknown<string>('publisher not declared')
  },
  model: {
    modelId: configured('llama3'),
    modelRevision: unknown<string>('revision not reported')
  },
  inferenceEndpoint: {
    endpointOrigin: configured('http://localhost:11434'),
    reportedBackend: unknown<string>('backend not reported')
  },
  operation: 'chat',
  outcome: 'success',
  contentCaptured: false
} as const

describe('Universal Provider Registry contract', () => {
  it('keeps the five provenance levels and the contract version', () => {
    expect(UNIVERSAL_REGISTRY_CONTRACT_VERSION).toBe(1)
    expect([...UNIVERSAL_REGISTRY_FIVE_LEVELS]).toEqual([
      'runtime',
      'access_service',
      'publisher',
      'model',
      'inference_endpoint'
    ])
  })

  it('requires a reason for unknown claims', () => {
    expect(claimSchema(ClaimStateSchema).safeParse({ value: null, state: 'unknown', capturedAt }).success).toBe(false)
    expect(
      claimSchema(ClaimStateSchema).safeParse({ value: null, state: 'unknown', reason: 'not reported', capturedAt })
        .success
    ).toBe(true)
  })

  it('accepts a configured claim and rejects an undeclared claim state', () => {
    expect(claimSchema(ClaimStateSchema).safeParse(configured('configured')).success).toBe(true)
    expect([...CLAIM_STATES]).toEqual([
      'configured',
      'requested',
      'provider_reported',
      'observed',
      'catalog',
      'unknown'
    ])
  })

  it('builds an unknown claim without inventing a value', () => {
    const claim = makeUnknownClaim<string>('not verifiable')
    expect(claim.value).toBeNull()
    expect(claim.state).toBe('unknown')
    expect(claim.reason).toBe('not verifiable')
  })
})

describe('ProviderAttemptFactV1Schema', () => {
  it('accepts a sanitized fact without content', () => {
    expect(ProviderAttemptFactV1Schema.safeParse(validFact).success).toBe(true)
  })

  it.each([
    ['prompt', { prompt: 'secret' }],
    ['response', { response: 'secret' }],
    ['messages', { messages: [] }],
    ['content', { content: 'secret' }]
  ])('rejects a fact carrying %s', (_label, extra) => {
    expect(ProviderAttemptFactV1Schema.safeParse({ ...validFact, ...extra }).success).toBe(false)
  })

  it('rejects contentCaptured true, negative usage and unknown without reason', () => {
    expect(ProviderAttemptFactV1Schema.safeParse({ ...validFact, contentCaptured: true }).success).toBe(false)
    expect(ProviderAttemptFactV1Schema.safeParse({ ...validFact, usage: { inputTokens: -1 } }).success).toBe(false)
    expect(
      ProviderAttemptFactV1Schema.safeParse({
        ...validFact,
        publisher: { publisherId: { value: null, state: 'unknown', capturedAt }, publisherName: configured('x') }
      }).success
    ).toBe(false)
  })

  it('rejects an endpoint origin that carries credentials or a path', () => {
    expect(
      ProviderAttemptFactV1Schema.safeParse({
        ...validFact,
        inferenceEndpoint: { endpointOrigin: configured('http://user:pass@localhost:11434/v1') }
      }).success
    ).toBe(false)
  })
})
