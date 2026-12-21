# CHATSY STUDIO — Guía de LOCAL AI universal

**Estado:** implementación candidata de MISIÓN 022 en rama/worktree aislado. Las banderas
`feature.local_ai.*` y `feature.chatsy_home.legacy_seed.enabled` permanecen en **`false`** por
defecto. La capacidad **no** está activada para distribución, no se publicó, no se integró a
`main` ni a MISIÓN 020, y sigue pendiente la reauditoría independiente de DIESEL, `G2`, `G3` y `G7`.
Guía en inglés: [local-ai.md](local-ai.md).

## 1. Qué hace LOCAL AI

LOCAL AI permite conectar motores locales o endpoints compatibles **sin editar código ni archivos
JSON**. El asistente guiado valida dirección, política de red, autenticación, timeouts, modelos,
capacidades y guardado portable.

Principios aplicados:

- **Sin escaneos ni instalaciones automáticas.** No se escanea la red, no se contactan hosts no
  configurados, no se descargan modelos ni se instalan motores.
- **Sin supuestos.** El nombre del modelo, el puerto o una API parecida a OpenAI no prueban
  compatibilidad, publisher ni capacidades. Los datos ausentes se muestran como desconocidos.
- **Sin fallback automático a la nube.** El alcance es `LOCAL ONLY`: si un proveedor falla, la
  solicitud no se envía sola a la nube ni a otro proveedor. Cualquier alternativa debe ser explícita
  y visible.
- **Sin privilegios adicionales.** Una IA local no amplía permisos de herramientas, MCP, agentes,
  adjuntos ni Knowledge Bases; se aplican las mismas aprobaciones.
- **Portable y sin costo obligatorio.** La configuración vive en el perfil portable
  (`chatsy-data`/SQLite) y en el almacén de credenciales; no requiere servicios de pago.

## 2. Cómo abrir la sección

1. Abre **Configuración → LOCAL AI**. La sección muestra el estado de las banderas, la lista de
   proveedores LOCAL AI y, si existe, la tarjeta de migración de CHATSY HOME.
2. Con la bandera maestra activa (`feature.local_ai.enabled=true`) y la del asistente
   (`feature.local_ai.wizard.enabled=true`), usa **Conectar IA local**.
3. En la instalación por defecto ambas banderas están en `false`: la página explica el estado y no
   ejecuta conexiones nuevas ni el asistente. Otras banderas relacionadas:
   - `feature.local_ai.diagnostics.enabled` — diagnósticos adicionales (reservado).
   - `feature.local_ai.capability_probes.enabled` — sondas de capacidad (reservado; las sondas
     ocultas no se ejecutan).
   - `feature.local_ai.chatsy_home_migration.enabled` — migración en sitio de CHATSY HOME.
   - `feature.chatsy_home.legacy_seed.enabled` — siembra heredada opcional; **nunca** se ejecuta en
     un perfil limpio.

## 3. Asistente de conexión (10 pasos)

1. **Motor o endpoint.** Selecciona una plantilla editable (llama.cpp, Ollama, LM Studio,
   OpenAI-compatible, vLLM, LocalAI, Jan, OVMS, GPUStack, oMLX, Rapid-MLX, LiteLLM, Basalt, Strata
   u otro endpoint personalizado). La plantilla solo guarda una pista de motor y sugiere una
   dirección; no declara compatibilidad.
2. **Nombre del proveedor.** Elige un nombre visible (por ejemplo «Mi IA local»). No se usa para
   inferir motor, protocolo ni capacidades.
3. **Dirección y puerto.** Escribe una URL base `http://` o `https://` sin usuario, contraseña,
   parámetros de consulta ni fragmentos. El botón **Clasificar endpoint** muestra el origen saneado
   y la clase de transporte (`same_device`, `lan`, `remote` o `unknown`). La clase describe el
   endpoint, no prueba dónde se ejecuta el cómputo.
4. **Autenticación opcional.** Sin autenticación, API key Bearer o cabecera personalizada. El
   secreto se envía una vez al proceso principal y se guarda cifrado en el almacén de credenciales;
   nunca se devuelve al renderer ni se registra en logs.
5. **Prueba de conectividad y timeouts.** **Probar conexión** valida la URL, aplica la política de
   red, descubre modelos y muestra origen, clase de transporte, latencia y cantidad de modelos.
   También puedes ajustar los timeouts en milisegundos (ver §5).
6. **Protocolo.** Confirma manualmente el protocolo: OpenAI Chat Completions, Ollama Chat nativo,
   OpenAI Responses o Anthropic Messages. La plantilla solo sugiere una opción; no se infiere por
   puerto, nombre del modelo ni similitud con OpenAI.
7. **Modelos.** Selecciona los modelos descubiertos o agrega identificadores exactos manualmente si
   el descubrimiento falla o el servidor no implementa `/models`. El `wireModelId` se envía tal cual
   y nunca se canonicaliza. Los duplicados exactos no se duplican.
8. **Prueba de generación.** Ejecuta un prompt sintético fijo con streaming opcional. Es opcional;
   un resultado inconcluyente no cambia capacidades y la respuesta nunca se guarda.
9. **Capacidades.** Revisa la matriz por modelo. Solo una prueba positiva registrada en el proceso
   principal produce `VERIFIED`; las declaraciones manuales quedan como `DECLARED` y lo ausente se
   muestra como `UNKNOWN` o `NOT_TESTED`.
10. **Revisión y guardado.** Revisa el resumen sin secretos. El proveedor se guarda deshabilitado
    salvo que marques **Habilitar el proveedor al guardar** después de una prueba de generación
    exitosa. El guardado es atómico con compensación: si algo falla, no queda un proveedor a medio
    crear.

> Nota de alcance actual: el asistente crea proveedores nuevos. Para editar un proveedor existente
> usa su ficha en **Configuración → Proveedores**; el modo edición precargado del asistente queda
> pendiente.

## 4. Autenticación y secretos

| Modo | Persistencia `authConfig` | Cabecera enviada | Llave |
|---|---|---|---|
| Sin autenticación | `{ type: 'api-key', required: false }` | Ninguna | No se pide ni se guarda llave ficticia |
| Bearer | `{ type: 'api-key', required: true, headerName: 'Authorization', prefix: 'Bearer ' }` | `Authorization: Bearer <llave>` | Solo en el almacén de credenciales con AAD por proveedor |
| Cabecera personalizada | `{ type: 'api-key', required: true, headerName: '<válida>', prefix: '<prefijo>' }` | `<cabecera>: <prefijo><llave>` | Solo en el almacén de credenciales |

- La inyección de credenciales ocurre exclusivamente en el proceso principal. El renderer nunca
  recibe la llave después de guardarla.
- Se rechazan nombres de cabecera peligrosos (`Host`, `Proxy-Authorization`, `Cookie`, etc.) y
  cabeceras sensibles en `providerSettings.extraHeaders`.
- Si el almacén de credenciales está bloqueado, las operaciones que requieren llave fallan
  cerrado; no se usan valores en claro ni llaves de otro proveedor.
- Los errores y diagnósticos se muestran saneados: no incluyen URL con credenciales, query, cuerpo
  de solicitud ni cabeceras secretas.

## 5. Timeouts (OD-03)

Valores predeterminados configurables por proveedor, en milisegundos:

| Campo | Predeterminado | Qué mide |
|---|---:|---|
| `connectMs` | 10 000 | Conexión TCP/TLS |
| `firstByteMs` | 180 000 | Recepción de cabeceras de respuesta |
| `idleMs` | 180 000 | Inactividad efectiva del flujo; los keep-alive vacíos no la renuevan |
| `totalMs` | 1 800 000 | Duración total de la operación |
| `discoveryMs` | 30 000 | Descubrimiento de modelos |

- La cancelación manual es inmediata y aborta la conexión ascendente.
- Los timeouts se aplican de forma distinta a conexión, cabeceras, inactividad del stream, total y
  descubrimiento; la UI muestra los valores configurados en milisegundos.
- Los valores fuera de los límites seguros documentados se rechazan; no se ajustan en silencio.
- Los timeouts de proveedores remotos existentes no se modifican automáticamente.

## 6. Red, consentimiento y TLS

| Clase | Criterio | Política |
|---|---|---|
| `same_device` | Loopback (`localhost`, `127.0.0.0/8`, `::1`) | Permitido; se avisa que un proxy local podría reenviar a un tercero |
| `lan` | Red privada/ULA autorizada | Requiere consentimiento explícito por proveedor y origen; se guarda un grant local |
| `remote` | Host público o servicio de terceros | HTTPS obligatorio; aviso de privacidad y posible costo |
| `unknown` | No se pudo resolver o clasificar | Se bloquea hasta clasificar; nunca se asume local |

Controles aplicados en el proceso principal:

- Solo `http:`/`https:`; se rechazan `file:`, `javascript:`, `ftp:`, credenciales embebidas, query y
  fragmento.
- Se bloquean destinos de metadatos y enlace local (`169.254.169.254`, `fd00:ec2::254`,
  `100.100.100.200`), multicast, direcciones no especificadas y rangos reservados.
- La resolución DNS se valida y se fija (pinning) antes de conectar; respuestas que mezclan clases
  pública/privada se bloquean como DNS rebinding. La dirección fijada es la única que usa el socket.
- Redirecciones: solo se siguen las del mismo origen hasta 5 saltos; las cruzadas y la degradación
  HTTPS→HTTP se bloquean antes de enviar cuerpo o cabeceras. Un 301/302/303 sobre POST cambia a GET y
  descarta el cuerpo.
- TLS estricto con verificación de certificado y nombre de host; no existe opción para desactivar
  globalmente la validación. En tiempo de ejecución se añaden las CAs del sistema cuando el runtime
  las expone, sin deshabilitar la verificación.
- Las respuestas tienen límite de tamaño (4 MiB en descubrimiento; límites acotados en chat/flujo)
  y los errores se clasifican con códigos estables.
- No hay escaneo de red, ping sweep, mDNS, SSDP ni conexiones a hosts distintos del configurado.

## 7. Capacidades y evidencia

Estados: `VERIFIED`, `DECLARED`, `UNSUPPORTED`, `UNKNOWN`, `NOT_TESTED`.

- `VERIFIED` requiere una sonda explícita registrada por el proceso principal con `probeId` y fecha;
  la prueba de generación del asistente puede verificar `chat` y, si se observó contenido
  incremental, `streaming`.
- `DECLARED` refleja metadatos explícitos del servidor o una declaración manual del usuario; no es
  prueba.
- `UNKNOWN`/`NOT_TESTED` se usan cuando no hay información suficiente; nunca se rellenan por nombre
  ni por `owned_by`.
- La evidencia se guarda en la tabla aditiva `local_ai_capability_evidence` (migración `0063`) con
  huella de endpoint saneada (`sha256:…`), fuente, sonda y fecha; es append-only y las evidencias
  anteriores se marcan como obsoletas. No guarda prompts, respuestas, tokens ni URLs.
- La matriz de capacidades es informativa: no habilita herramientas, permisos ni cambios de modelo.

## 8. Migración de CHATSY HOME (OD-05)

- Los perfiles nuevos **no** crean el proveedor `chatsy-home`, ni su journal, ni CTA, ni prioridad
  en la lista. CHATSY HOME solo puede agregarse después como un proveedor personalizado común.
- Si un perfil existente tiene la fila histórica `chatsy-home`, la sección LOCAL AI muestra una
  tarjeta informativa. La acción **Migrar en sitio** solo se habilita con
  `feature.local_ai.chatsy_home_migration.enabled=true`.
- La migración conserva el `providerId` opaco `chatsy-home`, los modelos (`providerId::modelId`),
  las credenciales cifradas y su AAD, conversaciones, asistentes, agentes, defaults y uso. No
  descifra secretos, no usa red y no toca Taste.
- Clasificación:
  - `PRISTINE_SEED`: la fila coincide con la semilla original; se deshabilita y se marca como
    migrada, sin privilegios.
  - `CUSTOM_OR_REFERENCED`: se conservan todos los campos, incluido el estado habilitado, y solo se
    agrega la marca de procedencia `providerSettings.localAi.migratedFrom='chatsy-home'`.
  - `AUSENTE`: no hay fila; no se recrea ni se escribe nada.
  - `AMBIGUA`: JSON corrupto o datos imposibles; no se modifica nada y se muestra un aviso saneado.
- Es idempotente: una segunda ejecución no duplica, no re-cifra ni sobrescribe ediciones.
- Antes de modificar la fila se guarda un snapshot local restringido dentro del perfil
  (`local-ai/migration-snapshots/`, permisos restringidos). Si el snapshot no se puede escribir, no
  se toca la base.
- La migración no se ejecuta sola al arrancar; es una acción explícita y reversible restaurando el
  snapshot.

## 9. Privacidad y portabilidad

- La configuración se guarda en el perfil portable (`chatsy-data`/SQLite) y en el almacén de
  credenciales; no se usan rutas absolutas ni identificadores de hardware en la configuración.
- No se añade telemetría, analytics ni Sentry. No se consultan catálogos remotos, manifiestos de
  actualización ni OAuth por LOCAL AI.
- Los logs y diagnósticos evitan secretos, cuerpos y URLs sensibles; la redacción es mejor esfuerzo,
  no DLP.
- LOCAL AI no implementa TASTE ENGINE ni recibos persistentes; solo construye hechos de intento
  saneados (`contentCaptured:false`) para el contrato de la OLA 0 y los entrega al
  `ProviderAttemptObserver`.
- El Updater nativo sigue deshabilitado (`CHATSY_APP_UPDATES_ENABLED=false`).

## 10. Errores frecuentes

| Código | Significado y acción sugerida |
|---|---|
| `POLICY_BLOCKED` | La política bloqueó la operación (esquema, consentimiento LAN, HTTPS remoto o redirección). Revisa la dirección y el consentimiento. |
| `DNS_FAILURE` | No se encontró el host. Revisa la dirección o la red. |
| `DNS_BLOCKED` | El host resolvió a una dirección no permitida o mezcló clases de red. |
| `CONNECTION_REFUSED` | El servidor rechazó la conexión. Verifica que el motor esté encendido y escuchando en esa interfaz. |
| `TLS_ERROR` | Certificado no confiable. No se desactiva la validación; corrige el certificado o usa loopback. |
| `TIMEOUT_CONNECT` / `TIMEOUT_FIRST_BYTE` / `TIMEOUT_IDLE` / `TIMEOUT_TOTAL` / `TIMEOUT_DISCOVERY` | Se agotó el plazo correspondiente; ajusta el timeout o revisa el servidor. |
| `AUTH_REQUIRED` / `AUTH_FAILED` | Falta credencial, el almacén está bloqueado o el servidor rechazó la credencial. |
| `HTTP_STATUS` | El servidor respondió con un estado HTTP de error. |
| `INVALID_RESPONSE` / `PROTOCOL_MISMATCH` | La respuesta no tuvo el formato esperado; confirma el protocolo o revisa el servidor. |
| `REDIRECT_BLOCKED` | Redirección a otro origen o degradación HTTPS→HTTP bloqueada. |
| `SIZE_LIMIT` | La respuesta excede el límite permitido. |
| `CANCELLED` | La operación se canceló. |
| `UNKNOWN` | Error no clasificado; revisa el estado del servidor y el almacén de credenciales. |

## 11. Límites y validaciones pendientes

- **Banderas en `false`:** la UI y el asistente están implementados, pero no se activan por
  defecto; la activación requiere decisión y gates.
- **Auditoría y gates:** `SEC-01`, `SEC-02` y `SEC-03` siguen **abiertos HIGH** hasta la
  reauditoría independiente de DIESEL; `G2`, `G3` y `G7` no se cierran con esta entrega. No hay
  release ni distribución.
- **Pruebas ejecutadas:** pruebas automatizadas con mocks de loopback y perfiles SQLite sintéticos
  (`FX-CLEAN`/`FX-HTTP`/`FX-SSE` equivalentes en vitest; `FX-AUTH`, `FX-REDIRECT`,
  `FX-LEGACY-0.3.1`, `FX-PORTABLE` parcial). La validación real en LAN, remoto HTTPS, proxy del
  sistema, cambio de letra de unidad y ejecución completa de la matriz DIESEL queda pendiente.
- **No implementado en esta entrega:** edición precargada del asistente para proveedores
  existentes, sondas activas de herramientas/visión/razonamiento más allá de la prueba sintética de
  generación, catálogo persistente/Taste, y cualquier forma de fallback automático a nube.
- **TLS y proxy:** el transporte LOCAL AI usa conexión directa con pinning y TLS estricto; no usa
  el proxy de Chromium para endpoints fijados. Si tu entorno exige proxy para destinos remotos,
  valida el caso antes de usarlo.
