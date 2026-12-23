import { constants } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'

import { lt, valid } from 'semver'

import { application } from '@application'
import type { InstalledCli } from '@cherrystudio/agent-runtime/cli'
import { isPortableDeployment } from '@main/core/paths/constants'
import { isManagedBinaryPath } from '@main/utils/binaryResolver'
import { isSameOrInside } from '@main/utils/file'
import type { LocalCliAgentPreset } from '@shared/ai/localAgent'
import type { BinaryAvailability, BinaryToolSnapshot } from '@shared/types/binary'

import { readInstalledPackageVersion } from './installedVersion'

type AgentCommand = Pick<LocalCliAgentPreset, 'executable' | 'aliases'> &
  Partial<Pick<LocalCliAgentPreset, 'protocol' | 'minimumAcpVersion'>>

export type InstalledBinary = InstalledCli<string, Exclude<BinaryAvailability['source'], 'none'>>

export function getClaudeSdkFallback(executable: string) {
  if (executable !== 'claude') return undefined
  const service = application.get('ClaudeCodeBinaryService')
  const path = service.getInstalledExecutable()
  if (!path) return undefined
  const version = service.getStatus?.()?.version
  return { componentId: executable, source: 'bundled' as const, path, ...(version ? { version } : {}) }
}

async function supportsAgentCommand(preset: AgentCommand, candidate: BinaryAvailability) {
  if (preset.protocol !== 'acp' || !preset.minimumAcpVersion || candidate.source === 'none') return true
  const version =
    valid('version' in candidate ? candidate.version : undefined) ?? (await readInstalledPackageVersion(candidate.path))
  return !version || !lt(version, preset.minimumAcpVersion)
}

async function selectInstallation(preset: AgentCommand, snapshots: Record<string, BinaryToolSnapshot>) {
  const candidates = await Promise.all(
    [preset.executable, ...(preset.aliases ?? [])].map(async (name) => {
      const candidate = snapshots[name]?.availability
      if (candidate && !(await supportsAgentCommand(preset, candidate))) return undefined
      return candidate
    })
  )
  if (isPortableDeployment()) {
    return (
      candidates.find((value) => value?.source === 'mise' || value?.source === 'bundled') ??
      candidates.find((value) => value?.source === 'system') ??
      candidates.find((value) => value && value.source !== 'none') ?? { source: 'none' as const }
    )
  }
  return (
    candidates.find((value) => value?.source === 'system') ??
    candidates.find((value) => value && value.source !== 'none') ?? { source: 'none' as const }
  )
}

export function systemAgentEntry(executable: string): string {
  return application.getPath('external.acp.bin', `${executable}${process.platform === 'win32' ? '.cmd' : ''}`)
}

export function systemAgentWrapper(command: string): string {
  return process.platform === 'win32'
    ? `@echo off\r\n"${command.replace(/%/g, '%%')}" %*\r\n`
    : `#!/bin/sh\nexec '${command.replace(/'/g, "'\\''")}' "$@"\n`
}

export function parseSystemAgentWrapper(wrapper: string): string | undefined {
  const match =
    process.platform === 'win32'
      ? /^@echo off\r\n"([^\r\n]+)" %\*\r\n$/.exec(wrapper)
      : /^#!\/bin\/sh\nexec '([^\n]+)' "\$@"\n$/.exec(wrapper)
  if (!match) return undefined
  return process.platform === 'win32' ? match[1].replace(/%%/g, '%') : match[1].replace(/'\\''/g, "'")
}

/**
 * Rewrites a relocated portable ACP launcher after the portable root moved.
 * The bundle stays inside `feature.acp.agents`; only the absolute command path changes.
 */
async function repairPortableSystemAgentEntry(executable: string): Promise<void> {
  if (!isPortableDeployment()) return
  const entry = systemAgentEntry(executable)
  const currentEntry = await fs.stat(entry).catch(() => undefined)
  if (!currentEntry?.isFile()) return
  const command = parseSystemAgentWrapper(await fs.readFile(entry, 'utf8').catch(() => ''))
  if (!command) return
  if ((await fs.stat(command).catch(() => undefined))?.isFile()) return

  const agentsRoot = path.resolve(application.getPath('feature.acp.agents'))
  const segments = command.split(/[\\/]+/).filter(Boolean)
  const isWindows = process.platform === 'win32'
  const executablePrefix = isWindows ? `${executable.toLowerCase()}-` : `${executable}-`
  for (let index = segments.length - 2; index >= 0; index--) {
    const marker = isWindows ? segments[index + 1].toLowerCase() : segments[index + 1]
    const bundle = isWindows ? segments[index].toLowerCase() : segments[index]
    if (marker !== 'files' || !bundle.startsWith(executablePrefix)) continue
    const candidate = path.resolve(agentsRoot, ...segments.slice(index))
    if (!isSameOrInside(candidate, agentsRoot)) return
    if (!(await fs.stat(candidate).catch(() => undefined))?.isFile()) continue
    const temporary = `${entry}.${process.pid}.${Date.now()}.tmp`
    try {
      await fs.writeFile(temporary, systemAgentWrapper(candidate), { mode: 0o755 })
      await fs.rename(temporary, entry)
    } finally {
      await fs.rm(temporary, { force: true })
    }
    return
  }
}

export async function selectAvailableInstallation(
  preset: AgentCommand,
  snapshots: Record<string, BinaryToolSnapshot>
): Promise<InstalledBinary | { source: 'none' }> {
  const installed = await selectInstallation(preset, snapshots)
  const fallback = installed.source === 'none' ? installed : { ...installed, componentId: preset.executable }
  if (isPortableDeployment()) {
    if (installed.source === 'mise' || installed.source === 'bundled') return fallback
    await repairPortableSystemAgentEntry(preset.executable)
    const entry = systemAgentEntry(preset.executable)
    try {
      if ((await fs.stat(entry)).isFile()) {
        await fs.access(entry, process.platform === 'win32' ? constants.F_OK : constants.X_OK)
        const portableRoot = application.getPath('app.portable.root')
        if (portableRoot && isSameOrInside(entry, portableRoot)) {
          const candidate = { source: 'mise' as const, path: entry, componentId: preset.executable }
          if (await supportsAgentCommand(preset, candidate)) return candidate
        }
      }
    } catch {
      // The wrapper is absent or unreadable; keep the regular availability fallback.
    }
    return fallback
  }
  if (installed.source === 'system' || installed.source === 'bundled') return fallback
  const entry = systemAgentEntry(preset.executable)
  try {
    if (!(await fs.stat(entry)).isFile()) return fallback
    await fs.access(entry, process.platform === 'win32' ? constants.F_OK : constants.X_OK)
    if (
      await isManagedBinaryPath(entry, [
        application.getPath('feature.binary.data'),
        application.getPath('cherry.bin'),
        application.getPath('app.root')
      ])
    )
      return fallback
    const candidate = { source: 'system' as const, path: entry, componentId: preset.executable }
    return (await supportsAgentCommand(preset, candidate)) ? candidate : fallback
  } catch {
    return fallback
  }
}

export async function inspectAgentInstallation(preset: AgentCommand, snapshots: Record<string, BinaryToolSnapshot>) {
  const available = await selectAvailableInstallation(preset, snapshots)
  const installed =
    available.source === 'none' && preset.protocol === 'acp' && preset.minimumAcpVersion
      ? await selectAvailableInstallation({ executable: preset.executable, aliases: preset.aliases }, snapshots)
      : available
  return { available, installed }
}
