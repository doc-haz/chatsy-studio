import { beforeEach, describe, expect, it, vi } from 'vitest'

const { preferenceGet } = vi.hoisted(() => ({ preferenceGet: vi.fn() }))

vi.mock('@application', () => ({
  application: {
    get: (name: string) => {
      if (name === 'PreferenceService') return { get: preferenceGet }
      throw new Error(`Unexpected application.get(${name})`)
    }
  }
}))

const { buildUserProfileContext } = await import('../userProfileContext')

describe('buildUserProfileContext', () => {
  let values: Record<string, unknown>

  beforeEach(() => {
    values = {}
    preferenceGet.mockImplementation((key: string) => values[key] ?? null)
  })

  it('returns undefined when profile context is disabled or unset', () => {
    values = { 'app.user.name': 'Ana', 'app.user.profile_context_enabled': false }
    expect(buildUserProfileContext()).toBeUndefined()

    values = { 'app.user.name': 'Ana' }
    expect(buildUserProfileContext()).toBeUndefined()
  })

  it('returns undefined when enabled but no profile field has content', () => {
    values = {
      'app.user.profile_context_enabled': true,
      'app.user.name': '   ',
      'app.user.nickname': null,
      'app.user.profession': 42
    }
    expect(buildUserProfileContext()).toBeUndefined()
  })

  it('includes only non-empty profile fields when explicitly enabled', () => {
    values = {
      'app.user.profile_context_enabled': true,
      'app.user.name': 'Ana',
      'app.user.last_name': 'López',
      'app.user.nickname': '',
      'app.user.profession': 'Ingeniera',
      'app.user.custom_instructions': 'Responde en español de México.',
      'app.user.response_tone': 'cercano',
      'agent.language': 'Español de México'
    }

    const context = buildUserProfileContext()

    expect(context).toContain('<user_profile>')
    expect(context).toContain('Name: Ana')
    expect(context).toContain('Last name: López')
    expect(context).toContain('Profession: Ingeniera')
    expect(context).toContain('Custom instructions: Responde en español de México.')
    expect(context).toContain('Response tone: cercano')
    expect(context).toContain('Preferred language: Español de México')
    expect(context).not.toContain('Nickname:')
    expect(context).toContain('</user_profile>')
  })

  it('omits preference fields when Taste already governs them', () => {
    values = {
      'app.user.profile_context_enabled': true,
      'app.user.name': 'Ana',
      'app.user.personal_preferences': 'Respuestas concisas.',
      'app.user.custom_instructions': 'Evita emojis.',
      'app.user.response_tone': 'formal',
      'agent.language': 'Español de México'
    }

    const context = buildUserProfileContext({ includePreferences: false })

    expect(context).toContain('Name: Ana')
    expect(context).not.toContain('Personal preferences:')
    expect(context).not.toContain('Custom instructions:')
    expect(context).not.toContain('Preferred language:')
    expect(context).not.toContain('Response tone:')
  })

  it('stops exposing profile context immediately when authorization is revoked', () => {
    values = {
      'app.user.profile_context_enabled': true,
      'app.user.name': 'Ana',
      'app.privacy.data_collection.enabled': true
    }
    expect(buildUserProfileContext()).toContain('Name: Ana')

    values['app.user.profile_context_enabled'] = false
    expect(buildUserProfileContext()).toBeUndefined()
  })

  it('does not share profile data when only privacy policy consent is present', () => {
    values = {
      'app.user.profile_context_enabled': false,
      'app.user.name': 'Ana',
      'app.privacy.policy_version': 'latest',
      'app.privacy.data_collection.enabled': true
    }

    expect(buildUserProfileContext()).toBeUndefined()
  })
})
