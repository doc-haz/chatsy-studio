import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { mockMainLoggerService } from '@test-mocks/MainLoggerService'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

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
  createManager: (overrides?: {
    vaultFile?: string
    backupDir?: string
    trustedDeviceDir?: string
    protector?: FakeOsProtector
    now?: () => Date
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
  const managers: CredentialVaultManager[] = []

  const env: TestEnv = {
    root,
    vaultFile,
    backupDir,
    trustedDeviceDir,
    protector,
    clock,
    managers,
    createManager(overrides = {}) {
      const manager = new CredentialVaultManager()
      manager.configureForTesting({
        vaultFile: overrides.vaultFile ?? vaultFile,
        backupDir: overrides.backupDir ?? backupDir,
        trustedDeviceDir: overrides.trustedDeviceDir ?? trustedDeviceDir,
        protector: overrides.protector ?? protector,
        now: overrides.now ?? (() => new Date(clock.current))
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
  for (const manager of env.managers) await manager.shutdown()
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
      now: () => new Date(env.clock.current)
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
