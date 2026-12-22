# DICTAMEN Q1 — MISIÓN 024-Q14

## Auditoría adversarial independiente de Q13

| Campo | Valor |
|---|---|
| Checkpoint auditado | `c51ba6e667b4f7d8d151885d54108ac1134e54f6` |
| Base de auditoría Q12 | `a850505430b516c95c4d54a1e3d73e496f811d31` |
| Checkpoint Q11 | `1f0292d9bd71880d7507512091033ec8255908de` |
| Rama / worktree | `mission024q-diesel-credential-broker` / `C:\Azuara\Chatsy Studio-mission022` |
| **Dictamen** | **REJECTED** |

## 1. Dictamen

Q13 corrige efectivamente R02, R03, R07 (bypass directo) y R08 y mejora R04.
Sin embargo quedan **bloqueadores materiales nuevos o residuales**:
la redacción R01 aún filtra secretos en formatos válidos; las rutas principales
Claude/Codex no esperan la migración R04; la migración al broker abrió un
bypass de la allowlist de perfiles (R05); ACP y Codex no tienen asociado el
handle real (R06); y la protección de migración no resiste un directory
junction de Windows (B-08). **Q1 no es elegible para cierre.**

## 2. Integridad y verificación documental

- `HEAD` = `c51ba6e667b4f7d8d151885d54108ac1134e54f6`; rama correcta;
  `git status` limpio. Q11 y Q12 son ancestros de Q13.
- SHA-256 de los entregables coincide exactamente con los valores exigidos:
  - `Q1_MISSION_024Q13_MAGNA_REPORT.md`:
    `86df6734b643c848be840527d5be4801267d72eec0abaa10deeefe32558e43d2`
  - `Q1_MISSION_024Q13_TEST_LOG.txt`:
    `25cac0b1482588f15e688f715ddf3c9d23f35bc84b5db579a7fb230614f86bd1`
  - `q13AdversarialPreAudit.test.ts`:
    `b47179d160ba5d7d938a3b52cebfece6f172345efaa68c684b8bec87cdf81195`
  - `DICTAMEN_Q1_MISSION_024Q12_DIESEL.md`:
    `b6cf5f1acbebcc9b54cf662046a762556dd7da33b269c5ead11f2e1d04356696`
- `git diff --check a8505054…c51ba6e6…` = 0. No hay cambios en
  `package.json` ni en el lockfile; no hay nuevas referencias productivas a
  servicios propietarios de Cherry en el diff.
- **Fixtures Q0:** los cambios de Q13 en pruebas existentes son de dos clases:
  mocks de proveedor/modelo y expectativas de retorno estructurado en B-03.
  Las aserciones de no fuga se conservan. El informe Q13 dice que B-03 no se
  modificó, pero el diff muestra que sí se adaptaron #1 y #2 (ver §7).

## 3. Resultados exactos de las suites (secuenciales)

| Suite | Files | Total | PASS | FAIL | SKIP | Exit |
|---|---:|---:|---:|---:|---:|---:|
| Gate Q0+Q11+Q13+launchBinding (`--maxWorkers=1`) | 6 | 71 | 70 | 0 | 1 | 0 |
| 109 regresiones (`--maxWorkers=1`) | 3 | 109 | 109 | 0 | 0 | 0 |
| `OAuthRuntimeService.test.ts` (`--maxWorkers=1`) | 1 | 27 | 27 | 0 | 0 | 0 |
| AiStreamManager ×3 + pipeStreamLoop + cherryCloudIsolation (`--maxWorkers=1`) | 5 | 236 | 235 | 0 | 1 | 0 |
| `g0Mission024o1SecretBoundary.test.ts -t B-03` | 1 | 9 | 2 | 1 | 6 | 1 |
| `pnpm typecheck:node` | — | — | — | — | — | 0 |
| `pnpm typecheck:web` | — | — | — | — | — | 0 |
| `oxfmt --check` sobre 24 archivos TS del diff | — | — | — | — | — | 0 |
| `oxlint --threads=4 --deny-warnings` sobre 24 archivos TS del diff | — | — | — | — | — | 0 |

Desglose del gate: `q0BrokerContract` 17/17, `q0CliBrokerPilots` 10/10,
`g0Mission024o1Migration` 6 pass/1 skip, `q1ProductionRemediation` 9/9,
`q13AdversarialPreAudit` 12/12, `launchBinding` 16/16. La única omitida es
`[B-08] refuses to follow a symlinked config file outside the allowed root`
(`EPERM` de `fs.symlinkSync` en este Windows sin privilegios de symlink).

**Sondas independientes de DIESEL** (temporales, no versionadas; configuración
de evidencia `docs/chatsy/evidence/024m/vitest.evidence.config.ts`,
`--maxWorkers=1`):

| Sonda | Resultado |
|---|---|
| Redacción: array JSON raíz en `write_config` | **FAIL** — el guard acepta `[{ "token": "probeArbitraryTokenValue123456" }]` |
| Redacción: YAML block scalar bajo `token:` | **FAIL** — el valor sintético permanece en el contenido devuelto |
| Redacción: TOML multiline string bajo `token =` | **FAIL** — el valor permanece en el contenido devuelto |
| Redacción: dotenv multilínea bajo `TOKEN=` | **FAIL** — el valor permanece en la línea de continuación |
| Redacción: token arbitrario dentro de comentario YAML `#` | **FAIL** — el comentario permanece literal |
| Redacción: clave `tok\u200ben` (zero-width space) con valor sintético | **FAIL** — no se reconoce la clave y el valor permanece |
| R08: error inmediato de `Response.body` con `maxConcurrent:1` | **PASS** — el slot siguiente se adquiere |
| B-03: `OpenClawService.syncConfig(..., viaGateway=true)` | **PASS** — no llama `getApiKeys` ni escribe la clave sintética de proveedor |

Las seis primeras sondas fallaron contra las funciones productivas
`redactCliConfigFilesForRenderer` / `assertNoSecretsForCliConfigWrite`; las
dos últimas se describen en §7 y §8. Los archivos temporales se retiraron y no
se alteró ninguna prueba del repositorio.

## 4. Matriz R01–R08

| ID | Estado verificado | Severidad residual | Ruta productiva / evidencia | Bypass o carencia / corrección mínima |
|---|---|---|---|---|
| **R01** | **NO CERRADO** | **ALTA** | IPC `code_cli.read_config`/`write_config` → `redactCliConfigFilesForRenderer` / `assertNoSecretsForCliConfigWrite` | 6 sondas FAIL: arrays JSON raíz, block scalars YAML, multiline TOML, dotenv multilínea, comentarios `#` con token arbitrario y claves con Unicode invisible. Corregir el parser/clasificador, no ampliar listas de ejemplos |
| **R02** | **CERRADO** | Baja | `provider/config.ts:520-590` compone wrappers existentes con `runWithCliBrokerTransport` y deja `customFetch`→`cliBrokerFetch` debajo; LOCAL AI usa `cliBrokerFetch` con grants/timeouts | Verificado por R02 de Q13 (Codex OAuth) y `customFetch`; sin hallazgo de bypass en wrappers revisados |
| **R03** | **CERRADO** | Baja | `ApiGatewayService.acquireCliLeaseSlot` revalida proveedor/modelo/origen vivo; `config.ts` revalida proveedor/endpoint/origen al construir | R03 y A-07 PASS; sin hallazgo nuevo en el alcance |
| **R04** | **NO CERRADO** | **ALTA** | `CodeCliService.ensureLegacyCredentialsRetired` ya propaga fallo (`:83-95`), pero `LocalClaudeConnection`→`resolveClaudeLaunch` y `codexLaunch`→`resolveCliProgram` no llaman a la barrera | Esas dos rutas pueden lanzar mientras la migración está en curso o tras un fallo. Añadir `ensureLegacy...`/espera obligatoria en `resolveCliProgram` o en todos sus llamadores; probar Claude/Codex, no sólo `CodeCliService.run` |
| **R05** | **NO CERRADO / REGRESIÓN** | **ALTA** | `acpLaunch.ts:80-82` emite `issueCliLease` para `config.presetId` sin `assertCertifiedBrokerCliProfile`; `OpenClawService.ts:1249-1251` (`openclaw`) y `DeepSeekHarnessService.ts:287-289` (`deepseek-harness`) igual. `issueCliLease` (`ApiGatewayService.ts:626-646`) no valida `cliTool` | Se emiten leases `csb-` a CLIs fuera de `CERTIFIED_CLI_BROKER_TOOLS` (sólo Claude/Codex). Aunque la UI las oculte, configs persistentes, IPC y servicio siguen alcanzando esas rutas. Validar certificación dentro de `issueCliLease` y cubrir ACP/OpenClaw/DSH con test negativo |
| **R06** | **NO CERRADO (parcial)** | **ALTA** | `cliLeaseRegistry` escucha `exit`/`close`/`error`; `LocalClaudeConnection`, `OpenClawService` y `DeepSeekHarnessService` conectan handle. `AcpChatGateway.attachChildProcess` existe, pero no tiene llamador; Codex no conecta handle | Siguen existiendo leases sin vínculo al proceso en Codex y ACP. Además el type/preload debe conservar `error` en spawn asíncrono (ya cubierto en registry; verificar las dos rutas). Corregir los llamadores, no sólo los tipos, y añadir pruebas de integración |
| **R07** | **CERRADO en la clase directa** | Baja de esta clase; R05 abierto | `openclaw.sync_config` sin `viaGateway` y `deepseek_harness.apply_model/start` directos fallan cerrados; `createScopedCredential` sólo queda en `PdfTranslationService`; `OpenClawService.syncProviderConfig` sin llamadores productivos | La ronda de credenciales directas queda contenida. La migración de ACP/OpenClaw/DSH a `issueCliLease` introduce la regresión R05; corregir allí y no reintroducir API keys en IPC |
| **R08** | **CLOSED** | Baja | `cliRequestContext.ts:50-102` libera una vez en fin/error/cancel/límite/body nulo; las cinco rutas capturan errores previos a `Response` | Q13-P4 y sonda independiente PASS. Mantener regresión de errores inmediatos, dobles releases y concurrencia |

## 5. R01 — evidencia de los bypasses

`cliConfigRedaction.ts:15-85` clasifica claves y valores, pero la protección de
YAML/TOML/dotenv se limita a líneas que empiezan por `#`/`key:` o `key=`.
Los valores multilínea no se procesan. La sonda produjo:

```text
YAML:  token: |\n  probeArbitraryTokenValue123456\ntheme: light
       -> token: "[REDACTED]"\n  probeArbitraryTokenValue123456\ntheme: light
TOML:  token = """\nprobeArbitraryTokenValue123456\n"""\nmodel = "gpt-5"
       -> token = "[REDACTED]"\nprobeArbitraryTokenValue123456\n"""...
dotenv: TOKEN="\nprobeArbitraryTokenValue123456\n"\nKEEP_FLAG=1
       -> TOKEN="\nprobeArbitraryTokenValue123456\n"\nKEEP_FLAG=1
YAML comment: # old token: probeArbitraryTokenValue123456 -> se devuelve literal
```

El guard de escritura (`assertNoSecretsForCliConfigWrite`, `:398-437`) sólo
entra en el parser JSON si `text.trimStart().startsWith('{')` (`:409-410`), así
que un array JSON raíz evita la inspección de claves; la sonda con
`[{"token":"probeArbitraryTokenValue123456"}]` no lanzó. Y una clave
`"tok\u200ben"` no pasa la normalización de `:70-85`; su valor no tiene
prefijo conocido y queda literal. La existencia de `max_tokens` benigno está
probada, pero no compensa estos huecos.

## 6. R05 — regresión de allowlist introducida por Q13

`CERTIFIED_CLI_BROKER_TOOLS` sólo contiene `CLAUDE_CODE` y `OPENAI_CODEX`
(`src/shared/types/codeCli.ts:132`). Sin embargo:

- `acpLaunch.ts:80-82` llama `issueCliLease` con `cliTool: config.presetId`
  después de comprobar sólo `gatewayModelEndpoint`; no llama a
  `assertCertifiedBrokerCliProfile`.
- `OpenClawService.ts:1249-1251` emite el lease con `CodeCli.OPENCLAW`.
- `DeepSeekHarnessService.ts:287-289` lo emite con
  `CodeCli.DEEPSEEK_HARNESS`.
- `ApiGatewayService.issueCliLease` (`:626-646`) no verifica que el `cliTool`
  pertenezca a la allowlist.

Los presets ACP con `gatewayModelEndpoint` incluyen `junie` y `deepagents`
(`packages/agent-runtime-junie-acp/src/cli.ts`, `.../deepagents-acp/src/cli.ts`),
que no están certificados. Por tanto Q13, al migrar estas rutas, concedió
leases `csb-` a perfiles fuera de la allowlist. La ocultación en UI no es una
frontera de seguridad y las configuraciones persistentes/remote pueden
alcanzar el backend. La corrección mínima es validar `cliTool` en
`issueCliLease` (fail-closed) y resolver la certificación/migración caso por
caso sin saltarla.

## 7. B-03 y B-08

### B-03 — clasificación **C (expectativa histórica incompatible)**, con matiz

- `#1` y `#2` pasan en Q13; antes el test fue adaptado para aceptar
  `{success:false}` y contenido redactado en vez de exigir `IpcError`.
  Las aserciones de no fuga y no escritura siguen presentes.
- `#3` falla en su primer intento porque `openclaw.sync_config` sin
  `viaGateway` devuelve `{success:false}` resuelto en vez de lanzar `IpcError`.
  Bajo el contrato Q0, ese fallo cerrado estructurado es el comportamiento
  autorizado, no una vulnerabilidad. No se ejecutan los intentos posteriores
  del test porque aborta en la primera aserción.
- Sonda independiente: `OpenClawService.syncConfig(modelo, undefined, true)`
  ejecutó la rama `viaGateway:true` hasta `writeValidatedConfig`; no llamó a
  `providerService.getApiKeys`, no escribió la clave sintética de proveedor y
  devolvió `success:true`. Sólo se genera el token local del gateway de
  OpenClaw. Esto acredita que la rama `viaGateway` no proyecta claves reales.
- El flujo `openclaw.sync_config` directo y `deepseek_harness.apply_model/start`
  directo fallan cerrados por IPC/servicio. La excepción histórica de exigir
  desaparición total de esas rutas corresponde a la opción B; el veredicto
  sobre B-03 es **C**. La nueva regresión de perfiles se registra aparte en R05
  y no se oculta con esta clasificación.

### B-08 — prueba original **NOT TESTED**, con hallazgo experimental adicional

- `fs.symlinkSync` con archivo devuelve `EPERM`; no hay WSL instalada ni Docker.
  El caso original sigue `NOT TESTED`. Entorno necesario: runner POSIX o Windows
  con Developer Mode/privilegio de creación de symlinks.
- **Sonda independiente con directory junction (Windows, sin elevación):**
  creé un junction `home\.claude` → directorio sintético exterior con
  `settings.json` que contenía un token sintético. `retireManagedCliCredentials()`
  modificó el archivo exterior, vació `env` y lo reportó como `cleanedFiles`.
  El código sólo hace `lstatSync` del archivo final y `isSymbolicLink()`
  (`retireManagedCliCredentials.ts:562-572`); no verifica que los ancestros
  resuelvan dentro del home permitido. Es un bypass real de la frontera de
  ruta, distinto del caso file-symlink omitido. Corregir con validación de
  reparse points/realpath de todos los componentes y prueba Windows de junction.

## 8. Cierre de hallazgos Q12 y preservación funcional

- **R02 cerrado:** composición de wrappers verificada; Codex OAuth con sonda
  Q13 y `customFetch` sin bypass. `config.ts` conserva wrappers existentes;
  LOCAL AI recibe grants/timeouts en `cliBrokerFetch`.
- **R08 cerrado:** la nueva implementación libera el slot en error inmediato;
  mi sonda independiente con `maxConcurrent:1` pasó. La suite Q13 cubre además
  cancelación, body nulo, fin normal y doble release.
- **R07 (clase directa) cerrado:** `git grep` no encuentra
  `createScopedCredential` productivo fuera de `PdfTranslationService`;
  `openclaw.sync_config` directo y `deepseek_harness` directo fallan cerrados;
  `syncProviderConfig` no tiene llamadores productivos. La regresión R05
  procede de las nuevas rutas de migración.
- **R06 parcial:** `LocalClaudeConnection`, OpenClaw y DSH conectan el handle;
  el `exit/close/error` del registro revoca idempotentemente (sonda ENOENT de
  Q13 y casos sintéticos PASS). `AcpChatGateway.attachChildProcess` no tiene
  llamador productivo y Codex no registra su handle. Deben corregirse ambos.
- **Certificación y deuda:** `G2/G5` siguen pendientes porque
  `nativeBinaryVerified:false`; `CHATSY INDEPENDENCE & SECURITY HARDENING`,
  `CHATSY UPSTREAM GUARD` y `G7` permanecen abiertos/bloqueados. No se
  introdujeron dependencias nuevas de Cherry; `cherryCloudIsolation` 8 PASS,
  1 SKIP.

## 9. Sello

Auditoría de solo lectura sobre `c51ba6e667b4f7d8d151885d54108ac1134e54f6`.
No se modificó código productivo ni pruebas del repositorio. Los únicos
archivos añadidos son este dictamen, su log y el checkpoint local de auditoría.
El log reproducible está en `Q1_MISSION_024Q14_DIESEL_TEST_LOG.txt`.

**Q1: REJECTED.** Ningún bloqueador abierto se subsume bajo un APPROVED.
