import type { ChildProcess } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { G0_REPO_ROOT } from '@test-helpers/cliCredentialBoundaryG0'
import { expect } from 'vitest'

import type { TransportTimeouts } from '@shared/data/types/localAiContract'
import type { NetworkGrant } from '@shared/data/types/networkPolicy'

/**
 * Normative Q0 contract definitions (024-Q1 / 024-Q3) for the future Q1–Q3
 * production modules. Zero production stubs live here: every loader asserts
 * the real production module exists and exposes the required interface, failing
 * explicitly while unimplemented.
 */

export const CLI_BROKER_TOKEN_PREFIX = 'csb-'
export const CLI_BROKER_MAX_TERMINAL_TTL_MS = 45 * 60 * 1000
export const CLI_BROKER_MAX_CHILD_TTL_MS = 8 * 60 * 60 * 1000

export const CLI_LEASE_REGISTRY_FILE = path.join(
  G0_REPO_ROOT,
  'src',
  'main',
  'features',
  'apiGateway',
  'cliLeaseRegistry.ts'
)
export const CLI_BROKER_FETCH_FILE = path.join(
  G0_REPO_ROOT,
  'src',
  'main',
  'features',
  'apiGateway',
  'cliBrokerFetch.ts'
)
export const CERTIFIED_BROKER_PROFILES_FILE = path.join(
  G0_REPO_ROOT,
  'src',
  'main',
  'features',
  'apiGateway',
  'certifiedCliBrokerProfiles.ts'
)
export const WP3_MIGRATION_FILE = path.join(
  G0_REPO_ROOT,
  'src',
  'main',
  'services',
  'cliHost',
  'retireManagedCliCredentials.ts'
)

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
  readonly signal: AbortSignal
}

export interface CliLeaseHandle {
  readonly leaseId: string
  readonly token: string
  readonly expiresAt: number
  readonly claim: CliLeaseClaim
  readonly signal: AbortSignal
  readonly revoke: (reason: string) => void
}

export interface CliLeaseRegistryContract {
  issue(input: CliLeaseIssueInput): CliLeaseHandle
  verify(token: string, request: CliLeaseRequestMeta): CliLeaseDecision
  acquireSlot(
    token: string,
    request: CliLeaseRequestMeta
  ): { ok: true; slot: CliLeaseSlotHandle } | Exclude<CliLeaseDecision, { ok: true }>
  revoke(leaseId: string, reason: string): boolean
  revokeAll(reason: string): number
  hasRawTokenInMemory(token: string): boolean
  getStatus(leaseId: string): CliLeaseStatus | undefined
}

export interface CliBrokerIssuedLease extends CliLeaseHandle {
  readonly baseUrl: string
  readonly apiKey: string
}

export interface CliBrokerServiceContract {
  issueCliLease(input: CliLeaseIssueInput): Promise<CliBrokerIssuedLease>
  isCliBrokerRequest(headers: Headers): boolean
  getCredentialScope(headers: Headers): unknown
  acquireCliLeaseBudget(headers: Headers, requestMeta: CliLeaseRequestMeta, signal: AbortSignal): Promise<() => void>
  revokeCliLease(leaseId: string, reason: string): boolean
  revokeAllCliLeases(reason: string): number
}

export function requireRealCliBrokerService(service: unknown): CliBrokerServiceContract {
  const candidate = service as Record<string, unknown> | null | undefined
  const requiredMethods = [
    'issueCliLease',
    'isCliBrokerRequest',
    'getCredentialScope',
    'acquireCliLeaseBudget',
    'revokeCliLease',
    'revokeAllCliLeases'
  ] as const
  const missing = requiredMethods.filter((name) => typeof candidate?.[name] !== 'function')
  expect(
    missing,
    `Real ApiGatewayService is missing required CLI broker methods (Q1–Q3): ${missing.join(', ')}`
  ).toEqual([])
  return candidate as unknown as CliBrokerServiceContract
}

export interface CliBrokerFetchOptions {
  readonly providerId: string
  readonly canonicalOrigin: string
  readonly timeouts: TransportTimeouts
  readonly grants?: readonly NetworkGrant[]
  readonly lookup?: (hostname: string) => Promise<ReadonlyArray<{ address: string; family: 4 | 6 }>>
  readonly signal?: AbortSignal
}

export type CliBrokerFetchContract = (
  url: string | URL,
  init: RequestInit | undefined,
  options: CliBrokerFetchOptions
) => Promise<Response>

export interface CertifiedCliBrokerProfile {
  readonly cliTool: string
  readonly protocol: 'anthropic-messages' | 'openai-responses' | 'openai-chat-completions' | 'gemini'
  readonly precedenceCertified: boolean
  readonly nativeBinaryVerified: boolean
  readonly allowedPaths: readonly string[]
}

export interface CertifiedCliBrokerProfilesContract {
  readonly profiles: readonly CertifiedCliBrokerProfile[]
  isCertified(cliTool: string): boolean
  getProfile(cliTool: string): CertifiedCliBrokerProfile | undefined
  assertCertified(cliTool: string): CertifiedCliBrokerProfile
}

async function importContractModule(filePath: string, label: string): Promise<Record<string, unknown>> {
  expect(
    fs.existsSync(filePath),
    `Missing required Q1–Q3 module (${label}): ${path.relative(G0_REPO_ROOT, filePath).replace(/\\/g, '/')}`
  ).toBe(true)
  return (await import(/* @vite-ignore */ pathToFileURL(filePath).href)) as Record<string, unknown>
}

export async function loadCliLeaseRegistryFactory(): Promise<
  (options?: { now?: () => number }) => CliLeaseRegistryContract
> {
  const mod = await importContractModule(CLI_LEASE_REGISTRY_FILE, 'CliLeaseRegistry')
  const factory = mod.createCliLeaseRegistry ?? mod.CliLeaseRegistry
  expect(factory, 'cliLeaseRegistry.ts must export createCliLeaseRegistry()').toBeTypeOf('function')
  return (options) => {
    if (typeof mod.createCliLeaseRegistry === 'function') {
      return (mod.createCliLeaseRegistry as (opts?: { now?: () => number }) => CliLeaseRegistryContract)(options)
    }
    const Ctor = mod.CliLeaseRegistry as new (opts?: { now?: () => number }) => CliLeaseRegistryContract
    return new Ctor(options)
  }
}

export async function loadCliBrokerFetch(): Promise<CliBrokerFetchContract> {
  const mod = await importContractModule(CLI_BROKER_FETCH_FILE, 'cliBrokerFetch')
  const fn = mod.cliBrokerFetch ?? mod.createCliBrokerFetch
  expect(fn, 'cliBrokerFetch.ts must export cliBrokerFetch').toBeTypeOf('function')
  return fn as CliBrokerFetchContract
}

export async function loadCertifiedBrokerProfiles(): Promise<CertifiedCliBrokerProfilesContract> {
  const mod = await importContractModule(CERTIFIED_BROKER_PROFILES_FILE, 'certifiedCliBrokerProfiles')
  const profiles = mod.CERTIFIED_BROKER_CLI_PROFILES
  const isCertified = mod.isCertifiedBrokerCliTool
  const getProfile = mod.getCertifiedBrokerCliProfile
  const assertCertified = mod.assertCertifiedBrokerCliProfile
  expect(Array.isArray(profiles), 'must export CERTIFIED_BROKER_CLI_PROFILES').toBe(true)
  expect(isCertified, 'must export isCertifiedBrokerCliTool').toBeTypeOf('function')
  expect(getProfile, 'must export getCertifiedBrokerCliProfile').toBeTypeOf('function')
  expect(assertCertified, 'must export assertCertifiedBrokerCliProfile').toBeTypeOf('function')
  return {
    profiles: profiles as CertifiedCliBrokerProfile[],
    isCertified: isCertified as (cliTool: string) => boolean,
    getProfile: getProfile as (cliTool: string) => CertifiedCliBrokerProfile | undefined,
    assertCertified: assertCertified as (cliTool: string) => CertifiedCliBrokerProfile
  }
}

export async function loadWp3Migration(): Promise<(options?: Record<string, unknown>) => Promise<unknown>> {
  const mod = await importContractModule(WP3_MIGRATION_FILE, 'retireManagedCliCredentials')
  const fn = mod.retireManagedCliCredentials ?? mod.default
  expect(fn, 'retireManagedCliCredentials.ts must export retireManagedCliCredentials').toBeTypeOf('function')
  return fn as (options?: Record<string, unknown>) => Promise<unknown>
}
