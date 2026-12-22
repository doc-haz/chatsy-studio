import { readdirSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { auditLocaleValues, decodeUtf8Strict, readJsonUtf8 } from '../chatsy/i18n-integrity.mjs'

const projectRoot = path.join(import.meta.dirname, '..', '..')
const catalogDirs = ['src/renderer/i18n/locales', 'src/main/i18n/locales']

describe('CHATSY translation integrity (UNICODE-001)', () => {
  it('rejects invalid UTF-8 instead of silently replacing bytes', () => {
    expect(() => decodeUtf8Strict(Uint8Array.from([0x63, 0x61, 0x6e, 0x63, 0x69, 0xf3, 0x6e]), 'fixture')).toThrow(
      /invalid UTF-8/
    )
    expect(decodeUtf8Strict(new TextEncoder().encode('canción → niño'))).toBe('canción → niño')
  })

  it('detects question-mark replacement, mojibake, U+FFFD and unpaired question marks', () => {
    const english = {
      'settings.credential_vault.password_mismatch': 'Passwords do not match.',
      'extensions.remote_catalog.local_note': 'Revoke it in Settings → General.',
      'settings.title': 'Settings'
    }
    const corrupted = {
      'settings.credential_vault.password_mismatch': 'Las contrase?as no coinciden.',
      'extensions.remote_catalog.local_note': 'Revocable en Configuraci?n ? General.',
      'settings.title': 'Configuraci\u00F3n con \uFFFD y canci\u00C3\u00B3n'
    }
    const issues = auditLocaleValues('es-mx.json', corrupted, english)
    expect(issues.map((issue) => `${issue.key}:${issue.code}`)).toEqual(
      expect.arrayContaining([
        'settings.credential_vault.password_mismatch:question-mark-inside-word',
        'extensions.remote_catalog.local_note:question-mark-inside-word',
        'extensions.remote_catalog.local_note:unbalanced-question-marks',
        'settings.title:mojibake',
        'settings.title:replacement-character'
      ])
    )
    expect(
      auditLocaleValues(
        'en-us.json',
        { 'extensions.remote_catalog.local_note': 'Settings ? General.' },
        {
          'extensions.remote_catalog.local_note': 'Settings → General.'
        }
      )
    ).toEqual([
      expect.objectContaining({
        key: 'extensions.remote_catalog.local_note',
        code: 'missing-arrow-separator'
      })
    ])
  })

  it('accepts legitimate Spanish and French punctuation and accented text', () => {
    const english = {
      'chat.delete.confirm': 'Delete this conversation?',
      'settings.credential_vault.title': 'Credential vault',
      'settings.credential_vault.password_mismatch': 'Passwords do not match.'
    }
    expect(
      auditLocaleValues(
        'es-mx.json',
        {
          'chat.delete.confirm': '¿Eliminar esta conversación?',
          'settings.credential_vault.title': 'Almacén de credenciales',
          'settings.credential_vault.password_mismatch': 'Las contraseñas no coinciden.'
        },
        english
      )
    ).toEqual([])
    expect(
      auditLocaleValues(
        'fr-fr.json',
        { 'chat.delete.confirm': 'Supprimer cette conversation ? Cette action est irréversible.' },
        english
      )
    ).toEqual([])
  })

  it('keeps every shipped locale file strict UTF-8 with clean question marks and arrow parity', () => {
    for (const dirRelative of catalogDirs) {
      const dir = path.join(projectRoot, dirRelative)
      const english = readJsonUtf8<Record<string, unknown>>(path.join(dir, 'en-us.json'))
      for (const file of readdirSync(dir)
        .filter((entry) => entry.endsWith('.json'))
        .sort()) {
        const values = readJsonUtf8<Record<string, unknown>>(path.join(dir, file))
        expect(auditLocaleValues(file, values, english), `${dirRelative}/${file}`).toEqual([])
      }
    }
  })

  it('has no corrupted accents in the Spanish menus and vault translations fixed for v0.2.1', () => {
    for (const dirRelative of catalogDirs) {
      const dir = path.join(projectRoot, dirRelative)
      const english = readJsonUtf8<Record<string, unknown>>(path.join(dir, 'en-us.json'))
      const esMx = readJsonUtf8<Record<string, string>>(path.join(dir, 'es-mx.json'))
      const esEs = readJsonUtf8<Record<string, string>>(path.join(dir, 'es-es.json'))
      expect(auditLocaleValues('es-mx.json', esMx, english), `${dirRelative} es-MX`).toEqual([])
      expect(auditLocaleValues('es-es.json', esEs, english), `${dirRelative} es-ES`).toEqual([])
    }
    const rendererDir = path.join(projectRoot, 'src/renderer/i18n/locales')
    const esMx = readJsonUtf8<Record<string, string>>(path.join(rendererDir, 'es-mx.json'))
    const esEs = readJsonUtf8<Record<string, string>>(path.join(rendererDir, 'es-es.json'))
    for (const values of [esMx, esEs]) {
      expect(values['extensions.remote_catalog.allow']).toBe('Permitir catálogos remotos')
      expect(values['extensions.remote_catalog.local_note']).toContain('Configuración → General.')
      expect(values['onboarding.privacy.chatsy_summary']).toContain('imágenes de perfil')
      expect(values['onboarding.privacy.chatsy_summary']).toContain('únicamente si permites explícitamente')
      expect(values['settings.credential_vault.password_mismatch']).toBe('Las contraseñas no coinciden.')
      expect(values['settings.credential_vault.title']).toBe('Almacén de credenciales')
      expect(values['settings.credential_vault.uninitialized_description']).toContain('mínimo {{min}} caracteres')
      expect(values['settings.general.sections.remote_catalog']).toBe('Catálogos remotos y privacidad')
    }
  })
})
