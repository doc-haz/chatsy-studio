import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { setupTestDatabase } from '@test-helpers/db'
import { MockApplicationUtils } from '@test-mocks/main/application'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { application } from '@application'
import { userModelTable } from '@data/db/schemas/userModel'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { resolveClaudeLaunch } from '@main/ai/runtime/claudeCode/localClaudeLaunch'
import { t } from '@main/i18n'
import { CodeCliService } from '@main/services/cliHost/CodeCliService'
import { openLocalAgentTerminal } from '@main/services/localRuntime/localAgentCli'
import { LocalAgentOverlayService } from '@main/services/localRuntime/LocalAgentOverlayService'
import type { LocalAgentConfiguration } from '@shared/ai/localAgent'
import { ENDPOINT_TYPE, MODEL_CAPABILITY } from '@shared/data/types/model'
import { createUniqueModelId } from '@shared/data/types/model'

import { bindLaunchModel } from '../launchBinding'
vi.mock('@main/utils/shellEnv', () => ({ getRawShellEnv: vi.fn(async () => ({})) }))

const ADDRESS = 'port:wire-model'
// Q13: updated from legacy `createScopedCredential` mock to Q0-approved `issueCliLease` `csb-` contract.
const leaseHandle = {
  leaseId: 'lease-test-1',
  baseUrl: 'http://127.0.0.1:4100',
  apiKey: 'csb-test-ephemeral-token-0123456789abcdef',
  dispose: vi.fn(),
  revoke: vi.fn(),
  attachChildProcess: vi.fn()
}
const issueCliLease = vi.fn(async (): Promise<typeof leaseHandle> => leaseHandle)
const openTerminal = vi.fn(async (): Promise<{ success: boolean }> => ({ success: true }))
const installed = (name: string) => ({ [name]: { name, availability: { source: 'system', path: `/usr/bin/${name}` } } })

describe('launch model binding', () => {
  const dbh = setupTestDatabase()
  let root: string
  const overlays = () => path.join(root, 'overlays')
  const cli = new CodeCliService()
  const overlayService = new LocalAgentOverlayService()

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'launch-binding-'))
    const getPath = vi.mocked(application.getPath).getMockImplementation()!
    vi.spyOn(application, 'getPath').mockImplementation((key, file) =>
      key === 'feature.agents.launch_overlays' ? path.join(overlays(), file ?? '') : getPath(key, file)
    )
    MockApplicationUtils.setService('CodeCliService', {
      readConfigFiles: cli.readConfigFiles.bind(cli),
      openTerminal
    })
    MockApplicationUtils.setService('BinaryManager', {
      getToolSnapshots: async () => ({ ...installed('claude'), ...installed('codex') })
    })
    MockApplicationUtils.setService('ApiGatewayService', { issueCliLease })
    MockApplicationUtils.setService('LocalAgentOverlayService', overlayService)
    leaseHandle.dispose.mockClear()
    leaseHandle.revoke.mockClear()
    leaseHandle.attachChildProcess.mockClear()
    issueCliLease.mockReset()
    issueCliLease.mockResolvedValue(leaseHandle)
    openTerminal.mockReset()
    openTerminal.mockResolvedValue({ success: true })
    dbh.db
      .insert(userProviderTable)
      .values({
        providerId: 'port',
        name: 'Port provider',
        orderKey: 'a0',
        isEnabled: true,
        endpointConfigs: { [ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS]: { baseUrl: 'https://upstream.test/v1' } },
        defaultChatEndpoint: ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
        apiKeys: [{ id: 'key', key: 'upstream-secret', isEnabled: true }]
      })
      .run()
    dbh.db
      .insert(userModelTable)
      .values({
        id: 'port::wire-model',
        providerId: 'port',
        modelId: 'wire-model',
        name: 'Wire model',
        capabilities: [MODEL_CAPABILITY.FUNCTION_CALL],
        supportsStreaming: true,
        isEnabled: true,
        orderKey: 'a0',
        contextWindow: 32000
      })
      .run()
  })

  afterEach(async () => {
    MockApplicationUtils.resetServices()
    vi.restoreAllMocks()
    await rm(root, { recursive: true, force: true })
  })

  const config = (presetId: string, extra: Partial<LocalAgentConfiguration> = {}): LocalAgentConfiguration => ({
    presetId,
    enabled: true,
    args: [],
    env: {},
    sourceModelId: createUniqueModelId('port', 'wire-model'),
    sourceModelViaGateway: true,
    ...extra
  })

  it('rejects uncertified Pi ACP launches fail-closed without issuing a lease or mutating user files', async () => {
    const real = path.join(root, 'pi')
    await mkdir(path.join(real, 'sessions'), { recursive: true })
    const settings = '{"theme":"dark","defaultProvider":"anthropic","defaultModel":"user"}'
    await writeFile(path.join(real, 'settings.json'), settings)
    const env = { PI_CODING_AGENT_DIR: real }

    await expect(bindLaunchModel(config('pi-acp'), env, { sessionId: 'session', terminal: false })).rejects.toThrow(
      /not certified/i
    )
    expect(issueCliLease).not.toHaveBeenCalled()
    expect(await readFile(path.join(real, 'settings.json'), 'utf8')).toBe(settings)
    expect(await readdir(real)).toEqual(['sessions', 'settings.json'])
  })

  it('rejects concurrent uncertified Pi ACP launches fail-closed without issuing credentials', async () => {
    const real = path.join(root, 'pi')
    await mkdir(path.join(real, 'sessions'), { recursive: true })
    const env = { PI_CODING_AGENT_DIR: real }

    const results = await Promise.allSettled([
      bindLaunchModel(config('pi-acp'), env, { sessionId: 'a', terminal: false }),
      bindLaunchModel(config('pi-acp'), env, { sessionId: 'b', terminal: false })
    ])
    expect(results.every((entry) => entry.status === 'rejected')).toBe(true)
    expect(issueCliLease).not.toHaveBeenCalled()
    expect(await readdir(path.join(real, 'sessions'))).toEqual([])
  })

  it('routes a scheduled Claude task to the bound model, not the provider in the user settings', async () => {
    const home = path.join(root, 'claude')
    await mkdir(home, { recursive: true })
    await writeFile(
      path.join(home, 'settings.json'),
      JSON.stringify({
        env: {
          ANTHROPIC_BASE_URL: 'https://user.test',
          ANTHROPIC_AUTH_TOKEN: 'user-token',
          ANTHROPIC_CUSTOM_HEADERS: 'X-Org: user-secret',
          CLAUDE_CODE_USE_BEDROCK: '1'
        }
      })
    )
    const launch = await resolveClaudeLaunch(
      config('claude', { env: { CLAUDE_CONFIG_DIR: home } }),
      root,
      new AbortController().signal,
      'scheduled-chat',
      'task-session'
    )
    expect(JSON.stringify(launch.env)).not.toMatch(/user\.test|user-token|user-secret/)
    expect(launch.modelBinding?.settingsEnv).toMatchObject({
      ANTHROPIC_BASE_URL: leaseHandle.baseUrl,
      ANTHROPIC_CUSTOM_HEADERS: '',
      CLAUDE_CODE_USE_BEDROCK: '',
      ANTHROPIC_MODEL: ADDRESS
    })
    expect(issueCliLease).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 'task-session',
        allowedPaths: ['/v1/messages', '/v1/messages/count_tokens']
      })
    )
    await launch.modelBinding?.dispose()
  })

  it('opens a Cherry-bound Codex terminal and keeps its lease until Cherry stops', async () => {
    await openLocalAgentTerminal(config('codex'))
    const [{ args, env }] = openTerminal.mock.calls[0] as unknown as [{ args: string[]; env: Record<string, string> }]
    expect(args).toContain(`model='${ADDRESS}'`)
    expect(env.CHERRY_STUDIO_API_KEY).toBe(leaseHandle.apiKey)
    expect(leaseHandle.revoke).not.toHaveBeenCalled()

    await (overlayService as unknown as { onStop(): Promise<void> }).onStop()
    expect(leaseHandle.revoke).toHaveBeenCalled()
  })

  it.each([
    ['fails', async () => ({ success: false })],
    [
      'throws',
      async () => {
        throw new Error('no terminal')
      }
    ]
  ] as const)('releases the terminal lease when opening the terminal %s', async (_, open) => {
    openTerminal.mockImplementationOnce(open)
    await openLocalAgentTerminal(config('codex')).catch(() => undefined)
    expect(leaseHandle.revoke).toHaveBeenCalled()
  })

  it('signs in through the terminal without binding a Cherry model', async () => {
    await openLocalAgentTerminal({ ...config('codex'), login: { kind: 'default' } })
    expect(issueCliLease).not.toHaveBeenCalled()
  })

  it('rejects uncertified Cline launches fail-closed without issuing a lease or writing files', async () => {
    const data = path.join(root, 'cline-data')
    await expect(bindLaunchModel(config('cline'), { CLINE_DATA_DIR: data }, { terminal: false })).rejects.toThrow(
      /not certified/i
    )
    expect(issueCliLease).not.toHaveBeenCalled()
    await expect(readdir(data)).rejects.toThrow()
  })

  it('passes Codex its provider as quoted overrides and the csb- lease key through the environment only', async () => {
    const binding = (await bindLaunchModel(config('codex'), {}, { terminal: false }))!
    const overrides = binding.args.filter((_, index) => binding.args[index - 1] === '-c')
    expect(overrides).toContain(`model='${ADDRESS}'`)
    expect(overrides).toContain(`model_providers.cherry-studio.base_url='${leaseHandle.baseUrl}/v1'`)
    expect(overrides).toContain("model_providers.cherry-studio.env_key='CHERRY_STUDIO_API_KEY'")
    expect(binding.args.join(' ')).not.toContain(leaseHandle.apiKey)
    expect(binding.env).toEqual({ CHERRY_STUDIO_API_KEY: leaseHandle.apiKey })
    expect(binding.contextWindow).toBe(32000)
  })

  it('rejects uncertified OpenCode launches fail-closed without issuing a lease', async () => {
    await expect(
      bindLaunchModel(
        config('opencode'),
        { OPENCODE_CONFIG_CONTENT: '{"theme":"user","provider":{"mine":{"name":"Mine"}}}' },
        { terminal: false }
      )
    ).rejects.toThrow(/not certified/i)
    expect(issueCliLease).not.toHaveBeenCalled()
  })

  it('gives Claude Code flag settings in a session and a private settings file in a terminal', async () => {
    const session = (await bindLaunchModel(config('claude'), {}, { terminal: false }))!
    expect(session.settingsEnv).toMatchObject({
      ANTHROPIC_BASE_URL: leaseHandle.baseUrl,
      ANTHROPIC_AUTH_TOKEN: leaseHandle.apiKey,
      ANTHROPIC_API_KEY: '',
      ANTHROPIC_MODEL: ADDRESS
    })

    const terminal = (await bindLaunchModel(config('claude'), {}, { terminal: true }))!
    const [flag, file] = terminal.args
    expect(flag).toBe('--settings')
    expect(JSON.parse(await readFile(file, 'utf8')).env).toEqual(session.settingsEnv)
    await terminal.dispose()
    await expect(readFile(file, 'utf8')).rejects.toThrow()
  })

  it.each([
    ['factory-droid', {}],
    ['hermes', {}],
    ['minimax', {}],
    ['codex', { executableOverride: '/custom/codex' }]
  ] as const)('refuses a Cherry model for %s before creating a lease', async (presetId, extra) => {
    await expect(bindLaunchModel(config(presetId, extra), {}, { terminal: false })).rejects.toThrow(
      t('code_cli.model.cherry_model_unsupported')
    )
    expect(issueCliLease).not.toHaveBeenCalled()
  })

  it('leaves a launch alone when the Agent uses the CLI model', async () => {
    const native = config('pi-acp', { sourceModelId: undefined, sourceModelViaGateway: undefined })
    expect(await bindLaunchModel(native, {}, { terminal: false })).toBeUndefined()
  })
})
