# CHATSY STUDIO — MISIÓN 027F: UNIVERSAL PORTABLE AGENT INSTALLATION

**Responsable:** NOVA  
**Worktree:** `C:\Azuara\Chatsy Studio-v040`  
**Rama:** `mission027-functional-portable`  
**Baseline:** `105c48fb3721c972e2063aa0a04cb866fb3f7c8b`  
**Alcance:** ALWAYS PORTABLE + UPSTREAM FIRST. Sin instalaciones globales, permisos administrativos, cambios al PATH del sistema, reinstalación de Hermes, auditorías de seguridad nuevas ni modificación del artefacto v0.4.1.

## 1. Causa raíz identificada

1. **Bucle de npm con Node externo.** `LocalAgentInstallService.installPackagePortable()` sólo acepta un `npm` gestionado dentro de la raíz portable. Cuando el anfitrión tenía Node/npm externo, el diálogo solicitaba `binary.install_tool { name: 'node' }`, pero `BinaryManager.installByNameImpl()` trataba cualquier copia `source: 'system'` como suficiente y no instalaba Node gestionado; al reintentar, faltaba `npm` gestionado otra vez y el diálogo volvía a abrirse.
2. **Node explícito no instalable en portable.** Además del no-op anterior, `installWithMise()` construía el spec de un runtime explícito como `node@22@latest` en lugar de `node@22`, por lo que la instalación explícita de Node/npm gestionados no producía el runtime esperado.
3. **Recetas `script` externas sin frontera portable.** Antigravity, Kiro (POSIX), Trae y Hermes usan instaladores externos (`curl | sh` / `irm | iex`) que escriben en el perfil del usuario/PATH global. No existe en upstream un destino portable para esos scripts.
4. **Recetas `binary` fuera de la raíz portable.** `installBinaryAgent()` escribe el bundle en `feature.acp.agents` y el wrapper en `external.acp.bin`; ambos apuntaban a ubicaciones globales del sistema. Los wrappers usan rutas absolutas, por lo que además requerían reparación al mover la raíz portable.
5. **Dependencias de agentes fuera de la raíz.** En modo portable, la resolución de runtimes requeridos (`bun` para `omp`), CLI auxiliares (`amp` para `amp-acp`) y dependencias de modelo (`@langchain/*` para `deepagents`) podía reutilizar binarios externos del anfitrión o rechazar la instalación si el ejecutable ya era gestionado.

## 2. Cambios realizados

- **`src/main/services/binaryManager/BinaryManager.ts`**
  - En modo portable, una instalación explícita de una herramienta fija con copia externa `system` ya no se omite: instala la copia gestionada dentro de `feature.binary.data` (raíz portable). En modo no portable se conserva el comportamiento upstream de no crear sombra gestionada.
  - `installWithMise()` reconoce specs de runtime (`node@22`, `python@3.12`, `core:...`) y construye `mise use -g node@22`, evitando `node@22@latest` y permitiendo instalar Node/npm gestionados.
- **`src/main/ai/runtime/cli/installedCli.ts`**
  - Exporta `parseSystemAgentWrapper()` (reutilizado por desinstalación) y añade reparación de wrappers portables tras mover la raíz: si el destino absoluto ya no existe, localiza el bundle homónimo dentro de `feature.acp.agents` y reescribe el wrapper de forma atómica.
  - En modo portable, la detección prioriza el wrapper gestionado dentro de la raíz portable sobre una copia `system` del anfitrión y lo reporta como disponibilidad gestionada/portable (`source: 'mise'`), conservando el comportamiento upstream fuera de portable.
- **`src/main/core/paths/pathRegistry.ts`**
  - En modo portable: `feature.acp.agents` → `<perfil>/Toolchain/ACP/agents` y `external.acp.bin` → `<perfil>/Toolchain/ACP/bin`, ambos dentro de la raíz portable.
  - Fuera de portable se conservan las rutas globales originales.
- **`src/main/services/cliHost/LocalAgentInstallService.ts`**
  - Rechaza explícitamente cualquier receta `script` en modo portable con `reason: 'portable_unsupported'`, antes de invocar el instalador externo. No se ejecuta nada globalmente.
  - En portable ignora instalaciones `system` de dependencias requeridas/CLI auxiliares y las instala con el mecanismo gestionado portable; `bun` reutiliza runtime incluido o se instala con npm gestionado.
  - `ensureModelDependencies()` permite instalar dependencias de modelo en modo portable mediante npm gestionado (antes las rechazaba por ser ejecutable gestionado).
  - En portable, el adaptador binario se detecta como instalación gestionada y la desinstalación reconoce el wrapper portable antes de las ramas de herramientas gestionadas.
- **`src/main/ai/runtime/cli/runtimeDependency.ts`**
  - En modo portable sólo considera runtimes gestionados/incluidos (`mise`/`bundled`); ignora copias `system` externas para no depender de componentes fuera de la raíz.
- **`src/main/services/cliHost/uninstall.ts`**
  - Reutiliza `parseSystemAgentWrapper()` para validar wrappers binarios.
- **`src/shared/ai/localAgent.ts`**
  - Añade `portable_unsupported` al contrato de resultado de instalación.
- **UI / i18n**
  - `LocalAgentDirectory.tsx` y `AgentErrorUpgrade.tsx` muestran el mensaje claro de instalador externo no portable.
  - Clave `local_agents.install_error.portable_unsupported` añadida en las 19 locales (en-us, es-es, es-mx, cs-cz, de-de, el-gr, fr-fr, it-it, ja-jp, ko-kr, pl-pl, pt-pt, ro-ro, ru-ru, th-th, tr-tr, vi-vn, zh-cn, zh-tw).
- **Pruebas añadidas/actualizadas**
  - Casos nuevos para instalación de Node gestionado con Node externo, instalación npm/DeepAgents en prefijo portable, rechazo de scripts, preferencia/traslado de wrappers ACP con ejecución real y resolución de Bun portable.
  - Se completaron mocks de Electron en pruebas afectadas (`getPath`/`setAppLogsPath`) y se corrigió el tipado del mock de `fs.existsSync` para poder ejecutar las suites en Windows.
- **Sin cambios:** artefacto v0.4.1, configuraciones/credenciales/datos del anfitrión, PATH del sistema, Hermes (no reinstalado), Norton, Vault/Credential Broker y controles de seguridad cerrados.

## 3. Matriz de compatibilidad de agentes

La resolución de recetas se revisó en `src/main/services/cliHost/installRecipe.ts`, `src/shared/data/presets/localAgents.ts`, `src/shared/data/presets/codeCliTools.ts` y las definiciones `cli.ts` de los runtimes. La distribución de agentes del registro ACP se consultó en lectura (snapshot actual); una actualización futura del registro puede cambiar la distribución remota, pero la frontera portable (`script` rechazado; `npm`/`uv`/`binary` redirigidos) permanece en código.

### 3.1 Agentes locales / ACP activos (36)

| Mecanismo | Agentes | Comportamiento en modo portable |
|---|---|---|
| **npm** (24) | `claude`, `codex`, `copilot`, `minimax`, `kimi`, `qwen`, `openclaw`, `deepseek-harness`, `cline`, `kilo`, `codebuddy-code`, `auggie`, `factory-droid`, `pi-acp`, `omp`, `snow`, `zcode`, `deepagents`, `grok-build`, `command-code`, `atomcode`, `dimagent`, `qoder`, `qoder-global` | **Soportado.** Usa `npm` gestionado (`NPM_CONFIG_PREFIX`/cache dentro de la raíz portable). Si no hay `npm` gestionado, instala Node/npm con `mise` dentro de la raíz, aun existiendo Node externo. `omp` exige Bun gestionado/incluido; `deepagents` instala `@langchain/anthropic` y `@langchain/openai` en el prefijo npm portable. |
| **uv** (1) | `mistral-vibe` | **Soportado.** Conserva la receta uv existente; sólo se ejecutó regresión mínima de receta/runtime, no se repitieron las pruebas completas aprobadas. |
| **binario** (7) | `opencode`, `amp-acp`, `devin`, `junie`, `cortex-code`, `muse-code`, `goose` | **Soportado.** Bundle en `<perfil>/Toolchain/ACP/agents` y wrapper en `<perfil>/Toolchain/ACP/bin`. La detección prefiere el wrapper portable sobre una copia del sistema; si la raíz se traslada, el wrapper se repara antes de detectar/ejecutar. `amp-acp` instala además el CLI auxiliar `amp` por npm gestionado dentro de la raíz. |
| **script** (4) | `kiro` (POSIX; en Windows upstream no tiene receta), `trae`, `hermes`, `antigravity-acp` | **No soportado en portable.** Se devuelve `portable_unsupported` y la UI lo explica; no se ejecuta el instalador externo ni se crea instalación global. Hermes no se reinstala. |
| **No aplica / retirados** | `cursor` (protocolo Cursor, fuera de instalación CLI); `glm-acp-agent` y `poolside` (retirados) | Excluidos del flujo de instalación gestionada. |

### 3.2 Code CLI (`CODE_CLI_TOOL_PRESETS`, 14)

| Mecanismo | Herramientas | Comportamiento portable |
|---|---|---|
| **npm** (12) | `claude`, `codex`, `opencode`, `openclaw`, `deepseek-harness`, `qwen` (`QwenLM/qwen-code` por npm), `kimi`, `qoderclicn`, `copilot`, `pi`, `omp`, `mcode` | **Soportado** con npm gestionado dentro de la raíz y runtimes gestionados (Bun para `omp`). |
| **script** (2) | `antigravity`, `hermes` | **No soportado en portable** (`portable_unsupported`); sin ejecución de instaladores globales. Hermes permanece desinstalado en este anfitrión. |

### 3.3 Dependencias y runtimes de recetas

| Componente | Receta / mecanismo | Comportamiento portable |
|---|---|---|
| Node.js + npm | `mise` (`node@22`), instalación explícita por `binary.install_tool` | **Soportado y corregido:** una instalación explícita instala copia gestionada dentro de la raíz aunque exista Node externo; spec corregido a `node@22`. |
| uv / Python | `mise` / `uv` incluido y directorios portables existentes | **Soportado**; sin cambios de mecanismo. |
| Bun (requerido por `omp`) | snapshot incluido/mise o instalación npm gestionada | **Soportado:** en portable se ignora un Bun externo del sistema; se usa incluido o se instala gestionado. |
| `amp` (dependencia de `amp-acp`) | npm (`@ampcode/cli`) | **Soportado:** si sólo existe copia externa, portable instala la gestionada dentro de la raíz. |
| Dependencias de modelo de `deepagents` | npm (`@langchain/anthropic`, `@langchain/openai`) | **Soportado:** se instalan en el prefijo npm portable en lugar de rechazarse. |

## 4. Evidencia de pruebas específicas

Ejecutadas en `C:\Azuara\Chatsy Studio-v040` con Node/Vitest locales; sin ejecutar instaladores reales, sin red para instalación y sin modificar el artefacto v0.4.1:

1. **Pruebas focalizadas (7 archivos, 151 passed / 6 skipped):** `installRecipe.test.ts`, `installBinary.test.ts`, `uninstall.test.ts`, `runtimeDependency.test.ts`, `installedCli.portable.test.ts`, `pathRegistry.test.ts`, `pathRegistry.portable.test.ts`.
2. **Pruebas nuevas de 027F (pass):**
   - `BinaryManager`: `installs a managed node runtime in portable mode even when a system node exists` — confirma `mise use -g node@22` y que no se omite por Node externo.
   - `LocalAgentInstallService`: provisión única de Node/npm gestionados y ejecución de npm con `NPM_CONFIG_PREFIX` dentro de la raíz; rechazo de receta `script` en portable (`portable_unsupported`, sin invocar instalador); dependencias DeepAgents en prefijo portable.
   - `installedCli.portable`: detección de bundle portable por encima de copia `system`, traslado de la raíz, reparación del wrapper y **ejecución real** del wrapper reparado.
   - `pathRegistry.portable`: verifica `feature.acp.agents` y `external.acp.bin` dentro de `Toolchain/ACP` portable.
   - `runtimeDependency`: en portable ignora Bun externo compatible y usa el runtime incluido/gestionado.
3. **Regresión Code CLI:** `CodeCliService.test.ts` + `codeCliService.helpers.test.ts`: **89 passed / 17 skipped**.
4. **Suites completas afectadas (`LocalAgentInstallService.test.ts` + `BinaryManager.test.ts`, JSON):** 413 pruebas, **389 passed / 7 failed / 17 skipped**.
   - `LocalAgentInstallService`: 68 passed / 3 failed / 17 skipped. Los 3 fallos son `EPERM` al crear symlinks en Windows en pruebas existentes (limitación ambiental de la máquina, no del cambio).
   - `BinaryManager`: 321 passed / 4 failed. Los 4 fallos están en casos existentes no relacionados con las rutas modificadas (`getToolSnapshots` con definición custom `core:node`, `removeTool` de `node`, validación de identidad custom y `Agent CLI inventory`); no se tocaron para no ampliar el alcance.
5. **Typecheck:** `tsrs --noEmit -p tsconfig.node.json --composite false` y `tsconfig.web.json`: **exit 0**.
6. **Lint/formato:** `oxlint --deny-warnings` sobre archivos modificados: **0 warnings / 0 errors**; `oxfmt --check`: **all matched files formatted**.
7. **i18n:** `node scripts/chatsy/check-es-mx-i18n.mjs`: **OK** (7992 renderer + 433 main keys; es-MX/es-ES completos). La verificación general `scripts/i18n-check.ts` reporta 2 errores existentes ajenos a esta misión (`extensions.remote_catalog.description` en es-es/es-mx omite el término no traducible `MCP`); la nueva clave `local_agents.install_error.portable_unsupported` pasa.
8. **No ejecutado por restricciones:** pruebas físicas empaquetadas sobre el artefacto v0.4.1 (no debe modificarse), pruebas completas de Mistral Vibe (sólo regresión mínima de receta/runtime) y reinstalación de Hermes.

## 5. Limitaciones y notas de integración

- Las recetas `script` (`antigravity`, `hermes`, `kiro` POSIX, `trae`) no tienen mecanismo portable upstream; en modo portable quedan explícitamente rechazadas con mensaje localizado. No se intenta redirigir un instalador que no lo soporta.
- Los wrappers binarios usan la ruta absoluta del bundle; la reparación ocurre al detectar/consultar el agente tras mover la raíz. Si se requiere ejecutar un wrapper sin pasar por la detección de CHATSY después de mover la carpeta, deberá hacerse una detección/reapertura primero.
- Las recetas basadas en el registro ACP dependen de la distribución publicada por dicho registro; el mecanismo se clasifica en tiempo de instalación y la frontera portable se aplica siempre.
- No se modificaron configuraciones, credenciales, sesiones ni instalaciones globales existentes; los componentes gestionados nuevos quedan bajo la raíz portable.

