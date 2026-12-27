import { describe, expect, it, vi } from 'vitest'

import { withResponsesSseNormalizer } from '../responsesSseNormalizer'

function sseResponse(parts: string[]): Response {
  const encoder = new TextEncoder()
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const part of parts) controller.enqueue(encoder.encode(part))
        controller.close()
      }
    }),
    { headers: { 'content-type': 'text/event-stream; charset=utf-8' } }
  )
}

async function readText(response: Response): Promise<string> {
  return new Response(response.body).text()
}

describe('withResponsesSseNormalizer', () => {
  it('preserves non-SSE or unsuccessful responses untouched', async () => {
    const json = new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } })
    const fetch = vi.fn<typeof globalThis.fetch>(async () => json)
    const wrapped = withResponsesSseNormalizer(fetch)
    expect(await wrapped('https://example.com/responses', { method: 'POST' })).toBe(json)
    expect(fetch).toHaveBeenCalledTimes(1)

    const failed = new Response('event: error\ndata: {}\n\n', {
      status: 500,
      headers: { 'content-type': 'text/event-stream' }
    })
    const wrappedFailed = withResponsesSseNormalizer(async () => failed)
    expect(await wrappedFailed('https://example.com/responses', { method: 'POST' })).toBe(failed)
  })

  it('drops empty data frames while preserving wrapped keepalives, [DONE], and valid frames', async () => {
    const source = sseResponse([
      'data: \n\n',
      'data: : keepalive\n\n',
      'event: response.output_text.delta\ndata: {"type":"response.output_text.delta","delta":"A"}\n\n',
      'data: [DONE]\n\n'
    ])
    const wrapped = withResponsesSseNormalizer(async () => source)
    const text = await readText(await wrapped('https://example.com/responses', { method: 'POST' }))
    expect(text).not.toContain('data: \n')
    expect(text).toContain('data: : keepalive\n\n')
    expect(text).toContain('data: [DONE]\n\n')
    expect(text).toContain('"delta":"A"')
  })

  it('backfills missing JSON type from the SSE event header across chunk boundaries', async () => {
    const source = sseResponse([
      'event: response.output_text.delta\ndata: {"delta":"hel',
      'lo","sequence_number":1}\n\nnext',
      'event: response.output_text.done\ndata: {"type":"response.output_text.done","text":"hello"}\n\n'
    ])
    const wrapped = withResponsesSseNormalizer(async () => source)
    const response = await wrapped('https://example.com/responses', { method: 'POST' })
    expect(response.headers.get('content-type')).toBe('text/event-stream; charset=utf-8')
    const text = await readText(response)
    expect(text).toContain('data: {"type":"response.output_text.delta","delta":"hello","sequence_number":1}')
    expect(text).toContain('data: {"type":"response.output_text.done","text":"hello"}')
  })

  it('leaves non-JSON data frames unchanged', async () => {
    const source = sseResponse(['event: message\ndata: not-json\n\n'])
    const wrapped = withResponsesSseNormalizer(async () => source)
    const text = await readText(await wrapped('https://example.com/responses', { method: 'POST' }))
    expect(text).toBe('event: message\ndata: not-json\n\n')
  })
})
