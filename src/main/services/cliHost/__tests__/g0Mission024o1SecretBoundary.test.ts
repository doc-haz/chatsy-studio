import fs from 'node:fs'
import path from 'node:path'

import {
  expectNoSecretMaterial,
  findSourceMatches,
  G0_GATEWAY_KEY,
  G0_REDACTED_PLACEHOLDER,
  G0_REPO_ROOT,
  G0_SENTINEL_SECRET,
  makeTempDir,
  productionSourceFiles,
  removeTempDir,
  RETIRED_CODE_CLI_ROUTES
} from '@test-helpers/cliCredentialBoundaryG0'
import { MockApplicationUtils } from '@test-mocks/main/application'
import { MockMainPreferenceServiceExport } from '@test-mocks/main/PreferenceService'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { modelService } from '@data/services/ModelService'
import { providerService } from '@data/services/ProviderService'
import { ipcHandlers } from '@main/ipc/handlers/ipcHandlers'
import { IpcRouter } from '@main/ipc/IpcRouter'
import { credentialVault } from '@main/services/credentials/credentialVault'
import { IpcError } from '@shared/ipc/errors/IpcError'
import { ipcRequestSchemas } from '@shared/ipc/schemas/ipcSchemas'

const ctx = { senderId: 'g0' }

const provider = {
  id: 'deepseek',
  name: 'DeepSeek',
  isEnabled: true,
  authType: 'api-key',
  endpointConfigs: { 'openai-responses': { baseUrl: 'https://api.deepseek.com/v1' } },
  defaultChatEndpoint: 'openai-responses',
  settings: {},
  apiKeys: [{ id: 'k1', isEnabled: true }]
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

describe('G0 024-O1 — no managed CLI credentials cross the boundary', () => {
  let tempDir: string
  let writtenPayloads: unknown[]
  let codeCliStub: {
    run: ReturnType<typeof vi.fn>
    readConfigFiles: ReturnType<typeof vi.fn>
    writeConfigFiles: ReturnType<typeof vi.fn>
    getAvailableTerminalsForPlatform: ReturnType<typeof vi.fn>
    openTerminal: ReturnType<typeof vi.fn>
  }
  let openClawStub: { syncConfig: ReturnType<typeof vi.fn>; writeConfigFiles: ReturnType<typeof vi.fn> }
  let deepSeekStub: {
    applyModel: ReturnType<typeof vi.fn>
    selectGatewayModel: ReturnType<typeof vi.fn>
    start: ReturnType<typeof vi.fn>
    stop: ReturnType<typeof vi.fn>
    writeConfigFiles: ReturnType<typeof vi.fn>
  }
  let apiGatewayStub: {
    createScopedCredential: ReturnType<typeof vi.fn>
    ensureInternalGateway: ReturnType<typeof vi.fn>
    ensureValidApiKey: ReturnType<typeof vi.fn>
    start: ReturnType<typeof vi.fn>
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    tempDir = makeTempDir()
    credentialVault.configureForTesting({
      vaultFile: path.join(tempDir, 'vault.json'),
      backupDir: path.join(tempDir, 'backups')
    })
    credentialVault.initialize('test master password 01')
    writtenPayloads = []

    codeCliStub = {
      run: vi.fn(async () => ({ success: false, message: 'probe: code_cli.run reached' })),
      readConfigFiles: vi.fn(async (targets: readonly string[]) =>
        targets.map((target) => ({ target, path: `/probe/${target}`, content: null }))
      ),
      writeConfigFiles: vi.fn(async (input: unknown) => {
        writtenPayloads.push(input)
      }),
      getAvailableTerminalsForPlatform: vi.fn(async () => []),
      openTerminal: vi.fn(async (input: unknown) => {
        writtenPayloads.push(input)
        return { success: true }
      })
    }
    openClawStub = {
      syncConfig: vi.fn(async () => ({ success: true })),
      writeConfigFiles: vi.fn(async (write: () => Promise<unknown>) => write())
    }
    deepSeekStub = {
      applyModel: vi.fn(async () => undefined),
      selectGatewayModel: vi.fn(async () => undefined),
      start: vi.fn(async () => ({ success: false, message: 'probe: deepseek_harness.start reached' })),
      stop: vi.fn(async () => undefined),
      writeConfigFiles: vi.fn(async (write: () => Promise<unknown>) => write())
    }
    apiGatewayStub = {
      createScopedCredential: vi.fn(async () => {
        throw new Error('gateway lease must not be created for a CLI')
      }),
      ensureInternalGateway: vi.fn(async () => {
        throw new Error('internal gateway listener must not start for a CLI')
      }),
      ensureValidApiKey: vi.fn(async () => G0_GATEWAY_KEY),
      start: vi.fn(async () => undefined)
    }
    MockApplicationUtils.setService('CodeCliService', codeCliStub)
    MockApplicationUtils.setService('OpenClawService', openClawStub)
    MockApplicationUtils.setService('DeepSeekHarnessService', deepSeekStub)
    MockApplicationUtils.setService('ApiGatewayService', apiGatewayStub)
    MockApplicationUtils.setService('LocalAgentOverlayService', {
      create: vi.fn(),
      retainUntilStop: vi.fn()
    })
    await MockMainPreferenceServiceExport.preferenceService.set('feature.api_gateway.enabled', true)
    await MockMainPreferenceServiceExport.preferenceService.set('feature.api_gateway.api_key', G0_GATEWAY_KEY)

    vi.spyOn(providerService, 'list').mockReturnValue([provider] as never)
    vi.spyOn(providerService, 'getByProviderId').mockReturnValue(provider as never)
    vi.spyOn(providerService, 'getApiKeys').mockReturnValue([
      { id: 'k1', key: G0_SENTINEL_SECRET, isEnabled: true }
    ] as never)
    vi.spyOn(modelService, 'getByKey').mockImplementation(() => {
      throw new Error('model metadata unavailable in synthetic fixture')
    })
  })

  afterEach(() => {
    credentialVault.configureForTesting(null)
    MockApplicationUtils.resetServices()
    vi.restoreAllMocks()
    removeTempDir(tempDir)
  })

  describe('B-03 sentinel containment across CODE CLI/localAgents surfaces', () => {
    it('[B-03] never writes the Vault sentinel through apply_model_config or raw write_config', async () => {
      const applied = await dispatch('code_cli.apply_model_config', {
        cliTool: 'openai-codex',
        modelId: 'deepseek::gpt-5',
        configBlob: {}
      })
      // Q13: broker architecture returns structured fail-closed `{ success: false }` instead of throwing IpcError.
      if (applied.resolved) {
        expect(applied.result).toMatchObject({ success: false })
        expectNoSecretMaterial(applied.result)
      } else {
        expect(applied.error).toBeInstanceOf(IpcError)
      }

      const rawWrite = await dispatch('code_cli.write_config', {
        cliTool: 'openai-codex',
        files: [
          {
            target: 'codex-auth',
            content: JSON.stringify({ OPENAI_API_KEY: G0_SENTINEL_SECRET })
          }
        ]
      })
      if (rawWrite.resolved) {
        expect(rawWrite.result).toMatchObject({ success: false })
        expectNoSecretMaterial(rawWrite.result)
      } else {
        expect(rawWrite.error).toBeInstanceOf(IpcError)
      }

      expect(writtenPayloads).toEqual([])
      expectNoSecretMaterial(writtenPayloads)
      expect(codeCliStub.writeConfigFiles).not.toHaveBeenCalled()
    })

    it('[B-03] never returns the sentinel or an opaque CLI reference over read_config', async () => {
      const codexConfig =
        'model_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://api.deepseek.com/v1"\n'
      codeCliStub.readConfigFiles.mockImplementation(async (targets: readonly string[]) =>
        targets.map((target) => ({
          target,
          path: `/probe/${target}`,
          content:
            target === 'codex-auth'
              ? JSON.stringify({ OPENAI_API_KEY: G0_SENTINEL_SECRET })
              : target === 'codex-config'
                ? codexConfig
                : null
        }))
      )
      const read = await dispatch('code_cli.read_config', { targets: ['codex-auth', 'codex-config'] })
      // Q13: read_config stays active with structured fail-closed redaction; sentinel MUST NEVER appear in output.
      expectNoSecretMaterial(read)
      if (read.resolved) {
        expect(JSON.stringify(read.result)).not.toContain(G0_SENTINEL_SECRET)
        expect(JSON.stringify(read.result)).toContain('[REDACTED]')
      } else {
        expect(read.error).toBeInstanceOf(IpcError)
      }
    })

    it('[B-03] leaves legacy direct CLI sync APIs fail-closed and never reads provider API keys or issues legacy credentials', async () => {
      // Q15 regularization (classified C by DIESEL in 024-Q14):
      // Under the owner-approved CHATSY Credential Broker architecture (Q0), direct raw-key
      // sync routes fail closed with structured `{ success: false }` instead of throwing IpcError.
      // All secret containment assertions are strictly preserved.
      const directAttempts: Array<[string, unknown]> = [
        ['openclaw.sync_config', { uniqueModelId: 'deepseek::gpt-5' }],
        ['deepseek_harness.apply_model', { mode: 'direct', uniqueModelId: 'deepseek::gpt-5' }]
      ]
      for (const [route, payload] of directAttempts) {
        const outcome = await dispatch(route, payload)
        if (outcome.resolved) {
          expect(outcome.result, `${route} direct mode must fail closed`).toMatchObject({ success: false })
          expectNoSecretMaterial(outcome.result)
        } else {
          expect(outcome.error).toBeInstanceOf(IpcError)
          expectNoSecretMaterial(outcome.error)
        }
      }
      expect(openClawStub.syncConfig).not.toHaveBeenCalled()
      expect(deepSeekStub.applyModel).not.toHaveBeenCalled()
      expect(deepSeekStub.selectGatewayModel).not.toHaveBeenCalled()
      expect(deepSeekStub.start).not.toHaveBeenCalled()
      expect(providerService.getApiKeys).not.toHaveBeenCalled()
      expect(apiGatewayStub.createScopedCredential).not.toHaveBeenCalled()
      expect(apiGatewayStub.ensureInternalGateway).not.toHaveBeenCalled()
      expect(apiGatewayStub.start).not.toHaveBeenCalled()
      expectNoSecretMaterial(writtenPayloads)
    })
  })

  describe('B-04 gateway secrets never reach CLI flows', () => {
    it('[B-04] rejects gateway-backed CLI runs, syncs and launches before touching services', async () => {
      const attempts: Array<[string, unknown]> = [
        [
          'code_cli.run',
          {
            cliTool: 'claude-code',
            directory: tempDir,
            mode: 'normal',
            providerId: 'cherry:api-gateway',
            model: 'deepseek:gpt-5',
            gateway: true
          }
        ],
        ['openclaw.sync_config', { uniqueModelId: 'deepseek::gpt-5', viaGateway: true }],
        [
          'deepseek_harness.start',
          { mode: 'gateway', uniqueModelId: 'deepseek::gpt-5', permissionMode: 'workspace-write' }
        ],
        ['deepseek_harness.apply_model', { mode: 'gateway', uniqueModelId: 'deepseek::gpt-5' }],
        ['deepseek_harness.select_gateway_model', { uniqueModelId: 'deepseek::gpt-5' }]
      ]
      for (const [route, payload] of attempts) {
        const outcome = await dispatch(route, payload)
        expect(outcome.resolved, `${route} accepted a gateway-backed CLI input`).toBe(false)
        if (!outcome.resolved) {
          expect(outcome.error).toBeInstanceOf(IpcError)
          expectNoSecretMaterial(outcome.error)
        }
      }
      expect(codeCliStub.run).not.toHaveBeenCalled()
      expect(openClawStub.syncConfig).not.toHaveBeenCalled()
      expect(deepSeekStub.start).not.toHaveBeenCalled()
      expect(deepSeekStub.applyModel).not.toHaveBeenCalled()
      expect(deepSeekStub.selectGatewayModel).not.toHaveBeenCalled()
      expect(apiGatewayStub.createScopedCredential).not.toHaveBeenCalled()
      expect(apiGatewayStub.ensureInternalGateway).not.toHaveBeenCalled()
      expect(apiGatewayStub.start).not.toHaveBeenCalled()
      expect(writtenPayloads).toEqual([])
    })

    it('[B-04] removes createScopedCredential from external CLI launch and service paths', () => {
      const cliFlowFiles = [
        path.join(G0_REPO_ROOT, 'src', 'main', 'ai', 'runtime', 'cli', 'launchBinding.ts'),
        path.join(G0_REPO_ROOT, 'src', 'main', 'ai', 'runtime', 'acp', 'acpLaunch.ts'),
        path.join(G0_REPO_ROOT, 'src', 'main', 'services', 'OpenClawService.ts'),
        path.join(G0_REPO_ROOT, 'src', 'main', 'services', 'deepSeekHarness', 'DeepSeekHarnessService.ts')
      ].filter((file) => fs.existsSync(file))
      const matches = findSourceMatches(cliFlowFiles, /createScopedCredential/)
      expect(matches, 'external CLI flows must not request scoped gateway leases').toEqual([])
    })
  })

  describe('B-11 direct key sync and gateway launch routes', () => {
    it('[B-11] removes direct provider key sync routes and gateway model selection from IPC', () => {
      const retiredRoutes = [
        'openclaw.sync_config',
        'deepseek_harness.apply_model',
        'deepseek_harness.select_gateway_model',
        ...RETIRED_CODE_CLI_ROUTES
      ]
      const liveRoutes = retiredRoutes.filter((route) => Object.hasOwn(ipcRequestSchemas, route))
      const liveHandlers = retiredRoutes.filter((route) => Object.hasOwn(ipcHandlers, route))
      expect({ liveRoutes, liveHandlers }).toEqual({ liveRoutes: [], liveHandlers: [] })

      const selectModelRoute = (
        ipcRequestSchemas as Record<string, { input: { safeParse: (value: unknown) => { success: boolean } } }>
      )['ai.local_agents.select_model']
      if (selectModelRoute) {
        const gatewaySelection = {
          agentId: 'local-1',
          sourceModelId: 'deepseek::gpt-5',
          sourceModelViaGateway: true
        }
        expect(selectModelRoute.input.safeParse(gatewaySelection).success).toBe(false)
      }

      const harnessStartRoute = (
        ipcRequestSchemas as Record<string, { input: { safeParse: (value: unknown) => { success: boolean } } }>
      )['deepseek_harness.start']
      if (harnessStartRoute) {
        expect(
          harnessStartRoute.input.safeParse({
            mode: 'gateway',
            uniqueModelId: 'deepseek::gpt-5',
            permissionMode: 'workspace-write'
          }).success
        ).toBe(false)
      }
    })

    it('[B-11] leaves bindLaunchModel, DSH projection and OpenClaw sync unreachable from IPC handlers', () => {
      const handlerFiles = productionSourceFiles(path.join(G0_REPO_ROOT, 'src', 'main', 'ipc', 'handlers'))
      const matches = findSourceMatches(
        handlerFiles,
        /bindLaunchModel|prepareGatewayLaunch|resolveProjection|resolveSyncConfig|resolveSyncApiKey|createScopedCredential/
      )
      expect(matches).toEqual([])

      const serviceFiles = productionSourceFiles(path.join(G0_REPO_ROOT, 'src', 'main'))
      const directServiceMatches = findSourceMatches(
        serviceFiles,
        /\b(?:bindLaunchModel|renderDrafts|bindOverlayHome|prepareGatewayLaunch|resolveProjection|resolveSyncConfig|resolveSyncApiKey)\b/
      )
      expect(directServiceMatches).toEqual([])
    })
  })

  describe('B-18 dead-code and dependency tree scan', () => {
    it('[B-18] removes retired hydration modules, exports and live production imports', () => {
      const retiredFiles = [
        'src/main/services/cliHost/configSecrets.ts',
        'src/main/services/cliHost/effectiveDestinations.ts',
        'src/main/services/cliHost/cliConfigParser.ts',
        'src/main/services/cliHost/originPolicy.ts',
        'src/main/services/cliHost/managedConfig.ts'
      ]
      const stillPresent = retiredFiles.filter((file) => fs.existsSync(path.join(G0_REPO_ROOT, file)))
      expect(stillPresent).toEqual([])

      const indexSource = fs.readFileSync(
        path.join(G0_REPO_ROOT, 'src', 'main', 'services', 'cliHost', 'index.ts'),
        'utf8'
      )
      expect(indexSource).not.toMatch(
        /hydrateCliConfigWriteFiles|redactCliConfigReadFiles|applyManagedModelConfig|isCliConfigSecretTarget/
      )

      const sourceFiles = productionSourceFiles(path.join(G0_REPO_ROOT, 'src'))
      const retiredModuleReferences = findSourceMatches(
        sourceFiles.filter((file) => !file.endsWith(path.join('src', 'main', 'services', 'cliHost', 'index.ts'))),
        /\b(?:configSecrets|effectiveDestinations|cliConfigParser|originPolicy|managedConfig)\b/
      )
      expect(retiredModuleReferences).toEqual([])
    })

    it('[B-18] removes CLI gateway constants and legacy hydration test coverage', () => {
      const sourceFiles = productionSourceFiles(path.join(G0_REPO_ROOT, 'src'))
      const legacySymbols = findSourceMatches(
        sourceFiles,
        /\b(?:CLI_API_GATEWAY_PROVIDER_ID|CLI_API_GATEWAY_PROVIDER_NAME|GATEWAY_CAPABLE_CLI_TOOLS|DEEPSEEK_HARNESS_GATEWAY_ROUTE|createCliGatewayProvider)\b/
      )
      expect(legacySymbols).toEqual([])

      const oldHydrationTests = [
        'src/main/services/cliHost/__tests__/configSecrets.test.ts',
        'src/main/services/cliHost/__tests__/configSecrets.adversarial.test.ts',
        'src/main/services/cliHost/__tests__/configSecrets.legitimate.test.ts'
      ].filter((file) => fs.existsSync(path.join(G0_REPO_ROOT, file)))
      expect(oldHydrationTests).toEqual([])

      const unusedPlaceholder = findSourceMatches(sourceFiles, /CLI_CONFIG_REDACTED_API_KEY/)
      expect(unusedPlaceholder).toEqual([])
      expect(G0_REDACTED_PLACEHOLDER).toBe('__CHATSY_MANAGED_PROVIDER_KEY__')
      expect(G0_GATEWAY_KEY).toContain('cs-sk-')
    })
  })
})
