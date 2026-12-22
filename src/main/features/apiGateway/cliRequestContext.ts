import type { CliBrokerTransportScope } from './cliBrokerTransportContext'

interface CliRequestContext {
  readonly release: () => void
  readonly signal: AbortSignal
  readonly transportScope?: CliBrokerTransportScope
  readonly recordResponseBytes?: (bytes: number) => boolean
}

const contexts = new WeakMap<Request, CliRequestContext>()

export function attachCliRequestContext(request: Request, context: CliRequestContext): void {
  contexts.set(request, context)
}

export function resolveGatewayRequestSignal(request: Request): AbortSignal {
  const entry = contexts.get(request)
  if (!entry) return request.signal
  return AbortSignal.any([request.signal, entry.signal])
}

export function takeCliRequestContext(request: Request): {
  release?: () => void
  signal: AbortSignal
  transportScope?: CliBrokerTransportScope
  recordResponseBytes?: (bytes: number) => boolean
} {
  const entry = contexts.get(request)
  if (!entry) return { signal: request.signal }
  contexts.delete(request)
  return {
    release: entry.release,
    signal: AbortSignal.any([request.signal, entry.signal]),
    transportScope: entry.transportScope,
    recordResponseBytes: entry.recordResponseBytes
  }
}

export function releaseCliRequestBudget(request: Request): void {
  const entry = contexts.get(request)
  if (!entry) return
  contexts.delete(request)
  entry.release()
}

/**
 * Wraps a streaming or buffered CLI broker Response to enforce `maxResponseBytes`
 * on actual bytes emitted through the gateway (R08).
 */
export function enforceCliResponseByteLimit(
  response: Response,
  recordResponseBytes: ((bytes: number) => boolean) | undefined,
  release: (() => void) | undefined
): Response {
  if (!recordResponseBytes || !response.body) return response
  let failed = false
  const limiter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      if (!recordResponseBytes(chunk.byteLength)) {
        failed = true
        controller.error(new Error('CLI lease maxResponseBytes quota exceeded'))
        return
      }
      controller.enqueue(chunk)
    },
    flush() {
      if (!failed) release?.()
    }
  })
  const limitedBody = response.body.pipeThrough(limiter)
  const originalCancel = limitedBody.cancel.bind(limitedBody)
  Object.defineProperty(limitedBody, 'cancel', {
    value: async (reason?: unknown) => {
      try {
        await originalCancel(reason)
      } finally {
        release?.()
      }
    }
  })
  return new Response(limitedBody, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  })
}
