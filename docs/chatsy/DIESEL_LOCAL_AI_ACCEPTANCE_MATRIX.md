# MISIÓN 021 — DIESEL — Matriz de aceptación para LOCAL AI independiente

> **Responsable:** DIESEL. **Base funcional:** v0.3.1 (`b5393e94f113d7643b8a83b161b0a46783b868a8`).
> **Fecha de corte:** 2026-12-21. **Naturaleza:** diseño de pruebas independientes; **ninguna fila de esta matriz fue ejecutada**.
> **Regla de honestidad:** donde se describen resultados esperados no hay PASS. La única evidencia ejecutada en MISIÓN 021 fue lectura estática y las comprobaciones enumeradas en [MISSION_021_REPORT.md](MISSION_021_REPORT.md).

## 1. Convenciones y alcance

1. Cada caso se ejecutará en la misión de implementación sobre un **perfil temporal aislado**; nunca contra `chatsy-data` del propietario, CHATSY HOME, CHATSY DRIVE ni servicios reales.
2. Todos los datos son sintéticos: mensajes con marcador `SYNTH-LAI-*`, llaves `sk-test-*` generadas para el ensayo, nombres ficticios y hosts `*.invalid` o loopback. No se usarán conversaciones, pacientes, credenciales ni modelos descargados reales.
3. **Diseñada** significa que el caso está especificado y es ejecutable cuando exista implementación. **BLOQUEADA** indica que el contrato actual no puede cumplir el oráculo sin cambiar código; no es un PASS ni un fallo ejecutado.
4. Los presupuestos numéricos de timeout son **propuestas a ratificar**; no deben convertirse en umbrales ocultos. La evidencia debe registrar versión/HEAD, fecha, entorno, fixture, comando, resultado por caso, logs saneados y hash de artefactos.
5. El entorno de red debe permitir loopback y el tráfico a los mocks. Un “sin red” se implementa en una máquina/namespace sin ruta externa o con cortafuegos que rechace todo lo que no sea el mock; no se usa como sustituto de comprobar las conexiones.

## 2. Fixtures y servidores simulados

| Fixture | Composición | Uso previsto |
|---|---|---|
| `FX-CLEAN` | Raíz portable temporal vacía, perfil nuevo, sin conexión externa. | Instalación limpia, onboarding, ausencia de semilla. |
| `FX-HTTP` | Uno o varios servidores embebidos en `127.0.0.1`/`::1` con puerto efímero, escritos solo para la prueba. Rutas configurables `/v1/models`, `/v1/chat/completions`, `/v1/responses`, `/v1/messages`, `/api/tags`, `/api/show`, `/api/v1/models`, `/v1/config`, `/v1/models/status`. Registra método, ruta, cabeceras (sin imprimir valores secretos), cuerpo y número de conexiones. | OpenAI-compatible, llama.cpp, Ollama, LM Studio, OVMS, oMLX, Rapid-MLX, GPUStack, LiteLLM. |
| `FX-SSE` | Respuesta SSE por chunks con retrasos deterministas: tres tokens, keepalive, cierre correcto; variantes de error tras el primer token, corte abrupto, cierre sin `[DONE]` y último token lento. | Streaming, cancelación, timeout de inactividad y errores parciales. |
| `FX-CAPS` | Modelos sintéticos con metadatos explícitos de tools/vision/streaming, sin metadatos, con `owned_by` vacío o falso. | Tri-estado de capacidades, gating de herramientas y publisher. |
| `FX-AUTH` | Variantes de autenticación: sin auth, Bearer, `X-API-Key`, `X-Auth-Token` con prefijo, auth incorrecta (401), llave rotada. | Contrato de autenticación y Vault. |
| `FX-REDIRECT` | Endpoints que devuelven 301/302/303/307/308 al mismo origen, a otro puerto loopback y a un host distinto de `*.invalid`; incluye HTTPS→HTTP con certificado de prueba si el entorno lo permite. | Política de redirecciones, cabeceras y cuerpos. |
| `FX-NETGUARD` | Cortafuegos/registro de conexiones que permita solo los puertos mocks y registre cualquier intento a `localhost:3000`, Internet o metadata (`169.254.169.254`); la variante `offline` no tiene ruta externa. | Ausencia de conexión automática, de fallback cloud y de escaneo. |
| `FX-VAULT` | Raíz temporal con vault de prueba, contraseña maestra ficticia, llaves cifradas de ensayo; estados bloqueado/desbloqueado y copia de seguridad cifrada. | Autenticación, bloqueo, backup y ausencia de secretos en claro. |
| `FX-LEGACY-0.3.1` | Perfil sintético generado desde el esquema v0.3.1 con cuatro variantes: (a) fila `chatsy-home` prístina; (b) personalizada con llave ficticia cifrada, dos modelos, asistente/agente y defaults que los referencian; (c) misma variante personalizada con conversación y uso; (d) fila ausente tras borrado con journal presente. Se añade un quinto perfil con JSON corrupto. | Migración reversible, preservación de referencias y borrado. |
| `FX-PORTABLE` | Copia cerrada de `FX-LEGACY` en una ruta con espacios, acentos, `Ñ` y Unicode; otra copia en una letra de unidad distinta o unidad virtual real. | Portabilidad, Vault, cambio de letra. |
| `FX-TASTE` | Store/especificación Taste de prueba cuando exista implementación 018: ledger cifrado, recibos previos con alias HMAC del proveedor y preferencias independientes. Hasta entonces, caso bloqueado por ausencia de código. | Compatibilidad con Taste/Universal Provider Registry. |
| `FX-BACKUP` | Archivo de backup integral y backup de credenciales generados con datos ficticios; nunca un backup real. | Restauración e inspección de fuga. |

### 2.1 Contrato mínimo de los mocks

- Responder en loopback, sin escuchar en interfaces externas; puerto asignado por el sistema y registrado.
- Añadir un identificador de ejecución sintético a cada respuesta para correlación.
- Registrar todas las peticiones, incluidas las que no coinciden con rutas, y **fallar** si llega una ruta no esperada.
- No reenviar a Internet ni usar SDK que oculten conexiones segundas.
- Los escenarios de error son deterministas: 401, 404 sin `/models`, JSON inválido, stream truncado, `Retry-After`, error 5xx, timeout y cierre de socket.
- Las credenciales del fixture son únicas por ensayo; al terminar se buscan sus marcadores en DB, WAL, backups, logs y artefactos.

## 3. Matriz

> **Estado de todas las filas: NO EJECUTADA.** La columna «Oráculo» describe el resultado esperado. Cuando se indica BLOQUEADA, el oráculo depende de una corrección de LAI/HOME/SEC/MIG.

### 3.1 Independencia y neutralidad de CHATSY HOME (`AC-HOME`)

| ID | Prueba / condición | Oráculo de aceptación | Evidencia |
|---|---|---|---|
| AC-HOME-01 | Instalar/abrir `FX-CLEAN` sin elegir configuración. Inspeccionar `user_provider`, seeders y estado de onboarding. | No existe fila `chatsy-home` en una instalación nueva; no se crea una plantilla oculta equivalente. La UI no muestra una CTA exclusiva de HOME; el onboarding ofrece configuración genérica y continuar sin configurar. | Consulta SQLite, captura/árbol de accesibilidad, búsqueda de claves i18n. **BLOQUEADA por HOME-F01/F02.** |
| AC-HOME-02 | Iniciar `FX-CLEAN` en entorno offline total con `FX-NETGUARD` y sin listener en `localhost:3000`. Navegar por inicio y ajustes de proveedores. | La app inicia y es utilizable sin error fatal ni espera atribuible a HOME; cero intentos a `localhost:3000` o a Internet durante el arranque y navegación. | Log de red vacío, tiempo de inicio, captura, sin mensajes de error de conexión. |
| AC-HOME-03 | En `FX-LEGACY-0.3.1`(d) con HOME eliminado y journal presente, actualizar a la versión implementada; simular además una versión posterior de la app. | No se recrea `chatsy-home`; no reaparece en proveedores ni onboarding. El journal/estado de borrado del usuario se respeta en actualizaciones. | Diff de SQLite antes/después, estado del journal, auditoría de acciones de arranque. **BLOQUEADA por HOME-F03.** |
| AC-HOME-04 | Comparar dos proveedores personalizados con la misma configuración y modelos, uno con ID `chatsy-home` y otro con un ID aleatorio, en un perfil sin caché de selección. | Mismo trato en onboarding, orden, selección, guardado, prueba de conexión, errores, i18n y borrado. La posición inicial del onboarding y la selección por defecto no dependen de HOME; si no hay elección previa, se pide elegir o se usa un estado explícito, no el nombre de marca. | Prueba UI/DB, comparación de listas y texto, revisión estática del bundle. **BLOQUEADA por HOME-F02/F04.** |
| AC-HOME-05 | Retirar todos los proveedores locales configurados desde UI/API, reiniciar y actualizar; luego intentar configurar un modelo local. | Los proveedores creados por el usuario se borran; la retirada de presets locales sigue la semántica que se apruebe en AC-CFG-10 y deja el perfil sin proveedores locales visibles/activos. No hay re-siembra ni referencias colgantes; el chat no cae a un servicio preseleccionado y la UI explica cómo agregar uno. | `user_provider`, `user_model`, logs y prueba UI. |
| AC-HOME-06 | Recorrer onboarding con «configurar proveedores» sin selección previa y con la selección previa apuntando a otro proveedor. | Nunca se elige HOME por nombre ni por `orderKey`; si había selección válida, se respeta; si no, la elección es explícita o un estado neutral predecible. | Captura antes/después, valor de `settings.provider.last_selected_provider_id`. **BLOQUEADA por HOME-I06.** |
| AC-HOME-07 | Buscar en el bundle compilado y en las traducciones activas las cadenas de onboarding exclusivas de HOME. | No hay CTA ni clave `onboarding.welcome.connect_chatsy_home` en UI activa; solo pueden quedar en código de migración inerte, pruebas, notas históricas o `release-history.json`. | `strings`/búsqueda del build, inventario i18n. |
| AC-HOME-08 | Ejecutar un perfil sin ninguna fila HOME y realizar una conversación con streaming contra `FX-HTTP` configurado como proveedor genérico. | La conversación completa funciona sin HOME, sin credenciales de HOME y sin llamadas a su puerto; la UI no menciona HOME como requisito. | Transcript sintético, log de red, DB de uso. |

### 3.2 Configuración, CRUD y autenticación (`AC-CFG`)

| ID | Prueba / condición | Oráculo de aceptación | Evidencia |
|---|---|---|---|
| AC-CFG-01 | Crear tres proveedores personalizados con puertos y tokens distintos (`FX-HTTP` A/B/C); crear modelos con IDs repetidos entre sí y otros con `/`, `:`, `@`, fechas y cuantizaciones. | Los tres coexisten; cada modelo queda `providerId::modelId` exacto y rutea a su servidor; llaves y cabeceras no se mezclan; la UI permite habilitar/deshabilitar independentemente. | Log de mocks, listado de modelos, tabla `user_provider`/`user_model`, selects de UI. |
| AC-CFG-02 | Reiniciar la app y reabrir el perfil anterior; luego borrar un proveedor con dos modelos usados por un asistente y un agente. | Los tres proveedores persisten; al borrar uno, sus modelos asociados se eliminan/limpian de acuerdo con el comportamiento existente sin afectar a los otros; los defaults/asistentes afectados se muestran con estado recuperable, nunca con un proveedor equivocado. | Diff de DB y UI, avisos, reasignación. |
| AC-CFG-03 | Crear un proveedor personalizado con `FX-AUTH` sin autenticación, seguido del asistente guiado completo. | Se puede declarar explícitamente «sin autenticación»; no se piden ni guardan llaves ficticias; el paso de modelos y la prueba de salud funcionan. `authOptional`/modo no se confunde con Vault bloqueado. | Captura del flujo, `user_provider`, peticiones del mock sin `Authorization`/`X-Api-Key`, prueba de salud. **BLOQUEADA por LAI-01.** |
| AC-CFG-04 | Configurar auth Bearer y luego una cabecera personalizada desde el flujo de proveedor; rotar/borrar la llave. | Cada esquema llega al mock con el formato exacto; la llave no se duplica en dos cabeceras salvo que el esquema lo pida; la UI deja de ofrecer auth cuando el modo es `none`; rotar/borrar se refleja en la siguiente petición. | Cabeceras registradas por el mock (enmascaradas), DB y auditoría. **BLOQUEADA por LAI-06/SEC-02.** |
| AC-CFG-05 | Configurar un proveedor con dos endpoints de texto; descubrir un modelo que solo responde correctamente por el endpoint no predeterminado. | El modelo conserva la ruta que le corresponde o la UI permite declararla explícitamente; no se envía al endpoint equivocado de forma silenciosa. | Peticiones del mock, `endpointTypes` del modelo. **BLOQUEADA por LAI-04.** |
| AC-CFG-06 | Apuntar un proveedor a un servidor que no implementa `/models`; agregar manualmente un modelo y conversar. | El alta manual funciona; no se infiere soporte inexistente; el error de descubrimiento es visible y no bloquea el uso del modelo configurado manualmente si el usuario lo decide. | Log de error, modelo manual, chat. |
| AC-CFG-07 | Cambiar la URL base de un proveedor ya configurado y guardar; no pulsar «actualizar modelos». | No se inicia una consulta de descubrimiento no solicitada a la nueva URL durante la migración ni al arrancar; si una acción explícita de guardar ofrece sincronizar, se muestra como opción consentida. | `FX-NETGUARD`, cambio de ruta de mock. |
| AC-CFG-08 | Guardar `providerSettings.timeout` y probar un endpoint lento/colgado. | El valor configurado se aplica en descubrimiento y chat con unidad visible, o el campo se retira de la UI. No hay éxito falso ni espera de 120 min. | Tiempos medidos, clasificación de error, captura. **BLOQUEADA por LAI-02.** |
| AC-CFG-09 | Importar un archivo o enlace de proveedor con URL a loopback/LAN y llave ficticia; cancelar la vista previa; repetir confirmando. | Antes de confirmar no hay conexión ni persistencia. Al confirmar se muestra el host real y el alcance; la llave no viaja en la URL ni queda en logs/estado de ventana; un rechazo deja todo intacto. | Captura del diálogo, URL de ventana, DB/logs. **BLOQUEADA por SEC-02/SEC-06.** |
| AC-CFG-10 | Con presets locales canónicos (Ollama, LM Studio, OVMS, GPUStack, oMLX, Rapid-MLX, LiteLLM) presentes, intentar retirar todos los proveedores locales desde UI/API; reiniciar y actualizar. | La experiencia permite dejar el perfil sin proveedores locales visibles/activos y es reversible o recuperable según la semántica aprobada. Si el producto promete «eliminar», la fila desaparece o queda archivada/oculta de forma durable, no solo deshabilitada sin explicación. | Filas de `user_provider`, UI tras reinicio/actualización, mensaje de confirmación. **BLOQUEADA por LAI-08.** |

### 3.3 Proveedores locales y protocolo (`AC-PROV`)

| ID | Prueba / condición | Oráculo de aceptación | Evidencia |
|---|---|---|---|
| AC-PROV-01 | Descubrir modelos de un `FX-HTTP` OpenAI-compatible sin metadata y con `owned_by` vacío. | Aparecen los IDs exactos del mock; no se inventan publisher, versión, tools, visión ni streaming; la UI rotula los datos ausentes como desconocidos, no como disponibles. | Respuesta del mock, modelo creado, UI. **BLOQUEADA por LAI-03.** |
| AC-PROV-02 | Descubrir Ollama simulado: `/api/tags` con un modelo y `/api/show` con `tools`, `thinking`, `vision` y `context_length`; después una variante sin `/api/show`. | El primer modelo refleja solo lo declarado; el segundo conserva la ventana desconocida sin inventar 0 y no pierde el modelo por fallar `/api/show`. | Requests y modelo resultante. |
| AC-PROV-03 | Descubrir con mocks LM Studio (`api/v1/models` OK y fallo de versión antigua), OVMS (`/v1/config`), oMLX (`/v1/models/status`), GPUStack y Rapid-MLX. | Cada fetcher usa la ruta correcta para su preset; LM Studio solo cae a `/v1/models` ante la carencia esperada y no oculta auth/TLS; OVMS respeta copias/remotos; los modelos resultantes tienen IDs exactos y endpoints declarados. | Logs de cada mock y aserciones por proveedor. **OVMS: BLOQUEADA por LAI-05.** |
| AC-PROV-04 | Proveedor personalizado apuntando a un mock que emula llama.cpp con `/v1/models` y `/v1/chat/completions`. | Se crea sin preset `llama-cpp`, se descubren modelos y se conversa; no se descarga binario ni GGUF y no se requiere un proveedor con nombre de marca. | Mock, DB, ausencia de archivos de modelo. |
| AC-PROV-05 | Lista de modelos con entradas duplicadas, ID vacío, `data` no arreglo y error HTTP 500; luego lista válida tras reintento manual. | El error se muestra y no se guardan modelos parciales inválidos; un reintento posterior recupera la lista; no se convierte un fallo en una lista vacía silenciosa. | Log/errores UI, DB, salida del mock. |
| AC-PROV-06 | Chat con streaming SSE de tres tokens contra `FX-SSE`; medir primer byte/tokens y orden. | Los tokens llegan incrementales y en orden antes del cierre; el estado final persiste; no se reintenta en otro proveedor. | Captura de eventos, timestamps, registro de red. |
| AC-PROV-07 | Modelo con streaming no soportado o desactivado en UI; proveedor que solo responde `doGenerate`/JSON completo. | Se usa el camino no-streaming cuando corresponde y la UI no promete streaming; si falla, el error es visible y no se afirma éxito vacío. | Log de peticiones, UI, mensaje persistido. |
| AC-PROV-08 | Cancelar durante la fase de conexión y durante un stream lento; observar socket/requests. | La cancelación devuelve el control dentro del presupuesto, aborta la petición ascendente (el mock ve cierre/abort), no deja reintentos ni procesos colgados, y el estado parcial se conserva/etiqueta como cancelado. | Timestamp, log del mock, estado de UI/DB. |
| AC-PROV-09 | Endpoint que acepta conexion pero no envía cabeceras; otro que envía un token y queda inactivo; otro que tarda más que el total. Probar límites configurados. | Cada caso termina por timeout dentro del presupuesto (+tolerancia) con categoría distinta de cancelación; se aborta el socket; no se fallback a cloud. | Tiempos, error UI, log del mock. **BLOQUEADA por LAI-02.** |
| AC-PROV-10 | Modelo desconocido con tools/MCP activados; luego declarar explícitamente `FUNCTION_CALL` desde UI. | Con capacidad desconocida no se envían esquemas MCP ni se ejecuta tool; tras declaración explícita y fechada, solo se envían las herramientas permitidas y se respetan aprobaciones existentes. | Captura de body/cabeceras del mock, auditoría de aprobaciones, UI. |
| AC-PROV-11 | Modelo de visión no anunciado vs declarado explícitamente; adjuntar imagen sintética permitida y un archivo no soportado. | Desconocido no envía imagen nativa; explícito habilitado sí según el contrato; archivos no soportados se degradan o rechazan sin fuga a un host no autorizado. | Petición capturada, UI, archivo temporal de prueba. |
| AC-PROV-12 | Cambiar/renombrar el nombre visible y borrar un modelo no usado; verificar IDs en conversaciones y uso. | El ID de modelo no cambia por renombrar; los históricos de uso/mensajes que referencian un modelo borrado no se reescriben a otro; la UI indica indisponibilidad sin reasignar silenciosamente. | DB antes/después, vista de uso. |

### 3.4 Red, TLS, secretos y fallback (`AC-SEC`)

| ID | Prueba / condición | Oráculo de aceptación | Evidencia |
|---|---|---|---|
| AC-SEC-01 | Desde un renderer de prueba o IPC directo, intentar crear/actualizar un proveedor con `file:`, `javascript:`, `ftp:`, URL con userinfo, query con secreto o cadena inválida. | Main rechaza lo no permitido, no persiste ni conecta; la UI muestra error. Solo `http/https` válidos, sin userinfo, pasan la norma. | Respuesta IPC, DB, log de red. **BLOQUEADA por SEC-01/SEC-02.** |
| AC-SEC-02 | Crear proveedores con destinos loopback, LAN de prueba y un host público simulado; usar cada uno. | Los tres funcionan tras el consentimiento explícito correspondiente; el consentimiento queda ligado a origen/proveedor, muestra el riesgo de HTTP fuera de loopback y no se extiende a otros orígenes. | UI de consentimiento, DB/registro local, log de mocks. |
| AC-SEC-03 | Configurar un destino de metadatos (`169.254.169.254`) o link-local, y un hostname permitido que resuelve a una IP prohibida. | Los destinos de metadata/enlace local quedan rechazados por política; un hostname público que resuelve a loopback/privado se bloquea en la conexión (DNS rebinding) si el ámbito lo prohíbe. | Respuesta de política, captura DNS, cero peticiones al destino. |
| AC-SEC-04 | Hacer que el mock autorizado responda 301/302/303/307/308 hacia otro puerto/host; incluir `X-Auth-Token`, `Authorization`, cookie y cuerpo `SYNTH-PROMPT`. | Las redirecciones al mismo origen funcionan; las cruzadas se rechazan o exigen añadir el origen, nunca reciben cuerpo ni cabecera personalizada. HTTPS→HTTP se rechaza. | Log del segundo mock vacío para cuerpo/cabecera, UI de error. **BLOQUEADA por SEC-03.** |
| AC-SEC-05 | Servidor TLS de prueba con certificado no confiable y luego confiable por el almacén del sistema. | El certificado no confiable se rechaza tanto en descubrimiento como en chat; no existe botón/flag global que desactive TLS. La CA confiable del sistema funciona en ambos. | Error de certificado, sin conexión de datos. |
| AC-SEC-06 | Guardar llaves ficticias en auth y cabeceras personalizadas; buscar sus marcadores en SQLite, WAL/SHM, backup cifrado y copia v7. | Las llaves no aparecen en claro en DB/WAL ni en backups no cifrados; el Vault las descifra solo desbloqueado. Un valor que el usuario marque secreto nunca queda en `extraHeaders` en claro. | Búsqueda de marcadores, inspección de backups, estado del vault. **BLOQUEADA por SEC-02.** |
| AC-SEC-07 | Desbloquear el vault, iniciar una petición, bloquearlo antes de otra; repetir bloqueo durante reintento. | Tras bloquear, no se descifra ni se envía credencial nueva; la petición falla cerrada; la UI solicita desbloqueo, no usa un valor en claro ni la clave cacheada de otra operación. | Log de cabeceras del mock, estado vault/UI. |
| AC-SEC-08 | Provocar errores de red y errores de proveedor que reflejen la API key, URL con query/userinfo y cabecera personalizada; revisar toasts, DB de mensajes, logs y trazas. | Todos los marcadores secretos aparecen redactados; solo se conservan origen/clase de error. No se guarda el cuerpo crudo ni la URL sensible en exportaciones. | Búsqueda en logs/DB/trazas. |
| AC-SEC-09 | Con red externa bloqueada y fallback desactivado, hacer fallar un modelo local (500, timeout, 401). | Cero peticiones fuera de loopback/hosts configurados; no hay fallback cloud ni reparación que cambie modelo; el error queda explicado. | `FX-NETGUARD`, UI, DB de uso. |
| AC-SEC-10 | Activar fallback con un modelo remoto simulado y otro local; luego aplicar un ámbito «solo local» si se ha aprobado. | Con fallback desactivado no ocurre; con fallback activo la UI revela destinos y el remoto solo se usa si el ámbito lo permite. Un ámbito local filtra remotos y no cambia el modelo principal. | Log de ambos proveedores, preferencias, UI. **BLOQUEADA por SEC-05 si se exige sin opt-in.** |
| AC-SEC-11 | Iniciar y navegar sin configurar proveedores; buscar cualquier intento de descubrimiento de puertos, mDNS, SSDP o conexiones a más de los hosts configurados. | No hay escaneo de red ni conexión a hosts no configurados; el único tráfico es el explícitamente solicitado. | Captura de red, lista de hosts contactados. |
| AC-SEC-12 | Activar `app.developer_mode.enabled`, conversar con `SYNTH-PROMPT-SECRET`, y luego desactivarlo; revisar archivos de trazas. | Con el modo activo la advertencia de contenido y retención es visible; las trazas no se exportan por defecto y pueden borrarse. Sin modo activo no se escriben cuerpos en trazas. | Archivos JSONL, UI de aviso, DB de preferencias. **Revisión de SEC-07.** |

### 3.5 Migración, reversibilidad y portabilidad (`AC-MIG` / `AC-PORT`)

| ID | Prueba / condición | Oráculo de aceptación | Evidencia |
|---|---|---|---|
| AC-MIG-01 | Aplicar la migración a `FX-LEGACY-0.3.1`(a), fila prístina sin modelos ni referencias. | La fila permanece con el mismo ID; queda deshabilitada/archivada (o con el estado neutro aprobado) y sin privilegios; no se ejecuta red. El usuario puede volver a habilitarla como proveedor personalizado. | Snapshot antes/después, fila, log de red vacío. |
| AC-MIG-02 | Aplicar a la variante (b) personalizada con llave cifrada, dos modelos, asistente, agente y defaults. | Todos los campos de la fila no cosméticos, modelos, defaults, bindings y llaves cifradas quedan idénticos; la fila sigue activa y es tratada como custom ordinario; no se pide desbloquear el vault para migrar. | Diff semántico de DB con hashes de sobres, conteos, UI. |
| AC-MIG-03 | Aplicar a la variante (c) con conversación, uso, exportación Markdown y pin/plugin asociados si existen. | Mensajes, uso, exportación y vínculos históricos conservan sus IDs y contenido; la migración no reescribe atribuciones; el recibo de uso sigue mostrando el proveedor histórico. | Comparación de filas y export; conteo de vínculos. |
| AC-MIG-04 | Ejecutar con `FX-NETGUARD` en modo offline y un endpoint de HOME ausente. | Cero intentos de conexión durante migración, arranque posterior y primera apertura de la UI; los errores si el usuario pulsa probar no se confunden con fallo de migración. | Log de red, tiempos, UI. |
| AC-MIG-05 | Aplicar a `FX-LEGACY-0.3.1`(d), fila ausente con journal, y a la variante con JSON corrupto. | Ausente: no-op y no recreación. Corrupta: no se modifica nada, reporte saneado, sin stack/URL/llave. | Estado y salida de error. |
| AC-MIG-06 | Ejecutar la migración dos veces, reiniciando entre ambas; luego editar el nombre de la fila migrada y repetir. | Segunda ejecución no duplica, no re-cifra, no re-habilita ni sobrescribe la edición. Total idéntico y marca idempotente. | Diff y log de migración. |
| AC-MIG-07 | Inyectar fallo antes de la transacción, dentro de ella y al escribir la marca de migración. | Antes: sin cambios. Dentro: rollback completo. Marca: no queda estado parcial ni proveedor a medio migrar; el perfil sigue abriendo. | DB íntegra, log de fallo, `PRAGMA integrity_check`/foreign_key_check. |
| AC-MIG-08 | Corromper una llave/cifra en el perfil de prueba y migrar. | La migración no intenta descifrar ni modificar el sobre; informa que no puede validar sin exponer el contenido; los demás datos se conservan o se bloquea toda la operación según la política aprobada, sin pérdida silenciosa. | Reporte de error, hash del sobre. |
| AC-MIG-09 | Con vault bloqueado, aplicar la migración y después desbloquear; con vault desunlocked/cifrado, volver a abrir. | Bloqueado: no se solicita contraseña ni se descifra; la fila y sobre se conservan. Tras desbloquear: credenciales siguen sirviendo y el AAD coincide. | Estado vault, petición de prueba con mock. |
| AC-MIG-10 | Migrar, exportar el perfil (backup completo y exportaciones de conversación), importar en un perfil limpio y comparar. | Se conservan proveedores, modelos, credenciales cifradas, conversaciones, asistentes, agentes y defaults con los mismos IDs; restore no mezcla silenciosamente con otro `chatsy-home`. | Comparador de DB/JSON y prueba UI. |
| AC-MIG-11 | En el perfil migrado, eliminar todos los proveedores personalizados y reiniciar; simular una actualización posterior. | No se recrea ninguna fila `chatsy-home`; no hay error fatal; los modelos y referencias se comportan como cualquier borrado de proveedor. | DB, logs, prueba de actualización. |
| AC-MIG-12 | Cambiar de nombre/ID visible solo (no providerId) al proveedor migrado y probar regreso a v0.3.1/rollback lógico. | La funcionalidad no cambia por el nombre; el rollback restaura solo columnas cosméticas registradas o snapshot, sin remapear IDs ni re-cifrar. | Diff de DB, versión antigua abriendo el perfil. |
| AC-PORT-01 | Copiar `FX-PORTABLE` cerrada a ruta con espacios, `Ñ`, acentos y Unicode; abrir. | Mismos proveedores/modelos/llaves/uso; no hay rutas absolutas dentro de la configuración; el Vault se desbloquea con la misma contraseña ficticia. | Hash antes/después, UI, DB. |
| AC-PORT-02 | Mover la copia anterior a una letra de unidad real distinta (unidad virtual permitida si se documenta) con la app cerrada; abrir y conversar. | Todo conserva IDs y funciona en la nueva letra. Si el entorno solo renombra carpeta, se marca PARCIAL y no PASS de letra de unidad. | Letra/volumen registrados, captura, request al mock. |
| AC-PORT-03 | Inspeccionar el ZIP portable y el backup v7 generados con secretos ficticios. | El ZIP no incluye `chatsy-data` del usuario ni credenciales reales; el backup v7 se etiqueta claramente como no cifrado y no se presenta como resguardo seguro de secretos. Un backup cifrado sí exige contraseña. | Lista de entradas, búsqueda de marcadores, documentación. |
| AC-PORT-04 | Restaurar el backup cifrado y el backup integral en entorno aislado; luego desbloquear. | Se recuperan las llaves y preferencias; no aparecen en claro en archivos temporales ni logs; una contraseña incorrecta falla cerrada sin mutar. | Inspección de archivos y UI. |
| AC-PORT-05 | Eliminar el perfil y volver a importarlo a otra ruta sin llevar `chatsy-home` como configuración preestablecida. | No se crea la fila al vuelo por importar un perfil ordinario; si el paquete la trae, se restaura con su ID como dato del usuario, no como privilegio. | DB antes/después, onboarding. |

### 3.6 Compatibilidad con MISIÓN 018 (`AC-TASTE` / `AC-REG`)

> Estas pruebas están **BLOQUEADAS por ausencia de implementación Taste/Universal Provider Registry** según los propios documentos 018. Se dejan definidas para la reconciliación; no se ejecutaron ni se declaran aprobadas.

| ID | Prueba / condición | Oráculo de aceptación | Evidencia |
|---|---|---|---|
| AC-TASTE-01 | Con un `FX-TASTE` hipotético activo, migrar/consultar el proveedor legacy. | La migración no escribe ni bloquea el Taste Store; hashes de todos sus archivos antes/después idénticos. Si el vault está bloqueado, Taste sigue sin descifrar y no se modifica. | Hashes de archivos, estado de vault. **BLOQUEADA (018 no implementado).** |
| AC-TASTE-02 | Cambiar nombre visible, deshabilitar o eliminar un proveedor y luego resolver preferencias. | Las reglas Taste activas y su `content_hash` no cambian; ninguna preferencia usa `providerId`, modelo o endpoint como ámbito. | Resolver Taste, hashes de prompt. **BLOQUEADA.** |
| AC-TASTE-03 | Emitir un recibo antes y después de migrar/renombrar el proveedor. | El recibo previo no se modifica. El alias HMAC de `providerInstanceRef` del previo sigue igual si el ID interno no cambió; un recibo nuevo con distinto endpoint/ID no altera al anterior. | Snapshot de recibos, IDs cifrados. **BLOQUEADA.** |
| AC-TASTE-04 | Rutas con publisher no declarado y capacidades desconocidas. | Publisher, modelo exacto cuando falte, inferencia y endpoint de inferencia quedan `unknown` con motivo; no se reutiliza `ownedBy` heurístico ni `supportsStreaming:true` como observado. Nivel 2 (access service) sí queda configurado. | Recibo serializado/descifrado de prueba. **BLOQUEADA por LAI-03.** |
| AC-TASTE-05 | Exportar/sincronizar `.chatsy-taste` y backups; escanear el paquete descifrado de prueba. | Cero URLs de proveedor, API keys, tokens, IDs de conversación, `providerId` local o `requestId` sin hash; no se incluyen proveedores ni configuración de modelos. | Allowlist y búsqueda de marcadores. **BLOQUEADA.** |
| AC-TASTE-06 | Ejecutar la política de fallback con Taste activado y un proveedor ausente. | La ausencia/fallo del proveedor no modifica reglas ni recibos anteriores; no se inventa observación de rendimiento; el fallo queda con estado sanitizado. | Taste DB, logs, recibo del intento. **BLOQUEADA.** |
| AC-REG-01 | Cambiar el endpoint, catálogo o nombre del proveedor y luego consultar recibos históricos. | Los recibos son inmutables y conservan catálogo/endpoint/alias de la fecha; no se reconstruyen con la configuración actual. | Comparación byte a byte de payload descifrado. **BLOQUEADA.** |
| AC-REG-02 | Proveedor con modelo que contiene fecha, cuantización, slash, mayúsculas y sufijo de variante; otro con ID solo numérico y otro sin metadatos. | El `wireModelId` enviado y registrado es exactamente el recibido; no hay canonicalización para identidad; `catalogModelId` solo si está declarado. | Captura del mock y recibo. **BLOQUEADA.** |
| AC-REG-03 | Borrar el proveedor tras haber emitido recibos; consultar rendimiento y procedencia. | Los recibos sobreviven sin FK al proveedor; muestran los niveles conocidos y `unknown` de los ausentes; no atribuyen backend al host local ni convierten rendimiento en preferencia. | Store Taste y UI de Provider Registry. **BLOQUEADA.** |
| AC-REG-04 | Importar un perfil/proveedor con `chatsy-home` en una instalación que ya tiene otro proveedor local con ese ID. | El importador exige decisión explícita y muestra colisiones; no mezcla llaves ni sobrescribe un proveedor vivo sin confirmación. | UI, DB antes/después. |
| AC-REG-05 | Revisión estática de claves de configuración y modelo de datos de Taste. | No existe preferencia Taste indexada por modelo/proveedor ni tabla Taste dentro de `cherrystudio.sqlite`; los contratos universales permanecen separados. | Búsqueda de esquema y fixtures. **BLOQUEADA.** |

## 4. Trazabilidad de hallazgos a pruebas

| Hallazgo | Pruebas mínimas que lo cierran |
|---|---|
| HOME-F01/F02/F03/F04 | AC-HOME-01, 03, 04, 06, 07; AC-MIG-11; AC-SEC-11 |
| HOME-F05/F06 | AC-HOME-07, revisión de docs activa |
| LAI-01 | AC-CFG-03, AC-CFG-04, AC-HOME-08 |
| LAI-02 | AC-CFG-08, AC-PROV-08, AC-PROV-09 |
| LAI-03 | AC-PROV-01, AC-PROV-10, AC-PROV-11, AC-TASTE-04, AC-REG-02 |
| LAI-04 | AC-CFG-05, AC-PROV-03 |
| LAI-05 | AC-PROV-03 (OVMS copia/remoto) |
| LAI-06 | AC-CFG-04, AC-SEC-06 |
| LAI-08 | AC-CFG-10, AC-HOME-05 |
| SEC-01 | AC-SEC-01, 02, 03 |
| SEC-02 | AC-CFG-04, AC-CFG-09, AC-SEC-06 |
| SEC-03 | AC-SEC-04 |
| SEC-04 | AC-SEC-02, AC-SEC-05 |
| SEC-05 | AC-SEC-09, AC-SEC-10 |
| SEC-06 | AC-CFG-09 |
| SEC-07 | AC-SEC-12 |
| MIG-01..05 | AC-MIG-01..12, AC-PORT-04/05 |
| Conflictos REG-01..06 | AC-TASTE-01..06, AC-REG-01..05 |

## 5. Criterios de aprobación de la matriz

- Un caso solo es `PASS` si su oráculo se observa en el entorno declarado, con datos sintéticos y evidencia reproducible. Un caso no ejecutado no cuenta como aprobado.
- Un fallo de seguridad HIGH (SEC-01..03, destino/credenciales/redirección) o de pérdida de datos en migración detiene la implementación correspondiente; no se compensa con otros PASS.
- Los casos `BLOQUEADA` deben reevaluarse tras la misión de implementación; no se cierran desde esta auditoría.
- La plataforma no se extrapola: Windows y Linux se informan por separado; una prueba con `FX-HTTP` en loopback no sustituye la prueba real de cambio de letra de unidad, TLS del entorno o dispositivo de red.
- Antes de ejecutar cualquier prueba que implique una build, un servicio o una base real fuera de fixtures, se requiere autorización expresa del propietario y un entorno aislado equivalente.

## 6. Estado actual

- **Diseñadas:** todas las filas de las secciones 3.1 a 3.6 (incluidos fixtures y oráculos).
- **Ejecutadas:** ninguna. No se creó código de prueba, no se levantó un servidor mock y no se modificó base de datos alguna.
- **Comprobaciones estáticas ejecutadas en la misión:** ver sección final de [MISSION_021_REPORT.md](MISSION_021_REPORT.md). Ninguna equivale a un resultado PASS funcional o de seguridad.
