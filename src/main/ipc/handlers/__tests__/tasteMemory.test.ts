import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { createVaultPort, TasteService } from '@main/features/taste'

import { createTasteHandlers } from '../taste'

const ctx = { senderId: null }

function createService() {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-taste-memory-ipc-'))
  const service = new TasteService({
    rootDir,
    vaultPort: createVaultPort({
      getStatus: () => 'unlocked',
      isUnlocked: () => true,
      getDekOrThrow: () => Buffer.alloc(32, 4)
    }),
    enabled: true,
    features: { learning: true, registry: false }
  })
  service.open()
  return service
}

describe('taste memory ipc handlers', () => {
  it('reports memory counts in status and supports CRUD, search, revocation, restore and permanent delete', async () => {
    const service = createService()
    const handlers = createTasteHandlers({ isEnabled: () => true, getService: () => service })

    await expect(handlers['taste.status'](undefined, ctx)).resolves.toMatchObject({
      enabled: true,
      unlocked: true,
      memoryCount: 0,
      memoryCandidateCount: 0,
      tombstoneCount: 0
    })

    const created = await handlers['taste.remember_memory'](
      {
        kind: 'personal_fact',
        key: 'residence',
        text: 'I live in Monterrey',
        scope: { type: 'global', id: null },
        source: 'panel'
      },
      ctx
    )
    expect(created).toMatchObject({ key: 'residence', text: 'I live in Monterrey', status: 'active' })

    const listed = await handlers['taste.list_memories']({ includeInactive: false, query: 'monterrey' }, ctx)
    expect(listed).toHaveLength(1)
    const none = await handlers['taste.list_memories']({ includeInactive: false, query: 'photosynthesis' }, ctx)
    expect(none).toHaveLength(0)

    const updated = await handlers['taste.update_memory'](
      { memoryId: created.memoryId, text: 'I live in Saltillo', key: 'residence', kind: 'personal_fact' },
      ctx
    )
    expect(updated).toMatchObject({ text: 'I live in Saltillo', status: 'active' })
    const stillActive = await handlers['taste.list_memories']({ includeInactive: false }, ctx)
    expect(stillActive.map((record) => record.text)).toEqual(['I live in Saltillo'])

    const revoked = await handlers['taste.revoke_memory']({ memoryId: updated.memoryId }, ctx)
    expect(revoked.status).toBe('revoked')
    const restored = await handlers['taste.restore_memory']({ memoryId: updated.memoryId }, ctx)
    expect(restored.status).toBe('active')

    const deleted = await handlers['taste.delete_memory']({ memoryId: updated.memoryId }, ctx)
    expect(deleted).toEqual({ memoryId: updated.memoryId, deleted: true })
    await expect(handlers['taste.status'](undefined, ctx)).resolves.toMatchObject({
      memoryCount: 0,
      tombstoneCount: 2
    })
  })

  it('lists, confirms and rejects memory candidates', async () => {
    const service = createService()
    const candidate = service.proposeMemoryCandidate({
      kind: 'personal_fact',
      key: 'residence',
      text: 'I live in Guadalajara',
      scope: { type: 'global', id: null }
    }).record!
    const second = service.proposeMemoryCandidate({
      kind: 'personal_fact',
      key: 'favorite_food',
      text: 'I like vegetarian tacos',
      scope: { type: 'global', id: null }
    }).record!
    const handlers = createTasteHandlers({ isEnabled: () => true, getService: () => service })
    const candidates = await handlers['taste.list_memory_candidates'](undefined, ctx)
    expect(candidates.map((record) => record.memoryId)).toEqual([candidate.memoryId, second.memoryId])
    const confirmed = await handlers['taste.confirm_memory_candidate']({ memoryId: candidate.memoryId }, ctx)
    expect(confirmed.status).toBe('active')
    const rejected = await handlers['taste.reject_memory_candidate']({ memoryId: second.memoryId }, ctx)
    expect(rejected.memoryId).toBe(second.memoryId)
    expect(await handlers['taste.list_memory_candidates'](undefined, ctx)).toHaveLength(0)
    expect(service.listTombstones()).toHaveLength(1)
  })

  it('fails closed when Taste is disabled or locked', async () => {
    const disabledHandlers = createTasteHandlers({ isEnabled: () => false, getService: () => null })
    await expect(disabledHandlers['taste.status'](undefined, ctx)).resolves.toMatchObject({
      enabled: false,
      unlocked: false,
      memoryCount: 0
    })
    await expect(disabledHandlers['taste.list_memories']({ includeInactive: false }, ctx)).rejects.toMatchObject({
      code: 'TASTE_DISABLED'
    })
    const lockedHandlers = createTasteHandlers({ isEnabled: () => true, getService: () => null })
    await expect(lockedHandlers['taste.list_memories']({ includeInactive: false }, ctx)).rejects.toMatchObject({
      code: 'TASTE_LOCKED'
    })
    await expect(lockedHandlers['taste.status'](undefined, ctx)).resolves.toMatchObject({
      enabled: true,
      unlocked: false,
      memoryCount: 0
    })
  })
})
