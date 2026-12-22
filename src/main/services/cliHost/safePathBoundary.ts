import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export type SafePathCheckResult =
  | { readonly ok: true; readonly realBase: string; readonly stat?: fs.Stats; readonly missing?: boolean }
  | { readonly ok: false; readonly missing?: boolean; readonly reason: string }

function normalizePath(value: string): string {
  const resolved = path.resolve(value)
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

export function isWithinRootPath(root: string, target: string): boolean {
  const rel = path.relative(normalizePath(root), normalizePath(target))
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

function tryRealpath(value: string): string | undefined {
  try {
    return fs.realpathSync(value)
  } catch {
    return undefined
  }
}

function isReparseEntry(value: string): boolean {
  try {
    return fs.lstatSync(value).isSymbolicLink()
  } catch {
    return false
  }
}

function collectTrustedOsBases(): string[] {
  const candidates = [os.homedir(), os.tmpdir(), process.env.HOME, process.env.USERPROFILE]
  const resolved: string[] = []
  const seen = new Set<string>()
  for (const candidate of candidates) {
    if (!candidate || !path.isAbsolute(candidate)) continue
    const lexical = path.resolve(candidate)
    // B-08-N10: never promote a symlinked/junctioned env HOME/USERPROFILE into a trusted anchor.
    if (isReparseEntry(lexical)) continue
    const canonical = tryRealpath(candidate) ?? lexical
    const key = normalizePath(canonical)
    if (!seen.has(key)) {
      seen.add(key)
      resolved.push(canonical)
    }
    const lexKey = normalizePath(lexical)
    if (!seen.has(lexKey)) {
      seen.add(lexKey)
      resolved.push(lexical)
    }
  }
  // Prefer the deepest (most specific) OS base so system-level prefixes (e.g. macOS /var -> /private/var)
  // are skipped while every user-controlled directory component below it is strictly inspected.
  return resolved.sort((a, b) => b.length - a.length)
}

/**
 * Shared filesystem trust boundary validator (B-08).
 *
 * Checks every path component from a trusted OS base (or filesystem root) down to `targetPath`,
 * including configured roots themselves (e.g. `CLAUDE_CONFIG_DIR`, `OPENCODE_CONFIG`).
 * Rejects file symlinks, directory symlinks, Windows directory junctions/reparse points,
 * raw `..` traversal segments, NUL bytes, and any `realpathSync()` escaping outside its base.
 *
 * Note: This is a strong user-space invariant, NOT a kernel handle-relative open (`openat2`).
 * On Windows, Node.js `fs` does not expose `CreateFileW(FILE_FLAG_OPEN_REPARSE_POINT)` parent
 * directory handles, so callers must re-validate immediately before every mutation and avoid
 * persisting plaintext secrets into scratch/backup files.
 */
export function assertNoReparseInPathChain(
  targetPath: string,
  options: { requireFile?: boolean; authorizedRoot?: string; rejectHardlinks?: boolean } = {}
): SafePathCheckResult {
  if (!targetPath || !path.isAbsolute(targetPath) || targetPath.includes('\0')) {
    return { ok: false, reason: 'path_boundary_invalid' }
  }
  const rawSegments = targetPath.split(/[\\/]+/)
  if (rawSegments.some((segment) => segment === '..')) {
    return { ok: false, reason: 'path_traversal_segment' }
  }

  const resolvedTarget = path.resolve(targetPath)
  const osBases = collectTrustedOsBases()
  let base = osBases.find((candidate) => isWithinRootPath(candidate, resolvedTarget))
  if (!base) {
    base = path.parse(resolvedTarget).root
  }
  if (options.authorizedRoot) {
    // Validate the authorizedRoot itself against the OS base first so a junction root can NEVER become trusted.
    if (!isWithinRootPath(options.authorizedRoot, resolvedTarget)) {
      return { ok: false, reason: 'path_traversal_outside_root' }
    }
    const rootCheck = assertNoReparseInPathChain(options.authorizedRoot, { requireFile: false })
    if (!rootCheck.ok && !rootCheck.missing) {
      return { ok: false, reason: `root_${rootCheck.reason}` }
    }
  }

  const realBase = tryRealpath(base)
  if (!realBase) {
    return { ok: false, missing: true, reason: 'base_missing' }
  }

  const relative = path.relative(path.resolve(base), resolvedTarget)
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    return { ok: false, reason: 'path_traversal_outside_root' }
  }

  const segments = relative.split(path.sep).filter(Boolean)
  let current = path.resolve(base)
  let finalStat: fs.Stats | undefined

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i]
    if (segment === '.' || segment === '..') {
      return { ok: false, reason: 'path_traversal_segment' }
    }
    current = path.join(current, segment)
    let st: fs.Stats
    try {
      st = fs.lstatSync(current)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return options.requireFile
          ? { ok: false, missing: true, reason: 'missing' }
          : { ok: true, realBase, missing: true }
      }
      return { ok: false, reason: 'lstat_failed' }
    }
    if (st.isSymbolicLink()) {
      return {
        ok: false,
        reason: i < segments.length - 1 ? 'ancestor_symlink_or_junction_blocked' : 'symlink_manual_cleanup_required'
      }
    }
    let realCurrent: string
    try {
      realCurrent = fs.realpathSync(current)
    } catch {
      return { ok: false, reason: 'realpath_verification_failed' }
    }
    if (!isWithinRootPath(realBase, realCurrent)) {
      return { ok: false, reason: 'reparse_escape_outside_root' }
    }
    finalStat = st
  }

  if (options.requireFile) {
    if (!finalStat || !finalStat.isFile()) {
      return { ok: false, missing: true, reason: 'not_regular_file' }
    }
    if (options.rejectHardlinks && finalStat.nlink > 1) {
      return { ok: false, reason: 'hardlink_manual_cleanup_required' }
    }
  }
  return { ok: true, realBase, ...(finalStat ? { stat: finalStat } : {}) }
}

export function readRegularFilePinned(filePath: string, expectedStat: fs.Stats): string {
  const noFollow = typeof fs.constants.O_NOFOLLOW === 'number' ? fs.constants.O_NOFOLLOW : 0
  const fd = fs.openSync(filePath, fs.constants.O_RDONLY | noFollow)
  try {
    const openedStat = fs.fstatSync(fd)
    if (!openedStat.isFile() || openedStat.ino !== expectedStat.ino || openedStat.dev !== expectedStat.dev) {
      throw new Error('File identity changed during open (TOCTOU blocked)')
    }
    return fs.readFileSync(fd, 'utf8')
  } finally {
    fs.closeSync(fd)
  }
}
