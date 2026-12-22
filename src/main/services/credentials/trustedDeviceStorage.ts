import { safeStorage } from 'electron'

import { CredentialVaultError } from './vaultCore'

export type TrustedDeviceUnavailableReason = 'unavailable' | 'insecure_backend' | 'unsupported_platform' | 'not_ready'

export interface OsSecretProtectorStatus {
  readonly available: boolean
  readonly backend?: string
  readonly reason?: TrustedDeviceUnavailableReason
}

/**
 * Minimal abstraction over the OS-protected storage used for trusted-device
 * authorizations. Implementations must never fall back to plaintext or a
 * hardcoded key when the OS key store is unavailable.
 */
export interface OsSecretProtector {
  status(): OsSecretProtectorStatus
  protect(plain: Buffer): Buffer
  unprotect(protectedData: Buffer): Buffer
}

const SUPPORTED_PLATFORMS = new Set<NodeJS.Platform>(['win32', 'darwin', 'linux'])

/**
 * Pure availability policy. Windows uses DPAPI through Electron safeStorage;
 * macOS uses Keychain. On Linux only a recognised Secret Service/KWallet
 * backend is accepted — `basic_text` and `unknown` fail closed.
 */
export function resolveTrustedDeviceStorageStatus(
  platform: NodeJS.Platform,
  encryptionAvailable: boolean,
  linuxBackend?: string
): OsSecretProtectorStatus {
  if (!SUPPORTED_PLATFORMS.has(platform)) {
    return { available: false, reason: 'unsupported_platform' }
  }
  if (!encryptionAvailable) {
    return { available: false, reason: 'unavailable' }
  }
  if (platform === 'linux') {
    if (!linuxBackend || linuxBackend === 'unknown') {
      return { available: false, backend: linuxBackend, reason: 'not_ready' }
    }
    if (linuxBackend === 'basic_text') {
      return { available: false, backend: linuxBackend, reason: 'insecure_backend' }
    }
    if (!['gnome_libsecret', 'kwallet', 'kwallet5', 'kwallet6'].includes(linuxBackend)) {
      return { available: false, backend: linuxBackend, reason: 'insecure_backend' }
    }
    return { available: true, backend: linuxBackend }
  }
  return { available: true, backend: platform === 'win32' ? 'dpapi' : 'keychain' }
}

function hasSafeStorageMethods(): boolean {
  return (
    typeof safeStorage?.isEncryptionAvailable === 'function' &&
    typeof safeStorage.encryptString === 'function' &&
    typeof safeStorage.decryptString === 'function'
  )
}

function linuxCipherProtected(cipher: Buffer): boolean {
  // Electron prefixes keyring-encrypted blobs with `v11`; `v10` is the
  // hardcoded-key fallback and must never be accepted as OS-protected.
  return cipher.length >= 3 && cipher.subarray(0, 3).equals(Buffer.from('v11'))
}

export function createElectronSecretProtector(): OsSecretProtector {
  return {
    status(): OsSecretProtectorStatus {
      try {
        if (!hasSafeStorageMethods()) return { available: false, reason: 'unavailable' }
        const platform = process.platform
        const encryptionAvailable = safeStorage.isEncryptionAvailable()
        const backend =
          platform === 'linux' && typeof safeStorage.getSelectedStorageBackend === 'function'
            ? safeStorage.getSelectedStorageBackend()
            : undefined
        return resolveTrustedDeviceStorageStatus(platform, encryptionAvailable, backend)
      } catch {
        return { available: false, reason: 'unavailable' }
      }
    },

    protect(plain: Buffer): Buffer {
      const current = this.status()
      if (!current.available) {
        throw new CredentialVaultError(
          'TRUSTED_DEVICE_UNAVAILABLE',
          'El almacenamiento protegido del sistema operativo no está disponible en este equipo'
        )
      }
      try {
        const cipher = safeStorage.encryptString(plain.toString('base64'))
        if (!Buffer.isBuffer(cipher) || cipher.length === 0) {
          throw new CredentialVaultError(
            'TRUSTED_DEVICE_PERSISTENCE_FAILED',
            'No se pudo guardar la autorización en el almacenamiento del sistema operativo'
          )
        }
        if (process.platform === 'linux' && !linuxCipherProtected(cipher)) {
          throw new CredentialVaultError(
            'TRUSTED_DEVICE_UNAVAILABLE',
            'El almacén de secretos del sistema no ofrece cifrado protegido verificable'
          )
        }
        return cipher
      } catch (error) {
        if (error instanceof CredentialVaultError) throw error
        throw new CredentialVaultError(
          'TRUSTED_DEVICE_PERSISTENCE_FAILED',
          'No se pudo guardar la autorización en el almacenamiento del sistema operativo'
        )
      }
    },

    unprotect(protectedData: Buffer): Buffer {
      const current = this.status()
      if (!current.available) {
        throw new CredentialVaultError(
          'TRUSTED_DEVICE_UNAVAILABLE',
          'El almacenamiento protegido del sistema operativo no está disponible en este equipo'
        )
      }
      if (process.platform === 'linux' && !linuxCipherProtected(protectedData)) {
        throw new CredentialVaultError(
          'TRUSTED_DEVICE_INVALID',
          'La autorización local no es válida en este usuario o equipo'
        )
      }
      try {
        return Buffer.from(safeStorage.decryptString(protectedData), 'base64')
      } catch {
        throw new CredentialVaultError(
          'TRUSTED_DEVICE_INVALID',
          'La autorización local no es válida en este usuario o equipo'
        )
      }
    }
  }
}
