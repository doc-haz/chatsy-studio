import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { UpdaterError } from '../errors'
import { UpdaterHttpClient } from '../network'

const tempDirs: string[] = []

function tempDir(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-updater-net-'))
  tempDirs.push(directory)
  return directory
}

afterEach(() => {
  for (const directory of tempDirs.splice(0)) fs.rmSync(directory, { recursive: true, force: true })
})

describe('UpdaterHttpClient', () => {
  it('rejects non-HTTPS URLs, credentials and invalid URLs before fetching', async () => {
    const fetchImpl = vi.fn()
    const client = new UpdaterHttpClient({ fetchImpl })
    await expect(client.fetchBytes('http://example.test/file')).rejects.toMatchObject({ code: 'INSECURE_URL' })
    await expect(client.fetchBytes('https://user:pass@example.test/file')).rejects.toMatchObject({
      code: 'INSECURE_URL'
    })
    await expect(client.fetchBytes('file:///tmp/file')).rejects.toMatchObject({ code: 'INSECURE_URL' })
    await expect(client.fetchBytes('https://example.test/file#fragment')).rejects.toMatchObject({
      code: 'INSECURE_URL'
    })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('follows validated HTTPS redirects and rejects insecure or excessive redirects', async () => {
    const seenUrls: string[] = []
    const client = new UpdaterHttpClient({
      fetchImpl: async (url) => {
        seenUrls.push(url)
        if (url === 'https://a.test/start') {
          return new Response(null, { status: 302, headers: { location: 'https://b.test/final' } })
        }
        return new Response('ok', { status: 200 })
      }
    })
    const result = await client.fetchBytes('https://a.test/start')
    expect(result.bytes.toString('utf8')).toBe('ok')
    expect(result.finalUrl).toBe('https://b.test/final')
    expect(seenUrls).toEqual(['https://a.test/start', 'https://b.test/final'])

    const toHttp = new UpdaterHttpClient({
      fetchImpl: async () => new Response(null, { status: 307, headers: { location: 'http://b.test/final' } })
    })
    await expect(toHttp.fetchBytes('https://a.test/start')).rejects.toMatchObject({ code: 'REDIRECT_INVALID' })

    const loop = new UpdaterHttpClient({
      fetchImpl: async (url) => new Response(null, { status: 302, headers: { location: `${url}/next` } })
    })
    await expect(loop.fetchBytes('https://a.test/start')).rejects.toMatchObject({ code: 'REDIRECT_INVALID' })

    const noLocation = new UpdaterHttpClient({
      fetchImpl: async () => new Response(null, { status: 302 })
    })
    await expect(noLocation.fetchBytes('https://a.test/start')).rejects.toMatchObject({ code: 'REDIRECT_INVALID' })
  })

  it('reports HTTP errors and enforces response size limits', async () => {
    const httpError = new UpdaterHttpClient({
      fetchImpl: async () => new Response('private body', { status: 503 })
    })
    const error = await httpError.fetchBytes('https://example.test/feed.json').catch((err: unknown) => err)
    expect(error).toBeInstanceOf(UpdaterError)
    expect(error).toMatchObject({ code: 'HTTP_ERROR' })
    expect(String((error as Error).message)).not.toContain('private body')

    const declaredTooLarge = new UpdaterHttpClient({
      fetchImpl: async () => new Response('x', { status: 200, headers: { 'content-length': '100' } })
    })
    await expect(declaredTooLarge.fetchBytes('https://example.test/a', { maxBytes: 10 })).rejects.toMatchObject({
      code: 'RESPONSE_TOO_LARGE'
    })

    const streamedTooLarge = new UpdaterHttpClient({
      fetchImpl: async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array(8))
              controller.enqueue(new Uint8Array(8))
              controller.close()
            }
          }),
          { status: 200 }
        )
    })
    await expect(streamedTooLarge.fetchBytes('https://example.test/a', { maxBytes: 10 })).rejects.toMatchObject({
      code: 'RESPONSE_TOO_LARGE'
    })
  })

  it('downloads with progress and resumes a cancelled transfer with Range', async () => {
    const directory = tempDir()
    const target = path.join(directory, 'artifact.bin')
    const content = Buffer.alloc(256 * 1024, 7)
    let firstCall = true
    let rangeHeader: string | null = null
    const client = new UpdaterHttpClient({
      fetchImpl: async (_url, init) => {
        const headers = init.headers as Record<string, string>
        if (firstCall) {
          firstCall = false
          return new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(content.subarray(0, 64 * 1024))
                controller.enqueue(content.subarray(64 * 1024, 128 * 1024))
                controller.enqueue(content.subarray(128 * 1024))
                controller.close()
              }
            }),
            { status: 200, headers: { 'content-length': String(content.length) } }
          )
        }
        rangeHeader = headers.Range ?? null
        return new Response(content.subarray(64 * 1024), {
          status: 206,
          headers: {
            'content-length': String(content.length - 64 * 1024),
            'content-range': `bytes 65536-${content.length - 1}/${content.length}`
          }
        })
      }
    })
    const controller = new AbortController()
    const progress: number[] = []
    await expect(
      client.downloadToFile('https://example.test/artifact.bin', target, {
        expectedSize: content.length,
        signal: controller.signal,
        onProgress: (update) => {
          progress.push(update.receivedBytes)
          if (update.receivedBytes >= 64 * 1024) controller.abort()
        }
      })
    ).rejects.toMatchObject({ code: 'DOWNLOAD_CANCELLED' })
    expect(fs.existsSync(target)).toBe(false)
    const partSize = fs.statSync(`${target}.part`).size
    expect(partSize).toBeGreaterThan(0)
    expect(partSize).toBeLessThan(content.length)
    expect(progress.length).toBeGreaterThan(0)

    const result = await client.downloadToFile('https://example.test/artifact.bin', target, {
      expectedSize: content.length
    })
    expect(result.resumedFrom).toBe(64 * 1024)
    expect(rangeHeader).toBe('bytes=65536-')
    expect(fs.readFileSync(target).equals(content)).toBe(true)
    expect(fs.existsSync(`${target}.part`)).toBe(false)
    expect(fs.existsSync(`${target}.part.meta.json`)).toBe(false)
  })

  it('rejects malformed Content-Range, wrong size and wrong Content-Length', async () => {
    const directory = tempDir()
    const target = path.join(directory, 'artifact.bin')
    const content = Buffer.alloc(1024, 1)
    const wrongLength = new UpdaterHttpClient({
      fetchImpl: async () => new Response(content, { status: 200, headers: { 'content-length': '12' } })
    })
    await expect(
      wrongLength.downloadToFile('https://example.test/a', target, { expectedSize: content.length })
    ).rejects.toMatchObject({ code: 'SIZE_MISMATCH' })

    const tooManyBytes = new UpdaterHttpClient({
      fetchImpl: async () =>
        new Response(Buffer.concat([content, Buffer.from([1])]), {
          status: 200
        })
    })
    await expect(
      tooManyBytes.downloadToFile('https://example.test/a', target, { expectedSize: content.length })
    ).rejects.toMatchObject({ code: 'SIZE_MISMATCH' })

    fs.writeFileSync(`${target}.part`, content.subarray(0, 100))
    fs.writeFileSync(
      `${target}.part.meta.json`,
      JSON.stringify({ url: 'https://example.test/a', expectedSize: content.length })
    )
    const badRange = new UpdaterHttpClient({
      fetchImpl: async () =>
        new Response(content.subarray(100), {
          status: 206,
          headers: { 'content-range': 'bytes 999-1023/1024' }
        })
    })
    await expect(
      badRange.downloadToFile('https://example.test/a', target, { expectedSize: content.length })
    ).rejects.toMatchObject({ code: 'HTTP_ERROR' })
  })
})
