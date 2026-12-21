import { execFile } from 'node:child_process'
import path from 'node:path'

import type { UpdateAsset } from '@shared/updater/contracts'
import type { AuthenticodePolicy } from '@shared/updater/types'
import type { UpdateChannel } from '@shared/updater/versions'

import { CHANNEL_AUTHENTICODE_POLICIES, type UpdaterPlatformTarget } from './config'
import {
  evaluateWindowsAuthenticodePolicy,
  type AuthenticodeDisplayLabel,
  type AuthenticodeObservation
} from './trustPolicy'

export type AuthenticodeActualStatus = 'valid' | 'not-signed' | 'unsigned' | 'invalid' | 'unavailable'
export type AuthenticodeLabel = AuthenticodeDisplayLabel

export type AuthenticodeVerifier = (filePath: string) => Promise<AuthenticodeActualStatus>

function mapPowerShellStatus(status: string): AuthenticodeObservation {
  if (status === 'Valid') return 'valid'
  if (status === 'NotSigned') return 'unsigned'
  return 'invalid'
}

export function normalizeAuthenticodeObservation(status: AuthenticodeActualStatus): AuthenticodeObservation {
  if (status === 'valid') return 'valid'
  if (status === 'not-signed' || status === 'unsigned') return 'unsigned'
  if (status === 'invalid') return 'invalid'
  return 'unavailable'
}

/**
 * Verifies an Authenticode signature without elevation. Kept separate from
 * Ed25519 release signatures: Authenticode authenticates Windows PE files
 * to the OS, while Ed25519 authenticates descriptors, manifests, and ZIPs.
 * Never maps `invalid` or `unavailable` to `unsigned` (ZCU-01).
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
  readonly channel: UpdateChannel
  readonly platform: UpdaterPlatformTarget['platform']
  readonly asset: UpdateAsset
  readonly actual: AuthenticodeActualStatus
  readonly policy?: AuthenticodePolicy
  readonly isV2Manifest?: boolean
}): AuthenticodeLabel {
  const policy = input.policy ?? CHANNEL_AUTHENTICODE_POLICIES[input.channel]
  return evaluateWindowsAuthenticodePolicy({
    channel: input.channel,
    platform: input.platform,
    policy,
    asset: input.asset,
    actual: normalizeAuthenticodeObservation(input.actual),
    isV2Manifest: input.isV2Manifest
  })
}

export async function verifyExtractedExecutableAuthenticode(input: {
  readonly extractedRoot: string
  readonly platform: UpdaterPlatformTarget['platform']
  readonly channel: UpdateChannel
  readonly asset: UpdateAsset
  readonly policy?: AuthenticodePolicy
  readonly isV2Manifest?: boolean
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
    actual,
    policy: input.policy,
    isV2Manifest: input.isV2Manifest
  })
}
