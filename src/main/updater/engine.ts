import path from 'node:path'

import {
  DEFAULT_UPDATER_SETTINGS,
  type NativeUpdaterProgress,
  type NativeUpdaterReleaseSummary,
  type NativeUpdaterState,
  type UpdaterSettingsRecord,
  type UpdaterTransactionRecord
} from '@shared/updater/types'
import type { UpdateChannel } from '@shared/updater/versions'

import {
  computeExtractedTreeUsage,
  extractTarGzSafely,
  extractZipSafely,
  inspectZipArchive,
  validateExtractedPackage,
  verifyExtractedTreeMatchesZip
} from './archive'
import type { AuthenticodeVerifier } from './authenticode'
import { verifyExtractedExecutableAuthenticode } from './authenticode'
import {
  ROOT_SIGNATURE_THRESHOLD,
  resolveChannelAuthenticodePolicy,
  resolvePlatformTarget,
  resolveUpdaterFeedConfig,
  type UpdaterFeedConfig,
  type UpdaterPlatformTarget
} from './config'
import { UpdaterError, isUpdaterError, toErrorPayload, toUpdaterError, type UpdaterErrorCode } from './errors'
import {
  checkForUpdate,
  verifyArtifactFile,
  verifyArtifactSignature,
  verifyCandidateInstalledAnchor,
  verifyChecksumsSignature,
  verifyCriticalFiles,
  type UpdateCandidate,
  type VerifiedRootPolicyBundle
} from './feed'
import {
  atomicWriteFileDurable,
  ensureSafeDirectory,
  getFreeBytes,
  hashBufferHex,
  listRegularFilesNoFollow,
  removeTreeNoFollow,
  validateRelativePath
} from './fs'
import type { HelperAuthority } from './helper'
import { readChecksumInventory } from './inventory'
import { createTransactionRecord, readTransaction, updateTransaction, writeTransaction } from './journal'
import { UpdaterHttpClient, type DownloadProgress } from './network'
import { getUpdaterPaths, transactionRollbackDir, transactionStagingDir } from './paths'
import {
  assertEnoughSpace,
  assertSameVolume,
  detectPendingDataMigrations,
  measureBackupSourceBytes,
  measureAppInventoryBytes,
  planUpdateSpace
} from './plan'
import { loadUpdaterSettings, saveUpdaterSettings } from './settings'
import {
  assertCandidateAgainstState,
  assertClockNotRolledBack,
  assertDescriptorFreshnessAndSequence,
  recordChannelSequenceAndClock,
  recordRootPolicyState,
  requireUpdaterState
} from './state'
import { extractDelegatedReleaseAuthority, verifyRootPolicy } from './trustPolicy'
import fs from './updaterFs'

export interface PortableUpdaterEngineOptions {
  readonly root: string
  readonly currentVersion: string
  readonly enabled: boolean
  readonly platform?: NodeJS.Platform
  readonly arch?: string
  readonly feedConfigProvider?: () => UpdaterFeedConfig
  readonly http?: UpdaterHttpClient
  readonly authenticodeVerifier?: AuthenticodeVerifier
  readonly helperBytesEstimate?: number
  readonly requireFullPortableLayout?: boolean
  readonly freeBytesProvider?: () => number | null
  readonly prepareHelperBundle?: (root: string, transactionId: string, authority: HelperAuthority) => void
  readonly onStateChange?: (state: NativeUpdaterState) => void
  readonly onProgress?: (progress: NativeUpdaterProgress) => void
  readonly now?: () => Date
  readonly maxDownloadBytes?: number
}

type EngineStatus = NativeUpdaterState['phase']

export class PortableUpdaterEngine {
  private readonly root: string
  private readonly currentVersion: string
  private readonly enabled: boolean
  private readonly target: UpdaterPlatformTarget
  private readonly http: UpdaterHttpClient
  private readonly now: () => Date
  private readonly platform: NodeJS.Platform
  private readonly authenticodeVerifier?: AuthenticodeVerifier
  private settings: UpdaterSettingsRecord = DEFAULT_UPDATER_SETTINGS
  private status: EngineStatus = 'idle'
  private candidate: UpdateCandidate | null = null
  private candidateAuthority: HelperAuthority | null = null
  private releaseSummary: NativeUpdaterReleaseSummary | null = null
  private lastError: { code: string; message: string } | null = null
  private lastCheckedAt: string | null = null
  private downloadProgress: NativeUpdaterProgress | null = null
  private activeAbortController: AbortController | null = null
  private activeDownloadTransactionId: string | null = null

  constructor(private readonly options: PortableUpdaterEngineOptions) {
    this.root = path.resolve(options.root)
    this.currentVersion = options.currentVersion
    this.enabled = options.enabled
    this.now = options.now ?? (() => new Date())
    this.platform = options.platform ?? process.platform
    this.target = resolvePlatformTarget(this.platform, options.arch ?? process.arch)
    this.http = options.http ?? new UpdaterHttpClient()
    this.authenticodeVerifier = options.authenticodeVerifier
    try {
      this.settings = loadUpdaterSettings(this.root)
    } catch (error) {
      this.settings = { ...DEFAULT_UPDATER_SETTINGS }
      this.lastError = toErrorPayload(error)
    }
  }

  private feedConfig(): UpdaterFeedConfig {
    if (this.options.feedConfigProvider) return this.options.feedConfigProvider()
    return resolveUpdaterFeedConfig()
  }

  private persistVerifiedRootPolicy(bundle: VerifiedRootPolicyBundle, now: Date): void {
    const paths = getUpdaterPaths(this.root)
    ensureSafeDirectory(paths.updatesDir)
    atomicWriteFileDurable(paths.rootPolicyFile, bundle.policyBytes, 0o600)
    atomicWriteFileDurable(paths.rootPolicySigFile, bundle.signatureBytes, 0o600)
    recordRootPolicyState(this.root, {
      rootVersion: bundle.policy.rootVersion,
      revokedKeyIds: bundle.policy.revokedKeyIds,
      revokedVersions: bundle.policy.revokedVersions,
      now
    })
  }

  private resolveDelegatedAuthorityForCandidate(candidate: UpdateCandidate, config: UpdaterFeedConfig, now: Date) {
    const currentState = requireUpdaterState(this.root)
    const rootKeys = config.rootKeys ?? {}
    const rootThreshold = Math.max(ROOT_SIGNATURE_THRESHOLD, config.rootThreshold ?? ROOT_SIGNATURE_THRESHOLD)
    const verifiedRoot = verifyRootPolicy({
      policyBytes: candidate.rootPolicyBytes,
      signatureBytes: candidate.rootPolicySignatureBytes,
      pinnedRootKeys: rootKeys,
      requiredThreshold: rootThreshold,
      currentRootVersion: currentState.rootVersion,
      now,
      expectedFileName: 'root-policy.json'
    })
    const delegated = extractDelegatedReleaseAuthority({
      rootPolicy: verifiedRoot.policy,
      persistedRevokedKeyIds: currentState.revokedKeyIds,
      compiledRevokedKeyIds: config.revokedKeyIds,
      now
    })
    return { currentState, verifiedRoot, delegated, rootKeys, rootThreshold }
  }

  private writeAuthorityBundle(stagingDir: string, candidate: UpdateCandidate): void {
    const authorityDir = path.join(stagingDir, 'authority')
    ensureSafeDirectory(authorityDir)
    const files: Array<readonly [string, Buffer]> = [
      ['root-policy.json', candidate.rootPolicyBytes],
      ['root-policy.json.sig.json', candidate.rootPolicySignatureBytes],
      ['descriptor.json', candidate.descriptorBytes],
      ['descriptor.sig.json', candidate.descriptorSignatureBytes],
      ['manifest.json', candidate.manifestBytes],
      ['manifest.sig.json', candidate.manifestSignatureBytes]
    ]
    if (candidate.artifactSignatureBytes) {
      files.push(['artifact.sig.json', candidate.artifactSignatureBytes])
    }
    if (candidate.checksumsSignatureBytes) {
      files.push(['checksums.sig.json', candidate.checksumsSignatureBytes])
    }
    if (candidate.installedReleaseBytes && candidate.installedReleaseSignatureBytes) {
      files.push(['installed-release.json', candidate.installedReleaseBytes])
      files.push(['installed-release.json.sig.json', candidate.installedReleaseSignatureBytes])
    }
    for (const [name, bytes] of files) {
      atomicWriteFileDurable(path.join(authorityDir, name), bytes, 0o600)
    }
  }

  private readPendingTransactionSafe(): UpdaterTransactionRecord | null {
    try {
      return readTransaction(this.root)
    } catch (error) {
      if (!isUpdaterError(error)) throw error
      return null
    }
  }

  private releaseSummaryFor(
    candidate: UpdateCandidate,
    authenticode: NativeUpdaterReleaseSummary['authenticode'],
    options: { readonly integrityVerified?: boolean } = {}
  ): NativeUpdaterReleaseSummary {
    const config = this.feedConfig()
    return {
      version: candidate.manifest.version,
      channel: candidate.manifest.channel,
      releasedAt: candidate.manifest.releasedAt,
      ...(candidate.manifest.notesUrl ? { notesUrl: candidate.manifest.notesUrl } : {}),
      size: candidate.asset.size,
      sha256: candidate.asset.sha256,
      sha512: candidate.asset.sha512,
      requiresDataBackup: candidate.manifest.requiresDataBackup,
      ...(candidate.manifest.minimumVersion ? { minimumVersion: candidate.manifest.minimumVersion } : {}),
      assetName: candidate.asset.name,
      platform: candidate.asset.platform,
      arch: candidate.asset.arch,
      kind: candidate.asset.kind,
      authenticode,
      releaseSignature: 'ed25519-verified',
      integrityVerified: options.integrityVerified ?? false,
      authenticodePolicy: resolveChannelAuthenticodePolicy(candidate.manifest.channel, config),
      manifestKeyId: candidate.manifestKeyId,
      descriptorKeyId: candidate.descriptorKeyId
    }
  }

  private static initialAuthenticodeLabel(
    asset: UpdateCandidate['asset'],
    platform: UpdaterPlatformTarget['platform']
  ): NativeUpdaterReleaseSummary['authenticode'] {
    if (platform !== 'windows') return 'not-applicable'
    if (asset.signature.type === 'ed25519-artifact') {
      if (asset.signature.authenticodeStatus === 'valid') return 'valid'
      if (asset.signature.authenticodeStatus === 'unsigned') return 'unsigned'
      return 'not-verified'
    }
    if (asset.signature.type === 'authenticode' && asset.signature.status === 'valid') return 'valid'
    if (asset.signature.status === 'unsigned' || asset.signature.type === 'none') return 'unsigned'
    return 'not-verified'
  }

  getState(): NativeUpdaterState {
    const transaction = this.readPendingTransactionSafe()
    let phase: EngineStatus = this.status
    if (this.activeAbortController && this.activeDownloadTransactionId) {
      phase = 'downloading'
    } else if (transaction) {
      const activePhases: readonly UpdaterTransactionRecord['phase'][] = [
        'downloading',
        'staged',
        'backup-pending',
        'backup-complete',
        'awaiting-restart',
        'swapping',
        'awaiting-first-boot',
        'rolling-back',
        'recovery-required'
      ]
      if (activePhases.includes(transaction.phase)) phase = transaction.phase
    }
    const pendingTransaction =
      transaction && transaction.phase !== 'committed'
        ? {
            transactionId: transaction.transactionId,
            phase: transaction.phase,
            fromVersion: transaction.fromVersion,
            toVersion: transaction.toVersion,
            ...(transaction.error ? { errorCode: transaction.error.code, errorMessage: transaction.error.message } : {})
          }
        : null
    return {
      schemaVersion: 1,
      enabled: this.enabled,
      currentVersion: this.currentVersion,
      platform: this.target.platform,
      arch: this.target.arch,
      channel: this.settings.channel,
      autoCheck: this.settings.autoCheck,
      phase,
      release: this.releaseSummary,
      downloadProgress: this.downloadProgress,
      stagedVersion:
        transaction && (transaction.phase === 'staged' || transaction.phase === 'awaiting-restart')
          ? transaction.toVersion
          : null,
      pendingTransaction,
      recoveryRequired: transaction?.phase === 'recovery-required',
      lastError: this.lastError,
      lastCheckedAt: this.lastCheckedAt,
      statusMessage: null
    }
  }

  private emitState(): NativeUpdaterState {
    const state = this.getState()
    this.options.onStateChange?.(state)
    return state
  }

  private fail(code: UpdaterErrorCode, message: string): NativeUpdaterState {
    this.lastError = { code, message }
    return this.emitState()
  }

  private catchError(error: unknown, fallback: UpdaterErrorCode): NativeUpdaterState {
    const normalized = toUpdaterError(error, fallback)
    return this.fail(normalized.code, normalized.message)
  }

  getSettings(): UpdaterSettingsRecord {
    return { ...this.settings }
  }

  async checkForUpdates(): Promise<NativeUpdaterState> {
    if (!this.enabled) return this.fail('UPDATER_DISABLED', 'Native Updater is disabled in this build')
    const existing = this.readPendingTransactionSafe()
    if (
      existing &&
      [
        'downloading',
        'staged',
        'backup-pending',
        'backup-complete',
        'awaiting-restart',
        'swapping',
        'awaiting-first-boot',
        'rolling-back'
      ].includes(existing.phase)
    ) {
      return this.fail('UPDATER_BUSY', `A pending update transaction exists in phase ${existing.phase}`)
    }
    this.status = 'checking'
    this.lastError = null
    this.emitState()
    try {
      // Fail closed before network I/O if the anti-replay state is missing/corrupt.
      const state = requireUpdaterState(this.root)
      const config = this.feedConfig()
      const now = this.now()
      assertClockNotRolledBack(state, now)
      const candidate = await checkForUpdate({
        currentVersion: this.currentVersion,
        channel: this.settings.channel,
        config,
        http: this.http,
        platform: this.target,
        maxHealthyVersion: state.maxHealthyVersion,
        currentRootVersion: state.rootVersion,
        persistedRevokedKeyIds: state.revokedKeyIds,
        persistedRevokedVersions: state.revokedVersions,
        maxChannelSequence: state.maxChannelSequence?.[this.settings.channel],
        now,
        onRootPolicyVerified: (bundle) => {
          this.persistVerifiedRootPolicy(bundle, now)
        }
      })
      this.lastCheckedAt = now.toISOString()
      if (!candidate) {
        this.candidate = null
        this.candidateAuthority = null
        this.releaseSummary = null
        this.status = 'up-to-date'
        return this.emitState()
      }
      const latestState = requireUpdaterState(this.root)
      assertCandidateAgainstState({
        root: this.root,
        currentVersion: this.currentVersion,
        candidateVersion: candidate.manifest.version,
        channel: this.settings.channel,
        minimumUpdaterVersion: candidate.descriptor.minimumUpdaterVersion
      })
      assertDescriptorFreshnessAndSequence({
        state: latestState,
        channel: this.settings.channel,
        version: candidate.manifest.version,
        sequence: candidate.descriptor.sequence,
        expires: candidate.descriptor.expires,
        descriptorRevokedVersions: [
          ...candidate.rootPolicy.revokedVersions,
          ...(candidate.descriptor.revokedVersions ?? [])
        ],
        now
      })
      // Persist clock high-water and revoked versions immediately; defer
      // advancing maxChannelSequence until commit so transient download
      // failures and rollbacks can safely retry the same candidate (ZCU-04).
      recordChannelSequenceAndClock(
        this.root,
        this.settings.channel,
        undefined,
        [...candidate.rootPolicy.revokedVersions, ...(candidate.descriptor.revokedVersions ?? [])],
        now
      )
      this.candidate = candidate
      this.candidateAuthority = {
        publicKeys: { ...candidate.delegatedPublicKeys },
        keyRoles: candidate.delegatedKeyRoles,
        revokedKeyIds: [...candidate.effectiveRevokedKeyIds],
        rootKeys: config.rootKeys ?? {},
        rootThreshold: Math.max(ROOT_SIGNATURE_THRESHOLD, config.rootThreshold ?? ROOT_SIGNATURE_THRESHOLD),
        ...(config.channelPolicies ? { channelPolicies: config.channelPolicies } : {})
      }
      const label = PortableUpdaterEngine.initialAuthenticodeLabel(candidate.asset, this.target.platform)
      this.releaseSummary = this.releaseSummaryFor(candidate, label, { integrityVerified: false })
      this.status = 'available'
      return this.emitState()
    } catch (error) {
      this.candidate = null
      this.candidateAuthority = null
      this.status = 'idle'
      return this.catchError(error, 'FEED_INVALID')
    }
  }

  async setChannel(channel: UpdateChannel, confirm: boolean): Promise<NativeUpdaterState> {
    if (!confirm) return this.fail('INVALID_ARGUMENT', 'Changing the update channel requires explicit confirmation')
    if (!this.enabled) return this.fail('UPDATER_DISABLED', 'Native Updater is disabled in this build')
    const existing = this.readPendingTransactionSafe()
    if (
      existing &&
      [
        'downloading',
        'staged',
        'backup-pending',
        'backup-complete',
        'awaiting-restart',
        'swapping',
        'awaiting-first-boot',
        'rolling-back'
      ].includes(existing.phase)
    ) {
      return this.fail('UPDATER_BUSY', 'Cannot change channel while an update transaction is pending')
    }
    try {
      const next: UpdaterSettingsRecord = { ...this.settings, channel }
      saveUpdaterSettings(this.root, next)
      this.settings = next
      this.candidate = null
      this.candidateAuthority = null
      this.releaseSummary = null
      this.lastError = null
      this.status = 'idle'
      return this.emitState()
    } catch (error) {
      return this.catchError(error, 'SETTINGS_INVALID')
    }
  }

  async setAutoCheck(enabled: boolean): Promise<NativeUpdaterState> {
    if (!this.enabled) return this.fail('UPDATER_DISABLED', 'Native Updater is disabled in this build')
    try {
      const next: UpdaterSettingsRecord = { ...this.settings, autoCheck: enabled }
      saveUpdaterSettings(this.root, next)
      this.settings = next
      this.lastError = null
      return this.emitState()
    } catch (error) {
      return this.catchError(error, 'SETTINGS_INVALID')
    }
  }

  async downloadUpdate(version: string): Promise<NativeUpdaterState> {
    if (!this.enabled) return this.fail('UPDATER_DISABLED', 'Native Updater is disabled in this build')
    if (this.activeAbortController) return this.fail('UPDATER_BUSY', 'A download is already in progress')
    const candidate = this.candidate
    if (!candidate || candidate.manifest.version !== version) {
      return this.fail('INVALID_ARGUMENT', 'The requested version does not match the verified available release')
    }
    const paths = getUpdaterPaths(this.root)
    try {
      assertCandidateAgainstState({
        root: this.root,
        currentVersion: this.currentVersion,
        candidateVersion: candidate.manifest.version,
        channel: this.settings.channel,
        minimumUpdaterVersion: candidate.descriptor.minimumUpdaterVersion
      })
      if (!this.candidateAuthority) {
        throw new UpdaterError('AUTH_INVALID', 'Verified release authority is unavailable for staging')
      }
      // Conservative preflight before writing anything to staging: artifact +
      // estimated extracted tree + rollback tree + full verified backup + helper + 15%.
      const estimatedExtractedBytes =
        this.target.platform === 'windows' ? candidate.asset.size * 3 : candidate.asset.size * 4
      assertEnoughSpace(
        planUpdateSpace({
          artifactSize: candidate.asset.size,
          extractedBytes: estimatedExtractedBytes,
          rollbackBytes: this.measureCurrentAppBytes(),
          backupBytes: measureBackupSourceBytes(paths.dataRoot),
          helperBytes: this.options.helperBytesEstimate ?? 0,
          freeBytes: this.freeBytesForUpdates()
        })
      )
      ensureSafeDirectory(paths.updatesDir)
      ensureSafeDirectory(paths.stagingDir)
      const existing = this.readPendingTransactionSafe()
      if (existing && !['committed', 'rolled-back', 'failed', 'idle'].includes(existing.phase)) {
        return this.fail('UPDATER_BUSY', `A pending update transaction exists in phase ${existing.phase}`)
      }
      if (existing) {
        try {
          const previousStaging = transactionStagingDir(this.root, existing.transactionId)
          if (fs.existsSync(previousStaging)) removeTreeNoFollow(previousStaging)
        } catch {
          // cleanup best effort
        }
      }
      const manifestSha256 = candidate.manifestSha256
      const transaction = createTransactionRecord({
        fromVersion: this.currentVersion,
        toVersion: candidate.manifest.version,
        channel: candidate.manifest.channel,
        artifactName: candidate.asset.name,
        artifactSize: candidate.asset.size,
        artifactSha256: candidate.asset.sha256,
        artifactSha512: candidate.asset.sha512,
        manifestSha256,
        descriptorSha256: candidate.descriptorSha256,
        descriptorKeyId: candidate.descriptorKeyId,
        manifestKeyId: candidate.manifestKeyId,
        ...(candidate.descriptor.schemaVersion === 2 ? { descriptorSequence: candidate.descriptor.sequence } : {}),
        // Every update performs a full verified backup, independent of manifest hints.
        requiresDataBackup: true,
        pendingDataMigrations: false
      })
      const stagingDir = transactionStagingDir(this.root, transaction.transactionId)
      const downloadDir = path.join(stagingDir, 'download')
      const extractedDir = path.join(stagingDir, 'extracted')
      ensureSafeDirectory(downloadDir)
      assertSameVolume(this.root, downloadDir)
      writeTransaction(this.root, transaction)
      this.activeDownloadTransactionId = transaction.transactionId
      const abortController = new AbortController()
      this.activeAbortController = abortController
      this.downloadProgress = { receivedBytes: 0, totalBytes: candidate.asset.size, percent: 0 }
      this.emitState()

      const artifactPath = path.join(downloadDir, validateRelativePath(candidate.asset.name))
      await this.http.downloadToFile(candidate.asset.url, artifactPath, {
        expectedSize: candidate.asset.size,
        maxBytes: this.options.maxDownloadBytes ?? candidate.asset.size,
        signal: abortController.signal,
        onProgress: (progress: DownloadProgress) => {
          this.downloadProgress = {
            receivedBytes: progress.receivedBytes,
            totalBytes: progress.totalBytes,
            percent: progress.percent
          }
          this.options.onProgress?.(this.downloadProgress)
          this.options.onStateChange?.(this.getState())
        }
      })
      verifyArtifactFile(artifactPath, candidate.asset)
      const config = this.feedConfig()
      const now = this.now()
      const { currentState, verifiedRoot, delegated } = this.resolveDelegatedAuthorityForCandidate(
        candidate,
        config,
        now
      )
      assertDescriptorFreshnessAndSequence({
        state: currentState,
        channel: candidate.manifest.channel,
        version: candidate.manifest.version,
        sequence: candidate.descriptor.sequence,
        expires: candidate.descriptor.expires,
        descriptorRevokedVersions: [
          ...verifiedRoot.policy.revokedVersions,
          ...(candidate.descriptor.revokedVersions ?? [])
        ],
        now
      })
      if (this.target.platform === 'windows' && !candidate.artifactSignatureBytes) {
        throw new UpdaterError('SIGNATURE_INVALID', 'v2 Windows release requires direct ZIP signature')
      }
      if (candidate.artifactSignatureBytes) {
        verifyArtifactSignature({
          filePath: artifactPath,
          asset: candidate.asset,
          signatureBytes: candidate.artifactSignatureBytes,
          channel: candidate.manifest.channel,
          publicKeys: delegated.publicKeys,
          revokedKeyIds: delegated.revokedKeyIds,
          keyRoles: delegated.keyRoles
        })
      }

      const inspected =
        this.target.platform === 'windows'
          ? inspectZipArchive(artifactPath)
          : { totalUncompressedBytes: candidate.asset.size * 4 }
      const plan = planUpdateSpace({
        artifactSize: candidate.asset.size,
        extractedBytes: inspected.totalUncompressedBytes,
        rollbackBytes: this.measureCurrentAppBytes(),
        backupBytes: measureBackupSourceBytes(paths.dataRoot),
        helperBytes: this.options.helperBytesEstimate ?? 0,
        freeBytes: this.freeBytesForUpdates()
      })
      assertEnoughSpace(plan)
      if (this.target.platform === 'windows') {
        await extractZipSafely(artifactPath, extractedDir)
      } else {
        await extractTarGzSafely(artifactPath, extractedDir)
      }
      validateExtractedPackage(extractedDir, {
        platform: this.target.platform,
        requireFullPortableLayout: this.options.requireFullPortableLayout ?? true
      })
      verifyCriticalFiles(extractedDir, candidate.manifest.criticalFiles)
      if (this.target.platform === 'windows' && !candidate.checksumsSignatureBytes) {
        throw new UpdaterError('SIGNATURE_INVALID', 'v2 Windows release requires SHA256SUMS.txt signature')
      }
      if (candidate.checksumsSignatureBytes) {
        verifyChecksumsSignature({
          extractedRoot: extractedDir,
          signatureBytes: candidate.checksumsSignatureBytes,
          channel: candidate.manifest.channel,
          publicKeys: delegated.publicKeys,
          revokedKeyIds: delegated.revokedKeyIds,
          keyRoles: delegated.keyRoles
        })
      }
      if (
        this.target.platform === 'windows' &&
        (!candidate.installedReleaseBytes || !candidate.installedReleaseSignatureBytes)
      ) {
        throw new UpdaterError(
          'HELPER_ANCHOR_INVALID',
          'v2 Windows release requires signed installed-release.json anchor'
        )
      }
      if (candidate.installedReleaseBytes && candidate.installedReleaseSignatureBytes) {
        verifyCandidateInstalledAnchor({
          anchorBytes: candidate.installedReleaseBytes,
          anchorSignatureBytes: candidate.installedReleaseSignatureBytes,
          manifest: candidate.manifest,
          manifestSha256: candidate.manifestSha256,
          asset: candidate.asset,
          publicKeys: delegated.publicKeys,
          revokedKeyIds: delegated.revokedKeyIds,
          keyRoles: delegated.keyRoles
        })
      }
      const authenticodeLabel = await verifyExtractedExecutableAuthenticode({
        extractedRoot: extractedDir,
        platform: this.target.platform,
        channel: candidate.manifest.channel,
        asset: candidate.asset,
        policy: resolveChannelAuthenticodePolicy(candidate.manifest.channel, config),
        isV2Manifest: candidate.manifest.schemaVersion === 2,
        verifier: this.authenticodeVerifier
      })
      let migrationDetection: { pending: boolean; reason: string }
      try {
        migrationDetection = detectPendingDataMigrations(paths.dataRoot, extractedDir)
      } catch {
        // Fail closed: if migration state cannot be inspected, record pending
        // migrations; the full verified backup is performed for every update.
        migrationDetection = { pending: true, reason: 'detection-failed' }
      }
      this.releaseSummary = this.releaseSummaryFor(candidate, authenticodeLabel, { integrityVerified: true })
      updateTransaction(this.root, transaction, {
        phase: 'staged',
        requiresDataBackup: true,
        pendingDataMigrations: migrationDetection.pending
      })
      this.activeAbortController = null
      this.activeDownloadTransactionId = null
      this.downloadProgress = { receivedBytes: candidate.asset.size, totalBytes: candidate.asset.size, percent: 100 }
      this.status = 'staged'
      return this.emitState()
    } catch (error) {
      const normalized = toUpdaterError(error, 'DOWNLOAD_FAILED')
      this.activeAbortController = null
      this.activeDownloadTransactionId = null
      this.downloadProgress = null
      try {
        const tx = readTransaction(this.root)
        if (tx && ['downloading', 'staged'].includes(tx.phase)) {
          updateTransaction(this.root, tx, {
            phase: 'failed',
            error: { code: normalized.code, message: normalized.message.slice(0, 300) }
          })
        }
        const txNow = readTransaction(this.root)
        if (txNow) removeTreeNoFollow(transactionStagingDir(this.root, txNow.transactionId))
      } catch {
        // Staging cleanup failure is reported by the primary error.
      }
      return this.catchError(normalized, 'DOWNLOAD_FAILED')
    }
  }

  cancelDownload(): NativeUpdaterState {
    if (this.activeAbortController) {
      this.activeAbortController.abort()
    }
    return this.getState()
  }

  discardStaged(): NativeUpdaterState {
    if (this.activeAbortController) return this.fail('UPDATER_BUSY', 'Cancel the active download before discarding')
    const transaction = this.readPendingTransactionSafe()
    if (
      transaction &&
      [
        'awaiting-restart',
        'backup-pending',
        'backup-complete',
        'swapping',
        'awaiting-first-boot',
        'rolling-back'
      ].includes(transaction.phase)
    ) {
      return this.fail('UPDATER_BUSY', 'The update is already being applied and cannot be discarded')
    }
    try {
      if (transaction) {
        const stagingDir = transactionStagingDir(this.root, transaction.transactionId)
        if (fs.existsSync(stagingDir)) removeTreeNoFollow(stagingDir)
        fs.rmSync(getUpdaterPaths(this.root).transactionFile, { force: true })
      }
      this.candidate = null
      this.candidateAuthority = null
      this.releaseSummary = null
      this.lastError = null
      this.lastCheckedAt = null
      this.downloadProgress = null
      this.status = 'idle'
      return this.emitState()
    } catch (error) {
      return this.catchError(error, 'TRANSACTION_INVALID')
    }
  }

  async installUpdate(): Promise<{ started: boolean; transactionId?: string; state: NativeUpdaterState }> {
    if (!this.enabled) {
      return { started: false, state: this.fail('UPDATER_DISABLED', 'Native Updater is disabled in this build') }
    }
    const transaction = this.readPendingTransactionSafe()
    const candidate = this.candidate
    if (
      !transaction ||
      transaction.phase !== 'staged' ||
      !candidate ||
      candidate.manifest.version !== transaction.toVersion
    ) {
      return {
        started: false,
        state: this.fail('STAGING_INVALID', 'No verified staged update is ready to install')
      }
    }
    const paths = getUpdaterPaths(this.root)
    const stagingDir = transactionStagingDir(this.root, transaction.transactionId)
    const downloadDir = path.join(stagingDir, 'download')
    const extractedDir = path.join(stagingDir, 'extracted')
    const artifactPath = path.join(downloadDir, validateRelativePath(candidate.asset.name))
    try {
      assertCandidateAgainstState({
        root: this.root,
        currentVersion: this.currentVersion,
        candidateVersion: candidate.manifest.version,
        channel: candidate.manifest.channel,
        minimumUpdaterVersion: candidate.descriptor.minimumUpdaterVersion
      })
      const authority = this.candidateAuthority
      if (!authority) {
        throw new UpdaterError('AUTH_INVALID', 'Verified release authority is unavailable for install')
      }
      // Re-verify before handing control to the helper (TOCTOU between stage and install).
      const config = this.feedConfig()
      const now = this.now()
      const { currentState, verifiedRoot, delegated, rootKeys, rootThreshold } =
        this.resolveDelegatedAuthorityForCandidate(candidate, config, now)
      assertDescriptorFreshnessAndSequence({
        state: currentState,
        channel: candidate.manifest.channel,
        version: candidate.manifest.version,
        sequence: candidate.descriptor.sequence,
        expires: candidate.descriptor.expires,
        descriptorRevokedVersions: [
          ...verifiedRoot.policy.revokedVersions,
          ...(candidate.descriptor.revokedVersions ?? [])
        ],
        now
      })
      verifyArtifactFile(artifactPath, candidate.asset)
      if (this.target.platform === 'windows' && !candidate.artifactSignatureBytes) {
        throw new UpdaterError('SIGNATURE_INVALID', 'v2 Windows release requires direct ZIP signature')
      }
      if (candidate.artifactSignatureBytes) {
        verifyArtifactSignature({
          filePath: artifactPath,
          asset: candidate.asset,
          signatureBytes: candidate.artifactSignatureBytes,
          channel: candidate.manifest.channel,
          publicKeys: delegated.publicKeys,
          revokedKeyIds: delegated.revokedKeyIds,
          keyRoles: delegated.keyRoles
        })
      }
      if (this.target.platform === 'windows') {
        await verifyExtractedTreeMatchesZip(artifactPath, extractedDir)
      }
      validateExtractedPackage(extractedDir, {
        platform: this.target.platform,
        requireFullPortableLayout: this.options.requireFullPortableLayout ?? true
      })
      verifyCriticalFiles(extractedDir, candidate.manifest.criticalFiles)
      if (this.target.platform === 'windows' && !candidate.checksumsSignatureBytes) {
        throw new UpdaterError('SIGNATURE_INVALID', 'v2 Windows release requires SHA256SUMS.txt signature')
      }
      if (candidate.checksumsSignatureBytes) {
        verifyChecksumsSignature({
          extractedRoot: extractedDir,
          signatureBytes: candidate.checksumsSignatureBytes,
          channel: candidate.manifest.channel,
          publicKeys: delegated.publicKeys,
          revokedKeyIds: delegated.revokedKeyIds,
          keyRoles: delegated.keyRoles
        })
      }
      if (
        this.target.platform === 'windows' &&
        (!candidate.installedReleaseBytes || !candidate.installedReleaseSignatureBytes)
      ) {
        throw new UpdaterError(
          'HELPER_ANCHOR_INVALID',
          'v2 Windows release requires signed installed-release.json anchor'
        )
      }
      if (candidate.installedReleaseBytes && candidate.installedReleaseSignatureBytes) {
        verifyCandidateInstalledAnchor({
          anchorBytes: candidate.installedReleaseBytes,
          anchorSignatureBytes: candidate.installedReleaseSignatureBytes,
          manifest: candidate.manifest,
          manifestSha256: candidate.manifestSha256,
          asset: candidate.asset,
          publicKeys: delegated.publicKeys,
          revokedKeyIds: delegated.revokedKeyIds,
          keyRoles: delegated.keyRoles
        })
      }
      const freshAuthority: HelperAuthority = {
        publicKeys: { ...delegated.publicKeys },
        keyRoles: delegated.keyRoles,
        revokedKeyIds: [...delegated.revokedKeyIds],
        rootKeys,
        rootThreshold,
        ...(config.channelPolicies ? { channelPolicies: config.channelPolicies } : {})
      }
      this.candidateAuthority = freshAuthority
      const label = await verifyExtractedExecutableAuthenticode({
        extractedRoot: extractedDir,
        platform: this.target.platform,
        channel: candidate.manifest.channel,
        asset: candidate.asset,
        policy: resolveChannelAuthenticodePolicy(candidate.manifest.channel, config),
        isV2Manifest: candidate.manifest.schemaVersion === 2,
        verifier: this.authenticodeVerifier
      })
      const rollbackBytes = this.measureCurrentAppBytes()
      const backupBytes = measureBackupSourceBytes(paths.dataRoot)
      const usage = computeExtractedTreeUsage(extractedDir)
      assertEnoughSpace(
        planUpdateSpace({
          artifactSize: 0,
          extractedBytes: usage.bytes,
          rollbackBytes,
          backupBytes,
          helperBytes: this.options.helperBytesEstimate ?? 0,
          freeBytes: this.freeBytesForUpdates()
        })
      )
      assertSameVolume(this.root, stagingDir)
      this.writeAuthorityBundle(stagingDir, candidate)
      this.options.prepareHelperBundle?.(this.root, transaction.transactionId, freshAuthority)
      this.releaseSummary = this.releaseSummaryFor(candidate, label, { integrityVerified: true })
      updateTransaction(this.root, transaction, { phase: 'awaiting-restart' })
      this.status = 'awaiting-restart'
      this.lastError = null
      return {
        started: true,
        transactionId: transaction.transactionId,
        state: this.emitState()
      }
    } catch (error) {
      const normalized = toUpdaterError(error, 'STAGING_INVALID')
      try {
        const current = readTransaction(this.root)
        if (current && current.phase === 'staged') {
          updateTransaction(this.root, current, {
            phase: 'failed',
            error: { code: normalized.code, message: normalized.message.slice(0, 300) }
          })
        }
      } catch {
        // preserve original error
      }
      return { started: false, state: this.catchError(normalized, 'STAGING_INVALID') }
    }
  }

  private freeBytesForUpdates(): number | null {
    if (this.options.freeBytesProvider) return this.options.freeBytesProvider()
    const paths = getUpdaterPaths(this.root)
    return getFreeBytes(fs.existsSync(paths.updatesDir) ? paths.updatesDir : this.root)
  }

  private measureCurrentAppBytes(): number {
    try {
      const inventory = readChecksumInventory(this.root)
      return measureAppInventoryBytes(this.root, [...inventory.keys()])
    } catch {
      return 0
    }
  }

  /** Test/diagnostic helper: verify staging artifact paths are still regular files. */
  listStagingFiles(transactionId: string): string[] {
    const stagingDir = transactionStagingDir(this.root, transactionId)
    if (!fs.existsSync(stagingDir)) return []
    return listRegularFilesNoFollow(stagingDir)
  }

  getRollbackDir(transactionId: string): string {
    return transactionRollbackDir(this.root, transactionId)
  }

  /** Exposes the verified manifest hash for diagnostics/tests without leaking keys. */
  getManifestSha256(): string | null {
    return this.candidate ? hashBufferHex(this.candidate.manifestBytes, 'sha256') : null
  }
}
