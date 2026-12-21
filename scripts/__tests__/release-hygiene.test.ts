import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { checkReleaseHygiene } from '../chatsy/check-release-hygiene.mjs'
import { PACKAGED_TEXT_SOURCES, scanTextForReleaseHygiene } from '../chatsy/release-hygiene-rules.mjs'

const projectRoot = path.join(import.meta.dirname, '..', '..')
const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-hygiene-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe('release hygiene rules (M-03)', () => {
  it('detects synthetic private paths, usernames and secrets without hardcoding real owner paths', () => {
    const text = [
      'C:\\Users\\alice\\AppData\\Local\\Temp\\probe.ps1',
      'D:\\Work\\Chatsy Studio\\resources\\rg.exe',
      '/home/alice/.ssh/id_rsa',
      '/Users/alice/Library/Keychains/login.keychain-db',
      '-----BEGIN PRIVATE KEY-----',
      'sk-syntheticExampleTokenValue0123456789',
      'Authorization: Bearer syntheticBearerValue123456'
    ].join('\n')
    const ruleIds = new Set(scanTextForReleaseHygiene(text).map((finding) => finding.rule))
    expect(ruleIds).toEqual(
      new Set([
        'windows-user-profile-path',
        'windows-private-absolute-path',
        'posix-user-home-path',
        'private-key-block',
        'known-api-token',
        'authorization-header'
      ])
    )
  })

  it('allows placeholders, system paths and portable relative layout names', () => {
    const text = [
      '<REPO>\\resources\\binaries\\win32-x64\\rg.exe',
      'C:\\Users\\<usuario>\\AppData',
      'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
      '%TEMP%\\__PSSCRIPTPOLICYTEST_<id>.HCV.PS1',
      '/home/<usuario>/portable',
      'chatsy-data/home/bin',
      'docs/NORTON_DETECTIONS.md'
    ].join('\n')
    expect(scanTextForReleaseHygiene(text)).toEqual([])
  })

  it('passes on the current source packaged documentation (NORTON_DETECTIONS sanitized)', () => {
    const result = checkReleaseHygiene({ projectRoot })
    expect(result.findings).toEqual([])
    expect(result.scanned.length).toBe(PACKAGED_TEXT_SOURCES.length)
  })

  it('validates a synthetic unpacked staging tree and blocks stale or extra files', () => {
    const root = makeTempDir()
    const unpacked = path.join(root, 'win-unpacked')
    const docsDir = path.join(unpacked, 'docs')
    fs.mkdirSync(docsDir, { recursive: true })
    for (const entry of PACKAGED_TEXT_SOURCES) {
      const target = path.join(unpacked, ...entry.packaged.split('/'))
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.copyFileSync(path.join(projectRoot, entry.source), target)
    }
    fs.writeFileSync(
      path.join(unpacked, 'chatsy-portable.json'),
      JSON.stringify({ format: 1, product: 'CHATSY STUDIO', distribution: 'portable-zip' })
    )
    expect(checkReleaseHygiene({ projectRoot, unpackedDir: unpacked }).findings).toEqual([])

    fs.writeFileSync(
      path.join(docsDir, 'NORTON_DETECTIONS.md'),
      `${fs.readFileSync(path.join(docsDir, 'NORTON_DETECTIONS.md'), 'utf8')}\nC:\\Users\\alice\\private.txt\n`
    )
    fs.writeFileSync(path.join(docsDir, 'working-notes.md'), 'not for distribution')
    fs.mkdirSync(path.join(unpacked, 'chatsy-data'))
    const failed = checkReleaseHygiene({ projectRoot, unpackedDir: unpacked }).findings
    expect(failed.join('\n')).toMatch(/packaged:docs\/NORTON_DETECTIONS\.md.*windows-user-profile-path/)
    expect(failed.join('\n')).toMatch(/unlisted work file: docs\/working-notes\.md/)
    expect(failed.join('\n')).toMatch(/forbidden work\/private entry: chatsy-data/)
    expect(failed.join('\n')).toMatch(/differs from current sanitized source: docs\/NORTON_DETECTIONS\.md/)
  })
})
