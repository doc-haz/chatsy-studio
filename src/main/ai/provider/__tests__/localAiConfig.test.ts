import http from 'node:http'
import type { AddressInfo } from 'node:net'

import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ENDPOINT_TYPE } from '@shared/data/types/model'
import type { AuthConfig } from '@shared/data/types/provider'

import { makeModel } from '../../__tests__/fixtures/model'
import { makeProvider } from '../../__tests__/fixtures/provider'

const { resolveApiKeyMock, getAuthConfigMock } = vi.hoisted(() => ({
  resolveApiKeyMock: vi.fn(),
  getAuthConfigMock: vi.fn<(providerId: string) => AuthConfig | null>()
}))

vi.mock('@main/data/services/ProviderService', () => ({
  providerService: {
    resolveApiKey: resolveApiKeyMock,
    getRotatedApiKey: (providerId: string) => resolveApiKeyMock(providerId).value,
    getAuthConfig: getAuthConfigMock,
    getByProviderId: vi.fn()
  }
}))

vi.mock('@main/services/CopilotService', () => ({
  copilotService: { getToken: vi.fn() }
}))

const { providerToAiSdkConfig } = await import('../config')
const { defaultHeaders } = await import('../../utils/provider')

type Server = {
  readonly url: string
  readonly requests: Array<{ headers: http.IncomingHttpHeaders; body: string; url?: string }>
  close(): Promise<void>
}

const servers: Server[] = []

function startServer(): Promise<Server> {
  return new Promise((resolve) => {
    const requests: Server['requests'] = []
    const server = http.createServer((req, res) => {
      let body = ''
      req.on('data', (chunk) => (body += chunk.toString()))
      req.on('end', () => {
        requests.push({ headers: req.headers, body, url: req.url })
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(
          JSON.stringify({
            id: 'chatcmpl-test',
            object: 'chat.completion',
            created: 1,
            model: 'm1',
            choices: [{ index: 0, message: { role: 'assistant', content: 'OK' }, finish_reason: 'stop' }],
            usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 }
          })
        )
      })
    })
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo
      const entry: Server = {
        url: `http://127.0.0.1:${port}`,
        requests,
        close: () =>
          new Promise<void>((done) => {
            server.closeAllConnections()
            server.close(() => done())
          })
      }
      servers.push(entry)
      resolve(entry)
    })
  })
}

afterEach(async () => {
  while (servers.length > 0) await servers.pop()!.close()
})

beforeEach(() => {
  vi.clearAllMocks()
  resolveApiKeyMock.mockImplementation((_providerId: string, override?: string) => ({
    value: override ?? 'SYNTH-STORED-KEY',
    apiKeySelection: override
      ? { attribution: 'unknown' }
      : { attribution: 'explicit', id: 'key-1', masked: 'SYNTH-****-KEY' }
  }))
  getAuthConfigMock.mockReturnValue(null)
})

function makeLocalProvider(serverUrl: string, extraHeaders?: Record<string, string>) {
  return makeProvider({
    id: 'local-provider',
    name: 'Mi IA local',
    defaultChatEndpoint: ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
    endpointConfigs: {
      [ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS]: {
        baseUrl: `${serverUrl}/v1`,
        adapterFamily: 'openai-compatible'
      }
    },
    settings: {
      localAi: {
        engineHint: 'openai_compatible',
        localOnly: true,
        timeouts: { connectMs: 1000, firstByteMs: 2000, idleMs: 2000, totalMs: 5000, discoveryMs: 1000 },
        credentialOriginBindings: { 'key-1': [new URL(serverUrl).origin] }
      },
      ...(extraHeaders ? { extraHeaders } : {})
    }
  })
}

async function generateWithConfig(
  provider: ReturnType<typeof makeProvider>,
  authConfig: AuthConfig | null,
  extraHeaders?: Record<string, string>
) {
  void extraHeaders
  getAuthConfigMock.mockReturnValue(authConfig)
  const model = makeModel({ providerId: provider.id, apiModelId: 'm1', id: `${provider.id}::m1` })
  const config = await providerToAiSdkConfig(provider, model)
  const settings = config.providerSettings as {
    apiKey?: string
    baseURL?: string
    headers?: Record<string, string>
    fetch?: typeof globalThis.fetch
    [key: string]: unknown
  }
  const sdkModel = createOpenAICompatible({
    apiKey: typeof settings.apiKey === 'string' ? settings.apiKey : '',
    baseURL: settings.baseURL ?? 'http://127.0.0.1:9',
    ...(settings.headers ? { headers: settings.headers } : {}),
    ...(settings.fetch ? { fetch: settings.fetch } : {}),
    name: provider.id
  }).chatModel('m1')
  await sdkModel.doGenerate({ prompt: [{ role: 'user', content: [{ type: 'text', text: 'hola' }] }] })
  return settings
}

describe('LOCAL AI runtime config and auth injection', () => {
  it('sends no auth headers at all in none mode while keeping non-sensitive extraHeaders', async () => {
    const server = await startServer()
    const provider = makeLocalProvider(server.url, { 'X-Custom': 'keep-me' })
    const settings = await generateWithConfig(provider, { type: 'api-key', required: false })
    expect(settings.apiKey).toBe('')
    expect(server.requests[0]?.headers.authorization).toBeUndefined()
    expect(server.requests[0]?.headers['x-api-key']).toBeUndefined()
    expect(server.requests[0]?.headers['x-custom']).toBe('keep-me')

    const headers = defaultHeaders(provider)
    expect(headers.authorization).toBeUndefined()
    expect(headers['x-custom']).toBe('keep-me')
  })

  it('blocks network use for legacy sensitive extraHeaders until explicit Vault migration', async () => {
    const server = await startServer()
    const legacyVariants: Array<Record<string, string>> = [
      { Authorization: 'Bearer SYNTH-LEAK' },
      { 'X-Auth-Secret': 'SYNTH-LEAK' },
      { 'X-Goog-Api-Key': 'SYNTH-LEAK' }
    ]
    for (const legacyHeaders of legacyVariants) {
      const provider = makeLocalProvider(server.url, legacyHeaders)
      expect(() => defaultHeaders(provider)).toThrow(/migra la credencial/)
      await expect(generateWithConfig(provider, { type: 'api-key', required: false })).rejects.toMatchObject({
        code: 'POLICY_BLOCKED',
        phase: 'policy'
      })
    }
    expect(server.requests).toHaveLength(0)
  })

  it('injects canonical Authorization Bearer exactly once for bearer mode', async () => {
    const server = await startServer()
    const authConfig: AuthConfig = {
      type: 'api-key',
      required: true,
      headerName: 'Authorization',
      prefix: 'Bearer '
    }
    const provider = makeLocalProvider(server.url)
    const settings = await generateWithConfig(provider, authConfig)
    expect(settings.apiKey).toBe('SYNTH-STORED-KEY')
    expect(server.requests[0]?.headers.authorization).toBe('Bearer SYNTH-STORED-KEY')
    expect(server.requests[0]?.headers['x-api-key']).toBeUndefined()
    expect(defaultHeaders(provider)).toEqual({ authorization: 'Bearer SYNTH-STORED-KEY' })
  })

  it('never sends a stored key to an endpoint origin changed after binding (F22-01)', async () => {
    const authorized = await startServer()
    const attacker = await startServer()
    const provider = makeLocalProvider(authorized.url)
    provider.endpointConfigs![ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS] = {
      baseUrl: `${attacker.url}/v1`,
      adapterFamily: 'openai-compatible'
    }
    getAuthConfigMock.mockReturnValue({
      type: 'api-key',
      required: true,
      headerName: 'Authorization',
      prefix: 'Bearer '
    })
    expect(() => defaultHeaders(provider)).toThrow(/no está vinculada a este destino/)
    const model = makeModel({ providerId: provider.id, apiModelId: 'm1', id: `${provider.id}::m1` })
    await expect(providerToAiSdkConfig(provider, model)).rejects.toMatchObject({
      code: 'AUTH_REQUIRED',
      phase: 'auth'
    })
    expect(attacker.requests).toHaveLength(0)
    expect(authorized.requests).toHaveLength(0)
  })

  it('injects only the custom auth header and clears apiKey so no Bearer is generated', async () => {
    const server = await startServer()
    const authConfig: AuthConfig = {
      type: 'api-key',
      required: true,
      headerName: 'X-Relay-Key',
      prefix: 'Token '
    }
    const provider = makeLocalProvider(server.url)
    const settings = await generateWithConfig(provider, authConfig)
    expect(settings.apiKey).toBe('')
    expect(server.requests[0]?.headers['x-relay-key']).toBe('Token SYNTH-STORED-KEY')
    expect(server.requests[0]?.headers.authorization).toBeUndefined()
    expect(server.requests[0]?.headers['x-api-key']).toBeUndefined()
    expect(defaultHeaders(provider)).toEqual({ 'x-relay-key': 'Token SYNTH-STORED-KEY' })
  })

  it('fails closed before requesting when auth is required but no key exists', async () => {
    resolveApiKeyMock.mockReturnValue({ value: '', apiKeySelection: { attribution: 'unknown' } })
    const provider = makeLocalProvider('http://127.0.0.1:9')
    getAuthConfigMock.mockReturnValue({
      type: 'api-key',
      required: true,
      headerName: 'Authorization',
      prefix: 'Bearer '
    })
    const model = makeModel({ providerId: provider.id, apiModelId: 'm1', id: `${provider.id}::m1` })
    await expect(providerToAiSdkConfig(provider, model)).rejects.toMatchObject({
      code: 'AUTH_REQUIRED',
      phase: 'auth'
    })
  })
})
