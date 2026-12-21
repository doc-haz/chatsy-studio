import { describe, expect, it, vi } from 'vitest'

import { type TasteService, TasteStoreError } from '@main/features/taste'
import { IpcError } from '@shared/ipc/errors/IpcError'

import { createTasteHandlers } from '../taste'

const ctx = { senderId: null }

function fakeService(overrides: Partial<Record<keyof TasteService, unknown>> = {}): TasteService {
  return {
    getStatus: vi.fn(() => ({
      enabled: true,
      unlocked: true,
      spaceId: 'space-1',
      revision: 1,
      preferenceCount: 2,
      candidateCount: 1,
      conflictCount: 0
    })),
    listPreferences: vi.fn(() => []),
    listCandidates: vi.fn(() => []),
    listHistory: vi.fn(() => []),
    listConflicts: vi.fn(() => []),
    listReceipts: vi.fn(() => []),
    setPreference: vi.fn(),
    confirmCandidate: vi.fn(),
    revokePreference: vi.fn(),
    resolveConflict: vi.fn(),
    exportEnvelope: vi.fn(),
    importEnvelope: vi.fn(),
    ...overrides
  } as unknown as TasteService
}

describe('taste ipc handlers', () => {
  it('reports disabled status when the feature flag is off', async () => {
    const handlers = createTasteHandlers({ isEnabled: () => false, getService: () => null })
    await expect(handlers['taste.status'](undefined, ctx)).resolves.toMatchObject({ enabled: false })
  })

  it('reports the service status when enabled', async () => {
    const service = fakeService()
    const handlers = createTasteHandlers({ isEnabled: () => true, getService: () => service })
    await expect(handlers['taste.status'](undefined, ctx)).resolves.toMatchObject({
      enabled: true,
      unlocked: true,
      preferenceCount: 2
    })
  })

  it('fails closed when the vault is locked', async () => {
    const handlers = createTasteHandlers({ isEnabled: () => true, getService: () => null })
    await expect(handlers['taste.list_preferences']({ includeRevoked: false }, ctx)).rejects.toMatchObject({
      code: 'TASTE_LOCKED'
    })
  })

  it('maps store validation errors to typed IPC errors', async () => {
    const service = fakeService({
      setPreference: vi.fn(() => {
        throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'invalid facet')
      })
    })
    const handlers = createTasteHandlers({ isEnabled: () => true, getService: () => service })
    const error = await handlers['taste.set_preference'](
      { facet: 'language', scope: { type: 'global', id: null }, value: 'es-MX', source: 'owner_explicit' },
      ctx
    ).catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(IpcError)
    expect((error as IpcError).code).toBe('TASTE_VALIDATION_FAILED')
  })
})
