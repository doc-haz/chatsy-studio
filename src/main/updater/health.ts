import { loggerService } from '@logger'
import type { UpdaterHealthRecord, UpdaterTransactionRecord } from '@shared/updater/types'

import { UpdaterError } from './errors'
import { removeTreeNoFollow } from './fs'
import { cleanupHelperBundle } from './helper'
import {
  readHealthRecord,
  readTransaction,
  transactionRelativeBackupPath,
  updateTransaction,
  writeHealthRecord,
  writeTransaction
} from './journal'
import { getUpdaterPaths } from './paths'
import { recordCommittedTransaction } from './state'

const logger = loggerService.withContext('UpdaterHealth')

export interface UpdaterStartupInspection {
  readonly action: 'continue' | 'recover' | 'blocked'
  readonly reason: string
  readonly pendingHealthTransactionId?: string
  readonly transaction?: UpdaterTransactionRecord
}

export function parseHealthCheckArgument(argv: readonly string[]): string | null {
  const prefix = '--chatsy-update-health-check='
  for (const arg of argv) {
    if (!arg.startsWith(prefix)) continue
    const value = arg.slice(prefix.length)
    if (/^[A-Za-z0-9-]{8,128}$/.test(value)) return value
    return null
  }
  return null
}

export function inspectUpdaterStartup(input: {
  readonly root: string
  readonly currentVersion: string
}): UpdaterStartupInspection {
  let transaction: UpdaterTransactionRecord | null
  try {
    transaction = readTransaction(input.root)
  } catch {
    return { action: 'blocked', reason: 'transaction-corrupt' }
  }
  if (!transaction) return { action: 'continue', reason: 'no-transaction' }
  switch (transaction.phase) {
    case 'downloading':
    case 'staged':
    case 'awaiting-restart':
    case 'backup-pending':
    case 'backup-complete':
    case 'swapping':
    case 'rolling-back':
      return {
        action: 'recover',
        reason: `interrupted-${transaction.phase}`,
        transaction
      }
    case 'awaiting-first-boot': {
      if (transaction.toVersion !== input.currentVersion) {
        return {
          action: 'recover',
          reason: 'first-boot-version-mismatch',
          transaction
        }
      }
      const health = readHealthRecord(input.root, transaction.transactionId)
      if (health?.status === 'failed') {
        return { action: 'recover', reason: 'health-failed', transaction }
      }
      return {
        action: 'continue',
        reason: 'awaiting-health-marker',
        pendingHealthTransactionId: transaction.transactionId,
        transaction
      }
    }
    case 'recovery-required':
      return { action: 'blocked', reason: 'recovery-required', transaction }
    case 'committed':
    case 'rolled-back':
    case 'failed':
    case 'idle':
      return { action: 'continue', reason: `terminal-${transaction.phase}`, transaction }
    default:
      return { action: 'blocked', reason: 'unknown-transaction-phase', transaction }
  }
}

export function pendingHealthTransactionId(root: string, currentVersion: string): string | null {
  const inspection = inspectUpdaterStartup({ root, currentVersion })
  return inspection.action === 'continue' ? (inspection.pendingHealthTransactionId ?? null) : null
}

export function completeUpdaterHealthCheck(
  root: string,
  input: {
    readonly transactionId: string
    readonly version: string
    readonly status: 'ok' | 'failed'
    readonly detail?: string
  }
): { readonly transaction: UpdaterTransactionRecord | null; readonly health: UpdaterHealthRecord } {
  const transaction = readTransaction(root)
  if (!transaction || transaction.phase !== 'awaiting-first-boot') {
    const health: UpdaterHealthRecord = {
      schemaVersion: 1,
      transactionId: input.transactionId,
      version: input.version,
      status: input.status,
      checkedAt: new Date().toISOString(),
      ...(input.detail ? { detail: input.detail.slice(0, 400) } : {})
    }
    writeHealthRecord(root, health)
    return { transaction, health }
  }
  if (input.transactionId !== transaction.transactionId) {
    throw new UpdaterError('TRANSACTION_CONFLICT', 'Health marker transaction id does not match journal')
  }
  if (input.version !== transaction.toVersion) {
    throw new UpdaterError('TRANSACTION_CONFLICT', 'Health marker version does not match transaction target')
  }
  const health: UpdaterHealthRecord = {
    schemaVersion: 1,
    transactionId: transaction.transactionId,
    version: input.version,
    status: input.status,
    checkedAt: new Date().toISOString(),
    ...(input.detail ? { detail: input.detail.slice(0, 400) } : {})
  }
  writeHealthRecord(root, health)
  if (input.status !== 'ok') return { transaction, health }
  // Durable healthy watermark and release identity are written only after the
  // new version passed bootstrap + IPC health.
  recordCommittedTransaction(root, transaction)
  const { error: _error, ...withoutError } = transaction
  void _error
  const committed: UpdaterTransactionRecord = {
    ...withoutError,
    phase: 'committed',
    updatedAt: new Date().toISOString()
  }
  writeTransaction(root, committed)
  cleanupCommittedArtifacts(root, transaction.transactionId)
  return { transaction: committed, health }
}

export function cleanupCommittedArtifacts(root: string, transactionId: string, retryLevel = 0): boolean {
  const paths = getUpdaterPaths(root)
  let allRemoved = true
  for (const [label, directory] of [
    ['rollback', `${paths.rollbackDir}/${transactionId}`],
    ['staging', `${paths.stagingDir}/${transactionId}`]
  ] as const) {
    try {
      removeTreeNoFollow(directory)
    } catch (error) {
      allRemoved = false
      const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : 'UNKNOWN'
      logger.warn('Committed updater artifact cleanup deferred', { label, code, retryLevel })
    }
  }
  cleanupHelperBundle(root)
  if (!allRemoved && retryLevel < 4) {
    const timer = setTimeout(
      () => {
        cleanupCommittedArtifacts(root, transactionId, retryLevel + 1)
      },
      2500 * (retryLevel + 1)
    )
    timer.unref?.()
  }
  return allRemoved
}

export function describePrecomputedBackupPath(fromVersion: string, toVersion: string, now = new Date()): string {
  const relative = transactionRelativeBackupPath(fromVersion, toVersion, now)
  return relative
}

export function markTransactionHealthFailure(
  root: string,
  transactionId: string,
  error: unknown
): UpdaterTransactionRecord | null {
  const transaction = readTransaction(root)
  if (!transaction || transaction.transactionId !== transactionId || transaction.phase !== 'awaiting-first-boot') {
    return null
  }
  const message = error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300)
  return updateTransaction(root, transaction, {
    error: { code: 'STARTUP_FAILED', message }
  })
}
