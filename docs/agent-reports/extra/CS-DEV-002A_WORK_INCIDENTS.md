# CS-DEV-002A — WORK INCIDENTS (CS-WORK-001 / 002 / 003)

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-26<br>
**Alcance:** diagnóstico focalizado y propuesta; **no** implementación de correcciones de runtime, memoria, prompts ni coordinación multiagente.<br>
**Dictamen asociado:** **APPROVED WITH LIMITATIONS** (U02-01/U02-02 implementados; incidentes investigados, no declarados corregidos).

## 1. Metodología y evidencia

- Inspección del baseline `6b463ec0936af1edadd1b47dc9e0c106196e30f9` en `C:\Azuara\Chatsy Studio-DEV-EXTRA`.
- Sondas sintéticas ejecutadas con Vitest, sin APIs comerciales, perfiles reales ni repositorios del propietario:
  - `packages/agent-runtime-pi-durable` (motor de objetivos): 5 escenarios. Fuente conservada en `.context/verification/cs-dev-002a/probe-cs-work-001-002.test.ts`; log `probe-cs-work-001-002.log`.
  - `src/main/ai/runtime/piDurable` (dos proyectos sintéticos): fuente en `.context/verification/cs-dev-002a/probe-cs-work-003-projects.test.ts`; log `probe-cs-work-003-projects.log`.
  - `relations.test.ts` del paquete Pi Durable: 15 passed (`incident-relations-goal-branch.log`).
- Los archivos temporales de sonda se retiraron del árbol versionado tras ejecutarse; las fuentes y logs quedan en `.context` (ignorado por Git).
- Se distingue **confirmado** (observado en código y reproducible en fixture) de **hipótesis** (no reproducido sin trazas reales del incidente).

## 2. CS-WORK-001 — bucle de finalización de objetivo

### 2.1 Mecanismos confirmados

1. **Cada ronda admitida incrementa la revisión del objetivo.** `admitRound` en `packages/agent-runtime-pi-durable/src/behavior/core/goal/goalState.ts` aplica `bump()`, que hace `revision + 1`. `update_goal` exige coincidencia exacta de `goal_id` y `revision` mediante `requireRevision` (`goalTools.ts`); si no coincide devuelve `Stale goal reference; current view: …` y no escribe nada.
2. **La prompt de ronda no entrega la revisión vigente.** `renderRoundPrompt` (`goalState.ts`) incluye objetivo, número de ronda/kind, instrucciones y contador de bloqueo, pero no `goal_id` ni `revision`. El modelo debe llamar a `get_goal` dentro de cada ronda. Además el turno puede arrancar antes de que el driver confirme la admisión (`idleDriver.ts` inicia el turno y luego llama a `admitRound`; el propio fixture `orchestration/tools.test.ts` documenta “The model can start before the driver commits the round's admission”). En la sonda se observó que una primera llamada de modelo demasiado temprana puede ver la revisión previa a la admisión; la sonda estable requiere `get_goal` antes de completar.
3. **Revisión obsoleta entre rondas se repite de forma determinista si el modelo reutiliza la vista anterior.** Sonda `stale complete references are rejected each round and the goal stops no_progress`: tres rondas con `update_goal(complete)` usando revisión 1, 2 y 3 (cada una ya obsoleta tras la admisión siguiente) producen tres errores `Stale goal reference`, ninguna finalización y, sin herramientas de progreso, el driver termina en `lastStop.code = no_progress` tras 3 rondas. El objetivo queda `blocked`, no `complete`.
4. **El bucle puede prolongarse hasta `maxGoalRounds` si hay otras herramientas exitosas.** `goalProgress` (`goalHistory.ts`) considera progreso cualquier resultado de herramienta exitoso que no esté en `NON_PROGRESS_TOOLS` (lectura/bookkeeping). Un fallo de `update_goal` no cuenta, pero una herramienta de trabajo exitosa en la misma ronda resetea la racha de “sin progreso”. Sonda `successful side tools keep a stale-complete loop alive up to max_goal_rounds`: con `work` exitoso + `update_goal(complete)` obsoleto por ronda, se ejecutan 4 rondas hasta `round_limit` (no `no_progress`). En producción `DurableBackend.ts` configura `maxGoalRounds: 100`; por tanto el techo efectivo puede ser 100 rondas si cada ronda tiene una herramienta exitosa, aunque la finalización siga fallando por revisión obsoleta.
5. **`context_length_exceeded` del verificador es un error de herramienta reintentable, no una detención.** En `update_goal(complete)` (`behavior/orchestration/tools/goal.ts`), el verificador recibe `context: await context.ports.ledger.modelContext(call.thread)` (contexto completo) y `piBehaviorHost.ts` lo envía a un `completeSimple` auxiliar. Cualquier rechazo (incluido `context_length_exceeded`) se captura y se devuelve como `unverifiedText(reason)` con `isError: true`; no se ejecuta `stopGoal`. Sonda `context_length_exceeded from the verifier is a retryable tool error, not a goal stop`: dos rondas con verificador que lanza `context_length_exceeded` producen dos errores de herramienta, el verificador se llama dos veces y el objetivo sigue activo hasta `round_limit` (con `maxGoalRounds: 2`), sin `blocked` por verificación ni código de stop específico.
6. **La detención por `provider_error` sólo cubre el fin de ronda con `runEnd.outcome === 'error'`.** `decideAtIdle` / `runEndStop` (`driver/idle.ts`) están cubiertos por test unitario; pero un fallo del **verificador** durante una herramienta no cambia `runEnd`, y el turno principal puede terminar “completed” con el error como resultado de herramienta. Esto deja la puerta al siguiente ciclo de ronda.
7. **La finalización es idempotente sólo para la misma llamada replay-safe.** `rerun()` (`goalTools.ts`) encuentra el registro `goalCall(call)` si la misma call se repite y devuelve la instrucción de completado sin verificar de nuevo. Una llamada `update_goal(complete)` nueva con otra call key sobre un objetivo `complete` lanza `GOAL_COMPLETE_MESSAGE` como error (`goalTools.ts`), no como no-op exitoso.
8. **Panel de objetivo (`AgentGoalPanel.tsx`).** Muestra objetivo/fase y botones declarados por `subcommands` (pause/resume/clear); no hay acción explícita de “finalizar/forzar fin” ni de “detener por error irrecuperable”. En `blocked`, `canResume` depende de capacidad (`roundsStarted < maxGoalRounds` y presupuesto), por lo que un objetivo bloqueado por error de verificación/contexto aún puede ofrecer “Resume” si `subcommands` lo declara, aunque el contexto siga desbordando. El panel no muestra el contador de intentos ni la causa del último fallo de verificación.

### 2.2 Hipótesis no confirmadas sin trazas reales

- Si el incidente concreto combinó una revisión obsoleta de ronda 1 con el bucle de verificador o con reutilización de una revisión cacheada por el modelo; todas las piezas existen, pero no hay transcripción del incidente para fijar la secuencia exacta.
- Si el `context_length_exceeded` reportado provino del modelo principal o del verificador. El segundo caso está reproducido; el primero, en Pi Durable real, depende de si el fallo del proveedor termina la generación como `error` (dispararía `provider_error` por `runEndStop`) o como turno con error de asistente. No se ejecutó una prueba Electron/nativa end-to-end con proveedor fallido.
- No se ha establecido que el objetivo llegara a quedar `complete` y luego reabierto; el motor bloquea nuevas rondas en `complete`. El bucle observado encaja con objetivo todavía `active`/`blocked` mientras las llamadas de finalización fallan.

### 2.3 Propuesta concreta de corrección (no implementada)

1. **Finalización idempotente.**
   - Un `update_goal(complete)` nuevo sobre un objetivo ya `complete` debe responder éxito no-op con la vista actual + `COMPLETE_INSTRUCTION`, sin invocar verificador ni escribir nueva revisión; idempotente por `(goal_id, action)` y no sólo por `call.key`.
   - Mantener `rerun` para la misma call y cubrir ambos casos con tests de contrato.
2. **Recuperación de revisiones.**
   - Hacer que la prompt de ronda (o el input de turno) incluya `goal_id` y la revisión **posterior** a la admisión, o garantizar que la admisión se confirme antes de iniciar el turno del modelo; hoy hay carrera pre-admisión.
   - Alternativa compatible: al iniciar cada ronda, inyectar una vista `get_goal` generada por el host o devolver en el error `stale_goal_revision` un `details` estructurado `{ goal_id, revision }` además del texto actual; no aceptar revisiones obsoletas silenciosamente.
   - Contar `stale_goal_revision`/fallos de verificación en un contador específico de finalización, sin resetearlo por herramientas exitosas no relacionadas.
3. **Reintentos acotados.**
   - Introducir topes explícitos y separados de intentos de finalización fallidos (por ejemplo 3) y de fallos consecutivos del verificador, independientes del progreso general de herramientas y del `maxGoalRounds` global (100).
   - Al agotarse, escribir un stop con código propio (`verification_exhausted`/`stale_reference_loop`), desarmar y no iniciar más rondas automáticas.
4. **Detención ante errores irrecuperables.**
   - Clasificar errores del verificador en `goal.ts`: overflow/contexto (`context_length_exceeded`), configuración/modelo inválido, auth y error de proveedor no transitorio son irrecoverables para la finalización; transitorios (red/rate limit) tienen reintento acotado.
   - En irrecoverable, ejecutar `stopGoal` en el mismo commit lógico con `phase: blocked` y `lastStop.code` específico (`context_exhausted`, `verification_error`), detener hijos/ronda en curso y evitar la siguiente ronda; exigir compactación/reanudación manual explícita.
   - No usar el error de herramienta genérico como único mecanismo de contención.
5. **Finalización manual segura.**
   - Añadir una acción explícita de usuario (UI y comando, p. ej. `/goal stop` o “Finalizar manualmente” con confirmación) que registre un stop inequívoco (`manual_stopped`/`manual_completed`) con revisión esperada, idempotente, sin invocar al verificador ni borrar el historial; debe desarmar, detener la ronda/hijos y quedar rotulada como decisión humana, no como verificación automática superada.
   - Exponer la acción cuando el objetivo esté `blocked` por error irrecuperable y mostrar `lastStop`/motivo en el panel; mantener “clear” como borrado separado.
6. **Pruebas de aceptación propuestas:** no-op de complete repetido; carrera pre-admisión con `get_goal`; revisión obsoleta repetida con y sin herramienta de progreso; verificador con `context_length_exceeded` que detiene el objetivo en el primer ciclo; límite de intentos; finalización manual idempotente y sin verificación; panel con acciones correctas por fase/stop.

## 3. CS-WORK-002 — instrucciones obsoletas tras autorización actualizada

### 3.1 Hechos confirmados

1. **Una autorización nueva como mensaje ordinario no sustituye el objetivo persistente activo.** Sonda `an ordinary user authorization does not replace an active persistent goal objective`: con un objetivo `old instructions` armado, un mensaje del usuario `Updated authorization: follow the new plan instead` se acepta y queda en el historial, pero el `GoalSnapshot` vigente conserva `objective: 'old instructions'` y, tras el turno humano, el driver inicia otra ronda de objetivo bajo el objetivo antiguo. La UI/comando no tiene asociación automática entre un mensaje de usuario y `/goal edit`.
2. **`/goal edit` durante una ronda en curso no detiene esa ronda.** Sonda `an in-flight goal round is not stopped by /goal edit and the next round uses the new objective`: la edición actualiza el objetivo y la revisión, pero la llamada `hold` de la ronda en curso termina `isError: false` (la ronda no se abortó); la siguiente ronda ya usa `new authorization`. La prompt de la ronda en curso fue construida antes de la edición y puede seguir ejecutando instrucciones antiguas hasta terminar.
3. **El historial previo permanece en el contexto del modelo y puede provocar repetición.** Las instrucciones previas (mensajes de usuario, objetivos anteriores, resultados de herramientas y resúmenes de compactación) no se borran al actualizar la autorización. Que el modelo repita instrucciones antiguas es comportamiento posible del modelo; con `/goal edit` el motor siguiente ya entrega el objetivo nuevo, pero el modelo sigue viendo el texto viejo en el historial.
4. **No se reprodujo reaparición de un objetivo de otra rama/sesión.** `relations.test.ts` (15 passed) confirma que `readDurableGoalStatus` lee el objetivo completado de la rama nativa guardada y no lo proyecta a una rama hermana. `AgentSessionRuntimeService.refreshSessionGoal` y el manejo de `goal-status` validan `contextId`/rama antes de publicar la caché compartida (clave por `sessionId`).
5. **U02-01 elimina una vía real de reutilización/herencia de sesión, pero no es causa probada de CS-WORK-002.** El baseline podía heredar workspace al crear sesiones desde acciones de agente/global y podía borrar otras sesiones vacías al reutilizar una; U02-01 corrige eso. Ninguna sonda mostró que la reutilización de sesión reescribiera instrucciones de un objetivo persistente.
6. **Handoff y borradores no explican instrucciones obsoletas.** U02-02 sólo protege el borrador del composer en memoria del renderer; el handoff existente entre ventanas serializa un borrador, no instrucciones ni objetivos. No se halló ruta de handoff que recargue un objetivo viejo.

### 3.2 Distinción modelo vs software

- **Confirmado del software:** el objetivo persistente no se edita por un mensaje humano normal; `/goal edit` no interrumpe la ronda en curso; una revisión obsoleta puede hacer fallar la finalización y alimentar repetición de rondas; el historial antiguo se conserva.
- **No atribuible sin más al software:** que el modelo, viendo autorización nueva y objetivo antiguo, elija repetir literalmente instrucciones anteriores. Puede ser cumplimiento del prompt de objetivo persistente, arrastre de contexto o comportamiento del modelo. Sin transcripción del request/response ni del historial de revisiones del incidente no se puede fijar causa única.
- **Hipótesis a verificar si se reproduce:** si la autorización actualizada se envió como mensaje ordinario con un objetivo activo (mecanismo confirmado), o si se usó `/goal edit` durante una ronda larga (mecanismo confirmado), o si el modelo ignoró la actualización estando el objetivo correctamente actualizado.

### 3.3 Recomendación operativa (sin implementar sistema nuevo)

- Para cambiar el mandato de un objetivo activo, usar `/goal edit`/pausa/clear y, si la ronda en curso debe abandonarse, pausar/detener explícitamente; no asumir que un mensaje normal cancela el objetivo.
- Al reproducir, capturar el `GoalSnapshot` (objetivo/revisión/fase), el resultado de `get_goal`/`update_goal` y la última ronda antes de atribuir el fallo.

## 4. CS-WORK-003 — contaminación entre proyectos

### 4.1 Prueba sintética de dos proyectos

Fixture `probe-cs-work-003-projects.test.ts` (log `probe-cs-work-003-projects.log`):

- Dos directorios temporales independientes, `project-alpha` y `project-beta`, con `AGENTS.md` propios (`ALPHA_PROJECT_INSTRUCTIONS` / `BETA_PROJECT_INSTRUCTIONS`), archivos exclusivos y skills locales en `.agents/skills/alpha-skill` y `.agents/skills/beta-skill`.
- Un agente sintético con memoria (`SOUL.md`, `memory/FACT.md`), una skill de agente habilitada (`shared-skill`) y un `AGENTS.md` en la raíz Pi (`feature.agents.pi.root`).
- Se creó un placeholder vacío en `project-beta` y se pidió reutilizar/crear en `project-alpha`: el resultado fue una sesión nueva en `alpha`, sin reutilizar ni borrar el placeholder de `beta` (U02-01).

### 4.2 Resultados confirmados

1. **Aislamiento por workspace y sesión que sí funciona:** `cwd` de cada preview es el del workspace seleccionado; `project_context` de alpha contiene sólo `ALPHA_PROJECT_INSTRUCTIONS` y no las de beta (y viceversa); las skills locales de workspace de alpha sólo aparecen en alpha y las de beta en beta; la creación/reutilización de U02-01 no cruzó de workspace.
2. **Vector confirmado de contaminación global Pi:** un `AGENTS.md` en `feature.agents.pi.root` se cargó como `project_instructions` en el `project_context` de **ambos** proyectos (`GLOBAL_PI_ROOT_INSTRUCTIONS` apareció en alpha y beta). `durablePrompt.ts` llama a `pi.loadProjectContextFiles({ cwd, agentDir })` con `agentDir = feature.agents.pi.root`; por tanto un archivo de instrucciones de CHATSY/Cherry Studio en esa raíz compartida contamina el prompt de cualquier proyecto. Queda fuera de U02-01; no se modificó.
3. **Alcance agente compartido entre proyectos (confirmado):** `agent_identity` con `SHARED_AGENT_MEMORY_MARKER` se incluyó en ambos proyectos (`buildMemoriesContext(agentDataPath)` usa `agentDataPath` del agente, no del workspace); `SHARED_AGENT_SKILL_MARKER` de la skill habilitada del agente apareció en ambos (`listPiSessionSkillSources` usa `skillService.list({ agentId })` además de las skills locales del workspace).
4. **MCP y otros contextos:** por código, `buildAgentMcpServers` recorre `agent.mcps` y monta los servidores configurados en el agente para cualquier sesión; el workspace sólo determina `roots`/`workingDirectory` y herramientas locales (`agentMcpServers.ts`). Los MCP configurados en el agente o globales, las bases de conocimiento de alcance agente/selección de sesión y las instrucciones del agente no están aislados por proyecto. `plugin_context` se evalúa por `cwd` (`durablePrompt.ts`), pero en workspaces de sistema o agentes sellados se omite; no es un aislamiento global de plugins.
5. **Conclusión:** U02-01 no introduce contaminación entre proyectos en selección/reutilización de sesión, `cwd`, instrucciones del proyecto ni skills locales. **No se puede afirmar aislamiento completo** de prompts, memoria, skills, MCP ni conocimiento entre proyectos: hay vectores compartidos por diseño/alcance del agente y un vector corregible de instrucciones globales Pi.

### 4.3 Recomendaciones

- Para CS-WORK-003, tratar `feature.agents.pi.root/AGENTS.md` como no-proyecto (no cargarlo en `project_context` o etiquetarlo explícitamente como global y separarlo de las instrucciones del repositorio), y documentar que el workspace sólo aísla cwd/archivos/skills locales/roots MCP.
- Si en el futuro se requiere aislamiento de memoria/skills/MCP por proyecto, diseñar alcance explícito por proyecto/workspace; no se implementó en esta misión por estar fuera de alcance.
- Operativamente, evitar instrucciones de CHATSY/Cherry Studio en la raíz Pi compartida, en `SOUL.md`/memoria del agente o en skills/MCP de alcance agente cuando el mismo agente trabaje en otros repositorios.

## 5. Resumen de causas confirmadas frente a hipótesis

| Incidente | Confirmado en código/fixture | Hipótesis no confirmada |
|---|---|---|
| CS-WORK-001 | Revisión se incrementa por ronda y carrera pre-admisión; prompt de ronda sin revisión; rechazo de revisión obsoleta sin escritura; bucle hasta `maxGoalRounds` si hay herramientas exitosas; error de verificador (`context_length_exceeded`) devuelto como error de herramienta reintentable sin `stopGoal`; complete no idempotente para nueva call; panel sin finalización manual explícita. | Secuencia exacta del incidente; origen del `context_length_exceeded` (modelo principal vs verificador) y comportamiento end-to-end con proveedor real. |
| CS-WORK-002 | Mensaje humano no edita objetivo activo; `/goal edit` no detiene ronda en curso; historial previo persiste; rama/contexto de objetivo aislado por `contextId` (relations 15 passed); handoff no transporta instrucciones. | Si el caso concreto fue mensaje ordinario, edición durante ronda larga o simple repetición del modelo; no hay transcripción. |
| CS-WORK-003 | Workspace/cwd/AGENTS.md del proyecto/skills locales aislados y reutilización U02-01 sin cruce; `feature.agents.pi.root/AGENTS.md` se inyecta en todos los proyectos; memoria/skills/MCP de alcance agente compartidos. | Si el incidente real provino de la raíz Pi, de memoria/skill/MCP del agente, o de una sesión antigua antes de U02-01; no se usaron repositorios reales. |

## 6. Limitaciones de esta investigación

- Sin perfiles reales, sin Electron interactivo, sin llamadas a proveedores comerciales y sin acceso a logs/transcripts del incidente original.
- Las sondas de CS-WORK-001/002 usan el harness contract/fake del paquete Pi Durable; reproducen reglas de decisión y scheduling, no la totalidad del transporte nativo Pi/Electron.
- La sonda de CS-WORK-003 usa temporal dirs, preview real del prompt y servicios de workspace/skills; no levanta servidores MCP reales; la conclusión MCP se apoya en el código de montaje (`agent.mcps`).
- No se corrigieron runtime de objetivos, prompt, memoria, skills ni MCP; cualquier propuesta requiere autorización separada y pruebas de integración.
