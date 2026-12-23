import { setupTestDatabase } from '@test-helpers/db'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import { agentTable } from '@data/db/schemas/agent'
import { assistantTable } from '@data/db/schemas/assistant'
import { preferenceTable } from '@data/db/schemas/preference'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { ChatsyHomeProviderSeeder } from '@data/db/seeding/seeders/ChatsyHomeProviderSeeder'
import { ChatsyIdentityUpgradeSeeder } from '@data/db/seeding/seeders/ChatsyIdentityUpgradeSeeder'
import { ChatsyTranslateDefaultUpgradeSeeder } from '@data/db/seeding/seeders/ChatsyTranslateDefaultUpgradeSeeder'
import { CHATSY_HOME_PROVIDER_ID } from '@shared/data/presets/chatsyHome'
import { DEFAULT_ASSISTANT_SETTINGS } from '@shared/data/types/assistant'

import assistantDefinition from '../../../../../../../resources/builtin-agents/cherry-assistant/agent.json'

describe('Mission 004 seeders', () => {
  const dbh = setupTestDatabase()

  async function readPreference(key: string) {
    const rows = await dbh.db.select().from(preferenceTable)
    return rows.find((row) => row.scope === 'default' && row.key === key)?.value
  }

  it('seeds CHATSY HOME as a preconfigured custom OpenAI-compatible provider once', async () => {
    new ChatsyHomeProviderSeeder().run(dbh.db)
    const [provider] = await dbh.db
      .select()
      .from(userProviderTable)
      .where(eq(userProviderTable.providerId, CHATSY_HOME_PROVIDER_ID))
      .limit(1)

    expect(provider).toMatchObject({
      providerId: CHATSY_HOME_PROVIDER_ID,
      name: 'CHATSY HOME',
      presetProviderId: null,
      defaultChatEndpoint: 'openai-chat-completions',
      isEnabled: false
    })
    expect(provider?.endpointConfigs?.['openai-chat-completions']?.baseUrl).toBe('http://localhost:3000/v1')
  })

  it('does not overwrite user edits to CHATSY HOME on later runs', async () => {
    new ChatsyHomeProviderSeeder().run(dbh.db)
    await dbh.db
      .update(userProviderTable)
      .set({
        name: 'Mi CHATSY HOME',
        endpointConfigs: {
          'openai-chat-completions': { baseUrl: 'http://192.168.1.10:3000/v1' }
        }
      })
      .where(eq(userProviderTable.providerId, CHATSY_HOME_PROVIDER_ID))

    new ChatsyHomeProviderSeeder().run(dbh.db)

    const [provider] = await dbh.db
      .select()
      .from(userProviderTable)
      .where(eq(userProviderTable.providerId, CHATSY_HOME_PROVIDER_ID))
      .limit(1)
    expect(provider).toMatchObject({ name: 'Mi CHATSY HOME' })
    expect(provider?.endpointConfigs?.['openai-chat-completions']?.baseUrl).toBe('http://192.168.1.10:3000/v1')
  })

  it('migrates only untouched legacy translate defaults to es-MX', async () => {
    await dbh.db.insert(preferenceTable).values([
      { scope: 'default', key: 'feature.translate.page.target_language', value: 'zh-cn' },
      { scope: 'default', key: 'feature.translate.mini_window.target_lang', value: 'zh-cn' },
      { scope: 'default', key: 'feature.translate.action.preferred_lang', value: 'fr-fr' },
      { scope: 'default', key: 'chat.input.translate.target_language', value: 'en-us' },
      { scope: 'default', key: 'feature.translate.page.bidirectional_pair', value: ['zh-cn', 'en-us'] },
      { scope: 'default', key: 'custom.kept_language', value: 'zh-cn' }
    ])

    new ChatsyTranslateDefaultUpgradeSeeder().run(dbh.db)

    expect(await readPreference('feature.translate.page.target_language')).toBe('es-mx')
    expect(await readPreference('feature.translate.mini_window.target_lang')).toBe('es-mx')
    expect(await readPreference('feature.translate.action.preferred_lang')).toBe('fr-fr')
    expect(await readPreference('chat.input.translate.target_language')).toBe('es-mx')
    expect(await readPreference('feature.translate.page.bidirectional_pair')).toEqual(['es-mx', 'en-us'])
    expect(await readPreference('custom.kept_language')).toBe('zh-cn')
  })

  it('migrates only stock built-in names and avatars and preserves customizations', async () => {
    const currentPrompt = assistantDefinition.instructions['en-US']
    const legacyPrompt = currentPrompt
      .replaceAll('CHATSY Work', 'CHATSY Assistant')
      .replace('built-in work Agent', 'built-in general-purpose Agent')
    await dbh.db.insert(agentTable).values([
      {
        id: 'legacy-stock-work',
        type: 'pi-durable',
        name: 'CHATSY Assistant',
        instructions: legacyPrompt,
        configuration: { builtin_role: 'assistant', avatar: 'chatsy:assistant' },
        orderKey: 'a05',
        createdAt: Date.now(),
        updatedAt: 1
      },
      {
        id: 'legacy-assistant',
        type: 'pi-durable',
        name: 'Cherry Assistant',
        instructions: '',
        configuration: { builtin_role: 'assistant', avatar: '🍒' },
        orderKey: 'a0',
        createdAt: Date.now(),
        updatedAt: 1
      },
      {
        id: 'custom-assistant',
        type: 'pi-durable',
        name: 'Mi asistente',
        instructions: 'custom',
        configuration: { builtin_role: 'assistant', avatar: '🦊' },
        orderKey: 'a1',
        createdAt: Date.now(),
        updatedAt: 1
      },
      {
        id: 'support',
        type: 'pi-durable',
        name: 'Cherry Support',
        instructions: '',
        configuration: { builtin_role: 'support', avatar: '🧰' },
        orderKey: 'a2',
        createdAt: Date.now(),
        updatedAt: 1
      },
      {
        id: 'uploaded-avatar',
        type: 'pi-durable',
        name: 'Cherry Doctor',
        instructions: '',
        configuration: { builtin_role: 'doctor', avatar: '🩺' },
        orderKey: 'a3',
        createdAt: Date.now(),
        updatedAt: 1
      }
    ])
    await dbh.db.insert(assistantTable).values({
      id: 'default-assistant',
      name: 'Cherie',
      emoji: '😀',
      description: '',
      prompt: '',
      settings: DEFAULT_ASSISTANT_SETTINGS,
      orderKey: 'b0',
      createdAt: Date.now(),
      updatedAt: Date.now()
    })

    new ChatsyIdentityUpgradeSeeder().run(dbh.db)

    const agents = await dbh.db.select().from(agentTable)
    const byId = new Map(agents.map((agent) => [agent.id, agent]))
    const legacy = byId.get('legacy-assistant')
    expect(legacy?.name).toBe('CHATSY Work')
    expect((legacy?.configuration as { avatar?: string })?.avatar).toBe('chatsy:assistant')
    const stock = byId.get('legacy-stock-work')
    expect(stock?.name).toBe('CHATSY Work')
    expect(stock?.instructions).toBe(currentPrompt)
    expect((stock?.configuration as { avatar?: string })?.avatar).toBe('chatsy:assistant')
    const custom = byId.get('custom-assistant')
    expect(custom?.name).toBe('Mi asistente')
    expect(custom?.instructions).toBe('custom')
    expect((custom?.configuration as { avatar?: string })?.avatar).toBe('🦊')
    const support = byId.get('support')
    expect(support?.name).toBe('CHATSY Support')
    expect((support?.configuration as { avatar?: string })?.avatar).toBe('chatsy:support')
    const doctor = byId.get('uploaded-avatar')
    expect(doctor?.name).toBe('CHATSY Doctor')
    expect((doctor?.configuration as { avatar?: string })?.avatar).toBe('chatsy:doctor')

    const [assistant] = await dbh.db.select().from(assistantTable).where(eq(assistantTable.id, 'default-assistant'))
    expect(assistant?.name).toBe('CHATSY')
    expect(assistant?.emoji).toBe('chatsy:studio')
  })
})
