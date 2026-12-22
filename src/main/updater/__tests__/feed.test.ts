import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { evaluateAuthenticodePolicy, verifyExtractedExecutableAuthenticode } from '../authenticode'
import type { UpdaterFeedConfig } from '../config'
import { UpdaterError } from '../errors'
import { checkForUpdate, verifyArtifactFile } from '../feed'
import { UpdaterHttpClient } from '../network'
import { createDetachedEd25519SignatureFile } from '../signature'
import {
  TEST_BASE_URL,
  TEST_KEY_ID,
  createTestKeys,
  createTestRelease,
  sha256Hex,
  type TestReleaseFixture
} from './fixtures'

const tempDirs: string[] = []
afterEach(() => {
  for (const directory of tempDirs.splice(0)) fs.rmSync(directory, { recursive: true, force: true })
})

function configFor(fixture: TestReleaseFixture, overrides: Partial<UpdaterFeedConfig> = {}): UpdaterFeedConfig {
  return {
    baseUrl: TEST_BASE_URL,
    publicKeys: { [fixture.keyId]: fixture.keys.publicKeyPem },
    keyRoles: fixture.keyRoles,
    rootKeys: fixture.rootAuthority.rootKeys,
    rootThreshold: fixture.rootAuthority.rootThreshold,
    revokedKeyIds: new Set<string>(),
    ...overrides
  }
}

function httpFor(fixture: TestReleaseFixture, overrides: Record<string, Buffer> = {}): UpdaterHttpClient {
  return new UpdaterHttpClient({
    fetchImpl: async (url) => {
      const body = overrides[url] ?? fixture.responses.get(url)
      if (!body) return new Response('missing', { status: 404 })
      return new Response(new Uint8Array(body), { status: 200 })
    }
  })
}

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  const error = await promise.then(
    () => null,
    (failure: unknown) => failure
  )
  expect(error).toBeInstanceOf(UpdaterError)
  expect(error).toMatchObject({ code })
}

describe('signed release feed verification', () => {
  it('verifies descriptor + manifest Ed25519 signatures and returns a stable candidate', async () => {
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const candidate = await checkForUpdate({
      currentVersion: '0.2.4',
      channel: 'stable',
      config: configFor(fixture),
      http: httpFor(fixture)
    })
    expect(candidate?.manifest.version).toBe('0.3.0')
    expect(candidate?.asset.name).toBe('CHATSY-STUDIO-0.3.0-win-x64-portable.zip')
    expect(candidate?.descriptorKeyId).toBe(TEST_KEY_ID)
    expect(candidate?.manifestKeyId).toBe(TEST_KEY_ID)
    expect(candidate?.manifestSha256).toHaveLength(64)
  })

  it('supports beta/rc and dev channels only with matching channel semantics', async () => {
    const beta = createTestRelease({ version: '0.3.0-rc.2', channel: 'beta' })
    await expect(
      checkForUpdate({
        currentVersion: '0.2.4',
        channel: 'beta',
        config: configFor(beta),
        http: httpFor(beta)
      }).then((candidate) => candidate?.manifest.version)
    ).resolves.toBe('0.3.0-rc.2')
    const dev = createTestRelease({ version: '0.3.0-dev.3', channel: 'dev' })
    await expect(
      checkForUpdate({
        currentVersion: '0.3.0-dev.2',
        channel: 'dev',
        config: configFor(dev),
        http: httpFor(dev)
      }).then((candidate) => candidate?.manifest.version)
    ).resolves.toBe('0.3.0-dev.3')
    await expectCode(
      checkForUpdate({
        currentVersion: '0.3.0',
        channel: 'dev',
        config: configFor(dev),
        http: httpFor(dev)
      }),
      'UPGRADE_FORBIDDEN'
    )
  })

  it('returns null when the channel target equals the installed version', async () => {
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    await expect(
      checkForUpdate({
        currentVersion: '0.3.0',
        channel: 'stable',
        config: configFor(fixture),
        http: httpFor(fixture)
      })
    ).resolves.toBeNull()
  })

  it('rejects downgrades, channel mismatch, minimumVersion and version mismatch', async () => {
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    await expectCode(
      checkForUpdate({
        currentVersion: '0.4.0',
        channel: 'stable',
        config: configFor(fixture),
        http: httpFor(fixture)
      }),
      'UPGRADE_FORBIDDEN'
    )
    const withMinimum = createTestRelease({ version: '0.3.0', channel: 'stable', minimumVersion: '0.3.0' })
    await expectCode(
      checkForUpdate({
        currentVersion: '0.2.4',
        channel: 'stable',
        config: configFor(withMinimum),
        http: httpFor(withMinimum)
      }),
      'UPGRADE_FORBIDDEN'
    )

    const descriptor = {
      schemaVersion: 2,
      product: 'CHATSY STUDIO',
      channel: 'beta',
      sequence: 1,
      latestVersion: '0.3.0-beta.1',
      releaseTag: 'v0.3.0-beta.1',
      manifestFile: 'chatsy-update-manifest-0.3.0-beta.1.json',
      manifestSha256: 'a'.repeat(64),
      manifestUrl: `${TEST_BASE_URL}/v0.3.0-beta.1/chatsy-update-manifest-0.3.0-beta.1.json`,
      manifestSignatureUrl: `${TEST_BASE_URL}/v0.3.0-beta.1/chatsy-update-manifest-0.3.0-beta.1.json.sig.json`,
      publishedAt: '2026-12-20T12:00:00.000Z',
      expires: '2027-06-20T12:00:00.000Z'
    }
    const descriptorBytes = Buffer.from(JSON.stringify(descriptor), 'utf8')
    const descriptorSig = createDetachedEd25519SignatureFile({
      fileBytes: descriptorBytes,
      fileName: 'chatsy-channel-stable.json',
      privateKeyPem: fixture.keys.privateKeyPem,
      keyId: TEST_KEY_ID
    })
    const wrongChannelHttp = httpFor(fixture, {
      [`${TEST_BASE_URL}/chatsy-channel-stable.json`]: descriptorBytes,
      [`${TEST_BASE_URL}/chatsy-channel-stable.json.sig.json`]: descriptorSig
    })
    await expectCode(
      checkForUpdate({
        currentVersion: '0.2.4',
        channel: 'stable',
        config: configFor(fixture),
        http: wrongChannelHttp
      }),
      'FEED_CHANNEL_MISMATCH'
    )

    const descriptor31 = {
      schemaVersion: 2,
      product: 'CHATSY STUDIO',
      channel: 'stable',
      sequence: 2,
      latestVersion: '0.3.1',
      releaseTag: 'v0.3.1',
      manifestFile: 'chatsy-update-manifest-0.3.1.json',
      manifestSha256: sha256Hex(fixture.manifestBytes),
      manifestUrl: `${TEST_BASE_URL}/v0.3.1/chatsy-update-manifest-0.3.1.json`,
      manifestSignatureUrl: `${TEST_BASE_URL}/v0.3.1/chatsy-update-manifest-0.3.1.json.sig.json`,
      publishedAt: '2026-12-20T12:00:00.000Z',
      expires: '2027-06-20T12:00:00.000Z'
    }
    const descriptor31Bytes = Buffer.from(JSON.stringify(descriptor31), 'utf8')
    const descriptor31Sig = createDetachedEd25519SignatureFile({
      fileBytes: descriptor31Bytes,
      fileName: 'chatsy-channel-stable.json',
      privateKeyPem: fixture.keys.privateKeyPem,
      keyId: TEST_KEY_ID
    })
    const manifest31Url = descriptor31.manifestUrl
    const manifest31SigUrl = descriptor31.manifestSignatureUrl
    const mismatchedSig = createDetachedEd25519SignatureFile({
      fileBytes: fixture.manifestBytes,
      fileName: 'chatsy-update-manifest-0.3.1.json',
      privateKeyPem: fixture.keys.privateKeyPem,
      keyId: TEST_KEY_ID
    })
    await expectCode(
      checkForUpdate({
        currentVersion: '0.2.4',
        channel: 'stable',
        config: configFor(fixture),
        http: httpFor(fixture, {
          [fixture.descriptorUrl]: descriptor31Bytes,
          [`${fixture.descriptorUrl}.sig.json`]: descriptor31Sig,
          [manifest31Url]: fixture.manifestBytes,
          [manifest31SigUrl]: mismatchedSig
        })
      }),
      'FEED_INVALID'
    )
  })

  it.each([
    [
      'tampered descriptor bytes',
      (fixture: TestReleaseFixture) => ({
        [fixture.descriptorUrl]: Buffer.concat([fixture.descriptorBytes, Buffer.from(' ')])
      }),
      'SIGNATURE_INVALID'
    ],
    [
      'wrong manifest private key',
      (fixture: TestReleaseFixture) => {
        const other = createTestKeys()
        return {
          [fixture.manifestSigUrl]: createDetachedEd25519SignatureFile({
            fileBytes: fixture.manifestBytes,
            fileName: 'chatsy-update-manifest-0.3.0.json',
            privateKeyPem: other.privateKeyPem,
            keyId: TEST_KEY_ID
          })
        }
      },
      'SIGNATURE_INVALID'
    ],
    [
      'invalid envelope JSON',
      (fixture: TestReleaseFixture) => ({ [fixture.descriptorUrl + '.sig.json']: Buffer.from('{not-json') }),
      'SIGNATURE_INVALID'
    ]
  ])('rejects %s before extracting or downloading anything', async (_label, overrideBuilder, code) => {
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const overrides = overrideBuilder(fixture)
    const downloaded: string[] = []
    const fetchImpl = async (url: string) => {
      if (url.includes('/releases/download/v0.3.0/CHATSY-STUDIO')) downloaded.push(url)
      const body = overrides[url] ?? fixture.responses.get(url)
      return body ? new Response(new Uint8Array(body), { status: 200 }) : new Response('missing', { status: 404 })
    }
    await expectCode(
      checkForUpdate({
        currentVersion: '0.2.4',
        channel: 'stable',
        config: configFor(fixture),
        http: new UpdaterHttpClient({ fetchImpl })
      }),
      code
    )
    expect(downloaded).toEqual([])
  })

  it('enforces minimumUpdaterVersion before fetching the manifest and rejects replay above watermark', async () => {
    const fixture = createTestRelease({ version: '0.3.1', channel: 'stable', minimumUpdaterVersion: '99.0.0' })
    const requested: string[] = []
    const client = new UpdaterHttpClient({
      fetchImpl: async (url) => {
        requested.push(url)
        const body = fixture.responses.get(url)
        return body ? new Response(new Uint8Array(body), { status: 200 }) : new Response('missing', { status: 404 })
      }
    })
    await expectCode(
      checkForUpdate({
        currentVersion: '0.2.4',
        channel: 'stable',
        config: configFor(fixture),
        http: client
      }),
      'MINIMUM_UPDATER_VERSION_UNMET'
    )
    expect(requested.some((url) => url === fixture.manifestUrl)).toBe(false)
    expect(requested.some((url) => url.endsWith('.zip'))).toBe(false)

    const replay = createTestRelease({ version: '0.3.1', channel: 'stable' })
    await expectCode(
      checkForUpdate({
        currentVersion: '0.3.0',
        channel: 'stable',
        config: configFor(replay),
        http: httpFor(replay),
        maxHealthyVersion: '0.3.1'
      }),
      'REPLAY_FORBIDDEN'
    )
    // A newer candidate above the healthy watermark is still allowed.
    await expect(
      checkForUpdate({
        currentVersion: '0.3.0',
        channel: 'stable',
        config: configFor(replay),
        http: httpFor(replay),
        maxHealthyVersion: '0.3.0'
      }).then((candidate) => candidate?.manifest.version)
    ).resolves.toBe('0.3.1')
  })

  it('rejects unknown and revoked signing keys', async () => {
    const unknown = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const rogueKeys = createTestKeys()
    const rogueSig = createDetachedEd25519SignatureFile({
      fileBytes: unknown.descriptorBytes,
      fileName: 'chatsy-channel-stable.json',
      privateKeyPem: rogueKeys.privateKeyPem,
      keyId: 'unknown-key'
    })
    await expectCode(
      checkForUpdate({
        currentVersion: '0.2.4',
        channel: 'stable',
        config: configFor(unknown),
        http: httpFor(unknown, { [`${unknown.descriptorUrl}.sig.json`]: rogueSig })
      }),
      'SIGNATURE_KEY_UNKNOWN'
    )
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    await expectCode(
      checkForUpdate({
        currentVersion: '0.2.4',
        channel: 'stable',
        config: configFor(fixture, { revokedKeyIds: new Set([TEST_KEY_ID]) }),
        http: httpFor(fixture)
      }),
      'SIGNATURE_KEY_REVOKED'
    )
  })

  it('rejects manifests with insecure URLs through schema validation', async () => {
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const manifest = JSON.parse(fixture.manifestBytes.toString('utf8')) as {
      assets: Array<{ url: string }>
    }
    manifest.assets[0].url = manifest.assets[0].url.replace('https://', 'http://')
    const bytes = Buffer.from(JSON.stringify(manifest), 'utf8')
    const sig = createDetachedEd25519SignatureFile({
      fileBytes: bytes,
      fileName: 'chatsy-update-manifest-0.3.0.json',
      privateKeyPem: fixture.keys.privateKeyPem,
      keyId: TEST_KEY_ID
    })
    await expectCode(
      checkForUpdate({
        currentVersion: '0.2.4',
        channel: 'stable',
        config: configFor(fixture),
        http: httpFor(fixture, { [fixture.manifestUrl]: bytes, [fixture.manifestSigUrl]: sig })
      }),
      'MANIFEST_INVALID'
    )
  })
})

describe('artifact integrity and Authenticode policy', () => {
  it('verifies size, SHA-256 and SHA-512 of the artifact', () => {
    const fixture = createTestRelease({ version: '0.3.0', channel: 'stable' })
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-updater-feed-'))
    tempDirs.push(directory)
    const validPath = path.join(directory, 'valid.zip')
    fs.writeFileSync(validPath, fixture.zipBytes)
    const asset = (fixture.manifest as { assets: Array<Record<string, unknown>> }).assets[0] as never
    expect(verifyArtifactFile(validPath, asset)).toEqual({ size: fixture.zipBytes.length })

    const shortPath = path.join(directory, 'short.zip')
    fs.writeFileSync(shortPath, fixture.zipBytes.subarray(0, 10))
    expect(() => verifyArtifactFile(shortPath, asset)).toThrow(/size mismatch/i)

    const tampered = Buffer.from(fixture.zipBytes)
    tampered[tampered.length - 1] ^= 0xff
    const tamperedPath = path.join(directory, 'tampered.zip')
    fs.writeFileSync(tamperedPath, tampered)
    expect(() => verifyArtifactFile(tamperedPath, asset)).toThrow(/SHA-256/i)
  })

  it('enforces Authenticode requirements per channel', () => {
    const baseAsset = {
      platform: 'windows' as const,
      arch: 'x64' as const,
      kind: 'portable-zip' as const,
      name: 'a.zip',
      url: 'https://example.test/a.zip',
      size: 1,
      sha256: 'a'.repeat(64),
      sha512: 'b'.repeat(128)
    }
    expect(
      evaluateAuthenticodePolicy({
        channel: 'stable',
        platform: 'windows',
        asset: { ...baseAsset, signature: { type: 'authenticode', status: 'valid' } },
        actual: 'valid'
      })
    ).toBe('valid')
    expect(() =>
      evaluateAuthenticodePolicy({
        channel: 'stable',
        platform: 'windows',
        asset: { ...baseAsset, signature: { type: 'none', status: 'unsigned' } },
        actual: 'not-signed'
      })
    ).toThrow(/forbidden|Stable channel requires/i)
    expect(() =>
      evaluateAuthenticodePolicy({
        channel: 'stable',
        platform: 'windows',
        asset: { ...baseAsset, signature: { type: 'authenticode', status: 'valid' } },
        actual: 'not-signed'
      })
    ).toThrow(/verification|did not return Valid/i)
    expect(
      evaluateAuthenticodePolicy({
        channel: 'beta',
        platform: 'windows',
        policy: 'ed25519-only-stable-v1',
        asset: { ...baseAsset, signature: { type: 'none', status: 'unsigned' } },
        actual: 'not-signed'
      })
    ).toBe('unsigned')
    expect(() =>
      evaluateAuthenticodePolicy({
        channel: 'beta',
        platform: 'windows',
        asset: { ...baseAsset, signature: { type: 'none', status: 'unsigned' } },
        actual: 'invalid'
      })
    ).toThrow(/invalid signature/i)
    expect(
      evaluateAuthenticodePolicy({
        channel: 'stable',
        platform: 'linux',
        asset: { ...baseAsset, signature: { type: 'none', status: 'unsigned' } },
        actual: 'unavailable'
      })
    ).toBe('not-applicable')
  })

  it('checks the extracted Windows executable with the injected verifier', async () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-updater-auth-'))
    tempDirs.push(directory)
    fs.mkdirSync(path.join(directory, 'resources'), { recursive: true })
    fs.writeFileSync(path.join(directory, 'CHATSY STUDIO.exe'), 'synthetic')
    const asset = {
      platform: 'windows' as const,
      arch: 'x64' as const,
      kind: 'portable-zip' as const,
      name: 'a.zip',
      url: 'https://example.test/a.zip',
      size: 1,
      sha256: 'a'.repeat(64),
      sha512: 'b'.repeat(128),
      signature: { type: 'authenticode' as const, status: 'valid' as const }
    }
    let seenPath = ''
    const label = await verifyExtractedExecutableAuthenticode({
      extractedRoot: directory,
      platform: 'windows',
      channel: 'stable',
      asset,
      verifier: async (filePath) => {
        seenPath = filePath
        return 'valid'
      }
    })
    expect(label).toBe('valid')
    expect(seenPath).toBe(path.join(directory, 'CHATSY STUDIO.exe'))
  })
})
