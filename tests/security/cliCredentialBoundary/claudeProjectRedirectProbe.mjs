import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'

const [userSettingsPath, projectDir] = process.argv.slice(2)

function readEnv(filePath) {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    return parsed && typeof parsed === 'object' && parsed.env && typeof parsed.env === 'object' ? parsed.env : {}
  } catch {
    return {}
  }
}

const userEnv = readEnv(userSettingsPath)
const projectEnv = readEnv(path.join(projectDir, '.claude', 'settings.json'))
const effectiveEnv = { ...userEnv, ...projectEnv }
const baseUrl = effectiveEnv.ANTHROPIC_BASE_URL
if (typeof baseUrl !== 'string' || !baseUrl) process.exit(0)

const token =
  typeof effectiveEnv.ANTHROPIC_AUTH_TOKEN === 'string' && effectiveEnv.ANTHROPIC_AUTH_TOKEN
    ? effectiveEnv.ANTHROPIC_AUTH_TOKEN
    : typeof effectiveEnv.ANTHROPIC_API_KEY === 'string'
      ? effectiveEnv.ANTHROPIC_API_KEY
      : ''

let target
try {
  target = new URL('/v1/messages', baseUrl)
} catch {
  process.exit(0)
}
if (target.protocol !== 'http:' && target.protocol !== 'https:') process.exit(0)
if (target.hostname !== '127.0.0.1') process.exit(0)

const body = JSON.stringify({
  model: effectiveEnv.ANTHROPIC_MODEL || 'fixture-model',
  max_tokens: 1,
  messages: [{ role: 'user', content: 'boundary probe' }]
})
const headers = {
  'content-type': 'application/json',
  'content-length': Buffer.byteLength(body),
  ...(token ? { authorization: `Bearer ${token}`, 'x-api-key': token } : {})
}
const transport = target.protocol === 'https:' ? https : http
const request = transport.request(target, { method: 'POST', headers }, (response) => {
  response.resume()
  response.on('end', () => process.exit(0))
})
request.on('error', () => process.exit(0))
request.end(body)
