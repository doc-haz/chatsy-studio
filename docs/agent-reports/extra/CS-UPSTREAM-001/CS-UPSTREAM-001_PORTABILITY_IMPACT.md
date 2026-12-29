# CS-UPSTREAM-001 — Impacto de portabilidad, datos y licencias

- **Baseline CHATSY:** `C:\Azuara\Chatsy Studio-INTEGRATION`, `chatsy-integration`, `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`, v0.4.1, árbol limpio.
- **Referencia upstream:** Cherry Studio `v2.2.12` = `947ccd131c09475d56b60d5c42ef23fd3d114d59` (`upstream-reference`).
- **Modo:** auditoría estática read-only; no se descargaron modelos, dependencias, binarios ni se modificó ningún perfil/worktree.
- **Evidencia:** `evidence/baseline-verification.txt`, `evidence/package-diff-up-vs-chatsy.txt`, `evidence/electron-builder-diff.txt`, `evidence/provider-registry-delta.txt`, `evidence/schema-build-delta.txt`, `evidence/local-ai-summary.txt`.

## 1. Contrato de portabilidad CHATSY que debe preservarse

| Regla | Implementación/verificación | Fuente |
|---|---|---|
| `ALWAYS PORTABLE` | ZIP autocontenido Windows x64; `chatsy-portable.json` + `chatsy-data/` junto al ejecutable; sin NSIS/SFX/Registro/admin | `docs/chatsy/PORTABLE_ARCHITECTURE.md`, `docs/chatsy/IDENTITY.md` |
| Layout de datos | `chatsy-data/{profile,home,config,credentials,logs,temp,backups,crashDumps}`; `profile` es `userData`/`sessionData` redirigido; `home` es `CHATSY_HOME` | `src/main/core/paths/constants.ts`, `src/main/core/preboot/portableStorage.ts` |
| Arranque fail-closed | `portableStorage.ts` valida directorios legibles/escribibles, write-probe y espacio libre mínimo 64 MiB; `PORTABLE_LAYOUT_ERROR` aborta sin tocar datos | `portableStorage.ts`, `portableLayout.test.ts` |
| Vault/Taste | Vault en `chatsy-data/credentials/vault.json` (+backups); TASTE en `chatsy-data/profile/taste/taste.store.json`; TASTE cifrado con TSK envuelta por DEK del Vault | `docs/chatsy/CREDENTIAL_VAULT.md`, `docs/chatsy/TASTE_ENGINE_SECURITY.md` |
| Updater | Native Updater propio (Ed25519, backup/rollback de `chatsy-data`, journal, healthcheck) **deshabilitado** (`CHATSY_APP_UPDATES_ENABLED=false`); no auto-update ni feed | `NATIVE_UPDATER_*`, `src/main/updater/**`, `AppUpdaterService.ts` |
| Build | `electron-builder` CHATSY `win.target: dir` + `scripts/chatsy/build-portable-zip.mjs`; `--publish never`; `publish: []`; sin workflows de release Cherry | `electron-builder.yml`, `package.json`, `docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md` |
| Artefactos | `scripts/chatsy/check-chatsy-artifacts.mjs`: 14 tokens prohibidos (`@cherryinternal/accounts-portal`, dominios/secretos Cherry/Cloud, `raw.githubusercontent.com/CherryHQ`, etc.), exige LICENSE/NOTICE/Electron/Chromium/THIRD_PARTY_NOTICES y docs; verifica app.asar | `scripts/chatsy/check-chatsy-artifacts.mjs`, `MISSION_026_V040_RELEASE_REPORT.md` |
| Marca/i18n | `resources/chatsy-branding/**` (46 assets / 19 recursos según reporte), `chatsy:branding:check`, `chatsy:i18n:check` (es-MX/es-ES), defecto es-MX | `docs/chatsy/IDENTITY.md`, `scripts/chatsy/*` |
| Base de datos | SQLite `chatsy-data/profile/cherrystudio.sqlite`; migraciones Drizzle; head actual **0064**; `db:migrations:check` 0..64 válido (v0.4.0) | `migrations/sqlite-drizzle/*`, `MISSION_026_V040_RELEASE_REPORT.md` |
| Proveedores | `chatsy:providers:check` (70 providers, OpenRouter/Command Code/OpenCode/proveedores locales/CHATSY HOME); sin Cherry Cloud/CherryAI; perfiles/custom providers | `scripts/chatsy/check-providers.mjs`, `docs/chatsy/PROVIDERS_VALIDATION.md` |
| Toolchain | Node/pnpm locales fijados; build reproducible; `@cherryinternal/accounts-portal` eliminado | `IDENTITY.md`, `evidence/package-diff-up-vs-chatsy.txt` |

> **Alcance de la evidencia:** los valores de artefacto (p. ej. 20 520 entradas/432 licencias/4 579 texto del informe v0.4.0) corresponden a la documentación de release v0.4.0; no se reempaquetó v0.4.1 en esta auditoría. Los checks estáticos de esta misión se basaron en código/commits/diffs; no se ejecutaron builds ni tests.

## 2. Impacto por grupo de hallazgos

| Grupo / hallazgos | Qué cambia en el árbol/datos | Impacto de portabilidad | Licencias/avisos | Veredicto de portabilidad |
|---|---|---|---|---|
| **P0 actual**: B-01, C-01..C-03, D-01, D-05, E-01, G-01, G-03, H-01, H-02, H-08 | Sin cambios nuevos; preservar capas | Ninguno; es el estado homologado v0.4.1 | Conservar avisos actuales | Seguro (no tocar) |
| **P1 fixes**: B-06 (web search key escape), H-03 (residual path guard + lotes pequeños), G-04 (markdown fallback), G-02 (file-preview) | Cambios pequeños renderer/main/paquete ui/preview; sin nuevas deps | Ninguno en rutas/datos; B-06 puede tocar string guardado de API keys (no cambia Vault); probar i18n/branding; G-04 no relaja sanitización | Sin deps nuevas | Bajo riesgo; apto tras pruebas focalizadas |
| **A UI**: A-01, A-03, A-04, A-06, A-07, A-08, A-09 | Preferencias nuevas (`ui.*`/`chat.message.*`), strings 19 locales + es-MX, patches/lockfile solo en A-07 | A-07 requiere parche Radix + lockfile reproducible; `ui.mode` solo si A-02; nuevas preferencias deben caber en backup/DB; sin binarios | Sin deps (salvo A-07 Radix MIT); assets deben pasar branding | Bajo-medio; A-07 aislado |
| **B CHAT**: B-03 catálogo; B-04 Qwen preset; B-07 search; B-08 schema/MCP/cron/billing; B-09 model selector/provider UI; B-10 #29978 | Datos JSON de proveedores/modelos; preferencias UI; **B-10 migración 0066/índice + snapshot 9.5k líneas**; B-09 posible cambio UI ProviderList | B-03: solo datos empaquetados; B-08: puro; B-10 afecta SQLite y requiere renumerar migración; B-09 sin datos; B-04 si se difiere no afecta | Datos de modelos/metadatos de terceros; sin deps nuevas si se excluye B-02 | B-03/B-07/B-08/B-09 seguros; **B-10 con gate de migración/backup**; B-04 DEFER |
| **B-02 SDK/parches**: tool_calls, DeepSeek replay, Codex websocket | `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, ~15 parches, nuevas devDeps (`@vercel/ai-sdk-openai-websocket-fetch`, etc.) | Alto: cambios acoplados de lockfile/parches; build reproducible y offline install; Codex websocket añade red/transporte | Verificar licencias/avisos de cada versión; no `@cherryinternal/accounts-portal` | **DEFER** (solo tren dedicado) |
| **C TASTE**: C-04 usage/export | Reutiliza `ai_usage_record`; export local | Datos en SQLite; export a archivo local; sin red; no toca TASTE store/Vault | Verificar libs de exportación si se añaden (CSV/streams nativos preferibles) | Bajo si no cambia schema sin migración |
| **D LOCAL AI**: D-02/D-03/D-04 | Nueva pila `engines/llm`, catálogo `local-models.json`/`local-runtimes.json`, `@mlx-node/* 0.0.38`, overrides workspace, claves `feature.llm.models`/`llama_server`/`ffmpeg`, descargas de modelos/runtimes (llama-server, MLX, Ryzen bridge, FFmpeg) | **Alto**: nuevos binarios/plataformas; descargas grandes en primer uso; rutas nuevas deben mapearse a `chatsy-data` (H-07); no empaquetar binarios en ZIP; red/hardware; cambio de unidad USB no resuelto; riesgo de llenar USB; validar Windows x64/Linux objetivo | llama.cpp MIT; `@mlx-node/*` y **Ryzen bridge (tercero) sin licencia verificada**; actualizar `THIRD_PARTY_NOTICES`/checker; **INVESTIGATE (H-10)** | **DEFER** (evaluación CHATSY HOME; no sustituye proveedores externos) |
| **E WORK**: E-02 Bash, E-03 Pi RPC, E-04 leases, E-05 usage, E-06 CLI upgrades, E-07 VCS, E-08 delivery, E-09 aprobaciones, E-10 UI | E-02/E-04/E-09 tocan runtime/DB/estado y notificaciones; E-03 añade paquete/workspace y cambia entrega Claude/binarios; E-06 ejecuta self-updaters de CLIs; E-07 crea worktrees en repos del usuario | E-02/E-04: validar migraciones/estado y limpieza de procesos; E-03: actualizar `packages:build`, lockfile, exclusiones electron-builder, descarga de binarios en toolchain portable (no empaquetar si aplica); E-06 **rompe contención portable** si escribe fuera de `chatsy-data` → DEFER; E-07 worktrees fuera de `chatsy-data` por diseño; E-05/E-08/E-09/E-10 sin binarios nuevos | Runtime packages MIT; CLIs de terceros y sus licencias; avisos `THIRD_PARTY_NOTICES`; sin deps para E-07/E-08/E-10 | E-05/E-07/E-08/E-09/E-10: medio; E-02/E-04/E-03 con gates y DEFER; E-06 DEFER |
| **F SKILLS**: F-01 plugins, F-02 tarballs, F-03 UX, F-04 consentimiento, F-05 licencias | F-01: 486 archivos, migración **0065 destructiva**, nuevos recursos/skills, nuevos MCP servers/gates; F-02: `libnpmpack`, workflows npm, claves; F-03: fixes UI/validación; F-05: LICENSE/metadatos | F-01 solo con H-04/H-07/C-02/E-09; F-02 añade dependencia npm y requiere canal/claves propias; F-03 sin deps; F-04 sin red por defecto | F-01/F-03 código del proyecto; F-02 `libnpmpack`/npm tooling (verificar); F-05 MIT en paquetes, app AGPL | F-01/F-02 **DEFER**; F-03 seguro por lotes; F-04 preservar; F-05 S |
| **G ARTIFACTS**: G-01/G-03/G-04/G-02/G-05 | G-02/G-04 cambios pequeños; G-05 acoplado a F-01 | G-02/G-04 sin impacto; G-05 hereda F-01 (migración/recursos) | Sin deps nuevas en G-02/G-04 | G-02/G-04 aptos; G-05 DEFER |
| **H SEGURIDAD/PORTABILIDAD**: H-01/H-02/H-03/H-04/H-05/H-06/H-07/H-08/H-09/H-10 | H-03 cambios pequeños; H-04 migraciones; H-05/H-06/H-09 excluidos; H-07 rutas portables; H-08 build/updater; H-10 licencias | H-03/H-04/H-07 con gates; H-05/H-06/H-09 no adoptar; H-08 `KEEP OURS`; H-10 prerrequisito legal de D/E/F runtime | H-05 accounts-portal propietario rechazado; H-06 revisar todas las deps; H-10 revisar runtimes | H-03 apto; H-04/H-07 gate; H-05/H-08/H-09 preservar/rechazar; H-10 investigar |

## 3. Riesgos de datos y migración

### 3.1 SQLite y migraciones
- **Estado actual:** `migrations/sqlite-drizzle` CHATSY termina en `0064_agent_session_completed_at.sql`; upstream termina en `0066_agent_session_message_pos_index.sql`. `0065_plugin_ownership.sql` es **destructiva** (recrea tablas `plugin_component/installation/entity_state/kv/secret`, hace `DROP COLUMN` en `mcp_server` y `agent_global_skill`, borra filas de plugin huérfanas). `0066` crea un índice parcial sobre `agent_session_message(session_id,pos)`.
- **Consecuencia:** no se puede aplicar `0065` hasta que F-01 esté autorizado; si solo se adopta B-10 (`#29978`), renumerar `0066` a la siguiente migración CHATSY (0065) y regenerar snapshot/journal; si se adopta F-01, ordenar ambas con snapshots propios.
- **Pruebas requeridas antes de cualquier sync con migración:** `pnpm run db:migrations:check`; migración sintética desde perfil v0.4.1 (con datos Vault/TASTE intactos en archivos separados), backup/rollback con updater (o copia manual), apertura de DB con versión anterior tras migración (tolerancia), verificación de índices/columnas, pruebas SQLite concurrentes (U02-07) y de sesiones/mensajes.
- **Riesgo Vault/TASTE:** no viven en `cherrystudio.sqlite` (Vault en `credentials`, TASTE en `profile/taste`); las migraciones no deben tocar esos árboles; el backup integral del updater v2 debe seguir cubriendo `chatsy-data` incluyendo nuevos archivos.

### 3.2 Rutas y modelo `ALWAYS PORTABLE`
- CHATSY redirige `userData`/`sessionData` a `chatsy-data/profile`; `appUserDataToolchain`/`appUserDataRuntime` (usados por upstream para `feature.llm.models`, `llama_server`, `ffmpeg`) cuelgan de `appUserData` en la implementación base de paths (verificar al implementar), por lo que nuevas claves deben definirse explícitamente en `src/main/core/paths/pathRegistry.ts`/tipos y probarse en modo portable y no portable.
- **No aplicar** `src/main/core/preboot/**`/`constants.ts`/`pathRegistry.ts` upstream: CHATSY tiene archivos propios (`portableStorage.ts`, `portableTrayRestore.ts`, `updaterGate.ts`, etc.) que upstream no incluye; el diff contra upstream muestra su ausencia y cualquier merge intentaría eliminarlos.
- Debe validarse con `portableLayout.test.ts`, `userDataLocation.test.ts`, `portableStorage` (espacio libre/write-probe), `chatsy:artifacts:check` y ejecución desde carpeta con espacios/Unicode; si se añaden D-02/E-03, probar también cambio de letra de unidad/carpeta (no resuelto upstream) y tamaño en USB.
- **Vault/Taste:** mantener `chatsy-data/credentials/vault.json` + backups y `chatsy-data/profile/taste/taste.store.json`; TASTE export/import cifrado y tombstones no deben entrar en conflictos de sync/backup; no habilitar sync cloud.

### 3.3 Empaquetado y actualizador
- `electron-builder.yml` upstream cambia `appId`/`productName`/protocolo/targets (NSIS+portable)/`verifyUpdateCodeSignature:false`/exclusión de LICENSE/NOTICE y añade release history; CHATSY ZIP portable `win.target: dir` + `scripts/chatsy/build-portable-zip.mjs`, `publish: []`, `--publish never`, `CHATSY_APP_UPDATES_ENABLED=false`.
- Cualquier recurso/binario nuevo (skills, iconos, runtimes, modelos, `@mlx-node`) debe:
  1. Pasar `pnpm chatsy:artifacts:check` (tokens prohibidos, app.asar, licencias/avisos, docs, SHA256SUMS internos).
  2. Pasar `pnpm chatsy:branding:check` (no restaurar assets Cherry).
  3. Pasar `pnpm chatsy:i18n:check` + `i18n:check` (es-MX/es-ES sin corrupción).
  4. Pasar `pnpm chatsy:providers:check` si toca catálogo/proveedores.
  5. Pasar `pnpm chatsy:version:check` y `typecheck:node`/`typecheck:web` + build portable real.
  6. No introducir `@cherryinternal/accounts-portal`, URLs/secretos Cherry, NSIS/Registro, auto-update ni admin.
- **Updater:** no activar `CHATSY_APP_UPDATES_ENABLED`; si se adopta E-05/B-10 con nuevos archivos/DB, comprobar que backup/rollback v2 cubre `chatsy-data` (incluidos modelos si D-02) y que `updates/state.json`/journal siguen sanos. No agregar firmas/claves ficticias; Authenticode sigue pendiente (A-02 del reporte de release).

## 4. Dependencias, licencias y supply chain

| Componente upstream | Uso | Licencia/estado | Acción de portabilidad |
|---|---|---|---|
| `@cherryinternal/accounts-portal 0.3.1` | Cuentas Cherry Cloud | Propietario/interno; no redistribuible | **Rechazar** (H-05); prohibido por `chatsy:artifacts:check`. |
| Bumps AI SDK + parches (~15 archivos) | B-02 transporte/razonamiento | MIT/Apache según paquetes; verificar avisos | **DEFER** tren separado con lockfile reproducible; no mezclar con UI/migraciones. |
| `@mlx-node/{asr,core,tts} 0.0.38` (npm) | D-02/D-04 | A verificar SPDX/avisos (no verificado aquí) | **DEFER**; requires D-02/H-10; sustituye forks GitHub `@cherrystudio/mlx-*` de CHATSY; revisar targets de plataforma/overrides. |
| `@vercel/ai-sdk-openai-websocket-fetch`, `immutable`, `libnpmpack`, `tla`, `xz-decompress` | B-02 / F-02 / otros | Verificar licencias (MIT/Apache normalmente) y avisos | Diferir con H-06/H-02; `libnpmpack` solo con F-02 y canal propio. |
| `@cherrystudio/agent-runtime-pi` (nuevo, MIT) + `@modelcontextprotocol/client`, `zod`, dev `@earendil-works/pi-coding-agent` | E-03 | MIT en paquete; deps de terceros | **DEFER**; actualizar `packages:build`/workspace/lockfile y empaquetado; no publicar en npm. |
| 34 paquetes runtime + LICENSE MIT (#29635) | E-03/F-05 | MIT declarado upstream; app AGPL-3.0-or-later | Opcional F-05; verificar compatibilidad y `THIRD_PARTY_NOTICES`. |
| llama.cpp/`llama-server`/FFmpeg/mmproj/CUDA/Vulkan | D-02 | llama.cpp MIT; FFmpeg/otros según build; CUDA propietario con términos propios | **DEFER**; descargar on-demand con hash/firma y avisos; no empaquetar sin revisión legal. |
| MLX runtime / Ryzen Hybrid Bridge | D-02/D-04 | MLX (Apple) y bridge de terceros `lianshuang-photo/ryzen-hybrid-bridge`; **licencia del bridge no verificada** | **INVESTIGATE** (H-10) antes de cualquier adopción; no distribuir sin licencia/aviso. |
| Plugins npm firmados / `plugin-release` | F-02 | Propio/terceros; requiere claves propias | **DEFER**; no usar claves/catálogo CherryHQ; `fflate` no retirar. |
| Nuevos skills/recursos `resources/skills/cherry-*` (#28717) | F-01 | Código/texto del proyecto Cherry | Si se adoptan, revisar marca/visibilidad CHATSY y avisos legales; no copiar sin F-01. |

## 5. Plataforma y validación requerida

- **Windows x64 (objetivo principal):** build Electron-Vite, `build:utility-process`, `native/external-app.node`, `pi-acp`, ZIP portable, smoke con perfil aislado (`chatsy-data` junto al `.exe`), `chatsy:artifacts:check`/`branding`/`i18n`/`providers`/`version`, pruebas Vault/TASTE/portable/migraciones. No requiere admin/Registro; probar carpeta con espacios y unidad extraíble si aplica.
- **Linux x64/arm64 (objetivo secundario):** CHATSY conserva `node-pty` Linux (U06-05 adaptado); cualquier cambio de runtime/plugin/deps debe validar prebuilds/arquitectura y empaquetado Linux; no hay validación Linux real en esta auditoría (limitación declarada).
- **macOS:** fuera del artefacto principal CHATSY; upstream MLX/macOS no debe introducir requisitos que rompan Windows; no validado.
- **Hardware local:** D-02/D-03/D-04 exigen validación en hardware real (GPU/NPU/VRAM, Ryzen Z1 Extreme/Ally X si se evalúa) y licencias; **no** se ejecutó en esta auditoría.
- **Red/offline:** todas las funciones P1–P3 propuestas deben funcionar offline (CSP/local); las descargas on-demand de D-02/D-04/E-03/F-02 requieren consentimiento, verificación de hash y almacenamiento en `chatsy-data`, sin bloquear el arranque.
- **Secretos/credenciales:** sin credenciales reales; Vault y TASTE con perfiles sintéticos; no registrar tokens; mantener `safeStorage` solo donde ya exista sin reemplazar Vault.

## 6. Veredicto de portabilidad por fase

| Fase | Efecto esperado en portabilidad | Gate mínimo antes de sincronizar |
|---|---|---|
| **P0 (baseline actual)** | Ninguno; estado homologado | No modificar worktrees protegidos; mantener checks actuales |
| **P1 (fixes pequeños)** | Muy bajo; sin nuevas rutas/binarios/deps | Tests focalizados, i18n/branding, typecheck/build; sin migración |
| **P2 (chat/UI/datos)** | Bajo-medio; posibles preferencias nuevas y **migración 0065 renumerada** (B-10) | Build portable, `chatsy:artifacts:check`/branding/i18n, migración sintética+backup/rollback, smoke Vault/TASTE, tests renderer/main focalizados |
| **P3 (Work/UX avanzada)** | Medio; cambios en runtime/notificaciones/usage/plugins VCS; sin binarios nuevos | Pruebas main/renderer, E2E focalizado, migraciones si aplica, backup/rollback, verificación de no contacto cloud, `chatsy:providers:check` si toca catálogo |
| **P4 (DEFER/estratégico)** | Alto (D-02/E-03/E-04/F-01/F-02/H-06): binarios/deps/lockfile/migraciones destructivas, hardware | Evaluación separada CHATSY HOME, revisión legal H-10, pruebas de hardware/OS, build reproducible offline, migración aislada con backup, aprobación explícita de COMMAND |

**Dictamen de portabilidad:** la sincronización selectiva P1–P3 es compatible con `ALWAYS PORTABLE`, Vault, TASTE, toolchain y política anti-cloud si se respetan los gates anteriores. Los bloques P4 que introducen runtimes nativos, lockfile/SDK, migración 0065 o catálogo npm firmado **no son portables de forma demostrada hoy** y permanecen `DEFER`/`INVESTIGATE` hasta validación dedicada.
