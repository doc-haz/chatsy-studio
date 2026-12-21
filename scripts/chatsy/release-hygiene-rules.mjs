/**
 * Release hygiene rules for CHATSY STUDIO distributable documentation.
 *
 * These rules intentionally contain generic patterns (never the owner's real
 * paths or usernames) so the control itself does not reintroduce private data.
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

const WINDOWS_PRIVATE_PATH =
  /(?<![A-Za-z0-9])[A-Za-z]:\\(?!(?:Windows\b|Program Files\b|Program Files \(x86\)\b|ProgramData\b|Users\\(?:<|%|\$|Public\b|Default\b)))[^\s`"'<>)]+/gi

export const RELEASE_HYGIENE_PATTERNS = Object.freeze([
  {
    id: 'windows-user-profile-path',
    description: 'Ruta absoluta de perfil de usuario Windows',
    pattern: /[A-Za-z]:\\Users\\(?!(?:<|%|\$|Public\b|Default(?: User)?\b|All Users\b))[^\s\\`"'<>]+/gi
  },
  {
    id: 'windows-private-absolute-path',
    description: 'Ruta absoluta Windows ajena a directorios de sistema o marcadores',
    pattern: WINDOWS_PRIVATE_PATH
  },
  {
    id: 'posix-user-home-path',
    description: 'Ruta absoluta de directorio personal POSIX',
    pattern: /(?<![A-Za-z0-9._-])\/(?:home|Users)\/(?!<|%|\$|user\b|usuario\b|Shared\/)[A-Za-z0-9._-]+\//g
  },
  {
    id: 'private-key-block',
    description: 'Bloque de clave privada PEM',
    pattern: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/g
  },
  {
    id: 'known-api-token',
    description: 'Token con prefijo de credencial conocido',
    pattern:
      /\b(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AIza[0-9A-Za-z_-]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/g
  },
  {
    id: 'authorization-header',
    description: 'Cabecera Authorization con credencial embebida',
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

export function scanTextForReleaseHygiene(text) {
  const findings = []
  for (const rule of RELEASE_HYGIENE_PATTERNS) {
    const flags = rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`
    const matcher = new RegExp(rule.pattern.source, flags)
    for (const match of text.matchAll(matcher)) {
      const line = text.slice(0, match.index ?? 0).split(/\r?\n/).length
      findings.push({ rule: rule.id, description: rule.description, line, match: match[0] })
    }
  }
  return findings
}
