import { ProviderAttemptFactV1Schema, type ProviderAttemptFactV1 } from '@shared/data/types/universalRegistry'

export const ATTEMPT_OBSERVER_CONTRACT_VERSION = 1 as const

export interface ProviderAttemptObserver {
  record(fact: ProviderAttemptFactV1): void
}

export const noopProviderAttemptObserver: ProviderAttemptObserver = Object.freeze({
  record: (): void => undefined
})

export function createNoopProviderAttemptObserver(): ProviderAttemptObserver {
  return noopProviderAttemptObserver
}

export function isProviderAttemptFactV1(value: unknown): value is ProviderAttemptFactV1 {
  return ProviderAttemptFactV1Schema.safeParse(value).success
}
