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
import { sanitizeProcessEnv } from '@main/core/preboot/sanitizeProcessEnv'
import { requireSingleInstance } from '@main/core/preboot/singleInstance'
import {
  completeUpdaterStartupHealth,
  reportUpdaterStartupFailure,
  runUpdaterPrebootGate
} from '@main/core/preboot/updaterGate'
import { resolveUserDataLocation } from '@main/core/preboot/userDataLocation'
import { MINI_APP_SCHEME_DECLARATION } from '@main/features/miniApp/runtime/protocol'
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

// Strip NUL bytes from inherited env before path resolution, bootstrap, or any child spawn.
sanitizeProcessEnv()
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
  // Pending native update transactions are reconciled before any data reset,
  // restore promotion, migration or service opens user files.
  const updaterResult = await runUpdaterPrebootGate()
  if (updaterResult === 'handled') return

  // Reset before backup, migration, or services open user data.
  runDataReset()

  // userData relocation: a pending/failed relocation makes this a dedicated
  // relocation launch (execute or explain, then relaunch) before any service
  // opens files under the source tree. See services/userDataRelocation/README.md.
  const relocationResult = await runUserDataRelocation()
  if (relocationResult === 'handled') return

  // Backup-restore gate: swap in a staged restored DB (if any) before the v2
  // migration gate reads the DB. An isolated restore launch must relaunch
  // before services can use the path registry's original session snapshot.
  const restoreResult = await runBackupRestoreGate(isolatedRestoreSession)
  if (restoreResult === 'handled') return

  const upgradeResult = await runLegacyUpgradeGate()
  if (upgradeResult === 'handled') return

  // The toolkit uses the executable path in development, which can exceed Windows' AUMID limit.
  // Establish the edition identity before bootstrap creates windows or notifications.
  if (process.platform === 'win32') {
    app.setAppUserModelId(`${getApplicationId()}${app.isPackaged ? '' : '.Development'}`)
  }

  application.registerAll(serviceList)
  const bootstrapPromise = application.bootstrap(watchDatabaseUpgradeWindow)

  await app.whenReady()
  // Wait for lifecycle bootstrap (all core services are now ready)
  await bootstrapPromise

  // Complete cleanup from a vault reset interrupted after the new vault was installed.
  try {
    const { recoverPendingVaultReset } = await import('@main/services/credentials/credentialVaultService')
    await recoverPendingVaultReset()
  } catch (error) {
    logger.error('Pending credential vault reset recovery failed', error as Error)
  }

  // Attempt non-fatal OS-keystore auto-unlock if the user opted to remember the Vault password on this computer.
  try {
    const { credentialVault } = await import('@main/services/credentials/credentialVault')
    credentialVault.tryAutoUnlockRemembered()
  } catch (error) {
    logger.warn('Vault auto-unlock skipped', error as Error)
  }

  // Record current version for upgrade-path tracking
  versionService.recordCurrentVersion()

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
