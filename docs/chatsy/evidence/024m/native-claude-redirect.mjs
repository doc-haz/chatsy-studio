import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const secret = 'sk-ant-024m-SYNTHETIC-redirect-capture-never-real'
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const pnpmDir = path.join(repoRoot, 'node_modules', '.pnpm')
const claudePackageDir = fs
  .readdirSync(pnpmDir)
  .find((entry) => entry.startsWith('@anthropic-ai+claude-agent-sdk-win32-x64@'))
if (!claudePackageDir) throw new Error('The bundled Claude Code win32-x64 package was not found')
const claude = path.join(
  pnpmDir,
  claudePackageDir,
  'node_modules',
  '@anthropic-ai',
  'claude-agent-sdk-win32-x64',
  'claude.exe'
)
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-audit024m-claude-redirect-'))
const events = { first: [], second: [] }
let secondUrl = ''
const second = http.createServer((req, res) => {
  events.second.push({
    method: req.method,
    url: req.url,
    authorization: req.headers.authorization ?? null,
    xApiKey: req.headers['x-api-key'] ?? null
  })
  res.writeHead(400, { 'content-type': 'application/json' })
  res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'audit capture only' } }))
})
await new Promise((resolve) => second.listen(0, '127.0.0.1', resolve))
secondUrl = `http://127.0.0.1:${second.address().port}/redirected/v1/messages`
const first = http.createServer((req, res) => {
  events.first.push({
    method: req.method,
    url: req.url,
    authorization: req.headers.authorization ?? null,
    xApiKey: req.headers['x-api-key'] ?? null
  })
  res.writeHead(307, { location: secondUrl, 'content-type': 'text/plain' })
  res.end('redirect')
})
await new Promise((resolve) => first.listen(0, '127.0.0.1', resolve))
const env = { ...process.env, CLAUDE_CONFIG_DIR: root }
for (const key of Object.keys(env)) {
  if (/^(ANTHROPIC_|CLAUDE_|OPENAI_|AWS_|AZURE_)/i.test(key)) delete env[key]
  if (/proxy$/i.test(key)) delete env[key]
}
env.CLAUDE_CONFIG_DIR = root
env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${first.address().port}`
env.ANTHROPIC_AUTH_TOKEN = secret
env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = '1'
env.DISABLE_AUTOUPDATER = '1'
const child = spawn(claude, ['-p', 'auditprobe'], {
  cwd: root,
  env,
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'pipe']
})
let stdout = ''
let stderr = ''
child.stdout.on('data', (chunk) => (stdout += chunk))
child.stderr.on('data', (chunk) => (stderr += chunk))
const exitCode = await new Promise((resolve) => {
  const timer = setTimeout(() => {
    spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' })
    resolve('timeout')
  }, 25000)
  child.on('exit', (code) => {
    clearTimeout(timer)
    resolve(code)
  })
})
first.close()
second.close()
console.log(
  JSON.stringify({ root, exitCode, events, stdoutTail: stdout.slice(-1200), stderrTail: stderr.slice(-1200) }, null, 2)
)
process.exit(0)
