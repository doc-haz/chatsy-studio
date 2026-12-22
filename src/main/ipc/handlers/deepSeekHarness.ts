import { application } from '@application'
import type { deepSeekHarnessRequestSchemas } from '@shared/ipc/schemas/deepSeekHarness'
import type { IpcHandlersFor } from '@shared/ipc/types'

export const deepSeekHarnessHandlers: IpcHandlersFor<typeof deepSeekHarnessRequestSchemas> = {
  'deepseek_harness.start': async (input) => {
    try {
      return await application.get('DeepSeekHarnessService').start(input)
    } catch (error) {
      return { success: false, message: error instanceof Error ? error.message : 'Unknown error' }
    }
  },
  'deepseek_harness.apply_model': async (input) => {
    // R07: direct raw API key persistence to DeepSeek Harness config is disabled at IPC boundary (fail-closed).
    if (input.mode !== 'gateway') {
      return {
        success: false,
        message: 'Direct API key sync to DeepSeek Harness is disabled; use native login or the CHATSY Credential Broker'
      }
    }
    try {
      await application.get('DeepSeekHarnessService').applyModel(input)
      return { success: true }
    } catch (error) {
      return { success: false, message: error instanceof Error ? error.message : 'Unknown error' }
    }
  },
  'deepseek_harness.select_gateway_model': ({ uniqueModelId }) =>
    application.get('DeepSeekHarnessService').selectGatewayModel(uniqueModelId),
  'deepseek_harness.stop': async () => {
    try {
      await application.get('DeepSeekHarnessService').stop()
      return { success: true }
    } catch (error) {
      return { success: false, message: error instanceof Error ? error.message : 'Unknown error' }
    }
  }
}
