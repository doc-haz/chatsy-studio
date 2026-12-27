# CS-SDK-001 — Delta upstream de `@anthropic-ai/claude-agent-sdk` 0.3.350 → 0.3.355

**Baseline CHATSY:** `ec7b272735c7d909c1bfd521be7283e8f587ca61` · **Target Cherry:** `947ccd131c09475d56b60d5c42ef23fd3d114d59`<br>
**Fuentes primarias:** tarballs oficiales de npm 0.3.350/0.3.355 (SHA-1/SHA-512 verificados contra el registro), sus manifiestos/tipos/bundles y el [CHANGELOG oficial](https://github.com/anthropics/claude-agent-sdk-typescript/blob/main/CHANGELOG.md), más el commit upstream `34900472d5b30548160f4144ce9e1eecff4aefd2` (#29655). No se ejecutó el binario Claude.

## 1. Paquetes oficiales verificados

| Dato | 0.3.350 | 0.3.355 | Cambio |
|---|---:|---:|---:|
| CLI Claude Code embebida | 2.1.350 | 2.1.355 | +5 parches |
| Tarball npm, bytes | 1 606 192 | 1 716 941 | +110 749 |
| Contenido desempaquetado | 5 407 475 B / 33 archivos | 5 737 753 B / 50 archivos | +330 278 B / +17 |
| `sdk.mjs` | 1 441 545 B | 1 552 796 B | +111 251 B |
| `sdk.d.ts` | 660 377 B | 705 005 B | +44 628 B |
| `claudeCodeVersion` manifiesto | 2.1.350 | 2.1.355 | paridad declarada |
| SHA-256 tarball | `162d0b4544dd77c9da1697e8c8186257c7b4227b535d0a15ea8f905e7f577eca` | `0419b3880b0f8d21e85c49b691326581dd4aa95a19034843dc7fb2cde44f9fdd` | verificados |
| SRI npm | `sha512-x2aY85hiT5vKUV9vBLLQfmmBXbp1Is3Egb6GWvpNZxXL0SRb121lBUECUQye1EJifbyLz71Iw3wZ7oM4CUsCfQ==` | `sha512-17eq37sz6AMnrKjmIcFA840LZX6lUFTYk2NGNtoKPH9zwTeKXs7GkROWNV7lpC8ipIfGERQ/ZhNA8YwKsyfyxQ==` | íntegro |

- `engines.node >=18.14.0`, `type:module`, `main:sdk.mjs`, `types:sdk.d.ts`, los 8 export-map y los peers `@anthropic-ai/sdk >=0.93.0`, `@modelcontextprotocol/sdk ^1.29.0`, `zod ^4.0.0` **no cambian**. Los 8 paquetes opcionales de plataforma conservan nombres pero suben a `0.3.355`; sus binarios nativos crecen ~10 MB cada uno (p.ej. win32-x64 319 077 536 → 328 425 120 B según manifiestos embebidos; no se descargaron esos ocho tarballs).
- Siete archivos son byte-idénticos (`LICENSE.md`, `agentSdkTypes.d.ts`, `bridge.d.ts`, `browser-sdk.d.ts`, `extractFromBunfs.d.ts/.js`, `testing.d.ts`); 12 nombres cambian de contenido; 14 chunks `core-*.mjs` desaparecen y 31 nuevos aparecen.
- Los manifiestos cambian build de CLI `27c6b57d…` → `19164ba7…`, fecha 2026-12-16 → 2026-12-22, agregan `rollbackIndex:1`; `sdkCompat.testedWrapperVersions` pasa de 30 entradas terminando `.349` a 30 terminando `.354`.
- URLs oficiales: [0.3.350](https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/-/claude-agent-sdk-0.3.350.tgz) · [0.3.355](https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/-/claude-agent-sdk-0.3.355.tgz). El empaquetado/npm mantiene la forma del paquete; el delta de comportamiento relevante está en el CLI y el wrapper.

## 2. API pública: aditiva, sin retiradas

Las exportaciones runtime de la raíz pasan **37 → 41** (y `/core` 24 → 28): se agregan `copySubagentsForFork`, `copyTranscriptForFork`, `loadRemoteControlHost`, `readUsageStats`. En `sdk.d.ts` hay **269 → 289 declaraciones: 20 agregadas, 0 retiradas**, todas las nuevas marcadas `@alpha`.

Las familias añadidas son copia de forks (`ForkCopyOptions/Result`), host/remote-control y sesiones (`RemoteControlHost`, `EnvironmentCall(s)`, `FolderOffer`, `SessionsWatch*`), y estadísticas de uso del CLI (`UsageStats*`). `bridge`, `browser-sdk` y `testing` conservan sus nombres exportados.

Cambios estructurales en tipos existentes (todos aditivos/opcionales): `SDKContextUsageCategory.id?`, `TerminalReason` gana `'conversation_ended'`; `Settings`, `SandboxNetworkConfig`/`SandboxFilesystemConfig` agregan opciones nativas de sandbox/TLS/pluginRedirects; `sdk-tools.d.ts` agrega campos opcionales como `ArtifactInput.origin`, `ExitPlanModeOutput.reportsToCaller`, `Glob/GrepOutput.stoppedByMessage`, `ReportFindings*.branch`, `ScheduleWakeup*.endsTurnWhenAlone/outsideLoop`, `TaskUpdateOutput.openBlockers`. `Options` y `Query` no ganan campos en su forma de nivel superior. No se comprobó exhaustivamente cada firma interna de cada tipo; el recuento se hizo sobre declaraciones de los tarballs oficiales.

## 3. Cambios funcionales del changelog oficial

### 3.1 Sesiones, reanudación y prompts

- `.352`: errores `SESSION_NOT_FOUND` con código en rename/tag/delete; corrige conversación previa perdida al reanudar (p.ej. mensaje vacío o reporte de background job); un `content:[]` tras respuesta deja de fallar como prefill no soportado y se envía como `(no content)`.
- `.353`: `systemPrompt` o prompt principal sólo-espacios ya no causa 400 en cada turno.
- `.354`: `forkSession` deja de perder skills e `/goal` activo cuando `upToMessageId` es resultado de `/compact`; deja de repetir la sugerencia del turno interrumpido; `@`-mentions/`ultrathink` en mensajes encolados con bloques de contenido (texto+imagen) dejan de ignorarse salvo el último.

### 3.2 Tareas de fondo y subagentes

- `.352`: subagentes de fondo no esperan fin del turno principal para reanudar tras command/Monitor; un subagente detenido por `TaskStop` o límite ya no recibe falso “user refused”.
- `.353`: `TaskUpdate` añade `openBlockers`; tool result de subagente anidado conserva `tool_use_result`; hooks `SubagentStop` pueden bloquear subagente vía `SubagentHandback` (hasta `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`), con reporte en `last_assistant_message`.
- `.354`: corrige `query()` terminando antes de que un subagente recién despertado reporte y pierda respuesta; queries con prompt string ya no detienen subagentes/workflows a los 10 min si hay wakeup programado (**queries con hooks o SDK MCP conservan el límite**); con `persistSession:false` se borra `output_file` de tarea de fondo al salir normalmente. **Revierte** el acceso de `SubagentStop` a structured output introducido en .353; debe usarse `PreToolUse` sobre `StructuredOutput`.

### 3.3 Permisos, Auto Mode, hooks y tools

- `.353`: `auto` muestra a Claude las reglas de bloqueo de settings y `disallowedTools` en todo proveedor; esto es dentro del CLI y **no es** el clasificador gateway de U06-01.
- `.353`: evita falso rechazo de usuario si callback `PreToolUse` no corre al cerrarse stdin; tool diferido que queda sin resultado recibe `tool_result` de no ejecución; `interrupt()` ahora termina Bash en marcha tras interrupción por mensaje y MCP en espera de reinicio.
- `.354`: `Grep/Glob` incluyen `stoppedByMessage`; `timedOut` cubre también interrupción. Los campos nuevos de `TaskUpdate` aplican a equipos de agentes; el baseline fija `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`.

### 3.4 MCP

- `.352`: `setMcpServers()` rechaza servidor con `type` vacío/nulo con error claro.
- `.353`: corrige tool calls HTTP MCP cuando sólo cayó el stream de notificaciones; `setMcpServers()` ya no deja tools viejas de un servidor SDK MCP eliminado/readicionado durante conexión ni de un servidor `alwaysLoad` eliminado.

### 3.5 Modelos, razonamiento, resultados, structured output y auth

- `.352`: resultado final deja de contener sólo el último bloque de texto o vacío si terminó en thinking; `/context` añade id estable por categoría; fix de sign-out al terminar el host tras la primera respuesta de control durante refresh de token; sesiones suscritas muestran “Claude subscription” si el plan es desconocido.
- `.353`: resultado vacío al cambiar a modelo fallback a mitad de respuesta; auto-mode/block rules antes citado; fix de settings de proyecto ignorados que `resolveSettings()` listaba como efectivos; fix de header Bedrock personalizado para ciertos modelos.
- `.354`: structured output deja de reportar éxito si el content filter cortó (regresión .353); evita perder `structured_output` cuando `outputFormat` nombra agente con lista `tools`; corrige fallos de prompt cache por un hint de gráfico inestable en system prompt; `/fast on` tras `setModel()` ya no reporta cambio quedándose en velocidad estándar.
- **Específicos de Claude Cloud/planes:** fast mode y billing de Google Cloud/Opus 5.6/Fable, `/code-review` y etiquetas de suscripción. No son mecanismos generales de CHATSY; no confundirlos con compatibilidad de OpenRouter/local.

## 4. Relevancia concreta para CHATSY

| Cambio `.352–.354` | Superficie CHATSY existente | Relevancia |
|---|---|---|
| Respuestas finales truncadas (texto/razonamiento/fallback) | `ClaudeOwner`/proyección de resultado | **Alta**: integridad de la respuesta visible. |
| Subagentes de fondo, `query()` terminando antes, wakeup 10 min, Bash interruption | `background_tasks_changed`, tabs/resultados de fondo, `interrupt()`, `stopTask()`, `ClaudeControlState` | **Alta**, aunque las queries con hooks/MCP siguen con límite. |
| Reanudar historial, `forkSession` tras compact, `content:[]`, queued content blocks | `forkWorker.ts`, `LocalClaudeConnection`, imágenes/adjuntos | **Alta** para continuidad y ramas. |
| Structured output con filtro/agente tools | `LocalClaudeConnection` usa `outputFormat`, `queryOptions` usa `responseFormat` | **Alta/condicional**. El `SubagentStop` local devuelve `{}` y no usa el comportamiento revertido. |
| MCP HTTP stream drop y tools obsoletas al cambiar servidor | Integración MCP de CHATSY y herramientas nativas | **Alta** para sesiones largas. |
| Permisos/auto mode, hooks diferidos, interrupción Bash/MCP | `settingsBuilder`, hooks, aprobaciones, `canUseTool`, runtime | **Alta** para seguridad/efectividad; no sustituye U06-01. |
| `promptSuggestions` repetidas | Opción habilitada en `LocalClaudeConnection` | **Media/alta**, visible al usuario. |
| Auth race, usage IDs, `stoppedByMessage`, nuevos tipos | Mapeos de usage/contexto; features aún sin consumidor | **Baja/media**; oportunidades aditivas. |
| APIs alpha remote-control, usage stats, fork helpers, sandbox settings | Sin consumidores en baseline | **Baja**; no justifican bump por sí solas. |
| Google Cloud/Bedrock fast-mode, `/code-review`, suscripción | Flujos específicos de Anthropic Cloud/vendor | **Baja**, fuera del objetivo multiproveedor. |

No se ejecutó una regresión `0.3.355` en CHATSY. El commit upstream #29655 sí adapta dos fixtures porque 2.1.355 valida PNG corruptos (el fixture previo tenía CRC IDAT inválido) y deduplica hosts denegados en `<sandbox_violations>`; son señales de compatibilidad a probar al actualizar, no cambios de producción de CHATSY.

## 5. El parche no desaparece en 0.3.355

El upstream bump `34900472d5` (#29655) cambia nueve archivos (+84/−78): `package.json` raíz y de `agent-runtime-claude-code`, `pnpm-workspace.yaml`, lockfile, patch `.350`→`.355`, changeset y las dos pruebas nativas. El cuerpo del PR declara explícitamente que el parche de dependencia se regenera y **hace el mismo cambio de una línea**: reenviar eventos `sdk_host_only` para que el drenado de trabajo de fondo vea el idle nativo.

Verificación byte a byte:

- Publicado `.350`: `sdk.mjs` SHA-256 `125b62c0…3bfa`; publicado `.355`: `b6e86f9a…741a`.
- Parche CHATSY `.350` (SHA-256 `a5c79d41196a3aa31a9aa3ba37230bb2d462c6f2bf8c1a766404b226387e2e9b`) y parche upstream `.355` (`0ed6c9f9fbd0bebc5965efde4750321fa9aa30e011ff9d1715757f53b551aba5`) aplicados a sus respectivos tarballs eliminan **exactamente los mismos 53 caracteres**: `if("sdk_host_only"in e&&e.sdk_host_only===!0)continue`.
- El parche `.350` ocupa 12 líneas; `.355` 13 y añade cabecera de índices/hunk desplazado 192→263; el contenido minificado cambia por el bundle. Ambos parcheados tienen 0 ocurrencias de `sdk_host_only`.
- Dentro de `session_state_changed`, el filtro estaba **después** de actualizar `this.sessionState`/`this.runEnded`, timers y `endRun()` y **antes** de `frameObserver`/`this.inputStream.enqueue(e)`. El SDK conserva su estado interno; lo que desaparece es la observación del frame por el host. CHATSY necesita ese frame para soltar `backgroundWorkActive`; sin él, `settled()`/drenado de backup puede esperar indefinidamente. Por eso actualizar a `.355` sin parche no resuelve el requisito CHATSY.

## 6. U06-01 y Auto Mode: qué depende realmente de `.355`

`c1b4abd0c…` (#29734) se desarrolló después de subir a `.355`, pero el fallo afecta **“Claude Agent SDK 0.3.350+ / 0.3.355”**: rutas gateway locales no ponían `CLAUDE_CODE_AUTO_MODE_SERVER=0`, por lo que modelos de terceros sin `safeguard_results` dejaban de caer al clasificador XML cliente. Además, el gateway dejaba que el esfuerzo de razonamiento de sesión reactivase thinking en el clasificador, enviaba `stop_sequences` incompatibles a Responses, tenía `maxRetries:0`, timeout de 20 min y fallbacks vacíos.

El parche de producto es **CHATSY/Cherry gateway/retry** (13 archivos de producción, +612/−41; dos archivos aislados de clasificador; 5 de pruebas). La variable se pasa por `Options.env` público ya presente en `.350`; ningún import nuevo de Claude SDK es necesario. `CLAUDE_CODE_AUTO_MODE_MODEL` sólo se usa en el test aimock para fijar el modelo del clasificador, no en producción. Por tanto **.355 no es un prerrequisito de API para U06-01**; las pruebas upstream se ejecutaron con .355 porque ya era el pin del proyecto. La incompatibilidad de aplicar el parche en integración (`AiService.ts`, `prepareGatewayMessage.ts`) es deriva de que faltan `allowCallerFallbacks`, fallback/retry policy y overrides de gateway; se resuelve adaptando esos archivos o actualizando su base, no creando un SDK propio.

La ventana de compatibilidad de `CLAUDE_CODE_AUTO_MODE_SERVER=0` está declarada hasta **2027-02-16T18:00:00Z**; el reemplazo por clasificador propio queda en trabajo upstream posterior #29737. Un contrato SDK neutral no resuelve por sí solo ese calendario de seguridad.

## 7. Licencia y limitaciones

- Ambos `LICENSE.md` son byte-idénticos (SHA-256 `8ce94b9478bb9868f9641f818e06cd722fbe55d4c22e2d2ed11971b20146173a`) y dicen: “© Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.” El README enlaza términos comerciales y privacidad. No hay SPDX abierto; no se emite opinión legal aquí.
- `.351` y `.355` sólo dicen “Updated to parity with Claude Code v2.1.351/.355”; los detalles de esos saltos pueden ser más amplios que el changelog. Se cubrió evidencia de los bundles, tipos/manifiestos y pruebas upstream, no ejecución nativa ni cada cambio del CLI propietario.
- El delta se calculó contra paquetes npm oficiales; los ocho binarios opcionales no se descargaron ni ejecutaron. Los usos de cada feature se localizaron estáticamente en CHATSY; no se confirmó comportamiento runtime en `.355`.
