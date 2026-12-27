# CS-DEV-005 — UPSTREAM ADAPTATION

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-27<br>
**Alcance:** adaptación selectiva de P05 (Documents & Browser) desde Cherry Studio v2.2.12 sobre el baseline `5edee3292e331330c0841ef12c15245d3e2e4688`. Unidades P05: **U05-01** y **U05-02**. Sin merge del árbol upstream, sin actualizar dependencias/lockfile, sin notas/documentación upstream no solicitada, sin CherryIN/Cherry Cloud/Flash/LoCode, sin versión de producto ni push.

## 1. Referencia y método

- Upstream evaluado: Cherry Studio `v2.2.12 = 947ccd131c09475d56b60d5c42ef23fd3d114d59`; matriz selectiva `docs/agent-reports/diesel/CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` y propuesta `CS-UPSTREAM-001_IMPLEMENTATION_PROPOSAL.md` (paquete **P05 — Documents & Browser**, alcance U05-01 y U05-02).
- Baseline CHATSY: `5edee3292e331330c0841ef12c15245d3e2e4688` (`docs(chatsy): record CS-DEV-004 local AI watchdog delivery`, versión 0.4.1).
- Worktree: `C:\Azuara\Chatsy Studio-DEV-EXTRA-P05`, rama `feature/cs-dev-005-documents-browser`.
- Diffs upstream conservados en `.context/verification/cs-dev-005/upstream-u05-01-fec9ef8.diff`, `upstream-u05-02-974c387.diff`, `apply-u05-01.diff`, `apply-u05-02.diff`; diffs aplicados/adaptados en `adapted-u05-01.diff`, `adapted-u05-02.diff`; comprobaciones en `check-apply-u05-01.log`, `check-apply-u05-02.log`.
- Criterio upstream first: comprobar aplicación real sobre el baseline, conservar el contrato existente, adaptar sólo lo imprescindible a las divergencias CHATSY y añadir pruebas focalizadas. No ampliar P05 a CDP/Playwright, nuevo navegador, nuevo motor documental ni unidades U06/P03 diferidas.

## 2. Matriz de adaptación

| Unidad | Commit upstream | Clase | Commit CHATSY | Resultado y divergencias |
|---|---|---|---|---|
| **U05-01** pestañas muertas tras `window.close()` | `fec9ef835eb10c78de923bbd81cf546e89540e93` | **ADOPT** | `f98f56fcfacff7bfb8821ffb5f0908fe72ef22bf` | Aplicación limpia (`git apply --check` exit 0) sobre `WebviewHost.tsx`, `AgentBrowserRuntimeHost.tsx` y `AgentBrowserRuntimeHost.test.tsx`. Sin divergencias funcionales: prop opcional `onClose`, listener `close` con limpieza y llamada a `runtime.closePage` existente para scopes agente/topic. Pruebas upstream aplicadas sin cambios; se ejecutó además la regresión ampliada de webview/browser (`118 passed`). |
| **U05-02** denegar `Read` de PDF sin soporte documental en Claude Code | `974c3876b3ce542db83596d5198a5bfb2cb88cac` | **ADAPT** | `372f57adb108b24ef30d6a0523554204038b8f9e` | `git apply --check` del parche completo falló en `agentSessionWarmup.ts:629`, `guardRules.ts:38` y `settingsBuilder.ts:257` por contexto divergente del baseline CHATSY. Se adaptaron manualmente las cinco piezas de producción con la misma semántica upstream: `supportsDocuments` en `ClaudeCodeRouteFacts` y `deriveRouteFacts` (external-cli y gateway), `ClaudeCodeSessionOptions`/`buildToolPermissions`/`buildClaudeCodeHooks`, `ToolGuardContext`, y la regla `unsupported-document-read` en `guardRules.ts`. **Divergencia CHATSY obligatoria:** la herramienta de conversión se construye con `CHERRY_MCP_SERVER.CHERRY_TOOLS` + `TO_MARKDOWN_TOOL_NAME` mediante `buildRawMcpToolName`, produciendo **`mcp__cherry-tools__to_markdown`** (nombre realmente registrado en `src/shared/ai/claudecode/toolRegistry.ts:330`), en lugar de `mcp__files__to_markdown` que usa upstream. Las pruebas upstream se adaptaron a ese nombre real y al idioma por defecto es-MX de CHATSY (fijando `app.language: en-US` en el `beforeEach` del archivo de guardas para las aserciones inglesas existentes). Se conservó toda la matriz de pruebas (rutas, slots, hooks, modos, `.docx`/mayúsculas/`Bash`, firma de warm query y modelo capturado). |
| **U05-03… / CDP/Playwright gap** | — | **Fuera de alcance / UNVERIFIED** | — | No existe unidad P05 para el transporte CDP/Playwright del navegador de agentes; no se tocó. No se cambió el motor de navegación ni el procesamiento documental. |
| **U06-01 / parches SDK P03** | — | **Diferido / no tocado** | — | Se preservan SDK, parches actuales y decisiones previas; no se incorporaron. |

La propuesta P05 fija como resultado esperado que desaparezcan las pestañas muertas tras `window.close()` y que Claude Code no intente reenviar un PDF como `document` por rutas sin soporte, sin modificar CDP, Playwright ni el navegador de agentes. Las pruebas mínimas de aceptación coinciden con la matriz ejecutada. La evaluación advertía dos divergencias locales: archivos Claude Code desviados respecto al padre upstream y que CHATSY registra la herramienta como `mcp__cherry-tools__to_markdown`, no `mcp__files__to_markdown`; ambas se reflejaron en la adaptación.

## 3. Verificación por unidad (evidencia local)

| Unidad | Pruebas focalizadas y resultado | Log |
|---|---|---|
| U05-01 | `AgentBrowserRuntimeHost.test.tsx` + `WebviewHost.test.tsx`: `2 files / 24 passed`. Regresión ampliada de navegador/webview y servicios: `7 files / 118 passed`. | `test-u05-01-renderer.log`, `test-u05-01-browser-regression.log` |
| U05-02 | `agentSessionWarmup.test.ts` + `guardRules.test.ts` + `settingsBuilder.test.ts` + `toolGuards.test.ts`: `4 files / 649 passed | 2 skipped`. Regresión ampliada Claude Code/tool guards + `AnthropicMessageConverter`: `9 files / 763 passed | 2 skipped`. | `test-u05-02-claude-code.log`, `test-u05-02-claude-code-regression.log` |
| Regresión documental/adjuntos relacionada | `cherryDocumentTools.test.ts`, `attachmentRouting.test.ts`, `saveAttachment.test.ts`, `fileProcessing/registry.test.ts`: `3 files passed`, `70 passed`, `1 failed` por `EPERM` al crear symlink en Windows en `cherryDocumentTools.test.ts` (entorno, no atribuido). | `test-p05-related-documents.log` |
| Calidad y build | `pnpm typecheck:node` exit 0; `pnpm typecheck:web` exit 0; Electron-Vite build exit 0; `check-es-mx-i18n.mjs` exit 0; Oxfmt/Oxlint/diff check exit 0. | `typecheck-node.log`, `typecheck-web.log`, `electron-vite-build.log`, `i18n-check.log`, `format-check-*.log`, `lint-*.log`, `git-diff-check.log` |

Las pruebas son unitarias/simuladas con Vitest: jsdom y evento sintético `close` para U05-01; dobles de proveedor/modelo/settings y hooks PreToolUse generados para U05-02. No se ejecutaron E2E Electron interactivas, llamadas a proveedores reales, `window.close()` real de Chromium ni procesamiento real de PDF. El fallo `EPERM` de symlink de Windows es preexistente/de entorno.

## 4. Cambios y exclusiones respecto a upstream

- **Cambios propios justificados:** sustitución del nombre de herramienta por `mcp__cherry-tools__to_markdown` (registro real CHATSY), imports desde `@shared/ai/builtinTools` y `@shared/ai/tools/cherryToolIdentity`, y fijación de `app.language: en-US` en el `beforeEach` de `guardRules.test.ts` para que las aserciones inglesas de sandbox sean deterministas con el idioma por defecto es-MX de CHATSY.
- **Archivos afectados:** U05-01: `WebviewHost.tsx`, `AgentBrowserRuntimeHost.tsx`, `AgentBrowserRuntimeHost.test.tsx`. U05-02: `agentSessionWarmup.ts`, `guardRules.ts`, `hooks.ts`, `settingsBuilder.ts`, `toolGuards.ts` y sus tres archivos de pruebas en `claudeCode/__tests__`. Total 11 archivos, +426/−2.
- **Sin cambios:** `package.json`, `pnpm-lock.yaml`, SDK/parches, proveedores, LOCAL AI, ACP/CLI, CHATSY WORK, CDP/Playwright, navegador de agentes, motor documental, i18n de producto, CHATSY CLOUD/HOME ni versión.

## 5. Conclusión

U05-01 queda adoptado limpio y U05-02 adaptado funcionalmente con la divergencia local del nombre de herramienta y la adaptación de pruebas a CHATSY; ambas unidades están separadas en commits independientes y cubiertas por pruebas focalizadas y regresiones ampliadas. No se modificaron dependencias, SDK, parches, proveedores ni el navegador de agentes. **APPROVED WITH LIMITATIONS** para la entrega local; la verificación real de `window.close()` en Electron, la ejecución real de Claude Code contra proveedores y el procesamiento real de PDF quedan como pruebas no ejecutadas, y los transcripts ya contaminados no se reparan por diseño upstream.
