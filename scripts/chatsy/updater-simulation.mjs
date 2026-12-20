import { createHash, generateKeyPairSync, sign, verify } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { assertValidReleaseVersion, channelForReleaseVersion } from './release-version.mjs'

const PRODUCT = 'CHATSY STUDIO'
const DEFAULT_BASE_URL = 'https://github.com/doc-haz/chatsy-studio/releases/download'
const TEST_KEY_ID = 'chatsy-dev-test'

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'))
}

function hashFile(filePath, algorithm) {
  const hash = createHash(algorithm)
  const fd = fs.openSync(filePath, 'r')
  try {
    const buffer = Buffer.allocUnsafe(1024 * 1024)
    let bytesRead
    while ((bytesRead = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) hash.update(buffer.subarray(0, bytesRead))
  } finally {
    fs.closeSync(fd)
  }
  return hash.digest('hex')
}

function signatureEnvelope(fileBytes, fileName, privateKey, keyId) {
  return {
    schemaVersion: 1,
    algorithm: 'ed25519',
    keyId,
    file: fileName,
    sha256: createHash('sha256').update(fileBytes).digest('hex'),
    signature: sign(null, fileBytes, privateKey).toString('base64')
  }
}

function verifyEnvelope(fileBytes, fileName, envelope, publicKey) {
  if (envelope.file !== fileName) throw new Error('signature file mismatch')
  if (envelope.algorithm !== 'ed25519' || envelope.schemaVersion !== 1) throw new Error('signature algorithm mismatch')
  const digest = createHash('sha256').update(fileBytes).digest('hex')
  if (digest !== envelope.sha256) throw new Error('signature sha256 mismatch')
  const valid = verify(null, fileBytes, publicKey, Buffer.from(envelope.signature, 'base64'))
  if (!valid) throw new Error('invalid Ed25519 signature')
}

function parseArgs(argv) {
  const [command = 'generate', ...rest] = argv
  const args = { command }
  for (let index = 0; index < rest.length; index += 1) {
    const key = rest[index]
    if (!key.startsWith('--')) throw new Error(`Unexpected argument: ${key}`)
    const name = key.slice(2)
    const value = rest[index + 1]
    if (!value || value.startsWith('--')) throw new Error(`Missing value for ${key}`)
    args[name] = value
    index += 1
  }
  return args
}

function generate(args) {
  const version = assertValidReleaseVersion(args.version, '--version')
  const channel = args.channel ?? channelForReleaseVersion(version)
  if (!['stable', 'beta', 'dev'].includes(channel)) throw new Error('--channel must be stable, beta or dev')
  if (channelForReleaseVersion(version) !== channel) throw new Error('--channel does not match version channel')
  const zipPath = path.resolve(args.zip)
  if (!fs.existsSync(zipPath) || !fs.statSync(zipPath).isFile()) throw new Error('--zip must point to an artifact file')
  const outDir = path.resolve(args.out)
  fs.mkdirSync(outDir, { recursive: true })
  const assetName = `CHATSY-STUDIO-${version}-win-x64-portable.zip`
  const baseUrl = (args['base-url'] ?? DEFAULT_BASE_URL).replace(/\/+$/, '')
  const tag = `v${version}`
  const manifestFile = `chatsy-update-manifest-${version}.json`
  const descriptorFile = `chatsy-channel-${channel}.json`
  const assetUrl = `${baseUrl}/${tag}/${assetName}`
  const manifestUrl = `${baseUrl}/${tag}/${manifestFile}`
  const manifestSignatureUrl = `${manifestUrl}.sig.json`
  const zipStat = fs.statSync(zipPath)
  const manifest = {
    schemaVersion: 1,
    product: PRODUCT,
    channel,
    version,
    releasedAt: new Date().toISOString(),
    requiresDataBackup: args['requires-data-backup'] === 'true',
    ...(args['notes-url'] ? { notesUrl: args['notes-url'] } : {}),
    ...(args['minimum-version']
      ? { minimumVersion: assertValidReleaseVersion(args['minimum-version'], '--minimum-version') }
      : {}),
    assets: [
      {
        platform: 'windows',
        arch: 'x64',
        kind: 'portable-zip',
        name: assetName,
        url: assetUrl,
        size: zipStat.size,
        sha256: hashFile(zipPath, 'sha256'),
        sha512: hashFile(zipPath, 'sha512'),
        signature: { type: 'none', status: 'unsigned' }
      }
    ]
  }
  const descriptor = {
    schemaVersion: 1,
    product: PRODUCT,
    channel,
    latestVersion: version,
    releaseTag: tag,
    manifestFile,
    manifestUrl,
    manifestSignatureUrl,
    publishedAt: new Date().toISOString(),
    ...(args['minimum-updater-version']
      ? {
          minimumUpdaterVersion: assertValidReleaseVersion(args['minimum-updater-version'], '--minimum-updater-version')
        }
      : {})
  }
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString()
  const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  const descriptorBytes = Buffer.from(`${JSON.stringify(descriptor, null, 2)}\n`, 'utf8')
  const manifestSig = Buffer.from(
    `${JSON.stringify(signatureEnvelope(manifestBytes, manifestFile, privateKey, TEST_KEY_ID), null, 2)}\n`,
    'utf8'
  )
  const descriptorSig = Buffer.from(
    `${JSON.stringify(signatureEnvelope(descriptorBytes, descriptorFile, privateKey, TEST_KEY_ID), null, 2)}\n`,
    'utf8'
  )
  verifyEnvelope(manifestBytes, manifestFile, JSON.parse(manifestSig.toString('utf8')), publicKey)
  verifyEnvelope(descriptorBytes, descriptorFile, JSON.parse(descriptorSig.toString('utf8')), publicKey)

  const files = {
    'release-info.json': `${JSON.stringify(
      {
        testOnly: true,
        keyId: TEST_KEY_ID,
        publicKeyBase64: Buffer.from(publicKeyPem, 'utf8').toString('base64'),
        productName: 'CHATSY STUDIO',
        version,
        channel,
        assetName,
        assetSize: zipStat.size,
        assetSha256: manifest.assets[0].sha256,
        assetSha512: manifest.assets[0].sha512,
        manifestFile,
        manifestUrl,
        manifestSignatureUrl,
        descriptorFile,
        descriptorUrl: `${baseUrl}/${descriptorFile}`,
        descriptorSignatureUrl: `${baseUrl}/${descriptorFile}.sig.json`,
        assetUrl
      },
      null,
      2
    )}\n`,
    [manifestFile]: manifestBytes,
    [`${manifestFile}.sig.json`]: manifestSig,
    [descriptorFile]: descriptorBytes,
    [`${descriptorFile}.sig.json`]: descriptorSig,
    'test-public-key.pem': publicKeyPem
  }
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(outDir, name), content)
  }
  console.log(
    `Simulated release fixture generated (SYNTHETIC TEST KEY ONLY): ${version} (${channel}) in ${outDir} — ${assetName}, ${zipStat.size} bytes, sha256 ${manifest.assets[0].sha256}`
  )
}

function verifyRelease(args) {
  const dir = path.resolve(args.dir)
  const info = readJson(path.join(dir, 'release-info.json'))
  const publicKey = readJsonOrText(path.join(dir, 'test-public-key.pem'))
  const manifestBytes = fs.readFileSync(path.join(dir, info.manifestFile))
  const descriptorBytes = fs.readFileSync(path.join(dir, info.descriptorFile))
  verifyEnvelope(manifestBytes, info.manifestFile, readJson(path.join(dir, `${info.manifestFile}.sig.json`)), publicKey)
  verifyEnvelope(
    descriptorBytes,
    info.descriptorFile,
    readJson(path.join(dir, `${info.descriptorFile}.sig.json`)),
    publicKey
  )
  if (args.zip) {
    const zipPath = path.resolve(args.zip)
    const manifest = JSON.parse(manifestBytes.toString('utf8'))
    const size = fs.statSync(zipPath).size
    if (size !== manifest.assets[0].size) throw new Error('asset size mismatch')
    if (hashFile(zipPath, 'sha256') !== manifest.assets[0].sha256) throw new Error('asset sha256 mismatch')
    if (hashFile(zipPath, 'sha512') !== manifest.assets[0].sha512) throw new Error('asset sha512 mismatch')
  }
  console.log(`Simulated release fixture verified: ${info.version} (${info.channel})`)
}

function readJsonOrText(filePath) {
  const text = fs.readFileSync(filePath, 'utf8')
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  try {
    const args = parseArgs(process.argv.slice(2))
    if (args.command === 'generate') generate(args)
    else if (args.command === 'verify') verifyRelease(args)
    else throw new Error('Usage: updater-simulation.mjs <generate|verify> ...')
  } catch (error) {
    console.error(`[updater-simulation] ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}

export { signatureEnvelope, verifyEnvelope }
