import { setupTestDatabase } from '@test-helpers/db'
import { describe, expect, it } from 'vitest'

import { preferenceTable } from '@data/db/schemas/preference'
import { ChatsyOfficialAnnouncementDisableSeeder } from '@data/db/seeding/seeders/ChatsyOfficialAnnouncementDisableSeeder'

const KEY = 'app.notification.center.official.enabled'

describe('ChatsyOfficialAnnouncementDisableSeeder', () => {
  const dbh = setupTestDatabase()

  async function readValue() {
    const rows = await dbh.db.select().from(preferenceTable)
    return rows.find((row) => row.scope === 'default' && row.key === KEY)?.value
  }

  it('disables the inherited enabled-by-default official announcement polling', async () => {
    await dbh.db.insert(preferenceTable).values({ scope: 'default', key: KEY, value: true })

    new ChatsyOfficialAnnouncementDisableSeeder().run(dbh.db)

    expect(await readValue()).toBe(false)
  })

  it('leaves an explicitly disabled or missing official announcement preference unchanged', async () => {
    await dbh.db.insert(preferenceTable).values({ scope: 'default', key: KEY, value: false })

    new ChatsyOfficialAnnouncementDisableSeeder().run(dbh.db)

    expect(await readValue()).toBe(false)
  })
})
