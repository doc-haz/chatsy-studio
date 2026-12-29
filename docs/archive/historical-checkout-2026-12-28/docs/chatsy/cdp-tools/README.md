# CHATSY STUDIO — CDP diagnostic toolkit (development, non-production)

These scripts are **development-only automation tools**, kept outside production
code (`src/`, packaged `app.asar`). They contain no personal data and must only be
run against an **isolated copy with synthetic data**, never against the owner's
real `chatsy-data`/credentials/conversations.

## Why a filtered CDP transport is needed

CHATSY STUDIO v0.4.0 (Windows) creates a hidden `BrowserWindow` without content in
`PowerService.initWindowsShutdownHandler()` (`src/main/core/power/PowerService.ts`)
to hook Windows shutdown notifications. In CDP `/json/list` it appears as a `page`
target with empty `title`/`url`; it never answers `Runtime`/`Page` commands.

Playwright's direct `chromium.connectOverCDP('http://127.0.0.1:9222')` auto-attaches
to every page target and therefore times out waiting for that blank target.
Playwright 1.62.1 also supports `chromium.connectOverCDP(transport, options)`
with a `ConnectOverCDPTransport` (`send`, `close`, `onmessage`, `onclose`).
`cdp-client.cjs` builds that transport over the browser WebSocket and drops
`Target.attachedToTarget`/session messages for blank `page` targets. The
connection then completes in ~57 ms and exposes the real `main` and `subWindow`
renderer pages.

- `endpointURL` string overload: **not usable directly** on Windows v0.4.0 due the
  hidden target (unless `PowerService` is changed in product code later).
- Filtered transport: **validated, recommended** for Playwright 1.62.1.
- Raw page-level CDP WebSocket also works if Playwright is not needed.

CDP page automation only sees **renderer** pages. Electron main-process/utility
errors are not visible there; inspect `chatsy-data/logs/app*.log` and product tests
for those. Console/pageerror listeners do not receive events emitted before attach;
use `monitor-startup.cjs` right after launch for early capture.

## Safety rules

1. Extract the official portable ZIP to a **new temporary folder** (never the
   owner's installation) with `prepare-isolated-copy.ps1`; no owner `chatsy-data`
   is copied. Use synthetic content only.
2. Enable CDP in the isolated copy's `chatsy-data/config/boot-config.json` and use a
   unique loopback port (for example 9360/9380, not the owner instance's 9222).
   `app.remote_debugging.enabled` must be `true`; write JSON as UTF-8 **without
   BOM** (PowerShell 5's `Set-Content -Encoding UTF8` adds a BOM and causes
   `Configuration File Corrupted`).
3. Never call `browser.close()` against an attached owner app; scripts exit their
   Node process (dropping the WebSocket). Stop only your isolated copy by PID.
4. Do not click download/install/auth/update/delete actions or send model requests
   during diagnostics; no commercial API consumption.
5. Do not capture or include real conversations, credentials, vault content or
   personal preferences in evidence.

## Files

| File | Purpose |
|---|---|
| `prepare-isolated-copy.ps1` | Extract official ZIP to a new folder and write no-BOM `boot-config.json` for a unique CDP port |
| `cdp-client.cjs` | Resolve Playwright/ws, filtered `connectOverCDP` transport, window helpers, settings-nav helper |
| `monitor-startup.cjs` | Raw CDP browser auto-attach immediately after launch: console, exceptions, log entries, failed/HTTP>=400 requests |
| `traverse-settings.cjs` | Click all 27 v0.4.0 settings sections, collect visible text/buttons/inputs/images, i18n-key tokens, visible `cherry` references, console/network events; screenshots every page |
| `probe-core-flows.cjs` | Safe functional probes: onboarding continue (fresh copy), settings search/back, provider CherryIN panel, Chat/composer/model selector/Add assistant/Add agent, Scheduled tasks, Extensions consent gate |

`SETTINGS_PAGES` in `traverse-settings.cjs` mirrors v0.4.0 menu labels; update it
when a future build changes the settings menu.

## Typical workflow (PowerShell)

```powershell
$ev = Join-Path $env:TEMP 'chatsy-cdp\run1'
powershell -ExecutionPolicy Bypass -File .\docs\chatsy\cdp-tools\prepare-isolated-copy.ps1 `
  -ZipPath '<ruta-al-ZIP-portable-0.4.0>' `
  -Destination "$ev\portable" -Port 9380

$p = Start-Process -FilePath "$ev\portable\CHATSY STUDIO.exe" `
  -ArgumentList '--remote-debugging-port=9380' -WorkingDirectory "$ev\portable" -PassThru
Set-Content -Path "$ev\isolated.pid" -Value $p.Id

# Start immediately while the app launches (captures renderer console from start)
node .\docs\chatsy\cdp-tools\monitor-startup.cjs --port 9380 --out "$ev\startup-events.json" --duration 12000
node .\docs\chatsy\cdp-tools\traverse-settings.cjs --endpoint http://127.0.0.1:9380 --out-dir "$ev\traversal"
node .\docs\chatsy\cdp-tools\probe-core-flows.cjs --endpoint http://127.0.0.1:9380 --out-dir "$ev\core"

# Cleanup: stop ONLY the isolated copy (never through Playwright)
Stop-Process -Id $p.Id -Force
```

Playwright resolution: scripts try `PLAYWRIGHT_MODULE`, then `playwright`, then
`@playwright/test`. In this pnpm workspace `@playwright/test` resolves from the
repository root; alternatively set `PLAYWRIGHT_MODULE` to
`<repo>\node_modules\.pnpm\playwright@1.62.1\node_modules\playwright`.
`ws` resolves from the repository root (`ws@8.23.1`); override with `WS_MODULE` if
needed.

## Reading results

- `startup-events.json`: early renderer console/exceptions/network with `t` ms from
  CDP readiness. File download/asset `request` events can be numerous; filter
  `http_error`/`network_failed`/`exception`/console error.
- `settings-traversal.json`: per-page content, buttons, inputs, images, broken
  images, i18n-key tokens, `cherry` matches, dialogs and events; screenshots in
  `screenshots/settings-*.png`.
- `core-flows.json`: snapshots of tested flows and any non-file network requests /
  console errors.
- Electron/Chromium/SharedArrayBuffer warnings (for example `Canvas2D ...
  willReadFrequently`) are not automatically product defects; classify only with
  demonstrated functional/visual impact.
