import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { mockMainLoggerService } from '@test-mocks/MainLoggerService'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CredentialVaultManager } from '../credentialVault'
import { TrustedDeviceStore, computeVaultBinding, computeVaultFingerprint } from '../trustedDevice'
import {
  createElectronSecretProtector,
  resolveTrustedDeviceStorageStatus,
  type OsSecretProtector,
  type OsSecretProtectorStatus
} from '../trustedDeviceStorage'
import { CredentialVaultError, createVaultFile, isValidVaultFile, openBuffer, type VaultFileV1 } from '../vaultCore'

const PASSWORD = 'correct horse battery staple 020'
const NEW_PASSWORD = 'another strong master password 020'
const SYNTHETIC_SECRET = 'synthetic-credential-value-020'

interface FakeProtectorOptions {
  available?: boolean
  backend?: string
  failProtect?: boolean
  failUnprotect?: boolean
  reason?: OsSecretProtectorStatus['reason']
}

class FakeOsProtector implements OsSecretProtector {
  private readonly key: Buffer
  public available: boolean
  public backend: string
  public failProtect: boolean
  public failUnprotect: boolean
  public reason: OsSecretProtectorStatus['reason'] | undefined

  constructor(options: FakeProtectorOptions = {}) {
    this.key = randomBytes(32)
    this.available = options.available ?? true
    this.backend = options.backend ?? 'dpapi'
    this.failProtect = options.failProtect ?? false
    this.failUnprotect = options.failUnprotect ?? false
    this.reason = options.reason ?? (this.available ? undefined : 'unavailable')
  }

  status(): OsSecretProtectorStatus {
    if (!this.available) return { available: false, reason: this.reason ?? 'unavailable' }
    return { available: true, backend: this.backend }
  }

  protect(plain: Buffer): Buffer {
    if (!this.available) throw new CredentialVaultError('TRUSTED_DEVICE_UNAVAILABLE', 'unavailable')
    if (this.failProtect) throw new Error('Injected protect failure')
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', this.key, iv)
    cipher.setAAD(Buffer.from('fake-os-store:v1', 'utf8'))
    const encrypted = Buffer.concat([cipher.update(plain), cipher.final()])
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted])
  }

  unprotect(protectedData: Buffer): Buffer {
    if (!this.available) throw new CredentialVaultError('TRUSTED_DEVICE_UNAVAILABLE', 'unavailable')
    if (this.failUnprotect) throw new Error('Injected unprotect failure')
    try {
      const iv = protectedData.subarray(0, 12)
      const tag = protectedData.subarray(12, 28)
      const data = protectedData.subarray(28)
      const decipher = createDecipheriv('aes-256-gcm', this.key, iv)
      decipher.setAAD(Buffer.from('fake-os-store:v1', 'utf8'))
      decipher.setAuthTag(tag)
      return Buffer.concat([decipher.update(data), decipher.final()])
    } catch {
      throw new CredentialVaultError('TRUSTED_DEVICE_INVALID', 'not valid for this user or machine')
    }
  }
}

interface TestEnv {
  root: string
  vaultFile: string
  backupDir: string
  trustedDeviceDir: string
  protector: FakeOsProtector
  clock: { current: Date }
  uptime: { current: number }
  boot: { current: string | null }
  createManager: (overrides?: {
    vaultFile?: string
    backupDir?: string
    trustedDeviceDir?: string
    protector?: FakeOsProtector
    now?: () => Date
    uptimeSeconds?: () => number
    bootId?: () => string | null
  }) => CredentialVaultManager
  recordFiles: () => string[]
  readVaultFile: () => VaultFileV1
  managers: CredentialVaultManager[]
}

const envs: TestEnv[] = []

function createEnv(protectorOptions: FakeProtectorOptions = {}): TestEnv {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-trusted-device-'))
  const vaultFile = path.join(root, 'portable', 'chatsy-data', 'credentials', 'vault.json')
  const backupDir = path.join(vaultFile, '..', 'backups')
  const trustedDeviceDir = path.join(root, 'host-appdata', 'ChatsyStudio', 'trusted-devices')
  const protector = new FakeOsProtector(protectorOptions)
  const clock = { current: new Date('2026-12-21T12:00:00.000Z') }
  const uptime = { current: 10_000 }
  const boot = { current: 'test-boot-a' as string | null }
  const managers: CredentialVaultManager[] = []

  const env: TestEnv = {
    root,
    vaultFile,
    backupDir,
    trustedDeviceDir,
    protector,
    clock,
    uptime,
    boot,
    managers,
    createManager(overrides = {}) {
      const manager = new CredentialVaultManager()
      manager.configureForTesting({
        vaultFile: overrides.vaultFile ?? vaultFile,
        backupDir: overrides.backupDir ?? backupDir,
        trustedDeviceDir: overrides.trustedDeviceDir ?? trustedDeviceDir,
        protector: overrides.protector ?? protector,
        now: overrides.now ?? (() => new Date(clock.current)),
        uptimeSeconds: overrides.uptimeSeconds ?? (() => uptime.current),
        bootId: overrides.bootId ?? (() => boot.current)
      })
      managers.push(manager)
      return manager
    },
    recordFiles() {
      if (!fs.existsSync(trustedDeviceDir)) return []
      return fs
        .readdirSync(trustedDeviceDir)
        .filter((name) => name.endsWith('.json'))
        .map((name) => path.join(trustedDeviceDir, name))
    },
    readVaultFile() {
      return JSON.parse(fs.readFileSync(vaultFile, 'utf8')) as VaultFileV1
    }
  }
  envs.push(env)
  return env
}

function readAllFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  const entries: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) entries.push(...readAllFiles(full))
    else if (entry.isFile()) entries.push(fs.readFileSync(full, 'utf8'))
  }
  return entries
}

let env: TestEnv

beforeEach(() => {
  mockMainLoggerService.info.mockClear()
  mockMainLoggerService.warn.mockClear()
  mockMainLoggerService.error.mockClear()
  mockMainLoggerService.debug.mockClear()
  env = createEnv()
})

afterEach(async () => {
  vi.restoreAllMocks()
  for (const item of envs) {
    for (const manager of item.managers) await manager.shutdown()
  }
  for (const item of envs.splice(0)) {
    fs.rmSync(item.root, { recursive: true, force: true })
  }
})

describe('trusted device auto-unlock', () => {
  it('defaults to asking for the master password on every start', () => {
    const first = env.createManager()
    const status = first.initialize(PASSWORD)
    expect(status.unlockMode).toBe('always_ask')
    expect(status.trustedDeviceAvailable).toBe(true)
    expect(status.currentAuthorization).toBeUndefined()
    expect(env.recordFiles()).toEqual([])

    first.lock()
    const second = env.createManager()
    expect(second.tryAutoUnlock()).toBe(false)
    expect(second.getStatus()).toBe('locked')
    second.unlock(PASSWORD)
    expect(second.getStatus()).toBe('unlocked')
    expect(second.getPublicStatus().unlockMode).toBe('always_ask')
    expect(env.recordFiles()).toEqual([])
  })

  it('remembers only for the current session without writing a host authorization', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, 'session')
    expect(first.getPublicStatus().unlockMode).toBe('session')
    expect(env.recordFiles()).toEqual([])

    const second = env.createManager()
    expect(second.tryAutoUnlock()).toBe(false)

    first.lock()
    expect(first.tryAutoUnlock()).toBe(false)
    expect(first.getStatus()).toBe('locked')
  })

  it('auto-unlocks on a later start when remembered until revocation', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    const sealed = first.sealString(SYNTHETIC_SECRET, 'scope:test')
    first.lock()
    const unlocked = first.unlock(PASSWORD, 'until_revoked')
    expect(unlocked.unlockMode).toBe('until_revoked')
    expect(unlocked.currentAuthorization).toMatchObject({
      status: 'active',
      modality: 'until_revoked',
      expiresAt: null
    })
    expect(env.recordFiles()).toHaveLength(1)

    env.clock.current = new Date('2027-06-01T12:00:00.000Z')
    const second = env.createManager()
    expect(second.tryAutoUnlock()).toBe(true)
    expect(second.getStatus()).toBe('unlocked')
    expect(second.getPublicStatus().unlockMode).toBe('until_revoked')
    expect(second.openString(sealed, 'scope:test')).toBe(SYNTHETIC_SECRET)
  })

  it('expires 24-hour authorizations exactly at the deadline', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    const authorizedAt = env.clock.current
    const unlocked = first.unlock(PASSWORD, '24h')
    expect(unlocked.currentAuthorization).toMatchObject({
      status: 'active',
      modality: '24h',
      authorizedAt: authorizedAt.toISOString(),
      expiresAt: new Date(authorizedAt.getTime() + 24 * 60 * 60 * 1000).toISOString()
    })

    env.clock.current = new Date(authorizedAt.getTime() + 24 * 60 * 60 * 1000 - 1000)
    expect(env.createManager().tryAutoUnlock()).toBe(true)

    env.clock.current = new Date(authorizedAt.getTime() + 24 * 60 * 60 * 1000)
    const expired = env.createManager()
    expect(expired.tryAutoUnlock()).toBe(false)
    expect(expired.getStatus()).toBe('locked')
    expect(expired.getPublicStatus().currentAuthorization).toMatchObject({
      status: 'expired',
      modality: '24h'
    })
    expect(expired.getPublicStatus().unlockMode).toBe('always_ask')
    expired.unlock(PASSWORD)
    expect(expired.getStatus()).toBe('unlocked')
  })

  it('expires 7-day authorizations after seven days', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    const authorizedAt = env.clock.current
    first.unlock(PASSWORD, '7d')

    env.clock.current = new Date(authorizedAt.getTime() + 7 * 24 * 60 * 60 * 1000 - 1000)
    expect(env.createManager().tryAutoUnlock()).toBe(true)

    env.clock.current = new Date(authorizedAt.getTime() + 7 * 24 * 60 * 60 * 1000 + 1)
    const expired = env.createManager()
    expect(expired.tryAutoUnlock()).toBe(false)
    expect(expired.getPublicStatus().currentAuthorization?.status).toBe('expired')
  })

  it('manual lock revokes the authorization and blocks auto-unlock until explicit authentication', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    expect(env.recordFiles()).toHaveLength(1)

    const locked = first.lock()
    expect(locked.status).toBe('locked')
    expect(locked.currentAuthorization).toBeUndefined()
    expect(env.recordFiles()).toEqual([])
    expect(first.tryAutoUnlock()).toBe(false)

    const second = env.createManager()
    expect(second.tryAutoUnlock()).toBe(false)
    expect(second.getStatus()).toBe('locked')

    second.unlock(PASSWORD)
    expect(second.getStatus()).toBe('unlocked')
    expect(second.getPublicStatus().unlockMode).toBe('always_ask')
  })

  it('master password change invalidates earlier authorizations cryptographically', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    const oldRecordPath = env.recordFiles()[0]
    const oldRecord = fs.readFileSync(oldRecordPath, 'utf8')
    const oldFile = env.readVaultFile()
    const oldFingerprint = computeVaultFingerprint(oldFile)
    const oldBinding = computeVaultBinding(oldFingerprint, oldFile.trust!.token)

    const changed = first.changePassword(NEW_PASSWORD)
    expect(changed.unlockMode).toBe('always_ask')
    expect(changed.currentAuthorization).toBeUndefined()
    expect(env.recordFiles()).toEqual([])

    // A stale copy of the old record must not unlock the rewrapped vault.
    const newFile = env.readVaultFile()
    const newFingerprint = computeVaultFingerprint(newFile)
    const newBinding = computeVaultBinding(newFingerprint, newFile.trust!.token)
    expect(newFingerprint).not.toBe(oldFingerprint)
    expect(newBinding).not.toBe(oldBinding)
    fs.mkdirSync(env.trustedDeviceDir, { recursive: true })
    fs.writeFileSync(path.join(env.trustedDeviceDir, `${newBinding}.json`), oldRecord, 'utf8')
    const restarted = env.createManager()
    expect(restarted.tryAutoUnlock()).toBe(false)

    expect(() => restarted.unlock(PASSWORD)).toThrow(/Contraseña maestra incorrecta/)
    restarted.unlock(NEW_PASSWORD)
    expect(restarted.getStatus()).toBe('unlocked')
  })

  it('supports revoking current, individual and all host authorizations', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    const [entry] = first.listTrustedDeviceAuthorizations()
    expect(entry).toMatchObject({ isCurrent: true, status: 'active', modality: 'until_revoked' })

    const revoked = first.revokeCurrentTrustedDeviceAuthorization()
    expect(revoked.currentAuthorization).toBeUndefined()
    expect(env.recordFiles()).toEqual([])
    expect(env.createManager().tryAutoUnlock()).toBe(false)

    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    const [secondEntry] = first.listTrustedDeviceAuthorizations()
    first.revokeTrustedDeviceAuthorization(secondEntry.id)
    expect(env.recordFiles()).toEqual([])
    expect(first.getPublicStatus().currentAuthorization).toBeUndefined()
    expect(env.createManager().tryAutoUnlock()).toBe(false)

    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    expect(env.recordFiles()).toHaveLength(1)
    first.forgetAllTrustedDeviceAuthorizations()
    expect(env.recordFiles()).toEqual([])
    expect(first.getPublicStatus().currentAuthorization).toBeUndefined()
    expect(env.createManager().tryAutoUnlock()).toBe(false)
  })

  it('restores strict mode by revoking authorizations and locking the vault', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    expect(env.recordFiles()).toHaveLength(1)

    const strict = first.restoreStrictMode()
    expect(strict.status).toBe('locked')
    expect(strict.unlockMode).toBe('always_ask')
    expect(strict.currentAuthorization).toBeUndefined()
    expect(env.recordFiles()).toEqual([])
    expect(first.isUnlocked()).toBe(false)
    expect(env.createManager().tryAutoUnlock()).toBe(false)

    first.unlock(PASSWORD)
    expect(first.getStatus()).toBe('unlocked')
    expect(env.recordFiles()).toEqual([])
  })

  it('requests the master password and rejects persistent modes when OS storage is unavailable', () => {
    env = createEnv({ available: false })
    const manager = env.createManager()
    manager.initialize(PASSWORD)
    const init = manager.getPublicStatus()
    expect(init.trustedDeviceAvailable).toBe(false)
    expect(init.trustedDeviceReason).toBe('unavailable')
    manager.lock()

    expect(() => manager.unlock(PASSWORD, 'until_revoked')).toThrow(CredentialVaultError)
    try {
      manager.unlock(PASSWORD, 'until_revoked')
    } catch (error) {
      expect((error as CredentialVaultError).code).toBe('TRUSTED_DEVICE_UNAVAILABLE')
    }
    expect(manager.getStatus()).toBe('locked')
    expect(env.recordFiles()).toEqual([])
    manager.unlock(PASSWORD)
    expect(manager.getStatus()).toBe('unlocked')
  })

  it('fails closed on corrupt or tampered authorization records', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, '24h')
    const [recordPath] = env.recordFiles()

    fs.writeFileSync(recordPath, '{not-json', 'utf8')
    const corrupt = env.createManager()
    expect(corrupt.tryAutoUnlock()).toBe(false)
    expect(corrupt.getStatus()).toBe('locked')
    expect(corrupt.getPublicStatus().currentAuthorization?.status).toBe('corrupt')
    expect(corrupt.listTrustedDeviceAuthorizations()[0]).toMatchObject({ status: 'corrupt' })
    corrupt.revokeCurrentTrustedDeviceAuthorization()
    expect(env.recordFiles()).toEqual([])
    corrupt.unlock(PASSWORD)
    expect(corrupt.getStatus()).toBe('unlocked')

    corrupt.lock()
    corrupt.unlock(PASSWORD, '24h')
    const [secondRecordPath] = env.recordFiles()
    const record = JSON.parse(fs.readFileSync(secondRecordPath, 'utf8'))
    const extendedAuthorization = new Date(env.clock.current.getTime() - 60_000).toISOString()
    record.authorizedAt = extendedAuthorization
    record.expiresAt = new Date(Date.parse(extendedAuthorization) + 24 * 60 * 60 * 1000).toISOString()
    fs.writeFileSync(secondRecordPath, JSON.stringify(record), 'utf8')
    const tampered = env.createManager()
    expect(tampered.tryAutoUnlock()).toBe(false)
    expect(tampered.getStatus()).toBe('locked')
    tampered.unlock(PASSWORD)
    expect(tampered.getStatus()).toBe('unlocked')
  })

  it('does not unlock a copied profile for another user or machine, but keeps manual portability', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    const [recordPath] = env.recordFiles()
    const recordContent = fs.readFileSync(recordPath)

    // A profile copied to another folder/drive letter on the same host/user keeps auto-unlock.
    const copyVault = (label: string) => {
      const copiedVaultFile = path.join(env.root, label, 'credentials', 'vault.json')
      const copiedBackupDir = path.join(env.root, label, 'credentials', 'backups')
      fs.mkdirSync(path.dirname(copiedVaultFile), { recursive: true })
      fs.copyFileSync(env.vaultFile, copiedVaultFile)
      fs.mkdirSync(copiedBackupDir, { recursive: true })
      return { copiedVaultFile, copiedBackupDir }
    }

    const movedCopy = copyVault('drive-e-copy')
    const moved = env.createManager({
      vaultFile: movedCopy.copiedVaultFile,
      backupDir: movedCopy.copiedBackupDir
    })
    expect(moved.tryAutoUnlock()).toBe(true)

    // Another user/machine has its own OS-protected store; copying the record file is useless.
    const otherCopy = copyVault('copied-profile')
    const otherTrustedDir = path.join(env.root, 'other-host', 'trusted-devices')
    fs.mkdirSync(otherTrustedDir, { recursive: true })
    const otherProtector = new FakeOsProtector({ backend: 'dpapi' })
    fs.writeFileSync(path.join(otherTrustedDir, path.basename(recordPath)), recordContent)
    const otherHost = env.createManager({
      vaultFile: otherCopy.copiedVaultFile,
      backupDir: otherCopy.copiedBackupDir,
      trustedDeviceDir: otherTrustedDir,
      protector: otherProtector
    })
    expect(otherHost.tryAutoUnlock()).toBe(false)
    expect(otherHost.getStatus()).toBe('locked')
    otherHost.unlock(PASSWORD)
    expect(otherHost.getStatus()).toBe('unlocked')

    // Same protected blob presented to a different OS-protected key also fails closed.
    const sameStoreCopy = copyVault('same-store-other-user')
    const sameStoreDifferentUser = env.createManager({
      vaultFile: sameStoreCopy.copiedVaultFile,
      backupDir: sameStoreCopy.copiedBackupDir,
      protector: otherProtector
    })
    expect(sameStoreDifferentUser.tryAutoUnlock()).toBe(false)
    sameStoreDifferentUser.unlock(PASSWORD)
    expect(sameStoreDifferentUser.getStatus()).toBe('unlocked')
  })

  it('works with legacy v0.3.1 vault files without a trust token', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    const legacy = { ...env.readVaultFile() } as Record<string, unknown>
    delete legacy.trust
    fs.writeFileSync(env.vaultFile, JSON.stringify(legacy, null, 2), 'utf8')
    expect(isValidVaultFile(legacy)).toBe(true)

    const legacyManager = env.createManager()
    expect(legacyManager.unlock(PASSWORD).status).toBe('unlocked')
    legacyManager.lock()
    legacyManager.unlock(PASSWORD, 'until_revoked')
    expect(env.readVaultFile().trust).toBeDefined()
    expect(env.createManager().tryAutoUnlock()).toBe(true)
  })

  it('fails safely when authorization persistence throws or the store is unusable', () => {
    env = createEnv({ failProtect: true })
    const manager = env.createManager()
    manager.initialize(PASSWORD)
    manager.lock()
    expect(() => manager.unlock(PASSWORD, 'until_revoked')).toThrow(/No se pudo guardar la autorización/)
    expect(manager.getStatus()).toBe('locked')
    expect(env.recordFiles()).toEqual([])
    expect(isValidVaultFile(env.readVaultFile())).toBe(true)
    manager.unlock(PASSWORD)
    expect(manager.getStatus()).toBe('unlocked')

    const blockedEnv = createEnv()
    fs.mkdirSync(path.dirname(blockedEnv.trustedDeviceDir), { recursive: true })
    fs.writeFileSync(blockedEnv.trustedDeviceDir, 'not-a-directory', 'utf8')
    const blocked = blockedEnv.createManager()
    blocked.initialize(PASSWORD)
    blocked.lock()
    expect(() => blocked.unlock(PASSWORD, 'until_revoked')).toThrow(CredentialVaultError)
    expect(blocked.getStatus()).toBe('locked')
    blocked.unlock(PASSWORD)
    expect(blocked.getStatus()).toBe('unlocked')
  })

  it('does not expose secrets in IPC status, logs, vault file or authorization records', () => {
    const manager = env.createManager()
    manager.initialize(PASSWORD)
    const dek = manager.getDekOrThrow()
    manager.sealString(SYNTHETIC_SECRET, 'scope:test')
    manager.lock()
    manager.unlock(PASSWORD, 'until_revoked')
    const statusJson = JSON.stringify(manager.getPublicStatus())
    const files = [
      ...readAllFiles(path.dirname(env.vaultFile)),
      ...readAllFiles(env.trustedDeviceDir),
      ...readAllFiles(env.root)
    ]
    const loggerCalls = JSON.stringify([
      ...mockMainLoggerService.info.mock.calls,
      ...mockMainLoggerService.warn.mock.calls,
      ...mockMainLoggerService.error.mock.calls,
      ...mockMainLoggerService.debug.mock.calls
    ])
    const forbidden = [PASSWORD, SYNTHETIC_SECRET, dek.toString('hex'), dek.toString('base64')]
    for (const value of forbidden) {
      expect(statusJson).not.toContain(value)
      expect(loggerCalls).not.toContain(value)
      for (const content of files) expect(content).not.toContain(value)
    }
  })

  it('stores no raw DEK and requires the OS wrapper plus matching AAD', () => {
    const manager = env.createManager()
    manager.initialize(PASSWORD)
    const dek = Buffer.from(manager.getDekOrThrow())
    manager.lock()
    manager.unlock(PASSWORD, 'until_revoked')
    const [recordPath] = env.recordFiles()
    const record = JSON.parse(fs.readFileSync(recordPath, 'utf8'))
    const serialized = JSON.stringify(record)
    expect(serialized).not.toContain(dek.toString('hex'))
    expect(serialized).not.toContain(dek.toString('base64'))
    expect(record.protectedWrapKey).not.toBe(dek.toString('base64'))
    expect(Buffer.from(record.wrappedDek.data, 'base64').equals(dek)).toBe(false)

    const wrapKey = env.protector.unprotect(Buffer.from(record.protectedWrapKey, 'base64'))
    expect(wrapKey).toHaveLength(32)
    const store = new TrustedDeviceStore({
      directory: env.trustedDeviceDir,
      protector: env.protector,
      now: () => new Date(env.clock.current),
      bootId: () => env.boot.current
    })
    expect(() => openBuffer(wrapKey, record.wrappedDek, 'wrong-aad')).toThrow(CredentialVaultError)
    expect(store.list(env.readVaultFile(), env.clock.current)[0]).toMatchObject({ status: 'active' })
  })

  it('keeps trusted-device source code free of network dependencies', () => {
    const sources = ['trustedDevice.ts', 'trustedDeviceStorage.ts', 'credentialVault.ts'].map((name) =>
      fs.readFileSync(path.join(import.meta.dirname, '..', name), 'utf8')
    )
    for (const source of sources) {
      expect(source).not.toMatch(/from ['"]node:(?:http|https|net|tls)['"]/)
      expect(source).not.toMatch(/\bfetch\s*\(/)
      expect(source).not.toContain('net.request')
      expect(source).not.toContain('XMLHttpRequest')
    }
  })

  it('derives storage availability without accepting insecure Linux backends', () => {
    expect(resolveTrustedDeviceStorageStatus('win32', true)).toEqual({ available: true, backend: 'dpapi' })
    expect(resolveTrustedDeviceStorageStatus('darwin', true)).toEqual({ available: true, backend: 'keychain' })
    expect(resolveTrustedDeviceStorageStatus('linux', true, 'gnome_libsecret')).toEqual({
      available: true,
      backend: 'gnome_libsecret'
    })
    expect(resolveTrustedDeviceStorageStatus('linux', true, 'kwallet6')).toEqual({
      available: true,
      backend: 'kwallet6'
    })
    expect(resolveTrustedDeviceStorageStatus('linux', true, 'basic_text')).toMatchObject({
      available: false,
      reason: 'insecure_backend'
    })
    expect(resolveTrustedDeviceStorageStatus('linux', true, 'unknown')).toMatchObject({
      available: false,
      reason: 'not_ready'
    })
    expect(resolveTrustedDeviceStorageStatus('linux', false, 'gnome_libsecret')).toMatchObject({
      available: false,
      reason: 'unavailable'
    })
    expect(resolveTrustedDeviceStorageStatus('aix', true)).toMatchObject({
      available: false,
      reason: 'unsupported_platform'
    })
  })

  it('production protector fails closed when safeStorage is absent', () => {
    const protector = createElectronSecretProtector()
    expect(protector.status().available).toBe(false)
    expect(() => protector.protect(Buffer.alloc(32))).toThrow(CredentialVaultError)
  })
})

describe('020-B trusted device hardening regressions', () => {
  function clockFiles(envToUse: TestEnv): string[] {
    if (!fs.existsSync(envToUse.trustedDeviceDir)) return []
    return fs
      .readdirSync(envToUse.trustedDeviceDir)
      .filter((name) => name.endsWith('.clock'))
      .map((name) => path.join(envToUse.trustedDeviceDir, name))
  }

  it('rejects clock rollback after 24h and 7d expiry, including exact boundary (A-01)', () => {
    const day = 24 * 60 * 60 * 1000
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    const t0 = env.clock.current.getTime()
    first.unlock(PASSWORD, '24h')

    env.clock.current = new Date(t0 + day - 1)
    env.uptime.current += 24 * 60 * 60
    expect(env.createManager().tryAutoUnlock()).toBe(true)

    env.clock.current = new Date(t0 + day)
    env.uptime.current += 1
    const expired = env.createManager()
    expect(expired.tryAutoUnlock()).toBe(false)
    expect(expired.getPublicStatus().currentAuthorization?.status).toBe('expired')
    expect(expired.getPublicStatus().unlockMode).toBe('always_ask')

    env.clock.current = new Date(t0 + day - 60 * 60 * 1000)
    const rolledBack = env.createManager()
    expect(rolledBack.tryAutoUnlock()).toBe(false)
    expect(rolledBack.getStatus()).toBe('locked')
    expect(rolledBack.getPublicStatus().currentAuthorization?.status).not.toBe('active')
    expect(rolledBack.getPublicStatus().unlockMode).toBe('always_ask')
    rolledBack.unlock(PASSWORD)
    expect(rolledBack.getStatus()).toBe('unlocked')

    env = createEnv()
    const weekFirst = env.createManager()
    weekFirst.initialize(PASSWORD)
    weekFirst.lock()
    const weekT0 = env.clock.current.getTime()
    weekFirst.unlock(PASSWORD, '7d')
    const week = 7 * day
    env.clock.current = new Date(weekT0 + week - 1)
    expect(env.createManager().tryAutoUnlock()).toBe(true)
    env.clock.current = new Date(weekT0 + week)
    expect(env.createManager().tryAutoUnlock()).toBe(false)
    env.clock.current = new Date(weekT0 + week - day)
    const weekRolledBack = env.createManager()
    expect(weekRolledBack.tryAutoUnlock()).toBe(false)
    expect(weekRolledBack.getPublicStatus().currentAuthorization?.status).not.toBe('active')
    expect(weekRolledBack.getPublicStatus().unlockMode).toBe('always_ask')
  })

  it('rejects authorizations created with a future clock and recovers only after password auth (A-02)', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    env.clock.current = new Date('2030-01-01T00:00:00.000Z')
    first.unlock(PASSWORD, '24h')
    expect(env.recordFiles()).toHaveLength(1)

    env.clock.current = new Date('2026-12-21T12:00:00.000Z')
    const corrected = env.createManager()
    expect(corrected.tryAutoUnlock()).toBe(false)
    expect(corrected.getStatus()).toBe('locked')
    expect(corrected.getPublicStatus().currentAuthorization?.status).not.toBe('active')
    expect(corrected.getPublicStatus().unlockMode).toBe('always_ask')
    expect(corrected.getPublicStatus().trustedDeviceError).toBeDefined()

    corrected.unlock(PASSWORD, '24h')
    const fresh = env.createManager()
    expect(fresh.tryAutoUnlock()).toBe(true)
    expect(fresh.getPublicStatus().currentAuthorization?.status).toBe('active')
  })

  it('requires the master password after a restart within the TTL for 24h and 7d authorizations (TDA-02 / E20-01)', async () => {
    const hour = 60 * 60 * 1000
    const day = 24 * hour

    // E20-01 probe: authorize 24h, observe expiry, reboot (uptime drops) and
    // move the wall clock to one second before the original deadline.
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    const t0 = env.clock.current.getTime()
    first.unlock(PASSWORD, '24h')
    await first.shutdown()

    env.clock.current = new Date(t0 + day)
    env.uptime.current += 24 * 60 * 60
    const expired = env.createManager()
    expect(expired.tryAutoUnlock()).toBe(false)

    env.clock.current = new Date(t0 + day - 1000)
    env.uptime.current = 10
    const afterReboot = env.createManager()
    expect(afterReboot.tryAutoUnlock()).toBe(false)
    expect(afterReboot.getStatus()).toBe('locked')
    expect(afterReboot.getPublicStatus().currentAuthorization).toMatchObject({
      status: 'unverified',
      reason: 'clock_restart',
      modality: '24h'
    })
    expect(afterReboot.getPublicStatus().unlockMode).toBe('always_ask')
    expect(afterReboot.getPublicStatus().trustedDeviceError).toBeDefined()

    // Explicit password authentication re-establishes a fresh baseline.
    afterReboot.unlock(PASSWORD, '24h')
    expect(afterReboot.getStatus()).toBe('unlocked')
    expect(env.createManager().tryAutoUnlock()).toBe(true)

    // A reboot cannot be hidden by letting the new uptime surpass the old
    // baseline: the protected per-boot identifier still differs.
    env = createEnv()
    const maskedFirst = env.createManager()
    maskedFirst.initialize(PASSWORD)
    maskedFirst.lock()
    const maskedT0 = env.clock.current.getTime()
    maskedFirst.unlock(PASSWORD, '24h')
    await maskedFirst.shutdown()
    env.uptime.current = 20_000
    env.clock.current = new Date(maskedT0 + day - 1000)
    env.boot.current = 'test-boot-b'
    const maskedReboot = env.createManager()
    expect(maskedReboot.tryAutoUnlock()).toBe(false)
    expect(maskedReboot.getStatus()).toBe('locked')
    expect(maskedReboot.getPublicStatus().currentAuthorization).toMatchObject({
      status: 'unverified',
      reason: 'clock_restart',
      modality: '24h'
    })
    expect(maskedReboot.getPublicStatus().unlockMode).toBe('always_ask')
    maskedReboot.unlock(PASSWORD, '24h')
    expect(env.createManager().tryAutoUnlock()).toBe(true)

    // Legacy anchors without a boot identifier are unverifiable on a platform
    // that can provide one, so time-limited modalities fail closed once.
    env = createEnv()
    const legacyFirst = env.createManager({ bootId: () => null })
    legacyFirst.initialize(PASSWORD)
    legacyFirst.lock()
    const legacyT0 = env.clock.current.getTime()
    legacyFirst.unlock(PASSWORD, '24h')
    await legacyFirst.shutdown()
    env.clock.current = new Date(legacyT0 + hour)
    const legacyAnchor = env.createManager()
    expect(legacyAnchor.tryAutoUnlock()).toBe(false)
    expect(legacyAnchor.getStatus()).toBe('locked')
    expect(legacyAnchor.getPublicStatus().currentAuthorization).toMatchObject({
      status: 'unverified',
      reason: 'clock_restart',
      modality: '24h'
    })
    legacyAnchor.unlock(PASSWORD, '24h')
    expect(env.createManager().tryAutoUnlock()).toBe(true)

    // The same restart rule applies to 7-day authorizations inside their TTL.
    env = createEnv()
    const weekFirst = env.createManager()
    weekFirst.initialize(PASSWORD)
    weekFirst.lock()
    const weekT0 = env.clock.current.getTime()
    weekFirst.unlock(PASSWORD, '7d')
    await weekFirst.shutdown()

    env.uptime.current = 5
    env.clock.current = new Date(weekT0 + 6 * day)
    const weekAfterRestart = env.createManager()
    expect(weekAfterRestart.tryAutoUnlock()).toBe(false)
    expect(weekAfterRestart.getStatus()).toBe('locked')
    expect(weekAfterRestart.getPublicStatus().currentAuthorization).toMatchObject({
      status: 'unverified',
      reason: 'clock_restart',
      modality: '7d'
    })
    expect(weekAfterRestart.getPublicStatus().unlockMode).toBe('always_ask')
    expect(weekAfterRestart.getPublicStatus().trustedDeviceError).toBeDefined()
    weekAfterRestart.unlock(PASSWORD, '7d')
    expect(env.createManager().tryAutoUnlock()).toBe(true)

    // An unavailable uptime reading is an unverifiable discontinuity, not a
    // reason to trust the wall clock alone.
    env = createEnv()
    const nanFirst = env.createManager()
    nanFirst.initialize(PASSWORD)
    nanFirst.lock()
    const nanT0 = env.clock.current.getTime()
    nanFirst.unlock(PASSWORD, '24h')
    env.clock.current = new Date(nanT0 + hour)
    const unverifiable = env.createManager({ uptimeSeconds: () => Number.NaN })
    expect(unverifiable.tryAutoUnlock()).toBe(false)
    expect(unverifiable.getStatus()).toBe('locked')
    expect(unverifiable.getPublicStatus().currentAuthorization?.status).toBe('unverified')
    expect(unverifiable.getPublicStatus().unlockMode).toBe('always_ask')
    expect(unverifiable.getPublicStatus().trustedDeviceError).toBeDefined()
  })

  it('rejects 24h and 7d auto-unlock when boot identity is missing, invalid or unreadable (F20-01)', async () => {
    const hour = 60 * 60 * 1000
    const day = 24 * hour

    // Both the anchor and the current observation lack a boot identifier.
    env = createEnv()
    env.uptime.current = 100
    const bothNullFirst = env.createManager({ bootId: () => null })
    bothNullFirst.initialize(PASSWORD)
    bothNullFirst.lock()
    const bothNullT0 = env.clock.current.getTime()
    bothNullFirst.unlock(PASSWORD, '24h')
    await bothNullFirst.shutdown()
    env.clock.current = new Date(bothNullT0 + day - 1000)
    env.uptime.current = 101
    const bothNull = env.createManager({ bootId: () => null })
    expect(bothNull.tryAutoUnlock()).toBe(false)
    expect(bothNull.getStatus()).toBe('locked')
    expect(bothNull.getPublicStatus().currentAuthorization).toMatchObject({
      status: 'unverified',
      reason: 'clock_restart',
      modality: '24h'
    })
    expect(bothNull.getPublicStatus().unlockMode).toBe('always_ask')
    expect(bothNull.getPublicStatus().trustedDeviceError).toBeDefined()
    bothNull.unlock(PASSWORD, '24h')
    expect(bothNull.getStatus()).toBe('unlocked')

    // The anchor has an identifier but the current observation cannot read one.
    env = createEnv()
    const anchorFirst = env.createManager()
    anchorFirst.initialize(PASSWORD)
    anchorFirst.lock()
    const anchorT0 = env.clock.current.getTime()
    anchorFirst.unlock(PASSWORD, '24h')
    await anchorFirst.shutdown()
    env.clock.current = new Date(anchorT0 + 100_000)
    env.uptime.current += 100
    const currentNull = env.createManager({ bootId: () => null })
    expect(currentNull.tryAutoUnlock()).toBe(false)
    expect(currentNull.getStatus()).toBe('locked')
    expect(currentNull.getPublicStatus().currentAuthorization).toMatchObject({
      status: 'unverified',
      reason: 'clock_restart'
    })
    expect(currentNull.getPublicStatus().unlockMode).toBe('always_ask')

    // A throwing provider is an unverifiable discontinuity and fails closed.
    const providerFailure = env.createManager({
      bootId: () => {
        throw new Error('injected boot identity failure')
      }
    })
    expect(providerFailure.tryAutoUnlock()).toBe(false)
    expect(providerFailure.getStatus()).toBe('locked')
    expect(providerFailure.getPublicStatus().currentAuthorization).toMatchObject({
      status: 'unverified',
      reason: 'clock_restart'
    })

    // The same rule applies to 7-day authorizations when the current boot id is unavailable.
    env = createEnv()
    const weekFirst = env.createManager()
    weekFirst.initialize(PASSWORD)
    weekFirst.lock()
    const weekT0 = env.clock.current.getTime()
    weekFirst.unlock(PASSWORD, '7d')
    await weekFirst.shutdown()
    env.clock.current = new Date(weekT0 + hour)
    env.uptime.current += 60 * 60
    const weekCurrentNull = env.createManager({ bootId: () => null })
    expect(weekCurrentNull.tryAutoUnlock()).toBe(false)
    expect(weekCurrentNull.getPublicStatus().currentAuthorization).toMatchObject({
      status: 'unverified',
      reason: 'clock_restart',
      modality: '7d'
    })

    // Transient null is not cached: a later successful read is evaluated again.
    env = createEnv()
    const transientFirst = env.createManager()
    transientFirst.initialize(PASSWORD)
    transientFirst.lock()
    const transientT0 = env.clock.current.getTime()
    transientFirst.unlock(PASSWORD, '24h')
    await transientFirst.shutdown()
    env.clock.current = new Date(transientT0 + 100_000)
    env.uptime.current += 100
    let bootReads = 0
    const transient = env.createManager({
      bootId: () => {
        bootReads += 1
        return bootReads === 1 ? null : 'test-boot-a'
      }
    })
    expect(transient.tryAutoUnlock()).toBe(false)
    expect(transient.getStatus()).toBe('locked')
    expect(transient.getPublicStatus().currentAuthorization?.status).toBe('unverified')
    expect(transient.tryAutoUnlock()).toBe(true)
    expect(transient.getStatus()).toBe('unlocked')
    expect(transient.getPublicStatus().currentAuthorization).toMatchObject({
      status: 'active',
      modality: '24h'
    })

    // until_revoked keeps its own policy when no boot identifier is available.
    env = createEnv()
    const revokedFirst = env.createManager({ bootId: () => null })
    revokedFirst.initialize(PASSWORD)
    revokedFirst.lock()
    const revokedT0 = env.clock.current.getTime()
    revokedFirst.unlock(PASSWORD, 'until_revoked')
    await revokedFirst.shutdown()
    env.clock.current = new Date(revokedT0 + hour)
    env.uptime.current = 5
    const revokedAfterRestart = env.createManager({ bootId: () => null })
    expect(revokedAfterRestart.tryAutoUnlock()).toBe(true)
    expect(revokedAfterRestart.getStatus()).toBe('unlocked')
    expect(revokedAfterRestart.getPublicStatus().unlockMode).toBe('until_revoked')

    // An invalid protected boot identifier is an unverifiable anchor and fails
    // closed even when the current identity is readable.
    env = createEnv()
    const invalidFirst = env.createManager()
    invalidFirst.initialize(PASSWORD)
    invalidFirst.lock()
    invalidFirst.unlock(PASSWORD, '24h')
    await invalidFirst.shutdown()
    const [invalidClockPath] = clockFiles(env)
    expect(invalidClockPath).toBeDefined()
    const invalidOuter = JSON.parse(fs.readFileSync(invalidClockPath, 'utf8')) as { protected: string }
    const invalidPayload = JSON.parse(
      env.protector.unprotect(Buffer.from(invalidOuter.protected, 'base64')).toString('utf8')
    ) as {
      bootId?: string
    }
    invalidPayload.bootId = 'invalid boot id'
    invalidOuter.protected = env.protector
      .protect(Buffer.from(JSON.stringify(invalidPayload), 'utf8'))
      .toString('base64')
    fs.writeFileSync(invalidClockPath, JSON.stringify(invalidOuter, null, 2), 'utf8')
    const invalidAnchor = env.createManager()
    expect(invalidAnchor.tryAutoUnlock()).toBe(false)
    expect(invalidAnchor.getStatus()).toBe('locked')
    expect(invalidAnchor.getPublicStatus().currentAuthorization).toMatchObject({
      status: 'unverified',
      modality: '24h'
    })
    expect(invalidAnchor.getPublicStatus().unlockMode).toBe('always_ask')
  })

  it('keeps until_revoked auto-unlock across a restart while rejecting clock rollback', async () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    const t0 = env.clock.current.getTime()
    first.unlock(PASSWORD, 'until_revoked')
    await first.shutdown()

    env.uptime.current = 5
    env.clock.current = new Date(t0 + 60 * 60 * 1000)
    const afterRestart = env.createManager()
    expect(afterRestart.tryAutoUnlock()).toBe(true)
    expect(afterRestart.getStatus()).toBe('unlocked')
    expect(afterRestart.getPublicStatus().currentAuthorization).toMatchObject({
      status: 'active',
      modality: 'until_revoked'
    })
    expect(afterRestart.getPublicStatus().unlockMode).toBe('until_revoked')

    env.clock.current = new Date(t0 - 60 * 60 * 1000)
    const rolledBack = env.createManager()
    expect(rolledBack.tryAutoUnlock()).toBe(false)
    expect(rolledBack.getStatus()).toBe('locked')
    expect(rolledBack.getPublicStatus().currentAuthorization?.status).not.toBe('active')
    expect(rolledBack.getPublicStatus().unlockMode).toBe('always_ask')
  })

  it('fails closed on missing, corrupt or uptime-inconsistent temporal anchors (R-02)', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    const [clockPath] = clockFiles(env)
    expect(clockPath).toBeDefined()

    fs.writeFileSync(clockPath, '{not-valid-json', 'utf8')
    const corruptClock = env.createManager()
    expect(corruptClock.tryAutoUnlock()).toBe(false)
    expect(corruptClock.getPublicStatus().currentAuthorization?.status).toBe('unverified')
    expect(corruptClock.getPublicStatus().unlockMode).toBe('always_ask')
    expect(corruptClock.getPublicStatus().trustedDeviceError).toBeDefined()

    corruptClock.unlock(PASSWORD, 'until_revoked')
    expect(env.createManager().tryAutoUnlock()).toBe(true)

    const [recreatedClock] = clockFiles(env)
    fs.rmSync(recreatedClock, { force: true })
    const missingClock = env.createManager()
    expect(missingClock.tryAutoUnlock()).toBe(false)
    expect(missingClock.getPublicStatus().currentAuthorization?.status).toBe('unverified')
    expect(missingClock.getPublicStatus().unlockMode).toBe('always_ask')

    missingClock.unlock(PASSWORD, 'until_revoked')
    const t0 = env.clock.current.getTime()
    env.clock.current = new Date(t0 + 30_000)
    env.uptime.current += 120
    const drifts = env.createManager()
    expect(drifts.tryAutoUnlock()).toBe(false)
    expect(drifts.getPublicStatus().currentAuthorization?.status).toBe('unverified')
    expect(drifts.getPublicStatus().unlockMode).toBe('always_ask')
  })

  it('rotates the trust token on lock even when the host store is absent or unreadable (A-08)', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    const tokenBefore = env.readVaultFile().trust!.token
    const movedDir = `${env.trustedDeviceDir}-moved`
    fs.renameSync(env.trustedDeviceDir, movedDir)

    const locked = first.lock()
    expect(locked.status).toBe('locked')
    expect(locked.unlockMode).toBe('always_ask')
    expect(env.readVaultFile().trust!.token).not.toBe(tokenBefore)

    fs.renameSync(movedDir, env.trustedDeviceDir)
    const next = env.createManager()
    expect(next.tryAutoUnlock()).toBe(false)
    expect(next.getStatus()).toBe('locked')
    next.unlock(PASSWORD)
    expect(next.getStatus()).toBe('unlocked')

    next.lock()
    next.unlock(PASSWORD, 'until_revoked')
    const tokenBeforeUnreadable = env.readVaultFile().trust!.token
    const backupDir = `${env.trustedDeviceDir}-backup`
    fs.renameSync(env.trustedDeviceDir, backupDir)
    fs.writeFileSync(env.trustedDeviceDir, 'not-a-directory', 'utf8')

    const unreadable = env.createManager()
    const lockedUnreadable = unreadable.lock()
    expect(lockedUnreadable.status).toBe('locked')
    expect(lockedUnreadable.trustedDeviceError).toBeDefined()
    expect(env.readVaultFile().trust!.token).not.toBe(tokenBeforeUnreadable)

    fs.rmSync(env.trustedDeviceDir, { force: true })
    fs.renameSync(backupDir, env.trustedDeviceDir)
    const afterUnreadable = env.createManager()
    expect(afterUnreadable.tryAutoUnlock()).toBe(false)
    expect(afterUnreadable.getStatus()).toBe('locked')
  })

  it('rotates the trust token on always_ask/session unlock with an unreadable store (A-09)', () => {
    for (const modality of ['always_ask', 'session'] as const) {
      env = createEnv()
      const first = env.createManager()
      first.initialize(PASSWORD)
      first.lock()
      first.unlock(PASSWORD, 'until_revoked')
      const tokenBefore = env.readVaultFile().trust!.token
      const backupDir = `${env.trustedDeviceDir}-backup`
      fs.renameSync(env.trustedDeviceDir, backupDir)
      fs.writeFileSync(env.trustedDeviceDir, 'not-a-directory', 'utf8')

      const second = env.createManager()
      const unlocked = second.unlock(PASSWORD, modality)
      expect(unlocked.status).toBe('unlocked')
      expect(unlocked.unlockMode).toBe(modality)
      expect(unlocked.trustedDeviceError).toBeDefined()
      expect(env.readVaultFile().trust!.token).not.toBe(tokenBefore)

      fs.rmSync(env.trustedDeviceDir, { force: true })
      fs.renameSync(backupDir, env.trustedDeviceDir)
      const next = env.createManager()
      expect(next.tryAutoUnlock()).toBe(false)
      expect(next.getStatus()).toBe('locked')
      next.unlock(PASSWORD)
      expect(next.getStatus()).toBe('unlocked')
    }
  })

  it('distinguishes unreadable stores, reports explicit errors and rotates token on current revocation', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    const tokenBefore = env.readVaultFile().trust!.token
    const backupDir = `${env.trustedDeviceDir}-backup`
    fs.renameSync(env.trustedDeviceDir, backupDir)
    fs.writeFileSync(env.trustedDeviceDir, 'not-a-directory', 'utf8')

    expect(() => first.listTrustedDeviceAuthorizations()).toThrow(CredentialVaultError)
    try {
      first.listTrustedDeviceAuthorizations()
    } catch (error) {
      expect((error as CredentialVaultError).code).toBe('TRUSTED_DEVICE_STORE_UNREADABLE')
    }

    const revoked = first.revokeCurrentTrustedDeviceAuthorization()
    expect(revoked.status).toBe('unlocked')
    expect(revoked.trustedDeviceError).toBeDefined()
    expect(env.readVaultFile().trust!.token).not.toBe(tokenBefore)

    fs.rmSync(env.trustedDeviceDir, { force: true })
    fs.renameSync(backupDir, env.trustedDeviceDir)
    expect(env.createManager().tryAutoUnlock()).toBe(false)
  })

  it('propagates vault write failure and leaves a fail-closed revocation marker', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    const tokenBefore = env.readVaultFile().trust!.token
    const failVaultWrite = (manager: CredentialVaultManager) => {
      ;(manager as unknown as { persistVaultFile: () => void }).persistVaultFile = () => {
        throw new CredentialVaultError('TRUSTED_DEVICE_PERSISTENCE_FAILED', 'synthetic vault write failure')
      }
    }
    failVaultWrite(first)

    expect(() => first.lock()).toThrow(CredentialVaultError)
    expect(first.getStatus()).toBe('locked')
    expect(() => first.getDekOrThrow()).toThrow(CredentialVaultError)
    expect(env.readVaultFile().trust!.token).toBe(tokenBefore)
    const markerPath = path.join(path.dirname(env.vaultFile), 'vault.trust-revocation.json')
    expect(fs.existsSync(markerPath)).toBe(true)

    const blocked = env.createManager()
    expect(blocked.tryAutoUnlock()).toBe(false)
    expect(blocked.getStatus()).toBe('locked')
    blocked.unlock(PASSWORD)
    expect(blocked.getStatus()).toBe('unlocked')
    expect(fs.existsSync(markerPath)).toBe(false)

    env = createEnv()
    const unlockFirst = env.createManager()
    unlockFirst.initialize(PASSWORD)
    unlockFirst.lock()
    unlockFirst.unlock(PASSWORD, 'until_revoked')
    const tokenBeforeUnlock = env.readVaultFile().trust!.token
    const fresh = env.createManager()
    failVaultWrite(fresh)
    expect(() => fresh.unlock(PASSWORD, 'always_ask')).toThrow(CredentialVaultError)
    expect(fresh.getStatus()).toBe('locked')
    expect(env.readVaultFile().trust!.token).toBe(tokenBeforeUnlock)

    const blockedUnlock = env.createManager()
    expect(blockedUnlock.tryAutoUnlock()).toBe(false)
    expect(blockedUnlock.getStatus()).toBe('locked')
    blockedUnlock.unlock(PASSWORD)
    expect(blockedUnlock.getStatus()).toBe('unlocked')
  })

  it('does not report active status for tampered or unprotectable authorizations (A-07 / R-06)', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, '24h')
    const [recordPath] = env.recordFiles()
    const record = JSON.parse(fs.readFileSync(recordPath, 'utf8'))
    const shiftedAuthorization = new Date(env.clock.current.getTime() - 60_000).toISOString()
    record.authorizedAt = shiftedAuthorization
    record.expiresAt = new Date(Date.parse(shiftedAuthorization) + 24 * 60 * 60 * 1000).toISOString()
    fs.writeFileSync(recordPath, JSON.stringify(record), 'utf8')

    const tampered = env.createManager()
    expect(tampered.tryAutoUnlock()).toBe(false)
    const tamperedStatus = tampered.getPublicStatus()
    expect(tamperedStatus.currentAuthorization?.status).not.toBe('active')
    expect(tamperedStatus.unlockMode).toBe('always_ask')
    expect(tamperedStatus.trustedDeviceError).toBeDefined()

    env = createEnv()
    const healthy = env.createManager()
    healthy.initialize(PASSWORD)
    healthy.lock()
    healthy.unlock(PASSWORD, '24h')
    env.protector.available = false
    const unavailable = env.createManager()
    expect(unavailable.tryAutoUnlock()).toBe(false)
    const unavailableStatus = unavailable.getPublicStatus()
    expect(unavailableStatus.trustedDeviceAvailable).toBe(false)
    expect(unavailableStatus.currentAuthorization?.status).toBe('unverified')
    expect(unavailableStatus.unlockMode).toBe('always_ask')
    expect(() => unavailable.unlock(PASSWORD, 'until_revoked')).toThrow(CredentialVaultError)
    unavailable.unlock(PASSWORD, 'always_ask')
    expect(unavailable.getStatus()).toBe('unlocked')
    env.protector.available = true
    expect(env.createManager().tryAutoUnlock()).toBe(false)
  })

  it('persists strict portable mode, blocks persistent unlock and permits explicit disable (R-05)', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    expect(env.recordFiles()).toHaveLength(1)

    const strict = first.restoreStrictMode()
    expect(strict.strictMode).toBe(true)
    expect(strict.status).toBe('locked')
    expect(strict.unlockMode).toBe('always_ask')
    expect(strict.currentAuthorization).toBeUndefined()
    expect(env.recordFiles()).toEqual([])
    expect(clockFiles(env)).toEqual([])
    expect(fs.existsSync(env.trustedDeviceDir)).toBe(false)

    fs.rmSync(env.trustedDeviceDir, { recursive: true, force: true })
    const strictManager = env.createManager()
    expect(strictManager.getPublicStatus().strictMode).toBe(true)
    expect(strictManager.tryAutoUnlock()).toBe(false)
    expect(fs.existsSync(env.trustedDeviceDir)).toBe(false)
    for (const modality of ['24h', '7d', 'until_revoked'] as const) {
      expect(() => strictManager.unlock(PASSWORD, modality)).toThrow(CredentialVaultError)
      try {
        strictManager.unlock(PASSWORD, modality)
      } catch (error) {
        expect((error as CredentialVaultError).code).toBe('TRUSTED_DEVICE_STRICT_MODE')
      }
      expect(strictManager.getStatus()).toBe('locked')
    }
    expect(fs.existsSync(env.trustedDeviceDir)).toBe(false)
    strictManager.unlock(PASSWORD)
    expect(strictManager.getStatus()).toBe('unlocked')
    expect(strictManager.disableStrictMode().strictMode).toBe(false)

    const afterDisable = env.createManager()
    expect(afterDisable.getPublicStatus().strictMode).toBe(false)
    afterDisable.unlock(PASSWORD, 'until_revoked')
    expect(env.recordFiles()).toHaveLength(1)
    expect(env.createManager().tryAutoUnlock()).toBe(true)
  })

  it('revokes old rows individually without invalidating the current authorization (A-03 / R-07)', () => {
    const first = env.createManager()
    first.initialize(PASSWORD)
    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    const [entryA] = first.listTrustedDeviceAuthorizations()
    const pathA = path.join(env.trustedDeviceDir, `${entryA.id}.json`)
    const contentA = fs.readFileSync(pathA)
    expect(contentA.length).toBeGreaterThan(0)

    first.lock()
    first.unlock(PASSWORD, 'until_revoked')
    const [entryB] = first.listTrustedDeviceAuthorizations()
    expect(entryB.isCurrent).toBe(true)
    expect(entryA.id).not.toBe(entryB.id)
    expect(env.recordFiles()).toHaveLength(1)

    fs.writeFileSync(pathA, contentA)
    const listed = first.listTrustedDeviceAuthorizations()
    expect(listed.find((entry) => entry.id === entryA.id)).toMatchObject({ isCurrent: false })
    expect(listed.find((entry) => entry.id === entryB.id)).toMatchObject({ isCurrent: true })

    const tokenBeforeRowRevoke = env.readVaultFile().trust!.token
    first.revokeTrustedDeviceAuthorization(entryA.id)
    expect(env.readVaultFile().trust!.token).toBe(tokenBeforeRowRevoke)
    expect(env.recordFiles().map((file) => path.basename(file))).toEqual([`${entryB.id}.json`])
    const stillCurrent = env.createManager()
    expect(stillCurrent.tryAutoUnlock()).toBe(true)
    expect(stillCurrent.getPublicStatus().unlockMode).toBe('until_revoked')

    const tokenBeforeCurrentRevoke = env.readVaultFile().trust!.token
    first.revokeTrustedDeviceAuthorization(entryB.id)
    expect(env.readVaultFile().trust!.token).not.toBe(tokenBeforeCurrentRevoke)
    expect(env.recordFiles()).toEqual([])
    expect(env.createManager().tryAutoUnlock()).toBe(false)
  })

  it('shutdown clears the DEK and records a temporal observation', async () => {
    const manager = env.createManager()
    manager.initialize(PASSWORD)
    manager.lock()
    manager.unlock(PASSWORD, '24h')
    const dek = manager.getDekOrThrow()
    const t0 = env.clock.current.getTime()
    env.clock.current = new Date(t0 + 60 * 60 * 1000)
    env.uptime.current += 60 * 60
    await manager.shutdown()
    expect(manager.isUnlocked()).toBe(false)
    expect(dek.every((byte) => byte === 0)).toBe(true)
    expect(() => manager.getDekOrThrow()).toThrow(CredentialVaultError)

    env.clock.current = new Date(t0 + 30 * 60 * 1000)
    const rolledBack = env.createManager()
    expect(rolledBack.tryAutoUnlock()).toBe(false)
  })
})

describe('vaultCore trust token compatibility', () => {
  it('keeps optional trust tokens compatible with legacy vault structures', () => {
    const { file } = createVaultFile(PASSWORD)
    expect(file.trust).toMatchObject({ version: 1 })
    expect(isValidVaultFile(file)).toBe(true)
    const legacy = JSON.parse(JSON.stringify(file)) as Record<string, unknown>
    delete legacy.trust
    expect(isValidVaultFile(legacy)).toBe(true)
    expect(isValidVaultFile({ ...file, trust: { version: 1, token: 'not-base64' } })).toBe(false)
  })
})
