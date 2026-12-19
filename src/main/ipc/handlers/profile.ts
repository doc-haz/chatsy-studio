import { clipboard } from 'electron'
import { fileTypeFromBuffer } from 'file-type'

import { profileService } from '@main/services/ProfileService'
import { fetchRemoteBytes } from '@main/utils/remoteFetch'
import { sanitizeRemoteUrl } from '@main/utils/remoteUrlSafety'
import { MAX_AVATAR_SOURCE_BYTES } from '@shared/ipc/schemas/profile'
import type { profileRequestSchemas } from '@shared/ipc/schemas/profile'
import type { IpcHandlersFor } from '@shared/ipc/types'

const AVATAR_FETCH_TIMEOUT_MS = 15_000
const AVATAR_FETCH_MAX_REDIRECTS = 3
const AVATAR_MAX_INPUT_PIXELS = 40_000_000
const AVATAR_ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

const AVATAR_ERRORS = {
  invalidUrl: 'Invalid avatar URL',
  protocol: 'Avatar URL must use http or https',
  credentials: 'Avatar URL must not include credentials',
  destination: 'Avatar URL destination is not allowed',
  requestFailed: 'Avatar URL request failed',
  tooLarge: 'Avatar image is too large',
  unsupportedImage: 'Avatar URL did not return a supported image',
  unsupportedEncoding: 'Avatar URL returned an unsupported content encoding'
} as const

function avatarError(message: (typeof AVATAR_ERRORS)[keyof typeof AVATAR_ERRORS]): Error {
  return new Error(message)
}

function parseAvatarUrl(raw: string): string {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw avatarError(AVATAR_ERRORS.invalidUrl)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw avatarError(AVATAR_ERRORS.protocol)
  }
  if (url.username || url.password) {
    throw avatarError(AVATAR_ERRORS.credentials)
  }
  try {
    return sanitizeRemoteUrl(url.toString())
  } catch {
    throw avatarError(AVATAR_ERRORS.destination)
  }
}

function toSafeFetchError(error: unknown): Error {
  const message = error instanceof Error ? error.message : ''
  if (/too large|exceed/i.test(message)) return avatarError(AVATAR_ERRORS.tooLarge)
  if (/unsafe remote url|local or private|credentials|invalid remote url|invalid redirect/i.test(message)) {
    return avatarError(AVATAR_ERRORS.destination)
  }
  return avatarError(AVATAR_ERRORS.requestFailed)
}

function getHeaderValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase() ?? ''
}

async function validateAvatarImage(body: Buffer): Promise<string> {
  if (body.byteLength === 0) throw avatarError(AVATAR_ERRORS.unsupportedImage)
  if (body.byteLength > MAX_AVATAR_SOURCE_BYTES) throw avatarError(AVATAR_ERRORS.tooLarge)

  const detected = await fileTypeFromBuffer(body)
  if (!detected || !AVATAR_ALLOWED_MIME_TYPES.has(detected.mime)) {
    throw avatarError(AVATAR_ERRORS.unsupportedImage)
  }

  try {
    const sharp = (await import('sharp')).default
    const options = { limitInputPixels: AVATAR_MAX_INPUT_PIXELS, failOn: 'error' as const }
    const metadata = await sharp(body, options).metadata()
    if (!metadata.width || !metadata.height || metadata.width * metadata.height > AVATAR_MAX_INPUT_PIXELS) {
      throw new Error('invalid dimensions')
    }
    await sharp(body, options).rotate().resize(1, 1, { fit: 'inside' }).png().toBuffer()
  } catch {
    throw avatarError(AVATAR_ERRORS.unsupportedImage)
  }

  return detected.mime
}

async function fetchAvatarFromUrl(rawUrl: string): Promise<{ data: Uint8Array<ArrayBuffer>; mimeType: string }> {
  const safeUrl = parseAvatarUrl(rawUrl)
  let response: Awaited<ReturnType<typeof fetchRemoteBytes>>
  try {
    response = await fetchRemoteBytes(safeUrl, {
      allowPrivateNetwork: false,
      maxBytes: MAX_AVATAR_SOURCE_BYTES,
      maxRedirects: AVATAR_FETCH_MAX_REDIRECTS,
      timeoutMs: AVATAR_FETCH_TIMEOUT_MS
    })
  } catch (error) {
    throw toSafeFetchError(error)
  }

  const contentEncoding = getHeaderValue(response.headers['content-encoding'])
  if (contentEncoding && contentEncoding !== 'identity') {
    throw avatarError(AVATAR_ERRORS.unsupportedEncoding)
  }

  const mimeType = await validateAvatarImage(response.body)
  return { data: new Uint8Array(response.body), mimeType }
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
