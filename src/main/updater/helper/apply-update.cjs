'use strict'

// CHATSY STUDIO Native Updater transactional helper (CommonJS, Node built-ins only).
// This file is copied outside the replaced application tree before an update and is
// also imported directly by automated tests. It never receives private keys or tokens.
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')
const { spawn } = require('node:child_process')

// Bypass Electron's asar fs interception if this helper runs under Electron/Node.
process.noAsar = true

const SCHEMA_VERSION = 1
const BACKUP_MANIFEST_SCHEMA_VERSION = 2
const BACKUP_EXCLUDED_TOP_LEVEL = Object.freeze(['updates', 'backups', 'recovery', 'temp', 'crashDumps'])
const BACKUP_EXCLUDED_SET = new Set(BACKUP_EXCLUDED_TOP_LEVEL)
const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i
// oxlint-disable-next-line eslint/no-control-regex -- rejecting Windows control characters in paths is intentional
const WINDOWS_FORBIDDEN_CHARS = /[<>:"|?*\u0000-\u001f]/
const TERMINAL_OR_PRE_SWAP_PHASES = new Set([
  'downloading',
  'staged',
  'awaiting-restart',
  'backup-pending',
  'backup-complete'
])
const HEALTH_POLL_MS = 200
const UPDATE_CHANNELS = new Set(['stable', 'beta', 'dev'])
const RELEASE_VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(beta|rc|dev)\.(0|[1-9]\d*))?$/
const SHA256_HEX = /^[a-f0-9]{64}$/
const SHA512_HEX = /^[a-f0-9]{128}$/
const ISO_UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/
const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/

// The production helper source carries the placeholder; writeHelperBundle()
// replaces the quoted placeholder with the compiled authority JSON string.
// Production authority is empty until the owner provisions real keys, which
// makes every install attempt fail closed.
const HELPER_AUTHORITY_JSON = '__CHATSY_HELPER_AUTHORITY_JSON__'
let EMBEDDED_AUTHORITY = { publicKeys: {}, revokedKeyIds: [] }
if (HELPER_AUTHORITY_JSON.startsWith('{')) {
  try {
    const parsed = JSON.parse(HELPER_AUTHORITY_JSON)
    if (parsed && typeof parsed === 'object') EMBEDDED_AUTHORITY = parsed
  } catch {
    EMBEDDED_AUTHORITY = { publicKeys: {}, revokedKeyIds: [] }
  }
}

const EOCD_SIGNATURE = 0x06054b50
const CENTRAL_DIRECTORY_SIGNATURE = 0x02014b50
const LOCAL_FILE_HEADER_SIGNATURE = 0x04034b50
const ZIP_MAX_COMMENT = 0xffff
const ZIP_MAX_CENTRAL_DIRECTORY_BYTES = 64 * 1024 * 1024
const ZIP_MAX_ENTRIES = 20_000
const ZIP_MAX_TOTAL_BYTES = 4 * 1024 * 1024 * 1024
const ZIP_MAX_FILE_BYTES = 2 * 1024 * 1024 * 1024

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

// Programmatic fault injection is only reachable by importers/tests passing
// options.failpoint; the production CLI exposes no flag or environment switch.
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
    stateFile: path.join(updatesDir, 'state.json'),
    installedReleaseFile: path.join(updatesDir, 'installed-release.json'),
    installedReleaseSigFile: path.join(updatesDir, 'installed-release.json.sig.json'),
    rootPolicyFile: path.join(updatesDir, 'root-policy.json'),
    rootPolicySigFile: path.join(updatesDir, 'root-policy.json.sig.json'),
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

function sleepSync(ms) {
  if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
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

function assertRealDirectory(directory, code = 'UNSAFE_PATH') {
  const stats = lstatOrNull(directory)
  if (!stats) throw new HelperError(code, 'Required directory is missing')
  if (stats.isSymbolicLink() || !stats.isDirectory()) {
    throw new HelperError(code, 'Path is not a real directory')
  }
}

/**
 * Walk every component below root without following symlinks/reparse points.
 * Missing components are reported unless createParents is true.
 */
function assertSafeComponentPath(root, relative, options = {}) {
  const validated = validateRelativePath(relative)
  const resolvedRoot = path.resolve(root)
  const rootStats = lstatOrNull(resolvedRoot)
  if (!rootStats) {
    if (options.createRoot) fs.mkdirSync(resolvedRoot, { recursive: true })
    else throw new HelperError(options.code || 'UNSAFE_PATH', 'Root directory is missing')
  } else if (rootStats.isSymbolicLink() || !rootStats.isDirectory()) {
    throw new HelperError(options.code || 'UNSAFE_PATH', 'Root is not a real directory')
  }
  let current = resolvedRoot
  for (const segment of validated ? validated.split('/') : []) {
    current = path.join(current, segment)
    const stats = lstatOrNull(current)
    if (stats) {
      if (stats.isSymbolicLink()) {
        throw new HelperError(
          options.code || 'UNSAFE_PATH',
          `Symlink/reparse point component is not allowed: ${segment}`
        )
      }
    } else if (options.createDirs) {
      fs.mkdirSync(current)
    } else if (!options.allowMissingFinal) {
      throw new HelperError(options.code || 'UNSAFE_PATH', `Path component is missing: ${segment}`)
    }
  }
  return current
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

function atomicWriteFile(filePath, data, mode = 0o600) {
  assertSafeDirectory(path.dirname(filePath))
  const existing = lstatOrNull(filePath)
  if (existing && (existing.isSymbolicLink() || (existing.isFile() && existing.nlink > 1) || !existing.isFile())) {
    throw new HelperError('UNSAFE_PATH', 'Refusing to replace a symlink, hardlink or non-regular file')
  }
  const tempPath = `${filePath}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`
  const fd = fs.openSync(tempPath, 'wx', mode)
  try {
    fs.writeFileSync(fd, data)
    fs.fsyncSync(fd)
  } finally {
    fs.closeSync(fd)
  }
  fs.renameSync(tempPath, filePath)
  fsyncDirBestEffort(path.dirname(filePath))
}

function atomicWriteJson(filePath, value) {
  atomicWriteFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 0o600)
}

function readJsonOrNull(filePath) {
  const stats = lstatOrNull(filePath)
  if (!stats) return null
  if (stats.isSymbolicLink()) throw new HelperError('UNSAFE_PATH', 'Symlink JSON path is not allowed')
  if (stats.isFile() && stats.nlink > 1) throw new HelperError('UNSAFE_PATH', 'Hardlinked JSON path is not allowed')
  if (!stats.isFile()) return null
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch (error) {
    throw new HelperError('TRANSACTION_INVALID', 'Invalid JSON file', { cause: error })
  }
}

function readFileNoLinks(filePath, maxBytes, code = 'AUTH_INVALID') {
  const stats = lstatOrNull(filePath)
  if (!stats) throw new HelperError(code, `Required file is missing: ${path.basename(filePath)}`)
  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw new HelperError(code, `Not a regular file: ${path.basename(filePath)}`)
  }
  if (stats.nlink > 1) throw new HelperError(code, `Hardlink is not allowed: ${path.basename(filePath)}`)
  if (typeof maxBytes === 'number' && stats.size > maxBytes) {
    throw new HelperError(code, `File is too large: ${path.basename(filePath)}`)
  }
  return fs.readFileSync(filePath)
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

function hashFileHex(filePath, algorithm) {
  const hash = crypto.createHash(algorithm)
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

function sha256File(filePath) {
  return hashFileHex(filePath, 'sha256')
}

function sha256Buffer(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex')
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

function modeOf(stats) {
  return stats.mode & 0o7777
}

function modeMatches(stats, expectedMode) {
  const actual = stats.mode & 0o777
  const expected = expectedMode & 0o777
  if (process.platform === 'win32') {
    // Windows chmod only maps the read-only bit reliably.
    return Boolean(actual & 0o200) === Boolean(expected & 0o200)
  }
  return actual === expected
}

function applyMetadata(target, mode, mtimeMs) {
  if (typeof mode === 'number' && Number.isFinite(mode)) {
    try {
      fs.chmodSync(target, mode & 0o777)
    } catch (error) {
      if (process.platform !== 'win32') throw error
    }
  }
  if (typeof mtimeMs === 'number' && Number.isFinite(mtimeMs)) {
    try {
      const time = new Date(mtimeMs)
      fs.utimesSync(target, time, time)
    } catch (error) {
      if (process.platform !== 'win32') throw error
    }
  }
}

function retryRenameSync(source, destination) {
  let lastError
  const delays = [0, 100, 250, 500, 1000]
  for (const delay of delays) {
    sleepSync(delay)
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
    sleepSync(delay)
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

function clearExistingTarget(target) {
  const stats = lstatOrNull(target)
  if (!stats) return
  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw new HelperError('RECOVERY_REQUIRED', 'Restore target is not a regular file')
  }
  try {
    fs.chmodSync(target, 0o600)
  } catch {
    // best effort before removal
  }
  fs.rmSync(target, { force: true })
}

/**
 * Copy an unlinked regular file while hashing source bytes, verifying that the
 * source does not change during the read, fsyncing the destination and
 * verifying the copied bytes before returning.
 */
function copyFileVerified(source, destination, expected = {}) {
  const sourceLstat = lstatOrNull(source)
  if (!sourceLstat) throw new HelperError('BACKUP_FAILED', 'Source file is missing')
  if (sourceLstat.isSymbolicLink() || !sourceLstat.isFile()) {
    throw new HelperError('BACKUP_FAILED', 'Source is not a regular file')
  }
  if (sourceLstat.nlink > 1) throw new HelperError('BACKUP_FAILED', 'Source file has unauthorized hardlinks')
  if (expected.size !== undefined && sourceLstat.size !== expected.size) {
    throw new HelperError('BACKUP_INVALID', 'Source size does not match expected size')
  }
  assertSafeDirectory(path.dirname(destination))
  const existing = lstatOrNull(destination)
  if (existing) {
    if (existing.isSymbolicLink() || !existing.isFile()) {
      throw new HelperError('BACKUP_FAILED', 'Destination is not a regular file')
    }
    clearExistingTarget(destination)
  }
  const srcFd = fs.openSync(source, 'r')
  let destFd = null
  const hash = crypto.createHash('sha256')
  let written = 0
  let sourceMode = sourceLstat.mode & 0o777
  try {
    const before = fs.fstatSync(srcFd)
    if (!before.isFile() || before.nlink > 1) {
      throw new HelperError('BACKUP_FAILED', 'Source changed before copy')
    }
    sourceMode = before.mode & 0o777
    destFd = fs.openSync(destination, 'wx', 0o600)
    const buffer = Buffer.allocUnsafe(1024 * 1024)
    while (true) {
      const read = fs.readSync(srcFd, buffer, 0, buffer.length, null)
      if (read <= 0) break
      hash.update(buffer.subarray(0, read))
      let offset = 0
      while (offset < read) offset += fs.writeSync(destFd, buffer, offset, read - offset)
      written += read
    }
    const after = fs.fstatSync(srcFd)
    if (
      after.size !== before.size ||
      after.mtimeMs !== before.mtimeMs ||
      after.ino !== before.ino ||
      after.dev !== before.dev ||
      after.nlink !== 1
    ) {
      throw new HelperError('BACKUP_FAILED', 'Source file changed while copying')
    }
    fs.fsyncSync(destFd)
    fs.closeSync(destFd)
    destFd = null
  } catch (error) {
    if (destFd !== null) {
      try {
        fs.closeSync(destFd)
      } catch {
        // ignore
      }
    }
    try {
      fs.rmSync(destination, { force: true })
    } catch {
      // ignore
    }
    throw error
  } finally {
    try {
      fs.closeSync(srcFd)
    } catch {
      // ignore
    }
  }
  const digest = hash.digest('hex')
  if (expected.sha256 && digest !== expected.sha256) {
    throw new HelperError('BACKUP_INVALID', 'Source content hash does not match expected hash')
  }
  const destLstat = lstatOrNull(destination)
  if (!destLstat || !destLstat.isFile() || destLstat.isSymbolicLink() || destLstat.nlink > 1) {
    throw new HelperError('BACKUP_FAILED', 'Copied destination is not an unlinked regular file')
  }
  if (destLstat.size !== written || sha256File(destination) !== digest) {
    throw new HelperError('BACKUP_FAILED', 'Copied destination failed integrity verification')
  }
  applyMetadata(destination, expected.mode !== undefined ? expected.mode : sourceMode, expected.mtimeMs)
  return { size: written, sha256: digest }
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

function safeTransactionId(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9._-]{8,128}$/.test(value) || value === '.' || value === '..') {
    throw new HelperError('TRANSACTION_INVALID', 'Invalid transaction id')
  }
  return value
}

function readTransaction(paths) {
  const raw = readJsonOrNull(paths.transactionFile)
  if (!raw) return null
  if (!raw || raw.schemaVersion !== SCHEMA_VERSION || typeof raw.transactionId !== 'string') {
    throw new HelperError('TRANSACTION_INVALID', 'Transaction journal is malformed')
  }
  safeTransactionId(raw.transactionId)
  if (typeof raw.phase !== 'string') throw new HelperError('TRANSACTION_INVALID', 'Transaction phase is missing')
  return raw
}

function writeTransaction(paths, transaction, patch) {
  const next = { ...transaction, ...patch, updatedAt: nowIso() }
  atomicWriteJson(paths.transactionFile, next)
  return next
}

// ---------------------------------------------------------------------------
// Semantic versions / channels (kept local: helper is standalone CommonJS)
// ---------------------------------------------------------------------------

function parseVersion(value) {
  if (typeof value !== 'string') return null
  const match = RELEASE_VERSION_PATTERN.exec(value)
  if (!match) return null
  const major = Number(match[1])
  const minor = Number(match[2])
  const patch = Number(match[3])
  if (![major, minor, patch].every(Number.isSafeInteger)) return null
  const kind = match[4]
  const number = match[5] === undefined ? undefined : Number(match[5])
  if (kind && (number === undefined || !Number.isSafeInteger(number))) return null
  return {
    major,
    minor,
    patch,
    prerelease: kind ? { kind, number } : null,
    raw: value
  }
}

function channelForVersion(version) {
  const parsed = parseVersion(version)
  if (!parsed) return null
  if (!parsed.prerelease) return 'stable'
  return parsed.prerelease.kind === 'dev' ? 'dev' : 'beta'
}

function compareVersions(left, right) {
  const a = parseVersion(left)
  const b = parseVersion(right)
  if (!a || !b) throw new HelperError('AUTH_INVALID', 'Invalid release version comparison')
  if (a.major !== b.major) return a.major < b.major ? -1 : 1
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1
  const la = a.prerelease
  const lb = b.prerelease
  if (!la && !lb) return 0
  if (!la) return 1
  if (!lb) return -1
  const rank = (kind) => (kind === 'dev' ? 0 : kind === 'beta' ? 1 : 2)
  if (rank(la.kind) !== rank(lb.kind)) return rank(la.kind) < rank(lb.kind) ? -1 : 1
  if (la.number === lb.number) return 0
  return la.number < lb.number ? -1 : 1
}

// ---------------------------------------------------------------------------
// Cryptographic authority revalidation (Ed25519 manifests/descriptors)
// ---------------------------------------------------------------------------

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function assertExactKeys(value, required, optional, label) {
  if (!isPlainObject(value)) throw new HelperError('AUTH_INVALID', `${label} must be a JSON object`)
  const allowed = new Set([...required, ...optional])
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw new HelperError('AUTH_INVALID', `Unexpected ${label} field: ${key}`)
  }
  for (const key of required) {
    if (!(key in value)) throw new HelperError('AUTH_INVALID', `Missing ${label} field: ${key}`)
  }
}

function isHttpsUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

function basenameMatchesUrl(url, expected) {
  try {
    const parsed = new URL(url)
    const basename = decodeURIComponent(parsed.pathname.slice(parsed.pathname.lastIndexOf('/') + 1))
    return basename === expected
  } catch {
    return false
  }
}

function normalizeAuthority(value) {
  const source = isPlainObject(value) ? value : EMBEDDED_AUTHORITY
  const publicKeys = {}
  if (isPlainObject(source.publicKeys)) {
    for (const [keyId, pem] of Object.entries(source.publicKeys)) {
      if (typeof keyId === 'string' && typeof pem === 'string') publicKeys[keyId] = pem
    }
  }
  const keyRoles = {}
  if (isPlainObject(source.keyRoles)) {
    for (const [keyId, entry] of Object.entries(source.keyRoles)) {
      if (
        typeof keyId === 'string' &&
        isPlainObject(entry) &&
        typeof entry.role === 'string' &&
        Array.isArray(entry.channels)
      ) {
        keyRoles[keyId] = { role: entry.role, channels: entry.channels.filter((c) => typeof c === 'string') }
      }
    }
  }
  let revokedList = []
  if (Array.isArray(source.revokedKeyIds)) revokedList = source.revokedKeyIds
  else if (source.revokedKeyIds instanceof Set) revokedList = [...source.revokedKeyIds]
  const revokedKeyIds = new Set(revokedList.filter((keyId) => typeof keyId === 'string'))
  const channelPolicies = isPlainObject(source.channelPolicies) ? source.channelPolicies : {}
  const rootKeys = isPlainObject(source.rootKeys) ? source.rootKeys : {}
  const rootThreshold = Number.isInteger(source.rootThreshold) ? source.rootThreshold : 2
  return {
    publicKeys,
    keyRoles,
    hasKeyRoles: Object.keys(keyRoles).length > 0,
    revokedKeyIds,
    channelPolicies,
    rootKeys,
    rootThreshold
  }
}

const NORMATIVE_CRITICAL_FILES = ['CHATSY STUDIO.exe', 'resources/app.asar', 'chatsy-portable.json', 'SHA256SUMS.txt']
const CLOCK_ROLLBACK_TOLERANCE_MS = 5 * 60 * 1000
const RELEASE_KEY_ROLES = new Set(['root-recovery', 'prod-primary', 'dev-internal'])

function assertClockNotRolledBackForHelper(state, nowMs) {
  if (!state || typeof state.lastSeenAt !== 'string') return
  const lastSeenMs = Date.parse(state.lastSeenAt)
  if (!Number.isFinite(lastSeenMs)) return
  if (nowMs + CLOCK_ROLLBACK_TOLERANCE_MS < lastSeenMs) {
    throw new HelperError(
      'AUTH_INVALID',
      `System clock (${new Date(nowMs).toISOString()}) is behind recorded high-water timestamp (${state.lastSeenAt})`
    )
  }
}

function verifyRootPolicyForHelper(policyBytes, signatureBytes, authority, state, nowMs) {
  const rootKeys = isPlainObject(authority.rootKeys) ? authority.rootKeys : {}
  const requiredThreshold = Math.max(2, Number.isInteger(authority.rootThreshold) ? authority.rootThreshold : 2)
  const rootKeyIds = Object.keys(rootKeys)
  if (rootKeyIds.length < requiredThreshold) {
    throw new HelperError(
      'AUTH_INVALID',
      `Only ${rootKeyIds.length} pinned root keys configured; threshold requires ${requiredThreshold}`
    )
  }
  let envelope
  try {
    envelope = JSON.parse(signatureBytes.toString('utf8'))
  } catch (error) {
    throw new HelperError('AUTH_INVALID', 'Root policy signature envelope is not valid JSON', { cause: error })
  }
  assertExactKeys(
    envelope,
    ['schemaVersion', 'algorithm', 'file', 'sha256', 'signatures'],
    [],
    'root policy signature envelope'
  )
  if (envelope.schemaVersion !== 1 || envelope.algorithm !== 'ed25519') {
    throw new HelperError('AUTH_INVALID', 'Unsupported root policy signature envelope')
  }
  if (envelope.file !== 'root-policy.json') {
    throw new HelperError('AUTH_INVALID', `Root policy envelope file mismatch: ${envelope.file}`)
  }
  const policyDigest = sha256Buffer(policyBytes)
  if (typeof envelope.sha256 !== 'string' || envelope.sha256 !== policyDigest) {
    throw new HelperError('AUTH_INVALID', 'Root policy sha256 does not match signed bytes')
  }
  if (!Array.isArray(envelope.signatures) || envelope.signatures.length < requiredThreshold) {
    throw new HelperError('AUTH_INVALID', 'Root policy signature threshold unmet')
  }
  const validSigners = new Set()
  for (const sigEntry of envelope.signatures) {
    if (!isPlainObject(sigEntry) || typeof sigEntry.keyId !== 'string' || typeof sigEntry.signature !== 'string') {
      continue
    }
    const pem = rootKeys[sigEntry.keyId]
    if (typeof pem !== 'string' || !pem.trim()) continue
    let key
    try {
      key = crypto.createPublicKey(pem)
    } catch {
      continue
    }
    if (key.asymmetricKeyType !== 'ed25519') continue
    if (sigEntry.signature.length > 1024 || !BASE64_PATTERN.test(sigEntry.signature)) continue
    const sigBuf = Buffer.from(sigEntry.signature, 'base64')
    if (sigBuf.length !== 64) continue
    try {
      if (crypto.verify(null, policyBytes, key, sigBuf)) validSigners.add(sigEntry.keyId)
    } catch {
      // Invalid signature entry does not count toward threshold.
    }
  }
  if (validSigners.size < requiredThreshold) {
    throw new HelperError(
      'AUTH_INVALID',
      `Root policy has ${validSigners.size} valid distinct root signatures; requires ${requiredThreshold}`
    )
  }
  let policy
  try {
    policy = JSON.parse(policyBytes.toString('utf8'))
  } catch (error) {
    throw new HelperError('AUTH_INVALID', 'Root policy is not valid JSON', { cause: error })
  }
  assertExactKeys(
    policy,
    [
      'schemaVersion',
      'product',
      'rootVersion',
      'minimumRootVersion',
      'threshold',
      'issuedAt',
      'expires',
      'keys',
      'revokedKeyIds',
      'revokedVersions'
    ],
    [],
    'root policy'
  )
  if (policy.schemaVersion !== 1 || policy.product !== 'CHATSY STUDIO') {
    throw new HelperError('AUTH_INVALID', 'Unsupported root policy version or product')
  }
  if (!Number.isSafeInteger(policy.rootVersion) || policy.rootVersion <= 0) {
    throw new HelperError('AUTH_INVALID', 'Invalid root policy rootVersion')
  }
  if (!Number.isSafeInteger(policy.minimumRootVersion) || policy.minimumRootVersion <= 0) {
    throw new HelperError('AUTH_INVALID', 'Invalid root policy minimumRootVersion')
  }
  if (!Number.isSafeInteger(policy.threshold) || policy.threshold < requiredThreshold) {
    throw new HelperError('AUTH_INVALID', 'Root policy threshold below required minimum')
  }
  if (validSigners.size < policy.threshold) {
    throw new HelperError('AUTH_INVALID', 'Root policy valid signature count below declared threshold')
  }
  if (
    typeof policy.issuedAt !== 'string' ||
    !ISO_UTC_PATTERN.test(policy.issuedAt) ||
    typeof policy.expires !== 'string' ||
    !ISO_UTC_PATTERN.test(policy.expires)
  ) {
    throw new HelperError('AUTH_INVALID', 'Invalid root policy timestamps')
  }
  if (policy.minimumRootVersion > policy.rootVersion) {
    throw new HelperError('AUTH_INVALID', 'Root policy minimumRootVersion cannot exceed rootVersion')
  }
  if (Date.parse(policy.expires) <= Date.parse(policy.issuedAt)) {
    throw new HelperError('AUTH_INVALID', 'Root policy expires must be after issuedAt')
  }
  if (Date.parse(policy.expires) < nowMs) {
    throw new HelperError('AUTH_INVALID', 'Root policy metadata has expired')
  }
  if (state && Number.isSafeInteger(state.rootVersion)) {
    if (policy.rootVersion < state.rootVersion) {
      throw new HelperError(
        'AUTH_INVALID',
        `Root policy version ${policy.rootVersion} regresses below ${state.rootVersion}`
      )
    }
    if (state.rootVersion < policy.minimumRootVersion) {
      throw new HelperError('AUTH_INVALID', `Current root version ${state.rootVersion} below minimumRootVersion`)
    }
  }
  if (!Array.isArray(policy.keys) || !Array.isArray(policy.revokedKeyIds) || !Array.isArray(policy.revokedVersions)) {
    throw new HelperError('AUTH_INVALID', 'Root policy arrays are invalid')
  }
  const effectiveRevokedKeyIds = new Set([
    ...authority.revokedKeyIds,
    ...(state && Array.isArray(state.revokedKeyIds) ? state.revokedKeyIds : []),
    ...policy.revokedKeyIds.filter((id) => typeof id === 'string' && id.length > 0)
  ])
  const delegatedPublicKeys = {}
  const delegatedKeyRoles = {}
  for (const entry of policy.keys) {
    if (!isPlainObject(entry)) throw new HelperError('AUTH_INVALID', 'Root policy key entry must be an object')
    assertExactKeys(entry, ['keyId', 'role', 'channels', 'publicKeyPem'], ['expiresAt'], 'root policy key entry')
    if (
      typeof entry.keyId !== 'string' ||
      entry.keyId.length === 0 ||
      !RELEASE_KEY_ROLES.has(entry.role) ||
      !Array.isArray(entry.channels) ||
      typeof entry.publicKeyPem !== 'string'
    ) {
      throw new HelperError('AUTH_INVALID', 'Root policy key entry is malformed')
    }
    if (entry.role === 'root-recovery') continue
    if (effectiveRevokedKeyIds.has(entry.keyId)) continue
    if (entry.expiresAt !== undefined) {
      if (typeof entry.expiresAt !== 'string' || !ISO_UTC_PATTERN.test(entry.expiresAt)) {
        throw new HelperError('AUTH_INVALID', 'Root policy key expiresAt is invalid')
      }
      if (Date.parse(entry.expiresAt) < nowMs) continue
    }
    delegatedPublicKeys[entry.keyId] = entry.publicKeyPem
    delegatedKeyRoles[entry.keyId] = {
      role: entry.role,
      channels: entry.channels.filter((c) => typeof c === 'string' && UPDATE_CHANNELS.has(c))
    }
  }
  return {
    policy,
    sha256: policyDigest,
    delegatedAuthority: {
      ...authority,
      publicKeys: delegatedPublicKeys,
      keyRoles: delegatedKeyRoles,
      hasKeyRoles: true,
      revokedKeyIds: effectiveRevokedKeyIds
    }
  }
}

function assertKeyRoleForHelper(keyId, expectedRole, channel, authority) {
  if (!authority.hasKeyRoles) {
    throw new HelperError('AUTH_INVALID', 'Delegated key role map is required for signature verification')
  }
  const entry = authority.keyRoles[keyId]
  if (!entry || entry.role !== expectedRole || !entry.channels.includes(channel)) {
    throw new HelperError('AUTH_INVALID', `Signing key ${keyId} is not authorized for ${expectedRole}/${channel}`)
  }
}

function verifyDetachedEd25519Signature(fileBytes, expectedFileName, signatureBytes, authority) {
  let envelope
  try {
    envelope = JSON.parse(signatureBytes.toString('utf8'))
  } catch (error) {
    throw new HelperError('AUTH_INVALID', 'Signature envelope is not valid JSON', { cause: error })
  }
  assertExactKeys(
    envelope,
    ['schemaVersion', 'algorithm', 'keyId', 'file', 'sha256', 'signature'],
    [],
    'signature envelope'
  )
  if (envelope.schemaVersion !== 1 || envelope.algorithm !== 'ed25519') {
    throw new HelperError('AUTH_INVALID', 'Unsupported signature envelope')
  }
  if (typeof envelope.keyId !== 'string' || envelope.keyId.length === 0 || envelope.keyId.length > 128) {
    throw new HelperError('AUTH_INVALID', 'Invalid signature key id')
  }
  if (envelope.file !== expectedFileName) {
    throw new HelperError('AUTH_INVALID', `Signature envelope file mismatch for ${expectedFileName}`)
  }
  if (typeof envelope.sha256 !== 'string' || !SHA256_HEX.test(envelope.sha256)) {
    throw new HelperError('AUTH_INVALID', 'Signature envelope sha256 is invalid')
  }
  const digest = sha256Buffer(fileBytes)
  if (envelope.sha256 !== digest) {
    throw new HelperError('AUTH_INVALID', 'Signature envelope sha256 does not match the signed bytes')
  }
  if (authority.revokedKeyIds.has(envelope.keyId)) {
    throw new HelperError('AUTH_INVALID', `Signing key is revoked: ${envelope.keyId}`)
  }
  const publicKeyPem = authority.publicKeys[envelope.keyId]
  if (typeof publicKeyPem !== 'string' || !publicKeyPem.trim()) {
    throw new HelperError('AUTH_INVALID', `Signing key is not authorized: ${envelope.keyId}`)
  }
  if (
    typeof envelope.signature !== 'string' ||
    envelope.signature.length > 1024 ||
    !BASE64_PATTERN.test(envelope.signature)
  ) {
    throw new HelperError('AUTH_INVALID', 'Signature encoding is invalid')
  }
  let key
  try {
    key = crypto.createPublicKey(publicKeyPem)
  } catch (error) {
    throw new HelperError('AUTH_INVALID', `Authorized public key is invalid: ${envelope.keyId}`, { cause: error })
  }
  if (key.asymmetricKeyType !== 'ed25519') {
    throw new HelperError('AUTH_INVALID', `Authorized key ${envelope.keyId} is not Ed25519`)
  }
  const signature = Buffer.from(envelope.signature, 'base64')
  if (signature.length !== 64) throw new HelperError('AUTH_INVALID', 'Ed25519 signature length is invalid')
  let valid = false
  try {
    valid = crypto.verify(null, fileBytes, key, signature)
  } catch (error) {
    throw new HelperError('AUTH_INVALID', 'Ed25519 signature verification failed', { cause: error })
  }
  if (!valid) throw new HelperError('AUTH_INVALID', 'Ed25519 signature is invalid')
  return envelope.keyId
}

function validateDescriptorForHelper(raw) {
  if (!isPlainObject(raw)) throw new HelperError('AUTH_INVALID', 'Descriptor must be an object')
  // E24-03 / ZCU-04: Protocol v1 descriptors are unconditionally rejected.
  if (raw.schemaVersion !== 2) {
    throw new HelperError('AUTH_INVALID', 'Channel descriptor must match schema v2 (v1 downgrade rejected)')
  }
  assertExactKeys(
    raw,
    [
      'schemaVersion',
      'product',
      'channel',
      'sequence',
      'publishedAt',
      'expires',
      'latestVersion',
      'releaseTag',
      'manifestFile',
      'manifestSha256',
      'manifestUrl',
      'manifestSignatureUrl'
    ],
    ['minimumUpdaterVersion', 'revokedVersions'],
    'descriptor v2'
  )
  if (!Number.isSafeInteger(raw.sequence) || raw.sequence <= 0) {
    throw new HelperError('AUTH_INVALID', 'Invalid descriptor v2 sequence')
  }
  if (typeof raw.expires !== 'string' || !ISO_UTC_PATTERN.test(raw.expires)) {
    throw new HelperError('AUTH_INVALID', 'Invalid descriptor v2 expires')
  }
  if (Date.parse(raw.expires) <= Date.parse(raw.publishedAt)) {
    throw new HelperError('AUTH_INVALID', 'Descriptor v2 expires must follow publishedAt')
  }
  if (typeof raw.manifestSha256 !== 'string' || !SHA256_HEX.test(raw.manifestSha256)) {
    throw new HelperError('AUTH_INVALID', 'Invalid descriptor v2 manifestSha256')
  }
  if (raw.revokedVersions !== undefined && !Array.isArray(raw.revokedVersions)) {
    throw new HelperError('AUTH_INVALID', 'Invalid descriptor v2 revokedVersions')
  }
  if (raw.product !== 'CHATSY STUDIO') {
    throw new HelperError('AUTH_INVALID', 'Unsupported descriptor product')
  }
  if (!UPDATE_CHANNELS.has(raw.channel)) throw new HelperError('AUTH_INVALID', 'Invalid descriptor channel')
  const parsed = parseVersion(raw.latestVersion)
  if (!parsed || channelForVersion(raw.latestVersion) !== raw.channel) {
    throw new HelperError('AUTH_INVALID', 'Descriptor version/channel mismatch')
  }
  if (raw.releaseTag !== `v${raw.latestVersion}`) throw new HelperError('AUTH_INVALID', 'Invalid descriptor releaseTag')
  if (raw.manifestFile !== `chatsy-update-manifest-${raw.latestVersion}.json`) {
    throw new HelperError('AUTH_INVALID', 'Invalid descriptor manifestFile')
  }
  if (!isHttpsUrl(raw.manifestUrl) || !basenameMatchesUrl(raw.manifestUrl, raw.manifestFile)) {
    throw new HelperError('AUTH_INVALID', 'Invalid descriptor manifestUrl')
  }
  if (
    !isHttpsUrl(raw.manifestSignatureUrl) ||
    !basenameMatchesUrl(raw.manifestSignatureUrl, `${raw.manifestFile}.sig.json`)
  ) {
    throw new HelperError('AUTH_INVALID', 'Invalid descriptor manifestSignatureUrl')
  }
  if (typeof raw.publishedAt !== 'string' || !ISO_UTC_PATTERN.test(raw.publishedAt)) {
    throw new HelperError('AUTH_INVALID', 'Invalid descriptor publishedAt')
  }
  if (raw.minimumUpdaterVersion !== undefined && !parseVersion(raw.minimumUpdaterVersion)) {
    throw new HelperError('AUTH_INVALID', 'Invalid descriptor minimumUpdaterVersion')
  }
  return raw
}

function validateCriticalFilesForHelper(entries) {
  if (!Array.isArray(entries) || entries.length !== NORMATIVE_CRITICAL_FILES.length) {
    throw new HelperError('AUTH_INVALID', 'Manifest v2 criticalFiles must match the normative set')
  }
  const expected = new Set(NORMATIVE_CRITICAL_FILES)
  const seen = new Set()
  for (const entry of entries) {
    assertExactKeys(entry, ['path', 'sha256', 'size'], [], 'criticalFile')
    if (typeof entry.path !== 'string' || !expected.has(entry.path) || seen.has(entry.path)) {
      throw new HelperError('AUTH_INVALID', `Invalid or duplicate criticalFile: ${entry.path}`)
    }
    if (typeof entry.sha256 !== 'string' || !SHA256_HEX.test(entry.sha256)) {
      throw new HelperError('AUTH_INVALID', `Invalid criticalFile sha256: ${entry.path}`)
    }
    if (!Number.isSafeInteger(entry.size) || entry.size <= 0) {
      throw new HelperError('AUTH_INVALID', `Invalid criticalFile size: ${entry.path}`)
    }
    seen.add(entry.path)
  }
}

function validateManifestForHelper(raw, descriptor) {
  if (!isPlainObject(raw)) throw new HelperError('AUTH_INVALID', 'Manifest must be an object')
  // E24-03 / ZCU-04: Protocol v1 manifests are unconditionally rejected.
  if (raw.schemaVersion !== 2) {
    throw new HelperError('AUTH_INVALID', 'Update manifest must match schema v2 (v1 downgrade rejected)')
  }
  assertExactKeys(
    raw,
    ['schemaVersion', 'product', 'channel', 'version', 'releasedAt', 'requiresDataBackup', 'criticalFiles', 'assets'],
    [
      'notesUrl',
      'minimumVersion',
      'checksumsSignatureUrl',
      'installedReleaseUrl',
      'installedReleaseSignatureUrl',
      'attestation'
    ],
    'manifest v2'
  )
  validateCriticalFilesForHelper(raw.criticalFiles)
  if (
    typeof raw.checksumsSignatureUrl !== 'string' ||
    !isHttpsUrl(raw.checksumsSignatureUrl) ||
    !basenameMatchesUrl(raw.checksumsSignatureUrl, 'SHA256SUMS.txt.sig.json')
  ) {
    throw new HelperError('AUTH_INVALID', 'Manifest v2 requires valid checksumsSignatureUrl')
  }
  if (
    typeof raw.installedReleaseUrl !== 'string' ||
    !isHttpsUrl(raw.installedReleaseUrl) ||
    !basenameMatchesUrl(raw.installedReleaseUrl, 'installed-release.json')
  ) {
    throw new HelperError('AUTH_INVALID', 'Manifest v2 requires valid installedReleaseUrl')
  }
  if (
    typeof raw.installedReleaseSignatureUrl !== 'string' ||
    !isHttpsUrl(raw.installedReleaseSignatureUrl) ||
    !basenameMatchesUrl(raw.installedReleaseSignatureUrl, 'installed-release.json.sig.json')
  ) {
    throw new HelperError('AUTH_INVALID', 'Manifest v2 requires valid installedReleaseSignatureUrl')
  }
  if (raw.product !== 'CHATSY STUDIO') {
    throw new HelperError('AUTH_INVALID', 'Unsupported manifest product')
  }
  if (raw.channel !== descriptor.channel || raw.version !== descriptor.latestVersion) {
    throw new HelperError('AUTH_INVALID', 'Manifest does not match signed descriptor channel/version')
  }
  if (channelForVersion(raw.version) !== raw.channel) {
    throw new HelperError('AUTH_INVALID', 'Manifest channel does not match version')
  }
  if (typeof raw.releasedAt !== 'string' || !ISO_UTC_PATTERN.test(raw.releasedAt)) {
    throw new HelperError('AUTH_INVALID', 'Invalid manifest releasedAt')
  }
  if (typeof raw.requiresDataBackup !== 'boolean') {
    throw new HelperError('AUTH_INVALID', 'Invalid manifest requiresDataBackup')
  }
  if (raw.notesUrl !== undefined && !isHttpsUrl(raw.notesUrl)) {
    throw new HelperError('AUTH_INVALID', 'Invalid manifest notesUrl')
  }
  if (raw.minimumVersion !== undefined) {
    if (!parseVersion(raw.minimumVersion)) throw new HelperError('AUTH_INVALID', 'Invalid manifest minimumVersion')
    if (compareVersions(raw.minimumVersion, raw.version) > 0) {
      throw new HelperError('AUTH_INVALID', 'Manifest minimumVersion is newer than version')
    }
  }
  if (!Array.isArray(raw.assets) || raw.assets.length === 0 || raw.assets.length > 32) {
    throw new HelperError('AUTH_INVALID', 'Manifest assets are missing or invalid')
  }
  if (process.platform !== 'win32') {
    throw new HelperError('AUTH_INVALID', 'Helper package authentication for non-Windows archives is not enabled')
  }
  const seen = new Set()
  const expectedName = `CHATSY-STUDIO-${raw.version}-win-x64-portable.zip`
  let selected = null
  for (const asset of raw.assets) {
    assertExactKeys(
      asset,
      ['platform', 'arch', 'kind', 'name', 'url', 'size', 'sha256', 'sha512', 'signature'],
      [],
      'asset'
    )
    if (!['windows', 'linux'].includes(asset.platform) || asset.arch !== 'x64') {
      throw new HelperError('AUTH_INVALID', 'Invalid manifest asset platform/arch')
    }
    if (typeof asset.kind !== 'string' || asset.kind.length === 0) {
      throw new HelperError('AUTH_INVALID', 'Invalid manifest asset kind')
    }
    if (asset.platform === 'windows' && asset.kind !== 'portable-zip') {
      throw new HelperError('AUTH_INVALID', 'Unexpected Windows asset kind')
    }
    if (asset.platform === 'linux' && asset.kind === 'portable-zip') {
      throw new HelperError('AUTH_INVALID', 'Unexpected Linux asset kind')
    }
    if (typeof asset.name !== 'string' || !asset.name || asset.name.length > 255 || /[\\/]/.test(asset.name)) {
      throw new HelperError('AUTH_INVALID', 'Invalid manifest asset name')
    }
    if (!isHttpsUrl(asset.url) || !basenameMatchesUrl(asset.url, asset.name)) {
      throw new HelperError('AUTH_INVALID', 'Invalid manifest asset URL')
    }
    if (!Number.isSafeInteger(asset.size) || asset.size <= 0 || asset.size > 4 * 1024 * 1024 * 1024) {
      throw new HelperError('AUTH_INVALID', 'Invalid manifest asset size')
    }
    if (typeof asset.sha256 !== 'string' || !SHA256_HEX.test(asset.sha256)) {
      throw new HelperError('AUTH_INVALID', 'Invalid manifest asset sha256')
    }
    if (typeof asset.sha512 !== 'string' || !SHA512_HEX.test(asset.sha512)) {
      throw new HelperError('AUTH_INVALID', 'Invalid manifest asset sha512')
    }
    assertExactKeys(
      asset.signature,
      ['type', 'status'],
      ['authenticodeStatus', 'artifactSignatureUrl', 'keyId', 'value'],
      'asset signature'
    )
    if (!['authenticode', 'ed25519-artifact', 'checksum-signature', 'none'].includes(asset.signature.type)) {
      throw new HelperError('AUTH_INVALID', 'Invalid manifest asset signature type')
    }
    if (!['valid', 'unsigned', 'not-verified'].includes(asset.signature.status)) {
      throw new HelperError('AUTH_INVALID', 'Invalid manifest asset signature status')
    }
    if (raw.schemaVersion === 2 && asset.platform === 'windows') {
      if (asset.signature.type !== 'ed25519-artifact') {
        throw new HelperError('AUTH_INVALID', 'Manifest v2 Windows asset must use ed25519-artifact signature')
      }
      if (!['valid', 'unsigned'].includes(asset.signature.authenticodeStatus)) {
        throw new HelperError('AUTH_INVALID', 'Manifest v2 Windows asset must declare authenticodeStatus')
      }
      if (
        typeof asset.signature.artifactSignatureUrl !== 'string' ||
        !isHttpsUrl(asset.signature.artifactSignatureUrl) ||
        !basenameMatchesUrl(asset.signature.artifactSignatureUrl, `${asset.name}.sig.json`)
      ) {
        throw new HelperError('AUTH_INVALID', 'Manifest v2 Windows asset requires valid artifactSignatureUrl')
      }
    }
    const key = `${asset.platform}:${asset.arch}:${asset.kind}`
    if (seen.has(key)) throw new HelperError('AUTH_INVALID', 'Duplicate manifest asset target')
    seen.add(key)
    if (asset.platform === 'windows') {
      if (asset.name !== expectedName) throw new HelperError('AUTH_INVALID', 'Unexpected Windows asset name')
      selected = asset
    }
  }
  if (!selected) throw new HelperError('AUTH_INVALID', 'Manifest has no Windows portable ZIP asset')
  return selected
}

// ---------------------------------------------------------------------------
// ZIP parser and authenticated extracted-tree verification
// ---------------------------------------------------------------------------

function makeCrcTable() {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index += 1) {
    let value = index
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    }
    table[index] = value >>> 0
  }
  return table
}

const CRC_TABLE = makeCrcTable()

function crc32Update(previous, data) {
  let crc = previous >>> 0
  for (let index = 0; index < data.length; index += 1) {
    crc = (CRC_TABLE[(crc ^ data[index]) & 0xff] ^ (crc >>> 8)) >>> 0
  }
  return crc >>> 0
}

function decodeUtf8Strict(bytes, label) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch (error) {
    throw new HelperError('AUTH_INVALID', `Invalid UTF-8 in ${label}`, { cause: error })
  }
}

function rejectUnsafeZipMode(mode, label) {
  const fileType = mode & 0o170000
  if (fileType === 0o120000) throw new HelperError('AUTH_INVALID', `Symlink ZIP entry is not allowed: ${label}`)
  if (fileType !== 0 && fileType !== 0o100000 && fileType !== 0o040000) {
    throw new HelperError('AUTH_INVALID', `Unsupported special ZIP entry: ${label}`)
  }
}

function readZipCentralDirectory(zipPath) {
  const fd = fs.openSync(zipPath, 'r')
  try {
    const fileSize = fs.fstatSync(fd).size
    if (fileSize < 22) throw new HelperError('AUTH_INVALID', 'ZIP file is too small')
    const tailLength = Math.min(fileSize, 22 + ZIP_MAX_COMMENT)
    const tail = Buffer.allocUnsafe(tailLength)
    fs.readSync(fd, tail, 0, tailLength, fileSize - tailLength)
    let eocdOffset = -1
    for (let index = tail.length - 22; index >= 0; index -= 1) {
      if (tail.readUInt32LE(index) === EOCD_SIGNATURE) {
        const commentLength = tail.readUInt16LE(index + 20)
        if (index + 22 + commentLength === tail.length) {
          eocdOffset = index
          break
        }
      }
    }
    if (eocdOffset < 0) throw new HelperError('AUTH_INVALID', 'ZIP end-of-central-directory record not found')
    const diskNumber = tail.readUInt16LE(eocdOffset + 4)
    const centralDisk = tail.readUInt16LE(eocdOffset + 6)
    const entriesThisDisk = tail.readUInt16LE(eocdOffset + 8)
    const entriesTotal = tail.readUInt16LE(eocdOffset + 10)
    const centralSize = tail.readUInt32LE(eocdOffset + 12)
    const centralOffset = tail.readUInt32LE(eocdOffset + 16)
    if (
      diskNumber !== 0 ||
      centralDisk !== 0 ||
      entriesThisDisk !== entriesTotal ||
      entriesTotal === 0xffff ||
      centralSize === 0xffffffff ||
      centralOffset === 0xffffffff
    ) {
      throw new HelperError('AUTH_INVALID', 'Multi-disk or ZIP64 archives are not supported')
    }
    if (entriesTotal > ZIP_MAX_ENTRIES) throw new HelperError('AUTH_INVALID', 'ZIP contains too many entries')
    if (centralSize > ZIP_MAX_CENTRAL_DIRECTORY_BYTES || centralOffset + centralSize > fileSize) {
      throw new HelperError('AUTH_INVALID', 'ZIP central directory is out of bounds')
    }
    const central = Buffer.allocUnsafe(centralSize)
    fs.readSync(fd, central, 0, centralSize, centralOffset)
    const entries = []
    const seen = new Set()
    let pointer = 0
    let totalUncompressed = 0
    for (let count = 0; count < entriesTotal; count += 1) {
      if (pointer + 46 > central.length || central.readUInt32LE(pointer) !== CENTRAL_DIRECTORY_SIGNATURE) {
        throw new HelperError('AUTH_INVALID', 'Malformed ZIP central directory entry')
      }
      const flags = central.readUInt16LE(pointer + 8)
      const method = central.readUInt16LE(pointer + 10)
      const crc32 = central.readUInt32LE(pointer + 16)
      const compressedSize = central.readUInt32LE(pointer + 20)
      const uncompressedSize = central.readUInt32LE(pointer + 24)
      const nameLength = central.readUInt16LE(pointer + 28)
      const extraLength = central.readUInt16LE(pointer + 30)
      const commentLength = central.readUInt16LE(pointer + 32)
      const diskStart = central.readUInt16LE(pointer + 34)
      const externalAttrs = central.readUInt32LE(pointer + 38)
      const localHeaderOffset = central.readUInt32LE(pointer + 42)
      const next = pointer + 46 + nameLength + extraLength + commentLength
      if (next > central.length) throw new HelperError('AUTH_INVALID', 'Truncated ZIP central directory entry')
      if ((flags & 0x0001) !== 0 || (flags & 0x0040) !== 0) {
        throw new HelperError('AUTH_INVALID', 'Encrypted ZIP entries are not allowed')
      }
      if (diskStart !== 0) throw new HelperError('AUTH_INVALID', 'Multi-disk ZIP entries are not supported')
      if (method !== 0 && method !== 8) throw new HelperError('AUTH_INVALID', 'Unsupported ZIP compression method')
      if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localHeaderOffset === 0xffffffff) {
        throw new HelperError('AUTH_INVALID', 'ZIP64 entries are not supported')
      }
      if (uncompressedSize > ZIP_MAX_FILE_BYTES) throw new HelperError('AUTH_INVALID', 'ZIP entry is too large')
      const rawName = decodeUtf8Strict(central.subarray(pointer + 46, pointer + 46 + nameLength), 'ZIP name')
      const unixMode = (externalAttrs >>> 16) & 0xffff
      rejectUnsafeZipMode(unixMode, rawName)
      const isDirectory = rawName.endsWith('/') || (unixMode & 0o170000) === 0o040000
      const relativePath = validateRelativePath(isDirectory ? rawName.slice(0, -1) : rawName)
      const folded = relativePath.toLowerCase()
      if (seen.has(folded)) throw new HelperError('AUTH_INVALID', `Duplicate ZIP path: ${relativePath}`)
      seen.add(folded)
      if (isDirectory && uncompressedSize !== 0) {
        throw new HelperError('AUTH_INVALID', `Directory ZIP entry has content: ${relativePath}`)
      }
      totalUncompressed += uncompressedSize
      if (totalUncompressed > ZIP_MAX_TOTAL_BYTES) throw new HelperError('AUTH_INVALID', 'ZIP is too large')
      entries.push({
        rawName,
        relativePath,
        isDirectory,
        compressionMethod: method,
        crc32,
        compressedSize,
        uncompressedSize,
        localHeaderOffset
      })
      pointer = next
    }
    return { entries, centralDirectoryOffset: centralOffset }
  } finally {
    fs.closeSync(fd)
  }
}

function readZipLocalDataStart(fd, entry) {
  const header = Buffer.alloc(30)
  const bytesRead = fs.readSync(fd, header, 0, 30, entry.localHeaderOffset)
  if (bytesRead !== 30 || header.readUInt32LE(0) !== LOCAL_FILE_HEADER_SIGNATURE) {
    throw new HelperError('AUTH_INVALID', `Missing local ZIP header for ${entry.relativePath}`)
  }
  const flags = header.readUInt16LE(6)
  if ((flags & 0x0001) !== 0 || (flags & 0x0040) !== 0) {
    throw new HelperError('AUTH_INVALID', `Encrypted local ZIP header for ${entry.relativePath}`)
  }
  if (header.readUInt16LE(8) !== entry.compressionMethod) {
    throw new HelperError('AUTH_INVALID', `Mismatched ZIP compression method for ${entry.relativePath}`)
  }
  const nameLength = header.readUInt16LE(26)
  const extraLength = header.readUInt16LE(28)
  const name = Buffer.allocUnsafe(nameLength)
  fs.readSync(fd, name, 0, nameLength, entry.localHeaderOffset + 30)
  if (name.toString('utf8') !== entry.rawName) {
    throw new HelperError('AUTH_INVALID', `Local ZIP name mismatch for ${entry.relativePath}`)
  }
  return entry.localHeaderOffset + 30 + nameLength + extraLength
}

async function hashZipEntry(zipPath, fd, entry, centralOffset, fileSize) {
  const prefix = `${entry.relativePath}:`
  const dataStart = readZipLocalDataStart(fd, entry)
  const dataEnd = dataStart + entry.compressedSize
  if (dataEnd > fileSize || dataStart > centralOffset) {
    throw new HelperError('AUTH_INVALID', `ZIP entry data out of bounds (${prefix.slice(0, 200)})`)
  }
  const hash = crypto.createHash('sha256')
  let bytes = 0
  let crc = 0xffffffff
  const consume = (chunk) => {
    bytes += chunk.length
    if (bytes > entry.uncompressedSize) {
      throw new HelperError('AUTH_INVALID', `ZIP entry expands beyond declared size (${prefix.slice(0, 200)})`)
    }
    crc = crc32Update(crc, chunk)
    hash.update(chunk)
  }
  if (entry.compressionMethod === 0) {
    if (entry.compressedSize !== entry.uncompressedSize) {
      throw new HelperError('AUTH_INVALID', 'Stored ZIP entry size mismatch')
    }
    if (entry.compressedSize > 0) {
      const buffer = Buffer.allocUnsafe(1024 * 1024)
      let position = dataStart
      while (position < dataEnd) {
        const toRead = Math.min(buffer.length, dataEnd - position)
        const read = fs.readSync(fd, buffer, 0, toRead, position)
        if (read <= 0) throw new HelperError('AUTH_INVALID', 'Unexpected EOF in ZIP')
        consume(buffer.subarray(0, read))
        position += read
      }
    }
  } else if (entry.compressedSize === 0) {
    if (entry.uncompressedSize !== 0 || entry.crc32 >>> 0 !== 0) {
      throw new HelperError('AUTH_INVALID', 'Empty deflate entry is invalid')
    }
  } else {
    const source = fs.createReadStream(zipPath, { start: dataStart, end: dataEnd - 1, autoClose: true })
    const inflate = zlib.createInflateRaw()
    source.on('error', (error) => inflate.destroy(error))
    source.pipe(inflate)
    try {
      for await (const chunk of inflate) {
        consume(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
      }
    } catch (error) {
      if (error instanceof HelperError) throw error
      throw new HelperError('AUTH_INVALID', `Failed to decompress ZIP entry (${prefix.slice(0, 200)})`, {
        cause: error
      })
    }
  }
  if (bytes !== entry.uncompressedSize) throw new HelperError('AUTH_INVALID', 'ZIP entry size mismatch')
  if ((crc ^ 0xffffffff) >>> 0 !== entry.crc32 >>> 0) throw new HelperError('AUTH_INVALID', 'ZIP entry CRC-32 mismatch')
  return hash.digest('hex')
}

function listFilesNoLinks(root) {
  const rootStats = lstatOrNull(root)
  if (!rootStats) throw new HelperError('AUTH_INVALID', 'Extracted tree is missing')
  if (rootStats.isSymbolicLink() || !rootStats.isDirectory()) {
    throw new HelperError('AUTH_INVALID', 'Extracted tree is not a real directory')
  }
  const files = new Map()
  const visit = (directory, prefix) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name)
      const stats = fs.lstatSync(full)
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name
      if (stats.isSymbolicLink()) throw new HelperError('AUTH_INVALID', `Symlink inside extracted tree: ${relative}`)
      if (stats.isDirectory()) {
        visit(full, relative)
      } else if (stats.isFile()) {
        if (stats.nlink > 1) throw new HelperError('AUTH_INVALID', `Hardlink inside extracted tree: ${relative}`)
        validateRelativePath(relative)
        files.set(relative, stats)
      } else {
        throw new HelperError('AUTH_INVALID', `Special file inside extracted tree: ${relative}`)
      }
    }
  }
  visit(path.resolve(root), '')
  return files
}

async function verifyZipExtractedTree(zipPath, extractedDir) {
  const directory = readZipCentralDirectory(zipPath)
  const zipFiles = new Map()
  for (const entry of directory.entries) {
    if (!entry.isDirectory) zipFiles.set(entry.relativePath, entry)
  }
  const treeFiles = listFilesNoLinks(extractedDir)
  if (treeFiles.size !== zipFiles.size) {
    throw new HelperError(
      'AUTH_INVALID',
      `Extracted tree file count ${treeFiles.size} differs from authenticated ZIP ${zipFiles.size}`
    )
  }
  for (const relative of treeFiles.keys()) {
    if (!zipFiles.has(relative)) throw new HelperError('AUTH_INVALID', `Unlisted file in extracted tree: ${relative}`)
  }
  const fd = fs.openSync(zipPath, 'r')
  const inventory = new Map()
  try {
    const fileSize = fs.fstatSync(fd).size
    for (const [relative, entry] of zipFiles) {
      const expectedHash = await hashZipEntry(zipPath, fd, entry, directory.centralDirectoryOffset, fileSize)
      const target = path.join(path.resolve(extractedDir), ...relative.split('/'))
      const stats = fs.lstatSync(target)
      if (!stats.isFile() || stats.isSymbolicLink() || stats.nlink > 1) {
        throw new HelperError('AUTH_INVALID', `Unsafe extracted file: ${relative}`)
      }
      if (stats.size !== entry.uncompressedSize || sha256File(target) !== expectedHash) {
        throw new HelperError('AUTH_INVALID', `Extracted file does not match authenticated ZIP: ${relative}`)
      }
      inventory.set(relative, expectedHash)
    }
  } finally {
    fs.closeSync(fd)
  }
  return inventory
}

async function authenticateStagedRelease(paths, transaction, options) {
  const authority = normalizeAuthority(options && options.authority)
  const transactionId = safeTransactionId(transaction.transactionId)
  const stagingDir = assertSafeComponentPath(paths.root, `chatsy-data/updates/staging/${transactionId}`, {
    code: 'AUTH_INVALID'
  })
  assertRealDirectory(stagingDir, 'AUTH_INVALID')
  const authorityDir = path.join(stagingDir, 'authority')
  const downloadDir = path.join(stagingDir, 'download')
  const extractedDir = path.join(stagingDir, 'extracted')
  for (const directory of [authorityDir, downloadDir, extractedDir]) {
    const stats = lstatOrNull(directory)
    if (!stats || stats.isSymbolicLink() || !stats.isDirectory()) {
      throw new HelperError('AUTH_INVALID', 'Staging authority/download/extracted directory is missing or unsafe')
    }
  }
  const nowMs = options && options.now instanceof Date ? options.now.getTime() : Date.now()
  const stateInfo = readUpdaterStateForHelper(paths)
  if (stateInfo.status !== 'ok') {
    throw new HelperError('AUTH_INVALID', 'Updater anti-replay state is missing or corrupt during install')
  }
  assertClockNotRolledBackForHelper(stateInfo.state, nowMs)

  // ZCU-02: Verify threshold-signed (2-of-3) offline root policy BEFORE trusting
  // any descriptor, manifest, artifact, or checksum signature.
  const rootPolicyBytes = readFileNoLinks(path.join(authorityDir, 'root-policy.json'), 256 * 1024)
  const rootPolicySigBytes = readFileNoLinks(path.join(authorityDir, 'root-policy.json.sig.json'), 64 * 1024)
  const verifiedRoot = verifyRootPolicyForHelper(rootPolicyBytes, rootPolicySigBytes, authority, stateInfo.state, nowMs)
  const effectiveAuthority = verifiedRoot.delegatedAuthority
  if (Object.keys(effectiveAuthority.publicKeys).length === 0) {
    throw new HelperError('AUTH_INVALID', 'Verified root policy delegates no active release public keys')
  }

  const descriptorBytes = readFileNoLinks(path.join(authorityDir, 'descriptor.json'), 256 * 1024)
  const descriptorSigBytes = readFileNoLinks(path.join(authorityDir, 'descriptor.sig.json'), 64 * 1024)
  const manifestBytes = readFileNoLinks(path.join(authorityDir, 'manifest.json'), 1024 * 1024)
  const manifestSigBytes = readFileNoLinks(path.join(authorityDir, 'manifest.sig.json'), 64 * 1024)

  let descriptorRaw
  let manifestRaw
  try {
    descriptorRaw = JSON.parse(descriptorBytes.toString('utf8'))
  } catch (error) {
    throw new HelperError('AUTH_INVALID', 'Descriptor is not valid JSON', { cause: error })
  }
  if (!isPlainObject(descriptorRaw) || typeof descriptorRaw.channel !== 'string') {
    throw new HelperError('AUTH_INVALID', 'Descriptor channel is missing')
  }
  const descriptorFileName = `chatsy-channel-${descriptorRaw.channel}.json`
  const expectedRole = descriptorRaw.channel === 'dev' ? 'dev-internal' : 'prod-primary'
  const descriptorKeyId = verifyDetachedEd25519Signature(
    descriptorBytes,
    descriptorFileName,
    descriptorSigBytes,
    effectiveAuthority
  )
  assertKeyRoleForHelper(descriptorKeyId, expectedRole, descriptorRaw.channel, effectiveAuthority)
  const descriptor = validateDescriptorForHelper(descriptorRaw)
  const manifestDigest = sha256Buffer(manifestBytes)
  if (manifestDigest !== descriptor.manifestSha256) {
    throw new HelperError('AUTH_INVALID', 'Manifest SHA-256 does not match descriptor manifestSha256')
  }
  if (Date.parse(descriptor.expires) < nowMs) {
    throw new HelperError('AUTH_INVALID', `Descriptor expired at ${descriptor.expires}`)
  }
  const manifestKeyId = verifyDetachedEd25519Signature(
    manifestBytes,
    descriptor.manifestFile,
    manifestSigBytes,
    effectiveAuthority
  )
  assertKeyRoleForHelper(manifestKeyId, expectedRole, descriptor.channel, effectiveAuthority)
  try {
    manifestRaw = JSON.parse(manifestBytes.toString('utf8'))
  } catch (error) {
    throw new HelperError('AUTH_INVALID', 'Manifest is not valid JSON', { cause: error })
  }
  const asset = validateManifestForHelper(manifestRaw, descriptor)
  // Reject signature.type "none" on Stable and v2 manifests (ZCU-01).
  if (asset.signature.type === 'none') {
    throw new HelperError('AUTH_INVALID', 'Release signature type "none" is forbidden on v2 releases')
  }
  // Enforce compiled per-channel Authenticode policy on v2 (ZCU-01).
  const compiledPolicy = effectiveAuthority.channelPolicies[manifestRaw.channel] || 'require-valid-authenticode'
  if (
    manifestRaw.channel === 'stable' &&
    compiledPolicy === 'require-valid-authenticode' &&
    asset.signature.authenticodeStatus !== 'valid'
  ) {
    throw new HelperError(
      'AUTH_INVALID',
      'Stable release requires Valid Authenticode under compiled require-valid-authenticode policy'
    )
  }

  if (!parseVersion(transaction.fromVersion) || !parseVersion(transaction.toVersion)) {
    throw new HelperError('AUTH_INVALID', 'Journal versions are invalid')
  }
  if (!UPDATE_CHANNELS.has(transaction.channel)) throw new HelperError('AUTH_INVALID', 'Journal channel is invalid')
  if (
    transaction.toVersion !== manifestRaw.version ||
    transaction.channel !== manifestRaw.channel ||
    transaction.artifactName !== asset.name ||
    transaction.artifactSize !== asset.size ||
    transaction.artifactSha256 !== asset.sha256 ||
    transaction.artifactSha512 !== asset.sha512
  ) {
    throw new HelperError('AUTH_INVALID', 'Journal does not match the signed release manifest')
  }
  if (transaction.manifestSha256 !== sha256Buffer(manifestBytes)) {
    throw new HelperError('AUTH_INVALID', 'Journal manifestSha256 does not match authenticated manifest bytes')
  }
  if (transaction.descriptorSha256 !== sha256Buffer(descriptorBytes)) {
    throw new HelperError('AUTH_INVALID', 'Journal descriptorSha256 does not match authenticated descriptor bytes')
  }
  if (transaction.descriptorSequence !== undefined && transaction.descriptorSequence !== descriptor.sequence) {
    throw new HelperError('AUTH_INVALID', 'Journal descriptorSequence does not match authenticated descriptor sequence')
  }
  if (descriptor.minimumUpdaterVersion !== undefined) {
    if (compareVersions(transaction.fromVersion, descriptor.minimumUpdaterVersion) < 0) {
      throw new HelperError('AUTH_INVALID', 'Installed updater is older than descriptor minimumUpdaterVersion')
    }
  }
  if (transaction.manifestKeyId && transaction.manifestKeyId !== JSON.parse(manifestSigBytes.toString('utf8')).keyId) {
    throw new HelperError('AUTH_INVALID', 'Journal manifestKeyId does not match signature envelope')
  }
  if (
    transaction.descriptorKeyId &&
    transaction.descriptorKeyId !== JSON.parse(descriptorSigBytes.toString('utf8')).keyId
  ) {
    throw new HelperError('AUTH_INVALID', 'Journal descriptorKeyId does not match signature envelope')
  }
  if (stateInfo.state.currentVersion !== transaction.fromVersion) {
    throw new HelperError('AUTH_INVALID', 'Journal fromVersion does not match durable installation state')
  }
  if (compareVersions(transaction.toVersion, stateInfo.state.maxHealthyVersion) <= 0) {
    throw new HelperError('AUTH_INVALID', 'Candidate is not newer than the confirmed healthy watermark')
  }
  const prevSeq =
    isPlainObject(stateInfo.state.maxChannelSequence) &&
    Number.isInteger(stateInfo.state.maxChannelSequence[transaction.channel])
      ? stateInfo.state.maxChannelSequence[transaction.channel]
      : undefined
  if (prevSeq !== undefined && descriptor.sequence <= prevSeq) {
    throw new HelperError('AUTH_INVALID', 'Descriptor sequence is not greater than persisted channel sequence')
  }
  const revokedVersions = new Set([
    ...(Array.isArray(stateInfo.state.revokedVersions) ? stateInfo.state.revokedVersions : []),
    ...verifiedRoot.policy.revokedVersions.filter((v) => typeof v === 'string'),
    ...(Array.isArray(descriptor.revokedVersions) ? descriptor.revokedVersions : [])
  ])
  if (revokedVersions.has(transaction.toVersion)) {
    throw new HelperError('AUTH_INVALID', `Release version ${transaction.toVersion} is revoked`)
  }

  const artifactPath = path.join(downloadDir, asset.name)
  const artifactStats = lstatOrNull(artifactPath)
  if (!artifactStats || artifactStats.isSymbolicLink() || !artifactStats.isFile() || artifactStats.nlink > 1) {
    throw new HelperError('AUTH_INVALID', 'Staged artifact is missing or not an unlinked regular file')
  }
  if (artifactStats.size !== asset.size) throw new HelperError('AUTH_INVALID', 'Staged artifact size mismatch')
  if (hashFileHex(artifactPath, 'sha256') !== asset.sha256) {
    throw new HelperError('AUTH_INVALID', 'Staged artifact SHA-256 mismatch')
  }
  if (hashFileHex(artifactPath, 'sha512') !== asset.sha512) {
    throw new HelperError('AUTH_INVALID', 'Staged artifact SHA-512 mismatch')
  }

  // CC-01: direct detached Ed25519 signature over the exact ZIP bytes (mandatory for v2).
  const artifactSigPath = path.join(authorityDir, 'artifact.sig.json')
  const artifactSigBytes = readFileNoLinks(artifactSigPath, 64 * 1024)
  const artifactBytes = fs.readFileSync(artifactPath)
  const artifactKeyId = verifyDetachedEd25519Signature(artifactBytes, asset.name, artifactSigBytes, effectiveAuthority)
  assertKeyRoleForHelper(artifactKeyId, expectedRole, manifestRaw.channel, effectiveAuthority)

  const inventory = await verifyZipExtractedTree(artifactPath, extractedDir)

  // CC-02 / ZCU-10: verify every normative critical file in extractedDir.
  for (const entry of manifestRaw.criticalFiles) {
    const target = path.join(extractedDir, ...entry.path.split('/'))
    const stats = lstatOrNull(target)
    if (!stats || stats.isSymbolicLink() || !stats.isFile() || stats.nlink > 1) {
      throw new HelperError('AUTH_INVALID', `Critical file missing or unsafe: ${entry.path}`)
    }
    if (stats.size !== entry.size || sha256File(target) !== entry.sha256) {
      throw new HelperError('AUTH_INVALID', `Critical file mismatch: ${entry.path}`)
    }
  }
  // CC-02: detached Ed25519 signature over SHA256SUMS.txt (mandatory for v2).
  const checksumsSigBytes = readFileNoLinks(path.join(authorityDir, 'checksums.sig.json'), 64 * 1024)
  const checksumsBytes = fs.readFileSync(path.join(extractedDir, 'SHA256SUMS.txt'))
  const csKeyId = verifyDetachedEd25519Signature(
    checksumsBytes,
    'SHA256SUMS.txt',
    checksumsSigBytes,
    effectiveAuthority
  )
  assertKeyRoleForHelper(csKeyId, expectedRole, manifestRaw.channel, effectiveAuthority)

  // F24-01 / ZCU-03: verify candidate installed-release.json anchor before swap.
  const installedReleaseBytes = readFileNoLinks(path.join(authorityDir, 'installed-release.json'), 256 * 1024)
  const installedReleaseSigBytes = readFileNoLinks(
    path.join(authorityDir, 'installed-release.json.sig.json'),
    64 * 1024
  )
  verifyInstalledReleaseAnchorForHelper(
    installedReleaseBytes,
    installedReleaseSigBytes,
    manifestRaw,
    manifestBytes,
    asset,
    effectiveAuthority,
    expectedRole
  )

  return {
    authority: effectiveAuthority,
    rootPolicy: verifiedRoot.policy,
    rootPolicyBytes,
    rootPolicySigBytes,
    installedReleaseBytes,
    installedReleaseSigBytes,
    descriptor,
    manifest: manifestRaw,
    asset,
    inventory,
    artifactPath,
    stagingDir,
    extractedDir
  }
}

function verifyInstalledReleaseAnchorForHelper(
  anchorBytes,
  anchorSigBytes,
  manifestRaw,
  manifestBytes,
  asset,
  effectiveAuthority,
  expectedRole
) {
  const anchorKeyId = verifyDetachedEd25519Signature(
    anchorBytes,
    'installed-release.json',
    anchorSigBytes,
    effectiveAuthority
  )
  assertKeyRoleForHelper(anchorKeyId, expectedRole, manifestRaw.channel, effectiveAuthority)
  let anchor
  try {
    anchor = JSON.parse(anchorBytes.toString('utf8'))
  } catch (error) {
    throw new HelperError('AUTH_INVALID', 'Candidate installed-release.json is not valid JSON', { cause: error })
  }
  assertExactKeys(
    anchor,
    [
      'schemaVersion',
      'product',
      'version',
      'channel',
      'manifestSha256',
      'artifactSha256',
      'criticalFiles',
      'installedAt'
    ],
    [],
    'installed-release anchor'
  )
  if (anchor.schemaVersion !== 1 || anchor.product !== 'CHATSY STUDIO') {
    throw new HelperError('AUTH_INVALID', 'Unsupported installed-release.json schema or product')
  }
  if (anchor.version !== manifestRaw.version || anchor.channel !== manifestRaw.channel) {
    throw new HelperError('AUTH_INVALID', 'Candidate anchor version/channel does not match manifest')
  }
  if (anchor.manifestSha256 !== sha256Buffer(manifestBytes)) {
    throw new HelperError('AUTH_INVALID', 'Candidate anchor manifestSha256 does not match manifest bytes')
  }
  if (anchor.artifactSha256 !== asset.sha256) {
    throw new HelperError('AUTH_INVALID', 'Candidate anchor artifactSha256 does not match manifest asset')
  }
  if (typeof anchor.installedAt !== 'string' || !ISO_UTC_PATTERN.test(anchor.installedAt)) {
    throw new HelperError('AUTH_INVALID', 'Candidate anchor installedAt is invalid')
  }
  validateCriticalFilesForHelper(anchor.criticalFiles)
  for (const entry of anchor.criticalFiles) {
    const manifestEntry = manifestRaw.criticalFiles.find((item) => item.path === entry.path)
    if (!manifestEntry || manifestEntry.sha256 !== entry.sha256 || manifestEntry.size !== entry.size) {
      throw new HelperError('AUTH_INVALID', `Candidate anchor critical file mismatch: ${entry.path}`)
    }
  }
  return anchor
}

function readRootVersionFromFileOrNull(filePath) {
  try {
    const stats = lstatOrNull(filePath)
    if (!stats || stats.isSymbolicLink() || !stats.isFile() || stats.nlink > 1) return null
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    return Number.isSafeInteger(parsed.rootVersion) && parsed.rootVersion > 0 ? parsed.rootVersion : null
  } catch {
    return null
  }
}

function snapshotPreviousAuthority(paths, rollbackDir) {
  const prevDir = path.join(rollbackDir, 'authority-prev')
  assertSafeDirectory(prevDir)
  const files = [
    ['installed-release.json', paths.installedReleaseFile],
    ['installed-release.json.sig.json', paths.installedReleaseSigFile],
    ['root-policy.json', paths.rootPolicyFile],
    ['root-policy.json.sig.json', paths.rootPolicySigFile]
  ]
  const entries = []
  for (const [name, source] of files) {
    const stats = lstatOrNull(source)
    if (!stats || stats.isSymbolicLink() || !stats.isFile() || stats.nlink > 1) continue
    const bytes = fs.readFileSync(source)
    const dest = path.join(prevDir, name)
    atomicWriteFile(dest, bytes, 0o600)
    entries.push({ name, sha256: sha256Buffer(bytes), size: bytes.length })
  }
  const rootVersion = readRootVersionFromFileOrNull(paths.rootPolicyFile)
  atomicWriteJson(path.join(prevDir, 'prev-authority-snapshot.json'), {
    schemaVersion: SCHEMA_VERSION,
    ...(rootVersion !== null ? { rootVersion } : {}),
    entries
  })
}

function rotateInstalledAuthorityOnCommit(paths, transaction, authenticated, options) {
  let resolvedAuth = authenticated
  let installedReleaseBytes = resolvedAuth && resolvedAuth.installedReleaseBytes
  let installedReleaseSigBytes = resolvedAuth && resolvedAuth.installedReleaseSigBytes
  let rootPolicyBytes = resolvedAuth && resolvedAuth.rootPolicyBytes
  let rootPolicySigBytes = resolvedAuth && resolvedAuth.rootPolicySigBytes
  let nextRootVersion =
    resolvedAuth && resolvedAuth.rootPolicy && Number.isSafeInteger(resolvedAuth.rootPolicy.rootVersion)
      ? resolvedAuth.rootPolicy.rootVersion
      : null

  if (!installedReleaseBytes || !installedReleaseSigBytes || !rootPolicyBytes || !rootPolicySigBytes) {
    // Recovery commit path (runRecover): load staged authority from disk and
    // cryptographically verify root 2-of-3 + delegated anchor signature before rotation.
    const authorityDir = path.join(paths.stagingDir, safeTransactionId(transaction.transactionId), 'authority')
    const authority = normalizeAuthority(options && options.authority)
    const nowMs = options && options.now instanceof Date ? options.now.getTime() : Date.now()
    const stateInfo = readUpdaterStateForHelper(paths)
    rootPolicyBytes = readFileNoLinks(path.join(authorityDir, 'root-policy.json'), 256 * 1024)
    rootPolicySigBytes = readFileNoLinks(path.join(authorityDir, 'root-policy.json.sig.json'), 64 * 1024)
    const verifiedRoot = verifyRootPolicyForHelper(
      rootPolicyBytes,
      rootPolicySigBytes,
      authority,
      stateInfo.status === 'ok' ? stateInfo.state : null,
      nowMs
    )
    const effectiveAuthority = verifiedRoot.delegatedAuthority
    const manifestBytes = readFileNoLinks(path.join(authorityDir, 'manifest.json'), 1024 * 1024)
    const manifestRaw = JSON.parse(manifestBytes.toString('utf8'))
    const descriptorBytes = readFileNoLinks(path.join(authorityDir, 'descriptor.json'), 256 * 1024)
    const descriptor = JSON.parse(descriptorBytes.toString('utf8'))
    const expectedRole = transaction.channel === 'dev' ? 'dev-internal' : 'prod-primary'
    const asset = validateManifestForHelper(manifestRaw, descriptor)
    installedReleaseBytes = readFileNoLinks(path.join(authorityDir, 'installed-release.json'), 256 * 1024)
    installedReleaseSigBytes = readFileNoLinks(path.join(authorityDir, 'installed-release.json.sig.json'), 64 * 1024)
    const anchor = verifyInstalledReleaseAnchorForHelper(
      installedReleaseBytes,
      installedReleaseSigBytes,
      manifestRaw,
      manifestBytes,
      asset,
      effectiveAuthority,
      expectedRole
    )
    if (
      anchor.version !== transaction.toVersion ||
      anchor.channel !== transaction.channel ||
      anchor.manifestSha256 !== transaction.manifestSha256 ||
      anchor.artifactSha256 !== transaction.artifactSha256
    ) {
      throw new HelperError('AUTH_INVALID', 'Recovery anchor does not match committed transaction')
    }
    nextRootVersion = verifiedRoot.policy.rootVersion
    resolvedAuth = {
      authority: effectiveAuthority,
      rootPolicy: verifiedRoot.policy,
      descriptor,
      rootPolicyBytes,
      rootPolicySigBytes,
      installedReleaseBytes,
      installedReleaseSigBytes
    }
  }

  assertSafeDirectory(paths.updatesDir)
  // Never downgrade root-policy.json during commit.
  const currentRootVersion = readRootVersionFromFileOrNull(paths.rootPolicyFile)
  if (nextRootVersion !== null && (currentRootVersion === null || nextRootVersion >= currentRootVersion)) {
    atomicWriteFile(paths.rootPolicyFile, rootPolicyBytes, 0o600)
    atomicWriteFile(paths.rootPolicySigFile, rootPolicySigBytes, 0o600)
    if (
      sha256File(paths.rootPolicyFile) !== sha256Buffer(rootPolicyBytes) ||
      sha256File(paths.rootPolicySigFile) !== sha256Buffer(rootPolicySigBytes)
    ) {
      throw new HelperError('HELPER_FAILED', 'Rotated root policy failed post-write integrity verification')
    }
  }
  atomicWriteFile(paths.installedReleaseFile, installedReleaseBytes, 0o600)
  atomicWriteFile(paths.installedReleaseSigFile, installedReleaseSigBytes, 0o600)
  if (
    sha256File(paths.installedReleaseFile) !== sha256Buffer(installedReleaseBytes) ||
    sha256File(paths.installedReleaseSigFile) !== sha256Buffer(installedReleaseSigBytes)
  ) {
    throw new HelperError('HELPER_FAILED', 'Rotated installed-release anchor failed post-write integrity verification')
  }
  return resolvedAuth
}

function restorePreviousAuthorityOnRollback(paths, rollbackDir) {
  const prevDir = path.join(rollbackDir, 'authority-prev')
  const snapshotPath = path.join(prevDir, 'prev-authority-snapshot.json')
  const snapshot = readJsonOrNull(snapshotPath)
  if (!snapshot || !Array.isArray(snapshot.entries)) return

  const byName = new Map()
  for (const entry of snapshot.entries) {
    if (entry && typeof entry.name === 'string' && typeof entry.sha256 === 'string') {
      byName.set(entry.name, entry)
    }
  }
  const restoreOne = (name, dest) => {
    const entry = byName.get(name)
    if (!entry) return
    const src = path.join(prevDir, name)
    const bytes = readFileNoLinks(src, 256 * 1024, 'RECOVERY_REQUIRED')
    if (sha256Buffer(bytes) !== entry.sha256) {
      throw new HelperError('RECOVERY_REQUIRED', `Previous authority backup corrupted: ${name}`)
    }
    atomicWriteFile(dest, bytes, 0o600)
    if (sha256File(dest) !== entry.sha256) {
      throw new HelperError('RECOVERY_REQUIRED', `Restored authority file failed verification: ${name}`)
    }
  }

  // Always restore the previous release anchor so it matches the restored app tree.
  restoreOne('installed-release.json', paths.installedReleaseFile)
  restoreOne('installed-release.json.sig.json', paths.installedReleaseSigFile)

  // NEVER downgrade root-policy.json if on-disk rootVersion is newer than snapshot.
  const currentRootVersion = readRootVersionFromFileOrNull(paths.rootPolicyFile)
  const snapshotRootVersion = Number.isSafeInteger(snapshot.rootVersion) ? snapshot.rootVersion : null
  if (snapshotRootVersion !== null && (currentRootVersion === null || currentRootVersion <= snapshotRootVersion)) {
    restoreOne('root-policy.json', paths.rootPolicyFile)
    restoreOne('root-policy.json.sig.json', paths.rootPolicySigFile)
  }
}

// ---------------------------------------------------------------------------
// Application inventory and tree checks
// ---------------------------------------------------------------------------

function readInventory(directory) {
  const checksumPath = path.join(directory, 'SHA256SUMS.txt')
  const stats = lstatOrNull(checksumPath)
  if (!stats || !stats.isFile() || stats.isSymbolicLink() || stats.nlink > 1 || stats.size === 0) {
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
    if (relative === 'SHA256SUMS.txt') throw new HelperError('APP_INVENTORY_INVALID', 'Inventory lists itself')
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
    if (stats.nlink > 1) {
      throw new HelperError('APP_TREE_MODIFIED', `Inventory file has unauthorized hardlinks (${phase})`)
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
    if (inventory.has(validateRelativePath(entry.relative))) {
      throw new HelperError('TRANSACTION_INVALID', 'Duplicate inventory snapshot entry')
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

function ensureDirectoryNoSymlink(root, relative) {
  const validated = validateRelativePath(relative)
  return assertSafeComponentPath(root, validated, { createDirs: true, code: 'RECOVERY_REQUIRED' })
}

// ---------------------------------------------------------------------------
// Full verified backup and complete rollback restoration
// ---------------------------------------------------------------------------

function backupDirectoryName(transaction) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  return `${transaction.fromVersion}-to-${transaction.toVersion}-${stamp}`
}

function backupPathIsAllowed(relative) {
  return /^chatsy-data\/backups\/pre-update\/[^/]+$/.test(relative)
}

function createDataBackup(root, transaction, options) {
  const paths = updaterPaths(root)
  assertRealDirectory(paths.dataRoot, 'BACKUP_FAILED')
  const destRel = path.posix.join('chatsy-data', 'backups', 'pre-update', backupDirectoryName(transaction))
  validateRelativePath(destRel)
  const destAbs = resolveUnderRoot(paths.root, destRel)
  if (lstatOrNull(destAbs)) throw new HelperError('BACKUP_FAILED', 'Backup destination already exists')
  assertSafeDirectory(destAbs)
  const entries = []
  const directories = []
  const sqliteFiles = []
  let totalBytes = 0
  let filesInProgress = 0
  const visitDirectory = (directoryAbs, relativePrefix) => {
    const stats = fs.lstatSync(directoryAbs)
    if (stats.isSymbolicLink()) throw new HelperError('BACKUP_FAILED', 'Symlink found inside data directory')
    if (!stats.isDirectory()) throw new HelperError('BACKUP_FAILED', 'Expected data directory')
    for (const entry of fs
      .readdirSync(directoryAbs, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name))) {
      if (!relativePrefix && BACKUP_EXCLUDED_SET.has(entry.name)) continue
      const full = path.join(directoryAbs, entry.name)
      const entryStats = fs.lstatSync(full)
      const relative = relativePrefix ? `${relativePrefix}/${entry.name}` : entry.name
      validateRelativePath(relative)
      if (entryStats.isSymbolicLink()) {
        throw new HelperError('BACKUP_FAILED', 'Symlink found inside data tree')
      }
      if (entryStats.isDirectory()) {
        const targetDir = assertSafeComponentPath(destAbs, relative, { createDirs: true, code: 'BACKUP_FAILED' })
        directories.push({
          relative,
          mode: modeOf(entryStats),
          mtimeMs: entryStats.mtimeMs
        })
        visitDirectory(full, relative)
        applyMetadata(targetDir, modeOf(entryStats), entryStats.mtimeMs)
      } else if (entryStats.isFile()) {
        if (entryStats.nlink > 1) {
          throw new HelperError('BACKUP_FAILED', 'Hardlinked file found inside data tree')
        }
        const target = ensureParentDirectoriesNoSymlink(destAbs, relative)
        const copied = copyFileVerified(full, target, {
          size: entryStats.size,
          mode: modeOf(entryStats),
          mtimeMs: entryStats.mtimeMs
        })
        entries.push({
          relative,
          size: copied.size,
          sha256: copied.sha256,
          mode: modeOf(entryStats),
          mtimeMs: entryStats.mtimeMs
        })
        totalBytes += copied.size
        if (/\.(?:sqlite|sqlite3|db)$/i.test(entry.name)) sqliteFiles.push(relative)
        filesInProgress += 1
        maybeHit(options, 'backup-mid')
      } else {
        throw new HelperError('BACKUP_FAILED', 'Special file found inside data tree')
      }
    }
  }
  visitDirectory(paths.dataRoot, '')
  const manifest = {
    schemaVersion: BACKUP_MANIFEST_SCHEMA_VERSION,
    transactionId: safeTransactionId(transaction.transactionId),
    fromVersion: transaction.fromVersion,
    toVersion: transaction.toVersion,
    createdAt: nowIso(),
    platform: process.platform,
    complete: true,
    exclusions: [...BACKUP_EXCLUDED_TOP_LEVEL],
    directories,
    entries,
    sqliteFiles,
    summary: {
      files: entries.length,
      directories: directories.length,
      bytes: totalBytes
    }
  }
  maybeHit(options, 'backup-before-manifest')
  const manifestPath = path.join(destAbs, 'backup-manifest.json')
  atomicWriteJson(manifestPath, manifest)
  const manifestSha256 = sha256File(manifestPath)
  const verified = verifyDataBackup(root, destRel, { transaction, expectedManifestSha256: manifestSha256 })
  maybeHit(options, 'backup-complete')
  appendHelperLog(paths, 'backup-created', {
    transactionId: transaction.transactionId,
    files: verified.entries.length,
    directories: verified.directories.length,
    bytes: totalBytes,
    filesInProgress
  })
  return {
    backupPath: destRel,
    backupAbs: destAbs,
    manifestSha256,
    files: verified.entries.length,
    directories: verified.directories.length,
    bytes: totalBytes
  }
}

function verifyDataBackup(root, backupRelativePath, options) {
  const paths = updaterPaths(root)
  const relative = validateRelativePath(backupRelativePath)
  if (!backupPathIsAllowed(relative))
    throw new HelperError('BACKUP_INVALID', 'Backup path is outside pre-update backups')
  const backupAbs = resolveUnderRoot(paths.root, relative)
  const backupStats = lstatOrNull(backupAbs)
  if (!backupStats || backupStats.isSymbolicLink() || !backupStats.isDirectory()) {
    throw new HelperError('BACKUP_INVALID', 'Backup directory is missing or unsafe')
  }
  const manifestPath = path.join(backupAbs, 'backup-manifest.json')
  const manifestBytes = readFileNoLinks(manifestPath, 64 * 1024 * 1024, 'BACKUP_INVALID')
  if (options && options.expectedManifestSha256 && sha256Buffer(manifestBytes) !== options.expectedManifestSha256) {
    throw new HelperError('BACKUP_INVALID', 'Backup manifest SHA-256 mismatch')
  }
  let manifest
  try {
    manifest = JSON.parse(manifestBytes.toString('utf8'))
  } catch (error) {
    throw new HelperError('BACKUP_INVALID', 'Backup manifest is not valid JSON', { cause: error })
  }
  if (
    !isPlainObject(manifest) ||
    manifest.schemaVersion !== BACKUP_MANIFEST_SCHEMA_VERSION ||
    manifest.complete !== true ||
    !Array.isArray(manifest.entries) ||
    !Array.isArray(manifest.directories)
  ) {
    throw new HelperError('BACKUP_INVALID', 'Backup manifest is missing, incomplete or incompatible')
  }
  if (
    !Array.isArray(manifest.exclusions) ||
    BACKUP_EXCLUDED_TOP_LEVEL.some((name) => !manifest.exclusions.includes(name))
  ) {
    throw new HelperError('BACKUP_INVALID', 'Backup exclusions are invalid')
  }
  if (options && options.transaction) {
    if (
      manifest.transactionId !== options.transaction.transactionId ||
      manifest.fromVersion !== options.transaction.fromVersion ||
      manifest.toVersion !== options.transaction.toVersion
    ) {
      throw new HelperError('BACKUP_INVALID', 'Backup manifest does not match this transaction')
    }
  }
  const expectedFiles = new Map()
  const expectedDirs = new Map()
  for (const entry of manifest.entries) {
    if (!isPlainObject(entry) || typeof entry.relative !== 'string') {
      throw new HelperError('BACKUP_INVALID', 'Backup manifest file entry is invalid')
    }
    const entryRelative = validateRelativePath(entry.relative)
    const first = entryRelative.split('/')[0]
    if (BACKUP_EXCLUDED_SET.has(first)) throw new HelperError('BACKUP_INVALID', 'Backup escapes data roots')
    if (expectedFiles.has(entryRelative) || expectedDirs.has(entryRelative)) {
      throw new HelperError('BACKUP_INVALID', 'Duplicate backup entry')
    }
    if (
      !Number.isSafeInteger(entry.size) ||
      entry.size < 0 ||
      typeof entry.sha256 !== 'string' ||
      !SHA256_HEX.test(entry.sha256) ||
      !Number.isSafeInteger(entry.mode)
    ) {
      throw new HelperError('BACKUP_INVALID', 'Backup manifest entry metadata is invalid')
    }
    expectedFiles.set(entryRelative, entry)
  }
  for (const entry of manifest.directories) {
    if (!isPlainObject(entry) || typeof entry.relative !== 'string') {
      throw new HelperError('BACKUP_INVALID', 'Backup manifest directory entry is invalid')
    }
    const entryRelative = validateRelativePath(entry.relative)
    const first = entryRelative.split('/')[0]
    if (BACKUP_EXCLUDED_SET.has(first)) throw new HelperError('BACKUP_INVALID', 'Backup directory escapes data roots')
    if (expectedFiles.has(entryRelative) || expectedDirs.has(entryRelative)) {
      throw new HelperError('BACKUP_INVALID', 'Duplicate backup directory entry')
    }
    if (!Number.isSafeInteger(entry.mode)) {
      throw new HelperError('BACKUP_INVALID', 'Backup manifest directory mode is invalid')
    }
    expectedDirs.set(entryRelative, entry)
  }
  // Walk backup tree without following links: exact file and directory set.
  const actualFiles = new Map()
  const actualDirs = new Map()
  const walk = (directory, prefix) => {
    for (const child of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, child.name)
      const relativeChild = prefix ? `${prefix}/${child.name}` : child.name
      const stats = fs.lstatSync(full)
      if (stats.isSymbolicLink()) throw new HelperError('BACKUP_INVALID', 'Symlink found inside backup tree')
      if (stats.isDirectory()) {
        if (relativeChild.split('/')[0] && BACKUP_EXCLUDED_SET.has(relativeChild.split('/')[0])) {
          throw new HelperError('BACKUP_INVALID', 'Unexpected excluded path inside backup')
        }
        actualDirs.set(relativeChild, stats)
        walk(full, relativeChild)
      } else if (stats.isFile()) {
        if (stats.nlink > 1) throw new HelperError('BACKUP_INVALID', 'Hardlink found inside backup tree')
        actualFiles.set(relativeChild, stats)
      } else {
        throw new HelperError('BACKUP_INVALID', 'Special file found inside backup tree')
      }
    }
  }
  walk(backupAbs, '')
  if (actualFiles.size !== expectedFiles.size + 1 || !actualFiles.has('backup-manifest.json')) {
    throw new HelperError('BACKUP_INVALID', 'Backup file inventory does not match manifest')
  }
  for (const relativeFile of actualFiles.keys()) {
    if (relativeFile !== 'backup-manifest.json' && !expectedFiles.has(relativeFile)) {
      throw new HelperError('BACKUP_INVALID', 'Unexpected file inside backup tree')
    }
  }
  if (actualDirs.size !== expectedDirs.size) {
    throw new HelperError('BACKUP_INVALID', 'Backup directory inventory does not match manifest')
  }
  for (const [relativeDir, stats] of actualDirs) {
    const entry = expectedDirs.get(relativeDir)
    if (!entry) throw new HelperError('BACKUP_INVALID', 'Unexpected directory inside backup tree')
    if (!modeMatches(stats, entry.mode)) throw new HelperError('BACKUP_INVALID', 'Backup directory mode mismatch')
  }
  for (const [relativeFile, entry] of expectedFiles) {
    const fileAbs = resolveUnderRoot(backupAbs, relativeFile)
    const stats = lstatOrNull(fileAbs)
    if (!stats || stats.isSymbolicLink() || !stats.isFile() || stats.nlink > 1) {
      throw new HelperError('BACKUP_INVALID', 'Backup file is missing or not an unlinked regular file')
    }
    if (stats.size !== entry.size || sha256File(fileAbs) !== entry.sha256) {
      throw new HelperError('BACKUP_INVALID', 'Backup file failed integrity verification')
    }
    if (!modeMatches(stats, entry.mode)) throw new HelperError('BACKUP_INVALID', 'Backup file mode mismatch')
  }
  return manifest
}

function chooseRecoveryDirectory(paths, transaction, currentEntries) {
  const baseDefault = path.posix.join('chatsy-data', 'recovery', safeTransactionId(transaction.transactionId))
  const preferred = transaction.recoveryPath ? validateRelativePath(transaction.recoveryPath) : baseDefault
  if (!preferred.startsWith('chatsy-data/recovery/')) {
    throw new HelperError('RECOVERY_REQUIRED', 'Recovery path is outside chatsy-data/recovery')
  }
  for (let suffix = 0; suffix < 1000; suffix += 1) {
    const candidateRel = suffix === 0 ? preferred : `${preferred}-${suffix + 1}`
    const candidateAbs = resolveUnderRoot(paths.root, candidateRel)
    const existing = lstatOrNull(candidateAbs)
    if (existing) {
      if (existing.isSymbolicLink() || !existing.isDirectory()) continue
      let collision = false
      for (const name of currentEntries) {
        if (lstatOrNull(path.join(candidateAbs, name))) {
          collision = true
          break
        }
      }
      if (collision) continue
      return { recoveryRel: candidateRel, recoveryAbs: candidateAbs }
    }
    assertSafeDirectory(candidateAbs)
    return { recoveryRel: candidateRel, recoveryAbs: candidateAbs }
  }
  throw new HelperError('RECOVERY_REQUIRED', 'Unable to allocate a unique recovery directory')
}

function snapshotDataTreeNoLinks(dataRoot) {
  const files = new Map()
  const dirs = new Map()
  const visit = (directory, prefix) => {
    for (const entry of fs
      .readdirSync(directory, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name))) {
      if (!prefix && BACKUP_EXCLUDED_SET.has(entry.name)) continue
      const full = path.join(directory, entry.name)
      const stats = fs.lstatSync(full)
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name
      validateRelativePath(relative)
      if (stats.isSymbolicLink()) throw new HelperError('RECOVERY_REQUIRED', 'Symlink in data tree')
      if (stats.isDirectory()) {
        dirs.set(relative, { mode: modeOf(stats) })
        visit(full, relative)
      } else if (stats.isFile()) {
        if (stats.nlink > 1) throw new HelperError('RECOVERY_REQUIRED', 'Hardlink in data tree')
        files.set(relative, { size: stats.size, sha256: sha256File(full), mode: modeOf(stats) })
      } else {
        throw new HelperError('RECOVERY_REQUIRED', 'Special file in data tree')
      }
    }
  }
  visit(path.resolve(dataRoot), '')
  return { files, dirs }
}

function verifyRestoredDataTree(dataRoot, manifest) {
  const actual = snapshotDataTreeNoLinks(dataRoot)
  if (actual.files.size !== manifest.entries.length) {
    throw new HelperError('RECOVERY_REQUIRED', 'Restored data file count does not match backup manifest')
  }
  for (const entry of manifest.entries) {
    const restored = actual.files.get(entry.relative)
    if (!restored) throw new HelperError('RECOVERY_REQUIRED', 'Restored data file is missing')
    if (restored.size !== entry.size || restored.sha256 !== entry.sha256) {
      throw new HelperError('RECOVERY_REQUIRED', 'Restored data file failed integrity verification')
    }
    if (!modeMatches({ mode: restored.mode }, entry.mode)) {
      throw new HelperError('RECOVERY_REQUIRED', 'Restored data file mode mismatch')
    }
  }
  if (actual.dirs.size !== manifest.directories.length) {
    throw new HelperError('RECOVERY_REQUIRED', 'Restored data directory count does not match backup manifest')
  }
  for (const entry of manifest.directories) {
    const restored = actual.dirs.get(entry.relative)
    if (!restored) throw new HelperError('RECOVERY_REQUIRED', 'Restored data directory is missing')
    if (!modeMatches({ mode: restored.mode }, entry.mode)) {
      throw new HelperError('RECOVERY_REQUIRED', 'Restored data directory mode mismatch')
    }
  }
}

function restoreDataBackup(root, transaction, options) {
  const paths = updaterPaths(root)
  if (!transaction.backupPath) throw new HelperError('BACKUP_INVALID', 'Transaction has no backupPath')
  const backupRel = validateRelativePath(transaction.backupPath)
  const manifest =
    options && options.verifiedBackup
      ? options.verifiedBackup
      : verifyDataBackup(root, backupRel, {
          transaction,
          ...(transaction.backupManifestSha256 ? { expectedManifestSha256: transaction.backupManifestSha256 } : {})
        })
  const backupAbs = resolveUnderRoot(paths.root, backupRel)
  assertRealDirectory(paths.dataRoot, 'RECOVERY_REQUIRED')
  let recoveryRel = transaction.recoveryPath ? validateRelativePath(transaction.recoveryPath) : null
  let quarantineDone = transaction.dataQuarantineComplete === true
  if (!quarantineDone) {
    const currentEntries = fs
      .readdirSync(paths.dataRoot)
      .filter((name) => !BACKUP_EXCLUDED_SET.has(name))
      .sort((left, right) => left.localeCompare(right))
    if (currentEntries.length > 0) {
      const chosen = chooseRecoveryDirectory(paths, transaction, currentEntries)
      recoveryRel = chosen.recoveryRel
      for (const name of currentEntries) {
        const source = path.join(paths.dataRoot, name)
        const destination = path.join(chosen.recoveryAbs, name)
        if (lstatOrNull(destination)) {
          throw new HelperError('RECOVERY_REQUIRED', 'Recovery destination collision detected')
        }
        retryRenameSync(source, destination)
        maybeHit(options, 'rollback-data-mid')
      }
      fsyncDirBestEffort(paths.dataRoot)
    } else if (!recoveryRel) {
      const chosen = chooseRecoveryDirectory(paths, transaction, [])
      recoveryRel = chosen.recoveryRel
    }
    const remaining = fs.readdirSync(paths.dataRoot).filter((name) => !BACKUP_EXCLUDED_SET.has(name))
    if (remaining.length > 0) throw new HelperError('RECOVERY_REQUIRED', 'Current data was not fully quarantined')
    quarantineDone = true
    if (options && typeof options.onQuarantineComplete === 'function') {
      options.onQuarantineComplete(recoveryRel)
    }
  }
  if (!recoveryRel) {
    const chosen = chooseRecoveryDirectory(paths, transaction, [])
    recoveryRel = chosen.recoveryRel
  }

  const sortedDirs = [...manifest.directories].sort(
    (left, right) => left.relative.split('/').length - right.relative.split('/').length
  )
  for (const entry of sortedDirs) {
    ensureDirectoryNoSymlink(paths.dataRoot, entry.relative)
  }
  maybeHit(options, 'rollback-data-restore-before-files')
  for (const entry of manifest.entries) {
    ensureParentDirectoriesNoSymlink(paths.dataRoot, entry.relative)
    const target = resolveUnderRoot(paths.dataRoot, entry.relative)
    const existing = lstatOrNull(target)
    if (existing) {
      if (existing.isSymbolicLink() || !existing.isFile()) {
        throw new HelperError('RECOVERY_REQUIRED', 'Restore target is not a regular file')
      }
      clearExistingTarget(target)
    }
    const source = resolveUnderRoot(backupAbs, entry.relative)
    copyFileVerified(source, target, {
      size: entry.size,
      sha256: entry.sha256,
      mode: entry.mode,
      mtimeMs: entry.mtimeMs
    })
  }
  const dirsBottomUp = [...manifest.directories].sort(
    (left, right) => right.relative.split('/').length - left.relative.split('/').length
  )
  for (const entry of dirsBottomUp) {
    applyMetadata(resolveUnderRoot(paths.dataRoot, entry.relative), entry.mode, entry.mtimeMs)
  }
  fsyncDirBestEffort(paths.dataRoot)
  verifyRestoredDataTree(paths.dataRoot, manifest)
  maybeHit(options, 'rollback-data-complete')
  return { recoveryPath: recoveryRel, files: manifest.entries.length, directories: manifest.directories.length }
}

// ---------------------------------------------------------------------------
// Durable anti-replay state updates (helper side)
// ---------------------------------------------------------------------------

function parseStateJson(raw) {
  if (!isPlainObject(raw) || raw.schemaVersion !== 1) return null
  if (!parseVersion(raw.currentVersion) || !parseVersion(raw.maxHealthyVersion)) return null
  if (compareVersions(raw.maxHealthyVersion, raw.currentVersion) < 0) return null
  if (!UPDATE_CHANNELS.has(raw.channel)) return null
  if (raw.lastTransactionId !== null && typeof raw.lastTransactionId !== 'string') return null
  if (
    raw.lastTransactionPhase !== null &&
    !['committed', 'rolled-back', 'recovery-required'].includes(raw.lastTransactionPhase)
  ) {
    return null
  }
  if (typeof raw.lastHealthyAt !== 'string' || typeof raw.updatedAt !== 'string') return null
  if (raw.lastHealthyRelease !== null) {
    const release = raw.lastHealthyRelease
    if (!isPlainObject(release)) return null
    if (
      !parseVersion(release.version) ||
      !UPDATE_CHANNELS.has(release.channel) ||
      typeof release.transactionId !== 'string' ||
      typeof release.manifestSha256 !== 'string' ||
      !SHA256_HEX.test(release.manifestSha256) ||
      typeof release.artifactSha256 !== 'string' ||
      !SHA256_HEX.test(release.artifactSha256)
    ) {
      return null
    }
  }
  return raw
}

function readUpdaterStateForHelper(paths) {
  const stats = lstatOrNull(paths.stateFile)
  if (!stats) return { status: 'missing' }
  if (stats.isSymbolicLink() || !stats.isFile() || stats.nlink > 1) return { status: 'corrupt' }
  let raw
  try {
    raw = JSON.parse(fs.readFileSync(paths.stateFile, 'utf8'))
  } catch {
    return { status: 'corrupt' }
  }
  const state = parseStateJson(raw)
  if (!state) return { status: 'corrupt' }
  return { status: 'ok', state }
}

function quarantineCorruptStateForHelper(paths, tag) {
  try {
    if (!lstatOrNull(paths.stateFile)) return null
    const stamp = nowIso().replace(/[:.]/g, '-')
    const target = path.join(paths.updatesDir, `${tag}.corrupt-${stamp}.json`)
    copyFileDurable(paths.stateFile, target)
    return path.basename(target)
  } catch {
    return null
  }
}

function writeUpdaterStateForHelper(paths, state) {
  atomicWriteJson(paths.stateFile, state)
}

function recordStateAfterCommit(paths, transaction, authenticated, options) {
  const nowDate = options && options.now instanceof Date ? options.now : new Date()
  const now = nowDate.toISOString()
  const read = readUpdaterStateForHelper(paths)
  let base = read.status === 'ok' ? read.state : null
  if (read.status === 'corrupt') quarantineCorruptStateForHelper(paths, 'state')
  if (!base) {
    base = {
      schemaVersion: 1,
      currentVersion: transaction.toVersion,
      maxHealthyVersion: transaction.toVersion,
      channel: transaction.channel,
      lastTransactionId: null,
      lastTransactionPhase: null,
      lastHealthyAt: now,
      updatedAt: now,
      lastHealthyRelease: null
    }
  }
  const maxHealthyVersion =
    compareVersions(transaction.toVersion, base.maxHealthyVersion) > 0 ? transaction.toVersion : base.maxHealthyVersion
  const prevSeq =
    isPlainObject(base.maxChannelSequence) && Number.isInteger(base.maxChannelSequence[transaction.channel])
      ? base.maxChannelSequence[transaction.channel]
      : undefined
  const candidateSeq =
    Number.isInteger(transaction.descriptorSequence) && transaction.descriptorSequence > 0
      ? transaction.descriptorSequence
      : authenticated && authenticated.descriptor && Number.isInteger(authenticated.descriptor.sequence)
        ? authenticated.descriptor.sequence
        : undefined
  const nextSeq =
    candidateSeq !== undefined && (prevSeq === undefined || candidateSeq > prevSeq) ? candidateSeq : prevSeq
  const nextMaxChannelSequence = isPlainObject(base.maxChannelSequence) ? { ...base.maxChannelSequence } : {}
  if (nextSeq !== undefined) nextMaxChannelSequence[transaction.channel] = nextSeq
  const prevSeenMs = typeof base.lastSeenAt === 'string' ? Date.parse(base.lastSeenAt) : Number.NaN
  const nextLastSeenAt = Number.isFinite(prevSeenMs) && prevSeenMs > nowDate.getTime() ? base.lastSeenAt : now
  const authRootVersion =
    authenticated && authenticated.rootPolicy && Number.isInteger(authenticated.rootPolicy.rootVersion)
      ? authenticated.rootPolicy.rootVersion
      : undefined
  const nextRootVersion =
    authRootVersion !== undefined
      ? Number.isInteger(base.rootVersion)
        ? Math.max(base.rootVersion, authRootVersion)
        : authRootVersion
      : base.rootVersion
  const mergedRevokedKeys = [
    ...new Set([
      ...(Array.isArray(base.revokedKeyIds) ? base.revokedKeyIds : []),
      ...(authenticated && authenticated.authority && authenticated.authority.revokedKeyIds instanceof Set
        ? [...authenticated.authority.revokedKeyIds]
        : [])
    ])
  ]
  const mergedRevokedVersions = [
    ...new Set([
      ...(Array.isArray(base.revokedVersions) ? base.revokedVersions : []),
      ...(authenticated && authenticated.rootPolicy && Array.isArray(authenticated.rootPolicy.revokedVersions)
        ? authenticated.rootPolicy.revokedVersions
        : []),
      ...(authenticated && authenticated.descriptor && Array.isArray(authenticated.descriptor.revokedVersions)
        ? authenticated.descriptor.revokedVersions
        : [])
    ])
  ]
  const lastHealthyRelease = {
    version: transaction.toVersion,
    channel: transaction.channel,
    transactionId: transaction.transactionId,
    manifestSha256: transaction.manifestSha256,
    artifactSha256: transaction.artifactSha256,
    ...(transaction.descriptorKeyId ? { descriptorKeyId: transaction.descriptorKeyId } : {}),
    ...(transaction.manifestKeyId ? { manifestKeyId: transaction.manifestKeyId } : {})
  }
  const next = {
    schemaVersion: 1,
    currentVersion: transaction.toVersion,
    maxHealthyVersion,
    channel: transaction.channel,
    lastTransactionId: transaction.transactionId,
    lastTransactionPhase: 'committed',
    lastHealthyAt: now,
    updatedAt: now,
    lastSeenAt: nextLastSeenAt,
    ...(Object.keys(nextMaxChannelSequence).length > 0 ? { maxChannelSequence: nextMaxChannelSequence } : {}),
    ...(Number.isInteger(nextRootVersion) ? { rootVersion: nextRootVersion } : {}),
    ...(mergedRevokedKeys.length > 0 ? { revokedKeyIds: mergedRevokedKeys } : {}),
    ...(mergedRevokedVersions.length > 0 ? { revokedVersions: mergedRevokedVersions } : {}),
    lastHealthyRelease
  }
  writeUpdaterStateForHelper(paths, next)
  return next
}

function recordStateAfterRollback(paths, transaction) {
  const now = nowIso()
  const read = readUpdaterStateForHelper(paths)
  let base = read.status === 'ok' ? read.state : null
  if (read.status === 'corrupt') quarantineCorruptStateForHelper(paths, 'state-rollback')
  if (!base) {
    const fromChannel = channelForVersion(transaction.fromVersion) || transaction.channel
    base = {
      schemaVersion: 1,
      currentVersion: transaction.fromVersion,
      maxHealthyVersion: transaction.fromVersion,
      channel: fromChannel,
      lastTransactionId: null,
      lastTransactionPhase: null,
      lastHealthyAt: now,
      updatedAt: now,
      lastHealthyRelease: null
    }
  }
  const maxHealthyVersion =
    compareVersions(base.maxHealthyVersion, transaction.fromVersion) > 0
      ? base.maxHealthyVersion
      : transaction.fromVersion
  const next = {
    schemaVersion: 1,
    currentVersion: transaction.fromVersion,
    maxHealthyVersion,
    channel: base.channel,
    lastTransactionId: transaction.transactionId,
    lastTransactionPhase: 'rolled-back',
    lastHealthyAt: base.lastHealthyAt,
    updatedAt: now,
    ...(isPlainObject(base.maxChannelSequence) ? { maxChannelSequence: base.maxChannelSequence } : {}),
    ...(typeof base.lastSeenAt === 'string' ? { lastSeenAt: base.lastSeenAt } : {}),
    ...(Number.isInteger(base.rootVersion) ? { rootVersion: base.rootVersion } : {}),
    ...(Array.isArray(base.revokedKeyIds) ? { revokedKeyIds: base.revokedKeyIds } : {}),
    ...(Array.isArray(base.revokedVersions) ? { revokedVersions: base.revokedVersions } : {}),
    lastHealthyRelease:
      base.lastHealthyRelease && base.lastHealthyRelease.version === maxHealthyVersion ? base.lastHealthyRelease : null
  }
  writeUpdaterStateForHelper(paths, next)
  return next
}

// ---------------------------------------------------------------------------
// Transactional swap, commit, rollback and recovery
// ---------------------------------------------------------------------------

function updatePhase(paths, transaction, phase, extra) {
  return writeTransaction(paths, transaction, { phase, ...extra })
}

function swapApplication(root, transaction, options, authenticated) {
  const paths = updaterPaths(root)
  if (!authenticated || !(authenticated.inventory instanceof Map)) {
    throw new HelperError('AUTH_INVALID', 'Staged release was not cryptographically authenticated')
  }
  const transactionId = safeTransactionId(transaction.transactionId)
  const stagingDir = assertSafeComponentPath(paths.root, `chatsy-data/updates/staging/${transactionId}`, {
    code: 'STAGING_INVALID'
  })
  const extractedDir = path.join(stagingDir, 'extracted')
  assertRealDirectory(extractedDir, 'STAGING_INVALID')
  const rollbackDir = path.join(paths.rollbackDir, transactionId)
  const rollbackAppDir = path.join(rollbackDir, 'app')
  const newInventory = authenticated.inventory
  const actualExtractedFiles = listFilesNoLinks(extractedDir)
  if (actualExtractedFiles.size !== newInventory.size) {
    throw new HelperError('STAGING_INVALID', 'Staged extracted tree file count changed after authentication')
  }
  for (const relative of actualExtractedFiles.keys()) {
    if (!newInventory.has(relative)) {
      throw new HelperError('STAGING_INVALID', 'Staged extracted tree contains an unauthorized file')
    }
  }
  const oldInventory = readInventory(paths.root)
  verifyInventoryMatchesTree(paths.root, oldInventory, 'old-tree')
  if (lstatOrNull(rollbackDir)) throw new HelperError('TRANSACTION_CONFLICT', 'Rollback directory already exists')
  assertSafeDirectory(rollbackAppDir)
  writeInventorySnapshot(path.join(rollbackDir, 'old-inventory.json'), oldInventory)
  writeInventorySnapshot(path.join(stagingDir, 'new-inventory.json'), newInventory)
  snapshotPreviousAuthority(paths, rollbackDir)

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
  for (const [relative, oldHash] of oldInventory.entries()) {
    const source = resolveUnderRoot(paths.root, relative)
    const destination = resolveUnderRoot(rollbackAppDir, relative)
    const sourceStats = lstatOrNull(source)
    const destinationStats = lstatOrNull(destination)
    if (!sourceStats) {
      if (destinationStats) continue
      throw new HelperError('APP_TREE_MODIFIED', 'An application file disappeared during swap')
    }
    if (sourceStats.isSymbolicLink() || !sourceStats.isFile() || sourceStats.nlink > 1) {
      throw new HelperError('UNSAFE_PATH', 'Symlink, hardlink or non-regular application file in swap')
    }
    if (sha256File(source) !== oldHash) {
      throw new HelperError('APP_TREE_MODIFIED', 'Application file changed during swap')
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
      if (
        destinationStats &&
        destinationStats.isFile() &&
        destinationStats.nlink === 1 &&
        sha256File(destination) === newHash
      ) {
        continue
      }
      throw new HelperError('STAGING_INVALID', 'A staged package file is missing')
    }
    if (sourceStats.isSymbolicLink() || !sourceStats.isFile() || sourceStats.nlink > 1) {
      throw new HelperError('STAGING_INVALID', 'Staged entry is not an unlinked regular file')
    }
    // Re-hash immediately before moving to minimize the validation/use window.
    if (sha256File(source) !== newHash) {
      throw new HelperError('STAGING_INVALID', 'Staged file changed after authenticated verification')
    }
    if (destinationStats) {
      if (
        destinationStats.isFile() &&
        !destinationStats.isSymbolicLink() &&
        destinationStats.nlink === 1 &&
        sha256File(destination) === newHash
      ) {
        fs.rmSync(source, { force: true })
        continue
      }
      throw new HelperError('TRANSACTION_CONFLICT', 'Rollback destination path is occupied')
    }
    ensureParentDirectoriesNoSymlink(paths.root, relative)
    retryRenameSync(source, destination)
    const installed = lstatOrNull(destination)
    if (
      !installed ||
      installed.isSymbolicLink() ||
      !installed.isFile() ||
      installed.nlink > 1 ||
      sha256File(destination) !== newHash
    ) {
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
    migrationStarted: true,
    requiresDataBackup: true
  })
  appendHelperLog(paths, 'swap-complete', {
    transactionId,
    movedOld,
    movedNew
  })
  return { transaction: next, movedOld, movedNew }
}

function rollbackApplication(root, transaction, options) {
  const paths = updaterPaths(root)
  const transactionId = safeTransactionId(transaction.transactionId)
  const rollbackDir = path.join(paths.rollbackDir, transactionId)
  const rollbackAppDir = path.join(rollbackDir, 'app')
  const stagingDir = path.join(paths.stagingDir, transactionId)
  const oldInventoryPath = path.join(rollbackDir, 'old-inventory.json')
  const newInventoryPath = path.join(stagingDir, 'new-inventory.json')

  // Verify the full backup before any destructive rollback step.
  let verifiedBackup = null
  if (transaction.backupPath) {
    verifiedBackup = verifyDataBackup(root, transaction.backupPath, {
      transaction,
      ...(transaction.backupManifestSha256 ? { expectedManifestSha256: transaction.backupManifestSha256 } : {})
    })
  } else if (transaction.requiresDataBackup) {
    throw new HelperError('BACKUP_INVALID', 'Full data backup is missing; refusing destructive rollback')
  }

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
      if (rolledStats.isSymbolicLink() || !rolledStats.isFile() || rolledStats.nlink > 1) {
        throw new HelperError('RECOVERY_REQUIRED', 'Rollback copy is not an unlinked regular file')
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
      if (
        targetStats.isFile() &&
        !targetStats.isSymbolicLink() &&
        targetStats.nlink === 1 &&
        sha256File(target) === oldHash
      ) {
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
    if (stats.isSymbolicLink() || !stats.isFile() || stats.nlink > 1 || sha256File(target) !== newHash) {
      throw new HelperError('RECOVERY_REQUIRED', 'New file changed during rollback; refusing to delete it')
    }
    fs.rmSync(target, { force: true })
  }

  let dataRecovery = null
  if (transaction.backupPath) {
    dataRecovery = restoreDataBackup(root, current, {
      ...options,
      verifiedBackup,
      onQuarantineComplete: (recoveryRel) => {
        current = updatePhase(paths, current, 'rolling-back', {
          recoveryPath: recoveryRel,
          dataQuarantineComplete: true
        })
      }
    })
  }
  fsyncDirBestEffort(paths.root)
  fsyncDirBestEffort(paths.dataRoot)
  restorePreviousAuthorityOnRollback(paths, rollbackDir)
  maybeHit(options, 'rollback-complete')
  current = writeTransaction(paths, current, {
    phase: 'rolled-back',
    requiresDataBackup: true,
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
  try {
    recordStateAfterRollback(paths, current)
  } catch (error) {
    appendHelperLog(paths, 'state-rollback-error', {
      transactionId,
      code: error && error.code ? String(error.code) : 'STATE_WRITE_FAILED'
    })
  }
  appendHelperLog(paths, 'rolled-back', {
    transactionId,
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

async function waitForHealthAndCommit(root, transaction, child, options, authenticated) {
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
      const committedAuth = rotateInstalledAuthorityOnCommit(paths, transaction, authenticated, options)
      recordStateAfterCommit(paths, transaction, committedAuth, options)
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
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  const updaterEnvPattern = /^CHATSY_[A-Z0-9_]*UPDATER_/
  for (const key of Object.keys(env)) {
    if (updaterEnvPattern.test(key)) delete env[key]
  }
  return spawn(executable, args, {
    cwd: root,
    detached: Boolean(detached),
    stdio: 'ignore',
    windowsHide: false,
    env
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
      // Re-authenticate the signed descriptor/manifest, the package bytes and the
      // extracted tree against the ZIP before any backup or destructive step.
      const authenticated = await authenticateStagedRelease(paths, transaction, options)
      transaction = updatePhase(paths, transaction, 'backup-pending')
      maybeHit(options, 'backup-before-copy')
      const backup = createDataBackup(paths.root, transaction, options)
      transaction = updatePhase(paths, transaction, 'backup-complete', {
        backupPath: backup.backupPath,
        backupManifestSha256: backup.manifestSha256,
        requiresDataBackup: true
      })
      appendHelperLog(paths, 'backup-complete', {
        transactionId: transaction.transactionId,
        files: backup.files,
        directories: backup.directories,
        bytes: backup.bytes
      })
      const swappedResult = swapApplication(paths.root, transaction, options, authenticated)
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
      const healthResult = await waitForHealthAndCommit(paths.root, transaction, child, options, authenticated)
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
      let latest = transaction
      let phaseNow = transaction.phase
      try {
        const fromDisk = readTransaction(paths)
        if (fromDisk && fromDisk.transactionId === transaction.transactionId) {
          latest = fromDisk
          phaseNow = fromDisk.phase
        }
      } catch {
        // fall back to in-memory state
      }
      const swapStarted =
        swapped || phaseNow === 'swapping' || phaseNow === 'awaiting-first-boot' || phaseNow === 'rolling-back'
      if (!swapStarted) {
        try {
          updatePhase(paths, latest, 'failed', { error: { code, message } })
        } catch {
          // best effort
        }
        appendHelperLog(paths, 'failed-before-swap', { transactionId: transaction.transactionId, code })
        throw error
      }
      try {
        const rollbackResult = rollbackApplication(paths.root, { ...latest, error: { code, message } }, options)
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
          updatePhase(paths, latest, 'recovery-required', {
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
    const transaction = readTransaction(paths)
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
        const committedAuth = rotateInstalledAuthorityOnCommit(paths, transaction, null, options)
        recordStateAfterCommit(paths, transaction, committedAuth, options)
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
    else if (arg === '--help' || arg === '-h') result.help = true
  }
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
  sha256File,
  authenticateStagedRelease,
  verifyZipExtractedTree,
  recordStateAfterCommit,
  recordStateAfterRollback,
  readUpdaterStateForHelper
}
