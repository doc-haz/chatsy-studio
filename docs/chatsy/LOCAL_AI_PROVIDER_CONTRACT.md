# CHATSY STUDIO — Contrato de proveedor LOCAL AI

> **MISIÓN 019 — NOVA.** Fase D/E: contrato normativo de proveedor, protocolo, modelo y capacidades para LOCAL AI.
> **Versión del contrato:** `local-ai-provider/v1` (borrador normativo de diseño).
> **Estado:** documento de diseño; no existe implementación, adaptador ni prueba ejecutada.
> **Ámbito:** proveedores locales o remotos configurados por el propietario mediante la sección LOCAL AI. Aplica el mismo contrato a motores prioritarios, adicionales sujetos a compatibilidad y endpoints personalizados.

## 1. Alcance, términos y conformidad

- `MUST` / **DEBE**: requisito obligatorio para declarar conformidad.
- `SHOULD` / **DEBERÍA**: requisito recomendado; una desviación debe documentarse.
- `MAY` / **PUEDE**: opcional.
- Un adaptador de motor o un proveedor personalizado es conforme si cumple este contrato y pasa las pruebas de aceptación correspondientes. La existencia de una API parecida a OpenAI **no** constituye conformidad ni compatibilidad declarada.
- Este contrato complementa, no sustituye, los contratos existentes de `ProviderService`, `ModelService`, `ProviderRegistryService`, el Credential Vault y [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md).
- Todos los identificadores y valores persistidos respetan la portabilidad: no se usan rutas absolutas de archivos ni identificadores de hardware.

## 2. Entidades y estructuras lógicas

### 2.1 Perfil de proveedor LOCAL AI

Representación lógica sobre `user_provider` (no se crea tabla de proveedores paralela):

```text
LocalAiProviderProfile {
  providerId            UUID o identificador legado congelado ('chatsy-home')
  name                  string (nombre visible editable; sin privilegios)
  presetProviderId      null | id de preset existente
  engineHint            llama_cpp | ollama | lmstudio | openai_compatible | vllm | localai |
                        jan | ovms | gpustack | omlx | rapid-mlx | basalt | strata | custom | unknown
  endpointConfigs       { [endpointType]: EndpointConfig }
  defaultChatEndpoint   endpointType | null
  auth                  AuthConfig
  providerSettings      { localAi: { engineHint?, notes?, migratedFrom?, createdBy? } }
  transportClass        derivado: same_device | lan | remote | unknown   // no persistido como verdad
  isEnabled             boolean (false al crear; se habilita tras prueba o acción explícita)
  orderKey              orden del usuario
  createdAt / updatedAt
}
```

- `engineHint` es una **pista declarada** por el usuario/asistente; no prueba compatibilidad ni identifica el backend. Un valor `unknown` es válido.
- `providerId`: UUID nuevo para proveedores nuevos; `chatsy-home` solo puede existir como identificador legado de una fila preexistente. No se siembra en perfiles nuevos.
- `transportClass` es una clasificación del **endpoint configurado**, no del cómputo: un host `localhost` puede ser un proxy a un servicio remoto. Se recalcula al diagnosticar y nunca se presenta como prueba de inferencia local.

### 2.2 EndpointConfig

```text
EndpointConfig {
  endpointType          anthropic-messages | google-generate-content | ollama-chat | ollama-generate |
                        openai-chat-completions | openai-responses | openai-embeddings |
                        openai-text-completions | otros tipos ya soportados por el registry
  baseUrl               URL http/https (origen + ruta base opcional)
  adapterFamily?        p. ej. openai-compatible | ollama | lmstudio | anthropic | google | custom
  dialect?              solo si el registry lo define y está verificado
  modelsApiUrls?        opcional; solo si el servidor usa una ruta de modelos distinta y verificada
  requestControls?      timeouts y controles ya soportados por el transporte existente
}
```

Reglas de `baseUrl`:

- **DEBE** ser `http:` o `https:`; se rechazan otros esquemas.
- **DEBE** rechazar credenciales embebidas (`user:pass@`), fragmento y query string; no se guardan rutas completas ni parámetros que puedan contener secretos.
- Se normaliza únicamente el formato de URL (por ejemplo, quitar barra final duplicada según convención del adaptador); el path base debe ser explícito y conservarse.
- Para endpoints remotos, HTTPS es obligatorio por defecto. HTTP solo es admisible con advertencia y consentimiento explícito en loopback o LAN autorizada; nunca se degrada HTTPS a HTTP automáticamente.
- La validación de URL y la política de red se ejecutan en el proceso principal con las primitivas de [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md), incluyendo pinning DNS y revalidación de redirecciones.

### 2.3 Autenticación opcional (AuthConfig)

```text
AuthConfig =
  | { kind: "none" }
  | { kind: "bearer_api_key", headerName: "Authorization" }       // Authorization: Bearer <key>
  | { kind: "custom_header", headerName: string }                 // valor secreto en vault
  | { kind: "existing_provider_secret_ref", ... }                 // reutilización de credenciales ya cifradas
```

- La autenticación es **opcional** para LOCAL AI; `none` es válido para loopback y LAN conforme a la política de seguridad (con advertencia si el transporte no es loopback).
- El material secreto de `apiKeys`/`authConfig` se cifra con el Credential Vault usando el AAD existente por `providerId` (`chatsy:provider:<providerId>:api_keys:v1`, `...:auth_config:v1`). EL CONTRATO NO CAMBIA EL FORMATO DEL VAULT.
- El renderer **DEBE** recibir solo metadatos enmascarados (`id`, `label`, `isEnabled`, indicador de presencia); nunca el valor de la clave.
- Cuando el vault está bloqueado o no inicializado, el proceso principal no descifra secretos y las operaciones que los requieran fallan cerrado (`VAULT_LOCKED`/`VAULT_UNINITIALIZED`), sin fallback en claro ni uso de otra credencial.
- `headerName` se valida (cabecera HTTP válida, sin `Host`, sin `Proxy-Authorization` inyectada por el usuario, sin caracteres de control); los valores nunca se escriben en logs ni se devuelven por IPC.
- No se permiten credenciales en la URL ni en parámetros de consulta.

### 2.4 Modelo LOCAL AI

Representación lógica sobre `user_model`:

```text
LocalAiModel {
  providerId            FK a user_provider.providerId (ON DELETE CASCADE existente)
  modelId               wireModelId exacto enviado al endpoint; case-sensitive; nunca canonicalizado
  displayName?          nombre visible opcional
  presetModelId?        solo si está respaldado por catálogo (normalmente null en LOCAL AI)
  capabilities          conjunto declarado según registry (no prueba)
  inputModalities       text | image | audio | video | ...
  outputModalities      text | image | audio | video | ...
  endpointTypes         endpoints del proveedor en los que está disponible
  contextWindow         número entero positivo si se conoce; nunca 0 por defecto
  maxInputTokens / maxOutputTokens
  supportsStreaming     booleano declarado/configurado
  reasoning             configuración de razonamiento cuando el modelo/protocolo lo expone
  parameters            parámetros por modelo
  pricing?              opcional; no se inventa
  isEnabled / isHidden / isDeprecated / notes
}
```

- El `wireModelId` no se recorta, no se pasa a minúsculas y no se sustituye por un ID canónico del catálogo. Si existe relación con un modelo de catálogo, se conserva aparte como metadato.
- Un modelo agregado manualmente no puede ser eliminado por reconciliación automática y no hereda capacidades `VERIFIED` de otro modelo.
- Los modelos no-chat (embeddings, audio, etc.) se marcan con sus capacidades y endpoints; no se presentan como modelos de chat si el endpoint no lo es.

### 2.5 Clasificación de transporte

| Valor | Criterio del endpoint configurado | Implicaciones |
|---|---|---|
| `same_device` | Host resuelto como loopback (`localhost`, `127.0.0.0/8`, `::1`) | Menor exposición de red; **no** prueba que el cómputo ocurra en el equipo si hay proxy/túnel; TLS puede ser opcional solo con advertencia |
| `lan` | IP/hostname en rangos privados/ULA/link-local autorizados (RFC1918, `fc00::/7`, etc.) | Requiere consentimiento de red privada y preferentemente TLS/auth; red no confiable por defecto |
| `remote` | Host público o servicio administrado por terceros | HTTPS obligatorio, advertencia de privacidad de terceros, costo potencial; sin fallback automático |
| `unknown` | No se pudo resolver o clasificar | No se asume local; se trata como remoto para controles de seguridad |

La clasificación se determina en el proceso principal después de resolver DNS y aplicando la política de red; nunca por el nombre visible del proveedor.

### 2.6 Evidencia de capacidad

```text
CapabilityEvidence {
  id                    uuid
  providerId            string
  modelId               wireModelId
  capability            chat | streaming | reasoning | tool_calling | structured_output |
                        vision | embeddings | context_window | multimodality
  state                 VERIFIED | DECLARED | UNSUPPORTED | UNKNOWN | NOT_TESTED
  value?                JSON (p. ej. { tokens: 32768 } o modalidades)
  source                operator_declared | provider_metadata | registry_declared | probe
  probeId? / probeVersion?
  testedAt?             ISO/ms UTC
  endpointFingerprint   hash del origen+protocolo saneados; sin path/query/credenciales
  noteSanitized?        texto breve sin secretos ni contenido de conversación
  createdAt / supersededAt
}
```

Esta evidencia se persiste en la tabla aditiva propuesta `local_ai_capability_evidence` (ver [LOCAL_AI_ARCHITECTURE.md](LOCAL_AI_ARCHITECTURE.md) §4.3), append-only. No se crea en MISIÓN 019.

## 3. Contrato de protocolo y adaptadores

### 3.1 Selección y detección de protocolo

- El usuario puede elegir el protocolo/familia de endpoint antes de probar; el motor seleccionado solo orienta la sugerencia.
- La detección automática **DEBE** basarse en respuestas HTTP/JSON observadas durante una prueba autorizada (por ejemplo, forma de la lista de modelos o de la respuesta de generación) y en el contrato del adaptador. **NUNCA** se deduce por número de puerto, nombre del modelo, nombre del proveedor o parecido superficial de la API.
- Si hay más de un protocolo candidato o la evidencia es ambigua, el estado es `UNKNOWN`/`NOT TESTED` y el usuario decide; no se asigna silenciosamente el primero.
- Se permiten varios endpoints en un proveedor (por ejemplo, chat + embeddings) siempre que cada uno se configure y valide por separado; el endpoint por defecto de chat se guarda explícitamente.

### 3.2 Familia Ollama

- **Detección/descubrimiento:** `GET /api/tags` (lista de modelos) y, por modelo, `POST /api/show` cuando el servidor lo permita; solo se usan campos realmente presentes en la respuesta.
- **Chat:** protocolo nativo `ollama-chat` (y `ollama-generate` si aplica); streaming incremental según el protocolo; cancelación abortando la conexión.
- **Capacidades:** solo las que la respuesta de `/api/show` o una sonda explícita demuestren; el nombre del modelo no basta. `thinking`, `tools`, `vision` y `embedding` se registran con su fuente.
- **Versiones:** la disponibilidad de campos varía por versión; la UI debe tolerar ausencia de campos y marcar `UNKNOWN`.
- El preset existente `ollama` (`http://localhost:11434`, `ollama-chat`, auth opcional) sirve como base; su puerto es una ayuda editable, no una garantía.

### 3.3 Familia LM Studio

- **Descubrimiento:** `GET /api/v1/models` (nativo) con fallback documentado a `/v1/models` solo si el adaptador lo verifica; los metadatos disponibles dependen de la versión.
- **Chat:** `openai-chat-completions` (protocolo compatible) y/o `anthropic-messages` según el preset existente; cada uno se prueba por separado.
- **Capacidades:** contexto máximo, tools, visión y embedding solo si la respuesta o una sonda las verifican.
- El preset existente `lmstudio` usa `http://localhost:1234`; el puerto es editable.

### 3.4 Familia `llama.cpp` (llama-server)

- **Prioridad 1.** Hoy no tiene preset ni detección verificada; puede configurarse como endpoint OpenAI-compatible o como tipo específico cuando se implemente el adaptador.
- **Descubrimiento candidato a verificar:** `GET /v1/models` y `GET /props` (este último solo si la versión de llama.cpp lo expone); no se asume el esquema hasta probarlo en la versión declarada.
- **Chat:** `openai-chat-completions` (y Responses si el servidor lo implementa y se prueba).
- **Capacidades:** contexto y tools solo si `/props`, `/v1/models` extendido o sonda lo confirman. `context_window` declarado por el servidor se guarda como `DECLARED`/`provider_reported` salvo validación acotada.
- **Compatibilidad:** sin declarar hasta ejecutar la suite de aceptación real contra una versión registrada.

### 3.5 Familia OpenAI-compatible (vLLM, LocalAI, Jan, Basalt, Strata y personalizados)

- **Descubrimiento:** `GET {base}/models` (ruta exacta según base configurada); la respuesta típica de IDs no aporta capabilities ni contexto.
- **Chat:** `openai-chat-completions`; `openai-responses` solo si el endpoint lo implementa y la prueba lo confirma.
- **Metadatos extendidos:** si un servidor devuelve campos adicionales (`max_model_len`, `capabilities`, etc.), el adaptador puede leerlos y registrarlos como `provider_metadata`/`DECLARED` si son explícitos; cualquier campo desconocido se ignora o queda `UNKNOWN`.
- **vLLM, LocalAI, Jan, Basalt, Strata:** no se declaran compatibles por API similar. Cada uno requiere pruebas concretas de descubrimiento, generación, streaming, cancelación y capacidades antes de figurar como verificado; por ahora van por proveedor personalizado y estado `NOT TESTED`.
- **Basalt y Strata:** no se asume endpoint, protocolo, versión ni modelo; cualquier dato que no provenga de una fuente declarada es `UNKNOWN`.

### 3.6 Familia Intel OVMS, GPUStack, oMLX, Rapid-MLX

- Se parte de los presets existentes (`ovms`, `gpustack`, `omlx`, `rapid-mlx`) y de sus rutas actuales de descubrimiento (`/v1/config`, `/v1/models/status`, etc.), que **deben validarse** con una prueba real antes de declarar compatibilidad en una versión concreta.
- oMLX, Rapid-MLX y OVMS usan `localhost:8000` por defecto con rutas/versiones distintas; el wizard advierte la colisión y exige prueba de protocolo, nunca autodetección por puerto.
- GPUStack no tiene URL por defecto; el usuario debe indicar la suya.

### 3.7 Interfaz abstracta del adaptador

```text
LocalAiAdapter {
  listModels(profile: LocalAiProviderProfile): Promise<ModelDescriptor[]>
  detectProtocol(profile, probeResult): ProtocolCandidate[]
  testGeneration(request: GenerationTestRequest): AsyncIterable<GenerationEvent> | Promise<GenerationTestResult>
  probeCapability(request: CapabilityProbeRequest): Promise<ProbeResult>
  cancel(requestId: string): void
}
```

- Las operaciones se ejecutan en el proceso principal; el renderer solo consume DTOs.
- `ModelDescriptor` devuelve `wireModelId` exacto, `displayName?`, `contextWindow?`, `capabilitiesDeclared?`, `inputModalities?`, `outputModalities?`, `source`, `metadataVersion?`; los campos ausentes no se rellenan.
- Un adaptador no escribe en SQLite ni en el vault; devuelve hechos al servicio que decide persistir.
- Todas las llamadas aceptan timeout, señal de cancelación y límite de bytes; no hay reintentos automáticos hacia otros proveedores.

## 4. Contrato de estados de capacidad

### 4.1 Significado normativo

| Estado | Condición necesaria y suficiente | Lo que no es |
|---|---|---|
| `VERIFIED` | Sonda explícita seleccionada por el usuario, con `probeId`/`probeVersion`, ejecutada contra ese `providerId` + `wireModelId` + endpoint + protocolo, con resultado positivo observado | No es garantía universal; no se comparte entre modelos; expira al cambiar endpoint/modelo/sonda |
| `DECLARED` | El propietario configuró la capacidad o un metadato del servidor/catálogo la declara explícitamente, sin sonda positiva | No es prueba; la UI lo diferencia |
| `UNSUPPORTED` | Evidencia negativa explícita: el servidor devuelve un error de capacidad no soportada reconocible o un metadato autoritativo la marca como falsa | No se deriva de ausencia de campo, 404 genérico, timeout, error de red, auth o 5xx |
| `UNKNOWN` | No hay información suficiente, el resultado es ambiguo o la evidencia expiró | No es «no soportado»; no se rellena por nombre de modelo |
| `NOT_TESTED` | La capacidad es parte del contrato esperado o el usuario la señaló para probar, pero no se ha ejecutado la sonda | No se presenta como soportada; es un estado explícito de verificación pendiente |

### 4.2 Reglas de evidencia y transición

1. Un resultado **positivo** de sonda actualiza la capacidad a `VERIFIED` con evidencia y fecha; si ya había `VERIFIED` de una sonda anterior, la nueva evidencia la reemplaza (append-only con `supersededAt`).
2. Un resultado **negativo explícito** de capacidad no soportada cambia a `UNSUPPORTED` conservando el error saneado y la versión de sonda.
3. Un resultado **inconcluyente** (timeout, DNS, TLS, 401/403, 429, 5xx, cancelación) **no** cambia el estado de capacidad; se registra el intento como diagnóstico/`probe_inconclusive` y se conserva `DECLARED`/`NOT_TESTED`/`UNKNOWN` previo.
4. Cambiar el endpoint, el `wireModelId`, el protocolo o la versión de sonda **invalida** (marca obsoleto) `VERIFIED` y `UNSUPPORTED`; no se traslada automáticamente a otra configuración.
5. Los valores numéricos (`contextWindow`, tokens) guardan `source` (`provider_reported`, `configured`, `catalog`, `verified_probe`) y nunca se rellenan con 0; si se desconoce, el valor es `UNKNOWN`.
6. `multimodality` se descompone por combinación de modalidades de entrada/salida; no se asume que un modelo con visión admita audio o video.
7. La matriz de capacidades es informativa; **no** habilita tools, permisos ni cambios de modelo por sí sola.

### 4.3 Sondas mínimas por capacidad

| Capacidad | Sonda inicial propuesta | Requisito de consentimiento | Resultado positivo mínimo |
|---|---|---|---|
| `chat` | Solicitud de texto mínima con prompt sintético | Sí (la primera prueba) | Respuesta completada con contenido válido |
| `streaming` | Solicitud con streaming y recepción incremental | Sí | Se observan chunks incrementales y un cierre válido |
| `reasoning` | Solicitud que evidencie campo/partes de razonamiento del protocolo | Sí | Campo reconocido por el adaptador; no se afirma nada sobre razonamiento interno |
| `tool_calling` | Enviar definición de herramienta inerte | Sí | Respuesta con llamada estructurada válida; **no se ejecuta** la herramienta |
| `structured_output` | Solicitar JSON conforme a un esquema sintético | Sí | JSON válido contra el esquema (contenido irrelevante) |
| `vision` | Enviar imagen sintética pequeña | Sí, explícito por modalidad | Respuesta completada aceptando la imagen |
| `embeddings` | Llamada a endpoint de embeddings con texto sintético | Sí | Vector(es) con dimensión no vacía |
| `context_window` | Consultar metadatos o sonda acotada que confirme el límite declarado | Sí | Valor con fuente; no se envía una carga destructiva de contexto completo |
| `multimodality` | Probar cada modalidad de entrada/salida por separado | Sí | Éxito observado por modalidad |

## 5. Operaciones, errores y diagnóstico

### 5.1 Taxonomía de errores saneados

```text
VALIDATION_ERROR        URL/esquema/parámetro inválido
DNS_FAILURE             no se pudo resolver el host
DNS_BLOCKED             IP en rango no permitido por la política
CONNECTION_REFUSED      host/puerto no acepta conexión
TIMEOUT                 fase agotó su tiempo (connect|read|total)
TLS_ERROR               certificado, cadena o protocolo TLS inválido
AUTH_REQUIRED           el servidor exige credenciales y no hay auth configurada
AUTH_FAILED             credencial rechazada (401/403)
HTTP_STATUS             otro código HTTP (con código, sin cuerpo sensible)
RATE_LIMITED            429 con indicación de reintento (sin reintento automático a otro proveedor)
PROTOCOL_MISMATCH       respuesta incompatible con el protocolo seleccionado
INVALID_RESPONSE        JSON/SSE mal formado
UNSUPPORTED_CAPABILITY  error explícito de capacidad no soportada
CANCELLED               cancelado por el usuario
VAULT_LOCKED            el vault está bloqueado o no inicializado
SIZE_LIMIT              respuesta/stream excede el límite configurado
UNKNOWN                 error no clasificable (con detalle sanitizado)
```

- Los mensajes de la UI incluyen fase, causa y acción recomendada; nunca incluyen API keys, cabeceras completas, cuerpos de conversación ni URLs con query.
- El diagnóstico sigue las fases DNS → TCP → TLS → HTTP → autenticación → modelos → generación, y reporta cada una como `PASS`, `FAIL`, `BLOCKED` o `NOT_TESTED`.

### 5.2 Streaming, cancelación y timeouts

- Timeouts separados: conexión, primera respuesta/primera token, inactividad entre chunks y total; valores configurables con valores por defecto conservadores (propuesta: 10 s conexión, 30 s primera respuesta, 60 s inactividad, 180 s total para prueba de generación; el chat normal conserva sus ajustes existentes).
- La cancelación del usuario aborta la solicitud y el stream, libera recursos y devuelve `CANCELLED`; no marca la capacidad como `UNSUPPORTED`.
- Los streams tienen límite de bytes/chunks y de duración para evitar agotamiento de memoria; el comportamiento al exceder es `SIZE_LIMIT` saneado.
- No hay reintento automático contra otro proveedor ni fallback cloud; los reintentos al mismo proveedor deben ser explícitos o limitados con backoff y nunca duplicar una generación en curso.

### 5.3 Prueba de generación

```text
GenerationTestRequest {
  providerId, modelId, protocol,
  promptSynthetic (texto mínimo, sin datos del usuario),
  stream?: boolean,
  timeoutMs?,
  consentRemoteCost: boolean
}
GenerationTestResult {
  status: COMPLETED | FAILED | CANCELLED,
  streamingObserved?: boolean,
  firstTokenMs?, totalMs?, chunks?,
  error?: ErrorSanitized,
  capabilitiesObserved?: CapabilityEvidence[]  // solo si la sonda corresponde
}
```

- No se guarda el texto completo de la respuesta por defecto; solo estado, tiempos, conteos y errores saneados.
- La prueba con proveedores remotos o LAN puede generar costo o tráfico; el usuario debe consentirlo.
- No ejecuta herramientas reales, no escribe en Knowledge Bases, no modifica asistentes y no habilita el proveedor automáticamente.

## 6. Descubrimiento, reconciliación y modelos manuales

1. `listModels` devuelve la lista observada; los IDs se conservan exactos y se deduplican por igualdad de cadena.
2. La reconciliación (`ModelService.reconcileForProvider`) produce un plan de altas/actualizaciones/marcas de no disponibles y se muestra antes de aplicar; el usuario confirma.
3. Los modelos manuales y los que tienen edición del usuario se preservan; nunca se borra un modelo referenciado sin confirmación.
4. Los metadatos devueltos por el servidor se registran como `DECLARED`/`provider_metadata`; los ausentes quedan `UNKNOWN`/`NOT_TESTED`.
5. Un modelo renombrado o desaparecido no se empareja por similitud; si reaparece con otro ID es un modelo nuevo.
6. La descarga de archivos de modelo no forma parte de este contrato. Cualquier descarga futura requerirá consentimiento explícito, origen, tamaño y hash, y pertenecerá al subsistema correspondiente, no al descubrimiento de modelos.

## 7. Mapeo al Universal Provider Registry

Al capturar un intento con un proveedor LOCAL AI, se aplica el contrato de [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md):

| Nivel | Valor para LOCAL AI |
|---|---|
| 1 — Agent Runtime | `chatsy.chat` o `chatsy.agent.*` con versión; no es el proveedor |
| 2 — Model Access Service | Instancia `providerId` con `presetProviderId` (o `null`), `endpointType`, `adapterFamily`, `baseUrlOrigin` saneado, `networkScope` (`same_device`/`lan`/`remote`/`unknown`) declarado con su fuente |
| 3 — Model Publisher | Solo si catálogo o respuesta lo declaran; `unknown` por defecto; no deducir por nombre de modelo |
| 4 — Model | `wireModelId` exacto; variante/versión/ventana solo si existe fuente; razonamiento solicitado y resuelto separados |
| 5 — Inference Endpoint | `unknown` salvo evidencia reportada; que el host configurado sea loopback/LAN no demuestra el operador real del cómputo |

- El nombre visible del proveedor (incluido «CHATSY HOME» si el usuario lo usa) no se usa como identidad de atribución ni como publisher.
- El estado `same_device` se presenta como «endpoint configurado en este equipo», no como «inferencia local verificada».

## 8. Portabilidad y persistencia

- Configuración y evidencia viven en `chatsy-data` (SQLite principal + vault), sin rutas absolutas de archivos ni identificadores de hardware.
- El cambio de letra de unidad o mover la carpeta portable no altera `providerId`, modelos ni endpoint URL.
- El estado `transportClass`, la conectividad y los diagnósticos se recalculan; no se persisten como verdad permanente.
- La evidencia de capacidades es portable con la base, pero puede invalidarse al cambiar de red/equipo si el endpoint no resuelve.
- No se exportan credenciales en copias no cifradas; la evidencia no contiene secretos ni contenido de conversaciones.

## 9. Herencia de CHATSY HOME y proveedores existentes

- Un proveedor legado `providerId='chatsy-home'` cumple este contrato como proveedor custom; no recibe preset, puerto, nombre ni auth privilegiados.
- La migración en sitio conserva `providerId`, modelos y secretos; ver [CHATSY_HOME_DECOUPLING_PLAN.md](CHATSY_HOME_DECOUPLING_PLAN.md).
- Los presets existentes (`ollama`, `lmstudio`, `ovms`, `omlx`, `rapid-mlx`, `gpustack`) se consideran configuración declarada inicial; su compatibilidad verificada depende de las pruebas de aceptación por versión.
- `Command Code` como proveedor y como preset de agente local son planos distintos; LOCAL AI no los colapsa.

## 10. Matriz de conformidad por motor (estado de diseño)

| Motor / familia | Preset existente | Prioridad | Descubrimiento propuesto | Pruebas requeridas antes de declarar compatibilidad | Estado |
|---|---|---|---|---|---|
| `llama.cpp` | No | 1 | `/v1/models` (verificar), `/props` (si existe en la versión) | Listado, chat, streaming, cancelación, tools/contexto si aplica | NO VERIFICADO |
| Ollama | Sí | 1 | `/api/tags` + `/api/show` | Listado, chat nativo, streaming, cancelación, capacidades y embeddings | PRESET EXISTENTE; campo pendiente |
| LM Studio | Sí | 1 | `/api/v1/models` (+ fallback a verificar) | Listado, chat, streaming, tools/visión si existen | PRESET EXISTENTE; campo pendiente |
| OpenAI-compatible genérico | Proveedor custom | 1 | `GET {base}/models` | Listado, chat, streaming, cancelación; capacidades quedan `UNKNOWN` hasta sonda | REQUIERE CONTRATO DE PRUEBA |
| vLLM | No | 2 | OpenAI-compatible; metadatos extendidos solo si existen | Conjunto completo + metadatos de contexto | NO VERIFICADO |
| LocalAI | No | 2 | OpenAI-compatible; verificar embeddings y modelos | Conjunto completo + embeddings | NO VERIFICADO |
| Jan | No | 2 | Solo tras inspección de su servidor/versión | Conjunto completo | NO VERIFICADO |
| Intel OVMS | Sí | 2 | `/v1/config` (preset) | Listado, chat, streaming y modelos | PRESET EXISTENTE; campo pendiente |
| GPUStack | Sí | 2 | OpenAI-compatible (URL del usuario) | Conjunto completo; auth/streaming/tools | PRESET EXISTENTE; campo pendiente |
| oMLX | Sí | 2 | `/v1/models/status` (preset) | Listado/filtros, chat, streaming, visión | PRESET EXISTENTE; campo pendiente |
| Rapid-MLX | Sí | 2 | OpenAI-compatible (preset) | Listado, chat, streaming; colisión de puerto 8000 | PRESET EXISTENTE; campo pendiente |
| Basalt | No | 2 | Sin supuestos | Conjunto completo; endpoint/protocolo desconocidos | NO VERIFICADO / DATOS UNKNOWN |
| Strata | No | 2 | Sin supuestos | Conjunto completo; endpoint/protocolo desconocidos | NO VERIFICADO / DATOS UNKNOWN |
| Otro personalizado | Proveedor custom | 3 | Según protocolo seleccionado por el usuario | Conjunto completo según capacidades declaradas | NO VERIFICADO |

**Ninguna fila de esta tabla se declara verificada en MISIÓN 019.** Los presets existentes son código de la línea base, no evidencia de validación en vivo.

## 11. Criterios de conformidad y trazabilidad

Un proveedor/adaptador se considera conforme solo si:

1. Cumple las reglas de URL, transporte, autenticación y red de este contrato y de [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md).
2. Implementa `listModels`, prueba de generación, cancelación y evidencia de capacidades con los estados definidos.
3. No declara capacidades sin evidencia ni convierte errores inconcluyentes en `UNSUPPORTED`.
4. Persiste únicamente en las estructuras acordadas, sin secretos en claro ni rutas absolutas.
5. Pasa las pruebas de [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md) correspondientes a su nivel (unitario, integración simulada, integración real o validación física) y registra la evidencia.

| Requisito del contrato | Pruebas asociadas |
|---|---|
| Identidad, CRUD, duplicado, deshabilitado, eliminación | AC-LI-CRUD, AC-LI-HOME |
| URL, auth, vault, transporte | AC-LI-SEC, AC-LI-VAULT |
| Descubrimiento y modelos manuales | AC-LI-MODEL |
| Chat, streaming, cancelación, timeouts | AC-LI-CONN, AC-LI-STREAM |
| Capacidades y estados | AC-LI-CAP |
| Wizard y guardado portable | AC-LI-WIZ, AC-LI-PORT |
| Registro universal y Taste | AC-LI-REG, AC-LI-TASTE |

## 12. Versionado del contrato

- Este documento es `local-ai-provider/v1`; los cambios incompatibles requieren nueva versión, actualización de pruebas y revisión de arquitectura.
- Los estados de capacidad y códigos de error son parte del contrato; no se cambian silenciosamente en la implementación.
- Cualquier ampliación (nuevos motores, nuevos protocolos, nuevas sondas) debe agregar pruebas y documentación antes de marcar compatibilidad.
