import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ZipArchive } from 'archiver'

import {
  collectCriticalFiles,
  createDistributionArchive,
  materializeUpdaterBootstrapBundle,
  produceSignedReleaseAnchor,
  signDetachedEd25519File,
  writeArchiveExternalChecksums
} from './produce-release-anchor.mjs'
import { PACKAGED_CHATSY_DOCS } from './release-hygiene-rules.mjs'
import { assertValidReleaseVersion, channelForReleaseVersion } from './release-version.mjs'

export { createDistributionArchive, materializeUpdaterBootstrapBundle }

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const require = createRequire(path.join(projectRoot, 'package.json'))

const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'))
const version = assertValidReleaseVersion(packageJson.version, 'package.json version')
const marker = { format: 1, product: 'CHATSY STUDIO', distribution: 'portable-zip' }

export function parseCandidateArgs(argv) {
  let candidateLabel = null
  let outputDir = null
  let signingConfigPath = null
  let sourceUnpackedDir = null
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--candidate-label') {
      candidateLabel = argv[index + 1] ?? null
      index += 1
    } else if (arg === '--output-dir') {
      outputDir = argv[index + 1] ?? null
      index += 1
    } else if (arg === '--signing-config') {
      signingConfigPath = argv[index + 1] ?? null
      index += 1
    } else if (arg === '--source-unpacked') {
      sourceUnpackedDir = argv[index + 1] ?? null
      index += 1
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }
  if (Boolean(candidateLabel) !== Boolean(outputDir)) {
    throw new Error('--candidate-label and --output-dir must be provided together')
  }
  if (sourceUnpackedDir && !candidateLabel) {
    throw new Error('--source-unpacked is only allowed together with --candidate-label for isolated lab packaging')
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
    return {
      candidateLabel,
      outputDir: resolvedOutput,
      signingConfigPath: signingConfigPath ? path.resolve(projectRoot, signingConfigPath) : null,
      sourceUnpackedDir: sourceUnpackedDir ? path.resolve(projectRoot, sourceUnpackedDir) : null
    }
  }
  return {
    candidateLabel: null,
    outputDir: path.join(projectRoot, 'dist'),
    signingConfigPath: signingConfigPath ? path.resolve(projectRoot, signingConfigPath) : null,
    sourceUnpackedDir: null
  }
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
 * Reusable real packaging + signed distribution pipeline (020-B hygiene +
 * 024-F/024-H3/024-J3 signed anchor, non-circular `updater-bootstrap/`, and
 * single self-contained user distribution archive).
 */
export async function packagePortableDistribution({
  releaseVersion,
  sourceUnpackedDir,
  outputDir,
  channel = channelForReleaseVersion(releaseVersion),
  candidateLabel = null,
  beforeChecksums,
  beforeZip,
  signing
}) {
  const validVersion = assertValidReleaseVersion(releaseVersion, 'release version')
  if (channelForReleaseVersion(validVersion) !== channel) {
    throw new Error(`Version ${validVersion} does not match channel ${channel}`)
  }
  const candidateSuffix = candidateLabel ? `-${candidateLabel}-INTERNAL-CANDIDATE` : ''
  fs.mkdirSync(outputDir, { recursive: true })

  // Run release hygiene (020-B) BEFORE checksums or any ZIP is created.
  if (typeof beforeChecksums === 'function') await beforeChecksums(sourceUnpackedDir)

  // Internal checksums cover every packaged app file except SHA256SUMS.txt itself.
  const checksummedFiles = writeInternalChecksums(sourceUnpackedDir)

  // Run artifact verification BEFORE creating any ZIP or external checksums.
  if (typeof beforeZip === 'function') await beforeZip(sourceUnpackedDir)

  const targetZipName = `CHATSY-STUDIO-${validVersion}${candidateSuffix}-win-x64-portable.zip`
  const targetZipPath = path.join(outputDir, targetZipName)
  const externalSha256Path = path.join(outputDir, `SHA256SUMS-${validVersion}${candidateSuffix}.txt`)
  const externalSha512Path = path.join(outputDir, `SHA512SUMS-${validVersion}${candidateSuffix}.txt`)
  const distributionZipName = `CHATSY-STUDIO-${validVersion}${candidateSuffix}-win-x64-distribution.zip`
  const distributionZipPath = path.join(outputDir, distributionZipName)

  const cleanupCurrentOutputs = () => {
    for (const file of [targetZipPath, externalSha256Path, externalSha512Path, distributionZipPath]) {
      fs.rmSync(file, { force: true })
    }
  }

  cleanupCurrentOutputs()
  let digest
  let criticalFiles
  let anchorResult = null
  let bootstrapDir = null
  let distributionDigest = null
  try {
    await createZip(sourceUnpackedDir, targetZipPath)
    digest = writeExternalChecksums(targetZipPath, targetZipName, outputDir, validVersion, candidateSuffix)
    criticalFiles = collectCriticalFiles(sourceUnpackedDir)
    fs.writeFileSync(path.join(outputDir, 'critical-files.json'), `${JSON.stringify(criticalFiles, null, 2)}\n`, 'utf8')
    fs.copyFileSync(path.join(sourceUnpackedDir, 'SHA256SUMS.txt'), path.join(outputDir, 'SHA256SUMS.txt'))

    if (signing) {
      const now = signing.now ?? new Date()
      const publishedAt = signing.installedAt ?? now.toISOString()
      const downloadBase = (
        signing.downloadBaseUrl ?? `https://doc-haz.github.io/chatsy-studio/channels/${channel}/v${validVersion}`
      ).replace(/\/+$/, '')
      const canonicalAssetName = `CHATSY-STUDIO-${validVersion}-win-x64-portable.zip`
      const zipBytes = fs.readFileSync(targetZipPath)
      const checksumsBytes = fs.readFileSync(path.join(sourceUnpackedDir, 'SHA256SUMS.txt'))

      const zipSigBytes = signDetachedEd25519File(zipBytes, canonicalAssetName, signing.privateKeyPem, signing.keyId)
      const checksumsSigBytes =
        signing.checksumsSignatureBytes ??
        signDetachedEd25519File(checksumsBytes, 'SHA256SUMS.txt', signing.privateKeyPem, signing.keyId)

      let manifestBytes = signing.manifestBytes
      let manifestSignatureBytes = signing.manifestSignatureBytes
      if (!manifestBytes) {
        const manifestFile = `chatsy-update-manifest-${validVersion}.json`
        const manifestObj = {
          schemaVersion: 2,
          product: 'CHATSY STUDIO',
          channel,
          version: validVersion,
          releasedAt: publishedAt,
          requiresDataBackup: signing.requiresDataBackup ?? true,
          criticalFiles,
          checksumsSignatureUrl: `${downloadBase}/SHA256SUMS.txt.sig.json`,
          installedReleaseUrl: `${downloadBase}/installed-release.json`,
          installedReleaseSignatureUrl: `${downloadBase}/installed-release.json.sig.json`,
          assets: [
            {
              platform: 'windows',
              arch: 'x64',
              kind: 'portable-zip',
              name: canonicalAssetName,
              url: `${downloadBase}/${canonicalAssetName}`,
              size: digest.size,
              sha256: digest.sha256,
              sha512: digest.sha512,
              signature: {
                type: 'ed25519-artifact',
                status: 'valid',
                authenticodeStatus: signing.authenticodeSigned ? 'valid' : 'unsigned',
                artifactSignatureUrl: `${downloadBase}/${canonicalAssetName}.sig.json`,
                keyId: signing.keyId
              }
            }
          ]
        }
        manifestBytes = Buffer.from(`${JSON.stringify(manifestObj, null, 2)}\n`, 'utf8')
        manifestSignatureBytes = signDetachedEd25519File(
          manifestBytes,
          manifestFile,
          signing.privateKeyPem,
          signing.keyId
        )
        fs.writeFileSync(path.join(outputDir, manifestFile), manifestBytes)
        fs.writeFileSync(path.join(outputDir, `${manifestFile}.sig.json`), manifestSignatureBytes)
        fs.writeFileSync(path.join(outputDir, `${canonicalAssetName}.sig.json`), zipSigBytes)
        fs.writeFileSync(path.join(outputDir, 'SHA256SUMS.txt.sig.json'), checksumsSigBytes)

        const descriptorFile = `chatsy-channel-${channel}.json`
        const ttlDays = signing.descriptorTtlDays ?? (channel === 'stable' ? 30 : channel === 'beta' ? 14 : 7)
        const descriptorObj = {
          schemaVersion: 2,
          product: 'CHATSY STUDIO',
          channel,
          sequence: signing.descriptorSequence ?? 1,
          publishedAt,
          expires: new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000).toISOString(),
          latestVersion: validVersion,
          releaseTag: `v${validVersion}`,
          manifestFile,
          manifestSha256: createHash('sha256').update(manifestBytes).digest('hex'),
          manifestUrl: `${downloadBase}/${manifestFile}`,
          manifestSignatureUrl: `${downloadBase}/${manifestFile}.sig.json`
        }
        const descriptorBytes = Buffer.from(`${JSON.stringify(descriptorObj, null, 2)}\n`, 'utf8')
        const descriptorSigBytes = signDetachedEd25519File(
          descriptorBytes,
          descriptorFile,
          signing.privateKeyPem,
          signing.keyId
        )
        fs.writeFileSync(path.join(outputDir, descriptorFile), descriptorBytes)
        fs.writeFileSync(path.join(outputDir, `${descriptorFile}.sig.json`), descriptorSigBytes)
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
        installedAt: publishedAt,
        now,
        outDir: outputDir
      })

      if (signing.includeBootstrapDir !== false) {
        bootstrapDir = materializeUpdaterBootstrapBundle({
          bootstrapDir: signing.bootstrapDir ?? path.join(outputDir, 'updater-bootstrap'),
          version: validVersion,
          rootPolicyBytes: signing.rootPolicyBytes,
          rootPolicySignatureBytes: signing.rootPolicySignatureBytes,
          manifestBytes,
          manifestSignatureBytes,
          anchorBytes: anchorResult.anchorBytes,
          anchorSignatureBytes: anchorResult.anchorSigBytes,
          checksumsSignatureBytes: checksumsSigBytes
        })

        // Layer 3: single self-contained user distribution ZIP containing the
        // extracted app tree + sibling updater-bootstrap/ with zero circularity.
        await createDistributionArchive({
          unpackedDir: sourceUnpackedDir,
          bootstrapDir,
          destinationZip: distributionZipPath
        })
        distributionDigest = writeArchiveExternalChecksums({
          zipPath: distributionZipPath,
          zipName: distributionZipName,
          outDir: outputDir,
          suffix: `-distribution-${validVersion}${candidateSuffix}`
        })
      }
    }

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
            size: digest.size,
            ...(distributionDigest
              ? {
                  distributionZipName,
                  distributionSha256: distributionDigest.sha256,
                  distributionSha512: distributionDigest.sha512,
                  distributionSize: distributionDigest.size,
                  hasUpdaterBootstrap: true
                }
              : { hasUpdaterBootstrap: false })
          },
          null,
          2
        )}\n`,
        'utf8'
      )
    }
  } catch (error) {
    cleanupCurrentOutputs()
    throw error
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
    bootstrapDir,
    ...(distributionDigest ? { distributionZipName, distributionZipPath, distributionDigest } : {})
  }
}

function loadSigningConfig(configPath) {
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'))
  const baseDir = path.dirname(configPath)
  const resolveFile = (p) => path.resolve(baseDir, p)
  return {
    rootPolicyBytes: fs.readFileSync(resolveFile(raw.rootPolicyPath)),
    rootPolicySignatureBytes: fs.readFileSync(resolveFile(raw.rootPolicySigPath)),
    rootKeys: JSON.parse(fs.readFileSync(resolveFile(raw.rootKeysPath), 'utf8')),
    rootThreshold: raw.rootThreshold ?? 2,
    keyId: raw.keyId,
    privateKeyPem: fs.readFileSync(resolveFile(raw.privateKeyPath), 'utf8'),
    ...(raw.channel ? { channel: raw.channel } : {}),
    ...(raw.descriptorSequence !== undefined ? { descriptorSequence: Number(raw.descriptorSequence) } : {}),
    ...(raw.descriptorTtlDays !== undefined ? { descriptorTtlDays: Number(raw.descriptorTtlDays) } : {}),
    ...(raw.downloadBaseUrl ? { downloadBaseUrl: raw.downloadBaseUrl } : {}),
    ...(raw.authenticodeSigned !== undefined ? { authenticodeSigned: Boolean(raw.authenticodeSigned) } : {}),
    ...(raw.requiresDataBackup !== undefined ? { requiresDataBackup: Boolean(raw.requiresDataBackup) } : {}),
    ...(raw.installedAt ? { installedAt: raw.installedAt } : {})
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

  console.log(
    `[portable-zip] Building CHATSY STUDIO ${version}${candidateSuffix} Windows x64 portable distribution` +
      (candidateArgs.candidateLabel ? ' (INTERNAL CANDIDATE — NOT FOR DISTRIBUTION)' : '')
  )
  fs.rmSync(buildDir, { recursive: true, force: true })
  fs.mkdirSync(buildDir, { recursive: true })
  fs.mkdirSync(outputDir, { recursive: true })

  if (candidateArgs.sourceUnpackedDir) {
    // Isolated lab mode: copy pre-built win-unpacked tree into the candidate buildDir.
    fs.cpSync(candidateArgs.sourceUnpackedDir, unpackedDir, { recursive: true })
  } else {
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
  }

  if (!fs.existsSync(unpackedDir)) {
    throw new Error(`Expected unpacked directory does not exist: ${unpackedDir}`)
  }

  stagePortableFiles(unpackedDir)

  const signingConfigFile =
    candidateArgs.signingConfigPath ??
    (process.env.CHATSY_PORTABLE_SIGNING_CONFIG ? path.resolve(process.env.CHATSY_PORTABLE_SIGNING_CONFIG) : null)
  const signing = signingConfigFile ? loadSigningConfig(signingConfigFile) : undefined

  const result = await packagePortableDistribution({
    releaseVersion: version,
    sourceUnpackedDir: unpackedDir,
    outputDir,
    channel: signing?.channel ?? channelForReleaseVersion(version),
    candidateLabel: candidateArgs.candidateLabel,
    beforeChecksums: (dir) => {
      // Release hygiene (M-03 / 020-B): block private paths, usernames, secrets,
      // work files and stale docs before checksums or any ZIP are written.
      run(process.execPath, [path.join(projectRoot, 'scripts/chatsy/check-release-hygiene.mjs'), '--unpacked', dir])
    },
    beforeZip: (dir) => {
      // Validate complete staging tree (including internal checksums) before ZIP.
      run(process.execPath, [path.join(projectRoot, 'scripts/chatsy/check-chatsy-artifacts.mjs'), '--unpacked', dir])
    },
    signing
  })

  console.log(`[portable-zip] Staged files checksummed: ${result.checksummedFiles}`)
  console.log(`[portable-zip] Layer 1 portable ZIP: ${result.zipName} (${result.digest.size} bytes)`)
  console.log(`[portable-zip] SHA-256 ${result.digest.sha256}`)
  console.log(`[portable-zip] SHA-512 ${result.digest.sha512}`)
  if (result.bootstrapDir && result.distributionZipName && result.distributionDigest) {
    console.log(`[portable-zip] Non-circular updater-bootstrap: ${path.relative(projectRoot, result.bootstrapDir)}`)
    console.log(
      `[portable-zip] Layer 3 distribution ZIP: ${result.distributionZipName} (${result.distributionDigest.size} bytes)`
    )
    console.log(`[portable-zip] Distribution SHA-256 ${result.distributionDigest.sha256}`)
  } else {
    console.log('[portable-zip] Notice: no --signing-config provided; updater-bootstrap/ and distribution ZIP skipped.')
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main().catch((error) => {
    console.error(`[portable-zip] FAILED: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  })
}
