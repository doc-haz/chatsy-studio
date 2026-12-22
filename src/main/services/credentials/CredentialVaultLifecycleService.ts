import { BaseService, Injectable, Phase, ServicePhase } from '@main/core/lifecycle'

import { credentialVault } from './credentialVault'

/**
 * Ordered-shutdown participant for the credential vault.
 *
 * Registered last so reverse-order teardown clears the in-memory DEK before the
 * remaining services finish stopping. The manager's shutdown() also records a
 * best-effort temporal observation for active trusted-device authorizations.
 */
@Injectable('CredentialVaultLifecycleService')
@ServicePhase(Phase.WhenReady)
export class CredentialVaultLifecycleService extends BaseService {
  protected override async onStop(): Promise<void> {
    await credentialVault.shutdown()
  }
}
