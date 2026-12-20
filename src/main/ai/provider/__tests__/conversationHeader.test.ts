import { createHash } from 'node:crypto'

import { setupTestDatabase } from '@test-helpers/db'
import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'

import { agentSessionTable } from '@data/db/schemas/agentSession'
import { agentWorkspaceTable } from '@data/db/schemas/agentWorkspace'
import { topicTable } from '@data/db/schemas/topic'

import { buildConversationHeaders, COMMAND_CODE_SESSION_HEADER } from '../conversationHeader'

const PRINTABLE_ASCII = /^[!-~]{1,256}$/

describe('buildConversationHeaders', () => {
  it('keeps other providers untouched', () => {
    expect(buildConversationHeaders('x-opencode-session', 'topic-1')).toEqual({ 'x-opencode-session': 'topic-1' })
  })

  it('keeps a valid Command Code session id unchanged', () => {
    expect(buildConversationHeaders(COMMAND_CODE_SESSION_HEADER, 'topic-1')).toEqual({
      [COMMAND_CODE_SESSION_HEADER]: 'topic-1'
    })
    const longest = 'a'.repeat(256)
    expect(buildConversationHeaders(COMMAND_CODE_SESSION_HEADER, longest)).toEqual({
      [COMMAND_CODE_SESSION_HEADER]: longest
    })
  })

  it.each(['会话', 'a'.repeat(257), 'bad\nid', 'space id'])(
    'maps invalid session id %j to a stable printable identifier',
    (id) => {
      const value = buildConversationHeaders(COMMAND_CODE_SESSION_HEADER, id)[COMMAND_CODE_SESSION_HEADER]
      expect(value).toBe(`session-${createHash('sha256').update(id).digest('hex')}`)
      expect(value).toMatch(PRINTABLE_ASCII)
      expect(buildConversationHeaders(COMMAND_CODE_SESSION_HEADER, id)[COMMAND_CODE_SESSION_HEADER]).toBe(value)
      expect(buildConversationHeaders(COMMAND_CODE_SESSION_HEADER, id + '2')[COMMAND_CODE_SESSION_HEADER]).not.toBe(
        value
      )
    }
  )

  it('uses a fresh valid session id when no identifier is available', () => {
    const first = buildConversationHeaders(COMMAND_CODE_SESSION_HEADER, '  ')[COMMAND_CODE_SESSION_HEADER]
    const second = buildConversationHeaders(COMMAND_CODE_SESSION_HEADER, '')[COMMAND_CODE_SESSION_HEADER]
    expect(first).toMatch(/^session-[0-9a-f-]{36}$/)
    expect(second).toMatch(/^session-[0-9a-f-]{36}$/)
    expect(first).not.toBe(second)
  })
})

describe('Command Code session persistence', () => {
  const dbh = setupTestDatabase()

  it('reuses the persisted topic and agent session identifiers after reopening the database', async () => {
    const topicId = 'topic-persisted'
    const sessionId = 'session-persisted'
    dbh.db.insert(topicTable).values({ id: topicId, name: 'Persisted topic', orderKey: 'a0' }).run()
    dbh.db
      .insert(agentWorkspaceTable)
      .values({ id: 'workspace-persisted', name: 'Workspace', path: '/workspace', orderKey: 'a0' })
      .run()
    dbh.db
      .insert(agentSessionTable)
      .values({
        id: sessionId,
        name: 'Persisted session',
        workspaceId: 'workspace-persisted',
        orderKey: 'a0'
      })
      .run()

    const before = {
      topic: buildConversationHeaders(COMMAND_CODE_SESSION_HEADER, topicId)[COMMAND_CODE_SESSION_HEADER],
      session: buildConversationHeaders(COMMAND_CODE_SESSION_HEADER, sessionId)[COMMAND_CODE_SESSION_HEADER]
    }

    const reopened = new Database(dbh.sqlite.name, { readonly: true })
    try {
      const topicRow = reopened.prepare('SELECT id FROM topic WHERE id = ?').get(topicId) as { id: string } | undefined
      const sessionRow = reopened.prepare('SELECT id FROM agent_session WHERE id = ?').get(sessionId) as
        | { id: string }
        | undefined
      expect(topicRow?.id).toBe(topicId)
      expect(sessionRow?.id).toBe(sessionId)
      expect(buildConversationHeaders(COMMAND_CODE_SESSION_HEADER, topicRow!.id)[COMMAND_CODE_SESSION_HEADER]).toBe(
        before.topic
      )
      expect(buildConversationHeaders(COMMAND_CODE_SESSION_HEADER, sessionRow!.id)[COMMAND_CODE_SESSION_HEADER]).toBe(
        before.session
      )
    } finally {
      reopened.close()
    }
  })
})
