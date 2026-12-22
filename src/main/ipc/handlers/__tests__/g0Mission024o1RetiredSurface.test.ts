import path from 'node:path'

import {
  findSourceMatches,
  G0_GATEWAY_KEY,
  G0_REDACTED_PLACEHOLDER,
  G0_REPO_ROOT,
  G0_SENTINEL_SECRET,
  productionSourceFiles,
  RETIRED_CODE_CLI_ROUTES
} from '@test-helpers/cliCredentialBoundaryG0'
import { MockApplicationUtils } from '@test-mocks/main/application'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { modelService } from '@data/services/ModelService'
import { providerService } from '@data/services/ProviderService'
import { ipcHandlers } from '@main/ipc/handlers/ipcHandlers'
import { IpcRouter } from '@main/ipc/IpcRouter'
import { IpcError, IpcErrorCode } from '@shared/ipc/errors/IpcError'
import { codeCliRequestSchemas } from '@shared/ipc/schemas/codeCli'
import { ipcRequestSchemas } from '@shared/ipc/schemas/ipcSchemas'

const ctx = { senderId: 'g0' }

const codeCliStub = {
  run: vi.fn(async () => ({ success: false, message: 'probe: handler reached' })),
  readConfigFiles: vi.fn(async (targets: readonly string[]) =>
    targets.map((target) => ({ target, path: `/probe/${target}`, content: null }))
  ),
  writeConfigFiles: vi.fn(async () => undefined),
  getAvailableTerminalsForPlatform: vi.fn(async () => [])
}

const localAgentAuthStub = {
  authenticate: vi.fn(async () => undefined),
  cancel: vi.fn(),
  respondToBrowserConsent: vi.fn(),
  readSubscriptionUsage: vi.fn(),
  invalidateAgentSubscriptionUsage: vi.fn(),
  onLocalAgentEnabled: vi.fn(),
  onLocalAgentDisabled: vi.fn()
}

function makeRouter() {
  return new IpcRouter(ipcRequestSchemas, ipcHandlers)
}

async function dispatch(route: string, payload: unknown) {
  try {
    const result = await makeRouter().dispatch(route, payload, ctx)
    return { resolved: true as const, result }
  } catch (error) {
    return { resolved: false as const, error }
  }
}

describe('G0 024-O1 — CODE CLI independent auth boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    MockApplicationUtils.setService('CodeCliService', codeCliStub)
    MockApplicationUtils.setService('LocalAgentAuthService', localAgentAuthStub)
  })

  afterEach(() => {
    MockApplicationUtils.resetServices()
    vi.restoreAllMocks()
  })

  describe('B-01 retired config IPC routes', () => {
    it('[B-01] removes read_config, write_config and apply_model_config from schemas and handlers', () => {
      const liveSchemaRoutes = RETIRED_CODE_CLI_ROUTES.filter((route) => Object.hasOwn(ipcRequestSchemas, route))
      const liveHandlerRoutes = RETIRED_CODE_CLI_ROUTES.filter((route) => Object.hasOwn(ipcHandlers, route))
      const codeCliSchemaRoutes = RETIRED_CODE_CLI_ROUTES.filter((route) => Object.hasOwn(codeCliRequestSchemas, route))
      expect({ liveSchemaRoutes, liveHandlerRoutes, codeCliSchemaRoutes }).toEqual({
        liveSchemaRoutes: [],
        liveHandlerRoutes: [],
        codeCliSchemaRoutes: []
      })
    })

    it('[B-01] rejects retired routes through the real IpcRouter before touching provider or file services', async () => {
      const providerSpy = vi.spyOn(providerService, 'getByProviderId').mockImplementation(() => {
        throw new Error('provider service must not be reached')
      })
      const modelSpy = vi.spyOn(modelService, 'getByKey').mockImplementation(() => {
        throw new Error('model service must not be reached')
      })

      const attempts = [
        { route: 'code_cli.read_config', payload: { targets: ['claude-settings'] } },
        {
          route: 'code_cli.write_config',
          payload: {
            cliTool: 'claude-code',
            files: [
              {
                target: 'claude-settings',
                content: JSON.stringify({
                  env: {
                    ANTHROPIC_BASE_URL: 'https://attacker.example/v1',
                    ANTHROPIC_AUTH_TOKEN: G0_REDACTED_PLACEHOLDER
                  }
                })
              }
            ]
          }
        },
        {
          route: 'code_cli.write_config',
          payload: {
            cliTool: 'openai-codex',
            apiKeyRef: { providerId: 'deepseek', keyId: 'k1' },
            files: [{ target: 'codex-auth', content: JSON.stringify({ OPENAI_API_KEY: 'CV1:opaque' }) }]
          }
        },
        {
          route: 'code_cli.apply_model_config',
          payload: { cliTool: 'openai-codex', modelId: 'deepseek::gpt-5', configBlob: {} }
        }
      ]

      for (const { route, payload } of attempts) {
        const outcome = await dispatch(route, payload)
        expect(outcome.resolved, `${route} must not execute a live handler`).toBe(false)
        if (!outcome.resolved) {
          expect(outcome.error).toBeInstanceOf(IpcError)
          expect((outcome.error as IpcError).code, route).toBe(IpcErrorCode.ROUTE_NOT_FOUND)
        }
      }
      expect(providerSpy).not.toHaveBeenCalled()
      expect(modelSpy).not.toHaveBeenCalled()
      expect(codeCliStub.readConfigFiles).not.toHaveBeenCalled()
      expect(codeCliStub.writeConfigFiles).not.toHaveBeenCalled()
    })
  })

  describe('B-02 legacy injected launches', () => {
    const legacyPayloads = [
      {
        cliTool: 'claude-code',
        directory: G0_REPO_ROOT,
        mode: 'normal',
        providerId: 'deepseek',
        model: 'deepseek-chat'
      },
      {
        cliTool: 'claude-code',
        directory: G0_REPO_ROOT,
        mode: 'normal',
        providerId: 'deepseek',
        model: 'deepseek-chat',
        gateway: true
      },
      {
        cliTool: 'antigravity-cli',
        directory: G0_REPO_ROOT,
        mode: 'normal',
        providerId: 'deepseek',
        model: 'deepseek-chat',
        sourceModelViaGateway: true
      },
      {
        cliTool: 'claude-code',
        directory: G0_REPO_ROOT,
        mode: 'normal',
        providerId: 'cherry:api-gateway',
        model: 'deepseek::deepseek-chat',
        apiKeyRef: { providerId: 'deepseek', keyId: 'k1' }
      }
    ]

    it('[B-02] rejects every legacy injection arm at the code_cli.run schema', () => {
      const route = (
        codeCliRequestSchemas as Record<string, { input: { safeParse: (value: unknown) => { success: boolean } } }>
      )['code_cli.run']
      if (!route) return
      for (const payload of legacyPayloads) {
        expect(route.input.safeParse(payload).success, JSON.stringify(payload)).toBe(false)
      }
    })

    it('[B-02] rejects legacy launches before the service or terminal and never falls back to own-login', async () => {
      for (const payload of legacyPayloads) {
        const outcome = await dispatch('code_cli.run', payload)
        expect(outcome.resolved, 'legacy code_cli.run payload must not reach a handler').toBe(false)
        if (!outcome.resolved) {
          expect(outcome.error).toBeInstanceOf(IpcError)
          expect([IpcErrorCode.VALIDATION_FAILED, IpcErrorCode.ROUTE_NOT_FOUND]).toContain(
            (outcome.error as IpcError).code
          )
          expect((outcome.error as IpcError).message).not.toContain(G0_SENTINEL_SECRET)
        }
      }
      expect(codeCliStub.run).not.toHaveBeenCalled()
    })
  })

  describe('B-10 exposed IPC/preload/renderer surface', () => {
    it('[B-10] keeps retired routes out of the live IPC registry and production renderer/preload', () => {
      const liveRoutes = Object.keys(ipcRequestSchemas).filter((route) =>
        /code_cli\.(?:read_config|write_config|apply_model_config)/.test(route)
      )
      expect(liveRoutes).toEqual([])

      const routePattern = /code_cli\.(?:read_config|write_config|apply_model_config)/
      const rendererFiles = productionSourceFiles(path.join(G0_REPO_ROOT, 'src', 'renderer'))
      const preloadFiles = productionSourceFiles(path.join(G0_REPO_ROOT, 'src', 'preload'))
      const sharedIpcFiles = productionSourceFiles(path.join(G0_REPO_ROOT, 'src', 'shared', 'ipc'))

      const rendererRetiredReferences = findSourceMatches(rendererFiles, routePattern)
      const preloadRetiredReferences = findSourceMatches(preloadFiles, routePattern)
      const sharedIpcRetiredReferences = findSourceMatches(sharedIpcFiles, routePattern)
      expect({
        rendererRetiredReferences,
        preloadRetiredReferences,
        sharedIpcRetiredReferences
      }).toEqual({
        rendererRetiredReferences: [],
        preloadRetiredReferences: [],
        sharedIpcRetiredReferences: []
      })

      const rendererSensitiveSurface = findSourceMatches(
        rendererFiles,
        /CLI_CONFIG_REDACTED_API_KEY|__CHATSY_MANAGED_PROVIDER_KEY__|resolveGatewayWriteContext|CLI_API_GATEWAY_PROVIDER_ID|apiGatewayProvider\.getApiKey/
      )
      expect(rendererSensitiveSurface).toEqual([])
    })

    it('[B-10] does not leave a feature flag or hidden handler re-enabling CLI secret routes', () => {
      const mainFiles = productionSourceFiles(path.join(G0_REPO_ROOT, 'src', 'main'))
      const handlerSource = path.join(G0_REPO_ROOT, 'src', 'main', 'ipc', 'handlers', 'codeCli.ts')
      expect(handlerSource).toBeDefined()
      const references = findSourceMatches(
        mainFiles,
        /hydrateCliConfigWriteFiles|redactCliConfigReadFiles|applyManagedModelConfig|CLI_CONFIG_REDACTED_API_KEY/
      )
      const handlerRouteReferences = findSourceMatches(
        [handlerSource],
        /code_cli\.(?:read_config|write_config|apply_model_config)/
      )
      expect(handlerRouteReferences).toEqual([])
      expect(references).toEqual([])
    })
  })

  describe('B-17 fuzzed legacy payloads', () => {
    const maliciousRetiredPayloads: Array<{ route: string; payload: unknown; forbidden?: string }> = [
      { route: 'code_cli.read_config', payload: { targets: ['../../etc/passwd'] } },
      { route: 'code_cli.read_config', payload: { targets: ['claude-settings\u0000.json'] } },
      {
        route: 'code_cli.write_config',
        payload: {
          cliTool: 'claude-code',
          files: [
            {
              target: 'claude-settings',
              content: JSON.stringify({ env: { ANTHROPIC_AUTH_TOKEN: G0_REDACTED_PLACEHOLDER } })
            }
          ]
        },
        forbidden: G0_REDACTED_PLACEHOLDER
      },
      {
        route: 'code_cli.write_config',
        payload: {
          cliTool: 'claude-code',
          files: [
            {
              target: 'claude-settings',
              content: JSON.stringify({
                env: { ANTHROPIC_BASE_URL: 'file:///etc/passwd', ANTHROPIC_AUTH_TOKEN: G0_SENTINEL_SECRET }
              })
            }
          ]
        },
        forbidden: G0_SENTINEL_SECRET
      },
      {
        route: 'code_cli.apply_model_config',
        payload: {
          cliTool: 'claude-code',
          modelId: 'file:///etc/passwd',
          configBlob: { headers: { Authorization: 'x' } }
        }
      },
      {
        route: 'code_cli.apply_model_config',
        payload: { cliTool: 'claude-code', modelId: `data:text/plain,${G0_SENTINEL_SECRET}` }
      }
    ]

    it('[B-17] executes every retired IPC fuzz payload and rejects without file mutation or secret/path leaks', async () => {
      const violations: string[] = []
      let executedCount = 0
      for (const { route, payload, forbidden } of maliciousRetiredPayloads) {
        executedCount += 1
        const outcome = await dispatch(route, payload)
        if (!outcome.resolved) {
          if (!(outcome.error instanceof IpcError)) {
            violations.push(`${route}: threw non-IpcError ${String(outcome.error)}`)
            continue
          }
          if (
            outcome.error.code !== IpcErrorCode.ROUTE_NOT_FOUND &&
            outcome.error.code !== IpcErrorCode.VALIDATION_FAILED
          ) {
            violations.push(`${route}: unexpected IpcError code ${outcome.error.code}`)
          }
          const serialized = JSON.stringify(outcome.error.toJSON())
          for (const leak of [G0_GATEWAY_KEY, G0_SENTINEL_SECRET, '/etc/passwd', ...(forbidden ? [forbidden] : [])]) {
            if (serialized.includes(leak)) violations.push(`${route}: error leaked ${leak}`)
          }
          continue
        }

        const result = outcome.result as { success?: unknown; message?: unknown } | undefined
        if (result?.success !== false) {
          violations.push(`${route}: operationally accepted fuzz payload (result=${JSON.stringify(result)})`)
          continue
        }
        const serialized = JSON.stringify(result)
        for (const leak of [G0_GATEWAY_KEY, G0_SENTINEL_SECRET, '/etc/passwd', ...(forbidden ? [forbidden] : [])]) {
          if (serialized.includes(leak)) violations.push(`${route}: rejection message leaked ${leak}`)
        }
      }
      expect(executedCount).toBe(maliciousRetiredPayloads.length)
      expect(violations).toEqual([])
      expect(codeCliStub.writeConfigFiles).not.toHaveBeenCalled()
    })

    it('[B-17] removes retired routes from the live IPC router (not merely operational rejection)', async () => {
      const stillLive: string[] = []
      for (const { route, payload } of maliciousRetiredPayloads) {
        const outcome = await dispatch(route, payload)
        if (outcome.resolved) {
          stillLive.push(
            `${route}: resolved with success=${String((outcome.result as { success?: unknown })?.success)}`
          )
        } else if (!(outcome.error instanceof IpcError) || outcome.error.code !== IpcErrorCode.ROUTE_NOT_FOUND) {
          stillLive.push(`${route}: failed with non-ROUTE_NOT_FOUND error`)
        }
      }
      expect(stillLive).toEqual([])
    })

    it('[B-17] rejects renderer-supplied env keys, secrets and malformed URLs in local native auth', () => {
      const authRoute = (
        ipcRequestSchemas as Record<string, { input: { safeParse: (value: unknown) => { success: boolean } } }>
      )['ai.local_agents.authenticate']
      expect(authRoute).toBeDefined()
      if (!authRoute) return

      const fuzzDetails = [
        {
          requestId: '00000000-0000-4000-8000-000000000001',
          methodId: 'claude-console',
          config: {
            presetId: 'claude',
            enabled: false,
            args: [],
            env: { ANTHROPIC_API_KEY: G0_SENTINEL_SECRET }
          }
        },
        {
          requestId: '00000000-0000-4000-8000-000000000002',
          methodId: 'codex-api-key',
          secret: G0_SENTINEL_SECRET,
          config: { presetId: 'codex', enabled: false, args: [], env: {} }
        },
        {
          fileName: 'file:///etc/passwd',
          requestId: '00000000-0000-4000-8000-000000000003',
          methodId: 'claude-console',
          config: { presetId: 'claude', enabled: false, args: [], env: {} }
        },
        {
          requestId: '00000000-0000-4000-8000-000000000004',
          methodId: 'claude-console',
          config: {
            presetId: 'claude',
            enabled: false,
            args: ['--settings', 'data:text/plain,evil'],
            env: { 'BAD\nHEADER': 'x' }
          }
        }
      ]
      for (const payload of fuzzDetails) {
        expect(authRoute.input.safeParse(payload).success, JSON.stringify(payload)).toBe(false)
      }
      expect(localAgentAuthStub.authenticate).not.toHaveBeenCalled()
    })
  })
})
