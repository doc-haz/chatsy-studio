import type { LocalAiError, LocalAiErrorCode, LocalAiErrorPhase } from '@shared/data/types/localAiContract'
import type { NetworkPolicyDecision, NetworkTransportClass } from '@shared/data/types/networkPolicy'

export interface LocalAiErrorOptions {
  readonly retriable?: boolean
  readonly decision?: NetworkPolicyDecision
  readonly transportClass?: NetworkTransportClass
  readonly statusCode?: number
  readonly cause?: unknown
}

/**
 * Sanitized transport/policy error. The message never includes URLs with
 * credentials/query strings, headers, request bodies, or secret values.
 */
export class LocalAiTransportError extends Error {
  public readonly code: LocalAiErrorCode
  public readonly phase: LocalAiErrorPhase
  public readonly retriable?: boolean
  public readonly decision?: NetworkPolicyDecision
  public readonly transportClass?: NetworkTransportClass
  public readonly statusCode?: number

  constructor(code: LocalAiErrorCode, phase: LocalAiErrorPhase, message?: string, options: LocalAiErrorOptions = {}) {
    super(message ?? code)
    this.name = 'LocalAiTransportError'
    this.code = code
    this.phase = phase
    this.retriable = options.retriable
    this.decision = options.decision
    this.transportClass = options.transportClass
    this.statusCode = options.statusCode
    if (options.cause !== undefined) {
      ;(this as { cause?: unknown }).cause = options.cause
    }
  }

  toLocalAiError(): LocalAiError {
    return {
      code: this.code,
      phase: this.phase,
      message: this.message,
      ...(this.retriable !== undefined ? { retriable: this.retriable } : {})
    }
  }
}

export function isLocalAiTransportError(error: unknown): error is LocalAiTransportError {
  return error instanceof LocalAiTransportError
}

export function toLocalAiError(error: unknown): LocalAiError {
  if (isLocalAiTransportError(error)) return error.toLocalAiError()
  if (error instanceof Error && error.name === 'AbortError') {
    return { code: 'CANCELLED', phase: 'cancelled', retriable: true }
  }
  return { code: 'UNKNOWN', phase: 'unknown' }
}

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof Error && error.name === 'AbortError') ||
    (error instanceof LocalAiTransportError && error.code === 'CANCELLED')
  )
}
