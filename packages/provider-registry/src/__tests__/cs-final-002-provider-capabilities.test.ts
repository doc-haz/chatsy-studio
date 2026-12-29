import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const dataDir = join(process.cwd(), 'packages/provider-registry/data')
const read = <T>(file: string): T => JSON.parse(readFileSync(join(dataDir, file), 'utf8')) as T

describe('CS-FINAL-002 CS-OWNER-015 provider capability provenance', () => {
  it('keeps OpenDesign and OpenRouter capabilities provider-specific without copying', () => {
    const providers = read<{ providers: Array<Record<string, unknown>> }>('providers.json').providers
    const overrides = read<{ overrides: Array<Record<string, unknown>> }>('provider-models.json').overrides
    const models = read<{ models: Array<Record<string, unknown>> }>('models.json').models

    const openDesign = providers.find((provider) => provider.id === 'opendesign')
    const openRouter = providers.find((provider) => provider.id === 'openrouter')
    const base = models.find((model) => model.id === 'deepseek-v4-1-flash')
    const openDesignOverride = overrides.find(
      (entry) => entry.providerId === 'opendesign' && entry.modelId === 'deepseek-v4-1-flash'
    )
    const openRouterOverride = overrides.find(
      (entry) => entry.providerId === 'openrouter' && entry.modelId === 'deepseek-v4-1-flash'
    )

    expect(base?.capabilities).toEqual(
      expect.arrayContaining(['function-call', 'image-recognition', 'reasoning', 'structured-output'])
    )
    expect(base?.reasoning).toMatchObject({
      controls: [{ kind: 'effort', values: ['none', 'low', 'high', 'max'] }]
    })
    expect(openDesign).toMatchObject({ defaultChatEndpoint: 'openai-chat-completions' })
    expect(openDesign?.serverTools).toBeUndefined()
    expect(openRouter?.serverTools).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'web-search' }),
        expect.objectContaining({ id: 'url-context' })
      ])
    )
    expect(openDesignOverride).toEqual({
      apiModelId: 'deepseek-v4.1-flash-1214',
      endpointTypes: ['openai-chat-completions'],
      modelId: 'deepseek-v4-1-flash',
      providerId: 'opendesign'
    })
    expect(openDesignOverride).not.toHaveProperty('capabilities')
    expect(openDesignOverride).not.toHaveProperty('serverTools')
    expect(openRouterOverride).toMatchObject({
      reasoningContracts: {
        'openai-chat-completions': {
          support: { defaultEffort: 'high', supportedEfforts: ['max', 'high', 'low', 'none'] }
        }
      }
    })
  })
})
