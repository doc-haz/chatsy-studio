import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ZipArchive } from 'archiver'

import { collectCriticalFiles, produceSignedReleaseAnchor } from './produce-release-anchor.mjs'
import { PACKAGED_CHATSY_DOCS } from './release-hygiene-rules.mjs'
import { assertValidReleaseVersion, channelForReleaseVersion } from './release-version.mjs'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const require = createRequire(path.join(projectRoot, 'package.json'))

const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'))
const version = assertValidReleaseVersion(packageJson.version, 'package.json version')
const marker = { format: 1, product: 'CHATSY STUDIO', distribution: 'portable-zip' }

export function parseCandidateArgs(argv) {
  let candidateLabel = null
  let outputDir = null
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--candidate-label') {
      candidateLabel = argv[index + 1] ?? null
      index += 1
    } else if (arg === '--output-dir') {
      outputDir = argv[index + 1] ?? null
      index += 1
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }
  if (Boolean(candidateLabel) !== Boolean(outputDir)) {
    throw new Error('--candidate-label and --output-dir must be provided together')
  }
  if (candidateLabel) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,60}$/.test(candidateLabel)) {
      throw new Error('Candidate label contains unsupported characters')
    }
    const resolvedOutput = path.resolve(projectRoot, outputDir)
    const officialDist = path.resolve(projectRoot, 'dist')
    const relativeToDist = path.relative(officialDist, resolvedOutput)
    if (relativeToDist === '' || (!relativeToDist.startsWith('..') && !path.isAbsolute(relativeToDist))) {
      throw new Error('Experimental candidate output must be separate from the official dist directory')
    }
    return { candidateLabel, outputDir: resolvedOutput }
  }
  return { candidateLabel: null, outputDir: path.join(projectRoot, 'dist') }
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: projectRoot, stdio: 'inherit', ...options })
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error(`${path.basename(command)} exited with code ${result.status}`)
  }
}

function listFiles(dir) {
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...listFiles(full))
    else if (entry.isFile()) files.push(full)
  }
  return files
}

function hashFile(filePath, algorithm) {
  const hash = createHash(algorithm)
  const fd = fs.openSync(filePath, 'r')
  try {
    const buffer = Buffer.allocUnsafe(1024 * 1024)
    let bytesRead
    while ((bytesRead = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) {
      hash.update(buffer.subarray(0, bytesRead))
    }
  } finally {
    fs.closeSync(fd)
  }
  return hash.digest('hex')
}

function sha256File(filePath) {
  return hashFile(filePath, 'sha256')
}

function sha512File(filePath) {
  return hashFile(filePath, 'sha512')
}

function atomicWriteBuffer(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`
  const fd = fs.openSync(tempPath, 'w', 0o600)
  try {
    fs.writeFileSync(fd, data)
    fs.fsyncSync(fd)
  } finally {
    fs.closeSync(fd)
  }
  fs.renameSync(tempPath, filePath)
}

function stagePortableFiles(unpackedDir) {
  const required = ['CHATSY STUDIO.exe', 'resources/app.asar', 'LICENSE.electron.txt', 'LICENSES.chromium.html']
  for (const relative of required) {
    const filePath = path.join(unpackedDir, relative)
    if (!fs.existsSync(filePath) || fs.statSync(filePath).size === 0) {
      throw new Error(`Required packaged file is missing or empty: ${relative}`)
    }
  }
  for (const forbidden of [
    'chatsy-data',
    'updater-bootstrap',
    'resources/app-update.yml',
    'resources/cherry-studio',
    'resources/release-history.json'
  ]) {
    if (fs.existsSync(path.join(unpackedDir, forbidden))) {
      throw new Error(`Forbidden portable payload entry present: ${forbidden}`)
    }
  }

  fs.writeFileSync(path.join(unpackedDir, 'chatsy-portable.json'), `${JSON.stringify(marker, null, 2)}\n`, 'utf8')

  fs.copyFileSync(path.join(projectRoot, 'docs/chatsy/portable/LEEME.txt'), path.join(unpackedDir, 'LEEME.txt'))
  fs.copyFileSync(
    path.join(projectRoot, 'docs/chatsy/portable/README-PORTABLE.txt'),
    path.join(unpackedDir, 'README-PORTABLE.txt')
  )
  fs.copyFileSync(path.join(projectRoot, 'LICENSE'), path.join(unpackedDir, 'LICENSE'))
  fs.copyFileSync(path.join(projectRoot, 'THIRD_PARTY_NOTICES.md'), path.join(unpackedDir, 'THIRD_PARTY_NOTICES.md'))

  const docsTarget = path.join(unpackedDir, 'docs')
  fs.mkdirSync(docsTarget, { recursive: true })
  for (const doc of PACKAGED_CHATSY_DOCS) {
    const source = path.join(projectRoot, 'docs/chatsy', doc)
    if (!fs.existsSync(source)) throw new Error(`Required documentation is missing: docs/chatsy/${doc}`)
    fs.copyFileSync(source, path.join(docsTarget, doc))
  }
}

function writeInternalChecksums(unpackedDir) {
  const files = listFiles(unpackedDir)
    .map((filePath) => path.relative(unpackedDir, filePath).replaceAll('\\', '/'))
    .filter((relative) => relative !== 'SHA256SUMS.txt')
    .sort((left, right) => left.localeCompare(right, 'en'))
  const lines = files.map((relative) => `${sha256File(path.join(unpackedDir, relative))}  ${relative}`)
  fs.writeFileSync(path.join(unpackedDir, 'SHA256SUMS.txt'), `${lines.join('\n')}\n`, 'utf8')
  return files.length
}

function createZip(sourceDir, destinationZip) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(destinationZip)
    const archive = new ZipArchive({ zlib: { level: 6 }, statConcurrency: 4 })
    output.on('close', resolve)
    output.on('error', reject)
    archive.on('warning', (error) => {
      if (error.code === 'ENOENT') console.warn(`[portable-zip] warning: ${error.message}`)
      else reject(error)
    })
    archive.on('error', reject)
    archive.pipe(output)
    archive.directory(sourceDir, false)
    void archive.finalize()
  })
}

function writeExternalChecksums(targetZip, targetZipName, outDir, targetVersion, candidateSuffix = '') {
  const sha256Path = path.join(outDir, `SHA256SUMS-${targetVersion}${candidateSuffix}.txt`)
  const sha512Path = path.join(outDir, `SHA512SUMS-${targetVersion}${candidateSuffix}.txt`)
  const sha256 = sha256File(targetZip)
  const sha512 = sha512File(targetZip)
  fs.writeFileSync(sha256Path, `${sha256}  ${targetZipName}\n`, 'utf8')
  fs.writeFileSync(sha512Path, `${sha512}  ${targetZipName}\n`, 'utf8')
  return { sha256, sha512, size: fs.statSync(targetZip).size, sha256Path, sha512Path }
}

/**
 * Write the non-circular `updater-bootstrap/` directory placed alongside the
 * extracted portable application tree in the outer distribution bundle
 * (G24-01). Excluded from the inner ZIP and `SHA256SUMS.txt` so
 * `installed-release.json` can bind `artifactSha256` without a hash cycle.
 */
export function materializeUpdaterBootstrapBundle({
  bootstrapDir,
  version: releaseVersion,
  rootPolicyBytes,
  rootPolicySignatureBytes,
  manifestBytes,
  manifestSignatureBytes,
  anchorBytes,
  anchorSignatureBytes,
  checksumsSignatureBytes,
  artifactZipPath,
  artifactSignatureBytes
}) {
  const validVersion = assertValidReleaseVersion(releaseVersion, 'bootstrap release version')
  const manifestFile = `chatsy-update-manifest-${validVersion}.json`
  const zipName = `CHATSY-STUDIO-${validVersion}-win-x64-portable.zip`
  fs.rmSync(bootstrapDir, { recursive: true, force: true })
  fs.mkdirSync(bootstrapDir, { recursive: true })
  atomicWriteBuffer(path.join(bootstrapDir, 'root-policy.json'), rootPolicyBytes)
  atomicWriteBuffer(path.join(bootstrapDir, 'root-policy.json.sig.json'), rootPolicySignatureBytes)
  atomicWriteBuffer(path.join(bootstrapDir, 'installed-release.json'), anchorBytes)
  atomicWriteBuffer(path.join(bootstrapDir, 'installed-release.json.sig.json'), anchorSignatureBytes)
  if (manifestBytes && manifestSignatureBytes) {
    atomicWriteBuffer(path.join(bootstrapDir, manifestFile), manifestBytes)
    atomicWriteBuffer(path.join(bootstrapDir, `${manifestFile}.sig.json`), manifestSignatureBytes)
  }
  if (checksumsSignatureBytes) {
    atomicWriteBuffer(path.join(bootstrapDir, 'SHA256SUMS.txt.sig.json'), checksumsSignatureBytes)
  }
  if (artifactZipPath && artifactSignatureBytes) {
    fs.copyFileSync(artifactZipPath, path.join(bootstrapDir, zipName))
    atomicWriteBuffer(path.join(bootstrapDir, `${zipName}.sig.json`), artifactSignatureBytes)
  }
  return bootstrapDir
}

/**
 * Reusable real packaging + signed distribution pipeline (020-B hygiene +
 * 024-F/024-H3 signed anchor and non-circular bootstrap bundle).
 */
export async function packagePortableDistribution({
  releaseVersion,
  sourceUnpackedDir,
  outputDir,
  channel = channelForReleaseVersion(releaseVersion),
  candidateLabel = null,
  signing
}) {
  const validVersion = assertValidReleaseVersion(releaseVersion, 'release version')
  if (channelForReleaseVersion(validVersion) !== channel) {
    throw new Error(`Version ${validVersion} does not match channel ${channel}`)
  }
  const candidateSuffix = candidateLabel ? `-${candidateLabel}-INTERNAL-CANDIDATE` : ''
  fs.mkdirSync(outputDir, { recursive: true })

  // Internal checksums cover every packaged app file except SHA256SUMS.txt itself.
  const checksummedFiles = writeInternalChecksums(sourceUnpackedDir)

  const targetZipName = `CHATSY-STUDIO-${validVersion}${candidateSuffix}-win-x64-portable.zip`
  const targetZipPath = path.join(outputDir, targetZipName)
  fs.rmSync(targetZipPath, { force: true })
  await createZip(sourceUnpackedDir, targetZipPath)

  const digest = writeExternalChecksums(targetZipPath, targetZipName, outputDir, validVersion, candidateSuffix)
  const criticalFiles = collectCriticalFiles(sourceUnpackedDir)
  fs.writeFileSync(path.join(outputDir, 'critical-files.json'), `${JSON.stringify(criticalFiles, null, 2)}\n`, 'utf8')
  fs.copyFileSync(path.join(sourceUnpackedDir, 'SHA256SUMS.txt'), path.join(outputDir, 'SHA256SUMS.txt'))

  if (candidateLabel) {
    const metadataPath = path.join(outputDir, `CANDIDATE-${candidateLabel}-INFO.json`)
    fs.writeFileSync(
      metadataPath,
      `${JSON.stringify(
        {
          internalCandidate: true,
          distributable: false,
          candidateLabel,
          version: validVersion,
          builtAt: new Date().toISOString(),
          zipName: targetZipName,
          sha256: digest.sha256,
          sha512: digest.sha512,
          size: digest.size
        },
        null,
        2
      )}\n`,
      'utf8'
    )
  }

  let anchorResult = null
  let bootstrapDir = null
  if (signing) {
    const manifestBytes = signing.manifestBytes
    if (!manifestBytes) {
      throw new Error('signing.manifestBytes is required to produce installed-release.json')
    }
    anchorResult = produceSignedReleaseAnchor({
      version: validVersion,
      channel,
      zipPath: targetZipPath,
      manifestBytes,
      unpackedDir: sourceUnpackedDir,
      rootPolicyBytes: signing.rootPolicyBytes,
      rootPolicySignatureBytes: signing.rootPolicySignatureBytes,
      rootKeys: signing.rootKeys,
      rootThreshold: signing.rootThreshold ?? 2,
      privateKeyPem: signing.privateKeyPem,
      keyId: signing.keyId,
      ...(signing.installedAt ? { installedAt: signing.installedAt } : {}),
      ...(signing.now ? { now: signing.now } : {}),
      outDir: outputDir
    })
    if (signing.includeBootstrapDir !== false) {
      bootstrapDir = materializeUpdaterBootstrapBundle({
        bootstrapDir: signing.bootstrapDir ?? path.join(outputDir, 'updater-bootstrap'),
        version: validVersion,
        rootPolicyBytes: signing.rootPolicyBytes,
        rootPolicySignatureBytes: signing.rootPolicySignatureBytes,
        manifestBytes: signing.manifestBytes,
        manifestSignatureBytes: signing.manifestSignatureBytes,
        anchorBytes: anchorResult.anchorBytes,
        anchorSignatureBytes: anchorResult.anchorSigBytes,
        checksumsSignatureBytes: signing.checksumsSignatureBytes
      })
    }
  }
  return {
    version: validVersion,
    channel,
    candidateLabel,
    checksummedFiles,
    zipName: targetZipName,
    zipPath: targetZipPath,
    digest,
    criticalFiles,
    anchorResult,
    bootstrapDir
  }
}

async function main() {
  const candidateArgs = parseCandidateArgs(process.argv.slice(2))
  const candidateSuffix = candidateArgs.candidateLabel ? `-${candidateArgs.candidateLabel}-INTERNAL-CANDIDATE` : ''
  const buildDir = candidateArgs.candidateLabel
    ? path.join(projectRoot, `.portable-build-${candidateArgs.candidateLabel}`)
    : path.join(projectRoot, '.portable-build')
  const unpackedDir = path.join(buildDir, 'win-unpacked')
  const outputDir = candidateArgs.outputDir
  const zipName = `CHATSY-STUDIO-${version}${candidateSuffix}-win-x64-portable.zip`
  const zipPath = path.join(outputDir, zipName)
  const externalSha256Path = path.join(outputDir, `SHA256SUMS-${version}${candidateSuffix}.txt`)
  const externalSha512Path = path.join(outputDir, `SHA512SUMS-${version}${candidateSuffix}.txt`)

  const cleanupCurrentVersionOutputs = () => {
    for (const output of [zipPath, externalSha256Path, externalSha512Path]) {
      fs.rmSync(output, { force: true })
    }
  }

  console.log(
    `[portable-zip] Building CHATSY STUDIO ${version}${candidateSuffix} Windows x64 portable ZIP` +
      (candidateArgs.candidateLabel ? ' (INTERNAL CANDIDATE — NOT FOR DISTRIBUTION)' : '')
  )
  fs.rmSync(buildDir, { recursive: true, force: true })
  fs.mkdirSync(buildDir, { recursive: true })
  fs.mkdirSync(outputDir, { recursive: true })

  run(process.execPath, [path.join(projectRoot, 'scripts/chatsy/check-es-mx-i18n.mjs')])

  const electronBuilderCli = require.resolve('electron-builder/out/cli/cli.js')
  run(process.execPath, [
    electronBuilderCli,
    '--win',
    '--x64',
    '--dir',
    '--publish',
    'never',
    `--config.directories.output=${buildDir}`
  ])

  if (!fs.existsSync(unpackedDir)) {
    throw new Error(`electron-builder did not create ${unpackedDir}`)
  }

  stagePortableFiles(unpackedDir)
  // Release hygiene (M-03 / 020-B): block private paths, usernames, secrets,
  // work files and stale docs before checksums or the ZIP are written.
  run(process.execPath, [path.join(projectRoot, 'scripts/chatsy/check-release-hygiene.mjs'), '--unpacked', unpackedDir])
  const checksummedFiles = writeInternalChecksums(unpackedDir)

  // Validate the complete staging tree (including internal checksums) before
  // writing any ZIP or external checksum. Failed checks leave prior outputs untouched.
  run(process.execPath, [
    path.join(projectRoot, 'scripts/chatsy/check-chatsy-artifacts.mjs'),
    '--unpacked',
    unpackedDir
  ])

  cleanupCurrentVersionOutputs()
  let digest
  try {
    await createZip(unpackedDir, zipPath)
    digest = writeExternalChecksums(zipPath, zipName, outputDir, version, candidateSuffix)
    const criticalFiles = collectCriticalFiles(unpackedDir)
    fs.writeFileSync(path.join(outputDir, 'critical-files.json'), `${JSON.stringify(criticalFiles, null, 2)}\n`, 'utf8')
    fs.copyFileSync(path.join(unpackedDir, 'SHA256SUMS.txt'), path.join(outputDir, 'SHA256SUMS.txt'))
    if (candidateArgs.candidateLabel) {
      const metadataPath = path.join(outputDir, `CANDIDATE-${candidateArgs.candidateLabel}-INFO.json`)
      fs.writeFileSync(
        metadataPath,
        `${JSON.stringify(
          {
            internalCandidate: true,
            distributable: false,
            candidateLabel: candidateArgs.candidateLabel,
            version,
            builtAt: new Date().toISOString(),
            zipName,
            sha256: digest.sha256,
            sha512: digest.sha512,
            size: digest.size
          },
          null,
          2
        )}\n`,
        'utf8'
      )
      console.log(`[portable-zip] Candidate metadata: ${path.relative(projectRoot, metadataPath)}`)
    }
  } catch (error) {
    cleanupCurrentVersionOutputs()
    throw error
  }

  console.log(`[portable-zip] Staged files checksummed: ${checksummedFiles}`)
  console.log(`[portable-zip] Output: ${path.relative(projectRoot, zipPath)} (${digest.size} bytes)`)
  console.log(`[portable-zip] SHA-256 ${digest.sha256}`)
  console.log(`[portable-zip] SHA-512 ${digest.sha512}`)
  console.log(
    `[portable-zip] Checksums: ${path.relative(projectRoot, externalSha256Path)}, ${path.relative(projectRoot, externalSha512Path)}`
  )
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main().catch((error) => {
    console.error(`[portable-zip] FAILED: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  })
}
