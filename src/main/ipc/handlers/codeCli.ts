import { application } from '@application'
import { applyManagedModelConfig, hydrateCliConfigWriteFiles, redactCliConfigReadFiles } from '@main/services/cliHost'
import type { codeCliRequestSchemas } from '@shared/ipc/schemas/codeCli'
import type { IpcHandlersFor } from '@shared/ipc/types'

/** Thin adapters: delegate to CodeCliService. */
export const codeCliHandlers: IpcHandlersFor<typeof codeCliRequestSchemas> = {
  'code_cli.run': async (input) => {
    // Provider/model validation (incl. login-flow and providerless-CLI exemptions) is owned by
    // CodeCliService.run() as the single source of truth; the handler just delegates.
    return application.get('CodeCliService').run(input)
  },
  'code_cli.read_config': async (input) => {
    // Non-ENOENT read errors propagate to the router's error model by design. Stored secrets
    // are replaced with opaque, target-bound references before crossing to the renderer.
    const files = await application.get('CodeCliService').readConfigFiles(input.targets)
    return { files: redactCliConfigReadFiles(files) }
  },
  'code_cli.write_config': async (input) => {
    try {
      const codeCliService = application.get('CodeCliService')
      const files = await hydrateCliConfigWriteFiles(input.cliTool, input.files, (targets) =>
        codeCliService.readConfigFiles(targets)
      )
      await codeCliService.writeConfigFiles({ ...input, files })
      return { success: true as const }
    } catch (error) {
      return { success: false as const, message: error instanceof Error ? error.message : 'Unknown error' }
    }
  },
  'code_cli.apply_model_config': async (input) => {
    try {
      await applyManagedModelConfig(input)
      return { success: true as const }
    } catch (error) {
      return { success: false as const, message: error instanceof Error ? error.message : 'Unknown error' }
    }
  },
  'code_cli.get_available_terminals': async () => {
    // Project to the contract's { id, name }. The service's TerminalConfig also carries a macOS
    // bundleId used internally for LaunchServices resolution; the renderer never consumes it, so keep it
    // off the wire (the router does not re-parse handler output, so extra fields would leak).
    const terminals = await application.get('CodeCliService').getAvailableTerminalsForPlatform()
    return terminals.map(({ id, name }) => ({ id, name }))
  }
}
