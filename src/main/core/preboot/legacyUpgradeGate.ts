import path from 'node:path'

import { app } from 'electron'

import { application } from '@application'
import { loggerService } from '@logger'
import { isPortable } from '@main/core/platform'

import { restoreInterruptedPortableTraySetting } from './portableTrayRestore'

const logger = loggerService.withContext('LegacyUpgradeGate')

/**
 * CHATSY STUDIO does not launch downloadable Cherry Studio installers or
 * automatic legacy bridges. Only local portable-lock cleanup remains here.
 */
export async function runLegacyUpgradeGate(): Promise<'handled' | 'skipped'> {
  try {
    if (app.isPackaged && process.platform === 'win32' && isPortable) {
      const executable = application.getPath('app.portable_executable')
      if (
        executable &&
        restoreInterruptedPortableTraySetting(executable, path.join(path.dirname(executable), 'data')) === 'busy'
      ) {
        application.quit()
        return 'handled'
      }
    }
  } catch (error) {
    logger.warn('Portable recovery check failed', error as Error)
  }
  return 'skipped'
}
