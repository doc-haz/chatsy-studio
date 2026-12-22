import type { Stats } from 'node:fs'
import path from 'node:path'

import {
  installedReleaseAnchorSchema,
  updateManifestV2Schema,
  validateNormativeCriticalFiles
} from '@shared/updater/contracts'
import type { UpdaterStateRecord } from '@shared/updater/types'
import { compareReleaseVersions } from '@shared/updater/versions'

import {
  CHANNEL_AUTHENTICODE_POLICIES,
  PINNED_RELEASE_KEY_ROLES,
  PINNED_RELEASE_PUBLIC_KEYS,
  PINNED_ROOT_KEYS,
  REVOKED_RELEASE_KEY_IDS,
  ROOT_SIGNATURE_THRESHOLD
} from './config'
import { UpdaterError } from './errors'
import { atomicWriteFileDurable, ensureSafeDirectory, hashFileHex, lstatOrNull, validateRelativePath } from './fs'
import { verifyInstalledReleaseAnchor, type HelperAuthority } from './helper'
import { readChecksumInventory } from './inventory'
import { getUpdaterPaths } from './paths'
import { verifyDetachedEd25519Signature } from './signature'
import { readUpdaterState, writeUpdaterState } from './state'
import { assertKeyAuthorizedForRoleAndChannel, extractDelegatedReleaseAuthority, verifyRootPolicy } from './trustPolicy'
import fs from './updaterFs'

export interface EnrollInstalledReleaseInput {
  readonly root: string
  readonly executablePath?: string
  readonly rootPolicyBytes: Buffer
  readonly rootPolicySignatureBytes: Buffer
  readonly anchorBytes: Buffer
  readonly anchorSignatureBytes: Buffer
  readonly manifestBytes?: Buffer
  readonly manifestSignatureBytes?: Buffer
  readonly artifactPath?: string
  readonly artifactSignatureBytes?: Buffer
  readonly authority: HelperAuthority
  readonly now?: Date
}

export interface EnrollInstalledReleaseResult {
  readonly version: string
  readonly channel: 'stable' | 'beta' | 'dev'
  readonly rootVersion: number
  readonly manifestSha256: string
  readonly artifactSha256: string
  readonly alreadyEnrolled: boolean
  readonly state: UpdaterStateRecord
}

function assertSafeRegularFile(filePath: string, label: string): Stats {
  const stats = lstatOrNull(filePath)
  if (!stats || stats.isSymbolicLink() || !stats.isFile() || stats.nlink > 1) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', `${label} is missing or unsafe`)
  }
  return stats
}

/**
 * Enroll an initial or existing portable installation with its producer-signed
 * `installed-release.json` anchor and 2-of-3 offline `root-policy.json` (F24-01).
 *
 * Security invariants (zero first-boot exceptions, zero client self-signing):
 * - Verifies the 2-of-3 root policy against compiled/supplied `authority.rootKeys`.
 * - Verifies the anchor signature exclusively with a root-delegated key matching
 *   the required role (`prod-primary` for stable/beta, `dev-internal` for dev)
 *   and channel, respecting compiled + persisted + root revocations.
 * - Verifies the full installed `SHA256SUMS.txt` tree AND every normative
 *   `criticalFiles[]` entry AND the running executable SHA-256 against the
 *   signed anchor before writing any state or anchor files.
 * - Never allows downgrading `rootVersion`, `maxHealthyVersion`,
 *   `maxChannelSequence`, `lastSeenAt`, `revokedKeyIds`, or `revokedVersions`.
 */
export function enrollInstalledRelease(input: EnrollInstalledReleaseInput): EnrollInstalledReleaseResult {
  const root = path.resolve(input.root)
  const paths = getUpdaterPaths(root)
  const now = input.now ?? new Date()
  const nowIso = now.toISOString()
  const executablePath = input.executablePath ?? process.execPath

  const existingStateRead = readUpdaterState(root)
  if (existingStateRead.status === 'corrupt') {
    throw new UpdaterError(
      'STATE_CORRUPT',
      `Cannot enroll while anti-replay state is corrupt (${existingStateRead.reason})`
    )
  }
  const existingState = existingStateRead.status === 'ok' ? existingStateRead.state : null

  // Refuse enrollment if a non-terminal transaction is pending.
  if (lstatOrNull(paths.transactionFile)) {
    let phase: string | null = null
    try {
      const tx = JSON.parse(fs.readFileSync(paths.transactionFile, 'utf8')) as { phase?: unknown }
      phase = typeof tx.phase === 'string' ? tx.phase : null
    } catch {
      throw new UpdaterError('TRANSACTION_INVALID', 'Cannot enroll while transaction journal is unreadable')
    }
    if (phase && !['committed', 'rolled-back', 'failed'].includes(phase)) {
      throw new UpdaterError('UPDATER_BUSY', `Cannot enroll while update transaction is in phase ${phase}`)
    }
  }

  // 1. Verify 2-of-3 offline root policy against pinned root keys.
  const requiredThreshold = Math.max(ROOT_SIGNATURE_THRESHOLD, input.authority.rootThreshold)
  const verifiedRoot = verifyRootPolicy({
    policyBytes: input.rootPolicyBytes,
    signatureBytes: input.rootPolicySignatureBytes,
    pinnedRootKeys: input.authority.rootKeys,
    requiredThreshold,
    currentRootVersion: existingState?.rootVersion,
    now,
    expectedFileName: 'root-policy.json'
  })

  // 2. Derive delegated release keys, roles, and cumulative revocations.
  const delegated = extractDelegatedReleaseAuthority({
    rootPolicy: verifiedRoot.policy,
    persistedRevokedKeyIds: existingState?.revokedKeyIds,
    compiledRevokedKeyIds: input.authority.revokedKeyIds,
    now
  })

  // 3. Verify detached Ed25519 signature & role on installed-release.json.
  const anchorVerification = verifyDetachedEd25519Signature({
    fileBytes: input.anchorBytes,
    expectedFileName: 'installed-release.json',
    signatureBytes: input.anchorSignatureBytes,
    publicKeys: delegated.publicKeys,
    revokedKeyIds: delegated.revokedKeyIds
  })
  let rawAnchor: unknown
  try {
    rawAnchor = JSON.parse(input.anchorBytes.toString('utf8'))
  } catch (error) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'installed-release.json is not valid JSON', { cause: error })
  }
  const anchorParsed = installedReleaseAnchorSchema.safeParse(rawAnchor)
  if (!anchorParsed.success) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'installed-release.json does not match anchor schema')
  }
  const anchor = anchorParsed.data
  const criticalError = validateNormativeCriticalFiles(anchor.criticalFiles, 'windows')
  if (criticalError) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', `installed-release.json criticalFiles invalid: ${criticalError}`)
  }
  const expectedRole = anchor.channel === 'dev' ? 'dev-internal' : 'prod-primary'
  assertKeyAuthorizedForRoleAndChannel({
    keyId: anchorVerification.keyId,
    expectedRole,
    channel: anchor.channel,
    keyRoles: delegated.keyRoles
  })

  // 4. Reject revoked versions from persisted state or root policy.
  const revokedVersions = new Set<string>([
    ...(existingState?.revokedVersions ?? []),
    ...verifiedRoot.policy.revokedVersions
  ])
  if (revokedVersions.has(anchor.version)) {
    throw new UpdaterError('VERSION_REVOKED', `Cannot enroll revoked release version ${anchor.version}`)
  }

  // 5. Optional strict binding to signed v2 manifest and artifact ZIP.
  if (input.manifestBytes || input.manifestSignatureBytes) {
    if (!input.manifestBytes || !input.manifestSignatureBytes) {
      throw new UpdaterError('MANIFEST_INVALID', 'Both manifestBytes and manifestSignatureBytes are required')
    }
    const manifestFile = `chatsy-update-manifest-${anchor.version}.json`
    const manifestVerification = verifyDetachedEd25519Signature({
      fileBytes: input.manifestBytes,
      expectedFileName: manifestFile,
      signatureBytes: input.manifestSignatureBytes,
      publicKeys: delegated.publicKeys,
      revokedKeyIds: delegated.revokedKeyIds
    })
    assertKeyAuthorizedForRoleAndChannel({
      keyId: manifestVerification.keyId,
      expectedRole,
      channel: anchor.channel,
      keyRoles: delegated.keyRoles
    })
    if (manifestVerification.sha256 !== anchor.manifestSha256) {
      throw new UpdaterError('HELPER_ANCHOR_INVALID', 'Anchor manifestSha256 does not match signed manifest')
    }
    const manifestParsed = updateManifestV2Schema.safeParse(JSON.parse(input.manifestBytes.toString('utf8')))
    if (!manifestParsed.success) {
      throw new UpdaterError('MANIFEST_INVALID', 'Enrollment manifest must match schema v2')
    }
    const manifest = manifestParsed.data
    if (manifest.version !== anchor.version || manifest.channel !== anchor.channel) {
      throw new UpdaterError('HELPER_ANCHOR_INVALID', 'Enrollment manifest version/channel does not match anchor')
    }
    const winAsset = manifest.assets.find(
      (item) => item.platform === 'windows' && item.arch === 'x64' && item.kind === 'portable-zip'
    )
    if (!winAsset || winAsset.sha256 !== anchor.artifactSha256) {
      throw new UpdaterError('HELPER_ANCHOR_INVALID', 'Anchor artifactSha256 does not match signed manifest asset')
    }
    for (const entry of anchor.criticalFiles) {
      const mEntry = manifest.criticalFiles.find((item) => item.path === entry.path)
      if (!mEntry || mEntry.sha256 !== entry.sha256 || mEntry.size !== entry.size) {
        throw new UpdaterError('HELPER_ANCHOR_INVALID', `Anchor critical file mismatch vs manifest: ${entry.path}`)
      }
    }
  }
  if (input.artifactPath || input.artifactSignatureBytes) {
    if (!input.artifactPath || !input.artifactSignatureBytes) {
      throw new UpdaterError('SIGNATURE_INVALID', 'Both artifactPath and artifactSignatureBytes are required')
    }
    assertSafeRegularFile(input.artifactPath, 'Enrollment artifact ZIP')
    const artifactBytes = fs.readFileSync(input.artifactPath)
    const artifactVerification = verifyDetachedEd25519Signature({
      fileBytes: artifactBytes,
      expectedFileName: `CHATSY-STUDIO-${anchor.version}-win-x64-portable.zip`,
      signatureBytes: input.artifactSignatureBytes,
      publicKeys: delegated.publicKeys,
      revokedKeyIds: delegated.revokedKeyIds
    })
    assertKeyAuthorizedForRoleAndChannel({
      keyId: artifactVerification.keyId,
      expectedRole,
      channel: anchor.channel,
      keyRoles: delegated.keyRoles
    })
    if (artifactVerification.sha256 !== anchor.artifactSha256) {
      throw new UpdaterError('HASH_MISMATCH', 'Enrollment artifact SHA-256 does not match signed anchor')
    }
  }

  // 6. Verify installed portable tree matches SHA256SUMS.txt and criticalFiles[].
  const inventory = readChecksumInventory(root)
  for (const [relative, expectedHash] of inventory.entries()) {
    const safeRel = validateRelativePath(relative)
    const target = path.join(root, ...safeRel.split('/'))
    assertSafeRegularFile(target, `Installed file ${safeRel}`)
    if (hashFileHex(target, 'sha256') !== expectedHash) {
      throw new UpdaterError('HELPER_ANCHOR_INVALID', `Installed file SHA-256 mismatch: ${safeRel}`)
    }
  }
  for (const entry of anchor.criticalFiles) {
    const target = path.join(root, ...entry.path.split('/'))
    const stats = assertSafeRegularFile(target, `Critical file ${entry.path}`)
    if (stats.size !== entry.size || hashFileHex(target, 'sha256') !== entry.sha256) {
      throw new UpdaterError('HELPER_ANCHOR_INVALID', `Installed critical file mismatch: ${entry.path}`)
    }
  }
  const exeEntry = anchor.criticalFiles.find((item) => item.path === 'CHATSY STUDIO.exe')!
  const realExecPath = fs.realpathSync(executablePath)
  assertSafeRegularFile(realExecPath, 'Running executable')
  if (hashFileHex(realExecPath, 'sha256') !== exeEntry.sha256) {
    throw new UpdaterError(
      'HELPER_ANCHOR_INVALID',
      'Running executable SHA-256 does not match signed installed-release anchor'
    )
  }

  // 7. Enforce monotonic anti-rollback rules against any existing state.
  if (existingState) {
    const existingHealthy = existingState.lastHealthyRelease
    if (existingHealthy) {
      const sameRelease =
        existingHealthy.version === anchor.version &&
        existingHealthy.channel === anchor.channel &&
        existingHealthy.manifestSha256 === anchor.manifestSha256 &&
        existingHealthy.artifactSha256 === anchor.artifactSha256
      if (!sameRelease) {
        throw new UpdaterError(
          'HELPER_ANCHOR_INVALID',
          'Installation is already enrolled with a different lastHealthyRelease; use signed update instead'
        )
      }
      if (
        existingState.rootVersion !== undefined &&
        verifiedRoot.policy.rootVersion === existingState.rootVersion &&
        lstatOrNull(paths.installedReleaseFile) &&
        lstatOrNull(paths.installedReleaseSigFile) &&
        lstatOrNull(paths.rootPolicyFile) &&
        lstatOrNull(paths.rootPolicySigFile)
      ) {
        verifyInstalledReleaseAnchor(root, input.authority, realExecPath, { now })
        return {
          version: anchor.version,
          channel: anchor.channel,
          rootVersion: verifiedRoot.policy.rootVersion,
          manifestSha256: anchor.manifestSha256,
          artifactSha256: anchor.artifactSha256,
          alreadyEnrolled: true,
          state: existingState
        }
      }
    } else if (compareReleaseVersions(anchor.version, existingState.maxHealthyVersion) < 0) {
      throw new UpdaterError(
        'REPLAY_FORBIDDEN',
        `Cannot enroll version ${anchor.version} older than maxHealthyVersion ${existingState.maxHealthyVersion}`
      )
    }
  }

  // 8. Persist verified root policy, anchor, and coherent state atomically.
  ensureSafeDirectory(paths.updatesDir)
  atomicWriteFileDurable(paths.rootPolicyFile, input.rootPolicyBytes, 0o600)
  atomicWriteFileDurable(paths.rootPolicySigFile, input.rootPolicySignatureBytes, 0o600)
  atomicWriteFileDurable(paths.installedReleaseFile, input.anchorBytes, 0o600)
  atomicWriteFileDurable(paths.installedReleaseSigFile, input.anchorSignatureBytes, 0o600)

  const prevMax = existingState?.maxHealthyVersion
  const maxHealthyVersion = prevMax && compareReleaseVersions(prevMax, anchor.version) > 0 ? prevMax : anchor.version
  const prevSeenMs = existingState?.lastSeenAt ? Date.parse(existingState.lastSeenAt) : Number.NaN
  const lastSeenAt = Number.isFinite(prevSeenMs) && prevSeenMs > now.getTime() ? existingState!.lastSeenAt! : nowIso
  const nextRevokedKeys = [...new Set([...(existingState?.revokedKeyIds ?? []), ...verifiedRoot.policy.revokedKeyIds])]
  const nextRevokedVersions = [
    ...new Set([...(existingState?.revokedVersions ?? []), ...verifiedRoot.policy.revokedVersions])
  ]
  const nextState: UpdaterStateRecord = {
    schemaVersion: 1,
    currentVersion: anchor.version,
    maxHealthyVersion,
    channel: anchor.channel,
    lastTransactionId: existingState?.lastTransactionId ?? null,
    lastTransactionPhase: existingState?.lastTransactionPhase ?? null,
    lastHealthyAt: existingState?.lastHealthyAt ?? nowIso,
    updatedAt: nowIso,
    lastSeenAt,
    rootVersion: verifiedRoot.policy.rootVersion,
    ...(existingState?.maxChannelSequence ? { maxChannelSequence: existingState.maxChannelSequence } : {}),
    ...(nextRevokedKeys.length > 0 ? { revokedKeyIds: nextRevokedKeys } : {}),
    ...(nextRevokedVersions.length > 0 ? { revokedVersions: nextRevokedVersions } : {}),
    lastHealthyRelease: {
      version: anchor.version,
      channel: anchor.channel,
      transactionId: `enrollment-${anchor.manifestSha256.slice(0, 16)}`,
      manifestSha256: anchor.manifestSha256,
      artifactSha256: anchor.artifactSha256,
      manifestKeyId: anchorVerification.keyId
    }
  }
  const writtenState = writeUpdaterState(root, nextState)

  // 9. Post-write verification through the exact production anchor gate.
  verifyInstalledReleaseAnchor(root, input.authority, realExecPath, { now })

  return {
    version: anchor.version,
    channel: anchor.channel,
    rootVersion: verifiedRoot.policy.rootVersion,
    manifestSha256: anchor.manifestSha256,
    artifactSha256: anchor.artifactSha256,
    alreadyEnrolled: false,
    state: writtenState
  }
}

export function hasLocalBootstrapBundle(root: string): boolean {
  const stats = lstatOrNull(getUpdaterPaths(root).bootstrapDir)
  return Boolean(stats && stats.isDirectory() && !stats.isSymbolicLink())
}

function productionEnrollmentAuthority(): HelperAuthority {
  return {
    publicKeys: PINNED_RELEASE_PUBLIC_KEYS,
    keyRoles: PINNED_RELEASE_KEY_ROLES,
    rootKeys: PINNED_ROOT_KEYS,
    rootThreshold: ROOT_SIGNATURE_THRESHOLD,
    revokedKeyIds: [...REVOKED_RELEASE_KEY_IDS],
    channelPolicies: CHANNEL_AUTHENTICODE_POLICIES
  }
}

const BOOTSTRAP_MAX_BYTES = 1024 * 1024

function readSafeBootstrapFile(bootstrapDir: string, fileName: string, maxBytes = BOOTSTRAP_MAX_BYTES): Buffer {
  const safeName = validateRelativePath(fileName)
  if (safeName.includes('/')) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', `Bootstrap file must be a single name: ${fileName}`)
  }
  const filePath = path.join(bootstrapDir, safeName)
  const stats = assertSafeRegularFile(filePath, `Bootstrap file ${safeName}`)
  if (stats.size <= 0 || stats.size > maxBytes) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', `Bootstrap file size is invalid: ${safeName}`)
  }
  return fs.readFileSync(filePath)
}

export interface EnrollFromLocalBootstrapInput {
  readonly root: string
  readonly currentVersion: string
  readonly executablePath?: string
  /** Optional explicit authority for isolated lab verification; defaults to compiled production authority. */
  readonly authority?: HelperAuthority
  readonly now?: Date
}

/**
 * Production enrollment entrypoint wired into preboot and PortableUpdateService (G24-01).
 *
 * Reads the non-circular sibling `<portable-root>/updater-bootstrap/` directory
 * produced by the official distribution pipeline and validates every artifact
 * (2-of-3 root policy, delegated key/role, signed manifest v2 matching
 * `currentVersion`, signed `installed-release.json`, optional `SHA256SUMS.txt`
 * and ZIP signatures, full installed tree integrity, and running executable
 * SHA-256) before calling `enrollInstalledRelease()`.
 */
export function enrollFromLocalBootstrap(input: EnrollFromLocalBootstrapInput): EnrollInstalledReleaseResult {
  const root = path.resolve(input.root)
  const paths = getUpdaterPaths(root)
  const dirStats = lstatOrNull(paths.bootstrapDir)
  if (!dirStats || dirStats.isSymbolicLink() || !dirStats.isDirectory()) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'updater-bootstrap directory is missing or unsafe')
  }

  const authority = input.authority ?? productionEnrollmentAuthority()
  const now = input.now ?? new Date()
  const rootPolicyBytes = readSafeBootstrapFile(paths.bootstrapDir, 'root-policy.json', 256 * 1024)
  const rootPolicySignatureBytes = readSafeBootstrapFile(paths.bootstrapDir, 'root-policy.json.sig.json', 64 * 1024)
  const anchorBytes = readSafeBootstrapFile(paths.bootstrapDir, 'installed-release.json', 256 * 1024)
  const anchorSignatureBytes = readSafeBootstrapFile(paths.bootstrapDir, 'installed-release.json.sig.json', 64 * 1024)
  const manifestFile = `chatsy-update-manifest-${input.currentVersion}.json`
  const manifestBytes = readSafeBootstrapFile(paths.bootstrapDir, manifestFile, 1024 * 1024)
  const manifestSignatureBytes = readSafeBootstrapFile(paths.bootstrapDir, `${manifestFile}.sig.json`, 64 * 1024)

  // Verify anchor schema & version match the running application version before enrolling
  // (blocks deploying an older/different release bootstrap alongside this binary).
  let parsedAnchor: ReturnType<typeof installedReleaseAnchorSchema.safeParse>
  try {
    parsedAnchor = installedReleaseAnchorSchema.safeParse(JSON.parse(anchorBytes.toString('utf8')))
  } catch (error) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'Bootstrap installed-release.json is not valid JSON', {
      cause: error
    })
  }
  if (!parsedAnchor.success) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'Bootstrap installed-release.json does not match anchor schema')
  }
  if (parsedAnchor.data.version !== input.currentVersion) {
    throw new UpdaterError(
      'HELPER_ANCHOR_INVALID',
      `Bootstrap anchor version (${parsedAnchor.data.version}) does not match running version (${input.currentVersion})`
    )
  }

  // Optional extra verification if SHA256SUMS.txt.sig.json is shipped in bootstrap.
  const checksumsSigPath = path.join(paths.bootstrapDir, 'SHA256SUMS.txt.sig.json')
  if (lstatOrNull(checksumsSigPath)) {
    const checksumsSigBytes = readSafeBootstrapFile(paths.bootstrapDir, 'SHA256SUMS.txt.sig.json', 64 * 1024)
    const checksumsPath = path.join(root, 'SHA256SUMS.txt')
    assertSafeRegularFile(checksumsPath, 'Installed SHA256SUMS.txt')
    const checksumsBytes = fs.readFileSync(checksumsPath)
    const existingStateRead = readUpdaterState(root)
    const existingState = existingStateRead.status === 'ok' ? existingStateRead.state : null
    const verifiedRoot = verifyRootPolicy({
      policyBytes: rootPolicyBytes,
      signatureBytes: rootPolicySignatureBytes,
      pinnedRootKeys: authority.rootKeys,
      requiredThreshold: Math.max(ROOT_SIGNATURE_THRESHOLD, authority.rootThreshold),
      currentRootVersion: existingState?.rootVersion,
      now,
      expectedFileName: 'root-policy.json'
    })
    const delegated = extractDelegatedReleaseAuthority({
      rootPolicy: verifiedRoot.policy,
      persistedRevokedKeyIds: existingState?.revokedKeyIds,
      compiledRevokedKeyIds: authority.revokedKeyIds,
      now
    })
    const csVerify = verifyDetachedEd25519Signature({
      fileBytes: checksumsBytes,
      expectedFileName: 'SHA256SUMS.txt',
      signatureBytes: checksumsSigBytes,
      publicKeys: delegated.publicKeys,
      revokedKeyIds: delegated.revokedKeyIds
    })
    const channel = parsedAnchor.data.channel
    assertKeyAuthorizedForRoleAndChannel({
      keyId: csVerify.keyId,
      expectedRole: channel === 'dev' ? 'dev-internal' : 'prod-primary',
      channel,
      keyRoles: delegated.keyRoles
    })
  }

  // Optional extra binding if the release ZIP and its detached signature are shipped in bootstrap.
  const zipName = `CHATSY-STUDIO-${input.currentVersion}-win-x64-portable.zip`
  const zipPath = path.join(paths.bootstrapDir, zipName)
  const zipSigPath = path.join(paths.bootstrapDir, `${zipName}.sig.json`)
  const hasZip = Boolean(lstatOrNull(zipPath))
  const hasZipSig = Boolean(lstatOrNull(zipSigPath))
  if (hasZip !== hasZipSig) {
    throw new UpdaterError('SIGNATURE_INVALID', 'Bootstrap release ZIP and its detached signature must both be present')
  }
  const artifactSignatureBytes = hasZipSig
    ? readSafeBootstrapFile(paths.bootstrapDir, `${zipName}.sig.json`, 64 * 1024)
    : undefined

  return enrollInstalledRelease({
    root,
    executablePath: input.executablePath ?? process.execPath,
    rootPolicyBytes,
    rootPolicySignatureBytes,
    anchorBytes,
    anchorSignatureBytes,
    manifestBytes,
    manifestSignatureBytes,
    ...(hasZip ? { artifactPath: zipPath, artifactSignatureBytes } : {}),
    authority,
    now
  })
}
