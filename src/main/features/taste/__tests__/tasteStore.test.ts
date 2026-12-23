import { createHmac, randomBytes, scryptSync } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import type { TastePreferenceRecordV1 } from '@shared/data/types/taste'

import { deriveTasteKey, openTastePayload, sealTastePayload } from '../crypto/tasteCrypto'
import { TasteStore, TasteStoreError } from '../store/tasteStore'

const KEY = Buffer.alloc(32, 7)
const OTHER_KEY = Buffer.alloc(32, 9)
const TRANSFER_PASSWORD = 'Transfer-Password-024F!'

function preference(overrides: Partial<TastePreferenceRecordV1> = {}): TastePreferenceRecordV1 {
  const now = new Date().toISOString()
  return {
    preferenceId: 'preference-1',
    facet: 'language',
    scope: { type: 'global', id: null },
    value: 'es-MX',
    confidence: 1,
    provenance: 'owner_explicit',
    status: 'active',
    revision: 1,
    createdAt: now,
    updatedAt: now,
    dataClass: 'user_preference',
    ...overrides
  }
}

function createStore(keyProvider: () => Buffer = () => KEY, name = 'taste.store.json') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-'))
  const filePath = path.join(dir, name)
  const store = new TasteStore({ filePath, keyProvider })
  store.open()
  return { store, filePath, dir }
}

function sameSpaceStore(sourceFile: string, dir: string): TasteStore {
  const filePath = path.join(dir, 'same-space.store.json')
  fs.copyFileSync(sourceFile, filePath)
  const store = new TasteStore({ filePath, keyProvider: () => KEY })
  store.open()
  return store
}

describe('TasteStore', () => {
  it('persists encrypted preferences with TSK wrapping and reloads them', () => {
    const { store, filePath } = createStore()
    store.savePreference(preference())
    const raw = fs.readFileSync(filePath, 'utf8')
    expect(raw).not.toContain('es-MX')
    expect(raw).not.toContain('language')
    expect(raw).toContain('"version":2')
    expect(raw).toContain('wrappedTsk')
    expect(raw).toContain('tskFingerprint')

    const reopened = new TasteStore({ filePath, keyProvider: () => KEY })
    reopened.open()
    expect(reopened.listPreferences()).toHaveLength(1)
    expect(reopened.listPreferences()[0].value).toBe('es-MX')
    expect(reopened.listHistory()).toHaveLength(1)
  })

  it('fails closed when the key is unavailable', () => {
    const { store, filePath } = createStore()
    store.savePreference(preference())
    const locked = new TasteStore({
      filePath,
      keyProvider: () => {
        throw new TasteStoreError('TASTE_LOCKED')
      }
    })
    expect(() => locked.open()).toThrow(TasteStoreError)
  })

  it('revokes preferences and keeps them out of the active list', () => {
    const { store } = createStore()
    store.savePreference(preference())
    store.revokePreference('preference-1', 'changed my mind')
    expect(store.listPreferences()).toHaveLength(0)
    expect(store.listPreferences(true)).toHaveLength(1)
    expect(store.listRevocations()).toHaveLength(1)
  })

  it('writes real SHA-256 history hashes and one revocation entry without a redundant update', () => {
    const { store } = createStore()
    store.savePreference(preference())
    const created = store.listHistory()
    expect(created).toHaveLength(1)
    expect(created[0].contentHash).toMatch(/^[a-f0-9]{64}$/)
    expect(created[0].contentHash).not.toBe(`revision:${created[0].revision}`)

    store.revokePreference('preference-1', 'changed my mind')
    const history = store.listHistory()
    expect(history.map((entry) => entry.action)).toEqual(['create', 'revoke'])
    expect(history.filter((entry) => entry.action === 'revoke')).toHaveLength(1)
    expect(history[1].contentHash).toMatch(/^[a-f0-9]{64}$/)
    expect(history[1].contentHash).not.toBe(history[0].contentHash)
  })

  it('exports a portable envelope without plaintext and rejects tampering or wrong passwords', () => {
    const { store, filePath, dir } = createStore()
    store.savePreference(preference())
    const envelope = store.exportEnvelope(TRANSFER_PASSWORD)
    const serialized = JSON.stringify(envelope)
    expect(serialized).not.toContain('es-MX')
    expect(serialized).not.toContain('language')
    expect(serialized).not.toContain('"tsk"')
    expect(envelope.format).toBe('chatsy-taste-portable')

    const target = sameSpaceStore(filePath, dir)
    expect(() =>
      target.importEnvelope({ ...envelope, sealed: { ...envelope.sealed, data: 'AAAA' } }, TRANSFER_PASSWORD)
    ).toThrow(TasteStoreError)
    expect(() => target.importEnvelope(envelope, 'Wrong-Transfer-Password-024F!')).toThrow(TasteStoreError)
  })

  it('rejects a portable import into a different non-empty Taste Space', () => {
    const source = createStore().store
    source.savePreference(preference())
    const target = createStore().store
    target.savePreference(preference({ preferenceId: 'local' }))
    expect(() => target.importEnvelope(source.exportEnvelope(TRANSFER_PASSWORD), TRANSFER_PASSWORD)).toThrow(
      TasteStoreError
    )
  })

  it('transfers a space between independent installations with different vaults and DEKs', () => {
    const first = createStore(() => KEY, 'first.store.json')
    first.store.savePreference(preference({ preferenceId: 'active', value: 'es-MX' }))
    first.store.savePreference(preference({ preferenceId: 'revoked', value: 'en-US' }))
    first.store.revokePreference('revoked', 'owner revoked')
    const envelope = first.store.exportEnvelope(TRANSFER_PASSWORD)

    const second = createStore(() => OTHER_KEY, 'second.store.json')
    const result = second.store.importEnvelope(envelope, TRANSFER_PASSWORD)

    expect(result.imported).toBe(2)
    expect(second.store.getSpaceId()).toBe(first.store.getSpaceId())
    expect(second.store.getPreference('active')?.value).toBe('es-MX')
    expect(second.store.getPreference('revoked')?.status).toBe('revoked')
    expect(second.store.listRevocations()).toHaveLength(1)

    const firstFile = JSON.parse(fs.readFileSync(first.filePath, 'utf8')) as {
      tskFingerprint: string
      wrappedTsk: unknown
    }
    const secondFile = JSON.parse(fs.readFileSync(second.filePath, 'utf8')) as {
      tskFingerprint: string
      wrappedTsk: unknown
    }
    expect(secondFile.tskFingerprint).toBe(firstFile.tskFingerprint)
    expect(secondFile.wrappedTsk).not.toEqual(firstFile.wrappedTsk)

    const reopenedFirst = new TasteStore({ filePath: first.filePath, keyProvider: () => KEY })
    reopenedFirst.open()
    expect(reopenedFirst.getPreference('active')?.value).toBe('es-MX')

    const reopenedSecond = new TasteStore({ filePath: second.filePath, keyProvider: () => OTHER_KEY })
    reopenedSecond.open()
    expect(reopenedSecond.getPreference('active')?.value).toBe('es-MX')

    const wrongVault = new TasteStore({ filePath: second.filePath, keyProvider: () => KEY })
    expect(() => wrongVault.open()).toThrow(TasteStoreError)
  })

  it('imports new preferences and detects conflicts within the same space', () => {
    const { store: source, filePath, dir } = createStore()
    source.savePreference(preference({ preferenceId: 'base' }))
    const baseCopy = path.join(dir, 'base.store.json')
    fs.copyFileSync(filePath, baseCopy)

    source.savePreference(preference({ preferenceId: 'shared', value: 'es-MX' }))
    const target = sameSpaceStore(baseCopy, dir)
    target.savePreference(preference({ preferenceId: 'shared', value: 'en-US' }))
    const conflict = target.importEnvelope(source.exportEnvelope(TRANSFER_PASSWORD), TRANSFER_PASSWORD)
    expect(conflict.conflicts).toBe(1)
    expect(target.listConflicts()).toHaveLength(1)

    const fresh = sameSpaceStore(baseCopy, dir)
    const imported = fresh.importEnvelope(source.exportEnvelope(TRANSFER_PASSWORD), TRANSFER_PASSWORD)
    expect(imported.imported).toBe(1)
    expect(fresh.getPreference('shared')?.value).toBe('es-MX')
  })

  it('never reactivates a revoked preference from an import', () => {
    const { store: source, filePath, dir } = createStore()
    source.savePreference(preference({ preferenceId: 'shared', value: 'es-MX' }))
    const target = sameSpaceStore(filePath, dir)
    target.revokePreference('shared', 'owner revoked')

    const result = target.importEnvelope(source.exportEnvelope(TRANSFER_PASSWORD), TRANSFER_PASSWORD)
    expect(result.ignored).toBeGreaterThanOrEqual(1)
    expect(target.getPreference('shared')?.status).toBe('revoked')
  })

  it('rejects a record whose AAD identity was tampered with', () => {
    const { store, filePath } = createStore()
    store.savePreference(preference())
    const file = JSON.parse(fs.readFileSync(filePath, 'utf8')) as { records: { id: string }[] }
    file.records[0].id = 'tampered-id'
    fs.writeFileSync(filePath, JSON.stringify(file), 'utf8')

    const reopened = new TasteStore({ filePath, keyProvider: () => KEY })
    expect(() => reopened.open()).toThrow(TasteStoreError)
  })

  it('recovers from the encrypted backup', () => {
    const { store, filePath } = createStore()
    store.savePreference(preference())
    store.savePreference(preference({ preferenceId: 'second', facet: 'formatting', value: 'markdown' }))
    fs.writeFileSync(filePath, 'corrupted', 'utf8')
    expect(store.recoverFromBackup()).toBe(true)
    expect(store.listPreferences()).toHaveLength(1)
  })

  it('rejects weak transfer passwords and exposes versioned scrypt parameters', () => {
    const { store } = createStore()
    store.savePreference(preference())
    expect(() => store.exportEnvelope('short')).toThrow(TasteStoreError)
    expect(() => store.exportEnvelope('aaaaaaaaaaaaaaaa')).toThrow(TasteStoreError)

    const envelope = store.exportEnvelope(TRANSFER_PASSWORD)
    expect(envelope.version).toBe(2)
    expect(envelope.kdf.algorithm).toBe('scrypt')
    expect(envelope.kdf.version).toBe(1)
    expect(envelope.kdf.n).toBe(32768)
    expect(envelope.kdf.keylen).toBe(32)
  })

  it('rejects legacy HKDF envelopes and downgraded KDF parameters without silent fallback', () => {
    const { store, filePath, dir } = createStore()
    store.savePreference(preference())
    const target = sameSpaceStore(filePath, dir)

    const legacy = { ...store.exportEnvelope(TRANSFER_PASSWORD), version: 1, kdf: undefined, kdfSalt: 'c2FsdA==' }
    expect(() => target.importEnvelope(legacy as never, TRANSFER_PASSWORD)).toThrow(TasteStoreError)

    const downgraded = {
      ...store.exportEnvelope(TRANSFER_PASSWORD),
      kdf: { algorithm: 'scrypt', version: 1, n: 1024, r: 1, p: 1, keylen: 32, salt: 'c2FsdA==' }
    }
    expect(() => target.importEnvelope(downgraded as never, TRANSFER_PASSWORD)).toThrow(TasteStoreError)
  })

  it('rejects a cryptographically valid envelope that uses a cheaper scrypt profile', () => {
    const { store } = createStore()
    store.savePreference(preference())
    const envelope = store.exportEnvelope(TRANSFER_PASSWORD)

    const tsk = randomBytes(32)
    const salt = randomBytes(16)
    const weakKdf = {
      algorithm: 'scrypt' as const,
      version: 1 as const,
      n: 16384,
      r: 1,
      p: 1,
      keylen: 32,
      salt: salt.toString('base64')
    }
    const objectId = 'obj-probe'
    const keyboxAad = `chatsy-taste/v1/transfer|${envelope.spaceId}|1|scrypt|1|16384|1|1|${weakKdf.salt}|${objectId}`
    const keyboxKey = scryptSync(TRANSFER_PASSWORD, salt, 32, { N: 16384, r: 1, p: 1, maxmem: 64 * 1024 * 1024 })
    const keybox = sealTastePayload(keyboxKey, tsk.toString('base64'), keyboxAad)
    const sealed = sealTastePayload(
      deriveTasteKey(tsk, envelope.spaceId, 'chatsy-taste/v1/sync'),
      JSON.stringify({
        exportedAt: new Date().toISOString(),
        preferences: [],
        history: [],
        conflicts: [],
        revocations: []
      }),
      `chatsy-taste/v1/object|${envelope.spaceId}|${objectId}|1`
    )
    const fingerprint = createHmac('sha256', tsk).update('chatsy-taste/v1/fingerprint').digest('hex')
    const weakEnvelope = { ...envelope, objectId, tskFingerprint: fingerprint, kdf: weakKdf, keybox, sealed }

    expect(() => openTastePayload(keyboxKey, keybox, keyboxAad)).not.toThrow()
    expect(() => store.importEnvelope(weakEnvelope as never, TRANSFER_PASSWORD)).toThrow(TasteStoreError)
  })
})
