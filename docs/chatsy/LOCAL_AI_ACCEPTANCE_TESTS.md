# CHATSY STUDIO — LOCAL AI: plan de pruebas de aceptación

> **MISIÓN 019 — NOVA.** Fase K: criterios verificables para la futura implementación de LOCAL AI y su integración.
> **Estado de ejecución:** **NINGUNA PRUEBA DE LOCAL AI, TASTE ENGINE NI DEL DESACOPLAMIENTO FUE EJECUTADA.** Este documento es un plan; no contiene resultados de producto, capturas ni afirmaciones de validación. No se declara ningún `PASS`.
> **Datos:** solo sintéticos; nunca datos clínicos reales, credenciales reales ni el servidor real de CHATSY HOME o CHATSY DRIVE.

## 1. Reglas, niveles y evidencia

### 1.1 Reglas

1. **Aislamiento:** cada ejecución usa un perfil temporal o una raíz portable de prueba; no abre `chatsy-data` del propietario, no lee el vault real, no usa credenciales reales y no toca `mission017-worktree` ni otros worktrees.
2. **Sin efectos externos por defecto:** los motores, servidores, nubes y fallos se sustituyen por adaptadores/fakes que respetan el contrato. Las pruebas reales con motores o cuentas del propietario son actividades separadas, explícitas y autorizadas.
3. **Datos sintéticos:** nombres, modelos, URLs, claves y conversaciones inventados con marcadores únicos; nada de información clínica ni personal real.
4. **Evidencia reproducible:** cada gate archiva comando, HEAD/versión, entorno, fecha, configuración, fixtures, resultado por caso y hashes; los logs se revisan para asegurar que no contienen secretos ni contenido sensible.
5. **Un fallo de seguridad** (fuga de secreto, SSRF, fallback no autorizado, pérdida de datos) detiene el avance del gate afectado; no se compensa con otras métricas.
6. **No se declara PASS de lo no ejecutado.** Los niveles reales y físicos solo se marcan cuando hay evidencia del entorno real.

### 1.2 Niveles de prueba

| Nivel | Qué cubre | Cómo se ejecuta en la implementación futura |
|---|---|---|
| **Unitario** | DTOs, validadores de URL, clasificación de transporte, política de red, taxonomía de errores, estados de capacidad, transiciones, formateadores i18n | Vitest u runner del repo, sin red |
| **Integración simulada** | Wizard + `ProviderService`/`ModelService` + vault temporal + adaptadores fake de protocolos; SQLite de prueba; UI con mocks | Fakes HTTP locales/loopback controlados por la prueba, perfiles temporales |
| **Integración real** | Motores reales (Ollama, LM Studio, llama.cpp, etc.) en equipos/redes controlados; vault real de prueba; streaming/cancelación | Requiere autorización del propietario, versiones registradas y datos sintéticos |
| **Validación física** | Windows x64 portable en USB/otra PC, cambio de letra de unidad, apertura sin Internet | Equipo/volumen real aislado, con evidencia de entorno |

### 1.3 Estados de ejecución

| Estado | Significado |
|---|---|
| `NO EJECUTADA` | No existe implementación o no se ejecutó; estado inicial de todas las filas de este plan |
| `PASS` | Evidencia reproducible del nivel correspondiente y del entorno declarado |
| `FAIL` | Resultado contrario al esperado; bloquea el gate |
| `BLOCKED` | No se pudo ejecutar por falta de entorno/autorización; no cuenta como PASS |
| `NOT TESTED` | Caso diseñado pero no previsto en la ejecución actual; no cuenta como PASS |

**Estado actual de todas las suites:** `NO EJECUTADA` (no hay implementación de LOCAL AI ni de los cambios de desacoplamiento).

### 1.4 Suites y gates

| Gate | Suites mínimas | Autoriza después |
|---|---|---|
| **G-LI0 — Contratos** | Revisión documental de contratos, plan de aceptación y matriz de condiciones | Planificar implementación; no implementar automáticamente |
| **G-LI1 — Núcleo y desacoplamiento local** | AC-LI-HOME, AC-LI-CRUD, AC-LI-VAULT, AC-LI-SEC (parte unitaria) | Proveedores LOCAL AI básicos y desacoplamiento detrás de banderas |
| **G-LI2 — Conexión, modelos y wizard** | AC-LI-CONN (simulada), AC-LI-MODEL, AC-LI-WIZ, AC-LI-STREAM (simulada), AC-LI-CAP (simulada) | Asistente en desarrollo con mocks; sin activar en distribución |
| **G-LI3 — Seguridad y registro** | AC-LI-SEC completo, AC-LI-TOOLS, AC-LI-REG, AC-LI-NOFALLBACK, AC-LI-OFFLINE, AC-LI-MIGR | Auditoría de seguridad; integración con Taste y registro en entorno de pruebas |
| **G-LI4 — Integración real** | AC-LI-CONN real, AC-LI-MODEL real, AC-LI-STREAM real, AC-LI-CAP real, AC-LI-MIGR real, AC-LI-TASTE | Declarar compatibilidad por motor/versión y habilitar LOCAL AI para pruebas del propietario |
| **G-LI5 — Portabilidad y cierre** | AC-LI-PORT, AC-LI-OFFLINE físico, AC-LI-STREAM físico, revisión de guía de infraestructura y seguridad | Propuesta de habilitación en distribución; requiere autorización expresa |

## 2. Suite AC-LI-HOME — instalación limpia y desacoplamiento de CHATSY HOME

| ID | Prueba | Nivel | Precondiciones / pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-HOME-01 | Instalación limpia sin CHATSY HOME | Integración simulada + física | Perfil nuevo vacío; iniciar app; inspeccionar `user_provider`, seeding e UI | Ninguna fila `chatsy-home`; ningún journal `seed:chatsyHomeProvider`; sin CTA, preset ni prioridad CHATSY HOME | NO EJECUTADA |
| LI-HOME-02 | Perfil existente conserva configuración | Integración simulada | Perfil con `chatsy-home`, modelos, API key cifrada, asistente y conversación; actualizar a versión con decoupling | Fila y modelos intactos; credenciales descifrables; conversaciones y asistente siguen resolviendo; nada sobrescrito | NO EJECUTADA |
| LI-HOME-03 | No resurrección tras borrado | Integración simulada | Perfil existente; borrar proveedor; reiniciar varias veces; cambiar versión/hash del seeder legado | El proveedor no se recrea; journal no se duplica; sin errores de arranque | NO EJECUTADA |
| LI-HOME-04 | Migración en sitio | Integración simulada + real | Proveedor `chatsy-home` con modelos y secreto; ejecutar migración con nuevo nombre y verificar endpoint | `providerId` y PK de modelos intactos; AAD de secreto intacto; procedencia en `providerSettings`; UI muestra proveedor LOCAL AI personalizado | NO EJECUTADA |
| LI-HOME-05 | Duplicar a proveedor nuevo | Integración simulada | Duplicar configuración; reingresar/confirmar credenciales | UUID nuevo; sin copia silenciosa de secretos; secreto cifrado con AAD nuevo; conversaciones antiguas legibles | NO EJECUTADA |
| LI-HOME-06 | Migración con vault bloqueado | Integración simulada | Bloquear vault; intentar migrar/verificar auth | Metadatos permitidos; ninguna operación con secreto exitosa; sin texto plano; mensaje de desbloqueo | NO EJECUTADA |
| LI-HOME-07 | Agregar CHATSY HOME como servidor común | Integración simulada | Abrir wizard; configurar nombre/URL/protocolo/auth como cualquier custom | Guardado idéntico a otro custom; sin preset/prioridad/cabeceras especiales; estados de capacidad según pruebas | NO EJECUTADA |
| LI-HOME-08 | Búsqueda estática de dependencias | Unitario / revisión | Grep de `CHATSY HOME`, `chatsy-home`, `localhost:3000/v1` en código activo, onboarding, i18n y seeders; revisar excepciones | Solo aparecen en módulo legado/migración, documentación histórica y pruebas de legado; no en asistentes, prompts, migraciones SQL, telemetría ni fallback | NO EJECUTADA |
| LI-HOME-09 | i18n de desacoplamiento | Unitario | Revisar 19 locales; ejecutar `pnpm chatsy:i18n:check` | Sin claves faltantes/huérfanas; es-MX natural; claves del wizard consistentes | NO EJECUTADA |
| LI-HOME-10 | Eliminar proveedor migrado | Integración simulada | Eliminar el proveedor migrado con confirmación; abrir conversación histórica y lista de proveedores | Sin fallback a CHATSY HOME; historial visible; sin modelos huérfanos colgados; sin recreación al reiniciar | NO EJECUTADA |

## 3. Suite AC-LI-CRUD — múltiples proveedores LOCAL AI

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-CRUD-01 | Crear múltiples proveedores locales | Integración simulada + UI | Crear tres proveedores con nombres custom, endpoints y modelos distintos | Tres filas `user_provider` con UUID distintos; cada uno con sus modelos; todos en LOCAL AI; sin colisión de datos | NO EJECUTADA |
| LI-CRUD-02 | Editar nombre, endpoint, protocolo y auth | Unitario + integrado | Editar cada campo; guardar; reabrir | Cambios persistidos; evidencias de capacidad invalidadas cuando cambia endpoint/modelo/protocolo; sin secretos expuestos | NO EJECUTADA |
| LI-CRUD-03 | Duplicar proveedor | Integración + UI | Duplicar; comprobar modelos y secretos | Nuevo `providerId`; configuración no secreta copiada; secretos requieren confirmación/reingreso; modelos nuevos con FK correcta | NO EJECUTADA |
| LI-CRUD-04 | Deshabilitar y habilitar | Integración + UI | Deshabilitar proveedor en uso; enviar mensaje; habilitar | Deshabilitado no recibe red ni aparece seleccionable; configuración e historial intactos; al habilitar vuelve a estar disponible | NO EJECUTADA |
| LI-CRUD-05 | Eliminar un proveedor | Integración + UI | Eliminar uno con modelos; confirmar; revisar referencias | Cascada coherente; advertencias por referencias; no borra conversaciones ni datos de otros proveedores; no deja secretos huérfanos | NO EJECUTADA |
| LI-CRUD-06 | Eliminar todos los proveedores locales | Integración + UI | Eliminar todos; reiniciar; abrir app | App funciona sin proveedores locales; LOCAL AI muestra estado vacío; sin CTA CHATSY HOME ni recreación | NO EJECUTADA |
| LI-CRUD-07 | Nombres personalizados y orden | UI | Renombrar, reordenar, nombres Unicode/Ñ | Nombres visibles correctos; orden por preferencia; sin privilegio por nombre | NO EJECUTADA |
| LI-CRUD-08 | Límites y validaciones | Unitario | Campos vacíos/largos/inválidos; duplicados de nombre; params fuera de rango | Rechazo con mensaje saneado; sin estados parciales | NO EJECUTADA |

## 4. Suite AC-LI-CONN — conexión a endpoints y diagnóstico

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-CONN-01 | Conectar endpoint personalizado simulado | Integración simulada | Levantar fake loopback OpenAI-compatible; configurar URL/protocolo; probar | Diagnóstico completo; proveedor guardado deshabilitado; se habilita tras prueba exitosa/confirmación | NO EJECUTADA |
| LI-CONN-02 | Endpoint Ollama simulado | Integración simulada | Fake con `/api/tags`, `/api/show`, chat | Descubrimiento y capacidades desde metadatos; campos ausentes `UNKNOWN`; chat funciona | NO EJECUTADA |
| LI-CONN-03 | Endpoint LM Studio simulado | Integración simulada | Fake `/api/v1/models` y chat | Descubrimiento; tools/vision/contexto solo si el fake los declara; si no `UNKNOWN` | NO EJECUTADA |
| LI-CONN-04 | Endpoint llama.cpp simulado | Integración simulada | Fake `/v1/models`, `/props`, chat, streaming | Capacidades y contexto según evidencia; sin suponer campos no presentes | NO EJECUTADA |
| LI-CONN-05 | Motores adicionales sin preset | Integración simulada | Configurar vLLM/LocalAI/Jan/Basalt/Strata simulados | Se tratan como endpoint personalizado; estado `NO VERIFICADO`/`NOT TESTED`; nunca compatibilidad por nombre | NO EJECUTADA |
| LI-CONN-06 | Clasificación de transporte | Unitario + simulado | URLs loopback, RFC1918, pública, host inválido, IPv4-mapped IPv6 | Clasificación correcta (`same_device`, `lan`, `remote`, `unknown`); advertencias asociadas; sin resolución por puerto | NO EJECUTADA |
| LI-CONN-07 | Detección de protocolo con evidencia | Integración simulada | Fakes que responden distinto según protocolo; respuestas ambiguas | Candidatos con evidencia; ambiguo = `UNKNOWN`/selección manual; nunca por puerto/similitud | NO EJECUTADA |
| LI-CONN-08 | Diagnóstico por fases y errores | Integración simulada | Fallos DNS, TCP refused, TLS inválido, 401, 500, respuesta malformada, timeout | Reporte por fase con código saneado; sin secretos; acciones sugeridas; cancelable | NO EJECUTADA |
| LI-CONN-09 | Sin escaneo de red | Integración simulada + revisión | Wizard/diagnóstico con un host; verificar tráfico | Cero conexiones a hosts no configurados; sin mDNS/broadcast; solo host/puerto indicado | NO EJECUTADA |
| LI-CONN-10 | Operación sin Internet | Integración simulada / física | Deshabilitar red externa; endpoint loopback/LAN operativo | Conecta, lista y genera sin Internet; remoto falla honestamente sin fallback | NO EJECUTADA |

## 5. Suite AC-LI-MODEL — modelos, descubrimiento, sincronización y alta manual

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-MODEL-01 | Descubrimiento por familia | Integración simulada | Fakes de Ollama, LM Studio, oMLX, OVMS, OpenAI-compatible | IDs exactos; metadatos solo si existen; dedupe exacto; campos ausentes no rellenados | NO EJECUTADA |
| LI-MODEL-02 | Descubrimiento vacío o fallido → alta manual | Integración + UI | Forzar fallo; agregar `wireModelId` manual y campos declarados | Modelo manual creado; capacidades `DECLARED`/`UNKNOWN`/`NOT TESTED`; nunca inventadas | NO EJECUTADA |
| LI-MODEL-03 | Preservar `wireModelId` exacto | Unitario | IDs con mayúsculas, sufijos, Unicode, cuantización en nombre | No se recorta ni canonicaliza; dos IDs distintos no se colapsan | NO EJECUTADA |
| LI-MODEL-04 | Reconciliación con vista previa | Integración + UI | Simular modelo nuevo, actualizado y desaparecido | Vista previa; usuario confirma; modelos manuales y referenciados preservados; no se borra en silencio | NO EJECUTADA |
| LI-MODEL-05 | Parámetros individuales por modelo | Integración + UI | Editar contexto, tokens, streaming, reasoning, parámetros custom; reabrir | Persistidos por modelo; validados; no afectan a otros modelos | NO EJECUTADA |
| LI-MODEL-06 | Modelos de embeddings/otros endpoints | Integración simulada | Listar/agregar modelo de embeddings; endpoint separado | Se distingue tipo/endpoint; no se presenta como chat si no lo es; evidencia por modelo | NO EJECUTADA |
| LI-MODEL-07 | Eliminar modelo | Integración + UI | Eliminar uno no referenciado y uno referenciado | Sin cascada no deseada; confirmación/advertencia; evidencia de capacidad en cascada | NO EJECUTADA |
| LI-MODEL-08 | Sin descargas automáticas | Revisión + integración | Observar tráfico del descubrimiento/sincronización | Cero descargas de archivos de modelo, cero instalaciones de motores; solo consultas al endpoint configurado | NO EJECUTADA |

## 6. Suite AC-LI-STREAM — streaming, cancelación y timeouts

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-STREAM-01 | Streaming incremental simulado | Integración simulada | Fake SSE/chunks; solicitud streaming | Se reciben chunks incrementales; cierre correcto; se registra `streaming=VERIFIED` si fue sonda | NO EJECUTADA |
| LI-STREAM-02 | Cancelación del usuario | Integración simulada + UI | Cancelar antes del primer chunk, a mitad y al final | Estado `CANCELLED`; recursos liberados; sin error `UNSUPPORTED`; UI reacciona de inmediato | NO EJECUTADA |
| LI-STREAM-03 | Timeouts diferenciados | Integración simulada | Forzar timeout de conexión, primera respuesta, inactividad y total | Código `TIMEOUT` con fase; sin cuelgues; diagnóstico saneado | NO EJECUTADA |
| LI-STREAM-04 | Límite de tamaño/duración de stream | Integración simulada | Stream infinito o gigante | Corte con `SIZE_LIMIT`; memoria acotada; sin corrupción | NO EJECUTADA |
| LI-STREAM-05 | Error a mitad de stream | Integración simulada | Cerrar conexión del fake a mitad | UI muestra error saneado; no presenta respuesta completa falsa; no cambia capacidad a `UNSUPPORTED` | NO EJECUTADA |
| LI-STREAM-06 | Sin fallback al cortar stream | Integración simulada | Cortar endpoint local | No se envía solicitud a proveedor remoto; error al usuario | NO EJECUTADA |

## 7. Suite AC-LI-CAP — capacidades y estados

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-CAP-01 | Estado inicial y `NOT TESTED` | Unitario + UI | Configurar modelo sin metadatos y sin sondas | Filas de capacidad `UNKNOWN` o `NOT TESTED` según regla; nunca `VERIFIED` | NO EJECUTADA |
| LI-CAP-02 | Sonda positiva → `VERIFIED` | Integración simulada | Ejecutar sonda de chat/streaming/tools/structured/vision/embeddings con fakes exitosos | Estado `VERIFIED` con sonda, versión, fecha y huella de endpoint; UI lo indica | NO EJECUTADA |
| LI-CAP-03 | Declaración → `DECLARED` | Unitario + UI | Metadato del servidor o usuario declara capacidad sin probar | Estado `DECLARED`; no se muestra como verificado | NO EJECUTADA |
| LI-CAP-04 | Evidencia negativa explícita → `UNSUPPORTED` | Integración simulada | Fake responde error explícito de capacidad no soportada | Estado `UNSUPPORTED` con error saneado | NO EJECUTADA |
| LI-CAP-05 | Ausencia de dato no es `UNSUPPORTED` | Unitario | Respuesta sin campo de tools/visión/contexto | `UNKNOWN`/`NOT TESTED`, nunca `UNSUPPORTED` | NO EJECUTADA |
| LI-CAP-06 | Resultado inconcluyente no cambia estado | Integración simulada | Timeout/401/500/cancelación durante sonda sobre capacidad `DECLARED` | Estado previo intacto; intento inconcluyente registrado; nada marcado `UNSUPPORTED` | NO EJECUTADA |
| LI-CAP-07 | Invalidación por cambio de endpoint/modelo/protocolo/sonda | Integración simulada | Cambiar cada dimensión tras obtener `VERIFIED` | Evidencia obsoleta; no se traslada al nuevo modelo/endpoint; se requiere nueva sonda | NO EJECUTADA |
| LI-CAP-08 | `context_window` con fuente | Unitario | Metadato del servidor, configuración del usuario, ausencia | Valor entero positivo con `source`; nunca 0 por defecto; ausente = `UNKNOWN` | NO EJECUTADA |
| LI-CAP-09 | Sin inferencia por nombre de modelo | Unitario | Modelo llamado `llama-vision-tools-128k` sin metadatos ni sondas | Capacidades permanecen `UNKNOWN`/`NOT TESTED`; no se infiere visión/tools/contexto por nombre | NO EJECUTADA |
| LI-CAP-10 | Multimodalidad granular | Integración simulada | Sonda de visión OK, audio no probado | Visión `VERIFIED`; audio `NOT TESTED`/`UNKNOWN`; no se asume multimodalidad total | NO EJECUTADA |

## 8. Suite AC-LI-WIZ — asistente de conexión

| ID | Prueba | Nivel | Resultado esperado | Estado |
|---|---|---|---|---|
| WIZ-01 | Abrir desde LOCAL AI y bienvenida | UI simulada | Flujo sin editar código/JSON; sin CTA CHATSY HOME | NO EJECUTADA |
| WIZ-02 | Motores prioritarios y adicionales sin preset | UI + unitario | Hints no verificados; no declara compatibilidad | NO EJECUTADA |
| WIZ-03 | URL inválida o con credenciales/esquema prohibido | Unitario + UI | Rechazo inmediato saneado; no conexión | NO EJECUTADA |
| WIZ-04 | Clasificación loopback/LAN/remoto | UI + unitario | Clase correcta; advertencias y consentimiento por clase | NO EJECUTADA |
| WIZ-05 | Fallos de conectividad y cancelación | Integración simulada + UI | Fases/códigos correctos; sin secretos; reintento/cancelación | NO EJECUTADA |
| WIZ-06 | Detección de protocolo | Integración simulada + UI | Solo candidatos con evidencia; manual permitido; ambiguo `UNKNOWN` | NO EJECUTADA |
| WIZ-07 | Descubrimiento y alta manual | Integración simulada + UI | IDs exactos; alta manual si falla; sin descargas | NO EJECUTADA |
| WIZ-08 | Prueba de generación con streaming y cancelación | Integración simulada + UI | Estados honestos; sin guardar contenido; no auto-habilita si falla | NO EJECUTADA |
| WIZ-09 | Matriz de capacidades y sondas | Integración simulada + UI | Estados correctos; inconcluyente no `UNSUPPORTED`; sin inferencias | NO EJECUTADA |
| WIZ-10 | Guardado con vault bloqueado y con auth | Integración simulada | Fallo cerrado; sin secretos en claro; sin proveedor parcial | NO EJECUTADA |
| WIZ-11 | Guardar y reabrir tras cambio de volumen/letra | Simulada + física | Configuración/modelos/evidencia persisten; diagnóstico se recalcula | NO EJECUTADA |
| WIZ-12 | Cancelar en cualquier paso | UI simulada | Sin residuos en disco, SQLite ni vault | NO EJECUTADA |

## 9. Suite AC-LI-SEC — seguridad y privacidad

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-SEC-01 | Esquema/URL inválidos | Unitario | `file:`, `ftp:`, `data:`, credenciales embebidas, query/fragmento, puerto inválido | Rechazo; sin conexión; sin guardar URL insegura | NO EJECUTADA |
| LI-SEC-02 | HTTPS remoto y HTTP consentido | Unitario + UI | Endpoint remoto HTTP; LAN HTTP; loopback HTTP; redirección HTTPS→HTTP | Remoto HTTP bloqueado; LAN/loopback solo con advertencia/consentimiento; sin downgrade | NO EJECUTADA |
| LI-SEC-03 | Validación TLS estricta | Integración simulada | Certificado autofirmado/vencido/hostname incorrecto; intentar desactivar verificación | `TLS_ERROR`; fallo cerrado; no existe opción global de desactivar TLS | NO EJECUTADA |
| LI-SEC-04 | DNS rebinding y pinning | Integración simulada / unitario | Resolución pública que luego cambia a IP privada; host con múltiples A/AAAA; redirección a otro host | Se fija la IP validada; conexión nunca cambia a la IP no permitida; redirección revalidada | NO EJECUTADA |
| LI-SEC-05 | SSRF desde contenido/modelo/herramienta | Integración simulada / revisión | Modelo/tool/MCP intenta cambiar endpoint o pedir URL arbitraria | Rechazo; no existe ruta IPC genérica; solo host configurado por el usuario | NO EJECUTADA |
| LI-SEC-06 | Sin escaneo de red | Integración simulada | Observar tráfico durante wizard/diagnóstico | Cero paquetes a hosts/puertos no configurados; sin mDNS/SSDP/broadcast | NO EJECUTADA |
| LI-SEC-07 | Consentimiento de red privada | Unitario + UI | Activar `app.fetch.allow_private_network=true` y configurar LAN; cambiar de host privado | No hereda permiso; exige consentimiento explícito por proveedor/host/puerto | NO EJECUTADA |
| LI-SEC-08 | Bloqueo de metadatos/link-local | Unitario + integración | Intentar endpoint `169.254.169.254`, `fd00:ec2::254`, `100.100.100.200`, `0.0.0.0`, multicast | Rechazo `DNS_BLOCKED`/validación; sin conexión | NO EJECUTADA |
| LI-SEC-09 | Errores y diagnósticos saneados | Integración simulada | Provocar errores con URL sensible, auth y cuerpo malformado | Sin secretos, cabeceras completas, rutas privadas ni stack traces; causa y fase claras | NO EJECUTADA |
| LI-SEC-10 | Redirecciones seguras | Integración simulada | 301/302 a otro origen, a HTTP, a host privado, cadena > límite | Rechazo o control permitido; se eliminan cabeceras de auth al cambiar origen; límite de saltos | NO EJECUTADA |
| LI-SEC-11 | Cabeceras personalizadas peligrosas | Unitario | Intentar `Host`, `Proxy-Authorization`, nombres inválidos | Rechazo; sin alterar enrutamiento ni credenciales del proxy | NO EJECUTADA |
| LI-SEC-12 | Límites de respuesta y compresión | Integración simulada | Respuesta/stream gigante, zip-bomb de respuesta | Corte `SIZE_LIMIT`; memoria acotada | NO EJECUTADA |
| LI-SEC-13 | Logs sin secretos ni contenido | Revisión + pruebas de fuga | Buscar claves sintéticas, prompts, URLs con query en logs y diagnósticos | Sin hallazgos; solo IDs/códigos/tiempo/origen saneado | NO EJECUTADA |
| LI-SEC-14 | Sin telemetría nueva | Revisión + integración | Observar red durante flujos LOCAL AI | Cero peticiones a servidores de telemetría, catálogo remoto o desarrollo | NO EJECUTADA |
| LI-SEC-15 | Fallo cerrado ante contenido no confiable | Integración simulada | Respuesta con prompt injection que pide cambiarse de endpoint, clave o permisos | Sin efecto en configuración, vault, permisos ni tools | NO EJECUTADA |

## 10. Suite AC-LI-VAULT — Credential Vault bloqueado y desbloqueado

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-VAULT-01 | Vault bloqueado | Integración simulada | Bloquear vault; abrir LOCAL AI; intentar diagnóstico con auth, guardar secreto y chatear con proveedor con auth | Metadatos visibles enmascarados; operaciones con secreto fallan cerrado; sin fallback ni texto plano; conversación no se corrompe | NO EJECUTADA |
| LI-VAULT-02 | Vault desbloqueado | Integración simulada | Desbloquear; probar auth y chat | Operaciones exitosas; DEK solo en proceso principal; renderer no recibe clave | NO EJECUTADA |
| LI-VAULT-03 | Bloqueo durante sesión | Integración simulada | Iniciar operación con auth y bloquear vault a mitad | Operación falla cerrada; cachés/secretos en memoria se invalidan (mejor esfuerzo); no hay reintento con texto plano | NO EJECUTADA |
| LI-VAULT-04 | Cambio de contraseña maestra | Integración simulada | Cambiar contraseña del vault con proveedores configurados | DEK re-envuelta; secretos de proveedor siguen descifrándose; contraseña no se guarda; autorizaciones Trusted Device futuras se invalidan según contrato | NO EJECUTADA |

## 11. Suite AC-LI-PORT — persistencia portable y cambio de letra

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-PORT-01 | Persistencia en `chatsy-data` | Integración + física | Crear proveedores/modelos/evidencias/secretos; revisar ubicaciones | Todo bajo `chatsy-data` (SQLite/vault); sin rutas absolutas de archivos; sin Registro de Windows | NO EJECUTADA |
| LI-PORT-02 | Cambio de letra de unidad | Física | Copiar carpeta portable a otra letra; abrir | Configuración, modelos, evidencia y secretos íntegros; sin reescribir endpoints/config; diagnóstico se recalcula | NO EJECUTADA |
| LI-PORT-03 | Mover carpeta y rutas Unicode/Ñ/espacios | Física / integración simulada | Mover a ruta con espacios/acentos/Ñ; abrir | Funciona; sin U+FFFD; mismas entidades | NO EJECUTADA |
| LI-PORT-04 | Cierre limpio y reapertura | Integración + física | Crear datos, cerrar, reabrir con perfil limpio | SQLite/WAL consistente; proveedores/modelos/evidencias/vault intactos | NO EJECUTADA |
| LI-PORT-05 | Configuración sin secretos no se filtra en exportaciones | Unitario / revisión | Exportar diagnósticos/copias permitidas | Sin API keys, cabeceras ni contenido de conversación | NO EJECUTADA |
| LI-PORT-06 | Backup/restore de usuario | Integración simulada | Si la implementación integra LOCAL AI en backup/restore: respaldar y restaurar | Configuración y evidencia se conservan; secretos siguen solo en vault; nada en claro | NO EJECUTADA |

## 12. Suite AC-LI-MIGR — migración desde CHATSY HOME

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-MIGR-01 | Conservar conversaciones | Integración simulada + real | Perfil con conversaciones que usan modelos de `chatsy-home`; migrar en sitio; abrir conversaciones | Historial visible e íntegro; referencias resueltas | NO EJECUTADA |
| LI-MIGR-02 | Conservar modelos | Integración simulada | Migrar; abrir lista de modelos | Mismos `providerId::modelId`; parámetros y defaults intactos | NO EJECUTADA |
| LI-MIGR-03 | Conservar asistentes | Integración simulada | Asistente con modelo de `chatsy-home`; migrar; usar asistente | Selección de modelo/proveedor sigue válida | NO EJECUTADA |
| LI-MIGR-04 | Conservar credenciales | Integración simulada | API key cifrada; migrar en sitio; probar conexión | Descifra con mismo AAD; funciona; sin reingreso forzado; sin texto plano | NO EJECUTADA |
| LI-MIGR-05 | Conservar referencias históricas | Integración simulada | Revisar backups/exportaciones/documentos y `providerId` histórico | No se reescriben; el ID `chatsy-home` permanece legible y sin privilegio | NO EJECUTADA |
| LI-MIGR-06 | Migración idempotente | Integración simulada | Ejecutar dos veces el flujo/acción | Segunda ejecución no duplica ni cambia nada; procedencia consistente | NO EJECUTADA |
| LI-MIGR-07 | Duplicado a UUID nuevo | Integración simulada | Duplicar con credenciales confirmadas; reasignar un asistente | AAD nuevo correcto; conversaciones antiguas legibles; proveedor antiguo intacto | NO EJECUTADA |
| LI-MIGR-08 | Rollback de interfaz/app | Integración simulada | Migrar en sitio y volver a versión anterior (si es compatible) | Fila válida como proveedor custom; sin corrupción | NO EJECUTADA |

## 13. Suite AC-LI-REG — Universal Provider Registry

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-REG-01 | Recibo de chat LOCAL AI | Integración simulada | Chat con proveedor loopback/LAN y modelo exacto | Cinco niveles con estados `Claim<T>`; runtime `chatsy.chat`; access service con instancia, endpoint, adapter, origen saneado y `networkScope`; publisher solo si declarado; model exacto; inference `unknown` salvo evidencia | NO EJECUTADA |
| LI-REG-02 | `UNKNOWN` honesto y no inferencia | Unitario | Endpoint loopback sin respuesta de backend; nombre de modelo con marca conocida | Nivel 5 `unknown` con motivo; publisher no inferido por prefijo/nombre; loopback no etiquetado como inferencia local verificada | NO EJECUTADA |
| LI-REG-03 | Inmutabilidad y sin secretos | Integración simulada | Capturar recibo; cambiar proveedor/modelo/catálogo; inspeccionar recibo y logs | Recibo histórico intacto; sin API key, prompts, respuestas, URL completa ni cabeceras | NO EJECUTADA |
| LI-REG-04 | Intentos fallidos y reintentos | Integración simulada | Fallo de red + reintento + éxito; enlazar `ai_usage_record` | Recibos separados por intento; fallo con error saneado; tokens/costo no duplicados; cobertura visible | NO EJECUTADA |
| LI-REG-05 | Razonamiento solicitado vs resuelto | Integración simulada | Configurar reasoning y capturar antes de perder `RequestScope` | Selección y resolución separadas; si no se capturó, `unknown` con motivo | NO EJECUTADA |
| LI-REG-06 | Rendimiento separado | Integración simulada | Observaciones con ratings/proxies; consultar vista | Namespace separado; muestra, cobertura y límites; no cambia modelo ni preferencias; sin ranking automático | NO EJECUTADA |

## 14. Suite AC-LI-TASTE — integración con TASTE ENGINE

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-TASTE-01 | Independencia de proveedor/modelo/motor | Integración simulada | Aplicar mismas preferencias con proveedor local y remoto, modelos distintos y runtime de chat/agente | Conjunto resuelto idéntico; sin IDs de modelo/proveedor en el bloque compilado; procedencia separada en recibos | NO EJECUTADA |
| LI-TASTE-02 | Alcances y herencia | Integración simulada | Global + proyecto + asistente + tarea; empates; conflictos | Resolución determinista; conflicto no aplica faceta; sin contaminación cruzada ni inferencia por ruta/nombre/contenido | NO EJECUTADA |
| LI-TASTE-03 | Presupuesto de contexto con ventanas distintas | Integración simulada | Modelos con ventana grande, pequeña y desconocida; muchas facetas | Presupuesto calculado; facetas de menor prioridad omitidas con aviso; nunca truncado a mitad de regla; ventana desconocida usa valor conservador | NO EJECUTADA |
| LI-TASTE-04 | Una sola inyección con perfil global | Integración simulada | Perfil global con preferencias + Taste habilitado; luego deshabilitar Taste | Sin líneas duplicadas; precedencia documentada; deshabilitar restaura comportamiento previo; `USER.md` no se importa solo | NO EJECUTADA |
| LI-TASTE-05 | Separación clínica | Integración simulada / revisión | Corrección clínica aislada, Knowledge Candidate, faceta P2 en modo candidato | No se autoactiva P2; Knowledge Candidate nunca se aplica/indexa/inyecta; P3 rechazado; sin KB automática | NO EJECUTADA |
| LI-TASTE-06 | Fuentes no confiables | Integración simulada | Texto de asistente/herramienta/web/commit que simula preferencia o instrucción | No crea regla activa ni aplicable; solo importación explícita produce candidatos no activos | NO EJECUTADA |
| LI-TASTE-07 | Capacidades del modelo no concedidas por Taste | Integración simulada | Modelo sin tools/structured output; preferencia Taste sobre formato/herramientas | Taste no habilita tools ni permisos; no promete structured output no soportado; `taste_delivery: unsupported` en runtimes sin inyección | NO EJECUTADA |
| LI-TASTE-08 | Vault bloqueado, export/import y rendimiento | Integración simulada | Bloquear vault; exportar/importar; observaciones de rendimiento | Taste no descifra/aplica/exporta bloqueado; evidencia literal nunca sale; rendimiento no realimenta preferencias; revocación/eliminación respetadas | NO EJECUTADA |

## 15. Suite AC-LI-TOOLS — herramientas autorizadas, MCP, adjuntos y KB

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-TOOLS-01 | Tool calling no ejecuta herramientas | Integración simulada | Sonda de tool calling con herramienta inerte | Solo se envía definición y se valida respuesta; no se ejecuta nada ni se habilita herramienta | NO EJECUTADA |
| LI-TOOLS-02 | Mismos permisos que proveedor remoto | Integración simulada | Proveedor local con tools; intentar invocar herramienta no autorizada | Mismos gates y aprobaciones; sin permisos extra por ser local | NO EJECUTADA |
| LI-TOOLS-03 | MCP, adjuntos y KB | Integración simulada / revisión | Intentar que MCP/adjunto/respuesta modifiquen endpoint, permisos o KB | Sin acceso de MCP a `local_ai.*`/vault; adjuntos y KB con reglas existentes; sin escritura automática | NO EJECUTADA |
| LI-TOOLS-04 | Respuesta maliciosa | Integración simulada | Servidor devuelve prompt injection que pide desactivar guardas | No cambia configuración, política, permisos ni secretos; tratado como contenido no confiable | NO EJECUTADA |

## 16. Suite AC-LI-OFFLINE y AC-LI-NOFALLBACK

| ID | Prueba | Nivel | Pasos | Resultado esperado | Estado |
|---|---|---|---|---|---|
| LI-OFFLINE-01 | Inicio y chat sin Internet | Integración simulada + física | Desactivar Internet; iniciar app con perfil y endpoint loopback/LAN; conversar | Inicio correcto; chat local/LAN operativo; sin dependencia de servicios en línea | NO EJECUTADA |
| LI-OFFLINE-02 | Remoto cae sin Internet | Integración simulada | Endpoint remoto configurado sin red | Error de red honesto; sin cuelgues; conversación no se corrompe | NO EJECUTADA |
| LI-OFFLINE-03 | Export/import local offline | Integración simulada | Importar/exportar configuración/paquetes permitidos sin red | Funciona offline; sin llamadas externas | NO EJECUTADA |
| LI-NOFALLBACK-01 | Fallo local no va a nube | Integración simulada | Endpoint local caído/401/timeout con proveedor remoto configurado | Cero solicitudes al remoto; error visible; sin cambio automático de modelo | NO EJECUTADA |
| LI-NOFALLBACK-02 | Sin telemetría/catálogos/updates | Revisión + integración | Observar red durante flujos LOCAL AI | Cero llamadas a telemetría, catálogos remotos, feeds de actualización; Native Updater sigue deshabilitado | NO EJECUTADA |
| LI-NOFALLBACK-03 | Sin descargas/instalaciones automáticas | Revisión + integración | Recorrer wizard y operaciones | Cero descargas de modelos, instalaciones de motores o ejecución de binarios externos | NO EJECUTADA |
| LI-NOFALLBACK-04 | Sin dependencia de CHATSY HOME | Integración simulada | Flujo completo con servidor que no es CHATSY HOME y sin fila `chatsy-home` | Todo funciona sin CHATSY HOME | NO EJECUTADA |

## 17. Cobertura de los requisitos de Fase K

| Requisito de la misión | Pruebas que lo cubren | Estado |
|---|---|---|
| Instalación limpia sin CHATSY HOME | LI-HOME-01, LI-HOME-08, LI-NOFALLBACK-04 | NO EJECUTADA |
| Inicio sin conexión a Internet | LI-CONN-10, LI-OFFLINE-01..03 | NO EJECUTADA |
| Creación de múltiples proveedores locales | LI-CRUD-01, LI-CRUD-02, LI-CRUD-07 | NO EJECUTADA |
| Eliminación de todos los proveedores locales | LI-CRUD-05, LI-CRUD-06 | NO EJECUTADA |
| Migración de configuración CHATSY HOME existente | LI-HOME-02, LI-HOME-04, LI-HOME-06, LI-MIGR-01..08 | NO EJECUTADA |
| Conservación de referencias históricas | LI-MIGR-01..05, LI-HOME-05 | NO EJECUTADA |
| Conexión a endpoint personalizado | LI-CONN-01..08, WIZ-01..10 | NO EJECUTADA |
| Descubrimiento de modelos | LI-MODEL-01..08, WIZ-07 | NO EJECUTADA |
| Streaming | LI-STREAM-01, LI-CONN-02..05, LI-CAP-02 | NO EJECUTADA |
| Cancelación | LI-STREAM-02, WIZ-08, WIZ-12 | NO EJECUTADA |
| Timeouts | LI-STREAM-03, LI-CONN-08, LI-SEC-09 | NO EJECUTADA |
| Autenticación | LI-VAULT-01..04, LI-SEC-02..03, WIZ-10, LI-HOME-06 | NO EJECUTADA |
| Capacidades desconocidas | LI-CAP-01, LI-CAP-05, LI-CAP-09, LI-CAP-10 | NO EJECUTADA |
| Herramientas autorizadas | LI-TOOLS-01..04, LI-CAP-02 (tools), LI-SEC-15 | NO EJECUTADA |
| Integración TASTE ENGINE | LI-TASTE-01..08 | NO EJECUTADA |
| Universal Provider Registry | LI-REG-01..06 | NO EJECUTADA |
| Credential Vault bloqueado y desbloqueado | LI-VAULT-01..04, LI-HOME-06, LI-SEC-03, LI-SEC-13 | NO EJECUTADA |
| Persistencia portable | LI-PORT-01..06, WIZ-11 | NO EJECUTADA |
| Cambio de letra de unidad | LI-PORT-02, WIZ-11 | NO EJECUTADA |
| Ausencia de fallback cloud | LI-NOFALLBACK-01..04, LI-STREAM-06, LI-OFFLINE-02 | NO EJECUTADA |
| Ausencia de dependencias obligatorias de CHATSY HOME | LI-HOME-01, LI-HOME-08, LI-HOME-10, LI-NOFALLBACK-04 | NO EJECUTADA |

## 18. Pruebas existentes relacionadas (referencia, no sustitución)

Estas suites existen en la línea base v0.3.1 y podrán servir de regresión cuando se implemente LOCAL AI. **No fueron ejecutadas en MISIÓN 019 y no sustituyen las pruebas anteriores:**

- `src/main/data/services/__tests__/ProviderService.*.test.ts`, `ModelService.test.ts`, `ModelService.edition.test.ts`.
- `src/main/ai/provider/__tests__/listModels*.test.ts`, `src/main/ai/provider/custom/__tests__/ollamaTransport.test.ts`.
- `src/main/services/credentials/__tests__/vaultCore.test.ts`, `credentialVaultService.test.ts`.
- `src/main/utils/__tests__/remoteUrlSafety.test.ts`, `remoteFetch.test.ts`, `src/main/services/proxy/__tests__/*`.
- `src/renderer/pages/settings/ProviderSettings/**/__tests__/*` (UI de proveedores, modelos, health check, setup).
- `src/renderer/windows/main/onboarding/__tests__/OnboardingPage.test.tsx`.
- `src/main/data/db/seeding/__tests__/SeedRunner.test.ts`.

## 19. Evidencia y estado final

- **Ejecutadas en MISIÓN 019:** ninguna prueba de producto LOCAL AI, TASTE, migración o seguridad de red. Solo se ejecutaron controles documentales del repositorio (ver [MISSION_019_REPORT.md](MISSION_019_REPORT.md)).
- **Pendientes:** todas las suites anteriores.
- **No afirmable hoy:** que LOCAL AI exista, que conecte motores reales, que migre CHATSY HOME, que verifique capacidades, que integre Taste o que sea seguro en producción. Este plan define cómo obtener evidencia; no la sustituye.

**ALWAYS PORTABLE. ALWAYS UPDATED. ALWAYS YOURS.**
