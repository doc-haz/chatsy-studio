import { createHash, randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import type { OsSecretProtector, OsSecretProtectorStatus } from './trustedDeviceStorage'
import {
  CredentialVaultError,
  isValidVaultTrustState,
  openBuffer,
  sealBuffer,
  type SealedValueV1,
  type VaultFileV1
} from './vaultCore'

export type UnlockModality = 'always_ask' | 'session' | '24h' | '7d' | 'until_revoked'
export type PersistentUnlockModality = '24h' | '7d' | 'until_revoked'

export const UNLOCK_MODALITIES: readonly UnlockModality[] = ['always_ask', 'session', '24h', '7d', 'until_revoked']

export const PERSISTENT_UNLOCK_MODALITIES: readonly PersistentUnlockModality[] = ['24h', '7d', 'until_revoked']

export const TRUSTED_DEVICE_RECORD_FORMAT = 'chatsy-trusted-device' as const
export const TRUSTED_DEVICE_RECORD_VERSION = 1 as const
export const TRUSTED_DEVICE_AAD_PREFIX = 'chatsy-trusted-device:v1' as const

const MAX_RECORD_FILE_BYTES = 16 * 1024
const HEX_64 = /^[a-f0-9]{64}$/
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/

const MODALITY_TTL_MS: Record<PersistentUnlockModality, number | null> = {
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  until_revoked: null
}

export interface TrustedDeviceRecordV1 {
  readonly format: typeof TRUSTED_DEVICE_RECORD_FORMAT
  readonly version: typeof TRUSTED_DEVICE_RECORD_VERSION
  readonly modality: PersistentUnlockModality
  readonly authorizedAt: string
  readonly expiresAt: string | null
  readonly vaultFingerprint: string
  readonly vaultBinding: string
  readonly protectedWrapKey: string
  readonly wrappedDek: SealedValueV1
}

export interface TrustedDeviceAuthorizationSummary {
  readonly id: string
  readonly isCurrent: boolean
  readonly modality: PersistentUnlockModality | null
  readonly authorizedAt: string | null
  readonly expiresAt: string | null
  readonly status: 'active' | 'expired' | 'corrupt'
}

export type CurrentAuthorizationDescription =
  | { readonly status: 'none' }
  | {
      readonly status: 'active' | 'expired' | 'corrupt'
      readonly id?: string
      readonly modality?: PersistentUnlockModality
      readonly authorizedAt?: string
      readonly expiresAt?: string | null
    }

export type PublicCurrentAuthorization = Exclude<CurrentAuthorizationDescription, { status: 'none' }>

export type TrustedDeviceUnlockResult =
  | { readonly ok: true; readonly dek: Buffer; readonly modality: PersistentUnlockModality }
  | { readonly ok: false; readonly reason: 'none' | 'expired' | 'corrupt' | 'invalid' | 'unavailable' }

export function isUnlockModality(value: unknown): value is UnlockModality {
  return typeof value === 'string' && (UNLOCK_MODALITIES as readonly string[]).includes(value)
}

export function isPersistentUnlockModality(value: unknown): value is PersistentUnlockModality {
  return typeof value === 'string' && (PERSISTENT_UNLOCK_MODALITIES as readonly string[]).includes(value)
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

/**
 * Stable identifier for the cryptographic vault material. It changes on
 * master-password changes (new salt/wrappedKey) but not on trust-token
 * rotation, so old records can be located and cleaned without granting access.
 */
export function computeVaultFingerprint(file: VaultFileV1): string {
  const canonical = JSON.stringify({
    version: file.version,
    cipher: file.cipher,
    kdf: {
      name: file.kdf.name,
      salt: file.kdf.salt,
      N: file.kdf.N,
      r: file.kdf.r,
      p: file.kdf.p,
      keyLength: file.kdf.keyLength
    },
    wrappedKey: {
      iv: file.wrappedKey.iv,
      tag: file.wrappedKey.tag,
      data: file.wrappedKey.data
    },
    createdAt: file.createdAt
  })
  return sha256Hex(canonical)
}

export function computeVaultBinding(fingerprint: string, trustToken: string): string {
  return sha256Hex(`${fingerprint}:${trustToken}`)
}

function getVaultTrustToken(file: VaultFileV1): string | null {
  return isValidVaultTrustState(file.trust) ? file.trust.token : null
}

function expectedExpiresAt(modality: PersistentUnlockModality, authorizedAtMs: number): string | null {
  const ttl = MODALITY_TTL_MS[modality]
  return ttl === null ? null : new Date(authorizedAtMs + ttl).toISOString()
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const ms = Date.parse(value)
  return Number.isFinite(ms) && new Date(ms).toISOString() === value
}

function isRecordExpired(record: Pick<TrustedDeviceRecordV1, 'expiresAt'>, nowMs: number): boolean {
  return record.expiresAt !== null && nowMs >= Date.parse(record.expiresAt)
}

function recordAad(
  record: Pick<TrustedDeviceRecordV1, 'vaultFingerprint' | 'vaultBinding' | 'modality' | 'authorizedAt' | 'expiresAt'>
): string {
  return [
    TRUSTED_DEVICE_AAD_PREFIX,
    record.vaultFingerprint,
    record.vaultBinding,
    record.modality,
    record.authorizedAt,
    record.expiresAt ?? 'until-revoked'
  ].join('|')
}

function isValidSealedDek(value: unknown): value is SealedValueV1 {
  if (!value || typeof value !== 'object') return false
  const sealed = value as Partial<SealedValueV1>
  if (sealed.v !== 1 || typeof sealed.iv !== 'string' || typeof sealed.tag !== 'string') return false
  if (typeof sealed.data !== 'string') return false
  if (!BASE64_PATTERN.test(sealed.iv) || !BASE64_PATTERN.test(sealed.tag) || !BASE64_PATTERN.test(sealed.data)) {
    return false
  }
  const iv = Buffer.from(sealed.iv, 'base64')
  const tag = Buffer.from(sealed.tag, 'base64')
  const data = Buffer.from(sealed.data, 'base64')
  return iv.length === 12 && tag.length === 16 && data.length === 32
}

function isValidRecordStructure(value: unknown): value is TrustedDeviceRecordV1 {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<TrustedDeviceRecordV1>
  if (record.format !== TRUSTED_DEVICE_RECORD_FORMAT || record.version !== TRUSTED_DEVICE_RECORD_VERSION) return false
  if (!isPersistentUnlockModality(record.modality)) return false
  if (!isValidIsoTimestamp(record.authorizedAt)) return false
  const expected = expectedExpiresAt(record.modality, Date.parse(record.authorizedAt))
  if (record.expiresAt !== expected) return false
  if (typeof record.vaultFingerprint !== 'string' || !HEX_64.test(record.vaultFingerprint)) return false
  if (typeof record.vaultBinding !== 'string' || !HEX_64.test(record.vaultBinding)) return false
  if (typeof record.protectedWrapKey !== 'string' || !record.protectedWrapKey) return false
  if (record.protectedWrapKey.length > 8192 || !BASE64_PATTERN.test(record.protectedWrapKey)) return false
  if (!isValidSealedDek(record.wrappedDek)) return false
  return true
}

function safeRecordId(value: string): boolean {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 200 &&
    !/[\\/]/.test(value) &&
    value !== '.' &&
    value !== '..'
  )
}

export interface TrustedDeviceStoreOptions {
  readonly directory: string
  readonly protector: OsSecretProtector
  readonly now?: () => Date
}

/**
 * Host-local trusted-device authorization store.
 *
 * Records live outside the portable profile and wrap the vault DEK under a
 * random key protected by the OS secure store (DPAPI/Keychain/Secret Service).
 * The wrapped DEK is authenticated with the vault fingerprint + trust token,
 * so copied records cannot unlock a rotated vault (manual lock, password
 * change or global revocation).
 */
export class TrustedDeviceStore {
  private readonly directory: string
  private readonly protector: OsSecretProtector
  private readonly now: () => Date

  constructor(options: TrustedDeviceStoreOptions) {
    this.directory = options.directory
    this.protector = options.protector
    this.now = options.now ?? (() => new Date())
  }

  public getStatus(): OsSecretProtectorStatus {
    return this.protector.status()
  }

  private recordPath(id: string): string {
    if (!safeRecordId(id)) {
      throw new CredentialVaultError('TRUSTED_DEVICE_CORRUPT', 'La autorización local no es válida')
    }
    const fileName = `${id}.json`
    const filePath = path.join(this.directory, fileName)
    if (path.dirname(filePath) !== path.normalize(this.directory)) {
      throw new CredentialVaultError('TRUSTED_DEVICE_CORRUPT', 'La autorización local no es válida')
    }
    return filePath
  }

  private readRecordAt(filePath: string): { ok: true; record: TrustedDeviceRecordV1 } | { ok: false } {
    try {
      const stat = fs.lstatSync(filePath)
      if (!stat.isFile() || stat.size > MAX_RECORD_FILE_BYTES) return { ok: false }
      const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'))
      if (!isValidRecordStructure(parsed)) return { ok: false }
      if (path.basename(filePath) !== `${parsed.vaultBinding}.json`) return { ok: false }
      return { ok: true, record: parsed }
    } catch {
      return { ok: false }
    }
  }

  private listRecordFiles(): string[] {
    try {
      if (!fs.existsSync(this.directory)) return []
      const stat = fs.lstatSync(this.directory)
      if (!stat.isDirectory() || stat.isSymbolicLink()) return []
      return fs
        .readdirSync(this.directory)
        .filter((name) => name.endsWith('.json'))
        .sort()
    } catch {
      return []
    }
  }

  private writeRecord(record: TrustedDeviceRecordV1): void {
    const filePath = this.recordPath(record.vaultBinding)
    const temp = `${filePath}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`
    try {
      fs.mkdirSync(this.directory, { recursive: true, mode: 0o700 })
      fs.writeFileSync(temp, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 })
      fs.renameSync(temp, filePath)
      try {
        fs.chmodSync(filePath, 0o600)
      } catch {
        // chmod is advisory on some Windows filesystems.
      }
    } catch {
      try {
        fs.rmSync(temp, { force: true })
      } catch {
        // Ignore cleanup failures; the temp file is never read as an authorization.
      }
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_PERSISTENCE_FAILED',
        'No se pudo guardar la autorización local en este equipo'
      )
    }
  }

  public createAuthorization(
    vaultFile: VaultFileV1,
    dek: Buffer,
    modality: PersistentUnlockModality,
    now: Date = this.now()
  ): TrustedDeviceAuthorizationSummary {
    const trustToken = getVaultTrustToken(vaultFile)
    if (!trustToken) {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El almacén no tiene token de confianza')
    }
    if (dek.length !== 32) {
      throw new CredentialVaultError('TRUSTED_DEVICE_INVALID', 'La clave del almacén no es válida')
    }
    const authorizedAtMs = now.getTime()
    if (!Number.isFinite(authorizedAtMs)) {
      throw new CredentialVaultError('TRUSTED_DEVICE_INVALID', 'La fecha de autorización no es válida')
    }
    const authorizedAt = now.toISOString()
    const expiresAt = expectedExpiresAt(modality, authorizedAtMs)
    const vaultFingerprint = computeVaultFingerprint(vaultFile)
    const vaultBinding = computeVaultBinding(vaultFingerprint, trustToken)
    const meta = { vaultFingerprint, vaultBinding, modality, authorizedAt, expiresAt }
    const aad = recordAad(meta)
    const wrapKey = randomBytes(32)
    let protectedWrapKey: Buffer | null = null
    try {
      const wrappedDek = sealBuffer(wrapKey, dek, aad)
      protectedWrapKey = this.protector.protect(wrapKey)
      const record: TrustedDeviceRecordV1 = {
        format: TRUSTED_DEVICE_RECORD_FORMAT,
        version: TRUSTED_DEVICE_RECORD_VERSION,
        ...meta,
        protectedWrapKey: protectedWrapKey.toString('base64'),
        wrappedDek
      }
      this.writeRecord(record)
      return {
        id: vaultBinding,
        isCurrent: true,
        modality,
        authorizedAt,
        expiresAt,
        status: isRecordExpired(meta, authorizedAtMs) ? 'expired' : 'active'
      }
    } catch (error) {
      if (error instanceof CredentialVaultError) throw error
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_PERSISTENCE_FAILED',
        'No se pudo guardar la autorización local en este equipo'
      )
    } finally {
      wrapKey.fill(0)
      protectedWrapKey?.fill(0)
    }
  }

  public describeCurrent(vaultFile: VaultFileV1, now: Date = this.now()): CurrentAuthorizationDescription {
    const trustToken = getVaultTrustToken(vaultFile)
    if (!trustToken) return { status: 'none' }
    const binding = computeVaultBinding(computeVaultFingerprint(vaultFile), trustToken)
    const filePath = path.join(this.directory, `${binding}.json`)
    if (!fs.existsSync(filePath)) return { status: 'none' }
    const loaded = this.readRecordAt(filePath)
    if (!loaded.ok) return { status: 'corrupt', id: binding }
    const expired = isRecordExpired(loaded.record, now.getTime())
    return {
      status: expired ? 'expired' : 'active',
      id: binding,
      modality: loaded.record.modality,
      authorizedAt: loaded.record.authorizedAt,
      expiresAt: loaded.record.expiresAt
    }
  }

  public hasAuthorizationForVault(vaultFile: VaultFileV1): boolean {
    const trustToken = getVaultTrustToken(vaultFile)
    if (!trustToken) return false
    const fingerprint = computeVaultFingerprint(vaultFile)
    const currentBinding = computeVaultBinding(fingerprint, trustToken)
    if (fs.existsSync(path.join(this.directory, `${currentBinding}.json`))) return true
    for (const name of this.listRecordFiles()) {
      const loaded = this.readRecordAt(path.join(this.directory, name))
      if (loaded.ok && loaded.record.vaultFingerprint === fingerprint) return true
    }
    return false
  }

  public tryUnlockCurrent(vaultFile: VaultFileV1, now: Date = this.now()): TrustedDeviceUnlockResult {
    const trustToken = getVaultTrustToken(vaultFile)
    if (!trustToken) return { ok: false, reason: 'none' }
    const fingerprint = computeVaultFingerprint(vaultFile)
    const binding = computeVaultBinding(fingerprint, trustToken)
    const filePath = path.join(this.directory, `${binding}.json`)
    if (!fs.existsSync(filePath)) return { ok: false, reason: 'none' }
    const loaded = this.readRecordAt(filePath)
    if (!loaded.ok) return { ok: false, reason: 'corrupt' }
    const { record } = loaded
    if (record.vaultFingerprint !== fingerprint) return { ok: false, reason: 'invalid' }
    if (isRecordExpired(record, now.getTime())) return { ok: false, reason: 'expired' }
    if (!this.protector.status().available) return { ok: false, reason: 'unavailable' }
    let wrapKey: Buffer | null = null
    let dek: Buffer | null = null
    try {
      const protectedWrapKey = Buffer.from(record.protectedWrapKey, 'base64')
      wrapKey = this.protector.unprotect(protectedWrapKey)
      if (wrapKey.length !== 32) return { ok: false, reason: 'invalid' }
      dek = openBuffer(wrapKey, record.wrappedDek, recordAad(record))
      if (dek.length !== 32) return { ok: false, reason: 'invalid' }
      const result = dek
      dek = null
      return { ok: true, dek: result, modality: record.modality }
    } catch {
      return { ok: false, reason: 'invalid' }
    } finally {
      wrapKey?.fill(0)
      dek?.fill(0)
    }
  }

  public list(vaultFile: VaultFileV1 | null, now: Date = this.now()): TrustedDeviceAuthorizationSummary[] {
    let currentBinding: string | null = null
    if (vaultFile) {
      const trustToken = getVaultTrustToken(vaultFile)
      if (trustToken) currentBinding = computeVaultBinding(computeVaultFingerprint(vaultFile), trustToken)
    }
    const entries: TrustedDeviceAuthorizationSummary[] = []
    for (const name of this.listRecordFiles()) {
      const id = name.slice(0, -'.json'.length)
      const loaded = this.readRecordAt(path.join(this.directory, name))
      if (!loaded.ok) {
        entries.push({
          id,
          isCurrent: id === currentBinding,
          modality: null,
          authorizedAt: null,
          expiresAt: null,
          status: 'corrupt'
        })
        continue
      }
      const { record } = loaded
      entries.push({
        id: record.vaultBinding,
        isCurrent: record.vaultBinding === currentBinding,
        modality: record.modality,
        authorizedAt: record.authorizedAt,
        expiresAt: record.expiresAt,
        status: isRecordExpired(record, now.getTime()) ? 'expired' : 'active'
      })
    }
    return entries
  }

  public inspect(id: string): { exists: boolean; vaultFingerprint: string | null; corrupt: boolean } {
    if (!safeRecordId(id)) return { exists: false, vaultFingerprint: null, corrupt: false }
    const filePath = this.recordPath(id)
    if (!fs.existsSync(filePath)) return { exists: false, vaultFingerprint: null, corrupt: false }
    const loaded = this.readRecordAt(filePath)
    if (!loaded.ok) return { exists: true, vaultFingerprint: null, corrupt: true }
    return { exists: true, vaultFingerprint: loaded.record.vaultFingerprint, corrupt: false }
  }

  public revoke(id: string): boolean {
    const filePath = this.recordPath(id)
    try {
      if (!fs.existsSync(filePath)) return false
      fs.rmSync(filePath, { force: true })
      return true
    } catch {
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_PERSISTENCE_FAILED',
        'No se pudo revocar la autorización local en este equipo'
      )
    }
  }

  public deleteRecordsForFingerprint(fingerprint: string, exceptId?: string): number {
    let removed = 0
    for (const name of this.listRecordFiles()) {
      const id = name.slice(0, -'.json'.length)
      if (exceptId && id === exceptId) continue
      const loaded = this.readRecordAt(path.join(this.directory, name))
      if (!loaded.ok || loaded.record.vaultFingerprint !== fingerprint) continue
      try {
        fs.rmSync(path.join(this.directory, name), { force: true })
        removed += 1
      } catch {
        // Records are already cryptographically invalid after the vault token rotation.
      }
    }
    return removed
  }

  public forgetAll(): number {
    let removed = 0
    for (const name of this.listRecordFiles()) {
      const filePath = path.join(this.directory, name)
      try {
        const stat = fs.lstatSync(filePath)
        if (stat.isDirectory()) continue
        fs.rmSync(filePath, { force: true })
        removed += 1
      } catch {
        throw new CredentialVaultError(
          'TRUSTED_DEVICE_PERSISTENCE_FAILED',
          'No se pudieron olvidar todas las autorizaciones locales'
        )
      }
    }
    return removed
  }
}
