import { setupTestDatabase } from '@test-helpers/db'
import { describe, expect, it } from 'vitest'

import { appStateTable } from '@data/db/schemas/appState'
import { preferenceTable } from '@data/db/schemas/preference'

import { inspectChatsyHomeMigration, migrateChatsyHomeProvider } from '../migration/chatsyHomeMigration'

type RawProviderRow = {
  provider_id: string
  preset_provider_id: string | null
  name: string
  logo_key: string | null
  endpoint_configs: string | null
  default_chat_endpoint: string | null
  api_keys: string | null
  auth_config: string | null
  provider_settings: string | null
  is_enabled: number
  order_key: string
  created_at: number
  updated_at: number
}

function insertProviderRow(
  sqlite: ReturnType<typeof setupTestDatabase>['sqlite'],
  overrides: Partial<RawProviderRow> = {}
): void {
  const row: RawProviderRow = {
    provider_id: 'chatsy-home',
    preset_provider_id: null,
    name: 'CHATSY HOME',
    logo_key: null,
    endpoint_configs: JSON.stringify({
      'openai-chat-completions': { baseUrl: 'http://localhost:3000/v1' }
    }),
    default_chat_endpoint: 'openai-chat-completions',
    api_keys: '[]',
    auth_config: null,
    provider_settings: null,
    is_enabled: 1,
    order_key: 'a0',
    created_at: 1000,
    updated_at: 1000,
    ...overrides
  }
  sqlite
    .prepare(
      `INSERT INTO user_provider
        (provider_id, preset_provider_id, name, logo_key, endpoint_configs, default_chat_endpoint,
         api_keys, auth_config, provider_settings, is_enabled, order_key, created_at, updated_at)
       VALUES (@provider_id, @preset_provider_id, @name, @logo_key, @endpoint_configs, @default_chat_endpoint,
         @api_keys, @auth_config, @provider_settings, @is_enabled, @order_key, @created_at, @updated_at)`
    )
    .run(row)
}

function readRawRow(sqlite: ReturnType<typeof setupTestDatabase>['sqlite']): RawProviderRow | undefined {
  return sqlite.prepare(`SELECT * FROM user_provider WHERE provider_id = 'chatsy-home'`).get() as
    | RawProviderRow
    | undefined
}

describe('CHATSY HOME in-place migration (OD-05)', () => {
  const dbh = setupTestDatabase()

  it('does nothing when the legacy row is absent and never recreates it', async () => {
    dbh.db
      .insert(appStateTable)
      .values({ key: 'seed:chatsyHomeProvider', value: { version: 'legacy' } })
      .run()
    const snapshotCalls: string[] = []
    const report = await migrateChatsyHomeProvider(dbh.db, {
      enabled: true,
      writeSnapshot: ({ fileName }) => snapshotCalls.push(fileName)
    })
    expect(report).toMatchObject({ classification: 'AUSENTE', migrated: false, idempotent: false })
    expect(readRawRow(dbh.sqlite)).toBeUndefined()
    expect(dbh.sqlite.prepare(`SELECT key FROM app_state WHERE key = 'seed:chatsyHomeProvider'`).get()).toBeTruthy()
    expect(snapshotCalls).toHaveLength(0)
  })

  it('does nothing when the migration flag is disabled', async () => {
    insertProviderRow(dbh.sqlite)
    const before = readRawRow(dbh.sqlite)
    const report = await migrateChatsyHomeProvider(dbh.db, { enabled: false })
    expect(report).toMatchObject({ migrated: false, errorCode: 'DISABLED' })
    expect(readRawRow(dbh.sqlite)).toEqual(before)
  })

  it('migrates a pristine seed row in place, disables it and is idempotent', async () => {
    insertProviderRow(dbh.sqlite)
    const snapshots: Array<{ fileName: string; content: string }> = []
    const report = await migrateChatsyHomeProvider(dbh.db, {
      enabled: true,
      now: new Date('2026-12-21T10:00:00.000Z'),
      writeSnapshot: (snapshot) => snapshots.push(snapshot)
    })
    expect(report).toMatchObject({
      classification: 'PRISTINE_SEED',
      migrated: true,
      idempotent: false,
      providerId: 'chatsy-home',
      disabledPristine: true,
      snapshotWritten: true
    })
    expect(snapshots).toHaveLength(1)
    expect(snapshots[0].fileName).toContain('chatsy-home-migration.json')
    expect(snapshots[0].content).toContain('"providerId": "chatsy-home"')

    const after = readRawRow(dbh.sqlite)!
    expect(after.provider_id).toBe('chatsy-home')
    expect(after.name).toBe('CHATSY HOME')
    expect(after.endpoint_configs).toBe(
      JSON.stringify({ 'openai-chat-completions': { baseUrl: 'http://localhost:3000/v1' } })
    )
    expect(after.default_chat_endpoint).toBe('openai-chat-completions')
    expect(after.api_keys).toBe('[]')
    expect(after.auth_config).toBeNull()
    expect(after.is_enabled).toBe(0)
    expect(JSON.parse(after.provider_settings!)).toEqual({
      localAi: {
        migratedFrom: 'chatsy-home',
        migratedAt: '2026-12-21T10:00:00.000Z',
        migrationClassification: 'PRISTINE_SEED'
      }
    })

    const second = await migrateChatsyHomeProvider(dbh.db, {
      enabled: true,
      writeSnapshot: () => {
        throw new Error('snapshot must not be written for an idempotent rerun')
      }
    })
    expect(second).toMatchObject({
      classification: 'PRISTINE_SEED',
      migrated: false,
      idempotent: true
    })
    expect(readRawRow(dbh.sqlite)).toEqual(after)
  })

  it('preserves every customized field, models, credentials envelope and references verbatim', async () => {
    const sealedKeys = JSON.stringify({
      __chatsyVault: 1,
      v: 1,
      kind: 'apiKeys',
      iv: 'ZHJ5Lml2',
      tag: 'ZHJ5LnRhZw==',
      data: 'ZHJ5LmRhdGE=',
      meta: [{ id: 'key-1', label: 'Prueba', isEnabled: true }]
    })
    insertProviderRow(dbh.sqlite, {
      name: 'Mi IA local',
      endpoint_configs: JSON.stringify({
        'openai-chat-completions': { baseUrl: 'http://192.168.1.50:8000/v1', dialect: { developerRole: true } }
      }),
      api_keys: sealedKeys,
      auth_config: JSON.stringify({ type: 'api-key', required: true, headerName: 'X-Relay', prefix: 'Token ' }),
      provider_settings: JSON.stringify({ notes: 'no tocar', localAi: { engineHint: 'openai_compatible' } }),
      is_enabled: 1
    })
    dbh.sqlite
      .prepare(
        `INSERT INTO user_model
           (id, provider_id, model_id, preset_model_id, name, capabilities, supports_streaming, is_enabled, is_hidden, is_deprecated, order_key, created_at, updated_at)
         VALUES
           ('chatsy-home::qwen3:8b', 'chatsy-home', 'qwen3:8b', NULL, 'qwen3:8b', '[]', 0, 1, 0, 0, 'a0', 1, 1),
           ('chatsy-home::llama3', 'chatsy-home', 'llama3', NULL, 'llama3', '[]', 0, 1, 0, 0, 'a1', 1, 1)`
      )
      .run()
    dbh.db
      .insert(preferenceTable)
      .values({ scope: 'default', key: 'chat.default_model_id', value: 'chatsy-home::qwen3:8b' })
      .run()
    const beforeModels = dbh.sqlite.prepare(`SELECT * FROM user_model ORDER BY id`).all()

    const report = await migrateChatsyHomeProvider(dbh.db, { enabled: true })
    expect(report).toMatchObject({
      classification: 'CUSTOM_OR_REFERENCED',
      migrated: true,
      disabledPristine: false
    })
    const after = readRawRow(dbh.sqlite)!
    expect(after).toMatchObject({
      provider_id: 'chatsy-home',
      preset_provider_id: null,
      name: 'Mi IA local',
      logo_key: null,
      endpoint_configs: JSON.stringify({
        'openai-chat-completions': { baseUrl: 'http://192.168.1.50:8000/v1', dialect: { developerRole: true } }
      }),
      api_keys: sealedKeys,
      auth_config: JSON.stringify({ type: 'api-key', required: true, headerName: 'X-Relay', prefix: 'Token ' }),
      is_enabled: 1
    })
    const settings = JSON.parse(after.provider_settings!)
    expect(settings.notes).toBe('no tocar')
    expect(settings.localAi.engineHint).toBe('openai_compatible')
    expect(settings.localAi).toMatchObject({
      migratedFrom: 'chatsy-home',
      migrationClassification: 'CUSTOM_OR_REFERENCED'
    })
    // Migration never invents a credential-origin binding: a migrated stored
    // key stays unusable until the user re-enters it through main.
    expect(settings.localAi.credentialOriginBindings).toBeUndefined()
    expect(dbh.sqlite.prepare(`SELECT * FROM user_model ORDER BY id`).all()).toEqual(beforeModels)
    expect(
      JSON.parse(
        String(
          (
            dbh.sqlite.prepare(`SELECT value FROM preference WHERE key = 'chat.default_model_id'`).get() as {
              value: string
            }
          ).value
        )
      )
    ).toBe('chatsy-home::qwen3:8b')

    const inspect = await inspectChatsyHomeMigration(dbh.db)
    expect(inspect).toMatchObject({ exists: true, classification: 'CUSTOM_OR_REFERENCED', alreadyMigrated: true })
  })

  it('reports corrupt JSON as AMBIGUA without modifying the row', async () => {
    insertProviderRow(dbh.sqlite, { provider_settings: '{corrupt-json' })
    const before = readRawRow(dbh.sqlite)
    expect(await inspectChatsyHomeMigration(dbh.db)).toMatchObject({
      exists: true,
      classification: 'AMBIGUA',
      errorCode: 'CORRUPT_JSON'
    })
    const report = await migrateChatsyHomeProvider(dbh.db, { enabled: true })
    expect(report).toMatchObject({
      classification: 'AMBIGUA',
      migrated: false,
      errorCode: 'CORRUPT_JSON',
      providerId: 'chatsy-home'
    })
    expect(readRawRow(dbh.sqlite)).toEqual(before)
  })

  it('reports corrupt endpoint JSON as AMBIGUA without touching other data', async () => {
    insertProviderRow(dbh.sqlite, { endpoint_configs: 'not-json' })
    const report = await migrateChatsyHomeProvider(dbh.db, { enabled: true })
    expect(report).toMatchObject({ classification: 'AMBIGUA', migrated: false, errorCode: 'CORRUPT_JSON' })
  })

  it('fails before any write when the restricted snapshot cannot be written', async () => {
    insertProviderRow(dbh.sqlite)
    const before = readRawRow(dbh.sqlite)
    await expect(
      migrateChatsyHomeProvider(dbh.db, {
        enabled: true,
        writeSnapshot: () => {
          throw new Error('disk full')
        }
      })
    ).rejects.toThrow('disk full')
    expect(readRawRow(dbh.sqlite)).toEqual(before)
  })

  it('marks legacy sensitive extraHeaders without rewriting them during migration', async () => {
    insertProviderRow(dbh.sqlite, {
      provider_settings: JSON.stringify({
        extraHeaders: { 'X-Auth-Secret': 'SYNTH-CHATSY-LEGACY', 'X-Custom': 'keep' },
        localAi: { engineHint: 'openai_compatible' }
      })
    })
    const report = await migrateChatsyHomeProvider(dbh.db, { enabled: true })
    expect(report).toMatchObject({ classification: 'CUSTOM_OR_REFERENCED', migrated: true })
    const after = readRawRow(dbh.sqlite)!
    const settings = JSON.parse(after.provider_settings!)
    expect(settings.extraHeaders).toEqual({ 'X-Auth-Secret': 'SYNTH-CHATSY-LEGACY', 'X-Custom': 'keep' })
    expect(settings.localAi.needsSecretMigration).toBe(true)
  })
})
