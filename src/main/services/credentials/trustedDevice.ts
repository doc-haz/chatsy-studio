import { spawnSync } from 'node:child_process'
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
export const TRUSTED_DEVICE_CLOCK_FORMAT = 'chatsy-trusted-device-clock' as const
export const TRUSTED_DEVICE_CLOCK_VERSION = 1 as const
/** Maximum tolerated backward wall-clock drift (NTP/manual minor corrections). */
export const TEMPORAL_CLOCK_TOLERANCE_MS = 60_000

const MAX_RECORD_FILE_BYTES = 16 * 1024
const MAX_CLOCK_FILE_BYTES = 16 * 1024
const MAX_BOOT_ID_LENGTH = 128
const BOOT_ID_PATTERN = /^[\x21-\x7e]{1,128}$/
const HEX_64 = /^[a-f0-9]{64}$/
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/

let cachedSystemBootId: string | undefined

function isValidBootId(value: unknown): value is string {
  return (
    typeof value === 'string' && value.length > 0 && value.length <= MAX_BOOT_ID_LENGTH && BOOT_ID_PATTERN.test(value)
  )
}

/**
 * Per-boot identifier provided by the OS. It is only used as a discontinuity
 * signal (a different value means the machine rebooted). Successful reads are
 * cached per process; failures return null without caching so a transient
 * failure can never be reused as proof of continuity. Time-limited unlock
 * modalities fail closed when the identity is unavailable.
 */
export function readSystemBootId(platform: NodeJS.Platform = process.platform): string | null {
  if (platform === process.platform && cachedSystemBootId !== undefined) return cachedSystemBootId
  let value: string | null = null
  try {
    if (platform === 'linux') {
      const bootId = fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim()
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bootId)) {
        value = `linux:${bootId.toLowerCase()}`
      }
    } else if (platform === 'win32') {
      const systemRoot = process.env.SystemRoot ?? process.env.windir ?? 'C:\\Windows'
      const reg = path.join(systemRoot, 'System32', 'reg.exe')
      const result = spawnSync(
        reg,
        [
          'query',
          'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management\\PrefetchParameters',
          '/v',
          'BootId'
        ],
        { encoding: 'utf8', timeout: 1000, windowsHide: true }
      )
      if (result.status === 0) {
        const match = /BootId\s+REG_DWORD\s+(0x[0-9a-f]+)/i.exec(result.stdout)
        if (match) value = `win32:${match[1].toLowerCase()}`
      }
    } else if (platform === 'darwin') {
      const result = spawnSync('/usr/sbin/sysctl', ['-n', 'kern.boottime'], {
        encoding: 'utf8',
        timeout: 1000
      })
      if (result.status === 0) {
        const match = /sec\s*=\s*(\d+)/.exec(result.stdout)
        if (match) value = `darwin:${match[1]}`
      }
    }
  } catch {
    value = null
  }
  if (!isValidBootId(value)) return null
  if (platform === process.platform) cachedSystemBootId = value
  return value
}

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

export type TrustedDeviceAuthorizationStatus = 'active' | 'expired' | 'corrupt' | 'unverified'

export interface TrustedDeviceAuthorizationSummary {
  readonly id: string
  readonly isCurrent: boolean
  readonly modality: PersistentUnlockModality | null
  readonly authorizedAt: string | null
  readonly expiresAt: string | null
  readonly status: TrustedDeviceAuthorizationStatus
}

export type CurrentAuthorizationDescription =
  | { readonly status: 'none' }
  | {
      readonly status: Exclude<TrustedDeviceAuthorizationStatus, 'active'> | 'active'
      readonly id?: string
      readonly modality?: PersistentUnlockModality
      readonly authorizedAt?: string
      readonly expiresAt?: string | null
      readonly reason?: string
    }

export type PublicCurrentAuthorization = Exclude<CurrentAuthorizationDescription, { status: 'none' }>

export interface TemporalObservation {
  readonly wallNowMs: number
  readonly uptimeSeconds: number
}

export type TrustedDeviceUnlockFailureReason =
  | 'none'
  | 'expired'
  | 'corrupt'
  | 'invalid'
  | 'unavailable'
  | 'store_unreadable'
  | 'clock_absent'
  | 'clock_corrupt'
  | 'clock_rollback'
  | 'clock_future'
  | 'clock_restart'
  | 'clock_persist_failed'

export type TrustedDeviceUnlockResult =
  | { readonly ok: true; readonly dek: Buffer; readonly modality: PersistentUnlockModality }
  | { readonly ok: false; readonly reason: TrustedDeviceUnlockFailureReason }

export type TrustedDeviceDirectoryState = 'absent' | 'readable' | 'unreadable'

export type TemporalStateReadResult =
  | {
      readonly status: 'valid'
      readonly highWaterMs: number
      readonly uptimeSeconds: number
      readonly bootId: string | null
    }
  | { readonly status: 'missing' }
  | { readonly status: 'corrupt' }
  | { readonly status: 'unavailable' }

interface TrustedDeviceTemporalPayloadV1 {
  readonly version: typeof TRUSTED_DEVICE_CLOCK_VERSION
  readonly vaultFingerprint: string
  readonly highWaterMs: number
  readonly uptimeSeconds: number
  readonly bootId?: string
}

export interface DeleteFingerprintResult {
  readonly removed: number
  readonly directoryState: TrustedDeviceDirectoryState
  readonly ok: boolean
}

type TemporalBaselineResult =
  | {
      readonly ok: true
      readonly highWaterMs: number
      readonly uptimeSeconds: number
    }
  | { readonly ok: false; readonly reason: 'clock_rollback' | 'clock_future' | 'clock_restart' }

interface TemporalBaseline {
  readonly highWaterMs: number
  readonly uptimeSeconds: number
  readonly bootId?: string | null
}

interface TemporalBaselineOptions {
  readonly allowUptimeRestart?: boolean
  readonly requireBootId?: boolean
  readonly currentBootId?: string | null
}

type PreparedRecordResult =
  | {
      readonly ok: true
      readonly status: 'active'
      readonly dek: Buffer
      readonly fingerprint: string
      readonly nextHighWaterMs: number
      readonly nextUptimeSeconds: number
    }
  | {
      readonly ok: false
      readonly status: 'expired'
      readonly fingerprint: string
      readonly nextHighWaterMs: number
      readonly nextUptimeSeconds: number
    }
  | {
      readonly ok: false
      readonly status: 'corrupt' | 'unverified'
      readonly reason: string
    }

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

function isValidTemporalPayload(value: unknown, expectedFingerprint: string): value is TrustedDeviceTemporalPayloadV1 {
  if (!value || typeof value !== 'object') return false
  const payload = value as Partial<TrustedDeviceTemporalPayloadV1>
  if (payload.version !== TRUSTED_DEVICE_CLOCK_VERSION) return false
  if (payload.vaultFingerprint !== expectedFingerprint) return false
  if (typeof payload.highWaterMs !== 'number' || !Number.isFinite(payload.highWaterMs)) return false
  if (payload.highWaterMs < 0 || payload.highWaterMs > 8.64e15) return false
  if (typeof payload.uptimeSeconds !== 'number' || !Number.isFinite(payload.uptimeSeconds)) return false
  if (payload.uptimeSeconds < 0) return false
  if (payload.bootId !== undefined && !isValidBootId(payload.bootId)) return false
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
  readonly uptimeSeconds?: () => number
  readonly bootId?: () => string | null
}

/**
 * Host-local trusted-device authorization store.
 *
 * Records live outside the portable profile and wrap the vault DEK under a
 * random key protected by the OS secure store (DPAPI/Keychain/Secret Service).
 * The wrapped DEK is authenticated with the vault fingerprint + trust token,
 * so copied records cannot unlock a rotated vault (manual lock, password
 * change or global revocation). A separate OS-protected temporal anchor stores
 * a monotonic high-water mark and uptime observation per vault fingerprint.
 */
export class TrustedDeviceStore {
  private readonly directory: string
  private readonly protector: OsSecretProtector
  private readonly now: () => Date
  private readonly uptimeSeconds: () => number
  private readonly bootId: () => string | null

  constructor(options: TrustedDeviceStoreOptions) {
    this.directory = options.directory
    this.protector = options.protector
    this.now = options.now ?? (() => new Date())
    this.uptimeSeconds = options.uptimeSeconds ?? (() => 0)
    this.bootId = options.bootId ?? (() => readSystemBootId())
  }

  public getStatus(): OsSecretProtectorStatus {
    return this.protector.status()
  }

  public getDirectoryState(): TrustedDeviceDirectoryState {
    try {
      const stat = fs.lstatSync(this.directory)
      if (!stat.isDirectory() || stat.isSymbolicLink()) return 'unreadable'
      fs.readdirSync(this.directory)
      return 'readable'
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return 'absent'
      return 'unreadable'
    }
  }

  private readRecordFilesStrict():
    | { readonly state: 'absent' }
    | { readonly state: 'unreadable' }
    | { readonly state: 'readable'; readonly files: string[] } {
    try {
      const stat = fs.lstatSync(this.directory)
      if (!stat.isDirectory() || stat.isSymbolicLink()) return { state: 'unreadable' }
      return {
        state: 'readable',
        files: fs
          .readdirSync(this.directory)
          .filter((name) => name.endsWith('.json'))
          .sort()
      }
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return { state: 'absent' }
      return { state: 'unreadable' }
    }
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

  private clockPath(fingerprint: string): string {
    if (!HEX_64.test(fingerprint)) {
      throw new CredentialVaultError('TRUSTED_DEVICE_CORRUPT', 'El estado temporal local no es válido')
    }
    return path.join(this.directory, `${fingerprint}.clock`)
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

  private atomicWrite(filePath: string, content: string): void {
    const temp = `${filePath}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`
    try {
      fs.mkdirSync(this.directory, { recursive: true, mode: 0o700 })
      fs.writeFileSync(temp, content, { encoding: 'utf8', mode: 0o600 })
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
        // Ignore cleanup failures; temp files are never read as authorization.
      }
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_PERSISTENCE_FAILED',
        'No se pudo guardar la autorización local en este equipo'
      )
    }
  }

  private writeRecord(record: TrustedDeviceRecordV1): void {
    this.atomicWrite(this.recordPath(record.vaultBinding), JSON.stringify(record, null, 2))
  }

  public readTemporalState(fingerprint: string): TemporalStateReadResult {
    const filePath = this.clockPath(fingerprint)
    try {
      const stat = fs.lstatSync(filePath)
      if (!stat.isFile() || stat.size > MAX_CLOCK_FILE_BYTES) return { status: 'corrupt' }
      const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'))
      if (!parsed || typeof parsed !== 'object') return { status: 'corrupt' }
      const outer = parsed as {
        format?: unknown
        version?: unknown
        vaultFingerprint?: unknown
        protected?: unknown
      }
      if (
        outer.format !== TRUSTED_DEVICE_CLOCK_FORMAT ||
        outer.version !== TRUSTED_DEVICE_CLOCK_VERSION ||
        outer.vaultFingerprint !== fingerprint ||
        typeof outer.protected !== 'string' ||
        !outer.protected ||
        outer.protected.length > 8192 ||
        !BASE64_PATTERN.test(outer.protected)
      ) {
        return { status: 'corrupt' }
      }
      if (!this.protector.status().available) return { status: 'unavailable' }
      const protectedPayload = Buffer.from(outer.protected, 'base64')
      let payloadBuffer: Buffer | null = null
      try {
        payloadBuffer = this.protector.unprotect(protectedPayload)
        const payload: unknown = JSON.parse(payloadBuffer.toString('utf8'))
        if (!isValidTemporalPayload(payload, fingerprint)) return { status: 'corrupt' }
        return {
          status: 'valid',
          highWaterMs: payload.highWaterMs,
          uptimeSeconds: payload.uptimeSeconds,
          bootId: payload.bootId ?? null
        }
      } catch {
        return { status: 'corrupt' }
      } finally {
        payloadBuffer?.fill(0)
      }
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return { status: 'missing' }
      return { status: 'corrupt' }
    }
  }

  private writeTemporalState(payload: TrustedDeviceTemporalPayloadV1): void {
    if (!this.protector.status().available) {
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_UNAVAILABLE',
        'El almacenamiento protegido del sistema operativo no está disponible en este equipo'
      )
    }
    let protectedPayload: Buffer | null = null
    try {
      const bootId = this.safeBootId()
      const payloadWithBoot = bootId ? { ...payload, bootId } : payload
      protectedPayload = this.protector.protect(Buffer.from(JSON.stringify(payloadWithBoot), 'utf8'))
      const outer = {
        format: TRUSTED_DEVICE_CLOCK_FORMAT,
        version: TRUSTED_DEVICE_CLOCK_VERSION,
        vaultFingerprint: payload.vaultFingerprint,
        protected: protectedPayload.toString('base64')
      }
      this.atomicWrite(this.clockPath(payload.vaultFingerprint), JSON.stringify(outer, null, 2))
    } catch (error) {
      if (error instanceof CredentialVaultError) throw error
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_PERSISTENCE_FAILED',
        'No se pudo guardar el estado temporal de la autorización local'
      )
    } finally {
      protectedPayload?.fill(0)
    }
  }

  public removeTemporalState(fingerprint: string): void {
    if (!HEX_64.test(fingerprint)) return
    try {
      fs.rmSync(this.clockPath(fingerprint), { force: true })
    } catch {
      // Best-effort cleanup for an obsolete fingerprint.
    }
  }

  private defaultObservation(now: Date = this.now()): TemporalObservation {
    return { wallNowMs: now.getTime(), uptimeSeconds: this.safeUptimeSeconds() }
  }

  private safeUptimeSeconds(): number {
    try {
      const value = this.uptimeSeconds()
      return Number.isFinite(value) && value >= 0 ? value : 0
    } catch {
      return 0
    }
  }

  private safeBootId(): string | null {
    try {
      const value = this.bootId()
      if (typeof value !== 'string') return null
      const trimmed = value.trim()
      return isValidBootId(trimmed) ? trimmed : null
    } catch {
      return null
    }
  }

  private normalizeObservation(value?: TemporalObservation | Date): TemporalObservation {
    if (value instanceof Date) {
      return { wallNowMs: value.getTime(), uptimeSeconds: this.safeUptimeSeconds() }
    }
    return value ?? this.defaultObservation()
  }

  private recordFileState(filePath: string): 'present' | 'missing' | 'unreadable' {
    try {
      fs.lstatSync(filePath)
      return 'present'
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return 'missing'
      return 'unreadable'
    }
  }

  private evaluateTemporalBaseline(
    baseline: TemporalBaseline,
    observation: TemporalObservation,
    options: TemporalBaselineOptions = {}
  ): TemporalBaselineResult {
    if (
      !Number.isFinite(observation.wallNowMs) ||
      !Number.isFinite(observation.uptimeSeconds) ||
      observation.uptimeSeconds < 0
    ) {
      return { ok: false, reason: 'clock_future' }
    }
    if (observation.wallNowMs + TEMPORAL_CLOCK_TOLERANCE_MS < baseline.highWaterMs) {
      return { ok: false, reason: 'clock_rollback' }
    }
    const currentBootId = options.currentBootId ?? null
    const baselineBootId = baseline.bootId ?? null
    if (options.requireBootId) {
      // Time-limited modalities cannot prove continuity unless both the
      // protected anchor and the current observation carry a valid, identical
      // per-boot identifier. There is deliberately no uptime-only fallback.
      if (!isValidBootId(baselineBootId) || !isValidBootId(currentBootId)) {
        return { ok: false, reason: 'clock_restart' }
      }
      if (baselineBootId !== currentBootId) {
        return { ok: false, reason: 'clock_restart' }
      }
    }
    if (observation.uptimeSeconds < baseline.uptimeSeconds) {
      // A drop in OS uptime means a system restart or an unverifiable temporal
      // discontinuity. Time-limited authorizations (24h/7d) cannot prove how
      // much wall-clock time elapsed across it, so they must not auto-unlock.
      if (!options.allowUptimeRestart) {
        return { ok: false, reason: 'clock_restart' }
      }
    } else {
      const uptimeDeltaMs = (observation.uptimeSeconds - baseline.uptimeSeconds) * 1000
      if (observation.wallNowMs - baseline.highWaterMs + TEMPORAL_CLOCK_TOLERANCE_MS < uptimeDeltaMs) {
        return { ok: false, reason: 'clock_rollback' }
      }
    }
    const wallAdvanced = observation.wallNowMs >= baseline.highWaterMs
    return {
      ok: true,
      highWaterMs: wallAdvanced ? observation.wallNowMs : baseline.highWaterMs,
      uptimeSeconds: wallAdvanced ? observation.uptimeSeconds : baseline.uptimeSeconds
    }
  }

  private evaluateRecordTemporal(
    record: TrustedDeviceRecordV1,
    temporal: Extract<TemporalStateReadResult, { status: 'valid' }>,
    observation: TemporalObservation
  ): TemporalBaselineResult {
    if (observation.wallNowMs + TEMPORAL_CLOCK_TOLERANCE_MS < Date.parse(record.authorizedAt)) {
      return { ok: false, reason: 'clock_future' }
    }
    // `until_revoked` has no wall-clock TTL to protect, so it may survive a
    // restart as long as the clock high-water mark and consistency checks pass.
    // The time-limited modalities require a verifiable boot identity and
    // explicit password authentication whenever continuity cannot be proven.
    const isUntilRevoked = record.modality === 'until_revoked'
    return this.evaluateTemporalBaseline(temporal, observation, {
      allowUptimeRestart: isUntilRevoked,
      requireBootId: !isUntilRevoked,
      currentBootId: this.safeBootId()
    })
  }

  private prepareRecord(
    record: TrustedDeviceRecordV1,
    expectedFingerprint: string,
    observation: TemporalObservation
  ): PreparedRecordResult {
    if (record.vaultFingerprint !== expectedFingerprint) {
      return { ok: false, status: 'corrupt', reason: 'fingerprint' }
    }
    if (!this.protector.status().available) {
      return { ok: false, status: 'unverified', reason: 'protector_unavailable' }
    }
    let wrapKey: Buffer | null = null
    let dek: Buffer | null = null
    try {
      wrapKey = this.protector.unprotect(Buffer.from(record.protectedWrapKey, 'base64'))
      if (wrapKey.length !== 32) return { ok: false, status: 'corrupt', reason: 'integrity' }
      dek = openBuffer(wrapKey, record.wrappedDek, recordAad(record))
      if (dek.length !== 32) return { ok: false, status: 'corrupt', reason: 'integrity' }
    } catch {
      return { ok: false, status: 'corrupt', reason: 'integrity' }
    } finally {
      wrapKey?.fill(0)
    }

    try {
      const temporal = this.readTemporalState(record.vaultFingerprint)
      if (temporal.status === 'missing') {
        dek.fill(0)
        return { ok: false, status: 'unverified', reason: 'clock_absent' }
      }
      if (temporal.status === 'unavailable') {
        dek.fill(0)
        return { ok: false, status: 'unverified', reason: 'protector_unavailable' }
      }
      if (temporal.status === 'corrupt') {
        dek.fill(0)
        return { ok: false, status: 'unverified', reason: 'clock_corrupt' }
      }
      const evaluated = this.evaluateRecordTemporal(record, temporal, observation)
      if (!evaluated.ok) {
        dek.fill(0)
        return { ok: false, status: 'unverified', reason: evaluated.reason }
      }
      if (isRecordExpired(record, observation.wallNowMs)) {
        dek.fill(0)
        return {
          ok: false,
          status: 'expired',
          fingerprint: record.vaultFingerprint,
          nextHighWaterMs: evaluated.highWaterMs,
          nextUptimeSeconds: evaluated.uptimeSeconds
        }
      }
      const activeDek = dek
      dek = null
      return {
        ok: true,
        status: 'active',
        dek: activeDek,
        fingerprint: record.vaultFingerprint,
        nextHighWaterMs: evaluated.highWaterMs,
        nextUptimeSeconds: evaluated.uptimeSeconds
      }
    } finally {
      dek?.fill(0)
    }
  }

  public createAuthorization(
    vaultFile: VaultFileV1,
    dek: Buffer,
    modality: PersistentUnlockModality,
    observationInput?: TemporalObservation | Date
  ): TrustedDeviceAuthorizationSummary {
    const observation = this.normalizeObservation(observationInput)
    const trustToken = getVaultTrustToken(vaultFile)
    if (!trustToken) {
      throw new CredentialVaultError('VAULT_MALFORMED_FILE', 'El almacén no tiene token de confianza')
    }
    if (dek.length !== 32) {
      throw new CredentialVaultError('TRUSTED_DEVICE_INVALID', 'La clave del almacén no es válida')
    }
    if (!Number.isFinite(observation.wallNowMs) || !Number.isFinite(observation.uptimeSeconds)) {
      throw new CredentialVaultError('TRUSTED_DEVICE_CLOCK_INCONSISTENT', 'La fecha de autorización no es válida')
    }
    if (!this.protector.status().available) {
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_UNAVAILABLE',
        'El almacenamiento protegido del sistema operativo no está disponible en este equipo'
      )
    }
    const now = new Date(observation.wallNowMs)
    const vaultFingerprint = computeVaultFingerprint(vaultFile)
    // Explicit master-password authentication may (re)establish a fresh
    // temporal baseline, including after a clock correction or corrupt anchor.
    const nextHighWaterMs = observation.wallNowMs
    const nextUptimeSeconds = observation.uptimeSeconds
    const authorizedAt = now.toISOString()
    const expiresAt = expectedExpiresAt(modality, observation.wallNowMs)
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
      try {
        this.writeTemporalState({
          version: TRUSTED_DEVICE_CLOCK_VERSION,
          vaultFingerprint,
          highWaterMs: nextHighWaterMs,
          uptimeSeconds: nextUptimeSeconds
        })
      } catch (error) {
        try {
          fs.rmSync(this.recordPath(vaultBinding), { force: true })
        } catch {
          // The token rotation still invalidates any partial authorization.
        }
        throw error
      }
      return {
        id: vaultBinding,
        isCurrent: true,
        modality,
        authorizedAt,
        expiresAt,
        status: isRecordExpired(meta, observation.wallNowMs) ? 'expired' : 'active'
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

  private summarizeRecord(
    record: TrustedDeviceRecordV1,
    status: TrustedDeviceAuthorizationStatus,
    isCurrent: boolean
  ): TrustedDeviceAuthorizationSummary {
    return {
      id: record.vaultBinding,
      isCurrent,
      modality: record.modality,
      authorizedAt: record.authorizedAt,
      expiresAt: record.expiresAt,
      status
    }
  }

  public verifyCurrent(
    vaultFile: VaultFileV1,
    observationInput?: TemporalObservation | Date
  ): CurrentAuthorizationDescription {
    const observation = this.normalizeObservation(observationInput)
    const trustToken = getVaultTrustToken(vaultFile)
    if (!trustToken) return { status: 'none' }
    const binding = computeVaultBinding(computeVaultFingerprint(vaultFile), trustToken)
    const directoryState = this.getDirectoryState()
    if (directoryState === 'unreadable') {
      return { status: 'unverified', id: binding, reason: 'store_unreadable' }
    }
    if (directoryState === 'absent') return { status: 'none' }
    const filePath = path.join(this.directory, `${binding}.json`)
    const fileState = this.recordFileState(filePath)
    if (fileState === 'missing') return { status: 'none' }
    if (fileState === 'unreadable') {
      return { status: 'unverified', id: binding, reason: 'store_unreadable' }
    }
    const loaded = this.readRecordAt(filePath)
    if (!loaded.ok) return { status: 'corrupt', id: binding }
    const record = loaded.record
    if (record.vaultFingerprint !== computeVaultFingerprint(vaultFile)) {
      return { status: 'corrupt', id: binding }
    }
    const prepared = this.prepareRecord(record, record.vaultFingerprint, observation)
    if (prepared.ok) {
      prepared.dek.fill(0)
      return {
        status: 'active',
        id: binding,
        modality: record.modality,
        authorizedAt: record.authorizedAt,
        expiresAt: record.expiresAt
      }
    }
    if (prepared.status === 'expired') {
      return {
        status: 'expired',
        id: binding,
        modality: record.modality,
        authorizedAt: record.authorizedAt,
        expiresAt: record.expiresAt
      }
    }
    return {
      status: prepared.status,
      id: binding,
      modality: record.modality,
      authorizedAt: record.authorizedAt,
      expiresAt: record.expiresAt,
      reason: prepared.reason
    }
  }

  public tryUnlockCurrent(
    vaultFile: VaultFileV1,
    observationInput?: TemporalObservation | Date
  ): TrustedDeviceUnlockResult {
    const observation = this.normalizeObservation(observationInput)
    const trustToken = getVaultTrustToken(vaultFile)
    if (!trustToken) return { ok: false, reason: 'none' }
    const fingerprint = computeVaultFingerprint(vaultFile)
    const binding = computeVaultBinding(fingerprint, trustToken)
    const directoryState = this.getDirectoryState()
    if (directoryState === 'unreadable') return { ok: false, reason: 'store_unreadable' }
    if (directoryState === 'absent') return { ok: false, reason: 'none' }
    const filePath = path.join(this.directory, `${binding}.json`)
    const fileState = this.recordFileState(filePath)
    if (fileState === 'missing') return { ok: false, reason: 'none' }
    if (fileState === 'unreadable') return { ok: false, reason: 'store_unreadable' }
    const loaded = this.readRecordAt(filePath)
    if (!loaded.ok) return { ok: false, reason: 'corrupt' }
    const { record } = loaded
    if (record.vaultFingerprint !== fingerprint) return { ok: false, reason: 'invalid' }
    const prepared = this.prepareRecord(record, fingerprint, observation)
    if (!prepared.ok) {
      if (prepared.status === 'expired') {
        try {
          this.writeTemporalState({
            version: TRUSTED_DEVICE_CLOCK_VERSION,
            vaultFingerprint: prepared.fingerprint,
            highWaterMs: prepared.nextHighWaterMs,
            uptimeSeconds: prepared.nextUptimeSeconds
          })
        } catch {
          return { ok: false, reason: 'clock_persist_failed' }
        }
        return { ok: false, reason: 'expired' }
      }
      if (prepared.status === 'unverified') {
        switch (prepared.reason) {
          case 'clock_absent':
            return { ok: false, reason: 'clock_absent' }
          case 'clock_corrupt':
            return { ok: false, reason: 'clock_corrupt' }
          case 'clock_rollback':
            return { ok: false, reason: 'clock_rollback' }
          case 'clock_future':
            return { ok: false, reason: 'clock_future' }
          case 'clock_restart':
            return { ok: false, reason: 'clock_restart' }
          case 'protector_unavailable':
            return { ok: false, reason: 'unavailable' }
          default:
            return { ok: false, reason: 'invalid' }
        }
      }
      return { ok: false, reason: 'corrupt' }
    }
    try {
      this.writeTemporalState({
        version: TRUSTED_DEVICE_CLOCK_VERSION,
        vaultFingerprint: prepared.fingerprint,
        highWaterMs: prepared.nextHighWaterMs,
        uptimeSeconds: prepared.nextUptimeSeconds
      })
    } catch {
      prepared.dek.fill(0)
      return { ok: false, reason: 'clock_persist_failed' }
    }
    return { ok: true, dek: prepared.dek, modality: record.modality }
  }

  /** Best-effort high-water mark update for orderly shutdown while unlocked. */
  public touchTemporalState(vaultFile: VaultFileV1, observationInput?: TemporalObservation | Date): boolean {
    const observation = this.normalizeObservation(observationInput)
    const fingerprint = computeVaultFingerprint(vaultFile)
    const existing = this.readTemporalState(fingerprint)
    if (existing.status !== 'valid') return false
    const baseline = this.evaluateTemporalBaseline(existing, observation, { currentBootId: this.safeBootId() })
    if (!baseline.ok) return false
    try {
      this.writeTemporalState({
        version: TRUSTED_DEVICE_CLOCK_VERSION,
        vaultFingerprint: fingerprint,
        highWaterMs: baseline.highWaterMs,
        uptimeSeconds: baseline.uptimeSeconds
      })
      return true
    } catch {
      return false
    }
  }

  public list(
    vaultFile: VaultFileV1 | null,
    observationInput?: TemporalObservation | Date
  ): TrustedDeviceAuthorizationSummary[] {
    const observation = this.normalizeObservation(observationInput)
    const listing = this.readRecordFilesStrict()
    if (listing.state === 'unreadable') {
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_STORE_UNREADABLE',
        'El directorio de autorizaciones locales no es legible'
      )
    }
    if (listing.state === 'absent') return []
    const files = listing.files
    let currentBinding: string | null = null
    if (vaultFile) {
      const trustToken = getVaultTrustToken(vaultFile)
      if (trustToken) currentBinding = computeVaultBinding(computeVaultFingerprint(vaultFile), trustToken)
    }
    const entries: TrustedDeviceAuthorizationSummary[] = []
    for (const name of files) {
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
      const prepared = this.prepareRecord(record, record.vaultFingerprint, observation)
      let status: TrustedDeviceAuthorizationStatus
      if (prepared.ok) {
        status = 'active'
        prepared.dek.fill(0)
      } else if (prepared.status === 'expired') {
        status = 'expired'
      } else if (prepared.status === 'unverified') {
        status = 'unverified'
      } else {
        status = 'corrupt'
      }
      entries.push(this.summarizeRecord(record, status, record.vaultBinding === currentBinding))
    }
    return entries
  }

  public inspect(id: string): { exists: boolean; vaultFingerprint: string | null; corrupt: boolean } {
    if (!safeRecordId(id)) return { exists: false, vaultFingerprint: null, corrupt: false }
    const directoryState = this.getDirectoryState()
    if (directoryState === 'unreadable') {
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_STORE_UNREADABLE',
        'El directorio de autorizaciones locales no es legible'
      )
    }
    if (directoryState === 'absent') return { exists: false, vaultFingerprint: null, corrupt: false }
    const filePath = this.recordPath(id)
    const fileState = this.recordFileState(filePath)
    if (fileState === 'missing') return { exists: false, vaultFingerprint: null, corrupt: false }
    if (fileState === 'unreadable') {
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_STORE_UNREADABLE',
        'El directorio de autorizaciones locales no es legible'
      )
    }
    const loaded = this.readRecordAt(filePath)
    if (!loaded.ok) return { exists: true, vaultFingerprint: null, corrupt: true }
    return { exists: true, vaultFingerprint: loaded.record.vaultFingerprint, corrupt: false }
  }

  public revoke(id: string): boolean {
    const directoryState = this.getDirectoryState()
    if (directoryState === 'unreadable') {
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_STORE_UNREADABLE',
        'El directorio de autorizaciones locales no es legible'
      )
    }
    if (directoryState === 'absent') return false
    const filePath = this.recordPath(id)
    const fileState = this.recordFileState(filePath)
    if (fileState === 'missing') return false
    if (fileState === 'unreadable') {
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_STORE_UNREADABLE',
        'El directorio de autorizaciones locales no es legible'
      )
    }
    try {
      fs.rmSync(filePath, { force: true })
      return true
    } catch {
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_PERSISTENCE_FAILED',
        'No se pudo revocar la autorización local en este equipo'
      )
    }
  }

  public deleteRecordsForFingerprint(fingerprint: string, exceptId?: string): DeleteFingerprintResult {
    const listing = this.readRecordFilesStrict()
    if (listing.state === 'unreadable') {
      return { removed: 0, directoryState: 'unreadable', ok: false }
    }
    if (listing.state === 'absent') {
      return { removed: 0, directoryState: 'absent', ok: true }
    }
    const files = listing.files
    let removed = 0
    let ok = true
    for (const name of files) {
      const id = name.slice(0, -'.json'.length)
      if (exceptId && id === exceptId) continue
      const loaded = this.readRecordAt(path.join(this.directory, name))
      if (!loaded.ok || loaded.record.vaultFingerprint !== fingerprint) continue
      try {
        fs.rmSync(path.join(this.directory, name), { force: true })
        removed += 1
      } catch {
        ok = false
      }
    }
    return { removed, directoryState: 'readable', ok }
  }

  public forgetAll(): number {
    let names: string[]
    try {
      const stat = fs.lstatSync(this.directory)
      if (!stat.isDirectory() || stat.isSymbolicLink()) {
        throw new CredentialVaultError(
          'TRUSTED_DEVICE_STORE_UNREADABLE',
          'El directorio de autorizaciones locales no es legible'
        )
      }
      names = fs.readdirSync(this.directory)
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return 0
      if (error instanceof CredentialVaultError) throw error
      throw new CredentialVaultError(
        'TRUSTED_DEVICE_STORE_UNREADABLE',
        'El directorio de autorizaciones locales no es legible'
      )
    }
    let removed = 0
    for (const name of names) {
      const filePath = path.join(this.directory, name)
      try {
        const stat = fs.lstatSync(filePath)
        if (stat.isDirectory() || stat.isSymbolicLink()) continue
        fs.rmSync(filePath, { force: true })
        removed += 1
      } catch {
        throw new CredentialVaultError(
          'TRUSTED_DEVICE_PERSISTENCE_FAILED',
          'No se pudieron olvidar todas las autorizaciones locales'
        )
      }
    }
    try {
      // Remove the host directory when nothing remains, so strict mode and
      // "forget all" leave no outside-profile artifact behind.
      fs.rmdirSync(this.directory)
    } catch {
      // Non-empty, already gone, or not removable: files are already cleared.
    }
    return removed
  }
}
