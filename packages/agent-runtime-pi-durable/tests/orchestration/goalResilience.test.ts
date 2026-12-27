import { expect, it } from 'vitest'

import { currentGoal } from '../../src/behavior/core/goal/goalHistory'
import { callTool, holds, reply, toolBase, toolResults } from '../contract/fixtures'
import { markers, world } from './world'

const SETTINGS = {
  goalDefaults: { maxGoalRounds: 10, maxGoalRoundsCeiling: 50, blockedAfter: 3 }
}

// Catches context overflow from the verifier looping as a retryable tool error until the round cap.
it('blocks at once with a specific stop when the verifier reports context_length_exceeded', async () => {
  const hold = holds()
  let verifierCalls = 0
  const w = world({
    settings: { ...SETTINGS, goalDefaults: { ...SETTINGS.goalDefaults, maxGoalRounds: 3 } },
    extra: (ports) => ports.tools.register(hold.tool),
    patchHost: (host) => ({
      ...host,
      verifier: {
        async verify() {
          verifierCalls += 1
          throw new Error('context_length_exceeded')
        }
      }
    })
  })
  const t = await w.fake.createThread()
  w.fake.script(t, [
    callTool('hold', { id: 'admission' }),
    callTool('get_goal', {}),
    callTool('update_goal', {
      goal_id: 'goal:cmd:cmd-1',
      revision: 2,
      action: 'complete',
      evidence: 'all checks pass'
    }),
    reply('round finished after the verifier failure'),
    reply('never')
  ])
  await w.enter(t, (entries, ports) => entries.goalCommand(ports, t, 'ship it', 'cmd-1'))
  await expect.poll(async () => currentGoal((await w.read(t)).history)?.revision).toBe(2)
  hold.release('admission')
  await w.fake.settle()

  const facts = await w.read(t)
  expect(verifierCalls).toBe(1)
  expect(markers(facts, 'goal-round')).toHaveLength(1)
  expect(currentGoal(facts.history)).toMatchObject({
    phase: 'blocked',
    armed: false,
    lastStop: { code: 'context_exhausted' }
  })
  expect(toolResults(facts).find(({ tool }) => tool === 'update_goal')).toMatchObject({
    isError: true,
    details: { code: 'context_exhausted', blocked: true }
  })
})

// Catches stale completion attempts restarting each round because successful work tools reset the streak.
it('stops after bounded stale completion attempts even when every round does unrelated work', async () => {
  const work = {
    ...toolBase('work'),
    async run() {
      return { text: 'worked', isError: false }
    }
  }
  const w = world({
    settings: SETTINGS,
    extra: (ports) => ports.tools.register(work)
  })
  const t = await w.fake.createThread()
  const round = [
    callTool('work', { step: 1 }),
    callTool('update_goal', {
      goal_id: 'goal:cmd:cmd-1',
      revision: 99,
      action: 'complete',
      evidence: 'stale reference'
    }),
    reply('stale completion attempted')
  ]
  w.fake.script(t, [...round, ...round, ...round, ...round])
  await w.enter(t, (entries, ports) => entries.goalCommand(ports, t, 'ship it', 'cmd-1'))
  await w.fake.settle()

  const facts = await w.read(t)
  const updates = toolResults(facts).filter(({ tool }) => tool === 'update_goal')
  expect(markers(facts, 'goal-round')).toHaveLength(3)
  expect(updates).toHaveLength(3)
  expect(updates.every(({ isError }) => isError)).toBe(true)
  expect(updates.at(-1)?.details).toMatchObject({
    code: 'stale_goal_revision',
    blocked: true,
    stop: { code: 'verification_exhausted' }
  })
  expect(currentGoal(facts.history)).toMatchObject({
    phase: 'blocked',
    armed: false,
    lastStop: { code: 'verification_exhausted' }
  })
  expect(toolResults(facts).filter(({ tool }) => tool === 'work')).toHaveLength(3)
})

// Catches transient verifier failures retrying forever or marking completion without a met verdict.
it('bounds transient verifier failures across rounds and never completes', async () => {
  let verifierCalls = 0
  const w = world({
    settings: { ...SETTINGS, goalDefaults: { ...SETTINGS.goalDefaults, maxGoalRounds: 6 } },
    patchHost: (host) => ({
      ...host,
      verifier: {
        async verify() {
          verifierCalls += 1
          throw new Error('verifier offline')
        }
      }
    })
  })
  const t = await w.fake.createThread()
  const round = (revision: number) => [
    callTool('get_goal', {}),
    callTool('update_goal', {
      goal_id: 'goal:cmd:cmd-1',
      revision,
      action: 'complete',
      evidence: `attempt at revision ${revision}`
    }),
    reply(`round ${revision - 1} finished`)
  ]
  w.fake.script(t, [...round(2), ...round(3), ...round(4), ...round(5)])
  await w.enter(t, (entries, ports) => entries.goalCommand(ports, t, 'ship it', 'cmd-1'))
  await w.fake.settle()

  const facts = await w.read(t)
  expect(verifierCalls).toBe(3)
  expect(markers(facts, 'goal-round')).toHaveLength(3)
  const updates = toolResults(facts).filter(({ tool }) => tool === 'update_goal')
  expect(updates).toHaveLength(3)
  expect(updates.every(({ isError }) => isError)).toBe(true)
  expect(updates.at(-1)?.details).toMatchObject({
    blocked: true,
    stop: { code: 'verification_exhausted' }
  })
  expect(currentGoal(facts.history)).toMatchObject({
    phase: 'blocked',
    armed: false,
    lastStop: { code: 'verification_exhausted' }
  })
  expect(currentGoal(facts.history)?.lastStop?.code).not.toBe('complete')
})
