import { Lock, LockOpen, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label
} from '@cherrystudio/ui'
import { ipcApi } from '@renderer/ipc'
import { formatErrorMessage } from '@renderer/utils/error'
import type { OutputFor } from '@shared/ipc/types'

type VaultStatus = OutputFor<'credential_vault.status.get'>
type BackupEntry = OutputFor<'credential_vault.list_backups'>[number]

export function CredentialVaultPanel({ onStatusChange }: { onStatusChange?: (status: VaultStatus) => void }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<VaultStatus | null>(null)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('')
  const [backupPassword, setBackupPassword] = useState('')
  const [rememberPassword, setRememberPassword] = useState(false)
  const [backups, setBackups] = useState<BackupEntry[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const applyStatus = useCallback(
    (next: VaultStatus) => {
      setStatus(next)
      emitVaultStatusChanged(next)
      onStatusChange?.(next)
    },
    [onStatusChange]
  )

  const refreshBackups = useCallback(async () => {
    try {
      setBackups(await ipcApi.request('credential_vault.list_backups'))
    } catch {
      setBackups([])
    }
  }, [])

  useEffect(() => {
    void ipcApi
      .request('credential_vault.status.get')
      .then(applyStatus)
      .catch((cause) => setError(formatErrorMessage(cause)))
  }, [applyStatus])

  useEffect(() => {
    if (status?.status === 'unlocked') void refreshBackups()
  }, [refreshBackups, status?.status])

  const run = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
    } catch (cause) {
      setError(formatErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const minimumLength = status?.minPasswordLength ?? 8

  const initialize = () =>
    run(async () => {
      if (password.length < minimumLength) {
        setError(t('settings.credential_vault.password_too_short', { min: minimumLength }))
        return
      }
      if (password !== confirmPassword) {
        setError(t('settings.credential_vault.password_mismatch'))
        return
      }
      const result = await ipcApi.request('credential_vault.initialize', {
        password,
        ...(rememberPassword ? { remember: true } : {})
      })
      setPassword('')
      setConfirmPassword('')
      setRememberPassword(false)
      applyStatus(result.status)
      setNotice(t('settings.credential_vault.initialized'))
    })

  const unlock = () =>
    run(async () => {
      const result = await ipcApi.request('credential_vault.unlock', {
        password,
        ...(rememberPassword ? { remember: true } : {})
      })
      setPassword('')
      setRememberPassword(false)
      applyStatus(result.status)
      setNotice(t('settings.credential_vault.unlocked_notice'))
    })

  const lock = () =>
    run(async () => {
      const next = await ipcApi.request('credential_vault.lock')
      applyStatus(next)
      setNotice(t('settings.credential_vault.locked_notice'))
    })

  const forgetRemembered = () =>
    run(async () => {
      const next = await ipcApi.request('credential_vault.forget_remembered')
      applyStatus(next)
      setNotice(t('settings.credential_vault.remembered_forgotten'))
    })

  const changePassword = () =>
    run(async () => {
      if (newPassword.length < minimumLength) {
        setError(t('settings.credential_vault.password_too_short', { min: minimumLength }))
        return
      }
      if (newPassword !== newPasswordConfirm) {
        setError(t('settings.credential_vault.password_mismatch'))
        return
      }
      const next = await ipcApi.request('credential_vault.change_password', { newPassword })
      setNewPassword('')
      setNewPasswordConfirm('')
      applyStatus(next)
      setNotice(t('settings.credential_vault.password_changed'))
    })

  const exportBackup = () =>
    run(async () => {
      if (backupPassword.length < minimumLength) {
        setError(t('settings.credential_vault.password_too_short', { min: minimumLength }))
        return
      }
      const result = await ipcApi.request('credential_vault.export_backup', { password: backupPassword })
      await refreshBackups()
      setNotice(t('settings.credential_vault.backup_exported', { fileName: result.fileName }))
    })

  const restoreBackup = (fileName: string) =>
    run(async () => {
      await ipcApi.request('credential_vault.restore_backup', { fileName, password: backupPassword })
      setBackupPassword('')
      setNotice(t('settings.credential_vault.backup_restored'))
    })

  if (!status) {
    return <div className="text-xs text-muted-foreground">{error || t('common.loading')}</div>
  }

  return (
    <div className="flex flex-col gap-3 text-sm" data-testid="credential-vault-panel">
      <div className="flex flex-wrap items-center gap-2">
        {status.status === 'unlocked' ? (
          <LockOpen className="size-4 text-success" aria-hidden="true" />
        ) : (
          <Lock className="size-4 text-muted-foreground" aria-hidden="true" />
        )}
        <span className="font-medium">
          {status.status === 'unlocked'
            ? t('settings.credential_vault.status.unlocked')
            : status.status === 'locked'
              ? t('settings.credential_vault.status.locked')
              : t('settings.credential_vault.status.uninitialized')}
        </span>
        {status.portable ? (
          <span className="text-xs text-muted-foreground">{t('settings.credential_vault.portable_badge')}</span>
        ) : null}
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        {t('settings.credential_vault.encryption_scope_notice')}
      </p>

      {status.status === 'uninitialized' ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            void initialize()
          }}>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t('settings.credential_vault.uninitialized_description', { min: minimumLength })}
          </p>
          <Label htmlFor="vault-master-password" className="text-xs text-muted-foreground">
            {t('settings.credential_vault.master_password')}
          </Label>
          <Input
            id="vault-master-password"
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            value={password}
            disabled={busy}
            onChange={(event) => setPassword(event.target.value)}
            className="h-8"
          />
          <Label htmlFor="vault-master-password-confirm" className="text-xs text-muted-foreground">
            {t('settings.credential_vault.confirm_password')}
          </Label>
          <Input
            id="vault-master-password-confirm"
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            value={confirmPassword}
            disabled={busy}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className="h-8"
          />
          <label className="flex items-start gap-2 pt-1 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={rememberPassword}
              disabled={busy || !status.rememberAvailable}
              onChange={(event) => setRememberPassword(event.target.checked)}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium text-foreground">{t('settings.credential_vault.remember_password')}</span>
              <span className="block text-[11px] leading-relaxed">
                {status.rememberAvailable
                  ? t('settings.credential_vault.remember_password_hint')
                  : t('settings.credential_vault.remember_password_unavailable')}
              </span>
            </span>
          </label>
          <div>
            <Button type="submit" size="sm" className="h-8" disabled={busy} loading={busy}>
              <ShieldCheck className="size-4" />
              {t('settings.credential_vault.initialize')}
            </Button>
          </div>
        </form>
      ) : null}

      {status.status === 'locked' ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            void unlock()
          }}>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t('settings.credential_vault.locked_description')}
          </p>
          <Label htmlFor="vault-unlock-password" className="text-xs text-muted-foreground">
            {t('settings.credential_vault.master_password')}
          </Label>
          <Input
            id="vault-unlock-password"
            type="password"
            autoComplete="current-password"
            spellCheck={false}
            value={password}
            disabled={busy}
            onChange={(event) => setPassword(event.target.value)}
            className="h-8"
          />
          <label className="flex items-start gap-2 pt-1 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={rememberPassword}
              disabled={busy || !status.rememberAvailable}
              onChange={(event) => setRememberPassword(event.target.checked)}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium text-foreground">{t('settings.credential_vault.remember_password')}</span>
              <span className="block text-[11px] leading-relaxed">
                {status.rememberAvailable
                  ? t('settings.credential_vault.remember_password_hint')
                  : t('settings.credential_vault.remember_password_unavailable')}
              </span>
            </span>
          </label>
          <div>
            <Button type="submit" size="sm" className="h-8" disabled={busy} loading={busy}>
              <LockOpen className="size-4" />
              {t('settings.credential_vault.unlock')}
            </Button>
          </div>
        </form>
      ) : null}

      {status.status === 'unlocked' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8"
              disabled={busy}
              onClick={() => void lock()}>
              <Lock className="size-4" />
              {t('settings.credential_vault.lock')}
            </Button>
            {status.remembered ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8"
                disabled={busy}
                onClick={() => void forgetRemembered()}>
                {t('settings.credential_vault.forget_password')}
              </Button>
            ) : null}
          </div>
          {status.remembered ? (
            <p className="text-[11px] text-muted-foreground">{t('settings.credential_vault.remembered_active')}</p>
          ) : null}

          <div className="flex flex-col gap-2 border-t border-border-subtle pt-3">
            <div className="text-xs font-medium">{t('settings.credential_vault.change_password')}</div>
            <Input
              type="password"
              aria-label={t('settings.credential_vault.new_password')}
              placeholder={t('settings.credential_vault.new_password')}
              autoComplete="new-password"
              spellCheck={false}
              value={newPassword}
              disabled={busy}
              onChange={(event) => setNewPassword(event.target.value)}
              className="h-8"
            />
            <Input
              type="password"
              aria-label={t('settings.credential_vault.confirm_password')}
              placeholder={t('settings.credential_vault.confirm_password')}
              autoComplete="new-password"
              spellCheck={false}
              value={newPasswordConfirm}
              disabled={busy}
              onChange={(event) => setNewPasswordConfirm(event.target.value)}
              className="h-8"
            />
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8"
                disabled={busy}
                onClick={() => void changePassword()}>
                {t('settings.credential_vault.change_password_button')}
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-border-subtle pt-3">
            <div className="text-xs font-medium">{t('settings.credential_vault.backup_title')}</div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('settings.credential_vault.backup_description')}
            </p>
            <Input
              type="password"
              aria-label={t('settings.credential_vault.backup_password')}
              placeholder={t('settings.credential_vault.backup_password')}
              autoComplete="new-password"
              spellCheck={false}
              value={backupPassword}
              disabled={busy}
              onChange={(event) => setBackupPassword(event.target.value)}
              className="h-8"
            />
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8"
                disabled={busy}
                onClick={() => void exportBackup()}>
                {t('settings.credential_vault.export_backup')}
              </Button>
            </div>
            <div className="flex flex-col gap-1">
              {backups.length === 0 ? (
                <div className="text-xs text-muted-foreground">{t('settings.credential_vault.backup_list_empty')}</div>
              ) : (
                backups.map((backup) => (
                  <div key={backup.fileName} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-xs">{backup.fileName}</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={busy || !backupPassword}
                      onClick={() => void restoreBackup(backup.fileName)}>
                      {t('settings.credential_vault.restore_backup')}
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs text-error">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="text-xs text-success">
          {notice}
        </p>
      ) : null}
    </div>
  )
}

const VAULT_STATUS_EVENT = 'chatsy:credential-vault-status-changed'

function emitVaultStatusChanged(status: VaultStatus) {
  window.dispatchEvent(new CustomEvent<VaultStatus>(VAULT_STATUS_EVENT, { detail: status }))
}

export function CredentialVaultBanner() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<VaultStatus | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const refresh = () => {
      void ipcApi
        .request('credential_vault.status.get')
        .then(setStatus)
        .catch(() => setStatus(null))
    }
    const handleStatusEvent = (event: Event) => {
      const detail = (event as CustomEvent<VaultStatus>).detail
      if (detail) setStatus(detail)
      else refresh()
    }
    refresh()
    window.addEventListener(VAULT_STATUS_EVENT, handleStatusEvent)
    const timer = window.setInterval(refresh, 15_000)
    return () => {
      window.removeEventListener(VAULT_STATUS_EVENT, handleStatusEvent)
      window.clearInterval(timer)
    }
  }, [])

  if (!status || dismissed || status.status === 'unlocked') return null
  const message =
    status.status === 'uninitialized'
      ? t('settings.credential_vault.banner_uninitialized')
      : t('settings.credential_vault.banner_locked')

  return (
    <>
      <div
        className="mx-(--shell-content-inset) mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/95 px-3 py-2 text-xs shadow-xs"
        data-testid="credential-vault-banner">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="font-medium text-foreground">{t('settings.credential_vault.title')}</span>
          <span className="min-w-0 truncate text-muted-foreground">{message}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button type="button" size="sm" className="h-7 text-xs" onClick={() => setOpen(true)}>
            {t('settings.credential_vault.open')}
          </Button>
          <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setDismissed(true)}>
            {t('settings.credential_vault.later')}
          </Button>
        </div>
      </div>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) {
            void ipcApi
              .request('credential_vault.status.get')
              .then(setStatus)
              .catch(() => undefined)
          }
        }}>
        <DialogContent size="compact" className="max-h-[90vh] overflow-y-auto" closeLabel={t('common.close')}>
          <DialogHeader>
            <DialogTitle>{t('settings.credential_vault.title')}</DialogTitle>
            <DialogDescription>{t('settings.credential_vault.banner_description')}</DialogDescription>
          </DialogHeader>
          <CredentialVaultPanel
            onStatusChange={(next) => {
              setStatus(next)
              emitVaultStatusChanged(next)
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
