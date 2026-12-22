import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ipcApi } from '@renderer/ipc'
import type { TastePortableEnvelopeV1, TastePreferenceRecordV1 } from '@shared/data/types/taste'

interface TasteStatus {
  enabled: boolean
  unlocked: boolean
  spaceId: string | null
  revision: number | null
  preferenceCount: number
  candidateCount: number
  conflictCount: number
}

const buttonClass =
  'rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50'

function PreferenceRow({
  record,
  actionLabel,
  onAction
}: {
  record: TastePreferenceRecordV1
  actionLabel: string
  onAction: (preferenceId: string) => void
}) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
      <span className="min-w-0 truncate">
        <span className="font-medium">{record.facet}</span>
        <span className="text-muted-foreground">
          {' '}
          · {record.scope.type} · {JSON.stringify(record.value)}
        </span>
      </span>
      <button type="button" className={buttonClass} onClick={() => onAction(record.preferenceId)}>
        {actionLabel}
      </button>
    </li>
  )
}

export function TastePreferencesPanel() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<TasteStatus | null>(null)
  const [preferences, setPreferences] = useState<TastePreferenceRecordV1[]>([])
  const [candidates, setCandidates] = useState<TastePreferenceRecordV1[]>([])
  const [facet, setFacet] = useState('language')
  const [value, setValue] = useState('es-MX')
  const [transferPassword, setTransferPassword] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const nextStatus = await ipcApi.request('taste.status')
      setStatus(nextStatus)
      if (!nextStatus.enabled || !nextStatus.unlocked) {
        setPreferences([])
        setCandidates([])
        return
      }
      const [nextPreferences, nextCandidates] = await Promise.all([
        ipcApi.request('taste.list_preferences', { includeRevoked: false }),
        ipcApi.request('taste.list_candidates')
      ])
      setPreferences(nextPreferences)
      setCandidates(nextCandidates)
    } catch {
      setStatus(null)
      setMessage(t('settings.taste.error'))
    }
  }, [t])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const run = async (operation: () => Promise<unknown>, successKey: string) => {
    try {
      await operation()
      setMessage(t(successKey))
      await refresh()
    } catch {
      setMessage(t('settings.taste.error'))
    }
  }

  const savePreference = () =>
    run(
      () =>
        ipcApi.request('taste.set_preference', {
          facet,
          scope: { type: 'global', id: null },
          value,
          source: 'owner_explicit'
        }),
      'settings.taste.saved'
    )

  const confirmCandidate = (preferenceId: string) =>
    run(() => ipcApi.request('taste.confirm_candidate', { preferenceId }), 'settings.taste.saved')

  const revokePreference = (preferenceId: string) =>
    run(() => ipcApi.request('taste.revoke_preference', { preferenceId }), 'settings.taste.saved')

  const exportPreferences = () =>
    run(async () => {
      const envelope = await ipcApi.request('taste.export', { transferPassword })
      await navigator.clipboard.writeText(JSON.stringify(envelope))
    }, 'settings.taste.exported')

  const importPreferences = () =>
    run(async () => {
      const text = await navigator.clipboard.readText()
      const envelope = JSON.parse(text) as TastePortableEnvelopeV1
      await ipcApi.request('taste.import', { envelope, transferPassword, mode: 'merge' })
    }, 'settings.taste.imported')

  if (status && !status.enabled) {
    return <p className="text-sm text-muted-foreground">{t('settings.taste.disabled')}</p>
  }

  return (
    <div className="space-y-4" data-ui="settings.taste">
      <div>
        <h2 className="text-base font-medium">{t('settings.taste.title')}</h2>
        <p className="text-sm text-muted-foreground">{t('settings.taste.description')}</p>
      </div>

      {status && !status.unlocked ? (
        <p className="text-sm text-muted-foreground">{t('settings.taste.locked')}</p>
      ) : null}

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col text-sm">
          <span className="text-muted-foreground">{t('settings.taste.facet')}</span>
          <input
            className="rounded-md border border-border bg-transparent px-2 py-1"
            value={facet}
            onChange={(event) => setFacet(event.target.value)}
          />
        </label>
        <label className="flex flex-col text-sm">
          <span className="text-muted-foreground">{t('settings.taste.value')}</span>
          <input
            className="rounded-md border border-border bg-transparent px-2 py-1"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <label className="flex flex-col text-sm">
          <span className="text-muted-foreground">{t('settings.taste.transferPassword')}</span>
          <input
            className="rounded-md border border-border bg-transparent px-2 py-1"
            type="password"
            value={transferPassword}
            onChange={(event) => setTransferPassword(event.target.value)}
          />
        </label>
        <button type="button" className={buttonClass} onClick={() => void savePreference()}>
          {t('settings.taste.save')}
        </button>
        <button type="button" className={buttonClass} onClick={() => void exportPreferences()}>
          {t('settings.taste.export')}
        </button>
        <button type="button" className={buttonClass} onClick={() => void importPreferences()}>
          {t('settings.taste.import')}
        </button>
      </div>

      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}

      <section className="space-y-2">
        <h3 className="text-sm font-medium">{t('settings.taste.preferences')}</h3>
        {preferences.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('settings.taste.empty')}</p>
        ) : (
          <ul className="space-y-2">
            {preferences.map((record) => (
              <PreferenceRow
                key={record.preferenceId}
                record={record}
                actionLabel={t('settings.taste.revoke')}
                onAction={(preferenceId) => void revokePreference(preferenceId)}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">{t('settings.taste.candidates')}</h3>
        {candidates.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('settings.taste.empty')}</p>
        ) : (
          <ul className="space-y-2">
            {candidates.map((record) => (
              <PreferenceRow
                key={record.preferenceId}
                record={record}
                actionLabel={t('settings.taste.confirm')}
                onAction={(preferenceId) => void confirmCandidate(preferenceId)}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
