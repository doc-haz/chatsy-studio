import fs from 'node:fs'
import { createRequire } from 'node:module'

/**
 * Electron patches `node:fs` so that paths containing `.asar` components are
 * routed through its archive layer. That is wrong for updater operations that
 * write/extract/delete complete `resources/app.asar` files (for example while
 * cleaning an old rollback tree): the patched layer keeps the archive open and
 * Windows rejects deletion with EBUSY. `original-fs` bypasses that layer.
 * Outside Electron (Vitest/Node helpers) the regular node:fs implementation is used.
 */
function resolveUpdaterFs(): typeof fs {
  if (!process.versions.electron) return fs
  try {
    const requireFromExecutable = createRequire(process.execPath)
    const original = requireFromExecutable('original-fs') as typeof fs
    if (typeof original?.openSync === 'function' && typeof original?.rmSync === 'function') return original
  } catch {
    // Fall back to node:fs if the Electron build does not expose original-fs.
  }
  return fs
}

const updaterFs = resolveUpdaterFs()

export default updaterFs
