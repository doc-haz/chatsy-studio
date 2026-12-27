# CS-DEV-002B — UPSTREAM ADAPTATION

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-26<br>
**Alcance:** adaptación selectiva U02-03…U02-07 y evaluación de U06-01 desde Cherry Studio v2.2.12 sobre el baseline `b9df86019ce8eb82edf9a3b49a1ef4f7c947a31d`. Sin merge del árbol upstream, sin actualizar dependencias/lockfile, sin notas/documentación upstream no solicitada, sin CherryIN/Cherry Cloud/Flash/LoCode, sin versión de producto ni push.

## 1. Referencia y método

- Upstream evaluado: Cherry Studio `v2.2.12 = 947ccd131c09475d56b60d5c42ef23fd3d114d59`; matriz selectiva de `docs/agent-reports/diesel/CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` y propuesta P02.
- Baseline CHATSY: `b9df86019ce8eb82edf9a3b49a1ef4f7c947a31d` (`docs(chatsy): record CS-DEV-002A session integrity delivery`, versión 0.4.1).
- Worktree: `C:\Azuara\Chatsy Studio-DEV-EXTRA-P02B`, rama `feature/cs-dev-002b-work-runtime-resilience`.
- Diffs upstream conservados en `.context/verification/cs-dev-002b/upstream-u02-03-*.diff`, `upstream-u02-04-*.diff`, `upstream-u02-05-*.diff`, `upstream-u02-06-*.diff`, `upstream-u02-07-*.diff` y `upstream-u06-01-c1b4abd.diff`.
- Criterio: aplicar sólo comportamiento comprobable y compatible con la estructura CHATSY; adaptar tests/mocks del baseline cuando faltaba infraestructura equivalente; no importar notas `.agents/notes`, documentación ni cambios de dependencias upstream; separar commits funcionales.

## 2. Matriz de adaptación

| Unidad | Commit(s) upstream | Clase | Commit CHATSY | Resultado y adaptación |
|---|---|---|---|---|
| **U02-03** compactación, proyección y fallos | `60f19b5a4ad958f272601de3de62a8ae7103e46e`, `7547c37bd3be0abc5b18e602ae987620157da633`, `b9c4f8068be4c4b65a5e75f2e1484e110acd6efc`, `5a9c67eef391dc4512899f446707a6e420c8efd6`, `2f3970923f71392e3b57e4aa2961b3df455d640b` | **ADAPT** | `61b1e1dec3c6decfcf1287ed9bf1bbaaa03fbd63` | Aplicado en orden. Se excluyeron `docs/*` y se adaptó `src/renderer/i18n/locales/en-us.json` añadiendo manualmente las claves nuevas y su paridad es-MX/es-ES. `5a9c67e` se aplicó excluyendo `packages/agent-runtime-pi-durable/src/content.ts`; se añadieron los imports/tipos `AssistantEntry`, `ToolResultEntry`, `UserEntry` y `ENTRY_KINDS`, y se adaptó `entry()` a `isProjectedEntry` (entradas visibles + `cherry.user-input` + `ENTRY_KINDS.subagentMessage`). Se completó el mock local de `electron` en `settingsBuilder.test.ts` (`getPath`, `isPackaged`, `setAppLogsPath`) para poder ejecutar la suite main. Se reconstruyó el paquete Pi Durable. |
| **U02-04a** recuperación Pi Durable | `66236613a87b1764d2a5d9ed9fbb92193721c738` | **ADAPT** | `4d65032187222ef254114290828499fecd3c26b2` | Aplicado sin notas/docs/README upstream. Se retiró import `InboxDoc` sin uso y se reconstruyó el paquete. Pruebas de followups y recuperación nativa en verde. |
| **U02-04b** autenticación local | `0b3966abe4576fa330cd3ad94b067b36cab58433` | **ADAPT** | `3d432695cd4c140d7a29826cd27fa2e1a1913be4`, `0d508505a264be2b91ebd6faa3230a2cc9c553d3` | Aplicado con `LocalAgentAuthService.test.ts` adaptado al mock electrón local; `LocalConnection.auth.test.ts` ajustado a las firmas de mocks del baseline (`getLocalModel`, `getBinding`) para typecheck; se mantuvieron las pruebas de autenticación focalizadas. |
| **U02-05a** MCP sesión HTTP caducada | `ae23b5ba71271130d4ceb2f8a3f3ce3c54e4fb42` | **ADAPT** | `1da0ff12e1afa7789579f473c7893fa6e516ab92` | Aplicado; se completó el mock de `electron` en `ExternalMcpConnection.test.ts` para que el test corriera con el harness local. |
| **U02-05b** suscripciones MCP | `0d2e364d19ba5e49ebbe01648cbf0056611428b4` | **ADAPT** | `9de3e7ecc331465179a2ce5c49db2b2c86fa8fdf` | `SessionMcpConnectorsSection` adaptado a `useIsActiveTab` del baseline al no existir `KeepAliveActivity`/`ActivityLifecycleContext`; `SessionMcpActivityKeepAlive.test.tsx` adaptado con mock de `useIsActiveTab`; el resto del parche se aplicó limpio. |
| **U02-06** estados de ejecución y actividad de fondo | `7fb585d6d7b4fb0c5efa07ff92b567bbbecdee43` | **ADAPT** | `6e16ee96634f76cd25ac7bd7238995105bfc2c1d`, `2aa845fa361f20a192f0797c3255fe27a8ba77ab` | Aplicado excluyendo `.agents/*` y el hunk de `ScheduledTasksPage.test.tsx` (helper `openBoundSession` inexistente en el baseline; cambio sólo de test). Se completó la clave `agent.session.group.status.idle` en el catálogo es-MX, que el parche upstream no incluía por ser CHATSY-específico. |
| **U02-07** limpiar conversación frente a stream | `277b8e0d27a4ecb2ceb07dad2517a859f0084eb8` | **ADOPT** | `ebefeee9385ab0f8ea7ff6c026aa345febeb69cb` | Aplicado limpio; nueva prueba SQLite de limpieza concurrente en verde. |
| **U06-01** clasificador local de auto-mode | `c1b4abd0caf00290dc84203c32f57ddfbd27ab5a` | **DEFER** | — | Evaluado al final. `git apply --check` falla en `src/main/ai/AiService.ts:220` y `src/main/features/apiGateway/prepareGatewayMessage.ts:282` (`u06-01-apply-check.log`). El diff tiene 21 archivos, +1610/−42, e incluye nuevo `claudeAutoModeClassifier.ts`, `utils/autoModeClassifier.ts`, rutas gateway, warmup, binding, retry y pruebas aimock; el baseline declara `@anthropic-ai/claude-agent-sdk: 0.3.350` con `patches/@anthropic-ai__claude-agent-sdk@0.3.350.patch`, mientras el alcance upstream requiere conciliar `0.3.355` y el parche regenerado. No se actualizaron dependencias/lockfile ni se trasladó un parche de seguridad/auto-mode sin esa conciliación. |
| **U02-08** ocultar avisos/cierre de terminal | `0e1add1dce15106b39f8d33c7b47e635b38bee03` | **REJECT / fuera de alcance** | — | No incorporado; la evaluación selectiva ya lo rechazó por ocultar el problema y retirar la vía de reintento. No se tocó la UI de limpieza de terminal. |

## 3. Verificación por unidad (evidencia local)

| Unidad | Pruebas focalizadas y resultado | Log |
|---|---|---|
| U02-03 | Pi Durable `projection.test.ts` + `runtime.test.ts`: `82 passed`; Claude Code `projection/archive/runtime/contextUsage`: `63 passed`; main focalizado: `386 passed` (4 archivos, antes de completar mock `settingsBuilder`) y `settingsBuilder`: `194 passed | 1 skipped`; renderer: `346 passed` | `test-u02-03-pi-durable-pkg.log`, `test-u02-03-claude-code-pkg.log`, `test-u02-03-main.log`, `test-u02-03-settingsbuilder.log`, `test-u02-03-renderer.log` |
| U02-04a | `followups.test.ts`: `8 passed`; recuperación nativa focalizada: `3 passed` | `test-u02-04a-followups.log`, `test-u02-04a-native.log` |
| U02-04b | `LocalAgentLogin.test.tsx`: `39 passed`; `LocalConnection.auth.test.ts`: `3 passed` (incluido en `final-main-tests.log`); `LocalAgentAuthService.test.ts`: `31 passed`, 1 fallo de timers preexistente pasa en aislamiento; prueba nueva focalizada pasa | `test-u02-04b-renderer.log`, `test-u02-04b-authservice.log`, `test-u02-04b-authservice-timer-alone.log`, `test-u02-04b-authservice-newtest.log` |
| U02-05a | `McpRuntimeService` + `ExternalMcpConnection`: `158 passed` | `test-u02-05a-mcp.log` |
| U02-05b | Pruebas renderer focalizadas de suscripciones/keep-alive: `5 passed` | `test-u02-05b-mcp-renderer.log` |
| U02-06 | Renderer focalizado: `480 passed`; main focalizado: `546 passed`, `1 skipped`, 3 fallos preexistentes de entorno en `connections.test.ts` (no atribuidos) | `test-u02-06-renderer.log`, `test-u02-06-main.log` |
| U02-07 | Prueba SQLite de limpieza concurrente: `3 passed` | `test-u02-07-clear-stream.log` |
| U06-01 | No aplicado; `git apply --check` falló en `AiService.ts` y `prepareGatewayMessage.ts`; sin cambios de dependencias | `u06-01-apply-check.log` |

Los fallos preexistentes de `durablePromptPreview` (2 aserciones de entorno/branding), `connections.test.ts` (3 de entorno) y el fallo de timers de `LocalAgentAuthService` ya estaban documentados en CS-DEV-002A y no se atribuyen a estas adaptaciones.

## 4. Cambios propios fuera de upstream

- **CS-WORK-001/002/003** están implementados en commits separados (`6e2ca4a36a847f1dbfc8d8a73cdfad9f5dfbd414`, `5f78043064311d3a09bdd49f93a34dda413c7a16`, `c4a5b9e48ece51edc5f6233f34395c30acca8721`) y documentados en `CS-DEV-002B_WORK_RUNTIME_RESILIENCE.md`; no proceden de un commit upstream y no alegan equivalencia con el árbol v2.2.12.
- La paridad de locales (`2aa845fa36`, `1d67d0f3f8`) y el tipado de mocks de `LocalConnection.auth.test.ts` (`0d508505a2`) son ajustes de integración/portabilidad locales.
- No se modificaron `package.json`, `pnpm-lock.yaml`, SDKs, parches de dependencias ni manifiestos de versión. No se añadieron APIs comerciales ni se consumió CherryIN/Cherry Cloud/Flash/LoCode.

## 5. Conclusión

U02-03, U02-04, U02-05, U02-06 y U02-07 quedan adaptados y probados focalmente en este baseline; U06-01 queda diferido con justificación de conflicto y desajuste de SDK/parche; U02-08 queda fuera de alcance. La adaptación es selectiva y reversible por unidad. **APPROVED WITH LIMITATIONS** para la entrega local; U06-01 requiere una unidad posterior con conciliación explícita de SDK/parche y validación de auto-mode antes de incorporarse.
