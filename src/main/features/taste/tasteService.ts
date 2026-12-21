import path from 'node:path'

import type { ModelContextProfileV1, TasteExportEnvelopeV1, TastePreferenceRecordV1 } from '@shared/data/types/taste'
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

export interface TasteServiceOptions {
  readonly rootDir: string
  readonly vaultPort: VaultPort
  readonly enabled: boolean
}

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
    this.store = null
    this.learning = null
    this.recorder = null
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

  public exportEnvelope(): TasteExportEnvelopeV1 {
    return this.requireStore().exportEnvelope()
  }

  public importEnvelope(envelope: TasteExportEnvelopeV1, mode: 'merge' | 'replace' = 'merge') {
    return this.requireStore().importEnvelope(envelope, mode)
  }

  private requireStore(): TasteStore {
    if (!this.store) throw new TasteStoreError('TASTE_DISABLED', 'TASTE service is not open')
    return this.store
  }

  private requireLearning(): TasteLearningEngine {
    if (!this.learning) throw new TasteStoreError('TASTE_DISABLED', 'TASTE service is not open')
    return this.learning
  }

  private requireRecorder(): TasteRegistryRecorder {
    if (!this.recorder) throw new TasteStoreError('TASTE_DISABLED', 'TASTE service is not open')
    return this.recorder
  }
}
