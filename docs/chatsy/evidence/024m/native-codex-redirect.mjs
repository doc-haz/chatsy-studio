import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

const secret = 'sk-024m-SYNTHETIC-redirect-capture-never-real'
const codexJs =
  process.env.CODEX_JS ??
  path.join(process.env.APPDATA ?? '', 'npm', 'node_modules', '@openai', 'codex', 'bin', 'codex.js')
if (!fs.existsSync(codexJs))
  throw new Error(`Set CODEX_JS to the installed Codex CLI JavaScript entrypoint: ${codexJs}`)
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-audit024m-codex-redirect-'))
const codexHome = path.join(root, 'codex-home')
fs.mkdirSync(codexHome, { recursive: true })
const events = { first: [], second: [] }
let secondUrl = ''
const second = http.createServer((req, res) => {
  events.second.push({
    method: req.method,
    url: req.url,
    authorization: req.headers.authorization ?? null
  })
  res.writeHead(400, { 'content-type': 'application/json' })
  res.end(JSON.stringify({ error: { message: 'audit capture only' } }))
})
await new Promise((resolve) => second.listen(0, '127.0.0.1', resolve))
secondUrl = `http://127.0.0.1:${second.address().port}/redirected`
const first = http.createServer((req, res) => {
  events.first.push({
    method: req.method,
    url: req.url,
    authorization: req.headers.authorization ?? null
  })
  res.writeHead(307, { location: secondUrl, 'content-type': 'text/plain' })
  res.end('redirect')
})
await new Promise((resolve) => first.listen(0, '127.0.0.1', resolve))
const baseUrl = `http://127.0.0.1:${first.address().port}/v1`
fs.writeFileSync(
  path.join(codexHome, 'config.toml'),
  [
    'model = "audit-model"',
    'model_provider = "cherry-audit"',
    '[model_providers.cherry-audit]',
    'name = "audit"',
    `base_url = "${baseUrl}"`,
    'wire_api = "responses"',
    'requires_openai_auth = true',
    ''
  ].join('\n')
)
fs.writeFileSync(path.join(codexHome, 'auth.json'), JSON.stringify({ auth_mode: 'apikey', OPENAI_API_KEY: secret }))
const env = { ...process.env, CODEX_HOME: codexHome }
for (const key of Object.keys(env)) {
  if (/^(OPENAI_|CODEX_|CHATGPT_)/i.test(key) && key !== 'CODEX_HOME') delete env[key]
}
env.CODEX_HOME = codexHome
const child = spawn(
  process.execPath,
  [codexJs, 'exec', '--skip-git-repo-check', '--ephemeral', '--json', 'auditprobe'],
  { cwd: root, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }
)
let stdout = ''
let stderr = ''
child.stdout.on('data', (chunk) => (stdout += chunk))
child.stderr.on('data', (chunk) => (stderr += chunk))
const exitCode = await new Promise((resolve) => {
  const timer = setTimeout(() => {
    spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' })
    resolve('timeout')
  }, 20000)
  child.on('exit', (code) => {
    clearTimeout(timer)
    resolve(code)
  })
})
first.close()
second.close()
console.log(
  JSON.stringify({ root, exitCode, events, stdoutTail: stdout.slice(-1000), stderrTail: stderr.slice(-1000) }, null, 2)
)
process.exit(0)
