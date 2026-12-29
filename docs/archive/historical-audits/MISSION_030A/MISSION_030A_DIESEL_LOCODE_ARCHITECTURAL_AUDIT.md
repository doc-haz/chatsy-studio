# MISSION 030-A — DIESEL
## Auditoría arquitectónica de Locode y encaje en CHATSY WORK

**Baseline de investigación:** 2026-12-23, America/Mexico_City
**Alcance:** investigación, auditoría y propuesta arquitectónica. No se modificó código de producción, no se instalaron herramientas globales y no se hicieron commits ni push.
**Dictamen final:** **SELECTIVE COMPONENT REUSE ONLY**

### Fuentes y convención de referencias

- **LC** — `C:\Azuara\CHATSY_AUDITS\MISSION_030A\locode-src`, clon de `https://github.com/octavia-23/locode.git`, `main` en `754a6daa790b8315714dcbe66e91d5564d1eb44b`.
- **CS** — `C:\Azuara\Chatsy Studio-v040`, `mission027-functional-portable` en `105c48fb375bc8e83649fc434a808e19eb38d499`; `package.json` declara versión **0.4.1**.
- **CH** — tag local `upstream-v2.2.10` de CS, commit `0621bfa4faa18e20ebb053825ed73731bf60d126` (Cherry Studio 2.2.10).
- `RUTA:línea` significa archivo y línea verificados en el checkout pinneado. Los archivos de CS se leyeron sin escribir en ese worktree.

> **Identidad de versión:** en el historial compartido con Cherry existe un tag antiguo `v0.4.1` de 2024 que no identifica a CHATSY Studio 0.4.1. La release auditada es el HEAD de `mission027-functional-portable` (`105c48fb37`) cuyo `package.json` declara `0.4.1`; su base upstream es el tag `upstream-v2.2.10` (`0621bfa4fa`).

> **Contexto confirmado por el propietario:** CHATSY Studio 0.4.1 es un reinicio conservador desde 0.3.1. La línea de endurecimiento extremo que amenazaba la funcionalidad no es la base de esta propuesta. Este informe audita la release conservadora real y no asume que ramas posteriores de credenciales o hardening estén integradas.

## 1. Resumen ejecutivo

Locode es un proyecto real, activo y sustancial: un agente de programación local-first con CLI TypeScript/Node y escritorio Tauri/Rust, licencia MIT, con motores de contexto, edición, permisos, diario de recuperación, runtime de llama.cpp/GGUF y un workbench visual. No es un README inflado: el código, las pruebas y el build lo respaldan parcialmente.

Sin embargo, **no es candidato para integrarse como segunda aplicación, ni como motor principal de CHATSY WORK**. Su stack de escritorio (Tauri + Rust + WebView2 + sidecar Node), su persistencia, su estación de trabajo y su agent loop duplican funciones que CHATSY ya tiene en Electron/React y en su capa `AgentSessionRuntime`/ACP. Su valor para CHATSY está concentrado en unos pocos módulos TypeScript aislables y en diseño de referencia para modelos locales pequeños.

La auditoría confirma además una contradicción de producto que debe resolverse antes de implementar: CS ya rotula `agents` como **“Work”** (`CS:src/renderer/i18n/label.ts:208`) y lo usa como entrada de agentes con el Workbench integrado. Añadir otro icono llamado Work produciría dos entradas homónimas. La propuesta recomendada es convertir la entrada existente en el punto de entrada de CHATSY WORK y reordenarla debajo de Chat, no crear un segundo Work.

### Decisión solicitada

1. Aprobar la alternativa **D híbrida**: shell nuevo de CHATSY WORK compuesto sobre CHATSY Studio 0.4.1, con Agent Workbench, agentes ACP/internos y VCS existentes; incorporar de Locode sólo módulos seleccionados y posteriores al MVP.
2. Resolver la colisión de nombre **Work** ya existente (recomendación: evolucionar la entrada `agents` actual; alternativa: renombrar la entrada vieja si se insiste en un icono nuevo separado).
3. No incorporar Tauri, Rust, el sidecar Node de Locode, su `AgentLoop` ni su configuración de proveedores/modelos a CHATSY WORK.

## 2. Identidad, licencia y estado de Locode

| Dato | Evidencia verificada |
|---|---|
| Repositorio oficial evaluado | **[octavia-23/locode](https://github.com/octavia-23/locode)**; remoto del clon `https://github.com/octavia-23/locode.git` |
| Commit auditado | `754a6daa790b8315714dcbe66e91d5564d1eb44b` (`main` == `origin/main` al clonar) |
| Fecha del commit | `2026-12-23T14:29:58+05:30` |
| Versión del paquete | `0.2.1` en `LC:package.json:3` y `LC:desktop/src-tauri/tauri.conf.json` |
| Relación con la release | `git describe`: `v0.2.1-5-g754a6da`; la API de GitHub no muestra release posterior a `v0.2.1` |
| Licencia | MIT, `Copyright (c) 2026 Akshat Yadav`, `LC:LICENSE:1-21`; GitHub API confirma SPDX `MIT` |
| Autor | `Akshat Yadav` en `LC:package.json:4` y MIT |
| Estado | Público, no archivado; `pushed_at` de API `2026-12-23T09:00:00Z`; 3 commits nuevos respecto al commit `5e17c085…` evaluado en 025-B |
| Cambio desde 025-B | `git diff --stat 5e17c085…HEAD`: **29 archivos, +8453 / -183**; nuevas capacidades de MoE/offload, índice vectorial local, Prompt Manager, Context Inspector y un PlanPanel aún no cableado |

**Nota de frescura:** GitHub y `main` pueden avanzar después del snapshot; toda la evidencia de código y líneas corresponde a `754a6daa…`. `v0.2.1` es la última release publicada, pero el código auditado ya contiene cinco commits posteriores al tag y el número de versión no se incrementó. No debe tratarse “main” como una release congelada.

La release oficial v0.2.1 publica un solo asset, `Locode_0.2.1_x64-setup.exe`, de **47 187 365 bytes** según la API. No se ejecutó el instalador.

## 3. Arquitectura de Locode

### 3.1 Diagrama

```text
┌──────────────────────────── Locode Desktop (Tauri 2, Windows x64) ───────────────────────────┐
│ React 19 + Vite + CodeMirror 6 + xterm.js                                                   │
│ Workspace / Code / GitPanel / Shell / ContextInspector / PromptManager / PerfDashboard      │
│   │ invoke/event (Tauri IPC)                                                               │
│   ▼                                                                                       │
│ Rust bridge.rs ── spawns bundled node.exe ──► desktop/agent.mjs (Node sidecar, JSON lines) │
│   │                                           ├─ AgentLoop (src/agent/loop.ts)            │
│   │                                           ├─ LLM providers (llama.cpp/Ollama/cloud)    │
│   │                                           ├─ Local LlamaCppRuntime ──► llama-server  │
│   │                                           ├─ workspace.ts / changes.ts / terminal.ts  │
│   │                                           └─ chats.json en app_local_data_dir          │
│   └─ monitor.rs (CPU/RAM/VRAM Windows)                                                    │
└────────────────────────────────────────────────────────────────────────────────────────────┘

CLI alternativa: src/cli.ts → comandos → AgentLoop → Provider → tools/ → workspace
Almacenes Locode: .locode/ dentro del proyecto + ~/.locode/ + %LOCALAPPDATA%/dev.locode.desktop
```

La UI de escritorio no es un frontend que consuma directamente el `AgentLoop` del CLI: el sidecar `desktop/agent.ts` importa el núcleo TypeScript y expone sus propios mensajes JSON. El binario Node empaquetado se copia desde `process.execPath` en `desktop/prepare-agent.mjs:51-58`; el bridge lo lanza como `node.exe agent.mjs <app_local_data_dir>` en `desktop/src-tauri/src/bridge.rs:334-345`. Ésta es una decisión deliberada de empaquetado, no una librería reutilizable sin más.

### 3.2 Stack y dependencias

- **CLI/núcleo:** TypeScript ESM + Node ≥20, `tsup`; runtime directo: `@modelcontextprotocol/sdk`, `execa`, `diff`, `undici`, `fast-glob`, `ignore`, `ollama`, `esbuild`, entre otros (`LC:package.json:16-40`). `npm ci` instaló 262 paquetes en el clon local.
- **Escritorio:** Tauri 2 (`tauri`, `tauri-plugin-dialog`, `serde`, `sysinfo`; en Windows añade `windows` DXGI/PDH), React 19, Vite 7, `@codemirror/*`, `@xterm/xterm`, `node-pty`, `react-markdown`, `lucide-react` (`LC:desktop/package.json`; `LC:desktop/src-tauri/Cargo.toml`).
- **No hay ACP:** `git grep` no encuentra `Agent Client Protocol`/`ACP` en LC. Sí tiene un cliente MCP propio (`LC:src/mcp/manager.ts:20-60`), limitado a configuración `.mcp.json`/`mcp.json` del workspace.
- **Licencias directas:** MIT/ISC/BSD en el CLI; CodeMirror, xterm, node-pty, React y react-markdown MIT; Tauri MIT/Apache; llama.cpp con licencia MIT incluida (`LC:desktop/LICENSE-llama.cpp`). Si se incorporan archivos, hay que conservar copyright y permiso MIT de Locode y las licencias de terceros aplicables.

## 4. Capacidades de Locode: implementado frente a anunciado

| Capacidad | Estado real y evidencia |
|---|---|
| **Motor de ejecución agéntica** | Implementado propio. `AgentLoop` en `LC:src/agent/loop.ts:87`; ejecución en `:819`; `TurnExecutor` en `src/engine/turn-executor.ts`; sesión en `src/engine/session-runner.ts`; transcripciones/herramientas tipadas con `ToolDispatcher`. No usa el runtime ACP de CHATSY. |
| **Contexto y compactación** | Implementado. `ContextEngine` (`src/agent/context.ts:150`) calcula presupuesto (`:521-727`), `shouldCompact`/`compact` (`:763`, `:1335`), incluye repomap (`src/agent/repomap.ts:59`) y estado de tarea. El nuevo ContextInspector de escritorio está cableado (`desktop/src/Workspace.tsx:1440-1691`). |
| **Memoria persistente de proyectos** | Implementada en archivos. `ProjectMemory` (`src/agent/memory.ts:207-228`) escribe `.locode/project-memory.json` dentro del proyecto; admite comandos, convenciones, notas. También lee instrucciones `LOCODE.md`, `AGENTS.md`, `CLAUDE.md`, `.locoderules` (`:7-8`). Si cambia el `cwd` canónico, `load()` devuelve un store vacío (`:244-257`): mover la letra de unidad puede perder la memoria. |
| **Planificación de tareas** | **Parcial / no cableada.** Existen modos de tarea y allowlists (`src/agent/small-model.ts:7-31`), y arquitectos/subagentes. El nuevo `desktop/src/PlanPanel.tsx` es un componente con props y callbacks, pero `git grep PlanPanel` sólo devuelve su propia definición: **no tiene importadores ni estado productivo**. No puede presentarse como planificación estructurada disponible. |
| **Subagentes** | Implementado. `SUBAGENT_ALLOWED_TOOLS` y prompts de `explorer`, `architect`, `verifier` (`src/agent/subagents/types.ts:28-70`); `SubagentRunner` (`src/agent/subagents/runner.ts:18-29`); herramienta `delegate_task` (`src/tools/subagent.ts:4-28`). Es orquestación interna de Locode, no sesiones hijas ACP como CHATSY. |
| **Edición de archivos** | Implementada y diferenciadora. `MultiStrategyEditEngine` (`src/tools/edit-engine.ts:6-26`) intenta exact, clean-line-numbers, whitespace-trimmed, anchor-context, unified-diff, fuzzy-hunk y devuelve closest-match. Sólo importa `diff`. `edit_file`/`write_file` requieren aprobación (`src/tools/file-ops.ts:189-262`). |
| **Comandos y terminal** | Implementados. `run_command` ejecuta con `execa`, salida acotada, timeout y cancelación; en POSIX intenta `bwrap`/`sandbox-exec`; en Windows no usa sandbox de sistema (`src/tools/terminal.ts:21-76`, `:111-136`). El escritorio añade terminales PTY con `node-pty` y xterm (`desktop/terminal.ts`, `desktop/src/Shell.tsx`). |
| **Git y diffs** | Implementados. `CheckpointManager` crea checkpoint de archivos y `/undo` restaura (`src/git/checkpoint.ts:21-142`); `desktop/git.ts` usa `execFile` con argv; UI `GitPanel.tsx`/`Patch.tsx`. Diff en consola `src/ui/diff-viewer.ts`; el escritorio usa CodeMirror para edición, no Monaco. |
| **Recuperación de sesiones** | Implementada localmente. `ExecutionJournal` escribe por defecto en `.locode/journal` (`src/journal/journal.ts:40-47`); `JournalRecoveryManager` y `RecoveryController` reconstruyen/retoman (`src/journal/recovery.ts`, `src/engine/recovery-controller.ts`). La entrega de eventos y la recuperación no están conectadas a las sesiones ACP de CHATSY. |
| **Permisos y aprobaciones** | `PermissionEngine` evalúa política antes de despachar, falla cerrado si la aprobación no está disponible (`src/engine/permission-engine.ts:104-...`), flags `readOnly`, allow/block commands, red de herramientas y aprobación humana para mutaciones. No es un sandbox de seguridad del sistema operativo; su propia documentación lo presenta como modelo de aprobaciones. |
| **Modelos locales, llama.cpp y GGUF** | Implementado en escritorio/CLI. `LlamaCppRuntime` lanza `llama-server` saneando flags y fijando `127.0.0.1`, `--no-webui`, `--offline` (`src/runtime/manager.ts:30-60`, `:237-256`); perfilado de memoria, autotune y escalera de recuperación (`desktop/local.ts:444`, `:658`, `:943`, `:1277`); inspección GGUF v2/v3/split (`desktop/gguf.ts:414-656`). Es la capacidad más diferenciadora de Locode. |
| **OpenAI-compatible y proveedores** | Implementado, pero con catálogo propio. `SUPPORTED_PROVIDERS` incluye Gemini, Anthropic, OpenAI, OpenRouter, Groq, NVIDIA/NIM, APINEX, llama.cpp y Ollama (`src/providers/factory.ts:14-23`); hay proveedor OpenAI-compatible y endpoint personalizable. Configuración en `.env`, `~/.locode/.env` y `~/.locode/config.json` (`src/utils/config.ts:9-17,232-237`). No reutiliza ProviderService, Vault ni gateway de CHATSY. |
| **Razonamiento y rendimiento** | Implementado parcialmente; `supportsThinking` se infiere por nombre de modelo (`src/providers/types.ts:109-145`), y el runtime llama.cpp consulta `/props` para pensar/razonamiento. El inspector de contexto y perfiles son recientes, en main posterior a la última release. |
| **Interfaz gráfica** | Existe escritorio real Tauri/React con Workspace, Code, GitPanel, Shell, Terminal, PromptManager, ContextInspector y PerfDashboard. No es portable como paquete: instalador NSIS por usuario, WebView2 bootstrapper y VC runtime embebidos (`desktop/src-tauri/tauri.conf.json`), y fuentes/hardware Windows en Cargo. |
| **Dependencias externas obligatorias** | Para el escritorio oficial Windows x64: ninguno de Python/Node global; trae Node y, al construir, descarga un Vulkan llama.cpp pinneado (`desktop/prepare-agent.mjs:10-39`). Para CLI desde fuente: Node ≥20 y npm. Para modelos: descarga GGUF o servidor local/API. Rust/Tauri sólo son necesarios para compilar el escritorio, no para usarlo. |
| **Telemetría y conexiones externas** | No se encontraron SDK de analytics/telemetría remota (`posthog`, `sentry`, `mixpanel`, etc.) ni envíos de eventos a un servicio propio. `printTelemetry(){}` de escritorio es un no-op (`desktop/agent.ts:318`); las métricas son locales (`desktop/metrics.ts`). Sí hay red opcional: proveedores cloud, búsqueda web DuckDuckGo (`src/tools/web.ts:242`), descargas de catálogo desde Hugging Face (`desktop/catalog.ts:1350`) y carga de modelos; el servidor local se anuncia como offline. Esto no es una certificación de privacidad: cualquier tool web, MCP o proveedor cloud elegido por el usuario sale a la red. |

### 4.1 Lo que las pruebas verifican

Ejecutado en el clon aislado LC, en Windows, el 2026-12-23:

| Verificación | Resultado |
|---|---|
| `npm ci --no-audit --no-fund` (raíz) | exit 0; 262 paquetes locales |
| `npm run typecheck` | **exit 0** (`tsc --noEmit`) |
| `npm test` | **exit 0; 379 tests: 378 pass, 0 fail, 1 skip**; duración 24.1 s |
| Omisión | `workspace rejects symlink escape outside root when symlinks are permitted` — “OS does not permit unprivileged symlink creation” (Windows) |
| `npm run build` | **exit 0**; bundle CLI en `dist/` |
| `npm ci` en `desktop/` | exit 0; 164 paquetes locales; avisos de scripts no ejecutados por defecto (`esbuild`, `node-pty`) |
| `npm run build` en `desktop/` | **exit 0** (`tsc --noEmit && vite build`); Vite advierte chunks >500 kB, incluidos Code (~374 kB) e index (~538 kB) |
| Rust/Tauri | **no ejecutado**; no se compiló ni ejecutó `cargo test` ni el instalador. La evidencia desktop es compilación TypeScript/Vite, no empaquetado nativo. |

Los logs de estas ejecuciones están en el mismo directorio de investigación: `locode-npm-test.log` y `locode-desktop-build.log`. El README afirma 359 tests; el HEAD real ejecuta 379. Es otra señal de que la documentación va por detrás de `main`.

### 4.2 Límites y defectos de encaje (no son una auditoría de seguridad exhaustiva)

- **Acoplamiento de escritorio:** la UI importa `@tauri-apps/api/core`, `@tauri-apps/api/event`, `@tauri-apps/api/window` y `@tauri-apps/plugin-dialog` en `desktop/src/bridge.ts:1`, `main.tsx:23-26`, `Shell.tsx:4`, `Hardware.tsx:2`. No es un componente React insertable en Electron sin sustituir todo el transporte y los diálogos.
- **Monolitos:** `desktop/src/main.tsx` ~145 kB, `desktop/src/Workspace.tsx` ~62 kB, `desktop/src/AgentWorkbench...` no existe (es CHATSY), y `desktop/agent.ts` ~55 kB. El coste de portar selectivamente UI no es bajo.
- **Persistencia no portable:** el sidecar recibe `app_local_data_dir` (`bridge.rs:337-345`) y guarda `chats.json` allí (`desktop/agent.ts:1327`); el renderer también usa `localStorage` para proyectos, split y preferencias (`desktop/src/main.tsx:1653-1665`, `SplitPane.tsx:11-39`). Esto queda fuera de CHATSY DRIVE y puede contener rutas absolutas.
- **Runtime propietario de arranque:** embebe `node.exe`, `node-pty` y su prebuild nativo (`desktop/prepare-agent.mjs:51-58`), además del `llama-server` Vulkan pinneado. Copiar esto a CHATSY añade procesos, tamaño y ABI/GPU que CHATSY no necesita para editar archivos o ejecutar agentes ACP.
- **No ACP:** la ausencia de ACP impide aprovechar directamente la infraestructura de agentes de CHATSY; integrar Locode “tal cual” crearía un segundo universo de sesiones, aprobaciones, credenciales y proveedores.
- **Fricción de portabilidad del núcleo:** `getConfigDir()` usa `os.homedir()` (`src/utils/config.ts:9`), `ProjectMemory`/journal usan `.locode` dentro del proyecto (`src/agent/memory.ts:215-223`, `src/journal/journal.ts:40-47`) y el escritorio usa AppData. No es ALWAYS PORTABLE sin rediseñar esas rutas.
- **Estado experimental:** `PlanPanel` sin importadores; README desactualizado; la rama main se mueve con rapidez. No se debe adoptar por confianza en el README.

## 5. CHATSY Studio 0.4.1: qué existe ya y qué falta

CHATSY 0.4.1 no parte de cero para CHATSY WORK. Su base 2.2.10 ya contiene Agent Workbench, y la capa CHATSY añade providers locales, Vault y portabilidad. Las piezas relevantes están en el repositorio auditado CS:

- **Workbench:** herramientas built-in `files`, `changes`, `browser`, `terminal`, `trace` en `CS:src/renderer/pages/agents/components/AgentRightPane/agentWorkbenchModel.ts:6-16`. Es un dock por sesión de agente, con pestañas y estado persistente (`AgentWorkbenchContext.tsx:475-476,668-674`), no todavía un shell de proyecto de página completa.
- **Archivos/editables:** `FileTree`, `ArtifactPane` con `editMode` y `FileEditSession` (`ArtifactPane.tsx:186-190,360-370`), `FileEditor` editable sobre Pierre (`FileEditor.tsx:1-5,242,314`), CodeMirror ya presente para visores/prompts, y guardado con control de concurrencia (`useFileEditSession.ts:28-60`); `FileEditService` en main gestiona leases y escrituras (`FileEditService.ts:44-141`).
- **Editor/diff:** CHATSY ya declara CodeMirror y `@pierre/diffs` (`package.json:283-286,334-335,402`), y tiene `DiffReviewPanel`/`StyledDiffView`. **No hay que adoptar Monaco por moda**: la base actual ya cubre edición y diff; Monaco sólo añadiría peso y un segundo sistema de edición.
- **Terminal:** `TerminalService` en `src/main/services/terminal/TerminalService.ts:144` usa un host PTY en utility process; UI `TerminalPane.tsx`/`TerminalCanvas.tsx`. Es reutilizable sin `node-pty` en el proceso renderer.
- **Git/VCS:** plugin integrado `@cherrystudio/plugin-vcs`, registrado como builtin en `registerBuiltinPlugins.ts:31-44`; provee status, branch switch, diff, stage/unstage/discard/commit/push, commits, worktrees, clone y snapshots por turno (`plugins/vcs/src/server/index.ts:87-235`; `turnSnapshots.ts:86-107`). La UI `GitDiffPanel.tsx` muestra varios scopes y opciones. Es un activo más completo y alineado que `desktop/git.ts` de Locode.
- **Agentes:** `AgentSessionRuntimeService` tiene runtime durable Pi/AiSdk para agentes internos y delegación (`AgentDelegationService.ts:20`), más runtimes ACP (paquetes `agent-runtime-*-acp`, `acpPresets.ts` con decenas de presets como `opencode`, `mistral-vibe`) y Codex nativo (`src/main/ai/runtime/codex/CodexSessionHost.ts`). La compuerta de aprobación ya existe en `ai.tool.respond_approval` y las aprobaciones de las sesiones.
- **Proveedores y credenciales:** `ProviderService`/`ModelService` y presets de sistema incluyen OpenRouter, Ollama, LM Studio, etc.; `CHATSY HOME` es un preset OpenAI-compatible local (`src/shared/data/presets/chatsyHome.ts:1-4`). `CredentialVaultManager` mantiene DEK en memoria y nunca guarda master password/claves sin envolver (`credentialVault.ts:89-...`). El gateway scoped de la release es `ApiGatewayService.createScopedCredential` (`ApiGatewayService.ts:460-489`), usado por ACP (`acpLaunch.ts:40-42`). No están presentes en 0.4.1 los archivos `cliLeaseRegistry`/`cliBrokerFetch` de ramas posteriores; no se asumen en esta arquitectura.
- **Portabilidad:** `buildPortableLayout(root)` (`constants.ts:96-123`) crea `data/home`, `data/config`, `data/credentials`, etc. bajo la raíz del ejecutable; `PORTABLE_PATHS` se fija al preboot. `application.getPath(...)` es la vía obligatoria para rutas nuevas. Los proyectos/workspaces ya viven en SQLite (`agentWorkspaceTable` con `id,name,path,icon,type,order...` en `src/main/data/db/schemas/agentWorkspace.ts:11-30`; `AgentWorkspaceService` con CRUD/reorder). Esto es la base del “proyecto” de CHATSY WORK; no hace falta crear un segundo store de proyectos.
- **Navegación:** las apps de la barra principal se definen en `src/renderer/utils/sidebar.ts:50-110`; `assistants` apunta a `/app/chat` y `agents` a `/app/agents`. En CHATSY, `assistants` se rotula “Chat” y `agents` se rotula **“Work”** (`label.ts:206-208`). El default `ui.sidebar_shortcut` incluye `agents` y después `assistants` (`preferenceSchemas.ts:1231-1232`), por lo que hoy el “Work” existente no está debajo de Chat: está antes.

### 5.1 Brechas reales para CHATSY WORK

No falta el editor, el terminal, los diffs, Git, los agentes o los proveedores. Faltan una **shell de trabajo orientada a proyecto** y su integración coherente:

1. entrada de barra lateral y ruta inequívocas para Work (sin duplicar el Work ya existente);
2. un espacio de página completa que combine explorador, pestañas de edición, terminal, Git y panel de agente, en vez de depender de un dock dentro de un chat de agente;
3. contexto/estado de proyecto que conecte `AgentWorkspace`/sesiones existentes con la layout de trabajo y la pantalla de inicio;
4. flujo de revisión de cambios y pruebas que haga visible la relación entre un turno del agente, su diff y el archivo que el usuario edita;
5. degradados de portabilidad para nuevos artefactos de Work (hoy el Workbench ya persiste por sesión; hay que orientarlo a proyecto y al layout portable);
6. capacidades de asistencia a modelos locales (edición difusa, verificación) que CHATSY no tiene a nivel de utilidad independiente, pero que son **posteriores al MVP**.

## 6. Alternativas de arquitectura

| Dimensión | A. Extender sólo Cherry Workbench | B. Locode loop dentro de Workbench | C. Locode como motor independiente | **D. Híbrida: shell CHATSY + Workbench + ACP + módulos seleccionados Locode** |
|---|---|---|---|---|
| Complejidad | Baja/media | Alta | Muy alta: dos apps/stacks | **Media** |
| Mantenibilidad | Alta | Baja/media: dos loops y providers | Muy baja | **Alta** |
| Compatibilidad upstream | Alta | Media/baja | Baja | **Alta si los cambios son aditivos** |
| Recursos | Mínimos | Medios | Altos: Tauri/Rust + Node sidecar + llama-server | **Bajos/medios; servidor local opcional** |
| Portabilidad | Alta | Media | Baja: AppData, instalador, ABI | **Alta** |
| Rendimiento | Muy bueno | Medio | Innecesario overhead IPC/procesos | **Bueno** |
| Seguridad | Heredada; sin novedades | Superficie nueva por duplicar permisos | Muy alto riesgo de dos fronteras | **Controles CHATSY existentes; sólo helpers revisados** |
| Dependencias | Cero nuevas | Loop y proveedores Locode | Tauri/Rust/Node/llama/GPU | **Sólo helpers TS; `diff` ya disponible; nativas opcionales después** |
| Tamaño añadido | Muy pequeño | Medio | +47 MB de instalador/base y más recursos | **Pequeño en MVP** |
| Coste indicativo | Bajo (pero no cubre el objetivo) | Medio/alto | Muy alto | **Medio** |
| Riesgo de regresión | Bajo; alcance insuficiente | Alto | Muy alto | **Medio y acotado por fases** |
| Dictamen | Base necesaria, **no suficiente** | **NO RECOMENDADO** como engine | **NO RECOMENDADO** | **RECOMENDADO** |

**Por qué D y no B:** B introduce de nuevo el loop Locode, sus providers y su memoria, justo la duplicación que los principios prohíben. D conserva los motores que ya tienen sesiones durables, ACP y aprobaciones en CHATSY y toma de Locode sólo algoritmos sin acoplamiento a la UI. **Por qué D y no A:** la shell de proyecto y la experiencia Work son la brecha real; extender sólo el dock existente no cumple el objetivo. **Por qué no C:** un segundo runtime nativo y otra config de modelos rompen portabilidad, aumentan el paquete y multiplican la deuda.

## 7. Modelo recomendado de CHATSY WORK

### 7.1 Principios de diseño

- Un solo runtime de agentes: `AgentSessionRuntimeService` (interno Pi/AiSdk) y los runtimes ACP/Codex ya existentes.
- Un solo catálogo de proveedores/modelos, un solo Vault y una sola vía de credenciales de la release. Work no lee `.env`, no guarda API keys y no crea otro selector de modelos.
- Un solo dueño del workspace: `AgentWorkspaceService`/`agent_workspace`. El WorkProject es una vista de ese registro, no una copia.
- La UI de Work compone componentes upstream; no reproduce el workbench.
- Los helpers de Locode entran detrás de interfaces de CHATSY y con pruebas, después del MVP.
- La primera release de Work no necesita Rust, Tauri, Python, Node global, ni un segundo binario llama-server.

### 7.2 Capas y flujo

Para el diagrama de componentes, flujo de una instrucción, fronteras IPC y modelo de datos, véase la propuesta dedicada. En resumen:

```text
Sidebar (Work) → WorkShell (renderer, lazy)
   ├─ Explorer / Editor / Terminal / Changes (ArtifactPane, FileEditor, TerminalPane, VCS plugin)
   ├─ Agent panel (AgentChat/Workbench existentes)
   └─ WorkSession coordinator (renderer hooks existentes; sin verdad duplicada)
                 │ IpcApi/DataApi existentes
                 ▼
AgentSessionRuntimeService + ACP/codex existentes ── ProviderService/CredentialVault/ApiGateway
FileEditService/VCS plugin/TerminalService (leases, snapshots, aprobaciones)
```

### 7.3 Editor

- **Primario:** `FileEditor`/`ArtifactPane` actuales (Pierre para edición/diff virtualizado) con `FileEditSession` y `FileEditService`; ya soportan modo edición, autosave configurable, lectura y control de conflictos.
- **CodeMirror:** donde CHATSY ya lo usa (visor de código, prompts, configuraciones). Es también la elección de Locode para su código; no hay justificación para añadir CodeMirror nuevo.
- **Monaco:** **no en MVP**. Aporta otro bundle grande con workers y otro sistema de temas/modelos; sólo tendría sentido si un requisito explícito de Language Server/IntelliSense lo justificara.

### 7.4 ACP y agentes internos

- Reutilizar `AgentPage`, `AgentChat`, `AgentWorkbenchContext`, `useAgentChatRuntimeState` y los runtimes ya existentes. No escribir otro “AgentLoop”.
- Exponer en Work al menos el mismo agente/sesión que hoy abre Workbench, y permitir cambiar de sesión y de agente sin abandonar el proyecto.
- Los subagentes y compactación los gestiona cada runtime como hoy; no se duplica el contexto Locode.
- La interfaz de aprobaciones es la de CHATSY (`ai.tool.respond_approval`) y las nativas del agente ACP; no se crea un segundo sistema de permisos.

### 7.5 Git, cambios y rollback

- Activar/usar el plugin VCS builtin para el explorador de cambios y sus operaciones, con confirmación para discard/push.
- Reutilizar los snapshots de turno para mostrar el diff entre “antes” y “después” del agente. En la release no se encontró una API de restauración del snapshot de turno; si se quiere un “Undo turno” de un clic, se propone como fase posterior usando esas bases o adaptando el `CheckpointManager` de Locode, no copiando su backend Git.
- Ningún commit/push automático; la IA puede proponer, el usuario ejecuta.

### 7.6 Almacenamiento, contexto por proyecto y portabilidad

- `agent_workspace` (id, name, path, icon, type, orden) es el registro de proyecto. Las sesiones ya referencian un workspace; la Work UI debe consultar esa relación.
- Estado de layout de ventanas/pestañas: conservar la lógica `useWindowScopedPersistCache`/`agentWorkbenchTabGroupsKey` y extender la clave a nivel de proyecto/sesión cuando corresponda; es estado descartable, no verdad de negocio.
- Nueva información persistente de Work, si hiciera falta, en las bases/locaciones CHATSY (`DataApi`/SQLite existente o un nuevo namespace en `application.getPath`), nunca en `.locode` dentro del repositorio.
- Instrucciones por proyecto: reutilizar `AGENTS.md`, `CLAUDE.md` y `system.md` que el runtime ya lee; no introducir un cuarto formato en MVP. Un diario de decisiones puede añadirse después como conocimiento de proyecto.
- Resolver todas las rutas con `application.getPath(...)`; para CHATSY DRIVE, raíz portable resuelta en cada arranque por `PORTABLE_PATHS`. No persistir letra de unidad en preferencias nuevas. Si el proyecto está dentro del árbol portable, derivar la ruta actual de la raíz; si está fuera, detectar ausencia y ofrecer reubicación explícita (no adivinar).
- Hardware/perfil de modelo: si en el futuro se adopta el runtime local de Locode, recalcular por máquina; no trasladar el fingerprint ni el “last good config” entre PCs.

### 7.7 Proveedores y agentes

| Objetivo | Estado en CS 0.4.1 | Decisión |
|---|---|---|
| OpenRouter | Provider de sistema; integración en capa de providers/AiSdk | **REUSE UPSTREAM** |
| CHATSY HOME | Provider local OpenAI-compatible, default `http://localhost:3000/v1` | **EXISTING / REUSE** |
| Modelos locales | Ollama/LM Studio/OpenAI-compatible en catálogo; no runtime llama.cpp propio | Usar los existentes; runtime GGUF de Locode **ADAPT LOCODE**, opcional posterior |
| Mistral Vibe | Preset ACP `mistral-vibe` | **REUSE UPSTREAM** vía runtime ACP |
| OpenCode | Paquete `agent-runtime-opencode-acp` y preset | **REUSE UPSTREAM** |
| Codex | `agent-runtime-codex`/`CodexSessionHost` | **REUSE UPSTREAM** |
| Otros ACP | 30 paquetes `agent-runtime-*-acp` (incluye runtime base; p.ej. Goose, Cline, Copilot, Hermes, Kilo, Kiro, Junie, DeepAgents) | **REUSE UPSTREAM**, sin instalar todos |
| OpenDesign | No aparece en LC ni CS; no hay adapter/provider nativo | **NO NATIVO**; futuro por MCP/plugin, fuera del MVP |

Los presets/configuraciones existentes y la instalación de agentes locales se conservan. Las claves siguen en `ProviderService`/Vault y, para ACP, en el gateway scoped de la release; no se importa `~/.locode/config.json` ni se leen claves de proyecto.

## 8. ALWAYS PORTABLE

| Requisito | CHATSY WORK sobre CS 0.4.1 | Riesgo si se copia Locode |
|---|---|---|
| Sin Node.js global | Electron incluye Node en main; UI y servicios existentes no lanzan `node.exe` externo | Locode CLI exige Node; su escritorio embebe un segundo Node sidecar |
| Sin Python global | No requerido por CHATSY WORK; los proyectos pueden necesitar su propio toolchain y eso se informa, no se instala | No resuelve el requisito; sus tools incluyen JS/TS y shell |
| Sin modificar PATH | Usar `application.getPath`/commandResolver existente, sin global install | `prepare-agent` copia binarios/paquetes; configuración homedir |
| Sin servicios instalados | Todo dentro de Electron main/renderer/utility process; cierre por ciclo de vida existente | `llama-server` y sidecar Node son procesos a gestionar; NSIS instala por usuario |
| Sin permisos administrativos | Construcción/uso CHATSY existente | Instalador NSIS y bootstrapper WebView2; no es la vía adecuada |
| Cambio de letra de unidad | Nuevas rutas a `application.getPath`; root portable recalculado; no guardar absolutas nuevas; reparación explícita | AppData/localStorage y `.locode` con `cwd`; memoria se invalida al cambiar cwd |
| Traslado entre computadoras | Datos en `data/` portable; modelos pesados opcionales fuera del paquete; re-detección de hardware | Node binario/prebuild y driver/GPU; fingerprints y AppData no portables |
| Rutas relativas y reparación | Proyecto dentro del árbol: guardar referencia relativa/ID y resolver al inicio; fuera del árbol: reubicación explícita. Evitar rutas absolutas persistidas en UI | `desktop/src/main.tsx` guarda proyectos en localStorage; `bridge.rs` usa app_local_data_dir |

La alternativa ganadora no añade ninguno de esos procesos obligatorios. Si más adelante se desea el runtime llama.cpp integrado de Locode, debe ser un epígrafe propio con decisión de producto, presupuesto de tamaño, pruebas de GPU y fallback; no un efecto colateral de CHATSY WORK.

## 9. Hallazgos y condiciones del dictamen

**Incorporate (después del MVP, con licencia y pruebas):**

1. `MultiStrategyEditEngine` de Locode como librería pura para edición robusta de modelos pequeños, detrás del servicio de edición CHATSY y sin duplicar leases.
2. Detección/verificación de comandos y diagnóstico de bajo coste (inspiración en `CodeVerifier`/`RepairCoordinator`) sólo para agentes internos; no reemplaza aprobaciones ni tests del proyecto.
3. Inspiración del presupuesto de contexto/repomap para telemetría y tuning; el `ContextEngine` de Locode no reemplaza la compactación existente.
4. Como iniciativa separada: evaluar `llama.cpp`/GGUF/autotune de Locode si se quiere un runtime local administrado; no importar el monitor Rust/Tauri por defecto.

**Descartar para CHATSY WORK:**

- La aplicación Locode completa, Tauri/Rust, sidecar Node, `node-pty`, bridge IPC y stores AppData/localStorage.
- Su `AgentLoop`, `ContextEngine`, `ProjectMemory`, journal, subagentes y orquestación como runtime principal: duplican `AgentSessionRuntimeService`/ACP/Pi Durable.
- Su `desktop/git.ts`/Git UI, terminal UI, editor UI y diff UI: CHATSY ya tiene equivalentes más integrados.
- Su catálogo de providers, `.locode` config, `.env`, catálogo de descargas y selector de modelos: duplicarían ProviderService/Vault y romperían la portabilidad.
- Su `PlanPanel` no cableado y su monitor de hardware Rust como funcionalidades “listas”.

**Condiciones para que CHATSY WORK pase de propuesta a implementación (no ejecutadas aquí):**

- Decisión de nombre/ruta y orden de la barra lateral (ver §7).
- Aprobar la arquitectura D y sus límites de alcance; no reinterpretar “CHATSY WORK” como aprobación para implementar el runtime local de Locode ni un segundo broker.
- Mantener intactos Chat y Agent Workbench; pruebas de regresión de navegación y de sesiones existentes.
- Cualquier incorporación de archivos Locode lleva aviso MIT, manifiesto de procedencia/commit y pruebas propias; no copiar dependencias transpantes.
- La release conservadora manda: los controles de seguridad de CHATSY WORK son los existentes y proporcionales; no se introduce la línea de endurecimiento que motivó el reinicio.

## 10. Veredicto

**SELECTIVE COMPONENT REUSE ONLY.**

Locode no se integra como aplicación, engine ni fork de CHATSY. Se recomienda CHATSY WORK como una capacidad de CHATSY Studio 0.4.1 construida sobre Cherry Agent Workbench + runtime de agentes existente + plugin VCS + Provider/Vault existentes (alternativa D), con una lista corta de módulos de Locode para fases posteriores. Es una reutilización selectiva, verificable y reversible; no una reescritura ni una segunda app.

## Apéndice A — Evidencia operativa de esta misión

- Clon y dependencias locales en `C:\Azuara\CHATSY_AUDITS\MISSION_030A\locode-src` (directorio aislado; no es la app de producción).
- No se tocaron archivos de `C:\Azuara\Chatsy Studio` ni `C:\Azuara\Chatsy Studio-v040`; `git status --short --branch` de CS se verificó sin cambios.
- No se instaló nada globalmente, no se ejecutó instalador de agente, no se usaron credenciales personales, no se escribió en repositorios de producto ni se hizo commit/push.
- Las pruebas nativas de Rust/Tauri, empaquetado, GPU y el comportamiento en una PC distinta no se ejecutaron y no se declaran aprobados.
- Hashes SHA-256 de los cinco entregables se incluirán en la respuesta de cierre y en el manifiesto generado al final, para no escribir un hash dentro del archivo que lo contiene.
