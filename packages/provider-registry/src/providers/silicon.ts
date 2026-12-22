import { openaiCompatible } from './types'

const siliconReasoningWire = {
  off: { operations: [{ target: 'enable_thinking' as const, value: { source: 'literal' as const, value: false } }] },
  auto: {
    operations: [
      { target: 'enable_thinking' as const, value: { source: 'literal' as const, value: true } },
      { target: 'thinking_budget' as const, value: { source: 'budget' as const } }
    ],
    budget: { missing: { type: 'omit-value' as const } }
  },
  effort: {
    operations: [
      { target: 'enable_thinking' as const, value: { source: 'literal' as const, value: true } },
      { target: 'thinking_budget' as const, value: { source: 'budget' as const } }
    ],
    budget: { missing: { type: 'omit-value' as const } }
  }
}

const siliconReasoningModels = [
  'deepseek-v3-1',
  'deepseek-v3-1-terminus',
  'deepseek-v3-2',
  'deepseek-v3-2-exp',
  'deepseek-v4-flash',
  'deepseek-v4-pro',
  'glm-4-5-air',
  'glm-5',
  'glm-5-1',
  'glm-5-2',
  'glm-5v-turbo',
  'hunyuan-a13b-instruct',
  'qwen3-14b',
  'qwen3-32b',
  'qwen3-235b-a22b',
  'qwen3-5-9b',
  'qwen3-5-27b',
  'qwen3-5-35b-a3b',
  'qwen3-5-122b-a10b',
  'qwen3-5-397b-a17b',
  'qwen3-6-27b',
  'qwen3-6-35b-a3b',
  'qwen3-8b',
  'qwen3-vl-30b-a3b',
  'qwen3-vl-235b-a22b'
]

/** Shared by the Global default preset and the opt-in China regional preset. */
export const siliconModelTemplates = siliconReasoningModels.map((modelId) => ({
  modelId,
  ...(modelId === 'qwen3-vl-235b-a22b' ? { capabilities: { add: ['reasoning' as const] } } : {}),
  reasoningContracts: {
    'openai-chat-completions': {
      wire: siliconReasoningWire,
      ...(modelId === 'qwen3-vl-235b-a22b'
        ? { support: { controls: [{ kind: 'budget' as const, min: 1024, max: 38_912 }] } }
        : {})
    }
  }
}))

export default openaiCompatible({
  id: 'silicon',
  name: 'SiliconFlow',
  availableInEditions: ['global', 'cn'],
  // International default. The base URL intentionally omits `/v1`; the
  // provider config/request layer appends it exactly once for each endpoint
  // and model listing (`listModels.ts`), matching SiliconFlow's documented
  // root and preventing `/v1/v1` paths.
  baseUrl: 'https://api.siliconflow.com',
  reasoningFormat: { type: 'openai-chat' },
  anthropic: 'https://api.siliconflow.com',
  website: {
    apiKey: 'https://cloud.siliconflow.com/account/ak',
    docs: 'https://docs.siliconflow.com/',
    models: 'https://cloud.siliconflow.com/models',
    official: 'https://www.siliconflow.com'
  },
  modelsDevProvider: 'siliconflow',
  modelTemplates: siliconModelTemplates
})
