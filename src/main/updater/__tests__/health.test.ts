import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  completeUpdaterHealthCheck,
  inspectUpdaterStartup,
  parseHealthCheckArgument,
  pendingHealthTransactionId
} from '../health'
import {
  createTransactionRecord,
  readHealthRecord,
  readTransaction,
  writeHealthRecord,
  writeTransaction
} from '../journal'
import { getUpdaterPaths, transactionRollbackDir, transactionStagingDir } from '../paths'

const tempDirs: string[] = []

function makeRoot(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-health-'))
  tempDirs.push(directory)
  return directory
}

function makeTransaction(phase: Parameters<typeof createTransactionRecord>[0]['phase'] = 'awaiting-first-boot') {
  return createTransactionRecord({
    fromVersion: '0.2.4',
    toVersion: '0.3.0',
    channel: 'stable',
    artifactName: 'CHATSY-STUDIO-0.3.0-win-x64-portable.zip',
    artifactSize: 100,
    artifactSha256: 'a'.repeat(64),
    artifactSha512: 'b'.repeat(128),
    manifestSha256: 'c'.repeat(64),
    requiresDataBackup: false,
    pendingDataMigrations: false,
    phase
  })
}

afterEach(() => {
  for (const directory of tempDirs.splice(0)) fs.rmSync(directory, { recursive: true, force: true })
})

describe('updater preboot inspection and health transaction', () => {
  it('parses only well-formed health-check arguments', () => {
    expect(parseHealthCheckArgument(['CHATSY STUDIO.exe'])).toBeNull()
    expect(parseHealthCheckArgument(['--chatsy-update-health-check=abc-12345678'])).toBe('abc-12345678')
    expect(parseHealthCheckArgument(['--chatsy-update-health-check=../../evil'])).toBeNull()
    expect(parseHealthCheckArgument(['--chatsy-update-health-check='])).toBeNull()
  })

  it('routes pending transactions to continue, recover or blocked according to state', () => {
    const root = makeRoot()
    expect(inspectUpdaterStartup({ root, currentVersion: '0.2.4' })).toMatchObject({ action: 'continue' })

    const tx = makeTransaction('awaiting-first-boot')
    writeTransaction(root, tx)
    expect(inspectUpdaterStartup({ root, currentVersion: '0.2.4' }).action).toBe('recover')
    const awaitHealth = inspectUpdaterStartup({ root, currentVersion: '0.3.0' })
    expect(awaitHealth).toMatchObject({
      action: 'continue',
      pendingHealthTransactionId: tx.transactionId
    })
    expect(pendingHealthTransactionId(root, '0.3.0')).toBe(tx.transactionId)

    writeHealthRecord(root, {
      schemaVersion: 1,
      transactionId: tx.transactionId,
      version: '0.3.0',
      status: 'failed',
      checkedAt: new Date().toISOString()
    })
    expect(inspectUpdaterStartup({ root, currentVersion: '0.3.0' }).action).toBe('recover')

    writeHealthRecord(root, {
      schemaVersion: 1,
      transactionId: tx.transactionId,
      version: '0.3.0',
      status: 'ok',
      checkedAt: new Date().toISOString()
    })
    expect(inspectUpdaterStartup({ root, currentVersion: '0.3.0' }).action).toBe('continue')
  })

  it.each([
    'downloading',
    'staged',
    'awaiting-restart',
    'backup-pending',
    'backup-complete',
    'swapping',
    'rolling-back'
  ] as const)('requests recovery for interrupted %s phase', (phase) => {
    const root = makeRoot()
    writeTransaction(root, makeTransaction(phase))
    expect(inspectUpdaterStartup({ root, currentVersion: '0.2.4' })).toMatchObject({ action: 'recover' })
  })

  it('blocks on recovery-required transactions and corrupt journals', () => {
    const root = makeRoot()
    writeTransaction(root, makeTransaction('recovery-required'))
    expect(inspectUpdaterStartup({ root, currentVersion: '0.3.0' })).toMatchObject({ action: 'blocked' })
    fs.writeFileSync(getUpdaterPaths(root).transactionFile, '{not json', 'utf8')
    expect(inspectUpdaterStartup({ root, currentVersion: '0.3.0' })).toMatchObject({
      action: 'blocked',
      reason: 'transaction-corrupt'
    })
  })

  it('commits only on healthy startup and cleans rollback/staging artifacts', () => {
    const root = makeRoot()
    const tx = makeTransaction('awaiting-first-boot')
    writeTransaction(root, tx)
    const rollbackDir = transactionRollbackDir(root, tx.transactionId)
    const stagingDir = transactionStagingDir(root, tx.transactionId)
    fs.mkdirSync(rollbackDir, { recursive: true })
    fs.mkdirSync(stagingDir, { recursive: true })
    fs.writeFileSync(path.join(rollbackDir, 'old.txt'), 'old')
    fs.writeFileSync(path.join(stagingDir, 'new.txt'), 'new')

    expect(() =>
      completeUpdaterHealthCheck(root, {
        transactionId: 'other-transaction',
        version: '0.3.0',
        status: 'ok'
      })
    ).toThrow(/does not match/i)

    const result = completeUpdaterHealthCheck(root, {
      transactionId: tx.transactionId,
      version: '0.3.0',
      status: 'ok'
    })
    expect(result.transaction?.phase).toBe('committed')
    expect(readTransaction(root)?.phase).toBe('committed')
    expect(readHealthRecord(root, tx.transactionId)).toMatchObject({ status: 'ok', version: '0.3.0' })
    const state = JSON.parse(fs.readFileSync(getUpdaterPaths(root).stateFile, 'utf8')) as Record<string, unknown>
    expect(state).toMatchObject({
      currentVersion: '0.3.0',
      maxHealthyVersion: '0.3.0',
      lastTransactionId: tx.transactionId,
      lastTransactionPhase: 'committed'
    })
    expect(fs.existsSync(rollbackDir)).toBe(false)
    expect(fs.existsSync(stagingDir)).toBe(false)
  })

  it('records failure without committing and keeps rollback data available', () => {
    const root = makeRoot()
    const tx = makeTransaction('awaiting-first-boot')
    writeTransaction(root, tx)
    const rollbackDir = transactionRollbackDir(root, tx.transactionId)
    fs.mkdirSync(rollbackDir, { recursive: true })
    const result = completeUpdaterHealthCheck(root, {
      transactionId: tx.transactionId,
      version: '0.3.0',
      status: 'failed',
      detail: 'simulated crash'
    })
    expect(result.transaction?.phase).toBe('awaiting-first-boot')
    expect(readTransaction(root)?.phase).toBe('awaiting-first-boot')
    expect(readHealthRecord(root, tx.transactionId)).toMatchObject({ status: 'failed', detail: 'simulated crash' })
    expect(fs.existsSync(getUpdaterPaths(root).stateFile)).toBe(false)
    expect(fs.existsSync(rollbackDir)).toBe(true)
  })
})
