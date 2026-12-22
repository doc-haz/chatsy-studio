import { cherryCloudErrorCodes } from '@shared/ipc/errors/cherryCloud'
import { IpcError } from '@shared/ipc/errors/IpcError'
import type {
  CherryCloudAccountReceipt,
  CherryCloudModelSyncResult,
  CherryCloudStatus,
  cherryCloudRequestSchemas
} from '@shared/ipc/schemas/cherryCloud'
import type { IpcHandlersFor } from '@shared/ipc/types'

const disabledMessage = 'Cherry Cloud integration is disabled in CHATSY STUDIO.'

function signedOutStatus(): CherryCloudStatus {
  return {
    scopeId: '',
    revision: 0,
    phase: 'signed-out',
    accountId: null,
    displayName: null
  }
}

function emptyAccountReceipt(): CherryCloudAccountReceipt {
  const status = signedOutStatus()
  return {
    status,
    reason: 'initial',
    account: { freshness: 'unknown', error: null },
    models: { freshness: 'unknown', error: null },
    plans: { freshness: 'unknown', error: null }
  }
}

function emptyModelSyncResult(): CherryCloudModelSyncResult {
  return {
    entitledModelIds: [],
    freeModelIds: [],
    defaultModelId: null,
    availableModelIds: { agent: [], general: [] },
    gatewayAvailableModelIds: [],
    quotaExhaustedModelIds: [],
    amdActivationRequiredModels: [],
    signInRequiredModels: [],
    catalogModelIds: []
  }
}

function unavailable(code: string): never {
  throw new IpcError(code, disabledMessage)
}

export const cherryCloudHandlers: IpcHandlersFor<typeof cherryCloudRequestSchemas> = {
  'cherry_cloud.status.get': async () => signedOutStatus(),
  'cherry_cloud.account_origin.get': async () => 'https://cloud.invalid/',
  'cherry_cloud.login.start': async () => unavailable(cherryCloudErrorCodes.LOGIN_SERVICE_UNAVAILABLE),
  'cherry_cloud.subscription.start': async () => unavailable(cherryCloudErrorCodes.LOGIN_SERVICE_UNAVAILABLE),
  'cherry_cloud.amd_entry.open': async () => unavailable(cherryCloudErrorCodes.AMD_ENTRY_FAILED),
  'cherry_cloud.login.cancel': async () => signedOutStatus(),
  'cherry_cloud.session.revoke': async () => signedOutStatus(),
  'cherry_cloud.models.sync': async () => emptyModelSyncResult(),
  'cherry_cloud.account.get': async () => emptyAccountReceipt(),
  'cherry_cloud.account.refresh': async () => ({
    outcome: 'signed-out' as const,
    status: signedOutStatus()
  }),
  'cherry_cloud.account_portal.open': async () => unavailable(cherryCloudErrorCodes.PORTAL_OPEN_FAILED),
  'cherry_cloud.public_plans.get': async () => ({
    measured_at: new Date(0).toISOString(),
    plans: []
  }),
  'cherry_cloud.amd_status.get': async () => null,
  'cherry_cloud.notifications.active.get': async () => false,
  'cherry_cloud.default_model.adopt': async () => false
}
