import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { ALLOWED_DOWNLOAD_HOSTS, type UpdaterFeedConfig } from '../config'
import { PortableUpdaterEngine } from '../engine'
import { checkForUpdate } from '../feed'
import { verifyHelperBundle, writeHelperBundle, type HelperAuthority } from '../helper'
import { createTransactionRecord, writeTransaction } from '../journal'
import { UpdaterHttpClient } from '../network'
import { getUpdaterPaths, transactionStagingDir } from '../paths'
import { createDetachedEd25519SignatureFile } from '../signature'
import { confirmHealthyInstallation, readUpdaterState, writeUpdaterState } from '../state'
import {
  TEST_BASE_URL,
  authorityForRelease,
  createMapFetch,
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
  authenticateStagedRelease(
    paths: Record<string, string>,
    transaction: Record<string, unknown>,
    options: Record<string, unknown>
  ): Promise<{ rootPolicy: Record<string, unknown>; descriptor: Record<string, unknown> }>
  recordStateAfterCommit(
    paths: Record<string, string>,
    transaction: Record<string, unknown>,
    authenticated?: Record<string, unknown>
  ): Record<string, unknown>
  recordStateAfterRollback(paths: Record<string, string>, transaction: Record<string, unknown>): Record<string, unknown>
  updaterPaths(root: string): Record<string, string>
}

const require = createRequire(import.meta.url)
const helper = require('../helper/apply-update.cjs') as HelperModule
const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

function configFor(fixture: TestReleaseFixture, overrides: Partial<UpdaterFeedConfig> = {}): UpdaterFeedConfig {
  return {
    baseUrl: TEST_BASE_URL,
    rootPolicyUrl: fixture.rootPolicyUrl,
    channelUrls: { [fixture.channel]: fixture.descriptorUrl },
    publicKeys: { [fixture.keyId]: fixture.keys.publicKeyPem },
    keyRoles: fixture.keyRoles,
    rootKeys: fixture.rootAuthority.rootKeys,
    rootThreshold: fixture.rootAuthority.rootThreshold,
    revokedKeyIds: new Set<string>(),
    channelPolicies: {
      stable: 'ed25519-only-stable-v1',
      beta: 'require-valid-authenticode',
      dev: 'require-valid-authenticode'
    },
    ...overrides
  }
}

function stageReleaseForHelper(
  root: string,
  fixture: TestReleaseFixture,
  options: {
    readonly fromVersion?: string
    readonly omitRootPolicy?: boolean
    readonly includeDescriptorSequence?: boolean
  } = {}
) {
  const fromVersion = options.fromVersion ?? '0.3.1'
  const newFiles = packageFiles(fixture.version)
  newFiles.set('new-feature.txt', Buffer.from('new-only', 'utf8'))
  const manifest = fixture.manifest as {
    assets: Array<{ name: string; size: number; sha256: string; sha512: string }>
  }
  const asset = manifest.assets[0]
  const tx = createTransactionRecord({
    fromVersion,
    toVersion: fixture.version,
    channel: fixture.channel,
    artifactName: asset.name,
    artifactSize: asset.size,
    artifactSha256: asset.sha256,
    artifactSha512: asset.sha512,
    manifestSha256: sha256Hex(fixture.manifestBytes),
    descriptorSha256: sha256Hex(fixture.descriptorBytes),
    descriptorKeyId: fixture.keyId,
    manifestKeyId: fixture.keyId,
    ...(options.includeDescriptorSequence !== false && typeof fixture.descriptor.sequence === 'number'
      ? { descriptorSequence: fixture.descriptor.sequence }
      : {}),
    requiresDataBackup: true,
    pendingDataMigrations: false,
    phase: 'awaiting-restart'
  })
  const staging = transactionStagingDir(root, tx.transactionId)
  writePackageTree(path.join(staging, 'extracted'), newFiles, { withChecksums: true })
  const downloadDir = path.join(staging, 'download')
  fs.mkdirSync(downloadDir, { recursive: true })
  fs.writeFileSync(path.join(downloadDir, asset.name), fixture.zipBytes)
  const authDir = path.join(staging, 'authority')
  fs.mkdirSync(authDir, { recursive: true })
  if (!options.omitRootPolicy) {
    fs.writeFileSync(path.join(authDir, 'root-policy.json'), fixture.rootPolicyBytes)
    fs.writeFileSync(path.join(authDir, 'root-policy.json.sig.json'), fixture.rootPolicySigBytes)
  }
  fs.writeFileSync(path.join(authDir, 'descriptor.json'), fixture.descriptorBytes)
  fs.writeFileSync(path.join(authDir, 'descriptor.sig.json'), fixture.descriptorSigBytes)
  fs.writeFileSync(path.join(authDir, 'manifest.json'), fixture.manifestBytes)
  fs.writeFileSync(path.join(authDir, 'manifest.sig.json'), fixture.manifestSigBytes)
  fs.writeFileSync(path.join(authDir, 'artifact.sig.json'), fixture.artifactSigBytes)
  fs.writeFileSync(path.join(authDir, 'checksums.sig.json'), fixture.checksumsSigBytes)
  fs.writeFileSync(path.join(authDir, 'installed-release.json'), fixture.installedReleaseBytes)
  fs.writeFileSync(path.join(authDir, 'installed-release.json.sig.json'), fixture.installedReleaseSigBytes)
  writeTransaction(root, tx)
  return tx
}

describe('DIESEL 024-E permanent regressions (real production paths)', () => {
  it('E24-01 / ZCU-02: engine.checkForUpdates rejects 1-of-3 root policy and persists revocations from 2-of-3 root even when descriptor is rejected', async () => {
    const root = makeTempDir('chatsy-e24-01-engine-')
    writePackageTree(root, packageFiles('0.3.1'))
    const now = new Date('2026-12-21T12:00:00.000Z')
    confirmHealthyInstallation(root, '0.3.1', { now })

    const rootAuth = createTestRootAuthority()
    const compromisedKeyId = 'chatsy-prod-primary-compromised'

    // Step 1: 1-of-3 root policy MUST be rejected by engine.checkForUpdates()
    const oneOfThree = createTestRelease({
      version: '0.4.0',
      channel: 'stable',
      rootAuthority: rootAuth,
      rootVersion: 1,
      rootSignerIndices: [0],
      authenticodeStatus: 'unsigned'
    })
    const engine1 = new PortableUpdaterEngine({
      root,
      currentVersion: '0.3.1',
      enabled: true,
      platform: 'win32',
      arch: 'x64',
      feedConfigProvider: () => configFor(oneOfThree),
      http: new UpdaterHttpClient({ fetchImpl: createMapFetch(oneOfThree.responses) }),
      authenticodeVerifier: async () => 'unsigned',
      now: () => now
    })
    const res1 = await engine1.checkForUpdates()
    expect(res1.lastError?.code).toBe('ROOT_THRESHOLD_UNMET')
    const afterOne = readUpdaterState(root)
    expect(afterOne.status).toBe('ok')
    if (afterOne.status === 'ok') expect(afterOne.state.rootVersion).toBeUndefined()

    // Step 2: Valid 2-of-3 root policy v2 revoking compromised key MUST persist
    // rootVersion=2 & revokedKeyIds even when descriptor signed by compromised key fails!
    const revokedFixture = createTestRelease({
      version: '0.4.1',
      channel: 'stable',
      keyId: compromisedKeyId,
      rootAuthority: rootAuth,
      rootVersion: 2,
      rootSignerIndices: [0, 2],
      revokedKeyIds: [compromisedKeyId],
      sequence: 99,
      authenticodeStatus: 'unsigned'
    })
    const engine2 = new PortableUpdaterEngine({
      root,
      currentVersion: '0.3.1',
      enabled: true,
      platform: 'win32',
      arch: 'x64',
      feedConfigProvider: () => configFor(revokedFixture),
      http: new UpdaterHttpClient({ fetchImpl: createMapFetch(revokedFixture.responses) }),
      authenticodeVerifier: async () => 'unsigned',
      now: () => now
    })
    const res2 = await engine2.checkForUpdates()
    expect(res2.lastError?.code).toBe('SIGNATURE_KEY_REVOKED')

    const persisted = readUpdaterState(root)
    expect(persisted.status).toBe('ok')
    if (persisted.status !== 'ok') throw new Error('state missing')
    expect(persisted.state.rootVersion).toBe(2)
    expect(persisted.state.revokedKeyIds).toContain(compromisedKeyId)
    expect(fs.existsSync(getUpdaterPaths(root).rootPolicyFile)).toBe(true)
    expect(fs.existsSync(getUpdaterPaths(root).rootPolicySigFile)).toBe(true)

    // Step 3: Even after restart against a malicious feed serving root policy v1
    // (downgrade omitting the revocation), compromised key stays permanently blocked!
    const downgradeRoot = createTestRelease({
      version: '0.4.2',
      channel: 'stable',
      keyId: compromisedKeyId,
      rootAuthority: rootAuth,
      rootVersion: 1,
      rootSignerIndices: [0, 1],
      revokedKeyIds: [],
      sequence: 100,
      authenticodeStatus: 'unsigned'
    })
    const engine3 = new PortableUpdaterEngine({
      root,
      currentVersion: '0.3.1',
      enabled: true,
      platform: 'win32',
      arch: 'x64',
      feedConfigProvider: () => configFor(downgradeRoot),
      http: new UpdaterHttpClient({ fetchImpl: createMapFetch(downgradeRoot.responses) }),
      authenticodeVerifier: async () => 'unsigned',
      now: () => now
    })
    const res3 = await engine3.checkForUpdates()
    expect(res3.lastError?.code).toBe('ROOT_POLICY_INVALID')

    // Step 4: Even a new root policy v3 that tries to un-revoke compromisedKeyId MUST fail!
    const unrevoke = createTestRelease({
      version: '0.4.3',
      channel: 'stable',
      keyId: compromisedKeyId,
      rootAuthority: rootAuth,
      rootVersion: 3,
      rootSignerIndices: [0, 1],
      revokedKeyIds: [],
      sequence: 101,
      authenticodeStatus: 'unsigned'
    })
    const engine4 = new PortableUpdaterEngine({
      root,
      currentVersion: '0.3.1',
      enabled: true,
      platform: 'win32',
      arch: 'x64',
      feedConfigProvider: () => configFor(unrevoke),
      http: new UpdaterHttpClient({ fetchImpl: createMapFetch(unrevoke.responses) }),
      authenticodeVerifier: async () => 'unsigned',
      now: () => now
    })
    const res4 = await engine4.checkForUpdates()
    expect(res4.lastError?.code).toBe('SIGNATURE_KEY_REVOKED')
  })

  it('E24-01 / ZCU-02: apply-update.cjs rejects missing root-policy, 1-of-3 root, regressed rootVersion, and revoked key', async () => {
    const newFiles = packageFiles('0.4.0')
    newFiles.set('new-feature.txt', Buffer.from('new-only', 'utf8'))
    const rootAuth = createTestRootAuthority()

    // Missing root-policy.json in staging -> AUTH_INVALID
    const rootMissing = makeTempDir('chatsy-e24-01-helper-miss-')
    writePackageTree(rootMissing, packageFiles('0.3.1'))
    writeUpdaterState(rootMissing, {
      schemaVersion: 1,
      currentVersion: '0.3.1',
      maxHealthyVersion: '0.3.1',
      channel: 'stable',
      lastTransactionId: null,
      lastTransactionPhase: null,
      lastHealthyAt: '2026-12-20T12:00:00.000Z',
      updatedAt: '2026-12-20T12:00:00.000Z',
      lastHealthyRelease: null
    })
    const okFixture = createTestRelease({
      version: '0.4.0',
      channel: 'stable',
      packageFiles: newFiles,
      rootAuthority: rootAuth,
      rootVersion: 2,
      sequence: 5
    })
    const txMiss = stageReleaseForHelper(rootMissing, okFixture, { omitRootPolicy: true })
    await expect(
      helper.runApply({
        root: rootMissing,
        transactionId: txMiss.transactionId,
        launch: false,
        authority: authorityForRelease(okFixture),
        now: new Date('2026-12-21T12:00:00.000Z')
      })
    ).rejects.toMatchObject({ code: 'AUTH_INVALID' })

    // 1-of-3 root policy -> AUTH_INVALID
    const rootOne = makeTempDir('chatsy-e24-01-helper-one-')
    writePackageTree(rootOne, packageFiles('0.3.1'))
    writeUpdaterState(rootOne, {
      schemaVersion: 1,
      currentVersion: '0.3.1',
      maxHealthyVersion: '0.3.1',
      channel: 'stable',
      lastTransactionId: null,
      lastTransactionPhase: null,
      lastHealthyAt: '2026-12-20T12:00:00.000Z',
      updatedAt: '2026-12-20T12:00:00.000Z',
      lastHealthyRelease: null
    })
    const oneFixture = createTestRelease({
      version: '0.4.0',
      channel: 'stable',
      packageFiles: newFiles,
      rootAuthority: rootAuth,
      rootSignerIndices: [0]
    })
    const txOne = stageReleaseForHelper(rootOne, oneFixture)
    await expect(
      helper.runApply({
        root: rootOne,
        transactionId: txOne.transactionId,
        launch: false,
        authority: authorityForRelease(oneFixture),
        now: new Date('2026-12-21T12:00:00.000Z')
      })
    ).rejects.toMatchObject({ code: 'AUTH_INVALID' })

    // Revoked key persisted in state.json -> AUTH_INVALID even if root policy omits it
    const rootRev = makeTempDir('chatsy-e24-01-helper-rev-')
    writePackageTree(rootRev, packageFiles('0.3.1'))
    writeUpdaterState(rootRev, {
      schemaVersion: 1,
      currentVersion: '0.3.1',
      maxHealthyVersion: '0.3.1',
      channel: 'stable',
      lastTransactionId: null,
      lastTransactionPhase: null,
      lastHealthyAt: '2026-12-20T12:00:00.000Z',
      updatedAt: '2026-12-20T12:00:00.000Z',
      rootVersion: 2,
      revokedKeyIds: [okFixture.keyId],
      lastHealthyRelease: null
    })
    const txRev = stageReleaseForHelper(rootRev, okFixture)
    await expect(
      helper.runApply({
        root: rootRev,
        transactionId: txRev.transactionId,
        launch: false,
        authority: authorityForRelease(okFixture),
        now: new Date('2026-12-21T12:00:00.000Z')
      })
    ).rejects.toMatchObject({ code: 'AUTH_INVALID' })
  })

  it('E24-02 / ZCU-03: writeHelperBundle and verifyHelperBundle ALWAYS enforce signed anchor + 2-of-3 root (no optional bypass)', () => {
    const root = makeTempDir('chatsy-e24-02-anchor-')
    const rootAuth = createTestRootAuthority()
    const keys = createTestKeys()
    const keyId = 'chatsy-prod-anchor'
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
      lastTransactionId: 'tx-anchor-prod-01',
      lastTransactionPhase: 'committed',
      lastHealthyAt: '2026-12-20T12:00:00.000Z',
      updatedAt: '2026-12-20T12:00:00.000Z',
      rootVersion: 1,
      lastHealthyRelease: {
        version: '0.3.1',
        channel: 'stable',
        transactionId: 'tx-anchor-prod-01',
        manifestSha256: manifestSha,
        artifactSha256: artifactSha
      }
    })
    const authority: HelperAuthority = {
      publicKeys: { [keyId]: keys.publicKeyPem },
      keyRoles: { [keyId]: { role: 'prod-primary', channels: ['stable', 'beta'] } },
      rootKeys: rootAuth.rootKeys,
      rootThreshold: rootAuth.rootThreshold,
      revokedKeyIds: []
    }

    // Without anchor/root policy on disk -> MUST fail closed
    expect(() => writeHelperBundle(root, { authority })).toThrow(/root-policy\.json/i)
    expect(() => verifyHelperBundle(root, { authority })).toThrow(/root-policy\.json/i)

    // With root policy AND signed installed-release.json matching lastHealthyRelease + process.execPath -> PASS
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
    expect(() => writeHelperBundle(root, { authority })).not.toThrow()
    expect(() => verifyHelperBundle(root, { authority })).not.toThrow()

    // Deleting installed-release.json.sig.json -> verifyHelperBundle AND writeHelperBundle MUST fail closed
    fs.rmSync(getUpdaterPaths(root).installedReleaseSigFile)
    expect(() => verifyHelperBundle(root, { authority })).toThrow(/installed-release/i)
    expect(() => writeHelperBundle(root, { authority })).toThrow(/installed-release/i)
  })

  it('E24-03 / ZCU-04: rejects v1 descriptor, v2->v1 manifest mixing, sequence replay at installUpdate, and preserves v2 state in helper commit/rollback', async () => {
    const now = new Date('2026-12-21T12:00:00.000Z')

    // 1. Signed v1 descriptor rejected by feed.checkForUpdate
    const v1 = createTestRelease({ version: '0.4.0', channel: 'stable', schemaVersion: 1 })
    await expect(
      checkForUpdate({
        currentVersion: '0.3.1',
        channel: 'stable',
        config: configFor(v1),
        http: new UpdaterHttpClient({ fetchImpl: createMapFetch(v1.responses) }),
        now
      })
    ).rejects.toMatchObject({ code: 'DESCRIPTOR_INVALID' })

    // 2. Signed v2 descriptor pointing to signed v1 manifest rejected by feed.checkForUpdate
    const v2Mix = createTestRelease({ version: '0.4.0', channel: 'stable', schemaVersion: 2 })
    const mixManifest = {
      schemaVersion: 1,
      product: 'CHATSY STUDIO',
      channel: 'stable',
      version: '0.4.0',
      releasedAt: '2026-12-20T12:00:00.000Z',
      requiresDataBackup: false,
      assets: [
        {
          platform: 'windows',
          arch: 'x64',
          kind: 'portable-zip',
          name: `CHATSY-STUDIO-0.4.0-win-x64-portable.zip`,
          url: v2Mix.artifactUrl,
          size: v2Mix.zipBytes.length,
          sha256: sha256Hex(v2Mix.zipBytes),
          sha512: (v2Mix.manifest as { assets: Array<{ sha512: string }> }).assets[0].sha512,
          signature: { type: 'authenticode', status: 'valid' }
        }
      ]
    }
    const mixManifestBytes = Buffer.from(`${JSON.stringify(mixManifest, null, 2)}\n`, 'utf8')
    const mixDescriptor = { ...v2Mix.descriptor, manifestSha256: sha256Hex(mixManifestBytes) }
    const mixDescriptorBytes = Buffer.from(`${JSON.stringify(mixDescriptor, null, 2)}\n`, 'utf8')
    const mixResponses = new Map(v2Mix.responses)
    mixResponses.set(v2Mix.manifestUrl, mixManifestBytes)
    mixResponses.set(
      v2Mix.manifestSigUrl,
      createDetachedEd25519SignatureFile({
        fileBytes: mixManifestBytes,
        fileName: 'chatsy-update-manifest-0.4.0.json',
        privateKeyPem: v2Mix.keys.privateKeyPem,
        keyId: v2Mix.keyId
      })
    )
    mixResponses.set(v2Mix.descriptorUrl, mixDescriptorBytes)
    mixResponses.set(
      `${v2Mix.descriptorUrl}.sig.json`,
      createDetachedEd25519SignatureFile({
        fileBytes: mixDescriptorBytes,
        fileName: 'chatsy-channel-stable.json',
        privateKeyPem: v2Mix.keys.privateKeyPem,
        keyId: v2Mix.keyId
      })
    )
    await expect(
      checkForUpdate({
        currentVersion: '0.3.1',
        channel: 'stable',
        config: configFor(v2Mix),
        http: new UpdaterHttpClient({ fetchImpl: createMapFetch(mixResponses) }),
        now
      })
    ).rejects.toMatchObject({ code: 'MANIFEST_INVALID' })

    // 3. apply-update.cjs rejects v1 descriptor outright
    const rootV1 = makeTempDir('chatsy-e24-03-v1-')
    writePackageTree(rootV1, packageFiles('0.3.1'))
    writeUpdaterState(rootV1, {
      schemaVersion: 1,
      currentVersion: '0.3.1',
      maxHealthyVersion: '0.3.1',
      channel: 'stable',
      lastTransactionId: null,
      lastTransactionPhase: null,
      lastHealthyAt: '2026-12-20T12:00:00.000Z',
      updatedAt: '2026-12-20T12:00:00.000Z',
      lastHealthyRelease: null
    })
    const txV1 = stageReleaseForHelper(rootV1, v1)
    await expect(
      helper.runApply({
        root: rootV1,
        transactionId: txV1.transactionId,
        launch: false,
        authority: authorityForRelease(v1),
        now
      })
    ).rejects.toMatchObject({ code: 'AUTH_INVALID' })

    // 4. engine.installUpdate re-checks descriptor sequence (blocks replay between download and install)
    const rootSeq = makeTempDir('chatsy-e24-03-seq-')
    writePackageTree(rootSeq, packageFiles('0.3.1'))
    confirmHealthyInstallation(rootSeq, '0.3.1', { now })
    const seqFixture = createTestRelease({
      version: '0.4.0',
      channel: 'stable',
      baseUrl: 'https://doc-haz.github.io/chatsy-studio/channels/stable',
      sequence: 5,
      authenticodeStatus: 'unsigned'
    })
    const engineSeq = new PortableUpdaterEngine({
      root: rootSeq,
      currentVersion: '0.3.1',
      enabled: true,
      platform: 'win32',
      arch: 'x64',
      feedConfigProvider: () =>
        configFor(seqFixture, {
          baseUrl: 'https://doc-haz.github.io/chatsy-studio/channels/stable',
          allowedHosts: ALLOWED_DOWNLOAD_HOSTS
        }),
      http: new UpdaterHttpClient({
        fetchImpl: createMapFetch(seqFixture.responses),
        allowedHosts: ALLOWED_DOWNLOAD_HOSTS
      }),
      authenticodeVerifier: async () => 'unsigned',
      freeBytesProvider: () => 20 * 1024 * 1024 * 1024,
      now: () => now
    })
    expect((await engineSeq.checkForUpdates()).phase).toBe('available')
    expect((await engineSeq.downloadUpdate('0.4.0')).phase).toBe('staged')
    const curState = readUpdaterState(rootSeq)
    if (curState.status !== 'ok') throw new Error('missing state')
    writeUpdaterState(rootSeq, { ...curState.state, maxChannelSequence: { stable: 5 } })
    const installRes = await engineSeq.installUpdate()
    expect(installRes.started).toBe(false)
    expect(installRes.state.lastError?.code).toBe('SEQUENCE_REPLAY_FORBIDDEN')

    // 5. apply-update.cjs recordStateAfterCommit & recordStateAfterRollback preserve v2 anti-replay metadata
    const rootCommit = makeTempDir('chatsy-e24-03-state-')
    const hPaths = helper.updaterPaths(rootCommit)
    fs.mkdirSync(hPaths.updatesDir, { recursive: true })
    writeUpdaterState(rootCommit, {
      schemaVersion: 1,
      currentVersion: '0.3.1',
      maxHealthyVersion: '0.3.1',
      channel: 'stable',
      lastTransactionId: null,
      lastTransactionPhase: null,
      lastHealthyAt: '2026-12-20T12:00:00.000Z',
      updatedAt: '2026-12-20T12:00:00.000Z',
      lastSeenAt: '2026-12-21T11:55:00.000Z',
      maxChannelSequence: { stable: 4 },
      rootVersion: 2,
      revokedKeyIds: ['old-key-1'],
      revokedVersions: ['0.3.2'],
      lastHealthyRelease: null
    })
    const commitTx = {
      transactionId: 'tx-state-preserve-1',
      fromVersion: '0.3.1',
      toVersion: '0.4.0',
      channel: 'stable',
      manifestSha256: '1'.repeat(64),
      artifactSha256: '2'.repeat(64),
      descriptorSequence: 7
    }
    const committedState = helper.recordStateAfterCommit(hPaths, commitTx, {
      rootPolicy: { rootVersion: 3, revokedVersions: ['0.3.3'] },
      descriptor: { sequence: 7, revokedVersions: ['0.3.4'] },
      authority: { revokedKeyIds: new Set(['old-key-2']) }
    })
    expect(committedState).toMatchObject({
      maxChannelSequence: { stable: 7 },
      rootVersion: 3,
      revokedKeyIds: expect.arrayContaining(['old-key-1', 'old-key-2']),
      revokedVersions: expect.arrayContaining(['0.3.2', '0.3.3', '0.3.4'])
    })
    const rolledState = helper.recordStateAfterRollback(hPaths, {
      transactionId: 'tx-state-rollback-1',
      fromVersion: '0.3.1',
      toVersion: '0.4.0',
      channel: 'stable'
    })
    expect(rolledState).toMatchObject({
      maxChannelSequence: { stable: 7 },
      rootVersion: 3,
      revokedKeyIds: expect.arrayContaining(['old-key-1', 'old-key-2']),
      revokedVersions: expect.arrayContaining(['0.3.2', '0.3.3', '0.3.4'])
    })
  })
})
