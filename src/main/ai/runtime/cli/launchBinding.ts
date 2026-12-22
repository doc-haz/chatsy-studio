import type { CliConfigTarget } from '@shared/cliConfig'

export const CODEX_PROVIDER = 'cherry-studio'

/** Type retained for callers until G4 dead-code cleanup; G1 never binds Cherry models to CLI launches (024-N). */
export interface LaunchModelBinding {
  model: string
  contextWindow?: number
  env: Record<string, string>
  args: string[]
  files: Partial<Record<CliConfigTarget, string>>
  settingsEnv?: Record<string, string>
  dispose(): Promise<void>
}
