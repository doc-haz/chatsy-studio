import { mockRendererLoggerService } from '@test-mocks/RendererLoggerService'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createRegistry } from '@cherrystudio/provider-registry'
import { getModelDisplayTags } from '@renderer/utils/model/tags'
import { ENDPOINT_TYPE, MODALITY, MODEL_CAPABILITY, type Model } from '@shared/data/types/model'
import {
  isEmbeddingModel,
  isGenerateImageModel,
  isNonChatModel,
  isReasoningModel,
  isVisionModel
} from '@shared/utils/model'

import { bundledCatalog } from '../../../../../../../packages/provider-registry/src/bundled-catalog'
import { calculateModelListDerivedState } from '../../ModelList/modelListDerivedState'
import { fetchResolvedProviderModels, resolveCreateModelEndpointTypes, toCreateModelDto } from '../modelSync'

const { dataApiGetMock } = vi.hoisted(() => ({ dataApiGetMock: vi.fn() }))

vi.mock('@data/DataApiService', () => ({
  dataApiService: {
    get: dataApiGetMock,
    post: vi.fn()
  }
}))

// listModels goes through ipcApi.request('ai.provider.model.list', …) now (Main IPC).
const { listModelsMock } = vi.hoisted(() => ({ listModelsMock: vi.fn() }))
vi.mock('@renderer/ipc', () => ({
  ipcApi: { request: (_route: string, input: unknown) => listModelsMock(input) }
}))

beforeEach(() => {
  vi.clearAllMocks()
  dataApiGetMock.mockResolvedValue([])
  listModelsMock.mockResolvedValue({ models: [] })
})

describe('fetchResolvedProviderModels', () => {
  it('separates NVIDIA embeddings from text in the sync drawer after catalog enrichment', async () => {
    const nemotronIds = ['nvidia/nemotron-3.5-embed-1b', 'nvidia/nemotron-3.5-embed-8b']
    const embeddingIds = [
      'nvidia/embed-qa-4',
      'nvidia/nv-embedqa-mistral-7b-v2',
      'snowflake/arctic-embed-l',
      'nvidia/llama-3.2-nv-embedqa-1b-v1',
      ...nemotronIds,
      'nvidia/llama-3.2-nemoretriever-1b-vlm-embed-v1',
      'nvidia/nvclip'
    ]
    const chatId = 'nvidia/nemotron-3-super-120b-a12b'
    const ids = [...embeddingIds, chatId]
    const registry = createRegistry(bundledCatalog)
    listModelsMock.mockResolvedValueOnce({
      models: ids.map((apiModelId) => ({
        providerId: 'nvidia',
        apiModelId,
        name: apiModelId,
        capabilities: []
      }))
    })
    dataApiGetMock.mockResolvedValueOnce(ids.map((apiModelId) => ({ ...registry.findModel(apiModelId), apiModelId })))

    const { models } = await fetchResolvedProviderModels('nvidia')
    const tab = (selectedFilter: 'embedding' | 'text') =>
      calculateModelListDerivedState({
        models,
        searchText: '',
        selectedFilter,
        failedModelIds: new Set()
      })
    const embeddings = tab('embedding')
    expect(embeddings.capabilityModelCounts).toMatchObject({ embedding: 8, text: 1, image: 0 })
    expect(embeddings.filteredModels.map((model) => model.apiModelId)).toEqual(embeddingIds)
    for (const model of embeddings.filteredModels) {
      if (model.apiModelId && nemotronIds.includes(model.apiModelId)) {
        expect.soft(model.inputModalities).toEqual(['text', 'image'])
        expect.soft(getModelDisplayTags(model)).toEqual(expect.arrayContaining(['image-recognition', 'embedding']))
      }
    }
    expect(tab('text').filteredModels.map((model) => model.apiModelId)).toEqual([chatId])
  })

  it('throws when upstream model listing fails instead of returning an empty list', async () => {
    const apiKey = 'sk-should-not-reach-logs'
    const loggerErrorSpy = vi.spyOn(mockRendererLoggerService, 'error').mockImplementation(() => {})
    listModelsMock.mockRejectedValueOnce(new Error(`upstream failed for ${apiKey}`))

    try {
      await expect(fetchResolvedProviderModels('openai')).rejects.toThrow(`upstream failed for ${apiKey}`)

      expect(listModelsMock).toHaveBeenCalledWith({
        providerId: 'openai',
        throwOnError: true
      })
      expect(loggerErrorSpy).toHaveBeenCalledWith('Failed to fetch and resolve provider models', {
        providerId: 'openai',
        errorType: 'Error'
      })
      expect(JSON.stringify(loggerErrorSpy.mock.calls)).not.toContain(apiKey)
    } finally {
      loggerErrorSpy.mockRestore()
    }
  })

  it('keeps endpoint types returned by the provider when registry metadata also has endpoint types', async () => {
    listModelsMock.mockResolvedValueOnce({
      models: [
        {
          id: 'new-api::agent/deepseek-v3.2',
          providerId: 'new-api',
          apiModelId: 'agent/deepseek-v3.2',
          name: 'agent/deepseek-v3.2',
          endpointTypes: [ENDPOINT_TYPE.ANTHROPIC_MESSAGES]
        }
      ]
    })
    dataApiGetMock.mockResolvedValueOnce([
      {
        id: 'new-api::agent/deepseek-v3.2',
        providerId: 'new-api',
        apiModelId: 'agent/deepseek-v3.2',
        name: 'DeepSeek V3.2',
        endpointTypes: [ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS]
      }
    ])

    const { models } = await fetchResolvedProviderModels('new-api')

    expect(models[0]).toMatchObject({
      name: 'DeepSeek V3.2',
      endpointTypes: [ENDPOINT_TYPE.ANTHROPIC_MESSAGES]
    })
  })

  it('uses registry reasoning controls while preserving discovered thinking support', async () => {
    listModelsMock.mockResolvedValueOnce({
      models: [
        {
          id: 'ollama::qwen3:32b',
          providerId: 'ollama',
          apiModelId: 'qwen3:32b',
          name: 'qwen3:32b',
          capabilities: [MODEL_CAPABILITY.REASONING]
        }
      ]
    })
    dataApiGetMock.mockResolvedValueOnce([
      {
        id: 'ollama::qwen3:32b',
        providerId: 'ollama',
        apiModelId: 'qwen3:32b',
        presetModelId: 'qwen3-32b',
        name: 'Qwen3 32B',
        capabilities: [MODEL_CAPABILITY.FUNCTION_CALL, MODEL_CAPABILITY.REASONING],
        reasoning: {
          controls: [{ kind: 'budget', min: 1024, max: 38_912 }, { kind: 'toggle' }],
          selectableEfforts: ['none', 'low', 'medium', 'high']
        }
      }
    ])

    const {
      models: [model]
    } = await fetchResolvedProviderModels('ollama')

    expect(model).toMatchObject({
      name: 'Qwen3 32B',
      presetModelId: 'qwen3-32b',
      capabilities: [MODEL_CAPABILITY.FUNCTION_CALL, MODEL_CAPABILITY.REASONING],
      reasoning: {
        controls: [{ kind: 'budget', min: 1024, max: 38_912 }, { kind: 'toggle' }],
        selectableEfforts: ['none', 'low', 'medium', 'high']
      }
    })
  })

  it('uses the resolved friendly name when the provider only echoes the raw id', async () => {
    listModelsMock.mockResolvedValueOnce({
      models: [
        {
          id: 'dashscope::qwen1.5-1.8b-chat',
          providerId: 'dashscope',
          apiModelId: 'qwen1.5-1.8b-chat',
          name: 'qwen1.5-1.8b-chat'
        }
      ]
    })
    dataApiGetMock.mockResolvedValueOnce([
      {
        id: 'dashscope::qwen1.5-1.8b-chat',
        providerId: 'dashscope',
        apiModelId: 'qwen1.5-1.8b-chat',
        name: 'Qwen1.5 1.8b Chat'
      }
    ])

    const { models } = await fetchResolvedProviderModels('dashscope')

    expect(models[0].name).toBe('Qwen1.5 1.8b Chat')
  })

  it('keeps API-detected capabilities authoritative for the accepted model families', async () => {
    const fetchedModels: Partial<Model>[] = [
      {
        id: 'openrouter::z-ai/glm-5.4',
        providerId: 'openrouter',
        apiModelId: 'z-ai/glm-5.4',
        name: 'Z.ai: GLM 5.4',
        capabilities: [
          MODEL_CAPABILITY.FUNCTION_CALL,
          MODEL_CAPABILITY.REASONING,
          MODEL_CAPABILITY.IMAGE_RECOGNITION,
          MODEL_CAPABILITY.VIDEO_RECOGNITION,
          MODEL_CAPABILITY.STRUCTURED_OUTPUT
        ],
        inputModalities: [MODALITY.TEXT, MODALITY.IMAGE, MODALITY.VIDEO],
        outputModalities: [MODALITY.TEXT]
      },
      {
        id: 'openrouter::mistralai/mistral-5-flash',
        providerId: 'openrouter',
        apiModelId: 'mistralai/mistral-5-flash',
        name: 'Mistral: Mistral 5 Flash',
        capabilities: [
          MODEL_CAPABILITY.FUNCTION_CALL,
          MODEL_CAPABILITY.REASONING,
          MODEL_CAPABILITY.IMAGE_RECOGNITION,
          MODEL_CAPABILITY.STRUCTURED_OUTPUT
        ],
        inputModalities: [MODALITY.TEXT, MODALITY.IMAGE],
        outputModalities: [MODALITY.TEXT]
      },
      {
        id: 'openrouter::qwen/qwen3-embedding-8b',
        providerId: 'openrouter',
        apiModelId: 'qwen/qwen3-embedding-8b',
        name: 'Qwen: Qwen3 Embedding 8B',
        capabilities: [MODEL_CAPABILITY.EMBEDDING],
        inputModalities: [MODALITY.TEXT],
        outputModalities: [MODALITY.VECTOR]
      },
      {
        id: 'silicon::black-forest-labs/FLUX.1-schnell',
        providerId: 'silicon',
        apiModelId: 'black-forest-labs/FLUX.1-schnell',
        name: 'black-forest-labs/FLUX.1-schnell',
        capabilities: [MODEL_CAPABILITY.IMAGE_GENERATION],
        inputModalities: [MODALITY.TEXT],
        outputModalities: [MODALITY.IMAGE]
      },
      {
        id: 'silicon::Tongyi-MAI/Z-Image-Turbo',
        providerId: 'silicon',
        apiModelId: 'Tongyi-MAI/Z-Image-Turbo',
        name: 'Tongyi-MAI/Z-Image-Turbo',
        capabilities: [MODEL_CAPABILITY.IMAGE_GENERATION],
        inputModalities: [MODALITY.TEXT],
        outputModalities: [MODALITY.IMAGE]
      }
    ]
    listModelsMock.mockResolvedValueOnce({ models: fetchedModels })
    dataApiGetMock.mockResolvedValueOnce([
      {
        id: 'openrouter::z-ai/glm-5.4',
        providerId: 'openrouter',
        apiModelId: 'z-ai/glm-5.4',
        presetModelId: 'glm-5-4',
        name: 'GLM-5.4',
        // Stale catalog row claiming file input the official metadata withheld.
        capabilities: [
          MODEL_CAPABILITY.FUNCTION_CALL,
          MODEL_CAPABILITY.REASONING,
          MODEL_CAPABILITY.IMAGE_RECOGNITION,
          MODEL_CAPABILITY.VIDEO_RECOGNITION,
          MODEL_CAPABILITY.STRUCTURED_OUTPUT,
          MODEL_CAPABILITY.FILE_INPUT
        ],
        inputModalities: [MODALITY.TEXT, MODALITY.IMAGE, MODALITY.VIDEO],
        outputModalities: [MODALITY.TEXT]
      },
      {
        id: 'openrouter::mistralai/mistral-5-flash',
        providerId: 'openrouter',
        apiModelId: 'mistralai/mistral-5-flash',
        name: 'mistralai/mistral-5-flash',
        capabilities: []
      },
      {
        id: 'openrouter::qwen/qwen3-embedding-8b',
        providerId: 'openrouter',
        apiModelId: 'qwen/qwen3-embedding-8b',
        presetModelId: 'qwen3-embedding-8b',
        name: 'Qwen3 Embedding 8B',
        capabilities: [MODEL_CAPABILITY.EMBEDDING],
        outputModalities: [MODALITY.VECTOR]
      },
      {
        id: 'silicon::black-forest-labs/FLUX.1-schnell',
        providerId: 'silicon',
        apiModelId: 'black-forest-labs/FLUX.1-schnell',
        presetModelId: 'flux-1-schnell',
        name: 'FLUX.1-schnell',
        capabilities: [MODEL_CAPABILITY.IMAGE_GENERATION]
      },
      {
        id: 'silicon::Tongyi-MAI/Z-Image-Turbo',
        providerId: 'silicon',
        apiModelId: 'Tongyi-MAI/Z-Image-Turbo',
        presetModelId: 'z-image-turbo',
        name: 'Z-Image Turbo',
        capabilities: [MODEL_CAPABILITY.IMAGE_GENERATION]
      }
    ])

    const { models } = await fetchResolvedProviderModels('openrouter')
    const byApiId = (apiModelId: string) => {
      const model = models.find((candidate) => candidate.apiModelId === apiModelId)
      if (!model) throw new Error(`missing model ${apiModelId}`)
      return model
    }

    const glm = byApiId('z-ai/glm-5.4')
    expect(glm.capabilities).toEqual([
      MODEL_CAPABILITY.FUNCTION_CALL,
      MODEL_CAPABILITY.REASONING,
      MODEL_CAPABILITY.IMAGE_RECOGNITION,
      MODEL_CAPABILITY.VIDEO_RECOGNITION,
      MODEL_CAPABILITY.STRUCTURED_OUTPUT
    ])
    expect(isVisionModel(glm)).toBe(true)
    expect(isReasoningModel(glm)).toBe(true)
    expect(isGenerateImageModel(glm)).toBe(false)
    expect(isNonChatModel(glm)).toBe(false)

    const mistralFlash = byApiId('mistralai/mistral-5-flash')
    expect(mistralFlash.name).toBe('Mistral: Mistral 5 Flash')
    expect(mistralFlash.capabilities).toEqual([
      MODEL_CAPABILITY.FUNCTION_CALL,
      MODEL_CAPABILITY.REASONING,
      MODEL_CAPABILITY.IMAGE_RECOGNITION,
      MODEL_CAPABILITY.STRUCTURED_OUTPUT
    ])
    expect(isReasoningModel(mistralFlash)).toBe(true)
    expect(isNonChatModel(mistralFlash)).toBe(false)
    expect(toCreateModelDto('openrouter', mistralFlash)).toMatchObject({
      capabilities: mistralFlash.capabilities,
      inputModalities: [MODALITY.TEXT, MODALITY.IMAGE],
      outputModalities: [MODALITY.TEXT]
    })

    const embedding = byApiId('qwen/qwen3-embedding-8b')
    expect(isEmbeddingModel(embedding)).toBe(true)
    expect(isNonChatModel(embedding)).toBe(true)
    expect(embedding.outputModalities).toEqual([MODALITY.VECTOR])

    for (const imageGenId of ['black-forest-labs/FLUX.1-schnell', 'Tongyi-MAI/Z-Image-Turbo']) {
      const imageGen = byApiId(imageGenId)
      expect(isGenerateImageModel(imageGen)).toBe(true)
      expect(isNonChatModel(imageGen)).toBe(true)
      expect(imageGen.outputModalities).toEqual([MODALITY.IMAGE])
    }

    const textTab = calculateModelListDerivedState({
      models,
      searchText: '',
      selectedFilter: 'text',
      failedModelIds: new Set()
    })
    expect(textTab.filteredModels.map((model) => model.apiModelId)).toEqual([
      'z-ai/glm-5.4',
      'mistralai/mistral-5-flash'
    ])
    const imageTab = calculateModelListDerivedState({
      models,
      searchText: '',
      selectedFilter: 'image',
      failedModelIds: new Set()
    })
    expect(imageTab.filteredModels.map((model) => model.apiModelId)).toEqual([
      'black-forest-labs/FLUX.1-schnell',
      'Tongyi-MAI/Z-Image-Turbo'
    ])
    const embeddingTab = calculateModelListDerivedState({
      models,
      searchText: '',
      selectedFilter: 'embedding',
      failedModelIds: new Set()
    })
    expect(embeddingTab.filteredModels.map((model) => model.apiModelId)).toEqual(['qwen/qwen3-embedding-8b'])
  })

  it.each([
    { kind: 'custom', presetModelId: undefined },
    { kind: 'preset', presetModelId: 'custom-model' }
  ])('keeps a provider display name for a $kind model', async ({ presetModelId }) => {
    listModelsMock.mockResolvedValueOnce({
      models: [
        {
          id: 'custom::custom-model',
          providerId: 'custom',
          apiModelId: 'custom-model',
          name: 'Provider Display Name'
        }
      ]
    })
    dataApiGetMock.mockResolvedValueOnce([
      {
        id: 'custom::custom-model',
        providerId: 'custom',
        apiModelId: 'custom-model',
        presetModelId,
        name: 'Custom Model'
      }
    ])

    const { models } = await fetchResolvedProviderModels('custom')

    expect(models[0].name).toBe('Provider Display Name')
  })
})

describe('resolveCreateModelEndpointTypes', () => {
  it('keeps endpoint types from the resolved model metadata', () => {
    expect(
      resolveCreateModelEndpointTypes(
        {
          id: 'new-api',
          defaultChatEndpoint: ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS
        },
        {
          endpointTypes: [ENDPOINT_TYPE.OPENAI_RESPONSES]
        }
      )
    ).toEqual([ENDPOINT_TYPE.OPENAI_RESPONSES])
  })

  it('uses the provider default endpoint type for new-api compatible providers', () => {
    expect(
      resolveCreateModelEndpointTypes(
        {
          id: 'custom-new-api',
          presetProviderId: 'new-api',
          defaultChatEndpoint: ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS
        },
        {}
      )
    ).toEqual([ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS])
  })

  it('does not invent an endpoint type when the provider has no default endpoint type', () => {
    expect(
      resolveCreateModelEndpointTypes(
        {
          id: 'custom-new-api',
          presetProviderId: 'new-api'
        },
        {}
      )
    ).toBeUndefined()
  })

  it('does not add endpoint types for regular providers', () => {
    expect(
      resolveCreateModelEndpointTypes(
        {
          id: 'openai',
          defaultChatEndpoint: ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS
        },
        {}
      )
    ).toBeUndefined()
  })
})

describe('toCreateModelDto', () => {
  it('writes resolved endpoint types into the create payload', () => {
    expect(
      toCreateModelDto(
        'new-api',
        {
          id: 'new-api::gpt-4o',
          providerId: 'new-api',
          apiModelId: 'gpt-4o',
          name: 'GPT-4o'
        } as any,
        [ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS]
      )
    ).toMatchObject({
      providerId: 'new-api',
      modelId: 'gpt-4o',
      endpointTypes: [ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS]
    })
  })

  it('forwards detected capabilities and modalities for a preset-backed model', () => {
    const dto = toCreateModelDto('ppio', {
      id: 'ppio::bge-reranker-v2-m3',
      providerId: 'ppio',
      apiModelId: 'bge-reranker-v2-m3',
      presetModelId: 'bge-reranker-v2-m3',
      name: 'BGE Reranker',
      group: 'rerankers',
      capabilities: [MODEL_CAPABILITY.RERANK, MODEL_CAPABILITY.FUNCTION_CALL, MODEL_CAPABILITY.IMAGE_GENERATION],
      inputModalities: [MODALITY.TEXT, MODALITY.IMAGE],
      outputModalities: [MODALITY.IMAGE],
      endpointTypes: [ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS],
      supportsStreaming: true,
      isEnabled: true,
      isHidden: false
    })

    expect(dto.capabilities).toEqual([
      MODEL_CAPABILITY.FUNCTION_CALL,
      MODEL_CAPABILITY.IMAGE_GENERATION,
      MODEL_CAPABILITY.RERANK
    ])
    expect(dto.inputModalities).toEqual([MODALITY.TEXT, MODALITY.IMAGE])
    expect(dto.outputModalities).toEqual([MODALITY.IMAGE])
    expect(dto).toMatchObject({
      providerId: 'ppio',
      modelId: 'bge-reranker-v2-m3',
      endpointTypes: [ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS]
    })
  })

  it('forwards all discovered capabilities for a custom model', () => {
    const dto = toCreateModelDto('ollama', {
      id: 'ollama::acme-thinker:latest',
      providerId: 'ollama',
      apiModelId: 'acme-thinker:latest',
      name: 'Acme Thinker',
      capabilities: [MODEL_CAPABILITY.REASONING, MODEL_CAPABILITY.FUNCTION_CALL],
      supportsStreaming: true,
      isEnabled: true,
      isHidden: false
    })

    expect(dto.capabilities).toEqual([MODEL_CAPABILITY.FUNCTION_CALL, MODEL_CAPABILITY.REASONING])
  })

  it('persists a discovered context window so the runtime can send num_ctx', () => {
    // Ollama's window is read from /api/show at listing time, not supplied by the registry;
    // dropping it here leaves the stored row without one and num_ctx is never sent (#18643).
    const dto = toCreateModelDto('ollama', {
      id: 'ollama::qwen3:32b',
      providerId: 'ollama',
      apiModelId: 'qwen3:32b',
      name: 'qwen3:32b',
      capabilities: [],
      contextWindow: 40960,
      supportsStreaming: true,
      isEnabled: true,
      isHidden: false
    })

    expect(dto.contextWindow).toBe(40960)
  })

  it('omits contextWindow when the model has none', () => {
    const dto = toCreateModelDto('ollama', {
      id: 'ollama::acme:latest',
      providerId: 'ollama',
      apiModelId: 'acme:latest',
      name: 'acme:latest',
      capabilities: [],
      supportsStreaming: true,
      isEnabled: true,
      isHidden: false
    })

    expect(dto).not.toHaveProperty('contextWindow')
  })

  it('forwards registry capabilities inherited for a preset-backed thinking model', () => {
    const dto = toCreateModelDto('ollama', {
      id: 'ollama::qwen3:32b',
      providerId: 'ollama',
      apiModelId: 'qwen3:32b',
      presetModelId: 'qwen3-32b',
      name: 'Qwen3 32B',
      capabilities: [MODEL_CAPABILITY.FUNCTION_CALL, MODEL_CAPABILITY.REASONING],
      supportsStreaming: true,
      isEnabled: true,
      isHidden: false
    })

    expect(dto.capabilities).toEqual([MODEL_CAPABILITY.FUNCTION_CALL, MODEL_CAPABILITY.REASONING])
  })
})

it('preserves fetched Poe routing through registry enrichment and the create DTO', async () => {
  const row = {
    id: 'poe::perplexity-adv-deep-research',
    providerId: 'poe',
    apiModelId: 'perplexity-adv-deep-research',
    name: 'perplexity-adv-deep-research'
  }
  listModelsMock.mockResolvedValueOnce({ models: [{ ...row, endpointTypes: [ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS] }] })
  dataApiGetMock.mockResolvedValueOnce([
    { ...row, name: 'Perplexity research', endpointTypes: [ENDPOINT_TYPE.OPENAI_RESPONSES] }
  ])
  const {
    models: [model]
  } = await fetchResolvedProviderModels('poe')
  expect(model.endpointTypes).toEqual([ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS])
  expect(toCreateModelDto('poe', model)).toMatchObject({
    providerId: 'poe',
    modelId: row.apiModelId,
    endpointTypes: [ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS]
  })
})
