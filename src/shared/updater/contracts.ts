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
      type: z.enum(['authenticode', 'ed25519-artifact', 'checksum-signature', 'none']),
      status: z.enum(['valid', 'unsigned', 'not-verified']),
      authenticodeStatus: z.enum(['valid', 'unsigned']).optional(),
      artifactSignatureUrl: httpsUrlSchema('artifact signature URL').optional(),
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

// ---------------------------------------------------------------------------
// Zero-cost v2 contracts (MISSION 024-D: ZCU-01..04, ZCU-10)
// ---------------------------------------------------------------------------

/**
 * Normative critical file set for Windows x64 portable releases (ZCU-10).
 * The rendered `apply-update.cjs` helper script injects compiled authority at
 * runtime and is intentionally excluded from static file hashing; its template
 * is authenticated via `resources/app.asar` and the signed manifest.
 */
export const NORMATIVE_CRITICAL_FILES = [
  'CHATSY STUDIO.exe',
  'resources/app.asar',
  'chatsy-portable.json',
  'SHA256SUMS.txt'
] as const

export const releaseKeyRoleSchema = z.enum(['root-recovery', 'prod-primary', 'dev-internal'])

export const criticalFileEntrySchema = z.strictObject({
  path: z
    .string()
    .min(1)
    .max(255)
    .refine(
      (value) => !value.startsWith('/') && !/^[A-Za-z]:/.test(value) && !value.includes('..') && !value.includes('\\'),
      {
        message: 'critical file path must be a normalized relative POSIX path'
      }
    ),
  sha256: z.string().regex(sha256Pattern),
  size: z.number().int().positive()
})

export const multiSignatureEnvelopeSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    algorithm: z.literal('ed25519'),
    file: z.string().min(1).max(255),
    sha256: z.string().regex(sha256Pattern),
    signatures: z
      .array(
        z.strictObject({
          keyId: z.string().min(1).max(128),
          signature: z.string().min(1).max(1024).regex(base64Pattern)
        })
      )
      .min(1)
      .max(16)
  })
  .superRefine((envelope, context) => {
    const seen = new Set<string>()
    for (const [index, entry] of envelope.signatures.entries()) {
      if (seen.has(entry.keyId)) {
        context.addIssue({
          code: 'custom',
          path: ['signatures', index, 'keyId'],
          message: `duplicate signature keyId ${entry.keyId}`
        })
      }
      seen.add(entry.keyId)
    }
  })

export const rootPolicyKeyEntrySchema = z.strictObject({
  keyId: z.string().min(1).max(128),
  role: releaseKeyRoleSchema,
  publicKeyPem: z.string().min(32).max(4096),
  channels: z.array(updateChannelSchema).min(1).max(3),
  expiresAt: z.string().regex(isoUtcPattern).optional()
})

/**
 * Threshold-signed offline root policy (2-of-3 recommended/required by default).
 * Revocations issued here persist locally and cannot be dropped by a primary-
 * signed channel descriptor with a higher sequence (ZCU-02).
 */
export const rootPolicySchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    product: z.literal('CHATSY STUDIO'),
    rootVersion: z.number().int().positive(),
    issuedAt: z.string().regex(isoUtcPattern),
    expires: z.string().regex(isoUtcPattern),
    minimumRootVersion: z.number().int().positive(),
    threshold: z.number().int().min(2).max(9),
    keys: z.array(rootPolicyKeyEntrySchema).min(1).max(32),
    revokedKeyIds: z.array(z.string().min(1).max(128)).max(128),
    revokedVersions: z.array(releaseVersionSchema).max(256)
  })
  .superRefine((policy, context) => {
    if (policy.minimumRootVersion > policy.rootVersion) {
      context.addIssue({
        code: 'custom',
        path: ['minimumRootVersion'],
        message: 'minimumRootVersion cannot exceed rootVersion'
      })
    }
    if (Date.parse(policy.expires) <= Date.parse(policy.issuedAt)) {
      context.addIssue({
        code: 'custom',
        path: ['expires'],
        message: 'root policy expires must be after issuedAt'
      })
    }
    const seen = new Set<string>()
    for (const [index, key] of policy.keys.entries()) {
      if (seen.has(key.keyId)) {
        context.addIssue({
          code: 'custom',
          path: ['keys', index, 'keyId'],
          message: `duplicate keyId ${key.keyId}`
        })
      }
      seen.add(key.keyId)
    }
  })

/**
 * Channel descriptor v2 adds monotonic `sequence`, anti-freeze `expires`,
 * snapshot binding `manifestSha256`, and optional `revokedVersions`.
 * Primary descriptors deliberately CANNOT carry `revokedKeyIds` (ZCU-02).
 */
export const channelDescriptorV2Schema = z
  .strictObject({
    schemaVersion: z.literal(2),
    product: z.literal('CHATSY STUDIO'),
    channel: updateChannelSchema,
    sequence: z.number().int().positive(),
    publishedAt: z.string().regex(isoUtcPattern),
    expires: z.string().regex(isoUtcPattern),
    latestVersion: releaseVersionSchema,
    releaseTag: z.string().min(2).max(80),
    manifestFile: z.string().min(1).max(255),
    manifestSha256: z.string().regex(sha256Pattern),
    manifestUrl: httpsUrlSchema('manifest URL'),
    manifestSignatureUrl: httpsUrlSchema('manifest signature URL'),
    minimumUpdaterVersion: releaseVersionSchema.optional(),
    revokedVersions: z.array(releaseVersionSchema).max(256).optional()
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
    if (Date.parse(descriptor.expires) <= Date.parse(descriptor.publishedAt)) {
      context.addIssue({ code: 'custom', path: ['expires'], message: 'expires must be after publishedAt' })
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
      const basename = decodeURIComponent(new URL(descriptor.manifestUrl).pathname.split('/').pop() ?? '')
      if (basename !== descriptor.manifestFile) {
        context.addIssue({ code: 'custom', path: ['manifestUrl'], message: 'manifestUrl basename mismatch' })
      }
      const sigBasename = decodeURIComponent(new URL(descriptor.manifestSignatureUrl).pathname.split('/').pop() ?? '')
      if (sigBasename !== `${descriptor.manifestFile}.sig.json`) {
        context.addIssue({
          code: 'custom',
          path: ['manifestSignatureUrl'],
          message: 'manifestSignatureUrl must point to <manifestFile>.sig.json'
        })
      }
    } catch {
      // Handled by URL schema.
    }
  })

export const attestationMetadataSchema = z.strictObject({
  bundleUrl: httpsUrlSchema('attestation bundle URL').optional(),
  sha256: z.string().regex(sha256Pattern).optional(),
  repositoryId: z.string().min(1).max(64).optional(),
  signerWorkflow: z.string().min(1).max(255).optional()
})

export function validateNormativeCriticalFiles(
  entries: readonly { readonly path: string; readonly sha256: string; readonly size: number }[],
  platform: 'windows' | 'linux'
): string | null {
  if (platform !== 'windows') return null
  const expected = new Set<string>(NORMATIVE_CRITICAL_FILES)
  const seen = new Set<string>()
  for (const entry of entries) {
    if (seen.has(entry.path)) return `duplicate critical file ${entry.path}`
    if (!expected.has(entry.path)) return `unexpected critical file ${entry.path}`
    seen.add(entry.path)
  }
  for (const required of expected) {
    if (!seen.has(required)) return `missing critical file ${required}`
  }
  return null
}

export const updateManifestV2Schema = z
  .strictObject({
    schemaVersion: z.literal(2),
    product: z.literal('CHATSY STUDIO'),
    channel: updateChannelSchema,
    version: releaseVersionSchema,
    releasedAt: z.string().regex(isoUtcPattern),
    requiresDataBackup: z.boolean(),
    notesUrl: httpsUrlSchema('notes URL').optional(),
    minimumVersion: releaseVersionSchema.optional(),
    criticalFiles: z.array(criticalFileEntrySchema).min(1).max(16),
    checksumsSignatureUrl: httpsUrlSchema('checksums signature URL').optional(),
    installedReleaseUrl: httpsUrlSchema('installed release anchor URL').optional(),
    installedReleaseSignatureUrl: httpsUrlSchema('installed release anchor signature URL').optional(),
    attestation: attestationMetadataSchema.optional(),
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
    let hasWindowsAsset = false
    for (const [index, asset] of manifest.assets.entries()) {
      const key = `${asset.platform}:${asset.arch}:${asset.kind}`
      if (keys.has(key)) {
        context.addIssue({ code: 'custom', path: ['assets', index], message: `duplicate asset target ${key}` })
      }
      keys.add(key)
      if (asset.platform === 'windows') {
        hasWindowsAsset = true
        const expectedName = `CHATSY-STUDIO-${manifest.version}-win-x64-portable.zip`
        if (asset.name !== expectedName) {
          context.addIssue({
            code: 'custom',
            path: ['assets', index, 'name'],
            message: `asset name must be ${expectedName}`
          })
        }
        // In v2, Windows assets must declare direct Ed25519 artifact signing or valid Authenticode + Ed25519.
        if (asset.signature.type !== 'ed25519-artifact') {
          context.addIssue({
            code: 'custom',
            path: ['assets', index, 'signature', 'type'],
            message: 'v2 Windows assets must use signature.type "ed25519-artifact"'
          })
        }
        if (!asset.signature.authenticodeStatus) {
          context.addIssue({
            code: 'custom',
            path: ['assets', index, 'signature', 'authenticodeStatus'],
            message: 'v2 Windows assets must declare authenticodeStatus ("valid" or "unsigned")'
          })
        }
        if (!asset.signature.artifactSignatureUrl) {
          context.addIssue({
            code: 'custom',
            path: ['assets', index, 'signature', 'artifactSignatureUrl'],
            message: 'v2 Windows assets must include artifactSignatureUrl (<asset>.sig.json)'
          })
        } else {
          try {
            const sigName = decodeURIComponent(
              new URL(asset.signature.artifactSignatureUrl).pathname.split('/').pop() ?? ''
            )
            if (sigName !== `${asset.name}.sig.json`) {
              context.addIssue({
                code: 'custom',
                path: ['assets', index, 'signature', 'artifactSignatureUrl'],
                message: 'artifactSignatureUrl basename must be <asset>.sig.json'
              })
            }
          } catch {
            // Handled by URL schema.
          }
        }
      }
    }
    if (hasWindowsAsset) {
      const error = validateNormativeCriticalFiles(manifest.criticalFiles, 'windows')
      if (error) context.addIssue({ code: 'custom', path: ['criticalFiles'], message: error })
      if (manifest.checksumsSignatureUrl) {
        try {
          const base = decodeURIComponent(new URL(manifest.checksumsSignatureUrl).pathname.split('/').pop() ?? '')
          if (base !== 'SHA256SUMS.txt.sig.json') {
            context.addIssue({
              code: 'custom',
              path: ['checksumsSignatureUrl'],
              message: 'checksumsSignatureUrl must point to SHA256SUMS.txt.sig.json'
            })
          }
        } catch {
          // Handled by URL schema.
        }
      }
      if (manifest.installedReleaseUrl) {
        try {
          const base = decodeURIComponent(new URL(manifest.installedReleaseUrl).pathname.split('/').pop() ?? '')
          if (base !== 'installed-release.json') {
            context.addIssue({
              code: 'custom',
              path: ['installedReleaseUrl'],
              message: 'installedReleaseUrl must point to installed-release.json'
            })
          }
        } catch {
          // Handled by URL schema.
        }
      }
      if (manifest.installedReleaseSignatureUrl) {
        try {
          const base = decodeURIComponent(
            new URL(manifest.installedReleaseSignatureUrl).pathname.split('/').pop() ?? ''
          )
          if (base !== 'installed-release.json.sig.json') {
            context.addIssue({
              code: 'custom',
              path: ['installedReleaseSignatureUrl'],
              message: 'installedReleaseSignatureUrl must point to installed-release.json.sig.json'
            })
          }
        } catch {
          // Handled by URL schema.
        }
      }
    }
    if (manifest.minimumVersion && isValidReleaseVersion(manifest.minimumVersion)) {
      if (versionCoreCompare(manifest.minimumVersion, manifest.version) > 0) {
        context.addIssue({
          code: 'custom',
          path: ['minimumVersion'],
          message: 'minimumVersion cannot be newer than version'
        })
      }
    }
  })

/**
 * Signed installed-release anchor (ZCU-03). Must be signed by an authorized
 * release key (`prod-primary` or `dev-internal` matching the build) and bound
 * to `state.lastHealthyRelease`; an unsigned local JSON is never trusted.
 */
export const installedReleaseAnchorSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    product: z.literal('CHATSY STUDIO'),
    version: releaseVersionSchema,
    channel: updateChannelSchema,
    manifestSha256: z.string().regex(sha256Pattern),
    artifactSha256: z.string().regex(sha256Pattern),
    criticalFiles: z.array(criticalFileEntrySchema).min(1).max(16),
    installedAt: z.string().regex(isoUtcPattern)
  })
  .superRefine((anchor, context) => {
    const error = validateNormativeCriticalFiles(anchor.criticalFiles, 'windows')
    if (error) context.addIssue({ code: 'custom', path: ['criticalFiles'], message: error })
  })

export const anyChannelDescriptorSchema = z.union([channelDescriptorSchema, channelDescriptorV2Schema])
export const anyUpdateManifestSchema = z.union([updateManifestSchema, updateManifestV2Schema])

export type UpdateAsset = z.infer<typeof updateAssetSchema>
export type UpdateManifest = z.infer<typeof updateManifestSchema>
export type UpdateManifestV2 = z.infer<typeof updateManifestV2Schema>
export type AnyUpdateManifest = z.infer<typeof anyUpdateManifestSchema>
export type ChannelDescriptor = z.infer<typeof channelDescriptorSchema>
export type ChannelDescriptorV2 = z.infer<typeof channelDescriptorV2Schema>
export type AnyChannelDescriptor = z.infer<typeof anyChannelDescriptorSchema>
export type SignatureEnvelope = z.infer<typeof signatureEnvelopeSchema>
export type MultiSignatureEnvelope = z.infer<typeof multiSignatureEnvelopeSchema>
export type RootPolicy = z.infer<typeof rootPolicySchema>
export type RootPolicyKeyEntry = z.infer<typeof rootPolicyKeyEntrySchema>
export type ReleaseKeyRole = z.infer<typeof releaseKeyRoleSchema>
export type CriticalFileEntry = z.infer<typeof criticalFileEntrySchema>
export type InstalledReleaseAnchor = z.infer<typeof installedReleaseAnchorSchema>
