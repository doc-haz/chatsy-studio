import { LocalAiTransportError } from '@main/features/localAi/errors'
import { localAiFetch } from '@main/features/localAi/security/localAiFetch'
import type { LocalAiLookup } from '@main/features/localAi/security/networkPolicy'
import type { TransportTimeouts } from '@shared/data/types/localAiContract'
import type { NetworkGrant } from '@shared/data/types/networkPolicy'

import { CLI_BROKER_TOKEN_PREFIX } from './cliLeaseRegistry'

const ALLOWED_UPSTREAM_HEADERS = new Set([
  'accept',
  'accept-language',
  'content-type',
  'anthropic-version',
  'anthropic-beta',
  'openai-beta',
  'openai-organization',
  'openai-project',
  'user-agent',
  'authorization',
  'x-api-key',
  'x-goog-api-key'
])

export interface CliBrokerFetchOptions {
  readonly providerId: string
  readonly canonicalOrigin: string
  readonly timeouts: TransportTimeouts
  readonly grants?: readonly NetworkGrant[]
  readonly lookup?: LocalAiLookup
  readonly signal?: AbortSignal
}

function isAllowedUpstreamHeader(name: string): boolean {
  const lower = name.toLowerCase()
  return ALLOWED_UPSTREAM_HEADERS.has(lower) || lower.startsWith('x-stainless-')
}

function containsBrokerToken(value: string): boolean {
  return value.includes(CLI_BROKER_TOKEN_PREFIX)
}

function scrubHeaders(raw?: HeadersInit): Headers {
  const sanitized = new Headers()
  if (!raw) return sanitized
  const incoming = new Headers(raw)
  incoming.forEach((value, name) => {
    if (!isAllowedUpstreamHeader(name)) return
    if (containsBrokerToken(value)) return
    sanitized.set(name, value)
  })
  return sanitized
}

function createPinningLookup(baseLookup?: LocalAiLookup): LocalAiLookup | undefined {
  if (!baseLookup) return undefined
  let pinnedKey: string | undefined
  return async (hostname: string) => {
    const addresses = await baseLookup(hostname)
    const key = addresses
      .map((entry) => `${entry.family}:${entry.address}`)
      .sort()
      .join(',')
    if (pinnedKey !== undefined && pinnedKey !== key) {
      throw new LocalAiTransportError('POLICY_BLOCKED', 'dns', 'DNS rebinding detected for CLI broker upstream')
    }
    pinnedKey = key
    return addresses
  }
}

function combineSignals(a?: AbortSignal | null, b?: AbortSignal | null): AbortSignal | undefined {
  if (a && b) return AbortSignal.any([a, b])
  return a ?? b ?? undefined
}

/**
 * Hardened upstream fetch wrapper for the CHATSY CLI Credential Broker.
 * Reuses `localAiFetch` with zero redirects, canonical origin lock, header allowlist
 * (preserving main-owned provider auth while unconditionally stripping `csb-` tokens
 * and client forwarding/cookie/proxy headers), and env-proxy bypass.
 */
export async function cliBrokerFetch(
  url: string | URL,
  init: RequestInit | undefined,
  options: CliBrokerFetchOptions
): Promise<Response> {
  let targetUrl: URL
  let canonicalUrl: URL
  try {
    targetUrl = new URL(url.toString())
    canonicalUrl = new URL(options.canonicalOrigin)
  } catch (error) {
    throw new LocalAiTransportError('POLICY_BLOCKED', 'policy', 'Invalid CLI broker upstream URL', { cause: error })
  }

  if (targetUrl.origin !== canonicalUrl.origin) {
    throw new LocalAiTransportError(
      'POLICY_BLOCKED',
      'policy',
      `Upstream origin mismatch: expected ${canonicalUrl.origin}, got ${targetUrl.origin}`
    )
  }

  const pinningLookup = createPinningLookup(options.lookup)
  if (pinningLookup) {
    // Run an initial lookup check before handing control to localAiFetch so DNS rebinding between checks is blocked.
    await pinningLookup(targetUrl.hostname)
  }

  const signal = combineSignals(init?.signal, options.signal)
  const headers = scrubHeaders(init?.headers)

  return localAiFetch(
    targetUrl.toString(),
    {
      ...init,
      headers,
      ...(signal ? { signal } : {})
    },
    {
      providerId: options.providerId,
      timeouts: options.timeouts,
      grants: options.grants,
      lookup: pinningLookup,
      maxRedirects: 0
    }
  )
}
