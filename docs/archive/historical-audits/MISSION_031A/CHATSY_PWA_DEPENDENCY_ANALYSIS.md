# CHATSY PWA — ANÁLISIS DE DEPENDENCIAS Y REUTILIZACIÓN

**Misión:** 031-A · DIESEL
**Línea base de producto:** snapshot inmutable de CHATSY Studio 0.4.1, `105c48fb375bc8e83649fc434a808e19eb38d499`
**Método:** inventario estático de archivos productivos en `cs-v041-src` (excluye `__tests__`, `*.test.*`, `*.spec.*`, `*.d.ts`); las métricas son de archivos, no porcentajes del bundle. No se ejecutó CHATSY en este análisis.

## 1. Clasificación solicitada

| Clase | Significado operativo para esta auditoría |
|---|---|
| **A — directo** | Código TypeScript/React que no importa Electron ni builtins de Node y no depende de globals de preload; puede consumirse en un navegador o en Node 24 sin adaptador de transporte |
| **B — adaptador** | Lógica reutilizable si se sustituye transporte/entorno: IPC→HTTP/RPC, `window.api`→cliente, `app.getPath`→configuración del servidor, `safeStorage`→proveedor de clave del host |
| **C — servidor** | Debe quedar en CHATSY SERVER o en un worker aislado: proceso, filesystem, SQLite, red con credenciales, ejecución de agentes |
| **D — web específico** | Hay que construirlo para PWA: shell responsive, service worker, auth web, reconexión, controles táctiles |
| **E — no aplicable** | Capacidad Electron/escritorio que no se traslada a la PWA |

La clasificación es por componente; un mismo subsistema puede contener piezas A, B y C. No se expresa como porcentaje porque los archivos tienen tamaños y criticidad muy distintos.

## 2. Métricas verificables

### 2.1 Capas del producto v0.4.1

| Capa/paquete | Archivos productivos | Líneas | Archivos que importan `electron` | Archivos con import `node:*` | Observación |
|---|---:|---:|---:|---:|---|
| `src/renderer` (ts/tsx/js/jsx) | 2,515 | 417,053 | 20 | **0** | UI/negocio, pero con llamadas IPC (`§2.2`) |
| `src/shared` | 431 | 58,046 | 0 | 0 | contratos Zod, tipos, utilidades; excelente base compartida |
| `src/preload` | 8 | 2,013 | 7 | 0 | puente Electron→renderer; no es API web |
| `src/main` | 1,912 | 383,135 | 193 archivos | 519 archivos | servicios, datos, streaming, agentes; no es hoy un servidor Node independiente |
| `packages/ui` | 1,891 | 61,981 | 0 | 0 | 669 archivos importan React; incluye theme/markdown/CodeMirror/icons |
| `packages/aiCore` | 49 | 6,665 | 0 | 0 | AI SDK providers |
| `packages/provider-registry` | 179 | 20,585 | 0 | 1 | catálogo de providers/modelos |
| `packages/remote-protocol` | 25 | 2,062 | 0 | 0 | contrato Phone Remote |
| `packages/remote-transport` | 8 | 761 | 0 | 0 | Noise/RPC/transporte |
| `packages/file-preview` | 81 | 11,542 | 0 | 0 | previews React; 26 archivos importan React |
| `packages/gen-ui-protocol` | 11 | 1,022 | 0 | 0 | protocolo de UI generativa |
| `packages/web-search` | 29 | 2,169 | 0 | 0 | providers de búsqueda |

**Lectura:** el renderer no depende de Node directamente (0 imports de `node:*`), lo que permite imaginar una UI web; **sí depende masivamente de IPC/Preload**. La capa main depende de Electron (193 archivos) y Node (519 archivos), por lo que no puede ejecutarse “tal cual” como servidor headless.

### 2.2 Acoplamiento real del renderer

Medición estática de los 2,515 archivos productivos:

| Señal | Archivos | Ocurrencias / alcance |
|---|---:|---|
| llamadas `ipcApi.request(...)` o `ipcApi.on(...)` | **335** | **845** llamadas; **481 rutas de IPC literales distintas** (cota inferior; no cuenta rutas dinámicas) |
| `window.api` | **49** | 132 apariciones |
| `window.electron` | 10 | webviews, browser, drag & drop y overlays |
| import directo de `electron` | 20 | todos en browser/webview/mini-app/overlay/anexos, no en el núcleo de Chat |
| import de `@main`/`@application` | 0 | el renderer no importa main directamente |
| import de `node:*` | 0 | sin builtins en producción |

**Preload:** `src/preload/preload.ts:179-181` expone en `window` dos objetos: `electron` (`@electron-toolkit/preload`) y `api`. `api` contiene los namespaces `backup`, `file`, `shell`, `cache`, `preference`, `dataApi`, más el canal RPC genérico `ipcApi` (`src/preload/preload.ts:171-181`, `src/preload/ipc.ts:1-29`). El renderer tipado usa `src/renderer/ipc/ipcApi.ts:9-39` sobre `window.api.ipcApi`; `DataApiService` usa `window.api.dataApi.request` (`src/renderer/data/DataApiService.ts:83,118,153`).

**Consecuencia:** compilar el renderer con `tsc` como web no falla necesariamente por imports de Node —falla porque `window.api` no existe y 335 archivos de negocio esperan más de 481 rutas de IPC. Hay que decidir cuáles capacidades contiene la PWA y sustituir el puente por una API de servidor tipada.

### 2.3 Dependencias binarias y de persistencia

- **SQLite:** `src/main/data/db/DbService.ts:4-57` abre `better-sqlite3` y Drizzle; usa `application.getPath('app.database.file')`. Migraciones Drizzle viven en main. `sqlite-vec` (`@aiany/sqlite-vec`) es nativo por plataforma. El renderer no habla SQLite.
- **Vault:** `src/main/services/credentials/credentialVault.ts:1-20` importa `app, safeStorage` de Electron; la criptografía (AES/core de vault) está separada en `vaultCore`, pero el manager no es Node puro. **No se debe duplicar**; en CHATSY SERVER se sustituye únicamente el proveedor de custodia/desbloqueo de la clave, conservando formato y operaciones del vault.
- **Gateway/credenciales scoped:** `ApiGatewayService` (`src/main/features/apiGateway/ApiGatewayService.ts:58-...`) está en main. `createScopedCredential` (`:460-...)` se usa para runtimes locales; es una credencial efímera de modelo, no una cuenta de usuario PWA ni un token de sesión web. El bridge HTTP interno vive en main.
- **Binarios nativos presentes en el artefacto:** `@napi-rs/canvas`, `sharp`, `node-pty`, `better-sqlite3`, `sqlite-vec`, OCR (`system-ocr`), `quickjs-wasi`, `@microsoft/mxc-sdk`/computer-use, `@firecrawl/anydoc`, `@node-datachannel`; no están disponibles en browsers y no deben incluirse en el bundle PWA. La medición exacta está en `CHATSY_PWA_SIZE_ANALYSIS.md`.
- **Streaming/cancelación:** la lógica `AiStreamManager`/`AiService` es main. El renderer consume eventos y `abort` por IPC. Para PWA se necesita un stream servidor→cliente cancelable (SSE/WebSocket) y persistir el run en el servidor para que la suspensión del navegador no mate la generación.

## 3. Inventario por componente solicitado

| Componente | Evidencia en v0.4.1 | Clase | Decisión para CHATSY WEB/SERVER |
|---|---|---|---|
| Primitivas y componentes `@cherrystudio/ui` | `packages/ui/src/components`, theme y markdown; cero imports Electron/Node | **A** | Reutilizar directamente; el POC compiló el `Button` real sin Electron |
| Iconos, avatars, tema, i18n de UI | `packages/ui`, `src/shared`; CSS tokens | **A** | Reutilizar |
| Markdown/LaTeX/código | paquetes UI + `file-preview`; deltas upstream | **A/B** | Markdown, KaTeX, CodeMirror y previews en renderer; adjuntos y lectura de archivos por API B/C |
| `gen-ui-protocol`, `file-preview` | `packages/gen-ui-protocol`, `packages/file-preview` | **A** | Reutilizar; validar CSP/sanitización en web; no asumir que “renderiza” equivale a “seguro para contenido remoto” |
| Provider Registry | `packages/provider-registry` | **A** | Reutilizar catálogo/modelos; no incluir API keys |
| AI SDK/adapters de proveedores | `packages/aiCore` | **A/C** | Paquete A; las llamadas con credenciales son C |
| Contratos TS/Zod de datos/IPC | `src/shared` | **A/B** | Base de una API tipada; no exponer los 481 handlers IPC automáticamente |
| `preload.ts` / `window.api` | `src/preload/preload.ts:179-181`; `src/preload/ipc.ts` | **B/E** | **No** copiar el puente genérico a Internet. Sustituir por cliente HTTP/RPC tipado con whitelist |
| DataApi/Cache/Preference del renderer | `src/renderer/data/{DataApiService,CacheService,PreferenceService}.ts` | **B** | Adaptadores de transporte; los datos pasan a servidor en modo web. Cache local sólo cosmética/expirable |
| Stores, hooks y componentes de chat | 335 archivos con `ipcApi`; `src/renderer/components/chat`, stores | **B/D** | Extraer a paquetes “chat-core” sin `window.api`; el shell móvil se diseña D |
| `AgentWorkbench` | `src/renderer/pages/agents/components/AgentRightPane`, `plugins/vcs`, FileEditService, TerminalService | **B/C/D** | En web sólo el subconjunto que ejecute el servidor; sin terminal/filesystem del host, sin privilegios de escritorio. No es A |
| `AgentSessionRuntimeService` / Pi Durable | `src/main/ai/agentSession`, `packages/agent-runtime-pi-durable`; paquetes runtime sin import Electron (57 archivos, 3 con Node builtins) | **B/C** | Extraer/embebrer en CHATSY SERVER con storage, gateway, host services, proceso por tenant; no se importa desde browser |
| Runtimes ACP/Codex/OpenCode/Vibe | `packages/agent-runtime-*`; `agent-runtime-codex` sin Electron (13 archivos); `opencode-acp` (5), `vibe-acp` (2) | **C** | Sólo en workers de servidor; licencias y auth por CLI/ToS; nunca como proceso del renderer web |
| MCP | `src/main/ai/mcp`, `MCPManager`/packs de tools | **C/B** | Servidor; MCP servers son procesos/herramientas de confianza y necesitan sandbox/egreso; UI MCP app no es reutilizable directo en PWA |
| Skills | archivos `resources/skills`, plugin SDK y prompts; runtime en main | **C/B** | Servidor o bundles por usuario; no se trasladan como habilidad nativa de browser; no incluir secretos ni ejecución arbitraria |
| `Credential Vault` | `credentialVault.ts` importa `app,safeStorage`; `vaultCore` separado | **B/C** | Reutilizar formato/cripto; adapter de custodia de clave del servidor; no llamar desde browser; no duplicar vault |
| `Credential Broker`/gateway scoped | `ApiGatewayService.createScopedCredential`; `src/main/features/apiGateway` | **B/C** | Reutilizar lógica en main/servidor; **no** se asume el broker de ramas posteriores; el broker de modelo no es gestor de cuentas web |
| SQLite/migraciones/Drizzle | `src/main/data/db`, `migrations` | **C** | Servidor con almacenamiento persistente central. A corto plazo, una DB SQLite por tenant es más segura y menos invasiva que añadir `tenant_id` a todo |
| Networking de proveedores/stream | `AiStreamManager`/`AiService` en main; provider registry | **C** | Llamadas de modelo y stream en servidor; browser recibe eventos, nunca claves |
| Filesystem/adjuntos | main `FileManager`, `FileEditService`, paths | **B/C** | Servicio de archivos del servidor con root por tenant; browser sólo upload/download/preview |
| Terminal/PTY/Git/Workbench real | `TerminalService`, plugin VCS, `FileEditService` | **C/D** | Sólo en CHATSY SERVER con sandbox por sesión; no exponer terminal ni sistema de archivos directamente a Internet; en web, vista limitada |
| TASTE ENGINE | **No existe en v0.4.1** (0 archivos en snapshot); hay diseño y trabajo activo NOVA sin commitear en v0.4.2 | **D/C (PENDIENTE)** | No reutilizable aún; su spec es de un propietario único y store local cifrado, no multiusuario. Rehacer ownership/keys para servidor en P4, no portarlo en MVP |
| OpenAI-compatible/OpenRouter | provider registry/aiCore; ProviderService en main | **A/C** | Reutilizar catálogo y adaptadores; invocación desde servidor; selector visible en web |
| Long-running/background tasks | web-core upstream tuvo que deshabilitar agent sessions/features; PWA suspende JS | **D/C** | Jobs y agente corren en servidor; PWA sólo observa y reconecta |
| Desktop-only: ventanas, updater, tray, shortcuts, computer-use, webviews | main/preload/electron APIs | **E** | No aplica a PWA; quedan en STUDIO |

## 4. Clasificación cuantitativa de la lista auditada

La siguiente cuenta es un recuento de **componentes de la tabla anterior**, no de archivos ni un porcentaje del producto:

| Clase | Nº de componentes | Ejemplos |
|---|---:|---|
| A directo | 8 | UI, iconos/tema, markdown, protocolos, registry, aiCore |
| B adaptador | 8 | preload/transporte, DataApi/Cache/Preference, stores, vault, files, sesiones |
| C servidor | 6 | SQLite, stream/proveedores, agentes, MCP, skills, terminal |
| D web específico | 2 | TASTE re-diseño y long-running/background |
| E no aplicable | 1 | electron desktop shell y capacidades nativas de escritorio |

Las filas llevan más de una letra cuando el componente cruza capas; esta tabla usa la **primera letra** como clase primaria asignada a cada fila. Suma 25 fichas de componente de §3 (8+8+6+2+1). No es una métrica de cobertura del 100% del código: varias funciones web específicas de auth/shell/update están descritas en el documento de arquitectura y no forman filas propias de este inventario de dependencias.

## 5. Conclusión de dependencias

1. **No se puede recomendar “compilemos el renderer tal cual”.** El renderer no importa Node, pero depende de 335 archivos que llaman IPC y de más de 480 rutas literales. Los PRs upstream hicieron un bridge de ~700 líneas y aun así deshabilitaron muchas features.
2. **Sí hay una base de reutilización real y de bajo riesgo:** `packages/ui`, `aiCore`, `provider-registry`, `file-preview`, `gen-ui-protocol`, contracts de `src/shared`; cero Electron en los paquetes medidos.
3. **La clase C (sirvientes) debe ser un servidor Node real:** no un Electron con ventana oculta, no un navegador con OPFS como fuente de verdad. El servidor debe reutilizar main por extracción gradual o adaptadores, no por fork del renderer.
4. **TASTE ENGINE no es una dependencia disponible de v0.4.1.** Su diseño actual es de un único propietario y almacén local; para CHATSY SERVER requiere un diseño de tenant/clave separado. Se marca **PENDIENTE DE INVESTIGACIÓN**, no vendible en MVP.
5. **La decisión de mayor apalancamiento** es extraer una capa de transporte tipada y un paquete de negocio/chat compartido; no reescribir cada componente ni congelar el renderer Electron.
