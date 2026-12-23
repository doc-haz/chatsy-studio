import { createHash } from 'node:crypto'

import { and, eq, inArray, sql } from 'drizzle-orm'

import { agentTable } from '@data/db/schemas/agent'
import { assistantTable } from '@data/db/schemas/assistant'
import { agentAvatarFileRefTable } from '@data/db/schemas/fileRelations'
import { BUILTIN_AGENT_ROLE } from '@shared/ai/builtinAgent'

import assistantDefinition from '../../../../../../resources/builtin-agents/cherry-assistant/agent.json'
import type { DbType, ISeeder } from '../../types'
import { hashObject } from '../hashObject'

const STOCK_NAMES_BY_ROLE: Record<string, { from: string[]; to: string }> = {
  [BUILTIN_AGENT_ROLE.ASSISTANT]: {
    from: ['Cherry Assistant', 'Cherry 小助手', 'CHATSY Assistant'],
    to: 'CHATSY Work'
  },
  [BUILTIN_AGENT_ROLE.SUPPORT]: { from: ['Cherry Support', '产品反馈', 'Cherry 支持'], to: 'CHATSY Support' },
  [BUILTIN_AGENT_ROLE.DOCTOR]: { from: ['Cherry Doctor', '系统诊断助手'], to: 'CHATSY Doctor' }
}

const STOCK_AVATARS_BY_ROLE: Record<string, { from: string; to: string }> = {
  [BUILTIN_AGENT_ROLE.ASSISTANT]: { from: '🍒', to: 'chatsy:assistant' },
  [BUILTIN_AGENT_ROLE.SUPPORT]: { from: '🧰', to: 'chatsy:support' },
  [BUILTIN_AGENT_ROLE.DOCTOR]: { from: '🩺', to: 'chatsy:doctor' }
}

const STOCK_WORK_INSTRUCTIONS = assistantDefinition.instructions as Record<'en-US' | 'zh-CN', string>
const LEGACY_WORK_INSTRUCTION_HASHES: Record<string, keyof typeof STOCK_WORK_INSTRUCTIONS> = {
  b04b8fc77bd3c517bebe01e3639e630f7fde958a5378ef22b8b449c96314491c: 'en-US',
  e99d2fa636f5e35ba0f60cbe5cc00fd9e64d35bf1f630b078014a8659b86b540: 'zh-CN'
}

const STOCK_DEFAULT_ASSISTANT_NAMES = ['Cherie', 'Cherry 助手']
const STOCK_DEFAULT_ASSISTANT_EMOJI = '😀'

export class ChatsyIdentityUpgradeSeeder implements ISeeder {
  readonly name = 'chatsyIdentityUpgrade'
  readonly description = 'Migrate inherited Cherry built-in agent names and stock avatars to CHATSY defaults'
  readonly version = hashObject({
    STOCK_NAMES_BY_ROLE,
    STOCK_AVATARS_BY_ROLE,
    STOCK_WORK_INSTRUCTIONS,
    LEGACY_WORK_INSTRUCTION_HASHES,
    STOCK_DEFAULT_ASSISTANT_NAMES,
    STOCK_DEFAULT_ASSISTANT_EMOJI
  })

  run(db: DbType): void {
    db.transaction(
      (tx) => {
        const avatarFileAgentIds = new Set(
          tx
            .select({ sourceId: agentAvatarFileRefTable.sourceId })
            .from(agentAvatarFileRefTable)
            .all()
            .map((row) => row.sourceId)
        )
        const agents = tx
          .select({
            id: agentTable.id,
            name: agentTable.name,
            instructions: agentTable.instructions,
            configuration: agentTable.configuration,
            updatedAt: agentTable.updatedAt
          })
          .from(agentTable)
          .all()

        for (const agent of agents) {
          const configuration = agent.configuration ?? {}
          const role = configuration.builtin_role
          if (typeof role !== 'string') continue
          const nameRule = STOCK_NAMES_BY_ROLE[role]
          const avatarRule = STOCK_AVATARS_BY_ROLE[role]
          const nextName = nameRule?.from.includes(agent.name) ? nameRule.to : agent.name
          let nextConfiguration = configuration
          if (avatarRule && configuration.avatar === avatarRule.from && !avatarFileAgentIds.has(agent.id)) {
            nextConfiguration = { ...configuration, avatar: avatarRule.to }
          }
          let nextInstructions = agent.instructions
          const instructionHash = createHash('sha256').update(agent.instructions.trim()).digest('hex')
          const instructionLocale =
            role === BUILTIN_AGENT_ROLE.ASSISTANT ? LEGACY_WORK_INSTRUCTION_HASHES[instructionHash] : undefined
          if (instructionLocale) {
            nextInstructions = STOCK_WORK_INSTRUCTIONS[instructionLocale]
          }
          if (
            nextName === agent.name &&
            nextConfiguration === configuration &&
            nextInstructions === agent.instructions
          ) {
            continue
          }
          tx.update(agentTable)
            .set({
              name: nextName,
              instructions: nextInstructions,
              configuration: nextConfiguration,
              updatedAt: Math.max(Date.now(), agent.updatedAt + 1)
            })
            .where(sql`${agentTable.id} = ${agent.id}`)
            .run()
        }

        tx.update(assistantTable)
          .set({
            name: 'CHATSY',
            emoji: 'chatsy:studio',
            updatedAt: Date.now()
          })
          .where(
            and(
              inArray(assistantTable.name, STOCK_DEFAULT_ASSISTANT_NAMES),
              eq(assistantTable.emoji, STOCK_DEFAULT_ASSISTANT_EMOJI),
              eq(assistantTable.prompt, '')
            )
          )
          .run()
      },
      { behavior: 'immediate' }
    )
  }
}
