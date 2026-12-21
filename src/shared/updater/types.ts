import type { UpdateChannel } from './versions'

export const UPDATER_TRANSACTION_PHASES = [
  'idle',
  'downloading',
  'staged',
  'awaiting-restart',
  'backup-pending',
  'backup-complete',
  'swapping',
  'awaiting-first-boot',
  'committed',
  'failed',
  'rolling-back',
  'rolled-back',
  'recovery-required'
] as const

export type UpdaterTransactionPhase = (typeof UPDATER_TRANSACTION_PHASES)[number]

export interface UpdaterErrorPayload {
  readonly code: string
  readonly message: string
}

export interface UpdaterTransactionRecord {
  readonly schemaVersion: 1
  readonly transactionId: string
  readonly phase: UpdaterTransactionPhase
  readonly fromVersion: string
  readonly toVersion: string
  readonly channel: UpdateChannel
  readonly createdAt: string
  readonly updatedAt: string
  readonly artifactName: string
  readonly artifactSize: number
  readonly artifactSha256: string
  readonly artifactSha512: string
  readonly manifestSha256: string
  readonly descriptorSha256?: string
  readonly descriptorKeyId?: string
  readonly manifestKeyId?: string
  readonly descriptorSequence?: number
  readonly requiresDataBackup: boolean
  readonly pendingDataMigrations: boolean
  readonly migrationStarted: boolean
  readonly backupPath?: string
  readonly backupManifestSha256?: string
  readonly recoveryPath?: string
  readonly dataQuarantineComplete?: boolean
  readonly error?: UpdaterErrorPayload
}

/**
 * Durable anti-replay and release-identity watermark. Persisted atomically at
 * `chatsy-data/updates/state.json`; written only after a verified healthy
 * startup (or rollback bookkeeping) so failed candidates can be retried.
 */
export interface UpdaterStateReleaseIdentity {
  readonly version: string
  readonly channel: UpdateChannel
  readonly transactionId: string
  readonly manifestSha256: string
  readonly artifactSha256: string
  readonly descriptorKeyId?: string
  readonly manifestKeyId?: string
}

export type AuthenticodePolicy = 'require-valid-authenticode' | 'ed25519-only-stable-v1'
export type ReleaseKeyRole = 'root-recovery' | 'prod-primary' | 'dev-internal'

export interface UpdaterStateRecord {
  readonly schemaVersion: 1
  readonly currentVersion: string
  readonly maxHealthyVersion: string
  readonly channel: UpdateChannel
  readonly lastTransactionId: string | null
  readonly lastTransactionPhase: 'committed' | 'rolled-back' | 'recovery-required' | null
  readonly lastHealthyAt: string
  readonly updatedAt: string
  readonly lastHealthyRelease: UpdaterStateReleaseIdentity | null
  /** Monotonic descriptor sequence watermark per channel (ZCU-04). */
  readonly maxChannelSequence?: Readonly<Partial<Record<UpdateChannel, number>>>
  /** High-water wall-clock timestamp used to detect significant clock rollback (ZCU-04). */
  readonly lastSeenAt?: string
  /** Highest root-policy version accepted with 2-of-3 threshold (ZCU-02). */
  readonly rootVersion?: number
  /** Persistent root-signed revoked key IDs; primary descriptors cannot drop them (ZCU-02). */
  readonly revokedKeyIds?: readonly string[]
  /** Persistent revoked release versions (ZCU-02/ZCU-04). */
  readonly revokedVersions?: readonly string[]
}

export interface UpdaterSettingsRecord {
  readonly schemaVersion: 1
  readonly channel: UpdateChannel
  readonly autoCheck: boolean
}

export interface NativeUpdaterReleaseSummary {
  readonly version: string
  readonly channel: UpdateChannel
  readonly releasedAt: string
  readonly notesUrl?: string
  readonly size: number
  readonly sha256: string
  readonly sha512: string
  readonly requiresDataBackup: boolean
  readonly minimumVersion?: string
  readonly assetName: string
  readonly platform: 'windows' | 'linux'
  readonly arch: 'x64'
  readonly kind: string
  readonly authenticode: 'valid' | 'unsigned' | 'not-verified' | 'not-applicable'
  readonly releaseSignature?: 'ed25519-verified' | 'not-applicable'
  readonly integrityVerified?: boolean
  readonly authenticodePolicy?: AuthenticodePolicy
  readonly manifestKeyId: string
  readonly descriptorKeyId: string
}

export interface NativeUpdaterProgress {
  readonly receivedBytes: number
  readonly totalBytes: number
  readonly percent: number
}

export interface NativeUpdaterPendingTransaction {
  readonly transactionId: string
  readonly phase: UpdaterTransactionPhase
  readonly fromVersion: string
  readonly toVersion: string
  readonly errorCode?: string
  readonly errorMessage?: string
}

export interface NativeUpdaterState {
  readonly schemaVersion: 1
  readonly enabled: boolean
  readonly currentVersion: string
  readonly platform: string
  readonly arch: string
  readonly channel: UpdateChannel
  readonly autoCheck: boolean
  readonly phase: UpdaterTransactionPhase | 'idle' | 'checking' | 'up-to-date' | 'available'
  readonly release: NativeUpdaterReleaseSummary | null
  readonly downloadProgress: NativeUpdaterProgress | null
  readonly stagedVersion: string | null
  readonly pendingTransaction: NativeUpdaterPendingTransaction | null
  readonly recoveryRequired: boolean
  readonly lastError: UpdaterErrorPayload | null
  readonly lastCheckedAt: string | null
  readonly statusMessage: string | null
}

export interface UpdaterHealthRecord {
  readonly schemaVersion: 1
  readonly transactionId: string
  readonly version: string
  readonly status: 'ok' | 'failed'
  readonly checkedAt: string
  readonly detail?: string
}

export const DEFAULT_UPDATER_SETTINGS: UpdaterSettingsRecord = {
  schemaVersion: 1,
  channel: 'stable',
  autoCheck: false
}
