import { describe, expect, it } from 'vitest'

import { createTestRelease } from '../../../main/updater/__tests__/fixtures'
import {
  channelDescriptorSchema,
  channelDescriptorV2Schema,
  rootPolicySchema,
  signatureEnvelopeSchema,
  updateManifestSchema,
  updateManifestV2Schema
} from '../contracts'

function validManifest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const version = (overrides.version as string | undefined) ?? '0.3.0'
  const channel = (overrides.channel as string | undefined) ?? 'stable'
  const assetName = `CHATSY-STUDIO-${version}-win-x64-portable.zip`
  return {
    schemaVersion: 1,
    product: 'CHATSY STUDIO',
    channel,
    version,
    releasedAt: '2026-12-20T12:00:00.000Z',
    requiresDataBackup: false,
    notesUrl: `https://github.com/doc-haz/chatsy-studio/releases/tag/v${version}`,
    assets: [
      {
        platform: 'windows',
        arch: 'x64',
        kind: 'portable-zip',
        name: assetName,
        url: `https://github.com/doc-haz/chatsy-studio/releases/download/v${version}/${assetName}`,
        size: 123,
        sha256: 'a'.repeat(64),
        sha512: 'b'.repeat(128),
        signature: { type: 'authenticode', status: 'valid' }
      }
    ],
    ...overrides
  }
}

function validDescriptor(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 1,
    product: 'CHATSY STUDIO',
    channel: 'stable',
    latestVersion: '0.3.0',
    releaseTag: 'v0.3.0',
    manifestFile: 'chatsy-update-manifest-0.3.0.json',
    manifestUrl: 'https://github.com/doc-haz/chatsy-studio/releases/download/v0.3.0/chatsy-update-manifest-0.3.0.json',
    manifestSignatureUrl:
      'https://github.com/doc-haz/chatsy-studio/releases/download/v0.3.0/chatsy-update-manifest-0.3.0.json.sig.json',
    publishedAt: '2026-12-20T12:00:00.000Z',
    ...overrides
  }
}

describe('update manifest schema v1', () => {
  it('accepts stable, beta and dev manifests matching their channel', () => {
    expect(updateManifestSchema.safeParse(validManifest()).success).toBe(true)
    expect(
      updateManifestSchema.safeParse(
        validManifest({
          channel: 'beta',
          version: '0.3.0-rc.2'
        })
      ).success
    ).toBe(true)
    expect(
      updateManifestSchema.safeParse(
        validManifest({
          channel: 'dev',
          version: '0.3.0-dev.4'
        })
      ).success
    ).toBe(true)
  })

  it.each([
    ['channel mismatch', { channel: 'beta' }],
    ['invalid channel/version pair', { version: '0.3.0-beta.1' }],
    ['HTTP notes URL', { notesUrl: 'http://example.test/notes' }],
    ['HTTP asset URL', { assets: [{ ...validAsset(), url: 'http://example.test/a.zip' }] }],
    ['credentials in URL', { assets: [{ ...validAsset(), url: 'https://user:pass@example.test/a.zip' }] }],
    ['supports only one asset per target', { assets: [validAsset(), validAsset()] }],
    ['missing asset', { assets: [] }],
    ['wrong asset name', { assets: [{ ...validAsset(), name: 'other.zip' }] }],
    ['url basename mismatch', { assets: [{ ...validAsset(), url: 'https://example.test/other.zip' }] }],
    ['invalid hash', { assets: [{ ...validAsset(), sha256: 'short' }] }],
    ['unknown top-level field', { extra: true }],
    ['minimumVersion newer than version', { minimumVersion: '0.4.0' }],
    ['build metadata', { version: '0.3.0+meta' }]
  ])('rejects %s', (_label, overrides) => {
    expect(updateManifestSchema.safeParse(validManifest(overrides)).success).toBe(false)
  })
})

function validAsset(): Record<string, unknown> {
  return {
    platform: 'windows',
    arch: 'x64',
    kind: 'portable-zip',
    name: 'CHATSY-STUDIO-0.3.0-win-x64-portable.zip',
    url: 'https://example.test/CHATSY-STUDIO-0.3.0-win-x64-portable.zip',
    size: 12,
    sha256: 'a'.repeat(64),
    sha512: 'b'.repeat(128),
    signature: { type: 'none', status: 'unsigned' }
  }
}

describe('channel descriptor and signature envelope', () => {
  it('accepts a valid descriptor and rejects mismatches', () => {
    expect(channelDescriptorSchema.safeParse(validDescriptor()).success).toBe(true)
    expect(channelDescriptorSchema.safeParse(validDescriptor({ channel: 'beta' })).success).toBe(false)
    expect(channelDescriptorSchema.safeParse(validDescriptor({ releaseTag: 'v9.9.9' })).success).toBe(false)
    expect(channelDescriptorSchema.safeParse(validDescriptor({ manifestFile: 'other.json' })).success).toBe(false)
    expect(
      channelDescriptorSchema.safeParse(
        validDescriptor({
          manifestUrl: 'http://example.test/chatsy-update-manifest-0.3.0.json'
        })
      ).success
    ).toBe(false)
    expect(
      channelDescriptorSchema.safeParse(
        validDescriptor({
          manifestSignatureUrl: 'https://example.test/chatsy-update-manifest-0.3.0.json.bad.json'
        })
      ).success
    ).toBe(false)
  })

  it('validates detached Ed25519 signature envelopes', () => {
    const valid = {
      schemaVersion: 1,
      algorithm: 'ed25519',
      keyId: 'chatsy-test',
      file: 'chatsy-update-manifest-0.3.0.json',
      sha256: 'a'.repeat(64),
      signature: Buffer.alloc(64, 1).toString('base64')
    }
    expect(signatureEnvelopeSchema.safeParse(valid).success).toBe(true)
    expect(signatureEnvelopeSchema.safeParse({ ...valid, algorithm: 'rsa' }).success).toBe(false)
    expect(signatureEnvelopeSchema.safeParse({ ...valid, signature: 'not base64!' }).success).toBe(false)
    expect(signatureEnvelopeSchema.safeParse({ ...valid, extra: true }).success).toBe(false)
  })

  it('builds fixtures that satisfy v2 + root schemas (and v1 when requested for downgrade tests)', () => {
    const v2 = createTestRelease({ version: '0.3.0', channel: 'stable' })
    expect(updateManifestV2Schema.safeParse(JSON.parse(v2.manifestBytes.toString('utf8'))).success).toBe(true)
    expect(channelDescriptorV2Schema.safeParse(JSON.parse(v2.descriptorBytes.toString('utf8'))).success).toBe(true)
    expect(rootPolicySchema.safeParse(JSON.parse(v2.rootPolicyBytes.toString('utf8'))).success).toBe(true)

    const v1 = createTestRelease({ version: '0.3.0', channel: 'stable', schemaVersion: 1 })
    expect(updateManifestSchema.safeParse(JSON.parse(v1.manifestBytes.toString('utf8'))).success).toBe(true)
    expect(channelDescriptorSchema.safeParse(JSON.parse(v1.descriptorBytes.toString('utf8'))).success).toBe(true)
  })
})
