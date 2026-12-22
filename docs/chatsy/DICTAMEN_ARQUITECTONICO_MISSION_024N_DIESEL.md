# DICTAMEN ARQUITECTÓNICO — MISIÓN 024-N

## Frontera de seguridad CODE CLI: CHATSY CREDENTIAL BROKER frente a autenticación nativa independiente

| Campo | Valor |
|---|---|
| Fecha | 2026-12-21 (America/Mexico_City) |
| Base verificada | `3683aa2a63f09e9bae51b7e063e8f9d2f0f6a506` |
| Rama de trabajo | `mission024n-diesel-code-cli-boundary` (creada desde la rama de remediación auditada) |
| Insumo principal | `docs/chatsy/AUDIT_MISSION_024M_DIESEL.md` |
| Alcance | Decisión arquitectónica y contrato de aceptación; sin implementación productiva |
| Presupuesto | $0 MXN; sin dependencias ni servicios pagados |
| Recursos | máximo 2 workers y 2 hilos; dos revisiones independientes de solo lectura |
| Restricciones | sin push, ZIP, release, activación ni cambios en componentes aprobados |

Este documento no repite la auditoría 024-M. Toma sus cinco hallazgos HIGH y su
regresión MEDIUM como hechos de entrada y evalúa **cómo eliminar la clase de
fallo**, no cómo volver a parchear la hidratación de secretos.

## 1. Dictamen único

> **Se adopta la alternativa B: autenticación nativa independiente de cada CLI
> como única arquitectura GA de CODE CLI. Se retira de CODE CLI toda entrega de
> credenciales gestionadas por CHATSY STUDIO: no habrá inyección directa,
> redacción/hidratación, gateway sintético, ni token de broker entregado a un
> CLI externo.**
>
> **CHATSY CREDENTIAL BROKER no se aprueba para implementación en esta misión.**
> Es una arquitectura técnicamente posible y reutilizable en parte, pero no es
> la solución mínima segura: conserva un perímetro nuevo —listener, bearer
> reutilizable, proxy de protocolos y transporte upstream— que tendría que
> operarse como componente de seguridad de alto riesgo. Si el producto decide
> más adelante que necesita modelos Cherry dentro de los CLIs, deberá abrir una
> misión separada, opt-in y con el paquete de condiciones del Anexo A; no es un
> fallback automático de esta arquitectura.

**Por qué B es la mínima segura.** El activo que G22-01 intentaba proteger —la
credencial real del Vault— deja de cruzar la frontera de CODE CLI. Desaparecen
el parser de configuraciones ajenas, la detección de orígenes efectivos, el
binding de referencias opacas y la carrera entre validación y escritura. El
riesgo residual pasa a ser responsabilidad del CLI sobre su propio inicio de
sesión, no una copia de una credencial de CHATSY en un archivo o proceso
externo.

La contrapartida es explícita y no se minimiza: **se pierde la aplicación
automática de proveedores/modelos de CHATSY a CLIs externos**, incluido el
gateway de modelos y el editor de configuraciones con credenciales. Los CLIs
usan su login, sus variables o su configuración nativa. Esta pérdida funcional
es preferible a mantener una frontera que ya falló repetidamente.

## 2. Punto de partida comprobado en el repositorio

La frontera actual no es una sola función; hay tres familias de entrega de
credenciales hacia CLIs externos:

1. **Configuración gestionada heredada.** `code_cli.read_config`,
   `code_cli.write_config` y `code_cli.apply_model_config`
   (`src/main/ipc/handlers/codeCli.ts:13-37`,
   `src/shared/ipc/schemas/codeCli.ts:55-109`) pasan por
   `configSecrets.ts`, `effectiveDestinations.ts`, `cliConfigParser.ts`,
   `originPolicy.ts` y `managedConfig.ts`. Aquí están los cinco hallazgos HIGH
   de 024-M.
2. **“Cherry Gateway” heredado para CLI.** El proveedor sintético
   `CLI_API_GATEWAY_PROVIDER_ID` y `GATEWAY_CAPABLE_CLI_TOOLS`
   (`src/shared/types/codeCli.ts:83-126`) escriben en la config del CLI el
   endpoint del gateway y su API key persistente de usuario
   (`src/renderer/pages/localAgents/hooks/useConfigPanelController.ts:71-80`,
   `src/main/features/apiGateway/ApiGatewayService.ts:592-601`). No es un token
   efímero por lanzamiento.
3. **Rutas de runtime y sincronización directa.** El runtime de agentes crea
   credenciales internas con scope (`createScopedCredential`) y las inyecta en
   configuraciones por lanzamiento (`launchBinding.ts:268-306`,
   `acpLaunch.ts:53-77`, `OpenClawService.ts:1196-1233`,
   `DeepSeekHarnessService.ts:248-296`). Además, OpenClaw y DSH todavía tienen
   caminos de sincronización **directa** que escriben la API key real del
   proveedor en su configuración (`OpenClawService.ts:1657-1706`,
   `DeepSeekHarnessService.ts:466-521`).

La Tabla 1 resume por qué ninguna de las tres familias puede quedar como está.

| Familia | Qué entrega hoy | Por qué no alcanza |
|---|---|---|
| Hidratación/redacción | Secreto real reconstruido en config del CLI | Los cinco HIGH de 024-M; el modelo de archivos/precedencia nunca puede cerrarse de forma incremental |
| Gateway sintético heredado | API key persistente del gateway y endpoint en el CLI | Credencial de larga vida; no hay scope por sesión, modelo ni operación; sigue siendo un secreto que el CLI puede reutilizar |
| Runtime/gateway con scope | Token `cs-internal-…` en env/config temporal y/o clave real en sync directo | Capacidad puntual, no aún un broker completo: faltan TTL, revocación, cuotas, origen inmutable y aislamiento de settings; los sync directos sí exponen la clave real |

## 3. Evaluación de CHATSY CREDENTIAL BROKER

### 3.1 Qué ya existe y qué no debe confundirse con un broker aprobado

Hay una base real que hace viable el broker como proyecto futuro:

- listener interno dedicado en `127.0.0.1` con puerto efímero y `::1` cuando el
  sistema lo admite (`ApiGatewayService.ts:493-510`, `server.ts:90-105`), sin
  activar el gateway público;
- resolución de proveedor/modelo por `providerId:modelId` en main
  (`gatewayRequest.ts:147-178`, `utils/models.ts:119-171`);
- `createScopedCredential` con credenciales en memoria, `setModel` y `dispose`
  (`ApiGatewayService.ts:459-477`);
- adaptadores de protocolo OpenAI Chat/Responses, Anthropic Messages y Gemini,
  usados por el runtime de agentes;
- inyección por lanzamiento, sin escribir la config del usuario, para varios
  bindings (`launchBinding.ts:193-306`).

Eso no equivale a cumplir los diez requisitos de 024-N. La Tabla 2 separa la
base aprovechable de las brechas que un broker real tendría que cerrar.

| Requisito | Base existente | Brecha obligatoria antes de llamarlo broker |
|---|---|---|
| 1. Loopback controlado por main | Listener interno dedicado, puerto 0, fuera del gateway público | Debe existir una **superficie de broker separada** o un tipo de listener inmutable; no reutilizar el gateway público (que admite peticiones de modelo locales sin credencial cuando está activo) ni mezclar sus tokens. Sólo rutas de inferencia necesarias, no MCP/Knowledge/Remote/docs |
| 2. Tokens efímeros, revocables, con scope de sesión/proveedor/modelo/operaciones | `createScopedCredential` devuelve un UUID en memoria y `dispose`; `authorizeCredentialScope` exige POST + path exacto + `body.model` | Sin TTL ni rotación; sin proveedor/origen congelado en el claim; `setModel` muta el alcance en caliente; sin operaciones de negocio ni cuota; los tokens `cs-agent-…` (HMAC por sesión) y la clave interna maestra se aceptan en la misma superficie (`ApiGatewayService.ts:513-522,674-683`) |
| 3. Upstream elegido sólo por main | El modelo resuelto en main define proveedor y endpoint | El resolver lee proveedor/modelo vivos en cada petición; el scope no fija el origen. Debe haber un claim inmutable de proveedor/modelo/origen y el body no puede aportar URL, cabeceras de autenticación, proxy ni opciones de proveedor que cambien el destino |
| 4. Credencial resuelta sólo dentro del broker | La clave se usa en main al despachar el stream; no se devuelve por la ruta | Debe seguir libre de logs, errores, trazas y renderer; el bearer del CLI no puede reenviarse al upstream. Es la parte más reutilizable |
| 5. SSRF, redirects, proxies, DNS rebinding, replay y abuso | Hay adaptadores y algunas defensas de gateway/local AI | El transporte general de proveedores usa `customFetch`, que sigue hasta **20 redirecciones** y sólo elimina una lista de cabeceras sensibles; el proxy depende de la sesión Electron/PAC/SOCKS y no hay pinning DNS universal (`customFetch.ts:31-33,101-199`). No hay cuota por lease en chat/completions. Un bearer es reutilizable mientras viva; no se puede prometer anti-replay absoluto sin cambiar el protocolo del CLI |
| 6. Revocación al bloquear Vault, cerrar sesión o terminar la app | `dispose` y parada del listener | No hay `credentialVault.onChange` en el gateway; `onStop` no vacía `scopedCredentials`; no hay hook de logout; `setModel` no reautoriza. Debe existir un registro de leases con TTL, revocación total y aborto de streams en vuelo |
| 7. Compatibilidad con Codex, Claude Code y otros | Adaptadores y `launchBinding` para varios presets; ya se exige versión mínima de Claude (`LocalClaudeConnection.ts:239-277`) | La sesión interactiva de Claude conserva `settingSources: ['user','project','local']`; el binding limpia sólo cuatro selectores (`launchBinding.ts:34-40,208-225`). Un proyecto malicioso, env heredado o un selector nuevo puede vencer la configuración por lanzamiento. Cada CLI debe pasar una prueba nativa de precedencia; `GATEWAY_CAPABLE_CLI_TOOLS` (12 herramientas) es una lista de capacidad de producto, no una certificación de seguridad |
| 8. Portabilidad sin administrador ni servicio permanente | Node/Electron ya levanta TCP loopback; puente sin instalar servicio | TCP loopback es portable; hay que cuidar IPv4/IPv6, puertos efímeros, bloqueo de otro usuario local, archivos temporales owner-only y no usar `NODE_TLS_REJECT_UNAUTHORIZED=0`. La superficie de ataque y las pruebas crecen por cada SO |
| 9. Migración segura | Existen adaptadores que saben retirar sus propias entradas gestionadas | El migrador debe ser main-owned, atómico, idempotente y no usar el redactor como borrado. Las claves ya escritas en configs, backups o historial no pueden darse por recuperadas: hay que rotarlas y avisar |
| 10. Fail-closed para CLI incompatibles | Hay mensajes de error y límites de versión | Debe existir una allowlist de perfiles de CLI **certificados** (no el conjunto comercial `GATEWAY_CAPABLE_CLI_TOOLS`); si falta binding, versión o prueba de precedencia, el CLI sólo puede usar autenticación nativa. Nunca un fallback a clave real |

### 3.2 Seguridad, complejidad y coste

Un broker bien construido reduciría drásticamente la exposición de las claves
del Vault: el CLI sólo tendría un bearer de vida corta y alcance acotado; el
origen y la clave real quedarían en main. Eso es una mejora real frente a la
hidratación actual. Pero su garantía depende de propiedades que hoy no existen:
TTL, revocación en eventos del Vault/sesión, cuotas por lease, un transporte
upstream distinto del `customFetch` general y aislamiento de precedencia por
CLI.

El modelo de amenazas de [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md#L21-L27)
ya excluye malware con control de la sesión desbloqueada. Dentro de ese mismo
límite, el bearer del broker es robable por el propio proceso hijo o por otro
proceso del mismo usuario; **no se puede vender como un límite contra malware
local**. Su función sería contener el daño a las operaciones/modelo del lease y
evitar que el atacante obtenga la clave real del proveedor. Esa contención es
valiosa, pero exige asumir y documentar el riesgo residual del bearer.

Complejidad: alta. El broker tendría que mantener un ciclo de vida nuevo
(leases, revocación, auditoría), un proxy de protocolos con adaptadores que
cambian con cada CLI y un transporte de red propio. La reutilización de
`ApiGatewayService` es parcial: extender sin separar superficies arrastraría
tokens de otros consumidores y responsabilidades de MCP/Remote/Knowledge.
Mantener dos modos de transporte (general y broker) duplica pruebas de
regresión; mover el gateway completo a transporte endurecido puede afectar
funciones ya aprobadas. El presupuesto $0 no hace barato el coste de ingeniería
y de mantenimiento continuo.

### 3.3 Compatibilidad

El broker conserva la propuesta de valor de “usar modelos de CHATSY desde un
CLI”. Los adaptadores existentes cubren dialectos OpenAI/Anthropic/Gemini, y
Codex/Claude son los candidatos naturales porque ya tienen bindings por
lanzamiento. Pero una compatibilidad de producto no es una garantía de
seguridad: la precedencia real de archivos de proyecto, variables heredadas y
selectores de proveedor debe probarse contra el binario nativo de cada versión.
Si un CLI no permite forzar un endpoint y un token por encima de toda su
configuración no confiable, no es apto para el broker y sólo puede usar
autenticación nativa.

## 4. Evaluación de la alternativa B: autenticación nativa independiente

### 4.1 Principio y límites

En B, CHATSY STUDIO no posee ni transporta la credencial que usa el CLI. Cada
CLI obtiene y conserva su propia autenticación (login del proveedor, OAuth,
API key introducida en el CLI, llavero del SO o archivo que el propio CLI
gestione). CHATSY sólo puede:

- instalar/actualizar el binario y abrir su terminal o interfaz nativa;
- consultar el estado de autenticación mediante el camino de solo lectura del
  CLI o del adaptador de autenticación nativo;
- pedir al CLI que ejecute su propio flujo de login;
- mostrar errores y ayuda, sin leer sus secretos.

La ruta `ai.local_agents.authenticate` /
`LocalAgentAuthService.authenticate` ya existe para varios runtimes y el CLI
puede conservar su login; `LOGIN_CAPABLE_CLI_TOOLS` es sólo el conjunto
histórico de ocho entradas de la pantalla anterior, no la lista completa de
métodos nativos. No todos los CLIs declaran login: Hermes, OpenClaw y DSH, por
ejemplo, no tienen hoy un `authenticate` nativo en su descriptor; Junie y
Factory usan API key nativa. Para ésos, B significa **autenticación gestionada
por el usuario fuera de CHATSY o terminal manual**, no inyección encubierta.

**B protege las credenciales almacenadas en CHATSY Vault.** No vuelve seguro un
repositorio malicioso para las credenciales propias del CLI: un
`.claude/settings.json` de proyecto puede redirigir el login nativo de Claude
si el usuario abre ese proyecto (024M-02). La diferencia decisiva es que en B
un renderer comprometido no puede obtener del Vault una credencial que CHATSY
no le entrega. La amenaza de configuraciones de proyecto debe describirse al
usuario y probarse contra el CLI; no se resuelve con redacción de secretos de
Chatsy.

### 4.2 Seguridad

- **Elimina el activo de la frontera:** no hay clave del Vault que redactar,
  hidratar, exportar ni redirigir en una config de CLI.
- **Elimina la superficie de red:** ningún listener nuevo, ningún bearer de
  broker, ningún proxy de protocolos ni tabla de leases.
- **Reduce el código sensible:** los parses de JSONC/YAML/TOML/dotenv, la
  normalización de orígenes y las pruebas de binding dejan de ser parte de la
  ruta de despliegue.
- **No elimina el riesgo del CLI:** éste sigue confiando en su propio almacén y
  en su política de settings. Hay que retirar la capacidad de CHATSY de leer o
  escribir sus credenciales nativas y de inyectarle modelos/claves de CHATSY.

### 4.3 Complejidad, compatibilidad, portabilidad y mantenimiento

- **Complejidad:** baja frente al broker; es sobre todo retirar superficies y
  migrar estado, no añadir un servicio. Un adaptador nativo nuevo sigue el
  mecanismo existente de `LocalAgentAuthService`; si no existe, se muestra no
  disponible.
- **Compatibilidad:** excelente con los flujos nativos del CLI; se pierde la
  aplicación automática de proveedor/modelo de CHATSY, el gateway de modelos y
  la sincronización de proveedores en OpenClaw/DSH. Es una reducción de
  producto visible, no un detalle.
- **Portabilidad:** máxima: no hay listeners ni permisos de firewall; el login
  lo gestiona el CLI en cada SO. La instalación/lanzamiento existentes se
  mantienen.
- **Mantenimiento:** mucho menor. Los cambios de autenticación de cada CLI los
  absorbe el propio CLI; CHATSY no tiene que perseguir protocolos, endpoints,
  versiones o precedencias para custodiar secretos.

## 5. Comparación y decisión

| Dimensión | A — Broker | B — Autenticación nativa independiente |
|---|---|---|
| Seguridad de las claves del Vault | Alta si se implementan todos los controles; el bearer sigue siendo reutilizable durante su vida | Máxima por eliminación: la clave del Vault nunca entra en CODE CLI |
| Superficie nueva | Listener, auth, leases, proxy de protocolos, transporte upstream, cuotas | Ninguna superficie de red nueva |
| Compatibilidad funcional | Conserva modelos Cherry en CLIs, con matriz de protocolos y precedencia por versión | Se pierde la inyección de modelos/proveedores de CHATSY; queda el login nativo del CLI |
| Compatibilidad con Codex/Claude | Prometedora: ya hay bindings y adaptadores; requiere certificación nativa por versión | Sus flujos propios de login/API key funcionan; CHATSY sólo lanza y observa estado |
| Portabilidad | Buena en loopback, pero más casos por SO y más pruebas | La mejor; sin red ni servicio |
| Mantenimiento | Alto y permanente: protocolos de CLIs, transporte, tokens y seguridad | Bajo: desaparece la mayor parte del código de credenciales CLI |
| Coste | Ingeniería y riesgo considerables; $0 de infraestructura no implica $0 de mantenimiento | Mínimo; se puede priorizar con los adaptadores nativos ya existentes |
| Fail-closed | Necesita allowlist de perfiles certificados y pruebas de precedencia | Natural: si un CLI no tiene autenticación nativa/observable, se muestra no disponible; no se inventa una clave |

**La solución mínima segura es B.** A sólo sería razonable si el producto
declara como requisito imprescindible la inyección de modelos Cherry en CLIs
externos. En ese caso no debe implementarse el broker actual tal cual: debería
abrirse una misión aparte con el paquete de condiciones del Anexo A. Para 024-N
la decisión es retirar la frontera de credenciales gestionadas, no construir
otra alrededor.

## 6. Reglas normativas que se derivan del dictamen

1. **Ningún secreto del Vault sale de main hacia un CLI**. Tampoco una
   referencia opaca, un token de gateway persistente, una copia redactada que
   luego pueda hidratarse ni un archivo de configuración gestionado que lo
   contenga.
2. **Desaparece la hidratación y la redacción de secretos CLI** como mecanismo
   de producto. No se admiten parches incrementales sobre
   `configSecrets.ts`/`effectiveDestinations.ts`.
3. **Desaparece la inyección de proveedor/modelo de CHATSY en CLIs externos**:
   no `code_cli.apply_model_config`, no proveedor sintético `cherry:api-gateway`,
   no `createScopedCredential` para un CLI externo, no proveedor/modelo
   inyectado por el runtime de agentes en una sesión de un CLI.
4. **Desaparecen los sincronizadores que copian claves reales**: el sync directo
   de OpenClaw y DSH, y todo “aplicar modelo” que escriba `apiKey` real en una
   config de CLI.
5. **Se conserva el gateway existente para sus consumidores que no son CODE
   CLI** (por ejemplo, el runtime interno y la API pública), sin ampliar su
   superficie ni usar su API key como credencial de un CLI. No se modifica
   Trusted Device, TASTE ENGINE ni Native Updater.
6. **La autenticación nativa es la única vía de modelo gestionado en un CLI**:
   `LocalAgentAuthService.authenticate`, logins nativos y estado de solo
   lectura. Un CLI sin método nativo declarado falla cerrado y no recibe una
   credencial de CHATSY.
7. **Toda migración de configuraciones es main-owned y conservadora**: no se
   muestra ni se exporta la clave; no se hacen copias en claro; se eliminan sólo
   entradas identificables como gestionadas por CHATSY; lo ambiguo se marca para
   revisión/rotación. Las claves ya exportadas se consideran expuestas y deben
   rotarse en el proveedor.

El paquete de tareas, archivos y pruebas de aceptación está en
[PAQUETE_IMPLEMENTACION_MISSION_024N_EXTRA.md](PAQUETE_IMPLEMENTACION_MISSION_024N_EXTRA.md).
**Ninguna tarea de implementación está autorizada por este documento hasta que
EXTRA convierta los casos B-* en pruebas rojas y el propietario apruebe ese
contrato.**

## Anexo A — Condiciones si en el futuro se propone un broker acotado

No forma parte de la implementación autorizada. Se conserva para impedir que
una propuesta futura reutilice el gateway actual sin cerrar sus brechas. Un
broker así debería ser opt-in, con allowlist de perfiles certificados y
autenticación nativa como fallback; nunca reemplazaría por sí solo la retirada
de la hidratación. Debería demostrar, como mínimo:

- listener y superficie de broker **separados** de la API pública y del
  gateway de agentes; loopback efímero, sin LAN, sin rutas MCP/Knowledge/docs y
  sin peticiones de modelo sin autenticar;
- namespace de token distinto (`csb-…` o equivalente) emitido por CSPRNG, con
  hash en memoria y comparación en tiempo constante; tokens `cs-internal`,
  `cs-agent`, API key pública y claves del Vault nunca aceptados por el broker;
- claim inmutable e inspeccionable de sesión, CLI/perfil, proveedor, modelo
  canónico, conjunto de orígenes y operaciones; sin `setModel` sobre un token
  vivo; cambio de modelo = revocar y emitir otro;
- TTL duro, límites por lease (concurrencia, bytes, tiempo, número de
  peticiones), revocación y aborto de streams en vuelo al terminar el proceso,
  sesión, Vault bloqueado, logout o app; tokens muertos no resucitan tras
  desbloquear o reiniciar el servicio;
- transporte upstream propio: allowlist de orígenes canónicos, bloqueo de
  SSRF/metadatos, pinning DNS con todas las direcciones validadas, TLS estricto,
  sin proxies heredados y sin seguir redirecciones; ninguna cabecera de
  autenticación del CLI se reenvía; credenciales reales sólo en el salto main →
  upstream;
- prueba nativa de que el endpoint/token del broker no puede ser sobrescrito
  por settings de proyecto, archivos de usuario, variables heredadas, flags ni
  selectores de proveedor del CLI; si no puede demostrarse, ese CLI no pasa la
  allowlist;
- compatibilidad de protocolos con los binarios soportados (streaming,
  tool-calling, count_tokens, imágenes, razonamiento, caché, cancelación) y
  fallo cerrado sin recurso a claves reales;
- límite de confianza explícito: el bearer es robable por el propio proceso
  hijo o malware del mismo usuario; no se afirma resistencia a ese atacante.

Las pruebas adversariales futuras mínimas para un broker están enumeradas como
`A-01` a `A-15` en el anexo del paquete de implementación.
