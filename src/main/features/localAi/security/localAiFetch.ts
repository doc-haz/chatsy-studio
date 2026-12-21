import type { ClientRequest, IncomingHttpHeaders, IncomingMessage, RequestOptions } from 'node:http'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import type { LookupFunction } from 'node:net'
import tls from 'node:tls'

import type { TransportTimeouts } from '@shared/data/types/localAiContract'
import type { NetworkGrant, NetworkTransportClass } from '@shared/data/types/networkPolicy'

import { LocalAiTransportError } from '../errors'
import {
  authorizeLocalAiUrl,
  type LocalAiLookup,
  type LocalAiResolvedTarget,
  resolveLocalAiRedirect
} from './networkPolicy'

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])
const DEFAULT_MAX_REDIRECTS = 5
const NON_STREAM_MAX_BYTES = 16 * 1024 * 1024
const STREAM_MAX_BYTES = 64 * 1024 * 1024

export type LocalAiFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

export interface LocalAiFetchOptions {
  readonly providerId: string
  readonly timeouts: TransportTimeouts
  readonly grants?: readonly NetworkGrant[]
  readonly transientGrants?: readonly NetworkGrant[]
  readonly lookup?: LocalAiLookup
  readonly maxRedirects?: number
  readonly maxBytes?: number
  /** Discovery requests are bounded by min(totalMs, discoveryMs) and report TIMEOUT_DISCOVERY. */
  readonly discovery?: boolean
}

interface HopResult {
  readonly kind: 'redirect' | 'response'
  readonly response?: IncomingMessage
  readonly location?: string
  readonly url: string
  readonly status?: number
}

interface EffectiveDetector {
  push(chunk: Buffer): boolean
}

function createSseEffectiveDetector(): EffectiveDetector {
  let pending = ''
  const isNonEffectiveLine = (line: string): boolean => {
    const trimmed = line.trim()
    if (trimmed.length === 0) return true
    if (trimmed.startsWith(':')) return true
    if (/^data:\s*:?\s*keepalive\s*$/i.test(trimmed)) return true
    if (/^data:\s*$/i.test(trimmed)) return true
    return false
  }
  return {
    push(chunk: Buffer): boolean {
      pending += chunk.toString('utf8')
      const lines = pending.split(/\r\n|\r|\n/)
      pending = lines.pop() ?? ''
      for (const line of lines) {
        if (!isNonEffectiveLine(line)) return true
      }
      return false
    }
  }
}

function createJsonEffectiveDetector(): EffectiveDetector {
  return {
    push(chunk: Buffer): boolean {
      return chunk.toString('utf8').trim().length > 0
    }
  }
}

function getHeaderString(headers: IncomingHttpHeaders, name: string): string | undefined {
  const value = headers[name]
  if (Array.isArray(value)) return value[0]
  return value
}

function mapNodeError(error: unknown): LocalAiTransportError {
  if (error instanceof LocalAiTransportError) return error
  const code = typeof (error as { code?: unknown })?.code === 'string' ? (error as { code: string }).code : ''
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN' || code === 'EAI_NODATA') {
    return new LocalAiTransportError('DNS_FAILURE', 'dns', 'No se encontró el host', {
      retriable: true,
      cause: error
    })
  }
  if (code === 'ECONNREFUSED') {
    return new LocalAiTransportError('CONNECTION_REFUSED', 'connect', 'El servidor rechazó la conexión', {
      retriable: true,
      cause: error
    })
  }
  if (code === 'ETIMEDOUT') {
    return new LocalAiTransportError('TIMEOUT_CONNECT', 'connect', 'Se agotó el tiempo de conexión', {
      retriable: true,
      cause: error
    })
  }
  if (
    /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ERR_TLS|DEPTH_ZERO|TLSV1|ERR_SSL/i.test(code) ||
    (error instanceof Error && /certificate|self-signed|ssl|tls/i.test(error.message))
  ) {
    return new LocalAiTransportError('TLS_ERROR', 'tls', 'El certificado TLS no es confiable', {
      retriable: false,
      cause: error
    })
  }
  return new LocalAiTransportError('UNKNOWN', 'connect', 'No fue posible completar la conexión', {
    retriable: true,
    cause: error
  })
}

function normalizeHeaders(
  headersInit: HeadersInit | undefined,
  hasBody: boolean,
  bodyLength: number
): Record<string, string> {
  const result: Record<string, string> = {}
  if (!headersInit) {
    if (hasBody) result['content-length'] = String(bodyLength)
    return result
  }
  const headers = new Headers(headersInit)
  let hasContentLength = false
  for (const [name, value] of headers.entries()) {
    const lower = name.toLowerCase()
    if (lower === 'host') continue
    if (lower === 'content-length') hasContentLength = true
    result[name] = value
  }
  if (hasBody && !hasContentLength) result['content-length'] = String(bodyLength)
  return result
}

async function normalizeBody(body: BodyInit | null | undefined): Promise<Buffer | undefined> {
  if (body == null) return undefined
  if (typeof body === 'string') return Buffer.from(body, 'utf8')
  if (Buffer.isBuffer(body)) return body
  if (body instanceof Uint8Array) return Buffer.from(body)
  if (body instanceof ArrayBuffer) return Buffer.from(body)
  if (body instanceof URLSearchParams) return Buffer.from(body.toString(), 'utf8')
  if (typeof Blob !== 'undefined' && body instanceof Blob) return Buffer.from(await body.arrayBuffer())
  throw new LocalAiTransportError('POLICY_BLOCKED', 'policy', 'Tipo de cuerpo no soportado por el transporte LOCAL AI')
}

function getHostnameForSocket(url: URL): string {
  const hostname = url.hostname
  return hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname
}

function isIpLiteral(hostname: string): boolean {
  return hostname.startsWith('[') || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname) || hostname.includes(':')
}

function getSystemCa(): string[] | undefined {
  try {
    const getter = (tls as unknown as { getCACertificates?: (type: string) => unknown }).getCACertificates
    if (typeof getter === 'function') {
      const system = getter('system')
      if (Array.isArray(system) && system.length > 0) {
        return [...tls.rootCertificates, ...system.filter((entry): entry is string => typeof entry === 'string')]
      }
    }
  } catch {
    // Older Node/Electron runtimes: fall back to the bundled Node roots.
  }
  return undefined
}

function createPinnedLookup(target: LocalAiResolvedTarget): LookupFunction {
  return (_hostname, options, callback) => {
    if (options.all) {
      callback(null, [{ address: target.address.address, family: target.address.family }])
      return
    }
    callback(null, target.address.address, target.address.family)
  }
}

function shouldSwitchToGet(status: number, method: string): boolean {
  return (
    ((status === 301 || status === 302) && method === 'POST') ||
    (status === 303 && method !== 'GET' && method !== 'HEAD')
  )
}

function stripBodyHeaders(headers: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {}
  for (const [name, value] of Object.entries(headers)) {
    const lower = name.toLowerCase()
    if (lower === 'content-type' || lower === 'content-length' || lower === 'content-encoding') continue
    result[name] = value
  }
  return result
}

/**
 * Hardened fetch for LOCAL AI. Validates and pins the endpoint address,
 * applies the network consent policy, enforces OD-03 timeouts and size limits,
 * blocks cross-origin redirects, and never logs URLs, headers or bodies.
 */
export async function localAiFetch(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  options: LocalAiFetchOptions
): Promise<Response> {
  const requestUrl =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.href
        : input instanceof Request
          ? input.url
          : String(input)
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
  const externalSignal = init?.signal ?? (input instanceof Request ? input.signal : undefined)
  if (externalSignal?.aborted) {
    throw new LocalAiTransportError('CANCELLED', 'cancelled', 'Operación cancelada', { retriable: true })
  }

  const body = await normalizeBody(init?.body ?? (input instanceof Request ? undefined : undefined))
  const hasBody = body !== undefined && method !== 'GET' && method !== 'HEAD'
  let headers = normalizeHeaders(init?.headers, hasBody, body?.length ?? 0)
  let currentUrl = requestUrl
  let currentMethod = method
  let currentBody = body

  const totalBudget = options.discovery
    ? Math.min(options.timeouts.totalMs, options.timeouts.discoveryMs)
    : options.timeouts.totalMs
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS
  const phaseRef = { streaming: false }
  let abortedError: LocalAiTransportError | null = null
  let totalTimer: NodeJS.Timeout | undefined
  let activeRequest: ClientRequest | null = null
  let activeResponse: IncomingMessage | null = null
  let pendingHopReject: ((error: Error) => void) | null = null
  let streamFail: ((error: Error) => void) | null = null
  let streamCleanup: (() => void) | null = null

  const cleanupTimersAndListeners = (): void => {
    if (totalTimer) {
      clearTimeout(totalTimer)
      totalTimer = undefined
    }
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort)
  }

  const failOperation = (error: LocalAiTransportError): void => {
    if (!abortedError) abortedError = error
    const failure = abortedError
    cleanupTimersAndListeners()
    if (pendingHopReject) {
      const reject = pendingHopReject
      pendingHopReject = null
      reject(failure)
    }
    if (streamFail) {
      const fail = streamFail
      streamFail = null
      fail(failure)
    }
    try {
      activeResponse?.destroy(failure)
    } catch {
      // ignore
    }
    try {
      activeRequest?.destroy(failure)
    } catch {
      // ignore
    }
    if (streamCleanup) {
      const cleanup = streamCleanup
      streamCleanup = null
      cleanup()
    }
  }

  const onExternalAbort = (): void => {
    failOperation(new LocalAiTransportError('CANCELLED', 'cancelled', 'Operación cancelada', { retriable: true }))
  }
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true })

  totalTimer = setTimeout(
    () => {
      failOperation(
        new LocalAiTransportError(
          options.discovery ? 'TIMEOUT_DISCOVERY' : 'TIMEOUT_TOTAL',
          phaseRef.streaming ? 'stream' : 'http',
          options.discovery ? 'Se agotó el tiempo de descubrimiento' : 'Se agotó el tiempo total de la operación',
          { retriable: false }
        )
      )
    },
    Math.max(1, totalBudget)
  )

  const authorize = async (rawUrl: string): Promise<LocalAiResolvedTarget> => {
    if (externalSignal?.aborted) onExternalAbort()
    if (abortedError) throw abortedError
    const target = await authorizeLocalAiUrl(rawUrl, {
      providerId: options.providerId,
      grants: options.grants,
      transientGrants: options.transientGrants,
      lookup: options.lookup,
      signal: externalSignal
    })
    if (abortedError) throw abortedError
    return target
  }

  const openHop = (target: LocalAiResolvedTarget): Promise<HopResult> =>
    new Promise<HopResult>((resolve, reject) => {
      if (abortedError) {
        reject(abortedError)
        return
      }
      pendingHopReject = reject
      const parsed = new URL(target.url)
      const isHttps = parsed.protocol === 'https:'
      const requestFn = isHttps ? httpsRequest : httpRequest
      const requestHeaders = { ...headers }
      if (!Object.keys(requestHeaders).some((name) => name.toLowerCase() === 'accept')) {
        requestHeaders.Accept = 'application/json'
      }
      const requestOptions: RequestOptions = {
        protocol: parsed.protocol,
        hostname: getHostnameForSocket(parsed),
        port: parsed.port || (isHttps ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: currentMethod,
        headers: requestHeaders,
        lookup: createPinnedLookup(target),
        agent: false,
        ...(isHttps
          ? {
              rejectUnauthorized: true,
              servername: isIpLiteral(parsed.hostname) ? undefined : parsed.hostname,
              ...(getSystemCa() ? { ca: getSystemCa() } : {})
            }
          : {})
      }

      let connectTimer: NodeJS.Timeout | undefined
      let firstByteTimer: NodeJS.Timeout | undefined
      let firstByteStarted = false
      let hopSettled = false
      const cleanupHop = (): void => {
        if (connectTimer) clearTimeout(connectTimer)
        if (firstByteTimer) clearTimeout(firstByteTimer)
        connectTimer = undefined
        firstByteTimer = undefined
      }
      const startFirstByteTimer = (): void => {
        if (firstByteStarted || hopSettled) return
        firstByteStarted = true
        if (connectTimer) clearTimeout(connectTimer)
        connectTimer = undefined
        firstByteTimer = setTimeout(
          () => {
            failOperation(
              new LocalAiTransportError('TIMEOUT_FIRST_BYTE', 'http', 'El servidor no envió respuesta a tiempo', {
                retriable: true
              })
            )
          },
          Math.max(1, options.timeouts.firstByteMs)
        )
      }

      let request: ClientRequest
      try {
        request = requestFn(requestOptions, (response) => {
          hopSettled = true
          pendingHopReject = null
          cleanupHop()
          const status = response.statusCode ?? 0
          if (REDIRECT_STATUSES.has(status)) {
            const location = getHeaderString(response.headers, 'location')
            response.resume()
            response.destroy()
            resolve({ kind: 'redirect', location, url: target.url, status })
            return
          }
          phaseRef.streaming = true
          resolve({ kind: 'response', response, url: target.url, status })
        })
      } catch (error) {
        hopSettled = true
        cleanupHop()
        failOperation(mapNodeError(error))
        return
      }

      activeRequest = request
      connectTimer = setTimeout(
        () => {
          failOperation(
            new LocalAiTransportError('TIMEOUT_CONNECT', 'connect', 'Se agotó el tiempo de conexión', {
              retriable: true
            })
          )
        },
        Math.max(1, options.timeouts.connectMs)
      )

      request.on('socket', (socket) => {
        if (isHttps) {
          socket.once('secureConnect', startFirstByteTimer)
        } else if (socket.connecting) {
          socket.once('connect', startFirstByteTimer)
        } else {
          startFirstByteTimer()
        }
      })

      request.on('error', (error) => {
        if (hopSettled) return
        hopSettled = true
        cleanupHop()
        failOperation(abortedError ?? mapNodeError(error))
      })

      if (hasBody && currentBody && currentMethod !== 'GET' && currentMethod !== 'HEAD') {
        request.end(currentBody)
      } else {
        request.end()
      }
    })

  const createFinalResponse = (hop: HopResult, target: LocalAiResolvedTarget): Response => {
    const response = hop.response
    if (!response) {
      throw new LocalAiTransportError('INVALID_RESPONSE', 'http', 'Respuesta vacía del servidor')
    }
    activeResponse = response
    const status = response.statusCode ?? 0
    const contentType = getHeaderString(response.headers, 'content-type') ?? ''
    const isSse = contentType.toLowerCase().includes('text/event-stream')
    const maxBytes = options.maxBytes ?? (isSse ? STREAM_MAX_BYTES : NON_STREAM_MAX_BYTES)
    const contentLengthHeader = getHeaderString(response.headers, 'content-length')
    if (contentLengthHeader) {
      const declared = Number(contentLengthHeader)
      if (Number.isFinite(declared) && declared > maxBytes) {
        failOperation(
          new LocalAiTransportError('SIZE_LIMIT', 'http', 'La respuesta excede el límite permitido', {
            retriable: false
          })
        )
        throw abortedError ?? new LocalAiTransportError('SIZE_LIMIT', 'http', 'La respuesta excede el límite permitido')
      }
    }

    const responseHeaders = new Headers()
    for (const [name, value] of Object.entries(response.headers)) {
      if (value === undefined) continue
      if (Array.isArray(value)) {
        for (const entry of value) responseHeaders.append(name, entry)
      } else {
        responseHeaders.append(name, value)
      }
    }

    const detector = isSse ? createSseEffectiveDetector() : createJsonEffectiveDetector()
    let idleTimer: NodeJS.Timeout | undefined
    let ended = false
    let finished = false
    let readTotalBytes = 0

    const resetIdle = (): void => {
      if (idleTimer) clearTimeout(idleTimer)
      idleTimer = setTimeout(
        () => {
          failOperation(
            new LocalAiTransportError('TIMEOUT_IDLE', 'stream', 'El flujo dejó de enviar contenido efectivo', {
              retriable: false
            })
          )
        },
        Math.max(1, options.timeouts.idleMs)
      )
    }

    const finalCleanup = (): void => {
      if (idleTimer) {
        clearTimeout(idleTimer)
        idleTimer = undefined
      }
      cleanupTimersAndListeners()
      streamFail = null
      streamCleanup = null
    }

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        streamFail = (error: Error) => {
          if (finished) return
          finished = true
          finalCleanup()
          try {
            controller.error(error)
          } catch {
            // stream may already be cancelled/closed
          }
        }
        streamCleanup = finalCleanup
        response.on('data', (chunk: Buffer | string) => {
          if (finished) return
          const buffer = typeof chunk === 'string' ? Buffer.from(chunk) : chunk
          readTotalBytes += buffer.length
          if (readTotalBytes > maxBytes) {
            failOperation(
              new LocalAiTransportError('SIZE_LIMIT', 'stream', 'La respuesta excede el límite permitido', {
                retriable: false
              })
            )
            return
          }
          if (detector.push(buffer)) resetIdle()
          try {
            controller.enqueue(new Uint8Array(buffer))
          } catch {
            return
          }
          if (controller.desiredSize !== null && controller.desiredSize <= 0) {
            response.pause()
          }
        })
        response.on('end', () => {
          if (finished) return
          ended = true
          finished = true
          finalCleanup()
          try {
            controller.close()
          } catch {
            // ignore
          }
        })
        response.on('aborted', () => {
          if (finished) return
          failOperation(
            new LocalAiTransportError('UNKNOWN', 'stream', 'La conexión se cerró antes de completar la respuesta', {
              retriable: true
            })
          )
        })
        response.on('error', (error) => {
          if (finished) return
          failOperation(abortedError ?? mapNodeError(error))
        })
        response.on('close', () => {
          if (finished || ended) return
          failOperation(
            new LocalAiTransportError('UNKNOWN', 'stream', 'La conexión se cerró antes de completar la respuesta', {
              retriable: true
            })
          )
        })
        resetIdle()
        // Keep backpressure: consumers pull data on demand.
        response.pause()
      },
      pull() {
        if (!finished && activeResponse) activeResponse.resume()
      },
      cancel() {
        if (!finished) {
          finished = true
          finalCleanup()
          activeResponse?.destroy()
          activeRequest?.destroy()
        }
      }
    })

    // If the operation already failed (e.g. size limit), surface the error now.
    if (abortedError && streamFail) {
      streamFail(abortedError)
    }

    void target
    return new Response(stream, {
      status,
      statusText: response.statusMessage ?? '',
      headers: responseHeaders
    })
  }

  try {
    let redirects = 0
    while (true) {
      const target = await authorize(currentUrl)
      if (abortedError) throw abortedError
      const hop = await openHop(target)
      if (abortedError) throw abortedError
      if (hop.kind === 'redirect') {
        if (!hop.location) {
          throw new LocalAiTransportError('INVALID_RESPONSE', 'http', 'La redirección no incluyó un destino')
        }
        if (redirects >= maxRedirects) {
          throw new LocalAiTransportError('REDIRECT_BLOCKED', 'http', 'Demasiadas redirecciones', {
            decision: 'blocked_redirect'
          })
        }
        let nextUrl: URL
        try {
          nextUrl = resolveLocalAiRedirect(hop.url, hop.location)
        } catch (error) {
          throw error instanceof LocalAiTransportError ? error : new LocalAiTransportError('REDIRECT_BLOCKED', 'http')
        }
        phaseRef.streaming = false
        if (shouldSwitchToGet(hop.status ?? 0, currentMethod)) {
          currentMethod = 'GET'
          currentBody = undefined
          headers = stripBodyHeaders(headers)
        }
        currentUrl = nextUrl.toString()
        redirects += 1
        continue
      }
      if (!hop.response) {
        throw new LocalAiTransportError('INVALID_RESPONSE', 'http', 'Respuesta vacía del servidor')
      }
      return createFinalResponse(hop, target)
    }
  } catch (error) {
    const mapped = error instanceof LocalAiTransportError ? error : mapNodeError(error)
    if (!abortedError) failOperation(mapped)
    else cleanupTimersAndListeners()
    throw mapped
  }
}

export function createLocalAiFetch(options: LocalAiFetchOptions): LocalAiFetch {
  return (input, init) => localAiFetch(input, init, options)
}

export type LocalAiFetchDiagnostics = {
  readonly transportClass: NetworkTransportClass
}
