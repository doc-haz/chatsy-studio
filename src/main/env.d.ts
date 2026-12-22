import type { AppEdition } from '@shared/types/appEdition'

declare global {
  const __APP_EDITION__: AppEdition

  interface ImportMetaEnv {
    /** Optional local override for the disabled Cherry Cloud test harness. */
    readonly MAIN_VITE_CHERRY_CLOUD_API_ORIGIN?: string
    /** Optional region origins override for the disabled Cherry Cloud test harness. */
    readonly MAIN_VITE_CHERRY_CLOUD_REGION_ORIGINS?: string
  }
}
