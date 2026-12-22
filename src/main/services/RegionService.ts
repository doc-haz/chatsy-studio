import { app } from 'electron'

import { inferDesktopEdition } from './DesktopRegionService'

const DEFAULT_COUNTRY = 'US'

export function resolveLocalCountry(): string {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const country = typeof app.getLocaleCountryCode === 'function' ? app.getLocaleCountryCode() : ''
    const preferred = typeof app.getPreferredSystemLanguages === 'function' ? app.getPreferredSystemLanguages()[0] : ''
    const locale = preferred || (typeof app.getLocale === 'function' ? app.getLocale() : '')
    if (inferDesktopEdition(timeZone, country, locale) === 'cn') return 'CN'
    if (country) return country.toUpperCase()
    try {
      const region = locale ? new Intl.Locale(locale).region : undefined
      if (region) return region.toUpperCase()
    } catch {
      // Some locale tags are not valid BCP 47; fall through to the global default.
    }
  } catch {
    // Electron app metadata is unavailable in some host environments; keep a safe default.
  }
  return DEFAULT_COUNTRY
}

class RegionService {
  async getCountry(signal?: AbortSignal): Promise<string> {
    signal?.throwIfAborted()
    return resolveLocalCountry()
  }

  async detectIsInChina(signal?: AbortSignal): Promise<boolean> {
    signal?.throwIfAborted()
    return resolveLocalCountry() === 'CN'
  }

  async isInChina(signal?: AbortSignal): Promise<boolean> {
    return this.detectIsInChina(signal)
  }
}

export const regionService = new RegionService()
