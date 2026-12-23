import { execFile } from 'node:child_process'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'

import { loggerService } from '@logger'
import { isPortableDeployment } from '@main/core/paths/constants'

import { getPortableUvDirs, getPortableUvEnv } from './binaryEnv'

const logger = loggerService.withContext('PortableUv')
const execFileAsync = promisify(execFile)

const PORTABLE_ROOT_MARKER = '.portable-root'
let activeRepair: Promise<void> | null = null

/**
 * Record the current portable `uv` directory so subsequent launches can detect
 * immediately when the portable folder has been moved without invoking `uv`.
 */
export async function recordPortableUvRoot(): Promise<void> {
  if (!isPortableDeployment()) return
  const uv = getPortableUvDirs()
  await fsp.mkdir(uv.root, { recursive: true })
  await fsp.writeFile(path.join(uv.root, PORTABLE_ROOT_MARKER), uv.root, 'utf8')
}

function parseReceiptRequirement(receiptContent: string): string | undefined {
  const match = receiptContent.match(/name\s*=\s*"([^"]+)"/)
  return match?.[1]?.trim() || undefined
}

async function rewriteMovedPyvenvCfg(toolDir: string, pythonRoot: string): Promise<boolean> {
  const cfgPath = path.join(toolDir, 'pyvenv.cfg')
  if (!fs.existsSync(cfgPath)) return false
  const content = await fsp.readFile(cfgPath, 'utf8')
  const homeMatch = content.match(/^home\s*=\s*(.+)$/m)
  if (!homeMatch) return false
  const currentHome = homeMatch[1].trim()
  const norm = (p: string) => path.resolve(p).toLowerCase()
  if (fs.existsSync(currentHome) && norm(currentHome).startsWith(norm(pythonRoot))) return false

  // Find a matching managed Python folder inside current portable-tools/uv/python
  const targetDirName = path.basename(currentHome)
  let replacement: string | undefined
  if (fs.existsSync(pythonRoot)) {
    const entries = await fsp.readdir(pythonRoot, { withFileTypes: true })
    const exact = entries.find((e) => e.isDirectory() && e.name.toLowerCase() === targetDirName.toLowerCase())
    const anyPy = entries.find((e) => e.isDirectory() && /^cpython-/i.test(e.name))
    const chosen = exact ?? anyPy
    if (chosen) replacement = path.join(pythonRoot, chosen.name)
  }
  if (!replacement || !fs.existsSync(replacement)) return false
  const updated = content.replace(/^home\s*=\s*.+$/m, `home = ${replacement}`)
  await fsp.writeFile(cfgPath, updated, 'utf8')
  return true
}

function isStaleReceipt(receiptContent: string, currentBinDir: string): boolean {
  const matches = [...receiptContent.matchAll(/install-path\s*=\s*"([^"]+)"/g)]
  if (!matches.length) return false
  const normalizedBin = path.resolve(currentBinDir).toLowerCase().replace(/[\\/]+$/g, '')
  return matches.some((m) => {
    const installPath = path.resolve(m[1].replace(/\//g, path.sep)).toLowerCase()
    return !installPath.startsWith(normalizedBin)
  })
}

async function runRepair(uvExecutable: string): Promise<void> {
  const uv = getPortableUvDirs()
  if (!fs.existsSync(uv.tools)) return
  const markerPath = path.join(uv.root, PORTABLE_ROOT_MARKER)
  const recordedRoot = fs.existsSync(markerPath) ? (await fsp.readFile(markerPath, 'utf8')).trim() : ''

  const toolEntries = await fsp.readdir(uv.tools, { withFileTypes: true }).catch(() => [])
  const toolDirs = toolEntries.filter((e) => e.isDirectory() && !e.name.startsWith('.'))
  if (!toolDirs.length) {
    if (recordedRoot !== uv.root) await recordPortableUvRoot()
    return
  }

  let needsRepair = recordedRoot !== uv.root
  const staleTools: Array<{ name: string; requirement: string; dir: string }> = []
  for (const entry of toolDirs) {
    const toolDir = path.join(uv.tools, entry.name)
    const receiptPath = path.join(toolDir, 'uv-receipt.toml')
    if (!fs.existsSync(receiptPath)) continue
    const receipt = await fsp.readFile(receiptPath, 'utf8').catch(() => '')
    const cfgPath = path.join(toolDir, 'pyvenv.cfg')
    const cfg = fs.existsSync(cfgPath) ? await fsp.readFile(cfgPath, 'utf8').catch(() => '') : ''
    const homeMatch = cfg.match(/^home\s*=\s*(.+)$/m)
    const pythonStale =
      !!homeMatch && !path.resolve(homeMatch[1].trim()).toLowerCase().startsWith(path.resolve(uv.python).toLowerCase())
    const receiptStale = isStaleReceipt(receipt, uv.bin)
    if (receiptStale || pythonStale) {
      needsRepair = true
      staleTools.push({
        name: entry.name,
        requirement: parseReceiptRequirement(receipt) ?? entry.name,
        dir: toolDir
      })
    }
  }

  if (!needsRepair) return
  if (!staleTools.length) {
    await recordPortableUvRoot()
    return
  }

  const baseEnv: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (typeof v === 'string') baseEnv[k] = v
  }
  const env = getPortableUvEnv(baseEnv)
  let allSucceeded = true

  for (const tool of staleTools) {
    try {
      await rewriteMovedPyvenvCfg(tool.dir, uv.python)
      logger.info('Repairing relocated portable uv tool using local cache', {
        tool: tool.name,
        requirement: tool.requirement
      })
      // Offline reinstall regenerates Windows trampolines and uv-receipt.toml from the local cache.
      await execFileAsync(
        uvExecutable,
        ['tool', 'install', '--force', '--reinstall', '--offline', '--managed-python', tool.requirement],
        { env, windowsHide: true, timeout: 120_000 }
      )
      logger.info('Repaired relocated portable uv tool', { tool: tool.name })
    } catch (error) {
      allSucceeded = false
      logger.warn('Could not repair relocated portable uv tool offline', {
        tool: tool.name,
        error: error instanceof Error ? error.message : String(error)
      })
    }
  }

  if (allSucceeded) {
    await recordPortableUvRoot()
  }
}

/**
 * Detect whether the portable folder was moved since `uv` tools were installed
 * and repair `pyvenv.cfg` + Windows trampoline launchers from the local cache.
 * Guarded by an in-flight promise so concurrent callers share a single repair.
 */
export async function repairPortableUvToolsIfRelocated(uvExecutable: string): Promise<void> {
  if (!isPortableDeployment() || !uvExecutable) return
  if (!activeRepair) {
    activeRepair = runRepair(uvExecutable).finally(() => {
      activeRepair = null
    })
  }
  return activeRepair
}

/**
 * Probe a uv-managed Python installation stored inside `portable-tools/uv/python/`
 * so Settings -> Tools reports Python accurately without downloading a duplicate copy.
 */
export function probePortableManagedPython(): { path: string; version?: string } | null {
  if (!isPortableDeployment()) return null
  const pythonRoot = getPortableUvDirs().python
  if (!fs.existsSync(pythonRoot)) return null
  try {
    const entries = fs
      .readdirSync(pythonRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && /^(cpython|pypy)-/i.test(entry.name))
      .sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }))
    for (const entry of entries) {
      const dir = path.join(pythonRoot, entry.name)
      const exe =
        process.platform === 'win32'
          ? path.join(dir, 'python.exe')
          : path.join(dir, 'bin', 'python3')
      if (fs.existsSync(exe)) {
        const versionMatch = entry.name.match(/(\d+\.\d+\.\d+)/)
        return { path: exe, ...(versionMatch ? { version: versionMatch[1] } : {}) }
      }
    }
  } catch {
    // Ignore unreadable directory during concurrent installs
  }
  return null
}

/**
 * Read a tool name installed inside `portable-tools/uv/tools/` that owns the
 * given executable inside `portable-tools/uv/bin/`.
 */
export async function findPortableUvOwnerTool(executablePath: string): Promise<string | undefined> {
  const uv = getPortableUvDirs()
  if (!fs.existsSync(uv.tools)) return undefined
  const target = path.resolve(executablePath).toLowerCase()
  const entries = await fsp.readdir(uv.tools, { withFileTypes: true }).catch(() => [])
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const receiptPath = path.join(uv.tools, entry.name, 'uv-receipt.toml')
    if (!fs.existsSync(receiptPath)) continue
    const receipt = await fsp.readFile(receiptPath, 'utf8').catch(() => '')
    const matches = [...receipt.matchAll(/install-path\s*=\s*"([^"]+)"/g)]
    if (matches.some((m) => path.resolve(m[1].replace(/\//g, path.sep)).toLowerCase() === target)) {
      return parseReceiptRequirement(receipt) ?? entry.name
    }
  }
  return undefined
}
