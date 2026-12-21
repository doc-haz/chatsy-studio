import { localAiService, readLocalAiFeatureFlags } from '@main/features/localAi/service'
import type { LocalAiError } from '@shared/data/types/localAiContract'
import type { localAiRequestSchemas } from '@shared/ipc/schemas/localAi'
import type { IpcHandlersFor } from '@shared/ipc/types'

function disabledError(): LocalAiError {
  return {
    code: 'POLICY_BLOCKED',
    phase: 'policy',
    message: 'LOCAL AI está desactivado por bandera de función'
  }
}

export const localAiHandlers: IpcHandlersFor<typeof localAiRequestSchemas> = {
  'local_ai.status': async () => localAiService.getStatusAsync(),
  'local_ai.classify_endpoint': async ({ baseUrl }) => {
    const flags = readLocalAiFeatureFlags()
    if (!flags.master) return { ok: false, error: disabledError() }
    return localAiService.classifyEndpoint(baseUrl)
  },
  'local_ai.probe': async (input) => {
    const flags = readLocalAiFeatureFlags()
    if (!flags.master || !flags.wizard) return { ok: false, error: disabledError() }
    return localAiService.probe(input)
  },
  'local_ai.test_generation': async (input) => {
    const flags = readLocalAiFeatureFlags()
    if (!flags.master || !flags.wizard) return { ok: false, error: disabledError() }
    return localAiService.testGeneration(input)
  },
  'local_ai.save_provider': async (input) => {
    const flags = readLocalAiFeatureFlags()
    if (!flags.master || !flags.wizard) return { ok: false, error: disabledError() }
    return localAiService.saveProvider(input)
  },
  'local_ai.list_capability_evidence': async (input) => {
    const flags = readLocalAiFeatureFlags()
    if (!flags.master) return { evidence: [] }
    return {
      evidence: localAiService.listCapabilityEvidence(input)
    }
  },
  'local_ai.migration_status': async () => localAiService.getMigrationStatus(),
  'local_ai.migration_run': async () => localAiService.runMigration()
}
