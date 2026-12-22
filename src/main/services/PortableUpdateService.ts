import fs from 'node:fs'

import { app, net } from 'electron'

import { application } from '@application'
import { loggerService } from '@logger'
import { BaseService, DependsOn, Injectable, Phase, ServicePhase } from '@main/core/lifecycle'
import { PORTABLE_PATHS } from '@main/core/paths/constants'
import { WindowType } from '@main/core/window/types'
import { defaultAuthenticodeVerifier } from '@main/updater/authenticode'
import { ALLOWED_DOWNLOAD_HOSTS, isNativeUpdaterRuntimeEnabled } from '@main/updater/config'
import { PortableUpdaterEngine } from '@main/updater/engine'
import { enrollFromLocalBootstrap, hasLocalBootstrapBundle } from '@main/updater/enrollment'
import { spawnUpdaterHelperDetached, writeHelperBundle, type HelperAuthority } from '@main/updater/helper'
import { UpdaterHttpClient } from '@main/updater/network'
import { readUpdaterState } from '@main/updater/state'
import type { NativeUpdaterProgress, NativeUpdaterState, UpdaterSettingsRecord } from '@shared/updater/types'
import type { UpdateChannel } from '@shared/updater/versions'
import { CHATSY_APP_UPDATES_ENABLED } from '@shared/utils/constants'

const logger = loggerService.withContext('PortableUpdateService')
const AUTO_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000

@Injectable('PortableUpdateService')
@ServicePhase(Phase.WhenReady)
@DependsOn(['IpcApiService'])
export class PortableUpdateService extends BaseService {
  private engine: PortableUpdaterEngine | null = null
  private autoCheckTimer: NodeJS.Timeout | null = null
  private helperLaunchRegistered = false
  private helperAuthority: HelperAuthority | undefined

  protected onInit(): void {
    try {
      const portableRoot = PORTABLE_PATHS?.root
      if (!portableRoot) {
        logger.info('Native Updater disabled: non-portable deployment')
        return
      }
      const enabled = isNativeUpdaterRuntimeEnabled(CHATSY_APP_UPDATES_ENABLED)
      const helperBytesEstimate = fs.statSync(process.execPath).size + 64 * 1024
      this.engine = new PortableUpdaterEngine({
        root: portableRoot,
        currentVersion: app.getVersion(),
        enabled,
        helperBytesEstimate,
        requireFullPortableLayout: true,
        http: new UpdaterHttpClient({
          fetchImpl: (url, init) => net.fetch(url, init),
          allowedHosts: ALLOWED_DOWNLOAD_HOSTS
        }),
        authenticodeVerifier: defaultAuthenticodeVerifier,
        prepareHelperBundle: (root, _transactionId, authority) => {
          this.helperAuthority = authority
          writeHelperBundle(root, { authority })
        },
        onStateChange: (state) => this.broadcastState(state),
        onProgress: (progress) => this.broadcastProgress(progress)
      })
      logger.info('Native Updater engine initialized', {
        enabled,
        channel: this.engine.getSettings().channel
      })
      if (enabled) {
        this.tryEnrollFromLocalBootstrap(portableRoot)
      }
    } catch (error) {
      logger.error('Failed to initialize Native Updater engine', error as Error)
      this.engine = null
    }
  }

  protected async onAllReady(): Promise<void> {
    if (!this.engine || !this.getState().enabled) return
    if (!this.engine.getSettings().autoCheck) return
    this.autoCheckTimer = setInterval(() => {
      void this.engine?.checkForUpdates()
    }, AUTO_CHECK_INTERVAL_MS)
    this.autoCheckTimer.unref?.()
    this.registerDisposable(() => {
      if (this.autoCheckTimer) clearInterval(this.autoCheckTimer)
    })
  }

  private disabledState(): NativeUpdaterState {
    return {
      schemaVersion: 1,
      enabled: false,
      currentVersion: app.getVersion(),
      platform: process.platform === 'win32' ? 'windows' : process.platform === 'linux' ? 'linux' : process.platform,
      arch: process.arch,
      channel: 'stable',
      autoCheck: false,
      phase: 'idle',
      release: null,
      downloadProgress: null,
      stagedVersion: null,
      pendingTransaction: null,
      recoveryRequired: false,
      lastError: null,
      lastCheckedAt: null,
      statusMessage: null
    }
  }

  private broadcastState(state: NativeUpdaterState): void {
    try {
      application.get('IpcApiService').broadcastToType(WindowType.Main, 'app.updater.native.state', state)
    } catch (error) {
      logger.debug('Native Updater state broadcast skipped', error as Error)
    }
  }

  private broadcastProgress(progress: NativeUpdaterProgress): void {
    try {
      application.get('IpcApiService').broadcastToType(WindowType.Main, 'app.updater.native.progress', progress)
    } catch (error) {
      logger.debug('Native Updater progress broadcast skipped', error as Error)
    }
  }

  private tryEnrollFromLocalBootstrap(portableRoot: string): void {
    if (!hasLocalBootstrapBundle(portableRoot)) return
    const stateRead = readUpdaterState(portableRoot)
    if (stateRead.status === 'ok' && stateRead.state.lastHealthyRelease !== null) return
    try {
      const result = enrollFromLocalBootstrap({
        root: portableRoot,
        currentVersion: app.getVersion()
      })
      logger.info('Native Updater bootstrap enrollment verified', {
        version: result.version,
        channel: result.channel,
        rootVersion: result.rootVersion,
        alreadyEnrolled: result.alreadyEnrolled
      })
    } catch (error) {
      logger.warn('Native Updater bootstrap enrollment rejected; updater remains fail-closed', {
        message: error instanceof Error ? error.message : String(error)
      })
    }
  }

  public getState(): NativeUpdaterState {
    if (!this.engine) return this.disabledState()
    return this.engine.getState()
  }

  public async checkForUpdates(): Promise<NativeUpdaterState> {
    if (!this.engine) return this.disabledState()
    if (this.engine.getState().enabled && PORTABLE_PATHS) {
      this.tryEnrollFromLocalBootstrap(PORTABLE_PATHS.root)
    }
    return this.engine.checkForUpdates()
  }

  public async setChannel(channel: UpdateChannel, confirm: boolean): Promise<NativeUpdaterState> {
    if (!this.engine) return this.disabledState()
    return this.engine.setChannel(channel, confirm)
  }

  public async setAutoCheck(enabled: boolean): Promise<NativeUpdaterState> {
    if (!this.engine) return this.disabledState()
    const state = await this.engine.setAutoCheck(enabled)
    if (this.autoCheckTimer) {
      clearInterval(this.autoCheckTimer)
      this.autoCheckTimer = null
    }
    if (state.enabled && state.autoCheck) {
      this.autoCheckTimer = setInterval(() => {
        void this.engine?.checkForUpdates()
      }, AUTO_CHECK_INTERVAL_MS)
      this.autoCheckTimer.unref?.()
    }
    return state
  }

  public async downloadUpdate(version: string): Promise<NativeUpdaterState> {
    if (!this.engine) return this.disabledState()
    return this.engine.downloadUpdate(version)
  }

  public cancelDownload(): NativeUpdaterState {
    if (!this.engine) return this.disabledState()
    return this.engine.cancelDownload()
  }

  public discardStaged(): NativeUpdaterState {
    if (!this.engine) return this.disabledState()
    return this.engine.discardStaged()
  }

  public async installUpdate(): Promise<void> {
    if (!this.engine || !PORTABLE_PATHS) {
      throw new Error('Native Updater is not available in this deployment')
    }
    const result = await this.engine.installUpdate()
    if (!result.started || !result.transactionId) {
      throw new Error(result.state.lastError?.message ?? 'Unable to start the staged update')
    }
    const root = PORTABLE_PATHS.root
    const transactionId = result.transactionId
    if (!this.helperLaunchRegistered) {
      this.helperLaunchRegistered = true
      // oxlint-disable-next-line lifecycle/no-direct-quit -- helper must spawn after lifecycle shutdown, just before process exit
      app.once('will-quit', () => {
        try {
          spawnUpdaterHelperDetached(root, {
            mode: 'apply',
            transactionId,
            waitPid: process.pid,
            authority: this.helperAuthority
          })
        } catch (error) {
          logger.error('Failed to spawn Native Updater helper', error as Error)
        }
      })
    }
    application.markQuitting()
    setImmediate(() => application.quit('user'))
  }

  public getSettings(): UpdaterSettingsRecord | null {
    return this.engine ? this.engine.getSettings() : null
  }
}
