import { describe, expect, it } from 'vitest'

import type { JsonValue } from '@cherrystudio/agent-runtime'

import type { HistoryEntry } from '../../../src/behavior/core/facts'
import { decideGoalCommand } from '../../../src/behavior/core/goal/goalCommand'
import { currentGoal } from '../../../src/behavior/core/goal/goalHistory'
import {
  COMPLETE_INSTRUCTION,
  COMPLETION_FAILURE,
  MAX_COMPLETION_FAILURES
} from '../../../src/behavior/core/goal/goalState'
import {
  classifyVerifierFailure,
  decideCreateGoal,
  decideUpdateGoal,
  decideVerifierFailure,
  unverifiedText
} from '../../../src/behavior/core/goal/goalTools'
import { apply, assistant, call, facts, goal, goalEntry, inputs, MODELS, result, roundEntry, user } from '../history'

const k = call('k1')
const update = (history: readonly HistoryEntry[], args: JsonValue, extra = {}) =>
  decideUpdateGoal(facts(history), inputs({ args, ...extra }), k)
const resultDetails = (outcome: ReturnType<typeof update>): JsonValue | undefined => {
  if ('verify' in outcome.result) throw new Error('expected a tool result')
  return outcome.result.details
}
const ref = { goal_id: 'g1', revision: 1 }

describe('goal tools', () => {
  // Catches create_goal outside a person's turn, a random id, or a rerun after a crash creating the goal twice.
  it('creates a goal in a human turn under the call key, once', () => {
    const history = [user()]
    const created = decideCreateGoal(facts(history), inputs({ args: { objective: 'ship', max_goal_rounds: 0 } }), k)
    const after = apply(history, created)
    expect(currentGoal(after)).toMatchObject({ id: 'goal:call:k1', maxGoalRounds: 20 })
    expect(created.ops.map((op) => op.type)).toEqual(['append-record', 'ensure-job'])
    expect(decideCreateGoal(facts(after), inputs({ args: { objective: 'ship' } }), k).ops).toEqual([])
    const inRound = [roundEntry({ id: 'r', goalId: 'g0', revision: 1, round: 1, kind: 'work' })]
    expect(decideCreateGoal(facts(inRound), inputs({ args: { objective: 'x' } }), k).result).toMatchObject({
      isError: true
    })
  })

  // Catches an update applied to a goal the model saw at another revision (agent-runtime-pi README goal: stale
  // references).
  it('refuses a stale revision with the current view', () => {
    const outcome = update([user(), goalEntry(goal({ revision: 2 }))], { ...ref, action: 'pause' })
    expect(outcome.ops).toEqual([])
    expect(outcome.result).toMatchObject({ isError: true, text: expect.stringContaining('Stale goal reference') })
  })

  // Catches completion without the verifier, a verdict applied to a goal edited while the verifier ran, or a rerun
  // after the completion losing the wrap-up instruction.
  it('completes in two phases and re-checks the revision after the verdict', () => {
    const history = [user(), goalEntry(goal())]
    const args = { ...ref, action: 'complete', evidence: ' tests pass ' }
    expect(update(history, args).result).toEqual({
      verify: { objective: 'ship it', claim: { evidence: 'tests pass' } }
    })
    const met = update(history, args, { verdict: { verdict: 'met', reason: 'ok' } })
    expect(currentGoal(apply(history, met))).toMatchObject({ phase: 'complete', armed: false })
    // A replay-safe rerun after the write still tells the model to wrap up.
    expect(update(apply(history, met), args).result).toMatchObject({
      text: expect.stringContaining(COMPLETE_INSTRUCTION)
    })
    const edited = [...history, goalEntry(goal({ revision: 2, objective: 'more' }))]
    expect(update(edited, args, { verdict: { verdict: 'met', reason: 'ok' } }).ops).toEqual([])
  })

  // Catches a stale error without the current reference, or a stale completion retried forever across rounds.
  it('returns structured stale details and stops after bounded completion failures despite tool progress', () => {
    const stale = { goal_id: 'g1', revision: 99, action: 'complete' }
    let history: HistoryEntry[] = [user(), goalEntry(goal())]
    for (let attempt = 1; attempt < MAX_COMPLETION_FAILURES; attempt++) {
      const outcome = update(history, stale, { args: stale })
      expect(outcome.ops).toEqual([])
      expect(outcome.result).toMatchObject({
        isError: true,
        text: expect.stringContaining('Stale goal reference'),
        details: {
          code: 'stale_goal_revision',
          goal_id: 'g1',
          revision: 1,
          [COMPLETION_FAILURE]: { code: 'stale_goal_revision', attempt }
        }
      })
      history = [...history, result('edit'), result('update_goal', { isError: true, details: resultDetails(outcome) })]
    }
    const last = update(history, stale, { args: stale })
    expect(last.result).toMatchObject({
      isError: true,
      details: {
        blocked: true,
        stop: { code: 'verification_exhausted' },
        [COMPLETION_FAILURE]: { code: 'stale_goal_revision', attempt: MAX_COMPLETION_FAILURES }
      }
    })
    expect(last.ops).toHaveLength(1)
    expect(currentGoal(apply(history, last))).toMatchObject({
      phase: 'blocked',
      armed: false,
      lastStop: { code: 'verification_exhausted' }
    })
  })

  // Catches a new completion call on a complete goal being rejected instead of answering as a no-op.
  it('treats a new complete call on an already complete goal as an idempotent no-op', () => {
    const completed = goal({
      phase: 'complete',
      armed: false,
      revision: 4,
      lastStop: { code: 'complete', at: 9 }
    })
    const history = [user(), goalEntry(completed)]
    const again = decideUpdateGoal(
      facts(history),
      inputs({ args: { goal_id: 'g1', revision: 3, action: 'complete', evidence: 'again' } }),
      call('new-call')
    )
    expect(again.ops).toEqual([])
    expect(again.effects).toEqual([])
    expect(again.result).toMatchObject({
      isError: false,
      text: expect.stringContaining(COMPLETE_INSTRUCTION)
    })
  })

  // Catches a pre-admission completion call being rejected or running on the old revision.
  it('admits a pending round before completing, accepting either pre- or post-admission reference', () => {
    const pending = { id: 'r1', goalId: 'g1', revision: 1, round: 1, kind: 'work' as const }
    const history = [user(), goalEntry(goal()), roundEntry(pending)]
    const draft = decideUpdateGoal(
      facts(history),
      inputs({ args: { goal_id: 'g1', revision: 1, action: 'complete', evidence: 'done' } }),
      call('complete-early')
    )
    expect(draft.result).toEqual({
      verify: { objective: 'ship it', claim: { evidence: 'done' } },
      reference: { goal_id: 'g1', revision: 2 }
    })
    expect(draft.ops).toHaveLength(1)
    const admitted = apply(history, draft)
    expect(currentGoal(admitted)).toMatchObject({ revision: 2, roundsStarted: 1, admittedRound: 'r1' })
    const done = decideUpdateGoal(
      facts(admitted),
      inputs({
        args: { goal_id: 'g1', revision: 2, action: 'complete', evidence: 'done' },
        verdict: { verdict: 'met', reason: 'verified' }
      }),
      call('complete-early')
    )
    expect(currentGoal(apply(admitted, done))).toMatchObject({
      phase: 'complete',
      lastStop: { code: 'complete' }
    })
  })

  // Catches a verifier exception leaving the goal active through repeated rounds, or marking it complete.
  it('blocks immediately on context overflow and bounds transient verifier failures', () => {
    expect(classifyVerifierFailure('context_length_exceeded')).toEqual({ code: 'context_exhausted', fatal: true })
    expect(classifyVerifierFailure('401 invalid api key')).toEqual({ code: 'verification_error', fatal: true })
    expect(classifyVerifierFailure('verifier offline')).toEqual({ code: 'verifier_unavailable', fatal: false })

    const history = [user(), goalEntry(goal())]
    const args = { goal_id: 'g1', revision: 1, action: 'complete' }
    const overflow = decideVerifierFailure(facts(history), inputs({ args }), k, 'context_length_exceeded')
    expect(overflow.result).toMatchObject({
      isError: true,
      text: unverifiedText('context_length_exceeded'),
      details: { code: 'context_exhausted', blocked: true }
    })
    expect(currentGoal(apply(history, overflow))).toMatchObject({
      phase: 'blocked',
      armed: false,
      lastStop: { code: 'context_exhausted' }
    })

    let failing: HistoryEntry[] = history
    for (let attempt = 1; attempt <= MAX_COMPLETION_FAILURES; attempt++) {
      const outcome = decideVerifierFailure(
        facts(failing),
        inputs({ args }),
        call(`verifier-${attempt}`),
        'temporary outage'
      )
      if (attempt < MAX_COMPLETION_FAILURES) {
        expect(outcome.ops).toEqual([])
        expect(outcome.result).toMatchObject({
          isError: true,
          text: unverifiedText('temporary outage'),
          details: { [COMPLETION_FAILURE]: { code: 'verifier_unavailable', attempt } }
        })
        failing = [
          ...failing,
          result('edit'),
          result('update_goal', { isError: true, details: outcome.result.details })
        ]
      } else {
        expect(outcome.result).toMatchObject({
          isError: true,
          details: {
            blocked: true,
            [COMPLETION_FAILURE]: { code: 'verifier_unavailable', attempt }
          }
        })
        expect(currentGoal(apply(failing, outcome))).toMatchObject({
          phase: 'blocked',
          lastStop: { code: 'verification_exhausted' }
        })
      }
    }
  })

  // Catches verifier `not_met` looping forever while successful side tools hide the completion streak.
  it('bounds repeated not_met verdicts independently of other tool progress', () => {
    let history: HistoryEntry[] = [user(), goalEntry(goal())]
    const args = { ...ref, action: 'complete', evidence: 'done' }
    for (let attempt = 1; attempt <= MAX_COMPLETION_FAILURES; attempt++) {
      const outcome = update(history, args, { args, verdict: { verdict: 'not_met', reason: 'not yet' } })
      if (attempt < MAX_COMPLETION_FAILURES) {
        expect(outcome.ops).toEqual([])
        expect(outcome.result).toMatchObject({
          text: 'Not complete yet: not yet',
          details: { [COMPLETION_FAILURE]: { code: 'verification_not_met', attempt } }
        })
        history = [
          ...history,
          result('edit'),
          result('update_goal', { isError: true, details: resultDetails(outcome) })
        ]
      } else {
        expect(currentGoal(apply(history, outcome))).toMatchObject({
          phase: 'blocked',
          lastStop: { code: 'verification_exhausted' }
        })
      }
    }
  })

  // Catches blocked accepted from the first goal round, or several reports in one round counted twice (X15).
  it('accepts blocked only after consecutive goal rounds report it', () => {
    const args = { ...ref, action: 'blocked', blocked_reason: 'no access' }
    let history: HistoryEntry[] = [
      goalEntry(goal({ roundsStarted: 1 })),
      roundEntry({ id: 'r1', goalId: 'g1', revision: 1, round: 1, kind: 'work' })
    ]
    const report = (h: readonly HistoryEntry[]) => update(h, args)
    const first = report(history)
    expect(first.result).toMatchObject({ isError: true, details: { blockedReport: { round: 1, count: 1 } } })
    history = [
      ...history,
      assistant('x'),
      result('update_goal', { details: { blockedReport: { round: 1, count: 1 } } })
    ]
    expect(report(history).result).toMatchObject({ details: { blockedReport: { round: 1, count: 1 } } })
    for (const n of [2, 3]) {
      history = [
        ...history,
        goalEntry(goal({ roundsStarted: n })),
        roundEntry({ id: `r${n}`, goalId: 'g1', revision: 1, round: n, kind: 'work' })
      ]
      const outcome = report(history)
      if (n === 3)
        expect(currentGoal(apply(history, outcome))).toMatchObject({
          phase: 'blocked',
          lastStop: { code: 'model_blocked' }
        })
      else history = [...history, result('update_goal', { details: resultDetails(outcome) })]
    }
  })
})

describe('/goal command', () => {
  const run = (history: readonly HistoryEntry[], text: string, live = {}) =>
    decideGoalCommand(facts(history, { live }), inputs(), text, 'req-1')

  // Catches "rounds"/"budget" followed by words parsed as an edit, or a number parsed as a new objective.
  it('treats rounds and budget as an objective unless a number follows', () => {
    expect(currentGoal(apply([], run([], 'rounds of golf')))).toMatchObject({
      id: 'goal:cmd:req-1',
      objective: 'rounds of golf'
    })
    expect(currentGoal(apply([goalEntry(goal())], run([goalEntry(goal())], 'budget $2.5')))).toMatchObject({
      budget: { usd: 2.5 }
    })
    expect(run([], 'pause').result).toEqual({ text: 'No goal is set.', level: 'error' })
  })

  // Catches pause or clear aborting a person's turn while the goal is not driving it, or a pause that does not
  // suppress wake-ups the way the user's stop button does.
  it('stops the running turn only for an armed goal, recording the stop', () => {
    const started = user()
    const busy = run([goalEntry(goal()), started], 'PAUSE', { idle: false })
    expect(busy.effects).toContainEqual({ type: 'stop-turn', thread: 'parent', cause: 'goal-pause', turn: started.id })
    expect(busy.ops).toContainEqual(
      expect.objectContaining({ record: { type: 'turn-stop', value: { cause: 'goal-command', at: 1000 } } })
    )
    expect(run([goalEntry(goal({ armed: false }))], 'clear', { idle: false }).effects.map((e) => e.type)).toEqual([
      'emit'
    ])
  })

  // Catches edit leaving the old round running after the objective was replaced.
  it('edit during an active round stops that round and writes the replacement objective', () => {
    const first = user('first')
    const history = [goalEntry(goal()), first, assistant('old work')]
    const edited = run(history, 'edit follow the new authorization', { idle: false })
    expect(edited.result).toEqual({ text: 'Goal objective updated.', level: 'info' })
    expect(edited.effects).toContainEqual({
      type: 'stop-turn',
      thread: 'parent',
      cause: 'goal-edit',
      turn: first.id
    })
    const after = apply(history, edited)
    expect(currentGoal(after)).toMatchObject({
      objective: 'follow the new authorization',
      phase: 'active',
      armed: true,
      revision: 2
    })
    expect(after).toContainEqual(expect.objectContaining({ kind: 'user', text: 'first' }))
  })

  // Catches manual stop marking the goal complete, erasing history, or failing to disarm/stop the running turn.
  it('stops the active goal manually without marking completion and preserves history', () => {
    const first = user('first')
    const history = [goalEntry(goal()), first, assistant('x')]
    const stopped = run(history, 'stop', { idle: false })
    expect(stopped.result).toEqual({ text: 'Goal stopped manually.', level: 'info' })
    expect(stopped.effects).toContainEqual({
      type: 'stop-turn',
      thread: 'parent',
      cause: 'goal-stop',
      turn: first.id
    })
    const after = apply(history, stopped)
    expect(currentGoal(after)).toMatchObject({
      phase: 'blocked',
      armed: false,
      lastStop: { code: 'manual_stopped', message: 'Stopped manually by the user.' }
    })
    expect(currentGoal(after)?.phase).not.toBe('complete')
    expect(after).toContainEqual(expect.objectContaining({ kind: 'user', text: 'first' }))
    const again = decideGoalCommand(facts(after), inputs(), 'stop', 'req-2')
    expect(again.result).toEqual({ text: 'Goal is already stopped.', level: 'info' })
    expect(again.effects.map(({ type }) => type)).toEqual(['emit'])
  })

  // Catches a repeated pause or clear that answers its notice and loses the stop: a crash between the commit and the
  // stop left the turn running, and the retry reported success while that turn went on.
  it.each(['pause', 'clear'])('stops the turn a repeated %s first named, writing nothing', (word) => {
    const first = user('first')
    const history = [goalEntry(goal()), first, assistant('x')]
    const decided = run(history, word, { idle: false })
    const later = [...apply(history, decided), user('second')]
    const again = run(later, word, { idle: false })
    const cause = word === 'pause' ? 'goal-pause' : 'goal-clear'
    expect(again.ops).toEqual([])
    expect(again.effects).toEqual([{ type: 'stop-turn', thread: 'parent', cause, turn: first.id }])
    expect(again.result).toEqual(decided.result)
  })

  // Catches a goal armed on a model that cannot call tools (X2): the driver would start rounds the model cannot act in.
  // Only the error notice is written; pausing stays allowed.
  it('creates and resumes no goal on a model without tool calling', () => {
    const noTools = inputs({ models: { ...MODELS, supportsTools: false } })
    const written = (step: ReturnType<typeof run>) =>
      step.ops.map((op) => (op.type === 'append-record' ? op.record.type : op.type))
    const refused = { level: 'error', text: expect.stringContaining('the current model has no tool calling') }
    const created = decideGoalCommand(facts([]), noTools, 'ship it', 'req-1')
    expect(created.result).toEqual(refused)
    expect(written(created)).toEqual(['goal-notice'])
    const paused = [goalEntry(goal({ phase: 'paused', armed: false }))]
    const resumed = decideGoalCommand(facts(paused), noTools, 'resume', 'req-1')
    expect(resumed.result).toEqual(refused)
    expect(written(resumed)).toEqual(['goal-notice'])
    const pause = decideGoalCommand(facts([goalEntry(goal())]), noTools, 'pause', 'req-1')
    expect(pause.result).toEqual({ text: 'Goal paused.', level: 'info' })
  })

  // Catches a pause that stops when only a failed run's leftover inputs are queued: no run is going, and the stop
  // would withdraw the person's queued message.
  it('stops nothing when only leftover inputs are queued', () => {
    const leftovers = run([goalEntry(goal())], 'pause', { idle: false, leftoverInputs: 1 })
    expect(leftovers.effects.map((e) => e.type)).toEqual(['emit'])
    expect(leftovers.ops).not.toContainEqual(
      expect.objectContaining({ record: expect.objectContaining({ type: 'turn-stop' }) })
    )
  })
})
