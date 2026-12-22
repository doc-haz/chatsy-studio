/** Default Electron/Chromium Hunspell dictionary CDN (only used when the user opts into spellcheck). */
export const SPELLCHECK_DICTIONARY_DOWNLOAD_URL = 'https://redirector.gvt1.com/edgedl/chrome/dict/'

/** Discard loopback endpoint used while spellcheck is disabled so no third-party request is created. */
export const SPELLCHECK_LOOPBACK_DOWNLOAD_URL = 'http://127.0.0.1:9/'
