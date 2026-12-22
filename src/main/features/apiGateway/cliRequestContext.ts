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
 * on actual bytes emitted through the gateway (R08) and guarantee single-shot
 * slot release on every terminal path (normal end, byte-limit cutoff, upstream
 * body error, reader cancel or abort).
 */
export function enforceCliResponseByteLimit(
  response: Response,
  recordResponseBytes: ((bytes: number) => boolean) | undefined,
  release: (() => void) | undefined
): Response {
  let released = false
  const releaseOnce = () => {
    if (released) return
    released = true
    release?.()
  }
  if (!recordResponseBytes) {
    return response
  }
  if (!response.body) {
    releaseOnce()
    return response
  }
  const reader = response.body.getReader()
  const limitedBody = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read()
        if (done) {
          releaseOnce()
          controller.close()
          return
        }
        if (value && !recordResponseBytes(value.byteLength)) {
          await reader.cancel('CLI lease maxResponseBytes quota exceeded').catch(() => undefined)
          releaseOnce()
          controller.error(new Error('CLI lease maxResponseBytes quota exceeded'))
          return
        }
        if (value) controller.enqueue(value)
      } catch (error) {
        releaseOnce()
        controller.error(error)
      }
    },
    async cancel(reason?: unknown) {
      try {
        await reader.cancel(reason)
      } finally {
        releaseOnce()
      }
    }
  })
  return new Response(limitedBody, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  })
}
