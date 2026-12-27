import { ImagePlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { CustomTagProps } from '../CustomTag'
import CustomTag from '../CustomTag'

type Props = {
  size?: number
  showTooltip?: boolean
  showLabel?: boolean
} & Omit<CustomTagProps, 'size' | 'tooltip' | 'icon' | 'color' | 'children'>

export const ImageGenerationTag = ({ size = 12, showTooltip, showLabel, ...restProps }: Props) => {
  const { t } = useTranslation()

  return (
    <CustomTag
      size={size}
      color="#eb2f96"
      icon={<ImagePlus size={size} color="currentColor" className="text-current" />}
      tooltip={showTooltip ? t('models.type.image_generation') : undefined}
      {...restProps}>
      {showLabel ? t('models.type.image_generation') : ''}
    </CustomTag>
  )
}
