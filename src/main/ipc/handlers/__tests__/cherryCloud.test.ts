import { beforeEach, describe, expect, it, vi } from 'vitest'

import { cherryCloudErrorCodes } from '@shared/ipc/errors/cherryCloud'

import { cherryCloudHandlers } from '../cherryCloud'

describe('cherryCloudHandlers (disabled isolation)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reports a signed-out local status without starting any Cherry Cloud service', async () => {
    await expect(cherryCloudHandlers['cherry_cloud.status.get'](undefined, { senderId: 'w1' })).resolves.toEqual({
      scopeId: '',
      revision: 0,
      phase: 'signed-out',
      accountId: null,
      displayName: null
    })
  })

  it('returns an empty local account receipt with no cloud scope', async () => {
    const receipt = await cherryCloudHandlers['cherry_cloud.account.get'](undefined, { senderId: 'w1' })
    expect(receipt.status.phase).toBe('signed-out')
    expect(receipt.status.scopeId).toBe('')
    expect(receipt.account.freshness).toBe('unknown')
    expect(receipt.models.freshness).toBe('unknown')
    expect(receipt.plans.freshness).toBe('unknown')
  })

  it('returns empty sync data and no public commercial plans', async () => {
    const sync = await cherryCloudHandlers['cherry_cloud.models.sync'](undefined, { senderId: 'w1' })
    expect(sync).toMatchObject({
      entitledModelIds: [],
      freeModelIds: [],
      defaultModelId: null,
      availableModelIds: { agent: [], general: [] },
      catalogModelIds: []
    })
    const plans = await cherryCloudHandlers['cherry_cloud.public_plans.get'](undefined, { senderId: 'w1' })
    expect(plans.plans).toEqual([])
    await expect(
      cherryCloudHandlers['cherry_cloud.notifications.active.get'](undefined, { senderId: 'w1' })
    ).resolves.toBe(false)
    await expect(
      cherryCloudHandlers['cherry_cloud.default_model.adopt']({ modelId: 'cherryai::qwen' }, { senderId: 'w1' })
    ).resolves.toBe(false)
  })

  it('fails closed for login, subscription and account portal actions', async () => {
    await expect(cherryCloudHandlers['cherry_cloud.login.start'](undefined, { senderId: 'w1' })).rejects.toMatchObject({
      code: cherryCloudErrorCodes.LOGIN_SERVICE_UNAVAILABLE
    })
    await expect(
      cherryCloudHandlers['cherry_cloud.subscription.start'](undefined, { senderId: 'w1' })
    ).rejects.toMatchObject({
      code: cherryCloudErrorCodes.LOGIN_SERVICE_UNAVAILABLE
    })
    await expect(
      cherryCloudHandlers['cherry_cloud.account_portal.open']({ scopeId: '' }, { senderId: 'w1' })
    ).rejects.toMatchObject({
      code: cherryCloudErrorCodes.PORTAL_OPEN_FAILED
    })
    await expect(
      cherryCloudHandlers['cherry_cloud.amd_entry.open']({ modelId: 'amd/qwen' }, { senderId: 'w1' })
    ).rejects.toMatchObject({
      code: cherryCloudErrorCodes.AMD_ENTRY_FAILED
    })
  })

  it('keeps sign-out routes inert and local', async () => {
    await expect(
      cherryCloudHandlers['cherry_cloud.session.revoke'](undefined, { senderId: 'w1' })
    ).resolves.toMatchObject({
      phase: 'signed-out'
    })
    await expect(
      cherryCloudHandlers['cherry_cloud.login.cancel'](undefined, { senderId: 'w1' })
    ).resolves.toMatchObject({
      phase: 'signed-out'
    })
    await expect(
      cherryCloudHandlers['cherry_cloud.account.refresh']({ scopeId: '', reason: 'initial' }, { senderId: 'w1' })
    ).resolves.toMatchObject({
      outcome: 'signed-out'
    })
  })
})
