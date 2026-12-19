import { useModelSelectorData, type UseModelSelectorDataOptions } from '@renderer/components/ModelSelector'
import type { CherryCloudPlanModel } from '@shared/ipc/schemas/cherryCloud'

export type CherryCloudOfferFilter = (offer: CherryCloudPlanModel) => boolean

export function useCherryCloudModelSelectorData(options: UseModelSelectorDataOptions) {
  return {
    ...useModelSelectorData(options),
    cloudAvailabilityReady: true,
    cloudAvailabilityError: null
  }
}
