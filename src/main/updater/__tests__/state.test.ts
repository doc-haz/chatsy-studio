import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { createTransactionRecord, writeTransaction } from '../journal'
import { getUpdaterPaths } from '../paths'
import {
  assertCandidateAgainstState,
  confirmHealthyInstallation,
  quarantineCorruptState,
  readUpdaterState,
  recordCommittedTransaction,
  recordRolledBackTransaction,
  requireUpdaterState,
  writeUpdaterState
} from '../state'

const tempDirs: string[] = []

function makeRoot(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-state-'))
  tempDirs.push(directory)
  fs.mkdirSync(path.join(directory, 'chatsy-data'), { recursive: true })
  return directory
}

afterEach(() => {
  for (const directory of tempDirs.splice(0)) fs.rmSync(directory, { recursive: true, force: true })
})

function seed(
  root: string,
  currentVersion: string,
  maxHealthyVersion: string,
  channel: 'stable' | 'beta' | 'dev' = 'stable'
) {
  return writeUpdaterState(root, {
    schemaVersion: 1,
    currentVersion,
    maxHealthyVersion,
    channel,
    lastTransactionId: null,
    lastTransactionPhase: null,
    lastHealthyAt: '2026-12-20T12:00:00.000Z',
    updatedAt: '2026-12-20T12:00:00.000Z',
    lastHealthyRelease: null
  })
}

function tx(fromVersion: string, toVersion: string, channel: 'stable' | 'beta' | 'dev' = 'stable') {
  return createTransactionRecord({
    fromVersion,
    toVersion,
    channel,
    artifactName: `CHATSY-STUDIO-${toVersion}-win-x64-portable.zip`,
    artifactSize: 100,
    artifactSha256: 'a'.repeat(64),
    artifactSha512: 'b'.repeat(128),
    manifestSha256: 'c'.repeat(64),
    descriptorSha256: 'd'.repeat(64),
    descriptorKeyId: 'test-key',
    manifestKeyId: 'test-key',
    requiresDataBackup: true,
    pendingDataMigrations: true,
    phase: 'awaiting-first-boot'
  })
}

describe('durable anti-replay state', () => {
  it('seeds a clean portable tree only after healthy startup and refuses to hide prior history', () => {
    const fresh = makeRoot()
    expect(readUpdaterState(fresh)).toEqual({ status: 'missing' })
    expect(() => requireUpdaterState(fresh)).toThrowError(/missing/i)
    const seeded = confirmHealthyInstallation(fresh, '0.3.1')
    expect(seeded.action).toBe('seeded')
    expect(seeded.state).toMatchObject({
      currentVersion: '0.3.1',
      maxHealthyVersion: '0.3.1',
      channel: 'stable',
      lastTransactionId: null,
      lastHealthyRelease: null
    })
    expect(requireUpdaterState(fresh).maxHealthyVersion).toBe('0.3.1')

    const historical = makeRoot()
    fs.mkdirSync(path.join(historical, 'chatsy-data', 'backups', 'pre-update', 'old-backup'), { recursive: true })
    const blocked = confirmHealthyInstallation(historical, '0.3.1')
    expect(blocked).toMatchObject({ action: 'blocked-missing-with-history', state: null })
    expect(readUpdaterState(historical)).toEqual({ status: 'missing' })

    const corrupt = makeRoot()
    fs.mkdirSync(getUpdaterPaths(corrupt).updatesDir, { recursive: true })
    fs.writeFileSync(getUpdaterPaths(corrupt).stateFile, '{broken', 'utf8')
    const blockedCorrupt = confirmHealthyInstallation(corrupt, '0.3.1')
    expect(blockedCorrupt).toMatchObject({ action: 'blocked-corrupt', state: null })
    expect(() => requireUpdaterState(corrupt)).toThrowError(/invalid/i)
  })

  it('raises the healthy watermark only after commit and preserves it across rollback', () => {
    const root = makeRoot()
    seed(root, '0.3.0', '0.3.0')
    const committed = tx('0.3.0', '0.3.1')
    writeTransaction(root, committed)
    const state = recordCommittedTransaction(root, committed)
    expect(state).toMatchObject({
      currentVersion: '0.3.1',
      maxHealthyVersion: '0.3.1',
      lastTransactionId: committed.transactionId,
      lastTransactionPhase: 'committed',
      lastHealthyRelease: {
        version: '0.3.1',
        manifestSha256: committed.manifestSha256,
        artifactSha256: committed.artifactSha256
      }
    })

    const failed = tx('0.3.1', '0.3.2')
    const rolledBack = recordRolledBackTransaction(root, failed)
    expect(rolledBack).toMatchObject({
      currentVersion: '0.3.1',
      maxHealthyVersion: '0.3.1',
      lastTransactionId: failed.transactionId,
      lastTransactionPhase: 'rolled-back'
    })
    // Retrying the failed candidate is allowed because it never became healthy.
    expect(() =>
      assertCandidateAgainstState({
        root,
        currentVersion: '0.3.1',
        candidateVersion: '0.3.2',
        channel: 'stable'
      })
    ).not.toThrow()

    const retried = tx('0.3.1', '0.3.2')
    writeTransaction(root, retried)
    const retriedCommit = recordCommittedTransaction(root, retried)
    expect(retriedCommit.maxHealthyVersion).toBe('0.3.2')
  })

  it('quarantines corrupt state before rewriting only after health or rollback', () => {
    const root = makeRoot()
    seed(root, '0.3.0', '0.3.0')
    fs.writeFileSync(getUpdaterPaths(root).stateFile, JSON.stringify({ schemaVersion: 99 }), 'utf8')
    expect(readUpdaterState(root).status).toBe('corrupt')
    const backup = tx('0.3.0', '0.3.1')
    recordCommittedTransaction(root, backup)
    const quarantined = fs
      .readdirSync(getUpdaterPaths(root).updatesDir)
      .filter((name) => name.startsWith('state.corrupt-'))
    expect(quarantined.length).toBeGreaterThanOrEqual(1)
    expect(readUpdaterState(root)).toMatchObject({
      status: 'ok',
      state: { currentVersion: '0.3.1', maxHealthyVersion: '0.3.1' }
    })
  })

  it('enforces minimumUpdaterVersion, downgrade/replay and explicit channel transitions', () => {
    const root = makeRoot()
    seed(root, '0.3.0', '0.3.0', 'stable')
    expect(() =>
      assertCandidateAgainstState({
        root,
        currentVersion: '0.3.0',
        candidateVersion: '0.3.1',
        channel: 'stable',
        minimumUpdaterVersion: '99.0.0'
      })
    ).toThrowError(/minimumUpdaterVersion|older/i)

    expect(() =>
      assertCandidateAgainstState({
        root,
        currentVersion: '0.3.0',
        candidateVersion: '0.3.1',
        channel: 'stable',
        minimumUpdaterVersion: '0.3.0'
      })
    ).not.toThrow()
    expect(() =>
      assertCandidateAgainstState({
        root,
        currentVersion: '0.3.0',
        candidateVersion: '0.3.1-beta.1',
        channel: 'beta'
      })
    ).not.toThrow()
    expect(() =>
      assertCandidateAgainstState({
        root,
        currentVersion: '0.3.0',
        candidateVersion: '0.3.1-dev.1',
        channel: 'dev'
      })
    ).not.toThrow()

    // A confirmed newer dev build blocks replay/downgrade to older beta/stable.
    seed(root, '0.4.0-dev.2', '0.4.0-dev.2', 'dev')
    expect(() =>
      assertCandidateAgainstState({
        root,
        currentVersion: '0.4.0-dev.2',
        candidateVersion: '0.4.0-beta.1',
        channel: 'beta'
      })
    ).not.toThrow()
    seed(root, '0.4.0-beta.1', '0.4.0-beta.1', 'beta')
    expect(() =>
      assertCandidateAgainstState({
        root,
        currentVersion: '0.4.0-beta.1',
        candidateVersion: '0.3.9',
        channel: 'stable'
      })
    ).toThrowError(/newer|replay|not newer/i)
    expect(() =>
      assertCandidateAgainstState({
        root,
        currentVersion: '0.4.0-beta.1',
        candidateVersion: '0.4.0-dev.9',
        channel: 'dev'
      })
    ).toThrowError(/not newer/i)
    // Stable release closing the same core is newer than beta and allowed.
    expect(() =>
      assertCandidateAgainstState({
        root,
        currentVersion: '0.4.0-beta.1',
        candidateVersion: '0.4.0',
        channel: 'stable'
      })
    ).not.toThrow()

    // Replay at the healthy watermark from an older installed app is rejected.
    seed(root, '0.3.0', '0.3.1', 'stable')
    expect(() =>
      assertCandidateAgainstState({
        root,
        currentVersion: '0.3.0',
        candidateVersion: '0.3.1',
        channel: 'stable'
      })
    ).toThrowError(/maxHealthyVersion|not newer/i)
    const stateFile = getUpdaterPaths(root).stateFile
    fs.writeFileSync(stateFile, JSON.stringify({ schemaVersion: 1, currentVersion: '0.3.0' }), 'utf8')
    expect(quarantineCorruptState(root, 'state-test')).toMatch(/state-test\.corrupt-/)
  })
})
