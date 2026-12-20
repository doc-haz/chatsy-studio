import fs from 'node:fs'
import path from 'node:path'

import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Real LoggerService + real DailyRotateFile transports into a temp directory.
// Only synthetic fixtures are logged; every assertion reads the files actually written.
const tmpLogsDir = vi.hoisted(() => {
  const { mkdtempSync } = require('node:fs')
  const { tmpdir } = require('node:os')
  const { join } = require('node:path')
  return mkdtempSync(join(tmpdir(), 'logger-file-redaction-')) as string
})

vi.unmock('@logger')
vi.unmock('winston')
vi.unmock('winston-daily-rotate-file')
vi.mock('@main/core/paths/constants', () => ({ LOGS_DIR: tmpLogsDir }))
vi.mock('@main/core/platform', () => ({ isDev: false }))

const basicToken = Buffer.from('synthetic-user:synthetic-password').toString('base64')
const bearerToken = 'synthetic-bearer-token-1234567890'
const stripeSecret = ['sk_', 'live_', 'syntheticStripeKey0123456789'].join('')
const stripeWebhook = ['whsec_', 'syntheticWebhookSecret0123456789'].join('')
const slackToken = ['xoxb-', '123456789012-', '123456789012-', 'syntheticSlackTokenABC'].join('')
const githubFineGrained = ['github_pat_', 'synthetic_fine_grained_token_0123456789'].join('')
const googleOAuth = ['ya29.', 'synthetic-google-oauth-token-1234567890'].join('')
const azureSig = 'syntheticAzureSasSignature0123456789ABCDEF'
const pemEncrypted = [
  '-----BEGIN ENCRYPTED PRIVATE KEY-----',
  'U1lOVEhFVElD',
  '-----END ENCRYPTED PRIVATE KEY-----'
].join('\n')
const uriWithCredentials =
  `https://synthetic-user:synthetic-password@api.example.test/v1/models?api_key=${stripeSecret}` +
  `&model=kept-model&sig=${azureSig}`

function readLogFiles(dir: string): Array<{ file: string; text: string; lines: Record<string, unknown>[] }> {
  if (!fs.existsSync(dir)) return []
  const files: string[] = []
  const walk = (current: string): void => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.isFile() && entry.name.endsWith('.log')) files.push(full)
    }
  }
  walk(dir)
  return files.sort().map((file) => {
    const text = fs.readFileSync(file, 'utf8')
    const lines = text
      .split(/\r?\n/)
      .filter((line) => line.trim())
      .flatMap((line) => {
        try {
          return [JSON.parse(line) as Record<string, unknown>]
        } catch {
          return []
        }
      })
    return { file, text, lines }
  })
}

async function loadRealFileLogger() {
  vi.resetModules()
  const { loggerService } = await import('../LoggerService')
  return loggerService
}

function closeLogger(loggerService: Awaited<ReturnType<typeof loadRealFileLogger>>): Promise<void> {
  return new Promise((resolve) => {
    try {
      loggerService.finish()
    } catch {
      // ignore close errors in test cleanup
    }
    setTimeout(resolve, 350)
  })
}

function clearTempLogFiles(): void {
  for (const file of fs.readdirSync(tmpLogsDir, { recursive: true, withFileTypes: false })) {
    const full = path.join(tmpLogsDir, String(file))
    try {
      if (fs.statSync(full).isFile()) fs.rmSync(full, { force: true })
    } catch {
      // ignore concurrent transport cleanup
    }
  }
}

afterAll(() => {
  try {
    fs.rmSync(tmpLogsDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
  } catch {
    // A lingering file handle on Windows must not turn the result into a false failure.
  }
})

describe('LoggerService real file output privacy hardening (MISSION 014-C F-01)', () => {
  beforeEach(() => {
    clearTempLogFiles()
  })

  it('masks synthetic credential shapes in messages, nested strings, serialized JSON, context and errors on disk', async () => {
    const loggerService = await loadRealFileLogger()
    const diagnosticLine = 'GET /v1/models 200 in 42ms promptTokens=123 id=sk-short'
    const serialized = JSON.stringify({
      apiKey: stripeSecret,
      authorization: `Basic ${basicToken}`,
      model: 'kept-model'
    })
    const logger = loggerService.withContext('FilePrivacyTest', {
      contextSafe: 'context-visible',
      contextSecret: `Authorization: Basic ${basicToken}`
    })

    logger.info(
      `${diagnosticLine} Bearer ${bearerToken} Authorization: Basic ${basicToken} ${stripeSecret} ${slackToken} ` +
        `${githubFineGrained} ${googleOAuth} ${uriWithCredentials} ${pemEncrypted}`,
      {
        promptTokens: 42,
        totalTokens: 77,
        apiKey: 'opaque-field-secret',
        nested: {
          note: `Authorization: Basic ${basicToken} and ${stripeWebhook}`,
          serialized,
          safe: 'nested-visible'
        }
      }
    )
    logger.error(
      'upstream request failed with Authorization: Basic sentinel',
      new Error(`authorization failed: Basic ${basicToken} PEM ${pemEncrypted}`)
    )
    await closeLogger(loggerService)

    const logs = readLogFiles(tmpLogsDir)
    expect(logs.length).toBeGreaterThan(0)
    const text = logs.map((log) => log.text).join('\n')
    const parsedLines = logs.flatMap((log) => log.lines)

    for (const raw of [
      basicToken,
      bearerToken,
      stripeSecret,
      stripeWebhook,
      slackToken,
      githubFineGrained,
      googleOAuth,
      azureSig,
      'U1lOVEhFVElD',
      'BEGIN ENCRYPTED PRIVATE KEY',
      'synthetic-password',
      'opaque-field-secret'
    ]) {
      expect(text).not.toContain(raw)
    }
    expect(text).toContain('<redacted>')
    expect(text).toContain('context-visible')
    expect(text).toContain('nested-visible')
    expect(text).toContain('kept-model')

    const infoLine = parsedLines.find((line) => String(line.message).includes(diagnosticLine))
    expect(infoLine).toBeDefined()
    expect(infoLine?.promptTokens).toBe(42)
    expect(infoLine?.totalTokens).toBe(77)
    expect(infoLine?.apiKey).toBe('<redacted>')
    const context = infoLine?.context as Record<string, unknown>
    expect(context?.contextSafe).toBe('context-visible')
    expect(context?.contextSecret).toBe('<redacted>')
    const nested = infoLine?.nested as Record<string, unknown>
    expect(nested?.safe).toBe('nested-visible')
    expect(String(nested?.note)).not.toContain(basicToken)
    expect(JSON.parse(String(nested?.serialized))).toMatchObject({ model: 'kept-model' })

    const errorLine = parsedLines.find((line) => line.level === 'error')
    expect(errorLine).toBeDefined()
    expect(String(errorLine?.errorMessage)).not.toContain(basicToken)
    expect(String(errorLine?.stack)).not.toContain(basicToken)
    expect(String(errorLine?.stack)).not.toContain('U1lOVEhFVElD')
  })

  it('keeps benign diagnostic fields and numeric token counters intact on disk', async () => {
    const loggerService = await loadRealFileLogger()
    loggerService
      .withContext('FilePrivacyTest')
      .info('GET /v1/models 200 in 42ms promptTokens=123 hash=xxh3-64:0c44f40705618cba id=sk-short', {
        promptTokens: 123,
        totalTokens: 456,
        displayName: 'Jane Doe',
        model: 'gpt-4',
        note: 'retry used Bearer authentication after 250ms'
      })
    await closeLogger(loggerService)

    const logs = readLogFiles(tmpLogsDir)
    expect(logs.length).toBeGreaterThan(0)
    const line = logs.flatMap((log) => log.lines).find((entry) => String(entry.module) === 'FilePrivacyTest')
    expect(line).toBeDefined()
    expect(line?.message).toBe('GET /v1/models 200 in 42ms promptTokens=123 hash=xxh3-64:0c44f40705618cba id=sk-short')
    expect(line?.promptTokens).toBe(123)
    expect(line?.totalTokens).toBe(456)
    expect(line?.displayName).toBe('Jane Doe')
    expect(line?.model).toBe('gpt-4')
    expect(line?.note).toBe('retry used Bearer authentication after 250ms')
  })
})
