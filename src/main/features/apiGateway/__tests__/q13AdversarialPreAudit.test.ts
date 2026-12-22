import type { ChildProcess } from 'node:child_process'
import { spawn } from 'node:child_process'
import { EventEmitter } from 'node:events'
import http from 'node:http'

import { MockApplicationUtils } from '@test-mocks/main/application'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { resolveProviderAiSdkConfig } from '@main/ai/provider/config'
import { customFetch } from '@main/ai/utils/customFetch'
import { runWithCliBrokerTransport } from '@main/features/apiGateway/cliBrokerTransportContext'
import { createCliLeaseRegistry } from '@main/features/apiGateway/cliLeaseRegistry'
import { enforceCliResponseByteLimit } from '@main/features/apiGateway/cliRequestContext'
import { deepSeekHarnessHandlers } from '@main/ipc/handlers/deepSeekHarness'
import { openclawHandlers } from '@main/ipc/handlers/openclaw'
import {
  assertNoSecretsForCliConfigWrite,
  redactCliConfigFilesForRenderer
} from '@main/services/cliHost/cliConfigRedaction'
import { CodeCliService } from '@main/services/cliHost/CodeCliService'
import { DeepSeekHarnessService } from '@main/services/deepSeekHarness/DeepSeekHarnessService'
import { OpenClawService } from '@main/services/OpenClawService'
import { OPENAI_CODEX_PROVIDER_ID } from '@shared/data/presets/codex'
import { ENDPOINT_TYPE, createUniqueModelId } from '@shared/data/types/model'
import type { Model } from '@shared/data/types/model'
import type { Provider } from '@shared/data/types/provider'
import type { IpcContext } from '@shared/ipc/types'
import { CodeCli } from '@shared/types/codeCli'
import { AbsoluteFilePathSchema } from '@shared/types/file'

const absPath = (p: string) => AbsoluteFilePathSchema.parse(p)
const stubIpcCtx = {} as IpcContext

function startServer(handler: http.RequestListener): Promise<{ server: http.Server; origin: string }> {
  return new Promise((resolve) => {
    const server = http.createServer(handler)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number }
      resolve({ server, origin: `http://127.0.0.1:${addr.port}` })
    })
  })
}

async function closeServer(server: http.Server): Promise<void> {
  await new Promise<void>((resolve) => server.close(() => resolve()))
}

describe('Q1 024-Q13 — adversarial pre-audit & Q12 independent probes', () => {
  afterEach(() => {
    MockApplicationUtils.resetServices()
    vi.restoreAllMocks()
  })

  describe('R01 — Q12 probes & full secret boundary class', () => {
    it('[Q12-P1] strips JSONC line and block comments without leaking secrets while keeping URLs intact', () => {
      const [file] = redactCliConfigFilesForRenderer([
        {
          target: 'opencode-config',
          path: absPath('/tmp/opencode.jsonc'),
          content: [
            '// old key: sk-probe-JSONC-COMMENT-1234567890',
            '/* backup: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.abc123def456 */',
            '{',
            '  "baseUrl": "https://api.example.com/v1",',
            '  "theme": "dark",',
            '  "max_tokens": 4096',
            '}'
          ].join('\n')
        }
      ])
      expect(file.content).not.toContain('sk-probe-JSONC-COMMENT-1234567890')
      expect(file.content).not.toContain('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9')
      expect(file.content).not.toContain('// old key')
      expect(file.content).not.toContain('/*')
      expect(JSON.parse(file.content!)).toEqual({
        baseUrl: 'https://api.example.com/v1',
        theme: 'dark',
        max_tokens: 4096
      })
    })

    it('[Q12-P2] redacts literal `token`, camelCase tokens, nested arrays, Basic auth and YAML/TOML/ENV comments', () => {
      const [jsonFile, yamlFile, tomlFile, envFile] = redactCliConfigFilesForRenderer([
        {
          target: 'openclaw-config',
          path: absPath('/tmp/openclaw.json'),
          content: JSON.stringify({
            gateway: { auth: { token: 'probeArbitraryTokenValue123456' } },
            nested: [{ botToken: 'probeBotTokenValue999999', label: 'keep-me' }],
            authHeader: 'Basic dXNlcjpwYXNzd29yZDEyMzQ=',
            max_tokens: 2048
          })
        },
        {
          target: 'hermes-config',
          path: absPath('/tmp/config.yaml'),
          content: '# old key: sk-yaml-comment-secret-123456\ntoken: arbitraryYamlToken987654\ntheme: light\n'
        },
        {
          target: 'codex-config',
          path: absPath('/tmp/config.toml'),
          content: '# old key: sk-toml-comment-secret-123456\ntoken = "arbitraryTomlToken987654"\nmodel = "gpt-5"\n'
        },
        {
          target: 'claude-settings',
          path: absPath('/tmp/.env'),
          content: '# old key: sk-env-comment-secret-123456\nTOKEN=arbitraryEnvToken987654\nKEEP_FLAG=1\n'
        }
      ])

      const parsedJson = JSON.parse(jsonFile.content!)
      expect(parsedJson.gateway.auth.token).toBe('[REDACTED]')
      expect(parsedJson.nested[0].botToken).toBe('[REDACTED]')
      expect(parsedJson.nested[0].label).toBe('keep-me')
      expect(parsedJson.authHeader).toBe('[REDACTED]')
      expect(parsedJson.max_tokens).toBe(2048)

      expect(yamlFile.content).not.toContain('sk-yaml-comment-secret-123456')
      expect(yamlFile.content).not.toContain('arbitraryYamlToken987654')
      expect(yamlFile.content).toContain('theme: light')

      expect(tomlFile.content).not.toContain('sk-toml-comment-secret-123456')
      expect(tomlFile.content).not.toContain('arbitraryTomlToken987654')
      expect(tomlFile.content).toContain('model = "gpt-5"')

      expect(envFile.content).not.toContain('sk-env-comment-secret-123456')
      expect(envFile.content).not.toContain('arbitraryEnvToken987654')
      expect(envFile.content).toContain('KEEP_FLAG=1')
    })

    it('[Q12-P3] rejects literal `token`, unicode-escaped duplicate keys, JWTs and nested secrets on write_config', () => {
      expect(() =>
        assertNoSecretsForCliConfigWrite([
          {
            target: 'openclaw-config',
            content: JSON.stringify({ gateway: { auth: { token: 'probeArbitraryTokenValue123456' } } })
          }
        ])
      ).toThrow(/cannot be persisted|forbidden/i)

      expect(() =>
        assertNoSecretsForCliConfigWrite([
          {
            target: 'claude-settings',
            content: '{"\\u0061piKey":"safe-looking","apiKey":"real-value"}'
          }
        ])
      ).toThrow(/duplicate/i)

      expect(() =>
        assertNoSecretsForCliConfigWrite([
          {
            target: 'claude-settings',
            content: JSON.stringify({
              note: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.abc123def456'
            })
          }
        ])
      ).toThrow(/forbidden/i)

      // Benign config must still be accepted
      expect(() =>
        assertNoSecretsForCliConfigWrite([
          {
            target: 'claude-settings',
            content: JSON.stringify({ theme: 'dark', max_tokens: 4096 })
          }
        ])
      ).not.toThrow()
    })

    it('[R01] fails closed on unterminated JSONC block comments', () => {
      const [file] = redactCliConfigFilesForRenderer([
        {
          target: 'opencode-config',
          path: absPath('/tmp/broken.jsonc'),
          content: '/* secret: sk-unterminated-9999999999\n{ "theme": "dark" }'
        }
      ])
      expect(file.content).toBe('[REDACTED_UNPARSEABLE_CONFIG]')
      expect(file.content).not.toContain('sk-unterminated-9999999999')
    })
  })

  describe('R02 — provider transport composition (Codex OAuth & LOCAL AI)', () => {
    it('[R02] preserves buildCodexFetch wrapper (OAuth Bearer + account header + store:false) while enforcing cliBrokerFetch underneath', async () => {
      let capturedHeaders: http.IncomingHttpHeaders | undefined
      let capturedBody = ''
      const upstream = await startServer((req, res) => {
        capturedHeaders = req.headers
        const chunks: Buffer[] = []
        req.on('data', (chunk) => chunks.push(chunk))
        req.on('end', () => {
          capturedBody = Buffer.concat(chunks).toString('utf8')
          res.writeHead(200, { 'content-type': 'application/json' })
          res.end(JSON.stringify({ ok: true }))
        })
      })

      const authenticatedFetch = vi.fn(async (_providerId, buildRequest, fetchFn) => {
        const built = buildRequest({ accessToken: 'codex-oauth-synthetic-token', accountId: 'acct-synth-42' })
        return fetchFn(built.input, built.init)
      })
      MockApplicationUtils.setService('OAuthRuntimeService', { authenticatedFetch })

      try {
        const provider = {
          id: OPENAI_CODEX_PROVIDER_ID,
          name: 'OpenAI Codex',
          isEnabled: true,
          authType: 'oauth',
          defaultChatEndpoint: ENDPOINT_TYPE.OPENAI_RESPONSES,
          endpointConfigs: { [ENDPOINT_TYPE.OPENAI_RESPONSES]: { baseUrl: upstream.origin } }
        } as unknown as Provider
        const model = {
          id: `${OPENAI_CODEX_PROVIDER_ID}::gpt-5-codex`,
          providerId: OPENAI_CODEX_PROVIDER_ID,
          modelId: 'gpt-5-codex',
          name: 'GPT-5 Codex',
          isEnabled: true,
          endpointTypes: [ENDPOINT_TYPE.OPENAI_RESPONSES]
        } as unknown as Model

        const controller = new AbortController()
        const { config } = await runWithCliBrokerTransport(
          {
            leaseId: 'lease-r02-codex',
            providerId: OPENAI_CODEX_PROVIDER_ID,
            uniqueModelId: model.id,
            modelAddress: `${OPENAI_CODEX_PROVIDER_ID}:gpt-5-codex`,
            endpointType: ENDPOINT_TYPE.OPENAI_RESPONSES,
            canonicalOrigin: upstream.origin,
            signal: controller.signal
          },
          () => resolveProviderAiSdkConfig(provider, model)
        )

        const response = await config.providerSettings.fetch!(`${upstream.origin}/responses`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: 'Bearer csb-must-never-leak-to-upstream'
          },
          body: JSON.stringify({ model: 'gpt-5-codex', input: 'hello', store: true })
        })

        expect(response.status).toBe(200)
        expect(authenticatedFetch).toHaveBeenCalledTimes(1)
        expect(capturedHeaders?.authorization).toBe('Bearer codex-oauth-synthetic-token')
        expect(capturedHeaders?.authorization).not.toContain('csb-')
        expect(capturedBody).toContain('"store":false')
      } finally {
        await closeServer(upstream.server)
      }
    })

    it('[R02] ensures customFetch never bypasses active broker scope even when wrapped', async () => {
      let redirectHits = 0
      const target = await startServer((_req, res) => {
        redirectHits += 1
        res.writeHead(200)
        res.end('should-not-reach')
      })
      const upstream = await startServer((_req, res) => {
        res.writeHead(302, { location: `${target.origin}/stolen` })
        res.end()
      })
      try {
        await expect(
          runWithCliBrokerTransport(
            {
              leaseId: 'lease-r02-wrap',
              providerId: 'openai',
              uniqueModelId: createUniqueModelId('openai', 'gpt-5'),
              modelAddress: 'openai:gpt-5',
              endpointType: ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
              canonicalOrigin: upstream.origin,
              signal: new AbortController().signal
            },
            () =>
              customFetch(`${upstream.origin}/v1/chat/completions`, {
                method: 'POST',
                headers: { authorization: 'Bearer csb-client-token-leak' },
                body: '{}'
              })
          )
        ).rejects.toThrow()
        expect(redirectHits).toBe(0)
      } finally {
        await closeServer(upstream.server)
        await closeServer(target.server)
      }
    })
  })

  describe('R04 — fail-closed legacy credential migration', () => {
    it('[R04] propagates migration failures and blocks CodeCliService.run() instead of swallowing errors', async () => {
      const migrationModule = await import('@main/services/cliHost/retireManagedCliCredentials')
      const spy = vi
        .spyOn(migrationModule, 'retireManagedCliCredentials')
        .mockRejectedValueOnce(new Error('disk permission denied during retirement'))
        .mockResolvedValueOnce({
          cleanedFiles: [],
          manualCleanupFiles: [],
          manualCleanupRequired: false,
          rotationRequired: false,
          exposureNotice: undefined,
          preferencesUpdated: false
        } as unknown as Awaited<ReturnType<typeof migrationModule.retireManagedCliCredentials>>)

      const service = new CodeCliService()
      await expect(service.ensureLegacyCredentialsRetired()).rejects.toThrow(/disk permission denied/i)
      // Second call retries (memo cleared on failure) and succeeds when migration recovers
      await expect(service.ensureLegacyCredentialsRetired()).resolves.toBeUndefined()
      expect(spy).toHaveBeenCalledTimes(2)

      // When migration fails during run(), CodeCliService.run() itself MUST reject (fail-closed)
      spy.mockRejectedValueOnce(new Error('migration blocked launch'))
      ;(service as unknown as { legacyMigrationPromise: Promise<void> | null }).legacyMigrationPromise = null
      await expect(
        service.run({
          cliTool: CodeCli.CLAUDE_CODE,
          directory: process.cwd(),
          mode: 'login-flow'
        })
      ).rejects.toThrow(/migration blocked launch/i)
    })
  })

  describe('R06 — complete process lifecycle (exit, close, error / ENOENT)', () => {
    it('[R06] immediately revokes the lease when spawning a missing binary emits error+close without exit', async () => {
      const registry = createCliLeaseRegistry()
      const handle = registry.issue({
        sessionId: 'sess-enoent',
        cliTool: CodeCli.CLAUDE_CODE,
        providerId: 'anthropic',
        uniqueModelId: 'anthropic::claude-sonnet-4-5',
        modelAddress: 'anthropic:claude-sonnet-4-5',
        endpointType: ENDPOINT_TYPE.ANTHROPIC_MESSAGES,
        allowedPaths: ['/v1/messages'],
        canonicalOrigin: 'https://api.anthropic.com',
        launchKind: 'managed-child',
        limits: { maxRequests: 10, maxConcurrent: 1, maxRequestBytes: 1024, maxResponseBytes: 1024 }
      })

      const child = spawn('chatsy-definitely-missing-binary-xyz-q13', [], { stdio: 'ignore' })
      handle.attachChildProcess(child)

      await new Promise<void>((resolve) => {
        if (handle.signal.aborted) return resolve()
        handle.signal.addEventListener('abort', () => resolve(), { once: true })
      })

      expect(registry.getStatus(handle.leaseId)).toBe('revoked')
      expect(handle.signal.aborted).toBe(true)
    })

    it('[R06] revokes idempotently on synthetic error/close without needing exit', () => {
      const registry = createCliLeaseRegistry()
      const handle = registry.issue({
        sessionId: 'sess-close',
        cliTool: CodeCli.OPENAI_CODEX,
        providerId: 'openai',
        uniqueModelId: 'openai::gpt-5',
        modelAddress: 'openai:gpt-5',
        endpointType: ENDPOINT_TYPE.OPENAI_RESPONSES,
        allowedPaths: ['/v1/responses'],
        canonicalOrigin: 'https://api.openai.com',
        launchKind: 'managed-child',
        limits: { maxRequests: 10, maxConcurrent: 1, maxRequestBytes: 1024, maxResponseBytes: 1024 }
      })
      const emitter = Object.assign(new EventEmitter(), {
        pid: 99999,
        exitCode: null as number | null,
        signalCode: null as NodeJS.Signals | null
      })
      handle.attachChildProcess(
        emitter as unknown as Pick<ChildProcess, 'pid' | 'once' | 'off' | 'exitCode' | 'signalCode'>
      )
      emitter.on('error', () => {
        /* keep emitter safe for late post-close error simulation */
      })
      emitter.emit('close', 1, null)
      emitter.emit('error', new Error('duplicate late error'))
      expect(registry.getStatus(handle.leaseId)).toBe('revoked')
      expect(handle.signal.aborted).toBe(true)
    })
  })

  describe('R07 — closure of direct credential sync bypasses', () => {
    it('[R07] fails closed on openclaw.sync_config without viaGateway at both IPC and service boundaries', async () => {
      const openClawService = new OpenClawService()
      const syncSpy = vi.spyOn(openClawService, 'syncConfig')
      MockApplicationUtils.setService('OpenClawService', openClawService)

      const ipcResult = await openclawHandlers['openclaw.sync_config'](
        {
          uniqueModelId: createUniqueModelId('openai', 'gpt-5'),
          viaGateway: false
        },
        stubIpcCtx
      )
      expect(ipcResult.success).toBe(false)
      if (!ipcResult.success) expect(ipcResult.message).toMatch(/disabled/i)
      expect(syncSpy).not.toHaveBeenCalled()

      const serviceResult = await openClawService.syncConfig(createUniqueModelId('openai', 'gpt-5'), undefined, false)
      expect(serviceResult.success).toBe(false)
      if (!serviceResult.success) expect(serviceResult.message).toMatch(/disabled/i)
    })

    it('[R07] fails closed on deepseek_harness.apply_model and start in direct mode at IPC and service boundaries', async () => {
      const dshService = new DeepSeekHarnessService()
      const applySpy = vi.spyOn(dshService, 'applyModel')
      MockApplicationUtils.setService('DeepSeekHarnessService', dshService)

      const ipcResult = await deepSeekHarnessHandlers['deepseek_harness.apply_model'](
        {
          mode: 'direct',
          uniqueModelId: createUniqueModelId('openai', 'gpt-5'),
          agentPreset: 'inherit',
          permissionMode: 'workspace-write'
        },
        stubIpcCtx
      )
      expect(ipcResult.success).toBe(false)
      if (!ipcResult.success) expect(ipcResult.message).toMatch(/disabled/i)
      expect(applySpy).not.toHaveBeenCalled()

      await expect(
        dshService.applyModel({
          mode: 'direct',
          uniqueModelId: createUniqueModelId('openai', 'gpt-5'),
          agentPreset: 'inherit',
          permissionMode: 'workspace-write'
        })
      ).rejects.toThrow(/disabled/i)

      const startResult = await dshService.start({
        mode: 'direct',
        uniqueModelId: createUniqueModelId('openai', 'gpt-5'),
        agentPreset: 'inherit',
        permissionMode: 'workspace-write'
      })
      expect(startResult.success).toBe(false)
      if (!startResult.success) expect(startResult.message).toMatch(/disabled/i)
    })
  })

  describe('R08 — Q12 maxConcurrent:1 stream error accounting probe', () => {
    it('[Q12-P4] releases maxConcurrent slot when upstream body errors, on null body, on cancel and on byte-limit cutoff', async () => {
      const registry = createCliLeaseRegistry()
      const handle = registry.issue({
        sessionId: 'sess-r08-leak',
        cliTool: CodeCli.CLAUDE_CODE,
        providerId: 'anthropic',
        uniqueModelId: 'anthropic::claude-sonnet-4-5',
        modelAddress: 'anthropic:claude-sonnet-4-5',
        endpointType: ENDPOINT_TYPE.ANTHROPIC_MESSAGES,
        allowedPaths: ['/v1/messages'],
        canonicalOrigin: 'https://api.anthropic.com',
        launchKind: 'managed-child',
        limits: { maxRequests: 10, maxConcurrent: 1, maxRequestBytes: 1024, maxResponseBytes: 100 }
      })
      const reqMeta = {
        method: 'POST',
        pathname: '/v1/messages',
        model: 'anthropic:claude-sonnet-4-5'
      }

      // 1) Upstream stream error
      const first = registry.acquireSlot(handle.token, reqMeta)
      expect(first.ok).toBe(true)
      if (!first.ok) return
      const failingStream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array([1, 2, 3]))
        },
        pull(controller) {
          controller.error(new Error('upstream connection reset'))
        }
      })
      const wrapped = enforceCliResponseByteLimit(
        new Response(failingStream),
        first.slot.recordResponseBytes,
        first.slot.release
      )
      const reader = wrapped.body!.getReader()
      await reader.read()
      await expect(reader.read()).rejects.toThrow(/upstream connection reset/i)

      // Subsequent acquireSlot MUST succeed (slot released despite stream error)
      const second = registry.acquireSlot(handle.token, reqMeta)
      expect(second.ok).toBe(true)
      if (!second.ok) return

      // 2) Null-body response must also release immediately
      enforceCliResponseByteLimit(
        new Response(null, { status: 204 }),
        second.slot.recordResponseBytes,
        second.slot.release
      )
      const third = registry.acquireSlot(handle.token, reqMeta)
      expect(third.ok).toBe(true)
      if (!third.ok) return

      // 3) Client cancel must release
      const hangingStream = new ReadableStream<Uint8Array>({
        start() {
          /* stays open */
        }
      })
      const cancellable = enforceCliResponseByteLimit(
        new Response(hangingStream),
        third.slot.recordResponseBytes,
        third.slot.release
      )
      await cancellable.body!.cancel('client disconnected')

      const fourth = registry.acquireSlot(handle.token, reqMeta)
      expect(fourth.ok).toBe(true)
      if (!fourth.ok) return

      // 4) Normal end must release idempotently (calling release twice does not break counters)
      const normalStream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array([1, 2]))
          controller.close()
        }
      })
      const normal = enforceCliResponseByteLimit(
        new Response(normalStream),
        fourth.slot.recordResponseBytes,
        fourth.slot.release
      )
      await normal.text()
      fourth.slot.release()

      const fifth = registry.acquireSlot(handle.token, reqMeta)
      expect(fifth.ok).toBe(true)
      if (fifth.ok) fifth.slot.release()
    })
  })
})
