import os from 'node:os'
import path from 'node:path'

import { setupTestDatabase } from '@test-helpers/db'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { BaseService } from '@main/core/lifecycle'
import type { PreferenceService as PreferenceServiceType } from '@main/data/PreferenceService'

vi.unmock('@main/data/PreferenceService')

const { getPath, serviceHolder, dbHolder } = vi.hoisted(() => ({
  getPath: vi.fn(() => path.join(os.tmpdir(), 'chatsy-taste-registration')),
  serviceHolder: { current: null } as { current: unknown },
  dbHolder: { current: null } as { current: unknown }
}))

vi.mock('@application', () => ({
  application: {
    get: (name: string) => {
      if (name === 'PreferenceService') return serviceHolder.current
      if (name === 'DbService') return dbHolder.current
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
  subscribeCredentialVaultStatus: () => () => undefined
}))

const runtime = await import('../tasteRuntime')

const FLAG_KEYS = [
  'taste.autoactivate.enabled',
  'taste.clinical.enabled',
  'taste.engine.enabled',
  'taste.learning.enabled',
  'taste.performance.enabled',
  'taste.registry.enabled',
  'taste.sync.drive.enabled',
  'taste.sync.onedrive.enabled'
] as const

describe('taste runtime against the real PreferenceService registration', () => {
  const dbh = setupTestDatabase()
  let service: PreferenceServiceType

  beforeEach(async () => {
    BaseService.resetInstances()
    dbHolder.current = { getDb: () => dbh.db }
    const { PreferenceService } = await import('@main/data/PreferenceService')
    service = new PreferenceService()
    await service._doInit()
    serviceHolder.current = service
  })

  it('exposes the approved flags through real preference defaults', () => {
    for (const key of FLAG_KEYS) {
      expect(service.get(key)).toBe(false)
    }
    expect(runtime.getTasteRuntimeFlags()).toEqual({
      engine: false,
      learning: false,
      registry: false,
      clinical: false,
      autoactivate: false,
      syncDrive: false,
      syncOneDrive: false
    })
  })

  it('reflects real preference changes while forcing clinical and sync off', async () => {
    await service.set('taste.engine.enabled', true)
    await service.set('taste.learning.enabled', true)
    await service.set('taste.registry.enabled', true)
    await service.set('taste.clinical.enabled', true)
    await service.set('taste.sync.drive.enabled', true)
    await service.set('taste.sync.onedrive.enabled', true)

    expect(runtime.isTasteEnabled()).toBe(true)
    expect(runtime.getTasteRuntimeFlags()).toEqual({
      engine: true,
      learning: true,
      registry: true,
      clinical: false,
      autoactivate: false,
      syncDrive: false,
      syncOneDrive: false
    })
    expect(dbh.db).toBeDefined()
  })

  it('recreates the cached service when learning or registry flags change', async () => {
    runtime.resetTasteRuntime()
    await service.set('taste.engine.enabled', true)

    const engineOnly = runtime.getTasteService()
    expect(engineOnly).not.toBeNull()

    await service.set('taste.learning.enabled', true)
    const withLearning = runtime.getTasteService()
    expect(withLearning).not.toBeNull()
    expect(withLearning).not.toBe(engineOnly)

    expect(runtime.getTasteService()).toBe(withLearning)
    runtime.resetTasteRuntime()
  })
})
