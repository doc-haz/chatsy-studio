/**
 * Ordered preboot gates followed by trusted-device vault auto-unlock.
 *
 * Every gate that may replace, reset, relocate, restore or upgrade on-disk
 * state must finish first. Only then is Electron ready awaited and the vault
 * auto-unlocked once, before lifecycle services or IPC can read credentials.
 * A gate returning `'handled'` stops startup without touching the vault.
 */
export type PrebootGateResult = 'handled' | 'continue' | 'skipped'

export interface PrebootAutoUnlockDeps {
  runUpdaterPrebootGate: () => Promise<PrebootGateResult>
  runDataReset: () => void
  runUserDataRelocation: () => Promise<PrebootGateResult>
  runBackupRestoreGate: () => Promise<PrebootGateResult>
  runLegacyUpgradeGate: () => Promise<PrebootGateResult>
  beforeReady: () => Promise<void>
  attemptAutoUnlock: () => boolean
  onAutoUnlockError: (error: unknown) => void
}

export type PrebootAutoUnlockResult =
  | { readonly status: 'handled' }
  | { readonly status: 'continue'; readonly autoUnlocked: boolean }

export async function runPrebootAutoUnlockSequence(deps: PrebootAutoUnlockDeps): Promise<PrebootAutoUnlockResult> {
  if ((await deps.runUpdaterPrebootGate()) === 'handled') return { status: 'handled' }

  deps.runDataReset()

  if ((await deps.runUserDataRelocation()) === 'handled') return { status: 'handled' }

  if ((await deps.runBackupRestoreGate()) === 'handled') return { status: 'handled' }

  if ((await deps.runLegacyUpgradeGate()) === 'handled') return { status: 'handled' }

  await deps.beforeReady()

  let autoUnlocked = false
  try {
    autoUnlocked = deps.attemptAutoUnlock()
  } catch (error) {
    deps.onAutoUnlockError(error)
    autoUnlocked = false
  }
  return { status: 'continue', autoUnlocked }
}
