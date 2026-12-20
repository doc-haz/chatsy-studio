import { setupTestDatabase, withRoot } from '@test-helpers/db'
import Database from 'better-sqlite3'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import { messageTable } from '@data/db/schemas/message'
import { topicTable } from '@data/db/schemas/topic'

const EXACT_UNICODE =
  'El médico realizó una valoración clínica. La canción del niño tenía emoción. ¡Qué magnífico día! ¿Cómo estás? ÁÉÍÓÚ áéíóú Ññ Üü. 日本語 中文 한국어 🚀🧠'

describe('Unicode persistence (UNICODE-001)', () => {
  const dbh = setupTestDatabase()

  it('round-trips the acceptance text through SQLite JSON columns, FTS text and a reopened connection', () => {
    const serialized = JSON.stringify({ parts: [{ type: 'text', text: EXACT_UNICODE }] })
    expect(JSON.parse(serialized).parts[0].text).toBe(EXACT_UNICODE)

    dbh.db.insert(topicTable).values({ id: 'topic-unicode', name: EXACT_UNICODE, orderKey: 'a0' }).run()
    dbh.db
      .insert(messageTable)
      .values(
        withRoot('topic-unicode', [
          {
            id: 'm-unicode-user',
            parentId: null,
            topicId: 'topic-unicode',
            role: 'user',
            data: { parts: [{ type: 'text', text: EXACT_UNICODE }] },
            status: 'success',
            createdAt: 1,
            updatedAt: 1
          },
          {
            id: 'm-unicode-assistant',
            parentId: 'm-unicode-user',
            topicId: 'topic-unicode',
            role: 'assistant',
            data: { parts: [{ type: 'text', text: EXACT_UNICODE }] },
            status: 'success',
            createdAt: 2,
            updatedAt: 2
          }
        ])
      )
      .run()

    const [topic] = dbh.db.select().from(topicTable).where(eq(topicTable.id, 'topic-unicode')).all()
    expect(topic?.name).toBe(EXACT_UNICODE)

    const messages = dbh.db.select().from(messageTable).where(eq(messageTable.topicId, 'topic-unicode')).all()
    const contentRows = messages.filter((row) => row.role === 'user' || row.role === 'assistant')
    expect(contentRows).toHaveLength(2)
    for (const row of contentRows) {
      const data = row.data as { parts: Array<{ type: string; text?: string }> }
      expect(data.parts[0]?.text).toBe(EXACT_UNICODE)
      expect(row.searchableText).toContain(EXACT_UNICODE)
    }

    const reopened = new Database(dbh.sqlite.name, { readonly: true })
    try {
      const reopenedTopic = reopened.prepare('SELECT name FROM topic WHERE id = ?').get('topic-unicode') as
        | { name: string }
        | undefined
      expect(reopenedTopic?.name).toBe(EXACT_UNICODE)
      const reopenedRows = reopened
        .prepare('SELECT data, searchable_text FROM message WHERE topic_id = ? AND role IN (?, ?) ORDER BY created_at')
        .all('topic-unicode', 'user', 'assistant') as Array<{ data: string; searchable_text: string }>
      expect(reopenedRows).toHaveLength(2)
      for (const row of reopenedRows) {
        expect(JSON.parse(row.data).parts[0].text).toBe(EXACT_UNICODE)
        expect(row.searchable_text).toBe(EXACT_UNICODE)
      }
    } finally {
      reopened.close()
    }
  })
})
