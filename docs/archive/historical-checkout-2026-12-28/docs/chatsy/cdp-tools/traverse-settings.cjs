#!/usr/bin/env node
'use strict'

/**
 * Traverse the CHATSY STUDIO settings pages through the real UI via CDP.
 * Designed for CHATSY 0.4.0; update SETTINGS_PAGES when the menu changes.
 *
 * Usage:
 *   node traverse-settings.cjs --endpoint http://127.0.0.1:9360 --out-dir ./out
 *
 * Safety: run only against an isolated portable copy with synthetic data.
 * The script only clicks settings navigation and captures text/screenshots;
 * it does not click destructive, download, install or auth actions. It exits
 * without calling browser.close() so an attached app is not closed.
 */

const fs = require('fs')
const path = require('path')
const { loadChromium, connectChatsyCDP, findSettingsNavButton } = require('./cdp-client.cjs')

const SETTINGS_PAGES = [
  ['perfil', /^Información personal$/],
  ['provider', /^Servicio de modelos$/],
  ['local-agents', /^Agentes\b/],
  ['model', /^Modelo predeterminado$/],
  ['local-models', /^Modelos Locales$/],
  ['prompts', /^Gestión de Prompts$/],
  ['computer-use', /^Control de la computadora$/],
  ['browser', /^Navegador$/],
  ['gen-ui', /^Interfaz integrada$/],
  ['websearch', /^Búsqueda web$/],
  ['file-processing', /^Análisis de documentos$/],
  ['ocr', /^OCR$/],
  ['dependencies', /^Herramientas locales$/],
  ['general', /^Configuración general$/],
  ['appearance', /^Apariencia$/],
  ['notifications', /^Notificaciones$/],
  ['voice', /^Voz$/],
  ['data', /^Configuración de datos$/],
  ['archive', /^Archivo$/],
  ['channels', /^Canales$/],
  ['device-connections', /^Conexiones de dispositivos$/],
  ['shortcut', /^Atajos$/],
  ['quick-assistant', /^Asistente Rápido$/],
  ['selection-assistant', /^Asistente de selección de palabras$/],
  ['screenshot', /^Captura de pantalla$/],
  ['labs', /^Laboratorio$/],
  ['about', /^Acerca de CHATSY STUDIO$/]
]
const TOOL_KEYS = new Set([
  'prompts',
  'computer-use',
  'browser',
  'gen-ui',
  'websearch',
  'file-processing',
  'ocr',
  'dependencies'
])

function parseArgs(argv) {
  const args = { endpoint: 'http://127.0.0.1:9360', outDir: process.cwd(), waitMs: 950 }
  for (let i = 2; i < argv.length; i++) {
    const key = argv[i]
    const value = argv[i + 1]
    if (key === '--endpoint') (args.endpoint = value), i++
    else if (key === '--out-dir') (args.outDir = value), i++
    else if (key === '--wait-ms') (args.waitMs = Number(value)), i++
    else if (key === '--help') {
      console.log('Usage: node traverse-settings.cjs [--endpoint http://127.0.0.1:9360] [--out-dir dir] [--wait-ms 950]')
      process.exit(0)
    }
  }
  return args
}

async function ensureSettingsOpen(page, waitMs) {
  const isOpen = async () =>
    page.evaluate(() =>
      [...document.querySelectorAll('main *')].some((el) => el.classList && el.classList.contains('@container/settings'))
    )
  if (await isOpen()) return
  const userButton = page.getByRole('button', { name: 'Usuario', exact: true }).first()
  if (await userButton.count()) {
    await userButton.click()
    await page.waitForTimeout(400)
    const config = page.getByRole('menuitem', { name: /Configuración/ }).first()
    if (await config.count()) {
      await config.click()
      await page.waitForTimeout(waitMs)
    }
  }
  if (!(await isOpen())) throw new Error('Settings view did not open')
}

function attachCollectors(page, events, getCurrentPage) {
  page.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type())) {
      events.push({ page: getCurrentPage(), type: `console.${msg.type()}`, text: msg.text().slice(0, 700) })
    }
  })
  page.on('pageerror', (error) => {
    events.push({ page: getCurrentPage(), type: 'pageerror', text: String(error.message || error).slice(0, 700) })
  })
  page.on('requestfailed', (request) => {
    events.push({
      page: getCurrentPage(),
      type: 'requestfailed',
      url: request.url().slice(0, 300),
      error: request.failure() && request.failure().errorText
    })
  })
  page.on('response', (response) => {
    if (response.status() >= 400) {
      events.push({ page: getCurrentPage(), type: 'http_error', url: response.url().slice(0, 300), status: response.status() })
    }
  })
}

async function main() {
  const args = parseArgs(process.argv)
  fs.mkdirSync(args.outDir, { recursive: true })
  const screenshotDir = path.join(args.outDir, 'screenshots')
  fs.mkdirSync(screenshotDir, { recursive: true })
  const chromium = loadChromium()
  const { versionInfo, browser, mainPage, droppedSummary } = await connectChatsyCDP(args.endpoint, { chromium })
  const page = mainPage()
  if (!page) throw new Error('Main window not found')
  const events = []
  let current = 'init'
  attachCollectors(page, events, () => current)
  for (const other of browser.contexts().flatMap((context) => context.pages())) {
    if (other !== page) attachCollectors(other, events, () => current)
  }
  await ensureSettingsOpen(page, args.waitMs)

  const results = []
  for (let index = 0; index < SETTINGS_PAGES.length; index++) {
    const [key, regex] = SETTINGS_PAGES[index]
    current = key
    const startedAt = Date.now()
    if (TOOL_KEYS.has(key)) {
      const exists = await findSettingsNavButton(page, regex)
      if (!exists) {
        const toolsButton = await findSettingsNavButton(page, /^Herramientas$/)
        if (toolsButton) {
          await toolsButton.click()
          await page.waitForTimeout(450)
        }
      }
    }
    const button = await findSettingsNavButton(page, regex)
    if (!button) {
      results.push({ key, found: false })
      continue
    }
    await button.click()
    await page.waitForTimeout(args.waitMs)
    const data = await page.evaluate(() => {
      const visible = (el) => {
        const rect = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && style.opacity !== '0'
      }
      const clean = (value) => (value || '').replace(/\s+/g, ' ').trim()
      const contentRoot =
        [...document.querySelectorAll('main *')].find((el) => el.classList && el.classList.contains('@container/settings')) ||
        document.querySelector('main')
      const contentText = contentRoot ? clean(contentRoot.innerText || contentRoot.textContent) : ''
      const elements = contentRoot
        ? [...contentRoot.querySelectorAll('h1,h2,h3,h4,button,[role=button],a,input,textarea,select,img,label,[role=switch],[role=tab],[role=menuitem],[role=dialog]')]
        : []
      const visibleEls = elements.filter(visible)
      const textOf = (el) => clean(el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('placeholder') || el.getAttribute('alt') || '')
      const headings = visibleEls
        .filter((el) => /^H[1-4]$/.test(el.tagName) || el.getAttribute('role') === 'heading')
        .map(textOf)
        .filter(Boolean)
        .slice(0, 30)
      const buttons = visibleEls
        .filter((el) => el.tagName === 'BUTTON' || el.getAttribute('role') === 'button')
        .map((el) => ({
          text: textOf(el),
          aria: el.getAttribute('aria-label'),
          title: el.getAttribute('title'),
          testid: el.getAttribute('data-testid'),
          disabled: el.disabled || el.getAttribute('aria-disabled') === 'true'
        }))
        .filter((x) => x.text || x.aria || x.title || x.testid)
        .slice(0, 120)
      const inputs = visibleEls
        .filter((el) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
        .map((el) => ({
          tag: el.tagName,
          type: el.getAttribute('type'),
          placeholder: el.getAttribute('placeholder'),
          aria: el.getAttribute('aria-label'),
          value: el.tagName === 'SELECT' ? el.value : undefined
        }))
        .slice(0, 50)
      const imgs = visibleEls
        .filter((el) => el.tagName === 'IMG')
        .map((el) => ({
          alt: el.alt,
          src: (el.getAttribute('src') || '').slice(0, 200),
          complete: el.complete,
          naturalWidth: el.naturalWidth,
          naturalHeight: el.naturalHeight
        }))
      const attrTexts = []
      for (const el of contentRoot ? [...contentRoot.querySelectorAll('[aria-label],[title],[placeholder],[alt]')] : []) {
        if (!visible(el)) continue
        for (const attr of ['aria-label', 'title', 'placeholder', 'alt']) {
          const value = el.getAttribute(attr)
          if (value) attrTexts.push(value)
        }
      }
      const allText = `${contentText}\n${attrTexts.join('\n')}`
      const keyRegex = /\b[a-z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_]+){2,}\b/g
      const i18nKeys = [
        ...new Set(
          (allText.match(keyRegex) || []).filter(
            (key) =>
              !/\.(com|org|net|io|dev|json|png|svg|js|ts|css|html|md|txt|app|exe|asar|log|sqlite)$/i.test(key) &&
              !/^https?:/i.test(key) &&
              !/^v?\d+\.\d+\.\d+$/i.test(key)
          )
        )
      ].slice(0, 50)
      const cherryMatches = []
      const cherryRegex = /cherry/gi
      let match
      while ((match = cherryRegex.exec(allText)) && cherryMatches.length < 25) {
        cherryMatches.push(allText.slice(Math.max(0, match.index - 60), Math.min(allText.length, match.index + 90)))
      }
      const dialogs = [...document.querySelectorAll('[role=dialog],[role=alertdialog]')]
        .filter(visible)
        .map((el) => clean(el.innerText).slice(0, 600))
      return {
        contentText,
        contentTextLength: contentText.length,
        headings,
        buttons,
        inputs,
        imgs,
        brokenImgs: imgs.filter((i) => i.complete && i.naturalWidth === 0),
        i18nKeys,
        cherryMatches,
        dialogs,
        title: document.title
      }
    })
    const screenshot = path.join(screenshotDir, `settings-${String(index + 1).padStart(2, '0')}-${key}.png`)
    await page.screenshot({ path: screenshot, animations: 'disabled' }).catch(() => {})
    results.push({ key, found: true, ms: Date.now() - startedAt, ...data, screenshot, eventCount: events.filter((e) => e.page === key).length })
  }

  const report = { endpoint: args.endpoint, version: versionInfo, dropped: droppedSummary(), pages: results, events }
  const outFile = path.join(args.outDir, 'settings-traversal.json')
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2))
  console.log(
    JSON.stringify(
      {
        out: outFile,
        pagesFound: results.filter((r) => r.found).length,
        pagesMissing: results.filter((r) => !r.found).map((r) => r.key),
        brokenImages: results.reduce((n, r) => n + (r.brokenImgs ? r.brokenImgs.length : 0), 0),
        i18nKeyPages: results.filter((r) => r.i18nKeys && r.i18nKeys.length).map((r) => ({ key: r.key, keys: r.i18nKeys })),
        cherryPages: results.filter((r) => r.cherryMatches && r.cherryMatches.length).map((r) => r.key),
        errorEvents: events.filter((e) => e.type === 'pageerror' || e.type === 'console.error' || e.type === 'requestfailed')
      },
      null,
      2
    )
  )
  process.exit(0)
}

main().catch((error) => {
  console.error('TRAVERSE_SETTINGS_ERROR', (error && error.stack) || error)
  process.exit(1)
})
