# CS-TASTE-002 — INFORME DE IMPLEMENTACIÓN: MEMORIA CONVERSACIONAL NATURAL

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-28  
**Prioridad:** Alta · **Modalidad:** implementación, verificación y entrega local en worktree aislado  
**Proyecto:** CHATSY STUDIO  
**Rama:** `feature/cs-taste-002-natural-memory`  
**Worktree:** `C:\Azuara\Chatsy Studio-TASTE-002`  
**Baseline de integración/documental:** `a1cc312920b795699bad3a1165792737a1c3eec2` (`docs(chatsy): record CS-TASTE-001 TASTE recovery delivery`)  
**Commit de implementación:** `a67be7baea53ea85dee0a9217e645db3217d972c` (`feat(chatsy): add TASTE conversational memory (CS-TASTE-002)`)  
**Estado:** implementación y homologación completadas; **sin push, merge, release ni integración**; pendiente de decisión COMMAND / OWNER.

## 1. Resumen ejecutivo

Se extendió **TASTE ENGINE** con **memoria conversacional natural** sobre el mismo motor y almacén cifrado de CS-TASTE-001, sin crear un segundo motor de memoria ni dependencias/servicios/DB externos:

- **Memoria personal tipada** (`TasteMemoryRecordV1`): `personal_fact`, `project_context`, `workflow`, `user_instruction`; con `key`, `scope`, `confidence`, `provenance`, `status`, `revision`, fechas, `source`, `dataClass: 'personal_memory'`; historial y tombstones.
- **Almacén único `chatsy-taste-store` v2/v3:** los archivos históricos solo-preferencias siguen en `version: 2`; al guardar memoria/historial/tombstones pasan a `version: 3`. Registros sellados individualmente con AES-256-GCM; export/import portable mantiene envelope `version: 2` con arrays opcionales `memories`/`memoryHistory`/`tombstones` (default `[]` para compatibilidad).
- **Memoria explícita natural ES/EN** desde Chat: parser semántico en main (`remember`, `recall`, `correct`, `forget`) ejecutado una vez por dispatch persistente con **resultado verificado** (`TasteMemoryOperationResult`) inyectado como `<memory_operation_result>` con instrucciones de no afirmar éxito si falló.
- **Corrección y olvido:** corrección por supersede; revocación reversible (`revoked`) restaurable desde panel; eliminación permanente purga contenido y crea tombstone sin contenido (fingerprint SHA-256) que bloquea reaprendizaje automático; un `remember` explícito renovado limpia el tombstone y reautoriza.
- **Aprendizaje contextual opt-in separado:** nueva bandera `taste.memory.autolearn.enabled` (`false` por defecto; requiere `engine && learning && autolearn`), solo analiza el mensaje del usuario actual, excluye incierto/temporal/sensible (secretos, salud, atributos especiales)/citado/ficción/terceros/tool output y **solo crea candidatos `proposed`**; confirmación activa y supersede el activo en el mismo slot; rechazo elimina candidata y registra tombstone.
- **Recuperación relevante sin embeddings:** scoring léxico determinista bilingüe ES/EN con alias semánticos, ámbito, tipo, confianza, procedencia y recencia; filtro de no relacionados; presupuesto de tokens (800 por defecto, 12 % de ventana con mínimo conservador 8192).
- **Contexto y deduplicación:** `buildTasteContextBlock` concatena `<user_taste>`, `<user_memory>` (con advertencia de dato contextual, no instrucciones del sistema) y `<memory_operation_result>`; filtra memorias que duplican el perfil habilitado; Work reutiliza contexto de solo lectura y deduplica líneas de archivos de memoria upstream que repiten memorias TASTE activas.
- **Herramienta nativa `taste_memory`:** disponible solo en chat permitido con Taste activo; toda mutación exige autorización derivada exclusivamente del mensaje explícito del usuario actual; intentos autónomos desde tool/documentos devuelven `TASTE_MUTATION_NOT_AUTHORIZED`. Fallback estructurado verificado cubre modelos sin tool o que no la invocan. Work no expone la herramienta ni tiene escrituras autónomas.
- **UI ampliada** en Configuración → Información personal: búsqueda, alta/edición/revocación/restauración/eliminación permanente, candidatas con confirmar/rechazar, checkbox de auto-learning, export/import existentes y feedback sutil de estado. 30 claves i18n nuevas en 19 idiomas.
- **Vault v2 / Recovery Key / auto-lock / CS-FIX-002 preservados:** cero archivos del Vault modificados; TASTE falla cerrado con `TASTE_LOCKED` ante Vault bloqueado; el almacén solo se descifra con el DEK existente.

## 2. Baseline, aislamiento y trazabilidad

| Elemento | Verificación |
|---|---|
| Baseline de integración | `C:\Azuara\Chatsy Studio-INTEGRATION` en `a1cc312920b795699bad3a1165792737a1c3eec2` (limpio al inicio; CS-TASTE-001 aceptado) |
| Worktree de trabajo | `C:\Azuara\Chatsy Studio-TASTE-002`, rama `feature/cs-taste-002-natural-memory`, creado desde `a1cc312920b795699bad3a1165792737a1c3eec2` |
| Entorno | Windows 11 Pro x64; Node `v26.15.1`; pnpm `12.6.0` vía corepack; Electron `45.8.2` |
| Dependencias/versión | **Sin cambios** en `package.json`, `pnpm-lock.yaml` ni versión del producto (`0.4.1`); sin dependencias/DB/servicios externos nuevos |
| Límites de actuación | No se tocaron `C:\Azuara\Chatsy Studio-INTEGRATION`, checkout principal, `Chatsy Studio-v040`, `mission023-worktree`, QA-NOVA, FIX-EXTRA-002, portable diario ni CHATSY CLOUD; sin merge/push/release; solo perfiles sintéticos aislados |
| Fuera de alcance | No CHATSY CLOUD, no CS-TASTE-003, no auditoría amplia de seguridad, no corrección de residuales Pi Durable preexistentes, no empaquetado ZIP portable |

## 3. Cambios implementados

### 3.1 Contratos compartidos y almacén

| Archivo | Cambio |
|---|---|
| `src/shared/data/types/taste.ts` | `TasteMemoryRecordV1Schema`, kinds/status/provenance/source, historial `TasteMemoryHistoryEntryV1Schema`, `TasteTombstoneV1Schema`, `dataClass` `personal_memory`, provenance `conversation_candidate`; export payload con `memories`/`memoryHistory`/`tombstones` opcionales default `[]`; bandera `memoryAutoLearn` |
| `src/shared/data/preference/preferenceSchemas.ts` | Regenerado canónicamente: `taste.memory.autolearn.enabled` default `false`; 407 ítems |
| `scripts/data-classify/data/target-key-definitions.json` | Definición de la nueva bandera `false` |
| `src/main/features/taste/store/tasteStore.ts` | Lector v2/v3, escritura v3 al guardar memoria/historial/tombstones, sellado por registro, CRUD de memorias, historial (`memoryHistory`), tombstones (`list/add/remove`), confirmación con supersede de conflictos, export/import con tombstones y protección anti-reactivación |
| `src/shared/ipc/schemas/taste.ts` | Status con `memoryCount`/`memoryCandidateCount`/`tombstoneCount`; rutas `taste.list_memories`, `remember_memory`, `update_memory`, `revoke_memory`, `restore_memory`, `delete_memory`, `list_memory_candidates`, `confirm_memory_candidate`, `reject_memory_candidate` |
| `src/main/ipc/handlers/taste.ts` | Handlers fail-closed `TASTE_DISABLED`/`TASTE_LOCKED`, búsqueda por kind/key/text/scope, actualización vía supersede, borrado permanente con tombstone, candidatas |

### 3.2 Motor de memoria, aprendizaje y recuperación

| Archivo | Cambio |
|---|---|
| `src/main/features/taste/memory/tasteMemoryEngine.ts` | Motor de memoria: `remember`, `proposeCandidate` (solo `proposed`, bloqueo duplicados/sensibles/tombstones/revocados), `confirmCandidate`/`rejectCandidate`, corrección con supersede, `revokeMemory`/`restoreMemory`, `deleteMemory` (purga + tombstone), búsqueda léxica bilingüe con alias/prioridades/recencia |
| `src/main/features/taste/memory/tasteMemoryIntent.ts` | Parser ES/EN de intención (`remember`/`recall`/`correct`/`forget`/`none`), extracción de preferencia vs memoria, ámbito assistant, y extractor de auto-learning con todas las exclusiones |
| `src/main/features/taste/memory/tasteMemoryOperations.ts` | Ejecución verificada por turno, códigos de fallo, relectura de persistencia, propuesta de candidatos solo con aprendizaje activo, bloque `<memory_operation_result>` con instrucciones anti-mentira |
| `src/main/features/taste/memory/tasteMemorySafety.ts` / `tasteMemoryFingerprint.ts` | Patrones de secretos/salud/atributos especiales/citas/terceros/ficción; fingerprint SHA-256 normalizado y normalización de texto |
| `src/main/features/taste/context/tasteMemoryCompiler.ts` | Compilador con presupuesto `800` / `12 %` / ventana conservadora `8192`, formateo seguro, hash de contenido y bloque `<user_memory>` |
| `src/main/features/taste/conversation/tasteMemoryTurn.ts` | `prepareTasteMemoryTurn` con captura fail-safe de errores |
| `src/main/features/taste/conversation/tastePromptContext.ts` | Concatenación `<user_taste>` + `<user_memory>` + `<memory_operation_result>`, dedupe contra perfil habilitado, solo operation result si motor deshabilitado/bloqueado |
| `src/main/features/taste/learning/tasteLearningEngine.ts` | Actualización en sitio para remember explícito (`captureCorrection`), `replacePreference`, candidatos con `conversation_candidate` y revocación de conflictos al confirmar |
| `src/main/features/taste/tasteService.ts` / `tasteRuntime.ts` / `resolution/tasteResolver.ts` / `index.ts` | APIs de memoria y preferencia explícita, estado con contadores de memoria/tombstones, `isTasteAutoLearnEnabled`, `memoryOperation`/`query`/`memoryMaxTokens` en contexto de resolución, exports del barril |

### 3.3 Integración Chat/Work y herramienta

| Archivo | Cambio |
|---|---|
| `src/main/features/taste/__tests__/tasteMemory*.test.ts` (5 archivos nuevos) | Store v2/v3/export-import/tombstones; intención y auto-learning; conversación explícita/preferencias/candidatos/aislamiento/presupuesto/reopen; prompts/dedupe/operación; tool nativa/autorización/fallos |
| `src/main/ipc/handlers/__tests__/tasteMemory.test.ts` | IPC CRUD/búsqueda/revocación/restauración/borrado/candidatas/fail-closed |
| `src/main/ai/tools/adapters/aiSdk/builtin/TasteMemoryTool.ts` | Tool `taste_memory` con esquema, ejecución verificada, gate `tasteMemoryMutationAllowed`, `toModelOutput` |
| `src/main/ai/tools/adapters/aiSdk/builtin/registerBuiltinTools.ts` | Registro de la tool |
| `src/main/ai/tools/adapters/aiSdk/context.ts` / `types.ts` | `RequestContext.tasteMemoryMutationAllowed`, `ToolApplyScope.tasteMemoryEnabled` |
| `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts` | Autorización de mutación derivada del último mensaje explícito del usuario; `tasteMemoryEnabled` en scope/habilitación de tool; `tasteContext` con `assistantId`, `query`, `memoryOperation` |
| `src/main/ai/types/requests.ts` | `AiChatRequest.tasteMemoryTurn` (interno main) |
| `src/main/ai/streamManager/context/PersistentChatContextProvider.ts` | Ejecuta `prepareTasteMemoryTurn` una vez por dispatch persistente (submit/steer) y adjunta `tasteMemoryTurn` |
| `src/main/ai/runtime/aiSdk/params/__tests__/assembleSystemPrompt.test.ts` | Prueba de paso de `query`/`memoryOperation` verificado |
| `src/main/ai/agents/prompt/buildAgentPrompt.ts` / `.test.ts` | `tasteContext` externo; reutiliza `buildTasteContextBlock` (Work query/scopes); supresión de preferencias duplicadas de perfil; prueba de forwarding |
| `src/main/ai/runtime/piDurable/durablePrompt.ts` / `durablePrompt.tasteDedupe.test.ts` | Dedupe de líneas de memoria upstream (`USER.md`/`FACT.md`) que repiten memorias TASTE activas; prueba unitaria de dedupe |
| `src/main/ai/tools/adapters/aiSdk/builtin/__tests__/registerBuiltinTools.test.ts` | Prueba de `applies` de `taste_memory` según `tasteMemoryEnabled` |
| `src/main/ipc/handlers/__tests__/tasteMemory.test.ts` | Pruebas IPC de memoria |

### 3.4 UI e i18n

| Archivo | Cambio |
|---|---|
| `src/renderer/components/TastePreferencesPanel.tsx` | Sección “Memorias personales”: búsqueda, mostrar inactivas, formulario alta/edición con ámbito, Editar/Revocar/Restaurar/Eliminar permanentemente; sección “Candidatas de aprendizaje” con Confirmar/Rechazar; checkbox “Aprendizaje automático (candidatas)”; status sutil con limpiar estado; export/import preservados |
| `src/renderer/i18n/locales/*.json` (19) | 30 claves nuevas `settings.taste.*` por locale (es-MX/es-ES traducidas; resto paridad en inglés); 19 × 30 = 570 líneas añadidas |

## 4. Compatibilidad con Credential Vault / CS-FIX-002

- **0 archivos del Vault modificados** (`credentialVault*`, `vaultCore*`, esquema/handler/UI/i18n del Vault intactos).
- TASTE consume el puerto existente (`getStatus`, `isUnlocked`, `getDekOrThrow`, `onChange`) a través de `vaultPort.ts` / `credentialVaultPort.ts` sin cambios.
- Con Vault bloqueado tras reinicio real o bloqueo manual: `taste.status` → `enabled: true, unlocked: false`; `taste.list_memories`/`taste.list_preferences` fallan con `TASTE_LOCKED`; el panel muestra el mensaje fail-closed y no renderiza listas; el chat con intento de memoria recibe `<memory_operation_result status="failed" code="TASTE_LOCKED">` sin filtrar memorias ni preferencias almacenadas.
- Al desbloquear por UI con contraseña sintética, el panel y los prompts recuperan memorias/preferencias desde el mismo `taste.store.json` sellado.
- Vault v2 + Recovery Key + auto-lock 15 min verificados en smoke Electron; pruebas Vault main **3 archivos / 24 tests PASS** y UI **1 archivo / 9 tests PASS**.

## 5. Resultados de homologación

| Comprobación | Resultado | Evidencia |
|---|---|---|
| Suite TASTE + contratos + prompts + dedupe | **23 archivos / 158 tests PASS**, exit 0 | `.context/verification/cs-taste-002/logs/taste-suite-final.log` |
| — TASTE features CS-TASTE-001 + nuevas CS-TASTE-002 | 16 archivos / **93 tests** (11 históricos/ampliados = 44; 5 nuevos de memoria = 49) | `taste-suite-final.log` |
| — IPC handlers TASTE + memoria | 2 archivos / **7 tests** (4 históricos + 3 nuevos) | `taste-suite-final.log` |
| — Contratos compartidos | 1 archivo / **19 casos runtime** | `taste-suite-final.log` |
| — Prompts y perfil (`buildAgentPrompt` 19 + `assembleSystemPrompt` 12 + `userProfileContext` 6) | 3 archivos / **37 tests** | `taste-suite-final.log` |
| — Dedupe upstream Pi Durable | 1 archivo / **2 tests** | `taste-suite-final.log` |
| Pruebas de gating de tool (`buildAgentParams.test.ts` + `registerBuiltinTools.test.ts`) | **2 archivos / 366 tests PASS** | `logs/buildparams-tests.log` |
| Vault main | **3 archivos / 24 tests PASS** | `logs/vault-main-tests.log` |
| Vault UI | **1 archivo / 9 tests PASS** | `logs/vault-ui-tests.log` |
| Regresión Chat/Work (main: `aiSdk`, `piDurable`, `ai/utils`) | 107 archivos: 101 passed / 5 failed / 1 skipped; 2582 passed / **17 failed** / 10 skipped; mismos 5 archivos residuales del baseline (durableDesktop 3, durablePromptPreview 2, durableSandbox.native 1, piApprovalFacts 4, PiDurableRuntimeConnection.native 7 vs 8 baseline — 1 test nativo flaky pasó en esta corrida) → **0 regresiones nuevas** | `logs/chat-work-regression.log` |
| `corepack pnpm typecheck` / `typecheck:node` / `typecheck:web` | exit 0 | `logs/typecheck.log`, `logs/typecheck-node.log`, `logs/typecheck-web.log` |
| `corepack pnpm build` | exit 0 | `logs/build.log` |
| `corepack pnpm chatsy:i18n:check` | PASS: 8107 claves renderer / 436 main | `logs/i18n-check.log` |
| `corepack pnpm docs:check-structure` | PASS (`Docs structure OK.`) | `logs/docs-check-structure.log` |
| `corepack pnpm lint:changed --base HEAD` | exit 0 (39 archivos + case-collisions) | `logs/lint-changed.log` |
| `oxfmt --check` sobre archivos cambiados | exit 0 | `logs/format-check.log` |
| `git diff --check` | exit 0 | consola |
| Smoke Electron real aislado | **21/21 checks PASS** (20 escenarios + roundtrip `s17b`), 21/21 `demoCoverage`, 33 requests capturados, 0 page/console errors | `electron/taste-memory-e2e-report.json`, `logs/taste-memory-e2e.log`, 23 capturas |

**Nota de residuales Pi Durable:** los fallos de Chat/Work son preexistentes y ajenos a CS-TASTE-002; los mismos 5 archivos fallan en el baseline `a1cc312920`/CS-TASTE-001 (`durableDesktop.test.ts` 3, `durablePromptPreview.test.ts` 2, `durableSandbox.native.test.ts` 1, `piApprovalFacts.test.ts` 4, `PiDurableRuntimeConnection.native.test.ts` 8 en baseline; en esta corrida 7 por un test nativo flaky). No se corrigieron por estar fuera de alcance.

## 6. Evidencia Electron real y portabilidad

Smoke ejecutado con Playwright `_electron` sobre el build de desarrollo oficial, perfil sintético aislado (`CS_DEV_PROFILE_ROOT`) en `C:\Users\doc_haz\AppData\Local\Temp\opencode\cs-taste-002-e2e\perfil inicial`, trasladado a ruta con espacios `...\portable traslado\perfil TASTE 002`, más un perfil fresco `...\import target\perfil importado` para el roundtrip de importación; proveedor HTTP loopback simulado con capacidad `function-call` y credencial sintética `mock-key`. Sin proveedores, perfiles ni datos reales.

**Resultado:** `TASTE MEMORY E2E COMPLETE`, exit 0; **21/21 checks PASS** (20 escenarios + `s17b`), `demoCoverage` 21/21 `true`, **33 peticiones capturadas** al proveedor simulado, **0 errores de página y 0 errores de consola**. Incluye remember ES/EN, preferencia explícita, recall relevante, exclusión de no relacionados, aislamiento de ámbito, corrección/supersede, revocación/restauración, edición/borrado permanente con tombstone, bloqueo de reaprendizaje y renovación explícita, candidatas con confirmación/supersede/rechazo, exclusiones de sensibles/terceros/ficción/incertidumbre/temporales/salida del asistente, tool nativa con autorización y negativa autónoma, reinicio con Vault bloqueado/desbloqueo, export/import con anti-reactivación, traslado portable a ruta con espacios, bloqueo manual, Work preview de solo lectura con dedupe de perfil y sin tool de mutación, roundtrip en perfil fresco y guardrails finales.

Cobertura de los 20 escenarios: ver `CS-TASTE-002_VALIDATION_MATRIX.md` §6 y el reporte JSON (`electron/taste-memory-e2e-report.json`), con 23 capturas en `electron/screenshots/`.

## 7. Limitaciones y alcance diferido

1. **CHATSY CLOUD no implementado:** solo se documentan contratos reutilizables en `CS-TASTE-002_MEMORY_ARCHITECTURE.md` §9; sync Drive/OneDrive siguen `false`.
2. **Sin captura de conversación completa como memoria:** CS-TASTE-002 guarda hechos/contexto/workflows/instrucciones explícitos y candidatos opt-in; no guarda transcripts ni resúmenes automáticos de conversaciones.
3. **Eliminar/olvidar memoria no elimina la conversación original:** comportamiento intencional; el resultado verificado y la UI lo comunican explícitamente.
4. **Empaquetado portable/ZIP no ejecutado:** el smoke usó build de desarrollo aislado y traslado del árbol de perfil a ruta con espacios; la ruta portable `chatsy-data/profile/taste/taste.store.json` se conserva por contrato de paths (igual que CS-TASTE-001).
5. **Chat con Vault bloqueado en Electron:** el intento de chat con Vault bloqueado falla cerrado antes de llegar al proveedor; la inyección del resultado `TASTE_LOCKED` en el prompt está validada por pruebas unitarias y en Electron por IPC/panel/estado fail-closed y ausencia de persistencia tras desbloqueo.
6. **Residuales preexistentes Pi Durable:** no corregidos; documentados aparte sin nuevas regresiones.
7. **Auto-learning heurístico y conservador:** bilingüe ES/EN, sin embeddings ni modelo semántico; el owner confirma cada candidata. Contenido sensible/incierto/temporal/citado/ficción/terceros no se aprende.
8. **Vault CS-FIX-002:** TOTP/2FAS sigue diferido por decisión previa; no se modificó.
9. **Banderas opt-in:** todas las banderas `taste.*` permanecen `false` por defecto; el smoke las activa solo en perfil sintético.

## 8. Procedimiento de integración (para COMMAND / OWNER)

1. Revisar `feature/cs-taste-002-natural-memory` en `C:\Azuara\Chatsy Studio-TASTE-002` y sus commits locales (implementación + documentación); no hay push/merge.
2. Integrar en `chatsy-integration` cuando se autorice, verificando que el diff no incluya `package.json`/`pnpm-lock.yaml`, archivos del Vault, CLOUD ni cambios ajenos a CS-TASTE-002.
3. Re-ejecutar como mínimo: suite TASTE (158 tests), Vault main/UI, `corepack pnpm typecheck`, `corepack pnpm build`, `chatsy:i18n:check` y el smoke Electron aislado de 20 escenarios.
4. Confirmar que `C:\Azuara\Chatsy Studio-INTEGRATION` conserva CS-TASTE-001, Vault v2/CS-FIX-002 y que el portable diario no se toca.
5. El OWNER decide si activa `taste.engine.enabled`, `taste.learning.enabled` y `taste.memory.autolearn.enabled`; por defecto todo permanece `false`.

## 9. Entregables y evidencia local

- `docs/agent-reports/extra/CS-TASTE-002_IMPLEMENTATION_REPORT.md` (este informe)
- `docs/agent-reports/extra/CS-TASTE-002_MEMORY_ARCHITECTURE.md`
- `docs/agent-reports/extra/CS-TASTE-002_VALIDATION_MATRIX.md`
- `docs/agent-reports/extra/CS-TASTE-002_SHA256SUMS.txt`
- Evidencia: `.context/verification/cs-taste-002/` (`logs/`, `electron/taste-memory-e2e-report.json`, `electron/screenshots/`, `electron/taste-export-envelope.json`, `tools/taste-memory-e2e.cjs`, `final-state.txt`).
