import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { UpdaterFeedConfig } from '../config'
import { PortableUpdaterEngine } from '../engine'
import { readTransaction } from '../journal'
import { UpdaterHttpClient } from '../network'
import { getUpdaterPaths, transactionStagingDir } from '../paths'
import { writeUpdaterState } from '../state'
import {
  TEST_BASE_URL,
  createTestRelease,
  packageFiles,
  sha256Hex,
  writePackageTree,
  type TestReleaseFixture
} from './fixtures'

const tempDirs: string[] = []
const cleanupCallbacks: Array<() => void> = []

function makeRoot(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-engine-'))
  tempDirs.push(directory)
  fs.mkdirSync(path.join(directory, 'chatsy-data', 'profile', 'Data'), { recursive: true })
  fs.writeFileSync(path.join(directory, 'chatsy-data', 'profile', 'Data', 'cherrystudio.sqlite'), 'db-old')
  writeUpdaterState(directory, {
    schemaVersion: 1,
    currentVersion: '0.2.4',
    maxHealthyVersion: '0.2.4',
    channel: 'stable',
    lastTransactionId: null,
    lastTransactionPhase: null,
    lastHealthyAt: '2026-12-20T12:00:00.000Z',
    updatedAt: '2026-12-20T12:00:00.000Z',
    lastHealthyRelease: null
  })
  writePackageTree(directory, packageFiles('0.2.4'))
  return directory
}

afterEach(() => {
  for (const cleanup of cleanupCallbacks.splice(0)) cleanup()
  for (const directory of tempDirs.splice(0)) {
    if (path.resolve(directory).toLowerCase().startsWith(os.tmpdir().toLowerCase())) {
      fs.rmSync(directory, { recursive: true, force: true })
    }
  }
})

function makeClient(fixture: TestReleaseFixture, override?: (url: string, init: RequestInit) => Response | null) {
  return new UpdaterHttpClient({
    fetchImpl: async (url, init) => {
      if (override) {
        const custom = override(url, init)
        if (custom) return custom
      }
      const body = fixture.responses.get(url)
      if (!body) return new Response('missing', { status: 404 })
      return new Response(new Uint8Array(body), { status: 200 })
    }
  })
}

function configFor(fixture: TestReleaseFixture): UpdaterFeedConfig {
  return {
    baseUrl: TEST_BASE_URL,
    publicKeys: { [fixture.keyId]: fixture.keys.publicKeyPem },
    keyRoles: fixture.keyRoles,
    rootKeys: fixture.rootAuthority.rootKeys,
    rootThreshold: fixture.rootAuthority.rootThreshold,
    revokedKeyIds: new Set<string>()
  }
}

function createEngine(
  root: string,
  fixture: TestReleaseFixture,
  options: Partial<ConstructorParameters<typeof PortableUpdaterEngine>[0]> = {}
) {
  return new PortableUpdaterEngine({
    root,
    currentVersion: '0.2.4',
    enabled: true,
    platform: 'win32',
    arch: 'x64',
    feedConfigProvider: () => configFor(fixture),
    http: makeClient(fixture),
    authenticodeVerifier: async () => 'valid',
    helperBytesEstimate: 1024,
    requireFullPortableLayout: true,
    prepareHelperBundle: vi.fn(),
    ...options
  })
}

describe('PortableUpdaterEngine end-to-end state machine', () => {
  it('checks, verifies, downloads, extracts, validates and prepares install (stable)', async () => {
    const root = makeRoot()
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const progress: number[] = []
    const states: string[] = []
    const prepareHelperBundle = vi.fn()
    const engine = createEngine(root, fixture, {
      prepareHelperBundle,
      onProgress: (item) => progress.push(item.receivedBytes),
      onStateChange: (state) => states.push(state.phase)
    })
    expect(engine.getState()).toMatchObject({
      enabled: true,
      phase: 'idle',
      channel: 'stable',
      autoCheck: false,
      release: null
    })

    const available = await engine.checkForUpdates()
    expect(available.phase).toBe('available')
    expect(available.release).toMatchObject({
      version: '0.3.0',
      channel: 'stable',
      assetName: 'CHATSY-STUDIO-0.3.0-win-x64-portable.zip',
      authenticode: 'valid'
    })
    expect(available.lastError).toBeNull()

    const staged = await engine.downloadUpdate('0.3.0')
    expect(staged.lastError).toBeNull()
    expect(staged.phase).toBe('staged')
    expect(staged.stagedVersion).toBe('0.3.0')
    expect(staged.downloadProgress).toMatchObject({ percent: 100 })
    expect(progress.at(-1)).toBe(fixture.zipBytes.length)
    const transaction = readTransaction(root)
    expect(transaction).toMatchObject({ phase: 'staged', toVersion: '0.3.0', requiresDataBackup: true })
    const stagingDir = transactionStagingDir(root, transaction!.transactionId)
    expect(fs.existsSync(path.join(stagingDir, 'download', 'CHATSY-STUDIO-0.3.0-win-x64-portable.zip'))).toBe(true)
    expect(fs.existsSync(path.join(stagingDir, 'extracted', 'resources', 'app.asar'))).toBe(true)
    expect(fs.readFileSync(path.join(root, 'chatsy-data', 'profile', 'Data', 'cherrystudio.sqlite'), 'utf8')).toBe(
      'db-old'
    )

    const install = await engine.installUpdate()
    expect(install.started).toBe(true)
    expect(prepareHelperBundle).toHaveBeenCalledWith(root, transaction!.transactionId, {
      publicKeys: { [fixture.keyId]: fixture.keys.publicKeyPem },
      keyRoles: fixture.keyRoles,
      rootKeys: fixture.rootAuthority.rootKeys,
      rootThreshold: fixture.rootAuthority.rootThreshold,
      revokedKeyIds: []
    })
    expect(readTransaction(root)?.phase).toBe('awaiting-restart')
    expect(install.state.phase).toBe('awaiting-restart')
    expect(states).toContain('checking')
    expect(states).toContain('downloading')
    const authorityDir = path.join(transactionStagingDir(root, transaction!.transactionId), 'authority')
    for (const name of [
      'root-policy.json',
      'root-policy.json.sig.json',
      'descriptor.json',
      'descriptor.sig.json',
      'manifest.json',
      'manifest.sig.json',
      'artifact.sig.json',
      'checksums.sig.json',
      'installed-release.json',
      'installed-release.json.sig.json'
    ]) {
      expect(fs.existsSync(path.join(authorityDir, name))).toBe(true)
    }
  })

  it('fails closed on missing or corrupt anti-replay state before any feed request', async () => {
    const root = makeRoot()
    const stateFile = path.join(root, 'chatsy-data', 'updates', 'state.json')
    fs.writeFileSync(stateFile, '{broken', 'utf8')
    const requests: string[] = []
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const engine = createEngine(root, fixture, {
      http: new UpdaterHttpClient({
        fetchImpl: async (url) => {
          requests.push(url)
          return new Response('must not be requested', { status: 500 })
        }
      })
    })
    const corrupt = await engine.checkForUpdates()
    expect(corrupt.lastError?.code).toBe('STATE_CORRUPT')
    expect(requests).toEqual([])

    fs.rmSync(stateFile, { force: true })
    const missing = await engine.checkForUpdates()
    expect(missing.lastError?.code).toBe('STATE_MISSING')
    expect(requests).toEqual([])
  })

  it('rejects replay at the confirmed healthy watermark before download', async () => {
    const root = makeRoot()
    const stateFile = path.join(root, 'chatsy-data', 'updates', 'state.json')
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    // Found an older app tree with state recording that 0.3.0 already committed healthy.
    fs.writeFileSync(
      stateFile,
      JSON.stringify({
        schemaVersion: 1,
        currentVersion: '0.3.0',
        maxHealthyVersion: '0.3.0',
        channel: 'stable',
        lastTransactionId: null,
        lastTransactionPhase: 'committed',
        lastHealthyAt: '2026-12-20T12:00:00.000Z',
        updatedAt: '2026-12-20T12:00:00.000Z',
        lastHealthyRelease: null
      }),
      'utf8'
    )
    const engine = createEngine(root, fixture)
    const state = await engine.checkForUpdates()
    expect(state.phase).toBe('idle')
    expect(state.lastError?.code).toBe('REPLAY_FORBIDDEN')
  })

  it('re-enforces state before install if the healthy watermark changes after staging', async () => {
    const root = makeRoot()
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const prepareHelperBundle = vi.fn()
    const engine = createEngine(root, fixture, { prepareHelperBundle })
    await engine.checkForUpdates()
    await engine.downloadUpdate('0.3.0')
    const stateFile = path.join(root, 'chatsy-data', 'updates', 'state.json')
    const state = JSON.parse(fs.readFileSync(stateFile, 'utf8')) as Record<string, unknown>
    fs.writeFileSync(
      stateFile,
      JSON.stringify({ ...state, currentVersion: '0.3.0', maxHealthyVersion: '0.3.0' }),
      'utf8'
    )
    const install = await engine.installUpdate()
    expect(install.started).toBe(false)
    expect(install.state.lastError?.code).toBe('REPLAY_FORBIDDEN')
    expect(prepareHelperBundle).not.toHaveBeenCalled()
    expect(readTransaction(root)?.phase).toBe('failed')
  })

  it('rejects a signed release whose descriptor requires a newer updater', async () => {
    const root = makeRoot()
    const fixture = createTestRelease({ version: '0.3.1', channel: 'stable', minimumUpdaterVersion: '99.0.0' })
    const engine = createEngine(root, fixture)
    const state = await engine.checkForUpdates()
    expect(state.lastError?.code).toBe('MINIMUM_UPDATER_VERSION_UNMET')
  })

  it('rejects tampered signed manifest before any download starts', async () => {
    const root = makeRoot()
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const tampered = Buffer.from(fixture.manifestBytes)
    tampered[0] ^= 0x01
    const requests: string[] = []
    const engine = createEngine(root, fixture, {
      http: new UpdaterHttpClient({
        fetchImpl: async (url) => {
          requests.push(url)
          if (url === fixture.manifestUrl) return new Response(new Uint8Array(tampered), { status: 200 })
          const body = fixture.responses.get(url)
          return body ? new Response(new Uint8Array(body), { status: 200 }) : new Response('missing', { status: 404 })
        }
      })
    })
    const state = await engine.checkForUpdates()
    expect(state.phase).toBe('idle')
    expect(state.lastError?.code).toBe('SIGNATURE_INVALID')
    expect(requests.some((url) => url.endsWith('.zip'))).toBe(false)
  })

  it('fails closed on corrupt downloaded artifact (hash mismatch) and cleans staging', async () => {
    const root = makeRoot()
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const corrupted = Buffer.from(fixture.zipBytes)
    corrupted[Math.floor(corrupted.length / 2)] ^= 0xff
    const engine = createEngine(root, fixture, {
      http: makeClient(fixture, (url) =>
        url === fixture.artifactUrl ? new Response(new Uint8Array(corrupted), { status: 200 }) : null
      )
    })
    expect((await engine.checkForUpdates()).phase).toBe('available')
    const failed = await engine.downloadUpdate('0.3.0')
    expect(failed.phase).toBe('available')
    expect(failed.lastError?.code).toBe('HASH_MISMATCH')
    const transaction = readTransaction(root)
    expect(transaction?.phase).toBe('failed')
    expect(fs.existsSync(transactionStagingDir(root, transaction!.transactionId))).toBe(false)
  })

  it('cancels an in-flight download cleanly and marks the transaction failed/cancelled', async () => {
    const root = makeRoot()
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const streamOverride = (url: string): Response | null => {
      if (url !== fixture.artifactUrl) return null
      const bytes = fixture.zipBytes
      const chunkSize = Math.max(1, Math.floor(bytes.length / 4))
      return new Response(
        new ReadableStream({
          start(controller) {
            for (let offset = 0; offset < bytes.length; offset += chunkSize) {
              controller.enqueue(new Uint8Array(bytes.subarray(offset, offset + chunkSize)))
            }
            controller.close()
          }
        }),
        { status: 200, headers: { 'content-length': String(bytes.length) } }
      )
    }
    const cancelRef: { engine?: PortableUpdaterEngine } = {}
    const engine = createEngine(root, fixture, {
      http: makeClient(fixture, streamOverride),
      onProgress: () => cancelRef.engine?.cancelDownload()
    })
    cancelRef.engine = engine
    await engine.checkForUpdates()
    const state = await engine.downloadUpdate('0.3.0')
    expect(state.lastError?.code).toBe('DOWNLOAD_CANCELLED')
    expect(readTransaction(root)?.phase).toBe('failed')
    expect(fs.existsSync(transactionStagingDir(root, readTransaction(root)!.transactionId))).toBe(false)
  })

  it('rejects stage tampering between download and install (TOCTOU)', async () => {
    const root = makeRoot()
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const engine = createEngine(root, fixture)
    await engine.checkForUpdates()
    await engine.downloadUpdate('0.3.0')
    const transaction = readTransaction(root)!
    fs.appendFileSync(
      path.join(transactionStagingDir(root, transaction.transactionId), 'extracted', 'LEEME.txt'),
      'tampered'
    )
    const result = await engine.installUpdate()
    expect(result.started).toBe(false)
    expect(result.state.lastError?.code).toBe('HASH_MISMATCH')
    expect(readTransaction(root)?.phase).toBe('failed')
  })

  it('rejects coordinated extracted file + local SHA256SUMS modification before install', async () => {
    const root = makeRoot()
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const engine = createEngine(root, fixture)
    await engine.checkForUpdates()
    await engine.downloadUpdate('0.3.0')
    const transaction = readTransaction(root)!
    const extracted = path.join(transactionStagingDir(root, transaction.transactionId), 'extracted')
    const tamperedContent = `${fs.readFileSync(path.join(extracted, 'LEEME.txt'), 'utf8')}tampered`
    fs.writeFileSync(path.join(extracted, 'LEEME.txt'), tamperedContent, 'utf8')
    const sumsPath = path.join(extracted, 'SHA256SUMS.txt')
    const updatedSums = fs
      .readFileSync(sumsPath, 'utf8')
      .split(/\r?\n/)
      .map((line) => (line.endsWith('  LEEME.txt') ? `${sha256Hex(tamperedContent)}  LEEME.txt` : line))
      .join('\n')
    fs.writeFileSync(sumsPath, updatedSums, 'utf8')
    const result = await engine.installUpdate()
    expect(result.started).toBe(false)
    expect(result.state.lastError?.code).toBe('HASH_MISMATCH')
    expect(readTransaction(root)?.phase).toBe('failed')
  })

  it('enforces channel confirmation, persistence, auto-check opt-in and downgrade rejection', async () => {
    const root = makeRoot()
    const fixture = createTestRelease({ version: '0.3.0', channel: 'beta' })
    const engine = createEngine(root, fixture, {
      currentVersion: '0.2.4',
      http: makeClient(fixture)
    })
    const unconfirmed = await engine.setChannel('beta', false)
    expect(unconfirmed.lastError?.code).toBe('INVALID_ARGUMENT')
    expect(engine.getState().channel).toBe('stable')
    const changed = await engine.setChannel('beta', true)
    expect(changed.channel).toBe('beta')
    const saved = JSON.parse(fs.readFileSync(getUpdaterPaths(root).settingsFile, 'utf8'))
    expect(saved).toMatchObject({ schemaVersion: 1, channel: 'beta', autoCheck: false })
    const optedIn = await engine.setAutoCheck(true)
    expect(optedIn.autoCheck).toBe(true)
    expect(JSON.parse(fs.readFileSync(getUpdaterPaths(root).settingsFile, 'utf8')).autoCheck).toBe(true)

    const betaFixture = createTestRelease({ version: '0.3.0-beta.1', channel: 'beta' })
    const betaEngine = createEngine(root, betaFixture, {
      currentVersion: '0.2.4',
      feedConfigProvider: () => configFor(betaFixture),
      http: makeClient(betaFixture)
    })
    expect((await betaEngine.setChannel('beta', true)).channel).toBe('beta')
    expect((await betaEngine.checkForUpdates()).phase).toBe('available')

    const downgradeFixture = createTestRelease({ version: '0.3.0-beta.1', channel: 'beta' })
    const newerEngine = createEngine(root, downgradeFixture, {
      currentVersion: '0.4.0',
      feedConfigProvider: () => configFor(downgradeFixture),
      http: makeClient(downgradeFixture)
    })
    await newerEngine.setChannel('beta', true)
    const rejected = await newerEngine.checkForUpdates()
    expect(rejected.phase).toBe('idle')
    expect(rejected.lastError?.code).toBe('UPGRADE_FORBIDDEN')
  })

  it('refuses action when disabled and allows discarding a staged update', async () => {
    const root = makeRoot()
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const disabled = createEngine(root, fixture, { enabled: false })
    expect((await disabled.checkForUpdates()).lastError?.code).toBe('UPDATER_DISABLED')

    const engine = createEngine(root, fixture)
    await engine.checkForUpdates()
    await engine.downloadUpdate('0.3.0')
    const transaction = readTransaction(root)!
    expect(fs.existsSync(transactionStagingDir(root, transaction.transactionId))).toBe(true)
    const discarded = engine.discardStaged()
    expect(discarded.phase).toBe('idle')
    expect(discarded.stagedVersion).toBeNull()
    expect(readTransaction(root)).toBeNull()
    expect(fs.existsSync(transactionStagingDir(root, transaction.transactionId))).toBe(false)
  })

  it('fails before downloading when free space is insufficient', async () => {
    const root = makeRoot()
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const requested: string[] = []
    const engine = createEngine(root, fixture, {
      freeBytesProvider: () => 1024,
      http: new UpdaterHttpClient({
        fetchImpl: async (url) => {
          requested.push(url)
          const body = fixture.responses.get(url)
          return body ? new Response(new Uint8Array(body), { status: 200 }) : new Response('missing', { status: 404 })
        }
      })
    })
    expect((await engine.checkForUpdates()).phase).toBe('available')
    const failed = await engine.downloadUpdate('0.3.0')
    expect(failed.lastError?.code).toBe('INSUFFICIENT_SPACE')
    expect(requested.some((url) => url.endsWith('.zip'))).toBe(false)
    expect(readTransaction(root)).toBeNull()
  })

  it('requires a data backup when pending migrations are detected even if manifest says false', async () => {
    const root = makeRoot()
    // Add a migrations journal to the fixture package so detection sees a newer migration.
    const files = packageFiles('0.3.0')
    files.set(
      'resources/migrations/sqlite-drizzle/meta/_journal.json',
      Buffer.from(JSON.stringify({ entries: [{ when: 9999999999999 }] }), 'utf8')
    )
    const migrationFixture = createTestRelease({
      version: '0.3.0',
      channel: 'stable',
      packageFiles: files
    })
    const Database = (await import('better-sqlite3')).default
    const dbPath = path.join(root, 'chatsy-data', 'profile', 'Data', 'cherrystudio.sqlite')
    fs.rmSync(dbPath, { force: true })
    const db = new Database(dbPath)
    db.exec('CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY, created_at INTEGER)')
    db.prepare('INSERT INTO __drizzle_migrations (created_at) VALUES (?)').run(1000)
    db.close()
    const engine = createEngine(root, migrationFixture, {
      feedConfigProvider: () => configFor(migrationFixture),
      http: makeClient(migrationFixture)
    })
    await engine.checkForUpdates()
    const state = await engine.downloadUpdate('0.3.0')
    expect(state.phase).toBe('staged')
    expect(readTransaction(root)).toMatchObject({
      phase: 'staged',
      requiresDataBackup: true,
      pendingDataMigrations: true
    })
  })
})
