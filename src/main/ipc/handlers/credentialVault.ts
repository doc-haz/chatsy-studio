import { credentialVault } from '@main/services/credentials/credentialVault'
import {
  changeCredentialVaultPassword,
  exportEncryptedCredentialBackup,
  importEncryptedCredentialBackup,
  initializeCredentialVault,
  listEncryptedCredentialBackups,
  lockCredentialVault,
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
    remembered: status.remembered,
    rememberAvailable: status.rememberAvailable,
    minPasswordLength: status.minPasswordLength,
    ...(status.generation !== undefined ? { generation: status.generation } : {}),
    ...(status.updatedAt !== undefined ? { updatedAt: status.updatedAt } : {}),
    ...(status.lastError !== undefined ? { lastError: status.lastError.slice(0, 300) } : {})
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
  'credential_vault.initialize': async ({ password, remember }) => {
    const result = await initializeCredentialVault(password)
    if (remember) credentialVault.saveRememberedPassword(password)
    return { status: publicStatus(), migration: summarizeMigration(result.migration) }
  },
  'credential_vault.unlock': async ({ password, remember }) => {
    const result = await unlockCredentialVault(password)
    if (remember) credentialVault.saveRememberedPassword(password)
    return { status: publicStatus(), migration: summarizeMigration(result.migration) }
  },
  'credential_vault.forget_remembered': async () => {
    credentialVault.forgetRememberedPassword()
    return publicStatus()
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
  }
}
