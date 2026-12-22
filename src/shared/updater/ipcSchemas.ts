import * as z from 'zod'

import { updateChannelSchema } from './contracts'
import { UPDATER_TRANSACTION_PHASES } from './types'
import type { UpdaterTransactionPhase } from './types'

const updaterPhaseSchema = z.enum([
  'idle',
  'checking',
  'up-to-date',
  'available',
  ...(UPDATER_TRANSACTION_PHASES as unknown as [UpdaterTransactionPhase, ...UpdaterTransactionPhase[]])
])

const releaseSummarySchema = z.strictObject({
  version: z.string().min(1),
  channel: updateChannelSchema,
  releasedAt: z.string().min(1),
  notesUrl: z.string().optional(),
  size: z.number().int().nonnegative(),
  sha256: z.string().length(64),
  sha512: z.string().length(128),
  requiresDataBackup: z.boolean(),
  minimumVersion: z.string().optional(),
  assetName: z.string().min(1),
  platform: z.enum(['windows', 'linux']),
  arch: z.literal('x64'),
  kind: z.string().min(1),
  authenticode: z.enum(['valid', 'unsigned', 'not-verified', 'not-applicable']),
  releaseSignature: z.enum(['ed25519-verified', 'not-applicable']).optional(),
  integrityVerified: z.boolean().optional(),
  authenticodePolicy: z.enum(['require-valid-authenticode', 'ed25519-only-stable-v1']).optional(),
  manifestKeyId: z.string().min(1),
  descriptorKeyId: z.string().min(1)
})

const progressSchema = z.strictObject({
  receivedBytes: z.number().int().nonnegative(),
  totalBytes: z.number().int().nonnegative(),
  percent: z.number().min(0).max(100)
})

const pendingTransactionSchema = z.strictObject({
  transactionId: z.string().min(1),
  phase: z.enum(UPDATER_TRANSACTION_PHASES as unknown as [UpdaterTransactionPhase, ...UpdaterTransactionPhase[]]),
  fromVersion: z.string().min(1),
  toVersion: z.string().min(1),
  errorCode: z.string().optional(),
  errorMessage: z.string().optional()
})

const errorPayloadSchema = z.strictObject({
  code: z.string().min(1),
  message: z.string().min(1)
})

export const nativeUpdaterProgressSchema = progressSchema

export const nativeUpdaterStateSchema = z.strictObject({
  schemaVersion: z.literal(1),
  enabled: z.boolean(),
  currentVersion: z.string().min(1),
  platform: z.string().min(1),
  arch: z.string().min(1),
  channel: updateChannelSchema,
  autoCheck: z.boolean(),
  phase: updaterPhaseSchema,
  release: releaseSummarySchema.nullable(),
  downloadProgress: progressSchema.nullable(),
  stagedVersion: z.string().nullable(),
  pendingTransaction: pendingTransactionSchema.nullable(),
  recoveryRequired: z.boolean(),
  lastError: errorPayloadSchema.nullable(),
  lastCheckedAt: z.string().nullable(),
  statusMessage: z.string().nullable()
})
