import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  DEFAULT_CHANNEL_BASE_URL,
  PINNED_RELEASE_PUBLIC_KEYS,
  REVOKED_RELEASE_KEY_IDS,
  isNativeUpdaterRuntimeEnabled,
  resolveUpdaterFeedConfig
} from '../config'
import { renderHelperScript, writeHelperBundle } from '../helper'
import { createTestKeys } from './fixtures'

const originalEnv = { ...process.env }
const tempDirs: string[] = []

afterEach(() => {
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key]
  }
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value !== undefined) process.env[key] = value
  }
  for (const directory of tempDirs.splice(0)) fs.rmSync(directory, { recursive: true, force: true })
})

describe('POS-015-02 production trust boundary', () => {
  it('ignores malicious updater environment variables in production configuration', () => {
    process.env.CHATSY_UPDATER_DEV_TEST = '1'
    process.env.CHATSY_UPDATER_TEST_FEED_BASE_URL = 'https://attacker.invalid/feed'
    process.env.CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64 = Buffer.from(
      '-----BEGIN PUBLIC KEY-----\nATTACKER\n-----END PUBLIC KEY-----'
    ).toString('base64')
    expect(isNativeUpdaterRuntimeEnabled(false)).toBe(false)
    expect(isNativeUpdaterRuntimeEnabled(true)).toBe(true)
    const config = resolveUpdaterFeedConfig()
    expect(config).toEqual({
      baseUrl: DEFAULT_CHANNEL_BASE_URL,
      rootPolicyUrl: 'https://doc-haz.github.io/chatsy-studio/channels/root-policy.json',
      channelUrls: {
        stable: 'https://doc-haz.github.io/chatsy-studio/channels/stable/chatsy-channel-stable.json',
        beta: 'https://doc-haz.github.io/chatsy-studio/channels/beta/chatsy-channel-beta.json',
        dev: 'https://doc-haz.github.io/chatsy-studio/channels/dev/chatsy-channel-dev.json'
      },
      allowedHosts: [
        'doc-haz.github.io',
        'github.com',
        'objects.githubusercontent.com',
        'release-assets.githubusercontent.com'
      ],
      publicKeys: PINNED_RELEASE_PUBLIC_KEYS,
      keyRoles: {},
      rootKeys: {},
      rootThreshold: 2,
      revokedKeyIds: REVOKED_RELEASE_KEY_IDS,
      channelPolicies: {
        stable: 'require-valid-authenticode',
        beta: 'require-valid-authenticode',
        dev: 'require-valid-authenticode'
      }
    })
    expect(Object.keys(PINNED_RELEASE_PUBLIC_KEYS)).toEqual([])
    expect(config.baseUrl).not.toContain('attacker.invalid')
    expect(Object.keys(config.publicKeys)).toEqual([])
  })

  it('contains no environment-selected authority in production source modules', () => {
    const sources = [
      fs.readFileSync('src/main/updater/config.ts', 'utf8'),
      fs.readFileSync('src/main/services/PortableUpdateService.ts', 'utf8'),
      fs.readFileSync('src/main/updater/engine.ts', 'utf8')
    ].join('\n')
    for (const marker of [
      'CHATSY_UPDATER_DEV_TEST',
      'CHATSY_UPDATER_TEST_FEED_BASE_URL',
      'CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64',
      'chatsy-dev-test',
      'isUpdaterTestMode'
    ]) {
      expect(sources).not.toContain(marker)
    }
    expect(sources).not.toMatch(/resolveUpdaterFeedConfig\s*\(\s*process\.env/)
  })

  it('fails closed with empty production helper authority and injects test keys only explicitly', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-helper-authority-'))
    tempDirs.push(root)
    // ZCU-03 / E24-02: writeHelperBundle MUST fail closed without a signed
    // installed-release anchor and 2-of-3 root policy (no bypass path exists).
    expect(() => writeHelperBundle(root)).toThrow(/root-policy\.json|installed-release/i)

    const script = renderHelperScript()
    expect(script).not.toContain('chatsy-dev-test')
    const authorityLine = /const HELPER_AUTHORITY_JSON = (".*")\r?\n/.exec(script)
    expect(authorityLine).toBeTruthy()
    const embeddedAuthority = JSON.parse(JSON.parse(authorityLine![1]) as string) as Record<string, unknown>
    expect(embeddedAuthority).toEqual({
      publicKeys: {},
      revokedKeyIds: [],
      keyRoles: {},
      rootKeys: {},
      rootThreshold: 2,
      channelPolicies: {
        stable: 'require-valid-authenticode',
        beta: 'require-valid-authenticode',
        dev: 'require-valid-authenticode'
      }
    })
    expect(script).not.toContain('CHATSY_UPDATER_DEV_TEST')
    expect(script).not.toContain('CHATSY_UPDATER_TEST_FEED_BASE_URL')

    const keys = createTestKeys()
    const testRendered = renderHelperScript({
      publicKeys: { 'ephemeral-test-key': keys.publicKeyPem },
      rootKeys: {},
      rootThreshold: 2,
      revokedKeyIds: []
    })
    expect(testRendered).toContain('ephemeral-test-key')
    expect(testRendered).not.toContain('__CHATSY_HELPER_AUTHORITY_JSON__')
  })
})
