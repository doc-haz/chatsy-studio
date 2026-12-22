import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { PACKAGED_TEXT_SOURCES, scanTextForReleaseHygiene } from './release-hygiene-rules.mjs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const defaultProjectRoot = path.resolve(scriptDir, '..', '..')

const ALLOWED_ROOT_FILES = new Set([
  'CHATSY STUDIO.exe',
  'chatsy-portable.json',
  'LEEME.txt',
  'README-PORTABLE.txt',
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'LICENSE.electron.txt',
  'LICENSES.chromium.html',
  'SHA256SUMS.txt',
  'chrome_100_percent.pak',
  'chrome_200_percent.pak',
  'd3dcompiler_47.dll',
  'dxcompiler.dll',
  'electron_wer.dll',
  'ffmpeg.dll',
  'icudtl.dat',
  'resources.pak',
  'snapshot_blob.bin',
  'v8_context_snapshot.bin',
  'vk_swiftshader.dll',
  'vk_swiftshader_icd.json',
  'vulkan-1.dll'
])
const ALLOWED_ROOT_DIRS = new Set(['docs', 'locales', 'resources'])
const ALLOWED_RESOURCE_TOP = new Set([
  'app.asar',
  'app.asar.unpacked',
  'computer-use',
  'licenses',
  'migrations',
  'pdfjs',
  'pi-acp',
  'provider-registry',
  'system-speech',
  'terminal',
  'voice-audio'
])
const ALLOWED_APP_UNPACKED_TOP = new Set(['node_modules', 'resources'])
const ALLOWED_APP_UNPACKED_RESOURCES_TOP = new Set([
  'binaries',
  'builtin-agents',
  'chatsy-branding',
  'code-cli-skills',
  'data',
  'scripts',
  'skills',
  'terminal'
])
const LOCALE_PAK_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z]{2})?\.pak$/
const FORBIDDEN_BASENAME_PATTERN = /^(?:\.env(?:\..*)?|\.git|chatsy-data|\.chatsy-test-credentials)$/i
const FORBIDDEN_EXTENSION_PATTERN = /\.(?:tmp|log|bak)$/i

export class ReleaseHygieneInputError extends Error {
  constructor() {
    super('Argumentos de higiene de release no válidos')
    this.name = 'ReleaseHygieneInputError'
  }
}

function parseArgs(argv) {
  let unpackedDir = null
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--unpacked') {
      const value = argv[index + 1]
      if (!value) throw new ReleaseHygieneInputError()
      unpackedDir = path.resolve(value)
      index += 1
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/chatsy/check-release-hygiene.mjs [--unpacked <win-unpacked dir>]')
      process.exit(0)
    } else {
      throw new ReleaseHygieneInputError()
    }
  }
  return { unpackedDir }
}

function locationLabel(file, line, column) {
  return column ? `${file}:${line}:${column}` : `${file}:${line}`
}

function scanText(sourceLabel, text, findings) {
  for (const finding of scanTextForReleaseHygiene(text)) {
    findings.push({
      file: sourceLabel,
      location: locationLabel(sourceLabel, finding.line, finding.column),
      rule: finding.rule,
      category: finding.category,
      severity: finding.severity,
      description: finding.description,
      recommendation: finding.recommendation,
      count: 1
    })
  }
}

function addFinding(findings, file, rule, severity, description, recommendation, location = file) {
  findings.push({
    file,
    location,
    rule,
    category: 'release-hygiene',
    severity,
    description,
    recommendation,
    count: 1
  })
}

function scanSourcePackagedFiles(projectRoot, findings, scanned) {
  for (const entry of PACKAGED_TEXT_SOURCES) {
    const fullPath = path.join(projectRoot, entry.source)
    try {
      if (!fs.existsSync(fullPath)) {
        addFinding(
          findings,
          entry.source,
          'missing-packaged-source',
          'HIGH',
          'Falta un archivo fuente empaquetado',
          'Restaura el archivo desde el repositorio antes de empaquetar.'
        )
        continue
      }
      scanText(entry.source, fs.readFileSync(fullPath, 'utf8'), findings)
      scanned.push(entry.source)
    } catch {
      addFinding(
        findings,
        entry.source,
        'unreadable-packaged-source',
        'HIGH',
        'No se pudo leer un archivo fuente empaquetado',
        'Verifica permisos y codificación del archivo en el repositorio.'
      )
    }
  }
}

function validateTopLevelNames(unpackedDir, relativeDir, allowedFiles, allowedDirs, findings) {
  const directory = relativeDir ? path.join(unpackedDir, ...relativeDir.split('/')) : unpackedDir
  if (!fs.existsSync(directory) || !fs.statSync(directory).isDirectory()) return
  const labelPrefix = relativeDir ? `${relativeDir}/` : ''
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const name = entry.name
    if (entry.isDirectory()) {
      if (!allowedDirs.has(name)) {
        addFinding(
          findings,
          `${labelPrefix}${name}`,
          'unlisted-directory',
          'HIGH',
          'Directorio no incluido en la allowlist del staging',
          'Retira el directorio o actualiza la allowlist revisada del empaquetado.'
        )
      }
    } else if (entry.isFile()) {
      if (!allowedFiles.has(name)) {
        addFinding(
          findings,
          `${labelPrefix}${name}`,
          'unlisted-file',
          'HIGH',
          'Archivo no incluido en la allowlist del staging',
          'Retira el archivo de trabajo o actualiza la allowlist revisada del empaquetado.'
        )
      }
    } else {
      addFinding(
        findings,
        `${labelPrefix}${name}`,
        'unsupported-entry-type',
        'HIGH',
        'Entrada no regular en el staging',
        'Elimina enlaces simbólicos u otros tipos no soportados del staging.'
      )
    }
  }
}

function validateStagingLayout(unpackedDir, findings) {
  validateTopLevelNames(unpackedDir, '', ALLOWED_ROOT_FILES, ALLOWED_ROOT_DIRS, findings)

  const docsDir = path.join(unpackedDir, 'docs')
  if (fs.existsSync(docsDir) && fs.statSync(docsDir).isDirectory()) {
    const expectedDocs = new Set(
      PACKAGED_TEXT_SOURCES.filter((entry) => entry.packaged.startsWith('docs/')).map((entry) =>
        entry.packaged.slice('docs/'.length)
      )
    )
    for (const entry of fs.readdirSync(docsDir, { withFileTypes: true })) {
      if (!entry.isFile() || !expectedDocs.has(entry.name)) {
        addFinding(
          findings,
          `docs/${entry.name}`,
          'unlisted-doc',
          'HIGH',
          'Archivo no permitido en el directorio de documentación empaquetada',
          'Conserva únicamente los documentos de la allowlist revisada.'
        )
      }
    }
  }

  const localesDir = path.join(unpackedDir, 'locales')
  if (fs.existsSync(localesDir) && fs.statSync(localesDir).isDirectory()) {
    for (const entry of fs.readdirSync(localesDir, { withFileTypes: true })) {
      if (!entry.isFile() || !LOCALE_PAK_PATTERN.test(entry.name)) {
        addFinding(
          findings,
          `locales/${entry.name}`,
          'unlisted-locale-file',
          'HIGH',
          'Archivo no permitido en el directorio de locales empaquetados',
          'Conserva únicamente paquetes de idioma .pak del layout de Electron.'
        )
      }
    }
  }

  validateTopLevelNames(unpackedDir, 'resources', ALLOWED_RESOURCE_TOP, ALLOWED_RESOURCE_TOP, findings)
  validateTopLevelNames(unpackedDir, 'resources/app.asar.unpacked', new Set(), ALLOWED_APP_UNPACKED_TOP, findings)
  validateTopLevelNames(
    unpackedDir,
    'resources/app.asar.unpacked/resources',
    new Set(),
    ALLOWED_APP_UNPACKED_RESOURCES_TOP,
    findings
  )

  const stack = [unpackedDir]
  while (stack.length > 0) {
    const current = stack.pop()
    let entries
    try {
      entries = fs.readdirSync(current, { withFileTypes: true })
    } catch {
      addFinding(
        findings,
        'staging',
        'unreadable-staging-directory',
        'HIGH',
        'No se pudo enumerar un directorio del staging',
        'Verifica permisos y vuelve a generar el staging antes de empaquetar.'
      )
      continue
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name)
      const relative = path.relative(unpackedDir, full).replaceAll('\\', '/')
      if (entry.isDirectory()) {
        if (FORBIDDEN_BASENAME_PATTERN.test(entry.name)) {
          addFinding(
            findings,
            relative,
            'forbidden-work-directory',
            'HIGH',
            'Directorio de trabajo o privado dentro del staging',
            'Elimina el directorio antes de checksums o ZIP.'
          )
        }
        if (!entry.isSymbolicLink()) stack.push(full)
      } else if (entry.isFile() || entry.isSymbolicLink()) {
        if (FORBIDDEN_BASENAME_PATTERN.test(entry.name) || FORBIDDEN_EXTENSION_PATTERN.test(entry.name)) {
          addFinding(
            findings,
            relative,
            'forbidden-work-file',
            'HIGH',
            'Archivo de trabajo, temporal o privado dentro del staging',
            'Elimina el archivo antes de checksums o ZIP.'
          )
        }
      }
    }
  }
}

function scanUnpacked(unpackedDir, projectRoot, findings, scanned) {
  if (!fs.existsSync(unpackedDir) || !fs.statSync(unpackedDir).isDirectory()) {
    addFinding(
      findings,
      'staging',
      'missing-unpacked-directory',
      'HIGH',
      'El directorio empaquetado indicado no existe o no es un directorio',
      'Genera el staging antes de ejecutar el control de higiene.'
    )
    return
  }

  validateStagingLayout(unpackedDir, findings)

  for (const entry of PACKAGED_TEXT_SOURCES) {
    const packagedPath = path.join(unpackedDir, ...entry.packaged.split('/'))
    if (!fs.existsSync(packagedPath)) {
      addFinding(
        findings,
        entry.packaged,
        'missing-packaged-file',
        'HIGH',
        'Falta un archivo empaquetado obligatorio',
        'Verifica el staging de electron-builder y el pipeline de copia documental.'
      )
      continue
    }
    let packagedBytes
    try {
      packagedBytes = fs.readFileSync(packagedPath)
    } catch {
      addFinding(
        findings,
        entry.packaged,
        'unreadable-packaged-file',
        'HIGH',
        'No se pudo leer un archivo empaquetado',
        'Verifica permisos del staging y vuelve a generarlo.'
      )
      continue
    }
    scanText(`packaged:${entry.packaged}`, packagedBytes.toString('utf8'), findings)
    scanned.push(`packaged:${entry.packaged}`)

    const sourcePath = path.join(projectRoot, entry.source)
    try {
      if (fs.existsSync(sourcePath) && !packagedBytes.equals(fs.readFileSync(sourcePath))) {
        addFinding(
          findings,
          entry.packaged,
          'stale-packaged-doc',
          'HIGH',
          'El archivo empaquetado difiere de la fuente saneada actual',
          'Vuelve a copiar la documentación actual en el staging antes de empaquetar.'
        )
      }
    } catch {
      addFinding(
        findings,
        entry.source,
        'unreadable-packaged-source',
        'HIGH',
        'No se pudo comparar el archivo empaquetado con su fuente',
        'Verifica permisos del archivo fuente.'
      )
    }
  }

  for (const extra of ['chatsy-portable.json', 'SHA256SUMS.txt', 'LICENSE.electron.txt', 'LICENSES.chromium.html']) {
    const filePath = path.join(unpackedDir, extra)
    try {
      if (!fs.existsSync(filePath)) continue
      const stat = fs.lstatSync(filePath)
      if (!stat.isFile() || stat.size > 16 * 1024 * 1024) continue
      scanText(`packaged:${extra}`, fs.readFileSync(filePath, 'utf8'), findings)
      scanned.push(`packaged:${extra}`)
    } catch {
      addFinding(
        findings,
        extra,
        'unreadable-packaged-file',
        'HIGH',
        'No se pudo leer un archivo empaquetado extra',
        'Verifica permisos del staging y vuelve a generarlo.'
      )
    }
  }
}

function summarizeFindings(findings) {
  const counts = new Map()
  for (const finding of findings) {
    counts.set(finding.rule, (counts.get(finding.rule) ?? 0) + 1)
  }
  return [...counts.entries()].sort(([left], [right]) => left.localeCompare(right))
}

export function checkReleaseHygiene({ projectRoot = defaultProjectRoot, unpackedDir = null } = {}) {
  const findings = []
  const scanned = []
  try {
    scanSourcePackagedFiles(projectRoot, findings, scanned)
    if (unpackedDir) scanUnpacked(path.resolve(unpackedDir), projectRoot, findings, scanned)
  } catch {
    addFinding(
      findings,
      'control',
      'internal-hygiene-error',
      'HIGH',
      'Fallo interno controlado del detector de higiene',
      'Revisa la configuración del control y vuelve a ejecutarlo; no se imprimen detalles sensibles.'
    )
  }
  return { findings, scanned }
}

function formatSafeFinding(finding) {
  return `${finding.location} [${finding.rule}] (${finding.severity}, ${finding.category}) ${finding.description}. Recomendación: ${finding.recommendation}`
}

function main() {
  const { unpackedDir } = parseArgs(process.argv.slice(2))
  const result = checkReleaseHygiene({ unpackedDir })
  for (const source of result.scanned) console.log(`Inspected ${source}`)
  if (result.findings.length > 0) {
    console.error(`CHATSY release hygiene check FAILED: ${result.findings.length} finding(s).`)
    for (const finding of result.findings) console.error(` - ${formatSafeFinding(finding)}`)
    for (const [rule, count] of summarizeFindings(result.findings)) {
      console.error(`   ${rule}: ${count}`)
    }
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
    if (error instanceof ReleaseHygieneInputError) {
      console.error('CHATSY release hygiene check ERROR: argumentos no válidos. Usa --help para la sintaxis.')
    } else {
      console.error('CHATSY release hygiene check ERROR: fallo interno controlado; no se imprimen detalles sensibles.')
    }
    process.exit(1)
  }
}
