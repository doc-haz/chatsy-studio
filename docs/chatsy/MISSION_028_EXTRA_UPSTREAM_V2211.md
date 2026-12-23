# CHATSY STUDIO — MISIÓN 028: UPSTREAM SELECTIVE INTEGRATION v2.2.11

**Agente responsable:** EXTRA  
**Repositorio:** `C:\Azuara\Chatsy Studio-v040`  
**Rama:** `mission028-upstream-v2211`  
**Rama base:** `mission027-functional-portable`  
**Base / checkpoint:** `1f61790fc021a704ca85ade9eae1df2aad13ea5d`  
**Versión resultante:** CHATSY STUDIO **v0.4.3**  
**Upstream objetivo:** Cherry Studio **v2.2.11** (`6db105e3e575aae1e969d04e8d0c827e26f1f48a`)  
**Base upstream real verificada:** Cherry Studio **v2.2.10** (`0621bfa4faa18e20ebb053825ed73731bf60d126`)  
**Fecha:** 2026-12-23

---

## 1. DICTAMEN FINAL

**`FUNCTIONAL ACCEPTANCE APPROVED WITH MINOR LIMITATIONS`**

CHATSY STUDIO v0.4.3 quedó actualizado selectivamente sobre Cherry Studio v2.2.11, con código integrado, pruebas focalizadas aprobadas y un artefacto portable Windows x64 nuevo y verificado en ejecución real aislada. Se preservaron íntegramente las funcionalidades propias de CHATSY y los artefactos v0.4.1/v0.4.2. Las limitaciones reales (entorno Linux no disponible, pruebas de ejecución real sólo en Windows, diferimiento razonado de #28717/0065 y fallos preexistentes ajenos) se documentan en la sección 11.

**ALWAYS PORTABLE. ALWAYS UPDATED. ALWAYS YOURS.**

---

## 2. PROTECCIÓN DEL CHECKPOINT Y PUNTO DE PARTIDA

- Worktree base verificado limpio en `mission027-functional-portable`, HEAD `1f61790fc021a704ca85ade9eae1df2aad13ea5d`.
- Se creó la rama local independiente `mission028-upstream-v2211` antes de modificar código.
- No se realizó push, publicación de release ni modificación destructiva de checkpoints históricos.

### Preservación de artefactos anteriores

| Artefacto | Bytes | SHA-256 verificado | Estado |
|---|---:|---|---|
| `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.zip` | 449,461,204 | `960e0e766ff7ae238b784f32f8b701652819fc81449fc8a84f9e6f845b8fd58d` | **Preservado sin cambios** |
| `dist/CHATSY-STUDIO-0.4.2-win-x64-portable.zip` | 449,487,837 | `1f8e207997077b02e1ec30355de9fc68061701157976fe5ac184eb7d64b31368` | **Preservado sin cambios** |

Los SHA-256 coinciden exactamente con los valores esperados de la misión. Los archivos de checksums históricos (`SHA256SUMS-0.4.1.txt`, `SHA512SUMS-0.4.1.txt`, `SHA256SUMS-0.4.2.txt`, `SHA512SUMS-0.4.2.txt`) no fueron modificados.

### Base upstream real

- `git ls-remote --tags upstream` y fetch de `v2.2.11`: tag `v2.2.11` → commit `6db105e3e575aae1e969d04e8d0c827e26f1f48a`.
- `v2.2.10` → `0621bfa4faa18e20ebb053825ed73731bf60d126`, coincidente con la base documentada de CHATSY v0.4.x.
- Rango evaluado: `0621bfa4...6db105e...` = **163 commits**.
- Se verificó el diff acumulado frente a v2.2.10 y las modificaciones propias de CHATSY para evitar duplicar parches ya presentes y detectar conflictos reales.

---

## 3. EVALUACIÓN FUNCIONAL DE LOS 163 COMMITS UPSTREAM

Se evaluó el rango completo `v2.2.10..v2.2.11` agrupándolo funcionalmente. La integración es selectiva: no se hizo merge ni cherry-pick indiscriminado del rango. Cada unidad relevante recibió una disposición:

### 3.1 ADOPT / ADAPT — P0 (ALWAYS PORTABLE / estabilidad crítica)

| Unidad upstream | Commits upstream | Disposición | Implementación local |
|---|---|---|---|
| Saneamiento de variables de entorno con bytes NUL y arranque de procesos secundarios Windows | `df23cb449b` (backport #29747, fuente #29729) | **ADOPT** con resolución de conflicto en `main.ts` | `sanitizeProcessEnv` en preboot antes de `app.setName`, `assertPortableStorageReady`, resolución de paths y cualquier spawn; `sanitizeSpawnEnv`/`sanitizeSpawnEnvWithReport`; aplicado en `shellEnv`, `mcpLaunch`, `ManagedProcess`, `ClaudeCodeProcessManager`, `createUtilityProcessEnvironment`, `processRunner` y `runInstallScript`. Se preservó el gate portable fatales de CHATSY. |
| Recuperación de capacidad del scope de terminal tras limpieza confirmada | `9381b66cc2` | **ADOPT** con adaptación | `native/terminal-scope/terminalScope.c`, `terminalScopeWindows.c`, `TerminalService`, `ManagedProcess`, `TerminalHost`; se conservó el decodificador UTF-8 incremental (`StringDecoder`) de CHATSY. Se portó el emisor `resourceStates`/`onResourceState` requerido desde la porción de terminal de `dc05a7dfee`. Se retiraron los fixtures TLA que dependían de la dependencia diferida `tla` (ver §11). |
| Empaquetado Linux de binding `node-pty` | `43fae00043` (#29585) | **ADOPT** | Filtro de `before-pack.js` conserva `node-pty/lib/index.js` y `prebuilds/linux-<arch>/pty.node`; prueba `package-contents.test.ts` adaptada/actualizada. Se preservó el renombrado CHATSY `chatsy-speech.exe`. |
| Presupuesto de contexto, `/context` y compactación | `60f19b5a4a` (#29415 / #29363) | **ADOPT** | Ventana completa como denominador compartido; reserva de salida visible; presupuesto de compactación único; fallos de compactación visibles y fail-open en chat; aviso de modelo de compresión; Claude Code control budget. Paridad es-MX/es-ES añadida. |
| Avisos repetidos de compactación | `7547c37bd3` (#29579) | **ADOPT** | Deduplicación de avisos de compactación en respuestas restauradas. |
| Separación de información interna del historial visible | `75e5757bc2` (backport #29746 / #29739) | **ADOPT** | Filtro de entradas meta/compactación internas en Claude Code (`projection.ts`, `archive.ts`) y entradas no-dialogue en Pi Durable (`content.ts` `isProjectedEntry`). Conflicto resuelto preservando el criterio de CHATSY. |
| Recuperación de control Claude Code | `6db105e3e5` (backport #29751 / #29743 + #29749) | **ADOPT** | Seguimiento de inputs activos, rechazo de resultados vacíos/obsoletos, coalescencia de notificaciones y AI StreamWait. Clave nueva es-MX añadida. |
| Pi Durable: comandos Bash largos tras espera en primer plano | `c01ee5f822` (#29593) | **ADOPT** | Promoción a tarea en segundo plano tras `PI_SHELL_TIMEOUT_SECONDS`; herramientas `shell_task_*` y entrega de finalización. |
| Empaquetado: conservar nombres de clase en bundles | `ac56353e21` (#29715) | **ADAPT parcial** | Se aplicó únicamente `keepNames` en `electron.vite.config.ts` (main/preload/renderer/workers) para evitar fallos de constructor.name en dependencias empaquetadas y PDF.js. Los cambios de Telegram y rutas de agentes de ese backport quedaron diferidos por no ser prioritarios. |
| Recuperación de conexiones relay WebSocket | `52d3a37354` (#29391) | **ADOPT** | Listener de error permanente en socket relay antes de apertura. |

### 3.2 ADOPT / ADAPT — P1 (estabilidad funcional)

| Unidad upstream | Commits upstream | Disposición | Implementación local |
|---|---|---|---|
| Descargas de modelos locales bloqueadas | `584d92beef` (#29279) | **ADOPT** | Timeout de intentos de espejo y recuperación por fallback/regional. |
| Sesiones HTTP MCP remotas expiradas | `ae23b5ba71` (#29640) | **ADOPT** | Detección de expiración por health probe 404 y reinicialización de sesión. |
| Eventos/wakeups MCP duplicados | `8a4e7f16f9` (#28384) | **ADOPT** | Partición de input requests antes de persistir estado; limpieza de `pendingWakeStatus`/`lastWokeStatus`; guardas contra wakes duplicados. |
| Identificación de Skills ZIP locales | `5bc798a51b` (#29428), `98253c7b4a` (#29500), `fee1ee5a50` (#29572) | **ADOPT** | Clasificación local/marketplace/system correcta para wrappers de archivo, ZIPs con ID de nombre y IDs `skill-system-*` con namespace local. |
| Migración `0065_plugin_ownership.sql` / #28717 completo | `12e8e56095` (#28717) y seguimiento `4a782e03f3` | **DEFER** (evaluado y no incorporado) | Ver evaluación específica en §4. |
| Revocación efectiva de herramientas de plugins deshabilitados | `12e8e56095` + existentes de CHATSY | **ALREADY PRESENT / ADAPT** | El flujo existente ya hace cascada de `setEnabled(false)` a MCP (`reconcilePluginServers`, `effectiveActive` en SQL, `activeMcpServer` en tiempo de ejecución, bloqueo de snapshots stale en `McpRuntimeService`) y Skills (`setPluginSkillsEnabled`), verificado por `PluginManagerService.test.ts` y `McpRuntimeService.test.ts`. Se adoptaron además bloqueos de UI: `4e0e3aa447` (#29580, `SkillDetails`), `93fb57436d` (#29658, toggle de lista y motivo compartido), `5ce42cb747` (schemas + lock). |
| Revisión de plugins/stdio y schemas | `cdd5b60aa3` (#29573), `e790479bc0` (#29531), `c4e88e016a` (#29583) | **ADOPT/ADAPT** | Preservación de límites de argumentos con `quoteShellToken`, layout de endpoint MCP en ventana estrecha y rechazo de rangos de engine malformados en schemas. Se restauró la prueba de regresión de `PluginInstallReviewDialog`. |
| Separación de información interna / historial | `75e5757bc2` | **ADOPT** | Ver §3.1. |
| MCP manifest con argumentos `..` | `97bce05bf1` (#29449) | **ADOPT** | Rechazo de argumentos bare parent-directory. |
| Enmascarado de URLs en JSON serializado | `36948a1ead` (#29586) | **ADOPT** | `redactJsonUrls` en `redaction.ts`, preservando el endurecimiento CHATSY previo. |
| Claves API en Web Search | `a740918aa8` (#29599) | **ADOPT** | `joinApiKeyString` seguro. |
| Validación de argumentos de tareas programadas | `f8587d2cac` (#29400) | **ADOPT** | Rechazo de argumentos desconocidos antes de persistir. |
| `fd40ffb84c` (#29589) | `fd40ffb84c` | **ALREADY PRESENT / EMPTY** | El commit no tiene diff efectivo en el rango/tag (mismo árbol que su padre); no requería acción. |

### 3.3 ADOPT / ADAPT — P2 (experiencia, proveedores y modelos)

| Unidad upstream | Commits upstream | Disposición | Implementación local |
|---|---|---|---|
| Orden persistente de modelos favoritos | `e1c23e1539` (#29639) | **ADOPT** | Reordenamiento por arrastre/teclado, persistencia por API de pins, orden de favoritos ocultos preservado. |
| Correcciones Markdown | `647c2f46e8` (backport #29750 / #29719 + #29720) | **ADOPT** con adaptación | `rehype-harden-markdown` tolera transformers in-place que devuelven `undefined`; etiquetas de herramientas shell/terminal añadidas en 19 locales + es-MX. Se eliminó la prueba upstream de release notes 2.2.9 (no existe en el historial CHATSY). |
| Nuevos modelos y capacidades | `07db14c389` (#29581), `03f3d58ca5` (#29636), `25e26ac48f` (#29617) | **ADOPT** con adaptación | Kimi K3.2 Flash; Claude Opus 5.6/Sonnet 5.6; resolución de `apiModelId` vacío para billing por defecto. Se preservaron OpenDesign/SiliconFlow en `provider-models.json` y se recalculó el hash de versión del artefacto. |
| Parámetros de razonamiento Gemini/Anthropic | `149c406ecb` (#27468), `10900a54bd` (#29577), `81a9b683b8` (#23750) | **ADOPT** | Normalización de ThinkingLevel (enum y numérico) y rechazo local de `thinking.type=adaptive` con `budget_tokens` en endpoint Anthropic. Paridad es-MX/es-ES para `error.adaptive_thinking_budget`. |
| Providers/schema/herramientas | `c12fe03d82` (#29467), `6cb02b0847` (#29584), `98c1f48270` (#23749), `c4d69bdfb0` (#29009), `af53aba98f` (#29630) | **ADOPT** | Temperatura de proveedores copiados (DashScope/Zhipu), IDs de recursos anidados malformados, eliminación de `additionalProperties` vacío, códigos estructurados de error de validación y OAuth de Copilot copiado. |
| OpenRouter y descubrimiento dinámico | Sin commits dedicados en el rango | **ALREADY PRESENT** | Se conservó la identidad CHATSY de OpenRouter, CHATSY HOME opcional, OpenDesign y descubrimiento dinámico; validado con `chatsy:providers:check` y catálogo de proveedores en el artefacto. Los arreglos generales de providers/schema adoptados benefician la compatibilidad OpenAI-compatible/OpenRouter. |

### 3.4 DEFER — aplazamientos justificados

- **#28717 completo (`12e8e56095`) y migración `0065_plugin_ownership.sql`**: ver §4.
- **Nuevas aprobaciones automáticas de herramientas**: parte de #28717 y cambios de approval; explícitamente diferido por misión hasta verificar comportamiento.
- **Qwen Token Plan (`de00286b96`)**: proveedor nuevo diferido por instrucción.
- **Intelligence Monitor / exportación de estadísticas (`bfd2ec9c8a`, #29187)**: POST-v1.0.0, diferido por instrucción.
- **#29631 (`dc05a7dfee`) completo (Pi Durable resume reply tras background Bash)**: se adaptó únicamente el emisor `resourceStates`/`onResourceState` de `TerminalService` necesario para la limpieza de terminal; el resto de la funcionalidad, parche de dependencia y `pnpm-lock` quedó diferido para no ampliar alcance ni introducir cambios de dependencias.
- **#29629 (`8df00446e9`, Codex prompt cache affinity)**: requiere parche de dependencia y cambios de lockfile; diferido.
- **#29655 (`34900472d5`, upgrade SDK Claude Code 0.3.355)**: actualización de dependencia diferida.
- **#29622 (`7fb585d6d7`, estados idle/active y workbench)**: refactor amplio de UI/estado (60 archivos) no prioritario; diferido.
- **#23558 (`07f99c17a7`, bloqueo de envío con modelos no-chat)**: gating amplio de composer/UI; diferido.
- **#29187 uso/exportación**, **#29688 pins por defecto**, **#29685 icono**, **#29689 avatars**, **#29637 chat tools**, **#29664 composer**, **#29677 selector**, **#29679/#29665/#29666/#29656 workbench**, **#29687/#29694/#29684 i18n**, **#29695 QA i18n**, **#29699?/release workflows**, y el resto de cambios de UI/phone-remote/knowledge/archive/telegram**: diferidos por no ser objetivos de esta actualización selectiva y para evitar regresiones en CHATSY.

### 3.5 REJECT — incompatibles con objetivos CHATSY

- **CherryIN / Cherry Cloud / facturación propietaria Cherry / servicios comerciales Cherry**:
  - `b8b9b084ab` (reconocer proveedores CherryIN copiados para firmas vacías) — **REJECT** por acoplamiento propietario CherryIN.
  - `48074d0fcb` (Cherry Cloud account-read budgets) — **REJECT** por Cherry Cloud.
  - `8077c1321d` (tasas provider-billing) — no adoptado; no se añaden dependencias de facturación propietaria Cherry.
- Se retiraron los `.changeset` de upstream y no se incorporaron flujos de release/publicación Cherry.
- CherryIN no está en `providers.json` de CHATSY; `chatsy:providers:check` confirma catálogo CHATSY sin credenciales ni servicios Cherry.

---

## 4. EVALUACIÓN DE `0065_plugin_ownership.sql` Y REVOCACIÓN DE PLUGINS

Se revisó `migrations/sqlite-drizzle/0065_plugin_ownership.sql` y el alcance de #28717 (`12e8e56095`):

- La migración crea tablas `plugin`/`mcp_tool`, altera `mcp_server` (`is_session`), reconstruye `plugin_component`, `plugin_installation`, `plugin_entity_state`, `plugin_kv` y `plugin_secret`, migra datos de `plugin_installation`/`plugin_component`/`mcp_server`/`agent_global_skill`, elimina columnas (`source_plugin_id`, `disabled_tools`, `disabled_auto_approve_tools`) y añade FKs/cascadas.
- Su uso seguro depende de la totalidad del modelo de datos y runtime de #28717 (built-in plugins, `PluginService`, `McpToolService`, aprobaciones unificadas, proyecciones, claves de preferencias nuevas, cambios de `McpServerService` y adaptadores Claude/Pi). Aplicarla aisladamente sobre v0.4.2 rompería el esquema esperado por el runtime actual y expondría datos entre perfiles/perfiles portables si no se valida Profile Manager y la base existente.
- **Decisión:** **NO incorporar 0065** en esta misión; se mantiene el esquema actual (migraciones 0001–0064 sin cambios) y se difiere #28717 completo hasta una misión dedicada con pruebas de migración desde v0.4.2 y aislamiento de perfiles.
- **Verificación de compatibilidad:** `git diff` de `migrations/` vacío; `pnpm run db:migrations:check` OK (`drizzle-kit check` + `check-migration-journal.ts --future`); el perfil v0.4.2 existente abrió correctamente en el artefacto v0.4.3 tras traslado, sin errores de BD (`app-error*.log` 0 bytes).
- **Revocación efectiva ya existente:** al deshabilitar un plugin instalado, `PluginManagerService.setEnabled(false)` actualiza `install_state` y ejecuta `McpRuntimeService.reconcilePluginServers` + `skillService.setPluginSkillsEnabled`. `McpServerService` calcula `effectiveActive` con join a `plugin_installation`, `activeMcpServer`/`execute` reverifican el servidor en vivo, `McpRuntimeService.callToolByServer` rechaza snapshots stale y `McpCatalogService` vacía capacidades al deshabilitar; `PluginManagerService.test.ts` y `McpRuntimeService.test.ts` cubren la cascada y el bloqueo de snapshots. Se adoptaron además los bloqueos de UI de toggles de Skills (`4e0e3aa447`, `93fb57436d`) para evitar cambios silenciosos de preferencias mientras el plugin padre está deshabilitado.

---

## 5. CONFLICTOS RESUELTOS

| Archivo / commit | Conflicto | Resolución |
|---|---|---|
| `electron-builder.yml`, `resources/cherry-studio/release-history.json` (backports `df23cb449b`, `75e5757bc2`, `6db105e3e5`) | Notas/historial de release CHATSY vs upstream | Se preservó íntegramente el contenido CHATSY (HEAD) y se actualizó después a 0.4.3 con notas propias. |
| `src/main/main.ts` (`df23cb449b`) | Nuevo `sanitizeProcessEnv()` frente al gate `assertPortableStorageReady` de CHATSY | Se mantuvieron ambos: `sanitizeProcessEnv()` primero, luego `app.setName`, `assertPortableStorageReady` y `resolveUserDataLocation`. |
| `src/main/services/terminal/TerminalService.ts` (`9381b66cc2`) | Log/estado de limpieza + `resourceStates` ausente | Se tomó la lógica de recuperación de upstream conservando `StringDecoder`; se añadió el emisor `resourceStates`/`onResourceState` y su disparo en actualizaciones de estado. |
| `packages/agent-runtime-pi-durable/src/content.ts` (`75e5757bc2`) | Filtro de entradas internas CHATSY vs `isProjectedEntry` | Se adoptó `isProjectedEntry`; se añadió adaptación del test para no depender de `shellTaskNotification` de #29631 diferido. |
| `src/renderer/i18n/locales/*.json` (`60f19b5a4a`, `6db105e3e5`, `647c2f46e8`) | Claves nuevas vs traducciones/marca CHATSY | Se conservaron valores CHATSY existentes y se añadieron sólo las claves nuevas de cada commit; se añadieron traducciones es-MX/es-ES y se verificó `chatsy:i18n:check`. |
| `packages/provider-registry/data/provider-models.json` (`03f3d58ca5`) | Solapamiento con OpenDesign/SiliconFlow de CHATSY y hash de versión | Se mantuvieron las altas CHATSY, se integraron las altas Claude 5.6 y se recalculó el hash canónico (`a16da83ad2ea4e2c`). |
| `src/renderer/components/extensions/PluginInstallReviewDialog.tsx` y su test (`cdd5b60aa3`) | Conflicto modify/delete de test y layout de envoltura de #29531 | Se adoptó también el layout `e790479bc0` (#29531) para que la prueba de regresión y la UI coincidan; se restauró el test. |
| `src/renderer/components/__tests__/UpgradeReleaseNotes.test.tsx` (`647c2f46e8`) | Prueba de release notes 2.2.9 inexistente en historial CHATSY | Se retiró únicamente esa prueba upstream; las pruebas CHATSY existentes permanecen. |
| `src/main/ai/runtime/__tests__/connections.test.ts` y mocks de Electron de pruebas (`settingsBuilder`, `ExternalMcpConnection`) | Mocks mínimos upstream no contemplaban `app.getPath`/`isPackaged` de CHATSY portable | Se ampliaron los mocks de prueba y se hizo locale-aware la expectativa del diagnóstico de adaptive thinking. |
| Fixtures TLA (`scripts/__tests__/terminalCleanupModel.test.ts`, `tests/fixtures/terminal/*`) | Dependencia dev `tla` introducida por #28717 no integrado; stack overflow en Windows | Se retiraron los fixtures/pruebas TLA de esa porción; se conservaron las pruebas nativas de terminal y el código de cleanup. Documentado en limitaciones. |

---

## 6. ARCHIVOS MODIFICADOS

Resumen del diff de integración `1f61790fc0..8675235b8b`: **221 archivos cambiados, +9,652 / -674 líneas** (sin contar este informe ni la evidencia nueva). No se modificaron `pnpm-lock.yaml` (sin nuevas dependencias) ni `migrations/`.

Áreas principales:

- **Portable/runtime y procesos:** `src/main/core/preboot/sanitizeProcessEnv.ts`, `src/main/utils/env.ts`, `processRunner.ts`, `shellEnv.ts`, `src/main/main.ts`, `src/main/core/utilityProcess/host/environment.ts`, `src/main/services/terminal/TerminalService.ts`, `ManagedProcess.ts`, `TerminalHost.ts`, `native/terminal-scope/terminalScope.c`, `terminalScopeWindows.c`, `scripts/packaging/before-pack.js`, `electron.vite.config.ts`.
- **Contexto/compactación y agentes:** `packages/agent-runtime-claude-code/src/contextUsage.ts`, `owner.ts`, `types.ts`, `archive.ts`, `projection.ts`, `control.ts`, `packages/agent-runtime-pi-durable/src/content.ts`, `src/main/ai/streamManager/AiStreamManager.ts`, `context/PersistentChatContextProvider.ts`, `ChatContextProvider.ts`, `src/main/ai/runtime/aiSdk/params/features/inLoopCompaction.ts`, `src/main/ai/runtime/claudeCode/*`, `src/main/ai/agentSession/AgentSessionRuntimeService.ts`, `src/main/ai/utils/compactionFailureReason.ts`, `src/shared/ai/compaction.ts`.
- **MCP/descargas/plugins/skills:** `src/main/ai/mcp/McpRuntimeService.ts`, `McpCatalogService.ts`, `connections/ExternalMcpConnection.ts`, `mcpLaunch.ts`, `tasks/McpTaskService.ts`, `tasks/taskFormatting.ts`, `src/main/ai/localModel/acquisition/downloadEngine.ts`, `src/shared/utils/pluginClassification.ts`, `src/main/utils/mcpPackageManifest.ts`, `src/main/features/plugins/*`, `src/renderer/utils/skillGlobalToggle.ts`, `src/renderer/pages/extensions/skills/SkillDetails.tsx`, `src/renderer/components/resourceCatalog/catalog/ResourceCards.tsx`, `src/renderer/components/extensions/PluginInstallReviewDialog.tsx`, `scripts/official-plugins/schemas.ts`.
- **Proveedores/modelos/params/UI:** `packages/provider-registry/data/models.json`, `provider-models.json`, `src/creators/anthropic.ts`, `moonshot.ts`, `src/providers/anthropic.ts`, `claude-code.ts`, `src/patterns/*`, `src/main/ai/provider/config.ts`, `src/main/ai/utils/modelParameters.ts`, `toolSchema.ts`, `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts`, `customParamsFetch.ts`, `features/toolSchemaCompatibility.ts`, `src/main/ai/runtime/localAgentModelMetadata.ts`, `src/main/features/apiGateway/adapters/converters/providerOptionsMapper.ts`, `GeminiMessageConverter.ts`, `src/renderer/components/ModelSelector/*`, `src/renderer/hooks/usePins.ts`, `packages/ui/src/components/composites/markdown/plugins/rehype-harden-markdown.ts`, `src/renderer/components/settings/WebSearchSettings/*`, `src/shared/utils/redaction.ts`, `src/shared/utils/providerBillingDefaults.ts`, `src/shared/ai/providerError.ts`.
- **i18n (38 archivos):** `src/main/i18n/locales/*.json` y `src/renderer/i18n/locales/*.json` (incluidos `es-mx.json`/`es-es.json` para nuevas claves).
- **Versión/identidad/release:** `package.json`, `src/shared/utils/constants.ts`, `resources/builtin-agents/cherry-assistant/product-manifest.json`, `resources/cherry-studio/release-history.json`, `electron-builder.yml`, `docs/chatsy/IDENTITY.md`.
- **Pruebas y documentación upstream:** suites de `contextUsage`, `projection`, `archive`, `control`, `downloadEngine`, `McpRuntimeService`, `McpTaskService`, `settingsBuilder`, `inLoopCompaction`, `PersistentChatContextProvider`, `PluginManagerService`, `SkillDetails`, `ResourceGrid`, `ModelSelector`, `PluginInstallReviewDialog`, `builtinTools`, markdown, schemas, package contents, etc.; referencias de `docs/dev/references/ai/*` y notas de `.agents` incorporadas con los commits upstream.

---

## 7. PRUEBAS EJECUTADAS Y RESULTADOS REALES

Entorno: Windows 11 x64, Node **v26.15.1**, pnpm **12.6.0**, ejecución sin elevación (Medium Mandatory Level; grupo Administradores sólo denegar).

| Verificación | Comando / alcance | Resultado real |
|---|---|---|
| Build + empaquetado portable | `pnpm run chatsy:portable:build` (incluye `build:agent-runtimes`, `typecheck`, electron-vite build y utility process, electron-builder y ZIP) | **OK**; ZIP 0.4.3 generado, checksums escritos |
| Typecheck Node/Web y paquetes | `pnpm run typecheck` (dentro del build y ejecución previa) | **OK**, sin diagnósticos |
| Pruebas main focalizadas P0/P1/P2 | 15 archivos: `sanitizeProcessEnv`, `env`, `processRunner.native`, `processRunner.windows`, `McpRuntimeService`, `ExternalMcpConnection`, `McpTaskService`, `downloadEngine`, `PersistentChatContextProvider.compaction`, `inLoopCompaction`, `settingsBuilder`, `AgentSessionRuntimeService`, `customParamsFetch`, `buildAgentParams`, `PluginManagerService` | **15/15 archivos: 1,239 pass / 2 skipped / 0 fail** |
| Pruebas renderer focalizadas | 15 archivos: `AgentContextUsageSummary`, `CompactionAnchorBlock`, `messagePartLayouts`, `MessagePartsRenderer`, `EditDialogs`, `SkillDetails`, `ResourceGrid`, `PluginInstallReviewDialog`, `builtinTools`, `AppMarkdown`, `UpgradeReleaseNotes`, `pinnedOrder`, `ModelSelector.pinnedReorder`, `useModelSelectorData`, `usePins` | **15/15 archivos: 528 pass / 0 fail** |
| Pruebas agent-runtime | `pnpm exec vitest run --project agent-runtime-claude-code --project agent-runtime-pi-durable` | **70/70 archivos: 861 pass / 0 fail** |
| Pruebas shared | `pluginClassification`, `redaction`, `providerBillingDefaults`, `providerError` | **4/4 archivos: 321 pass / 0 fail** |
| Pruebas UI Markdown | `rehype-harden-markdown.test.ts` | **2 pass / 0 fail** |
| Pruebas scripts | `package-contents.test.ts`, `official-plugins/schemas.test.ts` | **2/2 archivos: 60 pass / 0 fail** |
| Pruebas nativas de terminal (Windows) | `TerminalService.native.test.ts`, `ManagedProcess.native.test.ts`, `TerminalHost.native.test.ts` | **5 pass / 64 skipped (plataforma) / 0 fail**; compilación nativa `terminalScopeWindows.c` OK |
| Provider registry | `pnpm exec vitest run --project provider-registry` | **709 pass / 3 fallos preexistentes** en `catalog-source-sync.test.ts` (ver §9) |
| `connections.test.ts` | suite completa | **287 pass / 1 skipped / 3 fallos preexistentes/entorno Windows** (ver §9) |
| Migraciones | `pnpm run db:migrations:check` | **OK** (`drizzle-kit check`: Everything's fine; journal check OK) |
| Consistencia de versión | `node scripts/chatsy/check-version-consistency.mjs` | **OK 0.4.3 stable** en package/manifest/history/builder/identity/constants |
| Providers CHATSY | `node scripts/chatsy/check-providers.mjs` | **OK** (OpenDesign/OpenRouter/CHATSY HOME y presets validados; sin red) |
| i18n es-MX/es-ES | `node scripts/chatsy/check-es-mx-i18n.mjs` | **OK**: renderer 8,047 claves; main 436 claves |
| Branding | `node scripts/chatsy/generate-branding-assets.mjs --check` | **OK**: 46 assets, 19 recursos |
| Aislamiento de artefacto | `node scripts/chatsy/check-chatsy-artifacts.mjs` sobre `.portable-build/win-unpacked` | **OK**: 20,521 entradas `app.asar`, 432 licencias, 4,585 textos, 14 marcadores prohibidos ausentes |

### Pruebas no ejecutadas / limitaciones de prueba

- No se repitieron las suites completas de componentes no afectados (Mistral Vibe, MCP Python/Pyodide, Profile Manager UI, etc.). Se ejecutaron regresiones focalizadas y smoke real del artefacto.
- Los fallos preexistentes de `BinaryManager.test.ts` y `LocalAgentInstallService.test.ts` documentados en 027G no se repitieron porque sus componentes no fueron modificados; permanecen como antecedente conocido.
- TLA formal model tests de terminal: no se ejecutan; se retiraron por la dependencia dev `tla` (#28717 diferido) y stack overflow en Windows.

---

## 8. EVIDENCIA FUNCIONAL DEL ARTEFACTO

Artefacto probado: `dist/CHATSY-STUDIO-0.4.3-win-x64-portable.zip` (`df104fca...`). Se extrajo en directorios temporales aislados fuera de la instalación personal (`C:\Users\doc_haz\AppData\Local\Temp\opencode\chatsy-m028\app-a`, `app-b`, `app-c`). No se usaron credenciales reales ni solicitudes a servicios externos.

### 8.1 Arranque portable y UI principal (app-a)

- Extracción completa del ZIP; `chatsy-portable.json` presente; `chatsy-data` ausente antes del primer arranque.
- Proceso iniciado desde shell no elevada (Medium Integrity; sin permisos administrativos).
- Onboarding mostrado correctamente ("Bienvenido a CHATSY STUDIO"); se aceptó la Política de privacidad y se eligió **Continuar sin configurar**.
- UI principal: título `CHATSY STUDIO`; barra lateral con orden **Chat** y **Trabajo** adyacentes; página de Trabajo muestra **CHATSY Work** y **CHATSY Support**; Chat muestra "Nueva conversación", compositor y selector de modelos.
- **Credential Vault:** se creó con contraseña sintética; estado **Desbloqueado**; `chatsy-data/credentials/vault.json` (439 bytes) contiene ciphertext/wrapped key sin la contraseña en claro (`Chatsy-Test-028!` no aparece en el archivo).
- **TASTE ENGINE:** panel "Preferencias de Taste" presente; activación explícita de **Motor Taste** y **Aprendizaje de preferencias**; se guardó una preferencia explícita (`language · global · "es-MX"`) visible en "Preferencias activas" y almacenada en `chatsy-data/profile/taste/taste.store.json` (formato `chatsy-taste-store` v2 con registros sellados, 1,476 bytes; sin texto plano de la preferencia).
- **Proveedores:** la pantalla de Servicio de modelos lista CHATSY HOME, OpenRouter, OpenDesign, SiliconFlow, Ollama, LM Studio, entre otros; sin credenciales configuradas.
- `app-error.2026-12-23.log`: 0 bytes.

Evidencias: `docs/chatsy/evidence/mission-028/after-onboarding.png`, `chat.png`, `work.png`, `settings-general-vault.png`, `settings-taste-enabled.png`, `settings-taste-preference.png`, `artifact-smoke-summary.json`.

### 8.2 Traslado de carpeta portable, persistencia y fail-closed (app-a → app-b)

- Se cerró la aplicación y se movió la carpeta portable completa de `app-a` a `app-b`; se relanzó desde la nueva ruta.
- Onboarding no volvió a mostrarse; la ruta anterior se resolvió dinámicamente desde la nueva ubicación.
- El Credential Vault arrancó **Bloqueado**; Taste mostró el mensaje fail-closed **"Desbloquea el Credential Vault para leer o cambiar preferencias."** sin exponer preferencias.
- Tras desbloquear con la contraseña sintética, se verificó que las banderas **Motor Taste** y **Aprendizaje de preferencias** seguían activas y la preferencia activa `language · global · "es-MX"` persistía. Evidencia adicional: `taste.store.json` con registros sellados y `app-error.2026-12-23.log` de 0 bytes.
- Evidencias: `app-b-relaunch.png`, `artifact-smoke-summary.json`.

### 8.3 Aislamiento de perfil nuevo (app-c)

- Se extrajo el ZIP de nuevo en `app-c` (sin `chatsy-data`); al arrancar se mostró onboarding nuevamente y no existía `vault.json`, confirmando aislamiento total respecto de `app-b`.
- Evidencia: `app-c-onboarding.png`.

### 8.4 Otros puntos de aceptación

- **CHAT y CHATSY Work:** verificados en UI real del artefacto (`Chat`/`Trabajo`, `CHATSY Work`, `CHATSY Support`).
- **Agentes y procesos secundarios:** cubiertos por pruebas de `sanitizeProcessEnv`, `env`, `processRunner.native/windows`, `ManagedProcess.env`, `McpLaunch`, `ClaudeCodeProcessManager`, terminal scope/native y Pi Durable; no se ejecutó un agente real con credenciales externas en el artefacto (sin credenciales reales por instrucción).
- **Skills/MCP/Python:** pruebas de clasificación ZIP, MCP runtime/tasks, schemas y proveedores; no se ejecutó Python/Pyodide en vivo en esta misión.
- **Compactación/contexto:** pruebas main/renderer y runtime; UI muestra secciones de Gestión del contexto en Configuración general.
- **Revocación:** cubierta por pruebas de PluginManagerService/McpRuntimeService y bloqueos UI de skills.
- **Migraciones/datos existentes:** el perfil v0.4.2 abrió en v0.4.3 tras traslado sin errores; sin cambios en migraciones.

---

## 9. FALLOS PREEXISTENTES Y EVIDENCIA COMPARATIVA

1. **Provider registry `catalog-source-sync.test.ts` (3 fallos, preexistentes de CHATSY):**
   - `providers.json version identifies its current content`: el archivo base de CHATSY ya almacena `eba3281f90ae7ced` mientras el hash canónico es `8d95e6a056bcec8a` (verificado leyendo el archivo del checkpoint base `1f61790`).
   - `keeps AMD GPU Cloud in the twentieth slot`: el índice 19 del catálogo CHATSY es `amd-tokenlab`, no `radeon-cloud` (también en el checkpoint base).
   - `every src/providers has a providers.json row`: falta `cherryin` en `providers.json` por la retirada deliberada de CHATSY (FT-03 de 027), mientras el código fuente aún conserva el preset; también en el checkpoint base.
   - Los 709 tests restantes de provider-registry pasan, incluidos los nuevos modelos Kimi K3.2 Flash y Claude Opus/Sonnet 5.6.
2. **`connections.test.ts` (3 fallos preexistentes/entorno Windows):**
   - `EPERM: operation not permitted, symlink` al crear symlink en `%TEMP%` (misma clase de limitación Windows sin privilegios documentada en 027G).
   - Diferencia de separador de rutas (`\` vs `/`) en el fixture ACP multi-plan; el propio PR upstream #29581 documenta ese fallo ajeno en Windows.
   - Expectativa de texto en inglés (`does not support audio`) frente al mensaje localizado es-MX de CHATSY (`Este agente no admite entradas de audio...`), por el idioma por defecto es-MX.
3. **Mock de Electron en pruebas upstream:** `settingsBuilder.test.ts` y `ExternalMcpConnection.test.ts` tenían mocks mínimos incompatibles con `app.getPath`/`isPackaged` de CHATSY; se adaptaron los mocks en el commit `358ef4577c` y pasan 298 tests.
4. **`BinaryManager.test.ts` / `LocalAgentInstallService.test.ts`:** fallos preexistentes ya documentados en 027G; componentes no modificados en 028.

---

## 10. CHECKSUMS Y ARTEFACTO FINAL

| Campo | Valor |
|---|---|
| Archivo | `dist/CHATSY-STUDIO-0.4.3-win-x64-portable.zip` |
| Tamaño exacto | **450,323,638 bytes** |
| SHA-256 | `df104fca70e0cc1521ee7253631e72ffdc69a2e86e4acbf111ab002bdba0d8da` |
| SHA-512 | `cac777855dd7e8db6982dac38b6759eb58dd20cb2b6ca0efd552ee79ccd5617a7a70c6f5bea81ebca1ab05b3a1f6df2748efc975605082c0c60ce884f959ec2d` |
| Checksums | `dist/SHA256SUMS-0.4.3.txt`, `dist/SHA512SUMS-0.4.3.txt` |
| Versión interna | 0.4.3 (`package.json`, `app.asar`, `product-manifest.json`, `release-history.json`) |
| Firma | Sin firma Authenticode (`NotSigned`) |
| Estado | Artefacto nuevo; v0.4.1 y v0.4.2 preservados sin cambios |

---

## 11. LIMITACIONES PENDIENTES

- **Linux:** no existe entorno Linux disponible en esta máquina; se preservó compatibilidad en código (incluido el fix de empaquetado `node-pty` y cambios POSIX de `terminal-scope`), pero no se validó ni empaquetó AppImage/Linux. No se declaran pruebas Linux inexistentes.
- **Ejecución real:** la validación funcional real se realizó en Windows 11 x64 con carpeta temporal aislada y traslado por renombrado de carpeta; no se repitió la prueba física en USB/otra PC/VM ni la validación física de 027E.
- **Sin credenciales reales:** no se probó inferencia viva con OpenDesign, OpenRouter ni CHATSY HOME; sólo catálogo/UI y pruebas locales. Tampoco se ejecutó un agente real con modelo externo en el artefacto.
- **Plugin platform #28717 / migración 0065:** diferidos deliberadamente; no hay nuevas aprobaciones automáticas ni cambio de esquema. La revocación de plugins instalados existente se verificó y se reforzó la UI de toggles de skills.
- **TLA formal models:** pruebas retiradas por dependencia `tla` (#28717 diferido) y stack overflow en Windows; no se ejecutó verificación TLA.
- **Fallos preexistentes:** provider-registry (3) y connections (3) permanecen y están documentados con evidencia base; BinaryManager/LocalAgent de 027G no se repitieron.
- **Artefacto:** sin firma Authenticode; `CHATSY_APP_UPDATES_ENABLED=false` se conserva; no se hizo push ni publicación. El actualizador nativo no fue habilitado.
- **Provider registry:** los artefactos `models.json`/`providers.json` de v2.2.10 no se regeneraron desde upstream en vivo; se aplicaron selectivamente los catálogos y se recalculó el hash de `provider-models.json`. La sección de proveedores CHATSY (OpenDesign/SiliconFlow/ciertas claves) no fue reemplazada.

---

## 12. COMMITS LOCALES

Base: `1f61790fc021a704ca85ade9eae1df2aad13ea5d`. Rama: `mission028-upstream-v2211`.

| Commit local | Descripción | Origen upstream |
|---|---|---|
| `f427589b5c` | sanitize NUL bytes from subprocess environments | `df23cb449b` (#29747) + adaptación CHATSY |
| `9f968f9b76` | recover terminal scope cleanup capacity | `9381b66cc2` |
| `e66ca09dd4` | retain Linux node-pty binding in packaging | `43fae00043` (#29585) |
| `3e8a5c74d5` | absorb pre-open relay WebSocket errors | `52d3a37354` (#29391) |
| `92f794de47` | unify context usage and compaction budget | `60f19b5a4a` (#29415) |
| `ec82e91570` | coalesce repeated compaction warnings | `7547c37bd3` (#29579) |
| `a0fa45c723` | separate internal meta entries from visible history | `75e5757bc2` (#29746) |
| `0358739cf7` | harden Claude Code control recovery and stream wait | `6db105e3e5` (#29751) |
| `94ffd72677` | keep long Pi Durable Bash commands after foreground wait | `c01ee5f822` (#29593) |
| `499e826551` | keep runtime class names in packaged bundles | `ac56353e21` (#29715) parcial |
| `9dfb9cea1b` | time out stalled local model mirror downloads | `584d92beef` (#29279) |
| `540d139ca3` | reinitialize expired remote HTTP MCP sessions | `ae23b5ba71` (#29640) |
| `eb634b3aa0` | prevent duplicate/spurious MCP task wakeups | `8a4e7f16f9` (#28384) |
| `aebae303fc` | classify local ZIP skills correctly | `5bc798a51b`, `98253c7b4a`, `fee1ee5a50` |
| `aa343aecf9` | reject bare parent-directory MCP manifest args | `97bce05bf1` (#29449) |
| `f53b198969` | keep URL redaction within serialized JSON fields | `36948a1ead` (#29586) |
| `0eb05dae27` | preserve API-key tokens in web search settings | `a740918aa8` (#29599) |
| `b741ecd87b` | validate scheduled-task tool arguments | `f8587d2cac` (#29400) |
| `7e2af002a8` | adopt provider, tool-schema and reasoning fixes | `149c406ecb`, `10900a54bd`, `c12fe03d82`, `6cb02b0847`, `98c1f48270`, `c4d69bdfb0`, `25e26ac48f`, `af53aba98f` |
| `8937031812` | reject invalid adaptive thinking budget envelopes | `81a9b683b8` (#23750) |
| `bea4001213` | add Kimi K3.2 Flash model metadata | `07db14c389` (#29581) |
| `9b38d3c6fd` | add Claude Opus 5.6 and Sonnet 5.6 metadata | `03f3d58ca5` (#29636) |
| `c0b10a3984` | reorder and persist favorite models | `e1c23e1539` (#29639) |
| `e924ef749a` | harden Markdown transformer fallback and localize tool labels | `647c2f46e8` (#29750) |
| `98af0ae01c` | preserve plugin review stdio argument boundaries | `cdd5b60aa3` + `e790479bc0` |
| `5ce42cb747` | harden plugin schema validation and skill toggle locking | `c4e88e016a`, `4e0e3aa447` |
| `f8401f695b` | lock skill list toggle while parent plugin unavailable | `93fb57436d` (#29658) |
| `358ef4577c` | adapt upstream v2.2.11 test harness to CHATSY | adaptación de pruebas + retirada TLA |
| `53a5c86610` | complete terminal resource state events and Pi Durable projection test | porción de terminal de `dc05a7dfee` + adaptación |
| `8675235b8b` | release(chatsy): v0.4.3 upstream Cherry Studio v2.2.11 selective integration | bump versión y notas |
| Commit de cierre | `docs(chatsy): Mission 028 EXTRA upstream v2.2.11 report` | este informe + evidencia |

**HEAD de integración de código/artefacto:** `8675235b8bfbd1d21af845fb65af648549f5e51c`. El commit de cierre añade únicamente este informe y la evidencia en `docs/chatsy/evidence/mission-028/`; no altera código ni el ZIP.

---

## 13. CONCLUSIÓN

La integración selectiva de Cherry Studio v2.2.11 en CHATSY STUDIO v0.4.3 está implementada, compilada, probada y empaquetada. Se aprovecharon los cambios upstream aplicables de mayor valor para portabilidad, terminales, contexto/compactación, estabilidad MCP/descargas, skills/plugins, modelos/razonamiento y Markdown, sin incorporar CherryIN, Cherry Cloud ni servicios propietarios, y preservando la identidad, portabilidad y funcionalidades CHATSY.

**Dictamen final: `FUNCTIONAL ACCEPTANCE APPROVED WITH MINOR LIMITATIONS`.**
