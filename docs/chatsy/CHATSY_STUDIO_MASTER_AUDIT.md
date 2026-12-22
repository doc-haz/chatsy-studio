# CHATSY STUDIO — MASTER AUDIT

> Auditoría técnica integral de los forks **CHATSY STUDIO Desktop** y **CHATSY STUDIO Mobile**.
> Documento de diagnóstico y planificación. No contiene cambios de código.

| Campo | Valor |
|---|---|
| Autor | NOVA — Ingeniero Principal de Ejecución |
| Fecha | 2026-12-17 |
| Repositorio Desktop | `C:\Azuara\Chatsy Studio` — `https://github.com/doc-haz/chatsy-studio` |
| Repositorio Mobile | `C:\Azuara\Chatsy Studio Mobile` — `https://github.com/doc-haz/chatsy-studio-mobile` |
| Upstream Desktop | `https://github.com/CherryHQ/cherry-studio` |
| Upstream Mobile | `https://github.com/CherryHQ/cherry-studio-app` |
| Rama auditada (ambos) | `chatsy-development` |
| Versión Desktop | `CherryStudio` 2.2.8 |
| Versión Mobile | `cherry-studio-app` 0.7.1 |
| Estado | Auditoría completada. Sin modificaciones de código ni de repositorios upstream. |

**Licencia observada:** AGPL-3.0 en ambos repositorios (`LICENSE`). Algunos paquetes internos tienen licencia propia publicada (por ejemplo, `packages/remote-protocol` y `packages/remote-transport` son MIT según su `package.json`; `packages/provider-registry` es MIT). Cualquier distribución modificada debe cumplir AGPL-3.0 (incluido el deber de ofrecer el código fuente a usuarios de red) y conservar avisos de licencia.

**Método:** lectura estática de código, configuración, documentación de referencia y estado Git de ambos forks. No se ejecutaron builds completos ni pruebas E2E; no hubo cambios de estado.

**Limitación de entorno:** la verificación se ejecutó en Windows (`C:\Azuara\...`). El entorno Ubuntu (ROG Ally X) indicado como entorno principal de NOVA no estaba disponible en esta sesión; su verificación queda como tarea de la Fase 0/1. El análisis de disponibilidad de repositorios sí se realizó: ambos existen, tienen remotos `origin` (fork) y `upstream` correctos, y están exactamente sincronizados con `upstream/main` (0 commits de diferencia en ambos sentidos).

## Resumen ejecutivo

CHATSY STUDIO parte de dos forks **sin modificaciones propias** de Cherry Studio: Desktop v2.2.8 (Electron + React + TypeScript + SQLite/Drizzle) y Mobile v0.7.1 (Expo SDK 58 + React Native 0.88 + SQLite/Drizzle). Ambos puntos de partida son bases muy maduras y con una superficie funcional amplia: 70 proveedores de modelos, 20 proveedores de búsqueda web, 35 paquetes `agent-runtime*` (29 adaptadores ACP + Claude Code, Codex, Cursor y Pi Durable), 39 presets de agentes locales, sistema completo de Skills y MCP, acceso remoto cifrado Desktop↔Mobile con Relay y P2P, y una arquitectura de actualizaciones tanto para Desktop como para Mobile.

No existe todavía ninguna implementación de **CHATSY HOME**, **MAGI**, **llama.cpp**, **Qwen local (LLM)** ni **Command Code GOAT** en el código. Las únicas referencias cercanas son:

- `commandcode` como proveedor registrado y `command-code` como preset ACP de agente local en Desktop.
- `opencode` como proveedor y preset ACP de agente local en Desktop.
- Qwen como modelos remotos, como modelos locales de voz/embedding (`qwen3-asr-1.7b`, `qwen3-tts-0.6b`, `qwen3-embedding-0.6b`) y como preset ACP `qwen`.
- Una mención textual a `llama.cpp` en un comentario de regex de errores del Unified Gateway (`src/main/features/apiGateway/errors.ts`), no una integración.
- Búsqueda de `chatsy`, `CHATSY HOME`, `MAGI` y `GOAT` sin coincidencias funcionales en el código de ambos repos.

### Hallazgos clave

| # | Hallazgo | Impacto | Estado |
|---|---|---|---|
| 1 | Ambos forks están limpios y sincronizados con upstream (0/0). | Base ideal para empezar, pero cualquier cambio futuro debe gestionarse para no perder sincronización. | ✅ Verificado |
| 2 | No hay integración de LLM local de chat ni de llama.cpp. | El objetivo "llama.cpp + Qwen local" requiere construir un runtime/proveedor nuevo, no solo configuración. | ⏳ Pendiente |
| 3 | No existe memoria compartida entre Desktop y Mobile. | Hay memoria por agente, Knowledge Bases y MCP Memory, pero no un sustrato sincronizado. | ⏳ Pendiente |
| 4 | El protocolo remoto existe y es reutilizable, pero Mobile está en versiones anteriores (`remote-protocol` 0.13.0 vs 0.14.1; `remote-transport` 0.3.0 vs 0.3.2). | Riesgo de incompatibilidad y de no disponer de las últimas capacidades (uploads, formularios declarativos, tareas, etc.). | 🧪 Parcial / alinear |
| 5 | El acceso remoto Desktop↔Mobile ya implementa pairing, Noise XX, JSON-RPC, Relay, P2P y archivos, pero la aceptación física y de agente remoto está pendiente según la propia documentación. | Es la vía natural para la comunicación CHATSY Desktop-Mobile; requiere validación E2E. | 🧪 Parcial |
| 6 | Desktop y Mobile usan actualizaciones ligadas a la infraestructura CherryHQ (feed `releases.cherry-ai.com`, EAS/Expo, GitHub/GitCode CherryHQ, firma Cherry). | Un fork necesita aislar identidad, feeds y firma para no mezclar versiones ni romper updaters. | ⏳ Pendiente de diseño |
| 7 | La marca, appId, protocolo `cherrystudio://` y textos siguen siendo Cherry Studio. | Hay que decidir el branding y la compatibilidad de deep links antes de distribuir. | ⏳ Pendiente |
| 8 | La autenticación de terceros ya usa flujos oficiales (OAuth PKCE, device flow, CLI externo) y no hay extracción de tokens. | Es la base correcta para cumplir condiciones de servicio; cualquier integración debe mantenerse en esos flujos. | ✅ Implementado |
| 9 | Existe un Unified Gateway local (Elysia) con protocolos OpenAI/Anthropic/Gemini/MCP. | Es un punto de integración clave para CHATSY HOME, MAGI, proveedores remotos y clientes externos. | ✅ Implementado |
| 10 | El empaquetado nativo es complejo (múltiples addons, binarios descargados en runtime, Docker/QEMU en Linux, hooks de firma). | Windows/Linux/Android requieren una matriz de build y CI robusta. | 🧪 Con deuda de verificación |

### Veredicto

La base es apta para iniciar CHATSY STUDIO sin reescribir la arquitectura. La prioridad no es crear funcionalidades visibles todavía, sino:

1. **Asegurar el fork**: ramas, sincronización con upstream, trazabilidad de cambios y CI.
2. **Alinear el protocolo remoto** Desktop↔Mobile para que la comunicación entre ambos sea fiable y compatible con las versiones actuales.
3. **Aislar identidad, build y actualizaciones** para que CHATSY STUDIO no dependa de los canales de CherryHQ.
4. **Definir contratos** de CHATSY HOME y MAGI antes de integrarlos.
5. **Abordar después** memoria compartida, llama.cpp/Qwen local, Command Code GOAT/OpenCode y proveedores remotos.

### Decisiones que requieren aprobación del propietario

1. **Alcance de CHATSY HOME**: API/contrato, proceso de despliegue y si Desktop/Mobile lo consumen como servicio local, remoto o embebido. No se modifica CHATSY HOME por iniciativa propia.
2. **Alcance de MAGI**: funciones exactas, si es capa de orquestación, memoria, identidad o UI, y su relación con CHATSY HOME.
3. **Marca e identidad**: si se mantiene `com.kangfenmao.CherryStudio` / `cherrystudio://` por compatibilidad o se crea identidad CHATSY nueva. Afecta a actualizaciones, deep links y migraciones.
4. **Infraestructura de actualizaciones**: feed propio (URL y firma) y si se conserva el canal de actualización upstream como opción.
5. **llama.cpp/Qwen local**: modelo(s) objetivo, hardware mínimo, backends (CPU/GPU) y si se empaqueta binario o se descarga bajo demanda.
6. **Memoria compartida**: qué se comparte (hechos, journals, Knowledge Bases, conversaciones), política de conflicto y si pasa por el protocolo remoto o por CHATSY HOME.
7. **Distribución AGPL**: política de publicación de fuente y avisos para builds de red.

## Índice

1. Arquitectura Desktop
2. Arquitectura Mobile
3. Inventario completo de agentes
4. Inventario de proveedores
5. Sistema de Skills
6. Sistema MCP
7. Autenticación
8. Protocolos remotos
9. Sistemas de actualización y sincronización con upstream
10. Dependencias y requisitos multiplataforma
11. Componentes reutilizables
12. Riesgos técnicos
13. Plan de implementación por fases
14. Estimación de complejidad y dependencias entre tareas
A. Anexo: índice de evidencias
B. Anexo: decisiones abiertas y siguiente paso

---

## 1. Arquitectura Desktop

### 1.1 Stack y arranque

- **Runtime:** Electron `45.2.2`, Node `>=26.15.0 <27`, pnpm `12.6.0`, React `19.3.1`, TypeScript `5.9.3` + `@typescript/native` `7.1.1-rc` (`tsrs`, usado por `tsc`/typecheck), Vite `8.4.1`, `electron-vite` `6.0.0`, Drizzle `0.44.5`, `better-sqlite3` `13.0.3`.
- **Entrada main:** `package.json` → `"main": "./out/main/main.js"`. `src/main/main.ts` es un bootstrap mínimo: preboot síncrono → `application.bootstrap()` → `registerIpc()`.
- **Contenedor de servicios:** `src/main/core/application/Application.ts` + `src/main/core/application/serviceRegistry.ts` (`services`/`serviceList`, ~100 servicios) + `src/main/core/lifecycle/` (`ServiceContainer`, `LifecycleManager`, `DependencyResolver`, fases `Phase.BeforeReady | Background | WhenReady`, decoradores `@Injectable`, `@ServicePhase`, `@DependsOn`, `@Conditional`, `@Priority`, `@ErrorHandling`).
- **Rutas internas:** `src/main/core/paths/pathRegistry.ts` congela rutas nombradas (`app.database.file`, `feature.agents.skills`, `feature.backup.restore.staging`, etc.).
- **Documentación de referencia:** `docs/dev/references/architecture/{README,main-process,renderer,shared-layer,utility-process}.md`.

### 1.2 Modelo de procesos

| Proceso / frontera | Implementación | Notas |
|---|---|---|
| **Main** | `src/main/main.ts`, `src/main/core/application/Application.ts` | Node con acceso a SQLite, sistema de archivos, red Electron (`net.fetch`), ventanas, servicios. |
| **Preload** | `src/preload/{preload,simplest,databaseUpgrade,webview,miniAppBridge,mcpAppGuest}.ts` | 6 bundles definidos en `electron.vite.config.ts`; exponen `window.api`, `window.electron`, `window.cherry` (Mini Apps), puentes IPC para webviews y MCP Apps. |
| **Renderer** | `src/renderer/windows/*`, `src/renderer/routes/*`, `src/renderer/pages/*` | 11 entradas HTML: ventana principal, subventana, Quick Assistant, selección (action/agent/toolbar/capsule), databaseUpgrade, legacyUpgrade, userDataRelocation, screenshot. Router TanStack file-based con `autoCodeSplitting`. |
| **Utility processes** | `src/main/core/utilityProcess/` (`UtilityProcessManager`, `ProcessHost`, `defineUtilityProcess`, `StreamChannel`) y entries en `out/utility-process/*.js` | 7 entries: `terminal-host`, `automation-repl`, `inference-tts`, `inference-asr`, `inference-embedding`, `inference-ocr`, `voice-audio`. Se usan para aislamiento de fallos/cancelación (`cooperative`/`terminate`), circuit breaker (3 fallos) e idle TTL. |
| **Pi ACP** | `electron.vite.pi.config.ts` → `out/pi-acp/index.mjs` | Bundle ESM de `@cherrystudio/agent-runtime-pi-acp`; se empaqueta como `extraResources/pi-acp`. |
| **Workers Node** | `src/main/data/db/databaseUpgradeWorker.ts`; `src/main/ai/tools/codeMode/runtime.ts` | El worker de upgrade aplica migraciones sobre una copia `work.sqlite`. `codeMode/runtime.ts` usa `worker_threads` y declara explícitamente que **no es un sandbox de seguridad**. |
| **Terminal / PTY** | `src/main/services/terminal/` (`TerminalService`), `native/terminal-scope/`, `patches/node-pty@1.1.0.patch` | Utility process `terminal-host` con emulador Ghostty WASM, `node-pty` y supervisor nativo `terminal-scope` (Windows Job Object / POSIX `waitid`). |
| **Sandbox OS** | `packages/sandbox` (`@cherrystudio/sandbox`, MXC SDK), `src/main/services/SandboxService.ts` | Backends macOS Seatbelt, Windows ProcessContainer (BaseContainer) y Linux Bubblewrap; RPC JSON-RPC 2.0 por stdio. Uso actual principal: agente Cherry Support y shells de Claude Code/Pi Durable. |
| **Webviews aisladas** | `src/main/features/miniApp/runtime/`, `src/main/ai/mcp/McpAppViewService.ts` | Partición aislada por app, scheme `cherry-miniapp://` y `cherry-mcp-app`, CSP/allowlists y preloads mínimos. |
| **QuickJS WASI** | `packages/sandbox` no lo usa; se usa en `src/main/services/automation/utilityEntries/AutomationKernel.ts` | Kernel del Automation REPL (límite 32 MiB, deadline 60 s, sin fs/fetch/módulos). Dependencia `quickjs-wasi@3.6.2`. |

### 1.3 Organización de `src/main`

| Directorio | Responsabilidad y piezas clave |
|---|---|
| `core/` | Runtime neutral: `application/`, `lifecycle/`, `preboot/` (7 pasos), `window/` (`WindowManager`, `windowRegistry`, `nativeWindow`), `utilityProcess/`, `job/` (`JobManager`), `scheduler/` (`SchedulerService`, Croner), `power/`, `paths/`, `logger/` (Winston), `security/` (`validateSender`, `guardedIpc`, `selfHardenedSessions`, `guestNetwork`), `diagnostics.ts`. |
| `ipc/` | `IpcApiService.ts`, `IpcRouter`, `handlers/*.ts` (63 ficheros de dominio agregados en `handlers/ipcHandlers.ts`). |
| `data/` | `DbService`, `CacheService`, `PreferenceService`, `DataApiService` (`data/api/core/{ApiServer,MiddlewareEngine}` y 33 handlers REST), `bootConfig/`, `db/` (schemas, migraciones, restore, seeding), `migration/` (v1→v2, `legacyBridge*`, `migrationStatus`). |
| `ai/` | Dominio núcleo: `AiService`, `streamManager/`, `provider/` (factory, endpoints, config, listModels, credential), `runtime/` (`acp/`, `claudeCode/`, `codex/`, `cursor/`, `piDurable/`, `aiSdk/`, `cli/`, `terminal/`, `fork/`), `agentSession/` (`AgentSessionRuntimeService`, proyecciones, fork, recovery), `agents/` (`AgentJobsService`, `AgentLifecycleService`, built-in), `mcp/`, `localModel/`, `voice/`, `tools/`, `skills/`, `toolApproval/`, `contextBuild/`, `hooks/`, `channels/` (8 adaptadores IM), `messages/`, `replay/`, `observability/`, `tokens/`. |
| `features/` | Dominios grandes: `apiGateway/` (Elysia, rutas OpenAI/Anthropic/Gemini/MCP/Knowledge, `ModernMcpProxy`), `browser/` (sesiones CDP, snapshots, acciones), `fileProcessing/` (OCR/documentos), `knowledge/` (ingesta, sqlite-vec + FTS5, jobs), `miniApp/` (instalación, permisos, runtime), `plugins/` (`PluginManagerService`, packaging, proyección de skills/MCP). |
| `services/` | Servicios de negocio: ventana/tema/tray/atajos, `remoteAccess/`, `apiGateway` externo, `proxy/`, `network/`, `webSearch/`, `oauth/`, `cherryCloud/`, `terminal/`, `automation/`, `SandboxService`, `ComputerUseService`, `cliHost/` (`CodeCliService`, `LocalAgentInstallService`), `localRuntime/`, `file/` (`FileManager`, `FileIntakeService`, `FileEditService`), `AutoBackupService`, `LegacyBackupManager`, `WebDav`, `S3Storage`, `protocol/ProtocolService`, `diagnostics/`, `errorReporting/`, `mediaProtocol/`, `selection/`, `screenshot/`, `userDataRelocation/`. |
| `utils/` | ~65 utilidades sin estado: file, ProcessRegistry, commandResolver, shellEnv, binaryResolver, bundledGit, remoteFetch, externalUrlSafety, pdf, markdownParser, windowsExecutableSignature, etc. |
| `i18n/` | Catálogo y `t()`/`getI18n()` del main. |

### 1.4 Capa IPC y APIs internas

Existen tres planos coexistiendo, documentados en `docs/dev/references/ipc/README.md`:

1. **IpcApi (RPC tipado, Zod obligatorio).**
   - Contrato: `src/shared/ipc/define.ts` (`defineRoute({ input, output })`), registro global en `src/shared/ipc/schemas/ipcSchemas.ts` (`ipcRequestSchemas` agrega ~58 módulos de esquemas; `IpcRoute`, `IpcEventSchemas`).
   - Main: `IpcRouter<S>.dispatch(route, input, ctx)` valida con `safeParse`, lanza `IpcError(VALIDATION_FAILED)`; `IpcApiService` registra `ipcMain.handle(IpcChannel.IpcApi_Request = 'ipc-api:request')`, aplica `validateSender(event)` (`core/security/validateSender.ts`), serializa `IpcResult`/`IpcError`, emite eventos `ipc-api:event` a través de `WindowManager`.
   - Preload: `src/preload/ipc.ts` expone `window.api.ipcApi = { request, on }`.
   - Renderer: `src/renderer/ipc/ipcApi.ts` (`unwrap`, reconstrucción de `IpcError`) y `useIpcOn.ts`.
2. **DataApi (datos de negocio sobre SQLite).**
   - `src/main/data/api/core/ApiServer.ts` + `MiddlewareEngine` + `IpcAdapter`; canales `DataApi_Request` / `DataApi_DataChanged` (`src/shared/IpcChannel.ts`); 33 handlers en `src/main/data/api/handlers/`.
   - Renderer: `src/renderer/data/DataApiService.ts` y hooks `useQuery`/`useMutation`/`useInfiniteQuery` (`src/renderer/data/hooks/useDataApi.ts`).
   - **Preference** (`Preference_*`) y **Cache** (`Cache_Sync`, `Cache_GetAllShared`) tienen canales propios.
3. **Legado y canales especiales.**
   - `src/main/ipc.ts` (`registerIpc`, `handleGuarded`) conserva solo backup (`Backup_*`) y archivo (`File_*`); contiene `TODO(v2)` para descomponerse.
   - Canales fuera de IpcApi: `Python_ExecutionRequest/Response` (RPC inverso main→renderer para Pyodide), `Tab_MoveWindow`, `App_LogToMain`.

Seguridad de frontera: `validateSender.ts` (`isAppRendererUrl`), `guardedIpc.ts`, `selfHardenedSessions.ts`, `guestNetwork.ts`, y allowlist de navegación en `src/main/services/mainWindowNavigation.ts` (`ALLOWED_ROUTE_PREFIXES`).

### 1.5 Datos y persistencia

- **Motor:** `better-sqlite3@13.0.3` con una conexión síncrona persistente en main; `drizzle-orm` con `casing: 'snake_case'`.
- **Servicio:** `src/main/data/db/DbService.ts` (`@ServicePhase(BeforeReady)`, `@Priority(10)`, `@ErrorHandling('fail-fast')`): `ensureDatabaseIntegrity()`, `configurePragmas()` (`journal_mode=WAL`, `synchronous=NORMAL`, `foreign_keys=ON`, `busy_timeout=5000`), `migrateDb()`, `withWriteTx()` (`BEGIN IMMEDIATE`), `createSnapshot()` (`VACUUM INTO`), `checkpointTruncate()`.
- **Esquemas:** ~47 ficheros en `src/main/data/db/schemas/` (topics, messages, files, knowledge, assistants, groups, tags, pins, prompts, mcpServer, jobs, notes, paintings, translate, channel, agentSession*, agentTask*, agentWorkspace*, agentDurableStore, plugin*, miniApp, remoteCommand, apiGatewayPairedDevice, aiUsageRecord, etc.).
- **Migraciones:** 62 SQL en `migrations/sqlite-drizzle/` (`0000_orange_jasper_sitwell` … `0061_agent_task_conversation`) + `meta/_journal.json`. Regla `append-only` en `migrations/README.md`. `src/main/data/db/runMigrations.ts` ejecuta `migrate()` con `PRAGMA foreign_keys=OFF`, `foreign_key_check` y replay idempotente de `CUSTOM_SQL_STATEMENTS` (FTS5/triggers de `message.ts` y `agentSessionMessage.ts`).
- **Upgrade en caliente:** si hay migraciones pendientes, `DbService` usa `databaseUpgradeWorker.ts` (worker thread sobre `work.sqlite`) y muestra la ventana `databaseUpgrade`. La aplicación de migraciones lee los archivos desde `extraResources/migrations/sqlite-drizzle`, no dentro del asar.
- **Funciones SQL:** `src/main/data/db/sqliteFunctions.ts` (`unicode_lower`, `search_regexp`, `browser_url_search_text`, `knowledge_item_name`).
- **Knowledge Base:** `src/main/features/knowledge/` con `KnowledgeIndexStore`, `BetterSqlite3VectorIndex.ts` (`vec_distance_cosine` sobre BLOB float32 LE), FTS5 trigram y fusión RRF; `sqlite-vec` vía fork `@aiany/sqlite-vec` con binarios por plataforma en `optionalDependencies`.
- **Backup/restore:** `src/main/services/LegacyBackupManager.ts` (formato ZIP v7, `DIRECT_BACKUP_VERSION = 7`, marcado como LEGACY mientras el backup v2 no termina), `AutoBackupService.ts`, `WebDav.ts`, `S3Storage.ts`, `nutstore/`; staging y promoción de restore en `src/main/core/preboot/backupRestoreGate.ts`, `restorePromotion.ts`, `restoreJournal.ts`. Restore rechaza formatos v1.
- **Import/export:** importadores de conversaciones locales en `src/main/services/conversationImport/` (Claude Code, Codex, OpenCode, WorkBuddy, DSH); exportación Word/Obsidian en `ExportService.ts`/`ObsidianVaultService` y el resto de formatos en renderer.

### 1.6 Renderer y UI

- **Windows:** `src/renderer/windows/{main,sub-window,quickAssistant,selection/*,screenshot,databaseUpgrade,legacyUpgrade,userDataRelocation}`; `main/MainApp.tsx` y `main/AppShell.tsx` montan la aplicación principal con `prepareWindow.ts` y hooks como `useAppUpdateHandler.ts`.
- **Rutas:** `src/renderer/routes/__root.tsx`, `app.tsx`, `settings.tsx`; rutas de app `agents.tsx`, `api-gateway.tsx`, `browser.tsx`, `chat.tsx`, `code.tsx`, `file-preview.tsx`, `files.tsx`, `knowledge.tsx`, `launchpad.tsx`, `local-agents.tsx`, `marketplace.tsx`, `mini-app.tsx`, `notes.tsx`, `paintings.tsx`, `plugins.$pluginId.$pageId.tsx`, `scheduled-tasks.tsx`, `translate.tsx`, `usage.tsx`; ~43 rutas de settings.
- **Páginas:** `src/renderer/pages/` con 17 dominios, incluidos `agents/`, `localAgents/`, `settings/ProviderSettings/`, `settings/UsageSettings/`, `settings/DeviceConnectionsSettings/`, `apiGateway/`, `knowledge/`, `marketplace/`, `miniApps/`.
- **Servicios de renderer:** singletons no-UI en `src/renderer/services/` (por ejemplo `AppEditionService.ts`, `WebviewRuntimeService.ts`, `NotesService.ts`, `PyodideService.ts`, `BackupService.ts`, `AgentBrowserRuntimeService.ts`, `PluginHostBridge.ts`); transporte de streaming en `src/renderer/services/aiTransport/` (`MessageProjectionService`, `StreamDispatchService`, `ToolResultService`).
- **Datos/caché en renderer:** `src/renderer/data/` (`DataApiService`, `CacheService`, `PreferenceService`, `InfiniteQueryCacheManager`, hooks `usePreference`, `useCache`, `useReorder`).
- **Workers web:** `src/renderer/workers/{codeHighlight,fileEditor,mermaid,plantUml,pyodide}.worker.ts`.
- **UI compartida:** `packages/ui` (`@cherrystudio/ui`, design system Shadcn/Tailwind, iconos, code-highlight, Mermaid, charts, gen-ui); `packages/file-preview`, `packages/cherry-avatar`, `packages/extension-table-plus`.
- **i18n:** `src/renderer/i18n/` con ~18 locales, más `src/main/i18n/`.

### 1.7 Paquetes del workspace Desktop

`pnpm-workspace.yaml` incluye `packages/*`, `plugins/*` y `native/system-speech`. Principales grupos:

| Grupo | Paquetes / propósito |
|---|---|
| **Runtimes de agente** | 35 paquetes `@cherrystudio/agent-runtime*`: base `agent-runtime` (contratos `contracts.ts`, `cli.ts`, `stdio.ts`, `tools.ts`), base ACP `agent-runtime-acp`, 29 adaptadores `*-acp`, y `agent-runtime-claude-code`, `agent-runtime-codex`, `agent-runtime-cursor`, `agent-runtime-pi-durable`; más `agent-behavior` (reglas/puertos neutrales y fake harness). |
| **Providemiento de modelos** | `provider-registry` (catálogo de proveedores/modelos, `data/*.json` generados), `aiCore` (extensiones sobre Vercel AI SDK), `ai-sdk-provider` (CherryIN multi-endpoint, reranking, reasoning transform), `web-search` (20 proveedores). |
| **Acceso remoto** | `remote-protocol` (0.14.1), `remote-transport` (0.3.2), alias de test `remote-protocol-v0` (0.1.0). |
| **Extensiones y plugins** | `protocol` (tipos host↔plugin), `plugin-sdk` (`@cherrystudio/plugin-sdk`, exports shared/api/server/server-agent/ui/ui-agent), `plugins/github` y `plugins/vcs` (plugins built-in). |
| **UI y multimedia** | `ui`, `cherry-avatar`, `extension-table-plus`, `file-preview`, `gen-ui-protocol`. |
| **Sandbox y speech** | `sandbox` (`@cherrystudio/sandbox`, MXC), `native/system-speech` (`@cherrystudio/system-speech`, helpers nativos Apple/Windows). |

Build de paquetes: `pnpm packages:build` compila `provider-registry → ai-sdk-provider → ai-core → extension-table-plus → remote-protocol → remote-transport → gen-ui-protocol → cherry-avatar → file-preview → system-speech → web-search`; `pnpm build:agent-runtimes` compila los runtimes y `agent-behavior`.

### 1.8 Build y empaquetado

- **Pipeline:** `pnpm build` = `build:agent-runtimes` → `typecheck` (`pnpm check --all --group types`) → `dotenv -- electron-vite build` → `build:utility-process` (`electron.vite.entries.config.ts` + `build:pi-acp`).
- **Dev:** `pnpm dev` = builds de runtimes + `prepare:system-speech` + `rebuild:electron` (`electron-rebuild --force --only better-sqlite3`) + `download:binaries` + `build:utility-process` + `electron-vite dev`.
- **Configuración Vite:** `electron.vite.config.ts` define aliases (`@main`, `@application`, `@data`, `@shared`, `@renderer`, `@logger`, `@cherrystudio/*`), externalización de dependencias nativas, 11 entradas HTML y plugins de build (selection panel, terminal-scope, miniApp themes, tree-sitter WASM, release metadata, Sentry source maps, visualizer). `electron.vite.entries.config.ts` compila los 7 utility processes; `electron.vite.pi.config.ts` compila el bridge Pi ACP.
- **electron-builder:** `electron-builder.yml` con targets `nsis` + `portable` (Windows x64/arm64), `dmg` + `zip` (macOS), `AppImage` + `deb` + `rpm` (Linux x64/arm64). `beforePack`/`afterPack` en `scripts/packaging/` preparan `better-sqlite3`, `node-pty`, `external-app`, `terminal-scope`, `system-speech`, OpenCV/WASM, runtime de Computer Use y binarios por arquitectura. `apps` se publican bajo `https://releases.cherry-ai.com` (feed CherryHQ).
- **Release:** `scripts/release/` gestiona `js-bundle.js`, manifiestos `latest*.yml`, validación de artefactos, notas multiidioma y sincronización con GitHub/GitCode/COS (infraestructura CherryHQ). `build:win`, `build:linux`, `build:mac` y sus variantes `:x64`/`:arm64`.

### 1.9 Estado de la arquitectura Desktop

| Área | Estado | Evidencia |
|---|---|---|
| Ciclo de vida, contenedor de servicios, path registry | ✅ Implementado | `src/main/core/application/`, `src/main/core/lifecycle/`, `src/main/core/paths/` |
| IpcApi tipada y DataApi | ✅ Implementado (migración viva) | `src/shared/ipc/`, `src/main/ipc/IpcApiService.ts`, `src/main/data/api/` |
| SQLite/Drizzle, migraciones append-only, upgrade worker | ✅ Implementado | `src/main/data/db/DbService.ts`, `runMigrations.ts`, `databaseUpgradeWorker.ts` |
| Utility processes (terminal, automation, inferencia, voice) | ✅ Implementado con límites V1 | `src/main/core/utilityProcess/`, `electron.vite.entries.config.ts` |
| Sandbox OS MXC | 🧪 Implementado con limitaciones por plataforma | `packages/sandbox`, `docs/sandbox/architecture.md` (Windows proxy/deny overrides no soportados; Linux proxy no soportado; aceptación nativa pendiente; solo Support usa overlay por defecto) |
| Plugin host aislado para plugins de terceros | ⏳ Pendiente | Existe `plugin-sdk`, `PluginManagerService` y primitivas RPC, pero `PluginHostService` no está cableado; plugins built-in corren in-process |
| IPC legado `src/main/ipc.ts` | ⏳ Pendiente de retirada | `TODO(v2)` en `src/main/main.ts` y `docs/dev/references/ipc/README.md` |
| `renderer/src/features/` | ⏳ Objetivo no materializado | `docs/dev/references/architecture/renderer.md` lo declara target; en disco no existe |
| Edición/marca multi-edición | 🧪 Scaffolding parcial | `__APP_EDITION__` fijo a `'global'`, `src/main/utils/appEdition.ts` hard-code, `AppEditionService.ts` escucha cambios |
| QuickJS WASI | ✅ Usado en Automation REPL | `src/main/services/automation/utilityEntries/AutomationKernel.ts`; no es sandbox OS |
| Verificación Linux / Windows ARM64 | 🧪 Parcial | `native/terminal-scope/README.md` admite verificación Linux pendiente; system-speech no soporta win-arm64 |

---

## 2. Arquitectura Mobile

### 2.1 Stack y arranque

- **Runtime:** Expo SDK `58` (`expo ~58.0.22`), React Native `0.88.1`, React `19.3.0`, TypeScript `~7.0.2`, Node `24.x`, pnpm `12.2.1`, Hermes como runtime único, `expo-router` `58.0.29`, `expo-sqlite` `~58.0.15`, Drizzle `0.45.2`, `react-native-reanimated` `4.7.1`, `react-native-worklets` `0.13.0`, Uniwind `1.6.4` sobre `tailwindcss` `4.3.0`.
- **Entrada:** `index.ts` registra diagnósticos, selecciona Storybook o `selectActiveProfile()` → `expo-router/entry`.
- **Layout raíz:** `src/app/_layout.tsx` importa preboots (`src/bootstrap/preboot/{abortSignal,blob,promise,webCrypto}`) y monta la cadena de providers: navegación, teclado, portal, overlays, toasts, React Query, `AppBootstrapProvider`, bootstrap gate, error boundary, tema, update provider, background activity, i18n, `ConversationProvider`, `SystemEntryBridge`, `RootStack`, diálogos lazy de backup/cloud/MCP/SSH.
- **Sin IPC ni proceso backend separado:** todo corre en un único runtime Hermes. La frontera frontend/backend es una regla de dependencias TypeScript aplicada por Oxlint: solo `src/bootstrap` puede importar a la vez `frontend` y `backend`. Documento: `docs/references/architecture-overview.md` y `src/backend/README.md`.

### 2.2 Capas

| Directorio | Responsabilidad |
|---|---|
| `src/app/` | Rutas finas de Expo Router (~123 archivos); re-exportan pantallas y no contienen UI propia (`src/app/README.md`). |
| `src/frontend/` | `features/` (pantallas y lógica de página), `components/`, `appShell/` (30 módulos: account, appUpdate, backup, cloud, conversation, devicePairing, filePreview, layout, mcp, navigation, observability, speechPlayback, ssh, systemEntry, uuRemote…), `data/` (React Query, `DataApiProvider`, `PreferenceProvider`), `hooks/`, `i18n/`, `styles/`, `types/`, `utils/`. |
| `src/backend/` | Dominio in-process: `ai/` (Pi runtime, MCP, generación de imagen, proveedores), `data/` (DbService, DataApi, preferencias, migraciones, almacenes), `services/` (workflows: desktopConnections, remoteAgent, cloud, enterprise, providers, skills, appUpdate, backup, ssh, jobs, systemEntry…), `core/` (contenedor/lifecycle), `types/`, `utils/`. |
| `src/bootstrap/` | Composition root: `preboot/`, `composition/` (`createAppBootstrapRuntime.ts`, `createBackendServices.ts`, `createBackend.ts`, `createDataServices.ts`), `runtime/`, `profile/` (`installationProfiles.ts`, `installationAccount.ts`). |
| `src/shared/` | Contratos de workflow y DTOs portables: `contracts/backend.ts` (interfaz `Backend` con módulos `account, teamAgent, cloud, ssh, backgroundExecution, appUpdate, backup, deepseekImport, systemEntry, agent, agentAutoConfigure, agentTemplates, remoteAgent, desktopConnections, uuRemote, diagnostics, documentExport, file, mcp, models, paintings, permissions, plugins, profile, providers, skills, translation, webSearch, voice`), `data/api`, `core`, `utils`, `backgroundActivity`, `notifications`. |
| `src/types/` | Declaraciones globales/generadas (`uniwind-types.d.ts`). |

Bootstrap: `createAppBootstrapRuntime.ts` construye un `ApplicationHost` con `serviceList` de `src/backend/core/application/serviceRegistry`, con fases **Gate** (cache → SQLite → preferencias ordenadas por grafo de dependencias) y **PostReady**; `dispose()` es idempotente. El frontend consume módulos con `useBackendModule()`; CRUD vía `DataApiProvider`/`ApiClient`; preferencias vía `PreferenceProvider`/`PreferenceClient`.

### 2.3 Navegación

- `src/app/_layout.tsx` monta el Stack raíz: `(drawer)`, `onboarding`, `subscription`, `login`, `auth/callback`, `auth/private-callback/[state]`, `home`, `search`, `files/[fileEntryId]`, `share-destination`, `mermaid-diagram`, `edit-reply`, `uu-remote/callback`, `share`.
- `(drawer)/(content)/(main)/(tabs)`: pestañas `(chat)` (`index`, `remote`, `team`), `agents`, `agent-market`, `drawings`, `library`, `mcp`, `plugins`, `skills`, `ssh`, `tools`, `devices`, `more`; además `scheduled-tasks/[connectionId]`, `paintings/[paintingId]`, `trash`.
- `settings/**`: apariencia, chat, datos (WebDAV/S3/DeepSeek), conexiones de dispositivo, modelo, notificaciones, permisos, privacidad, perfil, proveedor (incluye `desktop-sync`), sidebar, trash, uso, voz.
- `onboarding/**`: conexión, proveedor, sincronización, modelo, suscripción, conexiones de dispositivo.
- `src/app/+native-intent.ts` redirige SSO privado, Cloud AMD y UU Remote; callbacks `oauth/callback`, `auth/callback`, `auth/private-callback/[state]`, `uu-remote/callback`.

### 2.4 Backend y base de datos

- **SQLite:** `src/backend/data/db/DbService.ts` (`@Injectable('DbService')`), `SQLite.openDatabaseSync('cherry.db', { finalizeUnusedStatementsBeforeClosing: false })`, Drizzle con `casing: 'snake_case'`, PRAGMAs (`foreign_keys=ON`, `busy_timeout=5000`, `journal_mode=WAL`, `synchronous=NORMAL`), lecturas/escrituras serializadas (`withRead`/`withWriteTx`, cola `writeTail`, `BEGIN IMMEDIATE`) y drenado en `onStop`. En `onInit`: open → PRAGMAs → `applyDatabaseMigrations` → `runCustomMigrations` → `seedDatabase`.
- **Migraciones:** 28 archivos en `migrations/sqlite-drizzle/` (`0000_initial.sql` … `0027_agent_session_trash.sql`) + `meta/_journal.json`. `src/backend/data/db/migrations.ts` importa cada SQL con `babel-plugin-inline-import` (Expo no lee el directorio en runtime); `migrationRunner.ts` aplica por transacción con backfills reanudables y progreso (`subscribeMigrationProgress`). `scripts/checkMigrations.ts` valida integridad.
- **Esquemas:** `src/backend/data/db/schemas/` (agent, agentGlobalSkill, agentSkill, agentSession, agentSessionMessage/Part/ToolOutput, agentToolBinding, aiUsageRecord, appState, creation/creationBoard, desktopConnection, fileEntry/fileFolder/libraryFile, job, mcpServer, pluginAuthorization, preference, userModel, userProvider). FTS en `customSql.ts`.
- **Segundo SQLite de Pi:** `src/backend/data/db/AgentSqlDatabase.ts` da conexión encolada a `SqliteStorage` de `pi-durable` (`pi-agent.db`, copia de trabajo desechable; ver `docs/references/agent/pi-durable-migration.md`).
- **Otros almacenes:** Cache backend en MMKV (`cherry-backend-cache-persist`), Cache frontend separado, `PreferenceService` (SQLite + caché), `SshProfileService` (MMKV versionado), perfiles por identidad en `Documents/profiles/<id>/` con SecureStore/MMKV prefijados (`docs/references/enterprise.md`), `storagePaths.ts`, `backupDatabase.ts`.
- **Data API:** handlers en `src/backend/data/api/` (agents, sessions, messages, skills, mcpServers, pluginCatalog, models, providers, files, jobs, paintings, desktopConnections, sshProfiles, aiUsageRecords, trash…) y workflows tipados en `src/shared/contracts`.
- **Jobs durables:** `src/backend/services/jobs/JobRuntime` sobre tabla `job` (paintings, Office, export).

### 2.5 Paquetes internos Mobile y versiones compartidas

| Paquete | Versión | Propósito |
|---|---|---|
| `@cherrystudio/ai-runtime` | `0.0.1-alpha.1` | Adaptadores por proveedor y AI SDK para **imagen y listado de modelos**, conexión compartida con Pi, `deepseek-dsml`, `listModels`, `usageCapture`, proveedores custom (ark, dashscope, ppio, silicon, aihubmix, minimax, modelscope, ovms, dmxapi, tokenhub, gateway, ollama, zhipu web search). No es el Agent Runtime; el lenguaje va por Pi. |
| `@cherrystudio/universal` | `0.0.1-alpha.1` | Contratos transitorios (`data/types/{model,provider,aiUsageRecord}`, `ai/reasoning`, utils); lista congelada `frozenUniversalFiles` validada por `scripts/checkCodeOrganization.ts`. |
| `@cherrystudio/ui` | `0.0.1-alpha.1` | CherryUI: primitivas RN, Reanimated, Uniwind, iconos, markdown, haptics, motion; codegen Nitro `CherryStudioUISpec`; Storybook. |
| `@cherrystudio/design-tokens` | `0.0.0` | Fuente única de color/radio/tipografía; `styles/{tokens,contract,native,shadcn,product}.css`; scripts de build y sincronización con Desktop. |
| `@cherrystudio/mobile-skills` | `0.0.0` | Skills offline empaquetadas (`skills/cherry-office/SKILL.md`, `skills/cherry-html/SKILL.md`), compiladas como string por Babel. |
| `file-preview-webview` / `mcp-app-webview` / `mermaid-webview` / `app-icons` | `0.0.0` | Webviews embebidas y set de iconos propios. |
| `@cherrystudio/ai-core` | `2.6.4` (npm) | Runtime de proveedores sobre AI SDK (Desktop workspace: `2.6.5`). |
| `@cherrystudio/ai-sdk-provider` | `0.1.15` (npm) | Proveedor AI SDK CherryIN (Desktop: `0.1.16`). |
| `@cherrystudio/provider-registry` | `0.10.4` (npm) | Catálogo de proveedores/modelos (Desktop: `0.11.0`). |
| `@cherrystudio/remote-protocol` | `0.13.0` (npm) | Protocolo remoto (Desktop: `0.14.1`). |
| `@cherrystudio/remote-transport` | `0.3.0` (npm) | Transporte Noise/JSON-RPC (Desktop: `0.3.2`). |
| `@cherrystudio/relay-client` | `0.1.0` (npm) | Cliente Relay. |
| `@cherrystudio/web-search` | `0.9.1` (npm) | Proveedores de búsqueda web. |
| `@cherrystudio/cherry-avatar` | `0.1.0` (npm) | Avatares. |
| `@earendil-works/pi-durable`, `pi-ai`, `pi-codemode`, `chord` | `1.10.0` | Stack Pi en Mobile (Desktop usa `1.7.0`). |

### 2.6 Agentes, Skills y MCP en Mobile

- **Runtime de agente:** solo **Pi Durable** (`docs/references/agent/pi-durable-migration.md`, marcado como migración experimental). `src/backend/ai/agent/host/` (`MobileAgentHost.ts`, `DurableAgentHost.ts`, `SubagentCoordinator.ts`, `TurnUserQuestions.ts`, `turnPreparation.ts`, `turnAttachments.ts`, `contextCheckpoints.ts`, `runtimeProjection.ts`, `agentImageGeneration.ts`, `skillInstructions.ts`); `src/backend/ai/agent/runtime/pi/` (49 archivos: `PiDurableAgentRuntime.ts`, `PiDurableRuntime.ts`, `PiDurableObserver.ts`, `PiRuntimeService.ts`, `piModelResolver.ts`, `piDurable{Models,Stream,Tools,Projection,ImageModel}.ts`, `piCodemodeSandbox.ts`, `piCompaction.ts`, `piOAuthModels.ts`, `PiProviderAccountAdapter.ts`, `piVertexAnthropic.ts`, `piDeepseekDsml.ts`, `piToolBudget.ts`, `piPendingInteractions.ts`).
- **Modos de agente:** `standard`, `minimal` y `pure` (`src/shared/data/types/agent.ts`, migración `0007_agent_mode.sql`); `toolApprovalMode` `default|auto`. `executionTarget` es siempre `local`.
- **Herramientas:** `src/backend/ai/agent/tools/` (`builtInTool`/`runtimeTools`/`builtInToolSource`, read/write/edit file, `runJsTool` con QuickJS en `modules/js-sandbox`, office tools, ssh, http request, workflow, ask user, desktop dispatch, file library, MCP management, agent management/config, transcribe audio, device tools calendar/reminder/health/location, web, skill, painting). Aprobaciones durables y ledger de recursos por turno.
- **Skills:** `src/backend/services/skill/` (`createSkillsModule`, `skillMarketplace`, `skillPackage`, `skillSources`, `skillArchive`, `skillStorage`, `skillAuthoring`, `skillAdaptation`, `skillCompatibility`, `cherryinSkillClient`/`cherryinSkillSource`). Fuentes: CherryIN `https://skills.cherryin.ai`, `skills.sh`, GitHub (pin por commit); límites 200 archivos / 8 MiB / 2 MiB / 24k chars; hash `directory-sha256:`; tablas `agent_global_skill`/`agent_skill`; herramientas `list_installed_skills`, `list_local_skills`, `load_skill`, `list_skill_files`, `read_skill_file`, `find_skills`, `install_skill`, `adapt_skill`, `create_skill`. La ejecución de scripts de Skill está fuera de alcance.
- **MCP:** `src/backend/ai/mcp/` (`McpRuntimeService.ts`, `mcpProtocolClient.ts` con `@modelcontextprotocol/client` 2.3.1 y `StreamableHTTPClientTransport` sobre `expo/fetch`, catálogo con TTL 5–60 min, 16 MiB; `mcpRuntimeAdapter.ts`, `mcpToolCatalogStore.ts`, `McpAppRuntime.ts`, `McpAppAccess.ts`, `mcpElicitation.ts`, `mcpResultFiles.ts`). OAuth en `src/backend/services/mcp/{McpOAuthRuntime,mcpOAuthFetch}.ts` (migración `0008_mcp_remote_oauth.sql`). Solo transporte HTTP/Streamable HTTP; no stdio.
- **Plugins MCP integrados:** `src/backend/services/builtInMcp/` (`pluginRegistry`, `createPluginsModule`, `authorization/`, `transport/`; plugins `amap`, `dingtalk`, `feishu`, `github`, `notion`, `wecom`). El README del propio módulo indica suites añadidas “not run” y aceptación en dispositivo/cuenta real pendiente (🧪).
- **No existe en Mobile:** plugin SDK, Mini Apps, Unified Gateway HTTP local, channels IM, ni CLI/headless. `docs/references/ai/provider-serving-boundaries.md` descarta explícitamente copiar el gateway HTTP local de Desktop.

### 2.7 Comunicación remota, cuentas y actualizaciones (resumen)

- **Remoto:** `src/backend/services/desktopConnections/` (`DesktopConnectionManager`, `DesktopConnectionRuntime`, `DesktopSession`, `DesktopEndpointResolver`, `DesktopDiscovery`, `deviceIdentity`, `remoteCrypto`, `remoteSocket`, `relayConnection`, `relaySocket`, `p2pConnection`), `src/backend/services/remoteAgent/` (`RemoteAgentRuntime`, `SessionSync`, `RemoteAgentActions`, `RemoteCommandJournal`, `RemoteSessionReadCache`, `remoteUploads`/`remoteDownloads`), módulos nativos `modules/remote-discovery` (DNS-SD `_cherry-remote._tcp` en iOS/Android) y `modules/relay-socket` (WSS `/v1/relay`), `react-native-webrtc` para P2P. Detalle completo en la Sección 8.
- **Cuentas:** `@cherryinternal/accounts-portal` 0.3.1 (`createCherryAccount`), `src/bootstrap/profile/installationAccount.ts`, `src/backend/services/enterprise/account/AccountRuntime.ts`, `src/backend/services/cloud/` (`CloudRuntime`, `CloudSession`, `cloudDevice`, `officialRelayGrant`, `cloudAmd`), perfiles por identidad (`installationProfiles.ts`), sincronización enterprise (`EnterpriseSyncService`).
- **Proveedores:** `src/backend/services/providers/` (`ProviderCatalogRuntime`, `ProviderRegistryUpdaterService`, `createProvidersModule`, `providerConfiguration`, `providerRegistrySnapshot`), `src/backend/ai/provider/` (connection facts, `systemModelSupport`), `src/backend/ai/generation/` + `AiService.ts` (solo imagen y listado; el texto va por Pi). Cuentas de proveedor vía `ProviderAccountAdapter`/`PiProviderAccountAdapter` (Copilot, Codex, Kimi Code, Grok, OpenRouter) y `VertexAuthClient`.
- **Actualizaciones:** OTA con `expo-updates` (proyecto EAS `80096eaf-…`, `checkAutomatically: ON_LOAD`, `runtimeVersion.policy: fingerprint`, `enableBsdiffPatchSupport: true`), publicación con `scripts/publishUpdate.ts`/`.github/workflows/ota-update.yml`; actualizador nativo en `src/backend/services/appUpdate/` (`apkRelease`, `appStoreRelease`, `nativeDomesticStoreRelease`, `createApkDownload`, `minimumSupportedVersion`) y módulo nativo `modules/app-update`.
- **Build:** `eas.json` con perfiles `development`, `development-simulator`, `preview`, `production`, `production-google-play`, `production-domestic-stores`, `production-test*`; Android `minSdk 26`, `compileSdk 37`, `targetSdk 36`; iOS deployment target `17.0`; `app.config.ts` valida `PROFILE` (`development|preview|production`) y sufija bundle IDs/schemes (`.dev`, `.preview`). 18 módulos nativos propios (`modules/{app-update,backup-storage,cloud-signing,crash-reporting,device-location,diagnostics,health-access,image-drop-target,js-sandbox,liquid-material,local-network-access,pdf-text-extractor,relay-socket,remote-discovery,ssh,store-billing,system-integration,voice-input}`). `pnpm test` combina Jest (app) y Vitest (`ai-runtime`); `pnpm verify:device` para aceptación en dispositivo.

### 2.8 Estado de la arquitectura Mobile

| Área | Estado | Evidencia |
|---|---|---|
| Capas, bootstrap, DataApi, preferencias, SQLite/Drizzle | ✅ Implementado | `src/bootstrap/`, `src/backend/data/`, `docs/references/architecture-overview.md` |
| Rutas Expo Router y features | ✅ Implementado | `src/app/**`, `src/frontend/features/**` |
| Pi como runtime local | 🧪 Experimental / aceptación en dispositivo pendiente | `docs/references/agent/pi-durable-migration.md`, `src/backend/ai/agent/runtime/pi/` |
| Skills y marketplace | ✅ Implementado (sin ejecución de scripts) | `src/backend/services/skill/`, `docs/references/agent/agent-skills.md` |
| MCP HTTP + OAuth | ✅ Implementado | `src/backend/ai/mcp/`, `src/backend/services/mcp/` |
| Plugins MCP integrados (GitHub, Amap, Feishu, DingTalk, Notion, WeCom) | 🧪 Implementado en fuente, aceptación real pendiente | `src/backend/services/builtInMcp/`, `docs/references/agent/built-in-mcp-design.md` |
| Office tools | 🧪 Implementado en fuente, validación pendiente | `src/backend/ai/agent/tools/office*`, `docs/references/agent/README.md` |
| Acceso remoto Desktop↔Mobile | 🧪 Slices 1–3 operativos en fuente; aceptación iOS/Android/agente remoto pendiente | `docs/references/remote-access/README.md`, `src/backend/services/desktopConnections/`, `src/backend/services/remoteAgent/` |
| P2P / Relay físico | 🧪 Pendiente de validación en dispositivos y redes reales | `src/backend/services/desktopConnections/{p2pConnection,relayConnection}.ts`, `modules/relay-socket` |
| OTA EAS y actualizador nativo | ✅ Implementado; tiendas domésticas (HONOR/Xiaomi/vivo/OPPO) deshabilitadas en workflow | `src/backend/services/appUpdate/`, `docs/guides/cloud-releases.md` |
| Plugin SDK / Mini Apps / Gateway HTTP / Channels | ⏳ No existen en Mobile por diseño | `docs/references/ai/provider-serving-boundaries.md` |

---

## 3. Inventario completo de agentes

**Cifras verificadas en Desktop:** 35 paquetes `@cherrystudio/agent-runtime*` (2 base + 33 harness: 29 adaptadores `*-acp` y los paquetes `claude-code`, `codex`, `cursor`, `pi-durable`), más `agent-behavior`; 3 tipos de agente de primera clase; 4 protocolos locales; **39 presets** en `LOCAL_AGENT_PRESETS` (37 activos + 2 retirados); agentes ACP personalizados creados por el usuario; 3 agentes built-in de Cherry; y el runtime conversacional AI SDK (no es un `AgentType`).

### 3.1 Arquitectura común

- **Tipos de primera clase:** `AGENT_TYPES` en `src/shared/data/api/schemas/agents.ts` = `['claude-code', 'pi-durable', 'local']`. El tipo `local` agrupa los protocolos `LocalAgentProtocol` de `src/shared/data/presets/localAgents.ts`: `acp`, `claude`, `codex`, `cursor`.
- **Contrato de driver:** `AgentSessionRuntimeDriver` y `AgentRuntimeConnection` en `src/main/ai/runtime/types.ts` (eventos tipados, `send`, `reconcile`, `close`, `interrupt`, `compact`, `threadInput.steer`/`followUp`, `selectModel`, `setConfigOption`, `setMode`, `applyPermissionMode`, `getContextUsage`, `predictPrompt`, recuperación, fork y autoGC).
- **Registro:** `src/main/ai/runtime/registry.ts` (`RuntimeDriverRegistry`) alimentado por `registerDrivers.ts` (llamado en `AgentSessionRuntimeService.onInit`); el test `src/main/ai/runtime/__tests__/registerDrivers.test.ts` exige que todo `AgentType` resuelva a un driver.
- **Driver `local`:** `LocalRuntimeDriver.ts` con tabla `localRuntimeAdapters: Record<LocalAgentProtocol, () => Promise<LocalRuntimeAdapter>>` que carga dinámicamente `acp/acpDriver`, `claudeCode/loadLocalClaudeDriver`, `codex/codexDriver` y `cursor/cursorDriver`.
- **Base ACP:** `packages/agent-runtime-acp` sobre `@agentclientprotocol/sdk@2.12.1` (ACP v1, `protocolVersion: 1`). Núcleo: `src/{v1,host,client,runtime,harness,profile,tools,projection,permissions,configuration,desktopUpdates,usage,accountUsage,compactionSummary,stdioLauncher}.ts`. `AcpHarnessAdapter` (`harness.ts`) permite extensiones nativas por harness: `bind`, `registerProtocol`, `registerRequests`, `projectToolCall`, `describeCommand`, `permissionQuestion`, `setupUpdate`, `steer`, `compact`, `predictPrompt`, `observeUpdate`, `observeChildUpdate`, `cancelSubagent`, `postSettleContinuation`.
- **ACP de escritorio:** `src/main/ai/runtime/acp/` (`acpDriver.ts`, `AcpConnection.ts`, `AcpManagement.ts`, `AcpProcess.ts`, `acpLaunch.ts`, `acpPresets.ts`, `acpPermissionPolicy.ts`, `acpContent.ts`, `acpSessionInfo.ts`, `acpError.ts`, `stdioHttpMcpShim.ts`, `antigravityCheckpoint.ts`, `antigravitySubagent.ts`, `kimiSubagent.ts`, `qwenSubagent.ts`). `acpPresets.ts` mantiene la tabla de presets con adaptador nativo; los presets sin entrada usan el camino ACP genérico.
- **Claude Code:** `packages/agent-runtime-claude-code` (`createClaudeCodeRuntime`) + `src/main/ai/runtime/claudeCode/` (`ClaudeCodeRuntimeDriver`, `ClaudeSdkConnection`, `LocalClaudeConnection`, `ClaudeCodeWarmQueryManager`, `ClaudeCodeProcessManager`, `ClaudeCodeBinaryService`, `settingsBuilder.ts`, `hooks.ts`, `guardRules.ts`, `sandboxSettings.ts`, `queryOptions.ts`, `forkCheckpoint.ts`). Usa `@anthropic-ai/claude-agent-sdk@0.3.350` (SDK directo, no ACP).
- **Codex:** `packages/agent-runtime-codex` (Codex App Server por stdio con `json-rpc-2.0@1.8.1`; `protocol.ts` generado desde CLI `0.172.0`) + `src/main/ai/runtime/codex/` (`codexDriver`, `CodexSessionHost`, `processHost`, `codexLaunch`, `codexManagement`).
- **Cursor:** `packages/agent-runtime-cursor` (`@cursor/sdk@1.5.0`) + `src/main/ai/runtime/cursor/` (`cursorDriver`, `CursorConnection`, `cursorSkillCommands`).
- **Pi Durable:** `packages/agent-runtime-pi-durable` (`@earendil-works/pi-durable`, `chord`, `pi-ai`, `pi-codemode`, `pi-coding-agent` 1.7.0) + `src/main/ai/runtime/piDurable/` (`PiDurableRuntimeDriver`, `PiDurableRuntimeConnection`, `DurableBackend`, `piBehaviorHost`, `durableDesktop`, `durableContext`, `durableMcp`, `durableMediaExtension`, `durableSandbox`, `durableFork`, `piApprovalFacts`, `gatewayModelBinding`, `piMcpExtension`, `piShell`, `piSdk`). Integra `packages/agent-behavior` (`install(harness, host)`).
- **agent-behavior:** reglas puras y puertos (`src/core`, `src/ports/harness.ts` H1–H12, `src/ports/host.ts` P1–P8, `src/orchestration/install.ts`, `src/fake`, `src/contract`). Instala herramientas `subagent`, `message_subagent`, `stop_subagent`, `get_goal`/`create_goal`/`update_goal`, `AskUserQuestion`, `todo_write`, `vcc_recall`, jobs de idle/subagent-report y gate de aprobaciones. Hoy solo lo usa Pi Durable.
- **Sesión y recuperación:** `src/main/ai/agentSession/AgentSessionRuntimeService.ts` (`beginTurn`, `openTurnStream`, `ensureConnection`, `reconcileEntryConnection`, `markTurnTerminal`, idle TTL 5 min), proyecciones `RootMessageProjection`/`ThreadMessageProjection`/`ChildThreadProjection`/`ReplyLedger`, `AgentSessionDeliveryService`, `AgentDelegationService`, `fork/*`, `recovery/*`, `persistence/AgentSessionMessageBackend.ts`, aprobaciones en `toolApproval/ToolApprovalRegistry.ts`.
- **Tareas programadas:** `src/main/ai/agents/AgentJobsService.ts`, `agentTaskJobHandler.ts` (`agent.task`), `runAgentTask.ts`, `taskRunSession.ts`, `taskRunResult.ts`, `agentTaskNotification.ts`, `scheduledTriggerFraming.ts`, `heartbeatConversion.ts`; tablas `agent_task_run` y `agent_task_conversation`.
- **Canales:** `src/main/ai/channels/` (`ChannelManager`, `ChannelRuntime`, `ChannelMessageHandler`, `ChannelAdapter`, `channelAdapterLoader`, `adapters/{discord,feishu,qq,slack,telegram,dingtalk,wecom,wechat}`).
- **Agentes built-in:** `resources/builtin-agents/{cherry-assistant,cherry-support,cherry-doctor}/agent.json`; provisión en `src/main/ai/agents/{ensureBuiltinAgent,createBuiltinAssistantSession,createBuiltinSupportSession,createAgent}.ts` y `src/main/ai/agents/builtin/{BuiltinAgentProvisioner,builtinAgentDefinition,builtinAgentCapabilities,builtinAgentGuardRules,assistantCommandSafety}.ts`.
- **Runtime conversacional base:** `src/main/ai/runtime/aiSdk/` (`Agent.ts`, `loop/*`, `params/*`, `retry/*`, `prompts/*`), con `@cherrystudio/ai-core` y `@cherrystudio/ai-sdk-provider`; atiende chats/asistentes normales y agentes con herramientas builtin. No es un `AgentType`.

### 3.2 Runtimes de primera clase y protocolos locales

| AgentType / protocolo | Driver / paquete | SDK o protocolo | Estado |
|---|---|---|---|
| `claude-code` | `LazyClaudeCodeRuntimeDriver` + `packages/agent-runtime-claude-code` | SDK Anthropic `@anthropic-ai/claude-agent-sdk` | ✅ Implementado completo |
| `pi-durable` | `PiDurableRuntimeDriver` + `packages/agent-runtime-pi-durable` (+ `agent-behavior`) | SDK Pi Durable / chord / pi-ai / pi-codemode | ✅ Implementado completo (con pendientes de `agent-behavior`: plan mode, worktree, onClose) |
| `local` / `acp` | `LocalRuntimeDriver` + `src/main/ai/runtime/acp` + `packages/agent-runtime-acp` | ACP v1 (`@agentclientprotocol/sdk`) | ✅ Base implementada; madurez por harness variable |
| `local` / `claude` | `LocalClaudeConnection` + `packages/agent-runtime-claude-code` | Claude Agent SDK usando el CLI `claude` del usuario | ✅ Implementado |
| `local` / `codex` | `CodexSessionHost` + `packages/agent-runtime-codex` | Codex App Server JSON-RPC por stdio | ✅ Implementado |
| `local` / `cursor` | `CursorConnection` + `packages/agent-runtime-cursor` | `@cursor/sdk` | ✅ Implementado |

### 3.3 Paquetes `agent-runtime` (35)

- **Base (2):** `agent-runtime` (contratos `contracts.ts`, `cli.ts`, `stdio.ts`, `tools.ts`), `agent-runtime-acp`.
- **Harness de protocolo propio (4):** `agent-runtime-claude-code`, `agent-runtime-codex`, `agent-runtime-cursor`, `agent-runtime-pi-durable`.
- **Adaptadores ACP (29):** `agent-runtime-{amp,antigravity,cline,codebuddy,copilot,deepagents,deepseek-harness,dimcode,factory,glm,goose,grok,hermes,junie,kimi,kiro,minimax,muse-code,omp,openclaw,opencode,pi,poolside,qoder,qwen,snow,trae,vibe,zcode}-acp`.
- **Comportamiento (1):** `agent-behavior`.

### 3.4 Presets locales (1–20 de 39)

| # | ID | Nombre | Protocolo | Notas de implementación | Estado |
|---|---|---|---|---|---|
| 1 | `claude` | Claude Code (CLI) | `claude` | `packages/agent-runtime-claude-code` (`cli.ts`), login `auth login --claudeai/--console`, modos default/acceptEdits/plan/auto/bypassPermissions | ✅ Completo |
| 2 | `codex` | Codex | `codex` | `packages/agent-runtime-codex` (`codex app-server`), login navegador/API key, modos readOnly/workspace/manualReview/autoReview/fullAccess | ✅ Completo |
| 3 | `cursor` | Cursor | `cursor` | `packages/agent-runtime-cursor` (`@cursor/sdk`), login navegador o `CURSOR_API_KEY`, modos default/plan | ✅ Completo |
| 4 | `copilot` | GitHub Copilot | `acp` | `packages/agent-runtime-copilot-acp` (`copilot --acp`), skills `copilot skill list`, cuota de suscripción, mínimo ACP 0.0.401 | ✅ Completo |
| 5 | `minimax` | MiniMax Code | `acp` | `packages/agent-runtime-minimax-acp` (`mcode acp`), login navegador, cuota oficial, perfil YAML | ✅ Completo |
| 6 | `kimi` | Kimi | `acp` | `packages/agent-runtime-kimi-acp` (`kimi acp`), subagentes (`KimiSubagentBridge`), cuota negociada, login `--region` | ✅ Completo |
| 7 | `qwen` | Qwen Code | `acp` | `packages/agent-runtime-qwen-acp` (`qwen --acp`), subagentes, prompt suggestion, steer mid-turn, login `--auth-type` | ✅ Completo |
| 8 | `opencode` | OpenCode | `acp` | `packages/agent-runtime-opencode-acp` (`opencode acp`), steer `_session/steering`, `/compact`, skills vía API/CLI, cuota OpenCode Go | ✅ Completo |
| 9 | `openclaw` | OpenClaw | `acp` | `packages/agent-runtime-openclaw-acp` (`openclaw acp`), gateway OpenClaw, `sessionMcp: 'unsupported'`, solo modelos routables por gateway | ✅ Completo con restricciones |
| 10 | `deepseek-harness` | DeepSeek Harness | `acp` | `packages/agent-runtime-deepseek-harness-acp` (`dsh --profile acp`), `DeepSeekHarnessService`, patching de perfil, gateway OpenAI Responses | ✅ Completo |
| 11 | `kiro` | Kiro | `acp` | `packages/agent-runtime-kiro-acp` (`kiro-cli acp`), steer `_session/steer`, cuota e identidad Kiro, modos vibe/plan | ✅ Completo |
| 12 | `qoder-global` | Qoder (global) | `acp` | `packages/agent-runtime-qoder-acp` (`qodercli --acp`), skills y cuota Qoder | ⚠️ Parcial (AC38: modelos Cherry pendientes) |
| 13 | `qoder` | Qoder CN | `acp` | `packages/agent-runtime-qoder-acp` (`qoderclicn --acp`), misma base que global | ⚠️ Parcial (AC38) |
| 14 | `trae` | TRAE CN | `acp` | `packages/agent-runtime-trae-acp` (solo `cli.ts` + `installer.ts`), camino ACP genérico, `skillCommands: unavailable` | ⚠️ Stub/parcial (AC38) |
| 15 | `hermes` | Hermes | `acp` | `packages/agent-runtime-hermes-acp` (`hermes acp`), adaptador mínimo, instalador nativo/uv, sin cuota | ✅ Completo (mínimo) |
| 16 | `cline` | Cline | `acp` | `packages/agent-runtime-cline-acp` (`cline --acp`), perfil JSON `cline-providers`, `CLINE_DIR`, modos act/plan | ✅ Completo |
| 17 | `kilo` | Kilo | `acp` | Definido inline en `localAgents.ts`; comparte `kiloAcpAdapter`, `kiloModelProfile` y `readKiloSkills` de `agent-runtime-opencode-acp`; `KILO_CONFIG_CONTENT` | ✅ Completo |
| 18 | `goose` | goose | `acp` | `packages/agent-runtime-goose-acp` (`goose acp`), perfil YAML `goose-config` y lanzamiento; sin adaptador de protocolo propio | ⚠️ Parcial-completo |
| 19 | `codebuddy-code` | WorkBuddy Code | `acp` | `packages/agent-runtime-codebuddy-acp` (`codebuddy --acp`), protocolo propio (`session_end`, `state_update`, `terminal_update`), WebUI gestionada | ✅ Completo |
| 20 | `auggie` | Auggie CLI | `acp` | Inline en `localAgents.ts` (`auggie --acp`), camino ACP genérico, login `auth login` | ⚠️ Parcial/stub (AC38) |

---

### 3.4 Presets locales (21–39 de 39)

| # | ID | Nombre | Protocolo | Notas de implementación | Estado |
|---|---|---|---|---|---|
| 21 | `junie` | Junie | `acp` | `packages/agent-runtime-junie-acp` (`junie --acp=true`), `applyJunieGatewayModel`, modo `brave_mode`/workflow | ⚠️ Parcial-completo (AC38: verificación de modelos Cherry pendiente) |
| 22 | `factory-droid` | Factory Droid | `acp` | `packages/agent-runtime-factory-acp` (`droid exec --output-format acp-daemon`), perfil `factory-settings`, cuenta y cuota | ✅ Completo |
| 23 | `devin` | Devin | `acp` | Inline en `localAgents.ts` + `acpPresets.ts` (`devin acp`), comandos y modos inline | ⚠️ Parcial (AC38) |
| 24 | `antigravity-acp` | Google Antigravity | `acp` | `packages/agent-runtime-antigravity-acp` (`agy acp`), adaptador extenso: subagentes, background tasks, compactación con checkpoint SQLite, permisos, modelos, cuota, mínimo ACP 1.5.0 | ✅ Completo |
| 25 | `mistral-vibe` | Mistral Vibe | `acp` | `packages/agent-runtime-vibe-acp` (`vibe-acp`), perfil TOML `active_model`, cuenta `_auth/status`, instalador uv | ✅ Completo (mínimo) |
| 26 | `amp-acp` | Amp | `acp` | `packages/agent-runtime-amp-acp` (`amp-acp` para chat; CLI `amp` para terminal/login/cuota), skills, cuota por terminal | ✅ Completo ACP (propuesta AC33: migrar al Amp TS SDK, no implementada) |
| 27 | `pi-acp` | Pi (instalado) | `acp` | `packages/agent-runtime-pi-acp` (`pi` envuelto por el bridge `pi-acp@0.0.34` bundleado en `out/pi-acp/index.mjs`), skills `skill:*`, `pi auth login`, `PI_ACP_*` | ✅ Completo; ⏳ falta registrar descriptor MCP de navegador en `pi-acp@0.0.34` |
| 28 | `omp` | Oh My Pi | `acp` | `packages/agent-runtime-omp-acp` (`omp acp`; requiere `bun >= 1.4.4`), steer, skills, perfil YAML, `--yolo` | ✅ Completo |
| 29 | `snow` | Snow CLI | `acp` | `packages/agent-runtime-snow-acp` (`snow --acp`), perfil JSON `snow-config`, `skillCommands: unavailable` | ⚠️ Parcial-completo |
| 30 | `zcode` | ZCode | `acp` | `packages/agent-runtime-zcode-acp` (`zcode-acp server` o binario ZCode vía `ZCODE_BIN`), `hostBinary`, login, perfil JSON | ✅ Completo |
| 31 | `deepagents` | DeepAgents | `acp` | `packages/agent-runtime-deepagents-acp` (`deepagents-acp`), `applyGatewayModel` con `--model openai:…`, ACP genérico | ⚠️ Parcial-completo |
| 32 | `glm-acp-agent` | GLM Agent | `acp` | `packages/agent-runtime-glm-acp`; preset marcado `retired: true`, paquete conservado | ⛔ Retirado |
| 33 | `grok-build` | Grok Build | `acp` | `packages/agent-runtime-grok-acp` (`grok agent stdio`), adaptador extenso: background tasks, subagentes, interacciones, steer, compact, prompt suggestion, catálogo de modelos, cuota | ✅ Completo |
| 34 | `command-code` | Command Code | `acp` | Inline en `localAgents.ts` + lógica en `acpPresets.ts` (`command-code acp`), skills `command-code skills list`, `COMMAND_CODE_API_KEY`, login `login` | ⚠️ Parcial (AC38: modelos Cherry pendientes) |
| 35 | `atomcode` | AtomCode | `acp` | Inline en `localAgents.ts` + `acpPresets.ts` (`atomcode acp`), comandos y modos inline | ⚠️ Parcial (AC38) |
| 36 | `dimagent` | DimAgent | `acp` | `packages/agent-runtime-dimcode-acp` (solo `cli.ts`), sin `adapter.ts`, `skillCommands: unavailable`, login `auth login` | ⚠️ Stub/parcial (AC38) |
| 37 | `muse-code` | Muse Code | `acp` | `packages/agent-runtime-muse-code-acp` (`muse acp`, `MUSE_EXPERIMENTAL_ACP=on`), skills `muse skills list`, cuota de suscripción, `META_API_KEY` | ⚠️ Parcial-completo (AC38) |
| 38 | `cortex-code` | Cortex Code | `acp` | Inline en `localAgents.ts` + `acpPresets.ts` (`cortex acp serve`), comandos inline, sin paquete dedicado | ⚠️ Parcial |
| 39 | `poolside` | Poolside | `acp` | `packages/agent-runtime-poolside-acp`; preset `retired: true`, paquete conservado | ⛔ Retirado |

### 3.5 Agente ACP personalizado

Además de los 39 presets, Desktop permite crear un **Custom ACP Agent** (`StoredLocalAgentConfigurationSchema`, sin `presetId`): requiere `executableOverride` (ejecutable + args + env), usa protocolo `acp` por el camino genérico, `browserControl` por defecto `disabled`, y no admite el binding de modelos Cherry de los presets (`getLocalAgentLaunchBinding`).

### 3.6 Agentes built-in de Cherry

| Agente | `builtin_role` | Runtime | Entorno | Capacidades clave |
|---|---|---|---|---|
| **Cherry Assistant** | `assistant` | `pi-durable` | `open` | Acceso a todas las Knowledge Bases (`allKnowledgeBases: true`), tools `navigate`, `diagnose`, `product_info`, `apply_setting`, `create_agent`, `create_assistant`, `update_agent`, `prepare_diagnostic_report`; 7 skills empaquetadas (`cherry-assistant-guide`, `cherry-skill-marketplace`, `claude-automation-recommender`, `faq-collector`, `cherry-studio-feedback`, `issue-reporter`, `skills-manager`); sin creación de recursos. |
| **Cherry Support** | `support` | `claude-code`, `pi-durable` | `sealed` | Tools `navigate`, `diagnose`, `product_info`, `apply_setting`, `prepare_diagnostic_report`; sandbox `{}` (política deny-network + grants); solo skills del plugin empaquetado; sin settings de filesystem ni workspace. |
| **Cherry Doctor** | `doctor` | `pi-durable` | `sealed` | Tools `diagnose`, `product_info`; `doctor: true`; `files: false`; `genUi: false`; sin reanudación de turnos interrumpidos; servidor MCP `doctor` con `session`, `read_file`, `report`, `data_api`, `preference`, `probe_endpoint`, `doctor_fix`. |

Capacidades por rol en `src/main/ai/agents/builtin/builtinAgentCapabilities.ts` (`CAPABILITIES_BY_ROLE`, `resolveAgentCapabilities`, `resolveMountedMcpServers`, `resolveHostTools`, `resolveAutomationAccess`). Las sesiones channel-linked reducen el toolset: Assistant no monta `assistant`/`assistant-files`, no hay `automation`, y se aplican límites de herramientas host.

### 3.7 Herramientas por runtime (resumen)

- **Servidores MCP internos de Cherry** (`src/main/ai/runtime/agentMcpServers.ts` → `buildAgentMcpServers`): `cherry-tools` siempre; `agent-memory` (salvo deshabilitado); `skills`, `mcp-manager`, `automation` en entorno `open`; `assistant`, `assistant-files`, `doctor` según capacidades. Más un bridge in-process por cada MCP del usuario (`createMcpBridgeServer`).
- **`cherry-tools`** (`src/main/ai/mcp/servers/cherryBuiltinTools.ts`, `cherryAutonomyTools.ts`, `cherryKnowledgeTools.ts`, `cherryCliTools.ts`, `cherryDocumentTools.ts`, `cherryReportArtifacts.ts`): `web_search`, `web_fetch`, `report_artifacts`, `generate_image`, `render_ui` (gen-ui), `to_markdown`, `kb_list/search/read/manage`, `cron`, `notify`, `config`/`config_update`, `agent_list`/`agent_create`/`assistant_create`, `session_*` y delegación (`agent_delegate`, `delegation_cancel`), `cli_list/search/install`, `mcp_task_*`, `mcp_events_*`.
- **Claude Code nativo** (`src/shared/ai/claudecode/toolRegistry.ts`): `Bash`, `Read`, `Edit`, `Write`, `Glob`, `Grep`, `Agent`/`Task`, `TaskOutput/Stop/Create/Get/Update/List`, `AskUserQuestion`, `ExitPlanMode`/`EnterPlanMode`, `EnterWorktree`/`ExitWorktree`, `ToolSearch`, `ListMcpResources`/`ReadMcpResource`, `Workflow`; deshabilitados `REPL`, `NotebookEdit`, `TodoWrite`, `CronCreate/Delete/List`, `ScheduleWakeup`, `RemoteTrigger`, `Monitor`, `PushNotification`.
- **Pi Durable nativo** (`src/shared/ai/piBuiltinTools.ts`): `read`, `bash`, `powershell` (win32), `edit`, `write`, `terminal_open/send/list/signal/read/close`, `shell_task_list/read/stop`, `tool_search`, `tool_call`, `codemode`, `vcc_recall`; además tools de `agent-behavior` (`subagent`, `message_subagent`, `stop_subagent`, goals, `AskUserQuestion`, `todo_write`).
- **AI SDK chat** (`src/main/ai/tools/adapters/aiSdk/builtin/registerBuiltinTools.ts`): `automation_repl`/`automation_repl_reset`, `fs_read`, `kb_*`, `mcp_resource_*`, `read_file`, `generate_image`, `gen_ui`, `web_fetch`, `web_search`.
- **Browser / Computer Use / Terminal:** `src/main/features/browser/` (CDP, snapshots AX+DOM con refs, acciones, WebMCP) expuesto como `automation` REPL y como tools MCP `browser.*`; `src/main/ai/tools/computerUse.ts` (`list_apps`, `open_app`, `get_app_state`, `click`, `perform_secondary_action`, `scroll`, `drag`, `type_text`, `press_key`, `set_value`) con `ComputerUseService`/`ComputerUseApproval`; `src/main/ai/runtime/terminal/TerminalTools.ts` y `TerminalService`. Aprobación central en `src/main/ai/toolApproval/` (`ToolApprovalRegistry`, `builtinToolPolicyRegistry.ts`, modos `auto`/`required`/`delegation`, `bypassPermissions` con límites `enforce`).
- **Memoria, KB y web:** `servers/agentMemory.ts` (`FACT.md`, `JOURNAL.jsonl` por agente), `servers/memory.ts`, `features/knowledge/`, `tools/webLookup.ts` y `services/webSearch/`.
- **Automatización:** tareas programadas (`AgentJobsService`, `runAgentTask`, `cron` tool), canales IM (8 adaptadores), notificaciones y `trustedNotifyChannels`.

### 3.8 Inventario en Mobile

Mobile **no** incorpora los 35 paquetes de runtimes ni los 39 presets CLI/ACP. Su único runtime de agente es **Pi Durable** (`@earendil-works/pi-durable` 1.10.0, `src/backend/ai/agent/runtime/pi/`), con modos `standard`/`minimal`/`pure`, herramientas propias en `src/backend/ai/agent/tools/`, Skills (`src/backend/services/skill/`), MCP HTTP (`src/backend/ai/mcp/`) y los plugins MCP integrados (`src/backend/services/builtInMcp/`). No hay Claude Code, Codex, Cursor ni ACP en Mobile; el acceso a agentes de Desktop se hace mediante `remoteAgent` (Sección 8).

### 3.9 Estado consolidado

- **Completos y con tests propios:** `agent-runtime`, `agent-runtime-acp`, `agent-runtime-claude-code`, `agent-runtime-codex`, `agent-runtime-cursor`, `agent-runtime-pi-acp`, `agent-runtime-pi-durable`, `agent-behavior`; runtimes Claude Code (built-in y local), Pi Durable, Codex, Cursor, Pi ACP y ACP base.
- **Completos a nivel de integración ACP (adaptador + preset + CLI, sin tests de paquete):** `antigravity-acp`, `grok-acp`, `qwen-acp`, `kimi-acp`, `opencode-acp`, `openclaw-acp`, `deepseek-harness-acp`, `codebuddy-acp`, `kiro-acp`, `minimax-acp`, `copilot-acp`, `amp-acp`, `cline-acp`, `hermes-acp`, `factory-acp`, `muse-code-acp`, `vibe-acp`, `zcode-acp`, `zcode` y `poolside-acp` (retirado), `glm-acp` (retirado).
- **Parciales / adapter-light:** `goose-acp`, `snow-acp`, `deepagents-acp`, `junie-acp`, `trae-acp` (solo CLI + installer), y los presets inline `auggie`, `devin`, `command-code`, `atomcode`, `cortex-code`.
- **Stub / pendientes:** `dimcode-acp` (DimAgent) y `trae-acp` (TRAE CN) solo tienen `cli.ts`; AC38 (verificación nativa de modelos Cherry) pendiente en Junie, DimAgent, Muse Code, Auggie, TRAE CN, Qoder y Qoder CN; Pi ACP sin descriptor MCP de navegador; Amp con migración al SDK propuesta (AC33); `agent-behavior` sin `enter_plan_mode`/`exit_plan_mode`, worktree isolation, `Workspaces` ni `onClose` de hijos; Automation/Computer Use con aceptación nativa pendiente en Windows/Linux.
- **Retirados:** `glm-acp-agent` (GLM Agent) y `poolside` (Poolside), conservados con `retired: true`.

---

## 4. Inventario de proveedores

`packages/provider-registry/data/providers.json` contiene **70 proveedores** (`ProviderListSchema`). De ellos, **67** tienen `SystemProviderId` (`scripts/generate-system-provider-ids.ts` → `src/shared/utils/systemProviderId.ts`); los otros **3** son `CLI_ONLY_PROVIDER_IDS` (`claude-code`, `openai-codex`, `grok-cli`). Fuera del registry existen además los proveedores gestionados de primera parte `cherryai` y `cherryai-subscription` (`src/shared/data/presets/cherryai.ts`) y los proveedores sintéticos locales `local-embedding` (`src/shared/data/presets/localEmbedding.ts`) y `local-voice` (`src/shared/ai/localVoice.ts`).

### 4.1 Listado completo de los 70 proveedores

**Nativos / cloud first-party (39):** `openai`, `anthropic`, `gemini`, `vertexai`, `azure-openai`, `aws-bedrock`, `deepseek`, `grok`, `mistral`, `groq`, `cerebras`, `together`, `fireworks`, `nvidia`, `perplexity`, `huggingface`, `voyageai`, `jina`, `zhipu`, `zai`, `moonshot`, `moonshot-global`, `baichuan`, `dashscope`, `qwencloud`, `stepfun`, `doubao`, `minimax`, `minimax-global`, `modelscope`, `xirang`, `tokenhub`, `baidu-cloud`, `longcat`, `mimo`, `copilot`, `opencode`, `commandcode`, `poe`.

**Agregadores / gateways (20):** `cherryin`, `openrouter`, `aihubmix`, `new-api`, `aionly`, `dmxapi`, `silicon`, `302ai`, `ocoolai`, `alayanew`, `burncloud`, `lanyun`, `ph8`, `sophnet`, `ppio`, `qiniu`, `tokendance`, `radeon-cloud`, `amd-tokenlab`, `gateway`.

**Locales / self-hosted (8):** `ollama` (`localhost:11434`, endpoint por defecto `ollama-chat`), `lmstudio` (`localhost:1234`), `omlx`, `rapid-mlx`, `ovms` (`localhost:8000/v3/`), `litellm`, `gpustack`, `comfyui` (`localhost:8188`, solo imagen). Los 8 tienen `authOptional: true`; `new-api` también usa por defecto `localhost:3000` como endpoint.

**CLI-only / login-based (3):** `claude-code` (`authMethods: ['external-cli']`), `openai-codex` (`authMethods: ['oauth']`, `chatgpt.com/backend-api/codex`), `grok-cli` (`authMethods: ['oauth']`, `cli-chat-proxy.grok.com/v1`). Están fuera de `SystemProviderIds` y orientados a chat de agente, no a chat general.

**Metadatos relevantes por proveedor (`providers.json`):**

- `endpointConfigs` por `EndpointType` (15 tipos: `anthropic-messages`, `google-generate-content`, `jina-rerank`, `ollama-chat`, `ollama-generate`, `openai-audio-transcription`, `openai-audio-translation`, `openai-chat-completions`, `openai-embeddings`, `openai-image-edit`, `openai-image-generation`, `openai-responses`, `openai-text-completions`, `openai-text-to-speech`, `openai-video-generation`), con `baseUrl`, `modelsApiUrls` (default/embedding/image/reranker), `adapterFamily`, `reasoningFormat`, `dialect`, `requestControls.serviceTier`.
- `authMethods`: `api-key | oauth | external-cli`; `authOptional`; `modelListSource: 'registry'` en `claude-code`, `grok-cli`, `tokenhub`, `voyageai`, `aws-bedrock`, `longcat`; `supplementModelsFromRegistry: true` en `ppio`, `vertexai`, `fireworks`; `reportsActualCost: true` (USD) solo en `openrouter`; `fastMode` en `claude-code`, `openai-codex`, `doubao`.
- `serverTools` (`web-search` / `url-context`): declarados en `cherryin`, `aihubmix`, `zhipu`, `zai`, `deepseek`, `openrouter`, `new-api`, `anthropic`, `claude-code` (solo url-context), `moonshot`, `moonshot-global`, `dashscope`, `qwencloud`, `doubao`, `grok`, `perplexity`, `aws-bedrock`, `poe`, `gemini`, `vertexai`, `azure-openai`, `openai`.
- `availableInEditions`: `["global"]` o `["global","cn"]`; el build Desktop actual fija la edición `global` (`src/main/utils/appEdition.ts`).

### 4.2 Arquitectura de `provider-registry`

- **Fuentes y generación:** `packages/provider-registry/src/providers/*.ts` (70 ficheros con `defineProvider()`/`openaiCompatible()`) y `src/creators/*.ts` (66 creadores de modelos) generan tres artefactos: `data/models.json`, `data/providers.json` y `data/provider-models.json` mediante `scripts/generate-catalog.ts`. Los JSON no se editan a mano (guard CI).
- **Esquemas:** `src/schemas/{enums,model,provider,provider-models,imageParamCatalog,reasoningWire,common,forwardCompat}.ts`: 15 endpoint types, 16 `MODEL_CAPABILITY` (`function-call`, `reasoning`, `image-recognition`, `image-generation`, `audio-recognition`, `audio-generation`, `embedding`, `rerank`, `audio-transcript`, `video-recognition`, `video-generation`, `structured-output`, `file-input`, `code-execution`, `file-search`, `computer-use`), `MODEL_PRICING` (input/output/cache/tiers/perImage/perMinute), `ReasoningSupportSchema`, `ImageGenerationSupportSchema`, 48 claves canónicas de parámetros de imagen.
- **Carga:** `src/registry.ts` (`createRegistry`, `listProviders`, `listModels`, `findProvider`, `findModel`, `findOverride`), `src/registry-loader.ts` (`RegistryLoader` con carga perezosa, TTL idle 30 s, fallback al bundle, `isCatalogManifestCompatible`), `src/catalog.ts` (`REGISTRY_SCHEMA_VERSION`, `REMOTE_REGISTRY_FILES = ['models.json','provider-models.json']`), `src/registry-utils.ts` (`lookupRegistryModel`, `inferAdapterFamily`, `buildPersistedEndpointConfigs`), `src/utils/normalize.ts` (`normalizeModelId`, strip de prefijos Bedrock/fechas/variantes), `src/reasoningProfiles.ts`.
- **Consumo en app Desktop:** `src/main/data/services/ProviderRegistryService.ts` (puente registry↔SQLite: `resolveModel`, `mergePresetModel`, `createCustomModel`, `applyCapabilityOverride`, `inferCustomModelReasoning`, `deriveSelectableEfforts`, `getRegistryFallbacks`), `ProviderService.ts` (merge `user_provider > providers.json > defaults`, `resolveApiKey` con rotación round-robin), `ModelService.ts` (CRUD `user_model`, overlay, reconciliación, modelos custom), seeder `src/main/data/db/seeding/seeders/presetProviderSeeder.ts`.
- **Persistencia:** tablas `user_provider` (`apiKeys`, `authConfig`, `providerSettings`, `endpointConfigs`, `isEnabled`) y `user_model` (`src/main/data/db/schemas/userProvider.ts`, `userModel.ts`), más `ai_usage_record` para consumo/costes.
- **Datos de catálogo en runtime:** `packages/provider-registry/data` se copia a `extraResources/provider-registry`; los snapshots remotos de modelos (`models.json`/`provider-models.json`) se descargan y validan en `ProviderRegistryUpdaterService`.

### 4.3 `aiCore` y `ai-sdk-provider`

- **`packages/aiCore` (`@cherrystudio/ai-core` 2.6.5):** capa sobre Vercel AI SDK (`ai@6.0.185`). `src/core/providers/core/ExtensionRegistry.ts` (`ExtensionRegistry`, singleton `extensionRegistry`, `resolveToolCapability`, variantes), `ProviderExtension.ts` (`create`/`import`, `aliases`, `variants`, `toolFactories`, `createRerankingModel`, caché LRU), `initialization.ts` (`coreExtensions`: `OpenAIExtension`, `AnthropicExtension`, `AzureExtension`, `GoogleExtension`, `XaiExtension`, `DeepSeekExtension`, `OpenRouterExtension`, `OpenAICompatibleExtension`, `CherryInExtension`), `runtime/executor.ts` (`RuntimeExecutor`: `streamText`, `generateText`, `generateImage`, `embedMany`, `rerank`, `languageModel`, `resolveLanguageModel`, middlewares, eventos `onProviderCall`), `runtime/voice.ts` (`generateSpeech`, `transcribe`), `context/` (compactación y middleware), `providers/openaiCompatible/rerankingModel.ts`.
- **Extensiones de app Desktop:** `src/main/ai/provider/extensions.ts` (31 extensiones: `GoogleVertexExtension`, `GoogleVertexAnthropicExtension`, `GoogleVertexMaaSExtension`, `GitHubCopilotExtension`, `BedrockExtension`, `PerplexityExtension`, `MistralExtension`, `OpenResponsesExtension`, `HuggingFaceExtension`, `GatewayExtension`, `CerebrasExtension`, `OllamaExtension`, `ComfyuiExtension`, `MinimaxExtension`, `MoonshotExtension`, `AiHubMixExtension`, `NewApiExtension`, `PpioExtension`, `DmxapiExtension`, `SiliconExtension`, `ZhipuExtension`, `DoubaoExtension`, `OvmsExtension`, `ModelscopeExtension`, `DashScopeExtension`, `QwencloudExtension`, `TokenhubExtension`, `VoyageExtension`, `TogetherAIExtension`, `GroqExtension`, `LocalEmbeddingExtension`). `src/main/ai/types/merged.ts` combina `coreExtensions` + `extensions` en `allExtensions`, `AppProviderId`, `AppProviderSettingsMap`.
- **Resolución de endpoint/adaptador:** `src/main/ai/provider/endpoint.ts` (`resolveEffectiveEndpoint`, `resolveEmbeddingEndpoint`, `resolveAiSdkProviderId`, `resolveProviderVariant`, `resolveProviderOptionsKey`, `resolveWireModelId`). Prioridad: endpoint preferido → `model.endpointTypes[0]` → `resolveGatewayRoute` (routing multi-backend) → `provider.defaultChatEndpoint`. Fallback de adaptador: `openai-compatible`; `openai-responses` usa `open-responses` si está registrado.
- **Construcción de configuración:** `src/main/ai/provider/config.ts` (~1088 líneas) con cadena ordenada de `ConfigBuilderEntry` (`buildCopilotConfig`, `buildCodexConfig`, `buildGrokCliConfig`, `buildCherryAIConfig`, `buildCherryCloudProviderConfig`, `buildBedrockConfig`, `buildVertexConfig`, `buildCherryinConfig`, `buildAzureConfig`, `buildOllamaConfig`, `buildComfyuiConfig`, `buildOpenAICompatibleConfig`, `buildOpenResponsesConfig`, `buildAiHubMixConfig`, `buildDmxapiConfig`, `buildDashScopeConfig`, `buildNewApiConfig`, `buildOpenCodeGoConfig`, etc.). `customFetch.ts` usa `net.fetch` de Electron con proxy, redirecciones seguras y `ProviderTransportError`.
- **`packages/ai-sdk-provider` (0.1.16):** `cherryin-provider.ts` (`createCherryIn`, `CherryInProvider`, enruta por prefijo de modelo o `endpointType`, language/responses/completion/embedding/image/transcription/speech/reranking), `openai-compatible-reranking-model.ts` (`POST {baseURL}/rerank`), `reasoningModelTransform.ts` (`applyReasoningModelMaxTokensConversion`).
- **Búsqueda web:** `packages/web-search` (0.9.1) con `REMOTE_PROVIDER_IDS` (18) y módulos `src/providers/*.ts`; la app añade `fetch` y `duckduckgo` en `src/shared/data/presets/webSearchProviders.ts` → 20 proveedores en `src/main/services/webSearch/providers/registry.ts` (`WEB_SEARCH_PROVIDER_REGISTRY`), con fallback, blacklist y rotación de keys en `WebSearchService.ts`.

### 4.4 Gestión de modelos, modalidades y modelos locales

- **Descubrimiento remoto de modelos:** `src/main/ai/provider/listModels.ts` (`listModels`, `probeOllamaModel`) con fetchers encadenados: `aiHubMixFetcher`, `ollamaFetcher` (`/api/tags`, `/api/show` para contexto/capacidades), `lmStudioFetcher`, `omlxFetcher`, `geminiFetcher`, `vertexFetcher`, `copilotFetcher`, `codexFetcher`, `ovmsFetcher`, `comfyuiFetcher`, `togetherFetcher`, `newApiFetcher`, `tokenDanceFetcher`, `openRouterFetcher`, `ppioFetcher`, `gatewayFetcher`, `anthropicFetcher`, `jinaFetcher`, `huggingFaceFetcher`, `openAIFetcher`, `poeFetcher`, `commandCodeFetcher`, `openAICompatibleFetcher`.
- **Sincronización automática:** `CherryInModelSyncService` (cada 6 h, actualiza `endpointTypes` por modelo), `ProviderRegistryUpdaterService` (cada 6 h en build empaquetado; descarga `models.json` + `provider-models.json` desde la rama `x-files/provider-registry/v{schema}` de GitHub o GitCode según región; `providers.json` **no** se actualiza remotamente), `CherryCloudService` (catálogo `/v1/models?limit=1000&catalog=full` con TTL 60 s y entitlements).
- **Gestión manual:** renderer `src/renderer/pages/settings/ProviderSettings/` (`ProviderSettingsPage.tsx`, `ProviderSetting.tsx`, `ModelList/*`, `ModelListSyncDrawer`, `ProviderModelPullReconcile`, `ModelCheckDialog`, `ModelSettings`); `useProviderModelPullReconcile`, `fetchResolvedProviderModels`, `POST /providers/:id/models:reconcile`; modelos custom (`ProviderModelAdd`, `createCustomModel`, inferencia de reasoning).
- **Modalidades:** embeddings (endpoint `openai-embeddings`, Voyage, `local-embedding` con transformers.js + onnxruntime en worker, `qwen3-embedding-0.6b`, 1024 dims); rerank (`jina-rerank`, `OpenAICompatibleRerankingModel`, `voyage-ai-provider`, CherryIN/OpenRouter/PPIO/DashScope/AiHubMix); imagen (`openai-image-generation`/`openai-image-edit`, transports `ppio`, `dashscope`, `qwencloud`, `modelscope`, `dmxapi`, `comfyui`, `tokenhub`, jobs en background, `imageParamCatalog`); voz remota (`openai-audio-transcription`, `openai-audio-translation`, `openai-text-to-speech`); voz local (`local-voice`: Apple/Windows system speech, `funasr-nano`, `qwen3-asr-1.7b`, `qwen3-tts-0.6b-customvoice`, `kokoro-v1.1`); OCR (Tesseract, system OCR, PaddleOCR local vía `ppu-paddle-ocr`, remoto PaddleOCR/MinerU/Doc2X/Mistral/OpenMinerU); vídeo (endpoint `openai-video-generation` declarado en el enum, **no cableado**).
- **Subsistema `src/main/ai/localModel/`:** `LocalModelService`, `catalog/catalog.ts` (`SHARED_ARTIFACTS` onnxruntime/sherpa/mlx + `LOCAL_MODEL_BUNDLES`: `qwen3-embedding-0.6b`, `pp-ocrv6-medium`, `funasr-nano-int8`, `qwen3-asr-1.7b-8bit`, `qwen3-tts-0.6b-customvoice-8bit`, `kokoro-multi-lang-v1.1`), `acquisition/` (HuggingFace/hf-mirror/ModelScope/GitHub según región), `installation/`, `capabilities/{asr,embedding,ocr,tts}`, `runtime/{inferenceProcess,inferenceRuntime,inferenceAcceleration}.ts` (utility processes `inference.*`; aceleración DirectML en Windows y CoreML en macOS arm64).
- **Proveedores locales tipo servidor:** Ollama (`src/main/ai/provider/custom/ollama/ollamaProvider.ts`, imagen vía `ollamaTransport`), LM Studio (`src/main/ai/provider/lmstudio/{client,protocol}.ts`, workaround `max_tokens` Anthropic, `keepAliveTime`), OVMS (`src/main/services/OvmsManager.ts`, `@Conditional(onPlatform('win32'), onCpuVendor('intel'))`), y `litellm`, `omlx`, `rapid-mlx`, `gpustack`, `comfyui`, `new-api`.
- **llama.cpp / Qwen local:** no hay integración de llama.cpp ni de LLM local de chat en Desktop. `llama.cpp` solo aparece en un comentario de regex de errores (`src/main/features/apiGateway/errors.ts:303-308`) para interpretar mensajes de overflow de contexto. Qwen está presente como modelos remotos, modelos locales de voz/embedding y preset ACP `qwen`.

### 4.5 Estado de proveedores y modelos

| Área | Estado | Evidencia |
|---|---|---|
| Registry de 70 proveedores + generación de catálogo + loader | ✅ Implementado | `packages/provider-registry/`, `src/main/data/services/ProviderRegistryService.ts` |
| `aiCore` + 31 extensiones app + builders + CherryIN provider | ✅ Implementado | `packages/aiCore/`, `packages/ai-sdk-provider/`, `src/main/ai/provider/` |
| Listado/sincronización de modelos, modelos custom, reconciliación | ✅ Implementado | `src/main/ai/provider/listModels.ts`, `ModelService.ts`, renderer settings |
| Actualización remota de catálogo de modelos | ✅ Implementado (solo `models.json` y `provider-models.json`) | `ProviderRegistryUpdaterService.ts` |
| Embeddings/rerank/imagen/voz/OCR | ✅ Implementado con restricciones por plataforma | `src/main/ai/localModel/`, `src/main/ai/voice/`, `features/fileProcessing/` |
| Proveedor de vídeo (`openai-video-generation`) | ⏳ Endpoint declarado, no cableado | `packages/provider-registry/src/schemas/enums.ts` |
| Cohere | ⏳ Creador/catálogo y `@ai-sdk/cohere` presentes, sin extensión registrada | `packages/provider-registry/src/creators/cohere.ts` |
| Voz local MLX (`qwen3-asr/tts`) | 🧪 Solo macOS arm64 con macOS ≥ 26.2 | `catalog/catalog.ts` (`minimumMacOS`, `mlx-node`) |
| OCR local / embeddings en `darwin-x64` | ⏳ `onnxruntime-node` no soporta esa plataforma | `catalog/catalog.ts`, `inferenceAcceleration.ts` |
| OVMS | 🧪 Solo Windows + CPU Intel | `src/main/services/OvmsManager.ts` |
| Tokens OAuth de proveedores en SQLite | 🧪 En claro (`user_provider.authConfig`), a diferencia de Copilot/MCP/agent env que usan `safeStorage` | `ProviderService.ts`, `AuthConfigSchema` |

---

## 5. Sistema de Skills

### 5.1 Dos niveles que no deben confundirse

| Nivel | Ubicación | Propósito |
|---|---|---|
| **Skills del repositorio (desarrollo)** | `.agents/skills/<name>/SKILL.md` (fuente), `.claude/skills/<name>` (symlink), `.agents/skills/public-skills.txt` | Skills para agentes de código que trabajan *sobre* el repositorio. No es la biblioteca de la app. |
| **Skills de la aplicación (runtime)** | `{userData}/Data/Skills/<folderName>/SKILL.md` + DB `agent_global_skill`/`agent_skill`; plugin-backed en `{userData}/Data/PluginsPackages/<pluginId>/<relDir>` | Skills instalables que usan los agentes y la UI de Settings/Marketplace. |

- **Herramientas de repo:** `scripts/skills-common.ts` (`listSkillNames`, validación de `public-skills.txt`), `scripts/skills-sync.ts` (`ensureClaudeSkillSymlink`, gitignore), `scripts/skills-check.ts` (`checkGitignore`, `checkClaudeSkillSymlink`, `checkTrackedFilesAgainstWhitelist`). Comandos: `pnpm skills:sync`, `pnpm skills:check`. **No descargan nada de upstream**; el “sync con upstream” real es el de marketplace/suscripciones/plugins.
- **Skills públicas actuales:** 17 nombres en `.agents/skills/public-skills.txt` (por ejemplo `gh-create-pr`, `gh-stack`, `prepare-release`, `create-skill`, `gh-pr-review`, `agent-notes`, `docs-governance`, `find-simplifications`, `cherry-regression-test`, `verification`, `cherry-settings-ui`).

### 5.2 Formato `SKILL.md` y parser

- **Parser:** `src/main/utils/markdownParser.ts` — `findSkillMdPath()` (`SKILL.md`/`skill.md`), `findAllSkillDirectories()` (recursivo, `maxDepth=10`), `parseSkillMetadata(skillFolderPath, sourcePath, category, { calculateSize })`.
- **Frontmatter:** YAML con `gray-matter` + `yaml` en `schema: 'failsafe'`, con fallback `parseFrontmatterLoose`/`recoverFrontmatter`. Campos: `name` (fallback al nombre de carpeta), `description`, `version`/`metadata.version`, `author`, `tags`, `allowed-tools`/`allowed_tools`, `tools`, `context`, `agent`, `slug`, `disable-model-invocation` (booleano estricto). `contentHash` = SHA-256 de `SKILL.md`; `filename` = nombre de carpeta; `type: 'skill'`.
- **Normalización y errores:** `SkillService.normalizeSkillMdCasing()` renombra `skill.md` → `SKILL.md`; `PluginError` con códigos `FILE_NOT_FOUND`, `INVALID_METADATA`, `READ_FAILED`.
- **Límites de instalación:** `src/main/ai/skills/skillInstallArchive.ts` (`MAX_SKILL_SIZE=100MB`, `MAX_SKILL_FILES=20_000`, `MAX_ARCHIVE_SIZE=1GB`, `MAX_ARCHIVE_ENTRIES=50_000`), `assertSkillDirectoryWithinLimits`, `assertNoFoldedPathCollisions`, `extractSafeZip` (`src/main/utils/zipSafety.ts`).

### 5.3 Servicio, almacenamiento y reconciliación

- **DB:** `src/main/data/db/schemas/agentGlobalSkill.ts` (catálogo global: `name`, `folderName`, `source`, `sourceUrl`, `namespace`, `author`, `version`, `tags`, `contentHash`, `isGlobalEnabled`, `mirrorEnabled`) y `agentSkill.ts` (enablement por agente). CRUD en `src/main/data/services/AgentGlobalSkillService.ts` (`list({agentId,search})`, `listBySourcePluginId`, `insertTx`, `updateTx`, `deleteById`).
- **Servicio principal:** `src/main/ai/skills/SkillService.ts` (`skillService` singleton):
  - Rutas: `getInstalledSkillDirectory()` → `{feature.agents.skills}/<folder>` o, con `sourcePluginId` + `sourcePluginSkillPath`, `{feature.plugins.packages}/<pluginId>/<relPath>` con validación de containment (`isOutsidePath`, normalización, validación de `pluginId`).
  - `listCatalog()` clasifica `scope: 'builtin' | 'system' | 'local'`; `toggle()`, `enableForAllAgents()`, `uninstall()` (rechaza `sourcePluginId` con `VALIDATION_FAILED`), `uninstallBuiltinSkill()`, `exportArchive()`.
  - `reconcileSkills()` (single-flight + `mutationLock`): `recoverInterruptedInstalls` → `reconcileLibraryToDb` (adopta carpetas nuevas como `source: 'local'`, refresca metadata, poda filas huérfanas, rechaza symlinks/colisiones case, protege builtins/plugins) → `reconcileMirror`. `reconcileSkill(id)` puntual.
  - **Espejo Claude:** `getMirrorRoot()` = `{feature.agents.claude.skills}` (`<userData>/Data/Agents/.claude/skills`); `linkMirror()`/`linkClaudeMirror()` (symlink en POSIX no-builtin, **copia** en Windows y builtins), `unlinkMirror()`, `setExportEnabled()`. Valida hash de builtin (`computeBuiltinDirectoryHash`) y `src/main/ai/skills/skillExportPolicy.ts` (`CHERRY_RUNTIME_ONLY_BUILTIN_SKILLS = ['cherry-browser','cherry-computer','cherry-tool-guide']`).
  - **Exportación externa:** `external.agents.skills` (`~/.agents/skills`) controlada por `agent.skills.external_export.enabled` y `mirrorEnabled` por skill; `syncExternalExports()`, `pruneExternalExports()`.
  - **Builtins:** `src/main/utils/builtinSkills.ts` (`installBuiltinSkills`, `syncBuiltinSkill`) desde `resources/skills/` (`skill-creator`, `office-transform`, `find-skills`, `cherry-tool-guide`, `cherry-computer`, `cherry-browser`), `resources/code-cli-skills/code-mate-*` y skills del agente builtin `resources/builtin-agents/cherry-assistant/.claude/skills/*`.
  - **Workspace y sistema:** `listLocal(workdir)`, `listLocalFolderNames()`, `listLocalSkillDirectories()` buscan `<workdir>/.claude/skills` y `<workdir>/.agents/skills` excluyendo objetivos gestionados (`isManagedSkillTarget`). `discoverSystem()` + `src/main/ai/skills/systemSkillSources.ts` (`buildSystemSkillSources`) cubren 15 raíces: `~/.agents/skills`, `$XDG_CONFIG_HOME/agents/skills`, Claude, Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode, OpenClaw, ClawdBot, MoltBot, Qoder/Qoder CN, Qwen Code, MiniMax Code. `importSystemSkill()` importa sin copia.
- **Instalador:** `src/main/ai/skills/SkillInstaller.ts` (`prepareInstall` con backup `. {name}.bak` + `.cleanup`, verificación de hash, `recoverInterruptedInstalls`, `computeContentHash` con prefijo `directory-sha256:`, `uninstall`).

### 5.4 Carga, permisos y dependencias por runtime

- **Claude Code** (`src/main/ai/runtime/claudeCode/settingsBuilder.ts`): `buildClaudeSkillScope(agent, cwd, channelLinked)` calcula `Options.skills` = skills gestionadas habilitadas (`skillService.list({agentId})` filtradas por `isAutomationSkillAvailable`) + skills locales del workspace + bundled del rol (`cherry-assistant-builtin:<name>`). Agentes `sealed` solo cargan skills de su plugin empaquetado. `resolveWritableSkillRoots` excluye builtins/plugins de escritura. `discoverPlugins`, `ensureSkillPluginManifest` (`{name: 'cherry-studio-skills'}`), `expandClaudeSkillChips` (`disable-model-invocation: true` → expansión directa del `SKILL.md` en composer), `checkSkillRuntimeDependencies` (subagente plugin-qualified y ejecutables de `allowed-tools`).
- **Pi Durable:** `src/main/ai/skills/piSessionSkills.ts` (`listPiSessionSkillSources`) entrega `enabledSkills` + `workspaceSkillPaths`; `src/main/ai/skills/automationSkills.ts` restringe `cherry-browser`/`cherry-computer` a sesiones con automation habilitada y sin channel-linked.
- **Composer:** `src/main/ai/runtime/skillCommands.ts` (`expandComposerSkillChips`, `withRuntimeSkillPrompt`, `buildSkillCommandPrompt`, tokens `skill:<name>`, `/skill:...`).
- **Permisos:** IPC `src/main/ipc/handlers/skill.ts`: `skill.folder.resolve` devuelve `access: 'read_only'` con `readOnlyReason: 'builtin'|'plugin'`; `uninstall` de plugin-owned rechazado; `skill.folder.open` solo en ventanas gestionadas. Las instalaciones (`skill.install*`, `install_skill`) tienen política de aprobación `required`. `Toggle` por agente en `SkillService.toggle({skillId, agentId, isEnabled})`.
- **Identidad por preset:** `LOCAL_AGENT_PRESETS[].skillCommands` (`{source: 'acp'|'cli'|'sdk'|'workspace', invocation: 'slash'|'namespaced'|'skill-tool'}` o `unavailable`/`retired`) y `describeCommand` con `skill: true` en adaptadores ACP; Cursor lee `.cursor/skills` y `.agents/skills`.

### 5.5 Marketplace, suscripciones y distribución

- **Fuentes de búsqueda:** `SkillSearchSourceSchema` (`claude-plugins.dev`, `skills.sh`, `clawhub.ai`, `github`) en `src/shared/types/skill.ts`; normalizadores en `src/shared/utils/skillMarketplace.ts` (`normalizeClaudePlugins`, `parseGithubSkillUrl`, `buildGithubSkillResult`, `searchSkillMarketplaces`, `parseSkillSourceUrl`); UI `src/renderer/utils/skillSearch.ts`; IPC `skill.marketplace.*` y `skill.install`.
- **Marketplace CherryIN propio:** `src/main/features/plugins/skills/cherrySkillMarketplace.ts` (`listMarketplaceSkills` → `GET {CHERRY_SKILL_MARKETPLACE_URL}/api/skills`, `getMarketplaceSkill`, `downloadSkillPackage`, `validatePortableArchive`, `extractZip`).
- **Fetch remoto:** `src/main/ai/skills/skillRemoteSource.ts` (`fetchRemoteSkill`, `FETCHERS = {'claude-plugins','skills.sh','clawhub','github'}`, `resolveGithubRef`, `materializeGithubTarget`, `validateRepositorySkillDirectory`; formatos `installSource` con prefijos `claude-plugins:`, `skills.sh:`, `clawhub:`, `github:`).
- **Suscripciones:** `src/main/features/plugins/skills/skillSubscriptionCatalog.ts` (GitHub marketplace `.claude-plugin/marketplace.json`, JSON Feed 1/1.1, RSS/Atom, límite 16 MB, paginación ≤100) y `SkillSubscriptionService` (`add/list/refresh/remove/detail/install`; fuentes en preferencia `ui.marketplace.skill_sources`; catálogos en `CacheService` `skill.subscription.catalogs`).
- **Pipeline común de instalación:** `src/main/features/plugins/PluginSkillDistribution.ts` (`installRemoteSkill`, `installSkillFromZip`, `installSkillFromDirectory`, `importSystemSkill`, `installMarketplaceSkill`, `installSubscriptionSkill`, `installCollectionPackage`) estagia en `feature.plugins.staging` y usa `PluginManagerService.installStagedDirectoryDirect()` con `parseMode: 'skills-only'`; proyección `plugin_component` (`kind: 'skill'`).
- **Actualización remota:** solo para filas legacy `source: 'marketplace'` sin plugin: `checkLegacySkillRemoteUpdate(skillId)` y `applyLegacySkillRemoteUpdate({skillId, revision, overwriteLocalChanges})` → `SkillService.applyVerifiedRemoteUpdate()` (verifica provenance/hash/revisión, `prepareInstall`, transacción DB). Para plugin-backed, la actualización ocurre con el paquete del plugin.
- **MCP Skills (remotas, sin instalar):** `src/main/ai/mcp/servers/skills.ts` + `ClientMcpConnection` (`SkillsClient`, `io.modelcontextprotocol/skills`) + `src/main/ai/skills/mcpSkillContent.ts` (`validateMcpSkill`, `verifyMcpSkillFile`: ≤512 ficheros, ≤16 MiB, SHA-256 por fichero, frontmatter exacto). Tools: `search_skills`, `install_skill`, `list_mcp_skills`, `load_mcp_skill`, `read_mcp_skill_file`. Permisos por servidor: `skillPermissions: Record<skillUri, 'auto'|'prompt'|'disabled'>` (`McpSkillPermissionSchema`), resueltos por `resolveMcpSourceSkillAccess` (`src/shared/ai/tools/mcpSourcePolicy.ts`).

### 5.6 Skills en Mobile

- `src/backend/services/skill/` (`createSkillsModule`, `skillMarketplace`, `skillPackage`, `skillSources`, `skillArchive`, `skillStorage`, `skillAuthoring`, `skillAdaptation`, `skillCompatibility`, `cherryinSkillClient`/`cherryinSkillSource`).
- Fuentes: CherryIN `https://skills.cherryin.ai`, `skills.sh`, GitHub (pin por commit); límites 200 archivos / 8 MiB / 2 MiB / 24k chars; hash `directory-sha256:`.
- Skills offline empaquetadas en `packages/mobile-skills` (`cherry-office`, `cherry-html`), sincronizadas por `scripts/skillsSync.ts`/`skillsCheck.ts` (distinto de `.agents/skills`).
- Herramientas en `src/backend/ai/agent/tools/skill/` (`list_installed_skills`, `list_local_skills`, `load_skill`, `list_skill_files`, `read_skill_file`, `find_skills`, `install_skill`, `adapt_skill`, `create_skill`). Instrucciones inyectadas vía extensión nativa de Pi (`docs/references/agent/agent-skills.md`). **La ejecución de scripts de Skill está fuera de alcance** en Mobile.

### 5.7 Estado del sistema de Skills

| Área | Estado | Evidencia |
|---|---|---|
| Biblioteca local de Skills, DB, reconcile, espejo Claude, export `~/.agents/skills` | ✅ Implementado | `src/main/ai/skills/SkillService.ts`, `SkillInstaller.ts`, `builtinSkills.ts` |
| Importación de skills de sistema (15 raíces) | ✅ Implementado | `src/main/ai/skills/systemSkillSources.ts` |
| Marketplace CherryIN, búsqueda remota, suscripciones, ZIP/directorio/sistema | ✅ Implementado | `PluginSkillDistribution.ts`, `skillRemoteSource.ts`, `cherrySkillMarketplace.ts`, `skillSubscriptionService` |
| Actualización remota de skills legacy | ✅ Implementado con alcance acotado | `PluginSkillDistribution.checkLegacySkillRemoteUpdate/applyLegacySkillRemoteUpdate` |
| MCP Skills remotas y permisos por URI | ✅ Implementado (reciente) | `src/main/ai/mcp/servers/skills.ts`, `mcpSkillContent.ts` |
| Sync de `.agents/skills` con upstream | ⏳ No aplica: es una herramienta de repo, no de producto | `scripts/skills-{common,sync,check}.ts` |
| Migración de marketplace legacy a plugin-backed | 🧪 En curso: coexisten ambos modelos | `agent_global_skill.source`, `plugin_component`, `PluginManagerService` |
| Sandbox/ejecución de scripts de Skills | ⏳ No soportado (Mobile) / fuera de alcance | `docs/references/agent/agent-skills.md` |

---

## 6. Sistema MCP

### 6.1 Modelo, tipos y transporte

- **Schema:** `src/shared/data/types/mcpServer.ts` (`McpServerSchema` estricto): `type: 'stdio' | 'sse' | 'streamableHttp' | 'inMemory'`, `installSource: 'builtin' | 'manual' | 'ai_assisted' | 'protocol' | 'plugin' | 'unknown'`, `command/args/env/cwd`, `baseUrl/headers`, `dxtVersion/dxtPath`, `disabledTools/disabledAutoApproveTools`, `skillPermissions`, `isActive/isTrusted/sourcePluginId`, `configSample`.
- **Persistencia:** `src/main/data/db/schemas/mcpServer.ts` y `McpServerService` (`listBySourcePluginIdTx`, `createPluginProjectedTx`, `updatePluginProjectedTx`, `deleteTx`). Identidad wire de tools en `mcpToolId.ts` (`buildMcpToolWireId`, `buildRawMcpToolName`, `buildCherryBuiltinMcpToolName`).
- **Clasificación de transporte:** `src/main/ai/mcp/mcpTransportKind.ts` (`mcpTransportKind(server)` → `'inMemory' | 'url' | 'stdio' | 'invalid'`; valida `hasInMemoryImplementation`).
- **Interfaz común:** `src/main/ai/mcp/connections/McpConnection.ts` (`McpConnection`, `McpConnectionEvents`, `McpInteractionContext`, `McpCallToolOptions`, `McpForwardOptions`): `listTools/callTool/callToolOrTask`, `listPrompts/getPrompt`, `listResources/readResource/listResourceTemplates`, `listSkills/getSkill`, `listEvents/pollEvents/openEventStream`, `getTask/updateTask/cancelTask/fulfillTaskInputRequests`, `forwardRequest`, `observeResource`, `health/close`.

### 6.2 Conexiones y runtime

- **Externa (`connections/ExternalMcpConnection.ts`):** `createExternalMcpConnection`, `supportsExternalMcpOAuth`, `prefersOAuth`, `authorizeExternalMcpScope`; usa `StreamableHTTPClientTransport` y `SSEClientTransport` (con fallback 404/405), `StdioClientTransport` para stdio; `net.fetch` de Electron (respeta proxy); `resolveStdioLaunch`/`buildStdioEnvironment`/`mcpLaunch.ts`/`mcpStdioLaunch.ts` (incluye `dxtPath` legacy); negociación de versión `auto` con `server/discover` y fallback `legacy`.
- **In-process (`connections/InProcessMcpConnection.ts`):** `InMemoryTransport.createLinkedPair()` + `serveStdio(() => endpoint.createServer())`, era fijada `2026-07-28`. `servers/factory.ts` (`createBuiltinMcpEndpoint`, `resolveBuiltinExternalMcpServer`, `hasInMemoryImplementation`) registra memory, sequentialThinking, braveSearch, fetch, filesystem, difyKnowledge, python, didiMcp, browser.
- **Cliente v2 (`connections/ClientMcpConnection.ts`):** `Client` de `@modelcontextprotocol/client`, capabilities `elicitation:{form,url}`, `sampling:{}`, `roots:{}`, `inputRequired:{autoFulfill:true,maxRounds:10}`, extensiones `TasksClientExtension`/`EventsClientExtension`, `SkillsClient`, `ResourceObservations`; handlers `elicitation/create`, `sampling/createMessage`, `roots/list`; notificaciones `tools/list_changed`, `resources/updated`, tasks y events.
- **Runtime central (`McpRuntimeService.ts`):**
  - Cachés `connections`/`pendingConnections` por `getServerKey(server)` = `{id, fingerprint}` con SHA-256 de `type/baseUrl/command/args/registryUrl/dxtPath/cwd/env/headers`; `connectionGenerations` evita respuestas obsoletas.
  - Reintentos: `connectRetryDelayMs` base 10 s exponencial, máx 5 intentos, `MCP_CONNECT_TIMEOUT_FLOOR_MS=180_000`; 401/403/4xx (salvo 408/429) y errores de auth → `Infinity` (requieren login/reinicio).
  - Estados publicados en shared cache `mcp.status.<serverId>` (`McpRuntimeStatus`, `authRequired`); `createConnection`, `getOrCreateConnection` (serializado, liveness probe), `runRequest` (clasificación de fallos, desafíos OAuth), `callTool` (abort/cancel, recorte de imágenes, apps, audit logs redactados, `ServerLogBuffer` de 200), eventos `onToolListChanged`, `onCatalogChanged`, `onResourceUpdated`, `onTaskUpdated`, `onEventsListChanged`, `getServerLogs`, `runDesktopRequest`.
- **Catálogo (`McpCatalogService.ts`):** `listTools(serverId,{includeDisabled,audience})` cache-only desde `mcp.tools.<serverId>`; `warmToolsCache`, `refreshTools`, `getCurrentTools`, `writeToolsCache`, `projectionRevisions`; `projectTools` añade `id/serverId/serverName/type:'mcp'`; prewarm de activos en `onReady` (concurrencia 3, backoff 30 s); `listSkills`, `listEvents`, `classifyDesktopEventSupport`, `listResources`, `listPrompts`.
- **Bridge a runtimes:** `createMcpBridgeServer(mcpId, snapshot, {listChanged, interactionContext, audience})` re-expone tools/prompts/resources desde caché y reenvía `tools/list_changed`; `src/main/ai/runtime/agentMcpServers.ts` (`buildAgentMcpServers`) monta servidores in-process (`cherry-tools`, `agent-memory`, `skills`, `mcp-manager`, `automation`, `assistant`, `assistant-files`, `doctor`) y un bridge por MCP del agente.
- **Bridge local para agentes locales:** `LocalAgentMcpBridgeService.ts` expone HTTP loopback `127.0.0.1:<port>/mcp/<leaseId>` con token Bearer aleatorio (hash SHA-256 + `timingSafeEqual`), leases de browser/automation y límite de body 2 MiB.

### 6.3 Autenticación OAuth de MCP

- `src/main/ai/mcp/oauth/provider.ts` (`McpOAuthClientProvider`): callback local `http://127.0.0.1:12346/oauth/callback` (`oauth/callback.ts` `CallBackServer`), `clientMetadataUrl` por defecto `https://cherryai.com/oauth/client-metadata.json` (configurable `CHERRY_MCP_OAUTH_CLIENT_METADATA_URL`, desactivable con `off/none/false`), `state` UUID validado en callback, PKCE, discovery state y `open()` con `sanitizeUrl`.
- `oauth/storage.ts` (`JsonFileStorage`): fichero `{feature.mcp.oauth}/{md5(serverUrl)}_oauth.json`; secretos (`tokens/clientInfo`) cifrados con Electron `safeStorage` (`electronSecretCipher`); si no hay secure storage, secretos solo en memoria volátil; credenciales indexadas por issuer; servidores con la misma URL comparten credenciales; `deleteOAuthStorage`.
- `oauth/McpOAuthCoordinator.ts` coordina leases de autorización por hash de URL; `ExternalMcpConnection` usa `acquireWindowAuthLease` (ventana propietaria) y `authorizeExternalMcpScope` (step-up por `403 insufficient_scope` con `computeScopeUnion`/`forceReauthorization`).
- Alternativa estática: `headers.Authorization`/API keys (por ejemplo `QVERIS_API_KEY`); `createOAuthFetch` añade fallback Authorization solo al host del servidor; `prefersOAuth()` decide si se intenta OAuth.
- Instalación por deep link: `cherrystudio://mcp?...` (`src/main/services/protocol/handlers/mcpInstall.ts`, `parseMcpInstallProtocolUrl`, JSON base64 en query `servers`, `ProtocolMcpServerConfigSchema`, instala inactivo/no confiable).

### 6.4 Builtins, discovery, marketplace e instalación

- **Presets built-in:** `src/shared/data/presets/mcpServers.ts` (`PRESET_MCP_SERVERS`): `flomo`, `qveris`, `mcpAutoInstall`, `memory`, `sequentialThinking`, `braveSearch`, `fetch`, `filesystem`, `difyKnowledge`, `python`, `didiMcp`, `browser`, `kling`/`klingCn`, `nowledgeMem` (`hub` excluido). `BuiltinMcpServerSeeder` migra filas antiguas `inMemory`. Tool lists con aprobación manual: `filesystemManualApprovalTools=['write','edit','delete']`, `klingManualApprovalTools`.
- **Discovery local:** `src/main/ai/mcp/localMcpDiscovery.ts` (`discoverLocalMcpConfigs`, formatos `json-mcpServers`, `vscode-json`, `opencode-json`, `codex-toml`; `buildLocalMcpSources`, `LocalMcpCandidate`/`LocalMcpPlacement`, detección de `manualAuthEnvVars`).
- **Marketplace:** `src/renderer/utils/mcpDiscovery.ts` (`MCP_MARKETS`: MCP World, BigModel, ModelScope, Higress, mcp.so, smithery, glama, pulsemcp, composio, official servers, awesome-mcp) son **enlaces externos**, no un catálogo instalable in-app; rutas `src/renderer/routes/app/marketplace/mcp.*` y `settings/mcp*`.
- **Instalación por agente:** `servers/mcpManager.ts` (`createMcpManagerServer(agentId)`, tool `install_mcp_server`): reutiliza `McpServerService.findByConfig`, crea `installSource:'ai_assisted'`, inactivo/no confiable salvo `activate:true`, binding al agente con rollback; `installMcpServer` con aprobación `required`.
- **Empaquetado de plugins:** `.dxt`/`.mcpb` y `mcp.json`/`.mcp.json`/`mcp_config.json` → `src/main/features/plugins/package/parser.ts` (`parsePluginPackage`, `ParsedPluginMcpServer`, `platform_overrides`, placeholders `${PLUGIN_ROOT}`/`${PLUGIN_DATA}`, `buildResolvedEnv` con denylist `NODE_OPTIONS/LD_PRELOAD/DYLD_*`, `validateCommand`, URLs MCP solo https o http loopback); proyección en `projection/mcpProjector.ts` (`applyPluginMcpProjectionTx`, `plugin_component kind:'mcp'`); `McpPackageService.ts` mantiene `dxtPath` legacy.

### 6.5 Extensiones MCP: Tasks, Events, Apps y Skills

- **Tasks (SEP-2663):** `src/main/ai/mcp/extensions/tasks/{schemas,server,client}.ts` — `TASKS_EXTENSION_ID='io.modelcontextprotocol/tasks'`, `ServerExtension` con `createTask`/`taskHandle` (`updateProgress`, `requestInput`, `complete`, `fail`, `cancel`), `InMemoryTaskStore`, `TasksClientExtension` (negociación, `normalizePollIntervalMs`, notificaciones); `src/main/ai/mcp/tasks/McpTaskService.ts` + `taskFormatting.ts`; tools `mcp_task_list/status/cancel` y `mcp_events_list/watch/unwatch`.
- **Events:** `extensions/events/{server,client,index,schemas}.ts`, `EVENTS_EXTENSION_ID`, `cherryInternalEvents.ts` (`internalEventRegistry` con `channel.connected` etc.).
- **MCP Apps (`@modelcontextprotocol/ext-apps` 2.0.4):** `mcpAppTool.ts` (`isMcpToolVisibleTo`, `getMcpAppResourceUri` `ui://` ≤8192), `mcpAppResource.ts` (`prepareMcpAppResource`, mime `RESOURCE_MIME_TYPE`, ≤2 MiB, validación de meta/CSP/orígenes HTTPS), `McpAppViewService.ts` (webview con partición no persistente `mcp-app:<id>`, scheme `cherry-mcp-app`, shell con iframe `sandbox="allow-scripts allow-forms"`, CSP, `installMcpAppNetworkPolicy`, permisos denegados, sin descargas, `will-attach-webview` gate, máx 4 vistas/ventana, timeout 60 s, `AppBridge`), `mcpAppLaunch.ts` (`loadMcpApp({topicId,messageId,toolCallId})`, ≤4 MiB, revalidación de identidad de servidor/tool/resource).
- **MCP Skills:** ver Sección 5.5; UI `src/renderer/hooks/useMcpSkills.ts` y Settings → MCP → Skills con switches Enabled/Auto Approve por URI.
- **MCP Gateway:** `src/main/features/apiGateway/routes/mcp.ts` (`/v1/mcps`, `/v1/mcps/:id`, `/v1/mcps/:id/mcp`, `WebStandardStreamableHTTPServerTransport`, `McpSessionStore`), `ModernMcpProxy.ts` (`createMcpHandler`, `legacy:'reject'`, propagación de `list_changed` y `forwardRequest` con `AsyncLocalStorage`), `createMcpBridgeServer` para one-shot legacy.

### 6.6 MCP en Mobile

- `src/backend/ai/mcp/`: `McpRuntimeService.ts`, `mcpProtocolClient.ts` (`@modelcontextprotocol/client` 2.3.1, `Client` + `StreamableHTTPClientTransport` sobre `expo/fetch`, TTL de catálogo 5–60 min, 16 MiB), `mcpRuntimeAdapter.ts`, `mcpToolCatalogStore.ts`, `McpAppRuntime.ts`/`McpAppAccess.ts`/`mcpAppMetadata.ts`, `mcpElicitation.ts`, `mcpContent.ts`, `mcpResultFiles.ts`.
- OAuth remoto en `src/backend/services/mcp/{McpOAuthRuntime,mcpOAuthFetch}.ts` (migración `0008_mcp_remote_oauth.sql`); tablas `mcp_server`, `plugin_authorization`, `agent_tool_binding`.
- Conectores MCP integrados en `src/backend/services/builtInMcp/`: plugins `amap`, `dingtalk`, `feishu`, `github`, `notion`, `wecom` (`pluginRegistry`, `createPluginsModule`, `authorization/`, `transport/`). Su README indica que las suites añadidas “not run” y la aceptación en dispositivo/cuenta real está pendiente (🧪).
- **Limitación de diseño:** Mobile solo usa MCP sobre HTTP/Streamable HTTP con OAuth; no hay transporte stdio ni servidores in-process. No hay Gateway MCP local (por decisión explícita, `docs/references/ai/provider-serving-boundaries.md`).

### 6.7 Estado del sistema MCP

| Área | Estado | Evidencia |
|---|---|---|
| Cliente MCP stdio/SSE/streamableHttp/inMemory en Desktop | ✅ Implementado | `McpRuntimeService.ts`, `ExternalMcpConnection.ts`, `InProcessMcpConnection.ts` |
| OAuth MCP (callback loopback, CIMD/DCR, safeStorage) | ✅ Implementado | `src/main/ai/mcp/oauth/` |
| Caché de catálogo, warming, bridges a agentes, logs | ✅ Implementado | `McpCatalogService.ts`, `createMcpBridgeServer`, `LocalAgentMcpBridgeService.ts` |
| Builtins in-process y presets | ✅ Implementado | `servers/factory.ts`, `shared/data/presets/mcpServers.ts` |
| MCP Skills remotas y permisos por URI | ✅ Implementado | `servers/skills.ts`, `mcpSkillContent.ts` |
| Gateway MCP `/v1/mcps` | ✅ Implementado | `features/apiGateway/routes/mcp.ts`, `ModernMcpProxy.ts` |
| Marketplace MCP in-app | ⚠️ Parcial: presets + enlaces externos + instalación por IA/plugin/protocolo; no catálogo remoto unificado | `renderer/utils/mcpDiscovery.ts`, `servers/mcpManager.ts` |
| MCP Tasks/Events | 🧪 Implementado en código; SDK upstream `@experimental` | `mcp/extensions/{tasks,events}`, `McpTaskService.ts` |
| MCP Apps | 🧪 Implementado en main/renderer; cobertura y consentimiento por tool pendientes de verificación cross-runtime | `McpAppViewService.ts`, `mcpApp*.ts` |
| MCP en Mobile | ✅ HTTP + OAuth + Apps; sin stdio | `src/backend/ai/mcp/`, `src/backend/services/mcp/` |
| Plugins MCP integrados Mobile | 🧪 En fuente, aceptación real pendiente | `src/backend/services/builtInMcp/` |
| Riesgos de seguridad | ⚠️ `mcpAutoInstall` ejecuta `npx` (proceso arbitrario) con activación/trust explícitos; OAuth con fallback a headers estáticos puede degradar seguridad si el usuario lo elige | `servers/mcpAutoInstall`, `createOAuthFetch` |

---

## 7. Autenticación

### 7.1 Métodos de autenticación en Desktop

| Método | Implementación / archivos | Alcance | Estado |
|---|---|---|---|
| **API keys con rotación** | `src/main/data/services/ProviderService.ts` (`resolveApiKey`, `addApiKey`, `deleteApiKey`, `normalizeApiKeyEntries`, `CacheService` `settings.provider.<id>.last_used_key_id`), `shared/data/types/provider.ts` (`ApiKeyEntry`) | Todos los proveedores con `authMethods: ['api-key']` | ✅ Implementado; ⚠️ `user_provider.apiKeys` se persiste en claro en SQLite (JSON) |
| **`authConfig` multi-método** | `AuthConfigSchema` en `src/shared/data/types/provider.ts` (`api-key`, `oauth`, `iam-aws`, `api-key-aws`, `iam-gcp`, `iam-azure`) | OAuth/IAM/credenciales de proveedor | ✅ Implementado; ⚠️ `authConfig` en claro en `user_provider` (no `safeStorage`) |
| **OAuth PKCE + loopback (proveedor)** | `src/main/services/oauth/runtime/` (`OAuthRuntimeService.ts`, `PkceOAuthClient.ts`, `LoopbackCallbackTransport.ts`, `OAuthTokenStore.ts`, `providerDefinitions.ts`, `providers/{codex,grok,cherryin}.ts`) | OpenAI Codex (redirect `http://localhost:1455/auth/callback`, scope `openid profile email offline_access`, claim `chatgpt_account_id`), Grok CLI (OIDC discovery `auth.x.ai`, redirect `http://127.0.0.1:56121/callback`), CherryIN (redirect `http://127.0.0.1:29873/oauth/callback`, provisiona API keys vía `GET /api/v1/oauth/tokens`) | ✅ Implementado; tokens en `provider.authConfig`; refresco con clasificación de errores terminal/reintentable |
| **Cherry Cloud / accounts-portal** | `src/main/services/cherryCloud/` (`portalSignIn.ts`, `CherryCloudLoopbackCallback.ts`, `CherryCloudService.ts`, `CherryAccountCredentialStore.ts`, `crypto.ts` Ed25519, `machineCode.ts`, `cloudOrigin.ts`, `contracts.ts`, `defaultModelAdoption.ts`) | Cuenta Cherry / suscripción `cherryai-subscription`; callback loopback `127.0.0.1` puerto efímero `/cloud-auth/callback`; intercambio `POST /accounts-portal/v1/enter`; sesión persistida en fichero JSON 0600 con clave de dispositivo Ed25519 | ✅ Implementado |
| **CherryAI gratuito** | `src/main/ai/provider/cherryai.ts` (`buildCherryAIConfig`, `generateSignature` HMAC) y `src/main/services/cherryCloud/` | Proveedor `cherryai`; requiere sesión Cherry Cloud salvo utility tasks | ✅ Implementado |
| **GitHub Copilot device flow** | `src/main/services/CopilotService.ts` (`getAuthMessage`, `getCopilotToken`, `saveCopilotToken`, `getToken`, `logout`; `GITHUB_CLIENT_ID`, poll 8 intentos, intercambio `api.github.com/copilot_internal/v2/token`), token cifrado con `safeStorage` en `.copilot_token` (escritura atómica 0600) | Proveedor `copilot` | ✅ Implementado; ⚠️ `TODO(v2)` para migrar el singleton al lifecycle |
| **OAuth que devuelve API key** | `src/renderer/utils/oauth.ts` + `src/renderer/services/oauth.ts` (`API_KEY_OAUTH_PROVIDER_IDS = ['302ai','aihubmix','ppio','aionly','tokendance']`): popups para AiHubMix/302.AI/AIOnly, navegador externo + `cherrystudio://` para PPIO, IPC `oauth.tokendance.authorize_api_key` → `src/main/services/tokenDanceOAuth.ts` (PKCE S256, loopback, exchange a `{key}`) | 5 proveedores | ✅ Implementado; ⚠️ algunos secretos de cliente están en renderer (`RENDERER_VITE_AIHUBMIX_SECRET`, `RENDERER_VITE_PPIO_APP_SECRET`) |
| **IAM cloud** | `src/main/ai/provider/config.ts` (`buildBedrockConfig`, `buildVertexConfig`, `buildAzureConfig`), `src/main/ai/provider/vertex.ts` (`normalizeVertexCredentials`) | AWS Bedrock (`iam-aws`/`api-key-aws`), Google Vertex (`iam-gcp`; 3 adaptadores: google-vertex, google-vertex-anthropic, google-vertex-maas), Azure (`iam-azure`, `azure-anthropic`) | ✅ Implementado |
| **CLI externo de agentes** | `src/main/services/localRuntime/{LocalAgentAuthService,cliAuth,localAgentAuthStatus}.ts`, `src/main/services/cliHost/`, `src/shared/data/presets/localAgents.ts` (`authMethods: ['external-cli']`), `oauth.check_external_login` (sonda de solo lectura) | Claude Code y CLIs locales; Cherry no copia credenciales: el CLI conserva su login y Cherry opcionalmente inyecta credencial scoped del gateway interno | ✅ Implementado; sin extracción de tokens |
| **MCP OAuth** | `src/main/ai/mcp/oauth/` (loopback `127.0.0.1:12346/oauth/callback`, PKCE, CIMD/DCR, `safeStorage`) | Servidores MCP remotos | ✅ Implementado |
| **Dispositivo remoto** | `src/main/services/remoteAccess/` (Noise XX, pairing QR, `RemoteTokens`, `api_gateway_paired_device`) | Mobile ↔ Desktop | ✅ Implementado (detalle en Sección 8) |
| **Cifrado local auxiliar** | Electron `safeStorage` en `CopilotService`, `localAgentCredentials.ts` (`encryptString`/`decryptString`, rechaza `basic_text` en Linux), `src/main/ai/mcp/oauth/storage.ts`, identidad remota | Tokens/secretos sensibles | ✅ Implementado; Linux sin keyring queda en `basic_text` y la identidad remota se guarda con 0600 |

### 7.2 Autenticación en Mobile

- **Cuentas Cherry:** `@cherryinternal/accounts-portal` 0.3.1 (`createCherryAccount`, `resolveRegion`, `parseResolved`), cableado en `src/bootstrap/profile/installationAccount.ts` (MMKV `cherry-installation-account` + SecureStore por región/callback, allowlist de endpoints, `reloadAppAsync`). `AccountRuntime` en `src/backend/services/enterprise/account/` y `privateAccountApi.ts`.
- **Cloud y suscripciones:** `src/backend/services/cloud/` (`CloudRuntime.ts`, `CloudSession.ts` con `/accounts-portal/v1/enter`, `cloudDevice.ts` Ed25519 + HMAC machine-code, `cloudClientSignature.ts`, `cloudGatewayError.ts`, `cloudAmd.ts`, `adoptCloudDefaultModel.ts`, `projectCloudModels.ts`, `officialRelayGrant.ts`). Proveedor `cherryai-subscription` y billing nativo vía `modules/store-billing` (App Store/Google Play).
- **Enterprise / privado:** `docs/references/enterprise.md` y `src/backend/services/enterprise/`: login privado `/auth/login`, `/users/me`, `/configurations`, refresh `/auth/refresh`, SSO PKCE `/auth/sso/start` + `/auth/sso/exchange`, flujo token `/auth/casdoor`; callback `cherrystudio://auth/private-callback/<state>`; aislamiento Oxlint `enterpriseIsolation`; perfiles por identidad en `Documents/profiles/<id>/`.
- **Cuentas de proveedor:** `ProviderAccountAdapter`/`PiProviderAccountRuntime` (`src/backend/ai/agent/runtime/pi/`): GitHub Copilot y OpenAI Codex por device-code oficial, Kimi Code por device-code, xAI/Grok por device-code, OpenRouter por PKCE manual (se pega la URL final, sin loopback). CherryIN por API key. Vertex por IAM `iam-gcp`; Azure `iam-azure`.
- **Exclusiones explícitas** (`docs/references/ai/provider-integration.md`): no se habilita login de cuenta Anthropic, Meta/Muse Code queda restringido a su cliente oficial, ChatGPT OAuth con loopback no habilitado, `grok-cli` excluido.
- **Almacenamiento:** `expo-secure-store` para identidad remota y credenciales de proveedor; MMKV para caché; `deviceIdentity` en SecureStore (`remote-device-identity`).

### 7.3 Flujos oficiales y condiciones de servicio

- **Principio ya aplicado en Cherry:** para suscripciones de terceros (Claude Code, Codex, Cursor, GitHub Copilot, Grok, Kiro, Kimi, Qwen, etc.) se usan los flujos oficiales del proveedor o del CLI: OAuth PKCE/loopback del proveedor, device flow, o login nativo del CLI (`external-cli`). Cherry **no lee ni copia stores de credenciales ajenos**. La sonda `oauth.check_external_login` es de solo lectura.
- **Modelos Cherry para agentes locales:** Cherry puede inyectar una credencial scoped de su gateway interno (`ApiGatewayService.createScopedCredential`, `ensureInternalGateway`, `applyGatewayModel`, `gatewayModelBinding`) para que el agente use modelos configurados en Cherry sin tocar la sesión del proveedor externo.
- **Cuota de suscripción:** se consulta mediante endpoints oficiales o negociación ACP (`readSubscriptionUsage`, `readAccount`), no mediante scraping ni reutilización de tokens fuera del flujo autorizado.
- **Uso de client IDs oficiales:** Desktop usa client IDs embebidos para Codex (`app_EMoamEEZ73f0CkXaXp7hrann`), Grok y CherryIN; Copilot usa el client ID público de GitHub. Cualquier integración CHATSY (Command Code GOAT, OpenCode, proveedores remotos) debe reutilizar el flujo oficial existente o el login delegado al CLI, y validar con cada proveedor que el cliente embebido está permitido. No se debe implementar extracción de tokens, impersonación ni bypass de cuotas.
- **Riesgos a revisar antes de Fase 2/7:** (a) tokens OAuth de proveedores en `user_provider.authConfig` en claro; (b) secretos de cliente en renderer para PPIO/AiHubMix; (c) `safeStorage` en Linux sin keyring (`basic_text`) y su efecto en identidad remota; (d) `verifyUpdateCodeSignature: false` en el updater; (e) CORS abierto (`origin: true`) del Unified Gateway; (f) `ProtocolService` hace broadcast por defecto de deep links desconocidos a todos los renderers (`TODO(security)` en el código).

### 7.4 Estado de autenticación

| Área | Estado | Evidencia |
|---|---|---|
| API keys + rotación + múltiples keys | ✅ Implementado | `ProviderService.ts`, `shared/data/types/provider.ts` |
| OAuth PKCE loopback (Codex, Grok, CherryIN) | ✅ Implementado | `src/main/services/oauth/runtime/` |
| Cherry Cloud / accounts-portal + clave Ed25519 | ✅ Implementado | `src/main/services/cherryCloud/` |
| Copilot device flow + `safeStorage` | ✅ Implementado (deuda de lifecycle) | `src/main/services/CopilotService.ts` |
| OAuth de proveedores que devuelve API key (5) | ✅ Implementado | `renderer/services/oauth.ts`, `tokenDanceOAuth.ts` |
| IAM AWS/GCP/Azure | ✅ Implementado | `src/main/ai/provider/config.ts`, `vertex.ts` |
| Auth de agentes CLI (`external-cli`) y cuota oficial | ✅ Implementado | `LocalAgentAuthService`, `cliAuth.ts`, `localAgentAuthStatus.ts` |
| MCP OAuth | ✅ Implementado | `src/main/ai/mcp/oauth/` |
| Cuentas de proveedor en Mobile (device-code/PKCE manual) | ✅ Implementado con exclusiones explícitas | `PiProviderAccountAdapter`, `docs/references/ai/provider-integration.md` |
| Enterprise SSO/PKCE en Mobile | ✅ Implementado | `docs/references/enterprise.md`, `src/backend/services/enterprise/` |
| Persistencia segura de tokens de proveedor en Desktop | ⚠️ Parcial: `authConfig`/`apiKeys` en claro en SQLite | `userProvider.ts`, `ProviderService.ts` |

---

## 8. Protocolos remotos

El acceso remoto de Cherry Studio conecta Mobile con Desktop para transferir configuración de proveedores y controlar/observar sesiones de agente ejecutadas en Desktop. La arquitectura, contratos y estado están documentados en `docs/dev/references/api-gateway/remote-agent-access.md`, `remote-connectivity.md` y `src/main/services/remoteAccess/README.md`.

### 8.1 Paquetes y versiones

| Paquete | Desktop (workspace) | Mobile (npm) | Contenido / exports |
|---|---|---|---|
| `@cherrystudio/remote-protocol` | `0.14.1` (MIT) | `0.13.0` | Exports `.`, `./agent`, `./configuration`, `./failure`. Raíz: JSON-RPC/negociación/errores/discovery (`src/{connection,jsonRpc,negotiation,errors,discovery,pairing,records,relay,p2p,authorization,configuration,values,encoding}.ts`). `./agent`: DTOs, métodos, eventos, checkpoints, reducer puro, encoding canónico de comandos. |
| `@cherrystudio/remote-transport` | `0.3.2` (MIT) | `0.3.0` | Exports `.`, `./p2p`. Noise XX con identidades Ed25519 (`@libp2p/noise@17.0.2`, `@libp2p/crypto`, `@libp2p/peer-id`), `RemoteSocketStream`, JSON-RPC (`json-rpc-2.0`), framing de uploads binarios, `P2pNegotiation` (`./p2p`). |
| `@cherrystudio/relay-client` | `0.1.0` | `0.1.0` | Cliente Relay (`attachRelayStream`, `RelayWebSocket`, grants de acceso). |
| `@cherrystudio/relay-protocol` | `0.1.0` | — | Protocolo de control del relay (`relaySubprotocol`, `parseServerControl`, `targetKeyDomain`, `accessGrantProtocols`). |
| `@cherrystudio/remote-protocol-v0` | `0.1.0` (alias de test) | — | Tests de compatibilidad de journal/eventos contra la versión publicada 0.1.0. |

**Desfase actual:** Mobile consume versiones anteriores del protocolo y del transporte (`0.13.0`/`0.3.0` frente a `0.14.1`/`0.3.2`). Aunque la negociación de versión de protocolo es independiente del semver del paquete, la alineación es una tarea explícita de la Fase 2.

### 8.2 Transporte, cifrado y framing

- **Canal seguro:** Noise XX autentica identidades de dispositivo Ed25519 y cifra cada registro; la negociación de versión de protocolo va ligada al prólogo de Noise. No se implementan primitivas criptográficas propias: se usan las APIs públicas de `@libp2p/noise` y streams. Documento: `packages/remote-transport/README.md`.
- **Implementación criptográfica por extremo:** Mobile aporta `createNativeNoiseCrypto` con Quick Crypto para cifrado masivo; Electron usa la implementación integrada de Noise (el `crypto` de Node no expone ChaCha20-Poly1305). No se instalan polyfills globales. El hash final de archivos en Desktop usa `node:crypto`.
- **JSON-RPC 2.0:** peticiones/respuestas con `id`; notificaciones de servidor para eventos; errores numéricos separados de razones de aplicación. Dispatch/validación de esquemas en el adaptador de plataforma; el paquete de protocolo mantiene los contratos puros.
- **Registros:** control JSON ≤64 KiB; uploads binarios: marcador `0x01`, longitud de cabecera JSON de 2 bytes big-endian (≤4 KiB), cabecera acotada y bytes crudos; DATA ≤1 MiB; máximo 2 DATA en vuelo; buffers de transporte acotados a 4 MiB; ACK independiente de la admisión RPC.
- **Rutas:** directo `ws(s)://<host>:<port>/v1/remote/connect` (reutiliza el listener del Unified Gateway, puerto por defecto `23333`, ruta fija); Relay `wss://<origin>/v1/relay`; P2P se negocia dentro del canal Relay (ver 8.7).
- **Aislamiento de rutas:** el ingreso remoto acepta solo la ruta WebSocket remota; no reenvía `/v1/*`, proveedores, MCP ni rutas administrativas. En LAN el TLS es opcional (`ws`) pero el canal Noise sigue siendo obligatorio; saltos públicos exigen WSS.

### 8.3 Pairing, autorización y tokens

- **Invitación:** `RemotePairing.create()` (`src/main/services/remoteAccess/RemotePairing.ts`) genera `invitationId` UUID, `invitationSecret` de 32 bytes base64url y expiración `remoteLimits.invitationMs`; mantiene una única invitación/claim a la vez. El QR (v2/v3/v4) incluye descubrimiento/identidad/reachability, nunca claves de proveedor ni tokens de agente reutilizables; v4 expresa endpoints directos y/o Relay (`origin`, `targetId`), v2/v3 siguen aceptándose.
- **Claim:** la app demuestra su clave en el handshake Noise y envía `pairing.claim` con `invitationId`, `invitationSecret`, `deviceName`, `platform`, `capabilities` (`configuration` y/o `agent`). `claimInvitation` valida secreto con `timingSafeEqual`, expiración y conflictos; genera `claimId` y `verificationCode` de 6 dígitos. `pairing.get` devuelve `pending|rejected|expired` o, si el usuario aprobó, `authenticate()` con tokens.
- **Aprobación:** `RemotePairing.decide(claimId, capabilities | null)` llama a `apiGatewayPairedDeviceService.approveRemote({name, platform, peerIdentity, capabilities})`; el grant aprobado queda ligado a la clave del dispositivo y a la generación de autorización. La revocación persiste la generación deshabilitada, cierra conexiones e invalida páginas/checkpoints. `configuration` y `agent` son grants independientes; el emparejamiento compartido habilita ambos solo si el usuario los concede.
- **Tokens:** `RemoteTokens` emite/valida tokens de acceso de corta duración ligados a `deviceId`, identidad de peer y autorización; `connection.authenticate` y `connection.refresh` renuevan; tras expiración offline, la misma clave aprobada puede autenticar la misma generación habilitada. Una clave/generación revocada no puede refrescarse ni reactivarse sola.
- **Identidad del Desktop:** fichero Ed25519 sellado con `safeStorage` (o 0600 sin keyring en Linux `basic_text`); recuperación con profile lock, `identityFiles.ts` y journal de reset atómico; un reset revoca grants Noise y requiere volver a emparejar teléfonos.
- **Almacenamiento de pares:** tabla `api_gateway_paired_device` (`ApiGatewayPairedDeviceService`); el estado de conexión runtime no se persiste; los recibos de comandos (`RemoteCommandService`) sí, atados a dispositivo+grant+commandId.

### 8.4 Catálogo RPC y métodos de agente

`RemoteConnection.ts` registra los métodos de conexión, pairing y configuración; `agentHandlers.ts` registra todos los `agent.*`; los handlers de tareas se derivan de `TaskMethod`:

| Grupo | Métodos |
|---|---|
| **Conexión** | `connection.hello` (confirma la versión ofrecida por Noise y anuncia capacidades), `connection.authenticate`, `connection.refresh`, `connection.endpoints`, `connection.ping` |
| **Pairing** | `pairing.claim`, `pairing.get` |
| **Configuración** | `configuration.export.prepare`, `configuration.export.read` (páginas de hasta `maxBytes`, `exportId` con expiración y SHA-256; incluye credenciales solo si el grant `configuration` está aprobado) |
| **Catálogos** | `agent.agents.list`, `agent.avatars.read`, `agent.models.list`, `agent.workspaces.list` |
| **Sesiones** | `agent.sessions.list`, `agent.sessions.get`, `agent.sessions.create` (idempotente con `commandId`; admite `model` seleccionado y sistema/workspace explícito), `agent.sessions.subscribe`, `agent.checkpoints.read`, `agent.subscriptions.activate`, `agent.subscriptions.ack`, `agent.subscriptions.close` |
| **Mensajes/partes/contenido** | `agent.messages.list` (soporta `partsMode: 'paged'`), `agent.parts.list`, `agent.content.read` (páginas revision-bound), `agent.messages.send`, `agent.executions.cancel` |
| **Interacciones** | `agent.interactions.list`, `agent.interactions.get`, `agent.interactions.respond` (formularios declarativos y respuestas legacy, con verificación de revisión/ejecución/digest) |
| **Archivos/adjuntos** | `agent.attachments.present`, `agent.uploads.prepare`, `agent.uploads.get`, `agent.uploads.resume`, `agent.uploads.complete`, `agent.uploads.cancel`; registros binarios DATA y notificación `agent.uploads.ack` |
| **Comandos/recibos** | `agent.commands.get` |
| **Tareas** | `agent.tasks.list`, `agent.tasks.get`, `agent.tasks.runs.list`, `agent.tasks.runs.get`, `agent.tasks.content.read` |

**Capacidades anunciadas en `connection.hello`** (`RemoteConnection.ts`): `protocolVersion`, `agentFailureVersion: 1`, `agentMessageSummariesVersion: 1`, `agentAvatarsVersion: 1`, `agentInteractionFormsVersion: 1`, `agentUploadsVersion: 1`, `agentUploadChecksum: 'sha256'`, `agentSessionModelSelection: true`, `agentAttachmentSelections: true`, `connectionEndpointsVersion: 1`, `connectionP2PVersion: 1` (si `canUpgrade`), `limits` (incluidos límites de upload) y `heartbeatMs`.

**Idempotencia y recuperación:**

- **Comandos:** `commandId` es la clave de idempotencia (`deviceId + grantId + commandId`, `remoteCommandService.admit/apply/settle`). El mismo cuerpo devuelve el recibo registrado; un cuerpo distinto devuelve `IDEMPOTENCY_CONFLICT`. Los recibos se conservan hasta eliminar el dispositivo; al llegar a 10.000 por dispositivo o 100.000 por Desktop se rechaza nueva admisión con `RESOURCE_EXHAUSTED` (los reintentos y consultas siguen funcionando). No se purgan por antigüedad para no repetir efectos.
- **Journal y replay:** `AgentJournal` (hub por sesión) convierte eventos del stream listener en eventos de protocolo, checkpoints y epoch; las suscripciones tienen `prepare`/`activate`/`ack`/`close` con crédito de bytes. Límites: 64 MiB de replay por Desktop, 8 MiB / 5 minutos por sesión, hasta 128 journals, evicción de journals idle a los 5 minutos; un cursor evicto se recupera por checkpoint.
- **Subidas:** 1 GiB por archivo, 2 GiB por mensaje, 8 archivos, bloques de 1 MiB, 2 bloques en vuelo, staging con expiración de 24 h idle / 7 días total, reservas de 4 GiB por dispositivo y 8 GiB globales. `committedOffset` durable + `writerEpoch` + `resume` idempotente; el SHA-256 completo se calcula en Desktop antes de publicar la referencia gestionada; el modo opcional `agentUploadChecksum: sha256` verifica el hash del origen.

### 8.5 Transferencia de archivos

- **Mobile → Desktop:** subidas reanudables vía `agent.uploads.*` + `FileIntakeService` (`feature.files.intakes`), con checkpoints atómicos, truncado de colas no confirmadas y fencing por writer epoch; los archivos verificados entran en `FileManager` antes del envío y las referencias de mensaje los retienen tras la admisión. Límites en 8.4.
- **Desktop → Mobile:** lectura de contenido por páginas mediante `agent.content.read` (referencias revision-bound y digest completo), miniaturas de imágenes y documentos bajo demanda; **no** hay descarga arbitraria de archivos ni acceso libre al filesystem. Las páginas requieren identidad de sesión/mensaje/revisión, nunca rutas o entry IDs elegidos por el cliente.
- **Tooling del agente:** las herramientas de agente usan la misma ruta gestionada e identidad de archivo; el envío no crea copia en workspace ni una segunda entrada.

---

### 8.6 Discovery y endpoints

- **Desktop (`RemoteAdvertisement.ts`):** publica `_cherry-remote._tcp` con `bonjour-service` (parche propio que añade allowlist de direcciones a la generación de registros); el SRV usa el puerto real del Gateway y solo publica direcciones IPv4/IPv6 no link-local que los listeners puedan atender; el TXT expone únicamente versión de descubrimiento y huella de identidad (nunca secretos de invitación, grants, relay tickets, sesiones ni configuración de proveedores). Se refresca al cambiar interfaces/puerto o al despertar; se retira al apagar. La publicación exige listener listo + acceso remoto directo habilitado + descubrimiento habilitado; el fallo de descubrimiento no detiene el HTTP normal del Gateway.
- **Endpoints directos y configuración:** el Gateway escucha en `feature.api_gateway.port` (por defecto `23333`); `feature.remote_access.advertised_endpoint` permite indicar hostname/IP, puerto y `ws`/`wss` manuales (VPN, dominio, proxy inverso). `connection.endpoints` devuelve hasta 32 endpoints directos + `relay: {origin, targetId} | null`; QR v3/v4 transportan endpoints y Relay; los endpoints externos no se publican como SRV locales.
- **Mobile (`modules/remote-discovery`, `DesktopEndpointResolver.ts`):** descubrimiento con APIs nativas (Swift `NetService`/`NWPathMonitor`; Kotlin `NsdManager`/`ConnectivityManager`), agregación de candidatos en memoria (configurados hasta 8, descubrimiento/QR hasta 16), presupuesto de ronda 15 s, socket 4 s, handshake/autorización 6 s; los candidatos descubiertos y los QR son efímeros, los configurados por el usuario persisten. El cambio de red cancela dials antiguos pero no desconecta conexiones sanas; una IP ocupada por otro dispositivo no invalida el pairing (`UnexpectedPeerError` corregido).

### 8.7 Relay y P2P

- **Relay saliente (Desktop):** `relayConnection.ts` mantiene un listener WSS hacia `wss://<origin>/v1/relay` (subprotocolo de acceso si hay grant), con backoff 1 s → 30 s, ping/pong cada 30 s y límite de payload de control 4096 bytes. `targetId = sha256(targetKeyDomain + hostKey)`; `hostKey` se deriva con HKDF-SHA256 de la identidad del Desktop y el origin canónico (`relayHostKey.ts`). El relay reenvía bytes cifrados de Noise; `RemoteAccessService` recibe los `MessageStream` directos y de Relay por el mismo camino de Noise, pairing y grants. Configuración Relay por defecto **desactivada**.
- **Relay oficial vs. autoalojado:** `OfficialRelayAccessService.ts` y `relayAdmission.ts` exigen un grant de acceso de Cherry Cloud por cada upgrade de socket oficial (`cloud.cherryai.com[.cn]` / `POST /api/v1/relay/grants`, firmado con la sesión de producto; errores `relay-sign-in-required`/`relay-entitlement-required`). El Relay autoalojado usa el origin configurado y no requiere sesión Cloud. Un grant caducado no corta sockets ya admitidos. El Relay no ejecuta agentes ni valida tokens de negocio.
- **P2P (negociado dentro del Relay):** si ambas partes anuncian `connectionP2PVersion: 1`, el móvil envía `p2p.offer` y `p2p.exchange` (SDP/ICE) por el canal Noise del Relay; ambos extremos usan STUN (`stun:stun.cloudflare.com:3478` por defecto, configurable con `CHERRY_REMOTE_P2P_STUN`/`EXPO_PUBLIC_CHERRY_REMOTE_P2P_STUN`; cadena vacía lo desactiva). Al abrir el DataChannel se realiza un **nuevo** handshake Noise + autorización de dispositivo y se confirma con `p2p.commit`; después se libera el stream Relay y el tráfico va por P2P. Límites: 3 s de intento P2P y 15 s de presupuesto total; si falla antes de `commit` se continúa por Relay; una identidad/autorización incorrecta o resultado incierto termina la ronda.
- **Implementación por extremo:** Desktop usa `node-datachannel/polyfill` (`RTCDataChannel`/`RTCPeerConnection`) en `p2pConnection.ts`; Mobile usa `react-native-webrtc` 155.0.1 (`p2pConnection.ts`), `modules/relay-socket` (WSS nativo, 65.560 B/mensaje, cola de 1 MiB/1024, timeouts 15 s) y `relay-client` 0.1.0.

### 8.8 Implementación remota en Mobile

- **Conexiones:** `src/backend/services/desktopConnections/`:
  - `DesktopConnectionManager.ts`: pool de conexiones, leases por dominio, AppState, reconexión (ronda 15 s), selección de ruta directa/Relay/P2P, revocación y limpieza.
  - `DesktopConnectionRuntime.ts`: `pair`/`remove`, export/preview/import de proveedores.
  - `DesktopSession.ts`: Noise, `connection.hello`, JSON-RPC, heartbeat y refresh de tokens.
  - `DesktopEndpointResolver.ts`: candidatos configured/synced/QR/DNS-SD (`directEndpointSchema`, `remoteDiscoveryTxtSchema`).
  - `DesktopDiscovery.ts`, `deviceIdentity.ts` (SecureStore `remote-device-identity`), `remoteCrypto.ts`, `remoteSocket.ts` (import dinámico de `remote-transport`), `relayConnection.ts`, `relaySocket.ts` (`NativeRelayWebSocket`), `p2pConnection.ts` (`openP2pDataChannel`, STUN).
- **Agente remoto:** `src/backend/services/remoteAgent/`: `RemoteAgentRuntime.ts`, `RemoteAgentScope.ts`, `SessionSync.ts` (checkpoints/cursor/replay), `RemoteAgentActions.ts` + `RemoteAgentCommandJournal` (MMKV `cherry-remote-agent-commands`, idempotencia por `commandId`, `agent.commands.get`), `RemoteSessionReadCache.ts` (32 MiB, 1 MiB/entrada, 10 sesiones, 5 min, solo memoria), `RemoteTaskCatalog.ts`, `RemoteReadCoordinator.ts`, `RemoteAttachmentDrafts.ts`, `remoteUploads.ts`/`remoteDownloads.ts`, `remoteContent.ts`, `remotePresentation.ts`.
- **Flujos:** QR v2/v3/v4 → `pairing.claim` → código de 6 dígitos → polling `pairing.get`; grants `configuration`/`agent`; importación de proveedores por `configuration.export.prepare/read` (páginas de 24 KiB + SHA-256); suscripción de sesión `agent.sessions.subscribe` sin cursor → checkpoint → `agent.subscriptions.activate`; comandos con journal; interacciones/formularios con `agent.interactions.respond/get`; listado de modelos/workspaces.
- **Persistencia:** tabla `desktop_connection` (migraciones `0001_hot_cammi`, `0002_orange_thunderbolt_ross`, `0014_desktop_connection_alias`, `0021_desktop_connection_relay`); el estado remoto **nunca** se guarda en SQLite; los endpoints configurados sí. `officialRelayGrant.ts` mapea `cherry-studio-relay.cherryai.com[.cn]` → `cloud.cherryai.com[.cn]` y solicita grants firmados con la sesión Cloud.
- **UI:** `src/frontend/appShell/devicePairing/` (`DesktopPairingProvider`), rutas `devices/{index,scan,pair,[connectionId]}`, `(chat)/remote.tsx`, `scheduled-tasks/[connectionId]`, `settings/device-connections/*`, `settings/provider/desktop-sync`, `onboarding/device-connections/*`; `appShell/conversation` con fuente remota; `features/remoteTask`.

### 8.9 Evaluación de reutilización para CHATSY Mobile ↔ CHATSY Desktop

**Veredicto: reutilización alta y directa.** Es la vía canónica para la comunicación Desktop-Mobile; no debe construirse un segundo stack.

- **Qué se reutiliza tal cual:** `remote-protocol` (esquemas, DTOs, reducer, métodos, checkpoints), `remote-transport` (Noise XX + JSON-RPC + framing de uploads), `relay-client`/`relay-protocol`, pairing/grants/tokens, descubrimiento DNS-SD, Relay y P2P, exportación de configuración de proveedores, gestión remota de sesiones de agente (crear, enviar, aprobar/responder, cancelar, historial, tareas), subida reanudable de archivos y lectura de contenido por páginas.
- **Trabajo necesario antes de considerarlo operativo para CHATSY:**
  1. **Alinear versiones:** subir Mobile a `remote-protocol` `0.14.1` y `remote-transport` `0.3.2` (o versiones compatibles acordadas), ejecutar tests de conformidad y pruebas de interoperabilidad con paquetes empaquetados reales (`docs/dev/references/ai/remote-agent-testing.md`), no solo con el código local.
  2. **Validar capacidades nuevas:** `agentUploadChecksum: sha256`, `agentMessageSummariesVersion`, formularios declarativos, `agentSessionModelSelection`, tareas remotas (`agent.tasks.*`) y local agent avatars; confirmar que el cliente Mobile 0.13.0 las negocia correctamente o las degrada.
  3. **Aceptación física:** pairing QR v4, Relay oficial y autoalojado, P2P con WebRTC en Android/iOS, reconexión tras cambio de red, suspensión de app, expiración/revocación de tokens, conflicto de `commandId` y recuperación de checkpoint. La documentación reconoce que la aceptación cross-device de Relay/P2P y ejecución remota de agente está pendiente.
  4. **Relay propio o grant oficial:** para CHATSY, decidir si se usa el Relay oficial de Cherry Cloud (dependencia de cuenta/suscripción Cherry) o se despliega un Relay autoalojado compatible con `relay-protocol`; esto afecta a `OfficialRelayAccessService` y a la configuración de `relayOrigin`.
  5. **Seguridad y aislamiento:** revisar que el ingreso remoto solo exponga `/v1/remote/connect` (no rutas `/v1/*`/MCP), que los grants `configuration`/`agent` sean independientes, y que el backup/restore revoque credenciales restauradas antes de reabrir el ingreso.
- **Limitaciones actuales a tener presentes:** el estado remoto no se persiste en SQLite (por diseño, solo pares y endpoints configurados); el pairing Desktop acepta una única invitación/claim a la vez; no hay descarga genérica de archivos Desktop→Mobile (solo contenido referenciado); el Relay es reenvío de bytes y no ejecuta agentes; la aceptación real de slices 1–3 de Mobile está pendiente según `docs/references/remote-access/README.md`.

### 8.10 Estado de los protocolos remotos

| Área | Estado | Evidencia |
|---|---|---|
| `remote-protocol` / `remote-transport` publicados y versionados | ✅ Implementado | `packages/remote-protocol` (0.14.1), `packages/remote-transport` (0.3.2) |
| Pairing QR v2/v3/v4, grants, tokens, revocación | ✅ Implementado | `RemotePairing.ts`, `RemoteTokens.ts`, `ApiGatewayPairedDeviceService.ts`, `remote-protocol/src/pairing.ts` |
| Descubrimiento DNS-SD Desktop y Mobile | ✅ Implementado; aceptación física pendiente | `RemoteAdvertisement.ts`, `modules/remote-discovery`, `DesktopDiscovery.ts` |
| Relay oficial y autoalojado | 🧪 Implementado en código; aceptación cross-device pendiente | `relayConnection.ts`, `OfficialRelayAccessService.ts`, `modules/relay-socket` |
| P2P (negociación + Noise + commit) | 🧪 Implementado en código; requiere WebRTC nativo y validación en dispositivos/redes | `p2pConnection.ts` (Desktop y Mobile), `remote-transport/src/p2p.ts` |
| RPC de agente (sesiones, mensajes, interacciones, tareas) | ✅ Implementado | `agentHandlers.ts`, `agentJournal.ts`, `agentSubscriptions.ts`, `agentTaskQueries.ts` |
| Uploads reanudables y verificación SHA-256 | ✅ Implementado en Desktop; Mobile debe alinear versión y aceptar | `RemoteUploads.ts`, `FileIntakeService.ts`, `remote-protocol` README |
| Transferencia Desktop→Mobile de archivos genérica | ⏳ No existe (solo contenido referenciado) | `agent.content.read`, `remoteUploads/remoteDownloads` |
| Acceso remoto Mobile (slices 1–3) | 🧪 En fuente; aceptación iOS/Android/agente remoto pendiente | `docs/references/remote-access/README.md` |
| Compatibilidad de versiones Desktop/Mobile | ⚠️ Desalineada (0.13.0 vs 0.14.1; 0.3.0 vs 0.3.2) | `package.json` de ambos repos |

---

## 9. Sistemas de actualización y sincronización con upstream

### 9.1 Actualizaciones en Desktop

- **Motor:** `electron-updater@6.7.0` + `builder-util-runtime@9.7.0`, con parche propio `patches/electron-updater-npm-6.7.0-47b11bb0d4.patch` que añade:
  - `ElectronHttpExecutor` (usa la red de Electron/proxy);
  - `MacUpdater.dispose()` y limpieza de listeners/servidor;
  - **`PortableUpdater`** (`out/PortableUpdater.js`, `out/portableInstallScript.js`): reemplazo del `.exe` portable con PowerShell, verificación SHA-512 + Authenticode contra el publisher actual, lock `.update-lock`, rollback `previous` y follow-up con `version.log`/`prerequisiteVersion`;
  - soporte de downgrade en `RpmUpdater` (`--oldpackage`/`dnf downgrade`) y eliminación del query `noCache`.
- **Servicio:** `src/main/services/AppUpdaterService.ts` (`@Injectable('AppUpdaterService')`, `Phase.WhenReady`, depende de `WindowManager`, `SchedulerService`, `NotificationService`):
  - `onInit()`: logger, `forceDevUpdateConfig = !app.isPackaged` (dev usa `dev-app-update.yml` → `http://127.0.0.1:3378`), `autoDownload` según preferencia `app.dist.auto_update.enabled` (default `true`), `autoInstallOnAppQuit = false`, `NsisUpdater.installDirectory = app.install` en Windows, reacción a `app.dist.test_plan.enabled`/`channel`, limpieza del schedule `AUTO_UPDATE_SCHEDULE_ID`.
  - `onAllReady()`: desactiva `autoDownload` en shutdown (`PowerService.registerShutdownHandler`); no programa checks si `!app.isPackaged` o si es portable (`PORTABLE_EXECUTABLE_DIR`); si aplica, `scheduleNextUpdateCheck(5s)`.
  - Programación: `CHECK_INTERVAL_MS = 4h`, `CHECK_JITTER_RATIO = 0.15`, `INITIAL_CHECK_DELAY_MS = 5s`, `CHECK_RETRY_POLICY` 5→60 min; el schedule solo corre si `app.dist.auto_update.enabled`.
  - Check (`performUpdateCheck`): canal `test_plan ? rc/beta : latest`; región `cn|global` desde `RegionService.getCountry()` (ipinfo → internetdata → ip2location; default `CN`, caché 10 min); cabeceras `User-Agent`, `Cache-Control: no-cache`, `Client-Id`, `App-Name: Cherry Studio`, `App-Version`, `OS`, **`X-Edition: global` fijo**, `X-Region`; `allowDowngrade = false`, `disableDifferentialDownload = false`; cualquier check descarga aunque `autoDownload` esté apagado (descarga fire-and-forget con `cancellationToken`).
  - Eventos e IPC: `app.updater.{error,available,not_available,download_progress,downloaded}` en `src/shared/ipc/schemas/app.ts`, handlers en `src/main/ipc/handlers/app.ts`; renderer `src/renderer/hooks/useAppUpdateState.ts`, `src/renderer/windows/main/hooks/useAppUpdateHandler.ts`, `src/renderer/components/UpdateDialogPopup.tsx`, `src/renderer/pages/settings/AboutSettings/AboutSettings.tsx`.
  - `quitAndInstall()`: `application.markQuitting()` + `autoUpdater.quitAndInstall(true, true)`.
  - Notas de versión: `ReleaseNotesUpdater extends AppUpdater` (rechaza descarga/instalación), `queryUpdateAvailability()`, `getLatestReleaseNotes()`, `getReleaseHistory()` (`RELEASE_HISTORY_URL = 'https://releases.cherry-ai.com/release-history.json'`, timeout 10 s, máx 1 MB), `getUpgradeReleaseNotes(target)`.
- **Feed y configuración de build:** `electron-builder.yml` → `publish: { provider: generic, url: https://releases.cherry-ai.com, useMultipleRangeRequest: false }`; `dev-app-update.yml` apunta a `http://127.0.0.1:3378`. `scripts/release/artifacts.js` espera `latest.yml` (Windows), `latest-mac.yml` (macOS fusionado) y `latest-linux.yml`/`latest-linux-arm64.yml`; `validate-release-artifacts.js` y `select-release-upload.js` validan manifiestos, hashes y tamaños.
- **Flujo de publicación (infraestructura CherryHQ):** `prepare-release.yml` (bump de versión en `main`, actualiza `package.json`, `electron-builder.yml`, `release-history.json`, `product-manifest.json`, crea `release/v<version>`) → CI `auto-release-build.yml`/`release.yml` (valida tag/rama, job `bundle` en Linux con `build:release`/`scripts/release/js-bundle.js` y caché COS, matriz `scripts/release/targets.js`: `windows` en runner self-hosted `windows-signing`, `mac` x64/arm64, `linux` x64/arm64) → subida directa a COS (`release-cos.py`, bucket `cherry-studio-1366585212`, prefijo `global/...`) → `finalize-build` (inventario, notas combinadas, draft de GitHub, validación) → `approve` (Environment `release`) → `publish` → `sync-to-gitcode` → `post-release.yml`.
- **Firma:** Windows `scripts/packaging/win-sign.js` (`signtool`, `CHERRY_CERT_PATH/KEY/CSP`, USB token en runner `windows-signing`, omite binarios de `node_modules` ya firmados, `verifyUpdateCodeSignature: false` en `electron-builder.yml`); macOS `mac-sign.js`, `afterSign: notarize.js` condicional a `APPLE_ID`/`APPLE_APP_SPECIFIC_PASSWORD`/`APPLE_TEAM_ID`, entitlements propios; Linux `external-app.node` compilado en Docker AlmaLinux 8 y validado GLIBC.
- **Puente legacy v1→v2:** `src/main/core/preboot/legacyUpgradeGate.ts`, `src/main/data/migration/{legacyUpgrade,legacyBridgeInstaller,legacyBridgeProvider,legacyBridgeTarget,legacyBridgeTargets.json}.ts`; descarga Cherry Studio `2.2.2` (y prerrequisito `1.9.12`) desde GitHub/GitCode con URLs y sha512 fijados; requiere `app.isPackaged`, data dir usable, no traducción ARM64 y `publisherName` en `app-update.yml` en Windows; usa las clases de `electron-updater` (incluido `PortableUpdater`).
- **Riesgos para un fork:**
  - Feed y `RELEASE_HISTORY_URL` fijados en build; el cliente no sobrescribe la URL en runtime (`docs/dev/contrib/app-upgrade.md`). Un fork debe publicar sus propios manifiestos `latest*.yml` + `release-history.json` o cambiar código/config y rehacer `app-update.yml`.
  - Identidad atada a CherryHQ: `appId com.kangfenmao.CherryStudio`, `productName: Cherry Studio`, `desktopName: CherryStudio.desktop`, protocolo `cherrystudio`, `nsis.guid` fijo, `APP_NAME` en `src/shared/utils/constants.ts`, `getApplicationId()` en `src/main/utils/appEdition.ts`. Cambiar el GUID o el publisher rompe upgrades in-place y la verificación del `PortableUpdater`/puente legacy.
  - URLs/servicios CherryHQ hardcodeados: `legacyUpgrade.ts`/`legacyBridgeTargets.json` (GitHub/GitCode CherryHQ), `scripts/linux-native/release.json` (`CherryHQ/cherry-studio-better-sqlite3`), `SHARED_ARTIFACTS` (`CherryHQ/mlx-node`, `CherryHQ/sherpa-onnx`, modelos `CherryHQ/Qwen3-*`, npm/npmmirror), `ProviderRegistryUpdaterService` (`raw.githubusercontent.com/CherryHQ/...` y `raw.gitcode.com/CherryHQ/...`), `mobileAppDownload.ts` (`api.github.com`/`api.gitcode.com` `CherryHQ/cherry-studio-app`), workflows con guardas `github.repository == 'CherryHQ/cherry-studio'`, secretos CherryAI/Cherry Cloud/Sentry/Feishu/GitCode/COS.
  - `verifyUpdateCodeSignature: false` en Windows; un fork con otro certificado debe revisar esta verificación y el publisher del `PortableUpdater`.
  - Edición/región: `X-Edition: 'global'` fijo, `RegionService` default `CN`; documentación menciona `X-Desktop-Update-Bridge: cn-macos` pero `getUpdateHeaders` no lo envía (deriva doc/código).

### 9.2 Actualizaciones en Mobile

- **OTA (EAS Update / `expo-updates`):** `app.json` con `updates.url` del proyecto EAS `80096eaf-3ad0-4b87-a466-15f04da1bacc`, `checkAutomatically: ON_LOAD`, `fallbackToCacheTimeout: 0`, `enableBsdiffPatchSupport: true`, `runtimeVersion.policy: fingerprint` y `fingerprint.config.js` (ignora AnyDoc/.bin/ssh cache). Canales por perfil (`eas.json`): `preview`, `production-apk`, `production-google-play`, `production-domestic-stores`, `production-ios`, `test-*`. Publicación: `.github/workflows/ota-update.yml` + `scripts/publishUpdate.ts` (`TARGETS`, `assertReceivingBuilds` contra `eas build:list --status finished --runtime-version`, `assertPublishedRuntime`, `uploadSourceMaps` con `sentry-expo-upload-sourcemaps`; bloqueo fuera de GitHub Actions). Sin rollout gradual ni rollback automático; se corrige publicando otra. `EAS_UPDATE_EXPERIMENTAL_UPLOAD_EMBEDDED_BUNDLE=1` no habilitado.
- **Actualizador de paquete instalado:** `src/backend/services/appUpdate/`: `createAppUpdateModule.ts` (canal desde `expo-updates` embebido vía `runningUpdate.ts`, cooldown 15 min por fuente, `force`), `apkRelease.ts` (GitCode CN / GitHub global, `SHA256SUMS`, canal estable), `appStoreRelease.ts` (lookup Apple por storefront/StoreKit), `nativeDomesticStoreRelease.ts` (HONOR/Xiaomi/vivo SDK, OPPO GitCode), `createApkDownload.ts` (stream nativo a `cache/app-updates/pending.apk` → `update.apk`, SHA-256 con `@preeternal/react-native-file-hash`, 30 min/1 GiB, una transferencia), `minimumSupportedVersion.ts` (`mobile.minSupportedVersion`), `releaseNotes.ts`, `appUpdateChannel.ts`, `modules/app-update` (`getStorefrontCountry`, `getDomesticStore`, `checkDomesticStoreUpdate`, `openDomesticStore`, `checkPlayUpdate`, `isApkInstallationEnabled`, `canInstallPackages`, `installApk` con validación de paquete/firmas/build y FileProvider privado). Build-time: `scripts/withAppUpdates.js` (propiedad Gradle `cherry.appUpdate.domesticStoresEnabled`, permiso `REQUEST_INSTALL_PACKAGES`, meta `expom.modules.appupdate.APK_UPDATES_ENABLED`), `APK_UPDATES_ENABLED`/`DOMESTIC_STORES_ENABLED`/`REPORTING_ENABLED` por perfil. Frontend: `src/frontend/appShell/appUpdate/` (`AppUpdateProvider`, `AppUpdateDialog`, `requiredUpdate`, `useAppUpdateEntry`, `appUpdateQueries`).
- **Riesgos para un fork:** proyecto EAS y canales Cherry; `updates.url` propio en `app.json`; bundle IDs `com.cherryai.cherrystudio-app` / `com.cherryai.cherrystudio_app` y schemes `cherrystudio`; releases APK en GitHub/GitCode `CherryHQ/cherry-studio-app`; claves de firma Android/iOS propias; las builds nativas de tiendas domésticas están “Disabled” en el workflow de tag (`docs/guides/cloud-releases.md`) y requieren compilación nativa/R8 y aceptación separadas; `runtimeVersion` por fingerprint obliga a coordinar cambios nativos con canales OTA.

### 9.3 Estrategia de sincronización con upstream y resolución de conflictos

**Situación de partida:** ambos forks están exactamente en `upstream/main` (0/0) en la rama `chatsy-development`; `origin/main` también coincide. No hay trabajo propio que preservar todavía, lo que permite fijar el proceso desde el inicio.

**Modelo de ramas propuesto (sobre los forks autorizados):**

| Rama | Propósito | Reglas |
|---|---|---|
| `main` | Espejo de `upstream/main` | Solo fast-forward desde `upstream/main`; prohibido commitear trabajo CHATSY aquí. Sirve de línea base limpia y de referencia para merges. |
| `chatsy-development` | Integración CHATSY (rama actual) | Recibe merges de `main` y PRs de features CHATSY; es la rama de trabajo principal. |
| `feature/chatsy-<scope>` / `fix/chatsy-<scope>` | Trabajo acotado | Salen de `chatsy-development`; PR hacia `chatsy-development`. |
| `release/chatsy-v<semver>` | Congelación y publicación | Creada desde `chatsy-development` tras aprobación; solo hotfixes revisados. |
| `sync/upstream-<YYYYMMDD>` (tag) | Marca de sincronización | Tag anotado en cada merge de upstream para trazabilidad y rollback. |

**Flujo de sincronización:**

1. Programar (o ejecutar manualmente) `git fetch upstream --prune` y `git fetch origin --prune` en ambos repositorios; comprobar que no se pisan cambios locales (`git status` limpio).
2. Avanzar `main` por fast-forward: `git checkout main && git merge --ff-only upstream/main` (si `origin/main` va retrasado, `git push origin main` solo con autorización).
3. Integrar en la rama de desarrollo: `git checkout chatsy-development && git merge --no-ff main` con mensaje `merge: sync upstream/main <fecha/commit>`. **Usar merge, no rebase**, sobre ramas compartidas/publicadas.
4. Resolver conflictos con reglas explícitas (abajo), ejecutar validaciones (`pnpm check:all`/`pnpm test` en Desktop; `pnpm check:full`/`pnpm test` en Mobile) y crear el tag `sync/upstream-<fecha>`.
5. Abrir PR/registro de sincronización con el listado de conflictos y decisiones; nunca forzar push ni reescribir historia compartida.
6. Para paquetes compartidos (`remote-protocol`, `remote-transport`, `provider-registry`, `ai-core`, `ai-sdk-provider`, `web-search`, etc.), actualizar versiones en Mobile solo tras publicar/empaquetar y verificar; mantener una matriz de compatibilidad Desktop↔Mobile.

**Reglas de resolución de conflictos:**

- **Preferir upstream** en código núcleo no modificado por CHATSY (Electron main, renderer, DB, providers upstream, migraciones upstream). No “adoptar” cambios propios accidentales en esas zonas.
- **Isolar el código CHATSY** en nuevos directorios/paquetes (`chatsy/…`, `packages/chatsy-*`) y en puntos de extensión existentes: registro de proveedores (`provider-registry` + extensión `ProviderExtension`), registro de agentes (`AGENT_TYPES` + descriptor + driver + `registerDrivers.ts`), plugin SDK/hooks, MCP, rutas del Unified Gateway, Skills, canales. Cuanto menor sea la edición de archivos upstream, menor el conflicto.
- **Parches mínimos y trazables:** si hay que tocar un archivo upstream, mantener el cambio pequeño, aislado y documentado en un registro de cambios CHATSY (`CHATSY_CHANGES.md` o equivalente) con motivo y commit; cuando sea posible, usar `patches/chatsy/*.patch` y un test que falle si el parche deja de aplicar.
- **Migraciones:** solo append (nunca reescribir/renumerar las 62 migraciones Desktop ni las 28 Mobile); las tablas/columnas CHATSY se añaden en migraciones nuevas al final, con tests de upgrade desde una DB upstream y de restore.
- **Dependencias:** no cambiar versiones de dependencias upstream sin justificación; si se actualiza un paquete compartido, usar changesets y coordinar Desktop/Mobile.
- **Conflictos en archivos de identidad/build:** `ELECTRON_BUILDER`/`electron-builder.yml`, `package.json`, `app.json`, `app.config.ts`, `eas.json`, `workflows`: mantener los valores upstream en `main` y aplicar la capa CHATSY en un perfil/build separado o en archivos de configuración propios; revisar siempre a mano.
- **Conflictos en documentación:** conservar docs upstream y añadir docs CHATSY en `docs/chatsy/` para no mezclar gobernanza.
- **Herramientas:** activar `git rerere` en ambos clones para reutilizar resoluciones; usar `git log --merge`/`git diff` para revisar; ejecutar tests de ambas plataformas; si un conflicto es dudoso, dejar el archivo en estado upstream y abrir tarea de re-aplicación, nunca perder funcionalidad.
- **CI de sincronización:** workflow `upstream-sync` (Desktop y Mobile) que haga fetch, intente el merge en una rama temporal, ejecute typecheck/lint/tests/build y abra PR de sincronización o informe de conflictos. Añadir `CODEOWNERS` para zonas CHATSY y upstream.

**Aislamiento de actualizaciones e identidad (tarea de Fase 1):**

- Introducir un perfil de build CHATSY que cambie `appId`, `productName`, `desktopName`, protocolo (`chatsy://` con alias `cherrystudio://` si se decide compatibilidad), `nsis.guid` (solo si se acepta ruptura de upgrade desde Cherry), feed de actualización propio, `RELEASE_HISTORY_URL`, firma Windows/macOS y certificados, sin tocar los valores upstream usados por builds Cherry.
- Para Mobile: proyecto EAS/canales propios, `updates.url`, bundle IDs/schemes, firma Android/iOS y feeds de APK propios; conservar `cherrystudio` como alias de deep link si se requiere compatibilidad con integraciones existentes.
- Publicar en un canal CHATSY separado y documentar la política AGPL (fuente disponible para usuarios de red).
- **No** reutilizar las URLs de descarga de CherryHQ para artefactos propios (`mobileAppDownload`, `legacyBridgeTargets`, `SHARED_ARTIFACTS`, `ProviderRegistryUpdater`), salvo decisión explícita de seguir consumiendo catálogo upstream mientras se mantiene compatibilidad.

### 9.4 Estado de actualizaciones y sincronización

| Área | Estado | Evidencia |
|---|---|---|
| Updater Desktop electron-updater + patched PortableUpdater | ✅ Implementado | `src/main/services/AppUpdaterService.ts`, `patches/electron-updater-npm-6.7.0-47b11bb0d4.patch` |
| Feed propio / firma / identidad CHATSY | ⏳ Pendiente de diseño y aprobación | `electron-builder.yml`, `dev-app-update.yml`, `docs/dev/contrib/app-upgrade.md` |
| Puente legacy v1→v2 | ✅ Implementado (atado a CherryHQ) | `src/main/data/migration/legacyBridge*.ts` |
| Release pipeline Desktop | ✅ Implementado (infra CherryHQ) | `.github/workflows/release.yml`, `scripts/release/` |
| OTA Mobile EAS + actualizador nativo (APK/stores) | ✅ Implementado; tiendas domésticas deshabilitadas en tag | `app.json`, `src/backend/services/appUpdate/`, `modules/app-update` |
| Estrategia de sincronización con upstream | ⏳ Propuesta en este documento; requiere aprobación e implementación de CI/ramas | Sección 9.3 |
| Aislamiento de marca/identidad | ⏳ Pendiente | `package.json`, `appId`, `app.json`, `src/main/utils/appEdition.ts` |

---

## 10. Dependencias y requisitos multiplataforma

### 10.1 Asignación de plataformas

| Objetivo | Repositorio / producto | Estado de targets |
|---|---|---|
| **Windows** | Desktop | `build:win` → NSIS (`x64` + `arm64`) y portable; `build:win:x64`, `build:win:arm64`. |
| **Linux** | Desktop | `build:linux` → AppImage, deb, rpm (`x64` + `arm64`); `build:linux:x64`, `build:linux:arm64`. |
| **Android** | Mobile | `eas.json` perfiles `production-apk`, `production-google-play`, `production-domestic-stores`; `minSdk 26`, `compileSdk 37`, `targetSdk 36`. |
| **macOS** (no objetivo declarado, pero soportado upstream) | Desktop | `dmg` + `zip` x64/arm64. |
| **iOS** (no objetivo declarado, pero soportado upstream) | Mobile | deployment target `17.0`; perfiles EAS `production-ios`. |

No existe target Android en Desktop ni target Windows/Linux en Mobile. La arquitectura original de cada producto se conserva; la conexión entre ambos se hace por el protocolo remoto (Sección 8).

### 10.2 Requisitos de Desktop

- **Toolchain:** Node `>=26.15.0 <27` (`.node-version`/`.nvmrc`: `26.15.0`), pnpm `12.6.0` (Corepack), Electron `45.2.2` (ABI 150), `electron-builder@26.15.6` (parche `app-builder-lib@26.15.6.patch`), `@electron/rebuild`, `node-gyp@12.4.0`, `node-addon-api@8.5.0`, Vite 8 / electron-vite 6, TypeScript 5.9 + TS 7 RC (`tsrs`).
- **Comandos:** `pnpm dev` (build de runtimes, system-speech, rebuild Electron, descarga de binarios, utility processes, electron-vite), `pnpm build`, `pnpm build:win|linux|mac[:x64|:arm64]`, `pnpm build:unpack`, `pnpm test`, `pnpm check:all`, `pnpm packages:build`, `pnpm build:agent-runtimes`.
- **Build Linux:** requiere Docker (para compilar `external-app.node` en AlmaLinux 8 y `node-pty` en `node:24-bullseye` por arch) y QEMU para arm64; instala `rpm libglib2.0-dev libgdk-pixbuf-2.0-dev libevdev-dev libxtst-dev libx11-dev libxfixes-dev libwayland-dev`; `better-sqlite3` se descarga precompilado (no se compila); targets glibc (musl no se publica).
- **Build Windows:** NSIS/portable; firma con `signtool` en runner self-hosted `windows-signing` (USB token); MinGit 2.54.0; helper SAPI solo `x64`; `node-pty`/`registry-js`/shutdown-handler específicos de Windows.
- **Build macOS:** Xcode 26+, paquetes nativos Swift; `notarize.js` condicional con credenciales Apple; `MLX` solo arm64 con macOS ≥ 26.2.
- **Descargas en runtime:** `scripts/download-binaries.js` (mise `2026.7.14`, bun `1.4.4`, uv `0.13.6`, rg `14.1.1`, MinGit `2.54.0` en Windows) con sha256 por asset y estructura `resources/binaries/<platform-key>`; `download:binaries` se ejecuta en `dev`.

### 10.3 Matriz de dependencias nativas en Desktop

| Dependencia | Plataformas | Obtención / empaquetado |
|---|---|---|
| `better-sqlite3@13.0.3` | win/mac/linux x64+arm64 | win/mac: `@electron/rebuild` desde fuente en `before-pack.js`; **Linux**: descarga `CherryHQ/cherry-studio-better-sqlite3` (tag/sha en `scripts/linux-native/release.json`, GLIBC ≤2.28, CXXABI/GLIBCXX verificados), sustituido en `after-pack.js`; excluye `build/deps/src` del paquete. |
| `sqlite-vec` (`@aiany/sqlite-vec@0.1.10-alpha.4.aiany.2`) | darwin/linux/win x64+arm64 | `optionalDependencies` por plataforma; `asarUnpack`; Windows `extraResources` copia `vec0.dll`; Linux x64 override a `sqlite-vec-linux-x64@0.1.9` (sin AVX/AVX2). |
| `node-pty@1.1.0` (parche) | mac/win prebuild; Linux compilado en Docker | `native/terminal-scope/prepareNodePty.cjs` prepara prebuilds o compila en `node:24-bullseye`; **en Linux el paquete final excluye node-pty** (usa PTY de MXC). `asarUnpack: node_modules/node-pty/**`. |
| `node-datachannel@0.33.7` | darwin/linux/win32 x64+arm64 (incluye paquete `android-arm64` listado, sin target Android) | `optionalDependencies`; `asarUnpack: @node-datachannel/*/**`. Usado por P2P en Desktop. |
| `onnxruntime-node@1.25.1` (parche) | darwin-arm64, linux x64/arm64, win x64/arm64 (sin darwin-x64) | **No se empaqueta**: se descarga en runtime como shared artifact (`SHARED_ARTIFACTS`, tarball npm/npmmirror con sha256); `patches/onnxruntime-node@1.25.1.patch` usa `CHERRY_ONNXRUNTIME_BINDING_PATH`. |
| `sherpa-onnx-node@2.0.3` (parche) | darwin arm64/x64, linux arm64/x64, win32 x64/arm64 | JS empaquetado; binarios por plataforma descargados en runtime (`SHARED_ARTIFACTS`, npm y release `CherryHQ/sherpa-onnx` para win-arm64); patch `CHERRY_SHERPA_ONNX_BINDING_PATH`. |
| `@cherrystudio/mlx-asr`, `@cherrystudio/mlx-tts` (github `CherryHQ/mlx-node`) | solo macOS arm64 | Runtime descargado aparte (`mlx-node`, macOS ≥ 26.2) y modelos Qwen3 ASR/TTS (~1–2 GB) desde GitHub/ModelScope. |
| `sharp@0.35.5` + `@img/sharp-*`/`libvips` | darwin/linux(gnu+musl)/win x64+arm64 | `optionalDependencies` filtradas por arquitectura/plataforma; `asarUnpack`; `assertPrebuiltPackages` valida presencia. |
| `@napi-rs/canvas@0.1.80` (+ optional deps 0.1.97) | todas | Validado en `before-pack.js`; usado para generar imágenes/avatares. |
| `@napi-rs/system-ocr@1.2.0` (parche) | solo darwin/win x64+arm64 | `optionalDependencies`; `asarUnpack`; patch propio. |
| `@node-rs/xxhash`, `@firecrawl/anydoc` | xxhash todas; anydoc sin win-arm64 | `optionalDependencies`; `asarUnpack`; anydoc excluido en win-arm64. |
| `node-screenshots@0.2.8` (+ paquetes por plataforma), `node-mac-permissions` | screenshots darwin/linux/win; mac-permissions solo darwin | `optionalDependencies`, `asarUnpack`, `platformOnlyPackages`. |
| `koffi@3.3.8` (+ `@koromix/koffi-*`) | win/mac/linux | `asarUnpack`; filtrado por plataforma/arquitectura. |
| `selection-hook@2.1.2` | win/mac/linux | Prebuilds filtrados; excluye `build/`, `node_modules`, `src` del paquete. |
| `registry-js@1.16.1`, `@paymoapp/electron-shutdown-handler@1.2.0` | solo Windows | Excluidos en no-win32; prebuild `win32-<arch>`. |
| `@microsoft/mxc-sdk` | multi-OS | `asarUnpack`; filtro `MXC_PLATFORM_BINARIES` (`dll/exe/tar`). |
| `@cursor/sdk@1.5.0` | darwin/linux/win32-x64 | Excluye `dist/{bundled,esm}`; `asarUnpack`; win-arm64 usa paquete `-win32-x64`. |
| `@anthropic-ai/claude-agent-sdk@0.3.350` | por plataforma | Excluido del asar; `ClaudeCodeBinaryService` descarga el binario Claude Code en runtime (`binaryManifest`, npm registry oficial/CN, reintentos/limpieza). |
| `tesseract.js@6.0.1` (parche) + `tesseract.js-core` | WASM multiplataforma | WASM empaquetado; `TesseractRuntimeService` usa `langPath` (`gitcode.com/beyondkmp/tessdata-best`) y caché en `{userData}/tesseract`; `asarUnpack` en mac para wasm. |
| `ppu-paddle-ocr@6.0.0` (parche) + OpenCV WASM | WASM + `onnxruntime-node` | `before-pack.stageOpenCv()` extrae `opencv.js`/`opencv.wasm` de `@techstark/opencv-js`; patch corrige execution providers; `asarUnpack` en mac. |
| `quickjs-wasi@3.6.2`, `@vscode/tree-sitter-wasm`, `font-list`, `@silvia-odwyer/photon-node` | WASM/JS | `photon-node` en `asarUnpack`; resto vía `files`. |
| Addons propios (`native/`) | | `native/system-speech` (Swift macOS arm64/x64; C++ SAPI Windows solo x64), `native/external-app` (N-API, Linux compilado en AlmaLinux 8, verificado ELF/GLIBC), `native/selection-panel` (macOS `.mm`), `native/terminal-scope` (C, supervisores por plataforma), Ghostty WASM (`scripts/terminal/buildGhostty.mjs`). |
| Runtime de Computer Use | por plataforma | `after-pack.js:installComputerUseRuntime` copia `@cherrystudio/computer-use-<platform>-<arch>/runtime` a `resources/computer-use`. |
| Pi ACP y `pi-acp` | bundle JS | `out/pi-acp/index.mjs` → `extraResources/pi-acp`; `@earendil-works/pi-coding-agent` como dependencia. |

### 10.4 Requisitos de Mobile

- **Toolchain:** Node `24.x` (`engines`), pnpm `12.2.1`, Expo SDK 58, React Native 0.88.1, `eas-cli@27.11.0`, Xcode + CocoaPods + fastlane (iOS), Android SDK/NDK + buildTools 37.0.0; **dev client obligatorio** (Expo Go no sirve).
- **Perfiles EAS:** `development` (dev client, APK debug arm64), `development-simulator`, `preview` (APK release arm64, iOS), `production` (autoIncrement, canal `production-apk` + `APK_UPDATES_ENABLED=true`, `assembleRelease`; iOS `production-ios`, archive), `production-google-play` (AAB), `production-domestic-stores`, `production-test`/`production-test-google-play`.
- **Comandos:** `pnpm dev`, `pnpm android`, `pnpm ios`, `pnpm prebuild`, `pnpm build:local` (`scripts/buildLocal.ts` → `eas build --local`), `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm check:full`, `pnpm verify:device` (`scripts/deviceVerify.ts`).
- **Configuración nativa:** `app.json` (scheme `cherrystudio`, bundle `com.cherryai.cherrystudio-app` / package `com.cherryai.cherrystudio_app`, experimentos `typedRoutes` + `reactCompiler`, 13 locales, iOS `NSAllowsArbitraryLoads`, `UIBackgroundModes` audio/processing, `NSBonjourServices _cherry-remote._tcp`, HealthKit + app groups, Android permisos y bloqueos, plugins de prebuild) y `app.config.ts` (variantes `.dev`/`.preview`, `expo-build-properties`, plugins `withAppUpdates`, `withAndroidReleaseOptimization`, `withDiagnostics`, `withCloudSigning`, `withAndroidBaselineProfile`, `withUuRemote`, etc.).
- **18 módulos nativos propios:** `app-update`, `backup-storage`, `cloud-signing`, `crash-reporting`, `device-location`, `diagnostics`, `health-access`, `image-drop-target`, `js-sandbox` (QuickJS), `liquid-material`, `local-network-access`, `pdf-text-extractor`, `relay-socket`, `remote-discovery`, `ssh` (libssh2 pinneado), `store-billing`, `system-integration` (Share Extension + app groups), `voice-input`.
- **Nativos de terceros relevantes:** `@siteed/sherpa-onnx.rn`, `react-native-webrtc`, `@shopify/react-native-skia`, `react-native-reanimated/worklets`, `react-native-nitro-modules`, `react-native-enriched-markdown`, `react-native-anydoc`, `@expo/ui`, `expo-widgets`, `expo-observe`/`expo-app-metrics` (Android buildFromSource), `@sentry/react-native`.
- **Almacenamiento/seguridad:** `expo-sqlite`, MMKV, `expo-secure-store`; `modules/cloud-signing` firma peticiones Cloud; secretos nativos `CHERRY_CLOUD_CLIENT_SECRET` / `CHERRYAI_CLIENT_SECRET` inyectados en build (Info.plist / strings Android con `tools:keep` para R8).
- **Builds de release:** tag `v<version>` → `release.yml` en runner self-hosted Mac Studio (`build-native`), upload a Google Play (`androidpublisher` v3) y App Store Connect (`altool`), staging GitHub/GitCode; OTA por `ota-update.yml`.

### 10.5 Componentes compartidos y adaptadores necesarios

| Componente | Dónde vive | Cómo se comparte | Adaptación necesaria |
|---|---|---|---|
| `remote-protocol`, `remote-transport`, `relay-client` | Desktop `packages/*`, publicado por changesets a npm | Mobile los consume como dependencias npm versionadas | Alinear versiones y validar en Metro/Expo; hoy desfasadas (0.13.0/0.3.0 vs 0.14.1/0.3.2) |
| `provider-registry` | `packages/provider-registry` (MIT) | npm (Mobile 0.10.4 vs Desktop 0.11.0) | Actualizar versiones y validar compatibilidad de catálogo |
| `ai-core`, `ai-sdk-provider`, `web-search` | `packages/*`, npm | npm (Mobile 2.6.4/0.1.15/0.9.1 vs Desktop 2.6.5/0.1.16/0.9.1) | Alinear y revisar APIs de runtime |
| `gen-ui-protocol` | `packages/gen-ui-protocol` (0.2.1) | No consta dependencia directa en Mobile; protocolo neutral reutilizable | Añadir paquete/versión si Mobile va a renderizar Gen UI |
| `design-tokens` / `ui` | Mobile `packages/design-tokens`, `packages/ui`; Desktop `packages/ui` | `design-tokens` sincroniza desde Desktop (`scripts/sync-desktop.ts`); `ui` son implementaciones distintas (React DOM vs RN) | Mantener contrato de tokens; no compartir componentes React DOM/RN |
| `file-preview` | Desktop `packages/file-preview` (0.5.9); Mobile embebe `@cherrystudio/file-preview` 0.5.8 en `packages/file-preview-webview` | npm/WebView | Versionar y probar paridad de render |
| `cherry-avatar` | Desktop workspace 0.1.0; Mobile npm 0.1.0 | npm | Compartido |
| `universal` / `ai-runtime` | Solo Mobile | Interno | No aplica a Desktop; `ai-runtime` no es el Agent Runtime |
| `plugin-sdk`, `sandbox`, `agent-runtime-*` | Solo Desktop | No consumidos por Mobile | Si se quiere reutilizar lógica pura (contratos/reducers), extraer paquetes neutrales; los adaptadores Electron/Node no aplican a RN |
| `mobile-skills` | Solo Mobile | Interno | Skills offline propias de Mobile |
| Lógica de negocio/DB | Desktop SQLite (better-sqlite3) vs Mobile SQLite (expo-sqlite) | No se comparte código de DB | Esquemas y migraciones divergen (62 vs 28); compartir solo DTOs/contratos |
| Criptografía/identidad | Desktop `safeStorage`/Ed25519; Mobile SecureStore/Quick Crypto | Contratos de protocolo sí; implementación no | Adaptador por plataforma (ya existe) |
| Updates | electron-updater vs expo-updates/app-update | No se comparte | Estrategia y feeds propios por producto |
| MCP stdio / plugins / Mini Apps / Gateway | Solo Desktop | No existe en Mobile | Mantener como capacidades específicas de Desktop; Mobile usa MCP HTTP y remote agent |

### 10.6 Riesgos y brechas multiplataforma

- **Linux:** `node-pty` se compila en Docker pero **no se empaqueta** (se usa PTY de MXC); `external-app.node` y `better-sqlite3` dependen de artefactos/imágenes concretas; `native/terminal-scope/README.md` admite que la compatibilidad runtime/artefacto Linux aún requiere verificación; `sqlite-vec` linux-x64 anclado a 0.1.9 por AVX; musl no se publica; el sandbox Linux depende de Bubblewrap/userns; el proxy de red del sandbox solo existe en macOS.
- **Windows:** ARM64 sin `system-speech` ni `@firecrawl/anydoc`; `@cursor/sdk` usa fallback x64 en ARM64; el sandbox nativo (ProcessContainer) requiere Windows 11 24H2+ y rechaza deny overrides; portables no tienen auto-update (salvo puente legacy); firma dependiente de certificado/USB token; `verifyUpdateCodeSignature: false`.
- **macOS (aunque no sea objetivo):** `darwin-x64` sin `onnxruntime-node` (embeddings/OCR `unsupported`); MLX solo arm64 y macOS ≥26.2; notarización solo con credenciales.
- **Android:** 18 módulos nativos propios + varios nativos de terceros; compilación nativa `app-update`/`domestic stores` deshabilitada en workflow de tag; `react-native-webrtc` parcheado; `expo-updates` por fingerprint obliga a coordinar cambios nativos; tiendas domésticas requieren R8/firma/aceptación; no verificado en este entorno (no hay Android SDK en la sesión).
- **iOS:** `buildReactNativeFromSource: true`, HealthKit/app groups/widgets/share extension, `NSAllowsArbitraryLoads`; el acceso remoto iOS está pendiente de aceptación según la documentación.
- **Build reproducible:** Windows/Linux usan runners y artefactos específicos (Docker, QEMU, runner `windows-signing`, caché de paquetes); la falta de esos entornos bloquea builds locales completos.
- **Version skew Desktop↔Mobile:** además de `remote-protocol`/`remote-transport`, difieren `provider-registry` (0.11.0 vs 0.10.4), `ai-core` (2.6.5 vs 2.6.4), `ai-sdk-provider` (0.1.16 vs 0.1.15), `file-preview` (0.5.9 vs 0.5.8) y Pi (1.7.0 vs 1.10.0).

### 10.7 Estado multiplataforma

| Plataforma / área | Estado | Evidencia |
|---|---|---|
| Windows Desktop (NSIS/portable, x64/arm64) | ✅ Configurado; ⚠️ deuda de firma/arm64 | `electron-builder.yml`, `scripts/packaging/` |
| Linux Desktop (AppImage/deb/rpm, x64/arm64) | ✅ Configurado; 🧪 requiere Docker/QEMU y verificación de runtime | `docs/dev/contrib/linux-packaging.md`, `native/terminal-scope/README.md` |
| Android Mobile (APK/AAB) | ✅ Configurado en EAS; 🧪 tiendas domésticas deshabilitadas; no verificado aquí | `eas.json`, `app.config.ts`, `docs/guides/cloud-releases.md` |
| iOS Mobile | ✅ Configurado upstream; 🧪 aceptación remota pendiente | `app.json`, `eas.json`, `docs/references/remote-access/README.md` |
| Paquetes compartidos por npm/changesets | ✅ Mecanismo operativo; ⚠️ versiones desalineadas | `scripts/release/`, `package.json` de ambos repos |
| Verificación Ubuntu (ROG Ally X) | ⏳ Pendiente | No disponible en esta sesión |

---

## 11. Componentes reutilizables

### 11.1 Mecanismo de compartición entre repositorios

- **Publicación npm por changesets:** los paquetes de Desktop `packages/*` se publican con `scripts/release/` + `.changeset/config.json` (`release-packages.yml`); Mobile los consume como dependencias npm con versión fijada. No hay import directo entre repositorios ni copia de código.
- **Versiones actuales (Desktop workspace → Mobile npm):**
  - `@cherrystudio/remote-protocol` 0.14.1 → 0.13.0
  - `@cherrystudio/remote-transport` 0.3.2 → 0.3.0
  - `@cherrystudio/provider-registry` 0.11.0 → 0.10.4
  - `@cherrystudio/ai-core` 2.6.5 → 2.6.4
  - `@cherrystudio/ai-sdk-provider` 0.1.16 → 0.1.15
  - `@cherrystudio/web-search` 0.9.1 → 0.9.1
  - `@cherrystudio/cherry-avatar` 0.1.0 → 0.1.0
  - `@cherrystudio/file-preview` 0.5.9 (embebido 0.5.8 en `file-preview-webview`)
  - `@earendil-works/pi-*` 1.7.0 (Desktop) → 1.10.0 (Mobile)
- **Paquetes MIT:** `remote-protocol`, `remote-transport` y `provider-registry` tienen licencia MIT; el resto del monorepo es AGPL-3.0. Mantener avisos y licencias al reutilizar.
- **Flujo para cambios compartidos:** modificar en Desktop → tests del paquete → changeset → publicar prerelease en npm (o artefacto empaquetado local para pruebas) → actualizar Mobile → pruebas de contrato/Expo → merge. No copiar `dist/` ni `src/` manualmente entre repos.
- **Regla de compatibilidad:** `remote-protocol` y `remote-transport` se negocian en runtime, pero el semver del paquete y la versión de protocolo son ejes distintos; antes de cambiar métodos/eventos/reducers hay que respetar las reglas de compatibilidad de `packages/remote-protocol/README.md` (v1 sin negociación de capacidades; versiones completas; fixtures de conformidad).

### 11.2 Matriz de reutilización

| Componente | Origen | Reutilizable en Mobile | Reutilizable en Desktop | Mecanismo / notas |
|---|---|---|---|---|
| **`remote-protocol`** | Desktop workspace (MIT) | ✅ Sí (alta) | ✅ Sí | Esquemas, DTOs, métodos, reducer, checkpoints y `./configuration`; compartir versión alineada. |
| **`remote-transport`** | Desktop workspace (MIT) | ✅ Sí (alta) | ✅ Sí | Noise XX + JSON-RPC + framing; Desktop aporta WebSocket/Node crypto, Mobile aporta `createNativeNoiseCrypto` y sockets nativos. |
| **`relay-client` / `relay-protocol`** | npm / Desktop workspace | ✅ Sí | ✅ Sí | Relay admite oficial y autoalojado; el cliente Mobile ya usa `relay-client` 0.1.0. |
| **`provider-registry`** | Desktop workspace (MIT) | ✅ Sí (datos + schemas) | ✅ Sí | Catálogo de 70 proveedores/modelos y overrides; alinear 0.11.0/0.10.4; los fetchers y la configuración de proveedor siguen siendo específicos de cada app. |
| **`ai-core` + `ai-sdk-provider`** | Desktop workspace | ✅ Parcial/alta | ✅ Sí | Mobile los usa para listado de modelos e imagen; el texto de agente va por Pi. Alinear 2.6.5→2.6.4 y 0.1.16→0.1.15. |
| **`web-search`** | Desktop workspace | ✅ Sí (0.9.1) | ✅ Sí | 18 proveedores remotos del paquete + `fetch`/`duckduckgo` en la app; fallback/rotación en cada host. |
| **`gen-ui-protocol`** | Desktop workspace (0.2.1) | ✅ Potencial (no cableado) | ✅ Sí | Protocolo neutral de Generative UI (`render_ui`); Mobile puede consumirlo si añade dependencia y renderer. |
| **`design-tokens`** | Mobile workspace (sincroniza desde Desktop con `scripts/sync-desktop.ts`) | ✅ Sí | ✅ Parcial | Tokens de color/radio/tipografía; Desktop usa su propio `packages/ui`/Tailwind. Mantener contrato de tokens. |
| **`ui`** | Desktop `packages/ui` (Shadcn/Tailwind DOM) y Mobile `packages/ui` (RN/Reanimated/Uniwind) | ❌ No es código compartido | ❌ No es código compartido | Solo se comparte lenguaje visual/tokens; los componentes son específicos de cada plataforma. |
| **`file-preview`** | Desktop `packages/file-preview`; Mobile `packages/file-preview-webview` | ✅ Sí vía WebView | ✅ Sí | Versión 0.5.9 vs 0.5.8 embebida; alinear y probar paridad. |
| **`cherry-avatar`** | Desktop workspace / npm | ✅ Sí (0.1.0) | ✅ Sí | Avatares vectoriales. |
| **`universal` / `ai-runtime`** | Mobile workspace | ✅ Solo Mobile | ❌ No aplica | `ai-runtime` es adaptación de proveedores/imagen/listado, no el Agent Runtime; `universal` es contrato congelado de Mobile. |
| **`plugin-sdk`** | Desktop workspace (privado) | ❌ No ejecutable en RN | ✅ Sí | Sistema de plugins/host API/hooks/slots/UI específico de Electron; no hay plugin SDK en Mobile. |
| **`sandbox` (MXC)** | Desktop workspace | ❌ No | ✅ Sí | Sandbox OS de procesos (macOS Seatbelt/Windows ProcessContainer/Linux Bubblewrap); Mobile tiene `modules/js-sandbox` (QuickJS) para `runJsTool`. |
| **`agent-runtime-*` (35 paquetes)** | Desktop workspace | ❌ No | ✅ Sí | Dependen de Node/Electron y SDKs de CLI; Mobile solo tiene Pi. Los contratos puros (`packages/agent-runtime/src/contracts.ts`) podrían extraerse a un paquete neutral si se necesita compartir semántica. |
| **Stack Pi (`@earendil-works/pi-*`)** | npm | ✅ Sí (1.10.0) | ✅ Sí (1.7.0) | Mismo ecosistema en ambos; versiones distintas. El host (Desktop vs Mobile) es específico. |
| **Formato `SKILL.md`, parser de frontmatter y fuentes marketplace** | Desktop/Mobile | ✅ Conceptual y de formato | ✅ Sí | El estándar `SKILL.md` y las fuentes (CherryIN, skills.sh, GitHub) son compatibles; la biblioteca instalada y las herramientas de carga son específicas de cada app. |
| **MCP (protocolo, HTTP/OAuth)** | Desktop/Mobile | ✅ Protocolo | ✅ Sí | Desktop tiene stdio/SSE/StreamableHTTP/in-memory + bridges; Mobile solo Streamable HTTP + OAuth + MCP Apps; los conectores integrados (GitHub/Amap/Feishu/DingTalk/Notion/WeCom) son solo Mobile. |
| **Contratos de sesión/agente remoto** | `remote-protocol/agent` | ✅ Sí | ✅ Sí | DTOs, eventos, checkpoints, reducers y encoding canónico de comandos; la persistencia y el runtime son de cada host. |
| **Autenticación (flujos OAuth/device/PKCE)** | Ambos | ⚠️ Flujos compartidos, implementación por plataforma | ✅ Sí | Mismos proveedores y flujos oficiales, distinto almacenamiento/loopback (Desktop `safeStorage`/loopback; Mobile SecureStore/PKCE manual); no compartir tokens. |
| **Esquemas de DB y migraciones** | Desktop/Mobile | ❌ No | ❌ No | SQLite distinto (better-sqlite3 vs expo-sqlite), 62 vs 28 migraciones y modelos divergentes; compartir solo DTOs/contratos. |
| **Mecanismos de actualización** | Desktop/Mobile | ❌ No | ❌ No | electron-updater vs expo-updates/app-update; solo se comparten estrategias y validaciones (hashes, manifiestos). |
| **Tests/CI y scripts de verificación** | Ambos | ✅ Patrones | ✅ Patrones | Vitest/Jest, Playwright/Maestro, `scripts/changedChecks.ts`, `deviceVerify.ts`; adaptar comandos, no copiar configuración. |

### 11.3 Qué requiere adaptador específico

- **UI y shell:** React DOM/Electron vs React Native/Hermes; ventanas, webviews, portapapeles, teclado, notificaciones, widgets, share extensions.
- **Procesos y IPC:** Electron main/preload/renderer/utility processes vs runtime único in-process de Mobile.
- **Almacenamiento:** better-sqlite3 + Drizzle en Node vs expo-sqlite + Drizzle con migraciones inline; MMKV/SecureStore/AsyncStorage en Mobile.
- **Cifrado e identidad:** Node crypto/safeStorage vs Quick Crypto/SecureStore/Keychain/Keystore; Ed25519 en ambos pero con formatos/almacenes propios.
- **Red:** `net.fetch`/proxy Chromium vs `expo/fetch`/proxy nativo; DNS-SD (`bonjour-service` vs NSD/NetService); P2P (`node-datachannel` vs `react-native-webrtc`); Relay (WSS Node vs `modules/relay-socket`).
- **Sistema de archivos y permisos:** diálogos nativos, FileProvider, document pickers, sandbox OS, restricciones de background.
- **Inferencia local:** ONNX Runtime/Sherpa/MLX en Desktop vs módulos nativos/Sherpa RN en Mobile; modelos y backends no son intercambiables sin adaptador.
- **Autenticación:** loopback HTTP en Desktop vs callback por scheme/deep link y PKCE manual en Mobile; almacenamiento seguro por plataforma.
- **Plugins/Mini Apps/Channels/Gateway/MCP stdio:** solo Desktop; cualquier función equivalente en Mobile requiere su propio contrato y UI.
- **Background/jobs:** `JobManager`/Scheduler de Desktop vs `JobRuntime`/background tasks de Mobile.

### 11.4 Recomendaciones de reutilización para CHATSY

1. **Mantener un contrato compartido publicado por npm** para todo lo nuevo que deba hablar Desktop↔Mobile: extender `remote-protocol` (nuevos dominios con versiones completas y fixtures de conformidad) en lugar de crear otro protocolo.
2. **Motor de modelos Desktop como servicio:** CHATSY HOME/MAGI/proveedores remotos pueden consumir el Unified Gateway local de Desktop (protocolos OpenAI/Anthropic/Gemini/MCP) o el gateway interno con credenciales scoped; Mobile puede usar el gateway remoto a través de sesiones de agente o del propio Desktop. No duplicar adaptadores de proveedores.
3. **Chatsy packages neutrales:** si se crean módulos compartidos (por ejemplo cliente de CHATSY HOME, MAGI, memoria), hacerlos paquetes TypeScript puros sin Electron/RN/Node-only (`packages/chatsy-*`), con tests de contrato y versión publicada; los adaptadores de plataforma viven en cada app.
4. ** Evitar compartir DB o estado mutable:** la memoria compartida debe ser un servicio/contrato con sincronización explícita, no una DB compartida ni un fichero montado.
5. **Frontera de extensiones:** para Desktop usar `provider-registry` + `ai-core` extensiones, `AGENT_TYPES`/drivers, plugin SDK, MCP, rutas del Unified Gateway y Skills; para Mobile usar `Backend`/DataApi, Pi tools, MCP HTTP, Skills. Así los cambios CHATSY quedan en módulos propios y reducen conflictos con upstream.

### 11.5 Estado de componentes reutilizables

| Componente | Estado de compartición | Acción CHATSY propuesta |
|---|---|---|
| `remote-protocol` / `remote-transport` | ✅ Compartido; ⚠️ versiones desalineadas | Alinear en Fase 2; usar para comunicación Desktop-Mobile |
| `provider-registry`, `ai-core`, `ai-sdk-provider`, `web-search` | ✅ Compartido; ⚠️ versiones desalineadas | Alinear y validar en Fase 2/7 |
| `gen-ui-protocol`, `cherry-avatar`, `file-preview` | ✅ Compartido o compartible | Alinear versiones; evaluar Gen UI en Mobile |
| `design-tokens` | ✅ Sincronización parcial | Mantener contrato al añadir UI CHATSY |
| Stack Pi | ✅ Compartido con versiones distintas | Evaluar unificación de versión si se toca Pi |
| `plugin-sdk`, `sandbox`, `agent-runtime-*` | ✅ Solo Desktop | No portar a Mobile sin diseño específico |
| Skills/MCP | ✅ Formato/protocolo comunes; implementaciones propias | Reutilizar formato y flujos oficiales |
| Memoria compartida | ⏳ No existe | Diseñar contrato neutral en Fase 5 |

---

## 12. Riesgos técnicos

### 12.1 Matriz de riesgos

| ID | Riesgo | Impacto | Probabilidad | Mitigación propuesta | Fase |
|---|---|---|---|---|---|
| R1 | **Divergencia con upstream**: cambios CHATSY en archivos muy modificados por CherryHQ generan conflictos recurrentes y pérdida de funcionalidad. | Alto | Media | Modelo de ramas de la Sección 9.3; aislar código en `chatsy/` y paquetes propios; usar puntos de extensión; parches mínimos con ledger; `git rerere`; CI de sincronización; migraciones append-only. | 0, 1 |
| R2 | **Identidad y actualizaciones atadas a CherryHQ**: feed `releases.cherry-ai.com`, appId/productName/scheme, GUID NSIS, firma y URLs hardcodeadas. | Alto | Alta | Perfil de build CHATSY separado; feed y `RELEASE_HISTORY_URL` propios; certificados y publisher propios; decidir compatibilidad de `cherrystudio://` y GUID; no reutilizar binarios/URLs CherryHQ para artefactos CHATSY. | 1, 8 |
| R3 | **Desalineación de versiones Desktop↔Mobile** (`remote-protocol`, `remote-transport`, `provider-registry`, `ai-core`, Pi). | Alto | Alta (ya existe) | Matriz de compatibilidad; alinear en Fase 2; CI que compare versiones compartidas; tests de interoperabilidad con paquetes empaquetados reales. | 2 |
| R4 | **LLM local llama.cpp/Qwen no existe**: requiere runtime/proveedor nuevo, binarios por plataforma, backends CPU/GPU, modelo de descarga y UI. | Alto | Alta | Diseñar en Fase 6 como proveedor/runtime enchufable (`provider-registry` + `ai-core`/adapte local o servidor OpenAI-compatible embebido); no mezclar con el subsistema `localModel` actual (solo ASR/TTS/OCR/embedding); probar Windows/Linux/Android por separado. | 6 |
| R5 | **Memoria compartida inexistente**: solo memoria por agente, KB y MCP Memory. | Medio-Alto | Alta | Definir contrato neutral (propósito, alcance, formato, conflicto, privacidad, retención) antes de implementar; sincronizar por protocolo remoto o CHATSY HOME; no compartir DB; tests de conflicto y recuperación. | 5 |
| R6 | **Contratos de CHATSY HOME y MAGI desconocidos** y prohibición de modificar CHATSY HOME por iniciativa propia. | Alto | Media | Trabajar con contrato/API acordado; implementar solo adaptadores en Desktop/Mobile; aprobación del propietario como gate de entrada; documentar supuestos. | 3, 4 |
| R7 | **Condiciones de servicio de suscripciones de terceros** (Claude Code, Codex, Cursor, Copilot, Command Code, etc.). | Alto | Media | Usar solo flujos oficiales ya presentes (OAuth PKCE, device flow, login CLI) o APIs oficiales; no extraer/reutilizar tokens ajenos; revisar con cada proveedor el uso de client IDs embebidos; documentar restricciones. | 2, 7 |
| R8 | **Secretos locales**: tokens OAuth de proveedores en SQLite en claro, secretos de cliente en renderer, `safeStorage` en Linux sin keyring (`basic_text`). | Alto | Media | Migrar secretos a `safeStorage`/keyring/OS; retirar secretos de renderer; revisar logs/telemetría; no tocar configuraciones existentes sin migración/backup; prueba de regresión. | 7, 9 |
| R9 | **Superficie de exposición local/remota**: CORS abierto del Gateway (`origin: true`), deep links broadcast por defecto (`TODO(security)`), rutas del Gateway en LAN, Relay/P2P mal configurados. | Alto | Media | Revisión de seguridad dedicada; restringir CORS; añadir hosts de deep link uno a uno; mantener allowlist de `/v1/remote/connect`; pruebas de penetración/negativas; documentar default seguro. | 9 |
| R10 | **Complejidad de build nativo/reproducible** (Linux Docker/QEMU, firma Windows, 18 módulos Android, EAS, binarios descargados en runtime). | Alto | Alta | Matriz CI Windows/Linux/Android; fijar hashes/toolchains; cachear artefactos; validar en Ubuntu ROG Ally X; build smoke en cada fase; no romper builds upstream. | 1, 8 |
| R11 | **Datos, migraciones y restore**: 62 migraciones Desktop y 28 Mobile; backup v2 inacabado; puente v1→v2 atado a CherryHQ; riesgo de corrupción/bloqueo al actualizar. | Alto | Media | Migraciones solo append; tests de upgrade desde DB upstream y restore; backup antes de cambios; no reescribir migraciones; validar `integrity_check`/journal en CI. | 1, 2, 9 |
| R12 | **Seguridad de ejecución de agentes/sandbox**: el sandbox OS solo se aplica por defecto a Support; resto de agentes usan permisos/aprobaciones; limitaciones Windows/Linux; QuickJS no es sandbox OS. | Medio-Alto | Media | No presentar el sandbox como universal; mantener aprobaciones fail-closed; revisar políticas de shell/red; pruebas de escape/aislamiento; documentar límites por plataforma. | 9 |
| R13 | **Plugin host aislado pendiente**: plugins externos pueden distribuir skills/MCP (incluidos comandos stdio) sin ejecución aislada de código de servidor. | Medio | Media | Mantener instalación/aprobación explícita y `isTrusted`; no habilitar plugins de servidor de terceros hasta `PluginHostService`/sandbox; revisar proyecciones de skills/MCP. | 9 |
| R14 | **Cumplimiento AGPL y propiedad intelectual**: forks distribuidos/por red deben ofrecer fuente y avisos; assets/marcas Cherry. | Alto | Media | Conservar `LICENSE`/NOTICE; publicar fuente de builds CHATSY; registrar modificaciones; revisar uso de marcas/iconos; consultar antes de distribuir. | 0, 8 |
| R15 | **Compatibilidad de tiendas móviles y políticas Apple/Google**: permisos, background, pagos, `NSAllowsArbitraryLoads`, tiendas domésticas, R8/proguard. | Medio | Media | Revisión de privacidad/permisos; builds de tienda en CI; pruebas en dispositivo; mantener `minimumSupportedVersion` y política de datos. | 8, 9 |
| R16 | **Volumen y regresiones**: 70 proveedores, 39 presets, 35 paquetes de runtime, 20 buscadores, 8 canales; cualquier cambio transversal puede romper funcionalidades no relacionadas. | Medio | Alta | Tests y snapshots baseline antes de tocar; cambios por capas y con feature flags; verificación por matriz de proveedores/agentes; no eliminar ni simplificar funcionalidades originales. | 0-9 |
| R17 | **Rendimiento/backpressure remoto y de sesiones largas**: replay, journals, uploads de 1 GiB, SSE, modelos locales. | Medio | Media | Respetar límites existentes (64 MiB replay, 8 MiB/5 min, 2 bloques en vuelo); pruebas de red lenta/cortes; medir latencia/memoria; no reducir controles. | 2, 9 |
| R18 | **Privacidad/telemetría**: Sentry, analytics y region service con tokens/endpoints Cherry. | Medio | Media | Configurar DSN/telemetría propios o desactivar; revisar `PRIVACY.md`; no enviar datos de usuario a servicios Cherry sin consentimiento. | 1, 9 |

### 12.2 Análisis por área

- **Sincronización upstream (R1, R11):** es el riesgo estructural principal. La única forma sostenible de conservar las capacidades originales es mantener `main` como espejo limpio de upstream y concentrar CHATSY en paquetes/módulos y puntos de extensión. Cualquier modificación directa de archivos centrales (IPC, DB, renderer shell, builder) debe quedar registrada, ser mínima y cubierta por tests.
- **Identidad y distribución (R2, R14):** el fork no está rebrandeado; cambiar `appId`, GUID, protocolo o feed es una decisión de producto con impacto en upgrades, deep links y cumplimiento AGPL. Antes de distribuir binarios hay que resolver feed propio, firma, notificación de fuente y avisos legales.
- **Protocolo remoto (R3, R17):** la base es sólida y reutilizable; el riesgo inmediato es el desfase de versiones y la falta de aceptación física de Relay/P2P/agente remoto. Hay que alinear paquetes y ejecutar pruebas con artefactos reales, no solo con el monorepo.
- **Autenticación y ToS (R7):** Cherry ya evita la extracción de tokens y usa login oficial/CLI. Cualquier integración de Command Code GOAT, OpenCode o proveedores remotos debe seguir esa línea. El uso de client IDs embebidos de terceros debe validarse con cada proveedor; una alternativa segura es delegar en el CLI oficial o en API keys del usuario.
- **Local models (R4):** llama.cpp no está integrado. El subsistema `localModel` de Desktop está orientado a embeddings/OCR/ASR/TTS y no a LLMs de chat. Habrá que decidir si llama.cpp se ejecuta como servidor local OpenAI-compatible (más simple, reutiliza `custom provider`/`ollama`-style), como binario gestionado al estilo `OvmsManager`, o como runtime nativo empaquetado; cada opción tiene implicaciones de tamaño, firma, actualizaciones y rendimiento.
- **Memoria compartida y CHATSY HOME (R5, R6):** sin contrato de CHATSY HOME/MAGI no se debe implementar nada estructural. La memoria compartida debe definirse como dominio de protocolo o servicio con política de conflicto; no como acceso directo a la DB de otro dispositivo.
- **Seguridad (R8, R9, R12, R13):** hay deuda conocida (tokens en claro, CORS abierto, deep links broadcast, sandbox parcial, plugin host pendiente). Es imprescindible una revisión antes de exponer Desktop en red o distribuir plugins/agentes de terceros.
- **Multiplataforma (R10, R15):** el empaquetado Desktop depende de contenedores, runners de firma y binarios descargados; Mobile depende de EAS y 18 módulos nativos. La verificación en Ubuntu ROG Ally X y en Android real es obligatoria antes de declarar una fase completada.

### 12.3 Guardrails de ejecución

- No modificar los repositorios upstream (`CherryHQ/*`); trabajar solo en `doc-haz/chatsy-studio` y `doc-haz/chatsy-studio-mobile`.
- No sobrescribir configuraciones, credenciales ni bases de datos de usuario; usar backups y migraciones aditivas.
- No ejecutar operaciones destructivas (`force-push`, `reset --hard`, borrado de ramas/tablas) sin autorización explícita.
- Documentar cada modificación relevante y registrar las decisiones de sincronización/conflictos.
- Ejecutar pruebas antes de declarar terminada una tarea; las pruebas deben cubrir la plataforma afectada (Desktop Windows/Linux, Mobile Android).
- No implementar mecanismos que vulneren términos de servicio de terceros.
- No modificar CHATSY HOME por iniciativa propia; solo adaptadores contra su contrato aprobado.

---

## 13. Plan de implementación por fases

**Reglas del plan:** ninguna fase estructural comienza sin aprobación del propietario. Cada fase se cierra con entregables, pruebas ejecutadas y documentación de cambios. Se conservan todas las funcionalidades originales. Las fases 0–2 son la base técnica; las fases 3–7 construyen las integraciones CHATSY; las fases 8–9 consolidan distribución y endurecimiento. No se asignan duraciones; la complejidad relativa está en la Sección 14.

### Fase 0 — Gobierno del fork y línea base

- **Objetivo:** fijar el proceso de trabajo, la sincronización con upstream y una línea base reproducible antes de tocar código.
- **Alcance:**
  - Crear `main` como espejo de `upstream/main` (sin commits CHATSY) y consolidar `chatsy-development` como rama de integración; activar `git rerere`; proteger ramas en `origin`.
  - Añadir documento de cambios CHATSY (`CHATSY_CHANGES.md` o `docs/chatsy/CHANGES.md`), política de ramas, `CODEOWNERS` para zonas CHATSY y un workflow `upstream-sync` (fetch + merge de prueba + checks + PR/informe) en ambos repos.
  - Registrar la política de sincronización y resolución de conflictos de la Sección 9.3; plantilla de PR de sincronización.
  - Revisión de licencia AGPL-3.0 y avisos; decisión sobre publicación de fuente.
  - Ejecutar línea base de validación: Desktop `pnpm check:all` y `pnpm test` (o subconjuntos por proyecto), Mobile `pnpm check:full` y `pnpm test`; anotar fallos preexistentes.
  - Verificar disponibilidad y build en Ubuntu (ROG Ally X): Node 26/24, pnpm, Docker, dependencias Linux, Android SDK si aplica.
- **Archivos/módulos de referencia:** `.github/workflows/`, `docs/dev/contrib/branching-strategy.md`, `scripts/release/`, `docs/guides/git-workflow.md` (Mobile), `LICENSE`.
- **Entregables:** ramas y protecciones configuradas; documento de cambios; workflow de sincronización propuesto/implementado; informe de línea base de tests y entorno Ubuntu.
- **Criterios de aceptación:** ambos repos sincronizados con upstream (0/0); CI de sincronización en seco sin conflictos; línea base documentada; ningún cambio funcional en código.
- **Dependencias:** aprobación del propietario.
- **Complejidad:** S/M.

### Fase 1 — Aislamiento de identidad, build y actualizaciones

- **Objetivo:** que CHATSY STUDIO pueda construirse y actualizarse con identidad y canales propios sin romper la compatibilidad upstream ni mezclarse con los canales de CherryHQ.
- **Alcance:**
  - Decidir y aplicar perfil de build CHATSY: `appId`, `productName`, `desktopName`, protocolo (`chatsy://` y/o alias `cherrystudio://`), GUID NSIS (con impacto en upgrades), `APP_NAME`, iconos/avisos.
  - Feed de actualización propio en Desktop (`electron-builder.yml`/`app-update.yml`, `AppUpdaterService`, `RELEASE_HISTORY_URL`), firma Windows/macOS y política de verificación de firma; no usar `releases.cherry-ai.com` para binarios CHATSY.
  - Mobile: proyecto/canales EAS propios o configuración equivalentemente aislada (`app.json` → `updates.url`, `eas.json`, `app.config.ts`), bundle IDs/schemes, feeds de APK (`apkRelease.ts`), firma Android/iOS y política de `minimumSupportedVersion`.
  - Revisión de URLs hardcodeadas CherryHQ (`legacyBridgeTargets`, `mobileAppDownload`, `SHARED_ARTIFACTS`, `ProviderRegistryUpdaterService`) y decisión de mantener/duplicar/redirigir.
  - Estrategia de telemetría/privacidad (Sentry/analytics) y aviso AGPL.
- **Archivos/módulos de referencia:** `electron-builder.yml`, `package.json`, `dev-app-update.yml`, `src/main/utils/appEdition.ts`, `src/shared/utils/constants.ts`, `src/main/services/AppUpdaterService.ts`, `src/main/services/protocol/ProtocolService.ts`, `scripts/packaging/`, `scripts/release/`; Mobile `app.json`, `app.config.ts`, `eas.json`, `scripts/publishUpdate.ts`, `src/backend/services/appUpdate/`.
- **Entregables:** build Windows/Linux Development con identidad CHATSY; build Android de desarrollo; manifiesto/feed de prueba y actualización E2E en entorno de staging; documento de decisiones de marca/compatibilidad.
- **Criterios de aceptación:** el actualizador no consulta el feed CherryHQ; una actualización desde el feed de prueba se descarga/instala correctamente; deep links y callbacks funcionan; los tests de la fase pasan; las builds upstream siguen siendo posibles.
- **Dependencias:** Fase 0; aprobación de marca/feed/firma.
- **Complejidad:** L.

### Fase 2 — Alineación del protocolo remoto Desktop↔Mobile

- **Objetivo:** hacer fiable y reproducible la comunicación CHATSY Mobile ↔ CHATSY Desktop sobre el stack remoto existente.
- **Alcance:**
  - Alinear `@cherrystudio/remote-protocol` (0.14.1) y `@cherrystudio/remote-transport` (0.3.2) en Mobile; revisar `provider-registry`/`ai-core`/`ai-sdk-provider` si la actualización lo requiere.
  - Ejecutar tests de conformidad y compatibilidad con paquetes empaquetados (`packages/remote-protocol/tests`, `remote-transport/tests`, `docs/dev/references/ai/remote-agent-testing.md`); verificar negociación de versión y capacidades nuevas (`agentUploadChecksum`, `partsMode: 'paged'`, formularios declarativos, `agentSessionModelSelection`, tareas, avatares).
  - Matriz de pruebas E2E en dispositivos: QR v2/v3/v4, pairing con grants independientes, `configuration.export`, sesiones de agente (crear, enviar, adjuntar, aprobar/responder, cancelar, historial, tareas), subida reanudable con verificación SHA-256, revocación, reintento idempotente.
  - Validar rutas: directa LAN/VPN, Relay oficial/autoalojado y P2P (STUN/WebRTC); decidir Relay propio para CHATSY si no se quiere depender de Cherry Cloud.
  - Corregir bugs encontrados sin alterar contratos públicos; documentar compatibilidad.
- **Archivos/módulos de referencia:** Desktop `packages/remote-protocol`, `packages/remote-transport`, `src/main/services/remoteAccess/*`, `src/main/features/apiGateway`; Mobile `src/backend/services/desktopConnections/*`, `src/backend/services/remoteAgent/*`, `modules/relay-socket`, `modules/remote-discovery`, `src/backend/services/cloud/officialRelayGrant.ts`.
- **Entregables:** Mobile actualizado; informe de conformidad y E2E; tests automatizados nuevos; decisión y configuración de Relay.
- **Criterios de aceptación:** pairing, reconexión, mensaje de agente, respuesta de interacción, cancelación y subida de archivo funcionan de extremo a extremo en Android y en Desktop Windows/Linux; sin comandos duplicados; revocación efectiva; pruebas de Relay/P2P documentadas.
- **Dependencias:** Fases 0 y 1; R3 (desalineación).
- **Complejidad:** L/XL.

### Fase 3 — Contrato CHATSY HOME y adaptador de integración

- **Objetivo:** integrar CHATSY HOME como núcleo del ecosistema sin modificar CHATSY HOME por iniciativa propia.
- **Alcance:**
  - Acordar con el propietario el contrato de CHATSY HOME: transporte (HTTP/WS/Unix socket/Electron IPC), autenticación, identidad, versionado, capacidades, errores y modelo de datos.
  - Crear un paquete/contrato neutral (`chatsy-home-contract` o equivalente) y un adaptador en Desktop (`src/main/features/chatsyHome/` o servicio registrado en `serviceRegistry`) y en Mobile (`src/backend/services/chatsyHome/` + módulo en `Backend`).
  - Punto de entrada UI (Launchpad/Home en Desktop; ruta/pestaña en Mobile) con feature flag desactivado por defecto; configuración de endpoint; estado de salud; logs.
  - Si CHATSY HOME expone modelos/agentes, reutilizar el Unified Gateway/gateway interno o el protocolo remoto en lugar de crear otro cliente de proveedores.
- **Archivos/módulos de referencia:** `src/main/core/application/serviceRegistry.ts`, `src/main/features/`, `src/main/ipc/`, `src/shared/ipc/`, `src/renderer/routes/app/`, `src/renderer/pages/launchpad/`; Mobile `src/shared/contracts/backend.ts`, `src/bootstrap/composition/createBackend.ts`, `src/backend/services/`, `src/app/`.
- **Entregables:** especificación del contrato aprobada; adaptador Desktop y Mobile; pantalla/entrada; tests con mock/servidor de pruebas; documentación.
- **Criterios de aceptación:** integración funcional contra el entorno de pruebas aprobado; degradación limpia si CHATSY HOME no está disponible; feature flag; sin regresiones; no se modificó CHATSY HOME.
- **Dependencias:** Fase 0; Fase 1 (identidad/build); aprobación del contrato de CHATSY HOME.
- **Complejidad:** L.

### Fase 4 — Integración MAGI

- **Objetivo:** incorporar MAGI según el alcance aprobado por el propietario, reutilizando los puntos de extensión de CHATSY HOME/modelos/agentes.
- **Alcance:**
  - Definir con el propietario el rol de MAGI (orquestación, razonamiento, memoria, UI, agentes) y su contrato.
  - Implementar adaptador/registro en Desktop y Mobile; integrar con Unified Gateway/modelos remotos y con el protocolo remoto si MAGI necesita sesiones de agente.
  - Configuración, permisos, feature flag, observabilidad y pruebas de integración.
  - Si MAGI aporta proveedores o agentes, registrarlos mediante `provider-registry` + `ProviderExtension` o `AGENT_TYPES` + driver, no mediante parches en el núcleo.
- **Archivos/módulos de referencia:** `src/main/ai/provider/extensions.ts`, `src/main/ai/runtime/registerDrivers.ts`, `src/shared/ai/agentRuntimeCapabilities.ts`, `src/main/features/apiGateway/`; Mobile `src/backend/services/`, `src/shared/contracts/`.
- **Entregables:** diseño aprobado; adaptador MAGI; pruebas; documentación de uso.
- **Criterios de aceptación:** MAGI operativo en el flujo acordado; sin afectar proveedores/agentes originales; aislamiento de fallos; tests pasando.
- **Dependencias:** Fase 3 (contrato CHATSY HOME) o contrato MAGI independiente aprobado; Fase 2 si hay componente Mobile.
- **Complejidad:** L.

---

### Fase 5 — Memoria compartida

- **Objetivo:** disponer de una memoria compartida entre agentes, Desktop y Mobile con semántica explícita, sin compartir bases de datos ni romper el aislamiento de dispositivos.
- **Alcance:**
  - Definir el modelo de memoria: ámbitos (usuario, agente, dispositivo, espacio de trabajo), tipos (hechos, journal, resúmenes, Knowledge Base referenciada), formato, versionado, retención, privacidad y cifrado.
  - Definir la política de conflicto y sincronización (por ejemplo versiones vectoriales/LWW por campo, resolución determinista, tombstones, compactación) y el comportamiento offline.
  - Implementar almacén y servicio en Desktop (posible módulo `features/chatsyMemory/` o servicio registrado) reutilizando ideas de `agentMemory` (FACT.md/JOURNAL.jsonl), Knowledge Base y MCP Memory, pero sin acoplar a un formato de fichero si se necesita sincronización.
  - Exponer API/tools para agentes y UI de gestión/consentimiento; si se sincroniza por el protocolo remoto, añadir un dominio versionado a `remote-protocol` (o contrato CHATSY HOME) con fixtures de conformidad, no extender el dominio `agent` sin criterio.
  - Implementar en Mobile el cliente/servicio correspondiente y las pruebas de sincronización.
- **Archivos/módulos de referencia:** `src/main/ai/mcp/servers/agentMemory.ts`, `src/main/ai/mcp/servers/memory.ts`, `src/main/features/knowledge/`, `src/main/ai/agents/agentMemoryFileLock.ts`, `packages/remote-protocol/src/`; Mobile `src/backend/services/`, `src/backend/data/db/schemas/`.
- **Entregables:** especificación de memoria; almacén y protocolo; herramientas/UI; tests de conflicto, offline y recuperación; documentación de privacidad.
- **Criterios de aceptación:** dos dispositivos convergen al mismo estado sin pérdida silenciosa; conflictos resueltos y auditables; recuperación tras desconexión; permisos por ámbito; sin acceso directo a la DB de otro dispositivo; sin regresiones en memoria actual.
- **Dependencias:** Fase 3 (contrato CHATSY HOME) y Fase 2 (transporte remoto); puede diseñarse en paralelo si el contrato está congelado.
- **Complejidad:** L/XL.

### Fase 6 — Modelos locales con llama.cpp y Qwen local

- **Objetivo:** habilitar inferencia local de LLM de chat con llama.cpp y modelos Qwen, reutilizando la gestión de proveedores/modelos existente.
- **Alcance:**
  - **Decisión de arquitectura (gate):** (a) proceso `llama-server` gestionado como servidor local OpenAI-compatible (más simple, aislado, reutiliza `openai-compatible`/custom provider y streaming/tool calling), o (b) runtime nativo enlazado (mayor integración, más coste de build/firma/actualización). Recomendación inicial: (a) con gestor de proceso al estilo `OvmsManager` y detección de capacidad de hardware.
  - **Plataformas:** Windows y Linux en Desktop (x64/arm64 según binarios disponibles); Android por decidir entre ejecución local en Mobile o uso de llama-server del Desktop vía acceso remoto; no prometer plataformas sin binario verificado.
  - **Catálogo y adquisición:** modelos Qwen GGUF (variantes por tamaño/cuantización), licencias, tamaños, hashes, requisitos de RAM/VRAM; descarga desde fuentes oficiales/mirror con verificación; reanudación y borrado; política de espacio.
  - **Integración:** nuevo proveedor en `provider-registry` (por ejemplo `llamacpp`) + adaptador/openai-compatible o extensión; detección de modelos; gestión de contexto, seeds, razonamiento, tool calling y streaming; cancelación; límites de concurrencia; apagado/limpieza de procesos; integración con agentes/API Gateway.
  - **UI:** configuración de servidor, ruta de binario, modelo, contexto, hilos, GPU/CPU; estado de enlace; logs; pruebas de health.
  - **Qwen local:** usar modelos Qwen compatibles (chat/tool calling) y verificar que el catálogo remoto y local convive; los modelos Qwen locales de ASR/TTS/embedding ya existentes (`qwen3-asr`, `qwen3-tts`, `qwen3-embedding`) se mantienen intactos.
- **Archivos/módulos de referencia:** `packages/provider-registry/src/providers/` (nuevo proveedor), `src/main/ai/provider/endpoint.ts`, `src/main/ai/provider/config.ts`, `src/main/ai/provider/extensions.ts`, `src/main/ai/provider/listModels.ts`, `src/main/ai/localModel/` (referencia de catálogo/descarga, no mezclar capacidades), `src/main/services/OvmsManager.ts` (patrón de proceso), `src/shared/data/presets/`; Mobile `src/backend/services/providers/` y `piModelResolver.ts`.
- **Entregables:** diseño aprobado; binario/servidor gestionado; proveedor y catálogo Qwen; UI; tests; documentación de requisitos de hardware y licencias.
- **Criterios de aceptación:** descargar/cargar un modelo Qwen local, conversar con streaming y tool calling, cancelar, cambiar modelo y liberar recursos sin procesos huérfanos; funciona en Windows y Linux; no interfiere con Ollama/LM Studio ni con el catálogo existente; pruebas de rendimiento y estabilidad.
- **Dependencias:** Fase 1 (build/identidad/empaquetado); puede avanzar en paralelo a Fases 3–5 si hay recursos; para Mobile depende de Fase 2.
- **Complejidad:** XL.

### Fase 7 — Command Code GOAT, OpenCode y proveedores remotos

- **Objetivo:** integrar Command Code GOAT, OpenCode y proveedores remotos de forma oficial, reutilizando lo ya existente y sin vulnerar condiciones de servicio.
- **Alcance:**
  - **Command Code GOAT:** confirmar con el propietario qué es GOAT y su contrato/API; verificar el proveedor `commandcode` existente y el preset ACP `command-code`; completar la integración de autenticación oficial (login/API key/CLI) y de modelos; resolver los pendientes AC38 (verificación de modelos Cherry) si aplican.
  - **OpenCode:** aprovechar el proveedor `opencode` y el preset ACP `opencode` (`packages/agent-runtime-opencode-acp`: skills, steer, compactación, cuota OpenCode Go); verificar cuota/login oficial y documentar límites.
  - **Proveedores remotos:** facilitar configuración de proveedores remotos personalizados (OpenAI/Anthropic/Gemini/Responses compatibles, endpoints y auth) en Desktop y Mobile; reutilizar `provider-registry`/extensiones y el Unified Gateway; evaluar sincronización de configuración vía `configuration.export` del protocolo remoto.
  - **Revisión ToS:** checklist por proveedor (Command Code, OpenCode, etc.) confirmando que se usan flujos oficiales y no se extraen tokens.
- **Archivos/módulos de referencia:** `packages/provider-registry/src/providers/{commandcode,opencode}.ts`, `src/shared/data/presets/localAgents.ts`, `src/main/ai/runtime/acp/acpPresets.ts`, `src/main/ai/runtime/acp/`, `src/main/services/oauth/runtime/providerDefinitions.ts`, `src/main/services/localRuntime/`, `packages/agent-runtime-opencode-acp/`; Mobile `src/backend/services/providers/providerConfiguration.ts`, `PiProviderAccountAdapter.ts`, `src/backend/services/desktopConnections/`.
- **Entregables:** especificación de integración; proveedor/agente y login funcionando; UI; pruebas; checklist de cumplimiento.
- **Criterios de aceptación:** autenticación oficial operativa; chat/agente con modelo seleccionado; configuración remota importable; sin credenciales fuera de los almacenes previstos; sin mecanismos no autorizados; tests pasando.
- **Dependencias:** Fase 1; Fase 2 para uso desde Mobile; confirmación de términos de servicio; contrato de GOAT.
- **Complejidad:** M/L.

### Fase 8 — Empaquetado multiplataforma Windows/Linux/Android y publicación

- **Objetivo:** producir artefactos instalables, firmados y actualizables para Windows, Linux y Android, con canales propios y trazabilidad.
- **Alcance:**
  - **Desktop:** ejecutables Windows (NSIS/portable x64/arm64), Linux (AppImage/deb/rpm x64/arm64), firma Windows/macOS, manifiestos `latest*.yml` y `release-history.json` propios, verificación de actualización (incluida la política de firma), prueba de instalación/actualización/desinstalación.
  - **Mobile:** APK/AAB Android firmados, canales EAS/OTA propios, actualizador nativo (`apkRelease`, `minimumSupportedVersion`), tiendas (Google Play y, si se aprueba, domésticas con R8/proguard), pruebas en dispositivo real.
  - **CI/CD:** matriz Windows/Linux/Android, cachés de binarios, reproducibilidad, SBOM/licencias, publicación de fuente AGPL, versionado y changelog CHATSY, runbook de release y rollback.
  - **Evaluación de binarios Linux/Android:** validar `better-sqlite3` Linux, `external-app.node`, `node-pty`/MXC, sandbox y módulos Android; resolver brechas de Windows ARM64 y macOS si se decide soportar.
- **Archivos/módulos de referencia:** `electron-builder.yml`, `scripts/packaging/`, `scripts/release/`, `.github/workflows/`, `eas.json`, `app.json`, `app.config.ts`, `src/backend/services/appUpdate/`, `docs/dev/contrib/{release-workflow,linux-packaging}.md`.
- **Entregables:** artefactos firmados en staging; manifiestos y feed de actualización; pipeline CI; runbook; pruebas de instalación/actualización.
- **Criterios de aceptación:** instalación y actualización E2E en Windows, Linux y Android desde el feed propio; hashes/firmas verificados; sin consultas a feeds CherryHQ; cumplimiento AGPL; build reproducible documentada.
- **Dependencias:** Fases 1, 2, 6; cuentas/certificados de firma y tiendas aprobados.
- **Complejidad:** L/XL.

### Fase 9 — Endurecimiento, seguridad y aceptación final

- **Objetivo:** reducir los riesgos residuales y declarar CHATSY STUDIO apto para uso con evidencia de pruebas.
- **Alcance:**
  - **Seguridad:** revisión de superficie local/remota (Gateway CORS, deep links, `/v1/remote/connect`, pairing/grants, Relay/P2P), secretos (`safeStorage`/keyring, tokens en SQLite, secretos en renderer), sandbox y plugin host, supply chain y dependencias, permisos de archivos/red.
  - **Privacidad:** telemetría/Sentry/analytics propios o desactivados, `PRIVACY.md`, datos enviados a servicios Cherry; consentimiento del usuario.
  - **Calidad:** pruebas de regresión amplias sobre proveedores, agentes, Skills, MCP, Knowledge, backup/restore, remote E2E; rendimiento/carga; pruebas de red lenta/cortes; accesibilidad/i18n si se añade UI.
  - **Documentación y operación:** arquitectura CHATSY, runbooks, política de sincronización upstream, changelog, matriz de compatibilidad, guía de recuperación ante desastres.
  - **Aceptación del propietario:** checklist de funcionalidades originales preservadas y nuevas capacidades.
- **Archivos/módulos de referencia:** `SECURITY.md`, `PRIVACY.md`, `docs/dev/references/security/`, `docs/sandbox/architecture.md`, `src/main/core/security/`, `src/main/services/remoteAccess/`, `src/main/features/apiGateway/`.
- **Entregables:** informe de seguridad/privacidad; correcciones; informe de pruebas y aceptación; documentación final.
- **Criterios de aceptación:** sin vulnerabilidades críticas conocidas abiertas; todos los flujos críticos pasan en Windows/Linux/Android; privacidad revisada; propietario aprueba la entrega.
- **Dependencias:** todas las fases anteriores.
- **Complejidad:** L.

---

## 14. Estimación de complejidad y dependencias entre tareas

No se incluyen estimaciones de tiempo. La complejidad se expresa en niveles relativos para facilitar la priorización y la asignación de trabajo:

| Nivel | Significado |
|---|---|
| **S** | Cambio acotado, pocos archivos, pruebas locales sencillas, bajo riesgo. |
| **M** | Varios módulos o configuración, requiere pruebas de integración y coordinación. |
| **L** | Múltiples subsistemas o plataformas, pruebas E2E, riesgos de compatibilidad o seguridad. |
| **XL** | Nuevo runtime/subsistema con impacto nativo, multiplataforma, rendimiento y empaquetado; requiere diseño previo y gates. |

### 14.1 Tabla de tareas, complejidad y dependencias

| ID | Tarea | Complejidad | Depende de | Bloquea a | Área |
|---|---|---|---|---|---|
| **T0.1** | Definir y aplicar modelo de ramas, protecciones y `rerere` en ambos repos | S | Aprobación | T0.2, T0.3, todas | Gobierno |
| **T0.2** | Workflow `upstream-sync`, plantilla de PR, `CHATSY_CHANGES.md`, `CODEOWNERS` | M | T0.1 | T1.x, T2.x | Gobierno / CI |
| **T0.3** | Línea base de tests Desktop/Mobile y verificación de entorno Ubuntu | M | T0.1 | T1.x, T2.x | Calidad |
| **T1.1** | Decisiones de marca/identidad/protocolo y diseño del perfil de build CHATSY | M | T0.2, aprobación de marca | T1.2, T1.3, T8.x | Identidad |
| **T1.2** | Aislar updater/feed/firma Desktop (`AppUpdaterService`, builder, release) | L | T1.1 | T8.1, T8.4 | Desktop / Release |
| **T1.3** | Aislar Mobile: EAS/canales/`updates.url`/bundle IDs/APK feed | L | T1.1 | T8.2, T8.4 | Mobile / Release |
| **T1.4** | Política de telemetría/privacidad y cumplimiento AGPL | M | T1.1 | T9.2, T8.3 | Legal / Privacidad |
| **T2.1** | Alinear versiones `remote-protocol`, `remote-transport` y paquetes relacionados en Mobile | M | T1.3, T0.3 | T2.2, T2.3 | Protocolo remoto |
| **T2.2** | Tests de conformidad y compatibilidad de paquetes empaquetados | M | T2.1 | T2.3, T2.4 | Protocolo remoto |
| **T2.3** | E2E remoto: pairing, sesión de agente, interacciones, cancelación, uploads, revocación | L | T2.2 | T5.2, T7.x, T8.4, T9.3 | Protocolo remoto |
| **T2.4** | Validación Relay (oficial/autoalojado) y P2P; decisión de Relay CHATSY | L | T2.2 | T2.3 (parte), T8.x | Protocolo remoto |
| **T3.1** | Especificar contrato CHATSY HOME con el propietario | M | Aprobación del propietario | T3.2, T3.3, T4.x, T5.x | CHATSY HOME |
| **T3.2** | Adaptador Desktop CHATSY HOME + entrada UI + feature flag | L | T3.1, T1.2 | T4.2, T9.3 | CHATSY HOME |
| **T3.3** | Adaptador Mobile CHATSY HOME + entrada UI | L | T3.1, T1.3 | T4.2, T9.3 | CHATSY HOME |
| **T4.1** | Definir alcance y contrato de MAGI | M | Aprobación del propietario | T4.2 | MAGI |
| **T4.2** | Integrar MAGI en Desktop/Mobile usando extensiones/gateway/remoto | L | T3.2, T3.3 (o contrato MAGI), T2.3 | T9.3 | MAGI |
| **T5.1** | Especificar modelo, ámbitos, conflicto y privacidad de memoria compartida | M | T3.1 | T5.2, T5.3 | Memoria |
| **T5.2** | Implementar almacén/servicio y sincronización en Desktop | L | T5.1, T2.3 | T5.3, T5.4 | Memoria |
| **T5.3** | Implementar cliente/servicio y sincronización en Mobile | L | T5.1, T5.2, T2.3 | T5.4 | Memoria |
| **T5.4** | Pruebas de conflicto/offline/recuperación y revisión de privacidad | M | T5.2, T5.3 | T9.3 | Memoria |
| **T6.1** | Decisión de arquitectura llama.cpp (servidor gestionado vs runtime nativo) y matriz de hardware | S/M | T1.1, aprobación técnica | T6.2, T6.3 | Local LLM |
| **T6.2** | Gestor de binario/`llama-server`, proveedor `llamacpp` y plumbing de inferencia | L | T6.1, T1.2 | T6.3, T6.4 | Local LLM |
| **T6.3** | Catálogo Qwen GGUF, descarga verificada y gestión de espacio | M/L | T6.1, T6.2 | T6.4, T8.1 | Local LLM |
| **T6.4** | UI de configuración, integración con agentes/gateway y pruebas de tool calling/streaming | L | T6.2, T6.3 | T6.5, T9.3 | Local LLM |
| **T6.5** | Validación multiplataforma Windows/Linux y decisión Android local vs remoto | L | T6.4, T2.3 | T8.x, T9.3 | Local LLM |
| **T7.1** | Checklist de términos de servicio y contrato/definición de Command Code GOAT | M | Aprobación / proveedor | T7.2, T7.3, T7.4 | Integraciones |
| **T7.2** | Integración Command Code GOAT (auth oficial, modelos, agente) | M | T7.1, T1.1 | T9.3 | Integraciones |
| **T7.3** | Verificación/ajuste de OpenCode (proveedor, preset ACP, cuota) | S/M | T7.1, T1.1 | T9.3 | Integraciones |
| **T7.4** | Configuración de proveedores remotos y sincronización vía `configuration.export` | M | T7.1, T2.3 | T9.3 | Integraciones |
| **T8.1** | Empaquetado/firma Windows y Linux; manifiestos y feed | L | T1.2, T6.5 | T8.4 | Release Desktop |
| **T8.2** | Empaquetado/firma Android, tiendas y actualizador nativo | L | T1.3, T6.5 (si llama local) | T8.4 | Release Mobile |
| **T8.3** | CI/CD matriz, SBOM/licencias, publicación de fuente AGPL, runbook | L | T0.2, T1.2, T1.3, T1.4 | T8.4, T9.4 | Release / Legal |
| **T8.4** | Pruebas E2E de instalación, actualización y desinstalación en Windows/Linux/Android | M | T8.1, T8.2, T8.3, T2.3 | T9.3, T9.4 | Release |
| **T9.1** | Revisión de seguridad y correcciones (Gateway, deep links, secretos, remoto, sandbox, plugins) | L | T2.3, T6.4, T7.x | T9.3, T9.4 | Seguridad |
| **T9.2** | Privacidad/telemetría y revisión de datos | M | T1.4 | T9.4 | Privacidad |
| **T9.3** | Regresión amplia, rendimiento/carga y aceptación funcional | L | T2.3, T3.3, T4.2, T5.4, T6.5, T7.x, T8.4, T9.1 | T9.4 | Calidad |
| **T9.4** | Documentación final, runbooks y aceptación del propietario | M | T9.2, T9.3, T8.3 | — | Cierre |

### 14.2 Camino crítico y paralelización

- **Camino crítico principal:** T0.1 → T0.2/T0.3 → T1.1 → T1.2/T1.3 → T2.1 → T2.2 → T2.3/T2.4 → (T3.x / T5.x / T7.x) → T8.x → T9.x.
- **Antes de cualquier cambio estructural:** T0.x y T1.1 (decisiones de identidad) deben estar aprobados. T0.2 (CI de sincronización) y T0.3 (línea base) son la red de seguridad.
- **Paralelizable tras Fase 1:**
  - **Línea de modelo local:** T6.1 → T6.2 → T6.3 → T6.4 puede avanzar en paralelo a T3/T4/T5, siempre que la decisión de arquitectura (T6.1) esté aprobada.
  - **Línea de integraciones:** T7.1 → T7.2/T7.3 puede ejecutarse en paralelo tras la revisión de ToS y T1.1; T7.4 requiere T2.3.
  - **Línea de CHATSY HOME/MAGI:** T3.1 → T3.2/T3.3 → T4.1/T4.2 depende de contratos del propietario; no debe iniciarse sin ellos.
  - **Línea de memoria:** T5.1 puede diseñarse en paralelo, pero T5.2/T5.3 requieren T2.3 y T3.1.
- **Bloqueo de release:** T8.x requiere T1.2/T1.3, T2.3/T2.4 y la validación de T6.5 si llama.cpp se incluye en el release inicial. T9.x es el gate final.
- **No paralelizar** dos cambios que toquen el mismo archivo central sin coordinación (por ejemplo, `remote-protocol` y `remote-transport`; `electron-builder.yml` y el updater; `app.json` y `app.config.ts`).

### 14.3 Gates de aprobación

| Gate | Contenido | Responsable |
|---|---|---|
| **G0** | Aprobación de este informe y de la Fase 0 (gobierno/sincronización). | Propietario |
| **G1** | Decisión de marca/identidad, protocolo de deep link, feed de actualizaciones y firma. | Propietario + NOVA |
| **G2** | Aceptación de E2E remoto (pairing, Relay/P2P, agente remoto, uploads) y decisión de Relay CHATSY. | Propietario + NOVA |
| **G3** | Contrato de CHATSY HOME aprobado (sin modificar CHATSY HOME). | Propietario |
| **G4** | Alcance y contrato de MAGI aprobados. | Propietario |
| **G5** | Modelo de memoria compartida, conflicto y privacidad aprobados. | Propietario + NOVA |
| **G6** | Arquitectura llama.cpp/Qwen local, plataformas y requisitos de hardware aprobados. | Propietario + NOVA |
| **G7** | Revisión de términos de servicio de proveedores/agents y alcance de GOAT/OpenCode. | Propietario + revisión legal/técnica |
| **G8** | Certificados/cuentas de firma y canales de distribución; política AGPL. | Propietario |
| **G9** | Aceptación final de calidad, seguridad y funcionalidades preservadas. | Propietario |

### 14.4 Resumen de complejidad por fase

| Fase | Complejidad | Dependencias principales | Puede paralelizarse con |
|---|---|---|---|
| Fase 0 — Gobierno y línea base | S/M | Aprobación (G0) | — |
| Fase 1 — Identidad, build y updates | L | Fase 0, G1 | Diseño de T6.1/T7.1 |
| Fase 2 — Protocolo remoto Desktop↔Mobile | L/XL | Fases 0–1, G2 | Diseño de T3.1/T5.1/T6.1 |
| Fase 3 — CHATSY HOME | L | Fase 0–1, G3 | Fase 6 (modelo local), Fase 7 |
| Fase 4 — MAGI | L | Fase 3 o contrato propio, G4 | Fase 6 |
| Fase 5 — Memoria compartida | L/XL | Fase 2, Fase 3, G5 | Fase 6 |
| Fase 6 — llama.cpp/Qwen local | XL | Fase 1, G6 | Fases 3–5, Fase 7 |
| Fase 7 — GOAT/OpenCode/proveedores remotos | M/L | Fase 1–2, G7 | Fases 3–6 |
| Fase 8 — Empaquetado Windows/Linux/Android | L/XL | Fases 1, 2, 6, G8 | — |
| Fase 9 — Endurecimiento y aceptación | L | Todas, G9 | — |

### 14.5 Priorización recomendada del primer ciclo de implementación

1. **Fase 0 completa** (T0.1–T0.3): coste bajo, evita perder trabajo futuro y detecta problemas de entorno.
2. **Decisiones G1 + Fase 1** (T1.1–T1.4): sin identidad/feed propios no se debe distribuir ni actualizar CHATSY.
3. **Fase 2** (T2.1–T2.4): desbloquea la comunicación CHATSY Desktop-Mobile, que es requisito de casi todo lo demás.
4. **En paralelo, abrir diseño** de T3.1 (CHATSY HOME), T6.1 (llama.cpp) y T7.1 (ToS/GOAT) para obtener aprobaciones G3/G6/G7 sin frenar la implementación.
5. Después, ejecutar las líneas aprobadas en paralelo (Fases 3–7), reservando Fase 8 para cuando exista al menos una integración validada (Fase 2 + una de 3–7) y Fase 9 como cierre.

---

## Anexo A — Índice de evidencias

Referencias principales usadas en esta auditoría (todas verificadas en disco):

**Baseline y gobierno**
- `package.json` (Desktop 2.2.8; Mobile 0.7.1), `pnpm-workspace.yaml`, `.node-version`/`.nvmrc`, `LICENSE`, `README.md`.
- `docs/dev/contrib/branching-strategy.md`, `CONTRIBUTING.md`, `docs/guides/git-workflow.md` (Mobile), `AGENTS.md`/`CLAUDE.md`.
- Estado Git: `origin` = `doc-haz/chatsy-studio` / `doc-haz/chatsy-studio-mobile`; `upstream` = `CherryHQ/cherry-studio` / `CherryHQ/cherry-studio-app`; rama `chatsy-development`; `git rev-list --left-right --count HEAD...upstream/main` = `0 0`; `HEAD...origin/main` = `0 0`.

**Arquitectura Desktop**
- `src/main/main.ts`, `src/main/core/application/{Application.ts,serviceRegistry.ts}`, `src/main/core/lifecycle/`, `src/main/core/paths/pathRegistry.ts`, `src/main/core/utilityProcess/`.
- `src/preload/{preload,simplest,databaseUpgrade,webview,miniAppBridge,mcpAppGuest}.ts`, `src/renderer/windows/`, `src/renderer/routes/`, `src/renderer/pages/`, `src/renderer/services/`, `src/renderer/workers/`.
- `src/shared/ipc/{define.ts,types.ts,schemas/ipcSchemas.ts,errors/IpcError.ts}`, `src/main/ipc/IpcApiService.ts`, `src/main/ipc/handlers/`.
- `src/main/data/db/{DbService.ts,runMigrations.ts,databaseUpgradeWorker.ts,sqliteFunctions.ts}`, `src/main/data/db/schemas/`, `migrations/sqlite-drizzle/` (62 migraciones), `migrations/README.md`.
- `src/main/features/{apiGateway,browser,fileProcessing,knowledge,miniApp,plugins}/`, `src/main/services/`.
- `electron.vite.config.ts`, `electron.vite.entries.config.ts`, `electron.vite.pi.config.ts`, `electron-builder.yml`, `scripts/packaging/`, `scripts/release/`.
- Documentos: `docs/dev/references/architecture/{README,main-process,renderer,shared-layer,utility-process}.md`, `docs/dev/references/ipc/README.md`, `docs/sandbox/architecture.md`.

**Agentes y runtimes**
- `packages/agent-runtime/`, `packages/agent-runtime-acp/`, `packages/agent-runtime-claude-code/`, `packages/agent-runtime-codex/`, `packages/agent-runtime-cursor/`, `packages/agent-runtime-pi-acp/`, `packages/agent-runtime-pi-durable/`, `packages/agent-behavior/`, `packages/agent-runtime-*-acp/`.
- `src/main/ai/runtime/{types.ts,registry.ts,registerDrivers.ts,LocalRuntimeDriver.ts}`, `src/main/ai/runtime/{acp,claudeCode,codex,cursor,piDurable,cli,terminal,fork}/`.
- `src/main/ai/agentSession/AgentSessionRuntimeService.ts` y módulos asociados; `src/main/ai/agents/`.
- `src/shared/data/api/schemas/agents.ts`, `src/shared/data/presets/localAgents.ts`, `src/shared/ai/agentRuntimeCapabilities.ts`, `src/main/ai/runtime/acp/acpPresets.ts`.
- `resources/builtin-agents/{cherry-assistant,cherry-support,cherry-doctor}/agent.json`, `src/main/ai/agents/builtin/builtinAgentCapabilities.ts`.
- `src/main/ai/channels/`, `src/main/ai/agents/{AgentJobsService,agentTaskJobHandler,runAgentTask}.ts`.
- Documentos: `docs/dev/references/ai/{adding-a-runtime,local-agent-runtime,agent-session-runtime,agent-session-architecture,agent-lifecycle,agent-loop,tool-approval}.md`.

**Proveedores y modelos**
- `packages/provider-registry/{data/providers.json,data/models.json,data/provider-models.json,src/registry.ts,src/registry-loader.ts,src/schemas/,src/providers/,src/creators/}`.
- `packages/aiCore/src/core/providers/core/{ExtensionRegistry.ts,ProviderExtension.ts,initialization.ts}`, `packages/aiCore/src/core/runtime/{executor.ts,voice.ts}`, `packages/ai-sdk-provider/src/cherryin-provider.ts`.
- `src/main/ai/provider/{endpoint.ts,config.ts,extensions.ts,listModels.ts,factory.ts,custom/...}`, `src/main/ai/types/merged.ts`.
- `src/main/data/services/{ProviderRegistryService,ProviderService,ModelService}.ts`, `src/main/data/db/schemas/{userProvider,userModel}.ts`.
- `src/main/ai/localModel/`, `src/main/ai/voice/`, `src/main/features/fileProcessing/processors/`, `src/main/services/webSearch/`, `packages/web-search/`.
- `src/main/services/{CherryInModelSyncService,ProviderRegistryUpdaterService,cherryCloud/}`, `src/main/features/apiGateway/errors.ts` (comentario llama.cpp).
- Documentos: `docs/dev/references/provider-model/provider-registry.md`, `docs/dev/references/ai/{adapter-family,provider-resolution,local-models}.md`.

**Skills, MCP, plugins y sandbox**
- `src/main/ai/skills/{SkillService.ts,SkillInstaller.ts,systemSkillSources.ts,skillExportPolicy.ts,skillInstallArchive.ts,piSessionSkills.ts,mcpSkillContent.ts}`, `src/main/utils/markdownParser.ts`, `src/main/utils/builtinSkills.ts`, `resources/skills/`.
- `src/main/ai/mcp/{McpRuntimeService.ts,McpCatalogService.ts,connections/,oauth/,servers/,handlers/extensions/,tasks/,browser*.ts,LocalAgentMcpBridgeService.ts}`, `packages/plugin-sdk/`, `packages/plugins/…` (`plugins/github`, `plugins/vcs`), `src/main/features/plugins/PluginManagerService.ts`, `src/main/services/plugins/PluginRegistryService.ts`.
- `packages/sandbox/`, `src/main/services/SandboxService.ts`, `src/main/services/automation/`, `src/main/features/miniApp/`, `src/main/ai/mcp/McpAppViewService.ts`.
- Documentos: `docs/dev/references/mini-app/*`, `docs/dev/references/security/remote-fetch.md`, `packages/plugin-sdk/README.md`.

**Autenticación**
- `src/main/services/oauth/runtime/{OAuthRuntimeService.ts,PkceOAuthClient.ts,LoopbackCallbackTransport.ts,providerDefinitions.ts,providers/{codex,grok,cherryin}.ts,OAuthTokenStore.ts}`.
- `src/main/services/cherryCloud/{portalSignIn.ts,CherryCloudService.ts,CherryAccountCredentialStore.ts,crypto.ts,cloudOrigin.ts}`, `src/main/services/CopilotService.ts`, `src/main/services/tokenDanceOAuth.ts`.
- `src/shared/data/types/provider.ts` (`AuthConfigSchema`), `src/main/data/services/ProviderService.ts`, `src/main/services/localRuntime/{LocalAgentAuthService,cliAuth,localAgentAuthStatus}.ts`.
- `src/renderer/services/oauth.ts`, `src/renderer/utils/oauth.ts`, `docs/references/ai/provider-integration.md` (Mobile).
- `src/main/ai/mcp/oauth/`, `src/main/services/remoteAccess/` (identidad/tokens).

**Protocolos remotos**
- `packages/remote-protocol/{README.md,package.json,src/,tests/}`, `packages/remote-transport/{README.md,package.json,src/,tests/}`.
- `src/main/services/remoteAccess/{README.md,RemoteAccessService.ts,RemoteConnection.ts,RemotePairing.ts,RemoteTokens.ts,RemoteAdvertisement.ts,relayConnection.ts,relayHostKey.ts,relayAdmission.ts,p2pConnection.ts,agentHandlers.ts,agentJournal.ts,agentSubscriptions.ts,agentQueries.ts,agentTaskQueries.ts,RemoteUploads.ts,AttachmentPresenceService.ts,deviceIdentity.ts,identityFiles.ts,OfficialRelayAccessService.ts}`.
- `src/main/data/services/{ApiGatewayPairedDeviceService,RemoteCommandService}.ts`, `src/main/features/apiGateway/providerExport.ts`.
- Mobile: `src/backend/services/desktopConnections/`, `src/backend/services/remoteAgent/`, `modules/{remote-discovery,relay-socket}`, `src/backend/services/cloud/officialRelayGrant.ts`.
- Documentos: `docs/dev/references/api-gateway/{README,remote-agent-access,remote-connectivity}.md`, `docs/references/remote-access/*.md` (Mobile), `docs/dev/references/ai/remote-agent-{access,sequences,implementation,testing}.md`.

**Actualizaciones**
- `src/main/services/AppUpdaterService.ts`, `dev-app-update.yml`, `patches/electron-updater-npm-6.7.0-47b11bb0d4.patch`, `src/main/data/migration/{legacyUpgrade,legacyBridgeInstaller,legacyBridgeTargets.json}.ts`.
- `scripts/release/*`, `.github/workflows/*release*`, `docs/dev/contrib/{app-upgrade,release-workflow,linux-packaging}.md`.
- Mobile: `app.json`, `app.config.ts`, `eas.json`, `scripts/publishUpdate.ts`, `src/backend/services/appUpdate/`, `modules/app-update`, `docs/guides/{app-updates,cloud-releases,local-builds}.md`.

**Multiplataforma**
- `package.json` (Desktop/Mobile), `electron-builder.yml`, `scripts/packaging/{before-pack,after-pack,win-sign,mac-sign,notarize}.js`, `scripts/download-binaries.js`, `native/`, `resources/`.
- `pnpm-workspace.yaml` (Desktop/Mobile), `migrations/`, `modules/` (Mobile), `plugins/`/`scripts/with*.js`, `docs/guides/development.md`, `docs/dev/contrib/linux-packaging.md`.

**Documentación general**
- `docs/dev/references/api-gateway/README.md`, `docs/dev/references/ai/README.md`, `docs/dev/references/architecture/*`, `docs/website/content/**`, `docs/references/*` (Mobile), `.agents/notes/{proposed,implemented}/**` (notas de diseño con estado).

## Anexo B — Decisiones abiertas y siguiente paso

| ID | Decisión abierta | Por qué bloquea | Fase / gate |
|---|---|---|---|
| D1 | **Contrato de CHATSY HOME**: API, transporte, auth, identidad, versionado, capacidades y modelo de datos. | Sin contrato no se puede implementar el adaptador ni la integración de memoria/MAGI. No se modifica CHATSY HOME por iniciativa propia. | Fase 3 / G3 |
| D2 | **Alcance de MAGI**: qué hace, cómo se integra, qué comparte con CHATSY HOME. | Determina si MAGI es servicio, agente, capa de orquestación o UI y qué contratos requiere. | Fase 4 / G4 |
| D3 | **Marca e identidad**: `appId`, `productName`, protocolo `chatsy://`, compatibilidad con `cherrystudio://`, GUID NSIS, iconos, texto legal. | Afecta a build, actualizaciones in-place, deep links, callbacks OAuth y cumplimiento de marcas. | Fase 1 / G1 |
| D4 | **Feeds de actualización y firma**: URL del feed CHATSY, `release-history.json`, certificados Windows/macOS, notarización, certificados Android/iOS, cuentas EAS/tiendas. | Sin ello no se pueden publicar actualizaciones propias ni firmar artefactos. | Fase 1/8 / G1, G8 |
| D5 | **Relay CHATSY**: usar Relay oficial Cherry Cloud (dependencia de cuenta/suscripción Cherry) o desplegar Relay autoalojado compatible. | Define la infraestructura de conectividad fuera de LAN/VPN y la dependencia de terceros. | Fase 2 / G2 |
| D6 | **llama.cpp/Qwen local**: arquitectura (servidor gestionado vs runtime nativo), modelos Qwen objetivo, cuantizaciones, hardware mínimo, backends (CPU/GPU), si Android ejecuta local o usa Desktop remotamente. | Cambia el diseño del proveedor, el empaquetado, el tamaño de distribución y los requisitos de sistema. | Fase 6 / G6 |
| D7 | **Memoria compartida**: qué se comparte, ámbitos, formato, sincronización/conflicto, cifrado, retención, consentimiento. | Determina el diseño de almacenamiento, protocolo y privacidad. | Fase 5 / G5 |
| D8 | **Command Code GOAT / OpenCode / proveedores remotos**: definición exacta de GOAT, API/contrato, autenticación oficial, límites y condiciones de servicio. | Sin contrato y revisión de ToS no se debe integrar ni automatizar. | Fase 7 / G7 |
| D9 | **Estrategia de versiones de paquetes compartidos**: publicar prereleases npm propias, mantener versiones Cherry o usar artefactos locales empaquetados durante el desarrollo. | Determina el flujo de trabajo Desktop↔Mobile y el CI de compatibilidad. | Fase 2 / G2 |
| D10 | **Cumplimiento AGPL**: cómo se ofrece la fuente a usuarios de red, avisos y política de distribución de builds CHATSY. | Requisito legal para distribuir/modificar el software. | Fase 1 / G8 |
| D11 | **Entorno Ubuntu (ROG Ally X)**: verificar toolchain, Docker, Android SDK, acceso a repos y firma en ese entorno. | El entorno principal de NOVA debe ser validado antes de Fase 1. | Fase 0 / G0 |

**Siguiente paso operativo:**

1. El propietario revisa este documento y decide sobre los gates **G0** (aprobación de la Fase 0) y las decisiones D1–D11 que desee adelantar.
2. Si se aprueba G0, NOVA ejecuta la Fase 0 sin modificar código funcional: ramas/protecciones, documento de cambios, workflow de sincronización, línea base de tests y verificación Ubuntu.
3. No se inicia ninguna modificación estructural (Fases 1–9) hasta recibir aprobación explícita.

**Estado de esta entrega:** auditoría completada; único artefacto escrito: `CHATSY_STUDIO_MASTER_AUDIT.md`. No se modificó código fuente, configuración, credenciales ni repositorios upstream. No se ejecutaron operaciones destructivas. Las pruebas de build/E2E quedan planificadas para las fases indicadas (la sesión fue de auditoría estática).

---

*Fin de CHATSY_STUDIO_MASTER_AUDIT.md*

