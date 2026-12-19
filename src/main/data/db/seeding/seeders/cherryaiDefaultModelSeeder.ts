import { and, eq, inArray } from 'drizzle-orm'

import { agentTable } from '@data/db/schemas/agent'
import { assistantTable } from '@data/db/schemas/assistant'
import { preferenceTable } from '@data/db/schemas/preference'
import { CHERRYAI_DEFAULT_UNIQUE_MODEL_ID } from '@shared/data/presets/cherryai'

import type { DbType, ISeeder } from '../../types'
import { hashObject } from '../hashObject'

const SEEDER_REVISION = 3
const DEFAULT_MODEL_PREFERENCE_SCOPE = 'default' as const

export const DEFAULT_MODEL_PREFERENCE_KEYS = [
  'chat.default_model_id',
  'feature.quick_assistant.model_id',
  'feature.translate.model_id',
  'feature.reasoning.model_id',
  'feature.code.model_id',
  'feature.vision.model_id',
  'feature.embedding.model_id',
  'feature.paintings.default_model_id'
] as const

/**
 * Retire the inherited CherryAI default-model dependency.
 *
 * Existing optional CherryAI provider/model rows stay untouched; only the
 * stock legacy default selection (`cherryai::qwen`) is cleared so users can
 * choose CHATSY HOME or any other provider explicitly. Any other stored value
 * is treated as a deliberate user choice and preserved.
 */
export class CherryAiDefaultModelSeeder implements ISeeder {
  readonly name = 'cherryaiDefaultModel'
  readonly description = 'Retire legacy CherryAI default model selections without touching optional providers'
  readonly version = hashObject({
    revision: SEEDER_REVISION,
    legacyDefault: CHERRYAI_DEFAULT_UNIQUE_MODEL_ID,
    preferenceKeys: DEFAULT_MODEL_PREFERENCE_KEYS
  })

  run(db: DbType): void {
    db.transaction((tx) => {
      const preferenceRows = tx
        .select({ key: preferenceTable.key, value: preferenceTable.value })
        .from(preferenceTable)
        .where(
          and(
            eq(preferenceTable.scope, DEFAULT_MODEL_PREFERENCE_SCOPE),
            inArray(preferenceTable.key, [...DEFAULT_MODEL_PREFERENCE_KEYS])
          )
        )
        .all()

      for (const row of preferenceRows) {
        if (row.value !== CHERRYAI_DEFAULT_UNIQUE_MODEL_ID) continue
        tx.update(preferenceTable)
          .set({ value: null })
          .where(and(eq(preferenceTable.scope, DEFAULT_MODEL_PREFERENCE_SCOPE), eq(preferenceTable.key, row.key)))
          .run()
      }

      const assistants = tx
        .select({ id: assistantTable.id })
        .from(assistantTable)
        .where(eq(assistantTable.modelId, CHERRYAI_DEFAULT_UNIQUE_MODEL_ID))
        .all()
      for (const assistant of assistants) {
        tx.update(assistantTable).set({ modelId: null }).where(eq(assistantTable.id, assistant.id)).run()
      }

      const agents = tx
        .select({ id: agentTable.id })
        .from(agentTable)
        .where(eq(agentTable.model, CHERRYAI_DEFAULT_UNIQUE_MODEL_ID))
        .all()
      for (const agent of agents) {
        tx.update(agentTable).set({ model: null }).where(eq(agentTable.id, agent.id)).run()
      }
    })
  }
}
