# CS-UPSTREAM-001 — Divergencia arquitectónica y matriz de conflictos

- **Baseline CHATSY:** `C:\Azuara\Chatsy Studio-INTEGRATION`, `chatsy-integration`, `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`, v0.4.1.
- **Referencia:** Cherry Studio `v2.2.12` = `947ccd131c09475d56b60d5c42ef23fd3d114d59` (copia independiente `upstream-reference`).
- **Ancestro común:** `31451eff9af13ae408608ebf5190a58469490533`.
- **Modo:** auditoría estática read-only; no se modificaron worktrees protegidos.
- **Base cuantitativa:** 334 commits upstream y 2 780 archivos cambiados sobre el ancestro; 60 commits CHATSY y 1 117 archivos divergentes sobre el ancestro; 1858 archivos entre v2.2.11 y v2.2.12; detalle en `evidence/`.

## 1. Linaje y capas de CHATSY STUDIO

CHATSY no es un fork lineal de v2.2.12. Su árbol es una composición selectiva en capas verificada por `evidence/baseline-verification.txt` y `evidence/chatsy-commits-above-ancestor.txt`:

1. **Base Cherry Studio v2.2.10** (`0621bfa4faa18e20ebb053825ed73731bf60d126`), traída por `229cd6ae66`, `58d1af92af`, `0621bfa4fa` y el commit de integración `a0cb1b1728` / checkpoint `c5f7dcb300`.
2. **Capa funcional CHATSY v0.3.1/v0.4.x**: identidad `CHATSY STUDIO`, `chatsy-data` portable, CHATSY HOME/Command Code/OpenCode, i18n es-MX, Native Updater propio deshabilitado (`CHATSY_APP_UPDATES_ENABLED=false`), Vault con recovery key/auto-lock (CS-FIX-002), TASTE Engine (CS-TASTE-001/002-A1), CS-WORK-001/002/003 y correcciones propias; consolidada en `e722e948ca`, `3d3c215151`, `185304d732`, `105c48fb37`.
3. **Adaptaciones selectivas upstream ya integradas** (no merge del árbol): CS-DEV-001 P01/U06 (en `docs/agent-reports/diesel/CS-DEV-001_PORTABLE_SAFETY.md` y commits `3a4ad19c20`, `6bd5b6fa35`, `a4f705db29`, `6cc1e9475a`, `d0baf99ea5`, `19db4afe33`, `2f53ef6e34`, `8671782cd5`, `a8ccbd843a`, `0e122d4d1d`), CS-DEV-002A/002B P02 (`386f28471b`, `7aab595cfd`, `61b1e1dec3`, `4d65032187`, `3d432695cd`, `1da0ff12e2`, `9de3e7ecc3`, `6e16ee9663`, `ebefeee938` y CS-WORK-001/002/003 `6e2ca4a36a`, `5f78043064`, `c4a5b9e48e`), CS-DEV-003 P03 (`bc632e96c7`, `f9eacd3dab`, `490a4f9107`, `606b1fd9bb`, `d9d99c5a20` y tag de imagen `f2506743f8`), CS-DEV-004 P04 (`28063ecb1a`), CS-DEV-005 P05 (`f98f56fcfa`, `372f57adb1`), CS-FIX-001 (`29a37701d0`), CS-TASTE-002-A1 (`775d10c5b6`, `ef8079ed47`).
4. **Referencias documentales previas**: `C:\Azuara\Chatsy Studio\docs\agent-reports\diesel\CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` y `CS-UPSTREAM-001_IMPLEMENTATION_PROPOSAL.md` (unidades U01–U06/P01–P05) no están en `chatsy-integration`; se consultaron en solo lectura para alinear la procedencia. La evaluación previa cubría seguridad/portabilidad/proveedores/WORK/documentos/LOCAL AI; esta auditoría amplía A UI/UX, CHAT, TASTE, SKILLS, ARTIFACTS y la ventana v2.2.12 completa (incluidos backports #29978/#30011/#30006/#30132/#30152/#30154).

### 1.1 Consecuencia arquitectónica

- CHATSY tiene **islas propias** que upstream no conoce: `src/main/features/taste/**`, `src/main/services/credentials/**`, `src/main/core/preboot/{portableStorage,portableTrayRestore,updaterGate}.ts`, `scripts/chatsy/**`, `resources/chatsy-branding/**`, `src/main/updater/**`, `src/renderer/components/Avatar/ChatsyAvatar.tsx`, parches propios en `agent-runtime-pi-durable`, `piDurable`, Claude Code, prompts, MCP y notificaciones.
- Upstream v2.2.12 tiene **islas nuevas** que CHATSY no conoce: `src/main/ai/localModel/{engines,capabilities/llm,installation/*}`, `packages/agent-runtime-pi`, `src/main/services/plugins/builtin/**`, `src/main/data/services/{PluginService,McpToolService}.ts`, `migrations/sqlite-drizzle/0065_plugin_ownership.sql` y `0066_agent_session_message_pos_index.sql`, `src/renderer/hooks/useMinimalMode.ts`, `src/renderer/pages/settings/DependenciesSettings/LocalModelsSection.tsx`, nuevas herramientas/instrucciones en plugins.
- El árbol upstream tiene **2 780 archivos** cambiados frente al ancestro; CHATSY **1 117**. Un merge/rebase completo es inviable para la política `SELECTIVE SYNC` y para los contratos CHATSY.

## 2. Divergencias por dominio

### 2.1 Identidad, marca, distribución y empaquetado
| Aspecto | CHATSY | Upstream v2.2.12 | Impacto/estrategia |
|---|---|---|---|
| `appId` / `productName` | `com.chatsy.studio` / `CHATSY STUDIO` | `com.kangfenmao.CherryStudio` / `Cherry Studio` | `KEEP OURS`; nunca importar `electron-builder.yml`/workflows de release. |
| Distribución Windows | ZIP portable autocontenido (`win.target: dir` + `scripts/chatsy/build-portable-zip.mjs`), sin NSIS/SFX/Registro | NSIS + portable electron-builder, auto-update | `KEEP OURS` (H-08). |
| Protocolo | `chatsy://` (hereda `cherrystudio://` solo argv/CLI) | `cherrystudio://` | `KEEP OURS`. |
| Updater | Native Updater propio, Ed25519, backup/rollback, `CHATSY_APP_UPDATES_ENABLED=false` | `electron-updater`/release Cherry | `KEEP OURS`; no activar auto-update. |
| Licencias en paquete | Conserva LICENSE/NOTICE/Electron/Chromium + `THIRD_PARTY_NOTICES.md`; `chatsy:artifacts:check` 14 tokens prohibidos | Excluye LICENSE/NOTICE en `files` | `KEEP OURS`; no copiar exclusiones. |
| Marca/idioma | Recursos `resources/chatsy-branding`, defecto es-MX, `chatsy:branding:check`/`chatsy:i18n:check` | Recursos/UI Cherry, 19 locales sin es-MX | `ADAPT` cualquier string/asset nuevo; no usar tokens CherryHQ. |

### 2.2 Portabilidad, preboot y rutas
- CHATSY sobrescribe `app.setPath('userData'|'sessionData'|'temp'|'crashDumps')` al árbol portable (`chatsy-data/profile`, `chatsy-data/home`, `logs`, etc.) en `src/main/core/paths/constants.ts` y `preboot/portableStorage.ts`; `PORTABLE_LAYOUT_ERROR` fail-closed y comprobación de espacio libre (≥64 MiB).
- Upstream no tiene esos archivos; su `pathRegistry.ts` añade `feature.ffmpeg.binary`, `feature.llama_server.binary`, `feature.llm.models` colgando de `appUserDataToolchain`/`appUserDataRuntime`, y sus features D-02/E-03/F-01 escriben ahí.
- `git diff --stat ef8079..947ccd -- src/main/core/paths src/main/core/preboot` muestra 14 archivos y ~708 líneas “removidas” del lado CHATSY (son archivos propios que upstream no tiene): cualquier merge de paths/preboot es conflicto garantizado. Debe tratarse como integración manual con `portableLayout.test.ts`, `userDataLocation.test.ts` y `chatsy:artifacts:check` (H-07).
- `src/main/services/notesDirectory.ts` y `src/main/services/file/utils/managedStorageGuard.ts` difieren: CHATSY usa prefijo `startsWith`; upstream usa `path.relative`/`isOutsidePath` (H-03).
- No existe (ni upstream ni CHATSY) una corrección de reubicación de carpeta portable/cambio de letra de unidad; los nuevos modelos/runtimes de D-02 aumentarían el riesgo de datos pesados fuera de backup si no se añaden a `chatsy-data`.

### 2.3 Credential Vault y TASTE ENGINE (islas propias)
- **Vault:** `src/main/services/credentials/{credentialVault,credentialVaultService,vaultCore,credentialScopes,preferenceSecrets,providerSecrets}.ts` (+ IPC/UI/tests) no tiene equivalente upstream. Upstream usa `safeStorage` en flujos puntuales (Copilot, OAuth MCP) y preferencias/DB para el resto. El Vault CHATSY (AES-256-GCM/AAD, recovery key, auto-lock, backups, fail-closed) es canónico y alimenta la clave de TASTE (`vaultKeyProvider`/`vaultPort`/`credentialVaultPort`).
- **TASTE:** 39 archivos versionados en `src/main/features/taste/**`; flags `taste.engine.enabled`, `taste.learning.enabled`, `taste.memory.autolearn.enabled` con default `false`; store `chatsy-data/profile/taste/taste.store.json` v2/v3 sellado por registro, tombstones, export/import cifrado, resolución determinista ES/EN, operaciones verificadas por turno y CS-TASTE-002-A1 (autorización granular/ambigüedad/purga historial). Upstream no tiene concepto equivalente.
- **Integración con prompts:** CHATSY inyecta TASTE en `buildAgentPrompt.ts`, `assembleSystemPrompt.ts`, `buildAgentParams.ts`, `durablePrompt.ts`, `PersistentChatContextProvider.ts`, `userProfileContext.ts` y `TasteMemoryTool.ts`; deduplica perfil y líneas `USER.md`/`FACT.md`. Cualquier cambio upstream de `promptContext.ts`/`bootstrap.ts`/`agentMemory.ts` (notablemente #28717) debe reconciliarse; `#28717` además introduce `mcp__workspace__config` y rutas absolutas en bootstrap, incompatible con la configuración actual CHATSY (`mcp__cherry-tools__*`).
- **Memoria de agente upstream:** convive como conocimiento de agente (`SOUL.md`, `USER.md`, `FACT.md`, `JOURNAL.jsonl`, MCP `agent-memory`); TASTE no la copia ni la indexa automáticamente. Upstream v2.2.12 la reorganiza bajo plugins integrados y añade opt-out (#29589); si F-01 se adopta, C-02 obliga a `ADAPT` con TASTE.

### 2.4 CHATSY WORK y runtimes de agentes
- CHATSY tiene `packages/agent-runtime-pi-durable` y `src/main/ai/runtime/piDurable/*` modificados por CS-WORK-001/002/003 (finalización idempotente, revisión vigente, stop manual, `/goal edit` seguro, aislamiento `project_context`/`global_instructions`), U02-03 (compactación/proyección), U02-04a (recovery), U06-01? no (DEFER), CS-FIX-001 (tipos Pi Durable). Upstream v2.2.12 **no** contiene esas correcciones; no deben perderse en un cherry-pick.
- Upstream añade en la ventana: background Bash/shellCompletion (E-02), `agent-runtime-pi` nativo + Claude sin binarios de plataforma (E-03), resource leases/ACP+Codex sharing/runtime open contract (E-04), upgrades CLI (E-06), worktree defaults VCS (E-07), usage unificado (E-05), delivery/notificaciones (E-08), aprobaciones/composer (E-09), UI de sesiones (E-10).
- Paquetes runtime: CHATSY carece de `packages/agent-runtime-pi`; `packages/agent-runtime-claude-code` y otros divergen por U02-03/U02-04/U05-02/CS-FIX-001. `git diff` de Claude Code (12 archivos, +352/–84) y `agent-runtime-pi-durable` es significativo; E-02/E-03/E-04 deben hacerse en serie con reconciliación explícita.
- Aprobaciones/seguridad: CHATSY tiene `toolApproval` base + U05-02 (`supportsDocuments`, tool guard `mcp__cherry-tools__to_markdown`); upstream introduce gates nuevos (`chatGate`, `claudeGate`, `piToolGate`, `nativeDecision`, `shellProgramExtractor`) acoplados a #28717/F-01/E-09. No importar gates aislados sin el modelo de plugins o adaptarlos.

### 2.5 Proveedores, catálogo y política
- CHATSY `packages/provider-registry/data/providers.json` tiene 70 proveedores vs 71 upstream: solo upstream `cherryin`, `qwen-token-plan`; solo CHATSY `silicon-cn`; `silicon` y `gateway` difieren. `models.json` 1 047 vs 1 057 (10 modelos nuevos upstream: claude-opus-5-6, claude-sonnet-5-6, gemini-helium, k3-2-flash, hy4-1-flash y 5 más); `provider-models.json` 2 123 vs 2 100 (+36 upstream; –59 propios de `silicon-cn` respecto a upstream).
- CHATSY: `chatsy:providers:check` valida OpenRouter/Command Code/OpenCode/proveedores locales; presets de proveedor personalizado OpenAI-compatible; CHATSY HOME se siembra como proveedor custom; Cherry Cloud/CherryAI deshabilitados; `ProviderRegistryUpdaterService` condicionado/apagado; `chatsy:artifacts:check` prohíbe endpoints Cherry; OpenRouter envía cabeceras propias CHATSY (`HTTP-Referer`/`X-OpenRouter-Title`).
- Upstream: añade Qwen Token Plan, CherryIN, nuevos modelos/precios, XAI/Gateway/etc; `@cherryinternal/accounts-portal` en devDependencies; gzip CherryIN/Cloud; onboarding consentido. No adoptar datos globales sin merge selectivo: `B-03` (catálogo) preserva overrides CHATSY; `B-04` (Qwen Token Plan) diferido; `B-05`/H-05/H-09 rechazados.
- Compatibilidad de proveedores: CHATSY ya adaptó U03-01..U03-05; upstream tiene trenes SDK/parches (`#29802`, `#29744`, `#29629`) y Codex websocket; diferidos en B-02/H-06.

### 2.6 Chat, mensajes y UI
- CHATSY tiene base v2.2.10 con divergencias propias mínimas en chat/bloques (desde ancestro: `MessagePartsRenderer.tsx` +11/–1, `MessageProcessGroup.tsx` +7/–3, `NotificationService.ts` +3, `AssistantAvatarImage.tsx` +18, `ChatsyAvatar.tsx` +25). Esto hace que las features UI upstream (header, process groups, tool timeline, commentary, notificaciones, perf StreamText) sean **adaptables con conflictos moderados**, salvo minimal mode (193 archivos) y StreamText/parche Radix.
- Upstream añade 19-locale strings y cambios de layout; CHATSY añade `es-mx.json`/`main es-mx.json` y defecto es-MX, con `chatsy:i18n:check`/`i18n:check`; toda adaptación debe actualizar es-MX/es-ES (no basta copiar `en-us`).
- Markdown/HTML artifacts: `packages/ui` comparte base; `G-04` es un fix de una línea+tipos; `G-01` núcleo de artifacts idéntico.
- Avatares: CHATSY `ChatsyAvatar` (identidad propia) + `packages/cherry-avatar` con default `cobalt`; upstream añade `hex-*`/Upload tab y default `cherry` (A-01). Mantener precedencia CHATSY y tokens existentes.

### 2.7 LOCAL AI
- CHATSY: `src/main/ai/localModel/{acquisition,capabilities/{asr,embedding,ocr,tts},catalog,installation,runtime}`; proveedores externos Ollama/LM Studio/llama.cpp/vLLM/custom/CHATSY HOME; dependencias `@cherrystudio/mlx-asr/tts` desde GitHub CherryHQ; watchdog U04-01 ya integrado.
- Upstream: nueva pila `engines/{llamaServer,mlx,ryzenHybridBridge}`, `capabilities/llm`, `installation/{modelBundles,modelResolution,modelResources,RuntimeArtifactManager,sharedFiles}`, `packages/provider-registry/src/{local-models,hardware-profiles,engines}` y datos `local-models.json`/`local-runtimes.json`; dependencias `@mlx-node/* 0.0.38`; runtimes descargados on-demand; `feature.llm.models`/`llama_server`/`ffmpeg` en pathRegistry. Diferido D-02/D-03/D-04 con evaluación CHATSY HOME; `D-05` preserva proveedores externos.
- Implicación: adoptar D-02 requiere D-04 (dependencias/lockfile), H-07 (rutas portables), H-10 (licencias/avisos) y H-06 (tren deps); no sustituye LOCAL AI actual ni debe instalar CUDA/modelos ahora.

### 2.8 SKILLS, plugins y Extensiones
- CHATSY y upstream comparten base `packages/plugin-sdk`, `plugin-cli`, `plugins/vcs`, `plugins/github` sin cambios CHATSY desde ancestro; Extensions UI/`skill.*` fueron modificados por CHATSY para consentimiento remoto (`app.privacy.remote_catalogs.enabled=false`, autorización en `skill.*`).
- Upstream #28717 reescribe la plataforma de plugins integrados (486 archivos, migración 0065), mueve MCP servers/prompts/guidance/skills, añade `PluginService`/`McpToolService`, gates de aprobación y catálogo `builtinPluginTools`; #29884 añade catálogo/backport; #28677/#28690/#28678/#29432 añaden tarballs npm firmados y catálogo oficial.
- CHATSY tiene maquinaria oficial parcial (`archive/contracts/manifest/trust` + tests, sin `OfficialPluginClient`/download verification) y no tiene `libnpmpack`; no hay canal npm/claves CHATSY. F-01/F-02/G-05 diferidos; F-03 aplicable por lotes; F-04 preserva privacidad/marca; F-05 licencias.
- Futuro CHATSY SKILLS: única vía razonable es reutilizar `plugin-sdk`/catálogo integrado propios tras adaptar F-01, con firma/consentimiento/canal propios; nunca claves/catálogo CherryHQ.

### 2.9 Artefactos y documentos
- Núcleo idéntico (ArtifactService/DB 0042/backfill/report artifacts/HTML artifacts/Gen UI). Diferencias: reubicación de instrucciones/tools bajo plugins (#28717) y tooltips/padding HTML; G-04 fallback Markdown; G-02 file-preview image centering; G-03 documentos/Office/PDF guard ya adaptado con nombre de herramienta CHATSY `mcp__cherry-tools__to_markdown` (no upstream `mcp__files__to_markdown`).
- `packages/file-preview` solo difiere en 9 archivos (220 líneas) por #29978; no hay nuevos formatos de documento en la ventana.

### 2.10 Dependencias, migraciones y build
- `evidence/package-diff-up-vs-chatsy.txt`: 6 diffs de dependencias (Claude SDK 0.3.350 vs 0.3.355; `@cherrystudio/mlx-*` GitHub vs `@mlx-node/*` npm 0.0.38), 24 devDeps (bumps AI SDK, TS/tsrs, `@cherryinternal/accounts-portal` solo UP, `@vercel/ai-sdk-openai-websocket-fetch`, `immutable`, `libnpmpack`, `tla`, `xz-decompress`, `fflate` solo CHATSY), scripts `chatsy:*`/`--publish never`/`run-electron-vite` propios.
- `pnpm-workspace.yaml`: upstream actualiza overrides/patches/`minimumReleaseAgeExclude`, elimina `packageExtensions` de TS 7.1.1-rc, añade overrides `@mlx-node/core>*` y ~8 patches nuevos de AI SDK/provider-utils.
- Migraciones: CHATSY head `0064_agent_session_completed_at.sql`; upstream añade `0065_plugin_ownership.sql` (destructiva sobre tablas plugin/mcp) y `0066_agent_session_message_pos_index.sql`; snapshots/journal difieren. Requiere renumeración y pruebas H-04.
- Build/empaquetado: electron-builder diverge en appId/productName/targets/protocolo/licencias/release history (H-08); upstream workflows de publicación Cherry permanecen deshabilitados/ausentes en CHATSY (`.github/workflows-disabled/upstream/*` según `DISABLED_WORKFLOWS_INVENTORY.md`).

## 3. Matriz de conflictos

| Área / cambio upstream | Divergencia CHATSY | Nivel de conflicto | Resolución propuesta | Hallazgos |
|---|---|---:|---|---|
| Merge/rebase v2.2.12 completo | 1 117 archivos propios; 2 780 upstream; islas TASTE/Vault/portable/updater | **Bloqueante / Rechazado** | `SELECTIVE SYNC` por commits/unidades; nunca merge | Todos |
| `electron-builder.yml`, workflows, updater | Identidad/marca/ZIP portable/updater propio/licencias | **Alto** | `KEEP OURS`; no aplicar diff de build | H-08, H-05 |
| `src/main/core/preboot/*`, `constants.ts`, `pathRegistry.ts` | Archivos portable propios; nuevas claves `llm.models`/`llama_server`/`ffmpeg` | **Alto** | Integración manual + tests portables solo si D/F/E-03; no merge | H-07, D-02/D-04, E-03 |
| Migraciones DB 0065/0066 | Head CHATSY 0064; sin snapshots nuevos; 0065 destructiva | **Alto** | Renumerar, regenerar, probar migración sintética/backup; gate de B-10/F-01 | H-04, B-10, F-01 |
| `promptContext.ts`/`bootstrap.ts`/`agentMemory.ts` + #28717 | TASTE/CS-WORK-003/CS-WORK-001-002; tools `mcp__cherry-tools__*` | **Alto** | No aplicar #28717 literal; si F-01, ADAPT con TASTE/CS-WORK | C-02, F-01, E-02 |
| `agent-runtime-pi-durable`/`piDurable` + E-02/E-04 | CS-WORK-001/002/003, U02-03/04a/06, CS-FIX-001 | **Alto** | Reconciliar por unidad con pruebas de contrato/nativas | E-02, E-04, E-01 |
| `agent-runtime-claude-code` + U05-02 + E-03/E-09 | Guard PDF/nombre tool CHATSY, U02-03/06 | **Medio-Alto** | ADAPT manual; no perder `mcp__cherry-tools__to_markdown` | G-03, E-03, E-09 |
| `agent-runtime-pi` nuevo + scripts build | CHATSY no tiene paquete; `packages:build` propio | **Medio** | DEFER; si se adopta, añadir workspace/packages:build/lockfile/portable | E-03, H-06 |
| `src/main/services/plugins/builtin/**`, F-01/F-05 | Plugin stack CHATSY base + consentimiento; MCP servers/prompt/approval propios | **Alto** | DEFER; plan maestro con migración 0065, C-02, E-09 | F-01, G-05, C-02 |
| `src/main/ai/localModel/{engines,capabilities/llm}` + D-02/D-03/D-04 | Local AI auxiliar CHATSY; deps forks vs npm; paths | **Alto** | DEFER a CHATSY HOME; no sustituir LOCAL AI/proveedores externos | D-02..D-04, H-07, H-10 |
| `src/renderer/components/chat/**` UI upstream (A-03/A-04/A-06/A-07/A-08) | Divergencias propias mínimas en chat; locale es-MX; branding | **Bajo-Medio** | ADAPT por lotes con pruebas renderer/es-MX | A-03/A-04/A-06/A-07/A-08/A-09 |
| `StreamText`/`MessageListProvider` + patch Radix | CHATSY sin patch; lockfile propio | **Medio** | ADAPT aislado con verificación lockfile; si no, DEFER | A-07, H-06 |
| `AvatarPicker`/`cherry-avatar` | `ChatsyAvatar` propio, default `cobalt`, tokens; upload ya parcial | **Bajo-Medio** | ADAPT preservando marca/default y reglas de precedencia | A-01 |
| `NotificationService` (A-08) | +3 líneas propias; call sites Cherry Cloud a retirar; TASTE/Vault | **Medio** | ADAPT; retirar cloud; probar toasts/OS/centro | A-08, E-08 |
| Catálogo de proveedores/modelos (B-03/B-04/B-05) | 70 vs 71 providers, silicon-cn/silicon/gateway propios, defaults vacíos, policy | **Medio** | Merge selectivo de datos; preservar overrides; rechazar CherryIN/Cloud | B-03..B-05, H-05 |
| Tren SDK/parches (B-02) | SDK/parches/lockfile v2.2.10, U03 slices propios | **Alto** | DEFER como tren separado; gate de build/portable | B-02, H-06 |
| `file-preview` G-02, `rehype-harden` G-04 | Sin divergencia funcional | **Bajo** | ADOPT independiente | G-02, G-04 |
| `plugins/vcs`/`plugin-sdk` E-07 | CHATSY sin cambios desde ancestro en esos paquetes | **Bajo-Medio** | ADAPT; validar interacción con Work/session y SDK plugins | E-07, E-08 |
| `src/renderer/pages/agents/{AgentChat,AgentPage,Sessions}.tsx` | CS-DEV-002A/002B/CS-WORK filas propias | **Medio** | ADAPT conservando aislamiento de sesiones/workspace y estados | E-10, B-10 |
| `#29978` backport (B-10 + G-02) | Sin `pos` index/tree; migración 0066; AgentSession* adaptados | **Medio-Alto** | ADAPT; renumerar migración, reconciliar servicios, separar G-02 | B-10, G-02, H-04 |
| `src/main/core/paths`/preboot diff | Archivos portable ausentes upstream | **Alto** | `KEEP OURS`; no aplicar borrados upstream | H-07, H-08 |
| H-03 lote pequeño seguridad | Archivos destino presentes; residual U01-05 | **Bajo** | ADAPT/ADOPT; residual path guard primero | H-03, H-02 |

## 4. Oportunidades de sustitución de soluciones propias por upstream (con ventaja demostrable)

| Solución propia CHATSY | Alternativa upstream v2.2.12 | Ventaja demostrada | Decisión |
|---|---|---|---|
| `notesDirectory.ts`/`managedStorageGuard.ts` con `startsWith` (residual U01-05) | `path.relative`/`isOutsidePath` (`2527339221`) | Cierra alias/case/segmentos residuales que `startsWith` no normaliza; cambio mínimo y fail-closed | **Sustituir** (H-03, ADAPT). |
| Watchdog de descarga de modelo (antes sin timeout) | `createAttemptWatchdog` (`584d92beef`) | Evita bloqueo permanente entre espejos | **Ya sustituido** (D-01, U04-01). |
| Slices manuales U03-01..05 | Tren SDK/parches upstream (`#29802`, `#29744`) | Cobertura más amplia de relays/OpenRouter/Ollama y replay nativo; pero acoplado a lockfile/parches | **No sustituir aún**; `DEFER`/investigar tren separado B-02; conservar slices como red de seguridad. |
| `NotificationService` acoplado centro/OS | `NotificationService` desacoplado (`7e350c0245`) | Diseño más limpio, menos ruido, OS independiente; 14 archivos y tests | **Sustituir/adaptar** (A-08, ADAPT). |
| `AvatarPicker` propio con Upload por drag y sin color custom | `AvatarPicker` con Upload tab/custom colors (`2e42848b85`) + defaults agentes (`b876af8427`) | Mejor UX y personalización; no sustituye `ChatsyAvatar` de marca | **Adoptar parcialmente** (A-01, ADAPT preservando `ChatsyAvatar`/default `cobalt`). |
| Chat UI de v2.2.10 (header, process groups, tool timeline, commentary) | Features UI v2.2.12 (A-03/A-04/A-05/A-06) | Upstream ya resuelve estos flujos con pruebas; CHATSY no tiene fork propio relevante en esos archivos | **Adoptar por lotes** (ADAPT; conflictos bajos/medios). |
| `StreamText`/scroll rendering v2.2.10 | `#29870` con parche Radix | Menos redraws y trabajo redundante; beneficio de rendimiento | **Adoptar si el parche se aísla** (A-07, ADAPT). |
| Markdown harden sin fallback | `?? tree` (`#29720`) | Evita crash/loss de render si harden devuelve undefined | **Sustituir** (G-04, ADOPT). |
| File preview imagen sin centrar | Backport `#29978` file-preview | Layout correcto imagen | **Sustituir** (G-02, ADOPT). |
| PDF guard Claude Code con tool name CHATSY | `974c3876b3`/U05-02 (ya adaptado) | Ya adoptado; mantener nombre `mcp__cherry-tools__to_markdown` | **Conservar adaptado** (G-03, ALREADY PRESENT). |
| Maquinaria `plugins/package/official` dormante sin verificación npm | `OfficialPluginClient` + tarballs firmados (`#28690/#29432`) | Verificación integridad/expansión/ruta antes de extraer; solo útil con catálogo/claves propias CHATSY | **No sustituir ahora** (F-02, DEFER; no usar claves CherryHQ). |
| Plataforma de plugins/extensiones base + skills parciales | Agent-plugins `#28717` + `#29884` | Gestión integrada de tools/skills/guidance y catálogo; enorme y acoplado a migración 0065/TASTE | **No sustituir aún** (F-01, DEFER; plan maestro). |
| LOCAL AI auxiliar + proveedores externos | Pila GGUF/MLX/Ryzen (`#29761`+) | Chat local gestionado; requiere binarios/hardware/licencias/rutas portables; no sustituye a Ollama/LM Studio | **No sustituir** (D-02..D-04, DEFER; evaluación CHATSY HOME). |
| Pi Durable con CS-WORK-001/002/003 | Upstream no trae esas correcciones; sí background Bash/leases/Pi RPC | Upstream E-02/E-03/E-04 aportan fiabilidad/rendimiento, pero no cubren los bugs CS-WORK | **Conservar CHATSY** y adaptar E-02/E-04 encima; no reemplazar CS-WORK. |
| Vault propio / TASTE / Native Updater / portabilidad | Upstream no tiene equivalentes (safeStorage/Cloud/release Cherry) | Contratos superiores para CHATSY (cifrado, recuperación, TASTE, ZIP portable, sin admin) | **Conservar** (H-01, H-08, C-01..C-03, D-01). |
| Provider registry CHATSY (silicon-cn/silicon/gateway) | Catálogo upstream con 10 modelos nuevos y 36 provider-models | Datos actualizados de modelos | **Complementar** con merge selectivo B-03; no reemplazar overrides. |

## 5. Brechas que no se resuelven con upstream

- **CS-WORK-001/002/003**: mitigados/implementados en CHATSY (`6e2ca4a36a`, `5f78043064`, `c4a5b9e48e`); upstream no contiene estas correcciones. Conservar y probar ante cualquier cambio de E-02/E-04.
- **CS-WORK-004 / avisos de limpieza de terminal**: upstream `0e1add1dce` oculta avisos y elimina botón (rechazado U02-08); CHATSY debe mantener aviso veraz/reintento propio (no resuelto por upstream).
- **Reubicación de carpeta portable/cambio de letra**: ningún commit upstream de la ventana lo corrige; D-02 añade modelos/binarios pesados y aumenta el riesgo.
- **TASTE sync/cloud**: no hay implementación upstream equivalente; cualquier sync futura debe ser CHATSY.
- **Herramientas con nombre canónico CHATSY**: `mcp__cherry-tools__to_markdown`/`config`; upstream #28717 introduce `mcp__files__*`/`mcp__workspace__*`; no renombrar sin plan de migración de prompts/agent guard/TASTE/CS-WORK.
- **Licencias de Ryzen Hybrid Bridge / `@mlx-node`**: no verificadas en esta auditoría; no adoptar D-02/D-04 sin revisión legal y avisos.

## 6. Guardrails arquitectónicos para cualquier sincronización futura

1. **Prohibido merge/rebase del árbol upstream** o de `package.json`/`pnpm-lock.yaml`/`electron-builder.yml`/preboot/paths completos.
2. **Capas separadas y conmutables**: cada hallazgo aprobado en commits/unidades propias, con pruebas y reversión; los `DEFER`/`REJECT` no entran al árbol.
3. **Preservar islas CHATSY**: `src/main/features/taste/**`, `src/main/services/credentials/**`, `src/main/core/preboot/*portable*`, `src/main/updater/**`, `scripts/chatsy/**`, `resources/chatsy-branding/**`, `ChatsyAvatar`, `capa es-MX`, `mcp__cherry-tools__*`.
4. **Preservar no-dependencias**: sin `@cherryinternal/accounts-portal`, sin Cherry Cloud/CherryIN/Flash, sin endpoints/telemetría Cherry, sin claves/catálogo CherryHQ.
5. **Migraciones**: ninguna migración upstream se copia sin renumerar, regenerar snapshot/journal y probar desde v0.4.1 con backup/rollback.
6. **Portabilidad**: gates `chatsy:artifacts:check`, `chatsy:branding:check`, `chatsy:version:check`, `chatsy:i18n:check`, `chatsy:providers:check`, build ZIP portable y smoke aislado; sin Registro/admin/auto-update.
7. **Prompt/TASTE/Vault**: cualquier cambio de `buildAgentPrompt`/`promptContext`/`durablePrompt`/MCP/notificaciones debe demostrar que conserva inyección/dedupe TASTE, CS-WORK-003, fail-closed del Vault y redacción.
8. **Evidencia**: cada unidad adoptada debe registrar commits upstream mapeados, archivos, pruebas y manifiesto de hashes, como los reportes CS-DEV/CS-TASTE existentes.
