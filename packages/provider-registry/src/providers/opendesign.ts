import { defineProvider } from './types'

export default defineProvider({
  id: 'opendesign',
  name: 'OpenDesign',
  defaultChatEndpoint: 'openai-chat-completions',
  endpointConfigs: {
    'openai-chat-completions': {
      adapterFamily: 'openai-compatible',
      baseUrl: 'https://amr-link.open-design.ai/v1',
      modelsApiUrls: { default: 'https://amr-link.open-design.ai/v1/models' },
      reasoningFormat: { type: 'openai-chat' }
    }
  },
  metadata: { website: { official: 'https://open-design.ai' } },
  availableInEditions: ['global'],
  supplementModelsFromRegistry: true,
  overrides: [
    {
      modelId: 'deepseek-v4-1-flash',
      apiModelId: 'deepseek-v4.1-flash-1214',
      endpointTypes: ['openai-chat-completions']
    }
  ]
})
