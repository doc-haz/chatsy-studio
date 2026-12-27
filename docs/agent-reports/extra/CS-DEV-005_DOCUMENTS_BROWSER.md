# CS-DEV-005 — DOCUMENTS & BROWSER

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-27<br>
**Estado:** implementación local completada; sin push, merge, release ni asignación de versión<br>
**DICTAMEN:** **APPROVED WITH LIMITATIONS**

Se implementaron las dos únicas unidades asignadas a **P05 — Documents & Browser** en la matriz selectiva: **U05-01** (eliminar pestañas muertas cuando un guest del panel de navegador se cierra con `window.close()`) y **U05-02** (denegar la lectura `Read` de PDF en Claude Code cuando la conexión efectiva no admite bloques `document`, con adaptación al nombre real de la herramienta CHATSY). Se trabajó sobre el baseline de integración `5edee3292e331330c0841ef12c15245d3e2e4688` (CS-DEV-004, versión 0.4.1), sin tocar CDP, Playwright, el navegador de agentes ni el motor documental.

## 1. Entorno y trazabilidad

| Elemento | Verificación |
|---|---|
| Baseline de integración | `C:\Azuara\Chatsy Studio-INTEGRATION`; rama `chatsy-integration`; HEAD limpio `5edee3292e331330c0841ef12c15245d3e2e4688` (`docs(chatsy): record CS-DEV-004 local AI watchdog delivery`); ascendencia verificada antes de crear el worktree. |
| Worktree de trabajo | `C:\Azuara\Chatsy Studio-DEV-EXTRA-P05`; ruta y rama nuevas verificadas ausentes antes de crearlo. |
| Rama | `feature/cs-dev-005-documents-browser`; sin seguimiento remoto, push ni merge. |
| Entorno local | Windows x64; Node `v26.15.1` y pnpm `12.6.0` locales. `pnpm install --frozen-lockfile --prefer-offline` en el worktree nuevo, sin instalación global y sin cambios en `package.json` ni `pnpm-lock.yaml` (`.context/verification/cs-dev-005/pnpm-install.log`). |
| Hooks | `pre-commit` vía `prek`: Oxfmt, Oxlint y Bilingual pairing en verde en los commits funcionales; no se omitió ningún hook (`commit-u05-01.log`, `commit-u05-02.log`). |
| Preservación | No se modificaron `C:\Azuara\Chatsy Studio`, `C:\Azuara\Chatsy Studio-INTEGRATION`, `C:\Azuara\Chatsy Studio-DEV-EXTRA-P03`, `C:\Azuara\Chatsy Studio-DEV-EXTRA-P04` ni los worktrees anteriores. P01–P04 se conservan; ACP/CLI, CHATSY WORK, configuración/datos del usuario, proveedores, LOCAL AI, SDK/parches actuales y versión portable 0.4.1 quedan intactos. No se tocaron MAIN, CHATSY CLOUD, CHATSY HOME, DIESEL/CS-SDK-001, U06-01 ni los parches SDK diferidos de P03. |
| Referencia upstream | Cherry Studio `v2.2.12 = 947ccd131c09475d56b60d5c42ef23fd3d114d59`; U05-01 `fec9ef835eb10c78de923bbd81cf546e89540e93`; U05-02 `974c3876b3ce542db83596d5198a5bfb2cb88cac`. Sin notas/documentación upstream no solicitada ni cambios de dependencias. |
| Evidencia | `.context/verification/cs-dev-005/` (ignorado por Git), con diffs upstream/aplicación, logs de pruebas, builds, typecheck, lint, i18n, hooks, metadatos y manifiesto SHA-256. |

### 1.1 Commits de implementación

El HEAD de implementación es `372f57adb108b24ef30d6a0523554204038b8f9e`. El commit documental es el HEAD final y su SHA, junto con el estado limpio del worktree, queda en `.context/verification/cs-dev-005/final-state.txt`.

| Unidad | Clasificación | Commit CHATSY | Resumen |
|---|---|---|---|
| U05-01 | ADOPT | `f98f56fcfacff7bfb8821ffb5f0908fe72ef22bf` | `WebviewHost` expone `onClose` para el evento `close` del guest; `AgentBrowserRuntimeHost` llama a `runtime.closePage(sessionId, pageId)`. Incluye prueba de dos scopes (agente y topic) que verifica que sólo se elimina la página cerrada y se actualiza la activa. |
| U05-02 | ADAPT | `372f57adb108b24ef30d6a0523554204038b8f9e` | Guarda `unsupported-document-read` en `guardRules.ts`; propagación de `supportsDocuments` desde ruta efectiva (`agentSessionWarmup.ts`) por `settingsBuilder.ts`/`hooks.ts`/`toolGuards.ts`; nombre real CHATSY `mcp__cherry-tools__to_markdown`; pruebas de ruta, hooks, guardas y no bloqueo de `.docx`/mayúsculas/Bash. |
| Documentación | — | Commit documental separado | Este informe, informe de adaptación upstream y manifiesto SHA-256. |

Entre ambos commits funcionales se modifican **11 archivos** con **+426/−2** (`commits.txt`, `files-changed.txt`). No hay migraciones de datos, dependencias nuevas, cambios de lockfile ni cambios de versión.

## 2. Cambios implementados

### 2.1 U05-01 — pestañas del panel de navegador cerradas por la página

- **Problema:** cuando una página dentro de un `<webview>` llamaba a `window.close()`, Electron destruía el guest y el registro de main lo eliminaba, pero la lista de páginas del renderer conservaba una pestaña muerta porque nadie escuchaba el evento `close` del guest.
- `src/renderer/components/WebviewHost.tsx`: nueva prop opcional `onClose?: () => void`; se registra `webview.addEventListener('close', handleClose)` en el mismo efecto de ciclo de vida que los demás listeners y se elimina con `removeEventListener` en la limpieza. Al ser opcional, los demás usuarios de `WebviewHost` mantienen su comportamiento previo.
- `src/renderer/components/AgentBrowserRuntimeHost.tsx`: el guest del panel de agente/topic pasa `onClose={() => runtime.closePage(sessionId, pageId)}`. Se reutiliza la operación existente `closePage` del runtime, que recalcula la página activa y elimina la entrada cerrada tanto en sesiones de agente como en topics de chat.
- **Alcance:** no se modifica el motor de navegación, CDP, Playwright, la política de webview ni la lista de pestañas manual (`×`); el cierre manual y la navegación/recarga conservan sus rutas existentes. Si se cierra la última pestaña de un topic, el panel permanece en su estado vacío existente; en el workbench de agente la reconciliación existente selecciona la primera pestaña del grupo, igual que documenta el comportamiento upstream.

### 2.2 U05-02 — lectura de PDF denegada en Claude Code sin soporte de documentos

- **Problema:** el runtime Claude Code podía ejecutar `Read` sobre un PDF y guardar un bloque `document` en el resultado de herramienta; si la conexión efectiva (proveedor compatible, gateway no oficial o modelo no Claude) no aceptaba bloques `document`, los turnos siguientes fallaban con HTTP 400 al reproducir el transcript. La ruta de adjuntos ya estaba restringida por `nativeSupport.pdf: false`; faltaba la misma defensa en el plano de herramientas.
- **Capacidad `supportsDocuments` en la ruta efectiva (`agentSessionWarmup.ts`):**
  - se añade `supportsDocuments: boolean` a `ClaudeCodeRouteFacts` y se pasa a `buildClaudeCodeSessionSettings` y a `toConnectionRouteFacts`;
  - **rama `external-cli`:** soporte sólo si **todos** los slots efectivos (`primary`, `opus`, `sonnet`, `haiku`, con la fijación de submodelos ya existente) resuelven un modelo Anthropic reconocido (`isAnthropicModel`); un secundario no resuelto o no Claude deniega;
  - **rama `gateway`:** cada slot debe usar endpoint `anthropic-messages`, host oficial `api.anthropic.com` con `baseUrl` no vacío (`isFirstPartyAnthropicSlot`) y un modelo Claude reconocido; cualquier host compatible, endpoint no Anthropic, modelo no Claude, `baseUrl` vacío o slot sin resolver deniega. Un primario Claude oficial con un secundario `planModel`/`smallModel` oficial Claude de otro proveedor sí se permite;
  - el campo entra en `buildRebuildRouteFacts`, por lo que cambiar el soporte de documentos invalida la firma de reconstrucción de la warm query; se conserva el modelo capturado por conexión frente a cambios posteriores del agente.
- **Guarda de herramienta (`guardRules.ts` + `toolGuards.ts`):** se añade `supportsDocuments` al `ToolGuardContext` y la regla `unsupported-document-read` en la tabla de guardas de PreToolUse, con `bypassBehavior: 'enforce'`, de modo que aplica en `default`, `acceptEdits`, `bypassPermissions`, interactivo y headless. Sólo coincide con `Read` cuando `supportsDocuments === false`, `file_path` es una cadena no vacía y la extensión es `.pdf` (sin distinguir mayúsculas); `.docx`, otras extensiones, llamadas malformadas, otras herramientas y `Bash` no se ven afectadas.
- **Mensaje y alternativa:** la denegación indica que la conexión no admite entrada de documentos PDF nativos y ofrece la herramienta real de conversión de CHATSY, **`mcp__cherry-tools__to_markdown`** (construida con `CHERRY_MCP_SERVER.CHERRY_TOOLS` + `TO_MARKDOWN_TOOL_NAME`; no el `mcp__files__to_markdown` del upstream). Si la herramienta está deshabilitada en la sesión (`ctx.isDisabled`), el mensaje usa una alternativa genérica de sólo texto sin nombrar una herramienta deshabilitada.
- **Propagación de hooks:** `settingsBuilder.ts` añade `supportsDocuments?: boolean` a `ClaudeCodeSessionOptions`, lo pasa a `buildToolPermissions` y éste a `buildClaudeCodeHooks`; `hooks.ts` lo reenvía al contexto que evalúa la tabla de guardas. La comprobación se ejecuta antes de que el SDK ejecute `Read`, por lo que no se persiste un bloque `document` cuando la capacidad es falsa.
- **Límite conocido (heredado de upstream):** no se reparan transcripts que ya contengan un bloque `document`; la guarda evita nuevas ocurrencias. No se añade cobertura para `Bash`/Office/otros conversores ni se atribuye el error de proveedor en el adaptador de stream.

## 3. Criterios de aceptación verificados

| Criterio | Evidencia |
|---|---|
| U05-01: dos guests, el segundo emite `close` y desaparece sólo él, actualizando el activo en scope agente y topic | `AgentBrowserRuntimeHost.test.tsx` (caso nuevo parametrizado para `session-a` y `topic-a`); `test-u05-01-renderer.log` y `test-u05-01-browser-regression.log`. |
| U05-01: reload/navegación/cierre manual no se confunden; limpieza del listener | `WebviewHost.test.tsx` (ciclo de vida, preferencias, navegación), `SessionBrowserView.test.tsx`, `WebviewBrowser.test.tsx`, `AgentBrowserView.test.tsx` y servicios de runtime: `7 files / 118 passed`. El listener `close` se elimina en el cleanup del efecto; la ruta manual `×` no cambia. |
| U05-02: PDF denegado si no hay soporte, en todos los modos/slots | `guardRules.test.ts` (`unsupported-document-read` en `default`/`acceptEdits`/`bypassPermissions`, interactivo/headless, `.pdf`/`.PDF`, con `pages`), `settingsBuilder.test.ts` (hooks generados), `agentSessionWarmup.test.ts` (matriz de rutas y slots). |
| U05-02: PDF/Markdown permitidos con soporte real; `.docx`, mayúsculas y Bash no se bloquean por error | `settingsBuilder.test.ts` (PDF con `supportsDocuments: true`, Markdown con `false`), `guardRules.test.ts` (`.docx`, ruta vacía, tipo inválido, input ausente, `Bash`; mayúsculas `.PDF` denegadas correctamente). |
| U05-02: la ayuda apunta a `mcp__cherry-tools__to_markdown` y cae a guía genérica si está deshabilitada | `guardRules.test.ts` (razón exacta y caso `isDisabled`); `u05-02-tool-name-check.log` contrasta con el registro real `src/shared/ai/claudecode/toolRegistry.ts:330`. |
| U05-02: la sesión se recalcula al cambiar la ruta/capacidad; no se persiste bloque `document` tras denegar | `agentSessionWarmup.test.ts` (firma `rebuildFactFingerprints.route`/`rebuildSignature` cambia al reconocer un Claude secundario; modelo capturado por conexión); `settingsBuilder.test.ts` ejecuta hooks PreToolUse reales generados; la guarda deniega antes de ejecutar `Read`. |
| Preservación de documentos originales y limpieza temporal | No hay escritura, borrado ni movimiento de documentos en los cambios de P05; U05-01 sólo actualiza la lista de páginas del panel; U05-02 sólo deniega o permite `Read`. La regresión documental existente pasa `70/71` (`cherryDocumentTools` conserva un fallo de entorno Windows por `EPERM` al crear un symlink, ajeno a este cambio). |
| Cancelación/recuperación y ausencia de bloqueos indefinidos | No se introducen esperas nuevas ni procesos; U05-01 reacciona al evento de cierre del guest y U05-02 es una evaluación síncrona de PreToolUse. |
| Portabilidad y ausencia de dependencias/rutas absolutas | Sin dependencias nuevas, sin instalación global, sin rutas del equipo en producción; sólo se usan APIs existentes (`webview` events y helpers compartidos de herramienta/ruta). |
| Distribución multiproveedor y LOCAL AI | Sin cambios en proveedores, gateway, LOCAL AI ni U04; la guarda U05-02 distingue rutas Anthropic oficiales de hosts compatibles sin alterar la configuración de proveedores. |

## 4. Pruebas: tipo y resultados

| Comprobación | Resultado | Evidencia |
|---|---|---|
| U05-01 focalizado (`WebviewHost`, `AgentBrowserRuntimeHost`) | `2 files / 24 passed` | `test-u05-01-renderer.log` |
| U05-01 regresión ampliada de navegador/webview (`AgentBrowserRuntimeHost`, `WebviewHost`, `SessionBrowserView`, `WebviewBrowser`, `AgentBrowserView`, `AgentBrowserRuntimeService`, `WebviewRuntimeService`) | `7 files / 118 passed` | `test-u05-01-browser-regression.log` |
| U05-02 focalizado (`agentSessionWarmup`, `guardRules`, `settingsBuilder`, `toolGuards`) | `4 files / 649 passed | 2 skipped` | `test-u05-02-claude-code.log` |
| U05-02 regresión ampliada Claude Code/tool guards (`ClaudeCodeWarmQueryManager`, `ClaudeCodeRuntimeDriver`, `contextWindowSuffix`, `AnthropicMessageConverter` añadidos) | `9 files / 763 passed | 2 skipped` | `test-u05-02-claude-code-regression.log` |
| Regresión documental/adjuntos relacionada (`cherryDocumentTools`, `attachmentRouting`, `saveAttachment`, `fileProcessing/registry`) | `3 files passed / 1 file failed`: `70 passed`, `1 failed` por `EPERM` de symlink en Windows en `cherryDocumentTools.test.ts` (entorno, no atribuido) | `test-p05-related-documents.log` |
| `pnpm typecheck:node` | exit `0` | `typecheck-node.log` |
| `pnpm typecheck:web` | exit `0` | `typecheck-web.log` |
| Build Electron-Vite (`node scripts/chatsy/run-electron-vite.mjs build`) | exit `0` | `electron-vite-build.log` |
| `node scripts/chatsy/check-es-mx-i18n.mjs` | exit `0` (renderer 8007, main 436; es-MX/es-ES OK) | `i18n-check.log` |
| Oxfmt sobre 11 archivos modificados | exit `0` | `format-check-u05-01.log`, `format-check-u05-02.log`, `format-check-final.log` |
| Oxlint `--deny-warnings` sobre 11 TS/TSX + colisiones de mayúsculas | exit `0` | `lint-u05-01.log`, `lint-u05-02.log`, `lint-changed.log` |
| `git diff --check` baseline..HEAD | exit `0` | `git-diff-check.log` |
| Verificación de alcance | sólo 11 archivos de U05-01/U05-02; sin dependencias, SDK, lockfile ni proveedores | `scope-check.log`, `files-changed.txt` |
| Hooks de commits | Oxfmt, Oxlint y Bilingual pairing en verde | `commit-u05-01.log`, `commit-u05-02.log` |
| Docs checks de los informes nuevos | Ver `docs-checks*.log`: structure, notes, pairing, terminology, index en verde; links/frontmatter conservan fallos preexistentes del baseline por `.github/workflows/*` ausentes | `docs-checks*.log` |

**Clasificación de las pruebas:** son **unitarias y simuladas** (jsdom para `<webview>` con evento `close` despachado a mano; hooks y rutas Claude Code con dobles de proveedor/modelo/settings; sin Electron interactivo ni `window.close()` real de Chromium). No se ejecutaron pruebas reales de procesamiento de PDF clínico/personal, conversión documental real, llamadas a proveedores comerciales ni pruebas interactivas Electron; no se usaron créditos. El fallo `EPERM` de creación de symlink en Windows en `cherryDocumentTools.test.ts` es de entorno y no está causado por P05. Los dos tests omitidos (`2 skipped`) son los existentes del conjunto Claude Code.

## 5. Riesgos, limitaciones y reversión

- **Riesgos U05-01:** si una página navega o recarga, el evento `close` no debe dispararse (sólo el cierre del guest); los listeners se limpian al reemplazar/desmontar el guest. El cierre automático usa `closePage` existente y puede seleccionar una pestaña distinta a la que elegiría el botón `×` manual (primera del grupo en workbench de agente, estado vacío al cerrar la última en topic), comportamiento aceptado del upstream.
- **Riesgos U05-02:** la política es conservadora: conexiones con hosts compatibles que sí aceptaran PDFs perderán la lectura nativa y deberán usar `to_markdown`; también se deniegan hosts no oficiales que sirvan Claude. Un transcript ya contaminado con un bloque `document` no se repara, y no se cubre `Bash` ni documentos Office. La detección depende de la ruta efectiva y de los slots configurados; cambios de modelo/ruta recalcularán la firma de reconstrucción.
- **Reversión:** revertir `f98f56fcfacff7bfb8821ffb5f0908fe72ef22bf` elimina el listener opcional y devuelve las pestañas muertas tras `window.close()`; revertir `372f57adb108b24ef30d6a0523554204038b8f9e` retira las cinco piezas de producción (warmup, guardRules, hooks, settingsBuilder, toolGuards) y sus pruebas conjuntamente; el commit documental es independiente. No hay migraciones, cambios de datos ni estado persistido. No se modifica la configuración del usuario.
- **Limitaciones:** sin prueba E2E interactiva Electron del `close` real del `<webview>`; sin prueba real de Claude Code CLI contra proveedor; sin procesamiento real de PDF; el hueco CDP/Playwright del navegador de agentes no se aborda (fuera de P05); U06-01 y parches SDK de P03/U03-05 siguen fuera.

## 6. Entregables

- `docs/agent-reports/extra/CS-DEV-005_DOCUMENTS_BROWSER.md`
- `docs/agent-reports/extra/CS-DEV-005_UPSTREAM_ADAPTATION.md`
- `docs/agent-reports/extra/CS-DEV-005_SHA256SUMS.txt`
- Evidencia en `.context/verification/cs-dev-005/`

**APPROVED WITH LIMITATIONS:** U05-01 y U05-02 quedan implementados y probados focalmente sobre el baseline `5edee329…`, con U05-02 adaptado al nombre real `mcp__cherry-tools__to_markdown` y a la política conservadora de rutas de upstream; no se ejecutaron pruebas reales de CLI/proveedor, PDF ni Electron interactivo, y la reparación de transcripts ya contaminados queda fuera del alcance del commit upstream.
