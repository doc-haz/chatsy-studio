import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { application } from '@application'
import type * as PlatformModule from '@main/core/platform'

import { runLegacyUpgradeGate } from '../legacyUpgradeGate'

const mocks = vi.hoisted(() => ({ isPortable: false }))

vi.mock('electron', () => ({ app: { isPackaged: true } }))

vi.mock('@main/core/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof PlatformModule>()),
  get isPortable() {
    return mocks.isPortable
  }
}))

describe('legacy upgrade gate (CHATSY isolated)', () => {
  let tempDir: string

  beforeEach(() => {
    mocks.isPortable = false
    vi.clearAllMocks()
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-legacy-gate-'))
  })

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  it('skips startup without launching legacy installers or windows', async () => {
    await expect(runLegacyUpgradeGate()).resolves.toBe('skipped')
    expect(application.quit).not.toHaveBeenCalled()
  })

  it('restores an interrupted portable handoff without downloading anything', async () => {
    mocks.isPortable = true
    const executable = path.join(tempDir, 'CHATSY STUDIO.exe')
    fs.writeFileSync(executable, '')
    const profile = path.join(tempDir, 'data')
    fs.mkdirSync(profile)
    const config = path.join(profile, 'config.json')
    fs.writeFileSync(config, JSON.stringify({ theme: 'dark' }))
    fs.writeFileSync(config + '.portable-migration.json', JSON.stringify({ configExisted: true, trayOnClose: true }))
    vi.spyOn(application, 'getPath').mockReturnValue(executable)

    await expect(runLegacyUpgradeGate()).resolves.toBe('skipped')

    expect(JSON.parse(fs.readFileSync(config, 'utf8'))).toEqual({ theme: 'dark', trayOnClose: true })
    expect(fs.existsSync(config + '.portable-migration.json')).toBe(false)
    expect(application.quit).not.toHaveBeenCalled()
  })

  it('quits when a portable update lock is still present', async () => {
    mocks.isPortable = true
    const executable = path.join(tempDir, 'CHATSY STUDIO.exe')
    fs.writeFileSync(executable, '')
    fs.writeFileSync(executable + '.update-lock', '')
    vi.spyOn(application, 'getPath').mockReturnValue(executable)

    await expect(runLegacyUpgradeGate()).resolves.toBe('handled')

    expect(application.quit).toHaveBeenCalledOnce()
  })
})
