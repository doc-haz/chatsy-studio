import { execFile } from 'node:child_process'
import { chmod, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type * as PathConstants from '@main/core/paths/constants'

const portableMock = vi.hoisted(() => ({ value: true }))

vi.mock('@main/core/paths/constants', async (importOriginal) => {
  const actual = await importOriginal<typeof PathConstants>()
  return { ...actual, isPortableDeployment: () => portableMock.value }
})

vi.mock('@application', async () => {
  const { mockApplicationFactory } = await import('@test-mocks/main/application')
  return mockApplicationFactory()
})

const { application } = await import('@application')
const { selectAvailableInstallation, systemAgentEntry, systemAgentWrapper } = await import('../installedCli')

describe('portable installed ACP wrappers', () => {
  let portableRoot = ''

  const bindPaths = () => {
    const toolchain = path.join(portableRoot, 'chatsy-data', 'profile', 'Toolchain', 'ACP')
    const paths: Record<string, string> = {
      'app.portable.root': portableRoot,
      'feature.acp.agents': path.join(toolchain, 'agents'),
      'external.acp.bin': path.join(toolchain, 'bin'),
      'feature.binary.data': path.join(portableRoot, 'chatsy-data', 'profile', 'Toolchain', 'mise')
    }
    vi.mocked(application.getPath).mockImplementation((key, filename) => {
      const base = paths[key] ?? path.join(portableRoot, key)
      return filename ? path.join(base, filename) : base
    })
    return paths
  }

  beforeEach(async () => {
    portableMock.value = true
    portableRoot = await mkdtemp(path.join(os.tmpdir(), 'chatsy-portable-acp-'))
    bindPaths()
  })

  afterEach(async () => {
    portableMock.value = true
    if (portableRoot) await rm(portableRoot, { recursive: true, force: true })
  })

  it('prefers a portable binary bundle over a system copy and repairs its launcher after moving the root', async () => {
    const paths = bindPaths()
    const bundle = path.join(paths['feature.acp.agents'], 'opencode-1.0.0-test', 'files')
    const commandName = process.platform === 'win32' ? 'opencode.cmd' : 'opencode'
    const command = path.join(bundle, commandName)
    await mkdir(bundle, { recursive: true })
    await writeFile(
      command,
      process.platform === 'win32' ? '@echo off\r\necho opencode\r\n' : '#!/bin/sh\necho opencode\n',
      { mode: 0o755 }
    )
    await chmod(command, 0o755)

    const entry = systemAgentEntry('opencode')
    await mkdir(path.dirname(entry), { recursive: true })
    await writeFile(entry, systemAgentWrapper(command), { mode: 0o755 })

    const preset = { protocol: 'acp' as const, executable: 'opencode' }
    const snapshots = {
      opencode: {
        name: 'opencode',
        availability: { source: 'system' as const, path: '/usr/bin/opencode' },
        application: { status: 'absent' as const }
      }
    }

    expect(await selectAvailableInstallation(preset, snapshots as never)).toEqual({
      source: 'mise',
      path: entry,
      componentId: 'opencode'
    })

    const movedRoot = `${portableRoot}-moved`
    await rename(portableRoot, movedRoot)
    portableRoot = movedRoot
    const movedPaths = bindPaths()
    const movedEntry = systemAgentEntry('opencode')
    const movedCommand = path.join(movedPaths['feature.acp.agents'], 'opencode-1.0.0-test', 'files', commandName)

    expect(await selectAvailableInstallation(preset, snapshots as never)).toEqual({
      source: 'mise',
      path: movedEntry,
      componentId: 'opencode'
    })
    expect(await readFile(movedEntry, 'utf8')).toBe(systemAgentWrapper(movedCommand))

    const executed =
      process.platform === 'win32'
        ? await promisify(execFile)(process.env.ComSpec ?? 'cmd.exe', ['/d', '/c', movedEntry])
        : await promisify(execFile)(movedEntry, ['hello'])
    expect(executed.stdout.trim()).toBe('opencode')
  })
})
