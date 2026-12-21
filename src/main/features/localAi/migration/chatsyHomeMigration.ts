import { sql } from 'drizzle-orm'

import type { DbType } from '@data/db/types'
import { hasSensitiveExtraHeaders } from '@shared/data/localAi/authMapping'
import { CHATSY_HOME_PROVIDER_ID } from '@shared/data/presets/chatsyHome'
import type { LocalAiMigrationClassification, ProviderSettings } from '@shared/data/types/provider'

import { validateLocalAiTimeoutOverrides } from '../settings'

const LEGACY_CHATSY_HOME_NAME = 'CHATSY HOME'
const LEGACY_CHATSY_HOME_BASE_URL = 'http://localhost:3000/v1'
const LEGACY_CHATSY_HOME_ENDPOINT = 'openai-chat-completions'

export type ChatsyHomeMigrationStatus = 'AUSENTE' | 'PRISTINE_SEED' | 'CUSTOM_OR_REFERENCED' | 'AMBIGUA'

export interface ChatsyHomeMigrationReport {
  readonly classification: ChatsyHomeMigrationStatus
  /** True when this run persisted changes. */
  readonly migrated: boolean
  /** True when the row already carried the idempotency marker. */
  readonly idempotent: boolean
  readonly providerId?: string
  readonly disabledPristine?: boolean
  readonly snapshotWritten?: boolean
  readonly errorCode?: string
}

export interface ChatsyHomeRawRow {
  readonly provider_id: string
  readonly preset_provider_id: string | null
  readonly name: string
  readonly logo_key: string | null
  readonly endpoint_configs: string | null
  readonly default_chat_endpoint: string | null
  readonly api_keys: string | null
  readonly auth_config: string | null
  readonly provider_settings: string | null
  readonly is_enabled: number
  readonly order_key: string
  readonly created_at: number
  readonly updated_at: number
}

export interface ChatsyHomeMigrationOptions {
  /** Must be true (feature flag `feature.local_ai.chatsy_home_migration.enabled`). */
  readonly enabled: boolean
  readonly now?: Date
  /** Optional local restricted snapshot writer. Receives sanitized raw row text. */
  readonly writeSnapshot?: (snapshot: { fileName: string; content: string }) => void
}

type JsonParseResult = { ok: true; value: unknown } | { ok: false }

function parseJsonColumn(raw: string | null): JsonParseResult {
  if (raw === null || raw === undefined || raw === '') return { ok: true, value: null }
  try {
    return { ok: true, value: JSON.parse(raw) }
  } catch {
    return { ok: false }
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isPristineSeedRow(row: ChatsyHomeRawRow, parsed: Record<string, unknown>): boolean {
  if (row.name !== LEGACY_CHATSY_HOME_NAME) return false
  if (row.preset_provider_id !== null) return false
  if (row.logo_key !== null) return false
  if (row.default_chat_endpoint !== LEGACY_CHATSY_HOME_ENDPOINT) return false
  if (Number(row.is_enabled) !== 1) return false

  const endpointConfigs = parsed.endpointConfigs
  if (!isPlainObject(endpointConfigs)) return false
  const keys = Object.keys(endpointConfigs)
  if (keys.length !== 1 || keys[0] !== LEGACY_CHATSY_HOME_ENDPOINT) return false
  const endpointConfig = endpointConfigs[LEGACY_CHATSY_HOME_ENDPOINT]
  if (!isPlainObject(endpointConfig)) return false
  const endpointKeys = Object.keys(endpointConfig)
  if (endpointKeys.some((key) => key !== 'baseUrl')) return false
  if (endpointConfig.baseUrl !== LEGACY_CHATSY_HOME_BASE_URL) return false

  const apiKeys = parsed.apiKeys
  if (Array.isArray(apiKeys)) {
    if (apiKeys.length !== 0) return false
  } else if (apiKeys !== null) {
    return false
  }

  if (parsed.authConfig !== null) return false
  if (parsed.providerSettings !== null && !isPlainObject(parsed.providerSettings)) return false
  if (isPlainObject(parsed.providerSettings) && Object.keys(parsed.providerSettings).length > 0) return false

  return true
}

function readRawRow(db: DbType): ChatsyHomeRawRow | undefined {
  const rows = db.all<ChatsyHomeRawRow>(
    sql.raw(
      `SELECT provider_id, preset_provider_id, name, logo_key, endpoint_configs, default_chat_endpoint, api_keys, auth_config, provider_settings, is_enabled, order_key, created_at, updated_at FROM user_provider WHERE provider_id = '${CHATSY_HOME_PROVIDER_ID}' LIMIT 1`
    )
  )
  return rows[0]
}

export interface ChatsyHomeMigrationInspection {
  readonly exists: boolean
  readonly classification: ChatsyHomeMigrationStatus
  readonly alreadyMigrated: boolean
  readonly errorCode?: string
}

/** Read-only classification used by the UI and status IPC (never writes). */
export async function inspectChatsyHomeMigration(db: DbType): Promise<ChatsyHomeMigrationInspection> {
  let row: ChatsyHomeRawRow | undefined
  try {
    row = readRawRow(db)
  } catch {
    return { exists: false, classification: 'AMBIGUA', alreadyMigrated: false, errorCode: 'READ_FAILED' }
  }
  if (!row) return { exists: false, classification: 'AUSENTE', alreadyMigrated: false }

  const parsedEndpoint = parseJsonColumn(row.endpoint_configs)
  const parsedApiKeys = parseJsonColumn(row.api_keys)
  const parsedAuthConfig = parseJsonColumn(row.auth_config)
  const parsedSettings = parseJsonColumn(row.provider_settings)
  if (!parsedEndpoint.ok || !parsedApiKeys.ok || !parsedAuthConfig.ok || !parsedSettings.ok) {
    return { exists: true, classification: 'AMBIGUA', alreadyMigrated: false, errorCode: 'CORRUPT_JSON' }
  }
  const settings = isPlainObject(parsedSettings.value) ? parsedSettings.value : null
  if (parsedSettings.value !== null && !settings) {
    return { exists: true, classification: 'AMBIGUA', alreadyMigrated: false, errorCode: 'INVALID_PROVIDER_SETTINGS' }
  }
  const localAi = settings && isPlainObject(settings.localAi) ? settings.localAi : undefined
  if (localAi?.migratedFrom === 'chatsy-home') {
    const classification =
      localAi.migrationClassification === 'PRISTINE_SEED' ? 'PRISTINE_SEED' : 'CUSTOM_OR_REFERENCED'
    return { exists: true, classification, alreadyMigrated: true }
  }
  const pristine = isPristineSeedRow(row, {
    endpointConfigs: parsedEndpoint.value,
    apiKeys: parsedApiKeys.value,
    authConfig: parsedAuthConfig.value,
    providerSettings: parsedSettings.value
  })
  return {
    exists: true,
    classification: pristine ? 'PRISTINE_SEED' : 'CUSTOM_OR_REFERENCED',
    alreadyMigrated: false
  }
}

function buildSnapshotContent(row: ChatsyHomeRawRow): string {
  return JSON.stringify(
    {
      format: 'chatsy-local-ai-migration-snapshot/v1',
      providerId: CHATSY_HOME_PROVIDER_ID,
      capturedAt: new Date().toISOString(),
      note: 'Snapshot local restringido de la fila user_provider antes de la migración en sitio. Los sobres de credenciales permanecen cifrados; no contiene secretos en claro.',
      row
    },
    null,
    2
  )
}

/**
 * In-place migration of the frozen legacy `chatsy-home` provider (OD-05).
 *
 * - Idempotent: a row carrying `providerSettings.localAi.migratedFrom` is left untouched.
 * - Offline: no network, no vault decryption, no rekey, no providerId/model rewrite.
 * - Pristine seed rows are disabled and marked; customized rows keep every field
 *   (including enabled state) and only receive the provenance marker.
 * - Corrupt JSON columns are reported as AMBIGUA without modifying anything.
 */
export async function migrateChatsyHomeProvider(
  db: DbType,
  options: ChatsyHomeMigrationOptions
): Promise<ChatsyHomeMigrationReport> {
  if (!options.enabled) {
    return { classification: 'AUSENTE', migrated: false, idempotent: false, errorCode: 'DISABLED' }
  }

  let row: ChatsyHomeRawRow | undefined
  try {
    row = readRawRow(db)
  } catch {
    return { classification: 'AMBIGUA', migrated: false, idempotent: false, errorCode: 'READ_FAILED' }
  }
  if (!row) {
    return { classification: 'AUSENTE', migrated: false, idempotent: false }
  }

  const parsedEndpoint = parseJsonColumn(row.endpoint_configs)
  const parsedApiKeys = parseJsonColumn(row.api_keys)
  const parsedAuthConfig = parseJsonColumn(row.auth_config)
  const parsedSettings = parseJsonColumn(row.provider_settings)
  if (!parsedEndpoint.ok || !parsedApiKeys.ok || !parsedAuthConfig.ok || !parsedSettings.ok) {
    return {
      classification: 'AMBIGUA',
      migrated: false,
      idempotent: false,
      providerId: CHATSY_HOME_PROVIDER_ID,
      errorCode: 'CORRUPT_JSON'
    }
  }

  const settings = isPlainObject(parsedSettings.value) ? parsedSettings.value : null
  if (parsedSettings.value !== null && !settings) {
    return {
      classification: 'AMBIGUA',
      migrated: false,
      idempotent: false,
      providerId: CHATSY_HOME_PROVIDER_ID,
      errorCode: 'INVALID_PROVIDER_SETTINGS'
    }
  }
  const localAi = settings && isPlainObject(settings.localAi) ? settings.localAi : undefined
  if (localAi?.migratedFrom === 'chatsy-home') {
    const previous =
      localAi.migrationClassification === 'PRISTINE_SEED' || localAi.migrationClassification === 'CUSTOM_OR_REFERENCED'
        ? (localAi.migrationClassification as LocalAiMigrationClassification)
        : 'CUSTOM_OR_REFERENCED'
    return {
      classification: previous,
      migrated: false,
      idempotent: true,
      providerId: CHATSY_HOME_PROVIDER_ID
    }
  }

  const parsed = {
    endpointConfigs: parsedEndpoint.value,
    apiKeys: parsedApiKeys.value,
    authConfig: parsedAuthConfig.value,
    providerSettings: parsedSettings.value
  }
  const classification: ChatsyHomeMigrationStatus = isPristineSeedRow(row, parsed)
    ? 'PRISTINE_SEED'
    : 'CUSTOM_OR_REFERENCED'

  if (localAi && localAi.timeouts !== undefined) {
    try {
      validateLocalAiTimeoutOverrides(localAi.timeouts)
    } catch {
      return {
        classification: 'AMBIGUA',
        migrated: false,
        idempotent: false,
        providerId: CHATSY_HOME_PROVIDER_ID,
        errorCode: 'INVALID_LOCAL_AI_SETTINGS'
      }
    }
  }

  const now = options.now ?? new Date()
  const needsSecretMigration = hasSensitiveExtraHeaders((settings as ProviderSettings | null)?.extraHeaders)
  const nextSettings: Record<string, unknown> = {
    ...settings,
    localAi: {
      ...localAi,
      migratedFrom: 'chatsy-home',
      migratedAt: now.toISOString(),
      migrationClassification: classification,
      ...(needsSecretMigration ? { needsSecretMigration: true } : {})
    }
  }

  let snapshotWritten = false
  if (options.writeSnapshot) {
    const timestamp = now.toISOString().replace(/[:.]/g, '-')
    const fileName = `${timestamp}-chatsy-home-migration.json`
    options.writeSnapshot({ fileName, content: buildSnapshotContent(row) })
    snapshotWritten = true
  }

  const disablePristine = classification === 'PRISTINE_SEED'
  try {
    db.transaction((tx) => {
      const nextSettingsJson = JSON.stringify(nextSettings)
      if (disablePristine) {
        tx.run(
          sql.raw(
            `UPDATE user_provider SET provider_settings = ${sqlString(nextSettingsJson)}, is_enabled = 0 WHERE provider_id = '${CHATSY_HOME_PROVIDER_ID}'`
          )
        )
      } else {
        tx.run(
          sql.raw(
            `UPDATE user_provider SET provider_settings = ${sqlString(nextSettingsJson)} WHERE provider_id = '${CHATSY_HOME_PROVIDER_ID}'`
          )
        )
      }
    })
  } catch {
    return {
      classification,
      migrated: false,
      idempotent: false,
      providerId: CHATSY_HOME_PROVIDER_ID,
      snapshotWritten,
      errorCode: 'WRITE_FAILED'
    }
  }

  return {
    classification,
    migrated: true,
    idempotent: false,
    providerId: CHATSY_HOME_PROVIDER_ID,
    disabledPristine: disablePristine,
    snapshotWritten
  }
}

function sqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}
