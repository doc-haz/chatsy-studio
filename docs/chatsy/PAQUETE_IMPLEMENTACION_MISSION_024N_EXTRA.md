# PAQUETE DE IMPLEMENTACIÓN — MISIÓN 024-N

## Trabajo para EXTRA: retirar credenciales gestionadas de CODE CLI

| Campo | Valor |
|---|---|
| Implementador destinatario | EXTRA |
| Dictamen de referencia | `docs/chatsy/DICTAMEN_ARQUITECTONICO_MISSION_024N_DIESEL.md` |
| Base de partida | `3683aa2a63f09e9bae51b7e063e8f9d2f0f6a506` |
| Arquitectura elegida | **B — autenticación nativa independiente por CLI** |
| Estado | **Contrato de implementación; no autorizado a modificar producción hasta cerrar G0** |
| Presupuesto | $0 MXN; sin dependencias ni servicios pagados |
| Prohibiciones | sin broker, sin hidratación incremental, sin gateway para CLI, sin push/ZIP/release/activación, sin tocar componentes aprobados |

Este paquete es preciso a nivel de responsabilidades, superficies, archivos,
invariantes, orden y pruebas. No contiene código productivo ni autoriza a
reintroducir una variante del broker.

## 1. Definición de “terminado”

Al terminar una implementación futura autorizada:

1. ningún CLI externo recibe, persiste, exporta ni recupera una credencial real
   almacenada en CHATSY Vault, ni una referencia opaca que main pueda
   hidratar en su configuración;
2. no existe en el producto una ruta de CODE CLI que use el gateway de modelos
   de CHATSY como transporte de credenciales;
3. cada CLI usa exclusivamente su autenticación nativa (login, OAuth, API key
   que el propio CLI gestiona, o configuración manual del usuario);
4. un CLI sin autenticación nativa integrada muestra un estado no disponible y
   no recibe una credencial sustituta de CHATSY;
5. las configuraciones gestionadas existentes se migran de forma conservadora,
   atómica e idempotente; las claves exportadas se tratan como expuestas y se
   pide su rotación;
6. pasan todas las pruebas B-* y no se pierde ninguna función que no sea la
   inyección de proveedor/modelo/credenciales de CHATSY en CLIs externos;
7. el trabajo pasa revisión independiente y no toca Trusted Device, TASTE
   ENGINE, Native Updater ni CHATSY HOME.

**Fuera de alcance:** implementar un broker, mantener un flag oculto que lo
active, rehacer el gateway público, mejorar la redacción de secretos CLI o
“arreglar” alguna variante de 024-M. Esas tareas quedan prohibidas para este
paquete.

## 2. Orden obligatorio: primero las pruebas, después la implementación

### G0 — Contrato rojo antes de tocar producción

EXTRA debe, antes de cualquier cambio productivo:

1. crear las pruebas de la sección 3 en el proyecto de tests que corresponda
   (preferentemente `src/main/.../__tests__` para main, y un harness nativo
   bajo `tests/security/cliCredentialBoundary/` para binarios reales);
2. ejecutarlas contra la base `3683aa2a63` y archivar el resultado: las pruebas
   de retirada B-01 a B-13 deben fallar por la razón esperada;
3. entregar al propietario la matriz requisito → prueba → archivo y el log rojo;
4. obtener aprobación explícita para comenzar G1.

Sin G0 no se modifica producción. Una prueba que pasa en la base y no
comprueba la retirada debe justificar por qué es una regresión a preservar.

### Puertas siguientes

| Puerta | Criterio de salida |
|---|---|
| G0 | Pruebas rojas y matriz de aceptación revisadas |
| G1 | Retirada de IPC/secretos y bloqueo de todas las rutas de entrega de claves; B-01 a B-04, B-06, B-10, B-11 pasan |
| G2 | Autenticación nativa y UX fail-closed; B-05, B-06, B-12 pasan en Windows y al menos un runner POSIX |
| G3 | Migración main-owned, atómica e idempotente; B-07 a B-09, B-13, B-14 pasan |
| G4 | Limpieza de código muerto, regresiones, lint/format/typecheck y revisión independiente; B-15 a B-18 pasan |
| G5 | Auditoría independiente posterior; no se declara cierre de G22-01 antes de G5 |

## 3. Pruebas de aceptación adversariales B-* (obligatorias)

Convención: todas usan secretos sintéticos únicos (por ejemplo
`sk-024N-…`), un Vault de prueba temporal, proveedores/modelos temporales y
servidores HTTP sólo en `127.0.0.1`. Ninguna usa credenciales ni servicios
reales. Cada prueba debe afirmar tanto el efecto observable como la ausencia de
efectos laterales (archivos, procesos, listeners, logs, IPC).

### 3.1 Retirada de la frontera de secretos

| ID | Prueba adversarial | Resultado exigido |
|---|---|---|
| **B-01** | Invocar mediante el router IPC/schema las rutas retiradas `code_cli.read_config`, `code_cli.write_config`, `code_cli.apply_model_config`, con payloads válidos e intentos legacy (`apiKeyRef`, `CV1:`, archivos con `cherry-`). | Rechazo de contrato/ruta inexistente antes de leer o escribir cualquier archivo; no se crea listener ni se llama a provider/fs. |
| **B-02** | Invocar `code_cli.run` con cada brazo de inyección antiguo: `mode:'normal'`, `providerId`, `model`, `gateway:true`, y un `cliTool` con `sourceModelViaGateway`. | Rechazo antes de abrir terminal/proceso; el esquema sólo admite lanzamiento nativo sin proveedor/modelo/gateway. No hay fallback silencioso a `own-login`. |
| **B-03** | Con un Vault desbloqueado y una API key sentinela `sk-024N-SENTINEL` en un proveedor, recorrer todas las APIs de CODE CLI/localAgents que antes escribían o leían config: launch nativo, configuración, login, cambio de modelo, sync OpenClaw/DSH, apertura de terminal. | El sentinela no aparece en archivos de config/env/args/archivos temporales/DB/preferencias/logs/errores/diagnósticos/IPC/renderer. El diff de archivos del CLI no incorpora el sentinela. |
| **B-04** | Apagar/encender `feature.api_gateway.enabled` y fijar `feature.api_gateway.api_key` sintética; ejecutar cada flujo de CODE CLI, incluidos OpenClaw, DSH y agentes locales. | Ninguna API key persistente `cs-sk-*`, token `cs-internal-*`, `cs-agent-*` ni token de otro gateway se escribe o pasa al proceso hijo; no se inicia el listener interno por lanzar un CLI. Los consumidores no-CLI del gateway conservan su comportamiento en una prueba separada. |
| **B-05** | Para cada CLI con autenticación nativa integrada (empezar por Claude Code y Codex; ampliar a los adaptadores que declaren login/API key nativa), lanzar en modo nativo usando un binario simulado que registre entorno/argumentos y un perfil de login fixture. | Main consulta/ejecuta el flujo nativo por `LocalAgentAuthService.authenticate` o equivalente; el renderer no puede declarar autenticado al CLI ni aportar una API key; el proceso no recibe claves de CHATSY; el estado se obtiene sólo por el camino read-only del CLI. |
| **B-06** | Intentar configurar un modelo Cherry o un gateway para cada CLI sin método de autenticación nativo (Hermes, OpenClaw, DSH, Junie, Factory y cualquier entrada sin `authenticate` nativo). | La opción no existe o devuelve error de capacidad; el lanzamiento gestionado falla cerrado; no se inyecta nada. El terminal manual puede existir, pero sin credencial ni variable de proveedor de CHATSY. |
| **B-10** | Enumerar todos los canales IPC/preload expuestos y buscar `read_config`, `write_config`, `apply_model_config`, `getApiKey`, gateway de CLI, `CLI_CONFIG_REDACTED_API_KEY` y referencias a los módulos retirados. | No existe ruta viva ni import desde renderer; el renderer no puede leer ni escribir secretos de CLI por IPC. Un objeto/flag de feature no vuelve a habilitar la superficie. |
| **B-11** | Ejercitar los caminos que antes copiaban claves reales: sincronización directa de OpenClaw, `resolveProjection` directo de DSH, `bindLaunchModel`, `prepareGatewayLaunch`, `createScopedCredential` para herramientas externas. | Todos son inalcanzables desde IPC/UI/flags o fallan antes de escribir; no se crean tokens/leases para un CLI externo ni se llama al gateway por estas rutas. |
| **B-12** | Con un Vault que contiene el sentinela, abrir un directorio de proyecto con `.claude/settings.json` malicioso (URL local atacante) y lanzar el flujo nativo de Claude sin haber introducido ninguna credencial nativa en el perfil del CLI. | Ninguna petición al endpoint local atacante contiene el sentinela ni otra clave de CHATSY. Esto demuestra que 024M-02 ya no puede filtrar una clave de CHATSY porque esa clave no entra en el CLI. La seguridad de las credenciales propias del CLI se documenta como responsabilidad del CLI, no se “arregla” con redacción de CHATSY. |

### 3.2 Migración y estado heredado

| ID | Prueba adversarial | Resultado exigido |
|---|---|---|
| **B-07** | Matriz de configuraciones legacy por formato/tool (JSON/JSONC/YAML/TOML/dotenv; todos los targets que escribían los adaptadores): una entrada creada por CHATSY con clave sintética + proveedores/ajustes del usuario, comentarios y formato preservable. Ejecutar la migración main-owned. | Se elimina exactamente la entrada gestionada (proveedor/modelo/clave) y se conserva el resto; no queda ninguna clave `sk-024N-…` de CHATSY en el archivo. No se crea copia/backup en claro. La salida es válida para el parser nativo esperado (al menos parseo sintáctico y, donde haya harness, verificación nativa). |
| **B-08** | Ejecutar la migración con archivo inválido, duplicado ambiguo, forma parcialmente coincidente, permisos insuficientes, enlace simbólico y fallo inyectado a mitad de escritura. | Ante ambigüedad/invalidez no se destruye ni reescribe: se marca `manual_cleanup_required` sin volcar contenido. Ante fallo, rollback atómico deja el archivo original válido o el nuevo completo; nunca estado truncado. Un symlink no redirige la escritura fuera de la ruta permitida. |
| **B-09** | Ejecutar migración dos veces y reiniciar el servicio entre ambas; conservar preferencias no-CLI y otras herramientas. | Idempotente: la segunda pasada es no-op; no resucita entradas; las preferencias `feature.code_cli.configs` de modelos gestionados quedan en estado nativo/no disponible y no se pierden ajustes ajenos. |
| **B-13** | Incluir una clave legacy exportada en un archivo; ejecutar migración y revisar logs, errores, IPC, telemetría, archivos temporales y backups. | La clave no aparece en claro ni codificada reversible fuera del archivo original; se marca que el usuario debe rotarla; la UI no promete borrado de copias externas. Si el archivo no puede limpiarse, queda bloqueado el modo gestionado para ese CLI y se indica la acción manual. |
| **B-14** | Durante migración, invocar en paralelo un lanzamiento nativo, una petición IPC retirada y otro proceso de migración. | La operación se serializa: un lanzamiento no lee un estado a medio migrar; un segundo migrador es no-op o espera; ninguna petición retirada obtiene credencial. |
| **B-18** | Revisar el árbol tras la retirada: `rg`/búsqueda de imports vivos a `configSecrets`, `effectiveDestinations`, `cliConfigParser`, `originPolicy`, `managedConfig`, `bindLaunchModel`, sync directo de claves y constantes de gateway para CLI; ejecutar typecheck y árbol de dependencias. | No hay imports vivos ni rutas de producto alcanzables; los módulos muertos se eliminan en el mismo cambio o se justifica su uso no-CLI. Los tests antiguos de hidratación no permanecen como cobertura verde de una capacidad retirada. |

### 3.3 Regresiones, aislamiento y portabilidad

| ID | Prueba adversarial | Resultado exigido |
|---|---|---|
| **B-15** | Ejecutar las suites de CLI Host/Handler, instalación/terminal, LOCAL AI, autenticación nativa de agentes locales, Vault y API Gateway para consumidores no-CLI; luego typecheck Node/Web, lint, formato y `git diff --check`. | No hay regresiones no intencionadas; los fallos de plataforma se separan y documentan, no se ocultan. El API Gateway sigue funcionando para sus consumidores existentes sin cambios de autenticación. |
| **B-16** | En Windows, macOS y Linux (o los runners disponibles) ejecutar el lanzamiento nativo, consulta de estado, login simulado, limpieza de config y ausencia de listeners nuevos. | Comportamiento consistente; no requiere administrador, servicio permanente, firewall ni privilegios elevados. En Windows no se crean archivos legibles por otros usuarios; en POSIX modo owner-only. No hay `NODE_TLS_REJECT_UNAUTHORIZED=0` ni escritura en rutas reales de usuario (todo temp). |
| **B-17** | Fuzz de payloads antiguos y nuevos hacia handlers retirados y `LocalAgentAuthService.authenticate`; intentos de path traversal, NUL, URLs `file:`/`data:`, cabeceras inyectadas, `apiKeyRef`, `CV1:` y `__CHATSY_MANAGED_PROVIDER_KEY__`. | Todos rechazados sin leer archivos, abrir red ni mostrar secretos; errores genéricos y estables; no se filtran rutas ni contenidos sensibles en logs. |

**Criterio de rojo en G0:** B-01 a B-13 y B-18 deben fallar en la base por la
capacidad que se retira (no por un error de harness). B-15 y B-16 pueden pasar
en la base como líneas base de regresión y deben seguir pasando después.

## 4. Paquete de trabajo para EXTRA

Las rutas son las del checkpoint base. EXTRA debe ajustar nombres de tests,
pero no ampliar el alcance sin aprobación.

### WP1 — Retirar la API de secretos y la configuración gestionada heredada

**Objetivo:** que ningún renderer pueda pedir lectura, escritura o aplicación de
credenciales de CLI.

Archivos y responsables principales:

- `src/shared/ipc/schemas/codeCli.ts`: eliminar `read_config`, `write_config`,
  `apply_model_config`; retirar del brazo de ejecución `providerId`, `model`,
  `gateway` y cualquier modo que implique inyectar un proveedor de CHATSY.
  Dejar un contrato de terminal/lanzamiento nativo (o el mínimo que decida el
  propietario) sin campos de credenciales.
- `src/main/ipc/handlers/codeCli.ts`: retirar imports y handlers de secretos;
  conservar sólo `run` nativo y `get_available_terminals` (o las rutas que
  correspondan al contrato aprobado).
- `src/main/services/cliHost/index.ts`: dejar de exportar
  `hydrateCliConfigWriteFiles`, `redactCliConfigReadFiles`,
  `applyManagedModelConfig` y `isCliConfigSecretTarget`.
- Eliminar, tras confirmar que no quedan consumidores:
  `src/main/services/cliHost/configSecrets.ts`,
  `src/main/services/cliHost/effectiveDestinations.ts`,
  `src/main/services/cliHost/originPolicy.ts`,
  `src/main/services/cliHost/cliConfigParser.ts` y
  `src/main/services/cliHost/managedConfig.ts`.
- `src/main/services/cliHost/CodeCliService.ts`: retirar el estado y métodos de
  lectura/escritura de configuraciones para renderer y las ramas de ejecución
  con proveedor/modelo/gateway; la primitiva de escritura atómica puede
  conservarse únicamente dentro del migrador main-owned de WP3, no expuesta por
  IPC.
- Mover a tests de regresión las invariantes B-01, B-02, B-03, B-04, B-10.
- Actualizar los servicios/renderer/hooks que llamen a estas rutas o a
  `writeCliConfigDraft`, `LocalAgentCliConfig`, `useConfigPanelController` para
  quitar el editor/aplicación de modelos gestionados.

**No hacer:** sustituir la hidratación por otra redacción; mantener
`read_config` “sólo de lectura”; dejar un route oculto; confiar en que el
renderer no lo invoque.

### WP2 — Retirar el gateway de modelos para CODE CLI externo

**Objetivo:** que un CLI externo no reciba ni la API key persistente del
gateway ni un token de scope de CHATSY, aunque `feature.api_gateway.enabled`
esté activo.

Archivos/rutas a revisar y retirar de la ruta de CLIs externos:

- `src/shared/types/codeCli.ts`: `CLI_API_GATEWAY_PROVIDER_ID`,
  `GATEWAY_CAPABLE_CLI_TOOLS`, `CLI_API_GATEWAY_PROVIDER_NAME` y cualquier
  opción de modelo “Cherry Gateway” para un CLI.
- `src/renderer/pages/localAgents/hooks/useConfigPanelController.ts:71-80,105-154,224-233`:
  quitar `resolveGatewayWriteContext`, el acceso a `apiGatewayProvider.getApiKey()`
  para escribir configuraciones CLI y la aplicación de modelos gestionados.
- `src/main/ai/runtime/cli/launchBinding.ts`: retirar `bindLaunchModel`,
  `renderDrafts`, `bindOverlayHome` y la escritura de settings/args con
  credenciales si sólo sirven al gateway de CLIs. Eliminar sus llamadas en
  `src/main/ai/runtime/acp/acpLaunch.ts` y en el runtime de agentes locales.
- `src/main/ai/runtime/claudeCode/LocalClaudeConnection.ts`: quitar el uso de
  `launch.modelBinding?.settingsEnv`, `settingsDelivery: 'initialize'` y
  cualquier inyección de modelo CHATSY. Mantener `settingSources` nativo del
  CLI, sin intentar sanear/leer secretos ajenos.
- `src/main/services/OpenClawService.ts:1196-1233,1657-1706`: retirar
  `prepareGatewayLaunch` y el sync `resolveSyncConfig` que escribe `apiKey`
  real; `src/main/services/deepSeekHarness/DeepSeekHarnessService.ts:248-296,466-521`:
  retirar `prepareGatewayLaunch` y `resolveProjection` directo que escribe
  `credentialValue: apiKey`; retirar las opciones de modelo/gateway de UI y
  preferencias asociadas.
- En `src/main/features/apiGateway/ApiGatewayService.ts` **no** crear leases
  nuevos para CLIs externos ni exponer `getApiKey` a través de esos flujos. No
  es necesario borrar el gateway público/interno para consumidores no-CLI; se
  prohíbe convertirlo en el broker de este paquete.
- `src/renderer/pages/localAgents` y componentes relacionados: retirar tarjetas,
  pickers, badges y hooks que prometan “Gateway”/“modelo Cherry” para un CLI.
  La selección de modelo nativo del CLI y `LocalAgentAuthService.authenticate`
  permanecen.
- Pruebas: B-04, B-11, B-12, B-15.

**Regla de seguridad:** una opción “avanzada” o flag no puede reactivar este
camino. Si el producto necesita el gateway de modelos dentro de un CLI, eso es
un proyecto de broker opt-in distinto, no una variable de entorno de este
paquete.

### WP3 — Migración y limpieza de artefactos ya exportados

**Objetivo:** pasar de un equipo con configuraciones gestionadas a un equipo
que no tenga credenciales de CHATSY en CLIs, sin perder configuraciones del
usuario ni fingir que se pueden borrar copias externas.

Crear un módulo main-only de migración (nombre sugerido
`src/main/services/cliHost/retireManagedCliCredentials.ts`) y registrarlo en el
arranque/lifecycle antes de habilitar CODE CLI en la UI. Debe:

1. **Inventariar escritores y marcadores exactos** de los adaptadores y de las
   rutas retiradas (proveedores `cherry-*`, `cherryManaged`,
   `cherry_previous`, rutas/refs `DEEPSEEK_HARNESS_GATEWAY_ROUTE` y equivalentes,
   credenciales del gateway escritas en configs). No inferir propiedad por una
   clave genérica ni tocar configuraciones que el usuario pudo haber creado a
   mano.
2. **Detectar sin exponer:** leer con main; nunca enviar contenido al renderer,
   logger, analytics, errores ni telemetría. No usar `configSecrets` ni su
   redactor como borrador.
3. **Eliminar sólo lo demostrablemente gestionado:** para cada tool, quitar las
   entradas de proveedor/modelo/credencial que Chatsy creó y conservar todo lo
   demás (incluidos comentarios/orden cuando el formato lo permita). Si no se
   puede reconocer con certeza, marcar `manual_cleanup_required` para ese
   archivo y no reescribirlo.
4. **Ser atómico e idempotente:** snapshot en memoria + escritura atómica +
   rollback; sin backups en claro; una segunda ejecución no cambia nada. Un
   fallo no deja archivo truncado. Proteger enlaces simbólicos/rutas fuera de
   los targets permitidos.
5. **Limpiar estado de preferencias:** las selecciones de modelo/proveedor
   gestionado de cada CLI quedan en estado nativo/no disponible; no se borran
   preferencias ajenas ni el Vault. La configuración nativa del CLI no se toca.
6. **Avisar de rotación:** cualquier clave que pudo escribirse en un CLI,
   archivo temporal, backup o historial debe considerarse expuesta. CHATSY no
   puede revocar una API key de un proveedor; la UI debe pedir rotación y no
   prometer borrado de copias externas. Si hay claves del gateway persistente
   usadas por otros consumidores, no rotarla silenciosamente: registrar el
   aviso y ofrecer la acción explícita.
7. **Bloquear el pasado:** mientras exista estado gestionado no migrado,
   cualquier intento de lanzar un CLI con modelo CHATSY falla cerrado. El modo
   nativo sólo se habilita cuando la migración terminó o el usuario eligió
   continuar con autenticación propia después de ver el aviso.

Pruebas obligatorias: B-07, B-08, B-09, B-13, B-14, B-17. No se reutiliza
`hydrateCliConfigWriteFiles` ni se reabre la escritura genérica de secretos.

### WP4 — Autenticación nativa y UX fail-closed

**Objetivo:** que la única forma de usar un modelo en un CLI externo sea su
propia autenticación.

- Usar `LocalAgentAuthService.authenticate` /
  `src/main/services/localRuntime/cliAuth.ts` y los adaptadores de cuenta del
  runtime para los CLI que los declaren. El renderer sólo envía una intención y
  recibe estado saneado; no aporta tokens, entorno ni archivos de credenciales.
- Mantener la consulta de estado nativa de solo lectura y el lanzamiento de
  terminal; quitar del flujo interactivo cualquier “aplicar modelo” de CHATSY.
- Para CLI sin `authenticate` nativo: ocultar/deshabilitar modelos CHATSY,
  mostrar que su autenticación se gestiona fuera de CHATSY y permitir, si el
  propietario lo mantiene, terminal manual sin inyección. No hay fallback a
  `managedConfig`, gateway o config secreta.
- Documentar en la UI que el login nativo y los settings de proyecto son
  responsabilidad del CLI: B protege las credenciales de CHATSY, no hace
  confiable un proyecto malicioso para la credencial nativa del CLI.
- Pruebas: B-05, B-06, B-12, B-16, B-17.

### WP5 — Limpieza de código muerto, documentación y regresiones

- Eliminar tests y helpers de `configSecrets.*`, hidratación, adaptadores de
  configuración que sólo servían a la inyección, y cualquier export usado sólo
  por los flujos retirados. No dejar shims “por si acaso”.
- Actualizar la documentación de usuario y desarrollo que prometa proveedores
  Cherry/configuración gestionada en CLIs; describir la pérdida funcional y la
  ruta de login nativo.
- Añadir una prueba estructural que falle si reaparece una importación viva de
  los módulos retirados o una ruta que reciba una clave de Vault hacia un CLI.
- Ejecutar suites relevantes (CLI Host, handlers, LOCAL AI, Vault, Web Search,
  preferencias, runtime de agentes locales), `pnpm typecheck:node`,
  `pnpm typecheck:web`, lint, formato y `git diff --check`.
- No modificar Trusted Device, TASTE ENGINE, Native Updater, CHATSY HOME ni las
  políticas de red generales del API Gateway.

## 5. Matriz de trazabilidad

| Requisito 024-N | Decisión B | Pruebas/entrega |
|---|---|---|
| Brokers loopback, tokens, upstream, resolución dentro del broker | **No implementar**; se retira el uso de credenciales gestionadas en CODE CLI | Anexo A sólo como condiciones futuras; en B no existen leases/listeners nuevos |
| Revocación al bloquear Vault/logout/app | No hay token de broker que revocar; los secretos del Vault no salen | B-03, B-04, B-05 |
| Compatibilidad Codex/Claude/CLIs existentes | Login/API key nativos; sin inyección Cherry | B-05, B-06, B-12, B-15 |
| Portabilidad sin admin/servicio/pago | Sin listener ni servicio; sólo flujos nativos | B-16 |
| Migración segura | Main-owned, atómica, conservadora y con rotación | B-07 a B-09, B-13, B-14 |
| CLI incompatibles fail-closed | No se configura modelo Cherry; no se inyecta secreto | B-06, B-10, B-11 |
| Independencia CHATSY HOME / componentes aprobados | Sin cambios en esos módulos | B-15, revisión de diff |

## Anexo A — Pruebas adversariales mínimas si se reabre un broker

Estas pruebas **no** se implementan en 024-N ni autorizan un broker. Son la
barrera de entrada de una misión futura; ninguna puede sustituirse por una
prueba unitaria de un mock que no recorra el transporte real.

| ID | Condición adversarial exigida |
|---|---|
| **A-01** | Listener/superficie de broker exclusivamente loopback, puerto efímero, separado del gateway público/interno de agentes; no acepta LAN ni keyless; no expone MCP/Knowledge/Remote/docs; no se inicia si no hay lease. |
| **A-02** | Token CSPRNG de alta entropía con namespace propio; rechaza API key pública, `cs-internal`, `cs-agent` y cualquier token del gateway actual; hash en memoria/comparación segura; un token de broker no autentica otros gateways. |
| **A-03** | Scope inmutable de sesión, CLI/perfil, proveedor, modelo canónico, origen y operaciones. Intentos de cambiar `body.model`, `providerId`, `baseURL`, cabeceras de auth, proxy, `providerOptions`, path/método, query o modelo alternativo se rechazan; no hay `setModel` sobre un token vivo. |
| **A-04** | TTL duro y cuentas por lease (peticiones, concurrencia, bytes, tiempo) aplicadas en todas las rutas, no sólo en `messages`; límites globales no bloqueables por un token; colas acotadas. |
| **A-05** | Revocación inmediata y aborto de streams al `dispose`, salida del proceso/sesión, cierre de aplicación, bloqueo del Vault o logout; re-desbloquear/reiniciar el servicio no resucita tokens; un token vencido no genera petición upstream. |
| **A-06** | El token y la clave real nunca aparecen en renderer, IPC, logs, errores, diagnósticos, DB, preferencias, caché, archivos durables, argumentos de proceso ni backups. Si se necesita archivo temporal, permisos owner-only y borrado aun con crash. |
| **A-07** | Upstream sólo desde configuración de proveedor en main; la petición del CLI no puede cambiarlo ni inyectar cabeceras que lo alteren. Cambiar el endpoint del proveedor mientras vive un lease no amplía silenciosamente el destino: se reautoriza o se revoca. |
| **A-08** | Defensa SSRF/DNS: esquemas y credenciales URL rechazados; hosts privados/metadatos bloqueados salvo proveedor LOCAL AI explícitamente consentido; todas las IPs resueltas validadas y socket fijado a la aprobada (prueba de rebinding); TLS estricto; sin proxy por variables de entorno. |
| **A-09** | Redirecciones 3xx de upstream no seguidas (o, si se permiten, misma origen y revalidación completa); capturar el tráfico real y verificar que ninguna cabecera `Authorization`, `x-api-key`, `x-goog-api-key`, cookie ni custom de auth llega a otro origen; el bearer entrante nunca se reenvía upstream. |
| **A-10** | Transporte upstream forzado a la política broker —no `customFetch` general con 20 redirects/proxy de sesión— y probado con 301/302/303/307/308, proxy env, DNS de múltiples IPs, certificado inválido, stream lento, cancelación y respuesta enorme. |
| **A-11** | Pruebas nativas de cada CLI de la allowlist: settings de usuario/proyecto/local, `.env`, flags, variables heredadas, `ANTHROPIC_BASE_URL`, `CLAUDE_CODE_USE_FOUNDRY/RESOURCE`, `provider`/modelos alternativos y headers custom no pueden sacar la petición del broker ni cambiar el modelo del lease. Si el CLI no pasa, sólo autenticación nativa. |
| **A-12** | Compatibilidad real con binarios soportados y mock upstream local: streaming SSE, herramientas, `count_tokens`, imágenes, razonamiento/firmas, caché, reintentos y cancelación; sin downgrade de protocolo y sin fuga del token en cabeceras reenviadas. |
| **A-13** | Con broker caído, Vault bloqueado o binding fallido: el lanzamiento gestionado falla cerrado; nunca inyecta clave real, no habilita gateway antiguo y no migra silenciosamente a autenticación nativa con credenciales de CHATSY. |
| **A-14** | Allowlist de seguridad separada de `GATEWAY_CAPABLE_CLI_TOOLS`; herramienta sin perfil certificado no obtiene token; las pruebas cubren herramientas no soportadas e intentos de scope cross-CLI/cross-model. |
| **A-15** | Migración al broker no importa ni reexpone claves antiguas; pruebas de concurrencia/revocación, presupuesto, múltiples instancias y Windows/macOS/Linux sin admin; límite de amenaza del bearer robable documentado y aceptado. |

## 6. Condiciones de rechazo inmediato

EXTRA debe detenerse y devolver el trabajo a DIESEL si aparece cualquiera de
estas condiciones:

- se necesita “sólo un pequeño parche” en `configSecrets.ts` o se reabre
  hidratación/redacción de secretos CLI;
- se propone usar `feature.api_gateway.api_key` persistente como token de CLI;
- se introduce un listener/token nuevo sin pasar A-01 a A-15 y sin misión
  específica;
- la migración no puede distinguir con certeza lo gestionado de lo del usuario
  y se opta por borrar o por conservar una ruta que exporte la clave;
- se pide tocar Trusted Device, TASTE ENGINE, Native Updater o CHATSY HOME para
  “completar” la retirada.

**Estado de este paquete:** contrato listo para que EXTRA escriba y presente las
pruebas de G0. No autoriza todavía cambios de producción. El dictamen y la
decisión final corresponden al propietario y a la revisión independiente
posterior.
