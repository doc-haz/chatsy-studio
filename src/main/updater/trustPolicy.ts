import { createHash, createPublicKey, verify, type KeyObject } from 'node:crypto'

import {
  multiSignatureEnvelopeSchema,
  rootPolicySchema,
  type ReleaseKeyRole,
  type RootPolicy,
  type UpdateAsset
} from '@shared/updater/contracts'
import type { AuthenticodePolicy } from '@shared/updater/types'
import type { UpdateChannel } from '@shared/updater/versions'

import { UpdaterError } from './errors'

/**
 * Distinct real-world observations from Windows Authenticode verification.
 * `invalid` and `unavailable` MUST NEVER be mapped to `unsigned` (ZCU-01).
 */
export type AuthenticodeObservation = 'valid' | 'unsigned' | 'invalid' | 'unavailable'
export type AuthenticodeDisplayLabel = 'valid' | 'unsigned' | 'not-verified' | 'not-applicable'

export interface WindowsAuthenticodeDecisionInput {
  readonly channel: UpdateChannel
  readonly platform: 'windows' | 'linux'
  readonly policy: AuthenticodePolicy
  readonly asset: UpdateAsset
  readonly actual: AuthenticodeObservation
  readonly isV2Manifest?: boolean
}

/**
 * Normative decision table for Windows Authenticode vs compiled policy
 * (DIESEL_UPDATER_TRUST_MODEL.md §4.2, ZCU-01).
 *
 * The policy is ALWAYS supplied from a compiled constant in app/helper —
 * never from a manifest, descriptor, asset, URL, or environment variable.
 */
export function evaluateWindowsAuthenticodePolicy(input: WindowsAuthenticodeDecisionInput): AuthenticodeDisplayLabel {
  const { channel, platform, policy, asset, actual, isV2Manifest } = input
  if (platform !== 'windows') return 'not-applicable'

  // Reject `invalid` and `unavailable` unconditionally under every policy/channel.
  if (actual === 'invalid') {
    throw new UpdaterError('AUTHENTICODE_INVALID', 'Authenticode signature verification reported an invalid signature')
  }
  if (actual === 'unavailable') {
    throw new UpdaterError(
      'AUTHENTICODE_INVALID',
      'Authenticode verification is unavailable; refusing to treat unknown state as unsigned'
    )
  }

  // `signature.type: "none"` is ALWAYS forbidden on Stable and on v2 releases.
  if (asset.signature.type === 'none' && (channel === 'stable' || isV2Manifest)) {
    throw new UpdaterError(
      'AUTHENTICODE_INVALID',
      'Release signature type "none" is forbidden; signed release verification is required'
    )
  }

  // Determine the signer's declared Authenticode status.
  const declaredStatus: 'valid' | 'unsigned' | 'other' =
    asset.signature.type === 'ed25519-artifact'
      ? (asset.signature.authenticodeStatus ?? 'other')
      : asset.signature.type === 'authenticode' && asset.signature.status === 'valid'
        ? 'valid'
        : asset.signature.status === 'unsigned'
          ? 'unsigned'
          : 'other'

  if (declaredStatus === 'other') {
    throw new UpdaterError('AUTHENTICODE_INVALID', 'Manifest does not declare a valid Authenticode status')
  }

  // Inconsistent declarations are always rejected (never lie or silently downgrade).
  if (declaredStatus === 'valid' && actual !== 'valid') {
    throw new UpdaterError(
      'AUTHENTICODE_INVALID',
      'Manifest declares a valid Authenticode signature but actual verification did not return Valid'
    )
  }
  if (declaredStatus === 'unsigned' && actual === 'valid') {
    throw new UpdaterError(
      'AUTHENTICODE_INVALID',
      'Manifest declares Authenticode unsigned but the binary actually carries a Valid signature'
    )
  }

  if (channel === 'stable') {
    if (policy === 'require-valid-authenticode') {
      if (declaredStatus !== 'valid' || actual !== 'valid') {
        throw new UpdaterError(
          'AUTHENTICODE_INVALID',
          'Stable channel under require-valid-authenticode policy requires a Valid Authenticode signature'
        )
      }
      return 'valid'
    }
    // Compiled policy: `ed25519-only-stable-v1`.
    // Accepts `unsigned` ONLY when Ed25519 artifact signing is declared (verified separately).
    if (asset.signature.type !== 'ed25519-artifact') {
      if (declaredStatus === 'valid' && actual === 'valid') return 'valid'
      throw new UpdaterError(
        'AUTHENTICODE_INVALID',
        'Stable channel under ed25519-only-stable-v1 requires signature.type "ed25519-artifact"'
      )
    }
    return actual === 'valid' ? 'valid' : 'unsigned'
  }

  // Beta/Dev channels: explicit per-channel policy; `invalid`/`unavailable` already rejected above.
  if (policy === 'require-valid-authenticode' && (declaredStatus !== 'valid' || actual !== 'valid')) {
    throw new UpdaterError(
      'AUTHENTICODE_INVALID',
      `Channel ${channel} under require-valid-authenticode requires a Valid Authenticode signature`
    )
  }
  return actual === 'valid' ? 'valid' : 'unsigned'
}

export interface KeyRoleMap {
  readonly [keyId: string]: {
    readonly role: ReleaseKeyRole
    readonly channels: readonly UpdateChannel[]
  }
}

/**
 * Enforce key role and channel authorization from compiled/root-delegated maps.
 * Self-declared roles inside a `.sig.json` envelope are never trusted (ZCU-02).
 */
export function assertKeyAuthorizedForRoleAndChannel(input: {
  readonly keyId: string
  readonly expectedRole: ReleaseKeyRole
  readonly channel?: UpdateChannel
  readonly keyRoles?: KeyRoleMap
}): void {
  if (!input.keyRoles) return
  const entry = input.keyRoles[input.keyId]
  if (!entry) {
    throw new UpdaterError('SIGNATURE_ROLE_INVALID', `Signing key ${input.keyId} has no authorized role mapping`)
  }
  if (entry.role !== input.expectedRole) {
    throw new UpdaterError(
      'SIGNATURE_ROLE_INVALID',
      `Signing key ${input.keyId} has role "${entry.role}", expected "${input.expectedRole}"`
    )
  }
  if (input.channel && !entry.channels.includes(input.channel)) {
    throw new UpdaterError(
      'SIGNATURE_ROLE_INVALID',
      `Signing key ${input.keyId} is not authorized for channel "${input.channel}"`
    )
  }
}

function parseEd25519PublicKey(
  pem: string,
  keyId: string,
  errorCode: 'ROOT_POLICY_INVALID' | 'SIGNATURE_KEY_UNKNOWN'
): KeyObject {
  let key: KeyObject
  try {
    key = createPublicKey(pem)
  } catch (error) {
    throw new UpdaterError(errorCode, `Invalid public key PEM for ${keyId}`, { cause: error })
  }
  if (key.asymmetricKeyType !== 'ed25519') {
    throw new UpdaterError(errorCode, `Key ${keyId} is not Ed25519`)
  }
  return key
}

export interface VerifiedRootPolicy {
  readonly policy: RootPolicy
  readonly validSignerKeyIds: readonly string[]
  readonly sha256: string
}

/**
 * Verify a threshold-signed offline root policy (default 2-of-3 distinct root keys).
 * Enforces monotonic `rootVersion`, expiration, `minimumRootVersion`, and distinct
 * valid Ed25519 signatures from `pinnedRootKeys` (ZCU-02).
 */
export function verifyRootPolicy(input: {
  readonly policyBytes: Buffer
  readonly signatureBytes: Buffer
  readonly pinnedRootKeys: Readonly<Record<string, string>>
  readonly requiredThreshold: number
  readonly currentRootVersion?: number
  readonly now?: Date
  readonly expectedFileName?: string
}): VerifiedRootPolicy {
  const expectedFile = input.expectedFileName ?? 'chatsy-root-policy.json'
  const rootKeyIds = Object.keys(input.pinnedRootKeys)
  if (input.requiredThreshold < 2) {
    throw new UpdaterError('ROOT_THRESHOLD_UNMET', 'Root policy threshold must be at least 2 independent keys')
  }
  if (rootKeyIds.length < input.requiredThreshold) {
    throw new UpdaterError(
      'ROOT_THRESHOLD_UNMET',
      `Only ${rootKeyIds.length} pinned root keys configured; threshold requires ${input.requiredThreshold}`
    )
  }

  let rawEnvelope: unknown
  try {
    rawEnvelope = JSON.parse(input.signatureBytes.toString('utf8'))
  } catch (error) {
    throw new UpdaterError('ROOT_POLICY_INVALID', 'Root policy signature envelope is not valid JSON', { cause: error })
  }
  const envParsed = multiSignatureEnvelopeSchema.safeParse(rawEnvelope)
  if (!envParsed.success) {
    throw new UpdaterError('ROOT_POLICY_INVALID', 'Root policy signature envelope does not match schema')
  }
  const envelope = envParsed.data
  if (envelope.file !== expectedFile) {
    throw new UpdaterError('ROOT_POLICY_INVALID', `Root policy envelope file mismatch: ${envelope.file}`)
  }
  const policySha256 = createHash('sha256').update(input.policyBytes).digest('hex')
  if (envelope.sha256 !== policySha256) {
    throw new UpdaterError('ROOT_POLICY_INVALID', 'Root policy sha256 does not match signed bytes')
  }

  const validSigners = new Set<string>()
  for (const sig of envelope.signatures) {
    const pem = input.pinnedRootKeys[sig.keyId]
    if (!pem) continue
    const key = parseEd25519PublicKey(pem, sig.keyId, 'ROOT_POLICY_INVALID')
    const sigBuf = Buffer.from(sig.signature, 'base64')
    if (sigBuf.length !== 64) continue
    try {
      if (verify(null, input.policyBytes, key, sigBuf)) {
        validSigners.add(sig.keyId)
      }
    } catch {
      // Invalid signature entry does not count toward threshold.
    }
  }
  if (validSigners.size < input.requiredThreshold) {
    throw new UpdaterError(
      'ROOT_THRESHOLD_UNMET',
      `Root policy has ${validSigners.size} valid distinct root signatures; requires ${input.requiredThreshold}`
    )
  }

  let rawPolicy: unknown
  try {
    rawPolicy = JSON.parse(input.policyBytes.toString('utf8'))
  } catch (error) {
    throw new UpdaterError('ROOT_POLICY_INVALID', 'Root policy is not valid JSON', { cause: error })
  }
  const parsed = rootPolicySchema.safeParse(rawPolicy)
  if (!parsed.success) {
    throw new UpdaterError('ROOT_POLICY_INVALID', 'Root policy does not match schema v1')
  }
  const policy = parsed.data
  if (policy.threshold < input.requiredThreshold) {
    throw new UpdaterError(
      'ROOT_THRESHOLD_UNMET',
      `Root policy declares threshold ${policy.threshold}, below required ${input.requiredThreshold}`
    )
  }
  if (validSigners.size < policy.threshold) {
    throw new UpdaterError(
      'ROOT_THRESHOLD_UNMET',
      `Root policy requires ${policy.threshold} valid signatures, found ${validSigners.size}`
    )
  }

  const nowMs = (input.now ?? new Date()).getTime()
  if (Date.parse(policy.expires) < nowMs) {
    throw new UpdaterError('METADATA_EXPIRED', 'Root policy metadata has expired')
  }
  if (input.currentRootVersion !== undefined && policy.rootVersion < input.currentRootVersion) {
    throw new UpdaterError(
      'ROOT_POLICY_INVALID',
      `Root policy version ${policy.rootVersion} is older than accepted ${input.currentRootVersion}`
    )
  }
  if (input.currentRootVersion !== undefined && input.currentRootVersion < policy.minimumRootVersion) {
    throw new UpdaterError(
      'ROOT_POLICY_INVALID',
      `Current root version ${input.currentRootVersion} is below minimumRootVersion ${policy.minimumRootVersion}`
    )
  }

  return {
    policy,
    validSignerKeyIds: [...validSigners].sort(),
    sha256: policySha256
  }
}

/**
 * Merge persistent revocations so a primary-signed descriptor can NEVER erase
 * or suppress a root-signed or compiled revocation (ZCU-02).
 */
export function mergePersistentRevocations(input: {
  readonly compiledRevokedKeyIds: Iterable<string>
  readonly persistedRevokedKeyIds?: Iterable<string>
  readonly rootPolicyRevokedKeyIds?: Iterable<string>
}): ReadonlySet<string> {
  const merged = new Set<string>()
  for (const id of input.compiledRevokedKeyIds) merged.add(id)
  if (input.persistedRevokedKeyIds) {
    for (const id of input.persistedRevokedKeyIds) merged.add(id)
  }
  if (input.rootPolicyRevokedKeyIds) {
    for (const id of input.rootPolicyRevokedKeyIds) merged.add(id)
  }
  return merged
}

export function mergePersistentRevokedVersions(input: {
  readonly persisted?: Iterable<string>
  readonly rootPolicy?: Iterable<string>
  readonly descriptor?: Iterable<string>
}): ReadonlySet<string> {
  const merged = new Set<string>()
  if (input.persisted) for (const v of input.persisted) merged.add(v)
  if (input.rootPolicy) for (const v of input.rootPolicy) merged.add(v)
  if (input.descriptor) for (const v of input.descriptor) merged.add(v)
  return merged
}

/**
 * Build delegated release keys + role map from a verified root policy, excluding
 * any key that is revoked or expired.
 */
export function extractDelegatedReleaseAuthority(input: {
  readonly rootPolicy: RootPolicy
  readonly persistedRevokedKeyIds?: Iterable<string>
  readonly compiledRevokedKeyIds: Iterable<string>
  readonly now?: Date
}): {
  readonly publicKeys: Record<string, string>
  readonly keyRoles: Record<string, { role: ReleaseKeyRole; channels: readonly UpdateChannel[] }>
  readonly revokedKeyIds: ReadonlySet<string>
} {
  const revokedKeyIds = mergePersistentRevocations({
    compiledRevokedKeyIds: input.compiledRevokedKeyIds,
    persistedRevokedKeyIds: input.persistedRevokedKeyIds,
    rootPolicyRevokedKeyIds: input.rootPolicy.revokedKeyIds
  })
  const nowMs = (input.now ?? new Date()).getTime()
  const publicKeys: Record<string, string> = {}
  const keyRoles: Record<string, { role: ReleaseKeyRole; channels: readonly UpdateChannel[] }> = {}
  for (const entry of input.rootPolicy.keys) {
    if (entry.role === 'root-recovery') continue
    if (revokedKeyIds.has(entry.keyId)) continue
    if (entry.expiresAt && Date.parse(entry.expiresAt) < nowMs) continue
    publicKeys[entry.keyId] = entry.publicKeyPem
    keyRoles[entry.keyId] = { role: entry.role, channels: entry.channels }
  }
  return { publicKeys, keyRoles, revokedKeyIds }
}
