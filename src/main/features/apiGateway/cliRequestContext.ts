interface CliRequestContext {
  readonly release: () => void
  readonly signal: AbortSignal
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

export function takeCliRequestContext(request: Request): { release?: () => void; signal: AbortSignal } {
  const entry = contexts.get(request)
  if (!entry) return { signal: request.signal }
  contexts.delete(request)
  return { release: entry.release, signal: AbortSignal.any([request.signal, entry.signal]) }
}

export function releaseCliRequestBudget(request: Request): void {
  const entry = contexts.get(request)
  if (!entry) return
  contexts.delete(request)
  entry.release()
}
