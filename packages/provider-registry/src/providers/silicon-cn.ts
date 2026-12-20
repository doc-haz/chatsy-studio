import { siliconModelTemplates } from './silicon'
import { openaiCompatible } from './types'

/**
 * SiliconFlow China regional preset — an independent, opt-in account/endpoint
 * folded under the international default preset (`silicon`). China accounts and
 * API keys are separate from Global accounts, so the two keep separate provider
 * rows, keys, models and custom base-URL overrides.
 */
export default openaiCompatible({
  id: 'silicon-cn',
  name: 'SiliconFlow CN',
  availableInEditions: ['global', 'cn'],
  baseUrl: 'https://api.siliconflow.cn/v1',
  reasoningFormat: { type: 'openai-chat' },
  anthropic: 'https://api.siliconflow.cn',
  website: {
    apiKey: 'https://cloud.siliconflow.cn/i/d1nTBKXU',
    docs: 'https://docs.siliconflow.cn/',
    models: 'https://cloud.siliconflow.cn/models',
    official: 'https://www.siliconflow.cn'
  },
  presetProviderId: 'silicon',
  modelsDevProvider: 'siliconflow',
  modelTemplates: siliconModelTemplates
})
