import { describe, expect, it } from 'vitest'

import { TasteStoreError } from '../store/tasteStore'
import { createTasteKeyProvider } from '../vaultKeyProvider'
import { createVaultPort, type VaultPortSource } from '../vaultPort'

function source(status: VaultPortSource['getStatus'] extends () => infer T ? T : never): VaultPortSource {
  return {
    getStatus: () => status,
    isUnlocked: () => status === 'unlocked',
    getDekOrThrow: () => Buffer.alloc(32, 3)
  }
}

describe('createTasteKeyProvider', () => {
  it('returns the vault DEK while unlocked', () => {
    const provider = createTasteKeyProvider(createVaultPort(source('unlocked')))
    expect(provider()).toHaveLength(32)
  })

  it('fails closed while locked or uninitialized', () => {
    const locked = createTasteKeyProvider(createVaultPort(source('locked')))
    const uninitialized = createTasteKeyProvider(createVaultPort(source('uninitialized')))
    expect(() => locked()).toThrow(TasteStoreError)
    expect(() => uninitialized()).toThrow(TasteStoreError)
    try {
      locked()
    } catch (error) {
      expect((error as TasteStoreError).code).toBe('TASTE_LOCKED')
    }
  })
})
