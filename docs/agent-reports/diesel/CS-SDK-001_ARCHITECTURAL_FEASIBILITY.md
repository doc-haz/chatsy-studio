# CS-SDK-001 — Viabilidad arquitectónica de un SDK propio de CHATSY

**Agente:** DIESEL · **Fecha:** 2026-12-27<br>
**Naturaleza:** evaluación técnica y spike aislado; no es una propuesta de implementación inmediata<br>
**VEREDICTO:** **NO-GO para sustituir el stack actual por un SDK general propio; GO condicionado a un piloto de transporte muy acotado.**

## 1. Respuesta ejecutiva

1. **El baseline reportado se confirmó.** `C:\Azuara\Chatsy Studio-INTEGRATION`, rama `chatsy-integration`, HEAD limpio `ec7b272735c7d909c1bfd521be7283e8f587ca61`, `package.json` CHATSY `0.4.1`, fija `@anthropic-ai/claude-agent-sdk@0.3.350` (CLI embebida `2.1.350`) y un parche `@anthropic-ai__claude-agent-sdk@0.3.350.patch`. El tag upstream `v2.2.12 = 947ccd131c09475d56b60d5c42ef23fd3d114d59` fija `0.3.355` (CLI `2.1.355`).
2. **Hay dos alcances distintos y no deben confundirse.** El SDK que motiva el conflicto U06-01 es **Claude Agent SDK**, usado por el runtime de Claude Code. El chat multiproveedor general usa **Vercel AI SDK `ai@6.0.185`** más adaptadores de proveedor y `packages/aiCore`. Un SDK de CHATSY que sustituya el segundo no elimina el parche del primero; un adaptador del primero no sustituye el segundo.
3. **No existe justificación para un SDK general independiente ahora.** Los parches del stack AI no son deuda local de CHATSY: los 18 parches núcleo (12 de AI SDK/proveedores, Claude Agent SDK y cinco de Pi) provienen de CherryHQ upstream; 34 commits locales posteriores a `v2.2.10` no cambiaron ninguno. Upstream `v2.2.12` sigue manteniendo y regenerando ese sistema de parches, incluido el mismo cambio de Claude para `0.3.355`. Duplicar esa capa aumentaría el trabajo recurrente.
4. **Sí es viable una capa propia de contratos/adaptadores en sentido estrecho.** El spike aislado demuestra que un mismo consumidor puede obtener preparación de mensajes, streaming, cancelación, razonamiento, tool calling y errores normalizados desde dos SDK simulados distintos sin cambiar su código. También demuestra que el parche de Claude puede reubicarse en un adaptador de transporte `stdout` usando el punto público `spawnClaudeCodeProcess`, sin editar el SDK. Es una prueba de viabilidad, no paridad de producción.
5. **Recomendación:** mantener A en producción; no emprender C, D ni E para todo el stack. Autorizar, si COMMAND lo considera prioritario, un piloto pequeño de B para normalizar `sdk_host_only` en el proceso Claude (4–7 d-ingeniero) y, por separado, diseñar un contrato neutral para futura reutilización de CLOUD sin migrar aún consumidores. Detalle y estimaciones: `CS-SDK-001_RECOMMENDATION.md`.

## 2. Baseline, método y evidencia

- El worktree de integración estaba limpio y en el commit indicado. No se editó. La evaluación y el POC viven en un worktree nuevo `C:\Azuara\Chatsy Studio-SDK-EVAL`, rama `evaluation/cs-sdk-001-feasibility`, creado desde ese mismo SHA. No se tocaron MAIN, v0.4.1, P03 de EXTRA ni trabajo de MAGNA.
- La versión instalada reportada se verificó contra los manifiestos y el registro npm oficial. Se descargaron temporalmente sólo los tarballs oficiales `@anthropic-ai/claude-agent-sdk` 0.3.350 y 0.3.355 en evidencia aislada, retirada al cerrar; ambos SHA-512/SHA-1 coinciden con npm. Se aplicaron en copias aisladas tanto el parche CHATSY como el upstream para comparar bytes; ningún paquete quedó alterado en el proyecto.
- Se inspeccionaron código, manifiestos, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, parches, pruebas, notas de arquitectura y objetos Git. No hubo instalaciones globales, APIs comerciales, modelos, perfiles reales ni auditoría de seguridad general.
- El POC usa Node.js 26.15.1 y sólo bibliotecas incorporadas. Evidencia reproducible en `CS-SDK-001_POC/`: fuente, 7 pruebas, `result.json` y log TAP. No prueba un proveedor real, el binario Claude real ni el pipeline `Agent`/`AiStreamManager` de CHATSY.

## 3. Arquitectura real del stack actual

### 3.1 Dos planos, tres familias de ejecución

| Capa | Hecho verificado | Consecuencia para un SDK propio |
|---|---|---|
| **Plano de control propio** | Catálogo `packages/provider-registry`: 70 proveedores, 137 configuraciones de endpoint; 44 con endpoint `openai-compatible`. Perfiles de razonamiento, capacidades, credenciales, resolución de endpoint y opciones de modelo son código/datos de CHATSY/Cherry. | Es la parte más reutilizable y ya es propia. Un SDK nuevo no debe reinventarla. |
| **Plano de datos general** | `packages/aiCore` (`@cherrystudio/ai-core`) envuelve `streamText`/`generateText`, plugins, agentes, contexto e imagen sobre `ai@6.0.185`. `packages/ai-sdk-provider` implementa extensiones específicas sobre clases `ProviderV3`/`OpenAICompatibleChatLanguageModel`. | Ya existe una abstracción, pero es **fina y permeable**: sus tipos públicos incluyen `ProviderV3`, `LanguageModelV3`, `ToolSet`, `TextStreamPart`, `ModelMessage`, `UIMessageChunk` y middleware de AI SDK. Cambiar sólo el nombre no crea un contrato neutral. |
| **Consumidores generales** | `src/main/ai/AiService.ts`, `runtime/aiSdk/**`, `streamManager/**`, `tools/**`, `contextBuild/**`, `messages/**`, gateway y renderer consumen tipos AI SDK (`UIMessageChunk`, `Tool`, `FinishReason`, errores `APICallError`, etc.). | Diez árboles de producción afectados suman **57 630 líneas físicas en 339 archivos**; es superficie a mantener/adaptar, no código que un SDK nuevo elimine automáticamente. |
| **Runtime Claude Code** | `@cherrystudio/agent-runtime-claude-code` ya es un paquete adaptador propio, con `ClaudeOwner`, `ClaudeControlState`, proyección y archivo. Encima, `ClaudeCodeRuntimeDriver`/`LocalClaudeConnection` y `AgentSessionRuntimeService` integran producto. Debajo, `ClaudeCodeProcessManager` posee el spawn. | Es el mejor lugar para una frontera propia estable; ya existe bastante. El paquete aún reexporta/deriva tipos de Claude SDK (`Options`, `Query`, mensajes), por lo que la frontera no es totalmente neutral. |
| **Runtime Pi y ACP** | Pi carga su propio `@earendil-works/pi-ai` con parches de estado/sesión; ACP usa CLIs externos. | Reemplazar Vercel `ai` o Claude Agent SDK no cubre Pi/ACP. Cada familia necesita su propio adaptador o debe quedar fuera de alcance. |

### 3.2 Inventario de dependencias y licencias

- **Claude Agent SDK** se declara directamente en `package.json` raíz y `packages/agent-runtime-claude-code/package.json`, ambos `0.3.350`. En lockfile hay dos snapshots por variantes de peers; peers `@anthropic-ai/sdk >=0.93.0`, `@modelcontextprotocol/sdk ^1.29.0`, `zod ^4.0.0`; ocho paquetes opcionales por plataforma (darwin/linux/win32, x64/arm64, linux musl) fijan la misma versión y contienen el CLI nativo. La entrada principal es `sdk.mjs`, un bundle minificado de ~1.44 MB en `.350`; se consumen la raíz y tipos `sdk-tools`, no `/core`, `/browser`, `/bridge` ni `/testing`.
- **Huella Claude:** 31 archivos de producción importan el SDK (12 en el paquete de runtime, 19 bajo `src/main/ai/runtime/claudeCode`), con unos 89 nombres importados; además hay workers de warmup, archivo, fork y relocation que lo usan directa o dinámicamente. Esto hace que “envolver el SDK” sea un refactor de tipos y fronteras, no un archivo de 100 líneas.
- **Vercel AI SDK:** una sola versión resuelta `ai@6.0.185`; 24 registros `@ai-sdk/*` (23 nombres; sólo `@ai-sdk/deepseek` duplicado en 2.0.62/2.0.79), `ai-retry@1.11.1`, `@openrouter/ai-sdk-provider@2.10.0`, `ollama-ai-provider-v2@3.3.1` y el adaptador Copilot compatible. Con esos cinco, **29 registros/28 nombres** en el stack Vercel-facing. `@earendil-works/pi-ai@1.7.0` y Claude SDK están aparte de esa ruta.
- **Licencias declaradas:** proyecto raíz CHATSY `AGPL-3.0-or-later`; paquetes locales `@cherrystudio/ai-core` y `@cherrystudio/ai-sdk-provider` MIT; `ai`, `@ai-sdk/*`, `@openrouter/ai-sdk-provider`, `ollama-ai-provider-v2` Apache-2.0; `@earendil-works/pi-ai` MIT. El paquete Claude Agent SDK **no tiene SPDX abierto**: declara `SEE LICENSE IN README.md`, su `LICENSE.md` dice “© Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements…” y apunta a términos comerciales/privacidad. Esto no es una opinión legal: cualquier fork o redistribución modificada requiere revisión de licencia/contratos antes de publicar.

## 4. Parches y motivo de mantenimiento

El inventario completo, con motivo original y consumidores, está en `CS-SDK-001_PATCH_INVENTORY.md`. Resumen:

| Grupo | Parches | Bytes | Clase actual | Lectura |
|---|---:|---:|---|---|
| Stack AI SDK v6 + proveedores | 12 | 316 489 | 6 B, 1 C, 5 D (con slices B/C mixtos) | Tolerancia de protocolos, replay de razonamiento, schemas de herramientas, imagen y streaming. |
| Claude Agent SDK | 1 | 243 021 | **D actual; B recuperable en transporte** | Sólo elimina 53 caracteres de un bundle minificado: el tamaño no mide complejidad. |
| Runtime Pi | 5 | 228 770 | 5 D (con slices B/C) | Identidad de turnos, colas, compresión, eventos y transporte de un motor de agente propio. |
| OCR adyacente | 1 | 998 | E | Stub Linux sin consumidor demostrado en el camino actual; no es parte del núcleo LLM. |
| **Núcleo 18** | **18** | **788 280** | **6 B, 1 C, 11 D** | 142 secciones de archivo, 767 hunks, +3 284/−1 164 líneas de texto. Ningún parche se clasificó A con evidencia local. |

**Todos son herencia de CherryHQ upstream**, no parches creados por CHATSY. En el tag upstream `v2.2.12` siguen existiendo y se han regenerado/actualizado. El parche de Claude en `.355` es semánticamente idéntico: borra la misma cláusula de 53 bytes; sólo cambian línea/hash de contexto. Un SDK propio no “ahorra” el mantenimiento de estos parches si el equipo sigue dependiendo del mismo upstream: lo trasladaría a código propio o lo duplicaría.

## 5. Frontera Claude y U06-01

### 5.1 El parche de una línea

El SDK publicado `.350` y `.355` contiene, dentro de `Query.readMessages()`, la rama de `system/session_state_changed`:

```js
if ("sdk_host_only" in e && e.sdk_host_only === true) continue
```

Actualiza el estado interno y `endRun()` **antes** del filtro; sólo omite reenviar el frame al iterator público. CHATSY establece `CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS=1` y `ClaudeControlState` usa `session_state_changed: idle` para liberar `backgroundWorkPending/active`; `owner.settled()` y el drenado de backup esperan esa confirmación. Sin el evento, una sesión con trabajo de fondo puede quedar como straggler aunque las tareas visibles ya no existan. Esa es la motivación registrada en `pnpm-workspace.yaml`: *“Forward native idle facts so runtime observation can confirm backup quiescence.”*

**Clasificación exacta:** el cambio actual es **D** porque edita lógica interna del SDK; ningún hook público de eventos puede recuperar un frame filtrado. Para el objetivo “reubicar el parche”, es **B condicionado al transporte**: `Options.spawnClaudeCodeProcess` es público y CHATSY ya controla `stdout`. Un `Transform` de stdout puede eliminar `sdk_host_only` antes del parser (o un side-channel propio) y el SDK sin modificar reenvía el frame. Nuestro POC comprueba el principio con un parser simulado y chunks partidos; el campo es de cable no documentado y fallaría si upstream lo cambia o ya lo reenvía. Preferible a largo plazo: opt-in público upstream (`includeHostOnlyEvents`, callback de estado o `waitForIdle`).

### 5.2 U06-01: el conflicto es deriva de código, no una API exclusiva de `.355`

- `c1b4abd0caf00290dc84203c32f57ddfbd27ab5a` es un commit posterior al bump `.355`, pero su propio PR dice que el fallo afecta **Claude Agent SDK `0.3.350+` / `0.3.355`**. La variable `CLAUDE_CODE_AUTO_MODE_SERVER=0` se pasa por `Options.env` público; el código de producción no importa APIs nuevas de Claude SDK.
- La solución es principalmente CHATSY/Cherry: 13 archivos de producción +612/−41, cinco de pruebas, dos interceptor/clasificador de gateway aislados; activa el clasificador XML cliente en rutas gateway locales, fuerza reasoning off en llamadas clasificadoras, normaliza `stop_sequences` para Responses, acota timeout/reintentos/fallbacks y mantiene fail-closed.
- `git apply --check` falla en `AiService.ts` y `prepareGatewayMessage.ts` porque el baseline carece de `allowCallerFallbacks`, `FallbackResolver`, `RetryPolicy`, overrides de timeout/retry y campos de `MessageConfig` que upstream ya tiene. Se adapta con trabajo, sin actualizar el SDK. `.355` aporta mejoras independientes (respuestas de subagentes, historial resumido, `interrupt()`, MCP y caché); conviene considerarlo en su propio upgrade, no venderlo como requisito de U06-01.
- El clasificador local basado en `CLAUDE_CODE_AUTO_MODE_SERVER=0` está declarado por upstream como ventana temporal hasta el sunset `2027-02-16T18:00:00Z`; el clasificador hospedado en CHATSY queda como trabajo posterior (#29737 upstream). Un SDK propio no resuelve ese riesgo de producto; un contrato de política de aprobación sí podría ser neutral en el futuro.

## 6. Alternativas A–E

| Criterio | A. Parches actuales | B. Contrato/adaptadores sobre upstream sin modificar | C. SDK derivado con sincronización selectiva | D. Independiente sobre librerías de proveedores | E. Totalmente propio |
|---|---|---|---|---|---|
| Complejidad inicial | Ninguna nueva | Baja/media para un slice; alta para paridad amplia | Alta: fork/release propio; XL para todo el stack | Alta/XL; el bucle, tools, replay, medios, contexto y errores deben reimplementarse | XL; años-persona para paridad |
| Mantenimiento futuro | Re-derivar parches al subir versiones; hoy upstream lo hace en gran parte | Se poseen adaptadores, normalizadores, errores y tests; cada cambio upstream puede romper un adaptador | Resolución de conflictos y releases del fork; se hereda además todo el upstream | Se siguen varios SDK/APIs de proveedores y se posee la capa de compatibilidad | Permanente para cada protocolo y proveedor |
| Compatibilidad upstream | Media: pins/overrides y hunks en `dist`; más fácil perder paridad si upstream cambia | Buena mientras sean APIs públicas; no puede recuperar lo filtrado o privado sin hack de transporte | Control total, pero deja de ser drop-in | Desacoplada de Vercel, no de los proveedores | Desacoplada, con costo máximo |
| Portabilidad | Acoplada a Electron/Node aunque AI SDK tiene exports RN/browser | Mejor si el contrato evita `AbortSignal` vivo, callbacks/FS/Electron y se serializa | Igual que upstream + carga de fork/release | Depende del diseño; posible, no gratuita | Teóricamente máxima, no demostrada |
| Rendimiento | Ya incluye optimización contra clones O(n²) de mensajes; sin evidencia de problema general | Una capa extra puede costar; sin medias reales no hay mejora atribuible | Permite corregir internals con más control | Puede reducir capas o añadir normalización; no medido | Sin ventaja automática; gran superficie nueva caliente |
| Seguridad | Hereda fixes upstream; riesgo de atraso y parches amplios en bundles | Hereda upstream; glue/fetch/parsing pasa a ser propio; eventos filtrados no se pueden recuperar | Responsabilidad de avisos, merge, firma/distribución del fork | Se poseen credenciales, redirects, validación y estados de nuevo | Toda la superficie, máximo riesgo |
| Multiproveedor | La más amplia hoy: 70 proveedores/137 endpoints | Proporcional a adaptadores escritos; cubrir todo es programa grande | Sólo lo que se bifurque; fork completo multiplica mantenimiento | Necesita uno o varios adaptadores por protocolo | Peor cobertura inicial |
| Facilidad de actualización | Baja si cambia `dist`; mitigada porque Cherry mantiene los parches | Mejor aislamiento del consumidor, pero actualizar adaptadores propios es trabajo real | Rebase/port selectivo manual | Actualizaciones independientes de cada librería, con más matriz | Muy difícil |
| Riesgo de regresión | El más bajo ahora: camino ya probado | Medio en slice; alto si pretende reemplazar todo el pipeline | Alto: todo upstream + divergencia | Alto: hay que igualar políticas y manejo de estados | Máximo |
| Código propio nuevo | ~0 | Contrato + adaptadores + normalizadores + suite de conformidad; no reemplaza por sí solo los ~57.6k líneas consumidoras | Todo el upstream bifurcado y la divergencia | Bucle, tool calling, contexto, medio, gateway y mantenimiento | Miles de líneas y años |

**Conclusión comparativa:** B es la única alternativa con un beneficio acotado y verificable hoy: permite poseer un contrato y mover compatibilidad no invasiva fuera del paquete. No reemplaza el sistema de parches para los 11 cambios D del proveedor/streaming. C podría justificarse sólo si upstream rechazara repetidamente correcciones necesarias y el coste de adaptador fuese peor que el fork. D y E no tienen justificación con la evidencia: Vercel AI SDK cubre ampliamente streaming/tools/reasoning y aporta mejoras que un desarrollo propio tendría que igualar, mientras el valor diferencial de CHATSY está sobre todo en catálogo, políticas y UX.

## 7. Prueba de viabilidad aislada

Se construyó un spike `CS-SDK-001_POC/` sin dependencias nuevas. Un contrato normalizado de request/eventos (`text-delta`, `reasoning-delta`, `tool-call`, `usage`, `finish`, `error`) se implementó con dos adaptadores simulados y un consumidor que no conoce ninguno de los dos SDK:

- **Resultado normal idéntico:** dos rondas, texto final `The answer is 42.`, razonamiento separado, una llamada `lookup({"query":"chatsy"})`, resultado de herramienta, uso total `{input:300, output:34, reasoning:14}` y digest normalizado coincidente `d66ebc44…`.
- **Preparación divergente:** se comprobó el mapeo de system/user, imagen PNG simulada, herramienta, esquema, esfuerzo/presupuesto de razonamiento e historial assistant+tool-call+tool-result en dos formas de cable distintas.
- **Cancelación:** en ambos, abortar tras el primer delta llegó al SDK bruto, produjo un único terminal `finish: cancelled`, conservó sólo `partial` y no entregó el chunk tardío.
- **Errores:** 429 -> `rate_limit`, reintentable; 401 -> `auth`, no reintentable; el consumidor no recibió excepciones crudas.
- **Frontera Claude:** el filtro publicado simulado ocultó el idle sin parche; el `Transform` externo eliminó `sdk_host_only` antes del parser y el idle llegó. **7/7 pruebas**, `result.json` y log TAP.

**Qué no demuestra:** el POC no usa `ai`, `@anthropic-ai/claude-agent-sdk`, `Agent`, `AiStreamManager`, `UIMessageChunk`, persistencia real, proveedores reales ni binario Claude real. No mide rendimiento ni prueba que el pipeline actual pueda migrar sin regresiones. En particular, el shim requiere un piloto con CLI real (`2.1.350`/`2.1.355`) en todos los caminos de spawn antes de retirar el parche. El POC sí refuta la idea de que el contrato normalizado sea inviable o de que actualmente no exista ninguna frontera reutilizable.

## 8. Requisitos del ecosistema y compatibilidad

| Requisito | Estado actual / implicación para el SDK |
|---|---|
| OpenRouter, Ollama, LM Studio, OpenAI-compatible, LOCAL AI | OpenRouter/Ollama tienen proveedor y parches; LM Studio usa OpenAI-compatible/Anthropic con ajustes app; llama.cpp/vLLM pueden configurarse como OpenAI-compatible, no hay preset first-class. El chat local GGUF gestionado no existe en este baseline (sólo embedding/OCR/ASR/TTS). Un contrato neutral debe cubrir dialectos, no convertirlos a lowest common denominator. |
| Streaming, cancelación, tool calling, multimodal, imagen | Gran parte del valor está en parsers de proveedor, deltas, adjuntos y tool-result media. Un wrapper mínimo no corrige los estados internos que justifican los parches D. La generación de imagen ya tiene una capa propia de transporte (`submit/poll/cancel`), buen candidato a contrato futuro. |
| Razonamiento dinámico y contexto | Las políticas de perfiles, presupuestos y compactación son propias; el estado opaco firmado/cifrado, IDs de items y metadatos de proveedor deben sobrevivir round-trips. No cabe un contrato sin campo opaco versionado. |
| Auto Mode | En este código es política de permisos/aprobaciones y clasificador gateway, no un router de modelos del SDK. Debe seguir fuera del contrato del modelo; U06-01 es independiente. |
| Agentes | Claude Code, Pi y ACP son stacks nativos independientes. Un SDK de inferencia general no los sustituye; para Claude el adaptador natural es su runtime/transporte existente. |
| Portabilidad futura y CLOUD | El contrato reusable debe ser serializable, sin Electron/Node/FS, callbacks por referencia ni `AbortSignal` vivo. Entonces podría compartirse con un gateway futuro. Hoy no se toca CLOUD: no hay backend acoplado ni se propone hacerlo. |

## 9. Límites de la evaluación

- Evidencia estática y POC con mocks; no se ejecutó el binario Claude real, no se actualizó dependencia de producción y no se corrieron suites completas.
- Las estimaciones de esfuerzo son juicio de ingeniería con incertidumbre; no hay mediciones de equipo ni de rendimiento. Detalle en la recomendación.
- La delta 0.3.350→0.3.355 usa el changelog oficial y los tarballs verificados; las entradas de paridad .351/.355 no enumeran cada cambio del CLI. No se probó `.355` en CHATSY. Los campos privados `sdk_host_only` y los detalles de wire podrían cambiar sin aviso, precisamente el riesgo del piloto B.
- La revisión de licencias es declarativa; no es asesoría legal. El tamaño en bytes de un parche minificado no equivale a esfuerzo de mantenimiento.
