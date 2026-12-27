import type { Effect, Step, StopCause, TxOp } from '../decisions'
import { ensureDriver } from '../driver/jobs'
import type { ConversationFacts, GoalNotice, GoalSnapshot } from '../facts'
import type { CallInputs } from '../hostFacts'
import { keys } from '../keys'
import { goalChildStops } from '../subagents/subagentDecisions'
import { runningBackground } from '../subagents/subagentLedger'
import { runActive, stoppedTurn } from '../turns'
import { currentGoal, goalCounts, pendingRound } from './goalHistory'
import {
  createGoal,
  editGoal,
  GOAL_COMPLETE_MESSAGE,
  GoalError,
  refusing,
  resumeGoal,
  statusText,
  stopGoal
} from './goalState'
import { goalRecord, requireGoal } from './goalTools'

const goalActions = {
  pause: 'pause',
  resume: 'resume',
  stop: 'stop',
  clear: 'clear',
  edit: 'edit',
  rounds: 'rounds',
  budget: 'budget'
} as const
const CONTROL_WORDS: ReadonlySet<string> = new Set([
  goalActions.pause,
  goalActions.resume,
  goalActions.stop,
  goalActions.clear
])
export const goalCommandDescriptor = {
  name: 'goal',
  description: 'Set a goal to work toward until it is completed',
  argumentHint: '',
  builtin: true,
  goalStatus: true,
  subcommands: Object.values(goalActions)
} as const
const NUMBER = /^-?\d+(?:\.\d+)?$/
/** As `onOpen` stops a goal there: a goal's rounds need a model that can call tools. */
const NO_TOOL_CALLING = 'No goal can run here: the current model has no tool calling.'

/**
 * A `/goal` request the host repeats gets the notice it already got, with nothing decided or written again. A pause or
 * clear that recorded a stop stops the turn that record names once more (H2), in case its first stop never ran.
 */
function repeated(facts: ConversationFacts, text: string, requestKey: string): Step<GoalNotice> | undefined {
  const key = keys.goalNotice(requestKey)
  if (!facts.keysSeen.has(key)) return undefined
  const saved = facts.history.find((entry) => entry.kind === 'record' && entry.key === key)
  if (saved?.kind !== 'record' || saved.record.type !== 'goal-notice') return undefined
  const stop = keys.turnStop(requestKey)
  const turn = facts.keysSeen.has(stop) ? stoppedTurn(facts.history, stop) : undefined
  const word = text.trim().split(/\s+/, 1)[0].toLowerCase()
  const cause: StopCause =
    word === goalActions.clear
      ? 'goal-clear'
      : word === goalActions.stop
        ? 'goal-stop'
        : word === goalActions.edit
          ? 'goal-edit'
          : 'goal-pause'
  const effects: Effect[] = turn === undefined ? [] : [{ type: 'stop-turn', thread: facts.thread, cause, turn }]
  return { ops: [], effects, result: saved.record.value }
}

/**
 * `/goal` (D4): `[<objective> | edit <objective> | pause | resume | stop | clear | rounds <n> | budget <tokens|$usd>]`.
 * Every answer is a notice for the host, never a model turn; `requestKey` is the host's key for this command.
 */
export function decideGoalCommand(
  facts: ConversationFacts,
  inputs: CallInputs,
  text: string,
  requestKey: string
): Step<GoalNotice> {
  const again = repeated(facts, text, requestKey)
  if (again) return again
  const notice = (
    value: string,
    level: GoalNotice['level'] = 'info',
    ops: readonly TxOp[] = [],
    effects: readonly Effect[] = []
  ): Step<GoalNotice> => ({
    ops: [
      ...ops,
      {
        type: 'append-record',
        thread: facts.thread,
        record: { type: 'goal-notice', value: { text: value, level } },
        key: keys.goalNotice(requestKey)
      }
    ],
    effects: [
      ...effects,
      { type: 'emit', event: { type: 'goal-notice', thread: facts.thread, requestKey, notice: { text: value, level } } }
    ],
    result: { text: value, level }
  })
  const write = (next: GoalSnapshot) => goalRecord(facts, next, keys.goalCommand(requestKey))
  const { goalDefaults } = inputs.settings
  return refusing(
    () => {
      const input = text.trim()
      const goal = currentGoal(facts.history)
      const usage = () => goalCounts(facts, goal?.id ?? '').usage
      if (input === '')
        return notice(
          goal
            ? statusText(goal, usage(), runningBackground(facts).length)
            : 'No goal is set. Use /goal <objective> to create one.'
        )
      const word = input.split(/\s+/, 1)[0]
      const keyword = word.toLowerCase()
      const value = input.slice(word.length).trim()
      // Only an active, armed goal drives the running turn; otherwise the turn is the person's to keep. Inputs a
      // failed run left are no run: stopping then would withdraw a person's queued message.
      const stopTurn = (
        current: GoalSnapshot,
        cause: 'goal-pause' | 'goal-clear' | 'goal-stop' | 'goal-edit'
      ): { ops: TxOp[]; effects: Effect[] } => {
        if (current.phase !== 'active' || !current.armed || !runActive(facts.live)) return { ops: [], effects: [] }
        const key = keys.turnStop(requestKey)
        const turn = stoppedTurn(facts.history, key)
        return {
          ops: [
            {
              type: 'append-record',
              thread: facts.thread,
              record: { type: 'turn-stop', value: { cause: 'goal-command', at: inputs.now } },
              key
            }
          ],
          effects: turn === undefined ? [] : [{ type: 'stop-turn', thread: facts.thread, cause, turn }]
        }
      }
      if (CONTROL_WORDS.has(keyword) && value === '') {
        const current = requireGoal(facts)
        const manualStop = () => goalChildStops(facts, current.id)
        if (keyword === goalActions.pause) {
          if (current.phase === 'complete') throw new GoalError(GOAL_COMPLETE_MESSAGE)
          if (current.phase === 'paused') return notice('Goal is already paused.')
          const stop = stopTurn(current, 'goal-pause')
          return notice(
            'Goal paused.',
            'info',
            [write(stopGoal(current, { code: 'paused_by_user' }, inputs.now)), ...stop.ops],
            stop.effects
          )
        }
        if (keyword === goalActions.stop) {
          if (current.phase === 'complete') throw new GoalError(GOAL_COMPLETE_MESSAGE)
          if (current.phase === 'blocked' && current.lastStop?.code === 'manual_stopped')
            return notice('Goal is already stopped.')
          const stop = stopTurn(current, 'goal-stop')
          const children = manualStop()
          return notice(
            'Goal stopped manually.',
            'info',
            [
              write(
                stopGoal(current, { code: 'manual_stopped', message: 'Stopped manually by the user.' }, inputs.now)
              ),
              ...stop.ops,
              ...children.ops
            ],
            [...stop.effects, ...children.effects]
          )
        }
        if (keyword === goalActions.clear) {
          const stop = stopTurn(current, 'goal-clear')
          const tombstone: TxOp = {
            type: 'append-record',
            thread: facts.thread,
            record: {
              type: 'goal',
              value: { id: current.id, revision: current.revision + 1, cleared: true, at: inputs.now }
            },
            key: keys.goalCommand(requestKey)
          }
          return notice('Goal cleared.', 'info', [tombstone, ...stop.ops], stop.effects)
        }
        const next = resumeGoal(current, inputs.now, usage())
        if (next === current) return notice('Goal is already active.')
        if (inputs.models?.supportsTools === false) throw new GoalError(NO_TOOL_CALLING)
        return notice('Goal resumed.', 'info', [write(next), ensureDriver(facts)])
      }
      // With no goal to edit, a leading "edit" followed by text is part of a new objective.
      if (keyword === goalActions.edit && (goal || value === '')) {
        const current = requireGoal(facts)
        const next = editGoal(current, { objective: value }, goalDefaults.maxGoalRoundsCeiling, inputs.now, usage())
        const stop = pendingRound(facts.history, current) ? { ops: [], effects: [] } : stopTurn(current, 'goal-edit')
        return notice('Goal objective updated.', 'info', [write(next), ...stop.ops], stop.effects)
      }
      if (keyword === goalActions.rounds && NUMBER.test(value)) {
        const next = editGoal(
          requireGoal(facts),
          { maxGoalRounds: Number(value) },
          goalDefaults.maxGoalRoundsCeiling,
          inputs.now,
          usage()
        )
        return notice(`Round cap set to ${next.maxGoalRounds}.`, 'info', [write(next)])
      }
      if (keyword === goalActions.budget && NUMBER.test(value.replace(/^\$/, ''))) {
        const budget = value.startsWith('$') ? { usd: Number(value.slice(1)) } : { tokens: Number(value) }
        const next = editGoal(requireGoal(facts), { budget }, goalDefaults.maxGoalRoundsCeiling, inputs.now, usage())
        return notice('Budget updated.', 'info', [write(next)])
      }
      if (goal && goal.phase !== 'complete')
        throw new GoalError('A goal is already set; use /goal edit, /goal pause or /goal clear first.')
      if (inputs.models?.supportsTools === false) throw new GoalError(NO_TOOL_CALLING)
      const created = createGoal(keys.goalFromCommand(requestKey), input, goalDefaults, {}, inputs.now)
      return notice('Goal created.', 'info', [write(created), ensureDriver(facts)])
    },
    (error) => notice(error.message, 'error')
  )
}
