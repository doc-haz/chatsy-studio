import { createHash } from 'node:crypto'
import { Transform } from 'node:stream'

const text = (value) => ({ type: 'text', delta: value })
const reasoning = (value) => ({ type: 'reasoning', delta: value })

/**
 * Minimal CHATSY-owned contract spike. This is not a production SDK nor an API
 * proposal to expose to consumers without a separate architecture review.
 */
export const finishReasons = Object.freeze({
  stop: 'stop',
  tool_use: 'tool-calls',
  max_tokens: 'length',
  cancelled: 'cancelled'
})

function scriptFor(call) {
  if (call === 0) {
    return [
      reasoning('Need '),
      reasoning('lookup.'),
      text('Let me '),
      text('check.'),
      { type: 'tool-start', id: 'call_1', name: 'lookup' },
      { type: 'tool-arguments', id: 'call_1', delta: '{"query":' },
      { type: 'tool-arguments', id: 'call_1', delta: '"chatsy"}' },
      { type: 'usage', inputTokens: 120, outputTokens: 22, reasoningTokens: 8 },
      { type: 'end', reason: 'tool_use' }
    ]
  }
  return [
    reasoning('The tool returned '),
    reasoning('42.'),
    text('The answer '),
    text('is 42.'),
    { type: 'usage', inputTokens: 180, outputTokens: 12, reasoningTokens: 6 },
    { type: 'end', reason: 'stop' }
  ]
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error('aborted'))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort)
      resolve()
    }, ms)
    const abort = () => {
      clearTimeout(timer)
      reject(signal.reason ?? new Error('aborted'))
    }
    signal?.addEventListener('abort', abort, { once: true })
  })
}

function mapFinish(reason) {
  return finishReasons[reason] ?? 'unknown'
}

function normalizedError(error) {
  const status = Number.isInteger(error?.status) ? error.status : undefined
  const rawKind = String(error?.kind ?? error?.type ?? error?.code ?? '').toLowerCase()
  let code = 'unknown'
  if (rawKind.includes('rate_limit') || status === 429) code = 'rate_limit'
  else if (rawKind.includes('auth') || status === 401 || status === 403) code = 'auth'
  else if (rawKind.includes('context') || rawKind.includes('too_many_tokens') || status === 413)
    code = 'context_length'
  else if (rawKind.includes('invalid') || status === 400 || status === 422) code = 'invalid_request'
  else if (status !== undefined && status >= 500) code = 'provider'
  return {
    code,
    retryable: code === 'rate_limit' || code === 'provider',
    ...(status === undefined ? {} : { status }),
    message: String(error?.message ?? error?.detail ?? 'Provider request failed'),
    ...(typeof error?.requestId === 'string' ? { requestId: error.requestId } : {})
  }
}

/** Adapter A maps canonical messages to a content-block chat-completions-like SDK. */
export function toWireA(request) {
  return {
    model: request.model,
    messages: request.messages.map((message) => {
      if (message.role === 'tool') {
        return {
          role: 'tool',
          content: message.parts.map((part) => ({
            type: 'tool_result',
            tool_use_id: part.callId,
            name: part.name,
            content: JSON.stringify(part.result),
            is_error: Boolean(part.isError)
          }))
        }
      }
      return {
        role: message.role,
        content: message.parts.map((part) => {
          switch (part.type) {
            case 'text':
              return { type: 'text', text: part.text }
            case 'image':
              return { type: 'image', mimeType: part.mediaType, data: part.data }
            case 'reasoning':
              return { type: 'thinking', thinking: part.text }
            case 'tool-call':
              return { type: 'tool_call', id: part.callId, name: part.name, arguments: part.arguments }
            case 'tool-result':
              return {
                type: 'tool_result',
                tool_use_id: part.callId,
                name: part.name,
                content: JSON.stringify(part.result),
                is_error: Boolean(part.isError)
              }
            default:
              throw new Error(`Unsupported canonical part ${part.type}`)
          }
        })
      }
    }),
    tools: request.tools?.map((tool) => ({
      name: tool.name,
      description: tool.description,
      input_schema: tool.inputSchema
    })),
    ...(request.reasoning
      ? {
          thinking: {
            type: 'enabled',
            effort: request.reasoning.effort,
            budget_tokens: request.reasoning.budgetTokens
          }
        }
      : {})
  }
}

/** Adapter B maps the same canonical messages to a different streaming SDK grammar. */
export function toWireB(request) {
  return {
    model: request.model,
    input: request.messages.map((message) => {
      if (message.role === 'system') {
        return { kind: 'instructions', text: message.parts.map((part) => part.text).join('\n') }
      }
      if (message.role === 'user') {
        return {
          kind: 'user',
          content: message.parts.map((part) =>
            part.type === 'text'
              ? { type: 'input_text', text: part.text }
              : { type: 'input_image', mime_type: part.mediaType, data_base64: part.data }
          )
        }
      }
      if (message.role === 'assistant') {
        return {
          kind: 'model',
          content: message.parts.map((part) => {
            switch (part.type) {
              case 'reasoning':
                return { type: 'reasoning_text', text: part.text }
              case 'text':
                return { type: 'output_text', text: part.text }
              case 'tool-call':
                return {
                  type: 'tool_call',
                  call_id: part.callId,
                  name: part.name,
                  arguments_json: JSON.stringify(part.arguments)
                }
              default:
                throw new Error(`Unsupported assistant part ${part.type}`)
            }
          })
        }
      }
      if (message.role === 'tool') {
        return {
          kind: 'tool_response',
          items: message.parts.map((part) => ({
            call_id: part.callId,
            name: part.name,
            output_json: JSON.stringify(part.result),
            is_error: Boolean(part.isError)
          }))
        }
      }
      throw new Error(`Unsupported canonical role ${message.role}`)
    }),
    tools: request.tools?.map((tool) => ({
      type: 'function',
      name: tool.name,
      description: tool.description,
      parameters: tool.inputSchema
    })),
    reasoning: request.reasoning
      ? { effort: request.reasoning.effort, max_tokens: request.reasoning.budgetTokens }
      : undefined,
    stream: true
  }
}

/** Raw simulated SDK A: callback-like result objects rendered as a generator for this spike. */
export class MockSdkA {
  constructor(mode = 'normal') {
    this.mode = mode
    this.requests = []
    this.lastSignal = undefined
    this.calls = 0
  }

  async *generate(wire, { signal } = {}) {
    const call = this.calls++
    this.requests.push(wire)
    this.lastSignal = signal
    if (this.mode === 'rate_limit') {
      const error = new Error('Rate limit exceeded (simulated)')
      error.status = 429
      error.type = 'rate_limit_error'
      error.requestId = 'a-rate-limit'
      throw error
    }
    if (this.mode === 'auth') {
      const error = new Error('Authentication failed (simulated)')
      error.status = 401
      error.type = 'authentication_error'
      error.requestId = 'a-auth'
      throw error
    }
    if (this.mode === 'slow') {
      yield { kind: 'reasoning_delta', delta: 'About to answer.' }
      yield { kind: 'text_delta', delta: 'partial' }
      await wait(2000, signal)
      yield { kind: 'text_delta', delta: 'must-not-arrive' }
      return
    }
    for (const step of scriptFor(call)) {
      if (step.type === 'reasoning') yield { kind: 'reasoning_delta', delta: step.delta }
      else if (step.type === 'text') yield { kind: 'text_delta', delta: step.delta }
      else if (step.type === 'tool-start') yield { kind: 'tool_start', id: step.id, name: step.name }
      else if (step.type === 'tool-arguments')
        yield { kind: 'tool_arguments_delta', id: step.id, delta: step.delta }
      else if (step.type === 'usage')
        yield {
          kind: 'usage',
          promptTokens: step.inputTokens,
          completionTokens: step.outputTokens,
          reasoningTokens: step.reasoningTokens
        }
      else if (step.type === 'end') yield { kind: 'end', finish: step.reason }
    }
  }
}

/** Raw simulated SDK B: a different event vocabulary and cumulative usage field names. */
export class MockSdkB {
  constructor(mode = 'normal') {
    this.mode = mode
    this.requests = []
    this.lastSignal = undefined
    this.calls = 0
  }

  async *stream(wire, { signal } = {}) {
    const call = this.calls++
    this.requests.push(wire)
    this.lastSignal = signal
    yield { event: 'begin', version: 1 }
    if (this.mode === 'rate_limit' || this.mode === 'auth') {
      const auth = this.mode === 'auth'
      yield {
        event: 'failure',
        payload: {
          status: auth ? 401 : 429,
          kind: auth ? 'authentication_failed' : 'rate_limited',
          detail: auth ? 'Authentication failed (simulated)' : 'Rate limit exceeded (simulated)',
          requestId: auth ? 'b-auth' : 'b-rate-limit'
        }
      }
      return
    }
    if (this.mode === 'slow') {
      yield { event: 'thought', delta: 'About to answer.' }
      yield { event: 'word', delta: 'partial' }
      await wait(2000, signal)
      yield { event: 'word', delta: 'must-not-arrive' }
      return
    }
    for (const step of scriptFor(call)) {
      if (step.type === 'reasoning') yield { event: 'thought', delta: step.delta }
      else if (step.type === 'text') yield { event: 'word', delta: step.delta }
      else if (step.type === 'tool-start') yield { event: 'call_descriptor', id: step.id, name: step.name }
      else if (step.type === 'tool-arguments')
        yield { event: 'call_arguments', id: step.id, partial: step.delta }
      else if (step.type === 'usage')
        yield {
          event: 'accounting',
          input: step.inputTokens,
          output: step.outputTokens,
          thought: step.reasoningTokens
        }
      else if (step.type === 'end') yield { event: 'complete', reason: step.reason }
    }
  }
}

function baseClient(stream) {
  return { stream }
}

export function createClientA(raw) {
  let turn = 0
  return baseClient(async function* stream(request, { signal } = {}) {
    const requestId = `turn-${turn++}`
    if (signal?.aborted) {
      yield { type: 'finish', reason: 'cancelled', requestId }
      return
    }
    yield { type: 'start', requestId }
    let tool
    try {
      for await (const event of raw.generate(toWireA(request), { signal })) {
        if (signal?.aborted) {
          yield { type: 'finish', reason: 'cancelled', requestId }
          return
        }
        if (event.kind === 'reasoning_delta') yield { type: 'reasoning-delta', delta: event.delta }
        else if (event.kind === 'text_delta') yield { type: 'text-delta', delta: event.delta }
        else if (event.kind === 'tool_start') tool = { id: event.id, name: event.name, rawArgs: '' }
        else if (event.kind === 'tool_arguments_delta') tool.rawArgs += event.delta
        else if (event.kind === 'usage')
          yield {
            type: 'usage',
            usage: {
              inputTokens: event.promptTokens,
              outputTokens: event.completionTokens,
              reasoningTokens: event.reasoningTokens
            }
          }
        else if (event.kind === 'end') {
          if (tool) {
            yield {
              type: 'tool-call',
              id: tool.id,
              name: tool.name,
              arguments: JSON.parse(tool.rawArgs)
            }
            tool = undefined
          }
          yield { type: 'finish', reason: mapFinish(event.finish), requestId }
          return
        }
      }
      if (signal?.aborted) {
        yield { type: 'finish', reason: 'cancelled', requestId }
        return
      }
      yield {
        type: 'error',
        error: { code: 'provider', retryable: false, message: 'Upstream stream ended without a terminal event' }
      }
    } catch (error) {
      if (signal?.aborted) {
        yield { type: 'finish', reason: 'cancelled', requestId }
        return
      }
      yield { type: 'error', error: normalizedError(error) }
    }
  })
}

export function createClientB(raw) {
  let turn = 0
  return baseClient(async function* stream(request, { signal } = {}) {
    const requestId = `turn-${turn++}`
    if (signal?.aborted) {
      yield { type: 'finish', reason: 'cancelled', requestId }
      return
    }
    yield { type: 'start', requestId }
    let tool
    try {
      for await (const event of raw.stream(toWireB(request), { signal })) {
        if (signal?.aborted) {
          yield { type: 'finish', reason: 'cancelled', requestId }
          return
        }
        if (event.event === 'thought') yield { type: 'reasoning-delta', delta: event.delta }
        else if (event.event === 'word') yield { type: 'text-delta', delta: event.delta }
        else if (event.event === 'call_descriptor') tool = { id: event.id, name: event.name, rawArgs: '' }
        else if (event.event === 'call_arguments') tool.rawArgs += event.partial
        else if (event.event === 'accounting')
          yield {
            type: 'usage',
            usage: {
              inputTokens: event.input,
              outputTokens: event.output,
              reasoningTokens: event.thought
            }
          }
        else if (event.event === 'failure') {
          yield { type: 'error', error: normalizedError(event.payload) }
          return
        } else if (event.event === 'complete') {
          if (tool) {
            yield {
              type: 'tool-call',
              id: tool.id,
              name: tool.name,
              arguments: JSON.parse(tool.rawArgs)
            }
            tool = undefined
          }
          yield { type: 'finish', reason: mapFinish(event.reason), requestId }
          return
        }
      }
      if (signal?.aborted) {
        yield { type: 'finish', reason: 'cancelled', requestId }
        return
      }
      yield {
        type: 'error',
        error: { code: 'provider', retryable: false, message: 'Upstream stream ended without a terminal event' }
      }
    } catch (error) {
      if (signal?.aborted) {
        yield { type: 'finish', reason: 'cancelled', requestId }
        return
      }
      yield { type: 'error', error: normalizedError(error) }
    }
  })
}

/**
 * The consumer only knows this normalized stream contract. It never imports an
 * underlying SDK or provider wire type.
 */
export async function collectTurn(client, request, { signal, onEvent } = {}) {
  const events = []
  let text = ''
  let reasoning = ''
  const toolCalls = []
  let usage
  let finish = 'unknown'
  let error
  for await (const event of client.stream(request, { signal })) {
    events.push(event)
    onEvent?.(event)
    if (event.type === 'text-delta') text += event.delta
    else if (event.type === 'reasoning-delta') reasoning += event.delta
    else if (event.type === 'tool-call') toolCalls.push({ id: event.id, name: event.name, arguments: event.arguments })
    else if (event.type === 'usage') usage = event.usage
    else if (event.type === 'finish') {
      finish = event.reason
      break
    } else if (event.type === 'error') {
      finish = 'error'
      error = event.error
      break
    }
  }
  return {
    events,
    text,
    reasoning,
    toolCalls,
    ...(usage ? { usage } : {}),
    finish,
    ...(error ? { error } : {})
  }
}

/**
 * One unchanged consumer path works with either adapter and a caller-owned tool.
 */
export async function runConversation(client, request, { signal, tools = {} } = {}) {
  const messages = structuredClone(request.messages)
  const turns = []
  const executed = []
  const usage = { inputTokens: 0, outputTokens: 0, reasoningTokens: 0 }
  for (let round = 0; round < 4; round++) {
    const turn = await collectTurn(client, { ...request, messages: structuredClone(messages) }, { signal })
    turns.push(turn)
    if (turn.usage) {
      usage.inputTokens += turn.usage.inputTokens
      usage.outputTokens += turn.usage.outputTokens
      usage.reasoningTokens += turn.usage.reasoningTokens
    }
    if (turn.error) return { status: 'error', error: turn.error, turns, executed, usage }
    if (turn.finish === 'cancelled') return { status: 'cancelled', turns, executed, usage }
    if (turn.finish !== 'tool-calls') {
      return { status: 'completed', text: turn.text, turns, executed, usage }
    }
    const parts = []
    if (turn.reasoning) parts.push({ type: 'reasoning', text: turn.reasoning })
    if (turn.text) parts.push({ type: 'text', text: turn.text })
    const results = []
    for (const call of turn.toolCalls) {
      parts.push({ type: 'tool-call', callId: call.id, name: call.name, arguments: call.arguments })
      const handler = tools[call.name]
      if (!handler) {
        return {
          status: 'error',
          error: { code: 'unknown_tool', retryable: false, message: `No tool handler for ${call.name}` },
          turns,
          executed,
          usage
        }
      }
      let result
      let isError = false
      try {
        result = await handler(call.arguments)
      } catch (error) {
        result = { message: error instanceof Error ? error.message : String(error) }
        isError = true
      }
      const receipt = { callId: call.id, name: call.name, result, isError }
      results.push({ type: 'tool-result', ...receipt })
      executed.push(receipt)
    }
    messages.push({ role: 'assistant', parts }, { role: 'tool', parts: results })
  }
  return {
    status: 'error',
    error: { code: 'max_rounds', retryable: false, message: 'Tool loop exceeded four rounds' },
    turns,
    executed,
    usage
  }
}

export function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

export function sampleRequest() {
  return {
    model: 'simulated-chatsy-model',
    messages: [
      { role: 'system', parts: [{ type: 'text', text: 'You are a precise assistant.' }] },
      {
        role: 'user',
        parts: [
          { type: 'text', text: 'Find the answer for chatsy.' },
          { type: 'image', mediaType: 'image/png', data: 'iVBORw0KGgo=' }
        ]
      }
    ],
    tools: [
      {
        name: 'lookup',
        description: 'Look up a demo fact.',
        inputSchema: {
          type: 'object',
          properties: { query: { type: 'string' } },
          required: ['query'],
          additionalProperties: false
        }
      }
    ],
    reasoning: { effort: 'high', budgetTokens: 2048 }
  }
}

/**
 * Narrow transport-boundary experiment for the Claude Agent SDK host-only idle
 * frame. These functions model the published SDK's filtering, not a production
 * compatibility layer.
 */
export function createHostOnlyWireShim() {
  let buffered = ''
  const handleLine = (line) => {
    if (!line.trim()) return ''
    const message = JSON.parse(line)
    if (
      message.type === 'system' &&
      message.subtype === 'session_state_changed' &&
      message.sdk_host_only === true
    ) {
      delete message.sdk_host_only
    }
    return `${JSON.stringify(message)}\n`
  }
  return new Transform({
    transform(chunk, _encoding, callback) {
      buffered += chunk.toString('utf8')
      const lines = buffered.split('\n')
      buffered = lines.pop() ?? ''
      try {
        callback(null, lines.map(handleLine).join(''))
      } catch (error) {
        callback(error)
      }
    },
    flush(callback) {
      try {
        callback(null, handleLine(buffered))
      } catch (error) {
        callback(error)
      }
    }
  })
}

/** Mirrors the published SDK clause: skip sdk_host_only session_state_changed frames. */
export async function readPublishedSdkMessages(stream) {
  let buffered = ''
  const messages = []
  for await (const chunk of stream) {
    buffered += chunk.toString('utf8')
    const lines = buffered.split('\n')
    buffered = lines.pop() ?? ''
    for (const line of lines) {
      if (!line.trim()) continue
      const message = JSON.parse(line)
      if (
        message.type === 'system' &&
        message.subtype === 'session_state_changed' &&
        message.sdk_host_only === true
      ) {
        continue
      }
      messages.push(message)
    }
  }
  if (buffered.trim()) throw new Error('unterminated simulated SDK frame')
  return messages
}

export function hostOnlyIdleScenario() {
  return [
    { type: 'system', subtype: 'session_state_changed', state: 'busy' },
    { type: 'system', subtype: 'session_state_changed', state: 'idle', sdk_host_only: true },
    { type: 'assistant', message: { content: [{ type: 'text', text: 'finished' }] } }
  ]
}
