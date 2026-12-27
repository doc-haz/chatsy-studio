import { describe, expect, it } from 'vitest'

import { MODALITY, type Model, MODEL_CAPABILITY } from '@shared/data/types/model'

import { getModelDisplayTags } from '../tags'

function makeModel(overrides: Partial<Model> = {}): Model {
  return {
    id: 'provider::model',
    providerId: 'provider',
    name: 'Model',
    capabilities: [],
    inputModalities: [],
    supportsStreaming: true,
    isEnabled: true,
    isHidden: false,
    ...overrides
  }
}

describe('getModelDisplayTags', () => {
  it('shows image generation only when the model declares the capability', () => {
    expect(
      getModelDisplayTags(
        makeModel({
          capabilities: [MODEL_CAPABILITY.IMAGE_GENERATION],
          inputModalities: [MODALITY.TEXT]
        })
      )
    ).toEqual(['image-generation'])

    expect(getModelDisplayTags(makeModel({ capabilities: [MODEL_CAPABILITY.IMAGE_GENERATION] }))).not.toContain(
      'image-recognition'
    )
  })

  it('does not infer image generation from output modalities or image generation metadata', () => {
    const tags = getModelDisplayTags(
      makeModel({
        capabilities: [],
        inputModalities: [MODALITY.TEXT],
        outputModalities: [MODALITY.IMAGE],
        imageGeneration: { modes: { edit: { supports: {} } } }
      })
    )

    expect(tags).not.toContain('image-generation')
    expect(tags).toEqual([])
  })

  it('keeps image generation distinct from vision, reasoning, tools, embedding and rerank tags', () => {
    const tags = getModelDisplayTags(
      makeModel({
        capabilities: [MODEL_CAPABILITY.IMAGE_GENERATION],
        inputModalities: [MODALITY.TEXT]
      })
    )

    expect(tags).toEqual(['image-generation'])
    expect(tags).not.toEqual(
      expect.arrayContaining([
        MODEL_CAPABILITY.IMAGE_RECOGNITION,
        MODEL_CAPABILITY.REASONING,
        MODEL_CAPABILITY.FUNCTION_CALL,
        MODEL_CAPABILITY.EMBEDDING,
        MODEL_CAPABILITY.RERANK
      ])
    )
  })
})
