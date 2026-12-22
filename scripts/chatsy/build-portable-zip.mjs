import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ZipArchive } from 'archiver'

import { collectCriticalFiles, produceSignedReleaseAnchor } from './produce-release-anchor.mjs'
import { assertValidReleaseVersion, channelForReleaseVersion } from './release-version.mjs'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const require = createRequire(path.join(projectRoot, 'package.json'))

const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'))
const version = assertValidReleaseVersion(packageJson.version, 'package.json version')

const buildDir = path.join(projectRoot, '.portable-build')
const unpackedDir = path.join(buildDir, 'win-unpacked')
const distDir = path.join(projectRoot, 'dist')
const zipName = `CHATSY-STUDIO-${version}-win-x64-portable.zip`
const zipPath = path.join(distDir, zipName)
const externalSha256Path = path.join(distDir, `SHA256SUMS-${version}.txt`)
const externalSha512Path = path.join(distDir, `SHA512SUMS-${version}.txt`)
const marker = { format: 1, product: 'CHATSY STUDIO', distribution: 'portable-zip' }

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

function cleanupCurrentVersionOutputs() {
  for (const output of [zipPath, externalSha256Path, externalSha512Path]) {
    fs.rmSync(output, { force: true })
  }
}

function stagePortableFiles() {
  const required = ['CHATSY STUDIO.exe', 'resources/app.asar', 'LICENSE.electron.txt', 'LICENSES.chromium.html']
  for (const relative of required) {
    const filePath = path.join(unpackedDir, relative)
    if (!fs.existsSync(filePath) || fs.statSync(filePath).size === 0) {
      throw new Error(`Required packaged file is missing or empty: ${relative}`)
    }
  }
  for (const forbidden of [
    'chatsy-data',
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
  for (const doc of [
    'PORTABLE_ARCHITECTURE.md',
    'PORTABLE_UPDATE_GUIDE.md',
    'CREDENTIAL_VAULT.md',
    'SECURITY.md',
    'NORTON_DETECTIONS.md',
    'IDENTITY.md'
  ]) {
    const source = path.join(projectRoot, 'docs/chatsy', doc)
    if (!fs.existsSync(source)) throw new Error(`Required documentation is missing: docs/chatsy/${doc}`)
    fs.copyFileSync(source, path.join(docsTarget, doc))
  }
}

function writeInternalChecksums() {
  const files = listFiles(unpackedDir)
    .map((filePath) => path.relative(unpackedDir, filePath).replaceAll('\\', '/'))
    .filter((relative) => relative !== 'SHA256SUMS.txt')
    .sort((left, right) => left.localeCompare(right, 'en'))
  const lines = files.map((relative) => `${sha256File(path.join(unpackedDir, relative))}  ${relative}`)
  fs.writeFileSync(path.join(unpackedDir, 'SHA256SUMS.txt'), `${lines.join('\n')}\n`, 'utf8')
  return files.length
}

function createZip(sourceDir = unpackedDir, destinationZip = zipPath) {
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

function writeExternalChecksums(
  targetZip = zipPath,
  targetZipName = zipName,
  outDir = distDir,
  targetVersion = version
) {
  const sha256Path = path.join(outDir, `SHA256SUMS-${targetVersion}.txt`)
  const sha512Path = path.join(outDir, `SHA512SUMS-${targetVersion}.txt`)
  const sha256 = sha256File(targetZip)
  const sha512 = sha512File(targetZip)
  fs.writeFileSync(sha256Path, `${sha256}  ${targetZipName}\n`, 'utf8')
  fs.writeFileSync(sha512Path, `${sha512}  ${targetZipName}\n`, 'utf8')
  return { sha256, sha512, size: fs.statSync(targetZip).size, sha256Path, sha512Path }
}

/**
 * Reusable real packaging + signed distribution pipeline (F24-01).
 * Packages an unpacked portable directory, writes SHA256SUMS.txt, builds the
 * portable ZIP and external checksums, writes critical-files.json, and when
 * `signing` is provided produces the complete signed v2 release bundle
 * including `installed-release.json` and `installed-release.json.sig.json`.
 */
export async function packagePortableDistribution({
  releaseVersion,
  sourceUnpackedDir,
  outputDir,
  channel = channelForReleaseVersion(releaseVersion),
  signing
}) {
  const validVersion = assertValidReleaseVersion(releaseVersion, 'release version')
  if (channelForReleaseVersion(validVersion) !== channel) {
    throw new Error(`Version ${validVersion} does not match channel ${channel}`)
  }
  fs.mkdirSync(outputDir, { recursive: true })

  // Internal checksums cover every packaged file except SHA256SUMS.txt itself.
  const files = listFiles(sourceUnpackedDir)
    .map((filePath) => path.relative(sourceUnpackedDir, filePath).replaceAll('\\', '/'))
    .filter((relative) => relative !== 'SHA256SUMS.txt')
    .sort((left, right) => left.localeCompare(right, 'en'))
  const checksumLines = files.map((relative) => `${sha256File(path.join(sourceUnpackedDir, relative))}  ${relative}`)
  fs.writeFileSync(path.join(sourceUnpackedDir, 'SHA256SUMS.txt'), `${checksumLines.join('\n')}\n`, 'utf8')

  const targetZipName = `CHATSY-STUDIO-${validVersion}-win-x64-portable.zip`
  const targetZipPath = path.join(outputDir, targetZipName)
  fs.rmSync(targetZipPath, { force: true })
  await createZip(sourceUnpackedDir, targetZipPath)

  const digest = writeExternalChecksums(targetZipPath, targetZipName, outputDir, validVersion)
  const criticalFiles = collectCriticalFiles(sourceUnpackedDir)
  fs.writeFileSync(path.join(outputDir, 'critical-files.json'), `${JSON.stringify(criticalFiles, null, 2)}\n`, 'utf8')
  fs.copyFileSync(path.join(sourceUnpackedDir, 'SHA256SUMS.txt'), path.join(outputDir, 'SHA256SUMS.txt'))

  let anchorResult = null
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
  }
  return {
    version: validVersion,
    channel,
    checksummedFiles: files.length,
    zipName: targetZipName,
    zipPath: targetZipPath,
    digest,
    criticalFiles,
    anchorResult
  }
}

async function main() {
  console.log(`[portable-zip] Building CHATSY STUDIO ${version} Windows x64 portable ZIP`)
  fs.rmSync(buildDir, { recursive: true, force: true })
  fs.mkdirSync(buildDir, { recursive: true })
  fs.mkdirSync(distDir, { recursive: true })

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

  stagePortableFiles()
  const checksummedFiles = writeInternalChecksums()

  // Validate the complete staging tree (including internal checksums) before writing
  // any ZIP or external checksum into dist/. A failed check leaves historical and
  // previously published outputs untouched.
  run(process.execPath, [
    path.join(projectRoot, 'scripts/chatsy/check-chatsy-artifacts.mjs'),
    '--unpacked',
    unpackedDir
  ])

  cleanupCurrentVersionOutputs()
  let digest
  try {
    await createZip()
    digest = writeExternalChecksums()
    const criticalFiles = collectCriticalFiles(unpackedDir)
    fs.writeFileSync(path.join(distDir, 'critical-files.json'), `${JSON.stringify(criticalFiles, null, 2)}\n`, 'utf8')
    fs.copyFileSync(path.join(unpackedDir, 'SHA256SUMS.txt'), path.join(distDir, 'SHA256SUMS.txt'))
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
