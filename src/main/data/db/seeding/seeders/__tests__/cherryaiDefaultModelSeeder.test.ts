import { setupTestDatabase } from '@test-helpers/db'
import { mockMainLoggerService } from '@test-mocks/MainLoggerService'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'

import { agentTable } from '@data/db/schemas/agent'
import { assistantTable } from '@data/db/schemas/assistant'
import { preferenceTable } from '@data/db/schemas/preference'
import { userModelTable } from '@data/db/schemas/userModel'
import { userProviderTable } from '@data/db/schemas/userProvider'
import {
  CherryAiDefaultModelSeeder,
  DEFAULT_MODEL_PREFERENCE_KEYS
} from '@data/db/seeding/seeders/cherryaiDefaultModelSeeder'
import { generateOrderKeyBetween } from '@data/services/utils/orderKey'
import { CHERRYAI_DEFAULT_UNIQUE_MODEL_ID, CHERRYAI_PROVIDER_ID } from '@shared/data/presets/cherryai'
import { DEFAULT_ASSISTANT_SETTINGS } from '@shared/data/types/assistant'

describe('CherryAiDefaultModelSeeder', () => {
  const dbh = setupTestDatabase()

  beforeEach(() => {
    mockMainLoggerService.warn.mockClear()
  })

  async function readPreferenceValue(key: string) {
    const rows = await dbh.db.select().from(preferenceTable)
    return rows.find((row) => row.scope === 'default' && row.key === key)?.value
  }

  it('does not seed CherryAI providers, models, or default model preferences', async () => {
    new CherryAiDefaultModelSeeder().run(dbh.db)

    const providers = await dbh.db.select().from(userProviderTable)
    const models = await dbh.db.select().from(userModelTable)
    const preferences = await dbh.db.select().from(preferenceTable)

    expect(providers).toHaveLength(0)
    expect(models).toHaveLength(0)
    expect(preferences).toHaveLength(0)
  })

  it('clears only legacy CherryAI default model selections and preserves other values', async () => {
    const values = [
      ...DEFAULT_MODEL_PREFERENCE_KEYS.map((key) => ({
        scope: 'default',
        key,
        value: CHERRYAI_DEFAULT_UNIQUE_MODEL_ID
      })),
      { scope: 'default', key: 'custom.kept_model', value: CHERRYAI_DEFAULT_UNIQUE_MODEL_ID }
    ]
    await dbh.db.insert(preferenceTable).values(values)
    await dbh.db
      .update(preferenceTable)
      .set({ value: 'openai::gpt-4o' })
      .where(eq(preferenceTable.key, 'feature.code.model_id'))
    await dbh.db
      .update(preferenceTable)
      .set({ value: 'anthropic::claude-3-haiku' })
      .where(eq(preferenceTable.key, 'feature.quick_assistant.model_id'))

    new CherryAiDefaultModelSeeder().run(dbh.db)

    for (const key of DEFAULT_MODEL_PREFERENCE_KEYS) {
      const value = await readPreferenceValue(key)
      if (key === 'feature.code.model_id') {
        expect(value).toBe('openai::gpt-4o')
      } else if (key === 'feature.quick_assistant.model_id') {
        expect(value).toBe('anthropic::claude-3-haiku')
      } else {
        expect(value).toBeNull()
      }
    }
    expect(await readPreferenceValue('custom.kept_model')).toBe(CHERRYAI_DEFAULT_UNIQUE_MODEL_ID)
  })

  it('clears the legacy CherryAI model only on assistants that inherited it', async () => {
    await dbh.db.insert(userProviderTable).values([
      {
        providerId: CHERRYAI_PROVIDER_ID,
        name: 'CherryAI',
        isEnabled: false,
        orderKey: generateOrderKeyBetween(null, null)
      },
      {
        providerId: 'openai',
        name: 'OpenAI',
        isEnabled: true,
        orderKey: generateOrderKeyBetween(null, null)
      }
    ])
    await dbh.db.insert(userModelTable).values([
      {
        id: CHERRYAI_DEFAULT_UNIQUE_MODEL_ID,
        providerId: CHERRYAI_PROVIDER_ID,
        modelId: 'qwen',
        presetModelId: 'qwen',
        orderKey: generateOrderKeyBetween(null, null)
      },
      {
        id: 'openai::gpt-4o',
        providerId: 'openai',
        modelId: 'gpt-4o',
        presetModelId: 'gpt-4o',
        orderKey: generateOrderKeyBetween(null, null)
      }
    ])
    await dbh.db.insert(assistantTable).values([
      {
        id: 'legacy-default',
        name: 'CHATSY',
        emoji: 'chatsy:studio',
        description: '',
        modelId: CHERRYAI_DEFAULT_UNIQUE_MODEL_ID,
        prompt: '',
        settings: DEFAULT_ASSISTANT_SETTINGS,
        orderKey: 'a0',
        createdAt: Date.now(),
        updatedAt: Date.now()
      },
      {
        id: 'custom-assistant',
        name: 'Custom',
        emoji: '🤖',
        description: '',
        modelId: 'openai::gpt-4o',
        prompt: 'Custom instructions',
        settings: DEFAULT_ASSISTANT_SETTINGS,
        orderKey: 'a1',
        createdAt: Date.now(),
        updatedAt: Date.now()
      }
    ])

    new CherryAiDefaultModelSeeder().run(dbh.db)

    const rows = await dbh.db.select().from(assistantTable)
    const byId = new Map(rows.map((row) => [row.id, row]))
    expect(byId.get('legacy-default')?.modelId).toBeNull()
    expect(byId.get('custom-assistant')?.modelId).toBe('openai::gpt-4o')
    expect(byId.get('custom-assistant')?.prompt).toBe('Custom instructions')
  })

  it('clears the legacy CherryAI model only on agents that inherited it', async () => {
    await dbh.db.insert(userProviderTable).values([
      {
        providerId: CHERRYAI_PROVIDER_ID,
        name: 'CherryAI',
        isEnabled: false,
        orderKey: generateOrderKeyBetween(null, null)
      },
      {
        providerId: 'openai',
        name: 'OpenAI',
        isEnabled: true,
        orderKey: generateOrderKeyBetween(null, null)
      }
    ])
    await dbh.db.insert(userModelTable).values([
      {
        id: CHERRYAI_DEFAULT_UNIQUE_MODEL_ID,
        providerId: CHERRYAI_PROVIDER_ID,
        modelId: 'qwen',
        presetModelId: 'qwen',
        orderKey: generateOrderKeyBetween(null, null)
      },
      {
        id: 'openai::gpt-4o',
        providerId: 'openai',
        modelId: 'gpt-4o',
        presetModelId: 'gpt-4o',
        orderKey: generateOrderKeyBetween(null, null)
      }
    ])
    await dbh.db.insert(agentTable).values([
      {
        id: 'legacy-agent',
        type: 'pi-durable',
        name: 'Legacy Agent',
        instructions: 'inherited instructions',
        model: CHERRYAI_DEFAULT_UNIQUE_MODEL_ID,
        configuration: { builtin_role: 'assistant' },
        orderKey: 'a0'
      },
      {
        id: 'custom-agent',
        type: 'pi-durable',
        name: 'Custom Agent',
        instructions: 'custom instructions',
        model: 'openai::gpt-4o',
        configuration: { builtin_role: 'assistant' },
        orderKey: 'a1'
      }
    ])

    new CherryAiDefaultModelSeeder().run(dbh.db)

    const agents = await dbh.db.select().from(agentTable)
    const byId = new Map(agents.map((agent) => [agent.id, agent]))
    expect(byId.get('legacy-agent')?.model).toBeNull()
    expect(byId.get('custom-agent')?.model).toBe('openai::gpt-4o')
    expect(byId.get('custom-agent')?.instructions).toBe('custom instructions')
  })

  it('leaves optional CherryAI provider and model rows untouched and does not re-enable providers', async () => {
    await dbh.db.insert(userProviderTable).values([
      {
        providerId: CHERRYAI_PROVIDER_ID,
        name: 'Renamed CherryAI',
        isEnabled: false,
        orderKey: generateOrderKeyBetween(null, null)
      }
    ])

    new CherryAiDefaultModelSeeder().run(dbh.db)

    const [provider] = await dbh.db
      .select()
      .from(userProviderTable)
      .where(eq(userProviderTable.providerId, CHERRYAI_PROVIDER_ID))
      .limit(1)

    expect(provider).toMatchObject({
      providerId: CHERRYAI_PROVIDER_ID,
      name: 'Renamed CherryAI',
      isEnabled: false
    })
    expect(mockMainLoggerService.warn).not.toHaveBeenCalled()
  })
})
