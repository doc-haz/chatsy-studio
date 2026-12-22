import type { UpdateChannel } from '@shared/updater/versions'

import { UpdaterError } from './errors'

export const UPDATER_REPOSITORY_URL = 'https://github.com/doc-haz/chatsy-studio'
export const DEFAULT_CHANNEL_BASE_URL = `${UPDATER_REPOSITORY_URL}/releases/latest/download`

/**
 * Production Ed25519 public keys are intentionally absent in this mission.
 * The owner must provision real release keys (documented in
 * NATIVE_UPDATER_IMPLEMENTATION.md) before CHATSY_APP_UPDATES_ENABLED can ever
 * be enabled. Tests and isolated dynamic harnesses inject their ephemeral
 * authority explicitly at construction time; the distributable runtime never
 * reads keys, feeds or enablement from environment variables.
 */
export const PINNED_RELEASE_PUBLIC_KEYS: Readonly<Record<string, string>> = Object.freeze({})
export const REVOKED_RELEASE_KEY_IDS: ReadonlySet<string> = new Set<string>()

export interface UpdaterFeedConfig {
  readonly baseUrl: string
  readonly publicKeys: Readonly<Record<string, string>>
  readonly revokedKeyIds: ReadonlySet<string>
}

/**
 * Distribution default is false (CHATSY_APP_UPDATES_ENABLED=false). Only the
 * compiled flag can enable the updater; no environment variable overrides it.
 */
export function isNativeUpdaterRuntimeEnabled(compiledFlag: boolean): boolean {
  return compiledFlag === true
}

/** Trust authority is compiled/constructed in code, never selected by env. */
export function resolveUpdaterFeedConfig(): UpdaterFeedConfig {
  return {
    baseUrl: DEFAULT_CHANNEL_BASE_URL,
    publicKeys: PINNED_RELEASE_PUBLIC_KEYS,
    revokedKeyIds: REVOKED_RELEASE_KEY_IDS
  }
}

export function descriptorUrlForChannel(channel: UpdateChannel, config: UpdaterFeedConfig): string {
  return `${config.baseUrl}/chatsy-channel-${channel}.json`
}

export type UpdaterPlatformTarget =
  | { readonly platform: 'windows'; readonly arch: 'x64'; readonly kind: 'portable-zip' }
  | { readonly platform: 'linux'; readonly arch: 'x64'; readonly kind: 'tar.gz' }

export function resolvePlatformTarget(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch
): UpdaterPlatformTarget {
  if (arch !== 'x64') {
    throw new UpdaterError('CONFIG_INVALID', `Native Updater only supports x64 (received ${arch})`)
  }
  if (platform === 'win32') return { platform: 'windows', arch: 'x64', kind: 'portable-zip' }
  if (platform === 'linux') return { platform: 'linux', arch: 'x64', kind: 'tar.gz' }
  throw new UpdaterError('CONFIG_INVALID', `Native Updater is not supported on ${platform}`)
}
