import { credentialVault } from '@main/services/credentials/credentialVault'
import {
  changeCredentialVaultPassword,
  exportEncryptedCredentialBackup,
  generateCredentialVaultRecoveryKey,
  importEncryptedCredentialBackup,
  initializeCredentialVault,
  listEncryptedCredentialBackups,
  lockCredentialVault,
  recoverCredentialVaultWithRecoveryKey,
  resetCredentialVault,
  setCredentialVaultAutoLockMinutes,
  touchCredentialVaultActivity,
  unlockCredentialVault
} from '@main/services/credentials/credentialVaultService'
import { CredentialVaultError } from '@main/services/credentials/vaultCore'
import { IpcError } from '@shared/ipc/errors/IpcError'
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
    autoLockMinutes: status.autoLockMinutes,
    hasRecoveryKey: status.hasRecoveryKey,
    ...(status.generation !== undefined ? { generation: status.generation } : {}),
    ...(status.vaultVersion !== undefined ? { vaultVersion: status.vaultVersion } : {}),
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

const handlers: IpcHandlersFor<typeof credentialVaultRequestSchemas> = {
  'credential_vault.status.get': async () => publicStatus(),
  'credential_vault.initialize': async ({ password, remember, generateRecoveryKey }) => {
    const result = await initializeCredentialVault(password, { generateRecoveryKey })
    if (remember) credentialVault.saveRememberedPassword(password)
    return {
      status: publicStatus(),
      migration: summarizeMigration(result.migration),
      ...(result.recoveryKey ? { recoveryKey: result.recoveryKey } : {})
    }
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
  'credential_vault.change_password': async ({ currentPassword, newPassword }) => {
    changeCredentialVaultPassword(currentPassword, newPassword)
    return publicStatus()
  },
  'credential_vault.recovery_key.generate': async ({ currentPassword }) => {
    const result = generateCredentialVaultRecoveryKey(currentPassword)
    return { status: publicStatus(), recoveryKey: result.recoveryKey }
  },
  'credential_vault.recovery_key.recover': async ({ recoveryKey, newPassword }) => {
    const result = await recoverCredentialVaultWithRecoveryKey(recoveryKey, newPassword)
    return { status: publicStatus(), migration: summarizeMigration(result.migration) }
  },
  'credential_vault.auto_lock.set': async ({ autoLockMinutes }) => {
    setCredentialVaultAutoLockMinutes(autoLockMinutes)
    return publicStatus()
  },
  'credential_vault.reset': async ({ newPassword, confirmation }) => {
    const result = await resetCredentialVault(newPassword, confirmation)
    return {
      status: publicStatus(),
      recoveryKey: result.recoveryKey,
      snapshotId: result.snapshotId,
      archived: result.archived
    }
  },
  'credential_vault.activity.touch': async () => {
    touchCredentialVaultActivity()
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

/** Preserve stable domain error codes across IPC so the renderer can localize expected failures. */
export const credentialVaultHandlers = Object.fromEntries(
  Object.entries(handlers).map(([route, handler]) => [
    route,
    async (input: never, context: Parameters<typeof handler>[1]) => {
      try {
        return await handler(input, context)
      } catch (error) {
        if (error instanceof CredentialVaultError) {
          throw new IpcError(error.code, error.message)
        }
        throw error
      }
    }
  ])
) as typeof handlers
