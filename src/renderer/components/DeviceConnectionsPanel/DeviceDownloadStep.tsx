import { ArrowRight, Smartphone } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@cherrystudio/ui'

interface DeviceDownloadStepProps {
  onContinue: () => void
}

/**
 * CHATSY MOBILE is not yet published. Keep this step honest without linking to
 * third-party Cherry mobile store listings, while preserving LAN/VPN pairing.
 */
export function DeviceDownloadStep({ onContinue }: DeviceDownloadStepProps) {
  const { t } = useTranslation()

  return (
    <div className="min-w-0 px-4">
      <div className="flex flex-col gap-6 @md:flex-row @md:items-start @md:justify-between">
        <div className="flex min-w-0 flex-1 flex-col items-start">
          <h2 className="m-0 text-[28px] leading-[1.25] font-bold tracking-tight text-foreground">
            {t('deviceConnections.download.heading')}
          </h2>
          <p className="mt-3 max-w-[420px] text-[13.5px] leading-[1.65] text-muted-foreground">
            CHATSY MOBILE aún no está disponible. No se enlaza ni descarga ninguna aplicación móvil de terceros.
            Puedes continuar para revisar las opciones de conexión local (LAN / VPN).
          </p>
        </div>

        <div className="flex size-[160px] shrink-0 items-center justify-center rounded-[20px] bg-muted p-4 text-muted-foreground">
          <Smartphone className="size-12" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-9 flex justify-end">
        <Button type="button" size="lg" onClick={onContinue}>
          <span>{t('deviceConnections.guide.continue')}</span>
          <ArrowRight className="size-4 rtl:rotate-180" />
        </Button>
      </div>
    </div>
  )
}
