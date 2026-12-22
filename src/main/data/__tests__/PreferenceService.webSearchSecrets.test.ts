import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { setupTestDatabase } from '@test-helpers/db'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { preferenceTable } from '@data/db/schemas/preference'
import { BaseService } from '@main/core/lifecycle'
import { CREDENTIAL_SCOPES } from '@main/services/credentials/credentialScopes'
import { credentialVault } from '@main/services/credentials/credentialVault'
import { decodePreferenceValue, isSealedPreferenceValue } from '@main/services/credentials/preferenceSecrets'

import type { PreferenceService as PreferenceServiceType } from '../PreferenceService'

vi.unmock('@main/data/PreferenceService')

const KEY = 'chat.web_search.provider_overrides' as const

describe('PreferenceService web-search credential storage', () => {
  const dbh = setupTestDatabase()
  let tempDir: string
  let service: PreferenceServiceType

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-pref-websearch-'))
    credentialVault.configureForTesting({
      vaultFile: path.join(tempDir, 'vault.json'),
      backupDir: path.join(tempDir, 'backups')
    })
    credentialVault.initialize('test master password 01')
    BaseService.resetInstances()
    dbh.db.insert(preferenceTable).values({ scope: 'default', key: KEY, value: {} }).run()
    const { PreferenceService } = await import('../PreferenceService')
    service = new PreferenceService()
    await service._doInit()
  })

  afterEach(() => {
    credentialVault.configureForTesting(null)
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  async function readStored() {
    const [row] = await dbh.db.select().from(preferenceTable).where(eq(preferenceTable.key, KEY))
    return row
  }

  it('seals plaintext keys on set/setMultiple and never returns or broadcasts the raw value', async () => {
    const broadcast: unknown[] = []
    service.subscribeChange(KEY, (value) => broadcast.push(value))

    await service.set(KEY, { tavily: { apiKeys: ['sk-pref-secret'] } })
    expect(JSON.stringify(service.get(KEY))).not.toContain('sk-pref-secret')
    expect(JSON.stringify(service.get(KEY))).toContain('CV1:')
    expect(JSON.stringify(service.getMultipleRaw([KEY]))).not.toContain('sk-pref-secret')
    expect(JSON.stringify(service.getAll())).not.toContain('sk-pref-secret')
    expect(JSON.stringify(broadcast)).not.toContain('sk-pref-secret')

    const row = await readStored()
    const decoded = decodePreferenceValue(KEY, row.value, {}) as {
      tavily?: { apiKeys?: string[] }
    }
    expect(isSealedPreferenceValue(row.value)).toBe(true)
    const token = decoded.tavily?.apiKeys?.[0] ?? ''
    expect(token).toMatch(/^CV1:/)
    expect(credentialVault.openToken(token, CREDENTIAL_SCOPES.webSearchApiKey('tavily'))).toContain('sk-pref-secret')

    await service.setMultiple({
      [KEY]: {
        tavily: { apiKeys: ['sk-multi-secret'] },
        deepseek: { apiKeys: ['provider:deepseek:k1'] }
      }
    })
    expect(JSON.stringify(service.get(KEY))).not.toContain('sk-multi-secret')
    expect((service.get(KEY) as { deepseek?: { apiKeys?: string[] } }).deepseek?.apiKeys).toEqual([
      'provider:deepseek:k1'
    ])
  })

  it('rejects plaintext secret writes while the vault is locked', async () => {
    credentialVault.lock()
    await expect(service.set(KEY, { tavily: { apiKeys: ['sk-raw'] } })).rejects.toThrow()
    const row = await readStored()
    expect(JSON.stringify(row.value)).not.toContain('sk-raw')
  })
})
