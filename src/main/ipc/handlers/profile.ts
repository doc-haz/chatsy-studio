import { clipboard } from 'electron'

import { profileService } from '@main/services/ProfileService'
import { MAX_AVATAR_SOURCE_BYTES } from '@shared/ipc/schemas/profile'
import type { profileRequestSchemas } from '@shared/ipc/schemas/profile'
import type { IpcHandlersFor } from '@shared/ipc/types'

function parseAvatarUrl(raw: string): URL {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('Invalid avatar URL')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Avatar URL must use http or https')
  }
  if (url.username || url.password) {
    throw new Error('Avatar URL must not include credentials')
  }
  return url
}

async function fetchAvatarFromUrl(rawUrl: string): Promise<{ data: Uint8Array<ArrayBuffer>; mimeType: string }> {
  const url = parseAvatarUrl(rawUrl)
  const response = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(15_000)
  })
  if (!response.ok) {
    throw new Error(`Avatar URL request failed (${response.status})`)
  }

  const mimeType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? ''
  if (!mimeType.startsWith('image/')) {
    throw new Error('Avatar URL did not return an image')
  }
  const declaredSize = Number(response.headers.get('content-length') ?? '0')
  if (Number.isFinite(declaredSize) && declaredSize > MAX_AVATAR_SOURCE_BYTES) {
    throw new Error('Avatar image is too large')
  }

  const data = new Uint8Array(await response.arrayBuffer())
  if (data.byteLength === 0 || data.byteLength > MAX_AVATAR_SOURCE_BYTES) {
    throw new Error('Avatar image is too large')
  }
  return { data, mimeType }
}

export const profileHandlers: IpcHandlersFor<typeof profileRequestSchemas> = {
  'profile.set_avatar': (input) => profileService.setAvatar(input),
  'profile.fetch_avatar_url': ({ url }) => fetchAvatarFromUrl(url),
  'profile.get_clipboard_avatar': async () => {
    const items = await clipboard.read()
    for (const item of items) {
      const imageType = item.types.find((type) => type.startsWith('image/'))
      if (!imageType) continue
      const blob = await item.getType(imageType)
      if (!(blob instanceof Blob)) continue
      if (blob.size === 0 || blob.size > MAX_AVATAR_SOURCE_BYTES) {
        throw new Error('Clipboard image is too large')
      }
      const data = new Uint8Array(await blob.arrayBuffer())
      return { data, mimeType: imageType }
    }
    return null
  }
}
