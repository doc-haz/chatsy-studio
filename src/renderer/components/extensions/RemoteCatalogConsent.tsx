import { Globe, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@cherrystudio/ui'
import { usePreference } from '@data/hooks/usePreference'

/** Destinations contacted only after explicit consent in the UI. */
export const REMOTE_CATALOG_DESTINATIONS = [
  'skills.sh',
  'api.claude-plugins.dev',
  'clawhub.ai',
  'github.com',
  'raw.githubusercontent.com',
  'avatars.githubusercontent.com',
  'www.modelscope.cn',
  'dashscope.aliyuncs.com'
] as const

export function RemoteCatalogConsentGate({
  onAllowed,
  compact = false
}: {
  onAllowed?: () => void
  compact?: boolean
}) {
  const { t } = useTranslation()
  const [, setRemoteCatalogsEnabled] = usePreference('app.privacy.remote_catalogs.enabled')
  const [busy, setBusy] = useState(false)

  const allow = async () => {
    if (busy) return
    setBusy(true)
    try {
      await setRemoteCatalogsEnabled(true)
      onAllowed?.()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className={`mx-auto flex w-full max-w-2xl flex-col gap-3 rounded-xl border border-border bg-background-subtle p-4 text-sm ${compact ? 'my-2' : 'my-6'}`}
      data-testid="remote-catalog-consent-gate">
      <div className="flex items-center gap-2 font-medium">
        <ShieldAlert className="size-4 text-warning" aria-hidden="true" />
        {t('extensions.remote_catalog.title')}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{t('extensions.remote_catalog.description')}</p>
      <p className="text-xs leading-relaxed text-muted-foreground">{t('extensions.remote_catalog.local_note')}</p>
      <div className="rounded-lg border border-border-subtle bg-background p-2 text-xs">
        <div className="mb-1 flex items-center gap-1.5 font-medium">
          <Globe className="size-3.5" aria-hidden="true" />
          {t('extensions.remote_catalog.destinations_label')}
        </div>
        <ul className="grid gap-0.5 font-mono text-[11px] text-muted-foreground sm:grid-cols-2">
          {REMOTE_CATALOG_DESTINATIONS.map((host) => (
            <li key={host}>{host}</li>
          ))}
          <li className="font-sans">{t('extensions.remote_catalog.custom_subscription_urls')}</li>
        </ul>
      </div>
      <div>
        <Button type="button" size="sm" className="h-8" loading={busy} disabled={busy} onClick={() => void allow()}>
          {t('extensions.remote_catalog.allow')}
        </Button>
      </div>
    </div>
  )
}

export function RemoteCatalogLoadNotice({ onLoad, onDisable }: { onLoad: () => void; onDisable?: () => void }) {
  const { t } = useTranslation()
  return (
    <div
      className="mx-auto my-3 flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background-subtle px-3 py-2 text-xs"
      data-testid="remote-catalog-load-notice">
      <span className="text-muted-foreground">{t('extensions.remote_catalog.load_notice')}</span>
      <span className="flex flex-wrap gap-2">
        <Button type="button" size="sm" className="h-7 text-xs" onClick={onLoad}>
          {t('extensions.remote_catalog.load_now')}
        </Button>
        {onDisable ? (
          <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={onDisable}>
            {t('extensions.remote_catalog.disable')}
          </Button>
        ) : null}
      </span>
    </div>
  )
}
