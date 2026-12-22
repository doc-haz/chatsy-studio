import type { Session } from 'electron'

import { application } from '@application'

import { SPELLCHECK_DICTIONARY_DOWNLOAD_URL, SPELLCHECK_LOOPBACK_DOWNLOAD_URL } from './spellCheckUrls'

export function applySpellCheckSettings(targetSession: Session, enabled: boolean, languages: readonly string[]): void {
  if (typeof targetSession.setSpellCheckerDictionaryDownloadURL === 'function') {
    targetSession.setSpellCheckerDictionaryDownloadURL(
      enabled ? SPELLCHECK_DICTIONARY_DOWNLOAD_URL : SPELLCHECK_LOOPBACK_DOWNLOAD_URL
    )
  }
  targetSession.setSpellCheckerEnabled(enabled)
  if (enabled && languages.length > 0) {
    targetSession.setSpellCheckerLanguages([...languages])
  } else {
    targetSession.setSpellCheckerLanguages([])
  }
}

export function applySpellCheckPreference(targetSession: Session): void {
  const preferenceService = application.get('PreferenceService')
  applySpellCheckSettings(
    targetSession,
    preferenceService.get('app.spell_check.enabled'),
    preferenceService.get('app.spell_check.languages')
  )
}
