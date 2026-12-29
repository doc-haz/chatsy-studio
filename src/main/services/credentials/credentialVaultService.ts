import { createHash, randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { and, eq } from 'drizzle-orm'
import { safeStorage } from 'electron'

import { application } from '@application'
import { agentProviderTable } from '@data/db/schemas/agentProvider'
import { pluginSecretTable } from '@data/db/schemas/pluginStorage'
import { preferenceTable } from '@data/db/schemas/preference'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { loggerService } from '@logger'
import { resetMcpOAuthStorageCaches } from '@main/ai/mcp/oauth/storage'
import { resetTasteRuntime } from '@main/features/taste'
import { DefaultPreferences } from '@shared/data/preference/preferenceSchemas'
import type { ApiKeyEntry, AuthConfig } from '@shared/data/types/provider'

import { CREDENTIAL_SCOPES } from './credentialScopes'
import { credentialVault, type AutoLockMinutes } from './credentialVault'
import {
  decodePreferenceValue,
  encodePreferenceValue,
  isLegacyPlaintextPreferenceValue,
  isSealedPreferenceValue,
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
import {
  CredentialVaultError,
  decryptCredentialBackup,
  encryptCredentialBackup,
  isVaultToken,
  isValidCredentialBackup,
  isValidVaultFile,
  unlockVaultFile
} from './vaultCore'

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
      if (!isLegacyPlaintextPreferenceValue(preference.key, preference.value)) continue
      const encoded = encodePreferenceValue(preference.key, preference.value)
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
  return credentialVault.withActivity(async () => {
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
  })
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

export async function initializeCredentialVault(
  password: string,
  options: { generateRecoveryKey?: boolean } = {}
): Promise<{
  status: ReturnType<typeof credentialVault.getPublicStatus>
  migration: MigrationSummary
  recoveryKey?: string
}> {
  return credentialVault.withActivity(async () => {
    const previousPreferences = captureSensitivePreferenceSnapshot()
    const result = credentialVault.initialize(password, options)
    const migration = await migrateLegacyCredentialStorage()
    await notifyPreferencesChanged(previousPreferences)
    return {
      status: credentialVault.getPublicStatus(),
      migration,
      ...(result.recoveryKey ? { recoveryKey: result.recoveryKey } : {})
    }
  })
}

export async function unlockCredentialVault(password: string): Promise<{
  status: ReturnType<typeof credentialVault.getPublicStatus>
  migration: MigrationSummary
}> {
  return credentialVault.withActivity(async () => {
    const previousPreferences = captureSensitivePreferenceSnapshot()
    credentialVault.unlock(password)
    const migration = await migrateLegacyCredentialStorage()
    await notifyPreferencesChanged(previousPreferences)
    return { status: credentialVault.getPublicStatus(), migration }
  })
}

export async function lockCredentialVault(): Promise<ReturnType<typeof credentialVault.getPublicStatus>> {
  const previousPreferences = captureSensitivePreferenceSnapshot()
  const status = credentialVault.lock()
  await notifyPreferencesChanged(previousPreferences)
  return status
}

export function changeCredentialVaultPassword(
  currentPassword: string,
  newPassword: string
): ReturnType<typeof credentialVault.getPublicStatus> {
  return credentialVault.changePassword(currentPassword, newPassword)
}

export function generateCredentialVaultRecoveryKey(currentPassword: string): {
  status: ReturnType<typeof credentialVault.getPublicStatus>
  recoveryKey: string
} {
  return credentialVault.generateRecoveryKey(currentPassword)
}

export async function recoverCredentialVaultWithRecoveryKey(
  recoveryKey: string,
  newPassword: string
): Promise<{
  status: ReturnType<typeof credentialVault.getPublicStatus>
  migration: MigrationSummary
}> {
  return credentialVault.withActivity(async () => {
    const previousPreferences = captureSensitivePreferenceSnapshot()
    credentialVault.recoverWithRecoveryKey(recoveryKey, newPassword)
    const migration = await migrateLegacyCredentialStorage()
    await notifyPreferencesChanged(previousPreferences)
    return { status: credentialVault.getPublicStatus(), migration }
  })
}

export function setCredentialVaultAutoLockMinutes(
  autoLockMinutes: AutoLockMinutes
): ReturnType<typeof credentialVault.getPublicStatus> {
  return credentialVault.setAutoLockMinutes(autoLockMinutes)
}

export function touchCredentialVaultActivity(): void {
  credentialVault.touchActivity()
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
      return { key: row.key, value: decodePreferenceValue(row.key, row.value, fallback) }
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
  return credentialVault.withActivity(() => exportEncryptedCredentialBackupUnlocked(backupPassword))
}

async function exportEncryptedCredentialBackupUnlocked(backupPassword: string): Promise<CredentialBackupSummary> {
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
  return credentialVault.withActivity(() => importEncryptedCredentialBackupUnlocked(fileName, backupPassword))
}

async function importEncryptedCredentialBackupUnlocked(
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
      tx.update(preferenceTable)
        .set({ value: encodePreferenceValue(preference.key, preference.value) })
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

export const VAULT_RESET_CONFIRMATION_PHRASES = ['RESTABLECER VAULT', 'RESET VAULT'] as const

export function isValidVaultResetConfirmation(value: string): boolean {
  return typeof value === 'string' && (VAULT_RESET_CONFIRMATION_PHRASES as readonly string[]).includes(value.trim())
}

export interface VaultResetArchivedCounts {
  databaseProviders: number
  sensitivePreferences: number
  agentEnvironments: number
  pluginSecrets: number
  mcpOAuthFiles: number
  copilotTokens: number
  remoteIdentityFiles: number
  tasteFiles: number
  omittedLegacyPlaintext: number
}

export interface VaultResetResult {
  status: ReturnType<typeof credentialVault.getPublicStatus>
  recoveryKey: string
  snapshotId: string
  archived: VaultResetArchivedCounts
}

export interface VaultResetDatabaseSecretsV1 {
  readonly format: 'chatsy-vault-reset-db-secrets'
  readonly version: 1
  readonly providers: Array<{ providerId: string; apiKeys?: unknown; authConfig?: unknown }>
  readonly preferences: Array<{ key: string; value: unknown }>
  readonly agentEnvironments: Array<{ id: string; encryptedEnv: string }>
  readonly pluginSecrets: Array<{ pluginId: string; key: string; secretValue: string }>
}

export interface VaultResetManifestFileV1 {
  readonly path: string
  readonly sha256: string
  readonly bytes: number
  readonly kind:
    | 'vault'
    | 'remembered-key'
    | 'vault-settings'
    | 'taste'
    | 'database-secrets'
    | 'mcp-oauth'
    | 'copilot-token'
    | 'remote-identity'
  readonly target?: string
}

export interface VaultResetManifestV1 {
  readonly format: 'chatsy-vault-reset-snapshot'
  readonly version: 1
  readonly snapshotId: string
  readonly createdAt: string
  readonly reason: 'user-requested-vault-reset' | 'pre-restore'
  readonly source: {
    vaultVersion: number
    hasRecoveryKey: boolean
    tasteIncluded: boolean
    rememberedKeyIncluded: boolean
    vaultSettingsIncluded: boolean
    omittedLegacyPlaintext: number
  }
  readonly counts: VaultResetArchivedCounts
  readonly files: VaultResetManifestFileV1[]
}

interface VaultResetJournalV1 {
  readonly format: 'chatsy-vault-reset-journal'
  readonly version: 1
  readonly snapshotId: string
  readonly oldVaultSha256: string
  readonly createdAt: string
}

const VAULT_RESET_JOURNAL_FORMAT = 'chatsy-vault-reset-journal'
const VAULT_RESET_REMOTE_IDENTITY_KEYS = [
  'feature.remote_access.identity_file',
  'feature.remote_access.staged_identity_file',
  'feature.remote_access.identity_backup_file'
] as const
const VAULT_RESET_REMOTE_IDENTITY_CLEANUP_KEYS = [
  ...VAULT_RESET_REMOTE_IDENTITY_KEYS,
  'feature.remote_access.plain_identity_file',
  'feature.remote_access.identity_reset_file'
] as const

function sha256(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex')
}

function vaultResetRootDir(): string {
  return path.join(path.dirname(credentialVault.getPaths().vaultFile), 'vault-resets')
}

function vaultResetJournalPath(): string {
  return path.join(path.dirname(credentialVault.getPaths().vaultFile), 'vault-reset-journal.json')
}

function rememberedKeyPath(): string {
  return path.join(path.dirname(credentialVault.getPaths().vaultFile), 'remembered-key.bin')
}

function vaultSettingsPath(): string {
  return path.join(path.dirname(credentialVault.getPaths().vaultFile), 'vault-settings.json')
}

function tasteRootDir(): string {
  return path.join(application.getPath('app.userdata'), 'taste')
}

function safeRelativePath(baseDir: string, relative: string): string {
  if (!relative || path.isAbsolute(relative)) {
    throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'Ruta de respaldo inválida')
  }
  const resolved = path.resolve(baseDir, relative)
  const base = path.resolve(baseDir)
  if (resolved !== base && !resolved.startsWith(`${base}${path.sep}`)) {
    throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'Ruta de respaldo fuera del directorio permitido')
  }
  return resolved
}

function writeSnapshotFile(
  stagingDir: string,
  relativePath: string,
  data: Buffer | string,
  files: VaultResetManifestFileV1[],
  kind: VaultResetManifestFileV1['kind'],
  target?: string
): void {
  const content = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8')
  const diskPath = safeRelativePath(stagingDir, relativePath)
  fs.mkdirSync(path.dirname(diskPath), { recursive: true, mode: 0o700 })
  fs.writeFileSync(diskPath, content, { mode: 0o600 })
  files.push({
    path: relativePath,
    sha256: sha256(content),
    bytes: content.length,
    kind,
    ...(target !== undefined ? { target } : {})
  })
}

async function isEncryptedLegacySafeStorageBase64(value: string): Promise<boolean> {
  if (!value) return false
  try {
    const raw = Buffer.from(value, 'base64')
    if (raw.length === 0) return false
    return (await decryptLegacySafeStorageBuffer(raw)) !== null
  } catch {
    return false
  }
}

async function isEncryptedLegacySafeStorageBuffer(raw: Buffer): Promise<boolean> {
  if (raw.length === 0) return false
  const text = raw.toString('utf8').trim()
  if (isVaultToken(text)) return true
  return (await decryptLegacySafeStorageBuffer(raw)) !== null
}

async function collectVaultResetDatabaseSecrets(): Promise<{
  archive: VaultResetDatabaseSecretsV1
  omittedLegacyPlaintext: number
}> {
  const db = application.get('DbService').getDb()
  const providers: VaultResetDatabaseSecretsV1['providers'] = []
  let omittedLegacyPlaintext = 0

  for (const row of db.select().from(userProviderTable).all()) {
    const entry: { providerId: string; apiKeys?: unknown; authConfig?: unknown } = { providerId: row.providerId }
    let hasValue = false
    const apiKeys = row.apiKeys
    const hasApiKeys = Array.isArray(apiKeys)
      ? apiKeys.some((item) => Boolean(item && typeof item === 'object' && (item as { key?: unknown }).key))
      : Boolean(apiKeys)
    if (hasApiKeys) {
      if (isEncryptedProviderValue(apiKeys)) {
        entry.apiKeys = apiKeys
        hasValue = true
      } else {
        omittedLegacyPlaintext += 1
      }
    }
    if (row.authConfig !== null && row.authConfig !== undefined) {
      if (isEncryptedProviderValue(row.authConfig) || isSealedAuthConfig(row.authConfig)) {
        entry.authConfig = row.authConfig
        hasValue = true
      } else {
        omittedLegacyPlaintext += 1
      }
    }
    if (hasValue) providers.push(entry)
  }

  const preferences: VaultResetDatabaseSecretsV1['preferences'] = []
  for (const row of db.select().from(preferenceTable).all()) {
    if (!isSensitivePreferenceKey(row.key)) continue
    if (isSealedPreferenceValue(row.value)) {
      preferences.push({ key: row.key, value: row.value })
    } else if (isLegacyPlaintextPreferenceValue(row.key, row.value)) {
      omittedLegacyPlaintext += 1
    }
  }

  const agentEnvironments: VaultResetDatabaseSecretsV1['agentEnvironments'] = []
  for (const row of db.select().from(agentProviderTable).all()) {
    if (!row.encryptedEnv) continue
    if (isVaultToken(row.encryptedEnv) || (await isEncryptedLegacySafeStorageBase64(row.encryptedEnv))) {
      agentEnvironments.push({ id: row.id, encryptedEnv: row.encryptedEnv })
    } else {
      omittedLegacyPlaintext += 1
    }
  }

  const pluginSecrets: VaultResetDatabaseSecretsV1['pluginSecrets'] = []
  for (const row of db.select().from(pluginSecretTable).all()) {
    if (!row.secretValue) continue
    if (isVaultToken(row.secretValue)) {
      pluginSecrets.push({ pluginId: row.pluginId, key: row.key, secretValue: row.secretValue })
    } else {
      omittedLegacyPlaintext += 1
    }
  }

  return {
    archive: {
      format: 'chatsy-vault-reset-db-secrets',
      version: 1,
      providers,
      preferences,
      agentEnvironments,
      pluginSecrets
    },
    omittedLegacyPlaintext
  }
}

async function createVaultResetSnapshot(
  reason: VaultResetManifestV1['reason']
): Promise<{ manifest: VaultResetManifestV1; directory: string; vaultSha256: string }> {
  const paths = credentialVault.getPaths()
  if (!fs.existsSync(paths.vaultFile)) {
    throw new CredentialVaultError('VAULT_UNINITIALIZED', 'No existe un Credential Vault para restablecer')
  }
  const vaultRaw = fs.readFileSync(paths.vaultFile, 'utf8')
  let parsedVault: unknown
  try {
    parsedVault = JSON.parse(vaultRaw)
  } catch {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El Credential Vault actual no es JSON válido')
  }
  if (!isValidVaultFile(parsedVault)) {
    throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El Credential Vault actual no es válido')
  }

  const root = vaultResetRootDir()
  fs.mkdirSync(root, { recursive: true, mode: 0o700 })
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z')
  let snapshotId = `vault-reset-${stamp}-${randomBytes(4).toString('hex')}`
  let stagingDir = path.join(root, `.tmp-${snapshotId}`)
  let finalDir = path.join(root, snapshotId)
  for (let attempt = 0; attempt < 5 && fs.existsSync(finalDir); attempt += 1) {
    snapshotId = `vault-reset-${stamp}-${randomBytes(4).toString('hex')}`
    stagingDir = path.join(root, `.tmp-${snapshotId}`)
    finalDir = path.join(root, snapshotId)
  }
  if (fs.existsSync(finalDir)) {
    throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'No se pudo reservar un identificador de respaldo')
  }
  fs.mkdirSync(stagingDir, { recursive: false, mode: 0o700 })

  const files: VaultResetManifestFileV1[] = []
  const counts: VaultResetArchivedCounts = {
    databaseProviders: 0,
    sensitivePreferences: 0,
    agentEnvironments: 0,
    pluginSecrets: 0,
    mcpOAuthFiles: 0,
    copilotTokens: 0,
    remoteIdentityFiles: 0,
    tasteFiles: 0,
    omittedLegacyPlaintext: 0
  }

  try {
    writeSnapshotFile(stagingDir, 'vault/vault.json', vaultRaw, files, 'vault')
    if (fs.existsSync(rememberedKeyPath())) {
      writeSnapshotFile(
        stagingDir,
        'vault/remembered-key.bin',
        fs.readFileSync(rememberedKeyPath()),
        files,
        'remembered-key'
      )
    }
    if (fs.existsSync(vaultSettingsPath())) {
      writeSnapshotFile(
        stagingDir,
        'vault/vault-settings.json',
        fs.readFileSync(vaultSettingsPath()),
        files,
        'vault-settings'
      )
    }

    const dbSecrets = await collectVaultResetDatabaseSecrets()
    counts.databaseProviders = dbSecrets.archive.providers.length
    counts.sensitivePreferences = dbSecrets.archive.preferences.length
    counts.agentEnvironments = dbSecrets.archive.agentEnvironments.length
    counts.pluginSecrets = dbSecrets.archive.pluginSecrets.length
    counts.omittedLegacyPlaintext += dbSecrets.omittedLegacyPlaintext
    writeSnapshotFile(
      stagingDir,
      'data/vault-database-secrets.json',
      JSON.stringify(dbSecrets.archive, null, 2),
      files,
      'database-secrets'
    )

    const oauthDir = mcpOAuthConfigDir()
    if (oauthDir && fs.existsSync(oauthDir)) {
      for (const fileName of fs.readdirSync(oauthDir).filter((name) => name.endsWith('.json'))) {
        const filePath = path.join(oauthDir, fileName)
        try {
          if (!fs.statSync(filePath).isFile()) continue
          const rawBytes = fs.readFileSync(filePath)
          const raw = JSON.parse(rawBytes.toString('utf8')) as Record<string, unknown>
          const encryptedCredentials = raw.encryptedCredentials
          let encrypted = false
          const plaintextLegacy = Boolean(raw.clientInfo || raw.tokens || raw.codeVerifier || raw.state)
          if (typeof encryptedCredentials === 'string' && encryptedCredentials) {
            encrypted = isVaultToken(encryptedCredentials)
              ? true
              : await isEncryptedLegacySafeStorageBase64(encryptedCredentials)
          }
          if (encrypted && typeof encryptedCredentials === 'string') {
            const backupContent = {
              lastUpdated: typeof raw.lastUpdated === 'number' ? raw.lastUpdated : Date.now(),
              encryptedCredentials,
              ...(raw.discoveryState !== undefined ? { discoveryState: raw.discoveryState } : {})
            }
            writeSnapshotFile(
              stagingDir,
              `files/mcp-oauth/${fileName}`,
              JSON.stringify(backupContent, null, 2),
              files,
              'mcp-oauth',
              fileName
            )
            counts.mcpOAuthFiles += 1
          } else if (plaintextLegacy || (typeof encryptedCredentials === 'string' && encryptedCredentials)) {
            counts.omittedLegacyPlaintext += 1
          }
        } catch {
          counts.omittedLegacyPlaintext += 1
        }
      }
    }

    const copilotPaths: Array<{ label: string; target: string; filePath: string }> = []
    try {
      copilotPaths.push({
        label: 'copilot-token',
        target: 'feature.copilot.token_file',
        filePath: application.getPath('feature.copilot.token_file')
      })
    } catch {
      // optional
    }
    try {
      copilotPaths.push({
        label: 'copilot-legacy-token',
        target: 'legacy_copilot_token',
        filePath: path.join(application.getPath('app.userdata'), '.copilot_token')
      })
    } catch {
      // optional
    }
    for (const item of copilotPaths) {
      if (!fs.existsSync(item.filePath)) continue
      try {
        const raw = fs.readFileSync(item.filePath)
        if (await isEncryptedLegacySafeStorageBuffer(raw)) {
          writeSnapshotFile(stagingDir, `files/${item.label}`, raw, files, 'copilot-token', item.target)
          counts.copilotTokens += 1
        } else if (raw.toString('utf8').trim()) {
          counts.omittedLegacyPlaintext += 1
        }
      } catch {
        counts.omittedLegacyPlaintext += 1
      }
    }

    for (const key of VAULT_RESET_REMOTE_IDENTITY_KEYS) {
      try {
        const filePath = application.getPath(key)
        if (!fs.existsSync(filePath)) continue
        const raw = fs.readFileSync(filePath)
        if (await isEncryptedLegacySafeStorageBuffer(raw)) {
          writeSnapshotFile(
            stagingDir,
            `files/remote-identity/${path.basename(filePath)}`,
            raw,
            files,
            'remote-identity',
            key
          )
          counts.remoteIdentityFiles += 1
        } else if (raw.toString('utf8').trim()) {
          counts.omittedLegacyPlaintext += 1
        }
      } catch {
        counts.omittedLegacyPlaintext += 1
      }
    }

    const tasteDir = tasteRootDir()
    if (fs.existsSync(tasteDir)) {
      const walk = (dir: string, relBase: string): void => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const disk = path.join(dir, entry.name)
          const rel = relBase ? `${relBase}/${entry.name}` : entry.name
          if (entry.isDirectory()) {
            walk(disk, rel)
          } else if (entry.isFile()) {
            writeSnapshotFile(stagingDir, `taste/${rel}`, fs.readFileSync(disk), files, 'taste', rel)
            counts.tasteFiles += 1
          } else {
            throw new CredentialVaultError(
              'VAULT_RESET_SNAPSHOT_INVALID',
              'El almacén TASTE contiene un enlace simbólico no soportado'
            )
          }
        }
      }
      walk(tasteDir, '')
    }

    const manifest: VaultResetManifestV1 = {
      format: 'chatsy-vault-reset-snapshot',
      version: 1,
      snapshotId,
      createdAt: new Date().toISOString(),
      reason,
      source: {
        vaultVersion: parsedVault.version,
        hasRecoveryKey: 'recovery' in parsedVault && Boolean(parsedVault.recovery),
        tasteIncluded: counts.tasteFiles > 0,
        rememberedKeyIncluded: files.some((file) => file.kind === 'remembered-key'),
        vaultSettingsIncluded: files.some((file) => file.kind === 'vault-settings'),
        omittedLegacyPlaintext: counts.omittedLegacyPlaintext
      },
      counts,
      files
    }
    const manifestPath = path.join(stagingDir, 'manifest.json')
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 })
    const fd = fs.openSync(manifestPath, 'r+')
    try {
      try {
        fs.fsyncSync(fd)
      } catch {
        // fsync may be unsupported or denied on read-only-like Windows handles; rename remains atomic.
      }
    } finally {
      fs.closeSync(fd)
    }
    fs.renameSync(stagingDir, finalDir)
    return { manifest, directory: finalDir, vaultSha256: sha256(vaultRaw) }
  } catch (error) {
    try {
      fs.rmSync(stagingDir, { recursive: true, force: true })
    } catch {
      // best effort cleanup of incomplete staging snapshot
    }
    throw error
  }
}

function isVaultResetManifest(value: unknown): value is VaultResetManifestV1 {
  if (!value || typeof value !== 'object') return false
  const manifest = value as Partial<VaultResetManifestV1>
  return (
    manifest.format === 'chatsy-vault-reset-snapshot' &&
    manifest.version === 1 &&
    typeof manifest.snapshotId === 'string' &&
    Array.isArray(manifest.files) &&
    Boolean(manifest.counts)
  )
}

function verifyVaultResetSnapshot(snapshotId: string): { manifest: VaultResetManifestV1; directory: string } {
  if (!snapshotId || path.basename(snapshotId) !== snapshotId || snapshotId.startsWith('.')) {
    throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'Identificador de respaldo inválido')
  }
  const directory = path.join(vaultResetRootDir(), snapshotId)
  const manifestPath = path.join(directory, 'manifest.json')
  if (!fs.existsSync(manifestPath)) {
    throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'El respaldo de restablecimiento no existe')
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  } catch {
    throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'El manifiesto del respaldo no es JSON válido')
  }
  if (!isVaultResetManifest(parsed) || parsed.snapshotId !== snapshotId) {
    throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'El manifiesto del respaldo no es válido')
  }
  for (const file of parsed.files) {
    const filePath = safeRelativePath(directory, file.path)
    if (!fs.existsSync(filePath)) {
      throw new CredentialVaultError(
        'VAULT_RESET_SNAPSHOT_INVALID',
        'Falta un archivo del respaldo de restablecimiento'
      )
    }
    const raw = fs.readFileSync(filePath)
    if (raw.length !== file.bytes || sha256(raw) !== file.sha256) {
      throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'Integridad inválida en un archivo del respaldo')
    }
  }
  return { manifest: parsed, directory }
}

function readVaultResetFile(
  manifest: VaultResetManifestV1,
  directory: string,
  kind: VaultResetManifestFileV1['kind']
): Buffer | null {
  const entry = manifest.files.find((file) => file.kind === kind)
  if (!entry) return null
  return fs.readFileSync(safeRelativePath(directory, entry.path))
}

function invalidateRemoteAccessRuntime(): void {
  try {
    const service = application.getExisting?.('RemoteAccessService') as
      | { invalidateForVaultReset?: () => void }
      | undefined
    if (service && typeof service.invalidateForVaultReset === 'function') {
      service.invalidateForVaultReset()
    }
  } catch (error) {
    logger.debug('Remote access runtime invalidation skipped', { error })
  }
}

function clearActiveVaultDependentData(): {
  providers: number
  preferences: number
  agentEnvironments: number
  pluginSecrets: number
  mcpOAuthFiles: number
  copilotFiles: number
  remoteIdentityFiles: number
  tasteRemoved: boolean
  rememberedKeyRemoved: boolean
} {
  const result = {
    providers: 0,
    preferences: 0,
    agentEnvironments: 0,
    pluginSecrets: 0,
    mcpOAuthFiles: 0,
    copilotFiles: 0,
    remoteIdentityFiles: 0,
    tasteRemoved: false,
    rememberedKeyRemoved: false
  }
  const dbService = application.get('DbService')
  dbService.withWriteTx((tx) => {
    const providers = tx.select().from(userProviderTable).all()
    for (const provider of providers) {
      const hasKeys = Array.isArray(provider.apiKeys) ? provider.apiKeys.length > 0 : Boolean(provider.apiKeys)
      if (hasKeys || provider.authConfig !== null) {
        tx.update(userProviderTable)
          .set({ apiKeys: [], authConfig: null })
          .where(eq(userProviderTable.providerId, provider.providerId))
          .run()
        result.providers += 1
      }
    }
    const preferences = tx.select().from(preferenceTable).all()
    for (const preference of preferences) {
      if (!isSensitivePreferenceKey(preference.key)) continue
      const fallback = DefaultPreferences.default[preference.key as keyof typeof DefaultPreferences.default]
      tx.update(preferenceTable).set({ value: fallback }).where(eq(preferenceTable.key, preference.key)).run()
      result.preferences += 1
    }
    const agentProviders = tx.select().from(agentProviderTable).all()
    for (const provider of agentProviders) {
      if (provider.encryptedEnv === null || provider.encryptedEnv === undefined) continue
      tx.update(agentProviderTable).set({ encryptedEnv: null }).where(eq(agentProviderTable.id, provider.id)).run()
      result.agentEnvironments += 1
    }
    const pluginSecrets = tx.select().from(pluginSecretTable).all()
    if (pluginSecrets.length > 0) {
      tx.delete(pluginSecretTable).run()
      result.pluginSecrets = pluginSecrets.length
    }
  })

  if (fs.existsSync(rememberedKeyPath())) {
    fs.rmSync(rememberedKeyPath(), { force: true })
    result.rememberedKeyRemoved = true
  }
  const tasteDir = tasteRootDir()
  if (fs.existsSync(tasteDir)) {
    fs.rmSync(tasteDir, { recursive: true, force: true })
    result.tasteRemoved = true
  }
  const oauthDir = mcpOAuthConfigDir()
  if (oauthDir && fs.existsSync(oauthDir)) {
    for (const fileName of fs.readdirSync(oauthDir).filter((name) => name.endsWith('.json'))) {
      const filePath = path.join(oauthDir, fileName)
      try {
        const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>
        const sanitized: Record<string, unknown> = { lastUpdated: Date.now() }
        if (raw.discoveryState !== undefined) sanitized.discoveryState = raw.discoveryState
        atomicWriteSync(filePath, JSON.stringify(sanitized, null, 2))
        result.mcpOAuthFiles += 1
      } catch {
        try {
          fs.rmSync(filePath, { force: true })
        } catch {
          // keep fail-closed: unreadable file is left for operator review
        }
      }
    }
  }
  for (const target of ['feature.copilot.token_file', 'legacy_copilot_token'] as const) {
    try {
      const filePath =
        target === 'feature.copilot.token_file'
          ? application.getPath('feature.copilot.token_file')
          : path.join(application.getPath('app.userdata'), '.copilot_token')
      if (fs.existsSync(filePath)) {
        fs.rmSync(filePath, { force: true })
        result.copilotFiles += 1
      }
    } catch {
      // optional path
    }
  }
  for (const key of VAULT_RESET_REMOTE_IDENTITY_CLEANUP_KEYS) {
    try {
      const filePath = application.getPath(key)
      if (fs.existsSync(filePath)) {
        fs.rmSync(filePath, { force: true })
        result.remoteIdentityFiles += 1
      }
    } catch {
      // optional path
    }
  }
  resetMcpOAuthStorageCaches()
  resetTasteRuntime()
  invalidateRemoteAccessRuntime()
  return result
}

function readDatabaseSecretsFromSnapshot(
  manifest: VaultResetManifestV1,
  directory: string
): VaultResetDatabaseSecretsV1 {
  const raw = readVaultResetFile(manifest, directory, 'database-secrets')
  if (!raw) {
    return {
      format: 'chatsy-vault-reset-db-secrets',
      version: 1,
      providers: [],
      preferences: [],
      agentEnvironments: [],
      pluginSecrets: []
    }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw.toString('utf8'))
  } catch {
    throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'Los secretos del respaldo no son JSON válido')
  }
  const archive = parsed as Partial<VaultResetDatabaseSecretsV1>
  if (
    archive.format !== 'chatsy-vault-reset-db-secrets' ||
    archive.version !== 1 ||
    !Array.isArray(archive.providers) ||
    !Array.isArray(archive.preferences) ||
    !Array.isArray(archive.agentEnvironments) ||
    !Array.isArray(archive.pluginSecrets)
  ) {
    throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'Los secretos del respaldo no son válidos')
  }
  return archive as VaultResetDatabaseSecretsV1
}

function restoreDatabaseSecrets(archive: VaultResetDatabaseSecretsV1): {
  providers: number
  preferences: number
  agentEnvironments: number
  pluginSecrets: number
} {
  const counts = { providers: 0, preferences: 0, agentEnvironments: 0, pluginSecrets: 0 }
  const dbService = application.get('DbService')
  dbService.withWriteTx((tx) => {
    for (const provider of archive.providers) {
      const existing = tx
        .select({ providerId: userProviderTable.providerId })
        .from(userProviderTable)
        .where(eq(userProviderTable.providerId, provider.providerId))
        .get()
      if (!existing) continue
      const updates: Partial<typeof userProviderTable.$inferInsert> = {}
      if (provider.apiKeys !== undefined) updates.apiKeys = provider.apiKeys as ApiKeyEntry[]
      if (provider.authConfig !== undefined) updates.authConfig = provider.authConfig as AuthConfig | null
      if (Object.keys(updates).length === 0) continue
      tx.update(userProviderTable).set(updates).where(eq(userProviderTable.providerId, provider.providerId)).run()
      counts.providers += 1
    }
    for (const preference of archive.preferences) {
      if (!isSensitivePreferenceKey(preference.key)) continue
      const existing = tx
        .select({ key: preferenceTable.key })
        .from(preferenceTable)
        .where(eq(preferenceTable.key, preference.key))
        .get()
      if (!existing) continue
      tx.update(preferenceTable).set({ value: preference.value }).where(eq(preferenceTable.key, preference.key)).run()
      counts.preferences += 1
    }
    for (const agent of archive.agentEnvironments) {
      const existing = tx
        .select({ id: agentProviderTable.id })
        .from(agentProviderTable)
        .where(eq(agentProviderTable.id, agent.id))
        .get()
      if (!existing) continue
      tx.update(agentProviderTable)
        .set({ encryptedEnv: agent.encryptedEnv })
        .where(eq(agentProviderTable.id, agent.id))
        .run()
      counts.agentEnvironments += 1
    }
    for (const secret of archive.pluginSecrets) {
      const now = Date.now()
      tx.insert(pluginSecretTable)
        .values({
          pluginId: secret.pluginId,
          key: secret.key,
          secretValue: secret.secretValue,
          createdAt: now,
          updatedAt: now
        })
        .onConflictDoUpdate({
          target: [pluginSecretTable.pluginId, pluginSecretTable.key],
          set: { secretValue: secret.secretValue, updatedAt: now }
        })
        .run()
      counts.pluginSecrets += 1
    }
  })
  return counts
}

function restoreFileArtifacts(
  manifest: VaultResetManifestV1,
  directory: string
): {
  mcpOAuthFiles: number
  copilotFiles: number
  remoteIdentityFiles: number
  tasteFiles: number
} {
  const counts = { mcpOAuthFiles: 0, copilotFiles: 0, remoteIdentityFiles: 0, tasteFiles: 0 }
  const oauthDir = mcpOAuthConfigDir()
  const tasteDir = tasteRootDir()
  for (const file of manifest.files) {
    if (
      file.kind !== 'mcp-oauth' &&
      file.kind !== 'copilot-token' &&
      file.kind !== 'remote-identity' &&
      file.kind !== 'taste'
    ) {
      continue
    }
    const raw = fs.readFileSync(safeRelativePath(directory, file.path))
    if (file.kind === 'mcp-oauth' && file.target && oauthDir && path.basename(file.target) === file.target) {
      atomicWriteSync(path.join(oauthDir, file.target), raw)
      counts.mcpOAuthFiles += 1
    } else if (file.kind === 'copilot-token' && file.target) {
      try {
        const target =
          file.target === 'feature.copilot.token_file'
            ? application.getPath('feature.copilot.token_file')
            : path.join(application.getPath('app.userdata'), '.copilot_token')
        atomicWriteSync(target, raw)
        counts.copilotFiles += 1
      } catch {
        // optional target
      }
    } else if (file.kind === 'remote-identity' && file.target) {
      try {
        atomicWriteSync(application.getPath(file.target as Parameters<typeof application.getPath>[0]), raw)
        counts.remoteIdentityFiles += 1
      } catch {
        // optional target
      }
    } else if (file.kind === 'taste' && file.target) {
      atomicWriteSync(safeRelativePath(tasteDir, file.target), raw)
      counts.tasteFiles += 1
    }
  }
  return counts
}

function writeVaultResetJournal(snapshotId: string, oldVaultSha256: string): void {
  const journal: VaultResetJournalV1 = {
    format: VAULT_RESET_JOURNAL_FORMAT,
    version: 1,
    snapshotId,
    oldVaultSha256,
    createdAt: new Date().toISOString()
  }
  atomicWriteSync(vaultResetJournalPath(), JSON.stringify(journal, null, 2))
}

function readVaultResetJournal(): VaultResetJournalV1 | null {
  const filePath = vaultResetJournalPath()
  if (!fs.existsSync(filePath)) return null
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<VaultResetJournalV1>
    if (
      parsed.format !== VAULT_RESET_JOURNAL_FORMAT ||
      parsed.version !== 1 ||
      typeof parsed.snapshotId !== 'string' ||
      typeof parsed.oldVaultSha256 !== 'string'
    ) {
      return null
    }
    return parsed as VaultResetJournalV1
  } catch {
    return null
  }
}

export async function resetCredentialVault(newPassword: string, confirmation: string): Promise<VaultResetResult> {
  if (!isValidVaultResetConfirmation(confirmation)) {
    throw new CredentialVaultError(
      'VAULT_RESET_CONFIRMATION_INVALID',
      'La frase de confirmación para restablecer el almacén no coincide'
    )
  }
  await recoverPendingVaultReset().catch((error) => {
    logger.warn('Previous vault reset recovery failed before new reset', error as Error)
  })
  const release = credentialVault.beginResetExclusive()
  let installed = false
  let snapshotId = ''
  try {
    const previousPreferences = captureSensitivePreferenceSnapshot()
    resetTasteRuntime()
    const snapshot = await createVaultResetSnapshot('user-requested-vault-reset')
    snapshotId = snapshot.manifest.snapshotId
    writeVaultResetJournal(snapshotId, snapshot.vaultSha256)

    let installedResult: ReturnType<typeof credentialVault.installResetVault>
    try {
      installedResult = credentialVault.installResetVault(newPassword)
      installed = true
    } catch (error) {
      try {
        fs.rmSync(vaultResetJournalPath(), { force: true })
      } catch {
        // keep original failure
      }
      throw error
    }

    const cleanup = clearActiveVaultDependentData()
    resetTasteRuntime()
    await notifyPreferencesChanged(previousPreferences)
    fs.rmSync(vaultResetJournalPath(), { force: true })
    logger.info('Credential vault reset completed', {
      snapshotId,
      archivedTasteFiles: snapshot.manifest.counts.tasteFiles,
      clearedProviders: cleanup.providers,
      clearedMcpOAuthFiles: cleanup.mcpOAuthFiles
    })
    return {
      status: credentialVault.getPublicStatus(),
      recoveryKey: installedResult.recoveryKey,
      snapshotId,
      archived: snapshot.manifest.counts
    }
  } catch (error) {
    if (installed) {
      logger.error('Credential vault reset completed with cleanup pending; startup recovery required', {
        snapshotId,
        error: error instanceof Error ? error.message : String(error)
      })
    }
    throw error
  } finally {
    release()
  }
}

export async function recoverPendingVaultReset(): Promise<{
  recovered: boolean
  snapshotId?: string
  phase?: 'not-applied' | 'cleanup-completed'
}> {
  const journal = readVaultResetJournal()
  if (!journal) return { recovered: false }
  const { manifest } = verifyVaultResetSnapshot(journal.snapshotId)
  const vaultPath = credentialVault.getPaths().vaultFile
  if (fs.existsSync(vaultPath)) {
    const currentSha = sha256(fs.readFileSync(vaultPath))
    if (currentSha === journal.oldVaultSha256) {
      fs.rmSync(vaultResetJournalPath(), { force: true })
      return { recovered: false, snapshotId: journal.snapshotId, phase: 'not-applied' }
    }
    let currentValid = false
    try {
      currentValid = isValidVaultFile(JSON.parse(fs.readFileSync(vaultPath, 'utf8')))
    } catch {
      currentValid = false
    }
    if (!currentValid) {
      throw new CredentialVaultError(
        'VAULT_RESET_SNAPSHOT_INVALID',
        'El Vault activo está incompleto tras una interrupción'
      )
    }
  }
  const previousPreferences = captureSensitivePreferenceSnapshot()
  const cleanup = clearActiveVaultDependentData()
  resetTasteRuntime()
  await notifyPreferencesChanged(previousPreferences)
  fs.rmSync(vaultResetJournalPath(), { force: true })
  logger.info('Pending credential vault reset cleanup recovered', {
    snapshotId: journal.snapshotId,
    archivedTasteFiles: manifest.counts.tasteFiles,
    clearedProviders: cleanup.providers
  })
  return { recovered: true, snapshotId: journal.snapshotId, phase: 'cleanup-completed' }
}

export function listCredentialVaultResetSnapshots(): Array<{
  snapshotId: string
  createdAt: string
  reason: string
  counts: VaultResetArchivedCounts
}> {
  const root = vaultResetRootDir()
  if (!fs.existsSync(root)) return []
  const entries: Array<{ snapshotId: string; createdAt: string; reason: string; counts: VaultResetArchivedCounts }> = []
  for (const name of fs.readdirSync(root)) {
    if (name.startsWith('.')) continue
    try {
      const { manifest } = verifyVaultResetSnapshot(name)
      entries.push({
        snapshotId: manifest.snapshotId,
        createdAt: manifest.createdAt,
        reason: manifest.reason,
        counts: manifest.counts
      })
    } catch {
      // Skip invalid snapshots from listing; they remain untouched on disk.
    }
  }
  return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function restoreCredentialVaultResetSnapshot(
  snapshotId: string,
  oldPassword: string
): Promise<{
  status: ReturnType<typeof credentialVault.getPublicStatus>
  restoredAt: string
  snapshotId: string
  preRestoreSnapshotId: string
  restored: {
    providers: number
    preferences: number
    agentEnvironments: number
    pluginSecrets: number
    mcpOAuthFiles: number
    copilotFiles: number
    remoteIdentityFiles: number
    tasteFiles: number
  }
}> {
  const { manifest, directory } = verifyVaultResetSnapshot(snapshotId)
  const oldVaultRaw = readVaultResetFile(manifest, directory, 'vault')
  if (!oldVaultRaw) {
    throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'El respaldo no contiene el Vault anterior')
  }
  const oldVaultText = oldVaultRaw.toString('utf8')
  let oldVaultParsed: unknown
  try {
    oldVaultParsed = JSON.parse(oldVaultText)
  } catch {
    throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'El Vault del respaldo no es JSON válido')
  }
  if (!isValidVaultFile(oldVaultParsed)) {
    throw new CredentialVaultError('VAULT_RESET_SNAPSHOT_INVALID', 'El Vault del respaldo no es válido')
  }
  let verifiedDek: Buffer | null = null
  try {
    verifiedDek = unlockVaultFile(oldVaultParsed, oldPassword)
  } catch {
    throw new CredentialVaultError('VAULT_INVALID_PASSWORD', 'La contraseña original del Vault anterior no es válida')
  } finally {
    verifiedDek?.fill(0)
  }
  const archive = readDatabaseSecretsFromSnapshot(manifest, directory)
  const release = credentialVault.beginResetExclusive()
  try {
    const previousPreferences = captureSensitivePreferenceSnapshot()
    resetTasteRuntime()
    let preRestoreSnapshotId = ''
    if (fs.existsSync(credentialVault.getPaths().vaultFile)) {
      const preSnapshot = await createVaultResetSnapshot('pre-restore')
      preRestoreSnapshotId = preSnapshot.manifest.snapshotId
    }
    clearActiveVaultDependentData()
    const status = credentialVault.installRestoredVaultFromSnapshot(oldVaultText)
    const dbRestored = restoreDatabaseSecrets(archive)
    const filesRestored = restoreFileArtifacts(manifest, directory)
    resetMcpOAuthStorageCaches()
    resetTasteRuntime()
    invalidateRemoteAccessRuntime()
    await notifyPreferencesChanged(previousPreferences)
    fs.rmSync(vaultResetJournalPath(), { force: true })
    logger.info('Credential vault restored from reset snapshot', {
      snapshotId,
      preRestoreSnapshotId,
      restoredProviders: dbRestored.providers,
      restoredTasteFiles: filesRestored.tasteFiles
    })
    return {
      status,
      restoredAt: new Date().toISOString(),
      snapshotId,
      preRestoreSnapshotId,
      restored: { ...dbRestored, ...filesRestored }
    }
  } finally {
    release()
  }
}
