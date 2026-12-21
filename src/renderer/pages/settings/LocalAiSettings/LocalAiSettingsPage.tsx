import { Cpu, Plus, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge, Button } from '@cherrystudio/ui'
import { SettingsContentColumn, SettingsPageHeader, SettingDivider } from '@renderer/components/SettingsPrimitives'
import { useProviders } from '@renderer/hooks/useProvider'
import { ipcApi } from '@renderer/ipc'
import { LOCAL_AI_TEMPLATES } from '@shared/data/localAi/localAiDefaults'
import type { OutputFor } from '@shared/ipc/types'

import { TRANSPORT_LABEL_KEYS } from './labels'
import { LocalAiWizard } from './LocalAiWizard'

type StatusOutput = OutputFor<'local_ai.status'>
type MigrationInspection = StatusOutput['migration']['inspection']
type MigrationReport = OutputFor<'local_ai.migration_run'>

export function LocalAiSettingsPage() {
  const { t } = useTranslation()
  const { providers, refetch } = useProviders()
  const [status, setStatus] = useState<StatusOutput | null>(null)
  const [statusError, setStatusError] = useState(false)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [migrationReport, setMigrationReport] = useState<MigrationReport | null>(null)
  const [migrationBusy, setMigrationBusy] = useState(false)
  const [migrationError, setMigrationError] = useState(false)

  const loadStatus = useCallback(async () => {
    try {
      const result = await ipcApi.request('local_ai.status')
      setStatus(result)
      setStatusError(false)
    } catch {
      setStatusError(true)
    }
  }, [])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  const localProviders = useMemo(() => providers.filter((provider) => Boolean(provider.settings?.localAi)), [providers])

  const runMigration = async () => {
    if (migrationBusy) return
    setMigrationBusy(true)
    setMigrationError(false)
    setMigrationReport(null)
    try {
      const report = await ipcApi.request('local_ai.migration_run', { confirm: true })
      setMigrationReport(report)
      if (report.migrated) {
        await Promise.all([loadStatus(), Promise.resolve(refetch())])
      }
    } catch {
      setMigrationError(true)
    } finally {
      setMigrationBusy(false)
    }
  }

  const flags = status?.flags
  const wizardEnabled = Boolean(flags?.master && flags?.wizard)
  const inspection = status?.migration.inspection
  const showMigrationCard = Boolean(inspection?.exists && !inspection.alreadyMigrated)
  const migrationBlocked = inspection?.classification === 'AMBIGUA'
  const migrationEnabled = Boolean(flags?.chatsyHomeMigration)

  const classificationLabel = (value: MigrationInspection['classification']) => {
    switch (value) {
      case 'PRISTINE_SEED':
        return t('localAi.migration.classification.pristine')
      case 'CUSTOM_OR_REFERENCED':
        return t('localAi.migration.classification.custom')
      case 'AMBIGUA':
        return t('localAi.migration.classification.ambiguous')
      case 'AUSENTE':
      default:
        return t('localAi.migration.classification.absent')
    }
  }

  return (
    <SettingsContentColumn data-testid="local-ai-settings">
      <SettingsPageHeader
        title={t('localAi.title')}
        description={t('localAi.subtitle')}
        action={
          <Button
            type="button"
            size="sm"
            disabled={!wizardEnabled || wizardOpen}
            onClick={() => {
              setNotice(null)
              setWizardOpen(true)
            }}>
            <Plus aria-hidden="true" className="size-4" />
            {t('localAi.actions.add')}
          </Button>
        }
      />

      {statusError && (
        <p role="alert" className="mb-4 text-xs text-destructive">
          {t('localAi.errors.UNKNOWN')}
        </p>
      )}

      {flags && !flags.master && (
        <div className="mb-5 rounded-md border border-warning-border/50 bg-warning-subtle/20 p-3 text-xs">
          <div className="flex items-center gap-2 font-medium">
            <Badge variant="outline">{t('localAi.disabled.badge')}</Badge>
            {t('localAi.disabled.title')}
          </div>
          <p className="mt-1 mb-0 leading-5 text-muted-foreground">{t('localAi.disabled.description')}</p>
        </div>
      )}

      {flags?.master && !flags.wizard && (
        <p className="mb-4 text-xs text-muted-foreground">{t('localAi.wizard.disabledHint')}</p>
      )}

      {notice && (
        <p
          role="status"
          className="mb-4 rounded-md border border-positive-border bg-positive-subtle/20 p-3 text-xs text-positive">
          {notice}
        </p>
      )}

      {showMigrationCard && inspection && (
        <section
          data-testid="local-ai-migration-card"
          className="mb-6 rounded-lg border border-border bg-background-subtle/40 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="m-0 text-sm font-semibold">{t('localAi.migration.title')}</h2>
            <Badge variant="secondary">{classificationLabel(inspection.classification)}</Badge>
          </div>
          <p className="mt-2 mb-3 text-xs leading-5 text-muted-foreground">{t('localAi.migration.description')}</p>
          {inspection.classification === 'PRISTINE_SEED' && (
            <p className="mt-0 mb-3 text-xs leading-5 text-muted-foreground">{t('localAi.migration.pristineNote')}</p>
          )}
          {migrationBlocked && (
            <p role="alert" className="mt-0 mb-3 text-xs text-destructive">
              {t('localAi.migration.ambiguity')}
            </p>
          )}
          {!migrationEnabled && (
            <p className="mt-0 mb-3 text-xs text-muted-foreground">{t('localAi.migration.disabledHint')}</p>
          )}
          {!migrationBlocked && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!migrationEnabled || migrationBusy}
              onClick={() => void runMigration()}>
              <RefreshCw aria-hidden="true" className="size-4" />
              {migrationBusy ? t('localAi.migration.running') : t('localAi.migration.action')}
            </Button>
          )}
          {migrationReport && (
            <p role="status" className="mt-3 mb-0 text-xs text-muted-foreground">
              {migrationReport.migrated
                ? t('localAi.migration.done', {
                    classification: classificationLabel(migrationReport.classification)
                  })
                : migrationReport.idempotent
                  ? t('localAi.migration.idempotent')
                  : t('localAi.migration.failure')}
            </p>
          )}
          {migrationError && (
            <p role="alert" className="mt-3 mb-0 text-xs text-destructive">
              {t('localAi.migration.failure')}
            </p>
          )}
          <p className="mt-3 mb-0 text-[11px] leading-4 text-muted-foreground">{t('localAi.migration.snapshotNote')}</p>
        </section>
      )}

      {wizardOpen && (
        <LocalAiWizard
          onCancel={() => setWizardOpen(false)}
          onSaved={async (_providerId, modelCount) => {
            setWizardOpen(false)
            setNotice(t('localAi.notice.saved', { count: modelCount }))
            await Promise.all([loadStatus(), Promise.resolve(refetch())])
          }}
        />
      )}

      <section aria-labelledby="local-ai-providers-title" className="mt-6">
        <div className="flex items-center gap-2">
          <Cpu aria-hidden="true" className="size-4 text-muted-foreground" />
          <h2 id="local-ai-providers-title" className="m-0 text-sm font-semibold">
            {t('localAi.providers.title')}
          </h2>
          <Badge variant="secondary">{localProviders.length}</Badge>
        </div>
        <SettingDivider />
        {localProviders.length === 0 ? (
          <div className="rounded-md border border-dashed border-border p-4 text-xs">
            <p className="m-0 font-medium">{t('localAi.providers.empty.title')}</p>
            <p className="mt-1 mb-0 leading-5 text-muted-foreground">{t('localAi.providers.empty.description')}</p>
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {localProviders.map((provider) => {
              const template = LOCAL_AI_TEMPLATES.find((entry) => entry.id === provider.settings.localAi?.engineHint)
              const endpointUrl = Object.values(provider.endpointConfigs ?? {})
                .map((config) => config?.baseUrl)
                .find(Boolean)
              const lastProbe = provider.settings.localAi?.lastProbe
              return (
                <li
                  key={provider.id}
                  data-testid={`local-ai-provider-${provider.id}`}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-border p-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium break-words">{provider.name}</span>
                      <Badge variant={provider.isEnabled ? 'secondary' : 'outline'}>
                        {provider.isEnabled ? t('localAi.providers.enabled') : t('localAi.providers.disabled')}
                      </Badge>
                      <Badge variant="outline">
                        {template ? t(template.nameKey) : t('localAi.templates.custom.name')}
                      </Badge>
                      {provider.settings.localAi?.migratedFrom === 'chatsy-home' && (
                        <Badge variant="outline">{t('localAi.providers.migrated')}</Badge>
                      )}
                    </div>
                    {endpointUrl && (
                      <div className="font-mono text-[11px] break-all text-muted-foreground">{endpointUrl}</div>
                    )}
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      {lastProbe && (
                        <span>
                          {t('localAi.providers.transport')}: {t(TRANSPORT_LABEL_KEYS[lastProbe.transportClass])}
                        </span>
                      )}
                      <span>{t('localAi.providers.localOnly')}</span>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <p className="mt-6 mb-0 text-[11px] leading-4 text-muted-foreground">{t('localAi.footerNote')}</p>
    </SettingsContentColumn>
  )
}
