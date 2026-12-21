import { setupTestDatabase } from '@test-helpers/db'
import { describe, expect, it } from 'vitest'

import {
  computeEndpointFingerprint,
  listCapabilityEvidence,
  recordCapabilityEvidence,
  recordDescriptorEvidence,
  supersedeModelEvidence
} from '../capabilityEvidence'

describe('LOCAL AI capability evidence (migration 0063)', () => {
  const dbh = setupTestDatabase()

  it('creates the additive local_ai_capability_evidence table', () => {
    const table = dbh.sqlite
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'local_ai_capability_evidence'`)
      .get()
    expect(table).toEqual({ name: 'local_ai_capability_evidence' })
    const indexes = dbh.sqlite
      .prepare(
        `SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'local_ai_capability_evidence' ORDER BY name`
      )
      .all()
      .map((row) => (row as { name: string }).name)
    expect(indexes).toEqual(
      expect.arrayContaining(['local_ai_cap_evidence_provider_model_idx', 'local_ai_cap_evidence_capability_idx'])
    )
  })

  it('builds sanitized endpoint fingerprints without URLs', () => {
    const fingerprint = computeEndpointFingerprint('http://127.0.0.1:11434', 'ollama-chat')
    expect(fingerprint).toMatch(/^sha256:[a-f0-9]{64}$/)
    expect(fingerprint).not.toContain('://')
    expect(computeEndpointFingerprint('http://127.0.0.1:11434/', 'ollama-chat')).toBe(fingerprint)
    expect(computeEndpointFingerprint('http://127.0.0.1:11435', 'ollama-chat')).not.toBe(fingerprint)
    expect(computeEndpointFingerprint('http://127.0.0.1:11434', 'openai-chat-completions')).not.toBe(fingerprint)
  })

  it('records append-only evidence and supersedes previous active rows', () => {
    const first = recordCapabilityEvidence(dbh.db, {
      providerId: 'p1',
      modelId: 'model-A',
      capability: 'tool_calling',
      state: 'DECLARED',
      source: 'provider_metadata',
      endpointFingerprint: 'sha256:aaaa'
    })
    const second = recordCapabilityEvidence(dbh.db, {
      providerId: 'p1',
      modelId: 'model-A',
      capability: 'tool_calling',
      state: 'VERIFIED',
      source: 'probe',
      probeId: 'probe-tools',
      probeVersion: '1',
      testedAt: new Date().toISOString(),
      endpointFingerprint: 'sha256:aaaa'
    })

    expect(listCapabilityEvidence(dbh.db, { providerId: 'p1' })).toEqual([second])
    const history = listCapabilityEvidence(dbh.db, { providerId: 'p1', includeSuperseded: true })
    expect(history).toHaveLength(2)
    expect(history[0].evidenceId).toBe(first.evidenceId)
    expect(history[1].evidenceId).toBe(second.evidenceId)
    expect(history.map((entry) => entry.state)).toEqual(['DECLARED', 'VERIFIED'])
  })

  it('rejects invalid VERIFIED and UNKNOWN evidence per frozen contract', () => {
    expect(() =>
      recordCapabilityEvidence(dbh.db, {
        providerId: 'p1',
        modelId: 'm1',
        capability: 'vision',
        state: 'VERIFIED',
        source: 'probe',
        endpointFingerprint: 'sha256:bbbb'
      })
    ).toThrow()
    expect(() =>
      recordCapabilityEvidence(dbh.db, {
        providerId: 'p1',
        modelId: 'm1',
        capability: 'vision',
        state: 'UNKNOWN',
        source: 'legacy_unverified',
        endpointFingerprint: 'sha256:bbbb'
      })
    ).toThrow()
    expect(() =>
      recordCapabilityEvidence(dbh.db, {
        providerId: 'p1',
        modelId: 'm1',
        capability: 'vision',
        state: 'UNKNOWN',
        source: 'legacy_unverified',
        note: 'El servidor no publicó metadatos de visión',
        endpointFingerprint: 'sha256:bbbb'
      })
    ).not.toThrow()
  })

  it('records declared descriptor evidence and supersedes model evidence explicitly', () => {
    const recorded = recordDescriptorEvidence(dbh.db, {
      providerId: 'p2',
      modelId: 'llama3:8b',
      endpointFingerprint: 'sha256:cccc',
      descriptor: {
        wireModelId: 'llama3:8b',
        capabilities: [
          { capability: 'tool_calling', state: 'DECLARED', source: 'provider_metadata' },
          { capability: 'context_window', state: 'DECLARED', value: { tokens: 8192 }, source: 'provider_metadata' }
        ]
      }
    })
    expect(recorded).toHaveLength(2)
    expect(listCapabilityEvidence(dbh.db, { providerId: 'p2', modelId: 'llama3:8b' })).toHaveLength(2)
    supersedeModelEvidence(dbh.db, 'p2', 'llama3:8b')
    expect(listCapabilityEvidence(dbh.db, { providerId: 'p2', modelId: 'llama3:8b' })).toHaveLength(0)
    expect(
      listCapabilityEvidence(dbh.db, { providerId: 'p2', modelId: 'llama3:8b', includeSuperseded: true })
    ).toHaveLength(2)
  })
})
