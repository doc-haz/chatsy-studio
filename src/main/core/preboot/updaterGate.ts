import { app, dialog } from 'electron'

import { loggerService } from '@logger'
import { PORTABLE_PATHS } from '@main/core/paths/constants'
import { isNativeUpdaterRuntimeEnabled } from '@main/updater/config'
import { enrollFromLocalBootstrap, hasLocalBootstrapBundle } from '@main/updater/enrollment'
import {
  cleanupCommittedArtifacts,
  completeUpdaterHealthCheck,
  inspectUpdaterStartup,
  pendingHealthTransactionId
} from '@main/updater/health'
import { spawnUpdaterHelperDetached } from '@main/updater/helper'
import { confirmHealthyInstallation, readUpdaterState } from '@main/updater/state'
import { CHATSY_APP_UPDATES_ENABLED } from '@shared/utils/constants'

const logger = loggerService.withContext('UpdaterPrebootGate')
let pendingHealthTransaction: string | null = null

function failClosed(title: string, detail: string): void {
  logger.error(`${title}: ${detail}`)
  dialog.showErrorBox(title, detail)
  // oxlint-disable-next-line lifecycle/no-direct-quit -- preboot gate runs before lifecycle services exist
  app.exit(1)
}

/**
 * Preboot gate that runs before data reset, restore promotion, migrations and
 * services. It never depends on lifecycle services; recovery is delegated to
 * the helper copied outside the replaced application tree.
 */
export async function runUpdaterPrebootGate(): Promise<'handled' | 'continue'> {
  if (!PORTABLE_PATHS) return 'continue'
  const inspection = inspectUpdaterStartup({
    root: PORTABLE_PATHS.root,
    currentVersion: app.getVersion()
  })
  if (inspection.action === 'continue') {
    if (inspection.transaction?.phase === 'committed') {
      try {
        cleanupCommittedArtifacts(PORTABLE_PATHS.root, inspection.transaction.transactionId)
      } catch {
        // A later boot or helper retries cleanup; never block startup for stale artifacts.
      }
    }
    pendingHealthTransaction = inspection.pendingHealthTransactionId ?? null
    if (pendingHealthTransaction) {
      logger.info('Native Updater first boot detected; health marker pending', {
        transactionId: pendingHealthTransaction
      })
    }
    return 'continue'
  }
  if (inspection.action === 'blocked') {
    failClosed(
      'CHATSY STUDIO — Actualización pendiente',
      `La transacción de actualización requiere recuperación manual (${inspection.reason}). No se modificaron tus datos; conserva chatsy-data y los respaldos antes de continuar.`
    )
    return 'handled'
  }
  try {
    spawnUpdaterHelperDetached(PORTABLE_PATHS.root, {
      mode: 'recover',
      currentVersion: app.getVersion(),
      waitPid: process.pid
    })
    logger.info('Native Updater recovery helper launched', { reason: inspection.reason })
  } catch (error) {
    failClosed(
      'CHATSY STUDIO — No se pudo recuperar la actualización',
      `No se pudo iniciar el asistente de recuperación: ${error instanceof Error ? error.message : String(error)}. Tus datos permanecen en chatsy-data.`
    )
    return 'handled'
  }
  // oxlint-disable-next-line lifecycle/no-direct-quit -- preboot recovery gate exits so the external helper can swap/relaunch
  app.exit(0)
  return 'handled'
}

/** Called after bootstrap + IPC registration: DB migrations/seeds already succeeded. */
export async function completeUpdaterStartupHealth(): Promise<void> {
  if (!PORTABLE_PATHS) return
  const transactionId = pendingHealthTransaction ?? pendingHealthTransactionId(PORTABLE_PATHS.root, app.getVersion())
  if (transactionId) {
    try {
      completeUpdaterHealthCheck(PORTABLE_PATHS.root, {
        transactionId,
        version: app.getVersion(),
        status: 'ok'
      })
      pendingHealthTransaction = null
      logger.info('Native Updater health marker written', { transactionId })
    } catch (error) {
      logger.error('Failed to write Native Updater health marker', error as Error)
    }
  }
  try {
    // Seed a fresh install's watermark or confirm an ordinary healthy launch.
    // Missing state with history or corrupt state stays untouched and fail-closed.
    const confirmation = confirmHealthyInstallation(PORTABLE_PATHS.root, app.getVersion())
    if (confirmation.action === 'blocked-missing-with-history' || confirmation.action === 'blocked-corrupt') {
      logger.warn('Native Updater anti-replay state unavailable; updates will fail closed', {
        action: confirmation.action,
        reason: confirmation.reason
      })
    } else if (
      isNativeUpdaterRuntimeEnabled(CHATSY_APP_UPDATES_ENABLED) &&
      hasLocalBootstrapBundle(PORTABLE_PATHS.root)
    ) {
      const stateRead = readUpdaterState(PORTABLE_PATHS.root)
      if (stateRead.status === 'ok' && stateRead.state.lastHealthyRelease === null) {
        try {
          const enrolled = enrollFromLocalBootstrap({
            root: PORTABLE_PATHS.root,
            currentVersion: app.getVersion()
          })
          logger.info('Native Updater initial bootstrap enrolled', {
            version: enrolled.version,
            channel: enrolled.channel,
            rootVersion: enrolled.rootVersion
          })
        } catch (error) {
          logger.warn('Native Updater bootstrap enrollment rejected; updates stay fail-closed', {
            message: error instanceof Error ? error.message : String(error)
          })
        }
      }
    }
  } catch (error) {
    logger.error('Failed to reconcile Native Updater healthy state', error as Error)
  }
}

export async function reportUpdaterStartupFailure(error: unknown): Promise<void> {
  if (!PORTABLE_PATHS) return
  const transactionId = pendingHealthTransaction ?? pendingHealthTransactionId(PORTABLE_PATHS.root, app.getVersion())
  if (!transactionId) return
  try {
    completeUpdaterHealthCheck(PORTABLE_PATHS.root, {
      transactionId,
      version: app.getVersion(),
      status: 'failed',
      detail: error instanceof Error ? error.message : String(error)
    })
  } catch (markerError) {
    logger.error('Failed to write Native Updater failure health marker', markerError as Error)
  }
}
