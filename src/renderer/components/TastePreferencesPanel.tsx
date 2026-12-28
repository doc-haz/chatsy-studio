import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { useMultiplePreferences } from '@data/hooks/usePreference'
import { ipcApi } from '@renderer/ipc'
import {
  TASTE_MEMORY_KINDS,
  type TasteMemoryKind,
  type TasteMemoryRecordV1,
  type TastePortableEnvelopeV1,
  type TastePreferenceRecordV1,
  type TasteScopeType
} from '@shared/data/types/taste'

interface TasteStatus {
  enabled: boolean
  unlocked: boolean
  spaceId: string | null
  revision: number | null
  preferenceCount: number
  candidateCount: number
  conflictCount: number
  memoryCount?: number
  memoryCandidateCount?: number
  tombstoneCount?: number
}

const buttonClass =
  'rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50'
const inputClass = 'rounded-md border border-border bg-transparent px-2 py-1 text-sm'
const MEMORY_KIND_LABEL_KEYS: Record<TasteMemoryKind, string> = {
  personal_fact: 'settings.taste.kind.personal_fact',
  project_context: 'settings.taste.kind.project_context',
  workflow: 'settings.taste.kind.workflow',
  user_instruction: 'settings.taste.kind.user_instruction'
}

const MEMORY_STATUS_LABEL_KEYS: Record<TasteMemoryRecordV1['status'], string> = {
  active: 'settings.taste.memoryStatus.active',
  superseded: 'settings.taste.memoryStatus.superseded',
  revoked: 'settings.taste.memoryStatus.revoked',
  proposed: 'settings.taste.memoryStatus.proposed'
}

const MEMORY_KEY_LABEL_KEYS: Record<string, string> = {
  residence: 'settings.taste.memoryKeyLabel.residence',
  employer: 'settings.taste.memoryKeyLabel.employer',
  profession: 'settings.taste.memoryKeyLabel.profession',
  birthday: 'settings.taste.memoryKeyLabel.birthday',
  allergy: 'settings.taste.memoryKeyLabel.allergy',
  name: 'settings.taste.memoryKeyLabel.name',
  preferred_name: 'settings.taste.memoryKeyLabel.preferredName',
  usage: 'settings.taste.memoryKeyLabel.usage',
  learning: 'settings.taste.memoryKeyLabel.learning',
  possession: 'settings.taste.memoryKeyLabel.possession'
}

const PREFERENCE_FACET_LABEL_KEYS: Record<string, string> = {
  language: 'settings.taste.facetLabel.language',
  formatting: 'settings.taste.facetLabel.formatting',
  verbosity: 'settings.taste.facetLabel.verbosity',
  response_style: 'settings.taste.facetLabel.responseStyle',
  code_style: 'settings.taste.facetLabel.codeStyle',
  explanation_depth: 'settings.taste.facetLabel.explanationDepth',
  response_tone: 'settings.taste.facetLabel.responseTone',
  response_length: 'settings.taste.facetLabel.responseLength'
}

function humanizeTechnicalSuffix(value: string): string {
  const words = value
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!words) return value
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function memoryKeyLabel(t: (key: string, options?: Record<string, string>) => string, key: string): string {
  const mapped = MEMORY_KEY_LABEL_KEYS[key]
  if (mapped) return t(mapped)
  if (key.startsWith('project.')) {
    const slug = key.slice('project.'.length).replace(/_/g, ' ').trim()
    if (/^(?:de\s+)?pruebas\b/i.test(slug)) return t('settings.taste.memoryKeyLabel.testProject')
    return t('settings.taste.memoryKeyLabel.projectNamed', { name: humanizeTechnicalSuffix(slug) })
  }
  if (key.startsWith('detail.')) {
    const slug = key.slice('detail.'.length)
    return t('settings.taste.memoryKeyLabel.detailNamed', { name: humanizeTechnicalSuffix(slug) })
  }
  if (key.startsWith('note.')) {
    return t('settings.taste.memoryKeyLabel.noteNamed', {
      name: humanizeTechnicalSuffix(key.slice('note.'.length))
    })
  }
  return humanizeTechnicalSuffix(key)
}

function preferenceFacetLabel(t: (key: string, options?: Record<string, string>) => string, facet: string): string {
  const mapped = PREFERENCE_FACET_LABEL_KEYS[facet]
  if (mapped) return t(mapped)
  if (facet.startsWith('preference.')) {
    return t('settings.taste.facetLabel.preferenceNamed', {
      name: humanizeTechnicalSuffix(facet.slice('preference.'.length))
    })
  }
  return humanizeTechnicalSuffix(facet)
}

function TechnicalKeyDetails({ label, rawKey }: { label: string; rawKey: string }) {
  const { t } = useTranslation()
  return (
    <details className="mt-1 text-xs text-muted-foreground">
      <summary className="w-fit cursor-pointer select-none">
        {t('settings.taste.technicalKeyDetails', { label })}
      </summary>
      <code className="mt-1 block break-all font-mono text-[11px]">{rawKey}</code>
    </details>
  )
}

function PreferenceRow({
  record,
  actionLabel,
  onAction
}: {
  record: TastePreferenceRecordV1
  actionLabel: string
  onAction: (preferenceId: string) => void
}) {
  const { t } = useTranslation()
  const label = preferenceFacetLabel(t, record.facet)
  return (
    <li className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
      <span className="min-w-0">
        <span className="block truncate">
          <span className="font-medium">{label}</span>
          <span className="text-muted-foreground">
            {' '}
            · {record.scope.type}
            {record.scope.id ? `:${record.scope.id}` : ''} · {JSON.stringify(record.value)}
          </span>
        </span>
        <TechnicalKeyDetails label={label} rawKey={record.facet} />
      </span>
      <button type="button" className={buttonClass} onClick={() => onAction(record.preferenceId)}>
        {actionLabel}
      </button>
    </li>
  )
}

function MemoryRow({ record, actions }: { record: TasteMemoryRecordV1; actions: ReactNode }) {
  const { t } = useTranslation()
  const label = memoryKeyLabel(t, record.key)
  return (
    <li
      data-ui="settings.taste.memory-row"
      data-memory-id={record.memoryId}
      data-memory-status={record.status}
      className="flex flex-col gap-2 rounded-md border border-border px-3 py-2 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{label}</span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
              {t(MEMORY_KIND_LABEL_KEYS[record.kind])}
            </span>
            <span className="text-xs text-muted-foreground">
              {record.scope.type}
              {record.scope.id ? `:${record.scope.id}` : ''} · {t(MEMORY_STATUS_LABEL_KEYS[record.status])}
            </span>
          </div>
          <p className="mt-1 break-words text-foreground">{record.text}</p>
          <TechnicalKeyDetails label={label} rawKey={record.key} />
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      </div>
    </li>
  )
}

export function TastePreferencesPanel() {
  const { t } = useTranslation()
  const [tasteFlags, updateTasteFlags] = useMultiplePreferences({
    engine: 'taste.engine.enabled',
    learning: 'taste.learning.enabled',
    autoLearn: 'taste.memory.autolearn.enabled',
    registry: 'taste.registry.enabled'
  })
  const [status, setStatus] = useState<TasteStatus | null>(null)
  const [preferences, setPreferences] = useState<TastePreferenceRecordV1[]>([])
  const [candidates, setCandidates] = useState<TastePreferenceRecordV1[]>([])
  const [memories, setMemories] = useState<TasteMemoryRecordV1[]>([])
  const [memoryCandidates, setMemoryCandidates] = useState<TasteMemoryRecordV1[]>([])
  const [facet, setFacet] = useState('language')
  const [value, setValue] = useState('es-MX')
  const [scopeType, setScopeType] = useState<TasteScopeType>('global')
  const [scopeId, setScopeId] = useState('')
  const [memoryQuery, setMemoryQuery] = useState('')
  const [showInactiveMemories, setShowInactiveMemories] = useState(false)
  const [memoryKind, setMemoryKind] = useState<TasteMemoryKind>('personal_fact')
  const [memoryKey, setMemoryKey] = useState('')
  const [memoryText, setMemoryText] = useState('')
  const [memoryScopeType, setMemoryScopeType] = useState<TasteScopeType>('global')
  const [memoryScopeId, setMemoryScopeId] = useState('')
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null)
  const [transferPassword, setTransferPassword] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const nextStatus = await ipcApi.request('taste.status')
      setStatus(nextStatus)
      if (!nextStatus.enabled || !nextStatus.unlocked) {
        setPreferences([])
        setCandidates([])
        setMemories([])
        setMemoryCandidates([])
        return
      }
      const [nextPreferences, nextCandidates, nextMemories, nextMemoryCandidates] = await Promise.all([
        ipcApi.request('taste.list_preferences', { includeRevoked: false }),
        ipcApi.request('taste.list_candidates'),
        ipcApi.request('taste.list_memories', {
          includeInactive: showInactiveMemories,
          ...(memoryQuery.trim() ? { query: memoryQuery.trim() } : {})
        }),
        ipcApi.request('taste.list_memory_candidates')
      ])
      setPreferences(nextPreferences)
      setCandidates(nextCandidates)
      setMemories(nextMemories)
      setMemoryCandidates(nextMemoryCandidates)
    } catch {
      setStatus(null)
      setMessage(t('settings.taste.error'))
    }
  }, [t, memoryQuery, showInactiveMemories])

  useEffect(() => {
    void refresh()
  }, [refresh, tasteFlags.engine, tasteFlags.learning, tasteFlags.autoLearn, tasteFlags.registry])

  const run = async (operation: () => Promise<unknown>, successMessage: string) => {
    try {
      setMessage(null)
      await operation()
      setMessage(successMessage)
      await refresh()
    } catch (error) {
      setMessage(error instanceof Error && error.message ? error.message : t('settings.taste.error'))
    }
  }

  const updateFlag = (key: 'engine' | 'learning' | 'autoLearn' | 'registry', enabled: boolean) => {
    void run(() => updateTasteFlags({ [key]: enabled }), t('settings.taste.saved'))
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
      t('settings.taste.saved')
    )

  const confirmCandidate = (preferenceId: string) =>
    run(() => ipcApi.request('taste.confirm_candidate', { preferenceId }), t('settings.taste.saved'))

  const revokePreference = (preferenceId: string) =>
    run(() => ipcApi.request('taste.revoke_preference', { preferenceId }), t('settings.taste.saved'))

  const resetMemoryForm = () => {
    setEditingMemoryId(null)
    setMemoryKind('personal_fact')
    setMemoryKey('')
    setMemoryText('')
    setMemoryScopeType('global')
    setMemoryScopeId('')
  }

  const editMemory = (record: TasteMemoryRecordV1) => {
    setEditingMemoryId(record.memoryId)
    setMemoryKind(record.kind)
    setMemoryKey(record.key)
    setMemoryText(record.text)
    setMemoryScopeType(record.scope.type)
    setMemoryScopeId(record.scope.id ?? '')
  }

  const saveMemory = () => {
    const scope = { type: memoryScopeType, id: memoryScopeType === 'global' ? null : memoryScopeId.trim() }
    if (editingMemoryId) {
      void run(async () => {
        await ipcApi.request('taste.update_memory', {
          memoryId: editingMemoryId,
          kind: memoryKind,
          key: memoryKey.trim(),
          text: memoryText.trim(),
          scope
        })
        resetMemoryForm()
      }, t('settings.taste.memorySaved'))
      return
    }
    void run(async () => {
      await ipcApi.request('taste.remember_memory', {
        kind: memoryKind,
        key: memoryKey.trim(),
        text: memoryText.trim(),
        scope,
        source: 'panel'
      })
      resetMemoryForm()
    }, t('settings.taste.memorySaved'))
  }

  const revokeMemory = (memoryId: string) =>
    run(() => ipcApi.request('taste.revoke_memory', { memoryId }), t('settings.taste.memoryRevoked'))

  const restoreMemory = (memoryId: string) =>
    run(() => ipcApi.request('taste.restore_memory', { memoryId }), t('settings.taste.memoryRestored'))

  const deleteMemory = (memoryId: string) => {
    if (editingMemoryId === memoryId) resetMemoryForm()
    void run(() => ipcApi.request('taste.delete_memory', { memoryId }), t('settings.taste.memoryDeleted'))
  }

  const confirmMemoryCandidate = (memoryId: string) =>
    run(() => ipcApi.request('taste.confirm_memory_candidate', { memoryId }), t('settings.taste.memorySaved'))

  const rejectMemoryCandidate = (memoryId: string) =>
    run(() => ipcApi.request('taste.reject_memory_candidate', { memoryId }), t('settings.taste.saved'))

  const exportPreferences = () =>
    run(async () => {
      const envelope = await ipcApi.request('taste.export', { transferPassword })
      await navigator.clipboard.writeText(JSON.stringify(envelope))
    }, t('settings.taste.exported'))

  const importPreferences = () =>
    run(async () => {
      const text = await navigator.clipboard.readText()
      const envelope = JSON.parse(text) as TastePortableEnvelopeV1
      await ipcApi.request('taste.import', { envelope, transferPassword, mode: 'merge' })
    }, t('settings.taste.imported'))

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
              checked={tasteFlags.autoLearn}
              onChange={(event) => updateFlag('autoLearn', event.target.checked)}
            />
            {t('settings.taste.autoLearn')}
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
        <p className="text-xs text-muted-foreground">{t('settings.taste.memoryAutoLearnHint')}</p>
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

      {message ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <p role="status" data-ui="settings.taste.status">
            {message}
          </p>
          <button
            type="button"
            className="text-xs underline"
            data-ui="settings.taste.clear-status"
            onClick={() => setMessage(null)}>
            {t('settings.taste.clearStatus')}
          </button>
        </div>
      ) : null}

      {status?.enabled && status.unlocked ? (
        <>
          <section className="space-y-2">
            <h3 className="text-sm font-medium">{t('settings.taste.preferences')}</h3>
            {preferences.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('settings.taste.preferencesEmpty')}</p>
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
              <p className="text-sm text-muted-foreground">{t('settings.taste.preferenceCandidatesEmpty')}</p>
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

          <section className="space-y-3" data-ui="settings.taste.memory">
            <div>
              <h3 className="text-sm font-medium">{t('settings.taste.memory')}</h3>
              <p className="text-xs text-muted-foreground">{t('settings.taste.memoryDescription')}</p>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col text-sm">
                <span className="text-muted-foreground">{t('settings.taste.memorySearch')}</span>
                <input
                  className={inputClass}
                  placeholder={t('settings.taste.memorySearchPlaceholder')}
                  value={memoryQuery}
                  onChange={(event) => setMemoryQuery(event.target.value)}
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={showInactiveMemories}
                  onChange={(event) => setShowInactiveMemories(event.target.checked)}
                />
                {t('settings.taste.memoryShowInactive')}
              </label>
            </div>

            <div className="flex flex-wrap items-end gap-2" data-ui="settings.taste.memory-form">
              <label className="flex flex-col text-sm">
                <span className="text-muted-foreground">{t('settings.taste.memoryKind')}</span>
                <select
                  className={inputClass}
                  value={memoryKind}
                  onChange={(event) => setMemoryKind(event.target.value as TasteMemoryKind)}>
                  {TASTE_MEMORY_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {t(MEMORY_KIND_LABEL_KEYS[kind])}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col text-sm">
                <span className="text-muted-foreground">{t('settings.taste.memoryKey')}</span>
                <input
                  className={inputClass}
                  value={memoryKey}
                  onChange={(event) => setMemoryKey(event.target.value)}
                />
              </label>
              <label className="flex min-w-64 flex-1 flex-col text-sm">
                <span className="text-muted-foreground">{t('settings.taste.memoryText')}</span>
                <input
                  className={inputClass}
                  value={memoryText}
                  onChange={(event) => setMemoryText(event.target.value)}
                />
              </label>
              <label className="flex flex-col text-sm">
                <span className="text-muted-foreground">{t('settings.taste.scope')}</span>
                <select
                  className={inputClass}
                  value={memoryScopeType}
                  onChange={(event) => setMemoryScopeType(event.target.value as TasteScopeType)}>
                  <option value="global">global</option>
                  <option value="project">project</option>
                  <option value="assistant">assistant</option>
                  <option value="agent">agent</option>
                  <option value="task">task</option>
                </select>
              </label>
              {memoryScopeType !== 'global' ? (
                <label className="flex flex-col text-sm">
                  <span className="text-muted-foreground">{t('settings.taste.scopeId')}</span>
                  <input
                    className={inputClass}
                    value={memoryScopeId}
                    onChange={(event) => setMemoryScopeId(event.target.value)}
                  />
                </label>
              ) : null}
              <button
                type="button"
                className={buttonClass}
                disabled={!memoryKey.trim() || !memoryText.trim()}
                onClick={() => saveMemory()}>
                {editingMemoryId ? t('settings.taste.memoryUpdate') : t('settings.taste.memorySave')}
              </button>
              {editingMemoryId ? (
                <button type="button" className={buttonClass} onClick={() => resetMemoryForm()}>
                  {t('settings.taste.memoryCancel')}
                </button>
              ) : null}
            </div>

            {memories.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('settings.taste.memoryEmpty')}</p>
            ) : (
              <ul className="space-y-2">
                {memories.map((record) => (
                  <MemoryRow
                    key={record.memoryId}
                    record={record}
                    actions={
                      <>
                        {record.status === 'active' ? (
                          <>
                            <button type="button" className={buttonClass} onClick={() => editMemory(record)}>
                              {t('settings.taste.memoryEdit')}
                            </button>
                            <button
                              type="button"
                              className={buttonClass}
                              onClick={() => void revokeMemory(record.memoryId)}>
                              {t('settings.taste.revoke')}
                            </button>
                          </>
                        ) : null}
                        {record.status === 'revoked' ? (
                          <button
                            type="button"
                            className={buttonClass}
                            onClick={() => void restoreMemory(record.memoryId)}>
                            {t('settings.taste.memoryRestore')}
                          </button>
                        ) : null}
                        <button type="button" className={buttonClass} onClick={() => deleteMemory(record.memoryId)}>
                          {t('settings.taste.memoryDelete')}
                        </button>
                      </>
                    }
                  />
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-2" data-ui="settings.taste.memory-candidates">
            <h3 className="text-sm font-medium">{t('settings.taste.memoryCandidates')}</h3>
            <p className="text-xs text-muted-foreground">{t('settings.taste.memoryUnconfirmed')}</p>
            {memoryCandidates.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('settings.taste.memoryCandidatesEmpty')}</p>
            ) : (
              <ul className="space-y-2">
                {memoryCandidates.map((record) => (
                  <MemoryRow
                    key={record.memoryId}
                    record={record}
                    actions={
                      <>
                        <button
                          type="button"
                          className={buttonClass}
                          onClick={() => void confirmMemoryCandidate(record.memoryId)}>
                          {t('settings.taste.memoryConfirm')}
                        </button>
                        <button
                          type="button"
                          className={buttonClass}
                          onClick={() => void rejectMemoryCandidate(record.memoryId)}>
                          {t('settings.taste.memoryReject')}
                        </button>
                      </>
                    }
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
