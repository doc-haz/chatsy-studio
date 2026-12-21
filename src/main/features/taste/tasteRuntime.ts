import { application } from '@application'

import { createCredentialVaultTastePort } from './credentialVaultPort'
import { TasteService } from './tasteService'

let cachedService: TasteService | null = null

export function isTasteEnabled(): boolean {
  try {
    const preferences = application.get('PreferenceService') as unknown as { get: (key: string) => unknown }
    return preferences.get('app.taste.enabled') === true
  } catch {
    return false
  }
}

export function getTasteService(): TasteService | null {
  if (!isTasteEnabled()) return null
  if (cachedService) return cachedService
  const rootDir = application.getPath('app.userdata')
  const service = new TasteService({
    rootDir,
    vaultPort: createCredentialVaultTastePort(),
    enabled: true
  })
  service.open()
  cachedService = service
  return cachedService
}

export function resetTasteRuntime(): void {
  cachedService = null
}
