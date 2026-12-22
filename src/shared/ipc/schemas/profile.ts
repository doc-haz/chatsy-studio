import * as z from 'zod'

import { CHATSY_AVATAR_IDS } from '@shared/utils/chatsyAvatar'

import { defineRoute } from '../define'
import { ImageBytesSchema } from './entityImage'

/** Max source bytes accepted for an avatar fetched from a URL or clipboard. */
export const MAX_AVATAR_SOURCE_BYTES = 10 * 1024 * 1024

const AvatarSourceBytesSchema = z
  .instanceof(Uint8Array)
  .refine(
    (bytes) => bytes.byteLength > 0 && bytes.byteLength <= MAX_AVATAR_SOURCE_BYTES,
    'avatar source bytes out of range'
  )

/**
 * Profile IPC schemas — the user-profile fields owned by the main process.
 *
 * `set_avatar` is the avatar owner. Like provider / mini-app logos, an uploaded
 * avatar is sent as **raw bytes**; the main process normalizes to a 128×128 WebP,
 * creates the `file_entry`, and stores a `file:<id>` ref in the
 * `app.user.avatar` preference (compensating on failure) — the preference is
 * the avatar's only persisted copy; there is no `file_ref` row for it. The
 * non-image cases are a typed union — no arbitrary `value: string`.
 *
 * - `{ kind: 'image', data }` — raw upload bytes; main creates + binds the file.
 * - `{ kind: 'emoji', emoji }` — an emoji glyph, stored verbatim; slot cleared.
 * - `{ kind: 'preset', preset }` — a bundled CHATSY official avatar token.
 * - `{ kind: 'default' }` — reset to the bundled default (`''`); slot cleared.
 */
export const profileRequestSchemas = {
  'profile.set_avatar': defineRoute({
    input: z.discriminatedUnion('kind', [
      z.strictObject({ kind: z.literal('image'), data: ImageBytesSchema }),
      z.strictObject({ kind: z.literal('emoji'), emoji: z.emoji().max(64) }),
      z.strictObject({ kind: z.literal('preset'), preset: z.enum(CHATSY_AVATAR_IDS) }),
      z.strictObject({ kind: z.literal('default') })
    ]),
    output: z.void()
  }),
  'profile.fetch_avatar_url': defineRoute({
    input: z.strictObject({ url: z.string().trim().min(1).max(2048) }),
    output: z.strictObject({
      data: AvatarSourceBytesSchema,
      mimeType: z.string().min(1).max(100)
    })
  }),
  'profile.get_clipboard_avatar': defineRoute({
    input: z.void(),
    output: z.union([
      z.strictObject({
        data: AvatarSourceBytesSchema,
        mimeType: z.string().min(1).max(100)
      }),
      z.null()
    ])
  })
}
