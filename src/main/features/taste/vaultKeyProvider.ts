import { TasteStoreError, type TasteKeyProvider } from './store/tasteStore'
import { VaultPortError, type VaultPort } from './vaultPort'

export function createTasteKeyProvider(port: VaultPort): TasteKeyProvider {
  return () => {
    try {
      return port.withDek((dek) => Buffer.from(dek))
    } catch (error) {
      if (error instanceof VaultPortError) {
        throw new TasteStoreError('TASTE_LOCKED', `TASTE vault unavailable: ${error.code}`)
      }
      throw error
    }
  }
}
