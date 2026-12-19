import ChatsyMark from '@renderer/assets/images/chatsy-mark.png'
import AppLogo from '@renderer/assets/images/logo.png'
import type { ChatsyAvatarId } from '@shared/utils/chatsyAvatar'

const CHATSY_AVATAR_SRC: Record<ChatsyAvatarId, string> = {
  studio: AppLogo,
  assistant: ChatsyMark,
  support: ChatsyMark,
  doctor: ChatsyMark
}

export function getChatsyAvatarSrc(id: ChatsyAvatarId): string {
  return CHATSY_AVATAR_SRC[id]
}
