import { spawnSync } from 'node:child_process'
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

function createStagingFixture(): string {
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
  return unpacked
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
    const findings = scanTextForReleaseHygiene(text)
    const ruleIds = new Set(findings.map((finding) => finding.rule))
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
    for (const finding of findings) {
      expect(finding).not.toHaveProperty('match')
      expect(JSON.stringify(finding)).not.toContain('alice')
      expect(JSON.stringify(finding)).not.toContain('syntheticExampleTokenValue')
    }
  })

  it('detects JS-escaped Windows paths and PEM headers', () => {
    const jsEscapedUser = String.raw`const p = "C:\\Users\\audit_user\\private\\file.txt"`
    expect(scanTextForReleaseHygiene(jsEscapedUser).map((finding) => finding.rule)).toContain(
      'windows-user-profile-path'
    )
    const jsEscapedPrivate = String.raw`const p = "D:\\Work\\synthetic\\file.txt"`
    expect(scanTextForReleaseHygiene(jsEscapedPrivate).map((finding) => finding.rule)).toContain(
      'windows-private-absolute-path'
    )
    expect(
      scanTextForReleaseHygiene(String.raw`const k = "/home/audit_alice/private.txt"`).map((f) => f.rule)
    ).toContain('posix-user-home-path')
    expect(scanTextForReleaseHygiene('-----BEGIN RSA PRIVATE KEY-----').map((f) => f.rule)).toContain(
      'private-key-block'
    )
  })

  it('allows placeholders, system paths and portable relative layout names', () => {
    const text = [
      '<REPO>\\resources\\binaries\\win32-x64\\rg.exe',
      'C:\\Users\\<usuario>\\AppData',
      'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
      'C:\\Program Files\\CHATSY STUDIO\\app.exe',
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

  it('validates a synthetic unpacked staging tree and blocks stale, unlisted and forbidden entries', () => {
    const unpacked = createStagingFixture()
    const docsDir = path.join(unpacked, 'docs')
    expect(checkReleaseHygiene({ projectRoot, unpackedDir: unpacked }).findings).toEqual([])

    fs.writeFileSync(
      path.join(docsDir, 'NORTON_DETECTIONS.md'),
      `${fs.readFileSync(path.join(docsDir, 'NORTON_DETECTIONS.md'), 'utf8')}\nC:\\Users\\alice\\private.txt\n`
    )
    fs.writeFileSync(path.join(docsDir, 'working-notes.md'), 'not for distribution')
    fs.writeFileSync(path.join(unpacked, 'private-working-notes.txt'), 'not for distribution')
    fs.mkdirSync(path.join(unpacked, 'chatsy-data'))
    const failed = checkReleaseHygiene({ projectRoot, unpackedDir: unpacked }).findings
    expect(
      failed.some(
        (finding) =>
          finding.rule === 'windows-user-profile-path' && finding.file === 'packaged:docs/NORTON_DETECTIONS.md'
      )
    ).toBe(true)
    expect(failed.some((finding) => finding.rule === 'unlisted-doc' && finding.file === 'docs/working-notes.md')).toBe(
      true
    )
    expect(
      failed.some((finding) => finding.rule === 'unlisted-file' && finding.file === 'private-working-notes.txt')
    ).toBe(true)
    expect(
      failed.some((finding) => finding.rule === 'forbidden-work-directory' && finding.file === 'chatsy-data')
    ).toBe(true)
    expect(
      failed.some((finding) => finding.rule === 'stale-packaged-doc' && finding.file === 'docs/NORTON_DETECTIONS.md')
    ).toBe(true)
  })

  it('sanitizes CLI stderr/stdout so synthetic secret values never appear in diagnostics', () => {
    const unpacked = createStagingFixture()
    const sentinelToken = 'sk-AuditSyntheticTokenValue0123456789'
    const sentinelPath = 'C:\\Users\\AUDITUSER_SENTINEL\\private-file.txt'
    const sentinelMarkers = [
      sentinelToken,
      sentinelPath,
      'AUDITUSER_SENTINEL',
      '/home/AUDIT_POSIX_SENTINEL/private.txt'
    ]
    const docsPath = path.join(unpacked, 'docs', 'NORTON_DETECTIONS.md')
    fs.writeFileSync(
      docsPath,
      `${fs.readFileSync(docsPath, 'utf8')}\n${sentinelPath}\n${sentinelToken}\n/home/AUDIT_POSIX_SENTINEL/private.txt\n`
    )
    const cli = path.join(projectRoot, 'scripts', 'chatsy', 'check-release-hygiene.mjs')
    const result = spawnSync(process.execPath, [cli, '--unpacked', unpacked], {
      cwd: projectRoot,
      encoding: 'utf8'
    })
    expect(result.status).not.toBe(0)
    const output = `${result.stdout}\n${result.stderr}`
    expect(output).toContain('windows-user-profile-path')
    expect(output).toContain('known-api-token')
    expect(output).toContain('posix-user-home-path')
    for (const marker of sentinelMarkers) expect(output).not.toContain(marker)
  })

  it('emits generic CLI errors without echoing invalid path arguments', () => {
    const cli = path.join(projectRoot, 'scripts', 'chatsy', 'check-release-hygiene.mjs')
    const result = spawnSync(process.execPath, [cli, '--unpacked', 'C:\\Users\\AUDITUSER_SENTINEL\\x', '--bad-arg'], {
      cwd: projectRoot,
      encoding: 'utf8'
    })
    expect(result.status).not.toBe(0)
    const output = `${result.stdout}\n${result.stderr}`
    expect(output).toContain('CHATSY release hygiene check ERROR')
    expect(output).not.toContain('AUDITUSER_SENTINEL')
    expect(output).not.toContain('Error:')
  })
})
