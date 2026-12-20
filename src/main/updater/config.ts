import type { UpdateChannel } from '@shared/updater/versions'

import { UpdaterError } from './errors'

export const UPDATER_REPOSITORY_URL = 'https://github.com/doc-haz/chatsy-studio'
export const DEFAULT_CHANNEL_BASE_URL = `${UPDATER_REPOSITORY_URL}/releases/latest/download`
export const UPDATER_TEST_KEY_ID = 'chatsy-dev-test'

/**
 * Production Ed25519 public keys are intentionally absent in this mission.
 * The owner must provision the real key (documented in NATIVE_UPDATER_IMPLEMENTATION.md)
 * before CHATSY_APP_UPDATES_ENABLED can ever be enabled. Tests use an ephemeral
 * key injected via CHATSY_UPDATER_DEV_TEST environment variables.
 */
export const PINNED_RELEASE_PUBLIC_KEYS: Readonly<Record<string, string>> = Object.freeze({})
export const REVOKED_RELEASE_KEY_IDS: ReadonlySet<string> = new Set<string>()

export interface UpdaterFeedConfig {
  readonly baseUrl: string
  readonly publicKeys: Readonly<Record<string, string>>
  readonly revokedKeyIds: ReadonlySet<string>
  readonly testMode: boolean
}

export function isUpdaterTestMode(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.CHATSY_UPDATER_DEV_TEST === '1'
}

/**
 * Distribution default is false (CHATSY_APP_UPDATES_ENABLED=false). Controlled
 * development/testing runs may opt in explicitly with CHATSY_UPDATER_DEV_TEST=1
 * and a local HTTPS test feed + ephemeral public key.
 */
export function isNativeUpdaterRuntimeEnabled(env: NodeJS.ProcessEnv = process.env, compiledFlag: boolean): boolean {
  return compiledFlag || isUpdaterTestMode(env)
}

export function resolveUpdaterFeedConfig(env: NodeJS.ProcessEnv = process.env): UpdaterFeedConfig {
  const testMode = isUpdaterTestMode(env)
  if (!testMode) {
    return {
      baseUrl: DEFAULT_CHANNEL_BASE_URL,
      publicKeys: PINNED_RELEASE_PUBLIC_KEYS,
      revokedKeyIds: REVOKED_RELEASE_KEY_IDS,
      testMode: false
    }
  }
  const testBase = env.CHATSY_UPDATER_TEST_FEED_BASE_URL?.trim().replace(/\/+$/, '')
  const publicKeyBase64 = env.CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64?.trim()
  if (!testBase || !publicKeyBase64) {
    throw new UpdaterError(
      'CONFIG_INVALID',
      'CHATSY_UPDATER_DEV_TEST requires CHATSY_UPDATER_TEST_FEED_BASE_URL and CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64'
    )
  }
  let publicKeyPem: string
  try {
    publicKeyPem = Buffer.from(publicKeyBase64, 'base64').toString('utf8')
  } catch (error) {
    throw new UpdaterError('CONFIG_INVALID', 'Invalid test public key encoding', { cause: error })
  }
  if (!publicKeyPem.includes('BEGIN PUBLIC KEY')) {
    throw new UpdaterError('CONFIG_INVALID', 'Test public key must be a PEM public key')
  }
  return {
    baseUrl: testBase,
    publicKeys: { [UPDATER_TEST_KEY_ID]: publicKeyPem },
    revokedKeyIds: new Set<string>(),
    testMode: true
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
