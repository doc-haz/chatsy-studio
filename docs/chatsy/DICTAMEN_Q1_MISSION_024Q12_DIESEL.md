# DICTAMEN Q1 — MISIÓN 024-Q12

## Auditoría independiente de la remediación 024-Q11

| Campo | Valor |
|---|---|
| Base de auditoría | `640ec61806b2f1c18d38ea45d501fbe3db83e84e` |
| Implementación auditada | `1f0292d9bd71880d7507512091033ec8255908de` |
| Implementación Q1 previa | `7c1e5dd1d093411440ad54b37d45511ae42e7e68` |
| Rama / worktree | `mission024q-diesel-credential-broker` / `C:\Azuara\Chatsy Studio-mission022` |
| **Dictamen** | **REJECTED** |

## 1. Resumen

La remediación Q11 conecta realmente el broker al gateway, añade revalidación
en vivo, TTL activo, límite de respuesta y la migración al ciclo de vida. Sin
embargo, **no cierra la auditoría**: quedan un bypass crítico de credenciales
reales en las rutas legacy, fugas concretas en la redacción IPC, regresiones
del transporte de proveedores, manejo fail-open de la migración y del spawn, y
una fuga de cupos ante errores de stream. No se autoriza Q1 ni G2/G5/G7.

## 2. Integridad y modificaciones de contrato

- `HEAD` = `1f0292d9…`, rama correcta, worktree limpio. `640ec618…` y
  `7c1e5dd1…` son ancestros.
- `git diff --check 640ec618…1f0292d9…` = 0. El commit Q11 modifica 25 archivos
  (23 de código/pruebas y 2 documentos); no modifiqué código productivo.
- SHA-256 verificados:
  - dictamen Q10 real `eb83555bb513721650cd628130c74231bfec42fbef46ffbb9bcb3716b5783d7b`
    (la variante `…fbff…` del mensaje entrante era una discrepancia de
    transcripción; el archivo real coincide con el reportado por Q11);
  - `Q1_MISSION_024Q11_MAGNA_REPORT.md`:
    `aee939a41d2286e77d175f2fbfb5056655a0bbcdd59511a39b6848308f4928ff`;
  - `Q1_MISSION_024Q11_TEST_LOG.txt`:
    `d63edd4c60f27df7f02a39dab1bb4283da62408544c1767d533c36ee0c0c97d3`;
  - `q1ProductionRemediation.test.ts`:
    `395cf2898c5589fe6f8c92d7dfbb2745ea4d595b89d42bd6d5f1e5c016358161`;
  - `cliConfigRedaction.ts`:
    `fc2e0b014f879754054755c9de66ed6827499e35eedf56765c1c0e770d76e4e4`;
  - `cliBrokerTransportContext.ts`:
    `d14512df3198512788d73413902ace045c13a5cc79c4087cd5ac089fd9071f91`.
- **Fixtures Q0:** el diff añade mocks de `providerService.getByProviderId` /
  `modelService.list` en A-01/A-04/A-06 y alinea `canonicalOrigin`,
  `providerId`, `uniqueModelId` y `modelAddress` en A-05. **No se eliminó ni
  debilitó ninguna aserción**. Es mantenimiento legítimo de datos externos;
  los huecos que siguen abiertos están fuera de lo que esas aserciones cubren.

## 3. Pruebas ejecutadas

| Suite | Total | Passed | Failed | Skipped | Notas |
|---|---:|---:|---:|---:|---|
| Gate Q0 + Q11 (`q0BrokerContract`, `q0CliBrokerPilots`, G0 migration, `q1ProductionRemediation`) | 43 | 42 | 0 | 1 | `--maxWorkers=1`; B-08 symlink omitida por EPERM |
| 109 regresiones obligatorias | 109 | 109 | 0 | 0 | PdfTranslationService 39, ApiGatewayService 47, auth 23 |
| `OAuthRuntimeService.test.ts` | 27 | 27 | 0 | 0 | secuencial |
| AiStreamManager ×3 + pipeStreamLoop + cherryCloudIsolation | 236 | 235 | 0 | 1 | omitida: salida compilada de cherryCloudIsolation |
| Extra `launchBinding.test.ts` | 16 | 6 | 10 | 0 | 4 regresiones reales; 6 mocks obsoletos |
| Extra G0 B-03 (`-t B-03`) | 9 | 0 | 3 | 6 | dos fallos por forma antigua de error; uno material |

**Sondas adversarias independientes** (archivos temporales no versionados,
ejecutados con `--config docs/chatsy/evidence/024m/vitest.evidence.config.ts`,
`--maxWorkers=1`, y retirados después): **4/4 fallaron, reproduciendo cuatro
bypasses** detallados en R01 y R08. No modifiqué las pruebas del repositorio.

**B-08 symlink — NOT TESTED:** `fs.symlinkSync` lanza `EPERM` en este Windows;
no hay WSL instalada ni Docker. No cambié privilegios del host. Sigue
pendiente la ejecución en un entorno compatible; no la cuento como PASS.

## 4. Matriz R01–R08

| ID | Estado verificado | Severidad residual | Ruta productiva / evidencia | Pruebas | Bypass o carencia / remediación mínima |
|---|---|---|---|---|---|
| **R01** | **NO CERRADO** | **ALTA** | `codeCli.ts:10-17` → `redactCliConfigFilesForRenderer` / `assertNoSecretsForCliConfigWrite` → `cliConfigRedaction.ts` | R01 gate PASS; sondas independientes 3/3 FAIL | Fugas por comentarios JSONC y clave literal `token` (§5.1). Redactar comentarios; clasificar claves sensibles recursivamente; cubrir formatos ambiguos |
| **R02** | **NO CERRADO** (parcial) | **ALTA** | rutas → `runWithCliBrokerTransport` → `provider/config.ts:520-568` → `cliBrokerFetch`; respaldo `customFetch.ts:161-182` | R02 gate PASS, pero sólo invoca `customFetch` directo; ruta con `AiStreamManager` real no probada | Al asignar `providerSettings.fetch` pisa wrappers específicos de proveedor (§5.2). Componer, no sobrescribir; probar por ruta y proveedor |
| **R03** | **CERRADO** | Baja (sólo certificación posterior) | `ApiGatewayService.ts:671-757` resuelve estado vivo; `registry.verify` compara; `config.ts:520-545` revalida proveedor/endpoint/origen | R03 gate PASS: deriva de origen y proveedor deshabilitado → 403, signal abortado, revocación | No encontré bypass en el alcance revisado. Mantener pruebas con proveedor/modelo modificados antes y durante peticiones |
| **R04** | **NO CERRADO** (parcial) | **ALTA** | `CodeCliService.ts:83-95,539-540`; barrera en `localAgentCli.ts:69` | R04 gate PASS; G0 migration 6 PASS / 1 omitida | El error de migración se captura y se traga; el lanzamiento continúa (§5.3). Re-lanzar/fallar cerrado; cubrir rutas no-CodeCliService |
| **R05** | **CERRADO** | Baja (certificación real G2/G5 pendiente) | `launchBinding.ts:304-305` usa `profile.allowedPaths`; perfiles Claude/Codex en `certifiedCliBrokerProfiles.ts` | R05 y Q0 A-11/A-12/A-14 PASS | Allowlist correcta (`count_tokens` incluido sólo para Claude). `nativeBinaryVerified:false` es obligación posterior, no defecto Q1 |
| **R06** | **NO CERRADO** (parcial) | **ALTA** | `LocalClaudeConnection.ts:266-283` conecta el spawn de Claude; `cliLeaseRegistry.ts:289-312` escucha sólo `exit` | R06 gate PASS inyectando un hijo directo; no usa el wrapper real | Codex/ACP/OpenClaw/DSH sin handle; error asíncrono de spawn no revoca (§5.4). Añadir `error`/`close`, integrar todos los runtimes y probar a través del lanzador |
| **R07** | **NO CERRADO** | **CRÍTICA** | UI de detalles oculta gateway (`useManagedLocalAgentDetails.ts:50`), pero siguen activos `openclaw.sync_config`, `deepseek_harness.apply_model` directo y `createScopedCredential` en ACP/OpenClaw/DSH | R07 gate PASS (sólo constantes); `launchBinding` 6 PASS/10 FAIL; G0 B-03 3 FAIL | `openclaw.sync_config` y `deepseek_harness.apply_model` escriben claves reales fuera del broker; selector de modelo aún ofrece gateway a no certificados (§5.5). Cerrar/retirar esas vías y migrar consumidores |
| **R08** | **NO CERRADO** (parcial) | **MEDIA** | `cliLeaseRegistry.ts:246,324,415`; `cliRequestContext.ts:50-86`; `ApiGatewayService.ts:625-640,744-757` | R08 gate PASS: límite, timer y carrera; sonda independiente de error de stream FAIL | El cupo `maxConcurrent` no se libera cuando el cuerpo falla por error (§5.6). Liberar en todo camino terminal y probar error/cancelación |

## 5. Hallazgos materiales reproducibles

### 5.1 R01 — la redacción estruturada todavía filtra secretos

`cliConfigRedaction.ts:15-16` no reconoce la clave corriente `token` (sólo
`authToken`/`*_token`), y `cliConfigRedaction.ts:183-193` conserva los
comentarios `//` sin pasarlos por `scrubRawString` al reconstruir un JSONC.
La sonda independiente devolvió, respectivamente:

- `// old key: sk-probe-JSONC-COMMENT-1234567890` **sin alterar** en
  `read_config`;
- `{"gateway":{"auth":{"token":"probeArbitraryTokenValue123456"}}}` **sin
  redactar** en `read_config`;
- el mismo campo `token` arbitrario fue **aceptado** por
  `assertNoSecretsForCliConfigWrite` (no lanzó), de modo que `write_config` lo
  persistiría. `redactObject` (`:107-123`) y `detectSecretInObject` (`:217-238`)
  dependen del mismo clasificador incompleto.

Esto no invalida que los cinco tokens del test R01 se redacten; demuestra que
la frontera no tiene la resistencia declarada a formatos ambiguos. Los probes
usan valores sintéticos y fallaron contra las funciones productivas reales.

### 5.2 R02 — se pierden los wrappers específicos de proveedor

`config.ts:546-560` asigna siempre `config.providerSettings.fetch = cliBrokerFetch`
después de que el builder ya hubiera instalado su transporte específico:
`createLocalAiFetch` en `:513-518` (con grants LAN) y `buildCodexFetch()` en
`:650` (OAuth, cabeceras Codex y coerción de body). La asignación pisa ambos.
El fallback de `customFetch.ts:161-182` no se ejecuta cuando el fetch ya fue
reemplazado. Consecuencias reproducibles por lectura de la ruta: Codex OAuth
pierde la inyección de access token/account/body; LOCAL AI privado pierde sus
grants (queda sin consentimiento explícito) y otros providers con fetch propio
(Azure, etc.) su transporte. El test R02 sólo llama a `customFetch` dentro del
scope: no atraviesa `runWithCliBrokerTransport` desde una ruta ni construye el
`ProviderConfig` real. Debe conservarse la cadena de wrappers del proveedor y
colocar el fetch endurecido debajo de ella; añadir una prueba de ruta real.

### 5.3 R04 — un fallo de migración no detiene el lanzamiento

`CodeCliService.ensureLegacyCredentialsRetired()` (`:83-89`) captura cualquier
error, sólo hace `logger.warn`, pone el memo en `null` y **resuelve**. `run()`
(`:539-540`) espera esa promesa y sigue; `assertCliCredentialMigrationNotInProgress()`
no puede detectar el fallo porque el `finally` de la migración ya puso el flag
en false. El fallo deja credenciales legacy en disco y permite el lanzamiento.
Además, la barrera sólo está en `CodeCliService.run` y `resolveLocalAgentCli`;
OpenClaw/DeepSeek Harness/ACP no la consultan antes de lanzar. La corrección
mínima es propagar el error (fail-closed), no limpiar el memo como éxito y
cubrir esas rutas alternativas.

### 5.4 R06 — procesos no registrados y error de spawn

El handle sólo se conecta en `LocalClaudeConnection.ts:266-283`; el grep
productivo de `attachChildProcess` no encuentra Codex, ACP, OpenClaw ni DeepSeek
Harness. En Claude, `boundSpawn` sólo captura excepciones síncronas y conecta
`once('exit')`; `ManagedClaudeCodeProcess` emite también `error` (`:106-110`).
Probé `spawn('chatsy-definitely-missing-binary-xyz')`: eventos
`error:ENOENT`, `close:-4058:null`, **ningún `exit`**; el listener de exit del
lease no corre. Un fallo ENOENT deja el lease vivo hasta TTL/dispose. Deben
atenderse `error`/`close` y conectar todos los handles; la prueba R06 actual
llama directamente a `binding.attachChildProcess(child)`, no al spawner real.

### 5.5 R07 — bypass legacy de credenciales reales y desalineación UI

- **`openclaw.sync_config` es un bypass material.** El handler
  (`ipc/handlers/openclaw.ts:28-31`) llama `syncConfig(..., viaGateway)`; si
  `viaGateway` es falso/omitido —como en la prueba G0 B-03 que sigue dando
  éxito— `OpenClawService.resolveSyncConfig` obtiene claves reales con
  `providerService.getApiKeys` (`:1657-1683`), las pasa a
  `applyCherryProvider` (`apiKey` en `:1938-1939`) y las escribe con
  `writeValidatedConfig` (`:1841-1851`). No hay lease `csb-`, cuota ni TTL.
- **`deepseek_harness.apply_model` en modo directo** (`ipc/handlers/deepSeekHarness.ts:13-16`)
  llama `applyModel`; la rama directa (`DeepSeekHarnessService.ts:139-143`)
  obtiene `providerService.getApiKeys(...)[0]?.key` (`:500-508`) y la escribe
  con `writeDeepSeekHarnessConfig` (`:466-475`). Misma condición de bypass.
- `acpLaunch.ts:53`, `OpenClawService.ts:1219` y
  `DeepSeekHarnessService.ts:262` siguen usando `createScopedCredential`
  (token scoped antiguo del listener interno), no el lease nuevo.
- La UI de detalles oculta la tarjeta (`useManagedLocalAgentDetails.ts:50`),
  pero `useLocalAgentModelSelection.ts:50-59,83` todavía considera
  `gatewayAtLaunch` para todos los bindings existentes y ofrece modelos gateway
  a CLIs no certificados; el backend los rechazará. Además
  `launchBinding.test.ts` confirma 4 fallos reales de perfiles antes soportados
  (Pi×2, OpenCode, Cline); los otros 6 fallos son mocks que aún esperan
  `createScopedCredential` y deben actualizarse, no son excusa para certificar
  perfiles sin pruebas.

**Corrección mínima:** retirar o hacer fail-closed los modos directos de
`openclaw.sync_config` y `deepseek_harness.apply_model`; migrar los tres
consumidores `createScopedCredential` al lease; alinear todos los selectores
UI con la allowlist y ofrecer explícitamente autenticación nativa a los no
certificados.

### 5.6 R08 — el límite de bytes filtra el cupo ante errores de stream

`enforceCliResponseByteLimit` sólo libera en `flush()` si no falló
(`cliRequestContext.ts:59-68`) o en el `cancel` parcheado (`:70-86`). Cuando el
body del upstream termina con error, `pipeThrough` propaga el error sin llamar
`flush` ni `cancel`; las rutas pasan `release=undefined` a `processMessage`
cuando instalan el limitador (`routes/messages.ts:43-52`, etc.), por lo que nadie libera
el cupo. La sonda independiente creó un lease con `maxConcurrent:1`, agotó el
primer slot con `enforceCliResponseByteLimit(new Response(streamQueFalla),...)`,
leyó el error y el siguiente `acquireSlot` devolvió `ok:false`. Un error
transitorio de proveedor puede agotar los 4 slots de concurrencia del lease
hasta su TTL/revocación. Liberar en `finally`/error de ambos lados del
TransformStream y añadir una prueba de fallo de upstream.

## 6. Cobertura, certificación y deuda

- R03 y R05 quedan verificados dentro del alcance; no reabro Q4-B2–B5.
- `nativeBinaryVerified` sigue `false`: la validación con el binario nativo real
  de Claude frente a `.claude/settings.json` malicioso sigue obligatoria en
  **G2/G5**, y no se declara aprobada.
- No hay nuevas dependencias de Cherry en el diff; `cherryCloudIsolation`
  8/9 PASS (1 omitida). Siguen la deuda **PRE-v1.0.0**
  `CHATSY INDEPENDENCE & SECURITY HARDENING` y `CHATSY UPSTREAM GUARD`.
- **Q1: REJECTED.** Las pruebas verdes no superan los bloqueantes materiales
  R01, R02, R04, R06, R07 y R08.
