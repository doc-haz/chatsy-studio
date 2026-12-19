export const CHATSY_AVATAR_PREFIX = 'chatsy:' as const

export const CHATSY_AVATAR_IDS = ['studio', 'assistant', 'support', 'doctor'] as const

export type ChatsyAvatarId = (typeof CHATSY_AVATAR_IDS)[number]

export function tagChatsyAvatar(id: ChatsyAvatarId): string {
  return `${CHATSY_AVATAR_PREFIX}${id}`
}

export function parseChatsyAvatarToken(value: string | undefined | null): ChatsyAvatarId | undefined {
  if (!value || !value.startsWith(CHATSY_AVATAR_PREFIX)) return undefined
  const id = value.slice(CHATSY_AVATAR_PREFIX.length)
  return (CHATSY_AVATAR_IDS as readonly string[]).includes(id) ? (id as ChatsyAvatarId) : undefined
}

export function isChatsyAvatar(value: string | undefined | null): boolean {
  return parseChatsyAvatarToken(value) !== undefined
}
