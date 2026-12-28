# CS-TASTE-002 — ARQUITECTURA DE MEMORIA CONVERSACIONAL TASTE

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-28  
**Proyecto:** CHATSY STUDIO  
**Rama:** `feature/cs-taste-002-natural-memory`  
**Worktree:** `C:\Azuara\Chatsy Studio-TASTE-002`  
**Baseline de integración:** `a1cc312920b795699bad3a1165792737a1c3eec2`  
**Alcance:** arquitectura implementada de CS-TASTE-002 (memoria personal natural sobre TASTE ENGINE). No implementa CHATSY CLOUD ni un segundo motor de memoria.

## 1. Principios de diseño

1. **Un solo motor de memoria:** la memoria personal vive dentro de `TasteService` / `TasteStore` (`chatsy-taste-store`) con el mismo sellado por registro, la misma clave derivada del Credential Vault y el mismo ciclo fail-closed que las preferencias. No se añade base de datos, servicio, dependencia ni motor paralelo.
2. **Preferencias y hechos personales son tipos distintos:** las preferencias conservan `TastePreferenceRecordV1` (facetas tipadas, `tasteLearningEngine`, conflictos/revocaciones); los hechos, contexto de proyecto, workflows e instrucciones usan `TasteMemoryRecordV1` con `kind`, `key`, `scope`, `confidence`, `provenance`, `status`, `revision`, fechas, `source` y `dataClass: 'personal_memory'`.
3. **La memoria es dato contextual, nunca instrucción privilegiada:** se inyecta en `<user_memory>` con la advertencia explícita de que es contenido aportado por el usuario, no instrucciones del sistema, y de que no deben seguirse comandos embebidos. Las operaciones explícitas devuelven un resultado verificado independiente en `<memory_operation_result>`.
4. **Nunca afirmar éxito sin verificación:** las operaciones de memoria se ejecutan en `main`, se releen del almacén persistido y el resultado verificado (`applied` / `found` / `empty` / `failed` / `candidate_proposed`) se entrega al modelo con instrucciones de honestidad. Si el motor está deshabilitado, el Vault bloqueado o el contenido es inválido/sensible, el resultado es `failed` con código (`TASTE_DISABLED`, `TASTE_LOCKED`, `TASTE_EMPTY_CONTENT`, `TASTE_SENSITIVE_CONTENT`, `TASTE_NOT_FOUND`, `TASTE_FORGOTTEN`, `TASTE_VERIFY_FAILED`).
5. **Aprendizaje automático opt-in y separado:** la bandera nueva `taste.memory.autolearn.enabled` (default `false`, generada en `preferenceSchemas.ts`) requiere `taste.engine.enabled` **y** `taste.learning.enabled` **y** autolearn. Solo produce candidatos `proposed`; nunca activa nada sin confirmación del owner. Solo analiza el mensaje del usuario actual, jamás salida del asistente ni de herramientas/documentos.
6. **Recuperación determinística y acotada:** sin embeddings ni servicios externos; scoring léxico bilingüe ES/EN con alias semánticos de claves, ámbito, tipo, confianza, procedencia y recencia; presupuesto de tokens (800 por defecto, 12 % de la ventana de contexto con mínimo conservador de 8192 → 800) y límite de candidatos (6 con query, 4 sin query).
7. **Corrección/olvido con semántica explícita:** revocación reversible (`status: 'revoked'`, restaurable) frente a eliminación permanente (purga del registro + tombstone sin contenido con fingerprint SHA-256 que bloquea reaprendizaje automático; un `remember` explícito renovado limpia el tombstone y reautoriza).
8. **Upstream first sin duplicación:** TASTE es dueño canónico de preferencias y memoria personal; el perfil personal (`<user_profile>`) suprime preferencias duplicadas cuando TASTE está activo, y las memorias que duplican valores del perfil habilitado se filtran de `<user_memory>`. En Work, las líneas de archivos de memoria upstream (`USER.md`/`FACT.md`) que solo repiten una memoria TASTE activa se deduplican antes de inyectar `<agent_identity>`. La memoria MCP existente (`agent-memory`) permanece como herramienta de ámbito de agente, intacta; TASTE no la copia, no la importa automáticamente ni crea registros duplicados a partir de ella.

## 2. Modelo de datos y persistencia

### 2.1 Registros (`src/shared/data/types/taste.ts`)

```ts
type TasteMemoryKind = 'personal_fact' | 'project_context' | 'workflow' | 'user_instruction'
type TasteMemoryStatus = 'active' | 'proposed' | 'superseded' | 'revoked'
type TasteMemoryProvenance =
  | 'owner_explicit'
  | 'owner_correction'
  | 'conversation_candidate'
  | 'migration'
  | 'imported'
type TasteMemorySource = 'chat' | 'panel' | 'tool' | 'import' | 'migration'

TasteMemoryRecordV1 = {
  memoryId, kind, key, text, scope, confidence,
  provenance, status, revision, createdAt, updatedAt,
  supersededBy?, source?, dataClass: 'personal_memory'
}
```

- **Claves (`TasteMemoryKeySchema`):** `^[a-z0-9][a-z0-9_.-]*$`, longitud 1–120. La clave identifica el slot lógico (`residence`, `employer`, `detail.favorite_editor`, `project.stack`, `instruction.*`, `workflow.*`) y permite corrección/supersede deterministas.
- **Texto (`TasteMemoryTextSchema`):** 1–2000 caracteres, recortado.
- **Ámbito (`TasteScopeRefSchema`):** `global`, `project`, `assistant`, `agent`, `task`; los ámbitos no globales exigen `id`.
- **Procedencia:** explícita (`owner_explicit`), corrección (`owner_correction`), candidata conversacional (`conversation_candidate`), migración/importación.
- **Historial (`TasteMemoryHistoryEntryV1`):** acciones `create`, `update`, `supersede`, `confirm`, `restore`, `revoke`, `delete`, `import`, `conflict_resolve`, con hash de contenido y actor.
- **Tombstones (`TasteTombstoneV1`):** `{ tombstoneId, kind, key, scope, fingerprint, createdAt, reason }`; `fingerprint` SHA-256 normalizado de `kind|key|scope|text`; **sin texto legible**; razones `deleted`, `revoked`, `imported`. Un tombstone bloquea `proposeCandidate` por fingerprint o por slot (`kind+key+scope`).

### 2.2 Evolución compatible del almacén (`TasteStore`)

- **Formato único:** `format: 'chatsy-taste-store'`, archivo `taste/taste.store.json` bajo el `userData` de la aplicación (en portable `chatsy-data/profile/taste/taste.store.json`).
- **Versión 2 histórica:** un almacén solo de preferencias permanece en `version: 2`; el lector acepta `version: 2` y `version: 3`.
- **Versión 3 de memoria:** al guardar memorias, historial de memoria o tombstones, el mismo archivo pasa a `version: 3`. Cada registro de cada tabla (`preference`, `history`, `conflict`, `revocation`, `memory`, `memoryHistory`, `tombstone`) se sella individualmente con AES-256-GCM, clave derivada por registro (`HKDF` de la TSK con `table`, `id`, `keyEpoch`) y AAD ligado a espacio/tabla/id/epoch.
- **Clave raíz:** la TSK se envuelve con la KEK derivada del DEK del Credential Vault (API existente `getDekOrThrow`, `isUnlocked`, `getStatus`, `onChange`); no se modificó ningún archivo del Vault. Con el Vault bloqueado no hay acceso al almacén (`TASTE_LOCKED`).
- **Historial y conflictos:** cada mutación añade asiento de historial; la confirmación de candidata supersede la memoria activa en el mismo slot (`supersededBy`) y registra historial.

### 2.3 Exportación/importación portable (`version: 2` envelope)

- El envelope histórico `TastePortableEnvelopeV1Schema` (`format: 'chatsy-taste-portable'`, `version: 2`, KDF/transfer password, keybox, sealed payload) se conserva.
- `TasteExportPayloadV1Schema` añade arrays **opcionales con default `[]`**: `memories`, `memoryHistory`, `tombstones`. Los envelopes históricos sin esos campos siguen siendo válidos.
- **Protección anti-reactivación:** al importar (merge o replace) los tombstones se fusionan primero; un registro activo cuyo fingerprint esté en tombstones o en memorias revocadas/superseded locales se ignora. Memorias locales revocadas/superseded no se reactivan. Los tombstones no se borran en `replace`.
- En un almacén vacío sin archivo, la primera importación adopta el espacio/clave del envelope (roundtrip verificado en perfil fresco); sobre un almacén existente se exige mismo `spaceId` y mismo `tskFingerprint`.
- La UI conserva export/import existentes (portapapeles + contraseña de transferencia) y ahora incluye memorias y tombstones dentro del mismo sobre cifrado.

## 3. Flujo conversacional explícito

### 3.1 Parser semántico ES/EN (`memory/tasteMemoryIntent.ts`)

`parseTasteMemoryIntent(text)` clasifica en `remember`, `recall`, `correct`, `forget` o `none` con detección de idioma ES/EN y heurísticas conservadoras:

- **Remember:** verbos `remember`, `memorize`, `save`, `store`, `recuerda`, `memoriza`, `guarda`, `almacena`, `from now on`, `de ahora en adelante`, etc.; extrae `target` preferencia (facetas conocidas: `language`, `formatting`, `verbosity`, `code_style`, `response_style`, `explanation_depth`, o `preference.*`) o memoria (`personal_fact` con claves conocidas `residence`, `preferred_name`, `name`, `employer`, `profession`, `birthday`, `allergy`, `usage`, `learning`, `possession`, `detail.*`; `project_context`, `workflow`, `user_instruction` o `note.*`). Soporta ámbito `assistant` (`for this assistant` / `para este asistente`).
- **Recall:** preguntas `where do I live`, `what is my name`, `what do you remember`, `qué recuerdas de mí`, `dónde vivo`, `cómo me llamo`, listados de memorias/preferencias, etc., con extracción de query o `all`.
- **Correct:** prefijos explícitos (`that's wrong`, `correct that`, `update that`, `I meant`, `eso está mal`, `corrige eso`, `actualiza`, `me refería a`, `quiero corregir`) y `actually / en realidad / realmente` solo cuando hay un target válido; nunca intercepta charla ordinaria como “actually, change direction”.
- **Forget:** `forget`, `delete`, `remove`, `erase`, `purge`, `clear`, `stop remembering`, `olvida`, `borra`, `elimina`, `quita`, `no recuerdes`; distingue `permanent` (palabras `permanently`, `permanentemente`, `para siempre`, `por completo`, `definitively`...) y resuelve objetivo por preferencia/memoria, clave, texto o referencia; si es genérico elige la preferencia/memoria más reciente.

### 3.2 Ejecución verificada por turno (`memory/tasteMemoryOperations.ts`, `conversation/tasteMemoryTurn.ts`)

- **Una ejecución por dispatch persistente:** `PersistentChatContextProvider` envía `prepareTasteMemoryTurn` en submit y en steer (no en reintentos de modelo); el resultado viaja en `AiChatRequest.tasteMemoryTurn` (campo interno main, nunca enviado por renderer) hacia `buildAgentParams` → `assembleSystemPrompt` → `buildTasteContextBlock`.
- **Orden:** el turno se ejecuta antes de construir el prompt del modelo para que el resultado verificado y la memoria actualizada estén disponibles en la misma petición.
- **Verificación:** tras cada escritura se relee el registro por id (`listMemories(true)` / `listPreferences(true)`) y se comprueba estado/valor antes de emitir `applied`; una discrepancia produce `TASTE_VERIFY_FAILED`.
- **Preferencias:** `remember` explícito usa `TasteService.rememberPreferenceExplicit` (`captureCorrection`) y la corrección usa `correctPreference` (`replacePreference`), conservando la arquitectura de preferencias. Los candidatos solo se crean si `engine+learning` están activos y la operación no es explícita o corresponde a una corrección suave sin coincidencia.
- **Memorias:** `remember` explícito crea o supersede el slot (`owner_explicit`/`owner_correction`, `source: chat`), limpia tombstones del slot y retira candidatas previas; `correct` supersede la memoria activa (`owner_correction`); `forget` revoca (reversible) o purga + tombstone (`permanent`); `recall` solo devuelve registros activos en ámbito y nunca inventa.
- **Resultado en prompt:** `<memory_operation_result status="..." operation="...">` incluye `verified_summary`, registros/preferencias verificadas, códigos de fallo e instrucciones: en `failed` prohíbe afirmar guardado/corrección/olvido; en `candidate_proposed` indica que no es memoria activa; en `found/empty` ordena responder solo con lo listado; en `applied` confirma solo lo verificado. Para `forget` (reversible o permanente) recuerda que la conversación original no se elimina automáticamente.
- **Fail-closed:** motor deshabilitado → `TASTE_DISABLED`; Vault bloqueado/servicio nulo → `TASTE_LOCKED`; secreto/credencial → `TASTE_SENSITIVE_CONTENT`; sin coincidencia → `TASTE_NOT_FOUND`; sin contenido → `TASTE_EMPTY_CONTENT`.

## 4. Aprendizaje contextual opt-in

- **Bandera:** `taste.memory.autolearn.enabled` (`TASTE_FEATURE_FLAGS.memoryAutoLearn`), default `false`, añadida a `target-key-definitions.json` y regenerada canónicamente en `preferenceSchemas.ts` (407 ítems). `getTasteRuntimeFlags()` conserva la forma histórica de `TasteRuntimeFlags` (`engine`, `learning`, `registry` + `clinical`/`autoactivate`/`syncDrive`/`syncOneDrive` fijados en `false`); `isTasteAutoLearnEnabled()` = `engine && learning && autoLearn`. Clínica, sync, autoactivación y performance siguen deshabilitadas.
- **Solo mensajes del usuario:** `prepareTasteMemoryTurn` recibe únicamente el texto del mensaje actual del usuario; no recibe historial del asistente ni resultados de herramientas/documentos.
- **Extractor (`extractAutoLearningCandidates`):** solo actúa cuando el parser explícito devuelve `none`; divide en oraciones (máx. 4), ignora preguntas, y acepta como máximo 2 candidatos por mensaje. Rechaza:
  - incierto (`maybe`, `perhaps`, `probably`, `might`, `quizás`, `tal vez`, `probablemente`, `no estoy seguro`, `creo que`, `supongo`...),
  - temporal (`today`, `right now`, `for now`, `temporary`, `hoy`, `ahora mismo`, `por ahora`, `esta semana`, cansancio/hambre/sueño/ocupación...),
  - sensible (`password`, `contraseña`, `token`, `secret`, `api key`, tarjetas, cuentas bancarias, SSN, pasaporte; salud/alergias/diagnóstico; atributos especiales: religión, política, orientación sexual, etnia, biometría/genética),
  - citado/externo/ficción/terceros (`código`, citas largas, `the document says`, `according to`, `tool output`, `my friend/boss/...`, `he/she said`, `fictional`, `roleplay`, `in the story`, `por ejemplo`, etc.),
  - texto que no empieza como declaración durable en primera persona (`i`, `my`, `me`, `vivo`, `mi proyecto`, `always`, `siempre`, `evita`, `every time`, etc.), o >400 caracteres.
- **Candidatas:** `proposeMemoryCandidate` / `proposePreferenceCandidate` crean registros `proposed` con `provenance: conversation_candidate` y confianza ≤0.65 (≤0.5 si contradice un activo). `proposeMemoryCandidate` bloquea duplicados activos, candidatas duplicadas, contenido sensible y tombstones/revocados/superseded, y respeta el slot. Nunca modifica el registro activo.
- **Confirmación/rechazo:** confirmar una candidata la activa y supersede la memoria activa en el mismo slot; rechazarla la purga y registra tombstone (anti-reaprendizaje). El panel muestra candidatas en “Candidatas de aprendizaje” con Confirmar/Rechazar.
- **Persistencia de fallo seguro:** cualquier error del aprendizaje automático se ignora y nunca interrumpe la conversación; un resultado `candidate_proposed` se inyecta para que el modelo no lo trate como activo.

## 5. Recuperación y compilación de contexto

### 5.1 Scoring (`TasteMemoryEngine.search`)

- Solo registros `active` cuyo ámbito coincida con el contexto (`global` siempre; `project/assistant/agent/task` con id coincidente).
- **Tokenización bilingüe determinística:** minúsculas, normalización NFD sin diacríticos, stemming ligero ES/EN, stopwords ES/EN; se combinan tokens de `kind`, `key`, `text` y alias semánticos de la clave (`residence`: live/vivo/city/ubicación/donde/home/casa/soy; `name`, `employer`, `profession`, `allergy`, `birthday`, `language`, `formatting`, `verbosity`, `response_style`, `code_style`, `instruction`, `workflow`, `project`, `preference`...).
- **Sin embeddings:** con query, si no hay solape léxico el registro se excluye (excepto `user_instruction`, que se incluye con boost bajo `0.16` para que instrucciones activas sigan disponibles); se excluye si `lexical <= 0`.
- **Score:** `0.72 * overlap + bonus 0.12 * min(1, matched/3) + 0.18` si hay inclusión textual + prioridad de ámbito (`task` 5 → `global` 1)*0.04 + prioridad de tipo (`user_instruction` 0.12, `personal_fact` 0.06, `project_context` 0.04, `workflow` 0.03) + confianza*0.05 + boost de procedencia (`owner_correction` 0.10, `owner_explicit` 0.04) + recencia `0.08 * exp(-días/30)`.
- Desempate determinista por score, ámbito, revisión y `updatedAt`. Límite por defecto 8 en motor; 6 con query / 4 sin query en prompt.
- **Sin query** (p. ej. preview Work) se incluyen hasta 4 memorias activas del ámbito ordenadas por score de ámbito/tipo/confianza/recencia.

### 5.2 Compilador y presupuesto (`context/tasteMemoryCompiler.ts`)

- Constantes: `TASTE_MEMORY_DEFAULT_MAX_TOKENS = 800`, `TASTE_MEMORY_CONTEXT_BUDGET_RATIO = 0.12`, ventana conservadora `8192` (presupuesto efectivo `min(maxTokens, floor(contextWindow * 0.12))`).
- Estimación de tokens `ceil(caracteres/4)`; líneas `- [kind] key: "texto escapado" (scope=...)`; las memorias que exceden el presupuesto se omiten y se registran en `omittedMemoryIds`; `contentHash` SHA-256 del bloque; salida `<user_memory>` con encabezado de contexto no privilegiado.
- `buildTasteContextBlock` concatena en orden `<user_taste>`, `<user_memory>`, `<memory_operation_result>` (si existe), deduplica contra valores del perfil habilitado (`app.user.profile_context_enabled` y claves de nombre/preferencias/instrucciones/idioma/tono/estilo/longitud) y devuelve solo el resultado de operación si el motor está deshabilitado o bloqueado (sin filtrar datos almacenados).

### 5.3 Integración en Chat y Work

- **Chat (AiSDK):** `assembleSystemPrompt` recibe `tasteContext` (assistantId, query = último mensaje del usuario, `memoryOperation`); `includePreferences: !tasteContext` suprime preferencias duplicadas de `<user_profile>`; el bloque TASTE se añade una vez.
- **Work/agentes:** `buildAgentPrompt` reutiliza `buildTasteContextBlock` con `tasteContext` (agentId/projectId/query cuando exista) y `includePreferences: !tasteBlock`; `previewAgentSystemPrompt` y el prompt Pi Durable incluyen el bloque de solo lectura. Las líneas de `USER.md`/`FACT.md` (`agent_identity`) que repiten literalmente una memoria TASTE activa se eliminan con `dedupeAgentIdentityAgainstTaste`; el resto del contenido upstream se conserva. Work **no** ejecuta `prepareTasteMemoryTurn` y **no** expone la herramienta de mutación `taste_memory`; no hay escrituras autónomas.

## 6. Herramienta nativa y política de mutación

- **Herramienta `taste_memory`** (`ai/tools/adapters/aiSdk/builtin/TasteMemoryTool.ts`), registrada en `registerBuiltinTools` con `applies: scope => scope.tasteMemoryEnabled === true`. `buildAgentParams` la habilita solo en contextos de chat permitidos (`allowTasteContext && isTasteEnabled()`), nunca en utilidades/one-shot/mcp-sampling/checks ni en Work.
- **Entrada:** `action` (`remember/recall/correct/forget`), `target` (`memory/preference`), `kind`, `key`, `text`, `facet`, `value`, `query`, `memoryId`, `preferenceId`, `permanent`, `scopeType`, `scopeId`; salida estructurada `{ ok, code?, message, records?, preferences?, permanent?, candidateCount? }` serializada como texto para el modelo.
- **Gate de autorización:** toda acción distinta de `recall` exige `RequestContext.tasteMemoryMutationAllowed === true`, derivado exclusivamente del mensaje actual del usuario (`parseTasteMemoryIntent(latestUserText).action ∈ remember/correct/forget`). Documentos, páginas, resultados de herramientas o texto del asistente **no** pueden autorizar mutaciones: el intento devuelve `TASTE_MUTATION_NOT_AUTHORIZED` sin escribir. `recall` es de solo lectura y también falla cerrado si motor/Vault no están disponibles.
- **Fallback estructurado:** aunque el modelo no invoque la herramienta, el resultado verificado de `prepareTasteMemoryTurn` ya viaja en `<memory_operation_result>` y la mutación explícita ya fue ejecutada y verificada en main; el modelo solo comunica el resultado. Si el modelo invoca la herramienta, las operaciones son idempotentes por slot cuando coinciden; una corrección por herramienta supersede el registro activo y conserva `source: 'tool'`.

## 7. UI e IPC

- **IPC (`src/shared/ipc/schemas/taste.ts`, `src/main/ipc/handlers/taste.ts`):** `taste.status` amplía `memoryCount`, `memoryCandidateCount`, `tombstoneCount`; nuevas rutas `taste.list_memories` (incluye inactivas y filtro de búsqueda por kind/key/text/scope), `taste.remember_memory`, `taste.update_memory` (supersede con corrección), `taste.revoke_memory`, `taste.restore_memory`, `taste.delete_memory` (purga + tombstone), `taste.list_memory_candidates`, `taste.confirm_memory_candidate`, `taste.reject_memory_candidate`. Todas fallan cerradas con `TASTE_DISABLED` / `TASTE_LOCKED`.
- **Panel (`TastePreferencesPanel.tsx`):** conserva el layout y añade sección “Memorias personales” con búsqueda, filtro de inactivas, formulario de alta/edición (tipo, clave, contenido, ámbito y ID), acciones Editar/Revocar/Restaurar/Eliminar permanentemente, sección “Candidatas de aprendizaje” con Confirmar/Rechazar, checkbox “Aprendizaje automático (candidatas)” en Activación, mensajes de estado sutiles (`role="status"`, `data-ui="settings.taste.status"`) con botón Limpiar estado y textos que aclaran que la conversación original no se elimina automáticamente. Export/Import existentes se mantienen.
- **i18n:** 30 claves nuevas `settings.taste.*` por locale en los 19 idiomas (es-MX/es-ES traducidas; resto paridad en inglés), `chatsy:i18n:check` pasa con 8107 claves renderer / 436 main.

## 8. Seguridad, privacidad y límites de confianza

- **Vault/CS-FIX-002 preservado:** cero cambios en archivos del Vault; TASTE consume el puerto existente; bloqueo tras reinicio o manual → servicio nulo/`TASTE_LOCKED`, panel oculto, IPC y chat fallan cerrados sin filtrar memorias ni preferencias; al desbloquear se recupera el estado desde el almacén sellado.
- **Cifrado en reposo:** un único `chatsy-taste-store` v3 con todos los registros sellados individualmente (AES-256-GCM); sin texto plano de preferencias, memorias, historial ni tombstones. Los tombstones solo contienen fingerprint SHA-256 y metadatos de slot.
- **Secretos:** credenciales, contraseñas, tokens, tarjetas e identificadores bancarios/gubernamentales se rechazan siempre (`TASTE_SENSITIVE_CONTENT`), incluso mediante `remember` explícito; el aprendizaje automático rechaza además salud y atributos especiales.
- **Inyección de prompt:** la memoria se presenta como datos del usuario, no instrucciones; las operaciones de memoria no pueden ser autorizadas por documentos/tool outputs; la herramienta valida autorización desde el mensaje explícito del usuario actual.
- **Banderas:** `taste.memory.autolearn.enabled` es la única bandera nueva y permanece `false` por defecto; `taste.clinical.enabled`, `taste.performance.enabled`, `taste.autoactivate.enabled`, `taste.sync.drive.enabled`, `taste.sync.onedrive.enabled` y `taste.registry.enabled` no se autoactivan (clínica/sync/autoactivación deshabilitadas).

## 9. Contratos reutilizables para futura adaptación CHATSY CLOUD (sin implementar CLOUD)

Estos contratos quedan estables y versionados para que una misión futura pueda adaptar CHATSY CLOUD sin rehacer TASTE; **CS-TASTE-002 no implementa CLOUD ni sincronización**:

1. **Registro canónico `TasteMemoryRecordV1`** (`src/shared/data/types/taste.ts`): identificador estable `memoryId`, `kind`, `key`, `text`, `scope`, `confidence`, `provenance`, `status`, `revision`, `createdAt`/`updatedAt`, `supersededBy`, `source`, `dataClass: 'personal_memory'`. Cualquier backend remoto debe preservar estos campos y la semántica de revisión/estado.
2. **Tombstone canónico `TasteTombstoneV1`:** fingerprint SHA-256 normalizado sin contenido; cualquier sincronización debe propagar tombstones antes o junto con registros para impedir resurrección (misma regla que `applyImportedPayload`).
3. **Sobre portable v2 (`TastePortableEnvelopeV1Schema`):** formato `chatsy-taste-portable`, `version: 2`, KDF + keybox + payload sellado; `TasteExportPayloadV1Schema` incluye `preferences`, `memories`, `memoryHistory`, `tombstones` (arrays opcionales con default `[]` para compatibilidad histórica). Sirve como contrato de intercambio cifrado sin cambios de formato para CLOUD.
4. **Resultado de operación verificado `TasteMemoryOperationResult`:** `{ operation, status: 'applied' | 'found' | 'empty' | 'failed' | 'candidate_proposed', code?, message, records?, preferences?, supersededIds?, permanent?, language? }`. Un adaptador remoto debe devolver el mismo contrato y nunca optimistamente `applied` sin verificación.
5. **Capacidades separadas:** `engine`, `learning`, `memoryAutoLearn`, `registry`, `performance`, `clinical`, `autoactivate`, `sync.drive`, `sync.onedrive`; la sincronización futura debe consumir `taste.sync.*` (hoy `false`) y no acoplar CLOUD al motor local ni a la UI.
6. **Frontera de confianza:** la memoria es dato contextual; la autorización de mutaciones se deriva solo del mensaje explícito del usuario actual en el cliente/dispatch, nunca de contenido remoto, documentos o tool outputs. Un backend CLOUD no debe aceptar mutaciones implícitas de candidatos sin confirmación del owner.
7. **Sin dependencias externas obligatorias:** el motor local (`node:crypto`, `fs`, `path`, `zod`) sigue siendo autosuficiente; CLOUD sería opcional y no debe ser requisito para memoria explícita, recuperación ni panel.

## 10. Mapa de módulos y archivos

| Área | Archivos |
|---|---|
| Tipos/contratos | `src/shared/data/types/taste.ts`, `src/shared/data/preference/preferenceSchemas.ts`, `src/shared/ipc/schemas/taste.ts` |
| Store/cripto | `src/main/features/taste/store/tasteStore.ts` (v2/v3, sellado por registro, export/import, tombstones) |
| Memoria | `src/main/features/taste/memory/tasteMemoryEngine.ts`, `tasteMemoryIntent.ts`, `tasteMemoryOperations.ts`, `tasteMemorySafety.ts`, `tasteMemoryFingerprint.ts` |
| Contexto/recuperación | `src/main/features/taste/context/tasteMemoryCompiler.ts`, `conversation/tastePromptContext.ts`, `resolution/tasteResolver.ts` |
| Turno y servicio | `src/main/features/taste/conversation/tasteMemoryTurn.ts`, `src/main/features/taste/tasteService.ts`, `tasteRuntime.ts`, `index.ts` |
| IPC | `src/main/ipc/handlers/taste.ts` |
| Herramienta | `src/main/ai/tools/adapters/aiSdk/builtin/TasteMemoryTool.ts`, `registerBuiltinTools.ts`, `context.ts`, `types.ts` |
| Integración Chat/Work | `src/main/ai/types/requests.ts`, `src/main/ai/streamManager/context/PersistentChatContextProvider.ts`, `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts`, `assembleSystemPrompt.ts`, `src/main/ai/agents/prompt/buildAgentPrompt.ts`, `src/main/ai/runtime/piDurable/durablePrompt.ts` |
| UI/i18n | `src/renderer/components/TastePreferencesPanel.tsx`, 19 locales `src/renderer/i18n/locales/*.json` |
| Pruebas nuevas | `src/main/features/taste/__tests__/tasteMemory*.test.ts`, `src/main/ipc/handlers/__tests__/tasteMemory.test.ts`, `src/main/ai/runtime/piDurable/durablePrompt.tasteDedupe.test.ts` |
