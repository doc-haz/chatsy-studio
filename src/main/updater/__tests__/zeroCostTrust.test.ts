import { createHash, sign } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  NORMATIVE_CRITICAL_FILES,
  channelDescriptorV2Schema,
  rootPolicySchema,
  updateManifestV2Schema,
  type UpdateAsset
} from '@shared/updater/contracts'
import type { AuthenticodePolicy } from '@shared/updater/types'

import { evaluateAuthenticodePolicy } from '../authenticode'
import {
  ALLOWED_DOWNLOAD_HOSTS,
  CHANNEL_AUTHENTICODE_POLICIES,
  PINNED_RELEASE_PUBLIC_KEYS,
  PINNED_ROOT_KEYS,
  ROOT_SIGNATURE_THRESHOLD,
  WINDOWS_STABLE_AUTHENTICODE_POLICY,
  descriptorUrlForChannel,
  resolveUpdaterFeedConfig,
  type UpdaterFeedConfig
} from '../config'
import { PortableUpdaterEngine } from '../engine'
import { UpdaterError } from '../errors'
import { checkForUpdate } from '../feed'
import { verifyInstalledReleaseAnchor, writeHelperBundle, type HelperAuthority } from '../helper'
import { UPDATER_USER_AGENT, UpdaterHttpClient } from '../network'
import { createDetachedEd25519SignatureFile } from '../signature'
import {
  assertClockNotRolledBack,
  assertDescriptorFreshnessAndSequence,
  confirmHealthyInstallation,
  readUpdaterState,
  recordCommittedTransaction,
  recordRootPolicyState
} from '../state'
import {
  assertKeyAuthorizedForRoleAndChannel,
  extractDelegatedReleaseAuthority,
  mergePersistentRevocations,
  verifyRootPolicy
} from '../trustPolicy'
import {
  checksumFileContent,
  createMapFetch,
  createSignedRootPolicy,
  createTestKeys,
  createTestRelease,
  createTestRootAuthority,
  packageFiles,
  portableFilesToZip,
  sha256Hex,
  sha512Hex,
  writeInstalledReleaseAnchorFixture,
  writePackageTree
} from './fixtures'

const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

function signMultiEd25519(
  fileBytes: Buffer,
  fileName: string,
  signers: ReadonlyArray<{
    readonly keyId: string
    readonly privateKeyObject: ReturnType<typeof createTestKeys>['privateKeyObject']
  }>
): Buffer {
  return Buffer.from(
    `${JSON.stringify(
      {
        schemaVersion: 1,
        algorithm: 'ed25519',
        file: fileName,
        sha256: createHash('sha256').update(fileBytes).digest('hex'),
        signatures: signers.map((s) => ({
          keyId: s.keyId,
          signature: sign(null, fileBytes, s.privateKeyObject).toString('base64')
        }))
      },
      null,
      2
    )}\n`,
    'utf8'
  )
}

function buildV2ReleaseFixture(options: {
  readonly version: string
  readonly channel: 'stable' | 'beta' | 'dev'
  readonly sequence?: number
  readonly publishedAt?: string
  readonly expires?: string
  readonly authenticodeStatus?: 'valid' | 'unsigned'
  readonly baseUrl?: string
  readonly keyId?: string
  readonly keys?: ReturnType<typeof createTestKeys>
  readonly revokedVersions?: readonly string[]
  readonly criticalFilesOverride?: Array<{ path: string; sha256: string; size: number }>
  readonly withChecksumsSig?: boolean
}) {
  const keys = options.keys ?? createTestKeys()
  const keyId = options.keyId ?? (options.channel === 'dev' ? 'chatsy-test-dev-1' : 'chatsy-test-prod-1')
  const baseUrl = options.baseUrl ?? 'https://doc-haz.github.io/chatsy-studio/channels'
  const assetBaseUrl = 'https://github.com/doc-haz/chatsy-studio/releases/download'
  const tag = `v${options.version}`
  const files = packageFiles(options.version)
  const checksummed = new Map(files)
  checksummed.set('SHA256SUMS.txt', checksumFileContent(checksummed))
  const zipBytes = portableFilesToZip(checksummed)
  const assetName = `CHATSY-STUDIO-${options.version}-win-x64-portable.zip`
  const assetUrl = `${assetBaseUrl}/${tag}/${assetName}`
  const zipSigUrl = `${assetUrl}.sig.json`
  const manifestFile = `chatsy-update-manifest-${options.version}.json`
  const manifestUrl = `${assetBaseUrl}/${tag}/${manifestFile}`
  const manifestSigUrl = `${manifestUrl}.sig.json`
  const checksumsSigUrl = `${assetBaseUrl}/${tag}/SHA256SUMS.txt.sig.json`
  const descriptorFile = `chatsy-channel-${options.channel}.json`
  const descriptorUrl = `${baseUrl}/${options.channel}/${descriptorFile}`
  const descriptorSigUrl = `${descriptorUrl}.sig.json`

  const criticalFiles =
    options.criticalFilesOverride ??
    NORMATIVE_CRITICAL_FILES.map((rel) => {
      const data = checksummed.get(rel)!
      return { path: rel, sha256: sha256Hex(data), size: data.length }
    })

  const manifest = {
    schemaVersion: 2 as const,
    product: 'CHATSY STUDIO' as const,
    channel: options.channel,
    version: options.version,
    releasedAt: options.publishedAt ?? '2026-12-21T12:00:00.000Z',
    requiresDataBackup: true,
    criticalFiles,
    ...(options.withChecksumsSig !== false ? { checksumsSignatureUrl: checksumsSigUrl } : {}),
    assets: [
      {
        platform: 'windows' as const,
        arch: 'x64' as const,
        kind: 'portable-zip' as const,
        name: assetName,
        url: assetUrl,
        size: zipBytes.length,
        sha256: sha256Hex(zipBytes),
        sha512: sha512Hex(zipBytes),
        signature: {
          type: 'ed25519-artifact' as const,
          status: 'valid' as const,
          authenticodeStatus: options.authenticodeStatus ?? 'unsigned',
          artifactSignatureUrl: zipSigUrl,
          keyId
        }
      }
    ]
  }
  const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  const manifestSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: manifestBytes,
    fileName: manifestFile,
    privateKeyPem: keys.privateKeyPem,
    keyId
  })
  const zipSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: zipBytes,
    fileName: assetName,
    privateKeyPem: keys.privateKeyPem,
    keyId
  })
  const checksumsBytes = checksummed.get('SHA256SUMS.txt')!
  const checksumsSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: checksumsBytes,
    fileName: 'SHA256SUMS.txt',
    privateKeyPem: keys.privateKeyPem,
    keyId
  })

  const descriptor = {
    schemaVersion: 2 as const,
    product: 'CHATSY STUDIO' as const,
    channel: options.channel,
    sequence: options.sequence ?? 1,
    publishedAt: options.publishedAt ?? '2026-12-21T12:00:00.000Z',
    expires: options.expires ?? '2027-01-20T12:00:00.000Z',
    latestVersion: options.version,
    releaseTag: tag,
    manifestFile,
    manifestSha256: sha256Hex(manifestBytes),
    manifestUrl,
    manifestSignatureUrl: manifestSigUrl,
    ...(options.revokedVersions ? { revokedVersions: [...options.revokedVersions] } : {})
  }
  const descriptorBytes = Buffer.from(`${JSON.stringify(descriptor, null, 2)}\n`, 'utf8')
  const descriptorSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: descriptorBytes,
    fileName: descriptorFile,
    privateKeyPem: keys.privateKeyPem,
    keyId
  })

  const responses = new Map<string, Buffer>([
    [descriptorUrl, descriptorBytes],
    [descriptorSigUrl, descriptorSigBytes],
    [manifestUrl, manifestBytes],
    [manifestSigUrl, manifestSigBytes],
    [assetUrl, zipBytes],
    [zipSigUrl, zipSigBytes],
    [checksumsSigUrl, checksumsSigBytes]
  ])

  return {
    keys,
    keyId,
    files: checksummed,
    zipBytes,
    zipSigBytes,
    checksumsSigBytes,
    manifest,
    manifestBytes,
    manifestSigBytes,
    descriptor,
    descriptorBytes,
    descriptorSigBytes,
    descriptorUrl,
    descriptorSigUrl,
    manifestUrl,
    manifestSigUrl,
    assetUrl,
    zipSigUrl,
    checksumsSigUrl,
    responses
  }
}

describe('MISSION 024-D — Zero-cost updater security controls (ZCU-01..10, PT-CC01..10)', () => {
  it('keeps production defaults safe: empty pinned keys, require-valid-authenticode, 2-of-3 root threshold', () => {
    expect(WINDOWS_STABLE_AUTHENTICODE_POLICY).toBe('require-valid-authenticode')
    expect(CHANNEL_AUTHENTICODE_POLICIES.stable).toBe('require-valid-authenticode')
    expect(ROOT_SIGNATURE_THRESHOLD).toBe(2)
    expect(Object.keys(PINNED_ROOT_KEYS)).toHaveLength(0)
    expect(Object.keys(PINNED_RELEASE_PUBLIC_KEYS)).toHaveLength(0)
    const config = resolveUpdaterFeedConfig()
    expect(descriptorUrlForChannel('stable', config)).toContain('doc-haz.github.io')
    expect(descriptorUrlForChannel('beta', config)).toContain('/beta/chatsy-channel-beta.json')
    expect(descriptorUrlForChannel('dev', config)).toContain('/dev/chatsy-channel-dev.json')
    expect(UPDATER_USER_AGENT).not.toContain('0.3.0')
  })

  it('PT-CC08 / ZCU-01 / E2E-23..24: enforces complete compiled Authenticode decision matrix', () => {
    const makeAsset = (
      type: UpdateAsset['signature']['type'],
      status: UpdateAsset['signature']['status'],
      authenticodeStatus?: 'valid' | 'unsigned'
    ): UpdateAsset => ({
      platform: 'windows',
      arch: 'x64',
      kind: 'portable-zip',
      name: 'CHATSY-STUDIO-1.0.0-win-x64-portable.zip',
      url: 'https://github.com/doc-haz/chatsy-studio/releases/download/v1.0.0/CHATSY-STUDIO-1.0.0-win-x64-portable.zip',
      size: 100,
      sha256: 'a'.repeat(64),
      sha512: 'b'.repeat(128),
      signature: {
        type,
        status,
        ...(authenticodeStatus ? { authenticodeStatus } : {}),
        ...(type === 'ed25519-artifact'
          ? {
              artifactSignatureUrl:
                'https://github.com/doc-haz/chatsy-studio/releases/download/v1.0.0/CHATSY-STUDIO-1.0.0-win-x64-portable.zip.sig.json'
            }
          : {})
      }
    })

    const strict: AuthenticodePolicy = 'require-valid-authenticode'
    const zeroCost: AuthenticodePolicy = 'ed25519-only-stable-v1'

    // Valid + Valid accepted under both policies
    expect(
      evaluateAuthenticodePolicy({
        channel: 'stable',
        platform: 'windows',
        policy: strict,
        actual: 'valid',
        asset: makeAsset('ed25519-artifact', 'valid', 'valid'),
        isV2Manifest: true
      })
    ).toBe('valid')
    expect(
      evaluateAuthenticodePolicy({
        channel: 'stable',
        platform: 'windows',
        policy: zeroCost,
        actual: 'valid',
        asset: makeAsset('ed25519-artifact', 'valid', 'valid'),
        isV2Manifest: true
      })
    ).toBe('valid')

    // Unsigned + Unsigned: rejected under default strict policy, accepted under compiled ed25519-only-stable-v1
    expect(() =>
      evaluateAuthenticodePolicy({
        channel: 'stable',
        platform: 'windows',
        policy: strict,
        actual: 'unsigned',
        asset: makeAsset('ed25519-artifact', 'valid', 'unsigned'),
        isV2Manifest: true
      })
    ).toThrow(UpdaterError)
    expect(
      evaluateAuthenticodePolicy({
        channel: 'stable',
        platform: 'windows',
        policy: zeroCost,
        actual: 'unsigned',
        asset: makeAsset('ed25519-artifact', 'valid', 'unsigned'),
        isV2Manifest: true
      })
    ).toBe('unsigned')

    // Inconsistent declarations ALWAYS rejected
    expect(() =>
      evaluateAuthenticodePolicy({
        channel: 'stable',
        platform: 'windows',
        policy: zeroCost,
        actual: 'unsigned',
        asset: makeAsset('ed25519-artifact', 'valid', 'valid'),
        isV2Manifest: true
      })
    ).toThrow(UpdaterError)
    expect(() =>
      evaluateAuthenticodePolicy({
        channel: 'stable',
        platform: 'windows',
        policy: zeroCost,
        actual: 'valid',
        asset: makeAsset('ed25519-artifact', 'valid', 'unsigned'),
        isV2Manifest: true
      })
    ).toThrow(UpdaterError)

    // `invalid` and `unavailable` NEVER treated as `unsigned` under ANY policy or channel
    for (const policy of [strict, zeroCost]) {
      for (const actual of ['invalid', 'unavailable'] as const) {
        for (const channel of ['stable', 'beta', 'dev'] as const) {
          expect(() =>
            evaluateAuthenticodePolicy({
              channel,
              platform: 'windows',
              policy,
              actual,
              asset: makeAsset('ed25519-artifact', 'valid', 'unsigned'),
              isV2Manifest: true
            })
          ).toThrow(UpdaterError)
        }
      }
    }

    // `signature.type: "none"` ALWAYS rejected on Stable / v2
    expect(() =>
      evaluateAuthenticodePolicy({
        channel: 'stable',
        platform: 'windows',
        policy: zeroCost,
        actual: 'unsigned',
        asset: makeAsset('none', 'unsigned'),
        isV2Manifest: true
      })
    ).toThrow(UpdaterError)
  })

  it('PT-CC03 / ZCU-02 / E2E-25: enforces 2-of-3 offline root threshold, delegation roles and persistent revocations', () => {
    const root1 = createTestKeys()
    const root2 = createTestKeys()
    const root3 = createTestKeys()
    const primary = createTestKeys()
    const devKey = createTestKeys()

    const pinnedRootKeys = {
      'chatsy-root-1': root1.publicKeyPem,
      'chatsy-root-2': root2.publicKeyPem,
      'chatsy-root-3': root3.publicKeyPem
    }

    const rootPolicyObj = {
      schemaVersion: 1 as const,
      product: 'CHATSY STUDIO' as const,
      rootVersion: 2,
      issuedAt: '2026-12-21T00:00:00.000Z',
      expires: '2027-12-21T00:00:00.000Z',
      minimumRootVersion: 1,
      threshold: 2,
      keys: [
        {
          keyId: 'chatsy-prod-primary-1',
          role: 'prod-primary' as const,
          publicKeyPem: primary.publicKeyPem,
          channels: ['stable', 'beta'] as const
        },
        {
          keyId: 'chatsy-dev-internal-1',
          role: 'dev-internal' as const,
          publicKeyPem: devKey.publicKeyPem,
          channels: ['dev'] as const
        }
      ],
      revokedKeyIds: ['chatsy-old-compromised'],
      revokedVersions: ['0.3.2']
    }
    expect(rootPolicySchema.safeParse(rootPolicyObj).success).toBe(true)
    const policyBytes = Buffer.from(`${JSON.stringify(rootPolicyObj, null, 2)}\n`, 'utf8')

    // 1-of-3 signature MUST fail
    const oneSig = signMultiEd25519(policyBytes, 'root-policy.json', [
      { keyId: 'chatsy-root-1', privateKeyObject: root1.privateKeyObject }
    ])
    expect(() =>
      verifyRootPolicy({
        policyBytes,
        signatureBytes: oneSig,
        pinnedRootKeys,
        requiredThreshold: 2,
        now: new Date('2026-12-21T12:00:00.000Z')
      })
    ).toThrow(/threshold|signatures/i)

    // 2-of-3 distinct signatures MUST pass
    const twoSigs = signMultiEd25519(policyBytes, 'root-policy.json', [
      { keyId: 'chatsy-root-1', privateKeyObject: root1.privateKeyObject },
      { keyId: 'chatsy-root-3', privateKeyObject: root3.privateKeyObject }
    ])
    const verified = verifyRootPolicy({
      policyBytes,
      signatureBytes: twoSigs,
      pinnedRootKeys,
      requiredThreshold: 2,
      now: new Date('2026-12-21T12:00:00.000Z')
    })
    expect(verified.validSignerKeyIds).toEqual(['chatsy-root-1', 'chatsy-root-3'])

    // Root version regression MUST fail
    expect(() =>
      verifyRootPolicy({
        policyBytes,
        signatureBytes: twoSigs,
        pinnedRootKeys,
        requiredThreshold: 2,
        currentRootVersion: 3,
        now: new Date('2026-12-21T12:00:00.000Z')
      })
    ).toThrow(/older/i)

    // Delegated authority keeps dev-internal out of stable
    const delegated = extractDelegatedReleaseAuthority({
      rootPolicy: verified.policy,
      compiledRevokedKeyIds: [],
      persistedRevokedKeyIds: ['chatsy-persisted-revoked'],
      now: new Date('2026-12-21T12:00:00.000Z')
    })
    expect(() =>
      assertKeyAuthorizedForRoleAndChannel({
        keyId: 'chatsy-dev-internal-1',
        expectedRole: 'prod-primary',
        channel: 'stable',
        keyRoles: delegated.keyRoles
      })
    ).toThrow(UpdaterError)

    // Persistent revocations survive even when a primary descriptor tries to omit them
    const merged = mergePersistentRevocations({
      compiledRevokedKeyIds: ['compiled-rev'],
      persistedRevokedKeyIds: ['chatsy-old-compromised'],
      rootPolicyRevokedKeyIds: verified.policy.revokedKeyIds
    })
    expect(merged.has('chatsy-old-compromised')).toBe(true)
    expect(merged.has('compiled-rev')).toBe(true)

    // Primary descriptor schema rejects `revokedKeyIds` injection
    const badDescriptor = {
      schemaVersion: 2,
      product: 'CHATSY STUDIO',
      channel: 'stable',
      sequence: 5,
      publishedAt: '2026-12-21T12:00:00.000Z',
      expires: '2027-01-20T12:00:00.000Z',
      latestVersion: '0.4.0',
      releaseTag: 'v0.4.0',
      manifestFile: 'chatsy-update-manifest-0.4.0.json',
      manifestSha256: 'a'.repeat(64),
      manifestUrl:
        'https://github.com/doc-haz/chatsy-studio/releases/download/v0.4.0/chatsy-update-manifest-0.4.0.json',
      manifestSignatureUrl:
        'https://github.com/doc-haz/chatsy-studio/releases/download/v0.4.0/chatsy-update-manifest-0.4.0.json.sig.json',
      revokedKeyIds: []
    }
    expect(channelDescriptorV2Schema.safeParse(badDescriptor).success).toBe(false)
  })

  it('PT-CC04 / ZCU-04 / E2E-27: enforces sequence watermark, expires anti-freeze, clock rollback and root persistence', () => {
    const root = makeTempDir('chatsy-zcu04-')
    confirmHealthyInstallation(root, '0.3.1', { now: new Date('2026-12-21T12:00:00.000Z') })
    recordRootPolicyState(root, {
      rootVersion: 2,
      revokedKeyIds: ['chatsy-compromised-key'],
      revokedVersions: ['0.3.2'],
      now: new Date('2026-12-21T12:00:00.000Z')
    })
    const state = readUpdaterState(root)
    expect(state.status).toBe('ok')
    if (state.status !== 'ok') return

    // Clock rollback detected
    expect(() =>
      assertClockNotRolledBack(
        { ...state.state, lastSeenAt: '2026-12-22T12:00:00.000Z' },
        new Date('2026-12-21T12:00:00.000Z')
      )
    ).toThrow(/behind recorded high-water/i)

    // Expired metadata rejected (even for manual checks)
    expect(() =>
      assertDescriptorFreshnessAndSequence({
        state: state.state,
        channel: 'stable',
        version: '0.4.0',
        sequence: 2,
        expires: '2026-12-20T00:00:00.000Z',
        now: new Date('2026-12-21T12:00:00.000Z')
      })
    ).toThrow(/expired/i)

    // Revoked version rejected
    expect(() =>
      assertDescriptorFreshnessAndSequence({
        state: state.state,
        channel: 'stable',
        version: '0.3.2',
        sequence: 2,
        expires: '2027-01-20T00:00:00.000Z',
        now: new Date('2026-12-21T12:00:00.000Z')
      })
    ).toThrow(/revoked/i)

    // Sequence replay rejected
    expect(() =>
      assertDescriptorFreshnessAndSequence({
        state: { ...state.state, maxChannelSequence: { stable: 5 } },
        channel: 'stable',
        version: '0.4.0',
        sequence: 5,
        expires: '2027-01-20T00:00:00.000Z',
        now: new Date('2026-12-21T12:00:00.000Z')
      })
    ).toThrow(/sequence/i)
  })

  it('PT-CC05 / ZCU-03 / E2E-26: anchors running executable against signed installed-release.json (never unsigned JSON)', () => {
    const root = makeTempDir('chatsy-zcu03-')
    const updatesDir = path.join(root, 'chatsy-data', 'updates')
    fs.mkdirSync(updatesDir, { recursive: true })
    const fakeExe = path.join(root, 'CHATSY STUDIO.exe')
    fs.writeFileSync(fakeExe, 'authentic-exe-v0.3.1')
    const keys = createTestKeys()
    const keyId = 'chatsy-test-prod-1'
    const rootAuth = createTestRootAuthority()
    const rootPolicy = createSignedRootPolicy({
      rootAuthority: rootAuth,
      rootVersion: 1,
      keys: [{ keyId, role: 'prod-primary', channels: ['stable', 'beta'], publicKeyPem: keys.publicKeyPem }]
    })

    const authority: HelperAuthority = {
      publicKeys: { [keyId]: keys.publicKeyPem },
      revokedKeyIds: [],
      keyRoles: { [keyId]: { role: 'prod-primary', channels: ['stable', 'beta'] } },
      rootKeys: rootAuth.rootKeys,
      rootThreshold: rootAuth.rootThreshold
    }

    confirmHealthyInstallation(root, '0.3.0')
    recordCommittedTransaction(root, {
      schemaVersion: 1,
      transactionId: 'tx-anchor-0001',
      phase: 'committed',
      fromVersion: '0.3.0',
      toVersion: '0.3.1',
      channel: 'stable',
      createdAt: '2026-12-21T10:00:00.000Z',
      updatedAt: '2026-12-21T10:05:00.000Z',
      artifactName: 'CHATSY-STUDIO-0.3.1-win-x64-portable.zip',
      artifactSize: 1000,
      artifactSha256: 'c'.repeat(64),
      artifactSha512: 'd'.repeat(128),
      manifestSha256: 'e'.repeat(64),
      descriptorSequence: 3,
      requiresDataBackup: true,
      pendingDataMigrations: false,
      migrationStarted: false
    })

    const anchor = {
      schemaVersion: 1,
      product: 'CHATSY STUDIO',
      version: '0.3.1',
      channel: 'stable',
      manifestSha256: 'e'.repeat(64),
      artifactSha256: 'c'.repeat(64),
      criticalFiles: NORMATIVE_CRITICAL_FILES.map((rel) => ({
        path: rel,
        sha256: rel === 'CHATSY STUDIO.exe' ? sha256Hex('authentic-exe-v0.3.1') : 'f'.repeat(64),
        size: rel === 'CHATSY STUDIO.exe' ? Buffer.byteLength('authentic-exe-v0.3.1') : 10
      })),
      installedAt: '2026-12-21T10:05:00.000Z'
    }
    writeInstalledReleaseAnchorFixture({
      root,
      version: '0.3.1',
      channel: 'stable',
      manifestSha256: 'e'.repeat(64),
      artifactSha256: 'c'.repeat(64),
      keyId,
      privateKeyPem: keys.privateKeyPem,
      rootPolicyBytes: rootPolicy.policyBytes,
      rootPolicySignatureBytes: rootPolicy.signatureBytes,
      executablePath: fakeExe
    })

    // Valid signed anchor delegated by 2-of-3 root policy passes
    expect(verifyInstalledReleaseAnchor(root, authority, fakeExe).expectedExeSha256).toBe(
      sha256Hex('authentic-exe-v0.3.1')
    )

    // Same-size tampered exe MUST fail
    fs.writeFileSync(fakeExe, 'TAMPERED!-v0.3.1-0000')
    expect(() => verifyInstalledReleaseAnchor(root, authority, fakeExe)).toThrow(UpdaterError)

    // Restored exe + unsigned/tampered anchor MUST fail
    fs.writeFileSync(fakeExe, 'authentic-exe-v0.3.1')
    fs.writeFileSync(
      path.join(updatesDir, 'installed-release.json'),
      `${JSON.stringify({ ...anchor, version: '0.3.9' })}`
    )
    expect(() => verifyInstalledReleaseAnchor(root, authority, fakeExe)).toThrow(UpdaterError)

    // writeHelperBundle ALWAYS verifies anchor and fails closed when anchor is invalid (no bypass flag)
    expect(() => writeHelperBundle(root, { authority })).toThrow(UpdaterError)
  })

  it('PT-CC06 / MAGNA-04 / E2E-31: enforces HTTPS hostname allowlist on initial URL and redirects', async () => {
    const http = new UpdaterHttpClient({
      allowedHosts: ALLOWED_DOWNLOAD_HOSTS,
      fetchImpl: async (url) => {
        if (url.startsWith('https://doc-haz.github.io/')) {
          return new Response(null, { status: 302, headers: { Location: 'https://evil.example/payload.zip' } })
        }
        return new Response('ok', { status: 200 })
      }
    })
    await expect(http.fetchBytes('https://evil.example/chatsy-channel-stable.json')).rejects.toMatchObject({
      code: 'HOST_NOT_ALLOWED'
    })
    await expect(
      http.fetchBytes('https://doc-haz.github.io/chatsy-studio/channels/stable/chatsy-channel-stable.json')
    ).rejects.toMatchObject({ code: 'REDIRECT_INVALID' })
  })

  it('PT-CC01 / PT-CC02 / PT-CC10 / E2E-28: full v2 engine flow A -> B under ed25519-only-stable-v1 and tamper rejection', async () => {
    const root = makeTempDir('chatsy-v2-e2e-')
    writePackageTree(root, packageFiles('0.3.1'))
    confirmHealthyInstallation(root, '0.3.1', { now: new Date('2026-12-21T12:00:00.000Z') })

    const fixture = createTestRelease({
      version: '0.4.0',
      channel: 'stable',
      baseUrl: 'https://doc-haz.github.io/chatsy-studio/channels/stable',
      sequence: 2,
      authenticodeStatus: 'unsigned'
    })
    expect(updateManifestV2Schema.safeParse(fixture.manifest).success).toBe(true)

    const config: UpdaterFeedConfig = {
      baseUrl: 'https://doc-haz.github.io/chatsy-studio/channels/stable',
      rootPolicyUrl: fixture.rootPolicyUrl,
      channelUrls: { stable: fixture.descriptorUrl },
      allowedHosts: ALLOWED_DOWNLOAD_HOSTS,
      publicKeys: { [fixture.keyId]: fixture.keys.publicKeyPem },
      keyRoles: fixture.keyRoles,
      rootKeys: fixture.rootAuthority.rootKeys,
      rootThreshold: fixture.rootAuthority.rootThreshold,
      revokedKeyIds: new Set(),
      channelPolicies: {
        stable: 'ed25519-only-stable-v1',
        beta: 'require-valid-authenticode',
        dev: 'require-valid-authenticode'
      }
    }

    const engine = new PortableUpdaterEngine({
      root,
      currentVersion: '0.3.1',
      enabled: true,
      platform: 'win32',
      arch: 'x64',
      feedConfigProvider: () => config,
      http: new UpdaterHttpClient({
        fetchImpl: createMapFetch(fixture.responses),
        allowedHosts: ALLOWED_DOWNLOAD_HOSTS
      }),
      authenticodeVerifier: async () => 'unsigned',
      freeBytesProvider: () => 20 * 1024 * 1024 * 1024,
      now: () => new Date('2026-12-21T12:05:00.000Z')
    })

    const checked = await engine.checkForUpdates()
    expect(checked.phase).toBe('available')
    expect(checked.release?.releaseSignature).toBe('ed25519-verified')
    expect(checked.release?.authenticode).toBe('unsigned')
    expect(checked.release?.authenticodePolicy).toBe('ed25519-only-stable-v1')

    const downloaded = await engine.downloadUpdate('0.4.0')
    expect(downloaded.phase).toBe('staged')
    expect(downloaded.release?.integrityVerified).toBe(true)

    const install = await engine.installUpdate()
    expect(install.started).toBe(true)
    expect(install.state.phase).toBe('awaiting-restart')

    // Verify authority bundle persisted root policy, direct ZIP signature, and checksums signature
    const authDir = path.join(root, 'chatsy-data', 'updates', 'staging', install.transactionId!, 'authority')
    expect(fs.existsSync(path.join(authDir, 'root-policy.json'))).toBe(true)
    expect(fs.existsSync(path.join(authDir, 'root-policy.json.sig.json'))).toBe(true)
    expect(fs.existsSync(path.join(authDir, 'artifact.sig.json'))).toBe(true)
    expect(fs.existsSync(path.join(authDir, 'checksums.sig.json'))).toBe(true)

    // Tampered manifestSha256 in descriptor MUST fail snapshot binding
    const badResponses = new Map(fixture.responses)
    const tamperedDesc = { ...fixture.descriptor, manifestSha256: '0'.repeat(64) }
    const tamperedDescBytes = Buffer.from(`${JSON.stringify(tamperedDesc, null, 2)}\n`, 'utf8')
    badResponses.set(fixture.descriptorUrl, tamperedDescBytes)
    const badDescSigUrl = `${fixture.descriptorUrl}.sig.json`
    badResponses.set(
      badDescSigUrl,
      createDetachedEd25519SignatureFile({
        fileBytes: tamperedDescBytes,
        fileName: 'chatsy-channel-stable.json',
        privateKeyPem: fixture.keys.privateKeyPem,
        keyId: fixture.keyId
      })
    )
    await expect(
      checkForUpdate({
        currentVersion: '0.3.1',
        channel: 'stable',
        config,
        http: new UpdaterHttpClient({ fetchImpl: createMapFetch(badResponses), allowedHosts: ALLOWED_DOWNLOAD_HOSTS }),
        platform: { platform: 'windows', arch: 'x64', kind: 'portable-zip' },
        now: new Date('2026-12-21T12:05:00.000Z')
      })
    ).rejects.toThrow(/manifestSha256/i)

    // Incomplete criticalFiles list rejected by schema (ZCU-10)
    const incomplete = buildV2ReleaseFixture({
      version: '0.4.1',
      channel: 'stable',
      criticalFilesOverride: [{ path: 'CHATSY STUDIO.exe', sha256: 'a'.repeat(64), size: 10 }]
    })
    expect(updateManifestV2Schema.safeParse(incomplete.manifest).success).toBe(false)
  })
})
