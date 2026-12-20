import * as z from 'zod'

import { updateChannelSchema } from '@shared/updater/contracts'
import { DEFAULT_UPDATER_SETTINGS, type UpdaterSettingsRecord } from '@shared/updater/types'

import { UpdaterError } from './errors'
import { readJsonFileOrNull, atomicWriteJsonDurable, validateRelativePath } from './fs'
import { getUpdaterPaths } from './paths'

export function loadUpdaterSettings(root: string): UpdaterSettingsRecord {
  const paths = getUpdaterPaths(root)
  let raw: unknown
  try {
    raw = readJsonFileOrNull<unknown>(paths.settingsFile)
  } catch (error) {
    throw new UpdaterError('SETTINGS_INVALID', 'Updater settings file is unreadable or invalid JSON', {
      cause: error
    })
  }
  if (raw === null) return { ...DEFAULT_UPDATER_SETTINGS }
  const parsed = z
    .strictObject({
      schemaVersion: z.literal(1),
      channel: updateChannelSchema,
      autoCheck: z.boolean()
    })
    .safeParse(raw)
  if (!parsed.success) {
    throw new UpdaterError('SETTINGS_INVALID', 'Updater settings do not match schema v1')
  }
  return parsed.data
}

export function saveUpdaterSettings(root: string, settings: UpdaterSettingsRecord): void {
  const paths = getUpdaterPaths(root)
  const parsed = z
    .strictObject({
      schemaVersion: z.literal(1),
      channel: updateChannelSchema,
      autoCheck: z.boolean()
    })
    .safeParse(settings)
  if (!parsed.success) throw new UpdaterError('SETTINGS_INVALID', 'Invalid updater settings')
  atomicWriteJsonDurable(paths.settingsFile, parsed.data)
}

export function validateTransactionBackupPath(backupPath: string | undefined): string | undefined {
  if (backupPath === undefined) return undefined
  return validateRelativePath(backupPath)
}
