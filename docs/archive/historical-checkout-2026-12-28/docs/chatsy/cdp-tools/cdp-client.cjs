'use strict'

/**
 * CHATSY STUDIO — reusable CDP automation helper (development-only tool).
 *
 * IMPORTANT:
 * - Use only against an isolated copy with synthetic data.
 * - Do not call browser.close() against the owner's running application.
 *   Scripts using this helper exit the Node process to drop the WebSocket.
 * - The filtered transport works around CHATSY 0.4.0 (Windows) creating a
 *   hidden PowerService shutdown-hook BrowserWindow with no URL. That blank
 *   page target never answers CDP Runtime commands, so Playwright's direct
 *   `connectOverCDP(httpUrl)` overload times out waiting for it.
 *   Playwright 1.62.1 supports `chromium.connectOverCDP(transport)`, which
 *   lets us discard the blank target's Target.attachedToTarget event/session.
 * - Requires no production dependencies. Resolves Playwright from
 *   PLAYWRIGHT_MODULE, then `playwright`, then `@playwright/test`.
 */

const http = require('http')

function getJson(url, timeoutMs = 1500) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      let data = ''
      res.on('data', (chunk) => (data += chunk))
      res.on('end', () => {
        try {
          resolve(JSON.parse(data))
        } catch (error) {
          reject(error)
        }
      })
    })
    req.on('error', reject)
    req.on('timeout', () => req.destroy(new Error('HTTP timeout')))
  })
}

function loadChromium() {
  const candidates = [process.env.PLAYWRIGHT_MODULE, 'playwright', '@playwright/test'].filter(Boolean)
  const errors = []
  for (const candidate of candidates) {
    try {
      const mod = require(candidate)
      const chromium = mod.chromium || (mod.default && mod.default.chromium)
      if (chromium) return chromium
      errors.push(`${candidate}: no chromium export`)
    } catch (error) {
      errors.push(`${candidate}: ${error.message}`)
    }
  }
  throw new Error(
    `Playwright Chromium not found. Set PLAYWRIGHT_MODULE to playwright/index.js inside node_modules/.pnpm. Tried: ${errors.join('; ')}`
  )
}

function loadWebSocket() {
  const candidates = [process.env.WS_MODULE, 'ws'].filter(Boolean)
  const errors = []
  for (const candidate of candidates) {
    try {
      const mod = require(candidate)
      const WebSocket = mod.WebSocket || mod.default || mod
      if (typeof WebSocket === 'function') return WebSocket
      errors.push(`${candidate}: no WebSocket constructor`)
    } catch (error) {
      errors.push(`${candidate}: ${error.message}`)
    }
  }
  throw new Error(`ws package not found. Set WS_MODULE. Tried: ${errors.join('; ')}`)
}

/**
 * @param {string} endpoint e.g. http://127.0.0.1:9360
 * @param {{ chromium?: any, timeout?: number, noDefaults?: boolean, ws?: any }} options
 */
async function connectChatsyCDP(endpoint, options = {}) {
  const chromium = options.chromium || loadChromium()
  const WebSocket = options.ws || loadWebSocket()
  const versionInfo = await getJson(`${endpoint}/json/version`)
  if (!versionInfo.webSocketDebuggerUrl) throw new Error(`No webSocketDebuggerUrl at ${endpoint}/json/version`)
  const ws = new WebSocket(versionInfo.webSocketDebuggerUrl, { maxPayload: 100 * 1024 * 1024 })
  await new Promise((resolve, reject) => {
    ws.once('open', resolve)
    ws.once('error', reject)
  })
  const droppedSessions = new Set()
  let droppedEvents = 0
  const transport = {
    send(message) {
      ws.send(JSON.stringify(message))
    },
    close() {
      try {
        ws.close()
      } catch {}
    },
    onmessage: undefined,
    onclose: undefined
  }
  ws.on('message', (raw) => {
    let msg
    try {
      msg = JSON.parse(raw.toString())
    } catch {
      return
    }
    if (msg.method === 'Target.attachedToTarget') {
      const info = msg.params && msg.params.targetInfo
      if (info && info.type === 'page' && !info.url) {
        droppedSessions.add(msg.params.sessionId)
        droppedEvents++
        return
      }
    }
    if (msg.sessionId && droppedSessions.has(msg.sessionId)) {
      droppedEvents++
      return
    }
    if (msg.method === 'Target.detachedFromTarget' && msg.params && droppedSessions.has(msg.params.sessionId)) {
      droppedSessions.delete(msg.params.sessionId)
      droppedEvents++
      return
    }
    if (transport.onmessage) transport.onmessage(msg)
  })
  ws.on('close', () => {
    if (transport.onclose) transport.onclose()
  })
  ws.on('error', () => {
    if (transport.onclose) transport.onclose()
  })
  const browser = await chromium.connectOverCDP(transport, {
    timeout: options.timeout || 10000,
    noDefaults: options.noDefaults !== false
  })
  const contexts = () => browser.contexts()
  const pages = () => browser.contexts().flatMap((context) => context.pages())
  return {
    browser,
    transport,
    versionInfo,
    contexts,
    pages,
    mainPage: () => pages().find((page) => /\/windows\/main\/index\.html/.test(page.url())),
    subWindow: () => pages().find((page) => /\/windows\/subWindow\/index\.html/.test(page.url())),
    droppedSummary: () => ({ droppedSessions: droppedSessions.size, droppedEvents })
  }
}

/**
 * Find a visible button outside the settings content area by its text/aria label.
 * Works for top-level settings sidebar and the nested tools submenu.
 */
async function findSettingsNavButton(page, textOrRegex) {
  const source = textOrRegex instanceof RegExp ? textOrRegex.source : null
  const handle = await page.evaluateHandle(
    ({ source, text }) => {
      const regex = source ? new RegExp(source) : new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)
      const visible = (el) => {
        const rect = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && style.opacity !== '0'
      }
      const contentRoot = [...document.querySelectorAll('main *')].find(
        (el) => el.classList && el.classList.contains('@container/settings')
      )
      for (const button of document.querySelectorAll('main button')) {
        if (contentRoot && contentRoot.contains(button)) continue
        if (!visible(button)) continue
        const label = (button.innerText || button.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim()
        if (regex.test(label)) return button
      }
      return null
    },
    { source, text: typeof textOrRegex === 'string' ? textOrRegex : '' }
  )
  return handle.asElement()
}

module.exports = { getJson, loadChromium, loadWebSocket, connectChatsyCDP, findSettingsNavButton }
