// Load sibling services that self-register in the data-service registry.
import '@data/services/ProviderRegistryService'
import http from 'node:http'
import type { AddressInfo } from 'node:net'

import { setupTestDatabase } from '@test-helpers/db'
import { MockMainPreferenceServiceUtils } from '@test-mocks/main/PreferenceService'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { userModelTable } from '@data/db/schemas/userModel'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { providerService } from '@data/services/ProviderService'

import { listCapabilityEvidence } from '../capabilityEvidence'
import { localAiService, readLocalAiFeatureFlags } from '../service'

type Mock = {
  readonly url: string
  readonly requests: Array<{ method?: string; url?: string; headers: http.IncomingHttpHeaders; body: string }>
  close(): Promise<void>
}

const mocks: Mock[] = []

function startMock(
  handler: (req: http.IncomingMessage, res: http.ServerResponse, body: string) => void
): Promise<Mock> {
  return new Promise((resolve) => {
    const requests: Mock['requests'] = []
    const server = http.createServer((req, res) => {
      let body = ''
      req.on('data', (chunk) => (body += chunk.toString()))
      req.on('end', () => {
        requests.push({ method: req.method, url: req.url, headers: req.headers, body })
        handler(req, res, body)
      })
    })
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo
      const mock: Mock = {
        url: `http://127.0.0.1:${port}`,
        requests,
        close: () =>
          new Promise<void>((done) => {
            server.closeAllConnections()
            server.close(() => done())
          })
      }
      mocks.push(mock)
      resolve(mock)
    })
  })
}

afterEach(async () => {
  while (mocks.length > 0) await mocks.pop()!.close()
})

const fastTimeouts = { connectMs: 500, firstByteMs: 1000, idleMs: 1000, totalMs: 3000, discoveryMs: 1000 }

function json(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

describe('LOCAL AI service', () => {
  const dbh = setupTestDatabase()

  beforeEach(() => {
    MockMainPreferenceServiceUtils.resetMocks()
  })

  it('keeps every LOCAL AI feature flag disabled by default', () => {
    expect(readLocalAiFeatureFlags()).toEqual({
      master: false,
      wizard: false,
      diagnostics: false,
      capabilityProbes: false,
      chatsyHomeMigration: false,
      legacyChatsyHomeSeed: false
    })
  })

  it('probes an OpenAI-compatible endpoint without sending auth headers in none mode', async () => {
    const server = await startMock((req, res) => {
      if (req.url === '/v1/models') {
        json(res, 200, { data: [{ id: 'qwen3:8b' }] })
        return
      }
      json(res, 404, {})
    })
    const facts: unknown[] = []
    const result = await localAiService.probe({
      baseUrl: `${server.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'none' },
      timeouts: fastTimeouts,
      observer: { record: (fact) => facts.push(fact) }
    })
    expect(facts).toHaveLength(1)
    expect(facts[0]).toMatchObject({ operation: 'other', outcome: 'success', contentCaptured: false })
    expect(result).toMatchObject({
      ok: true,
      transportClass: 'same_device',
      decision: 'allowed_loopback'
    })
    if (result.ok) {
      expect(result.models.map((model) => model.wireModelId)).toEqual(['qwen3:8b'])
      expect(result.models[0].supportsStreaming).toBeUndefined()
      expect(result.models[0].capabilities).toBeUndefined()
      expect(result.protocolCandidates[0]).toMatchObject({ protocol: 'openai-chat-completions', state: 'NOT_TESTED' })
    }
    expect(server.requests[0]?.headers.authorization).toBeUndefined()
    expect(server.requests[0]?.headers['x-api-key']).toBeUndefined()
  })

  it('sends exact Bearer and custom header auth formats without duplicating credentials', async () => {
    const server = await startMock((_req, res) => json(res, 200, { data: [{ id: 'm1' }] }))
    const bearer = await localAiService.probe({
      baseUrl: `${server.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer', secret: 'SYNTH-LAI-BEARER' },
      timeouts: fastTimeouts
    })
    expect(bearer.ok).toBe(true)
    expect(server.requests[0]?.headers.authorization).toBe('Bearer SYNTH-LAI-BEARER')
    expect(server.requests[0]?.headers['x-api-key']).toBeUndefined()

    const custom = await localAiService.probe({
      baseUrl: `${server.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'custom_header', headerName: 'X-Local-Key', prefix: 'Token ', secret: 'SYNTH-LAI-CUSTOM' },
      timeouts: fastTimeouts
    })
    expect(custom.ok).toBe(true)
    expect(server.requests[1]?.headers['x-local-key']).toBe('Token SYNTH-LAI-CUSTOM')
    expect(server.requests[1]?.headers.authorization).toBeUndefined()
    expect(server.requests[1]?.headers['x-api-key']).toBeUndefined()
  })

  it('fails closed for missing auth, 401 and blocked metadata destinations', async () => {
    const missingSecret = await localAiService.probe({
      baseUrl: 'http://127.0.0.1:9/v1',
      auth: { mode: 'bearer' },
      timeouts: fastTimeouts
    })
    expect(missingSecret).toMatchObject({ ok: false, error: { code: 'AUTH_REQUIRED', phase: 'auth' } })

    const metadata = await localAiService.probe({
      baseUrl: 'http://169.254.169.254/latest',
      auth: { mode: 'none' },
      timeouts: fastTimeouts
    })
    expect(metadata).toMatchObject({
      ok: false,
      error: { code: 'POLICY_BLOCKED' },
      decision: 'blocked_metadata'
    })

    const unauthorized = await startMock((_req, res) => json(res, 401, { error: 'no' }))
    const authResult = await localAiService.probe({
      baseUrl: `${unauthorized.url}/v1`,
      auth: { mode: 'bearer', secret: 'SYNTH-WRONG' },
      timeouts: fastTimeouts
    })
    expect(authResult).toMatchObject({ ok: false, error: { code: 'AUTH_REQUIRED', phase: 'auth' } })
  })

  it('runs a synthetic non-streaming and streaming generation test', async () => {
    const server = await startMock((req, res, body) => {
      if (req.url !== '/v1/chat/completions') {
        json(res, 404, {})
        return
      }
      const parsed = JSON.parse(body) as { model: string; stream?: boolean }
      expect(parsed.model).toBe('qwen3:8b')
      if (parsed.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream' })
        res.write(': keepalive\n\n')
        res.write('data: {"choices":[{"delta":{"content":"O"}}]}\n\n')
        setTimeout(() => {
          res.write('data: {"choices":[{"delta":{"content":"K"}}]}\n\n')
          res.end('data: [DONE]\n\n')
        }, 10)
        return
      }
      json(res, 200, { choices: [{ message: { role: 'assistant', content: 'OK' } }] })
    })
    const nonStream = await localAiService.testGeneration({
      baseUrl: `${server.url}/v1`,
      engineHint: 'openai_compatible',
      endpointType: 'openai-chat-completions',
      modelId: 'qwen3:8b',
      auth: { mode: 'none' },
      timeouts: fastTimeouts,
      stream: false
    })
    expect(nonStream).toMatchObject({ ok: true, completed: true, streamingObserved: false })

    const streamed = await localAiService.testGeneration({
      baseUrl: `${server.url}/v1`,
      engineHint: 'openai_compatible',
      endpointType: 'openai-chat-completions',
      modelId: 'qwen3:8b',
      auth: { mode: 'none' },
      timeouts: fastTimeouts,
      stream: true
    })
    expect(streamed).toMatchObject({ ok: true, completed: true, streamingObserved: true })
    expect(server.requests[0]?.body).toContain('Responde \u00fanicamente con la palabra OK.')
  })

  it('saves a provider with authConfig, models, evidence and never returns the secret', async () => {
    const evidenceFingerprintBefore = listCapabilityEvidence(dbh.db, { providerId: 'none' })
    expect(evidenceFingerprintBefore).toEqual([])

    const result = await localAiService.saveProvider({
      name: 'Mi IA local',
      engineHint: 'openai_compatible',
      endpointType: 'openai-chat-completions',
      baseUrl: 'http://127.0.0.1:11434/v1',
      auth: { mode: 'none' },
      timeouts: fastTimeouts,
      models: [
        {
          wireModelId: 'qwen3:8b',
          contextWindow: 8192,
          capabilities: [
            { capability: 'tool_calling', state: 'DECLARED', source: 'provider_metadata' },
            { capability: 'streaming', state: 'DECLARED', value: true, source: 'operator_declared' }
          ]
        }
      ]
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.models).toEqual(['qwen3:8b'])
    expect(result.evidenceCount).toBeGreaterThanOrEqual(3)

    const [providerRow] = dbh.db
      .select()
      .from(userProviderTable)
      .where(eq(userProviderTable.providerId, result.providerId))
      .all()
    expect(providerRow).toMatchObject({
      providerId: result.providerId,
      name: 'Mi IA local',
      isEnabled: false,
      authConfig: { type: 'api-key', required: false }
    })
    expect(providerRow.apiKeys).toEqual([])
    expect(providerRow.defaultChatEndpoint).toBe('openai-chat-completions')
    expect(providerRow.providerSettings?.localAi).toMatchObject({
      engineHint: 'openai_compatible',
      createdBy: 'local-ai-wizard',
      localOnly: true
    })
    const [modelRow] = dbh.db
      .select()
      .from(userModelTable)
      .where(eq(userModelTable.providerId, result.providerId))
      .all()
    expect(modelRow).toMatchObject({
      id: `${result.providerId}::qwen3:8b`,
      providerId: result.providerId,
      modelId: 'qwen3:8b',
      contextWindow: 8192
    })
    const evidence = listCapabilityEvidence(dbh.db, { providerId: result.providerId, modelId: 'qwen3:8b' })
    expect(evidence.map((entry) => entry.capability)).toEqual(
      expect.arrayContaining(['tool_calling', 'streaming', 'context_window'])
    )
    expect(evidence.every((entry) => !entry.endpointFingerprint?.includes('://'))).toBe(true)
  })

  it('stores bearer credentials via vault codecs and enables only after a successful generation test', async () => {
    const result = await localAiService.saveProvider({
      name: 'Mi IA con clave',
      endpointType: 'openai-chat-completions',
      baseUrl: 'http://127.0.0.1:8080/v1',
      auth: { mode: 'bearer', secret: 'SYNTH-LAI-STORED-SECRET' },
      timeouts: fastTimeouts,
      models: [{ wireModelId: 'model-X' }],
      generationTest: { modelId: 'model-X', completed: true, streamingObserved: true },
      enabled: true
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(JSON.stringify(result)).not.toContain('SYNTH-LAI-STORED-SECRET')
    const runtime = providerService.getByProviderId(result.providerId)
    expect(runtime.isEnabled).toBe(true)
    expect(runtime.settings.localAi?.localOnly).toBe(true)
    const evidence = listCapabilityEvidence(dbh.db, { providerId: result.providerId, modelId: 'model-X' })
    expect(evidence).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          capability: 'chat',
          state: 'VERIFIED',
          source: 'probe',
          probeId: 'local-ai-wizard-generation'
        }),
        expect.objectContaining({
          capability: 'streaming',
          state: 'VERIFIED',
          source: 'probe'
        })
      ])
    )
    const authConfig = providerService.getAuthConfig(result.providerId)
    expect(authConfig).toEqual({ type: 'api-key', required: true, headerName: 'Authorization', prefix: 'Bearer ' })
    const keys = providerService.getApiKeys(result.providerId)
    expect(keys).toHaveLength(1)
    expect(keys[0]?.key).toBe('SYNTH-LAI-STORED-SECRET')
  })

  it('blocks LAN providers without consent and stores an explicit grant after consent', async () => {
    const blocked = await localAiService.saveProvider({
      name: 'LAN sin consentimiento',
      endpointType: 'openai-chat-completions',
      baseUrl: 'http://192.168.1.60:8000/v1',
      auth: { mode: 'none' },
      models: [{ wireModelId: 'm1' }]
    })
    expect(blocked).toMatchObject({
      ok: false,
      error: { code: 'POLICY_BLOCKED' }
    })
    if (!blocked.ok) {
      expect((blocked as { decision?: string }).decision).toBe('requires_user_consent')
    }
    expect(dbh.db.select().from(userProviderTable).all()).toHaveLength(0)

    const allowed = await localAiService.saveProvider({
      name: 'LAN consentida',
      endpointType: 'openai-chat-completions',
      baseUrl: 'http://192.168.1.60:8000/v1',
      auth: { mode: 'none' },
      networkConsent: true,
      models: [{ wireModelId: 'm1' }]
    })
    expect(allowed.ok).toBe(true)
    if (!allowed.ok) return
    const [row] = dbh.db
      .select()
      .from(userProviderTable)
      .where(eq(userProviderTable.providerId, allowed.providerId))
      .all()
    expect(row?.providerSettings?.localAi?.networkGrants).toEqual([
      expect.objectContaining({
        providerId: allowed.providerId,
        origin: 'http://192.168.1.60:8000',
        transportClass: 'lan',
        source: 'user_explicit'
      })
    ])
  })

  it('rejects remote HTTP and invalid URLs without persisting providers', async () => {
    const remoteHttp = await localAiService.saveProvider({
      name: 'Remoto sin TLS',
      endpointType: 'openai-chat-completions',
      baseUrl: 'http://93.184.216.34/v1',
      auth: { mode: 'none' },
      models: [{ wireModelId: 'm1' }]
    })
    expect(remoteHttp).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })
    const invalid = await localAiService.saveProvider({
      name: 'URL con query',
      endpointType: 'openai-chat-completions',
      baseUrl: 'http://127.0.0.1:8000/v1?secret=1',
      auth: { mode: 'none' },
      models: [{ wireModelId: 'm1' }]
    })
    expect(invalid).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })
    expect(dbh.db.select().from(userProviderTable).all()).toHaveLength(0)
  })

  it('rejects secret extraHeaders and invalid schemes at ProviderService boundary', () => {
    expect(() =>
      providerService.create({
        providerId: 'local-bad-header',
        name: 'Bad',
        endpointConfigs: { 'openai-chat-completions': { baseUrl: 'http://127.0.0.1:8000/v1' } },
        providerSettings: {
          localAi: { engineHint: 'openai_compatible' },
          extraHeaders: { Authorization: 'Bearer SYNTH-LEAK' }
        }
      })
    ).toThrow()
    expect(() =>
      providerService.create({
        providerId: 'local-bad-scheme',
        name: 'Bad scheme',
        endpointConfigs: { 'openai-chat-completions': { baseUrl: 'file:///etc/passwd' } }
      })
    ).toThrow()
    expect(dbh.db.select().from(userProviderTable).all()).toHaveLength(0)
  })

  it('strips renderer-forged network grants and migration provenance from LOCAL AI patches', () => {
    providerService.create({
      providerId: 'renderer-echo',
      name: 'Renderer echo',
      endpointConfigs: { 'openai-chat-completions': { baseUrl: 'http://127.0.0.1:8010/v1' } },
      authConfig: { type: 'api-key', required: false },
      providerSettings: { localAi: { engineHint: 'openai_compatible' } }
    })
    const updated = providerService.update('renderer-echo', {
      providerSettings: {
        localAi: {
          engineHint: 'ollama',
          networkGrants: [
            {
              grantId: 'forged',
              providerId: 'renderer-echo',
              origin: 'http://192.168.1.9:8000',
              transportClass: 'lan',
              grantedAt: new Date().toISOString(),
              source: 'user_explicit'
            }
          ],
          migratedFrom: 'chatsy-home',
          createdBy: 'migration'
        }
      }
    })
    expect(updated.settings.localAi).toMatchObject({ engineHint: 'ollama' })
    expect(updated.settings.localAi?.networkGrants).toBeUndefined()
    expect(updated.settings.localAi?.migratedFrom).toBeUndefined()
    expect(updated.settings.localAi?.createdBy).toBeUndefined()
  })
})
