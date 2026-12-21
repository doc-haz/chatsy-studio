import path from 'node:path'

import type {
  ModelContextProfileV1,
  TasteConflictV1,
  TasteHistoryEntryV1,
  TastePortableEnvelopeV1,
  TastePreferenceRecordV1
} from '@shared/data/types/taste'
import type { ProviderAttemptFactV1 } from '@shared/data/types/universalRegistry'

import { compileTasteContext, type TasteCompiledContext } from './context/tasteContextCompiler'
import { TasteLearningEngine, type TasteCorrectionInput } from './learning/tasteLearningEngine'
import { TasteRegistryRecorder } from './registry/tasteRegistryRecorder'
import {
  resolveTastePreferences,
  type TasteResolutionContext,
  type TasteResolutionResult
} from './resolution/tasteResolver'
import { TasteStore, TasteStoreError } from './store/tasteStore'
import { createTasteKeyProvider } from './vaultKeyProvider'
import type { VaultPort } from './vaultPort'

export interface TasteServiceFeatures {
  readonly learning: boolean
  readonly registry: boolean
}

export interface TasteServiceOptions {
  readonly rootDir: string
  readonly vaultPort: VaultPort
  readonly enabled: boolean
  readonly features?: TasteServiceFeatures
}

const DEFAULT_FEATURES: TasteServiceFeatures = { learning: true, registry: true }

export class TasteService {
  private store: TasteStore | null = null
  private learning: TasteLearningEngine | null = null
  private recorder: TasteRegistryRecorder | null = null

  constructor(private readonly options: TasteServiceOptions) {}

  public isEnabled(): boolean {
    return this.options.enabled
  }

  public open(): boolean {
    if (!this.options.enabled) throw new TasteStoreError('TASTE_DISABLED', 'TASTE is disabled by feature flag')
    this.assertVaultUnlocked()
    const tasteDir = path.join(this.options.rootDir, 'taste')
    const store = new TasteStore({
      filePath: path.join(tasteDir, 'taste.store.json'),
      keyProvider: createTasteKeyProvider(this.options.vaultPort)
    })
    store.open()
    this.store = store
    this.learning = new TasteLearningEngine(store)
    this.recorder = new TasteRegistryRecorder(path.join(tasteDir, 'registry.jsonl'))
    return true
  }

  public close(): void {
    this.invalidate()
  }

  public captureCorrection(input: TasteCorrectionInput): TastePreferenceRecordV1 {
    return this.requireLearning().captureCorrection(input)
  }

  public resolve(context: TasteResolutionContext): TasteResolutionResult {
    return resolveTastePreferences(this.requireStore(), context)
  }

  public compile(
    resolved: TasteResolutionResult,
    profile: ModelContextProfileV1,
    maxTokens?: number
  ): TasteCompiledContext {
    return compileTasteContext({ resolved, profile, maxTokens })
  }

  public recordAttempt(fact: ProviderAttemptFactV1): ProviderAttemptFactV1 {
    return this.requireRecorder().record(fact)
  }

  public exportEnvelope(transferPassword: string): TastePortableEnvelopeV1 {
    return this.requireStore().exportEnvelope(transferPassword)
  }

  public importEnvelope(
    envelope: TastePortableEnvelopeV1,
    transferPassword: string,
    mode: 'merge' | 'replace' = 'merge'
  ) {
    return this.requireStore().importEnvelope(envelope, transferPassword, mode)
  }

  public getStore(): TasteStore {
    return this.requireStore()
  }

  public listPreferences(includeRevoked = false): TastePreferenceRecordV1[] {
    return this.requireStore().listPreferences(includeRevoked)
  }

  public listCandidates(): TastePreferenceRecordV1[] {
    return this.requireStore()
      .listPreferences(true)
      .filter((record) => record.status === 'proposed')
  }

  public listHistory(limit = 100): TasteHistoryEntryV1[] {
    return this.requireStore().listHistory().slice(-limit)
  }

  public listConflicts(): TasteConflictV1[] {
    return this.requireStore().listConflicts()
  }

  public listReceipts(limit = 100): ProviderAttemptFactV1[] {
    return this.requireRecorder().list().slice(-limit)
  }

  public setPreference(input: TasteCorrectionInput): TastePreferenceRecordV1 {
    return this.requireLearning().captureCorrection(input)
  }

  public confirmCandidate(preferenceId: string): TastePreferenceRecordV1 {
    return this.requireLearning().confirmCandidate(preferenceId)
  }

  public revokePreference(preferenceId: string, reason?: string): TastePreferenceRecordV1 {
    return this.requireStore().revokePreference(preferenceId, reason)
  }

  public resolveConflict(conflictId: string, resolution: string): TasteConflictV1 {
    return this.requireStore().resolveConflict(conflictId, resolution)
  }

  public getStatus() {
    const store = this.requireStore()
    const preferences = store.listPreferences(true)
    return {
      enabled: true,
      unlocked: true,
      spaceId: store.getSpaceId(),
      revision: store.getRevision(),
      preferenceCount: preferences.filter((record) => record.status === 'active').length,
      candidateCount: preferences.filter((record) => record.status === 'proposed').length,
      conflictCount: store.listConflicts().filter((conflict) => conflict.state === 'open').length
    }
  }

  private features(): TasteServiceFeatures {
    return this.options.features ?? DEFAULT_FEATURES
  }

  private assertVaultUnlocked(): void {
    if (!this.options.vaultPort.isUnlocked()) {
      this.invalidate()
      throw new TasteStoreError('TASTE_LOCKED', 'Credential Vault is locked')
    }
  }

  private invalidate(): void {
    this.store?.close()
    this.store = null
    this.learning = null
    this.recorder = null
  }

  private requireStore(): TasteStore {
    this.assertVaultUnlocked()
    if (!this.store || !this.store.isOpen()) {
      this.open()
    }
    const store = this.store
    if (!store || !store.isUnlocked()) throw new TasteStoreError('TASTE_LOCKED', 'TASTE store is locked')
    return store
  }

  private requireLearning(): TasteLearningEngine {
    if (!this.features().learning) throw new TasteStoreError('TASTE_DISABLED', 'TASTE learning is disabled')
    this.requireStore()
    if (!this.learning) throw new TasteStoreError('TASTE_LOCKED', 'TASTE learning is unavailable')
    return this.learning
  }

  private requireRecorder(): TasteRegistryRecorder {
    if (!this.features().registry) throw new TasteStoreError('TASTE_DISABLED', 'TASTE registry is disabled')
    this.requireStore()
    if (!this.recorder) throw new TasteStoreError('TASTE_LOCKED', 'TASTE registry is unavailable')
    return this.recorder
  }
}
