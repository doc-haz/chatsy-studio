# CHATSY STUDIO — LOCAL AI Connection Wizard: especificación

> **MISIÓN 019 — NOVA.** Fase E: asistente gráfico de conexión para IA local.
> **Estado:** diseño y especificación de interfaz/protocolo. No se implementó ninguna pantalla, IPC ni flujo.
> **Objetivo:** conectar una IA local sin modificar código fuente ni archivos JSON, con validación, consentimiento y estado portable.
> **Documentos relacionados:** [LOCAL_AI_ARCHITECTURE.md](LOCAL_AI_ARCHITECTURE.md), [LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md), [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md), [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md), [CHATSY_HOME_DECOUPLING_PLAN.md](CHATSY_HOME_DECOUPLING_PLAN.md).

## 1. Principios de experiencia

- **Cero edición de código o JSON.** Todo se configura con formularios, selección y pruebas guiadas.
- **Sin supuestos.** El motor elegido no declara compatibilidad ni capacidades por sí solo; las pruebas y el usuario confirman.
- **Sin escaneos ni instalaciones silenciosas.** No se escanea la red, no se contactan hosts no configurados, no se descargan modelos ni se instalan motores sin consentimiento explícito.
- **Sensible a la privacidad.** Antes de enviar datos a un endpoint remoto o LAN se muestra a dónde se enviará, su clasificación y cualquier advertencia de costo/terceros; nunca se promete privacidad absoluta.
- **Fallo cerrado.** El vault bloqueado impide operaciones con secretos; el guardado no deja proveedores a medio crear.
- **Portabilidad.** La configuración guardada vive en `chatsy-data`, sin rutas absolutas ni identificadores de hardware.
- **es-MX principal.** Todos los textos visibles se localizan por i18n; `es-MX` es la experiencia principal.
- **Accesible.** Navegación por teclado, foco visible, etiquetas, estado no indicado solo por color, respeto a movimiento reducido y anuncios de cambios de estado.

## 2. Puntos de entrada y navegación

- **Entrada principal:** Configuración → LOCAL AI → «Conectar IA local» (o «Agregar proveedor local»).
- **Estado vacío de LOCAL AI:** explica BYOLLM en una frase, muestra el botón de conexión y un enlace a la guía de infraestructura cuando exista.
- **Onboarding de bienvenida:** CTA genérico «Conectar IA local» (sustituye el CTA de CHATSY HOME; ver [CHATSY_HOME_DECOUPLING_PLAN.md](CHATSY_HOME_DECOUPLING_PLAN.md)).
- **Edición:** «Editar» sobre un proveedor LOCAL AI abre el mismo asistente en modo edición, precargado; los pasos aplicables se pueden saltar.
- **Duplicar:** crea un borrador nuevo con configuración no secreta y modelos; los secretos no se copian sin confirmación.
- No hay entrada específica para CHATSY HOME ni para ningún producto.

## 3. Flujo de diez pasos

```mermaid
stateDiagram-v2
  [*] --> S1
  S1: 1 Motor / endpoint personalizado
  S2: 2 Nombre del proveedor
  S3: 3 Dirección y puerto
  S4: 4 Autenticación opcional
  S5: 5 Prueba de conectividad
  S6: 6 Protocolo
  S7: 7 Modelos
  S8: 8 Prueba de generación
  S9: 9 Capacidades
  S10: 10 Revisión y guardado portable
  S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7 --> S8 --> S9 --> S10
  S10 --> [*]
```

El asistente permite **Atrás** mientras no se haya guardado; **Cancelar** descarta el borrador y regresa a LOCAL AI. Los pasos 4, 8 y 9 son opcionales y se pueden omitir con una advertencia clara; los pasos 1, 3, 5, 6, 7 y 10 son mínimos para guardar un proveedor funcional (el paso 8 puede omitirse guardando como «no probado»).

### Paso 1 — Selección de motor o endpoint personalizado

- Tarjetas o lista agrupada:
  - **Prioridad 1:** llama.cpp, Ollama, LM Studio, OpenAI-compatible.
  - **Adicionales sujetos a compatibilidad:** vLLM, LocalAI, Jan, Intel OVMS, GPUStack, oMLX, Rapid-MLX, Basalt, Strata.
  - **Otro endpoint personalizado**: configuración completamente manual.
- Cada tarjeta muestra: nombre del motor, si existe preset en CHATSY y su estado de compatibilidad honesto (`NO VERIFICADO` si no hay pruebas; los presets existentes no se promocionan como verificados).
- Seleccionar un motor solo guarda `engineHint` y sugerencias editables (p. ej. URL y protocolo candidatos). **No** declara compatibilidad ni capacidades.
- Para Basalt/Strata/Jan, la UI indica que no hay datos verificados y que se configurarán como endpoint personalizado.
- No se ofrecen botones de instalación ni descarga en este paso.

### Paso 2 — Nombre del proveedor

- Campo `name` obligatorio, editable, con valor sugerido neutro (p. ej. «Mi IA local»). No se sugiere «CHATSY HOME».
- Longitud y caracteres validados; se permite renombrar después. Se advierte si ya existe otro proveedor con el mismo nombre visible, sin bloquear necesariamente.
- No se usa el nombre para inferir motor, protocolo ni capacidades.

### Paso 3 — Dirección y puerto

- Modos de edición asistida: URL completa o campos host + puerto + esquema + ruta base (se componen en una URL).
- Validaciones:
  - Esquema solo `http` o `https`; sin credenciales embebidas, query string ni fragmento.
  - Host válido (nombre DNS, IPv4 o IPv6); puerto 1–65535 si se especifica.
  - Ruta base opcional, saneada y sin secretos; no se normaliza más allá de la convención del adaptador.
- Clasificación mostrada en vivo (calculada en proceso principal, no por regex en el renderer): `Mismo equipo (loopback)`, `Red local (LAN)`, `Remoto`, `Desconocido`. Se explica que clasifica el endpoint, no prueba dónde se ejecuta el cómputo.
- Si el host es LAN o remoto se muestran controles de seguridad aplicables (HTTPS recomendado/obligatorio, consentimiento de red privada para LAN).
- Para motores con preset existente, la URL sugerida es editable; para los demás no se inventa una URL por defecto.
- Advertencia explícita si se usa HTTP fuera de loopback: «El tráfico no estará cifrado; úsalo solo en una red de confianza y con consentimiento».
- El paso 5 verificará DNS, TCP y TLS según la política de [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md).

### Paso 4 — Autenticación opcional

- Opciones exclusivas:
  1. **Sin autenticación** — valor por defecto para loopback; si el transporte es LAN/remoto se muestra advertencia.
  2. **API key (Bearer)** — un campo secreto; se almacena en el vault al guardar.
  3. **Encabezado personalizado** — nombre de cabecera + valor secreto.
  4. **Usar credencial existente** — si el proveedor ya tiene claves en el vault u otra referencia permitida (solo en edición/migración).
- El campo secreto se muestra enmascarado, sin autocompletado del navegador; nunca se registra en logs ni se devuelve al renderer después de guardar.
- Si el vault no está inicializado o está bloqueado: se muestra el estado y una acción para inicializar/desbloquear; no se permite guardar un secreto en claro. Se puede continuar sin auth si el usuario lo decide.
- La prueba de conectividad puede usar una credencial en memoria dentro del proceso principal sin persistirla aún.

### Paso 5 — Prueba de conectividad

- Botón «Probar conexión»; la prueba la ejecuta el proceso principal en fases visibles: URL/clasificación → DNS → TCP → TLS → HTTP → autenticación → (opcional) modelos.
- Resultado por fase: `PASS`, `FAIL`, `BLOCKED` o `NOT_TESTED`, con código de error saneado y acción sugerida.
- Timeout configurable; botón Cancelar disponible; nunca se queda bloqueado indefinidamente.
- Ejemplos de mensajes:
  - `DNS_FAILURE`: «No se encontró el host. Revisa la dirección o la red.»
  - `CONNECTION_REFUSED`: «El servidor rechazó la conexión en el puerto. Verifica que el motor esté encendido y escuchando en esa interfaz.»
  - `TLS_ERROR`: «El certificado no es confiable. No se desactiva la validación TLS; corrige el certificado o usa loopback.»
  - `AUTH_REQUIRED`/`AUTH_FAILED`: «El servidor pide autenticación o rechazó la credencial.»
  - `HTTP_STATUS`/`PROTOCOL_MISMATCH`: «El servidor respondió, pero no como el protocolo esperado.»
- La prueba **no** guarda ni habilita el proveedor por sí sola; solo informa. No se ejecuta ningún escaneo de red.
- Si falla una fase, el usuario puede corregir datos y volver a probar o continuar bajo su responsabilidad solo en los casos permitidos por la política (por ejemplo, guardar como borrador deshabilitado no probado).

### Paso 6 — Detección o selección de protocolo

- Lista de protocolos/familias disponibles (Ollama chat/generate, OpenAI Chat Completions, OpenAI Responses, Anthropic Messages, OpenAI Embeddings, etc., según lo soportado por el registry y el adaptador).
- **Detección automática:** solo si la prueba de conectividad y la respuesta del endpoint aportan evidencia; se muestran los candidatos con la evidencia observada y, si hay empate o duda, se marca `UNKNOWN`.
- **Selección manual:** el usuario puede elegir siempre un protocolo; se indica el estado de su verificación (`NOT TESTED` hasta probar).
- **Nunca** se elige el protocolo por el número de puerto, el nombre del modelo o la semejanza con OpenAI.
- Al cambiar de protocolo se invalidan las evidencias de capacidad dependientes del protocolo anterior y se recalcula el endpoint por defecto.
- El usuario confirma el protocolo antes de continuar; si el servidor responde algo inesperado, se muestra `PROTOCOL_MISMATCH` y se permite volver.

### Paso 7 — Descubrimiento de modelos

- Botón «Descubrir modelos»; llama al adaptador del protocolo confirmado.
- Tabla con: `wireModelId` exacto, nombre visible si existe, ventana de contexto (con fuente), capacidades declaradas por el servidor (si existen), estado de capacidades (`DECLARED`/`UNKNOWN`/`NOT_TESTED`).
- El usuario selecciona uno o varios modelos para agregar; los modelos ya existentes en el proveedor se muestran como tales y no se duplican por comparación exacta del ID.
- Si el descubrimiento devuelve 0 modelos o falla, se ofrece **agregar modelo manualmente**: campo `wireModelId` obligatorio, nombre opcional, campos declarados de contexto/modalidades/streaming con estado `DECLARED` o `UNKNOWN` si se dejan vacíos.
- No se descargan archivos de modelo ni se instala nada. El botón de sincronización posterior reutiliza la misma lógica de reconciliación con vista previa.
- Los modelos marcados como no disponibles en el servidor no borran automáticamente los locales.

### Paso 8 — Prueba de generación

- Requiere un modelo seleccionado; se puede omitir guardando el estado `NOT_TESTED` y un aviso visible en la ficha.
- Opciones: usar streaming (si se quiere comprobar), timeout, cancelar.
- Prompt sintético fijo y mínimo; no se usan datos del usuario ni contenido de conversaciones.
- Antes de ejecutar, si el endpoint es LAN/remoto, se muestra un aviso de privacidad y de posible costo; se requiere confirmación explícita.
- Resultado: `COMPLETED`, `FAILED`, `CANCELLED`, con tiempos, si se observó streaming, código de error saneado. No se guarda la respuesta completa.
- Si el streaming se verificó, la evidencia `streaming=VERIFIED` se propone para el paso 9; si no se probó, no se infiere.
- Un fallo no impide necesariamente guardar como borrador deshabilitado; nunca se presenta como «conectado».

### Paso 9 — Detección de capacidades

- Matriz de capacidades con estado actual por modelo: Chat, Streaming, Reasoning, Tool calling, Structured output, Vision, Embeddings, Context window, Multimodalidad.
- El usuario elige qué sondas ejecutar (ninguna preseleccionada por defecto salvo Chat si ya se ejecutó la prueba de generación). Cada sonda requiere consentimiento y muestra qué enviará y a dónde.
- Las sondas son las del contrato ([LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md) §4.3); no ejecutan herramientas reales, no envían datos del usuario, no descargan modelos.
- Resultados:
  - Positivo → `VERIFIED` (fecha, sonda, versión, huella de endpoint).
  - Declarado por metadatos/usuario sin probar → `DECLARED`.
  - Negativo explícito → `UNSUPPORTED`.
  - Sin información / ambiguo → `UNKNOWN`.
  - Pendiente de probar → `NOT_TESTED`.
- Los errores inconcluyentes no cambian el estado; se muestran como «no concluyente» con el código saneado.
- El usuario puede omitir este paso; la revisión final mostrará qué capacidades quedan sin verificar.

### Paso 10 — Revisión y guardado portable

- Resumen de solo lectura: nombre, motor/pista, endpoint saneado, clasificación de transporte, protocolo(s), autenticación (solo tipo/estado, nunca valor), modelos seleccionados y parámetros básicos, matriz de capacidades con estados, advertencias pendientes.
- El botón «Guardar» ejecuta una operación atómica en el proceso principal:
  1. Revalidar DTOs, URL y política de red.
  2. Crear el proveedor deshabilitado (`ProviderService.create`).
  3. Cifrar/guardar credenciales en el vault si el usuario eligió auth.
  4. Crear los modelos seleccionados (`ModelService`) y la evidencia de capacidad inicial (`local_ai_capability_evidence`).
  5. Guardar metadatos `localAi` en `providerSettings`.
  6. Habilitar solo si la prueba de generación fue exitosa y el usuario lo confirma; en caso contrario, guardar deshabilitado.
- Si cualquier paso falla, se revierte la creación parcial (no queda proveedor a medio crear) y se muestra un error saneado.
- Tras guardar: mensaje de confirmación con enlace a la ficha LOCAL AI; estado de capacidades visible y fecha.
- El guardado es portable: los datos van a `chatsy-data`/SQLite y al vault; no se escribe en Registro de Windows, archivos JSON de usuario ni rutas absolutas.
- Cancelar antes de guardar no deja residuos.

## 4. Guardado y persistencia del borrador

- El borrador vive en memoria del renderer/proceso mientras el asistente está abierto; no se guarda en disco ni incluye secretos en claro.
- Opcionalmente se puede conservar un borrador local sin secretos para reanudar; si se implementa, debe vivir en `chatsy-data` y no contener claves. En MISIÓN 019 no se implementa.
- Al editar un proveedor existente, el asistente precarga la configuración no secreta; los secretos solo se indican como presentes y se pueden reemplazar o eliminar.
- Duplicar: copia nombre, endpoint, protocolo, modelos y parámetros no secretos; los secretos requieren confirmación explícita o reingreso. La copia obtiene un UUID nuevo.

## 5. Contrato IPC futuro (propuesta)

El renderer nunca ejecuta red, acceso a SQLite ni al vault directamente. Se propone un namespace `local_ai.*` (nombres definitivos los fijará la implementación):

| Operación | Entrada (DTO) | Salida (DTO sanitizado) |
|---|---|---|
| `local_ai.classifyEndpoint` | `{ baseUrl, allowPrivateNetworkConsent }` | `{ transportClass, originSanitized, warnings[] }` |
| `local_ai.testConnectivity` | `{ baseUrl, protocolHint?, authInput? (en memoria), timeoutMs }` | `DiagnosticReport` por fases; sin secretos |
| `local_ai.detectProtocols` | `{ baseUrl, probeToken, authInput? }` | `ProtocolCandidate[]` con evidencia |
| `local_ai.listModels` | `{ baseUrl, protocol, authInput? }` | `ModelDescriptor[]` |
| `local_ai.testGeneration` | `{ baseUrl, protocol, modelId, authInput?, stream, timeoutMs, consentRemoteCost }` | `GenerationTestResult` saneado |
| `local_ai.probeCapabilities` | `{ providerDraft, modelId, capabilities[], authInput?, consent }` | `CapabilityEvidence[]` |
| `local_ai.saveProvider` | `LocalAiProviderDraft` (secretos por canal separado o referencia) | `{ providerId, models[], capabilities[], status }` |
| `local_ai.cancelOperation` | `{ operationId }` | `{ cancelled }` |

Reglas:

- Los DTOs nunca transportan claves en claro más allá de la operación en curso; el proceso principal las cifra o las mantiene en memoria y no las devuelve.
- Cada operación valida entrada con Zod/JSON Schema en el proceso principal; no se confía en validaciones del renderer.
- Los mensajes de error siguen la taxonomía de [LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md) §5.1.
- No se añade una ruta alternativa por MCP, herramienta o plugin para leer secretos o ejecutar escaneos.

## 6. Validaciones y manejo de errores

- URL: esquema, credenciales, longitud, puerto, caracteres; no se permiten `file:`, `ftp:`, `data:` ni esquemas exóticos.
- Host: resolución y pinning DNS en el proceso principal; si resuelve a una IP bloqueada por política, `DNS_BLOCKED` sin conexión.
- Auth: campos vacíos no generan secreto; cabeceras válidas; valores con caracteres de control rechazados; límites de longitud.
- Modelos: `wireModelId` no vacío, sin canonicalizar; evitar duplicados exactos en el mismo proveedor; parámetros numéricos dentro de rango.
- Errores de red/TLS/auth siempre saneados; nunca se muestran tokens, cabeceras completas ni cuerpos de conversación.
- Cancelación en cualquier fase deja estado limpio; las operaciones largas muestran progreso y permiten cancelar.
- Fallo de guardado revierte la transacción; el asistente permanece abierto con los datos del usuario intactos.

## 7. Seguridad, privacidad y consentimientos

Se aplica [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md):

- Sin auth solo es cómodo en loopback; en LAN/remoto se advierte y se recomienda HTTPS + auth.
- El asistente muestra la clasificación del endpoint y advierte cuando el tráfico sale del equipo.
- No se escanea la red: solo se contacta el host/puerto introducido por el usuario.
- No se descargan modelos ni se instalan motores; cualquier acción futura de ese tipo sería un flujo separado con consentimiento explícito, origen, tamaño, hash y verificación.
- Las pruebas de generación/capacidad en remoto requieren confirmación de posible costo y de que el prompt sintético se enviará a un tercero.
- No hay fallback cloud automático si la prueba falla o el servidor local se cae.
- Las credenciales no se escriben en logs, borradores, exportaciones ni errores; el renderer nunca las recibe de vuelta.

## 8. Accesibilidad, i18n y diseño visual

- Todos los controles tienen etiqueta accesible, foco visible, orden lógico de tabulación y mensajes de error asociados al campo.
- Los estados (`VERIFIED`, `DECLARED`, `UNSUPPORTED`, `UNKNOWN`, `NOT_TESTED`) se muestran con texto además de icono/color.
- Los cambios de paso y resultados de pruebas se anuncian a lectores de pantalla sin robar foco en exceso.
- Animaciones respetan `prefers-reduced-motion`; no hay modales bloqueantes por aprendizaje ni por pruebas.
- Textos en es-MX como idioma principal; todas las cadenas pasan por i18n y por el gate `chatsy:i18n:check` cuando se implemente.
- Terminología coherente: «proveedor», «motor», «endpoint», «modelo», «capacidad», «verificado/declarado/no soportado/desconocido/sin probar»; evitar «CHATSY HOME» como término de UI.

## 9. Criterios de aceptación del asistente

| ID | Escenario | Resultado esperado |
|---|---|---|
| WIZ-01 | Abrir asistente desde LOCAL AI y bienvenida | Se abre sin editar código/JSON; no existe CTA CHATSY HOME |
| WIZ-02 | Seleccionar motor prioritario y uno adicional sin preset | Los hints se muestran como no verificados; no se declara compatibilidad |
| WIZ-03 | URL inválida, con credenciales o esquema no permitido | Rechazo inmediato con mensaje saneado; no se intenta conexión |
| WIZ-04 | Endpoint loopback / LAN / remoto | Clasificación correcta; advertencias y controles de consentimiento según clase |
| WIZ-05 | Prueba de conectividad con fallo DNS, TLS, auth o timeout | Fases y códigos correctos; sin secretos en mensajes; se puede reintentar/cancelar |
| WIZ-06 | Detección de protocolo | Solo candidatos con evidencia; nunca por puerto o parecido de API; selección manual permitida |
| WIZ-07 | Descubrimiento de modelos y alta manual | Se listan IDs exactos; manual permitido si falla; sin descargas |
| WIZ-08 | Prueba de generación con streaming y cancelación | Resultados honestos (`COMPLETED`/`CANCELLED`), sin guardar contenido; no auto-habilita si falla |
| WIZ-09 | Matriz de capacidades | Estados correctos; prueba no concluyente no marca `UNSUPPORTED`; sin inferencias por nombre |
| WIZ-10 | Guardar con vault bloqueado y con auth | Bloqueo cerrado; no hay secretos en claro; no queda proveedor parcial |
| WIZ-11 | Guardar y reabrir en otro volumen/letra | Configuración, modelos y evidencia persisten; se recalcula diagnóstico |
| WIZ-12 | Cancelar en cualquier paso | Sin residuos en disco, SQLite ni vault |

## 10. Fuera de alcance

- Implementar componentes, IPC, rutas, traducciones o pruebas en MISIÓN 019.
- Escaneo de red, mDNS, descubrimiento de servicios, autoinstalación de motores o descarga de modelos.
- Configuración de motores fuera de la app; la guía de infraestructura lo cubre en documentación aparte.
- Uso de CHATSY HOME como caso especial.
- Conceder permisos de herramientas o ejecutar pruebas de herramientas reales.

**Estado:** especificación documental. **Pruebas ejecutadas:** ninguna.
