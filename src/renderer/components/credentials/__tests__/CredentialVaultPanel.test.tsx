// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { OutputFor } from '@shared/ipc/types'

const mocks = vi.hoisted(() => ({ request: vi.fn() }))

vi.mock('@renderer/ipc', () => ({
  ipcApi: { request: (...args: unknown[]) => mocks.request(...args) }
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'es-MX' }
  })
}))

import { CredentialVaultPanel } from '../CredentialVaultPanel'

type VaultStatus = OutputFor<'credential_vault.status.get'>
type AuthorizationEntry = OutputFor<'credential_vault.trusted_devices.list'>[number]

const baseStatus: VaultStatus = {
  status: 'locked',
  hasVaultFile: true,
  portable: true,
  minPasswordLength: 8,
  unlockMode: 'always_ask',
  strictMode: false,
  trustedDeviceAvailable: true,
  trustedDeviceBackend: 'dpapi'
}

const migration = {
  providersMigrated: 0,
  preferencesMigrated: 0,
  agentEnvironmentsMigrated: 0,
  pluginSecretsMigrated: 0,
  mcpOAuthFilesMigrated: 0,
  copilotTokenMigrated: false,
  remoteIdentityMigrated: false,
  errorCount: 0
}

function setupRoutes(
  options: {
    status?: VaultStatus
    authorizations?: AuthorizationEntry[]
  } = {}
) {
  const status = options.status ?? baseStatus
  const authorizations = options.authorizations ?? []
  mocks.request.mockImplementation(async (route: string, payload?: unknown) => {
    switch (route) {
      case 'credential_vault.status.get':
        return status
      case 'credential_vault.trusted_devices.list':
        return authorizations
      case 'credential_vault.list_backups':
        return []
      case 'credential_vault.unlock': {
        const modality = (payload as { modality?: string } | undefined)?.modality ?? 'always_ask'
        return {
          status: { ...status, status: 'unlocked', unlockMode: modality },
          migration
        }
      }
      case 'credential_vault.lock':
      case 'credential_vault.trusted_devices.revoke_current':
      case 'credential_vault.trusted_devices.revoke':
      case 'credential_vault.trusted_devices.forget_all':
      case 'credential_vault.trusted_devices.restore_strict':
        return { ...status, status: 'locked', currentAuthorization: undefined }
      case 'credential_vault.trusted_devices.disable_strict':
        return { ...status, strictMode: false }
      default:
        return undefined
    }
  })
}

beforeEach(() => {
  mocks.request.mockReset()
})

describe('CredentialVaultPanel trusted device UI', () => {
  it('defaults to always asking and shows the visible remember-on-this-device explanation', async () => {
    setupRoutes()
    render(<CredentialVaultPanel />)

    expect(await screen.findByTestId('credential-vault-panel')).toBeInTheDocument()
    expect(screen.getByTestId('radio-group')).toHaveAttribute('data-value', 'always_ask')
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.always_ask' })).toBeEnabled()
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.24h' })).toBeEnabled()
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.7d' })).toBeEnabled()
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.until_revoked' })).toBeEnabled()
    expect(screen.getByTestId('remember-device-notice')).toHaveTextContent(
      'settings.credential_vault.remember_device_title'
    )
    expect(screen.getByTestId('remember-device-notice')).toHaveTextContent(
      'settings.credential_vault.remember_device_notice'
    )
    expect(screen.getByTestId('trusted-device-availability')).toHaveTextContent(
      'settings.credential_vault.trusted_available'
    )
  })

  it('sends the selected modality on unlock and keeps always-ask as the post-unlock default', async () => {
    setupRoutes()
    const user = userEvent.setup()
    render(<CredentialVaultPanel />)

    await screen.findByTestId('credential-vault-panel')
    await user.click(screen.getByRole('radio', { name: 'settings.credential_vault.modality.until_revoked' }))
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.until_revoked' })).toBeChecked()
    await user.type(screen.getByLabelText('settings.credential_vault.master_password'), 'synthetic-pass-020')
    await user.click(screen.getByRole('button', { name: 'settings.credential_vault.unlock' }))

    await waitFor(() =>
      expect(mocks.request).toHaveBeenCalledWith('credential_vault.unlock', {
        password: 'synthetic-pass-020',
        modality: 'until_revoked'
      })
    )
    expect(await screen.findByText('settings.credential_vault.unlocked_notice')).toBeInTheDocument()
  })

  it('disables persistent modalities when OS-protected storage is unavailable', async () => {
    setupRoutes({
      status: {
        ...baseStatus,
        trustedDeviceAvailable: false,
        trustedDeviceReason: 'insecure_backend'
      }
    })
    render(<CredentialVaultPanel />)

    await screen.findByTestId('credential-vault-panel')
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.always_ask' })).toBeEnabled()
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.session' })).toBeEnabled()
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.24h' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.7d' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.until_revoked' })).toBeDisabled()
    expect(screen.getByTestId('trusted-device-availability')).toHaveTextContent(
      'settings.credential_vault.trusted_unavailable'
    )
  })

  it('displays current and known authorizations and invokes revoke and strict-mode actions', async () => {
    const authorization: AuthorizationEntry = {
      id: 'a'.repeat(64),
      isCurrent: true,
      modality: '24h',
      authorizedAt: '2026-12-21T12:00:00.000Z',
      expiresAt: '2026-12-22T12:00:00.000Z',
      status: 'active'
    }
    setupRoutes({
      status: {
        ...baseStatus,
        currentAuthorization: {
          status: 'active',
          modality: '24h',
          authorizedAt: authorization.authorizedAt ?? undefined,
          expiresAt: authorization.expiresAt
        }
      },
      authorizations: [authorization]
    })
    const user = userEvent.setup()
    render(<CredentialVaultPanel />)

    expect(await screen.findByTestId('known-authorization-entry')).toHaveTextContent(
      'settings.credential_vault.modality.24h'
    )
    expect(screen.getByTestId('current-authorization')).toHaveTextContent(
      'settings.credential_vault.authorization_status.active'
    )

    await user.click(
      within(screen.getByTestId('current-authorization')).getByRole('button', {
        name: 'settings.credential_vault.revoke_current_authorization'
      })
    )
    await waitFor(() => expect(mocks.request).toHaveBeenCalledWith('credential_vault.trusted_devices.revoke_current'))

    await user.click(screen.getByRole('button', { name: 'settings.credential_vault.forget_all_devices' }))
    await waitFor(() => expect(mocks.request).toHaveBeenCalledWith('credential_vault.trusted_devices.forget_all'))

    await user.click(screen.getByRole('button', { name: 'settings.credential_vault.restore_strict_mode' }))
    await waitFor(() => expect(mocks.request).toHaveBeenCalledWith('credential_vault.trusted_devices.restore_strict'))
  })

  it('disables persistent modalities and offers explicit disable when strict portable mode is active', async () => {
    setupRoutes({
      status: {
        ...baseStatus,
        strictMode: true
      }
    })
    const user = userEvent.setup()
    render(<CredentialVaultPanel />)

    await screen.findByTestId('credential-vault-panel')
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.always_ask' })).toBeEnabled()
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.session' })).toBeEnabled()
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.24h' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.7d' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'settings.credential_vault.modality.until_revoked' })).toBeDisabled()
    expect(screen.getByTestId('strict-mode-active-notice')).toHaveTextContent(
      'settings.credential_vault.strict_mode_active_notice'
    )
    expect(screen.getByTestId('strict-portable-notice')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'settings.credential_vault.disable_strict_mode' }))
    await waitFor(() => expect(mocks.request).toHaveBeenCalledWith('credential_vault.trusted_devices.disable_strict'))
  })

  it('shows unverified status and distinguishes current-row from old-row revocation labels', async () => {
    const current: AuthorizationEntry = {
      id: 'b'.repeat(64),
      isCurrent: true,
      modality: '24h',
      authorizedAt: '2026-12-21T12:00:00.000Z',
      expiresAt: '2026-12-22T12:00:00.000Z',
      status: 'unverified'
    }
    const old: AuthorizationEntry = {
      id: 'a'.repeat(64),
      isCurrent: false,
      modality: 'until_revoked',
      authorizedAt: '2026-12-20T12:00:00.000Z',
      expiresAt: null,
      status: 'expired'
    }
    setupRoutes({
      status: {
        ...baseStatus,
        currentAuthorization: {
          status: 'unverified',
          modality: '24h',
          authorizedAt: current.authorizedAt ?? undefined,
          expiresAt: current.expiresAt,
          reason: 'auto_unlock_failed'
        }
      },
      authorizations: [old, current]
    })
    const user = userEvent.setup()
    render(<CredentialVaultPanel />)

    await screen.findByTestId('current-authorization')
    expect(screen.getByTestId('current-authorization')).toHaveTextContent(
      'settings.credential_vault.authorization_status.unverified'
    )
    const entries = screen.getAllByTestId('known-authorization-entry')
    expect(entries).toHaveLength(2)
    expect(entries[0]).toHaveTextContent('settings.credential_vault.revoke_authorization_entry')
    expect(entries[1]).toHaveTextContent('settings.credential_vault.revoke_current_authorization')

    await user.click(
      within(entries[0]).getByRole('button', { name: 'settings.credential_vault.revoke_authorization_entry' })
    )
    await waitFor(() =>
      expect(mocks.request).toHaveBeenCalledWith('credential_vault.trusted_devices.revoke', { id: old.id })
    )
  })
})
