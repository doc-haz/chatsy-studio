# CHATSY STUDIO — MISIÓN 025-A: AUDITORÍA DIFERENCIAL UPSTREAM

**AGENTE:** NOVA  
**MODALIDAD:** Sólo lectura — inventario comparativo  
**FECHA:** 2026-12-22  
**DICTAMEN:** **UPSTREAM INVENTORY READY**

| Campo | Valor |
|---|---|
| Baseline CHATSY auditado | `6cbc1b04092eb3f19850348011edbe2239e80b07` |
| Worktree / rama | `C:\Azuara\Chatsy Studio-mission022` / `mission024q-diesel-credential-broker` |
| Estado worktree | `HEAD = 6cbc1b…`, `status --short` vacío (sin cambios durante la auditoría) |
| Versión CHATSY | `CHATSY_VERSION = 0.3.1`, `APP_NAME = CHATSY STUDIO` |
| Downstream registrado | `CHATSY_UPSTREAM_VERSION = 2.2.8` |
| Upstream | `https://github.com/CherryHQ/cherry-studio` |
| Release objetivo | `v2.2.10` — commit `0621bfa4faa18e20ebb053825ed73731bf60d126` |
| Entorno upstream | repo bare aislado en scratchpad, sin scripts ni instaladores; repo principal/MAGNA intactos |

## TL;DR

- La release oficial **v2.2.10** está verificada: tag/commit `0621bfa4faa18e20ebb053825ed73731bf60d126`, fecha de release 2026-12-21 (creada 10:38Z, publicada 16:28Z). No es una rama de backports: es la release desde `main`.
- La base upstream **original** es `v2.2.8` (`c7f224673d…`); su padre directo y ancestro real de CHATSY es `a722c29d003a51549edc63793bd96150421f690c`. Entre `a722c29d` y `v2.2.8` sólo hay un commit de release que toca metadatos/empaquetado (4 archivos), no código funcional.
- El baseline ya incorporó historia upstream posterior a v2.2.8 mediante el merge `b9fe53ec59` (`merge: sync upstream/main 5b573a…`, 2026-12-18). Ese merge contiene **575 commits upstream** (base `a722c29d`→`5b573a23`) y ha absorbido la mayor parte del delta acumulado; no deben re-adoptarse.
- El delta **pendiente** real contra v2.2.10 es `5b573a23…`→`0621bfa4…`: **261 commits** (43 `feat`, 174 `fix`, 24 `docs`, 9 `chore`, 5 `refactor`, 3 `test`, 1 `style`, 2 `perf`), **1,625 archivos** con detección de renames (**1,725 rutas** sin renames).
- Clasificación automática de ese delta frente al baseline: **32 blobs ya idénticos** a v2.2.10, **152 archivos modificados en ambos lados y divergentes**, **1,541 rutas sin tocar por CHATSY** (candidatas limpias; incluyen docs/notas) y **57 archivos en conflicto** al simular `git merge-tree --write-tree`.
- Gran parte de los conflictos son **re-aplicación de fixes ya adoptados** (U-01…U-12 en v0.2.3; p. ej. `fs.ts`, `restorePromotion.ts`, `LocalModelService.ts`, `prepareGatewayMessage.ts`, `durableMediaExtension.ts`, `api.ts` ya son idénticos a v2.2.10).
- **Recomendación macro:** no fusionar 2.2.10 en bloque. Adoptar/adaptar primero el bloque de correcciones de seguridad/estabilidad y portabilidad compatible; mantener Vault/Broker, ALWAYS PORTABLE, CHATSY HOME y Native Updater; descartar los bloques propietarios Cherry Cloud/CherryIN/Relay/Catálogo oficial; aplazar los bundles grandes (Agent Workbench/Projects/VCS, refactor `pi-durable`/`agent-behavior`, computer-use SDK 0.4.1, plugin trust/marketplace, Electron 45.8.2).
- No se identificó ninguna implementación upstream que sustituya las soluciones propias de Vault/Broker, ALWAYS PORTABLE, CHATSY HOME ni el actualizador independiente; sí hay bloques puntuales donde CHATSY puede simplificar parches propios ya absorbidos por upstream (logger/redacción, `customParamsFetch`, `AiStreamManager`, `ClientMcpConnection`, generador de migraciones).
- Esta misión no reabre Q1 ni modifica código, pruebas, configuraciones, worktree de MAGNA ni Norton. **Dictamen: `UPSTREAM INVENTORY READY`**.

---

## 1. Referencias exactas y verificación

### 1.1 CHATSY (baseline)

- Worktree: `C:\Azuara\Chatsy Studio-mission022`, rama `mission024q-diesel-credential-broker`, `HEAD = 6cbc1b04092eb3f19850348011edbe2239e80b07`.
- `package.json`: `name=chatsy-studio`, `version=0.3.1`, `productName=CHATSY STUDIO`.
- `src/shared/utils/constants.ts` del checkpoint:
  - `CHATSY_VERSION = '0.3.1'`
  - `CHATSY_UPSTREAM_VERSION = '2.2.8'`
  - `CHATSY_APP_UPDATES_ENABLED = false`
  - `CHATSY_TELEMETRY_ENABLED = false`
  - `CHATSY_AUTO_RUNTIME_PROVISIONING_ENABLED = false`
- El worktree de MAGNA permaneció limpio (`git status --short` vacío) antes y después de la auditoría.

### 1.2 Cherry Studio upstream y release oficial

- Repositorio: `https://github.com/CherryHQ/cherry-studio`.
- Tag objetivo: `v2.2.10` → commit `0621bfa4faa18e20ebb053825ed73731bf60d126` (padre `58d1af92af9a13e8dcf5f181aded82f2004f34fa`, fecha `2026-12-21 18:38:07 +0800`).
- Verificación por API oficial de releases: tag `v2.2.10` / commit id `0621bfa4…`, creada `2026-12-21T10:38:07Z`, publicada `2026-12-21T16:28:49Z`; URL de release: `https://github.com/CherryHQ/cherry-studio/releases/tag/v2.2.10`.
- Tags de referencia:
  - `v2.2.8` → `c7f224673d6e9e1e56344232308daee827d8091b` (2026-12-10, `chore(release): prepare v2.2.8`).
  - `v2.2.9` → `7ad25442d33eb358284edb2edba012f1143ef86c` (2026-12-20, `chore(release): document v2.2.9 backports`).
- Verificación de ancestro: `git merge-base --all 6cbc1b… c7f22467… = a722c29d003a51549edc63793bd96150421f690c`. `v2.2.8` es sólo un commit de release sobre `a722c29d`; `git diff --stat a722c29d c7f22467` = 4 archivos (`electron-builder.yml`, `package.json`, `resources/builtin-agents/cherry-assistant/product-manifest.json`, `resources/cherry-studio/release-history.json`).
- `v2.2.9` es una rama de backports partida de `a722c29d`; su merge-base con `v2.2.10` es `a722c29d`, por lo que sus commits de portada no son ancestros de `v2.2.10`.

### 1.3 Ancestro real y genealogía del baseline

| Relación | Commit / resultado |
|---|---|
| Base upstream original | `a722c29d003a51549edc63793bd96150421f690c` (2026-12-10) |
| Tag de release original | `v2.2.8` = `c7f224673d…` (+1 release commit sobre `a722c29d`) |
| Merge de `upstream/main` ya incorporado a CHATSY | `b9fe53ec59` — `merge: sync upstream/main 5b573a235d into chatsy-development` (2026-12-18) |
| Base upstream realmente contenida en el baseline | `5b573a235dc05bee7df1015073331c403f454531` (2026-12-18 03:26 +0800, `refactor(plugins): align host peer dependencies and document ownership`) |
| Commits upstream desde `a722c29d` hasta `5b573a23` | **575** (ya integrados/absorbidos en el baseline por el merge) |
| Commits CHATSY encima de `5b573a23` hasta `6cbc1b04` | **112** |
| Merge-base del baseline con `v2.2.10` | **`5b573a235d…`** |
| Delta pendiente `5b573a23..v2.2.10` | **261 commits**, **1,625 archivos** con renames (**1,725 rutas** sin renames) |
| Delta total `v2.2.8..v2.2.10` | 836 commits, 4,744 rutas (el histórico ya integrado no se re-adopta) |

Conclusión de base: `CHATSY_UPSTREAM_VERSION='2.2.8'` es el linaje declarado, pero **el ancestro upstream efectivo del checkpoint ya está en `main` del 18-dic (`5b573a23`)**. La comparación práctica contra 2.2.10 debe hacerse desde `5b573a23`, no desde `v2.2.8`, sin olvidar el inventario previo de `a722c29d→v2.2.8` y `v2.2.9` ya documentado en `docs/chatsy/UPSTREAM_AUDIT_001.md`.

---

## 2. Contabilidad del delta pendiente (`5b573a23 → v2.2.10`)

- **261 commits**: `fix` 174, `docs` 24, `chore` 9, `feat` 43, `refactor` 5, `test` 3, `style` 1, `perf` 2.
- **1,725 rutas cambiadas** (sin renames; 1,625 archivos con detección de renames). Incluye documentación/notas/website y fixtures; el código runtime/UI es un subconjunto.
- **43 features** en el delta; los scopes más activos: `mcp` (16), `i18n` (11), `extensions` (11), `composer` (7), `terminal` (7), `scheduled-tasks` (6), `knowledge` (6), `plugin-platform` (6), `chat` (6), `agent` (6), `tool-timeline` (6), `plugin-github` (5), `plugin-vcs` (5), `api-gateway` (4), `pi-durable` (4), `agent-sessions` (4), `gen-ui` (4), `ai-messages` (4), `agent-workspace` (4).
- **Clasificación de archivos del delta frente al baseline** (`git diff --name-status 5b573a..0621bfa` + comparación de blobs):
  - `clean_adopt` (CHATSY sin tocar desde la base): **1,541 rutas** (muchas son docs, `.agents`, website y tests; no todas son adopción recomendada).
  - `already_same` (blob idéntico al de v2.2.10): **32 rutas** — incluye `.node-version`, `.nvmrc`, `src/main/utils/file/fs.ts`, `restorePromotion.ts`, `LocalModelService.ts` y adquisición/instalación de modelos locales, `durableMediaExtension.ts`, `prepareGatewayMessage.ts`, `src/renderer/utils/api.ts`, `localModel` presets/schema, `conversationHeader.ts` y tests asociados.
  - `both_modified` (CHATSY cambió desde la base y upstream también; divergentes): **152 rutas**; de ellas **57 entran en conflicto** en la simulación de merge.
  - `overlap` total (ambos lados cambiaron): **184 rutas** (32 ya idénticas + 152 divergentes).
  - `chatsy_changed_files_since_base`: **1,064 rutas**.
- **Refactors/deletes masivos relevantes** en el delta:
  - `packages/agent-runtime-pi-durable`: **125 rutas** (98 nuevas) — evolución del runtime durable y nuevas capacidades de agente.
  - `packages/agent-behavior`: **105 rutas eliminadas** — upstream retira el paquete y mueve comportamiento/aprobaciones (incluye cambios de build/workspace/package).
- **Simulación de integración:** `git merge-tree --write-tree --messages 6cbc1b04 0621bfa4` → **57 conflictos únicos**; agrupados en `src/main/ai` (13), `src/renderer/components` (9), `src/renderer/pages` (9), recursos de agentes Cherry (5), migraciones (2), `src/main/ai/messages` (varias), `src/main/core` (2), `src/main/features` (2), `src/shared/utils` (2), más packaging/i18n/docs.
- **Nota de duplicidad:** los 12 grupos adoptados en v0.2.3 (U-01…U-12 de `UPSTREAM_ADOPTION_MATRIX.md`) vuelven a aparecer en el delta `5b573a..v2.2.10`, porque upstream los consolidó en `main`/2.2.10; ya están implementados/adaptados. No deben reintroducirse como cambios nuevos; los conflictos en `LoggerService`, `redaction`, `messageCapabilities`, `outboundMediaBudget`, `AiStreamManager`, `customParamsFetch`, `ClientMcpConnection`, `fs.test.ts` y `LegacyBackupManager.retention.test.ts` son en buena parte **conflictos de doble linaje/adaptación**, no regresiones nuevas.

---

## 3. Inventario diferencial y matriz de decisión

Leyenda: **ADOPTAR** = incorporar tal cual/equivalente y validar; **ADAPTAR** = incorporar con ajustes CHATSY; **YA IMPLEMENTADO** = presente/ausente en baseline, no repetir; **DESCARTAR** = no incorporar; **APLAZAR** = dejar para una integración posterior/separada.

### 3.1 Núcleo ya incorporado / adopciones previas

| Cambio upstream | Evidencia (commits/rutas) | Estado en CHATSY | Clasificación |
|---|---|---|---|
| Adopciones U-01…U-12 (Node 26.15.1, log mask, media U-03, restore, backup retention, fs symlink/mode, local-model fallback, host API validation, AiService merge, tool_choice, MCP task abort, cross-spawn 7.1.2) | `UPSTREAM_ADOPTION_MATRIX.md`; commits `7099afc00138`, `697ede0999ee`, `82636ddcc5c0`, `db0845ea7e73`, `d20d68e14ee1`, `bfcb0e4ea9a0`, `3b5680ad96a6`, `bdb378de87ac`, `dfa9b9e0f42e`, `d51bfbe279b2`, `68090ff62f29`, `57f7c0bc2308`, `9b7e334f422f`, `cc306567224a`, `a6396087ee60`, `80422468170a`, `2e910fa3947f` | 32 blobs idénticos a 2.2.10 y adaptaciones presentes (p. ej. `fs.ts`, `restorePromotion.ts`, `LocalModelService.ts`, `durableMediaExtension.ts`, `prepareGatewayMessage.ts`, `api.ts`) | **YA IMPLEMENTADO** — no reaplicar; usar 2.2.10 canónico para simplificar parches propios donde aplique |
| `a722c29d..5b573a23` (main del 18-dic absorbido por merge `b9fe53ec59`) y fixes de `v2.2.9` | 575 commits upstream; baseline contiene el merge; `UPSTREAM_AUDIT_001.md` §3 | Historia ya presente en el baseline; `v2.2.9` no es ancestro de `v2.2.10` y sus fixes técnicos ya estaban cubiertos | **YA IMPLEMENTADO** — no re-adoptar; metadatos de release Cherry descartados |

### 3.2 Seguridad, estabilidad y proveedores

| Cambio upstream | Evidencia (commits/rutas) | Impacto / análisis CHATSY | Clasificación |
|---|---|---|---|
| Endurecimiento de redacción/log (Basic auth y nombres exactos de headers) | `7abf08e62f` (#29196), `c78e9c2962` (#29247); `src/shared/utils/redaction.ts`, `src/main/core/logger/LoggerService.ts`, tests | U-02 ya adaptado, pero upstream añade dos fixes de privacidad ausentes; hay conflicto en 4 rutas por el linaje U-02. Integrar sobre la implementación de 2.2.10 conservando la exención numérica de `isSensitiveKey` de CHATSY | **ADAPTAR** (P1 privacidad) |
| Hosts de proveedor / APIs / errores de proveedor y cabeceras | `9b7e334f422f` (ya adaptado), `8d6f341b` (Command Code), `44f86873e9` (#29365 escapes de backslash al unir API keys), `6ee468966c`, `src/main/ai/provider/config.ts`, `conversationHeader.ts`, `providerErrorBoundary.ts`, `src/renderer/utils/api.ts` | U-08/api ya idéntico; nuevos fixes de proveedor y errores son de bajo riesgo y alto valor. Conflicto en `provider/config.ts` (logo/tenant) y tests; conservar política de proveedores CHATSY y no reintroducir Cherry Cloud | **ADAPTAR** (P1/P2 estabilidad, sin sesión Cherry) |
| API Gateway core: errores, JSON de tool-call, colisiones de puerto, streaming, Gemini media, modelos | `src/main/features/apiGateway/errors.ts`, `gatewayRequest.ts`, `adapters/converters/GeminiMessageConverter.ts`, `utils/models.ts`, pruebas `proxyStream.*`, `errors.http.test.ts` | `ApiGatewayService.ts` propio no es tocado por upstream; `models.ts` choca con el guard CHATSY de `CherryCloudService`; `gatewayRequest.ts` añade `getCredentialScope`/`assertGatewayModelAccess` (no-op si no hay Cherry Cloud). Adoptar fixes de gateway y conservar broker/lease y ausencia de Cherry Cloud | **ADAPTAR** (P1; revisar conflictos de `models.ts` y tests) |
| Cherry Cloud: catálogo servidor de modelos gateway, modelos por suscripción y avisos promotores | `9deab2a5744d` (#26732), `be56095a3bfe` (#27928), `5d2bcb5991c2` (#26325); `src/main/services/cherryCloud/**`, `CherryCloudQuotaNotice`, `UserAccountPanel`, `views` | Servicio propietario y cuenta Cherry Cloud; CHATSY eliminó la integración/inicio de sesión Cherry Cloud y no debe reintroducir `@cherryinternal/accounts-portal`; además conflicto con componentes UI de CHATSY | **DESCARTAR** (propietario) |
| Dependencias de soporte de API Gateway / streaming (`gatewayRequest`, tests de contrato) | `src/main/features/apiGateway/gatewayRequest.ts`, `docs/dev/references/api-gateway/*` | Si no se adopta Cherry Cloud, evaluar sólo los guards no-Cherry (`getCredentialScope`/model allowance) tras adaptar tipos; no importar catálogo remoto ni servicio de cuenta | **ADAPTAR** (solo partes genéricas) |
| Fix de `AgentSessionMessageService` para reply huérfano de Work | `78b4eda4bc` (#29098); `src/main/data/services/AgentSessionMessageService.ts`, `ai/messages/*`, i18n | No presente en baseline (verificado por búsqueda); estabilidad de conversaciones frente a FK colgantes; requiere i18n CHATSY y respetar migración 0063 propia | **ADAPTAR** (P2 conversaciones) |
| `customParamsFetch` / `AiStreamManager` / media envelope y `structuredContent` ya adoptados | `a6396087ee60`, `cc306567224a`, `3b5680ad96a6`, `d20d68e14ee1`, `bfcb0e4ea9a0`; `buildAgentParams`, `customParamsFetch`, `AiStreamManager` | v2.2.10 ya contiene las correcciones U-09/U-10 (verificado `tool_choice` en upstream `customParamsFetch.ts:79-85`); conflictos por doble linaje. Sustituir el parche propio por el archivo upstream canónico cuando conserve los cambios CHATSY (p. ej. `conversationId`) y elimine duplicación | **ADAPTAR** (simplificación; P2) |
| Modelos locales / compresión / `durableMediaExtension` | `57f7c0bc2308`, `d20d68e14ee1`, etc.; múltiples blobs idénticos | Ya implementado y coincidente con 2.2.10; no hay acción pendiente | **YA IMPLEMENTADO** |

### 3.3 Datos, backups y migraciones

| Cambio upstream | Evidencia (commits/rutas) | Impacto / análisis CHATSY | Clasificación |
|---|---|---|---|
| Backup automático anclado a una hora del día + `PowerService` | `f41a02bcaa81` (#21982); `src/main/services/AutoBackupService.ts`, `src/main/core/power/PowerService.ts`, `src/shared/data/preference/preferenceSchemas.ts`, settings/webdav/nutstore/s3 UI | Fuente limpia en runtime (CHATSY no la había tocado); beneficio directo para ALWAYS PORTABLE y backups locales. Requiere añadir preferencias y textos i18n; revisar que rutas locales sigan el `chatsy-data`/portable; conflicto en `preferenceSchemas.ts` y `en-us` | **ADOPTAR / ADAPTAR** (P1 portabilidad/datos) |
| Migraciones SQLite upstream 0063/0064 y generador/chequeo de journal | `migrations/sqlite-drizzle/0063_complete_baron_strucker.sql`, `0064_agent_session_completed_at.sql`, `meta/0063_snapshot.json`, `meta/_journal.json`; `scripts/db/generate-migrations.ts` | **Conflicto crítico:** CHATSY añadió `0063_local_ai_capability_evidence.sql` + snapshot propio. No mezclar snapshots; renumerar las migraciones upstream (p. ej. 0064/0065) o regenerar journal/snapshot con ambas, validar orden/índices y conservar conversaciones. El generador con chequeo de journal puede sustituir el uso manual de Drizzle y reducir riesgo | **ADAPTAR** (P1 datos; no adoptar sin regenerar) |
| Backup retention / restore quarantine / file symlink+mode (U-04/U-05/U-06) | `bdb378de87ac`, `dfa9b9e0f42e`, `d51bfbe279b2`, `68090ff62f29`; `LegacyBackupManager.ts`, `restorePromotion.ts`, `fs.ts` | Ya adoptados; tests CHATSY con marca propia entran en conflicto. Mantener adaptación (marca, no rutas absolutas) y no re-aplicar cambios | **YA IMPLEMENTADO / ADAPTAR conflicto de tests** |

### 3.4 Agentes, CLI, MCP y extensiones

| Cambio upstream | Evidencia (commits/rutas) | Impacto / análisis CHATSY | Clasificación |
|---|---|---|---|
| Instalación de agentes CLI (prerelease-only / `@latest`) | `src/main/services/cliHost/installRecipe.ts`, `LocalAgentInstallService.ts`, tests; sin cambios CHATSY en esas rutas | Fuente CHATSY intacta; auto-merge limpio. Conservar política CHATSY de integridad (R-02 pendiente de upstream: upstream no trae SHA-256 obligatorio) y no afectar credenciales/barriers Q1 | **ADOPTAR / ADAPTAR** (P2; con guardas de integridad) |
| `LocalClaudeConnection` y runtimes Claude/Codex/ACP (aprobación, flags, paquetes runtime) | commits de `agent-runtime-*`, `packages/agent-runtime-claude-code`, `LocalClaudeConnection.ts`, `guardRules.test.ts` | Amplio solapamiento con el broker Q1 (`cliHost`, leases/attach, fails closed). El cambio de `acceptsDenialReason` en Claude es auto-merge, pero debe conservarse la propagación de handle/lease; prohibido tomar wholesale sin revalidar Q1 | **ADAPTAR** (P1 convivencia con Broker; pruebas Q1) |
| Refactor `agent-behavior` → `pi-durable` y features durables | `d6164b0a41` (borra `packages/agent-behavior` 105 rutas; mueve aprobaciones), 125 rutas en `packages/agent-runtime-pi-durable` (98 nuevas), `58af1d265b` (fecha local), etc. | Refactor atómico grande; `package.json`/`build:agent-runtimes`/workspace de CHATSY referencian `agent-behavior`; riesgos de build y de agente; nuevas features dependen de este árbol. No cherry-pick parcial | **APLAZAR** (bundle arquitectónico) |
| Agent Workbench / Projects / Git / VCS / plugins GitHub | `49c26eb09a`, `02296d459d`, commits `agent-workspace`, `plugin-vcs`, `plugin-github`; migración nueva y estado de proyectos | Bundle grande opcional; GitHub/VCS plugins, worktrees, DB/sidebar, confianza de plugins y migración 0063 (conflicto). Upstream los deja desactivados por defecto; CHATSY no tiene equivalente propio que sustituir | **APLAZAR** (P3; requiere decisión de producto + migración/plugin trust) |
| MCP SDK 2.6 y tareas/eventos/recursos | `ba41245fec` (#28740), `80422468170a`, `1760c3af3a`, `505f071aa3`, `5c264b161b`, `7f60f8bc44`, `627e0aa00f`, etc. (`mcp` 16 commits); `packages/mcp`, `@modelcontextprotocol` 2.6.0 + patch; `src/main/ai/mcp/connections/ClientMcpConnection.ts`, `McpTaskService.ts` | U-11 ya adaptó abort de tareas sobre SDK 2.5; upstream refactoriza a 2.6 con tasks/events/elicitation, errores y previews. Conflicto directo en `ClientMcpConnection.ts` y pruebas; actualizar dependencia + patch juntos y conservar políticas CHATSY de MCP local; ofrece simplificación del parche propio | **ADAPTAR** (P1/P2; cluster atómico SDK+shim) |
| Agent sessions/sidebar/tabs/tool-timeline y UI de trabajo | `71c8738806`, `26d09158e1`, `1c4edc075a`, `dd30ad0d17`, `5db203fa22`, `70c1d88607`, `044040bd03`, `4934d379d5`; `TabsProvider`, `AboutSettings`, `GeneralSettings`, `renderer/components` | Mejoras de usabilidad; conflictos en tabs/settings/resources e i18n (38 locales). Adoptar de forma selectiva; preservar CHATSY branding y ocultar cuota/plan Cherry Cloud | **ADAPTAR** (P2 UI; subconjunto) |
| Gen-UI (modelos que dibujan UI inline) | `cabac589fe` (#29000), `85fd164f22`; `src/main/ai/tools/genUi.ts` (conflicto), renderer/components, `packages/gen-ui*` | Superficie interactiva nueva dependiente del renderer/CSP y de prompts/tools; no es necesaria para el núcleo y requiere revisión de seguridad/UX antes de exponerla | **APLAZAR** (revisión de seguridad/render; P3) |
| Scheduled Tasks (filtros Work, informes, background) | `5142742f62`, 6 commits `scheduled-tasks`; UI y servicios de tareas | Extensión de feature existente; depende de Work sessions/agent lifecycle; no esencial para Q1/portabilidad; conflicto de i18n/UI | **APLAZAR** (P3; opcional) |
| Extensiones: plugin archive/schemas/verificación genérica | `97ea03d20b` (trust), `5efea860d4` (pack/verify), `48db850832` (archive), `4534c0a3e0` (schemas), `9cd8d7bc5f`, `d651e7af13`; `scripts/official-plugins/**`, `packages/plugin-archive`, `src/main/features/plugins/package/official/**` | Primitivas reutilizables de empaquetado/validación/sellado; pero el flujo oficial usa `https://raw.githubusercontent.com/CherryHQ/cherry-studio-plugins/main/official-catalog.json`, cabecera `cherry-catalog-v1` y claves CherryHQ; además depende del nuevo runtime de plugins/trust y de `ajv/fflate/jose`. El catálogo/distribución CherryHQ es propietario; se puede **reutilizar el patrón de firma/archivo** para un catálogo propio, sin adoptar el origen/llaves Cherry | **ADAPTAR** (solo primitivas genéricas; P3) / **DESCARTAR** catálogo oficial |
| Extensiones: catálogo oficial firmado, plugin-build tier2 y Extensions Center/Marketplace | `d651e7af13`, `e73bb4fa35`, `5b1ab15424`, `beee91e390`, `df5bce7fef`, `src/renderer/pages/extensions/**`, `marketplace/**`, `resources/extensions` | La UI de Extensions Center/Marketplace y catálogo oficial pertenecen a la infraestructura CherryHQ (`cherryCatalogUrl`, repo `CherryHQ/cherry-studio-plugins`); CHATSY debe mantener su política de plugins/extensions y no adoptar el marketplace/identidad Cherry sin decisión explícita | **DESCARTAR** catálogo/marketplace CherryHQ; **APLAZAR** UI de extensiones |
| Skill marketplace / CherryIN / skills.sh | `2060e8d46a` (CherryIN packages), `856ead5157`, `fd63a8f25e`; `cherrySkillMarketplace.ts` | CherryIN es registro/paquete propietario; el agrupado genérico de skills.sh es opcional. El flujo CherryIN no aplica a CHATSY | **DESCARTAR** CherryIN; genérico **APLAZAR** |
| Phone Remote / Official Relay | `866bf16493`, `src/main/services/remoteAccess/*`, `OfficialRelayAccessService`, `src/renderer/components/DeviceConnectionsPanel/*`, `@cherrystudio/relay-protocol` | Relay oficial y grants `/api/v1/relay/grants` son servicio Cherry Cloud; app remota standalone y shortcut de teléfono dependen del relay oficial. No adoptar defaults/identidad Cherry; el relay self-hosted puede quedar como compatibilidad separada | **DESCARTAR** (relay oficial/app standalone); **APLAZAR** si se decide self-hosted |
| Computer-use SDK 0.4.1 y binding de ventanas | `5142742f62` (parte Computer Use), `40e155dd6a`, `5db1a6b05b`; `@cherrystudio/computer-use` 0.1.11→0.4.1, `src/main/services/ComputerUseService.ts`, tests | Dependencia nativa de vendor CherryHQ y superficie de automatización/consentimiento de ventanas; actualmente no se requiere para Q1; conviene evaluar licencia/seguridad/portabilidad antes de actualizar el binario | **APLAZAR** (P3; revisión separada) |
| `plugin-trust` como referencia de seguridad (sin catálogo Cherry) | `97ea03d20b` / `src/main/features/plugins/package/official/trust.ts` | Ed25519/expiry/revocation es un patrón útil para un eventual catálogo propio y guarda relación con Native Updater; no se adoptan origen/llaves CherryHQ ni se usa para tocar Norton/updater | **ADAPTAR** (diseño/referencia futura; no integración directa) |

### 3.5 Branding, i18n y plantillas

| Cambio upstream | Evidencia (commits/rutas) | Impacto / análisis CHATSY | Clasificación |
|---|---|---|---|
| Nuevos textos i18n, locales y correcciones de traducción (EL/ES/IT/JA/DE/TR/VI/ZH, orden de claves) | 11 commits `i18n`; `src/renderer/i18n/locales/*.json` (18 archivos), `src/main/i18n/**` (18), `label.ts`; 38 rutas en overlap | Hay conflicto en `en-us.json`; CHATSY mantiene 19 locales con marca propia/es-MX. Se deben importar sólo claves de features adoptadas y traducirlas a las 19 locales con `chatsy:i18n:check`; no introducir textos de promoción Cherry Cloud/CherryIN | **ADAPTAR** (P2; aplicar sólo tras decidir features) |
| Avatares por defecto Cherry (`cherry-ip:sprout`), `DefaultAvatarUpgradeSeeder`, cambios de assistant | `f551b099bc`, `resources/builtin-agents/cherry-assistant/**`, `cherry-support/**`, `defaultAssistant.ts`, `seederRegistry.ts`, recursos de marca CHATSY | Sustituye identidad visual/prompts por marca Cherry (avatar/seeders) y podría reescribir avatares de usuarios; contradice CHATSY branding. Incorporar sólo cambios funcionales de esquema/plantillas si una feature los exige, conservando plantillas/marca CHATSY; no ejecutar seeder de avatares Cherry ni shortcut Phone Remote | **DESCARTAR** cambios de marca/seeder; **ADAPTAR** esquema funcional si aplica |
| Documentación/website/notas `.agents`/CONTRIBUTING/release-history Cherry | `docs/website/**` (138 rutas), `.agents/notes/**` (149), `CONTRIBUTING*`, `resources/cherry-studio/release-history.json`, docs/campos | No afectan runtime; conflictos en CONTRIBUTING/release history por identidad CHATSY; el esfuerzo de revisión es alto y el valor operativo nulo para 025-A | **DESCARTAR** (referencia histórica; conservar docs CHATSY) |

### 3.6 Empaquetado, dependencias y CI

| Cambio upstream | Evidencia (commits/rutas) | Impacto / análisis CHATSY | Clasificación |
|---|---|---|---|
| `package.json`: versión 2.2.10, Electron 45.8.2, nuevas deps (`@cherrystudio/computer-use` 0.4.1, `@cherrystudio/agent-behavior` retirada, `ajv/fflate/jose`, `@j178/prek` 0.6.1, scripts plugin/db), `@modelcontextprotocol` 2.6.0, streamdown patch 2.8.3, `@cherryinternal/accounts-portal` aún presente | `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`; `scripts/db/generate-migrations.ts`, `scripts/plugin-*`, workflows | **Conflicto directo**. Conservar versión/marca/scripts CHATSY (`name`, `version 0.3.1`, `build:agent-runtimes`, `chatsy:*`, `publish: never`/portable). Adoptar sólo deps de clusters aprobados (MCP 2.6 + patch, streamdown patch); no reintroducir `@cherryinternal/accounts-portal`; Electron 45.8.2 y paquetes de plugin/computer-use dependen de validaciones separadas | **ADAPTAR** selectivo; **APLAZAR** Electron 45.8.2 y deps de clusters aplazados; **DESCARTAR** `accounts-portal` |
| `electron-builder.yml`, release notes/metadata, workflows de release Cherry (`release.yml`, `release-target.yml`, `preview-release.yml`, scripts workflow) | diff `electron-builder.yml` (notas/versión), `scripts/__tests__/release-workflow.test.ts`, workflows; CHATSY mantiene upstream deshabilitados en `.github/workflows-disabled/upstream/` | El merge-tree reubica los workflows modificados en `workflows-disabled/upstream/`; **no habilitarlos**. Conservar `electron-builder.yml` CHATSY (portable/ALWAYS PORTABLE, appId, firmas/updater, notas propias) e importar del upstream sólo estándares/campos de plugins si se necesitan. No adoptar el flujo de publicación Cherry ni firma/notarización ajena | **DESCARTAR** publicación/metadatos; **ADAPTAR** campos estrictamente necesarios del builder |
| Git/GitHub/Release CI y hooks de plugins | `.github/workflows/**`, `scripts/release/**`, `scripts/__tests__/release-workflow.test.ts`; `release` scopes | CI/release están congelados por CHATSY Native Updater/seguridad; no mezclar pipelines Cherry. Si se adopta `plugin-archive/schemas`, añadir sólo jobs `chatsy-*` propios con revisión | **DESCARTAR** CI Cherry; **ADAPTAR** checks nuevos solo bajo decisión |
| Instant Boost / rendimiento | No hay paquete/feature upstream con ese nombre ni candidato de sustitución en el delta; `CHATSY INSTANT BOOST` figura pospuesto en `AUDIT_V021_EXTRA` | Sin impacto directo del delta; no se identificó implementación upstream que reemplace o resuelva Instant Boost; queda fuera de alcance de 025-A | **APLAZAR / DESCARTAR** (no hay candidato upstream) |

### 3.7 Nota sobre fixes no listados individualmente

Los 174 commits `fix` del delta se agrupan en: proveedores/API gateway, MCP (16), i18n (11), extensiones/marketplace/plugin trust, GitHub/VCS, composer/tabs/agent UI, knowledge, scheduled tasks, terminal, backup/DB. Los fixes asociados a bloques **ADOPTAR/ADAPTAR** (p. ej. `44f86873e9`, `7abf08e62f`, `c78e9c2962`, `78b4eda4bc`, `ba41245fec`, `1760c3af3a`, `505f071aa3`, `7f60f8bc44`, `2e910fa394`) deben integrarse junto con su bloque y pruebas; los asociados a bloques **APLAZAR/DESCARTAR** (Agent Workbench, VCS/GitHub, extensions, Cherry Cloud, phone remote, computer-use) no se incorporan en esta fase.

---

## 4. Conflictos previsibles (`merge-tree`) y resolución recomendada

La simulación de tres vías desde la base común `5b573a23` contra `6cbc1b04` y `0621bfa4` produce **57 archivos en conflicto**. Los bloques más relevantes son:

| Bloque | Archivos en conflicto (representativos) | Causa y resolución recomendada |
|---|---|---|
| **Datos / migraciones / preferencias** | `migrations/sqlite-drizzle/meta/0063_snapshot.json`, `migrations/sqlite-drizzle/meta/_journal.json`, `src/shared/data/preference/preferenceSchemas.ts` | CHATSY introdujo `0063_local_ai_capability_evidence`; upstream añade 0063/0064 y un snapshot distinto. Resolver renumerando migraciones upstream y regenerando journal/snapshot (no mezclar snapshots manualmente). En preferencias, preservar claves CHATSY y añadir sólo las de features adoptadas (p. ej. backup anchor) |
| **Empaquetado / metadata** | `package.json`, `electron-builder.yml`, `resources/cherry-studio/release-history.json`, `CONTRIBUTING*.md/yaml`, `scripts/data-classify/data/target-key-definitions.json`, `scripts/__tests__/release-workflow.test.ts` | Preservar versión/identidad/scripts/portable/firmas CHATSY; no adoptar metadata/publicación Cherry. `package.json` se edita selectivamente (deps del cluster aprobado) y se regenera lock; `electron-builder.yml` conserva empaquetado CHATSY y sólo incorpora campos necesarios |
| **Agentes Cherry / branding** | `resources/builtin-agents/cherry-assistant/{agent,agent-template,product-manifest}.json`, `resources/builtin-agents/cherry-support/{agent,agent-template}.json`, `src/shared/data/presets/defaultAssistant.ts` | Upstream introduce avatar/tema/estructura Cherry (`f551b099bc`, `cherry-ip:sprout`); conservar marca/plantillas CHATSY y adaptar sólo campos funcionales exigidos por una feature aprobada |
| **Logger / redacción / AI messages / stream** | `src/main/core/logger/LoggerService.ts` + test, `src/shared/utils/redaction.ts` + test, `src/main/ai/messages/{messageCapabilities,messageRules,outboundMediaBudget}.ts` + tests, `src/main/ai/streamManager/AiStreamManager.ts`, pruebas `toolMediaStore`, `outboundMediaBudget`, `reactiveMediaRetry` | Conflictos mayormente de **doble linaje** (U-02/U-03/U-09 ya adoptados). Base canónica v2.2.10 + conservar deltas de privacidad/negocio de CHATSY (p. ej. sin ruta absoluta en aviso de media; exención de `isSensitiveKey`); añadir los dos fixes nuevos de Basic auth/exact headers |
| **API Gateway / providers / params** | `src/main/features/apiGateway/utils/models.ts` + test, `src/main/ai/provider/config.ts` + test, `src/main/ai/runtime/aiSdk/params/customParamsFetch.ts`, `src/main/ai/tools/genUi.ts`, `src/main/ai/runtime/...` pruebas relacionadas | Conservar `ApiGatewayService` y broker CHATSY; resolver `models.ts` conservando el guard `CherryCloudService` CHATSY y añadiendo la política upstream para no-Cherry; en `provider/config.ts` conservar política CHATSY y adoptar fixes de proveedor; `customParamsFetch` puede simplificarse tomando la versión 2.2.10 (ya contiene `tool_choice`) |
| **MCP / handlers** | `src/main/ai/mcp/connections/ClientMcpConnection.ts` + tasks test, `src/main/ipc/handlers/skill.ts` | Conflicto por SDK 2.6 + U-11; aplicar cluster MCP completo (cliente/tareas/tests) con política local CHATSY; no mezclar mitad 2.5/mitad 2.6. `skill.ts` conserva política de skills CHATSY (no CherryIN) |
| **UI / i18n / extensiones / remote / CherryCloud** | `src/renderer/i18n/locales/en-us.json`, `TabsProvider.tsx`, `Settings` general/about, `DeviceConnectionsPanel/*`, `CherryCloud*` y `providerQuota*` tests/componentes, `Marketplace*`/`ExtensionsSourcesPage`, `UserAccountPanel` | Resolver **descartando** la UI/cuota/marketplace/relay CherryHQ y adaptando el resto a branding/i18n CHATSY; los archivos de UI de features aprobadas (tabs/agent sessions) se adaptan con textos propios. `en-us.json` es sólo una de las 19 locales CHATSY; sincronizar todas |

**Interacciones no textuales a vigilar aunque el merge-tree no las liste como conflicto:**
- `.github/workflows/release*.yml` y `preview-release.yml`: el rename de CHATSY a `.github/workflows-disabled/upstream/` ha permitido que Git los auto-mergee; **deben permanecer deshabilitados** y no introducir publicación Cherry.
- Deletes/renombre en masa: `packages/agent-behavior` (105 rutas borradas) y `packages/agent-runtime-pi-durable` (125 rutas): `package.json`, `build:agent-runtimes`, workspace y tests CHATSY referencian `agent-behavior`; resolver como bloque atómico o aplazar.
- `resources/chatsy-branding`, `docs/chatsy`, scripts y workflows `chatsy-*` no son tocados por upstream; mantenerlos y no sustituirlos por los archivos Cherry equivalentes.
- Tests de adopciones previas (p. ej. `LegacyBackupManager.retention.test.ts`, `fs.test.ts`) chocan porque contienen aserciones/identidad CHATSY o porque upstream reorganizó pruebas; conservar la prueba CHATSY y adaptar la de upstream.

---

## 5. Impacto por componente CHATSY

| Componente CHATSY | Cambios upstream relacionados en el delta | Impacto y recomendación | Clasificación de postura |
|---|---|---|---|
| **Vault y Credential Broker** | No hay cambios upstream en los archivos propios del vault, `cliLeaseRegistry`, `safePathBoundary`, `credentialVault` ni perfiles certificados. Sí toca `src/main/features/apiGateway/{gatewayRequest,utils/models}.ts` y tests; `LocalAgentInstallService`/`installRecipe` (instalación de agentes, sin credenciales). | Mantener intacta la arquitectura Q1 (leases, attach de handles, cofres, guardas de escritura). Adaptar `apiGateway` conservando `getCredentialScope`/validaciones propias y sin Cherry Cloud; las nuevas pruebas upstream que invocan `getCredentialScope` deben ajustarse al contrato CHATSY. No hay sustitución/simplificación upstream del broker. | **PRESERVAR + ADAPTAR** (no mezclar con Cherry Cloud) |
| **ALWAYS PORTABLE** | `pathRegistry.ts` (auto-merge: nuevas claves `feature.agents.projects`, `NO_ENSURE`); backup anchor (`f41a02bcaa81`); conflicto en `electron-builder.yml` y scripts de empaquetado; sin cambios en `portableStorage`/rutas custom CHATSY | Se preserva la raíz portable y `CHATSY_*`. Las nuevas rutas de proyectos deben resolverse bajo la raíz portable/HOME correcta; probar `chatsy:portable:build` y migración en modo portable. Backup anclado es compatible y útil; no hay solución upstream que reemplace ALWAYS PORTABLE | **ADAPTAR / PRESERVAR** |
| **Preferencias y conversaciones** | `preferenceSchemas.ts` (conflicto), nuevas preferencias de backup/tabs/Work; migraciones SQLite 0063/0064 y conflicto de snapshot/journal; fix `AgentSessionMessageService` (`78b4eda4bc`); nuevas sesiones/estatus | Riesgo principal de integridad: no romper conversaciones existentes ni la migración 0063 local_ai; renumerar 0063/0064 upstream y regenerar snapshot/journal. Mantener preferencias actuales y añadir claves sólo de features aprobadas; `78b4` es fix de datos/UX de conversaciones, adaptar con i18n CHATSY | **ADAPTAR (P1 datos)** |
| **Proveedores y modelos** | `provider/config.ts` (conflicto), `providerErrorBoundary`, fixes de proveedores/errores; `apiGateway/utils/models.ts`; catálogo Cherry Cloud, modelos por suscripción; local models ya idénticos | Adoptar fixes genéricos de proveedores/errores/modelos y política de API Gateway sin Cherry; **no** adoptar catálogo/suscripción Cherry Cloud ni reintroducir cuentas Cherry. Conservar registro de proveedores, ocultación de identidad Cherry y configuración de modelos locales ya implementada | **ADAPTAR / DESCARTAR Cherry Cloud** |
| **Agentes y CLI** | `LocalAgentInstallService`/`installRecipe` (prerelease `@latest`; sin tocar por CHATSY); `LocalClaudeConnection` (`acceptsDenialReason`, auto-merge); cambios en paquetes `agent-runtime-*`; refactor `agent-behavior`→`pi-durable`; Agent Workbench, projected workspaces, scheduled tasks, computer-use SDK | Conservar barreras Q1 y attach de handles en Claude/Codex/ACP; adaptar el cambio del instalador conservando política de integridad CHATSY (R-02 aún no resuelto por upstream). Aplazar pi-durable/agent-behavior y Agent Workbench/scheduled tasks/computer-use como bloques separados; no hacer merge total de runtimes sin re-ejecutar pruebas Q1 | **ADAPTAR núcleo / APLAZAR bundles** |
| **MCP y extensiones** | Cluster MCP SDK 2.6/tasks/events/resources (16 commits + dependencia + patch); plugin-archive/schemas/trust; Extensions Center/marketplace; CherryIN skills | Adoptar/adaptar MCP 2.6 como bloque atómico (resolver `ClientMcpConnection.ts` y conservar política MCP local CHATSY; U-11 ya adoptado se reemplaza). Usar primitivas genéricas de archivo/firma/validación como blueprint; descartar catálogo oficial CherryHQ, CherryIN y marketplace/relay; aplazar Extensions Center/plugin platform hasta definición propia de confianza de plugins | **ADAPTAR MCP / DESCARTAR catálogo CherryIN y marketplace / APLAZAR extensiones** |
| **Actualizador independiente** | **0 rutas** de `src/main/updater` tocadas por el delta. Cambios adyacentes: Electron 45.8.2 en `package.json`, notas/empaquetado en `electron-builder.yml`, workflows/script de release | No hay conflicto funcional con Native Updater; mantener el actualizador, firma y canales propios. No incorporar workflows de publicación Cherry ni metadatos de release. Electron 45.8.2 afecta runtime empaquetado y debe pasar validación separada NATIVE UPDATER/portable antes de adoptarse | **PRESERVAR; APLAZAR Electron 45.8.2; DESCARTAR release Cherry** |
| **CHATSY HOME** | `pathRegistry.ts` (auto-merge de nuevas rutas), `seederRegistry.ts`/`DefaultAvatarUpgradeSeeder`/`phoneRemoteShortcutSeeder`; `CHERRY_HOME`/overrides | El override portable de `CHERRY_HOME`/config sigue siendo el de CHATSY; las nuevas rutas upstream deben colgar de la raíz correcta (no crear `/home` Cherry). Mantener removidos los seeders de Cherry Cloud/home; no adoptar `DefaultAvatarUpgradeSeeder` (avatar Cherry) ni shortcut Phone Remote si éste se descarta. Verificar `dataReset`/seeder registry | **ADAPTAR rutas / PRESERVAR decoupling / DESCARTAR seeders Cherry** |
| **Instant Boost** | Sin commits/rutas equivalentes en el delta; no hay feature upstream llamada Instant Boost | Sin impacto; sigue pospuesto/fuera de alcance (`AUDIT_V021_EXTRA`). No hay implementación upstream que lo sustituya; no integrar nada en su nombre | **APLAZAR / DESCARTAR (sin candidato)** |
| **Branding y localización** | `f551b099bc` (avatares Cherry), `resources/builtin-agents/cherry-{assistant,support}`, `defaultAssistant.ts`, 38 archivos i18n (`en-us.json` conflicto), 11 commits `i18n`, docs/website | Importar sólo nuevas claves funcionales de features aprobadas y añadirlas a 19 locales CHATSY (es-MX/es-ES incluidas) con `chatsy:i18n:check`; conservar branding, nombre, iconos y promos neutralizadas. Descartar avatares `cherry-ip:sprout`, seeders de avatar y textos promocionales Cherry Cloud/CherryIN | **ADAPTAR i18n / DESCARTAR marca Cherry** |
| **Empaquetado y dependencias** | `package.json` (deps/engines/scripts/versión), `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `electron-builder.yml`, workflows, `scripts/official-plugins/**`, `scripts/db/*`, `@ajv/jose/fflate`, `@modelcontextprotocol@2.6`, `streamdown`, `computer-use` 0.4.1, `@cherryinternal/accounts-portal` | Conflicto directo en `package.json`/builder. Conservar `chatsy-studio`/version/scripts (`build:*`, `chatsy:*`), `publish: never`, portabilidad y dependencias ya curadas; adoptar sólo deps de bloques aprobados (MCP 2.6, patches), no `accounts-portal`, no paquetes de marketplace/plugin/computer-use sin aprobación; posponer Electron 45.8.2. `pnpm-workspace` parches nuevos sólo con su dependencia | **ADAPTAR selectivo / APLAZAR / DESCARTAR** |

---

## 6. Dependencias propietarias o servicios Cherry detectados

| Elemento | Evidencia en v2.2.10 | Impacto para CHATSY | Decisión |
|---|---|---|---|
| `@cherryinternal/accounts-portal` | `package.json` devDependency `0.3.1`; `pnpm-workspace` incluye `../accounts-portal`; integración Cherry Cloud/cuenta | Dependencia interna Cherry que CHATSY retiró deliberadamente (`UPSTREAM_AUDIT_001` R-03/u-12 y política de privacidad); no debe reintroducirse | **DESCARTAR** |
| Cherry Cloud gateway / suscripciones / notificaciones | `src/main/services/cherryCloud/**`; commits `9deab2a5744d`, `be56095a3bfe`, `5d2bcb5991c2`; `CherryCloudQuotaNotice`, `UserAccountPanel`, `apiGateway` model catalog | Servicio/credenciales propios de Cherry; CHATSY no tiene sesión Cherry Cloud y no debe enviar avisos/suscripciones ni consultar catálogo del servidor Cherry | **DESCARTAR**; si se mantiene código dormido, mantener sin inicialización/credenciales |
| Catálogo oficial de plugins | `src/main/features/plugins/package/official/trust.ts:1-119`; `scripts/official-plugins/schemas.ts`; URL `https://raw.githubusercontent.com/CherryHQ/cherry-studio-plugins/main/official-catalog.json`, cabecera `cherry-catalog-v1`, distribución `@cherrystudio/official-*` vía npm; commit `97ea03d20b`/`d651e7af13` | Origen, firma/llaves y distribución CherryHQ; las primitivas genéricas (Ed25519/JWS, expiry/revocation, `@cherrystudio/official-*`) son reutilizables como patrón, pero no como catálogo de CHATSY | **DESCARTAR** catálogo/infra CherryHQ; **ADAPTAR** diseño de firma sólo para un catálogo propio futuro |
| CherryIN / skill marketplace | `cherrySkillMarketplace.ts`, `cherry-ci`/paquetes `@cherryin`; commits `2060e8d46a`, `856ead5157`, `fd63a8f25e`; `src/main/features/plugins/skills/` | Registro/paquetes propietarios CherryIN; no forma parte de la cadena de distribución CHATSY | **DESCARTAR** CherryIN; posibles grupos genéricos de skills aplazar |
| Official Relay / Phone Remote | `OfficialRelayAccessService`, `@cherrystudio/relay-protocol`, `OFFICIAL_RELAY_ORIGINS`, `/api/v1/relay/grants`; commit `866bf16493`; componentes `DeviceConnectionsPanel/*` | El relay oficial depende de grants/identidad Cherry Cloud; la app remota standalone y el shortcut de teléfono no aplican a la identidad CHATSY. El relay self-hosted, si interesa, debe revisarse aparte | **DESCARTAR** relay oficial/app standalone; **APLAZAR** self-hosted |
| `@cherrystudio/computer-use` 0.4.1 | `package.json` 0.1.11→0.4.1; commits `5142742f62`, `40e155dd6a`, `5db1a6b05b`; binarios nativos multi-OS del vendor CherryHQ | Dependencia nativa/vendor-controlled ya usada en 0.1.11; la actualización amplía automatización nativa y binding de ventanas; requiere revisión de licencia, firma, permisos y portabilidad antes de actualizar | **APLAZAR** (revisión separada; no actualizar en 025-A) |
| `@cherrystudio/official-*` y distribución npm de plugins | `trust.ts`/`plugin-build`; `official-plugins` scripts | Catálogo y distribución oficiales CherryHQ; no apropiado para el canal independiente CHATSY | **DESCARTAR** como origen; usar patrón para catálogo propio si se decide en el futuro |

---

## 7. Posibilidades de simplificación (reemplazar parches propios por v2.2.10 canónico)

1. **`customParamsFetch.ts` (U-10):** `v2.2.10` ya contiene la corrección de `tool_choice` (verificado en `0621bfa4:src/main/ai/runtime/aiSdk/params/customParamsFetch.ts:79-85`) + mejoras nuevas de retry/reasoning. Se puede sustituir el parche propio por el archivo canónico upstream y conservar sólo pruebas CHATSY; elimina conflicto.
2. **`AiStreamManager.ts` (U-09):** el parche CHATSY de `conversationId`/cierre está incluido en upstream; tomar la versión 2.2.10 y retirar la duplicación (manteniendo diálogo/telemetría CHATSY).
3. **`ClientMcpConnection.ts` (U-11):** el cluster MCP 2.6 incluye las mejoras de abort/tasks que CHATSY adaptó; adoptar el bloque upstream completo (cliente + patch `@modelcontextprotocol/client@2.6.0`) y retirar el parche propio, conservando sólo la política local de MCP/red local CHATSY.
4. **Logger/redaction (U-02):** upstream ya incluye la base U-02 y añade Basic auth/exact headers; re-basar la adaptación CHATSY sobre el archivo canónico upstream con el ajuste pequeño de `isSensitiveKey` (exención numérica) reduce código divergente y conflictos.
5. **U-03 media/mensajes:** upstream canónico incorpora hydration, `structuredContent`, envelope strip y budget; conservar únicamente la diferencia deliberada de privacidad CHATSY (sin ruta absoluta/`fileEntryId` en avisos) y retirar parches duplicados.
6. **Migraciones DB:** `scripts/db/generate-migrations.ts` de upstream puede sustituir el flujo manual de snapshots/journal de CHATSY y facilitar la resolución del choque 0063; adoptarlo tras adaptar journal/snapshot y validar 0063 local_ai.
7. **`prepareGatewayMessage.ts`, `fs.ts`, `restorePromotion.ts`, modelos locales, `api.ts`:** ya son idénticos a v2.2.10; no hay nada que mantener divergente salvo pruebas/marca.
8. **No hay simplificación sustitutiva upstream** para Vault/Broker, `safePathBoundary`, ALWAYS PORTABLE, CHATSY HOME, Native Updater ni Instant Boost; conservar diseño propio. El patrón de firmas/archivos de `plugin-trust` sirve sólo como referencia de diseño para un catálogo propio futuro, no como reemplazo del updater/vault.

---

## 8. Recomendación de integración a COMMAND / MAGNA

No fusionar `v2.2.10` en bloque (contiene branding/productos propietarios, 57 conflictos, cambia migraciones y un refactor de 230+ archivos). Integración por bloques y en tres olas:

**Ola 0 — decisiones previas (COMMAND):**
1. Confirmar que CHATSY no adopta Cherry Cloud/CherryIN/Official Relay y que mantiene `@cherryinternal/accounts-portal` fuera.
2. Decidir si se desea Extensions Center/plugin marketplace propio y Agent Workbench/Projects; si no, cerrar esos bloques como **DESCARTAR/APLAZAR** y reducir el alcance del merge a fixes/runtime.
3. Aprobar (o no) actualización Electron 45.8.2 y `@cherrystudio/computer-use` 0.4.1, sujetas a validación Native Updater/portable y revisión de licencia/seguridad.

**Ola 1 — P0/P1 (bajo riesgo y valor inmediato, sin features propietarias):**
- Logger/redaction (`7abf08e62f`, `c78e9c2962`) sobre base U-02 CHATSY.
- API Gateway/proveedor fixes genéricos (`gatewayRequest`, `errors`, `provider/config`, `44f86873e9`, `78b4eda4bc`) preservando broker/no-Cherry.
- Migraciones: renumerar 0063/0064 upstream y regenerar snapshot/journal; adoptar generador/journal checks.
- Backup anchor (`f41a02bcaa81`) + PowerService + preferencias/i18n adaptadas y prueba portable.
- MCP 2.6 cluster atómico (SDK + patch + `ClientMcpConnection`/tests) reemplazando U-11 propio; `customParamsFetch`/`AiStreamManager` simplificados a 2.2.10.
- `LocalAgentInstallService`/`installRecipe` auto-merge con guardas de integridad CHATSY; adaptar `LocalClaudeConnection`/runtime fixes preservando Q1 broker/attach.
- i18n/branding: sincronizar claves nuevas a 19 locales, conservar CHATSY brand/es-MX, descartar avatares/promos Cherry.
- Validar con `pnpm typecheck:node`, `typecheck:web`, pruebas unitarias afectadas, `chatsy:portable:*`, `chatsy:i18n:check`, `chatsy:branding:check`, suites Q1 en entorno aislado (sin reabrir Q1).

**Ola 2 — P2 UI/producto (tras Ola 0/1):**
- Agent sessions/sidebar/tabs/tool-timeline/HTML artifact y fixes de UX asociados, adaptando conflictos de UI/i18n y excluyendo Cherry Cloud quota/marketplace.
- Fixes MCP/knowledge/scheduled-tasks visibles que no introduzcan dependencias de Workbench.
- Backup UI/opciones y mejoras de proveedor seleccionadas.

**Ola 3 — APLAZAR (no en próxima integración):**
- Agent Workbench/Projects/Workspaces/VCS/GitHub plugins (incl. migración 0063 de proyectos, si aplica).
- Refactor `agent-behavior`→`pi-durable` (borrado 105 archivos / 125 cambios) y features durables dependientes.
- Scheduled Tasks background completos, Gen-UI, Extensions Center/marketplace, Phone Remote, Computer-use 0.4.1, Electron 45.8.2, catálogo oficial de plugins/CherryIN/Official Relay.
- `Instant Boost` (sin candidato upstream).

**Ola 4 — DESCARTAR formalmente:**
- Cherry Cloud gateway/suscripciones/promos, `@cherryinternal/accounts-portal`, CherryIN, catálogo oficial `CherryHQ/cherry-studio-plugins`, Relay oficial/Phone Remote, workflows de publicación Cherry, metadata release/Contributing/website/.agents Cherry, avatares/branding `cherry-ip:sprout` y `DefaultAvatarUpgradeSeeder`.

**Mecánica de integración:**
- Trabajar desde `5b573a23` con base CHATSY en archivos protegidos (vault/broker/portable/HOME/updater/branding/scripts/`workflows`); aplicar cambios upstream por cluster con `git show`/cherry-pick selectivo y resolución manual de los 57 conflictos; **nunca** hacer merge total de la rama release.
- Registrar cada bloque adoptado/adaptado en `docs/chatsy/UPSTREAM_TRACKER.md` con commit upstream/PR/pruebas; no actualizar `CHATSY_UPSTREAM_VERSION` hasta completar y licenciar/atribuir; mantener `LICENSE`, `LICENSES.md`, `THIRD_PARTY_NOTICES.md` y AGPL.
- Añadir sólo las claves/dependencias de clusters aprobados; regenerar `pnpm-lock` con `--frozen-lockfile` y no introducir `@cherryinternal/accounts-portal`.
- Mantener Norton/protecciones sin cambios y no ejecutar instaladores/scripts upstream; no push/merge/publicación en esta misión.

---

## 9. Evidencia reproducible, alcance y limitaciones

**Comandos base usados (read-only; repo upstream en bare aislado con alternates al almacén local):**
```text
git ls-remote --tags https://github.com/CherryHQ/cherry-studio.git v2.2.8 v2.2.9 v2.2.10
# bare aislado: fetch de refs/tags/v2.2.9 y v2.2.10; alternates -> repo local
git rev-list --count a722c29d..5b573a23            # 575 upstream ya integrados
git rev-list --count 5b573a23..0621bfa4            # 261 pendientes
git diff --name-status --no-renames 5b573a23 0621bfa4  # 1725 rutas
git diff --name-status 5b573a23 0621bfa4              # 1625 archivos con renames
git merge-tree --write-tree --messages 6cbc1b04 0621bfa4  # 57 conflictos
git show 0621bfa4:src/main/features/plugins/package/official/trust.ts
git show 0621bfa4:src/main/ai/runtime/aiSdk/params/customParamsFetch.ts
```
**Clasificación de archivos:** mapas de árboles `ls-tree -r` de `5b573a23`, `6cbc1b04`, `0621bfa4` (estado/presencia/blob por ruta), no una mera salida de `diff --stat`. Los recuentos por tipo de commit y scopes provienen de `git log --no-merges` de `5b573a23..0621bfa4`.

**Limitaciones:**
- Inventario de alto nivel + revisión focalizada de los archivos críticos/conflictivos; no se hizo lectura línea a línea de los 174 fixes ni de las 1,625 rutas (docs, `.agents`, website y tests incluidos en el conteo bruto). Los 261 commits y sus rutas quedan referenciados por SHA/intervalo para auditoría de seguimiento.
- Análisis de licencias/propiedad de paquetes Cherry se basa en nombres/rutas/fuentes observadas (`@cherryinternal/accounts-portal`, catálogo `CherryHQ/cherry-studio-plugins`, relay/grants, CherryIN, paquetes `@cherrystudio/*`); no se ejecutó revisión legal formal ni instalación de dependencias.
- No se ejecutó código upstream, tests, instaladores ni binarios; no se tocó el worktree de MAGNA, código productivo, pruebas ni Norton. El worktree de MAGNA permanece limpio (`6cbc1b04…`).
- El `merge-tree` detecta conflictos textuales y de tres vías; conflictos semánticos (p. ej. migraciones, branding, broker, builds) pueden requerir ajustes adicionales aunque Git auto-mergee.
- No se reabre Q1 ni se emite una nueva auditoría de seguridad; las referencias a Vault/Broker/portable/updater son de impacto arquitectónico para la comparación upstream.

**Dictamen final: `UPSTREAM INVENTORY READY`.**


