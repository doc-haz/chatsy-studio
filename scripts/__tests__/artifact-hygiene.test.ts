import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { checkChatsyArtifacts, isAllowedArtifactHygieneFinding } from '../chatsy/check-chatsy-artifacts.mjs'

const projectRoot = path.join(import.meta.dirname, '..', '..')
const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'))
const require = createRequire(import.meta.url)
const { createPackage } = require('@electron/asar') as {
  createPackage: (srcDir: string, destPath: string) => Promise<void>
}

const tempDirs: string[] = []

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

async function createArtifactFixture(files: Record<string, string>): Promise<string> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-artifact-hygiene-'))
  tempDirs.push(root)
  const asarSource = path.join(root, 'asar-source')
  fs.mkdirSync(asarSource, { recursive: true })
  const basePackage = {
    name: 'chatsy-studio',
    version: packageJson.version,
    license: 'AGPL-3.0-or-later'
  }
  fs.writeFileSync(path.join(asarSource, 'package.json'), JSON.stringify(basePackage))
  fs.writeFileSync(path.join(asarSource, 'LICENSE'), 'AGPL-3.0-or-later')
  for (const [relative, content] of Object.entries(files)) {
    const target = path.join(asarSource, ...relative.split('/'))
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, content, 'utf8')
  }
  const unpacked = path.join(root, 'win-unpacked')
  const resources = path.join(unpacked, 'resources')
  fs.mkdirSync(resources, { recursive: true })
  await createPackage(asarSource, path.join(resources, 'app.asar'))
  return unpacked
}

describe('artifact release hygiene coverage (HYG-02 / R-09)', () => {
  it('flags PEM headers, POSIX home paths, Windows private paths and tokens inside packaged app.asar files', async () => {
    const sentinelToken = 'sk-AuditSyntheticTokenValue0123456789'
    const sentinelUserPath = 'C:\\Users\\audit_alice\\secret.txt'
    const unpacked = await createArtifactFixture({
      'out/main/pem-leak.js': 'const fake = "-----BEGIN PRIVATE KEY-----"\n',
      'out/main/posix-leak.js': 'const p = "/home/audit_alice/private.txt"\n',
      'out/main/windows-leak.js': 'const p = "D:\\\\Work\\\\synthetic\\\\secret.txt"\n',
      'out/main/token-leak.js': `const t = "${sentinelToken}"\n`,
      'out/main/user-leak.js': `const p = "${sentinelUserPath.replaceAll('\\', '\\\\')}"\n`
    })
    const result = await checkChatsyArtifacts({ projectRoot, unpackedDir: unpacked })
    const joined = result.violations.join('\n')
    expect(joined).toContain('release hygiene violation [private-key-block]')
    expect(joined).toContain('release hygiene violation [posix-user-home-path]')
    expect(joined).toContain('release hygiene violation [windows-private-absolute-path]')
    expect(joined).toContain('release hygiene violation [windows-user-profile-path]')
    expect(joined).toContain('release hygiene violation [known-api-token]')
    expect(joined).not.toContain(sentinelToken)
    expect(joined).not.toContain('audit_alice')
  })

  it('allowlists only legitimate bundled PEM parser literals', async () => {
    const vertexParser = [
      'function formatPrivateKey(e){if(!e)throw Error(`Private key is empty after formatting`);',
      'return `-----BEGIN PRIVATE KEY-----\\n${e}\\n-----END PRIVATE KEY-----`}'
    ].join('')
    const reconstructedParser = [
      'function formatPrivateKey(e){return reconstructPemKey(e)}',
      'function reconstructPemKey(e){if(!e)throw Error(`Private key content is empty after cleaning`);',
      'return `-----BEGIN PRIVATE KEY-----\\n${e}\\n-----END PRIVATE KEY-----`}'
    ].join('')
    const googleAuthParser = [
      'const env=`GOOGLE_PRIVATE_KEY_ID`;',
      'const key=e.replace(`-----BEGIN PRIVATE KEY-----`,``).replace(`-----END PRIVATE KEY-----`,``)'
    ].join('')
    const unpacked = await createArtifactFixture({
      'out/main/vertex.js': vertexParser,
      'out/main/vertex-reconstruct.js': reconstructedParser,
      'out/main/google-edge.js': googleAuthParser,
      'out/main/real-leak.js': 'const key = "-----BEGIN PRIVATE KEY-----"\n'
    })
    const result = await checkChatsyArtifacts({ projectRoot, unpackedDir: unpacked })
    const hygieneViolations = result.violations.filter((violation) =>
      violation.includes('release hygiene violation [private-key-block]')
    )
    expect(hygieneViolations).toHaveLength(1)
    expect(hygieneViolations[0]).toContain('app.asar:/out/main/real-leak.js')

    expect(
      isAllowedArtifactHygieneFinding({
        rule: 'private-key-block',
        context: 'formatPrivateKey Private key is empty after formatting -----END PRIVATE KEY-----'
      })
    ).toBe(true)
    expect(
      isAllowedArtifactHygieneFinding({
        rule: 'private-key-block',
        context: 'formatPrivateKey Private key is empty after formatting'
      })
    ).toBe(false)
    expect(isAllowedArtifactHygieneFinding({ rule: 'private-key-block', context: '-----END PRIVATE KEY-----' })).toBe(
      false
    )
    expect(
      isAllowedArtifactHygieneFinding({
        rule: 'private-key-block',
        context: 'GOOGLE_PRIVATE_KEY_ID -----BEGIN PRIVATE KEY-----'
      })
    ).toBe(false)
  })
})
