import { randomUUID } from 'node:crypto'
import type { LookupAddress } from 'node:dns'
import { lookup as dnsLookup } from 'node:dns/promises'

import * as ipaddr from 'ipaddr.js'

import type { NetworkGrant, NetworkPolicyDecision, NetworkTransportClass } from '@shared/data/types/networkPolicy'

import { LocalAiTransportError } from '../errors'

export type LocalAiLookupAddress = { readonly address: string; readonly family: 4 | 6 }

export type LocalAiLookup = (hostname: string) => Promise<ReadonlyArray<LocalAiLookupAddress | LookupAddress>>

export interface LocalAiResolvedTarget {
  readonly url: string
  readonly origin: string
  readonly transportClass: NetworkTransportClass
  readonly address: LocalAiLookupAddress
  readonly decision: NetworkPolicyDecision
}

export interface AuthorizeLocalAiUrlOptions {
  readonly providerId: string
  readonly grants?: readonly NetworkGrant[]
  readonly now?: Date
  readonly lookup?: LocalAiLookup
  /** Extra grants valid only for this single in-memory operation (draft probe). */
  readonly transientGrants?: readonly NetworkGrant[]
  readonly signal?: AbortSignal
}

const BLOCKED_HOSTNAMES = new Set(['localhost', 'localhost.'])
const METADATA_HOSTNAMES = new Set([
  'metadata.google.internal',
  'metadata',
  'instance-data',
  '169.254.169.254',
  'fd00:ec2::254',
  '100.100.100.200',
  '169.254.170.2'
])
const METADATA_ADDRESSES = new Set(['169.254.169.254', 'fd00:ec2::254', '100.100.100.200', '169.254.170.2'])
const LOOPBACK_ADDRESSES: readonly LocalAiLookupAddress[] = [
  { address: '127.0.0.1', family: 4 },
  { address: '::1', family: 6 }
]

function hasControlOrWhitespace(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code <= 0x1f || code === 0x7f || value[index].trim() === '') return true
  }
  return false
}

export function parseLocalAiEndpointUrl(rawUrl: string): URL {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
    throw new LocalAiTransportError('POLICY_BLOCKED', 'policy', 'La dirección está vacía', {
      decision: 'blocked_unsupported_scheme'
    })
  }
  if (hasControlOrWhitespace(rawUrl)) {
    throw new LocalAiTransportError('POLICY_BLOCKED', 'policy', 'La dirección contiene caracteres no válidos', {
      decision: 'blocked_unsupported_scheme'
    })
  }
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new LocalAiTransportError('POLICY_BLOCKED', 'policy', 'La dirección no es una URL válida', {
      decision: 'blocked_unsupported_scheme'
    })
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new LocalAiTransportError('POLICY_BLOCKED', 'policy', 'Solo se permiten direcciones http:// o https://', {
      decision: 'blocked_unsupported_scheme'
    })
  }
  if (parsed.username || parsed.password) {
    throw new LocalAiTransportError('POLICY_BLOCKED', 'policy', 'La dirección no puede incluir credenciales', {
      decision: 'blocked_embedded_credentials'
    })
  }
  if (parsed.search || parsed.hash) {
    throw new LocalAiTransportError(
      'POLICY_BLOCKED',
      'policy',
      'La dirección no puede incluir parámetros de consulta ni fragmentos',
      { decision: 'blocked_embedded_credentials' }
    )
  }
  if (!parsed.hostname) {
    throw new LocalAiTransportError('POLICY_BLOCKED', 'policy', 'La dirección no incluye un host', {
      decision: 'blocked_unsupported_scheme'
    })
  }
  return parsed
}

function normalizeHostname(hostname: string): string {
  if (hostname.startsWith('[') && hostname.endsWith(']')) return hostname.slice(1, -1).toLowerCase()
  return hostname.toLowerCase()
}

function parseIp(hostname: string): ipaddr.IPv4 | ipaddr.IPv6 | undefined {
  const normalized = normalizeHostname(hostname)
  if (!ipaddr.isValid(normalized)) return undefined
  return ipaddr.process(normalized)
}

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase()
  return BLOCKED_HOSTNAMES.has(normalized) || normalized.endsWith('.localhost') || normalized.endsWith('.localhost.')
}

/** Returns the transport class of an IP address, or null when blocked. */
export function classifyIpAddress(address: string): NetworkTransportClass | null {
  const normalized = normalizeHostname(address)
  if (METADATA_ADDRESSES.has(normalized)) return null
  const parsed = parseIp(normalized)
  if (!parsed) return null
  const range = parsed.range()
  if (parsed.kind() === 'ipv4') {
    if (range === 'loopback') return 'same_device'
    if (range === 'private') return 'lan'
    if (range === 'unicast') return 'remote'
    return null
  }
  if (range === 'loopback') return 'same_device'
  if (range === 'uniqueLocal') return 'lan'
  if (range === 'unicast') return 'remote'
  return null
}

function toLookupAddress(entry: LocalAiLookupAddress | LookupAddress): LocalAiLookupAddress | null {
  const family = entry.family === 4 ? 4 : entry.family === 6 ? 6 : null
  if (!family) return null
  const normalized = normalizeHostname(entry.address)
  if (!parseIp(normalized)) return null
  return { address: normalized, family }
}

function isGrantActive(
  grant: NetworkGrant,
  providerId: string,
  origin: string,
  transportClass: NetworkTransportClass,
  now: Date
) {
  if (grant.providerId !== providerId) return false
  if (grant.origin !== origin) return false
  if (
    grant.transportClass !== transportClass &&
    !(transportClass === 'same_device' && grant.transportClass === 'lan')
  ) {
    return false
  }
  if (grant.expiresAt) {
    const expires = Date.parse(grant.expiresAt)
    if (!Number.isFinite(expires) || expires <= now.getTime()) return false
  }
  return true
}

export function findActiveNetworkGrant(
  grants: readonly NetworkGrant[],
  providerId: string,
  origin: string,
  transportClass: NetworkTransportClass,
  now: Date = new Date()
): NetworkGrant | undefined {
  return grants.find((grant) => isGrantActive(grant, providerId, origin, transportClass, now))
}

export function createNetworkGrant(input: {
  providerId: string
  origin: string
  transportClass: NetworkTransportClass
  grantedAt?: Date
}): NetworkGrant {
  return {
    grantId: randomUUID(),
    providerId: input.providerId,
    origin: input.origin,
    transportClass: input.transportClass,
    grantedAt: (input.grantedAt ?? new Date()).toISOString(),
    expiresAt: null,
    source: 'user_explicit'
  }
}

function defaultLookup(): LocalAiLookup {
  return (hostname) => dnsLookup(hostname, { all: true, verbatim: true })
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) {
    if (signal.reason instanceof LocalAiTransportError) throw signal.reason
    throw new LocalAiTransportError('CANCELLED', 'cancelled', 'Operación cancelada', { retriable: true })
  }
}

async function resolveHostname(
  hostname: string,
  lookup: LocalAiLookup,
  signal?: AbortSignal
): Promise<LocalAiLookupAddress[]> {
  throwIfAborted(signal)
  let raw: ReadonlyArray<LocalAiLookupAddress | LookupAddress>
  try {
    raw = await lookup(hostname)
  } catch (error) {
    if (signal?.aborted) {
      if (signal.reason instanceof LocalAiTransportError) throw signal.reason
      throw new LocalAiTransportError('CANCELLED', 'cancelled', 'Operación cancelada', { retriable: true })
    }
    throw new LocalAiTransportError('DNS_FAILURE', 'dns', 'No se encontró el host', {
      retriable: true,
      cause: error
    })
  }
  throwIfAborted(signal)
  const addresses = raw.map(toLookupAddress).filter((entry): entry is LocalAiLookupAddress => entry !== null)
  if (addresses.length === 0) {
    throw new LocalAiTransportError('DNS_FAILURE', 'dns', 'El host no resolvió a una dirección válida', {
      retriable: true
    })
  }
  return addresses
}

interface ResolvedEndpointInternal {
  readonly parsed: URL
  readonly origin: string
  readonly transportClass: NetworkTransportClass
  readonly addresses: readonly LocalAiLookupAddress[]
}

async function resolveEndpointInternal(
  rawUrl: string,
  options: { readonly lookup?: LocalAiLookup; readonly signal?: AbortSignal } = {}
): Promise<ResolvedEndpointInternal> {
  const parsed = parseLocalAiEndpointUrl(rawUrl)
  const hostname = normalizeHostname(parsed.hostname)
  const origin = parsed.origin

  if (METADATA_HOSTNAMES.has(hostname)) {
    throw new LocalAiTransportError('POLICY_BLOCKED', 'policy', 'El destino corresponde a metadatos o enlace local', {
      decision: 'blocked_metadata',
      transportClass: 'unknown'
    })
  }

  const literalIp = parseIp(hostname)
  let addresses: LocalAiLookupAddress[]
  let declaredClass: NetworkTransportClass | null = null

  if (literalIp) {
    const address = normalizeHostname(hostname)
    const classified = classifyIpAddress(address)
    if (classified === null) {
      throw new LocalAiTransportError(
        'POLICY_BLOCKED',
        'policy',
        METADATA_ADDRESSES.has(address)
          ? 'El destino corresponde a metadatos o enlace local'
          : 'La dirección no está permitida por la política de red',
        {
          decision: METADATA_ADDRESSES.has(address) ? 'blocked_metadata' : 'blocked_private_network',
          transportClass: 'unknown'
        }
      )
    }
    declaredClass = classified
    addresses = [{ address, family: literalIp.kind() === 'ipv4' ? 4 : 6 }]
  } else if (isLocalHostname(hostname)) {
    declaredClass = 'same_device'
    addresses = [...LOOPBACK_ADDRESSES]
  } else {
    addresses = await resolveHostname(hostname, options.lookup ?? defaultLookup(), options.signal)
  }

  let transportClass: NetworkTransportClass
  if (declaredClass) {
    transportClass = declaredClass
  } else {
    const classes = new Set<NetworkTransportClass>()
    for (const address of addresses) {
      const classified = classifyIpAddress(address.address)
      if (classified === null) {
        throw new LocalAiTransportError('DNS_BLOCKED', 'dns', 'El host resuelve a una dirección no permitida', {
          decision: 'blocked_dns_rebinding',
          transportClass: 'unknown'
        })
      }
      classes.add(classified)
    }
    if (classes.size !== 1) {
      throw new LocalAiTransportError(
        'DNS_BLOCKED',
        'dns',
        'El host resuelve a direcciones de clases de red distintas',
        { decision: 'blocked_dns_rebinding', transportClass: 'unknown' }
      )
    }
    transportClass = [...classes][0]
  }

  return { parsed, origin, transportClass, addresses }
}

export interface LocalAiEndpointClassification {
  readonly origin: string
  readonly transportClass: NetworkTransportClass
  readonly decision: NetworkPolicyDecision
}

/**
 * Live classification for the wizard. Resolves the host with the same policy
 * primitives as the transport, but reports `requires_user_consent` or
 * `blocked_remote_http` as data instead of throwing.
 */
export async function classifyLocalAiEndpointUrl(
  rawUrl: string,
  options: { readonly lookup?: LocalAiLookup; readonly signal?: AbortSignal } = {}
): Promise<LocalAiEndpointClassification> {
  const resolved = await resolveEndpointInternal(rawUrl, options)
  let decision: NetworkPolicyDecision
  if (resolved.transportClass === 'remote') {
    decision = resolved.parsed.protocol === 'https:' ? 'allowed_granted_origin' : 'blocked_remote_http'
  } else if (resolved.transportClass === 'lan') {
    decision = 'requires_user_consent'
  } else if (resolved.transportClass === 'same_device') {
    decision = 'allowed_loopback'
  } else {
    decision = 'blocked_private_network'
  }
  return { origin: resolved.origin, transportClass: resolved.transportClass, decision }
}

/**
 * Resolve the configured endpoint once, validate every resolved address, apply
 * the LOCAL AI network policy and return the pinned address for the socket.
 * The address returned here is the only one the transport may connect to.
 */
export async function authorizeLocalAiUrl(
  rawUrl: string,
  options: AuthorizeLocalAiUrlOptions
): Promise<LocalAiResolvedTarget> {
  const resolved = await resolveEndpointInternal(rawUrl, { lookup: options.lookup, signal: options.signal })
  const { parsed, origin, transportClass, addresses } = resolved
  const now = options.now ?? new Date()

  let decision: NetworkPolicyDecision
  if (transportClass === 'remote') {
    if (parsed.protocol !== 'https:') {
      throw new LocalAiTransportError('POLICY_BLOCKED', 'policy', 'Los destinos remotos requieren HTTPS', {
        decision: 'blocked_remote_http',
        transportClass
      })
    }
    // Remote HTTPS is permitted without a private-network grant; the closest
    // frozen decision is `allowed_granted_origin` (HTTPS + explicit user config).
    decision = 'allowed_granted_origin'
  } else if (transportClass === 'lan') {
    const grants = [...(options.grants ?? []), ...(options.transientGrants ?? [])]
    const grant = findActiveNetworkGrant(grants, options.providerId, origin, 'lan', now)
    if (!grant) {
      throw new LocalAiTransportError(
        'POLICY_BLOCKED',
        'policy',
        'Se requiere consentimiento explícito para acceder a esta red privada',
        { decision: 'requires_user_consent', transportClass }
      )
    }
    decision = 'allowed_granted_origin'
  } else if (transportClass === 'same_device') {
    decision = 'allowed_loopback'
  } else {
    throw new LocalAiTransportError('POLICY_BLOCKED', 'policy', 'La clase de red no está permitida', {
      decision: 'blocked_private_network',
      transportClass
    })
  }

  const pinned = addresses[0]
  return {
    url: parsed.toString(),
    origin,
    transportClass,
    address: { address: normalizeHostname(pinned.address), family: pinned.family },
    decision
  }
}

/**
 * Redirect policy: only same-origin redirects are followed; HTTPS→HTTP
 * degradation and any cross-origin hop are blocked before a second connection
 * or sensitive header/body is sent.
 */
export function resolveLocalAiRedirect(currentUrl: string, location: string): URL {
  let current: URL
  try {
    current = new URL(currentUrl)
  } catch {
    throw new LocalAiTransportError('INVALID_RESPONSE', 'http', 'Respuesta de redirección no válida')
  }
  let next: URL
  try {
    next = new URL(location, current)
  } catch {
    throw new LocalAiTransportError('REDIRECT_BLOCKED', 'http', 'Destino de redirección no válido', {
      decision: 'blocked_redirect'
    })
  }
  if (next.protocol !== 'http:' && next.protocol !== 'https:') {
    throw new LocalAiTransportError('REDIRECT_BLOCKED', 'http', 'Redirección a un esquema no permitido', {
      decision: 'blocked_redirect'
    })
  }
  if (current.protocol === 'https:' && next.protocol === 'http:') {
    throw new LocalAiTransportError('REDIRECT_BLOCKED', 'http', 'Se bloqueó una degradación HTTPS a HTTP', {
      decision: 'blocked_redirect'
    })
  }
  if (next.origin !== current.origin) {
    throw new LocalAiTransportError('REDIRECT_BLOCKED', 'http', 'Se bloqueó una redirección a otro origen', {
      decision: 'blocked_redirect'
    })
  }
  return next
}
