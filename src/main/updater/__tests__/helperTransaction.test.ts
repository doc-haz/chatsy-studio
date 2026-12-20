import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  createTransactionRecord,
  readHealthRecord,
  readTransaction,
  writeHealthRecord,
  writeTransaction
} from '../journal'
import { getUpdaterPaths, transactionRollbackDir, transactionStagingDir } from '../paths'
import { checksumFileContent, packageFiles, writePackageTree } from './fixtures'

interface HelperModule {
  runApply(options: Record<string, unknown>): Promise<{ status: string; transaction?: Record<string, unknown> }>
  runRecover(options: Record<string, unknown>): Promise<{ status: string; transaction?: Record<string, unknown> }>
  rollbackApplication(
    root: string,
    transaction: Record<string, unknown>,
    options: Record<string, unknown>
  ): { transaction: Record<string, unknown> }
  createDataBackup(root: string, transaction: Record<string, unknown>, options?: Record<string, unknown>): unknown
  verifyDataBackup(root: string, backupPath: string): { complete: boolean; entries: unknown[] }
  acquireLockSync(lockFile: string, options?: { waitMs?: number }): { release(): void }
  updaterPaths(root: string): Record<string, string>
}

const require = createRequire(import.meta.url)
const helper = require('../helper/apply-update.cjs') as HelperModule
const tempDirs: string[] = []

afterEach(() => {
  for (const directory of tempDirs.splice(0)) {
    const resolved = path.resolve(directory)
    if (resolved.toLowerCase().startsWith(os.tmpdir().toLowerCase())) {
      fs.rmSync(resolved, { recursive: true, force: true })
    }
  }
})

function makeTempRoot(prefix = 'chatsy-helper-'): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  tempDirs.push(directory)
  return directory
}

interface TreeFixture {
  readonly root: string
  readonly transaction: ReturnType<typeof createTransactionRecord>
  readonly oldFiles: Map<string, Buffer>
  readonly oldData: Map<string, string>
}

function setupTree(
  options: {
    readonly root?: string
    readonly version?: string
    readonly currentVersion?: string
    readonly requiresDataBackup?: boolean
    readonly channel?: 'stable' | 'beta' | 'dev'
  } = {}
): TreeFixture {
  const root = options.root ?? makeTempRoot()
  fs.mkdirSync(root, { recursive: true })
  const oldFiles = packageFiles(options.currentVersion ?? '0.2.4')
  oldFiles.set('obsolete.txt', Buffer.from('old-only', 'utf8'))
  writePackageTree(root, oldFiles)
  fs.writeFileSync(path.join(root, 'user-created.txt'), 'do not touch me', 'utf8')

  const oldData = new Map<string, string>([
    ['profile/Data/cherrystudio.sqlite', 'db-old'],
    ['profile/Data/Notes/nota.txt', 'nota vieja'],
    ['config/updater-settings.json', '{"schemaVersion":1,"channel":"stable","autoCheck":false}'],
    ['credentials/vault.json', 'encrypted-vault-old'],
    ['logs/app.log', 'old log']
  ])
  for (const [relative, content] of oldData) {
    const target = path.join(root, 'chatsy-data', ...relative.split('/'))
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, content, 'utf8')
  }

  const newFiles = packageFiles(options.version ?? '0.3.0')
  newFiles.set('new-feature.txt', Buffer.from('new-only', 'utf8'))
  const newTree = new Map(newFiles)
  newTree.set('SHA256SUMS.txt', checksumFileContent(newTree))

  const transaction = createTransactionRecord({
    fromVersion: options.currentVersion ?? '0.2.4',
    toVersion: options.version ?? '0.3.0',
    channel: options.channel ?? 'stable',
    artifactName: 'CHATSY-STUDIO-0.3.0-win-x64-portable.zip',
    artifactSize: 1234,
    artifactSha256: 'a'.repeat(64),
    artifactSha512: 'b'.repeat(128),
    manifestSha256: 'c'.repeat(64),
    requiresDataBackup: options.requiresDataBackup ?? false,
    pendingDataMigrations: false,
    phase: 'awaiting-restart'
  })
  const staging = transactionStagingDir(root, transaction.transactionId)
  writePackageTree(path.join(staging, 'extracted'), newTree, { withChecksums: false })
  writeTransaction(root, transaction)
  return { root, transaction, oldFiles, oldData }
}

function readTreeSnapshot(root: string, exclude: string[] = []): Map<string, string> {
  const snapshot = new Map<string, string>()
  const visit = (directory: string, prefix: string): void => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name
      if (exclude.some((item) => relative === item || relative.startsWith(`${item}/`))) continue
      const full = path.join(directory, entry.name)
      if (entry.isDirectory()) visit(full, relative)
      else if (entry.isFile()) {
        snapshot.set(relative, createHash('sha256').update(fs.readFileSync(full)).digest('hex'))
      }
    }
  }
  visit(root, '')
  return snapshot
}

function dataSnapshot(root: string): Map<string, string> {
  const snapshot = new Map<string, string>()
  const dataRoot = path.join(root, 'chatsy-data')
  const roots = ['profile', 'home', 'config', 'credentials', 'logs']
  for (const name of roots) {
    const directory = path.join(dataRoot, name)
    if (!fs.existsSync(directory)) continue
    const visit = (current: string, prefix: string): void => {
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name)
        const relative = `${prefix}/${entry.name}`
        if (entry.isDirectory()) visit(full, relative)
        else if (entry.isFile()) snapshot.set(relative, fs.readFileSync(full, 'utf8'))
      }
    }
    visit(directory, name)
  }
  return snapshot
}

async function expectHelperError(promise: Promise<unknown>, code: string): Promise<Error> {
  const error = await promise.then(
    () => null,
    (failure: unknown) => failure
  )
  expect(error).toBeInstanceOf(Error)
  expect(error).toMatchObject({ code })
  return error as Error
}

describe('transactional helper: swap, commit, rollback and data safety', () => {
  it('swaps the app, preserves chatsy-data and unknown files, then commits after verified health', async () => {
    const fixture = setupTree()
    const beforeData = dataSnapshot(fixture.root)
    const result = await helper.runApply({
      root: fixture.root,
      transactionId: fixture.transaction.transactionId,
      launch: false
    })
    expect(result.status).toBe('swapped')
    expect(fs.readFileSync(path.join(fixture.root, 'LEEME.txt'), 'utf8')).toContain('0.3.0')
    expect(fs.existsSync(path.join(fixture.root, 'new-feature.txt'))).toBe(true)
    expect(fs.existsSync(path.join(fixture.root, 'obsolete.txt'))).toBe(false)
    expect(fs.existsSync(path.join(fixture.root, 'user-created.txt'))).toBe(true)
    expect(
      fs.existsSync(
        path.join(transactionRollbackDir(fixture.root, fixture.transaction.transactionId), 'app', 'obsolete.txt')
      )
    ).toBe(true)
    expect(dataSnapshot(fixture.root)).toEqual(beforeData)
    expect(readTransaction(fixture.root)?.phase).toBe('awaiting-first-boot')

    writeHealthRecord(fixture.root, {
      schemaVersion: 1,
      transactionId: fixture.transaction.transactionId,
      version: '0.3.0',
      status: 'ok',
      checkedAt: new Date().toISOString()
    })
    const recovered = await helper.runRecover({
      root: fixture.root,
      launch: false,
      currentVersion: '0.3.0'
    })
    expect(recovered.status).toBe('committed')
    expect(readTransaction(fixture.root)?.phase).toBe('committed')
    expect(readHealthRecord(fixture.root, fixture.transaction.transactionId)?.status).toBe('ok')
    expect(fs.existsSync(transactionRollbackDir(fixture.root, fixture.transaction.transactionId))).toBe(false)
    expect(fs.existsSync(transactionStagingDir(fixture.root, fixture.transaction.transactionId))).toBe(false)
    expect(fs.readFileSync(path.join(fixture.root, 'LEEME.txt'), 'utf8')).toContain('0.3.0')
    expect(fs.existsSync(path.join(fixture.root, 'user-created.txt'))).toBe(true)
    expect(dataSnapshot(fixture.root)).toEqual(beforeData)
  })

  it('rolls back automatically when health is missing/failed, restoring old tree and removing new files', async () => {
    const fixture = setupTree()
    const beforeData = dataSnapshot(fixture.root)
    await helper.runApply({
      root: fixture.root,
      transactionId: fixture.transaction.transactionId,
      launch: false
    })
    const recovered = await helper.runRecover({
      root: fixture.root,
      launch: false,
      currentVersion: '0.3.0'
    })
    expect(recovered.status).toBe('rolled-back')
    expect(fs.readFileSync(path.join(fixture.root, 'LEEME.txt'), 'utf8')).toContain('0.2.4')
    expect(fs.existsSync(path.join(fixture.root, 'obsolete.txt'))).toBe(true)
    expect(fs.existsSync(path.join(fixture.root, 'new-feature.txt'))).toBe(false)
    expect(fs.existsSync(path.join(fixture.root, 'user-created.txt'))).toBe(true)
    expect(dataSnapshot(fixture.root)).toEqual(beforeData)
    expect(readTransaction(fixture.root)?.phase).toBe('rolled-back')
  })

  it('creates a verified automatic backup and restores data + recovery copy on rollback', async () => {
    const fixture = setupTree({ requiresDataBackup: true })
    const beforeData = dataSnapshot(fixture.root)
    await helper.runApply({
      root: fixture.root,
      transactionId: fixture.transaction.transactionId,
      launch: false
    })
    const afterBackup = readTransaction(fixture.root)
    expect(afterBackup?.backupPath).toMatch(/^chatsy-data\/backups\/pre-update\//)
    expect(afterBackup?.backupPath).not.toMatch(/[A-Za-z]:|^\/|\\/)
    const backupPath = afterBackup!.backupPath!
    const verifiedBackup = helper.verifyDataBackup(fixture.root, backupPath)
    expect(verifiedBackup.complete).toBe(true)
    expect(verifiedBackup.entries.length).toBeGreaterThan(0)
    const backupManifest = JSON.parse(
      fs.readFileSync(path.join(fixture.root, ...backupPath.split('/'), 'backup-manifest.json'), 'utf8')
    ) as { entries: Array<{ relative: string; sha256: string; size: number }> }
    expect(backupManifest.entries.some((entry) => entry.relative === 'profile/Data/cherrystudio.sqlite')).toBe(true)

    // Simulate the new version migrating data, then failing health.
    fs.writeFileSync(
      path.join(fixture.root, 'chatsy-data', 'profile', 'Data', 'cherrystudio.sqlite'),
      'db-new-migrated'
    )
    fs.writeFileSync(path.join(fixture.root, 'chatsy-data', 'profile', 'Data', 'migrated-only.txt'), 'new')
    writeHealthRecord(fixture.root, {
      schemaVersion: 1,
      transactionId: fixture.transaction.transactionId,
      version: '0.3.0',
      status: 'failed',
      checkedAt: new Date().toISOString(),
      detail: 'simulated migration crash'
    })
    const recovered = await helper.runRecover({ root: fixture.root, launch: false, currentVersion: '0.3.0' })
    expect(recovered.status).toBe('rolled-back')
    expect(dataSnapshot(fixture.root)).toEqual(beforeData)
    expect(fs.readFileSync(path.join(fixture.root, 'LEEME.txt'), 'utf8')).toContain('0.2.4')
    const recoveryRoot = path.join(fixture.root, 'chatsy-data', 'recovery')
    const recoveryDirs = fs.readdirSync(recoveryRoot)
    expect(recoveryDirs.length).toBe(1)
    const recoveredDataFile = path.join(recoveryRoot, recoveryDirs[0], 'profile', 'Data', 'cherrystudio.sqlite')
    expect(fs.readFileSync(recoveredDataFile, 'utf8')).toBe('db-new-migrated')
    // Backup remains available for the user after rollback.
    expect(fs.existsSync(path.join(fixture.root, ...backupPath.split('/'), 'backup-manifest.json'))).toBe(true)
  })

  it('aborts on collision with an unknown user file and leaves the tree untouched', async () => {
    const fixture = setupTree()
    const extracted = path.join(transactionStagingDir(fixture.root, fixture.transaction.transactionId), 'extracted')
    const newFiles = packageFiles('0.3.0')
    newFiles.set('user-created.txt', Buffer.from('overwrite attempt', 'utf8'))
    const tree = new Map(newFiles)
    tree.set('SHA256SUMS.txt', checksumFileContent(tree))
    fs.rmSync(extracted, { recursive: true, force: true })
    writePackageTree(extracted, tree, { withChecksums: false })
    const before = readTreeSnapshot(fixture.root, ['chatsy-data'])
    await expect(
      helper.runApply({ root: fixture.root, transactionId: fixture.transaction.transactionId, launch: false })
    ).rejects.toMatchObject({ code: 'TRANSACTION_CONFLICT' })
    expect(readTreeSnapshot(fixture.root, ['chatsy-data'])).toEqual(before)
    expect(fs.readFileSync(path.join(fixture.root, 'user-created.txt'), 'utf8')).toBe('do not touch me')
    expect(readTransaction(fixture.root)?.phase).toBe('failed')
  })

  it('rejects modified old app files before starting the swap', async () => {
    const fixture = setupTree()
    fs.writeFileSync(path.join(fixture.root, 'LEEME.txt'), 'tampered old file', 'utf8')
    await expect(
      helper.runApply({ root: fixture.root, transactionId: fixture.transaction.transactionId, launch: false })
    ).rejects.toMatchObject({ code: 'APP_TREE_MODIFIED' })
    expect(fs.readFileSync(path.join(fixture.root, 'LEEME.txt'), 'utf8')).toBe('tampered old file')
    expect(readTransaction(fixture.root)?.phase).toBe('failed')
  })

  it('keeps working after the portable root is moved to another Unicode/space path before apply', async () => {
    const fixture = setupTree()
    const movedParent = makeTempRoot('chatsy-moved-ñandú ')
    const movedRoot = path.join(movedParent, 'CHATSY STUDIO 0.2.4 - Ñandú 🚀')
    fs.renameSync(fixture.root, movedRoot)
    const result = await helper.runApply({
      root: movedRoot,
      transactionId: fixture.transaction.transactionId,
      launch: false
    })
    expect(result.status).toBe('swapped')
    expect(fs.readFileSync(path.join(movedRoot, 'LEEME.txt'), 'utf8')).toContain('0.3.0')
    const txText = fs.readFileSync(getUpdaterPaths(movedRoot).transactionFile, 'utf8')
    expect(txText).not.toContain(movedParent)
    expect(txText).not.toMatch(/[A-Za-z]:\\/)
  })

  it('rejects a concurrent apply while the lock is held and rejects no-op removals', async () => {
    const fixture = setupTree()
    const lock = helper.acquireLockSync(getUpdaterPaths(fixture.root).lockFile, { waitMs: 0 })
    try {
      await expectHelperError(
        helper.runApply({
          root: fixture.root,
          transactionId: fixture.transaction.transactionId,
          launch: false,
          lockWaitMs: 0
        }),
        'UPDATER_BUSY'
      )
    } finally {
      lock.release()
    }
    const result = await helper.runApply({
      root: fixture.root,
      transactionId: fixture.transaction.transactionId,
      launch: false
    })
    expect(result.status).toBe('swapped')
  })
})

describe('health check and automatic rollback via launched application', () => {
  function writeHealth(root: string, transactionId: string, version: string, status: 'ok' | 'failed'): void {
    const marker = path.join(root, 'chatsy-data', 'updates', 'health', `${transactionId}.json`)
    fs.mkdirSync(path.dirname(marker), { recursive: true })
    fs.writeFileSync(
      marker,
      JSON.stringify({
        schemaVersion: 1,
        transactionId,
        version,
        status,
        checkedAt: new Date().toISOString()
      })
    )
  }

  it('commits after the launched new version reports a healthy startup', async () => {
    const fixture = setupTree()
    const launches: Array<{ args: string[]; detached: boolean }> = []
    const result = await helper.runApply({
      root: fixture.root,
      transactionId: fixture.transaction.transactionId,
      launch: true,
      healthTimeoutMs: 2000,
      spawnApplication: (_root: string, args: string[], detached: boolean) => {
        launches.push({ args, detached })
        const txId = fixture.transaction.transactionId
        setTimeout(() => writeHealth(fixture.root, txId, '0.3.0', 'ok'), 20)
        return new EventEmitter()
      }
    })
    expect(result.status).toBe('committed')
    expect(launches).toHaveLength(1)
    expect(launches[0].args[0]).toBe(`--chatsy-update-health-check=${fixture.transaction.transactionId}`)
    expect(readTransaction(fixture.root)?.phase).toBe('committed')
    expect(fs.readFileSync(path.join(fixture.root, 'LEEME.txt'), 'utf8')).toContain('0.3.0')
    expect(fs.existsSync(transactionRollbackDir(fixture.root, fixture.transaction.transactionId))).toBe(false)
  })

  it('rolls back and relaunches the previous version when the new version exits before health', async () => {
    const fixture = setupTree({ requiresDataBackup: true })
    const beforeData = dataSnapshot(fixture.root)
    const launches: string[][] = []
    const result = await helper.runApply({
      root: fixture.root,
      transactionId: fixture.transaction.transactionId,
      launch: true,
      healthTimeoutMs: 2000,
      spawnApplication: (_root: string, args: string[]) => {
        launches.push(args)
        const child = new EventEmitter()
        if (args.length > 0) setImmediate(() => child.emit('exit', 1, null))
        return child
      }
    })
    expect(result.status).toBe('rolled-back')
    expect(launches[0][0]).toContain('--chatsy-update-health-check=')
    expect(launches.length).toBe(2)
    expect(launches[1]).toEqual([])
    expect(readTransaction(fixture.root)?.phase).toBe('rolled-back')
    expect(fs.readFileSync(path.join(fixture.root, 'LEEME.txt'), 'utf8')).toContain('0.2.4')
    expect(fs.existsSync(path.join(fixture.root, 'new-feature.txt'))).toBe(false)
    expect(dataSnapshot(fixture.root)).toEqual(beforeData)
  })

  it('rolls back when the new version writes a failed health marker', async () => {
    const fixture = setupTree()
    const result = await helper.runApply({
      root: fixture.root,
      transactionId: fixture.transaction.transactionId,
      launch: true,
      healthTimeoutMs: 2000,
      spawnApplication: () => {
        setTimeout(() => writeHealth(fixture.root, fixture.transaction.transactionId, '0.3.0', 'failed'), 20)
        return new EventEmitter()
      }
    })
    expect(result.status).toBe('rolled-back')
    expect(readTransaction(fixture.root)?.phase).toBe('rolled-back')
    expect(fs.readFileSync(path.join(fixture.root, 'LEEME.txt'), 'utf8')).toContain('0.2.4')
  })

  it('leaves awaiting-first-boot on health timeout (no killing) and lets recovery commit later', async () => {
    const fixture = setupTree()
    const result = await helper.runApply({
      root: fixture.root,
      transactionId: fixture.transaction.transactionId,
      launch: true,
      healthTimeoutMs: 80,
      spawnApplication: () => new EventEmitter()
    })
    expect(result.status).toBe('timeout')
    const timedOut = readTransaction(fixture.root)
    expect(timedOut?.phase).toBe('awaiting-first-boot')
    expect(timedOut?.error?.code).toBe('HEALTH_TIMEOUT')
    expect(fs.readFileSync(path.join(fixture.root, 'LEEME.txt'), 'utf8')).toContain('0.3.0')
    writeHealth(fixture.root, fixture.transaction.transactionId, '0.3.0', 'ok')
    const recovered = await helper.runRecover({
      root: fixture.root,
      launch: false,
      currentVersion: '0.3.0'
    })
    expect(recovered.status).toBe('committed')
    expect(readTransaction(fixture.root)?.phase).toBe('committed')
  })
})

describe('interruption and recovery matrix (failpoints)', () => {
  it.each(['backup-before-copy', 'backup-mid', 'backup-before-manifest', 'backup-complete'])(
    'recovers a crash during backup (%s) without touching the app or data',
    async (failpoint) => {
      const fixture = setupTree({ requiresDataBackup: true })
      const beforeTree = readTreeSnapshot(fixture.root, ['chatsy-data'])
      const beforeData = dataSnapshot(fixture.root)
      const error = await expectHelperError(
        helper.runApply({
          root: fixture.root,
          transactionId: fixture.transaction.transactionId,
          launch: false,
          failpoint
        }),
        'FAILPOINT'
      )
      expect((error as Error & { simulatedInterruption?: boolean }).simulatedInterruption).toBe(true)
      expect(['awaiting-restart', 'backup-pending', 'backup-complete']).toContain(readTransaction(fixture.root)?.phase)
      const recovered = await helper.runRecover({
        root: fixture.root,
        launch: false,
        currentVersion: '0.2.4'
      })
      expect(recovered.status).toBe('failed')
      expect(readTransaction(fixture.root)?.phase).toBe('failed')
      expect(readTreeSnapshot(fixture.root, ['chatsy-data'])).toEqual(beforeTree)
      expect(dataSnapshot(fixture.root)).toEqual(beforeData)
    }
  )

  it.each(['swap-before-old-move', 'swap-old-mid', 'swap-new-mid', 'swap-complete'])(
    'recovers a crash during swap (%s) to the previous application tree',
    async (failpoint) => {
      const fixture = setupTree({ requiresDataBackup: true })
      const beforeTree = readTreeSnapshot(fixture.root, ['chatsy-data'])
      const beforeData = dataSnapshot(fixture.root)
      await expectHelperError(
        helper.runApply({
          root: fixture.root,
          transactionId: fixture.transaction.transactionId,
          launch: false,
          failpoint
        }),
        'FAILPOINT'
      )
      expect(['awaiting-restart', 'backup-pending', 'backup-complete', 'swapping']).toContain(
        readTransaction(fixture.root)?.phase
      )
      const recovered = await helper.runRecover({
        root: fixture.root,
        launch: false,
        currentVersion: '0.2.4'
      })
      expect(recovered.status).toBe('rolled-back')
      expect(readTransaction(fixture.root)?.phase).toBe('rolled-back')
      expect(readTreeSnapshot(fixture.root, ['chatsy-data'])).toEqual(beforeTree)
      expect(dataSnapshot(fixture.root)).toEqual(beforeData)
    }
  )

  it('completes an interrupted rollback idempotently', async () => {
    const fixture = setupTree()
    const beforeTree = readTreeSnapshot(fixture.root, ['chatsy-data'])
    await helper.runApply({
      root: fixture.root,
      transactionId: fixture.transaction.transactionId,
      launch: false
    })
    const transaction = readTransaction(fixture.root)!
    await expect(
      (async () =>
        helper.rollbackApplication(fixture.root, transaction as unknown as Record<string, unknown>, {
          failpoint: 'rollback-app-mid'
        }))()
    ).rejects.toMatchObject({ code: 'FAILPOINT' })
    expect(readTransaction(fixture.root)?.phase).toBe('rolling-back')
    // First rollback already moved at least one file; resuming must finish.
    const recovered = await helper.runRecover({
      root: fixture.root,
      launch: false,
      currentVersion: '0.2.4'
    })
    expect(recovered.status).toBe('rolled-back')
    expect(readTransaction(fixture.root)?.phase).toBe('rolled-back')
    expect(readTreeSnapshot(fixture.root, ['chatsy-data'])).toEqual(beforeTree)
  })

  it('recovers when data restoration was interrupted mid-way and preserves recovery data', async () => {
    const fixture = setupTree({ requiresDataBackup: true })
    const beforeData = dataSnapshot(fixture.root)
    await helper.runApply({
      root: fixture.root,
      transactionId: fixture.transaction.transactionId,
      launch: false
    })
    const transaction = readTransaction(fixture.root)!
    fs.writeFileSync(
      path.join(fixture.root, 'chatsy-data', 'profile', 'Data', 'cherrystudio.sqlite'),
      'db-new-migrated'
    )
    await expect(
      (async () =>
        helper.rollbackApplication(fixture.root, transaction as unknown as Record<string, unknown>, {
          failpoint: 'rollback-data-mid'
        }))()
    ).rejects.toMatchObject({ code: 'FAILPOINT' })
    expect(readTransaction(fixture.root)?.phase).toBe('rolling-back')
    const recovered = await helper.runRecover({
      root: fixture.root,
      launch: false,
      currentVersion: '0.3.0'
    })
    expect(['rolled-back', 'recovery-required']).toContain(recovered.status)
    if (recovered.status === 'rolled-back') {
      expect(dataSnapshot(fixture.root)).toEqual(beforeData)
      expect(fs.readFileSync(path.join(fixture.root, 'LEEME.txt'), 'utf8')).toContain('0.2.4')
    }
  })
})
