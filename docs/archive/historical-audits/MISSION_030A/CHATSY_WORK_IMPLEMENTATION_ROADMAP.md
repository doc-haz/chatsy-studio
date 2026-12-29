# CHATSY WORK — ROADMAP DE IMPLEMENTACIÓN INCREMENTAL

**Misión:** 030-A · DIESEL
**Naturaleza:** propuesta; **no se implementó nada en esta misión**.
**Baseline:** CHATSY Studio 0.4.1, CS `105c48fb37`, base Cherry Studio 2.2.10 (`0621bfa4fa`).
**Regla de versiones:** esta hoja no asigna ni adelanta versiones, fechas de release ni cambios al roadmap aprobado. Los nombres W0–W5 son fases de ejecución propuestas, no versiones del producto.

## 1. Estrategia

Construir CHATSY WORK como evolución aditiva de la release conservadora 0.4.1:

1. **primero** demostrar la shell de proyecto y la entrada Work (W0–W1);
2. **después** hacer un workspace utilizable con archivos, edición, terminal y agente (W2);
3. **después** cerrar el ciclo de revisión Git/diff/snapshots (W3);
4. sólo entonces evaluar aportes de Locode (W4) y una eventual inferencia local administrada (W5).

El MVP es W1 + W2 + W3. W0 es gate de decisiones y línea base, no funcionalidad entregable. W4/W5 no deben retrasar el MVP ni convertirse en requisitos ocultos. No se reescribe CHATSY Studio.

## 2. Resumen de fases y dependencias

```mermaid
flowchart LR
  W0["W0\nDecisiones y línea base"] --> W1["W1\nShell Work y proyectos"]
  W1 --> W2["W2\nEditor · archivos · terminal · agente"]
  W2 --> W3["W3\nGit · cambios · revisión"]
  W3 --> W4["W4\nAportes selectivos Locode\n(post-MVP)"]
  W3 -. "ADR separado" .-> W5["W5\nInferencia local GGUF\n(opcional)"]
  W4 --> W6["Futuros\nDocs · investigación · diseño visual\n(no implementar)"]
  W5 --> W6
```

| Fase | Resultado | Depende de | ¿En MVP? |
|---|---|---|---|
| W0 | Decisiones de nombre/ruta, baseline reproducible, ADR de interfaces | — | Gate previo |
| W1 | Entrada Work, home de proyectos, sesión de agente operativa | W0 | Sí |
| W2 | Shell de trabajo editable, terminal, árbol y layout persistente | W1 | Sí |
| W3 | Cambios/diffs/Git/snapshots integrados en el proyecto | W2 | Sí |
| W4 | Edición robusta y verificación opcional inspiradas en Locode | W2/W3 | No; post-MVP |
| W5 | Runtime local GGUF/llama.cpp administrado, si se aprueba | ADR propio + W2/W3 | No; opcional posterior |
| W6 | Documentos, investigación y diseño visual | W4/W5 y diseño posterior | No |

## W0 — Decisiones, contrato y línea base

**Objetivo:** bajar el riesgo arquitectónico antes de editar interfaz.

**Dependencias:** ninguna. Es el primer gate.

**Reutilizado:** `AgentWorkspaceService`, `AgentSessionRuntimeService`, Workbench, plugin VCS, ProviderService/Vault; no se crea código de producto todavía.

**Decisiones de salida (obligatorias):**

- **D1: naming y navegación.** Recomendación: la entrada `agents` ya rotulada “Work” (`src/renderer/i18n/label.ts:208`) evoluciona a CHATSY WORK y se ordena en `ui.sidebar_shortcut` después de `assistants` (Chat). Si se exige un id/ruta nuevos, renombrar la entrada existente a “Agents” para eliminar la duplicidad. Documentar deep links, atajos y migración de orden sin sobrescribir preferencias del usuario.
- **D2: alcance del MVP.** W1–W3; W4–W6 fuera.
- **D3: runtime de agentes y proveedores.** Sólo los existentes; sin Locode AgentLoop/Providers ni brokers nuevos.
- **D4: estado de layout.** Se conserva la lógica de Workbench por sesión y se extiende a proyecto donde el producto lo requiera; es cache, no verdad de negocio.
- **D5: ruta de datos portable.** Todo dato durable nuevo, si surge, bajo DataApi/`application.getPath`; nunca `.locode`, `os.homedir()` ni AppData.

**Archivos/módulos a inspeccionar, no necesariamente tocar:** `CS:src/renderer/utils/sidebar.ts`, `src/renderer/i18n/label.ts`, `src/shared/data/preference/{preferenceTypes.ts,preferenceSchemas.ts}`, `src/renderer/pages/agents/AgentPage.tsx`, `AgentWorkbenchContext.tsx`, `plugins/vcs/src`, `src/main/core/paths/constants.ts`.

**Criterios de aceptación:**

- acta breve con D1–D5 y responsable de producto;
- árbol de dependencias y tests existentes identificados; baseline de build/typecheck y de rutas Chat/Work;
- inventario de componentes reutilizables y de los hotspots de merge;
- lista cerrada de cambios de archivos de W1 (sin tocar aún Locode).

**Pruebas / verificación:** build/typecheck de la línea base y smoke manual de Chat, Agent y Workbench; no se declara que el test suite completo de CHATSY haya sido ejecutado por esta auditoría (no lo fue).

**Rollback:** ninguno necesario: no hay cambio funcional; se descartan las decisiones si no hay consenso.

## W1 — Entrada Work, home de proyectos y sesión

**Objetivo:** que un usuario pueda abrir CHATSY WORK desde la sidebar, ver sus proyectos y abrir/reanudar una sesión de agente en el workspace elegido, sin tocar Chat.

**Depende de:** W0.

**Reutilizado:** registro de sidebar (`sidebar.ts`), `AgentWorkspaceService`/`agent_workspace`, resolución de sesiones de agente, `AgentPage`/pantalla de sesión existente.

**Trabajo propuesto:**

- alta aditiva de la app Work (ruta nueva `/app/work` o evolución de `/app/agents`, según D1), icono, label i18n en los catálogos correspondientes y defaults/migración de orden;
- `WorkHome` mínima: selector de carpeta, lista de workspaces recientes con su última sesión, abrir/reanudar; estados vacío/error;
- seleccionar un workspace y crear/recuperar la sesión con los servicios existentes; la shell inicial puede alojar el Agent Workbench ya existente sin duplicar su estado;
- feature flag/no exposición si la inicialización falla; Chat y Agent actuales intactos.

**Archivos y módulos potencialmente afectados:** `src/renderer/utils/sidebar.ts`; `src/renderer/i18n/label.ts` y catálogos; `src/shared/data/preference/preferenceTypes.ts`; `preferenceSchemas.ts` (regenerado con el generador del repo, no a mano); ruta nueva en `src/renderer/routes/app/` o adaptación de `agents.tsx`; nuevo grupo `src/renderer/pages/work/` con `WorkHome`/`WorkPage`; pruebas colocadas junto a los módulos anteriores. Main: sin nuevas tablas; sólo cambios aditivos si un read-model de resumen de workspaces lo requiere.

**Criterios de aceptación:**

- Work aparece exactamente una vez y en la posición acordada; usuarios existentes no pierden su orden/preferencias;
- abrir carpeta crea/reutiliza un `agent_workspace` existente; abrir una reciente reanuda su sesión;
- Chat sigue siendo accesible, conserva su ruta y no cambia su layout;
- no se crea otra base de proyectos ni se escriben credenciales;
- no hay dependencia de Node/Python global ni ruta nueva fuera del árbol portable.

**Pruebas necesarias:** unitarias de registro/rutas/etiquetas y serialización de preferencias; test de `AgentWorkspaceService` si se toca; UI de home (vacío, carpeta inválida, reciente, proyecto movido); E2E/Playwright de abrir Work → carpeta temporal → sesión y volver a Chat; regresión de shortcuts y de que `agents` sigue funcionando.

**Rollback:** feature flag que oculta la entrada/ruta nueva; no eliminar ni cambiar ids existentes; revertir la ruta y el label si se optó por nueva app. Sin migración destructiva.

## W2 — Shell Work: explorador, edición, terminal y agente

**Objetivo:** convertir el punto de entrada W1 en un ambiente de trabajo real sobre el mismo proyecto y la misma sesión.

**Depende de:** W1.

**Reutilizado:** `FileTree`, `ArtifactPane`, `FileEditor` (Pierre), `useFileEditSession`/`FileEditService`, `TerminalPane`/`TerminalService`, `AgentChat`/`AgentWorkbenchContext`, `useAgentChatRuntimeState`, `useWindowScopedPersistCache`.

**Trabajo propuesto:**

- `WorkShell` de página completa con explorador izquierdo, área central de editor/tabs y dock inferior/derecho para agente/terminal; composición con las piezas citadas, no un fork del Workbench;
- extraer de `AgentWorkbenchContext` sólo los adaptadores necesarios para que el dock pueda montarse en Work con una clave de proyecto/sesión explícita; preservar todas sus operaciones actuales;
- `FileEditor`/`ArtifactPane` como editor primario; CodeMirror donde ya esté; no añadir Monaco;
- abrir/guardar/cerrar con `FileEditSession`: aviso de cambios sucios, conflicto de versión, read-only/límites; escrituras siempre por main/leases;
- terminal ligada al cwd del proyecto a través de `TerminalService`; agente enlazado al mismo workspace; las aprobaciones son las existentes;
- layout y pestañas persistentes en cache por sesión/proyecto; no persistir contenido de archivos ni credenciales en localStorage;
- estados degradados: editor no disponible, archivo grande/binario, sin terminal, sin agente, carpeta inaccesible.

**Archivos/módulos potencialmente afectados:** nuevos `src/renderer/pages/work/{WorkPage,WorkShell,WorkEditorHost,...}.tsx` y hooks; `src/renderer/components/chat/panes/ArtifactPane.tsx` y `FileEditor.tsx` preferiblemente sin cambios o con props aditivas y tests; `useFileEditSession.ts`; `AgentRightPane`/`AgentWorkbenchContext.tsx` sólo si se abstrae el mount; `src/renderer/hooks/useWindowScopedPersistCache.ts`; `src/main/services/file/FileEditService.ts` no debe cambiar salvo necesidad justificada; `src/main/services/terminal/TerminalService.ts`; tipos en `src/shared/` si se crean contratos de layout/estado; schemas IpcApi sólo si una operación no existe.

**Criterios de aceptación:**

- un viaje completo: abrir proyecto → editar archivo → guardar → iniciar agente → ver actividad → cambiar de tab → reabrir Work conserva layout válido;
- cambio manual + agente sobre el mismo archivo: conflicto manejado por lease/hash, sin pérdida silenciosa;
- terminal nueva inicia en el cwd del proyecto y se cierra con su recurso; no quedan procesos huérfanos;
- Chat y Work pueden coexistir; abrir/cerrar Work no corrompe sesiones ni el Workbench de Agent;
- carga inicial sigue siendo aceptable: imports pesados lazy; sin nuevos procesos de larga duración;
- nada de `FileEditor`/workbench se copia a un árbol nuevo.

**Pruebas necesarias:** unitarias de componentes/hook de pestañas, restauración y conflicto; pruebas main de `FileEditService`/`TerminalService` ya existentes y nuevas si se extienden; integración UI con mocks unificados; E2E de edición/guardado/terminal/agente; pruebas negativas de archivo grande, binario, ruta inválida, proyecto movido y cierre/cancelación; prueba de que no se agrega consulta de credenciales al renderer.

**Rollback:** mantener Work detrás de flag; un fallo de W2 devuelve al shell W1 (sesión y home siguen disponibles) o a la entrada actual. Las props nuevas deben conservar defaults que mantengan Agent Workbench intacto. No migrar archivos ni sesiones para W2.

## W3 — Git, revisión de cambios y snapshots por turno

**Objetivo:** que el flujo del agente y la edición humana se revisen sobre el repositorio real, con operaciones explícitas y traceables.

**Depende de:** W2.

**Reutilizado:** todo `@cherrystudio/plugin-vcs` (UI, server, worktrees, snapshots); `DiffReviewPanel`/`StyledDiffView`; `AgentSession` timeline; confirmaciones y aprobaciones existentes.

**Trabajo propuesto:**

- activar/consumir el panel VCS en Work: status, working/staged/commits/turns, diff unificado/split;
- enlazar visualmente el turno del agente con su snapshot y sus archivos; acción “revisar cambios” desde el panel de sesión, sin duplicar el diff;
- acciones stage/unstage/discard/commit/push y branches/worktrees según los RPC existentes; confirmación explícita para discard/commit/push; no automatizar ninguna;
- mostrar el estado de repositorio ausente/no Git como estado normal (abrir plan, no secuestrar el proyecto);
- si el diseño pide undo de un turno, dejarlo como evaluación W4 con `CheckpointManager`/API de restauración; no introducirlo de contrabando en W3.

**Archivos/módulos potencialmente afectados:** `plugins/vcs/src/ui/{index.ts,GitDiffPanel.tsx,GitChangesSection.tsx,...}` y slots de Work; `src/renderer/pages/work/WorkShell`; `src/renderer/components/diff/*`; `src/renderer/components/chat/messages/tools/agent/AgentFileDiffView.tsx`; `src/main/services/plugins/registerBuiltinPlugins.ts` sólo lectura/registro ya existente. Preferir slots del plugin a modificarlo.

**Criterios de aceptación:**

- en un repo temporal, el panel muestra cambios reales; stage/commit/push funcionan en el repo correcto y no en otro;
- diff de turno corresponde al antes/después capturado; usuario puede revisar antes de confirmar;
- discard y operaciones destructivas piden confirmación y no son accesibles por acción automática del agente;
- repos sin Git se manejan sin error fatal; worktrees se muestran con el mismo contrato existente;
- no se reimplementa Git ni se copia `desktop/git.ts`.

**Pruebas necesarias:** tests existentes del plugin VCS y su UI; nuevas pruebas de integración del slot en Work; pruebas con repo temporal real para stage/unstage/diff/commit; seguridad de path/confirmación; dos workspaces simultáneos para asegurar que las acciones van al correcto; snapshot incompleto se muestra como parcial y no se interpreta como cambio completo.

**Rollback:** la shell W2 puede ocultar el panel VCS sin perder edición/agente. No se modifican datos del repo ni se lanzan migraciones; un fallo en el plugin se aísla por feature flag/estado de UI.

## W4 — Aportes selectivos de Locode (post-MVP)

**Objetivo:** mejorar calidad de tareas en proyectos con agentes internos/modelos pequeños, sin cambiar el runtime base.

**Depende de:** W2 y W3 estables; aprobación separada de alcance.

**Candidatos ordenados:**

1. **MultiStrategyEditEngine** — adaptar `LC:src/tools/edit-engine.ts` como servicio puro (dependencia `diff`). Debe integrarse detrás de la interfaz de edición CHATSY, respetar `FileEditService`, presupuesto de tamaño, encoding/CRLF y nunca sustituir el editor humano. Pruebas: exact, líneas numeradas, espacios, anchors, unified diff, fuzzy, ambiguo, fallo con closest match, CRLF, archivos grandes, límites.
2. **Verificación/diagnóstico acotado** — extraer detección de comandos y ejecución segura de `LC:src/agent/verifier.ts`/partes de `RepairCoordinator` sólo si un agente interno lo invoca con consentimiento. Debe usar terminal de CHATSY y no agregar un ejecutor fuera de los límites; tests de timeout, salida grande, fallo de lint, no ejecución automática.
3. **Undo por turno (si se pide)** — diseñar antes con snapshots VCS; si se adopta `CheckpointManager` de Locode, debe ser restauración limitada, confirmada, sin sobrescribir cambios humanos. No usar `/undo` del CLI como contrato.
4. **Telemetría de presupuesto de contexto** — adaptar únicamente si existe una necesidad no cubierta; la compactación seguirá siendo la de CHATSY.

**Archivos/módulos potencialmente afectados:** un paquete/vendor TypeScript con aviso MIT y manifiesto; adaptador de tool interno en `src/main/ai/...` donde ya viven las herramientas del agente (no un módulo paralelo al runtime); tests unitarios nuevos; `docs`/notices de terceros. Nunca `desktop/src-tauri`, `prepare-agent.mjs`, `desktop/agent.ts`.

**Criterios de aceptación:**

- cada módulo tiene propietario lógico, contrato de entrada/salida, procedencia (`octavia-23/locode@754a6daa…`), licencia y suite propia;
- el núcleo CHATSY sigue siendo el único runtime y provider de configuración;
- no cambia el comportamiento de ACP ni de la herramienta de edición existente sin flag;
- pruebas de regresión de Worker/Editor y de concurrencia con `FileEditService`.

**Rollback:** flags independientes por helper; retirar el módulo vendorizado no debe afectar Work basic. No hay cambio de datos de usuario.

## W5 — Runtime local GGUF / llama.cpp: iniciativa separada opcional

**Objetivo:** sólo si producto lo prioriza, ofrecer modelos locales administrados con la calidad de Locode. **No es necesario para CHATSY WORK MVP** y no debe presentarse como parte automática de él.

**Depende de:** ADR propio y W2/W3; no bloquea W4 ni la primera entrega.

**Reutilizado/adaptado:** `LlamaCppRuntime` y perfiles (`LC:src/runtime/manager.ts`, `src/runtime/profiles.ts`), GGUF (`desktop/gguf.ts`), estimación/autotune/fallback (`desktop/local.ts`), modelos descargables (`desktop/catalog.ts`) — todo con re-diseño de rutas y del ciclo de vida Electron.

**Requisitos previos propios:** decisión de producto sobre tamaño binario, licencia llama.cpp, licencia de modelos, GPU Vulkan/CUDA/CPU, actualización de binarios, seguridad de descarga/hash, fallback a endpoint OpenAI-compatible, Windows x64 primero. Debe vivir bajo `application.getPath`/carpeta de modelos configurable, no en AppData local de Tauri ni package principal universal. Cierre garantizado al salir (ciclo de vida/utility process), puerto loopback dinámico y sin exponer el servidor.

**Criterios de aceptación (si se aprueba):** arranque/parada de servidor local, cancelación y puertos, modelos ausentes/corruptos, falta de GPU/VRAM, cambio de PC/drive, medición de tamaño/rendimiento y pruebas de que el resto de providers no cambian. **Si no hay ADR:** no se implementa; CHATSY sigue usando Ollama/LM Studio/OpenAI-compatible existentes.

**Rollback:** función opt-in apagada por defecto; al desactivarla se conservan providers externos y datos de proyecto. Los modelos descargados se pueden borrar sin afectar chats.

## W6 — Superficies futuras (documentos, investigación, diseño visual)

**No se implementan en esta fase.** La arquitectura debe permitir que nuevas vistas consuman el mismo `agentWorkspaceId`, `AgentSessionRuntimeService`, providers/Vault y `FileEditService`/VCS. El mecanismo preferido es una página/panel plugin con un contrato explícito, no forks de la shell ni tablas de proyecto duplicadas. OpenDesign no tiene adapter nativo hoy; cualquier integración futura sería un plugin/MCP separado con su propio análisis, no un requisito oculto de Work.

## 3. MVP: criterios de aceptación integrados

Un MVP puede declararse candidato a revisión sólo si todo lo siguiente se demuestra con evidencia reproducible:

- entrada Work única, con la posición y nombre decididos, sin duplicar el Work actual;
- abrir/crear proyecto reutiliza `agent_workspace`; reabrir recupera sesión; Chat/Agent existentes no regresan;
- archivos se listan y editan con `FileEditor`/`ArtifactPane`; guardar respeta leases, versión y conflictos; no se añade Monaco ni un segundo editor;
- terminal y agente usan workspace correcto; aprobaciones existentes se respetan; no se añade un segundo runner;
- cambios de Git se ven y las acciones sensibles requieren usuario; snapshots por turno se muestran;
- no hay nueva credencial/config de providers; no se escriben API keys en workspace/localStorage; no se leen `.env` de Locode;
- ningún dato nuevo fuera de `application.getPath`/DataApi; carpeta portable movida se comporta según lo definido;
- tests de regresión de Workbench, sidebar, sesiones y Chat pasan; E2E de los flujos principales pasa; prueba de rollback por flag documentada.

Si falla una condición de seguridad/portabilidad o de duplicación de motores, **se detiene la fase** y se resuelve antes de ampliar alcance; no se compensa con más funcionalidades.

## 4. Estrategia de pruebas (por nivel)

| Nivel | Qué debe cubrir |
|---|---|
| Unitario renderer | resolución sidebar/ruta, preferencias/orden, estado de layout, pickers de proyecto, etiquetas i18n, visibilidad del flag |
| Unitario/main | contratos de workspace y sesión, `FileEditService` (lease/conflicto/hash), adaptador de terminal, path resolution portable, gate/rollback |
| Integración | WorkShell + servicios con mocks unificados; plugin VCS en workspace temporal; sesión de agente y aprobaciones; no dobles implementaciones |
| E2E/Playwright | abrir Work, proyecto temporal, editar/guardar, agente que propone cambio, aprobar/rechazar, diff, terminal, acciones Git sólo sobre repo temporal; Chat side-by-side |
| Portabilidad | ejecución desde árbol/letra distinta, proyecto interno reabierto, externo ausente avisado, no rutas nuevas fuera del árbol; prueba manual en segunda PC antes de declarar |
| Regresión | suites de Workbench/Agent/ACP/VCS ya existentes; ninguna prueba histórica se debilita; nuevos tests con fallo reproducible primero |
| Licencia/procedencia | manifiesto de archivo/commit/licencia para cada incorporación Locode; revisión de que no se importa Tauri/Rust/sidecar/credenciales |

## 5. Integración upstream y control de deriva

- **Base explícita:** CS `105c48fb37`, con base Cherry `0621bfa4fa` (`upstream-v2.2.10`). No usar el tag viejo `v0.4.1` de Cherry (2024) como identidad de CHATSY 0.4.1; la versión de producto está en `package.json` y rama.
- **Cambios aditivos pequeños:** primero plugins/slots/componentes existentes; si un cambio central es inevitable (`sidebar.ts`, preferencias), mantenerlo pequeño, cubierto por tests y con nota de upstream.
- **No forkear** `AgentWorkbenchContext`, `AgentPage` ni el plugin VCS completos. Si se necesita una abstracción, extraerla con PR mínimo y compatibilidad por defecto.
- **Conversaciones de actualización:** cada sincronización con Cherry/CHATSY debe revisar conflictos en sidebar, preferencias, Workbench, VCS y agentes; las pruebas de este roadmap son el contrato de compatibilidad.
- **Locode pinneado:** cualquier módulo futuro se registra con commit `754a6daa…`, ruta original, licencia MIT y dueño; no se sincroniza automáticamente `main`. Un upgrade de Locode es una revisión nueva, no un merge silencioso.
- **Sin reintroducir la línea de endurecimiento descartada:** la release conservadora 0.4.1 manda; las nuevas funciones no agregan brokers, sandboxes ni subsistemas de seguridad sin necesidad y aprobación explícita.

## 6. Rollback y feature flags

- Toda la shell nueva debe poder ocultarse por feature flag, dejando las entradas actuales operando. W1 puede permanecer oculta; W2 puede volver a W1; W3 puede ocultar su panel.
- No se modifica destructivamente `agent_workspace`, sesiones, chats ni preferencias ajenas. Cualquier migración nueva será aditiva, reversible y probada con datos poblados.
- No hay auto-commit/auto-push/auto-discard ni auto-borrado de ramas/worktrees; las operaciones peligrosas conservan confirmación y acción del usuario.
- Si hay que retirar el flag, el fallback es la UI actual de Agent/Workbench; no se pierde el historial porque la verdad sigue en los servicios CHATSY existentes.
- Un cambio de path o layout se guarda como estado descartable; ante error, se recalcula desde el registro durable `agent_workspace`/sesiones.
- Los helpers de W4 se aíslan en adaptadores y flags propios, de modo que retirarlos no afecte Work básico. W5 se mantiene opt-in.

## 7. Fuera de esta misión

No se modificó código, no se creó una rama, no se hicieron commits/push, no se instalaron agentes ni herramientas globales, no se usaron credenciales personales y no se alteró el roadmap/versiones aprobadas. Este documento sólo propone secuencia y criterios para una autorización futura.
