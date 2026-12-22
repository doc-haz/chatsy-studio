# PROPUESTA ARQUITECTÓNICA — MISIÓN 024-Q

## CHATSY CREDENTIAL BROKER acotado sobre el gateway existente

| Campo | Valor |
|---|---|
| Decisión del propietario | Conservar la integración automática de proveedores y modelos de CHATSY con CODE CLI |
| Base de diseño | `029f1eae0268622ebdeaa1f90c2d6dcc858bc9cb` (cierre G0, opción B) |
| Estado | **Propuesta para aprobación; no autoriza implementación** |
| Referencias | Dictamen 024-N, paquete EXTRA 024-N, dictamen G0 024-O6 |
| WIP preservado | `wip/024p1-g1-suspended` (`b0e392a9f2`) queda detenido y no debe integrarse ni continuarse a ciegas |

## 1. Decisión propuesta

La decisión vinculante del propietario invalida la dirección «sólo autenticación
nativa» de 024-N. Se propone **A acotada: un broker de credenciales para CODE
CLI construido sobre el gateway interno que ya existe**, no un componente nuevo.

El CLI recibe únicamente un **lease opaco, efímero y revocable** (`csb-…`) por
lanzamiento. Nunca recibe una clave real del Vault, un `CV1:`, una clave de API
Gateway persistente ni capacidad de leer/hidratar secretos. El broker resuelve
la credencial y el destino upstream exclusivamente en main; la autenticación
nativa de cada CLI sigue disponible como alternativa.

**No se reabre la inyección directa en configuraciones**, ni el gateway público
como transporte de CLI, ni `createScopedCredential` sin endurecer como contrato
definitivo. Tampoco se acepta que una suscripción sea intermediable sólo porque
el gateway ya sepa hablar su protocolo.

## 2. Reutilización y cambios mínimos

| Pieza existente | Uso propuesto | Cambio necesario |
|---|---|---|
| `ApiGateway`, `app.ts`, rutas de mensajes y `proxyStream` | Mismo servidor HTTP/streaming, adaptadores Anthropic/OpenAI/Gemini y resolución de modelo | Añadir una superficie `cli` del mismo `ApiGateway`; no duplicar gateway ni adaptadores |
| Listener interno loopback efímero (`ApiGatewayService.ensureInternalGateway`) | Modelo para el nuevo listener | Nueva instancia/superficie loopback `127.0.0.1:0`, iniciada sólo mientras haya leases; no compartir el listener interno de agentes |
| `createScopedCredential` / `authorizeCredentialScope` | Base conceptual de scope | No reutilizar su token mutable ni su guard débil. Nuevo registro de leases inmutables y guard distinto; el namespace viejo (`cs-internal-`, `cs-agent-`, API key pública) no autentica en `cli` |
| `launchBinding.ts`, ACP, OpenClaw y DeepSeek Harness | Ya inyectan URL y credencial efímera mediante overrides/overlay temporal o config privada | Sustituir el lease por `CliBrokerLease`; mantener el mecanismo de binding que ya evita tocar la config del usuario. Añadir revocación/TTL y certificar precedencia |
| `localAiFetch` y su política de red | Controles ya implementados de TLS, timeouts, redirect, DNS y permisos de red | Extraer/reutilizar el transporte endurecido para el fetch upstream del broker; **no** usar el `customFetch` general de proveedores (hasta 20 redirects y proxies de sesión) |
| Resolver de modelos, `ProviderService`, Vault y runtime de streaming | Resolución centralizada existente | Congelar proveedor/modelo/origen en el lease; resolver la credencial real sólo en el salto main → upstream |
| `feature.api_gateway.*` y su API key persistente | Gateway público para consumidores que no son CODE CLI | No se usa para CLIs; no se cambia su autenticación ni su comportamiento |

Módulos nuevos mínimos en main, sin servicios ni dependencias externas:
registro de leases (`issue/validate/revoke/sweep`), guard de la superficie `cli`
y adaptador de fetch que conecte la política de `localAiFetch` con el runtime
existente. La interfaz pública de esos módulos es interna de main.

## 3. Lease y modelo de autorización

Cada lease es un registro inmutable en memoria, creado sólo por main al
preparar un lanzamiento:

- token aleatorio de 256 bits con prefijo propio `csb-`; se guarda su hash y se
  compara en tiempo constante; nunca aparece en logs, IPC, renderer, DB o
  archivos durables;
- `sessionId`, `cliTool`/perfil certificado, `providerId`, `uniqueModelId`,
  `modelAddress` canónico, `endpointType`, conjunto exacto de paths/métodos
  permitidos y origen canónico congelado;
- `expiresAt` duro y contadores por lease (concurrencia, peticiones, bytes,
  duración); el presupuesto global existente no sustituye estos límites;
- estado `active/revoked/expired` y controladores de aborto de los streams.

Decisiones obligatorias:

1. **Sin tokens reutilizables de otros consumidores.** El guard `cli` acepta
   sólo tokens `csb-` vigentes del registro; rechaza API key pública,
   `cs-internal-*`, `cs-agent-*` y cualquier token Vault. El broker no es
   accesible por el gateway público ni por su modo keyless de loopback.
2. **Scope inmutable.** Un cambio de modelo equivale a revocar y emitir otro
   lease; no existe `setModel` sobre un lease vivo. El modelo solicitado debe
   coincidir exactamente con el claim canónico; no se confía en proveedor,
   `baseURL`, cabeceras, proxy ni opciones de proveedor aportadas por el body.
3. **Sólo operaciones certificadas.** La superficie `cli` monta únicamente las
   rutas de inferencia necesarias para cada perfil (Messages, Chat Completions,
   Responses y, si el perfil lo exige, count_tokens/modelos filtrados). No monta
   MCP, Knowledge, Remote, docs ni health. Modelos no-chat, `providerId` con
   `:` y modelos CherryAI gestionados quedan fuera, como ya hace el gateway.
4. **Revocación real.** Se revoca al terminar el proceso/sesión hijo, cerrar la
   terminal gestionada, pedir stop, bloquear el Vault
   (`credentialVault.onChange`), cerrar sesión/cambiar de cuenta, desactivar la
   función o terminar la aplicación. Se abortan streams en vuelo; desbloquear
   de nuevo o reiniciar el servicio no revive leases. Los lanzamientos en
   terminal sin handle de proceso tienen TTL duro corto (política de producto,
   por ejemplo 30–60 min) y exigirán relanzar para obtener otro lease; los
   procesos hijos gestionados pueden vivir hasta su salida con un tope absoluto
   (por ejemplo 8 h). Los valores exactos se fijan en el contrato Q0.

Un bearer usado por un CLI es necesariamente reutilizable durante su vida para
las múltiples llamadas de la sesión. «Anti-replay» significa aquí alcance
exacto, límites, TTL y revocación; no single-use imposible con CLIs nativos.
Tampoco hay frontera contra malware del mismo usuario que lea el entorno del
hijo: rige el límite ya declarado en `LOCAL_AI_SECURITY_MODEL.md`. El objetivo
es que ese bearer no equivalga a la credencial real ni permita cambiar de
proveedor, modelo, origen u operación.

## 4. Destino y transporte upstream

El destino se fija en main al emitir el lease a partir del proveedor/modelo
habilitado y su `endpointType`. En cada petición se revalida que sigan
habilitados y que el origen canónico no cambió; si cambian, se revoca y falla
cerrado, sin redirigir silenciosamente a otro proveedor o a la nube. El broker
no hace fallback automático de modelo/proveedor ni reenvía credenciales a otro
origen.

El salto main → upstream usa el transporte endurecido derivado de
`localAiFetch`, sólo para la ruta broker:

- TLS estricto, timeouts y cancelación; **no sigue redirecciones 3xx** del
  upstream del broker;
- resuelve DNS en main, valida todas las direcciones y fija el socket a la IP
  aprobada (sin rebinding); bloquea loopback, redes privadas, link-local y
  metadata salvo endpoints LOCAL AI explícitamente consentidos por la política
  de red existente;
- ignora proxies heredados del entorno y la sesión Electron/PAC para el tráfico
  broker; si el producto necesita proxy explícito, será una configuración
  main-owned específica y probada, no una caída al transporte general;
- la credencial real la añade el runtime de proveedor dentro de main. Las
  cabeceras de autenticación del cliente, `Host`, cookies y cabeceras de
  forwarding no se reenvían al upstream; el token `csb-` nunca sale de
  loopback.

Los errores y logs sólo registran IDs de lease, proveedor/modelo, ruta y estado;
nunca token, clave, cabecera de autorización ni contenido de configuración.

## 5. Compatibilidad real por CLI y proveedor

La existencia de una ruta del gateway o de `GATEWAY_CAPABLE_CLI_TOOLS` (12
entradas de producto) **no es certificación**. Cada perfil se habilita sólo si
su binding puede forzar endpoint y token por encima de settings de usuario,
proyecto, variables heredadas, flags y selectores de proveedor, y si pasa la
prueba nativa de protocolo. Lo que no pase queda en autenticación nativa.

| Familia de CLI | Base reutilizable | Protocolo | Certificación requerida antes de habilitar |
|---|---|---|---|
| **Claude Code** | `launchBinding` tipo `claude-settings`; overlay con `--settings` | Anthropic Messages; count_tokens | Bloqueo de `.claude/settings.json` de proyecto, env heredado, Bedrock/Vertex/Foundry; binario real obligatorio en G2/G5 |
| **Codex** | `codex-overrides` por flags `-c` y variable de entorno | OpenAI Responses | Precedencia frente a `CODEX_HOME`/perfiles/entorno; streaming, herramientas y cancelación |
| **OpenClaw, DeepSeek Harness, Antigravity** | Ya usan config temporal privada y credenciales de gateway | El protocolo que ya consumen sus adaptadores | Migrar de credencial scoped actual a lease; revocación al salir; no persistir token |
| **Presets ACP locales** (OpenCode, Kilo, Qwen, Kimi, Pi, OMP, Vibe, Grok, Goose, GLM, Cline, Copilot, CodeBuddy, Snow, ZCode y otros con binding existente) | Overlay-home, `*_CONFIG_CONTENT` o entorno por proceso | OpenAI Chat/Responses, Anthropic o Gemini según preset | Certificar cada tool/versión: el override no puede ser vencido por config del usuario/proyecto y la fidelidad de streaming/tool calling debe coincidir |
| **CLI sin binding forzable certificado** | Ninguna | — | Sólo autenticación nativa; no se le inyectan modelos/credenciales de CHATSY |

La matriz anterior es de **candidatos**. La primera ola debe ser Claude Code y
Codex, más los consumidores que ya usan gateway temporal (OpenClaw, DSH,
Antigravity/ACP); cada uno necesita prueba nativa contra upstream loopback
sintético. Un cambio de versión que rompa precedencia o protocolo retira el
perfil de la allowlist hasta recertificar; no se «arregla» con inyección real.

### Proveedores

| Clase de proveedor | ¿Broker elegible? | Condición |
|---|---|---|
| Cloud con **API key de usuario** (OpenAI-compatible, Anthropic API, Google, Bedrock/Vertex con credenciales de API, etc.) | Sí, técnicamente | Endpoint/selección en main, transporte endurecido, adapter compatible y uso permitido por los términos aplicables del proveedor |
| **LOCAL AI** y endpoints personalizados | Sí | Endpoint explícito con `NetworkGrant`, timeouts y política local existente; nunca fallback a cloud; HTTP local sólo con consentimiento ya definido |
| **Suscripciones de consumidor / OAuth ligado a cliente** (Claude Pro/Max, ChatGPT Plus/Pro, Copilot u otras) | **No por defecto** | Requiere permiso explícito del proveedor para intermediación y autorización de producto; que el protocolo funcione no demuestra permiso. Mientras tanto, sólo autenticación nativa del CLI |
| Proveedores `external-cli` | No | El CLI conserva su login; no hay credencial de CHATSY que intermediar |
| CherryAI gestionado | No para el broker | Se mantiene la exclusión existente (`isGatewayRoutableModel`) |

## 6. Reutilización de la evidencia adversarial G0 y 024-N

G0 fue escrito para retirar toda integración, por lo que su resultado APPROVED
no se traslada mecánicamente. Se conserva el activo útil: los casos que
demuestran la frontera de secretos, migración y precedencia. La nueva suite
**Q0** debe ser aprobada antes de implementar; los `G0-B*` que se opongan al
broker se sustituyen, no se ocultan.

| Prueba G0 | Disposición en el contrato broker |
|---|---|
| B-01, B-02, B-10, B-17 fuzz de rutas retiradas | **Se mantienen** para retirar la API de secretos/hidratación y el manejo de configs arbitrarias; adaptar listas estáticas para no prohibir el nuevo lease ni las rutas internas de binding |
| B-03 (centinela Vault no cruza) | **Se mantiene como invariante central**; el resultado permitido cambia a `csb-…` opaco, nunca secreto real ni `CV1:` |
| B-04 (ningún lease de gateway) | **Se sustituye**: se permite exclusivamente el token `csb-` de la superficie CLI; siguen prohibidos API key persistente, `cs-internal-*`, `cs-agent-*` y cualquier clave real |
| B-05/B-06 autenticación nativa y fallback | **Se mantienen** para la autenticación nativa; B-06 deja de rechazar Cherry por defecto y pasa a exigir broker sólo si el perfil está certificado; si no, nativo o no disponible |
| B-07, B-08, B-09, B-13, B-14 migración/limpieza | **Se mantienen**: aunque el broker no persista claves, las copias exportadas por remediaciones anteriores siguen debiendo retirarse y rotarse |
| B-11 (quitar bindings/gateway de CLI) | **Se sustituye**: no se usan `createScopedCredential`/config persistente para CLIs; se usa el lease nuevo |
| B-12 y 024M-02 | **Se mantiene y amplía**: ningún secreto Vault entra al CLI; el binario real de Claude con proyecto malicioso no puede desviar el broker; sigue obligatorio en G2/G5 |
| B-15/B-16 regresión y portabilidad | **Se mantienen** como línea base, extendidas a la superficie broker |
| B-18 limpieza de módulos retirados | **Parcialmente aplicable**: conservar limpieza de hidratación/parser; no borrar adaptadores/gateway necesarios para el broker |
| A-01…A-15 del anexo 024-N | **Pasan a ser la base de aceptación Q0** (superficie dedicada, namespace, scope inmutable, TTL/revocación, cuotas, SSRF/DNS/redirect/proxy, fidelidad, fail-closed, allowlist). A-11/A-12 se particularizan por CLI y A-15 por migración desde las exportaciones G0 |

La prueba nativa real de Claude con el ejecutable soportado y un
`.claude/settings.json` malicioso sigue siendo **condición obligatoria de G2 y
G5**; el probe simulado sólo sirve para el contrato rápido de Q0/G0′.

## 7. Implementación mínima propuesta (no autorizada aún)

1. **Q0 — contrato y allowlist.** Reescribir B-01…B-18 a Q según la tabla
   anterior, activar A-01…A-15 y fijar TTL, cuotas y perfiles candidatos;
   obtener aprobación del propietario antes de producción.
2. **Q1 — núcleo broker reutilizando gateway.** Añadir superficie `cli`,
   `CliLeaseRegistry`, guard y hooks de revocación; pruebas rojas de lifecycle,
   scope, aislamiento y cuotas. No hay lanzamiento de CLI hasta que el lease
   sea reversible de forma demostrable.
3. **Q2 — upstream endurecido.** Conectar el fetch broker a la política
   `localAiFetch`; bloquear redirects/proxies heredados/SSRF/DNS rebinding;
   probar contra servidores loopback sintéticos y upstream cloud simulado.
4. **Q3 — dos pilotos nativos y retirada de la inyección directa.** Integrar
   primero Claude Code y Codex; migrar OpenClaw/DSH/ACP existentes; retirar las
   rutas de secretos/hidratación y sync directo sólo cuando su reemplazo pase.
   Lo no certificado queda en autenticación nativa.
5. **Q4 — ampliación por allowlist y cierre.** Cada CLI/proveedor nuevo entra
   con su prueba nativa; después revisión independiente. La decisión de G1
   heredada no se reanuda: el `wip/024p1-g1-suspended` no se integra.

**Coste:** $0 de infraestructura; reutiliza servidor, adaptadores, resolución
de modelos, vault, transporte local endurecido y bindings existentes. El
desarrollo adicional real está en el registro de leases, el guard/hooks, la
inyección del fetch endurecido y la certificación por CLI; no en reescribir un
gateway.

## 8. Límites que deben permanecer

- Sin credenciales reales en archivos, entorno, argumentos o memoria del CLI;
  sin recuperar/hidratar configuraciones.
- Sin selección de upstream por el CLI; sin fallback cloud silencioso; sin
  suscripciones intermediadas sin habilitación explícita.
- Sin cambios en Trusted Device, TASTE ENGINE, Native Updater ni CHATSY HOME;
  sin tocar la autenticación pública/interna para consumidores existentes.
- Sin implementación hasta que Q0 esté aprobado por el propietario y DIESEL.
  Sin push, ZIP, publicación ni activación.
