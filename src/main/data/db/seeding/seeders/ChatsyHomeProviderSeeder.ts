import { eq } from 'drizzle-orm'

import { ENDPOINT_TYPE } from '@cherrystudio/provider-registry'
import { userProviderTable } from '@data/db/schemas/userProvider'
import type { InsertUserProviderRow } from '@data/db/schemas/userProvider'
import { insertWithOrderKey } from '@data/services/utils/orderKey'
import {
  CHATSY_HOME_DEFAULT_BASE_URL,
  CHATSY_HOME_PROVIDER_ID,
  CHATSY_HOME_PROVIDER_NAME
} from '@shared/data/presets/chatsyHome'

import type { DbType, ISeeder } from '../../types'
import { hashObject } from '../hashObject'

type ChatsyHomeProviderRow = Omit<InsertUserProviderRow, 'orderKey'>

function createChatsyHomeProviderRow(): ChatsyHomeProviderRow {
  return {
    providerId: CHATSY_HOME_PROVIDER_ID,
    presetProviderId: null,
    name: CHATSY_HOME_PROVIDER_NAME,
    logoKey: null,
    endpointConfigs: {
      [ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS]: {
        baseUrl: CHATSY_HOME_DEFAULT_BASE_URL
      }
    },
    defaultChatEndpoint: ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
    apiKeys: [],
    authConfig: null,
    providerSettings: null,
    isEnabled: false
  }
}

/**
 * Seed CHATSY HOME once as a user-editable custom OpenAI-compatible provider.
 * Never overwrites user edits (host, port, URL base, auth) on later launches.
 */
export class ChatsyHomeProviderSeeder implements ISeeder {
  readonly name = 'chatsyHomeProvider'
  readonly description = 'Seed the preconfigured CHATSY HOME OpenAI-compatible provider'
  readonly version: string

  constructor() {
    this.version = hashObject({ row: createChatsyHomeProviderRow() })
  }

  run(db: DbType): void {
    db.transaction((tx) => {
      const existing = tx
        .select({ providerId: userProviderTable.providerId })
        .from(userProviderTable)
        .where(eq(userProviderTable.providerId, CHATSY_HOME_PROVIDER_ID))
        .limit(1)
        .all()
      if (existing.length > 0) return

      insertWithOrderKey(tx, userProviderTable, createChatsyHomeProviderRow(), {
        pkColumn: userProviderTable.providerId,
        position: 'first'
      })
    })
  }
}
