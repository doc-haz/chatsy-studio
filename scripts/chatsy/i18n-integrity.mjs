import fs from 'node:fs'

const utf8Decoder = new TextDecoder('utf-8', { fatal: true })
const SPANISH_LOCALES = new Set(['es-mx.json', 'es-es.json'])
const LATIN_LETTER = 'A-Za-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u00FF'
const QUESTION_INSIDE_WORD = new RegExp(`[${LATIN_LETTER}]\\?[${LATIN_LETTER}]|\\?[${LATIN_LETTER}]`)
const MOJIBAKE_IN_SPANISH = /[\u00C3\u00C2]|\u00E2\u20AC|\u00EF\u00BF\u00BD/
const REPLACEMENT_CHARACTER = '\uFFFD'
const RIGHT_ARROW = '\u2192'

export function decodeUtf8Strict(buffer, label = 'file') {
  try {
    return utf8Decoder.decode(buffer)
  } catch (error) {
    throw new Error(`${label}: invalid UTF-8 (${error instanceof Error ? error.message : String(error)})`)
  }
}

export function readJsonUtf8(filePath) {
  return JSON.parse(decodeUtf8Strict(fs.readFileSync(filePath), filePath))
}

export function auditLocaleValues(localeName, values, englishValues = {}) {
  const issues = []
  const spanish = SPANISH_LOCALES.has(localeName)
  for (const [key, value] of Object.entries(values)) {
    if (typeof value !== 'string') continue
    if (value.includes(REPLACEMENT_CHARACTER)) {
      issues.push({ key, code: 'replacement-character', value })
    }
    if (QUESTION_INSIDE_WORD.test(value)) {
      issues.push({ key, code: 'question-mark-inside-word', value })
    }
    if (spanish && MOJIBAKE_IN_SPANISH.test(value)) {
      issues.push({ key, code: 'mojibake', value })
    }
    if (spanish) {
      const open = (value.match(/¿/g) ?? []).length
      const close = (value.match(/\?/g) ?? []).length
      if (open !== close) {
        issues.push({ key, code: 'unbalanced-question-marks', value })
      }
    }
    const english = englishValues[key]
    if (typeof english === 'string' && english.includes(RIGHT_ARROW) && !value.includes(RIGHT_ARROW)) {
      issues.push({ key, code: 'missing-arrow-separator', value })
    }
  }
  return issues
}

export function auditLocaleFile(filePath, localeName, englishValues = {}) {
  const values = readJsonUtf8(filePath)
  return auditLocaleValues(localeName, values, englishValues)
}

export function formatLocaleIssue(issue) {
  return `${issue.key} [${issue.code}] = ${JSON.stringify(issue.value)}`
}
