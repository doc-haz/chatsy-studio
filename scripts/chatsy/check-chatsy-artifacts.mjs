import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const { extractFile, listPackage } = require('@electron/asar')

const projectRoot = path.resolve(import.meta.dirname, '..', '..')
const distDir = path.join(projectRoot, 'dist')
const unpackedDir = path.join(distDir, 'win-unpacked')
const asarPath = path.join(unpackedDir, 'resources', 'app.asar')
const unpackedResources = path.join(unpackedDir, 'resources', 'app.asar.unpacked')

const FORBIDDEN_TOKENS = [
  '@cherryinternal/accounts-portal',
  'community_desktop',
  '/accounts-portal/v1/enter',
  'config.cherry-ai.com',
  'MAIN_VITE_CHERRYAI_CLIENT_SECRET',
  'MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET',
  'GvI6I5ZrEHcGOWjO5AKhJKGmnwwGfM62XKpWqkjhvzRU2NZIinM77aTGIqhqys0g',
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

const violations = []
const scanned = []

function addViolation(message) {
  violations.push(message)
}

function findTokens(buffer, sourceLabel) {
  for (const token of FORBIDDEN_TOKENS) {
    const index = buffer.indexOf(token)
    if (index !== -1) addViolation(`${sourceLabel} contains forbidden token "${token}"`)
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

  for (const entry of entries) {
    const normalized = entry.replaceAll('\\', '/')
    if (normalized.includes('@cherryinternal') || normalized.includes('accounts-portal')) {
      addViolation(`app.asar contains forbidden package entry "${entry}"`)
    }
    if (normalized.includes('resources/cherry-studio')) {
      addViolation(`app.asar contains excluded legacy resource "${entry}"`)
    }
  }

  const packageJson = JSON.parse(extractFile(asarPath, 'package.json').toString('utf8'))
  if (packageJson.name !== 'chatsy-studio') addViolation(`app.asar package name is "${packageJson.name}"`)
  if (packageJson.version !== '0.1.2') addViolation(`app.asar package version is "${packageJson.version}"`)
  if (packageJson.license !== 'AGPL-3.0-or-later') {
    addViolation(`app.asar package license is "${packageJson.license}"`)
  }
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    for (const dependency of Object.keys(packageJson[field] ?? {})) {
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
    addViolation('win-unpacked/resources/app-update.yml must not be shipped')
  }
  if (fs.existsSync(path.join(unpackedDir, 'resources', 'cherry-studio'))) {
    addViolation('win-unpacked/resources/cherry-studio must not be shipped')
  }
}

async function scanBinaries() {
  const candidates = [
    path.join(unpackedDir, 'CHATSY STUDIO.exe'),
    path.join(distDir, 'CHATSY-STUDIO-0.1.2-win-x64-setup.exe'),
    path.join(distDir, 'CHATSY-STUDIO-0.1.2-win-x64-portable.exe')
  ]
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue
    await scanFileStream(file, path.relative(projectRoot, file))
  }
}

async function main() {
  if (!fs.existsSync(distDir)) {
    console.error('dist/ not found. Build and package CHATSY STUDIO before running this check.')
    process.exit(1)
  }

  const asarScanned = checkAsar()
  if (!asarScanned) addViolation('dist/win-unpacked/resources/app.asar was not found')
  checkUnpackedResources()
  checkUpdaterAndLegacyResources()
  await scanBinaries()

  for (const entry of scanned) console.log(`Inspected ${entry}`)
  if (violations.length > 0) {
    console.error('CHATSY artifact isolation check FAILED:')
    for (const violation of violations) console.error(` - ${violation}`)
    process.exit(1)
  }
  console.log(`CHATSY artifact isolation check OK: ${FORBIDDEN_TOKENS.length} forbidden markers absent.`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
