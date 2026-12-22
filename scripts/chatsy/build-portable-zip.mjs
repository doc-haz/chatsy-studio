import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ZipArchive } from 'archiver'

import { PACKAGED_CHATSY_DOCS } from './release-hygiene-rules.mjs'
import { assertValidReleaseVersion } from './release-version.mjs'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const require = createRequire(path.join(projectRoot, 'package.json'))

const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'))
const version = assertValidReleaseVersion(packageJson.version, 'package.json version')

function parseCandidateArgs(argv) {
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
  for (const doc of PACKAGED_CHATSY_DOCS) {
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

function createZip() {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(zipPath)
    const archive = new ZipArchive({ zlib: { level: 6 }, statConcurrency: 4 })
    output.on('close', resolve)
    output.on('error', reject)
    archive.on('warning', (error) => {
      if (error.code === 'ENOENT') console.warn(`[portable-zip] warning: ${error.message}`)
      else reject(error)
    })
    archive.on('error', reject)
    archive.pipe(output)
    archive.directory(unpackedDir, false)
    void archive.finalize()
  })
}

function writeExternalChecksums() {
  const sha256 = sha256File(zipPath)
  const sha512 = sha512File(zipPath)
  fs.writeFileSync(externalSha256Path, `${sha256}  ${zipName}\n`, 'utf8')
  fs.writeFileSync(externalSha512Path, `${sha512}  ${zipName}\n`, 'utf8')
  return { sha256, sha512, size: fs.statSync(zipPath).size }
}

async function main() {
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

  stagePortableFiles()
  // Release hygiene (M-03): block private paths, usernames, secrets, work files
  // and stale docs before checksums or the ZIP are written to dist/.
  run(process.execPath, [path.join(projectRoot, 'scripts/chatsy/check-release-hygiene.mjs'), '--unpacked', unpackedDir])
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

main().catch((error) => {
  console.error(`[portable-zip] FAILED: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
})
