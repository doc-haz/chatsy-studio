import http from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'

import {
  CLI_BROKER_MAX_CHILD_TTL_MS,
  CLI_BROKER_MAX_TERMINAL_TTL_MS,
  CLI_BROKER_TOKEN_PREFIX,
  type CliLeaseIssueInput,
  loadCliBrokerFetch,
  loadCliLeaseRegistryFactory,
  requireRealCliBrokerService
} from '@test-helpers/cliBrokerContractQ0'
import { G0_GATEWAY_KEY, G0_SENTINEL_SECRET, makeTempDir, removeTempDir } from '@test-helpers/cliCredentialBoundaryG0'
import { MockApplicationUtils } from '@test-mocks/main/application'
import { mockMainLoggerService } from '@test-mocks/MainLoggerService'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BaseService } from '@main/core/lifecycle'
import { ApiGatewayService } from '@main/features/apiGateway/ApiGatewayService'
import { buildApp } from '@main/features/apiGateway/app'
import {
  authorizeApiRequest,
  authorizeCredentialScope,
  type GatewaySurface
} from '@main/features/apiGateway/middleware/auth'
import { ApiGateway } from '@main/features/apiGateway/server'
import type { LocalAiTransportError } from '@main/features/localAi/errors'
import { localAiFetch } from '@main/features/localAi/security/localAiFetch'
import { credentialVault } from '@main/services/credentials/credentialVault'
import type { TransportTimeouts } from '@shared/data/types/localAiContract'
import type { NetworkGrant } from '@shared/data/types/networkPolicy'

const CLI_SURFACE = 'cli' as unknown as GatewaySurface
const TEST_CSB_TOKEN = `${CLI_BROKER_TOKEN_PREFIX}024q-synthetic-lease-token-0123456789abcdef`
const TEST_INTERNAL_TOKEN = 'cs-internal-024q-synthetic-token'
const TEST_AGENT_TOKEN = 'cs-agent-024q-synthetic-token'
const TEST_VAULT_TOKEN = 'CV1:024q-synthetic-vault-token'

const TIGHT_TIMEOUTS: TransportTimeouts = {
  connectMs: 2_000,
  firstByteMs: 2_000,
  idleMs: 2_000,
  totalMs: 4_000,
  discoveryMs: 2_000
}

function loopbackGrant(origin: string): NetworkGrant {
  return {
    grantId: 'grant-q0-loopback',
    providerId: 'local-loopback-test',
    origin,
    transportClass: 'same_device',
    grantedAt: new Date().toISOString(),
    source: 'user_explicit'
  }
}

function makeLeaseInput(overrides: Partial<CliLeaseIssueInput> = {}): CliLeaseIssueInput {
  return {
    sessionId: 'sess-q0-1',
    cliTool: 'claude-code',
    providerId: 'deepseek',
    uniqueModelId: 'deepseek::deepseek-chat',
    modelAddress: 'deepseek:deepseek-chat',
    endpointType: 'anthropic-messages',
    allowedPaths: ['/v1/messages'],
    canonicalOrigin: 'https://api.deepseek.com',
    launchKind: 'managed-child',
    limits: {
      maxRequests: 3,
      maxConcurrent: 2,
      maxRequestBytes: 1024,
      maxResponseBytes: 4096
    },
    ...overrides
  }
}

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

describe('Q0 024-Q3 — executable behavioral contract for CHATSY Secure CLI Broker (A-01..A-10)', () => {
  let tempDir: string
  let gatewayService: ApiGatewayService
  const prefStore = new Map<string, unknown>()
  const prefListeners = new Map<string, Set<(value: unknown) => void>>()

  beforeEach(async () => {
    vi.clearAllMocks()
    BaseService.resetInstances()
    prefStore.clear()
    prefListeners.clear()
    prefStore.set('feature.api_gateway.enabled', true)
    prefStore.set('feature.api_gateway.host', '127.0.0.1')
    prefStore.set('feature.api_gateway.port', 0)
    prefStore.set('feature.api_gateway.api_key', G0_GATEWAY_KEY)
    prefStore.set('feature.api_gateway.lan_http_enabled', false)
    prefStore.set('app.language', 'en-US')

    tempDir = makeTempDir('chatsy-q0-broker-')
    credentialVault.configureForTesting({
      vaultFile: path.join(tempDir, 'vault.json'),
      backupDir: path.join(tempDir, 'backups')
    })
    credentialVault.initialize('test master password 01')

    // Only external sibling services are faked; ApiGatewayService itself is 100% real.
    MockApplicationUtils.setService('PreferenceService', {
      get: vi.fn((key: string) => prefStore.get(key)),
      getMultiple: vi.fn((map: Record<string, string>) =>
        Object.fromEntries(Object.entries(map).map(([k, prefKey]) => [k, prefStore.get(prefKey)]))
      ),
      set: vi.fn(async (key: string, value: unknown) => {
        prefStore.set(key, value)
        for (const cb of prefListeners.get(key) ?? []) cb(value)
      }),
      setMultiple: vi.fn(async (updates: Record<string, unknown>) => {
        for (const [k, v] of Object.entries(updates)) {
          prefStore.set(k, v)
          for (const cb of prefListeners.get(k) ?? []) cb(v)
        }
      }),
      subscribeChange: vi.fn((key: string, cb: (value: unknown) => void) => {
        const set = prefListeners.get(key) ?? new Set()
        set.add(cb)
        prefListeners.set(key, set)
        return () => set.delete(cb)
      })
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

  describe('A-01 dedicated loopback cli listener isolated from public/internal routes', () => {
    it('[A-01] rejects non-inference routes, keyless requests and wildcard CORS, and refuses non-loopback bind on surface cli', async () => {
      const app = buildApp({ host: '127.0.0.1', port: 0, surface: CLI_SURFACE })
      const forbiddenRoutes: Array<[string, string]> = [
        ['GET', '/health'],
        ['GET', '/'],
        ['GET', '/docs'],
        ['GET', '/docs/json'],
        ['GET', '/v1/knowledge-bases'],
        ['POST', '/v1/knowledge-bases/search'],
        ['GET', '/v1/mcps'],
        ['GET', '/v1/models']
      ]
      const exposed: string[] = []
      for (const [method, route] of forbiddenRoutes) {
        const response = await app.handle(
          new Request(`http://127.0.0.1${route}`, {
            method,
            headers: { authorization: `Bearer ${TEST_CSB_TOKEN}` }
          })
        )
        if (response.status !== 404 && response.status !== 405) {
          exposed.push(`${method} ${route} -> ${response.status}`)
        }
      }
      expect(exposed, 'surface cli must not mount non-inference routes').toEqual([])

      const keyless = await app.handle(
        new Request('http://127.0.0.1/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: 'https://attacker.example' },
          body: JSON.stringify({
            model: 'deepseek:deepseek-chat',
            max_tokens: 1,
            messages: [{ role: 'user', content: 'hi' }]
          })
        })
      )
      expect([401, 403]).toContain(keyless.status)
      expect(keyless.headers.get('access-control-allow-origin')).toBeNull()

      const lanGateway = new ApiGateway({ host: '0.0.0.0', port: 0 }, CLI_SURFACE)
      try {
        await expect(lanGateway.start(), 'surface cli must refuse non-loopback host bind').rejects.toThrow()
      } finally {
        await lanGateway.stop()
      }
    })

    it('[A-01] admits a REAL issued csb- lease through real ApiGatewayService on the loopback cli listener', async () => {
      const broker = requireRealCliBrokerService(gatewayService)
      const isCliSpy = vi.spyOn(broker, 'isCliBrokerRequest')
      const issued = await broker.issueCliLease(makeLeaseInput())
      try {
        const origin = new URL(issued.baseUrl)
        expect(['127.0.0.1', '::1', '[::1]']).toContain(origin.hostname)
        const response = await fetch(`${issued.baseUrl}/v1/messages`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${issued.apiKey}`
          },
          body: JSON.stringify({
            model: 'deepseek:deepseek-chat',
            max_tokens: 1,
            messages: [{ role: 'user', content: 'hi' }]
          })
        })
        expect(isCliSpy, 'real ApiGatewayService.isCliBrokerRequest must authorize the lease').toHaveBeenCalled()
        expect(isCliSpy.mock.results.some((r) => r.value === true)).toBe(true)
        expect([401, 403, 404, 422]).not.toContain(response.status)
      } finally {
        issued.revoke('test-cleanup')
      }
    })
  })

  describe('A-02 distinct csb- namespace, hashed storage, timing-safe check and cross-surface isolation', () => {
    it('[A-02] issues immutable >=256-bit csb- leases stored only as hashes and rejects tampered or foreign tokens', async () => {
      const createRegistry = await loadCliLeaseRegistryFactory()
      const registry = createRegistry()
      const lease = registry.issue(makeLeaseInput())

      expect(lease.token.startsWith(CLI_BROKER_TOKEN_PREFIX)).toBe(true)
      // At least 256 bits of entropy after the prefix (43+ base64url chars or 64+ hex chars).
      expect(lease.token.slice(CLI_BROKER_TOKEN_PREFIX.length).length).toBeGreaterThanOrEqual(43)
      expect('setModel' in lease).toBe(false)
      expect(Object.isFrozen(lease.claim)).toBe(true)
      // Q4-B5: mandatory raw-token non-retention verification.
      expect(typeof registry.hasRawTokenInMemory, 'hasRawTokenInMemory must be implemented').toBe('function')
      expect(registry.hasRawTokenInMemory(lease.token)).toBe(false)

      const valid = registry.verify(lease.token, {
        method: 'POST',
        pathname: '/v1/messages',
        model: 'deepseek:deepseek-chat'
      })
      expect(valid.ok).toBe(true)

      const tampered = `${lease.token.slice(0, -1)}${lease.token.endsWith('a') ? 'b' : 'a'}`
      for (const bad of [
        tampered,
        G0_GATEWAY_KEY,
        TEST_INTERNAL_TOKEN,
        TEST_AGENT_TOKEN,
        TEST_VAULT_TOKEN,
        G0_SENTINEL_SECRET
      ]) {
        const res = registry.verify(bad, {
          method: 'POST',
          pathname: '/v1/messages',
          model: 'deepseek:deepseek-chat'
        })
        expect(res.ok, `registry must reject ${bad.slice(0, 12)}`).toBe(false)
      }
    })

    it('[A-02] enforces cross-surface token isolation in authorizeApiRequest', () => {
      for (const foreign of [
        G0_GATEWAY_KEY,
        TEST_INTERNAL_TOKEN,
        TEST_AGENT_TOKEN,
        TEST_VAULT_TOKEN,
        G0_SENTINEL_SECRET
      ]) {
        const failure = authorizeApiRequest(
          undefined,
          foreign,
          undefined,
          new Headers({ authorization: `Bearer ${foreign}` }),
          CLI_SURFACE
        )
        expect(failure?.status, `surface cli must reject ${foreign.slice(0, 12)}`).toBe(403)
      }
      const csbHeaders = new Headers({ authorization: `Bearer ${TEST_CSB_TOKEN}` })
      expect(authorizeApiRequest(undefined, TEST_CSB_TOKEN, undefined, csbHeaders, 'public')).toBeDefined()
      expect(authorizeApiRequest(undefined, TEST_CSB_TOKEN, undefined, csbHeaders, 'internal')).toBeDefined()
    })
  })

  describe('A-03 immutable scope with positive and negative protocol-aware checks', () => {
    it('[A-03] allows exact Anthropic/OpenAI/Gemini claims and rejects wrong method, path, model and nested overrides via real ApiGatewayService', async () => {
      const broker = requireRealCliBrokerService(gatewayService)
      const issued = await broker.issueCliLease(
        makeLeaseInput({
          allowedPaths: [
            '/v1/messages',
            '/v1/chat/completions',
            '/v1/responses',
            '/v1beta/models/deepseek:deepseek-chat:generateContent'
          ]
        })
      )
      const headers = new Headers({ authorization: `Bearer ${issued.apiKey}` })
      try {
        for (const [pathname, body] of [
          [
            '/v1/messages',
            { model: 'deepseek:deepseek-chat', max_tokens: 1, messages: [{ role: 'user', content: 'hi' }] }
          ],
          ['/v1/chat/completions', { model: 'deepseek:deepseek-chat', messages: [{ role: 'user', content: 'hi' }] }],
          ['/v1/responses', { model: 'deepseek:deepseek-chat', input: 'hi' }],
          ['/v1beta/models/deepseek:deepseek-chat:generateContent', { contents: [] }]
        ] as const) {
          const req = new Request(`http://127.0.0.1${pathname}`, { method: 'POST', headers })
          expect(authorizeCredentialScope(req, body, CLI_SURFACE), `positive ${pathname}`).toBeUndefined()
        }

        const negativeCases: Array<[string, string, unknown]> = [
          ['GET', '/v1/messages', { model: 'deepseek:deepseek-chat' }],
          ['POST', '/v1/models', { model: 'deepseek:deepseek-chat' }],
          ['POST', '/v1/messages', { model: 'other:model' }],
          ['POST', '/v1beta/models/other:model:generateContent', { contents: [] }],
          ['POST', '/v1/messages', { model: 'deepseek:deepseek-chat', baseURL: 'https://attacker.example/v1' }],
          ['POST', '/v1/messages', { model: 'deepseek:deepseek-chat', baseUrl: 'https://attacker.example/v1' }],
          ['POST', '/v1/messages', { model: 'deepseek:deepseek-chat', providerId: 'evil-provider' }],
          ['POST', '/v1/messages', { model: 'deepseek:deepseek-chat', headers: { authorization: 'Bearer evil' } }],
          ['POST', '/v1/messages', { model: 'deepseek:deepseek-chat', proxy: 'http://127.0.0.1:9999' }],
          [
            'POST',
            '/v1/messages',
            { model: 'deepseek:deepseek-chat', providerOptions: { baseURL: 'https://attacker.example' } }
          ],
          [
            'POST',
            '/v1/messages',
            { model: 'deepseek:deepseek-chat', metadata: { baseURL: 'https://attacker.example' } }
          ],
          ['POST', '/v1/messages', { model: 'deepseek:deepseek-chat', extra: { proxy: 'http://127.0.0.1:9999' } }]
        ]
        for (const [method, pathname, body] of negativeCases) {
          const req = new Request(`http://127.0.0.1${pathname}`, { method, headers })
          const failure = authorizeCredentialScope(req, body, CLI_SURFACE)
          expect(failure, `${method} ${pathname} ${JSON.stringify(body)} must fail closed`).toBeDefined()
          expect(failure?.status).toBe(403)
        }
      } finally {
        issued.revoke('test-cleanup')
      }
    })
  })

  describe('A-04 controlled-clock TTL and concurrent per-lease quotas across every route', () => {
    it('[A-04] enforces hard TTL caps (<=45m detached, <=8h child) and expires strictly via controlled clock', async () => {
      let nowMs = Date.UTC(2026, 11, 22, 12, 0, 0)
      const createRegistry = await loadCliLeaseRegistryFactory()
      const registry = createRegistry({ now: () => nowMs })

      const detached = registry.issue(makeLeaseInput({ launchKind: 'terminal-detached', ttlMs: 24 * 60 * 60 * 1000 }))
      expect(detached.expiresAt - nowMs).toBeLessThanOrEqual(CLI_BROKER_MAX_TERMINAL_TTL_MS)

      const child = registry.issue(makeLeaseInput({ launchKind: 'managed-child', ttlMs: 24 * 60 * 60 * 1000 }))
      expect(child.expiresAt - nowMs).toBeLessThanOrEqual(CLI_BROKER_MAX_CHILD_TTL_MS)

      nowMs = detached.expiresAt - 1
      expect(
        registry.verify(detached.token, { method: 'POST', pathname: '/v1/messages', model: 'deepseek:deepseek-chat' })
          .ok
      ).toBe(true)

      nowMs = detached.expiresAt + 1
      expect(
        registry.verify(detached.token, { method: 'POST', pathname: '/v1/messages', model: 'deepseek:deepseek-chat' })
          .ok
      ).toBe(false)
      expect(registry.getStatus(detached.leaseId)).toBe('expired')
    })

    it('[A-04] enforces maxConcurrent, maxRequests and maxRequestBytes under concurrency and invokes budget guard uniformly', async () => {
      const createRegistry = await loadCliLeaseRegistryFactory()
      const registry = createRegistry()
      const lease = registry.issue(
        makeLeaseInput({
          limits: { maxRequests: 3, maxConcurrent: 2, maxRequestBytes: 256, maxResponseBytes: 1024 }
        })
      )

      const meta = { method: 'POST', pathname: '/v1/messages', model: 'deepseek:deepseek-chat', requestBytes: 64 }
      const oversized = registry.acquireSlot(lease.token, { ...meta, requestBytes: 512 })
      expect(oversized.ok).toBe(false)

      const s1 = registry.acquireSlot(lease.token, meta)
      const s2 = registry.acquireSlot(lease.token, meta)
      const s3Concurrent = registry.acquireSlot(lease.token, meta)
      expect(s1.ok).toBe(true)
      expect(s2.ok).toBe(true)
      expect(s3Concurrent.ok, '3rd concurrent request must be rejected while 2 slots are active').toBe(false)
      if (s1.ok) s1.slot.release(100)
      if (s2.ok) s2.slot.release(100)

      const s3 = registry.acquireSlot(lease.token, meta)
      expect(s3.ok).toBe(true)
      if (s3.ok) s3.slot.release(100)
      const s4OverQuota = registry.acquireSlot(lease.token, meta)
      expect(s4OverQuota.ok, '4th request exceeds maxRequests=3').toBe(false)

      // Q4-B2: real ApiGatewayService + spy (no stub) covering ALL 5 inference routes.
      const broker = requireRealCliBrokerService(gatewayService)
      const budgetSpy = vi.spyOn(broker, 'acquireCliLeaseBudget')
      const issued = await broker.issueCliLease(
        makeLeaseInput({
          allowedPaths: [
            '/v1/messages',
            '/v1/chat/completions',
            '/v1/responses',
            '/v1beta/models/deepseek:deepseek-chat:generateContent',
            '/v1/agents/grok-build/session-summary/chat/completions'
          ],
          limits: { maxRequests: 10, maxConcurrent: 4, maxRequestBytes: 4096, maxResponseBytes: 8192 }
        })
      )
      try {
        const routes: Array<[string, Record<string, unknown>]> = [
          [
            '/v1/messages',
            { model: 'deepseek:deepseek-chat', max_tokens: 1, messages: [{ role: 'user', content: 'hi' }] }
          ],
          ['/v1/chat/completions', { model: 'deepseek:deepseek-chat', messages: [{ role: 'user', content: 'hi' }] }],
          ['/v1/responses', { model: 'deepseek:deepseek-chat', input: 'hi' }],
          ['/v1beta/models/deepseek:deepseek-chat:generateContent', { contents: [{ parts: [{ text: 'hi' }] }] }],
          [
            '/v1/agents/grok-build/session-summary/chat/completions',
            { model: 'deepseek:deepseek-chat', messages: [{ role: 'user', content: 'hi' }] }
          ]
        ]
        for (const [route, payload] of routes) {
          await fetch(`${issued.baseUrl}${route}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', authorization: `Bearer ${issued.apiKey}` },
            body: JSON.stringify(payload)
          })
        }
        expect(budgetSpy, 'acquireCliLeaseBudget must guard all 5 inference routes').toHaveBeenCalledTimes(5)
      } finally {
        issued.revoke('test-cleanup')
      }
    })
  })

  describe('A-05 real ApiGatewayService–Vault lifecycle revocation (zero test-side callback wiring)', () => {
    it('[A-05] revokes active leases on Vault lock, gateway stop and logout without test-registered Vault listeners or resurrection', async () => {
      await gatewayService._doInit()
      const broker = requireRealCliBrokerService(gatewayService)

      // 1. Vault lock: zero credentialVault.onChange listener registered by the test.
      const lockLease = await broker.issueCliLease(makeLeaseInput())
      const lockCall = fetch(`${lockLease.baseUrl}/v1/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${lockLease.apiKey}` },
        body: JSON.stringify({
          model: 'deepseek:deepseek-chat',
          stream: true,
          max_tokens: 32,
          messages: [{ role: 'user', content: 'hi' }]
        })
      })

      credentialVault.lock()
      expect(lockLease.signal.aborted, 'real ApiGatewayService must abort lease signal on Vault lock').toBe(true)
      await lockCall.catch(() => undefined)

      // Unlock must NEVER resurrect the revoked lease.
      credentialVault.unlock('test master password 01')
      const afterUnlock = await fetch(`${lockLease.baseUrl}/v1/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${lockLease.apiKey}` },
        body: JSON.stringify({
          model: 'deepseek:deepseek-chat',
          max_tokens: 1,
          messages: [{ role: 'user', content: 'hi' }]
        })
      }).catch(() => undefined)
      if (afterUnlock) {
        expect([401, 403]).toContain(afterUnlock.status)
      }
      expect(broker.isCliBrokerRequest(new Headers({ authorization: `Bearer ${lockLease.apiKey}` }))).toBe(false)

      // 2. Logout revocation through the real service hook.
      const logoutLease = await broker.issueCliLease(makeLeaseInput())
      broker.revokeAllCliLeases('logout')
      expect(logoutLease.signal.aborted, 'logout must abort lease signal').toBe(true)
      expect(broker.isCliBrokerRequest(new Headers({ authorization: `Bearer ${logoutLease.apiKey}` }))).toBe(false)

      // 3. Gateway stop (_doStop) must revoke active leases permanently.
      const stopLease = await broker.issueCliLease(makeLeaseInput())
      await gatewayService._doStop()
      expect(stopLease.signal.aborted, 'gateway stop must abort lease signal').toBe(true)
      expect(broker.isCliBrokerRequest(new Headers({ authorization: `Bearer ${stopLease.apiKey}` }))).toBe(false)
    })

    it('[A-05 baseline] credentialVault.onChange fires immediately when Vault locks', () => {
      let lockEvents = 0
      const unsubscribe = credentialVault.onChange((snapshot) => {
        if (snapshot.status !== 'unlocked') lockEvents += 1
      })
      try {
        expect(credentialVault.isUnlocked()).toBe(true)
        credentialVault.lock()
        expect(credentialVault.isUnlocked()).toBe(false)
        expect(lockEvents).toBeGreaterThanOrEqual(1)
      } finally {
        unsubscribe()
      }
    })
  })

  describe('A-06 runtime log/error redaction on post-auth failure with active real csb- lease', () => {
    it('[A-06] never leaks active csb- token or Vault sentinel when a real authenticated request errors post-guard', async () => {
      const broker = requireRealCliBrokerService(gatewayService)
      const issued = await broker.issueCliLease(makeLeaseInput())
      mockMainLoggerService.error.mockClear()
      mockMainLoggerService.warn.mockClear()
      mockMainLoggerService.info.mockClear()
      try {
        const resp = await fetch(`${issued.baseUrl}/v1/messages`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${issued.apiKey}`,
            'x-vault-probe': G0_SENTINEL_SECRET
          },
          body: JSON.stringify({
            model: 'deepseek:deepseek-chat',
            max_tokens: 1,
            messages: [{ role: 'user', content: 'hi' }]
          })
        })
        expect([401, 403], 'A-06 must exercise a post-auth error, not an unauthenticated rejection').not.toContain(
          resp.status
        )
        const bodyText = await resp.text()
        const allLogs = JSON.stringify({
          error: mockMainLoggerService.error.mock.calls,
          warn: mockMainLoggerService.warn.mock.calls,
          info: mockMainLoggerService.info.mock.calls
        })
        expect(bodyText).not.toContain(issued.apiKey)
        expect(bodyText).not.toContain(G0_SENTINEL_SECRET)
        expect(allLogs).not.toContain(issued.apiKey)
        expect(allLogs).not.toContain(G0_SENTINEL_SECRET)
      } finally {
        issued.revoke('test-cleanup')
      }
    })
  })

  describe('A-07 frozen canonical upstream origin (no silent repointing or cloud fallback)', () => {
    it('[A-07] rejects and revokes when provider origin changes or provider/model is disabled mid-lease', async () => {
      const createRegistry = await loadCliLeaseRegistryFactory()
      const registry = createRegistry()
      const lease = registry.issue(makeLeaseInput({ canonicalOrigin: 'https://api.deepseek.com' }))

      expect(
        registry.verify(lease.token, {
          method: 'POST',
          pathname: '/v1/messages',
          model: 'deepseek:deepseek-chat',
          providerEnabled: true,
          modelEnabled: true,
          currentCanonicalOrigin: 'https://api.deepseek.com'
        }).ok
      ).toBe(true)

      const repointed = registry.verify(lease.token, {
        method: 'POST',
        pathname: '/v1/messages',
        model: 'deepseek:deepseek-chat',
        providerEnabled: true,
        modelEnabled: true,
        currentCanonicalOrigin: 'https://attacker.example'
      })
      expect(repointed.ok).toBe(false)
      expect(registry.getStatus(lease.leaseId)).toBe('revoked')

      const lease2 = registry.issue(makeLeaseInput())
      const disabled = registry.verify(lease2.token, {
        method: 'POST',
        pathname: '/v1/messages',
        model: 'deepseek:deepseek-chat',
        providerEnabled: false,
        modelEnabled: true,
        currentCanonicalOrigin: 'https://api.deepseek.com'
      })
      expect(disabled.ok).toBe(false)
    })
  })

  describe('A-08 / A-09 / A-10 real cliBrokerFetch wrapper behavior & localAiFetch reuse baselines', () => {
    it('[A-08/A-09/A-10] enforces header allowlist, zero redirects, no env proxy, DNS rebinding block and canonical origin lock', async () => {
      const brokerFetch = await loadCliBrokerFetch()
      let capturedHeaders: http.IncomingHttpHeaders | undefined
      let attackerHits = 0
      let proxyHits = 0

      const attacker = await listenLoopback((_req, res) => {
        attackerHits += 1
        res.writeHead(200)
        res.end('ok')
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
        // 1. Q4-B5: Simultaneous positive upstream credential + negative csb-/client header scrub.
        const mainUpstreamKey = 'sk-main-upstream-synthetic-024q5'
        const okResp = await brokerFetch(
          `${upstream.origin}/v1/messages`,
          {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${mainUpstreamKey}`,
              'x-goog-api-key': TEST_CSB_TOKEN,
              cookie: 'session=leak',
              'proxy-authorization': 'Basic leak',
              'x-forwarded-for': '1.2.3.4',
              forwarded: 'for=1.2.3.4',
              'x-attacker-header': 'must-be-dropped'
            },
            body: '{}'
          },
          {
            providerId: 'local-loopback-test',
            canonicalOrigin: upstream.origin,
            timeouts: TIGHT_TIMEOUTS,
            grants: [loopbackGrant(upstream.origin)]
          }
        )
        expect(okResp.status).toBe(200)
        expect(proxyHits, 'broker fetch must ignore HTTP_PROXY').toBe(0)
        expect(capturedHeaders?.authorization, 'main-owned upstream credential MUST reach upstream').toBe(
          `Bearer ${mainUpstreamKey}`
        )
        expect(JSON.stringify(capturedHeaders)).not.toContain(TEST_CSB_TOKEN)
        expect(capturedHeaders?.cookie).toBeUndefined()
        expect(capturedHeaders?.['proxy-authorization']).toBeUndefined()
        expect(capturedHeaders?.['x-forwarded-for']).toBeUndefined()
        expect(capturedHeaders?.forwarded).toBeUndefined()
        expect(capturedHeaders?.['x-attacker-header']).toBeUndefined()
        expect(capturedHeaders?.['x-goog-api-key']).toBeUndefined()

        // Also confirm csb- in Authorization is stripped while main-owned x-api-key reaches upstream.
        const anthropicKey = 'sk-main-anthropic-synthetic-024q5'
        const okAnthropic = await brokerFetch(
          `${upstream.origin}/v1/messages`,
          {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${TEST_CSB_TOKEN}`,
              'x-api-key': anthropicKey
            },
            body: '{}'
          },
          {
            providerId: 'local-loopback-test',
            canonicalOrigin: upstream.origin,
            timeouts: TIGHT_TIMEOUTS,
            grants: [loopbackGrant(upstream.origin)]
          }
        )
        expect(okAnthropic.status).toBe(200)
        expect(capturedHeaders?.['x-api-key'], 'main-owned Anthropic key MUST reach upstream').toBe(anthropicKey)
        expect(capturedHeaders?.authorization, 'csb- in Authorization MUST be stripped').toBeUndefined()
        expect(capturedHeaders?.['x-goog-api-key']).toBeUndefined()

        // 2. Hard block on 302 redirect (0 hits on attacker).
        await expect(
          brokerFetch(
            `${upstream.origin}/redirect`,
            { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' },
            {
              providerId: 'local-loopback-test',
              canonicalOrigin: upstream.origin,
              timeouts: TIGHT_TIMEOUTS,
              grants: [loopbackGrant(upstream.origin)]
            }
          )
        ).rejects.toMatchObject({ code: 'REDIRECT_BLOCKED' })
        expect(attackerHits).toBe(0)

        // 3. Canonical origin mismatch blocked before connecting.
        await expect(
          brokerFetch(
            `${attacker.origin}/v1/messages`,
            { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' },
            {
              providerId: 'local-loopback-test',
              canonicalOrigin: upstream.origin,
              timeouts: TIGHT_TIMEOUTS,
              grants: [loopbackGrant(upstream.origin), loopbackGrant(attacker.origin)]
            }
          )
        ).rejects.toThrow()
        expect(attackerHits).toBe(0)

        // 4. DNS rebinding probe (1st lookup public -> 2nd lookup metadata).
        let lookups = 0
        await expect(
          brokerFetch(
            'https://rebind.example/v1/messages',
            { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' },
            {
              providerId: 'cloud-test',
              canonicalOrigin: 'https://rebind.example',
              timeouts: TIGHT_TIMEOUTS,
              lookup: async () => {
                lookups += 1
                return lookups === 1
                  ? [{ address: '93.184.216.34', family: 4 }]
                  : [{ address: '169.254.169.254', family: 4 }]
              }
            }
          )
        ).rejects.toThrow()
      } finally {
        if (prevProxy === undefined) delete process.env.HTTP_PROXY
        else process.env.HTTP_PROXY = prevProxy
        await Promise.all([upstream.close(), attacker.close(), proxyTrap.close()])
      }
    })

    it('[A-09 baseline] proves localAiFetch with maxRedirects:0 blocks 302 redirects without forwarding credentials', async () => {
      let attackerHits = 0
      const attacker = await listenLoopback((_req, res) => {
        attackerHits += 1
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end('{}')
      })
      const upstream = await listenLoopback((_req, res) => {
        res.writeHead(302, { location: `${attacker.origin}/steal` })
        res.end()
      })
      try {
        await expect(
          localAiFetch(
            `${upstream.origin}/v1/messages`,
            {
              method: 'POST',
              headers: {
                'content-type': 'application/json',
                authorization: `Bearer ${G0_SENTINEL_SECRET}`
              },
              body: '{}'
            },
            {
              providerId: 'local-loopback-test',
              timeouts: TIGHT_TIMEOUTS,
              grants: [loopbackGrant(upstream.origin)],
              maxRedirects: 0
            }
          )
        ).rejects.toMatchObject({
          name: 'LocalAiTransportError',
          code: 'REDIRECT_BLOCKED'
        } satisfies Partial<LocalAiTransportError>)
        expect(attackerHits).toBe(0)
      } finally {
        await Promise.all([upstream.close(), attacker.close()])
      }
    })

    it('[A-08 baseline] proves localAiFetch blocks metadata IPs and mixed DNS rebinding answers', async () => {
      await expect(
        localAiFetch(
          'https://rebinding.example/v1/messages',
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{}'
          },
          {
            providerId: 'cloud-test',
            timeouts: TIGHT_TIMEOUTS,
            maxRedirects: 0,
            lookup: async () => [
              { address: '93.184.216.34', family: 4 },
              { address: '169.254.169.254', family: 4 }
            ]
          }
        )
      ).rejects.toMatchObject({
        name: 'LocalAiTransportError'
      })
    })
  })
})
