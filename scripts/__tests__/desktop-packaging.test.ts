import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import fs, { readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'
import { parse } from 'yaml'

import { extractZipSafely } from '../../src/main/updater/archive'
import {
  createDistributionArchive,
  materializeUpdaterBootstrapBundle,
  packagePortableDistribution,
  parseCandidateArgs
} from '../chatsy/build-portable-zip.mjs'
import { getExpectedReleaseArtifacts, getReleaseChannel } from '../release/artifacts'

const projectRoot = path.join(import.meta.dirname, '..', '..')
const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex')
}

function sha512(bytes: Buffer): string {
  return createHash('sha512').update(bytes).digest('hex')
}

function generateEd25519Keypair() {
  const pair = generateKeyPairSync('ed25519')
  return {
    publicKeyPem: pair.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    privateKeyPem: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    privateKey: pair.privateKey
  }
}

function createEphemeralSigningInput(version: string, now: Date) {
  const roots = [generateEd25519Keypair(), generateEd25519Keypair(), generateEd25519Keypair()]
  const prod = generateEd25519Keypair()
  const keyId = 'chatsy-lab-prod-test'
  const policyObj = {
    schemaVersion: 1,
    product: 'CHATSY STUDIO',
    rootVersion: 1,
    minimumRootVersion: 1,
    threshold: 2,
    issuedAt: now.toISOString(),
    expires: new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    keys: [
      {
        keyId: 'root-1',
        role: 'root-recovery',
        channels: ['stable', 'beta', 'dev'],
        publicKeyPem: roots[0].publicKeyPem
      },
      {
        keyId: 'root-2',
        role: 'root-recovery',
        channels: ['stable', 'beta', 'dev'],
        publicKeyPem: roots[1].publicKeyPem
      },
      {
        keyId: 'root-3',
        role: 'root-recovery',
        channels: ['stable', 'beta', 'dev'],
        publicKeyPem: roots[2].publicKeyPem
      },
      { keyId, role: 'prod-primary', channels: ['stable', 'beta'], publicKeyPem: prod.publicKeyPem }
    ],
    revokedKeyIds: [],
    revokedVersions: []
  }
  const rootPolicyBytes = Buffer.from(`${JSON.stringify(policyObj, null, 2)}\n`, 'utf8')
  const rootPolicySignatureBytes = Buffer.from(
    `${JSON.stringify(
      {
        schemaVersion: 1,
        algorithm: 'ed25519',
        file: 'root-policy.json',
        sha256: sha256(rootPolicyBytes),
        signatures: [
          { keyId: 'root-1', signature: sign(null, rootPolicyBytes, roots[0].privateKey).toString('base64') },
          { keyId: 'root-2', signature: sign(null, rootPolicyBytes, roots[1].privateKey).toString('base64') }
        ]
      },
      null,
      2
    )}\n`,
    'utf8'
  )
  const rootKeys = {
    'root-1': roots[0].publicKeyPem,
    'root-2': roots[1].publicKeyPem,
    'root-3': roots[2].publicKeyPem
  }
  return {
    channel: getReleaseChannel(version) === 'latest' ? 'stable' : 'beta',
    rootPolicyBytes,
    rootPolicySignatureBytes,
    rootKeys,
    rootThreshold: 2,
    keyId,
    privateKeyPem: prod.privateKeyPem,
    now,
    installedAt: now.toISOString()
  }
}

function writeMinimalPortableTree(unpackedDir: string): void {
  fs.mkdirSync(path.join(unpackedDir, 'resources'), { recursive: true })
  fs.writeFileSync(path.join(unpackedDir, 'CHATSY STUDIO.exe'), Buffer.from('MZ-TEST-EXE-PAYLOAD'))
  fs.writeFileSync(path.join(unpackedDir, 'resources', 'app.asar'), Buffer.from('TEST-ASAR-PAYLOAD'))
  fs.writeFileSync(
    path.join(unpackedDir, 'chatsy-portable.json'),
    `${JSON.stringify({ format: 1, product: 'CHATSY STUDIO', distribution: 'portable-zip' }, null, 2)}\n`
  )
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})
describe('desktop packaging', () => {
  it('keeps the independent CHATSY product and update identity', () => {
    const config = parse(readFileSync(path.join(projectRoot, 'electron-builder.yml'), 'utf8'))

    expect({
      appId: config.appId,
      productName: config.productName,
      protocols: config.protocols[0].schemes,
      publish: config.publish,
      windowsTargets: config.win.target,
      windowsExecutableName: config.win.executableName,
      hasNsisConfig: Object.hasOwn(config, 'nsis'),
      hasPortableConfig: Object.hasOwn(config, 'portable'),
      linuxExecutableName: config.linux.executableName,
      linuxMaintainer: config.linux.maintainer,
      files: config.files
    }).toMatchObject({
      appId: 'com.chatsy.studio',
      productName: 'CHATSY STUDIO',
      protocols: ['chatsy'],
      publish: [],
      windowsTargets: [{ target: 'dir' }],
      windowsExecutableName: 'CHATSY STUDIO',
      hasNsisConfig: false,
      hasPortableConfig: false,
      linuxExecutableName: 'chatsy-studio',
      linuxMaintainer: 'CHATSY STUDIO <noreply@chatsy.studio>',
      files: expect.arrayContaining(['!resources/cherry-studio/**'])
    })
    expect(config.files.join('\n')).not.toMatch(/LICENSE/)
  })

  it('wires main() through packagePortableDistribution with streaming hashes and hygiene hooks', () => {
    const script = readFileSync(path.join(projectRoot, 'scripts/chatsy/build-portable-zip.mjs'), 'utf8')
    const mainStart = script.indexOf('async function main() {')
    expect(mainStart).toBeGreaterThan(-1)
    const mainBody = script.slice(mainStart)

    expect(typeof packagePortableDistribution).toBe('function')
    expect(typeof materializeUpdaterBootstrapBundle).toBe('function')
    expect(typeof createDistributionArchive).toBe('function')
    expect(mainBody).toContain('await packagePortableDistribution({')
    expect(mainBody).toContain('beforeChecksums:')
    expect(mainBody).toContain('check-release-hygiene.mjs')
    expect(mainBody).toContain('beforeZip:')
    expect(mainBody).toContain('check-chatsy-artifacts.mjs')
    expect(mainBody).toContain('loadSigningConfig(')
    expect(script).not.toContain('hash.update(fs.readFileSync')
    expect(script).toContain("return hashFile(filePath, 'sha512')")
    expect(
      parseCandidateArgs(['--candidate-label', 'lab1', '--output-dir', 'tmp-out', '--source-unpacked', 'tmp-src'])
    ).toMatchObject({ candidateLabel: 'lab1' })
    expect(() => parseCandidateArgs(['--source-unpacked', 'tmp-src'])).toThrow(/only allowed together/)
  })

  it('enforces hygiene and artifact verification ordering and fails closed before writing any ZIP', async () => {
    const workDir = makeTempDir('chatsy-pkg-failclosed-')
    const unpackedDir = path.join(workDir, 'win-unpacked')
    const outDir = path.join(workDir, 'out')
    writeMinimalPortableTree(unpackedDir)

    const order: string[] = []
    await expect(
      packagePortableDistribution({
        releaseVersion: '0.3.1',
        sourceUnpackedDir: unpackedDir,
        outputDir: outDir,
        channel: 'stable',
        beforeChecksums: (dir: string) => {
          order.push('beforeChecksums')
          expect(fs.existsSync(path.join(dir, 'SHA256SUMS.txt'))).toBe(false)
          throw new Error('simulated dirty staging')
        },
        beforeZip: () => {
          order.push('beforeZip')
        }
      })
    ).rejects.toThrow('simulated dirty staging')

    expect(order).toEqual(['beforeChecksums'])
    expect(fs.readdirSync(outDir)).toEqual([])
  })

  it('packages a non-circular 3-layer signed distribution ZIP and verifies checksums and extracted layout', async () => {
    const workDir = makeTempDir('chatsy-pkg-3layer-')
    const unpackedDir = path.join(workDir, 'win-unpacked')
    const outDir = path.join(workDir, 'out')
    const extractedDir = path.join(workDir, 'extracted-layer3')
    const version = '0.3.1'
    const now = new Date('2026-12-21T12:00:00.000Z')
    writeMinimalPortableTree(unpackedDir)

    const order: string[] = []
    const signing = createEphemeralSigningInput(version, now)
    const result = await packagePortableDistribution({
      releaseVersion: version,
      sourceUnpackedDir: unpackedDir,
      outputDir: outDir,
      channel: 'stable',
      beforeChecksums: (dir: string) => {
        order.push('beforeChecksums')
        expect(fs.existsSync(path.join(dir, 'SHA256SUMS.txt'))).toBe(false)
      },
      beforeZip: (dir: string) => {
        order.push('beforeZip')
        expect(fs.existsSync(path.join(dir, 'SHA256SUMS.txt'))).toBe(true)
        expect(fs.existsSync(path.join(outDir, `CHATSY-STUDIO-${version}-win-x64-portable.zip`))).toBe(false)
      },
      signing
    })

    expect(order).toEqual(['beforeChecksums', 'beforeZip'])

    // Layer 1 portable ZIP and external streaming checksums match exact bytes.
    const layer1Bytes = fs.readFileSync(result.zipPath)
    expect(sha256(layer1Bytes)).toBe(result.digest.sha256)
    expect(sha512(layer1Bytes)).toBe(result.digest.sha512)
    expect(fs.readFileSync(path.join(outDir, `SHA256SUMS-${version}.txt`), 'utf8').trim()).toBe(
      `${result.digest.sha256}  ${result.zipName}`
    )
    expect(fs.readFileSync(path.join(outDir, `SHA512SUMS-${version}.txt`), 'utf8').trim()).toBe(
      `${result.digest.sha512}  ${result.zipName}`
    )

    // Internal SHA256SUMS.txt excludes itself, updater-bootstrap/, and installed-release.json.
    const internalSums = fs.readFileSync(path.join(unpackedDir, 'SHA256SUMS.txt'), 'utf8')
    expect(internalSums).toContain('CHATSY STUDIO.exe')
    expect(internalSums).toContain('resources/app.asar')
    expect(internalSums).toContain('chatsy-portable.json')
    expect(internalSums).not.toContain('SHA256SUMS.txt')
    expect(internalSums).not.toContain('updater-bootstrap')
    expect(internalSums).not.toContain('installed-release.json')

    // Signed anchor binds to exact Layer 1 ZIP and manifest bytes.
    const manifestBytes = fs.readFileSync(path.join(outDir, `chatsy-update-manifest-${version}.json`))
    const anchor = JSON.parse(fs.readFileSync(path.join(outDir, 'installed-release.json'), 'utf8'))
    expect(anchor.artifactSha256).toBe(result.digest.sha256)
    expect(anchor.manifestSha256).toBe(sha256(manifestBytes))
    expect(fs.existsSync(path.join(outDir, 'installed-release.json.sig.json'))).toBe(true)
    expect(fs.existsSync(path.join(outDir, `chatsy-update-manifest-${version}.json.sig.json`))).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'chatsy-channel-stable.json'))).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'chatsy-channel-stable.json.sig.json'))).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'SHA256SUMS.txt.sig.json'))).toBe(true)

    // Layer 3 single self-contained user distribution ZIP matches external checksums.
    expect(result.distributionZipName).toBe(`CHATSY-STUDIO-${version}-win-x64-distribution.zip`)
    expect(result.distributionZipPath).toBeTruthy()
    expect(result.distributionDigest).toBeTruthy()
    const layer3Bytes = fs.readFileSync(result.distributionZipPath)
    expect(sha256(layer3Bytes)).toBe(result.distributionDigest.sha256)
    expect(sha512(layer3Bytes)).toBe(result.distributionDigest.sha512)
    expect(fs.readFileSync(path.join(outDir, `SHA256SUMS-distribution-${version}.txt`), 'utf8').trim()).toBe(
      `${result.distributionDigest.sha256}  ${result.distributionZipName}`
    )

    // Extracting Layer 3 yields intact app tree + sibling updater-bootstrap/ (no cycle).
    await extractZipSafely(result.distributionZipPath, extractedDir)
    expect(fs.existsSync(path.join(extractedDir, 'CHATSY STUDIO.exe'))).toBe(true)
    expect(fs.existsSync(path.join(extractedDir, 'resources', 'app.asar'))).toBe(true)
    expect(fs.existsSync(path.join(extractedDir, 'SHA256SUMS.txt'))).toBe(true)
    for (const file of [
      'root-policy.json',
      'root-policy.json.sig.json',
      'installed-release.json',
      'installed-release.json.sig.json',
      `chatsy-update-manifest-${version}.json`,
      `chatsy-update-manifest-${version}.json.sig.json`,
      'SHA256SUMS.txt.sig.json'
    ]) {
      expect(fs.existsSync(path.join(extractedDir, 'updater-bootstrap', file))).toBe(true)
    }
    expect(fs.existsSync(path.join(unpackedDir, 'updater-bootstrap'))).toBe(false)
  })

  it('keeps the draft release workflow YAML wired to non-circular distribution packaging', () => {
    const workflowRaw = readFileSync(path.join(projectRoot, '.github/workflows/chatsy-release.yml'), 'utf8')
    const workflow = parse(workflowRaw) as {
      on: Record<string, unknown>
      jobs: {
        'publish-draft': { steps: Array<{ name: string; run?: string }> }
      }
    }
    expect(Object.keys(workflow.on)).toEqual(['workflow_dispatch'])
    const steps = workflow.jobs['publish-draft'].steps
    const signStep = steps.find((step) => step.name.includes('Generate v2 update manifest'))
    const verifyStep = steps.find((step) => step.name.includes('Verify manifest, signature metadata'))
    const draftStep = steps.find((step) => step.name.includes('Create draft GitHub Release'))
    expect(signStep?.run).toContain('scripts/chatsy/produce-release-anchor.mjs')
    expect(signStep?.run).toContain('--bootstrap-dir "release-assets/updater-bootstrap"')
    expect(signStep?.run).toContain(
      '--distribution-zip "release-assets/CHATSY-STUDIO-${VERSION}-win-x64-distribution.zip"'
    )
    expect(signStep?.run).toContain('--manifest-sig')
    expect(signStep?.run).toContain('--checksums-sig')
    expect(signStep?.run).toContain('--unpacked "extracted-layer1"')
    expect(verifyStep?.run).toContain('installed-release.json')
    expect(verifyStep?.run).toContain('updater-bootstrap/')
    expect(verifyStep?.run).toContain('CHATSY-STUDIO-${version}-win-x64-distribution.zip')
    expect(draftStep?.run).toContain('find release-assets -maxdepth 1 -type f')
    expect(draftStep?.run).not.toContain('release-assets/*')
  })

  it.each([
    ['2.1.0', 'latest'],
    ['2.1.0-rc.1', 'rc'],
    ['2.1.0-beta.2', 'beta']
  ])('maps %s to its update channel', (version, channel) => {
    expect(getReleaseChannel(version)).toBe(channel)
  })

  it('defines the complete Linux artifact contract', () => {
    expect(
      getExpectedReleaseArtifacts({
        platform: 'linux',
        productName: 'Cherry Studio',
        version: '2.1.0-rc.1'
      })
    ).toEqual({
      files: [
        'Cherry-Studio-2.1.0-rc.1-linux-x64.AppImage',
        'Cherry-Studio-2.1.0-rc.1-linux-x64.deb',
        'Cherry-Studio-2.1.0-rc.1-linux-x64.rpm',
        'Cherry-Studio-2.1.0-rc.1-linux-arm64.AppImage',
        'Cherry-Studio-2.1.0-rc.1-linux-arm64.deb',
        'Cherry-Studio-2.1.0-rc.1-linux-arm64.rpm'
      ],
      manifests: [
        {
          file: 'rc-linux.yml',
          urls: ['Cherry-Studio-2.1.0-rc.1-linux-x64.AppImage']
        },
        {
          file: 'rc-linux-arm64.yml',
          urls: ['Cherry-Studio-2.1.0-rc.1-linux-arm64.AppImage']
        }
      ]
    })
  })

  it('requires both macOS updater blockmaps', () => {
    expect(
      getExpectedReleaseArtifacts({
        platform: 'mac',
        productName: 'Cherry Studio',
        version: '2.1.0'
      }).files
    ).toEqual([
      'Cherry-Studio-2.1.0-mac-x64.zip',
      'Cherry-Studio-2.1.0-mac-x64.zip.blockmap',
      'Cherry-Studio-2.1.0-mac-arm64.zip',
      'Cherry-Studio-2.1.0-mac-arm64.zip.blockmap',
      'Cherry-Studio-2.1.0-mac-x64.dmg',
      'Cherry-Studio-2.1.0-mac-arm64.dmg'
    ])
  })
})
