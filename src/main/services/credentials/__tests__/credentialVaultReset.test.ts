import { createCipheriv, randomBytes, scryptSync } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { resolve } from 'node:path'

import { setupTestDatabase } from '@test-helpers/db'
import { MockMainCacheServiceUtils } from '@test-mocks/main/CacheService'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { application } from '@application'
import { agentProviderTable } from '@data/db/schemas/agentProvider'
import { pluginSecretTable } from '@data/db/schemas/pluginStorage'
import { preferenceTable } from '@data/db/schemas/preference'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { providerRegistryService } from '@data/services/ProviderRegistryService'
import { generateOrderKeyBetween } from '@data/services/utils/orderKey'
import { createVaultPort, executeTasteMemoryTurn, TasteService } from '@main/features/taste'
import { CREDENTIAL_SCOPES } from '@main/services/credentials/credentialScopes'
import { credentialVault } from '@main/services/credentials/credentialVault'
import {
  exportEncryptedCredentialBackup,
  importEncryptedCredentialBackup,
  initializeCredentialVault,
  listCredentialVaultResetSnapshots,
  lockCredentialVault,
  recoverCredentialVaultWithRecoveryKey,
  recoverPendingVaultReset,
  resetCredentialVault,
  restoreCredentialVaultResetSnapshot,
  unlockCredentialVault
} from '@main/services/credentials/credentialVaultService'
import { decodePreferenceValue, encodePreferenceValue } from '@main/services/credentials/preferenceSecrets'
import {
  decodeProviderApiKeys,
  encodeProviderApiKeys,
  encodeProviderAuthConfig
} from '@main/services/credentials/providerSecrets'
import { VAULT_AAD_WRAP_V1, type VaultFileV1 } from '@main/services/credentials/vaultCore'

vi.mock('@main/utils/appEdition', () => ({ getAppEdition: () => 'global' }))

const OLD_PASSWORD = 'old master password 001'
const NEW_PASSWORD = 'new master password 002'
const THIRD_PASSWORD = 'third master password 003'
const CONFIRM = 'RESTABLECER VAULT'
const TRANSFER_PASSWORD = 'transfer password 123'
const BACKUP_PASSWORD = 'backup password 123456'

function legacyVaultFile(password: string): { file: VaultFileV1; dek: Buffer } {
  const salt = randomBytes(16)
  const kdf = {
    name: 'scrypt' as const,
    salt: salt.toString('base64'),
    N: 32768,
    r: 8,
    p: 1,
    keyLength: 32
  }
  const kek = scryptSync(password, salt, kdf.keyLength, {
    N: kdf.N,
    r: kdf.r,
    p: kdf.p,
    maxmem: 64 * 1024 * 1024
  })
  const dek = randomBytes(32)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', kek, iv)
  cipher.setAAD(Buffer.from(VAULT_AAD_WRAP_V1, 'utf8'))
  const data = Buffer.concat([cipher.update(dek), cipher.final()])
  const tag = cipher.getAuthTag()
  kek.fill(0)
  const timestamp = new Date('2026-01-01T00:00:00.000Z').toISOString()
  return {
    file: {
      version: 1,
      cipher: 'aes-256-gcm',
      kdf,
      wrappedKey: { iv: iv.toString('base64'), tag: tag.toString('base64'), data: data.toString('base64') },
      createdAt: timestamp,
      updatedAt: timestamp,
      generation: 1
    },
    dek
  }
}

describe('CS-FINAL-004 selective credential vault reset', () => {
  const dbh = setupTestDatabase()
  let tempDir: string
  let profileDir: string
  let credentialsDir: string

  function configurePaths(root: string) {
    profileDir = path.join(root, 'profile')
    credentialsDir = path.join(root, 'credentials')
    fs.mkdirSync(profileDir, { recursive: true })
    fs.mkdirSync(credentialsDir, { recursive: true })
    fs.mkdirSync(path.join(root, 'mcp-oauth'), { recursive: true })
    fs.mkdirSync(path.join(root, 'remote'), { recursive: true })
    vi.mocked(application.getPath).mockImplementation((key: string, filename?: string) => {
      if (key === 'feature.provider_registry.data' && filename) {
        return resolve('packages/provider-registry/data', filename)
      }
      if (key === 'app.userdata') return profileDir
      if (key === 'feature.mcp.oauth') return path.join(root, 'mcp-oauth')
      if (key === 'feature.copilot.token_file') return path.join(root, 'copilot.token')
      if (key.startsWith('feature.remote_access.')) return path.join(root, 'remote', key)
      return filename ? path.join(root, 'mock', key, filename) : path.join(root, 'mock', key)
    })
    credentialVault.configureForTesting({
      vaultFile: path.join(credentialsDir, 'vault.json'),
      backupDir: path.join(credentialsDir, 'backups')
    })
  }

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy vault reset '))
    configurePaths(tempDir)
    providerRegistryService.clearCache()
    MockMainCacheServiceUtils.resetMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    credentialVault.configureForTesting(null)
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  async function seedVaultAndSecrets() {
    const initialized = await initializeCredentialVault(OLD_PASSWORD, { generateRecoveryKey: true })
    expect(initialized.status.status).toBe('unlocked')

    await dbh.db.insert(userProviderTable).values({
      providerId: 'openai',
      name: 'OpenAI',
      orderKey: generateOrderKeyBetween(null, null),
      apiKeys: encodeProviderApiKeys('openai', [
        { id: 'qa-key', key: 'sk-reset-secret', label: 'QA', isEnabled: true }
      ]) as never,
      authConfig: encodeProviderAuthConfig('openai', { type: 'api-key' }) as never
    })
    await dbh.db.insert(preferenceTable).values([
      {
        scope: 'default',
        key: 'data.backup.webdav.pass',
        value: encodePreferenceValue('data.backup.webdav.pass', 'super-secret-pass')
      },
      { scope: 'default', key: 'ui.theme_mode', value: 'dark' }
    ])
    await dbh.db.insert(agentProviderTable).values({
      id: 'agent-provider-reset',
      executable: 'mock-cli',
      encryptedEnv: credentialVault.sealToken('{"MOCK_TOKEN":"agent-secret"}', CREDENTIAL_SCOPES.localAgentEnvironment)
    })
    await dbh.db.insert(pluginSecretTable).values({
      pluginId: 'qa-plugin',
      key: 'token',
      secretValue: credentialVault.sealToken('plugin-secret', CREDENTIAL_SCOPES.pluginSecret('qa-plugin', 'token')),
      createdAt: Date.now(),
      updatedAt: Date.now()
    })

    const oauthDir = path.join(tempDir, 'mcp-oauth')
    const oauthFile = 'qa-oauth.json'
    fs.writeFileSync(
      path.join(oauthDir, oauthFile),
      JSON.stringify({
        lastUpdated: 1,
        encryptedCredentials: credentialVault.sealToken(
          JSON.stringify({ clientInfo: { client_secret: 'mcp-secret' } }),
          CREDENTIAL_SCOPES.mcpOAuthFile(oauthFile)
        ),
        discoveryState: { issuer: 'https://example.invalid' }
      })
    )
    fs.writeFileSync(
      path.join(tempDir, 'copilot.token'),
      credentialVault.sealToken('copilot-secret', CREDENTIAL_SCOPES.copilotToken)
    )
    fs.writeFileSync(
      path.join(tempDir, 'remote', 'feature.remote_access.identity_file'),
      credentialVault.sealToken('remote-secret', CREDENTIAL_SCOPES.remoteIdentity)
    )
    fs.writeFileSync(path.join(credentialsDir, 'remembered-key.bin'), 'synthetic-remembered-key-bytes')
    fs.writeFileSync(
      path.join(credentialsDir, 'vault-settings.json'),
      JSON.stringify({ version: 1, autoLockMinutes: 30 })
    )

    const vaultPort = createVaultPort(credentialVault)
    const taste = new TasteService({
      rootDir: profileDir,
      vaultPort,
      enabled: true,
      features: { learning: true, registry: false }
    })
    taste.open()
    executeTasteMemoryTurn({
      text: 'Recuerda que vivo en Saltillo',
      enabled: true,
      autoLearnEnabled: false,
      getService: () => taste
    })
    const envelope = taste.exportEnvelope(TRANSFER_PASSWORD)
    taste.close()

    const backup = await exportEncryptedCredentialBackup(BACKUP_PASSWORD)
    return { backup, envelope }
  }

  function readSnapshot(directory: string): string {
    return fs
      .readdirSync(directory, { withFileTypes: true })
      .flatMap((entry) => {
        const full = path.join(directory, entry.name)
        return entry.isDirectory() ? [readSnapshot(full)] : [fs.readFileSync(full).toString('utf8')]
      })
      .join('\n')
  }

  it('resets a locked vault after explicit confirmation, clears DEK-bound state, preserves non-sensitive data and archives encrypted material without plaintext secrets', async () => {
    const { backup, envelope } = await seedVaultAndSecrets()
    const oldVaultRaw = fs.readFileSync(path.join(credentialsDir, 'vault.json'), 'utf8')
    const oldVaultSha = (await import('node:crypto')).createHash('sha256').update(oldVaultRaw).digest('hex')

    await expect(resetCredentialVault(NEW_PASSWORD, 'CONFIRMACIÓN INCORRECTA')).rejects.toMatchObject({
      code: 'VAULT_RESET_CONFIRMATION_INVALID'
    })
    expect(fs.existsSync(path.join(credentialsDir, 'vault-resets'))).toBe(false)
    expect(fs.readFileSync(path.join(credentialsDir, 'vault.json'), 'utf8')).toBe(oldVaultRaw)

    await lockCredentialVault()
    expect(credentialVault.getPublicStatus().status).toBe('locked')

    const result = await resetCredentialVault(NEW_PASSWORD, CONFIRM)
    expect(result.status.status).toBe('unlocked')
    expect(result.status.hasRecoveryKey).toBe(true)
    expect(result.recoveryKey).toMatch(/^CSRK1(-[0-9A-Z]{5}){12}$/)
    expect(result.snapshotId).toMatch(/^vault-reset-/)
    expect(result.archived.tasteFiles).toBeGreaterThan(0)
    expect(result.archived.databaseProviders).toBeGreaterThanOrEqual(1)
    expect(result.archived.sensitivePreferences).toBeGreaterThanOrEqual(1)
    expect(result.archived.agentEnvironments).toBeGreaterThanOrEqual(1)
    expect(result.archived.pluginSecrets).toBeGreaterThanOrEqual(1)
    expect(result.archived.mcpOAuthFiles).toBeGreaterThanOrEqual(1)
    expect(result.archived.copilotTokens).toBeGreaterThanOrEqual(1)
    expect(result.archived.remoteIdentityFiles).toBeGreaterThanOrEqual(1)

    const snapshots = listCredentialVaultResetSnapshots()
    expect(snapshots).toHaveLength(1)
    expect(snapshots[0]).toMatchObject({ snapshotId: result.snapshotId, reason: 'user-requested-vault-reset' })
    const snapshotRoot = path.join(credentialsDir, 'vault-resets', result.snapshotId)
    const manifest = JSON.parse(fs.readFileSync(path.join(snapshotRoot, 'manifest.json'), 'utf8'))
    expect(manifest.format).toBe('chatsy-vault-reset-snapshot')
    expect(manifest.source.vaultVersion).toBe(2)
    expect(manifest.source.tasteIncluded).toBe(true)
    expect(manifest.files.some((entry: { kind: string }) => entry.kind === 'vault')).toBe(true)
    expect(manifest.files.some((entry: { kind: string }) => entry.kind === 'taste')).toBe(true)
    expect(manifest.files.some((entry: { kind: string }) => entry.kind === 'remembered-key')).toBe(true)
    expect(JSON.stringify(manifest)).not.toContain('sk-reset-secret')
    const archivedText = readSnapshot(snapshotRoot)
    for (const plaintext of [
      'sk-reset-secret',
      'super-secret-pass',
      'agent-secret',
      'plugin-secret',
      'mcp-secret',
      'copilot-secret',
      'remote-secret',
      'I live in Saltillo'
    ]) {
      expect(archivedText).not.toContain(plaintext)
    }
    expect(
      (await import('node:crypto'))
        .createHash('sha256')
        .update(fs.readFileSync(path.join(snapshotRoot, 'vault', 'vault.json')))
        .digest('hex')
    ).toBe(oldVaultSha)

    // Active vault is new; old password/session are invalid.
    expect(credentialVault.getPublicStatus().status).toBe('unlocked')
    expect(() => credentialVault.unlock(OLD_PASSWORD)).toThrow()
    await lockCredentialVault()
    expect(() => credentialVault.unlock(OLD_PASSWORD)).toThrow(/Contraseña maestra incorrecta/)
    await unlockCredentialVault(NEW_PASSWORD)
    expect(credentialVault.getPublicStatus().status).toBe('unlocked')

    // DEK-bound active data cleared, non-sensitive data preserved.
    const [providerRow] = await dbh.db
      .select()
      .from(userProviderTable)
      .where(eq(userProviderTable.providerId, 'openai'))
    expect(providerRow.name).toBe('OpenAI')
    expect(providerRow.apiKeys).toEqual([])
    expect(providerRow.authConfig).toBeNull()
    const [pref] = await dbh.db.select().from(preferenceTable).where(eq(preferenceTable.key, 'data.backup.webdav.pass'))
    expect(decodePreferenceValue('data.backup.webdav.pass', pref.value, '')).toBe('')
    const [theme] = await dbh.db.select().from(preferenceTable).where(eq(preferenceTable.key, 'ui.theme_mode'))
    expect(theme.value).toBe('dark')
    const [agentRow] = await dbh.db
      .select()
      .from(agentProviderTable)
      .where(eq(agentProviderTable.id, 'agent-provider-reset'))
    expect(agentRow.encryptedEnv).toBeNull()
    expect(await dbh.db.select().from(pluginSecretTable)).toHaveLength(0)
    const oauthRaw = JSON.parse(fs.readFileSync(path.join(tempDir, 'mcp-oauth', 'qa-oauth.json'), 'utf8'))
    expect(oauthRaw.encryptedCredentials).toBeUndefined()
    expect(oauthRaw.clientInfo).toBeUndefined()
    expect(oauthRaw.discoveryState).toEqual({ issuer: 'https://example.invalid' })
    expect(fs.existsSync(path.join(tempDir, 'copilot.token'))).toBe(false)
    expect(fs.existsSync(path.join(tempDir, 'remote', 'feature.remote_access.identity_file'))).toBe(false)
    expect(fs.existsSync(path.join(credentialsDir, 'remembered-key.bin'))).toBe(false)
    expect(fs.existsSync(path.join(profileDir, 'taste'))).toBe(false)

    // New Recovery Key works.
    credentialVault.lock()
    const recovered = await recoverCredentialVaultWithRecoveryKey(result.recoveryKey, THIRD_PASSWORD)
    expect(recovered.status.status).toBe('unlocked')
    expect(recovered.status.hasRecoveryKey).toBe(true)
    credentialVault.lock()
    await unlockCredentialVault(THIRD_PASSWORD)

    // Existing encrypted credential backup can be restored into the new vault.
    await importEncryptedCredentialBackup(backup.fileName, BACKUP_PASSWORD)
    expect(providerRow.name).toBe('OpenAI')
    const [restoredProvider] = await dbh.db
      .select()
      .from(userProviderTable)
      .where(eq(userProviderTable.providerId, 'openai'))
    expect(decodeProviderApiKeys('openai', restoredProvider.apiKeys)[0]?.key).toBe('sk-reset-secret')

    // Fresh TASTE store is created and can import the portable TASTE backup.
    const newTaste = new TasteService({
      rootDir: profileDir,
      vaultPort: createVaultPort(credentialVault),
      enabled: true,
      features: { learning: true, registry: false }
    })
    newTaste.open()
    expect(newTaste.listMemories()).toHaveLength(0)
    newTaste.importEnvelope(envelope, TRANSFER_PASSWORD, 'merge')
    expect(newTaste.listMemories()[0]?.text).toContain('Saltillo')
    newTaste.close()

    // Wrong password cannot restore archived vault; correct password restores it with its TASTE store.
    await expect(restoreCredentialVaultResetSnapshot(result.snapshotId, 'wrong password 999')).rejects.toMatchObject({
      code: 'VAULT_INVALID_PASSWORD'
    })
    const restoreResult = await restoreCredentialVaultResetSnapshot(result.snapshotId, OLD_PASSWORD)
    expect(restoreResult.status.status).toBe('locked')
    credentialVault.lock()
    expect(() => credentialVault.unlock(NEW_PASSWORD)).toThrow(/Contraseña maestra incorrecta/)
    await unlockCredentialVault(OLD_PASSWORD)
    expect(credentialVault.getPublicStatus().status).toBe('unlocked')
    const [oldProvider] = await dbh.db
      .select()
      .from(userProviderTable)
      .where(eq(userProviderTable.providerId, 'openai'))
    expect(decodeProviderApiKeys('openai', oldProvider.apiKeys)[0]?.key).toBe('sk-reset-secret')
    const [restoredPref] = await dbh.db
      .select()
      .from(preferenceTable)
      .where(eq(preferenceTable.key, 'data.backup.webdav.pass'))
    expect(decodePreferenceValue('data.backup.webdav.pass', restoredPref.value, '')).toBe('super-secret-pass')
    // Decrypts only through the old vault's DEK and restores the archived TASTE store.
    const oldTaste = new TasteService({
      rootDir: profileDir,
      vaultPort: createVaultPort(credentialVault),
      enabled: true,
      features: { learning: true, registry: false }
    })
    oldTaste.open()
    expect(oldTaste.listMemories()[0]?.text).toContain('Saltillo')
    oldTaste.close()
  })

  it('supports unlocked reset, successive resets without overwrite, restart and profile relocation', async () => {
    await initializeCredentialVault(OLD_PASSWORD, { generateRecoveryKey: true })
    expect(credentialVault.getPublicStatus().status).toBe('unlocked')
    const first = await resetCredentialVault(NEW_PASSWORD, CONFIRM)
    const second = await resetCredentialVault(THIRD_PASSWORD, 'RESET VAULT')
    expect(second.snapshotId).not.toBe(first.snapshotId)
    const snapshots = listCredentialVaultResetSnapshots()
    expect(snapshots.map((entry) => entry.snapshotId)).toEqual(
      expect.arrayContaining([first.snapshotId, second.snapshotId])
    )
    expect(snapshots).toHaveLength(2)
    expect(
      fs.readFileSync(path.join(credentialsDir, 'vault-resets', first.snapshotId, 'vault', 'vault.json')).length
    ).toBeGreaterThan(0)
    await lockCredentialVault()
    expect(() => credentialVault.unlock(NEW_PASSWORD)).toThrow(/Contraseña maestra incorrecta/)
    await unlockCredentialVault(THIRD_PASSWORD)

    const movedRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy vault moved '))
    try {
      fs.cpSync(tempDir, movedRoot, { recursive: true })
      credentialVault.configureForTesting(null)
      configurePaths(movedRoot)
      expect(credentialVault.getPublicStatus().status).toBe('locked')
      expect(listCredentialVaultResetSnapshots()).toHaveLength(2)
      await unlockCredentialVault(THIRD_PASSWORD)
      expect(credentialVault.getPublicStatus().status).toBe('unlocked')
    } finally {
      credentialVault.configureForTesting(null)
      fs.rmSync(movedRoot, { recursive: true, force: true })
    }
  })

  it('resets a legacy v1 vault, backs it up, and restores it with its original password', async () => {
    const legacy = legacyVaultFile(OLD_PASSWORD)
    fs.writeFileSync(path.join(credentialsDir, 'vault.json'), JSON.stringify(legacy.file, null, 2))
    legacy.dek.fill(0)
    credentialVault.configureForTesting(null)
    configurePaths(tempDir)

    const result = await resetCredentialVault(NEW_PASSWORD, CONFIRM)
    expect(result.snapshotId).toBeTruthy()
    const manifest = JSON.parse(
      fs.readFileSync(path.join(credentialsDir, 'vault-resets', result.snapshotId, 'manifest.json'), 'utf8')
    )
    expect(manifest.source.vaultVersion).toBe(1)
    const active = JSON.parse(fs.readFileSync(path.join(credentialsDir, 'vault.json'), 'utf8'))
    expect(active.version).toBe(2)

    const restoredStatus = await restoreCredentialVaultResetSnapshot(result.snapshotId, OLD_PASSWORD)
    expect(restoredStatus.status.status).toBe('locked')
    const restoredRaw = JSON.parse(fs.readFileSync(path.join(credentialsDir, 'vault.json'), 'utf8'))
    expect(restoredRaw.version).toBe(1)
    const unlocked = credentialVault.unlock(OLD_PASSWORD)
    expect(unlocked.vaultVersion).toBe(2)
    credentialVault.lock()
  })

  it('rejects concurrent resets while an operation is active', async () => {
    await initializeCredentialVault(OLD_PASSWORD, { generateRecoveryKey: true })
    await credentialVault.withActivity(async () => {
      await expect(resetCredentialVault(NEW_PASSWORD, CONFIRM)).rejects.toMatchObject({ code: 'VAULT_BUSY' })
    })
    expect(credentialVault.getPublicStatus().status).toBe('unlocked')
  })

  it('recovers a partial reset left after vault installation before cleanup completes', async () => {
    await initializeCredentialVault(OLD_PASSWORD, { generateRecoveryKey: true })
    await dbh.db.insert(userProviderTable).values({
      providerId: 'openai',
      name: 'OpenAI',
      orderKey: generateOrderKeyBetween(null, null),
      apiKeys: encodeProviderApiKeys('openai', [
        { id: 'qa-key', key: 'sk-reset-secret', label: 'QA', isEnabled: true }
      ]) as never
    })
    const tasteDir = path.join(profileDir, 'taste')
    fs.mkdirSync(tasteDir, { recursive: true })
    fs.writeFileSync(path.join(tasteDir, 'taste.store.json'), '{"synthetic":true}')
    const normal = await resetCredentialVault(NEW_PASSWORD, CONFIRM)
    const snapshotDir = path.join(credentialsDir, 'vault-resets', normal.snapshotId)
    const manifest = JSON.parse(fs.readFileSync(path.join(snapshotDir, 'manifest.json'), 'utf8')) as {
      files: Array<{ path: string; kind: string; sha256: string }>
    }
    const vaultEntry = manifest.files.find((entry) => entry.kind === 'vault')
    const dbEntry = manifest.files.find((entry) => entry.kind === 'database-secrets')
    expect(vaultEntry).toBeDefined()
    expect(dbEntry).toBeDefined()
    const dbSecrets = JSON.parse(fs.readFileSync(path.join(snapshotDir, dbEntry!.path), 'utf8')) as {
      providers: Array<{ providerId: string; apiKeys?: unknown }>
    }
    // Re-create the exact partial state of a crash after vault install and before cleanup.
    const oldProvider = dbSecrets.providers.find((item) => item.providerId === 'openai')
    expect(oldProvider?.apiKeys).toBeDefined()
    await dbh.db
      .update(userProviderTable)
      .set({ apiKeys: oldProvider?.apiKeys as never })
      .where(eq(userProviderTable.providerId, 'openai'))
    fs.mkdirSync(tasteDir, { recursive: true })
    fs.writeFileSync(path.join(tasteDir, 'taste.store.json'), '{"synthetic":true}')
    const journal = path.join(credentialsDir, 'vault-reset-journal.json')
    fs.writeFileSync(
      journal,
      JSON.stringify({
        format: 'chatsy-vault-reset-journal',
        version: 1,
        snapshotId: normal.snapshotId,
        oldVaultSha256: vaultEntry!.sha256,
        createdAt: new Date().toISOString()
      })
    )
    const recovered = await recoverPendingVaultReset()
    expect(recovered).toMatchObject({ recovered: true, phase: 'cleanup-completed' })
    expect(fs.existsSync(journal)).toBe(false)
    expect(fs.existsSync(tasteDir)).toBe(false)
    const [row] = await dbh.db.select().from(userProviderTable).where(eq(userProviderTable.providerId, 'openai'))
    expect(row.apiKeys).toEqual([])
    expect(listCredentialVaultResetSnapshots().length).toBeGreaterThanOrEqual(1)
    credentialVault.lock()
    await unlockCredentialVault(NEW_PASSWORD)
  })
})
