// EARLIEST path constants for the Electron main process.
//
// CONSTRAINTS:
//   - No business-module dependencies (no @shared / @main / business code).
//   - Only node built-ins and `electron` are allowed.
//   - Electron's `app.getPath()` is safe at this layer: it works at module
//     import time, before `app.whenReady()`. Verified by LoggerService which
//     constructs at module load and consumes LOGS_DIR through this file.
//
// CONSUMERS (all main-process bootstrap services):
//   - src/main/core/logger/LoggerService.ts          → uses LOGS_DIR
//   - src/main/data/bootConfig/BootConfigService.ts  → uses BOOT_CONFIG_PATH
//   - src/main/core/paths/pathRegistry.ts            → re-exposes LOGS_DIR as 'app.logs'
//   - src/main/core/preboot/userDataLocation.ts      → uses resolveDevUserDataPath

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { app } from 'electron'

export const CHERRY_HOME_DIRNAME = '.chatsy-studio'
const CHATSY_USER_DATA_DIRNAME = 'ChatsyStudio'

/** Marker shipped at the root of the official portable ZIP. */
export const PORTABLE_MARKER_FILENAME = 'chatsy-portable.json'
/** All persistent portable data lives under this directory next to the executable. */
export const PORTABLE_DATA_DIRNAME = 'chatsy-data'

export interface PortableLayout {
  readonly root: string
  readonly dataRoot: string
  readonly userData: string
  readonly home: string
  readonly config: string
  readonly credentials: string
  readonly credentialBackups: string
  readonly logs: string
  readonly temp: string
  readonly backups: string
  readonly crashDumps: string
}

export interface PortableMarker {
  readonly format: 1
  readonly product: 'CHATSY STUDIO'
  readonly distribution: 'portable-zip'
}

function isSafeAbsoluteRoot(value: string): boolean {
  const normalized = path.normalize(value)
  return path.isAbsolute(normalized) && normalized !== path.parse(normalized).root
}

function hasPortableMarker(directory: string): boolean {
  try {
    if (typeof fs.existsSync !== 'function' || typeof fs.readFileSync !== 'function') return false
    const markerPath = path.join(directory, PORTABLE_MARKER_FILENAME)
    if (!fs.existsSync(markerPath)) return false
    const parsed = JSON.parse(fs.readFileSync(markerPath, 'utf8')) as Partial<PortableMarker>
    return parsed.format === 1 && parsed.product === 'CHATSY STUDIO' && parsed.distribution === 'portable-zip'
  } catch {
    return false
  }
}

function resolvePortableRoot(): string | null {
  if (!app.isPackaged) return null

  const configured = process.env.CHATSY_PORTABLE_ROOT?.trim()
  if (configured) {
    if (!isSafeAbsoluteRoot(configured)) {
      throw new Error('CHATSY_PORTABLE_ROOT must be an absolute directory other than the filesystem root.')
    }
    const normalized = path.normalize(configured)
    if (!hasPortableMarker(normalized)) {
      throw new Error(`${PORTABLE_MARKER_FILENAME} is missing from CHATSY_PORTABLE_ROOT (${normalized}).`)
    }
    return normalized
  }

  const exeDir = path.dirname(app.getPath('exe'))
  if (hasPortableMarker(exeDir)) return exeDir

  // Legacy electron-builder portable stub (0.1.x): keep detection only when the
  // marker is present, so a stray environment variable never switches layouts.
  const legacyPortableDir = process.env.PORTABLE_EXECUTABLE_DIR?.trim()
  if (legacyPortableDir) {
    const normalized = path.normalize(legacyPortableDir)
    if (isSafeAbsoluteRoot(normalized) && hasPortableMarker(normalized)) return normalized
  }

  return null
}

export function buildPortableLayout(root: string): PortableLayout {
  const dataRoot = path.join(root, PORTABLE_DATA_DIRNAME)
  const userData = path.join(dataRoot, 'profile')
  const credentials = path.join(dataRoot, 'credentials')
  return Object.freeze({
    root,
    dataRoot,
    userData,
    home: path.join(dataRoot, 'home'),
    config: path.join(dataRoot, 'config'),
    credentials,
    credentialBackups: path.join(credentials, 'backups'),
    logs: path.join(dataRoot, 'logs'),
    temp: path.join(dataRoot, 'temp'),
    backups: path.join(dataRoot, 'backups'),
    crashDumps: path.join(dataRoot, 'crashDumps')
  })
}

function preparePortableLayout(layout: PortableLayout): Error | null {
  try {
    const directories = [
      layout.dataRoot,
      layout.userData,
      layout.home,
      layout.config,
      layout.credentials,
      layout.credentialBackups,
      layout.logs,
      layout.temp,
      layout.backups,
      layout.crashDumps
    ]
    for (const directory of directories) {
      fs.mkdirSync(directory, { recursive: true })
    }
    // Explicitly keep every Electron-owned path inside the portable tree.
    app.setPath('userData', layout.userData)
    app.setPath('sessionData', layout.userData)
    app.setPath('temp', layout.temp)
    app.setPath('crashDumps', layout.crashDumps)
    return null
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error))
  }
}

let portableRoot: string | null = null
let portableResolutionError: Error | null = null
try {
  portableRoot = resolvePortableRoot()
} catch (error) {
  portableResolutionError = error instanceof Error ? error : new Error(String(error))
}

export const PORTABLE_PATHS: PortableLayout | null = portableRoot ? buildPortableLayout(portableRoot) : null
export const PORTABLE_LAYOUT_ERROR: Error | null =
  portableResolutionError ?? (PORTABLE_PATHS ? preparePortableLayout(PORTABLE_PATHS) : null)

export function isPortableDeployment(): boolean {
  return PORTABLE_PATHS !== null
}

function resolveDevProfileRoot(): string | undefined {
  if (app.isPackaged) return undefined

  const configured = process.env.CS_DEV_PROFILE_ROOT?.trim()
  if (!configured) return undefined

  const normalized = path.normalize(configured)
  if (!path.isAbsolute(normalized) || normalized === path.parse(normalized).root) {
    throw new Error('CS_DEV_PROFILE_ROOT must be an absolute directory other than the filesystem root.')
  }
  return normalized
}

export const DEV_PROFILE_ROOT = resolveDevProfileRoot()
export const CHERRY_HOME = PORTABLE_PATHS
  ? PORTABLE_PATHS.home
  : DEV_PROFILE_ROOT
    ? path.join(DEV_PROFILE_ROOT, CHERRY_HOME_DIRNAME)
    : path.join(os.homedir(), CHERRY_HOME_DIRNAME)

/** Portable: chatsy-data/config. Other modes keep the historic CHERRY_HOME/config layout. */
export const CHERRY_CONFIG_DIR = PORTABLE_PATHS ? PORTABLE_PATHS.config : path.join(CHERRY_HOME, 'config')

export const BOOT_CONFIG_PATH = PORTABLE_PATHS
  ? path.join(PORTABLE_PATHS.config, 'boot-config.json')
  : path.join(CHERRY_HOME, 'boot-config.json')

export function resolveDefaultUserDataPath(): string {
  return path.join(app.getPath('appData'), CHATSY_USER_DATA_DIRNAME)
}

const DEFAULT_DEV_USER_DATA_SUFFIX = 'Dev'

// The suffix is concatenated into directory names, so it must stay a single
// path component: separators, drive colons, control/Windows-forbidden
// characters could normalize the dev directories back onto the packaged ones
// (e.g. `/../CherryStudio`). Trailing dots are rejected separately — Windows
// strips them, aliasing `CherryStudio.` (from suffix `.`) onto the packaged
// `CherryStudio` directory. Anything a filesystem accepts inside a single
// component — spaces, non-ASCII — stays valid.
const FORBIDDEN_DEV_USER_DATA_SUFFIX = /[\\/:*?"<>|]|\p{Cc}/u

/**
 * Dev-instance directory suffix (`CherryStudio` → `CherryStudioDev`),
 * overridable via CS_DEV_USER_DATA_SUFFIX.
 *
 * Blank values fall back to the default; a value that is not a single path
 * component aborts startup instead, because falling back would silently merge
 * a profile meant to be isolated into the shared `Dev` one. Throwing is also
 * the only way to report this: @logger is unavailable here, since
 * LoggerService consumes LOGS_DIR from this file.
 */
function resolveDevUserDataSuffix(): string {
  const configured = process.env.CS_DEV_USER_DATA_SUFFIX?.trim()
  if (!configured) return DEFAULT_DEV_USER_DATA_SUFFIX
  if (FORBIDDEN_DEV_USER_DATA_SUFFIX.test(configured) || configured.endsWith('.')) {
    throw new Error(
      `CS_DEV_USER_DATA_SUFFIX ${JSON.stringify(configured)} must be a single path component ` +
        '(no path separator, drive colon, Windows-reserved character or trailing dot).'
    )
  }
  return configured
}

/**
 * Dev-instance userData directory (`…/CherryStudio` → `…/CherryStudioDev`).
 * Applied by `core/preboot/userDataLocation.ts` and — on Windows and Linux,
 * where logs live inside userData — by the logs diversion below, so both
 * derive from one definition.
 */
export function resolveDevUserDataPath(): string {
  if (DEV_PROFILE_ROOT) return path.join(DEV_PROFILE_ROOT, 'userData')
  return resolveDefaultUserDataPath() + resolveDevUserDataSuffix()
}

const CHATSY_LOGS_ROOT = PORTABLE_PATHS
  ? PORTABLE_PATHS.logs
  : DEV_PROFILE_ROOT
    ? path.join(DEV_PROFILE_ROOT, 'logs')
    : path.join(app.isPackaged ? resolveDefaultUserDataPath() : resolveDevUserDataPath(), 'logs')
app.setAppLogsPath(CHATSY_LOGS_ROOT)

/**
 * Logs directory. Resolves to Electron's platform-standard location or the
 * portable tree's logs/ directory:
 *   - macOS:   ~/Library/Logs/<App>/
 *   - Windows: %APPDATA%/<App>/logs
 *   - Linux:   ~/.config/<App>/logs
 *   - Portable: <portable>/chatsy-data/logs
 * where `<App>` carries the dev suffix in unpackaged runs (see below).
 *
 * Single source of truth — referenced by LoggerService directly and exposed
 * via pathRegistry as the `app.logs` key for `application.getPath()` consumers.
 */
export const LOGS_DIR = app.getPath('logs')
