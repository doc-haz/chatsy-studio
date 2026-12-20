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
  readonly requiresDataBackup: boolean
  readonly pendingDataMigrations: boolean
  readonly migrationStarted: boolean
  readonly backupPath?: string
  readonly error?: UpdaterErrorPayload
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
  readonly testMode: boolean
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
