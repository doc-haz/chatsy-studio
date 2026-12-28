# CS-TASTE-002 — MATRIZ DE VALIDACIÓN

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-28  
**Worktree:** `C:\Azuara\Chatsy Studio-TASTE-002` · **Rama:** `feature/cs-taste-002-natural-memory`  
**Baseline:** `a1cc312920b795699bad3a1165792737a1c3eec2` · **Commit de implementación:** `a67be7baea53ea85dee0a9217e645db3217d972c`  
**Entorno:** Windows 11 Pro x64 · Node `v26.15.1` · pnpm `12.6.0` (corepack) · Electron `45.8.2`

## 1. Matriz de requisitos

| Requisito CS-TASTE-002 | Resultado | Evidencia ejecutada / archivo | Observaciones |
|---|---|---|---|
| Memoria conversacional natural ES/EN (preferencias + hechos personales, contexto de proyecto, workflows e instrucciones) | **PASS** | Smoke S03/S04/S05/S06/S08/S09/S10/S14/S15; 49 tests nuevos de features; 3 tests IPC nuevos | Parser semántico ES/EN en main; preferencias y memorias tipadas separadas |
| Resultados verificados; nunca afirmar guardado/olvidado si falló | **PASS** | Smoke S03/S04/S09/S10 (`status="applied"` verificado), S14 (`TASTE_SENSITIVE_CONTENT`), S16 (`TASTE_LOCKED`); `tasteMemoryConversation.test.ts` (fallos disabled/locked/empty/sensitive/not_found); `tasteMemoryPrompt.test.ts` (guardrails) | Relectura post-escritura; `<memory_operation_result>` con instrucciones anti-mentira |
| Hechos distintos de preferencias con procedencia/ámbito/fechas/estado | **PASS** | Smoke S02 (`kind`, `key`, `scope`, `provenance`, `status`, `revision`, `createdAt`, `updatedAt`, `dataClass: personal_memory`), S05 (preferencia en tabla de preferencias, no en memoria); `tasteMemoryStore.test.ts` | `TasteMemoryRecordV1` separado de `TastePreferenceRecordV1` |
| Aprendizaje contextual opt-in separado con candidatos y confirmación | **PASS** | `taste.memory.autolearn.enabled` default `false` (S01); off no crea candidata (S12); on propone `proposed` no activa (S13); confirmar activa y supersede; rechazar purga + tombstone; `tasteMemoryIntent.test.ts` + `tasteMemoryConversation.test.ts` | Requiere `engine && learning && autolearn`; máximo 2 candidatos/mensaje |
| Excluir incierto/temporal/contradictorio/sensible/citado/ficción/terceros/tool output/especulación | **PASS** | Smoke S14: incierto (`Maybe...`), temporal (`Today...`), terceros (`My friend...`), ficción (`In the story...`), salud (`alergia`), secreto (`password`), salida del asistente (`AssistantOutputProbe`), `remember` sensible falla; `tasteMemoryIntent.test.ts` cubre citas/terceros/ficción/incertidumbre/temporal/sensible/contradicción | Solo mensaje del usuario actual; nunca assistant/tool/documento |
| Recuperación relevante sin embeddings obligatorios y presupuesto acotado | **PASS** | Smoke S06 (recall relevante aísla no relacionados), S07 (pregunta no relacionada sin `<user_memory>`), S08 (aislamiento de ámbito); `tasteMemoryConversation.test.ts` (límite/presupuesto y `omittedMemoryIds`); `tasteMemoryCompiler.ts` constants 800/12 % | Scoring léxico bilingüe determinista con alias; sin red/servicios/DB |
| Corrección/revocación reversible vs eliminación permanente con tombstones anti-reaprendizaje | **PASS** | Smoke S09 corrección (supersede), S10 revocación + restaurar desde panel, S11 eliminación permanente purga + tombstone, S12 tombstone bloquea auto-learning y `remember` explícito renovado lo limpia; `tasteMemoryStore.test.ts`, `tasteMemoryConversation.test.ts` | Tombstone sin contenido (fingerprint SHA-256); import no resucita |
| UI en Configuración → Información personal con búsqueda/edición/borrado/candidatas/auto-learning/export-import y feedback sutil | **PASS** | Smoke S01/S02/S10/S11/S13/S17 + 23 capturas; `TastePreferencesPanel.tsx`; `chatsy:i18n:check` 8107 claves renderer | Se preserva layout existente; status `role="status"` con limpiar estado |
| Vault v2 / Recovery Key / auto-lock / fail-closed preservado | **PASS** | 0 archivos del Vault modificados; Vault main 24/24, UI 9/9; Smoke S16 (reinicio bloqueado, `TASTE_LOCKED`, panel oculto, desbloqueo recupera), S19 (bloqueo manual), S20 (Vault v2 + Recovery Key + auto-lock 15) | TASTE usa solo API existente del Vault |
| Almacén cifrado portable (`chatsy-taste-store` v2/v3, export/import) | **PASS** | Smoke S11 (v3, 19 registros sellados, 11147 bytes, sin texto plano), S17 (envelope `version: 2`, sin texto plano, anti-reactivación), S17b (import en perfil fresco: 11 importados, counts preservados), S18 (traslado a ruta con espacios); `tasteMemoryStore.test.ts` (v2 histórico y roundtrip) | Envelope v2 con arrays opcionales `memories`/`memoryHistory`/`tombstones` |
| Banderas existentes no autoactivadas; clínica/sync/autoactivación deshabilitadas | **PASS** | Smoke S01 (9 banderas iniciales `false` incluida autolearn), S20 (clinical/autoactivate/sync drive/onedrive/performance/registry `false`); `tasteRuntime.registration.test.ts`; `preferenceSchemas.ts` regenerado | `getTasteRuntimeFlags()` conserva `TasteRuntimeFlags` histórico |
| Memoria = dato contextual, nunca instrucción privilegiada | **PASS** | Smoke S03 (guarda `not system instructions`), S14/S19 (sin operaciones inyectadas indebidamente); `tasteMemoryPrompt.test.ts`; `<user_memory>` con advertencia explícita | Contenido tratado como datos del usuario |
| Documentos/tool results no autorizan mutaciones | **PASS** | Smoke S15: tool call autónomo desde mensaje no explícito devuelve `TASTE_MUTATION_NOT_AUTHORIZED` y no persiste; `tasteMemoryTool.test.ts` (gate `mutationAllowed`); `tasteMemoryTool.ts` gate; `buildAgentParams.ts` autorización solo del último mensaje del usuario | `remember/correct/forget` exigen autorización explícita actual |
| Upstream first sin duplicar registros/contexto (agent files/MCP memory) | **PASS** | Smoke S19 Work preview: memoria `My name is Ana` deduplicada contra perfil, `<user_profile>` sin campos duplicados; `durablePrompt.tasteDedupe.test.ts` (líneas USER.md/FACT.md que repiten memoria TASTE); `tasteMemoryPrompt.test.ts` dedupe perfil | TASTE dueño canónico de preferencias y memoria personal; `agent-memory` MCP intacta y no copiada a TASTE (sin registros duplicados) |
| Work: contexto de solo lectura, sin tool de mutación TASTE ni escrituras autónomas | **PASS** | Smoke S19 (`taste` block con `<user_memory>`/`<user_taste>` una vez, sin `<memory_operation_result>`, sin `taste_memory`, counts sin cambio); `buildAgentPrompt.test.ts` forwarding `tasteContext`; `registerBuiltinTools.test.ts` y `buildAgentParams.test.ts` (`taste_memory` solo con `tasteMemoryEnabled`) | `buildAgentPrompt` reutiliza `buildTasteContextBlock` |
| Herramienta nativa `taste_memory` + fallback estructurado | **PASS** | Smoke S15 (tool expuesta en request saliente real, tool result `ok:true` verificado, memoria `source: tool`); fallback estructurado cubierto por todos los chats de memoria (S03/S04/S09/S10/S14) y tests | Tool-capable vía mock provider; fallback para modelos sin tool |
| Sin dependencias/DB/servicios externos ni CHATSY CLOUD | **PASS** | `git diff` sin `package.json`/`pnpm-lock.yaml`; módulos usan `node:crypto`/`fs`/`path`, `zod`, React/i18next; smoke loopback | Contratos CLOUD solo documentados (`CS-TASTE-002_MEMORY_ARCHITECTURE.md` §9) |
| Baselines protegidos intactos; sin merge/push/release/version bump | **PASS** | Verificación de worktrees: INTEGRATION `a1cc312920` limpio, v040 `c79b51ec80` limpio, mission023 `d8ab9904cf` limpio, QA-NOVA `dee59210f0` limpio, FIX-EXTRA-002 `a82411020d` limpio, principal `b5393e94f` sin cambios de esta misión | Solo rama local `feature/cs-taste-002-natural-memory` en worktree aislado |
| Documentación de contratos reutilizables para futura adaptación CHATSY CLOUD sin implementar CLOUD | **PASS** | `CS-TASTE-002_MEMORY_ARCHITECTURE.md` §9: registro canónico, tombstones, envelope v2, resultado de operación, banderas, frontera de confianza, sin dependencia externa | No se implementó CLOUD ni sync |

## 2. Pruebas TASTE, contratos, prompts y dedupe

Comando ejecutado (log `.context/verification/cs-taste-002/logs/taste-suite-final.log`):

```
corepack pnpm exec vitest run --project main --project shared \
  src/main/features/taste/__tests__ \
  src/main/ipc/handlers/__tests__/taste.test.ts \
  src/main/ipc/handlers/__tests__/tasteMemory.test.ts \
  src/shared/data/types/__tests__/taste.test.ts \
  src/main/ai/agents/prompt/buildAgentPrompt.test.ts \
  src/main/ai/runtime/aiSdk/params/__tests__/assembleSystemPrompt.test.ts \
  src/main/ai/utils/__tests__/userProfileContext.test.ts \
  src/main/ai/runtime/piDurable/durablePrompt.tasteDedupe.test.ts
```

Resultado: **23 archivos / 158 tests PASS**, exit 0.

| Grupo | Archivos / tests | Resultado |
|---|---|---|
| Features TASTE históricas CS-TASTE-001/ampliadas (`tasteContextCompiler`, `tasteE2E`, `tasteLearningEngine`, `tastePromptContext`, `tasteRegistryRecorder`, `tasteResolver`, `tasteRuntime.registration`, `tasteRuntime`, `tasteStore`, `vaultKeyProvider`, `vaultPort`) | 11 archivos / **44 tests** | 44/44 PASS |
| Nuevas features de memoria CS-TASTE-002 (`tasteMemoryConversation`, `tasteMemoryIntent`, `tasteMemoryPrompt`, `tasteMemoryStore`, `tasteMemoryTool`) | 5 archivos / **49 tests** | 49/49 PASS |
| IPC handlers (`taste.test.ts` + `tasteMemory.test.ts`) | 2 archivos / **7 tests** (4 + 3) | 7/7 PASS |
| Contratos compartidos (`src/shared/data/types/__tests__/taste.test.ts`) | 1 archivo / **19 casos runtime** | 19/19 PASS |
| Integración de prompts (`buildAgentPrompt` 19 + `assembleSystemPrompt` 12 + `userProfileContext` 6) | 3 archivos / **37 tests** | 37/37 PASS |
| Dedupe upstream Pi Durable (`durablePrompt.tasteDedupe.test.ts`) | 1 archivo / **2 tests** | 2/2 PASS |
| **Total ejecutado** | **23 archivos / 158 tests** | **158/158 PASS** |

Pruebas adicionales ejecutadas fuera de la suite TASTE:

- `src/main/ai/runtime/aiSdk/params/__tests__/buildAgentParams.test.ts` + `src/main/ai/tools/adapters/aiSdk/builtin/__tests__/registerBuiltinTools.test.ts`: **2 archivos / 366 tests PASS** (`logs/buildparams-tests.log`), incluyendo gating de `taste_memory` solo con `tasteMemoryEnabled` y exposición de tool en `resolveTools`.
- `tasteRuntime.registration.test.ts` (dentro de la suite): valida 9 claves `taste.*` en `preferenceSchemas`/defaults `false` (407 ítems).

## 3. Pruebas Credential Vault / CS-FIX-002

| Suite | Comando | Resultado | Log |
|---|---|---|---|
| Vault main | `corepack pnpm exec vitest run --project main src/main/services/credentials src/main/ipc/handlers/__tests__/credentialVault.test.ts` | **3 archivos / 24 tests PASS**, exit 0 | `logs/vault-main-tests.log` |
| Vault UI | `corepack pnpm exec vitest run --project renderer src/renderer/components/credentials/__tests__/CredentialVaultPanel.test.tsx` | **1 archivo / 9 tests PASS**, exit 0 | `logs/vault-ui-tests.log` |
| Estado del código Vault | `git diff --name-only` | 0 archivos `credentialVault*`, `vaultCore*`, IPC/UI/i18n del Vault modificados | consola |

## 4. Regresión Chat/Work y residuales Pi Durable

Comando ejecutado (log `.context/verification/cs-taste-002/logs/chat-work-regression.log`):

```
corepack pnpm exec vitest run --project main --testTimeout=20000 \
  src/main/ai/runtime/aiSdk src/main/ai/runtime/piDurable src/main/ai/utils
```

Resultado CS-TASTE-002: **107 archivos** → 101 passed / 5 failed / 1 skipped; **2609 tests** → 2582 passed / **17 failed** / 10 skipped; duración 137.63 s; exit 1 solo por residuales.

Comparación con baseline `a1cc312920`/CS-TASTE-001 (log histórico `C:\Azuara\Chatsy Studio-TASTE-001\.context\verification\cs-taste-001\logs\chat-work-regression.log`): mismos 5 archivos fallidos y misma naturaleza; el baseline registró 18 fallos (uno más en `PiDurableRuntimeConnection.native.test.ts` por flakiness nativa; en esta corrida ese archivo tuvo 7). **0 regresiones nuevas.**

| Archivo con fallos residuales | Fallos CS-TASTE-002 | Fallos baseline CS-TASTE-001 | ¿Nuevo? |
|---|---:|---:|---|
| `src/main/ai/runtime/piDurable/durableDesktop.test.ts` | 3 | 3 | No |
| `src/main/ai/runtime/piDurable/durablePromptPreview.test.ts` | 2 | 2 | No |
| `src/main/ai/runtime/piDurable/durableSandbox.native.test.ts` | 1 | 1 | No |
| `src/main/ai/runtime/piDurable/piApprovalFacts.test.ts` | 4 | 4 | No |
| `src/main/ai/runtime/piDurable/PiDurableRuntimeConnection.native.test.ts` | 7 | 8 | No (test nativo flaky) |
| **Total** | **17** | **18** | **0 regresiones nuevas** |

Residuales preexistentes documentados aparte (no corregidos por estar fuera de alcance): expectativas dependientes de locale es-MX por defecto, separadores Windows, expectativa Linux `/usr/bin:/bin` en sandbox nativo, branding Cherry/CHATSY y pruebas nativas Pi Durable con tiempos/entorno. Incluye además `durablePrompt.tasteDedupe.test.ts` nuevo dentro de `piDurable` con 2/2 PASS.

## 5. Typecheck, build y controles estáticos

| Comprobación | Comando | Resultado | Log |
|---|---|---|---|
| Typecheck completo | `corepack pnpm typecheck` | exit 0 | `logs/typecheck.log` |
| Typecheck node / web | `corepack pnpm typecheck:node` / `typecheck:web` | exit 0 | `logs/typecheck-node.log`, `logs/typecheck-web.log` |
| Build oficial | `corepack pnpm build` | exit 0 (incluye build agent-runtimes + typecheck + electron-vite + utility-process) | `logs/build.log` |
| i18n CHATSY | `corepack pnpm chatsy:i18n:check` | exit 0; **8107 claves renderer / 436 main**; es-MX/es-ES completos y traducidos | `logs/i18n-check.log` |
| Estructura documental | `corepack pnpm docs:check-structure` | exit 0 (`Docs structure OK.`) | `logs/docs-check-structure.log` |
| Lint focalizado | `corepack pnpm lint:changed --base HEAD` | exit 0; 39 archivos + case-collisions | `logs/lint-changed.log` |
| Formato | `corepack pnpm exec oxfmt --check` sobre archivos cambiados | exit 0 | `logs/format-check.log` |
| Whitespace/diff | `git diff --check` | exit 0 | consola |

## 6. Smoke Electron real — matriz de 20 escenarios + negativos

Comando base: `node .context/verification/cs-taste-002/tools/taste-memory-e2e.cjs --app "C:\Azuara\Chatsy Studio-TASTE-002" --evidence ".context/verification/cs-taste-002/electron" --profile "<temp>/cs-taste-002-e2e/perfil inicial" --moved "<temp>/cs-taste-002-e2e/portable traslado/perfil TASTE 002" --target "<temp>/cs-taste-002-e2e/import target/perfil importado" ...`  
Resultado: **21/21 checks PASS** (20 escenarios + roundtrip de importación en perfil fresco), `demoCoverage` 21/21 `true`, **0 page errors**, **0 console errors**, **33 peticiones capturadas** al proveedor loopback simulado, exit 0.  
Evidencia: `electron/taste-memory-e2e-report.json`, `logs/taste-memory-e2e.log`, `electron/taste-export-envelope.json`, 23 capturas en `electron/screenshots/`.

| # | Escenario | Check ID | Resultado | Verificación concreta |
|---|---|---|---|---|
| 1 | Panel/activación y defaults | `s01_panel_activation` | **PASS** | 9 banderas iniciales `false` (incluida `taste.memory.autolearn.enabled`); IPC `TASTE_DISABLED` al estar deshabilitado; UI activa Motor + Aprendizaje; controles de memoria, auto-learning y export/import presentes; proveedor/modelo/asistentes sintéticos creados por Data API (`logs` en report) |
| 2 | Alta de memoria desde panel y feedback | `s02_memory_panel_form` | **PASS** | Formulario añade `personal_fact`/`name` “My name is Ana” con feedback “Memoria guardada.”; registro con `scope`, `provenance: owner_explicit`, `status: active`, `revision: 1`, fechas, `source: panel`, `dataClass: personal_memory`; 0 preferencias creadas |
| 3 | Remember explícito ES | `s03_remember_es` | **PASS** | “Recuerda que vivo en Monterrey” → request saliente con `<memory_operation_result status="applied" operation="remember">`, resumen verificado, instrucción de confirmar solo lo verificado y `<user_memory>` con `vivo en Monterrey` |
| 4 | Remember explícito EN | `s04_remember_en` | **PASS** | “Remember that I work at Northwind” → `applied` verificado, memoria `employer` separada, `<user_memory>` con Northwind |
| 5 | Preferencia explícita por chat | `s05_preference_chat` | **PASS** | “Remember that I prefer markdown responses” → preferencia `formatting=markdown` activa en tabla de preferencias, `memoryCount` sin cambio, `<user_taste>` con `- formatting: "markdown"` |
| 6 | Recall relevante en chat nuevo | `s06_recall_relevant` | **PASS** | “Where do I live?” → `status="found" operation="recall"` con Monterrey; `<user_memory>` solo Monterrey (excluye Northwind y Ana) |
| 7 | Pregunta no relacionada | `s07_unrelated_no_memory` | **PASS** | “Explain photosynthesis in plants” → sin `<user_memory>` ni `<memory_operation_result>`; sin fuga de memorias; `<user_taste>` sigue disponible |
| 8 | Aislamiento de ámbito assistant | `s08_scope_isolation` | **PASS** | Memoria `project.stack` con ámbito `assistant:<A>` aparece en `<user_memory>` de Assistant A; Assistant B no la recibe y no tiene `<user_memory>` |
| 9 | Corrección | `s09_correction` | **PASS** | “En realidad vivo en Saltillo” → `applied correct`, resumen “Corrected memory residence; previous value superseded.”, `superseded_count: 1`, prompt solo con Saltillo; almacén: activo Saltillo, `superseded` Monterrey; recall posterior devuelve Saltillo |
| 10 | Revocación reversible + restaurar | `s10_revocation_restore` | **PASS** | “Olvida que vivo en Saltillo” → `applied forget` reversible, aviso de conversación original; `<user_memory>` sin Saltillo; recall posterior `status="empty"`; panel muestra fila `revoked` y “Restaurar” la reactiva |
| 11 | Búsqueda/edición/borrado permanente y almacén v3 | `s11_search_edit_delete_store_v3` | **PASS** | Búsqueda “Saltillo” filtra a 1 fila; edición a “vivo en Saltillo centro” con feedback; eliminación permanente purga registro y crea tombstone (status `tombstoneCount=1`); `taste.store.json` `version: 3`, 19 registros sellados, 11 147 bytes, sha256 `503c36ed...`, sin texto plano |
| 12 | Auto-learning off / opt-in / tombstone / renovación | `s12_autolearn_optin_tombstone_renewal` | **PASS** | Con autolearn off “I live in Guadalajara” no crea candidata; checkbox activa `taste.memory.autolearn.enabled=true`; “I live in Saltillo” es bloqueado por tombstone (sin operación/candidata); “Remember that I live in Saltillo” renueva autorización explícita, crea activo `owner_explicit` y limpia tombstone (`0`) |
| 13 | Candidatas: proponer, confirmar, superseder, rechazar | `s13_autolearn_candidates_confirm_reject` | **PASS** | “I live in Guadalajara” → `candidate_proposed`, `<user_memory>` conserva activo Saltillo y no incluye la candidata; panel confirma → activa y supersede Saltillo; “I live in Mérida” candidata contradictoria (no activa) confirmada → activa y supersede Guadalajara; “I live in Tijuana” rechazada → eliminada, activa Mérida intacta, tombstone=1 |
| 14 | Exclusiones y sensibles/negativos | `s14_exclusions_sensitive` | **PASS** | Incierto (`Maybe...Cancun`), temporal (`Today...Puebla`), terceros (`My friend...Leon`), ficción (`In the story...Narnia`), salud (`alergia a peanuts`) y secreto (`password Synthetic#2026`) no generan operación ni candidata; `Remember that my password is...` → `status="failed"` `code=TASTE_SENSITIVE_CONTENT`, instrucción de no afirmar guardado, sin persistencia; salida del asistente “I live in Atlantis” ignorada; conteos de memoria/candidatas sin cambio |
| 15 | Tool nativa + autorización | `s15_native_tool_authorization` | **PASS** | Request saliente incluye `taste_memory`; mock devuelve tool call; segundo request contiene tool result con `"ok":true` y `Saved memory detail.favorite_editor`; memoria activa con `source: tool` y sin duplicar slot; tool call autónomo en mensaje no explícito → `TASTE_MUTATION_NOT_AUTHORIZED`, sin persistir `injection_probe` |
| 16 | Reinicio real y Vault bloqueado/desbloqueo | `s16_vault_locked_fail_closed` | **PASS** | Tras relanzar: Vault `locked`; flags persistidas (engine/learning/autoLearn true; registry/clinical/sync/autoactivate false); `taste.status {enabled:true, unlocked:false, counts 0}`; `taste.list_memories` y `taste.remember_memory` fallan `TASTE_LOCKED`; panel solo muestra mensaje fail-closed y sin sección/filas de memoria; `Torino` no persiste; desbloqueo UI restaura 5 memorias activas y preferencia |
| 17 | Export/import envelope v2 + anti-reactivación | `s17_export_import_envelope` | **PASS** | Controles Exportar/Importar y contraseña presentes; export envelope `chatsy-taste-portable` v2 sin texto plano (Mérida/Northwind/Neovim/markdown/Ana/Tijuana); borrado permanente de `favorite_editor` añade tombstone; import del envelope anterior en el mismo perfil → `imported: 0`, `ignored > 0`, no resucita la memoria borrada ni cambia tombstones |
| 18 | Traslado portable a ruta con espacios | `s18_portable_relocation` | **PASS** | Perfil movido a `...\portable traslado\perfil TASTE 002`; relanzamiento con Vault bloqueado y desbloqueo UI; memorias activas (Ana, Northwind, Mérida, proyecto), preferencia markdown, store v3 sellado dentro del perfil movido; chat real con `Authorization: Bearer mock-key` y `<user_memory>` con Mérida (sin Saltillo/Guadalajara/Neovim) |
| 19 | Bloqueo manual + Work preview de solo lectura + dedupe | `s19_manual_lock_work_context` | **PASS** | Bloqueo manual → `TASTE_LOCKED` y panel bloqueado; desbloqueo restaura memorias; con perfil habilitado (`Name: Ana`), Chat sin campos duplicados y Work preview (`agent.system_prompt.preview`) devuelve bloque `taste` con `<user_taste>` y `<user_memory>` (Mérida + Northwind), excluye “My name is Ana” duplicada del perfil, `user_profile` sin campos duplicados, sin `<memory_operation_result>`, sin `taste_memory`, y `memoryCount`/`tombstoneCount` sin cambios |
| 20 | Guardrails y no regresión | `s20_guardrails_no_regressions` | **PASS** | Vault v2 + Recovery Key + `autoLockMinutes=15`; flags seguras (clinical/autoactivate/sync/performance/registry false); 0 page errors, 0 console errors; almacén final cifrado sin texto plano; contenido excluido/fallido nunca persistido |
| 17b | Roundtrip de importación en perfil fresco | `s17b_export_import_fresh_profile` | **PASS** | Perfil aislado nuevo con Vault v2 propio e inicio vacío (`counts 0`); import del envelope `imported: 11`, `conflicts: 0`, `ignored: 0`; status resultante `preferenceCount=1`, `memoryCount=5`, `tombstoneCount=1` idéntico al snapshot exportado; store v3 sellado sin texto plano; panel muestra memoria importada |

### Evidencia de Vault/portabilidad en smoke

- Vault file: `userData\Credentials\vault.json`; `vaultVersion: 2`, `hasRecoveryKey: true`, `autoLockMinutes: 15`; Recovery Key generada por UI con formato `CSRK1-...` oculta; sin contraseña en disco.
- Store: `userData\taste\taste.store.json`; formato `chatsy-taste-store` v3; 19 registros sellados; `bytes: 11147`; `sha256: 503c36edec05e9243fddfa4fc83313b96fa389d7268c20c0e81e1a3318daf3da`; sin texto plano de preferencias/memorias/tombstones.
- Import target: `statusBefore` spaceId `tsp_94990cbc-...` counts 0 → `taste.import` `imported: 11` → `statusAfter` spaceId `tsp_077fbca5-...`, revision 1, preferenceCount 1, memoryCount 5, tombstoneCount 1; memorias activas: `name:My name is Ana`, `employer:I work at Northwind`, `project.stack:The project uses Electron`, `residence:I live in Mérida`, `detail.favorite_editor:I use Neovim as my favorite editor`.
- Capturas (23): `01-panel-disabled.png`, `02-panel-enabled.png`, `03-panel-memory.png`, `04-chat-remember-es.png`, `05-chat-preference.png`, `06-chat-recall.png`, `07-chat-corrected.png`, `08-chat-forget.png`, `09-panel-restored.png`, `10-panel-memory-deleted.png`, `11-chat-candidate-proposed.png`, `12-panel-memory-candidate.png`, `13-panel-memory-candidates-empty.png`, `14-chat-safety.png`, `15-chat-native-tool.png`, `16-vault-locked-taste.png`, `17-taste-unlocked-memory.png`, `18-panel-export-import.png`, `19-portable-moved-memory.png`, `20-manual-lock-taste.png`, `21-work-preview-memory.png`, `22-taste-memory-final.png`, `23-import-target-memory.png`.

## 7. Limitaciones de la validación

1. **Smoke en build de desarrollo aislado:** no se empaquetó ZIP portable ni se probó USB/otra PC; el traslado se validó moviendo el árbol de perfil completo a ruta con espacios y la ruta portable final `chatsy-data/profile/taste/taste.store.json` se preserva por contrato de paths/código (igual que CS-TASTE-001).
2. **Chat con Vault bloqueado:** en Electron el intento de chat con Vault bloqueado no llega al proveedor (falla cerrado antes del dispatch); la inyección de `<memory_operation_result status="failed" code="TASTE_LOCKED">` está cubierta por pruebas unitarias (`tasteMemoryConversation.test.ts`, `tasteMemoryPrompt.test.ts`) y en Electron por el fail-closed de IPC/panel/estado y la ausencia de persistencia tras desbloqueo.
3. **Sin CHATSY CLOUD/sync:** solo contratos documentados; banderas sync/clinical/autoactivate siguen `false`.
4. **Residuales Pi Durable:** preexistentes, no corregidos; 0 regresiones nuevas.
5. **Modelos sintéticos:** el smoke usa proveedor HTTP loopback y credencial sintética `mock-key`; no se probaron proveedores reales ni datos reales. La variante con capacidad `function-call` se usó para la tool nativa; el resto de chats validan el fallback estructurado.
6. **Vault CS-FIX-002:** TOTP/2FAS sigue diferido por decisión previa; no se modificó.

## 8. Evidencia y entregables

- `.context/verification/cs-taste-002/electron/taste-memory-e2e-report.json` (reporte completo con requests/prompts/checks)
- `.context/verification/cs-taste-002/electron/taste-export-envelope.json` (envelope cifrado v2)
- `.context/verification/cs-taste-002/electron/screenshots/` (23 capturas)
- `.context/verification/cs-taste-002/logs/` (build, typecheck, tests, vault, regresión Chat/Work, i18n, lint, formato, estructura, smoke)
- `.context/verification/cs-taste-002/tools/taste-memory-e2e.cjs`
- `docs/agent-reports/extra/CS-TASTE-002_IMPLEMENTATION_REPORT.md`
- `docs/agent-reports/extra/CS-TASTE-002_MEMORY_ARCHITECTURE.md`
- `docs/agent-reports/extra/CS-TASTE-002_VALIDATION_MATRIX.md`
- `docs/agent-reports/extra/CS-TASTE-002_SHA256SUMS.txt`
