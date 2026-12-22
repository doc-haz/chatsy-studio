import fs from 'node:fs'
import path from 'node:path'

import { dialog } from 'electron'

import { PORTABLE_LAYOUT_ERROR, PORTABLE_PATHS } from '@main/core/paths/constants'

/** Fail early instead of letting a write fail halfway through a session. */
export const MIN_PORTABLE_FREE_BYTES = 64 * 1024 * 1024

export class PortableStorageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PortableStorageError'
  }
}

export interface PortableStorageCheck {
  readonly root: string
  readonly freeBytes: number | null
}

function checkDirectories(): void {
  if (PORTABLE_LAYOUT_ERROR) {
    throw new PortableStorageError(`No se pudo preparar la estructura portable: ${PORTABLE_LAYOUT_ERROR.message}`)
  }
  if (!PORTABLE_PATHS) return

  for (const directory of [
    PORTABLE_PATHS.dataRoot,
    PORTABLE_PATHS.userData,
    PORTABLE_PATHS.home,
    PORTABLE_PATHS.config,
    PORTABLE_PATHS.credentials,
    PORTABLE_PATHS.logs,
    PORTABLE_PATHS.temp,
    PORTABLE_PATHS.backups,
    PORTABLE_PATHS.crashDumps
  ]) {
    try {
      const stat = fs.statSync(directory)
      if (!stat.isDirectory()) {
        throw new PortableStorageError(`La ruta portable no es un directorio: ${directory}`)
      }
      fs.accessSync(directory, fs.constants.R_OK | fs.constants.W_OK)
    } catch (error) {
      if (error instanceof PortableStorageError) throw error
      throw new PortableStorageError(`La carpeta portable no es legible/escribible: ${directory}`)
    }
  }

  try {
    const probe = path.join(PORTABLE_PATHS.temp, `.write-probe-${process.pid}`)
    fs.writeFileSync(probe, 'ok')
    fs.rmSync(probe, { force: true })
  } catch (error) {
    throw new PortableStorageError(
      `No se puede escribir en la carpeta portable (${PORTABLE_PATHS.dataRoot}): ${error instanceof Error ? error.message : String(error)}`
    )
  }
}

function checkFreeSpace(): number | null {
  if (!PORTABLE_PATHS) return null
  if (typeof fs.statfsSync !== 'function') return null
  try {
    const stats = fs.statfsSync(PORTABLE_PATHS.dataRoot)
    const freeBytes = Number(stats.bavail) * Number(stats.bsize)
    if (!Number.isFinite(freeBytes)) return null
    if (freeBytes < MIN_PORTABLE_FREE_BYTES) {
      throw new PortableStorageError(
        `Espacio libre insuficiente en el almacenamiento portable: ${Math.floor(freeBytes / 1024 / 1024)} MB disponibles; se requieren al menos ${Math.floor(MIN_PORTABLE_FREE_BYTES / 1024 / 1024)} MB.`
      )
    }
    return freeBytes
  } catch (error) {
    if (error instanceof PortableStorageError) throw error
    // statfs is advisory; directory/write-probe checks above remain mandatory.
    return null
  }
}

export function assertPortableStorageReady(): PortableStorageCheck | null {
  if (!PORTABLE_PATHS && !PORTABLE_LAYOUT_ERROR) return null
  checkDirectories()
  const freeBytes = checkFreeSpace()
  return PORTABLE_PATHS ? { root: PORTABLE_PATHS.root, freeBytes } : null
}

export function showPortableStorageFatalError(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error)
  dialog.showErrorBox(
    'CHATSY STUDIO — Almacenamiento portable',
    `${message}\n\nCHATSY STUDIO no modificó datos personales. Verifica que la carpeta portable sea escribible, que el dispositivo tenga espacio libre y vuelve a abrir la aplicación.`
  )
}
