import { credentialVault } from '../../services/credentials/credentialVault'
import { createVaultPort, type VaultPort } from './vaultPort'

export function createCredentialVaultTastePort(): VaultPort {
  return createVaultPort(credentialVault)
}
