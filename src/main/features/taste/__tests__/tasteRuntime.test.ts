import os from 'node:os'
import path from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

const { preferenceGet, getPath, vaultListener } = vi.hoisted(() => ({
  preferenceGet: vi.fn(),
  getPath: vi.fn(() => path.join(os.tmpdir(), 'chatsy-taste-runtime')),
  vaultListener: { current: null as null | ((status: { status: string }) => void) }
}))

vi.mock('@application', () => ({
  application: {
    get: (name: string) => {
      if (name === 'PreferenceService') return { get: preferenceGet }
      throw new Error(`Unexpected application.get(${name})`)
    },
    getPath: () => getPath()
  }
}))

vi.mock('../credentialVaultPort', () => ({
  createCredentialVaultTastePort: () => ({
    contractVersion: 1,
    status: () => 'unlocked',
    isUnlocked: () => true,
    requireUnlocked: () => undefined,
    withDek: (operation: (dek: Buffer) => unknown) => operation(Buffer.alloc(32, 7))
  }),
  subscribeCredentialVaultStatus: (listener: (status: { status: string }) => void) => {
    vaultListener.current = listener
    return () => undefined
  }
}))

const runtime = await import('../tasteRuntime')

describe('taste runtime flags and vault lock handling', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    runtime.resetTasteRuntime()
  })

  it('connects the approved flags and forces clinical and sync disabled', () => {
    preferenceGet.mockImplementation((key: string) => {
      const values: Record<string, boolean> = {
        'taste.engine.enabled': true,
        'taste.learning.enabled': true,
        'taste.registry.enabled': true,
        'taste.clinical.enabled': true,
        'taste.sync.drive.enabled': true,
        'taste.sync.onedrive.enabled': true
      }
      return values[key] ?? false
    })

    const flags = runtime.getTasteRuntimeFlags()
    expect(flags).toMatchObject({
      engine: true,
      learning: true,
      registry: true,
      clinical: false,
      autoactivate: false,
      syncDrive: false,
      syncOneDrive: false
    })
  })

  it('stays disabled when the engine flag is off', () => {
    preferenceGet.mockReturnValue(false)
    expect(runtime.isTasteEnabled()).toBe(false)
    expect(runtime.getTasteService()).toBeNull()
  })

  it('drops the cached service when the vault locks', () => {
    preferenceGet.mockImplementation((key: string) => key === 'taste.engine.enabled')
    const first = runtime.getTasteService()
    const second = runtime.getTasteService()
    expect(first).not.toBeNull()
    expect(second).toBe(first)

    vaultListener.current?.({ status: 'locked' })
    const third = runtime.getTasteService()
    expect(third).not.toBeNull()
    expect(third).not.toBe(first)
  })
})
