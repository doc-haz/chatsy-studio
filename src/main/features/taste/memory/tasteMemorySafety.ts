import { normalizeMemoryText } from './tasteMemoryFingerprint'

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b(password|passcode|pin|passphrase|recovery\s+key|private\s+key|seed\s+phrase|api[\s_-]?key|access[\s_-]?token|auth[\s_-]?token|secret)\b/i,
  /\b(contraseña|contrasena|clave\s+de\s+acceso|clave\s+api|llave\s+privada|frase\s+semilla|token\s+de\s+acceso|secreto)\b/i,
  /\b(credit\s+card|debit\s+card|card\s+number|cvv|cvc|iban|bank\s+account|routing\s+number|ssn|social\s+security|passport\s+number)\b/i,
  /\b(tarjeta\s+de\s+cr[eé]dito|tarjeta\s+de\s+d[eé]bito|n[uú]mero\s+de\s+tarjeta|cuenta\s+bancaria|seguro\s+social|n[uú]mero\s+de\s+pasaporte)\b/i,
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b.*\b(password|contraseña|token|secret|secreto)\b/i,
  /\b(?:sk|pk|rk|ghp|gho|xox[baprs])[-_][A-Za-z0-9_-]{12,}\b/i,
  /\b(?:\d[ -]*?){13,19}\b/
]

const HEALTH_PATTERNS: readonly RegExp[] = [
  /\b(diagnos(is|ed)|disease|illness|medication|medicine|prescription|therapy|therapist|mental\s+health|depression|anxiety|diabetes|cancer|hiv|aids|pregnan(t|cy)|allerg(y|ic)|disability|disorder|symptom)\b/i,
  /\b(diagn[oó]stico|enfermedad|medicamento|medicina|receta|terapia|terapeuta|salud\s+mental|depresi[oó]n|ansiedad|diabetes|c[aá]ncer|vih|sida|embaraz|alergia|al[eé]rgic|discapacidad|trastorno|s[ií]ntoma)\b/i
]

const SENSITIVE_ATTRIBUTE_PATTERNS: readonly RegExp[] = [
  /\b(religion|religious|christian|muslim|jewish|hindu|buddhist|atheist|catholic)\b/i,
  /\b(religi[oó]n|religioso|cristiano|musulm[aá]n|jud[ií]o|hind[uú]|budista|ateo|cat[oó]lico)\b/i,
  /\b(politic(s|al)|political\s+party|vote|voting|democrat|republican)\b/i,
  /\b(pol[ií]tica|partido\s+pol[ií]tico|votar|voto|dem[oó]crata|republicano)\b/i,
  /\b(sexual\s+orientation|gay|lesbian|bisexual|heterosexual|transgender|lgbtq?)\b/i,
  /\b(orientaci[oó]n\s+sexual|lesbiana|bisexual|transg[eé]nero)\b/i,
  /\b(ethnicity|race|racial|biometric|fingerprint|dna|genetic)\b/i,
  /\b(etnia|raza|racial|biom[eé]tric[oa]|huella\s+dactilar|adn|gen[eé]tic[oa])\b/i
]

const QUOTE_OR_EXTERNAL_PATTERNS: readonly RegExp[] = [
  /```/,
  /(^|\n)\s*>\s?/m,
  /"(?:[^"\\]|\\.){8,}"/,
  /[“”][^“”]{8,}[“”]/,
  /[«»][^«»]{8,}[«»]/,
  /\b(the\s+document|document\s+says|according\s+to|the\s+article|the\s+page|the\s+quote|the\s+manual|tool\s+output|search\s+results|the\s+assistant\s+said|you\s+said|the\s+model\s+said|my\s+(?:boss|friend|manager|colleague|teacher|doctor|brother|sister|mother|father|wife|husband|partner|roommate|son|daughter)\s+(?:said|told|says|asked|wants)|my\s+(?:friend|boss|manager|colleague|brother|sister|mother|father|wife|husband|partner|roommate|teacher|doctor|son|daughter)\b|(?:he|she|they)\s+(?:said|told|says|asked|wants))\b/i,
  /\b(el\s+documento|el\s+texto\s+dice|seg[uú]n|el\s+art[ií]culo|la\s+cita|el\s+manual|resultado\s+de\s+la\s+herramienta|resultados\s+de\s+b[uú]squeda|el\s+asistente\s+dijo|dijiste|el\s+modelo\s+dijo|mi\s+(?:jefe|amigo|amiga|gerente|colega|profesor|m[eé]dico|hermano|hermana|madre|padre|esposo|esposa|pareja|hijo|hija)\b|(?:él|ella|ellos|ellas)\s+(?:dijo|dijeron|dice|dicen|pregunt[oó]|quiere))\b/i,
  /\b(fictional|fiction|novel|character|roleplay|role[-\s]?play|pretend|act\s+as|act\s+like|hypothetical(ly)?|imagine|in\s+(?:a|the)\s+story|once\s+upon\s+a\s+time)\b/i,
  /\b(ficticio|ficci[oó]n|novela|personaje|juego\s+de\s+rol|rol\s+de\s+personaje|finge|act[uú]a\s+como|hipot[eé]tic|imagina|en\s+(?:una|la)\s+historia|erase\s+una\s+vez)\b/i,
  /\b(for\s+example|as\s+an\s+example|example\s*:|por\s+ejemplo|como\s+ejemplo|ejemplo\s*:)\b/i
]

export type TasteSensitiveCategory = 'secret' | 'health' | 'sensitive_attribute'

export function detectSensitiveCategory(text: string): TasteSensitiveCategory | null {
  if (SECRET_PATTERNS.some((pattern) => pattern.test(text))) return 'secret'
  if (HEALTH_PATTERNS.some((pattern) => pattern.test(text))) return 'health'
  if (SENSITIVE_ATTRIBUTE_PATTERNS.some((pattern) => pattern.test(text))) return 'sensitive_attribute'
  return null
}

/** Credentials/payment/government identifiers are never persisted, even explicitly. */
export function containsSensitiveSecret(text: string): boolean {
  return detectSensitiveCategory(text) === 'secret'
}

/** Automatic learning must not keep health or special-category personal data. */
export function isSensitiveForAutoLearning(text: string): boolean {
  return detectSensitiveCategory(text) !== null
}

/** Automatic learning must not treat quoted/third-party/fictional/tool content as user fact. */
export function isQuotedOrExternalContent(text: string): boolean {
  const normalized = normalizeMemoryText(text)
  if (!normalized) return false
  return QUOTE_OR_EXTERNAL_PATTERNS.some((pattern) => pattern.test(text))
}
