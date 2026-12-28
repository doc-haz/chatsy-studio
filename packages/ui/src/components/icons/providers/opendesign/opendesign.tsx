import type { CompoundIcon, CompoundIconProps } from '../../types'
import { OpendesignAvatar } from './avatar'
import { OpendesignLight } from './light'

const Opendesign = ({ variant, className, ...props }: CompoundIconProps) => {
  if (variant === 'light') return <OpendesignLight {...props} className={className} />
  return <OpendesignLight {...props} className={className} />
}

export const OpendesignIcon: CompoundIcon = /*#__PURE__*/ Object.assign(Opendesign, {
  Avatar: OpendesignAvatar,
  colorPrimary: '#202020'
})

export default OpendesignIcon
