# MISIÓN 021 — DIESEL — Auditoría de proveedores LOCAL AI

> **Responsable:** DIESEL. **Base funcional:** v0.3.1 (`b5393e94f113d7643b8a83b161b0a46783b868a8`).
> **Fecha de corte:** 2026-12-21. **Modalidad:** análisis estático, sin conexiones reales.
> **Alcance:** Ollama, LM Studio, llama.cpp, endpoints OpenAI-compatible personalizados, Intel OVMS, GPUStack, oMLX, Rapid-MLX y otros proveedores locales del catálogo. No se modificó código productivo ni se ejecutó la aplicación.

## 1. Resumen ejecutivo y dictamen

**Dictamen: la infraestructura existente es reutilizable; no se recomienda una reescritura ni un segundo runtime de proveedores.** El catálogo generado contiene **71 proveedores, de los cuales 44 exponen al menos un endpoint `openai-compatible`** (verificado con `node scripts/chatsy/check-providers.mjs`, sin red). La aplicación ya separa identidad, endpoints, credenciales, modelos, catálogo y adaptadores. Los seis proveedores locales solicitados tienen preset nombrado (Ollama, LM Studio, OVMS, GPUStack, oMLX, Rapid-MLX); llama.cpp funciona por la vía genérica OpenAI-compatible; LiteLLM y New API también están en el catálogo; ComfyUI es un proveedor de imagen y `local-embedding` es inferencia en proceso que no pasa por HTTP.

Los bloqueadores para un cliente universal **no son la falta de adaptadores**, sino seis costuras de contrato:

1. un proveedor personalizado no puede declarar «sin autenticación» ni gozar de autenticación opcional fuera de un preset (LAI-01);
2. los timeouts de proveedor no gobiernan las llamadas reales y el descubrimiento no tiene cota explícita (LAI-02);
3. «capacidad desconocida», «streaming no verificado» y «publisher no informado» se colapsan en valores optimistas o inferidos (LAI-03);
4. los endpoints múltiples de un proveedor personalizado no se traducen en rutas por modelo (LAI-04);
5. OVMS y el esquema de autenticación tienen ataduras por ID y por cabeceras fijas (LAI-05, LAI-06).
6. los presets locales canónicos no se pueden eliminar —solo deshabilitar—, por lo que «eliminar todos los proveedores locales» no puede cumplirse en sentido estricto con ellos (LAI-08).

Ninguna de estas costuras exige un adaptador nuevo para los protocolos estándar. La adaptación cabe en el registro, el DTO de proveedor, la resolución de endpoints, la capa de red y la UI de configuración.

## 2. Arquitectura existente que debe reutilizarse

```text
user_provider (instancia, endpoints, auth, settings)
        │
        ├── ProviderRegistryService: combina preset del catálogo + overrides del usuario
        │
        ├── ModelService / user_model: id = "providerId::modelId"
        │
        ├── resolveEffectiveEndpoint(provider, model)
        │       └── resolveProviderAiSdkConfig(provider, model)
        │               └── adaptador AI SDK / custom / AI core
        │                       └── customFetch → Electron net.fetch
        │
        └── listModels(provider) → fetcher especializado o OpenAI-compatible genérico
                 └── UI: previsualización, selección, reconciliación de modelos
```

Evidencia central: `src/main/ai/provider/config.ts:221-260,468-489`; `src/main/ai/provider/endpoint.ts`; `src/main/ai/provider/listModels.ts:1637-1679`; `src/main/data/db/schemas/userProvider.ts:31-82`; `src/main/data/db/schemas/userModel.ts:1-50`. El modelo `Model` conserva el `apiModelId` exacto y el `id` calificado; el catálogo solo enriquece metadatos. Esta separación es adecuada para el Universal Provider Registry.

| Componente | Qué resuelve hoy | Reutilización recomendada |
|---|---|---|
| `packages/provider-registry` (`providers.json`, `models.json`, `provider-models.json`) | Catálogo versionado, endpoint declarado, auth opcional, familias de adaptador. 71 proveedores, 44 con endpoint OpenAI-compatible. | Fuente de verdad de presets; las extensiones genéricas no deben añadirse como decenas de presets si no aportan descubrimiento o protocolo propios. |
| `ProviderService` + DTO (`src/shared/data/api/schemas/providers.ts:98-149`) | CRUD, merge de overrides, claves cifradas, settings. | Base del futuro proveedor personalizado; ampliar contrato de auth y validar URLs en main. |
| `resolveProviderAiSdkConfig` (`config.ts`) | Traduce `Provider + Model` a configuración de adaptador y recibo de credencial. | Punto único para política de red, timeout, auth y capacidades; no duplicar por proveedor. |
| `listModels` (`listModels.ts`) | Estrategia “primer fetcher que coincide” con fallback OpenAI-compatible. | Añadir metadatos de procedencia y timeouts; no un servicio paralelo. |
| `ProviderSettings` y `ProviderEditorDrawer` | Crear, editar, duplicar, descubrir y reconciliar modelos. | Sustituir ataduras por nombre por opciones del usuario y estados explícitos. |
| Credencial Vault y `providerSecrets.ts` | Cifra `api_keys` y `auth_config` con AAD por `providerId`. | Único custodio de secretos; ampliar tipos de auth con cuidado y sin romper AAD. |
| `customFetch` y pruebas de red | Pila Chromium, proxy del sistema, TLS del OS, redirecciones con límites. | Punto común de aplicación de la política de destinos y redirecciones. |

## 3. Matriz por proveedor

| Proveedor | Declaración actual | Descubrimiento y transporte | Funcionalidad reutilizable | Limitaciones / riesgo | Veredicto |
|---|---|---|---|---|---|
| **Ollama** | `id:'ollama'`, `authOptional:true`, endpoints `ollama-chat` y `anthropic-messages`, base `http://localhost:11434`, default `ollama-chat` (`packages/provider-registry/src/providers/ollama.ts:3-26`). | `GET {root}/api/tags`; por modelo `POST {root}/api/show` para ventana de contexto y capacidades (`listModels.ts:262-327`). Imagen mediante `/api/generate` con transporte propio (`ollamaTransport.ts:20-69`). | Detección de `tools`, `thinking`, `vision`, `embedding`; prueba ligera `/api/show`; adaptador nombrado y transporte de imagen. | El descubrimiento hace una petición por modelo para `/api/show`; sin timeout de proveedor; `ownedBy:'ollama'` es una etiqueta de servicio, no prueba de publisher; no confundir `model_info` no expuesto con ventana conocida. | **Reutilizar con ajustes de contrato y metadatos.** |
| **LM Studio** | `authOptional:true`, endpoints `anthropic-messages` y `openai-chat-completions`, base `http://localhost:1234` (`lmstudio.ts:3-20`). | Intenta `/api/v1/models` y, ante cualquier fallo, cae a `/v1/models` (`listModels.ts:1559-1606`). Transformaciones específicas para imágenes y Anthropic (`config.ts:322-349`). | Lista nativa con nombre, publisher, visión, tools y contexto; fallback para versiones antiguas. | El fallback captura cualquier error y repite la petición; puede ocultar auth/TLS reales y duplicar tráfico. Sin timeout explícito. Publicar `publisher` como declaración del servidor, no del catálogo. | **Reutilizar.** |
| **llama.cpp / llama-server** | **No hay preset con id `llama-cpp` ni gestor de procesos de LLM.** La prueba `config.test.ts:258-275` usa un custom OpenAI-compatible como caso de llama.cpp. | Se cubre con proveedor personalizado `openai-chat-completions` (o Responses/Anthropic si el servidor los ofrece) y `GET /v1/models`. | Creación personalizada, base URL editable, llaves múltiples, streaming, cancelación y tools dependen de capacidades declaradas. | No hay descubrimiento especial; las limitaciones de auth, timeout, capacidades desconocidas y routing multi-endpoint aplican por ser custom. No se requiere empaquetar binarios, descargar GGUF ni administrar GPU para esta misión. | **Reutilizar por vía custom; no crear runtime nativo.** |
| **Endpoint OpenAI-compatible arbitrario (incluido vLLM, LiteLLM, otros)** | Custom: `presetProviderId:null`. Texto: OpenAI Chat Completions, Responses, Anthropic Messages y Google Generate Content; imagen: generación/edición (`customProviderCreation.ts:7-22,65-77`). LiteLLM es preset con `authOptional:true` y `localhost:4000` (`providers/litellm.ts`). | `listOpenAICompatibleModels`: `GET {formatApiHost(baseUrl)}/models`; primer `fetcher` que no coincide usa este fallback (`listModels.ts:1196-1222,1639-1663`). | Es el camino universal que ya existe; soporta modelo manual cuando `/models` no existe. `authConfig`, `apiKeys`, `settings`, logo, habilitar/deshabilitar y reconciliación son reutilizables. | Sin `authOptional` editable; auth fija; sin timeout; capacidades desconocidas se muestran como `[]` y `supportsStreaming:true`; no todos los modelos de múltiples endpoints se enrutan de forma automática. | **Núcleo de la solución; corregir contrato, no reescribirlo.** |
| **Intel OVMS** | `id:'ovms'`, `authOptional:true`, único endpoint `openai-chat-completions` base `http://localhost:8000/v3/` (`ovms.ts:3-12`). | Fetcher especial `GET …/v1/config` solo si `p.id === 'ovms'` (`listModels.ts:567-587`). `useOvmsSupport` y `ProviderList.tsx:169-170` ocultan el preset si no es Windows con CPU Intel. Imagen por transporte OVMS (`custom/ovms/`). | Configuración de modelos OVMS y transporte de imagen; gestor de proceso OVMS existente en `src/main/services/OvmsManager.ts` para instalación/arranque local. | La detección especial y la visibilidad están atadas al ID canónico y a Windows+Intel; una copia con otro ID o un OVMS remoto cae al listado genérico y no muestra `/v1/config`. El cliente universal no debe exigir Windows+Intel para un servidor remoto. | **Reutilizar como preset local; separar “servidor remoto OVMS” de “runtime OVMS local en Windows Intel”.** |
| **GPUStack** | `id:'gpustack'`, `authOptional:true`, solo `openai-chat-completions`, **sin `baseUrl` por defecto** (`gpustack.ts:3-14`). | Fallback genérico `/models`; sin fetcher especial. `providerSettings.keepAliveTime` existe en el tipo. | Reutiliza todo el camino custom OpenAI-compatible; el usuario debe introducir servidor y puerto. | El preset no está listo para usar sin URL; no hay detección de capacidades específica; `ownedBy` viene del campo del servidor (o vacío). | **Reutilizar con URL obligatoria y onboarding claro.** |
| **oMLX** | `authOptional:true`, default `openai-responses`; endpoints Responses, chat completions y Anthropic; base `http://localhost:8000` (`omlx.ts:3-28`). | Fetcher de `/v1/models/status` con `matchesPreset` (admite copias): filtra tipos no conversacionales y ocultos, toma alias, contexto, límite de salida y visión (`listModels.ts:1474-1556`). | Buen modelo para descubrimiento enriquecido y selección de dialecto nativo; respeta el default del proveedor. | El default Responses exige que el servidor exponga ese protocolo; si no, el usuario debe cambiar el endpoint. Comparte `localhost:8000` con Rapid-MLX y OVMS: colisión de puertos si se habilitan simultáneamente sin reconfigurar. | **Reutilizar; documentar protocolo y puerto.** |
| **Rapid-MLX** | `authOptional:true`, default `openai-chat-completions`; endpoints chat, Responses y Anthropic; base `http://localhost:8000` (`rapid-mlx.ts:3-23`). | Sin fetcher especial: fallback OpenAI-compatible sobre `/v1/models`; no se lee `/v1/models/status`. | Reutiliza el camino estándar; admite auth opcional por preset. | No obtiene la metadata enriquecida de oMLX; misma colisión de puerto 8000. | **Reutilizar.** |
| **New API y otros gateways** | `new-api` base local `http://localhost:3000` (sin `/v1`), adaptadores `newapi`, `openai-compatible`, `openai-responses`, etc.; sin `authOptional` declarado. Los 44 proveedores con endpoint compatible incluyen clouds y gateways. | Fetcher especial de New API; `openAICompatibleFetcher` como último recurso. | La condición de gateway es configuración de proveedor, no una clase aparte; el catálogo ya la soporta. | El puerto 3000 coincide con el default de HOME y puede confundir el diagnóstico; no es una relación funcional. La ausencia de `authOptional` en New API no debe interpretarse como que su servidor local siempre requiere llave. | **Reutilizar; no es dependencia de HOME.** |
| **ComfyUI** | `authOptional:true`, imagen en `http://localhost:8188`, solo `openai-image-generation` (`comfyui.ts`). | Lista workflows desde `/v2/userdata?path=workflows`; no usa `/models`; transporte propio y timeouts por etapa (`listModels.ts:590-621`; `comfyuiTransport.ts`). | Patrón de descubrimiento no estándar y timeouts explícitos; no se debe meter en el mismo flujo de chat. | No es un LLM; no debe evaluarse como endpoint de chat. | **Conservar como proveedor de imagen.** |
| **Capacidades locales en proceso** | `local-embedding` es un proveedor/modelo integrado en proceso (`src/shared/data/presets/localEmbedding.ts:1-30`); OCR, ASR y TTS usan `src/main/ai/localModel/` y adaptadores de voz. | No pasan por `user_provider` ni HTTP. Descargas bajo demanda con catálogo y verificación propios. | Demuestran que CHATSY ya tiene cómputo local para otras capacidades; su gestor de descargas/actualizaciones es reutilizable para futuras capacidades, no para servidores LLM. | No son servidores de inferencia de chat y no deben presentarse como tales ni acoplarse a la ruta de proveedores remotos. | **Mantener separados.** |

### 3.1 Comprobación del catálogo local

Resumen de los campos relevantes de los presets (lectura del JSON generado y de las fuentes en `packages/provider-registry/src/providers/`):

```text
ovms       authOptional=true  default=(ninguno)             openai-chat-completions -> http://localhost:8000/v3/
ollama     authOptional=true  default=ollama-chat            ollama-chat, anthropic-messages -> http://localhost:11434
lmstudio   authOptional=true  default=openai-chat-completions openai-chat-completions, anthropic-messages -> http://localhost:1234
gpustack   authOptional=true  default=openai-chat-completions openai-chat-completions -> (sin URL)
omlx       authOptional=true  default=openai-responses       responses, chat, anthropic -> http://localhost:8000
rapid-mlx  authOptional=true  default=openai-chat-completions chat, responses, anthropic -> http://localhost:8000
litellm    authOptional=true  default=openai-chat-completions openai-chat-completions -> http://localhost:4000
```

`node scripts/chatsy/check-providers.mjs` se ejecutó en el worktree aislado y terminó con código 0; su salida fue `Provider registry: 71 providers; 44 OpenAI-compatible`, `Provider models: opencode=67, commandcode=0` y la presencia de los presets de agentes. Es una comprobación estática; no prueba funcionamiento de proveedores.

## 4. Hallazgos

### LAI-01 — Un proveedor personalizado no puede declarar autenticación opcional o inexistente

- **Severidad:** HIGH. **Bloqueador de aceptación** para endpoints locales sin llave.
- **Evidencia:** `CreateProviderSchema` (`src/shared/data/api/schemas/providers.ts:98-121`) no incluye `authOptional` ni un modo de auth sin llave. `ProviderService.create/update` (`ProviderService.ts:507-546,563-639`) tampoco. `rowToRuntimeProvider` deriva `authOptional` exclusivamente de metadatos del preset (`ProviderService.ts:326-355`). `useProviderEditor.ts:141-155,166-174` crea el proveedor y, sin llave, abre `ProviderApiSetupDialog` en paso `api-key`; `saveApiKey` no avanza si no hay llaves (`ProviderApiSetupDialog.tsx:275-307`). `healthCheck.ts:41-49` exige llave cuando `authOptional !== true`; `ApiKey.tsx:83` presenta el campo como obligatorio.
- **Comportamiento:** el adaptador podría realizar la petición sin llave, y el botón manual de extracción de modelos no está bloqueado por ese campo; pero el asistente guiado, la prueba de salud y la semántica del formulario obligan a introducir una llave ficticia. No hay un estado de producto «este servidor no requiere autenticación».
- **Impacto:** fricción y credenciales falsas para llama.cpp/vLLM/LM Studio/Ollama/CHATSY HOME y cualquier gateway local sin auth. El usuario puede creer que el endpoint no es compatible. Es exactamente la costura que necesita el cliente universal.
- **Remediación propuesta:** hacer explícito y persistible el modo de autenticación no secreto del proveedor (`none`, `bearer`, `api-key`, cabecera personalizada, OAuth/IAM según corresponda), partiendo del `AuthConfigApiKey.required` ya existente (`src/shared/data/types/provider.ts:79-85`) y del patrón `authOptional` de los presets. La UI debe omitir llaves y pasos de auth cuando el modo sea `none`, y la prueba de salud debe aceptar credencial ausente. Mantener la ausencia de credencial como «ninguna» explícita, no confundirla con vault bloqueado ni con llave vacía. Diseñar el cifrado de cualquier nuevo campo secreto en el Vault.

### LAI-02 — El timeout configurado no se aplica y el descubrimiento puede quedar colgado

- **Severidad:** HIGH.
- **Evidencia:** `ProviderSettingsSchema.timeout` existe (`src/shared/data/types/provider.ts:183-189`); las únicas referencias a `settings.timeout` en `src/main` fuera de pruebas son la exportación de gateway (`src/main/features/apiGateway/providerExport.ts:75-77`) y el DTO/servicio. No hay lectura de ese campo en `resolveProviderAiSdkConfig`, `customFetch` ni `listModels`. Para chat, `AiStreamManager` envuelve el stream con `withIdleTimeout` usando `request.requestOptions?.timeout ?? CHAT_STREAM_IDLE_TIMEOUT_MS` (`AiStreamManager.ts:2433-2449`), con valor por defecto de **120 minutos** (`src/main/ai/constants.ts:7`). Es un timeout de inactividad que se reinicia con cada chunk, no un plazo total ni de primer token. `fetchResolvedProviderModels` llama a IPC sin `AbortSignal` (`modelSync.ts:237-248`).
- **Impacto:** un endpoint que acepta la conexión y no responde puede dejar una sincronización de modelos o una petición de chat pendiente durante mucho tiempo; el ajuste visible de timeout no da la protección que el usuario cree tener. Afecta especialmente a servidores locales cargando un modelo o a hosts LAN inalcanzables.
- **Remediación propuesta:** aplicar una política de deadlines por solicitud (conexión/primer byte, descubrimiento, primer token, inactividad y total configurable) desde el punto común de transporte; distinguir timeout, cancelación del usuario y corte de red. El `providerSettings.timeout` debe tener unidad y semántica definidas o retirarse de la UI si no se aplica. Los valores concretos son decisión de producto/implementación, no una medición de esta auditoría.

### LAI-03 — Capacidades desconocidas y publisher inferido: contradicción con el contrato universal

- **Severidad:** HIGH por impacto en atribución y expectativas; puede ser MEDIUM en comillas si solo se evalúa chat básico.
- **Evidencia:** en `toModel`, los modelos descubiertos por defecto tienen `capabilities: []` y `supportsStreaming: true` (`listModels.ts:216-231`); `listOpenAICompatibleModels` agrega `ownedBy: m.owned_by` sin validarlo (`listModels.ts:1213-1218`). `createCustomModel` crea `capabilities: []`, `ownedBy: inferReasoningOwnedBy(modelId)`, `supportsStreaming: true` e infiere razonamiento por el ID (`ProviderRegistryService.ts:340-355,431-455`). `ModelService.create` usa por defecto `capabilities:[]` y `supportsStreaming:true` (`ModelService.ts:350-360`).
- **Comportamiento:** una lista vacía se interpreta aguas abajo como “no tiene la capacidad” (`isFunctionCallingModel`, `isVisionModel` y `ModelCapability` en `src/shared/utils/model.ts:55-82`); a la vez se afirma streaming sin haberlo observado. El publisher puede quedar tomado de un heurístico de nombre o del nombre del servicio.
- **Impacto:** los usuarios pueden perder tools/vision legítimamente disponibles porque el servidor no los anunció; o la UI puede mostrar «soporta streaming» antes de probarlo. Para el Universal Provider Registry, esos campos pueden llegar a un recibo como si fueran catálogo/observación, cuando deben ser `unknown` (niveles 3 y 5, §4.4-4.5 de `UNIVERSAL_PROVIDER_REGISTRY.md`). La ausencia de evidencia no debe convertirse en una aserción.
- **Remediación propuesta:** separar tres estados de capacidad (`soportada`, `no soportada`, `desconocida`) o un campo de procedencia equivalente; no inferir publisher/version/variante desde el ID para el recibo. Mantener el bloqueo conservador de tools/adjuntos cuando sea desconocido, pero ofrecer una declaración manual explícita y fechada por el usuario para habilitar funciones; probar streaming con una petición de sondeo antes de marcarlo como observado. El catálogo puede aportar metadatos declarados (`catalog`) sin convertirlos en observación del backend.

### LAI-04 — Endpoints múltiples en un proveedor personalizado no generan rutas por modelo

- **Severidad:** MEDIUM.
- **Evidencia:** `buildCustomProviderCreationPayload` guarda `endpointConfigs` para varios tipos, pero `listOpenAICompatibleModels` no asigna `endpointTypes` a los modelos (`listModels.ts:1212-1219`). Al crear el modelo, `resolveCreateModelEndpointTypes` solo completa el tipo de endpoint para `isNewApiProvider`; para custom devuelve `undefined` (`modelSync.ts:38-51`), y `resolveEffectiveEndpoint` elige `model.endpointTypes[0]` y, si falta, el default del proveedor (`config.ts:221-240`).
- **Impacto:** si un mismo servidor personalizado ofrece, por ejemplo, Chat Completions y Responses, todos los modelos descubiertos se envían por el endpoint global por defecto salvo que el usuario edite el modelo y declare el endpoint correcto. La UI de creación sugiere flexibilidad multienpoint que el descubrimiento no traslada por modelo.
- **Remediación propuesta:** conservar endpoint(s) detectados/manifiestos por modelo o declarar explícitamente que todos los modelos del proveedor comparten default. No adivinar por el ID. Añadir a la prueba una instancia con dos endpoints y un modelo que solo responde por el no predeterminado.

### LAI-05 — OVMS: descubrimiento y visibilidad atados al ID y a Windows con Intel

- **Severidad:** MEDIUM.
- **Evidencia:** `ovmsFetcher.match: p => p.id === SystemProviderIds.ovms` (`listModels.ts:567-569`); `ProviderList.tsx:169-170` oculta el proveedor `ovms` si `isOvmsSupported` es falso; `src/main/ipc/handlers/ovms.ts:26` define soporte como Windows y CPU Intel. El resto de fetchers de presets copiables usan `matchesPreset`.
- **Impacto:** un OVMS remoto o una copia del preset con otro ID pierde el descubrimiento por `/v1/config` y el soporte de UI asociado; en Linux/macOS no se ofrece el preset aunque el servidor OVMS sea accesible por red. El gestor local de procesos OVMS —instalación, arranque, modelos— sigue siendo una capacidad adicional legítima, pero no debe condicionar el uso como cliente.
- **Remediación propuesta:** usar `matchesPreset` en el fetcher; separar la visibilidad de “cliente OVMS” de las acciones locales “instalar/iniciar OVMS” (solo Windows Intel). Las acciones de administración local pueden seguir ocultas cuando no aplican.

### LAI-06 — Autenticación fija: Bearer y X-Api-Key; metadatos de auth sin efecto

- **Severidad:** MEDIUM.
- **Evidencia:** `defaultHeaders` (`src/main/ai/utils/provider.ts:98-105`) agrega `Authorization: Bearer` y `X-Api-Key`; `buildCommonOptions` y `buildOpenAICompatibleConfig` (`config.ts:658-669,941-958`) fijan `X-Api-Key`; `AuthConfigApiKey` admite `headerName` y `prefix` (`provider.ts:79-85`), pero no se encontró consumo de esos campos al construir cabeceras de proveedor. La personalización práctica es `providerSettings.extraHeaders`, que no está cifrada por el Vault (ver SEC-02).
- **Impacto:** un servidor local que use `X-API-Key` con prefijo propio, `Authorization: Token …` u otro esquema no puede autenticarse mediante las llaves gestionadas sin trabajo adicional o duplicando el secreto en cabeceras. Enviar dos cabeceras de autenticación puede además ser rechazado por endpoints estrictos.
- **Remediación propuesta:** convertir `authConfig` en el contrato efectivo de autenticación por proveedor, con esquema, nombre y formato de prefijo; inyectar la credencial después de la política de redirecciones y desde el Vault; no duplicarla en `extraHeaders`. Validar el nombre de cabecera y evitar CRLF. Si no se va a soportar en v1, documentar y no exponer esos campos en el modelo de datos como si funcionaran.

### LAI-07 — llama.cpp no necesita un adaptador nuevo; tampoco existe hoy un runtime LLM nativo

- **Severidad:** INFORMATIONAL.
- **Evidencia:** no hay `llama-cpp` entre los 71 IDs computados; `config.test.ts:258-275` valida un custom OpenAI-compatible llamado «CHATSY HOME / llama.cpp»; `src/main/ai/localModel/catalog/` contiene OCR, ASR, TTS y embeddings, no un servidor de chat GGUF.
- **Lectura:** soportar llama.cpp como servidor externo es configuración + contrato seguro; añadir un preset opcional solo aportaría URL por defecto y descubrimiento si el servidor lo justifica. No debe crearse un `LlamaCppManager` en esta misión ni empaquetar pesos/binarios sin una decisión nueva.

### LAI-08 — Los presets locales canónicos no se pueden eliminar

- **Severidad:** MEDIUM; **HIGH de aceptación** si «eliminación de todos los proveedores locales» se interpreta literalmente como borrar sus filas.
- **Evidencia:** `ProviderService.delete` rechaza los proveedores canónicos del registro con `Cannot delete preset provider` (`src/main/data/services/ProviderService.ts:991-1001`). Ollama, LM Studio, OVMS, GPUStack, oMLX, Rapid-MLX y LiteLLM se siembran como presets canónicos (`presetProviderId` igual al ID o agrupado en el registro; `PresetProviderSeeder`), por lo que no se pueden borrar por la API normal; la UI también oculta o limita sus acciones de gestión según `canManageProvider`. Solo se pueden deshabilitar, y las instancias copiadas o personalizadas sí se pueden eliminar.
- **Impacto:** un usuario que quiera retirar por completo los proveedores locales del perfil conserva filas de catálogo. Esto no significa que estén conectados, pero contradice la letra de «eliminación de todos los proveedores locales», complica la inspección de un perfil limpio y puede confundirse con configuración activa.
- **Remediación propuesta:** definir en producto si “eliminar” significa **(a)** quitar la instancia del perfil sin borrar la plantilla del catálogo, o **(b)** que el catálogo sea inmutable y solo se permita deshabilitar/ocultar durablemente. En ambos casos, dar una vía de UI/API para que el perfil quede sin proveedores locales visibles/activos y una prueba de reinicio/actualización. No hacer que el usuario piense que una fila de catálogo deshabilitada es una configuración conectada. No se necesita ni se recomienda borrar entradas del registro generado para cumplir la neutralidad de CHATSY HOME.

## 5. Duplicaciones, dependencias y supuestos

| Aspecto | Hallazgo | Acción propuesta |
|---|---|---|
| Adaptadores | Ollama, LM Studio, OVMS, ComfyUI y otros tienen adaptadores propios justificados por protocolos o transformaciones; el resto usa OpenAI-compatible. | No duplicar por proveedor el HTTP, auth, streaming o cancelación; centralizar el contrato en `resolveProviderAiSdkConfig`/`customFetch`. |
| Descubrimiento | Fetchers especializados para Ollama, LM Studio, OVMS, oMLX, New API y otros; fallback genérico al final. | Mantener estrategia; añadir procedencia/capabilities desconocidas y timeouts comunes. |
| Orden y marca | `PREFERRED_PROVIDER_IDS` mezcla marcas de ecosistema con proveedores locales; no es una categoría del catálogo. | Retirar `chatsy-home` y preferir pines/uso del usuario. |
| Auth opcional | Existe `authOptional` en el runtime y `AuthConfigApiKey.required` en el esquema, pero no se puede fijar en un custom. | Unificar en un solo contrato y en un solo lugar de aplicación. |
| Suposición de nube | La app arranca sin cuenta; los proveedores locales no requieren login. El fallback de reintento es opt-in y puede cruzar a nube si el usuario lo configura. | Mantener auth local sin cuenta; hacer explícito el ámbito de fallback (SEC-05). |
| Suposición de red | Los defaults locales usan `localhost`; hay HTTP sin TLS y varios presets comparten el puerto 8000. | No hacer barridos de red; puertos editables y detección de colisiones en UI/timeout diagnóstico. |
| Paquetes y nube | No se encontró un runtime LLM ni descarga de GGUF; las descargas de `localModel` son para OCR/ASR/TTS/embeddings. | No confundir esas capacidades con chat local; no añadir telemetría ni dependencias cloud para el flujo local. |

## 6. Pruebas existentes relacionadas: cobertura que se puede aprovechar

Hay pruebas unitarias/de integración existentes, no ejecutadas en esta misión, que documentan contratos sanos: `src/main/ai/provider/__tests__/listModels.test.ts` (p. ej. `ollamaFetcher`, `lmstudioFetcher`, `ovmsFetcher`, `omlxFetcher`), `__tests__/config.test.ts` (routeado custom OpenAI-compatible), `src/main/ai/utils/__tests__/customFetch.test.ts` (redacción y trazas), `src/main/ai/streamManager/__tests__/AiStreamManager.test.ts` (idle timeout y abort), `src/renderer/.../ProviderList/__tests__` y las pruebas de `ProviderService`. Deben revisarse y extenderse en la misión de implementación; no convierten esta auditoría en una prueba ejecutada.

## 7. Recomendación de adaptación incremental

1. **Contrato antes que UI:** definir en `src/shared/data` el modo de autenticación no secreto, capacidades con procedencia/tri-estado y errores de transporte; validar en main las URLs y los destinos.
2. **Aplicar en un solo punto:** `resolveProviderAiSdkConfig`/capa de red deben aplicar auth elegida, presupuestos de tiempo y política de redirecciones. No tocar cada adaptador salvo que su protocolo lo exija.
3. **Alinear descubrimiento:** que cada modelo conserve endpoint(s), capabilities observadas/declaradas o desconocidas y un publisher explícito, sin inventar por nombre. Mantener el fallback manual.
4. **Neutralizar la UI:** retirar la siembra y CTA de HOME; ofrecer “Agregar proveedor local” y “Agregar endpoint OpenAI-compatible” con campos de auth y timeout comprensibles; mostrar errores reales sin filtrar secretos.
5. **Pruebas con mocks:** Ollama, LM Studio, llama.cpp/OpenAI-compatible, OVMS, GPUStack, oMLX y Rapid-MLX en loopback temporal; ver matriz de aceptación. No conectar servicios reales en esta misión.

**Conclusión:** la arquitectura existente permite entregar un cliente universal sin reescribir adaptadores. La condición es dejar de tratar la autenticación local, el tiempo de espera, las capacidades y la identidad de proveedor como suposiciones de marca o de catálogo.
