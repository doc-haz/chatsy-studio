import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge, Button, Switch } from '@cherrystudio/ui'
import {
  SettingDivider,
  SettingGroup,
  SettingRow,
  SettingRowTitle,
  SettingTitle
} from '@renderer/components/SettingsPrimitives'
import { ipcApi, useIpcOn } from '@renderer/ipc'
import type { ThemeMode } from '@shared/data/preference/preferenceTypes'
import type { NativeUpdaterState } from '@shared/updater/types'
import type { UpdateChannel } from '@shared/updater/versions'

import { settingsFlatDividerClassName, settingsFlatGroupClassName } from '../settingsStyles'

const CHANNELS: readonly UpdateChannel[] = ['stable', 'beta', 'dev']
const CHANNEL_LABEL_KEYS: Record<UpdateChannel, string> = {
  stable: 'settings.about.nativeUpdater.channel.stable',
  beta: 'settings.about.nativeUpdater.channel.beta',
  dev: 'settings.about.nativeUpdater.channel.dev'
}
const SIGNATURE_LABEL_KEYS = {
  valid: 'settings.about.nativeUpdater.signature.valid',
  unsigned: 'settings.about.nativeUpdater.signature.unsigned',
  'not-verified': 'settings.about.nativeUpdater.signature.not-verified',
  'not-applicable': 'settings.about.nativeUpdater.signature.not-applicable'
} as const

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KiB`
  return `${bytes} B`
}

function updateStateOrNull(value: unknown): NativeUpdaterState | null {
  if (value && typeof value === 'object' && 'schemaVersion' in value && 'phase' in value) {
    return value as NativeUpdaterState
  }
  return null
}

export function PortableUpdaterPanel({ theme }: { readonly theme: ThemeMode }) {
  const { t } = useTranslation()
  const [state, setState] = useState<NativeUpdaterState | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const next = updateStateOrNull(await ipcApi.request('app.updater.native.state'))
      if (next) setState(next)
    } catch {
      // An unavailable updater must not disrupt the About page.
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useIpcOn('app.updater.native.state', (next) => setState(next))
  useIpcOn('app.updater.native.progress', (progress) => {
    setState((previous) => (previous ? { ...previous, downloadProgress: progress } : previous))
  })

  const run = async (label: string, action: () => Promise<unknown>) => {
    setBusy(label)
    try {
      await action()
      await refresh()
    } finally {
      setBusy(null)
    }
  }

  if (!state) {
    return (
      <SettingGroup theme={theme} variant="plain" className={settingsFlatGroupClassName}>
        <SettingRow>
          <SettingTitle role="heading" aria-level={2}>
            {t('settings.about.nativeUpdater.title')}
          </SettingTitle>
        </SettingRow>
        <SettingDivider className={settingsFlatDividerClassName} />
        <p className="text-sm text-muted-foreground">{t('settings.about.nativeUpdater.description')}</p>
      </SettingGroup>
    )
  }

  const onChannel = (channel: UpdateChannel) => {
    if (channel === state.channel) return
    if (!window.confirm(t('settings.about.nativeUpdater.channel.confirm', { channel }))) return
    void run('channel', () => ipcApi.request('app.updater.native.channel.set', { channel, confirm: true }))
  }
  const onCheck = () => void run('check', () => ipcApi.request('app.updater.native.check'))
  const onAutoCheck = (enabled: boolean) =>
    void run('autoCheck', () => ipcApi.request('app.updater.native.auto_check.set', { enabled }))
  const onDownload = () => {
    if (!state.release) return
    const version = state.release.version
    void run('download', () => ipcApi.request('app.updater.native.download', { version }))
  }
  const onCancel = () => void run('cancel', () => ipcApi.request('app.updater.native.cancel_download'))
  const onDiscard = () => void run('discard', () => ipcApi.request('app.updater.native.discard'))
  const onInstall = () => {
    if (!window.confirm(t('settings.about.nativeUpdater.install.confirm'))) return
    setBusy('install')
    void ipcApi.request('app.updater.native.install').catch(() => setBusy(null))
  }
  const onOpenNotes = () => {
    if (state.release?.notesUrl) {
      void ipcApi.request('system.shell.open_external_website', state.release.notesUrl)
    }
  }
  const release = state.release
  const isDownloading = state.phase === 'downloading'
  const isStaged = state.phase === 'staged' || state.pendingTransaction?.phase === 'staged'
  const pending = state.pendingTransaction
  const signatureLabel = release ? t(SIGNATURE_LABEL_KEYS[release.authenticode]) : ''

  return (
    <SettingGroup theme={theme} variant="plain" className={settingsFlatGroupClassName}>
      <SettingRow>
        <div className="min-w-0">
          <SettingTitle role="heading" aria-level={2}>
            {t('settings.about.nativeUpdater.title')}
          </SettingTitle>
          <p className="text-sm text-muted-foreground">{t('settings.about.nativeUpdater.description')}</p>
        </div>
        <Badge className="ml-auto shrink-0 rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
          v{state.currentVersion}
        </Badge>
      </SettingRow>
      <SettingDivider className={settingsFlatDividerClassName} />
      {!state.enabled ? (
        <p className="text-sm text-muted-foreground">{t('settings.about.nativeUpdater.disabled')}</p>
      ) : (
        <>
          {state.recoveryRequired && (
            <p className="text-sm text-destructive">{t('settings.about.nativeUpdater.recoveryRequired')}</p>
          )}
          <SettingRow className="mt-2">
            <SettingRowTitle>{t('settings.about.nativeUpdater.channel')}</SettingRowTitle>
            <div className="ml-auto flex shrink-0 gap-1">
              {CHANNELS.map((channel) => (
                <Button
                  key={channel}
                  size="sm"
                  variant={state.channel === channel ? 'default' : 'outline'}
                  disabled={busy !== null || isDownloading}
                  onClick={() => onChannel(channel)}>
                  {t(CHANNEL_LABEL_KEYS[channel])}
                </Button>
              ))}
            </div>
          </SettingRow>
          <SettingDivider className={settingsFlatDividerClassName} />
          <SettingRow>
            <SettingRowTitle>{t('settings.about.nativeUpdater.autoCheck')}</SettingRowTitle>
            <Switch
              className="ml-auto shrink-0"
              aria-label={t('settings.about.nativeUpdater.autoCheck')}
              checked={state.autoCheck}
              onCheckedChange={onAutoCheck}
              disabled={busy !== null}
            />
          </SettingRow>
          <SettingDivider className={settingsFlatDividerClassName} />
          <SettingRow>
            <SettingRowTitle>
              {state.phase === 'checking'
                ? t('settings.about.nativeUpdater.checking')
                : t('settings.about.nativeUpdater.check')}
            </SettingRowTitle>
            <Button
              size="sm"
              variant="outline"
              className="ml-auto min-h-8 shrink-0"
              loading={state.phase === 'checking' || busy === 'check'}
              disabled={isDownloading || busy !== null}
              onClick={onCheck}>
              {t('settings.about.nativeUpdater.check')}
            </Button>
          </SettingRow>
          {state.lastError && (
            <>
              <SettingDivider className={settingsFlatDividerClassName} />
              <p className="text-sm text-destructive">
                {t('settings.about.nativeUpdater.error', {
                  code: state.lastError.code,
                  message: state.lastError.message
                })}
              </p>
            </>
          )}
          {state.phase === 'up-to-date' && (
            <p className="mt-2 text-sm text-muted-foreground">{t('settings.about.nativeUpdater.upToDate')}</p>
          )}
          {pending && (
            <p className="mt-2 text-xs text-muted-foreground">
              {t('settings.about.nativeUpdater.pending', {
                phase: pending.phase,
                from: pending.fromVersion,
                to: pending.toVersion
              })}
            </p>
          )}
          {release && (state.phase === 'available' || isDownloading || isStaged) && (
            <>
              <SettingDivider className={settingsFlatDividerClassName} />
              <div className="mt-2 space-y-1.5 text-sm">
                <div className="font-medium">
                  {t('settings.about.nativeUpdater.available')} — v{release.version} ({release.channel})
                </div>
                <div className="text-muted-foreground">
                  {t('settings.about.nativeUpdater.releasedAt')}: {release.releasedAt} ·{' '}
                  {t('settings.about.nativeUpdater.size')}: {formatBytes(release.size)}
                </div>
                <div className="text-muted-foreground">
                  {t('settings.about.nativeUpdater.signature')}:{' '}
                  {release.releaseSignature === 'ed25519-verified' ? 'Ed25519 Verificada' : 'No verificada'} ·{' '}
                  Integridad: {release.integrityVerified ? 'Verificada' : 'Pendiente'} · Authenticode: {signatureLabel}
                  {release.authenticode === 'unsigned' && release.authenticodePolicy === 'ed25519-only-stable-v1'
                    ? ' (política $0 — SmartScreen puede advertir en el primer arranque manual)'
                    : ''}
                </div>
                <div className="text-muted-foreground">
                  {t('settings.about.nativeUpdater.backup', {
                    required: t(
                      release.requiresDataBackup
                        ? 'settings.about.nativeUpdater.backup.yes'
                        : 'settings.about.nativeUpdater.backup.no'
                    )
                  })}
                </div>
                {release.notesUrl && (
                  <Button size="sm" variant="ghost" className="min-h-7 px-1" onClick={onOpenNotes}>
                    {t('settings.about.nativeUpdater.notes')}
                  </Button>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {state.phase === 'available' && (
                  <Button size="sm" disabled={busy !== null} onClick={onDownload}>
                    {t('settings.about.nativeUpdater.download')}
                  </Button>
                )}
                {isDownloading && (
                  <>
                    <span className="text-sm text-muted-foreground">
                      {t('settings.about.nativeUpdater.downloading', {
                        percent: state.downloadProgress?.percent ?? 0
                      })}
                    </span>
                    <Button size="sm" variant="outline" onClick={onCancel}>
                      {t('settings.about.nativeUpdater.cancel')}
                    </Button>
                  </>
                )}
                {isStaged && (
                  <>
                    <span className="text-sm text-muted-foreground">
                      {t('settings.about.nativeUpdater.staged', { version: state.stagedVersion ?? release.version })}
                    </span>
                    <Button size="sm" disabled={busy !== null} onClick={onInstall}>
                      {t('settings.about.nativeUpdater.install')}
                    </Button>
                    <Button size="sm" variant="outline" disabled={busy !== null} onClick={onDiscard}>
                      {t('settings.about.nativeUpdater.discard')}
                    </Button>
                  </>
                )}
              </div>
              {isDownloading && state.downloadProgress && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {t('settings.about.nativeUpdater.downloadProgress', {
                    received: state.downloadProgress.receivedBytes,
                    total: state.downloadProgress.totalBytes
                  })}
                </p>
              )}
            </>
          )}
        </>
      )}
    </SettingGroup>
  )
}
