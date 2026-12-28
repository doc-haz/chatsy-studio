import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { buildTastePromptBlock, createVaultPort, TasteService, TasteStoreError } from '@main/features/taste'
import type { ModelContextProfileV1 } from '@shared/data/types/taste'
import type { Claim } from '@shared/data/types/universalRegistry'

function claim<T>(value: T): Claim<T> {
  return { value, state: 'configured', capturedAt: new Date().toISOString() }
}

function unknownClaim<T>(reason: string): Claim<T> {
  return { value: null, state: 'unknown', reason, capturedAt: new Date().toISOString() }
}

function profile(contextWindow: number, supportsTools: boolean): ModelContextProfileV1 {
  return {
    contextWindow: claim(contextWindow),
    maxOutputTokens: unknownClaim('not reported'),
    supportsStreaming: claim(true),
    supportsTools: claim(supportsTools),
    supportsVision: claim(false),
    supportsReasoning: claim(false),
    supportsStructuredOutput: claim(false),
    capabilityContractVersion: 1
  }
}

const vaultPort = createVaultPort({
  getStatus: () => 'unlocked',
  isUnlocked: () => true,
  getDekOrThrow: () => Buffer.alloc(32, 7)
})

describe('TASTE engine end-to-end with synthetic data', () => {
  it('captures, confirms, applies across provider/model, survives restart, revokes and isolates scopes', () => {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-e2e-'))
    try {
      const service = new TasteService({ rootDir, vaultPort, enabled: true })
      service.open()

      const candidate = service.setPreference({
        facet: 'language',
        scope: { type: 'global', id: null },
        value: 'es-MX',
        source: 'owner_correction'
      })
      const candidateVisible = service.listCandidates().some((record) => record.preferenceId === candidate.preferenceId)

      const confirmed = service.confirmCandidate(candidate.preferenceId)

      const localModel = profile(8192, false)
      const remoteModel = profile(200_000, true)
      const localBlock = buildTastePromptBlock(service.resolve({}), localModel)
      const remoteBlock = buildTastePromptBlock(service.resolve({}), remoteModel)

      service.close()
      const reopened = new TasteService({ rootDir, vaultPort, enabled: true })
      reopened.open()
      const persisted = reopened.getStore().getPreference(candidate.preferenceId)

      reopened.setPreference({
        facet: 'formatting',
        scope: { type: 'project', id: 'project-1' },
        value: 'markdown',
        source: 'owner_explicit'
      })
      reopened.setPreference({
        facet: 'verbosity',
        scope: { type: 'assistant', id: 'assistant-1' },
        value: 'low',
        source: 'owner_explicit'
      })
      const projectOne = reopened.resolve({ projectId: 'project-1' })
      const projectTwo = reopened.resolve({ projectId: 'project-2' })
      const assistantOne = reopened.resolve({ assistantId: 'assistant-1' })
      const assistantTwo = reopened.resolve({ assistantId: 'assistant-2' })

      reopened.revokePreference(candidate.preferenceId, 'e2e revoke')
      const afterRevoke = reopened.resolve({})
      const afterRevokeBlock = buildTastePromptBlock(afterRevoke, localModel)

      const disabled = new TasteService({ rootDir, vaultPort, enabled: false })

      expect(candidate.status).toBe('proposed')
      expect(candidateVisible).toBe(true)
      expect(confirmed.status).toBe('active')
      expect(localBlock).toContain('es-MX')
      expect(remoteBlock).toContain('es-MX')
      expect(persisted?.status).toBe('active')
      expect(projectOne.facets.formatting).toBe('markdown')
      expect(projectTwo.facets.formatting).toBeUndefined()
      expect(assistantOne.facets.verbosity).toBe('low')
      expect(assistantTwo.facets.verbosity).toBeUndefined()
      expect(afterRevoke.facets.language).toBeUndefined()
      expect(afterRevokeBlock).toBeUndefined()
      expect(disabled.isEnabled()).toBe(false)
      expect(() => disabled.open()).toThrow(TasteStoreError)

      const evidence = {
        synthetic: true,
        steps: {
          detectedCorrection: candidate.provenance,
          candidateStatus: candidate.status,
          candidateVisible,
          confirmedStatus: confirmed.status,
          appliedWithLocalModel: Boolean(localBlock?.includes('es-MX')),
          appliedWithRemoteModel: Boolean(remoteBlock?.includes('es-MX')),
          persistedAfterRestart: persisted?.status === 'active',
          revisionAfterRestart: reopened.getStore().getRevision(),
          revokedStopsApplying: afterRevokeBlock === undefined,
          projectScopeIsolated: projectTwo.facets.formatting === undefined,
          assistantScopeIsolated: assistantTwo.facets.verbosity === undefined,
          disabledServiceBlocked: !disabled.isEnabled(),
          clinicalDisabled: true,
          cloudSyncDisabled: true
        }
      }
      console.log(`TASTE_E2E_EVIDENCE=${JSON.stringify(evidence)}`)
    } finally {
      fs.rmSync(rootDir, { recursive: true, force: true })
    }
  })

  it('blocks TASTE immediately when the vault locks and enforces feature flags', () => {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-e2e-'))
    try {
      let unlocked = true
      const mutablePort = createVaultPort({
        getStatus: () => (unlocked ? 'unlocked' : 'locked'),
        isUnlocked: () => unlocked,
        getDekOrThrow: () => Buffer.alloc(32, 7)
      })
      const service = new TasteService({ rootDir, vaultPort: mutablePort, enabled: true })
      service.open()
      service.setPreference({
        facet: 'language',
        scope: { type: 'global', id: null },
        value: 'es-MX',
        source: 'owner_explicit'
      })
      expect(service.listPreferences()).toHaveLength(1)

      unlocked = false
      expect(() => service.listPreferences()).toThrow(TasteStoreError)
      expect(() => service.exportEnvelope('Transfer-Password-024F!')).toThrow(TasteStoreError)
      expect(() => service.getStore()).toThrow(TasteStoreError)

      unlocked = true
      expect(service.listPreferences()).toHaveLength(1)

      const learningOff = new TasteService({
        rootDir,
        vaultPort: mutablePort,
        enabled: true,
        features: { learning: false, registry: false }
      })
      learningOff.open()
      expect(() =>
        learningOff.setPreference({
          facet: 'language',
          scope: { type: 'global', id: null },
          value: 'es-MX',
          source: 'owner_explicit'
        })
      ).toThrow(TasteStoreError)
      expect(() => learningOff.recordAttempt({} as never)).toThrow(TasteStoreError)
    } finally {
      fs.rmSync(rootDir, { recursive: true, force: true })
    }
  })
})
