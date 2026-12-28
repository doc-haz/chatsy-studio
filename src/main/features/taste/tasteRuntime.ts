import { application } from '@application'
import { TASTE_FEATURE_FLAGS } from '@shared/data/types/taste'

import { createCredentialVaultTastePort, subscribeCredentialVaultStatus } from './credentialVaultPort'
import { TasteService, type TasteServiceFeatures } from './tasteService'

let cachedService: TasteService | null = null
let cachedFeatureKey: string | null = null
let vaultSubscription: (() => void) | null = null

export interface TasteRuntimeFlags {
  readonly engine: boolean
  readonly learning: boolean
  readonly registry: boolean
  readonly clinical: false
  readonly autoactivate: false
  readonly syncDrive: false
  readonly syncOneDrive: false
}

function readPreferenceFlag(key: string): boolean {
  try {
    const preferences = application.get('PreferenceService') as unknown as { get: (key: string) => unknown }
    return preferences.get(key) === true
  } catch {
    return false
  }
}

export function getTasteRuntimeFlags(): TasteRuntimeFlags {
  return {
    engine: readPreferenceFlag(TASTE_FEATURE_FLAGS.engine),
    learning: readPreferenceFlag(TASTE_FEATURE_FLAGS.learning),
    registry: readPreferenceFlag(TASTE_FEATURE_FLAGS.registry),
    clinical: false,
    autoactivate: false,
    syncDrive: false,
    syncOneDrive: false
  }
}

function ensureVaultSubscription(): void {
  if (vaultSubscription) return
  vaultSubscription = subscribeCredentialVaultStatus((status) => {
    if (status.status !== 'unlocked') resetTasteRuntime()
  })
}

export function isTasteEnabled(): boolean {
  ensureVaultSubscription()
  return getTasteRuntimeFlags().engine
}

export function isTasteAutoLearnEnabled(): boolean {
  ensureVaultSubscription()
  const flags = getTasteRuntimeFlags()
  return flags.engine && flags.learning && readPreferenceFlag(TASTE_FEATURE_FLAGS.memoryAutoLearn)
}

export function getTasteService(): TasteService | null {
  if (!isTasteEnabled()) return null
  const flags = getTasteRuntimeFlags()
  const featureKey = `${flags.learning}:${flags.registry}`
  if (cachedService && cachedFeatureKey === featureKey) return cachedService
  if (cachedService) {
    cachedService.close()
    cachedService = null
  }
  const features: TasteServiceFeatures = { learning: flags.learning, registry: flags.registry }
  const rootDir = application.getPath('app.userdata')
  const service = new TasteService({
    rootDir,
    vaultPort: createCredentialVaultTastePort(),
    enabled: true,
    features
  })
  service.open()
  cachedService = service
  cachedFeatureKey = featureKey
  return cachedService
}

export function resetTasteRuntime(): void {
  cachedService?.close()
  cachedService = null
  cachedFeatureKey = null
}
