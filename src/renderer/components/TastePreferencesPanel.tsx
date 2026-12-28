import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useMultiplePreferences } from '@data/hooks/usePreference'
import { ipcApi } from '@renderer/ipc'
import type { TastePortableEnvelopeV1, TastePreferenceRecordV1, TasteScopeType } from '@shared/data/types/taste'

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
const inputClass = 'rounded-md border border-border bg-transparent px-2 py-1 text-sm'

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
          · {record.scope.type}
          {record.scope.id ? `:${record.scope.id}` : ''} · {JSON.stringify(record.value)}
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
  const [tasteFlags, updateTasteFlags] = useMultiplePreferences({
    engine: 'taste.engine.enabled',
    learning: 'taste.learning.enabled',
    registry: 'taste.registry.enabled'
  })
  const [status, setStatus] = useState<TasteStatus | null>(null)
  const [preferences, setPreferences] = useState<TastePreferenceRecordV1[]>([])
  const [candidates, setCandidates] = useState<TastePreferenceRecordV1[]>([])
  const [facet, setFacet] = useState('language')
  const [value, setValue] = useState('es-MX')
  const [scopeType, setScopeType] = useState<TasteScopeType>('global')
  const [scopeId, setScopeId] = useState('')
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
  }, [refresh, tasteFlags.engine, tasteFlags.learning, tasteFlags.registry])

  const run = async (operation: () => Promise<unknown>, successKey: string) => {
    try {
      await operation()
      setMessage(t(successKey))
      await refresh()
    } catch {
      setMessage(t('settings.taste.error'))
    }
  }

  const updateFlag = (key: 'engine' | 'learning' | 'registry', enabled: boolean) => {
    void run(() => updateTasteFlags({ [key]: enabled }), 'settings.taste.saved')
  }

  const savePreference = (source: 'owner_explicit' | 'owner_correction') =>
    run(
      () =>
        ipcApi.request('taste.set_preference', {
          facet,
          scope: { type: scopeType, id: scopeType === 'global' ? null : scopeId.trim() },
          value,
          source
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

  return (
    <div className="space-y-4" data-ui="settings.taste">
      <div>
        <h2 className="text-base font-medium">{t('settings.taste.title')}</h2>
        <p className="text-sm text-muted-foreground">{t('settings.taste.description')}</p>
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">{t('settings.taste.activation')}</h3>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={tasteFlags.engine}
              onChange={(event) => updateFlag('engine', event.target.checked)}
            />
            {t('settings.taste.engine')}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={tasteFlags.learning}
              onChange={(event) => updateFlag('learning', event.target.checked)}
            />
            {t('settings.taste.learning')}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={tasteFlags.registry}
              onChange={(event) => updateFlag('registry', event.target.checked)}
            />
            {t('settings.taste.registry')}
          </label>
        </div>
      </section>

      {status && !status.enabled ? (
        <p className="text-sm text-muted-foreground">{t('settings.taste.disabled')}</p>
      ) : null}

      {status?.enabled && !status.unlocked ? (
        <p className="text-sm text-muted-foreground">{t('settings.taste.locked')}</p>
      ) : null}

      {status?.enabled && status.unlocked ? (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col text-sm">
              <span className="text-muted-foreground">{t('settings.taste.facet')}</span>
              <input className={inputClass} value={facet} onChange={(event) => setFacet(event.target.value)} />
            </label>
            <label className="flex flex-col text-sm">
              <span className="text-muted-foreground">{t('settings.taste.value')}</span>
              <input className={inputClass} value={value} onChange={(event) => setValue(event.target.value)} />
            </label>
            <label className="flex flex-col text-sm">
              <span className="text-muted-foreground">{t('settings.taste.scope')}</span>
              <select
                className={inputClass}
                value={scopeType}
                onChange={(event) => setScopeType(event.target.value as TasteScopeType)}>
                <option value="global">global</option>
                <option value="project">project</option>
                <option value="assistant">assistant</option>
                <option value="agent">agent</option>
                <option value="task">task</option>
              </select>
            </label>
            {scopeType !== 'global' ? (
              <label className="flex flex-col text-sm">
                <span className="text-muted-foreground">{t('settings.taste.scopeId')}</span>
                <input className={inputClass} value={scopeId} onChange={(event) => setScopeId(event.target.value)} />
              </label>
            ) : null}
            <button type="button" className={buttonClass} onClick={() => void savePreference('owner_explicit')}>
              {t('settings.taste.save')}
            </button>
            <button type="button" className={buttonClass} onClick={() => void savePreference('owner_correction')}>
              {t('settings.taste.addCorrection')}
            </button>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col text-sm">
              <span className="text-muted-foreground">{t('settings.taste.transferPassword')}</span>
              <input
                className={inputClass}
                type="password"
                value={transferPassword}
                onChange={(event) => setTransferPassword(event.target.value)}
              />
            </label>
            <button type="button" className={buttonClass} onClick={() => void exportPreferences()}>
              {t('settings.taste.export')}
            </button>
            <button type="button" className={buttonClass} onClick={() => void importPreferences()}>
              {t('settings.taste.import')}
            </button>
          </div>
        </>
      ) : null}

      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}

      {status?.enabled && status.unlocked ? (
        <>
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
        </>
      ) : null}
    </div>
  )
}
