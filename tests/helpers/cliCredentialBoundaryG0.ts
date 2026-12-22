import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { expect } from 'vitest'

export const G0_SENTINEL_SECRET = 'sk-024N-SENTINEL-7f3c9a2e1b6d'
export const G0_GATEWAY_KEY = 'cs-sk-024N-GATEWAY-SENTINEL'
export const G0_REDACTED_PLACEHOLDER = '__CHATSY_MANAGED_PROVIDER_KEY__'

export const RETIRED_CODE_CLI_ROUTES = [
  'code_cli.read_config',
  'code_cli.write_config',
  'code_cli.apply_model_config'
] as const

export const RETIRED_CONFIG_MODULES = [
  'configSecrets',
  'effectiveDestinations',
  'cliConfigParser',
  'originPolicy',
  'managedConfig'
] as const

export const G0_REPO_ROOT = process.cwd()
export const G0_NATIVE_HARNESS_DIR = path.join(G0_REPO_ROOT, 'tests', 'security', 'cliCredentialBoundary')

export function makeTempDir(prefix = 'chatsy-g0-024o1-'): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

export function removeTempDir(dir: string): void {
  fs.rmSync(dir, { recursive: true, force: true })
}

export function listSourceFiles(
  root: string,
  extensions: readonly string[] = ['.ts', '.tsx', '.js', '.mjs']
): string[] {
  const files: string[] = []
  const visit = (dir: string): void => {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'out' || entry.name === '.git') {
        continue
      }
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        visit(full)
      } else if (extensions.some((extension) => entry.name.endsWith(extension))) {
        files.push(full)
      }
    }
  }
  visit(root)
  return files.sort()
}

export function productionSourceFiles(root: string): string[] {
  return listSourceFiles(root).filter(
    (file) => !file.includes(`${path.sep}__tests__${path.sep}`) && !/\.(?:test|spec)\.(?:ts|tsx|js|mjs)$/.test(file)
  )
}

export interface SourceMatch {
  readonly file: string
  readonly line: number
  readonly text: string
}

export function findSourceMatches(files: readonly string[], pattern: RegExp, root = G0_REPO_ROOT): SourceMatch[] {
  const matches: SourceMatch[] = []
  for (const file of files) {
    if (!fs.existsSync(file)) continue
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
    lines.forEach((text, index) => {
      pattern.lastIndex = 0
      if (pattern.test(text)) {
        matches.push({ file: path.relative(root, file).replace(/\\/g, '/'), line: index + 1, text: text.trim() })
      }
    })
  }
  return matches
}

export function expectNoSecretMaterial(value: unknown, extraSecrets: readonly string[] = []): void {
  const serialized =
    typeof value === 'string'
      ? value
      : JSON.stringify(value, (_key, entry) => (entry instanceof Error ? entry.message : entry))
  const forbidden = [
    G0_SENTINEL_SECRET,
    G0_GATEWAY_KEY,
    G0_REDACTED_PLACEHOLDER,
    'CV1:',
    'cs-internal-',
    'cs-agent-',
    ...extraSecrets
  ]
  for (const secret of forbidden) {
    expect(serialized).not.toContain(secret)
  }
}

export function writeJsonFile(filePath: string, value: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}
