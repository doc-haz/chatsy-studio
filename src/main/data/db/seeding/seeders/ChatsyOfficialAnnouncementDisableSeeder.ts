import { and, eq } from 'drizzle-orm'

import { preferenceTable } from '@data/db/schemas/preference'

import type { DbType, ISeeder } from '../../types'

const OFFICIAL_ANNOUNCEMENT_PREFERENCE_KEY = 'app.notification.center.official.enabled'

export class ChatsyOfficialAnnouncementDisableSeeder implements ISeeder {
  readonly name = 'chatsyOfficialAnnouncementDisable'
  readonly description = 'Disable inherited CherryHQ official announcement polling by default'
  readonly version = '1'

  run(db: DbType): void {
    db.transaction((tx) => {
      const row = tx
        .select({ value: preferenceTable.value })
        .from(preferenceTable)
        .where(and(eq(preferenceTable.scope, 'default'), eq(preferenceTable.key, OFFICIAL_ANNOUNCEMENT_PREFERENCE_KEY)))
        .get()

      if (row?.value !== true) return

      tx.update(preferenceTable)
        .set({ value: false, updatedAt: Date.now() })
        .where(and(eq(preferenceTable.scope, 'default'), eq(preferenceTable.key, OFFICIAL_ANNOUNCEMENT_PREFERENCE_KEY)))
        .run()
    })
  }
}
