import { timingSafeEqual } from 'node:crypto'
import fs from 'node:fs'

import {
  channelDescriptorSchema,
  updateManifestSchema,
  type ChannelDescriptor,
  type UpdateAsset,
  type UpdateManifest
} from '@shared/updater/contracts'
import {
  channelDescriptorFileName,
  compareReleaseVersions,
  evaluateUpgradeRules,
  type UpdateChannel
} from '@shared/updater/versions'

import {
  descriptorUrlForChannel,
  resolvePlatformTarget,
  type UpdaterFeedConfig,
  type UpdaterPlatformTarget
} from './config'
import { UpdaterError } from './errors'
import { hashBufferHex, hashFileHex } from './fs'
import type { UpdaterHttpClient } from './network'
import { verifyDetachedEd25519Signature } from './signature'

const DESCRIPTOR_MAX_BYTES = 256 * 1024
const MANIFEST_MAX_BYTES = 1024 * 1024
const SIGNATURE_MAX_BYTES = 64 * 1024

export interface UpdateCandidate {
  readonly channel: UpdateChannel
  readonly descriptor: ChannelDescriptor
  readonly manifest: UpdateManifest
  readonly asset: UpdateAsset
  readonly descriptorKeyId: string
  readonly manifestKeyId: string
  readonly descriptorSha256: string
  readonly manifestSha256: string
  readonly manifestBytes: Buffer
  readonly manifestSignatureBytes: Buffer
  readonly descriptorBytes: Buffer
  readonly descriptorSignatureBytes: Buffer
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

export function selectUpdaterAsset(manifest: UpdateManifest, target: UpdaterPlatformTarget): UpdateAsset {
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
  const entryUrl = descriptorUrlForChannel(input.channel, input.config)
  const expectedDescriptorFile = channelDescriptorFileName(input.channel)
  assertBasenameMatches(entryUrl, expectedDescriptorFile, 'DESCRIPTOR_INVALID')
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
    publicKeys: input.config.publicKeys,
    revokedKeyIds: input.config.revokedKeyIds
  })
  let rawDescriptor: unknown
  try {
    rawDescriptor = JSON.parse(descriptorResponse.bytes.toString('utf8'))
  } catch (error) {
    throw new UpdaterError('DESCRIPTOR_INVALID', 'Channel descriptor is not valid JSON', { cause: error })
  }
  const descriptorParsed = channelDescriptorSchema.safeParse(rawDescriptor)
  if (!descriptorParsed.success) {
    throw new UpdaterError('DESCRIPTOR_INVALID', 'Channel descriptor does not match schema v1')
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
    publicKeys: input.config.publicKeys,
    revokedKeyIds: input.config.revokedKeyIds
  })
  let rawManifest: unknown
  try {
    rawManifest = JSON.parse(manifestResponse.bytes.toString('utf8'))
  } catch (error) {
    throw new UpdaterError('MANIFEST_INVALID', 'Update manifest is not valid JSON', { cause: error })
  }
  const manifestParsed = updateManifestSchema.safeParse(rawManifest)
  if (!manifestParsed.success) {
    throw new UpdaterError('MANIFEST_INVALID', 'Update manifest does not match schema v1')
  }
  const manifest = manifestParsed.data
  if (manifest.channel !== descriptor.channel) {
    throw new UpdaterError('FEED_CHANNEL_MISMATCH', 'Manifest channel does not match descriptor channel')
  }
  if (manifest.version !== descriptor.latestVersion) {
    throw new UpdaterError('FEED_INVALID', 'Manifest version does not match descriptor latestVersion')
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
  return {
    channel: input.channel,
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
    descriptorUrl: descriptorResponse.finalUrl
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

function safeHexEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, 'utf8')
  const rightBuffer = Buffer.from(right, 'utf8')
  if (leftBuffer.length !== rightBuffer.length) return false
  return timingSafeEqual(leftBuffer, rightBuffer)
}
