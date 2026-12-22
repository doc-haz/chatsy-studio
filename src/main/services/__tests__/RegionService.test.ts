import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  netFetchMock: vi.fn(),
  country: '',
  languages: [] as string[],
  locale: 'en-US',
  timeZone: 'America/Mexico_City'
}))

vi.mock('electron', () => ({
  app: {
    getLocaleCountryCode: () => state.country,
    getPreferredSystemLanguages: () => state.languages,
    getLocale: () => state.locale
  },
  net: { fetch: state.netFetchMock }
}))

import { regionService, resolveLocalCountry } from '../RegionService'

describe('RegionService (offline locale detection)', () => {
  beforeEach(() => {
    state.netFetchMock.mockReset()
    state.country = 'MX'
    state.languages = ['es-MX']
    state.locale = 'es-MX'
    state.timeZone = 'America/Mexico_City'
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(
      () => ({ timeZone: state.timeZone }) as Intl.ResolvedDateTimeFormatOptions
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('resolves the country from local locale without making any network request', async () => {
    await expect(regionService.getCountry()).resolves.toBe('MX')
    await expect(regionService.isInChina()).resolves.toBe(false)
    expect(state.netFetchMock).not.toHaveBeenCalled()
  })

  it('treats a mainland China country code or timezone as China', async () => {
    state.country = 'CN'
    state.languages = ['zh-CN']
    state.locale = 'zh-CN'
    await expect(regionService.detectIsInChina()).resolves.toBe(true)

    state.country = 'US'
    state.languages = ['en-US']
    state.locale = 'en-US'
    state.timeZone = 'Asia/Shanghai'
    await expect(regionService.isInChina()).resolves.toBe(true)
    expect(state.netFetchMock).not.toHaveBeenCalled()
  })

  it('falls back to the locale region and then to a safe global default', async () => {
    state.country = ''
    state.languages = []
    state.locale = 'es-MX'
    expect(resolveLocalCountry()).toBe('MX')

    state.languages = ['']
    state.locale = 'not_a_locale'
    state.timeZone = 'UTC'
    expect(resolveLocalCountry()).toBe('US')
    expect(state.netFetchMock).not.toHaveBeenCalled()
  })

  it('never throws when host locale metadata is unavailable', async () => {
    state.country = ''
    state.languages = []
    state.locale = ''
    state.timeZone = 'UTC'
    await expect(regionService.getCountry()).resolves.toBe('US')
    await expect(regionService.detectIsInChina()).resolves.toBe(false)
  })
})
