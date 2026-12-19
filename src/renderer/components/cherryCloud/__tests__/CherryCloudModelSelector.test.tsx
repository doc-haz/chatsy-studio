import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const ModelSelectorMock = vi.hoisted(() =>
  vi.fn((_props: Record<string, unknown>) => {
    void _props
    return null
  })
)
vi.mock('@renderer/components/ModelSelector', () => ({ ModelSelector: ModelSelectorMock }))

import { CherryCloudModelSelector } from '../CherryCloudModelSelector'

describe('CherryCloudModelSelector (Cherry Cloud disabled)', () => {
  it('forwards standard selector props and drops disabled cloud-only props', () => {
    const onSelect = vi.fn()
    render(
      <CherryCloudModelSelector
        multiple={false}
        trigger={<span>trigger</span>}
        onSelect={onSelect}
        open
        offerFilter={() => true}
        showSubscriptionOffers
        forUtilityTask
      />
    )

    expect(ModelSelectorMock).toHaveBeenCalledTimes(1)
    const props = ModelSelectorMock.mock.calls[0]?.[0] ?? {}
    expect(props).toMatchObject({ multiple: false, onSelect, open: true })
    expect(props).not.toHaveProperty('offerFilter')
    expect(props).not.toHaveProperty('showSubscriptionOffers')
    expect(props).not.toHaveProperty('forUtilityTask')
  })
})
