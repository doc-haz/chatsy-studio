import * as z from 'zod'

import {
  RELEASE_VERSION_PATTERN,
  UPDATE_CHANNELS,
  channelForVersion,
  isValidReleaseVersion,
  type ParsedReleaseVersion,
  type UpdateChannel
} from './versions'

const isoUtcPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/
const sha256Pattern = /^[a-f0-9]{64}$/
const sha512Pattern = /^[a-f0-9]{128}$/
const base64Pattern = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/

function isPublicHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

function httpsUrlSchema(description: string) {
  return z
    .string()
    .min(1)
    .max(2048)
    .refine(isPublicHttpsUrl, { message: `${description} must be an HTTPS URL without credentials` })
}

export const updateChannelSchema = z.enum(UPDATE_CHANNELS as unknown as [UpdateChannel, ...UpdateChannel[]])

export const releaseVersionSchema = z
  .string()
  .min(5)
  .max(64)
  .refine((value) => RELEASE_VERSION_PATTERN.test(value) && isValidReleaseVersion(value), {
    message: 'expected SemVer release version (X.Y.Z or X.Y.Z-(beta|rc|dev).N without build metadata)'
  })

export const updateAssetSchema = z
  .strictObject({
    platform: z.enum(['windows', 'linux']),
    arch: z.literal('x64'),
    kind: z.enum(['portable-zip', 'appimage', 'tar.gz', 'deb', 'rpm']),
    name: z
      .string()
      .min(1)
      .max(255)
      .refine((value) => !/[\\/]/.test(value) && value !== '.' && value !== '..', {
        message: 'asset name must be a single path component'
      }),
    url: httpsUrlSchema('asset URL'),
    size: z
      .number()
      .int()
      .positive()
      .max(4 * 1024 * 1024 * 1024),
    sha256: z.string().regex(sha256Pattern),
    sha512: z.string().regex(sha512Pattern),
    signature: z.strictObject({
      type: z.enum(['authenticode', 'checksum-signature', 'none']),
      status: z.enum(['valid', 'unsigned', 'not-verified']),
      keyId: z.string().min(1).max(128).optional(),
      value: z.string().max(8192).optional()
    })
  })
  .superRefine((asset, context) => {
    const expectedKind = asset.platform === 'windows' ? 'portable-zip' : 'tar.gz'
    const updaterManaged = expectedKind === asset.kind
    if (!updaterManaged && !['appimage', 'deb', 'rpm'].includes(asset.kind)) {
      context.addIssue({ code: 'custom', message: `unsupported asset kind ${asset.kind} for ${asset.platform}` })
    }
    if (asset.platform === 'windows' && asset.kind !== 'portable-zip') {
      context.addIssue({ code: 'custom', message: 'windows updater assets must be portable-zip' })
    }
    if (asset.platform === 'linux' && asset.kind === 'portable-zip') {
      context.addIssue({ code: 'custom', message: 'linux updater assets cannot be portable-zip' })
    }
    try {
      const pathname = new URL(asset.url).pathname
      const basename = decodeURIComponent(pathname.slice(pathname.lastIndexOf('/') + 1))
      if (basename !== asset.name) {
        context.addIssue({ code: 'custom', message: 'asset URL basename must match asset name' })
      }
    } catch {
      // URL validity is already reported by the field schema.
    }
  })

export const updateManifestSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    product: z.literal('CHATSY STUDIO'),
    channel: updateChannelSchema,
    version: releaseVersionSchema,
    releasedAt: z.string().regex(isoUtcPattern),
    requiresDataBackup: z.boolean(),
    notesUrl: httpsUrlSchema('notes URL').optional(),
    minimumVersion: releaseVersionSchema.optional(),
    assets: z.array(updateAssetSchema).min(1).max(32)
  })
  .superRefine((manifest, context) => {
    if (channelForVersion(manifest.version) !== manifest.channel) {
      context.addIssue({
        code: 'custom',
        path: ['channel'],
        message: 'manifest channel does not match version prerelease channel'
      })
    }
    const keys = new Set<string>()
    for (const [index, asset] of manifest.assets.entries()) {
      const key = `${asset.platform}:${asset.arch}:${asset.kind}`
      if (keys.has(key)) {
        context.addIssue({ code: 'custom', path: ['assets', index], message: `duplicate asset target ${key}` })
      }
      keys.add(key)
      const expectedName =
        asset.platform === 'windows'
          ? `CHATSY-STUDIO-${manifest.version}-win-x64-portable.zip`
          : asset.platform === 'linux' && asset.kind === 'tar.gz'
            ? `CHATSY-STUDIO-${manifest.version}-linux-x64.tar.gz`
            : null
      if (expectedName && asset.name !== expectedName) {
        context.addIssue({
          code: 'custom',
          path: ['assets', index, 'name'],
          message: `asset name must be ${expectedName}`
        })
      }
    }
    if (manifest.minimumVersion && isValidReleaseVersion(manifest.minimumVersion)) {
      // minimumVersion must not be higher than the delivered version.
      const compare = versionCoreCompare(manifest.minimumVersion, manifest.version)
      if (compare > 0) {
        context.addIssue({
          code: 'custom',
          path: ['minimumVersion'],
          message: 'minimumVersion cannot be newer than version'
        })
      }
    }
  })

function versionCoreCompare(left: string, right: string): number {
  const parse = (value: string): ParsedReleaseVersion | null => {
    const match = RELEASE_VERSION_PATTERN.exec(value)
    if (!match) return null
    return {
      major: Number(match[1]),
      minor: Number(match[2]),
      patch: Number(match[3]),
      prerelease: match[4] ? { kind: match[4] as 'beta' | 'rc' | 'dev', number: Number(match[5]) } : null,
      raw: value
    }
  }
  const a = parse(left)
  const b = parse(right)
  if (!a || !b) return 0
  const core = a.major - b.major || a.minor - b.minor || a.patch - b.patch
  if (core !== 0) return core
  if (!a.prerelease && b.prerelease) return 1
  if (a.prerelease && !b.prerelease) return -1
  return 0
}

export const channelDescriptorSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    product: z.literal('CHATSY STUDIO'),
    channel: updateChannelSchema,
    latestVersion: releaseVersionSchema,
    releaseTag: z.string().min(2).max(80),
    manifestFile: z.string().min(1).max(255),
    manifestUrl: httpsUrlSchema('manifest URL'),
    manifestSignatureUrl: httpsUrlSchema('manifest signature URL'),
    publishedAt: z.string().regex(isoUtcPattern),
    minimumUpdaterVersion: releaseVersionSchema.optional()
  })
  .superRefine((descriptor, context) => {
    if (channelForVersion(descriptor.latestVersion) !== descriptor.channel) {
      context.addIssue({
        code: 'custom',
        path: ['channel'],
        message: 'descriptor channel does not match latestVersion prerelease channel'
      })
    }
    if (descriptor.releaseTag !== `v${descriptor.latestVersion}`) {
      context.addIssue({ code: 'custom', path: ['releaseTag'], message: 'releaseTag must be v<latestVersion>' })
    }
    const expectedManifest = `chatsy-update-manifest-${descriptor.latestVersion}.json`
    if (descriptor.manifestFile !== expectedManifest) {
      context.addIssue({
        code: 'custom',
        path: ['manifestFile'],
        message: `manifestFile must be ${expectedManifest}`
      })
    }
    try {
      const basename = new URL(descriptor.manifestUrl).pathname.split('/').pop()
      if (decodeURIComponent(basename ?? '') !== descriptor.manifestFile) {
        context.addIssue({
          code: 'custom',
          path: ['manifestUrl'],
          message: 'manifestUrl basename must match manifestFile'
        })
      }
      const signatureBasename = new URL(descriptor.manifestSignatureUrl).pathname.split('/').pop()
      if (decodeURIComponent(signatureBasename ?? '') !== `${descriptor.manifestFile}.sig.json`) {
        context.addIssue({
          code: 'custom',
          path: ['manifestSignatureUrl'],
          message: 'manifestSignatureUrl must point to <manifestFile>.sig.json'
        })
      }
    } catch {
      // URL validity is reported by the field schema.
    }
  })

export const signatureEnvelopeSchema = z.strictObject({
  schemaVersion: z.literal(1),
  algorithm: z.literal('ed25519'),
  keyId: z.string().min(1).max(128),
  file: z.string().min(1).max(255),
  sha256: z.string().regex(sha256Pattern),
  signature: z.string().min(1).max(1024).regex(base64Pattern)
})

export type UpdateAsset = z.infer<typeof updateAssetSchema>
export type UpdateManifest = z.infer<typeof updateManifestSchema>
export type ChannelDescriptor = z.infer<typeof channelDescriptorSchema>
export type SignatureEnvelope = z.infer<typeof signatureEnvelopeSchema>
