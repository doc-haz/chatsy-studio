import { application } from '@application'

type PreferenceReader = {
  get: (key: string) => unknown
}

export interface UserProfileContextOptions {
  /** Omit preference fields already governed by an active Taste context block. */
  includePreferences?: boolean
}

/**
 * Build an opt-in personal profile context block for AI prompts.
 * Returns undefined unless the user explicitly enabled profile context.
 */
export function buildUserProfileContext(options: UserProfileContextOptions = {}): string | undefined {
  let preferences: PreferenceReader
  try {
    preferences = application.get('PreferenceService') as unknown as PreferenceReader
  } catch {
    return undefined
  }

  if (preferences.get('app.user.profile_context_enabled') !== true) return undefined

  const lines: string[] = []
  const add = (label: string, key: string) => {
    const value = preferences.get(key)
    if (typeof value === 'string' && value.trim()) {
      lines.push(`${label}: ${value.trim()}`)
    }
  }

  add('Name', 'app.user.name')
  add('Last name', 'app.user.last_name')
  add('Nickname', 'app.user.nickname')
  add('Username', 'app.user.username')
  add('Profession', 'app.user.profession')
  add('About', 'app.user.about')
  add('Time zone', 'app.user.timezone')
  add('Regional format', 'app.user.regional_format')
  if (options.includePreferences !== false) {
    add('Personal preferences', 'app.user.personal_preferences')
    add('Custom instructions', 'app.user.custom_instructions')
    add('Preferred language', 'agent.language')
    add('Response tone', 'app.user.response_tone')
    add('Response length', 'app.user.response_length')
    add('Response style', 'app.user.response_style')
  }

  if (lines.length === 0) return undefined

  return `<user_profile>\n${lines.join('\n')}\n</user_profile>\nUse this profile only to personalize your responses when relevant. Follow any custom instructions and response preferences above without unnecessarily repeating private details.`
}
