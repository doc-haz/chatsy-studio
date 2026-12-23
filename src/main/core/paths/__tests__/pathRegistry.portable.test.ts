import path from 'node:path'

import { describe, expect, it, vi } from 'vitest'

const portablePaths = vi.hoisted(() => ({
  root: '/portable-root',
  dataRoot: '/portable-root/chatsy-data',
  userData: '/portable-root/chatsy-data/profile',
  home: '/portable-root/chatsy-data/home',
  config: '/portable-root/chatsy-data/config',
  logs: '/portable-root/logs',
  credentials: '/portable-root/chatsy-data/credentials',
  credentialBackups: '/portable-root/chatsy-data/credential-backups',
  backups: '/portable-root/backups'
}))

vi.mock('electron', () => ({
  app: {
    getAppPath: () => '/portable-root/resources/app.asar',
    getPath: (key: string) => (key === 'userData' ? portablePaths.userData : `/mock/${key}`),
    isPackaged: false,
    setAppLogsPath: vi.fn()
  }
}))

vi.mock('../../logger', () => ({
  loggerService: { withContext: () => ({ warn: vi.fn() }) }
}))

vi.mock('../../../../core/logger', () => ({
  loggerService: { withContext: () => ({ warn: vi.fn() }) }
}))

vi.mock('../constants', () => ({
  CHERRY_HOME: portablePaths.home,
  CHERRY_CONFIG_DIR: portablePaths.config,
  LOGS_DIR: portablePaths.logs,
  PORTABLE_PATHS: portablePaths
}))

const { buildPathRegistry } = await import('../pathRegistry')

describe('portable ACP path registry', () => {
  it('keeps managed binary bundles and wrappers inside the portable toolchain root', () => {
    const registry = buildPathRegistry()
    const toolchain = path.join(portablePaths.userData, 'Toolchain', 'ACP')

    expect(registry['feature.acp.agents']).toBe(path.join(toolchain, 'agents'))
    expect(registry['external.acp.bin']).toBe(path.join(toolchain, 'bin'))
    expect(path.relative(portablePaths.root, registry['feature.acp.agents'])).not.toMatch(/^\.\./)
    expect(path.relative(portablePaths.root, registry['external.acp.bin'])).not.toMatch(/^\.\./)
  })
})
