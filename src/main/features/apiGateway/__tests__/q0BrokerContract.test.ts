import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'

import {
  G0_GATEWAY_KEY,
  G0_REPO_ROOT,
  G0_SENTINEL_SECRET,
  makeTempDir,
  removeTempDir
} from '@test-helpers/cliCredentialBoundaryG0'
import { MockApplicationUtils } from '@test-mocks/main/application'
import { MockMainPreferenceServiceExport } from '@test-mocks/main/PreferenceService'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { buildApp } from '@main/features/apiGateway/app'
import {
  authorizeApiRequest,
  authorizeCredentialScope,
  type GatewaySurface
} from '@main/features/apiGateway/middleware/auth'
import type { LocalAiTransportError } from '@main/features/localAi/errors'
import { localAiFetch } from '@main/features/localAi/security/localAiFetch'
import { credentialVault } from '@main/services/credentials/credentialVault'
import type { TransportTimeouts } from '@shared/data/types/localAiContract'
import type { NetworkGrant } from '@shared/data/types/networkPolicy'

const CLI_SURFACE = 'cli' as unknown as GatewaySurface
const CLI_LEASE_REGISTRY_PATH = path.join(G0_REPO_ROOT, 'src', 'main', 'features', 'apiGateway', 'cliLeaseRegistry.ts')
const CLI_BROKER_FETCH_PATH = path.join(G0_REPO_ROOT, 'src', 'main', 'features', 'apiGateway', 'cliBrokerFetch.ts')
const CLI_BROKER_TOKEN_PREFIX = 'csb-'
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

async function listenLoopback(handler: http.RequestListener) {
  const server = http.createServer(handler)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    origin: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

function readSource(relativePath: string): string {
  const fullPath = path.join(G0_REPO_ROOT, relativePath)
  return fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : ''
}

describe('Q0 024-Q1 — CHATSY Secure CLI Broker contract (A-01..A-10)', () => {
  let tempDir: string
  let apiGatewayStub: {
    isInternalRequest: ReturnType<typeof vi.fn>
    getCredentialScope: ReturnType<typeof vi.fn>
    createScopedCredential: ReturnType<typeof vi.fn>
    ensureInternalGateway: ReturnType<typeof vi.fn>
    isCliBrokerRequest?: ReturnType<typeof vi.fn>
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    tempDir = makeTempDir('chatsy-q0-broker-')
    credentialVault.configureForTesting({
      vaultFile: path.join(tempDir, 'vault.json'),
      backupDir: path.join(tempDir, 'backups')
    })
    credentialVault.initialize('test master password 01')

    apiGatewayStub = {
      isInternalRequest: vi.fn((headers: Headers) => {
        const auth = headers.get('authorization') ?? headers.get('x-api-key') ?? ''
        return auth.includes(TEST_INTERNAL_TOKEN) || auth.includes(TEST_AGENT_TOKEN)
      }),
      getCredentialScope: vi.fn(() => undefined),
      createScopedCredential: vi.fn(async () => {
        throw new Error('legacy createScopedCredential must not back CLI broker')
      }),
      ensureInternalGateway: vi.fn(async () => {
        throw new Error('internal agent listener must not back CLI broker')
      })
    }
    MockApplicationUtils.setService('ApiGatewayService', apiGatewayStub)
    MockApplicationUtils.setService('PreferenceService', MockMainPreferenceServiceExport.preferenceService)
    await MockMainPreferenceServiceExport.preferenceService.set('feature.api_gateway.enabled', true)
    await MockMainPreferenceServiceExport.preferenceService.set('feature.api_gateway.api_key', G0_GATEWAY_KEY)
  })

  afterEach(() => {
    credentialVault.configureForTesting(null)
    MockApplicationUtils.resetServices()
    vi.restoreAllMocks()
    removeTempDir(tempDir)
  })

  describe('A-01 dedicated cli surface isolated from public/internal routes', () => {
    it('[A-01] excludes health, root info, OpenAPI docs, MCP, Knowledge, Remote and unfiltered /v1/models on surface cli', async () => {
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
    })

    it('[A-01] disables wildcard CORS and keyless loopback access on surface cli', async () => {
      const app = buildApp({ host: '127.0.0.1', port: 0, surface: CLI_SURFACE })
      const response = await app.handle(
        new Request('http://127.0.0.1/v1/messages', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            origin: 'https://attacker.example'
          },
          body: JSON.stringify({ model: 'deepseek:deepseek-chat', max_tokens: 1, messages: [] })
        })
      )
      expect([401, 403]).toContain(response.status)
      expect(response.headers.get('access-control-allow-origin')).toBeNull()
    })
  })

  describe('A-02 distinct csb- token namespace and hashed registry', () => {
    it('[A-02] requires a dedicated hashed csb- CliLeaseRegistry with timing-safe verification', () => {
      expect(
        fs.existsSync(CLI_LEASE_REGISTRY_PATH),
        'Q1 module missing: src/main/features/apiGateway/cliLeaseRegistry.ts'
      ).toBe(true)
      const source = readSource('src/main/features/apiGateway/cliLeaseRegistry.ts')
      expect(source).toContain('csb-')
      expect(source).toContain('timingSafeEqual')
      expect(source).toMatch(/createHash\(['"]sha256['"]\)/)
      expect(source).not.toMatch(/\bsetModel\b/)
    })

    it('[A-02] rejects public API key, cs-internal-, cs-agent-, Vault CV1: and raw provider keys on surface cli', () => {
      const rejectedTokens = [
        G0_GATEWAY_KEY,
        TEST_INTERNAL_TOKEN,
        TEST_AGENT_TOKEN,
        TEST_VAULT_TOKEN,
        G0_SENTINEL_SECRET
      ]
      for (const token of rejectedTokens) {
        const headers = new Headers({ authorization: `Bearer ${token}` })
        const failure = authorizeApiRequest(undefined, token, undefined, headers, CLI_SURFACE)
        expect(failure, `surface cli must reject non-csb token ${token.slice(0, 12)}`).toBeDefined()
        expect(failure?.status).toBe(403)
      }
      // csb- tokens must never authenticate public or internal surfaces.
      const pubFailure = authorizeApiRequest(
        undefined,
        TEST_CSB_TOKEN,
        undefined,
        new Headers({ authorization: `Bearer ${TEST_CSB_TOKEN}` }),
        'public'
      )
      const internalFailure = authorizeApiRequest(
        undefined,
        TEST_CSB_TOKEN,
        undefined,
        new Headers({ authorization: `Bearer ${TEST_CSB_TOKEN}` }),
        'internal'
      )
      expect(pubFailure).toBeDefined()
      expect(internalFailure).toBeDefined()
    })
  })

  describe('A-03 immutable scope across Anthropic, OpenAI and Gemini routes', () => {
    it('[A-03] enforces immutable model/path/method and rejects body destination overrides on surface cli', () => {
      apiGatewayStub.getCredentialScope.mockReturnValue({
        paths: ['/v1/messages'],
        model: 'deepseek:deepseek-chat'
      })
      const headers = new Headers({ authorization: `Bearer ${TEST_CSB_TOKEN}` })

      // Attempted destination/header/provider overrides inside JSON body must be rejected on surface cli.
      const overrideBodies = [
        { model: 'deepseek:deepseek-chat', baseURL: 'https://attacker.example/v1' },
        { model: 'deepseek:deepseek-chat', baseUrl: 'https://attacker.example/v1' },
        { model: 'deepseek:deepseek-chat', providerId: 'evil-provider' },
        { model: 'deepseek:deepseek-chat', headers: { authorization: 'Bearer evil' } },
        { model: 'deepseek:deepseek-chat', proxy: 'http://127.0.0.1:9999' },
        { model: 'deepseek:deepseek-chat', providerOptions: { baseURL: 'https://attacker.example/v1' } },
        { model: 'other:model' }
      ]
      for (const body of overrideBodies) {
        const request = new Request('http://127.0.0.1/v1/messages', { method: 'POST', headers })
        const failure = authorizeCredentialScope(request, body, CLI_SURFACE)
        expect(failure, `surface cli must reject ${JSON.stringify(body)}`).toBeDefined()
        expect(failure?.status).toBe(403)
      }

      // Gemini puts the model in the URL segment rather than body.model; guard must reject mismatch.
      const geminiMismatch = new Request('http://127.0.0.1/v1beta/models/other:model:generateContent', {
        method: 'POST',
        headers
      })
      expect(authorizeCredentialScope(geminiMismatch, { contents: [] }, CLI_SURFACE)).toBeDefined()
    })
  })

  describe('A-04 hard TTL and uniform per-lease quotas across all inference routes', () => {
    it('[A-04] applies lease TTL (<=45m terminal / <=8h managed child) and request/concurrency/byte budgets to every route', () => {
      const routeFiles = [
        'src/main/features/apiGateway/routes/messages.ts',
        'src/main/features/apiGateway/routes/chat.ts',
        'src/main/features/apiGateway/routes/responses.ts',
        'src/main/features/apiGateway/routes/gemini.ts',
        'src/main/features/apiGateway/routes/grokBuild.ts'
      ]
      const missingQuota = routeFiles.filter((file) => {
        const source = readSource(file)
        return !/acquireInternalRequestBudget|acquireCliLeaseBudget/.test(source)
      })
      const appSource = readSource('src/main/features/apiGateway/app.ts')
      const enforcedInGuard = /acquireCliLeaseBudget/.test(appSource)
      expect(
        enforcedInGuard ? [] : missingQuota,
        'per-lease quota/budget must be enforced uniformly across all inference routes'
      ).toEqual([])
      expect(fs.existsSync(CLI_LEASE_REGISTRY_PATH), 'CliLeaseRegistry TTL/quota policy missing').toBe(true)
    })
  })

  describe('A-05 real revocation, Vault lock abort and no resurrection', () => {
    it('[A-05] subscribes ApiGatewayService to credentialVault.onChange and clears leases/streams on stop', () => {
      const serviceSource = readSource('src/main/features/apiGateway/ApiGatewayService.ts')
      expect(serviceSource).toMatch(/credentialVault\.onChange/)
      expect(serviceSource).toMatch(/revokeAll|scopedCredentials\.clear/)
      expect(serviceSource).toMatch(/AbortController|abortInFlight/)
    })

    it('[A-05] baseline: credentialVault.onChange fires immediately when Vault locks', () => {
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

  describe('A-06 zero csb- or Vault secret leaks in logs, errors or durable state', () => {
    it('[A-06] never logs raw Authorization/x-api-key headers or csb- tokens in gateway auth/error handlers', () => {
      const files = [
        'src/main/features/apiGateway/app.ts',
        'src/main/features/apiGateway/errors.ts',
        'src/main/features/apiGateway/middleware/auth.ts'
      ]
      for (const file of files) {
        const source = readSource(file)
        expect(source).not.toMatch(/logger\.\w+\([^)]*(?:authorization|x-api-key|bearerToken|csb-)/i)
      }
      expect(fs.existsSync(CLI_LEASE_REGISTRY_PATH), 'CliLeaseRegistry redaction contract missing').toBe(true)
    })
  })

  describe('A-07 frozen canonical upstream origin (no silent redirect or cloud fallback)', () => {
    it('[A-07] requires CliLeaseRegistry to freeze providerId, uniqueModelId, endpointType and canonical origin', () => {
      const source = readSource('src/main/features/apiGateway/cliLeaseRegistry.ts')
      expect(source).toContain('canonicalOrigin')
      expect(source).toContain('endpointType')
      expect(source).toContain('uniqueModelId')
      expect(source).toContain('providerId')
    })
  })

  describe('A-08 / A-09 / A-10 hardened upstream broker transport (derived from localAiFetch)', () => {
    it('[A-08/A-09/A-10] requires a dedicated cliBrokerFetch using localAiFetch with maxRedirects:0 and header scrubbing (never customFetch)', () => {
      expect(
        fs.existsSync(CLI_BROKER_FETCH_PATH),
        'Q2 module missing: src/main/features/apiGateway/cliBrokerFetch.ts'
      ).toBe(true)
      const source = readSource('src/main/features/apiGateway/cliBrokerFetch.ts')
      expect(source).toContain('localAiFetch')
      expect(source).toMatch(/maxRedirects\s*:\s*0/)
      expect(source).not.toContain('customFetch')
      expect(source).toMatch(/authorization/i)
      expect(source).toMatch(/x-api-key/i)
      expect(source).toMatch(/x-goog-api-key/i)
      expect(source).toMatch(/proxy-authorization/i)
      expect(source).toMatch(/forwarded/i)
      expect(source).toMatch(/cookie/i)
      expect(source).toContain(CLI_BROKER_TOKEN_PREFIX)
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
