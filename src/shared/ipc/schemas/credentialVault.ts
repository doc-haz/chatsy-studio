import * as z from 'zod'

import { defineRoute } from '../define'

const vaultPasswordSchema = z.string().min(8).max(1024)

const persistentModalitySchema = z.enum(['24h', '7d', 'until_revoked'])
const unlockModeSchema = z.enum(['always_ask', 'session', '24h', '7d', 'until_revoked'])

const authorizationStatusSchema = z.enum(['active', 'expired', 'corrupt', 'unverified'])

const currentAuthorizationSchema = z.object({
  status: authorizationStatusSchema,
  modality: persistentModalitySchema.optional(),
  authorizedAt: z.string().optional(),
  expiresAt: z.string().nullable().optional(),
  reason: z.string().max(120).optional()
})

const trustedAuthorizationSchema = z.object({
  id: z.string().min(1).max(200),
  isCurrent: z.boolean(),
  modality: persistentModalitySchema.nullable(),
  authorizedAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  status: authorizationStatusSchema
})

const vaultStatusSchema = z.object({
  status: z.enum(['uninitialized', 'locked', 'unlocked']),
  hasVaultFile: z.boolean(),
  portable: z.boolean(),
  minPasswordLength: z.number().int().positive(),
  generation: z.number().int().positive().optional(),
  updatedAt: z.string().optional(),
  lastError: z.string().max(300).optional(),
  unlockMode: unlockModeSchema,
  strictMode: z.boolean(),
  trustedDeviceAvailable: z.boolean(),
  trustedDeviceBackend: z.string().max(64).optional(),
  trustedDeviceReason: z.enum(['unavailable', 'insecure_backend', 'unsupported_platform', 'not_ready']).optional(),
  currentAuthorization: currentAuthorizationSchema.optional(),
  trustedDeviceError: z.string().max(300).optional()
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
    input: z.strictObject({ password: vaultPasswordSchema }),
    output: z.object({ status: vaultStatusSchema, migration: migrationSummarySchema })
  }),
  'credential_vault.unlock': defineRoute({
    input: z.strictObject({
      password: z.string().min(1).max(1024),
      modality: unlockModeSchema.optional()
    }),
    output: z.object({ status: vaultStatusSchema, migration: migrationSummarySchema })
  }),
  'credential_vault.lock': defineRoute({
    input: z.void(),
    output: vaultStatusSchema
  }),
  'credential_vault.change_password': defineRoute({
    input: z.strictObject({ newPassword: vaultPasswordSchema }),
    output: vaultStatusSchema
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
  }),
  'credential_vault.trusted_devices.list': defineRoute({
    input: z.void(),
    output: z.array(trustedAuthorizationSchema)
  }),
  'credential_vault.trusted_devices.revoke_current': defineRoute({
    input: z.void(),
    output: vaultStatusSchema
  }),
  'credential_vault.trusted_devices.revoke': defineRoute({
    input: z.strictObject({
      id: z
        .string()
        .min(1)
        .max(200)
        .regex(/^[^\\/]+$/)
    }),
    output: vaultStatusSchema
  }),
  'credential_vault.trusted_devices.forget_all': defineRoute({
    input: z.void(),
    output: vaultStatusSchema
  }),
  'credential_vault.trusted_devices.restore_strict': defineRoute({
    input: z.void(),
    output: vaultStatusSchema
  }),
  'credential_vault.trusted_devices.disable_strict': defineRoute({
    input: z.void(),
    output: vaultStatusSchema
  })
}
