import { randomUUID } from 'node:crypto'
import fs from 'node:fs'

import * as z from 'zod'

import { getLegacyProfilePaths } from '@main/core/paths/legacyProfilePaths'

const portableTrayBackupSchema = z.object({ configExisted: z.boolean(), trayOnClose: z.unknown().optional() })
const legacySettingsSchema = z.record(z.string(), z.unknown())

function statIfPresent(file: string) {
  try {
    return fs.statSync(file)
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined
    throw error
  }
}

/** Recover the legacy close setting after an interrupted portable handoff without downloading anything. */
export function restoreInterruptedPortableTraySetting(executable: string, profile: string): 'busy' | 'ready' {
  const config = getLegacyProfilePaths(profile).config
  const backup = config + '.portable-migration.json'
  try {
    if (statIfPresent(executable + '.update-lock')) return 'busy'
  } catch (error) {
    if (['EACCES', 'EPERM', 'EBUSY'].includes((error as NodeJS.ErrnoException).code ?? '')) return 'busy'
    throw error
  }
  if (!statIfPresent(backup)) return 'ready'
  const saved = portableTrayBackupSchema.parse(JSON.parse(fs.readFileSync(backup, 'utf8')))
  const settings = statIfPresent(config) ? legacySettingsSchema.parse(JSON.parse(fs.readFileSync(config, 'utf8'))) : {}
  if (Object.hasOwn(saved, 'trayOnClose')) settings.trayOnClose = saved.trayOnClose
  else delete settings.trayOnClose
  if (saved.configExisted || Object.keys(settings).length) {
    const temporary = config + '.' + randomUUID() + '.tmp'
    try {
      fs.writeFileSync(temporary, JSON.stringify(settings), { flag: 'wx' })
      fs.renameSync(temporary, config)
    } finally {
      fs.rmSync(temporary, { force: true })
    }
  } else {
    fs.rmSync(config, { force: true })
  }
  fs.unlinkSync(backup)
  return 'ready'
}
