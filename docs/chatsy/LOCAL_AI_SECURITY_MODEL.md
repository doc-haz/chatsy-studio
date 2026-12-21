# CHATSY STUDIO — Modelo de seguridad y privacidad para LOCAL AI

> **MISIÓN 019 — NOVA.** Fase I: controles de seguridad para proveedores LOCAL AI.
> **Estado:** diseño normativo de seguridad. No se implementaron controles, no se ejecutaron pruebas de seguridad y no se modificó la política de red existente.
> **Alcance:** endpoints HTTP/HTTPS, autenticación, redirecciones, acceso a redes privadas, SSRF, DNS rebinding, errores, credenciales, registros, fallback cloud, operación offline, ejecución de herramientas, permisos de agentes, MCP, adjuntos y bases de conocimiento.
> **Documentos relacionados:** [LOCAL_AI_ARCHITECTURE.md](LOCAL_AI_ARCHITECTURE.md), [LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md), [LOCAL_AI_CONNECTION_WIZARD_SPEC.md](LOCAL_AI_CONNECTION_WIZARD_SPEC.md), [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md), [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md).

## 1. Objetivos, activos y supuestos

### 1.1 Activos a proteger

| Activo | Riesgo | Control principal |
|---|---|---|
| API keys, tokens y cabeceras de autenticación de proveedores | Robo y uso no autorizado de servidores locales/remotos | Credential Vault con AAD por proveedor; nunca en claro en DB, logs, renderer ni exportaciones |
| Endpoints y topología de red privada | Reconocimiento y acceso a servicios internos | Solo hosts/puertos configurados; sin escaneos; pinning DNS; bloqueo de SSRF y metadatos cloud |
| Prompts, conversaciones, adjuntos y datos clínicos | Fuga al servidor elegido o a terceros | Clasificación de destino visible; sin telemetría; sin fallback; advertencia explícita para LAN/remoto; Taste nunca envía evidencia literal |
| Herramientas, MCP, agentes y Knowledge Bases | Escalamiento de privilegios desde una respuesta o servidor local malicioso | Los mismos permisos y aprobaciones que cualquier proveedor; contenido de respuesta no confiable |
| Evidencia de capacidades y diagnósticos | Fuga de metadatos/hábitos | Solo DTOs saneados; sin secretos ni contenido; retención mínima |
| Integridad de configuración y vault | Corrupción o manipulación | Escritura atómica/transaccional existente; bloqueo cerrado; validación en proceso principal |

### 1.2 Supuestos y fuera de alcance

- El propietario controla el equipo cliente, pero el equipo, la LAN o un servidor de terceros pueden ser hostiles o estar comprometidos. No se promete resistencia ante malware con control de la sesión desbloqueada, keyloggers, coerción o compromiso del sistema operativo.
- Una IA local en el mismo equipo evita salir a Internet, pero no es sinónimo automático de privacidad absoluta: el equipo puede estar comprometido, un `localhost` puede ser un túnel/proxy a un servicio remoto y el servidor local puede registrar prompts.
- Una LAN privada no es una red de confianza implícita: otros dispositivos pueden escuchar o atacar; el propietario debe autorizarla explícitamente.
- Un servidor externo administrado por terceros puede registrar prompts, retenerlos o compartirlos según sus políticas; CHATSY no garantiza privacidad absoluta de ese servidor.
- No se modifica la política global existente de fetch (`app.fetch.allow_private_network`) ni el formato del vault; LOCAL AI usa controles propios más estrictos.

## 2. Distinción de inferencia: local, LAN y remota

| Clase de endpoint | Criterio técnico | Confianza y garantía | Requisitos |
|---|---|---|---|
| **Mismo equipo / loopback** (`same_device`) | Host configurado y resuelto como `localhost`, `127.0.0.0/8` o `::1` | El tráfico no sale por la interfaz externa; no garantiza que el servidor no haga llamadas salientes ni que el equipo esté libre de malware; no prueba dónde se ejecuta el cómputo | Permitido con advertencia mínima; HTTP tolerable con aviso; sin auth obligatoria (recomendada si otro usuario local comparte el equipo); TLS si está disponible |
| **LAN / red privada autorizada** (`lan`) | IP en rango privado/ULA/link-local (RFC1918, `fc00::/7`, etc.) tras resolución | Red local fuera del control exclusivo de CHATSY; otros equipos pueden interceptar; TLS y auth evitan ataques pasivos y uso anónimo | **Consentimiento explícito de red privada por proveedor**; HTTPS preferido/obligatorio si el servidor lo soporta; auth recomendada/requerida por la política; firewall del servidor restringido; sin escaneo |
| **Remoto / terceros** (`remote`) | Host público o servicio gestionado por un tercero (incluye gateways y nubes) | Datos procesados por un tercero; pueden aplicar retención, entrenamiento o registro según sus términos; no hay garantía de privacidad absoluta | HTTPS obligatorio; advertencia de privacidad y posible costo; auth si aplica; sin fallback automático; el usuario decide qué enviar |
| **Desconocido** (`unknown`) | No se pudo resolver o clasificar | Se trata como remoto para controles | Bloquear operaciones hasta clasificar o aplicar política remota; nunca asumir local |

La UI y el contrato de proveedor deben mostrar siempre la clase de endpoint configurado y la leyenda «la clase describe el endpoint, no prueba el lugar de cómputo». En el registro universal, el nivel 5 (inferencia) permanece `unknown` salvo evidencia reportada.

## 3. Controles de red y transporte

### 3.1 Esquemas, URL y TLS

- Solo `http:` y `https:` (rechazar `file:`, `data:`, `ftp:`, `javascript:`, `blob:` y cualquier otro esquema).
- Rechazar credenciales embebidas (`user:pass@`), query string y fragmento en la URL del endpoint; guardar/loguear solo origen saneado (`scheme://host:port`) y, si acaso, path base sin secretos.
- **HTTPS obligatorio para destinos remotos.** HTTP solo se permite en loopback o LAN con consentimiento explícito y advertencia visible; nunca se degrada automáticamente de HTTPS a HTTP ni se sigue una redirección a HTTP.
- Validación TLS estricta con el almacén de confianza del sistema/Electron; verificar certificado, cadena, nombre de host/SNI y vigencia. No existe opción para desactivar globalmente la validación (`NODE_TLS_REJECT_UNAUTHORIZED=0` prohibido). Certificados autofirmados o CA privadas no se aceptan por defecto; si en el futuro se admite confianza explícita por host, requiere diseño y consentimiento separados.
- Errores TLS se reportan como `TLS_ERROR` sin exponer detalles internos del certificado en logs; la UI explica que no se desactiva la validación.

### 3.2 Acceso a redes privadas y consentimiento

- El acceso a un host loopback se permite por defecto (con advertencia básica).
- El acceso a una LAN requiere **consentimiento explícito por proveedor** (registrado localmente con fecha y alcance host/puerto). No se habilita por heredar `app.fetch.allow_private_network` ni por una preferencia global.
- El consentimiento es específico del host/puerto configurado; si el usuario cambia el endpoint a otro host privado, debe consentir de nuevo.
- No se escanea la red: ni barrido de puertos, ni enumeración de subredes, ni mDNS/Bonjour/SSDP/broadcast, ni ping sweep, ni sondeo de hosts distintos al configurado.
- Bloqueo de direcciones especiales no permitidas como destino de proveedor: link-local de metadatos cloud (p. ej. `169.254.169.254`, `fd00:ec2::254`, `100.100.100.200`), rangos de multicast/broadcast, direcciones no especificadas (`0.0.0.0`, `::`), rangos reservados de documentación/benchmark salvo los casos que la política existente ya contempla para resolución (no para destinos de proveedor). Cualquier dirección no enrutable o ambigua se rechaza.
- Los rangos privados se permiten **solo** cuando coinciden con el host/puerto configurado y consentido; nunca para URLs provenientes de contenido no confiable.

### 3.3 Protección contra SSRF

- Solo el proceso principal y únicamente el flujo de configuración/diagnóstico/inferencia de proveedores puede iniciar conexiones a endpoints configurados por el propietario. El renderer envía DTOs validados; nunca una URL arbitraria a fetch.
- El modelo, una herramienta, una página web, un MCP o un mensaje no pueden cambiar el endpoint de un proveedor, invocar el diagnóstico contra una URL arbitraria ni pedir conexiones a destinos no configurados.
- No existe un endpoint IPC genérico de «probar URL» sin validación ni un proxy abierto. Las operaciones de diagnóstico están atadas a un borrador/perfil con host explícito y consentimiento.
- La validación de URL/red se ejecuta en el proceso principal después de normalizar la IP (incluidas IPv4-mapped IPv6 `::ffff:127.0.0.1` y formas alternativas) y antes de abrir el socket.
- Bloqueo de cabeceras peligrosas introducidas por el usuario (`Host`, `Proxy-Authorization`), límites de tamaño y nombres válidos; no se permiten cabeceras que alteren el enrutamiento interno.

### 3.4 DNS rebinding y fijación de dirección

- Resolver DNS con todas las direcciones (`lookup(..., { all: true })`), filtrar por política y **fijar** la dirección concreta aprobada en el socket/cliente HTTP (pinning), conservando `Host` y SNI. Nunca se resuelve dos veces con resultados potencialmente distintos entre validación y conexión.
- Rechazar si alguna dirección resuelta cae en un rango no permitido; no se elige solo la primera sin validar todas.
- En cada redirección se revalida el nuevo destino (esquema, host, IP, puerto) y se vuelve a aplicar pinning; se prohíbe redirigir a rangos no consentidos, a metadatos cloud o bajar de HTTPS a HTTP.
- Se limita el número de redirecciones (propuesta alineada con el updater: máximo 5) y se eliminan `Authorization`, `Cookie`, `Proxy-Authorization` y cabeceras de autenticación personalizadas al cambiar de origen. Por defecto, LOCAL AI **no sigue redirecciones** salvo que el adaptador lo requiera y las reglas anteriores se cumplan.
- La caché DNS no se usa para saltarse el pinning; TTL no reabre la validación.

### 3.5 Redirecciones y respuestas

- Redirecciones controladas manualmente, nunca automáticas por defecto en generación; límite de saltos; registro de origen final saneado.
- Límite de tamaño de respuesta no streaming (propuesta: 4 MiB para listas de modelos; el chat normal conserva sus límites) y límites por chunk/duración en streaming; al exceder: `SIZE_LIMIT`.
- Descompresión con límite de expansión; no procesar `Content-Encoding` inesperado sin límite.
- Timeouts separados de conexión, primera respuesta y total; cancelación por señal.
- Parseo JSON/SSE seguro; no `eval`, no ejecución de código; cuerpos de error acotados y saneados.

### 3.6 Reutilización de primitivas existentes

- Se reutilizan `resolveRemoteFetchUrl`, `createLookup`, pinning de `remoteUrlSafety.ts`/`remoteFetch.ts`/`pinnedDispatcher.ts`, `ProxyService` (loopback siempre fuera del proxy), `NetworkService` y `redaction.ts`.
- `fetchRemoteText` actual no es suficiente para streaming (límite de cuerpo 1 MiB, lectura completa) y su permiso `app.fetch.allow_private_network` es global; LOCAL AI requiere una variante dedicada con streaming acotado, consentimiento por proveedor y pinning equivalente. Esta variante es trabajo de implementación futura.
- El proxy global del usuario se respeta para destinos remotos según configuración existente; loopback/LAN directo con dispatcher fijado, salvo que el propietario configure lo contrario explícitamente. No se confía en variables de entorno de proxy para redirigir tráfico local a un tercero sin aviso.

## 4. Autenticación y aislamiento de credenciales

- Tipos permitidos: sin auth, API key Bearer (`Authorization`), encabezado personalizado con valor secreto; reutilización de credenciales existentes del proveedor migrado.
- Los secretos se cifran solo con el Credential Vault existente y AAD por `providerId`; no se cambia el formato del vault ni se almacenan en `user_provider` en claro. Los metadatos enmascarados (id, label, isEnabled) pueden permanecer visibles para listar mientras está bloqueado.
- Al bloquear el vault se limpia la DEK y se descartan copias en memoria de secretos descifrados (mejor esfuerzo); las operaciones que requieren auth devuelven `VAULT_LOCKED` y no hay fallback a otra credencial, a otro proveedor ni a texto plano.
- Las credenciales nunca pasan al renderer después de guardadas; la UI solo muestra presencia/etiqueta y permite reemplazar/eliminar. No se incluyen en logs, diagnóstico, evidencia de capacidades, exportaciones ni objetos de sincronización.
- Una credencial pertenece a un proveedor; no se reutiliza automáticamente en otro proveedor ni se envía a un host distinto al configurado. Al cambiar de origen por redirección se eliminan las cabeceras de auth.
- No se guardan contraseñas maestras ni frases de recuperación; el desbloqueo/Trusted Device se rige por [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §4.

## 5. Prevención de fallback cloud no autorizado y operación offline

- **Sin fallback automático:** si un proveedor LOCAL AI falla (caído, timeout, auth, modelo ausente o capacidad no soportada), la aplicación muestra el error y no reintenta en un proveedor remoto ni en la nube. Se conserva la regla existente de fallback opt-in (`chat.retry.enabled=false` por defecto y solo entre modelos configurados por el usuario); LOCAL AI nunca activa esa regla por sí solo.
- **Sin telemetría:** `CHATSY_TELEMETRY_ENABLED=false`; no se añaden eventos, analytics ni Sentry para LOCAL AI.
- **Sin catálogos remotos:** los catálogos remotos siguen desactivados por defecto y requieren consentimiento explícito ajeno a LOCAL AI.
- **Sin descargas/instalaciones automáticas:** el asistente no instala motores ni descarga modelos; cualquier descarga futura es un flujo separado con consentimiento, origen, tamaño y hash.
- **Sin comprobación de actualizaciones:** el Native Updater sigue deshabilitado (`CHATSY_APP_UPDATES_ENABLED=false`); LOCAL AI no consulta feeds ni manifiestos.
- **Operación offline:** proveedores loopback/LAN configurados deben funcionar sin Internet; no se requiere resolver dominios públicos, ni OAuth, ni servicio de CHATSY. Si el host configurado es un nombre que solo resuelve vía DNS externo, se reporta el fallo honestamente; `localhost`/IP privada funcionan offline.
- Los errores de red no bloquean el arranque ni el uso de conversaciones existentes; el estado de conexión se muestra como diagnóstico, no como fallo global.

## 6. Herramientas, agentes, MCP, adjuntos y Knowledge Bases

- **Una IA local no obtiene permisos adicionales por ser local.** Las aprobaciones de herramientas, sandbox, listas de comandos y políticas de agente existentes se aplican igual que con proveedores remotos.
- La capacidad `tool_calling` `VERIFIED` solo significa que el endpoint acepta el protocolo de herramientas y devuelve llamadas estructuradas; no habilita herramientas ni ejecuta nada. Las sondas usan herramientas inertes y nunca ejecutan comandos.
- Las respuestas del servidor (local, LAN o remoto) son **contenido no confiable**: no pueden cambiar endpoints, credenciales, políticas de herramientas, ni concederse permisos; el modelo no puede invocar operaciones de diagnóstico ni el wizard.
- **MCP:** los servidores MCP no reciben acceso a `local_ai.*`, al vault ni a la configuración de proveedores; LOCAL AI no modifica permisos MCP. El mismo modelo de amenazas aplica a MCP local o remoto.
- **Adjuntos:** se procesan con las mismas reglas de tamaño, tipo y escaneo que hoy; enviar un adjunto a un endpoint LAN/remoto requiere la misma decisión del usuario que enviar texto y se muestra la clase de destino.
- **Knowledge Bases:** LOCAL AI no añade, indexa ni embebe candidatos automáticamente; las KB mantienen su flujo y permisos. Las respuestas del modelo no escriben en KB ni en memoria de agente sin acción existente.
- Un servidor local malicioso puede devolver prompt injection o contenido dañino; se trata como no confiable, no obtiene permisos extra y no se le muestran secretos de otros proveedores.

## 7. Registros, diagnósticos y minimización

- Reutilizar `LoggerService` y `redaction.ts`; además, LOCAL AI aplica una allowlist de campos propios: IDs opacos, clase de error, fase, tiempos, conteos y origen saneado. No se registran prompts, respuestas, adjuntos, API keys, cabeceras de auth ni URLs completas con query.
- Los diagnósticos muestran fase y código saneado; nunca stack traces al renderer ni detalles internos de TLS que revelen rutas locales. Los errores de descifrado no imprimen plaintext.
- La evidencia de capacidad guarda solo estado, fuente, sondas, fecha, huella de endpoint y nota saneada; no guarda cuerpos de respuesta ni tokens.
- No se añade telemetría ni exportación automática de diagnósticos. Una exportación de soporte futura debe ser explícita, revisada por el usuario y excluir secretos (y aun así es best-effort, no DLP).
- Crash dumps, logs y temporales quedan sujetos a la política existente; no se escriben secretos adicionales en ellos.

## 8. Relación con TASTE ENGINE y Universal Provider Registry

- El recibo de ejecución (nivel 2/5) guarda solo origen saneado, tipo de endpoint, clase de red declarada y estados `Claim<T>`; nunca API key, ruta completa, query ni prompt.
- La clase `same_device` se registra como propiedad del endpoint configurado, no como prueba de inferencia local; el nivel 5 permanece `unknown` salvo evidencia reportada.
- Las observaciones de rendimiento no contienen prompts, respuestas, IDs de conversación ni credenciales; los vínculos locales quedan fuera de exportación/sincronización.
- El bloque compilado de preferencias Taste enviado al modelo puede revelar preferencias del propietario al operador del endpoint (local, LAN o tercero); la UI debe mostrar el destino y Taste nunca incluye evidencia literal ni secretos. Ver [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §3.

## 9. Matriz de amenazas y controles

| Escenario | Impacto | Control primario | Riesgo residual |
|---|---|---|---|
| Endpoint malicioso intenta leer otros secretos | Robo de credenciales | Aislamiento por proveedor, vault, sin reenvío de cabeceras, sin acceso a otros proveedores | Un servidor puede registrar el prompt que sí recibe |
| SSRF desde contenido o herramienta | Acceso a red interna/metadatos cloud | Sin fetch arbitrario para modelos/herramientas; allowlist de host configurado; bloqueo de link-local/metadatos | Error de implementación futura; pruebas adversariales requeridas |
| DNS rebinding a servicio interno | Bypass de allowlist | Resolución única + pinning de IP + revalidación de redirecciones | Configuración DNS local maliciosa fuera del proceso |
| Redirección a HTTP o a otro host con auth | Fuga de API key | Redirecciones deshabilitadas/controladas, eliminación de auth al cambiar origen, prohibición de downgrade | Adaptador futuro que siga redirecciones sin reglas |
| LAN hostil intercepta HTTP | Lectura de prompts/credenciales | HTTPS recomendado/obligatorio, auth, advertencia al usar HTTP en LAN, consentimiento explícito | Usuario acepta riesgo en red no confiable |
| Servidor remoto de terceros registra datos | Fuga de prompts/datos | Advertencia de terceros, HTTPS, sin fallback, control del usuario sobre qué enviar | Política del tercero fuera de control |
| Vault bloqueado y acceso local | Exposición de secretos | Limpieza de DEK, fail-closed, sin copias en claro | Malware con sesión desbloqueada |
| Respuesta maliciosa intenta escalar permisos | Ejecución no autorizada | Mismo modelo de permisos; sin herramientas automáticas; salida no confiable | Prompt injection persuasivo al usuario |
| Escaneo de red o fuga de topología | Reconocimiento | Sin escaneos/mDNS/broadcast; solo host configurado | Escaneo manual fuera de la app |
| Logs/diagnósticos con secretos | Fuga local | Allowlist, redacción, no payload | Bugs futuros; pruebas de fuga |
| Fallback silencioso a nube | Envío no consentido | Sin fallback automático, telemetría y catálogos remotos off | Configuración explícita futura mal entendida |
| Denegación por respuestas enormes/streams infinitos | Consumo de memoria | Límites de bytes/tiempo/chunks, timeouts, cancelación | Ajustes del usuario demasiado laxos |

## 10. Requisitos de seguridad verificables

| ID | Requisito | Prueba prevista |
|---|---|---|
| LSEC-01 | Solo HTTP/HTTPS; sin credenciales embebidas, query ni fragmento | AC-LI-SEC-01 |
| LSEC-02 | HTTPS obligatorio en remoto; HTTP solo loopback/LAN con consentimiento explícito y sin downgrade | AC-LI-SEC-02 |
| LSEC-03 | Validación TLS estricta sin opción de desactivar; certificados inválidos fallan cerrado | AC-LI-SEC-03 |
| LSEC-04 | Resolución DNS validada y fijada; DNS rebinding bloqueado; revalidación tras redirección | AC-LI-SEC-04 |
| LSEC-05 | Sin SSRF desde modelo, herramienta, MCP o contenido no confiable; bloqueo de metadatos cloud/link-local | AC-LI-SEC-05 |
| LSEC-06 | Sin escaneos de red, mDNS, broadcast ni hosts no configurados | AC-LI-SEC-06 |
| LSEC-07 | Red privada requiere consentimiento por proveedor; no se hereda de `app.fetch.allow_private_network` | AC-LI-SEC-07 |
| LSEC-08 | Credenciales solo en vault; nunca en logs, renderer, SQLite en claro, exportaciones ni evidencia | AC-LI-SEC-08 |
| LSEC-09 | Vault bloqueado falla cerrado y limpia secretos/cachés; sin fallback | AC-LI-VAULT-01..03 |
| LSEC-10 | Sin fallback cloud automático; sin telemetría; sin descargas/instalaciones automáticas | AC-LI-NOFALLBACK-01..03 |
| LSEC-11 | Operación offline con loopback/LAN | AC-LI-OFFLINE-01 |
| LSEC-12 | Herramientas/MCP/adjuntos/KB mantienen permisos y aprobaciones; sondas no ejecutan herramientas | AC-LI-TOOLS-01..03 |
| LSEC-13 | Errores y diagnósticos saneados, con límites de tamaño/tiempo y cancelación | AC-LI-STREAM-03..04, AC-LI-SEC-09 |
| LSEC-14 | Recibos/evidencia sin secretos ni contenido de conversaciones; nivel 5 `unknown` honesto | AC-LI-REG-01..03 |

## 11. Riesgos residuales y no garantías

1. **Privacidad no absoluta.** Un servidor local, LAN o remoto puede registrar prompts; el equipo puede estar comprometido; la LAN puede estar vigilada. CHATSY informa la clase de destino y reduce la exposición, no promete anonimato ni seguridad del host.
2. **`localhost` no prueba cómputo local.** Un proxy o túnel en loopback puede reenviar a un tercero. El contrato lo registra como endpoint configurado, no como inferencia verificada.
3. **TLS no autentica al software del servidor.** Valida el canal; un servidor legítimo puede estar comprometido o ser malicioso.
4. **Protección de red limitada a la app.** No se controla el firewall del SO, el enrutamiento ni otras aplicaciones del equipo.
5. **Redacción best-effort.** Los logs existentes y nuevos no son DLP; el usuario no debe pegar secretos en prompts ni compartir diagnósticos sin revisar.
6. **Implementación futura.** Todos los controles son requisitos de diseño; su cumplimiento debe demostrarse con las pruebas de aceptación y una revisión de seguridad antes de habilitar LOCAL AI en distribución.

## 12. Notas de implementación y trazabilidad

- Piezas a reutilizar/adaptar: `remoteUrlSafety.ts`, `remoteFetch.ts`, `pinnedDispatcher.ts`, `ProxyService`, `NetworkService`, `redaction.ts`, `credentialVault.ts`/`providerSecrets.ts`.
- Piezas nuevas: política de consentimiento de red privada por proveedor, fetch con streaming acotado y pinning, taxonomía de errores saneados, integración con evidencia de capacidades.
- El contrato de vault/Trusted Device aplica aquí en estado bloqueado/desbloqueado y se define en [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §4.
- Todas las pruebas de esta área están en [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md); **ninguna fue ejecutada en MISIÓN 019**.

**Estado:** diseño de seguridad no implementado ni auditado independientemente.
