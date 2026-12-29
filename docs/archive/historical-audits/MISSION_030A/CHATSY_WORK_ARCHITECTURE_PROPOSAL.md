# CHATSY WORK — PROPUESTA ARQUITECTÓNICA

**Misión:** 030-A · DIESEL
**Baseline:** CHATSY Studio 0.4.1 conservador (CS `105c48fb37`, base Cherry Studio 2.2.10)
**Baseline Locode:** `octavia-23/locode` `754a6daa79` (0.2.1 main, MIT)
**Estado:** propuesta de investigación; no implementada.

## 1. Decisión propuesta

**Alternativa D híbrida, con reutilización selectiva.** CHATSY WORK nace como una capacidad de CHATSY Studio 0.4.1:

- **superficie:** nueva shell de trabajo de página completa, accesible desde la barra lateral principal, construida sobre componentes de Cherry Agent Workbench;
- **ejecución:** los runtimes de agentes ya existentes de CHATSY (agente interno Pi/AiSdk, agentes ACP y Codex nativo);
- **archivos y cambios:** `FileEditService`, `FileEditor`/`ArtifactPane`, `TerminalService`, plugin VCS builtin y snapshots por turno;
- **modelos y credenciales:** `ProviderService`/`ModelService`, `CredentialVault` y gateway scoped de la release; no otro sistema de configuración;
- **Locode:** sólo módulos TypeScript seleccionados y posteriores al MVP (`MultiStrategyEditEngine`, verificación/repair, eventual undo de turno y, como iniciativa separada, runtime llama.cpp/GGUF). No se incorpora Tauri/Rust, sidecar Node, AgentLoop ni UI completa.

**Veredicto de la auditoría:** **SELECTIVE COMPONENT REUSE ONLY**. No se recomienda integrar Locode como producto, motor principal ni fork.

## 2. Punto de partida real: hay un Work y no es un IDE

La release CS ya tiene una entrada en la barra lateral cuyo label es **Work**:

- `src/renderer/utils/sidebar.ts:50-68`: `assistants` → `/app/chat`; `agents` → `/app/agents`.
- `src/renderer/i18n/label.ts:206-208`: `assistants: 'title.chat'`, `agents: 'title.work'`.
- El default de `ui.sidebar_shortcut` (`src/shared/data/preference/preferenceSchemas.ts:1231-1232`) pone `agents` antes de `assistants`; el default no cumple “Work debajo de Chat”.
- `/app/agents` abre `AgentPage`, que es una experiencia de conversación de agente con Cherry Agent Workbench en los paneles derecho/inferior (`src/renderer/pages/agents/AgentPage.tsx`; `components/AgentRightPane/AgentWorkbenchContext.tsx`).

El Workbench tiene `files`, `changes`, `browser`, `terminal`, `trace` (`agentWorkbenchModel.ts:6-16`), edición de archivos y persistencia de pestañas/layout por sesión. Es una base sólida, pero no es todavía un ambiente de proyecto con editor/terminal protagonistas y un agente que opere junto a ellos.

### 2.1 Decisión de naming y navegación (bloqueante W0)

**Recomendación preferida:** no crear un segundo “Work”. Convertir la entrada `agents` ya rotulada Work en el punto de entrada visual de CHATSY WORK; mantener su ruta `/app/agents` y sus deep links mientras la shell evoluciona, y colocar esa entrada debajo de Chat en el orden por defecto. Es la opción de menor ruptura para el usuario, los shortcuts y las sesiones existentes.

**Si el propietario exige literalmente un icono nuevo separado:** añadir `work` como app de sidebar y ruta `/app/work`, pero **renombrar la entrada `agents` actual a “Agents”** para evitar dos “Work”. La nueva shell reutiliza los mismos componentes y sesiones de agente; no es un segundo motor.

No debe implementarse un segundo Work homónimo ni cambiar el orden de los usuarios existentes por decreto: las preferencias de orden guardadas deben respetarse u ofrecerse como migración explícita.

## 3. Arquitectura objetivo

### 3.1 Componentes

```mermaid
flowchart LR
  subgraph R["Renderer — CHATSY WORK (React, Electron)"]
    SB["Sidebar main\nWork entry"]
    WH["WorkHome / project picker"]
    WS["WorkShell\nExplorer · Tabs · Agent · Terminal · Changes"]
    RE["Reutilizados: AGENT\nAgentPage / AgentChat / WorkbenchContext"]
    UE["Reutilizados: EDITOR\nFileTree · ArtifactPane · FileEditor · Pierre"]
    UT["Reutilizados: TERMINAL\nTerminalPane · TerminalCanvas"]
    UV["Reutilizados: VCS\nVCS plugin UI · DiffReviewPanel"]
  end

  subgraph M["Main — Electron"]
    AW["AgentWorkspaceService\n(proyecto durable)"]
    AR["AgentSessionRuntimeService\nPi Durable / AiSdk"]
    ACP["Runtimes ACP + Codex\n(paquetes existentes)"]
    FE["FileEditService\nleases + escritura condicional"]
    TS["TerminalService\nutility process"]
    VCS["@cherrystudio/plugin-vcs\nstatus/diff/stage/commit/worktree"]
    PS["ProviderService + ModelService"]
    CV["CredentialVault\nDEK solo en memoria"]
    AG["ApiGatewayService\nscoped credential existente"]
    PATH["application.getPath\nPORTABLE_PATHS"]
  end

  SB --> WH --> WS
  WS --> RE
  WS --> UE
  WS --> UT
  WS --> UV
  RE --> AR
  RE --> ACP
  WH --> AW
  WS --> FE
  UT --> TS
  UV --> VCS
  AR --> PS
  ACP --> AG
  ACP --> PS
  PS --> CV
  AW --> PATH
  WS --> PATH
```

### 3.2 Responsabilidades y fuentes de verdad

| Capa | Responsabilidad | Fuente de verdad / nota |
|---|---|---|
| Sidebar y router | Exponer Work, mantener Chat y apps actuales | `src/renderer/utils/sidebar.ts`, tablas de preferencias; cambio aditivo y reversible |
| `WorkHome` | Abrir/reanudar proyectos y sesiones; ver recientes | `AgentWorkspaceService` y sesiones de agente existentes; no otra lista de proyectos |
| `WorkShell` | Componer explorador, tabs de archivos, editor, terminal, diff y agente | Componentes y hooks de `AgentRightPane`/Workbench/File/terminal/VCS; no fork de la lógica de sesión |
| `AgentSessionRuntimeService` | Ejecutar agentes internos, turnos, delegaciones y recuperación | Ya existente; no se modifica el protocolo ni se crea un segundo loop |
| Runtimes ACP/Codex | Sesiones externas, permisos nativos, eventos y tools | Paquetes existentes; Work sólo los aloja |
| `AgentWorkspaceService` | Proyecto durable (id, nombre, path, icono, tipo, orden) | Ya existe en SQLite; Work lo presenta como “proyecto” |
| `FileEditService` | Leases, autorización de edición, snapshot base/hash y escritura atómica | Ya existente; ninguna ruta Work debe escribir por fuera |
| `TerminalService` | PTY aislada en utility process, cierre y eventos | Ya existente; el shell Work no lanza PTYs propios |
| Plugin VCS | Git, diffs, branches, worktrees, snapshots por turno | Builtin registrado; no copiar `desktop/git.ts` de Locode |
| Providers/Vault/gateway | Catálogo, selección de modelo y credenciales | Ya existente; sin `.env` de Locode, segundo catálogo ni broker nuevo en esta misión |
| `application.getPath` | Datos de app, preferencias, modelos, logs | Única vía de paths nuevos; portable en CHATSY DRIVE |

**No se requiere un nuevo servicio main para el MVP.** La propuesta es composición y, como máximo, un read-model ligero de resumen de proyectos/sesiones que delegue en los servicios actuales. Si un spike demuestra que hace falta metadato nuevo de localización de proyecto, debe ser aditivo, pequeño y con prueba de migración; no una tabla `work_project` duplicando `agent_workspace`.

## 4. Experiencia y layout

```text
┌──────────┬──────────────────────────────────────────────────────────────────────────────┐
│ Sidebar  │  CHATSY WORK · [Proyecto ▾]                         [Agente ▾] [Modelo ▾]     │
│          ├────────────┬───────────────────────────────────────────┬─────────────────────┤
│ Chat     │ EXPLORADOR │  Tabs: src/foo.ts ×  tests/foo.test.ts × │ AGENTE / SESIÓN     │
│ Work     │ ▾ src      │  [editar] [guardar] [split diff] ...      │ mensajes / tool calls│
│ ...      │   foo.ts   │  Editor de archivo actual                 │ aprobar / rechazar  │
│          │ ▾ tests    │  (FileEditor/Pierre; CodeMirror donde ya  │ actividad / trace   │
│          │            │   se usa)                                 │ [detener] [continuar]│
│          │            ├───────────────────────────────────────────┤                     │
│          │            │  TERMINAL / CAMBIOS / PROBLEMAS (tabs)    │                     │
│          │            │  Terminal del proyecto  |  Git diff       │                     │
└──────────┴────────────┴───────────────────────────────────────────┴─────────────────────┘
```

- La shell debe permitir colapsar/ensanchar explorador, editor y panel de agente; el layout se guarda como estado descartable por proyecto/sesión.
- Las vistas de archivo, cambios, terminal y agente se pueden acomodar con el dock existente, pero la experiencia principal deja de ser un chat con un panel accesorio: el proyecto y sus archivos son el contexto central.
- En móvil no se propone un IDE completo; en MVP, Work es escritorio.
- El historial de operaciones visible es la proyección de la timeline existente del agente, más snapshots/diffs VCS y resultados de terminal. No se crea un ledger paralelo.

## 5. Contratos y flujos

### 5.1 Abrir un proyecto

1. `WorkHome` pide seleccionar carpeta o elige un `agent_workspace` reciente.
2. Verifica que la ruta exista y sea utilizable mediante los servicios actuales; `AgentWorkspaceService.findOrCreateByPath` reutiliza el registro si corresponde.
3. Se asocia/recupera una sesión de agente para ese workspace con `AgentSessionRuntimeService`; abrir archivos no inicia un agente.
4. Se hidrata el WorkShell con el layout guardado y la lista de pestañas; si el proyecto es portable y cambió la raíz, se resuelve la ruta actual antes de abrir.

### 5.2 Editar, ejecutar y revisar

- Renderer solicita abrir archivo al servicio existente; `FileEditSession` obtiene snapshot y lease.
- Las ediciones manuales de Work y las herramientas del agente usan `FileEditService`; conflicto de versión/hash => aviso, no sobrescritura silenciosa.
- Terminal y tests se ejecutan a través de `TerminalService`/agentes existentes con cwd del proyecto; los comandos que un agente propone siguen las aprobaciones del runtime.
- El plugin VCS entrega status/diff; los snapshots de turno permiten revisar antes/después. `discard`, `commit` y `push` requieren acción explícita del usuario.
- La selección de modelo queda en la configuración de agente/sesión existente. Es el mismo catálogo de proveedores para Chat y Work.

### 5.3 Sesiones y contexto

- El hilo del agente, sus herramientas y aprobaciones viven en `AgentSessionRuntimeService`; cerrar Work no debe destruir la sesión. La recuperación es la ya implementada.
- “Contexto persistente por proyecto” en MVP = workspace durable + sesiones durables + instrucciones ya leídas por el prompt (`system.md`, `CLAUDE.md`, `AGENTS.md`) + estado de UI por sesión. No se importa `.locode/project-memory.json`.
- Post-MVP se puede añadir memoria estructurada de proyecto (hechos, comandos, decisiones) como dato de CHATSY indexado por `agentWorkspaceId`, con consentimiento y sin contaminar el repositorio. No es requisito de MVP.

### 5.4 Fronteras de seguridad y permisos

- No se crea un segundo sistema de aprobaciones ni se cambia el de los runtimes ACP: se muestran y responden las solicitudes existentes.
- Los archivos se abren con las defensas ya existentes del producto en main; Work no agrega acceso directo del renderer al filesystem.
- La credencial sigue en main/Vault; el agente externo recibe el gateway scoped que ya existente en 0.4.1. Work no muestra ni persiste API keys.
- No se añade un sandbox OS nuevo ni una “fortaleza” de seguridad: el control es proporcional, el modelo de aprobación de CHATSY y las capacidades nativas de cada runtime. Windows no debe presentarse como aislado por bwrap/sandbox-exec.
- Los archivos de proyecto y logs pueden contener datos sensibles; se respetan los límites actuales de preview/lectura y no se envía telemetría nueva.

## 6. Editors, diff y terminal: decisión con evidencia

| Opción | Estado en CS 0.4.1 | Decisión |
|---|---|---|
| **FileEditor/ArtifactPane con Pierre** | Ya editable, tabs, preview, autosave configurable, guardado con versión; `@pierre/diffs` y worker | **Editor principal de archivo en Work** vía extensión de la composición existente |
| **CodeMirror 6** | Ya incluido (`@uiw/react-codemirror`, `@codemirror/*`) para visores, prompts y configuración; Locode también lo eligió | **Reutilizar donde ya se usa**; extensiones puntuales si se necesitan modos de edición adicionales |
| **Monaco** | No está en dependencias de CS | **No en MVP**; sólo reconsiderar si se exige IntelliSense/LSP con un caso de negocio y presupuesto de bundle |
| **Editor de Locode** | CodeMirror dentro de Tauri; no portable sin quitar Tauri | **No portar UI**; inspirarse en el motor de edición, no en el componente |

La interfaz de edición de Work debe usar una sola abstracción de documento y un solo `FileEditService`. Tener simultáneamente Monaco, Pierre y CodeMirror sobre el mismo archivo multiplicaría listeners, estados sucios y conflictos; no se propone.

## 7. Providers y agentes: una sola ruta

| Integración | Decisión |
|---|---|
| OpenRouter | Provider del catálogo CHATSY; **REUSE UPSTREAM** |
| CHATSY HOME | Provider local OpenAI-compatible ya sembrado; **EXISTING** |
| Ollama / LM Studio / endpoint OpenAI-compatible | Usar providers actuales; **REUSE UPSTREAM** |
| Mistral Vibe | Preset ACP existente; **REUSE UPSTREAM** |
| OpenCode | Paquete ACP existente; **REUSE UPSTREAM** |
| Codex | Runtime Codex nativo existente; **REUSE UPSTREAM** |
| Otros ACP | Catálogo/instalación existente; seleccionar solo los soportados por cada sesión |
| OpenDesign | No hay adapter en ninguno de los dos repos; **fuera de MVP**, posible plugin/MCP posterior |
| Locode llama.cpp/GGUF | Runtime alternativo local; **ADAPT LOCODE** sólo como iniciativa separada posterior |
| Locode providers/.env/config | **INCOMPATIBLE**: segundo catálogo/credenciales; no importar |

El selector de Work debe reutilizar la selección de modelo/agente de CHATSY. No se exponen campos de API key en la shell de trabajo ni se lee `~/.locode/.env`.

## 8. ALWAYS PORTABLE: diseño concreto

1. **Sin runtimes globales:** Electron ya contiene Node en main; los agentes ACP y modelos locales se conectan por la infraestructura existente. CHATSY WORK no exige Python ni Node global. Si un proyecto necesita un toolchain, se informa como requisito del proyecto y no se instala por sorpresa.
2. **Sin PATH ni servicios:** no se ejecuta `npm install -g`, no se copia `node.exe`, no se registra servicio. Los utility processes existentes mueren con la aplicación.
3. **Datos bajo CHATSY DRIVE:** usar `application.getPath(...)`; en despliegue portable ya apuntan a `PORTABLE_PATHS` (`src/main/core/paths/constants.ts:96-151`). No usar `os.homedir()`, `.locode` ni AppData para estado nuevo.
4. **Movimiento de unidad:** la raíz portable se recalcula al arrancar desde el ejecutable. Para proyectos dentro de CHATSY DRIVE, resolver la ruta por el ID de workspace y una referencia relativa a la raíz; para proyectos externos, guardar la ruta elegida y, si ya no existe, pedir reubicación explícita. Nunca adivinar por sufijo ambiguo ni reescribir paths de otros proyectos.
5. **Datos no portables opcionales:** modelos GGUF (GB) y perfiles de hardware no viajan en el ZIP; si se añade runtime llama.cpp más adelante, se guardarán fuera del paquete de aplicación o bajo carpeta de modelos del usuario, revalidando fingerprint/VRAM en cada PC.
6. **No copiar persistencia de Locode:** `app_local_data_dir` de Tauri, `localStorage` de proyectos y `.locode` dentro del repo no pasan la prueba de portabilidad ni de limpieza del proyecto.
7. **Prueba de traslado:** copiar el árbol portable a otra letra/ruta, arrancar, comprobar que proyectos internos reabren, rutas externas se avisan y desaparece cualquier ruta absoluta nueva en SQLite/preferencias. Se documenta lo que no se puede recuperar.

## 9. Alternativas evaluadas (resumen ejecutivo)

| Criterio | A · sólo Workbench | B · loop Locode sobre Workbench | C · Locode motor aparte | **D · híbrida recomendada** |
|---|---|---|---|---|
| Complejidad | Baja/media | Alta | Muy alta | **Media** |
| Mantenibilidad | Alta | Baja/media | Muy baja | **Alta** |
| Compatibilidad upstream | Alta | Media/baja | Baja | **Alta si aditiva** |
| Recursos | Mínimos | Medios | Altos (Tauri/Rust/Node/llama) | **Bajos/medios** |
| Portabilidad | Alta | Media | Muy baja | **Alta** |
| Rendimiento | Muy bueno | Medio | Peor por doble stack | **Bueno** |
| Seguridad | Heredada | Superficie nueva duplicada | Dos fronteras y credenciales | **Existente y acotada** |
| Dependencias | Ninguna | Locode AgentLoop/providers | Tauri/Rust/Node/llama/GPU | **Sólo helpers TS posteriores** |
| Tamaño añadido | Muy bajo | Medio | Alto (+47 MB base aprox.) | **Bajo en MVP** |
| Coste de implementación | Bajo, pero insuficiente | Medio/alto | Muy alto | **Medio** |
| Riesgo de regresión | Bajo | Alto | Muy alto | **Medio, controlado** |
| Decisión | Fallback, no cumple el objetivo plenamente | **NO RECOMENDADO** | **NO RECOMENDADO** | **RECOMENDADO** |

Se descarta A como solución completa porque sólo ampliar Workbench deja sin resolver la shell de trabajo de proyecto y su entrada/navegación. Se descartan B y C porque reemplazan o duplican precisamente los motores que CHATSY ya tiene y que han sido diseñados para su runtime/ACP.

## 10. Condiciones, no objetivos y siguiente decisión

**Condiciones para avanzar a implementación (no se han ejecutado):**

- aceptar D y el límite de MVP definido en el roadmap;
- resolver W0-D1 (naming/ruta/orden del icono Work);
- no introducir otro motor de agentes, otro catálogo de modelos, otro Vault/broker ni otro editor pesado;
- mantener las pruebas y el comportamiento existentes de Chat, Agent y Workbench;
- cualquier archivo Locode incorporado debe tener procedencia, licencia MIT y pruebas propias.

**No objetivos del MVP:** documentos, investigación y diseño visual; panel de plan estructurado; memoria semántica; multiusuario; sincronización remota; terminal en móvil; runtime llama.cpp integrado; monitor de hardware nativo; publicación automática de cambios.

La arquitectura deja puntos de extensión para fases posteriores (un `WorkView`/panel nuevo puede consumir el mismo workspace, sesión, providers y Vault), pero no se implementan en esta fase.
