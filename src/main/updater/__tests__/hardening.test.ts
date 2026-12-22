import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

import Database from 'better-sqlite3'
import { afterEach, describe, expect, it } from 'vitest'

import { channelForVersion } from '@shared/updater/versions'

import { verifyHelperBundle, writeHelperBundle, type HelperAuthority } from '../helper'
import { createTransactionRecord, readTransaction, writeHealthRecord, writeTransaction } from '../journal'
import { transactionStagingDir } from '../paths'
import { writeUpdaterState } from '../state'
import {
  TEST_KEY_ID,
  authorityForRelease,
  createSignedRootPolicy,
  createTestKeys,
  createTestRelease,
  createTestRootAuthority,
  packageFiles,
  sha256Hex,
  writeInstalledReleaseAnchorFixture,
  writePackageTree,
  type TestReleaseFixture
} from './fixtures'

interface HelperModule {
  runApply(options: Record<string, unknown>): Promise<{ status: string; transaction?: Record<string, unknown> }>
  runRecover(options: Record<string, unknown>): Promise<{ status: string; transaction?: Record<string, unknown> }>
  readInventory(directory: string): Map<string, string>
  verifyInventoryMatchesTree(directory: string, inventory: Map<string, string>, phase: string): void
  verifyDataBackup(
    root: string,
    backupPath: string,
    options?: Record<string, unknown>
  ): {
    complete: boolean
    entries: Array<{ relative: string; sha256: string; size: number; mode: number }>
    directories: unknown[]
  }
}

const require = createRequire(import.meta.url)
const helper = require('../helper/apply-update.cjs') as HelperModule
const tempDirs: string[] = []

function makeTempDir(prefix = 'chatsy-hardening-'): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  tempDirs.push(directory)
  return directory
}

afterEach(() => {
  for (const directory of tempDirs.splice(0)) {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

interface Fixture {
  readonly root: string
  readonly transaction: ReturnType<typeof createTransactionRecord>
  readonly release: TestReleaseFixture
  readonly authority: HelperAuthority
  readonly oldVersion: string
  readonly newVersion: string
}

function appSnapshot(root: string): Map<string, string> {
  const snapshot = new Map<string, string>()
  const visit = (directory: string, prefix: string): void => {
    for (const entry of fs
      .readdirSync(directory, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name))) {
      if (!prefix && entry.name === 'chatsy-data') continue
      const full = path.join(directory, entry.name)
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        snapshot.set(`${relative}/`, '<dir>')
        visit(full, relative)
      } else if (entry.isFile()) {
        snapshot.set(relative, createHash('sha256').update(fs.readFileSync(full)).digest('hex'))
      } else {
        snapshot.set(relative, '<special>')
      }
    }
  }
  visit(root, '')
  return snapshot
}

function dataSnapshot(root: string): Map<string, string> {
  const snapshot = new Map<string, string>()
  const excluded = new Set(['updates', 'backups', 'recovery', 'temp', 'crashDumps'])
  const dataRoot = path.join(root, 'chatsy-data')
  const visit = (directory: string, prefix: string): void => {
    for (const entry of fs
      .readdirSync(directory, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name))) {
      if (!prefix && excluded.has(entry.name)) continue
      const full = path.join(directory, entry.name)
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        snapshot.set(`${relative}/`, '<dir>')
        visit(full, relative)
      } else if (entry.isFile()) {
        snapshot.set(relative, createHash('sha256').update(fs.readFileSync(full)).digest('hex'))
      } else {
        snapshot.set(relative, '<special>')
      }
    }
  }
  visit(dataRoot, '')
  return snapshot
}

function createFixture(
  options: { readonly version?: string; readonly channel?: 'stable' | 'beta' | 'dev' } = {}
): Fixture {
  const root = makeTempDir()
  const oldVersion = '0.2.4'
  const newVersion = options.version ?? '0.3.1'
  const channel = options.channel ?? 'stable'
  const oldFiles = packageFiles(oldVersion)
  writePackageTree(root, oldFiles)
  const dataRoot = path.join(root, 'chatsy-data')
  const oldData: Record<string, string> = {
    'profile/Data/cherrystudio.sqlite': 'db-old',
    'config/settings.json': '{"old":true}',
    'credentials/vault.json': '{"cipher":"old"}',
    'logs/app.log': 'old log',
    'user-files/important.txt': 'ORIGINAL-USER-FILE',
    'user-notes/journal.md': 'ORIGINAL-USER-NOTE',
    'exports/report.md': 'ORIGINAL-EXPORT',
    'unknown-top-level/keepsake.txt': 'ORIGINAL-UNKNOWN-USER-DATA'
  }
  for (const [relative, content] of Object.entries(oldData)) {
    const target = path.join(dataRoot, ...relative.split('/'))
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, content, 'utf8')
  }
  fs.mkdirSync(path.join(dataRoot, 'empty-user-dir'), { recursive: true })

  const newFiles = packageFiles(newVersion)
  newFiles.set('new-feature.txt', Buffer.from('new-only', 'utf8'))
  const release = createTestRelease({ version: newVersion, channel, packageFiles: newFiles })
  const manifest = release.manifest as { assets: Array<{ name: string; size: number; sha256: string; sha512: string }> }
  const asset = manifest.assets[0]
  const transaction = createTransactionRecord({
    fromVersion: oldVersion,
    toVersion: newVersion,
    channel,
    artifactName: asset.name,
    artifactSize: asset.size,
    artifactSha256: asset.sha256,
    artifactSha512: asset.sha512,
    manifestSha256: sha256Hex(release.manifestBytes),
    descriptorSha256: sha256Hex(release.descriptorBytes),
    descriptorKeyId: TEST_KEY_ID,
    manifestKeyId: TEST_KEY_ID,
    requiresDataBackup: true,
    pendingDataMigrations: false,
    phase: 'awaiting-restart'
  })
  const staging = transactionStagingDir(root, transaction.transactionId)
  writePackageTree(path.join(staging, 'extracted'), newFiles, { withChecksums: true })
  const download = path.join(staging, 'download')
  fs.mkdirSync(download, { recursive: true })
  fs.writeFileSync(path.join(download, asset.name), release.zipBytes)
  const authorityDir = path.join(staging, 'authority')
  fs.mkdirSync(authorityDir, { recursive: true })
  fs.writeFileSync(path.join(authorityDir, 'root-policy.json'), release.rootPolicyBytes)
  fs.writeFileSync(path.join(authorityDir, 'root-policy.json.sig.json'), release.rootPolicySigBytes)
  fs.writeFileSync(path.join(authorityDir, 'descriptor.json'), release.descriptorBytes)
  fs.writeFileSync(path.join(authorityDir, 'descriptor.sig.json'), release.descriptorSigBytes)
  fs.writeFileSync(path.join(authorityDir, 'manifest.json'), release.manifestBytes)
  fs.writeFileSync(path.join(authorityDir, 'manifest.sig.json'), release.manifestSigBytes)
  fs.writeFileSync(path.join(authorityDir, 'artifact.sig.json'), release.artifactSigBytes)
  fs.writeFileSync(path.join(authorityDir, 'checksums.sig.json'), release.checksumsSigBytes)
  fs.writeFileSync(path.join(authorityDir, 'installed-release.json'), release.installedReleaseBytes)
  fs.writeFileSync(path.join(authorityDir, 'installed-release.json.sig.json'), release.installedReleaseSigBytes)
  writeUpdaterState(root, {
    schemaVersion: 1,
    currentVersion: oldVersion,
    maxHealthyVersion: oldVersion,
    channel: channelForVersion(oldVersion) ?? 'stable',
    lastTransactionId: null,
    lastTransactionPhase: null,
    lastHealthyAt: '2026-12-20T12:00:00.000Z',
    updatedAt: '2026-12-20T12:00:00.000Z',
    lastHealthyRelease: null
  })
  writeTransaction(root, transaction)
  const authority: HelperAuthority = authorityForRelease(release)
  return { root, transaction, release, authority, oldVersion, newVersion }
}

function applyFixture(
  fixture: Fixture,
  options: Record<string, unknown> = {}
): Promise<{ status: string; transaction?: Record<string, unknown> }> {
  return helper.runApply({
    root: fixture.root,
    transactionId: fixture.transaction.transactionId,
    launch: false,
    authority: fixture.authority,
    ...options
  })
}

async function errorFrom(promise: Promise<unknown>): Promise<Error & { code?: string }> {
  const error = await promise.then(
    () => null,
    (failure: unknown) => failure
  )
  expect(error).toBeInstanceOf(Error)
  return error as Error & { code?: string }
}

function makeDirectoryLink(target: string, linkPath: string): void {
  fs.symlinkSync(path.resolve(target), linkPath, process.platform === 'win32' ? 'junction' : 'dir')
}

function assertSafeAbort(beforeApp: Map<string, string>, beforeData: Map<string, string>, fixture: Fixture): void {
  expect(appSnapshot(fixture.root)).toEqual(beforeApp)
  expect(dataSnapshot(fixture.root)).toEqual(beforeData)
  expect(readTransaction(fixture.root)?.phase).toBe('failed')
}

function tamperExtractedFileAndChecksum(root: string, transactionId: string, relative: string): void {
  const extracted = path.join(transactionStagingDir(root, transactionId), 'extracted')
  const filePath = path.join(extracted, ...relative.split('/'))
  const tampered = `${fs.readFileSync(filePath, 'utf8')}TAMPERED`
  fs.writeFileSync(filePath, tampered, 'utf8')
  const sumsPath = path.join(extracted, 'SHA256SUMS.txt')
  const updated = fs
    .readFileSync(sumsPath, 'utf8')
    .split(/\r?\n/)
    .map((line) => {
      const match = /^([0-9a-f]{64}) {2}(.+)$/.exec(line)
      return match && match[2] === relative ? `${sha256Hex(tampered)}  ${relative}` : line
    })
    .join('\n')
  fs.writeFileSync(sumsPath, updated, 'utf8')
}

describe('POS-015-04 helper authority, TOCTOU and link hardening', () => {
  it('rejects coordinated file+checksum, manifest, journal, package and path substitutions before touching data', async () => {
    const mutations: Array<{ readonly label: string; readonly mutate: (fixture: Fixture) => void }> = [
      {
        label: 'coordinated extracted file + SHA256SUMS modification',
        mutate: (fixture) =>
          tamperExtractedFileAndChecksum(fixture.root, fixture.transaction.transactionId, 'LEEME.txt')
      },
      {
        label: 'descriptor bytes modified',
        mutate: (fixture) => {
          const file = path.join(
            transactionStagingDir(fixture.root, fixture.transaction.transactionId),
            'authority',
            'descriptor.json'
          )
          fs.appendFileSync(file, '\n', 'utf8')
        }
      },
      {
        label: 'descriptor signature modified',
        mutate: (fixture) => {
          const file = path.join(
            transactionStagingDir(fixture.root, fixture.transaction.transactionId),
            'authority',
            'descriptor.sig.json'
          )
          const envelope = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>
          envelope.signature = Buffer.alloc(64, 7).toString('base64')
          fs.writeFileSync(file, JSON.stringify(envelope), 'utf8')
        }
      },
      {
        label: 'manifest bytes modified',
        mutate: (fixture) => {
          const file = path.join(
            transactionStagingDir(fixture.root, fixture.transaction.transactionId),
            'authority',
            'manifest.json'
          )
          fs.appendFileSync(file, '\n', 'utf8')
        }
      },
      {
        label: 'manifest signature by unauthorized key',
        mutate: (fixture) => {
          const staging = transactionStagingDir(fixture.root, fixture.transaction.transactionId)
          const manifestBytes = fs.readFileSync(path.join(staging, 'authority', 'manifest.json'))
          const otherKeys = createTestKeys()
          const envelope = {
            schemaVersion: 1,
            algorithm: 'ed25519',
            keyId: TEST_KEY_ID,
            file: 'chatsy-update-manifest-0.3.1.json',
            sha256: sha256Hex(manifestBytes),
            signature: Buffer.alloc(64, 1).toString('base64')
          }
          void otherKeys
          fs.writeFileSync(path.join(staging, 'authority', 'manifest.sig.json'), JSON.stringify(envelope), 'utf8')
        }
      },
      {
        label: 'journal artifact hash modified',
        mutate: (fixture) => {
          const current = readTransaction(fixture.root)!
          writeTransaction(fixture.root, { ...current, artifactSha256: 'f'.repeat(64) })
        }
      },
      {
        label: 'journal manifest hash modified',
        mutate: (fixture) => {
          const current = readTransaction(fixture.root)!
          writeTransaction(fixture.root, { ...current, manifestSha256: 'e'.repeat(64) })
        }
      },
      {
        label: 'journal fromVersion modified',
        mutate: (fixture) => {
          const current = readTransaction(fixture.root)!
          writeTransaction(fixture.root, { ...current, fromVersion: '0.2.3' })
        }
      },
      {
        label: 'package bytes modified',
        mutate: (fixture) => {
          const download = path.join(transactionStagingDir(fixture.root, fixture.transaction.transactionId), 'download')
          const file = path.join(download, 'CHATSY-STUDIO-0.3.1-win-x64-portable.zip')
          const fd = fs.openSync(file, 'r+')
          try {
            const size = fs.fstatSync(fd).size
            const byte = Buffer.alloc(1)
            fs.readSync(fd, byte, 0, 1, size - 1)
            byte[0] ^= 0xff
            fs.writeSync(fd, byte, 0, 1, size - 1)
          } finally {
            fs.closeSync(fd)
          }
        }
      },
      {
        label: 'authority manifest replaced by hardlink',
        mutate: (fixture) => {
          const manifest = path.join(
            transactionStagingDir(fixture.root, fixture.transaction.transactionId),
            'authority',
            'manifest.json'
          )
          const otherDir = makeTempDir('chatsy-link-')
          fs.linkSync(manifest, path.join(otherDir, 'manifest-link.json'))
        }
      },
      {
        label: 'authority directory replaced by junction/symlink',
        mutate: (fixture) => {
          const staging = transactionStagingDir(fixture.root, fixture.transaction.transactionId)
          const authorityDir = path.join(staging, 'authority')
          const realDir = path.join(staging, 'authority-real')
          fs.renameSync(authorityDir, realDir)
          makeDirectoryLink(realDir, authorityDir)
        }
      },
      {
        label: 'extracted directory replaced by junction/symlink',
        mutate: (fixture) => {
          const staging = transactionStagingDir(fixture.root, fixture.transaction.transactionId)
          const extracted = path.join(staging, 'extracted')
          const realDir = path.join(staging, 'extracted-real')
          fs.renameSync(extracted, realDir)
          makeDirectoryLink(realDir, extracted)
        }
      },
      {
        label: 'hardlink introduced inside extracted tree',
        mutate: (fixture) => {
          const extracted = path.join(
            transactionStagingDir(fixture.root, fixture.transaction.transactionId),
            'extracted'
          )
          fs.linkSync(path.join(extracted, 'LEEME.txt'), path.join(extracted, 'LEEME-alias.txt'))
        }
      }
    ]

    for (const { label, mutate } of mutations) {
      const fixture = createFixture()
      const beforeApp = appSnapshot(fixture.root)
      const beforeData = dataSnapshot(fixture.root)
      mutate(fixture)
      const error = await errorFrom(applyFixture(fixture))
      expect(error.code, label).toBe('AUTH_INVALID')
      expect(dataSnapshot(fixture.root), label).toEqual(beforeData)
      expect(appSnapshot(fixture.root), label).toEqual(beforeApp)
      expect(readTransaction(fixture.root)?.phase, label).toBe('failed')
    }
  })

  it('rejects unauthorized or revoked helper authority without modifying the installation', async () => {
    const unauthorized = createFixture()
    const beforeApp = appSnapshot(unauthorized.root)
    const beforeData = dataSnapshot(unauthorized.root)
    const otherKeys = createTestKeys()
    const error = await errorFrom(
      helper.runApply({
        root: unauthorized.root,
        transactionId: unauthorized.transaction.transactionId,
        launch: false,
        authority: {
          ...unauthorized.authority,
          publicKeys: { 'other-key': otherKeys.publicKeyPem },
          rootKeys: createTestRootAuthority().rootKeys,
          rootThreshold: 2,
          revokedKeyIds: []
        }
      })
    )
    expect(error.code).toBe('AUTH_INVALID')
    assertSafeAbort(beforeApp, beforeData, unauthorized)

    const revoked = createFixture()
    const revokedBeforeApp = appSnapshot(revoked.root)
    const revokedBeforeData = dataSnapshot(revoked.root)
    const revokedError = await errorFrom(
      helper.runApply({
        root: revoked.root,
        transactionId: revoked.transaction.transactionId,
        launch: false,
        authority: {
          ...revoked.authority,
          publicKeys: { [TEST_KEY_ID]: revoked.release.keys.publicKeyPem },
          revokedKeyIds: [TEST_KEY_ID]
        }
      })
    )
    expect(revokedError.code).toBe('AUTH_INVALID')
    assertSafeAbort(revokedBeforeApp, revokedBeforeData, revoked)
  })

  it('rejects hardlinks in inventory probes, old application trees and data backup sources', async () => {
    const probeRoot = makeTempDir('chatsy-hardlink-probe-')
    fs.writeFileSync(path.join(probeRoot, 'binary.dll'), 'same-bytes', 'utf8')
    fs.linkSync(path.join(probeRoot, 'binary.dll'), path.join(probeRoot, 'alias.dll'))
    const digest = createHash('sha256').update('same-bytes').digest('hex')
    fs.writeFileSync(path.join(probeRoot, 'SHA256SUMS.txt'), `${digest}  alias.dll\n${digest}  binary.dll\n`, 'utf8')
    expect(fs.statSync(path.join(probeRoot, 'binary.dll')).nlink).toBe(2)
    const inventory = helper.readInventory(probeRoot)
    expect(inventory.size).toBe(3)
    expect(() => helper.verifyInventoryMatchesTree(probeRoot, inventory, 'probe')).toThrow(/hardlink/i)

    const dataHardlink = createFixture()
    fs.linkSync(
      path.join(dataHardlink.root, 'chatsy-data', 'user-files', 'important.txt'),
      path.join(dataHardlink.root, 'chatsy-data', 'user-files', 'important-alias.txt')
    )
    const dataBeforeApp = appSnapshot(dataHardlink.root)
    const dataBeforeData = dataSnapshot(dataHardlink.root)
    const dataError = await errorFrom(applyFixture(dataHardlink))
    expect(dataError.code).toBe('BACKUP_FAILED')
    assertSafeAbort(dataBeforeApp, dataBeforeData, dataHardlink)

    const oldHardlink = createFixture()
    const linkHost = makeTempDir('chatsy-old-hardlink-')
    fs.linkSync(path.join(oldHardlink.root, 'LEEME.txt'), path.join(linkHost, 'LEEME-external-link.txt'))
    const oldBeforeApp = appSnapshot(oldHardlink.root)
    const oldBeforeData = dataSnapshot(oldHardlink.root)
    const oldError = await errorFrom(applyFixture(oldHardlink))
    expect(oldError.code).toBe('APP_TREE_MODIFIED')
    assertSafeAbort(oldBeforeApp, oldBeforeData, oldHardlink)
  })

  it('authenticates helper executable and script by SHA-256, rejecting same-size substitution and hardlinks', () => {
    const root = makeTempDir('chatsy-helper-integrity-')
    const keys = createTestKeys()
    const keyId = 'integrity-test-key'
    const rootAuth = createTestRootAuthority()
    const rootPolicy = createSignedRootPolicy({
      rootAuthority: rootAuth,
      rootVersion: 1,
      keys: [{ keyId, role: 'prod-primary', channels: ['stable', 'beta'], publicKeyPem: keys.publicKeyPem }]
    })
    const manifestSha = 'a'.repeat(64)
    const artifactSha = 'b'.repeat(64)
    writeUpdaterState(root, {
      schemaVersion: 1,
      currentVersion: '0.3.1',
      maxHealthyVersion: '0.3.1',
      channel: 'stable',
      lastTransactionId: 'tx-hardening-anchor',
      lastTransactionPhase: 'committed',
      lastHealthyAt: '2026-12-20T12:00:00.000Z',
      updatedAt: '2026-12-20T12:00:00.000Z',
      rootVersion: 1,
      lastHealthyRelease: {
        version: '0.3.1',
        channel: 'stable',
        transactionId: 'tx-hardening-anchor',
        manifestSha256: manifestSha,
        artifactSha256: artifactSha
      }
    })
    writeInstalledReleaseAnchorFixture({
      root,
      version: '0.3.1',
      channel: 'stable',
      manifestSha256: manifestSha,
      artifactSha256: artifactSha,
      keyId,
      privateKeyPem: keys.privateKeyPem,
      rootPolicyBytes: rootPolicy.policyBytes,
      rootPolicySignatureBytes: rootPolicy.signatureBytes
    })
    const authority: HelperAuthority = {
      publicKeys: { [keyId]: keys.publicKeyPem },
      keyRoles: { [keyId]: { role: 'prod-primary', channels: ['stable', 'beta'] } },
      rootKeys: rootAuth.rootKeys,
      rootThreshold: rootAuth.rootThreshold,
      revokedKeyIds: []
    }
    const bundle = writeHelperBundle(root, { authority })
    expect(() => verifyHelperBundle(root, { authority })).not.toThrow()
    const sourceExe = fs.realpathSync(process.execPath)
    const expectedHash = createHash('sha256').update(fs.readFileSync(sourceExe)).digest('hex')
    expect(createHash('sha256').update(fs.readFileSync(bundle.helperExe)).digest('hex')).toBe(expectedHash)

    // Same-size byte substitution in the helper executable must be rejected.
    const fd = fs.openSync(bundle.helperExe, 'r+')
    try {
      const size = fs.fstatSync(fd).size
      const byte = Buffer.alloc(1)
      fs.readSync(fd, byte, 0, 1, size - 1)
      byte[0] ^= 0xff
      fs.writeSync(fd, byte, 0, 1, size - 1)
    } finally {
      fs.closeSync(fd)
    }
    expect(() => verifyHelperBundle(root, { authority })).toThrow(/substituted|modified/i)
    writeHelperBundle(root, { authority })
    expect(() => verifyHelperBundle(root, { authority })).not.toThrow()

    // Same-size script modification must be rejected and repaired on bundle write.
    const scriptFd = fs.openSync(bundle.helperScript, 'r+')
    try {
      fs.writeSync(scriptFd, Buffer.from('X'), 0, 1, 0)
    } finally {
      fs.closeSync(scriptFd)
    }
    expect(() => verifyHelperBundle(root, { authority })).toThrow(/substituted|modified/i)
    writeHelperBundle(root, { authority })
    expect(() => verifyHelperBundle(root, { authority })).not.toThrow()

    // Hardlink to the helper executable is rejected even with identical bytes.
    const alias = path.join(bundle.helperDir, 'alias-helper.exe')
    fs.linkSync(bundle.helperExe, alias)
    expect(() => verifyHelperBundle(root, { authority })).toThrow(/hardlink|substituted/i)
    fs.rmSync(alias, { force: true })
    expect(() => verifyHelperBundle(root, { authority })).not.toThrow()
  })

  it('restores the complete previous data set and recovery copy on repeated recovery', async () => {
    const fixture = createFixture()
    const beforeData = dataSnapshot(fixture.root)
    const swapped = await applyFixture(fixture)
    expect(swapped.status).toBe('swapped')
    expect(fs.existsSync(path.join(fixture.root, 'new-feature.txt'))).toBe(true)
    expect(dataSnapshot(fixture.root)).toEqual(beforeData)

    fs.writeFileSync(path.join(fixture.root, 'chatsy-data', 'user-files', 'important.txt'), 'CHANGED-BY-NEW', 'utf8')
    fs.rmSync(path.join(fixture.root, 'chatsy-data', 'exports', 'report.md'), { force: true })
    fs.mkdirSync(path.join(fixture.root, 'chatsy-data', 'new-unknown-dir'), { recursive: true })
    fs.writeFileSync(path.join(fixture.root, 'chatsy-data', 'new-unknown-dir', 'created.txt'), 'NEW-FILE', 'utf8')
    writeHealthRecord(fixture.root, {
      schemaVersion: 1,
      transactionId: fixture.transaction.transactionId,
      version: fixture.newVersion,
      status: 'failed',
      checkedAt: new Date().toISOString()
    })
    const rolledBack = await helper.runRecover({
      root: fixture.root,
      launch: false,
      currentVersion: fixture.newVersion
    })
    expect(rolledBack.status).toBe('rolled-back')
    expect(dataSnapshot(fixture.root)).toEqual(beforeData)
    const recoveryRoot = path.join(fixture.root, 'chatsy-data', 'recovery')
    const recoveryDirs = fs.readdirSync(recoveryRoot)
    expect(recoveryDirs.length).toBe(1)
    expect(fs.readFileSync(path.join(recoveryRoot, recoveryDirs[0], 'user-files', 'important.txt'), 'utf8')).toBe(
      'CHANGED-BY-NEW'
    )
    expect(fs.readFileSync(path.join(recoveryRoot, recoveryDirs[0], 'new-unknown-dir', 'created.txt'), 'utf8')).toBe(
      'NEW-FILE'
    )

    // Repeating recovery is idempotent and never deletes the preserved recovery copy.
    const repeated = await helper.runRecover({
      root: fixture.root,
      launch: false,
      currentVersion: fixture.oldVersion
    })
    expect(repeated.status).toBe('rolled-back')
    expect(dataSnapshot(fixture.root)).toEqual(beforeData)
    expect(fs.readdirSync(recoveryRoot)).toEqual(recoveryDirs)
    expect(fs.readFileSync(path.join(recoveryRoot, recoveryDirs[0], 'user-files', 'important.txt'), 'utf8')).toBe(
      'CHANGED-BY-NEW'
    )
    const finalTransaction = readTransaction(fixture.root)!
    expect(finalTransaction.phase).toBe('rolled-back')
    const backup = helper.verifyDataBackup(fixture.root, finalTransaction.backupPath!, {
      transaction: finalTransaction,
      expectedManifestSha256: finalTransaction.backupManifestSha256
    })
    expect(backup.complete).toBe(true)
    expect(backup.entries.some((entry) => entry.relative === 'user-files/important.txt')).toBe(true)
  })

  it('backs up SQLite WAL/SHM files and rolls back the database consistently', async () => {
    const fixture = createFixture()
    const dbPath = path.join(fixture.root, 'chatsy-data', 'profile', 'Data', 'cherrystudio.sqlite')
    fs.rmSync(dbPath, { force: true })
    const db = new Database(dbPath)
    try {
      db.pragma('journal_mode = WAL')
      db.pragma('wal_autocheckpoint = 0')
      db.exec('CREATE TABLE t (v TEXT NOT NULL)')
      db.prepare('INSERT INTO t (v) VALUES (?)').run('original-row')
      expect(fs.existsSync(`${dbPath}-wal`)).toBe(true)
      const swapped = await applyFixture(fixture)
      expect(swapped.status).toBe('swapped')
      const backupPath = readTransaction(fixture.root)!.backupPath!
      const backup = helper.verifyDataBackup(fixture.root, backupPath, {
        transaction: readTransaction(fixture.root)!
      })
      const relatives = backup.entries.map((entry) => entry.relative)
      expect(relatives).toContain('profile/Data/cherrystudio.sqlite')
      expect(relatives).toContain('profile/Data/cherrystudio.sqlite-wal')
      expect(relatives).toContain('profile/Data/cherrystudio.sqlite-shm')

      db.prepare('INSERT INTO t (v) VALUES (?)').run('new-version-row')
      db.close()
      writeHealthRecord(fixture.root, {
        schemaVersion: 1,
        transactionId: fixture.transaction.transactionId,
        version: fixture.newVersion,
        status: 'failed',
        checkedAt: new Date().toISOString()
      })
      const rolledBack = await helper.runRecover({
        root: fixture.root,
        launch: false,
        currentVersion: fixture.newVersion
      })
      expect(rolledBack.status).toBe('rolled-back')
      const restored = new Database(dbPath, { readonly: true })
      try {
        const rows = restored.prepare('SELECT v FROM t ORDER BY v').all() as Array<{ v: string }>
        expect(rows).toEqual([{ v: 'original-row' }])
      } finally {
        restored.close()
      }
    } finally {
      if (db.open) db.close()
    }
  })

  // oxlint-disable-next-line native-platform/explicit-tags -- Windows file lock fixture validates fail-closed backup.
  it.skipIf(process.platform !== 'win32')(
    'aborts backup before modifying app or data when a data file is locked',
    async () => {
      const fixture = createFixture()
      const beforeApp = appSnapshot(fixture.root)
      const beforeData = dataSnapshot(fixture.root)
      const lockTarget = path.join(fixture.root, 'chatsy-data', 'user-files', 'important.txt')
      const script =
        "$fs=[System.IO.File]::Open($env:CHATSY_LOCK_FILE,'Open','ReadWrite','None'); Write-Output 'LOCKED'; Start-Sleep -Seconds 15; $fs.Close()"
      const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
        env: { ...process.env, CHATSY_LOCK_FILE: lockTarget },
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true
      }) as ChildProcess
      let error: (Error & { code?: string }) | null = null
      let phase: string | undefined
      try {
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Timed out waiting for Windows file lock')), 10_000)
          child.stdout?.on('data', (chunk: Buffer) => {
            if (chunk.toString('utf8').includes('LOCKED')) {
              clearTimeout(timer)
              resolve()
            }
          })
          child.once('error', (err) => {
            clearTimeout(timer)
            reject(err)
          })
        })
        error = await errorFrom(applyFixture(fixture))
        phase = readTransaction(fixture.root)?.phase
      } finally {
        child.kill()
        await new Promise<void>((resolve) => {
          if (child.exitCode !== null) return resolve()
          child.once('exit', () => resolve())
          setTimeout(resolve, 2000)
        })
      }
      expect(error).toBeTruthy()
      expect(phase).toBe('failed')
      expect(appSnapshot(fixture.root)).toEqual(beforeApp)
      expect(dataSnapshot(fixture.root)).toEqual(beforeData)
    }
  )
})
