import { timingSafeEqual } from 'node:crypto'
import fs from 'node:fs'

import {
  channelDescriptorV2Schema,
  installedReleaseAnchorSchema,
  updateManifestV2Schema,
  validateNormativeCriticalFiles,
  type ChannelDescriptorV2,
  type ReleaseKeyRole,
  type RootPolicy,
  type UpdateAsset,
  type UpdateManifestV2
} from '@shared/updater/contracts'
import {
  channelDescriptorFileName,
  compareReleaseVersions,
  evaluateUpgradeRules,
  type UpdateChannel
} from '@shared/updater/versions'

import {
  ROOT_SIGNATURE_THRESHOLD,
  descriptorUrlForChannel,
  resolvePlatformTarget,
  rootPolicyUrlForConfig,
  type UpdaterFeedConfig,
  type UpdaterPlatformTarget
} from './config'
import { UpdaterError } from './errors'
import { hashBufferHex, hashFileHex } from './fs'
import type { UpdaterHttpClient } from './network'
import { verifyDetachedEd25519Signature } from './signature'
import {
  assertKeyAuthorizedForRoleAndChannel,
  extractDelegatedReleaseAuthority,
  mergePersistentRevokedVersions,
  verifyRootPolicy,
  type KeyRoleMap
} from './trustPolicy'

const ROOT_POLICY_MAX_BYTES = 256 * 1024
const DESCRIPTOR_MAX_BYTES = 256 * 1024
const MANIFEST_MAX_BYTES = 1024 * 1024
const SIGNATURE_MAX_BYTES = 64 * 1024

export interface VerifiedRootPolicyBundle {
  readonly policy: RootPolicy
  readonly policyBytes: Buffer
  readonly signatureBytes: Buffer
  readonly validSignerKeyIds: readonly string[]
  readonly sha256: string
}

export interface UpdateCandidate {
  readonly channel: UpdateChannel
  readonly rootPolicy: RootPolicy
  readonly rootPolicyBytes: Buffer
  readonly rootPolicySignatureBytes: Buffer
  readonly delegatedPublicKeys: Readonly<Record<string, string>>
  readonly delegatedKeyRoles: KeyRoleMap
  readonly effectiveRevokedKeyIds: readonly string[]
  readonly descriptor: ChannelDescriptorV2
  readonly manifest: UpdateManifestV2
  readonly asset: UpdateAsset
  readonly descriptorKeyId: string
  readonly manifestKeyId: string
  readonly descriptorSha256: string
  readonly manifestSha256: string
  readonly manifestBytes: Buffer
  readonly manifestSignatureBytes: Buffer
  readonly descriptorBytes: Buffer
  readonly descriptorSignatureBytes: Buffer
  readonly artifactSignatureBytes?: Buffer
  readonly checksumsSignatureBytes?: Buffer
  readonly installedReleaseBytes?: Buffer
  readonly installedReleaseSignatureBytes?: Buffer
  readonly descriptorUrl: string
}

export interface CheckForUpdateInput {
  readonly currentVersion: string
  readonly channel: UpdateChannel
  readonly config: UpdaterFeedConfig
  readonly http: UpdaterHttpClient
  readonly platform?: UpdaterPlatformTarget
  /** Confirmed healthy watermark persisted in state.json; engine always supplies it. */
  readonly maxHealthyVersion?: string
  /** Current persisted root policy version for monotonic enforcement (ZCU-02). */
  readonly currentRootVersion?: number
  /** Persistent revoked key IDs merged from compiled + root policy state (ZCU-02). */
  readonly persistedRevokedKeyIds?: readonly string[]
  /** Persistent revoked versions (ZCU-02/ZCU-04). */
  readonly persistedRevokedVersions?: readonly string[]
  /** Previous accepted sequence for this channel (ZCU-04). */
  readonly maxChannelSequence?: number
  /** Clock for descriptor/root `expires` validation (ZCU-04). */
  readonly now?: Date
  /**
   * Invoked immediately after a 2-of-3 root policy passes verification — BEFORE
   * fetching/checking the channel descriptor — so revocations are persisted even
   * when a compromised primary key signs the descriptor (ZCU-02).
   */
  readonly onRootPolicyVerified?: (bundle: VerifiedRootPolicyBundle) => void
}

function companionSignatureUrl(fileUrl: string): string {
  const parsed = new URL(fileUrl)
  parsed.pathname = `${parsed.pathname}.sig.json`
  return parsed.toString()
}

function assertBasenameMatches(url: string, expected: string, code: 'DESCRIPTOR_INVALID' | 'MANIFEST_INVALID'): void {
  const parsed = new URL(url)
  const basename = decodeURIComponent(parsed.pathname.slice(parsed.pathname.lastIndexOf('/') + 1))
  if (basename !== expected) {
    throw new UpdaterError(code, `Expected URL basename ${expected}, received ${basename}`)
  }
}

function expectedRoleForChannel(channel: UpdateChannel): ReleaseKeyRole {
  return channel === 'dev' ? 'dev-internal' : 'prod-primary'
}

export function selectUpdaterAsset(manifest: UpdateManifestV2, target: UpdaterPlatformTarget): UpdateAsset {
  const asset = manifest.assets.find(
    (candidate) =>
      candidate.platform === target.platform && candidate.arch === target.arch && candidate.kind === target.kind
  )
  if (!asset) {
    throw new UpdaterError(
      'MANIFEST_INVALID',
      `Manifest ${manifest.version} has no ${target.platform}/${target.arch}/${target.kind} asset`
    )
  }
  return asset
}

export async function checkForUpdate(input: CheckForUpdateInput): Promise<UpdateCandidate | null> {
  const target = input.platform ?? resolvePlatformTarget()
  const now = input.now ?? new Date()
  const nowMs = now.getTime()

  // ZCU-02: Fetch and verify threshold-signed (2-of-3) offline root policy FIRST.
  // Flat config.publicKeys are NEVER trusted directly without root delegation.
  const rootPolicyUrl = rootPolicyUrlForConfig(input.config)
  assertBasenameMatches(rootPolicyUrl, 'root-policy.json', 'DESCRIPTOR_INVALID')
  const pinnedRootKeys = input.config.rootKeys ?? {}
  const requiredRootThreshold = Math.max(
    ROOT_SIGNATURE_THRESHOLD,
    input.config.rootThreshold ?? ROOT_SIGNATURE_THRESHOLD
  )
  if (Object.keys(pinnedRootKeys).length < requiredRootThreshold) {
    throw new UpdaterError(
      'ROOT_THRESHOLD_UNMET',
      `Only ${Object.keys(pinnedRootKeys).length} pinned root keys configured; threshold requires ${requiredRootThreshold}`
    )
  }
  const rootPolicyResponse = await input.http.fetchBytes(rootPolicyUrl, {
    maxBytes: ROOT_POLICY_MAX_BYTES,
    timeoutMs: 20_000
  })
  const rootPolicySigResponse = await input.http.fetchBytes(companionSignatureUrl(rootPolicyUrl), {
    maxBytes: SIGNATURE_MAX_BYTES,
    timeoutMs: 20_000
  })
  const verifiedRoot = verifyRootPolicy({
    policyBytes: rootPolicyResponse.bytes,
    signatureBytes: rootPolicySigResponse.bytes,
    pinnedRootKeys,
    requiredThreshold: requiredRootThreshold,
    currentRootVersion: input.currentRootVersion,
    now,
    expectedFileName: 'root-policy.json'
  })
  input.onRootPolicyVerified?.({
    policy: verifiedRoot.policy,
    policyBytes: rootPolicyResponse.bytes,
    signatureBytes: rootPolicySigResponse.bytes,
    validSignerKeyIds: verifiedRoot.validSignerKeyIds,
    sha256: verifiedRoot.sha256
  })
  const delegated = extractDelegatedReleaseAuthority({
    rootPolicy: verifiedRoot.policy,
    persistedRevokedKeyIds: input.persistedRevokedKeyIds,
    compiledRevokedKeyIds: input.config.revokedKeyIds,
    now
  })

  const entryUrl = descriptorUrlForChannel(input.channel, input.config)
  const expectedDescriptorFile = channelDescriptorFileName(input.channel)
  assertBasenameMatches(entryUrl, expectedDescriptorFile, 'DESCRIPTOR_INVALID')
  const expectedRole = expectedRoleForChannel(input.channel)

  const descriptorResponse = await input.http.fetchBytes(entryUrl, {
    maxBytes: DESCRIPTOR_MAX_BYTES,
    timeoutMs: 20_000
  })
  const descriptorSigResponse = await input.http.fetchBytes(companionSignatureUrl(entryUrl), {
    maxBytes: SIGNATURE_MAX_BYTES,
    timeoutMs: 20_000
  })
  const descriptorVerification = verifyDetachedEd25519Signature({
    fileBytes: descriptorResponse.bytes,
    expectedFileName: expectedDescriptorFile,
    signatureBytes: descriptorSigResponse.bytes,
    publicKeys: delegated.publicKeys,
    revokedKeyIds: delegated.revokedKeyIds
  })
  assertKeyAuthorizedForRoleAndChannel({
    keyId: descriptorVerification.keyId,
    expectedRole,
    channel: input.channel,
    keyRoles: delegated.keyRoles
  })

  let rawDescriptor: unknown
  try {
    rawDescriptor = JSON.parse(descriptorResponse.bytes.toString('utf8'))
  } catch (error) {
    throw new UpdaterError('DESCRIPTOR_INVALID', 'Channel descriptor is not valid JSON', { cause: error })
  }
  // E24-03 / ZCU-04: Reject v1 descriptors unconditionally; protocol v2 is mandatory.
  const descriptorParsed = channelDescriptorV2Schema.safeParse(rawDescriptor)
  if (!descriptorParsed.success) {
    throw new UpdaterError('DESCRIPTOR_INVALID', 'Channel descriptor must match schema v2 (v1 downgrade rejected)')
  }
  const descriptor = descriptorParsed.data
  if (descriptor.channel !== input.channel) {
    throw new UpdaterError(
      'FEED_CHANNEL_MISMATCH',
      `Descriptor channel ${descriptor.channel} does not match requested channel ${input.channel}`
    )
  }

  // Enforce updater protocol compatibility from the signed descriptor before
  // consuming/fetching the manifest or offering a candidate.
  if (descriptor.minimumUpdaterVersion !== undefined) {
    if (compareReleaseVersions(input.currentVersion, descriptor.minimumUpdaterVersion) < 0) {
      throw new UpdaterError(
        'MINIMUM_UPDATER_VERSION_UNMET',
        `Installed updater ${input.currentVersion} is older than required minimumUpdaterVersion ${descriptor.minimumUpdaterVersion}`
      )
    }
  }

  // Mandatory v2 freshness and anti-replay / anti-freeze checks (ZCU-04).
  if (Date.parse(descriptor.expires) < nowMs) {
    throw new UpdaterError('METADATA_EXPIRED', `Channel ${input.channel} descriptor expired at ${descriptor.expires}`)
  }
  if (input.maxChannelSequence !== undefined && descriptor.sequence <= input.maxChannelSequence) {
    throw new UpdaterError(
      'SEQUENCE_REPLAY_FORBIDDEN',
      `Descriptor sequence ${descriptor.sequence} is not greater than persisted ${input.maxChannelSequence}`
    )
  }

  assertBasenameMatches(descriptor.manifestUrl, descriptor.manifestFile, 'MANIFEST_INVALID')
  assertBasenameMatches(descriptor.manifestSignatureUrl, `${descriptor.manifestFile}.sig.json`, 'MANIFEST_INVALID')
  const manifestResponse = await input.http.fetchBytes(descriptor.manifestUrl, {
    maxBytes: MANIFEST_MAX_BYTES,
    timeoutMs: 20_000
  })
  const manifestSigResponse = await input.http.fetchBytes(descriptor.manifestSignatureUrl, {
    maxBytes: SIGNATURE_MAX_BYTES,
    timeoutMs: 20_000
  })
  const manifestVerification = verifyDetachedEd25519Signature({
    fileBytes: manifestResponse.bytes,
    expectedFileName: descriptor.manifestFile,
    signatureBytes: manifestSigResponse.bytes,
    publicKeys: delegated.publicKeys,
    revokedKeyIds: delegated.revokedKeyIds
  })
  assertKeyAuthorizedForRoleAndChannel({
    keyId: manifestVerification.keyId,
    expectedRole,
    channel: input.channel,
    keyRoles: delegated.keyRoles
  })

  // Snapshot binding (TUF-lite): descriptor v2 pins the exact manifest SHA-256.
  if (manifestVerification.sha256 !== descriptor.manifestSha256) {
    throw new UpdaterError(
      'MANIFEST_INVALID',
      'Manifest SHA-256 does not match the signed channel descriptor manifestSha256'
    )
  }

  let rawManifest: unknown
  try {
    rawManifest = JSON.parse(manifestResponse.bytes.toString('utf8'))
  } catch (error) {
    throw new UpdaterError('MANIFEST_INVALID', 'Update manifest is not valid JSON', { cause: error })
  }
  // E24-03 / ZCU-04: Reject v1 manifests unconditionally (prevents v2->v1 mix-and-match).
  const manifestParsed = updateManifestV2Schema.safeParse(rawManifest)
  if (!manifestParsed.success) {
    throw new UpdaterError('MANIFEST_INVALID', 'Update manifest must match schema v2 (v1 downgrade rejected)')
  }
  const manifest = manifestParsed.data
  if (manifest.channel !== descriptor.channel) {
    throw new UpdaterError('FEED_CHANNEL_MISMATCH', 'Manifest channel does not match descriptor channel')
  }
  if (manifest.version !== descriptor.latestVersion) {
    throw new UpdaterError('FEED_INVALID', 'Manifest version does not match descriptor latestVersion')
  }

  // Enforce revoked versions from persisted state, root policy, and descriptor.
  const revokedVersions = mergePersistentRevokedVersions({
    persisted: input.persistedRevokedVersions,
    rootPolicy: verifiedRoot.policy.revokedVersions,
    descriptor: descriptor.revokedVersions
  })
  if (revokedVersions.has(manifest.version)) {
    throw new UpdaterError('VERSION_REVOKED', `Release version ${manifest.version} has been revoked`)
  }

  const decision = evaluateUpgradeRules({
    currentVersion: input.currentVersion,
    candidateVersion: manifest.version,
    channel: input.channel,
    minimumVersion: manifest.minimumVersion,
    ...(input.maxHealthyVersion !== undefined ? { maxHealthyVersion: input.maxHealthyVersion } : {})
  })
  if (!decision.allowed) {
    if (decision.reason === 'already_current') return null
    throw new UpdaterError(
      decision.reason === 'replay_forbidden' ? 'REPLAY_FORBIDDEN' : 'UPGRADE_FORBIDDEN',
      `Upgrade ${input.currentVersion} -> ${manifest.version} (${input.channel}) rejected: ${decision.reason}`
    )
  }
  const asset = selectUpdaterAsset(manifest, target)

  // Fetch mandatory direct artifact signature (CC-01) and checksums signature (CC-02).
  let artifactSignatureBytes: Buffer | undefined
  if (asset.signature.artifactSignatureUrl) {
    const artifactSigResponse = await input.http.fetchBytes(asset.signature.artifactSignatureUrl, {
      maxBytes: SIGNATURE_MAX_BYTES,
      timeoutMs: 20_000
    })
    artifactSignatureBytes = artifactSigResponse.bytes
  } else if (target.platform === 'windows') {
    throw new UpdaterError('SIGNATURE_INVALID', 'v2 Windows release requires direct ZIP artifactSignatureUrl')
  }

  let checksumsSignatureBytes: Buffer | undefined
  if (manifest.checksumsSignatureUrl) {
    const csResponse = await input.http.fetchBytes(manifest.checksumsSignatureUrl, {
      maxBytes: SIGNATURE_MAX_BYTES,
      timeoutMs: 20_000
    })
    checksumsSignatureBytes = csResponse.bytes
  } else if (target.platform === 'windows') {
    throw new UpdaterError('SIGNATURE_INVALID', 'v2 Windows release requires checksumsSignatureUrl')
  }

  // Fetch and verify mandatory signed installed-release.json anchor (F24-01 / ZCU-03).
  let installedReleaseBytes: Buffer | undefined
  let installedReleaseSignatureBytes: Buffer | undefined
  if (manifest.installedReleaseUrl && manifest.installedReleaseSignatureUrl) {
    assertBasenameMatches(manifest.installedReleaseUrl, 'installed-release.json', 'MANIFEST_INVALID')
    assertBasenameMatches(manifest.installedReleaseSignatureUrl, 'installed-release.json.sig.json', 'MANIFEST_INVALID')
    const anchorResponse = await input.http.fetchBytes(manifest.installedReleaseUrl, {
      maxBytes: DESCRIPTOR_MAX_BYTES,
      timeoutMs: 20_000
    })
    const anchorSigResponse = await input.http.fetchBytes(manifest.installedReleaseSignatureUrl, {
      maxBytes: SIGNATURE_MAX_BYTES,
      timeoutMs: 20_000
    })
    verifyCandidateInstalledAnchor({
      anchorBytes: anchorResponse.bytes,
      anchorSignatureBytes: anchorSigResponse.bytes,
      manifest,
      manifestSha256: manifestVerification.sha256,
      asset,
      publicKeys: delegated.publicKeys,
      revokedKeyIds: delegated.revokedKeyIds,
      keyRoles: delegated.keyRoles
    })
    installedReleaseBytes = anchorResponse.bytes
    installedReleaseSignatureBytes = anchorSigResponse.bytes
  } else if (target.platform === 'windows') {
    throw new UpdaterError(
      'HELPER_ANCHOR_INVALID',
      'v2 Windows release requires installedReleaseUrl and installedReleaseSignatureUrl'
    )
  }

  return {
    channel: input.channel,
    rootPolicy: verifiedRoot.policy,
    rootPolicyBytes: rootPolicyResponse.bytes,
    rootPolicySignatureBytes: rootPolicySigResponse.bytes,
    delegatedPublicKeys: delegated.publicKeys,
    delegatedKeyRoles: delegated.keyRoles,
    effectiveRevokedKeyIds: [...delegated.revokedKeyIds],
    descriptor,
    manifest,
    asset,
    descriptorKeyId: descriptorVerification.keyId,
    manifestKeyId: manifestVerification.keyId,
    descriptorSha256: hashBufferHex(descriptorResponse.bytes, 'sha256'),
    manifestSha256: manifestVerification.sha256,
    manifestBytes: manifestResponse.bytes,
    manifestSignatureBytes: manifestSigResponse.bytes,
    descriptorBytes: descriptorResponse.bytes,
    descriptorSignatureBytes: descriptorSigResponse.bytes,
    ...(artifactSignatureBytes ? { artifactSignatureBytes } : {}),
    ...(checksumsSignatureBytes ? { checksumsSignatureBytes } : {}),
    ...(installedReleaseBytes ? { installedReleaseBytes } : {}),
    ...(installedReleaseSignatureBytes ? { installedReleaseSignatureBytes } : {}),
    descriptorUrl: descriptorResponse.finalUrl
  }
}

/**
 * Verify a candidate release's signed `installed-release.json` anchor against
 * the delegated key, role, channel, v2 manifest hash, artifact hash, and
 * normative criticalFiles[] before staging or rotation (F24-01 / ZCU-03).
 */
export function verifyCandidateInstalledAnchor(input: {
  readonly anchorBytes: Buffer
  readonly anchorSignatureBytes: Buffer
  readonly manifest: UpdateManifestV2
  readonly manifestSha256: string
  readonly asset: UpdateAsset
  readonly publicKeys: Readonly<Record<string, string>>
  readonly revokedKeyIds: ReadonlySet<string>
  readonly keyRoles: KeyRoleMap
}): void {
  const verification = verifyDetachedEd25519Signature({
    fileBytes: input.anchorBytes,
    expectedFileName: 'installed-release.json',
    signatureBytes: input.anchorSignatureBytes,
    publicKeys: input.publicKeys,
    revokedKeyIds: input.revokedKeyIds
  })
  assertKeyAuthorizedForRoleAndChannel({
    keyId: verification.keyId,
    expectedRole: expectedRoleForChannel(input.manifest.channel),
    channel: input.manifest.channel,
    keyRoles: input.keyRoles
  })
  let raw: unknown
  try {
    raw = JSON.parse(input.anchorBytes.toString('utf8'))
  } catch (error) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'Candidate installed-release.json is not valid JSON', {
      cause: error
    })
  }
  const parsed = installedReleaseAnchorSchema.safeParse(raw)
  if (!parsed.success) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'Candidate installed-release.json does not match anchor schema')
  }
  const anchor = parsed.data
  const criticalError = validateNormativeCriticalFiles(anchor.criticalFiles, 'windows')
  if (criticalError) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', `Candidate anchor criticalFiles invalid: ${criticalError}`)
  }
  if (anchor.version !== input.manifest.version || anchor.channel !== input.manifest.channel) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'Candidate anchor version/channel does not match manifest')
  }
  if (!safeHexEqual(anchor.manifestSha256, input.manifestSha256)) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'Candidate anchor manifestSha256 does not match manifest')
  }
  if (!safeHexEqual(anchor.artifactSha256, input.asset.sha256)) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'Candidate anchor artifactSha256 does not match manifest asset')
  }
  for (const entry of anchor.criticalFiles) {
    const manifestEntry = input.manifest.criticalFiles.find((item) => item.path === entry.path)
    if (!manifestEntry || manifestEntry.size !== entry.size || !safeHexEqual(manifestEntry.sha256, entry.sha256)) {
      throw new UpdaterError(
        'HELPER_ANCHOR_INVALID',
        `Candidate anchor critical file mismatch vs manifest: ${entry.path}`
      )
    }
  }
}

export function verifyArtifactFile(filePath: string, asset: UpdateAsset): { readonly size: number } {
  let stats: fs.Stats
  try {
    stats = fs.statSync(filePath)
  } catch (error) {
    throw new UpdaterError('DOWNLOAD_FAILED', 'Artifact file is missing', { cause: error })
  }
  if (!stats.isFile()) throw new UpdaterError('DOWNLOAD_FAILED', 'Artifact path is not a regular file')
  if (stats.size !== asset.size) {
    throw new UpdaterError(
      'SIZE_MISMATCH',
      `Artifact size mismatch: expected ${asset.size} bytes, received ${stats.size}`
    )
  }
  const actualSha256 = hashFileHex(filePath, 'sha256')
  const actualSha512 = hashFileHex(filePath, 'sha512')
  if (!safeHexEqual(actualSha256, asset.sha256)) {
    throw new UpdaterError('HASH_MISMATCH', 'Artifact SHA-256 does not match the signed manifest')
  }
  if (!safeHexEqual(actualSha512, asset.sha512)) {
    throw new UpdaterError('HASH_MISMATCH', 'Artifact SHA-512 does not match the signed manifest')
  }
  return { size: stats.size }
}

/**
 * Verify direct detached Ed25519 signature over the exact ZIP artifact bytes
 * (CC-01). Also checks key role and channel authorization (ZCU-02).
 */
export function verifyArtifactSignature(input: {
  readonly filePath: string
  readonly asset: UpdateAsset
  readonly signatureBytes: Buffer
  readonly channel: UpdateChannel
  readonly publicKeys: Readonly<Record<string, string>>
  readonly revokedKeyIds?: ReadonlySet<string>
  readonly keyRoles?: KeyRoleMap
}): { readonly keyId: string; readonly sha256: string } {
  const fileBytes = fs.readFileSync(input.filePath)
  const verification = verifyDetachedEd25519Signature({
    fileBytes,
    expectedFileName: input.asset.name,
    signatureBytes: input.signatureBytes,
    publicKeys: input.publicKeys,
    revokedKeyIds: input.revokedKeyIds
  })
  assertKeyAuthorizedForRoleAndChannel({
    keyId: verification.keyId,
    expectedRole: expectedRoleForChannel(input.channel),
    channel: input.channel,
    keyRoles: input.keyRoles
  })
  if (!safeHexEqual(verification.sha256, input.asset.sha256)) {
    throw new UpdaterError('HASH_MISMATCH', 'Direct artifact signature SHA-256 does not match manifest asset SHA-256')
  }
  return { keyId: verification.keyId, sha256: verification.sha256 }
}

/**
 * Verify every normative critical file in the extracted tree against the
 * signed v2 manifest `criticalFiles[]` (CC-02 / ZCU-10).
 */
export function verifyCriticalFiles(
  extractedRoot: string,
  criticalFiles: readonly { readonly path: string; readonly sha256: string; readonly size: number }[]
): void {
  for (const entry of criticalFiles) {
    const target = `${extractedRoot}/${entry.path}`
    let stats: fs.Stats
    try {
      stats = fs.lstatSync(target)
    } catch (error) {
      throw new UpdaterError('CRITICAL_FILE_INVALID', `Critical file missing: ${entry.path}`, { cause: error })
    }
    if (stats.isSymbolicLink() || !stats.isFile() || stats.nlink > 1) {
      throw new UpdaterError('CRITICAL_FILE_INVALID', `Critical file is unsafe: ${entry.path}`)
    }
    if (stats.size !== entry.size) {
      throw new UpdaterError('CRITICAL_FILE_INVALID', `Critical file size mismatch: ${entry.path}`)
    }
    if (!safeHexEqual(hashFileHex(target, 'sha256'), entry.sha256)) {
      throw new UpdaterError('CRITICAL_FILE_INVALID', `Critical file SHA-256 mismatch: ${entry.path}`)
    }
  }
}

/**
 * Verify detached Ed25519 signature over `SHA256SUMS.txt` (CC-02).
 */
export function verifyChecksumsSignature(input: {
  readonly extractedRoot: string
  readonly signatureBytes: Buffer
  readonly channel: UpdateChannel
  readonly publicKeys: Readonly<Record<string, string>>
  readonly revokedKeyIds?: ReadonlySet<string>
  readonly keyRoles?: KeyRoleMap
}): void {
  const checksumsPath = `${input.extractedRoot}/SHA256SUMS.txt`
  const fileBytes = fs.readFileSync(checksumsPath)
  const verification = verifyDetachedEd25519Signature({
    fileBytes,
    expectedFileName: 'SHA256SUMS.txt',
    signatureBytes: input.signatureBytes,
    publicKeys: input.publicKeys,
    revokedKeyIds: input.revokedKeyIds
  })
  assertKeyAuthorizedForRoleAndChannel({
    keyId: verification.keyId,
    expectedRole: expectedRoleForChannel(input.channel),
    channel: input.channel,
    keyRoles: input.keyRoles
  })
}

function safeHexEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, 'utf8')
  const rightBuffer = Buffer.from(right, 'utf8')
  if (leftBuffer.length !== rightBuffer.length) return false
  return timingSafeEqual(leftBuffer, rightBuffer)
}
