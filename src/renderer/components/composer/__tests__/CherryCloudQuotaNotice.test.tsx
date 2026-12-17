import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CherryCloudQuotaNotice } from '../CherryCloudQuotaNotice'

const { execute } = vi.hoisted(() => ({ execute: vi.fn() }))

vi.mock('@renderer/hooks/command', () => ({ useCommandRuntime: () => ({ execute }) }))

const request = vi.mocked(window.api.ipcApi.request)
beforeEach(() => vi.clearAllMocks())

describe('CherryCloudQuotaNotice', () => {
  it('explains the daily free limit without offering a subscription', async () => {
    render(
      <CherryCloudQuotaNotice exhaustion={{ reason: 'quota_exhausted', isFreeModel: true, isSubscribed: false }} />
    )

    expect(screen.getByText('这是免费模型，每天有使用次数限制，请明天再试或切换订阅模型')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '去订阅' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '查看用量' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '切换模型' }))
    expect(execute).toHaveBeenCalledWith('chat.model.select')
  })

  it('switches models from a paid quota notice without a subscription prompt', async () => {
    render(
      <CherryCloudQuotaNotice exhaustion={{ reason: 'quota_exhausted', isFreeModel: false, isSubscribed: true }} />
    )

    expect(screen.getByText('套餐额度已用完，待重置')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '去订阅' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '查看用量' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '切换模型' }))
    expect(execute).toHaveBeenCalledWith('chat.model.select')
  })

  it('asks a signed-out user to sign in', async () => {
    render(
      <CherryCloudQuotaNotice exhaustion={{ reason: 'sign_in_required', isFreeModel: false, isSubscribed: false }} />
    )

    expect(screen.getByText('登录 CherryAI 后才能使用此模型')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '登录' }))

    expect(request).toHaveBeenCalledWith('cherry_cloud.login.start', undefined)
  })

  it('offers only a model switch for a delisted model', async () => {
    render(
      <CherryCloudQuotaNotice exhaustion={{ reason: 'model_delisted', isFreeModel: false, isSubscribed: false }} />
    )

    expect(screen.getByText('该模型已下架，请切换模型')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '去订阅' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '登录' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '切换模型' }))
    expect(execute).toHaveBeenCalledWith('chat.model.select')
  })

  it('sends an unauthorized AMD model to the AMD entry, never to a subscription', async () => {
    render(
      <CherryCloudQuotaNotice
        exhaustion={{
          reason: 'amd_activation_required',
          cloudModelId: 'amd/qwen',
          isFreeModel: true,
          isSubscribed: false
        }}
      />
    )

    expect(screen.getByText('登录 AMD 授权后即可免费使用')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'AMD 授权' }))

    expect(request).toHaveBeenCalledWith('cherry_cloud.amd_entry.open', { modelId: 'amd/qwen' })
  })

  it.each([
    ['subscription_required', '订阅后才能使用该模型'],
    ['not_in_plan', '当前套餐不包含该模型']
  ] as const)('explains a locked model (%s) without a subscription button', async (reason, text) => {
    render(<CherryCloudQuotaNotice exhaustion={{ reason, isFreeModel: false, isSubscribed: false }} />)

    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '去订阅' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '切换模型' }))
    expect(execute).toHaveBeenCalledWith('chat.model.select')
  })
})
