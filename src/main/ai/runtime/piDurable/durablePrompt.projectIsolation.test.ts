import '@data/services/AgentGlobalSkillService'
import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { setupTestDatabase } from '@test-helpers/db'
import { MockApplicationUtils } from '@test-mocks/main/application'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { application } from '@application'
import { agentGlobalSkillTable } from '@data/db/schemas/agentGlobalSkill'
import { userModelTable } from '@data/db/schemas/userModel'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { agentService } from '@data/services/AgentService'
import { agentSessionService } from '@data/services/AgentSessionService'
import { agentWorkspaceService } from '@data/services/AgentWorkspaceService'
import { createAgentDataDirectory } from '@main/ai/agents/agentDataDirectory'
import { AGENT_WORKSPACE_TYPE } from '@shared/data/api/schemas/agentWorkspaces'

import { previewAgentSystemPrompt } from '../agentPromptPreview'

const model = 'cs-dev-002b-synthetic::model'

describe('CS-WORK-003 project prompt isolation', () => {
  const dbh = setupTestDatabase()
  let root: string

  const draft = (patch: Record<string, unknown> = {}) => ({
    instructions: '',
    language: 'English',
    skillIds: [],
    disabledTools: [],
    knowledgeBaseIds: [],
    ...patch
  })

  const block = (
    preview: Awaited<ReturnType<typeof previewAgentSystemPrompt>>,
    key: string
  ): { text: string } | undefined => preview.blocks.find((item) => item.key === key)

  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'cs-dev-002b-projects-'))
    vi.mocked(application.getPath).mockImplementation((key: string, filename?: string) =>
      key === 'feature.agents.builtin'
        ? path.resolve('resources/builtin-agents', filename ?? '')
        : path.join(root, key, filename ?? '')
    )
    dbh.db
      .insert(userProviderTable)
      .values({ providerId: 'cs-dev-002b-synthetic', name: 'Synthetic', orderKey: 'a0' })
      .run()
    dbh.db
      .insert(userModelTable)
      .values({
        id: model,
        providerId: 'cs-dev-002b-synthetic',
        modelId: 'model',
        name: 'Synthetic model',
        capabilities: [],
        supportsStreaming: true,
        orderKey: 'a0'
      })
      .run()
  })

  afterEach(async () => {
    MockApplicationUtils.resetServices()
    await rm(root, { recursive: true, force: true })
  })

  it('keeps project instructions isolated and separates the shared Pi-root AGENTS.md as global scope', async () => {
    const alphaDir = path.join(root, 'project-alpha')
    const betaDir = path.join(root, 'project-beta')
    await mkdir(path.join(alphaDir, '.agents', 'skills', 'alpha-skill'), { recursive: true })
    await mkdir(path.join(betaDir, '.agents', 'skills', 'beta-skill'), { recursive: true })
    await writeFile(path.join(alphaDir, 'AGENTS.md'), 'ALPHA_PROJECT_INSTRUCTIONS')
    await writeFile(path.join(betaDir, 'AGENTS.md'), 'BETA_PROJECT_INSTRUCTIONS')
    await writeFile(
      path.join(alphaDir, '.agents', 'skills', 'alpha-skill', 'SKILL.md'),
      '---\nname: alpha-skill\ndescription: ALPHA_WORKSPACE_SKILL\n---\n'
    )
    await writeFile(
      path.join(betaDir, '.agents', 'skills', 'beta-skill', 'SKILL.md'),
      '---\nname: beta-skill\ndescription: BETA_WORKSPACE_SKILL\n---\n'
    )
    const piRoot = application.getPath('feature.agents.pi.root')
    await mkdir(piRoot, { recursive: true })
    await writeFile(path.join(piRoot, 'AGENTS.md'), 'GLOBAL_PI_ROOT_INSTRUCTIONS')

    const agentId = randomUUID()
    const agentDataPath = await createAgentDataDirectory(application.getPath('feature.agents.data'), agentId)
    await mkdir(path.join(agentDataPath, 'memory'), { recursive: true })
    await writeFile(path.join(agentDataPath, 'SOUL.md'), 'SHARED_AGENT_MEMORY_MARKER')
    await writeFile(path.join(agentDataPath, 'memory', 'FACT.md'), 'SHARED_AGENT_FACT_MARKER')

    dbh.db
      .insert(agentGlobalSkillTable)
      .values({
        id: 'shared-skill',
        name: 'shared-skill',
        folderName: 'shared-skill',
        source: 'local',
        contentHash: 'shared-skill',
        isEnabled: true
      })
      .run()
    const sharedSkillDir = application.getPath('feature.agents.skills', 'shared-skill')
    await mkdir(sharedSkillDir, { recursive: true })
    await writeFile(
      path.join(sharedSkillDir, 'SKILL.md'),
      '---\nname: shared-skill\ndescription: SHARED_AGENT_SKILL_MARKER\n---\n'
    )

    const agent = agentService.createAgentWithId(agentId, {
      type: 'pi-durable',
      name: 'Synthetic Agent',
      model,
      instructions: 'Synthetic agent instructions.',
      configuration: { bootstrap_completed: true, language: 'English' }
    })
    const alphaWorkspace = agentWorkspaceService.findOrCreateByPath(alphaDir)
    const betaWorkspace = agentWorkspaceService.findOrCreateByPath(betaDir)
    const alphaSession = agentSessionService.create({
      agentId: agent.id,
      name: '',
      workspace: { type: AGENT_WORKSPACE_TYPE.USER, workspaceId: alphaWorkspace.id }
    })
    const betaSession = agentSessionService.create({
      agentId: agent.id,
      name: '',
      workspace: { type: AGENT_WORKSPACE_TYPE.USER, workspaceId: betaWorkspace.id }
    })

    const alphaPreview = await previewAgentSystemPrompt(
      draft({ agentId: agent.id, sessionId: alphaSession.id, skillIds: ['shared-skill'] })
    )
    const betaPreview = await previewAgentSystemPrompt(
      draft({ agentId: agent.id, sessionId: betaSession.id, skillIds: ['shared-skill'] })
    )

    expect(block(alphaPreview, 'cwd')?.text).toBe(alphaDir.replaceAll('\\', '/'))
    expect(block(betaPreview, 'cwd')?.text).toBe(betaDir.replaceAll('\\', '/'))

    expect(block(alphaPreview, 'project_context')?.text).toContain('ALPHA_PROJECT_INSTRUCTIONS')
    expect(block(alphaPreview, 'project_context')?.text).not.toContain('BETA_PROJECT_INSTRUCTIONS')
    expect(block(alphaPreview, 'project_context')?.text).not.toContain('GLOBAL_PI_ROOT_INSTRUCTIONS')
    expect(block(betaPreview, 'project_context')?.text).toContain('BETA_PROJECT_INSTRUCTIONS')
    expect(block(betaPreview, 'project_context')?.text).not.toContain('ALPHA_PROJECT_INSTRUCTIONS')
    expect(block(betaPreview, 'project_context')?.text).not.toContain('GLOBAL_PI_ROOT_INSTRUCTIONS')

    expect(block(alphaPreview, 'global_instructions')?.text).toContain('GLOBAL_PI_ROOT_INSTRUCTIONS')
    expect(block(betaPreview, 'global_instructions')?.text).toContain('GLOBAL_PI_ROOT_INSTRUCTIONS')
    expect(block(alphaPreview, 'global_instructions')?.text).not.toContain('ALPHA_PROJECT_INSTRUCTIONS')
    expect(block(betaPreview, 'global_instructions')?.text).not.toContain('BETA_PROJECT_INSTRUCTIONS')

    // Workspace-local skills stay project-scoped; agent-owned memory and enabled skills remain shared by design.
    expect(block(alphaPreview, 'skills')?.text).toContain('ALPHA_WORKSPACE_SKILL')
    expect(block(alphaPreview, 'skills')?.text).not.toContain('BETA_WORKSPACE_SKILL')
    expect(block(betaPreview, 'skills')?.text).toContain('BETA_WORKSPACE_SKILL')
    expect(block(betaPreview, 'skills')?.text).not.toContain('ALPHA_WORKSPACE_SKILL')
    for (const preview of [alphaPreview, betaPreview]) {
      expect(block(preview, 'skills')?.text).toContain('SHARED_AGENT_SKILL_MARKER')
      expect(block(preview, 'agent_identity')?.text).toContain('SHARED_AGENT_MEMORY_MARKER')
      expect(block(preview, 'agent_identity')?.text).toContain('SHARED_AGENT_FACT_MARKER')
    }
  })
})
