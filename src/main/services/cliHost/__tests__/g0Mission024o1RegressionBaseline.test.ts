import { describe, expect, it } from 'vitest'

import { ipcHandlers } from '@main/ipc/handlers/ipcHandlers'
import { DefaultPreferences } from '@shared/data/preference/preferenceSchemas'
import { ipcRequestSchemas } from '@shared/ipc/schemas/ipcSchemas'

describe('G0 024-O1 — B-15 regression baseline for non-CLI consumers', () => {
  it('[B-15] preserves public API Gateway IPC and preference surfaces for non-CLI consumers', () => {
    const requiredGatewayRoutes = [
      'api_gateway.start',
      'api_gateway.stop',
      'api_gateway.restart',
      'api_gateway.models',
      'api_gateway.remote.create_invitation',
      'api_gateway.remote.list_claims'
    ]
    expect(requiredGatewayRoutes.filter((route) => !Object.hasOwn(ipcRequestSchemas, route))).toEqual([])
    expect(requiredGatewayRoutes.filter((route) => !Object.hasOwn(ipcHandlers, route))).toEqual([])
    expect(DefaultPreferences.default).toHaveProperty('feature.api_gateway.api_key', null)
    expect(DefaultPreferences.default).toHaveProperty('feature.api_gateway.enabled', false)
  })

  it('[B-15] keeps native terminal and local-agent account surfaces available', () => {
    expect(Object.hasOwn(ipcRequestSchemas, 'code_cli.get_available_terminals')).toBe(true)
    expect(Object.hasOwn(ipcHandlers, 'code_cli.get_available_terminals')).toBe(true)
    expect(Object.hasOwn(ipcRequestSchemas, 'ai.local_agents.read_account')).toBe(true)
    expect(Object.hasOwn(ipcHandlers, 'ai.local_agents.read_account')).toBe(true)
    expect(Object.hasOwn(ipcRequestSchemas, 'ai.local_agents.open_terminal')).toBe(true)
    expect(Object.hasOwn(ipcHandlers, 'ai.local_agents.open_terminal')).toBe(true)
  })
})
