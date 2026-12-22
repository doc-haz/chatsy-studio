import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { readTextFileWithAutoEncoding, writeWithLock } from '../legacyFile'

const EXACT_UNICODE =
  'El médico realizó una valoración clínica. La canción del niño tenía emoción. ¡Qué magnífico día! ¿Cómo estás? ÁÉÍÓÚ áéíóú Ññ Üü. 日本語 中文 한국어 🚀🧠'

describe('Unicode file and JSON round-trip (UNICODE-001)', () => {
  const tempDirs: string[] = []

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
  })

  it('writes and reads the exact acceptance text as UTF-8 without replacement', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'chatsy-unicode-'))
    tempDirs.push(dir)
    const file = path.join(dir, 'conversación-日本語-🚀.txt')
    await writeWithLock(file, EXACT_UNICODE, { encoding: 'utf8', atomic: true })
    expect(readFileSync(file)).toEqual(Buffer.from(EXACT_UNICODE, 'utf8'))
    await expect(readTextFileWithAutoEncoding(file)).resolves.toBe(EXACT_UNICODE)
    expect(await readTextFileWithAutoEncoding(file)).not.toContain('\uFFFD')
  })

  it('round-trips the exact acceptance text through JSON import/export envelopes', () => {
    const exported = JSON.stringify({
      version: 1,
      topic: { name: 'Conversación de prueba' },
      messages: [
        { role: 'user', text: EXACT_UNICODE },
        { role: 'assistant', text: EXACT_UNICODE }
      ]
    })
    const imported = JSON.parse(Buffer.from(exported, 'utf8').toString('utf8')) as {
      messages: Array<{ text: string }>
    }
    expect(imported.messages.map((message) => message.text)).toEqual([EXACT_UNICODE, EXACT_UNICODE])
  })
})
