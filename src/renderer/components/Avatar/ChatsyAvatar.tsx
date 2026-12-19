import { getChatsyAvatarSrc } from '@renderer/utils/chatsyAvatarAssets'
import { cn } from '@renderer/utils/style'
import type { ChatsyAvatarId } from '@shared/utils/chatsyAvatar'

export function ChatsyAvatar({
  id,
  size,
  className
}: {
  id: ChatsyAvatarId
  size?: number | string
  className?: string
}) {
  const dimension = typeof size === 'number' ? `${size}px` : size
  return (
    <img
      src={getChatsyAvatarSrc(id)}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn('shrink-0 select-none object-contain', className)}
      style={dimension ? { width: dimension, height: dimension } : undefined}
    />
  )
}
