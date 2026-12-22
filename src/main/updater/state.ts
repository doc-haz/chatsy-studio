import path from 'node:path'

import * as z from 'zod'

import type { UpdaterStateRecord, UpdaterTransactionRecord } from '@shared/updater/types'
import {
  channelForVersion,
  compareReleaseVersions,
  isValidReleaseVersion,
  type UpdateChannel
} from '@shared/updater/versions'

import { UpdaterError } from './errors'
import { atomicWriteJsonDurable, copyFileDurable, lstatOrNull, validateRelativePath } from './fs'
import { getUpdaterPaths } from './paths'
import fs from './updaterFs'

const releaseVersionSchema = z
  .string()
  .min(5)
  .max(64)
  .refine((value) => isValidReleaseVersion(value), { message: 'expected SemVer release version' })
const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/)
const updateChannelSchema = z.enum(['stable', 'beta', 'dev'])

const releaseIdentitySchema = z.strictObject({
  version: releaseVersionSchema,
  channel: updateChannelSchema,
  transactionId: z.string().min(8).max(128),
  manifestSha256: sha256Schema,
  artifactSha256: sha256Schema,
  descriptorKeyId: z.string().min(1).max(128).optional(),
  manifestKeyId: z.string().min(1).max(128).optional()
})

export const updaterStateSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    currentVersion: releaseVersionSchema,
    maxHealthyVersion: releaseVersionSchema,
    channel: updateChannelSchema,
    lastTransactionId: z.string().min(8).max(128).nullable(),
    lastTransactionPhase: z.enum(['committed', 'rolled-back', 'recovery-required']).nullable(),
    lastHealthyAt: z.string().min(1).max(64),
    updatedAt: z.string().min(1).max(64),
    lastHealthyRelease: releaseIdentitySchema.nullable(),
    maxChannelSequence: z
      .strictObject({
        stable: z.number().int().positive().optional(),
        beta: z.number().int().positive().optional(),
        dev: z.number().int().positive().optional()
      })
      .optional(),
    lastSeenAt: z.string().min(1).max(64).optional(),
    rootVersion: z.number().int().positive().optional(),
    revokedKeyIds: z.array(z.string().min(1).max(128)).max(128).optional(),
    revokedVersions: z.array(releaseVersionSchema).max(256).optional()
  })
  .superRefine((state, context) => {
    // Chromium monotonicity is enforced by convention; a state file whose
    // healthy watermark is below the installed baseline is still parsed here
    // so rollback bookkeeping can observe it deterministically.
    if (compareReleaseVersions(state.maxHealthyVersion, state.currentVersion) < 0) {
      // A stale watermark is suspicious but not accepted silently by the engine:
      // requireUpdaterState() treats it as corrupt.
      context.addIssue({
        code: 'custom',
        path: ['maxHealthyVersion'],
        message: 'maxHealthyVersion must not be older than currentVersion'
      })
    }
  })

export type UpdaterStateReadResult =
  | { readonly status: 'ok'; readonly state: UpdaterStateRecord }
  | { readonly status: 'missing' }
  | { readonly status: 'corrupt'; readonly reason: string }

export function readUpdaterState(root: string): UpdaterStateReadResult {
  const paths = getUpdaterPaths(root)
  let stats: ReturnType<typeof lstatOrNull>
  try {
    stats = lstatOrNull(paths.stateFile)
  } catch {
    return { status: 'corrupt', reason: 'state-unreadable' }
  }
  if (!stats) return { status: 'missing' }
  if (stats.isSymbolicLink() || !stats.isFile()) return { status: 'corrupt', reason: 'state-not-regular-file' }
  let raw: unknown
  try {
    raw = JSON.parse(fs.readFileSync(paths.stateFile, 'utf8'))
  } catch {
    return { status: 'corrupt', reason: 'state-invalid-json' }
  }
  const parsed = updaterStateSchema.safeParse(raw)
  if (!parsed.success) return { status: 'corrupt', reason: 'state-schema-invalid' }
  return { status: 'ok', state: parsed.data }
}

export function requireUpdaterState(root: string): UpdaterStateRecord {
  const result = readUpdaterState(root)
  if (result.status === 'ok') return result.state
  if (result.status === 'missing') {
    throw new UpdaterError(
      'STATE_MISSING',
      'Native Updater anti-replay state is missing; refusing to check or apply updates until it is recovered'
    )
  }
  throw new UpdaterError(
    'STATE_CORRUPT',
    `Native Updater anti-replay state is invalid (${result.reason}); refusing updates until it is recovered`
  )
}

export function writeUpdaterState(root: string, state: UpdaterStateRecord): UpdaterStateRecord {
  const parsed = updaterStateSchema.parse(state)
  atomicWriteJsonDurable(getUpdaterPaths(root).stateFile, parsed)
  return parsed
}

function sanitizeQuarantineLabel(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]/g, '-').slice(0, 48) || 'corrupt'
}

/**
 * Preserve corrupt state for inspection before replacing it only during
 * post-health commit or legitimate rollback reconciliation.
 */
export function quarantineCorruptState(root: string, tag = 'state'): string | null {
  const paths = getUpdaterPaths(root)
  const stats = lstatOrNull(paths.stateFile)
  if (!stats || stats.isSymbolicLink() || !stats.isFile()) return null
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const relative = validateRelativePath(
    path.posix.join('chatsy-data', 'updates', `${tag}.corrupt-${sanitizeQuarantineLabel(stamp)}.json`)
  )
  const target = path.join(getUpdaterPaths(root).root, ...relative.split('/'))
  try {
    copyFileDurable(paths.stateFile, target, 0o600)
    return relative
  } catch {
    return null
  }
}

export function hasPriorUpdaterHistoryEvidence(root: string): boolean {
  const paths = getUpdaterPaths(root)
  const checkPaths = [
    paths.transactionFile,
    paths.lockFile,
    paths.helperLog,
    path.join(paths.backupsDir, 'pre-update'),
    paths.stagingDir,
    paths.rollbackDir,
    paths.helperDir,
    paths.healthDir
  ]
  for (const candidate of checkPaths) {
    try {
      const stats = lstatOrNull(candidate)
      if (!stats) continue
      if (stats.isDirectory()) {
        if (fs.readdirSync(candidate).length > 0) return true
      } else {
        return true
      }
    } catch {
      return true
    }
  }
  return false
}

export interface HealthyStateConfirmation {
  readonly state: UpdaterStateRecord | null
  readonly action: 'unchanged' | 'updated' | 'seeded' | 'blocked-missing-with-history' | 'blocked-corrupt'
  readonly reason?: string
}

/**
 * Called only after the application completed bootstrap, migrations and IPC
 * registration. Seeds first-run state on a clean portable tree and raises the
 * healthy watermark after an ordinary healthy launch. Missing state with prior
 * updater artifacts, or corrupt state, is never silently recreated here.
 */
export function confirmHealthyInstallation(
  root: string,
  currentVersion: string,
  options: { readonly now?: Date; readonly channel?: UpdateChannel } = {}
): HealthyStateConfirmation {
  if (!isValidReleaseVersion(currentVersion)) {
    throw new UpdaterError('STATE_INVALID', `Cannot record invalid installed version ${currentVersion}`)
  }
  const nowIso = (options.now ?? new Date()).toISOString()
  const versionChannel = options.channel ?? channelForVersion(currentVersion)
  if (!versionChannel) throw new UpdaterError('STATE_INVALID', `No channel for version ${currentVersion}`)
  const read = readUpdaterState(root)
  if (read.status === 'missing') {
    if (hasPriorUpdaterHistoryEvidence(root)) {
      return { state: null, action: 'blocked-missing-with-history', reason: 'state-missing-with-history' }
    }
    const seeded: UpdaterStateRecord = {
      schemaVersion: 1,
      currentVersion,
      maxHealthyVersion: currentVersion,
      channel: versionChannel,
      lastTransactionId: null,
      lastTransactionPhase: null,
      lastHealthyAt: nowIso,
      updatedAt: nowIso,
      lastHealthyRelease: null
    }
    return { state: writeUpdaterState(root, seeded), action: 'seeded' }
  }
  if (read.status === 'corrupt') {
    return { state: null, action: 'blocked-corrupt', reason: read.reason }
  }
  const previous = read.state
  const compare = compareReleaseVersions(currentVersion, previous.maxHealthyVersion)
  const nextMax = compare > 0 ? currentVersion : previous.maxHealthyVersion
  const next: UpdaterStateRecord = {
    ...previous,
    currentVersion,
    maxHealthyVersion: nextMax,
    channel: compare > 0 ? versionChannel : previous.channel,
    lastHealthyAt: compare > 0 ? nowIso : previous.lastHealthyAt,
    updatedAt: nowIso,
    lastHealthyRelease: compare > 0 ? null : previous.lastHealthyRelease
  }
  if (JSON.stringify(next) === JSON.stringify(previous)) {
    return { state: previous, action: 'unchanged' }
  }
  return { state: writeUpdaterState(root, next), action: 'updated' }
}

function baseStateForTransaction(
  root: string,
  transaction: UpdaterTransactionRecord,
  mode: 'commit' | 'rollback',
  nowIso: string,
  tag: string
): UpdaterStateRecord | null {
  const read = readUpdaterState(root)
  if (read.status === 'ok') return read.state
  if (read.status === 'corrupt') {
    quarantineCorruptState(root, tag)
  }
  // Missing or quarantined corrupt state: reconstruct a conservative baseline
  // from the journaled, verified transaction (only after health/rollback).
  const fromChannel = channelForVersion(transaction.fromVersion) ?? transaction.channel
  const baseVersion = mode === 'commit' ? transaction.toVersion : transaction.fromVersion
  return {
    schemaVersion: 1,
    currentVersion: baseVersion,
    maxHealthyVersion: baseVersion,
    channel: fromChannel,
    lastTransactionId: null,
    lastTransactionPhase: null,
    lastHealthyAt: nowIso,
    updatedAt: nowIso,
    lastHealthyRelease: null
  }
}

export function recordCommittedTransaction(
  root: string,
  transaction: UpdaterTransactionRecord,
  now = new Date()
): UpdaterStateRecord {
  const nowIso = now.toISOString()
  const existing = baseStateForTransaction(root, transaction, 'commit', nowIso, 'state')
  const previousMax = existing?.maxHealthyVersion ?? transaction.toVersion
  const maxHealthyVersion =
    compareReleaseVersions(transaction.toVersion, previousMax) > 0 ? transaction.toVersion : previousMax
  const prevSeq = existing?.maxChannelSequence?.[transaction.channel]
  const nextSeq =
    transaction.descriptorSequence !== undefined && (prevSeq === undefined || transaction.descriptorSequence > prevSeq)
      ? transaction.descriptorSequence
      : prevSeq
  const next: UpdaterStateRecord = {
    schemaVersion: 1,
    currentVersion: transaction.toVersion,
    maxHealthyVersion,
    channel: transaction.channel,
    lastTransactionId: transaction.transactionId,
    lastTransactionPhase: 'committed',
    lastHealthyAt: nowIso,
    updatedAt: nowIso,
    ...(existing?.lastSeenAt ? { lastSeenAt: existing.lastSeenAt } : { lastSeenAt: nowIso }),
    ...(existing?.rootVersion !== undefined ? { rootVersion: existing.rootVersion } : {}),
    ...(existing?.revokedKeyIds ? { revokedKeyIds: existing.revokedKeyIds } : {}),
    ...(existing?.revokedVersions ? { revokedVersions: existing.revokedVersions } : {}),
    ...(nextSeq !== undefined
      ? { maxChannelSequence: { ...existing?.maxChannelSequence, [transaction.channel]: nextSeq } }
      : existing?.maxChannelSequence
        ? { maxChannelSequence: existing.maxChannelSequence }
        : {}),
    lastHealthyRelease: {
      version: transaction.toVersion,
      channel: transaction.channel,
      transactionId: transaction.transactionId,
      manifestSha256: transaction.manifestSha256,
      artifactSha256: transaction.artifactSha256,
      ...(transaction.descriptorKeyId ? { descriptorKeyId: transaction.descriptorKeyId } : {}),
      ...(transaction.manifestKeyId ? { manifestKeyId: transaction.manifestKeyId } : {})
    }
  }
  return writeUpdaterState(root, next)
}

export function recordRolledBackTransaction(
  root: string,
  transaction: UpdaterTransactionRecord,
  now = new Date()
): UpdaterStateRecord {
  const nowIso = now.toISOString()
  const read = readUpdaterState(root)
  const existing = baseStateForTransaction(root, transaction, 'rollback', nowIso, 'state-rollback')
  const fromVersion = transaction.fromVersion
  // The rollback target is the authorized previous tree; keep the historical
  // maximum healthy watermark intact so an already-committed newer release
  // cannot be replayed after a manual downgrade.
  const maxHealthyVersion =
    existing && compareReleaseVersions(existing.maxHealthyVersion, fromVersion) > 0
      ? existing.maxHealthyVersion
      : fromVersion
  const persistentExisting = read.status === 'ok' ? read.state : existing
  const next: UpdaterStateRecord = {
    schemaVersion: 1,
    currentVersion: fromVersion,
    maxHealthyVersion,
    channel: persistentExisting?.channel ?? channelForVersion(fromVersion) ?? transaction.channel,
    lastTransactionId: transaction.transactionId,
    lastTransactionPhase: 'rolled-back',
    lastHealthyAt: persistentExisting?.lastHealthyAt ?? nowIso,
    updatedAt: nowIso,
    ...(persistentExisting?.maxChannelSequence ? { maxChannelSequence: persistentExisting.maxChannelSequence } : {}),
    ...(persistentExisting?.lastSeenAt ? { lastSeenAt: persistentExisting.lastSeenAt } : {}),
    ...(persistentExisting?.rootVersion !== undefined ? { rootVersion: persistentExisting.rootVersion } : {}),
    ...(persistentExisting?.revokedKeyIds ? { revokedKeyIds: persistentExisting.revokedKeyIds } : {}),
    ...(persistentExisting?.revokedVersions ? { revokedVersions: persistentExisting.revokedVersions } : {}),
    lastHealthyRelease:
      persistentExisting && persistentExisting.lastHealthyRelease?.version === maxHealthyVersion
        ? persistentExisting.lastHealthyRelease
        : null
  }
  return writeUpdaterState(root, next)
}

/**
 * Enforces the durable healthy watermark and descriptor minimumUpdaterVersion
 * against the real running version. Engine calls this before offering,
 * downloading and installing, not merely in UI code.
 */
export function assertCandidateAgainstState(input: {
  readonly root: string
  readonly currentVersion: string
  readonly candidateVersion: string
  readonly channel: UpdateChannel
  readonly minimumUpdaterVersion?: string
}): UpdaterStateRecord {
  const state = requireUpdaterState(input.root)
  if (!isValidReleaseVersion(input.currentVersion) || !isValidReleaseVersion(input.candidateVersion)) {
    throw new UpdaterError('STATE_INVALID', 'Candidate or installed version is not valid SemVer')
  }
  if (input.minimumUpdaterVersion !== undefined) {
    if (!isValidReleaseVersion(input.minimumUpdaterVersion)) {
      throw new UpdaterError('DESCRIPTOR_INVALID', 'Descriptor minimumUpdaterVersion is not valid SemVer')
    }
    if (compareReleaseVersions(input.currentVersion, input.minimumUpdaterVersion) < 0) {
      throw new UpdaterError(
        'MINIMUM_UPDATER_VERSION_UNMET',
        `Installed updater ${input.currentVersion} is older than required minimumUpdaterVersion ${input.minimumUpdaterVersion}`
      )
    }
  }
  if (compareReleaseVersions(input.candidateVersion, state.maxHealthyVersion) <= 0) {
    throw new UpdaterError(
      'REPLAY_FORBIDDEN',
      `Release ${input.candidateVersion} is not newer than confirmed maxHealthyVersion ${state.maxHealthyVersion}`
    )
  }
  if (compareReleaseVersions(input.candidateVersion, input.currentVersion) <= 0) {
    throw new UpdaterError(
      'UPGRADE_FORBIDDEN',
      `Release ${input.candidateVersion} is not newer than installed version ${input.currentVersion}`
    )
  }
  if (channelForVersion(input.candidateVersion) !== input.channel) {
    throw new UpdaterError('FEED_CHANNEL_MISMATCH', 'Candidate channel does not match requested transition channel')
  }
  return state
}

/** Default wall-clock rollback tolerance (5 minutes for NTP jitter). */
export const DEFAULT_CLOCK_ROLLBACK_TOLERANCE_MS = 5 * 60 * 1000

/**
 * Defense-in-depth clock high-water check (ZCU-04). Rejects significant wall-
 * clock rollback relative to `state.lastSeenAt` so an attacker cannot rewind
 * the clock to make expired descriptors appear fresh.
 */
export function assertClockNotRolledBack(
  state: UpdaterStateRecord,
  now: Date = new Date(),
  toleranceMs: number = DEFAULT_CLOCK_ROLLBACK_TOLERANCE_MS
): void {
  if (!state.lastSeenAt) return
  const lastSeenMs = Date.parse(state.lastSeenAt)
  if (!Number.isFinite(lastSeenMs)) return
  if (now.getTime() + toleranceMs < lastSeenMs) {
    throw new UpdaterError(
      'CLOCK_ROLLBACK_DETECTED',
      `System clock (${now.toISOString()}) is behind recorded high-water timestamp (${state.lastSeenAt})`
    )
  }
}

/**
 * Enforce anti-freeze (`expires`), monotonic descriptor `sequence`, and
 * revoked-version checks for ALL checks/installs (manual and automatic).
 */
export function assertDescriptorFreshnessAndSequence(input: {
  readonly state: UpdaterStateRecord
  readonly channel: UpdateChannel
  readonly version: string
  readonly sequence?: number
  readonly expires?: string
  readonly descriptorRevokedVersions?: readonly string[]
  readonly now?: Date
  readonly toleranceMs?: number
}): void {
  const now = input.now ?? new Date()
  assertClockNotRolledBack(input.state, now, input.toleranceMs)

  if (input.expires !== undefined) {
    const expiresMs = Date.parse(input.expires)
    if (!Number.isFinite(expiresMs) || now.getTime() > expiresMs) {
      throw new UpdaterError(
        'METADATA_EXPIRED',
        `Channel ${input.channel} metadata expired at ${input.expires}; refusing stale update (possible freeze attack)`
      )
    }
  }

  if (input.sequence !== undefined) {
    const prev = input.state.maxChannelSequence?.[input.channel]
    if (prev !== undefined && input.sequence <= prev) {
      throw new UpdaterError(
        'SEQUENCE_REPLAY_FORBIDDEN',
        `Descriptor sequence ${input.sequence} for channel ${input.channel} is not greater than persisted ${prev}`
      )
    }
  }

  const revoked = new Set<string>([...(input.state.revokedVersions ?? []), ...(input.descriptorRevokedVersions ?? [])])
  if (revoked.has(input.version)) {
    throw new UpdaterError('VERSION_REVOKED', `Release version ${input.version} has been revoked`)
  }
}

/**
 * Persist accepted channel sequence watermark and monotonic `lastSeenAt`
 * high-water timestamp. Never lowers existing watermarks (ZCU-04).
 */
export function recordChannelSequenceAndClock(
  root: string,
  channel: UpdateChannel,
  sequence: number | undefined,
  revokedVersions?: readonly string[],
  now: Date = new Date()
): UpdaterStateRecord {
  const state = requireUpdaterState(root)
  const prevSeq = state.maxChannelSequence?.[channel]
  const nextSeq = sequence !== undefined && (prevSeq === undefined || sequence > prevSeq) ? sequence : prevSeq
  const prevSeenMs = state.lastSeenAt ? Date.parse(state.lastSeenAt) : Number.NaN
  const nextSeenAt = Number.isFinite(prevSeenMs) && prevSeenMs > now.getTime() ? state.lastSeenAt! : now.toISOString()
  const mergedRevoked = [...new Set([...(state.revokedVersions ?? []), ...(revokedVersions ?? [])])]
  const next: UpdaterStateRecord = {
    ...state,
    updatedAt: now.toISOString(),
    lastSeenAt: nextSeenAt,
    ...(nextSeq !== undefined ? { maxChannelSequence: { ...state.maxChannelSequence, [channel]: nextSeq } } : {}),
    ...(mergedRevoked.length > 0 ? { revokedVersions: mergedRevoked } : {})
  }
  return writeUpdaterState(root, next)
}

/**
 * Persist threshold-verified root policy version and cumulative revocations
 * so a primary-signed descriptor can never suppress them (ZCU-02).
 */
export function recordRootPolicyState(
  root: string,
  input: {
    readonly rootVersion: number
    readonly revokedKeyIds: readonly string[]
    readonly revokedVersions: readonly string[]
    readonly now?: Date
  }
): UpdaterStateRecord {
  const state = requireUpdaterState(root)
  if (state.rootVersion !== undefined && input.rootVersion < state.rootVersion) {
    throw new UpdaterError(
      'ROOT_POLICY_INVALID',
      `Root version ${input.rootVersion} cannot regress below persisted ${state.rootVersion}`
    )
  }
  const now = input.now ?? new Date()
  const nextRevokedKeys = [...new Set([...(state.revokedKeyIds ?? []), ...input.revokedKeyIds])]
  const nextRevokedVersions = [...new Set([...(state.revokedVersions ?? []), ...input.revokedVersions])]
  const next: UpdaterStateRecord = {
    ...state,
    updatedAt: now.toISOString(),
    rootVersion: input.rootVersion,
    revokedKeyIds: nextRevokedKeys,
    revokedVersions: nextRevokedVersions
  }
  return writeUpdaterState(root, next)
}
