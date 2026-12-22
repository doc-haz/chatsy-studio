/**
 * Provider Service - handles provider CRUD operations
 *
 * Provides business logic for:
 * - Provider CRUD operations
 * - Row to Provider conversion
 */

import { and, asc, eq, inArray, type SQLWrapper } from 'drizzle-orm'
import { v4 as uuidv4 } from 'uuid'

import { application } from '@application'
import { providerLogoFileRefTable } from '@data/db/schemas/fileRelations'
import { userModelTable } from '@data/db/schemas/userModel'
import type { InsertUserProviderRow, UserProviderRow } from '@data/db/schemas/userProvider'
import { type StoredEndpointConfigOverride, userProviderTable } from '@data/db/schemas/userProvider'
import { type SqliteErrorHandlers, withSqliteErrors } from '@data/db/sqliteErrors'
import type { DbType } from '@data/db/types'
import { getDataService, registerDataService } from '@data/services/dataServiceRegistry'
import {
  clearSessionsUsingLocalModelsTx,
  notifyModelsDeleted,
  selectSessionsUsingModelsTx
} from '@data/services/modelDeletionEffects'
import { pinService } from '@data/services/PinService'
import { pluginStorageService } from '@data/services/PluginStorageService'
import type { ProviderDisplayMetadata, ReasoningProviderContext } from '@data/services/ProviderRegistryService'
import { applyMoves, insertManyWithOrderKey, insertWithOrderKey } from '@data/services/utils/orderKey'
import {
  clearSingleFileRefTx,
  getSingleFileRefId,
  type LogoBindInput,
  reconcileLogoSlotTx
} from '@data/services/utils/singleFileRef'
import { loggerService } from '@logger'
import { consumeLocalAiCredentialOriginAuthorization } from '@main/features/localAi/credentialOriginAuthorization'
import {
  collectLocalAiAuthorizedOrigins,
  inspectLocalAiSecretHeaders,
  LocalAiValidationError,
  localAiIsCredentialKeyBoundToOrigin,
  sanitizeProviderSettingsForRenderer,
  validateAuthConfigForLocalAi,
  validateEndpointConfigs,
  validateLocalAiProviderSettings,
  withLocalAiCredentialBinding,
  withLocalAiCredentialBindingMap,
  withLocalAiCredentialBindings
} from '@main/features/localAi/settings'
import {
  decodeProviderApiKeys,
  decodeProviderAuthConfig,
  encodeProviderApiKeys,
  encodeProviderAuthConfig
} from '@main/services/credentials/providerSecrets'
import { DataApiError, DataApiErrorFactory, ErrorCode } from '@shared/data/api/errors'
import type { OrderBatchRequest, OrderRequest } from '@shared/data/api/schemas/_endpointHelpers'
import type { CreateProviderDto, ListProvidersQuery, UpdateProviderDto } from '@shared/data/api/schemas/providers'
import { isManagedCherryProviderId } from '@shared/data/presets/cherryai'
import type { FileEntryId } from '@shared/data/types/file'
import type { EndpointType } from '@shared/data/types/model'
import type {
  ApiKeyEntry,
  AuthConfig,
  AuthType,
  EndpointConfigOverride,
  Provider,
  ProviderSettings
} from '@shared/data/types/provider'
import { DEFAULT_PROVIDER_SETTINGS } from '@shared/data/types/provider'
import { ProviderBillingSchema } from '@shared/data/types/providerBilling'
import { isRedactedApiKeyDisplay, maskApiKey, maskApiKeyForDisplay } from '@shared/utils/api'
import { resolveEndpointDialect } from '@shared/utils/provider'

import { isRetiredProvider } from '../retiredProviders'

const logger = loggerService.withContext('DataApi:ProviderService')

function applyJsonMergePatch(target: unknown, patch: unknown): unknown {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return patch

  const result: Record<string, unknown> =
    target !== null && typeof target === 'object' && !Array.isArray(target)
      ? { ...(target as Record<string, unknown>) }
      : {}

  for (const [key, value] of Object.entries(patch)) {
    if (value == null) {
      delete result[key]
    } else {
      result[key] = applyJsonMergePatch(result[key], value)
    }
  }
  return result
}

type NewUserProviderInput = Omit<InsertUserProviderRow, 'orderKey'>
export const providerAvailabilityColumns = {
  providerId: userProviderTable.providerId,
  presetProviderId: userProviderTable.presetProviderId
}

type ProviderIdentity = Pick<UserProviderRow, keyof typeof providerAvailabilityColumns>

export function isProviderIdentityAvailable(row: ProviderIdentity): boolean {
  return !isRetiredProvider(row.providerId, row.presetProviderId)
}

function getAvailableProviderMetadata(row: ProviderIdentity): ProviderDisplayMetadata | null {
  if (!isProviderIdentityAvailable(row)) return null
  return getDataService('ProviderRegistryService').getProviderDisplayMetadata(row.providerId, row.presetProviderId)
}

function rowToReasoningProviderContext(
  row: Pick<UserProviderRow, 'providerId' | 'presetProviderId' | 'endpointConfigs' | 'defaultChatEndpoint'>,
  metadata: ProviderDisplayMetadata
): ReasoningProviderContext {
  const providerRegistryService = getDataService('ProviderRegistryService')

  return {
    id: row.providerId,
    presetProviderId: row.presetProviderId,
    endpointConfigs:
      providerRegistryService.mergeEndpointConfigs(row.endpointConfigs, row.providerId, row.presetProviderId) ??
      undefined,
    defaultChatEndpoint: row.defaultChatEndpoint ?? metadata.defaultChatEndpoint
  }
}

/**
 * Internal update input. `logo` is NOT part of the PATCH DTO (logo edits go
 * through the `provider.set_logo` IpcApi command); the command orchestrator
 * passes a `LogoBindInput` here after creating the `file_entry`.
 */
export type UpdateProviderInput = UpdateProviderDto & { logo?: LogoBindInput }

/** Safe identity snapshot for the API key selected for one provider request. */
export interface ProviderApiKeySnapshot {
  id: string
  label?: string
  masked: string
}

/**
 * Non-secret result of ProviderService's API-key selection.
 *
 * ProviderService owns stored-key selection only. Provider SDK configuration
 * owns the final serving-credential receipt because a builder may replace this
 * selection with OAuth, IAM, or another provider-level credential.
 */
export type ProviderApiKeySelection =
  | ({ attribution: 'explicit' | 'matched' } & ProviderApiKeySnapshot)
  | { attribution: 'unknown' }

/** The selected API-key value and its safe identity, resolved atomically. */
export interface ResolvedProviderApiKey {
  value: string
  apiKeySelection: ProviderApiKeySelection
}

/**
 * Persisted credential receipts must never retain a raw short key, even
 * though the transient display helper intentionally leaves it recognizable.
 */
function maskApiKeyForSnapshot(key: string): string {
  const masked = maskApiKey(key)
  return masked === key ? '****' : masked
}

function assertManagedCherryProviderPatchAllowed(providerId: string, dto: UpdateProviderDto): void {
  if (!isManagedCherryProviderId(providerId) || Object.keys(dto).length === 0) {
    return
  }

  assertManagedCherryProviderMutationAllowed(providerId, `update provider ${providerId}`)
}

function assertManagedCherryProviderMutationAllowed(providerId: string, operation: string): void {
  if (!isManagedCherryProviderId(providerId)) {
    return
  }

  throw DataApiErrorFactory.invalidOperation(operation, 'managed Cherry provider cannot be modified')
}

function assertValidLocalAiMutation(validate: () => void): void {
  try {
    validate()
  } catch (error) {
    if (error instanceof LocalAiValidationError) {
      throw DataApiErrorFactory.validation({ [error.field]: [error.message] })
    }
    throw error
  }
}

function assertProviderAvailable<T extends ProviderIdentity>(
  row: T | null | undefined,
  providerId: string
): asserts row is T {
  if (!row || !isProviderIdentityAvailable(row)) {
    throw DataApiErrorFactory.notFound('Provider', providerId)
  }
}

export type ApiKeyMutationEntry = Omit<ApiKeyEntry, 'key'> & {
  key?: string
  originAuthorization?: string
}

function collectVaultApiKeyValues(
  tx: Pick<DbType, 'select'>,
  options: { readonly excludeProviderId?: string } = {}
): Set<string> {
  const rows = tx
    .select({ providerId: userProviderTable.providerId, apiKeys: userProviderTable.apiKeys })
    .from(userProviderTable)
    .all()
  const values = new Set<string>()
  for (const row of rows) {
    if (options.excludeProviderId && row.providerId === options.excludeProviderId) continue
    try {
      for (const entry of decodeProviderApiKeys(row.providerId, row.apiKeys)) {
        if (entry.key) values.add(entry.key)
      }
    } catch {
      // Unreadable rows cannot authorize a new origin; fail closed for this scan.
    }
  }
  return values
}

function buildNextLocalAiProviderSettings(input: {
  readonly settings: ProviderSettings | null | undefined
  readonly existingKeys: readonly ApiKeyEntry[]
  readonly nextKeys: readonly ApiKeyEntry[]
  readonly preservedKeyIds: ReadonlySet<string>
  readonly endpointConfigs: Parameters<typeof collectLocalAiAuthorizedOrigins>[0]
  readonly otherVaultKeyValues: ReadonlySet<string>
  readonly authorizedOriginsByKeyId?: ReadonlyMap<string, readonly string[]>
}): ProviderSettings | null | undefined {
  const { settings } = input
  if (!settings?.localAi) return settings
  const existingById = new Map(input.existingKeys.map((entry) => [entry.id, entry]))
  const existingValues = new Set(input.existingKeys.map((entry) => entry.key))
  const previousBindings = settings.localAi.credentialOriginBindings ?? {}
  const currentOrigins = collectLocalAiAuthorizedOrigins(input.endpointConfigs)
  const nextBindings: Record<string, string[]> = {}
  for (const entry of input.nextKeys) {
    const existing = existingById.get(entry.id)
    const preserved = input.preservedKeyIds.has(entry.id) && existing?.key === entry.key
    if (preserved) {
      const origins = new Set(previousBindings[entry.id] ?? [])
      for (const origin of input.authorizedOriginsByKeyId?.get(entry.id) ?? []) origins.add(origin)
      if (origins.size > 0) nextBindings[entry.id] = [...origins].sort()
      continue
    }
    const valueAlreadyInVault = existingValues.has(entry.key) || input.otherVaultKeyValues.has(entry.key)
    if (!valueAlreadyInVault && currentOrigins.length > 0) {
      nextBindings[entry.id] = currentOrigins
    }
  }
  return withLocalAiCredentialBindingMap(settings, nextBindings)
}

function consumeOriginAuthorizationForExistingKey(input: {
  readonly token: string | undefined
  readonly providerId: string
  readonly keyId: string
  readonly secret: string
}): string[] | undefined {
  if (input.token === undefined) return undefined
  const origins = consumeLocalAiCredentialOriginAuthorization(input.token, {
    providerId: input.providerId,
    keyId: input.keyId,
    secret: input.secret
  })
  if (!origins) {
    throw DataApiErrorFactory.validation({
      originAuthorization: ['La autorización de origen no es válida, expiró o ya fue utilizada']
    })
  }
  return origins
}

function toResolvedProviderApiKey(
  value: string,
  attribution: 'explicit' | 'matched',
  entry: ApiKeyEntry
): ResolvedProviderApiKey {
  return {
    value,
    apiKeySelection: {
      attribution,
      id: entry.id,
      ...(entry.label ? { label: entry.label } : {}),
      masked: maskApiKeyForSnapshot(entry.key)
    }
  }
}

function unknownCredential(value: string): ResolvedProviderApiKey {
  return {
    value,
    apiKeySelection: { attribution: 'unknown' }
  }
}

/**
 * Project write-DTO endpoint configs down to the persisted override shape.
 * Registry-owned fields never reach the row: `adapterFamily` survives only for
 * custom (preset-less) providers, where it is a legacy relay routing hint
 * (new-api/gateway) that endpoint-type inference cannot reproduce. Everything
 * else resolves from the registry at read time (#17096).
 */
function projectEndpointConfigOverrides(
  configs: Partial<Record<EndpointType, EndpointConfigOverride>> | null | undefined,
  providerId: string,
  presetProviderId: string | null,
  storedConfigs?: Partial<Record<EndpointType, StoredEndpointConfigOverride>> | null
): Partial<Record<EndpointType, StoredEndpointConfigOverride>> | null {
  if (!configs || Object.keys(configs).length === 0) return null

  // Registry baseline for delta reduction. Renderer PATCHes echo the merged
  // runtime snapshot, so without this every settings edit would re-freeze
  // registry baseUrls into the row and defeat the delta.
  const presetConfigs = getDataService('ProviderRegistryService').getProviderPreset(
    providerId,
    ['endpointConfigs'],
    presetProviderId
  ).endpointConfigs

  const result: Partial<Record<EndpointType, StoredEndpointConfigOverride>> = {}
  for (const [key, config] of Object.entries(configs)) {
    if (!config) continue
    const ep = key as EndpointType
    const presetConfig = presetConfigs?.[ep]
    const override: StoredEndpointConfigOverride = {}
    if (config.baseUrl !== undefined && config.baseUrl !== presetConfig?.baseUrl) override.baseUrl = config.baseUrl
    // Same delta rule per dialect key: a value equal to the registry's is not an override.
    const baselineDialect = resolveEndpointDialect({ endpointConfigs: presetConfigs ?? undefined }, ep)
    const dialect = Object.fromEntries(
      Object.entries(config.dialect ?? {}).filter(
        ([flag, value]) => value !== undefined && value !== baselineDialect[flag as keyof typeof baselineDialect]
      )
    )
    if (Object.keys(dialect).length > 0) override.dialect = dialect
    if (presetProviderId === null && storedConfigs?.[ep]?.adapterFamily !== undefined) {
      override.adapterFamily = storedConfigs[ep].adapterFamily
    }
    // Drop entries fully covered by the registry; keep empty entries for
    // endpoints the registry doesn't declare — key presence marks a
    // user-configured endpoint and feeds the read-time key union.
    if (Object.keys(override).length === 0 && presetConfig) continue
    result[ep] = override
  }
  return Object.keys(result).length > 0 ? result : null
}

/**
 * Convert database row to Provider entity
 */
function rowToRuntimeProvider(
  row: UserProviderRow,
  metadata?: ProviderDisplayMetadata,
  preloadedLogoFileId?: FileEntryId | null
): Provider {
  const providerRegistryService = getDataService('ProviderRegistryService')
  const presetMetadata =
    metadata ?? providerRegistryService.getProviderDisplayMetadata(row.providerId, row.presetProviderId)

  // Process API keys (strip actual key values for security). While the vault is
  // locked, only clear metadata is available; secrets stay sealed at rest.
  // oxlint-disable-next-line no-unused-vars
  const apiKeys = decodeProviderApiKeys(row.providerId, row.apiKeys, true).map(({ key: _key, ...rest }) => rest)

  // Determine auth type (metadata-only shell while locked)
  let authType: AuthType = 'api-key'
  const authConfig = decodeProviderAuthConfig(row.providerId, row.authConfig, true)
  if (authConfig?.type) {
    authType = authConfig.type
  }

  // Merge settings
  const settings: ProviderSettings = {
    ...DEFAULT_PROVIDER_SETTINGS,
    ...row.providerSettings
  }
  // Legacy rows that still hold sensitive custom headers outside the Vault are
  // flagged on read (advisory, no values logged) and blocked from network use
  // until an explicit migration removes them and stores the credential in Vault.
  if (settings.localAi) {
    const { needsSecretMigration } = inspectLocalAiSecretHeaders(settings)
    if (needsSecretMigration) {
      settings.localAi = { ...settings.localAi, needsSecretMigration: true }
    }
  }

  // An uploaded logo's file id lives in the ref table (single source of truth);
  // resolve it main-side so the renderer never reconstructs a disk path. Empty
  // slot → no lookup. A present id is never dangling (the ref row's
  // `file_entry_id` FK is `on delete cascade`), so letting `getUrl` throw
  // surfaces a real invariant break instead of swallowing it.
  const logoFileId =
    preloadedLogoFileId !== undefined
      ? preloadedLogoFileId
      : getSingleFileRefId(providerLogoFileRefTable, row.providerId)

  return {
    id: row.providerId,
    presetProviderId: row.presetProviderId ?? undefined,
    name: row.name,
    // Preset icon key stays on `logo`, an uploaded one on `logoSrc` — mutually exclusive.
    logo: row.logoKey ?? undefined,
    logoSrc: logoFileId ? application.get('FileManager').getUrl(logoFileId) : undefined,
    description: presetMetadata.description,
    websites: presetMetadata.websites,
    availableInEditions: presetMetadata.availableInEditions,
    // Registry-owned connection facts (adapterFamily, modelsApiUrls, the
    // endpoint-type key set) resolve from the CURRENT registry at read time
    // (#17096 — the seeder is insert-only, so the row alone goes stale);
    // the row contributes user-owned baseUrl and dialect overrides. Legacy
    // registry-only fields such as `reasoningFormatType` are stripped first.
    endpointConfigs:
      providerRegistryService.mergeEndpointConfigs(row.endpointConfigs, row.providerId, row.presetProviderId) ??
      undefined,
    defaultChatEndpoint: row.defaultChatEndpoint ?? presetMetadata.defaultChatEndpoint,
    modelListSource: presetMetadata.modelListSource,
    supplementModelsFromRegistry: presetMetadata.supplementModelsFromRegistry,
    authMethods: presetMetadata.authMethods,
    authOptional: presetMetadata.authOptional,
    serverTools: presetMetadata.serverTools ?? [],
    ...(presetMetadata.reportedCostCurrency ? { reportedCostCurrency: presetMetadata.reportedCostCurrency } : {}),
    reportsActualCost: presetMetadata.reportsActualCost ?? false,
    fastMode: presetMetadata.fastMode,
    apiKeys,
    authType,
    settings,
    isEnabled: row.isEnabled
  }
}

/** Internal cache key holding the rotation pointer (id of the key last handed out). */
function rotationCacheKey(providerId: string): string {
  return `settings.provider.${providerId}.last_used_key_id`
}

class ProviderService {
  private rethrowOrderError(error: unknown): never {
    if (
      error instanceof DataApiError &&
      error.code === ErrorCode.NOT_FOUND &&
      error.details?.resource === 'user_provider'
    ) {
      throw DataApiErrorFactory.notFound('Provider', error.details.id)
    }

    throw error
  }

  /**
   * List providers with optional filters
   */
  list(query: ListProvidersQuery): Provider[] {
    const db = application.get('DbService').getDb()

    const conditions: SQLWrapper[] = []

    if (query.enabled !== undefined) {
      conditions.push(eq(userProviderTable.isEnabled, query.enabled))
    }

    const baseQuery = db
      .select({
        provider: userProviderTable,
        logoFileId: providerLogoFileRefTable.fileEntryId
      })
      .from(userProviderTable)
      .leftJoin(providerLogoFileRefTable, eq(providerLogoFileRefTable.sourceId, userProviderTable.providerId))

    const rows =
      conditions.length > 0
        ? baseQuery
            .where(and(...conditions))
            .orderBy(asc(userProviderTable.orderKey))
            .all()
        : baseQuery.orderBy(asc(userProviderTable.orderKey)).all()

    const providers: Provider[] = []
    for (const { provider, logoFileId } of rows) {
      const metadata = getAvailableProviderMetadata(provider)
      if (metadata) providers.push(rowToRuntimeProvider(provider, metadata, logoFileId ?? null))
    }
    return providers
  }

  /** Return matching provider IDs available to desktop callers. */
  listAvailableProviderIds(providerIds?: Iterable<string>): Set<string> {
    const ids = providerIds ? [...new Set(providerIds)] : undefined
    if (ids?.length === 0) return new Set()

    const rows = application
      .get('DbService')
      .getDb()
      .select(providerAvailabilityColumns)
      .from(userProviderTable)
      .where(ids ? inArray(userProviderTable.providerId, ids) : undefined)
      .all()

    return new Set(rows.filter((row) => isProviderIdentityAvailable(row)).map((row) => row.providerId))
  }

  /** Resolve provider registry contexts inside a caller-owned database transaction. */
  getReasoningContextsByProviderIdsTx(
    tx: Pick<DbType, 'select'>,
    providerIds: Iterable<string>
  ): Map<string, ReasoningProviderContext> {
    const ids = [...new Set(providerIds)]
    if (ids.length === 0) return new Map()

    const rows = tx
      .select({
        ...providerAvailabilityColumns,
        endpointConfigs: userProviderTable.endpointConfigs,
        defaultChatEndpoint: userProviderTable.defaultChatEndpoint
      })
      .from(userProviderTable)
      .where(inArray(userProviderTable.providerId, ids))
      .all()
    const contexts = new Map<string, ReasoningProviderContext>()
    for (const row of rows) {
      const metadata = getAvailableProviderMetadata(row)
      if (metadata) contexts.set(row.providerId, rowToReasoningProviderContext(row, metadata))
    }
    return contexts
  }

  /** Check whether a persisted provider is available to desktop callers. */
  isAvailableByProviderId(providerId: string): boolean {
    const [row] = application
      .get('DbService')
      .getDb()
      .select(providerAvailabilityColumns)
      .from(userProviderTable)
      .where(eq(userProviderTable.providerId, providerId))
      .limit(1)
      .all()

    return row !== undefined && isProviderIdentityAvailable(row)
  }

  /** Assert that a persisted provider is available to desktop callers. */
  assertAvailable(providerId: string): void {
    const [row] = application
      .get('DbService')
      .getDb()
      .select(providerAvailabilityColumns)
      .from(userProviderTable)
      .where(eq(userProviderTable.providerId, providerId))
      .limit(1)
      .all()

    assertProviderAvailable(row, providerId)
  }

  /**
   * Get a provider by its provider ID
   */
  getByProviderId(providerId: string): Provider {
    const db = application.get('DbService').getDb()
    const [result] = db
      .select({
        provider: userProviderTable,
        logoFileId: providerLogoFileRefTable.fileEntryId
      })
      .from(userProviderTable)
      .leftJoin(providerLogoFileRefTable, eq(providerLogoFileRefTable.sourceId, userProviderTable.providerId))
      .where(eq(userProviderTable.providerId, providerId))
      .limit(1)
      .all()

    assertProviderAvailable(result?.provider, providerId)

    return rowToRuntimeProvider(result.provider, undefined, result.logoFileId ?? null)
  }

  /**
   * Create a new provider
   */
  create(dto: CreateProviderDto): Provider {
    if (dto.providerSettings?.billing) ProviderBillingSchema.parse(dto.providerSettings.billing)
    if (isRetiredProvider(dto.providerId, dto.presetProviderId)) {
      throw DataApiErrorFactory.invalidOperation(`create provider ${dto.providerId}`, 'provider is retired')
    }
    assertManagedCherryProviderMutationAllowed(dto.providerId, `create provider ${dto.providerId}`)
    assertValidLocalAiMutation(() => {
      validateEndpointConfigs(dto.endpointConfigs)
      validateLocalAiProviderSettings(dto.providerSettings)
      if (dto.providerSettings?.localAi) {
        validateAuthConfigForLocalAi(dto.authConfig)
      }
    })

    const sanitizedProviderSettings = sanitizeProviderSettingsForRenderer(dto.providerSettings)
    const endpointConfigs = projectEndpointConfigOverrides(
      dto.endpointConfigs,
      dto.providerId,
      dto.presetProviderId ?? null
    )
    const presetMetadata = getDataService('ProviderRegistryService').getProviderDisplayMetadata(
      dto.providerId,
      dto.presetProviderId ?? null
    )
    const defaultChatEndpoint =
      dto.defaultChatEndpoint !== presetMetadata.defaultChatEndpoint ? (dto.defaultChatEndpoint ?? null) : null

    const row = withSqliteErrors(
      () =>
        application.get('DbService').withWriteTx((tx) => {
          const logoCols = reconcileLogoSlotTx(tx, providerLogoFileRefTable, dto.providerId, dto.logo) ?? {
            logoKey: null
          }
          const vaultKeyValues =
            sanitizedProviderSettings?.localAi && dto.apiKeys && dto.apiKeys.length > 0
              ? collectVaultApiKeyValues(tx)
              : new Set<string>()
          const seenValues = new Set<string>()
          const bindableKeys = dto.apiKeys?.filter((entry) => {
            const key = entry.key.trim()
            if (!key || vaultKeyValues.has(key) || seenValues.has(key)) return false
            seenValues.add(key)
            return true
          })
          const values: NewUserProviderInput = {
            providerId: dto.providerId,
            presetProviderId: dto.presetProviderId ?? null,
            name: dto.name,
            logoKey: logoCols.logoKey,
            endpointConfigs,
            defaultChatEndpoint,
            apiKeys: encodeProviderApiKeys(dto.providerId, dto.apiKeys ?? []),
            authConfig: encodeProviderAuthConfig(dto.providerId, dto.authConfig ?? null),
            providerSettings:
              withLocalAiCredentialBindings(sanitizedProviderSettings, bindableKeys, dto.endpointConfigs) ?? null,
            isEnabled: false
          }
          return insertWithOrderKey(tx, userProviderTable, values, {
            pkColumn: userProviderTable.providerId,
            position: 'first'
          }) as UserProviderRow
        }),
      {
        unique: () => DataApiErrorFactory.conflict(`Provider '${dto.providerId}' already exists`, 'Provider')
      } satisfies SqliteErrorHandlers
    )

    logger.info('Created provider', { providerId: dto.providerId })

    return rowToRuntimeProvider(row)
  }

  /**
   * Update an existing provider. Enabling or disabling does not change
   * `orderKey`; callers that want a new position must use `move` / `reorder`.
   */
  update(providerId: string, dto: UpdateProviderInput): Provider {
    assertManagedCherryProviderPatchAllowed(providerId, dto)

    // Read + merge + write the providerSettings JSON in ONE serialized write
    // transaction. A bare read-then-update would let two concurrent PATCHes both
    // read the same old providerSettings and have the later write clobber the
    // other's keys (lost update); withWriteTx serializes them so each merges on
    // the latest row value.
    const row = application.get('DbService').withWriteTx((tx) => {
      // Read the raw row's providerSettings, not the merged entity. PATCH
      // semantics require merging with the stored partial, not with runtime
      // defaults — otherwise DEFAULT_PROVIDER_SETTINGS would be persisted
      // into the row and break the "row stores only overrides" contract.
      const [current] = tx
        .select({
          ...providerAvailabilityColumns,
          endpointConfigs: userProviderTable.endpointConfigs,
          authConfig: userProviderTable.authConfig,
          providerSettings: userProviderTable.providerSettings
        })
        .from(userProviderTable)
        .where(eq(userProviderTable.providerId, providerId))
        .limit(1)
        .all()

      assertProviderAvailable(current, providerId)

      const updates: Partial<InsertUserProviderRow> = {}

      if (dto.name !== undefined) updates.name = dto.name
      // DB-only logo reconcile: replace the slot's file_ref + set the logo key.
      const logoCols = reconcileLogoSlotTx(tx, providerLogoFileRefTable, providerId, dto.logo)
      if (logoCols) {
        updates.logoKey = logoCols.logoKey
      }
      // PATCH replaces endpointConfigs wholesale; only the user-owned override
      // shape is persisted — registry-owned fields resolve at read time.
      if (dto.endpointConfigs !== undefined) {
        updates.endpointConfigs = projectEndpointConfigOverrides(
          dto.endpointConfigs,
          providerId,
          current.presetProviderId,
          current.endpointConfigs
        )
      }
      if (dto.authConfig !== undefined) updates.authConfig = encodeProviderAuthConfig(providerId, dto.authConfig)
      const presetMetadata =
        dto.defaultChatEndpoint !== undefined
          ? getDataService('ProviderRegistryService').getProviderDisplayMetadata(providerId, current.presetProviderId)
          : undefined
      // A renderer may echo the merged runtime value while editing an unrelated
      // field. Drop a baseline-equal endpoint instead of freezing that registry
      // default into the row.
      if (dto.defaultChatEndpoint !== undefined) {
        updates.defaultChatEndpoint =
          dto.defaultChatEndpoint === presetMetadata?.defaultChatEndpoint ? null : dto.defaultChatEndpoint
      }
      if (dto.endpointConfigs !== undefined) {
        assertValidLocalAiMutation(() => validateEndpointConfigs(dto.endpointConfigs))
      }
      if (dto.providerSettings !== undefined) {
        const sanitizedPatch = sanitizeProviderSettingsForRenderer(dto.providerSettings)
        updates.providerSettings = applyJsonMergePatch(
          current.providerSettings,
          sanitizedPatch
        ) as Partial<ProviderSettings>
        if (updates.providerSettings?.billing) ProviderBillingSchema.parse(updates.providerSettings.billing)
      }
      const effectiveSettings = dto.providerSettings !== undefined ? updates.providerSettings : current.providerSettings
      assertValidLocalAiMutation(() => {
        validateLocalAiProviderSettings(effectiveSettings)
        if (effectiveSettings?.localAi) {
          const effectiveAuthConfig =
            dto.authConfig !== undefined
              ? dto.authConfig
              : decodeProviderAuthConfig(providerId, current.authConfig, true)
          validateAuthConfigForLocalAi(effectiveAuthConfig)
        }
      })
      if (updates.providerSettings?.localAi) {
        // Validation above only passes when no sensitive headers remain.
        // Keep or set the advisory marker based on the effective rows so an
        // explicit cleanup/migration clears it without rewriting header values
        // silently.
        const { needsSecretMigration } = inspectLocalAiSecretHeaders(updates.providerSettings)
        const nextLocalAi = { ...updates.providerSettings.localAi }
        if (needsSecretMigration) {
          nextLocalAi.needsSecretMigration = true
        } else {
          delete nextLocalAi.needsSecretMigration
        }
        updates.providerSettings = { ...updates.providerSettings, localAi: nextLocalAi }
      }

      if (dto.isEnabled !== undefined) updates.isEnabled = dto.isEnabled

      const [updated] = tx
        .update(userProviderTable)
        .set(updates)
        .where(eq(userProviderTable.providerId, providerId))
        .returning()
        .all()

      if (!updated) {
        throw DataApiErrorFactory.notFound('Provider', providerId)
      }
      return updated
    })

    logger.info('Updated provider', { providerId, changes: Object.keys(dto) })

    return rowToRuntimeProvider(row)
  }

  /**
   * Batch insert providers (used by PresetProviderSeeder for preset seeding).
   * Insert-only — existing providers are filtered out before order keys are assigned.
   * All user-customizable fields are preserved.
   */
  batchUpsert(providers: NewUserProviderInput[]): void {
    if (providers.length === 0) return

    const db = application.get('DbService').getDb()
    const insertedCount = db.transaction((tx) => this.batchUpsertTx(tx, providers))

    logger.info('Batch upserted providers', { insertedCount })
  }

  batchUpsertTx(tx: Pick<DbType, 'select' | 'insert'>, providers: NewUserProviderInput[]): number {
    const existing = tx
      .select({ providerId: userProviderTable.providerId, apiKeys: userProviderTable.apiKeys })
      .from(userProviderTable)
      .all()
    const existingIds = new Set(existing.map((row) => row.providerId))
    const newProviders = providers.filter((provider) => !existingIds.has(provider.providerId))

    if (newProviders.length === 0) return 0

    // Import path: validate the same LOCAL AI constraints as create/update
    // before inserting any row.
    for (const provider of newProviders) {
      const settings = provider.providerSettings
      if (!settings?.localAi) continue
      assertValidLocalAiMutation(() => {
        validateEndpointConfigs(provider.endpointConfigs)
        validateLocalAiProviderSettings(settings)
        validateAuthConfigForLocalAi(provider.authConfig ?? null)
      })
    }

    const needsVaultScan = newProviders.some(
      (provider) => provider.providerSettings?.localAi && (provider.apiKeys?.length ?? 0) > 0
    )
    const vaultKeyValues = new Set<string>()
    if (needsVaultScan) {
      for (const row of existing) {
        try {
          for (const entry of decodeProviderApiKeys(row.providerId, row.apiKeys)) {
            if (entry.key) vaultKeyValues.add(entry.key)
          }
        } catch {
          // Unreadable rows cannot authorize a new origin; fail closed for this scan.
        }
      }
    }

    const preparedProviders = newProviders.map((provider) => {
      let bindableKeys = provider.apiKeys
      if (provider.providerSettings?.localAi && provider.apiKeys) {
        bindableKeys = provider.apiKeys.filter((entry) => {
          const key = entry.key.trim()
          if (!key || vaultKeyValues.has(key)) return false
          vaultKeyValues.add(key)
          return true
        })
      }
      return {
        ...provider,
        apiKeys: provider.apiKeys ? encodeProviderApiKeys(provider.providerId, provider.apiKeys) : provider.apiKeys,
        authConfig:
          provider.authConfig !== undefined
            ? encodeProviderAuthConfig(provider.providerId, provider.authConfig)
            : provider.authConfig,
        providerSettings: withLocalAiCredentialBindings(
          provider.providerSettings,
          bindableKeys,
          provider.endpointConfigs
        )
      }
    })
    insertManyWithOrderKey(tx, userProviderTable, preparedProviders, {
      pkColumn: userProviderTable.providerId
    })
    return newProviders.length
  }

  /**
   * Select an API-key candidate and capture its identity atomically. The
   * provider config builder decides whether this value or provider-level auth
   * actually serves the request. An explicit override is never rotated, but is
   * matched back to a stored key when possible.
   */
  resolveApiKey(
    providerId: string,
    override?: string,
    options: { readonly requiredOrigin?: string } = {}
  ): ResolvedProviderApiKey {
    const db = application.get('DbService').getDb()
    const [row] = db.select().from(userProviderTable).where(eq(userProviderTable.providerId, providerId)).limit(1).all()

    assertProviderAvailable(row, providerId)

    const allKeys = decodeProviderApiKeys(providerId, row.apiKeys)
    const isBoundToOrigin = (entry: ApiKeyEntry): boolean =>
      !options.requiredOrigin ||
      localAiIsCredentialKeyBoundToOrigin(row.providerSettings, entry.id, options.requiredOrigin)
    if (override !== undefined) {
      const matched = allKeys.find((entry) => entry.key === override)
      if (matched) {
        return isBoundToOrigin(matched) ? toResolvedProviderApiKey(override, 'matched', matched) : unknownCredential('')
      }
      return unknownCredential(override)
    }

    const enabledKeys = allKeys.filter((k) => k.isEnabled && isBoundToOrigin(k))

    if (enabledKeys.length === 0) {
      return unknownCredential('')
    }

    if (enabledKeys.length === 1) {
      return toResolvedProviderApiKey(enabledKeys[0].key, 'explicit', enabledKeys[0])
    }

    // Round-robin using CacheService
    const cache = application.get('CacheService')
    const cacheKey = rotationCacheKey(providerId)
    const lastUsedKeyId = cache.get<string>(cacheKey)

    if (!lastUsedKeyId) {
      cache.set(cacheKey, enabledKeys[0].id)
      return toResolvedProviderApiKey(enabledKeys[0].key, 'explicit', enabledKeys[0])
    }

    const currentIndex = enabledKeys.findIndex((k) => k.id === lastUsedKeyId)
    const nextIndex = (currentIndex + 1) % enabledKeys.length
    const nextKey = enabledKeys[nextIndex]
    cache.set(cacheKey, nextKey.id)

    return toResolvedProviderApiKey(nextKey.key, 'explicit', nextKey)
  }

  /**
   * Compatibility wrapper for consumers that only need the credential value.
   * Billing-aware callers should use {@link resolveApiKey}.
   */
  getRotatedApiKey(providerId: string): string {
    return this.resolveApiKey(providerId).value
  }

  /**
   * Get API keys for a provider.
   *
   * Pass `{ enabled: true }` to filter to enabled keys only (e.g. health check
   * iteration, rotation consumers); omit it to get all keys (settings management
   * UI that needs to preserve disabled entries).
   */
  getApiKeys(providerId: string, options: { enabled?: boolean } = {}): ApiKeyEntry[] {
    const db = application.get('DbService').getDb()
    const [row] = db.select().from(userProviderTable).where(eq(userProviderTable.providerId, providerId)).limit(1).all()

    assertProviderAvailable(row, providerId)

    const apiKeys = decodeProviderApiKeys(providerId, row.apiKeys)
    return options.enabled ? apiKeys.filter((k) => k.isEnabled) : apiKeys
  }

  /**
   * Get full auth config (includes sensitive credentials).
   */
  getAuthConfig(providerId: string): AuthConfig | null {
    const db = application.get('DbService').getDb()
    const [row] = db.select().from(userProviderTable).where(eq(userProviderTable.providerId, providerId)).limit(1).all()

    assertProviderAvailable(row, providerId)

    return decodeProviderAuthConfig(providerId, row.authConfig)
  }

  /**
   * Add an API key to a provider. Skips if the key value already exists.
   * Returns the updated Provider.
   */
  addApiKey(providerId: string, key: string, label?: string): Provider {
    assertManagedCherryProviderMutationAllowed(providerId, `add API key to provider ${providerId}`)

    const keyValue = key.trim()
    if (!keyValue) {
      throw DataApiErrorFactory.validation({ key: ['API key cannot be empty'] })
    }
    const { provider, added } = application.get('DbService').withWriteTx((tx) => {
      const [row] = tx
        .select()
        .from(userProviderTable)
        .where(eq(userProviderTable.providerId, providerId))
        .limit(1)
        .all()

      assertProviderAvailable(row, providerId)

      const existingKeys = decodeProviderApiKeys(providerId, row.apiKeys)

      // Resending an existing value (including its redacted display form) must
      // never refresh or widen its main-owned origin binding.
      if (existingKeys.some((k) => k.key === keyValue || maskApiKeyForDisplay(k.key) === keyValue)) {
        return { provider: rowToRuntimeProvider(row), added: false }
      }
      if (isRedactedApiKeyDisplay(keyValue)) {
        throw DataApiErrorFactory.validation({ key: ['API key cannot be empty'] })
      }

      const newEntry = {
        id: uuidv4(),
        key: keyValue,
        ...(label ? { label } : {}),
        isEnabled: true
      }

      const updatedKeys = [...existingKeys, newEntry]
      const nextProviderSettings = row.providerSettings?.localAi
        ? buildNextLocalAiProviderSettings({
            settings: row.providerSettings,
            existingKeys,
            nextKeys: updatedKeys,
            preservedKeyIds: new Set(existingKeys.map((entry) => entry.id)),
            endpointConfigs: row.endpointConfigs,
            otherVaultKeyValues: collectVaultApiKeyValues(tx, { excludeProviderId: providerId })
          })
        : row.providerSettings

      const [updated] = tx
        .update(userProviderTable)
        .set({
          apiKeys: encodeProviderApiKeys(providerId, updatedKeys),
          ...(row.providerSettings?.localAi ? { providerSettings: nextProviderSettings } : {})
        })
        .where(eq(userProviderTable.providerId, providerId))
        .returning()
        .all()

      return { provider: rowToRuntimeProvider(updated), added: true }
    })

    if (added) {
      logger.info('Added API key to provider', { providerId })
    } else {
      logger.info('API key already exists, skipping', { providerId })
    }

    return provider
  }

  /**
   * Replace the full API key list via the dedicated API-key resource.
   */
  replaceApiKeys(providerId: string, apiKeys: ApiKeyMutationEntry[]): Provider {
    assertManagedCherryProviderMutationAllowed(providerId, `replace API keys for provider ${providerId}`)

    const provider = application.get('DbService').withWriteTx((tx) => {
      const [current] = tx
        .select()
        .from(userProviderTable)
        .where(eq(userProviderTable.providerId, providerId))
        .limit(1)
        .all()

      assertProviderAvailable(current, providerId)

      const existingKeys = decodeProviderApiKeys(providerId, current.apiKeys)
      const existingById = new Map(existingKeys.map((entry) => [entry.id, entry]))
      const hasLocalAiSettings = Boolean(current.providerSettings?.localAi)
      const otherVaultKeyValues = hasLocalAiSettings
        ? collectVaultApiKeyValues(tx, { excludeProviderId: providerId })
        : new Set<string>()
      const seenKeys = new Set<string>()
      const seenIds = new Set<string>()
      const preservedKeyIds = new Set<string>()
      const authorizedOriginsByKeyId = new Map<string, string[]>()
      const normalizedApiKeys: ApiKeyEntry[] = []

      for (const input of apiKeys) {
        if (seenIds.has(input.id)) {
          throw DataApiErrorFactory.conflict('API key id already exists', 'API key')
        }
        seenIds.add(input.id)

        const existing = existingById.get(input.id)
        const trimmedKey = input.key !== undefined ? input.key.trim() : undefined
        if (input.key !== undefined && !trimmedKey) {
          throw DataApiErrorFactory.validation({ key: ['API key cannot be empty'] })
        }

        let keyValue: string
        let preserved = false
        if (
          existing &&
          (trimmedKey === undefined || trimmedKey === existing.key || trimmedKey === maskApiKeyForDisplay(existing.key))
        ) {
          keyValue = existing.key
          preserved = true
        } else {
          if (trimmedKey === undefined) {
            throw DataApiErrorFactory.validation({ key: ['API key cannot be empty'] })
          }
          if (isRedactedApiKeyDisplay(trimmedKey)) {
            throw DataApiErrorFactory.validation({ key: ['API key cannot be empty'] })
          }
          for (const other of existingKeys) {
            if (other.id === input.id) continue
            if (trimmedKey === other.key || trimmedKey === maskApiKeyForDisplay(other.key)) {
              throw DataApiErrorFactory.conflict('API key already exists', 'API key')
            }
          }
          keyValue = trimmedKey
        }

        if (seenKeys.has(keyValue)) {
          throw DataApiErrorFactory.conflict('API key already exists', 'API key')
        }
        seenKeys.add(keyValue)

        if (preserved) {
          preservedKeyIds.add(input.id)
          if (input.originAuthorization !== undefined && hasLocalAiSettings) {
            const origins = consumeOriginAuthorizationForExistingKey({
              token: input.originAuthorization,
              providerId,
              keyId: input.id,
              secret: keyValue
            })
            if (origins) authorizedOriginsByKeyId.set(input.id, origins)
          }
        } else if (input.originAuthorization !== undefined && hasLocalAiSettings) {
          throw DataApiErrorFactory.validation({
            originAuthorization: ['La autorización de origen no es válida, expiró o ya fue utilizada']
          })
        }

        normalizedApiKeys.push({
          id: input.id,
          key: keyValue,
          ...(input.label ? { label: input.label } : {}),
          isEnabled: input.isEnabled
        })
      }

      const nextProviderSettings = hasLocalAiSettings
        ? buildNextLocalAiProviderSettings({
            settings: current.providerSettings,
            existingKeys,
            nextKeys: normalizedApiKeys,
            preservedKeyIds,
            endpointConfigs: current.endpointConfigs,
            otherVaultKeyValues,
            authorizedOriginsByKeyId
          })
        : current.providerSettings
      const [row] = tx
        .update(userProviderTable)
        .set({
          apiKeys: encodeProviderApiKeys(providerId, normalizedApiKeys),
          ...(hasLocalAiSettings ? { providerSettings: nextProviderSettings } : {})
        })
        .where(eq(userProviderTable.providerId, providerId))
        .returning()
        .all()

      if (!row) {
        throw DataApiErrorFactory.notFound('Provider', providerId)
      }

      return rowToRuntimeProvider(row)
    })

    logger.info('Replaced provider API keys', { providerId, count: apiKeys.length })

    return provider
  }

  /**
   * Update a single API key entry by key ID.
   */
  updateApiKey(
    providerId: string,
    keyId: string,
    updates: {
      key?: string
      label?: string
      isEnabled?: boolean
      originAuthorization?: string
    }
  ): Provider {
    assertManagedCherryProviderMutationAllowed(providerId, `update API key for provider ${providerId}`)

    const provider = application.get('DbService').withWriteTx((tx) => {
      const [row] = tx
        .select()
        .from(userProviderTable)
        .where(eq(userProviderTable.providerId, providerId))
        .limit(1)
        .all()

      assertProviderAvailable(row, providerId)

      const existingKeys = decodeProviderApiKeys(providerId, row.apiKeys)
      const keyIndex = existingKeys.findIndex((entry) => entry.id === keyId)

      if (keyIndex === -1) {
        throw DataApiErrorFactory.notFound('API key', keyId)
      }

      const existingEntry = existingKeys[keyIndex]
      const providedKey = updates.key !== undefined ? updates.key.trim() : undefined
      if (updates.key !== undefined && !providedKey) {
        throw DataApiErrorFactory.validation({ key: ['API key cannot be empty'] })
      }

      const isResubmittedExisting =
        providedKey !== undefined &&
        (providedKey === existingEntry.key || providedKey === maskApiKeyForDisplay(existingEntry.key))
      const rotatesKey = providedKey !== undefined && !isResubmittedExisting
      if (rotatesKey && isRedactedApiKeyDisplay(providedKey)) {
        throw DataApiErrorFactory.validation({ key: ['API key cannot be empty'] })
      }
      if (
        rotatesKey &&
        existingKeys.some(
          (entry, index) =>
            index !== keyIndex && (entry.key === providedKey || maskApiKeyForDisplay(entry.key) === providedKey)
        )
      ) {
        throw DataApiErrorFactory.conflict('API key already exists', 'API key')
      }

      const hasLocalAiSettings = Boolean(row.providerSettings?.localAi)
      const authorizedOriginsByKeyId = new Map<string, string[]>()
      if (updates.originAuthorization !== undefined && hasLocalAiSettings) {
        if (rotatesKey) {
          throw DataApiErrorFactory.validation({
            originAuthorization: ['La autorización de origen no es válida, expiró o ya fue utilizada']
          })
        }
        const origins = consumeOriginAuthorizationForExistingKey({
          token: updates.originAuthorization,
          providerId,
          keyId,
          secret: existingEntry.key
        })
        if (origins) authorizedOriginsByKeyId.set(keyId, origins)
      }

      const updatedKeys = existingKeys.map((entry, index) => {
        if (index !== keyIndex) {
          return entry
        }

        const updatedEntry = {
          ...entry,
          ...(updates.isEnabled !== undefined ? { isEnabled: updates.isEnabled } : {}),
          ...(rotatesKey ? { key: providedKey } : {})
        }

        if (updates.label !== undefined) {
          if (updates.label) {
            updatedEntry.label = updates.label
          } else {
            delete updatedEntry.label
          }
        }

        return updatedEntry
      })

      const preservedKeyIds = new Set(existingKeys.filter((entry) => entry.id !== keyId).map((entry) => entry.id))
      if (!rotatesKey) preservedKeyIds.add(keyId)
      const nextProviderSettings = hasLocalAiSettings
        ? buildNextLocalAiProviderSettings({
            settings: row.providerSettings,
            existingKeys,
            nextKeys: updatedKeys,
            preservedKeyIds,
            endpointConfigs: row.endpointConfigs,
            otherVaultKeyValues: rotatesKey
              ? collectVaultApiKeyValues(tx, { excludeProviderId: providerId })
              : new Set<string>(),
            authorizedOriginsByKeyId
          })
        : row.providerSettings
      const [updated] = tx
        .update(userProviderTable)
        .set({
          apiKeys: encodeProviderApiKeys(providerId, updatedKeys),
          ...(hasLocalAiSettings ? { providerSettings: nextProviderSettings } : {})
        })
        .where(eq(userProviderTable.providerId, providerId))
        .returning()
        .all()

      return rowToRuntimeProvider(updated)
    })

    logger.info('Updated API key', { providerId, keyId, changes: Object.keys(updates) })

    return provider
  }

  /**
   * Delete an API key by key ID and return updated provider.
   */
  deleteApiKey(providerId: string, keyId: string): Provider {
    assertManagedCherryProviderMutationAllowed(providerId, `delete API key from provider ${providerId}`)

    const provider = application.get('DbService').withWriteTx((tx) => {
      const [row] = tx
        .select()
        .from(userProviderTable)
        .where(eq(userProviderTable.providerId, providerId))
        .limit(1)
        .all()

      assertProviderAvailable(row, providerId)

      const existingKeys = decodeProviderApiKeys(providerId, row.apiKeys)
      const updatedKeys = existingKeys.filter((entry) => entry.id !== keyId)

      if (updatedKeys.length === existingKeys.length) {
        throw DataApiErrorFactory.notFound('API key', keyId)
      }

      const [updated] = tx
        .update(userProviderTable)
        .set({
          apiKeys: encodeProviderApiKeys(providerId, updatedKeys),
          ...(row.providerSettings?.localAi
            ? { providerSettings: withLocalAiCredentialBinding(row.providerSettings, keyId, undefined) }
            : {})
        })
        .where(eq(userProviderTable.providerId, providerId))
        .returning()
        .all()

      return rowToRuntimeProvider(updated)
    })

    logger.info('Deleted API key from provider', { providerId, keyId })

    return provider
  }

  /**
   * Delete a provider. Canonical preset providers (where providerId === presetProviderId)
   * cannot be deleted. User-created providers that inherit from a preset can be deleted.
   */
  delete(providerId: string): void {
    assertManagedCherryProviderMutationAllowed(providerId, `delete provider ${providerId}`)

    const providerModelIds: string[] = []
    let affectedSessionIds: string[] = []
    const deletedModelCount = application.get('DbService').withWriteTx((tx) => {
      const [provider] = tx
        .select(providerAvailabilityColumns)
        .from(userProviderTable)
        .where(eq(userProviderTable.providerId, providerId))
        .limit(1)
        .all()

      assertProviderAvailable(provider, providerId)

      // Block deletion of canonical preset rows. `presetProviderId === providerId`
      // covers presets that group under themselves; the registry check also
      // covers presets that group under a different preset (e.g. zai → zhipu,
      // minimax-global → minimax) whose presetProviderId no longer equals their id.
      const providerRegistryService = getDataService('ProviderRegistryService')
      if (
        (provider.presetProviderId && provider.presetProviderId === providerId) ||
        (provider.presetProviderId !== null && providerRegistryService.isRegistryProvider(providerId))
      ) {
        throw DataApiErrorFactory.invalidOperation(`Cannot delete preset provider '${providerId}'`)
      }

      const models = tx
        .select({ id: userModelTable.id })
        .from(userModelTable)
        .where(eq(userModelTable.providerId, providerId))
        .all()

      providerModelIds.push(...models.map((model) => model.id))
      pinService.purgeForEntitiesTx(tx, 'model', providerModelIds)
      pluginStorageService.purgeForEntitiesTx(tx, 'model', providerModelIds)
      // Read affected session overrides before the provider-row delete: the FK
      // cascade clears agent_session.model (via user_model) inside this same tx.
      affectedSessionIds = [
        ...selectSessionsUsingModelsTx(tx, providerModelIds),
        ...clearSessionsUsingLocalModelsTx(tx, providerModelIds)
      ]

      // DB-only: drop the logo slot's ref (the file is preserved per the
      // file layer's policy). The FK cascade would also clear it on row delete;
      // the explicit clear keeps the intent local to this flow.
      clearSingleFileRefTx(tx, providerLogoFileRefTable, providerId)

      const deleted = tx
        .delete(userProviderTable)
        .where(eq(userProviderTable.providerId, providerId))
        .returning({ providerId: userProviderTable.providerId })
        .all()

      if (deleted.length === 0) {
        throw DataApiErrorFactory.notFound('Provider', providerId)
      }

      return models.length
    })

    if (deletedModelCount > 0) pinService.notifyPurged()
    notifyModelsDeleted(providerModelIds, affectedSessionIds)

    logger.info('Deleted provider', { providerId })
  }

  move(providerId: string, anchor: OrderRequest): void {
    assertManagedCherryProviderMutationAllowed(providerId, `move provider ${providerId}`)
    this.assertAvailable(providerId)

    const db = application.get('DbService').getDb()

    try {
      db.transaction((tx) => {
        applyMoves(tx, userProviderTable, [{ id: providerId, anchor }], {
          pkColumn: userProviderTable.providerId
        })
      })
    } catch (error) {
      this.rethrowOrderError(error)
    }
    logger.info('Moved provider', { providerId, anchor })
  }

  reorder(moves: OrderBatchRequest['moves']): void {
    for (const move of moves) {
      assertManagedCherryProviderMutationAllowed(move.id, `move provider ${move.id}`)
      this.assertAvailable(move.id)
    }

    const db = application.get('DbService').getDb()

    try {
      db.transaction((tx) => {
        applyMoves(tx, userProviderTable, moves, {
          pkColumn: userProviderTable.providerId
        })
      })
    } catch (error) {
      this.rethrowOrderError(error)
    }
    logger.info('Reordered providers', { count: moves.length })
  }
}

export const providerService = new ProviderService()

registerDataService('ProviderService', providerService)
