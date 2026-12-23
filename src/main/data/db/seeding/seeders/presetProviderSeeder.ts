import { asc, desc, eq, ne } from 'drizzle-orm'
import { once } from 'es-toolkit'

import type { ProtoProviderConfig } from '@cherrystudio/provider-registry'
import { bundledCatalog } from '@cherrystudio/provider-registry/data'
import { RegistryLoader } from '@cherrystudio/provider-registry/node'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { providerService } from '@data/services/ProviderService'
import { generateOrderKeySequenceBetween } from '@data/services/utils/orderKey'
import { resolveRegistryPaths } from '@data/services/utils/registryDataPaths'
import { describeRegistryLoadFailure } from '@data/services/utils/registryLoadFailure'
import { loggerService } from '@logger'
import { OPENDESIGN_BASE_URL, OPENDESIGN_PROVIDER_ID, OPENDESIGN_PROVIDER_NAME } from '@shared/data/presets/opendesign'
import type { AuthConfig } from '@shared/data/types/provider'

import type { DbType, ISeeder } from '../../types'

const logger = loggerService.withContext('PresetProviderSeeder')
const SEEDER_REVISION = 1
const LEGACY_INVALID_ORDER_KEY = 'zz'

/**
 * Seed rows are DELTA rows: registry-owned connection config
 * (endpointConfigs, defaultChatEndpoint) is NOT persisted —
 * it resolves from the registry at read time (#17096), so registry updates
 * reach existing installs without reconciliation. Only user-editable
 * scaffolding is seeded: identity, display name, and the auth shell below.
 *
 * Per the v2 invariant in `ProviderSettings/utils/provider.ts` ("Azure/Vertex/Bedrock
 * reuse other vendors' endpoint protocols, so authType is the only reliable
 * discriminator"), vendor URL routing for those providers is driven by
 * `authType` (`iam-azure` → AI SDK `createAzure`, `iam-gcp` → Vertex SDK).
 */
function getSeedAuthConfig(providerId: string): AuthConfig | null {
  if (providerId === 'vertexai') {
    return { type: 'iam-gcp', project: '', location: '' }
  }

  if (providerId === 'azure-openai') {
    return { type: 'iam-azure', apiVersion: '' }
  }

  if (providerId === 'aws-bedrock') {
    return { type: 'iam-aws', region: '' }
  }

  return null
}

function toDbRow(p: ProtoProviderConfig) {
  return {
    providerId: p.id,
    presetProviderId: p.presetProviderId ?? p.id,
    name: p.name,
    authConfig: getSeedAuthConfig(p.id)
  }
}

function normalizeBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, '').toLowerCase()
}

function isExistingOpenDesignProvider(row: { providerId: string; name: string; endpointConfigs: unknown }): boolean {
  if (row.providerId === OPENDESIGN_PROVIDER_ID) return false
  if (row.name.trim().toLowerCase() === OPENDESIGN_PROVIDER_NAME.toLowerCase()) return true
  if (!row.endpointConfigs || typeof row.endpointConfigs !== 'object') return false

  return Object.values(row.endpointConfigs as Record<string, unknown>).some((endpoint) => {
    if (!endpoint || typeof endpoint !== 'object') return false
    const baseUrl = (endpoint as { baseUrl?: unknown }).baseUrl
    return typeof baseUrl === 'string' && normalizeBaseUrl(baseUrl) === normalizeBaseUrl(OPENDESIGN_BASE_URL)
  })
}

export class PresetProviderSeeder implements ISeeder {
  readonly name = 'presetProvider'
  readonly description = 'Insert preset provider configurations'

  private _loader?: RegistryLoader

  private getLoader(): RegistryLoader {
    if (!this._loader) {
      this._loader = new RegistryLoader(resolveRegistryPaths(), {
        fallbacks: bundledCatalog,
        onFallback: once(({ file, path, error }) => {
          logger.warn('Using the in-bundle provider registry', { file, path, ...describeRegistryLoadFailure(error) })
        })
      })
    }
    return this._loader
  }

  get version(): string {
    return `${this.getLoader().getProvidersVersion()}:${SEEDER_REVISION}`
  }

  run(db: DbType): void {
    let rawProviders: ProtoProviderConfig[]
    try {
      rawProviders = this.getLoader().loadProviders()
    } catch (error) {
      throw new Error('PresetProviderSeeder: failed to load registry providers', { cause: error })
    }

    const rows = rawProviders.map(toDbRow)

    db.transaction((tx) => {
      const invalidProviders = tx
        .select({ providerId: userProviderTable.providerId })
        .from(userProviderTable)
        .where(eq(userProviderTable.orderKey, LEGACY_INVALID_ORDER_KEY))
        .orderBy(asc(userProviderTable.providerId))
        .all()

      if (invalidProviders.length > 0) {
        const [lastValidProvider] = tx
          .select({ orderKey: userProviderTable.orderKey })
          .from(userProviderTable)
          .where(ne(userProviderTable.orderKey, LEGACY_INVALID_ORDER_KEY))
          .orderBy(desc(userProviderTable.orderKey))
          .limit(1)
          .all()
        const repairedKeys = generateOrderKeySequenceBetween(
          lastValidProvider?.orderKey ?? null,
          null,
          invalidProviders.length
        )

        invalidProviders.forEach((provider, index) => {
          tx.update(userProviderTable)
            .set({ orderKey: repairedKeys[index] })
            .where(eq(userProviderTable.providerId, provider.providerId))
            .run()
        })
        logger.warn('Repaired legacy provider order keys', { count: invalidProviders.length })
      }

      const existingProviderRows = tx
        .select({
          providerId: userProviderTable.providerId,
          name: userProviderTable.name,
          endpointConfigs: userProviderTable.endpointConfigs
        })
        .from(userProviderTable)
        .all()
      const rowsToInsert = existingProviderRows.some(isExistingOpenDesignProvider)
        ? rows.filter((row) => row.providerId !== OPENDESIGN_PROVIDER_ID)
        : rows

      if (rowsToInsert.length > 0) {
        providerService.batchUpsertTx(tx, rowsToInsert)
      }
    })
  }
}
