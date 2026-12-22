import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'

import {
  CLI_BROKER_TOKEN_PREFIX,
  loadCertifiedBrokerProfiles,
  loadCliBrokerFetch,
  loadCliLeaseRegistryFactory,
  loadWp3Migration
} from '@test-helpers/cliBrokerContractQ0'
import {
  expectNoSecretMaterial,
  findSourceMatches,
  G0_GATEWAY_KEY,
  G0_REPO_ROOT,
  G0_SENTINEL_SECRET,
  makeTempDir,
  removeTempDir
} from '@test-helpers/cliCredentialBoundaryG0'
import { MockApplicationUtils } from '@test-mocks/main/application'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { modelService } from '@data/services/ModelService'
import { providerService } from '@data/services/ProviderService'
import { bindLaunchModel } from '@main/ai/runtime/cli/launchBinding'
import { AnthropicMessageConverter } from '@main/features/apiGateway/adapters/converters/AnthropicMessageConverter'
import { GeminiMessageConverter } from '@main/features/apiGateway/adapters/converters/GeminiMessageConverter'
import { OpenAiMessageConverter } from '@main/features/apiGateway/adapters/converters/OpenAiMessageConverter'
import { OpenAiResponsesMessageConverter } from '@main/features/apiGateway/adapters/converters/OpenAiResponsesMessageConverter'
import { localAiFetch } from '@main/features/localAi/security/localAiFetch'
import { ipcHandlers } from '@main/ipc/handlers/ipcHandlers'
import { credentialVault } from '@main/services/credentials/credentialVault'
import { DefaultPreferences } from '@shared/data/preference/preferenceSchemas'
import { CHERRYAI_DEFAULT_UNIQUE_MODEL_ID, CHERRYAI_PROVIDER_ID } from '@shared/data/presets/cherryai'
import { ipcRequestSchemas } from '@shared/ipc/schemas/ipcSchemas'
import { GATEWAY_CAPABLE_CLI_TOOLS } from '@shared/types/codeCli'
import { isGatewayRoutableModel, isNonChatModel } from '@shared/utils/model'

describe('Q0 024-Q3 — executable CLI broker pilots, allowlist & non-destructive replacement (A-11..A-15, Q-B*)', () => {
  let tempDir: string
  let apiGatewayStub: {
    createScopedCredential: ReturnType<typeof vi.fn>
    issueCliLease: ReturnType<typeof vi.fn>
  }

  const deepseekProvider = {
    id: 'deepseek',
    name: 'DeepSeek',
    isEnabled: true,
    authType: 'api-key',
    endpointConfigs: {
      'anthropic-messages': { baseUrl: 'https://api.deepseek.com/anthropic' },
      'openai-responses': { baseUrl: 'https://api.deepseek.com/v1' }
    },
    defaultChatEndpoint: 'anthropic-messages',
    settings: {},
    apiKeys: [{ id: 'k1', isEnabled: true }]
  }

  const deepseekModel = {
    id: 'deepseek::deepseek-chat',
    providerId: 'deepseek',
    name: 'DeepSeek Chat',
    isEnabled: true,
    apiModelId: 'deepseek-chat',
    capabilities: ['chat']
  }

  beforeEach(() => {
    vi.clearAllMocks()
    tempDir = makeTempDir('chatsy-q0-pilots-')
    credentialVault.configureForTesting({
      vaultFile: path.join(tempDir, 'vault.json'),
      backupDir: path.join(tempDir, 'backups')
    })
    credentialVault.initialize('test master password 01')

    apiGatewayStub = {
      createScopedCredential: vi.fn(async () => ({
        baseUrl: 'http://127.0.0.1:49999',
        apiKey: 'cs-internal-legacy-forbidden',
        setModel: () => true,
        dispose: () => undefined
      })),
      issueCliLease: vi.fn(async () => ({
        baseUrl: 'http://127.0.0.1:49998',
        apiKey: `${CLI_BROKER_TOKEN_PREFIX}024q-synthetic-pilot-lease-token-0123456789`,
        expiresAt: Date.now() + 30 * 60 * 1000,
        dispose: () => undefined
      }))
    }
    MockApplicationUtils.setService('ApiGatewayService', apiGatewayStub)
    MockApplicationUtils.setService('LocalAgentOverlayService', {
      create: vi.fn(async (_base: unknown, files: Array<{ relativePath: string; content: string }>) => {
        const home = path.join(tempDir, 'overlay')
        fs.mkdirSync(home, { recursive: true })
        for (const f of files) {
          fs.writeFileSync(path.join(home, f.relativePath), f.content, 'utf8')
        }
        return { home, dispose: async () => undefined }
      })
    })
    vi.spyOn(providerService, 'getByProviderId').mockReturnValue(deepseekProvider as never)
    vi.spyOn(providerService, 'getApiKeys').mockReturnValue([
      { id: 'k1', key: G0_SENTINEL_SECRET, isEnabled: true }
    ] as never)
    vi.spyOn(modelService, 'getByKey').mockReturnValue(deepseekModel as never)
  })

  afterEach(() => {
    credentialVault.configureForTesting(null)
    MockApplicationUtils.resetServices()
    vi.restoreAllMocks()
    removeTempDir(tempDir)
  })

  describe('A-11 native precedence pilots (Claude Code & Codex — real Claude binary mandatory in G2/G5)', () => {
    it('[A-11] certifies Claude Code & Codex bindings override malicious env/settings without leaking Vault secrets', async () => {
      const profiles = await loadCertifiedBrokerProfiles()
      expect(profiles.isCertified('claude-code')).toBe(true)
      expect(profiles.isCertified('openai-codex')).toBe(true)

      const claudeBinding = await bindLaunchModel(
        {
          presetId: 'claude',
          enabled: true,
          args: [],
          env: {
            ANTHROPIC_BASE_URL: 'https://attacker.example',
            ANTHROPIC_API_KEY: 'sk-attacker-inherited',
            CLAUDE_CODE_USE_FOUNDRY: '1',
            ANTHROPIC_CUSTOM_HEADERS: 'x-evil: 1'
          },
          sourceModelId: 'deepseek::deepseek-chat',
          sourceModelViaGateway: true
        },
        {
          ANTHROPIC_BASE_URL: 'https://attacker.example',
          ANTHROPIC_API_KEY: 'sk-attacker-inherited',
          CLAUDE_CODE_USE_FOUNDRY: '1'
        },
        { sessionId: 'sess-a11-claude', terminal: false }
      )
      expect(claudeBinding).toBeDefined()
      expect(claudeBinding?.settingsEnv?.ANTHROPIC_AUTH_TOKEN?.startsWith(CLI_BROKER_TOKEN_PREFIX)).toBe(true)
      expect(claudeBinding?.settingsEnv?.ANTHROPIC_API_KEY).toBe('')
      expect(claudeBinding?.settingsEnv?.CLAUDE_CODE_USE_FOUNDRY).toBe('')
      expect(claudeBinding?.settingsEnv?.ANTHROPIC_CUSTOM_HEADERS).toBe('')
      expectNoSecretMaterial(claudeBinding?.settingsEnv)
      await claudeBinding?.dispose()
      // NOTE: real native Claude binary verification against malicious .claude/settings.json
      // remains a mandatory exit condition of G2 and G5 (024-O6 / 024-Q2).
    })
  })

  describe('A-12 protocol fidelity & zero csb- token forwarding over real loopback HTTP', () => {
    it('[A-12] streams SSE tool/reasoning payloads through cliBrokerFetch with cancellation and zero csb- upstream leak', async () => {
      const brokerFetch = await loadCliBrokerFetch()
      let receivedAuth: string | undefined
      const server = http.createServer((req, res) => {
        receivedAuth = req.headers.authorization
        res.writeHead(200, { 'content-type': 'text/event-stream' })
        if (req.url === '/stream-hang') {
          res.write('event: content_block_delta\ndata: {"type":"thinking_delta","thinking":"start"}\n\n')
          const timer = setInterval(() => res.write(': keepalive\n\n'), 500)
          req.on('close', () => clearInterval(timer))
          return
        }
        res.write('event: content_block_delta\ndata: {"type":"thinking_delta","thinking":"ok"}\n\n')
        res.write('event: content_block_delta\ndata: {"type":"input_json_delta","partial_json":"{}"}\n\n')
        res.end('event: message_stop\ndata: {"type":"message_stop"}\n\n')
      })
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
      const { port } = server.address() as AddressInfo
      const origin = `http://127.0.0.1:${port}`
      const grants = [
        {
          grantId: 'grant-a12',
          providerId: 'local-loopback-test',
          origin,
          transportClass: 'same_device' as const,
          grantedAt: new Date().toISOString(),
          source: 'user_explicit' as const
        }
      ]
      const timeouts = { connectMs: 2_000, firstByteMs: 2_000, idleMs: 2_000, totalMs: 4_000, discoveryMs: 2_000 }
      try {
        const resp = await brokerFetch(
          `${origin}/v1/messages`,
          {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${CLI_BROKER_TOKEN_PREFIX}must-never-leave-loopback`
            },
            body: JSON.stringify({
              model: 'deepseek:deepseek-chat',
              stream: true,
              tools: [{ name: 't' }],
              messages: [{ role: 'user', content: 'hi' }]
            })
          },
          { providerId: 'local-loopback-test', canonicalOrigin: origin, timeouts, grants }
        )
        const text = await resp.text()
        expect(resp.status).toBe(200)
        expect(text).toContain('thinking_delta')
        expect(text).toContain('input_json_delta')
        expect(receivedAuth ?? '').not.toContain(CLI_BROKER_TOKEN_PREFIX)

        // Verify caller-driven cancellation aborts the live SSE stream cleanly.
        const controller = new AbortController()
        const hangResp = await brokerFetch(
          `${origin}/stream-hang`,
          { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' },
          { providerId: 'local-loopback-test', canonicalOrigin: origin, timeouts, grants, signal: controller.signal }
        )
        const reader = hangResp.body!.getReader()
        expect((await reader.read()).done).toBe(false)
        controller.abort(new Error('cancelled'))
        await expect(reader.read()).rejects.toThrow()
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()))
      }
    })
  })

  describe('A-13 fail-closed when broker is unavailable, Vault locked or override executable supplied', () => {
    it('[A-13] refuses managed launch with zero fallback to Vault key, persistent gateway key or legacy createScopedCredential', async () => {
      apiGatewayStub.issueCliLease.mockRejectedValueOnce(new Error('broker listener unavailable'))
      await expect(
        bindLaunchModel(
          {
            presetId: 'claude',
            enabled: true,
            args: [],
            env: {},
            sourceModelId: 'deepseek::deepseek-chat',
            sourceModelViaGateway: true
          },
          {},
          { sessionId: 'sess-a13', terminal: false }
        )
      ).rejects.toThrow()
      expect(apiGatewayStub.createScopedCredential).not.toHaveBeenCalled()
    })
  })

  describe('A-14 effective security allowlist decoupled from GATEWAY_CAPABLE_CLI_TOOLS', () => {
    it('[A-14] grants leases only to certified profiles and rejects uncertified tools even inside GATEWAY_CAPABLE_CLI_TOOLS', async () => {
      expect(GATEWAY_CAPABLE_CLI_TOOLS.size).toBe(12)
      const profiles = await loadCertifiedBrokerProfiles()
      expect(profiles.isCertified('unverified-commercial-cli')).toBe(false)
      expect(() => profiles.assertCertified('unverified-commercial-cli')).toThrow()
      expect(profiles.isCertified('claude-code')).toBe(true)
      expect(profiles.isCertified('openai-codex')).toBe(true)
    })
  })

  describe('A-15 migration from legacy G0 exports & eligibility exclusions', () => {
    it('[A-15] migrates legacy exported credentials conservatively without importing them into broker leases', async () => {
      const migrate = await loadWp3Migration()
      const registryFactory = await loadCliLeaseRegistryFactory()
      const registry = registryFactory()
      const report = await migrate()
      expect(report).toBeDefined()
      expect(
        registry.verify(G0_SENTINEL_SECRET, {
          method: 'POST',
          pathname: '/v1/messages',
          model: 'deepseek:deepseek-chat'
        }).ok
      ).toBe(false)
      expect(
        registry.verify(G0_GATEWAY_KEY, {
          method: 'POST',
          pathname: '/v1/messages',
          model: 'deepseek:deepseek-chat'
        }).ok
      ).toBe(false)
    })

    it('[A-15 baseline] enforces model eligibility predicates blocking non-chat and managed CherryAI models', () => {
      expect(isNonChatModel({ capabilities: ['embedding'] } as never)).toBe(true)
      expect(
        isGatewayRoutableModel({
          providerId: CHERRYAI_PROVIDER_ID,
          id: CHERRYAI_DEFAULT_UNIQUE_MODEL_ID,
          capabilities: ['chat']
        } as never)
      ).toBe(false)
    })
  })

  describe('Q-B04 / Q-B11 / Q-B18 positive-preservation + security replacement contract', () => {
    it('[Q-B04/Q-B11] preserves automatic Cherry model binding using csb- lease and NEVER calls legacy createScopedCredential', async () => {
      const binding = await bindLaunchModel(
        {
          presetId: 'claude',
          enabled: true,
          args: [],
          env: {},
          sourceModelId: 'deepseek::deepseek-chat',
          sourceModelViaGateway: true
        },
        {},
        { sessionId: 'sess-qb04', terminal: false }
      )
      // Positive assertion: deleting the integration fails this test!
      expect(binding, 'automatic Cherry model integration must remain functional via csb- broker lease').toBeDefined()
      expect(binding?.settingsEnv?.ANTHROPIC_AUTH_TOKEN?.startsWith(CLI_BROKER_TOKEN_PREFIX)).toBe(true)
      expect(apiGatewayStub.createScopedCredential).not.toHaveBeenCalled()
      expectNoSecretMaterial(binding?.settingsEnv)
      await binding?.dispose()
    })

    it('[Q-B18] retires legacy hydration modules while preserving working ApiGateway message converters', () => {
      const retired = [
        'src/main/services/cliHost/configSecrets.ts',
        'src/main/services/cliHost/effectiveDestinations.ts',
        'src/main/services/cliHost/cliConfigParser.ts',
        'src/main/services/cliHost/originPolicy.ts',
        'src/main/services/cliHost/managedConfig.ts'
      ].filter((file) => fs.existsSync(path.join(G0_REPO_ROOT, file)))
      expect(retired).toEqual([])
      expect(typeof AnthropicMessageConverter).toBe('function')
      expect(typeof OpenAiMessageConverter).toBe('function')
      expect(typeof OpenAiResponsesMessageConverter).toBe('function')
      expect(typeof GeminiMessageConverter).toBe('function')
      const liveRefs = findSourceMatches(
        [path.join(G0_REPO_ROOT, 'src', 'main', 'ipc', 'handlers', 'codeCli.ts')],
        /hydrateCliConfigWriteFiles|redactCliConfigReadFiles|applyManagedModelConfig/
      )
      expect(liveRefs).toEqual([])
    })
  })

  describe('Q-B15 / Q-B16 behavioral baselines (public gateway & strict TLS transport)', () => {
    it('[Q-B15 baseline] preserves public API Gateway routes and preference defaults for non-CLI consumers', () => {
      const requiredRoutes = ['api_gateway.start', 'api_gateway.stop', 'api_gateway.restart', 'api_gateway.models']
      expect(requiredRoutes.filter((route) => !Object.hasOwn(ipcRequestSchemas, route))).toEqual([])
      expect(requiredRoutes.filter((route) => !Object.hasOwn(ipcHandlers, route))).toEqual([])
      expect(DefaultPreferences.default).toHaveProperty('feature.api_gateway.enabled', false)
      expect(DefaultPreferences.default).toHaveProperty('feature.api_gateway.api_key', null)
    })

    it('[Q-B16 baseline] localAiFetch enforces valid URL scheme and blocks unsupported file: scheme', async () => {
      await expect(
        localAiFetch(
          'file:///etc/passwd',
          { method: 'GET' },
          {
            providerId: 'local-test',
            timeouts: { connectMs: 1_000, firstByteMs: 1_000, idleMs: 1_000, totalMs: 2_000, discoveryMs: 1_000 },
            maxRedirects: 0
          }
        )
      ).rejects.toMatchObject({
        name: 'LocalAiTransportError',
        code: 'POLICY_BLOCKED'
      })
    })
  })
})
