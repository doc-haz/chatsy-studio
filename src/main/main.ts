/**
 * Electron main-process entry — preboot → bootstrap → running.
 *
 * DO NOT add new code here. If you feel the need to, you almost certainly
 * misunderstand the startup timing or service architecture. New services
 * belong in the lifecycle system (see core/lifecycle/); non-removable
 * preboot steps belong in core/preboot/; removable capabilities that must
 * execute at preboot time belong in their nature-home (e.g. services/)
 * and are invoked from here. This file is glue — it should only shrink.
 */

// BootConfig must load before any other import (configures userData path)

import '@main/data/bootConfig'
import { app, protocol } from 'electron'

import { application } from '@application'
import { loggerService } from '@logger'
import { MCP_APP_SCHEME_DECLARATION } from '@main/ai/mcp/mcpAppResource'
import { serviceList } from '@main/core/application/serviceRegistry'
// Preboot phase — order matters. See core/preboot/README.md.
import { prepareBackupRestoreSession, runBackupRestoreGate } from '@main/core/preboot/backupRestoreGate'
import { configureChromiumFlags } from '@main/core/preboot/chromiumFlags'
import { initCrashTelemetry } from '@main/core/preboot/crashTelemetry'
import { runLegacyUpgradeGate } from '@main/core/preboot/legacyUpgradeGate'
import { assertPortableStorageReady, showPortableStorageFatalError } from '@main/core/preboot/portableStorage'
import { requireSingleInstance } from '@main/core/preboot/singleInstance'
import { runPrebootAutoUnlockSequence } from '@main/core/preboot/startupSequence'
import {
  completeUpdaterStartupHealth,
  reportUpdaterStartupFailure,
  runUpdaterPrebootGate
} from '@main/core/preboot/updaterGate'
import { resolveUserDataLocation } from '@main/core/preboot/userDataLocation'
import { MINI_APP_SCHEME_DECLARATION } from '@main/features/miniApp/runtime/protocol'
import {
  attemptCredentialVaultAutoUnlock,
  completeCredentialVaultAutoUnlock
} from '@main/services/credentials/credentialVaultService'
import { watchDatabaseUpgradeWindow } from '@main/services/databaseUpgradeWindow'
import { runDataReset } from '@main/services/dataReset'
import { initSentry } from '@main/services/errorReporting'
import { CHERRY_MEDIA_SCHEME_DECLARATION } from '@main/services/mediaProtocol'
import { configureRemoteDebugging } from '@main/services/remoteDebugging'
import { runUserDataRelocation } from '@main/services/userDataRelocation'
import { getApplicationId } from '@main/utils/appEdition'
import { APP_NAME } from '@shared/utils/constants'

import { registerIpc } from './ipc'
import { versionService } from './services/VersionService'

app.setName(APP_NAME)

// Fail before any service opens files when the portable storage is unusable.
try {
  assertPortableStorageReady()
} catch (error) {
  showPortableStorageFatalError(error)
  // oxlint-disable-next-line lifecycle/no-direct-quit -- Fatal preboot error must exit before the Application lifecycle starts.
  app.exit(1)
  throw error
}

// should be the first to resolveUserDataLocation()
resolveUserDataLocation()
requireSingleInstance()
configureChromiumFlags()
configureRemoteDebugging()
initCrashTelemetry()
// Freeze the path registry — bootstrap() asserts this completed.
application.initPathRegistry()
const isolatedRestoreSession = prepareBackupRestoreSession()
initSentry()
// Privileged schemes must be declared before the app is ready, and only ONCE per
// process — startApp() itself awaits app.whenReady(), so this cannot move in there.
protocol.registerSchemesAsPrivileged([
  CHERRY_MEDIA_SCHEME_DECLARATION,
  MINI_APP_SCHEME_DECLARATION,
  MCP_APP_SCHEME_DECLARATION
])

const logger = loggerService.withContext('MainEntry')

const startApp = async () => {
  // Single startup state machine: pending update transactions are reconciled,
  // then reset, relocation, restore and legacy gates run before Electron is
  // ready or any service opens user files. Only after every gate finishes may
  // the trusted-device auto-unlock derive a DEK from the final vault state.
  const startup = await runPrebootAutoUnlockSequence({
    runUpdaterPrebootGate,
    // Reset before backup, migration, or services open user data.
    runDataReset,
    // userData relocation: a pending/failed relocation makes this a dedicated
    // relocation launch (execute or explain, then relaunch) before any service
    // opens files under the source tree. See services/userDataRelocation/README.md.
    runUserDataRelocation,
    // Backup-restore gate: swap in a staged restored DB (if any) before the v2
    // migration gate reads the DB. An isolated restore launch must relaunch
    // before services can use the path registry's original session snapshot.
    runBackupRestoreGate: () => runBackupRestoreGate(isolatedRestoreSession),
    runLegacyUpgradeGate,
    beforeReady: async () => {
      // The toolkit uses the executable path in development, which can exceed Windows' AUMID limit.
      // Establish the edition identity before bootstrap creates windows or notifications.
      if (process.platform === 'win32') {
        app.setAppUserModelId(`${getApplicationId()}${app.isPackaged ? '' : '.Development'}`)
      }
      await app.whenReady()
    },
    attemptAutoUnlock: attemptCredentialVaultAutoUnlock,
    onAutoUnlockError: (error) => {
      logger.warn('Credential vault auto-unlock skipped', error as Error)
    }
  })
  if (startup.status === 'handled') return
  const autoUnlockedFromTrustedDevice = startup.autoUnlocked

  application.registerAll(serviceList)
  const bootstrapPromise = application.bootstrap(watchDatabaseUpgradeWindow)

  // Wait for lifecycle bootstrap (all core services are now ready)
  await bootstrapPromise

  // Record current version for upgrade-path tracking
  versionService.recordCurrentVersion()

  if (autoUnlockedFromTrustedDevice) {
    try {
      await completeCredentialVaultAutoUnlock()
    } catch (error) {
      logger.warn('Credential vault auto-unlock migration skipped', error as Error)
    }
  }

  // Legacy monolithic IPC registration — causes timing coupling between
  // bootstrap and IPC readiness. TODO(v2): decompose into per-service
  // ipcHandle/ipcOn inside lifecycle services.
  await registerIpc()

  // Only after services, migrations and IPC are healthy may a pending update
  // be committed; failures reach this catch and leave rollback enabled.
  await completeUpdaterStartupHealth()
}

// Top-level safety net: bootstrap() handles known fatal errors internally
// (ServiceInitError → dialog → exit/relaunch), so this catch only fires
// for unexpected errors that escape the normal handling path.
startApp().catch(async (error) => {
  await reportUpdaterStartupFailure(error)
  logger.error('Fatal startup error:', error)
  application.forceExit(1)
})
