import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { resolve } from 'node:path'

import { setupTestDatabase } from '@test-helpers/db'
import { MockMainCacheServiceUtils } from '@test-mocks/main/CacheService'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { application } from '@application'
import { preferenceTable } from '@data/db/schemas/preference'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { providerRegistryService } from '@data/services/ProviderRegistryService'
import { providerService } from '@data/services/ProviderService'
import { generateOrderKeyBetween } from '@data/services/utils/orderKey'
import { CREDENTIAL_SCOPES } from '@main/services/credentials/credentialScopes'
import { credentialVault } from '@main/services/credentials/credentialVault'
import {
  exportEncryptedCredentialBackup,
  importEncryptedCredentialBackup,
  migrateLegacyCredentialStorage
} from '@main/services/credentials/credentialVaultService'
import {
  decodePreferenceValue,
  encodePreferenceValue,
  isSealedPreferenceValue
} from '@main/services/credentials/preferenceSecrets'
import type { OsSecretProtector } from '@main/services/credentials/trustedDeviceStorage'

vi.mock('@main/utils/appEdition', () => ({ getAppEdition: () => 'global' }))

describe('credential vault integration', () => {
  const dbh = setupTestDatabase()
  let tempDir: string
  const password = 'test master password 01'

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-vault-test-'))
    credentialVault.configureForTesting({
      vaultFile: path.join(tempDir, 'vault.json'),
      backupDir: path.join(tempDir, 'backups')
    })
    providerRegistryService.clearCache()
    MockMainCacheServiceUtils.resetMocks()
    vi.mocked(application.getPath).mockImplementation((key: string, filename?: string) => {
      if (key === 'feature.provider_registry.data' && filename) {
        return resolve('packages/provider-registry/data', filename)
      }
      return filename ? `/mock/${key}/${filename}` : `/mock/${key}`
    })
  })

  afterEach(() => {
    credentialVault.configureForTesting(null)
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  it('migrates legacy plaintext provider keys, encrypts new writes, and locks access', async () => {
    await dbh.db.insert(userProviderTable).values({
      providerId: 'openai',
      name: 'OpenAI',
      orderKey: generateOrderKeyBetween(null, null),
      apiKeys: [{ id: 'legacy-key', key: 'sk-legacy-secret', label: 'Legacy', isEnabled: true }]
    })

    credentialVault.initialize(password)
    const summary = await migrateLegacyCredentialStorage()
    expect(summary.providersMigrated).toBe(1)

    const [encryptedRow] = await dbh.db
      .select()
      .from(userProviderTable)
      .where(eq(userProviderTable.providerId, 'openai'))
    expect(encryptedRow.apiKeys).toMatchObject({ __chatsyVault: 1, kind: 'apiKeys' })
    expect(JSON.stringify(encryptedRow.apiKeys)).not.toContain('sk-legacy-secret')
    expect(providerService.resolveApiKey('openai').value).toBe('sk-legacy-secret')

    providerService.addApiKey('openai', 'sk-new-secret', 'New')
    const [newRow] = await dbh.db.select().from(userProviderTable).where(eq(userProviderTable.providerId, 'openai'))
    expect(JSON.stringify(newRow.apiKeys)).not.toContain('sk-new-secret')
    expect(providerService.getApiKeys('openai').map((entry) => entry.key)).toEqual([
      'sk-legacy-secret',
      'sk-new-secret'
    ])

    credentialVault.lock()
    expect(() => providerService.getApiKeys('openai')).toThrow(/bloqueado/)
    expect(() => providerService.resolveApiKey('openai')).toThrow(/bloqueado/)
    expect(() => providerService.addApiKey('openai', 'sk-fail')).toThrow(/bloqueado/)
    const lockedProvider = providerService.getByProviderId('openai')
    expect(lockedProvider.apiKeys).toHaveLength(2)
    expect(lockedProvider.apiKeys.every((entry) => !('key' in entry))).toBe(true)

    expect(() => credentialVault.unlock('wrong password 123')).toThrow(/Contraseña maestra incorrecta/)
    credentialVault.unlock(password)
    expect(providerService.resolveApiKey('openai').value).toBe('sk-legacy-secret')
  })

  it('migrates legacy plaintext web-search overrides into vault references on unlock', async () => {
    await dbh.db.insert(preferenceTable).values({
      scope: 'default',
      key: 'chat.web_search.provider_overrides',
      value: {
        tavily: { apiKeys: ['legacy-web-key'] },
        searxng: { basicAuthUsername: 'user', basicAuthPassword: 'legacy-basic-pass' }
      }
    })

    credentialVault.initialize(password)
    const summary = await migrateLegacyCredentialStorage()
    expect(summary.preferencesMigrated).toBe(1)

    const [row] = await dbh.db
      .select()
      .from(preferenceTable)
      .where(eq(preferenceTable.key, 'chat.web_search.provider_overrides'))
    expect(isSealedPreferenceValue(row.value)).toBe(true)
    expect(JSON.stringify(row.value)).not.toContain('legacy-web-key')
    expect(JSON.stringify(row.value)).not.toContain('legacy-basic-pass')

    const decoded = decodePreferenceValue('chat.web_search.provider_overrides', row.value, {}) as {
      tavily?: { apiKeys?: string[] }
      searxng?: { basicAuthPassword?: string }
    }
    const token = decoded.tavily?.apiKeys?.[0] ?? ''
    const passwordToken = decoded.searxng?.basicAuthPassword ?? ''
    expect(token).toMatch(/^CV1:/)
    expect(passwordToken).toMatch(/^CV1:/)
    expect(JSON.stringify(decoded)).not.toContain('legacy-web-key')
    expect(JSON.stringify(decoded)).not.toContain('legacy-basic-pass')
    expect(credentialVault.openToken(token, CREDENTIAL_SCOPES.webSearchApiKey('tavily'))).toContain('legacy-web-key')
    expect(credentialVault.openToken(passwordToken, CREDENTIAL_SCOPES.webSearchBasicAuthPassword('searxng'))).toContain(
      'legacy-basic-pass'
    )
  })

  it('encrypts sensitive preferences at rest and hides them while locked', () => {
    credentialVault.initialize(password)
    const stored = encodePreferenceValue('data.backup.webdav.pass', 'super-secret-pass')
    expect(isSealedPreferenceValue(stored)).toBe(true)
    expect(JSON.stringify(stored)).not.toContain('super-secret-pass')
    expect(decodePreferenceValue('data.backup.webdav.pass', stored, '')).toBe('super-secret-pass')

    credentialVault.lock()
    expect(decodePreferenceValue('data.backup.webdav.pass', stored, '')).toBe('')
    expect(() => encodePreferenceValue('data.backup.webdav.pass', 'another-secret')).toThrow(/bloqueado/)
    credentialVault.unlock(password)
    expect(decodePreferenceValue('data.backup.webdav.pass', stored, '')).toBe('super-secret-pass')
  })

  it('exports and restores encrypted backups without including trusted-device authorizations', async () => {
    const testOnlyProtectedStorage: OsSecretProtector = {
      status: () => ({ available: true, backend: 'dpapi' }),
      protect: (plain) => Buffer.from(plain.map((byte) => byte ^ 0x5a)),
      unprotect: (data) => Buffer.from(data.map((byte) => byte ^ 0x5a))
    }
    const trustedDeviceDir = path.join(tempDir, 'trusted-devices')
    credentialVault.configureForTesting({
      vaultFile: path.join(tempDir, 'vault.json'),
      backupDir: path.join(tempDir, 'backups'),
      trustedDeviceDir,
      protector: testOnlyProtectedStorage
    })
    await dbh.db.insert(userProviderTable).values({
      providerId: 'openai',
      name: 'OpenAI',
      orderKey: generateOrderKeyBetween(null, null)
    })
    credentialVault.initialize(password)
    providerService.addApiKey('openai', 'synthetic-provider-secret-020', 'Synthetic')
    credentialVault.lock()
    credentialVault.unlock(password, 'until_revoked')
    expect(fs.readdirSync(trustedDeviceDir).filter((name) => name.endsWith('.json'))).toHaveLength(1)

    const backupPassword = 'backup password synthetic 020'
    const exported = await exportEncryptedCredentialBackup(backupPassword)
    const backupPath = path.join(tempDir, 'backups', exported.fileName)
    const backupRaw = fs.readFileSync(backupPath, 'utf8')
    expect(backupRaw).not.toContain('synthetic-provider-secret-020')
    expect(backupRaw).not.toContain(password)
    expect(backupRaw).not.toContain('chatsy-trusted-device')
    expect(backupRaw).not.toContain(trustedDeviceDir)

    providerService.replaceApiKeys('openai', [
      { id: 'changed-key', key: 'synthetic-changed-secret-020', label: 'Changed', isEnabled: true }
    ])
    expect(providerService.resolveApiKey('openai').value).toBe('synthetic-changed-secret-020')

    const restored = await importEncryptedCredentialBackup(exported.fileName, backupPassword)
    expect(restored.counts.providers).toBe(1)
    expect(providerService.resolveApiKey('openai').value).toBe('synthetic-provider-secret-020')
    expect(fs.readdirSync(trustedDeviceDir).filter((name) => name.endsWith('.json'))).toHaveLength(1)
  })
})
