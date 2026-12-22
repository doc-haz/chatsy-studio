import { execFile } from 'node:child_process'
import path from 'node:path'

import type { UpdateAsset } from '@shared/updater/contracts'

import type { UpdaterPlatformTarget } from './config'
import { UpdaterError } from './errors'

export type AuthenticodeActualStatus = 'valid' | 'not-signed' | 'invalid' | 'unavailable'
export type AuthenticodeLabel = 'valid' | 'unsigned' | 'not-verified' | 'not-applicable'

export type AuthenticodeVerifier = (filePath: string) => Promise<AuthenticodeActualStatus>

function mapPowerShellStatus(status: string): AuthenticodeActualStatus {
  if (status === 'Valid') return 'valid'
  if (status === 'NotSigned') return 'not-signed'
  return 'invalid'
}

/**
 * Verifies an Authenticode signature without elevation. Kept separate from
 * Ed25519 manifest signatures: Authenticode authenticates Windows PE files,
 * while Ed25519 authenticates the channel descriptor and update manifest.
 */
export async function defaultAuthenticodeVerifier(filePath: string): Promise<AuthenticodeActualStatus> {
  if (process.platform !== 'win32') return 'unavailable'
  const script =
    '$sig = Get-AuthenticodeSignature -LiteralPath $env:CHATSY_AUTH_FILE; [pscustomobject]@{ status = [string]$sig.Status } | ConvertTo-Json -Compress'
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      {
        env: { ...process.env, CHATSY_AUTH_FILE: path.resolve(filePath) },
        timeout: 20_000,
        windowsHide: true,
        maxBuffer: 64 * 1024
      },
      (error, stdout) => {
        if (error) {
          resolve('unavailable')
          return
        }
        try {
          const parsed = JSON.parse(stdout.trim()) as { status?: unknown }
          resolve(typeof parsed.status === 'string' ? mapPowerShellStatus(parsed.status) : 'unavailable')
        } catch {
          resolve('unavailable')
        }
      }
    )
  })
}

export function evaluateAuthenticodePolicy(input: {
  readonly channel: 'stable' | 'beta' | 'dev'
  readonly platform: UpdaterPlatformTarget['platform']
  readonly asset: UpdateAsset
  readonly actual: AuthenticodeActualStatus
}): AuthenticodeLabel {
  const { channel, platform, asset, actual } = input
  if (platform !== 'windows') return 'not-applicable'
  const declared = asset.signature
  const declaredValid = declared.type === 'authenticode' && declared.status === 'valid'
  if (declaredValid && actual !== 'valid') {
    throw new UpdaterError(
      'AUTHENTICODE_INVALID',
      'Manifest declares a valid Authenticode signature but verification failed'
    )
  }
  if (channel === 'stable') {
    if (!declaredValid || actual !== 'valid') {
      throw new UpdaterError(
        'AUTHENTICODE_INVALID',
        'Stable channel requires a valid Authenticode signature (declared and verified)'
      )
    }
    return 'valid'
  }
  if (actual === 'valid') return 'valid'
  if (actual === 'invalid') {
    throw new UpdaterError('AUTHENTICODE_INVALID', 'Authenticode verification failed with an invalid signature')
  }
  if (actual === 'not-signed') return 'unsigned'
  return 'not-verified'
}

export async function verifyExtractedExecutableAuthenticode(input: {
  readonly extractedRoot: string
  readonly platform: UpdaterPlatformTarget['platform']
  readonly channel: 'stable' | 'beta' | 'dev'
  readonly asset: UpdateAsset
  readonly verifier?: AuthenticodeVerifier
}): Promise<AuthenticodeLabel> {
  if (input.platform !== 'windows') return 'not-applicable'
  const executablePath = path.join(input.extractedRoot, 'CHATSY STUDIO.exe')
  const verifier = input.verifier ?? defaultAuthenticodeVerifier
  const actual = await verifier(executablePath)
  return evaluateAuthenticodePolicy({
    channel: input.channel,
    platform: input.platform,
    asset: input.asset,
    actual
  })
}
