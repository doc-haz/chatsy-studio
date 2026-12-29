#!/usr/bin/env node
'use strict'

/**
 * Safe core-flow probes for CHATSY STUDIO via CDP:
 * - onboarding continuation (if fresh profile)
 * - settings search + back navigation
 * - Chat page, composer input (synthetic text, no send), model selector
 * - Add assistant and Add agent dialogs (open/close only)
 * - Provider selection check (CherryIN)
 * - Extensions consent gate (no consent granted, no network expected)
 * - Scheduled tasks page
 *
 * Usage:
 *   node probe-core-flows.cjs --endpoint http://127.0.0.1:9360 --out-dir ./out
 *
 * Run only on an isolated copy with synthetic data. No downloads, installs,
 * auth, model sync, API requests or destructive actions are triggered.
 */

const fs = require('fs')
const path = require('path')
const { loadChromium, connectChatsyCDP, findSettingsNavButton } = require('./cdp-client.cjs')

function parseArgs(argv) {
  const args = { endpoint: 'http://127.0.0.1:9360', outDir: process.cwd() }
  for (let i = 2; i < argv.length; i++) {
    const key = argv[i]
    const value = argv[i + 1]
    if (key === '--endpoint') (args.endpoint = value), i++
    else if (key === '--out-dir') (args.outDir = value), i++
    else if (key === '--help') {
      console.log('Usage: node probe-core-flows.cjs [--endpoint http://127.0.0.1:9360] [--out-dir dir]')
      process.exit(0)
    }
  }
  return args
}

async function main() {
  const args = parseArgs(process.argv)
  fs.mkdirSync(args.outDir, { recursive: true })
  const screenshotDir = path.join(args.outDir, 'screenshots')
  fs.mkdirSync(screenshotDir, { recursive: true })
  const { browser, mainPage, versionInfo, droppedSummary } = await connectChatsyCDP(args.endpoint, {
    chromium: loadChromium()
  })
  const page = mainPage()
  if (!page) throw new Error('Main window not found')
  const events = []
  let step = 'init'
  page.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type())) {
      events.push({ step, type: `console.${msg.type()}`, text: msg.text().slice(0, 500) })
    }
  })
  page.on('pageerror', (error) => events.push({ step, type: 'pageerror', text: String(error.message || error).slice(0, 400) }))
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith('file:') && !url.startsWith('data:')) {
      events.push({ step, type: 'network', method: request.method(), url: url.slice(0, 250) })
    }
  })
  page.on('requestfailed', (request) =>
    events.push({ step, type: 'requestfailed', url: request.url().slice(0, 250), error: request.failure() && request.failure().errorText })
  )

  const snapshot = async () =>
    page.evaluate(() => {
      const visible = (el) => {
        const rect = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && style.opacity !== '0'
      }
      const clean = (value) => (value || '').replace(/\s+/g, ' ').trim()
      const overlays = [...document.querySelectorAll('[role=dialog],[role=alertdialog],[role=menu],[role=listbox],[data-radix-popper-content-wrapper]')]
        .filter(visible)
        .map((el) => clean(el.innerText).slice(0, 1000))
      const headings = [...document.querySelectorAll('h1,h2,h3,[role=heading]')]
        .filter(visible)
        .map((el) => clean(el.innerText))
        .filter(Boolean)
        .slice(0, 25)
      return { body: clean(document.body.innerText).slice(0, 1800), overlays: [...new Set(overlays)], headings }
    })

  const results = {}
  // Handle fresh onboarding: continue without configuring (synthetic profile only).
  const continueButton = page.getByText('Continuar sin configurar', { exact: true })
  if (await continueButton.count()) {
    step = 'onboarding'
    await continueButton.click()
    await page.waitForTimeout(1500)
  }

  // 1) Settings: open via user menu, test search, back navigation, provider and extensions.
  step = 'settings-open'
  if (!(await page.evaluate(() => [...document.querySelectorAll('main *')].some((el) => el.classList && el.classList.contains('@container/settings'))))) {
    await page.getByRole('button', { name: 'Usuario', exact: true }).first().click()
    await page.waitForTimeout(400)
    await page.getByRole('menuitem', { name: /Configuración/ }).first().click()
    await page.waitForTimeout(1000)
  }
  step = 'settings-search'
  const searchButton = page.getByRole('button', { name: 'Buscar en configuración' }).first()
  if (await searchButton.count()) {
    await searchButton.click()
    await page.waitForTimeout(300)
    await page.keyboard.type('voz')
    await page.waitForTimeout(700)
    results.settingsSearch = await snapshot()
    await page.screenshot({ path: path.join(screenshotDir, 'settings-search-voz.png'), animations: 'disabled' })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
  }
  step = 'provider-cherryin'
  const providerNav = await findSettingsNavButton(page, /^Servicio de modelos$/)
  if (providerNav) {
    await providerNav.click()
    await page.waitForTimeout(1800)
    const cherry = page.getByText('CherryIN', { exact: true }).first()
    if (await cherry.count()) {
      await cherry.click()
      await page.waitForTimeout(1200)
      results.cherryInProvider = await snapshot()
      await page.screenshot({ path: path.join(screenshotDir, 'provider-cherryin.png'), animations: 'disabled' })
    }
  }
  step = 'back-to-main'
  const backButton = page.getByRole('button', { name: 'Atrás', exact: true }).first()
  if (await backButton.count()) {
    await backButton.click()
    await page.waitForTimeout(1000)
  }
  // 2) Chat page / composer / model selector / add assistant
  step = 'chat'
  const chatButton = page.getByRole('button', { name: 'Chat', exact: true }).first()
  if (await chatButton.count()) {
    await chatButton.click()
    await page.waitForTimeout(900)
  }
  results.chat = await snapshot()
  step = 'model-selector'
  const modelClicked = await page.evaluate(() => {
    const visible = (el) => {
      const rect = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && style.opacity !== '0'
    }
    const candidates = [...document.querySelectorAll('*')].filter(
      (el) => visible(el) && el.children.length === 0 && (el.textContent || '').trim() === 'Seleccionar Modelo'
    )
    const target = candidates[candidates.length - 1]
    const button = target && target.closest('button,[role=button]')
    if (button) {
      button.click()
      return true
    }
    return false
  })
  if (modelClicked) {
    await page.waitForTimeout(800)
    results.modelSelector = await snapshot()
    await page.screenshot({ path: path.join(screenshotDir, 'chat-model-selector.png'), animations: 'disabled' })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
  }
  step = 'composer'
  const editor = page.locator('[contenteditable="true"]').first()
  if (await editor.count()) {
    await editor.click()
    await page.keyboard.insertText('Prueba sintética de diagnóstico')
    await page.waitForTimeout(300)
    results.composer = await page.evaluate(() => {
      const visible = (el) => {
        const rect = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none'
      }
      const editorEl = [...document.querySelectorAll('[contenteditable="true"]')].find((el) => visible(el) && el.getBoundingClientRect().width > 100)
      const send = [...document.querySelectorAll('button,[role=button]')].find(
        (el) => visible(el) && ((el.innerText || el.getAttribute('aria-label') || '') + '').trim() === 'Enviar'
      )
      return { text: editorEl ? editorEl.innerText : '', sendFound: Boolean(send), sendAriaDisabled: send ? send.getAttribute('aria-disabled') : null }
    })
    await page.keyboard.press('Control+A')
    await page.keyboard.press('Backspace')
    await page.waitForTimeout(200)
  }
  step = 'add-assistant'
  const addAssistant = page.getByRole('button', { name: 'Agregar asistente', exact: true }).first()
  if (await addAssistant.count()) {
    await addAssistant.click()
    await page.waitForTimeout(700)
    results.addAssistant = await snapshot()
    await page.screenshot({ path: path.join(screenshotDir, 'chat-add-assistant.png'), animations: 'disabled' })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
  }
  step = 'work-add-agent'
  const workButton = page.getByRole('button', { name: 'Trabajo', exact: true }).first()
  if (await workButton.count()) {
    await workButton.click()
    await page.waitForTimeout(900)
  }
  const addAgent = page.getByRole('button', { name: 'Agregar Agente', exact: true }).first()
  if (await addAgent.count()) {
    await addAgent.click()
    await page.waitForTimeout(700)
    results.addAgent = await snapshot()
    await page.screenshot({ path: path.join(screenshotDir, 'work-add-agent.png'), animations: 'disabled' })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
  }
  // 3) Main pages: scheduled tasks + extensions (no consent / no network expected)
  step = 'scheduled-tasks'
  const tasksButton = page.getByRole('button', { name: 'Tareas programadas', exact: true }).first()
  if (await tasksButton.count()) {
    await tasksButton.click()
    await page.waitForTimeout(900)
    results.scheduledTasks = await snapshot()
  }
  step = 'extensions'
  const extensionsButton = page.getByRole('button', { name: 'Extensiones', exact: true }).first()
  if (await extensionsButton.count()) {
    await extensionsButton.click()
    await page.waitForTimeout(1100)
    results.extensions = await snapshot()
    await page.screenshot({ path: path.join(screenshotDir, 'extensions-consent-gate.png'), animations: 'disabled' })
  }

  const report = { endpoint: args.endpoint, version: versionInfo, dropped: droppedSummary(), results, events }
  const outFile = path.join(args.outDir, 'core-flows.json')
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2))
  console.log(
    JSON.stringify(
      {
        out: outFile,
        steps: Object.keys(results),
        nonFileNetworkEvents: events.filter((e) => e.type === 'network'),
        errors: events.filter((e) => e.type === 'console.error' || e.type === 'pageerror' || e.type === 'requestfailed')
      },
      null,
      2
    )
  )
  process.exit(0)
}

main().catch((error) => {
  console.error('PROBE_CORE_FLOWS_ERROR', (error && error.stack) || error)
  process.exit(1)
})
