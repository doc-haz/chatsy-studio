# CS-TASTE-002-A1 — CORRECCIÓN: AUTORIZACIÓN PRECISA DE MEMORIA

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-28  
**Proyecto:** CHATSY STUDIO  
**Rama:** `feature/cs-taste-002-natural-memory`  
**Worktree:** `C:\Azuara\Chatsy Studio-TASTE-002`  
**Baseline obligatorio:** `8203169cfba82165408d7aa8926f20f9b4f0a85c` (`docs(chatsy): record CS-TASTE-002 TASTE memory delivery`)  
**Commit de implementación:** `775d10c5b69871d0a9abbe16c575b57b701a4675` (`fix(chatsy): bind TASTE memory authorization precisely (CS-TASTE-002-A1)`)  
**Estado:** corrección implementada y validada focalizadamente; **sin merge, push, release ni version bump**; pendiente de revisión COMMAND / OWNER.

## 1. Resumen ejecutivo

COMMAND autorizó una corrección puntual de CS-TASTE-002 antes de su integración. Se corrigieron los tres puntos solicitados sin rediseñar TASTE ENGINE, sin dependencias nuevas, sin modificar Credential Vault, sin activar banderas y sin tocar CHATSY CLOUD:

1. **Autorización granular por operación, objetivo, contenido/valor, ámbito y modalidad:** se eliminó el permiso general de turno `tasteMemoryMutationAllowed` y se sustituyó por `TasteMemoryAuthorization`, derivada en main del mensaje explícito actual y del resultado de resolución verificado. La herramienta nativa `taste_memory` solo puede reproducir exactamente la operación autorizada; no puede ampliar, sustituir ni contradecir lo ejecutado por main. La repetición main/tool es idempotente (verificada contra el almacén, sin duplicar registros, historial ni tombstones). El fallback estructurado sin herramienta se conserva intacto y Work sigue sin herramienta de mutación ni escrituras autónomas.
2. **Olvido y corrección ambiguos:** se eliminó la selección automática de la memoria/preferencia más reciente. La resolución (`tasteMemoryResolution.ts`) solo elige objetivos únicos e inequívocos (coincidencia exacta o mejor puntuación única con referencia conversacional); ante empate, múltiples candidatos o referencias genéricas con más de un elemento devuelve un resultado estructurado `clarification_required` / `TASTE_CLARIFICATION_REQUIRED` con candidatos, sin modificar el almacén. El tool replica la aclaración sin mutar. La eliminación permanente exige objetivo y modalidad `permanent` expresamente autorizados; el tool rechaza cambiar modalidad reversible↔permanente.
3. **Eliminación permanente y revisiones históricas:** se auditó el comportamiento real y se corrigió. Antes de A1, `deleteMemoryRecord` solo purgaba el `memoryId` objetivo y dejaba en el almacén cifrado las revisiones `superseded`/`revoked`/`proposed` del mismo hecho. Ahora la eliminación permanente purga el cierre transitivo de la cadena `supersededBy` y todas las revisiones del mismo slot (`kind` + `key` + `scope`), añade un tombstone sin contenido por cada fingerprint distinto purgado y registra entradas `delete` de historial; el rechazo de candidatas queda excluido de la purga para no borrar la memoria activa del mismo slot. La importación de un envelope antiguo no resucita las revisiones purgadas (tombstones por fingerprint).

La validación focalizada demuestra los 12 puntos solicitados con pruebas unitarias dedicadas, suite TASTE completa, gating de tool, typecheck completo, build oficial y smoke Electron real aislado enfocado (6 checks PASS, 0 errores de página/consola).

## 2. Baseline y restricciones

| Elemento | Verificación |
|---|---|
| Baseline | `8203169cfba82165408d7aa8926f20f9b4f0a85c`; worktree `C:\Azuara\Chatsy Studio-TASTE-002` limpio al inicio |
| Alcance | Solo corrección A1; sin rediseño de TASTE ENGINE, sin dependencias, sin cambios en Credential Vault, sin activar banderas, sin CHATSY CLOUD, sin corregir residuales Pi Durable, sin version bump |
| Protegidos | No se tocaron `C:\Azuara\Chatsy Studio-INTEGRATION`, checkout principal, v040, mission023, QA-NOVA, FIX-EXTRA-002, portable diario ni CLOUD |
| Homologaciones | No se repitieron homologaciones ajenas al cambio (p. ej. regresión completa Chat/Work o Vault suite completa); se ejecutó validación focalizada TASTE/gating/typecheck/build + smoke focalizado |

## 3. Autorización granular implementada

### 3.1 Modelo `TasteMemoryAuthorization`

Nuevo módulo `src/main/features/taste/memory/tasteMemoryAuthorization.ts` (exportado por el barril de TASTE):

```ts
interface TasteMemoryAuthorization {
  operation: 'remember' | 'correct' | 'forget'
  target: {
    type: 'memory' | 'preference'
    memoryId?: string
    preferenceId?: string
    kind?: TasteMemoryKind
    key?: string
    facet?: string
    scope: TasteScopeRef
  } | null
  content: { text?: string; value?: unknown } | null
  scope: TasteScopeRef | null
  permanent: boolean
  requiresClarification: boolean
  clarificationMessage?: string
  reason?: string
}
```

- **Origen único:** `executeTasteMemoryTurn` (main) construye la autorización a partir del mensaje explícito actual y de la resolución concreta del objetivo. Para `remember` fija `kind`/`key`/`facet`, texto o valor normalizado y ámbito resuelto. Para `correct` fija el `memoryId`/`preferenceId` del registro objetivo, el nuevo `kind`/`key`/`facet`/texto/valor y el ámbito del registro. Para `forget` fija el id/kind/key/facet, el contenido del objetivo, el ámbito y `permanent` (solo `true` si el usuario dijo permanentemente/para siempre/definitivamente). Para preferencias `permanent` siempre es `false` (solo revocación reversible).
- **Transporte interno:** `TasteMemoryTurnContext.authorization` viaja en `AiChatRequest.tasteMemoryTurn` (nunca desde renderer) y `buildAgentParams` lo publica en `RequestContext.tasteMemoryAuthorization` junto con `RequestContext.tasteMemoryOperationResult` (resultado verificado de main). Se eliminó por completo `RequestContext.tasteMemoryMutationAllowed` y el helper booleano `isExplicitMemoryMutationRequest`.
- **PersistentChatContextProvider:** adjunta `tasteMemoryTurn` si existe `operationResult` **o** `authorization`; el turno se ejecuta una sola vez por dispatch (submit/steer), no en reintentos.

### 3.2 Validación y ejecución en `taste_memory`

`TasteMemoryTool.ts` aplica este orden:

1. `recall` es de solo lectura y no requiere autorización de mutación; conserva el comportamiento existente.
2. Si Taste está deshabilitado o el Vault bloqueado/servicio nulo → `TASTE_DISABLED` / `TASTE_LOCKED` (fail-closed) antes de cualquier acceso.
3. Toda mutación exige `authorization`; si falta o la operación solicitada no coincide con `authorization.operation` → `TASTE_MUTATION_NOT_AUTHORIZED`.
4. Si `authorization.requiresClarification` → devuelve `TASTE_CLARIFICATION_REQUIRED` con los candidatos de main, sin mutar.
5. Si no hay objetivo/contenido/ámbito autorizado → propaga el fallo estructurado de main (`TASTE_NOT_FOUND`, `TASTE_EMPTY_CONTENT`, etc.) o deniega.
6. **Coincidencia exacta:** valida operación, tipo de objetivo, `memoryId`/`preferenceId` (cuando corresponde), `kind`/`key`/`facet`, texto normalizado o valor profundo (`sameAuthorizedText`/`sameAuthorizedValue`), ámbito (el ámbito resuelto del input debe ser idéntico al autorizado; en correct/forget los argumentos de ámbito explícitos y el registro objetivo deben coincidir con `authorization.scope`) y modalidad (`permanent` exacto; `permanent: true` rechazado en remember/correct y en preferencias). Cualquier desviación → `TASTE_MUTATION_NOT_AUTHORIZED` sin mutar.
7. **Olvido por query:** el tool solo acepta `query` si referencia al objetivo autorizado y no empata/gana a otra memoria activa del mismo ámbito; si resuelve otro objetivo o es ambiguo → rechazo/aclaración sin mutar. `memoryId` debe ser exactamente el autorizado.
8. **Idempotencia main/tool:** si main ya aplicó la mutación (`status: 'applied'`), el tool no vuelve a escribir: relee el almacén y verifica el estado final contra la autorización (registro activo con contenido/slot/ámbito autorizados para remember/correct; `revoked` para forget reversible; ausencia de registros del slot y tombstone presente para forget permanente; preferencia activa/revocada con facet/scope/value autorizados) y devuelve `ok: true, idempotent: true` con el mensaje verificado de main. Sin `operationResult` (llamada directa en pruebas o contextos sin main), el tool también detecta el estado ya aplicado (remember existente, corrección ya superseded con reemplazo autorizado, revocación ya `revoked`, borrado permanente ya purgado con tombstone, preferencia ya con el valor autorizado) y responde idempotente sin nueva escritura. Si main falló, propaga el mismo código/mensaje sin mutar; si main no aplicó una mutación (p. ej. candidate_proposed), deniega.
9. **Ejecución directa autorizada (sin main):** solo tras validar la coincidencia exacta; ejecuta la operación y verifica el resultado persistido contra la autorización antes de devolver `ok: true`.

### 3.3 Fallback estructurado y Work

- **Fallback sin herramientas preservado:** el flujo principal `executeTasteMemoryTurn` ejecuta y verifica remember/correct/forget en main y entrega `<memory_operation_result>`; no depende de `taste_memory`. El smoke A1 confirma remember, forget por referencia y eliminación permanente por fallback sin tool call.
- **Work:** no se tocó `buildAgentPrompt`/prompt Pi Durable; Work no expone `taste_memory`, no ejecuta `prepareTasteMemoryTurn` y no tiene escrituras autónomas.

## 4. Olvido y corrección ambiguos

Nuevo módulo `src/main/features/taste/memory/tasteMemoryResolution.ts`:

- **Sin selección por “más reciente”:** se eliminan todos los desempates por `updatedAt` al resolver objetivos de olvido/corrección.
- **Resolución estricta:**
  - Corrección de memoria: coincidencia exacta de slot (`kind`+`key`); si hay varias activas en el slot se exige `oldHint` que desempate por tokens con puntuación única; sin `oldHint` múltiples → aclaración. Si no hay slot exacto, se puntúa por tokens (`oldHint` o contenido nuevo) con umbral mínimo y se exige máximo único; empate → aclaración; sin coincidencia → `TASTE_NOT_FOUND`.
  - Corrección de preferencia: misma lógica por `facet` exacto y valor/hint; múltiples candidatas o empate → aclaración.
  - Olvido genérico (`Forget it`, `Olvida eso`, `Forget my memory`, `Olvida mis recuerdos`, `Forget my preferences`, `Forget that memory`, etc.): 0 candidatos → `TASTE_NOT_FOUND`; 1 candidato único en el ámbito/pool → objetivo inequívoco; >1 → `clarification_required` con todos los candidatos.
  - Olvido con referencia: coincidencia exacta de texto normalizado+slot para memorias o facet+valor para preferencias; si no, puntuación única por tokens de la referencia; empate → aclaración; sin coincidencia → `TASTE_NOT_FOUND`. Se soportan referencias conversacionales inequívocas (p. ej. `Olvida que vivo en Monterrey` entre varias memorias; `Forget my preference about formatting` entre varias preferencias).
- **Ámbito:** la resolución filtra por el ámbito del contexto (global + ámbitos del contexto actual; si el mensaje dice “para este asistente” solo el ámbito assistant resuelto). El objetivo resuelto fija `authorization.scope`; el tool no puede cambiarlo.
- **Resultado estructurado:** nuevo estado `clarification_required` con `code: 'TASTE_CLARIFICATION_REQUIRED'`, `message` pidiendo aclaración y `candidates` (memorias/preferencias candidatas). `<memory_operation_result status="clarification_required">` incluye `possible_matches` e instrucción explícita: petición AMBIGUA, NADA cambió, preguntar al usuario sin adivinar ni elegir el más reciente, nunca afirmar guardado/corrección/olvido. El tool devuelve `{ ok: false, code: 'TASTE_CLARIFICATION_REQUIRED', message, candidates }`. Ninguna ruta muta el almacén en este estado.
- **Modalidad permanente:** solo `intent.permanent === true` produce autorización `permanent: true` y ejecuta borrado permanente tras resolver un objetivo único; un olvido ambiguo permanente devuelve aclaración sin borrar. En preferencias no existe eliminación permanente (solo revocación reversible) y la autorización/mensaje lo reflejan.

## 5. Eliminación permanente e historial: auditoría y corrección

### 5.1 Comportamiento real antes de A1

En el baseline `8203169cfb`, `TasteStore.deleteMemoryRecord` encontraba únicamente el registro por `memoryId`, lo eliminaba de `payload.memories`, creaba un tombstone con el fingerprint de ese registro y añadía una entrada `delete` a `memoryHistory`. Las revisiones históricas del mismo hecho creadas por `supersedeMemory`/`confirmMemoryCandidate`/`remember` (registros `superseded`, `revoked` o `proposed` con el mismo `kind`+`key`+`scope`, o versiones anteriores con otro texto enlazadas por `supersededBy`) **permanecían en el almacén cifrado**. Esto contradecía la semántica de “eliminación permanente (contenido purgado)” porque el valor antiguo seguía almacenado y exportable.

### 5.2 Corrección aplicada

`TasteStore.deleteMemoryRecord(memoryId, reason, note, { purgeRevisions })` (por defecto `purgeRevisions = true`; `rejectCandidate` pasa `false`):

1. Calcula el conjunto a purgar como punto fijo de:
   - el registro objetivo;
   - registros cuyo `supersededBy` apunta a un registro ya incluido (cadena de revisiones por corrección/confirmación);
   - registros con el mismo slot (`kind`, `key`, `scope.type`, `scope.id`) que cualquier registro ya incluido.
2. Elimina todos esos registros de `payload.memories` antes de guardar (el archivo cifrado se reescribe sin ellos).
3. Registra un tombstone sin contenido por cada fingerprint distinto purgado (mismo `kind`/`key`/`scope`/`reason`/`createdAt`; sin duplicados).
4. Añade una entrada `delete` de `memoryHistory` por cada registro purgado (solo metadatos y `contentHash`; el historial no contiene texto legible).
5. Devuelve `{ record, tombstone, purged }`; el resultado de operación expone `purgedRevisions = purged.length - 1` y el mensaje verificado menciona las revisiones históricas purgadas cuando existen.
6. **Aislamiento:** la purga no cruza ámbitos distintos ni slots no relacionados; el rechazo de candidatas (`rejectCandidate`) no purga la memoria activa del mismo slot.
7. **Anti-resurrección:** al exportar/importar, los tombstones de todas las revisiones purgadas bloquean la reimportación de un envelope anterior con esas revisiones; `proposeCandidate` bloquea por fingerprint/slot.

### 5.3 Comportamiento documentado tras A1

- Los registros de memoria que contienen el hecho (revisiones `active`, `superseded`, `revoked`, `proposed` del mismo slot/cadena) se purgan del almacén cifrado.
- Los **tombstones** se conservan por diseño: solo contienen SHA-256 de fingerprint y metadatos de slot, sin texto, para impedir reaprendizaje/importación.
- Las entradas de **`memoryHistory`** se conservan como auditoría sin contenido legible (solo hashes); no contienen el texto del hecho.
- La conversación original no se elimina automáticamente (comportamiento intencional comunicado en el resultado y la UI).

## 6. Archivos modificados/nuevos

| Archivo | Cambio |
|---|---|
| `src/main/features/taste/memory/tasteMemoryAuthorization.ts` (nuevo) | Tipos `TasteMemoryAuthorization`/target/content, helpers `sameTasteScope`, `sameAuthorizedText`, `sameAuthorizedValue`, clonado de ámbito |
| `src/main/features/taste/memory/tasteMemoryResolution.ts` (nuevo) | Resolución estricta de corrección/olvido, sin selección por recencia, con aclaración y ámbito |
| `src/main/features/taste/memory/tasteMemoryOperations.ts` | Construcción de autorización por operación, resultado `clarification_required`, prompt con instrucción de aclaración, borrado permanente con purga verificada, propagación de `authorization` en `TasteMemoryTurnContext` |
| `src/main/features/taste/memory/tasteMemoryIntent.ts` | Referencias genéricas de olvido (`my memory`, `mis recuerdos`, `my preferences`, etc.) |
| `src/main/features/taste/memory/tasteMemoryEngine.ts` | `TasteMemoryDeleteResult.purged`; rechazo de candidata con `purgeRevisions: false` |
| `src/main/features/taste/store/tasteStore.ts` | Purga de revisiones históricas por cadena `supersededBy` y slot, tombstones por fingerprint, historial `delete` |
| `src/main/features/taste/index.ts` | Exports de autorización, helpers y fingerprint |
| `src/main/ai/tools/adapters/aiSdk/builtin/TasteMemoryTool.ts` | Validación exacta contra autorización, idempotencia main/tool y directa, clarificación, modalidad, ámbito, query acotada; `idempotent`/`supersededIds`/`purgedRevisions`/`candidates` en resultado; descripción actualizada |
| `src/main/ai/tools/adapters/aiSdk/context.ts` | Sustituye `tasteMemoryMutationAllowed` por `tasteMemoryAuthorization` + `tasteMemoryOperationResult` |
| `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts` | Elimina autorización booleana de turno; pasa autorización/resultado de main al `RequestContext` |
| `src/main/ai/streamManager/context/PersistentChatContextProvider.ts` | Adjunta turno si hay `operationResult` o `authorization` |
| `src/main/features/taste/__tests__/tasteMemoryAuthorization.test.ts` (nuevo) | 14 pruebas de los escenarios 1–12, idempotencia, ámbito, corrección/olvido ambiguos, referencias, fallback, Vault bloqueado y purga histórica |
| `src/main/features/taste/__tests__/tasteMemoryTool.test.ts` | Adaptado a autorizaciones precisas y casos negativos |
| `src/main/features/taste/__tests__/tasteMemoryPrompt.test.ts` | Render de `clarification_required` con candidatos e instrucción |
| `src/main/features/taste/__tests__/tasteMemoryConversation.test.ts` (sin cambios) | Regresión de conversación explícita/preferencias/candidatos/presupuesto |
| `src/main/features/taste/__tests__/tasteMemoryStore.test.ts` (sin cambios) | Regresión de almacén v2/v3/export-import/tombstones |
| `src/main/features/taste/__tests__/tasteMemoryIntent.test.ts` (sin cambios) | Regresión del parser ES/EN |
| `src/main/ipc/handlers/__tests__/tasteMemory.test.ts` | Expectativa de tombstones actualizada a 2 al purgar revisión superseded |
| `src/main/ai/runtime/aiSdk/params/__tests__/buildAgentParams.test.ts` | Prueba de threading de autorización/resultado a `RequestContext` sin booleano amplio |
| `src/main/ai/agents/prompt/buildAgentPrompt.test.ts` y demás pruebas TASTE (sin cambios) | Regresión |

## 7. Validación focalizada (12 puntos)

| # | Demostración solicitada | Evidencia | Resultado |
|---|---|---|---|
| 1 | Remember autorizado sobre el contenido correcto | `tasteMemoryAuthorization.test.ts` #1; smoke `a1_1_remember_idempotent` (main + tool exactos) | **PASS** |
| 2 | Remember no autoriza eliminar otra memoria | `tasteMemoryAuthorization.test.ts` #2 (memoryId ajeno + query ajeno + cambio de objetivo tras forget) | **PASS** |
| 3 | Remember no autoriza guardar contenido adicional inventado | `tasteMemoryAuthorization.test.ts` #3 (texto ampliado, key distinta); smoke `a1_2_tool_no_widening` (`Mars` rechazado) | **PASS** |
| 4 | Corrección no autoriza modificar otro registro | `tasteMemoryAuthorization.test.ts` #4 (otro `memoryId` + contenido ampliado) y #4b (preferencia ajena/valor no autorizado) | **PASS** |
| 5 | Revocación no autoriza eliminación permanente (y viceversa) | `tasteMemoryAuthorization.test.ts` #5 (reversible + tool `permanent:true` rechazado; permanente + tool sin `permanent:true` rechazado) | **PASS** |
| 6 | Ámbito no autorizado rechazado | `tasteMemoryAuthorization.test.ts` #6 (remember global + tool assistant rechazado; assistant autorizado + tool global rechazado; memoria assistant aislada) | **PASS** |
| 7 | Repetición main/tool idempotente | `tasteMemoryAuthorization.test.ts` #1 (remember), #4/#4b (correct memoria/preferencia), #7 (preferencia remember + forget reversible), #12 (forget permanente), con y sin `operationResult` | **PASS** |
| 8 | Olvido ambiguo sin mutaciones | `tasteMemoryAuthorization.test.ts` #8 (`Forget it`, `Forget my memory`, `Olvida mis recuerdos`, corrección con slot duplicado; tool devuelve clarificación; snapshots sin cambios); smoke `a1_3_ambiguous_forget` (prompt + tool + store + 0 tombstones) | **PASS** |
| 9 | Referencia inequívoca correctamente resuelta | `tasteMemoryAuthorization.test.ts` #9 (`Olvida que vivo en Monterrey` entre varias memorias; `Forget my preference about formatting` entre preferencias; `Forget my preferences` ambiguo pide aclaración); smoke `a1_4_reference_and_fallback` | **PASS** |
| 10 | Fallback sin herramientas preservado | `tasteMemoryAuthorization.test.ts` #10; smoke `a1_4` y `a1_5` (remember/forget/permanente sin tool call, `<memory_operation_result>` aplicado) | **PASS** |
| 11 | Vault bloqueado permanece fail-closed | `tasteMemoryAuthorization.test.ts` #11 (locked/disabled, tool recall/remember sin datos ni escritura); smoke `a1_6_vault_locked` (IPC list/remember `TASTE_LOCKED`, panel bloqueado, 0 filas) | **PASS** |
| 12 | Suite TASTE, gating, typecheck y build sin regresiones nuevas | Ver tablas siguientes | **PASS** |
| Extra | Purga de revisiones históricas en eliminación permanente | `tasteMemoryAuthorization.test.ts` #12 (Monterrey superseded + Saltillo activo → permanente purga ambos, 2 tombstones, raw sin texto, envelope antiguo importado 0/ignored>0, repetición idempotente); #12b (otro ámbito intacto); `tasteMemoryStore.test.ts` regresión | **PASS** |

### 7.1 Pruebas TASTE, gating y prompts

Comando TASTE (log `.context/verification/cs-taste-002-a1/logs/taste-suite-final.log`, JSON `logs/taste-suite-results.json`):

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

Resultado: **24 archivos / 173 tests PASS**, exit 0.

| Grupo | Archivos / tests | Resultado |
|---|---|---|
| Features TASTE históricas CS-TASTE-001/002 | 11 archivos / 44 tests | 44/44 PASS |
| Features nuevas de memoria CS-TASTE-002 | 5 archivos / 50 tests | 50/50 PASS |
| Nueva autorización/ambigüedad/purga A1 (`tasteMemoryAuthorization.test.ts`) | 1 archivo / 14 tests | 14/14 PASS |
| IPC handlers TASTE (`taste.test.ts` + `tasteMemory.test.ts`) | 2 archivos / 7 tests | 7/7 PASS |
| Contratos compartidos | 1 archivo / 19 casos runtime | 19/19 PASS |
| Integración prompts/perfil | 3 archivos / 37 tests | 37/37 PASS |
| Dedupe upstream Pi Durable | 1 archivo / 2 tests | 2/2 PASS |
| **Total** | **24 archivos / 173 tests** | **173/173 PASS** |

Gating de tool (log `logs/gating-tests.log`):

```
corepack pnpm exec vitest run --project main \
  src/main/ai/runtime/aiSdk/params/__tests__/buildAgentParams.test.ts \
  src/main/ai/tools/adapters/aiSdk/builtin/__tests__/registerBuiltinTools.test.ts
```

Resultado: **2 archivos / 367 tests PASS**, exit 0; incluye la prueba nueva de threading `tasteMemoryAuthorization`/`tasteMemoryOperationResult` al `RequestContext` y la ausencia de `tasteMemoryMutationAllowed`.

### 7.2 Typecheck, build y estáticos

| Comprobación | Comando | Resultado | Log |
|---|---|---|---|
| Typecheck completo | `corepack pnpm typecheck` | exit 0 | `.context/verification/cs-taste-002-a1/logs/typecheck.log` |
| Build oficial | `corepack pnpm build` | exit 0 | `.context/verification/cs-taste-002-a1/logs/build.log` |
| Lint focalizado | `corepack pnpm lint:changed --base HEAD` | exit 0; 16 archivos + case-collisions | `logs/lint-changed.log` |
| Formato | `corepack pnpm exec oxfmt --check` sobre archivos cambiados | exit 0; 16 archivos | `logs/format-check.log` |
| Estructura documental | `corepack pnpm docs:check-structure` | exit 0 (`Docs structure OK.`) | `logs/docs-check-structure.log` |
| `git diff --check` | — | exit 0 | consola |

No se repitieron suites ajenas al cambio (regresión completa Chat/Work, Vault main/UI o smoke 20 escenarios de CS-TASTE-002); no se modificaron archivos de Vault ni de Pi Durable.

### 7.3 Smoke Electron real aislado A1

Script `.context/verification/cs-taste-002-a1/tools/taste-authorization-e2e.cjs` sobre build oficial de desarrollo, perfil sintético aislado `CS_DEV_PROFILE_ROOT` en `C:\Users\doc_haz\AppData\Local\Temp\opencode\cs-taste-002-a1-e2e\perfil inicial`, Vault v2 con Recovery Key, proveedor HTTP loopback simulado con capacidad `function-call` y credencial sintética `mock-key`.

Resultado: **`TASTE A1 E2E COMPLETE`**, exit 0; **6/6 checks PASS**, **8 requests capturados**, **0 page errors**, **0 console errors**; evidencia en `electron/taste-authorization-e2e-report.json`, `logs/taste-authorization-e2e.log`, 3 capturas.

| Check | Verificación real en Electron |
|---|---|
| `a1_1_remember_idempotent` | “Remember that I live in Monterrey”: main guarda y el tool nativo con argumentos exactos devuelve `ok:true, idempotent:true`; un solo registro, sin duplicado (`01-idempotent-tool-remember.png`) |
| `a1_2_tool_no_widening` | “Remember that I work at Northwind”: mock intenta tool call con “I work at Northwind and I own Mars”; tool responde `TASTE_MUTATION_NOT_AUTHORIZED`; solo persiste “I work at Northwind”, sin “Mars” |
| `a1_3_ambiguous_forget` | “Forget it” con dos memorias activas: prompt con `clarification_required` / `TASTE_CLARIFICATION_REQUIRED`, `possible_matches` e instrucción de no mutar; tool devuelve `TASTE_CLARIFICATION_REQUIRED`; 2 memorias activas intactas, 0 tombstones (`02-ambiguous-forget.png`) |
| `a1_4_reference_and_fallback` | “Olvida que vivo en Monterrey” sin tool: fallback aplicado, revoca solo residencia, empleador activo, residencia `revoked` |
| `a1_5_permanent_tombstone_encrypted` | “Permanently forget that I work at Northwind” sin tool: empleador purgado, 0 memorias activas, tombstone=1, store cifrado sin texto plano de Monterrey/Northwind/Mars |
| `a1_6_vault_locked` | Bloqueo de Vault + reload: `taste.status` fail-closed, `taste.list_memories` y `taste.remember_memory` fallan `TASTE_LOCKED`, panel bloqueado sin filas (`03-vault-locked-fail-closed.png`) |

## 8. Limitaciones y comportamiento documentado

1. **Historial de auditoría:** la eliminación permanente purga los registros de memoria que contienen el hecho y crea tombstones por fingerprint; `memoryHistory` conserva entradas de auditoría con `contentHash` (sin texto legible) y los tombstones conservan únicamente fingerprints SHA-256 por diseño anti-reaprendizaje. Si se requiere borrar también metadatos de auditoría, sería una decisión de política posterior.
2. **Preferencias:** no existe eliminación permanente de preferencias; “olvidar” una preferencia es revocación reversible y la autorización/mensaje lo indican; el tool no puede convertirla en permanente.
3. **Smoke focalizado:** no se repitió el smoke completo de 20 escenarios ni la regresión completa Chat/Work/Vault por instrucción de no repetir homologaciones ajenas al cambio; la evidencia CS-TASTE-002 previa permanece en `.context/verification/cs-taste-002/` y la corrección A1 se demuestra con suite focalizada + gating + typecheck + build + smoke A1.
4. **Chat con Vault bloqueado en Electron:** el fallo ocurre antes de llegar al proveedor; el fail-closed se verifica por IPC/panel/estado y por pruebas unitarias de resultado `TASTE_LOCKED` en prompt.
5. **Sin cambios de alcance:** no CHATSY CLOUD, no sync, no banderas activadas por defecto, no cambios de Vault, no CLOUD, no version bump, no residuales Pi Durable corregidos.

## 9. Entregables y evidencia

- `docs/agent-reports/extra/CS-TASTE-002-A1_CORRECTION_REPORT.md` (este informe)
- `docs/agent-reports/extra/CS-TASTE-002_SHA256SUMS.txt` (manifiesto actualizado con evidencia A1)
- Evidencia focalizada: `.context/verification/cs-taste-002-a1/`
  - `logs/taste-suite-final.log`, `logs/taste-suite-results.json`, `logs/gating-tests.log`, `logs/typecheck.log`, `logs/build.log`, `logs/lint-changed.log`, `logs/format-check.log`, `logs/taste-authorization-e2e.log`
  - `electron/taste-authorization-e2e-report.json`, `electron/screenshots/` (3 capturas)
  - `tools/taste-authorization-e2e.cjs`
  - `final-state.txt`

**Dictamen:** **READY FOR ACCEPTANCE**.
