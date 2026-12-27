import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import test from 'node:test'

import {
  MockSdkA,
  MockSdkB,
  collectTurn,
  createHostOnlyWireShim,
  createClientA,
  createClientB,
  hostOnlyIdleScenario,
  readPublishedSdkMessages,
  runConversation,
  sampleRequest
} from './poc.mjs'

const lookup = async ({ query }) => ({ query, value: 42 })

test('one unchanged consumer gets identical normalized output from both SDK adapters', async () => {
  const rawA = new MockSdkA('normal')
  const rawB = new MockSdkB('normal')
  const resultA = await runConversation(createClientA(rawA), sampleRequest(), { tools: { lookup } })
  const resultB = await runConversation(createClientB(rawB), sampleRequest(), { tools: { lookup } })

  assert.deepEqual(resultA, resultB)
  assert.equal(resultA.status, 'completed')
  assert.equal(resultA.text, 'The answer is 42.')
  assert.deepEqual(resultA.usage, { inputTokens: 300, outputTokens: 34, reasoningTokens: 14 })
  assert.deepEqual(resultA.executed, [
    { callId: 'call_1', name: 'lookup', result: { query: 'chatsy', value: 42 }, isError: false }
  ])
  assert.equal(resultA.turns.length, 2)
  assert.equal(resultA.turns[0].reasoning, 'Need lookup.')
  assert.equal(resultA.turns[0].text, 'Let me check.')
  assert.deepEqual(resultA.turns[0].toolCalls, [
    { id: 'call_1', name: 'lookup', arguments: { query: 'chatsy' } }
  ])
  assert.equal(resultA.turns[1].reasoning, 'The tool returned 42.')
  assert.equal(resultA.turns[1].text, 'The answer is 42.')
  assert.deepEqual(
    resultA.turns.flatMap((turn) => turn.events.map((event) => event.type)),
    [
      'start',
      'reasoning-delta',
      'reasoning-delta',
      'text-delta',
      'text-delta',
      'usage',
      'tool-call',
      'finish',
      'start',
      'reasoning-delta',
      'reasoning-delta',
      'text-delta',
      'text-delta',
      'usage',
      'finish'
    ]
  )
  assert.equal(rawA.requests.length, 2)
  assert.equal(rawB.requests.length, 2)
})

test('adapters prepare canonical messages, tools and reasoning for two distinct wire formats', async () => {
  const rawA = new MockSdkA()
  const rawB = new MockSdkB()
  await runConversation(createClientA(rawA), sampleRequest(), { tools: { lookup } })
  await runConversation(createClientB(rawB), sampleRequest(), { tools: { lookup } })

  const firstA = rawA.requests[0]
  assert.equal(firstA.messages[0].role, 'system')
  assert.equal(firstA.messages[0].content[0].text, 'You are a precise assistant.')
  assert.deepEqual(firstA.messages[1].content[0], {
    type: 'text',
    text: 'Find the answer for chatsy.'
  })
  assert.deepEqual(firstA.messages[1].content[1], {
    type: 'image',
    mimeType: 'image/png',
    data: 'iVBORw0KGgo='
  })
  assert.deepEqual(firstA.tools[0].input_schema.required, ['query'])
  assert.deepEqual(firstA.thinking, { type: 'enabled', effort: 'high', budget_tokens: 2048 })

  const secondA = rawA.requests[1]
  assert.deepEqual(
    secondA.messages[2].content.map((part) => part.type),
    ['thinking', 'text', 'tool_call']
  )
  assert.equal(secondA.messages[3].role, 'tool')
  assert.equal(secondA.messages[3].content[0].type, 'tool_result')
  assert.equal(secondA.messages[3].content[0].tool_use_id, 'call_1')
  assert.deepEqual(JSON.parse(secondA.messages[3].content[0].content), { query: 'chatsy', value: 42 })

  const firstB = rawB.requests[0]
  assert.deepEqual(firstB.input[0], { kind: 'instructions', text: 'You are a precise assistant.' })
  assert.deepEqual(firstB.input[1].content[0], { type: 'input_text', text: 'Find the answer for chatsy.' })
  assert.deepEqual(firstB.input[1].content[1], {
    type: 'input_image',
    mime_type: 'image/png',
    data_base64: 'iVBORw0KGgo='
  })
  assert.deepEqual(firstB.tools[0].parameters.required, ['query'])
  assert.deepEqual(firstB.reasoning, { effort: 'high', max_tokens: 2048 })
  const secondB = rawB.requests[1]
  assert.deepEqual(
    secondB.input[2].content.map((part) => part.type),
    ['reasoning_text', 'output_text', 'tool_call']
  )
  assert.equal(secondB.input[3].kind, 'tool_response')
  assert.equal(secondB.input[3].items[0].call_id, 'call_1')
  assert.deepEqual(JSON.parse(secondB.input[3].items[0].output_json), { query: 'chatsy', value: 42 })
})

for (const [name, MockSdk, createClient] of [
  ['adapter A / raw SDK A', MockSdkA, createClientA],
  ['adapter B / raw SDK B', MockSdkB, createClientB]
]) {
  test(`${name} propagates cancellation to the raw SDK and emits a terminal cancelled finish`, async () => {
    const raw = new MockSdk('slow')
    const client = createClient(raw)
    const controller = new AbortController()
    const observed = []
    const result = await collectTurn(client, sampleRequest(), {
      signal: controller.signal,
      onEvent: (event) => {
        observed.push(event)
        if (event.type === 'text-delta') controller.abort()
      }
    })
    assert.equal(result.finish, 'cancelled')
    assert.equal(result.text, 'partial')
    assert.equal(result.reasoning, 'About to answer.')
    assert.equal(result.error, undefined)
    assert.equal(raw.lastSignal.aborted, true)
    assert.equal(observed.at(-1).type, 'finish')
    assert.equal(observed.at(-1).reason, 'cancelled')
    assert.deepEqual(
      observed.filter((event) => event.type === 'text-delta').map((event) => event.delta),
      ['partial']
    )
  })
}

for (const [mode, code, retryable, status, message] of [
  ['rate_limit', 'rate_limit', true, 429, 'Rate limit exceeded (simulated)'],
  ['auth', 'auth', false, 401, 'Authentication failed (simulated)']
]) {
  test(`both adapters normalize ${mode} failures without throwing raw SDK errors to the consumer`, async () => {
    const resultA = await runConversation(createClientA(new MockSdkA(mode)), sampleRequest(), {
      tools: { lookup }
    })
    const resultB = await runConversation(createClientB(new MockSdkB(mode)), sampleRequest(), {
      tools: { lookup }
    })
    for (const result of [resultA, resultB]) {
      assert.equal(result.status, 'error')
      assert.equal(result.turns.length, 1)
      assert.equal(result.error.code, code)
      assert.equal(result.error.retryable, retryable)
      assert.equal(result.error.status, status)
      assert.equal(result.error.message, message)
      assert.deepEqual(result.executed, [])
    }
    assert.notEqual(resultA.error.requestId, resultB.error.requestId)
    assert.match(resultA.error.requestId, /^a-/)
    assert.match(resultB.error.requestId, /^b-/)
  })
}

test('an external stdout shim forwards the native-idle fact without editing the published SDK', async () => {
  const messages = hostOnlyIdleScenario()
  const wire = messages.map((message) => JSON.stringify(message) + '\n').join('')
  // Split inside JSON lines to verify the streaming adapter, not line-at-a-time input.
  const chunks = [wire.slice(0, 41), wire.slice(41, 173), wire.slice(173)]
  const rawStream = Readable.from(chunks)
  const seenByPublishedSdk = await readPublishedSdkMessages(rawStream)
  assert.equal(seenByPublishedSdk.some((message) => message.state === 'idle'), false)

  const shim = createHostOnlyWireShim()
  Readable.from(chunks).pipe(shim)
  const seenThroughShim = await readPublishedSdkMessages(shim)
  assert.deepEqual(seenThroughShim, [
    { type: 'system', subtype: 'session_state_changed', state: 'busy' },
    { type: 'system', subtype: 'session_state_changed', state: 'idle' },
    { type: 'assistant', message: { content: [{ type: 'text', text: 'finished' }] } }
  ])
  assert.equal(seenThroughShim.some((message) => message.state === 'idle'), true)
})
