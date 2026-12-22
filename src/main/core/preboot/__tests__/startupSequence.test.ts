import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { runPrebootAutoUnlockSequence, type PrebootAutoUnlockDeps, type PrebootGateResult } from '../startupSequence'

function createSequence(overrides: Partial<PrebootAutoUnlockDeps> = {}) {
  const order: string[] = []
  const errors: unknown[] = []
  const deps: PrebootAutoUnlockDeps = {
    runUpdaterPrebootGate: async () => {
      order.push('updater')
      return 'continue'
    },
    runDataReset: () => {
      order.push('dataReset')
    },
    runUserDataRelocation: async () => {
      order.push('relocation')
      return 'skipped'
    },
    runBackupRestoreGate: async () => {
      order.push('restore')
      return 'skipped'
    },
    runLegacyUpgradeGate: async () => {
      order.push('upgrade')
      return 'skipped'
    },
    beforeReady: async () => {
      order.push('beforeReady')
    },
    attemptAutoUnlock: () => {
      order.push('autoUnlock')
      return true
    },
    onAutoUnlockError: (error) => {
      errors.push(error)
    },
    ...overrides
  }
  return { deps, order, errors }
}

describe('preboot auto-unlock sequence (R-04 / TDA-03)', () => {
  it('runs updater, reset, relocation, restore and upgrade gates before whenReady and auto-unlock', async () => {
    const { deps, order } = createSequence()
    const result = await runPrebootAutoUnlockSequence(deps)
    expect(result).toEqual({ status: 'continue', autoUnlocked: true })
    expect(order).toEqual(['updater', 'dataReset', 'relocation', 'restore', 'upgrade', 'beforeReady', 'autoUnlock'])
  })

  it.each([
    ['runUpdaterPrebootGate', 'updater'],
    ['runUserDataRelocation', 'relocation'],
    ['runBackupRestoreGate', 'restore'],
    ['runLegacyUpgradeGate', 'upgrade']
  ] as const)('stops startup before %s handled without ready or auto-unlock', async (gate, label) => {
    const { deps, order } = createSequence({
      [gate]: async () => {
        order.push(label)
        return 'handled' satisfies PrebootGateResult
      }
    })
    const result = await runPrebootAutoUnlockSequence(deps)
    expect(result).toEqual({ status: 'handled' })
    expect(order).not.toContain('beforeReady')
    expect(order).not.toContain('autoUnlock')
  })

  it('clears no DEK when a preboot gate handles startup before readiness', async () => {
    const { deps, order } = createSequence({
      runBackupRestoreGate: async () => {
        order.push('restore')
        return 'handled'
      }
    })
    const result = await runPrebootAutoUnlockSequence(deps)
    expect(result.status).toBe('handled')
    expect(order).toEqual(['updater', 'dataReset', 'relocation', 'restore'])
  })

  it('contains auto-unlock failures and reports a locked/false result', async () => {
    const warning = new Error('synthetic auto-unlock failure')
    const { deps, errors } = createSequence({
      attemptAutoUnlock: () => {
        throw warning
      }
    })
    const result = await runPrebootAutoUnlockSequence(deps)
    expect(result).toEqual({ status: 'continue', autoUnlocked: false })
    expect(errors).toEqual([warning])
  })

  it('wires main.ts to the ordered sequence before service registration/bootstrap', () => {
    const source = fs.readFileSync(path.resolve(import.meta.dirname, '../../..', 'main.ts'), 'utf8')
    const sequenceIndex = source.indexOf('runPrebootAutoUnlockSequence({')
    const registerIndex = source.indexOf('application.registerAll(serviceList)')
    const bootstrapIndex = source.indexOf('application.bootstrap(')
    expect(sequenceIndex).toBeGreaterThan(-1)
    expect(registerIndex).toBeGreaterThan(sequenceIndex)
    expect(bootstrapIndex).toBeGreaterThan(registerIndex)
    expect(source).not.toContain('app.whenReady().then')
    expect(source).not.toMatch(/attemptCredentialVaultAutoUnlock\s*\(\s*\)/)
    for (const gate of [
      'runUpdaterPrebootGate',
      'runDataReset',
      'runUserDataRelocation',
      'runBackupRestoreGate',
      'runLegacyUpgradeGate'
    ]) {
      const occurrence = source.indexOf(gate, sequenceIndex)
      expect(occurrence).toBeGreaterThan(sequenceIndex)
      expect(occurrence).toBeLessThan(registerIndex)
    }
  })
})
