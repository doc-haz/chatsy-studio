import { describe, expect, it } from 'vitest'

import {
  createVaultFile,
  CredentialVaultError,
  decryptCredentialBackup,
  encryptCredentialBackup,
  isVaultToken,
  openFromToken,
  openString,
  rewrapVaultFile,
  sealString,
  sealToToken,
  unlockVaultFile
} from '../vaultCore'

describe('credential vault cryptography', () => {
  const password = 'correct horse battery staple'

  it('creates a vault whose wrapped DEK requires the master password', () => {
    const { file, dek } = createVaultFile(password)
    expect(file.version).toBe(1)
    expect(file.cipher).toBe('aes-256-gcm')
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
    expect(() => unlockVaultFile({ version: 2 } as never, password)).toThrow(CredentialVaultError)
  })

  it('rewraps the DEK with a new password without changing existing ciphertexts', () => {
    const { file, dek } = createVaultFile(password)
    const sealed = sealString(dek, 'sk-secret-value', 'scope:a')
    const rewrapped = rewrapVaultFile(file, dek, 'another strong password')
    expect(rewrapped.generation).toBe(file.generation + 1)
    expect(() => unlockVaultFile(rewrapped, password)).toThrow(CredentialVaultError)
    const nextDek = unlockVaultFile(rewrapped, 'another strong password')
    expect(nextDek.toString('hex')).toBe(dek.toString('hex'))
    expect(openString(nextDek, sealed, 'scope:a')).toBe('sk-secret-value')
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
