import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { packagePortableDistribution } from '../../../../scripts/chatsy/build-portable-zip.mjs'
import { produceSignedReleaseAnchor } from '../../../../scripts/chatsy/produce-release-anchor.mjs'
import { ALLOWED_DOWNLOAD_HOSTS, type UpdaterFeedConfig } from '../config'
import { PortableUpdaterEngine } from '../engine'
import { enrollInstalledRelease } from '../enrollment'
import { checkForUpdate } from '../feed'
import { verifyHelperBundle, verifyInstalledReleaseAnchor, writeHelperBundle, type HelperAuthority } from '../helper'
import { writeHealthRecord } from '../journal'
import { UpdaterHttpClient } from '../network'
import { getUpdaterPaths } from '../paths'
import { createDetachedEd25519SignatureFile } from '../signature'
import { readUpdaterState } from '../state'
import {
  createMapFetch,
  createSignedRootPolicy,
  createTestKeys,
  createTestRootAuthority,
  packageFiles,
  sha256Hex,
  sha512Hex,
  writePackageTree,
  type TestRootAuthority
} from './fixtures'

interface HelperModule {
  runApply(options: Record<string, unknown>): Promise<{ status: string; transaction?: Record<string, unknown> }>
}

const require = createRequire(import.meta.url)
const helper = require('../helper/apply-update.cjs') as HelperModule

const tempDirs: string[] = []
const BASE_URL = 'https://doc-haz.github.io/chatsy-studio/channels/stable'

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

interface PackagedRelease {
  readonly version: string
  readonly channel: 'stable' | 'beta' | 'dev'
  readonly sequence: number
  readonly rootVersion: number
  readonly unpackedDir: string
  readonly outDir: string
  readonly zipPath: string
  readonly zipBytes: Buffer
  readonly zipSigBytes: Buffer
  readonly checksumsSigBytes: Buffer
  readonly manifestBytes: Buffer
  readonly manifestSigBytes: Buffer
  readonly manifestSha256: string
  readonly descriptorBytes: Buffer
  readonly descriptorSigBytes: Buffer
  readonly anchorBytes: Buffer
  readonly anchorSigBytes: Buffer
  readonly rootPolicyBytes: Buffer
  readonly rootPolicySigBytes: Buffer
  readonly rootPolicyUrl: string
  readonly descriptorUrl: string
  readonly manifestUrl: string
  readonly installedReleaseUrl: string
  readonly installedReleaseSigUrl: string
  readonly responses: Map<string, Buffer>
}

async function buildRealPackagedRelease(input: {
  readonly version: string
  readonly channel: 'stable' | 'beta' | 'dev'
  readonly sequence: number
  readonly rootAuthority: TestRootAuthority
  readonly rootVersion: number
  readonly keyId: string
  readonly keys: ReturnType<typeof createTestKeys>
  readonly executableBytes?: Buffer
  readonly revokedKeyIds?: readonly string[]
  readonly revokedVersions?: readonly string[]
  readonly now: Date
}): Promise<PackagedRelease> {
  const workDir = makeTempDir(`chatsy-pkg-${input.version}-`)
  const unpackedDir = path.join(workDir, 'win-unpacked')
  const outDir = path.join(workDir, 'dist')
  const files = packageFiles(input.version)
  if (input.executableBytes) {
    files.set('CHATSY STUDIO.exe', input.executableBytes)
  }
  writePackageTree(unpackedDir, files, { withChecksums: true })

  const publishedAt = input.now.toISOString()
  const expires = new Date(input.now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
  const rootPolicy = createSignedRootPolicy({
    rootAuthority: input.rootAuthority,
    rootVersion: input.rootVersion,
    publishedAt,
    expires: new Date(input.now.getTime() + 180 * 24 * 60 * 60 * 1000).toISOString(),
    keys: [
      {
        keyId: input.keyId,
        role: input.channel === 'dev' ? 'dev-internal' : 'prod-primary',
        channels: input.channel === 'dev' ? ['dev'] : ['stable', 'beta'],
        publicKeyPem: input.keys.publicKeyPem
      }
    ],
    revokedKeyIds: input.revokedKeyIds,
    revokedVersions: input.revokedVersions
  })

  // Phase 1 of real packaging pipeline: build ZIP, external checksums, critical-files.json.
  const packaged = await packagePortableDistribution({
    releaseVersion: input.version,
    sourceUnpackedDir: unpackedDir,
    outputDir: outDir,
    channel: input.channel
  })
  const zipBytes = fs.readFileSync(packaged.zipPath)
  const tag = `v${input.version}`
  const assetUrl = `${BASE_URL}/${tag}/${packaged.zipName}`
  const zipSigUrl = `${assetUrl}.sig.json`
  const checksumsSigUrl = `${BASE_URL}/${tag}/SHA256SUMS.txt.sig.json`
  const installedReleaseUrl = `${BASE_URL}/${tag}/installed-release.json`
  const installedReleaseSigUrl = `${installedReleaseUrl}.sig.json`
  const manifestFile = `chatsy-update-manifest-${input.version}.json`
  const manifestUrl = `${BASE_URL}/${tag}/${manifestFile}`
  const manifestSigUrl = `${manifestUrl}.sig.json`
  const descriptorUrl = `${BASE_URL}/chatsy-channel-${input.channel}.json`
  const descriptorSigUrl = `${descriptorUrl}.sig.json`
  const rootPolicyUrl = `${BASE_URL}/root-policy.json`
  const rootPolicySigUrl = `${rootPolicyUrl}.sig.json`

  const manifest = {
    schemaVersion: 2,
    product: 'CHATSY STUDIO',
    channel: input.channel,
    version: input.version,
    releasedAt: publishedAt,
    requiresDataBackup: true,
    criticalFiles: packaged.criticalFiles,
    checksumsSignatureUrl: checksumsSigUrl,
    installedReleaseUrl,
    installedReleaseSignatureUrl: installedReleaseSigUrl,
    assets: [
      {
        platform: 'windows',
        arch: 'x64',
        kind: 'portable-zip',
        name: packaged.zipName,
        url: assetUrl,
        size: zipBytes.length,
        sha256: sha256Hex(zipBytes),
        sha512: sha512Hex(zipBytes),
        signature: {
          type: 'ed25519-artifact',
          status: 'valid',
          authenticodeStatus: 'unsigned',
          artifactSignatureUrl: zipSigUrl,
          keyId: input.keyId
        }
      }
    ]
  }
  const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  const manifestSha256 = sha256Hex(manifestBytes)
  const manifestSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: manifestBytes,
    fileName: manifestFile,
    privateKeyPem: input.keys.privateKeyPem,
    keyId: input.keyId
  })
  const zipSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: zipBytes,
    fileName: packaged.zipName,
    privateKeyPem: input.keys.privateKeyPem,
    keyId: input.keyId
  })
  const checksumsBytes = fs.readFileSync(path.join(unpackedDir, 'SHA256SUMS.txt'))
  const checksumsSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: checksumsBytes,
    fileName: 'SHA256SUMS.txt',
    privateKeyPem: input.keys.privateKeyPem,
    keyId: input.keyId
  })

  // Phase 2 of real packaging pipeline: produce signed installed-release.json via real producer.
  const produced = produceSignedReleaseAnchor({
    version: input.version,
    channel: input.channel,
    zipPath: packaged.zipPath,
    manifestBytes,
    unpackedDir,
    rootPolicyBytes: rootPolicy.policyBytes,
    rootPolicySignatureBytes: rootPolicy.signatureBytes,
    rootKeys: input.rootAuthority.rootKeys,
    rootThreshold: input.rootAuthority.rootThreshold,
    privateKeyPem: input.keys.privateKeyPem,
    keyId: input.keyId,
    installedAt: publishedAt,
    now: input.now,
    outDir
  })

  const descriptor = {
    schemaVersion: 2,
    product: 'CHATSY STUDIO',
    channel: input.channel,
    sequence: input.sequence,
    publishedAt,
    expires,
    latestVersion: input.version,
    releaseTag: tag,
    manifestFile,
    manifestSha256,
    manifestUrl,
    manifestSignatureUrl: manifestSigUrl
  }
  const descriptorBytes = Buffer.from(`${JSON.stringify(descriptor, null, 2)}\n`, 'utf8')
  const descriptorSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: descriptorBytes,
    fileName: `chatsy-channel-${input.channel}.json`,
    privateKeyPem: input.keys.privateKeyPem,
    keyId: input.keyId
  })

  const responses = new Map<string, Buffer>([
    [rootPolicyUrl, rootPolicy.policyBytes],
    [rootPolicySigUrl, rootPolicy.signatureBytes],
    [descriptorUrl, descriptorBytes],
    [descriptorSigUrl, descriptorSigBytes],
    [manifestUrl, manifestBytes],
    [manifestSigUrl, manifestSigBytes],
    [zipSigUrl, zipSigBytes],
    [checksumsSigUrl, checksumsSigBytes],
    [installedReleaseUrl, produced.anchorBytes],
    [installedReleaseSigUrl, produced.anchorSigBytes],
    [assetUrl, zipBytes]
  ])

  return {
    version: input.version,
    channel: input.channel,
    sequence: input.sequence,
    rootVersion: input.rootVersion,
    unpackedDir,
    outDir,
    zipPath: packaged.zipPath,
    zipBytes,
    zipSigBytes,
    checksumsSigBytes,
    manifestBytes,
    manifestSigBytes,
    manifestSha256,
    descriptorBytes,
    descriptorSigBytes,
    anchorBytes: produced.anchorBytes,
    anchorSigBytes: produced.anchorSigBytes,
    rootPolicyBytes: rootPolicy.policyBytes,
    rootPolicySigBytes: rootPolicy.signatureBytes,
    rootPolicyUrl,
    descriptorUrl,
    manifestUrl,
    installedReleaseUrl,
    installedReleaseSigUrl,
    responses
  }
}

function fakeChildProcess() {
  const child = new EventEmitter()
  return child
}

describe('F24-01 — Full installed-release.json anchor lifecycle (real producer, enrollment, rotation, rollback)', () => {
  it('runs Packaging A -> clean install -> enrollment -> update B -> restart -> update C -> controlled rollback', async () => {
    const now = new Date('2026-12-21T12:00:00.000Z')
    const rootAuth = createTestRootAuthority()
    const prodKeys = createTestKeys()
    const prodKeyId = 'chatsy-prod-primary-1'
    const realExecPath = fs.realpathSync(process.execPath)
    const realExecBytes = fs.readFileSync(realExecPath)

    const feedConfigFor = (release: PackagedRelease): UpdaterFeedConfig => ({
      baseUrl: BASE_URL,
      rootPolicyUrl: release.rootPolicyUrl,
      channelUrls: { stable: release.descriptorUrl },
      allowedHosts: ALLOWED_DOWNLOAD_HOSTS,
      publicKeys: { [prodKeyId]: prodKeys.publicKeyPem },
      keyRoles: { [prodKeyId]: { role: 'prod-primary', channels: ['stable', 'beta'] } },
      rootKeys: rootAuth.rootKeys,
      rootThreshold: rootAuth.rootThreshold,
      revokedKeyIds: new Set<string>(),
      channelPolicies: {
        stable: 'ed25519-only-stable-v1',
        beta: 'require-valid-authenticode',
        dev: 'require-valid-authenticode'
      }
    })

    const helperAuthority: HelperAuthority = {
      publicKeys: { [prodKeyId]: prodKeys.publicKeyPem },
      keyRoles: { [prodKeyId]: { role: 'prod-primary', channels: ['stable', 'beta'] } },
      rootKeys: rootAuth.rootKeys,
      rootThreshold: rootAuth.rootThreshold,
      revokedKeyIds: [],
      channelPolicies: {
        stable: 'ed25519-only-stable-v1',
        beta: 'require-valid-authenticode',
        dev: 'require-valid-authenticode'
      }
    }

    // 1. Real packaging of Release A (0.3.1), using real process.execPath bytes
    //    so helper.ts executes against the genuine running binary.
    const releaseA = await buildRealPackagedRelease({
      version: '0.3.1',
      channel: 'stable',
      sequence: 1,
      rootAuthority: rootAuth,
      rootVersion: 1,
      keyId: prodKeyId,
      keys: prodKeys,
      executableBytes: realExecBytes,
      now
    })
    expect(fs.existsSync(path.join(releaseA.outDir, 'installed-release.json'))).toBe(true)
    expect(fs.existsSync(path.join(releaseA.outDir, 'installed-release.json.sig.json'))).toBe(true)

    // 2. Clean install of A (no chatsy-data yet).
    const installRoot = makeTempDir('chatsy-f24-01-install-')
    fs.cpSync(releaseA.unpackedDir, installRoot, { recursive: true })
    expect(fs.existsSync(getUpdaterPaths(installRoot).updatesDir)).toBe(false)

    // Fail closed before enrollment: no anchor exception for first boot.
    expect(() => writeHelperBundle(installRoot, { authority: helperAuthority, now })).toThrow(/root-policy\.json/i)

    // 3. Initial enrollment through the real production enrollInstalledRelease() gate.
    const enrolled = enrollInstalledRelease({
      root: installRoot,
      executablePath: realExecPath,
      rootPolicyBytes: releaseA.rootPolicyBytes,
      rootPolicySignatureBytes: releaseA.rootPolicySigBytes,
      anchorBytes: releaseA.anchorBytes,
      anchorSignatureBytes: releaseA.anchorSigBytes,
      manifestBytes: releaseA.manifestBytes,
      manifestSignatureBytes: releaseA.manifestSigBytes,
      artifactPath: releaseA.zipPath,
      artifactSignatureBytes: releaseA.zipSigBytes,
      authority: helperAuthority,
      now
    })
    expect(enrolled.alreadyEnrolled).toBe(false)
    expect(enrolled.version).toBe('0.3.1')
    expect(enrolled.state.lastHealthyRelease?.version).toBe('0.3.1')

    // Helper bundle creation & verification now succeed against enrolled A anchor.
    expect(() => writeHelperBundle(installRoot, { authority: helperAuthority, now })).not.toThrow()
    expect(() => verifyHelperBundle(installRoot, { authority: helperAuthority, now })).not.toThrow()

    // Seed synthetic user data to confirm preservation across updates & rollback.
    const userNotePath = path.join(installRoot, 'chatsy-data', 'user-notes', 'keepsake.txt')
    fs.mkdirSync(path.dirname(userNotePath), { recursive: true })
    fs.writeFileSync(userNotePath, 'USER-DATA-SURVIVES-ALL', 'utf8')

    // 4. Real packaging of Release B (0.4.0) and full update A -> B with anchor rotation.
    const releaseB = await buildRealPackagedRelease({
      version: '0.4.0',
      channel: 'stable',
      sequence: 2,
      rootAuthority: rootAuth,
      rootVersion: 1,
      keyId: prodKeyId,
      keys: prodKeys,
      now: new Date('2026-12-21T12:10:00.000Z')
    })

    const engineA = new PortableUpdaterEngine({
      root: installRoot,
      currentVersion: '0.3.1',
      enabled: true,
      platform: 'win32',
      arch: 'x64',
      feedConfigProvider: () => feedConfigFor(releaseB),
      http: new UpdaterHttpClient({
        fetchImpl: createMapFetch(releaseB.responses),
        allowedHosts: ALLOWED_DOWNLOAD_HOSTS
      }),
      authenticodeVerifier: async () => 'unsigned',
      freeBytesProvider: () => 20 * 1024 * 1024 * 1024,
      now: () => new Date('2026-12-21T12:10:00.000Z')
    })
    expect((await engineA.checkForUpdates()).phase).toBe('available')
    expect((await engineA.downloadUpdate('0.4.0')).phase).toBe('staged')
    const installB = await engineA.installUpdate()
    expect(installB.started).toBe(true)

    const applyB = await helper.runApply({
      root: installRoot,
      transactionId: installB.transactionId!,
      authority: helperAuthority,
      now: new Date('2026-12-21T12:10:00.000Z'),
      healthTimeoutMs: 2000,
      spawnApplication: (targetRoot: string) => {
        writeHealthRecord(targetRoot, {
          schemaVersion: 1,
          transactionId: installB.transactionId!,
          version: '0.4.0',
          status: 'ok',
          checkedAt: '2026-12-21T12:10:01.000Z'
        })
        return fakeChildProcess()
      }
    })
    expect(applyB.status, JSON.stringify(applyB)).toBe('committed')

    // Confirm anchor rotated to B and matches state.lastHealthyRelease & installed exe B.
    const anchorAfterB = JSON.parse(fs.readFileSync(getUpdaterPaths(installRoot).installedReleaseFile, 'utf8')) as {
      version: string
      manifestSha256: string
    }
    expect(anchorAfterB.version).toBe('0.4.0')
    expect(anchorAfterB.manifestSha256).toBe(releaseB.manifestSha256)
    const stateAfterB = readUpdaterState(installRoot)
    expect(stateAfterB.status).toBe('ok')
    if (stateAfterB.status !== 'ok') throw new Error('missing state after B')
    expect(stateAfterB.state.lastHealthyRelease?.version).toBe('0.4.0')
    expect(stateAfterB.state.maxChannelSequence?.stable).toBe(2)
    expect(
      verifyInstalledReleaseAnchor(installRoot, helperAuthority, path.join(installRoot, 'CHATSY STUDIO.exe'), {
        now: new Date('2026-12-21T12:15:00.000Z')
      }).version
    ).toBe('0.4.0')
    expect(fs.readFileSync(userNotePath, 'utf8')).toBe('USER-DATA-SURVIVES-ALL')

    // 5. Simulated restart on B + real packaging of Release C (0.5.0) with rootVersion=2 and revokedVersions=['0.3.2'].
    const releaseC = await buildRealPackagedRelease({
      version: '0.5.0',
      channel: 'stable',
      sequence: 3,
      rootAuthority: rootAuth,
      rootVersion: 2,
      revokedVersions: ['0.3.2'],
      keyId: prodKeyId,
      keys: prodKeys,
      now: new Date('2026-12-21T12:20:00.000Z')
    })

    const engineB = new PortableUpdaterEngine({
      root: installRoot,
      currentVersion: '0.4.0',
      enabled: true,
      platform: 'win32',
      arch: 'x64',
      feedConfigProvider: () => feedConfigFor(releaseC),
      http: new UpdaterHttpClient({
        fetchImpl: createMapFetch(releaseC.responses),
        allowedHosts: ALLOWED_DOWNLOAD_HOSTS
      }),
      authenticodeVerifier: async () => 'unsigned',
      freeBytesProvider: () => 20 * 1024 * 1024 * 1024,
      now: () => new Date('2026-12-21T12:20:00.000Z')
    })
    expect((await engineB.checkForUpdates()).phase).toBe('available')
    expect((await engineB.downloadUpdate('0.5.0')).phase).toBe('staged')
    const installC = await engineB.installUpdate()
    expect(installC.started).toBe(true)

    // 6. Controlled rollback: C reports failed health -> rolls back to B,
    //    restores B's anchor, preserves rootVersion=2 & revokedVersions=['0.3.2'].
    const applyC = await helper.runApply({
      root: installRoot,
      transactionId: installC.transactionId!,
      authority: helperAuthority,
      now: new Date('2026-12-21T12:20:00.000Z'),
      healthTimeoutMs: 2000,
      spawnApplication: (targetRoot: string) => {
        writeHealthRecord(targetRoot, {
          schemaVersion: 1,
          transactionId: installC.transactionId!,
          version: '0.5.0',
          status: 'failed',
          checkedAt: '2026-12-21T12:20:01.000Z'
        })
        return fakeChildProcess()
      }
    })
    expect(applyC.status).toBe('rolled-back')

    // Installed anchor is restored to B (0.4.0) and validates against restored B executable!
    const anchorAfterRollback = JSON.parse(
      fs.readFileSync(getUpdaterPaths(installRoot).installedReleaseFile, 'utf8')
    ) as { version: string; manifestSha256: string }
    expect(anchorAfterRollback.version).toBe('0.4.0')
    expect(anchorAfterRollback.manifestSha256).toBe(releaseB.manifestSha256)
    expect(
      verifyInstalledReleaseAnchor(installRoot, helperAuthority, path.join(installRoot, 'CHATSY STUDIO.exe'), {
        now: new Date('2026-12-21T12:25:00.000Z')
      }).version
    ).toBe('0.4.0')

    // Monotonic security state MUST be preserved after rollback (never downgraded).
    const stateAfterRollback = readUpdaterState(installRoot)
    expect(stateAfterRollback.status).toBe('ok')
    if (stateAfterRollback.status !== 'ok') throw new Error('missing state after rollback')
    expect(stateAfterRollback.state.currentVersion).toBe('0.4.0')
    expect(stateAfterRollback.state.maxHealthyVersion).toBe('0.4.0')
    expect(stateAfterRollback.state.lastHealthyRelease?.version).toBe('0.4.0')
    expect(stateAfterRollback.state.rootVersion).toBe(2)
    expect(stateAfterRollback.state.revokedVersions).toContain('0.3.2')
    expect(stateAfterRollback.state.maxChannelSequence?.stable).toBe(2)

    // Root policy file on disk stays at rootVersion=2 (never regressed to 1).
    const diskRootPolicy = JSON.parse(fs.readFileSync(getUpdaterPaths(installRoot).rootPolicyFile, 'utf8')) as {
      rootVersion: number
    }
    expect(diskRootPolicy.rootVersion).toBe(2)
    expect(fs.readFileSync(userNotePath, 'utf8')).toBe('USER-DATA-SURVIVES-ALL')
  }, 60_000)

  it('rejects invalid enrollment attempts and tampered producer/candidate anchors', async () => {
    const now = new Date('2026-12-21T12:00:00.000Z')
    const rootAuth = createTestRootAuthority()
    const prodKeys = createTestKeys()
    const prodKeyId = 'chatsy-prod-primary-neg'
    const release = await buildRealPackagedRelease({
      version: '0.3.1',
      channel: 'stable',
      sequence: 1,
      rootAuthority: rootAuth,
      rootVersion: 1,
      keyId: prodKeyId,
      keys: prodKeys,
      now
    })
    const helperAuthority: HelperAuthority = {
      publicKeys: { [prodKeyId]: prodKeys.publicKeyPem },
      keyRoles: { [prodKeyId]: { role: 'prod-primary', channels: ['stable', 'beta'] } },
      rootKeys: rootAuth.rootKeys,
      rootThreshold: rootAuth.rootThreshold,
      revokedKeyIds: []
    }

    // 1. Producer rejects 1-of-3 root policy.
    const oneSigRoot = createSignedRootPolicy({
      rootAuthority: rootAuth,
      rootVersion: 1,
      signerIndices: [0],
      keys: [
        { keyId: prodKeyId, role: 'prod-primary', channels: ['stable', 'beta'], publicKeyPem: prodKeys.publicKeyPem }
      ]
    })
    expect(() =>
      produceSignedReleaseAnchor({
        version: '0.3.1',
        channel: 'stable',
        zipPath: release.zipPath,
        manifestBytes: release.manifestBytes,
        unpackedDir: release.unpackedDir,
        rootPolicyBytes: oneSigRoot.policyBytes,
        rootPolicySignatureBytes: oneSigRoot.signatureBytes,
        rootKeys: rootAuth.rootKeys,
        rootThreshold: 2,
        privateKeyPem: prodKeys.privateKeyPem,
        keyId: prodKeyId,
        now
      })
    ).toThrow(/signature/i)

    // 2. Enrollment rejects tampered installed file even with valid signed anchor.
    const tamperedRoot = makeTempDir('chatsy-f24-01-neg-tree-')
    fs.cpSync(release.unpackedDir, tamperedRoot, { recursive: true })
    fs.writeFileSync(path.join(tamperedRoot, 'LEEME.txt'), 'TAMPERED-CONTENT', 'utf8')
    expect(() =>
      enrollInstalledRelease({
        root: tamperedRoot,
        executablePath: path.join(tamperedRoot, 'CHATSY STUDIO.exe'),
        rootPolicyBytes: release.rootPolicyBytes,
        rootPolicySignatureBytes: release.rootPolicySigBytes,
        anchorBytes: release.anchorBytes,
        anchorSignatureBytes: release.anchorSigBytes,
        authority: helperAuthority,
        now
      })
    ).toThrow(/mismatch/i)

    // 3. Enrollment rejects mismatched executable SHA-256.
    const cleanRoot = makeTempDir('chatsy-f24-01-neg-exe-')
    fs.cpSync(release.unpackedDir, cleanRoot, { recursive: true })
    const wrongExe = path.join(makeTempDir('chatsy-f24-01-wrongexe-'), 'CHATSY STUDIO.exe')
    fs.writeFileSync(wrongExe, 'WRONG-BINARY', 'utf8')
    expect(() =>
      enrollInstalledRelease({
        root: cleanRoot,
        executablePath: wrongExe,
        rootPolicyBytes: release.rootPolicyBytes,
        rootPolicySignatureBytes: release.rootPolicySigBytes,
        anchorBytes: release.anchorBytes,
        anchorSignatureBytes: release.anchorSigBytes,
        authority: helperAuthority,
        now
      })
    ).toThrow(/SHA-256/i)

    // 4. Enrollment rejects self-signed / wrong-key anchor.
    const rogueKeys = createTestKeys()
    const rogueSig = createDetachedEd25519SignatureFile({
      fileBytes: release.anchorBytes,
      fileName: 'installed-release.json',
      privateKeyPem: rogueKeys.privateKeyPem,
      keyId: prodKeyId
    })
    expect(() =>
      enrollInstalledRelease({
        root: cleanRoot,
        executablePath: path.join(cleanRoot, 'CHATSY STUDIO.exe'),
        rootPolicyBytes: release.rootPolicyBytes,
        rootPolicySignatureBytes: release.rootPolicySigBytes,
        anchorBytes: release.anchorBytes,
        anchorSignatureBytes: rogueSig,
        authority: helperAuthority,
        now
      })
    ).toThrow(/signature/i)

    // 5. feed.checkForUpdate rejects candidate manifest missing installedReleaseUrl.
    const badManifest = JSON.parse(release.manifestBytes.toString('utf8')) as Record<string, unknown>
    delete badManifest.installedReleaseUrl
    delete badManifest.installedReleaseSignatureUrl
    const badManifestBytes = Buffer.from(`${JSON.stringify(badManifest, null, 2)}\n`, 'utf8')
    const badDescriptor = {
      ...JSON.parse(release.descriptorBytes.toString('utf8')),
      manifestSha256: sha256Hex(badManifestBytes)
    }
    const badDescriptorBytes = Buffer.from(`${JSON.stringify(badDescriptor, null, 2)}\n`, 'utf8')
    const badResponses = new Map(release.responses)
    badResponses.set(release.manifestUrl, badManifestBytes)
    badResponses.set(
      `${release.manifestUrl}.sig.json`,
      createDetachedEd25519SignatureFile({
        fileBytes: badManifestBytes,
        fileName: 'chatsy-update-manifest-0.3.1.json',
        privateKeyPem: prodKeys.privateKeyPem,
        keyId: prodKeyId
      })
    )
    badResponses.set(release.descriptorUrl, badDescriptorBytes)
    badResponses.set(
      `${release.descriptorUrl}.sig.json`,
      createDetachedEd25519SignatureFile({
        fileBytes: badDescriptorBytes,
        fileName: 'chatsy-channel-stable.json',
        privateKeyPem: prodKeys.privateKeyPem,
        keyId: prodKeyId
      })
    )
    await expect(
      checkForUpdate({
        currentVersion: '0.2.4',
        channel: 'stable',
        config: {
          baseUrl: BASE_URL,
          rootPolicyUrl: release.rootPolicyUrl,
          channelUrls: { stable: release.descriptorUrl },
          publicKeys: { [prodKeyId]: prodKeys.publicKeyPem },
          keyRoles: { [prodKeyId]: { role: 'prod-primary', channels: ['stable', 'beta'] } },
          rootKeys: rootAuth.rootKeys,
          rootThreshold: 2,
          revokedKeyIds: new Set<string>()
        },
        http: new UpdaterHttpClient({ fetchImpl: createMapFetch(badResponses) }),
        now
      })
    ).rejects.toMatchObject({ code: 'HELPER_ANCHOR_INVALID' })

    // 6. Enrollment rejects revoked version in root policy.
    const revokedRoot = createSignedRootPolicy({
      rootAuthority: rootAuth,
      rootVersion: 2,
      revokedVersions: ['0.3.1'],
      keys: [
        { keyId: prodKeyId, role: 'prod-primary', channels: ['stable', 'beta'], publicKeyPem: prodKeys.publicKeyPem }
      ]
    })
    expect(() =>
      enrollInstalledRelease({
        root: cleanRoot,
        executablePath: path.join(cleanRoot, 'CHATSY STUDIO.exe'),
        rootPolicyBytes: revokedRoot.policyBytes,
        rootPolicySignatureBytes: revokedRoot.signatureBytes,
        anchorBytes: release.anchorBytes,
        anchorSignatureBytes: release.anchorSigBytes,
        authority: helperAuthority,
        now
      })
    ).toThrow(/revoked/i)
  })
})
