import { randomUUID } from 'node:crypto'

import { noopProviderAttemptObserver, type ProviderAttemptObserver } from '@main/ai/provider/attemptObserver'
import { LOCAL_AI_CONTRACT_VERSION_TAG } from '@shared/data/types/localAiContract'
import type { NetworkTransportClass } from '@shared/data/types/networkPolicy'
import {
  ProviderAttemptFactV1Schema,
  type Claim,
  type ProviderAttemptFactV1,
  type ProviderAttemptOperation,
  type ProviderAttemptOutcome
} from '@shared/data/types/universalRegistry'

export interface LocalAiAttemptFactInput {
  readonly providerInstanceAlias: string
  readonly engineHint?: string
  readonly origin: string
  readonly transportClass: NetworkTransportClass
  readonly operation: ProviderAttemptOperation
  readonly outcome: ProviderAttemptOutcome
  readonly modelId?: string
  readonly errorCode?: string
  readonly startedAt?: string
  readonly endedAt?: string
  readonly attemptId?: string
  readonly factId?: string
}

function configuredClaim<T>(value: T, source: string, capturedAt: string): Claim<T> {
  return { value, state: 'configured', source, capturedAt }
}

function unknownClaim<T>(reason: string, capturedAt: string): Claim<T> {
  return { value: null, state: 'unknown', reason, capturedAt }
}

/**
 * Build a sanitized ProviderAttemptFactV1 for LOCAL AI attempts. It carries no
 * prompt content, headers, secrets, paths or query strings, and never claims a
 * verified publisher/backend from names or `owned_by`.
 */
export function buildLocalAiAttemptFact(input: LocalAiAttemptFactInput): ProviderAttemptFactV1 {
  let sanitizedOrigin: string
  try {
    sanitizedOrigin = new URL(input.origin).origin
  } catch {
    throw new Error('origin must be a valid http(s) origin')
  }
  const now = new Date().toISOString()
  const startedAt = input.startedAt ?? now
  const endedAt = input.endedAt ?? now
  const fact: ProviderAttemptFactV1 = {
    factId: input.factId ?? randomUUID(),
    attemptId: input.attemptId ?? randomUUID(),
    createdAt: now,
    startedAt,
    endedAt,
    runtime: {
      runtimeId: 'chatsy-local-ai',
      runtimeName: 'CHATSY STUDIO LOCAL AI',
      runtimeVersion: LOCAL_AI_CONTRACT_VERSION_TAG
    },
    accessService: {
      providerInstanceAlias: input.providerInstanceAlias,
      serviceKind: 'local_ai',
      ...(input.engineHint ? { adapterFamily: input.engineHint } : {}),
      endpointOrigin: configuredClaim(sanitizedOrigin as never, 'local_ai_policy', endedAt),
      networkScope: configuredClaim(input.transportClass, 'network_policy', endedAt)
    },
    publisher: {
      publisherId: unknownClaim('El proveedor no declaró publisher verificado', endedAt),
      publisherName: unknownClaim('El proveedor no declaró publisher verificado', endedAt)
    },
    model: {
      modelId: input.modelId
        ? configuredClaim(input.modelId, 'user_selected', endedAt)
        : unknownClaim('El intento no seleccionó un modelo', endedAt),
      modelRevision: unknownClaim('El proveedor no declaró revisión del modelo', endedAt)
    },
    inferenceEndpoint: {
      endpointOrigin: configuredClaim(sanitizedOrigin as never, 'local_ai_policy', endedAt),
      reportedBackend: unknownClaim('El backend no fue verificado', endedAt)
    },
    operation: input.operation,
    outcome: input.outcome,
    ...(input.errorCode ? { errorCode: input.errorCode } : {}),
    contentCaptured: false
  }
  return ProviderAttemptFactV1Schema.parse(fact)
}

/**
 * Emit the sanitized fact through the frozen attempt-observer contract. No
 * receipt persistence happens here (that belongs to MISIÓN 023).
 */
export function emitLocalAiAttemptFact(
  fact: ProviderAttemptFactV1,
  observer: ProviderAttemptObserver = noopProviderAttemptObserver
): void {
  observer.record(ProviderAttemptFactV1Schema.parse(fact))
}
