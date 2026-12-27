import { createCipheriv, randomBytes, scryptSync } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CredentialVaultManager, DEFAULT_AUTO_LOCK_MINUTES, type CredentialVaultPaths } from '../credentialVault'
import { CredentialVaultError, sealToToken, VAULT_AAD_WRAP_V1, type VaultFileV1 } from '../vaultCore'

const fsFaults = vi.hoisted(() => ({ failRename: 0 }))

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof fs>()
  const actualDefault = (actual as typeof fs & { default?: typeof fs }).default ?? actual
  const renameSync = (...args: Parameters<typeof fs.renameSync>) => {
    if (fsFaults.failRename > 0) {
      fsFaults.failRename -= 1
      throw new Error('simulated write failure')
    }
    return actual.renameSync(...args)
  }
  return {
    ...actual,
    default: { ...actualDefault, renameSync },
    renameSync
  }
})

const OLD_PASSWORD = 'old master password 01'
const NEW_PASSWORD = 'new master password 02'
const SCOPE = 'chatsy:test-scope:v1'

describe('CredentialVaultManager security and recovery', () => {
  let tempDir: string
  let managers: CredentialVaultManager[]

  beforeEach(() => {
    fsFaults.failRename = 0
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-vault-manager-'))
    managers = []
  })

  afterEach(async () => {
    vi.useRealTimers()
    fsFaults.failRename = 0
    vi.restoreAllMocks()
    for (const manager of managers) await manager.shutdown()
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  function pathsFor(directory: string): CredentialVaultPaths {
    return { vaultFile: path.join(directory, 'vault.json'), backupDir: path.join(directory, 'backups') }
  }

  function createManager(directory = tempDir): CredentialVaultManager {
    const manager = new CredentialVaultManager()
    manager.configureForTesting(pathsFor(directory))
    managers.push(manager)
    return manager
  }

  function vaultFilePath(directory = tempDir): string {
    return pathsFor(directory).vaultFile
  }

  function tempFilesIn(directory = tempDir): string[] {
    return fs.readdirSync(directory).filter((name) => name.includes('.tmp-'))
  }

  it('changes the master password only with cryptographic confirmation and invalidates the previous password', () => {
    const manager = createManager()
    const initialized = manager.initialize(OLD_PASSWORD, { generateRecoveryKey: true })
    const recoveryKey = initialized.recoveryKey!
    const token = manager.sealToken('sk-secret-value', SCOPE)
    const beforeBytes = fs.readFileSync(vaultFilePath(), 'utf8')
    const beforeGeneration = manager.getPublicStatus().generation

    expect(() => manager.changePassword('wrong current password', NEW_PASSWORD)).toThrow(CredentialVaultError)
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).toBe(beforeBytes)
    expect(manager.getPublicStatus().generation).toBe(beforeGeneration)
    expect(manager.openToken(token, SCOPE)).toBe('sk-secret-value')

    const changed = manager.changePassword(OLD_PASSWORD, NEW_PASSWORD)
    expect(changed.status).toBe('unlocked')
    expect(changed.generation).toBe((beforeGeneration ?? 0) + 1)
    expect(manager.openToken(token, SCOPE)).toBe('sk-secret-value')
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).not.toContain('sk-secret-value')

    const restarted = createManager()
    expect(() => restarted.unlock(OLD_PASSWORD)).toThrow(/Contraseña maestra incorrecta/)
    expect(restarted.unlock(NEW_PASSWORD).status).toBe('unlocked')
    expect(restarted.openToken(token, SCOPE)).toBe('sk-secret-value')

    const recovered = createManager()
    expect(recovered.recoverWithRecoveryKey(recoveryKey, 'recovered password 03').status).toBe('unlocked')
    expect(recovered.openToken(token, SCOPE)).toBe('sk-secret-value')
    expect(() => recovered.unlock(NEW_PASSWORD)).toThrow(/Contraseña maestra incorrecta/)
  })

  it('generates and regenerates recovery keys only after confirming the master password', () => {
    const manager = createManager()
    manager.initialize(OLD_PASSWORD)
    const token = manager.sealToken('sk-preserved', SCOPE)
    expect(manager.getPublicStatus().hasRecoveryKey).toBe(false)
    const beforeBytes = fs.readFileSync(vaultFilePath(), 'utf8')

    expect(() => manager.generateRecoveryKey('wrong current password')).toThrow(CredentialVaultError)
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).toBe(beforeBytes)
    expect(manager.getPublicStatus().hasRecoveryKey).toBe(false)

    const first = manager.generateRecoveryKey(OLD_PASSWORD)
    expect(first.status.hasRecoveryKey).toBe(true)
    expect(first.recoveryKey).toMatch(/^CSRK1-/)
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).not.toContain(first.recoveryKey)
    expect(manager.openToken(token, SCOPE)).toBe('sk-preserved')

    const second = manager.generateRecoveryKey(OLD_PASSWORD)
    expect(second.recoveryKey).not.toBe(first.recoveryKey)
    expect(second.status.generation).toBe((first.status.generation ?? 0) + 1)
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).not.toContain(second.recoveryKey)
    expect(manager.openToken(token, SCOPE)).toBe('sk-preserved')

    const restarted = createManager()
    expect(() => restarted.recoverWithRecoveryKey(first.recoveryKey, NEW_PASSWORD)).toThrow(/Recovery Key incorrecta/)
    expect(restarted.getStatus()).toBe('locked')
    const recovered = restarted.recoverWithRecoveryKey(second.recoveryKey, NEW_PASSWORD)
    expect(recovered.status).toBe('unlocked')
    expect(restarted.openToken(token, SCOPE)).toBe('sk-preserved')
  })

  it('recovers access with the recovery key without the previous password and preserves credentials', () => {
    const manager = createManager()
    const initialized = manager.initialize(OLD_PASSWORD, { generateRecoveryKey: true })
    const recoveryKey = initialized.recoveryKey!
    const token = manager.sealToken('sk-recoverable', SCOPE)
    manager.lock()
    const beforeBytes = fs.readFileSync(vaultFilePath(), 'utf8')

    expect(() => manager.recoverWithRecoveryKey('not-a-valid-key', NEW_PASSWORD)).toThrow(/Recovery Key incorrecta/)
    expect(manager.getStatus()).toBe('locked')
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).toBe(beforeBytes)

    expect(() => manager.recoverWithRecoveryKey(recoveryKey, 'short')).toThrow(/al menos 8/)
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).toBe(beforeBytes)

    const recovered = manager.recoverWithRecoveryKey(recoveryKey, NEW_PASSWORD)
    expect(recovered.status).toBe('unlocked')
    expect(recovered.hasRecoveryKey).toBe(true)
    expect(manager.openToken(token, SCOPE)).toBe('sk-recoverable')

    const restarted = createManager()
    expect(() => restarted.unlock(OLD_PASSWORD)).toThrow(/Contraseña maestra incorrecta/)
    expect(restarted.unlock(NEW_PASSWORD).status).toBe('unlocked')
    expect(restarted.openToken(token, SCOPE)).toBe('sk-recoverable')

    const withoutRecovery = createManager(fs.mkdtempSync(path.join(tempDir, 'no-recovery-')))
    withoutRecovery.initialize(OLD_PASSWORD)
    withoutRecovery.lock()
    expect(() => withoutRecovery.recoverWithRecoveryKey(recoveryKey, NEW_PASSWORD)).toThrow(
      /no tiene una Recovery Key configurada/
    )
  })

  it('migrates a v1 vault atomically after password verification and recovers from an interrupted write', () => {
    const legacy = createLegacyVault()
    fs.writeFileSync(vaultFilePath(), JSON.stringify(legacy.file, null, 2))
    const legacyToken = sealToToken(legacy.dek, 'sk-legacy-secret', SCOPE)
    const manager = createManager()
    const initialStatus = manager.getPublicStatus()
    expect(initialStatus.vaultVersion).toBe(1)
    expect(initialStatus.hasRecoveryKey).toBe(false)

    const originalBytes = fs.readFileSync(vaultFilePath(), 'utf8')
    expect(() => manager.unlock('wrong legacy password')).toThrow(/Contraseña maestra incorrecta/)
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).toBe(originalBytes)

    fsFaults.failRename = 1
    const unlockedDuringFailure = manager.unlock(OLD_PASSWORD)
    expect(unlockedDuringFailure.status).toBe('unlocked')
    expect(unlockedDuringFailure.vaultVersion).toBe(1)
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).toBe(originalBytes)
    expect(tempFilesIn()).toEqual([])
    expect(manager.openToken(legacyToken, SCOPE)).toBe('sk-legacy-secret')
    expect(fsFaults.failRename).toBe(0)

    manager.lock()
    const migrated = manager.unlock(OLD_PASSWORD)
    expect(migrated.vaultVersion).toBe(2)
    expect(migrated.hasRecoveryKey).toBe(false)
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).not.toBe(originalBytes)
    expect(manager.openToken(legacyToken, SCOPE)).toBe('sk-legacy-secret')

    const restarted = createManager()
    expect(restarted.unlock(OLD_PASSWORD).status).toBe('unlocked')
    expect(restarted.openToken(legacyToken, SCOPE)).toBe('sk-legacy-secret')
    restarted.lock()
    expect(() =>
      restarted.recoverWithRecoveryKey(
        'CSRK1-00000-00000-00000-00000-00000-00000-00000-00000-00000-00000-00000-00000',
        NEW_PASSWORD
      )
    ).toThrow(/no tiene una Recovery Key configurada/)
  })

  it('keeps the vault unchanged when password, recovery-key or recovery writes fail', () => {
    const manager = createManager()
    const initialized = manager.initialize(OLD_PASSWORD, { generateRecoveryKey: true })
    const recoveryKey = initialized.recoveryKey!
    const token = manager.sealToken('sk-safe-write', SCOPE)
    const beforeBytes = fs.readFileSync(vaultFilePath(), 'utf8')
    const beforeGeneration = manager.getPublicStatus().generation

    fsFaults.failRename = 1
    expect(() => manager.changePassword(OLD_PASSWORD, NEW_PASSWORD)).toThrow('simulated write failure')
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).toBe(beforeBytes)
    expect(manager.getPublicStatus().generation).toBe(beforeGeneration)
    expect(manager.openToken(token, SCOPE)).toBe('sk-safe-write')

    fsFaults.failRename = 1
    expect(() => manager.generateRecoveryKey(OLD_PASSWORD)).toThrow('simulated write failure')
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).toBe(beforeBytes)
    expect(manager.openToken(token, SCOPE)).toBe('sk-safe-write')

    manager.lock()
    fsFaults.failRename = 1
    expect(() => manager.recoverWithRecoveryKey(recoveryKey, NEW_PASSWORD)).toThrow('simulated write failure')
    expect(fs.readFileSync(vaultFilePath(), 'utf8')).toBe(beforeBytes)
    expect(manager.getStatus()).toBe('locked')
    expect(tempFilesIn()).toEqual([])
    expect(fsFaults.failRename).toBe(0)

    const restarted = createManager()
    expect(restarted.unlock(OLD_PASSWORD).status).toBe('unlocked')
    expect(restarted.openToken(token, SCOPE)).toBe('sk-safe-write')
  })

  it('auto-locks after the configured inactivity period, resets on activity and keeps manual lock', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
    const manager = createManager()
    manager.initialize(OLD_PASSWORD)
    expect(manager.getPublicStatus().autoLockMinutes).toBe(DEFAULT_AUTO_LOCK_MINUTES)
    const token = manager.sealToken('sk-timer', SCOPE)

    vi.advanceTimersByTime(14 * 60_000)
    expect(manager.isUnlocked()).toBe(true)
    vi.advanceTimersByTime(60_000)
    expect(manager.getStatus()).toBe('locked')
    expect(() => manager.openToken(token, SCOPE)).toThrow(/bloqueado/)
    expect(() => manager.sealToken('new', SCOPE)).toThrow(/bloqueado/)

    manager.unlock(OLD_PASSWORD)
    vi.advanceTimersByTime(10 * 60_000)
    manager.touchActivity()
    vi.advanceTimersByTime(10 * 60_000)
    expect(manager.isUnlocked()).toBe(true)
    vi.advanceTimersByTime(5 * 60_000)
    expect(manager.getStatus()).toBe('locked')

    manager.unlock(OLD_PASSWORD)
    manager.setAutoLockMinutes(5)
    vi.advanceTimersByTime(5 * 60_000)
    expect(manager.getStatus()).toBe('locked')

    manager.unlock(OLD_PASSWORD)
    manager.setAutoLockMinutes(60)
    vi.advanceTimersByTime(30 * 60_000)
    expect(manager.isUnlocked()).toBe(true)
    manager.setAutoLockMinutes(null)
    vi.advanceTimersByTime(24 * 60 * 60_000)
    expect(manager.isUnlocked()).toBe(true)
    manager.setAutoLockMinutes(30)
    vi.advanceTimersByTime(30 * 60_000)
    expect(manager.getStatus()).toBe('locked')

    manager.unlock(OLD_PASSWORD)
    manager.lock()
    expect(manager.getStatus()).toBe('locked')
    expect(() => manager.openToken(token, SCOPE)).toThrow(/bloqueado/)
    vi.advanceTimersByTime(24 * 60 * 60_000)
    expect(manager.getStatus()).toBe('locked')
  })

  it('persists auto-lock settings across restarts and rejects failed setting writes', () => {
    vi.useFakeTimers()
    const manager = createManager()
    manager.initialize(OLD_PASSWORD)
    fsFaults.failRename = 1
    expect(() => manager.setAutoLockMinutes(5)).toThrow('simulated write failure')
    expect(manager.getPublicStatus().autoLockMinutes).toBe(DEFAULT_AUTO_LOCK_MINUTES)
    expect(fsFaults.failRename).toBe(0)

    manager.setAutoLockMinutes(30)
    const restarted = createManager()
    const status = restarted.unlock(OLD_PASSWORD)
    expect(status.autoLockMinutes).toBe(30)
    vi.advanceTimersByTime(30 * 60_000)
    expect(restarted.getStatus()).toBe('locked')
  })

  it('defers auto-lock while a vault operation is active to avoid destructive interruption', async () => {
    vi.useFakeTimers()
    const manager = createManager()
    manager.initialize(OLD_PASSWORD)
    let releaseOperation!: () => void
    const gate = new Promise<void>((resolve) => {
      releaseOperation = resolve
    })
    const operation = manager.withActivity(async () => {
      await gate
    })
    await vi.advanceTimersByTimeAsync(20 * 60_000)
    expect(manager.isUnlocked()).toBe(true)
    releaseOperation()
    await operation
    await vi.advanceTimersByTimeAsync(15 * 60_000)
    expect(manager.getStatus()).toBe('locked')
  })

  it('keeps the vault portable across folders and machines without OS-bound recovery material', () => {
    const manager = createManager()
    const initialized = manager.initialize(OLD_PASSWORD, { generateRecoveryKey: true })
    const recoveryKey = initialized.recoveryKey!
    const token = manager.sealToken('sk-portable', SCOPE)
    manager.setAutoLockMinutes(60)
    const vaultText = fs.readFileSync(vaultFilePath(), 'utf8')
    expect(vaultText).not.toContain(tempDir)
    expect(vaultText).not.toContain(OLD_PASSWORD)
    expect(vaultText).not.toContain('sk-portable')

    const movedDir = fs.mkdtempSync(path.join(tempDir, 'moved-'))
    fs.copyFileSync(vaultFilePath(), vaultFilePath(movedDir))
    fs.copyFileSync(path.join(tempDir, 'vault-settings.json'), path.join(movedDir, 'vault-settings.json'))
    const moved = createManager(movedDir)
    const status = moved.unlock(OLD_PASSWORD)
    expect(status.status).toBe('unlocked')
    expect(status.autoLockMinutes).toBe(60)
    expect(moved.openToken(token, SCOPE)).toBe('sk-portable')
    moved.lock()

    const recoveredDir = fs.mkdtempSync(path.join(tempDir, 'recovered-'))
    fs.copyFileSync(vaultFilePath(), vaultFilePath(recoveredDir))
    const recovered = createManager(recoveredDir)
    expect(recovered.recoverWithRecoveryKey(recoveryKey, NEW_PASSWORD).status).toBe('unlocked')
    expect(recovered.openToken(token, SCOPE)).toBe('sk-portable')
  })
})

function createLegacyVault(password = OLD_PASSWORD): { file: VaultFileV1; dek: Buffer } {
  const salt = randomBytes(16)
  const kdf = {
    name: 'scrypt' as const,
    salt: salt.toString('base64'),
    N: 32768,
    r: 8,
    p: 1,
    keyLength: 32
  }
  const kek = scryptSync(password, salt, kdf.keyLength, {
    N: kdf.N,
    r: kdf.r,
    p: kdf.p,
    maxmem: 64 * 1024 * 1024
  })
  const dek = randomBytes(32)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', kek, iv)
  cipher.setAAD(Buffer.from(VAULT_AAD_WRAP_V1, 'utf8'))
  const data = Buffer.concat([cipher.update(dek), cipher.final()])
  const tag = cipher.getAuthTag()
  kek.fill(0)
  const timestamp = new Date('2026-01-01T00:00:00.000Z').toISOString()
  return {
    file: {
      version: 1,
      cipher: 'aes-256-gcm',
      kdf,
      wrappedKey: { iv: iv.toString('base64'), tag: tag.toString('base64'), data: data.toString('base64') },
      createdAt: timestamp,
      updatedAt: timestamp,
      generation: 1
    },
    dek
  }
}
