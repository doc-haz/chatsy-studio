import http from 'node:http'
import type { AddressInfo } from 'node:net'

import { afterEach, describe, expect, it } from 'vitest'

import { resolveLocalAiTimeouts } from '@shared/data/localAi/localAiDefaults'

import { discoverLocalAiModels } from '../discovery'
import { createLocalAiFetch } from '../security/localAiFetch'

type MockServer = {
  readonly url: string
  readonly requests: Array<{ method?: string; url?: string; headers: http.IncomingHttpHeaders; body: string }>
  close(): Promise<void>
}

const servers: MockServer[] = []

function startMock(
  handler: (req: http.IncomingMessage, res: http.ServerResponse, body: string) => void
): Promise<MockServer> {
  return new Promise((resolve) => {
    const requests: MockServer['requests'] = []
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
      const mock: MockServer = {
        url: `http://127.0.0.1:${port}`,
        requests,
        close: () =>
          new Promise<void>((done) => {
            server.closeAllConnections()
            server.close(() => done())
          })
      }
      servers.push(mock)
      resolve(mock)
    })
  })
}

afterEach(async () => {
  while (servers.length > 0) await servers.pop()!.close()
})

const timeouts = resolveLocalAiTimeouts({
  connectMs: 500,
  firstByteMs: 1000,
  idleMs: 1000,
  totalMs: 3000,
  discoveryMs: 1000
})

function fetchFor(providerId = 'local-ai-test') {
  return createLocalAiFetch({ providerId, timeouts, discovery: true })
}

function json(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

describe('LOCAL AI model discovery adapters', () => {
  it('lists OpenAI-compatible models without inventing metadata', async () => {
    const server = await startMock((_req, res) => {
      json(res, 200, {
        object: 'list',
        data: [
          { id: 'Qwen/Qwen3-8B-Instruct:Q4_K_M', owned_by: 'falso-publisher' },
          { id: 'Qwen/Qwen3-8B-Instruct:Q4_K_M', owned_by: 'duplicate' },
          { id: 'tinyllama:latest' }
        ]
      })
    })
    const models = await discoverLocalAiModels({
      baseUrl: `${server.url}/v1`,
      engineHint: 'openai_compatible',
      headers: {},
      fetchImpl: fetchFor()
    })
    expect(models.map((model) => model.wireModelId)).toEqual(['Qwen/Qwen3-8B-Instruct:Q4_K_M', 'tinyllama:latest'])
    expect(models[0]).toMatchObject({ metadataVersion: 'openai-models' })
    expect(models[0].contextWindow).toBeUndefined()
    expect(models[0].supportsStreaming).toBeUndefined()
    expect(models[0].capabilities).toBeUndefined()
    expect(server.requests[0]?.url).toBe('/v1/models')
  })

  it('maps only explicit provider metadata to DECLARED capability evidence', async () => {
    const server = await startMock((_req, res) => {
      json(res, 200, {
        data: [
          {
            id: 'explicit-model',
            context_length: 32768,
            capabilities: { tools: true, vision: true, streaming: true },
            supported_parameters: ['tools', 'reasoning', 'response_format'],
            input_modalities: ['text', 'image']
          }
        ]
      })
    })
    const [model] = await discoverLocalAiModels({
      baseUrl: `${server.url}/v1`,
      engineHint: 'openai',
      headers: {},
      fetchImpl: fetchFor()
    })
    expect(model.contextWindow).toBe(32768)
    expect(model.supportsStreaming).toBe(true)
    expect(model.inputModalities).toEqual(['text', 'image'])
    const declared = new Map((model.capabilities ?? []).map((entry) => [entry.capability, entry]))
    expect(declared.get('tool_calling')).toMatchObject({ state: 'DECLARED', source: 'provider_metadata' })
    expect(declared.get('vision')).toMatchObject({ state: 'DECLARED', source: 'provider_metadata' })
    expect(declared.get('reasoning')?.state).toBe('DECLARED')
    expect(declared.get('structured_output')?.state).toBe('DECLARED')
    expect(declared.get('context_window')).toMatchObject({ state: 'DECLARED', value: { tokens: 32768 } })
  })

  it('fails closed for empty ids, non-array data and HTTP 500', async () => {
    const emptyId = await startMock((_req, res) => json(res, 200, { data: [{ id: '' }] }))
    await expect(
      discoverLocalAiModels({
        baseUrl: `${emptyId.url}/v1`,
        engineHint: 'openai',
        headers: {},
        fetchImpl: fetchFor()
      })
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })

    const nonArray = await startMock((_req, res) => json(res, 200, { data: 'nope' }))
    await expect(
      discoverLocalAiModels({
        baseUrl: `${nonArray.url}/v1`,
        engineHint: 'openai',
        headers: {},
        fetchImpl: fetchFor()
      })
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })

    const failing = await startMock((_req, res) => json(res, 500, { error: 'boom' }))
    await expect(
      discoverLocalAiModels({
        baseUrl: `${failing.url}/v1`,
        engineHint: 'openai',
        headers: {},
        fetchImpl: fetchFor()
      })
    ).rejects.toMatchObject({ code: 'HTTP_STATUS', statusCode: 500 })
  })

  it('discovers Ollama models and tolerates a failing /api/show without losing models', async () => {
    const server = await startMock((req, res, body) => {
      if (req.url === '/api/tags') {
        json(res, 200, {
          models: [{ name: 'llama3:8b', capabilities: ['tools'] }, { name: 'qwen3:4b' }]
        })
        return
      }
      if (req.url === '/api/show') {
        const parsed = JSON.parse(body) as { model: string }
        if (parsed.model === 'llama3:8b') {
          json(res, 200, {
            model_info: { 'general.architecture': 'llama', 'llama.context_length': 8192 },
            capabilities: ['tools', 'thinking', 'vision']
          })
          return
        }
        json(res, 404, { error: 'not found' })
        return
      }
      json(res, 404, { error: 'unexpected route' })
    })
    const models = await discoverLocalAiModels({
      baseUrl: `${server.url}/v1`,
      engineHint: 'ollama',
      headers: {},
      fetchImpl: fetchFor()
    })
    expect(models.map((model) => model.wireModelId)).toEqual(['llama3:8b', 'qwen3:4b'])
    expect(models[0].contextWindow).toBe(8192)
    expect(models[0].capabilities?.map((entry) => entry.capability)).toEqual(
      expect.arrayContaining(['tool_calling', 'reasoning', 'vision', 'context_window'])
    )
    expect(models[1].contextWindow).toBeUndefined()
    expect(models[1].capabilities).toBeUndefined()
    expect(server.requests.map((request) => request.url)).toEqual(['/api/tags', '/api/show', '/api/show'])
  })

  it('discovers LM Studio native models and only falls back on expected 404/405', async () => {
    const native = await startMock((req, res) => {
      if (req.url === '/api/v1/models') {
        json(res, 200, {
          models: [
            {
              key: 'lmstudio-community/qwen',
              display_name: 'Qwen local',
              publisher: 'not-a-verified-publisher',
              max_context_length: 16384,
              capabilities: { vision: true, trained_for_tool_use: true }
            },
            { key: 'embed-model', type: 'embedding' }
          ]
        })
        return
      }
      json(res, 404, {})
    })
    const models = await discoverLocalAiModels({
      baseUrl: `${native.url}/v1`,
      engineHint: 'lmstudio',
      headers: { Authorization: 'Bearer SYNTH-LAI-KEY' },
      fetchImpl: fetchFor()
    })
    expect(models[0]).toMatchObject({
      wireModelId: 'lmstudio-community/qwen',
      displayName: 'Qwen local',
      contextWindow: 16384
    })
    expect(models[0].capabilities?.map((entry) => entry.capability)).toEqual(
      expect.arrayContaining(['tool_calling', 'vision', 'context_window'])
    )
    expect(models[1].capabilities?.map((entry) => entry.capability)).toEqual(['embeddings'])
    expect(native.requests[0]?.headers.authorization).toBe('Bearer SYNTH-LAI-KEY')

    const oldVersion = await startMock((req, res) => {
      if (req.url === '/api/v1/models') {
        json(res, 404, {})
        return
      }
      if (req.url === '/v1/models') {
        json(res, 200, { data: [{ id: 'fallback-model' }] })
        return
      }
      json(res, 404, {})
    })
    const fallback = await discoverLocalAiModels({
      baseUrl: `${oldVersion.url}/v1`,
      engineHint: 'lmstudio',
      headers: {},
      fetchImpl: fetchFor()
    })
    expect(fallback.map((model) => model.wireModelId)).toEqual(['fallback-model'])
    expect(oldVersion.requests.map((request) => request.url)).toEqual(['/api/v1/models', '/v1/models'])

    const unauthorized = await startMock((_req, res) => json(res, 401, { error: 'auth' }))
    await expect(
      discoverLocalAiModels({
        baseUrl: `${unauthorized.url}/v1`,
        engineHint: 'lmstudio',
        headers: {},
        fetchImpl: fetchFor()
      })
    ).rejects.toMatchObject({ code: 'AUTH_REQUIRED', statusCode: 401 })
    expect(unauthorized.requests.map((request) => request.url)).toEqual(['/api/v1/models'])
  })

  it('discovers OVMS and oMLX models from their native paths', async () => {
    const ovms = await startMock((req, res) => {
      if (req.url === '/v1/config') {
        json(res, 200, {
          'openai/gpt-oss': { model_version_status: [{ state: 'AVAILABLE' }] },
          'bge-m3': { model_version_status: [{ state: 'LOADING' }] }
        })
        return
      }
      json(res, 404, {})
    })
    const ovmsModels = await discoverLocalAiModels({
      baseUrl: `${ovms.url}/v3`,
      engineHint: 'ovms',
      headers: {},
      fetchImpl: fetchFor()
    })
    expect(ovmsModels.map((model) => model.wireModelId)).toEqual(['openai/gpt-oss', 'bge-m3'])
    expect(ovmsModels[0].capabilities).toBeUndefined()

    const omlx = await startMock((req, res) => {
      if (req.url === '/v1/models/status') {
        json(res, 200, {
          models: [
            { id: 'qwen-vl', model_type: 'vlm', max_context_window: 65536 },
            { id: 'hidden-model', model_type: 'llm', is_hidden: true },
            { id: 'diffusion-model', model_type: 'llm', config_model_type: 'diffusion-flux' },
            { id: 'embed-only', model_type: 'embedding' },
            { id: 'plain-llm', model_type: 'llm' }
          ]
        })
        return
      }
      json(res, 404, {})
    })
    const omlxModels = await discoverLocalAiModels({
      baseUrl: `${omlx.url}/v1`,
      engineHint: 'omlx',
      headers: {},
      fetchImpl: fetchFor()
    })
    expect(omlxModels.map((model) => model.wireModelId)).toEqual(['qwen-vl', 'plain-llm'])
    expect(omlxModels[0]).toMatchObject({ contextWindow: 65536 })
    expect(omlxModels[0].capabilities?.map((entry) => entry.capability)).toEqual(
      expect.arrayContaining(['vision', 'context_window'])
    )
    expect(omlxModels[1].capabilities).toBeUndefined()
  })
})
