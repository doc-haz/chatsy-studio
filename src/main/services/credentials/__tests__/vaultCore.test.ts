import { createCipheriv, randomBytes, scryptSync } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import {
  addRecoveryKeyToVaultFile,
  createVaultFile,
  CredentialVaultError,
  decryptCredentialBackup,
  encryptCredentialBackup,
  hasRecoveryKey,
  isValidRecoveryKey,
  isValidVaultFile,
  isVaultToken,
  openFromToken,
  openString,
  rewrapVaultFile,
  sealString,
  sealToToken,
  unlockVaultFile,
  unlockVaultFileWithRecoveryKey,
  VAULT_AAD_WRAP_V1,
  VAULT_FILE_VERSION,
  type VaultFileV1
} from '../vaultCore'

describe('credential vault cryptography', () => {
  const password = 'correct horse battery staple'

  it('creates a v2 vault whose wrapped DEK requires the master password', () => {
    const { file, dek } = createVaultFile(password)
    expect(file.version).toBe(VAULT_FILE_VERSION)
    expect(file.cipher).toBe('aes-256-gcm')
    expect(file.recovery).toBeUndefined()
    expect(hasRecoveryKey(file)).toBe(false)
    expect(JSON.stringify(file)).not.toContain(password)
    expect(JSON.stringify(file)).not.toContain(dek.toString('base64'))
    expect(unlockVaultFile(file, password).toString('hex')).toBe(dek.toString('hex'))
    expect(() => unlockVaultFile(file, 'wrong password')).toThrow(CredentialVaultError)
    try {
      unlockVaultFile(file, 'wrong password')
    } catch (error) {
      expect((error as CredentialVaultError).code).toBe('VAULT_INVALID_PASSWORD')
    }
  })

  it('rejects weak master passwords and malformed vault files', () => {
    expect(() => createVaultFile('short')).toThrow(/al menos 8/)
    expect(() => unlockVaultFile({ version: 3 } as never, password)).toThrow(CredentialVaultError)
    expect(isValidVaultFile({ version: 2 })).toBe(false)
  })

  it('generates a 256-bit CSPRNG recovery key and wraps the same DEK independently', () => {
    const { file, dek, recoveryKey } = createVaultFile(password, { generateRecoveryKey: true })
    expect(recoveryKey).toBeDefined()
    expect(recoveryKey).toMatch(/^CSRK1-(?:[0-9A-HJKMNP-TV-Z]{5}-){11}[0-9A-HJKMNP-TV-Z]{5}$/)
    expect(isValidRecoveryKey(recoveryKey!)).toBe(true)
    expect(hasRecoveryKey(file)).toBe(true)
    expect(file.recovery).toBeDefined()
    expect(JSON.stringify(file)).not.toContain(recoveryKey!)
    expect(unlockVaultFileWithRecoveryKey(file, recoveryKey!).toString('hex')).toBe(dek.toString('hex'))
    expect(() =>
      unlockVaultFileWithRecoveryKey(
        file,
        'CSRK1-00000-00000-00000-00000-00000-00000-00000-00000-00000-00000-00000-00000'
      )
    ).toThrow(CredentialVaultError)
    try {
      unlockVaultFileWithRecoveryKey(file, 'not-a-recovery-key')
    } catch (error) {
      expect((error as CredentialVaultError).code).toBe('VAULT_INVALID_RECOVERY_KEY')
    }
  })

  it('produces distinct recovery keys and accepts case/whitespace normalization', () => {
    const first = createVaultFile(password, { generateRecoveryKey: true })
    const second = createVaultFile(password, { generateRecoveryKey: true })
    expect(first.recoveryKey).not.toBe(second.recoveryKey)
    const normalized = `  ${first.recoveryKey!.toLowerCase().replace(/-/g, ' ')}  `
    expect(unlockVaultFileWithRecoveryKey(first.file, normalized).toString('hex')).toBe(first.dek.toString('hex'))
    const typo = first.recoveryKey!.slice(0, -1) + (first.recoveryKey!.endsWith('0') ? '1' : '0')
    expect(isValidRecoveryKey(typo)).toBe(false)
    expect(() => unlockVaultFileWithRecoveryKey(first.file, typo)).toThrow(CredentialVaultError)
  })

  it('rejects recovery envelopes with out-of-range KDF parameters or tampered ciphertext', () => {
    const { file, recoveryKey } = createVaultFile(password, { generateRecoveryKey: true })
    const base = file.recovery!
    expect(isValidVaultFile({ ...file, recovery: { ...base, kdf: { ...base.kdf, N: 1 << 30 } } })).toBe(false)
    expect(isValidVaultFile({ ...file, recovery: { ...base, kdf: { ...base.kdf, r: 64 } } })).toBe(false)
    expect(isValidVaultFile({ ...file, recovery: { ...base, wrappedKey: { ...base.wrappedKey, tag: 'AA==' } } })).toBe(
      false
    )
    expect(() =>
      unlockVaultFileWithRecoveryKey(
        {
          ...file,
          recovery: { ...base, wrappedKey: { ...base.wrappedKey, data: Buffer.from('tampered').toString('base64') } }
        },
        recoveryKey!
      )
    ).toThrow(CredentialVaultError)
  })

  it('rewraps the DEK with a new password without changing ciphertexts or the recovery key', () => {
    const { file, dek, recoveryKey } = createVaultFile(password, { generateRecoveryKey: true })
    const sealed = sealString(dek, 'sk-secret-value', 'scope:a')
    const rewrapped = rewrapVaultFile(file, dek, 'another strong password')
    expect(rewrapped.generation).toBe(file.generation + 1)
    expect(rewrapped.version).toBe(VAULT_FILE_VERSION)
    expect(() => unlockVaultFile(rewrapped, password)).toThrow(CredentialVaultError)
    const nextDek = unlockVaultFile(rewrapped, 'another strong password')
    expect(nextDek.toString('hex')).toBe(dek.toString('hex'))
    expect(openString(nextDek, sealed, 'scope:a')).toBe('sk-secret-value')
    expect(unlockVaultFileWithRecoveryKey(rewrapped, recoveryKey!).toString('hex')).toBe(dek.toString('hex'))
  })

  it('generates and regenerates a recovery key that invalidates the previous key', () => {
    const created = createVaultFile(password)
    const first = addRecoveryKeyToVaultFile(created.file, created.dek)
    expect(first.file.version).toBe(VAULT_FILE_VERSION)
    expect(first.file.generation).toBe(created.file.generation + 1)
    expect(hasRecoveryKey(first.file)).toBe(true)
    expect(JSON.stringify(first.file)).not.toContain(first.recoveryKey)
    expect(unlockVaultFileWithRecoveryKey(first.file, first.recoveryKey).toString('hex')).toBe(
      created.dek.toString('hex')
    )

    const second = addRecoveryKeyToVaultFile(first.file, created.dek)
    expect(second.file.generation).toBe(first.file.generation + 1)
    expect(second.recoveryKey).not.toBe(first.recoveryKey)
    expect(() => unlockVaultFileWithRecoveryKey(second.file, first.recoveryKey)).toThrow(CredentialVaultError)
    expect(unlockVaultFileWithRecoveryKey(second.file, second.recoveryKey).toString('hex')).toBe(
      created.dek.toString('hex')
    )
  })

  it('migrates a v1 file to v2 while preserving the DEK and rejects recovery on v1', () => {
    const legacy = createLegacyVaultFile(password)
    expect(legacy.file.version).toBe(1)
    expect(hasRecoveryKey(legacy.file)).toBe(false)
    expect(isValidVaultFile(legacy.file)).toBe(true)
    expect(() =>
      unlockVaultFileWithRecoveryKey(
        legacy.file,
        'CSRK1-00000-00000-00000-00000-00000-00000-00000-00000-00000-00000-00000-00000'
      )
    ).toThrow(CredentialVaultError)
    try {
      unlockVaultFileWithRecoveryKey(
        legacy.file,
        'CSRK1-00000-00000-00000-00000-00000-00000-00000-00000-00000-00000-00000-00000'
      )
    } catch (error) {
      expect((error as CredentialVaultError).code).toBe('VAULT_RECOVERY_NOT_CONFIGURED')
    }
    const migrated = rewrapVaultFile(legacy.file, legacy.dek, password)
    expect(migrated.version).toBe(VAULT_FILE_VERSION)
    expect(migrated.recovery).toBeUndefined()
    expect(unlockVaultFile(migrated, password).toString('hex')).toBe(legacy.dek.toString('hex'))
  })

  it('binds ciphertext to its AAD scope and detects tampering', () => {
    const { dek } = createVaultFile(password)
    const sealed = sealString(dek, 'secret', 'scope:a')
    expect(openString(dek, sealed, 'scope:a')).toBe('secret')
    expect(() => openString(dek, sealed, 'scope:b')).toThrow(CredentialVaultError)
    const tampered = JSON.parse(sealed) as { data: string }
    tampered.data = Buffer.from('tampered-data').toString('base64')
    expect(() => openString(dek, JSON.stringify(tampered), 'scope:a')).toThrow(CredentialVaultError)
  })

  it('round-trips opaque vault tokens and rejects swapped scopes', () => {
    const { dek } = createVaultFile(password)
    const token = sealToToken(dek, JSON.stringify({ key: 'sk-live' }), 'agent')
    expect(isVaultToken(token)).toBe(true)
    expect(token.startsWith('CV1:')).toBe(true)
    expect(token).not.toContain('sk-live')
    expect(openFromToken(dek, token, 'agent')).toBe(JSON.stringify({ key: 'sk-live' }))
    expect(() => openFromToken(dek, token, 'other')).toThrow(CredentialVaultError)
    expect(isVaultToken('plain')).toBe(false)
  })

  it('encrypts and authenticates credential backups with an independent password', () => {
    const backup = encryptCredentialBackup('backup password 123', JSON.stringify({ provider: 'openai' }))
    expect(JSON.stringify(backup)).not.toContain('openai')
    expect(JSON.stringify(backup)).not.toContain('backup password 123')
    expect(decryptCredentialBackup(backup, 'backup password 123')).toBe(JSON.stringify({ provider: 'openai' }))
    expect(() => decryptCredentialBackup(backup, 'wrong backup password')).toThrow(/Contraseña de respaldo/)
  })

  it('rejects credential backups whose KDF parameters are out of range', () => {
    const backup = encryptCredentialBackup('backup password 123', JSON.stringify({ provider: 'openai' }))
    for (const kdf of [
      { ...backup.kdf, N: 1 << 30 },
      { ...backup.kdf, r: 64 },
      { ...backup.kdf, N: 100000 },
      { ...backup.kdf, N: 1 << 20, r: 8 },
      { ...backup.kdf, N: 32768, r: 32 },
      { ...backup.kdf, salt: '' },
      { ...backup.kdf, salt: 'not-base64!' }
    ]) {
      try {
        decryptCredentialBackup({ ...backup, kdf }, 'backup password 123')
        throw new Error('expected malformed backup rejection')
      } catch (error) {
        expect(error).toBeInstanceOf(CredentialVaultError)
        expect((error as CredentialVaultError).code).toBe('VAULT_MALFORMED_FILE')
      }
    }
  })
})

function createLegacyVaultFile(legacyPassword: string): { file: VaultFileV1; dek: Buffer } {
  const salt = randomBytes(16)
  const kdf = {
    name: 'scrypt' as const,
    salt: salt.toString('base64'),
    N: 32768,
    r: 8,
    p: 1,
    keyLength: 32
  }
  const kek = scryptSync(legacyPassword, salt, kdf.keyLength, {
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
