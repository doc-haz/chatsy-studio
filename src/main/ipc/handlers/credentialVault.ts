import { credentialVault } from '@main/services/credentials/credentialVault'
import {
  changeCredentialVaultPassword,
  disableStrictCredentialVaultMode,
  exportEncryptedCredentialBackup,
  forgetAllTrustedDeviceAuthorizations,
  importEncryptedCredentialBackup,
  initializeCredentialVault,
  listEncryptedCredentialBackups,
  listTrustedDeviceAuthorizations,
  lockCredentialVault,
  restoreStrictCredentialVaultMode,
  revokeCurrentTrustedDeviceAuthorization,
  revokeTrustedDeviceAuthorization,
  unlockCredentialVault
} from '@main/services/credentials/credentialVaultService'
import type { credentialVaultRequestSchemas } from '@shared/ipc/schemas/credentialVault'
import type { IpcHandlersFor } from '@shared/ipc/types'

function publicStatus() {
  const status = credentialVault.getPublicStatus()
  return {
    status: status.status,
    hasVaultFile: status.hasVaultFile,
    portable: status.portable,
    minPasswordLength: status.minPasswordLength,
    ...(status.generation !== undefined ? { generation: status.generation } : {}),
    ...(status.updatedAt !== undefined ? { updatedAt: status.updatedAt } : {}),
    ...(status.lastError !== undefined ? { lastError: status.lastError.slice(0, 300) } : {}),
    unlockMode: status.unlockMode,
    strictMode: status.strictMode,
    trustedDeviceAvailable: status.trustedDeviceAvailable,
    ...(status.trustedDeviceBackend !== undefined ? { trustedDeviceBackend: status.trustedDeviceBackend } : {}),
    ...(status.trustedDeviceReason !== undefined ? { trustedDeviceReason: status.trustedDeviceReason } : {}),
    ...(status.currentAuthorization !== undefined
      ? {
          currentAuthorization: {
            status: status.currentAuthorization.status,
            ...(status.currentAuthorization.modality !== undefined
              ? { modality: status.currentAuthorization.modality }
              : {}),
            ...(status.currentAuthorization.authorizedAt !== undefined
              ? { authorizedAt: status.currentAuthorization.authorizedAt }
              : {}),
            ...(status.currentAuthorization.expiresAt !== undefined
              ? { expiresAt: status.currentAuthorization.expiresAt }
              : {}),
            ...(status.currentAuthorization.reason !== undefined
              ? { reason: status.currentAuthorization.reason.slice(0, 120) }
              : {})
          }
        }
      : {}),
    ...(status.trustedDeviceError !== undefined ? { trustedDeviceError: status.trustedDeviceError.slice(0, 300) } : {})
  }
}

function summarizeMigration(summary: Awaited<ReturnType<typeof initializeCredentialVault>>['migration']) {
  return {
    providersMigrated: summary.providersMigrated,
    preferencesMigrated: summary.preferencesMigrated,
    agentEnvironmentsMigrated: summary.agentEnvironmentsMigrated,
    pluginSecretsMigrated: summary.pluginSecretsMigrated,
    mcpOAuthFilesMigrated: summary.mcpOAuthFilesMigrated,
    copilotTokenMigrated: summary.copilotTokenMigrated,
    remoteIdentityMigrated: summary.remoteIdentityMigrated,
    errorCount: summary.errors.length
  }
}

export const credentialVaultHandlers: IpcHandlersFor<typeof credentialVaultRequestSchemas> = {
  'credential_vault.status.get': async () => publicStatus(),
  'credential_vault.initialize': async ({ password }) => {
    const result = await initializeCredentialVault(password)
    return { status: publicStatus(), migration: summarizeMigration(result.migration) }
  },
  'credential_vault.unlock': async ({ password, modality }) => {
    const result = await unlockCredentialVault(password, modality ?? 'always_ask')
    return { status: publicStatus(), migration: summarizeMigration(result.migration) }
  },
  'credential_vault.lock': async () => {
    await lockCredentialVault()
    return publicStatus()
  },
  'credential_vault.change_password': async ({ newPassword }) => {
    changeCredentialVaultPassword(newPassword)
    return publicStatus()
  },
  'credential_vault.export_backup': async ({ password }) => {
    const result = await exportEncryptedCredentialBackup(password)
    return { fileName: result.fileName, createdAt: result.createdAt, counts: result.counts }
  },
  'credential_vault.list_backups': async () =>
    listEncryptedCredentialBackups().map((entry) => ({ fileName: entry.fileName, createdAt: entry.createdAt })),
  'credential_vault.restore_backup': async ({ fileName, password }) => {
    const result = await importEncryptedCredentialBackup(fileName, password)
    return {
      restoredAt: result.restoredAt,
      counts: {
        providers: Number(result.counts.providers ?? 0),
        preferences: Number(result.counts.preferences ?? 0),
        agentEnvironments: Number(result.counts.agentEnvironments ?? 0),
        pluginSecrets: Number(result.counts.pluginSecrets ?? 0),
        mcpOAuthFiles: Number(result.counts.mcpOAuthFiles ?? 0),
        copilotToken: Number(result.counts.copilotToken ?? 0),
        remoteIdentity: Number(result.counts.remoteIdentity ?? 0),
        skipped: Number(result.counts.skipped ?? 0)
      }
    }
  },
  'credential_vault.trusted_devices.list': async () =>
    listTrustedDeviceAuthorizations().map((entry) => ({
      id: entry.id,
      isCurrent: entry.isCurrent,
      modality: entry.modality,
      authorizedAt: entry.authorizedAt,
      expiresAt: entry.expiresAt,
      status: entry.status
    })),
  'credential_vault.trusted_devices.revoke_current': async () => {
    revokeCurrentTrustedDeviceAuthorization()
    return publicStatus()
  },
  'credential_vault.trusted_devices.revoke': async ({ id }) => {
    revokeTrustedDeviceAuthorization(id)
    return publicStatus()
  },
  'credential_vault.trusted_devices.forget_all': async () => {
    forgetAllTrustedDeviceAuthorizations()
    return publicStatus()
  },
  'credential_vault.trusted_devices.restore_strict': async () => {
    await restoreStrictCredentialVaultMode()
    return publicStatus()
  },
  'credential_vault.trusted_devices.disable_strict': async () => {
    disableStrictCredentialVaultMode()
    return publicStatus()
  }
}
