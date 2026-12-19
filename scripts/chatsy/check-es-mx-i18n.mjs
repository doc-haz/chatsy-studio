import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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
  ['Automóvil (usar Automático)', /(?<!\p{L})Automóvil(?!\p{L})/u],
  ['Cherie (usar CHATSY)', /(?<!\p{L})Cherie(?!\p{L})/u]
]

function tokensOf(value) {
  return (String(value).match(/\{\{[^}]+\}\}|<[^>]+>/g) ?? []).sort()
}

let failures = 0

for (const [label, relativeDir] of catalogs) {
  const dir = path.join(repoRoot, relativeDir)
  const en = JSON.parse(readFileSync(path.join(dir, 'en-us.json'), 'utf8'))
  const esMx = JSON.parse(readFileSync(path.join(dir, 'es-mx.json'), 'utf8'))
  const enKeys = Object.keys(en)
  const esMxKeys = new Set(Object.keys(esMx))
  const enKeySet = new Set(enKeys)

  const missing = enKeys.filter((key) => !esMxKeys.has(key))
  const extra = Object.keys(esMx).filter((key) => !enKeySet.has(key))
  const empty = enKeys.filter((key) => typeof esMx[key] !== 'string' || esMx[key].trim() === '')
  const todo = esMxKeys.size
    ? Object.keys(esMx).filter(
        (key) => typeof esMx[key] === 'string' && /\[to be translated\]|\bTODO\b/.test(esMx[key])
      )
    : []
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

  if (
    missing.length ||
    extra.length ||
    empty.length ||
    todo.length ||
    legacyName.length ||
    placeholderMismatch.length ||
    prohibited.length
  ) {
    failures += 1
    console.error(`[${label}] es-MX i18n check failed`)
    if (missing.length) console.error(`  Missing ${missing.length} key(s): ${missing.slice(0, 20).join(', ')}`)
    if (extra.length) console.error(`  Extra ${extra.length} key(s): ${extra.slice(0, 20).join(', ')}`)
    if (empty.length) console.error(`  Empty ${empty.length} key(s): ${empty.slice(0, 20).join(', ')}`)
    if (todo.length) console.error(`  Pending translations ${todo.length}: ${todo.slice(0, 20).join(', ')}`)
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
  } else {
    console.log(
      `[${label}] es-MX OK: ${enKeys.length} keys, complete and translated; placeholders/tags aligned; terminology clean`
    )
  }
}

if (failures > 0) process.exit(1)
