/**
 * Frozen historical provider identifier for in-place migration only.
 *
 * CHATSY HOME is NOT a preset, is NOT seeded on clean profiles, and receives no
 * UI priority or default endpoint. Legacy row shape constants live exclusively
 * in the legacy seeder and the LOCAL AI migration module.
 */
export const CHATSY_HOME_PROVIDER_ID = 'chatsy-home' as const
