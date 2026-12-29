#!/usr/bin/env node
'use strict'

/**
 * Capture renderer console, exceptions and network failures from as early as
 * possible after CDP is available. Connect immediately after launching an
 * isolated copy with a unique port.
 *
 * Usage:
 *   node monitor-startup.cjs --port 9380 --out ./startup-events.json --duration 12000
 */

const fs = require('fs')
const { getJson, loadWebSocket } = require('./cdp-client.cjs')

function parseArgs(argv) {
  const args = { port: 9380, out: 'startup-events.json', duration: 12000 }
  for (let i = 2; i < argv.length; i++) {
    const key = argv[i]
    const value = argv[i + 1]
    if (key === '--port') (args.port = Number(value)), i++
    else if (key === '--out') (args.out = value), i++
    else if (key === '--duration') (args.duration = Number(value)), i++
    else if (key === '--help') {
      console.log('Usage: node monitor-startup.cjs --port <port> --out <file> [--duration <ms>]')
      process.exit(0)
    }
  }
  return args
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function stringifyArg(arg) {
  if (!arg) return ''
  if ('value' in arg) return typeof arg.value === 'string' ? arg.value : JSON.stringify(arg.value)
  if (arg.description) return arg.description
  return arg.type || ''
}

async function main() {
  const args = parseArgs(process.argv)
  const WebSocket = loadWebSocket()
  const endpoint = `http://127.0.0.1:${args.port}`
  const t0 = Date.now()
  let version
  while (Date.now() - t0 < 20000) {
    try {
      version = await getJson(`${endpoint}/json/version`)
      if (version && version.webSocketDebuggerUrl) break
    } catch {}
    await sleep(20)
  }
  if (!version) throw new Error(`CDP endpoint ${endpoint} did not become ready`)
  const cdpReadyMs = Date.now() - t0
  const ws = new WebSocket(version.webSocketDebuggerUrl, { maxPayload: 100 * 1024 * 1024 })
  await new Promise((resolve, reject) => {
    ws.once('open', resolve)
    ws.once('error', reject)
  })
  const wsConnectedMs = Date.now() - t0
  let nextId = 0
  const send = (method, params = {}, sessionId) => {
    const payload = { id: ++nextId, method, params }
    if (sessionId) payload.sessionId = sessionId
    ws.send(JSON.stringify(payload))
  }
  const sessions = new Map()
  const requests = new Map()
  const events = []
  const push = (kind, sessionId, data) => {
    const target = sessions.get(sessionId) || {}
    events.push({
      t: Date.now() - t0,
      kind,
      target: { url: target.url || '', title: target.title || '', type: target.type || '', targetId: target.targetId || '' },
      ...data
    })
  }
  ws.on('message', (raw) => {
    let msg
    try {
      msg = JSON.parse(raw.toString())
    } catch {
      return
    }
    const sessionId = msg.sessionId
    if (msg.method === 'Target.attachedToTarget') {
      const params = msg.params
      sessions.set(params.sessionId, params.targetInfo || {})
      if (params.targetInfo && params.targetInfo.type !== 'browser') {
        send('Runtime.enable', {}, params.sessionId)
        send('Log.enable', {}, params.sessionId)
        send('Network.enable', { maxPostDataSize: 2048 }, params.sessionId)
        send('Page.enable', {}, params.sessionId)
        send('Runtime.runIfWaitingForDebugger', {}, params.sessionId)
      }
      return
    }
    if (msg.method === 'Target.detachedFromTarget') {
      sessions.delete(msg.params && msg.params.sessionId)
      return
    }
    if (msg.method === 'Runtime.consoleAPICalled') {
      const p = msg.params
      push('console', sessionId, {
        type: p.type,
        text: (p.args || []).map(stringifyArg).join(' '),
        stack:
          p.stackTrace && p.stackTrace.callFrames && p.stackTrace.callFrames[0]
            ? {
                fn: p.stackTrace.callFrames[0].functionName,
                url: p.stackTrace.callFrames[0].url,
                line: p.stackTrace.callFrames[0].lineNumber,
                col: p.stackTrace.callFrames[0].columnNumber
              }
            : undefined
      })
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails || {}
      push('exception', sessionId, {
        text: d.text,
        description: d.exception && d.exception.description,
        url: d.url,
        line: d.lineNumber,
        col: d.columnNumber
      })
    } else if (msg.method === 'Log.entryAdded') {
      const entry = msg.params.entry || {}
      push('log', sessionId, {
        level: entry.level,
        source: entry.source,
        text: entry.text,
        url: entry.url,
        line: entry.lineNumber
      })
    } else if (msg.method === 'Network.requestWillBeSent') {
      const p = msg.params
      requests.set(p.requestId, p.request && p.request.url)
      push('request', sessionId, {
        requestId: p.requestId,
        url: p.request && p.request.url,
        method: p.request && p.request.method,
        type: p.type
      })
    } else if (msg.method === 'Network.responseReceived') {
      const p = msg.params
      const status = p.response && p.response.status
      if (status >= 400) {
        push('http_error', sessionId, {
          url: p.response && p.response.url,
          status,
          statusText: p.response && p.response.statusText,
          type: p.type
        })
      }
    } else if (msg.method === 'Network.loadingFailed') {
      const p = msg.params
      push('network_failed', sessionId, {
        requestId: p.requestId,
        url: requests.get(p.requestId) || '',
        errorText: p.errorText,
        canceled: p.canceled,
        blockedReason: p.blockedReason,
        type: p.type
      })
    } else if (msg.method === 'Page.javascriptDialogOpening') {
      push('dialog', sessionId, { type: msg.params.type, message: msg.params.message })
    }
  })
  await new Promise((resolve, reject) => {
    ws.once('error', reject)
    send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true })
    setTimeout(resolve, 200)
  })
  await sleep(args.duration)
  const targetsAtEnd = await getJson(`${endpoint}/json/list`).catch(() => [])
  const counts = events.reduce((acc, event) => {
    acc[event.kind] = (acc[event.kind] || 0) + 1
    return acc
  }, {})
  const report = {
    version,
    cdpReadyMs,
    wsConnectedMs,
    capturedMs: Date.now() - t0,
    targetsAtEnd: targetsAtEnd.map((t) => ({ id: t.id, title: t.title, url: t.url, type: t.type })),
    counts,
    events
  }
  fs.writeFileSync(args.out, JSON.stringify(report, null, 2))
  const summary = {
    out: args.out,
    cdpReadyMs,
    wsConnectedMs,
    eventCount: events.length,
    counts,
    consoleErrors: events.filter((e) => e.kind === 'console' && e.type === 'error').length,
    consoleWarnings: events.filter((e) => e.kind === 'console' && e.type === 'warning').length,
    exceptions: counts.exception || 0,
    networkFailures: counts.network_failed || 0,
    httpErrors: counts.http_error || 0
  }
  console.log(JSON.stringify(summary, null, 2))
  ws.close()
  process.exit(0)
}

main().catch((error) => {
  console.error('STARTUP_MONITOR_ERROR', (error && error.stack) || error)
  process.exit(1)
})
