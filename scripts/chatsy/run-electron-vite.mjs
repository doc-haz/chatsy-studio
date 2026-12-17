import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import dotenv from 'dotenv'

const envPath = path.resolve(process.cwd(), '.env')
if (existsSync(envPath)) {
  const parsed = dotenv.config({ path: envPath })
  if (parsed.error) throw parsed.error
}

const require = createRequire(import.meta.url)
let packageRoot = path.dirname(require.resolve('electron-vite'))
while (!existsSync(path.join(packageRoot, 'package.json'))) {
  const parent = path.dirname(packageRoot)
  if (parent === packageRoot) throw new Error('Unable to locate the electron-vite package')
  packageRoot = parent
}
const electronViteBin = path.join(packageRoot, 'bin', 'electron-vite.js')

const result = spawnSync(process.execPath, [electronViteBin, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: process.env,
  cwd: process.cwd()
})

if (result.error) throw result.error
if (result.signal) process.kill(process.pid, result.signal)
process.exit(result.status ?? 1)
