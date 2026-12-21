/**
 * Release hygiene rules for CHATSY STUDIO distributable documentation.
 *
 * Rules intentionally contain generic patterns (never the owner's real paths
 * or usernames) so the control itself does not reintroduce private data.
 * Findings returned by scanTextForReleaseHygiene are sanitized and never
 * include the matched text, only rule metadata and approximate location.
 */

export const PACKAGED_CHATSY_DOCS = Object.freeze([
  'PORTABLE_ARCHITECTURE.md',
  'PORTABLE_UPDATE_GUIDE.md',
  'CREDENTIAL_VAULT.md',
  'SECURITY.md',
  'NORTON_DETECTIONS.md',
  'IDENTITY.md'
])

export const PACKAGED_TEXT_SOURCES = Object.freeze([
  { source: 'docs/chatsy/portable/LEEME.txt', packaged: 'LEEME.txt' },
  { source: 'docs/chatsy/portable/README-PORTABLE.txt', packaged: 'README-PORTABLE.txt' },
  { source: 'LICENSE', packaged: 'LICENSE' },
  { source: 'THIRD_PARTY_NOTICES.md', packaged: 'THIRD_PARTY_NOTICES.md' },
  ...PACKAGED_CHATSY_DOCS.map((name) => ({
    source: `docs/chatsy/${name}`,
    packaged: `docs/${name}`
  }))
])

const WINDOWS_USER_PROFILE_PATH =
  /[A-Za-z]:[\\/]+Users[\\/]+(?!(?:<|%|\$|Public\b|Default(?: User)?\b|All Users\b))[^\s\\/`"'<>]+/gi
const WINDOWS_PRIVATE_ABSOLUTE_PATH =
  /(?<!file:\/\/\/)(?<![A-Za-z0-9])[A-Z]:(?!\\+(?:Windows\b|Program Files\b|Program Files \(x86\)\b|ProgramData\b|Users(?:\\+|\/))|\/+(?:Windows\b|Program Files\b|Program Files \(x86\)\b|ProgramData\b|Users\/))[\\/]+[A-Za-z0-9_.][A-Za-z0-9_. -]{2,}(?:[\\/]+[A-Za-z0-9_.][A-Za-z0-9_. -]+)*/g
const POSIX_USER_HOME_PATH =
  /(?<![A-Za-z0-9._-])\/(?:home|Users)\/(?!<|%|\$|user\b|usuario\b|Shared\/)[A-Za-z0-9._-]+\//g

export const RELEASE_HYGIENE_PATTERNS = Object.freeze([
  {
    id: 'windows-user-profile-path',
    category: 'private-path',
    severity: 'MEDIUM',
    description: 'Ruta absoluta de perfil de usuario Windows',
    recommendation: 'Sustituye la ruta por un marcador genérico como %USERPROFILE% o <usuario>.',
    pattern: WINDOWS_USER_PROFILE_PATH
  },
  {
    id: 'windows-private-absolute-path',
    category: 'private-path',
    severity: 'MEDIUM',
    description: 'Ruta absoluta Windows ajena a directorios de sistema o marcadores',
    recommendation: 'Usa una ruta relativa al repositorio o un marcador documental, no una ruta local.',
    pattern: WINDOWS_PRIVATE_ABSOLUTE_PATH
  },
  {
    id: 'posix-user-home-path',
    category: 'private-path',
    severity: 'MEDIUM',
    description: 'Ruta absoluta de directorio personal POSIX',
    recommendation: 'Sustituye la ruta por un marcador como <usuario> o $HOME.',
    pattern: POSIX_USER_HOME_PATH
  },
  {
    id: 'private-key-block',
    category: 'secret',
    severity: 'HIGH',
    description: 'Bloque o cabecera de clave privada PEM',
    recommendation: 'Elimina el material de clave del artefacto y rota cualquier credencial afectada.',
    pattern: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/g
  },
  {
    id: 'known-api-token',
    category: 'secret',
    severity: 'HIGH',
    description: 'Token con prefijo de credencial conocido',
    recommendation: 'Elimina el token del artefacto y revócalo en el proveedor correspondiente.',
    pattern:
      /\b(?:sk-[A-Za-z0-9_-]{30,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AIza[0-9A-Za-z_-]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/g
  },
  {
    id: 'authorization-header',
    category: 'secret',
    severity: 'HIGH',
    description: 'Cabecera Authorization con credencial embebida',
    recommendation: 'Elimina la cabecera y rota la credencial asociada.',
    pattern: /\bAuthorization\s*:\s*(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{12,}/gi
  }
])

export const FORBIDDEN_PAYLOAD_NAMES = Object.freeze([
  'chatsy-data',
  '.chatsy-test-credentials',
  '.env',
  '.env.local',
  '.git'
])

/**
 * Scan text and return sanitized findings. Never include the matched value.
 * `allowFinding` is an internal predicate for narrow contextual allowlists;
 * it receives the raw match/line internally but returned objects never do.
 */
export function scanTextForReleaseHygiene(text, options = {}) {
  const findings = []
  for (const rule of RELEASE_HYGIENE_PATTERNS) {
    const flags = rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`
    const matcher = new RegExp(rule.pattern.source, flags)
    for (const match of text.matchAll(matcher)) {
      const index = match.index ?? 0
      const lineStart = text.lastIndexOf('\n', index - 1) + 1
      const lineEndIndex = text.indexOf('\n', index)
      const lineEnd = lineEndIndex === -1 ? text.length : lineEndIndex
      const lineText = text.slice(lineStart, lineEnd)
      const line = text.slice(0, index).split(/\r?\n/).length
      const column = index - lineStart + 1
      const context = text.slice(Math.max(0, index - 900), Math.min(text.length, index + 900))
      const candidate = { rule: rule.id, match: match[0], index, line, column, lineText, context }
      if (typeof options.allowFinding === 'function' && options.allowFinding(candidate)) continue
      findings.push({
        rule: rule.id,
        category: rule.category,
        severity: rule.severity,
        description: rule.description,
        recommendation: rule.recommendation,
        line,
        column
      })
    }
  }
  return findings
}
