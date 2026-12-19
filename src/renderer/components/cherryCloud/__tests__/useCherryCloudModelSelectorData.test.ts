import { describe, expect, it, vi } from 'vitest'

const useModelSelectorDataMock = vi.hoisted(() =>
  vi.fn(() => ({ selectedModelIds: [], resolvedSelectedModelIds: ['m1'] }))
)
vi.mock('@renderer/components/ModelSelector', () => ({ useModelSelectorData: useModelSelectorDataMock }))

import { useCherryCloudModelSelectorData } from '../useCherryCloudModelSelectorData'

describe('useCherryCloudModelSelectorData (Cherry Cloud disabled)', () => {
  it('delegates to the standard selector data without cloud availability IPC', () => {
    const options = {} as Parameters<typeof useCherryCloudModelSelectorData>[0]
    const result = useCherryCloudModelSelectorData(options)

    expect(useModelSelectorDataMock).toHaveBeenCalledWith(options)
    expect(result).toMatchObject({
      resolvedSelectedModelIds: ['m1'],
      cloudAvailabilityReady: true,
      cloudAvailabilityError: null
    })
  })
})
