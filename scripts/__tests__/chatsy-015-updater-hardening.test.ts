import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { checkVersionConsistency } from '../chatsy/check-version-consistency.mjs'
import {
  assertValidReleaseVersion,
  channelForReleaseVersion,
  isValidReleaseVersion,
  expectedWindowsPortableZipName
} from '../chatsy/release-version.mjs'

const require = createRequire(import.meta.url)
const winSign = require('../packaging/win-sign.js') as {
  __test: {
    readSigningConfig(): Record<string, unknown> | null
  }
}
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

describe('v0.3.0 release version and artifact naming', () => {
  it('accepts stable and beta/rc/dev pre-releases without build metadata and names ZIPs', () => {
    for (const version of ['0.3.0', '0.3.0-beta.1', '0.3.0-rc.12', '0.3.0-dev.4']) {
      expect(isValidReleaseVersion(version)).toBe(true)
      expect(assertValidReleaseVersion(version)).toBe(version)
    }
    expect(channelForReleaseVersion('0.3.0')).toBe('stable')
    expect(channelForReleaseVersion('0.3.0-beta.1')).toBe('beta')
    expect(channelForReleaseVersion('0.3.0-rc.1')).toBe('beta')
    expect(channelForReleaseVersion('0.3.0-dev.2')).toBe('dev')
    expect(expectedWindowsPortableZipName('0.3.0-beta.1')).toBe('CHATSY-STUDIO-0.3.0-beta.1-win-x64-portable.zip')
    for (const invalid of ['0.3.0-alpha.1', '0.3.0-beta.01', 'v0.3.0', '0.3.0+build', '0.3', '00.3.0', '']) {
      expect(isValidReleaseVersion(invalid)).toBe(false)
      expect(() => assertValidReleaseVersion(invalid)).toThrow()
    }
  })

  it('checks version consistency across package, constants, manifest, history, builder and identity', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-version-check-'))
    tempDirs.push(root)
    const version = '0.3.0-beta.2'
    fs.mkdirSync(path.join(root, 'src/shared/utils'), { recursive: true })
    fs.mkdirSync(path.join(root, 'resources/builtin-agents/cherry-assistant'), { recursive: true })
    fs.mkdirSync(path.join(root, 'resources/cherry-studio'), { recursive: true })
    fs.mkdirSync(path.join(root, 'docs/chatsy'), { recursive: true })
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ version }))
    fs.writeFileSync(path.join(root, 'src/shared/utils/constants.ts'), `export const CHATSY_VERSION = '${version}'\n`)
    fs.writeFileSync(
      path.join(root, 'resources/builtin-agents/cherry-assistant/product-manifest.json'),
      JSON.stringify({ package: { version } })
    )
    fs.writeFileSync(
      path.join(root, 'resources/cherry-studio/release-history.json'),
      JSON.stringify([{ version, releaseNotes: `CHATSY STUDIO ${version} - notas` }])
    )
    fs.writeFileSync(
      path.join(root, 'electron-builder.yml'),
      `artifactName: \${productName}-\${version}-\${arch}-portable.\${ext}\nreleaseNotes: |\n  CHATSY STUDIO ${version} - notas\n`
    )
    fs.writeFileSync(path.join(root, 'docs/chatsy/IDENTITY.md'), `# Identidad v${version}\n`)
    expect(checkVersionConsistency(root)).toEqual({ version, channel: 'beta' })

    fs.writeFileSync(path.join(root, 'src/shared/utils/constants.ts'), "export const CHATSY_VERSION = '0.2.4'\n")
    expect(() => checkVersionConsistency(root)).toThrow(/constants\.ts CHATSY_VERSION/)
    expect(checkVersionConsistency()).toMatchObject({
      version: JSON.parse(fs.readFileSync('package.json', 'utf8')).version
    })
  })
})

describe('CHATSY-only Authenticode hook contract', () => {
  it('does nothing unless CHATSY_SIGNING_ENABLED is true and never accepts CHERRY_CERT_* names', () => {
    delete process.env.CHATSY_SIGNING_ENABLED
    expect(winSign.__test.readSigningConfig()).toBeNull()
    process.env.CHATSY_SIGNING_ENABLED = 'true'
    process.env.CHERRY_CERT_PATH = 'C:/cherry.pfx'
    process.env.CHERRY_CERT_KEY = 'key'
    process.env.CHERRY_CERT_CSP = 'csp'
    expect(() => winSign.__test.readSigningConfig()).toThrow(/CHATSY_WIN_CERT/)
  })

  it('accepts PFX and HSM modes from CHATSY variables without exposing secrets in the result', () => {
    process.env.CHATSY_SIGNING_ENABLED = 'true'
    process.env.CHATSY_WIN_CERT_PFX_BASE64 = Buffer.from('synthetic-pfx').toString('base64')
    process.env.CHATSY_WIN_CERT_PASSWORD = 'synthetic-password'
    const pfx = winSign.__test.readSigningConfig()
    expect(pfx).toMatchObject({ mode: 'pfx', password: 'synthetic-password' })
    expect(JSON.stringify(pfx)).not.toContain('synthetic-pfx')

    delete process.env.CHATSY_WIN_CERT_PFX_BASE64
    delete process.env.CHATSY_WIN_CERT_PASSWORD
    process.env.CHATSY_WIN_CERT_PATH = 'C:/certs/chatsy.pem'
    process.env.CHATSY_WIN_CERT_KEY = 'chatsy-container'
    process.env.CHATSY_WIN_CERT_CSP = 'Microsoft Software Key Storage Provider'
    expect(winSign.__test.readSigningConfig()).toMatchObject({
      mode: 'hsm',
      certPath: 'C:/certs/chatsy.pem',
      keyContainer: 'chatsy-container',
      csp: 'Microsoft Software Key Storage Provider'
    })
  })

  it('keeps the distribution feature flag and telemetry flag false in constants', () => {
    const constants = fs.readFileSync('src/shared/utils/constants.ts', 'utf8')
    expect(constants).toContain('CHATSY_APP_UPDATES_ENABLED = false')
    expect(constants).toContain('CHATSY_TELEMETRY_ENABLED = false')
  })
})
