import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { providerService } from '@main/data/services/ProviderService'
import { credentialVault } from '@main/services/credentials/credentialVault'
import {
  getAdapter,
  MODEL_CONFIGURED_CLI_TOOL_IDS,
  type CliConfigTarget,
  type ResolvedCliConfigContext
} from '@shared/cliConfig'

import { hydrateCliConfigWriteFiles, redactCliConfigReadFiles } from '../configSecrets'

vi.mock('@main/data/services/ProviderService', () => ({
  providerService: {
    list: vi.fn(() => []),
    getApiKeys: vi.fn(() => [])
  }
}))

const listMock = vi.mocked(providerService.list)
const getApiKeysMock = vi.mocked(providerService.getApiKeys)
const SECRET = 'sk-legitimate-roundtrip-secret'

describe('CLI config legitimate structured round-trips', () => {
  let tempDir: string

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-cli-legit-'))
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

  it.each(MODEL_CONFIGURED_CLI_TOOL_IDS)(
    'redacts and rehydrates the managed config for %s on its authorized destination',
    async (cliTool) => {
      const adapter = getAdapter(cliTool)
      expect(adapter).toBeDefined()
      if (!adapter) return
      const provider = {
        id: 'deepseek',
        name: 'DeepSeek',
        isEnabled: true,
        authType: 'api-key',
        reportsActualCost: false,
        endpointConfigs: {
          'openai-responses': { baseUrl: 'https://api.deepseek.com/v1' },
          'openai-chat-completions': { baseUrl: 'https://api.deepseek.com/v1' },
          'anthropic-messages': { baseUrl: 'https://api.deepseek.com/anthropic' },
          'google-generate-content': { baseUrl: 'https://api.deepseek.com/google' }
        },
        defaultChatEndpoint: 'openai-chat-completions',
        settings: {},
        apiKeys: [{ id: 'k1', isEnabled: true }]
      }
      const modelRecord = {
        id: 'deepseek::model-1',
        providerId: 'deepseek',
        modelId: 'model-1',
        apiModelId: 'model-1',
        name: 'Model One',
        capabilities: ['function-call'],
        inputModalities: ['text', 'image'],
        endpointTypes: ['openai-responses', 'openai-chat-completions', 'anthropic-messages', 'google-generate-content'],
        contextWindow: 128000,
        maxOutputTokens: 8192
      }
      const context = {
        provider,
        apiKey: SECRET,
        model: 'model-1',
        modelLabel: 'Model One',
        modelRecord,
        configBlob: {}
      } as unknown as ResolvedCliConfigContext
      adapter.assertCredentials(context)

      const reader = async (targets: readonly CliConfigTarget[]) =>
        new Map(targets.map((target) => [target, { path: `/tmp/${target}` as never, content: null as string | null }]))
      const draft = await adapter.buildDraft(
        { cliTool, modelId: 'deepseek::model-1', configBlob: {}, writePrimaryModel: true },
        context,
        reader
      )
      expect(draft.length).toBeGreaterThan(0)

      const readFiles = draft.map((file) => ({
        target: file.target,
        path: `/tmp/${file.target}` as never,
        content: file.content
      }))
      const redacted = redactCliConfigReadFiles(readFiles)
      expect(JSON.stringify(redacted)).not.toContain(SECRET)
      expect(redacted.some((file) => file.content?.includes('CV1:'))).toBe(true)

      const hydrated = await hydrateCliConfigWriteFiles(
        cliTool,
        redacted.map((file) => ({ target: file.target, content: file.content! })),
        async (targets: readonly CliConfigTarget[]) =>
          targets.map((target) => ({
            target,
            path: `/tmp/${target}` as never,
            content: draft.find((file) => file.target === target)?.content ?? null
          }))
      )
      expect(JSON.stringify(hydrated)).not.toContain('CV1:')
      for (const file of draft) {
        const originalHadSecret = file.content.includes(SECRET)
        expect(hydrated.find((entry) => entry.target === file.target)?.content).toContain(
          originalHadSecret ? SECRET : file.content
        )
      }
    }
  )

  it('redacts and rehydrates structured OpenClaw and DeepSeek Harness configs on authorized origins', async () => {
    const openclawContent = JSON.stringify({
      gateway: { mode: 'local', port: 18790 },
      models: {
        providers: {
          'cherry-deepseek': { baseUrl: 'https://api.deepseek.com/v1', apiKey: SECRET, api: 'openai' }
        }
      }
    })
    const openclawRedacted = redactCliConfigReadFiles([
      { target: 'openclaw-config', path: '/tmp/openclaw-config' as never, content: openclawContent }
    ])
    expect(JSON.stringify(openclawRedacted)).not.toContain(SECRET)
    const openclawHydrated = await hydrateCliConfigWriteFiles(
      'openclaw' as never,
      [
        {
          target: 'openclaw-config',
          content: openclawRedacted[0].content!
        }
      ],
      async (targets: readonly CliConfigTarget[]) =>
        targets.map((target) => ({
          target,
          path: `/tmp/${target}` as never,
          content: target === 'openclaw-config' ? openclawContent : null
        }))
    )
    expect(openclawHydrated[0].content).toContain(SECRET)

    const dshSettings = [
      'llm-pi-ai:',
      '  providers:',
      '    cherry-route:',
      '      api: openai-responses',
      '      baseURL: https://api.deepseek.com/v1',
      '      apiKeyEnv: CHERRY_STUDIO_CODEMATE_ABCDEF123456_API_KEY'
    ].join('\n')
    const dshCredentials = `CHERRY_STUDIO_CODEMATE_ABCDEF123456_API_KEY: ${SECRET}\n`
    const dshRedacted = redactCliConfigReadFiles([
      { target: 'dsh-settings', path: '/tmp/dsh-settings' as never, content: dshSettings },
      { target: 'dsh-credentials', path: '/tmp/dsh-credentials' as never, content: dshCredentials }
    ])
    expect(JSON.stringify(dshRedacted)).not.toContain(SECRET)
    const dshHydrated = await hydrateCliConfigWriteFiles(
      'deepseek-harness' as never,
      [
        { target: 'dsh-settings', content: dshSettings },
        {
          target: 'dsh-credentials',
          content: dshRedacted.find((file) => file.target === 'dsh-credentials')?.content ?? ''
        }
      ],
      async (targets: readonly CliConfigTarget[]) =>
        targets.map((target) => ({
          target,
          path: `/tmp/${target}` as never,
          content: target === 'dsh-settings' ? dshSettings : target === 'dsh-credentials' ? dshCredentials : null
        }))
    )
    expect(dshHydrated.find((file) => file.target === 'dsh-credentials')?.content).toContain(SECRET)
  })
})
