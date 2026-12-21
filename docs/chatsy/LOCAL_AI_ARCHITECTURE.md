# CHATSY STUDIO — LOCAL AI / BYOLLM: arquitectura

> **MISIÓN 019 — NOVA.** Fase D: diseño de LOCAL AI sobre la arquitectura existente.
> **Baseline:** CHATSY STUDIO v0.3.1 (`b5393e94f1`), rama de trabajo `mission019-final-architecture` sobre `d80bbb3bf0`.
> **Estado:** diseño y contrato documental. No se añadieron proveedores, rutas, tablas, migraciones ni cadena de interfaz. Nada descrito aquí está implementado ni validado en ejecución.
> **Documentos relacionados:** [LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md), [LOCAL_AI_CONNECTION_WIZARD_SPEC.md](LOCAL_AI_CONNECTION_WIZARD_SPEC.md), [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md), [LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md](LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md), [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md), [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md), [CHATSY_HOME_DECOUPLING_PLAN.md](CHATSY_HOME_DECOUPLING_PLAN.md), [FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md](FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md).

## 1. Principios

1. **BYOLLM (Bring Your Own Large Language Model).** El propietario aporta su propio modelo, motor y servidor; CHATSY STUDIO no exige un servicio propio, ni CHATSY HOME, ni una suscripción, ni un backend en la nube.
2. **Reutilizar antes que crear.** Se reutilizan `ProviderService`, `ModelService`, `ProviderRegistryService`, `user_provider`, `user_model`, los diálogos de modelos, el diagnóstico de conexión, el registro de uso, el Credential Vault, el catálogo de presets y los patrones de Configuración. No se crea un segundo subsistema de proveedores.
3. **Honestidad de capacidades.** Ninguna capacidad se declara por el nombre del modelo, el puerto o la semejanza de API; se usan estados explícitos (`VERIFIED`, `DECLARED`, `UNSUPPORTED`, `UNKNOWN`, `NOT TESTED`).
4. **Frontera de red mínima.** Solo se contacta el endpoint configurado por el propietario. No hay escaneos de puertos, subredes, descubrimiento multicast/mDNS ni contactos a hosts no configurados.
5. **Sin instalación ni descarga automática.** El asistente no instala motores ni descarga modelos sin consentimiento explícito y sin mostrar origen, tamaño, hash y destino.
6. **Portabilidad primero.** La configuración se guarda en `chatsy-data` (SQLite principal y vault), sin rutas absolutas de archivos ni identificadores de hardware; cambiar de letra de unidad o mover la carpeta portable no rompe la configuración.
7. **Sin permisos adicionales por ser local.** Una IA local tiene las mismas restricciones de herramientas, agentes, MCP, adjuntos y Knowledge Bases que cualquier proveedor remoto.
8. **Sin fallback cloud no autorizado.** Un error local o de LAN nunca se reintenta silenciosamente en un proveedor remoto.
9. **Independencia de producto.** CHATSY HOME no es un preset privilegiado, ni un destino de onboarding, ni una dependencia; si el usuario quiere usarlo, lo agrega como cualquier otro servidor.
10. **Privacidad declarada con límites.** La inferencia en el mismo equipo o en una LAN autorizada reduce la exposición frente a terceros, pero no garantiza privacidad absoluta ante un equipo comprometido, una LAN hostil o un servidor administrado por terceros.

## 2. Línea base existente y brechas verificadas

### 2.1 Lo que ya existe

| Componente | Evidencia | Uso propuesto |
|---|---|---|
| Proveedores y modelos en SQLite | `src/main/data/db/schemas/userProvider.ts`, `userModel.ts` (PK de modelo `providerId::modelId`, FK con `ON DELETE CASCADE`) | Almacenar configuración LOCAL AI y modelos sin tablas paralelas |
| Servicios de proveedores | `src/main/data/services/ProviderService.ts` (`create`, `update`, `delete`, `addApiKey`, `resolveApiKey`, `move`) | Crear/editar/duplicar/deshabilitar/eliminar; reutilizar cifrado de secretos |
| Servicios de modelos | `src/main/data/services/ModelService.ts` (`reconcileForProvider`, `filterReconcileRemovals`, `bulkUpdate`) | Sincronizar modelos, agregar modelos manuales, parámetros por modelo |
| Registro de proveedores | `packages/provider-registry`, `ProviderRegistryService` | Metadatos declarados, merge de endpoints y resolución de presets |
| Presets locales existentes | `ollama`, `lmstudio`, `ovms`, `omlx`, `rapid-mlx`, `gpustack` en `packages/provider-registry/src/providers/` | Punto de partida y validación de compatibilidad; no son prueba de compatibilidad futura |
| Detección de modelos | `src/main/ai/provider/listModels.ts`: Ollama `/api/tags` + `/api/show`, LM Studio `/api/v1/models`, oMLX `/v1/models/status`, OVMS `/v1/config`, fallback OpenAI-compatible `/models` | Adaptar y ampliar con evidencia; no asumir metadatos ausentes |
| Prueba de conexión | `ai.provider.model.check`, `useProviderConnectionCheck`, `checkModelsHealth` | Reutilizar como base del diagnóstico y de la prueba de generación |
| UI de Configuración | `ProviderSettingsPage`, `ProviderEditorDrawer`, `ProviderApiSetupDialog`, `AddModelDrawer`, `EditModelDrawer` | Reutilizar componentes y patrones; nueva sección LOCAL AI sin duplicar lógica |
| Credential Vault | `vaultCore.ts`, `credentialVault.ts`, `providerSecrets.ts` (`chatsy:provider:<providerId>:api_keys:v1`) | Custodia de autenticación opcional; fallo cerrado al bloqueo |
| Red segura | `remoteUrlSafety.ts`, `remoteFetch.ts`, `pinnedDispatcher.ts`, `redaction.ts`, `NetworkService` | Base para fetch con pinning DNS, TLS, redirecciones y diagnóstico; requiere adaptación para streaming y política LOCAL AI |
| Rutas portables | `src/main/core/paths/pathRegistry.ts`, `constants.ts` | Persistencia portable y cambio de letra de unidad |
| Uso y errores | `ai_usage_record`, `executionFailure` | Enlace de observaciones y recibos del registro universal sin duplicar tokens/costo |

### 2.2 Brechas confirmadas

- Presets existentes sin `llama.cpp`, `vllm`, `localai`, `jan`, `basalt`, `strata` ni otros motores prioritarios/admitidos; hoy solo se pueden usar como proveedor custom.
- `customProviderCreation.ts` limita los endpoints personalizados a un subconjunto (chat OpenAI, Responses, Anthropic, Google y dos de imagen); no permite declarar Ollama nativo, embeddings, audio u otros endpoints de la matriz.
- La detección de capacidades en endpoints OpenAI-compatible genéricos no devuelve capabilities/modalities/context window; no existe prueba de tool calling, structured output, visión ni embeddings.
- No existe un asistente de creación de proveedor local (solo un diálogo posterior de API key/modelos/verificación).
- No hay almacenamiento persistente y auditable de evidencia de capacidades por modelo.
- La sincronización de modelos solo ocurre cuando el proveedor no tiene modelos; no hay reconciliación periódica explícita ni tratamiento consistente de modelos retirados/manuales.
- No existe clasificación explícita del endpoint (mismo equipo / LAN / remoto) ni un flujo de consentimiento de red privada para LOCAL AI.
- No hay CLI/wizard neutral para agregar CHATSY HOME como servidor ordinario; el único camino actual es el seeding/onboarding que se retira en el desacoplamiento.

## 3. Arquitectura propuesta

```mermaid
flowchart LR
  subgraph UI["Renderer — Configuración / LOCAL AI"]
    WIZ["Connection Wizard"]
    LIST["Lista LOCAL AI"]
    EDIT["Editor de proveedor / modelos"]
    DIAG["Diagnóstico y capacidades"]
  end

  subgraph MAIN["Proceso principal"]
    CONTRACT["Contrato LOCAL AI"]
    PROV["ProviderService + ModelService"]
    ADAPTER["Adaptadores de protocolo y listModels"]
    PROBE["Servicio de diagnóstico y pruebas de capacidad"]
    CAP["Evidencia de capacidades"]
    NET["Política de red LOCAL AI + fetch con pinning"]
    VAULT["Credential Vault"]
    REG["ExecutionContextCapture / Universal Registry"]
  end

  WIZ --> CONTRACT
  LIST --> PROV
  EDIT --> PROV
  DIAG --> PROBE
  CONTRACT --> PROV
  CONTRACT --> ADAPTER
  CONTRACT --> PROBE
  PROBE --> ADAPTER
  PROBE --> NET
  ADAPTER --> NET
  PROBE --> CAP
  PROV --> VAULT
  PROV --> CAP
  MAIN --> REG
```

### 3.1 Componentes

| Componente | Responsabilidad | Tipo |
|---|---|---|
| **LOCAL AI Contract** (tipos compartidos entre procesos) | DTOs de perfil, endpoint, protocolo, modelo, estado de capacidad y diagnóstico; sin secretos | Nuevo, delimitado |
| **ProviderService / ModelService** | Persistencia, CRUD, claves, reconciliación | Reutilizado |
| **Local AI capability evidence** | Registrar estados de capacidad con fuente, sonda, fecha y huella de endpoint | Nuevo, mínimo |
| **Adaptadores de protocolo** | `listModels`, prueba de chat/streaming, embeddings, detección de protocolo; por familia (Ollama, OpenAI-compatible, LM Studio, oMLX, OVMS, etc.) | Adaptado/nuevo en `src/main/ai/provider` o módulo dedicado |
| **Servicio de diagnóstico** | Fases DNS/TCP/TLS/HTTP/auth/modelos/generación; cancelación, timeouts y errores saneados | Nuevo sobre `NetworkService`/fetch seguro |
| **Política de red LOCAL AI** | Clasificación local/LAN/remoto, consentimiento de red privada, bloqueo SSRF/DNS rebinding, límites | Nuevo en utilidades de red; reutiliza primitivas existentes |
| **LOCAL AI UI** | Sección propia de Configuración, lista, wizard, editor, modelos y capacidades | Nueva sobre patrones existentes |
| **Universal Registry capture** | Recibos inmutables de ejecución y observaciones de rendimiento | Diseño de DIESEL; integración futura |

### 3.2 Flujo de datos

1. El propietario abre **Configuración → LOCAL AI** y elige «Conectar IA local».
2. El wizard (renderer) envía solo DTOs validados al proceso principal; nunca recibe claves desplegadas ni secretos.
3. El proceso principal valida la URL, clasifica el transporte, ejecuta las pruebas de red con el cliente seguro y consulta el vault cuando se requiere autenticación.
4. Al guardar, `ProviderService.create` crea el proveedor en estado deshabilitado; `ModelService` crea los modelos elegidos y guarda los parámetros; la evidencia de capacidades se registra en la tabla nueva.
5. Las conversaciones usan el mismo camino de inferencia existente (`ProviderService` + adaptador) y el mismo registro de uso; no hay un camino privilegiado para LOCAL AI.
6. Cuando el propietario lo habilite, cada intento puede producir un recibo para el Universal Provider Registry y TASTE ENGINE, sin contenido de conversación.

## 4. Modelo de configuración y datos

### 4.1 Reutilización de `user_provider`

| Campo existente | Uso LOCAL AI | Notas |
|---|---|---|
| `providerId` | UUID para proveedores nuevos; `chatsy-home` solo como identificador histórico de filas existentes | Nunca se reescribe al migrar; conserva las referencias |
| `presetProviderId` | `null` para proveedor personalizado; preset existente si el usuario elige uno conocido | No se crean presets nuevos sin pruebas |
| `name` | Nombre personalizado del proveedor (editable, sin privilegios ni i18n obligatoria) | Puede repetirse? Se recomienda unicidad visual y se valida sin bloquear edición |
| `endpointConfigs` | `baseUrl` por tipo de endpoint, URLs de modelos si aplica, dialecto/adapterFamily | Validación de URL en proceso principal; sin credenciales embebidas |
| `defaultChatEndpoint` | Endpoint de chat por defecto | Debe pertenecer a los configurados |
| `apiKeys` | Claves opcionales cifradas por `providerSecrets` | Metadatos `id`, `label`, `isEnabled` visibles enmascarados |
| `authConfig` | Opcional: API key Bearer, encabezado personalizado, sin autenticación | Solo si contiene secreto se cifra; nunca en claro |
| `providerSettings` | Metadatos LOCAL AI: `localAi: { engineHint, notes, createdBy: 'local-ai-wizard' }`, sin secretos | El hint no prueba compatibilidad; bandera de origen para auditoría |
| `isEnabled` | Deshabilitado al crear; el wizard o el propietario lo habilita tras prueba satisfactoria | No se auto-habilita en segundo plano |
| `orderKey` | Orden del usuario; sin prioridad especial para CHATSY HOME | Se elimina la prioridad heredada |

### 4.2 Reutilización de `user_model`

Campos usados: `modelId` (wire ID exacto), `presetModelId`, `capabilities`, `inputModalities`/`outputModalities`, `endpointTypes`, `contextWindow`, `maxInputTokens`, `maxOutputTokens`, `supportsStreaming`, `reasoning`, `parameters`, `customParameters`, `pricing`, `isEnabled`, `isHidden`, `isDeprecated`, `notes`.

Reglas:

- El `modelId` es exactamente el ID enviado al endpoint (`wireModelId`), sensible a mayúsculas; no se canonicaliza ni se recorta para deduplicar.
- Los valores declarados por el usuario o por metadatos del servidor usan los campos existentes; no se inventan capacidades.
- Los modelos agregados manualmente se marcan con identidad propia y no son eliminados por una reconciliación automática.
- Los parámetros individuales por modelo (temperatura, top_p, contexto, esfuerzo de razonamiento cuando exista, etc.) usan `parameters`/`customParameters` existentes; no se crean campos paralelos.

### 4.3 Evidencia de capacidades (nueva, mínima)

Se propone una tabla aditiva en la base principal, propiedad del workstream de núcleo LOCAL AI en la misión de implementación:

```text
local_ai_capability_evidence
  id                    TEXT PK (uuid)
  provider_id           TEXT NOT NULL  -- FK lógica a user_provider.providerId
  model_id              TEXT NOT NULL  -- wireModelId exacto
  capability            TEXT NOT NULL  -- chat|streaming|reasoning|tool_calling|structured_output|
                                        -- vision|embeddings|context_window|multimodality
  state                 TEXT NOT NULL  -- VERIFIED|DECLARED|UNSUPPORTED|UNKNOWN|NOT_TESTED
  value_json            TEXT           -- p. ej. ventana de contexto, modalidades
  source                TEXT NOT NULL  -- operator_declared|provider_metadata|registry_declared|probe
  probe_id              TEXT           -- identificador de la sonda ejecutada
  probe_version         TEXT
  tested_at             INTEGER        -- ms UTC; NULL si no se ejecutó sonda
  endpoint_fingerprint  TEXT           -- SHA-256/HMAC del origen+protocolo saneados; sin ruta/query
  note_sanitized        TEXT           -- diagnóstico breve, sin secretos ni contenido
  created_at            INTEGER NOT NULL
  superseded_at         INTEGER        -- si se reemplazó por otra evidencia
```

- Es **append-only**: cada verificación agrega fila; la evidencia vigente es la última no reemplazada por `(provider_id, model_id, capability)`.
- La evidencia se invalida cuando cambian el endpoint, el protocolo, el `modelId` o la versión de la sonda; nunca se traslada silenciosamente a otro modelo.
- Al eliminar el proveedor o el modelo, las evidencias se eliminan en cascada lógica; nunca contienen prompts, respuestas, tokens ni credenciales.
- El DDL anterior es lógico; su creación real requiere migración aditiva con snapshot previo y pruebas. No se ejecutó en esta misión.

### 4.4 Persistencia portable

- Todo dato reside en la base SQLite principal bajo `chatsy-data/profile/Data` y los secretos en `chatsy-data/credentials/vault.json`; no se usan rutas absolutas de workspace.
- El endpoint configurado es una URL (no una ruta de disco); mover la carpeta o cambiar la letra de unidad no invalida la configuración.
- La evidencia de capacidades es portable con la base, pero la conectividad y el transporte se recalculan en cada diagnóstico; nunca se asume que un `localhost` de otra máquina sea el mismo servidor.
- La configuración de LOCAL AI no se sincroniza automáticamente entre dispositivos en esta misión; cualquier sincronización futura requerirá contrato propio y exclusión de secretos.

## 5. Motores y compatibilidad

### 5.1 Prioridad

| Prioridad | Motor / endpoint | Preset existente | Qué falta verificar antes de declarar compatibilidad |
|---|---|---|---|
| 1 | `llama.cpp` (llama-server) | No | Protocolo OpenAI-compatible concreto, `/v1/models`, `/props`, streaming, cancelación y capacidades reales según versión |
| 1 | Ollama | Sí (`ollama`, `http://localhost:11434`, `ollama-chat` + Anthropic Messages, auth opcional) | Endpoints nativos, `/api/tags`, `/api/show`, chat/streaming, herramientas y embeddings; compatibilidad por versión |
| 1 | LM Studio | Sí (`lmstudio`, `http://localhost:1234`, OpenAI Chat Completions + Anthropic Messages, auth opcional) | `/api/v1/models` y `/v1/models`, streaming, tools, visión, contexto; validación local |
| 1 | OpenAI-compatible endpoints | Presets equivalentes y proveedor custom | Descubrimiento `GET {base}/models`; capacidades sin metadatos quedan `UNKNOWN`/`NOT TESTED` |
| 2 | `vLLM` | No | Endpoints OpenAI-compatibles, metadatos extendidos de `/v1/models`, contexto, tools, streaming y auth; sin suposiciones |
| 2 | `LocalAI` | No | Rutas OpenAI-compatibles, embeddings, modelos y auth; verificar versión |
| 2 | `Jan` | No | Protocolo/endpoint expuesto por el servidor; no asumir compatibilidad por ser compatible «de nombre» |
| 2 | Intel OVMS | Sí (`ovms`, `http://localhost:8000/v3/`, OpenAI Chat Completions, auth opcional) | `/v1/config`, chat, streaming y modelos; el preset no sustituye prueba real |
| 2 | GPUStack | Sí (`gpustack`, sin URL por defecto, OpenAI Chat Completions, auth opcional) | Descubrimiento, auth, streaming, tools y contexto |
| 2 | oMLX | Sí (`omlx`, `http://localhost:8000`, OpenAI Responses/Chat + Anthropic Messages, auth opcional) | `/v1/models/status`, filtros de modelos, streaming y capacidades |
| 2 | Rapid-MLX | Sí (`rapid-mlx`, `http://localhost:8000`, OpenAI Chat/Responses + Anthropic Messages, auth opcional) | Modelos, protocolo seleccionado, streaming y capacidades; comparte puerto con otros presets y debe advertirse colisión |
| 2 | Basalt | No | Endpoint, protocolo, autenticación y capacidades desconocidos hasta verificación; no se inventan datos |
| 2 | Strata | No | Igual: sin endpoint ni protocolo asumidos; solo mediante configuración manual y pruebas |
| 3 | Otros endpoints personalizados | Proveedor custom | El usuario aporta URL, protocolo y auth; se probarán según el contrato |

**Regla de compatibilidad:** la existencia de un preset, un puerto conocido o una respuesta parecida a `/v1/models` **no** declara compatibilidad verificada. La compatibilidad se declara únicamente con pruebas reproducibles de la misión de implementación (descubrimiento, generación, streaming, cancelación, capacidades) y con la versión del motor registrada.

### 5.2 Presets existentes y puertos

- Ollama `http://localhost:11434`, LM Studio `http://localhost:1234`, OVMS `http://localhost:8000/v3/`, oMLX/Rapid-MLX `http://localhost:8000` y GPUStack sin URL por defecto. La coincidencia de puertos (8000) entre oMLX, Rapid-MLX y OVMS exige advertencia en el wizard, no autodetección.
- No se agregaron presets nuevos en MISIÓN 019. Cualquier preset futuro debe justificar compatibilidad probada y pasar revisión del catálogo.

## 6. Modelos: descubrimiento, sincronización y alta manual

### 6.1 Descubrimiento

| Familia | Estrategia de descubrimiento | Metadatos que pueden declararse | Estado si no hay metadatos |
|---|---|---|---|
| Ollama | `GET /api/tags`; `POST /api/show` por modelo (solo si el servidor responde) | Nombre, ventana de contexto, capacidades declaradas (p. ej. thinking/tools/vision/embedding) | Campos faltantes `UNKNOWN`; no se inventan |
| LM Studio | `GET /api/v1/models` con fallback `GET /v1/models` si existe (verificar) | Contexto máximo, tools, visión, embedding según versión | Campos faltantes `UNKNOWN` |
| oMLX | `GET /v1/models/status` (preset existente) | Tipo llm/vlm/markitdown, contexto, tokens, visión | Filtrar diffusion/ocultos según contrato existente; validar |
| OVMS | `GET /v1/config` (preset existente) | Modelos registrados | Sin estado de capacidades; `UNKNOWN`/`NOT TESTED` |
| OpenAI-compatible genérico (llama.cpp, vLLM, LocalAI, custom) | `GET {base}/models` | IDs de modelo; metadatos solo si el servidor los expone y se validan | Capacidades `UNKNOWN`; no asumir tools/vision/contexto |
| Basalt, Strata, Jan | Sin supuestos | Solo lo que devuelva el servidor tras configurar protocolo | Todo sin declarar queda `UNKNOWN`/`NOT TESTED` |

### 6.2 Reconciliación

- Se reutiliza `ModelService.reconcileForProvider` con vista previa y confirmación del propietario.
- Se preservan los modelos agregados manualmente, los defaults del usuario y los modelos con edición local; nunca se borra un modelo con referencias activas sin confirmación.
- Un modelo desaparecido del servidor se muestra como no disponible/obsoleto; no se elimina silenciosamente ni se sustituye por otro ID canónico.
- El resultado de la reconciliación no altera por sí solo las evidencias de capacidad; si cambia el `modelId`, la evidencia anterior no aplica al nuevo.
- La sincronización no descarga archivos de modelo; solo consulta la lista de modelos del servidor configurado.

### 6.3 Alta manual y parámetros por modelo

- El propietario puede agregar un modelo manualmente cuando el descubrimiento falle o no liste el modelo; escribe el `wireModelId` exacto y declara solo las capacidades que conozca (quedan `DECLARED`) o deja `UNKNOWN`.
- Los parámetros por modelo se editan con los diálogos existentes (`EditModelDrawer`/`ModelBasicFields`): contexto, tokens máximos, streaming, razonamiento, modalidades, parámetros custom, precio opcional.
- Los valores numéricos se validan contra rangos; `contextWindow` no se rellena con 0 ni con un valor por defecto no verificado.

## 7. Capacidades y estados

### 7.1 Capacidades exigidas y su significado

| Capacidad | Qué se verifica | Cómo se prueba (cuando el usuario lo autoriza) |
|---|---|---|
| **Chat** | El endpoint acepta una solicitud de generación de texto y devuelve una respuesta | Solicitud mínima con prompt sintético corto |
| **Streaming** | La respuesta incremental se entrega por el protocolo esperado | Solicitud con streaming activado; observar primer chunk y cierre |
| **Reasoning** | El modelo/protocolo expone un canal o campo de razonamiento reconocible | Respuesta con campo/partes de razonamiento; no se prueba la «cognición interna» |
| **Tool calling** | El endpoint acepta definiciones de herramientas y puede devolver una llamada estructurada | Envío de una herramienta inocua de prueba; **no se ejecuta** la herramienta |
| **Structured output** | El modelo acepta una restricción de esquema/formato y devuelve JSON válido | Solicitud con esquema sintético; se valida el JSON, no el contenido semántico |
| **Vision** | El endpoint acepta imagen como entrada | Envío de imagen sintética pequeña con consentimiento explícito |
| **Embeddings** | El endpoint de embeddings responde con vector(es) y dimensión estable | Llamada de embeddings con texto sintético |
| **Context window** | Valor numérico declarado o informado por el servidor | No se valida con una prueba destructiva de contexto completo; se registra fuente (`provider_reported`, `configured`) y solo se marca `VERIFIED` si una sonda acotada confirma el límite declarado en la versión probada |
| **Multimodalidad** | Combinaciones de entrada/salida (texto, imagen, audio, video) | Prueba por modalidad con consentimiento; cada combinación se registra por separado |

### 7.2 Semántica de estados

| Estado | Definición | Regla |
|---|---|---|
| `VERIFIED` | Una sonda explícita, con versión e identidad de modelo/endpoint, obtuvo evidencia positiva | Válida solo para ese `providerId` + `wireModelId` + endpoint + protocolo + versión de sonda; se invalida al cambiar cualquiera |
| `DECLARED` | El propietario o metadatos del servidor/catálogo declaran la capacidad, sin sonda positiva | Se muestra como declaración, no como prueba |
| `UNSUPPORTED` | Existe evidencia negativa explícita (error documentado de capacidad no soportada o metadato autoritativo que la marque falsa) | La ausencia de un campo o un error genérico **no** produce `UNSUPPORTED` |
| `UNKNOWN` | No hay información suficiente o el resultado es ambiguo/expirado | Se muestra como desconocido; nunca se infiere por nombre de modelo |
| `NOT TESTED` | La capacidad forma parte del contrato esperado o fue declarada, pero no hay sonda ejecutada | Se muestra como pendiente de prueba; no se presenta como soportada |

- Un timeout, error de red, error de autenticación o error 5xx durante una sonda produce un resultado **inconcluyente**: no convierte la capacidad en `UNSUPPORTED`; se conserva el estado previo y se registra el intento sanitizado.
- Una prueba positiva aislada no es garantía universal: la UI muestra fecha, versión de sonda y alcance.
- La matriz de capacidades es por modelo y por endpoint; no se comparte entre modelos distintos aunque compartan servidor.

## 8. Diagnóstico, prueba de generación y operaciones

### 8.1 Diagnóstico de conexión

Fases ordenadas, cancelables y con timeout por fase:

1. Validación sintáctica de URL y clasificación de transporte (`mismo_equipo` para loopback, `lan` para rango privado autorizado, `remoto` para Internet; `indeterminado` si no se puede resolver).
2. Resolución DNS con fijación de IP (sin consultar servicios externos no configurados).
3. TCP/conexión al host y puerto configurados.
4. TLS (si HTTPS): validación estricta de certificado y cadena; nunca se desactiva la verificación.
5. HTTP y autenticación: código de estado, redirecciones controladas, cabeceras saneadas.
6. Descubrimiento de modelos: llamada al endpoint de modelos correspondiente.
7. Resultado: tabla de fases con `PASS`/`FAIL`/`BLOCKED`/`NOT TESTED`, causa saneada y siguiente acción.

### 8.2 Prueba de generación

- Solo con consentimiento del propietario; se advierte si el endpoint es remoto o de un servidor de terceros y si puede generar costo.
- Prompt sintético mínimo, sin datos del usuario; timeout configurable; resultado saneado (sin guardar respuesta completa por defecto; solo estado, duración y métricas básicas).
- Permite probar streaming y cancelación de forma explícita; muestra cancelación como resultado `CANCELLED`, no como error.
- No ejecuta herramientas reales ni habilita permisos; si se prueba tool calling se usa una herramienta inerte.
- Un fallo no guarda automáticamente el proveedor como conectado ni activa fallback.

### 8.3 Operaciones del proveedor

| Operación | Comportamiento deseado |
|---|---|
| Crear | `ProviderService.create` inserta deshabilitado; los datos solo se activan tras confirmación del wizard o edición |
| Editar | Nombre, endpoint, protocolo, auth, default endpoint; cambios de endpoint invalidan evidencias de capacidad dependientes del endpoint |
| Duplicar | Nuevo UUID y configuración de endpoint/modelos; **no** copia secretos silenciosamente; el usuario reingresa o elige credenciales explícitamente |
| Deshabilitar | Conserva configuración, modelos e historial; no realiza llamadas |
| Eliminar | Confirmación explícita; bloquea o advierte si hay conversaciones/asistentes que referencian modelos; nunca borra en segundo plano conversaciones del usuario |
| Sincronizar modelos | Vista previa con altas/actualizaciones/no disponibles; el usuario confirma; preserva manuales |
| Agregar/editar/eliminar modelo | Validaciones de `wireModelId`, parámetros y referencias; registro de evidencia compatible |
| Diagnosticar | Solo el endpoint configurado; sin escaneos; resultado sanitizado |
| Probar capacidades | Solo sondas seleccionadas por el usuario; resultados con estado y fecha |

## 9. Sección LOCAL AI en Configuración

- Nueva entrada en `settingsMenu` y ruta hija en Configuración, diseño propuesto `Configuración → LOCAL AI`; no una ventana separada ni una aplicación lateral.
- Reutiliza `SettingsPrimitives`, rutas file-based, i18n existente y los drawers/diálogos de proveedores y modelos.
- Vistas mínimas: lista de proveedores LOCAL AI con estado habilitado/deshabilitado, transporte, endpoint origin saneado, modelos y última prueba; acciones crear/asistente, editar, duplicar, habilitar/deshabilitar, eliminar, diagnosticar, sincronizar modelos, agregar modelo; detalle de modelo con parámetros y matriz de capacidades.
- La sección no aparece como funcionalidad disponible hasta que la implementación y las pruebas estén completas; en desarrollo permanece detrás de bandera apagada.
- Toda cadena visible usa catálogos i18n con es-MX como idioma principal y cumplimiento del gate correspondiente.
- El estado vacío explica BYOLLM y enlaza al asistente; no menciona CHATSY HOME como requisito.

## 10. Fallos y degradación

| Situación | Comportamiento |
|---|---|
| Endpoint inalcanzable | Error de conexión saneado; no hay reintento automático a otro proveedor ni fallback cloud |
| TLS inválido o certificado no confiable | Fallo cerrado; no se ofrece desactivar TLS como solución rápida |
| Autenticación requerida y vault bloqueado | Estado bloqueado con indicación de desbloqueo; no se envían credenciales ni se guarda secreto en claro |
| Servidor devuelve protocolo distinto al esperado | Diagnóstico `PROTOCOL_MISMATCH`; el wizard permite volver a seleccionar protocolo; no se deduce por similitud |
| Modelo desaparece del servidor | Se informa; conversaciones históricas conservan sus referencias; no se sustituye por otro modelo |
| Cancelación del usuario | Aborta la solicitud/streaming y limpia el estado temporal; no se marca como error del servidor |
| Timeout | Se reporta con fase y duración; no se cambia el estado de capacidades a `UNSUPPORTED` |
| Disco lleno o error de SQLite | Transacción falla sin corrupción; el proveedor no queda a medio guardar |
| Cambio de letra de unidad o carpeta portable movida | La configuración sigue accesible por rutas relativas; el endpoint URL no cambia; se recalcula el diagnóstico |
| Vault bloqueado durante una conversación | Las operaciones que requieren secreto fallan cerrado; el resto de la experiencia sigue disponible sin fallback |
| Sin Internet | Proveedores localhost/LAN configurados siguen funcionando; proveedores remotos fallan con error de red honesto |

## 11. Matriz de reutilización, adaptación y creación

| Elemento | Decisión | Justificación y límite |
|---|---|---|
| `user_provider`, `user_model` y servicios | Reutilizar | Ya modelan proveedores, endpoints, auth cifrada, modelos y parámetros |
| `ProviderRegistryService` y presets | Reutilizar y ampliar con pruebas | El catálogo es autoridad declarada; no prueba compatibilidad |
| `listModels` | Adaptar | Agregar detección por familia y metadatos honestos; evitar suposiciones |
| `useProviderConnectionCheck`, `checkModelsHealth` | Reutilizar/adaptar | Base de diagnóstico; separar política de red LOCAL AI |
| `Credential Vault` | Reutilizar | Secretos de auth por proveedor con AAD existente; sin cambios de formato |
| `remoteUrlSafety`, `remoteFetch`, `pinnedDispatcher` | Reutilizar/adaptar | Pinning DNS, redirecciones y TLS; añadir streaming con límites y política de red privada explícita |
| `NetworkService` | Reutilizar | Diagnóstico DNS/TLS/proxy; ampliar con fases de modelo/generación |
| Diálogos de modelos y edición | Reutilizar | No duplicar formularios; añadir estados de capacidad |
| Sección LOCAL AI y wizard | Nuevo | No existe flujo de creación guiado neutral |
| Tabla de evidencia de capacidades | Nueva, mínima | No hay persistencia de estado verificado/declarado por sonda |
| Presets nuevos (llama.cpp, vLLM, LocalAI, Jan, etc.) | No crear aún | Solo tras pruebas de compatibilidad reproducibles; por ahora proveedor custom |
| Subsistema `localModel` (embeddings/OCR/ASR/TTS) | Mantener separado | Gestiona modelos locales de otras capacidades, no servidores de chat LLM; no mezclar |
| CHATSY HOME presets/seeding | Retirar siembra, conservar ID histórico | Ver [CHATSY_HOME_DECOUPLING_PLAN.md](CHATSY_HOME_DECOUPLING_PLAN.md) |

## 12. Fuera de alcance de MISIÓN 019

- Implementar código, migraciones, pantallas, adaptadores, sondas o cambios en proveedores.
- Instalar motores, descargar modelos o contactar servidores reales.
- Definir compatibilidad verificada de motores no probados; listar Basalt o Strata como compatibles sin evidencia.
- Sincronizar configuración LOCAL AI entre dispositivos.
- Conceder permisos de herramientas, MCP o agentes por ser local.
- Modificar CHATSY HOME real o su infraestructura.
- Declarar que CHATSY STUDIO está terminado.

## 13. Trazabilidad y criterios de salida

| Fase / requisito | Dónde se especifica | Pruebas asociadas |
|---|---|---|
| Contrato de proveedor y protocolo | [LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md) | AC-LI-CONN, AC-LI-MODEL, AC-LI-CAP |
| Wizard de conexión | [LOCAL_AI_CONNECTION_WIZARD_SPEC.md](LOCAL_AI_CONNECTION_WIZARD_SPEC.md) | AC-LI-WIZ |
| Seguridad y privacidad | [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md) | AC-LI-SEC |
| Infraestructura y documentación de usuario | [LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md](LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md) | Validación documental |
| Aceptación verificable | [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md) | Todas las suites |
| Desacoplamiento de CHATSY HOME | [CHATSY_HOME_DECOUPLING_PLAN.md](CHATSY_HOME_DECOUPLING_PLAN.md) | AC-LI-HOME |
| Registro universal y Taste | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) | AC-LI-TASTE, AC-LI-REG |
| Distribución de trabajo | [FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md](FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md) | Gates G-LI |

**Estado de implementación:** no iniciada. **Estado de pruebas:** ninguna ejecutada.
