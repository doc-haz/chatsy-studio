import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const setPathMock = vi.fn()
const setAppLogsPathMock = vi.fn()
const state = vi.hoisted(() => ({ logs: '/default/logs' }))

describe('portable layout resolution', () => {
  let root: string

  beforeEach(() => {
    vi.resetModules()
    setPathMock.mockReset()
    setAppLogsPathMock.mockReset()
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-portable-layout-'))
    fs.writeFileSync(
      path.join(root, 'chatsy-portable.json'),
      JSON.stringify({ format: 1, product: 'CHATSY STUDIO', distribution: 'portable-zip' })
    )
    vi.stubEnv('CHATSY_PORTABLE_ROOT', root)
    vi.doMock('electron', () => ({
      __esModule: true,
      app: {
        isPackaged: true,
        getPath: vi.fn((key: string) => {
          if (key === 'exe') return path.join(root, 'CHATSY STUDIO.exe')
          if (key === 'logs') return state.logs
          if (key === 'userData') return '/default/userData'
          if (key === 'appData') return '/default/appData'
          return `/default/${key}`
        }),
        setPath: (key: string, value: string) => {
          setPathMock(key, value)
          if (key === 'logs') state.logs = value
        },
        setAppLogsPath: (value: string) => {
          setAppLogsPathMock(value)
          state.logs = value
        }
      }
    }))
  })

  afterEach(() => {
    vi.doUnmock('electron')
    vi.unstubAllEnvs()
    fs.rmSync(root, { recursive: true, force: true })
  })

  it('keeps every mutable path inside the portable tree and creates the layout', async () => {
    const constants = await import('../../paths/constants')
    const dataRoot = path.join(root, 'chatsy-data')
    expect(constants.PORTABLE_LAYOUT_ERROR).toBeNull()
    expect(constants.PORTABLE_PATHS).toMatchObject({
      root,
      dataRoot,
      userData: path.join(dataRoot, 'profile'),
      home: path.join(dataRoot, 'home'),
      config: path.join(dataRoot, 'config'),
      credentials: path.join(dataRoot, 'credentials'),
      logs: path.join(dataRoot, 'logs'),
      temp: path.join(dataRoot, 'temp'),
      backups: path.join(dataRoot, 'backups')
    })
    expect(constants.CHERRY_HOME).toBe(path.join(dataRoot, 'home'))
    expect(constants.BOOT_CONFIG_PATH).toBe(path.join(dataRoot, 'config', 'boot-config.json'))
    expect(constants.LOGS_DIR).toBe(path.join(dataRoot, 'logs'))
    expect(setPathMock).toHaveBeenCalledWith('userData', path.join(dataRoot, 'profile'))
    expect(setPathMock).toHaveBeenCalledWith('sessionData', path.join(dataRoot, 'profile'))
    expect(setPathMock).toHaveBeenCalledWith('temp', path.join(dataRoot, 'temp'))
    expect(setPathMock).toHaveBeenCalledWith('crashDumps', path.join(dataRoot, 'crashDumps'))
    expect(fs.statSync(path.join(dataRoot, 'credentials')).isDirectory()).toBe(true)
    expect(fs.statSync(path.join(dataRoot, 'logs')).isDirectory()).toBe(true)
  })

  it('ignores directories without a valid portable marker', async () => {
    fs.writeFileSync(path.join(root, 'chatsy-portable.json'), '{"format":1,"product":"other"}')
    const constants = await import('../../paths/constants')
    expect(constants.PORTABLE_PATHS).toBeNull()
  })
})
