export const VAULT_PORT_CONTRACT_VERSION = 1 as const

export type VaultPortStatus = 'uninitialized' | 'locked' | 'unlocked'

export type VaultPortErrorCode = 'VAULT_LOCKED' | 'VAULT_UNINITIALIZED' | 'VAULT_UNAVAILABLE'

export class VaultPortError extends Error {
  public readonly code: VaultPortErrorCode

  constructor(code: VaultPortErrorCode, message?: string) {
    super(message ?? code)
    this.name = 'VaultPortError'
    this.code = code
  }
}

export interface VaultPortSource {
  getStatus(): VaultPortStatus
  isUnlocked(): boolean
  getDekOrThrow(): Buffer
}

export interface VaultPort {
  readonly contractVersion: typeof VAULT_PORT_CONTRACT_VERSION
  status(): VaultPortStatus
  isUnlocked(): boolean
  requireUnlocked(): void
  withDek<T>(operation: (dek: Buffer) => T): T
}

export function createVaultPort(source: VaultPortSource): VaultPort {
  const status = (): VaultPortStatus => source.getStatus()

  const isUnlocked = (): boolean => source.isUnlocked()

  const requireUnlocked = (): void => {
    const current = source.getStatus()
    if (current === 'uninitialized') throw new VaultPortError('VAULT_UNINITIALIZED')
    if (current !== 'unlocked' || !source.isUnlocked()) throw new VaultPortError('VAULT_LOCKED')
  }

  return {
    contractVersion: VAULT_PORT_CONTRACT_VERSION,
    status,
    isUnlocked,
    requireUnlocked,
    withDek<T>(operation: (dek: Buffer) => T): T {
      requireUnlocked()
      return operation(source.getDekOrThrow())
    }
  }
}
