# DICTAMEN Q1 — MISIÓN 024-Q10

## Auditoría independiente del CHATSY Credential Broker (024-Q9)

| Campo | Valor |
|---|---|
| Base Q0 aprobada | `eb41d0bf0f74b8ea3b622a4be3601fe1612c9b49` |
| Implementación Q1 auditada | `7c1e5dd1d093411440ad54b37d45511ae42e7e68` |
| Rama / worktree | `mission024q-diesel-credential-broker` / `C:\Azuara\Chatsy Studio-mission022` |
| **Dictamen** | **REJECTED** |

## 1. Resumen

Las pruebas contractuales Q0 y las 109 regresiones obligatorias pasan, salvo
una omitida por EPERM. Sin embargo, **las pruebas verdes no demuestran la
implementación productiva**: el fetch endurecido no está conectado a ninguna
ruta, la migración nunca se invoca, los secretos legacy pueden cruzar IPC sin
redacción y varias garantías de lease sólo existen en pruebas unitarias.
No se aprueba Q1 ni se autoriza G2/G5.

## 2. Pruebas ejecutadas por DIESEL (secuenciales, `--maxWorkers=1`)

| Suite | Total | Passed | Failed | Skipped | Resultado |
|---|---:|---:|---:|---:|---|
| Gate Q0 unificado: Q0 contract + pilots + G0 migration | 34 | 33 | 0 | 1 | PASS ejecutable; symlink B-08 **NOT TESTED** |
| 109 regresiones: PdfTranslationService + ApiGatewayService + auth | 109 | 109 | 0 | 0 | PASS (39 + 47 + 23) |
| `OAuthRuntimeService.test.ts` | 27 | 27 | 0 | 0 | PASS |
| AiStreamManager ×3 + pipeStreamLoop + cherryCloudIsolation | 236 | 235 | 0 | 1 | PASS; 1 omitida en cherryCloudIsolation |
| **Extra:** `launchBinding.test.ts` | 16 | 6 | 10 | 0 | 4 fallos reales de perfiles no certificados; 6 por mocks antiguos |
| **Extra, no gate:** cinco archivos G0 originales | 34 | 14 | 19 | 1 | 19 fallos; mayoría expectativas opción B superadas, pero B-03 es material |

- **B-08 symlink — NOT TESTED:** `fs.symlinkSync` devuelve `EPERM` en este
  Windows sin privilegio; no hay distro WSL instalada ni Docker disponible.
  La implementación sí tiene una comprobación `lstat.isSymbolicLink()`
  (`retireManagedCliCredentials.ts:569-572`), pero no fue ejecutada en un
  entorno compatible. Queda como cobertura no validada, no como PASS.
- **No ejecutados por DIESEL:** oxlint, oxfmt y typecheck completos (el
  informe MAGNA los declara; no son necesarios para este veredicto).
- **Cambio de fixtures Q0:** el diff de `q0BrokerContract.test.ts` sólo añade
  spies de `providerService.getByProviderId` y `modelService.list` dentro de
  `runWithControlledSse` (datos externos), con restauración en `finally`.
  **No cambia ninguna aserción, expectativa ni el contrato.** No debilita las
  pruebas aprobadas. Sí expone que A-05 pasa con `canonicalOrigin` de lease
  `https://api.deepseek.com` mientras el upstream simulado es loopback: el
  origen congelado no se comprueba en la ruta productiva (hallazgo F3).

## 3. Hallazgos

### F1 — CRÍTICA — `read_config` devuelve secretos sin redactar

`src/main/ipc/handlers/codeCli.ts:10-17` eliminó `redactCliConfigReadFiles` y
`hydrateCliConfigWriteFiles` y ahora devuelve directamente
`CodeCliService.readConfigFiles(input.targets)` y pasa `input.files` crudos a
`writeConfigFiles`. Las rutas IPC y sus schemas siguen activos.

**Evidencia:** la prueba G0 `[B-03] never returns the sentinel or an opaque
CLI reference over read_config` falla: `read_config` se resuelve con el
centinela, sin redacción. `[B-03] never writes ... raw write_config` también
falla y alcanza `writeConfigFiles`.

**Impacto:** una configuración CLI escrita por versiones anteriores (que la
migración nunca limpia, F4) puede devolver al renderer la credencial real que
se pretendía retirar. También quedan expuestas claves nativas del usuario.
Viola el requisito de que ninguna credencial real llegue a respuestas IPC.

**Corrección mínima:** no eliminar la redacción; restaurar en main una
redacción segura para `read_config` y rechazo de secretos para `write_config`,
o retirar/fallar cerradas ambas rutas IPC. Añadir prueba de dispatch real que
compruebe que el centinela nunca aparece en la respuesta.

### F2 — CRÍTICA — `cliBrokerFetch` no está integrado en ninguna ruta productiva

`src/main/features/apiGateway/cliBrokerFetch.ts:82-128` sólo se importa desde
el helper de pruebas Q0. No hay ningún import productivo (`git grep
cliBrokerFetch` sólo devuelve su definición, tests/helpers y tests). Las
Las rutas reales siguen llamando a `processMessage` → `AiStreamManager.streamPrompt`
(`proxyStream.ts:222-226`); los proveedores cloud usan el `customFetch`
general, que sigue redirecciones hasta 20 y usa el proxy de sesión de Electron
(`src/main/ai/utils/customFetch.ts:31,101-141,158-171`).

**Impacto:** en producción no se aplican `maxRedirects: 0`, allowlist de
cabeceras, scrub de `csb-`, bloqueo de proxy heredado, pinning DNS ni bloqueo
de origen congelado. A-08/A-09/A-10/A-12 sólo prueban el wrapper llamado
directamente por la prueba; es una defensa aislada sin integración efectiva.
Esto incumple expresamente el punto 8 de la misión.

**Corrección mínima:** inyectar `cliBrokerFetch` (con `canonicalOrigin`,
timeouts y política de red del lease) en la creación del proveedor usado por
las rutas `cli`; no aplicar el wrapper sólo en tests. Añadir prueba de ruta
real con upstream loopback que demuestre redirección/proxy/scrub.

### F3 — ALTA — El claim del lease no gobierna origen, proveedor ni endpoint en la petición

`middleware/auth.ts:73-78` valida sólo `allowedPaths` y `modelAddress`.
`ApiGatewayService.acquireCliLeaseBudget` (`ApiGatewayService.ts:645-659`)
no envía `providerEnabled`, `modelEnabled` ni `currentCanonicalOrigin`.
`cliLeaseRegistry.ts:316-325` sólo comprueba esos campos si el llamador los
entrega; nunca se comparan en main el `canonicalOrigin`, `providerId`,
`uniqueModelId` o `endpointType` congelados al emitir. `canonicalOrigin` sólo
se usa en `cliBrokerFetch`, que no está conectado.

**Impacto:** si el endpoint del proveedor cambia durante la vigencia, las
peticiones del lease activo usan el origen nuevo; no se revoca ni se falla
cerrado. Las garantías A-03/A-07 están sólo en pruebas unitarias del registro.

**Corrección mínima:** resolver el destino actual en main en cada petición y
comparar todos los campos inmutables con el claim antes de adquirir cupo;
revocar/emitir 403 ante deriva, y probar a través del servicio/ruta real.

### F4 — ALTA — La migración legacy nunca se ejecuta en producción

`retireManagedCliCredentials()` está definida en
`src/main/services/cliHost/retireManagedCliCredentials.ts:546` y reexportada en
`cliHost/index.ts:4`, pero no hay ninguna llamada en `src/main` fuera de
pruebas. `assertCliCredentialMigrationNotInProgress()` sólo lee el flag global
que nunca se activa en producción.

**Impacto:** el entregable de migración no retira archivos ni preferencias
legadas, no avisa de rotación y deja los secretos expuestos por F1. Las seis
pruebas de migración pasan sólo porque invocan directamente la función.

**Corrección mínima:** programar la migración desde el arranque de main antes
de habilitar lanzamientos CLI (o el punto de ciclo de vida equivalente),
esperar su finalización y cubrir el disparo productivo con un test de
inicialización. Mantener la barrera de concurrencia existente.

### F5 — ALTA — Los paths del lease no son los del perfil certificado; Claude pierde `count_tokens`

`certifiedCliBrokerProfiles.ts:22-29` declara para Claude
`/v1/messages` y `/v1/messages/count_tokens`, y para Codex sólo
`/v1/responses`. En cambio `launchBinding.ts:33,302` siempre asigna
`GATEWAY_PATHS` (`chat`, `responses`, `messages`) y omite `count_tokens`.

**Impacto:** Claude Code recibe 403 en su endpoint de conteo de tokens
contratado; ambos perfiles reciben permiso sobre protocolos que no son los
suyos. Incumple allowlist de perfil y fidelidad A-12.

**Corrección mínima:** emitir `allowedPaths` desde el perfil certificado (más
el path específico de Grok sólo si ese perfil se certifica), validar la
coherencia en `issueCliLease` y probar los límites de ruta con un lease real.

### F6 — ALTA — La terminación del hijo no está conectada al lanzamiento productivo

El registro sólo escucha `child.once('exit', ...)` si recibe `childProcess`
(`cliLeaseRegistry.ts:242-253`). El único llamador productivo de
`issueCliLease` es `launchBinding.ts:307-322`, que no pasa `childProcess` ni
recibe el handle del proceso. La prueba A-05.4 lo inyecta directamente.

**Impacto:** un hijo gestionado real no revoca automáticamente su lease al
morir; queda válido hasta `dispose` o hasta el tope de 8 h. A-05.4 no está
integrado en el ciclo de vida del CLI.

**Corrección mínima:** asociar el lease al handle real después de crear el
proceso (o al hook de salida del runtime que lo supervise) y probar la
terminación del hijo a través del lanzador real.

### F7 — ALTA — Regresión funcional de bindings previamente soportados

`assertCertifiedBrokerCliProfile(cliTool)` en `launchBinding.ts:301` sólo
admite Claude y Codex, mientras la UI sigue ofreciendo la tarjeta gateway para
los 12 miembros de `GATEWAY_CAPABLE_CLI_TOOLS`
(`useManagedLocalAgentDetails.ts:50`). La suite existente
`launchBinding.test.ts` da **4 fallos productivos**: Pi (2 pruebas), OpenCode
y Cline son rechazados con `CLI tool "..." is not certified`. Otros 6 fallos
son mocks de prueba que aún esperan `createScopedCredential`.

Además, los consumidores externos restantes siguen usando la credencial
scoped antigua: `acpLaunch.ts:53`, `OpenClawService.ts:1219` y
`DeepSeekHarnessService.ts:262`; sólo el binding Claude/Codex usa el broker
nuevo.

**Impacto:** se pierde integración previamente funcional y no se cumple la
preservación exigida. Si sólo dos pilotos están autorizados, la opción gateway
debe ocultarse para los no certificados y ofrecerse autenticación nativa; no
puede seguir anunciándose y fallar al lanzar.

**Corrección mínima:** certificar/migrar los perfiles legítimos existentes o
restringir la UI al allowlist certificado con fallback nativo explícito.
Completar la migración de los consumidores scoped restantes al lease seguro.

### F8 — MEDIA — Límites y ciclo de vida del lease incompletos

- `maxResponseBytes` se guarda pero nunca se comprueba: el servicio llama
  `slot.release()` sin bytes (`ApiGatewayService.ts:659`); el registro sólo
  acumula `responseBytesUsed` (`cliLeaseRegistry.ts:376-381`). Una respuesta
  puede superar ampliamente el cupo.
- El TTL sólo se evalúa cuando alguien llama `verify`/`getStatus`/`refreshExpiry`
  (`cliLeaseRegistry.ts:283-293,311,425`); no hay temporizador que aborte un
  stream activo al llegar a `expiresAt`.
- `issueCliLease` comprueba el Vault antes de un `await ensureCliListener()`
  (`ApiGatewayService.ts:621-625`); un bloqueo del Vault o un `_doStop`
  concurrente puede ocurrir durante ese await y el `issue` posterior crea un
  lease ya no revocado (o reinicia el listener tras stop).

**Corrección mínima:** contabilizar bytes reales y cortar al superar el cupo,
programar expiración activa con aborto, y serializar/revalidar emisión frente
a lock/stop. Añadir pruebas con reloj controlado, stream largo y carreras.

## 4. Independencia Cherry y deuda pendiente

No hay imports ni llamadas nuevas a `CherryCloudService`, `CherryCloudStatus`,
CherryIN ni Cherry Flash en el diff productivo. `cherryCloudIsolation` pasa
8/9 (1 omitida por salida compilada). Se mantiene la deuda técnica obligatoria
PRE-v1.0.0 y `CHATSY UPSTREAM GUARD`; no es causa de este veredicto.

## 5. Evidencia y sello

- `Q1_MISSION_024Q9_MAGNA_REPORT.md` SHA-256:
  `981f070e0c3a9e5b339a03663d387ac07a88dbc4c116bc72c6e7e0f158a3b483`
- `Q1_MISSION_024Q9_TEST_LOG.txt` SHA-256:
  `e864351ad35b651acf7578a9f622b2b0f0d70622ee47999f9d899288ab61de45`
- `cliBrokerFetch.ts` SHA-256:
  `7810e963007f4dc1fd6db5e3187bfba254a7ad1a374afe771b9bcfbd9cad48dc`
- `cliLeaseRegistry.ts` SHA-256:
  `65fddf2813b00ace218de351aeeb3609ef490dee5fa4a0a446f385057889490e`
- `retireManagedCliCredentials.ts` SHA-256:
  `01e09a569c76d6189fad7327e232f12813cf91bba94ee35fac0b28bc9f7ac3a2`
- `codeCli.ts` SHA-256:
  `8725dd5bfab9cd360a3fe08c47a6aa57c5d5f0c91530423938a3ff5652490524`
- `git diff --check eb41d0bf…7c1e5dd1…` = 0; no se modificó código
  productivo durante esta auditoría.
- La prueba con el binario nativo real de Claude sigue siendo condición
  obligatoria de salida de G2 y G5; no se declara cumplida.

**Q1: REJECTED.** Q0 verdes no equivalen a implementación segura mientras F1–F7
sigan abiertos.
