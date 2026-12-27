# CS-DEV-002B — WORK RUNTIME RESILIENCE

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-26<br>
**Estado:** implementación local completada; sin push, merge, release ni asignación de versión<br>
**DICTAMEN:** **APPROVED WITH LIMITATIONS**

Se adaptaron selectivamente U02-03…U02-07 desde Cherry Studio v2.2.12 y se implementaron correcciones propias para **CS-WORK-001**, **CS-WORK-002** y el vector confirmado de **CS-WORK-003** sobre el baseline de integración `b9df86019ce8eb82edf9a3b49a1ef4f7c947a31d`. La aprobación cubre la implementación local, las pruebas focalizadas y la evidencia adjunta; no declara aislamiento total de memoria/skills/MCP de alcance agente, no incorpora U06-01 y no sustituye validación interactiva Electron ni llamadas reales a proveedores.

## 1. Entorno y trazabilidad

| Elemento | Verificación |
|---|---|
| Repositorio y remotos | `C:\Azuara\Chatsy Studio`; `origin=https://github.com/doc-haz/chatsy-studio.git`; `upstream=https://github.com/CherryHQ/cherry-studio.git`. |
| Worktree de trabajo | `C:\Azuara\Chatsy Studio-DEV-EXTRA-P02B`; ruta y rama nuevas verificadas ausentes antes de crearlo desde `C:\Azuara\Chatsy Studio-INTEGRATION`. |
| Rama | `feature/cs-dev-002b-work-runtime-resilience`; sin seguimiento remoto, push ni merge. |
| Baseline | `b9df86019ce8eb82edf9a3b49a1ef4f7c947a31d` (`docs(chatsy): record CS-DEV-002A session integrity delivery`, versión 0.4.1). No se usó `v0.4.1`, `v0.4.3`, `chatsy-development` ni el checkout activo como baseline. |
| Entorno local | Windows x64; Node `v26.15.1` y pnpm `12.6.0` locales. `pnpm install --frozen-lockfile --prefer-offline` en el worktree nuevo, sin instalación global y sin cambios en `package.json` ni `pnpm-lock.yaml` (`.context/verification/cs-dev-002b/pnpm-install.log`). |
| Hooks | `pre-commit` vía `prek`: Oxfmt, Oxlint y Bilingual pairing en verde en los commits de implementación. El hook formateó archivos y exigió reañadirlos antes de confirmar; no se omitió ningún hook. |
| Preservación | No se modificaron `C:\Azuara\Chatsy Studio`, `C:\Azuara\Chatsy Studio-DEV-EXTRA`, `C:\Azuara\Chatsy Studio-DEV-EXTRA-P02B` fuera de este alcance ni los demás worktrees. |
| Referencia upstream | Cherry Studio `v2.2.12 = 947ccd131c09475d56b60d5c42ef23fd3d114d59`; evaluación selectiva `U02-03…U02-07` y evaluación de `U06-01`. Sin notas/documentación upstream no solicitada ni actualización de dependencias. |
| Evidencia | `.context/verification/cs-dev-002b/` (ignorado por Git), con diffs upstream, logs de pruebas, compilaciones, hooks, metadatos y manifiesto SHA-256. |

### 1.1 Commits de implementación

El HEAD de la rama antes del commit documental es `0d508505a264be2b91ebd6faa3230a2cc9c553d3`. El commit documental es el HEAD final y su SHA, junto con el estado limpio del worktree, queda en `.context/verification/cs-dev-002b/final-state.txt`.

| Unidad | Commit CHATSY | Resumen |
|---|---|---|
| U02-07 | `ebefeee9385ab0f8ea7ff6c026aa345febeb69cb` | `abortAndClearTopic` drena stream/steer y limpia mensajes del topic sin carreras con la persistencia. |
| U02-04a | `4d65032187222ef254114290828499fecd3c26b2` | Recuperación de Pi Durable sin reconexiones repetidas e hijos archivados perezosos. |
| U02-04b | `3d432695cd4c140d7a29826cd27fa2e1a1913be4` | Invalidación de autenticación local por generación tras fallo de auth. |
| U02-05a | `1da0ff12e1afa7789579f473c7893fa6e516ab92` | Reinicialización acotada de sesiones MCP remotas ante probe 404. |
| U02-05b | `9de3e7ecc331465179a2ce5c49db2b2c86fa8fdf` | Actualización de suscripciones MCP al cambiar servidor y al reanudar pestaña. |
| U02-06 | `6e16ee96634f76cd25ac7bd7238995105bfc2c1d` | Estados `idle`/actividad de fondo diferenciados y steering que limpia indicadores previos. |
| U02-03 | `61b1e1dec3c6decfcf1287ed9bf1bbaaa03fbd63` | Presupuesto de compactación unificado, proyección y fallos observables. |
| CS-WORK-001 | `6e2ca4a36a847f1dbfc8d8a73cdfad9f5dfbd414` | Finalización idempotente, revisión en prompt con recuperación pre-admisión, error estructurado de revisión obsoleta, fallos acotados y bloqueo por verificador irrecuperable. |
| CS-WORK-001/002 | `5f78043064311d3a09bdd49f93a34dda413c7a16` | `/goal stop` y `/goal edit` seguros, pausa automática ante nueva entrada humana, controles distintos en panel y motivos de parada. |
| CS-WORK-003 | `c4a5b9e48ece51edc5f6233f34395c30acca8721` | `project_context` limitado al workspace y ascendencia; instrucciones del `feature.agents.pi.root` separadas como alcance global explícito. |
| Paridad de locales | `2aa845fa361f20a192f0797c3255fe27a8ba77ab`, `1d67d0f3f8a5c01f969b10084e5e5a64d875e9c3` | Clave `agent.session.group.status.idle` en es-MX y nuevas cadenas de controles/objetivo en los 19 catálogos del renderer. |
| Tipado de test | `0d508505a264be2b91ebd6faa3230a2cc9c553d3` | Firmas de mocks de `LocalConnection.auth.test.ts` compatibles con typecheck. |
| Documentación | Commit documental separado | Este informe, informe de adaptación upstream y manifiesto SHA-256. |

La lista completa de 160 archivos funcionales modificados hasta el HEAD de implementación está en `.context/verification/cs-dev-002b/files-changed.txt`; los commits completos, en `commits.txt`.

## 2. Adaptación upstream resumida

El detalle por unidad está en `docs/agent-reports/extra/CS-DEV-002B_UPSTREAM_ADAPTATION.md`.

| Unidad | Clasificación | Resultado |
|---|---|---|
| U02-03 | ADAPT | Aplicado en `61b1e1dec3` con adaptaciones en `content.ts`, claves i18n de `en-us`/es-MX/es-ES y mock `electron` de `settingsBuilder.test.ts`; pruebas focalizadas de compactación/proyección/contexto en verde. |
| U02-04 | ADAPT | Aplicado en `4d65032187` y `3d432695cd`; hooks/mocks locales ajustados; sin notas ni documentación upstream. |
| U02-05 | ADAPT | Aplicado en `1da0ff12e1` y `9de3e7ecc3`; la sección MCP usa `useIsActiveTab` del baseline en lugar de `KeepAliveActivity`/`ActivityLifecycleContext` inexistentes. |
| U02-06 | ADAPT | Aplicado en `6e16ee9663` excluyendo `.agents/*` y el hunk de `ScheduledTasksPage.test.tsx` cuyo helper no existe en el baseline; paridad es-MX completada en `2aa845fa36`. |
| U02-07 | ADOPT | Aplicado limpio en `ebefeee938`; prueba SQLite focalizada en verde. |
| U06-01 | DEFER | No aplicado: `git apply --check` falla en `AiService.ts:220` y `prepareGatewayMessage.ts:282`; el baseline usa SDK `0.3.350` y su parche `@anthropic-ai__claude-agent-sdk@0.3.350.patch`, mientras el alcance objetivo exige conciliar `0.3.355`/parche regenerado y 21 archivos/+1610 líneas sensibles de auto-mode. |
| U02-08 | REJECT / fuera de alcance | No se incorpora la retirada de avisos/controles de cierre de terminal; no corrige el fallo ni la vía de reintento. |

## 3. CS-WORK-001 — bucle de finalización de objetivo

### 3.1 Comportamiento implementado

- **Finalización idempotente:** un `update_goal(complete)` nuevo sobre un objetivo ya `complete` devuelve éxito no-op con la vista actual y `COMPLETE_INSTRUCTION`, sin invocar verificador ni escribir una nueva revisión. La repetición de la misma `call` sigue usando el memo/registro replay-safe.
- **Revisión vigente y carrera pre-admisión:** `renderRoundPrompt` incluye `goal_id` y la revisión posterior a la admisión de la ronda (`goal.revision + 1`), además de instrucción explícita de no reutilizar referencias de rondas anteriores. Si una llamada llega antes de que el driver confirme la admisión, `pendingRound` identifica únicamente la ronda del turno actual aún no admitida y `decideUpdateGoal` admite esa reserva de forma atómica antes de aplicar la acción; el borrador de verificación conserva la referencia normalizada para la fase 2. No se admiten rondas antiguas, ya admitidas, con turn-stop o de otro objetivo.
- **Error estructurado de revisión obsoleta:** el error mantiene el texto `Stale goal reference; current view: …` y añade `details` con `code: 'stale_goal_revision'`, `goal_id`, `revision`, `last_stop` si existe y `goalCompletionFailure`.
- **Reintentos acotados e independientes del progreso:** `MAX_COMPLETION_FAILURES = 3`; `completionFailureCount` deriva del historial los fallos consecutivos de `update_goal(complete)` (revisión obsoleta, verificación `not_met` o verificador transitoriamente no disponible). Las herramientas exitosas no relacionadas y las snapshots de admisión **no** reinician la racha; un mensaje humano, una edición, pausa o rearme sí. Al tercer fallo se escribe un stop `blocked` con `code: 'verification_exhausted'`, se desarma y no se inician más rondas automáticas; nunca se marca `complete` por agotar reintentos.
- **Verificador irrecuperable:** `classifyVerifierFailure` distingue errores de contexto (`context_length_exceeded`, límite de contexto/entrada) y errores duros de autenticación/modelo. Ante un fallo fatal, `decideVerifierFailure` escribe en el mismo commit lógico un `stopGoal` con `phase: 'blocked'`, `armed: false` y código específico (`context_exhausted` o `verification_error`), devuelve resultado de herramienta con `details.blocked=true`, no completa el objetivo y no deja pasar otra ronda automática. Los fallos transitorios usan el contador acotado anterior.
- **Finalización manual segura:** nuevo `/goal stop` y botón `Stop` en `AgentGoalPanel`. Registra `manual_stopped`, desarma el objetivo, detiene la ronda activa si existe, detiene hijos de fondo propiedad del objetivo como `stoppedBy: 'user'` y devuelve aviso informativo. Es idempotente para un nuevo `/goal stop` sobre un objetivo ya detenido manualmente. No invoca verificador, no marca `complete`, no borra historial ni resultados parciales. `/goal clear` sigue siendo una operación separada de retirada (tombstone).
- **Panel y motivos:** el panel muestra badge `Stopped` para `blocked/manual_stopped` y una línea de motivo para `manual_stopped`, `paused_by_human_input`, `context_exhausted`, `verification_error` y `verification_exhausted`, sin mezclar métricas internas.

### 3.2 Archivos principales

- `packages/agent-runtime-pi-durable/src/behavior/core/facts.ts`
- `packages/agent-runtime-pi-durable/src/behavior/core/goal/goalState.ts`
- `packages/agent-runtime-pi-durable/src/behavior/core/goal/goalHistory.ts`
- `packages/agent-runtime-pi-durable/src/behavior/core/goal/goalTools.ts`
- `packages/agent-runtime-pi-durable/src/behavior/core/decisions.ts`
- `packages/agent-runtime-pi-durable/src/behavior/core/driver/idle.ts`
- `packages/agent-runtime-pi-durable/src/behavior/core/goal/goalCommand.ts`
- `packages/agent-runtime-pi-durable/src/behavior/core/subagents/subagentDecisions.ts`
- `packages/agent-runtime-pi-durable/src/behavior/orchestration/tools/goal.ts`
- `src/renderer/components/composer/AgentGoalPanel.tsx`
- `src/renderer/components/composer/ComposerSurfaceRuntime.tsx`
- `packages/agent-runtime-pi-durable/tests/core/goal/*.test.ts`
- `packages/agent-runtime-pi-durable/tests/core/driver/idle.test.ts`
- `packages/agent-runtime-pi-durable/tests/orchestration/goalResilience.test.ts`
- `src/renderer/components/composer/__tests__/AgentGoalPanel.test.tsx`

### 3.3 Límites

La clasificación de errores del verificador es conservadora y se basa en el texto del error devuelto por el host; patrones de proveedores no cubiertos se tratan como transitorios y quedan acotados por el contador de tres intentos. No se ejecutó una prueba E2E Electron con un proveedor real que produzca `context_length_exceeded`; la reproducción es de comportamiento con el harness fake/contrato y pruebas unitarias. `manual_stopped` queda en fase `blocked` resumible explícitamente mediante `/goal resume` si hay capacidad; no equivale a verificación superada.

## 4. CS-WORK-002 — intervención humana durante objetivo activo

### 4.1 Comportamiento implementado

- **Controles distintos:** `/goal resume` continúa el mismo objetivo; `/goal edit <objetivo>` sustituye/modifica el objetivo; `/goal pause` detiene temporalmente; `/goal stop` cierra manualmente sin declarar completado; `/goal clear` retira el objetivo conservando el historial.
- **`/goal edit` interrumpe la ronda activa:** cuando la ronda ya fue admitida, el comando registra `turn-stop` (`cause: 'goal-command'`) y emite `stop-turn` con causa `goal-edit` antes de que el driver prepare la siguiente ronda con el nuevo objetivo. Si la edición alcanza una reserva aún no admitida, se conserva el mecanismo existente de retirada (`goal-withdraw`) para no duplicar paradas y mantener la garantía H2 de no abortar un turno humano posterior.
- **Nueva entrada humana:** `humanInputAfterGoal` detecta un mensaje de usuario posterior al último cambio significativo del objetivo (ignorando snapshots de solo conteos). Si el objetivo está activo, armado y ya inició al menos una ronda, el driver escribe `paused_by_human_input` con mensaje de revisión, desarma y no abre otra ronda bajo el objetivo anterior. El historial previo permanece intacto; el usuario decide explícitamente continuar, editar, detener o sustituir. No se introduce sistema nuevo de memoria/prompts.
- **UI:** botón `Stop` separado de `Clear` en el panel, con tooltip y motivo de pausa/parada; los textos se añadieron a los catálogos de locales (es-MX/es-ES con paridad comprobada).

### 4.2 Límites y decisión

El software no puede clasificar semánticamente si un mensaje libre es una mera corrección, una nueva autorización o una continuación. Por eso la regla conservadora es pausar el objetivo ya iniciado ante cualquier nueva entrada humana y exigir una acción explícita posterior. Un objetivo creado dentro del turno humano y sin rondas previas no se auto-pausa, preservando el flujo de creación; un objetivo pausado que se edita sigue pausado hasta `/goal resume`. Los mensajes/objetivos antiguos no se borran automáticamente y pueden seguir visibles en el contexto del modelo; esto es deliberado para no perder historial, pero no impide que el modelo los cite si el prompt no se lo impide.

## 5. CS-WORK-003 — contaminación entre proyectos

### 5.1 Comportamiento implementado

- `project_context` llama a `pi.loadProjectContextFiles({ cwd, agentDir: cwd })`, de modo que sólo carga instrucciones del workspace y sus ancestros; el `AGENTS.md` (o equivalente) de `feature.agents.pi.root` ya no se inyecta como `project_instructions` de cada proyecto.
- Las instrucciones legítimas de la raíz compartida de Pi se cargan en una sección separada y explícita `global_instructions`, etiquetada como globales y no específicas de repositorio. En agentes sellados (`sealed`) se omiten tanto `project_context` como `global_instructions`.
- Se mantienen sin cambios la memoria del agente (`agent_identity`), las skills habilitadas de alcance agente y los servidores MCP configurados en el agente. Las skills locales del workspace siguen aisladas por workspace.

### 5.2 Prueba de dos proyectos

`src/main/ai/runtime/piDurable/durablePrompt.projectIsolation.test.ts` reutiliza el escenario sintético de dos proyectos: comprueba que `project_context` de `project-alpha` contiene sólo `ALPHA_PROJECT_INSTRUCTIONS` y el de `project-beta` sólo `BETA_PROJECT_INSTRUCTIONS`; que ninguno contiene `GLOBAL_PI_ROOT_INSTRUCTIONS`; que ambos reciben la nueva sección `global_instructions` con el marcador global; que las skills locales no cruzan; y que memoria/skills de alcance agente siguen compartidas como límite conocido. Resultado: `1 passed` (`test-cs-work-003.log`).

### 5.3 Límites

La corrección cierra el vector confirmado de la raíz Pi. **No** se implementa aislamiento arquitectónico completo de memoria (`SOUL.md`, `USER.md`, `FACT.md`), skills de alcance agente ni MCP de alcance agente/proyecto: siguen siendo compartidos entre proyectos por diseño/alcance del agente. Si se requiere aislamiento total por proyecto, debe diseñarse una política de alcance explícita por workspace; queda documentado como pendiente y no se declara corregido.

## 6. Estado de incidentes

| Incidente | Estado | Alcance |
|---|---|---|
| **CS-WORK-001** | **Corregido** en runtime de objetivos/UI, con límites declarados | Finalización idempotente, revisión vigente con recuperación pre-admisión, error estructurado, reintentos acotados, bloqueo inmediato por contexto/verificador fatal, stop manual seguro y panel. Queda clasificación de errores por texto y validación E2E real pendiente. |
| **CS-WORK-002** | **Corregido para el mecanismo confirmado; límite semántico** | `/goal edit` ya no deja la ronda anterior corriendo; nueva entrada humana pausa explícitamente el objetivo ya iniciado; controles distinguen continuar/modificar/detener/eliminar; historial preservado. No se interpreta semánticamente lenguaje natural ni se borra contexto antiguo. |
| **CS-WORK-003** | **Corregido el vector confirmado; pendiente alcance agente compartido** | `project_context` ya no contamina con la raíz Pi y las instrucciones globales quedan etiquetadas aparte; memoria/skills/MCP de alcance agente permanecen compartidos y documentados. |

## 7. Validación ejecutada

No se repitieron suites completas ni la suite de 748 pruebas de DIESEL. Evidencia en `.context/verification/cs-dev-002b/`.

| Comprobación | Resultado | Evidencia |
|---|---|---|
| Pruebas focalizadas finales del paquete Pi Durable (15 archivos: objetivos, driver, subagentes, orquestación y fixtures) | `15 passed`, `175 passed` | `final-package-tests.log` |
| Pruebas CS-WORK-001/002 previas de cierre (12 archivos, incluyendo subagentes) | `121 passed` / `54 passed` | `test-cs-work-002-core.log`, `test-cs-work-002-subagents.log` |
| Prueba CS-WORK-003 de dos proyectos | `1 passed` | `test-cs-work-003.log` |
| Main focalizado final: `durablePromptPreview`, `durablePrompt.projectIsolation`, `LocalConnection.auth` | `21 passed`, `2 failed` preexistentes de `durablePromptPreview` (comparación Windows `C:/` vs `C:\` y branding `Cherry` vs `CHATSY`) | `final-main-tests.log` |
| Renderer panel de objetivo | `4 passed` | `final-renderer-panel-tests.log` |
| Renderer composer (controles y routing de `/goal`) | `3 passed`, `199 skipped` por filtro focalizado | `final-renderer-composer-tests.log` |
| Typecheck Node | exit `0` | `typecheck-node.log` |
| Typecheck Web | exit `0` | `typecheck-web.log` |
| Build de paquetes workspace necesarios (`agent-runtime`, `agent-runtime-claude-code`, `agent-runtime-pi-durable`) | exit `0` | `build-agent-runtime.log`, `build-agent-runtime-claude-code.log`, `build-package-final.log` |
| Build Electron-Vite focal (`node scripts/chatsy/run-electron-vite.mjs build`) | exit `0` | `electron-vite-build.log` |
| Oxfmt sobre archivos modificados | exit `0` (en lotes por longitud de línea de comandos) | `lint-format.log`, `lint-format-summary.log` |
| Oxlint `--deny-warnings` sobre TS/TSX modificados | exit `0` | `lint-format-summary.log` |
| `git diff --check` | exit `0` | `git-diff-check.log` |
| `node scripts/chatsy/check-es-mx-i18n.mjs` | exit `0` (renderer y main, es-MX/es-ES) | `i18n-check.log` |
| Docs checks | `docs:check-structure`, `docs:check-notes`, `docs:check-pairing`, `docs:check-terminology`, `docs:check-index`: exit `0`. `docs:check-links` y `docs:check-frontmatter` fallan en el baseline por 17 enlaces y 10 fuentes preexistentes a `.github/workflows/*` no presentes en este checkout, ajenos a los informes nuevos. | `docs-checks.log`, `docs-checks-detail.log` |
| Hooks de commits | Oxfmt/Oxlint/Bilingual pairing en verde tras reañadir archivos formateados | `commit-*.log` |

**Limitaciones de validación declaradas:** los 2 fallos de `durablePromptPreview` son preexistentes y ajenos a este cambio (ya documentados en CS-DEV-002A); `connections.test.ts` conserva 3 fallos de entorno preexistentes (no atribuidos a P02B) y `LocalAgentAuthService.test.ts` conserva un fallo de timers preexistente que pasa en aislamiento. No se ejecutaron pruebas interactivas Electron de dos ventanas, proveedores comerciales, MCP reales ni el runtime completo de modelos locales.

## 8. Riesgos, reversión y entregables

- **Riesgos:** cambio intencional de UX para `/goal stop` (bloquea y desarma sin completar) y pausa automática de objetivos ya iniciados ante nueva entrada humana; clientes que esperasen continuación silenciosa tras un mensaje humano deben ahora elegir `/goal resume` o `/goal edit`. El estado `global_instructions` amplía el prompt en agentes abiertos cuando existe archivo en la raíz Pi; los agentes sellados lo omiten. El clasificador de verificador por texto puede requerir ampliar patrones si aparecen errores reales de proveedores.
- **Reversión:** cada unidad funcional está separada en commits independientes (`commits.txt`). El commit documental debe revertirse primero si se revierte la entrega completa. No hay migraciones de datos, cambios de lockfile ni instalación global.
- **Entregables:** este informe, `docs/agent-reports/extra/CS-DEV-002B_UPSTREAM_ADAPTATION.md`, `docs/agent-reports/extra/CS-DEV-002B_SHA256SUMS.txt` y evidencia en `.context/verification/cs-dev-002b/`.

**APPROVED WITH LIMITATIONS:** U02-03…U02-07 y las correcciones CS-WORK-001/002/003 en su alcance confirmado están implementados, separados en commits, compilados y probados focalmente; U06-01 queda diferido, el alcance agente de memoria/skills/MCP no se aísla arquitectónicamente y persisten dos fallos preexistentes de `durablePromptPreview` junto a los fallos de entorno ya conocidos.
