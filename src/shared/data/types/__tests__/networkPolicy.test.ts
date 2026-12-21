import { describe, expect, it } from 'vitest'

import {
  NetworkGrantSchema,
  NetworkPolicyDecisionSchema,
  NetworkPolicyEvaluationSchema,
  NetworkTransportClassSchema
} from '../networkPolicy'

describe('NetworkTransportClassSchema', () => {
  it.each(['same_device', 'lan', 'remote', 'unknown'])('accepts %s', (value) => {
    expect(NetworkTransportClassSchema.safeParse(value).success).toBe(true)
  })

  it('rejects an undeclared class', () => {
    expect(NetworkTransportClassSchema.safeParse('localhost').success).toBe(false)
  })
})

describe('NetworkGrantSchema', () => {
  const baseGrant = {
    grantId: 'grant-1',
    providerId: 'provider-1',
    origin: 'https://192.168.1.10:8080',
    transportClass: 'lan',
    grantedAt: new Date().toISOString(),
    source: 'user_explicit'
  } as const

  it('accepts a sanitized origin without secrets or paths', () => {
    expect(NetworkGrantSchema.safeParse(baseGrant).success).toBe(true)
  })

  it.each([
    ['http://user:pass@localhost:8080', 'userinfo'],
    ['https://localhost:8080/v1/models', 'path'],
    ['https://localhost:8080?token=abc', 'query'],
    ['https://localhost:8080#fragment', 'fragment'],
    ['ftp://localhost:8080', 'scheme'],
    ['not-a-url', 'invalid']
  ])('rejects origin %s (%s)', (origin) => {
    expect(NetworkGrantSchema.safeParse({ ...baseGrant, origin }).success).toBe(false)
  })

  it('accepts a nullable expiry and rejects an unknown source', () => {
    expect(NetworkGrantSchema.safeParse({ ...baseGrant, expiresAt: null }).success).toBe(true)
    expect(NetworkGrantSchema.safeParse({ ...baseGrant, source: 'automatic' }).success).toBe(false)
  })
})

describe('NetworkPolicyDecisionSchema', () => {
  it('accepts the explicit consent decision', () => {
    expect(NetworkPolicyDecisionSchema.safeParse('requires_user_consent').success).toBe(true)
    expect(NetworkPolicyDecisionSchema.safeParse('allowed_automatically').success).toBe(false)
  })

  it('accepts a typed evaluation', () => {
    expect(
      NetworkPolicyEvaluationSchema.safeParse({
        decision: 'blocked_metadata',
        transportClass: 'unknown',
        reason: 'link-local metadata range'
      }).success
    ).toBe(true)
  })
})
