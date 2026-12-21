# MISIÓN 021 — DIESEL — Auditoría de seguridad de endpoints LOCAL AI

> **Responsable:** DIESEL. **Base funcional:** v0.3.1 (`b5393e94f113d7643b8a83b161b0a46783b868a8`).
> **Fecha de corte:** 2026-12-21. **Modalidad:** auditoría estática independiente; no se contactaron endpoints, no se abrió el vault real ni se usaron datos reales.
> **Premisa de diseño:** las conexiones explícitas y autorizadas a `localhost` y redes privadas son una funcionalidad legítima y deben seguir siendo posibles.

## 1. Resumen ejecutivo y dictamen

**Dictamen: NO-GO para exposición general de proveedores personalizados hasta endurecer el contrato de destino, redirecciones y secretos.** La decisión de red actual es coherente para la comodidad local, pero no está expresada como una política de proveedor en el proceso principal: la validación de URL es de forma y ocurre sobre todo en el renderer; cualquier URL HTTP(S), incluidas IP privadas, metadatos y userinfo, es aceptada y persistida. Las redirecciones pueden llevar cuerpos de prompt a otro origen, y las cabeceras personalizadas y secretos embebidos en URLs quedan fuera del Vault.

No se recomienda deshabilitar `localhost`, RFC1918 ni el HTTP local de forma global. Se recomienda **autorización explícita por origen y por proveedor, con verificación en main, transporte mínimo necesario y auditoría sin contenido**.

| Control esperado | Estado estático en v0.3.1 |
|---|---|
| Validación de forma de URL en UI | Parcial: solo `http:`/`https:`, pero acepta loopback, IP privada, userinfo y query, y devuelve `true` para cadena vacía. |
| Validación equivalente en proceso principal | **No encontrada** en DTO, `ProviderService`, `config.ts` ni `customFetch`. |
| Permiso de loopback/red privada | Permitido sin política de origen; es funcionalidad legítima, pero sin consentimiento por destino. |
| TLS del sistema y proxy | Reutiliza `Electron net.fetch`/Chromium en chat y descubrimiento; no se halló desactivación global de verificación. |
| Credenciales en reposo | `api_keys` y `auth_config` con secretos: vault AES-256-GCM con AAD por proveedor. `extraHeaders` y URLs: fuera del vault. |
| Redirecciones | Hasta 20; se eliminan algunas cabeceras sensibles entre orígenes, pero 307/308 conservan el cuerpo y no toda cabecera de auth personalizada. |
| Escaneo de red | No se encontró barrido automático de puertos/LAN para proveedores. |
| Conexión automática al inicio | No se encontró sondeo a HOME; sí hay sincronización de modelos al guardar un cambio de endpoint por defecto. |
| Fallback cloud | El fallback de modelos es opt-in (apagado por defecto), pero no está restringido a local si el usuario configura modelos remotos. |
| Trazas | Cabeceras y query se redactan; con modo desarrollador se guardan cuerpos de hasta 512 KB de prompt/respuesta. |

## 2. Alcance, activos y fronteras de confianza

### 2.1 Activos

| Activo | Dónde vive | Riesgo principal |
|---|---|---|
| Claves de proveedores | Vault, campo `user_provider.api_keys`; en memoria al desbloquear | Exposición a destino no autorizado, cabecera inesperada, logs o backups no cifrados. |
| URL base y configuración de endpoint | `user_provider.endpoint_configs`, `default_chat_endpoint`, `provider_settings.extra_headers` | SSRF, redirecciones, secretos en URL/cabecera, filtración en recibos. |
| Prompts, adjuntos y resultados | Mensajes y adjuntos en DB/archivos; se envían al endpoint seleccionado | Salida a cloud/servicio inesperado por URL, redirección o fallback; trazas de desarrollo. |
| Herramientas MCP, capacidades de agentes | Configuración del agente/asistente, no del proveedor | Exposición de esquemas/resultados al endpoint y ejecución no deseada si la capacidad se asume. |
| Trazas y logs | `feature.trace`/logs locales; errores serializados | Fuga de prompts, tokens o URLs con secretos. |
| Vault (DEK, contraseña maestra) | `vault.json` y memoria | No debe debilitarse ni exponerse para facilitar endpoints locales. |

### 2.2 Frontera de confianza

- **Renderer:** no es una frontera de claves (así lo trata el diseño de Taste/Vault); puede ser comprometido por XSS, una extensión/plugin o una importación. Por ello una validación exclusivamente de renderer no es control de seguridad del proceso principal.
- **Proceso principal:** Único llamador legítimo de la red de proveedores y custodio de credenciales. Debe aplicar la política de destino, auth, timeouts y redirección.
- **Endpoint autorizado:** es de confianza para recibir el prompt, los adjuntos y el esquema de herramientas que el usuario envía al elegirlo, pero **no** para redirigir a terceros sin consentimiento ni para recibir secretos de otros proveedores.
- **Contenido no confiable:** respuestas de modelos, texto recuperado, herramientas MCP y páginas web no autorizan cambios de proveedor, red ni secretos.

## 3. Análisis por superficie

### 3.1 SSRF, DNS rebinding y autorización de destinos

La validación visible `validateApiHost` (`src/renderer/utils/api.ts:71-95`) acepta cualquier `http:`/`https:`, incluye loopback, RFC1918, link-local y `userinfo`, y considera válido el vacío. No hay una función equivalente en main: `ProviderEndpointConfigsSchema` admite `baseUrl: z.string().optional()` (`src/shared/data/api/schemas/providers.ts:42-48`), `ProviderService` persiste los overrides (`ProviderService.ts:242-283,514-518,597-606`) y `getBaseUrl` devuelve el valor tal cual (`src/main/ai/utils/provider.ts:24-52`). `customFetch` llama directamente a `net.fetch` (`src/main/ai/utils/customFetch.ts:158-200`).

Por tanto, un renderer comprometido o una importación/restauración manipulada puede configurar un proveedor apuntando a:

- servicios locales de la máquina (`127.0.0.1`, `localhost`, otros puertos);
- dispositivos de red privada, incluido el propio router;
- metadatos de la nube (`169.254.169.254`, `fd00:ec2::254`, etc.);
- cualquier host de Internet, con o sin TLS.

Como el usuario puede introducir legítimamente un endpoint local, el riesgo no se elimina prohibiendo redes privadas. **DNS rebinding:** hoy no hay una frontera de destino que se pueda eludir, porque todo destino queda permitido. Si en el futuro se añade una modalidad “solo público” o “solo local”, una comprobación DNS previa a la petición no basta: debe aplicarse a la dirección efectivamente conectada (resolver y fijar por intento) para que una respuesta TTL corta no cambie de pública a `127.0.0.1` entre la validación y la conexión. `net.fetch` de Chromium resuelve internamente, así que la implementación debe elegir un mecanismo que permita aplicar esa política (resolver/pin o transporte controlado) y probar el rebinding con un servidor simulado.

### 3.2 Redirecciones

`customFetch` sigue redirecciones manualmente, hasta 20 (`MAX_REDIRECTS` y `REDIRECT_STATUSES`), aceptando cualquier nuevo destino `http:`/`https:` (`customFetch.ts:31-33,101-140`). Entre orígenes distintos elimina `Authorization`, `Cookie`, `Cookie2`, `Proxy-Authorization` y nombres que terminan en `api-key` (`customFetch.ts:33,71-91`). Sin embargo:

- en 307/308 conserva el cuerpo, por lo que un prompt POST puede terminar en un host distinto del autorizado;
- no elimina cabeceras personalizadas con nombres como `X-Auth-Token`, `X-Secret` o `X-Token` añadidas vía `extraHeaders`;
- no limita el destino de la redirección a la allowlist del proveedor ni exige confirmación;
- permite bajar de HTTPS a HTTP (aunque quita algunas cabeceras sensibles), y limita el número pero no el tiempo.

**Impacto:** un endpoint configurado legítimamente puede delegar el prompt, el esquema de herramientas o una cabecera secreta a otro origen. El cuerpo de una petición de chat puede contener datos sensibles. Un GET de descubrimiento también puede ser dirigido a un servicio interno. El control actual de cabeceras es útil, pero incompleto.

### 3.3 HTTP, TLS y red privada

El sistema admite `http://` y `https://` sin distinguir interfaz de red. Los defaults de los presets locales son HTTP; eso es razonable en loopback. Sin embargo, `http://192.168.x.x` o un host remoto sin TLS reciben las mismas cabeceras `Authorization`/`X-Api-Key` y prompts que un host HTTPS, sin advertencia ni opt-in por host. La verificación TLS del sistema es un buen control: el descubrimiento y el chat usan la misma pila Chromium (`listModels.ts:95-109,180-205`), por lo que no hay una segunda pila Node con CAs divergentes. No se encontró un ajuste de proveedor para CA privada o certificado de cliente; la confianza se delega al almacén del sistema operativo.

### 3.4 Credenciales en reposo y en tránsito

El Vault (`CREDENTIAL_VAULT.md:60-89`; `src/main/services/credentials/providerSecrets.ts:29-30,57-75,116-132`) cifra `api_keys` y algunos `auth_config` con AES-256-GCM y AAD que incluye `providerId`. Es un control sólido que debe conservarse. Sus límites son relevantes aquí:

- `providerSettings.extraHeaders` es un mapa libre de cadenas (`src/shared/data/types/provider.ts:186-190`) que se guarda en `provider_settings` y se fusiona en las cabeceras (`config.ts:658-669`); **no** pasa por `encodeProviderApiKeys` ni `encodeAuthConfig`. El editor de cabeceras personalizadas permite cualquier valor (`ProviderCustomHeaderDrawer.tsx:328-349`). Un usuario que necesite `X-Token` o `X-API-Key` personalizada puede acabar guardando el secreto en claro en SQLite, WAL y backups.
- `endpointConfigs.baseUrl` admite userinfo y query; no se sanea ni se separa la parte secreta. Una URL `https://usuario:secreto@host/v1?token=...` es aceptada por la validación de forma y guardada en claro.
- `ProviderService` registra cambios de proveedor con `changes: Object.keys(dto)` (nombres de campo), no valores; es un buen patrón. Pero otras rutas (errores de red, trazas) deben comprobarse al añadir nuevos diagnósticos.
- La importación por enlace profundo incluye `apiKey` en el JSON codificado en Base64 embebido en la URL del protocolo (`providersImport.ts:24-53`; `useProviderDeepLinkImport.ts:35-41,110-117`). El Base64 no es cifrado; la URL puede quedar en el historial del manejador de protocolo, portapapeles, logs del sistema o en el estado de navegación de la ventana. La vista previa y la confirmación reducen el riesgo de envío, no la exposición previa del secreto.

### 3.5 Escaneo, conexiones automáticas y fallback

- **Escaneo:** no se encontró un barrido de puertos ni descubrimiento multicast/SSDP para proveedores. Los presets se siembran deshabilitados salvo HOME (ver auditoría de acoplamiento); el descubrimiento de modelos se inicia desde acciones de la UI. No se debe añadir un escáner de red para “facilitar” el BYOLLM.
- **Conexiones automáticas:** la siembra no hace red. Al guardar un cambio de endpoint/base URL en el editor de cabeceras, `ProviderCustomHeaderDrawer.tsx:359-366` llama a `syncProviderModels` en segundo plano; si ya hay modelos, la función retorna antes de buscar (`useProviderModelSync.ts:32-60`). La importación profunda solo crea/edita y navega; no consulta `/models` en ese hook. Es importante que la migración no use ese flujo de UI para no disparar tráfico no solicitado.
- **Fallback de modelos:** `readRetryPolicy` lee `chat.retry.enabled` y `chat.retry.fallback_model_ids` (`retryPolicy.ts:40-50`); los defaults son `false` y `[]` (`src/shared/data/preference/preferenceSchemas.ts:951-953`). Con el reintento activado, `buildFallbackModels` recorre los IDs configurados, sin comprobar si el proveedor es local o remoto (`buildFallbackModels.ts:113-165`), y `AiService.ts:1033-1054` los instala en la llamada. Por tanto no hay fallback oculto por defecto, pero un perfil con fallback cloud configurado puede enviar el prompt a la nube tras un fallo local. Si se exige “ausencia de fallback cloud” como invariante de un perfil local, hace falta un ámbito de política explícito; el toggle global actual no lo garantiza.

### 3.6 Herramientas, MCP, agentes y adjuntos

- La posibilidad de usar herramientas del modelo está condicionada por `isFunctionCallingModel` (`src/shared/utils/model.ts:76-78`); `resolveCapabilities` y `canModelConsumeTools` impiden exponer herramientas si la capacidad no está declarada (`src/main/ai/runtime/aiSdk/params/capabilities.ts:71-128`; `buildAgentParams.ts:533-545`). Esto es conservador y correcto: un modelo desconocido no recibe MCP por accidente. La contrapartida es que las capacidades desconocidas se muestran como no soportadas (LAI-03); no se deben “arreglar” habilitando tools a ciegas.
- Elegir un proveedor local no modifica las aprobaciones de herramientas ni las políticas de agente. Las herramientas/MCP que el usuario tenga activas pueden recibir esquemas y resultados; el endpoint las ve si llama herramientas. El contrato debe seguir separando permisos de proveedor de permisos de herramientas.
- Adjuntos: un modelo sin capacidad de visión conocida no recibe la imagen de forma nativa; se aplican presupuestos y rutas de texto/extracción (`AiService.ts:917-938`). No se comprobó en ejecución el contenido exacto de todos los adjuntos; la auditoría solo verifica la compuerta de capacidad.

### 3.7 Registros, trazas y telemetría

- Hay buenos controles: `chatErrorContext` redacta URL, cabeceras, cuerpos y secretos antes de serializar (`src/main/ai/utils/chatErrorContext.ts:1-86`); `redactRecord`, `redactUrlParams` y `redactSecretText` se usan en la capa de observabilidad (`httpTraceFetch.ts:7,79-85,115-122`). Las pruebas existentes de `customFetch` y `serializeError` fijan redacciones, aunque no se ejecutaron aquí.
- `httpTraceFetch` registra URL, método, estado y cabeceras redactadas; si `app.developer_mode.enabled` está activo, `applyHttpTrace` habilita `recordSpanBodies` y captura hasta 512 KB del cuerpo de solicitud y respuesta (`httpTraceFetch.ts:21-27,40-47,80-86,190-200`). `TraceStorageService` persiste las trazas como JSONL en claro en el directorio de trazas; su propio código advierte que pueden contener prompts/cuerpos crudos (`src/main/ai/observability/storage/TraceStorageService.ts:226,569-575`).
- Telemetría: no se encontró una ruta de telemetría específica de HOME. El modo desarrollador es una decisión explícita; aun así, migrar o diagnosticar proveedores no debe activarlo ni adjuntar trazas crudas. La afirmación de “sin telemetría” de otras misiones no se revalidó en ejecución aquí.

## 4. Hallazgos

### SEC-01 — La política de destinos no vive en el proceso principal

- **Severidad:** HIGH.
- **Evidencia:** `src/renderer/utils/api.ts:71-95`; `src/shared/data/api/schemas/providers.ts:42-48,98-121`; `ProviderService.ts:242-283,514-518,597-606`; `src/main/ai/utils/provider.ts:24-52`; `customFetch.ts:158-200`.
- **Ataque/impacto:** un renderer comprometido, un enlace/importación manipulada o una restauración de DB con proveedores alterados pueden convertir al proceso principal en cliente HTTP hacia servicios internos, metadatos cloud o hosts de Internet. La validación de UI no es defensa frente a esas vías. En un flujo normal el usuario que escribe el host es la autoridad; por eso no se propone bloquear RFC1918/loopback.
- **Remediación:** crear una política de destino en main, invocada en creación/actualización/importación/restauración y en cada salto de redirección. Clasificar origen y ámbito (loopback, LAN, público), registrar consentimiento explícito por proveedor y origen (no por nombre de modelo), rechazar esquemas distintos de `http/https`, userinfo y fragmentos, y permitir loopback/LAN solo conforme a esa política. Para modos “solo local” o “sin privadas”, aplicar la decisión a la IP conectada y probar DNS rebinding. Mantener `customFetch` como punto de aplicación, no desactivar protecciones globales de Chromium.

### SEC-02 — Secretos en URL y cabeceras personalizadas fuera del Vault

- **Severidad:** HIGH.
- **Evidencia:** `providerSecrets.ts:57-75,116-132`; `src/shared/data/types/provider.ts:186-190`; `ProviderCustomHeaderDrawer.tsx:328-349`; `config.ts:658-669,941-958`; `src/renderer/utils/api.ts:41-95`.
- **Impacto:** `providerSettings.extraHeaders` y `endpointConfigs.baseUrl` se persisten en texto claro en la DB/WAL y en backups v7 no cifrados; un secreto con nombre de cabecera no reconocido no está protegido por el Vault. `validateApiHost` no rechaza userinfo ni query; el usuario puede pasar una llave en la URL. Un backup o una copia del perfil filtra la credencial.
- **Remediación:** guardar solo secretos en el Vault bajo scopes por proveedor; usar `authConfig` con modo/encabezado/prefijo y aplicar la inyección en main; rechazar/aislar userinfo y query en URLs o, si son necesarias, tratarlas como secreto vault y nunca mostrarlas en logs/recibos. Auditar `extraHeaders` existentes y ofrecer migración explícita de valores sensibles, sin reescribir silenciosamente cabeceras arbitrarias. Aplicar en el mismo cambio el rediseño de auth de LAI-06.

### SEC-03 — Redirecciones con cuerpo y cabeceras personalizadas

- **Severidad:** HIGH.
- **Evidencia:** `customFetch.ts:31-33,71-140`.
- **Impacto:** un `307`/`308` a otro origen reenvía el cuerpo (prompt/adjuntos) y las cabeceras no reconocidas como sensibles (p. ej. `X-Auth-Token`); un `302` transforma el POST en GET, pero puede dirigir el GET a un host interno. Se permiten hasta 20 saltos y destinos fuera del origen configurado.
- **Remediación:** por defecto no seguir redirecciones entre orígenes; devolver error de política con opción de que el usuario añada el nuevo origen a la allowlist. Nunca reenviar cuerpo ni cabeceras personalizadas a un origen no autorizado; prohibir `https→http`; limitar saltos y tiempo; registrar solo origen y motivo. Probar todos los códigos (301/302/303/307/308), downgrade y cabeceras `X-*` sensibles.

### SEC-04 — HTTP remoto sin consentimiento por origen

- **Severidad:** MEDIUM.
- **Evidencia:** `validateApiHost` acepta `http:` para cualquier host; `defaultHeaders` envía bearer/API key (`src/main/ai/utils/provider.ts:98-105`); presets locales usan `http://localhost`.
- **Impacto:** un endpoint LAN o remoto sin TLS recibe credenciales y prompts en claro; en una LAN hostil o Wi-Fi compartido se expone el contenido. En loopback el riesgo es normalmente menor y debe seguir permitido.
- **Remediación:** permitir HTTP loopback con aviso mínimo; exigir confirmación por origen para HTTP fuera de loopback y mostrar el riesgo; preferir HTTPS o túnel para LAN. Mantener TLS del sistema/proxy; no desactivar validación de certificados globalmente. Si se añade CA privada, hacerlo opt-in por proveedor y registrar su configuración como no secreta.

### SEC-05 — Fallback de reintento puede cruzar a la nube si el usuario lo habilita

- **Severidad:** MEDIUM.
- **Evidencia:** `retryPolicy.ts:40-50`; `preferenceSchemas.ts:951-953`; `buildFallbackModels.ts:113-165`; `AiService.ts:1033-1054`.
- **Impacto:** el comportamiento por defecto es correcto (reintento/fallback desactivado). Si un perfil hereda o el usuario configura un modelo en la nube como fallback, un fallo local puede enviar automáticamente el prompt a ese proveedor. No es un fallback silencioso de fábrica, pero sí una ruta automática que contradice una lectura estricta de “sin fallback cloud”.
- **Remediación:** definir un ámbito de política (por ejemplo, “solo local” por sesión/perfil/proveedor) que filtre `fallbackModelIds` a orígenes permitidos, o exigir confirmación explícita por cada cambio de proveedor de un fallback. Mostrar en la UI del fallback los proveedores/orígenes destino. Nunca convertir el fallback en una cadena automática no visible.

### SEC-06 — Importación por enlace con credencial en la URL

- **Severidad:** MEDIUM.
- **Evidencia:** `src/main/services/protocol/handlers/providersImport.ts:24-53`; `src/renderer/pages/settings/ProviderSettings/hooks/useProviderDeepLinkImport.ts:35-41,93-118`.
- **Impacto:** la API key viaja en Base64 en la URL del protocolo, no cifrada, y se copia al query de la ventana/renderer; puede persistir en historial del SO, logs, portapapeles o telemetría de terceros. El diálogo sí muestra destino y pide confirmación, lo cual reduce el envío accidental, no la exposición en tránsito local.
- **Remediación:** no usar enlaces con secretos para el flujo de proveedores locales/migración. Si se conserva compatibilidad, mostrar el riesgo, aceptar solo URL/ID sin llave y pedir la credencial en la UI, o usar un canal local autenticado de un solo uso. Limpiar el query de la ventana y evitar registrar el valor. Como mínimo, no incluirlo en la migración automática.

### SEC-07 — Trazas de desarrollo con cuerpos crudos

- **Severidad:** MEDIUM (solo con modo desarrollador activo; no se observó activación por defecto).
- **Evidencia:** `httpTraceFetch.ts:21-27,40-47,80-86,190-200`; `TraceStorageService.ts:226,569-575`.
- **Impacto:** con `app.developer_mode.enabled`, se almacenan hasta 512 KB de prompt/respuesta por tramo en JSONL local en claro. Si el usuario comparte diagnósticos o hace backup del perfil sin la protección adecuada, se filtran conversaciones, adjuntos o respuestas de herramientas. Un endpoint local no cambia esa exposición.
- **Remediación:** no activar el modo desarrollador en migraciones; separar explícitamente “diagnóstico sin contenido” y “capturar contenido” con advertencia/opt-in; acotar retención y borrado; redactar también valores de cabeceras personalizadas y no incluir cuerpos en exportaciones de diagnóstico por defecto.

## 5. Controles positivos que deben conservarse

1. **Loopback/LAN permitidos:** no sustituir el problema por una lista negra de redes privadas; se necesita política explícita por origen.
2. **TLS y proxy consistentes:** chat y descubrimiento usan la misma pila Chromium; no introducir una segunda pila desprotegida para “arreglar” modelos.
3. **Vault autenticado:** AES-256-GCM, DEK envuelta y AAD por proveedor; no guardar contraseñas ni DEK en claro.
4. **Cabeceras de atribución solo canónicas:** los proveedores personalizados, incluido `chatsy-home`, no reciben `HTTP-Referer`/`X-Title` de CHATSY STUDIO; conservarlo al añadir auth.
5. **Sin escaneo automático:** no añadir barrido de puertos; cada origen debe provenir de configuración/consentimiento.
6. **Herramientas conservadoras:** no habilitar tools/MCP por el mero nombre de un modelo; conservar la compuerta por capacidad y la separación de permisos de agente.
7. **Sin fallback por defecto:** mantener `chat.retry.enabled=false` y lista vacía; cualquier fallback debe ser visible y acotado.
8. **Redacción en errores:** no deshacer las protecciones de `chatErrorContext`, `redactUrlParams`, `redactRecord`; ampliar su alcance a toda cabecera declarada sensible y a `extraHeaders`.

## 6. Riesgo residual y límites de esta auditoría

- No se ejecutó ningún servidor simulado, interceptor, prueba de TLS, fuzz de URL, análisis de DNS rebinding ni ataque de redirección. Las descripciones de ataque son análisis de código; las pruebas necesarias están en [DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md](DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md).
- No se revisaron todos los flujos de archivos adjuntos, OAuth, plugins, navegador, MCP ni enlaces externos ajenos al proveedor; solo la interfaz que comparten con LOCAL AI.
- No se afirma que el Vault sea criptográficamente perfecto ni que todos los logs estén libres de datos: se verificaron los controles citados. El diseño de Taste/Vault de MISIÓN 018 condiciona la integración a revisión criptográfica y pruebas propias.
- La política de consentimiento por origen y el transporte con control de IP son propuestas de diseño; requieren revisión de arquitectura y pruebas de aceptación antes de implementarse.

## 7. Criterios de autorización de seguridad

Antes de autorizar implementación definitiva deben aprobarse, como mínimo: (a) política de destinos por proveedor con loopback/LAN permitidos y consentimiento; (b) redirecciones solo al mismo origen o a origen añadido explícitamente, sin cuerpos cruzados; (c) credenciales de auth y cualquier secreto de cabecera dentro del Vault, con URL saneada; (d) política de timeout/abort común; (e) ámbito explícito para el fallback remoto; (f) pruebas de no fuga con fixtures sintéticas que cubran SEC-01..SEC-07. Sin (a)-(c), los hallazgos HIGH permanecen abiertos.
