import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import i18n from '@renderer/i18n/resolver'

import { CredentialVaultBanner, CredentialVaultPanel } from '../CredentialVaultPanel'

const { ipcRequestMock, toastMock } = vi.hoisted(() => ({
  ipcRequestMock: vi.fn(),
  toastMock: { success: vi.fn(), error: vi.fn(), info: vi.fn() }
}))

vi.mock('@renderer/ipc', () => ({
  ipcApi: { request: ipcRequestMock }
}))

vi.mock('@renderer/services/toast', () => ({ toast: toastMock }))

const lockedStatus = {
  status: 'locked' as const,
  hasVaultFile: true,
  portable: false,
  remembered: false,
  rememberAvailable: false,
  minPasswordLength: 8,
  autoLockMinutes: 15 as const,
  hasRecoveryKey: true,
  generation: 1,
  vaultVersion: 2 as const,
  updatedAt: '2026-01-01T00:00:00.000Z'
}

const unlockedStatus = {
  ...lockedStatus,
  status: 'unlocked' as const
}

const emptyMigration = {
  providersMigrated: 0,
  preferencesMigrated: 0,
  agentEnvironmentsMigrated: 0,
  pluginSecretsMigrated: 0,
  mcpOAuthFilesMigrated: 0,
  copilotTokenMigrated: false,
  remoteIdentityMigrated: false,
  errorCount: 0
}

describe('CredentialVaultPanel recovery and settings flows', () => {
  let user: ReturnType<typeof userEvent.setup>

  beforeEach(async () => {
    vi.clearAllMocks()
    await i18n.changeLanguage('en-US')
    user = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('recovers a locked vault with a recovery key and a new password without asking for the old password', async () => {
    ipcRequestMock.mockImplementation(async (route: string) => {
      if (route === 'credential_vault.status.get') return lockedStatus
      if (route === 'credential_vault.list_backups') return []
      if (route === 'credential_vault.recovery_key.recover') {
        return { status: unlockedStatus, migration: emptyMigration }
      }
      throw new Error(`Unexpected route ${route}`)
    })

    render(<CredentialVaultPanel />)
    await user.click(await screen.findByRole('button', { name: 'Forgot your password?' }))
    await user.type(screen.getByLabelText('Recovery Key'), 'CSRK1-RECOVERY-KEY')
    await user.type(screen.getByLabelText('New master password'), 'new master password 01')
    await user.type(screen.getByLabelText('Confirm password'), 'new master password 01')
    await user.click(screen.getByRole('button', { name: 'Recover access' }))

    await waitFor(() =>
      expect(ipcRequestMock).toHaveBeenCalledWith('credential_vault.recovery_key.recover', {
        recoveryKey: 'CSRK1-RECOVERY-KEY',
        newPassword: 'new master password 01'
      })
    )
    expect(ipcRequestMock).not.toHaveBeenCalledWith('credential_vault.unlock', expect.anything())
    expect(await screen.findByText('Unlocked')).toBeInTheDocument()
  })

  it('shows a translated error when recovery is rejected', async () => {
    ipcRequestMock.mockImplementation(async (route: string) => {
      if (route === 'credential_vault.status.get') return lockedStatus
      if (route === 'credential_vault.recovery_key.recover') {
        throw Object.assign(new Error('Recovery Key incorrecta'), { code: 'VAULT_INVALID_RECOVERY_KEY' })
      }
      throw new Error(`Unexpected route ${route}`)
    })

    render(<CredentialVaultPanel />)
    await user.click(await screen.findByRole('button', { name: 'Forgot your password?' }))
    await user.type(screen.getByLabelText('Recovery Key'), 'wrong-key')
    await user.type(screen.getByLabelText('New master password'), 'new master password 01')
    await user.type(screen.getByLabelText('Confirm password'), 'new master password 01')
    await user.click(screen.getByRole('button', { name: 'Recover access' }))

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('Invalid Recovery Key.'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('does not promise recovery for a legacy vault without a configured recovery key', async () => {
    ipcRequestMock.mockImplementation(async (route: string) => {
      if (route === 'credential_vault.status.get') return { ...lockedStatus, hasRecoveryKey: false }
      throw new Error(`Unexpected route ${route}`)
    })

    render(<CredentialVaultPanel />)
    await user.click(await screen.findByRole('button', { name: 'Forgot your password?' }))

    expect(await screen.findByText(/This vault has no Recovery Key configured/i)).toBeInTheDocument()
    expect(screen.queryByLabelText('Recovery Key')).not.toBeInTheDocument()
  })

  it('requires the current master password before changing it and sends both passwords', async () => {
    ipcRequestMock.mockImplementation(async (route: string) => {
      if (route === 'credential_vault.status.get') return unlockedStatus
      if (route === 'credential_vault.list_backups') return []
      if (route === 'credential_vault.change_password') return unlockedStatus
      throw new Error(`Unexpected route ${route}`)
    })

    render(<CredentialVaultPanel />)
    await screen.findByText('Unlocked')
    await user.type(screen.getByLabelText('New master password'), 'new master password 01')
    await user.type(screen.getByLabelText('Confirm password'), 'new master password 01')
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('Enter your current master password.'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(ipcRequestMock).not.toHaveBeenCalledWith('credential_vault.change_password', expect.anything())

    await user.type(screen.getByLabelText('Current master password'), 'old master password 01')
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    await waitFor(() =>
      expect(ipcRequestMock).toHaveBeenCalledWith('credential_vault.change_password', {
        currentPassword: 'old master password 01',
        newPassword: 'new master password 01'
      })
    )
  })

  it('generates a recovery key after confirmation and allows explicit copy and export', async () => {
    const recoveryKey = 'CSRK1-AAAAA-BBBBB-CCCCC-DDDDD-EEEEE-FFFFF-GGGGG-HHHHH-JJJJJ-KKKKK-MMMMM'
    ipcRequestMock.mockImplementation(async (route: string) => {
      if (route === 'credential_vault.status.get') return { ...unlockedStatus, hasRecoveryKey: false }
      if (route === 'credential_vault.list_backups') return []
      if (route === 'credential_vault.recovery_key.generate') {
        return { status: { ...unlockedStatus, hasRecoveryKey: true }, recoveryKey }
      }
      if (route === 'file.save_text') return true
      throw new Error(`Unexpected route ${route}`)
    })

    render(<CredentialVaultPanel />)
    await screen.findByText('Unlocked')
    await user.type(screen.getByLabelText('Confirm your master password'), 'old master password 01')
    await user.click(screen.getByRole('button', { name: 'Generate Recovery Key' }))

    expect(await screen.findByLabelText('Recovery Key')).toHaveValue(recoveryKey)
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith(expect.stringContaining('Recovery Key')))
    await user.click(screen.getByRole('button', { name: 'Copy Recovery Key' }))
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith(recoveryKey))
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith(expect.stringContaining('copied to clipboard')))

    toastMock.success.mockClear()
    await user.click(screen.getByRole('button', { name: 'Export Recovery Key' }))
    await waitFor(() =>
      expect(ipcRequestMock).toHaveBeenCalledWith('file.save_text', {
        name: 'chatsy-recovery-key.txt',
        content: `${recoveryKey}\n`
      })
    )
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('Recovery Key exported.'))
    expect(toastMock.success.mock.calls.flat().join(' ')).not.toContain(recoveryKey)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('does not report success when recovery key export is cancelled and surfaces backup notifications', async () => {
    const recoveryKey = 'CSRK1-AAAAA-BBBBB-CCCCC-DDDDD-EEEEE-FFFFF-GGGGG-HHHHH-JJJJJ-KKKKK-MMMMM'
    ipcRequestMock.mockImplementation(async (route: string) => {
      if (route === 'credential_vault.status.get') return { ...unlockedStatus, hasRecoveryKey: true }
      if (route === 'credential_vault.list_backups') return []
      if (route === 'credential_vault.recovery_key.generate') {
        return { status: { ...unlockedStatus, hasRecoveryKey: true }, recoveryKey }
      }
      if (route === 'file.save_text') return false
      if (route === 'credential_vault.export_backup') return { fileName: 'vault-backup-001.chatsybackup' }
      throw new Error(`Unexpected route ${route}`)
    })

    render(<CredentialVaultPanel />)
    await screen.findByText('Unlocked')
    await user.type(screen.getByLabelText('Confirm your master password'), 'old master password 01')
    await user.click(screen.getByRole('button', { name: 'Regenerate Recovery Key' }))
    await screen.findByLabelText('Recovery Key')
    toastMock.success.mockClear()
    await user.click(screen.getByRole('button', { name: 'Export Recovery Key' }))
    await waitFor(() => expect(toastMock.info).toHaveBeenCalledWith('Export cancelled.'))
    expect(toastMock.success).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Backup password'), 'backup password 01')
    await user.click(screen.getByRole('button', { name: 'Export encrypted backup' }))
    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith('Encrypted backup saved as vault-backup-001.chatsybackup.')
    )
  })

  it('offers a recovery key during creation and reveals it once after initialization', async () => {
    const recoveryKey = 'CSRK1-AAAAA-BBBBB-CCCCC-DDDDD-EEEEE-FFFFF-GGGGG-HHHHH-JJJJJ-KKKKK-MMMMM'
    ipcRequestMock.mockImplementation(async (route: string) => {
      if (route === 'credential_vault.status.get') {
        return {
          ...unlockedStatus,
          status: 'uninitialized',
          hasVaultFile: false,
          hasRecoveryKey: false,
          generation: undefined,
          vaultVersion: undefined,
          updatedAt: undefined
        }
      }
      if (route === 'credential_vault.initialize') {
        return { status: { ...unlockedStatus, hasRecoveryKey: true }, migration: emptyMigration, recoveryKey }
      }
      if (route === 'credential_vault.list_backups') return []
      throw new Error(`Unexpected route ${route}`)
    })

    render(<CredentialVaultPanel />)
    await user.type(await screen.findByLabelText('Master password'), 'new master password 01')
    await user.type(screen.getByLabelText('Confirm password'), 'new master password 01')
    await user.click(screen.getByRole('button', { name: 'Create vault' }))

    await waitFor(() =>
      expect(ipcRequestMock).toHaveBeenCalledWith('credential_vault.initialize', {
        password: 'new master password 01',
        generateRecoveryKey: true
      })
    )
    expect(await screen.findByLabelText('Recovery Key')).toHaveValue(recoveryKey)
  })

  it('persists the auto-lock selection through the vault IPC route', async () => {
    ipcRequestMock.mockImplementation(async (route: string, input?: unknown) => {
      if (route === 'credential_vault.status.get') return unlockedStatus
      if (route === 'credential_vault.list_backups') return []
      if (route === 'credential_vault.auto_lock.set') {
        return { ...unlockedStatus, autoLockMinutes: (input as { autoLockMinutes: number | null }).autoLockMinutes }
      }
      throw new Error(`Unexpected route ${route}`)
    })

    render(<CredentialVaultPanel />)
    await screen.findByText('Unlocked')
    await user.click(screen.getByRole('button', { name: 'Lock after inactivity' }))
    await user.click(screen.getByRole('button', { name: '5 minutes' }))

    await waitFor(() =>
      expect(ipcRequestMock).toHaveBeenCalledWith('credential_vault.auto_lock.set', { autoLockMinutes: 5 })
    )
  })

  it('reports window activity to keep auto-lock from firing while the unlocked app is in use', async () => {
    ipcRequestMock.mockImplementation(async (route: string) => {
      if (route === 'credential_vault.status.get') return unlockedStatus
      if (route === 'credential_vault.activity.touch') return undefined
      throw new Error(`Unexpected route ${route}`)
    })

    render(<CredentialVaultBanner />)
    await waitFor(() => expect(ipcRequestMock).toHaveBeenCalledWith('credential_vault.status.get'))
    await waitFor(() => {
      window.dispatchEvent(new Event('pointerdown'))
      expect(ipcRequestMock).toHaveBeenCalledWith('credential_vault.activity.touch')
    })
  })

  it('keeps the banner dialog mounted after initialization so the one-time recovery key remains visible', async () => {
    const recoveryKey = 'CSRK1-AAAAA-BBBBB-CCCCC-DDDDD-EEEEE-FFFFF-GGGGG-HHHHH-JJJJJ-KKKKK-MMMMM'
    let initialized = false
    ipcRequestMock.mockImplementation(async (route: string) => {
      if (route === 'credential_vault.status.get') {
        if (initialized) return { ...unlockedStatus, hasRecoveryKey: true }
        return {
          ...unlockedStatus,
          status: 'uninitialized',
          hasVaultFile: false,
          hasRecoveryKey: false,
          generation: undefined,
          vaultVersion: undefined,
          updatedAt: undefined
        }
      }
      if (route === 'credential_vault.initialize') {
        initialized = true
        return {
          status: { ...unlockedStatus, hasRecoveryKey: true },
          migration: emptyMigration,
          recoveryKey
        }
      }
      if (route === 'credential_vault.list_backups') return []
      throw new Error(`Unexpected route ${route}`)
    })

    render(<CredentialVaultBanner />)
    await user.click(await screen.findByRole('button', { name: 'Open vault' }))
    await user.type(await screen.findByLabelText('Master password'), 'new master password 01')
    await user.type(screen.getByLabelText('Confirm password'), 'new master password 01')
    await user.click(screen.getByRole('button', { name: 'Create vault' }))

    expect(await screen.findByLabelText('Recovery Key')).toHaveValue(recoveryKey)
  })

  it('offers reset while locked with explicit warnings and cancel leaves the vault untouched', async () => {
    ipcRequestMock.mockImplementation(async (route: string) => {
      if (route === 'credential_vault.status.get') return lockedStatus
      if (route === 'credential_vault.list_backups') return []
      throw new Error(`Unexpected route ${route}`)
    })

    render(<CredentialVaultPanel />)
    await screen.findByText('Locked')
    await user.click(screen.getByRole('button', { name: 'Reset credential vault' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/Previous credentials will no longer be available/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/TASTE ENGINE memories depend cryptographically/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/encrypted credential backup does not include TASTE/i)).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Export encrypted backup' })).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Reset vault' })).toBeDisabled()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(ipcRequestMock).not.toHaveBeenCalledWith('credential_vault.reset', expect.anything())
  })

  it('offers backup export when unlocked and resets with the explicit phrase and a new Recovery Key', async () => {
    const recoveryKey = 'CSRK1-ZZZZZ-YYYYY-XXXXX-WWWWW-VVVVV-UUUUU-TTTTT-SSSSS-RRRRR-QQQQQ-PPPPP-NNNNN'
    ipcRequestMock.mockImplementation(async (route: string) => {
      if (route === 'credential_vault.status.get') return unlockedStatus
      if (route === 'credential_vault.list_backups') return []
      if (route === 'credential_vault.export_backup') return { fileName: 'before-reset.chatsybackup' }
      if (route === 'credential_vault.reset') {
        return {
          status: { ...unlockedStatus, generation: 2, hasRecoveryKey: true },
          recoveryKey,
          snapshotId: 'vault-reset-test'
        }
      }
      throw new Error(`Unexpected route ${route}`)
    })

    render(<CredentialVaultPanel />)
    await screen.findByText('Unlocked')
    await user.click(screen.getByRole('button', { name: 'Reset credential vault' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByPlaceholderText('Backup password'), 'backup password 01')
    await user.click(within(dialog).getByRole('button', { name: 'Export encrypted backup' }))
    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith('Encrypted backup saved as before-reset.chatsybackup.')
    )
    await user.type(within(dialog).getByLabelText('New master password'), 'new reset password 01')
    await user.type(within(dialog).getByLabelText('Confirm password'), 'new reset password 01')
    await user.type(within(dialog).getByLabelText('Type RESET VAULT to confirm'), 'RESET VAULT')
    const submit = within(dialog).getByRole('button', { name: 'Reset vault' })
    expect(submit).toBeEnabled()
    await user.click(submit)
    await waitFor(() =>
      expect(ipcRequestMock).toHaveBeenCalledWith('credential_vault.reset', {
        newPassword: 'new reset password 01',
        confirmation: 'RESET VAULT'
      })
    )
    expect(await screen.findByLabelText('Recovery Key')).toHaveValue(recoveryKey)
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith(expect.stringContaining('vault-reset-test')))
  })
})
