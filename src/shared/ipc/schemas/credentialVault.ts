import * as z from 'zod'

import { defineRoute } from '../define'

const vaultPasswordSchema = z.string().min(8).max(1024)
const vaultCurrentPasswordSchema = z.string().min(1).max(1024)
const vaultRecoveryKeySchema = z.string().min(1).max(1024)
const vaultAutoLockMinutesSchema = z.union([z.literal(5), z.literal(15), z.literal(30), z.literal(60), z.null()])

const vaultStatusSchema = z.object({
  status: z.enum(['uninitialized', 'locked', 'unlocked']),
  hasVaultFile: z.boolean(),
  portable: z.boolean(),
  remembered: z.boolean(),
  rememberAvailable: z.boolean(),
  minPasswordLength: z.number().int().positive(),
  autoLockMinutes: vaultAutoLockMinutesSchema,
  hasRecoveryKey: z.boolean(),
  generation: z.number().int().positive().optional(),
  vaultVersion: z.union([z.literal(1), z.literal(2)]).optional(),
  updatedAt: z.string().optional(),
  lastError: z.string().max(300).optional()
})

const migrationSummarySchema = z.object({
  providersMigrated: z.number().int().nonnegative(),
  preferencesMigrated: z.number().int().nonnegative(),
  agentEnvironmentsMigrated: z.number().int().nonnegative(),
  pluginSecretsMigrated: z.number().int().nonnegative(),
  mcpOAuthFilesMigrated: z.number().int().nonnegative(),
  copilotTokenMigrated: z.boolean(),
  remoteIdentityMigrated: z.boolean(),
  errorCount: z.number().int().nonnegative()
})

const backupCountsSchema = z.object({
  providers: z.number().int().nonnegative(),
  preferences: z.number().int().nonnegative(),
  agentEnvironments: z.number().int().nonnegative(),
  pluginSecrets: z.number().int().nonnegative(),
  mcpOAuthFiles: z.number().int().nonnegative(),
  hasCopilotToken: z.boolean(),
  hasRemoteIdentity: z.boolean()
})

export const credentialVaultRequestSchemas = {
  'credential_vault.status.get': defineRoute({
    input: z.void(),
    output: vaultStatusSchema
  }),
  'credential_vault.initialize': defineRoute({
    input: z.strictObject({
      password: vaultPasswordSchema,
      remember: z.boolean().optional(),
      generateRecoveryKey: z.boolean().optional()
    }),
    output: z.object({
      status: vaultStatusSchema,
      migration: migrationSummarySchema,
      recoveryKey: z.string().min(1).max(256).optional()
    })
  }),
  'credential_vault.unlock': defineRoute({
    input: z.strictObject({ password: z.string().min(1).max(1024), remember: z.boolean().optional() }),
    output: z.object({ status: vaultStatusSchema, migration: migrationSummarySchema })
  }),
  'credential_vault.forget_remembered': defineRoute({
    input: z.void(),
    output: vaultStatusSchema
  }),
  'credential_vault.lock': defineRoute({
    input: z.void(),
    output: vaultStatusSchema
  }),
  'credential_vault.change_password': defineRoute({
    input: z.strictObject({
      currentPassword: vaultCurrentPasswordSchema,
      newPassword: vaultPasswordSchema
    }),
    output: vaultStatusSchema
  }),
  'credential_vault.recovery_key.generate': defineRoute({
    input: z.strictObject({ currentPassword: vaultCurrentPasswordSchema }),
    output: z.object({
      status: vaultStatusSchema,
      recoveryKey: z.string().min(1).max(256)
    })
  }),
  'credential_vault.recovery_key.recover': defineRoute({
    input: z.strictObject({
      recoveryKey: vaultRecoveryKeySchema,
      newPassword: vaultPasswordSchema
    }),
    output: z.object({ status: vaultStatusSchema, migration: migrationSummarySchema })
  }),
  'credential_vault.auto_lock.set': defineRoute({
    input: z.strictObject({ autoLockMinutes: vaultAutoLockMinutesSchema }),
    output: vaultStatusSchema
  }),
  'credential_vault.activity.touch': defineRoute({
    input: z.void(),
    output: z.void()
  }),
  'credential_vault.export_backup': defineRoute({
    input: z.strictObject({ password: vaultPasswordSchema }),
    output: z.object({
      fileName: z.string(),
      createdAt: z.string(),
      counts: backupCountsSchema
    })
  }),
  'credential_vault.list_backups': defineRoute({
    input: z.void(),
    output: z.array(
      z.object({
        fileName: z.string(),
        createdAt: z.string()
      })
    )
  }),
  'credential_vault.reset': defineRoute({
    input: z.strictObject({
      newPassword: vaultPasswordSchema,
      confirmation: z.string().min(1).max(100)
    }),
    output: z.object({
      status: vaultStatusSchema,
      recoveryKey: z.string().min(1).max(256),
      snapshotId: z.string().min(1).max(200),
      archived: z.object({
        databaseProviders: z.number().int().nonnegative(),
        sensitivePreferences: z.number().int().nonnegative(),
        agentEnvironments: z.number().int().nonnegative(),
        pluginSecrets: z.number().int().nonnegative(),
        mcpOAuthFiles: z.number().int().nonnegative(),
        copilotTokens: z.number().int().nonnegative(),
        remoteIdentityFiles: z.number().int().nonnegative(),
        tasteFiles: z.number().int().nonnegative(),
        omittedLegacyPlaintext: z.number().int().nonnegative()
      })
    })
  }),
  'credential_vault.restore_backup': defineRoute({
    input: z.strictObject({
      fileName: z.string().min(1).max(200),
      password: z.string().min(1).max(1024)
    }),
    output: z.object({
      restoredAt: z.string(),
      counts: z.object({
        providers: z.number().int().nonnegative(),
        preferences: z.number().int().nonnegative(),
        agentEnvironments: z.number().int().nonnegative(),
        pluginSecrets: z.number().int().nonnegative(),
        mcpOAuthFiles: z.number().int().nonnegative(),
        copilotToken: z.number().int().nonnegative(),
        remoteIdentity: z.number().int().nonnegative(),
        skipped: z.number().int().nonnegative()
      })
    })
  })
}
