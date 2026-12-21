import { randomUUID } from 'node:crypto'
import path from 'node:path'

import * as z from 'zod'

import { updateChannelSchema } from '@shared/updater/contracts'
import {
  UPDATER_TRANSACTION_PHASES,
  type UpdaterHealthRecord,
  type UpdaterTransactionPhase,
  type UpdaterTransactionRecord
} from '@shared/updater/types'
import type { UpdateChannel } from '@shared/updater/versions'

import { UpdaterError } from './errors'
import { atomicWriteJsonDurable, readJsonFileOrNull, validateRelativePath } from './fs'
import { getUpdaterPaths, healthMarkerFile } from './paths'
import fs from './updaterFs'

const transactionSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    transactionId: z.string().min(8).max(128),
    phase: z.enum(UPDATER_TRANSACTION_PHASES as unknown as [UpdaterTransactionPhase, ...UpdaterTransactionPhase[]]),
    fromVersion: z.string().min(1).max(64),
    toVersion: z.string().min(1).max(64),
    channel: updateChannelSchema,
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
    artifactName: z.string().min(1).max(255),
    artifactSize: z.number().int().positive(),
    artifactSha256: z.string().regex(/^[a-f0-9]{64}$/),
    artifactSha512: z.string().regex(/^[a-f0-9]{128}$/),
    manifestSha256: z.string().regex(/^[a-f0-9]{64}$/),
    descriptorSha256: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    descriptorKeyId: z.string().min(1).max(128).optional(),
    manifestKeyId: z.string().min(1).max(128).optional(),
    descriptorSequence: z.number().int().positive().optional(),
    requiresDataBackup: z.boolean(),
    pendingDataMigrations: z.boolean(),
    migrationStarted: z.boolean(),
    backupPath: z.string().min(1).optional(),
    backupManifestSha256: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    recoveryPath: z.string().min(1).optional(),
    dataQuarantineComplete: z.boolean().optional(),
    error: z
      .strictObject({
        code: z.string().min(1).max(80),
        message: z.string().min(1).max(400)
      })
      .optional()
  })
  .superRefine((value, context) => {
    for (const field of ['backupPath', 'recoveryPath'] as const) {
      const candidate = value[field]
      if (!candidate) continue
      try {
        validateRelativePath(candidate)
      } catch {
        context.addIssue({ code: 'custom', path: [field], message: `${field} must be relative and safe` })
      }
    }
    if (value.artifactName.includes('/') || value.artifactName.includes('\\') || value.artifactName.includes('..')) {
      context.addIssue({ code: 'custom', path: ['artifactName'], message: 'artifactName must be a single component' })
    }
  })

const healthSchema = z.strictObject({
  schemaVersion: z.literal(1),
  transactionId: z.string().min(8).max(128),
  version: z.string().min(1).max(64),
  status: z.enum(['ok', 'failed']),
  checkedAt: z.string().min(1),
  detail: z.string().max(400).optional()
})

export function createTransactionRecord(input: {
  readonly fromVersion: string
  readonly toVersion: string
  readonly channel: UpdateChannel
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
  readonly phase?: UpdaterTransactionPhase
}): UpdaterTransactionRecord {
  const now = new Date().toISOString()
  return transactionSchema.parse({
    schemaVersion: 1,
    transactionId: randomUUID(),
    phase: input.phase ?? 'downloading',
    fromVersion: input.fromVersion,
    toVersion: input.toVersion,
    channel: input.channel,
    createdAt: now,
    updatedAt: now,
    artifactName: input.artifactName,
    artifactSize: input.artifactSize,
    artifactSha256: input.artifactSha256,
    artifactSha512: input.artifactSha512,
    manifestSha256: input.manifestSha256,
    ...(input.descriptorSha256 ? { descriptorSha256: input.descriptorSha256 } : {}),
    ...(input.descriptorKeyId ? { descriptorKeyId: input.descriptorKeyId } : {}),
    ...(input.manifestKeyId ? { manifestKeyId: input.manifestKeyId } : {}),
    ...(input.descriptorSequence !== undefined ? { descriptorSequence: input.descriptorSequence } : {}),
    requiresDataBackup: input.requiresDataBackup,
    pendingDataMigrations: input.pendingDataMigrations,
    migrationStarted: false
  })
}

export function readTransaction(root: string): UpdaterTransactionRecord | null {
  const paths = getUpdaterPaths(root)
  const raw = readJsonFileOrNull<unknown>(paths.transactionFile)
  if (raw === null) return null
  const parsed = transactionSchema.safeParse(raw)
  if (!parsed.success) {
    throw new UpdaterError('TRANSACTION_INVALID', 'Persisted updater transaction is invalid')
  }
  return parsed.data
}

export function writeTransaction(root: string, transaction: UpdaterTransactionRecord): void {
  const paths = getUpdaterPaths(root)
  const parsed = transactionSchema.safeParse(transaction)
  if (!parsed.success) throw new UpdaterError('TRANSACTION_INVALID', 'Refusing to persist invalid transaction')
  atomicWriteJsonDurable(paths.transactionFile, parsed.data)
}

export function updateTransaction(
  root: string,
  transaction: UpdaterTransactionRecord,
  patch: Partial<
    Pick<
      UpdaterTransactionRecord,
      | 'phase'
      | 'backupPath'
      | 'backupManifestSha256'
      | 'recoveryPath'
      | 'dataQuarantineComplete'
      | 'migrationStarted'
      | 'requiresDataBackup'
      | 'pendingDataMigrations'
      | 'error'
    >
  >
): UpdaterTransactionRecord {
  const next = transactionSchema.parse({
    ...transaction,
    ...patch,
    updatedAt: new Date().toISOString()
  })
  writeTransaction(root, next)
  return next
}

export function clearTransaction(root: string): void {
  const paths = getUpdaterPaths(root)
  fs.rmSync(paths.transactionFile, { force: true })
}

export function readHealthRecord(root: string, transactionId: string): UpdaterHealthRecord | null {
  const raw = readJsonFileOrNull<unknown>(healthMarkerFile(root, transactionId))
  if (raw === null) return null
  const parsed = healthSchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

export function writeHealthRecord(root: string, record: UpdaterHealthRecord): void {
  const parsed = healthSchema.parse(record)
  atomicWriteJsonDurable(healthMarkerFile(root, parsed.transactionId), parsed)
}

export function transactionRelativeBackupPath(fromVersion: string, toVersion: string, now = new Date()): string {
  const stamp = now.toISOString().replace(/[:.]/g, '-')
  return validateRelativePath(
    path.posix.join('chatsy-data', 'backups', 'pre-update', `${fromVersion}-to-${toVersion}-${stamp}`)
  )
}
