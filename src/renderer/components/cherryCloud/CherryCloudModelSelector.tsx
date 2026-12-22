import { ModelSelector, type ModelSelectorProps } from '@renderer/components/ModelSelector'

import type { CherryCloudOfferFilter } from './useCherryCloudModelSelectorData'

type WithoutComposition<T> = T extends unknown ? Omit<T, 'composition'> : never
export type CherryCloudModelSelectorProps = WithoutComposition<ModelSelectorProps> & {
  offerFilter?: CherryCloudOfferFilter
  showSubscriptionOffers?: boolean
  forUtilityTask?: boolean
}

/** Cherry Cloud offers are disabled in CHATSY STUDIO; keep the standard domain-blind selector. */
export function CherryCloudModelSelector(props: CherryCloudModelSelectorProps) {
  const { offerFilter, showSubscriptionOffers, forUtilityTask, ...selectorProps } = props
  void offerFilter
  void showSubscriptionOffers
  void forUtilityTask
  return <ModelSelector {...selectorProps} />
}
