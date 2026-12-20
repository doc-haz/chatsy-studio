# CHATSY STUDIO — HOTFIX-001: Compatibilidad de sesión con Command Code GOAT

- **Prioridad:** P0 — Crítica.
- **Fecha de elaboración:** 2026-12-20.
- **Fecha límite del propietario:** 2026-12-22, 18:00 CST (México).
- **Entrada en vigor del requisito del proveedor:** 2026-12-23, 00:00 UTC.
- **Rama:** `chatsy-development`.
- **Línea base local:** `4bb6abd5bd` (`docs(audit): add independent EXTRA audit of CHATSY STUDIO v0.1.2`).
- **Referencias upstream:**
  - PR CherryHQ/cherry-studio `#28652`: <https://github.com/CherryHQ/cherry-studio/pull/28652>
  - Issue CherryHQ/cherry-studio `#28636`: <https://github.com/CherryHQ/cherry-studio/issues/28636>
  - Commit upstream: `8d6f35141b37b7037663c8c1e268495d7b52c04d`
  - Documentación del proveedor: <https://commandcode.ai/docs/provider#session-id>
- **Veredicto final:** **PATCHED AND VERIFIED** (ver §7; con riesgos residuales documentados en §5).

## 1. Diagnóstico inicial

### 1.1 Requisito del proveedor

Command Code exige, desde el **23 de diciembre de 2026 a las 00:00 UTC**, enviar el encabezado
`CommandCode-Session-Id` en cada solicitud a los tres endpoints del Provider API usados por GOAT,
Pro y Max:

- `POST https://api.commandcode.ai/provider/v1/chat/completions`
- `POST https://api.commandcode.ai/provider/v1/responses`
- `POST https://api.commandcode.ai/provider/v1/messages`

El valor debe ser **un identificador estable por conversación**: el mismo en todas las solicitudes
de una conversación y uno nuevo para la siguiente. Se acepta texto ASCII imprimible de **1 a 256
caracteres**. Sin el encabezado, el proveedor responde `HTTP 400 session_id_required` y no factura
la solicitud. El encabezado `CommandCode-Session-Id` tiene prioridad sobre otros encabezados de
sesión aceptados por el proveedor (Claude Code, Codex, OpenCode, etc.); los nombres de encabezado
no distinguen mayúsculas/minúsculas. Los endpoints `/v1/models` y `/v1/systemone` no requieren
sesión.

### 1.2 Estado local antes del hotfix

El servidor de proveedores de CHATSY STUDIO ya incluía el preset `commandcode` con sus tres
endpoints y su URL base, y el identificador `SystemProviderIds.commandcode`:

- `packages/provider-registry/src/providers/commandcode.ts`: `id: 'commandcode'`,
  `defaultChatEndpoint: 'openai-chat-completions'`, `endpointConfigs` para
  `anthropic-messages` (familia `anthropic`), `openai-chat-completions` (familia
  `openai-compatible`) y `openai-responses` (familia `openai`), todos contra
  `https://api.commandcode.ai/provider/v1`.
- `src/shared/utils/systemProviderId.ts` (líneas 23 y 99): `commandcode` ya presente.

Sin embargo, **el parche upstream no estaba implementado** en el árbol local:

- La búsqueda de `CommandCode-Session-Id` y de cualquier manejo de sesión de Command Code no
  devolvía coincidencias (tampoco en el commit upstream `8d6f351`, que no existe en los objetos
  Git locales).
- La infraestructura genérica de encabezados por conversación ya existía:
  `ProviderConfig.conversationHeader` (`src/main/ai/types/providerConfig.ts:20-23`),
  `SdkConfig.conversationHeader` (`src/main/ai/provider/sdkConfig.ts:19-20`) y su consumo en
  `buildAgentParams` y `resolveCompressionModel`. Solo el constructor de **OpenCode Go**
  (`buildOpenCodeGoConfig`, `src/main/ai/provider/config.ts:511-517`) declaraba
  `conversationHeader: 'x-opencode-session'`.
- `buildAgentParams` (`src/main/ai/runtime/aiSdk/params/buildAgentParams.ts:930-932`) y
  `resolveCompressionModel` (`src/main/ai/contextBuild/resolveCompressionModel.ts:82-88`)
  inyectaban el `conversation.id` crudo, sin validación de ASCII imprimible ni longitud.
- `AiStreamManager.streamPrompt` (`src/main/ai/streamManager/AiStreamManager.ts:1122-1127`)
  derivaba `conversation.id` únicamente de `usageContext.agentSessionId` o de `streamId`; una
  llamada de gateway sin registro de uso activo perdía la sesión del agente.
- `gatewayPromptOptions` (`src/main/features/apiGateway/prepareGatewayMessage.ts:266-284`) no
  propagaba `agentSessionId` como `conversationId`.

### 1.3 Cumplimiento de restricciones durante el diagnóstico

- Los 12 archivos objetivo estaban limpios en `git status` antes de la edición; las
  modificaciones concurrentes de EXTRA en otros archivos no se tocaron.
- No se reescribió el proveedor ni se modificó `packages/provider-registry`.
- No se modificó CHATSY HOME ni la arquitectura portable.
- No se añadieron dependencias (solo se usa `node:crypto`, ya disponible en el proceso principal).
- No se usaron credenciales reales ni se expuso información clínica.

**Diagnóstico:** el requisito de sesión de Command Code GOAT **no estaba cubierto**; se requería
adaptar el parche upstream.

## 2. Archivos afectados

### 2.1 Código de producción

| Archivo | Cambio |
|---|---|
| `src/main/ai/provider/conversationHeader.ts` (nuevo) | Constante `COMMAND_CODE_SESSION_HEADER = 'CommandCode-Session-Id'` y helper `buildConversationHeaders(header, conversationId)`; normaliza el valor solo para el encabezado de Command Code. |
| `src/main/ai/provider/config.ts` | Importa la constante; agrega el constructor `buildCommandCodeConfig` a la tabla de dispatch para proveedores que coincidan con el preset `commandcode` (`matchesPreset`); detecta un encabezado explícito del usuario y, si no existe, declara `conversationHeader: 'CommandCode-Session-Id'`. |
| `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts` | Usa `buildConversationHeaders` para el encabezado por conversación antes de `mergeHeaders` con los encabezados del llamador; cubre chat, agentes, streaming y reintentos/reparación. |
| `src/main/ai/contextBuild/resolveCompressionModel.ts` | Usa `buildConversationHeaders` en el middleware de configuración del modelo de compresión de contexto. |
| `src/main/ai/streamManager/AiStreamManager.ts` | Añade `conversationId?: string` a `streamPrompt` y prioriza `input.conversationId` sobre `usageContext.agentSessionId` y `streamId` al construir `conversation.id`. |
| `src/main/features/apiGateway/prepareGatewayMessage.ts` | Propaga `request.agentSessionId` como `conversationId` en `gatewayPromptOptions`, incluso cuando no hay un `usageContext` activo. |

### 2.2 Pruebas

| Archivo | Cambio |
|---|---|
| `src/main/ai/provider/__tests__/conversationHeader.test.ts` (nuevo) | 8 pruebas: preservación de OpenCode, valores válidos de 1 a 256 caracteres ASCII imprimibles, normalización determinista por SHA-256 de valores inválidos, UUID fresco para identificador vacío y persistencia real tras reabrir una conexión SQLite con `topic` y `agent_session`. |
| `src/main/ai/provider/__tests__/config.test.ts` | Bloque `Command Code session header`: los cuatro casos de adaptador/endpoint (`openai-compatible`, `openai`, `open-responses`, `anthropic`) declaran `conversationHeader`; encabezado explícito con distinta capitalización se preserva y suprime el valor por defecto. Se conservan las pruebas de OpenCode Go. |
| `src/main/ai/contextBuild/__tests__/resolveCompressionModel.test.ts` | Matriz de compresión para `x-opencode-session` y `CommandCode-Session-Id`, con sesión explícita y sin ella (incluye normalización de `会话`). |
| `src/main/ai/runtime/aiSdk/params/__tests__/buildAgentParams.test.ts` | Bloque `Command Code outbound requests`: los tres endpoints, estabilidad por tópico, normalización determinista, sesión fresca para id vacío, preservación de overrides del proveedor/llamador y aislamiento de otros proveedores en el mismo host. Se añade el escenario `Command Code repair` a la prueba de reparación/reintentos. |
| `src/main/ai/streamManager/__tests__/AiStreamManager.test.ts` | Prueba de conservación de la conversación del agente (`conversationId`) sin registro de uso activo. |
| `src/main/features/apiGateway/__tests__/anthropicAgent.integration.test.ts` | `activeTurn` controla la disponibilidad de uso; nueva prueba de integración que verifica sesiones Command Code estables a través de HTTP del gateway y de Pi Durable (transporte de objetos), para dos sesiones distintas y sin uso activo. |

### 2.3 Archivos no modificados intencionalmente

- `packages/provider-registry/src/providers/commandcode.ts` y `packages/provider-registry/data/providers.json`:
  el preset ya contiene endpoints y URL base correctos; el encabezado de sesión corresponde al
  constructor de proveedor en el proceso principal, no al registro.
- `src/shared/utils/systemProviderId.ts`: `commandcode` ya estaba generado.
- Todo lo relacionado con CHATSY HOME, almacenamiento portable, credenciales, migraciones,
  preferencias, dependencias y archivos modificados por EXTRA.

## 3. Cambios realizados

### 3.1 Helper de encabezado por conversación

`src/main/ai/provider/conversationHeader.ts` (nuevo, 16 líneas):

- Exporta `COMMAND_CODE_SESSION_HEADER = 'CommandCode-Session-Id'`.
- `buildConversationHeaders(header, conversationId)` devuelve `{ [header]: valor }`.
  - Si `header` **no** es `CommandCode-Session-Id`, devuelve `conversationId` sin modificar
    (preserva OpenCode Go y cualquier otro proveedor).
  - Si `header` es `CommandCode-Session-Id`, aplica `formatConversationHeaderValue`:
    1. `conversationId.trim()`; si queda vacío, genera `` `session-${randomUUID()}` `` (valor
       nuevo y válido para una sesión sin identificador).
    2. Si el valor recortado cumple `^[!-~]{1,256}$` (ASCII imprimible sin espacios, 1 a 256
       caracteres), lo devuelve tal cual.
    3. En cualquier otro caso, devuelve
       `` `session-${createHash('sha256').update(conversationId).digest('hex')}` ``: 72
       caracteres ASCII imprimibles, determinista para un mismo identificador de conversación
       (se hashea el valor original, sin recortar, igual que upstream).

La normalización se limita al encabezado de Command Code; no se agregó ningún pipeline paralelo
de encabezados ni dependencias nuevas.

### 3.2 Configuración del proveedor Command Code

`src/main/ai/provider/config.ts`:

- Importa `COMMAND_CODE_SESSION_HEADER` (línea 57).
- En la tabla de dispatch de `resolveProviderAiSdkConfig`, después de OpenCode Go, agrega
  `{ match: (p) => matchesPreset(p, SystemProviderIds.commandcode), build: withSelectedApiKey(buildCommandCodeConfig) }`
  (líneas 266-268). `matchesPreset` cubre tanto el proveedor canónico `commandcode` como
  proveedores derivados con `presetProviderId: 'commandcode'`.
- `buildCommandCodeConfig` (líneas 524-538):
  - Elige el constructor de adaptador según `ctx.aiSdkProviderId`: `open-responses` →
    `buildOpenResponsesConfig`; `openai-compatible` → `buildOpenAICompatibleConfig`; cualquier
    otro (`openai`, `anthropic`, etc.) → `buildGenericProviderConfig`. Esto conserva el
    enrutamiento correcto de chat completions, responses (con y sin familia declarada) y
    messages.
  - Inspecciona los encabezados resultantes (incluye `settings.extraHeaders` del proveedor) y
    detecta de forma **insensible a mayúsculas** si existe `CommandCode-Session-Id` con valor
    de texto no vacío tras `trim()`. Si existe, preserva la configuración explícita y **no**
    declara `conversationHeader`; si no existe, devuelve el config con
    `conversationHeader: 'CommandCode-Session-Id'`.

### 3.3 Rutas salientes cubiertas

| Ruta | Implementación | Comportamiento |
|---|---|---|
| Chat y agentes (streaming y no streaming) | `buildAgentParams` (`src/main/ai/runtime/aiSdk/params/buildAgentParams.ts:56,930-932`) | Construye `{ CommandCode-Session-Id: valorNormalizado }` con `buildConversationHeaders` y lo fusiona con `mergeHeaders(..., callerHeaders)`; los encabezados del llamador tienen prioridad. Al ser las mismas `options.headers` de la llamada, se conservan en reintentos, reparación de tool calls y reintentos de salida inválida. |
| Compresión de contexto | `resolveCompressionModel` (`src/main/ai/contextBuild/resolveCompressionModel.ts:15,87`) | El middleware `defaultSettingsMiddleware` aplica `buildConversationHeaders(sdkConfig.conversationHeader, conversation.id)` al modelo compresor. |
| Gateway API (HTTP y Pi Durable) | `prepareGatewayMessage.ts:281` y `AiStreamManager.ts:1088,1125` | `gatewayPromptOptions` envía `conversationId: request.agentSessionId` cuando existe sesión de agente (aunque no haya `usageContext` activo). `streamPrompt` usa `input.conversationId ?? input.usageContext?.agentSessionId ?? input.streamId`, por lo que la sesión del agente se mantiene estable entre solicitudes HTTP y transporte de objetos. |
| Otros proveedores (incluido OpenCode Go) | `conversationHeader.ts` y `buildOpenCodeGoConfig` sin cambios de comportamiento | `x-opencode-session` sigue recibiendo el `conversation.id` crudo; Command Code solo se activa por `matchesPreset(..., 'commandcode')`; un proveedor ajeno en el mismo host no recibe `CommandCode-Session-Id`. |
| Encabezados personalizados explícitos | `buildCommandCodeConfig` + `buildAgentParams` | Un `CommandCode-Session-Id` definido en `settings.extraHeaders` (cualquier capitalización, valor no vacío) se preserva y evita el valor por defecto; un encabezado del llamador en `requestOptions.headers` gana sobre el valor derivado de la conversación. Los valores vacíos o solo con espacios no suprimen el valor por defecto. |

### 3.4 Persistencia de la sesión

El encabezado se deriva de identificadores que ya persisten en SQLite y sobreviven al cierre y
reapertura de la aplicación:

- **Chats normales:** `PersistentChatContextProvider` (`src/main/ai/streamManager/context/PersistentChatContextProvider.ts:1107`)
  usa `conversation: { id: topicId, topicId }`; el `topicId` es la clave primaria de
  `topicTable.id` (`src/main/data/db/schemas/topic.ts:16`).
- **Sesiones de agente:** `AgentSessionRuntimeService`
  (`src/main/ai/agentSession/AgentSessionRuntimeService.ts:5188`) usa
  `conversation: { id: entry.sessionId, topicId: entry.topicId }`; `sessionId` es la clave
  primaria de `agentSessionTable.id` (`src/main/data/db/schemas/agentSession.ts:17`).
- **Compresión de contexto:** recibe el mismo `ConversationRef` de la conversación/sesión.
- Como la normalización de `CommandCode-Session-Id` es determinista para esos UUID persistidos,
  una nueva ejecución de CHATSY STUDIO sobre la misma base de datos produce el mismo valor de
  encabezado para la misma conversación/sesión (salvo un identificador vacío, que por diseño
  recibe un UUID nuevo).

### 3.5 Compatibilidad con restricciones

- Sin cambios en CHATSY HOME, almacenamiento portable, proveedores registrados, modelo de
  credenciales, migraciones ni preferencias.
- Sin dependencias propietarias de CherryAI ni dependencias nuevas de terceros.
- Sin exposición de credenciales ni de contenido clínico: el valor del encabezado es un `topicId`,
  un `sessionId` o un hash SHA-256 de un identificador no imprimible; no se registra en logs.
- Los archivos con modificaciones concurrentes de EXTRA permanecen intactos.

## 4. Resultados verificables

Ejecutado el **2026-12-20** en Windows con los binarios locales de `node_modules/.bin`
(`pnpm` no estaba en `PATH` en el entorno de ejecución).

### 4.1 Comandos y resultados

| Verificación | Comando | Resultado |
|---|---|---|
| Pruebas focalizadas (6 archivos) | `.\node_modules\.bin\vitest.cmd run --project main src/main/ai/provider/__tests__/config.test.ts src/main/ai/provider/__tests__/conversationHeader.test.ts src/main/ai/contextBuild/__tests__/resolveCompressionModel.test.ts src/main/ai/runtime/aiSdk/params/__tests__/buildAgentParams.test.ts src/main/ai/streamManager/__tests__/AiStreamManager.test.ts src/main/features/apiGateway/__tests__/anthropicAgent.integration.test.ts` | **6 archivos aprobados, 801 pruebas aprobadas** (`Test Files 6 passed (6)`, `Tests 801 passed (801)`, 36.22 s). |
| Pruebas de persistencia y gateway (5 archivos; incluye reejecución de `conversationHeader` tras formatear) | `.\node_modules\.bin\vitest.cmd run --project main src/main/ai/provider/__tests__/conversationHeader.test.ts src/main/features/apiGateway/__tests__/proxyStream.stream.test.ts src/main/features/apiGateway/__tests__/objectStream.startup.test.ts src/main/features/apiGateway/__tests__/proxyStream.promptCacheKey.test.ts src/main/features/apiGateway/__tests__/proxyStream.parse.test.ts` | **5 archivos aprobados, 227 pruebas aprobadas** (`Test Files 5 passed (5)`, `Tests 227 passed (227)`, 23.08 s). |
| Typecheck de proceso principal | `.\node_modules\.bin\tsrs.cmd --noEmit -p tsconfig.node.json --composite false` | **Código de salida 0**, sin errores. |
| Lint sobre archivos tocados | `.\node_modules\.bin\oxlint.cmd --deny-warnings <12 archivos tocados>` | **0 advertencias, 0 errores** (226 reglas, 8.1 s). |
| Formato sobre archivos tocados | `.\node_modules\.bin\oxfmt.cmd --check <12 archivos tocados>` | **Todos los archivos cumplen formato** (la primera pasada detectó un problema de formato en la prueba nueva; se corrigió con `oxfmt --write` y se repitió la verificación). |
| Espacios en blanco del diff | `git diff --check -- <archivos rastreados tocados>` | **Código de salida 0**, sin errores. |
| Estado Git de los archivos tocados | `git status --short -- <archivos tocados>` | 10 archivos rastreados modificados y 2 archivos nuevos (`conversationHeader.ts` y su prueba). Ningún archivo ajeno modificado por este hotfix. |

### 4.2 Matriz de cobertura funcional

| Requisito | Evidencia en pruebas | Resultado |
|---|---|---|
| Chat Completions, Responses y Messages | `buildAgentParams.test.ts` → `uses the topic across requests to ...` (URL `/chat/completions`, `/responses`, `/messages` y encabezado por tópico); `config.test.ts` → `Command Code session header` (constructores `openai-compatible`, `openai`, `open-responses`, `anthropic`). | **PASS** |
| Estabilidad por conversación y regeneración para una nueva | `buildAgentParams.test.ts` (mismo `topic-1` repetido conserva valor; `topic-2` cambia); `anthropicAgent.integration.test.ts` (dos sesiones de agente con valores distintos y repetidos en HTTP y Pi Durable). | **PASS** |
| Streaming, reintentos y reparación | `anthropicAgent.integration.test.ts` (gateway HTTP y Pi Durable `streamSimple`); `buildAgentParams.test.ts` → escenario `Command Code repair` y `valid after retrying invalid output`, donde cada intento conserva el mismo encabezado de sesión. | **PASS** |
| Compresión de contexto | `resolveCompressionModel.test.ts` → matriz `x-opencode-session` / `CommandCode-Session-Id` con sesión explícita y valor normalizado (incluido `会话` → `session-<sha256>`). | **PASS** |
| Gateway API | `anthropicAgent.integration.test.ts` → `keeps Command Code sessions across HTTP and Pi Durable without active usage`; además `proxyStream.*` (191 pruebas) y `objectStream.startup` (28 pruebas) aprobadas sin regresiones. | **PASS** |
| Encabezados personalizados explícitos | `config.test.ts` (capitalización `CommandCode-Session-Id` y `commandcode-session-id` en `extraHeaders`); `buildAgentParams.test.ts` (override de proveedor, override del llamador, valores vacíos/solo espacios no suprimen el valor derivado, `X-Other` se conserva). | **PASS** |
| Compatibilidad con OpenCode Go | `config.test.ts` → bloque `OpenCode Go session header`; `buildAgentParams.test.ts` (reparación con `x-opencode-session`); `resolveCompressionModel.test.ts` (`x-opencode-session` con y sin sesión explícita); `conversationHeader.test.ts` (encabezado ajeno sin transformar). | **PASS** |
| Identificadores válidos 1–256 ASCII imprimible y normalización determinista | `conversationHeader.test.ts` (valor válido, 256 caracteres, `会话`, 257 caracteres, salto de línea, espacio interno → `session-<sha256>` determinista y distinto por id; vacío → `session-<uuid>` válido y fresco); `buildAgentParams.test.ts` (mismos casos a través de la solicitud real). | **PASS** |
| Persistencia tras cerrar y reabrir | `conversationHeader.test.ts` → `reuses the persisted topic and agent session identifiers after reopening the database`: inserta `topic` y `agent_session`, calcula el encabezado, abre una nueva conexión SQLite de solo lectura sobre el mismo archivo, relee los ids persistidos y recalcula el mismo encabezado. Más el trazado de §3.4. | **PASS (automatizado)** |
| Aislamiento de otros proveedores | `buildAgentParams.test.ts` → `leaves unrelated compatible providers alone even on the same host` (proveedor genérico contra el mismo preset de endpoints no recibe el encabezado); pruebas previas de OpenCode Go intactas. | **PASS** |

### 4.3 Evidencia de persistencia de base de datos

La prueba de persistencia usa `setupTestDatabase()` con las migraciones reales, inserta una fila
en `topic` (`id: 'topic-persisted'`), una en `agent_workspace` y otra en `agent_session`
(`id: 'session-persisted'`), calcula el encabezado Command Code para ambos ids, abre una segunda
conexión `better-sqlite3` en modo solo lectura sobre el mismo archivo SQLite, verifica que los
ids siguen almacenados y comprueba que ambos encabezados calculados tras la reapertura son
idénticos a los previos. Resultado: **PASS** dentro de `conversationHeader.test.ts` (8 pruebas).

### 4.4 No verificado (declaración honesta)

- **Solicitud en vivo contra `api.commandcode.ai`:** no se ejecutó; no se usaron credenciales
  reales y el proveedor aún no aplica el rechazo `400 session_id_required` antes del
  2026-12-23 00:00 UTC. La verificación es por pruebas automatizadas contra el pipeline real de
  configuración/SDK/gateway y documentación oficial.
- **Cierre y reapertura manual de la aplicación empaquetada:** no se ejecutó un ciclo de interfaz
  gráfica; la persistencia se comprobó mediante la prueba de reapertura de SQLite y el trazado de
  los ids persistidos (`topic.id`, `agent_session.id`).
- **Suite completa del repositorio, build completo y validación Linux/macOS:** no ejecutados en
  este hotfix; se ejecutaron las suites focalizadas y el typecheck de Node indicados en §4.1.
- **Encabezado en solicitudes salientes de proveedores personalizados que apuntan manualmente al
  host de Command Code sin `presetProviderId`:** no se añade por diseño (igual que upstream); ver
  §5.

## 5. Riesgos residuales

| # | Riesgo | Nivel | Descripción y mitigación |
|---|---|---|---|
| 1 | Validación en vivo contra el proveedor pendiente | Medio | El requisito de Command Code entra en vigor el 2026-12-23 00:00 UTC. No se probó una solicitud real con API key (no se usaron credenciales reales). **Mitigación:** ejecutar una prueba de humo con una API key del propietario después de la fecha de entrada en vigor (o antes si el proveedor la aplica anticipadamente) en los tres endpoints y confirmar ausencia de `400 session_id_required`. |
| 2 | Identificador de conversación vacío no es estable entre solicitudes | Bajo | Si `conversation.id` es vacío o solo espacios, `buildConversationHeaders` genera `` `session-${randomUUID()}` `` nuevo por solicitud (comportamiento idéntico al upstream). En operación normal los chats usan `topic.id` y los agentes `agent_session.id`, ambos UUID no vacíos persistidos; solo aplica a llamadas sintéticas sin id. |
| 3 | Gateway externo sin sesión de agente usa un `streamId` por solicitud | Bajo | Las solicitudes externas al gateway que no pertenecen a una sesión de agente interna usan el `streamId` de esa solicitud como conversación, por lo que cada llamada directa recibe un valor nuevo. El proveedor acepta un valor nuevo por conversación y no hay regresión respecto al estado anterior (que no enviaba encabezado). Si un cliente requiere continuidad entre turnos por el gateway, debe usar el contexto de sesión de agente interno o el encabezado personalizado explícito. Es el mismo alcance del parche upstream. |
| 4 | Proveedor personalizado hacia `api.commandcode.ai` sin preset `commandcode` | Bajo | `buildCommandCodeConfig` solo se activa con `matchesPreset(provider, 'commandcode')` (id `commandcode` o `presetProviderId: 'commandcode'`). Un proveedor OpenAI-compatible creado manualmente contra el host de Command Code sin ese preset no recibe el encabezado automático. **Mitigación:** usar el preset integrado Command Code, declarar el preset en el proveedor derivado o configurar `CommandCode-Session-Id` explícito en `settings.extraHeaders`. Es el comportamiento esperado para no afectar proveedores ajenos. |
| 5 | Cobertura focalizada, no suite completa ni E2E de escritorio | Bajo | Se ejecutaron 10 archivos de prueba únicos (6 + 4 de gateway; `conversationHeader` se reejecutó tras formatear), typecheck de Node, lint y formato. No se ejecutó la suite completa ni un ciclo manual de cerrar/abrir la app empaquetada; la persistencia se validó con reapertura real de SQLite. **Mitigación:** incluir el gate completo en la validación previa a release. |
| 6 | Coexistencia con cambios concurrentes de EXTRA | Informativo | El árbol de trabajo contiene modificaciones no rastreadas/rastreadas de EXTRA en otros archivos; este hotfix solo modificó los 12 archivos listados en §2. **Mitigación:** no usar `git add -A` a ciegas; preparar solo los archivos del hotfix. No se hizo commit, push ni release. |
| 7 | Contenido del encabezado | Informativo | El valor es un `topicId`/`sessionId` opaco o `session-<sha256(id)>`, sin credenciales ni contenido clínico, y solo se envía al proveedor Command Code cuando ese proveedor es el seleccionado. No se agrega a logs. |

## 6. Procedimiento de reversión

Los cambios de este hotfix están **sin confirmar (uncommitted)** en el árbol de trabajo local; no
se hizo commit, push ni publicación de release. La reversión es exclusivamente de código: no hay
migraciones, cambios de preferencias, dependencias nuevas ni artefactos de release que deshacer.

1. Revertir los 10 archivos rastreados modificados (sin tocar archivos de EXTRA):

   ```powershell
   git restore -- `
     src/main/ai/provider/config.ts `
     src/main/ai/provider/__tests__/config.test.ts `
     src/main/ai/contextBuild/resolveCompressionModel.ts `
     src/main/ai/contextBuild/__tests__/resolveCompressionModel.test.ts `
     src/main/ai/runtime/aiSdk/params/buildAgentParams.ts `
     src/main/ai/runtime/aiSdk/params/__tests__/buildAgentParams.test.ts `
     src/main/ai/streamManager/AiStreamManager.ts `
     src/main/ai/streamManager/__tests__/AiStreamManager.test.ts `
     src/main/features/apiGateway/prepareGatewayMessage.ts `
     src/main/features/apiGateway/__tests__/anthropicAgent.integration.test.ts
   ```

2. Eliminar los archivos nuevos del hotfix:

   ```powershell
   Remove-Item -LiteralPath `
     src/main/ai/provider/conversationHeader.ts, `
     src/main/ai/provider/__tests__/conversationHeader.test.ts
   ```

   Si también se desea retirar este documento: `Remove-Item -LiteralPath docs/chatsy/HOTFIX_001_GOAT_SESSION.md`.

3. **No usar** `git restore .`, `git reset --hard`, `git clean` ni comandos equivalentes: hay
   cambios concurrentes de EXTRA sin confirmar en el árbol.

4. Si en el futuro estos cambios se confirman localmente y se necesita revertir el commit:
   `git revert <hash-del-commit>` (el hotfix no requiere revertir migraciones ni datos).

5. Verificación posterior a la reversión:

   ```powershell
   git grep -n "CommandCode-Session-Id" -- src
   .\node_modules\.bin\tsrs.cmd --noEmit -p tsconfig.node.json --composite false
   ```

   `git grep` debe devolver 0 coincidencias en `src` y el typecheck debe terminar con código 0.
   El proveedor Command Code volverá a no enviar `CommandCode-Session-Id` y, a partir del
   2026-12-23 00:00 UTC, sus solicitudes fallarán con `400 session_id_required`.

## 7. Veredicto final

**PATCHED AND VERIFIED**

- **No fue ALREADY COMPLIANT:** el requisito no estaba implementado antes de este hotfix; no
  existían coincidencias de `CommandCode-Session-Id` ni constructor de sesión para el preset
  `commandcode`, y el commit upstream `8d6f351` no estaba en el repositorio local.
- **No fue BLOCKED:** se portaron los cambios funcionales del parche upstream a la arquitectura
  actual de CHATSY STUDIO sin credenciales reales, sin dependencias nuevas y sin tocar las
  restricciones del propietario.
- **Evidencia:** 6 archivos de prueba / 801 pruebas aprobadas en la ejecución focalizada, más
  5 archivos / 227 pruebas en la ejecución de persistencia y gateway (incluida la reejecución
  tras formatear la prueba nueva), `typecheck:node` con salida 0, `oxlint --deny-warnings` con
  0 advertencias y 0 errores, `oxfmt --check` correcto en los 12 archivos tocados y
  `git diff --check` sin errores.
- **Condición de seguimiento:** la prueba real contra el proveedor posterior al
  2026-12-23 00:00 UTC queda pendiente por falta de credenciales en este entorno y se documenta
  como riesgo residual #1. No se realizó commit, push ni publicación de release.

### Lista de verificación de cierre

- [x] Diagnóstico inicial del estado local y confirmación de ausencia del parche.
- [x] Implementación de `CommandCode-Session-Id` estable por conversación/sesión de agente.
- [x] Compatibilidad verificada para chat completions, responses, messages, compresión de
      contexto, streaming, reintentos y gateway.
- [x] Encabezados personalizados explícitos preservados (proveedor y llamador, sin distinguir
      mayúsculas/minúsculas).
- [x] Compatibilidad con OpenCode Go preservada.
- [x] Identificadores válidos de 1 a 256 caracteres ASCII imprimibles con normalización
      determinista (SHA-256 para valores no válidos; UUID fresco solo cuando no hay id).
- [x] Persistencia de sesión verificada mediante reapertura de SQLite con `topic` y
      `agent_session` (más trazado de ids persistidos).
- [x] Pruebas unitarias, integración, typecheck y lint ejecutados y aprobados.
- [x] Restricciones respetadas: sin reescribir el proveedor, sin tocar CHATSY HOME ni la
      arquitectura portable, sin dependencias propietarias de CherryAI, sin interferir con
      EXTRA, sin credenciales ni datos clínicos, sin actualización masiva de upstream y sin
      releases.
- [ ] Prueba de humo en vivo contra Command Code con credenciales del propietario (pendiente;
      requiere API key y, para el rechazo del proveedor, la fecha de entrada en vigor).

## Anexo A. Correspondencia con el parche upstream

- **Commit de referencia:** `8d6f35141b37b7037663c8c1e268495d7b52c04d` (PR `#28652`, issue
  `#28636`). El commit no existía en el clon local; el diff se consultó desde el repositorio
  oficial de CherryHQ/cherry-studio y la documentación pública de Command Code.
- **Portado funcionalmente equivalente:**
  - Nuevo `src/main/ai/provider/conversationHeader.ts`.
  - `src/main/ai/provider/config.ts`: dispatch por preset `commandcode`, constructor
    `buildCommandCodeConfig`, detección explícita del encabezado y declaración de
    `conversationHeader`.
  - `src/main/ai/contextBuild/resolveCompressionModel.ts`: uso del helper en el middleware.
  - `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts`: uso del helper antes de fusionar
    encabezados del llamador.
  - `src/main/ai/streamManager/AiStreamManager.ts`: `conversationId` opcional en `streamPrompt`
    y prioridad `conversationId ?? usageContext.agentSessionId ?? streamId`.
  - `src/main/features/apiGateway/prepareGatewayMessage.ts`: propagación de
    `conversationId: request.agentSessionId`.
- **Adaptaciones locales:**
  - El árbol CHATSY ya difiere de la base upstream en `config.ts` por el aislamiento de Cherry
    Cloud/CherryAI de v0.1.2; el parche se insertó en los puntos equivalentes sin modificar ese
    aislamiento.
  - Las pruebas upstream se adaptaron a los fixtures y mocks locales; se añadió
    `conversationHeader.test.ts` para cubrir explícitamente la normalización 1–256 y la
    persistencia con reapertura de SQLite, no incluida como prueba separada en el parche
    upstream.
  - No se modificó el registro de proveedores ni `providers.json`; el parche upstream tampoco
    requiere cambios ahí.



