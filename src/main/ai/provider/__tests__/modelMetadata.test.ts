import { describe, expect, it } from 'vitest'

import { ENDPOINT_TYPE, MODALITY, MODEL_CAPABILITY } from '@shared/data/types/model'

import { extractOfficialModelMetadata, mergeOfficialModelMetadata } from '../modelMetadata'

describe('extractOfficialModelMetadata', () => {
  it('reads Vercel Gateway modelType and tags without relying on model names', () => {
    expect(
      extractOfficialModelMetadata({
        id: 'alibaba/qwen3-embedding-8b',
        modelType: 'embedding',
        tags: ['open-weights']
      })
    ).toEqual({
      capabilities: [MODEL_CAPABILITY.EMBEDDING],
      outputModalities: [MODALITY.VECTOR]
    })

    const chat = extractOfficialModelMetadata({
      id: 'acme/future-chat',
      modelType: 'language',
      tags: ['vision', 'reasoning', 'tool-use', 'structured-output']
    })
    expect(chat.capabilities).toEqual([
      MODEL_CAPABILITY.FUNCTION_CALL,
      MODEL_CAPABILITY.REASONING,
      MODEL_CAPABILITY.IMAGE_RECOGNITION,
      MODEL_CAPABILITY.STRUCTURED_OUTPUT
    ])
    expect(chat.inputModalities).toEqual([MODALITY.IMAGE])

    const video = extractOfficialModelMetadata({
      id: 'acme/video-maker',
      modelType: 'video',
      tags: ['vision', 'video-input', 'audio-input']
    })
    expect(video.capabilities).toEqual([
      MODEL_CAPABILITY.IMAGE_RECOGNITION,
      MODEL_CAPABILITY.AUDIO_RECOGNITION,
      MODEL_CAPABILITY.VIDEO_RECOGNITION,
      MODEL_CAPABILITY.VIDEO_GENERATION
    ])
    expect(video.inputModalities).toEqual([MODALITY.IMAGE, MODALITY.AUDIO, MODALITY.VIDEO])
    expect(video.outputModalities).toEqual([MODALITY.VIDEO])
  })

  it('reads Copilot nested capabilities, supports flags and limits', () => {
    const chat = extractOfficialModelMetadata({
      id: 'gpt-5',
      capabilities: {
        type: 'chat',
        supports: { tool_calls: true, vision: true, reasoning_effort: true },
        limits: { max_context_window_tokens: 128_000, max_output_tokens: 8_192 }
      }
    })
    expect(chat.capabilities).toEqual([
      MODEL_CAPABILITY.FUNCTION_CALL,
      MODEL_CAPABILITY.REASONING,
      MODEL_CAPABILITY.IMAGE_RECOGNITION
    ])
    expect(chat.inputModalities).toEqual([MODALITY.IMAGE])
    expect(chat.contextWindow).toBe(128_000)
    expect(chat.maxOutputTokens).toBe(8_192)

    const embedding = extractOfficialModelMetadata({
      id: 'text-embedding',
      capabilities: { type: 'embeddings' }
    })
    expect(embedding.capabilities).toEqual([MODEL_CAPABILITY.EMBEDDING])
    expect(embedding.outputModalities).toEqual([MODALITY.VECTOR])
  })

  it('reads AIHubMix comma-separated types, features, modalities and endpoint lists', () => {
    const metadata = extractOfficialModelMetadata({
      model_id: 'gemini-nano-banana-3',
      types: 'image_generation,llm',
      features: 'thinking,web,tools,function_calling,structured_outputs',
      input_modalities: 'text,image,pdf',
      output_modalities: 'image,text',
      reasoning: true,
      tool_call: true,
      endpoints: 'chat_completions,responses,claude_api',
      context_length: 131_072,
      max_output: 8_192
    })

    expect(metadata.capabilities).toEqual([
      MODEL_CAPABILITY.FUNCTION_CALL,
      MODEL_CAPABILITY.REASONING,
      MODEL_CAPABILITY.IMAGE_RECOGNITION,
      MODEL_CAPABILITY.IMAGE_GENERATION,
      MODEL_CAPABILITY.STRUCTURED_OUTPUT,
      MODEL_CAPABILITY.FILE_INPUT
    ])
    expect(metadata.inputModalities).toEqual([MODALITY.TEXT, MODALITY.IMAGE])
    expect(metadata.outputModalities).toEqual([MODALITY.TEXT, MODALITY.IMAGE])
    expect(metadata.endpointTypes).toEqual([
      ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
      ENDPOINT_TYPE.OPENAI_RESPONSES,
      ENDPOINT_TYPE.ANTHROPIC_MESSAGES
    ])
    expect(metadata.contextWindow).toBe(131_072)
    expect(metadata.maxOutputTokens).toBe(8_192)
  })

  it('derives capabilities from endpoint paths and keeps recognition distinct from generation', () => {
    const metadata = extractOfficialModelMetadata({
      endpoints: ['/api/v1/messages', '/api/v1/embeddings', '/api/v1/rerank', '/api/v1/videos']
    })

    expect(metadata.endpointTypes).toEqual([
      ENDPOINT_TYPE.ANTHROPIC_MESSAGES,
      ENDPOINT_TYPE.OPENAI_EMBEDDINGS,
      ENDPOINT_TYPE.JINA_RERANK,
      ENDPOINT_TYPE.OPENAI_VIDEO_GENERATION
    ])
    expect(metadata.capabilities).toEqual(expect.arrayContaining([MODEL_CAPABILITY.EMBEDDING, MODEL_CAPABILITY.RERANK]))
    expect(metadata.capabilities).toContain(MODEL_CAPABILITY.VIDEO_GENERATION)
    expect(metadata.capabilities).not.toContain(MODEL_CAPABILITY.IMAGE_RECOGNITION)
    expect(metadata.capabilities).not.toContain(MODEL_CAPABILITY.IMAGE_GENERATION)
  })

  it('merges metadata from multiple `/models` projections and tolerates unrelated shapes', () => {
    const merged = mergeOfficialModelMetadata(
      extractOfficialModelMetadata({
        architecture: { input_modalities: ['text', 'image'], output_modalities: ['text'] },
        supported_parameters: ['tools'],
        context_length: 65_536
      }),
      extractOfficialModelMetadata({
        architecture: { input_modalities: ['text'], output_modalities: ['image'] },
        supported_parameters: { aspect_ratio: { type: 'enum', values: ['1:1'] } },
        context_length: 4_096
      })
    )

    expect(merged.capabilities).toEqual([
      MODEL_CAPABILITY.FUNCTION_CALL,
      MODEL_CAPABILITY.IMAGE_RECOGNITION,
      MODEL_CAPABILITY.IMAGE_GENERATION
    ])
    expect(merged.inputModalities).toEqual([MODALITY.TEXT, MODALITY.IMAGE])
    expect(merged.outputModalities).toEqual([MODALITY.TEXT, MODALITY.IMAGE])
    expect(merged.contextWindow).toBe(65_536)

    expect(extractOfficialModelMetadata(null)).toEqual({})
    expect(extractOfficialModelMetadata({ id: 'plain', object: 'model' })).toEqual({})
    expect(extractOfficialModelMetadata({ architecture: { modality: 'text->text' } })).toEqual({
      inputModalities: [MODALITY.TEXT],
      outputModalities: [MODALITY.TEXT]
    })
  })
})
