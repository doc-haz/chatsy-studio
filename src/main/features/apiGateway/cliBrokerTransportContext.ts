import { AsyncLocalStorage } from 'node:async_hooks'

import type { TransportTimeouts } from '@shared/data/types/localAiContract'
import type { NetworkGrant } from '@shared/data/types/networkPolicy'

/**
 * Request-scoped transport policy active exclusively while processing a
 * `surface: 'cli'` Credential Broker request. Ensures every outbound HTTP hop
 * inside provider adapters and `customFetch` is routed through `cliBrokerFetch`
 * without leaking restrictions into non-broker user requests.
 */
export interface CliBrokerTransportScope {
  readonly leaseId: string
  readonly providerId: string
  readonly uniqueModelId: string
  readonly modelAddress: string
  readonly endpointType: string
  readonly canonicalOrigin: string
  readonly signal: AbortSignal
  readonly grants?: readonly NetworkGrant[]
  readonly timeouts?: TransportTimeouts
  readonly onResponseBytes?: (bytes: number) => boolean
}

const storage = new AsyncLocalStorage<CliBrokerTransportScope>()

export function runWithCliBrokerTransport<T>(scope: CliBrokerTransportScope | undefined, fn: () => T): T {
  if (!scope) return fn()
  return storage.run(scope, fn)
}

export function getActiveCliBrokerTransport(): CliBrokerTransportScope | undefined {
  return storage.getStore()
}
