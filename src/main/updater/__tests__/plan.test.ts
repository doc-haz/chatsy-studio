import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import Database from 'better-sqlite3'
import { afterEach, describe, expect, it } from 'vitest'

import { UpdaterError } from '../errors'
import { readChecksumInventory } from '../inventory'
import {
  assertEnoughSpace,
  assertSameVolume,
  detectPendingDataMigrations,
  measureAppInventoryBytes,
  measureBackupSourceBytes,
  planUpdateSpace
} from '../plan'
import { packageFiles, writePackageTree } from './fixtures'

const tempDirs: string[] = []

function makeRoot(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-plan-'))
  tempDirs.push(directory)
  return directory
}

afterEach(() => {
  for (const directory of tempDirs.splice(0)) fs.rmSync(directory, { recursive: true, force: true })
})

describe('space planning and preflight', () => {
  it('computes the exact 15% safety margin formula and fails closed', () => {
    const plan = planUpdateSpace({
      artifactSize: 1000,
      extractedBytes: 2000,
      rollbackBytes: 500,
      backupBytes: 300,
      helperBytes: 200,
      freeBytes: 4600
    })
    expect(plan.baseBytes).toBe(4000)
    expect(plan.marginBytes).toBe(600)
    expect(plan.requiredBytes).toBe(4600)
    expect(plan.sufficient).toBe(true)
    expect(() => assertEnoughSpace(plan)).not.toThrow()

    const insufficient = planUpdateSpace({
      artifactSize: 1000,
      extractedBytes: 2000,
      rollbackBytes: 500,
      backupBytes: 300,
      helperBytes: 200,
      freeBytes: 4599
    })
    expect(insufficient.sufficient).toBe(false)
    expect(() => assertEnoughSpace(insufficient)).toThrowError(UpdaterError)
    expect(() => assertEnoughSpace(insufficient)).toThrow(/Insufficient disk space/i)
    expect(planUpdateSpace({ ...insufficientInput(), freeBytes: null }).sufficient).toBe(true)
  })

  it('validates same-volume staging, backup tree size and checksum inventory', () => {
    const root = makeRoot()
    writePackageTree(root, packageFiles('0.2.4'))
    fs.mkdirSync(path.join(root, 'chatsy-data', 'profile', 'Data'), { recursive: true })
    fs.writeFileSync(path.join(root, 'chatsy-data', 'profile', 'Data', 'cherrystudio.sqlite'), 'x'.repeat(120))
    fs.mkdirSync(path.join(root, 'chatsy-data', 'config'), { recursive: true })
    fs.writeFileSync(path.join(root, 'chatsy-data', 'config', 'settings.json'), 'y'.repeat(30))
    expect(() => assertSameVolume(root, path.join(root, 'chatsy-data'))).not.toThrow()
    expect(measureBackupSourceBytes(path.join(root, 'chatsy-data'))).toBe(150)
    const inventory = readChecksumInventory(root)
    expect(inventory.has('SHA256SUMS.txt')).toBe(true)
    expect(measureAppInventoryBytes(root, [...inventory.keys()])).toBeGreaterThan(0)
  })
})

describe('pending SQLite migration detection', () => {
  function createMigrationFixture(appliedMax: number | null, journalWhen: number[]) {
    const root = makeRoot()
    const dataRoot = path.join(root, 'chatsy-data')
    const dbDir = path.join(dataRoot, 'profile', 'Data')
    fs.mkdirSync(dbDir, { recursive: true })
    const db = new Database(path.join(dbDir, 'cherrystudio.sqlite'))
    if (appliedMax !== null) {
      db.exec('CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY, created_at INTEGER)')
      db.prepare('INSERT INTO __drizzle_migrations (created_at) VALUES (?)').run(appliedMax)
    }
    db.close()
    const extracted = path.join(root, 'extracted')
    const journalDir = path.join(extracted, 'resources', 'migrations', 'sqlite-drizzle', 'meta')
    fs.mkdirSync(journalDir, { recursive: true })
    fs.writeFileSync(
      path.join(journalDir, '_journal.json'),
      JSON.stringify({ entries: journalWhen.map((when) => ({ when })) }),
      'utf8'
    )
    return { dataRoot, extracted }
  }

  it('detects pending migrations, current schema and missing database/journal', () => {
    const pending = createMigrationFixture(1000, [1000, 2000])
    expect(detectPendingDataMigrations(pending.dataRoot, pending.extracted)).toMatchObject({ pending: true })

    const current = createMigrationFixture(2000, [1000, 2000])
    expect(detectPendingDataMigrations(current.dataRoot, current.extracted)).toMatchObject({ pending: false })

    const missingTable = createMigrationFixture(null, [1000])
    expect(detectPendingDataMigrations(missingTable.dataRoot, missingTable.extracted)).toMatchObject({
      pending: true,
      reason: 'migrations-table-missing'
    })

    const fresh = makeRoot()
    const freshData = path.join(fresh, 'chatsy-data')
    const freshExtracted = path.join(fresh, 'extracted')
    expect(detectPendingDataMigrations(freshData, freshExtracted)).toMatchObject({
      pending: false,
      reason: 'no-database'
    })

    const noJournal = createMigrationFixture(1000, [1000])
    fs.rmSync(path.join(noJournal.extracted, 'resources', 'migrations'), { recursive: true, force: true })
    expect(detectPendingDataMigrations(noJournal.dataRoot, noJournal.extracted)).toMatchObject({
      pending: false,
      reason: 'journal-not-shipped'
    })
  })
})

function insufficientInput() {
  return {
    artifactSize: 1000,
    extractedBytes: 2000,
    rollbackBytes: 500,
    backupBytes: 300,
    helperBytes: 200
  }
}
