import type { JsonValue } from '@cherrystudio/agent-runtime'

import { fieldsOf, numberField, stringField } from '../args'
import type { Effect, Step, TxOp } from '../decisions'
import { ensureDriver } from '../driver/jobs'
import type { CallKey, ConversationFacts, GoalBudget, GoalSnapshot, ToolResultFact } from '../facts'
import type { CallInputs, VerifierVerdict } from '../hostFacts'
import { armSeq, type Key, keys } from '../keys'
import {
  BLOCKED_REPORT,
  type BlockedStreak,
  blockedStreak,
  completionFailureCount,
  currentGoal,
  goalCounts,
  pendingRound,
  turnStarter
} from './goalHistory'
import {
  admitRound,
  COMPLETE_INSTRUCTION,
  COMPLETION_FAILURE,
  type CompletionFailureCode,
  createGoal,
  editGoal,
  errorResult,
  GOAL_COMPLETE_MESSAGE,
  GoalError,
  goalView,
  MAX_COMPLETION_FAILURES,
  refusing,
  resumeGoal,
  stopGoal,
  withCounts
} from './goalState'

type Facts = ConversationFacts
const ACTIONS = ['edit', 'pause', 'resume', 'complete', 'blocked'] as const
type Action = (typeof ACTIONS)[number]

const hasText = (value: string | undefined): value is string => value !== undefined && value.trim().length > 0
// 0 counts as omitted (weak models fill optional fields with it); negatives reach the limit checks.
const hasNumber = (value: number | undefined): value is number => value !== undefined && value !== 0
const budgetFrom = (args: JsonValue | undefined): GoalBudget | undefined => {
  const fields = fieldsOf(args)
  const tokens = numberField(fields, 'budget_tokens')
  const usd = numberField(fields, 'budget_usd')
  const budget = { ...(hasNumber(tokens) ? { tokens } : {}), ...(hasNumber(usd) ? { usd } : {}) }
  return budget.tokens === undefined && budget.usd === undefined ? undefined : budget
}

/** The goal record `next`, with the counts the history shows once it is written. */
export const goalRecord = (facts: Facts, next: GoalSnapshot, key: Key): TxOp => ({
  type: 'append-record',
  thread: facts.thread,
  record: { type: 'goal', value: withCounts(next, goalCounts(facts, next.id, next)) },
  key
})
export const viewText = (facts: Facts, goal: GoalSnapshot | undefined): string =>
  JSON.stringify(goalView(goal, goalCounts(facts, goal?.id ?? '', goal)))

export function requireMainAgent(facts: Facts): void {
  if (facts.lineage.kind === 'subagent')
    throw new GoalError(
      'Goals belong to the main agent; a subagent cannot read or change them. Finish the task you were given and report back.'
    )
}
export function requireGoal(facts: Facts): GoalSnapshot {
  const goal = currentGoal(facts.history)
  if (!goal) throw new GoalError('No goal is set.')
  return goal
}
function staleDetails(goal: GoalSnapshot): JsonValue {
  return {
    code: 'stale_goal_revision',
    goal_id: goal.id,
    revision: goal.revision,
    ...(goal.lastStop ? { last_stop: goal.lastStop } : {})
  }
}
function staleError(facts: Facts, goal: GoalSnapshot, completion: boolean): GoalError {
  return new GoalError(
    `Stale goal reference; current view: ${viewText(facts, goal)} Use goal_id "${goal.id}" and revision ${goal.revision}; do not reuse an earlier round reference.`,
    { details: staleDetails(goal), ...(completion ? { completionFailure: 'stale_goal_revision' } : {}) }
  )
}
function requireHumanTurn(facts: Facts, what: string): void {
  if (turnStarter(facts.history) !== 'human') throw new GoalError(`${what} needs a direct human request in this turn.`)
}

const step = (
  result: ToolResultFact,
  ops: readonly TxOp[] = [],
  effects: readonly Effect[] = []
): Step<ToolResultFact> => ({
  ops,
  effects,
  result
})

function completionFailure(
  facts: Facts,
  goal: GoalSnapshot,
  inputs: Pick<CallInputs, 'now'>,
  code: CompletionFailureCode,
  message: string,
  extra?: JsonValue
): Step<ToolResultFact> {
  const attempt = completionFailureCount(facts.history, goal.id) + 1
  const details: Record<string, JsonValue> = {
    ...fieldsOf(extra),
    [COMPLETION_FAILURE]: { code, attempt }
  }
  if (attempt < MAX_COMPLETION_FAILURES || goal.phase !== 'active')
    return step({ text: message, isError: true, details })
  const stopped = stopGoal(goal, { code: 'verification_exhausted', message }, inputs.now)
  return step(
    {
      text: `${message} The goal was blocked after ${attempt} failed completion attempts; no further automatic rounds will start.`,
      isError: true,
      details: { ...details, blocked: true, stop: { code: 'verification_exhausted' } }
    },
    [goalRecord(facts, stopped, keys.goalStop(goal.id, goal.revision, armSeq(facts.history, goal.id)))]
  )
}
const refused = (error: GoalError): Step<ToolResultFact> => step(errorResult(error.message, error.details))
/** A call that already wrote (a replay-safe rerun) answers with the current view, and the completion's instruction. */
function rerun(facts: Facts, call: CallKey): Step<ToolResultFact> | undefined {
  const key = keys.goalCall(call)
  const written = facts.history.find((entry) => entry.kind === 'record' && entry.key === key)
  if (written?.kind !== 'record' || written.record.type !== 'goal') return undefined
  const value = written.record.value
  const complete = !('cleared' in value) && value.lastStop?.code === 'complete'
  const view = viewText(facts, currentGoal(facts.history))
  return step({ text: complete ? `${view}\n${COMPLETE_INSTRUCTION}` : view, isError: false })
}

/** `get_goal` (D5). */
export const decideGetGoal = (facts: Facts): Step<ToolResultFact> =>
  refusing(() => {
    requireMainAgent(facts)
    return step({ text: viewText(facts, currentGoal(facts.history)), isError: false })
  }, refused)

/** `create_goal` (D5): only in a human turn and only without an unfinished goal; the driver starts round 1. */
export const decideCreateGoal = (facts: Facts, inputs: CallInputs, call: CallKey): Step<ToolResultFact> =>
  rerun(facts, call) ??
  refusing(() => {
    requireMainAgent(facts)
    requireHumanTurn(facts, 'create_goal')
    const existing = currentGoal(facts.history)
    if (existing && existing.phase !== 'complete')
      throw new GoalError('A goal is already set; edit, pause or clear it first.')
    const args = fieldsOf(inputs.args)
    const max = numberField(args, 'max_goal_rounds')
    const goal = createGoal(
      keys.goalFromCall(call),
      stringField(args, 'objective') ?? '',
      inputs.settings.goalDefaults,
      { ...(hasNumber(max) ? { maxGoalRounds: max } : {}), budget: budgetFrom(inputs.args) },
      inputs.now
    )
    const ops = [goalRecord(facts, goal, keys.goalCall(call)), ensureDriver(facts)]
    return step({ text: viewText(facts, goal), isError: false }, ops)
  }, refused)

/** Phase 1 of `update_goal(complete)`: what the host verifier must judge; phase 2 passes its verdict in `CallInputs`. */
export type VerifyDraft = {
  readonly verify: { readonly objective: string; readonly claim: { readonly evidence?: string } }
  /** Present when this call safely admitted its pending round before verification. */
  readonly reference?: { readonly goal_id: string; readonly revision: number }
}

type Write = (
  next: GoalSnapshot,
  text?: string,
  more?: readonly TxOp[],
  effects?: readonly Effect[]
) => Step<ToolResultFact>

/** `update_goal` (D5–D7): edit, pause, resume, complete (with the verifier's verdict) or blocked. */
export const decideUpdateGoal = (facts: Facts, inputs: CallInputs, call: CallKey): Step<ToolResultFact | VerifyDraft> =>
  rerun(facts, call) ??
  refusing<Step<ToolResultFact | VerifyDraft>>(
    () => {
      requireMainAgent(facts)
      const args = fieldsOf(inputs.args)
      const requestedId = stringField(args, 'goal_id')
      const requestedRevision = numberField(args, 'revision')
      const base = requireGoal(facts)
      const action = stringField(args, 'action') as Action | undefined
      if (!action || !ACTIONS.includes(action))
        throw new GoalError('action must be one of edit, pause, resume, complete, blocked')
      const objective = stringField(args, 'objective')
      const max = numberField(args, 'max_goal_rounds')
      const budget = budgetFrom(inputs.args)
      const extras = hasText(objective) || hasNumber(max) || budget !== undefined
      if (action !== 'edit' && extras) throw new GoalError('objective and limits are valid only with action edit')
      if (action !== 'blocked' && hasText(stringField(args, 'blocked_reason')))
        throw new GoalError('blocked_reason is valid only with action blocked')
      const countCompletion = action === 'complete' && inputs.verdict === undefined
      if (requestedId !== base.id) throw staleError(facts, base, countCompletion)
      // A new `complete` call on a complete goal is an idempotent no-op: no verifier, no revision change.
      if (action === 'complete' && base.phase === 'complete')
        return step({ text: `${viewText(facts, base)}\n${COMPLETE_INSTRUCTION}`, isError: false })
      if (action === 'blocked' && base.phase === 'complete') throw new GoalError(GOAL_COMPLETE_MESSAGE)
      const pending = pendingRound(facts.history, base)
      const canAdmit =
        pending !== undefined && (requestedRevision === base.revision || requestedRevision === base.revision + 1)
      if (!canAdmit && requestedRevision !== base.revision) throw staleError(facts, base, countCompletion)
      const goal = canAdmit && pending ? admitRound(base, pending, inputs.now) : base
      const prepOps: TxOp[] = canAdmit && pending ? [goalRecord(facts, goal, keys.goalAdmit(pending.id))] : []
      const prepEffects: Effect[] =
        canAdmit && pending
          ? [{ type: 'emit', event: { type: 'goal-round', thread: facts.thread, round: pending } }]
          : []
      const write: Write = (next, text, more = [], effects = []) =>
        step(
          { text: text ?? viewText(facts, next), isError: false },
          [...prepOps, goalRecord(facts, next, keys.goalCall(call)), ...more],
          [...prepEffects, ...effects]
        )
      const usage = goalCounts(facts, goal.id).usage
      switch (action) {
        case 'edit': {
          requireHumanTurn(facts, 'edit')
          if (!extras) throw new GoalError('edit needs an objective, max_goal_rounds, budget_tokens or budget_usd')
          const patch = {
            ...(hasText(objective) ? { objective } : {}),
            ...(hasNumber(max) ? { maxGoalRounds: max } : {}),
            budget
          }
          return write(editGoal(goal, patch, inputs.settings.goalDefaults.maxGoalRoundsCeiling, inputs.now, usage))
        }
        case 'pause':
          requireHumanTurn(facts, 'pause')
          if (goal.phase === 'complete') throw new GoalError(GOAL_COMPLETE_MESSAGE)
          if (goal.phase === 'paused') return step({ text: viewText(facts, goal), isError: false })
          return write(stopGoal(goal, { code: 'paused_by_user' }, inputs.now))
        case 'resume': {
          requireHumanTurn(facts, 'resume')
          const next = resumeGoal(goal, inputs.now, usage)
          return next === goal
            ? step({ text: viewText(facts, goal), isError: false })
            : write(next, undefined, [ensureDriver(facts)])
        }
        case 'complete': {
          const evidence = stringField(args, 'evidence')
          const claim = hasText(evidence) ? { evidence: evidence.trim() } : {}
          if (!inputs.verdict)
            return {
              ops: prepOps,
              effects: prepEffects,
              result: {
                verify: { objective: goal.objective, claim },
                ...(canAdmit ? { reference: { goal_id: goal.id, revision: goal.revision } } : {})
              }
            }
          return completeGoal(facts, inputs, goal, inputs.verdict, write)
        }
        case 'blocked':
          return blockGoal(facts, inputs, goal, stringField(args, 'blocked_reason'), write)
      }
    },
    (error) => {
      if (error.completionFailure) {
        const goal = currentGoal(facts.history)
        if (goal) return completionFailure(facts, goal, inputs, error.completionFailure, error.message, error.details)
      }
      return refused(error)
    }
  )

function completeGoal(
  facts: Facts,
  inputs: CallInputs,
  goal: GoalSnapshot,
  verdict: VerifierVerdict,
  write: Write
): Step<ToolResultFact> {
  if (verdict.verdict === 'not_met')
    return completionFailure(facts, goal, inputs, 'verification_not_met', `Not complete yet: ${verdict.reason}`, {
      code: 'verification_not_met',
      goal_id: goal.id,
      revision: goal.revision
    })
  if (verdict.verdict === 'impossible')
    return write(stopGoal(goal, { code: 'model_blocked', message: verdict.reason }, inputs.now))
  const next = stopGoal(goal, { code: 'complete' }, inputs.now)
  return write(next, `${viewText(facts, next)}\n${COMPLETE_INSTRUCTION}`)
}

/** Without a person in the turn, the same condition must be reported in `blockedAfter` consecutive goal rounds (X15). */
function blockGoal(facts: Facts, inputs: CallInputs, goal: GoalSnapshot, reason: string | undefined, write: Write) {
  if (!hasText(reason)) throw new GoalError('blocked needs blocked_reason: the concrete condition that persisted.')
  if (goal.phase === 'blocked') return step({ text: viewText(facts, goal), isError: false })
  if (turnStarter(facts.history) !== 'human') {
    const round = goal.roundsStarted
    const streak = blockedStreak(facts.history)
    const report: BlockedStreak =
      streak.round === round ? streak : { round, count: streak.round === round - 1 ? streak.count + 1 : 1 }
    const needed = inputs.settings.goalDefaults.blockedAfter
    if (report.count < needed)
      return step({
        text: `Keep trying; if the same condition still blocks you in round ${round + needed - report.count}, report it again (${report.count}/${needed}).`,
        isError: true,
        details: { [BLOCKED_REPORT]: report }
      })
  }
  return write(stopGoal(goal, { code: 'model_blocked', message: reason.trim() }, inputs.now))
}

/** The result text when the host verifier failed. */
export const unverifiedText = (reason: string): string =>
  `Completion could not be verified (${reason}); keep working or report a blocker.`

export type FatalVerifierFailureKind = 'context_exhausted' | 'verification_error'
export type VerifierFailureKind = FatalVerifierFailureKind | 'verifier_unavailable'
const CONTEXT_FAILURE =
  /context[_ -]?length[_ -]?exceeded|context[ _-](?:window|limit|length)|maximum context|prompt (?:is )?too long|input (?:is )?too long|too many (?:input )?tokens|token limit/i
const IRRECOVERABLE_VERIFIER_FAILURE =
  /invalid api key|incorrect api key|authentication (?:failed|error)|unauthorized|forbidden|permission denied|\b(?:401|403)\b|model (?:not found|does not exist|not supported|unsupported)|unknown model|unsupported model|invalid model/i

/** Classify a verifier failure: context overflow and hard auth/model errors block at once; others are bounded. */
export function classifyVerifierFailure(
  reason: string
):
  | { readonly code: FatalVerifierFailureKind; readonly fatal: true }
  | { readonly code: 'verifier_unavailable'; readonly fatal: false } {
  if (CONTEXT_FAILURE.test(reason)) return { code: 'context_exhausted', fatal: true }
  if (IRRECOVERABLE_VERIFIER_FAILURE.test(reason)) return { code: 'verification_error', fatal: true }
  return { code: 'verifier_unavailable', fatal: false }
}

/**
 * Decide after the host verifier threw. A fatal failure blocks the active goal at once without marking it complete;
 * a transient failure is counted independently of unrelated tool progress and blocks after the bounded attempts.
 */
export function decideVerifierFailure(
  facts: Facts,
  inputs: CallInputs,
  _call: CallKey,
  reason: string
): Step<ToolResultFact> {
  const goal = currentGoal(facts.history)
  return refusing(() => {
    requireMainAgent(facts)
    if (!goal) throw new GoalError(`No goal is set; completion could not be verified (${reason}).`)
    const args = fieldsOf(inputs.args)
    if (stringField(args, 'goal_id') !== goal.id || numberField(args, 'revision') !== goal.revision)
      throw staleError(facts, goal, false)
    const failure = classifyVerifierFailure(reason)
    const text = unverifiedText(reason)
    if (failure.fatal) {
      const stopped = stopGoal(goal, { code: failure.code, message: reason }, inputs.now)
      return step(
        errorResult(text, {
          code: failure.code,
          goal_id: goal.id,
          revision: goal.revision,
          blocked: true
        }),
        [goalRecord(facts, stopped, keys.goalStop(goal.id, goal.revision, armSeq(facts.history, goal.id)))]
      )
    }
    return completionFailure(facts, goal, inputs, 'verifier_unavailable', text, {
      code: 'verifier_unavailable',
      goal_id: goal.id,
      revision: goal.revision
    })
  }, refused)
}
