import path from 'node:path'

import { CHATSY_VERSION } from '@shared/utils/constants'

import { UpdaterError } from './errors'
import { assertNotSymlink, ensureSafeDirectory, fsyncDirBestEffort } from './fs'
import fs from './updaterFs'

export const UPDATER_USER_AGENT = `CHATSY-STUDIO-NativeUpdater/${CHATSY_VERSION}`
const DEFAULT_MAX_REDIRECTS = 5
const JSON_MAX_BYTES = 1024 * 1024
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])

export type UpdaterFetch = (url: string, init: RequestInit) => Promise<Response>

export interface HttpRequestOptions {
  readonly maxBytes?: number
  readonly timeoutMs?: number
  readonly signal?: AbortSignal
}

export interface DownloadProgress {
  readonly receivedBytes: number
  readonly totalBytes: number
  readonly percent: number
}

export interface DownloadOptions extends HttpRequestOptions {
  readonly expectedSize: number
  readonly onProgress?: (progress: DownloadProgress) => void
  readonly resume?: boolean
}

interface ResumeMetadata {
  readonly url: string
  readonly expectedSize: number
}

function validateHttpsUrl(value: string, allowedHosts?: readonly string[]): URL {
  let url: URL
  try {
    url = new URL(value)
  } catch (error) {
    throw new UpdaterError('INSECURE_URL', 'URL is not valid', { cause: error })
  }
  if (url.protocol !== 'https:') {
    throw new UpdaterError('INSECURE_URL', `Only HTTPS URLs are allowed (received ${url.protocol})`)
  }
  if (url.username || url.password) {
    throw new UpdaterError('INSECURE_URL', 'URLs with embedded credentials are rejected')
  }
  if (url.hash) throw new UpdaterError('INSECURE_URL', 'URL fragments are not allowed')
  if (allowedHosts && allowedHosts.length > 0) {
    const hostname = url.hostname.toLowerCase()
    const allowed = allowedHosts.some((candidate) => candidate.toLowerCase() === hostname)
    if (!allowed) {
      throw new UpdaterError('HOST_NOT_ALLOWED', `Download host is not in allowlist: ${hostname}`)
    }
  }
  return url
}

function sanitizeUrl(url: string): string {
  try {
    const parsed = new URL(url)
    return `${parsed.origin}${parsed.pathname}`
  } catch {
    return '[invalid-url]'
  }
}

function createCombinedSignal(signal: AbortSignal | undefined, timeoutMs: number | undefined): AbortSignal {
  const timeoutSignal =
    timeoutMs && timeoutMs > 0 && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(timeoutMs) : null
  if (signal && timeoutSignal) return AbortSignal.any([signal, timeoutSignal])
  if (signal) return signal
  if (timeoutSignal) return timeoutSignal
  return new AbortController().signal
}

function classifyNetworkError(error: unknown, callerSignal?: AbortSignal): UpdaterError {
  if (callerSignal?.aborted) return new UpdaterError('DOWNLOAD_CANCELLED', 'Download cancelled', { cause: error })
  if (error instanceof UpdaterError) return error
  const name = error instanceof Error ? error.name : ''
  if (name === 'TimeoutError' || name === 'AbortError') {
    return new UpdaterError('DOWNLOAD_FAILED', 'Network request timed out or was aborted', { cause: error })
  }
  return new UpdaterError('DOWNLOAD_FAILED', 'Network request failed', { cause: error })
}

async function readResponseBytes(response: Response, maxBytes: number, signal?: AbortSignal): Promise<Buffer> {
  const declaredHeader = response.headers.get('content-length')
  const declared = declaredHeader === null ? Number.NaN : Number(declaredHeader)
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new UpdaterError('RESPONSE_TOO_LARGE', `Response exceeds the ${maxBytes}-byte limit`)
  }
  if (!response.body) {
    const buffer = Buffer.from(await response.arrayBuffer())
    if (buffer.byteLength > maxBytes) {
      throw new UpdaterError('RESPONSE_TOO_LARGE', `Response exceeds the ${maxBytes}-byte limit`)
    }
    return buffer
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      if (signal?.aborted) throw new UpdaterError('DOWNLOAD_CANCELLED', 'Request cancelled')
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined)
        throw new UpdaterError('RESPONSE_TOO_LARGE', `Response exceeds the ${maxBytes}-byte limit`)
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)))
}

export class UpdaterHttpClient {
  private readonly fetchImpl: UpdaterFetch
  private readonly maxRedirects: number
  private readonly allowedHosts?: readonly string[]

  constructor(
    options: {
      readonly fetchImpl?: UpdaterFetch
      readonly maxRedirects?: number
      readonly allowedHosts?: readonly string[]
    } = {}
  ) {
    this.fetchImpl =
      options.fetchImpl ??
      ((url, init) => {
        if (typeof globalThis.fetch !== 'function') {
          return Promise.reject(new UpdaterError('DOWNLOAD_FAILED', 'Fetch API is unavailable'))
        }
        return globalThis.fetch(url, init)
      })
    this.maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS
    this.allowedHosts = options.allowedHosts
  }

  private async fetchWithValidatedRedirects(
    initialUrl: string,
    init: { headers?: Record<string, string>; signal: AbortSignal }
  ): Promise<{ response: Response; finalUrl: string }> {
    let currentUrl = validateHttpsUrl(initialUrl, this.allowedHosts)
    for (let redirects = 0; redirects <= this.maxRedirects; redirects += 1) {
      let response: Response
      try {
        response = await this.fetchImpl(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'User-Agent': UPDATER_USER_AGENT,
            'Cache-Control': 'no-store',
            ...init.headers
          },
          signal: init.signal
        })
      } catch (error) {
        throw classifyNetworkError(error, init.signal)
      }
      if (REDIRECT_STATUSES.has(response.status)) {
        if (redirects === this.maxRedirects) {
          throw new UpdaterError('REDIRECT_INVALID', 'Too many redirects')
        }
        const location = response.headers.get('location')
        if (!location) throw new UpdaterError('REDIRECT_INVALID', 'Redirect response has no Location header')
        let next: URL
        try {
          next = validateHttpsUrl(new URL(location, currentUrl).toString(), this.allowedHosts)
        } catch (error) {
          if (error instanceof UpdaterError && error.code === 'HOST_NOT_ALLOWED') {
            throw new UpdaterError('REDIRECT_INVALID', `Redirect target host is not allowed`, { cause: error })
          }
          throw new UpdaterError('REDIRECT_INVALID', 'Redirect target is not a valid HTTPS URL', { cause: error })
        }
        currentUrl = next
        continue
      }
      return { response, finalUrl: currentUrl.toString() }
    }
    throw new UpdaterError('REDIRECT_INVALID', 'Too many redirects')
  }

  async fetchBytes(url: string, options: HttpRequestOptions = {}): Promise<{ bytes: Buffer; finalUrl: string }> {
    const maxBytes = options.maxBytes ?? JSON_MAX_BYTES
    const signal = createCombinedSignal(options.signal, options.timeoutMs ?? 20_000)
    const { response, finalUrl } = await this.fetchWithValidatedRedirects(url, { signal })
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined)
      throw new UpdaterError('HTTP_ERROR', `HTTP ${response.status} for ${sanitizeUrl(url)}`)
    }
    try {
      const bytes = await readResponseBytes(response, maxBytes, options.signal)
      return { bytes, finalUrl }
    } catch (error) {
      throw classifyNetworkError(error, options.signal)
    }
  }

  async downloadToFile(
    url: string,
    targetPath: string,
    options: DownloadOptions
  ): Promise<{
    readonly size: number
    readonly resumedFrom: number
  }> {
    const parsedUrl = validateHttpsUrl(url, this.allowedHosts)
    const expectedSize = options.expectedSize
    if (!Number.isSafeInteger(expectedSize) || expectedSize <= 0) {
      throw new UpdaterError('INVALID_ARGUMENT', 'expectedSize must be a positive integer')
    }
    const maxBytes = options.maxBytes ?? expectedSize
    if (expectedSize > maxBytes) {
      throw new UpdaterError('SIZE_MISMATCH', 'Expected size exceeds the configured maximum')
    }
    const resolvedTarget = path.resolve(targetPath)
    ensureSafeDirectory(path.dirname(resolvedTarget))
    const existingTarget = assertNotSymlink(resolvedTarget)
    if (existingTarget && existingTarget.size === expectedSize) {
      return { size: expectedSize, resumedFrom: expectedSize }
    }
    const partPath = `${resolvedTarget}.part`
    const metaPath = `${partPath}.meta.json`
    let rangeStart = 0
    if (options.resume !== false) {
      rangeStart = this.readResumeState(partPath, metaPath, parsedUrl.toString(), expectedSize)
    } else {
      this.removePartialFiles(partPath, metaPath)
    }
    const timeoutMs = options.timeoutMs ?? 30 * 60 * 1000
    const signal = createCombinedSignal(options.signal, timeoutMs)
    this.writeResumeMetadata(metaPath, { url: parsedUrl.toString(), expectedSize })
    let restartWithoutRange = false
    let resumedFrom = rangeStart

    while (true) {
      const requestRange = !restartWithoutRange ? rangeStart : 0
      const { response } = await this.fetchWithValidatedRedirects(parsedUrl.toString(), {
        headers: requestRange > 0 ? { Range: `bytes=${requestRange}-` } : undefined,
        signal
      })

      if (response.status === 416 && requestRange > 0 && !restartWithoutRange) {
        await response.body?.cancel().catch(() => undefined)
        this.removePartialFiles(partPath, metaPath)
        this.writeResumeMetadata(metaPath, { url: parsedUrl.toString(), expectedSize })
        rangeStart = 0
        resumedFrom = 0
        restartWithoutRange = true
        continue
      }
      if (requestRange > 0 && response.status === 200) {
        // Server ignored Range: restart cleanly from zero.
        rangeStart = 0
        resumedFrom = 0
      } else if (requestRange > 0 && response.status === 206) {
        const contentRange = response.headers.get('content-range') ?? ''
        const match = /^bytes (\d+)-(\d+)\/(\d+|\*)$/.exec(contentRange)
        if (!match || Number(match[1]) !== requestRange) {
          await response.body?.cancel().catch(() => undefined)
          this.removePartialFiles(partPath, metaPath)
          throw new UpdaterError('HTTP_ERROR', 'Server returned an invalid Content-Range for resumed download')
        }
        if (match[3] !== '*' && Number(match[3]) !== expectedSize) {
          await response.body?.cancel().catch(() => undefined)
          this.removePartialFiles(partPath, metaPath)
          throw new UpdaterError('SIZE_MISMATCH', 'Server resource size does not match the signed manifest')
        }
      }
      if (requestRange > 0 && response.status !== 206 && response.status !== 200) {
        await response.body?.cancel().catch(() => undefined)
        throw new UpdaterError('HTTP_ERROR', `HTTP ${response.status} while resuming download`)
      }
      if (response.status !== 200 && response.status !== 206) {
        await response.body?.cancel().catch(() => undefined)
        throw new UpdaterError('HTTP_ERROR', `HTTP ${response.status} for ${sanitizeUrl(url)}`)
      }
      const contentLengthHeader = response.headers.get('content-length')
      const declared = contentLengthHeader === null ? Number.NaN : Number(contentLengthHeader)
      const expectedRemaining = expectedSize - rangeStart
      if (Number.isFinite(declared) && declared !== expectedRemaining) {
        await response.body?.cancel().catch(() => undefined)
        throw new UpdaterError('SIZE_MISMATCH', 'Content-Length does not match the signed manifest size')
      }
      if (!response.body) {
        throw new UpdaterError('DOWNLOAD_FAILED', 'Download response has no body')
      }

      const fd = fs.openSync(partPath, rangeStart > 0 ? 'r+' : 'w', 0o600)
      let received = rangeStart
      let completed = false
      try {
        if (rangeStart > 0) fs.ftruncateSync(fd, rangeStart)
        const reader = response.body.getReader()
        try {
          while (true) {
            if (options.signal?.aborted) throw new UpdaterError('DOWNLOAD_CANCELLED', 'Download cancelled')
            const { done, value } = await reader.read()
            if (done) break
            if (received + value.byteLength > expectedSize) {
              await reader.cancel().catch(() => undefined)
              throw new UpdaterError('SIZE_MISMATCH', 'Downloaded bytes exceed the signed manifest size')
            }
            const chunk = Buffer.from(value)
            let written = 0
            while (written < chunk.length) {
              written += fs.writeSync(fd, chunk, written, chunk.length - written, received + written)
            }
            received += chunk.length
            options.onProgress?.({
              receivedBytes: received,
              totalBytes: expectedSize,
              percent: Math.min(100, Math.round((received / expectedSize) * 1000) / 10)
            })
          }
        } finally {
          reader.releaseLock()
        }
        fs.fsyncSync(fd)
        completed = true
      } catch (error) {
        if (error instanceof UpdaterError) throw error
        throw classifyNetworkError(error, options.signal)
      } finally {
        fs.closeSync(fd)
        if (!completed) {
          // Preserve a verified-prefix .part only for resumable interruptions; caller cancels cleanup explicitly.
          try {
            const stat = fs.statSync(partPath)
            if (stat.size < rangeStart || stat.size > expectedSize) this.removePartialFiles(partPath, metaPath)
          } catch {
            // ignore stat failure during error handling
          }
        }
      }
      if (received !== expectedSize) {
        throw new UpdaterError('SIZE_MISMATCH', `Downloaded ${received} bytes; manifest declares ${expectedSize}`)
      }
      fs.renameSync(partPath, resolvedTarget)
      fs.rmSync(metaPath, { force: true })
      fsyncDirBestEffort(path.dirname(resolvedTarget))
      return { size: expectedSize, resumedFrom }
    }
  }

  private readResumeState(partPath: string, metaPath: string, url: string, expectedSize: number): number {
    try {
      const partStats = assertNotSymlink(partPath)
      const metaStats = assertNotSymlink(metaPath)
      if (!partStats || !metaStats || !partStats.isFile() || !metaStats.isFile()) {
        this.removePartialFiles(partPath, metaPath)
        return 0
      }
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Partial<ResumeMetadata>
      if (meta.url !== url || meta.expectedSize !== expectedSize) {
        this.removePartialFiles(partPath, metaPath)
        return 0
      }
      if (partStats.size <= 0 || partStats.size >= expectedSize) {
        this.removePartialFiles(partPath, metaPath)
        return 0
      }
      return partStats.size
    } catch (error) {
      if (error instanceof UpdaterError) throw error
      this.removePartialFiles(partPath, metaPath)
      return 0
    }
  }

  private writeResumeMetadata(metaPath: string, metadata: ResumeMetadata): void {
    fs.writeFileSync(metaPath, `${JSON.stringify(metadata)}\n`, { encoding: 'utf8', mode: 0o600 })
  }

  private removePartialFiles(partPath: string, metaPath: string): void {
    fs.rmSync(partPath, { force: true })
    fs.rmSync(metaPath, { force: true })
  }
}
