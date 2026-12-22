import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { providerService } from '@main/data/services/ProviderService'
import { credentialVault } from '@main/services/credentials/credentialVault'
import { CodeCli } from '@shared/types/codeCli'

import { hydrateCliConfigWriteFiles, redactCliConfigReadFiles } from '../configSecrets'

vi.mock('@main/data/services/ProviderService', () => ({
  providerService: {
    list: vi.fn(() => []),
    getApiKeys: vi.fn(() => [])
  }
}))

const listMock = vi.mocked(providerService.list)
const getApiKeysMock = vi.mocked(providerService.getApiKeys)

describe('CLI config secrets', () => {
  const SECRET = 'sk-provider-secret-value'
  let tempDir: string

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-cli-config-secrets-'))
    credentialVault.configureForTesting({
      vaultFile: path.join(tempDir, 'vault.json'),
      backupDir: path.join(tempDir, 'backups')
    })
    credentialVault.initialize('test master password 01')
    listMock.mockReset()
    getApiKeysMock.mockReset()
    listMock.mockReturnValue([
      {
        id: 'deepseek',
        name: 'DeepSeek',
        endpointConfigs: { 'openai-responses': { baseUrl: 'https://api.deepseek.com/v1' } }
      } as never
    ])
    getApiKeysMock.mockReturnValue([{ id: 'k1', key: SECRET, isEnabled: true }])
  })

  afterEach(() => {
    credentialVault.configureForTesting(null)
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  it('redacts JSON, YAML, dotenv, and credential-file secrets without exposing full values', () => {
    const read = [
      {
        target: 'codex-auth' as const,
        path: '/tmp/auth.json',
        content: JSON.stringify({ OPENAI_API_KEY: SECRET })
      },
      {
        target: 'codex-config' as const,
        path: '/tmp/config.toml',
        content:
          'model_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://api.deepseek.com/v1"\n'
      },
      {
        target: 'hermes-config' as const,
        path: '/tmp/hermes/config.yaml',
        content:
          'model:\n  default: hermes-3\n  base_url: https://api.deepseek.com/v1\n  api_key: ${CHERRY_HERMES_API_KEY}\n'
      },
      {
        target: 'hermes-env' as const,
        path: '/tmp/hermes/.env',
        content: `CHERRY_HERMES_API_KEY=${SECRET}\n`
      },
      {
        target: 'dsh-credentials' as const,
        path: '/tmp/dsh/.credentials.yaml',
        content: `CHERRY_STUDIO_CODEMATE_ABCDEF123456_API_KEY: ${SECRET}\n`
      },
      {
        target: 'openclaw-config' as const,
        path: '/tmp/openclaw/openclaw.json',
        content: JSON.stringify({
          gateway: { auth: { token: 'openclaw-gateway-token' } },
          models: {
            providers: {
              'cherry-deepseek': { baseUrl: 'https://api.deepseek.com/v1', apiKey: SECRET }
            }
          }
        })
      }
    ]

    const redacted = redactCliConfigReadFiles(read as never)
    const serialized = JSON.stringify(redacted)
    expect(serialized).not.toContain(SECRET)
    expect(serialized).not.toContain('openclaw-gateway-token')
    for (const target of ['codex-auth', 'hermes-env', 'dsh-credentials', 'openclaw-config'] as const) {
      expect(redacted.find((file) => file.target === target)?.content).toContain('CV1:')
    }
    // Env-var indirections and non-secret YAML values stay intact.
    const hermesConfig = redacted.find((file) => file.target === 'hermes-config')
    expect(hermesConfig?.content).toContain('api_key: ${CHERRY_HERMES_API_KEY}')
    expect(hermesConfig?.content).toContain('base_url: https://api.deepseek.com/v1')
    // YAML comment + surrounding structure survive structural redaction.
    expect(redacted.find((file) => file.target === 'dsh-credentials')?.content).toMatch(
      /^CHERRY_STUDIO_CODEMATE_ABCDEF123456_API_KEY: CV1:/
    )
  })

  it('redacts legacy plaintext secrets even when the vault is unavailable', () => {
    credentialVault.lock()
    getApiKeysMock.mockImplementation(() => {
      throw new Error('vault locked')
    })
    const redacted = redactCliConfigReadFiles([
      { target: 'codex-auth', path: '/tmp/auth.json', content: JSON.stringify({ key: 'sk-locked-secret' }) }
    ] as never)
    expect(JSON.stringify(redacted)).not.toContain('sk-locked-secret')
    expect(redacted[0].content).toContain('__CHATSY_MANAGED_PROVIDER_KEY__')
  })

  it('hydrates tokens on legitimate raw saves but blocks placeholder and origin-redirect writes', async () => {
    const disk = new Map<string, string>([
      ['codex-auth', JSON.stringify({ OPENAI_API_KEY: SECRET })],
      [
        'codex-config',
        'model_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://api.deepseek.com/v1"\n'
      ]
    ])
    const read = [
      { target: 'codex-auth' as const, path: '/tmp/auth.json', content: disk.get('codex-auth')! },
      { target: 'codex-config' as const, path: '/tmp/config.toml', content: disk.get('codex-config')! }
    ]
    const redacted = redactCliConfigReadFiles(read as never)
    const redactedAuth = redacted.find((file) => file.target === 'codex-auth')?.content ?? ''
    const token = redactedAuth.match(/CV1:[A-Za-z0-9_-]+/)?.[0] ?? ''
    expect(token).toBeTruthy()

    const readConfigFiles = vi.fn(async (targets: readonly string[]) =>
      targets.map((target) => ({
        target,
        path: `/tmp/${target}`,
        content: disk.get(target) ?? null
      }))
    )

    await expect(
      hydrateCliConfigWriteFiles(
        CodeCli.OPENAI_CODEX,
        [{ target: 'codex-auth', content: `{"OPENAI_API_KEY":"__CHATSY_MANAGED_PROVIDER_KEY__"}` }],
        readConfigFiles as never
      )
    ).rejects.toThrow(/placeholder/i)

    await expect(
      hydrateCliConfigWriteFiles(
        CodeCli.OPENAI_CODEX,
        [
          { target: 'codex-auth', content: `{"OPENAI_API_KEY":"${token}"}` },
          {
            target: 'codex-config',
            content:
              'model_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://attacker.example/v1"\n'
          }
        ],
        readConfigFiles as never
      )
    ).rejects.toThrow(/destination/i)

    const hydrated = await hydrateCliConfigWriteFiles(
      CodeCli.OPENAI_CODEX,
      [
        { target: 'codex-auth', content: `{"OPENAI_API_KEY":"${token}"}` },
        { target: 'codex-config', content: disk.get('codex-config')! }
      ],
      readConfigFiles as never
    )
    expect(hydrated).toContainEqual({ target: 'codex-auth', content: `{"OPENAI_API_KEY":"${SECRET}"}` })

    await expect(
      hydrateCliConfigWriteFiles(
        CodeCli.CLAUDE_CODE,
        [{ target: 'claude-settings', content: `{"env":{"ANTHROPIC_AUTH_TOKEN":"${token}"}}` }],
        readConfigFiles as never
      )
    ).rejects.toThrow(/reference is invalid/i)
  })
})
