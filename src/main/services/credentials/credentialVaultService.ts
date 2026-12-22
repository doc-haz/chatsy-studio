import fs from 'node:fs'
import path from 'node:path'

import { and, eq } from 'drizzle-orm'
import { safeStorage } from 'electron'
import { isEqual } from 'es-toolkit/compat'

import { application } from '@application'
import { agentProviderTable } from '@data/db/schemas/agentProvider'
import { pluginSecretTable } from '@data/db/schemas/pluginStorage'
import { preferenceTable } from '@data/db/schemas/preference'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { loggerService } from '@logger'
import { DefaultPreferences } from '@shared/data/preference/preferenceSchemas'
import type { ApiKeyEntry, AuthConfig } from '@shared/data/types/provider'

import { CREDENTIAL_SCOPES } from './credentialScopes'
import { credentialVault } from './credentialVault'
import {
  decodePreferenceValue,
  encodePreferenceValue,
  isLegacyPlaintextPreferenceValue,
  isSensitivePreferenceKey,
  type SENSITIVE_PREFERENCE_KEYS
} from './preferenceSecrets'
import {
  decodeProviderApiKeys,
  decodeProviderAuthConfig,
  encodeProviderApiKeys,
  encodeProviderAuthConfig,
  isEncryptedProviderValue,
  isSealedAuthConfig
} from './providerSecrets'
import { isUnlockModality, type TrustedDeviceAuthorizationSummary, type UnlockModality } from './trustedDevice'
import {
  CredentialVaultError,
  decryptCredentialBackup,
  encryptCredentialBackup,
  isVaultToken,
  isValidCredentialBackup
} from './vaultCore'
import {
  exportWebSearchProviderOverridesForBackup,
  sanitizeWebSearchProviderOverridesForStorage
} from './webSearchCredentialSanitizer'

const logger = loggerService.withContext('CredentialVaultService')

export interface MigrationSummary {
  providersMigrated: number
  preferencesMigrated: number
  agentEnvironmentsMigrated: number
  pluginSecretsMigrated: number
  mcpOAuthFilesMigrated: number
  copilotTokenMigrated: boolean
  remoteIdentityMigrated: boolean
  errors: string[]
}

export interface CredentialBackupSnapshotV1 {
  readonly format: 'chatsy-credential-snapshot'
  readonly version: 1
  readonly createdAt: string
  readonly providers: Array<{
    providerId: string
    apiKeys: ApiKeyEntry[]
    authConfig: AuthConfig | null
  }>
  readonly preferences: Array<{ key: string; value: unknown }>
  readonly agentEnvironments: Array<{ id: string; envJson: string }>
  readonly pluginSecrets: Array<{ pluginId: string; key: string; value: string }>
  readonly mcpOAuth: Array<{ fileName: string; secrets: string; discoveryState?: unknown }>
  readonly copilotToken?: string
  readonly remoteIdentity?: string
}

export interface CredentialBackupSummary {
  fileName: string
  filePath: string
  createdAt: string
  counts: {
    providers: number
    preferences: number
    agentEnvironments: number
    pluginSecrets: number
    mcpOAuthFiles: number
    hasCopilotToken: boolean
    hasRemoteIdentity: boolean
  }
}

function emptyMigrationSummary(): MigrationSummary {
  return {
    providersMigrated: 0,
    preferencesMigrated: 0,
    agentEnvironmentsMigrated: 0,
    pluginSecretsMigrated: 0,
    mcpOAuthFilesMigrated: 0,
    copilotTokenMigrated: false,
    remoteIdentityMigrated: false,
    errors: []
  }
}

function atomicWriteSync(filePath: string, data: string | Buffer, mode = 0o600): void {
  const dir = path.dirname(filePath)
  fs.mkdirSync(dir, { recursive: true })
  const temp = `${filePath}.tmp-${process.pid}`
  fs.writeFileSync(temp, data, { mode })
  fs.renameSync(temp, filePath)
}

async function atomicWriteAsync(filePath: string, data: string | Buffer, mode = 0o600): Promise<void> {
  const { mkdir, rename, writeFile } = await import('node:fs/promises')
  await mkdir(path.dirname(filePath), { recursive: true })
  const temp = `${filePath}.tmp-${process.pid}`
  await writeFile(temp, data, { mode })
  await rename(temp, filePath)
}

function canUseSafeStorageSync(): boolean {
  try {
    return (
      typeof safeStorage?.isEncryptionAvailable === 'function' &&
      safeStorage.isEncryptionAvailable() &&
      typeof safeStorage.decryptString === 'function'
    )
  } catch {
    return false
  }
}

function decryptLegacySafeStorageBase64(value: string): string | null {
  if (!canUseSafeStorageSync()) return null
  try {
    return safeStorage.decryptString(Buffer.from(value, 'base64'))
  } catch {
    return null
  }
}

async function decryptLegacySafeStorageBuffer(value: Buffer): Promise<string | null> {
  try {
    if (typeof safeStorage?.decryptStringAsync === 'function') {
      const { result } = await safeStorage.decryptStringAsync(value)
      return result
    }
  } catch {
    // Try the synchronous provider below.
  }
  if (!canUseSafeStorageSync()) return null
  try {
    return safeStorage.decryptString(value)
  } catch {
    return null
  }
}

function mcpOAuthConfigDir(): string | null {
  try {
    return application.getPath('feature.mcp.oauth')
  } catch {
    return null
  }
}

function buildLegacyMcpSecretData(legacy: Record<string, unknown>): Record<string, unknown> | null {
  const hasLegacy = Boolean(legacy.clientInfo || legacy.tokens || legacy.codeVerifier)
  if (!hasLegacy) return null
  const migrated: {
    clientInfoByIssuer: Record<string, unknown>
    tokensByIssuer: Record<string, unknown>
    lastIssuer?: string
    codeVerifier?: string
    state?: string
  } = { clientInfoByIssuer: {}, tokensByIssuer: {} }
  const clientInfo = legacy.clientInfo as { issuer?: string } | undefined
  if (clientInfo) {
    const issuer = clientInfo.issuer ?? 'legacy'
    migrated.clientInfoByIssuer[issuer] = clientInfo
    migrated.lastIssuer = issuer
  }
  const tokens = legacy.tokens as { issuer?: string } | undefined
  if (tokens) {
    const issuer = tokens.issuer ?? migrated.lastIssuer ?? 'legacy'
    migrated.tokensByIssuer[issuer] = tokens
    migrated.lastIssuer = issuer
  }
  if (typeof legacy.codeVerifier === 'string') migrated.codeVerifier = legacy.codeVerifier
  if (typeof legacy.state === 'string') migrated.state = legacy.state
  return migrated
}

function migrateDatabaseSecrets(): Pick<
  MigrationSummary,
  'providersMigrated' | 'preferencesMigrated' | 'agentEnvironmentsMigrated' | 'pluginSecretsMigrated'
> {
  const result = {
    providersMigrated: 0,
    preferencesMigrated: 0,
    agentEnvironmentsMigrated: 0,
    pluginSecretsMigrated: 0
  }
  const dbService = application.get('DbService')
  dbService.withWriteTx((tx) => {
    const providers = tx.select().from(userProviderTable).all()
    for (const provider of providers) {
      let changed = false
      const updates: Partial<typeof userProviderTable.$inferInsert> = {}
      if (Array.isArray(provider.apiKeys) && provider.apiKeys.some((entry) => entry && entry.key)) {
        updates.apiKeys = encodeProviderApiKeys(provider.providerId, provider.apiKeys)
        changed = true
      }
      if (provider.authConfig && !isEncryptedProviderValue(provider.authConfig)) {
        const encoded = encodeProviderAuthConfig(provider.providerId, provider.authConfig)
        if (isSealedAuthConfig(encoded)) {
          updates.authConfig = encoded
          changed = true
        }
      }
      if (changed) {
        tx.update(userProviderTable).set(updates).where(eq(userProviderTable.providerId, provider.providerId)).run()
        result.providersMigrated += 1
      }
    }

    const preferences = tx.select().from(preferenceTable).all()
    for (const preference of preferences) {
      if (!isSensitivePreferenceKey(preference.key)) continue
      const key = preference.key
      const fallback = DefaultPreferences.default[key as keyof typeof DefaultPreferences.default]
      const legacyPlaintext = isLegacyPlaintextPreferenceValue(key, preference.value)
      const logicalValue = legacyPlaintext ? preference.value : decodePreferenceValue(key, preference.value, fallback)
      let nextLogicalValue: unknown = logicalValue
      let changed = legacyPlaintext
      if (key === 'chat.web_search.provider_overrides') {
        const sanitized = sanitizeWebSearchProviderOverridesForStorage((logicalValue ?? fallback) as any)
        if (!isEqual(sanitized, logicalValue)) {
          nextLogicalValue = sanitized
          changed = true
        }
      }
      if (!changed) continue
      const encoded = encodePreferenceValue(key, nextLogicalValue)
      tx.update(preferenceTable).set({ value: encoded }).where(eq(preferenceTable.key, preference.key)).run()
      result.preferencesMigrated += 1
    }

    const agentProviders = tx.select().from(agentProviderTable).all()
    for (const provider of agentProviders) {
      if (!provider.encryptedEnv || isVaultToken(provider.encryptedEnv)) continue
      const decoded = decryptLegacySafeStorageBase64(provider.encryptedEnv)
      if (decoded === null) continue
      const sealed = credentialVault.sealToken(decoded, CREDENTIAL_SCOPES.localAgentEnvironment)
      tx.update(agentProviderTable).set({ encryptedEnv: sealed }).where(eq(agentProviderTable.id, provider.id)).run()
      result.agentEnvironmentsMigrated += 1
    }

    const pluginSecrets = tx.select().from(pluginSecretTable).all()
    for (const secret of pluginSecrets) {
      if (!secret.secretValue || isVaultToken(secret.secretValue)) continue
      const sealed = credentialVault.sealToken(
        secret.secretValue,
        CREDENTIAL_SCOPES.pluginSecret(secret.pluginId, secret.key)
      )
      tx.update(pluginSecretTable)
        .set({ secretValue: sealed })
        .where(and(eq(pluginSecretTable.pluginId, secret.pluginId), eq(pluginSecretTable.key, secret.key)))
        .run()
      result.pluginSecretsMigrated += 1
    }
  })
  return result
}

async function migrateMcpOAuthFiles(): Promise<{ migrated: number; errors: string[] }> {
  const errors: string[] = []
  const directory = mcpOAuthConfigDir()
  if (!directory || !fs.existsSync(directory)) return { migrated: 0, errors }
  let migrated = 0
  let files: string[]
  try {
    files = fs.readdirSync(directory).filter((name) => name.endsWith('_oauth.json') || name.endsWith('.json'))
  } catch (error) {
    errors.push(`MCP OAuth directory unreadable: ${error instanceof Error ? error.message : String(error)}`)
    return { migrated, errors }
  }
  for (const fileName of files) {
    const filePath = path.join(directory, fileName)
    try {
      if (!fs.statSync(filePath).isFile()) continue
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>
      let changed = false
      const encryptedCredentials = raw.encryptedCredentials
      if (typeof encryptedCredentials === 'string' && encryptedCredentials && !isVaultToken(encryptedCredentials)) {
        const decrypted = decryptLegacySafeStorageBase64(encryptedCredentials)
        if (decrypted !== null) {
          raw.encryptedCredentials = credentialVault.sealToken(decrypted, CREDENTIAL_SCOPES.mcpOAuth)
          changed = true
        }
      } else if (encryptedCredentials === undefined || encryptedCredentials === '') {
        const migratedSecrets = buildLegacyMcpSecretData(raw)
        if (migratedSecrets) {
          raw.encryptedCredentials = credentialVault.sealToken(
            JSON.stringify(migratedSecrets),
            CREDENTIAL_SCOPES.mcpOAuth
          )
          delete raw.clientInfo
          delete raw.tokens
          delete raw.codeVerifier
          delete raw.state
          changed = true
        }
      }
      if (changed) {
        atomicWriteSync(filePath, JSON.stringify(raw, null, 2))
        migrated += 1
      }
    } catch (error) {
      // Leave unreadable files untouched (non-destructive migration).
      errors.push(`MCP OAuth file ${fileName}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  return { migrated, errors }
}

async function migrateCopilotToken(): Promise<boolean> {
  try {
    const filePath = application.getPath('feature.copilot.token_file')
    if (!fs.existsSync(filePath)) return false
    const raw = fs.readFileSync(filePath)
    const text = raw.toString('utf8')
    if (isVaultToken(text)) return false
    const decoded = await decryptLegacySafeStorageBuffer(raw)
    if (decoded === null) return false
    atomicWriteSync(filePath, credentialVault.sealToken(decoded, CREDENTIAL_SCOPES.copilotToken))
    return true
  } catch {
    return false
  }
}

async function migrateRemoteIdentity(): Promise<boolean> {
  let migrated = false
  for (const key of [
    'feature.remote_access.identity_file',
    'feature.remote_access.staged_identity_file',
    'feature.remote_access.identity_backup_file'
  ] as const) {
    try {
      const filePath = application.getPath(key)
      if (!fs.existsSync(filePath)) continue
      const raw = fs.readFileSync(filePath)
      const text = raw.toString('utf8')
      if (isVaultToken(text)) continue
      const decoded = await decryptLegacySafeStorageBuffer(raw)
      if (decoded === null) continue
      await atomicWriteAsync(filePath, credentialVault.sealToken(decoded, CREDENTIAL_SCOPES.remoteIdentity))
      migrated = true
    } catch {
      // Keep legacy file untouched when it cannot be migrated safely.
    }
  }
  return migrated
}

/** Non-destructive migration of legacy plaintext/safeStorage credentials into the unlocked vault. */
export async function migrateLegacyCredentialStorage(): Promise<MigrationSummary> {
  const summary = emptyMigrationSummary()
  if (!credentialVault.isUnlocked()) return summary
  try {
    Object.assign(summary, migrateDatabaseSecrets())
  } catch (error) {
    summary.errors.push(`Database migration failed: ${error instanceof Error ? error.message : String(error)}`)
  }
  const mcp = await migrateMcpOAuthFiles()
  summary.mcpOAuthFilesMigrated = mcp.migrated
  summary.errors.push(...mcp.errors)
  summary.copilotTokenMigrated = await migrateCopilotToken()
  summary.remoteIdentityMigrated = await migrateRemoteIdentity()
  if (
    summary.providersMigrated ||
    summary.preferencesMigrated ||
    summary.agentEnvironmentsMigrated ||
    summary.pluginSecretsMigrated ||
    summary.mcpOAuthFilesMigrated ||
    summary.copilotTokenMigrated ||
    summary.remoteIdentityMigrated
  ) {
    logger.info('Legacy credential storage migrated into encrypted vault', {
      providers: summary.providersMigrated,
      preferences: summary.preferencesMigrated,
      agentEnvironments: summary.agentEnvironmentsMigrated,
      pluginSecrets: summary.pluginSecretsMigrated,
      mcpOAuthFiles: summary.mcpOAuthFilesMigrated,
      copilotToken: summary.copilotTokenMigrated,
      remoteIdentity: summary.remoteIdentityMigrated
    })
  }
  if (summary.errors.length)
    logger.warn('Credential migration completed with warnings', { errors: summary.errors.length })
  return summary
}

function captureSensitivePreferenceSnapshot(): Map<string, unknown> | undefined {
  try {
    const preferenceService = application.getExisting?.('PreferenceService')
    if (preferenceService && typeof preferenceService.captureVaultSensitivePreferences === 'function') {
      return preferenceService.captureVaultSensitivePreferences()
    }
  } catch (error) {
    logger.debug('Could not snapshot sensitive preferences before vault change', { error })
  }
  return undefined
}

async function notifyPreferencesChanged(previousValues?: Map<string, unknown>): Promise<void> {
  try {
    const preferenceService = application.getExisting?.('PreferenceService')
    if (preferenceService && typeof preferenceService.reloadVaultSensitivePreferences === 'function') {
      await preferenceService.reloadVaultSensitivePreferences(previousValues)
    }
  } catch (error) {
    logger.debug('Preference reload after vault change skipped', { error })
  }
}

export async function initializeCredentialVault(password: string): Promise<{
  status: ReturnType<typeof credentialVault.getPublicStatus>
  migration: MigrationSummary
}> {
  const previousPreferences = captureSensitivePreferenceSnapshot()
  credentialVault.initialize(password)
  const migration = await migrateLegacyCredentialStorage()
  await notifyPreferencesChanged(previousPreferences)
  return { status: credentialVault.getPublicStatus(), migration }
}

export async function unlockCredentialVault(
  password: string,
  modality: UnlockModality = 'always_ask'
): Promise<{
  status: ReturnType<typeof credentialVault.getPublicStatus>
  migration: MigrationSummary
}> {
  const mode = isUnlockModality(modality) ? modality : 'always_ask'
  const previousPreferences = captureSensitivePreferenceSnapshot()
  credentialVault.unlock(password, mode)
  const migration = await migrateLegacyCredentialStorage()
  await notifyPreferencesChanged(previousPreferences)
  return { status: credentialVault.getPublicStatus(), migration }
}

/** Early startup attempt: unlock the DEK only (safe before services initialize). */
export function attemptCredentialVaultAutoUnlock(): boolean {
  return credentialVault.tryAutoUnlock()
}

/** Finish an early auto-unlock once DB/preferences are ready. */
export async function completeCredentialVaultAutoUnlock(): Promise<boolean> {
  if (!credentialVault.isUnlocked()) return false
  const previousPreferences = captureSensitivePreferenceSnapshot()
  await migrateLegacyCredentialStorage()
  await notifyPreferencesChanged(previousPreferences)
  return true
}

/** Test/helper entry point for a full auto-unlock attempt. */
export async function tryAutoUnlockCredentialVault(): Promise<boolean> {
  if (!attemptCredentialVaultAutoUnlock()) return false
  return completeCredentialVaultAutoUnlock()
}

export async function lockCredentialVault(): Promise<ReturnType<typeof credentialVault.getPublicStatus>> {
  const previousPreferences = captureSensitivePreferenceSnapshot()
  const status = credentialVault.lock()
  await notifyPreferencesChanged(previousPreferences)
  return status
}

export function changeCredentialVaultPassword(newPassword: string): ReturnType<typeof credentialVault.getPublicStatus> {
  return credentialVault.changePassword(newPassword)
}

export function listTrustedDeviceAuthorizations(): TrustedDeviceAuthorizationSummary[] {
  return credentialVault.listTrustedDeviceAuthorizations()
}

export function revokeCurrentTrustedDeviceAuthorization(): ReturnType<typeof credentialVault.getPublicStatus> {
  return credentialVault.revokeCurrentTrustedDeviceAuthorization()
}

export function revokeTrustedDeviceAuthorization(id: string): ReturnType<typeof credentialVault.getPublicStatus> {
  return credentialVault.revokeTrustedDeviceAuthorization(id)
}

export function forgetAllTrustedDeviceAuthorizations(): ReturnType<typeof credentialVault.getPublicStatus> {
  return credentialVault.forgetAllTrustedDeviceAuthorizations()
}

export async function restoreStrictCredentialVaultMode(): Promise<ReturnType<typeof credentialVault.getPublicStatus>> {
  const previousPreferences = captureSensitivePreferenceSnapshot()
  const status = credentialVault.restoreStrictMode()
  await notifyPreferencesChanged(previousPreferences)
  return status
}

export function disableStrictCredentialVaultMode(): ReturnType<typeof credentialVault.getPublicStatus> {
  return credentialVault.disableStrictMode()
}

async function collectCredentialSnapshot(): Promise<CredentialBackupSnapshotV1> {
  const db = application.get('DbService').getDb()
  const providers = db
    .select()
    .from(userProviderTable)
    .all()
    .map((row) => ({
      providerId: row.providerId,
      apiKeys: decodeProviderApiKeys(row.providerId, row.apiKeys),
      authConfig: decodeProviderAuthConfig(row.providerId, row.authConfig)
    }))

  const preferences = db
    .select()
    .from(preferenceTable)
    .all()
    .filter((row) => isSensitivePreferenceKey(row.key))
    .map((row) => {
      const key = row.key as (typeof SENSITIVE_PREFERENCE_KEYS)[number]
      const fallback = DefaultPreferences.default[key as keyof typeof DefaultPreferences.default]
      const decoded = decodePreferenceValue(row.key, row.value, fallback)
      const value =
        key === 'chat.web_search.provider_overrides' && decoded && typeof decoded === 'object'
          ? exportWebSearchProviderOverridesForBackup(decoded as any)
          : decoded
      return { key: row.key, value }
    })

  const agentEnvironments: CredentialBackupSnapshotV1['agentEnvironments'] = []
  for (const row of db.select().from(agentProviderTable).all()) {
    if (!row.encryptedEnv) continue
    try {
      const envJson = isVaultToken(row.encryptedEnv)
        ? credentialVault.openToken(row.encryptedEnv, CREDENTIAL_SCOPES.localAgentEnvironment)
        : decryptLegacySafeStorageBase64(row.encryptedEnv)
      if (envJson !== null) agentEnvironments.push({ id: row.id, envJson })
    } catch {
      // Skip credentials that cannot be decoded rather than failing the backup.
    }
  }

  const pluginSecrets: CredentialBackupSnapshotV1['pluginSecrets'] = []
  for (const row of db.select().from(pluginSecretTable).all()) {
    if (!row.secretValue) continue
    try {
      const value = isVaultToken(row.secretValue)
        ? credentialVault.openToken(row.secretValue, CREDENTIAL_SCOPES.pluginSecret(row.pluginId, row.key))
        : row.secretValue
      pluginSecrets.push({ pluginId: row.pluginId, key: row.key, value })
    } catch {
      // Skip undecodable entries.
    }
  }

  const mcpOAuth: CredentialBackupSnapshotV1['mcpOAuth'] = []
  const oauthDir = mcpOAuthConfigDir()
  if (oauthDir && fs.existsSync(oauthDir)) {
    for (const fileName of fs.readdirSync(oauthDir).filter((name) => name.endsWith('.json'))) {
      const filePath = path.join(oauthDir, fileName)
      try {
        const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>
        let secrets: string | null = null
        if (typeof raw.encryptedCredentials === 'string' && raw.encryptedCredentials) {
          secrets = isVaultToken(raw.encryptedCredentials)
            ? credentialVault.openToken(raw.encryptedCredentials, CREDENTIAL_SCOPES.mcpOAuth)
            : decryptLegacySafeStorageBase64(raw.encryptedCredentials)
        } else {
          const legacy = buildLegacyMcpSecretData(raw)
          if (legacy) secrets = JSON.stringify(legacy)
        }
        if (secrets !== null) {
          mcpOAuth.push({
            fileName,
            secrets,
            ...(raw.discoveryState !== undefined ? { discoveryState: raw.discoveryState } : {})
          })
        }
      } catch {
        // Skip malformed files.
      }
    }
  }

  let copilotToken: string | undefined
  try {
    const tokenFile = application.getPath('feature.copilot.token_file')
    if (fs.existsSync(tokenFile)) {
      const raw = fs.readFileSync(tokenFile)
      const text = raw.toString('utf8')
      const token = isVaultToken(text)
        ? credentialVault.openToken(text, CREDENTIAL_SCOPES.copilotToken)
        : await decryptLegacySafeStorageBuffer(raw)
      if (token) copilotToken = token
    }
  } catch {
    // Optional token.
  }

  let remoteIdentity: string | undefined
  try {
    const identityFile = application.getPath('feature.remote_access.identity_file')
    if (fs.existsSync(identityFile)) {
      const raw = fs.readFileSync(identityFile)
      const text = raw.toString('utf8')
      const identity = isVaultToken(text)
        ? credentialVault.openToken(text, CREDENTIAL_SCOPES.remoteIdentity)
        : await decryptLegacySafeStorageBuffer(raw)
      if (identity) remoteIdentity = identity
    }
  } catch {
    // Optional identity.
  }

  return {
    format: 'chatsy-credential-snapshot',
    version: 1,
    createdAt: new Date().toISOString(),
    providers,
    preferences,
    agentEnvironments,
    pluginSecrets,
    mcpOAuth,
    ...(copilotToken !== undefined ? { copilotToken } : {}),
    ...(remoteIdentity !== undefined ? { remoteIdentity } : {})
  }
}

export async function exportEncryptedCredentialBackup(backupPassword: string): Promise<CredentialBackupSummary> {
  if (!credentialVault.isUnlocked()) {
    throw new CredentialVaultError(
      'VAULT_LOCKED',
      'Desbloquea el almacén de credenciales antes de exportar un respaldo'
    )
  }
  const snapshot = await collectCredentialSnapshot()
  const encrypted = encryptCredentialBackup(backupPassword, JSON.stringify(snapshot))
  const paths = credentialVault.getPaths()
  fs.mkdirSync(paths.backupDir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const fileName = `chatsy-credentials-${stamp}.chatsy-backup.json`
  const filePath = path.join(paths.backupDir, fileName)
  atomicWriteSync(filePath, JSON.stringify(encrypted, null, 2))
  logger.info('Encrypted credential backup exported', { fileName })
  return {
    fileName,
    filePath,
    createdAt: encrypted.exportedAt,
    counts: {
      providers: snapshot.providers.length,
      preferences: snapshot.preferences.length,
      agentEnvironments: snapshot.agentEnvironments.length,
      pluginSecrets: snapshot.pluginSecrets.length,
      mcpOAuthFiles: snapshot.mcpOAuth.length,
      hasCopilotToken: snapshot.copilotToken !== undefined,
      hasRemoteIdentity: snapshot.remoteIdentity !== undefined
    }
  }
}

export function listEncryptedCredentialBackups(): CredentialBackupSummary[] {
  const { backupDir } = credentialVault.getPaths()
  if (!fs.existsSync(backupDir)) return []
  const entries: CredentialBackupSummary[] = []
  for (const fileName of fs.readdirSync(backupDir)) {
    if (!fileName.endsWith('.chatsy-backup.json')) continue
    const filePath = path.join(backupDir, fileName)
    try {
      const stat = fs.statSync(filePath)
      if (!stat.isFile()) continue
      entries.push({
        fileName,
        filePath,
        createdAt: stat.mtime.toISOString(),
        counts: {
          providers: 0,
          preferences: 0,
          agentEnvironments: 0,
          pluginSecrets: 0,
          mcpOAuthFiles: 0,
          hasCopilotToken: false,
          hasRemoteIdentity: false
        }
      })
    } catch {
      // Skip unreadable entry.
    }
  }
  return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

function isCredentialSnapshot(value: unknown): value is CredentialBackupSnapshotV1 {
  if (!value || typeof value !== 'object') return false
  const snapshot = value as Partial<CredentialBackupSnapshotV1>
  return (
    snapshot.format === 'chatsy-credential-snapshot' &&
    snapshot.version === 1 &&
    Array.isArray(snapshot.providers) &&
    Array.isArray(snapshot.preferences) &&
    Array.isArray(snapshot.agentEnvironments) &&
    Array.isArray(snapshot.pluginSecrets) &&
    Array.isArray(snapshot.mcpOAuth)
  )
}

export async function importEncryptedCredentialBackup(
  fileName: string,
  backupPassword: string
): Promise<{ restoredAt: string; counts: Record<string, number> }> {
  if (!credentialVault.isUnlocked()) {
    throw new CredentialVaultError(
      'VAULT_LOCKED',
      'Desbloquea el almacén de credenciales antes de restaurar un respaldo'
    )
  }
  if (!fileName || path.basename(fileName) !== fileName || !fileName.endsWith('.chatsy-backup.json')) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'Nombre de respaldo inválido')
  }
  const filePath = path.join(credentialVault.getPaths().backupDir, fileName)
  if (!fs.existsSync(filePath)) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El respaldo no existe')
  }
  let encrypted: unknown
  try {
    encrypted = JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El respaldo no es JSON válido')
  }
  if (!isValidCredentialBackup(encrypted)) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El respaldo de credenciales no es válido')
  }
  const decrypted = decryptCredentialBackup(encrypted, backupPassword)
  let snapshot: unknown
  try {
    snapshot = JSON.parse(decrypted)
  } catch {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El contenido del respaldo no es válido')
  }
  if (!isCredentialSnapshot(snapshot)) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El contenido del respaldo no es válido')
  }

  const counts: Record<string, number> = {
    providers: 0,
    preferences: 0,
    agentEnvironments: 0,
    pluginSecrets: 0,
    mcpOAuthFiles: 0,
    copilotToken: 0,
    remoteIdentity: 0,
    skipped: 0
  }

  const dbService = application.get('DbService')
  dbService.withWriteTx((tx) => {
    for (const provider of snapshot.providers) {
      const existing = tx
        .select({ providerId: userProviderTable.providerId })
        .from(userProviderTable)
        .where(eq(userProviderTable.providerId, provider.providerId))
        .get()
      if (!existing) {
        counts.skipped += 1
        continue
      }
      tx.update(userProviderTable)
        .set({
          apiKeys: encodeProviderApiKeys(provider.providerId, provider.apiKeys ?? []),
          authConfig: encodeProviderAuthConfig(provider.providerId, provider.authConfig ?? null)
        })
        .where(eq(userProviderTable.providerId, provider.providerId))
        .run()
      counts.providers += 1
    }
    for (const preference of snapshot.preferences) {
      if (!isSensitivePreferenceKey(preference.key)) continue
      const existing = tx
        .select({ key: preferenceTable.key })
        .from(preferenceTable)
        .where(eq(preferenceTable.key, preference.key))
        .get()
      if (!existing) {
        counts.skipped += 1
        continue
      }
      const restoredValue =
        preference.key === 'chat.web_search.provider_overrides'
          ? sanitizeWebSearchProviderOverridesForStorage(preference.value as any)
          : preference.value
      tx.update(preferenceTable)
        .set({ value: encodePreferenceValue(preference.key, restoredValue) })
        .where(eq(preferenceTable.key, preference.key))
        .run()
      counts.preferences += 1
    }
    for (const agent of snapshot.agentEnvironments) {
      const existing = tx
        .select({ id: agentProviderTable.id })
        .from(agentProviderTable)
        .where(eq(agentProviderTable.id, agent.id))
        .get()
      if (!existing) {
        counts.skipped += 1
        continue
      }
      tx.update(agentProviderTable)
        .set({
          encryptedEnv: agent.envJson
            ? credentialVault.sealToken(agent.envJson, CREDENTIAL_SCOPES.localAgentEnvironment)
            : null
        })
        .where(eq(agentProviderTable.id, agent.id))
        .run()
      counts.agentEnvironments += 1
    }
    for (const secret of snapshot.pluginSecrets) {
      const sealed = credentialVault.sealToken(
        secret.value,
        CREDENTIAL_SCOPES.pluginSecret(secret.pluginId, secret.key)
      )
      const now = Date.now()
      tx.insert(pluginSecretTable)
        .values({
          pluginId: secret.pluginId,
          key: secret.key,
          secretValue: sealed,
          createdAt: now,
          updatedAt: now
        })
        .onConflictDoUpdate({
          target: [pluginSecretTable.pluginId, pluginSecretTable.key],
          set: { secretValue: sealed, updatedAt: now }
        })
        .run()
      counts.pluginSecrets += 1
    }
  })

  const oauthDir = mcpOAuthConfigDir()
  if (oauthDir) {
    for (const file of snapshot.mcpOAuth) {
      if (!file.fileName || path.basename(file.fileName) !== file.fileName || !file.fileName.endsWith('.json')) {
        counts.skipped += 1
        continue
      }
      const content: Record<string, unknown> = {
        lastUpdated: Date.now(),
        encryptedCredentials: credentialVault.sealToken(file.secrets, CREDENTIAL_SCOPES.mcpOAuth),
        ...(file.discoveryState !== undefined ? { discoveryState: file.discoveryState } : {})
      }
      await atomicWriteAsync(path.join(oauthDir, file.fileName), JSON.stringify(content, null, 2))
      counts.mcpOAuthFiles += 1
    }
  }

  if (typeof snapshot.copilotToken === 'string' && snapshot.copilotToken) {
    try {
      const tokenFile = application.getPath('feature.copilot.token_file')
      await atomicWriteAsync(
        tokenFile,
        credentialVault.sealToken(snapshot.copilotToken, CREDENTIAL_SCOPES.copilotToken)
      )
      counts.copilotToken += 1
    } catch {
      counts.skipped += 1
    }
  }

  if (typeof snapshot.remoteIdentity === 'string' && snapshot.remoteIdentity) {
    try {
      const identityFile = application.getPath('feature.remote_access.identity_file')
      await atomicWriteAsync(
        identityFile,
        credentialVault.sealToken(snapshot.remoteIdentity, CREDENTIAL_SCOPES.remoteIdentity)
      )
      counts.remoteIdentity += 1
    } catch {
      counts.skipped += 1
    }
  }

  await notifyPreferencesChanged()
  logger.info('Encrypted credential backup restored', { fileName, counts })
  return { restoredAt: new Date().toISOString(), counts }
}

export function validateCredentialBackupFile(fileName: string): boolean {
  try {
    const { backupDir } = credentialVault.getPaths()
    if (!fileName || path.basename(fileName) !== fileName) return false
    const raw = JSON.parse(fs.readFileSync(path.join(backupDir, fileName), 'utf8'))
    return isValidCredentialBackup(raw)
  } catch {
    return false
  }
}
