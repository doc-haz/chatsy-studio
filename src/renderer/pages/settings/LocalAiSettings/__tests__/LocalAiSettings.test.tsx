import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ENDPOINT_TYPE } from '@shared/data/types/model'
import type { Provider } from '@shared/data/types/provider'

const ipcRequestMock = vi.fn()
const refetchMock = vi.fn()

const providersState: { providers: Provider[] } = { providers: [] }

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options && typeof options.count === 'number' ? `${key}:${options.count}` : key
  })
}))

vi.mock('@renderer/ipc', () => ({
  ipcApi: {
    request: (...args: unknown[]) => ipcRequestMock(...args)
  }
}))

vi.mock('@renderer/hooks/useProvider', () => ({
  useProviders: () => ({
    providers: providersState.providers,
    refetch: refetchMock
  })
}))

import { LocalAiSettingsPage } from '../LocalAiSettingsPage'

const disabledFlags = {
  master: false,
  wizard: false,
  diagnostics: false,
  capabilityProbes: false,
  chatsyHomeMigration: false,
  legacyChatsyHomeSeed: false
}

const enabledFlags = {
  ...disabledFlags,
  master: true,
  wizard: true
}

const absentInspection = {
  exists: false,
  classification: 'AUSENTE' as const,
  alreadyMigrated: false
}

const statusWith = (overrides: Partial<{ flags: typeof disabledFlags; migration: unknown }> = {}) => ({
  flags: overrides.flags ?? disabledFlags,
  migration: {
    enabled: (overrides.flags ?? disabledFlags).chatsyHomeMigration,
    inspection: absentInspection,
    ...(overrides.migration as object | undefined)
  }
})

function mockRoutes(routes: Record<string, unknown | ((input: unknown) => unknown)>) {
  ipcRequestMock.mockImplementation(async (route: string, input?: unknown) => {
    if (!(route in routes)) throw new Error(`Unexpected route ${route}`)
    const value = routes[route]
    return typeof value === 'function' ? (value as (input: unknown) => unknown)(input) : value
  })
}

function makeProvider(overrides: Partial<Provider> = {}): Provider {
  return {
    id: 'local-1',
    name: 'Mi IA local',
    apiKeys: [],
    authType: 'api-key',
    reportsActualCost: false,
    settings: {
      localAi: {
        engineHint: 'ollama',
        createdBy: 'local-ai-wizard',
        localOnly: true,
        lastProbe: {
          at: '2026-12-21T10:00:00.000Z',
          origin: 'http://127.0.0.1:11434',
          transportClass: 'same_device',
          ok: true
        }
      }
    },
    defaultChatEndpoint: ENDPOINT_TYPE.OLLAMA_CHAT,
    endpointConfigs: { [ENDPOINT_TYPE.OLLAMA_CHAT]: { baseUrl: 'http://127.0.0.1:11434' } },
    isEnabled: true,
    ...overrides
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  providersState.providers = []
})

describe('LocalAiSettingsPage', () => {
  it('shows the disabled flag state and keeps the wizard unavailable by default', async () => {
    mockRoutes({ 'local_ai.status': statusWith() })
    render(<LocalAiSettingsPage />)

    expect(await screen.findByText('localAi.disabled.title')).toBeInTheDocument()
    expect(screen.getByText('localAi.disabled.description')).toBeInTheDocument()
    const addButton = screen.getByRole('button', { name: 'localAi.actions.add' })
    expect(addButton).toBeDisabled()
    expect(screen.getByText('localAi.providers.empty.title')).toBeInTheDocument()
    expect(screen.queryByTestId('local-ai-wizard')).not.toBeInTheDocument()
  })

  it('lists LOCAL AI providers with engine, migration and transport details', async () => {
    providersState.providers = [
      makeProvider(),
      makeProvider({
        id: 'legacy-1',
        name: 'Proveedor migrado',
        isEnabled: false,
        settings: {
          localAi: {
            engineHint: 'openai_compatible',
            migratedFrom: 'chatsy-home',
            migrationClassification: 'CUSTOM_OR_REFERENCED'
          }
        }
      }),
      makeProvider({ id: 'regular-provider', name: 'OpenAI', settings: {} })
    ]
    mockRoutes({ 'local_ai.status': statusWith({ flags: enabledFlags }) })
    render(<LocalAiSettingsPage />)

    expect(await screen.findByText('Mi IA local')).toBeInTheDocument()
    expect(screen.getByText('Proveedor migrado')).toBeInTheDocument()
    expect(screen.queryByText('OpenAI')).not.toBeInTheDocument()
    expect(screen.getByText('localAi.templates.ollama.name')).toBeInTheDocument()
    expect(screen.getByText('localAi.providers.migrated')).toBeInTheDocument()
    expect(screen.getByText('localAi.providers.enabled')).toBeInTheDocument()
    expect(screen.getByText('localAi.providers.disabled')).toBeInTheDocument()
    expect(screen.getByText(/localAi\.providers\.transport/)).toBeInTheDocument()
  })

  it('gates the CHATSY HOME migration card on its flag and runs in-place migration when enabled', async () => {
    const inspection = {
      exists: true,
      classification: 'PRISTINE_SEED' as const,
      alreadyMigrated: false
    }
    let migrationEnabled = false
    ipcRequestMock.mockImplementation(async (route: string, input?: unknown) => {
      if (route === 'local_ai.status') {
        return {
          flags: { ...enabledFlags, chatsyHomeMigration: migrationEnabled },
          migration: { enabled: migrationEnabled, inspection }
        }
      }
      if (route === 'local_ai.migration_run') {
        expect(input).toEqual({ confirm: true })
        migrationEnabled = true
        return {
          classification: 'PRISTINE_SEED',
          migrated: true,
          idempotent: false,
          disabledPristine: true,
          snapshotWritten: true
        }
      }
      throw new Error(`Unexpected route ${route}`)
    })
    render(<LocalAiSettingsPage />)

    expect(await screen.findByTestId('local-ai-migration-card')).toBeInTheDocument()
    expect(screen.getByText('localAi.migration.disabledHint')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'localAi.migration.action' })).toBeDisabled()

    // Re-open with the migration flag enabled.
    ipcRequestMock.mockClear()
    ipcRequestMock.mockImplementation(async (route: string, input?: unknown) => {
      if (route === 'local_ai.status') {
        return { flags: { ...enabledFlags, chatsyHomeMigration: true }, migration: { enabled: true, inspection } }
      }
      if (route === 'local_ai.migration_run') {
        expect(input).toEqual({ confirm: true })
        return {
          classification: 'PRISTINE_SEED',
          migrated: true,
          idempotent: false,
          disabledPristine: true,
          snapshotWritten: true
        }
      }
      throw new Error(`Unexpected route ${route}`)
    })
    render(<LocalAiSettingsPage />)
    const cards = await screen.findAllByTestId('local-ai-migration-card')
    const enabledButton = screen
      .getAllByRole('button', { name: 'localAi.migration.action' })
      .find((button) => !(button as HTMLButtonElement).disabled)
    expect(enabledButton).toBeDefined()
    fireEvent.click(enabledButton!)
    await waitFor(() => expect(ipcRequestMock).toHaveBeenCalledWith('local_ai.migration_run', { confirm: true }))
    expect(cards.length).toBeGreaterThan(0)
    await waitFor(() => expect(refetchMock).toHaveBeenCalled())
  })

  it('shows a sanitized ambiguity alert without migration action for corrupt legacy rows', async () => {
    mockRoutes({
      'local_ai.status': {
        flags: { ...enabledFlags, chatsyHomeMigration: true },
        migration: {
          enabled: true,
          inspection: { exists: true, classification: 'AMBIGUA', alreadyMigrated: false, errorCode: 'CORRUPT_JSON' }
        }
      }
    })
    render(<LocalAiSettingsPage />)
    expect(await screen.findByText('localAi.migration.ambiguity')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'localAi.migration.action' })).not.toBeInTheDocument()
  })

  it('runs the full connection wizard and saves a portable provider without secrets', async () => {
    const calls: Array<{ route: string; input: unknown }> = []
    mockRoutes({
      'local_ai.status': statusWith({ flags: enabledFlags }),
      'local_ai.classify_endpoint': (input: unknown) => {
        calls.push({ route: 'local_ai.classify_endpoint', input })
        return {
          ok: true,
          origin: 'http://127.0.0.1:11434',
          transportClass: 'same_device',
          decision: 'allowed_loopback'
        }
      },
      'local_ai.probe': (input: unknown) => {
        calls.push({ route: 'local_ai.probe', input })
        return {
          ok: true,
          origin: 'http://127.0.0.1:11434',
          transportClass: 'same_device',
          decision: 'allowed_loopback',
          latencyMs: 12,
          models: [
            {
              wireModelId: 'qwen3:8b',
              contextWindow: 8192,
              capabilities: [{ capability: 'tool_calling', state: 'DECLARED', source: 'provider_metadata' }]
            }
          ],
          protocolCandidates: [{ protocol: 'openai-chat-completions', state: 'NOT_TESTED', note: 'manual' }]
        }
      },
      'local_ai.test_generation': (input: unknown) => {
        calls.push({ route: 'local_ai.test_generation', input })
        return {
          ok: true,
          completed: true,
          streamingObserved: true,
          latencyMs: 25,
          origin: 'http://127.0.0.1:11434',
          transportClass: 'same_device',
          decision: 'allowed_loopback',
          generationReceipt: 'SYNTH-MAIN-RECEIPT'
        }
      },
      'local_ai.save_provider': (input: unknown) => {
        calls.push({ route: 'local_ai.save_provider', input })
        return { ok: true, providerId: 'new-provider-id', models: ['qwen3:8b'], evidenceCount: 3 }
      },
      'local_ai.migration_status': { enabled: false, inspection: absentInspection }
    })
    render(<LocalAiSettingsPage />)
    await screen.findByRole('button', { name: 'localAi.actions.add' })
    fireEvent.click(screen.getByRole('button', { name: 'localAi.actions.add' }))
    expect(await screen.findByTestId('local-ai-wizard')).toBeInTheDocument()
    expect(screen.getByText('localAi.wizard.stepOf')).toBeInTheDocument()

    const next = () => fireEvent.click(screen.getByRole('button', { name: 'localAi.actions.next' }))

    // Step 1 -> 2 (default OpenAI-compatible template)
    expect(screen.getByText('localAi.templates.openai_compatible.name')).toBeInTheDocument()
    next()
    // Step 2 name already filled
    expect(screen.getByLabelText<HTMLInputElement>('localAi.wizard.name.label').value).toBe('Mi IA local')
    next()
    // Step 3 endpoint
    const endpointInput = screen.getByLabelText<HTMLInputElement>('localAi.wizard.endpoint.label')
    fireEvent.change(endpointInput, { target: { value: 'http://127.0.0.1:11434/v1' } })
    fireEvent.click(screen.getByRole('button', { name: 'localAi.actions.classify' }))
    await screen.findByText('localAi.wizard.classification.title')
    expect(calls.find((call) => call.route === 'local_ai.classify_endpoint')?.input).toEqual({
      baseUrl: 'http://127.0.0.1:11434/v1'
    })
    next()
    // Step 4 auth: none by default
    expect(screen.getByText('localAi.auth.noneNote')).toBeInTheDocument()
    next()
    // Step 5 connectivity + timeouts
    expect(screen.getByLabelText('localAi.timeouts.field.connectMs')).toHaveValue(10000)
    fireEvent.click(screen.getByRole('button', { name: 'localAi.actions.testConnection' }))
    await screen.findByText('localAi.wizard.connectivity.success')
    const probeCall = calls.find((call) => call.route === 'local_ai.probe')
    expect(probeCall?.input).toMatchObject({
      baseUrl: 'http://127.0.0.1:11434/v1',
      engineHint: 'openai_compatible',
      auth: { mode: 'none' },
      consentPrivateNetwork: false
    })
    next()
    // Step 6 protocol
    expect(screen.getByLabelText('localAi.wizard.protocol.label')).toBeInTheDocument()
    next()
    // Step 7 models: discovered model selected by default; add a manual model too
    expect(screen.getByText('qwen3:8b')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('localAi.wizard.models.manual.idLabel'), {
      target: { value: 'manual-model:Q4' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'localAi.actions.addModel' }))
    expect(screen.getByText('manual-model:Q4')).toBeInTheDocument()
    next()
    // Step 8 generation test
    fireEvent.click(screen.getByRole('button', { name: 'localAi.actions.testGeneration' }))
    await screen.findByText('localAi.wizard.generation.completed')
    next()
    // Step 9 capabilities
    expect(screen.getAllByText('localAi.wizard.capabilities.declare').length).toBeGreaterThan(0)
    next()
    // Step 10 review + save
    expect(screen.getByText('localAi.wizard.review.fallbackNote')).toBeInTheDocument()
    const enableCheckbox = screen.getByRole('checkbox', { name: 'localAi.wizard.review.enableLabel' })
    fireEvent.click(enableCheckbox)
    fireEvent.click(screen.getByRole('button', { name: 'localAi.actions.save' }))
    await waitFor(() => expect(calls.some((call) => call.route === 'local_ai.save_provider')).toBe(true))
    const saveCall = calls.find((call) => call.route === 'local_ai.save_provider')!
    const payload = saveCall.input as Record<string, unknown>
    expect(payload).toMatchObject({
      name: 'Mi IA local',
      engineHint: 'openai_compatible',
      endpointType: 'openai-chat-completions',
      baseUrl: 'http://127.0.0.1:11434/v1',
      auth: { mode: 'none' },
      localOnly: true,
      networkConsent: false,
      enabled: true,
      generationReceipt: 'SYNTH-MAIN-RECEIPT'
    })
    expect(payload).not.toHaveProperty('generationTest')
    expect((payload.models as Array<{ wireModelId: string }>).map((model) => model.wireModelId)).toEqual([
      'qwen3:8b',
      'manual-model:Q4'
    ])
    expect(JSON.stringify(payload)).not.toContain('secret')
    await waitFor(() => expect(screen.queryByTestId('local-ai-wizard')).not.toBeInTheDocument())
    expect(await screen.findByText('localAi.notice.saved:1')).toBeInTheDocument()
    expect(refetchMock).toHaveBeenCalled()
  })

  it('shows sanitized probe errors and keeps the user on step 5', async () => {
    mockRoutes({
      'local_ai.status': statusWith({ flags: enabledFlags }),
      'local_ai.classify_endpoint': {
        ok: true,
        origin: 'http://127.0.0.1:11434',
        transportClass: 'same_device',
        decision: 'allowed_loopback'
      },
      'local_ai.probe': {
        ok: false,
        error: { code: 'AUTH_REQUIRED', phase: 'auth', message: 'SYNTH-DO-NOT-SHOW' },
        origin: 'http://127.0.0.1:11434',
        transportClass: 'same_device'
      }
    })
    render(<LocalAiSettingsPage />)
    await screen.findByRole('button', { name: 'localAi.actions.add' })
    fireEvent.click(screen.getByRole('button', { name: 'localAi.actions.add' }))
    const next = () => fireEvent.click(screen.getByRole('button', { name: 'localAi.actions.next' }))
    next()
    next()
    fireEvent.change(screen.getByLabelText('localAi.wizard.endpoint.label'), {
      target: { value: 'http://127.0.0.1:11434/v1' }
    })
    next()
    next()
    fireEvent.click(screen.getByRole('button', { name: 'localAi.actions.testConnection' }))
    expect(await screen.findByText('localAi.errors.AUTH_REQUIRED')).toBeInTheDocument()
    expect(screen.queryByText('SYNTH-DO-NOT-SHOW')).not.toBeInTheDocument()
    expect(screen.getByText('localAi.wizard.stepOf')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'localAi.actions.next' })).toBeDisabled()
  })
})
