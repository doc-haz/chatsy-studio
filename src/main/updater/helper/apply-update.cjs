'use strict'

// CHATSY STUDIO Native Updater transactional helper (CommonJS, Node built-ins only).
// This file is copied outside the replaced application tree before an update and is
// also imported directly by automated tests. It never receives private keys or tokens.
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')

// Bypass Electron's asar fs interception if this helper runs under Electron/Node.
process.noAsar = true

const SCHEMA_VERSION = 1
const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i
// oxlint-disable-next-line eslint/no-control-regex -- rejecting Windows control characters in paths is intentional
const WINDOWS_FORBIDDEN_CHARS = /[<>:"|?*\u0000-\u001f]/
const BACKUP_ROOTS = ['profile', 'home', 'config', 'credentials', 'logs']
const TERMINAL_OR_PRE_SWAP_PHASES = new Set([
  'downloading',
  'staged',
  'awaiting-restart',
  'backup-pending',
  'backup-complete'
])
const HEALTH_POLL_MS = 200

class HelperError extends Error {
  constructor(code, message, options) {
    super(message, options)
    this.name = 'HelperError'
    this.code = code
  }
}

function failpointError(name) {
  const error = new HelperError('FAILPOINT', `Simulated interruption at ${name}`)
  error.simulatedInterruption = true
  error.failpoint = name
  return error
}

function maybeHit(options, name) {
  if (!options) return
  const hit =
    options.failpoint === name ||
    (options.failpoints && typeof options.failpoints.has === 'function' && options.failpoints.has(name)) ||
    (Array.isArray(options.failpoints) && options.failpoints.includes(name))
  if (hit) throw failpointError(name)
}

function nowIso() {
  return new Date().toISOString()
}

function updaterPaths(root) {
  const resolvedRoot = path.resolve(root)
  const dataRoot = path.join(resolvedRoot, 'chatsy-data')
  const updatesDir = path.join(dataRoot, 'updates')
  const backupsDir = path.join(dataRoot, 'backups')
  return {
    root: resolvedRoot,
    dataRoot,
    updatesDir,
    stagingDir: path.join(updatesDir, 'staging'),
    rollbackDir: path.join(updatesDir, 'rollback'),
    backupsDir,
    preUpdateBackupsDir: path.join(backupsDir, 'pre-update'),
    healthDir: path.join(updatesDir, 'health'),
    helperDir: path.join(updatesDir, 'helper'),
    recoveryDir: path.join(dataRoot, 'recovery'),
    transactionFile: path.join(updatesDir, 'transaction.json'),
    lockFile: path.join(updatesDir, 'updater.lock'),
    helperLog: path.join(updatesDir, 'helper.log')
  }
}

function validateRelativePath(raw) {
  if (typeof raw !== 'string' || raw.length === 0) throw new HelperError('UNSAFE_PATH', 'Empty relative path')
  if (raw.includes('\u0000')) throw new HelperError('UNSAFE_PATH', 'NUL in relative path')
  const normalized = raw.replaceAll('\\', '/')
  if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) {
    throw new HelperError('UNSAFE_PATH', 'Absolute path is not allowed')
  }
  const trimmed = normalized.endsWith('/') ? normalized.slice(0, -1) : normalized
  if (!trimmed) return ''
  const segments = trimmed.split('/')
  for (const segment of segments) {
    if (!segment || segment === '.' || segment === '..') throw new HelperError('UNSAFE_PATH', 'Invalid path segment')
    if (WINDOWS_FORBIDDEN_CHARS.test(segment)) throw new HelperError('UNSAFE_PATH', 'Forbidden path character')
    if (segment.endsWith('.') || segment.endsWith(' ')) throw new HelperError('UNSAFE_PATH', 'Trailing dot/space')
    if (WINDOWS_RESERVED_NAME.test(segment)) throw new HelperError('UNSAFE_PATH', 'Reserved device name')
  }
  return segments.join('/')
}

function resolveUnderRoot(root, relative) {
  const validated = validateRelativePath(relative)
  const resolvedRoot = path.resolve(root)
  const resolved = path.resolve(resolvedRoot, ...(validated ? validated.split('/') : []))
  const rel = path.relative(resolvedRoot, resolved)
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new HelperError('UNSAFE_PATH', 'Path escapes root')
  return resolved
}

function lstatOrNull(target) {
  try {
    return fs.lstatSync(target)
  } catch (error) {
    if (error && error.code === 'ENOENT') return null
    throw error
  }
}

function assertSafeDirectory(directory) {
  const resolved = path.resolve(directory)
  const parsed = path.parse(resolved)
  let current = parsed.root
  for (const segment of resolved.slice(parsed.root.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, segment)
    const stats = lstatOrNull(current)
    if (stats) {
      if (stats.isSymbolicLink()) throw new HelperError('UNSAFE_PATH', 'Symlink directory is not allowed')
      if (!stats.isDirectory()) throw new HelperError('UNSAFE_PATH', 'Expected directory')
    } else {
      fs.mkdirSync(current)
    }
  }
}

function fsyncDirBestEffort(directory) {
  let fd = null
  try {
    fd = fs.openSync(directory, 'r')
    fs.fsyncSync(fd)
  } catch {
    // Directory fsync is not available on Windows.
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd)
      } catch {
        // ignore
      }
    }
  }
}

function atomicWriteJson(filePath, value) {
  assertSafeDirectory(path.dirname(filePath))
  const existing = lstatOrNull(filePath)
  if (existing && (existing.isSymbolicLink() || !existing.isFile())) {
    throw new HelperError('UNSAFE_PATH', 'Refusing to replace a symlink or non-regular file')
  }
  const tempPath = `${filePath}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`
  const fd = fs.openSync(tempPath, 'wx', 0o600)
  try {
    fs.writeFileSync(fd, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
    fs.fsyncSync(fd)
  } finally {
    fs.closeSync(fd)
  }
  fs.renameSync(tempPath, filePath)
  fsyncDirBestEffort(path.dirname(filePath))
}

function readJsonOrNull(filePath) {
  const stats = lstatOrNull(filePath)
  if (!stats) return null
  if (stats.isSymbolicLink()) throw new HelperError('UNSAFE_PATH', 'Symlink JSON path is not allowed')
  if (!stats.isFile()) return null
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch (error) {
    throw new HelperError('TRANSACTION_INVALID', 'Invalid JSON file', { cause: error })
  }
}

function appendHelperLog(paths, event, fields) {
  try {
    assertSafeDirectory(paths.updatesDir)
    const line = `${JSON.stringify({ timestamp: nowIso(), event, ...fields })}\n`
    fs.appendFileSync(paths.helperLog, line, { encoding: 'utf8', mode: 0o600 })
  } catch {
    // Logging must never break a transaction.
  }
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256')
  const fd = fs.openSync(filePath, 'r')
  try {
    const buffer = Buffer.allocUnsafe(1024 * 1024)
    let read
    while ((read = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) hash.update(buffer.subarray(0, read))
  } finally {
    fs.closeSync(fd)
  }
  return hash.digest('hex')
}

function copyFileDurable(source, destination) {
  assertSafeDirectory(path.dirname(destination))
  fs.copyFileSync(source, destination)
  const fd = fs.openSync(destination, 'r+')
  try {
    fs.fsyncSync(fd)
  } finally {
    fs.closeSync(fd)
  }
}

function retryRenameSync(source, destination) {
  let lastError
  const delays = [0, 100, 250, 500, 1000]
  for (const delay of delays) {
    if (delay > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, delay)
    try {
      fs.renameSync(source, destination)
      return
    } catch (error) {
      lastError = error
      const code = error && error.code
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(code)) throw error
    }
  }
  throw lastError
}

function removeEntryWithRetry(target, isDirectory) {
  let lastError
  for (const delay of [0, 100, 250, 500, 1000, 2000, 3000, 4000]) {
    if (delay > 0) sleepSync(delay)
    try {
      if (isDirectory) fs.rmdirSync(target)
      else fs.rmSync(target, { force: true })
      return
    } catch (error) {
      if (error && error.code === 'ENOENT') return
      if (!error || !['EPERM', 'EBUSY', 'EACCES', 'ENOTEMPTY'].includes(error.code)) throw error
      lastError = error
    }
  }
  throw lastError
}

function removeTreeNoFollow(root) {
  const stats = lstatOrNull(root)
  if (!stats) return
  if (stats.isSymbolicLink()) throw new HelperError('UNSAFE_PATH', 'Refusing to remove symlink tree')
  if (stats.isFile()) {
    removeEntryWithRetry(root, false)
    return
  }
  if (!stats.isDirectory()) throw new HelperError('UNSAFE_PATH', 'Refusing to remove special file')
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name)
    const entryStats = lstatOrNull(full)
    if (!entryStats) continue
    if (entryStats.isSymbolicLink()) throw new HelperError('UNSAFE_PATH', 'Refusing to remove symlink inside tree')
    if (entryStats.isDirectory()) removeTreeNoFollow(full)
    else if (entryStats.isFile()) removeEntryWithRetry(full, false)
    else throw new HelperError('UNSAFE_PATH', 'Refusing to remove special file inside tree')
  }
  removeEntryWithRetry(root, true)
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function acquireLockSync(lockFile, options) {
  const waitMs = (options && options.waitMs) || 0
  const deadline = Date.now() + waitMs
  assertSafeDirectory(path.dirname(lockFile))
  while (true) {
    try {
      const fd = fs.openSync(lockFile, 'wx', 0o600)
      const token = crypto.randomUUID()
      const payload = `${JSON.stringify({ pid: process.pid, token, startedAt: nowIso() })}\n`
      try {
        fs.writeFileSync(fd, payload, 'utf8')
        fs.fsyncSync(fd)
      } finally {
        fs.closeSync(fd)
      }
      return {
        token,
        release() {
          try {
            const current = readJsonOrNull(lockFile)
            if (current && current.token === token) fs.rmSync(lockFile, { force: true })
          } catch {
            // ignore release failures
          }
        }
      }
    } catch (error) {
      if (!error || error.code !== 'EEXIST') throw error
      const existing = (() => {
        try {
          return readJsonOrNull(lockFile)
        } catch {
          return null
        }
      })()
      const pid = existing && Number(existing.pid)
      let alive = false
      if (Number.isInteger(pid) && pid > 0) {
        try {
          process.kill(pid, 0)
          alive = true
        } catch (killError) {
          alive = Boolean(killError && killError.code === 'EPERM')
        }
      }
      if (!alive) {
        try {
          fs.rmSync(lockFile, { force: true })
        } catch {
          // ignore stale cleanup failure
        }
        continue
      }
      if (Date.now() >= deadline) throw new HelperError('UPDATER_BUSY', 'Another updater process holds the lock')
      sleepSync(100)
    }
  }
}

async function waitForProcessExit(pid, timeoutMs) {
  if (!Number.isInteger(pid) || pid <= 0) return true
  const deadline = Date.now() + (timeoutMs || 30_000)
  while (Date.now() < deadline) {
    try {
      process.kill(pid, 0)
    } catch (error) {
      if (!error || error.code === 'ESRCH') return true
    }
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  return false
}

function readTransaction(paths) {
  const raw = readJsonOrNull(paths.transactionFile)
  if (!raw) return null
  if (!raw || raw.schemaVersion !== SCHEMA_VERSION || typeof raw.transactionId !== 'string') {
    throw new HelperError('TRANSACTION_INVALID', 'Transaction journal is malformed')
  }
  if (typeof raw.phase !== 'string') throw new HelperError('TRANSACTION_INVALID', 'Transaction phase is missing')
  return raw
}

function writeTransaction(paths, transaction, patch) {
  const next = { ...transaction, ...patch, updatedAt: nowIso() }
  atomicWriteJson(paths.transactionFile, next)
  return next
}

function readInventory(directory) {
  const checksumPath = path.join(directory, 'SHA256SUMS.txt')
  const stats = lstatOrNull(checksumPath)
  if (!stats || !stats.isFile() || stats.isSymbolicLink() || stats.size === 0) {
    throw new HelperError('APP_INVENTORY_MISSING', 'SHA256SUMS.txt is missing from the application tree')
  }
  const lines = fs
    .readFileSync(checksumPath, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
  const entries = new Map()
  for (const line of lines) {
    const match = /^([0-9a-f]{64}) {2}(.+)$/.exec(line)
    if (!match) throw new HelperError('APP_INVENTORY_INVALID', 'Malformed SHA256SUMS.txt line')
    const relative = validateRelativePath(match[2])
    if (entries.has(relative)) throw new HelperError('APP_INVENTORY_INVALID', 'Duplicate inventory entry')
    entries.set(relative, match[1])
  }
  entries.set('SHA256SUMS.txt', sha256File(checksumPath))
  return entries
}

function verifyInventoryMatchesTree(directory, inventory, phase) {
  for (const [relative, expectedHash] of inventory.entries()) {
    const target = resolveUnderRoot(directory, relative)
    const stats = lstatOrNull(target)
    if (!stats) throw new HelperError('APP_TREE_MODIFIED', `Inventory file is missing (${phase})`)
    if (stats.isSymbolicLink() || !stats.isFile()) {
      throw new HelperError('APP_TREE_MODIFIED', `Inventory path is not a regular file (${phase})`)
    }
    if (sha256File(target) !== expectedHash) {
      throw new HelperError('APP_TREE_MODIFIED', `Inventory hash mismatch (${phase})`)
    }
  }
}

function writeInventorySnapshot(filePath, inventory) {
  atomicWriteJson(filePath, {
    schemaVersion: SCHEMA_VERSION,
    entries: [...inventory.entries()].map(([relative, sha256]) => ({ relative, sha256 }))
  })
}

function readInventorySnapshot(filePath) {
  const raw = readJsonOrNull(filePath)
  if (!raw || raw.schemaVersion !== SCHEMA_VERSION || !Array.isArray(raw.entries)) {
    throw new HelperError('TRANSACTION_INVALID', 'Inventory snapshot is missing or invalid')
  }
  const inventory = new Map()
  for (const entry of raw.entries) {
    if (!entry || typeof entry.relative !== 'string' || typeof entry.sha256 !== 'string') {
      throw new HelperError('TRANSACTION_INVALID', 'Inventory snapshot entry is invalid')
    }
    inventory.set(validateRelativePath(entry.relative), entry.sha256)
  }
  return inventory
}

function ensureParentDirectoriesNoSymlink(root, relative) {
  const segments = validateRelativePath(relative).split('/')
  let current = path.resolve(root)
  for (const segment of segments.slice(0, -1)) {
    current = path.join(current, segment)
    const stats = lstatOrNull(current)
    if (stats) {
      if (stats.isSymbolicLink()) throw new HelperError('UNSAFE_PATH', 'Symlink parent directory is not allowed')
      if (!stats.isDirectory()) throw new HelperError('UNSAFE_PATH', 'A parent path component is a file')
    } else {
      fs.mkdirSync(current)
    }
  }
  return path.join(current, segments[segments.length - 1])
}

function backupDirectoryName(transaction) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  return `${transaction.fromVersion}-to-${transaction.toVersion}-${stamp}`
}

function createDataBackup(root, transaction, options) {
  const paths = updaterPaths(root)
  const destRel = path.posix.join('chatsy-data', 'backups', 'pre-update', backupDirectoryName(transaction))
  const destAbs = resolveUnderRoot(paths.root, destRel)
  if (lstatOrNull(destAbs)) throw new HelperError('BACKUP_FAILED', 'Backup destination already exists')
  assertSafeDirectory(destAbs)
  const entries = []
  const visitDirectory = (directoryAbs, relativePrefix) => {
    const stats = lstatOrNull(directoryAbs)
    if (!stats) return
    if (stats.isSymbolicLink()) throw new HelperError('BACKUP_FAILED', 'Symlink found inside data directory')
    if (!stats.isDirectory()) throw new HelperError('BACKUP_FAILED', 'Expected data directory')
    for (const entry of fs.readdirSync(directoryAbs, { withFileTypes: true })) {
      const full = path.join(directoryAbs, entry.name)
      const entryStats = fs.lstatSync(full)
      const relative = relativePrefix ? `${relativePrefix}/${entry.name}` : entry.name
      if (entryStats.isSymbolicLink()) {
        throw new HelperError('BACKUP_FAILED', 'Symlink found inside data tree')
      }
      if (entryStats.isDirectory()) {
        visitDirectory(full, relative)
      } else if (entryStats.isFile()) {
        validateRelativePath(relative)
        const target = resolveUnderRoot(destAbs, relative)
        copyFileDurable(full, target)
        const size = entryStats.size
        const sha256 = sha256File(full)
        entries.push({ relative, size, sha256 })
        maybeHit(options, 'backup-mid')
      } else {
        throw new HelperError('BACKUP_FAILED', 'Special file found inside data tree')
      }
    }
  }
  for (const name of BACKUP_ROOTS) {
    visitDirectory(path.join(paths.dataRoot, name), name)
  }
  const manifest = {
    schemaVersion: SCHEMA_VERSION,
    transactionId: transaction.transactionId,
    fromVersion: transaction.fromVersion,
    toVersion: transaction.toVersion,
    createdAt: nowIso(),
    complete: true,
    entries
  }
  maybeHit(options, 'backup-before-manifest')
  atomicWriteJson(path.join(destAbs, 'backup-manifest.json'), manifest)
  const verified = verifyDataBackup(root, destRel)
  maybeHit(options, 'backup-complete')
  return {
    backupPath: destRel,
    backupAbs: destAbs,
    files: verified.entries.length,
    bytes: verified.entries.reduce((sum, entry) => sum + entry.size, 0)
  }
}

function verifyDataBackup(root, backupRelativePath) {
  const paths = updaterPaths(root)
  const backupAbs = resolveUnderRoot(paths.root, validateRelativePath(backupRelativePath))
  const manifest = readJsonOrNull(path.join(backupAbs, 'backup-manifest.json'))
  if (!manifest || manifest.schemaVersion !== SCHEMA_VERSION || manifest.complete !== true) {
    throw new HelperError('BACKUP_INVALID', 'Backup manifest is missing or incomplete')
  }
  if (!Array.isArray(manifest.entries)) throw new HelperError('BACKUP_INVALID', 'Backup manifest has no entries')
  for (const entry of manifest.entries) {
    if (!entry || typeof entry.relative !== 'string' || typeof entry.sha256 !== 'string') {
      throw new HelperError('BACKUP_INVALID', 'Backup manifest entry is invalid')
    }
    const relative = validateRelativePath(entry.relative)
    if (!BACKUP_ROOTS.some((rootName) => relative === rootName || relative.startsWith(`${rootName}/`))) {
      throw new HelperError('BACKUP_INVALID', 'Backup entry escapes data roots')
    }
    const fileAbs = resolveUnderRoot(backupAbs, relative)
    const stats = lstatOrNull(fileAbs)
    if (!stats || !stats.isFile() || stats.isSymbolicLink()) {
      throw new HelperError('BACKUP_INVALID', 'Backup file is missing or not regular')
    }
    if (stats.size !== entry.size || sha256File(fileAbs) !== entry.sha256) {
      throw new HelperError('BACKUP_INVALID', 'Backup file failed integrity verification')
    }
  }
  return manifest
}

function restoreDataBackup(root, transaction, options) {
  const paths = updaterPaths(root)
  if (!transaction.backupPath) throw new HelperError('BACKUP_INVALID', 'Transaction has no backupPath')
  const backupAbs = resolveUnderRoot(paths.root, validateRelativePath(transaction.backupPath))
  const manifest = verifyDataBackup(root, transaction.backupPath)
  const recoveryName = `${transaction.transactionId}-${new Date().toISOString().replace(/[:.]/g, '-')}`
  const recoveryRel = path.posix.join('chatsy-data', 'recovery', recoveryName)
  const recoveryAbs = resolveUnderRoot(paths.root, recoveryRel)
  assertSafeDirectory(recoveryAbs)
  maybeHit(options, 'rollback-before-data-move')
  for (const name of BACKUP_ROOTS) {
    const currentAbs = path.join(paths.dataRoot, name)
    const stats = lstatOrNull(currentAbs)
    if (!stats) continue
    if (stats.isSymbolicLink()) throw new HelperError('RECOVERY_REQUIRED', 'Data directory is a symlink')
    const target = path.join(recoveryAbs, name)
    assertSafeDirectory(path.dirname(target))
    retryRenameSync(currentAbs, target)
    maybeHit(options, 'rollback-data-mid')
  }
  for (const entry of manifest.entries) {
    const source = resolveUnderRoot(backupAbs, entry.relative)
    const target = resolveUnderRoot(paths.dataRoot, entry.relative)
    assertSafeDirectory(path.dirname(target))
    const existing = lstatOrNull(target)
    if (existing) {
      if (existing.isSymbolicLink() || !existing.isFile()) {
        throw new HelperError('RECOVERY_REQUIRED', 'Restore target is not a regular file')
      }
      fs.rmSync(target, { force: true })
    }
    copyFileDurable(source, target)
    if (sha256File(target) !== entry.sha256) {
      throw new HelperError('RECOVERY_REQUIRED', 'Restored data file failed verification')
    }
  }
  for (const name of BACKUP_ROOTS) {
    assertSafeDirectory(path.join(paths.dataRoot, name))
  }
  fsyncDirBestEffort(paths.dataRoot)
  maybeHit(options, 'rollback-data-complete')
  return { recoveryPath: recoveryRel, files: manifest.entries.length }
}

function updatePhase(paths, transaction, phase, extra) {
  return writeTransaction(paths, transaction, { phase, ...extra })
}

function swapApplication(root, transaction, options) {
  const paths = updaterPaths(root)
  const stagingDir = path.join(paths.stagingDir, transaction.transactionId)
  const extractedDir = path.join(stagingDir, 'extracted')
  const rollbackDir = path.join(paths.rollbackDir, transaction.transactionId)
  const rollbackAppDir = path.join(rollbackDir, 'app')
  const extractedStats = lstatOrNull(extractedDir)
  if (!extractedStats || !extractedStats.isDirectory() || extractedStats.isSymbolicLink()) {
    throw new HelperError('STAGING_INVALID', 'Staged extracted package is missing')
  }
  const oldInventory = readInventory(paths.root)
  const newInventory = readInventory(extractedDir)
  verifyInventoryMatchesTree(paths.root, oldInventory, 'old-tree')
  verifyInventoryMatchesTree(extractedDir, newInventory, 'new-package')
  if (lstatOrNull(rollbackDir)) throw new HelperError('TRANSACTION_CONFLICT', 'Rollback directory already exists')
  assertSafeDirectory(rollbackAppDir)
  writeInventorySnapshot(path.join(rollbackDir, 'old-inventory.json'), oldInventory)
  writeInventorySnapshot(path.join(stagingDir, 'new-inventory.json'), newInventory)

  // Unknown user files must never be overwritten by the new package.
  for (const relative of newInventory.keys()) {
    if (oldInventory.has(relative)) continue
    const target = resolveUnderRoot(paths.root, relative)
    if (lstatOrNull(target)) {
      throw new HelperError('TRANSACTION_CONFLICT', 'New package collides with an unknown user file')
    }
  }

  let current = updatePhase(paths, transaction, 'swapping')
  maybeHit(options, 'swap-before-old-move')
  let movedOld = 0
  for (const relative of oldInventory.keys()) {
    const source = resolveUnderRoot(paths.root, relative)
    const destination = resolveUnderRoot(rollbackAppDir, relative)
    const sourceStats = lstatOrNull(source)
    const destinationStats = lstatOrNull(destination)
    if (!sourceStats) {
      if (destinationStats) continue
      throw new HelperError('APP_TREE_MODIFIED', 'An application file disappeared during swap')
    }
    if (sourceStats.isSymbolicLink() || !sourceStats.isFile()) {
      throw new HelperError('UNSAFE_PATH', 'Symlink or non-regular application file in swap')
    }
    if (destinationStats) throw new HelperError('TRANSACTION_CONFLICT', 'Rollback destination already exists')
    assertSafeDirectory(path.dirname(destination))
    retryRenameSync(source, destination)
    movedOld += 1
    maybeHit(options, 'swap-old-mid')
  }

  let movedNew = 0
  for (const [relative, newHash] of newInventory.entries()) {
    const source = resolveUnderRoot(extractedDir, relative)
    const destination = resolveUnderRoot(paths.root, relative)
    const sourceStats = lstatOrNull(source)
    const destinationStats = lstatOrNull(destination)
    if (!sourceStats) {
      if (destinationStats && destinationStats.isFile() && sha256File(destination) === newHash) continue
      throw new HelperError('STAGING_INVALID', 'A staged package file is missing')
    }
    if (!sourceStats.isFile() || sourceStats.isSymbolicLink()) {
      throw new HelperError('STAGING_INVALID', 'Staged entry is not a regular file')
    }
    if (destinationStats) {
      if (destinationStats.isFile() && !destinationStats.isSymbolicLink() && sha256File(destination) === newHash) {
        fs.rmSync(source, { force: true })
        continue
      }
      throw new HelperError('TRANSACTION_CONFLICT', 'Rollback destination path is occupied')
    }
    ensureParentDirectoriesNoSymlink(paths.root, relative)
    retryRenameSync(source, destination)
    if (!lstatOrNull(destination) || sha256File(destination) !== newHash) {
      throw new HelperError('TRANSACTION_INVALID', 'Installed file failed hash verification')
    }
    movedNew += 1
    maybeHit(options, 'swap-new-mid')
  }
  fsyncDirBestEffort(paths.root)
  fsyncDirBestEffort(paths.dataRoot)
  maybeHit(options, 'swap-complete')
  const next = writeTransaction(paths, current, {
    phase: 'awaiting-first-boot',
    migrationStarted: Boolean(
      transaction.backupPath || transaction.requiresDataBackup || transaction.pendingDataMigrations
    )
  })
  appendHelperLog(paths, 'swap-complete', {
    transactionId: transaction.transactionId,
    movedOld,
    movedNew
  })
  return { transaction: next, movedOld, movedNew }
}

function rollbackApplication(root, transaction, options) {
  const paths = updaterPaths(root)
  const rollbackDir = path.join(paths.rollbackDir, transaction.transactionId)
  const rollbackAppDir = path.join(rollbackDir, 'app')
  const stagingDir = path.join(paths.stagingDir, transaction.transactionId)
  const oldInventoryPath = path.join(rollbackDir, 'old-inventory.json')
  const newInventoryPath = path.join(stagingDir, 'new-inventory.json')
  let current = updatePhase(paths, transaction, 'rolling-back')
  maybeHit(options, 'rollback-before-app')
  const oldInventory = readInventorySnapshot(oldInventoryPath)
  const newInventory = lstatOrNull(newInventoryPath) ? readInventorySnapshot(newInventoryPath) : new Map()

  for (const [relative, oldHash] of oldInventory.entries()) {
    const rolledBack = resolveUnderRoot(rollbackAppDir, relative)
    const target = resolveUnderRoot(paths.root, relative)
    const rolledStats = lstatOrNull(rolledBack)
    const targetStats = lstatOrNull(target)
    if (rolledStats) {
      if (rolledStats.isSymbolicLink() || !rolledStats.isFile()) {
        throw new HelperError('RECOVERY_REQUIRED', 'Rollback copy is not a regular file')
      }
      if (sha256File(rolledBack) !== oldHash) {
        throw new HelperError('RECOVERY_REQUIRED', 'Rollback copy failed integrity verification')
      }
      if (targetStats) {
        if (targetStats.isSymbolicLink() || !targetStats.isFile()) {
          throw new HelperError('RECOVERY_REQUIRED', 'Conflicting entry at rollback target')
        }
        fs.rmSync(target, { force: true })
      }
      ensureParentDirectoriesNoSymlink(paths.root, relative)
      retryRenameSync(rolledBack, target)
      if (sha256File(target) !== oldHash) {
        throw new HelperError('RECOVERY_REQUIRED', 'Restored application file failed verification')
      }
      maybeHit(options, 'rollback-app-mid')
    } else if (targetStats) {
      if (targetStats.isFile() && !targetStats.isSymbolicLink() && sha256File(target) === oldHash) {
        continue
      }
      throw new HelperError('RECOVERY_REQUIRED', 'Previous application file is missing from rollback')
    } else {
      throw new HelperError('RECOVERY_REQUIRED', 'Previous application file is missing everywhere')
    }
  }
  for (const [relative, newHash] of newInventory.entries()) {
    if (oldInventory.has(relative)) continue
    const target = resolveUnderRoot(paths.root, relative)
    const stats = lstatOrNull(target)
    if (!stats) continue
    if (stats.isSymbolicLink() || !stats.isFile() || sha256File(target) !== newHash) {
      throw new HelperError('RECOVERY_REQUIRED', 'New file changed during rollback; refusing to delete it')
    }
    fs.rmSync(target, { force: true })
  }

  let dataRecovery = null
  if (transaction.backupPath && (transaction.migrationStarted || transaction.requiresDataBackup)) {
    dataRecovery = restoreDataBackup(root, current, options)
  }
  fsyncDirBestEffort(paths.root)
  fsyncDirBestEffort(paths.dataRoot)
  maybeHit(options, 'rollback-complete')
  current = writeTransaction(paths, current, {
    phase: 'rolled-back',
    error: transaction.error || { code: 'ROLLED_BACK', message: 'Update rolled back before commit' }
  })
  try {
    if (lstatOrNull(rollbackDir)) removeTreeNoFollow(rollbackDir)
  } catch {
    // Retaining rollback artifacts is safer than failing a completed rollback.
  }
  try {
    if (lstatOrNull(stagingDir)) removeTreeNoFollow(stagingDir)
  } catch {
    // ignore staging cleanup failures
  }
  appendHelperLog(paths, 'rolled-back', {
    transactionId: transaction.transactionId,
    dataRecovery: dataRecovery ? dataRecovery.recoveryPath : null
  })
  return { transaction: current, dataRecovery }
}

function cleanupAfterCommit(root, transaction) {
  const paths = updaterPaths(root)
  const rollbackDir = path.join(paths.rollbackDir, transaction.transactionId)
  const stagingDir = path.join(paths.stagingDir, transaction.transactionId)
  for (const directory of [rollbackDir, stagingDir]) {
    try {
      if (lstatOrNull(directory)) removeTreeNoFollow(directory)
    } catch {
      // Non-fatal; obsolete files remain quarantined under updates/.
    }
  }
  appendHelperLog(paths, 'committed', { transactionId: transaction.transactionId })
}

function readHealth(paths, transactionId) {
  const marker = path.join(paths.healthDir, `${transactionId}.json`)
  const raw = readJsonOrNull(marker)
  if (!raw || raw.schemaVersion !== SCHEMA_VERSION || raw.transactionId !== transactionId) return null
  if (raw.status !== 'ok' && raw.status !== 'failed') return null
  return raw
}

async function waitForHealthAndCommit(root, transaction, child, options) {
  const paths = updaterPaths(root)
  const timeoutMs = (options && options.healthTimeoutMs) || 120_000
  const deadline = Date.now() + timeoutMs
  let childExit = null
  let childError = null
  if (child) {
    child.once('exit', (code, signal) => {
      childExit = { code, signal }
    })
    child.once('error', (error) => {
      childError = error
    })
  }
  while (Date.now() < deadline) {
    const health = readHealth(paths, transaction.transactionId)
    if (health && health.status === 'ok' && health.version === transaction.toVersion) {
      const committed = writeTransaction(paths, transaction, { phase: 'committed', error: undefined })
      cleanupAfterCommit(root, committed)
      return { status: 'committed', transaction: committed }
    }
    if (health && health.status === 'failed') {
      throw new HelperError('HEALTH_FAILED', 'New version reported an unhealthy startup')
    }
    if (childError) throw new HelperError('HEALTH_FAILED', 'Failed to launch the new version', { cause: childError })
    if (childExit) {
      if (childExit.code === 0) {
        const lateHealth = readHealth(paths, transaction.transactionId)
        if (lateHealth && lateHealth.status === 'ok' && lateHealth.version === transaction.toVersion) continue
      }
      throw new HelperError(
        'HEALTH_FAILED',
        `New version exited before reporting health (code ${childExit.code ?? 'null'})`
      )
    }
    maybeHit(options, 'health-wait')
    await new Promise((resolve) => setTimeout(resolve, HEALTH_POLL_MS))
  }
  const timedOut = writeTransaction(paths, transaction, {
    phase: 'awaiting-first-boot',
    error: { code: 'HEALTH_TIMEOUT', message: 'New version did not report health before timeout' }
  })
  return { status: 'timeout', transaction: timedOut }
}

function spawnApplication(root, args, detached) {
  const executable = path.join(root, process.platform === 'win32' ? 'CHATSY STUDIO.exe' : 'chatsy-studio')
  if (!lstatOrNull(executable)) throw new HelperError('HELPER_FAILED', 'Application executable is missing after swap')
  return spawn(executable, args, {
    cwd: root,
    detached: Boolean(detached),
    stdio: 'ignore',
    windowsHide: false,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined }
  })
}

function launchApplication(root, args, detached, options) {
  if (options && typeof options.spawnApplication === 'function') {
    return options.spawnApplication(root, args, detached)
  }
  return spawnApplication(root, args, detached)
}

async function runApply(options) {
  const paths = updaterPaths(options.root)
  if (options.waitPid) {
    const exited = await waitForProcessExit(options.waitPid, options.waitPidTimeoutMs || 30_000)
    if (!exited) throw new HelperError('UPDATER_BUSY', 'Previous application process did not exit in time')
  }
  const lock = await acquireLockSyncAsync(paths.lockFile, options.lockWaitMs || 5000)
  let lockReleased = false
  const release = () => {
    if (!lockReleased) {
      lock.release()
      lockReleased = true
    }
  }
  try {
    let transaction = readTransaction(paths)
    if (!transaction) throw new HelperError('TRANSACTION_INVALID', 'No pending transaction found')
    if (options.transactionId && transaction.transactionId !== options.transactionId) {
      throw new HelperError('TRANSACTION_CONFLICT', 'Transaction id does not match journal')
    }
    if (transaction.phase !== 'awaiting-restart' && transaction.phase !== 'backup-pending') {
      throw new HelperError('TRANSACTION_INVALID', `Unexpected transaction phase for apply: ${transaction.phase}`)
    }
    let swapped = false
    try {
      if (transaction.requiresDataBackup) {
        transaction = updatePhase(paths, transaction, 'backup-pending')
        maybeHit(options, 'backup-before-copy')
        const backup = createDataBackup(paths.root, transaction, options)
        transaction = updatePhase(paths, transaction, 'backup-complete', { backupPath: backup.backupPath })
        appendHelperLog(paths, 'backup-complete', {
          transactionId: transaction.transactionId,
          files: backup.files,
          bytes: backup.bytes
        })
      } else {
        transaction = updatePhase(paths, transaction, 'backup-complete')
      }
      const swappedResult = swapApplication(paths.root, transaction, options)
      transaction = swappedResult.transaction
      swapped = true
      if (options.launch === false) {
        appendHelperLog(paths, 'swapped-no-launch', { transactionId: transaction.transactionId })
        return { status: 'swapped', transaction }
      }
      const child = launchApplication(
        paths.root,
        [`--chatsy-update-health-check=${transaction.transactionId}`],
        false,
        options
      )
      const healthResult = await waitForHealthAndCommit(paths.root, transaction, child, options)
      return healthResult
    } catch (error) {
      if (error && error.simulatedInterruption) {
        appendHelperLog(paths, 'simulated-interruption', {
          transactionId: transaction.transactionId,
          failpoint: error.failpoint
        })
        throw error
      }
      const code = error && error.code ? String(error.code) : 'HELPER_FAILED'
      const message = error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300)
      if (!swapped) {
        try {
          updatePhase(paths, transaction, 'failed', { error: { code, message } })
        } catch {
          // best effort
        }
        appendHelperLog(paths, 'failed-before-swap', { transactionId: transaction.transactionId, code })
        throw error
      }
      try {
        const rollbackResult = rollbackApplication(paths.root, { ...transaction, error: { code, message } }, options)
        if (options.launch !== false) {
          try {
            launchApplication(paths.root, [], true, options)
          } catch {
            // next user launch starts the restored app
          }
        }
        return { status: 'rolled-back', transaction: rollbackResult.transaction, error: { code, message } }
      } catch (rollbackError) {
        const rollbackCode = rollbackError && rollbackError.code ? String(rollbackError.code) : 'RECOVERY_REQUIRED'
        try {
          updatePhase(paths, transaction, 'recovery-required', {
            error: { code: rollbackCode, message: 'Rollback failed; data preserved for manual recovery' }
          })
        } catch {
          // ignore
        }
        appendHelperLog(paths, 'recovery-required', {
          transactionId: transaction.transactionId,
          code: rollbackCode
        })
        throw rollbackError
      }
    }
  } finally {
    release()
  }
}

async function acquireLockSyncAsync(lockFile, waitMs) {
  return acquireLockSync(lockFile, { waitMs })
}

async function runRecover(options) {
  const paths = updaterPaths(options.root)
  if (options.waitPid) {
    const exited = await waitForProcessExit(options.waitPid, options.waitPidTimeoutMs || 30_000)
    if (!exited) throw new HelperError('UPDATER_BUSY', 'Application process did not exit before recovery')
  }
  const lock = await acquireLockSyncAsync(paths.lockFile, options.lockWaitMs || 5000)
  try {
    let transaction = readTransaction(paths)
    if (!transaction) return { status: 'none' }
    if (transaction.phase === 'committed') return { status: 'committed', transaction }
    if (transaction.phase === 'rolled-back' || transaction.phase === 'failed') {
      return { status: transaction.phase, transaction }
    }
    if (transaction.phase === 'recovery-required') return { status: 'recovery-required', transaction }
    if (transaction.phase === 'awaiting-first-boot') {
      const health = readHealth(paths, transaction.transactionId)
      const currentVersion = options.currentVersion
      if (
        health &&
        health.status === 'ok' &&
        health.version === transaction.toVersion &&
        currentVersion === transaction.toVersion
      ) {
        const committed = writeTransaction(paths, transaction, { phase: 'committed', error: undefined })
        cleanupAfterCommit(paths.root, committed)
        return { status: 'committed', transaction: committed }
      }
      const rollbackResult = rollbackApplication(paths.root, transaction, options)
      if (options.launch !== false) {
        try {
          launchApplication(paths.root, [], true, options)
        } catch {
          // next manual launch starts restored app
        }
      }
      return { status: 'rolled-back', transaction: rollbackResult.transaction }
    }
    if (transaction.phase === 'swapping' || transaction.phase === 'rolling-back') {
      const rollbackResult = rollbackApplication(paths.root, transaction, options)
      if (options.launch !== false) {
        try {
          launchApplication(paths.root, [], true, options)
        } catch {
          // next manual launch starts restored app
        }
      }
      return { status: 'rolled-back', transaction: rollbackResult.transaction }
    }
    if (TERMINAL_OR_PRE_SWAP_PHASES.has(transaction.phase)) {
      const failed = updatePhase(paths, transaction, 'failed', {
        error: {
          code: 'INTERRUPTED_BEFORE_SWAP',
          message: 'Update interrupted before application swap; nothing was changed'
        }
      })
      return { status: 'failed', transaction: failed }
    }
    return { status: 'none' }
  } finally {
    lock.release()
  }
}

function parseArgs(argv) {
  const result = { mode: 'apply', launch: true, healthTimeoutMs: 120_000 }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--root') result.root = argv[++index]
    else if (arg === '--tx') result.transactionId = argv[++index]
    else if (arg === '--mode') result.mode = argv[++index]
    else if (arg === '--wait-pid') result.waitPid = Number(argv[++index])
    else if (arg === '--current-version') result.currentVersion = argv[++index]
    else if (arg === '--health-timeout-ms') result.healthTimeoutMs = Number(argv[++index])
    else if (arg === '--no-launch') result.launch = false
    else if (arg === '--failpoint') result.failpoint = argv[++index]
    else if (arg === '--allow-failpoints') result.allowFailpoints = true
    else if (arg === '--help' || arg === '-h') result.help = true
  }
  if (result.failpoint && !result.allowFailpoints) result.failpoint = undefined
  return result
}

async function main(argv) {
  const args = parseArgs(argv)
  if (args.help) {
    process.stdout.write(
      'Usage: node apply-update.cjs --root <portable-root> --mode <apply|recover> [--tx <id>] [--wait-pid <pid>] [--no-launch]\n'
    )
    return 0
  }
  if (!args.root) throw new HelperError('INVALID_ARGUMENT', '--root is required')
  if (args.failpoint || (args.allowFailpoints && process.env.CHATSY_UPDATER_FAILPOINT)) {
    args.failpoint = args.failpoint || process.env.CHATSY_UPDATER_FAILPOINT
  }
  const result = args.mode === 'recover' ? await runRecover(args) : await runApply(args)
  process.stdout.write(
    `${JSON.stringify({ status: result.status, transactionId: result.transaction && result.transaction.transactionId })}\n`
  )
  if (result.status === 'timeout') return 3
  if (result.status === 'recovery-required') return 4
  return 0
}

if (require.main === module) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code
    },
    (error) => {
      const code = error && error.simulatedInterruption ? 99 : 1
      const errorCode = error && error.code ? error.code : 'HELPER_FAILED'
      process.stderr.write(
        `${JSON.stringify({ status: 'error', code: errorCode, message: error instanceof Error ? error.message : String(error) })}\n`
      )
      process.exitCode = code
    }
  )
}

module.exports = {
  HelperError,
  validateRelativePath,
  resolveUnderRoot,
  readInventory,
  verifyInventoryMatchesTree,
  readInventorySnapshot,
  writeInventorySnapshot,
  createDataBackup,
  verifyDataBackup,
  restoreDataBackup,
  swapApplication,
  rollbackApplication,
  cleanupAfterCommit,
  readTransaction,
  writeTransaction,
  readHealth,
  acquireLockSync,
  waitForProcessExit,
  runApply,
  runRecover,
  updaterPaths,
  sha256File
}
