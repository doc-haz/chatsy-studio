import { writeFileSync } from 'node:fs'
import { Readable } from 'node:stream'

import {
  MockSdkA,
  MockSdkB,
  collectTurn,
  createHostOnlyWireShim,
  createClientA,
  createClientB,
  digest,
  hostOnlyIdleScenario,
  readPublishedSdkMessages,
  runConversation,
  sampleRequest
} from './poc.mjs'

const lookup = async ({ query }) => ({ query, value: 42 })
const request = sampleRequest()
const normalA = await runConversation(createClientA(new MockSdkA()), request, { tools: { lookup } })
const normalB = await runConversation(createClientB(new MockSdkB()), request, { tools: { lookup } })

const cancellations = {}
for (const [name, MockSdk, createClient] of [
  ['sdkA', MockSdkA, createClientA],
  ['sdkB', MockSdkB, createClientB]
]) {
  const controller = new AbortController()
  const raw = new MockSdk('slow')
  const result = await collectTurn(createClient(raw), request, {
    signal: controller.signal,
    onEvent: (event) => {
      if (event.type === 'text-delta') controller.abort()
    }
  })
  cancellations[name] = {
    finish: result.finish,
    text: result.text,
    reasoning: result.reasoning,
    rawSignalAborted: raw.lastSignal.aborted,
    normalizedDigest: digest(result)
  }
}

const errors = {}
for (const mode of ['rate_limit', 'auth']) {
  errors[mode] = {}
  for (const [name, MockSdk, createClient] of [
    ['sdkA', MockSdkA, createClientA],
    ['sdkB', MockSdkB, createClientB]
  ]) {
    const result = await runConversation(createClient(new MockSdk(mode)), request, {
      tools: { lookup }
    })
    errors[mode][name] = { status: result.status, error: result.error }
  }
}

const evidence = {
  scope: 'isolated simulated-provider spike; no production SDK or CHATSY provider integration',
  node: process.version,
  contract: {
    requestKinds: ['messages:text/image/reasoning/tool-call/tool-result', 'tools', 'reasoning'],
    eventTypes: [
      'start',
      'text-delta',
      'reasoning-delta',
      'tool-call',
      'usage',
      'finish',
      'error'
    ],
    terminalFinishReasons: ['stop', 'length', 'tool-calls', 'cancelled', 'error', 'unknown']
  },
  normal: {
    sdkA: {
      status: normalA.status,
      text: normalA.text,
      reasoning: normalA.turns.map((turn) => turn.reasoning),
      usage: normalA.usage,
      executed: normalA.executed,
      normalizedDigest: digest(normalA)
    },
    sdkB: {
      status: normalB.status,
      text: normalB.text,
      reasoning: normalB.turns.map((turn) => turn.reasoning),
      usage: normalB.usage,
      executed: normalB.executed,
      normalizedDigest: digest(normalB)
    },
    identicalNormalizedOutput: digest(normalA) === digest(normalB)
  },
  cancellation: cancellations,
  errors,
  hostOnlyTransportBoundary: {}
}

const hostMessages = hostOnlyIdleScenario()
const hostWire = hostMessages.map((message) => JSON.stringify(message) + '\n').join('')
const hostChunks = [hostWire.slice(0, 41), hostWire.slice(41, 173), hostWire.slice(173)]
const rawMessages = await readPublishedSdkMessages(Readable.from(hostChunks))
const shim = createHostOnlyWireShim()
Readable.from(hostChunks).pipe(shim)
const throughShim = await readPublishedSdkMessages(shim)
evidence.hostOnlyTransportBoundary = {
  publishedSdkWithoutPatch: {
    messages: rawMessages,
    idleObserved: rawMessages.some((message) => message.state === 'idle')
  },
  publishedSdkWithExternalStdoutShim: {
    messages: throughShim,
    idleObserved: throughShim.some((message) => message.state === 'idle')
  },
  sdkFileModified: false
}

writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(evidence, null, 2) + '\n')
console.log(JSON.stringify(evidence, null, 2))
