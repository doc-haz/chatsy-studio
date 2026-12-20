import { spawn, type ChildProcess } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { UpdaterError } from './errors'
import { atomicWriteFileDurable, copyFileDurable, removeTreeNoFollow } from './fs'
import helperSource from './helper/apply-update.cjs?raw'
import { getUpdaterPaths } from './paths'

export interface HelperBundle {
  readonly helperDir: string
  readonly helperExe: string
  readonly helperScript: string
}

export interface SpawnHelperOptions {
  readonly mode: 'apply' | 'recover'
  readonly transactionId?: string
  readonly waitPid?: number
  readonly currentVersion?: string
  readonly noLaunch?: boolean
  readonly healthTimeoutMs?: number
  readonly failpoint?: string
  readonly allowFailpoints?: boolean
}

function helperExecutableName(): string {
  return process.platform === 'win32' ? 'chatsy-updater-helper.exe' : 'chatsy-updater-helper'
}

export function writeHelperBundle(root: string): HelperBundle {
  const paths = getUpdaterPaths(root)
  const helperDir = paths.helperDir
  fs.mkdirSync(paths.updatesDir, { recursive: true })
  fs.mkdirSync(helperDir, { recursive: true })
  for (const directory of [paths.updatesDir, helperDir]) {
    const stats = fs.lstatSync(directory)
    if (!stats.isDirectory() || stats.isSymbolicLink()) {
      throw new UpdaterError('UNSAFE_PATH', 'Helper directory must be a real directory')
    }
  }
  const helperScript = path.join(helperDir, 'apply-update.cjs')
  atomicWriteFileDurable(helperScript, helperSource, 0o600)
  const helperExe = path.join(helperDir, helperExecutableName())
  const sourceExe = process.execPath
  const sourceStats = fs.statSync(sourceExe)
  const existing = fs.existsSync(helperExe) ? fs.statSync(helperExe) : null
  if (!existing || existing.size !== sourceStats.size) {
    if (existing) fs.rmSync(helperExe, { force: true })
    // The helper runs from a copy outside the replaced tree so Windows does not
    // lock the application executable while it is being swapped.
    copyFileDurable(sourceExe, helperExe, process.platform === 'win32' ? undefined : 0o755)
  }
  return { helperDir, helperExe, helperScript }
}

export function buildHelperArguments(root: string, bundle: HelperBundle, options: SpawnHelperOptions): string[] {
  const args = [bundle.helperScript, '--root', path.resolve(root), '--mode', options.mode]
  if (options.transactionId) args.push('--tx', options.transactionId)
  if (options.waitPid) args.push('--wait-pid', String(options.waitPid))
  if (options.currentVersion) args.push('--current-version', options.currentVersion)
  if (options.noLaunch) args.push('--no-launch')
  if (options.healthTimeoutMs) args.push('--health-timeout-ms', String(options.healthTimeoutMs))
  if (options.allowFailpoints) args.push('--allow-failpoints')
  if (options.failpoint) args.push('--failpoint', options.failpoint)
  return args
}

export function spawnUpdaterHelper(root: string, options: SpawnHelperOptions): ChildProcess {
  const bundle = writeHelperBundle(root)
  const args = buildHelperArguments(root, bundle, options)
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1'
  }
  if (options.allowFailpoints && options.failpoint) env.CHATSY_UPDATER_FAILPOINT = options.failpoint
  else delete env.CHATSY_UPDATER_FAILPOINT
  return spawn(bundle.helperExe, args, {
    cwd: bundle.helperDir,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    env
  })
}

export function spawnUpdaterHelperDetached(root: string, options: SpawnHelperOptions): void {
  const child = spawnUpdaterHelper(root, options)
  child.unref()
}

export function cleanupHelperBundle(root: string): void {
  const paths = getUpdaterPaths(root)
  try {
    if (fs.existsSync(paths.helperDir)) removeTreeNoFollow(paths.helperDir)
  } catch {
    // The helper executable can still be locked while it exits; next boot retries.
  }
}
