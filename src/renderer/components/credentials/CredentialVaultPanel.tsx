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
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@cherrystudio/ui'
import { ipcApi } from '@renderer/ipc'
import { toast } from '@renderer/services/toast'
import { formatErrorMessage } from '@renderer/utils/error'
import type { OutputFor } from '@shared/ipc/types'

type VaultStatus = OutputFor<'credential_vault.status.get'>
type BackupEntry = OutputFor<'credential_vault.list_backups'>[number]
type AutoLockValue = 5 | 15 | 30 | 60 | null

const VAULT_ERROR_KEYS: Record<string, string> = {
  VAULT_INVALID_PASSWORD: 'settings.credential_vault.error_invalid_password',
  VAULT_INVALID_RECOVERY_KEY: 'settings.credential_vault.error_invalid_recovery_key',
  VAULT_RECOVERY_NOT_CONFIGURED: 'settings.credential_vault.error_recovery_not_configured',
  VAULT_WEAK_PASSWORD: 'settings.credential_vault.password_too_short',
  VAULT_LOCKED: 'settings.credential_vault.error_locked',
  VAULT_MALFORMED_FILE: 'settings.credential_vault.error_malformed_file',
  VAULT_BUSY: 'settings.credential_vault.error_busy',
  VAULT_RESET_CONFIRMATION_INVALID: 'settings.credential_vault.reset_confirmation_invalid',
  VAULT_RESET_SNAPSHOT_INVALID: 'settings.credential_vault.reset_snapshot_invalid'
}

function getVaultErrorCode(cause: unknown): string | undefined {
  if (!cause || typeof cause !== 'object' || !('code' in cause)) return undefined
  const code = (cause as { code?: unknown }).code
  return typeof code === 'string' ? code : undefined
}

function parseAutoLockValue(value: string): AutoLockValue {
  switch (value) {
    case '5':
      return 5
    case '15':
      return 15
    case '30':
      return 30
    case '60':
      return 60
    default:
      return null
  }
}

function autoLockSelectValue(value: AutoLockValue): string {
  return value === null ? 'never' : String(value)
}

export function CredentialVaultPanel({ onStatusChange }: { onStatusChange?: (status: VaultStatus) => void }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<VaultStatus | null>(null)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('')
  const [recoveryPassword, setRecoveryPassword] = useState('')
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState('')
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [recoveryKeyInput, setRecoveryKeyInput] = useState('')
  const [recoveryNewPassword, setRecoveryNewPassword] = useState('')
  const [recoveryNewPasswordConfirm, setRecoveryNewPasswordConfirm] = useState('')
  const [backupPassword, setBackupPassword] = useState('')
  const [rememberPassword, setRememberPassword] = useState(false)
  const [generateRecoveryKeyOnCreate, setGenerateRecoveryKeyOnCreate] = useState(true)
  const [backups, setBackups] = useState<BackupEntry[]>([])
  const [resetOpen, setResetOpen] = useState(false)
  const [resetNewPassword, setResetNewPassword] = useState('')
  const [resetConfirmPassword, setResetConfirmPassword] = useState('')
  const [resetConfirmation, setResetConfirmation] = useState('')
  const [busy, setBusy] = useState(false)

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
      .catch((cause) => toast.error(formatErrorMessage(cause)))
  }, [applyStatus])

  useEffect(() => {
    if (status?.status === 'unlocked') void refreshBackups()
  }, [refreshBackups, status?.status])

  useEffect(() => {
    if (status && status.status !== 'unlocked') setGeneratedRecoveryKey('')
  }, [status])

  useEffect(() => {
    if (status?.status !== 'unlocked') return
    const timer = window.setInterval(() => {
      void ipcApi
        .request('credential_vault.status.get')
        .then(applyStatus)
        .catch(() => undefined)
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [applyStatus, status?.status])

  const minimumLength = status?.minPasswordLength ?? 8

  const run = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    try {
      await action()
    } catch (cause) {
      const code = getVaultErrorCode(cause)
      const key = code ? VAULT_ERROR_KEYS[code] : undefined
      toast.error(key ? t(key, { min: minimumLength }) : formatErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const initialize = () =>
    run(async () => {
      if (password.length < minimumLength) {
        toast.error(t('settings.credential_vault.password_too_short', { min: minimumLength }))
        return
      }
      if (password !== confirmPassword) {
        toast.error(t('settings.credential_vault.password_mismatch'))
        return
      }
      const result = await ipcApi.request('credential_vault.initialize', {
        password,
        ...(rememberPassword ? { remember: true } : {}),
        ...(generateRecoveryKeyOnCreate ? { generateRecoveryKey: true } : {})
      })
      setPassword('')
      setConfirmPassword('')
      setRememberPassword(false)
      setGeneratedRecoveryKey(result.recoveryKey ?? '')
      applyStatus(result.status)
      toast.success(t('settings.credential_vault.initialized'))
    })

  const unlock = () =>
    run(async () => {
      const result = await ipcApi.request('credential_vault.unlock', {
        password,
        ...(rememberPassword ? { remember: true } : {})
      })
      setPassword('')
      setRememberPassword(false)
      setRecoveryMode(false)
      applyStatus(result.status)
      toast.success(t('settings.credential_vault.unlocked_notice'))
    })

  const lock = () =>
    run(async () => {
      const next = await ipcApi.request('credential_vault.lock')
      setRecoveryMode(false)
      applyStatus(next)
      toast.success(t('settings.credential_vault.locked_notice'))
    })

  const forgetRemembered = () =>
    run(async () => {
      const next = await ipcApi.request('credential_vault.forget_remembered')
      applyStatus(next)
      toast.success(t('settings.credential_vault.remembered_forgotten'))
    })

  const changePassword = () =>
    run(async () => {
      if (!currentPassword) {
        toast.error(t('settings.credential_vault.current_password_required'))
        return
      }
      if (newPassword.length < minimumLength) {
        toast.error(t('settings.credential_vault.password_too_short', { min: minimumLength }))
        return
      }
      if (newPassword !== newPasswordConfirm) {
        toast.error(t('settings.credential_vault.password_mismatch'))
        return
      }
      const next = await ipcApi.request('credential_vault.change_password', { currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setNewPasswordConfirm('')
      applyStatus(next)
      toast.success(t('settings.credential_vault.password_changed'))
    })

  const generateRecoveryKey = () =>
    run(async () => {
      if (!recoveryPassword) {
        toast.error(t('settings.credential_vault.current_password_required'))
        return
      }
      const result = await ipcApi.request('credential_vault.recovery_key.generate', {
        currentPassword: recoveryPassword
      })
      setRecoveryPassword('')
      setGeneratedRecoveryKey(result.recoveryKey)
      applyStatus(result.status)
      toast.success(t('settings.credential_vault.recovery_key_generated'))
    })

  const copyRecoveryKey = () =>
    run(async () => {
      if (!generatedRecoveryKey) return
      if (typeof navigator.clipboard?.writeText !== 'function') {
        toast.error(t('settings.credential_vault.recovery_key_copy_failed'))
        return
      }
      await navigator.clipboard.writeText(generatedRecoveryKey)
      toast.success(t('settings.credential_vault.recovery_key_copied'))
    })

  const exportRecoveryKey = () =>
    run(async () => {
      if (!generatedRecoveryKey) return
      const saved = await ipcApi.request('file.save_text', {
        name: 'chatsy-recovery-key.txt',
        content: `${generatedRecoveryKey}\n`
      })
      if (saved) toast.success(t('settings.credential_vault.recovery_key_exported'))
      else toast.info(t('settings.credential_vault.recovery_key_export_cancelled'))
    })

  const updateAutoLock = (value: string) =>
    run(async () => {
      const autoLockMinutes = parseAutoLockValue(value)
      const next = await ipcApi.request('credential_vault.auto_lock.set', { autoLockMinutes })
      applyStatus(next)
      toast.success(t('settings.credential_vault.auto_lock_updated'))
    })

  const recoverWithKey = () =>
    run(async () => {
      if (!recoveryKeyInput.trim()) {
        toast.error(t('settings.credential_vault.recovery_key_required'))
        return
      }
      if (recoveryNewPassword.length < minimumLength) {
        toast.error(t('settings.credential_vault.password_too_short', { min: minimumLength }))
        return
      }
      if (recoveryNewPassword !== recoveryNewPasswordConfirm) {
        toast.error(t('settings.credential_vault.password_mismatch'))
        return
      }
      const result = await ipcApi.request('credential_vault.recovery_key.recover', {
        recoveryKey: recoveryKeyInput.trim(),
        newPassword: recoveryNewPassword
      })
      setRecoveryKeyInput('')
      setRecoveryNewPassword('')
      setRecoveryNewPasswordConfirm('')
      setRecoveryMode(false)
      applyStatus(result.status)
      toast.success(t('settings.credential_vault.recovered_notice'))
    })

  const cancelRecovery = () => {
    setRecoveryMode(false)
    setRecoveryKeyInput('')
    setRecoveryNewPassword('')
    setRecoveryNewPasswordConfirm('')
  }

  const exportBackup = () =>
    run(async () => {
      if (backupPassword.length < minimumLength) {
        toast.error(t('settings.credential_vault.password_too_short', { min: minimumLength }))
        return
      }
      const result = await ipcApi.request('credential_vault.export_backup', { password: backupPassword })
      await refreshBackups()
      toast.success(t('settings.credential_vault.backup_exported', { fileName: result.fileName }))
    })

  const restoreBackup = (fileName: string) =>
    run(async () => {
      await ipcApi.request('credential_vault.restore_backup', { fileName, password: backupPassword })
      setBackupPassword('')
      toast.success(t('settings.credential_vault.backup_restored'))
    })

  const resetConfirmationPhrase = t('settings.credential_vault.reset_confirmation_phrase')

  const clearResetForm = () => {
    setResetNewPassword('')
    setResetConfirmPassword('')
    setResetConfirmation('')
  }

  const closeReset = () => {
    setResetOpen(false)
    clearResetForm()
  }

  const resetVault = () =>
    run(async () => {
      if (resetNewPassword.length < minimumLength) {
        toast.error(t('settings.credential_vault.password_too_short', { min: minimumLength }))
        return
      }
      if (resetNewPassword !== resetConfirmPassword) {
        toast.error(t('settings.credential_vault.password_mismatch'))
        return
      }
      if (resetConfirmation.trim() !== resetConfirmationPhrase) {
        toast.error(t('settings.credential_vault.reset_confirmation_invalid'))
        return
      }
      const result = await ipcApi.request('credential_vault.reset', {
        newPassword: resetNewPassword,
        confirmation: resetConfirmation.trim()
      })
      closeReset()
      setRecoveryMode(false)
      setGeneratedRecoveryKey(result.recoveryKey)
      applyStatus(result.status)
      toast.success(t('settings.credential_vault.reset_success', { snapshotId: result.snapshotId }))
    })

  if (!status) {
    return <div className="text-xs text-muted-foreground">{t('common.loading')}</div>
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
              checked={generateRecoveryKeyOnCreate}
              disabled={busy}
              onChange={(event) => setGenerateRecoveryKeyOnCreate(event.target.checked)}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium text-foreground">
                {t('settings.credential_vault.initialize_recovery_key')}
              </span>
              <span className="block text-[11px] leading-relaxed">
                {t('settings.credential_vault.initialize_recovery_key_hint')}
              </span>
            </span>
          </label>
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
        recoveryMode ? (
          <div className="flex flex-col gap-2">
            <div className="text-xs font-medium">{t('settings.credential_vault.recovery_title')}</div>
            {status.hasRecoveryKey ? (
              <form
                className="flex flex-col gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  void recoverWithKey()
                }}>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t('settings.credential_vault.recovery_description')}
                </p>
                <Label htmlFor="vault-recovery-key" className="text-xs text-muted-foreground">
                  {t('settings.credential_vault.recovery_key_field')}
                </Label>
                <Input
                  id="vault-recovery-key"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="CSRK1-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"
                  value={recoveryKeyInput}
                  disabled={busy}
                  onChange={(event) => setRecoveryKeyInput(event.target.value)}
                  className="h-8 font-mono text-xs"
                />
                <Label htmlFor="vault-recovery-new-password" className="text-xs text-muted-foreground">
                  {t('settings.credential_vault.new_password')}
                </Label>
                <Input
                  id="vault-recovery-new-password"
                  type="password"
                  autoComplete="new-password"
                  spellCheck={false}
                  value={recoveryNewPassword}
                  disabled={busy}
                  onChange={(event) => setRecoveryNewPassword(event.target.value)}
                  className="h-8"
                />
                <Label htmlFor="vault-recovery-new-password-confirm" className="text-xs text-muted-foreground">
                  {t('settings.credential_vault.confirm_password')}
                </Label>
                <Input
                  id="vault-recovery-new-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  spellCheck={false}
                  value={recoveryNewPasswordConfirm}
                  disabled={busy}
                  onChange={(event) => setRecoveryNewPasswordConfirm(event.target.value)}
                  className="h-8"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="submit" size="sm" className="h-8" disabled={busy} loading={busy}>
                    <LockOpen className="size-4" />
                    {t('settings.credential_vault.recovery_submit')}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8"
                    disabled={busy}
                    onClick={cancelRecovery}>
                    {t('settings.credential_vault.recovery_cancel')}
                  </Button>
                </div>
              </form>
            ) : (
              <>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t('settings.credential_vault.recovery_unavailable')}
                </p>
                <div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8"
                    disabled={busy}
                    onClick={cancelRecovery}>
                    {t('settings.credential_vault.recovery_cancel')}
                  </Button>
                </div>
              </>
            )}
          </div>
        ) : (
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
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" size="sm" className="h-8" disabled={busy} loading={busy}>
                <LockOpen className="size-4" />
                {t('settings.credential_vault.unlock')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8"
                disabled={busy}
                onClick={() => setRecoveryMode(true)}>
                {t('settings.credential_vault.forgot_password')}
              </Button>
            </div>
          </form>
        )
      ) : null}

      {status.status === 'unlocked' ? (
        <>
          {generatedRecoveryKey ? (
            <div
              className="flex flex-col gap-2 rounded-md border border-border-subtle p-3"
              data-testid="credential-vault-recovery-key-reveal">
              <div className="text-xs font-medium">{t('settings.credential_vault.recovery_key_warning')}</div>
              <Input
                readOnly
                aria-label={t('settings.credential_vault.recovery_key_field')}
                value={generatedRecoveryKey}
                onFocus={(event) => event.currentTarget.select()}
                className="h-8 font-mono text-xs"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8"
                  disabled={busy}
                  onClick={() => void copyRecoveryKey()}>
                  {t('settings.credential_vault.recovery_key_copy')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8"
                  disabled={busy}
                  onClick={() => void exportRecoveryKey()}>
                  {t('settings.credential_vault.recovery_key_export')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8"
                  disabled={busy}
                  onClick={() => setGeneratedRecoveryKey('')}>
                  {t('settings.credential_vault.recovery_key_hide')}
                </Button>
              </div>
            </div>
          ) : null}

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
              aria-label={t('settings.credential_vault.current_password')}
              placeholder={t('settings.credential_vault.current_password')}
              autoComplete="current-password"
              spellCheck={false}
              value={currentPassword}
              disabled={busy}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="h-8"
            />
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium">{t('settings.credential_vault.recovery_key_title')}</div>
              <span className="text-[11px] text-muted-foreground">
                {status.hasRecoveryKey
                  ? t('settings.credential_vault.recovery_key_configured')
                  : t('settings.credential_vault.recovery_key_not_configured')}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('settings.credential_vault.recovery_key_description')}
            </p>
            {status.hasRecoveryKey ? (
              <p className="text-[11px] text-muted-foreground">
                {t('settings.credential_vault.recovery_key_regenerate_warning')}
              </p>
            ) : null}
            <Input
              type="password"
              aria-label={t('settings.credential_vault.confirm_master_password')}
              placeholder={t('settings.credential_vault.confirm_master_password')}
              autoComplete="current-password"
              spellCheck={false}
              value={recoveryPassword}
              disabled={busy}
              onChange={(event) => setRecoveryPassword(event.target.value)}
              className="h-8"
            />
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8"
                disabled={busy}
                onClick={() => void generateRecoveryKey()}>
                {status.hasRecoveryKey
                  ? t('settings.credential_vault.recovery_key_regenerate')
                  : t('settings.credential_vault.recovery_key_generate')}
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-border-subtle pt-3">
            <div className="text-xs font-medium">{t('settings.credential_vault.auto_lock_title')}</div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('settings.credential_vault.auto_lock_description')}
            </p>
            <Select
              value={autoLockSelectValue(status.autoLockMinutes)}
              disabled={busy}
              onValueChange={(value) => void updateAutoLock(value)}>
              <SelectTrigger size="sm" aria-label={t('settings.credential_vault.auto_lock_label')} className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="5">{t('settings.credential_vault.auto_lock_5')}</SelectItem>
                <SelectItem value="15">{t('settings.credential_vault.auto_lock_15')}</SelectItem>
                <SelectItem value="30">{t('settings.credential_vault.auto_lock_30')}</SelectItem>
                <SelectItem value="60">{t('settings.credential_vault.auto_lock_60')}</SelectItem>
                <SelectItem value="never">{t('settings.credential_vault.auto_lock_never')}</SelectItem>
              </SelectContent>
            </Select>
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

      {status.status !== 'uninitialized' ? (
        <div className="mt-2 flex flex-col gap-2 border-t border-border pt-3">
          <div className="text-xs font-medium">{t('settings.credential_vault.reset_title')}</div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t('settings.credential_vault.reset_description')}
          </p>
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8"
              disabled={busy}
              onClick={() => setResetOpen(true)}>
              {t('settings.credential_vault.reset_open')}
            </Button>
          </div>
        </div>
      ) : null}

      <Dialog
        open={resetOpen}
        onOpenChange={(next) => {
          if (!next) closeReset()
          else setResetOpen(true)
        }}>
        <DialogContent size="compact" className="max-h-[90vh] overflow-y-auto" closeLabel={t('common.close')}>
          <DialogHeader>
            <DialogTitle>{t('settings.credential_vault.reset_dialog_title')}</DialogTitle>
            <DialogDescription>{t('settings.credential_vault.reset_description')}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 text-sm">
            <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-muted-foreground">
              <li>{t('settings.credential_vault.reset_warning_credentials')}</li>
              <li>{t('settings.credential_vault.reset_warning_preserved')}</li>
              <li>{t('settings.credential_vault.reset_warning_taste')}</li>
              <li>{t('settings.credential_vault.reset_warning_taste_backup')}</li>
              <li>{t('settings.credential_vault.reset_warning_backup')}</li>
              <li>{t('settings.credential_vault.reset_warning_new_password')}</li>
            </ul>

            {status.status === 'unlocked' ? (
              <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t('settings.credential_vault.reset_unlocked_backups')}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t('settings.credential_vault.reset_taste_export_hint')}
                </p>
                <Input
                  type="password"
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
                    disabled={busy || backupPassword.length < minimumLength}
                    onClick={() => void exportBackup()}>
                    {t('settings.credential_vault.export_backup')}
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              <Label htmlFor="vault-reset-new-password" className="text-xs text-muted-foreground">
                {t('settings.credential_vault.reset_new_password')}
              </Label>
              <Input
                id="vault-reset-new-password"
                type="password"
                autoComplete="new-password"
                spellCheck={false}
                value={resetNewPassword}
                disabled={busy}
                onChange={(event) => setResetNewPassword(event.target.value)}
                className="h-8"
              />
              <Label htmlFor="vault-reset-new-password-confirm" className="text-xs text-muted-foreground">
                {t('settings.credential_vault.confirm_password')}
              </Label>
              <Input
                id="vault-reset-new-password-confirm"
                type="password"
                autoComplete="new-password"
                spellCheck={false}
                value={resetConfirmPassword}
                disabled={busy}
                onChange={(event) => setResetConfirmPassword(event.target.value)}
                className="h-8"
              />
              <Label htmlFor="vault-reset-confirmation" className="text-xs text-muted-foreground">
                {t('settings.credential_vault.reset_confirmation_label', { phrase: resetConfirmationPhrase })}
              </Label>
              <Input
                id="vault-reset-confirmation"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder={resetConfirmationPhrase}
                value={resetConfirmation}
                disabled={busy}
                onChange={(event) => setResetConfirmation(event.target.value)}
                className="h-8 font-mono text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" className="h-8" disabled={busy} onClick={closeReset}>
                {t('settings.credential_vault.reset_cancel')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-8"
                disabled={
                  busy ||
                  resetNewPassword.length < minimumLength ||
                  resetNewPassword !== resetConfirmPassword ||
                  resetConfirmation.trim() !== resetConfirmationPhrase
                }
                loading={busy}
                onClick={() => void resetVault()}>
                {t('settings.credential_vault.reset_submit')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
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

  useEffect(() => {
    if (status?.status !== 'unlocked') return
    let lastSent = 0
    const touch = () => {
      const now = Date.now()
      if (now - lastSent < 10_000) return
      lastSent = now
      void ipcApi.request('credential_vault.activity.touch').catch(() => undefined)
    }
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'input'] as const
    for (const event of events) window.addEventListener(event, touch, { passive: true })
    return () => {
      for (const event of events) window.removeEventListener(event, touch)
    }
  }, [status?.status])

  if (!status) return null
  const showBanner = !dismissed && status.status !== 'unlocked'
  if (!showBanner && !open) return null
  const message =
    status.status === 'uninitialized'
      ? t('settings.credential_vault.banner_uninitialized')
      : t('settings.credential_vault.banner_locked')

  return (
    <>
      {showBanner ? (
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
      ) : null}
      {open ? (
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
      ) : null}
    </>
  )
}
