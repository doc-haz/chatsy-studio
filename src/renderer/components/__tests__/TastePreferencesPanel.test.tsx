import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import i18n from '@renderer/i18n/resolver'
import type { TasteMemoryRecordV1, TastePreferenceRecordV1 } from '@shared/data/types/taste'

import { TastePreferencesPanel } from '../TastePreferencesPanel'

const { ipcRequestMock, updateFlagsMock } = vi.hoisted(() => ({
  ipcRequestMock: vi.fn(),
  updateFlagsMock: vi.fn()
}))

vi.mock('@renderer/ipc', () => ({
  ipcApi: { request: ipcRequestMock }
}))

vi.mock('@data/hooks/usePreference', () => ({
  useMultiplePreferences: () => [{ engine: true, learning: true, autoLearn: false, registry: false }, updateFlagsMock]
}))

const now = '2026-01-01T00:00:00.000Z'
const unifiedStatus = {
  enabled: true,
  unlocked: true,
  spaceId: 'global',
  revision: 1,
  preferenceCount: 1,
  candidateCount: 0,
  conflictCount: 0,
  memoryCount: 1,
  memoryCandidateCount: 1,
  tombstoneCount: 0
}

const preference = {
  preferenceId: 'pref-1',
  facet: 'language',
  scope: { type: 'global', id: null },
  value: 'es-MX',
  confidence: 1,
  provenance: 'owner_explicit',
  status: 'active',
  revision: 1,
  createdAt: now,
  updatedAt: now,
  dataClass: 'user_preference'
} as TastePreferenceRecordV1

const activeMemory = {
  memoryId: 'mem-project',
  kind: 'project_context',
  key: 'project.de_pruebas_se_llama_nebula_83',
  text: 'mi proyecto de pruebas se llama NEBULA-83',
  scope: { type: 'global', id: null },
  confidence: 1,
  provenance: 'owner_explicit',
  status: 'active',
  revision: 1,
  createdAt: now,
  updatedAt: now,
  source: 'chat',
  dataClass: 'personal_memory'
} as TasteMemoryRecordV1

const supersededMemory = {
  ...activeMemory,
  memoryId: 'mem-residence-old',
  kind: 'personal_fact',
  key: 'residence',
  text: 'I live in Monterrey',
  status: 'superseded'
} as TasteMemoryRecordV1

const revokedMemory = {
  ...activeMemory,
  memoryId: 'mem-employer',
  kind: 'personal_fact',
  key: 'employer',
  text: 'I work at Northwind',
  status: 'revoked'
} as TasteMemoryRecordV1

const proposedMemory = {
  ...activeMemory,
  memoryId: 'mem-color',
  kind: 'personal_fact',
  key: 'detail.color_favorito',
  text: 'Mi color favorito es azul',
  status: 'proposed',
  provenance: 'conversation_candidate',
  source: 'chat'
} as TasteMemoryRecordV1

describe('TastePreferencesPanel owner-facing presentation', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await i18n.changeLanguage('es-MX')
  })

  it('CS-OWNER-011 shows section-specific empty messages instead of a contradictory generic message', async () => {
    ipcRequestMock.mockImplementation(async (route: string) => {
      if (route === 'taste.status') {
        return { ...unifiedStatus, preferenceCount: 0, memoryCount: 0, memoryCandidateCount: 0 }
      }
      if (route === 'taste.list_preferences' || route === 'taste.list_candidates') return []
      if (route === 'taste.list_memories' || route === 'taste.list_memory_candidates') return []
      throw new Error(`Unexpected route ${route}`)
    })

    render(<TastePreferencesPanel />)

    expect(await screen.findByText('No hay preferencias activas.')).toBeVisible()
    expect(screen.getByText('No hay candidatas de preferencia pendientes.')).toBeVisible()
    expect(screen.getByText('No hay candidatas de aprendizaje pendientes.')).toBeVisible()
    expect(screen.getByText('No hay memorias personales guardadas.')).toBeVisible()
    expect(screen.queryByText('No hay memorias guardadas.')).not.toBeInTheDocument()
  })

  it('CS-OWNER-010/012 localizes statuses and keys while keeping raw keys queryable in details', async () => {
    const user = userEvent.setup()
    ipcRequestMock.mockImplementation(async (route: string, payload?: { includeInactive?: boolean }) => {
      if (route === 'taste.status') return unifiedStatus
      if (route === 'taste.list_preferences') return [preference]
      if (route === 'taste.list_candidates') return []
      if (route === 'taste.list_memories') {
        return payload?.includeInactive ? [activeMemory, supersededMemory, revokedMemory] : [activeMemory]
      }
      if (route === 'taste.list_memory_candidates') return [proposedMemory]
      throw new Error(`Unexpected route ${route}`)
    })

    render(<TastePreferencesPanel />)

    expect(await screen.findByText('Idioma preferido')).toBeVisible()
    expect(await screen.findByText('Proyecto de pruebas')).toBeVisible()
    expect(screen.getByText('Proyecto de pruebas').closest('li')).toHaveTextContent('Activa')
    expect(screen.getByText('Detalle: Color favorito')).toBeVisible()
    expect(screen.getByText('Detalle: Color favorito').closest('li')).toHaveTextContent('Propuesta')
    expect(screen.queryByText('active')).not.toBeInTheDocument()
    expect(screen.queryByText('proposed')).not.toBeInTheDocument()

    const technicalSummary = screen.getByText('Clave técnica: Proyecto de pruebas')
    const details = technicalSummary.closest('details')
    expect(details).not.toHaveAttribute('open')
    fireEvent.click(technicalSummary)
    expect(details).toHaveAttribute('open')
    expect(screen.getByText('project.de_pruebas_se_llama_nebula_83')).toBeVisible()

    const preferenceDetails = screen.getByText('Clave técnica: Idioma preferido').closest('details')
    fireEvent.click(screen.getByText('Clave técnica: Idioma preferido'))
    expect(preferenceDetails).toHaveAttribute('open')
    expect(screen.getByText('language')).toBeVisible()

    await user.click(screen.getByRole('checkbox', { name: 'Mostrar revocadas y obsoletas' }))
    await waitFor(() => expect(screen.getByText('Residencia').closest('li')).toHaveTextContent('Superada'))
    expect(screen.getByText('Empresa').closest('li')).toHaveTextContent('Revocada')
    expect(screen.queryByText('superseded')).not.toBeInTheDocument()
    expect(screen.queryByText('revoked')).not.toBeInTheDocument()
  })
})
