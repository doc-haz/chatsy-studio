import { describe, expect, it } from 'vitest'

import {
  ModelContextProfileV1Schema,
  TASTE_CLINICAL_P2_ENABLED_DEFAULT,
  TASTE_FEATURE_FLAG_DEFAULTS,
  TASTE_GLOBAL_LANGUAGE_PREFERENCE,
  TASTE_KNOWLEDGE_AUTOAPPLY_DEFAULT,
  TASTE_OWNER_SPACE_INITIAL_LANGUAGE,
  TasteConflictV1Schema,
  TasteExportPayloadV1Schema,
  TasteHistoryEntryV1Schema,
  TastePortableEnvelopeV1Schema,
  TastePreferenceRecordV1Schema,
  TasteRevocationV1Schema,
  TasteScopeTypeSchema
} from '../taste'

const at = new Date().toISOString()

const globalScope = { type: 'global', id: null } as const

const preference = {
  preferenceId: 'preference-1',
  facet: 'language',
  scope: globalScope,
  value: 'es-MX',
  confidence: 1,
  provenance: 'owner_explicit',
  status: 'active',
  revision: 1,
  createdAt: at,
  updatedAt: at,
  dataClass: 'user_preference'
} as const

const historyEntry = {
  historyId: 'history-1',
  preferenceId: 'preference-1',
  revision: 1,
  action: 'create',
  actor: 'owner',
  at,
  contentHash: 'sha256:abc'
} as const

const conflict = {
  conflictId: 'conflict-1',
  preferenceIds: ['preference-1', 'preference-2'],
  state: 'open',
  createdAt: at
} as const

const revocation = {
  revocationId: 'revocation-1',
  preferenceId: 'preference-1',
  revokedAt: at,
  epoch: 1
} as const

const sealed = { v: 1, iv: 'aXY=', tag: 'dGFn', data: 'ZGF0YQ==' } as const

const envelope = {
  format: 'chatsy-taste-portable',
  version: 2,
  spaceId: 'space-1',
  keyEpoch: 1,
  objectId: 'obj-1',
  tskFingerprint: 'fingerprint-1',
  kdf: { algorithm: 'scrypt', version: 1, n: 32768, r: 8, p: 1, keylen: 32, salt: 'c2FsdA==' },
  keybox: sealed,
  sealed
} as const

const exportPayload = {
  exportedAt: at,
  preferences: [preference],
  history: [historyEntry],
  conflicts: [conflict],
  revocations: [revocation]
} as const

describe('TASTE contract defaults', () => {
  it('keeps every Taste flag disabled, including clinical and sync', () => {
    expect(Object.values(TASTE_FEATURE_FLAG_DEFAULTS).every((value) => value === false)).toBe(true)
    expect(TASTE_CLINICAL_P2_ENABLED_DEFAULT).toBe(false)
    expect(TASTE_KNOWLEDGE_AUTOAPPLY_DEFAULT).toBe(false)
  })

  it('does not impose a global language and seeds only the owner space with es-MX', () => {
    expect(TASTE_GLOBAL_LANGUAGE_PREFERENCE).toBeNull()
    expect(TASTE_OWNER_SPACE_INITIAL_LANGUAGE).toBe('es-MX')
  })
})

describe('TastePreferenceRecordV1Schema', () => {
  it('accepts a model-independent user preference', () => {
    expect(TastePreferenceRecordV1Schema.safeParse(preference).success).toBe(true)
  })

  it.each([
    ['providerId', { providerId: 'provider-1' }],
    ['modelId', { modelId: 'model-1' }],
    ['runtimeId', { runtimeId: 'runtime-1' }],
    ['endpoint', { endpoint: 'http://localhost:11434' }]
  ])('rejects a preference carrying %s', (_label, extra) => {
    expect(TastePreferenceRecordV1Schema.safeParse({ ...preference, ...extra }).success).toBe(false)
  })

  it('rejects invalid facets, confidence and data classes', () => {
    expect(TastePreferenceRecordV1Schema.safeParse({ ...preference, facet: 'Language' }).success).toBe(false)
    expect(TastePreferenceRecordV1Schema.safeParse({ ...preference, confidence: 1.5 }).success).toBe(false)
    expect(TastePreferenceRecordV1Schema.safeParse({ ...preference, dataClass: 'clinical_knowledge' }).success).toBe(
      false
    )
    expect(TasteScopeTypeSchema.safeParse('project').success).toBe(true)
  })
})

describe('Taste history, conflicts and revocation', () => {
  it('accepts sanitized history, conflict and revocation records', () => {
    expect(TasteHistoryEntryV1Schema.safeParse(historyEntry).success).toBe(true)
    expect(TasteConflictV1Schema.safeParse(conflict).success).toBe(true)
    expect(TasteRevocationV1Schema.safeParse(revocation).success).toBe(true)
  })

  it('rejects a history entry carrying prompt content', () => {
    expect(TasteHistoryEntryV1Schema.safeParse({ ...historyEntry, prompt: 'secret' }).success).toBe(false)
  })
})

describe('ModelContextProfileV1Schema', () => {
  it('accepts unknown capabilities only with a reason', () => {
    const configured = { value: 8192, state: 'configured', capturedAt: at } as const
    const unknown = { value: null, state: 'unknown', reason: 'not reported', capturedAt: at } as const
    expect(
      ModelContextProfileV1Schema.safeParse({
        contextWindow: configured,
        maxOutputTokens: unknown,
        supportsStreaming: unknown,
        supportsTools: unknown,
        supportsVision: unknown,
        supportsReasoning: unknown,
        supportsStructuredOutput: unknown,
        capabilityContractVersion: 1
      }).success
    ).toBe(true)
    expect(
      ModelContextProfileV1Schema.safeParse({
        contextWindow: configured,
        maxOutputTokens: { value: null, state: 'unknown', capturedAt: at },
        supportsStreaming: unknown,
        supportsTools: unknown,
        supportsVision: unknown,
        supportsReasoning: unknown,
        supportsStructuredOutput: unknown,
        capabilityContractVersion: 1
      }).success
    ).toBe(false)
  })
})

describe('TasteExportPayloadV1Schema', () => {
  it('accepts an allowlisted export payload', () => {
    expect(TasteExportPayloadV1Schema.safeParse(exportPayload).success).toBe(true)
  })

  it.each([
    ['url', { url: 'https://example.invalid' }],
    ['apiKey', { apiKey: 'synthetic' }],
    ['token', { token: 'synthetic' }],
    ['endpoint', { endpoint: 'http://localhost:11434' }]
  ])('rejects a forbidden key %s nested inside a preference value', (_label, forbidden) => {
    expect(
      TasteExportPayloadV1Schema.safeParse({
        ...exportPayload,
        preferences: [{ ...preference, value: forbidden }]
      }).success
    ).toBe(false)
  })

  it('rejects an unknown top-level export field', () => {
    expect(TasteExportPayloadV1Schema.safeParse({ ...exportPayload, endpoint: 'http://localhost:11434' }).success).toBe(
      false
    )
  })
})

describe('TastePortableEnvelopeV1Schema', () => {
  it('accepts an encrypted authenticated portable envelope', () => {
    expect(TastePortableEnvelopeV1Schema.safeParse(envelope).success).toBe(true)
  })

  it('rejects a plaintext payload envelope', () => {
    expect(
      TastePortableEnvelopeV1Schema.safeParse({
        format: 'chatsy-taste-portable',
        version: 1,
        spaceId: 'space-1',
        keyEpoch: 1,
        objectId: 'obj-1',
        payload: exportPayload
      }).success
    ).toBe(false)
  })
})
