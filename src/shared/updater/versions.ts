export type UpdateChannel = 'stable' | 'beta' | 'dev'

export const UPDATE_CHANNELS: readonly UpdateChannel[] = ['stable', 'beta', 'dev']

export type PrereleaseKind = 'beta' | 'rc' | 'dev'

export interface ParsedReleaseVersion {
  readonly major: number
  readonly minor: number
  readonly patch: number
  readonly prerelease: { readonly kind: PrereleaseKind; readonly number: number } | null
  readonly raw: string
}

export const RELEASE_VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(beta|rc|dev)\.(0|[1-9]\d*))?$/

export function parseReleaseVersion(value: string): ParsedReleaseVersion | null {
  const match = RELEASE_VERSION_PATTERN.exec(value)
  if (!match) return null
  const major = Number(match[1])
  const minor = Number(match[2])
  const patch = Number(match[3])
  if (![major, minor, patch].every(Number.isSafeInteger)) return null
  const kind = match[4] as PrereleaseKind | undefined
  const prereleaseNumber = match[5] === undefined ? undefined : Number(match[5])
  if (kind && (prereleaseNumber === undefined || !Number.isSafeInteger(prereleaseNumber))) return null
  return {
    major,
    minor,
    patch,
    prerelease: kind && prereleaseNumber !== undefined ? { kind, number: prereleaseNumber } : null,
    raw: value
  }
}

export function isValidReleaseVersion(value: string): boolean {
  return parseReleaseVersion(value) !== null
}

export function channelForVersion(version: string): UpdateChannel | null {
  const parsed = parseReleaseVersion(version)
  if (!parsed) return null
  if (!parsed.prerelease) return 'stable'
  if (parsed.prerelease.kind === 'dev') return 'dev'
  return 'beta'
}

export function versionMatchesChannel(version: string, channel: UpdateChannel): boolean {
  return channelForVersion(version) === channel
}

function comparePrerelease(
  left: ParsedReleaseVersion['prerelease'],
  right: ParsedReleaseVersion['prerelease']
): number {
  if (!left && !right) return 0
  if (!left) return 1
  if (!right) return -1
  // Explicit channel ladder: dev < beta/rc < stable. beta/rc share the beta channel.
  const rank = (kind: 'beta' | 'rc' | 'dev'): number => (kind === 'dev' ? 0 : kind === 'beta' ? 1 : 2)
  const leftRank = rank(left.kind)
  const rightRank = rank(right.kind)
  if (leftRank !== rightRank) return leftRank < rightRank ? -1 : 1
  if (left.number === right.number) return 0
  return left.number < right.number ? -1 : 1
}

export function compareReleaseVersions(left: string, right: string): number {
  const a = parseReleaseVersion(left)
  const b = parseReleaseVersion(right)
  if (!a || !b) throw new Error(`Invalid release version comparison: "${left}" vs "${right}"`)
  if (a.major !== b.major) return a.major < b.major ? -1 : 1
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1
  return comparePrerelease(a.prerelease, b.prerelease)
}

export type UpgradeDecision =
  | { readonly allowed: true }
  | {
      readonly allowed: false
      readonly reason:
        | 'invalid_version'
        | 'channel_mismatch'
        | 'downgrade_forbidden'
        | 'replay_forbidden'
        | 'already_current'
        | 'minimum_version_unmet'
    }

export interface UpgradeRulesInput {
  readonly currentVersion: string
  readonly candidateVersion: string
  readonly channel: UpdateChannel
  readonly minimumVersion?: string
  /** Highest version already confirmed healthy by a completed health check. */
  readonly maxHealthyVersion?: string
}

export function evaluateUpgradeRules(input: UpgradeRulesInput): UpgradeDecision {
  const { currentVersion, candidateVersion, channel, minimumVersion, maxHealthyVersion } = input
  if (!parseReleaseVersion(currentVersion) || !parseReleaseVersion(candidateVersion)) {
    return { allowed: false, reason: 'invalid_version' }
  }
  if (!versionMatchesChannel(candidateVersion, channel)) {
    return { allowed: false, reason: 'channel_mismatch' }
  }
  const comparison = compareReleaseVersions(candidateVersion, currentVersion)
  if (comparison < 0) return { allowed: false, reason: 'downgrade_forbidden' }
  if (comparison === 0) return { allowed: false, reason: 'already_current' }
  if (maxHealthyVersion !== undefined) {
    if (!parseReleaseVersion(maxHealthyVersion)) return { allowed: false, reason: 'invalid_version' }
    // Reject replay of any release at or below the confirmed healthy watermark.
    if (compareReleaseVersions(candidateVersion, maxHealthyVersion) <= 0) {
      return { allowed: false, reason: 'replay_forbidden' }
    }
  }
  if (minimumVersion !== undefined) {
    if (!parseReleaseVersion(minimumVersion)) return { allowed: false, reason: 'invalid_version' }
    if (compareReleaseVersions(currentVersion, minimumVersion) < 0) {
      return { allowed: false, reason: 'minimum_version_unmet' }
    }
  }
  return { allowed: true }
}

export function releaseTag(version: string): string {
  return `v${version}`
}

export function windowsPortableZipName(version: string): string {
  return `CHATSY-STUDIO-${version}-win-x64-portable.zip`
}

export function linuxPortableTarName(version: string): string {
  return `CHATSY-STUDIO-${version}-linux-x64.tar.gz`
}

export function updateManifestFileName(version: string): string {
  return `chatsy-update-manifest-${version}.json`
}

export function channelDescriptorFileName(channel: UpdateChannel): string {
  return `chatsy-channel-${channel}.json`
}
