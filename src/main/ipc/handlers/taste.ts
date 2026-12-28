import { getTasteService, isTasteEnabled, TasteStoreError, type TasteService } from '@main/features/taste'
import { IpcError } from '@shared/ipc/errors/IpcError'
import type { tasteRequestSchemas } from '@shared/ipc/schemas/taste'
import type { IpcHandlersFor } from '@shared/ipc/types'

export interface TasteHandlerDeps {
  readonly isEnabled: () => boolean
  readonly getService: () => TasteService | null
}

const emptyStatus = {
  enabled: true,
  unlocked: false,
  spaceId: null,
  revision: null,
  preferenceCount: 0,
  candidateCount: 0,
  conflictCount: 0,
  memoryCount: 0,
  memoryCandidateCount: 0,
  tombstoneCount: 0
}

function normalizeError(error: unknown): IpcError {
  if (error instanceof IpcError) return error
  if (error instanceof TasteStoreError) return new IpcError(error.code, error.message)
  if (error instanceof Error) return new IpcError('TASTE_ERROR', error.message)
  return new IpcError('TASTE_ERROR', String(error))
}

export function createTasteHandlers(deps: TasteHandlerDeps): IpcHandlersFor<typeof tasteRequestSchemas> {
  const requireService = (): TasteService => {
    if (!deps.isEnabled()) throw new IpcError('TASTE_DISABLED', 'TASTE is disabled')
    const service = deps.getService()
    if (!service) throw new IpcError('TASTE_LOCKED', 'Credential Vault is locked')
    return service
  }

  const run = async <T>(operation: () => T | Promise<T>): Promise<T> => {
    try {
      return await operation()
    } catch (error) {
      throw normalizeError(error)
    }
  }

  return {
    'taste.status': async () => {
      if (!deps.isEnabled()) return { ...emptyStatus, enabled: false }
      try {
        const service = deps.getService()
        return service ? service.getStatus() : emptyStatus
      } catch {
        return emptyStatus
      }
    },
    'taste.list_preferences': async ({ includeRevoked }) => run(() => requireService().listPreferences(includeRevoked)),
    'taste.list_candidates': async () => run(() => requireService().listCandidates()),
    'taste.list_history': async ({ limit }) => run(() => requireService().listHistory(limit)),
    'taste.list_conflicts': async () => run(() => requireService().listConflicts()),
    'taste.list_receipts': async ({ limit }) => run(() => requireService().listReceipts(limit)),
    'taste.set_preference': async (input) => run(() => requireService().setPreference(input)),
    'taste.confirm_candidate': async ({ preferenceId }) => run(() => requireService().confirmCandidate(preferenceId)),
    'taste.revoke_preference': async ({ preferenceId, reason }) =>
      run(() => requireService().revokePreference(preferenceId, reason)),
    'taste.resolve_conflict': async ({ conflictId, resolution }) =>
      run(() => requireService().resolveConflict(conflictId, resolution)),
    'taste.export': async ({ transferPassword }) => run(() => requireService().exportEnvelope(transferPassword)),
    'taste.import': async ({ envelope, transferPassword, mode }) =>
      run(() => requireService().importEnvelope(envelope, transferPassword, mode)),
    'taste.list_memories': async ({ includeInactive, query }) =>
      run(() => {
        const records = requireService().listMemories(includeInactive === true)
        const needle = query?.trim().toLowerCase()
        if (!needle) return records
        return records.filter((record) =>
          `${record.kind} ${record.key} ${record.text} ${record.scope.type} ${record.scope.id ?? ''}`
            .toLowerCase()
            .includes(needle)
        )
      }),
    'taste.remember_memory': async (input) =>
      run(() => requireService().rememberMemory({ ...input, source: input.source ?? 'panel' })),
    'taste.update_memory': async ({ memoryId, kind, key, text, scope }) =>
      run(() => {
        const service = requireService()
        const existing = service.listMemories(true).find((record) => record.memoryId === memoryId)
        if (!existing) throw new TasteStoreError('TASTE_NOT_FOUND', 'memory not found')
        return service.supersedeMemoryWithCorrection(memoryId, {
          kind: kind ?? existing.kind,
          key: key ?? existing.key,
          text,
          scope: scope ?? existing.scope,
          source: 'panel'
        })
      }),
    'taste.revoke_memory': async ({ memoryId, reason }) => run(() => requireService().revokeMemory(memoryId, reason)),
    'taste.restore_memory': async ({ memoryId }) => run(() => requireService().restoreMemory(memoryId)),
    'taste.delete_memory': async ({ memoryId, reason }) =>
      run(() => {
        requireService().deleteMemory(memoryId, reason)
        return { memoryId, deleted: true as const }
      }),
    'taste.list_memory_candidates': async () => run(() => requireService().listMemoryCandidates()),
    'taste.confirm_memory_candidate': async ({ memoryId }) =>
      run(() => requireService().confirmMemoryCandidate(memoryId)),
    'taste.reject_memory_candidate': async ({ memoryId }) => run(() => requireService().rejectMemoryCandidate(memoryId))
  }
}

export const tasteHandlers = createTasteHandlers({
  isEnabled: isTasteEnabled,
  getService: getTasteService
})
