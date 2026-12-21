import type { AuthenticodePolicy } from '@shared/updater/types'
import type { UpdateChannel } from '@shared/updater/versions'

import { UpdaterError } from './errors'
import type { KeyRoleMap } from './trustPolicy'

export const UPDATER_REPOSITORY_URL = 'https://github.com/doc-haz/chatsy-studio'
export const DEFAULT_CHANNEL_BASE_URL = `${UPDATER_REPOSITORY_URL}/releases/latest/download`
export const DEFAULT_PAGES_CHANNEL_BASE_URL = 'https://doc-haz.github.io/chatsy-studio/channels'
export const DEFAULT_ROOT_POLICY_URL = `${DEFAULT_PAGES_CHANNEL_BASE_URL}/root-policy.json`

/**
 * Per-channel descriptor URLs (MAGNA-02). GitHub `/releases/latest/download`
 * only resolves non-prerelease (`stable`) releases; hosting signed descriptors
 * on GitHub Pages keeps `v*` tags immutable and separates `stable`/`beta`/`dev`.
 */
export const DEFAULT_CHANNEL_DESCRIPTOR_URLS: Readonly<Record<UpdateChannel, string>> = Object.freeze({
  stable: `${DEFAULT_PAGES_CHANNEL_BASE_URL}/stable/chatsy-channel-stable.json`,
  beta: `${DEFAULT_PAGES_CHANNEL_BASE_URL}/beta/chatsy-channel-beta.json`,
  dev: `${DEFAULT_PAGES_CHANNEL_BASE_URL}/dev/chatsy-channel-dev.json`
})

/**
 * Strict HTTPS hostname allowlist for descriptor, manifest, signatures, and
 * artifacts, checked on the initial URL and on every redirect hop (CC-06).
 */
export const ALLOWED_DOWNLOAD_HOSTS: readonly string[] = Object.freeze([
  'doc-haz.github.io',
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com'
])

/**
 * Compiled per-channel Authenticode policy (ZCU-01).
 *
 * Production default is `require-valid-authenticode`. Switching Stable to the
 * owner-approved zero-cost policy `ed25519-only-stable-v1` requires a reviewed
 * build change — NEVER a manifest, descriptor, asset, URL, or env variable.
 */
export const WINDOWS_STABLE_AUTHENTICODE_POLICY: AuthenticodePolicy = 'require-valid-authenticode'

export const CHANNEL_AUTHENTICODE_POLICIES: Readonly<Record<UpdateChannel, AuthenticodePolicy>> = Object.freeze({
  stable: WINDOWS_STABLE_AUTHENTICODE_POLICY,
  beta: 'require-valid-authenticode',
  dev: 'require-valid-authenticode'
})

/**
 * Offline 2-of-3 root/recovery threshold authority (ZCU-02). Intentionally
 * empty until the owner executes the authorized offline key ceremony.
 */
export const ROOT_SIGNATURE_THRESHOLD = 2
export const PINNED_ROOT_KEYS: Readonly<Record<string, string>> = Object.freeze({})

/**
 * Production Ed25519 release public keys (delegated by root) are intentionally
 * empty until owner provisioning. Dev/test keys are NEVER trusted by Stable.
 */
export const PINNED_RELEASE_PUBLIC_KEYS: Readonly<Record<string, string>> = Object.freeze({})
export const PINNED_RELEASE_KEY_ROLES: KeyRoleMap = Object.freeze({})
export const PINNED_DEV_PUBLIC_KEYS: Readonly<Record<string, string>> = Object.freeze({})
export const REVOKED_RELEASE_KEY_IDS: ReadonlySet<string> = new Set<string>()

export interface UpdaterFeedConfig {
  readonly baseUrl: string
  readonly rootPolicyUrl?: string
  readonly channelUrls?: Readonly<Partial<Record<UpdateChannel, string>>>
  readonly allowedHosts?: readonly string[]
  readonly publicKeys: Readonly<Record<string, string>>
  readonly keyRoles?: KeyRoleMap
  readonly rootKeys?: Readonly<Record<string, string>>
  readonly rootThreshold?: number
  readonly revokedKeyIds: ReadonlySet<string>
  readonly channelPolicies?: Readonly<Partial<Record<UpdateChannel, AuthenticodePolicy>>>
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
    rootPolicyUrl: DEFAULT_ROOT_POLICY_URL,
    channelUrls: DEFAULT_CHANNEL_DESCRIPTOR_URLS,
    allowedHosts: ALLOWED_DOWNLOAD_HOSTS,
    publicKeys: PINNED_RELEASE_PUBLIC_KEYS,
    keyRoles: PINNED_RELEASE_KEY_ROLES,
    rootKeys: PINNED_ROOT_KEYS,
    rootThreshold: ROOT_SIGNATURE_THRESHOLD,
    revokedKeyIds: REVOKED_RELEASE_KEY_IDS,
    channelPolicies: CHANNEL_AUTHENTICODE_POLICIES
  }
}

export function resolveChannelAuthenticodePolicy(
  channel: UpdateChannel,
  config?: Pick<UpdaterFeedConfig, 'channelPolicies'>
): AuthenticodePolicy {
  return config?.channelPolicies?.[channel] ?? CHANNEL_AUTHENTICODE_POLICIES[channel]
}

export function descriptorUrlForChannel(channel: UpdateChannel, config: UpdaterFeedConfig): string {
  const override = config.channelUrls?.[channel]
  if (override) return override
  return `${config.baseUrl}/chatsy-channel-${channel}.json`
}

export function rootPolicyUrlForConfig(config: UpdaterFeedConfig): string {
  if (config.rootPolicyUrl) return config.rootPolicyUrl
  return `${config.baseUrl}/root-policy.json`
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
