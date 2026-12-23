import { credentialVault, type CredentialVaultPublicStatus } from '../../services/credentials/credentialVault'
import { createVaultPort, type VaultPort } from './vaultPort'

export function createCredentialVaultTastePort(): VaultPort {
  return createVaultPort(credentialVault)
}

export function subscribeCredentialVaultStatus(listener: (status: CredentialVaultPublicStatus) => void): () => void {
  return credentialVault.onChange(listener)
}
