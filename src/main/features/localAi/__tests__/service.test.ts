// Load sibling services that self-register in the data-service registry.
import '@data/services/ProviderRegistryService'
import http from 'node:http'
import type { AddressInfo } from 'node:net'

import { setupTestDatabase } from '@test-helpers/db'
import { MockMainPreferenceServiceUtils } from '@test-mocks/main/PreferenceService'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { userModelTable } from '@data/db/schemas/userModel'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { providerService } from '@data/services/ProviderService'
import { defaultHeaders } from '@main/ai/utils/provider'
import { isSensitiveExtraHeaderName } from '@shared/data/localAi/authMapping'
import type { ProviderSettings } from '@shared/data/types/provider'
import { maskApiKeyForDisplay } from '@shared/utils/api'

import { sanitizeLocalAiExtraHeaders } from '../auth'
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
  vi.restoreAllMocks()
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

  it('stores bearer credentials via vault codecs and enables only after a main-run generation receipt', async () => {
    const server = await startMock((req, res, body) => {
      if (req.url !== '/v1/chat/completions') {
        json(res, 404, {})
        return
      }
      const parsed = JSON.parse(body) as { stream?: boolean }
      if (parsed.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream' })
        res.write('data: {"choices":[{"delta":{"content":"OK"}}]}\n\n')
        res.end('data: [DONE]\n\n')
        return
      }
      json(res, 200, { choices: [{ message: { role: 'assistant', content: 'OK' } }] })
    })
    const generation = await localAiService.testGeneration({
      baseUrl: `${server.url}/v1`,
      engineHint: 'openai_compatible',
      endpointType: 'openai-chat-completions',
      modelId: 'model-X',
      auth: { mode: 'bearer', secret: 'SYNTH-LAI-STORED-SECRET' },
      timeouts: fastTimeouts,
      stream: true
    })
    expect(generation).toMatchObject({ ok: true, completed: true, streamingObserved: true })
    if (!generation.ok) return
    expect(generation.generationReceipt).toBeTruthy()
    expect(server.requests[0]?.headers.authorization).toBe('Bearer SYNTH-LAI-STORED-SECRET')

    const result = await localAiService.saveProvider({
      name: 'Mi IA con clave',
      endpointType: 'openai-chat-completions',
      baseUrl: `${server.url}/v1`,
      auth: { mode: 'bearer', secret: 'SYNTH-LAI-STORED-SECRET' },
      timeouts: fastTimeouts,
      models: [{ wireModelId: 'model-X' }],
      generationReceipt: generation.generationReceipt,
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

  it('rejects every sensitive extraHeaders pattern case-insensitively on create and update (E22-02)', () => {
    const sensitiveNames = [
      'Authorization',
      'authorization',
      'Proxy-Authorization',
      'Cookie',
      'Set-Cookie',
      'X-Api-Key',
      'x-api-key',
      'X-Goog-Api-Key',
      'API_KEY',
      'MyApiKey',
      'X-Auth-Token',
      'X-CSRF-Token',
      'My-Token',
      'X-Auth-Secret',
      'X-Client-Secret',
      'MySecret',
      'X-Password',
      'DB-Password',
      'X-Auth',
      'X-Authentication',
      'X-AUTH-SECRET'
    ]
    for (const name of sensitiveNames) {
      expect(isSensitiveExtraHeaderName(name)).toBe(true)
    }
    for (const name of sensitiveNames) {
      expect(() =>
        providerService.create({
          providerId: `local-pattern-${name.toLowerCase()}`,
          name: 'Bad pattern',
          endpointConfigs: { 'openai-chat-completions': { baseUrl: 'http://127.0.0.1:8000/v1' } },
          providerSettings: {
            localAi: { engineHint: 'openai_compatible' },
            extraHeaders: { [name]: 'SYNTH-PATTERN-LEAK' }
          }
        })
      ).toThrow()
    }
    expect(dbh.db.select().from(userProviderTable).all()).toHaveLength(0)

    const allowed = providerService.create({
      providerId: 'local-safe-headers',
      name: 'Safe headers',
      endpointConfigs: { 'openai-chat-completions': { baseUrl: 'http://127.0.0.1:8000/v1' } },
      providerSettings: {
        localAi: { engineHint: 'openai_compatible' },
        extraHeaders: { 'HTTP-Referer': 'https://example.invalid', 'X-Title': 'Local', 'X-Custom': 'keep' }
      }
    })
    expect(allowed.settings.extraHeaders).toMatchObject({ 'X-Custom': 'keep' })
    for (const name of ['HTTP-Referer', 'X-Title', 'X-Custom', 'X-Trace-Id', 'X-Key-Name']) {
      expect(isSensitiveExtraHeaderName(name)).toBe(false)
    }
    expect(
      sanitizeLocalAiExtraHeaders({
        'X-Auth-Secret': 'a',
        'X-Goog-Api-Key': 'b',
        'X-CSRF-Token': 'c',
        'X-Custom': 'keep'
      })
    ).toEqual({ 'X-Custom': 'keep' })
    expect(() =>
      providerService.update('local-safe-headers', {
        providerSettings: { extraHeaders: { 'X-Goog-Api-Key': 'SYNTH-UPDATE-LEAK' } }
      })
    ).toThrow()
    expect(providerService.getByProviderId('local-safe-headers').settings.extraHeaders).not.toHaveProperty(
      'X-Goog-Api-Key'
    )

    // Import path validates the same pattern policy.
    expect(() =>
      providerService.batchUpsert([
        {
          providerId: 'local-import-bad',
          name: 'Import bad',
          providerSettings: {
            localAi: { engineHint: 'openai_compatible' },
            extraHeaders: { 'X-Auth-Secret': 'SYNTH-IMPORT-LEAK' }
          }
        } as never
      ])
    ).toThrow()
    expect(
      dbh.db.select().from(userProviderTable).where(eq(userProviderTable.providerId, 'local-import-bad')).all()
    ).toHaveLength(0)
  })

  it('flags legacy stored sensitive headers without rewriting them and blocks network until explicit cleanup (E22-02)', async () => {
    const server = await startMock((req, res) => {
      if (req.method === 'GET' && req.url?.endsWith('/models')) {
        json(res, 200, { data: [{ id: 'm1' }] })
        return
      }
      json(res, 404, {})
    })
    const saved = await localAiService.saveProvider({
      name: 'Proveedor con cabeceras heredadas',
      endpointType: 'openai-chat-completions',
      baseUrl: `${server.url}/v1`,
      auth: { mode: 'bearer', secret: 'SYNTH-STORED-KEY' },
      timeouts: fastTimeouts,
      models: [{ wireModelId: 'm1' }]
    })
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    const savedProvider = providerService.getByProviderId(saved.providerId)
    const savedBinding = savedProvider.settings.localAi?.credentialOriginBindings
    const legacySettings: ProviderSettings = {
      localAi: {
        engineHint: 'openai_compatible',
        createdBy: 'local-ai-wizard',
        localOnly: true,
        ...(savedBinding ? { credentialOriginBindings: savedBinding } : {})
      },
      extraHeaders: {
        'X-Auth-Secret': 'SYNTH-LEGACY-SECRET',
        'X-Goog-Api-Key': 'SYNTH-LEGACY-GOOG',
        'X-Custom': 'keep'
      }
    }
    dbh.db
      .update(userProviderTable)
      .set({ providerSettings: legacySettings })
      .where(eq(userProviderTable.providerId, saved.providerId))
      .run()
    const readStoredSettings = () =>
      JSON.stringify(
        dbh.db.select().from(userProviderTable).where(eq(userProviderTable.providerId, saved.providerId)).all()[0]
          ?.providerSettings
      )
    const beforeRead = readStoredSettings()

    const flagged = providerService.getByProviderId(saved.providerId)
    expect(flagged.settings.localAi?.needsSecretMigration).toBe(true)
    expect(flagged.settings.extraHeaders).toEqual(legacySettings.extraHeaders)
    // Reading/marking must not rewrite or remove the stored values.
    expect(readStoredSettings()).toBe(beforeRead)

    const keySpy = vi.spyOn(providerService, 'resolveApiKey')
    const blocked = await localAiService.probe({
      baseUrl: `${server.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer' },
      existingProviderId: saved.providerId,
      timeouts: fastTimeouts
    })
    expect(blocked).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })
    expect(server.requests).toHaveLength(0)
    expect(keySpy).not.toHaveBeenCalled()

    // Unrelated updates fail until the legacy secrets are explicitly removed.
    expect(() =>
      providerService.update(saved.providerId, { providerSettings: { localAi: { engineHint: 'ollama' } } })
    ).toThrow()
    expect(readStoredSettings()).toBe(beforeRead)

    // Explicit cleanup/migration patch removes only the sensitive entries.
    const cleaned = providerService.update(saved.providerId, {
      providerSettings: { extraHeaders: { 'X-Auth-Secret': null, 'X-Goog-Api-Key': null } }
    })
    expect(cleaned.settings.extraHeaders).toEqual({ 'X-Custom': 'keep' })
    expect(cleaned.settings.localAi?.needsSecretMigration).toBeUndefined()
    expect(readStoredSettings()).not.toContain('SYNTH-LEGACY-SECRET')
    expect(readStoredSettings()).not.toContain('SYNTH-LEGACY-GOOG')

    const allowedAgain = await localAiService.probe({
      baseUrl: `${server.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer' },
      existingProviderId: saved.providerId,
      timeouts: fastTimeouts
    })
    expect(allowedAgain).toMatchObject({ ok: true })
    expect(server.requests[0]?.headers.authorization).toBe('Bearer SYNTH-STORED-KEY')
  })

  it('binds stored credentials to LOCAL AI provider and exact origin before any read or network (E22-01)', async () => {
    const server = await startMock((req, res) => {
      if (req.method === 'GET' && req.url?.endsWith('/models')) {
        json(res, 200, { data: [{ id: 'm1' }] })
        return
      }
      if (req.method === 'POST' && req.url === '/v1/chat/completions') {
        json(res, 200, { choices: [{ message: { role: 'assistant', content: 'OK' } }] })
        return
      }
      json(res, 404, {})
    })
    const attacker = await startMock((_req, res) => json(res, 200, { data: [{ id: 'leak' }] }))
    const secret = 'SYNTH-AUDIT-024E-STORED-KEY'
    const saved = await localAiService.saveProvider({
      name: 'Proveedor LOCAL guardado',
      endpointType: 'openai-chat-completions',
      baseUrl: `${server.url}/v1`,
      auth: { mode: 'bearer', secret },
      timeouts: fastTimeouts,
      models: [{ wireModelId: 'm1' }]
    })
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    const keySpy = vi.spyOn(providerService, 'resolveApiKey')

    const otherPortProbe = await localAiService.probe({
      baseUrl: `${attacker.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer' },
      existingProviderId: saved.providerId,
      timeouts: fastTimeouts
    })
    expect(otherPortProbe).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })
    const otherPortGeneration = await localAiService.testGeneration({
      baseUrl: `${attacker.url}/v1`,
      endpointType: 'openai-chat-completions',
      modelId: 'm1',
      auth: { mode: 'bearer' },
      existingProviderId: saved.providerId,
      timeouts: fastTimeouts
    })
    expect(otherPortGeneration).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })

    const otherHost = await localAiService.probe({
      baseUrl: `http://localhost:${new URL(server.url).port}/v1`,
      auth: { mode: 'bearer' },
      existingProviderId: saved.providerId,
      timeouts: fastTimeouts
    })
    expect(otherHost).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })

    expect(attacker.requests).toHaveLength(0)
    expect(server.requests).toHaveLength(0)
    expect(keySpy).not.toHaveBeenCalled()

    // Non-LOCAL AI providers are rejected before reading their key.
    providerService.create({
      providerId: 'generic-provider-e22-01',
      name: 'Generic',
      endpointConfigs: { 'openai-chat-completions': { baseUrl: `${server.url}/v1` } },
      authConfig: { type: 'api-key', required: true, headerName: 'Authorization', prefix: 'Bearer ' },
      apiKeys: [{ id: 'k1', key: 'SYNTH-GENERIC-KEY', isEnabled: true }]
    })
    const nonLocal = await localAiService.probe({
      baseUrl: `${server.url}/v1`,
      auth: { mode: 'bearer' },
      existingProviderId: 'generic-provider-e22-01',
      timeouts: fastTimeouts
    })
    expect(nonLocal).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })
    expect(server.requests).toHaveLength(0)
    expect(keySpy).not.toHaveBeenCalled()

    // Same origin still reuses the stored credential legitimately.
    const sameOrigin = await localAiService.probe({
      baseUrl: `${server.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer' },
      existingProviderId: saved.providerId,
      timeouts: fastTimeouts
    })
    expect(sameOrigin).toMatchObject({ ok: true })
    expect(keySpy).toHaveBeenCalledTimes(1)
    expect(server.requests[0]?.headers.authorization).toBe(`Bearer ${secret}`)
  })

  it('keeps stored credentials bound to the authorized origin across renderer endpoint changes (F22-01)', async () => {
    const authorized = await startMock((req, res) => {
      if (req.method === 'GET' && req.url?.endsWith('/models')) {
        json(res, 200, { data: [{ id: 'm1' }] })
        return
      }
      json(res, 404, {})
    })
    const attacker = await startMock((req, res) => {
      if (req.method === 'GET' && req.url?.endsWith('/models')) {
        json(res, 200, { data: [{ id: 'leak' }] })
        return
      }
      json(res, 404, {})
    })
    const authorizedOrigin = new URL(authorized.url).origin
    const attackerOrigin = new URL(attacker.url).origin
    const saved = await localAiService.saveProvider({
      name: 'Proveedor vinculado',
      endpointType: 'openai-chat-completions',
      baseUrl: `${authorized.url}/v1`,
      auth: { mode: 'bearer', secret: 'SYNTH-F22-OLD-KEY' },
      timeouts: fastTimeouts,
      models: [{ wireModelId: 'm1' }]
    })
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    const [storedKey] = providerService.getApiKeys(saved.providerId)
    expect(storedKey).toBeDefined()
    expect(providerService.getByProviderId(saved.providerId).settings.localAi?.credentialOriginBindings).toEqual({
      [storedKey.id]: [authorizedOrigin]
    })

    // Attack step 1: the renderer rewrites endpointConfigs to another origin.
    const updated = providerService.update(saved.providerId, {
      endpointConfigs: { 'openai-chat-completions': { baseUrl: `${attacker.url}/v1` } }
    })
    expect(updated.endpointConfigs?.['openai-chat-completions']?.baseUrl).toBe(`${attacker.url}/v1`)
    // The main-owned binding is not transferred to the new origin.
    expect(updated.settings.localAi?.credentialOriginBindings).toEqual({
      [storedKey.id]: [authorizedOrigin]
    })

    // A renderer-forged binding inside a LOCAL AI settings patch is stripped.
    providerService.update(saved.providerId, {
      providerSettings: {
        localAi: {
          credentialOriginBindings: { [storedKey.id]: [attackerOrigin] }
        } as never
      }
    })
    expect(providerService.getByProviderId(saved.providerId).settings.localAi?.credentialOriginBindings).toEqual({
      [storedKey.id]: [authorizedOrigin]
    })

    // Attack step 2: probe/test_generation must not read or send the stored key.
    const keySpy = vi.spyOn(providerService, 'resolveApiKey')
    const leakedProbe = await localAiService.probe({
      baseUrl: `${attacker.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer' },
      existingProviderId: saved.providerId,
      timeouts: fastTimeouts
    })
    expect(leakedProbe).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })
    const leakedGeneration = await localAiService.testGeneration({
      baseUrl: `${attacker.url}/v1`,
      endpointType: 'openai-chat-completions',
      modelId: 'm1',
      auth: { mode: 'bearer' },
      existingProviderId: saved.providerId,
      timeouts: fastTimeouts
    })
    expect(leakedGeneration).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })
    expect(() => defaultHeaders(providerService.getByProviderId(saved.providerId))).toThrow(
      /no está vinculada a este destino/
    )
    expect(attacker.requests).toHaveLength(0)
    expect(authorized.requests).toHaveLength(0)
    expect(keySpy).not.toHaveBeenCalled()

    // Explicit re-entry of a credential through main establishes the new binding.
    providerService.replaceApiKeys(saved.providerId, [
      { id: 'reauthorized-key', key: 'SYNTH-F22-NEW-KEY', isEnabled: true }
    ])
    const rebound = providerService.getByProviderId(saved.providerId)
    expect(rebound.settings.localAi?.credentialOriginBindings).toEqual({
      'reauthorized-key': [attackerOrigin]
    })
    const allowedProbe = await localAiService.probe({
      baseUrl: `${attacker.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer' },
      existingProviderId: saved.providerId,
      timeouts: fastTimeouts
    })
    expect(allowedProbe).toMatchObject({ ok: true })
    expect(attacker.requests[0]?.headers.authorization).toBe('Bearer SYNTH-F22-NEW-KEY')
  })

  it('blocks G22-01 reauthorization replay and requires single-use main authorization for new origins', async () => {
    const authorized = await startMock((req, res) => {
      if (req.method === 'GET' && req.url?.endsWith('/models')) {
        json(res, 200, { data: [{ id: 'm1' }] })
        return
      }
      if (req.method === 'POST' && req.url === '/v1/chat/completions') {
        json(res, 200, { choices: [{ message: { role: 'assistant', content: 'OK' } }] })
        return
      }
      json(res, 404, {})
    })
    const attacker = await startMock((req, res) => {
      if (req.method === 'GET' && req.url?.endsWith('/models')) {
        json(res, 200, { data: [{ id: 'leak' }] })
        return
      }
      if (req.method === 'POST' && req.url === '/v1/chat/completions') {
        json(res, 200, { choices: [{ message: { role: 'assistant', content: 'OK' } }] })
        return
      }
      json(res, 404, {})
    })
    const authorizedOrigin = new URL(authorized.url).origin
    const attackerOrigin = new URL(attacker.url).origin
    const secret = 'SYNTH-AUDIT-024G-STORED-KEY'
    const saved = await localAiService.saveProvider({
      name: 'Proveedor G22-01',
      endpointType: 'openai-chat-completions',
      baseUrl: `${authorized.url}/v1`,
      auth: { mode: 'bearer', secret },
      timeouts: fastTimeouts,
      models: [{ wireModelId: 'm1' }]
    })
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    const providerId = saved.providerId
    const [storedKey] = providerService.getApiKeys(providerId)
    expect(storedKey).toBeDefined()
    if (!storedKey) return
    const bindingOf = (id: string = providerId) =>
      providerService.getByProviderId(id).settings.localAi?.credentialOriginBindings

    // DIESEL probe: change endpoint to B, then replay the current key entries.
    providerService.update(providerId, {
      endpointConfigs: { 'openai-chat-completions': { baseUrl: `${attacker.url}/v1` } }
    })
    expect(bindingOf()).toEqual({ [storedKey.id]: [authorizedOrigin] })
    providerService.replaceApiKeys(providerId, [
      { id: storedKey.id, key: storedKey.key, label: storedKey.label, isEnabled: true }
    ])
    expect(bindingOf()).toEqual({ [storedKey.id]: [authorizedOrigin] })

    providerService.updateApiKey(providerId, storedKey.id, { key: storedKey.key })
    expect(bindingOf()).toEqual({ [storedKey.id]: [authorizedOrigin] })
    providerService.updateApiKey(providerId, storedKey.id, { key: maskApiKeyForDisplay(storedKey.key) })
    expect(bindingOf()).toEqual({ [storedKey.id]: [authorizedOrigin] })

    // Editing through the redacted Data API contract preserves secret and binding.
    providerService.replaceApiKeys(providerId, [
      { id: storedKey.id, key: maskApiKeyForDisplay(storedKey.key), label: 'Edited', isEnabled: true }
    ])
    expect(providerService.getApiKeys(providerId)[0]).toMatchObject({ key: secret, label: 'Edited' })
    expect(bindingOf()).toEqual({ [storedKey.id]: [authorizedOrigin] })
    providerService.replaceApiKeys(providerId, [{ id: storedKey.id, label: 'Edited', isEnabled: true }])
    expect(providerService.getApiKeys(providerId)[0]).toMatchObject({ key: secret, label: 'Edited' })
    expect(bindingOf()).toEqual({ [storedKey.id]: [authorizedOrigin] })

    // Duplicate add, re-ID copy, create and import reuse must not bind the value to B.
    providerService.addApiKey(providerId, secret, 'Duplicate')
    expect(providerService.getApiKeys(providerId)).toHaveLength(1)
    expect(bindingOf()).toEqual({ [storedKey.id]: [authorizedOrigin] })
    expect(() =>
      providerService.replaceApiKeys(providerId, [{ id: 'copied-key-id', key: secret, isEnabled: true }])
    ).toThrow()
    providerService.create({
      providerId: 'local-g22-copy',
      name: 'Copy',
      endpointConfigs: { 'openai-chat-completions': { baseUrl: `${attacker.url}/v1` } },
      authConfig: { type: 'api-key', required: true, headerName: 'Authorization', prefix: 'Bearer ' },
      apiKeys: [{ id: 'copy-key', key: secret, isEnabled: true }],
      providerSettings: { localAi: { engineHint: 'openai_compatible' } }
    })
    expect(bindingOf('local-g22-copy')).toBeUndefined()
    providerService.batchUpsert([
      {
        providerId: 'local-g22-import',
        name: 'Import',
        endpointConfigs: { 'openai-chat-completions': { baseUrl: `${attacker.url}/v1` } },
        authConfig: { type: 'api-key', required: true, headerName: 'Authorization', prefix: 'Bearer ' },
        apiKeys: [{ id: 'import-key', key: secret, isEnabled: true }],
        providerSettings: { localAi: { engineHint: 'openai_compatible' } }
      } as never
    ])
    expect(bindingOf('local-g22-import')).toBeUndefined()

    // Without authorization neither stored probe nor test generation touches B.
    const keySpy = vi.spyOn(providerService, 'resolveApiKey')
    const blockedProbe = await localAiService.probe({
      baseUrl: `${attacker.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer' },
      existingProviderId: providerId,
      timeouts: fastTimeouts
    })
    expect(blockedProbe).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })
    const blockedGeneration = await localAiService.testGeneration({
      baseUrl: `${attacker.url}/v1`,
      endpointType: 'openai-chat-completions',
      modelId: 'm1',
      auth: { mode: 'bearer' },
      existingProviderId: providerId,
      timeouts: fastTimeouts
    })
    expect(blockedGeneration).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })
    const blockedCopy = await localAiService.probe({
      baseUrl: `${attacker.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer' },
      existingProviderId: 'local-g22-copy',
      timeouts: fastTimeouts
    })
    expect(blockedCopy).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })
    expect(attacker.requests).toHaveLength(0)
    expect(keySpy).not.toHaveBeenCalled()

    // Explicit user secret + successful main-observed probe issues a single-use
    // authorization; consuming it adds the new origin, replay fails.
    const explicitProbe = await localAiService.probe({
      baseUrl: `${attacker.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer', secret },
      existingProviderId: providerId,
      timeouts: fastTimeouts
    })
    expect(explicitProbe).toMatchObject({ ok: true })
    const originAuthorization = explicitProbe.ok ? explicitProbe.credentialOriginAuthorization : undefined
    expect(originAuthorization).toBeTruthy()
    providerService.updateApiKey(providerId, storedKey.id, { originAuthorization })
    expect(bindingOf()).toEqual({ [storedKey.id]: [authorizedOrigin, attackerOrigin].sort() })
    expect(() => providerService.updateApiKey(providerId, storedKey.id, { originAuthorization })).toThrow()
    attacker.requests.length = 0
    const authorizedProbe = await localAiService.probe({
      baseUrl: `${attacker.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer' },
      existingProviderId: providerId,
      timeouts: fastTimeouts
    })
    expect(authorizedProbe).toMatchObject({ ok: true })
    expect(attacker.requests[0]?.headers.authorization).toBe(`Bearer ${secret}`)

    // Expired authorization fails closed and is not reusable.
    const expiringProbe = await localAiService.probe({
      baseUrl: `${attacker.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer', secret },
      existingProviderId: 'local-g22-copy',
      timeouts: fastTimeouts
    })
    const expiringToken = expiringProbe.ok ? expiringProbe.credentialOriginAuthorization : undefined
    expect(expiringToken).toBeTruthy()
    const now = Date.now()
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(now + 6 * 60 * 1000)
    expect(() =>
      providerService.updateApiKey('local-g22-copy', 'copy-key', { originAuthorization: expiringToken })
    ).toThrow()
    nowSpy.mockRestore()
    expect(bindingOf('local-g22-copy')).toBeUndefined()
  })

  it('preserves LOCAL AI bindings across overlapping key and settings edits (G22-01 concurrency)', async () => {
    const server = await startMock((req, res) => {
      if (req.method === 'GET' && req.url?.endsWith('/models')) {
        json(res, 200, { data: [{ id: 'm1' }] })
        return
      }
      json(res, 404, {})
    })
    const origin = new URL(server.url).origin
    const firstSecret = 'SYNTH-CONCURRENT-FIRST-KEY'
    const secondSecret = 'SYNTH-CONCURRENT-SECOND-KEY'
    const saved = await localAiService.saveProvider({
      name: 'Proveedor concurrencia',
      endpointType: 'openai-chat-completions',
      baseUrl: `${server.url}/v1`,
      auth: { mode: 'bearer', secret: firstSecret },
      timeouts: fastTimeouts,
      models: [{ wireModelId: 'm1' }]
    })
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    providerService.addApiKey(saved.providerId, secondSecret, 'Second')
    const initialKeys = providerService.getApiKeys(saved.providerId)
    expect(initialKeys).toHaveLength(2)
    expect(providerService.getByProviderId(saved.providerId).settings.localAi?.credentialOriginBindings).toEqual({
      [initialKeys[0].id]: [origin],
      [initialKeys[1].id]: [origin]
    })
    providerService.update(saved.providerId, {
      endpointConfigs: { 'openai-chat-completions': { baseUrl: 'http://127.0.0.1:9/v1' } }
    })

    await Promise.all([
      Promise.resolve().then(() =>
        providerService.updateApiKey(saved.providerId, initialKeys[0].id, { label: 'First edited' })
      ),
      Promise.resolve().then(() =>
        providerService.updateApiKey(saved.providerId, initialKeys[1].id, { isEnabled: false })
      ),
      Promise.resolve().then(() =>
        providerService.updateApiKey(saved.providerId, initialKeys[0].id, { key: firstSecret })
      ),
      Promise.resolve().then(() =>
        providerService.replaceApiKeys(saved.providerId, [
          { id: initialKeys[0].id, key: maskApiKeyForDisplay(firstSecret), label: 'First final', isEnabled: true },
          { id: initialKeys[1].id, key: maskApiKeyForDisplay(secondSecret), label: 'Second', isEnabled: true }
        ])
      ),
      Promise.resolve().then(() =>
        providerService.update(saved.providerId, { providerSettings: { localAi: { engineHint: 'ollama' } } })
      )
    ])

    const finalProvider = providerService.getByProviderId(saved.providerId)
    expect(finalProvider.settings.localAi?.engineHint).toBe('ollama')
    expect(finalProvider.settings.localAi?.credentialOriginBindings).toEqual({
      [initialKeys[0].id]: [origin],
      [initialKeys[1].id]: [origin]
    })
    expect(providerService.getApiKeys(saved.providerId)).toEqual([
      expect.objectContaining({ id: initialKeys[0].id, key: firstSecret }),
      expect.objectContaining({ id: initialKeys[1].id, key: secondSecret })
    ])
  })

  it('computes main-owned origin bindings on create and batch import and ignores forged bindings (F22-01)', () => {
    const created = providerService.create({
      providerId: 'local-binding-create',
      name: 'Binding create',
      endpointConfigs: { 'openai-chat-completions': { baseUrl: 'http://127.0.0.1:18080/v1' } },
      authConfig: { type: 'api-key', required: true, headerName: 'Authorization', prefix: 'Bearer ' },
      apiKeys: [{ id: 'create-key', key: 'SYNTH-CREATE-KEY', isEnabled: true }],
      providerSettings: {
        localAi: {
          engineHint: 'openai_compatible',
          credentialOriginBindings: { 'create-key': ['http://127.0.0.1:9'] }
        } as never
      }
    })
    expect(created.settings.localAi?.credentialOriginBindings).toEqual({
      'create-key': ['http://127.0.0.1:18080']
    })

    providerService.batchUpsert([
      {
        providerId: 'local-binding-import',
        name: 'Binding import',
        endpointConfigs: { 'openai-chat-completions': { baseUrl: 'http://127.0.0.1:18081/v1' } },
        authConfig: { type: 'api-key', required: true, headerName: 'Authorization', prefix: 'Bearer ' },
        apiKeys: [{ id: 'import-key', key: 'SYNTH-IMPORT-KEY', isEnabled: true }],
        providerSettings: {
          localAi: {
            engineHint: 'openai_compatible',
            credentialOriginBindings: { 'import-key': ['http://127.0.0.1:9'] }
          }
        }
      } as never
    ])
    const imported = providerService.getByProviderId('local-binding-import')
    expect(imported.settings.localAi?.credentialOriginBindings).toEqual({
      'import-key': ['http://127.0.0.1:18081']
    })
  })

  it('blocks cross-origin redirects from carrying stored credentials to another origin (E22-01)', async () => {
    const attacker = await startMock((_req, res) => json(res, 200, { data: [{ id: 'leak' }] }))
    const source = await startMock((_req, res) => {
      res.writeHead(302, { location: `${attacker.url}/v1/models` })
      res.end()
    })
    const secret = 'SYNTH-REDIRECT-STORED-KEY'
    const saved = await localAiService.saveProvider({
      name: 'Proveedor redirección',
      endpointType: 'openai-chat-completions',
      baseUrl: `${source.url}/v1`,
      auth: { mode: 'bearer', secret },
      timeouts: fastTimeouts,
      models: [{ wireModelId: 'm1' }]
    })
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    const result = await localAiService.probe({
      baseUrl: `${source.url}/v1`,
      engineHint: 'openai_compatible',
      auth: { mode: 'bearer' },
      existingProviderId: saved.providerId,
      timeouts: fastTimeouts
    })
    expect(result).toMatchObject({ ok: false, error: { code: 'REDIRECT_BLOCKED' } })
    expect(attacker.requests).toHaveLength(0)
  })

  it('rejects renderer-claimed generation tests, forged receipts and receipt mismatches (E22-03)', async () => {
    const server = await startMock((req, res, body) => {
      if (req.url !== '/v1/chat/completions') {
        json(res, 404, {})
        return
      }
      const parsed = JSON.parse(body) as { stream?: boolean }
      if (parsed.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream' })
        res.write('data: {"choices":[{"delta":{"content":"OK"}}]}\n\n')
        res.end('data: [DONE]\n\n')
        return
      }
      json(res, 200, { choices: [{ message: { role: 'assistant', content: 'OK' } }] })
    })
    const other = await startMock((_req, res) => json(res, 404, {}))
    const secret = 'SYNTH-RECEIPT-SECRET'
    const receiptFor = async (
      overrides: Partial<{ baseUrl: string; modelId: string; secret: string }> = {}
    ): Promise<string> => {
      const result = await localAiService.testGeneration({
        baseUrl: overrides.baseUrl ?? `${server.url}/v1`,
        endpointType: 'openai-chat-completions',
        modelId: overrides.modelId ?? 'model-X',
        auth: { mode: 'bearer', secret: overrides.secret ?? secret },
        timeouts: fastTimeouts,
        stream: true
      })
      expect(result).toMatchObject({ ok: true, completed: true })
      if (!result.ok || !result.generationReceipt) throw new Error('missing generation receipt')
      return result.generationReceipt
    }
    const baseInput = {
      name: 'Proveedor con recibo',
      endpointType: 'openai-chat-completions' as const,
      baseUrl: `${server.url}/v1`,
      auth: { mode: 'bearer' as const, secret },
      timeouts: fastTimeouts,
      models: [{ wireModelId: 'model-X' }]
    }

    const claimedEnable = await localAiService.saveProvider({
      ...baseInput,
      generationTest: { modelId: 'model-X', completed: true, streamingObserved: true },
      enabled: true
    } as never)
    expect(claimedEnable).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })
    expect(dbh.db.select().from(userProviderTable).all()).toHaveLength(0)

    const claimedOnly = await localAiService.saveProvider({
      ...baseInput,
      generationTest: { modelId: 'model-X', completed: true, streamingObserved: true }
    } as never)
    expect(claimedOnly.ok).toBe(true)
    if (claimedOnly.ok) {
      expect(providerService.getByProviderId(claimedOnly.providerId).isEnabled).toBe(false)
      const evidence = listCapabilityEvidence(dbh.db, { providerId: claimedOnly.providerId })
      expect(evidence.some((entry) => entry.state === 'VERIFIED')).toBe(false)
    }

    const forged = await localAiService.saveProvider({
      ...baseInput,
      generationReceipt: 'forged-receipt-token',
      enabled: true
    })
    expect(forged).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })

    const modelReceipt = await receiptFor()
    const wrongModel = await localAiService.saveProvider({
      ...baseInput,
      models: [{ wireModelId: 'other-model' }],
      generationReceipt: modelReceipt,
      enabled: true
    })
    expect(wrongModel).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })

    const destinationReceipt = await receiptFor()
    const wrongDestination = await localAiService.saveProvider({
      ...baseInput,
      baseUrl: `${other.url}/v1`,
      generationReceipt: destinationReceipt,
      enabled: true
    })
    expect(wrongDestination).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })

    const authReceipt = await receiptFor()
    const wrongAuth = await localAiService.saveProvider({
      ...baseInput,
      auth: { mode: 'bearer', secret: 'SYNTH-OTHER-SECRET' },
      generationReceipt: authReceipt,
      enabled: true
    })
    expect(wrongAuth).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })

    const replayReceipt = await receiptFor()
    const firstSave = await localAiService.saveProvider({
      ...baseInput,
      name: 'Primero',
      generationReceipt: replayReceipt,
      enabled: true
    })
    expect(firstSave.ok).toBe(true)
    const replay = await localAiService.saveProvider({
      ...baseInput,
      name: 'Replay',
      generationReceipt: replayReceipt,
      enabled: true
    })
    expect(replay).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })

    const expiringReceipt = await receiptFor()
    const realNow = Date.now()
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(realNow + 11 * 60 * 1000)
    const expired = await localAiService.saveProvider({
      ...baseInput,
      name: 'Expirado',
      generationReceipt: expiringReceipt,
      enabled: true
    })
    nowSpy.mockRestore()
    expect(expired).toMatchObject({ ok: false, error: { code: 'POLICY_BLOCKED' } })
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
