import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { assertValidReleaseVersion, channelForReleaseVersion } from './release-version.mjs'

export const NORMATIVE_CRITICAL_FILES = [
  'CHATSY STUDIO.exe',
  'resources/app.asar',
  'chatsy-portable.json',
  'SHA256SUMS.txt'
]

const SHA256_HEX = /^[0-9a-f]{64}$/
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/

function sha256Buffer(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function hashFile(filePath, algorithm) {
  const hash = createHash(algorithm)
  const fd = fs.openSync(filePath, 'r')
  try {
    const buffer = Buffer.allocUnsafe(1024 * 1024)
    let read
    while ((read = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) {
      hash.update(buffer.subarray(0, read))
    }
  } finally {
    fs.closeSync(fd)
  }
  return hash.digest('hex')
}

function atomicWriteFile(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const temp = `${filePath}.${process.pid}.${Date.now()}.tmp`
  const fd = fs.openSync(temp, 'w', 0o600)
  try {
    fs.writeFileSync(fd, data)
    fs.fsyncSync(fd)
  } finally {
    fs.closeSync(fd)
  }
  fs.renameSync(temp, filePath)
}

function parseEd25519PublicKey(pem, label) {
  const key = createPublicKey(pem)
  if (key.asymmetricKeyType !== 'ed25519') {
    throw new Error(`${label} must be an Ed25519 public key`)
  }
  return key
}

function signDetachedEd25519(fileBytes, fileName, privateKeyPem, keyId) {
  const privateKey = createPrivateKey(privateKeyPem)
  if (privateKey.asymmetricKeyType !== 'ed25519') {
    throw new Error(`Signing key ${keyId} must be Ed25519`)
  }
  const signature = sign(null, fileBytes, privateKey).toString('base64')
  const sha256 = sha256Buffer(fileBytes)
  return Buffer.from(
    `${JSON.stringify({ schemaVersion: 1, algorithm: 'ed25519', keyId, file: fileName, sha256, signature }, null, 2)}\n`,
    'utf8'
  )
}

/**
 * Verify a threshold-signed (minimum 2-of-N) offline root policy and return
 * delegated release key metadata. Mirrors src/main/updater/trustPolicy.ts so
 * the packaging producer enforces the exact same trust invariants.
 */
export function verifyRootPolicyForProducer({
  rootPolicyBytes,
  rootPolicySignatureBytes,
  rootKeys,
  rootThreshold = 2,
  now = new Date()
}) {
  if (!Number.isSafeInteger(rootThreshold) || rootThreshold < 2) {
    throw new Error('Root signature threshold must be at least 2')
  }
  const rootKeyIds = Object.keys(rootKeys || {})
  if (rootKeyIds.length < rootThreshold) {
    throw new Error(`Configured root keys (${rootKeyIds.length}) are below required threshold (${rootThreshold})`)
  }
  const envelope = JSON.parse(rootPolicySignatureBytes.toString('utf8'))
  if (
    envelope.schemaVersion !== 1 ||
    envelope.algorithm !== 'ed25519' ||
    envelope.file !== 'root-policy.json' ||
    envelope.sha256 !== sha256Buffer(rootPolicyBytes) ||
    !Array.isArray(envelope.signatures)
  ) {
    throw new Error('Invalid root-policy.json signature envelope')
  }
  const validSigners = new Set()
  for (const entry of envelope.signatures) {
    const pem = rootKeys[entry?.keyId]
    if (!pem || typeof entry?.signature !== 'string') continue
    const pub = parseEd25519PublicKey(pem, entry.keyId)
    const sigBuf = Buffer.from(entry.signature, 'base64')
    if (sigBuf.length !== 64) continue
    if (verify(null, rootPolicyBytes, pub, sigBuf)) validSigners.add(entry.keyId)
  }
  if (validSigners.size < rootThreshold) {
    throw new Error(`Root policy has ${validSigners.size} valid distinct signatures; requires ${rootThreshold}`)
  }
  const policy = JSON.parse(rootPolicyBytes.toString('utf8'))
  if (
    policy.schemaVersion !== 1 ||
    policy.product !== 'CHATSY STUDIO' ||
    !Number.isSafeInteger(policy.rootVersion) ||
    policy.rootVersion <= 0 ||
    !Number.isSafeInteger(policy.minimumRootVersion) ||
    policy.minimumRootVersion > policy.rootVersion ||
    !Number.isSafeInteger(policy.threshold) ||
    policy.threshold < rootThreshold ||
    validSigners.size < policy.threshold
  ) {
    throw new Error('Root policy metadata failed validation')
  }
  if (
    typeof policy.issuedAt !== 'string' ||
    !ISO_UTC.test(policy.issuedAt) ||
    typeof policy.expires !== 'string' ||
    !ISO_UTC.test(policy.expires) ||
    Date.parse(policy.expires) <= Date.parse(policy.issuedAt) ||
    Date.parse(policy.expires) < now.getTime()
  ) {
    throw new Error('Root policy timestamps are invalid or expired')
  }
  const revoked = new Set(Array.isArray(policy.revokedKeyIds) ? policy.revokedKeyIds : [])
  const delegatedKeys = new Map()
  for (const entry of Array.isArray(policy.keys) ? policy.keys : []) {
    if (entry.role === 'root-recovery') continue
    if (revoked.has(entry.keyId)) continue
    if (entry.expiresAt && Date.parse(entry.expiresAt) < now.getTime()) continue
    delegatedKeys.set(entry.keyId, entry)
  }
  return { policy, delegatedKeys, validSigners: [...validSigners].sort() }
}

/**
 * Collect and verify the normative criticalFiles[] entries from an unpacked
 * Windows portable tree (ZCU-10).
 */
export function collectCriticalFiles(unpackedDir) {
  return NORMATIVE_CRITICAL_FILES.map((relative) => {
    const full = path.join(unpackedDir, ...relative.split('/'))
    const stats = fs.lstatSync(full)
    if (!stats.isFile() || stats.isSymbolicLink() || stats.nlink > 1 || stats.size <= 0) {
      throw new Error(`Critical file is missing, empty, or unsafe: ${relative}`)
    }
    const bytes = fs.readFileSync(full)
    return {
      path: relative,
      sha256: sha256Buffer(bytes),
      size: bytes.length
    }
  })
}

/**
 * Real production producer for `installed-release.json` and
 * `installed-release.json.sig.json` (F24-01 / ZCU-03).
 *
 * Refuses to sign unless:
 * - the 2-of-3 offline root policy is valid and unexpired,
 * - the signing keyId is actively delegated by that root policy with the
 *   required role (`prod-primary` for stable/beta, `dev-internal` for dev)
 *   and channel,
 * - the packaged ZIP hash and size match the v2 manifest asset,
 * - every normative critical file in `unpackedDir` (if provided) matches the
 *   manifest's `criticalFiles[]`, and
 * - the resulting signature self-verifies against the root-delegated key.
 */
export function produceSignedReleaseAnchor({
  version,
  channel,
  zipPath,
  manifestBytes,
  unpackedDir,
  rootPolicyBytes,
  rootPolicySignatureBytes,
  rootKeys,
  rootThreshold = 2,
  privateKeyPem,
  keyId,
  installedAt = new Date().toISOString(),
  now = new Date(),
  outDir
}) {
  const validVersion = assertValidReleaseVersion(version, 'release version')
  const expectedChannel = channelForReleaseVersion(validVersion)
  if (expectedChannel !== channel) {
    throw new Error(`Version ${validVersion} belongs to channel ${expectedChannel}, not ${channel}`)
  }
  if (!ISO_UTC.test(installedAt)) {
    throw new Error(`installedAt must be an ISO UTC timestamp: ${installedAt}`)
  }
  const verifiedRoot = verifyRootPolicyForProducer({
    rootPolicyBytes,
    rootPolicySignatureBytes,
    rootKeys,
    rootThreshold,
    now
  })
  const expectedRole = channel === 'dev' ? 'dev-internal' : 'prod-primary'
  const delegated = verifiedRoot.delegatedKeys.get(keyId)
  if (!delegated || delegated.role !== expectedRole || !delegated.channels.includes(channel)) {
    throw new Error(`Signing key ${keyId} is not actively delegated for ${expectedRole}/${channel} by root policy`)
  }
  const manifest = JSON.parse(manifestBytes.toString('utf8'))
  if (
    manifest.schemaVersion !== 2 ||
    manifest.product !== 'CHATSY STUDIO' ||
    manifest.version !== validVersion ||
    manifest.channel !== channel
  ) {
    throw new Error('Manifest does not match requested v2 release identity')
  }
  const asset = Array.isArray(manifest.assets)
    ? manifest.assets.find((item) => item.platform === 'windows' && item.arch === 'x64' && item.kind === 'portable-zip')
    : null
  if (!asset) {
    throw new Error('Manifest has no Windows x64 portable-zip asset')
  }
  const zipStats = fs.lstatSync(zipPath)
  if (!zipStats.isFile() || zipStats.isSymbolicLink() || zipStats.nlink > 1) {
    throw new Error(`Release ZIP is missing or unsafe: ${zipPath}`)
  }
  const artifactSha256 = hashFile(zipPath, 'sha256')
  const artifactSha512 = hashFile(zipPath, 'sha512')
  if (zipStats.size !== asset.size || artifactSha256 !== asset.sha256 || artifactSha512 !== asset.sha512) {
    throw new Error('Release ZIP size/hashes do not match the v2 manifest asset')
  }

  const criticalFiles = manifest.criticalFiles
  if (!Array.isArray(criticalFiles) || criticalFiles.length !== NORMATIVE_CRITICAL_FILES.length) {
    throw new Error('Manifest criticalFiles must match the normative Windows critical file set')
  }
  const expectedPaths = new Set(NORMATIVE_CRITICAL_FILES)
  for (const entry of criticalFiles) {
    if (
      !expectedPaths.has(entry.path) ||
      typeof entry.sha256 !== 'string' ||
      !SHA256_HEX.test(entry.sha256) ||
      !Number.isSafeInteger(entry.size) ||
      entry.size <= 0
    ) {
      throw new Error(`Invalid manifest criticalFiles entry: ${entry?.path}`)
    }
    expectedPaths.delete(entry.path)
  }
  if (unpackedDir) {
    const actualFiles = collectCriticalFiles(unpackedDir)
    const byPath = new Map(actualFiles.map((item) => [item.path, item]))
    for (const entry of criticalFiles) {
      const actual = byPath.get(entry.path)
      if (!actual || actual.sha256 !== entry.sha256 || actual.size !== entry.size) {
        throw new Error(`Unpacked critical file mismatch for ${entry.path}`)
      }
    }
  }

  const manifestSha256 = sha256Buffer(manifestBytes)
  const anchor = {
    schemaVersion: 1,
    product: 'CHATSY STUDIO',
    version: validVersion,
    channel,
    manifestSha256,
    artifactSha256,
    criticalFiles,
    installedAt
  }
  const anchorBytes = Buffer.from(`${JSON.stringify(anchor, null, 2)}\n`, 'utf8')
  const anchorSigBytes = signDetachedEd25519(anchorBytes, 'installed-release.json', privateKeyPem, keyId)

  // Self-verify against the root-delegated public key before persisting.
  const delegatedPub = parseEd25519PublicKey(delegated.publicKeyPem, keyId)
  const parsedEnvelope = JSON.parse(anchorSigBytes.toString('utf8'))
  if (!verify(null, anchorBytes, delegatedPub, Buffer.from(parsedEnvelope.signature, 'base64'))) {
    throw new Error('Produced installed-release.json signature failed self-verification')
  }

  if (outDir) {
    atomicWriteFile(path.join(outDir, 'installed-release.json'), anchorBytes)
    atomicWriteFile(path.join(outDir, 'installed-release.json.sig.json'), anchorSigBytes)
  }
  return { anchor, anchorBytes, anchorSigBytes, manifestSha256, artifactSha256 }
}

function parseCliArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i]
    const value = argv[i + 1]
    if (!flag.startsWith('--') || value === undefined) throw new Error(`Invalid argument: ${flag}`)
    args[flag.slice(2)] = value
    i += 1
  }
  return args
}

function runCli() {
  const args = parseCliArgs(process.argv.slice(2))
  const required = [
    'version',
    'channel',
    'zip',
    'manifest',
    'root-policy',
    'root-policy-sig',
    'root-keys',
    'key-id',
    'out-dir'
  ]
  for (const name of required) {
    if (!args[name]) throw new Error(`Missing required argument --${name}`)
  }
  const privateKeyPem = args['private-key-file']
    ? fs.readFileSync(args['private-key-file'], 'utf8')
    : process.env.CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64
      ? Buffer.from(process.env.CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64, 'base64').toString('utf8')
      : ''
  if (!privateKeyPem) throw new Error('Missing --private-key-file or CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64')

  const result = produceSignedReleaseAnchor({
    version: args.version,
    channel: args.channel,
    zipPath: path.resolve(args.zip),
    manifestBytes: fs.readFileSync(path.resolve(args.manifest)),
    ...(args.unpacked ? { unpackedDir: path.resolve(args.unpacked) } : {}),
    rootPolicyBytes: fs.readFileSync(path.resolve(args['root-policy'])),
    rootPolicySignatureBytes: fs.readFileSync(path.resolve(args['root-policy-sig'])),
    rootKeys: JSON.parse(fs.readFileSync(path.resolve(args['root-keys']), 'utf8')),
    rootThreshold: args['root-threshold'] ? Number(args['root-threshold']) : 2,
    privateKeyPem,
    keyId: args['key-id'],
    ...(args['installed-at'] ? { installedAt: args['installed-at'] } : {}),
    outDir: path.resolve(args['out-dir'])
  })
  console.log(
    `[anchor-producer] Produced verified installed-release.json for ${result.anchor.version} (${result.anchor.channel}) manifestSha256=${result.manifestSha256}`
  )
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  try {
    runCli()
  } catch (error) {
    console.error(`[anchor-producer] FAILED: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
