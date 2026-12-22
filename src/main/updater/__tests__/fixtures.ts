import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

import { createDetachedEd25519SignatureFile } from '../signature'

export const TEST_KEY_ID = 'chatsy-dev-test'
export const TEST_BASE_URL = 'https://updates.example.test/releases/download'

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index += 1) {
    let value = index
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    }
    table[index] = value >>> 0
  }
  return table
})()

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of data) {
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)) >>> 0
  }
  return (crc ^ 0xffffffff) >>> 0
}

export function createTestKeys() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString()
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
  const publicKeyObject = createPublicKey(publicKeyPem)
  const privateKeyObject = createPrivateKey(privateKeyPem)
  return { publicKeyPem, privateKeyPem, publicKeyObject, privateKeyObject }
}

export interface ZipEntryInput {
  readonly name: string
  readonly data?: Buffer | string
  readonly unixMode?: number
  readonly method?: 0 | 8
  readonly flags?: number
  readonly crc32?: number
  readonly uncompressedSizeOverride?: number
  readonly localName?: string
}

export function buildZip(entries: readonly ZipEntryInput[]): Buffer {
  const localParts: Buffer[] = []
  const centralParts: Buffer[] = []
  let offset = 0
  for (const entry of entries) {
    const nameBuffer = Buffer.from(entry.name, 'utf8')
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data ?? '', 'utf8')
    const method = entry.method ?? 0
    const compressed = method === 8 ? zlib.deflateRawSync(data) : data
    const crc = entry.crc32 ?? crc32(data)
    const flags = entry.flags ?? 0x0800
    const uncompressedSize = entry.uncompressedSizeOverride ?? data.length
    const localName = Buffer.from(entry.localName ?? entry.name, 'utf8')
    const localHeader = Buffer.alloc(30)
    localHeader.writeUInt32LE(0x04034b50, 0)
    localHeader.writeUInt16LE(20, 4)
    localHeader.writeUInt16LE(flags, 6)
    localHeader.writeUInt16LE(method, 8)
    localHeader.writeUInt32LE(crc, 14)
    localHeader.writeUInt32LE(compressed.length, 18)
    localHeader.writeUInt32LE(uncompressedSize, 22)
    localHeader.writeUInt16LE(localName.length, 26)
    localHeader.writeUInt16LE(0, 28)
    localParts.push(localHeader, localName, compressed)
    const centralHeader = Buffer.alloc(46)
    centralHeader.writeUInt32LE(0x02014b50, 0)
    centralHeader.writeUInt16LE(0x031e, 4)
    centralHeader.writeUInt16LE(20, 6)
    centralHeader.writeUInt16LE(flags, 8)
    centralHeader.writeUInt16LE(method, 10)
    centralHeader.writeUInt32LE(crc, 16)
    centralHeader.writeUInt32LE(compressed.length, 20)
    centralHeader.writeUInt32LE(uncompressedSize, 24)
    centralHeader.writeUInt16LE(nameBuffer.length, 28)
    centralHeader.writeUInt16LE(0, 30)
    centralHeader.writeUInt16LE(0, 32)
    centralHeader.writeUInt16LE(0, 34)
    centralHeader.writeUInt16LE(0, 36)
    const unixMode = entry.unixMode ?? (entry.name.endsWith('/') ? 0o040755 : 0o100644)
    centralHeader.writeUInt32LE((unixMode << 16) >>> 0, 38)
    centralHeader.writeUInt32LE(offset, 42)
    centralParts.push(centralHeader, nameBuffer)
    offset += localHeader.length + localName.length + compressed.length
  }
  const central = Buffer.concat(centralParts)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(central.length, 12)
  eocd.writeUInt32LE(offset, 16)
  eocd.writeUInt16LE(0, 20)
  return Buffer.concat([...localParts, central, eocd])
}

export interface TarEntryInput {
  readonly name: string
  readonly data?: Buffer | string
  readonly type?: string
  readonly mode?: number
  readonly linkname?: string
  readonly paxPath?: string
}

export function buildTarGz(entries: readonly TarEntryInput[]): Buffer {
  const blocks: Buffer[] = []
  for (const entry of entries) {
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data ?? '', 'utf8')
    if (entry.paxPath) {
      const content = `path=${entry.paxPath}\n`
      const length = Buffer.byteLength(content) + String(Buffer.byteLength(content) + 2).length + 1
      let record = `${length} ${content}`
      while (Buffer.byteLength(record) !== length) {
        record = `${Buffer.byteLength(record) + 1} ${content}`
      }
      const paxData = Buffer.from(record, 'utf8')
      blocks.push(
        buildTarHeader({ name: 'PaxHeader', size: paxData.length, type: 'x', mode: 0o644 }),
        paxData,
        Buffer.alloc((512 - (paxData.length % 512)) % 512)
      )
    }
    blocks.push(
      buildTarHeader({
        name: entry.name,
        size: data.length,
        type: entry.type ?? '0',
        mode: entry.mode ?? 0o644,
        linkname: entry.linkname
      })
    )
    blocks.push(data, Buffer.alloc((512 - (data.length % 512)) % 512))
  }
  blocks.push(Buffer.alloc(1024))
  return zlib.gzipSync(Buffer.concat(blocks))
}

function buildTarHeader(input: {
  readonly name: string
  readonly size: number
  readonly type: string
  readonly mode: number
  readonly linkname?: string
}): Buffer {
  const header = Buffer.alloc(512)
  header.write(input.name.slice(0, 100), 0, 'utf8')
  header.write(`${input.mode.toString(8).padStart(7, '0')}\0`, 100, 'ascii')
  header.write('0000000\0', 108, 'ascii')
  header.write('0000000\0', 116, 'ascii')
  header.write(`${input.size.toString(8).padStart(11, '0')}\0`, 124, 'ascii')
  header.write('00000000000\0', 136, 'ascii')
  header.fill(0x20, 148, 156)
  header.write(input.type, 156, 'ascii')
  if (input.linkname) header.write(input.linkname.slice(0, 100), 157, 'utf8')
  header.write('ustar\0', 257, 'ascii')
  header.write('00', 263, 'ascii')
  let checksum = 0
  for (const byte of header) checksum += byte
  header.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148, 'ascii')
  return header
}

export function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex')
}

export function sha512Hex(data: Buffer | string): string {
  return createHash('sha512').update(data).digest('hex')
}

export const FULL_PORTABLE_DOCS = [
  'docs/PORTABLE_ARCHITECTURE.md',
  'docs/PORTABLE_UPDATE_GUIDE.md',
  'docs/CREDENTIAL_VAULT.md',
  'docs/SECURITY.md',
  'docs/NORTON_DETECTIONS.md',
  'docs/IDENTITY.md'
] as const

export function packageFiles(version: string, options: { minimalDocs?: boolean } = {}): Map<string, Buffer> {
  const files = new Map<string, Buffer>()
  files.set('CHATSY STUDIO.exe', Buffer.from(`synthetic-executable-${version}`, 'utf8'))
  files.set('resources/app.asar', Buffer.from(`synthetic-asar-${version}`, 'utf8'))
  files.set(
    'chatsy-portable.json',
    Buffer.from(
      `${JSON.stringify({ format: 1, product: 'CHATSY STUDIO', distribution: 'portable-zip' }, null, 2)}\n`,
      'utf8'
    )
  )
  files.set('LEEME.txt', Buffer.from(`CHATSY STUDIO ${version} - ALWAYS PORTABLE\n`, 'utf8'))
  files.set('README-PORTABLE.txt', Buffer.from(`CHATSY STUDIO ${version} portable\n`, 'utf8'))
  files.set('LICENSE', Buffer.from('AGPL-3.0-or-later\n', 'utf8'))
  files.set('THIRD_PARTY_NOTICES.md', Buffer.from('Third-party notices\n', 'utf8'))
  files.set('LICENSE.electron.txt', Buffer.from('Electron license\n', 'utf8'))
  files.set('LICENSES.chromium.html', Buffer.from('<html>Chromium licenses</html>\n', 'utf8'))
  if (!options.minimalDocs) {
    for (const doc of FULL_PORTABLE_DOCS) files.set(doc, Buffer.from(`# ${path.basename(doc)} ${version}\n`, 'utf8'))
  }
  return files
}

export function checksumFileContent(files: Map<string, Buffer>): Buffer {
  const lines = [...files.entries()]
    .filter(([relative]) => relative !== 'SHA256SUMS.txt')
    .map(([relative, data]) => [relative, data] as const)
    .sort(([left], [right]) => left.localeCompare(right, 'en'))
    .map(([relative, data]) => `${sha256Hex(data)}  ${relative}`)
  return Buffer.from(`${lines.join('\n')}\n`, 'utf8')
}

export function writePackageTree(
  root: string,
  files: Map<string, Buffer>,
  options: { withChecksums?: boolean } = {}
): Map<string, Buffer> {
  fs.mkdirSync(root, { recursive: true })
  const all = new Map(files)
  if (options.withChecksums !== false) all.set('SHA256SUMS.txt', checksumFileContent(all))
  for (const [relative, data] of all) {
    const target = path.join(root, ...relative.split('/'))
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, data)
  }
  return all
}

export function portableFilesToZip(files: Map<string, Buffer>): Buffer {
  const all = new Map(files)
  if (!all.has('SHA256SUMS.txt')) all.set('SHA256SUMS.txt', checksumFileContent(all))
  return buildZip(
    [...all.entries()].map(([name, data], index) => ({
      name,
      data,
      method: index % 5 === 0 ? 8 : 0
    }))
  )
}

export interface TestReleaseOptions {
  readonly version: string
  readonly channel: 'stable' | 'beta' | 'dev'
  readonly currentVersion?: string
  readonly baseUrl?: string
  readonly requiresDataBackup?: boolean
  readonly minimumVersion?: string
  readonly minimumUpdaterVersion?: string
  readonly notesUrl?: string
  readonly packageFiles?: Map<string, Buffer>
  readonly overrideManifest?: (manifest: Record<string, unknown>) => Record<string, unknown>
  readonly signatureType?: 'authenticode' | 'checksum-signature' | 'none'
  readonly signatureStatus?: 'valid' | 'unsigned' | 'not-verified'
  readonly keyId?: string
}

export interface TestReleaseFixture {
  readonly version: string
  readonly channel: 'stable' | 'beta' | 'dev'
  readonly zipBytes: Buffer
  readonly manifestBytes: Buffer
  readonly manifest: Record<string, unknown>
  readonly descriptorBytes: Buffer
  readonly descriptor: Record<string, unknown>
  readonly manifestSigBytes: Buffer
  readonly descriptorSigBytes: Buffer
  readonly responses: Map<string, Buffer>
  readonly descriptorUrl: string
  readonly manifestUrl: string
  readonly manifestSigUrl: string
  readonly artifactUrl: string
  readonly keys: ReturnType<typeof createTestKeys>
}

export function createTestRelease(options: TestReleaseOptions): TestReleaseFixture {
  const keys = createTestKeys()
  const baseUrl = options.baseUrl ?? TEST_BASE_URL
  const files = options.packageFiles ?? packageFiles(options.version)
  const checksummed = new Map(files)
  checksummed.set('SHA256SUMS.txt', checksumFileContent(checksummed))
  const zipBytes = portableFilesToZip(checksummed)
  const assetName = `CHATSY-STUDIO-${options.version}-win-x64-portable.zip`
  const tag = `v${options.version}`
  const assetUrl = `${baseUrl}/${tag}/${assetName}`
  const manifestFile = `chatsy-update-manifest-${options.version}.json`
  const manifestUrl = `${baseUrl}/${tag}/${manifestFile}`
  const manifestSigUrl = `${manifestUrl}.sig.json`
  const descriptorUrl = `${baseUrl}/chatsy-channel-${options.channel}.json`
  const descriptorSigUrl = `${descriptorUrl}.sig.json`
  const manifestBase: Record<string, unknown> = {
    schemaVersion: 1,
    product: 'CHATSY STUDIO',
    channel: options.channel,
    version: options.version,
    releasedAt: '2026-12-20T12:00:00.000Z',
    requiresDataBackup: options.requiresDataBackup ?? false,
    ...(options.minimumVersion ? { minimumVersion: options.minimumVersion } : {}),
    ...(options.notesUrl ? { notesUrl: options.notesUrl } : {}),
    assets: [
      {
        platform: 'windows',
        arch: 'x64',
        kind: 'portable-zip',
        name: assetName,
        url: assetUrl,
        size: zipBytes.length,
        sha256: sha256Hex(zipBytes),
        sha512: sha512Hex(zipBytes),
        signature: {
          type: options.signatureType ?? (options.channel === 'stable' ? 'authenticode' : 'none'),
          status: options.signatureStatus ?? (options.channel === 'stable' ? 'valid' : 'unsigned')
        }
      }
    ]
  }
  const manifest = options.overrideManifest ? options.overrideManifest(manifestBase) : manifestBase
  const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  const descriptor = {
    schemaVersion: 1,
    product: 'CHATSY STUDIO',
    channel: options.channel,
    latestVersion: options.version,
    releaseTag: tag,
    manifestFile,
    manifestUrl,
    manifestSignatureUrl: manifestSigUrl,
    publishedAt: '2026-12-20T12:00:00.000Z',
    ...(options.minimumUpdaterVersion ? { minimumUpdaterVersion: options.minimumUpdaterVersion } : {})
  }
  const descriptorBytes = Buffer.from(`${JSON.stringify(descriptor, null, 2)}\n`, 'utf8')
  const keyId = options.keyId ?? TEST_KEY_ID
  const manifestSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: manifestBytes,
    fileName: manifestFile,
    privateKeyPem: keys.privateKeyPem,
    keyId
  })
  const descriptorSigBytes = createDetachedEd25519SignatureFile({
    fileBytes: descriptorBytes,
    fileName: `chatsy-channel-${options.channel}.json`,
    privateKeyPem: keys.privateKeyPem,
    keyId
  })
  const responses = new Map<string, Buffer>([
    [descriptorUrl, descriptorBytes],
    [descriptorSigUrl, descriptorSigBytes],
    [manifestUrl, manifestBytes],
    [manifestSigUrl, manifestSigBytes],
    [assetUrl, zipBytes]
  ])
  return {
    version: options.version,
    channel: options.channel,
    zipBytes,
    manifestBytes,
    manifest,
    descriptorBytes,
    descriptor,
    manifestSigBytes,
    descriptorSigBytes,
    responses,
    descriptorUrl,
    manifestUrl,
    manifestSigUrl,
    artifactUrl: assetUrl,
    keys
  }
}

export function authorityForRelease(fixture: TestReleaseFixture): {
  readonly publicKeys: Readonly<Record<string, string>>
  readonly revokedKeyIds: readonly string[]
} {
  return {
    publicKeys: { [TEST_KEY_ID]: fixture.keys.publicKeyPem },
    revokedKeyIds: []
  }
}

export function createMapFetch(
  responses: Map<string, Buffer | TestReleaseFixture>,
  override?: (url: string, init: RequestInit) => Promise<Response> | null
): (url: string, init: RequestInit) => Promise<Response> {
  return async (url, init) => {
    if (override) {
      const custom = override(url, init)
      if (custom) return custom
    }
    let entry = responses.get(url)
    if (entry && typeof entry === 'object' && 'zipBytes' in entry) {
      const fixture = entry
      if (url.endsWith('.sig.json')) {
        entry = url.includes('channel') ? fixture.descriptorSigBytes : fixture.manifestSigBytes
      } else if (url.includes('chatsy-update-manifest')) {
        entry = fixture.manifestBytes
      } else if (url.includes('chatsy-channel')) {
        entry = fixture.descriptorBytes
      } else {
        entry = fixture.zipBytes
      }
    }
    if (!entry) return new Response('not found', { status: 404 })
    return new Response(new Uint8Array(entry), { status: 200 })
  }
}
