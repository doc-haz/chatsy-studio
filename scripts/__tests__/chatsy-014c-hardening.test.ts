import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'

import crossSpawn from 'cross-spawn'
import { afterEach, describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const repoRoot = path.resolve(__dirname, '../..')
const tempDirs: string[] = []

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    try {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
    } catch {
      // best-effort temp cleanup on Windows
    }
  }
})

describe('CHATSY STUDIO 014-C toolchain pins (U-01/U-12)', () => {
  it('pins Node 26.15.1 in .node-version, .nvmrc and package engines', () => {
    expect(readFileSync(path.join(repoRoot, '.node-version'), 'utf8').trim()).toBe('26.15.1')
    expect(readFileSync(path.join(repoRoot, '.nvmrc'), 'utf8').trim()).toBe('26.15.1')
    const pkg = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8')) as {
      engines?: { node?: string }
    }
    expect(pkg.engines?.node).toBe('>=26.15.1 <27')
  })

  it('installs only cross-spawn 7.1.2 at the root boundary', () => {
    const installedPath = require.resolve('cross-spawn/package.json')
    const installed = JSON.parse(readFileSync(installedPath, 'utf8')) as { version: string }
    expect(installed.version).toBe('7.1.2')
  })

  // oxlint-disable-next-line native-platform/explicit-tags -- Windows .cmd shim resolution is the behavior under test.
  it.skipIf(process.platform !== 'win32')('spawns a synthetic .cmd shim with arguments through cross-spawn', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'chatsy-cross-spawn-'))
    tempDirs.push(dir)
    const shim = path.join(dir, 'synthetic-shim.cmd')
    writeFileSync(shim, '@echo off\r\necho synthetic-cross-spawn:%1:%2\r\n', 'utf8')

    const result = crossSpawn.sync(shim, ['alpha', 'beta'], { encoding: 'utf8', windowsHide: true })
    expect(result.error ?? undefined).toBeUndefined()
    expect(result.status).toBe(0)
    expect(result.stdout.trim()).toContain('synthetic-cross-spawn:')
    expect(result.stdout).toContain('alpha')
    expect(result.stdout).toContain('beta')
  })
})
