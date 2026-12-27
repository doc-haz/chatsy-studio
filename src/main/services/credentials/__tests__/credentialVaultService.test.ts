import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { resolve } from 'node:path'

import { setupTestDatabase } from '@test-helpers/db'
import { MockMainCacheServiceUtils } from '@test-mocks/main/CacheService'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { application } from '@application'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { providerRegistryService } from '@data/services/ProviderRegistryService'
import { providerService } from '@data/services/ProviderService'
import { generateOrderKeyBetween } from '@data/services/utils/orderKey'
import { credentialVault } from '@main/services/credentials/credentialVault'
import {
  initializeCredentialVault,
  migrateLegacyCredentialStorage,
  recoverCredentialVaultWithRecoveryKey
} from '@main/services/credentials/credentialVaultService'
import {
  decodePreferenceValue,
  encodePreferenceValue,
  isSealedPreferenceValue
} from '@main/services/credentials/preferenceSecrets'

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

  it('creates a vault with a recovery key and recovers legacy-migrated provider credentials without the old password', async () => {
    await dbh.db.insert(userProviderTable).values({
      providerId: 'openai',
      name: 'OpenAI',
      orderKey: generateOrderKeyBetween(null, null),
      apiKeys: [{ id: 'recovery-key', key: 'sk-recovery-secret', label: 'Recovery', isEnabled: true }]
    })

    const initialized = await initializeCredentialVault(password, { generateRecoveryKey: true })
    expect(initialized.status.hasRecoveryKey).toBe(true)
    expect(initialized.recoveryKey).toBeDefined()
    expect(providerService.resolveApiKey('openai').value).toBe('sk-recovery-secret')

    credentialVault.lock()
    expect(() => providerService.resolveApiKey('openai')).toThrow(/bloqueado/)

    const recovered = await recoverCredentialVaultWithRecoveryKey(initialized.recoveryKey!, 'recovered master password')
    expect(recovered.status.status).toBe('unlocked')
    expect(recovered.status.hasRecoveryKey).toBe(true)
    expect(recovered.migration.errors).toEqual([])
    expect(providerService.resolveApiKey('openai').value).toBe('sk-recovery-secret')

    credentialVault.lock()
    expect(() => credentialVault.unlock(password)).toThrow(/Contraseña maestra incorrecta/)
    expect(credentialVault.unlock('recovered master password').status).toBe('unlocked')
    expect(providerService.resolveApiKey('openai').value).toBe('sk-recovery-secret')
  })
})
