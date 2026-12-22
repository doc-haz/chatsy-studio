import { application } from '@application'
import { assertNoSecretsForCliConfigWrite, redactCliConfigFilesForRenderer } from '@main/services/cliHost'
import type { codeCliRequestSchemas } from '@shared/ipc/schemas/codeCli'
import type { IpcHandlersFor } from '@shared/ipc/types'

/**
 * Thin IPC adapters for CODE CLI.
 * R01: `read_config` applies structured fail-closed redaction; `write_config` rejects
 * secrets, Vault/broker tokens, duplicate JSON keys and direct auth-file writes.
 */
export const codeCliHandlers: IpcHandlersFor<typeof codeCliRequestSchemas> = {
  'code_cli.run': async (input) => {
    return application.get('CodeCliService').run(input)
  },
  'code_cli.read_config': async (input) => {
    const files = await application.get('CodeCliService').readConfigFiles(input.targets)
    return { files: redactCliConfigFilesForRenderer(files) }
  },
  'code_cli.write_config': async (input) => {
    try {
      assertNoSecretsForCliConfigWrite(input.files)
      const codeCliService = application.get('CodeCliService')
      await codeCliService.writeConfigFiles(input)
      return { success: true as const }
    } catch (error) {
      return { success: false as const, message: error instanceof Error ? error.message : 'Unknown error' }
    }
  },
  'code_cli.apply_model_config': async () => {
    return {
      success: false as const,
      message: 'Legacy managed credential writes are retired; use CHATSY Credential Broker launch binding.'
    }
  },
  'code_cli.get_available_terminals': async () => {
    const terminals = await application.get('CodeCliService').getAvailableTerminalsForPlatform()
    return terminals.map(({ id, name }) => ({ id, name }))
  }
}
