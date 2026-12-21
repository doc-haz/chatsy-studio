import { Lock, LockOpen, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  Button,
  ControlRow,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  RadioGroup,
  RadioGroupItem
} from '@cherrystudio/ui'
import { ipcApi } from '@renderer/ipc'
import { formatErrorMessage } from '@renderer/utils/error'
import type { OutputFor } from '@shared/ipc/types'

type VaultStatus = OutputFor<'credential_vault.status.get'>
type BackupEntry = OutputFor<'credential_vault.list_backups'>[number]
type AuthorizationEntry = OutputFor<'credential_vault.trusted_devices.list'>[number]
type UnlockMode = VaultStatus['unlockMode']
type PersistentUnlockMode = Exclude<UnlockMode, 'always_ask' | 'session'>

const UNLOCK_MODES: readonly UnlockMode[] = ['always_ask', 'session', '24h', '7d', 'until_revoked']
const PERSISTENT_UNLOCK_MODES = new Set<UnlockMode>(['24h', '7d', 'until_revoked'])
const MODALITY_KEYS: Record<UnlockMode, string> = {
  always_ask: 'settings.credential_vault.modality.always_ask',
  session: 'settings.credential_vault.modality.session',
  '24h': 'settings.credential_vault.modality.24h',
  '7d': 'settings.credential_vault.modality.7d',
  until_revoked: 'settings.credential_vault.modality.until_revoked'
}
const AUTHORIZATION_STATUS_KEYS: Record<AuthorizationEntry['status'], string> = {
  active: 'settings.credential_vault.authorization_status.active',
  expired: 'settings.credential_vault.authorization_status.expired',
  corrupt: 'settings.credential_vault.authorization_status.corrupt',
  unverified: 'settings.credential_vault.authorization_status.unverified'
}

function isPersistentMode(mode: UnlockMode): mode is PersistentUnlockMode {
  return PERSISTENT_UNLOCK_MODES.has(mode)
}

function formatDateTime(value: string | null | undefined, language: string | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  try {
    return new Intl.DateTimeFormat(language || undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
  } catch {
    return date.toLocaleString()
  }
}

export function CredentialVaultPanel({ onStatusChange }: { onStatusChange?: (status: VaultStatus) => void }) {
  const { t, i18n } = useTranslation()
  const [status, setStatus] = useState<VaultStatus | null>(null)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('')
  const [backupPassword, setBackupPassword] = useState('')
  const [backups, setBackups] = useState<BackupEntry[]>([])
  const [authorizations, setAuthorizations] = useState<AuthorizationEntry[]>([])
  const [unlockMode, setUnlockMode] = useState<UnlockMode>('always_ask')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const applyStatus = useCallback(
    (next: VaultStatus) => {
      setStatus(next)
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

  const refreshAuthorizations = useCallback(async () => {
    try {
      setAuthorizations(await ipcApi.request('credential_vault.trusted_devices.list'))
    } catch {
      setAuthorizations([])
    }
  }, [])

  useEffect(() => {
    void ipcApi
      .request('credential_vault.status.get')
      .then(applyStatus)
      .catch((cause) => setError(formatErrorMessage(cause)))
  }, [applyStatus])

  useEffect(() => {
    void refreshAuthorizations()
  }, [refreshAuthorizations, status?.status, status?.generation, status?.trustedDeviceError])

  useEffect(() => {
    if (status && (!status.trustedDeviceAvailable || status.strictMode) && isPersistentMode(unlockMode)) {
      setUnlockMode('always_ask')
    }
  }, [status, unlockMode])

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
  const currentAuthorization = status?.currentAuthorization
  const currentModalityLabel = status ? t(MODALITY_KEYS[status.unlockMode]) : t(MODALITY_KEYS.always_ask)

  const authorizationStatusLabel = useCallback(
    (authStatus: AuthorizationEntry['status']) => t(AUTHORIZATION_STATUS_KEYS[authStatus]),
    [t]
  )

  const authorizationDates = useCallback(
    (entry: { authorizedAt?: string | null; expiresAt?: string | null; modality?: string | null }) => {
      const parts: string[] = []
      if (entry.authorizedAt) {
        parts.push(
          t('settings.credential_vault.authorized_at', { date: formatDateTime(entry.authorizedAt, i18n.language) })
        )
      }
      if (entry.expiresAt) {
        parts.push(t('settings.credential_vault.expires_at', { date: formatDateTime(entry.expiresAt, i18n.language) }))
      } else if (entry.modality === 'until_revoked') {
        parts.push(t('settings.credential_vault.until_revoked'))
      }
      return parts
    },
    [i18n.language, t]
  )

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
      const result = await ipcApi.request('credential_vault.initialize', { password })
      setPassword('')
      setConfirmPassword('')
      applyStatus(result.status)
      setNotice(t('settings.credential_vault.initialized'))
    })

  const unlock = () =>
    run(async () => {
      const result = await ipcApi.request('credential_vault.unlock', {
        password,
        modality: unlockMode
      })
      setPassword('')
      setUnlockMode('always_ask')
      applyStatus(result.status)
      setNotice(t('settings.credential_vault.unlocked_notice'))
    })

  const lock = () =>
    run(async () => {
      const next = await ipcApi.request('credential_vault.lock')
      setUnlockMode('always_ask')
      applyStatus(next)
      setNotice(t('settings.credential_vault.locked_notice'))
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

  const revokeCurrent = () =>
    run(async () => {
      const next = await ipcApi.request('credential_vault.trusted_devices.revoke_current')
      applyStatus(next)
      await refreshAuthorizations()
      setNotice(t('settings.credential_vault.trusted_revoked_notice'))
    })

  const revokeAuthorization = (id: string) =>
    run(async () => {
      const next = await ipcApi.request('credential_vault.trusted_devices.revoke', { id })
      applyStatus(next)
      await refreshAuthorizations()
      setNotice(t('settings.credential_vault.trusted_revoked_notice'))
    })

  const forgetAll = () =>
    run(async () => {
      const next = await ipcApi.request('credential_vault.trusted_devices.forget_all')
      applyStatus(next)
      await refreshAuthorizations()
      setNotice(t('settings.credential_vault.trusted_forgotten_all_notice'))
    })

  const restoreStrict = () =>
    run(async () => {
      const next = await ipcApi.request('credential_vault.trusted_devices.restore_strict')
      setPassword('')
      setUnlockMode('always_ask')
      applyStatus(next)
      await refreshAuthorizations()
      setNotice(t('settings.credential_vault.strict_mode_restored'))
    })

  const disableStrict = () =>
    run(async () => {
      const next = await ipcApi.request('credential_vault.trusted_devices.disable_strict')
      applyStatus(next)
      setNotice(t('settings.credential_vault.strict_mode_disabled_notice'))
    })

  const protectionSummary = useMemo(() => {
    if (!status) return ''
    if (status.trustedDeviceAvailable) {
      return t('settings.credential_vault.trusted_available', {
        backend: status.trustedDeviceBackend ?? t('settings.credential_vault.trusted_backend_os')
      })
    }
    return t('settings.credential_vault.trusted_unavailable')
  }, [status, t])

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

      <div
        className="flex flex-col gap-1 rounded-md border border-border-subtle bg-background-subtle p-2 text-xs"
        data-testid="vault-protection-status">
        <div className="flex items-center gap-1.5 font-medium">
          <ShieldCheck className="size-3.5" aria-hidden="true" />
          {t('settings.credential_vault.protection_status_title')}
        </div>
        <p className="leading-relaxed text-muted-foreground">
          {t('settings.credential_vault.protection_status_description')}
        </p>
        <p className="leading-relaxed text-muted-foreground" data-testid="trusted-device-availability">
          {protectionSummary}
        </p>
      </div>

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

          <fieldset className="flex flex-col gap-2 rounded-md border border-border-subtle p-2">
            <legend className="px-1 text-xs font-medium">
              {t('settings.credential_vault.unlock_preferences_title')}
            </legend>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('settings.credential_vault.unlock_preferences_description')}
            </p>
            <RadioGroup
              value={unlockMode}
              onValueChange={(value) => setUnlockMode(value as UnlockMode)}
              disabled={busy}
              aria-label={t('settings.credential_vault.unlock_mode_label')}
              className="gap-1.5"
              data-testid="vault-unlock-modality">
              {UNLOCK_MODES.map((mode) => {
                const persistent = isPersistentMode(mode)
                const disabled = busy || (persistent && (!status.trustedDeviceAvailable || status.strictMode))
                return (
                  <ControlRow
                    key={mode}
                    className={disabled ? 'cursor-not-allowed text-xs text-muted-foreground' : 'text-xs'}
                    control={<RadioGroupItem value={mode} disabled={disabled} aria-label={t(MODALITY_KEYS[mode])} />}>
                    <span>{t(MODALITY_KEYS[mode])}</span>
                  </ControlRow>
                )
              })}
            </RadioGroup>
            <div
              className="flex flex-col gap-1 rounded-md border border-border-subtle bg-background-subtle p-2 text-xs leading-relaxed"
              data-testid="remember-device-notice">
              <span className="font-medium">{t('settings.credential_vault.remember_device_title')}</span>
              <span className="text-muted-foreground">{t('settings.credential_vault.remember_device_notice')}</span>
            </div>
            {!status.trustedDeviceAvailable ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t('settings.credential_vault.trusted_unavailable')}
              </p>
            ) : null}
            {status.strictMode ? (
              <p className="text-xs leading-relaxed text-muted-foreground" data-testid="strict-mode-active-notice">
                {t('settings.credential_vault.strict_mode_active_notice')}
              </p>
            ) : null}
          </fieldset>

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
          <div className="flex flex-wrap gap-2">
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
          </div>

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

      {status.status !== 'uninitialized' || authorizations.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-border-subtle pt-3" data-testid="trusted-device-management">
          <div className="flex flex-col gap-1">
            <div className="text-xs font-medium">{t('settings.credential_vault.device_management_title')}</div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('settings.credential_vault.unlock_preference_current', { mode: currentModalityLabel })}
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('settings.credential_vault.preference_change_hint')}
            </p>
          </div>

          <div
            className="flex flex-col gap-1 rounded-md border border-border-subtle bg-background-subtle p-2 text-xs"
            data-testid="current-authorization">
            <div className="flex flex-wrap items-center gap-1.5 font-medium">
              <span>{t('settings.credential_vault.current_authorization_title')}</span>
              <span className="font-normal text-muted-foreground">
                {currentAuthorization
                  ? t(AUTHORIZATION_STATUS_KEYS[currentAuthorization.status])
                  : t('settings.credential_vault.authorization_status.none')}
              </span>
            </div>
            {currentAuthorization && currentAuthorization.status !== 'corrupt' ? (
              <>
                {currentAuthorization.modality ? (
                  <div className="text-muted-foreground">
                    {t('settings.credential_vault.current_authorization_modality', {
                      mode: t(MODALITY_KEYS[currentAuthorization.modality])
                    })}
                  </div>
                ) : null}
                {authorizationDates(currentAuthorization).map((line) => (
                  <div key={line} className="text-muted-foreground">
                    {line}
                  </div>
                ))}
              </>
            ) : null}
            {currentAuthorization ? (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  disabled={busy}
                  onClick={() => void revokeCurrent()}>
                  {t('settings.credential_vault.revoke_current_authorization')}
                </Button>
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="text-xs font-medium">{t('settings.credential_vault.known_authorizations_title')}</div>
            {authorizations.length === 0 ? (
              <p className="text-xs text-muted-foreground" data-testid="known-authorizations-empty">
                {t('settings.credential_vault.known_authorizations_empty')}
              </p>
            ) : (
              <div className="flex flex-col gap-1.5" data-testid="known-authorizations-list">
                {authorizations.map((authorization) => (
                  <div
                    key={authorization.id}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-border-subtle p-2 text-xs"
                    data-testid="known-authorization-entry">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 font-medium">
                        <span>
                          {authorization.modality
                            ? t(MODALITY_KEYS[authorization.modality])
                            : t('settings.credential_vault.authorization_corrupt_label')}
                        </span>
                        <span className="font-normal text-muted-foreground">
                          {authorizationStatusLabel(authorization.status)}
                        </span>
                        {authorization.isCurrent ? (
                          <span className="font-normal text-muted-foreground">
                            · {t('settings.credential_vault.current_profile_badge')}
                          </span>
                        ) : null}
                      </div>
                      {authorizationDates(authorization).map((line) => (
                        <div key={line} className="text-muted-foreground">
                          {line}
                        </div>
                      ))}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={busy}
                      onClick={() => void revokeAuthorization(authorization.id)}>
                      {authorization.status === 'corrupt'
                        ? t('settings.credential_vault.forget_authorization_entry')
                        : authorization.isCurrent
                          ? t('settings.credential_vault.revoke_current_authorization')
                          : t('settings.credential_vault.revoke_authorization_entry')}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8"
              disabled={busy}
              onClick={() => void forgetAll()}>
              {t('settings.credential_vault.forget_all_devices')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8"
              disabled={busy}
              onClick={() => void restoreStrict()}>
              {t('settings.credential_vault.restore_strict_mode')}
            </Button>
            {status.strictMode ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8"
                disabled={busy}
                onClick={() => void disableStrict()}>
                {t('settings.credential_vault.disable_strict_mode')}
              </Button>
            ) : null}
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            {t('settings.credential_vault.shared_device_warning')}
          </p>
          {status.strictMode ? (
            <p className="text-xs leading-relaxed text-muted-foreground" data-testid="strict-portable-notice">
              {t('settings.credential_vault.strict_portable_notice')}
            </p>
          ) : null}
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t('settings.credential_vault.device_revocation_scope_notice')}
          </p>
          {status.trustedDeviceError ? (
            <p role="alert" className="text-xs text-error" data-testid="trusted-device-error">
              {status.trustedDeviceError}
            </p>
          ) : null}
        </div>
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
    refresh()
    const timer = window.setInterval(refresh, 15_000)
    return () => window.clearInterval(timer)
  }, [])

  if (!status || dismissed || status.status === 'unlocked') return null
  const message =
    status.status === 'uninitialized'
      ? t('settings.credential_vault.banner_uninitialized')
      : t('settings.credential_vault.banner_locked')

  return (
    <>
      <div
        className="fixed right-4 bottom-4 z-40 flex max-w-sm flex-col gap-2 rounded-xl border border-border bg-background p-3 text-xs shadow-lg"
        data-testid="credential-vault-banner">
        <div className="flex items-center gap-2 font-medium">
          <Lock className="size-3.5" aria-hidden="true" />
          {t('settings.credential_vault.title')}
        </div>
        <div className="text-muted-foreground">{message}</div>
        <div className="flex flex-wrap gap-2">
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
          <CredentialVaultPanel onStatusChange={setStatus} />
        </DialogContent>
      </Dialog>
    </>
  )
}
