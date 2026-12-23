import { Lock, ShieldCheck, Smartphone, Wifi } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { cn } from '@renderer/utils/style'

export function MobileAppShowcase({ isScanning, className }: { isScanning: boolean; className?: string }) {
  const { t } = useTranslation()

  return (
    <section
      aria-label={t('deviceConnections.showcase.title')}
      data-testid="device-connections-neutral-preview"
      className={cn(
        'mx-auto flex w-full max-w-72 flex-col items-center justify-center gap-4 rounded-3xl border border-border bg-muted/25 p-6 text-center',
        className
      )}>
      <div className="flex size-16 items-center justify-center rounded-2xl border border-border bg-background text-primary shadow-xs">
        <Smartphone className="size-8" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-foreground">CHATSY STUDIO</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {isScanning ? t('deviceConnections.setup.scan') : t('deviceConnections.mobile_preview.description')}
        </p>
      </div>
      <div className="grid w-full grid-cols-1 gap-2 pt-1 text-left text-xs text-muted-foreground">
        <div className="flex items-center gap-2 rounded-lg border border-border-subtle bg-background/70 px-3 py-2">
          <Wifi className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>{t('deviceConnections.mobile_preview.lan')}</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-border-subtle bg-background/70 px-3 py-2">
          <Lock className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>{t('deviceConnections.mobile_preview.encrypted')}</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-border-subtle bg-background/70 px-3 py-2">
          <ShieldCheck className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>{t('deviceConnections.mobile_preview.local_only')}</span>
        </div>
      </div>
    </section>
  )
}
