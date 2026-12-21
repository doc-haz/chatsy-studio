import { and, eq } from 'drizzle-orm'

import { ENDPOINT_TYPE } from '@cherrystudio/provider-registry'
import { preferenceTable } from '@data/db/schemas/preference'
import { userProviderTable } from '@data/db/schemas/userProvider'
import type { InsertUserProviderRow } from '@data/db/schemas/userProvider'
import { insertWithOrderKey } from '@data/services/utils/orderKey'
import { CHATSY_HOME_PROVIDER_ID } from '@shared/data/presets/chatsyHome'
import { LOCAL_AI_FEATURE_FLAGS } from '@shared/data/types/localAiContract'

import type { DbType, ISeeder } from '../../types'
import { hashObject } from '../hashObject'

type ChatsyHomeProviderRow = Omit<InsertUserProviderRow, 'orderKey'>

// Historical row shape kept only to recognize/opt-in legacy seeding. New
// profiles never execute this seeder and never create this row or its journal.
const LEGACY_CHATSY_HOME_NAME = 'CHATSY HOME'
const LEGACY_CHATSY_HOME_BASE_URL = 'http://localhost:3000/v1'

export function createLegacyChatsyHomeProviderRow(): ChatsyHomeProviderRow {
  return {
    providerId: CHATSY_HOME_PROVIDER_ID,
    presetProviderId: null,
    name: LEGACY_CHATSY_HOME_NAME,
    logoKey: null,
    endpointConfigs: {
      [ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS]: {
        baseUrl: LEGACY_CHATSY_HOME_BASE_URL
      }
    },
    defaultChatEndpoint: ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
    apiKeys: [],
    authConfig: null,
    providerSettings: null,
    isEnabled: true
  }
}

/**
 * Legacy seeder retained only for explicit opt-in and regression tests.
 *
 * - Removed from the active `seederRegistry.ts` list (MISIÓN 022).
 * - Even when invoked directly, it is a no-op unless
 *   `feature.chatsy_home.legacy_seed.enabled === true`.
 * - Never overwrites existing rows; never recreates a provider deleted by the user.
 */
export class ChatsyHomeProviderSeeder implements ISeeder {
  readonly name = 'chatsyHomeProvider'
  readonly description = 'Legacy opt-in CHATSY HOME OpenAI-compatible provider seed (disabled by default)'
  readonly version: string

  constructor() {
    this.version = hashObject({ row: createLegacyChatsyHomeProviderRow() })
  }

  run(db: DbType): void {
    const preference = db
      .select({ value: preferenceTable.value })
      .from(preferenceTable)
      .where(
        and(eq(preferenceTable.scope, 'default'), eq(preferenceTable.key, LOCAL_AI_FEATURE_FLAGS.legacyChatsyHomeSeed))
      )
      .limit(1)
      .all()[0]
    if (preference?.value !== true) return

    db.transaction((tx) => {
      const existing = tx
        .select({ providerId: userProviderTable.providerId })
        .from(userProviderTable)
        .where(eq(userProviderTable.providerId, CHATSY_HOME_PROVIDER_ID))
        .limit(1)
        .all()
      if (existing.length > 0) return

      insertWithOrderKey(tx, userProviderTable, createLegacyChatsyHomeProviderRow(), {
        pkColumn: userProviderTable.providerId,
        position: 'first'
      })
    })
  }
}
