import { describe, expect, it } from 'vitest'

import {
  channelDescriptorFileName,
  channelForVersion,
  compareReleaseVersions,
  evaluateUpgradeRules,
  isValidReleaseVersion,
  linuxPortableTarName,
  parseReleaseVersion,
  updateManifestFileName,
  versionMatchesChannel,
  windowsPortableZipName
} from '../versions'

describe('release versions and channels', () => {
  it('accepts stable and allowed prerelease versions without build metadata', () => {
    for (const version of ['0.2.4', '0.3.0-beta.1', '0.3.0-rc.12', '0.3.0-dev.4', '1.0.0']) {
      expect(isValidReleaseVersion(version), version).toBe(true)
      expect(parseReleaseVersion(version)?.raw).toBe(version)
    }
    for (const version of [
      '0.2',
      'v0.2.4',
      '0.3.0-alpha.1',
      '0.3.0-beta',
      '0.3.0-beta.01',
      '0.3.0-beta.0.1',
      '0.3.0+build.5',
      '00.2.4',
      '0.2.4-'
    ]) {
      expect(isValidReleaseVersion(version), version).toBe(false)
    }
  })

  it('maps versions to channels and names artifacts deterministically', () => {
    expect(channelForVersion('0.3.0')).toBe('stable')
    expect(channelForVersion('0.3.0-beta.1')).toBe('beta')
    expect(channelForVersion('0.3.0-rc.2')).toBe('beta')
    expect(channelForVersion('0.3.0-dev.7')).toBe('dev')
    expect(versionMatchesChannel('0.3.0-rc.2', 'beta')).toBe(true)
    expect(versionMatchesChannel('0.3.0-rc.2', 'stable')).toBe(false)
    expect(windowsPortableZipName('0.3.0-beta.2')).toBe('CHATSY-STUDIO-0.3.0-beta.2-win-x64-portable.zip')
    expect(linuxPortableTarName('0.3.0-dev.1')).toBe('CHATSY-STUDIO-0.3.0-dev.1-linux-x64.tar.gz')
    expect(updateManifestFileName('0.3.0')).toBe('chatsy-update-manifest-0.3.0.json')
    expect(channelDescriptorFileName('beta')).toBe('chatsy-channel-beta.json')
  })

  it('compares SemVer with prerelease ordering', () => {
    expect(compareReleaseVersions('0.3.0-beta.1', '0.3.0-beta.2')).toBeLessThan(0)
    expect(compareReleaseVersions('0.3.0-beta.2', '0.3.0-rc.1')).toBeLessThan(0)
    expect(compareReleaseVersions('0.3.0-dev.1', '0.3.0-beta.1')).toBeLessThan(0)
    expect(compareReleaseVersions('0.3.0-beta.1', '0.3.0-dev.9')).toBeGreaterThan(0)
    expect(compareReleaseVersions('0.3.0-rc.1', '0.3.0')).toBeLessThan(0)
    expect(compareReleaseVersions('0.3.0', '0.2.9')).toBeGreaterThan(0)
    expect(compareReleaseVersions('0.3.0-dev.1', '0.3.0-dev.2')).toBeLessThan(0)
    expect(compareReleaseVersions('0.3.0', '0.3.0')).toBe(0)
    expect(() => compareReleaseVersions('bad', '0.3.0')).toThrow()
  })

  it('enforces channel, upgrade, downgrade and minimum-version rules', () => {
    expect(evaluateUpgradeRules({ currentVersion: '0.2.4', candidateVersion: '0.3.0', channel: 'stable' })).toEqual({
      allowed: true
    })
    expect(
      evaluateUpgradeRules({ currentVersion: '0.2.4', candidateVersion: '0.3.0-beta.1', channel: 'stable' })
    ).toEqual({ allowed: false, reason: 'channel_mismatch' })
    expect(
      evaluateUpgradeRules({ currentVersion: '0.2.4', candidateVersion: '0.3.0-beta.1', channel: 'beta' })
    ).toEqual({ allowed: true })
    expect(
      evaluateUpgradeRules({ currentVersion: '0.3.0', candidateVersion: '0.3.0-beta.1', channel: 'beta' })
    ).toEqual({ allowed: false, reason: 'downgrade_forbidden' })
    expect(evaluateUpgradeRules({ currentVersion: '0.2.4', candidateVersion: '0.2.4', channel: 'stable' })).toEqual({
      allowed: false,
      reason: 'already_current'
    })
    expect(evaluateUpgradeRules({ currentVersion: '0.2.4', candidateVersion: '0.2.3', channel: 'stable' })).toEqual({
      allowed: false,
      reason: 'downgrade_forbidden'
    })
    expect(
      evaluateUpgradeRules({
        currentVersion: '0.2.4',
        candidateVersion: '0.3.0',
        channel: 'stable',
        minimumVersion: '0.3.0'
      })
    ).toEqual({ allowed: false, reason: 'minimum_version_unmet' })
    expect(evaluateUpgradeRules({ currentVersion: '0.2.4', candidateVersion: '0.3.0-dev.1', channel: 'dev' })).toEqual({
      allowed: true
    })
    expect(evaluateUpgradeRules({ currentVersion: 'invalid', candidateVersion: '0.3.0', channel: 'stable' })).toEqual({
      allowed: false,
      reason: 'invalid_version'
    })
    expect(
      evaluateUpgradeRules({
        currentVersion: '0.2.4',
        candidateVersion: '0.3.0',
        channel: 'stable',
        maxHealthyVersion: '0.3.0'
      })
    ).toEqual({ allowed: false, reason: 'replay_forbidden' })
    expect(
      evaluateUpgradeRules({
        currentVersion: '0.2.4',
        candidateVersion: '0.3.1',
        channel: 'stable',
        maxHealthyVersion: '0.3.0'
      })
    ).toEqual({ allowed: true })
    expect(
      evaluateUpgradeRules({
        currentVersion: '0.2.4',
        candidateVersion: '0.3.0',
        channel: 'stable',
        maxHealthyVersion: 'invalid'
      })
    ).toEqual({ allowed: false, reason: 'invalid_version' })
  })
})
