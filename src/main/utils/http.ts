import { normalizeHeaders } from '@ai-sdk/provider-utils'

import { CHATSY_REPOSITORY_URL } from '@shared/utils/chatsyLinks'
import { APP_NAME } from '@shared/utils/constants'

/**
 * App identity sent by default on canonical provider requests.
 *
 * - `HTTP-Referer` is the stable application URL used both as generic app
 *   attribution and as OpenRouter's primary app identifier. It must be the
 *   official CHATSY STUDIO project URL, never the inherited Cherry Studio site.
 * - `X-OpenRouter-Title` is OpenRouter's current display-name header;
 *   `X-Title` is kept as its documented backwards-compatible alias.
 */
export const defaultAppHeaders = () => {
  return {
    'HTTP-Referer': CHATSY_REPOSITORY_URL,
    'X-Title': APP_NAME
  }
}

/**
 * OpenRouter's app-attribution contract uses `X-OpenRouter-Title` as the
 * current display-name header (`X-Title` remains as a documented legacy alias).
 */
export const openRouterAppHeaders = () => {
  return {
    ...defaultAppHeaders(),
    'X-OpenRouter-Title': APP_NAME
  }
}

/**
 * Merge header records with case-insensitive last-writer-wins.
 *
 * A plain `{ ...defaults, ...extraHeaders }` keeps case variants of the same
 * name as separate keys — a default `User-Agent` plus a user-supplied
 * `user-agent` both reach the wire, and `new Headers(...).get()` comma-joins
 * them. Normalizing each part to lowercase first collapses them so the last
 * writer actually wins.
 *
 * @param parts - Header records in precedence order; later parts override earlier ones.
 * @returns A record with lowercase header names and no duplicates.
 */
export const mergeHeaders = (...parts: Array<Record<string, string | undefined> | undefined>): Record<string, string> =>
  Object.assign({}, ...parts.map(normalizeHeaders))
