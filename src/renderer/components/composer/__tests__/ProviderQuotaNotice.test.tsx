import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ProviderQuotaNotice } from '../ProviderQuotaNotice'

const { execute } = vi.hoisted(() => ({ execute: vi.fn() }))

vi.mock('@renderer/hooks/command', () => ({ useCommandRuntime: () => ({ execute }) }))

beforeEach(() => vi.clearAllMocks())

describe('ProviderQuotaNotice', () => {
  it('shows a generic quota notice and switches models without promoting a plan', async () => {
    render(<ProviderQuotaNotice />)

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '去订阅' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: '切换模型' }))
    expect(execute).toHaveBeenCalledWith('chat.model.select')
  })
})
