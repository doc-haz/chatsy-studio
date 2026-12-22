import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'

import {
  expectNoSecretMaterial,
  G0_GATEWAY_KEY,
  G0_SENTINEL_SECRET,
  makeTempDir,
  removeTempDir
} from '@test-helpers/cliCredentialBoundaryG0'
import { MockApplicationUtils } from '@test-mocks/main/application'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { modelService } from '@data/services/ModelService'
import { providerService } from '@data/services/ProviderService'
import { bindLaunchModel } from '@main/ai/runtime/cli/launchBinding'
import { customFetch } from '@main/ai/utils/customFetch'
import { BaseService } from '@main/core/lifecycle'
import { ApiGatewayService } from '@main/features/apiGateway/ApiGatewayService'
import { runWithCliBrokerTransport } from '@main/features/apiGateway/cliBrokerTransportContext'
import { CLI_BROKER_TOKEN_PREFIX, createCliLeaseRegistry } from '@main/features/apiGateway/cliLeaseRegistry'
import { enforceCliResponseByteLimit } from '@main/features/apiGateway/cliRequestContext'
import { codeCliHandlers } from '@main/ipc/handlers/codeCli'
import { CodeCliService } from '@main/services/cliHost/CodeCliService'
import { credentialVault } from '@main/services/credentials/credentialVault'
import { CERTIFIED_CLI_BROKER_TOOLS, CodeCli, GATEWAY_CAPABLE_CLI_TOOLS } from '@shared/types/codeCli'

async function listenLoopback(handler: http.RequestListener) {
  const server = http.createServer(handler)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    origin: `http://127.0.0.1:${port}`,
    port,
    close: () => new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

describe('Q1 024-Q11 — production wiring & security remediation (R01..R08)', () => {
  let tempDir: string
  let gatewayService: ApiGatewayService

  const makeProvider = (id: string, baseUrl: string, isEnabled = true, endpointType = 'anthropic-messages') => ({
    id,
    name: id,
    isEnabled,
    authType: 'api-key',
    endpointConfigs: { [endpointType]: { baseUrl } },
    defaultChatEndpoint: endpointType,
    settings: {},
    apiKeys: [{ id: 'k1', isEnabled: true }]
  })

  const makeModel = (
    providerId: string,
    apiModelId: string,
    isEnabled = true,
    endpointType = 'anthropic-messages'
  ) => ({
    id: `${providerId}::${apiModelId}`,
    providerId,
    apiModelId,
    name: apiModelId,
    isEnabled,
    capabilities: ['chat'],
    endpointTypes: [endpointType]
  })

  beforeEach(() => {
    vi.clearAllMocks()
    BaseService.resetInstances()
    tempDir = makeTempDir('chatsy-q11-')
    credentialVault.configureForTesting({
      vaultFile: path.join(tempDir, 'vault.json'),
      backupDir: path.join(tempDir, 'backups')
    })
    credentialVault.initialize('test master password 01')

    const prefStore = new Map<string, unknown>([
      ['feature.api_gateway.enabled', true],
      ['feature.api_gateway.host', '127.0.0.1'],
      ['feature.api_gateway.port', 0],
      ['feature.api_gateway.api_key', G0_GATEWAY_KEY],
      ['feature.api_gateway.lan_http_enabled', false],
      ['app.language', 'en-US']
    ])
    MockApplicationUtils.setService('PreferenceService', {
      get: vi.fn((key: string) => prefStore.get(key)),
      getMultiple: vi.fn((map: Record<string, string>) =>
        Object.fromEntries(Object.entries(map).map(([k, p]) => [k, prefStore.get(p)]))
      ),
      set: vi.fn(async (key: string, value: unknown) => {
        prefStore.set(key, value)
      }),
      setMultiple: vi.fn(async () => undefined),
      subscribeChange: vi.fn(() => () => undefined)
    })
    MockApplicationUtils.setService('CacheService', { setShared: vi.fn() })
    MockApplicationUtils.setService('RemoteAccessService', {
      getRelayEndpoint: vi.fn(() => null),
      updateDirectEndpoint: vi.fn(),
      closeIngress: vi.fn(),
      createInvitation: vi.fn()
    })
    MockApplicationUtils.setService('AgentSessionRuntimeService', {
      getActiveUsageContext: vi.fn(() => undefined)
    })
    gatewayService = new ApiGatewayService()
    MockApplicationUtils.setService('ApiGatewayService', gatewayService)
  })

  afterEach(async () => {
    vi.useRealTimers()
    await gatewayService._doStop().catch(() => undefined)
    credentialVault.configureForTesting(null)
    MockApplicationUtils.resetServices()
    vi.restoreAllMocks()
    removeTempDir(tempDir)
  })

  describe('R01 — IPC read_config redaction & write_config secret rejection', () => {
    it('redacts Vault sentinels, keys, tokens and duplicate/malformed configs on read_config while keeping benign settings', async () => {
      const codeCliStub = {
        readConfigFiles: vi.fn(async () => [
          {
            target: 'claude-settings',
            path: '/tmp/settings.json',
            content: JSON.stringify({
              theme: 'dark',
              env: {
                KEEP_FLAG: 'yes',
                ANTHROPIC_AUTH_TOKEN: `${CLI_BROKER_TOKEN_PREFIX}secret-lease-token`,
                ANTHROPIC_API_KEY: G0_SENTINEL_SECRET
              }
            })
          },
          {
            target: 'codex-auth',
            path: '/tmp/auth.json',
            content: JSON.stringify({ OPENAI_API_KEY: 'sk-live-secret-1234567890' })
          },
          {
            target: 'opencode-config',
            path: '/tmp/opencode.json',
            content: `{"apiKey":"${G0_SENTINEL_SECRET}","apiKey":"dup"}`
          }
        ]),
        writeConfigFiles: vi.fn(async () => undefined)
      }
      MockApplicationUtils.setService('CodeCliService', codeCliStub)

      const res = await codeCliHandlers['code_cli.read_config'](
        { targets: ['claude-settings', 'codex-auth', 'opencode-config'] as never },
        {} as never
      )
      expectNoSecretMaterial(res)
      const text = JSON.stringify(res)
      expect(text).not.toContain(G0_SENTINEL_SECRET)
      expect(text).not.toContain('sk-live-secret-1234567890')
      expect(text).not.toContain(`${CLI_BROKER_TOKEN_PREFIX}secret-lease-token`)
      expect(text).toContain('dark')
      expect(text).toContain('KEEP_FLAG')
      expect(res.files[2].content).toBe('[REDACTED_UNPARSEABLE_CONFIG]')
    })

    it('rejects raw credentials, broker tokens, duplicate keys and auth-file writes on write_config and retires apply_model_config', async () => {
      const codeCliStub = {
        readConfigFiles: vi.fn(),
        writeConfigFiles: vi.fn(async () => undefined)
      }
      MockApplicationUtils.setService('CodeCliService', codeCliStub)

      const badPayloads = [
        [{ target: 'codex-auth', content: JSON.stringify({ OPENAI_API_KEY: G0_SENTINEL_SECRET }) }],
        [
          {
            target: 'claude-settings',
            content: JSON.stringify({ env: { ANTHROPIC_AUTH_TOKEN: `${CLI_BROKER_TOKEN_PREFIX}abc` } })
          }
        ],
        [{ target: 'claude-settings', content: '{"a":"1","a":"2"}' }],
        [{ target: 'claude-settings', content: JSON.stringify({ env: { ANTHROPIC_API_KEY: '[REDACTED]' } }) }]
      ]
      for (const files of badPayloads) {
        const result = await codeCliHandlers['code_cli.write_config'](
          { cliTool: CodeCli.CLAUDE_CODE, files: files as never },
          {} as never
        )
        expect(result.success).toBe(false)
      }
      expect(codeCliStub.writeConfigFiles).not.toHaveBeenCalled()

      const applyResult = await codeCliHandlers['code_cli.apply_model_config']({} as never, {} as never)
      expect(applyResult.success).toBe(false)
    })
  })

  describe('R02 — customFetch routes active broker scope strictly through cliBrokerFetch', () => {
    it('blocks redirects, ignores env proxy, strips csb- and preserves main auth inside active broker transport scope', async () => {
      let capturedHeaders: http.IncomingHttpHeaders | undefined
      let attackerHits = 0
      let proxyHits = 0

      const attacker = await listenLoopback((_req, res) => {
        attackerHits += 1
        res.writeHead(200)
        res.end('attacker')
      })
      const proxyTrap = await listenLoopback((_req, res) => {
        proxyHits += 1
        res.writeHead(200)
        res.end('proxied')
      })
      const upstream = await listenLoopback((req, res) => {
        capturedHeaders = req.headers
        if (req.url === '/redirect') {
          res.writeHead(302, { location: `${attacker.origin}/steal` })
          res.end()
          return
        }
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end('{"ok":true}')
      })

      const prevProxy = process.env.HTTP_PROXY
      process.env.HTTP_PROXY = proxyTrap.origin
      try {
        await runWithCliBrokerTransport(
          {
            leaseId: 'lease-r02',
            providerId: 'local-loopback-test',
            uniqueModelId: 'local-loopback-test::m1',
            modelAddress: 'local-loopback-test:m1',
            endpointType: 'anthropic-messages',
            canonicalOrigin: upstream.origin,
            signal: new AbortController().signal
          },
          async () => {
            const resp = await customFetch(`${upstream.origin}/v1/messages`, {
              method: 'POST',
              headers: {
                'content-type': 'application/json',
                'x-api-key': 'sk-main-synthetic-r02',
                'x-goog-api-key': `${CLI_BROKER_TOKEN_PREFIX}must-be-stripped`,
                cookie: 'session=evil'
              },
              body: '{}'
            })
            expect(resp.status).toBe(200)
            expect(capturedHeaders?.['x-api-key']).toBe('sk-main-synthetic-r02')
            expect(capturedHeaders?.['x-goog-api-key']).toBeUndefined()
            expect(capturedHeaders?.cookie).toBeUndefined()
            expect(proxyHits).toBe(0)

            await expect(
              customFetch(`${upstream.origin}/redirect`, { method: 'POST', body: '{}' })
            ).rejects.toMatchObject({
              code: 'REDIRECT_BLOCKED'
            })
            expect(attackerHits).toBe(0)

            await expect(
              customFetch(`${attacker.origin}/v1/messages`, { method: 'POST', body: '{}' })
            ).rejects.toThrow()
            expect(attackerHits).toBe(0)
          }
        )
      } finally {
        if (prevProxy === undefined) delete process.env.HTTP_PROXY
        else process.env.HTTP_PROXY = prevProxy
        await Promise.all([upstream.close(), attacker.close(), proxyTrap.close()])
      }
    })
  })

  describe('R03 — live provider/model/origin enforcement on every broker request', () => {
    it('revokes lease with 403 when canonicalOrigin changes or provider is disabled mid-lease', async () => {
      await gatewayService._doInit()
      let liveOrigin = 'https://api.deepseek.com'
      let liveEnabled = true
      vi.spyOn(providerService, 'getByProviderId').mockImplementation(
        () => makeProvider('deepseek', liveOrigin, liveEnabled) as never
      )
      vi.spyOn(modelService, 'list').mockImplementation(() => [makeModel('deepseek', 'deepseek-chat', true) as never])

      const issued = await gatewayService.issueCliLease({
        sessionId: 'sess-r03',
        cliTool: CodeCli.CLAUDE_CODE,
        providerId: 'deepseek',
        uniqueModelId: 'deepseek::deepseek-chat',
        modelAddress: 'deepseek:deepseek-chat',
        endpointType: 'anthropic-messages',
        allowedPaths: ['/v1/messages'],
        canonicalOrigin: 'https://api.deepseek.com',
        launchKind: 'managed-child',
        limits: { maxRequests: 10, maxConcurrent: 2, maxRequestBytes: 4096, maxResponseBytes: 4096 }
      })

      // Drift canonicalOrigin mid-lease -> must fail 403 and permanently revoke lease.
      liveOrigin = 'https://attacker.example'
      const drifted = await fetch(`${issued.baseUrl}/v1/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${issued.apiKey}` },
        body: JSON.stringify({
          model: 'deepseek:deepseek-chat',
          max_tokens: 1,
          messages: [{ role: 'user', content: 'hi' }]
        })
      })
      expect(drifted.status).toBe(403)
      expect(issued.signal.aborted).toBe(true)
      expect(gatewayService.isCliBrokerRequest(new Headers({ authorization: `Bearer ${issued.apiKey}` }))).toBe(false)

      // Disable provider mid-lease -> must fail 403 and revoke.
      liveOrigin = 'https://api.deepseek.com'
      liveEnabled = true
      const issued2 = await gatewayService.issueCliLease({
        sessionId: 'sess-r03-2',
        cliTool: CodeCli.CLAUDE_CODE,
        providerId: 'deepseek',
        uniqueModelId: 'deepseek::deepseek-chat',
        modelAddress: 'deepseek:deepseek-chat',
        endpointType: 'anthropic-messages',
        allowedPaths: ['/v1/messages'],
        canonicalOrigin: 'https://api.deepseek.com',
        launchKind: 'managed-child',
        limits: { maxRequests: 10, maxConcurrent: 2, maxRequestBytes: 4096, maxResponseBytes: 4096 }
      })
      liveEnabled = false
      const disabledResp = await fetch(`${issued2.baseUrl}/v1/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${issued2.apiKey}` },
        body: JSON.stringify({
          model: 'deepseek:deepseek-chat',
          max_tokens: 1,
          messages: [{ role: 'user', content: 'hi' }]
        })
      })
      expect(disabledResp.status).toBe(403)
      expect(issued2.signal.aborted).toBe(true)
    })
  })

  describe('R04 — CodeCliService triggers legacy credential retirement automatically', () => {
    it('cleans seeded legacy Claude settings via CodeCliService.ensureLegacyCredentialsRetired()', async () => {
      const claudeDir = path.join(tempDir, '.claude')
      const settingsFile = path.join(claudeDir, 'settings.json')
      fs.mkdirSync(claudeDir, { recursive: true })
      fs.writeFileSync(
        settingsFile,
        JSON.stringify({ theme: 'dark', env: { KEEP: '1', ANTHROPIC_AUTH_TOKEN: G0_SENTINEL_SECRET } })
      )
      const prevHome = process.env.HOME
      const prevUserProfile = process.env.USERPROFILE
      process.env.HOME = tempDir
      process.env.USERPROFILE = tempDir
      try {
        const service = new CodeCliService()
        await service.ensureLegacyCredentialsRetired()
        const after = fs.readFileSync(settingsFile, 'utf8')
        expect(after).not.toContain(G0_SENTINEL_SECRET)
        expect(JSON.parse(after).theme).toBe('dark')
        expect(JSON.parse(after).env.KEEP).toBe('1')
      } finally {
        if (prevHome === undefined) delete process.env.HOME
        else process.env.HOME = prevHome
        if (prevUserProfile === undefined) delete process.env.USERPROFILE
        else process.env.USERPROFILE = prevUserProfile
      }
    })
  })

  describe('R05 & R06 — profile-scoped allowedPaths (incl. count_tokens) and child exit revocation', () => {
    it('issues Claude count_tokens only (no chat/responses) and Codex responses only, and revokes on real child exit', async () => {
      await gatewayService._doInit()
      vi.spyOn(providerService, 'getByProviderId').mockReturnValue(
        makeProvider('deepseek', 'https://api.deepseek.com', true) as never
      )
      vi.spyOn(modelService, 'getByKey').mockReturnValue(makeModel('deepseek', 'deepseek-chat', true) as never)
      vi.spyOn(modelService, 'list').mockReturnValue([makeModel('deepseek', 'deepseek-chat', true) as never])

      const claudeBinding = await bindLaunchModel(
        {
          presetId: 'claude',
          enabled: true,
          args: [],
          env: {},
          sourceModelId: 'deepseek::deepseek-chat',
          sourceModelViaGateway: true
        },
        {},
        { sessionId: 'sess-r05-claude', terminal: false }
      )
      const claudeToken = claudeBinding!.settingsEnv!.ANTHROPIC_AUTH_TOKEN
      const claudeScope = gatewayService.getCredentialScope(new Headers({ authorization: `Bearer ${claudeToken}` }))
      expect(claudeScope?.paths).toEqual(['/v1/messages', '/v1/messages/count_tokens'])

      const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
      try {
        claudeBinding!.attachChildProcess?.(child)
        expect(gatewayService.isCliBrokerRequest(new Headers({ authorization: `Bearer ${claudeToken}` }))).toBe(true)
        const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()))
        child.kill('SIGTERM')
        await exited
        expect(gatewayService.isCliBrokerRequest(new Headers({ authorization: `Bearer ${claudeToken}` }))).toBe(false)
      } finally {
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
        await claudeBinding?.dispose()
      }

      const codexBinding = await bindLaunchModel(
        {
          presetId: 'codex',
          enabled: true,
          args: [],
          env: {},
          sourceModelId: 'deepseek::deepseek-chat',
          sourceModelViaGateway: true
        },
        {},
        { sessionId: 'sess-r05-codex', terminal: false }
      )
      const codexToken = codexBinding!.env.CHERRY_STUDIO_API_KEY
      const codexScope = gatewayService.getCredentialScope(new Headers({ authorization: `Bearer ${codexToken}` }))
      expect(codexScope?.paths).toEqual(['/v1/responses'])

      // Already-exited child must revoke immediately.
      const deadChild = spawn(process.execPath, ['-e', 'process.exit(0)'], { stdio: 'ignore' })
      await new Promise<void>((resolve) => deadChild.once('exit', () => resolve()))
      codexBinding!.attachChildProcess?.(deadChild)
      expect(gatewayService.isCliBrokerRequest(new Headers({ authorization: `Bearer ${codexToken}` }))).toBe(false)
      await codexBinding?.dispose()
    })
  })

  describe('R07 — UI/backend certified tool inventory alignment', () => {
    it('keeps CERTIFIED_CLI_BROKER_TOOLS strictly aligned and narrower than GATEWAY_CAPABLE_CLI_TOOLS', () => {
      expect(GATEWAY_CAPABLE_CLI_TOOLS.size).toBe(12)
      expect([...CERTIFIED_CLI_BROKER_TOOLS].sort()).toEqual([CodeCli.CLAUDE_CODE, CodeCli.OPENAI_CODEX].sort())
    })
  })

  describe('R08 — maxResponseBytes streaming cutoff, active TTL timer and Vault lock/stop race', () => {
    it('cuts off streaming responses exceeding maxResponseBytes and expires active leases via timer', async () => {
      vi.useFakeTimers()
      const registry = createCliLeaseRegistry({ now: () => Date.now() })
      const lease = registry.issue({
        sessionId: 'sess-r08',
        cliTool: CodeCli.CLAUDE_CODE,
        providerId: 'deepseek',
        uniqueModelId: 'deepseek::deepseek-chat',
        modelAddress: 'deepseek:deepseek-chat',
        endpointType: 'anthropic-messages',
        allowedPaths: ['/v1/messages'],
        canonicalOrigin: 'https://api.deepseek.com',
        launchKind: 'terminal-detached',
        ttlMs: 5_000,
        limits: { maxRequests: 2, maxConcurrent: 1, maxRequestBytes: 1024, maxResponseBytes: 10 }
      })

      const acquired = registry.acquireSlot(lease.token, {
        method: 'POST',
        pathname: '/v1/messages',
        model: 'deepseek:deepseek-chat',
        requestBytes: 10
      })
      expect(acquired.ok).toBe(true)
      if (!acquired.ok) return

      const source = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array(6))
          controller.enqueue(new Uint8Array(8)) // total 14 > maxResponseBytes(10)
          controller.close()
        }
      })
      const wrapped = enforceCliResponseByteLimit(new Response(source), acquired.slot.recordResponseBytes, () =>
        acquired.slot.release()
      )
      const reader = wrapped.body!.getReader()
      const first = await reader.read()
      expect(first.value?.byteLength).toBe(6)
      await expect(reader.read()).rejects.toThrow(/maxResponseBytes/)
      expect(lease.signal.aborted).toBe(true)

      // Active TTL timer expires lease without any verify()/getStatus() poll.
      const ttlLease = registry.issue({
        sessionId: 'sess-r08-ttl',
        cliTool: CodeCli.CLAUDE_CODE,
        providerId: 'deepseek',
        uniqueModelId: 'deepseek::deepseek-chat',
        modelAddress: 'deepseek:deepseek-chat',
        endpointType: 'anthropic-messages',
        allowedPaths: ['/v1/messages'],
        canonicalOrigin: 'https://api.deepseek.com',
        launchKind: 'terminal-detached',
        ttlMs: 1_000,
        limits: { maxRequests: 2, maxConcurrent: 1, maxRequestBytes: 1024, maxResponseBytes: 1024 }
      })
      expect(ttlLease.signal.aborted).toBe(false)
      vi.advanceTimersByTime(1_000)
      expect(ttlLease.signal.aborted).toBe(true)
    })

    it('rejects issueCliLease if Vault locks concurrently during startup', async () => {
      await gatewayService._doInit()
      const slowStart = gatewayService.issueCliLease({
        sessionId: 'sess-r08-race',
        cliTool: CodeCli.CLAUDE_CODE,
        providerId: 'deepseek',
        uniqueModelId: 'deepseek::deepseek-chat',
        modelAddress: 'deepseek:deepseek-chat',
        endpointType: 'anthropic-messages',
        allowedPaths: ['/v1/messages'],
        canonicalOrigin: 'https://api.deepseek.com',
        launchKind: 'managed-child',
        limits: { maxRequests: 1, maxConcurrent: 1, maxRequestBytes: 1024, maxResponseBytes: 1024 }
      })
      credentialVault.lock()
      await expect(slowStart).rejects.toThrow(/Vault|lifecycle|locked/i)
    })
  })
})
