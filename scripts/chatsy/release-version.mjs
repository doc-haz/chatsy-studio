export const RELEASE_VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(beta|rc|dev)\.(0|[1-9]\d*))?$/

export function isValidReleaseVersion(version) {
  return typeof version === 'string' && RELEASE_VERSION_PATTERN.test(version)
}

export function assertValidReleaseVersion(version, label = 'version') {
  if (!isValidReleaseVersion(version)) {
    throw new Error(
      `${label} must be SemVer without build metadata: X.Y.Z or X.Y.Z-(beta|rc|dev).N with no leading zeros (received: ${String(version)})`
    )
  }
  return version
}

export function channelForReleaseVersion(version) {
  assertValidReleaseVersion(version)
  const match = RELEASE_VERSION_PATTERN.exec(version)
  if (!match) throw new Error(`Invalid release version: ${version}`)
  if (!match[4]) return 'stable'
  return match[4] === 'dev' ? 'dev' : 'beta'
}

export function expectedWindowsPortableZipName(version) {
  assertValidReleaseVersion(version)
  return `CHATSY-STUDIO-${version}-win-x64-portable.zip`
}
