import type { TasteMemoryKind, TasteMemorySource, TasteScopeRef } from '@shared/data/types/taste'

import { isQuotedOrExternalContent, isSensitiveForAutoLearning } from './tasteMemorySafety'

export type TasteMemoryLanguage = 'es' | 'en' | 'unknown'

export type TasteMemoryScopeHint = 'global' | 'assistant'

export interface TastePreferenceIntent {
  readonly facet: string
  readonly value: string
}

export interface TasteMemoryIntentPayload {
  readonly kind: TasteMemoryKind
  readonly key: string
  readonly text: string
}

export interface TasteMemoryTarget {
  readonly type: 'preference' | 'memory'
  readonly preference?: TastePreferenceIntent
  readonly memory?: TasteMemoryIntentPayload
}

export interface TasteRememberIntent {
  readonly action: 'remember'
  readonly language: TasteMemoryLanguage
  readonly raw: string
  readonly target: TasteMemoryTarget | null
  readonly content: string
  readonly scopeHint: TasteMemoryScopeHint
}

export interface TasteRecallIntent {
  readonly action: 'recall'
  readonly language: TasteMemoryLanguage
  readonly raw: string
  readonly query: string | null
  readonly all: boolean
  readonly scopeHint: TasteMemoryScopeHint
}

export interface TasteCorrectIntent {
  readonly action: 'correct'
  readonly language: TasteMemoryLanguage
  readonly raw: string
  readonly explicit: boolean
  readonly newTarget: TasteMemoryTarget | null
  readonly oldHint: string | null
  readonly content: string
  readonly scopeHint: TasteMemoryScopeHint
}

export interface TasteForgetIntent {
  readonly action: 'forget'
  readonly language: TasteMemoryLanguage
  readonly raw: string
  readonly permanent: boolean
  readonly target: TasteMemoryTarget | null
  readonly reference: string | null
  readonly generic: boolean
  readonly scopeHint: TasteMemoryScopeHint
}

export interface TasteNoMemoryIntent {
  readonly action: 'none'
  readonly language: TasteMemoryLanguage
  readonly raw: string
}

export interface TasteBlockCategoryIntent {
  readonly action: 'block_category'
  readonly language: TasteMemoryLanguage
  readonly raw: string
  readonly kind: TasteMemoryKind
  readonly key: string
  readonly scopeHint: TasteMemoryScopeHint
}

export type TasteMemoryIntent =
  | TasteRememberIntent
  | TasteRecallIntent
  | TasteCorrectIntent
  | TasteForgetIntent
  | TasteBlockCategoryIntent
  | TasteNoMemoryIntent

export interface TasteAutoLearningCandidate {
  readonly target: TasteMemoryTarget
  readonly confidence: number
  readonly source: TasteMemorySource
  readonly language: TasteMemoryLanguage
}

export function normalizeIntentText(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

function stripDiacritics(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

function loose(value: string): string {
  return stripDiacritics(normalizeIntentText(value))
}

export function detectMemoryLanguage(text: string): TasteMemoryLanguage {
  const normalized = loose(text)
  const spanishHits = (
    normalized.match(
      /\b(recuerda|recuerdame|acuérdate|acuerdate|olvida|olvidalo|olvidate|corrige|corrigelo|actualiza|cambia|prefiero|preferiria|vivo|vives|llamo|llamame|trabajo|proyecto|guardar|guarda|memoriza|apunta|que|de|mi|mis|sobre|como|donde|cuando|siempre|nunca|no)\b/g
    ) ?? []
  ).length
  const englishHits = (
    normalized.match(
      /\b(remember|forget|correct|update|change|prefer|live|lives|call|work|project|save|store|memorize|note|keep|what|about|where|when|always|never|please|my|me)\b/g
    ) ?? []
  ).length
  if (spanishHits === 0 && englishHits === 0) return 'unknown'
  if (spanishHits > englishHits) return 'es'
  if (englishHits > spanishHits) return 'en'
  return /[ñáéíóúü¿¡]/i.test(text) ? 'es' : 'unknown'
}

function cleanExtractedText(value: string): string {
  return value
    .replace(/^[\s:,-]+/, '')
    .replace(/^["'“”«»]+|["'“”«»]+$/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[.!?;]+$/g, '')
    .trim()
}

function stripCommandPrefix(text: string, patterns: readonly RegExp[]): { matched: boolean; rest: string } {
  for (const pattern of patterns) {
    const match = pattern.exec(text)
    if (match) {
      return { matched: true, rest: cleanExtractedText(text.slice(match[0].length)) }
    }
  }
  return { matched: false, rest: text.trim() }
}

function slugify(value: string, maxLength = 42): string {
  const slug = stripDiacritics(normalizeIntentText(value))
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLength)
    .replace(/_+$/g, '')
  return slug.replace(/^[^a-z]/, 'item_$&') || 'item'
}

function normalizeKnownFacetValue(keyword: string): string {
  const normalized = loose(keyword)
  if (/\b(concise|brief|short|conciso|breve|corto)\b/.test(normalized)) return 'concise'
  if (/\b(detailed|verbose|long|detallado|extenso|largo)\b/.test(normalized)) return 'detailed'
  if (/\b(markdown|md)\b/.test(normalized)) return 'markdown'
  if (/\b(plain text|texto plano)\b/.test(normalized)) return 'plain-text'
  if (/\b(bullets?|vinetas|lista con vin[ae]tas)\b/.test(normalized)) return 'bullets'
  if (/\b(spanish|espanol|espanol de mexico|es-mx)\b/.test(normalized)) return 'es-MX'
  if (/\b(english|ingles|en-us|en-gb)\b/.test(normalized)) return 'en-US'
  if (/\b(functional|funcional)\b/.test(normalized)) return 'functional'
  if (/\b(object[- ]oriented|orientado a objetos|oop)\b/.test(normalized)) return 'object-oriented'
  if (/\b(formal)\b/.test(normalized)) return 'formal'
  if (/\b(casual|informal|friendly|amable|cercano)\b/.test(normalized)) return 'casual'
  if (/\b(direct|directo|straightforward)\b/.test(normalized)) return 'direct'
  if (/\b(simple|sencillo)\b/.test(normalized)) return 'simple'
  if (/\b(technical|deep|profundo|tecnico)\b/.test(normalized)) return 'technical'
  return keyword.trim()
}

interface PreferenceExtraction {
  readonly facet: string
  readonly value: string
}

export function extractPreferenceIntent(content: string): PreferenceExtraction | null {
  let text = cleanExtractedText(content)
  if (!text) return null
  text = text.replace(/^(?:that|que)\s+/i, '')
  const normalized = loose(text)

  // Language: "respond in Spanish", "responde en español", "always answer in es-MX"
  const languageMatch =
    /^(?:always\s+|please\s+|siempre\s+|por\s+favor\s+)?(?:respond|reply|answer|write|speak|talk|responde|contesta|habla|escribe)\b[^.]*?\b(?:in|en)\s+(.+)$/i.exec(
      text
    )
  if (languageMatch) {
    const value = cleanExtractedText(languageMatch[1])
    if (value) return { facet: 'language', value: normalizeKnownFacetValue(value) }
  }
  const languageMention =
    /\b(spanish|english|espanol|español|ingles|inglés|es-MX|en-US|en-GB|french|franc[eé]s|german|alem[aá]n|portuguese|portugu[eé]s|japanese|japon[eé]s)\b/i.exec(
      normalized
    )
  if (
    languageMention &&
    /(prefer|prefiero|from now on|de ahora en adelante|a partir de ahora|save this preference)/i.test(normalized)
  ) {
    return { facet: 'language', value: normalizeKnownFacetValue(languageMention[1]) }
  }

  // Explicit preference phrase
  const preferenceMatch =
    /^(?:from\s+now\s+on[,\s]+|going\s+forward[,\s]+|de\s+ahora\s+en\s+adelante[,\s]+|a\s+partir\s+de\s+ahora[,\s]+|desde\s+ahora[,\s]+|de\s+hoy\s+en\s+adelante[,\s]+)?(?:i\s+would\s+prefer|i'd\s+prefer|i\s+prefer|i\s+like|i\s+love|i\s+enjoy|prefiero|preferir[ií]a|me\s+gusta|me\s+encanta|quiero\s+que|me\s+gustar[ií]a\s+que)\s+(.+)$/i.exec(
      text
    )
  if (preferenceMatch) {
    let valueText = cleanExtractedText(preferenceMatch[1].replace(/^(?:that|que)\s+/i, ''))
    if (!valueText) return null
    valueText = valueText
      .replace(/\b(?:from now on|de ahora en adelante|a partir de ahora|please|por favor)\b/gi, '')
      .trim()
    const normalizedValue = loose(valueText)
    if (/\b(markdown|plain text|bullets?|vinetas|json)\b/.test(normalizedValue)) {
      return { facet: 'formatting', value: normalizeKnownFacetValue(valueText) }
    }
    if (
      /\b(concise|brief|short|detailed|verbose|long|conciso|breve|corto|detallado|extenso|largo)\b/.test(
        normalizedValue
      )
    ) {
      return { facet: 'verbosity', value: normalizeKnownFacetValue(valueText) }
    }
    if (/\b(functional|object[- ]oriented|oop|funcional|orientado a objetos)\b/.test(normalizedValue)) {
      return { facet: 'code_style', value: normalizeKnownFacetValue(valueText) }
    }
    if (
      /\b(formal|casual|friendly|direct|amable|cercano|directo|informal)\b/.test(normalizedValue) &&
      /\b(tone|style|tono|estilo|respond|responde|speak|habla)\b/.test(normalizedValue)
    ) {
      return { facet: 'response_style', value: normalizeKnownFacetValue(valueText) }
    }
    if (
      /\b(simple|technical|deep|sencillo|profundo|tecnico)\b/.test(normalizedValue) &&
      /\b(explain|explanation|explica|explicacion)\b/.test(normalizedValue)
    ) {
      return { facet: 'explanation_depth', value: normalizeKnownFacetValue(valueText) }
    }
    return { facet: `preference.${slugify(valueText)}`, value: valueText }
  }

  const explicitSave =
    /^(?:please\s+|por\s+favor\s+)?(?:save|store|remember|guarda|guarda|recuerda|memoriza)\s+(?:this\s+|esta\s+|la\s+|mi\s+|the\s+|my\s+)?(?:preference|preferencia)\b(?:\s+(?:that|que|:))?\s*(.*)$/i.exec(
      text
    )
  if (explicitSave) {
    const rest = cleanExtractedText(explicitSave[1])
    if (rest) return extractPreferenceIntent(rest) ?? { facet: `preference.${slugify(rest)}`, value: rest }
    return null
  }
  return null
}

function memoryKindAndKey(content: string): TasteMemoryIntentPayload | null {
  let text = cleanExtractedText(content)
  if (!text) return null
  text = text.replace(/^(?:that|que)\s+/i, '')
  text = text.replace(/^(?:actually|en\s+realidad|really|realmente)[,\s]+/i, '').trim()
  if (!text) return null
  const normalized = loose(text)

  // Recurring workflow
  const workflow =
    /\b(every\s+time|each\s+time|whenever|when\s+i\b.*\b(?:always|usually)|cada\s+vez|siempre\s+que|cuando\s+.*\b(?:siempre|normalmente)|routine|rutina|workflow|flujo\s+de\s+trabajo)\b/i.test(
      normalized
    )
  if (workflow) {
    const keyPart = normalized
      .replace(
        /\b(every\s+time|each\s+time|whenever|when|cada\s+vez|siempre\s+que|cuando|always|siempre|usually|normalmente|i|yo|my|mi)\b/g,
        ' '
      )
      .trim()
    return { kind: 'workflow', key: `workflow.${slugify(keyPart || text, 32)}`, text }
  }

  // Explicit user instruction
  const imperativeStart =
    /^(?:please\s+|por\s+favor\s+)?(?:always|never|don't|do\s+not|avoid|stop|use|respond|reply|answer|keep|from\s+now\s+on[,\s]+(?:don't|do\s+not|never|always|use|respond)|siempre|nunca|no\s+me|no\s+uses|no\s+hagas|no\s+respondas|evita|deja\s+de|responde|contesta|usa|de\s+ahora\s+en\s+adelante[,\s]+(?:no|nunca|siempre|usa|responde))\b/i.test(
      text
    )
  if (imperativeStart) {
    const keyPart = normalized
      .replace(
        /^(?:please|por favor|always|never|don't|do not|avoid|stop|use|respond|reply|answer|keep|siempre|nunca|no me|no uses|no hagas|no respondas|evita|deja de|responde|contesta|usa|from now on|de ahora en adelante|a partir de ahora)\b/i,
        ''
      )
      .trim()
    return { kind: 'user_instruction', key: `instruction.${slugify(keyPart || text, 36)}`, text }
  }

  // Known personal fact patterns (keyed to allow correction/replacement)
  const knownPatterns: Array<{ pattern: RegExp; key: string }> = [
    {
      pattern:
        /\b(?:i\s+live\s+in|i\s+am\s+living\s+in|i'm\s+living\s+in|i\s+am\s+from|i'm\s+from|i\s+moved\s+to|vivo\s+en|estoy\s+viviendo\s+en|soy\s+de|me\s+mud[eé]\s+a|resido\s+en)\b/i,
      key: 'residence'
    },
    { pattern: /\b(?:call\s+me|ll[aá]mame)\b/i, key: 'preferred_name' },
    { pattern: /\b(?:my\s+name\s+is|me\s+llamo|mi\s+nombre\s+es)\b/i, key: 'name' },
    { pattern: /\b(?:i\s+work\s+(?:at|for)|trabajo\s+(?:en|para)|mi\s+empresa\s+es)\b/i, key: 'employer' },
    {
      pattern:
        /\b(?:i\s+work\s+as|trabajo\s+como|soy\s+(?:un|una)\s+(?:ingenier|programador|doctor|abogad|profesor|estudiante|diseñador)|i\s+am\s+a\s+software\s+engineer|i'm\s+a\s+software\s+engineer)\b/i,
      key: 'profession'
    },
    { pattern: /\b(?:my\s+birthday\s+is|mi\s+cumplea[nñ]os\s+es)\b/i, key: 'birthday' },
    {
      pattern: /\b(?:i\s+am\s+allergic\s+to|i'm\s+allergic\s+to|soy\s+al[eé]rgic[oa]\s+a|tengo\s+alergia\s+a)\b/i,
      key: 'allergy'
    },
    { pattern: /\b(?:i\s+use|i'm\s+using|uso|estoy\s+usando)\b/i, key: 'usage' },
    { pattern: /\b(?:i\s+am\s+learning|i'm\s+learning|estoy\s+aprendiendo|aprendo)\b/i, key: 'learning' },
    { pattern: /\b(?:i\s+have|tengo)\b/i, key: 'possession' },
    { pattern: /\b(?:my|mi)\s+([a-záéíóúñ][a-záéíóúñ0-9\s]{1,28}?)\s+(?:is|es|are|son)\b/i, key: '' }
  ]
  for (const entry of knownPatterns) {
    const match = entry.pattern.exec(text)
    if (!match) continue
    if (entry.key) return { kind: 'personal_fact', key: entry.key, text }
    const noun = slugify(match[1])
    if (noun) return { kind: 'personal_fact', key: `detail.${noun}`, text }
  }

  // Project context
  if (
    /\b(project|proyecto|repo|repositorio|our\s+app|nuestra\s+app|we\s+use|usamos\s+en\s+el\s+proyecto|the\s+project|mi\s+proyecto|el\s+proyecto)\b/i.test(
      normalized
    )
  ) {
    const keyPart = normalized
      .replace(/\b(my|our|the|mi|nuestro|el|project|proyecto|we|usamos|use|usa|is|es|are|son|uses|usa)\b/g, ' ')
      .trim()
    return { kind: 'project_context', key: `project.${slugify(keyPart || text, 36)}`, text }
  }

  // Generic first-person fact statement; avoid capturing pure questions/chatter.
  if (!/\b(?:i|i'm|i've|my|me|my|yo|soy|estoy|tengo|mi|mis|me)\b/i.test(text)) {
    return null
  }
  if (/\b(today|right now|for now|this time|hoy|ahora|por ahora|esta vez)\b/i.test(normalized)) {
    return null
  }
  const firstWords = normalizeIntentText(text)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4)
    .join(' ')
  return { kind: 'personal_fact', key: `note.${slugify(firstWords || text, 36)}`, text }
}

function extractMemoryIntent(content: string): TasteMemoryIntentPayload | null {
  return memoryKindAndKey(content)
}

function parseTarget(content: string, forcePreference = false): TasteMemoryTarget | null {
  const clean = cleanExtractedText(content)
  if (!clean) return null
  if (forcePreference) {
    const pref = extractPreferenceIntent(clean)
    if (pref) return { type: 'preference', preference: pref }
    return { type: 'preference', preference: { facet: `preference.${slugify(clean)}`, value: clean } }
  }
  const preference = extractPreferenceIntent(clean)
  if (preference) return { type: 'preference', preference }
  const memory = extractMemoryIntent(clean)
  if (memory) return { type: 'memory', memory }
  return null
}

function detectScopeHint(text: string): TasteMemoryScopeHint {
  if (
    /\b(for\s+this\s+assistant|for\s+this\s+chat|in\s+this\s+assistant|para\s+este\s+asistente|para\s+este\s+chat|en\s+este\s+asistente)\b/i.test(
      text
    )
  ) {
    return 'assistant'
  }
  return 'global'
}

const REMEMBER_PATTERNS: readonly RegExp[] = [
  /^(?:please\s+|por\s+favor\s+)?(?:can\s+you\s+|could\s+you\s+|would\s+you\s+|puedes\s+|podr[ií]as\s+)?(?:remember|memorize|save|store|keep\s+in\s+mind|make\s+a\s+note(?:\s+of)?|take\s+note(?:\s+of)?|note\s+that|don'?t\s+forget|do\s+not\s+forget|record)\b/i,
  /^(?:please\s+|por\s+favor\s+)?(?:can\s+you\s+|could\s+you\s+|puedes\s+|podr[ií]as\s+)?(?:recuerda|recu[eé]rdate|memoriza|guarda|almacena|apunta|toma\s+nota|no\s+olvides|ten\s+presente|quiero\s+que\s+recuerdes|necesito\s+que\s+recuerdes)\b/i,
  /^(?:from\s+now\s+on|going\s+forward|de\s+ahora\s+en\s+adelante|a\s+partir\s+de\s+ahora|desde\s+ahora|de\s+hoy\s+en\s+adelante)\b/i
]

const RECALL_PATTERNS: readonly RegExp[] = [
  /\b(?:what|which)\b.*\b(?:do\s+you\s+remember|have\s+you\s+remembered|do\s+you\s+know|have\s+i\s+told\s+you)\b/i,
  /\b(?:do\s+you\s+remember|have\s+you\s+remembered|can\s+you\s+tell\s+me)\b.*\?/i,
  /\b(?:list|show|display|tell\s+me|give\s+me)\b.*\b(?:my\s+)?(?:memories|memory|preferences|things\s+you\s+remember|what\s+you\s+remember)\b/i,
  /\b(?:what\s+are\s+my|what's\s+in\s+my|what\s+is\s+in\s+my)\b.*\b(?:preferences|memories|memory)\b/i,
  /\b(?:qu[eé]|que)\b.*\b(?:recuerdas|recuerda|sabes|has\s+recordado|te\s+acuerdas|tienes\s+guardado|tienes\s+en\s+memoria)\b/i,
  /\b(?:do\s+you\s+remember|te\s+acuerdas|recuerdas)\b.*\?/i,
  /\b(?:mu[eé]strame|dime|lista|enumera|cu[aá]les\s+son)\b.*\b(?:mis\s+)?(?:recuerdos|memoria|preferencias|lo\s+que\s+recuerdas)\b/i,
  /\b(?:qu[eé]\s+tengo\s+guardado|qu[eé]\s+recuerdas\s+de\s+m[ií]|qu[eé]\s+sabes\s+de\s+m[ií]|c[oó]mo\s+me\s+llamo|d[oó]nde\s+vivo)\b/i,
  /\b(?:what\s+do\s+you\s+know\s+about\s+me|what\s+do\s+you\s+remember\s+about\s+me|where\s+do\s+i\s+live|what\s+is\s+my\s+name|what's\s+my\s+name)\b/i
]

const CORRECT_PREFIXES: readonly RegExp[] = [
  /^(?:please\s+|por\s+favor\s+)?(?:that'?s\s+wrong|that\s+is\s+wrong|correct\s+(?:that|this|it|my\s+[a-z]+)|update\s+(?:that|this|it|my\s+[a-z]+)|change\s+(?:that|this|it|my\s+[a-z]+)|fix\s+(?:that|this|it)|i\s+meant|i\s+said|no[,\s]+i\s+meant)\b/i,
  /^(?:please\s+|por\s+favor\s+)?(?:eso\s+est[aá]\s+mal|eso\s+es\s+incorrecto|corrige(?:lo)?(?:\s+(?:eso|esto|que))?|actualiza(?:\s+(?:eso|esto|que))?|cambia(?:\s+(?:eso|esto|que))?|me\s+refer[ií]a\s+a|quiero\s+corregir|no\s+es)\b/i
]

const FORGET_PREFIXES: readonly RegExp[] = [
  /^(?:please\s+|por\s+favor\s+)?(?:permanently\s+|definitively\s+|completely\s+|permanentemente\s+|definitivamente\s+|por\s+completo\s+)?(?:can\s+you\s+|could\s+you\s+|puedes\s+|podr[ií]as\s+)?(?:forget|delete|remove|erase|purge|clear|stop\s+remembering|do\s+not\s+remember|don'?t\s+remember)\b/i,
  /^(?:please\s+|por\s+favor\s+)?(?:permanentemente\s+|definitivamente\s+|por\s+completo\s+)?(?:can\s+you\s+|could\s+you\s+|puedes\s+|podr[ií]as\s+)?(?:olvida|olv[ií]dalo|olv[ií]date\s+de|borra|elimina|quita|deja\s+de\s+recordar|no\s+recuerdes|no\s+guardes)\b/i
]

function isQuestionLike(text: string): boolean {
  return (
    /\?\s*$/.test(text.trim()) ||
    /^(?:do|does|did|can|could|would|will|what|where|when|who|why|how|is|are|¿|qué|que|cómo|como|dónde|donde|cuándo|cuando|quién|quien|cuál|cual)\b/i.test(
      loose(text)
    )
  )
}

function parseCorrection(text: string): TasteCorrectIntent | null {
  const explicit = CORRECT_PREFIXES.some((pattern) => pattern.test(text))
  const softActually =
    /^(?:actually|en\s+realidad|realmente|no[,\s]+(?:actually\s+)?|no[,\s]+(?:en\s+realidad\s+)?)\b/i.test(text) &&
    !isQuestionLike(text)
  if (!explicit && !softActually) return null
  if (!explicit && isQuestionLike(text)) return null

  let rest = cleanExtractedText(text)
  for (const pattern of CORRECT_PREFIXES) {
    const match = pattern.exec(rest)
    if (match) {
      rest = cleanExtractedText(rest.slice(match[0].length))
      break
    }
  }
  if (
    !explicit &&
    /^(?:actually|en\s+realidad|realmente|no[,\s]+(?:actually\s+)?|no[,\s]+(?:en\s+realidad\s+)?)\b/i.test(rest)
  ) {
    rest = cleanExtractedText(
      rest.replace(
        /^(?:actually|en\s+realidad|realmente|no[,\s]+(?:actually\s+)?|no[,\s]+(?:en\s+realidad\s+)?)\b/i,
        ''
      )
    )
  }
  rest = rest.replace(/^(?:that|que)\s*:?\s*/i, '').trim()
  if (!rest) {
    return {
      action: 'correct',
      language: detectMemoryLanguage(text),
      raw: text,
      explicit,
      newTarget: null,
      oldHint: null,
      content: '',
      scopeHint: detectScopeHint(text)
    }
  }

  let newContent = rest
  let oldHint: string | null = null
  const notMatch = /^(.*?)[,\s]+(?:not|no|sino)\s+(.+)$/i.exec(rest)
  if (notMatch && notMatch[1].trim().length >= 3) {
    newContent = cleanExtractedText(notMatch[1])
    oldHint = cleanExtractedText(notMatch[2])
  } else {
    const insteadMatch = /^(?:not|no)\s+(.+?)[,;]\s*(?:but|sino|pero)?\s*(.+)$/i.exec(rest)
    if (insteadMatch) {
      oldHint = cleanExtractedText(insteadMatch[1])
      newContent = cleanExtractedText(insteadMatch[2])
    }
  }
  newContent = newContent
    .replace(/^(?:that|que|my|mi|the|el)\s+/i, (match) => (/^(?:that|que)\s+/i.test(match) ? '' : match))
    .replace(/^(?:i\s+mean|i\s+meant|me\s+refer[ií]a\s+a)\s+/i, '')
    .trim()
  const newTarget = parseTarget(newContent)
  if (!explicit && !newTarget) return null
  return {
    action: 'correct',
    language: detectMemoryLanguage(text),
    raw: text,
    explicit,
    newTarget,
    oldHint,
    content: newContent,
    scopeHint: detectScopeHint(text)
  }
}

function parseForget(text: string): TasteForgetIntent | null {
  const stripped = stripCommandPrefix(text, FORGET_PREFIXES)
  if (!stripped.matched) return null
  let rest = stripped.rest
  rest = rest
    .replace(/^(?:that|que|about|sobre|lo\s+que|de\s+que)\s*/i, '')
    .replace(/^(?:this|that|the|my|mi|el|la|esta|este)\s+/i, (match) => match)
    .trim()
  const permanent =
    /\b(permanently|forever|completely|entirely|definitively|permanentemente|definitivamente|para\s+siempre|por\s+completo|totalmente)\b/i.test(
      text
    )
  const generic =
    !rest ||
    /^(?:this|that|it|this\s+(?:preference|memory|fact)|that\s+(?:preference|memory|fact)|esto|eso|lo\s+mismo|esta\s+preferencia|este\s+recuerdo|ese\s+recuerdo)\b/i.test(
      rest
    ) ||
    /^(?:(?:my|mis|the|a|an|some|un|una|el|la|algun|algunos)\s+)?(?:memories|memory|facts?|preferences?|memorias?|recuerdos?|datos?|preferencias?)\s*$/i.test(
      rest
    )
  let target: TasteMemoryTarget | null = null
  let reference: string | null = null
  if (!generic) {
    const explicitPreference =
      /^(?:my\s+|mi\s+|the\s+|la\s+)?(?:preference|preferencia)s?\b\s*(?:about|for|of|sobre|de|para)?\s*(.*)$/i.exec(
        rest
      )
    if (explicitPreference) {
      const detail = cleanExtractedText(explicitPreference[1]) || rest
      reference = detail
      const parsedPref = extractPreferenceIntent(detail)
      target = parsedPref ? { type: 'preference', preference: parsedPref } : null
    } else {
      const parsed = parseTarget(rest)
      if (parsed) target = parsed
      reference = rest
    }
  }
  return {
    action: 'forget',
    language: detectMemoryLanguage(text),
    raw: text,
    permanent,
    target,
    reference,
    generic,
    scopeHint: detectScopeHint(text)
  }
}

function extractRecallQuery(text: string): { query: string | null; all: boolean } {
  const normalized = loose(text)
  const generic =
    /\b(?:about\s+me|sobre\s+m[ií]|de\s+m[ií]|mis\s+recuerdos|my\s+memories|my\s+preferences|mis\s+preferencias|what\s+do\s+you\s+remember\s*[?]?$|qu[eé]\s+recuerdas\s*[?]?$|qu[eé]\s+sabes\s*de\s+m[ií]|qu[eé]\s+tengo\s+guardado|list|mu[eé]strame)\b/i.test(
      normalized
    )
  if (
    generic &&
    !/\b(?:about\s+my|about\s+the|sobre\s+mi|sobre\s+el|about\s+[a-z]|sobre\s+[a-z]|where\s+i\s+live|d[oó]nde\s+vivo|what\s+is\s+my\s+name|c[oó]mo\s+me\s+llamo)\b/i.test(
      normalized
    )
  ) {
    return { query: null, all: true }
  }
  const query = text
    .replace(/[¿?]/g, ' ')
    .replace(
      /\b(?:what|which|do|does|did|you|remember|remembered|know|about|me|my|tell|show|list|display|have|i|told|please|can|could|would)\b/gi,
      ' '
    )
    .replace(
      /\b(?:qu[eé]|que|recuerdas|recuerda|sabes|has|recordado|te|acuerdas|de|sobre|m[ií]|mis|dime|mu[eé]strame|lista|muestra|cu[aá]les|son|tengo|guardado|por|favor|puedes)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '')
    .trim()
  if (!query || generic) return { query: null, all: true }
  return { query, all: false }
}

const CATEGORY_BLOCK_NEGATION_PATTERNS: readonly RegExp[] = [
  /\b(?:nunca|jam[aá]s)\s+(?:quiero\s+que\s+)?(?:recuerdes|memorices|guardes|almacenes|aprendas)\b/i,
  /\bno\s+(?:quiero\s+que|vuelvas\s+a)\s*(?:recuerdes|memorices|guardes|almacenes|aprendas)\b/i,
  /\bno\s+(?:recuerdes|memorices|guardes|almacenes|aprendas)\b/i,
  /\bnever\s+(?:remember|store|save|learn|memorize)\b/i,
  /\bdo\s+not\s+(?:remember|store|save|learn|memorize)\b/i,
  /\bdon't\s+(?:remember|store|save|learn|memorize)\b/i,
  /\b(?:block|prohibit|forbid)\s+(?:remembering|storing|saving)?\s*(?:my\s+)?\b/i
]

const CATEGORY_BLOCK_TARGETS: readonly { kind: TasteMemoryKind; key: string; pattern: RegExp }[] = [
  {
    kind: 'personal_fact',
    key: 'residence',
    pattern:
      /\b(?:residencia|domicilio|ciudad(?:\s+de\s+residencia)?|d[oó]nde\s+vivo|vivienda|mi\s+casa)\b|\b(?:residence|home\s+address|city(?:\s+of\s+residence)?|where\s+i\s+live|home\s+town)\b/i
  },
  {
    kind: 'personal_fact',
    key: 'employer',
    pattern:
      /\b(?:empresa|empleador|empleo|trabajo|d[oó]nde\s+trabajo|mi\s+compa[nñ][ií]a)\b|\b(?:employer|company|workplace|where\s+i\s+work|job)\b/i
  },
  {
    kind: 'personal_fact',
    key: 'profession',
    pattern: /\b(?:profesi[oó]n|ocupaci[oó]n|a\s+qu[eé]\s+me\s+dedico)\b|\b(?:profession|occupation)\b/i
  },
  {
    kind: 'personal_fact',
    key: 'birthday',
    pattern: /\b(?:cumplea[nñ]os|fecha\s+de\s+nacimiento)\b|\b(?:birthday|date\s+of\s+birth)\b/i
  },
  {
    kind: 'personal_fact',
    key: 'allergy',
    pattern: /\b(?:alergia|alergias)\b|\b(?:allergy|allergies)\b/i
  }
]

function parseExplicitCategoryBlock(raw: string, language: TasteMemoryLanguage): TasteBlockCategoryIntent | null {
  if (!CATEGORY_BLOCK_NEGATION_PATTERNS.some((pattern) => pattern.test(raw))) return null
  const target = CATEGORY_BLOCK_TARGETS.find((entry) => entry.pattern.test(raw))
  if (!target) return null
  return {
    action: 'block_category',
    language,
    raw,
    kind: target.kind,
    key: target.key,
    scopeHint: detectScopeHint(raw)
  }
}

export function parseTasteMemoryIntent(text: string): TasteMemoryIntent {
  const raw = text.trim()
  const language = detectMemoryLanguage(raw)
  if (!raw) return { action: 'none', language, raw }

  const categoryBlock = parseExplicitCategoryBlock(raw, language)
  if (categoryBlock) return categoryBlock

  // Recall must be checked before remember ("do you remember..." is a query).
  if (isQuestionLike(raw) || RECALL_PATTERNS.some((pattern) => pattern.test(raw))) {
    if (RECALL_PATTERNS.some((pattern) => pattern.test(raw))) {
      const { query, all } = extractRecallQuery(raw)
      return {
        action: 'recall',
        language,
        raw,
        query,
        all,
        scopeHint: detectScopeHint(raw)
      }
    }
  }

  const correction = parseCorrection(raw)
  if (correction) {
    if (correction.content || correction.explicit) return correction
  }

  const forget = parseForget(raw)
  if (forget) return forget

  const remember = stripCommandPrefix(raw, REMEMBER_PATTERNS)
  if (remember.matched) {
    const forcePreference =
      /^(?:save|store|guarda|almacena)\s+(?:this\s+|esta\s+|la\s+|mi\s+|the\s+|my\s+)?(?:preference|preferencia)\b/i.test(
        raw
      )
    let content = remember.rest.replace(/^(?:that|que|de\s+que|de|this|esto|:)\s*/i, '').trim()
    content = content
      .replace(/^(?:for|in|para|en)\s+(?:this\s+)?(?:assistant|chat|asistente)\b[,\s]*/i, '')
      .replace(/^(?:that|que)\s+/i, '')
      .trim()
    if (forcePreference) {
      content = content
        .replace(/^(?:this\s+|esta\s+|la\s+|mi\s+|the\s+|my\s+)?(?:preference|preferencia)\b\s*:?\s*/i, '')
        .trim()
    }
    const target = parseTarget(content, forcePreference)
    return {
      action: 'remember',
      language,
      raw,
      target,
      content,
      scopeHint: detectScopeHint(raw)
    }
  }

  // "Save this preference: ..." without generic remember verb still explicit.
  if (/^(?:save|store|guarda|almacena)\b/i.test(raw) && /\b(?:preference|preferencia)\b/i.test(raw)) {
    const content = memoryKindAndKey(raw)?.text ?? raw
    return {
      action: 'remember',
      language,
      raw,
      target: parseTarget(raw, true),
      content,
      scopeHint: detectScopeHint(raw)
    }
  }

  return { action: 'none', language, raw }
}

function cleanRememberSegment(value: string): string {
  return cleanExtractedText(value)
    .replace(/^(?:that|que)\s+/i, '')
    .replace(/^(?:for|in|para|en)\s+(?:this\s+)?(?:assistant|chat|asistente)\b[,\s]*/i, '')
    .trim()
}

/**
 * Parses every independent explicit remember clause in one user message.
 * Splitting is conservative: it is only used when every clause resolves to a
 * supported target; otherwise the whole message keeps the single-intent parse.
 */
export function parseTasteMemoryIntents(text: string): TasteMemoryIntent[] {
  const raw = text.trim()
  if (!raw) return []
  const primary = parseTasteMemoryIntent(raw)
  if (primary.action !== 'remember' || !primary.content) return [primary]
  const forcePreference =
    /^(?:save|store|guarda|almacena)\s+(?:this\s+|esta\s+|la\s+|mi\s+|the\s+|my\s+)?(?:preference|preferencia)\b/i.test(
      raw
    )
  if (forcePreference) return [primary]
  const stripped = stripCommandPrefix(raw, REMEMBER_PATTERNS)
  if (!stripped.matched) return [primary]
  const rest = stripped.rest.replace(/^(?:that|que|de\s+que|de|this|esto|:)\s*/i, '').trim()
  const segments = rest
    .split(/\s+(?:y|and)\s+(?:(?:que|that)\s+)?/i)
    .map((segment) => cleanRememberSegment(segment))
    .filter(Boolean)
  if (segments.length < 2) return [primary]
  const targets = segments.map((segment) => parseTarget(segment))
  if (targets.some((target) => !target)) return [primary]
  return segments.map((content, index) => {
    const language = detectMemoryLanguage(content)
    return {
      action: 'remember' as const,
      language: language === 'unknown' ? primary.language : language,
      raw,
      target: targets[index],
      content,
      scopeHint: detectScopeHint(raw)
    }
  })
}

const UNCERTAIN_PATTERN =
  /\b(maybe|perhaps|probably|possibly|might|could\s+be|not\s+sure|i\s+think|i\s+guess|quiz[aá]s|tal\s+vez|probablemente|posiblemente|no\s+estoy\s+seguro|creo\s+que|supongo)\b/i

const TEMPORARY_PATTERN =
  /\b(today|tonight|right\s+now|for\s+now|at\s+the\s+moment|this\s+time|temporarily|temporary|this\s+week|this\s+morning|this\s+afternoon|this\s+evening|hoy|esta\s+noche|ahora\s+mismo|por\s+ahora|por\s+el\s+momento|esta\s+vez|temporalmente|temporal|esta\s+semana|esta\s+mañana|esta\s+tarde|tired|cansad[oa]|hungry|hambrient[oa]|sleepy|somnolient[oa]|busy|ocupad[oa]|bored|aburrid[oa])\b/i

function splitSentences(text: string): string[] {
  return text
    .split(
      /\r?\n|[.!?](?:\s+|$)|(?<=[.!?])\s+|\s+(?:and|y)\s+(?=(?:i|i'm|i've|my|prefiero|me\s+gusta|quiero|vivo|trabajo|soy|estoy|tengo|mi|mis|never|always|siempre|nunca)\b)/i
    )
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

function stripDiscoursePrefix(sentence: string): string {
  return sentence
    .replace(/^(?:well|so|hey|ok|okay|bueno|pues|oye|mira|actually|en\s+realidad|really|realmente)[,\s]+/i, '')
    .trim()
}

/**
 * Contextual automatic-learning extractor. It only inspects the user's own
 * message (never assistant/tool output), rejects quoted/third-party/fictional,
 * uncertain, temporary and sensitive content, and returns at most one proposed
 * candidate per sentence. The engine keeps candidates `proposed` until owner
 * confirmation.
 */
export function extractAutoLearningCandidates(text: string): TasteAutoLearningCandidate[] {
  const raw = text.trim()
  if (!raw) return []
  const intent = parseTasteMemoryIntent(raw)
  if (intent.action !== 'none') return []
  if (isQuotedOrExternalContent(raw)) return []
  if (isSensitiveForAutoLearning(raw)) return []
  if (UNCERTAIN_PATTERN.test(raw) || TEMPORARY_PATTERN.test(raw)) return []

  const candidates: TasteAutoLearningCandidate[] = []
  const sentences = splitSentences(raw).slice(0, 4)
  for (const original of sentences) {
    if (original.length > 400) continue
    if (isQuestionLike(original)) continue
    if (isQuotedOrExternalContent(original)) continue
    if (isSensitiveForAutoLearning(original)) continue
    if (UNCERTAIN_PATTERN.test(original) || TEMPORARY_PATTERN.test(original)) continue
    const sentence = stripDiscoursePrefix(original)
    if (sentence.length < 6) continue
    const language = detectMemoryLanguage(sentence)
    const pref = extractPreferenceIntent(sentence)
    const hasExplicitPreferenceMarker =
      /^(?:i\s+prefer|i'd\s+prefer|i\s+would\s+prefer|i\s+like|i\s+love|i\s+enjoy|prefiero|preferir[ií]a|me\s+gusta|me\s+encanta|quiero\s+que|me\s+gustar[ií]a\s+que|from\s+now\s+on|de\s+ahora\s+en\s+adelante|a\s+partir\s+de\s+ahora|desde\s+ahora)\b/i.test(
        sentence
      )
    if (pref && hasExplicitPreferenceMarker && !/\b(?:it|that|this|eso|esto|aquello)\s*$/i.test(pref.value)) {
      candidates.push({
        target: { type: 'preference', preference: pref },
        confidence: 0.65,
        source: 'chat',
        language
      })
      continue
    }
    const memory = extractMemoryIntent(sentence)
    if (!memory) continue
    const durableStart =
      /^(?:i\b|i'm\b|i've\b|my\b|me\b|yo\b|soy\b|estoy\b|tengo\b|mi\b|mis\b|vivo\b|trabajo\b|estudio\b|aprendo\b|always\b|never\b|don'?t\b|do\s+not\b|avoid\b|from\s+now\s+on\b|siempre\b|nunca\b|no\s+me\b|evita\b|de\s+ahora\s+en\s+adelante\b|my\s+project\b|our\s+project\b|mi\s+proyecto\b|nuestro\s+proyecto\b|every\s+time\b|cada\s+vez\b|whenever\b|cuando\b)\b/i.test(
        sentence
      )
    if (!durableStart) continue
    candidates.push({
      target: { type: 'memory', memory },
      confidence: 0.65,
      source: 'chat',
      language
    })
  }
  return candidates
}

export function suggestedScopeForHint(
  hint: TasteMemoryScopeHint,
  context: { assistantId?: string; agentId?: string }
): TasteScopeRef {
  if (hint === 'assistant' && context.assistantId) return { type: 'assistant', id: context.assistantId }
  if (hint === 'assistant' && context.agentId) return { type: 'agent', id: context.agentId }
  return { type: 'global', id: null }
}
