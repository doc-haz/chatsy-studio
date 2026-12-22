import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  materializeUpdaterBootstrapBundle,
  packagePortableDistribution,
  parseCandidateArgs
} from '../../../../scripts/chatsy/build-portable-zip.mjs'
import { produceSignedReleaseAnchor } from '../../../../scripts/chatsy/produce-release-anchor.mjs'
import { inspectZipArchive } from '../archive'
import { ALLOWED_DOWNLOAD_HOSTS, type UpdaterFeedConfig } from '../config'
import { PortableUpdaterEngine } from '../engine'
import { enrollFromLocalBootstrap, hasLocalBootstrapBundle } from '../enrollment'
import { verifyHelperBundle, verifyInstalledReleaseAnchor, writeHelperBundle, type HelperAuthority } from '../helper'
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

async function buildDistributionWithBootstrap(options: {
  readonly version: string
  readonly rootVersion?: number
  readonly revokedVersions?: readonly string[]
  readonly candidateLabel?: string | null
  readonly executableBytes?: Buffer
  readonly now: Date
}) {
  const workDir = makeTempDir(`chatsy-g24-01-${options.version}-`)
  const unpackedDir = path.join(workDir, 'win-unpacked')
  const outDir = path.join(workDir, 'dist-internal')
  const files = packageFiles(options.version)
  if (options.executableBytes) files.set('CHATSY STUDIO.exe', options.executableBytes)
  writePackageTree(unpackedDir, files, { withChecksums: true })

  const rootAuth = createTestRootAuthority()
  const prodKeys = createTestKeys()
  const keyId = 'chatsy-lab-prod-1'
  const publishedAt = options.now.toISOString()
  const rootPolicy = createSignedRootPolicy({
    rootAuthority: rootAuth,
    rootVersion: options.rootVersion ?? 1,
    publishedAt,
    expires: new Date(options.now.getTime() + 180 * 24 * 60 * 60 * 1000).toISOString(),
    keys: [{ keyId, role: 'prod-primary', channels: ['stable', 'beta'], publicKeyPem: prodKeys.publicKeyPem }],
    revokedVersions: options.revokedVersions
  })

  // Phase 1: package inner portable tree (with 020-B candidate metadata if label set)
  const inner = await packagePortableDistribution({
    releaseVersion: options.version,
    sourceUnpackedDir: unpackedDir,
    outputDir: outDir,
    channel: 'stable',
    candidateLabel: options.candidateLabel ?? null
  })
  const zipBytes = fs.readFileSync(inner.zipPath)
  const tag = `v${options.version}`
  const zipName = `CHATSY-STUDIO-${options.version}-win-x64-portable.zip`
  const manifestFile = `chatsy-update-manifest-${options.version}.json`
  const manifest = {
    schemaVersion: 2,
    product: 'CHATSY STUDIO',
    channel: 'stable',
    version: options.version,
    releasedAt: publishedAt,
    requiresDataBackup: true,
    criticalFiles: inner.criticalFiles,
    checksumsSignatureUrl: `${BASE_URL}/${tag}/SHA256SUMS.txt.sig.json`,
    installedReleaseUrl: `${BASE_URL}/${tag}/installed-release.json`,
    installedReleaseSignatureUrl: `${BASE_URL}/${tag}/installed-release.json.sig.json`,
    assets: [
      {
        platform: 'windows',
        arch: 'x64',
        kind: 'portable-zip',
        name: inner.zipName,
        url: `${BASE_URL}/${tag}/${inner.zipName}`,
        size: zipBytes.length,
        sha256: sha256Hex(zipBytes),
        sha512: sha512Hex(zipBytes),
        signature: {
          type: 'ed25519-artifact',
          status: 'valid',
          authenticodeStatus: 'unsigned',
          artifactSignatureUrl: `${BASE_URL}/${tag}/${inner.zipName}.sig.json`,
          keyId
        }
      }
    ]
  }
  const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  const manifestSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: manifestBytes,
    fileName: manifestFile,
    privateKeyPem: prodKeys.privateKeyPem,
    keyId
  })
  const checksumsBytes = fs.readFileSync(path.join(unpackedDir, 'SHA256SUMS.txt'))
  const checksumsSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: checksumsBytes,
    fileName: 'SHA256SUMS.txt',
    privateKeyPem: prodKeys.privateKeyPem,
    keyId
  })
  const zipSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: zipBytes,
    fileName: zipName,
    privateKeyPem: prodKeys.privateKeyPem,
    keyId
  })

  // Phase 2: sign anchor + emit non-circular updater-bootstrap/ over the EXACT Phase 1 ZIP (never re-zip).
  const anchorResult = produceSignedReleaseAnchor({
    version: options.version,
    channel: 'stable',
    zipPath: inner.zipPath,
    manifestBytes,
    unpackedDir,
    rootPolicyBytes: rootPolicy.policyBytes,
    rootPolicySignatureBytes: rootPolicy.signatureBytes,
    rootKeys: rootAuth.rootKeys,
    rootThreshold: rootAuth.rootThreshold,
    privateKeyPem: prodKeys.privateKeyPem,
    keyId,
    installedAt: publishedAt,
    now: options.now,
    outDir
  })
  const bootstrapDir = materializeUpdaterBootstrapBundle({
    bootstrapDir: path.join(outDir, 'updater-bootstrap'),
    version: options.version,
    rootPolicyBytes: rootPolicy.policyBytes,
    rootPolicySignatureBytes: rootPolicy.signatureBytes,
    manifestBytes,
    manifestSignatureBytes: manifestSigBytes,
    anchorBytes: anchorResult.anchorBytes,
    anchorSignatureBytes: anchorResult.anchorSigBytes,
    checksumsSignatureBytes: checksumsSigBytes
  })
  const full = { ...inner, anchorResult, bootstrapDir }

  const authority: HelperAuthority = {
    publicKeys: { [keyId]: prodKeys.publicKeyPem },
    keyRoles: { [keyId]: { role: 'prod-primary', channels: ['stable', 'beta'] } },
    rootKeys: rootAuth.rootKeys,
    rootThreshold: rootAuth.rootThreshold,
    revokedKeyIds: [],
    channelPolicies: {
      stable: 'ed25519-only-stable-v1',
      beta: 'require-valid-authenticode',
      dev: 'require-valid-authenticode'
    }
  }

  return {
    workDir,
    unpackedDir,
    outDir,
    full,
    zipSigBytes,
    rootAuth,
    prodKeys,
    keyId,
    authority,
    rootPolicy
  }
}

describe('G24-01 — Non-circular bootstrap enrollment & 020-B packaging merge', () => {
  it('preserves 020-B candidate isolation args and emits non-circular updater-bootstrap/ outside SHA256SUMS.txt', async () => {
    expect(() => parseCandidateArgs(['--candidate-label', 'lab1'])).toThrow(/together/i)
    expect(() => parseCandidateArgs(['--candidate-label', 'bad label!', '--output-dir', '../out'])).toThrow(
      /unsupported/i
    )
    expect(() => parseCandidateArgs(['--candidate-label', 'lab1', '--output-dir', 'dist'])).toThrow(/separate/i)
    expect(parseCandidateArgs(['--candidate-label', 'lab1', '--output-dir', '../chatsy-lab-out']).candidateLabel).toBe(
      'lab1'
    )

    const now = new Date('2026-12-21T12:00:00.000Z')
    const built = await buildDistributionWithBootstrap({
      version: '0.3.1',
      candidateLabel: 'lab-g24',
      now
    })
    expect(fs.existsSync(path.join(built.outDir, 'CANDIDATE-lab-g24-INFO.json'))).toBe(true)
    expect(fs.existsSync(path.join(built.outDir, 'critical-files.json'))).toBe(true)
    expect(fs.existsSync(path.join(built.outDir, 'installed-release.json'))).toBe(true)
    expect(fs.existsSync(path.join(built.outDir, 'installed-release.json.sig.json'))).toBe(true)
    expect(built.full.bootstrapDir).toBeTruthy()
    expect(fs.existsSync(path.join(built.full.bootstrapDir, 'root-policy.json'))).toBe(true)
    expect(fs.existsSync(path.join(built.full.bootstrapDir, 'installed-release.json'))).toBe(true)
    expect(fs.existsSync(path.join(built.full.bootstrapDir, 'chatsy-update-manifest-0.3.1.json'))).toBe(true)
    expect(fs.existsSync(path.join(built.full.bootstrapDir, 'SHA256SUMS.txt.sig.json'))).toBe(true)

    // Non-circular guarantee: updater-bootstrap/ is NEVER inside inner SHA256SUMS.txt or inner ZIP.
    const sumsText = fs.readFileSync(path.join(built.unpackedDir, 'SHA256SUMS.txt'), 'utf8')
    expect(sumsText).not.toContain('updater-bootstrap')
    expect(sumsText).not.toContain('installed-release.json')
    const zipInfo = inspectZipArchive(built.full.zipPath)
    expect(zipInfo.files).toBeGreaterThan(5)
  })

  it('wires enrollFromLocalBootstrap through production code and blocks unauthorized/downgrade/substitution attacks', async () => {
    const now = new Date('2026-12-21T12:00:00.000Z')
    const realExecPath = fs.realpathSync(process.execPath)
    const built = await buildDistributionWithBootstrap({
      version: '0.3.1',
      executableBytes: fs.readFileSync(realExecPath),
      now
    })

    // Confirm production wiring exists in PortableUpdateService.ts and updaterGate.ts (no dead export).
    const serviceSrc = fs.readFileSync('src/main/services/PortableUpdateService.ts', 'utf8')
    const prebootSrc = fs.readFileSync('src/main/core/preboot/updaterGate.ts', 'utf8')
    expect(serviceSrc).toContain('enrollFromLocalBootstrap')
    expect(serviceSrc).toContain('hasLocalBootstrapBundle')
    expect(prebootSrc).toContain('enrollFromLocalBootstrap')
    expect(prebootSrc).toContain('hasLocalBootstrapBundle')

    // Install clean copy with sibling updater-bootstrap/
    const installRoot = makeTempDir('chatsy-g24-install-')
    fs.cpSync(built.unpackedDir, installRoot, { recursive: true })
    fs.cpSync(built.full.bootstrapDir, getUpdaterPaths(installRoot).bootstrapDir, { recursive: true })
    expect(hasLocalBootstrapBundle(installRoot)).toBe(true)

    // Positive enrollment + helper verification pass using real binary.
    const enrolled = enrollFromLocalBootstrap({
      root: installRoot,
      currentVersion: '0.3.1',
      executablePath: realExecPath,
      authority: built.authority,
      now
    })
    expect(enrolled.version).toBe('0.3.1')
    expect(enrolled.alreadyEnrolled).toBe(false)
    expect(() => writeHelperBundle(installRoot, { authority: built.authority, now })).not.toThrow()
    expect(() => verifyHelperBundle(installRoot, { authority: built.authority, now })).not.toThrow()

    // Idempotent re-enrollment succeeds without altering watermark.
    const repeat = enrollFromLocalBootstrap({
      root: installRoot,
      currentVersion: '0.3.1',
      executablePath: realExecPath,
      authority: built.authority,
      now
    })
    expect(repeat.alreadyEnrolled).toBe(true)

    // Version mismatch (running binary claims 0.4.0 while bootstrap is 0.3.1) -> REJECTED.
    expect(() =>
      enrollFromLocalBootstrap({
        root: installRoot,
        currentVersion: '0.4.0',
        executablePath: realExecPath,
        authority: built.authority,
        now
      })
    ).toThrow(/not found|missing|does not match/i)

    // Anchor substitution attack on an already-enrolled root -> REJECTED.
    const otherDist = await buildDistributionWithBootstrap({
      version: '0.3.2',
      executableBytes: fs.readFileSync(realExecPath),
      now
    })
    const subRoot = makeTempDir('chatsy-g24-sub-')
    fs.cpSync(otherDist.unpackedDir, subRoot, { recursive: true })
    fs.cpSync(path.join(installRoot, 'chatsy-data'), path.join(subRoot, 'chatsy-data'), { recursive: true })
    fs.cpSync(otherDist.full.bootstrapDir, getUpdaterPaths(subRoot).bootstrapDir, { recursive: true })
    expect(() =>
      enrollFromLocalBootstrap({
        root: subRoot,
        currentVersion: '0.3.2',
        executablePath: realExecPath,
        authority: otherDist.authority,
        now
      })
    ).toThrow(/already enrolled/i)

    // Tampered SHA256SUMS.txt.sig.json -> REJECTED on fresh root.
    const badCsRoot = makeTempDir('chatsy-g24-badcs-')
    fs.cpSync(built.unpackedDir, badCsRoot, { recursive: true })
    fs.cpSync(built.full.bootstrapDir, getUpdaterPaths(badCsRoot).bootstrapDir, { recursive: true })
    const badSigPath = path.join(getUpdaterPaths(badCsRoot).bootstrapDir, 'SHA256SUMS.txt.sig.json')
    const rogue = createTestKeys()
    fs.writeFileSync(
      badSigPath,
      createDetachedEd25519SignatureFile({
        fileBytes: fs.readFileSync(path.join(badCsRoot, 'SHA256SUMS.txt')),
        fileName: 'SHA256SUMS.txt',
        privateKeyPem: rogue.privateKeyPem,
        keyId: built.keyId
      })
    )
    expect(() =>
      enrollFromLocalBootstrap({
        root: badCsRoot,
        currentVersion: '0.3.1',
        executablePath: realExecPath,
        authority: built.authority,
        now
      })
    ).toThrow(/signature/i)

    // Hardlinked file inside updater-bootstrap/ -> REJECTED.
    const hardlinkRoot = makeTempDir('chatsy-g24-hl-')
    fs.cpSync(built.unpackedDir, hardlinkRoot, { recursive: true })
    fs.cpSync(built.full.bootstrapDir, getUpdaterPaths(hardlinkRoot).bootstrapDir, { recursive: true })
    fs.linkSync(
      path.join(getUpdaterPaths(hardlinkRoot).bootstrapDir, 'installed-release.json'),
      path.join(hardlinkRoot, 'alias-anchor.json')
    )
    expect(() =>
      enrollFromLocalBootstrap({
        root: hardlinkRoot,
        currentVersion: '0.3.1',
        executablePath: realExecPath,
        authority: built.authority,
        now
      })
    ).toThrow(/unsafe/i)

    // Orphan ZIP without detached signature inside updater-bootstrap/ -> REJECTED.
    const orphanZipRoot = makeTempDir('chatsy-g24-zip-')
    fs.cpSync(built.unpackedDir, orphanZipRoot, { recursive: true })
    fs.cpSync(built.full.bootstrapDir, getUpdaterPaths(orphanZipRoot).bootstrapDir, { recursive: true })
    fs.copyFileSync(
      built.full.zipPath,
      path.join(getUpdaterPaths(orphanZipRoot).bootstrapDir, 'CHATSY-STUDIO-0.3.1-win-x64-portable.zip')
    )
    expect(() =>
      enrollFromLocalBootstrap({
        root: orphanZipRoot,
        currentVersion: '0.3.1',
        executablePath: realExecPath,
        authority: built.authority,
        now
      })
    ).toThrow(/both be present/i)

    // Enrolled state remains intact and unmodified by rejected attempts.
    const state = readUpdaterState(installRoot)
    expect(state.status).toBe('ok')
    if (state.status === 'ok') {
      expect(state.state.lastHealthyRelease?.version).toBe('0.3.1')
    }
  }, 60_000)

  it('executes full real-process lifecycle: install A -> enroll -> real helper swap B -> restart -> rollback C', async () => {
    const now = new Date('2026-12-21T12:00:00.000Z')
    const realExecPath = fs.realpathSync(process.execPath)
    const realExecBytes = fs.readFileSync(realExecPath)
    const rootAuth: TestRootAuthority = createTestRootAuthority()
    const prodKeys = createTestKeys()
    const keyId = 'chatsy-lab-os-1'

    const buildWithSharedRoot = async (opts: {
      readonly version: string
      readonly sequence: number
      readonly rootVersion: number
      readonly revokedVersions?: readonly string[]
      readonly executableBytes?: Buffer
    }) => {
      const workDir = makeTempDir(`chatsy-os-pkg-${opts.version}-`)
      const unpackedDir = path.join(workDir, 'win-unpacked')
      const outDir = path.join(workDir, 'dist-internal')
      const files = packageFiles(opts.version)
      if (opts.executableBytes) files.set('CHATSY STUDIO.exe', opts.executableBytes)
      writePackageTree(unpackedDir, files, { withChecksums: true })
      const publishedAt = now.toISOString()
      const rootPolicy = createSignedRootPolicy({
        rootAuthority: rootAuth,
        rootVersion: opts.rootVersion,
        publishedAt,
        expires: new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000).toISOString(),
        keys: [{ keyId, role: 'prod-primary', channels: ['stable', 'beta'], publicKeyPem: prodKeys.publicKeyPem }],
        revokedVersions: opts.revokedVersions
      })
      const inner = await packagePortableDistribution({
        releaseVersion: opts.version,
        sourceUnpackedDir: unpackedDir,
        outputDir: outDir,
        channel: 'stable',
        candidateLabel: `os-${opts.version}`
      })
      const zipBytes = fs.readFileSync(inner.zipPath)
      const tag = `v${opts.version}`
      const manifestFile = `chatsy-update-manifest-${opts.version}.json`
      const descriptorUrl = `${BASE_URL}/chatsy-channel-stable.json`
      const manifestUrl = `${BASE_URL}/${tag}/${manifestFile}`
      const rootPolicyUrl = `${BASE_URL}/root-policy.json`
      const zipSigUrl = `${BASE_URL}/${tag}/${inner.zipName}.sig.json`
      const checksumsSigUrl = `${BASE_URL}/${tag}/SHA256SUMS.txt.sig.json`
      const installedReleaseUrl = `${BASE_URL}/${tag}/installed-release.json`
      const installedReleaseSigUrl = `${installedReleaseUrl}.sig.json`
      const manifest = {
        schemaVersion: 2,
        product: 'CHATSY STUDIO',
        channel: 'stable',
        version: opts.version,
        releasedAt: publishedAt,
        requiresDataBackup: true,
        criticalFiles: inner.criticalFiles,
        checksumsSignatureUrl: checksumsSigUrl,
        installedReleaseUrl,
        installedReleaseSignatureUrl: installedReleaseSigUrl,
        assets: [
          {
            platform: 'windows',
            arch: 'x64',
            kind: 'portable-zip',
            name: inner.zipName.replace(`-os-${opts.version}-INTERNAL-CANDIDATE`, ''),
            url: `${BASE_URL}/${tag}/${inner.zipName.replace(`-os-${opts.version}-INTERNAL-CANDIDATE`, '')}`,
            size: zipBytes.length,
            sha256: sha256Hex(zipBytes),
            sha512: sha512Hex(zipBytes),
            signature: {
              type: 'ed25519-artifact',
              status: 'valid',
              authenticodeStatus: 'unsigned',
              artifactSignatureUrl: `${BASE_URL}/${tag}/${inner.zipName.replace(`-os-${opts.version}-INTERNAL-CANDIDATE`, '')}.sig.json`,
              keyId
            }
          }
        ]
      }
      // Match canonical asset filename for updater feed while preserving candidate ZIP output.
      const canonicalZipName = `CHATSY-STUDIO-${opts.version}-win-x64-portable.zip`
      const canonicalZipPath = path.join(outDir, canonicalZipName)
      fs.copyFileSync(inner.zipPath, canonicalZipPath)
      const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
      const manifestSigBytes = createDetachedEd25519SignatureFile({
        fileBytes: manifestBytes,
        fileName: manifestFile,
        privateKeyPem: prodKeys.privateKeyPem,
        keyId
      })
      const zipSigBytes = createDetachedEd25519SignatureFile({
        fileBytes: zipBytes,
        fileName: canonicalZipName,
        privateKeyPem: prodKeys.privateKeyPem,
        keyId
      })
      const checksumsSigBytes = createDetachedEd25519SignatureFile({
        fileBytes: fs.readFileSync(path.join(unpackedDir, 'SHA256SUMS.txt')),
        fileName: 'SHA256SUMS.txt',
        privateKeyPem: prodKeys.privateKeyPem,
        keyId
      })
      const anchorResult = produceSignedReleaseAnchor({
        version: opts.version,
        channel: 'stable',
        zipPath: canonicalZipPath,
        manifestBytes,
        unpackedDir,
        rootPolicyBytes: rootPolicy.policyBytes,
        rootPolicySignatureBytes: rootPolicy.signatureBytes,
        rootKeys: rootAuth.rootKeys,
        rootThreshold: 2,
        privateKeyPem: prodKeys.privateKeyPem,
        keyId,
        installedAt: publishedAt,
        now,
        outDir
      })
      const bootstrapDir = materializeUpdaterBootstrapBundle({
        bootstrapDir: path.join(outDir, 'updater-bootstrap'),
        version: opts.version,
        rootPolicyBytes: rootPolicy.policyBytes,
        rootPolicySignatureBytes: rootPolicy.signatureBytes,
        manifestBytes,
        manifestSignatureBytes: manifestSigBytes,
        anchorBytes: anchorResult.anchorBytes,
        anchorSignatureBytes: anchorResult.anchorSigBytes,
        checksumsSignatureBytes: checksumsSigBytes
      })
      const descriptor = {
        schemaVersion: 2,
        product: 'CHATSY STUDIO',
        channel: 'stable',
        sequence: opts.sequence,
        publishedAt,
        expires: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        latestVersion: opts.version,
        releaseTag: tag,
        manifestFile,
        manifestSha256: sha256Hex(manifestBytes),
        manifestUrl,
        manifestSignatureUrl: `${manifestUrl}.sig.json`
      }
      const descriptorBytes = Buffer.from(`${JSON.stringify(descriptor, null, 2)}\n`, 'utf8')
      const descriptorSigBytes = createDetachedEd25519SignatureFile({
        fileBytes: descriptorBytes,
        fileName: 'chatsy-channel-stable.json',
        privateKeyPem: prodKeys.privateKeyPem,
        keyId
      })
      const responses = new Map<string, Buffer>([
        [rootPolicyUrl, rootPolicy.policyBytes],
        [`${rootPolicyUrl}.sig.json`, rootPolicy.signatureBytes],
        [descriptorUrl, descriptorBytes],
        [`${descriptorUrl}.sig.json`, descriptorSigBytes],
        [manifestUrl, manifestBytes],
        [`${manifestUrl}.sig.json`, manifestSigBytes],
        [`${BASE_URL}/${tag}/${canonicalZipName}`, zipBytes],
        [`${BASE_URL}/${tag}/${canonicalZipName}.sig.json`, zipSigBytes],
        [checksumsSigUrl, checksumsSigBytes],
        [installedReleaseUrl, anchorResult.anchorBytes],
        [installedReleaseSigUrl, anchorResult.anchorSigBytes],
        [zipSigUrl, zipSigBytes]
      ])
      return {
        unpackedDir,
        bootstrapDir,
        manifestSha256: sha256Hex(manifestBytes),
        descriptorUrl,
        rootPolicyUrl,
        responses
      }
    }

    const authority: HelperAuthority = {
      publicKeys: { [keyId]: prodKeys.publicKeyPem },
      keyRoles: { [keyId]: { role: 'prod-primary', channels: ['stable', 'beta'] } },
      rootKeys: rootAuth.rootKeys,
      rootThreshold: 2,
      revokedKeyIds: [],
      channelPolicies: {
        stable: 'ed25519-only-stable-v1',
        beta: 'require-valid-authenticode',
        dev: 'require-valid-authenticode'
      }
    }

    const feedConfig = (pkg: { rootPolicyUrl: string; descriptorUrl: string }): UpdaterFeedConfig => ({
      baseUrl: BASE_URL,
      rootPolicyUrl: pkg.rootPolicyUrl,
      channelUrls: { stable: pkg.descriptorUrl },
      allowedHosts: ALLOWED_DOWNLOAD_HOSTS,
      publicKeys: { [keyId]: prodKeys.publicKeyPem },
      keyRoles: { [keyId]: { role: 'prod-primary', channels: ['stable', 'beta'] } },
      rootKeys: rootAuth.rootKeys,
      rootThreshold: 2,
      revokedKeyIds: new Set<string>(),
      channelPolicies: {
        stable: 'ed25519-only-stable-v1',
        beta: 'require-valid-authenticode',
        dev: 'require-valid-authenticode'
      }
    })

    // A (0.3.1) -> clean install -> enroll from real updater-bootstrap/ -> real helper bundle
    const pkgA = await buildWithSharedRoot({
      version: '0.3.1',
      sequence: 1,
      rootVersion: 1,
      executableBytes: realExecBytes
    })
    const installRoot = makeTempDir('chatsy-os-root-')
    fs.cpSync(pkgA.unpackedDir, installRoot, { recursive: true })
    fs.cpSync(pkgA.bootstrapDir, getUpdaterPaths(installRoot).bootstrapDir, { recursive: true })

    enrollFromLocalBootstrap({
      root: installRoot,
      currentVersion: '0.3.1',
      executablePath: realExecPath,
      authority,
      now
    })
    const userNote = path.join(installRoot, 'chatsy-data', 'user-notes', 'synthetic.txt')
    fs.mkdirSync(path.dirname(userNote), { recursive: true })
    fs.writeFileSync(userNote, 'LAB-SYNTHETIC-DATA-INTACT', 'utf8')

    // Helper runner invokes the real bundled helper script in a REAL separate OS process.
    const runHelperOsProcess = (
      bundle: ReturnType<typeof writeHelperBundle>,
      txId: string,
      healthStatus: 'ok' | 'failed',
      expectedVersion: string
    ) =>
      new Promise<{ code: number | null; stderr: string }>((resolve, reject) => {
        const driverPath = path.join(makeTempDir('chatsy-os-drv-'), 'driver.cjs')
        const driver = `
          const { spawn } = require('node:child_process')
          const fs = require('node:fs')
          const path = require('node:path')
          const helper = require(${JSON.stringify(bundle.helperScript)})
          helper.runApply({
            root: ${JSON.stringify(installRoot)},
            transactionId: ${JSON.stringify(txId)},
            healthTimeoutMs: 5000,
            spawnApplication: (root) => {
              const appScript = path.join(root, 'chatsy-data', 'updates', 'lab-app-boot.cjs')
              fs.writeFileSync(appScript, ${JSON.stringify(
                `const fs = require('node:fs'); const path = require('node:path'); const d = path.join(process.argv[2], 'chatsy-data', 'updates', 'health'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, process.argv[3] + '.json'), JSON.stringify({ schemaVersion: 1, transactionId: process.argv[3], version: process.argv[4], status: process.argv[5], checkedAt: new Date().toISOString() })); process.exit(process.argv[5] === 'ok' ? 0 : 1);`
              )})
              return spawn(process.execPath, [appScript, root, ${JSON.stringify(txId)}, ${JSON.stringify(expectedVersion)}, ${JSON.stringify(healthStatus)}], { stdio: 'ignore' })
            }
          }).then(
            (res) => { process.stdout.write(JSON.stringify(res)); process.exit(0) },
            (err) => { process.stderr.write(String(err && err.stack || err)); process.exit(1) }
          )
        `
        fs.writeFileSync(driverPath, driver, 'utf8')
        let stderr = ''
        const child = spawn(bundle.helperExe, [driverPath], {
          cwd: bundle.helperDir,
          env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
          stdio: ['ignore', 'pipe', 'pipe']
        })
        child.stderr.on('data', (chunk) => {
          stderr += String(chunk)
        })
        child.on('error', reject)
        child.on('exit', (code) => resolve({ code, stderr }))
      })

    // B (0.4.0) -> stage -> spawn real OS helper + real OS app boot -> commit & rotate anchor
    const pkgB = await buildWithSharedRoot({ version: '0.4.0', sequence: 2, rootVersion: 1 })
    const engineA = new PortableUpdaterEngine({
      root: installRoot,
      currentVersion: '0.3.1',
      enabled: true,
      platform: 'win32',
      arch: 'x64',
      feedConfigProvider: () => feedConfig(pkgB),
      http: new UpdaterHttpClient({ fetchImpl: createMapFetch(pkgB.responses), allowedHosts: ALLOWED_DOWNLOAD_HOSTS }),
      authenticodeVerifier: async () => 'unsigned',
      freeBytesProvider: () => 20 * 1024 * 1024 * 1024,
      now: () => new Date()
    })
    expect((await engineA.checkForUpdates()).phase).toBe('available')
    expect((await engineA.downloadUpdate('0.4.0')).phase).toBe('staged')
    const bundleB = writeHelperBundle(installRoot, { authority })
    const instB = await engineA.installUpdate()
    expect(instB.started).toBe(true)

    const resB = await runHelperOsProcess(bundleB, instB.transactionId!, 'ok', '0.4.0')
    expect(resB.code, resB.stderr).toBe(0)
    expect(
      verifyInstalledReleaseAnchor(installRoot, authority, path.join(installRoot, 'CHATSY STUDIO.exe')).version
    ).toBe('0.4.0')

    // C (0.5.0, rootVersion=2, revokedVersions=['0.3.2']) -> real OS helper -> app exits failed -> rollback to B
    const pkgC = await buildWithSharedRoot({
      version: '0.5.0',
      sequence: 3,
      rootVersion: 2,
      revokedVersions: ['0.3.2']
    })
    const engineB = new PortableUpdaterEngine({
      root: installRoot,
      currentVersion: '0.4.0',
      enabled: true,
      platform: 'win32',
      arch: 'x64',
      feedConfigProvider: () => feedConfig(pkgC),
      http: new UpdaterHttpClient({ fetchImpl: createMapFetch(pkgC.responses), allowedHosts: ALLOWED_DOWNLOAD_HOSTS }),
      authenticodeVerifier: async () => 'unsigned',
      freeBytesProvider: () => 20 * 1024 * 1024 * 1024,
      now: () => new Date()
    })
    expect((await engineB.checkForUpdates()).phase).toBe('available')
    expect((await engineB.downloadUpdate('0.5.0')).phase).toBe('staged')
    const instC = await engineB.installUpdate()
    expect(instC.started).toBe(true)

    const resC = await runHelperOsProcess(bundleB, instC.transactionId!, 'failed', '0.5.0')
    expect(resC.code, resC.stderr).toBe(0)

    const finalState = readUpdaterState(installRoot)
    expect(finalState.status).toBe('ok')
    if (finalState.status !== 'ok') throw new Error('missing state')
    expect(finalState.state.currentVersion).toBe('0.4.0')
    expect(finalState.state.lastHealthyRelease?.version).toBe('0.4.0')
    expect(finalState.state.rootVersion).toBe(2)
    expect(finalState.state.revokedVersions).toContain('0.3.2')
    expect(
      verifyInstalledReleaseAnchor(installRoot, authority, path.join(installRoot, 'CHATSY STUDIO.exe')).version
    ).toBe('0.4.0')
    expect(fs.readFileSync(userNote, 'utf8')).toBe('LAB-SYNTHETIC-DATA-INTACT')
  }, 90_000)
})
