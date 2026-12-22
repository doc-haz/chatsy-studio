import path from 'node:path'

import Database from 'better-sqlite3'

import { UpdaterError } from './errors'
import { getFreeBytes, listRegularFilesNoFollow, lstatOrNull } from './fs'
import type { UpdaterPaths } from './paths'
import fs from './updaterFs'

export const UPDATE_SPACE_MARGIN_RATIO = 0.15

/** Top-level chatsy-data entries owned by the updater or transient, never backed up. */
export const UPDATER_BACKUP_EXCLUDED_TOP_LEVEL = ['updates', 'backups', 'recovery', 'temp', 'crashDumps'] as const
const EXCLUDED_SET = new Set<string>(UPDATER_BACKUP_EXCLUDED_TOP_LEVEL)

export interface SpacePlanInput {
  readonly artifactSize: number
  readonly extractedBytes: number
  readonly rollbackBytes: number
  readonly backupBytes: number
  readonly helperBytes: number
  readonly freeBytes: number | null
  readonly marginRatio?: number
}

export interface SpacePlan {
  readonly baseBytes: number
  readonly marginBytes: number
  readonly requiredBytes: number
  readonly freeBytes: number | null
  readonly sufficient: boolean
}

export function planUpdateSpace(input: SpacePlanInput): SpacePlan {
  const components = [
    input.artifactSize,
    input.extractedBytes,
    input.rollbackBytes,
    input.backupBytes,
    input.helperBytes
  ]
  if (components.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new UpdaterError('INVALID_ARGUMENT', 'Space plan components must be non-negative numbers')
  }
  const ratio = input.marginRatio ?? UPDATE_SPACE_MARGIN_RATIO
  const baseBytes = components.reduce((sum, value) => sum + Math.ceil(value), 0)
  const marginBytes = Math.ceil(baseBytes * ratio)
  const requiredBytes = baseBytes + marginBytes
  const sufficient = input.freeBytes === null ? true : input.freeBytes >= requiredBytes
  return { baseBytes, marginBytes, requiredBytes, freeBytes: input.freeBytes, sufficient }
}

export function assertEnoughSpace(plan: SpacePlan): void {
  if (!plan.sufficient) {
    throw new UpdaterError(
      'INSUFFICIENT_SPACE',
      `Insufficient disk space: need ${plan.requiredBytes} bytes (including ${plan.marginBytes} margin), available ${plan.freeBytes ?? 0}`
    )
  }
}

export function assertSameVolume(pathA: string, pathB: string): void {
  const statA = fs.statSync(pathA)
  const statB = fs.statSync(pathB)
  if (typeof statA.dev === 'number' && typeof statB.dev === 'number' && statA.dev !== statB.dev) {
    throw new UpdaterError('TRANSACTION_INVALID', 'Staging, rollback and portable root must share the same volume')
  }
}

export function measureDirectoryTreeBytes(directory: string): { readonly files: number; readonly bytes: number } {
  const stats = lstatOrNull(directory)
  if (!stats) return { files: 0, bytes: 0 }
  if (stats.isSymbolicLink()) throw new UpdaterError('UNSAFE_PATH', `Symlink is not allowed: ${directory}`)
  if (!stats.isDirectory()) return { files: 1, bytes: stats.size }
  const files = listRegularFilesNoFollow(directory)
  let bytes = 0
  for (const relative of files) {
    bytes += fs.lstatSync(path.join(directory, ...relative.split('/'))).size
  }
  return { files: files.length, bytes }
}

export function measureBackupSourceBytes(dataRoot: string): number {
  const rootStats = lstatOrNull(dataRoot)
  if (!rootStats) return 0
  if (rootStats.isSymbolicLink() || !rootStats.isDirectory()) {
    throw new UpdaterError('UNSAFE_PATH', 'chatsy-data must be a real directory')
  }
  let bytes = 0
  const visit = (directory: string, isTopLevel: boolean): void => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (isTopLevel && EXCLUDED_SET.has(entry.name)) continue
      const full = path.join(directory, entry.name)
      const stats = fs.lstatSync(full)
      if (stats.isSymbolicLink()) {
        throw new UpdaterError('UNSAFE_PATH', `Symlink or reparse point in chatsy-data: ${entry.name}`)
      }
      if (stats.isDirectory()) {
        visit(full, false)
      } else if (stats.isFile()) {
        if (stats.nlink > 1) {
          throw new UpdaterError('UNSAFE_PATH', `Hardlink in chatsy-data is not supported: ${entry.name}`)
        }
        bytes += stats.size
      } else {
        throw new UpdaterError('UNSAFE_PATH', `Special file in chatsy-data: ${entry.name}`)
      }
    }
  }
  visit(dataRoot, true)
  return bytes
}

export function measureAppInventoryBytes(root: string, inventoryRelatives: readonly string[]): number {
  return inventoryRelatives.reduce((sum, relative) => {
    const stats = lstatOrNull(path.join(root, ...relative.split('/')))
    return sum + (stats && stats.isFile() ? stats.size : 0)
  }, 0)
}

export function computeFreeBytesForPaths(paths: UpdaterPaths): number | null {
  return getFreeBytes(paths.updatesDir)
}

export interface PendingMigrationDetection {
  readonly pending: boolean
  readonly reason: string
}

/**
 * Detects pending Drizzle migrations for the primary SQLite database using the
 * migration journal shipped in the staged next version. When the DB does not
 * exist yet, no data migration is pending. Unreadable/malformed state fails
 * closed (pending=true) so the helper always performs a verified backup.
 */
export function detectPendingDataMigrations(dataRoot: string, extractedRoot: string): PendingMigrationDetection {
  const dbPath = path.join(dataRoot, 'profile', 'Data', 'cherrystudio.sqlite')
  const dbStats = lstatOrNull(dbPath)
  if (!dbStats) return { pending: false, reason: 'no-database' }
  if (!dbStats.isFile()) throw new UpdaterError('MIGRATION_DETECTION_FAILED', 'Database path is not a regular file')
  const journalPath = path.join(extractedRoot, 'resources', 'migrations', 'sqlite-drizzle', 'meta', '_journal.json')
  const journalStats = lstatOrNull(journalPath)
  if (!journalStats || !journalStats.isFile()) {
    return { pending: false, reason: 'journal-not-shipped' }
  }
  let journal: { entries?: Array<{ when?: unknown }> }
  try {
    journal = JSON.parse(fs.readFileSync(journalPath, 'utf8')) as { entries?: Array<{ when?: unknown }> }
  } catch (error) {
    throw new UpdaterError('MIGRATION_DETECTION_FAILED', 'Could not parse next version migration journal', {
      cause: error
    })
  }
  const entries = Array.isArray(journal.entries) ? journal.entries : []
  const migrationTimes = entries
    .map((entry) => entry.when)
    .filter((when): when is number => typeof when === 'number' && Number.isFinite(when))
  if (migrationTimes.length === 0) return { pending: false, reason: 'no-migrations' }
  let db: Database.Database | null = null
  try {
    db = new Database(dbPath, { readonly: true, fileMustExist: true })
    const table = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'")
      .get() as { name?: string } | undefined
    if (!table) return { pending: true, reason: 'migrations-table-missing' }
    const row = db.prepare('SELECT max(created_at) AS maxCreatedAt FROM __drizzle_migrations').get() as
      | { maxCreatedAt?: number | null }
      | undefined
    const applied = row?.maxCreatedAt ?? null
    if (applied === null) return { pending: true, reason: 'no-applied-migrations' }
    const pending = migrationTimes.some((when) => when > applied)
    return { pending, reason: pending ? 'newer-migration-present' : 'current' }
  } catch (error) {
    throw new UpdaterError('MIGRATION_DETECTION_FAILED', 'Could not inspect database migrations', { cause: error })
  } finally {
    db?.close()
  }
}
