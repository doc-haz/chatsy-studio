import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { assertValidReleaseVersion, channelForReleaseVersion } from './release-version.mjs'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

export function checkVersionConsistency(root = projectRoot) {
  const readJson = (relative) => JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'))
  const packageJson = readJson('package.json')
  const version = assertValidReleaseVersion(packageJson.version, 'package.json version')
  const expectedChannel = channelForReleaseVersion(version)
  const failures = []

  const constants = fs.readFileSync(path.join(root, 'src/shared/utils/constants.ts'), 'utf8')
  const constantMatch = /export const CHATSY_VERSION = '([^']+)'/.exec(constants)
  if (!constantMatch || constantMatch[1] !== version) {
    failures.push(`src/shared/utils/constants.ts CHATSY_VERSION does not match package.json ${version}`)
  }

  const manifest = readJson('resources/builtin-agents/cherry-assistant/product-manifest.json')
  if (manifest?.package?.version !== version) {
    failures.push('resources/builtin-agents/cherry-assistant/product-manifest.json package.version mismatch')
  }

  const history = readJson('resources/cherry-studio/release-history.json')
  if (!Array.isArray(history) || history.length === 0) {
    failures.push('resources/cherry-studio/release-history.json must contain release entries')
  } else if (history[0].version !== version) {
    failures.push(`release-history.json first entry is ${history[0].version}, expected ${version}`)
  } else if (
    typeof history[0].releaseNotes !== 'string' ||
    !history[0].releaseNotes.includes(`CHATSY STUDIO ${version}`)
  ) {
    failures.push('release-history.json first entry notes must include the product version heading')
  }

  const builder = fs.readFileSync(path.join(root, 'electron-builder.yml'), 'utf8')
  if (!builder.includes(`CHATSY STUDIO ${version}`)) {
    failures.push('electron-builder.yml releaseNotes must include the product version heading')
  }
  const artifactNameMatch = /artifactName:\s*\$\{productName\}-\$\{version\}-\$\{arch\}-portable\.\$\{ext\}/.test(
    builder
  )
  if (!artifactNameMatch) failures.push('electron-builder.yml artifactName contract changed unexpectedly')

  if (expectedChannel !== 'stable') {
    const zipName = `CHATSY-STUDIO-${version}-win-x64-portable.zip`
    if (!/^CHATSY-STUDIO-[^-]+(?:-[a-z0-9.]+)?-win-x64-portable\.zip$/.test(zipName)) {
      failures.push(`unexpected pre-release artifact name: ${zipName}`)
    }
  }

  const identityPath = path.join(root, 'docs/chatsy/IDENTITY.md')
  if (fs.existsSync(identityPath)) {
    const identity = fs.readFileSync(identityPath, 'utf8')
    if (!identity.includes(`v${version}`)) {
      failures.push(`docs/chatsy/IDENTITY.md does not mention v${version}`)
    }
  }

  if (failures.length > 0) {
    throw new Error(`Version consistency check failed:\n- ${failures.join('\n- ')}`)
  }
  return { version, channel: expectedChannel }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = checkVersionConsistency()
    console.log(
      `Version consistency OK: ${result.version} (${result.channel}) across package/manifest/history/builder/identity/constants`
    )
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
