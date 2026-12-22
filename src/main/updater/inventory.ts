import path from 'node:path'

import { UpdaterError } from './errors'
import { hashFileHex, validateRelativePath } from './fs'
import fs from './updaterFs'

export function readChecksumInventory(root: string): Map<string, string> {
  const checksumPath = path.join(path.resolve(root), 'SHA256SUMS.txt')
  let content: string
  try {
    content = fs.readFileSync(checksumPath, 'utf8')
  } catch (error) {
    throw new UpdaterError('STAGING_INVALID', 'SHA256SUMS.txt is missing from the application tree', {
      cause: error
    })
  }
  const inventory = new Map<string, string>()
  for (const line of content.split(/\r?\n/).filter((item) => item.length > 0)) {
    const match = /^([0-9a-f]{64}) {2}(.+)$/.exec(line)
    if (!match) throw new UpdaterError('STAGING_INVALID', 'Malformed SHA256SUMS.txt line')
    const relative = validateRelativePath(match[2])
    if (inventory.has(relative)) throw new UpdaterError('STAGING_INVALID', 'Duplicate checksum entry')
    inventory.set(relative, match[1])
  }
  inventory.set('SHA256SUMS.txt', hashFileHex(checksumPath, 'sha256'))
  return inventory
}
