import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import { scanTextForReleaseHygiene } from './release-hygiene-rules.mjs'

const require = createRequire(import.meta.url)
const { extractFile, listPackage } = require('@electron/asar')

const projectRoot = path.resolve(import.meta.dirname, '..', '..')
const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'))
const expectedVersion = packageJson.version

function parseArgs(argv) {
  let unpacked = path.join(projectRoot, '.portable-build', 'win-unpacked')
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--unpacked') {
      const value = argv[index + 1]
      if (!value) throw new Error('--unpacked requires a directory path')
      unpacked = path.resolve(projectRoot, value)
      index += 1
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/chatsy/check-chatsy-artifacts.mjs [--unpacked <win-unpacked dir>]')
      process.exit(0)
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }
  return { unpackedDir: unpacked }
}

const { unpackedDir } = parseArgs(process.argv.slice(2))
const asarPath = path.join(unpackedDir, 'resources', 'app.asar')
const unpackedResources = path.join(unpackedDir, 'resources', 'app.asar.unpacked')

// Reconstruct hygiene markers from fragments so legacy literals never live
// continuously in the repository while still being detected in packaged files.
const LEGACY_CHERRYAI_SUFFIX = ['GvI6I5ZrEHcGOWjO5AKh', 'JKGmnwwGfM62XKpWqkjhvzRU2NZIinM77aTGIqhqys0g'].join('')

const FORBIDDEN_TOKENS = [
  '@cherryinternal/accounts-portal',
  'community_desktop',
  '/accounts-portal/v1/enter',
  'config.cherry-ai.com',
  'MAIN_VITE_CHERRYAI_CLIENT_SECRET',
  'MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET',
  LEGACY_CHERRYAI_SUFFIX,
  'cloud.cherryai.com',
  'api.ipinfo.io',
  'api.internetdata.io',
  'api.ip2location.io',
  'https://releases.cherry-ai.com',
  'raw.githubusercontent.com/CherryHQ',
  'raw.gitcode.com/CherryHQ'
]

const TEXT_EXTENSIONS = new Set([
  '.js',
  '.mjs',
  '.cjs',
  '.json',
  '.html',
  '.htm',
  '.css',
  '.txt',
  '.yml',
  '.yaml',
  '.md'
])

const REQUIRED_PORTABLE_FILES = [
  'CHATSY STUDIO.exe',
  'chatsy-portable.json',
  'LEEME.txt',
  'README-PORTABLE.txt',
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'LICENSE.electron.txt',
  'LICENSES.chromium.html',
  'SHA256SUMS.txt',
  'docs/PORTABLE_ARCHITECTURE.md',
  'docs/PORTABLE_UPDATE_GUIDE.md',
  'docs/CREDENTIAL_VAULT.md',
  'docs/SECURITY.md',
  'docs/NORTON_DETECTIONS.md',
  'docs/IDENTITY.md'
]

const violations = []
const scanned = []

function addViolation(message) {
  violations.push(message)
}

function findTokens(buffer, sourceLabel) {
  for (const token of FORBIDDEN_TOKENS) {
    if (buffer.indexOf(token) !== -1) addViolation(`${sourceLabel} contains forbidden token "${token}"`)
  }
  // High-confidence private-data markers only: avoid false positives from
  // synthetic code examples such as `C:\Foo` or PEM parser literals.
  const hygiene = scanTextForReleaseHygiene(buffer.toString('utf8')).filter((finding) =>
    ['windows-user-profile-path', 'known-api-token', 'authorization-header'].includes(finding.rule)
  )
  for (const finding of hygiene.slice(0, 5)) {
    addViolation(`${sourceLabel} contains release hygiene violation [${finding.rule}] at line ${finding.line}`)
  }
}

async function scanFileStream(filePath, sourceLabel) {
  const maxTokenLength = Math.max(...FORBIDDEN_TOKENS.map((token) => token.length))
  let carry = Buffer.alloc(0)
  let found = false
  const stream = fs.createReadStream(filePath, { highWaterMark: 4 * 1024 * 1024 })
  for await (const chunk of stream) {
    const window = carry.length ? Buffer.concat([carry, chunk]) : chunk
    for (const token of FORBIDDEN_TOKENS) {
      if (window.indexOf(token) !== -1) {
        addViolation(`${sourceLabel} contains forbidden token "${token}"`)
        found = true
      }
    }
    carry = window.subarray(Math.max(0, window.length - (maxTokenLength - 1)))
  }
  scanned.push(sourceLabel)
  return !found
}

function walk(dir) {
  if (!fs.existsSync(dir)) return []
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...walk(fullPath))
    else if (entry.isFile()) files.push(fullPath)
  }
  return files
}

function checkAsar() {
  if (!fs.existsSync(asarPath)) return false
  const entries = listPackage(asarPath)
  scanned.push(`${path.relative(projectRoot, asarPath)} (${entries.length} entries)`)

  let licenseEntries = 0
  for (const entry of entries) {
    const normalized = entry.replaceAll('\\', '/')
    if (normalized.includes('@cherryinternal') || normalized.includes('accounts-portal')) {
      addViolation(`app.asar contains forbidden package entry "${entry}"`)
    }
    if (normalized.includes('resources/cherry-studio')) {
      addViolation(`app.asar contains excluded legacy resource "${entry}"`)
    }
    if (/(^|\/)release-history\.json$/.test(normalized)) {
      addViolation(`app.asar contains excluded release history entry "${entry}"`)
    }
    if (/(^|\/)(LICENSE|LICENCE|COPYING|NOTICE)(\.|$)/i.test(normalized)) licenseEntries += 1
  }
  if (licenseEntries === 0) addViolation('app.asar contains no third-party license or notice files')
  scanned.push(`app.asar license/notice entries inspected: ${licenseEntries}`)

  const innerPackageJson = JSON.parse(extractFile(asarPath, 'package.json').toString('utf8'))
  if (innerPackageJson.name !== 'chatsy-studio') {
    addViolation(`app.asar package name is "${innerPackageJson.name}"`)
  }
  if (innerPackageJson.version !== expectedVersion) {
    addViolation(`app.asar package version is "${innerPackageJson.version}" (expected ${expectedVersion})`)
  }
  if (innerPackageJson.license !== 'AGPL-3.0-or-later') {
    addViolation(`app.asar package license is "${innerPackageJson.license}"`)
  }
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    for (const dependency of Object.keys(innerPackageJson[field] ?? {})) {
      if (dependency.includes('@cherryinternal') || dependency.includes('accounts-portal')) {
        addViolation(`app.asar package.json declares forbidden dependency "${dependency}" in ${field}`)
      }
    }
  }

  let textFilesScanned = 0
  for (const entry of entries) {
    const normalized = entry.replaceAll('\\', '/').replace(/^\/+/, '')
    if (!normalized.startsWith('out/') && !normalized.startsWith('resources/')) continue
    if (!TEXT_EXTENSIONS.has(path.extname(normalized).toLowerCase())) continue
    let buffer
    try {
      buffer = extractFile(asarPath, normalized.split('/').join(path.sep))
    } catch {
      continue
    }
    findTokens(buffer, `app.asar:/${normalized}`)
    textFilesScanned += 1
  }
  if (textFilesScanned === 0) addViolation('app.asar contained no inspectable out/ or resources/ text files')
  scanned.push(`app.asar text files inspected: ${textFilesScanned}`)
  return true
}

function checkUnpackedResources() {
  if (!fs.existsSync(unpackedResources)) return
  for (const file of walk(unpackedResources)) {
    const relative = path.relative(unpackedDir, file).replaceAll('\\', '/')
    if (relative.includes('@cherryinternal') || relative.includes('accounts-portal')) {
      addViolation(`app.asar.unpacked contains forbidden path "${relative}"`)
    }
    if (TEXT_EXTENSIONS.has(path.extname(file).toLowerCase())) {
      const stat = fs.statSync(file)
      if (stat.size <= 8 * 1024 * 1024) findTokens(fs.readFileSync(file), `app.asar.unpacked:${relative}`)
    }
  }
  scanned.push('resources/app.asar.unpacked')
}

function checkUpdaterAndLegacyResources() {
  if (fs.existsSync(path.join(unpackedDir, 'resources', 'app-update.yml'))) {
    addViolation('packaged resources/app-update.yml must not be shipped')
  }
  if (fs.existsSync(path.join(unpackedDir, 'resources', 'app-update.yml.blockmap'))) {
    addViolation('packaged resources/app-update.yml.blockmap must not be shipped')
  }
  if (fs.existsSync(path.join(unpackedDir, 'resources', 'cherry-studio'))) {
    addViolation('packaged resources/cherry-studio must not be shipped')
  }
  if (fs.existsSync(path.join(unpackedDir, 'resources', 'release-history.json'))) {
    addViolation('packaged resources/release-history.json must not be shipped')
  }
}

function sha256File(filePath) {
  const hash = createHash('sha256')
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

function checkPortablePayload() {
  for (const relative of REQUIRED_PORTABLE_FILES) {
    const filePath = path.join(unpackedDir, relative)
    if (!fs.existsSync(filePath) || fs.statSync(filePath).size === 0) {
      addViolation(`required portable file is missing or empty: ${relative}`)
    }
  }

  const markerPath = path.join(unpackedDir, 'chatsy-portable.json')
  if (fs.existsSync(markerPath)) {
    try {
      const marker = JSON.parse(fs.readFileSync(markerPath, 'utf8'))
      if (marker.format !== 1 || marker.product !== 'CHATSY STUDIO' || marker.distribution !== 'portable-zip') {
        addViolation('chatsy-portable.json has unexpected contents')
      }
    } catch {
      addViolation('chatsy-portable.json is not valid JSON')
    }
  }

  if (fs.existsSync(path.join(unpackedDir, 'chatsy-data'))) {
    addViolation('portable ZIP payload must not include a pre-populated chatsy-data directory')
  }
  if (fs.existsSync(path.join(unpackedDir, 'resources', 'app-update.yml'))) {
    addViolation('portable ZIP payload contains app-update.yml')
  }

  const checksumPath = path.join(unpackedDir, 'SHA256SUMS.txt')
  if (!fs.existsSync(checksumPath)) return
  const lines = fs
    .readFileSync(checksumPath, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
  const listed = new Map()
  for (const line of lines) {
    const match = /^([0-9a-f]{64})  (.+)$/.exec(line)
    if (!match) {
      addViolation(`SHA256SUMS.txt contains malformed line: ${line.slice(0, 80)}`)
      continue
    }
    listed.set(match[2], match[1])
  }
  const actualFiles = new Set(
    walk(unpackedDir)
      .map((file) => path.relative(unpackedDir, file).replaceAll('\\', '/'))
      .filter((relative) => relative !== 'SHA256SUMS.txt')
  )
  for (const relative of actualFiles) {
    if (!listed.has(relative)) addViolation(`SHA256SUMS.txt does not list ${relative}`)
  }
  for (const [relative, expectedHash] of listed) {
    if (!actualFiles.has(relative)) {
      addViolation(`SHA256SUMS.txt lists missing file ${relative}`)
      continue
    }
    const actualHash = sha256File(path.join(unpackedDir, ...relative.split('/')))
    if (actualHash !== expectedHash) addViolation(`SHA256SUMS.txt hash mismatch for ${relative}`)
  }
  scanned.push(`portable payload checksummed: ${listed.size} files`)
}

async function scanBinaries() {
  const candidates = [path.join(unpackedDir, 'CHATSY STUDIO.exe')]
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue
    await scanFileStream(file, path.relative(projectRoot, file))
  }
}

async function main() {
  if (!fs.existsSync(unpackedDir)) {
    console.error(
      `Portable unpacked directory not found: ${path.relative(projectRoot, unpackedDir)}. ` +
        'Build it with scripts/chatsy/build-portable-zip.mjs.'
    )
    process.exit(1)
  }

  const asarScanned = checkAsar()
  if (!asarScanned) addViolation('resources/app.asar was not found in the portable unpacked directory')
  checkUnpackedResources()
  checkUpdaterAndLegacyResources()
  checkPortablePayload()
  await scanBinaries()

  for (const entry of scanned) console.log(`Inspected ${entry}`)
  if (violations.length > 0) {
    console.error('CHATSY artifact isolation check FAILED:')
    for (const violation of violations) console.error(` - ${violation}`)
    process.exit(1)
  }
  console.log(
    `CHATSY artifact isolation check OK for ${expectedVersion} (${path.relative(projectRoot, unpackedDir)}): ` +
      `${FORBIDDEN_TOKENS.length} forbidden markers absent.`
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
