import { describe, expect, it, expectTypeOf } from 'vitest'

import {
  LOCAL_AI_AUTH_MODES,
  LOCAL_AI_CAPABILITY_EVIDENCE_MIGRATION_INDEX,
  LOCAL_AI_CAPABILITY_STATES,
  LOCAL_AI_CONTRACT_VERSION,
  LOCAL_AI_CONTRACT_VERSION_TAG,
  LOCAL_AI_FEATURE_FLAG_DEFAULTS,
  LOCAL_AI_IPC_NAMESPACE,
  LOCAL_AI_TRANSPORT_CLASSES,
  LocalAiAuthContractSchema,
  LocalAiCapabilityEvidenceSchema,
  LocalAiCapabilityStateSchema,
  LocalAiEndpointOriginSchema,
  LocalAiErrorSchema,
  TransportTimeoutsSchema,
  type LocalAiAuthConfigMapping,
  type TransportTimeouts
} from '../localAiContract'
import type { AuthConfig } from '../provider'

describe('LOCAL AI contract metadata', () => {
  it('exposes the frozen version, namespace and reserved migration index', () => {
    expect(LOCAL_AI_CONTRACT_VERSION).toBe(1)
    expect(LOCAL_AI_CONTRACT_VERSION_TAG).toBe('local-ai-contract/v1')
    expect(LOCAL_AI_IPC_NAMESPACE).toBe('local_ai')
    expect(LOCAL_AI_CAPABILITY_EVIDENCE_MIGRATION_INDEX).toBe(63)
  })

  it('starts every LOCAL AI feature flag disabled', () => {
    expect(Object.values(LOCAL_AI_FEATURE_FLAG_DEFAULTS).every((value) => value === false)).toBe(true)
    expect(LOCAL_AI_FEATURE_FLAG_DEFAULTS['feature.local_ai.enabled']).toBe(false)
  })

  it('declares the required capability states and transport classes', () => {
    expect([...LOCAL_AI_CAPABILITY_STATES]).toEqual(['VERIFIED', 'DECLARED', 'UNSUPPORTED', 'UNKNOWN', 'NOT_TESTED'])
    expect([...LOCAL_AI_TRANSPORT_CLASSES]).toEqual(['same_device', 'lan', 'remote', 'unknown'])
    expect([...LOCAL_AI_AUTH_MODES]).toEqual(['none', 'bearer', 'custom_header'])
  })
})

describe('TransportTimeoutsSchema', () => {
  const timeouts = {
    connectMs: 10_000,
    firstByteMs: 30_000,
    idleMs: 60_000,
    totalMs: 180_000,
    discoveryMs: 15_000
  }

  it('accepts positive integer timeouts', () => {
    expect(TransportTimeoutsSchema.safeParse(timeouts).success).toBe(true)
  })

  it.each([0, -1, 1.5])('rejects invalid timeout value %s', (value) => {
    expect(TransportTimeoutsSchema.safeParse({ ...timeouts, connectMs: value }).success).toBe(false)
  })

  it('rejects unknown timeout fields', () => {
    expect(TransportTimeoutsSchema.safeParse({ ...timeouts, legacyTimeout: 120_000 }).success).toBe(false)
  })

  it('exposes the expected TypeScript shape', () => {
    expectTypeOf<TransportTimeouts>().toMatchTypeOf<{
      connectMs: number
      firstByteMs: number
      idleMs: number
      totalMs: number
      discoveryMs: number
    }>()
  })
})

describe('LocalAiAuthContractSchema', () => {
  it('accepts explicit none, bearer and custom header modes', () => {
    expect(LocalAiAuthContractSchema.safeParse({ mode: 'none' }).success).toBe(true)
    expect(LocalAiAuthContractSchema.safeParse({ mode: 'bearer' }).success).toBe(true)
    expect(
      LocalAiAuthContractSchema.safeParse({ mode: 'custom_header', headerName: 'x-local-key', prefix: '' }).success
    ).toBe(true)
  })

  it('rejects contradictory modes', () => {
    expect(LocalAiAuthContractSchema.safeParse({ mode: 'none', headerName: 'x-key' }).success).toBe(false)
    expect(LocalAiAuthContractSchema.safeParse({ mode: 'bearer', headerName: 'x-key' }).success).toBe(false)
    expect(LocalAiAuthContractSchema.safeParse({ mode: 'custom_header', headerName: 'x-key' }).success).toBe(false)
  })

  it('maps to the existing AuthConfig union without duplicating it', () => {
    expectTypeOf<LocalAiAuthConfigMapping['none']>().toMatchTypeOf<AuthConfig>()
    expectTypeOf<LocalAiAuthConfigMapping['bearer']>().toMatchTypeOf<AuthConfig>()
    expectTypeOf<LocalAiAuthConfigMapping['custom_header']>().toMatchTypeOf<AuthConfig>()
  })
})

describe('LocalAiCapabilityEvidenceSchema', () => {
  const baseEvidence = {
    evidenceId: 'evidence-1',
    providerId: 'provider-1',
    modelId: 'model-1',
    capability: 'streaming',
    source: 'probe',
    probeId: 'probe-streaming',
    testedAt: new Date().toISOString(),
    endpointFingerprint: 'sha256:abc'
  } as const

  it('accepts verified evidence with a probe', () => {
    expect(LocalAiCapabilityEvidenceSchema.safeParse({ ...baseEvidence, state: 'VERIFIED' }).success).toBe(true)
  })

  it('rejects verified evidence without a probe id or timestamp', () => {
    expect(
      LocalAiCapabilityEvidenceSchema.safeParse({ ...baseEvidence, state: 'VERIFIED', probeId: undefined }).success
    ).toBe(false)
    expect(
      LocalAiCapabilityEvidenceSchema.safeParse({ ...baseEvidence, state: 'VERIFIED', testedAt: undefined }).success
    ).toBe(false)
  })

  it('requires a reason for unknown evidence', () => {
    expect(
      LocalAiCapabilityEvidenceSchema.safeParse({
        ...baseEvidence,
        state: 'UNKNOWN',
        source: 'legacy_unverified',
        note: 'no metadata'
      }).success
    ).toBe(true)
    expect(
      LocalAiCapabilityEvidenceSchema.safeParse({ ...baseEvidence, state: 'UNKNOWN', source: 'legacy_unverified' })
        .success
    ).toBe(false)
  })

  it('rejects a URL-shaped endpoint fingerprint', () => {
    expect(
      LocalAiCapabilityEvidenceSchema.safeParse({
        ...baseEvidence,
        state: 'DECLARED',
        endpointFingerprint: 'http://localhost:11434/v1'
      }).success
    ).toBe(false)
  })

  it('accepts every declared state', () => {
    for (const state of LOCAL_AI_CAPABILITY_STATES) {
      expect(LocalAiCapabilityStateSchema.safeParse(state).success).toBe(true)
    }
  })
})

describe('LocalAiErrorSchema and origin validation', () => {
  it('accepts a sanitized typed error', () => {
    expect(
      LocalAiErrorSchema.safeParse({ code: 'TIMEOUT_FIRST_BYTE', phase: 'connect', retriable: true }).success
    ).toBe(true)
    expect(LocalAiErrorSchema.safeParse({ code: 'NOT_A_CODE', phase: 'connect' }).success).toBe(false)
  })

  it('rejects origins with credentials, path, query or fragment', () => {
    expect(LocalAiEndpointOriginSchema.safeParse('http://localhost:11434').success).toBe(true)
    expect(LocalAiEndpointOriginSchema.safeParse('http://user:pass@localhost:11434').success).toBe(false)
    expect(LocalAiEndpointOriginSchema.safeParse('http://localhost:11434/v1').success).toBe(false)
    expect(LocalAiEndpointOriginSchema.safeParse('http://localhost:11434?x=1').success).toBe(false)
  })
})
