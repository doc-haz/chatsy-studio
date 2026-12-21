import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { installedReleaseAnchorSchema } from '@shared/updater/contracts'
import type { AuthenticodePolicy } from '@shared/updater/types'
import type { UpdateChannel } from '@shared/updater/versions'

import {
  CHANNEL_AUTHENTICODE_POLICIES,
  PINNED_RELEASE_KEY_ROLES,
  PINNED_RELEASE_PUBLIC_KEYS,
  PINNED_ROOT_KEYS,
  REVOKED_RELEASE_KEY_IDS,
  ROOT_SIGNATURE_THRESHOLD
} from './config'
import { UpdaterError } from './errors'
import { atomicWriteFileDurable, copyFileDurable, lstatOrNull, removeTreeNoFollow } from './fs'
import helperSource from './helper/apply-update.cjs?raw'
import { getUpdaterPaths } from './paths'
import { verifyDetachedEd25519Signature } from './signature'
import { readUpdaterState } from './state'
import {
  assertKeyAuthorizedForRoleAndChannel,
  extractDelegatedReleaseAuthority,
  verifyRootPolicy,
  type KeyRoleMap
} from './trustPolicy'

export interface HelperAuthority {
  readonly publicKeys: Readonly<Record<string, string>>
  readonly revokedKeyIds: readonly string[]
  readonly keyRoles?: KeyRoleMap
  readonly rootKeys: Readonly<Record<string, string>>
  readonly rootThreshold: number
  readonly channelPolicies?: Readonly<Partial<Record<UpdateChannel, AuthenticodePolicy>>>
}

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
}

const AUTHORITY_PLACEHOLDER = "'__CHATSY_HELPER_AUTHORITY_JSON__'"

function productionHelperAuthority(): HelperAuthority {
  return {
    publicKeys: PINNED_RELEASE_PUBLIC_KEYS,
    revokedKeyIds: [...REVOKED_RELEASE_KEY_IDS],
    keyRoles: PINNED_RELEASE_KEY_ROLES,
    rootKeys: PINNED_ROOT_KEYS,
    rootThreshold: ROOT_SIGNATURE_THRESHOLD,
    channelPolicies: CHANNEL_AUTHENTICODE_POLICIES
  }
}

function normalizeAuthority(authority: HelperAuthority | undefined): HelperAuthority {
  const source = authority ?? productionHelperAuthority()
  const publicKeys: Record<string, string> = {}
  for (const [keyId, pem] of Object.entries(source.publicKeys)) {
    if (typeof keyId !== 'string' || keyId.length === 0 || keyId.length > 128) {
      throw new UpdaterError('HELPER_FAILED', 'Helper authority key id is invalid')
    }
    if (typeof pem !== 'string' || !pem.includes('BEGIN PUBLIC KEY')) {
      throw new UpdaterError('HELPER_FAILED', 'Helper authority public key must be a PEM public key')
    }
    publicKeys[keyId] = pem
  }
  const rootKeys: Record<string, string> = {}
  for (const [keyId, pem] of Object.entries(source.rootKeys)) {
    if (typeof keyId !== 'string' || keyId.length === 0 || keyId.length > 128) {
      throw new UpdaterError('HELPER_FAILED', 'Helper root authority key id is invalid')
    }
    if (typeof pem !== 'string' || !pem.includes('BEGIN PUBLIC KEY')) {
      throw new UpdaterError('HELPER_FAILED', 'Helper root authority public key must be a PEM public key')
    }
    rootKeys[keyId] = pem
  }
  const rootThreshold = Number.isInteger(source.rootThreshold) ? source.rootThreshold : ROOT_SIGNATURE_THRESHOLD
  const revokedKeyIds = [...new Set(source.revokedKeyIds.filter((id) => typeof id === 'string' && id.length > 0))]
  return {
    publicKeys,
    revokedKeyIds,
    ...(source.keyRoles ? { keyRoles: source.keyRoles } : {}),
    rootKeys,
    rootThreshold,
    ...(source.channelPolicies ? { channelPolicies: source.channelPolicies } : {})
  }
}

/**
 * Verify the running executable against a cryptographically signed
 * `installed-release.json` anchor whose signing key is delegated by the
 * threshold-signed `root-policy.json` (2-of-3 offline root keys) and bound to
 * `state.lastHealthyRelease` (ZCU-02 / ZCU-03).
 *
 * Unsigned, self-referential, or un-delegated JSON next to the helper is NEVER trusted.
 */
export function verifyInstalledReleaseAnchor(
  root: string,
  authority: HelperAuthority,
  executablePath: string = process.execPath,
  options: { readonly now?: Date } = {}
): { readonly version: string; readonly expectedExeSha256: string } {
  const paths = getUpdaterPaths(root)
  const rootPolicyStats = lstatOrNull(paths.rootPolicyFile)
  const rootPolicySigStats = lstatOrNull(paths.rootPolicySigFile)
  if (!rootPolicyStats || rootPolicyStats.isSymbolicLink() || !rootPolicyStats.isFile() || rootPolicyStats.nlink > 1) {
    throw new UpdaterError('ROOT_POLICY_INVALID', 'Signed root-policy.json is missing or unsafe')
  }
  if (
    !rootPolicySigStats ||
    rootPolicySigStats.isSymbolicLink() ||
    !rootPolicySigStats.isFile() ||
    rootPolicySigStats.nlink > 1
  ) {
    throw new UpdaterError('ROOT_POLICY_INVALID', 'root-policy.json.sig.json is missing or unsafe')
  }
  const anchorStats = lstatOrNull(paths.installedReleaseFile)
  const sigStats = lstatOrNull(paths.installedReleaseSigFile)
  if (!anchorStats || anchorStats.isSymbolicLink() || !anchorStats.isFile() || anchorStats.nlink > 1) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'Signed installed-release.json anchor is missing or unsafe')
  }
  if (!sigStats || sigStats.isSymbolicLink() || !sigStats.isFile() || sigStats.nlink > 1) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'installed-release.json.sig.json is missing or unsafe')
  }
  const stateRead = readUpdaterState(root)
  if (stateRead.status !== 'ok') {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'Anti-replay state is unavailable to bind installed-release anchor')
  }
  const verifiedRoot = verifyRootPolicy({
    policyBytes: fs.readFileSync(paths.rootPolicyFile),
    signatureBytes: fs.readFileSync(paths.rootPolicySigFile),
    pinnedRootKeys: authority.rootKeys,
    requiredThreshold: Math.max(ROOT_SIGNATURE_THRESHOLD, authority.rootThreshold),
    currentRootVersion: stateRead.state.rootVersion,
    now: options.now,
    expectedFileName: 'root-policy.json'
  })
  const delegated = extractDelegatedReleaseAuthority({
    rootPolicy: verifiedRoot.policy,
    persistedRevokedKeyIds: stateRead.state.revokedKeyIds,
    compiledRevokedKeyIds: authority.revokedKeyIds,
    now: options.now
  })
  const anchorBytes = fs.readFileSync(paths.installedReleaseFile)
  const sigBytes = fs.readFileSync(paths.installedReleaseSigFile)
  const verification = verifyDetachedEd25519Signature({
    fileBytes: anchorBytes,
    expectedFileName: 'installed-release.json',
    signatureBytes: sigBytes,
    publicKeys: delegated.publicKeys,
    revokedKeyIds: delegated.revokedKeyIds
  })
  let raw: unknown
  try {
    raw = JSON.parse(anchorBytes.toString('utf8'))
  } catch (error) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'installed-release.json is not valid JSON', { cause: error })
  }
  const parsed = installedReleaseAnchorSchema.safeParse(raw)
  if (!parsed.success) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'installed-release.json does not match anchor schema')
  }
  const anchor = parsed.data
  assertKeyAuthorizedForRoleAndChannel({
    keyId: verification.keyId,
    expectedRole: anchor.channel === 'dev' ? 'dev-internal' : 'prod-primary',
    channel: anchor.channel,
    keyRoles: delegated.keyRoles
  })
  const healthy = stateRead.state.lastHealthyRelease
  if (
    !healthy ||
    healthy.version !== anchor.version ||
    healthy.channel !== anchor.channel ||
    healthy.manifestSha256 !== anchor.manifestSha256 ||
    healthy.artifactSha256 !== anchor.artifactSha256
  ) {
    throw new UpdaterError(
      'HELPER_ANCHOR_INVALID',
      'installed-release.json anchor does not match confirmed state.lastHealthyRelease'
    )
  }
  const exeEntry = anchor.criticalFiles.find((entry) => entry.path === 'CHATSY STUDIO.exe')
  if (!exeEntry) {
    throw new UpdaterError('HELPER_ANCHOR_INVALID', 'installed-release.json anchor is missing CHATSY STUDIO.exe hash')
  }
  const actualExePath = fs.realpathSync(executablePath)
  const actualExeSha = sha256File(actualExePath)
  if (actualExeSha !== exeEntry.sha256) {
    throw new UpdaterError(
      'HELPER_ANCHOR_INVALID',
      'Running executable SHA-256 does not match the signed installed-release anchor'
    )
  }
  return { version: anchor.version, expectedExeSha256: exeEntry.sha256 }
}

/** Inject the compiled authority into the standalone helper source at bundle time. */
export function renderHelperScript(authority?: HelperAuthority): string {
  if (!helperSource.includes(AUTHORITY_PLACEHOLDER)) {
    throw new UpdaterError('HELPER_FAILED', 'Helper authority placeholder is missing')
  }
  const payload = JSON.stringify(normalizeAuthority(authority))
  return helperSource.replace(AUTHORITY_PLACEHOLDER, () => JSON.stringify(payload))
}

function sha256File(filePath: string): string {
  const hash = createHash('sha256')
  const fd = fs.openSync(filePath, 'r')
  try {
    const buffer = Buffer.allocUnsafe(1024 * 1024)
    let read: number
    while ((read = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) {
      hash.update(buffer.subarray(0, read))
    }
  } finally {
    fs.closeSync(fd)
  }
  return hash.digest('hex')
}

function helperExecutableName(): string {
  return process.platform === 'win32' ? 'chatsy-updater-helper.exe' : 'chatsy-updater-helper'
}

function assertRealDirectory(directory: string): void {
  const stats = fs.lstatSync(directory)
  if (!stats.isDirectory() || stats.isSymbolicLink()) {
    throw new UpdaterError('UNSAFE_PATH', 'Helper directory must be a real directory')
  }
}

function assertRegularUnlinkedFile(filePath: string): fs.Stats {
  const stats = lstatOrNull(filePath)
  if (!stats) throw new UpdaterError('HELPER_FAILED', `Helper file is missing: ${path.basename(filePath)}`)
  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw new UpdaterError('HELPER_FAILED', `Helper file is not a regular file: ${path.basename(filePath)}`)
  }
  if (typeof stats.nlink === 'number' && stats.nlink > 1) {
    throw new UpdaterError('HELPER_FAILED', `Helper file has unauthorized hardlinks: ${path.basename(filePath)}`)
  }
  return stats
}

/**
 * Materialize the helper script and a verified copy of the running executable
 * outside the replaced application tree. Existing files are authenticated by
 * SHA-256, never by size; symlinks, hardlinks and tampered copies are replaced
 * or rejected and the final bundle is verified after writing.
 */
export function writeHelperBundle(
  root: string,
  options: { readonly authority?: HelperAuthority; readonly now?: Date } = {}
): HelperBundle {
  const paths = getUpdaterPaths(root)
  const helperDir = paths.helperDir
  fs.mkdirSync(paths.updatesDir, { recursive: true })
  fs.mkdirSync(helperDir, { recursive: true })
  assertRealDirectory(paths.updatesDir)
  assertRealDirectory(helperDir)

  const authority = normalizeAuthority(options.authority)
  // ZCU-02/ZCU-03: ALWAYS verify the signed installed-release anchor delegated
  // by the 2-of-3 root policy before materializing the helper bundle.
  const anchor = verifyInstalledReleaseAnchor(root, authority, process.execPath, { now: options.now })
  const renderedScript = renderHelperScript(authority)
  const scriptSha256 = createHash('sha256').update(renderedScript, 'utf8').digest('hex')
  const helperScript = path.join(helperDir, 'apply-update.cjs')
  const existingScript = lstatOrNull(helperScript)
  if (existingScript && (existingScript.isSymbolicLink() || !existingScript.isFile())) {
    removeTreeNoFollow(helperScript)
  }
  atomicWriteFileDurable(helperScript, renderedScript, 0o600)
  const writtenScript = assertRegularUnlinkedFile(helperScript)
  if (sha256File(helperScript) !== scriptSha256) {
    throw new UpdaterError('HELPER_FAILED', 'Helper script failed post-write integrity verification')
  }
  void writtenScript

  const helperExe = path.join(helperDir, helperExecutableName())
  const sourceExe = fs.realpathSync(process.execPath)
  const sourceStats = fs.statSync(sourceExe)
  if (!sourceStats.isFile()) throw new UpdaterError('HELPER_FAILED', 'Running executable is not a regular file')
  const sourceSha256 = anchor.expectedExeSha256
  let existing = lstatOrNull(helperExe)
  let needsCopy = true
  if (existing && !existing.isSymbolicLink() && existing.isFile() && existing.nlink === 1) {
    if (existing.size === sourceStats.size && existing.size > 0 && sha256File(helperExe) === sourceSha256) {
      needsCopy = false
    }
  }
  if (needsCopy) {
    if (existing) {
      if (existing.isDirectory() && !existing.isSymbolicLink()) {
        removeTreeNoFollow(helperExe)
      } else {
        fs.rmSync(helperExe, { force: true })
      }
      existing = null
    }
    copyFileDurable(sourceExe, helperExe, process.platform === 'win32' ? undefined : 0o755)
  }
  const destStats = assertRegularUnlinkedFile(helperExe)
  if (destStats.size !== sourceStats.size || sha256File(helperExe) !== sourceSha256) {
    throw new UpdaterError('HELPER_FAILED', 'Helper executable failed SHA-256 verification against the signed anchor')
  }
  return { helperDir, helperExe, helperScript }
}

/** Recompute helper identity immediately before spawning; never trust size alone. */
export function verifyHelperBundle(
  root: string,
  options: { readonly authority?: HelperAuthority; readonly now?: Date } = {}
): HelperBundle {
  const paths = getUpdaterPaths(root)
  const helperDir = paths.helperDir
  assertRealDirectory(paths.updatesDir)
  assertRealDirectory(helperDir)
  const authority = normalizeAuthority(options.authority)
  // ZCU-02/ZCU-03: ALWAYS verify the signed installed-release anchor before spawn.
  const anchor = verifyInstalledReleaseAnchor(root, authority, process.execPath, { now: options.now })
  const renderedScript = renderHelperScript(authority)
  const expectedScriptSha = createHash('sha256').update(renderedScript, 'utf8').digest('hex')
  const expectedExeSha = anchor.expectedExeSha256
  const helperScript = path.join(helperDir, 'apply-update.cjs')
  const helperExe = path.join(helperDir, helperExecutableName())
  assertRegularUnlinkedFile(helperScript)
  assertRegularUnlinkedFile(helperExe)
  if (sha256File(helperScript) !== expectedScriptSha) {
    throw new UpdaterError('HELPER_FAILED', 'Helper script was substituted or modified')
  }
  if (sha256File(helperExe) !== expectedExeSha) {
    throw new UpdaterError('HELPER_FAILED', 'Helper executable was substituted or modified')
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
  return args
}

export function spawnUpdaterHelper(
  root: string,
  options: SpawnHelperOptions & { readonly authority?: HelperAuthority }
): ChildProcess {
  const authority = options.authority
  const bundle = writeHelperBundle(root, { authority })
  verifyHelperBundle(root, { authority })
  const args = buildHelperArguments(root, bundle, options)
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1'
  }
  // Never forward updater/test control variables into the helper process.
  const updaterEnvPattern = /^CHATSY_[A-Z0-9_]*UPDATER_/
  for (const key of Object.keys(env)) {
    if (updaterEnvPattern.test(key)) delete env[key]
  }
  return spawn(bundle.helperExe, args, {
    cwd: bundle.helperDir,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    env
  })
}

export function spawnUpdaterHelperDetached(
  root: string,
  options: SpawnHelperOptions & { readonly authority?: HelperAuthority }
): void {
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
