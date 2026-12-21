import { describe, expect, it, vi } from 'vitest'

import { VAULT_PORT_CONTRACT_VERSION, VaultPortError, createVaultPort, type VaultPortStatus } from '../vaultPort'

function createSource(status: VaultPortStatus, unlocked = status === 'unlocked') {
  const dek = Buffer.from('synthetic-dek')
  return {
    getStatus: () => status,
    isUnlocked: () => unlocked,
    getDekOrThrow: vi.fn(() => dek)
  }
}

describe('VaultPort contract', () => {
  it('exposes the contract version and vault status', () => {
    const port = createVaultPort(createSource('unlocked'))
    expect(port.contractVersion).toBe(VAULT_PORT_CONTRACT_VERSION)
    expect(port.status()).toBe('unlocked')
    expect(port.isUnlocked()).toBe(true)
  })

  it('allows operations while unlocked', () => {
    const port = createVaultPort(createSource('unlocked'))
    expect(() => port.requireUnlocked()).not.toThrow()
    expect(port.withDek((dek) => dek.toString('utf8'))).toBe('synthetic-dek')
  })

  it('fails closed with a typed error while locked', () => {
    const source = createSource('locked')
    const port = createVaultPort(source)
    expect(() => port.requireUnlocked()).toThrow(VaultPortError)
    expect(() => port.withDek(() => 'never')).toThrow(VaultPortError)
    expect(source.getDekOrThrow).not.toHaveBeenCalled()
    try {
      port.requireUnlocked()
    } catch (error) {
      expect((error as VaultPortError).code).toBe('VAULT_LOCKED')
    }
  })

  it('fails closed when the vault is uninitialized', () => {
    const port = createVaultPort(createSource('uninitialized'))
    try {
      port.requireUnlocked()
    } catch (error) {
      expect((error as VaultPortError).code).toBe('VAULT_UNINITIALIZED')
    }
  })
})
