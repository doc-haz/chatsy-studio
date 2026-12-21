import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { FORBIDDEN_PAYLOAD_NAMES, PACKAGED_TEXT_SOURCES, scanTextForReleaseHygiene } from './release-hygiene-rules.mjs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const defaultProjectRoot = path.resolve(scriptDir, '..', '..')

function parseArgs(argv) {
  let unpackedDir = null
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--unpacked') {
      const value = argv[index + 1]
      if (!value) throw new Error('--unpacked requires a directory path')
      unpackedDir = path.resolve(value)
      index += 1
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/chatsy/check-release-hygiene.mjs [--unpacked <win-unpacked dir>]')
      process.exit(0)
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }
  return { unpackedDir }
}

function scanText(sourceLabel, text, findings) {
  for (const finding of scanTextForReleaseHygiene(text)) {
    findings.push(
      `${sourceLabel}:${finding.line} [${finding.rule}] ${finding.description}: ${JSON.stringify(finding.match)}`
    )
  }
}

function scanSourcePackagedFiles(projectRoot, findings, scanned) {
  for (const entry of PACKAGED_TEXT_SOURCES) {
    const fullPath = path.join(projectRoot, entry.source)
    if (!fs.existsSync(fullPath)) {
      findings.push(`Packaged source file is missing: ${entry.source}`)
      continue
    }
    scanText(entry.source, fs.readFileSync(fullPath, 'utf8'), findings)
    scanned.push(entry.source)
  }
}

function scanUnpacked(unpackedDir, projectRoot, findings, scanned) {
  if (!fs.existsSync(unpackedDir) || !fs.statSync(unpackedDir).isDirectory()) {
    findings.push(`Unpacked directory not found: ${unpackedDir}`)
    return
  }

  for (const forbidden of FORBIDDEN_PAYLOAD_NAMES) {
    if (fs.existsSync(path.join(unpackedDir, forbidden))) {
      findings.push(`Portable payload contains forbidden work/private entry: ${forbidden}`)
    }
    if (fs.existsSync(path.join(unpackedDir, 'resources', forbidden))) {
      findings.push(`Packaged resources contain forbidden work/private entry: resources/${forbidden}`)
    }
  }

  const docsDir = path.join(unpackedDir, 'docs')
  if (fs.existsSync(docsDir) && fs.statSync(docsDir).isDirectory()) {
    const expectedDocs = new Set(
      PACKAGED_TEXT_SOURCES.filter((entry) => entry.packaged.startsWith('docs/')).map((entry) =>
        entry.packaged.slice('docs/'.length)
      )
    )
    for (const name of fs.readdirSync(docsDir)) {
      if (!expectedDocs.has(name)) {
        findings.push(`Packaged docs directory contains an unlisted work file: docs/${name}`)
      }
    }
  }

  for (const entry of PACKAGED_TEXT_SOURCES) {
    const packagedPath = path.join(unpackedDir, ...entry.packaged.split('/'))
    if (!fs.existsSync(packagedPath)) {
      findings.push(`Packaged hygiene target is missing: ${entry.packaged}`)
      continue
    }
    const packagedBytes = fs.readFileSync(packagedPath)
    scanText(`packaged:${entry.packaged}`, packagedBytes.toString('utf8'), findings)
    scanned.push(`packaged:${entry.packaged}`)

    const sourcePath = path.join(projectRoot, entry.source)
    if (fs.existsSync(sourcePath)) {
      const sourceBytes = fs.readFileSync(sourcePath)
      if (!packagedBytes.equals(sourceBytes)) {
        findings.push(`Packaged file differs from current sanitized source: ${entry.packaged}`)
      }
    }
  }

  for (const extra of ['chatsy-portable.json', 'SHA256SUMS.txt', 'LICENSE.electron.txt', 'LICENSES.chromium.html']) {
    const filePath = path.join(unpackedDir, extra)
    if (!fs.existsSync(filePath)) continue
    const stat = fs.statSync(filePath)
    if (!stat.isFile() || stat.size > 16 * 1024 * 1024) continue
    scanText(`packaged:${extra}`, fs.readFileSync(filePath, 'utf8'), findings)
    scanned.push(`packaged:${extra}`)
  }
}

export function checkReleaseHygiene({ projectRoot = defaultProjectRoot, unpackedDir = null } = {}) {
  const findings = []
  const scanned = []
  scanSourcePackagedFiles(projectRoot, findings, scanned)
  if (unpackedDir) scanUnpacked(path.resolve(unpackedDir), projectRoot, findings, scanned)
  return { findings, scanned }
}

function main() {
  const { unpackedDir } = parseArgs(process.argv.slice(2))
  const result = checkReleaseHygiene({ unpackedDir })
  for (const source of result.scanned) console.log(`Inspected ${source}`)
  if (result.findings.length > 0) {
    console.error('CHATSY release hygiene check FAILED:')
    for (const finding of result.findings) console.error(` - ${finding}`)
    process.exit(1)
  }
  console.log(
    `CHATSY release hygiene check OK: ${result.scanned.length} file(s) inspected; no private paths, usernames or secrets found.`
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    main()
  } catch (error) {
    console.error(`CHATSY release hygiene check ERROR: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
