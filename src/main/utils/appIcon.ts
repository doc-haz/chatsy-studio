import { nativeImage } from 'electron'

import { isLinux } from '@main/core/platform'

import iconPath from '../../../build/icon.png?asset'

export function getLinuxWindowIcon(): Electron.NativeImage | undefined {
  try {
    if (!isLinux) return undefined
    return nativeImage.createFromPath(iconPath)
  } catch {
    return undefined
  }
}
