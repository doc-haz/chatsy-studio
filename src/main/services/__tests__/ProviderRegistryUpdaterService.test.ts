import { beforeEach, describe, expect, it, vi } from 'vitest'

const { netFetchMock, writeSnapshotMock, notifyDataChangeMock } = vi.hoisted(() => ({
  netFetchMock: vi.fn(),
  writeSnapshotMock: vi.fn(),
  notifyDataChangeMock: vi.fn()
}))

vi.mock('@logger', () => ({
  loggerService: {
    withContext: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() })
  }
}))

vi.mock('@main/core/lifecycle', () => ({
  BaseService: class {},
  Injectable: () => (target: unknown) => target,
  ServicePhase: () => (target: unknown) => target,
  Phase: { WhenReady: 'whenReady' }
}))

vi.mock('@application', async () => {
  const { mockApplicationFactory } = await import('@test-mocks/main/application')
  return mockApplicationFactory()
})

vi.mock('@main/data/dataApiDataChange', () => ({ notifyDataApiDataChange: notifyDataChangeMock }))
vi.mock('@main/services/providerRegistrySnapshot', () => ({
  writeProviderRegistrySnapshot: writeSnapshotMock
}))
vi.mock('electron', () => ({
  app: { isPackaged: true, getVersion: () => '1.0.0' },
  net: { fetch: netFetchMock }
}))

import { builtinEndpoints } from '../network/endpoints'
import {
  CHATSY_REMOTE_CATALOG_ENABLED,
  ProviderRegistryUpdaterService,
  REGISTRY_URL_GITHUB,
  REGISTRY_URL_GITCODE,
  resolveRegistryBaseUrl
} from '../ProviderRegistryUpdaterService'

describe('ProviderRegistryUpdaterService (CHATSY isolated)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('disables the inherited CherryHQ catalog mirror', async () => {
    expect(CHATSY_REMOTE_CATALOG_ENABLED).toBe(false)
    expect(REGISTRY_URL_GITHUB).toBe('')
    expect(REGISTRY_URL_GITCODE).toBe('')
    await expect(resolveRegistryBaseUrl()).resolves.toBe('')
  })

  it('does not schedule, fetch or apply remote catalog updates', async () => {
    const service = new ProviderRegistryUpdaterService()
    const registerInterval = vi.fn()
    ;(service as unknown as { registerInterval: typeof registerInterval }).registerInterval = registerInterval

    ;(service as unknown as { onReady: () => void }).onReady()
    await service.check()

    expect(registerInterval).not.toHaveBeenCalled()
    expect(netFetchMock).not.toHaveBeenCalled()
    expect(writeSnapshotMock).not.toHaveBeenCalled()
    expect(notifyDataChangeMock).not.toHaveBeenCalled()
  })

  it('exposes no inherited update, catalog, cloud or diagnostic endpoints', async () => {
    await expect(builtinEndpoints()).resolves.toEqual([])
  })
})
