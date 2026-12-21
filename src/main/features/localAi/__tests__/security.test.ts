import http from 'node:http'
import type { AddressInfo } from 'node:net'

import { afterEach, describe, expect, it } from 'vitest'

import { LOCAL_AI_DEFAULT_TIMEOUTS, resolveLocalAiTimeouts } from '@shared/data/localAi/localAiDefaults'
import type { NetworkGrant } from '@shared/data/types/networkPolicy'

import { LocalAiTransportError } from '../errors'
import { localAiFetch } from '../security/localAiFetch'
import {
  authorizeLocalAiUrl,
  classifyLocalAiEndpointUrl,
  createNetworkGrant,
  parseLocalAiEndpointUrl,
  resolveLocalAiRedirect
} from '../security/networkPolicy'

type TestServer = {
  readonly url: string
  readonly port: number
  readonly server: http.Server
  readonly requests: Array<{ method?: string; url?: string; headers: http.IncomingHttpHeaders; body: string }>
  close(): Promise<void>
}

const servers: TestServer[] = []

function startServer(
  handler: (req: http.IncomingMessage, res: http.ServerResponse, body: string) => void
): Promise<TestServer> {
  return new Promise((resolve) => {
    const requests: TestServer['requests'] = []
    const server = http.createServer((req, res) => {
      let body = ''
      req.on('data', (chunk) => {
        body += chunk.toString()
      })
      req.on('end', () => {
        requests.push({ method: req.method, url: req.url, headers: req.headers, body })
        handler(req, res, body)
      })
    })
    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as AddressInfo
      const testServer: TestServer = {
        url: `http://127.0.0.1:${address.port}`,
        port: address.port,
        server,
        requests,
        close: () =>
          new Promise<void>((done) => {
            server.closeAllConnections()
            server.close(() => done())
          })
      }
      servers.push(testServer)
      resolve(testServer)
    })
  })
}

afterEach(async () => {
  while (servers.length > 0) {
    await servers.pop()!.close()
  }
})

const fastTimeouts = resolveLocalAiTimeouts({
  connectMs: 500,
  firstByteMs: 500,
  idleMs: 300,
  totalMs: 3000,
  discoveryMs: 500
})

function options(overrides: Partial<Parameters<typeof localAiFetch>[2]> = {}) {
  return {
    providerId: 'provider-test',
    timeouts: fastTimeouts,
    ...overrides
  }
}

describe('LOCAL AI endpoint URL and network policy', () => {
  it.each([
    'file:///etc/passwd',
    'javascript:alert(1)',
    'ftp://127.0.0.1/file',
    'http://user:pass@127.0.0.1:11434',
    'http://127.0.0.1:11434/v1?api_key=secret',
    'http://127.0.0.1:11434/v1#fragment',
    'not a url'
  ])('rejects unsafe endpoint URL %s', (url) => {
    expect(() => parseLocalAiEndpointUrl(url)).toThrow(LocalAiTransportError)
  })

  it('allows loopback HTTP and labels it same_device', async () => {
    const result = await authorizeLocalAiUrl('http://127.0.0.1:11434/v1', { providerId: 'p' })
    expect(result.transportClass).toBe('same_device')
    expect(result.decision).toBe('allowed_loopback')
    expect(result.address.address).toBe('127.0.0.1')
  })

  it('blocks metadata, link-local, multicast and unspecified destinations', async () => {
    await expect(authorizeLocalAiUrl('http://169.254.169.254/latest', { providerId: 'p' })).rejects.toMatchObject({
      code: 'POLICY_BLOCKED',
      decision: 'blocked_metadata'
    })
    await expect(authorizeLocalAiUrl('http://[fd00:ec2::254]/', { providerId: 'p' })).rejects.toMatchObject({
      code: 'POLICY_BLOCKED',
      decision: 'blocked_metadata'
    })
    await expect(authorizeLocalAiUrl('http://224.0.0.1/', { providerId: 'p' })).rejects.toMatchObject({
      code: 'POLICY_BLOCKED'
    })
    await expect(authorizeLocalAiUrl('http://0.0.0.0:8080/', { providerId: 'p' })).rejects.toMatchObject({
      code: 'POLICY_BLOCKED'
    })
  })

  it('requires HTTPS for remote destinations', async () => {
    await expect(authorizeLocalAiUrl('http://93.184.216.34/v1', { providerId: 'p' })).rejects.toMatchObject({
      code: 'POLICY_BLOCKED',
      decision: 'blocked_remote_http'
    })
    const allowed = await authorizeLocalAiUrl('https://93.184.216.34/v1', { providerId: 'p' })
    expect(allowed.transportClass).toBe('remote')
  })

  it('requires explicit per-origin consent for LAN destinations', async () => {
    const lookup = async () => [{ address: '192.168.1.25', family: 4 as const }]
    await expect(
      authorizeLocalAiUrl('http://lan-host.test:8080/v1', { providerId: 'p', lookup })
    ).rejects.toMatchObject({ code: 'POLICY_BLOCKED', decision: 'requires_user_consent', transportClass: 'lan' })

    const grant = createNetworkGrant({
      providerId: 'p',
      origin: 'http://lan-host.test:8080',
      transportClass: 'lan'
    })
    const allowed = await authorizeLocalAiUrl('http://lan-host.test:8080/v1', {
      providerId: 'p',
      lookup,
      grants: [grant]
    })
    expect(allowed.transportClass).toBe('lan')
    expect(allowed.decision).toBe('allowed_granted_origin')

    // A grant for another provider or another origin must not carry over.
    await expect(
      authorizeLocalAiUrl('http://lan-host.test:8081/v1', { providerId: 'p', lookup, grants: [grant] })
    ).rejects.toMatchObject({ decision: 'requires_user_consent' })
    await expect(
      authorizeLocalAiUrl('http://lan-host.test:8080/v1', { providerId: 'other', lookup, grants: [grant] })
    ).rejects.toMatchObject({ decision: 'requires_user_consent' })
  })

  it('ignores expired grants', async () => {
    const lookup = async () => [{ address: '10.0.0.8', family: 4 as const }]
    const expired: NetworkGrant = {
      ...createNetworkGrant({ providerId: 'p', origin: 'http://lan.test:8000', transportClass: 'lan' }),
      expiresAt: '2020-01-01T00:00:00.000Z'
    }
    await expect(
      authorizeLocalAiUrl('http://lan.test:8000/v1', { providerId: 'p', lookup, grants: [expired] })
    ).rejects.toMatchObject({ decision: 'requires_user_consent' })
  })

  it('blocks DNS answers that mix public and private classes (DNS rebinding)', async () => {
    const lookup = async () => [
      { address: '93.184.216.34', family: 4 as const },
      { address: '10.0.0.4', family: 4 as const }
    ]
    await expect(authorizeLocalAiUrl('https://mixed.test/v1', { providerId: 'p', lookup })).rejects.toMatchObject({
      code: 'DNS_BLOCKED',
      decision: 'blocked_dns_rebinding'
    })
  })

  it('blocks DNS answers that resolve to blocked ranges', async () => {
    const lookup = async () => [{ address: '169.254.169.254', family: 4 as const }]
    await expect(authorizeLocalAiUrl('http://metadata.test/v1', { providerId: 'p', lookup })).rejects.toMatchObject({
      code: 'DNS_BLOCKED',
      decision: 'blocked_dns_rebinding'
    })
  })

  it('classifies endpoints without throwing for consent or remote HTTP', async () => {
    const lookup = async () => [{ address: '192.168.0.10', family: 4 as const }]
    expect(await classifyLocalAiEndpointUrl('http://lan.test:8000/v1', { lookup })).toEqual({
      origin: 'http://lan.test:8000',
      transportClass: 'lan',
      decision: 'requires_user_consent'
    })
    expect(await classifyLocalAiEndpointUrl('http://93.184.216.34/v1')).toEqual({
      origin: 'http://93.184.216.34',
      transportClass: 'remote',
      decision: 'blocked_remote_http'
    })
    expect(await classifyLocalAiEndpointUrl('https://93.184.216.34/v1')).toMatchObject({
      transportClass: 'remote',
      decision: 'allowed_granted_origin'
    })
  })

  it('allows only same-origin redirects and blocks HTTPS downgrade/cross-origin hops', () => {
    expect(resolveLocalAiRedirect('https://local.test/v1/a', '/v1/b').toString()).toBe('https://local.test/v1/b')
    expect(() => resolveLocalAiRedirect('https://local.test/v1/a', 'http://local.test/v1/b')).toThrow(
      expect.objectContaining({ code: 'REDIRECT_BLOCKED' })
    )
    expect(() => resolveLocalAiRedirect('https://local.test/v1/a', 'https://other.test/v1/b')).toThrow(
      expect.objectContaining({ code: 'REDIRECT_BLOCKED' })
    )
    expect(() => resolveLocalAiRedirect('http://localhost:1234/a', 'http://localhost:5678/b')).toThrow(
      expect.objectContaining({ code: 'REDIRECT_BLOCKED' })
    )
    expect(() => resolveLocalAiRedirect('https://local.test/a', 'file:///etc/passwd')).toThrow(
      expect.objectContaining({ code: 'REDIRECT_BLOCKED' })
    )
  })
})

describe('localAiFetch hardened transport', () => {
  it('connects to the pinned address while preserving Host and returns the response', async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ ok: true }))
    })
    const lookup = async () => [{ address: '127.0.0.1', family: 4 as const }]
    const response = await localAiFetch(
      `http://pinned.test:${server.port}/v1/models`,
      { headers: { Accept: 'application/json' } },
      options({ lookup })
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(server.requests[0]?.headers.host).toBe(`pinned.test:${server.port}`)
  })

  it('streams incremental chunks in order', async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      res.write('data: {"token":"A"}\n\n')
      setTimeout(() => res.write('data: {"token":"B"}\n\n'), 10)
      setTimeout(() => {
        res.write('data: {"token":"C"}\n\n')
        res.end('data: [DONE]\n\n')
      }, 20)
    })
    const response = await localAiFetch(`${server.url}/stream`, undefined, options())
    expect(await response.text()).toBe(
      'data: {"token":"A"}\n\ndata: {"token":"B"}\n\ndata: {"token":"C"}\n\ndata: [DONE]\n\n'
    )
  })

  it('times out when headers do not arrive (TIMEOUT_FIRST_BYTE)', async () => {
    const server = await startServer((_req, res) => {
      setTimeout(() => {
        if (!res.destroyed) {
          res.writeHead(200)
          res.end('late')
        }
      }, 600)
    })
    await expect(
      localAiFetch(
        `${server.url}/slow`,
        undefined,
        options({ timeouts: resolveLocalAiTimeouts({ ...fastTimeouts, firstByteMs: 80 }) })
      )
    ).rejects.toMatchObject({ code: 'TIMEOUT_FIRST_BYTE', phase: 'http' })
  })

  it('does not let SSE keepalive comments evade the idle timeout', async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      const timer = setInterval(() => {
        if (!res.destroyed) res.write(': keepalive\n\n')
      }, 20)
      res.on('close', () => clearInterval(timer))
    })
    const response = await localAiFetch(
      `${server.url}/keepalive`,
      undefined,
      options({ timeouts: resolveLocalAiTimeouts({ ...fastTimeouts, idleMs: 120, totalMs: 2000 }) })
    )
    await expect(response.text()).rejects.toMatchObject({ code: 'TIMEOUT_IDLE', phase: 'stream' })
  })

  it('resets idle timeout on effective stream chunks', async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      let count = 0
      const timer = setInterval(() => {
        if (res.destroyed) return
        count += 1
        res.write(`data: {"token":"${count}"}\n\n`)
        if (count === 4) {
          clearInterval(timer)
          res.end('data: [DONE]\n\n')
        }
      }, 40)
      res.on('close', () => clearInterval(timer))
    })
    const response = await localAiFetch(
      `${server.url}/stream`,
      undefined,
      options({ timeouts: resolveLocalAiTimeouts({ ...fastTimeouts, idleMs: 120, totalMs: 3000 }) })
    )
    const text = await response.text()
    expect(text).toContain('"token":"4"')
  })

  it('enforces total timeout across a slow stream', async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      const timer = setInterval(() => {
        if (!res.destroyed) res.write('data: {"token":"x"}\n\n')
      }, 30)
      res.on('close', () => clearInterval(timer))
    })
    const response = await localAiFetch(
      `${server.url}/endless`,
      undefined,
      options({ timeouts: resolveLocalAiTimeouts({ ...fastTimeouts, idleMs: 200, totalMs: 140 }) })
    )
    await expect(response.text()).rejects.toMatchObject({ code: 'TIMEOUT_TOTAL', phase: 'stream' })
  })

  it('uses discoveryMs as total budget for discovery requests', async () => {
    const server = await startServer((_req, res) => {
      setTimeout(() => {
        if (!res.destroyed) {
          res.writeHead(200)
          res.end('{}')
        }
      }, 500)
    })
    await expect(
      localAiFetch(
        `${server.url}/models`,
        undefined,
        options({ discovery: true, timeouts: resolveLocalAiTimeouts({ ...fastTimeouts, discoveryMs: 80 }) })
      )
    ).rejects.toMatchObject({ code: 'TIMEOUT_DISCOVERY' })
  })

  it('follows same-origin redirects and never contacts a cross-origin target', async () => {
    const other = await startServer((_req, res) => {
      res.writeHead(200)
      res.end('stolen')
    })
    const server = await startServer((req, res) => {
      if (req.url === '/same') {
        res.writeHead(302, { Location: '/ok' })
        res.end()
        return
      }
      if (req.url === '/cross') {
        res.writeHead(307, { Location: `${other.url}/steal` })
        res.end()
        return
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end('{"ok":true}')
    })
    const same = await localAiFetch(`${server.url}/same`, undefined, options())
    expect(await same.json()).toEqual({ ok: true })

    await expect(
      localAiFetch(
        `${server.url}/cross`,
        {
          method: 'POST',
          headers: { Authorization: 'Bearer SYNTH-SECRET', 'Content-Type': 'application/json' },
          body: '{"x":1}'
        },
        options()
      )
    ).rejects.toMatchObject({ code: 'REDIRECT_BLOCKED', decision: 'blocked_redirect' })
    expect(other.requests).toHaveLength(0)
  })

  it('enforces response size limits', async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json', 'content-length': '2048' })
      res.end('x'.repeat(2048))
    })
    await expect(localAiFetch(`${server.url}/big`, undefined, options({ maxBytes: 128 }))).rejects.toMatchObject({
      code: 'SIZE_LIMIT'
    })
  })

  it('cancels immediately on caller abort', async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      const timer = setInterval(() => {
        if (!res.destroyed) res.write('data: {"token":"x"}\n\n')
      }, 20)
      res.on('close', () => clearInterval(timer))
    })
    const controller = new AbortController()
    const response = await localAiFetch(`${server.url}/stream`, { signal: controller.signal }, options())
    controller.abort()
    await expect(response.text()).rejects.toMatchObject({ code: 'CANCELLED' })
  })

  it('returns non-2xx responses for protocol-aware error handling (401 is not swallowed)', async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(401, { 'content-type': 'application/json' })
      res.end('{"error":"unauthorized"}')
    })
    const response = await localAiFetch(`${server.url}/auth`, undefined, options())
    expect(response.status).toBe(401)
  })

  it('rejects blocked destinations before opening a socket', async () => {
    await expect(localAiFetch('http://169.254.169.254/latest/meta-data', undefined, options())).rejects.toMatchObject({
      code: 'POLICY_BLOCKED',
      decision: 'blocked_metadata'
    })
  })

  it('maps DNS lookup failures to DNS_FAILURE', async () => {
    const lookup = async () => {
      throw new Error('ENOTFOUND')
    }
    await expect(localAiFetch('http://missing.test/v1/models', undefined, options({ lookup }))).rejects.toMatchObject({
      code: 'DNS_FAILURE',
      phase: 'dns'
    })
  })

  it('default timeout constants match OD-03', () => {
    expect(LOCAL_AI_DEFAULT_TIMEOUTS).toEqual({
      connectMs: 10_000,
      firstByteMs: 180_000,
      idleMs: 180_000,
      totalMs: 1_800_000,
      discoveryMs: 30_000
    })
  })
})
