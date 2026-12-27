# CS-DEV-002A — WORK SESSION INTEGRITY

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-26<br>
**Estado:** implementación local completada; sin push, merge, release ni asignación de versión<br>
**DICTAMEN:** **APPROVED WITH LIMITATIONS**

Se implementaron y validaron U02-01 (aislamiento de sesiones/workspaces) y U02-02 (protección de borradores). CS-WORK-001, CS-WORK-002 y CS-WORK-003 quedaron **investigados y con propuesta**, no corregidos. La aprobación es de la implementación focalizada y su evidencia local; no incluye corrección de los incidentes ni validación interactiva Electron/cross-window.

## 1. Entorno, baseline y trazabilidad

| Elemento | Verificación |
|---|---|
| Repositorio y remotos | `C:\Azuara\Chatsy Studio`; `origin=https://github.com/doc-haz/chatsy-studio.git`; `upstream=https://github.com/CherryHQ/cherry-studio.git`. |
| Worktree de trabajo | `C:\Azuara\Chatsy Studio-DEV-EXTRA`, creado nuevo; ruta y rama no existían antes (`PATH_ABSENT` / `BRANCH_ABSENT`). |
| Rama | `feature/cs-dev-002a-work-session-integrity`; sin seguimiento remoto, push ni merge. |
| Baseline obligatorio | `6b463ec0936af1edadd1b47dc9e0c106196e30f9` (`docs(chatsy): record CS-DEV-001 portable safety delivery`, versión 0.4.1). No se usó `v0.4.1`, `v0.4.3`, `chatsy-development` ni `v0.4.3` como baseline. |
| Commits de implementación | U02-01: `386f28471b420d2db817a2e40dc1962b60856b55`; U02-02: `7aab595cfd40d4f5b40cf3cb7d919ecd9cb5d9a7`. El commit documental es el HEAD de la rama al cierre; su SHA final y el estado del worktree quedan en `.context/verification/cs-dev-002a/final-state.txt` (evidencia ignorada por Git). |
| Referencia upstream | Cherry Studio `v2.2.12 = 947ccd131c09475d56b60d5c42ef23fd3d114d59`; se evaluaron y adaptaron selectivamente `d577897a693bd3957987be4b552f7e440cdef8dc`, `a9438e037a2b01a9539a34d8fa165181e54f8cb7` y `7dbea02fdbe4f203fe73b8bae726e223e00a91ba`. Sin merge completo ni notas/i18n upstream no solicitados. |
| Preservación de otros worktrees | No se modificaron `C:\Azuara\Chatsy Studio` (sus cambios preexistentes siguen intactos), `Chatsy Studio-DEV-DIESEL` ni `Chatsy Studio-INTEGRATION`. Sólo se leyó el Árbol de objetos Git y se registró el worktree nuevo. |
| Dependencias | Node `v26.15.1` y pnpm `12.6.0` locales ya instalados. `pnpm install --frozen-lockfile --prefer-offline` en el worktree nuevo: 2546 paquetes, 0 descargas, 1m49.6s; sin instalación global y sin cambios en `package.json` ni `pnpm-lock.yaml`. |
| Hooks de Git | El hook `post-checkout` se ejecutó al crear el worktree (from-ref inicial):`Fresh worktree or initial checkout, skipping pnpm install.` y no lanzó instalación. En ambos commits, `pre-commit` vía `prek` ejecutó Oxfmt, Oxlint y Bilingual pairing (staged content), todos en verde. No se dispararon hooks de merge/push. Los logs de commits están en `.context/verification/cs-dev-002a/commit-u02-01.log` y `commit-u02-02.log`. |
| Evidencia | `.context/verification/cs-dev-002a/` (ignorado por Git), con logs antes/después, diffs upstream/divergencias, sondas sintéticas y manifiesto SHA-256. |

## 2. Commits upstream evaluados y adaptación

| Unidad | Commit(s) upstream | Commit CHATSY | Resumen |
|---|---|---|---|
| U02-01 | `d577897a693bd3957987be4b552f7e440cdef8dc`, `a9438e037a2b01a9539a34d8fa165181e54f8cb7` | `386f28471b420d2db817a2e40dc1962b60856b55` | Reutiliza un único placeholder elegible sin borrar en cascada las demás sesiones, y elimina la herencia implícita de workspace recordado/visible en acciones globales o de agente. |
| U02-02 | `7dbea02fdbe4f203fe73b8bae726e223e00a91ba` | `7aab595cfd40d4f5b40cf3cb7d919ecd9cb5d9a7` | Revisiones monotónicas por sesión en memoria del renderer; el desmontaje tardío no pisa un borrador más nuevo. |
| Documentación | — | Commit documental separado | Este informe, informe de incidentes y manifiesto SHA-256. |

**Adaptaciones propias relevantes:**

- `src/main/data/services/AgentSessionService.ts`, `AgentSessionService.test.ts` y el test de `AgentLifecycleService.workspace.test.ts` coincidían con el padre upstream de `d577897…`; se aplicó la corrección de servicio y tests, añadiendo la regresión nueva junto a las pruebas de CS-DEV-001/DIESEL ya presentes en el baseline.
- `AgentPage.tsx`, `AgentChat.tsx`, `Sessions.tsx`, `types.ts`, `cacheSchemas.ts` y `AgentPage.test.tsx`/`Sessions.test.tsx` divergían del padre upstream de `a9438e0…` (estructura CHATSY ya adaptada: recursos de conversación, `closeSurface`, gestión de agentes, etc.). La adaptación se hizo manualmente conservando esa estructura y aplicando sólo el contrato de aislamiento de workspace. Los diffs de divergencia quedaron en `.context/verification/cs-dev-002a/divergence-*.diff`.
- `AgentComposer.tsx` y su test divergían del padre de `7dbea02…` por adaptaciones CHATSY ajenas (modo mínimo, avisos, controles); el parche de revisiones encajó en los puntos de borrador y se aplicó sin arrastrar notas `.agents/notes` ni i18n upstream. Se añadieron pruebas unitarias propias en `agentDraftCache.test.ts`.

## 3. U02-01 — aislamiento de sesiones y workspaces

### Reproducción previa

Con los tests de regresión ya añadidos y el código baseline sin tocar:

- **Main (2 archivos):** `7 failed | 179 passed | 1 skipped (187)`. Fallaban la preservación de sesiones no reutilizadas, pinned, binding de schedule y workspace al reutilizar un placeholder de sistema (`baseline-u02-01-main.log`).
- **Renderer (2 archivos):** `4 failed | 224 passed (228)`. Fallaban la no herencia de proyecto desde la sesión visible con el mismo agente, la ignorancia de `ui.agent.last_used_workspace_id` heredado, y la creación de sesiones desde grupo de agente y cabecera (heredaban `ws-c`/`ws-b`) (`baseline-u02-01-renderer.log`).

### Comportamiento implementado

1. **Main:** `reuseOrCreatePlaceholderWithImpact` selecciona un único candidato con `limit(1)`; elimina `reusableRows.slice(1)` y la llamada a `cascadeDeleteSessionRowsTx` en la reutilización. Devuelve `deletedDuplicateSessionIds: []` y `deliveryResults: []`; publica cambio `membership` si crea y `projection` si reutiliza, con `notifyReadModelChange([session.id], …)`. No hay borrado en cascada de sesiones, pinned, schedules, borradores o terminales desde esta ruta.
2. **Renderer — creación de sesión:** `resolveEmptySession(agentId, workspace)` usa `{ type: 'system' }` por defecto; las acciones globales, de agente, de cabecera sin proyecto y la selección de agente sin proyecto no heredan `lastUsedWorkspaceId` ni el workspace de la sesión visible. El composer pasa explícitamente el workspace de usuario activo (`activeUserWorkspaceId`) o sistema; el grupo de workspace de `Sessions` conserva el `workspaceId` explícito del proyecto; el grupo de agente ya no inyecta el workspace de una sesión vecina.
3. **Renderer — selección y proyecto:** se eliminó `getWorkspaceSourceFromSession`, `resolveCreateWorkspaceSource`, `rememberLastUsedSession`, el estado `ui.agent.last_used_workspace_id` (tipo y default en `cacheSchemas.ts`) y el canal `onVisibleWorkspaceChange`. El cambio de workspace en una sesión existente sigue pasando por `setSessionWorkspace` sin persistir un “último workspace” global. Cambiar de agente en una sesión vacía sigue conservando el workspace de la sesión (prueba `AgentChatWorkspaceIdentity` en verde).
4. **Compatibilidad DIESEL:** se conservaron íntegras las pruebas y contratos de reintento/lease de CS-DEV-001/CS-WORK-004 en `AgentLifecycleService.workspace.test.ts`; la regresión nueva de U02-01 convive con ellas y el archivo pasa completo. No se modificaron terminales, cleanup ni leases.

### Requisitos cubiertos

- Reutilizar únicamente sesiones vacías elegibles: filtro existente de agente/workspace/tipo/modelo/nombre vacío/sin mensajes no-root se mantiene.
- No eliminar conversaciones existentes ni hacer cascada de borradores/terminales/agendas/pinned: la ruta de reutilización ya no borra duplicados.
- Preservar workspace explícitamente seleccionado: acción de composer con workspace explícito y grupos de workspace lo mantienen; acción de agente/global usa sistema.
- Diferenciar workspace de sistema y de proyecto: `AGENT_WORKSPACE_TYPE.SYSTEM` vs `USER` en `resolveEmptySession`, `Sessions` y `AgentChat`.
- Evitar herencia accidental entre conversaciones/proyectos: sin `last_used_workspace_id`, sin fallback a `visibleSession` ni a sesión vecina de agente.
- Preservar sesiones y asociaciones existentes: prueba de pinned, paused schedule, workspaces y archivos de workspace; además la prueba sintética de dos proyectos y la prueba de cambio de proyecto en `AgentPage.test.tsx`.

### Resultado posterior

- Main focalizado: `186 passed | 1 skipped (187)` (`after-u02-01-main.log`).
- Renderer focalizado U02-01: `228 passed (228)` (`after-u02-01-renderer.log`).
- Grupo final renderer sesiones/workspaces (incluye `AgentPage`, `Sessions`, `AgentChatWorkspaceIdentity`, `AgentGoalPanel`): `239 passed (239)` (`final-renderer-sessions-workspaces.log`).

## 4. U02-02 — protección de borradores

### Reproducción previa

Con la prueba de dos composers montados y el test de handoff adaptado al baseline:

- `AgentComposer.test.tsx`: `2 failed | 200 passed (202)`. El fallo nuevo reprodujo el defecto: al desmontar el composer antiguo, el borrador volvía a `draft A` en lugar de conservar `draft B`. El otro fallo era el test preexistente de cuota, ajeno a este cambio (`baseline-u02-02-composer.log`).
- Se verificó el fallo de cuota contra el archivo de test **original** del baseline en copia temporal: falla igual (`1 failed | 200 skipped (201)`, `baseline-preexisting-quota-test.log`); la copia temporal se retiró.

### Comportamiento implementado

- Nuevo `AgentDraftRevisionManager.ts`: `Map<cacheKey, number>` con `current`/`advance`; singleton `agentDraftRevisionManager` en memoria del renderer.
- `agentDraftCache.ts`: `getAgentDraftCacheRevision`; `writeAgentDraftCache` devuelve la nueva revisión y avanza el contador; `writeAgentDraftCacheIfCurrent(cacheKey, draft, expectedRevision)` sólo escribe si la revisión actual es la esperada.
- `AgentComposer.tsx`:
  - `draftCacheRevisionRef` registra la revisión observada/escrita; se resincroniza al cambiar `draftCacheKey`.
  - Persistencia ordinaria, limpieza voluntaria (`clear`) y restauración de `restore-ordinary` actualizan la revisión al escribir.
  - `persistFinalDraft` (cleanup de desmontaje) usa `writeAgentDraftCacheIfCurrent` con la revisión esperada; si otro composer escribió una revisión posterior, no sobrescribe.
  - Handoff: el borrador fusionado se persiste **antes** de incrementar `handoffRevision`/remontar, eliminando el ref/effect pasivo que dejaba ventana al desmontaje tardío; se conserva la serialización/append explícita existente entre ventanas.

### Resultado posterior y limitaciones

- `agentDraftCache.test.ts` + `AgentComposer.test.tsx`: `209 passed`, `1 failed` que es exclusivamente el fallo preexistente de cuota ya reproducido en baseline (`final-renderer-drafts.log`). La prueba nueva de revisión monotónica y las de desmontaje tardío/handoff pasan.
- **Límite declarado:** las revisiones viven en memoria del renderer. Protegen composers montados en una misma ventana/renderer; **no** son protección entre ventanas independientes ni sobreviven a recarga. El handoff entre ventanas sigue usando el contrato explícito existente (serializar y añadir).
- La prueba se ejecuta en jsdom con mocks de superficie; no se ejecutó una prueba interactiva Electron de dos pestañas.

## 5. Incidentes CS-WORK-001 / 002 / 003

Se investigaron de forma focalizada y con sondas sintéticas; **no se modificó el runtime de objetivos ni se declaran corregidos**. El detalle de evidencia, causas confirmadas, hipótesis y propuestas está en `CS-DEV-002A_WORK_INCIDENTS.md`.

- **CS-WORK-001:** se reprodujo la cadena de revisiones obsoletas entre rondas, el bucle que puede prolongarse hasta `maxGoalRounds` cuando hay otras herramientas exitosas, y que `context_length_exceeded` del verificador se devuelve como error de herramienta genérico sin detener el objetivo. Se propone finalización idempotente, recuperación de revisión, cotas específicas de intentos/fallos, detención ante errores irrecuperables y finalización manual segura.
- **CS-WORK-002:** se confirmó que una autorización nueva enviada como mensaje ordinario no sustituye el objetivo persistente activo, y que `/goal edit` no detiene la ronda en curso aunque la siguiente use el objetivo nuevo; el historial conserva instrucciones previas y el modelo puede repetirlas. No se atribuye el incidente únicamente a un defecto de software ni se añadió memoria/sistema de prompts nuevo.
- **CS-WORK-003:** con dos proyectos sintéticos se validó que U02-01 mantiene separados workspace, cwd, instrucciones `AGENTS.md` del proyecto y skills locales, y que no reutiliza una sesión vacía de otro workspace. También se confirmó un vector real: un `AGENTS.md` en la raíz compartida `feature.agents.pi.root` se inyecta en el `project_context` de ambos proyectos; además memoria del agente, skills habilitadas del agente y servidores MCP configurados en el agente son de alcance agente, no de proyecto. Por tanto no se afirma aislamiento completo de prompts/memoria/MCP.

## 6. Validación ejecutada

Entorno: Windows x64, Node `v26.15.1`, pnpm `12.6.0`. Pruebas focalizadas con Vitest y fixtures sintéticos; sin APIs comerciales, perfiles reales ni repositorios del propietario. No se repitió la suite de 748 pruebas de DIESEL.

| Comprobación | Resultado | Evidencia |
|---|---|---|
| Main U02-01: `AgentSessionService.test.ts`, `AgentLifecycleService.workspace.test.ts` | Antes `7 failed`; después `186 passed \| 1 skipped (187)`. | `baseline-u02-01-main.log`, `after-u02-01-main.log` |
| Renderer U02-01: `AgentPage.test.tsx`, `Sessions.test.tsx` | Antes `4 failed`; después `228 passed`. | `baseline-u02-01-renderer.log`, `after-u02-01-renderer.log` |
| Renderer final sesiones/workspaces: `AgentPage`, `Sessions`, `AgentChatWorkspaceIdentity`, `AgentGoalPanel` | `4 archivos, 239 passed`. | `final-renderer-sessions-workspaces.log` |
| Renderer borradores: `agentDraftCache.test.ts`, `AgentComposer.test.tsx` | Antes `2 failed`; después `209 passed` y sólo el fallo preexistente de cuota (`1 failed`). | `baseline-u02-02-composer.log`, `after-u02-02-composer.log`, `baseline-preexisting-quota-test.log`, `final-renderer-drafts.log` |
| Main final sesiones/prompt: `AgentSessionService`, `AgentLifecycleService.workspace`, `durablePromptPreview` | `203 passed \| 1 skipped`, `2 failed` preexistentes ajenos al cambio (comparación `C:/` vs `C:\` en Windows y expectativa `Cherry` frente a branding CHATSY). | `final-main-sessions-prompt.log` |
| Sonda de rama de objetivos (`relations.test.ts`) | `15 passed (15)`. | `incident-relations-goal-branch.log` |
| Sondas sintéticas CS-WORK-001/002 y CS-WORK-003 | `5 passed` y `1 passed`; fuentes y logs conservados. | `probe-cs-work-001-002.test.ts/.log`, `probe-cs-work-003-projects.test.ts/.log` |
| Typecheck node | `pnpm typecheck:node` exit 0. | `typecheck-node.log` |
| Typecheck web | `pnpm typecheck:web` exit 0. | `typecheck-web.log` |
| Compilación focal Electron-Vite | `node scripts/chatsy/run-electron-vite.mjs build` exit 0 (main/preload/renderer). | `electron-vite-build.log` |
| Formato/lint de archivos cambiados | `oxfmt --check` exit 0 y `oxlint --deny-warnings` exit 0; hooks pre-commit también en verde. | `lint-format.log`, `commit-u02-*.log` |
| Integridad de diff | `git diff --check` sin errores; sin cambios en `package.json`, `pnpm-lock.yaml`, SDK ni manifiestos. | `git-metadata.txt`, commits |
| Documentación | `docs:check-structure`, `docs:check-notes`, `docs:check-pairing`, `docs:check-terminology`, `docs:check-index`: exit 0. | `docs-checks.log` |
| Limitación de entorno | `durablePromptPreview` tiene 2 aserciones preexistentes fallando en Windows/branding; no se corrigieron por estar fuera de alcance y no tocar runtime/prompt. | `final-main-sessions-prompt.log` |

## 7. Riesgos de integración y reversión

- **Solapamiento con DIESEL:** `src/main/ai/agents/__tests__/AgentLifecycleService.workspace.test.ts` es el único archivo coincidente con CS-DEV-001/CS-WORK-004. Se conservaron sus pruebas de reintento, single-flight y leases; pasan junto con la nueva regresión U02-01. No se encontró incompatibilidad de contrato. Otros archivos de renderer deben revisarse si la rama de integración incorpora cambios paralelos en `AgentPage`/`AgentComposer`.
- **Cambio funcional intencional:** las acciones globales, de agente y cabecera sin proyecto crean sesión en workspace de sistema; ya no recuerdan `ui.agent.last_used_workspace_id`. El workspace explícito de proyecto sigue pasando por composer y grupo de workspace. El valor persistido legado de ese key se ignora al no declararse en `cacheSchemas.ts`.
- **Contrato de retorno:** `reuseOrCreatePlaceholderWithImpact` ya no borra duplicados; `deletedDuplicateSessionIds` queda vacío y `deliveryResults` vacío. Consumidores que contaran con limpieza implícita deben borrar explícitamente si lo desean.
- **Borradores:** la protección es por renderer/ventana; no hay almacenamiento cross-window nuevo. El orden de revisiones se reinicia al recargar el renderer.
- **Reversión:** cada unidad es reversible de forma independiente con `git revert --no-edit 7aab595cfd40d4f5b40cf3cb7d919ecd9cb5d9a7` (U02-02) y `git revert --no-edit 386f28471b420d2db817a2e40dc1962b60856b55` (U02-01), y el commit documental primero si ya se integró. No hay migraciones, datos de usuario ni lockfiles que limpiar. No separar tests de producción de cada commit. El worktree queda limpio (sólo ignorados `.context`/`out`); puede descartarse si nunca se integra.

## 8. Entregables y veredicto

- `docs/agent-reports/extra/CS-DEV-002A_WORK_SESSION_INTEGRITY.md` (este informe).
- `docs/agent-reports/extra/CS-DEV-002A_WORK_INCIDENTS.md`.
- `docs/agent-reports/extra/CS-DEV-002A_SHA256SUMS.txt`.
- Evidencia en `.context/verification/cs-dev-002a/` (logs, diffs, sondas y metadatos).

**APPROVED WITH LIMITATIONS:** U02-01 y U02-02 están implementados, separados en commits y validados en foco; los incidentes CS-WORK-001/002/003 sólo quedan diagnosticados con propuesta (no corregidos), el test de cuota y dos aserciones preexistentes del baseline permanecen ajenos, y la protección de borradores es intra-renderer, no entre ventanas.
