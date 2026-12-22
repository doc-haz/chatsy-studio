import { readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { auditLocaleValues, formatLocaleIssue, readJsonUtf8 } from './i18n-integrity.mjs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '..', '..')
const catalogs = [
  ['renderer', 'src/renderer/i18n/locales'],
  ['main', 'src/main/i18n/locales']
]

const PROHIBITED_TERMS = [
  ['Añadir (usar Agregar)', /(?<!\p{L})Añadir(?!\p{L})/u],
  ['Haga clic (usar Haz clic)', /(?<!\p{L})Haga clic(?!\p{L})/u],
  ['Introduce (usar Escribe o Ingresa)', /(?<!\p{L})Introduce\s/u],
  ['Punto final de API (usar endpoint o Dirección del servicio)', /Punto final de API/iu],
  ['Modelo de pintura (usar Modelo de generación de imágenes)', /Modelo de pintura/iu],
  ['Configuración común (usar Configuración general)', /Configuración común/iu],
  ['Acerca de nosotros (usar Acerca de CHATSY STUDIO)', /Acerca de nosotros/iu],
  ['Automóvil (usar Automático)', /(?<!\p{L})Automóvil(?!\p{L})/iu],
  ['Cherie (usar CHATSY)', /(?<!\p{L})Cherie(?!\p{L})/u]
]

function tokensOf(value) {
  return (String(value).match(/\{\{[^}]+\}\}|<[^>]+>/g) ?? []).sort()
}

function pendingMarkers(values) {
  return Object.entries(values).filter(
    ([, value]) => typeof value === 'string' && /\[to be translated\]|\[Por traducir\]|\bTODO\b/.test(value)
  )
}

let failures = 0

for (const [label, relativeDir] of catalogs) {
  const dir = path.join(repoRoot, relativeDir)
  let en
  let esMx
  let esEs
  try {
    en = readJsonUtf8(path.join(dir, 'en-us.json'))
    esMx = readJsonUtf8(path.join(dir, 'es-mx.json'))
    esEs = readJsonUtf8(path.join(dir, 'es-es.json'))
  } catch (error) {
    failures += 1
    console.error(`[${label}] locale catalog could not be read as strict UTF-8 JSON:`, error)
    continue
  }

  const enKeys = Object.keys(en)
  const enKeySet = new Set(enKeys)
  const esMxKeys = new Set(Object.keys(esMx))

  const missing = enKeys.filter((key) => !esMxKeys.has(key))
  const extra = Object.keys(esMx).filter((key) => !enKeySet.has(key))
  const empty = enKeys.filter((key) => typeof esMx[key] !== 'string' || esMx[key].trim() === '')
  const todo = esMxKeys.size ? Object.keys(esMx).filter((key) => pendingMarkers({ [key]: esMx[key] }).length > 0) : []
  const legacyName = Object.entries(esMx).filter(
    ([, value]) => typeof value === 'string' && value.includes('Cherry Studio')
  )
  const placeholderMismatch = enKeys.filter((key) => {
    if (typeof esMx[key] !== 'string') return false
    return JSON.stringify(tokensOf(en[key])) !== JSON.stringify(tokensOf(esMx[key]))
  })
  const prohibited = []
  for (const [key, value] of Object.entries(esMx)) {
    if (typeof value !== 'string') continue
    for (const [term, pattern] of PROHIBITED_TERMS) {
      if (pattern.test(value)) prohibited.push([key, term])
    }
  }

  const esEsMissing = enKeys.filter((key) => !(key in esEs))
  const esEsEmpty = enKeys.filter((key) => typeof esEs[key] !== 'string' || esEs[key].trim() === '')
  const esEsPending = pendingMarkers(esEs)
  const esEsPlaceholderMismatch = enKeys.filter((key) => {
    if (typeof esEs[key] !== 'string') return false
    return JSON.stringify(tokensOf(en[key])) !== JSON.stringify(tokensOf(esEs[key]))
  })

  const integrityIssues = []
  for (const localeFile of readdirSync(dir)
    .filter((entry) => entry.endsWith('.json'))
    .sort()) {
    let values
    try {
      values = readJsonUtf8(path.join(dir, localeFile))
    } catch (error) {
      integrityIssues.push(`${localeFile}: ${error instanceof Error ? error.message : String(error)}`)
      continue
    }
    for (const issue of auditLocaleValues(localeFile, values, en)) {
      integrityIssues.push(`${localeFile}: ${formatLocaleIssue(issue)}`)
    }
  }

  const failed =
    missing.length ||
    extra.length ||
    empty.length ||
    todo.length ||
    legacyName.length ||
    placeholderMismatch.length ||
    prohibited.length ||
    esEsMissing.length ||
    esEsEmpty.length ||
    esEsPending.length ||
    esEsPlaceholderMismatch.length ||
    integrityIssues.length

  if (failed) {
    failures += 1
    console.error(`[${label}] es-MX/es-ES i18n check failed`)
    if (missing.length) console.error(`  Missing ${missing.length} es-MX key(s): ${missing.slice(0, 20).join(', ')}`)
    if (extra.length) console.error(`  Extra ${extra.length} es-MX key(s): ${extra.slice(0, 20).join(', ')}`)
    if (empty.length) console.error(`  Empty ${empty.length} es-MX key(s): ${empty.slice(0, 20).join(', ')}`)
    if (todo.length) console.error(`  Pending es-MX translations ${todo.length}: ${todo.slice(0, 20).join(', ')}`)
    if (legacyName.length)
      console.error(
        `  Legacy product name ${legacyName.length}: ${legacyName
          .slice(0, 10)
          .map(([key]) => key)
          .join(', ')}`
      )
    if (placeholderMismatch.length)
      console.error(
        `  Placeholder/tag mismatch ${placeholderMismatch.length}: ${placeholderMismatch.slice(0, 10).join(', ')}`
      )
    if (prohibited.length)
      console.error(
        `  Prohibited terminology ${prohibited.length}: ${prohibited
          .slice(0, 10)
          .map(([key, term]) => `${key} [${term}]`)
          .join(', ')}`
      )
    if (esEsMissing.length)
      console.error(`  Missing ${esEsMissing.length} es-ES key(s): ${esEsMissing.slice(0, 20).join(', ')}`)
    if (esEsEmpty.length)
      console.error(`  Empty ${esEsEmpty.length} es-ES key(s): ${esEsEmpty.slice(0, 20).join(', ')}`)
    if (esEsPending.length)
      console.error(`  Pending es-ES translations ${esEsPending.length}: ${esEsPending.slice(0, 20).join(', ')}`)
    if (esEsPlaceholderMismatch.length)
      console.error(
        `  Placeholder/tag mismatch ${esEsPlaceholderMismatch.length} (es-ES): ${esEsPlaceholderMismatch.slice(0, 10).join(', ')}`
      )
    if (integrityIssues.length) {
      console.error(`  Translation integrity issues ${integrityIssues.length}:`)
      for (const issue of integrityIssues.slice(0, 30)) console.error(`    ${issue}`)
    }
  } else {
    console.log(
      `[${label}] es-MX/es-ES OK: ${enKeys.length} keys, complete and translated; placeholders/tags aligned; terminology clean; strict UTF-8 and Unicode integrity verified`
    )
  }
}

if (failures > 0) process.exit(1)
