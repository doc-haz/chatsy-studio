import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { providerModelEntries } from '../../scripts/canonicalize'
import { PROVIDERS } from '../providers'

const dataDir = join(fileURLToPath(import.meta.url), '..', '..', '..', 'data')

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(join(dataDir, file), 'utf8')) as T
}

const sourceProvider = (providerId: string) => {
  const provider = PROVIDERS.find(({ id }) => id === providerId)
  if (!provider) throw new Error(`Missing provider source: ${providerId}`)
  return provider
}

const generatedProviders = readJson<{
  providers: Array<{
    id: string
    name: string
    presetProviderId?: string
    endpointConfigs?: Record<string, { baseUrl?: string }>
    metadata?: { website?: Record<string, string> }
  }>
}>('providers.json').providers

const generatedOverrides = readJson<{
  overrides: Array<{ providerId: string; modelId: string; [key: string]: unknown }>
}>('provider-models.json').overrides

describe('SiliconFlow regional presets', () => {
  it('keeps the default silicon preset on the international endpoint without /v1', () => {
    const global = sourceProvider('silicon')
    const generated = generatedProviders.find(({ id }) => id === 'silicon')

    expect(global.name).toBe('SiliconFlow')
    expect(global.presetProviderId).toBeUndefined()
    expect(global.availableInEditions).toEqual(['global', 'cn'])
    expect(global.endpointConfigs?.['openai-chat-completions']).toMatchObject({
      adapterFamily: 'openai-compatible',
      baseUrl: 'https://api.siliconflow.com'
    })
    expect(global.endpointConfigs?.['openai-chat-completions']?.baseUrl).not.toMatch(/\/v1\/?$/)
    expect(global.endpointConfigs?.['anthropic-messages']).toMatchObject({
      adapterFamily: 'anthropic',
      baseUrl: 'https://api.siliconflow.com'
    })
    expect(global.availableInEditions).toContain('global')
    expect(global.metadata.website).toEqual({
      apiKey: 'https://cloud.siliconflow.com/account/ak',
      docs: 'https://docs.siliconflow.com/',
      models: 'https://cloud.siliconflow.com/models',
      official: 'https://www.siliconflow.com'
    })
    expect(generated).toMatchObject({
      id: 'silicon',
      name: 'SiliconFlow',
      endpointConfigs: {
        'openai-chat-completions': { baseUrl: 'https://api.siliconflow.com' },
        'anthropic-messages': { baseUrl: 'https://api.siliconflow.com' }
      }
    })
  })

  it('keeps SiliconFlow China as an independent opt-in regional preset', () => {
    const china = sourceProvider('silicon-cn')
    const generated = generatedProviders.find(({ id }) => id === 'silicon-cn')

    expect(china.name).toBe('SiliconFlow CN')
    expect(china.presetProviderId).toBe('silicon')
    expect(china.availableInEditions).toEqual(['global', 'cn'])
    expect(china.endpointConfigs?.['openai-chat-completions']).toMatchObject({
      adapterFamily: 'openai-compatible',
      baseUrl: 'https://api.siliconflow.cn/v1'
    })
    expect(china.endpointConfigs?.['anthropic-messages']).toMatchObject({
      adapterFamily: 'anthropic',
      baseUrl: 'https://api.siliconflow.cn'
    })
    expect(china.metadata.website).toEqual({
      apiKey: 'https://cloud.siliconflow.cn/i/d1nTBKXU',
      docs: 'https://docs.siliconflow.cn/',
      models: 'https://cloud.siliconflow.cn/models',
      official: 'https://www.siliconflow.cn'
    })
    expect(generated).toMatchObject({
      id: 'silicon-cn',
      name: 'SiliconFlow CN',
      presetProviderId: 'silicon',
      endpointConfigs: {
        'openai-chat-completions': { baseUrl: 'https://api.siliconflow.cn/v1' },
        'anthropic-messages': { baseUrl: 'https://api.siliconflow.cn' }
      }
    })
  })

  it('serves the same model catalog and reasoning contracts from both regional presets', () => {
    const globalEntries = providerModelEntries(sourceProvider('silicon'))
    const chinaEntries = providerModelEntries(sourceProvider('silicon-cn'))

    expect(chinaEntries).toEqual(globalEntries)
    expect(chinaEntries.find(({ modelId }) => modelId === 'qwen3-vl-235b-a22b')).toMatchObject({
      capabilities: { add: ['reasoning'] },
      reasoningContracts: {
        'openai-chat-completions': {
          support: { controls: [{ kind: 'budget', min: 1024, max: 38_912 }] }
        }
      }
    })

    const globalRows = generatedOverrides.filter(({ providerId }) => providerId === 'silicon')
    const chinaRows = generatedOverrides.filter(({ providerId }) => providerId === 'silicon-cn')
    const withoutProviderId = (rows: typeof globalRows) =>
      rows.map((row) => {
        const clone: Record<string, unknown> = { ...row }
        delete clone.providerId
        return clone
      })
    expect(globalRows.length).toBeGreaterThan(0)
    expect(withoutProviderId(chinaRows)).toEqual(withoutProviderId(globalRows))
  })
})
