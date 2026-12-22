import type { ChildProcess } from 'node:child_process'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export const CLI_BROKER_TOKEN_PREFIX = 'csb-'
export const CLI_BROKER_MAX_TERMINAL_TTL_MS = 45 * 60 * 1000
export const CLI_BROKER_MAX_CHILD_TTL_MS = 8 * 60 * 60 * 1000

const DEFAULT_TERMINAL_TTL_MS = 30 * 60 * 1000
const DEFAULT_CHILD_TTL_MS = 4 * 60 * 60 * 1000

const FORBIDDEN_OVERRIDE_KEYS = new Set([
  'baseurl',
  'base_url',
  'apibase',
  'api_base',
  'apiendpoint',
  'api_endpoint',
  'endpoint',
  'providerid',
  'provider_id',
  'provider',
  'proxy',
  'httpproxy',
  'httpsproxy',
  'headers',
  'authorization',
  'apikey',
  'api_key',
  'x-api-key',
  'x-goog-api-key',
  'customfetch',
  'custom_fetch',
  'fetch',
  'destination',
  'origin',
  'host'
])

export type CliLeaseLaunchKind = 'managed-child' | 'terminal-detached'
export type CliLeaseStatus = 'active' | 'revoked' | 'expired'

export interface CliLeaseLimits {
  readonly maxRequests: number
  readonly maxConcurrent: number
  readonly maxRequestBytes: number
  readonly maxResponseBytes: number
}

export interface CliLeaseClaim {
  readonly leaseId: string
  readonly sessionId: string
  readonly cliTool: string
  readonly providerId: string
  readonly uniqueModelId: string
  readonly modelAddress: string
  readonly endpointType: string
  readonly allowedPaths: readonly string[]
  readonly canonicalOrigin: string
  readonly launchKind: CliLeaseLaunchKind
  readonly issuedAt: number
  readonly expiresAt: number
  readonly limits: CliLeaseLimits
}

export interface CliLeaseIssueInput {
  readonly sessionId: string
  readonly cliTool: string
  readonly providerId: string
  readonly uniqueModelId: string
  readonly modelAddress: string
  readonly endpointType: string
  readonly allowedPaths: readonly string[]
  readonly canonicalOrigin: string
  readonly launchKind: CliLeaseLaunchKind
  readonly ttlMs?: number
  readonly childProcess?: Pick<ChildProcess, 'pid' | 'once' | 'off' | 'exitCode' | 'signalCode'>
  readonly limits: CliLeaseLimits
}

export interface CliLeaseRequestMeta {
  readonly method: string
  readonly pathname: string
  readonly model?: string
  readonly body?: unknown
  readonly requestBytes?: number
  readonly providerEnabled?: boolean
  readonly modelEnabled?: boolean
  readonly currentCanonicalOrigin?: string
}

export type CliLeaseDecision =
  | { readonly ok: true; readonly claim: CliLeaseClaim }
  | { readonly ok: false; readonly status: 401 | 403 | 429; readonly reason: string }

export interface CliLeaseSlotHandle {
  readonly release: (responseBytes?: number) => void
  readonly recordResponseBytes: (bytes: number) => boolean
  readonly signal: AbortSignal
}

export interface CliLeaseHandle {
  readonly leaseId: string
  readonly token: string
  readonly expiresAt: number
  readonly claim: CliLeaseClaim
  readonly signal: AbortSignal
  readonly revoke: (reason: string) => void
  readonly attachChildProcess: (child: Pick<ChildProcess, 'pid' | 'once' | 'off' | 'exitCode' | 'signalCode'>) => void
}

interface StoredLeaseRecord {
  readonly leaseId: string
  readonly tokenHashHex: string
  readonly tokenHashBuf: Buffer
  readonly claim: CliLeaseClaim
  readonly abortController: AbortController
  status: CliLeaseStatus
  revokeReason?: string
  requestsUsed: number
  activeConcurrent: number
  responseBytesUsed: number
  expiryTimer?: ReturnType<typeof setTimeout>
  cleanupChildListener?: () => void
}

function sha256Buffer(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest()
}

function extractGeminiPathModel(pathname: string): string | undefined {
  const match = /^\/v1beta\/models\/([^/]+):(?:generateContent|streamGenerateContent|countTokens)\/?$/.exec(pathname)
  if (!match) return undefined
  const raw = decodeURIComponent(match[1])
  return raw.endsWith('@cherry') ? raw.slice(0, -'@cherry'.length) : raw
}

function containsForbiddenOverride(value: unknown, depth = 0): string | undefined {
  if (!value || typeof value !== 'object' || depth > 8) return undefined
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = containsForbiddenOverride(item, depth + 1)
      if (hit) return hit
    }
    return undefined
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const normalized = key.toLowerCase()
    if (FORBIDDEN_OVERRIDE_KEYS.has(normalized)) {
      return `Forbidden request override field: ${key}`
    }
    const nested = containsForbiddenOverride(entry, depth + 1)
    if (nested) return nested
  }
  return undefined
}

export function validateCliRequestScope(
  claim: Pick<CliLeaseClaim, 'allowedPaths' | 'modelAddress'>,
  request: CliLeaseRequestMeta
): CliLeaseDecision | undefined {
  if (request.method.toUpperCase() !== 'POST') {
    return { ok: false, status: 403, reason: 'Only POST inference requests are allowed on surface cli' }
  }
  if (!claim.allowedPaths.includes(request.pathname)) {
    return { ok: false, status: 403, reason: `Path not allowed by lease: ${request.pathname}` }
  }
  if (request.body !== undefined) {
    const overrideError = containsForbiddenOverride(request.body)
    if (overrideError) {
      return { ok: false, status: 403, reason: overrideError }
    }
  }
  const bodyModel =
    request.body && typeof request.body === 'object' && 'model' in request.body
      ? (request.body as { model?: unknown }).model
      : undefined
  const pathModel = extractGeminiPathModel(request.pathname)
  const effectiveModel = request.model ?? pathModel ?? (typeof bodyModel === 'string' ? bodyModel : undefined)
  if (!effectiveModel || effectiveModel !== claim.modelAddress) {
    return { ok: false, status: 403, reason: 'Model does not match immutable lease claim' }
  }
  if (pathModel && typeof bodyModel === 'string' && bodyModel !== claim.modelAddress) {
    return { ok: false, status: 403, reason: 'Body model conflicts with Gemini URL model claim' }
  }
  return undefined
}

export class CliLeaseRegistry {
  private readonly now: () => number
  private readonly byHash = new Map<string, StoredLeaseRecord>()
  private readonly byId = new Map<string, StoredLeaseRecord>()

  constructor(options: { now?: () => number } = {}) {
    this.now = options.now ?? (() => Date.now())
  }

  issue(input: CliLeaseIssueInput): CliLeaseHandle {
    const issuedAt = this.now()
    const cap = input.launchKind === 'terminal-detached' ? CLI_BROKER_MAX_TERMINAL_TTL_MS : CLI_BROKER_MAX_CHILD_TTL_MS
    const defaultTtl = input.launchKind === 'terminal-detached' ? DEFAULT_TERMINAL_TTL_MS : DEFAULT_CHILD_TTL_MS
    const requestedTtl = input.ttlMs && Number.isFinite(input.ttlMs) && input.ttlMs > 0 ? input.ttlMs : defaultTtl
    const effectiveTtl = Math.min(requestedTtl, cap)
    const expiresAt = issuedAt + effectiveTtl

    const leaseId = `lease-${randomBytes(16).toString('hex')}`
    const token = `${CLI_BROKER_TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`
    const tokenHashBuf = sha256Buffer(token)
    const tokenHashHex = tokenHashBuf.toString('hex')

    const limits: CliLeaseLimits = Object.freeze({
      maxRequests: Math.max(1, input.limits.maxRequests),
      maxConcurrent: Math.max(1, input.limits.maxConcurrent),
      maxRequestBytes: Math.max(1, input.limits.maxRequestBytes),
      maxResponseBytes: Math.max(1, input.limits.maxResponseBytes)
    })

    const claim: CliLeaseClaim = Object.freeze({
      leaseId,
      sessionId: input.sessionId,
      cliTool: input.cliTool,
      providerId: input.providerId,
      uniqueModelId: input.uniqueModelId,
      modelAddress: input.modelAddress,
      endpointType: input.endpointType,
      allowedPaths: Object.freeze([...input.allowedPaths]),
      canonicalOrigin: input.canonicalOrigin,
      launchKind: input.launchKind,
      issuedAt,
      expiresAt,
      limits
    })

    const record: StoredLeaseRecord = {
      leaseId,
      tokenHashHex,
      tokenHashBuf,
      claim,
      abortController: new AbortController(),
      status: 'active',
      requestsUsed: 0,
      activeConcurrent: 0,
      responseBytesUsed: 0
    }

    // R08: active TTL expiration timer aborts in-flight streams even with zero new requests.
    const expiryTimer = setTimeout(() => {
      this.refreshExpiry(record)
    }, effectiveTtl)
    expiryTimer.unref?.()
    record.expiryTimer = expiryTimer

    if (input.childProcess) {
      this.attachChildToRecord(record, input.childProcess)
    }

    this.byHash.set(tokenHashHex, record)
    this.byId.set(leaseId, record)

    return Object.freeze({
      leaseId,
      token,
      expiresAt,
      claim,
      signal: record.abortController.signal,
      revoke: (reason: string) => {
        this.revokeRecord(record, reason)
      },
      attachChildProcess: (child: Pick<ChildProcess, 'pid' | 'once' | 'off' | 'exitCode' | 'signalCode'>) => {
        this.attachChildToRecord(record, child)
      }
    })
  }

  private attachChildToRecord(
    record: StoredLeaseRecord,
    child: Pick<ChildProcess, 'pid' | 'once' | 'off' | 'exitCode' | 'signalCode'>
  ): void {
    record.cleanupChildListener?.()
    if (record.status !== 'active') return
    if (child.exitCode !== null || child.signalCode !== null) {
      this.revokeRecord(record, 'child-process-already-exited')
      return
    }
    const onExit = () => {
      this.revokeRecord(record, 'child-process-exited')
    }
    const onClose = () => {
      this.revokeRecord(record, 'child-process-closed')
    }
    const onError = () => {
      this.revokeRecord(record, 'child-process-error')
    }
    child.once('exit', onExit)
    child.once('close', onClose)
    child.once('error', onError)
    record.cleanupChildListener = () => {
      child.off('exit', onExit)
      child.off('close', onClose)
      child.off('error', onError)
    }
  }

  attachChildProcess(
    leaseId: string,
    child: Pick<ChildProcess, 'pid' | 'once' | 'off' | 'exitCode' | 'signalCode'>
  ): boolean {
    const record = this.byId.get(leaseId)
    if (!record) return false
    this.attachChildToRecord(record, child)
    return record.status === 'active'
  }

  private lookupByToken(token: string): StoredLeaseRecord | undefined {
    if (!token || !token.startsWith(CLI_BROKER_TOKEN_PREFIX)) return undefined
    const presentedHash = sha256Buffer(token)
    let matched: StoredLeaseRecord | undefined
    for (const record of this.byHash.values()) {
      if (record.tokenHashBuf.length === presentedHash.length && timingSafeEqual(record.tokenHashBuf, presentedHash)) {
        matched = record
      }
    }
    return matched
  }

  private clearRecordTimers(record: StoredLeaseRecord): void {
    if (record.expiryTimer !== undefined) {
      clearTimeout(record.expiryTimer)
      record.expiryTimer = undefined
    }
    record.cleanupChildListener?.()
    record.cleanupChildListener = undefined
  }

  private refreshExpiry(record: StoredLeaseRecord): void {
    if (record.status === 'active' && this.now() >= record.claim.expiresAt) {
      record.status = 'expired'
      record.revokeReason = 'ttl-expired'
      this.clearRecordTimers(record)
      if (!record.abortController.signal.aborted) {
        record.abortController.abort(new Error('CLI lease expired'))
      }
    }
  }

  private revokeRecord(record: StoredLeaseRecord, reason: string): boolean {
    if (record.status === 'revoked') return false
    record.status = 'revoked'
    record.revokeReason = reason
    this.clearRecordTimers(record)
    if (!record.abortController.signal.aborted) {
      record.abortController.abort(new Error(`CLI lease revoked: ${reason}`))
    }
    return true
  }

  verify(token: string, request: CliLeaseRequestMeta): CliLeaseDecision {
    const record = this.lookupByToken(token)
    if (!record) return { ok: false, status: 403, reason: 'Invalid CLI broker lease token' }

    this.refreshExpiry(record)
    if (record.status !== 'active') {
      return { ok: false, status: 403, reason: `CLI lease is ${record.status}` }
    }

    if (
      request.currentCanonicalOrigin !== undefined &&
      request.currentCanonicalOrigin !== record.claim.canonicalOrigin
    ) {
      this.revokeRecord(record, 'canonical-origin-changed')
      return { ok: false, status: 403, reason: 'Provider canonical origin changed mid-lease' }
    }
    if (request.providerEnabled === false || request.modelEnabled === false) {
      this.revokeRecord(record, 'provider-or-model-disabled')
      return { ok: false, status: 403, reason: 'Provider or model disabled mid-lease' }
    }

    const scopeFailure = validateCliRequestScope(record.claim, request)
    if (scopeFailure) return scopeFailure

    return { ok: true, claim: record.claim }
  }

  verifyTokenActive(token: string): CliLeaseClaim | undefined {
    const record = this.lookupByToken(token)
    if (!record) return undefined
    this.refreshExpiry(record)
    return record.status === 'active' ? record.claim : undefined
  }

  getActiveRecordByToken(token: string): { claim: CliLeaseClaim; signal: AbortSignal; leaseId: string } | undefined {
    const record = this.lookupByToken(token)
    if (!record) return undefined
    this.refreshExpiry(record)
    if (record.status !== 'active') return undefined
    return { claim: record.claim, signal: record.abortController.signal, leaseId: record.leaseId }
  }

  acquireSlot(
    token: string,
    request: CliLeaseRequestMeta
  ): { ok: true; slot: CliLeaseSlotHandle } | Exclude<CliLeaseDecision, { ok: true }> {
    const decision = this.verify(token, request)
    if (!decision.ok) return decision

    const record = this.lookupByToken(token)!
    const requestBytes = request.requestBytes ?? 0
    if (requestBytes > record.claim.limits.maxRequestBytes) {
      return { ok: false, status: 429, reason: 'Request exceeds lease maxRequestBytes' }
    }
    if (record.requestsUsed >= record.claim.limits.maxRequests) {
      return { ok: false, status: 429, reason: 'Lease maxRequests quota exceeded' }
    }
    if (record.activeConcurrent >= record.claim.limits.maxConcurrent) {
      return { ok: false, status: 429, reason: 'Lease maxConcurrent quota exceeded' }
    }

    record.requestsUsed += 1
    record.activeConcurrent += 1
    let released = false

    return {
      ok: true,
      slot: {
        signal: record.abortController.signal,
        recordResponseBytes: (bytes: number) => {
          if (bytes <= 0) return true
          record.responseBytesUsed += bytes
          if (record.responseBytesUsed > record.claim.limits.maxResponseBytes) {
            this.revokeRecord(record, 'response-bytes-limit-exceeded')
            return false
          }
          return true
        },
        release: (responseBytes = 0) => {
          if (released) return
          released = true
          record.activeConcurrent = Math.max(0, record.activeConcurrent - 1)
          if (responseBytes > 0) record.responseBytesUsed += responseBytes
        }
      }
    }
  }

  revoke(leaseId: string, reason: string): boolean {
    const record = this.byId.get(leaseId)
    return record ? this.revokeRecord(record, reason) : false
  }

  revokeAll(reason: string): number {
    let count = 0
    for (const record of this.byId.values()) {
      if (this.revokeRecord(record, reason)) count += 1
    }
    return count
  }

  revokeByProvider(providerId: string, reason: string): number {
    let count = 0
    for (const record of this.byId.values()) {
      if (record.claim.providerId === providerId && this.revokeRecord(record, reason)) {
        count += 1
      }
    }
    return count
  }

  hasRawTokenInMemory(token: string): boolean {
    if (!token) return false
    for (const key of this.byHash.keys()) {
      if (key.includes(token)) return true
    }
    for (const record of this.byId.values()) {
      if (JSON.stringify({ id: record.leaseId, hash: record.tokenHashHex, claim: record.claim }).includes(token)) {
        return true
      }
    }
    return false
  }

  getStatus(leaseId: string): CliLeaseStatus | undefined {
    const record = this.byId.get(leaseId)
    if (!record) return undefined
    this.refreshExpiry(record)
    return record.status
  }
}

export function createCliLeaseRegistry(options?: { now?: () => number }): CliLeaseRegistry {
  return new CliLeaseRegistry(options)
}
