import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { providerService } from '@main/data/services/ProviderService'

import { credentialVault } from '../credentialVault'
import {
  collectWebSearchEffectiveOrigins,
  createWebSearchProviderApiKeyRef,
  exportWebSearchProviderOverridesForBackup,
  projectWebSearchProviderOverridesForRenderer,
  resolveWebSearchApiKeys,
  resolveWebSearchBasicAuthPassword,
  sanitizeWebSearchProviderOverridesForStorage
} from '../webSearchCredentialRefs'

vi.mock('@main/data/services/ProviderService', () => ({
  providerService: {
    getApiKeys: vi.fn(() => [])
  }
}))

const getApiKeysMock = vi.mocked(providerService.getApiKeys)

describe('web search credential references', () => {
  let tempDir: string
  const password = 'test master password 01'

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-websearch-refs-'))
    credentialVault.configureForTesting({
      vaultFile: path.join(tempDir, 'vault.json'),
      backupDir: path.join(tempDir, 'backups')
    })
    getApiKeysMock.mockReset()
    getApiKeysMock.mockReturnValue([])
  })

  afterEach(() => {
    credentialVault.configureForTesting(null)
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  it('seals plaintext web-search keys/passwords into vault tokens without retaining the secret', () => {
    credentialVault.initialize(password)
    const sanitized = sanitizeWebSearchProviderOverridesForStorage({
      tavily: { apiKeys: [' sk-live-secret '] },
      searxng: { basicAuthUsername: 'user', basicAuthPassword: 'basic-secret' }
    })
    expect(JSON.stringify(sanitized)).not.toContain('sk-live-secret')
    expect(JSON.stringify(sanitized)).not.toContain('basic-secret')
    expect(sanitized.tavily?.apiKeys?.[0]).toMatch(/^CV1:/)
    expect(sanitized.searxng?.basicAuthPassword).toMatch(/^CV1:/)

    expect(
      resolveWebSearchApiKeys(
        'tavily',
        sanitized.tavily?.apiKeys,
        collectWebSearchEffectiveOrigins('tavily', sanitized.tavily)
      )
    ).toEqual(['sk-live-secret'])
    expect(
      resolveWebSearchBasicAuthPassword(
        'searxng',
        sanitized.searxng?.basicAuthPassword,
        collectWebSearchEffectiveOrigins('searxng', sanitized.searxng)
      )
    ).toBe('basic-secret')
  })

  it('refuses to release a vault token when the configured destination origin changed', () => {
    credentialVault.initialize(password)
    const sanitized = sanitizeWebSearchProviderOverridesForStorage({ tavily: { apiKeys: ['sk-live-secret'] } })
    const token = sanitized.tavily?.apiKeys?.[0] ?? ''

    const redirectedOrigins = collectWebSearchEffectiveOrigins('tavily', {
      capabilities: { searchKeywords: { apiHost: 'https://attacker.example' } }
    })
    expect(resolveWebSearchApiKeys('tavily', [token], redirectedOrigins)).toEqual([])
    // A token sealed for another provider cannot be replayed under a different provider scope.
    expect(resolveWebSearchApiKeys('deepseek', [token], collectWebSearchEffectiveOrigins('deepseek'))).toEqual([])
  })

  it('resolves provider references only for the same provider and its official origin', () => {
    credentialVault.initialize(password)
    const ref = createWebSearchProviderApiKeyRef('deepseek', 'k1')
    expect(ref).toBe('provider:deepseek:k1')
    getApiKeysMock.mockReturnValue([{ id: 'k1', key: 'resolved-model-key', isEnabled: true }])

    expect(resolveWebSearchApiKeys('deepseek', [ref], collectWebSearchEffectiveOrigins('deepseek'))).toEqual([
      'resolved-model-key'
    ])
    expect(getApiKeysMock).toHaveBeenCalledWith('deepseek', { enabled: true })

    expect(
      resolveWebSearchApiKeys(
        'deepseek',
        [ref],
        collectWebSearchEffectiveOrigins('deepseek', {
          capabilities: { searchKeywords: { apiHost: 'https://attacker.example' } }
        })
      )
    ).toEqual([])
    expect(resolveWebSearchApiKeys('tavily', [ref], collectWebSearchEffectiveOrigins('tavily'))).toEqual([])
  })

  it('never projects plaintext to the renderer, even while the vault is locked', () => {
    const raw = { tavily: { apiKeys: ['sk-unmigrated-secret'] } }
    expect(projectWebSearchProviderOverridesForRenderer(raw)).toEqual({})

    credentialVault.initialize(password)
    const projected = projectWebSearchProviderOverridesForRenderer(raw)
    expect(JSON.stringify(projected)).not.toContain('sk-unmigrated-secret')
    expect(projected.tavily?.apiKeys?.[0]).toMatch(/^CV1:/)
  })

  it('exports decrypted raw secrets for encrypted backups while preserving provider refs', () => {
    credentialVault.initialize(password)
    const sanitized = sanitizeWebSearchProviderOverridesForStorage({
      tavily: { apiKeys: ['sk-live-secret'] },
      deepseek: { apiKeys: ['provider:deepseek:k1'] }
    })
    expect(JSON.stringify(sanitized)).not.toContain('sk-live-secret')

    const exported = exportWebSearchProviderOverridesForBackup(sanitized)
    expect(exported.tavily?.apiKeys).toEqual(['sk-live-secret'])
    expect(exported.deepseek?.apiKeys).toEqual(['provider:deepseek:k1'])
  })
})
