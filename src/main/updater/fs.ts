import { execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import type * as NodeFs from 'node:fs'
import path from 'node:path'

import { UpdaterError } from './errors'
import fs from './updaterFs'

const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i
// oxlint-disable-next-line eslint/no-control-regex -- rejecting Windows control characters in paths is intentional
const WINDOWS_FORBIDDEN_CHARS = /[<>:"|?*\u0000-\u001f]/

/**
 * Normalize and validate a path that comes from an archive or a persisted
 * journal. Rejects absolute paths, drive letters, traversal, Windows reserved
 * names, trailing dots/spaces and characters that alias on Windows.
 */
export function validateRelativePath(raw: string, options: { allowEmpty?: boolean } = {}): string {
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new UpdaterError('UNSAFE_PATH', 'Empty relative path is not allowed')
  }
  if (raw.includes('\u0000')) throw new UpdaterError('UNSAFE_PATH', 'Relative path contains NUL')
  const normalized = raw.replaceAll('\\', '/')
  if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) {
    throw new UpdaterError('UNSAFE_PATH', `Absolute path is not allowed: ${raw.slice(0, 120)}`)
  }
  const trimmed = normalized.endsWith('/') ? normalized.slice(0, -1) : normalized
  if (!trimmed && !options.allowEmpty) {
    throw new UpdaterError('UNSAFE_PATH', 'Root path is not allowed')
  }
  if (!trimmed) return ''
  const segments = trimmed.split('/')
  for (const segment of segments) {
    if (!segment || segment === '.' || segment === '..') {
      throw new UpdaterError('UNSAFE_PATH', `Invalid path segment in: ${raw.slice(0, 120)}`)
    }
    if (WINDOWS_FORBIDDEN_CHARS.test(segment)) {
      throw new UpdaterError('UNSAFE_PATH', `Forbidden path character in: ${raw.slice(0, 120)}`)
    }
    if (segment.endsWith('.') || segment.endsWith(' ')) {
      throw new UpdaterError('UNSAFE_PATH', `Trailing dot or space is not allowed: ${raw.slice(0, 120)}`)
    }
    if (WINDOWS_RESERVED_NAME.test(segment)) {
      throw new UpdaterError('UNSAFE_PATH', `Reserved device name is not allowed: ${raw.slice(0, 120)}`)
    }
  }
  return segments.join('/')
}

export function resolveUnderRoot(root: string, relativePath: string): string {
  const validated = validateRelativePath(relativePath, { allowEmpty: true })
  const resolvedRoot = path.resolve(root)
  const resolved = path.resolve(resolvedRoot, ...(validated ? validated.split('/') : []))
  if (!isPathInside(resolvedRoot, resolved)) {
    throw new UpdaterError('UNSAFE_PATH', `Path escapes root: ${relativePath.slice(0, 120)}`)
  }
  return resolved
}

export function isPathInside(parent: string, child: string): boolean {
  const resolvedParent = path.resolve(parent)
  const resolvedChild = path.resolve(child)
  const relative = path.relative(resolvedParent, resolvedChild)
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))
}

export function lstatOrNull(filePath: string): NodeFs.Stats | null {
  try {
    return fs.lstatSync(filePath)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export function assertNotSymlink(filePath: string): NodeFs.Stats | null {
  const stats = lstatOrNull(filePath)
  if (!stats) return null
  if (stats.isSymbolicLink()) {
    throw new UpdaterError('UNSAFE_PATH', `Symlink or reparse point is not allowed: ${path.basename(filePath)}`)
  }
  return stats
}

/**
 * Checks Windows FILE_ATTRIBUTE_REPARSE_POINT explicitly without elevation,
 * catching mount points and non-symlink reparse points (MAGNA-07 / CC-10a).
 */
export function hasWindowsReparsePointAttribute(filePath: string): boolean {
  if (process.platform !== 'win32') return false
  try {
    const script =
      '$item = [System.IO.File]::GetAttributes($env:CHATSY_FS_PATH); if (($item -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { "1" } else { "0" }'
    const output = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      {
        env: { ...process.env, CHATSY_FS_PATH: path.resolve(filePath) },
        encoding: 'utf8',
        timeout: 10_000,
        windowsHide: true
      }
    )
    return output.trim() === '1'
  } catch {
    return false
  }
}

export function assertNotWindowsReparsePoint(filePath: string): NodeFs.Stats | null {
  const stats = assertNotSymlink(filePath)
  if (!stats) return null
  if (hasWindowsReparsePointAttribute(filePath)) {
    throw new UpdaterError('UNSAFE_PATH', `Windows reparse point is not allowed: ${path.basename(filePath)}`)
  }
  return stats
}

export function ensureSafeDirectory(directory: string): void {
  const resolved = path.resolve(directory)
  const parsed = path.parse(resolved)
  const segments = resolved.slice(parsed.root.length).split(path.sep).filter(Boolean)
  let current = parsed.root
  for (const segment of segments) {
    current = path.join(current, segment)
    const stats = assertNotSymlink(current)
    if (stats) {
      if (!stats.isDirectory()) {
        throw new UpdaterError('UNSAFE_PATH', `Expected a directory at ${current}`)
      }
    } else {
      fs.mkdirSync(current)
    }
  }
}

export function fsyncDirBestEffort(directory: string): boolean {
  let fd: number | null = null
  try {
    fd = fs.openSync(directory, 'r')
    fs.fsyncSync(fd)
    return true
  } catch {
    // Directory fsync is not supported on Windows; file fsync + rename remain mandatory.
    return false
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd)
      } catch {
        // ignore close failure
      }
    }
  }
}

export function fsyncFile(filePath: string): void {
  const fd = fs.openSync(filePath, 'r+')
  try {
    fs.fsyncSync(fd)
  } finally {
    fs.closeSync(fd)
  }
}

export function atomicWriteFileDurable(filePath: string, data: Buffer | string, mode = 0o600): void {
  const directory = path.dirname(path.resolve(filePath))
  ensureSafeDirectory(directory)
  const existing = assertNotSymlink(path.resolve(filePath))
  if (existing && (!existing.isFile() || existing.nlink > 1)) {
    throw new UpdaterError('UNSAFE_PATH', `Expected an unlinked regular file at ${filePath}`)
  }
  const tmpPath = `${filePath}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`
  let fd: number | null = null
  try {
    fd = fs.openSync(tmpPath, 'wx', mode)
    fs.writeFileSync(fd, data)
    fs.fsyncSync(fd)
    fs.closeSync(fd)
    fd = null
    fs.renameSync(tmpPath, filePath)
    fsyncDirBestEffort(directory)
  } catch (error) {
    if (fd !== null) {
      try {
        fs.closeSync(fd)
      } catch {
        // ignore
      }
    }
    try {
      fs.rmSync(tmpPath, { force: true })
    } catch {
      // ignore cleanup failure
    }
    if (error instanceof UpdaterError) throw error
    throw new UpdaterError('UNSAFE_PATH', `Failed to write ${path.basename(filePath)} atomically`, { cause: error })
  }
}

export function atomicWriteJsonDurable(filePath: string, value: unknown, mode = 0o600): void {
  atomicWriteFileDurable(filePath, `${JSON.stringify(value, null, 2)}\n`, mode)
}

export function readJsonFile<T>(filePath: string): T {
  const stats = assertNotSymlink(path.resolve(filePath))
  if (!stats || !stats.isFile()) {
    throw new UpdaterError('UNSAFE_PATH', `JSON file does not exist: ${path.basename(filePath)}`)
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T
  } catch (error) {
    if (error instanceof UpdaterError) throw error
    throw new UpdaterError('UNSAFE_PATH', `Invalid JSON in ${path.basename(filePath)}`, { cause: error })
  }
}

export function readJsonFileOrNull<T>(filePath: string): T | null {
  const stats = lstatOrNull(filePath)
  if (!stats) return null
  if (stats.isSymbolicLink()) {
    throw new UpdaterError('UNSAFE_PATH', `Symlink or reparse point is not allowed: ${path.basename(filePath)}`)
  }
  if (stats.isFile() && stats.nlink > 1) {
    throw new UpdaterError('UNSAFE_PATH', `Hardlink is not allowed: ${path.basename(filePath)}`)
  }
  if (!stats.isFile()) return null
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T
  } catch (error) {
    throw new UpdaterError('UNSAFE_PATH', `Invalid JSON in ${path.basename(filePath)}`, { cause: error })
  }
}

export function hashFileHex(filePath: string, algorithm: 'sha256' | 'sha512'): string {
  const hash = createHash(algorithm)
  const fd = fs.openSync(filePath, 'r')
  try {
    const buffer = Buffer.allocUnsafe(1024 * 1024)
    let bytesRead: number
    while ((bytesRead = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) {
      hash.update(buffer.subarray(0, bytesRead))
    }
  } finally {
    fs.closeSync(fd)
  }
  return hash.digest('hex')
}

export function hashBufferHex(data: Buffer, algorithm: 'sha256' | 'sha512'): string {
  return createHash(algorithm).update(data).digest('hex')
}

export function getFreeBytes(targetPath: string): number | null {
  if (typeof fs.statfsSync !== 'function') return null
  try {
    const stats = fs.statfsSync(targetPath)
    const free = Number(stats.bavail) * Number(stats.bsize)
    return Number.isFinite(free) ? free : null
  } catch {
    return null
  }
}

export function listRegularFilesNoFollow(root: string): string[] {
  const rootStats = assertNotSymlink(root)
  if (!rootStats || !rootStats.isDirectory()) return []
  const files: string[] = []
  const visit = (directory: string, prefix: string): void => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name)
      const stats = fs.lstatSync(full)
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name
      if (stats.isSymbolicLink()) {
        throw new UpdaterError('UNSAFE_PATH', `Symlink or reparse point found in tree: ${relative}`)
      }
      if (stats.isDirectory()) {
        visit(full, relative)
      } else if (stats.isFile()) {
        if (stats.nlink > 1) {
          throw new UpdaterError('UNSAFE_PATH', `Hardlink found in tree: ${relative}`)
        }
        files.push(validateRelativePath(relative))
      } else {
        throw new UpdaterError('UNSAFE_PATH', `Unsupported special file in tree: ${relative}`)
      }
    }
  }
  visit(path.resolve(root), '')
  return files.sort((left, right) => left.localeCompare(right, 'en'))
}

export function assertNoSymlinksInTree(root: string): void {
  listRegularFilesNoFollow(root)
}

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function removeEntryWithRetry(target: string, isDirectory: boolean): void {
  const retryable = new Set(['EPERM', 'EBUSY', 'EACCES', 'ENOTEMPTY'])
  let lastError: unknown
  for (const delay of [0, 100, 250, 500, 1000, 2000, 3000, 4000]) {
    if (delay > 0) sleepSync(delay)
    try {
      if (isDirectory) fs.rmdirSync(target)
      else fs.rmSync(target, { force: true })
      return
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === 'ENOENT') return
      if (!code || !retryable.has(code)) throw error
      lastError = error
    }
  }
  throw lastError
}

export function removeTreeNoFollow(root: string): void {
  const stats = lstatOrNull(root)
  if (!stats) return
  if (stats.isSymbolicLink()) {
    throw new UpdaterError('UNSAFE_PATH', `Refusing to remove symlink tree: ${path.basename(root)}`)
  }
  if (stats.isFile()) {
    removeEntryWithRetry(root, false)
    return
  }
  if (!stats.isDirectory()) {
    throw new UpdaterError('UNSAFE_PATH', `Refusing to remove special file: ${path.basename(root)}`)
  }
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name)
    const childStats = lstatOrNull(full)
    if (!childStats) continue
    if (childStats.isSymbolicLink()) {
      throw new UpdaterError('UNSAFE_PATH', `Refusing to remove tree containing a symlink: ${entry.name}`)
    }
    if (childStats.isDirectory()) removeTreeNoFollow(full)
    else if (childStats.isFile()) removeEntryWithRetry(full, false)
    else throw new UpdaterError('UNSAFE_PATH', `Refusing to remove special file: ${entry.name}`)
  }
  removeEntryWithRetry(root, true)
}

export function copyFileDurable(source: string, destination: string, mode?: number): void {
  const sourceStats = fs.statSync(source)
  if (!sourceStats.isFile()) throw new UpdaterError('BACKUP_FAILED', `Not a regular file: ${source}`)
  ensureSafeDirectory(path.dirname(destination))
  fs.copyFileSync(source, destination)
  if (mode !== undefined && process.platform !== 'win32') {
    fs.chmodSync(destination, mode)
  }
  const fd = fs.openSync(destination, 'r+')
  try {
    fs.fsyncSync(fd)
  } finally {
    fs.closeSync(fd)
  }
}

export function sanitizeErrorForLog(message: string): string {
  return message.replace(/https?:\/\/\S+/gi, '[url]').slice(0, 400)
}
