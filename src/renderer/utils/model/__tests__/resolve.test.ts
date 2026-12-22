import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getModelMock, getPreferenceMock } = vi.hoisted(() => ({
  getModelMock: vi.fn(),
  getPreferenceMock: vi.fn()
}))

vi.mock('@data/DataApiService', () => ({
  dataApiService: { get: getModelMock }
}))
vi.mock('@data/PreferenceService', () => ({
  preferenceService: { get: getPreferenceMock }
}))

import { readDefaultModel, readQuickModel, readTranslateModel } from '../resolve'

describe('independent model resolvers', () => {
  beforeEach(() => {
    getModelMock.mockReset()
    getPreferenceMock.mockReset()
    getModelMock.mockImplementation(async (path: string) => ({ id: path.replace('/models/', '') }))
  })

  it('reads the quick model from the quick preference', async () => {
    getPreferenceMock.mockResolvedValue('openai::quick')

    await expect(readQuickModel()).resolves.toEqual({ id: 'openai::quick' })
    expect(getPreferenceMock).toHaveBeenCalledWith('feature.quick_assistant.model_id')
    expect(getModelMock).toHaveBeenCalledWith('/models/openai::quick')
  })

  it('reads the translate model from the translate preference', async () => {
    getPreferenceMock.mockResolvedValue('anthropic::translate')

    await expect(readTranslateModel()).resolves.toEqual({ id: 'anthropic::translate' })
    expect(getPreferenceMock).toHaveBeenCalledWith('feature.translate.model_id')
    expect(getModelMock).toHaveBeenCalledWith('/models/anthropic::translate')
  })

  it('does not fall back to the chat default when quick or translate preferences are unset', async () => {
    getPreferenceMock.mockImplementation(async (key: string) =>
      key === 'chat.default_model_id' ? 'openai::chat' : null
    )

    await expect(readQuickModel()).resolves.toBeUndefined()
    await expect(readTranslateModel()).resolves.toBeUndefined()
    expect(getPreferenceMock).not.toHaveBeenCalledWith('chat.default_model_id')
    expect(getModelMock).not.toHaveBeenCalled()
  })

  it('keeps readDefaultModel bound to the chat default preference', async () => {
    getPreferenceMock.mockResolvedValue('openai::chat')

    await expect(readDefaultModel()).resolves.toEqual({ id: 'openai::chat' })
    expect(getPreferenceMock).toHaveBeenCalledWith('chat.default_model_id')
  })
})
