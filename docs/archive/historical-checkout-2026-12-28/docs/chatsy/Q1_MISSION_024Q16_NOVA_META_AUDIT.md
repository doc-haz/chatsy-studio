# Q1 — MISIÓN 024-Q16-N: META-AUDITORÍA DE CIERRE ARQUITECTÓNICO (NOVA)

**DICTAMEN FINAL: RETURN TO MAGNA**

| Campo | Valor |
| --- | --- |
| Misión | 024-Q16-N — Architectural Closure Meta-Audit |
| Agente | NOVA (Independent Meta-Auditor) |
| Ingeniero | MAGNA |
| Auditor final | TAKESHIRO DIESEL |
| Fecha | 2026-12-22 |
| Checkpoint Q15 | `c19a484e5d9a225963031c117b4d524d1435b1cb` |
| Checkpoint Q16 auditado | `c679ec5c64d772f5ddd4b3525bce9ae44a62f1f5` |
| Rama | `mission024q-diesel-credential-broker` |
| Worktree MAGNA | `C:\Azuara\Chatsy Studio-mission022` — HEAD `c679ec5c64d772f5ddd4b3525bce9ae44a62f1f5`, `status --short` vacío al inicio y al cierre; no modificado |
| Ascendencia | Q15 es ancestro de Q16; exactamente 1 commit entre ambos |
| Alcance del diff | 15 archivos: 13 de código/pruebas bajo `src/` + 2 documentos de checkpoint (`Q1_MISSION_024Q16_STRUCTURAL_REPORT.md`, `Q1_MISSION_024Q16_TEST_LOG.txt`) |
| Estado Q1 | **NO ELEGIBLE** — no se aprueba Q1, G2/G5 ni G7 |

## 1. Verificación de integridad

- **Hash del informe MAGNA**: el SHA-256 declarado `171bb8fbabaa8e3de589643f83ac9507b7847195e19df95aee19e5e5ffca96c8` coincide con el blob del checkpoint y con el archivo del worktree.
- **Hash del log MAGNA — discrepancia de line endings, contenido equivalente**:
  - Declarado por COMMAND/MAGNA: `1e68e7ed89fa6f2ef5c61e8f04bff414cfb901fe6e7356a28b3c197011b7e5f3`.
  - Archivo de worktree (CRLF): `1e68e7ed89fa6f2ef5c61e8f04bff414cfb901fe6e7356a28b3c197011b7e5f3` (coincide).
  - Blob Git normalizado a LF: `29a6d1c1ef6cd479b706d30eb522d934620bb9994df413b4492224ff6ea24d7f`.
  - Al normalizar CRLF→LF el trabajo y el blob son idénticos (`normalizedEqual=true`, hash normalizado `29a6d1c1…`). **No hay alteración de contenido**, pero el SHA-256 reportado no es reproducible directamente sobre `git cat-file blob`; debe documentarse qué representación se hashea.
- **Meta-auditoría Q15 previa**: el archivo `docs/chatsy/Q1_MISSION_024Q15_NOVA_META_AUDIT.md` del workspace principal conserva SHA-256 `b8a8ad1b5dc1f6f6fc142207c8890019be63ffa025a9073cd7f5ad5ffe4d0eec` (coincide con el aceptado por COMMAND); no fue modificado.
- **Worktree de MAGNA**: limpio en `c679ec5c…`; toda la auditoría se ejecutó desde objetos Git y una extracción aislada en scratchpad.
- **Resultado de `git diff --check`**: sobre el par Q15→Q16 completo falla con **exit 2** y 559 líneas de avisos, confinadas a `Q1_MISSION_024Q16_STRUCTURAL_REPORT.md` (espacios finales Markdown) y `Q1_MISSION_024Q16_TEST_LOG.txt` (espacios finales y línea en blanco al EOF). Sobre `src/`, `tests/` y `packages/` el resultado es **exit 0** (diff limpio). El reporte MAGNA declara `GIT_DIFF_CHECK OK`; no es reproducible sobre el commit completo, solo acotado a código.

## 2. Resumen ejecutivo (TL;DR)

**Q16 cierra correctamente una parte sustancial de Q15, pero no cierra las familias de vulnerabilidades. Dictamen: RETURN TO MAGNA.**

### Cerrado y verificado en Q16

- **R01-DIESEL y sondas previas**: las 6 sondas originales de DIESEL y las variantes Q15 adicionales de claves (separadores, plurales, sufijos, homoglifos, combinantes, caracteres invisibles, surrogate), contenedores anidados, arrays, formatos JSON/YAML/TOML/dotenv y despacho por lenguaje **pasan** contra la implementación Q16. Clasificación de claves no ASCII es fail-closed intencional.
- **R04-DIESEL y rutas principales**: la barrera de migración central sigue en `resolveCliProgram`; se añadió a `HermesDashboardService.start`, `OpenClawService.startGateway`/`acquireGateway` y `CodeCliService.openTerminal`. Los tests nuevos R04-N3/N4 son discriminantes (mutación de la barrera hace fallar 2/2) y mis sondas confirman bloqueo en Hermes/OpenClaw startGateway/acquireGateway.
- **R05**: sin cambios en `ApiGatewayService.ts`, `certifiedCliBrokerProfiles.ts`, `cliLeaseRegistry.ts` ni en los consumidores críticos; la verificación de perfil y `allowedPaths` previa a cualquier efecto permanece. Única emisión de producción sigue siendo `ApiGatewayService.issueCliLease` (`ApiGatewayService.ts:651`). R05 preservado.
- **R06-DIESEL (handles Codex/ACP)**: `CodexSessionHost` usa el callback `onChildSpawned` y liberación idempotente; `acpLaunch.ts` agrega `attachChildProcess` a todos los leases del gateway combinado; `AcpConnection` propaga el handle real vía `AcpProcess`/`stdioProcess`. Las **cuatro regresiones Codex** de `connections.test.ts` quedan corregidas (la suite pasa de 7 a 3 fallos ambientales). Test/mutación R06-N2 confirma discriminación.
- **B-08 (núcleo compartido)**: `safePathBoundary.ts` se crea como componente compartido y se aplica en `configWriter` (escritura), `retireManagedCliCredentials` y `launchOverlay`. Las sondas A/B/F de Q15 (junctions configuradas vía `CLAUDE_CONFIG_DIR`/`OPENCODE_CONFIG`/default `home/.claude`) quedan **bloqueadas** con `manualCleanupRequired`, sin tocar el destino externo.
- **B-04/B-11/B-18 y pruebas nuevas**: 4 mutaciones dirigidas a protecciones Q16 (auth target, path boundary, migration barrier, ACP attach) hicieron fallar los tests correspondientes: las pruebas arquitectónicas sí detectan la ausencia de lo que validan, **pero su cobertura tiene huecos** que se detallan abajo.
- **R02/R03/R05/R07/R08**: preservados por el gate ampliado (92 PASS, 1 SKIP en 8 archivos; 109 regresiones; 27 OAuth; 236 streaming/aislamiento).

### Bloqueantes reales que impiden emitir dictamen favorable

1. **R01-N9 (nuevo, ALTA) — `hasUnquotedHashComment` es un scanner de comillas ingenuo**:
   - **Bypass de escritura**: acepta comentarios reales con secretos sintéticos arbitrarios cuando un escalar YAML/dotenv o un multiline TOML contiene un apóstrofe/comilla desbalanceada antes del `#`. Sondas reproducidas: `note: it's fine\n# token: <P>` → **ACCEPTED**; `FOO=it's # token: <P>` → **ACCEPTED**; TOML `"""\nhello " \n""" # token: <P>` y `'''\nit's\n''' # token: <P>` → **ACCEPTED**. Esto contradice la promesa Q16 "comments are forbidden in YAML/TOML/dotenv config writes".
   - **Falsos positivos funcionales**: rechaza configuraciones legítimas con `#` dentro de bloques escalares YAML (`instructions: |\n  # heading\n  body` → REJECTED), y valores dotenv no entrecomillados con `#` (ver §5.2) y cadenas multiline TOML con comilla interna justa antes de contenido `#` legítimo.
2. **R04-N6 / R04-N7 (nuevo, ALTA) — sincronización de configuraciones sin barrera de migración**:
   - `OpenClawService.syncConfig(..., viaGateway=true)` (IPC `openclaw.sync_config`) no llama `ensureLegacyCredentialMigrationComplete()`; la sonda con autorización denegada registró `ensureCalled=0`, `calls=["resolveOpenClawRuntime","ensureConfigDirectoryAndMigrateLegacy","readFormalConfig","applyGatewaySettings","writeValidatedConfig"]` y result `{"success":false,"message":"sentinel-writeValidatedConfig"}` (el fallo lo puso mi sentinel en `writeValidatedConfig`, tras los efectos previos).
   - `DeepSeekHarnessService.applyModel` (modo gateway) y `selectGatewayModel` tampoco llaman la barrera; la sonda registró `applyResult="resolved"`, `applyEnsureCalls=0`, `writePresetCallsAfterApply=1`, `selectResult="resolved"`, `ensureCallsAfterSelect=0` pese a la denegación.
   - **R04-N8**: `DeepSeekHarnessService.start` detiene un hijo existente (`stopOwnedProcessLocked()` línea 405) **antes** de `ensureLegacyMigrationComplete()` (línea 413); una autorización denegada no evita ese efecto local sobre el proceso gestionado.
3. **B-08-N4R (ALTA) — TOCTOU reproducible en `configWriter`**:
   - `writeCliConfigFiles` valida una sola vez en `resolveWritePath` (`configWriter.ts:231`) y luego hace `await ensureDir(...)` + `await atomicWriteFile(...)`. Una sonda controlada que sustituye el directorio de configuración por un junction durante el `await ensureDir` logró sobrescribir `outside/settings.json` (`outsideContent={"theme":"PWNED-TOCTOU"}`, `homeRealContent={"theme":"initial"}`). Es un fallo check-then-use reproducible en el modelo de amenaza B-08 (requiere un proceso local concurrente con capacidad de reemplazar el directorio, la misma capacidad necesaria para plantar los junctions que el propio B-08 considera).
   - La **lectura** (`readCliConfigFiles`) no usa `safePathBoundary`: con `home/.claude` como junction devolvió el contenido externo (`content={"theme":"OUTSIDE-READ"}` bajo la ruta junction).
4. **B-08-N5R (ALTA) — `launchOverlay` confía en `manifest.realHome` arbitrario**:
   - `reconcileLevel` (`launchOverlay.ts:212-257`) valida únicamente que `realHome` no tenga reparse points/escape de base OS, pero no que corresponda al home real esperado por la app. Un `manifest.json` manipulado con `realHome` apuntando a un directorio normal arbitrario (p. ej. `victimHome`) produjo: sobrescritura de `victimHome/victim.txt` con contenido `TAMPERED` (`victimContent="TAMPERED"`) y creación de `victimHome/new.txt` (`createdExists=true`). Q16 sólo prueba la variante `realHome` con junction; el caso normal arbitrario queda abierto y ya era parte del modelo de prueba de manifiesto manipulado.
5. **B-08-N12 (ALTA/MEDIA) — rollback de `retireManagedCliCredentials`: pérdida de datos y secreto transitorio**:
   - En el fallback de restauración (`retireManagedCliCredentials.ts:733-744`) se abre el destino y se hace `ftruncateSync(fd, 0)` seguido de `writeSync(...)` sin bucle de escritura ni comprobación de fallo. La sonda con fallo simulado de `writeSync` tras `ftruncateSync` dejó `settings.json` en **0 bytes** (`f1Size=0`, error original propagado) mientras el otro archivo quedó intacto.
   - Antes del fallback se creó `${target}.chatsy-rollback-<hex>.tmp` (`:715-718`) con el **original completo (incluido secreto sintético)**. La sonda interceptó el rename y confirmó `rollbackTmpContainsSecret=true`, `rollbackTmpSeen=true`; en fallo normal se limpia (`rollbackTmpDeletedAfter=true`), pero una interrupción/crash entre la escritura y el rename deja el secreto en disco y no hay barrido de arranque para `.chatsy-rollback-*.tmp`.
   - El test Q16 `[B-08-N2 PROBE C]` lanza `onBeforeRename` **antes del primer rename**, cuando `renamed.length === 0`; por tanto **no ejerce el rollback** y no habría detectado este defecto.
6. **R01-N10 / R01-N8 residuales (MEDIA)**:
   - `read_config` de `codex-auth` con contenido JSON válido y secreto sintético bajo clave no clasificada (`{"value":"<P>"}`) devolvió el valor `<P>` intacto (`leaks=true`); el guard de auth sólo acorta el flujo cuando `!isJsonLike(...)` (`cliConfigRedaction.ts:529`). En sonda mínima posterior (`auditq16_r01_quick.test.ts`), `dsh-credentials` con forma JSON-like también filtró (`{"value":"<P>"}` → `value: <P>`, `leaks=true`), mientras que su forma YAML no-JSON devolvió `[REDACTED]`; la redacción total de auth depende de la forma.
   - El despacho de lectura da prioridad a `filePath.endsWith('.env')` sobre `specLanguage` (`cliConfigRedaction.ts:533`): un target JSON con ruta `.env` se lee como dotenv (`out: "FOO=probeArbitraryTokenValue123456"`, `leaks=true` en la sonda) en vez de fallar cerrado como JSON inválido; escritura y lectura discrepan en el formato.
   - El endurecimiento de claves no ASCII es fail-closed (`café`, `配置` → secret), y el compact matching produce falsos positivos en claves con subcadenas (`signature_version`, `secretary`, `cookie_preferences` → rechazadas); se debe confirmar que ninguna configuración legítima soportada usa esas claves o documentar la política.
7. **Fallos históricos B-04/B-11 no pueden clasificarse como C "demostrablemente seguros" mientras R04-N6/N7 estén abiertos**:
   - Al menos uno de los intentos que esos tests cubrían (`openclaw.sync_config viaGateway:true`, `deepseek_harness.apply_model/select_gateway_model` gateway) ejecuta sincronización/escritura de configuración sin la barrera de migración. B-04 y B-11 primera prueba quedan en categoría **B (vulnerabilidad histórica que compromete una garantía obligatoria de Q1)**; B-11 segunda prueba y B-18 son **C** (expectativas Opción B sobre símbolos activos del broker, sin fuga demostrada); los tres fallos de `connections.test.ts` son **D** (ambientales).
8. **Proceso/evidencia**: `git diff --check` del commit completo falla por los documentos (solo código está limpio) y el hash del log sólo reproduce sobre checkout CRLF, no sobre el blob LF. No son bloqueantes de seguridad, pero contradicen las afirmaciones de gate del informe MAGNA y deben corregirse en el reporte/entrega.

> Existen bloqueantes reproducibles; la resolución es de implementación/corrección en MAGNA (no meramente documental).

## 3. Metodología y entorno independiente

- Auditoría exclusivamente por objetos Git (`git cat-file`, `git grep`, `git diff`) y extracción aislada `full16` en scratchpad; **no** se escribió nada en el worktree de MAGNA ni se modificó código/pruebas del repositorio.
- `packages`, `native`, `package.json`, `pnpm-lock.yaml`, `tsconfig` y `vitest.config.ts` son idénticos entre `main` (HEAD `b5393e94f1`) y Q16 (diff vacío); el árbol aislado enlaza `packages`/`native` del workspace principal para disponer de `dist` ya compilados y resuelve dependencias desde su `node_modules` (enlace de solo lectura).
- Runner: Vitest 5.1.2 (Node v24.24.0), `--project main --maxWorkers=1` por defecto; logs y salidas guardados con SHA-256 (§13).
- Sondas propias creadas **solo en la copia aislada** (nunca en el repositorio): `auditq16_r01.test.ts`, `auditq16_r01_edges.test.ts`, `auditq16_r01_md.test.ts`, `auditq16_b08.test.ts`, `auditq16_r04.test.ts`.
- Pruebas de mutación: se alteró temporalmente cada protección en `full16` y se restauró desde el blob; se verificó hash idéntico al blob tras restaurar.
- Se ejercieron únicamente credenciales sintéticas (`probeArbitraryTokenValue123456`, `sk-synthetic-*`); sin red, sin Vault real, sin proveedores, sin credenciales reales.
- **Norton**: se mantuvo la protección activa; no se crearon exclusiones, no se restauraron archivos bloqueados y no se modificaron políticas. Toda la ejecución usó `cmd.exe`/Node; no se ejecutó PowerShell. No se asume que `IDP.HELU.PSE97` sea falso positivo: la evaluación de integridad/firma del binario `powershell.exe` queda pendiente y se documenta como limitación (no impidió las pruebas Q16).

## 4. Matriz diferencial Q15 → Q16

Estados: `CLOSED VERIFIED`, `STILL OPEN`, `PARTIALLY MITIGATED`, `NOT TESTED`, `FALSE POSITIVE WITH EVIDENCE`, `NEW REGRESSION`.

### 4.1 Hallazgos originales de DIESEL (Q14)

| ID | Hallazgo Q14 | Q16 evidencia | Estado Q16 |
| --- | --- | --- | --- |
| D-R01-1 | Escritura JSON raíz array | `assertNoSecretsForCliConfigWrite` rechaza array raíz; probe `priorWrite` (raíz array) REJECTED; test Q14-R01-1 PASS | CLOSED VERIFIED |
| D-R01-2 | Lectura YAML block scalar | `redactYamlText` parsea documento; probe `priorRead` block scalar → `[REDACTED]` sin P; write block reject | CLOSED VERIFIED |
| D-R01-3 | Lectura TOML multiline | parser TOML por `specLanguage`; probe multiline → SCRUBBED; test Q14-R01-3 PASS | CLOSED VERIFIED |
| D-R01-4 | Lectura dotenv multilínea | `parseDotenvEntries`; probe multilínea → SCRUBBED; test PASS | CLOSED VERIFIED |
| D-R01-5 | Lectura comentario YAML con token | lectura parsea YAML y re-serializa sin comentarios; probe YAML comment → `null`/sin P | CLOSED VERIFIED |
| D-R01-6 | Clave Unicode invisible (`tok\u200ben`) | `isSecretKey` fail-closed para invisibles/no ASCII; probe zero-width JSON → `[REDACTED]` / write REJECTED | CLOSED VERIFIED |
| D-R04 | Claude/Codex sin barrera de migración | `resolveCliProgram.ts:136-141` barrera central; test R04-ADV pasa; mutación de barrera hace fallar tests R04 | CLOSED VERIFIED |
| D-R05 | `issueCliLease` sin certificación | `ApiGatewayService.ts:630-638` exige perfil y `allowedPaths`; `q15StructuralClosure` R05-ADV PASS; única emisión productiva `:651` | CLOSED VERIFIED |
| D-R06 | Codex/ACP sin handle real | Codex `onChildSpawned` + release idempotente; ACP agregado `attachChildProcess` + `AcpConnection` callback + `AcpProcess` onChildSpawned; test R06-N2 PASS y mutación 1 fallo | CLOSED VERIFIED (para handles/agregación; residuos N3/N4/N5 abajo) |
| D-B08 | Junction default `home/.claude` | `safePathBoundary` bloquea componentes; probe `[B-08-N1]`/PROBE F bloquea; test Q16 PASS | CLOSED VERIFIED (ruta original; variantes raíz confiable y otros consumidores abajo) |
| D-B03 | Clasificación C de DIESEL | B-03 regularizado sigue en Q16: 3 PASS / 6 SKIP; `git diff` Q15→Q16 no cambió el test; aserciones de no fuga/no escritura preservadas | CLOSED VERIFIED (C) |
| D-R02/R03/R07/R08 | Preservación de frentes cerrados | GATE_Q16 8 archivos 92 PASS/1 SKIP; regresiones 109 PASS; OAuth 27 PASS; streaming/aislamiento 235 PASS/1 SKIP | CLOSED VERIFIED |

### 4.2 Hallazgos adicionales de NOVA (Q15)

| ID | Hallazgo Q15 | Q16 evidencia | Estado Q16 |
| --- | --- | --- | --- |
| R01-N1 | Parsers línea-por-línea YAML/TOML/dotenv | Q16 parsea documento por `specLanguage`; probe block/inline/multiline → sin P; multidoc YAML falla cerrado (read `[REDACTED_UNPARSEABLE_CONFIG]`, write invalid) | CLOSED VERIFIED |
| R01-N2 | Clasificación de claves separadores/plurales/Unicode | `isSecretKey` compacta y fail-closed no ASCII; `to-ken`, `tok.en`, `token1`, `tokens`, `myTokens`, homoglifos, combinantes, surrogate, fullwidth, zero-width → TODOS redactados/rechazados; test Q16 PASS | CLOSED VERIFIED (con tradeoff falsos positivos no ASCII/compact en §5) |
| R01-N3 | Guard de escritura parcial / comentarios | arrays, contenedores secretos, comentarios JSONC, auth targets y JSONC strings corregidos; **pero** scanner de comentarios YAML/TOML/dotenv tiene bypass + falsos positivos (R01-N9) | PARTIALLY MITIGATED |
| R01-N4 | Fallback de parser de lectura | `redactFileContent` usa `resolveTargetLanguage`; extensión desconocida → `[REDACTED_UNPARSEABLE_CONFIG]`; probe `unknown` → SCRUBBED; matiz `.env` en R01-N10 | CLOSED VERIFIED |
| R01-N5 | Fugas en logs/IPC | revisadas rutas `code_cli` y servicios; sin fuga nueva en Q16; no auditoría exhaustiva de todos los logs del producto | CLOSED VERIFIED (sin hallazgo nuevo; alcance acotado) |
| R01-N6 | Regresión escritura TOML `-config` | `resolveTargetLanguage` selecciona TOML; los 4 targets TOML (`codex-config`, `vibe-config`, `grok-config`, `kimi-config`) rechazan `token = "P"`; matriz de 55 targets pasa | CLOSED VERIFIED |
| R01-N7 | Escritura directa a targets auth | Zod excluye contenido para `codex-auth`/`dsh-credentials`/`glm-credentials`; guard rechaza antes de formato; test Q16 `[R01-N7/N3]` PASS; mutación guard → test falla | CLOSED VERIFIED (escritura); lectura auth JSON residual en R01-N10 |
| R01-N8 | Dispatch por nombre de target / YAML targets | `CLI_CONFIG_FILE_SPECS` por lenguaje; matriz completa (55 targets: benignos aceptados salvo auth; secretos rechazados); Q16 test `[R01-N6/N8]` PASS | PARTIALLY MITIGATED (queda override `.env` de lectura → R01-N10) |
| R04-N1 | Barrera central `resolveCliProgram` | cubre Claude/Codex/probes/AcpManagement/acpDriver/WebUIs; test Q15 R04-ADV PASS; sin cambios regresivos | CLOSED VERIFIED |
| R04-N2 | `terminal-method`/`openTerminal` | `CodeCliService.ts:730-732` llama `ensureLegacyCredentialsRetired` + assert; tests Q15 + código; `terminal-method` ACP sigue pasando por `resolveAcpLaunch` | CLOSED VERIFIED |
| R04-N3 | `HermesDashboardService.start` | `HermesDashboardService.ts:106` barrera antes de stop/resolveRuntime/spawn; test Q16 `[R04-N3]` pasa y mutación hace fallar 1/1 | CLOSED VERIFIED |
| R04-N4 | Preflight OpenClaw en `startGateway` | `OpenClawService.ts:1083` en acquire y `:1138` en startGateway antes de runtime/preflight/sync; test Q16 `[R04-N4]` pasa y mutación hace fallar 1/1 | CLOSED VERIFIED (para startGateway/acquire; nueva ruta syncConfig abierta R04-N6) |
| R04-N5 | Cobertura concurrencia/fallos R04 | Q16 añade tests R04-N3/N4 discriminantes; **faltan** tests para `syncConfig`, `applyModel`, `selectGatewayModel`, `start` con parada previa y pausa concurrente | PARTIALLY MITIGATED |
| R05-N1 | Certificación y `allowedPaths` en `issueCliLease` | sin cambios Q15→Q16 en archivos R05; test gate R05-ADV PASS; validación antes de cualquier efecto (`ApiGatewayService.ts:630-651`) | CLOSED VERIFIED |
| R05-N2 | Identidad `config.presetId` como `cliTool` y claims autoafirmados | `issueCliLease` valida allowlist y paths, pero `acpLaunch` sigue derivando `cliTool` de `config.presetId`; no explotable con presets actuales; residuo de diseño | PARTIALLY MITIGATED |
| R05-N3 | Política OpenClaw/DSH/ACP no certificados | R05 rechaza leases no certificados (`openclaw`, `deepseek-harness`, `junie`, `deepagents`); preservado Q16 (diff vacío) | CLOSED VERIFIED (fail-closed intencional) |
| R06-N1 | Handles reales Codex/ACP | Codex attach + ACP callback/onChildSpawned + agregación; test Q16 + mutación; conexiones 4 regresiones Codex corregidas | CLOSED VERIFIED |
| R06-N2 | Agregación ACP y API `stdioProcess` | `acpLaunch.ts` agrega `attachChildProcess` para `prepared.gateway` + `modelBinding`; `stdioProcess` expone callback; test Q16 `[R06-N2]` PASS; mutación `attachChildProcess` → test falla | CLOSED VERIFIED |
| R06-N3 | Leases `terminal-detached` / overlay retenido | sin cambios Q15→Q16; no hay vínculo a proceso terminal ni limpieza al expirar el TTL (retención hasta stop/TTL, max 45 min) | STILL OPEN (residual documentado) |
| R06-N4 | Revocación proactiva proveedor/modelo | sin cambios; sólo Vault bloqueado/stop/sesión OAuth limpian; deshabilitar proveedor a mitad de lease se evalúa al siguiente request/TTL | STILL OPEN (residual documentado) |
| R06-N5 | Poda de registros y attach tardío | `cliLeaseRegistry` sin cambios; registros revocados/expirados permanecen en mapas; attach debe ser sincrónico | STILL OPEN (residual) |
| R06-N6 | 4 regresiones Codex en `connections.test.ts` | release idempotente; CONNECTIONS_FULL 287 PASS, los 4 tests Codex pasan; sólo quedan 3 fallos ambientales | CLOSED VERIFIED |
| B-08-N1 | Junctions en raíz/ancestros | `safePathBoundary` bloquea roots y componentes bajo bases OS; PROBE A/B/F pasan (cleaned=0, destinations unchanged). PERO base confiable `HOME`/`USERPROFILE` junction permite bypass (B-08-N10) | PARTIALLY MITIGATED |
| B-08-N2 | Temporales/backups con secretos y modo | staging `wx` + `0o600`, sin `.bak`, limpieza normal; preplant hardlink falla cerrado (PROBE E). PERO `rollbackTmp` contiene original con secreto y fallback trunca (B-08-N12); test N2 no ejerce rollback | PARTIALLY MITIGATED |
| B-08-N3 | TOCTOU en retirement | revalidación antes de staging (664-679) y antes de rename (678-680); swap en `onBeforeRename` bloqueado en sonda Q15; residuo de carrera OS en `retire`; TOCTOU de `configWriter` se evalúa en B-08-N4R | PARTIALLY MITIGATED |
| B-08-N4 | `configWriter` destinos externos | validación estática por `configWriter.ts:231` bloquea junction antes de escribir (test Q16 + mutación); PERO TOCTOU entre validación y write reproducido (B-08-N4R) y lectura sigue sin boundary (B-08-N8R) | PARTIALLY MITIGATED |
| B-08-N5 | `launchOverlay` frontera de confianza | `realHome` junction bloqueado (test Q16 + mutación); PERO manifest `realHome` normal arbitrario permite overwrite/create (B-08-N5R) y hardlinks no detectados (B-08-N11) | PARTIALLY MITIGATED |
| B-03/C | Regularización B-03 y A-03/A-04 | B-03 3 PASS/6 SKIP; #1/#2 sin cambios desde Q13; #3 narrowing conserva aserciones de no fuga/no escritura; A-03/A-04 sin cambios Q15→Q16 | CLOSED VERIFIED (C; observación de cobertura) |

### 4.3 Hallazgos nuevos / residuales identificados en Q16-N2

| ID | Hallazgo Q16-N2 | Evidencia | Estado Q16 |
| --- | --- | --- | --- |
| R01-N9 | Scanner de comentarios ingenuo en `hasUnquotedHashComment`: acepta comentarios con secretos tras apóstrofe/comilla desbalanceada; rechaza `#` legítimo en YAML block scalar/dotenv no entrecomillado/TOML multilínea | Sondas `auditq16_r01_edges.test.ts`: `note: it's fine\n# token: P` ACCEPTED; `FOO=it's # token: P` ACCEPTED; TOML triple literals ACCEPTED; YAML block scalar `# heading` REJECTED; `contents: |\n it's` etc | STILL OPEN (bypass + regresión funcional) |
| R01-N10 | Lectura de auth targets JSON no redacta campos no clasificados; lectura `.env` sobre `specLanguage` (discrepancia read/write); rechazo de claves no ASCII/compact introduce posibles falsos positivos funcionales | Probe: `codex-auth` JSON `{"value":P}` read → `leaks=true`; `dsh-credentials` JSON-like en sonda quick → `leaks=true` (YAML no-JSON → `[REDACTED]`); `OPENCODE_CONFIG` path `.env` read `FOO=P` como dotenv; `café`/`配置` write REJECTED; `signature_version`/`secretary`/`cookie_preferences` REJECTED | STILL OPEN (MEDIA, residual R01) |
| R04-N6 | `OpenClawService.syncConfig` vía `openclaw.sync_config` (viaGateway) sin barrera de migración | Probe `auditq16_r04.test.ts`: `ensureCalled=0`; `calls=["resolveOpenClawRuntime","ensureConfigDirectoryAndMigrateLegacy","readFormalConfig","applyGatewaySettings","writeValidatedConfig"]`; `result={"success":false,"message":"sentinel-writeValidatedConfig"}` | STILL OPEN (ALTA) |
| R04-N7 | `DeepSeekHarnessService.applyModel` / `selectGatewayModel` gateway sin barrera; escriben preset/settings antes de autorización | Probe: `applyResult="resolved"`, `applyEnsureCalls=0`, `writePresetCallsAfterApply=1`; `selectResult="resolved"`, `ensureCallsAfterSelect=0` | STILL OPEN (ALTA) |
| R04-N8 | `DeepSeekHarnessService.start` llama `stopOwnedProcessLocked()` antes de `ensureLegacyMigrationComplete()` | `DeepSeekHarnessService.ts:405` vs `:413`; además `start` devuelve éxito cacheado antes de barrera (`:395-403`) | STILL OPEN (MEDIA) |
| B-08-N4R | TOCTOU reproducible en `configWriter` write: validación única + `await ensureDir` antes de `atomicWriteFile` | Probe `auditq16_b08.test.ts`: hook en ensureDir sustituye `.claude` por junction; `outsideContent="{\"theme\":\"PWNED-TOCTOU\"}"`, `homeRealContent="{\"theme\":\"initial\"}"` | STILL OPEN / NEW REGRESSION de cobertura Q16 (ALTA) |
| B-08-N5R | `launchOverlay` confía en `manifest.realHome` arbitrario (no junction) | Probe manifiesto manipulado con `realHome=victimHome`: `victimContent="TAMPERED"`, `createdExists=true`, `createdContent="CREATED-BY-OVERLAY"`; `reconcileLevel` sólo valida `assertNoReparseInPathChain(realHome)` | STILL OPEN (ALTA) |
| B-08-N8R | `readCliConfigFiles` no aplica `safePathBoundary` (lectura a través de junction) | Probe: `home/.claude` junction → fuera; `readCliConfigFiles` devolvió `content="{\"theme\":\"OUTSIDE-READ\"}"` | STILL OPEN (MEDIA/ALTA) |
| B-08-N10 | Base confiable `HOME`/`USERPROFILE` puede ser junction; `collectTrustedOsBases` no valida el ancla | Probe: `process.env.HOME=USERPROFILE=home-link` (junction→outside); `retireManagedCliCredentials` limpió fuera (`cleaned` incluido home-link, `changed=true`, `stillHasSecret=false`) | STILL OPEN (condicionado a control de entorno / threat model) |
| B-08-N11 | Hardlinks no detectado por boundary; overlay comparte enlaces duros | Probe: `assertNoReparseInPathChain(hardlinkPath)` → `{ok:true}`; `buildLaunchOverlay` con alias hardlink dentro de realHome; escribir overlay cambió archivo externo (`victimAfter="CHANGED-VIA-OVERLAY"`, `sameIno=true`) | STILL OPEN (riesgo residual de modelo) |
| B-08-N12 | Rollback con fallback `ftruncateSync`+`writeSync` pierde datos si write falla; `rollbackTmp` contiene secreto original y puede persistir en crash | Probe: `rollbackTmpContainsSecret=true`, `rollbackTmpDeletedAfter=true`; tras `writeSync` simulado: `errorMessage` original, `f1Size=0`, `f1Content=""`; test Q16 N2 no ejecuta rollback (hook lanza antes del primer rename) | NEW REGRESSION (ALTA/MEDIA) |
| R01-MD | Hipótesis YAML multidocumento | probe `write-yaml-multidoc`/`leading`/`end-marker` → REJECTED invalid YAML; read → `[REDACTED_UNPARSEABLE_CONFIG]` | FALSE POSITIVE WITH EVIDENCE (descartado) |
| Gate-DOC | `git diff --check` del commit completo falla por documentos | `git diff --check c19..c679` exit 2, 559 líneas; sólo docs; `src` exit 0 | OBSERVACIÓN DE PROCESO (no seguridad) |
| Hash-LOG | SHA-256 del log no reproducible sobre blob; sí sobre worktree CRLF | blob LF `29a6d1c1…`, worktree CRLF `1e68e7ed…`, `normalizedEqual=true` | OBSERVACIÓN DE EVIDENCIA (no seguridad) |

## 5. R01 — Secret Boundary (detalle)

### 5.1 Sondas ejecutadas y cierres verificados

Se ejecutaron contra la implementación productiva Q16 (`src/main/services/cliHost/cliConfigRedaction.ts`, SHA-256 `a4a50362…`) todas las sondas de Q14/Q15 y una matriz sistemática de los 55 targets de `CLI_CONFIG_TARGET_IDS` clasificados por `CLI_CONFIG_FILE_SPECS[target].language`:

- **Sondas originales DIESEL y Q15**: las 6 de DIESEL y las 15 variantes adicionales Q15 (arrays raíz, contenedores anidados, claves separadas/plurales/sufijos/homoglifo/combinante/surrogate, TOML inline/multilínea, dotenv entrecomillado, extensiones desconocidas) quedaron **cerradas**:
  - `priorRead` (lectura) ya no devuelve `probeArbitraryTokenValue123456` en ningún caso; el peor resultado es `[REDACTED]` o `[REDACTED_UNPARSEABLE_CONFIG]`.
  - `priorWrite` (escritura) rechaza todos los casos con error de credencial/duplicado/parseo; `assertNoSecretsForCliConfigWrite` rechaza `token`/`to-ken`/`token1`/`tokens`/`myTokens`/homoglifos/combinantes/surrogate/no-ASCII; `{"credentials":{"value":P}}` y arrays quedan bloqueados.
  - Matriz de targets: los 55 targets aceptan configuración benigna en su lenguaje salvo los targets auth (por diseño); todos rechazan secreto sintético `"token": P` en escritura y ninguno lo devuelve en lectura. Se verificó el despacho por `specLanguage` (TOML targets `codex-config`, `vibe-config`, `grok-config`, `kimi-config` ya no se interpretan como YAML).
  - YAML multidocumento: probe específica → escritura `REJECTED invalid YAML`; lectura `[REDACTED_UNPARSEABLE_CONFIG]`. **FALSE POSITIVE WITH EVIDENCE** (la hipótesis de fuga multidocumento queda descartada).
- **Mutación discriminante**: al deshabilitar `if (AUTH_FILE_TARGET_RE.test(file.target))` en la escritura (`cliConfigRedaction.ts:602`), el test `[R01-N7/N3]` de Q16 falla (1/1). Los tests nuevos sí detectan la ausencia de esa protección.

### 5.2 R01-N9 — Scanner de comentarios ingenuo: bypass de escritura y falsos positivos (`STILL OPEN`, ALTA)

- **Archivo/función**: `src/main/services/cliHost/cliConfigRedaction.ts:368-387` (`hasUnquotedHashComment`), usado en `assertNoSecretsForCliConfigWrite` para TOML (`:654`), YAML (`:672`) y dotenv (`:692`).
- **Causa raíz**: el scanner recorre caracteres manteniendo un único estado de comilla (`'`, `"`, `` ` ``) y alterna en cada aparición; no entiende strings multilínea TOML (`"""`/`'''`), escalares planos YAML con apóstrofes, valores dotenv sin comillas con apóstrofes, escapes ni contexto de bloque. Un apóstrofe o comilla impar deja el estado "dentro de string" y oculta un `#` que el parser real considera comentario; a la inversa, un `#` legítimo dentro de un bloque escalar YAML o valor dotenv no entrecomillado se clasifica como comentario y se rechaza.
- **Severidad**: **ALTA**. Es un bypass del guard de escritura `write_config` para material secreto arbitrario en comentarios (el contrato Q16 declara `comments are forbidden`), y a la vez una regresión funcional sobre configuraciones legítimas.
- **Sonda reproducible** (ejecutada en `full16`, `auditq16_r01_edges.test.ts` y `auditq16_r01.test.ts`; sonda `P=probeArbitraryTokenValue123456`, sin patrón de secreto conocido):

| Caso | Target | Resultado Q16 |
| --- | --- | --- |
| `note: it's fine\n# token: P\n` | `poolside-settings` | **ACCEPTED** (comentario real con `token: P` escrito) |
| `instructions: \|\n  it's fine\n# token: P\n` | `poolside-settings` | **ACCEPTED** |
| `FOO=it's # token: P\n` | `vibe-env` | **ACCEPTED** (parser dotenv: `#` tras espacio es comentario) |
| `x = """\nhello " \n""" # token: P\n` | `codex-config` | **ACCEPTED** |
| `x = '''\nit's\n''' # token: P\n` | `codex-config` | **ACCEPTED** |
| `instructions: \|\n  # heading\n  body\n` (legítimo) | `poolside-settings` | **REJECTED** "comments are forbidden in YAML config writes" |
| `FOO=it's\n` (valor legítimo, sin comentario) | `vibe-env` | **ACCEPTED** |
| TOML inline plano con apóstrofe + comentario secreto | `codex-config` | REJECTED (este sí detecta el comentario) |
| YAML con `#` dentro de block scalar legítimo | `poolside-settings` | **REJECTED** (falso positivo) |

  Nota: un valor con prefijo conocido (`sk-…`, `Bearer …`) sigue detectándose por `hasSecretValue`, pero la clasificación estructural de campos en comentarios no ocurre; el secreto sintético arbitrario demuestra el hueco de contrato.
- **Corrección recomendada**:
  1. No usar un scanner de comillas manual. Para YAML, usar el AST/Document de `yaml` (los comentarios se pueden obtener del token stream/document con rangos) o, si se mantiene la prohibición de comentarios, eliminar comentarios re-serializando la salida canónica y validar el AST resultante; para TOML, usar el parser/lexer con posiciones de comentario o re-serializar con `stringifyToml`; para dotenv, usar el parser de líneas real (que ya distingue comentario de valor).
  2. Alternativa consistente: permitir comentarios parseados, pero escribir únicamente una versión re-serializada sin comentarios (nunca el texto crudo con comentarios) y validar todos los nodos; esto elimina tanto bypass como falsos positivos.
  3. Agregar validación de líneas de comentario residuales sobre el texto final re-serializado.
- **Criterio verificable de aceptación**: todos los casos de la tabla anterior deben (a) rechazar el comentario con secreto arbitrario en los 5 formatos/estructuras, y (b) aceptar `#` legítimo en bloque escalar YAML/dotenv/TOML multilínea cuando el parser lo clasifique como contenido (o, si se decide prohibir todo comentario, rechazar solo comentarios reales y no contenido). Pruebas permanentes en `q16ArchitecturalInvariants` o archivo Q17 con estos casos y con configuraciones reales de cada formato.

### 5.3 R01-N10 — Bordes de lectura auth, despacho `.env` y política de claves no ASCII (`STILL OPEN`, MEDIA)

- **Archivo/función**: `cliConfigRedaction.ts:522-551` (`redactFileContent`), `isSecretKey` (`:138-152`), `normalizeAsciiCompact`, `BENIGN_TOKEN_KEYS`.
- **Sub-hallazgo A — lectura de auth targets JSON no totalmente redactada**:
  - `if (AUTH_FILE_TARGET_RE.test(file.target) && !isJsonLike(filePath, trimmed)) return REDACTED_VALUE` (`:529`). Si el contenido es JSON-like (`{…}`), el flujo llega al parser estructurado y redacta sólo claves clasificadas como secretas; una clave no clasificada con secreto sintético arbitrario se devuelve tal cual. Probe: `codex-auth`, contenido `{"value":"<P>"}` → `leaks=true` (P intacto); `dsh-credentials` con forma JSON-like en la sonda mínima quick → `leaks=true` (`value: <P>`), mientras que su forma YAML no-JSON devolvió `[REDACTED]`.
  - **Corrección**: para targets de auth (`codex-auth`, `dsh-credentials`, `glm-credentials`, cualquier `AUTH_FILE_TARGET_RE`), `read_config` debe devolver siempre `REDACTED_VALUE` (redacción total) independientemente de la forma; o, como mínimo, fallar cerrado si el target es auth y el contenido no es JSON con esquema esperado. No aplicar redacción estructurada parcial a archivos de credenciales directos.
  - **Aceptación**: todas las formas (JSON, JSONC, YAML, dotenv, texto) para esos targets producen `[REDACTED]` sin ningún valor original; test paramétrico.
- **Sub-hallazgo B — despacho de lectura por extensión `.env` sobre `specLanguage`**:
  - `redactFileContent:533` usa `if (specLanguage === 'dotenv' || filePath.endsWith('.env'))`, por lo que un target con `specLanguage='json'`/`toml`/`yaml` cuya ruta termine `.env` (p. ej. `OPENCODE_CONFIG` apuntando a `opencode.env`) se interpreta como dotenv. Probe: target `opencode-config`, path `/tmp/opencode.env`, contenido `FOO=<P>\n` → salida `FOO=<P>` (tratado como dotenv) en lugar de fallar cerrado como JSON inválido; escritura en cambio usa `specLanguage` (`resolveTargetLanguage`). Es una discrepancia lectura/escritura y un debilitamiento del despacho por target.
  - **Corrección**: priorizar `specLanguage` siempre que exista (`const language = specLanguage ?? (filePath.endsWith('.env') ? 'dotenv' : …)`); si la extensión no coincide con el lenguaje del target, fail-closed (`REDACTED_UNPARSEABLE_CONFIG` / rechazar escritura). Test de extensión spoof en todos los targets.
- **Sub-hallazgo C — falsos positivos de clasificación / política no ASCII**:
  - `isSecretKey` hace fail-closed para cualquier clave con carácter no ASCII/control/surrogate: probe `{"café":"<P>"}` y `{"配置":"<P>"}` → `write` REJECTED / `read` valor redactado. Es una decisión de seguridad conservadora; no encontré claves no ASCII en los literales de configuración soportados por los targets, pero debe documentarse como limitación funcional y verificarse contra fixtures reales de cada CLI.
  - El compact matching produce falsos positivos en claves con subcadena: probe `signature_version`, `secretary`, `cookie_preferences` → REJECTED; `max_tokens`/`maxTokens`/`tokenizer` siguen permitidos (allowlist); `max_tokens` con string `P` se acepta (por diseño de allowlist). `---` (clave sólo signos) no se clasifica.
  - **Recomendación**: mantener fail-closed en no ASCII si el modelo de amenazas lo exige, pero (1) documentar explícitamente en el reporte/dossier de targets, (2) añadir round-trip de configuraciones legítimas reales de cada CLI a la matriz de tests para detectar falsos positivos, (3) evaluar allowlist/boundary de subcadenas para `signature_version`/`cookie_preferences` si existen en formatos soportados. No lo considero bloqueante por sí solo; queda como riesgo funcional a validar por DIESEL/MAGNA.
- **Aceptación R01-N10**: auth targets siempre `[REDACTED]`; discrepancia `.env` eliminada (fail-closed); fixtures legítimos de cada target pasan; falsos positivos documentados o corregidos.

## 6. B-08 — Filesystem Trust Boundary (prioridad máxima, detalle)

### 6.1 `safePathBoundary.ts` y raíces configuradas

`src/main/services/cliHost/safePathBoundary.ts` (SHA-256 `4888ffbd…`):
- `collectTrustedOsBases` (`:27-53`): reúne `os.homedir()`, `os.tmpdir()`, `process.env.HOME`, `process.env.USERPROFILE`, cada uno en forma real y lexical, ordenados por longitud descendente; la base elegida es la más profunda que contiene el `authorizedRoot`/target.
- `assertNoReparseInPathChain` (`:64-113`): valida path absoluto, NUL, `..` crudo, contención autorizada (`isWithinRootPath` `:14-25`), recorre componentes con `lstat` y rechaza `isSymbolicLink()`; comprueba `realpathSync` dentro de la base real; exige archivo regular si `requireFile`; hace `rootCheck` recursivo del `authorizedRoot` (`:84-89`).
- **Resultados de sondas B-08 sobre Q16** (archivo aislado, credenciales sintéticas; resumen de `auditq16_b08.test.ts` / `auditq16_b08_probe2.log`):

| Probe | Escenario | Resultado Q16 |
| --- | --- | --- |
| A/B/F (Q15) | `CLAUDE_CONFIG_DIR`, `OPENCODE_CONFIG` parent y default `home/.claude` como junction externa | **Bloqueado**: `cleaned=0`, `manual=["root_symlink_manual_cleanup_required","root_symlink_manual_cleanup_required"]`, `unchanged=true`; test Q16 `[B-08-N1]` PASS |
| N4 (estático) | `writeCliConfigFiles` con `home/.claude` junction | **Bloqueado** por `resolveWritePath`; test Q16 `[B-08-N4]` PASS |
| N5 (estático) | `manifest.realHome` junction | `buildLaunchOverlay`/`reconcileLaunchOverlay` bloqueados; test Q16 `[B-08-N5]` PASS |
| Mutación boundary | `assertNoReparseInPathChain` devuelve `ok:true` | Fallan 4 tests B-08 de `q16ArchitecturalInvariants` (N1, N2*, N4, N5); tests discriminantes para sus aserciones. (*N2 falla por ausencia de `stat` al mutar; no prueba el rollback.) |

**Conclusión parcial**: la frontera estática (junction/symlink preexistente) en los tres consumidores principales está corregida para raíces configuradas. Quedan los huecos operativos/TOCTOU y de confianza en consumidores descritos abajo.

### 6.2 B-08-N4R — TOCTOU reproducible en `configWriter` y lectura sin frontera (`STILL OPEN` / `NEW REGRESSION` de cobertura, ALTA)

- **Archivos/funciones**: `src/main/services/cliHost/configWriter.ts` — `resolveWritePath` valida una única vez (`:231`); `writeCliConfigFiles` lee snapshot, valida, luego `await ensureDir(...)` y `await atomicWriteFile(absPath, …)` (rama escritura) o `remove(absPath)` (rama delete); `readActiveFile`/`readCliConfigFiles` leen sin `safePathBoundary` (`:215-226`).
- **Sonda 1 — TOCTOU de sustitución entre validación y operación**:
  - Setup: home temporal real `home/.claude/settings.json` inicial; directorio externo `outside/settings.json`; `CLAUDE_CONFIG_DIR = home/.claude`; hook de prueba en `ensureDir` (sustituyó `home/.claude` real por junction a `outside` justo después de `resolveWritePath` y antes de `atomicWriteFile`).
  - Resultado reproducido: `outsideContent="{\"theme\":\"PWNED-TOCTOU\"}"`; `homeRealContent="{\"theme\":\"initial\"}"` (la escritura no llegó al archivo real inicial del home). **Escritura fuera de la raíz autorizada mediante carrera check-then-use**.
  - Modelo de amenaza: requiere un proceso local concurrente que pueda renombrar `home/.claude` y crear la junction durante el `await ensureDir` (misma capacidad que los tests B-08 ya asumen para plantar junctions estáticas). No es una hipótesis meramente teórica: la ventana es un `await` real entre la validación y la mutación; el probe controlado la ejerce determinísticamente. Queda también una ventana equivalente para `remove` y para el rollback de `writeCliConfigFiles` (snapshots).
  - **Causa**: la re-verificación "inmediatamente antes de cada mutación" no se añadió a `writeCliConfigFiles`; Q16 sólo añadió una comprobación en `resolveWritePath`, antes de `await ensureDir` y de la mutación.
  - **Recomendación**: (1) en la rama de escritura/borrado, revalidar `assertNoReparseInPathChain(absPath, {requireFile:false})` **después** de `ensureDir` y **antes** de invocar `atomicWriteFile`/`remove`; idealmente usar operaciones relativas a descriptor (Linux `openat2`/`renameat`, Windows handles nativos) para garantía sin TOCTOU; (2) evitar `await ensureDir` si el directorio ya existe (validar+escribir sin ventana) o crear temp con `wx` y rename desde el mismo handle validado; (3) aplicar el mismo boundary a la **lectura** (`readActiveFile`/`readCliConfigFiles`) o fail-closed al detectar componente reparse.
  - **Aceptación**: probe de swap durante `ensureDir` → cero cambios fuera (rechazo); swap durante `remove` → cero borrado fuera; test permanente con hook; lectura a través de junction devuelve `[REDACTED_UNPARSEABLE_CONFIG]`/error, nunca contenido externo.
- **Sonda 2 — lectura sin boundary**:
  - Con `home/.claude` junction→`outside`, `readCliConfigFiles(['claude-settings'])` devolvió `content="{\"theme\":\"OUTSIDE-READ\"}"` bajo la ruta junction (leído fuera de la raíz). La redacción R01 puede quitar campos secretos, pero el contenido no secreto y la estructura de archivos fuera del root son accesibles vía `read_config`.
  - **Corrección**: incorporar `assertNoReparseInPathChain`/handle-based read a `readActiveFile` y `readCliConfigFiles` (incluyendo las rutas derivadas de env: `CLAUDE_CONFIG_DIR`, `OPENCODE_CONFIG`, etc.). Alternativamente redirigir a `manualCleanupRequired`/error fail-closed. **Aceptación**: lectura a través de junction rechazada en todos los targets.
- **Relación con Q16 test**: `[B-08-N4]` sólo comprueba junction estática antes de `writeCliConfigFiles`; no comprueba TOCTOU ni lectura. La mutación boundary sí lo hace fallar (estática), por lo que es discriminante para lo que valida, pero no para estos huecos.

### 6.3 B-08-N5R — `launchOverlay` confía en `manifest.realHome` arbitrario (`STILL OPEN`, ALTA)

- **Archivo/funciones**: `src/main/ai/runtime/cli/launchOverlay.ts:211-258` (`reconcileLevel`), `:264-273` (`reconcileLaunchOverlay`), `:178-197` (`writeBack`). `reconcileLevel` toma `realHome = manifest.realHome!` (`:212`) y sólo valida `assertNoReparseInPathChain(realHome, {requireFile:false})` (`:213`) y luego `realCheck(... authorizedRoot: realHome)` (`:234`, `:254`). No compara `realHome` contra el home real del usuario ni contra una raíz esperada, ni valida la integridad/procedencia del manifiesto.
- **Sonda reproducible** (en `full16`, manifiesto manipulado `realHome = victimHome` — directorio normal, sin junction; `levels={'' : {'victim.txt': {method:'copy', mtimeMs, size, copy:{mtimeMs:-1,size:-1}}}}`; overlay `home/victim.txt='TAMPERED'` + `home/new.txt='CREATED-BY-OVERLAY'`):
  - `reconcileLaunchOverlay(overlayDir)`:
    - `writeBack` sobrescribió `victimHome/victim.txt` (`victimContent="TAMPERED"`).
    - `moveInto` creó `victimHome/new.txt` (`createdExists=true`, `createdContent="CREATED-BY-OVERLAY"`).
  - El archivo de víctima era un directorio normal bajo la base OS confiable (temp); `assertNoReparse` pasó porque el manifiesto es quien define `authorizedRoot`.
- **Impacto/modelo**: un `manifest.json` manipulable (el CLI gestionado corre como el mismo usuario y puede escribir en el directorio overlay/app; Q16 ya considera el manifiesto manipulado en su test N5 con junction) puede dirigir overwrite/creación/eliminación de archivos en **cualquier** directorio normal del usuario al reconciliarse; la comprobación de junction de Q16 no lo impide. Es una frontera de confianza rota en la reconciliación (el "realHome" debe derivarse de una fuente confiable, no del propio manifiesto).
- **Corrección**:
  1. No confiar en `manifest.realHome` para autorizar escritura: derivar el home real desde estado confiable de la app (mapa de lanzamientos creado en memoria/almacén protegido) o almacenar el manifiesto en un directorio con control de integridad y validar contra la lista de homes reales esperados.
  2. Validar el esquema completo del manifiesto (version, `realHome` absoluto esperado, `levels`/`shared` con `relativePath` normalizado sin `..`/absolutos, nombres de nivel permitidos) y rechazar si no coincide; no usar `manifest.levels` como autoridad de rutas.
  3. Mantener la validación `safePathBoundary` contra una raíz ancla independiente (`os.homedir`/home esperado) y revalidar inmediatamente antes de `moveInto`/`writeBack`/`unlink`.
- **Aceptación**: probe con manifiesto `realHome` apuntando a directorio normal arbitrario (sin junction) no debe modificar/crear/borrar nada en `victimHome`; test Q16 ampliado con ese caso y con `levels` maliciosos; test de manifiesto válido sigue reconciliando.

### 6.4 B-08-N12 — Rollback de `retireManagedCliCredentials`: fallo atómico y secreto transitorio (`NEW REGRESSION`, ALTA/MEDIA)

- **Archivo/funciones**: `src/main/services/cliHost/retireManagedCliCredentials.ts:713-750` (rollback), `:718` `rollbackTmp`, `:733-744` fallback descriptor, `:743` `ftruncateSync(fd,0)`, `:744` `writeSync(fd, item.original, 0, 'utf8')`, `:722` rename, `:729` unlink; staging normal `:664-679` con `flag:'wx'`/`mode:0o600`.
- **Sonda reproducible** (dos candidatos `settings.json` + `opencode.json`; `onBeforeRename` deja renombrar el primero y lanza error en el segundo; `fs.promises.rename` simulado falla sólo para `.chatsy-rollback-`; `writeSync` simulado falla):
  - `rollbackTmpContainsSecret=true` (el temp de rollback contiene el JSON original con secreto sintético `sk-probe-rollback-secret`), `rollbackTmpSeen=true`, `rollbackTmpDeletedAfter=true` (se limpia cuando el proceso sigue vivo).
  - `errorMessage="forced-second-failure"` (error original preservado, fail-closed), pero `f1Size=0` y `f1Content=""`: el fallback truncó el archivo y al fallar `writeSync` lo dejó vacío; el otro archivo quedó intacto.
  - `rollbackTmp` tiene `mode:0o600` en la llamada, pero en NTFS `mode` no equivale a ACL (permisos efectivos heredados del directorio; Q16 lo documenta como limitación de plataforma).
  - **No cubierto por test Q16**: `[B-08-N2 PROBE C]` lanza `onBeforeRename` en el **primer** item, cuando `renamed` está vacío; nunca entra al rollback ni al fallback; el test pasaría con el fallback completamente roto. Es una prueba no discriminante para la propiedad que titula ("rolls back from memory").
- **Causa raíz**: el fallback intenta restaurar in-place con `ftruncateSync` + un único `writeSync` sin comprobar bytes escritos ni mantener la atomicidad; una interrupción/crash/ENOSPC entre truncado y escritura destruye el original. Además, el temp de rollback contiene el original en claro; si el proceso muere antes del rename final no hay barrido de arranque de `.chatsy-rollback-*.tmp` y el secreto permanece en disco.
- **Recomendación**:
  1. Nunca truncar el destino en el fallback. Restaurar siempre mediante un temp completo con `flag:'wx'`/`mode 0600` + `rename` atómico con validación de handles; si el rename falla, dejar el temp o fallar cerrado sin modificar el destino (manual cleanup), no truncar.
  2. Si se conserva el fallback de descriptor, escribir con bucle de `writeSync` hasta completar, `fsync`, comprobar bytes y no truncar hasta tener una copia completa; si falla, abortar sin tocar el archivo (o restaurar con otro temp).
  3. Eliminar el original en claro del temp de rollback si se puede mantener sólo en memoria y usar una estrategia de recuperación/cleanup de `.chatsy-rollback-*.tmp` al inicio (con manejo de permisos, sin registrar contenido); o cifrar el temp de rollback con una clave de sesión/OS (si el threat model lo requiere).
  4. Añadir test real de rollback: dos archivos, fallo en `onBeforeRename` del segundo, fault injection en rename/write/truncate, verificar restauración atómica, contenido original intacto, ausencia de temp/secretos residuales.
- **Aceptación**: fallo de `writeSync`/`ftruncateSync`/rename durante rollback no deja ningún archivo truncado ni pierde contenido original; no quedan `.chatsy-rollback-*.tmp` tras error controlado; test que realmente ejercite `renamed.length>0` y verifique resultados.

### 6.5 B-08-N10 — Ancla de confianza `HOME`/`USERPROFILE` puede ser junction (`STILL OPEN`/riesgo de modelo, reproducido)

- **Función**: `safePathBoundary.ts:27-53` incluye `process.env.HOME`/`USERPROFILE` y `os.homedir()` en `trustedOsBases` y elige la ruta más larga como base; no valida que el ancla elegida no sea en sí misma un junction/symlink.
- **Sonda**: directorio `homeLink` junction→`outside`; `process.env.HOME=process.env.USERPROFILE=homeLink`; shellEnv `{HOME:homeLink, USERPROFILE:homeLink, CLAUDE_CONFIG_DIR:homeLink}`; `outside/settings.json` con `CHERRY_*`. Resultado: `retireManagedCliCredentials` limpió el archivo externo (`cleaned=[homeLink\settings.json]`, `changed=true`, `stillHasSecret=false`).
- **Causa**: el ancla "OS confiable" se toma de variables de entorno no verificadas; si el atacante controla el entorno de lanzamiento o el propio home es un alias, la contención se evalúa contra la base equivocada.
- **Clasificación**: **riesgo residual técnicamente demostrado, dependiente del modelo de amenazas**. No es un bypass de un path configurado con `CLAUDE_CONFIG_DIR` cuando el home real está sano (esos pasan las sondas A/B/F), pero no debe presentarse como garantía absoluta si `HOME`/`USERPROFILE` puede ser hostil. Requiere que DIESEL/COMMAND definan si el ancla de entorno es confiable; si no, validar también el ancla contra una fuente OS/ACL independiente y rechazar reparse en el propio ancla. Documentar explícitamente en el threat model.

### 6.6 B-08-N11 — Hardlinks (`STILL OPEN` residual de modelo)

- `safePathBoundary` no inspecciona `nlink` ni `(ino,dev)` de hardlinks; `lstat` de un hardlink es un archivo regular y pasa. Sonda: `assertNoReparseInPathChain(hardlinkPath)` → `{ok:true}`; en `full16`, `buildLaunchOverlay` con `realHome/alias.txt` hardlink a `outside-victim.txt` compartió el inodo por hardlink (Windows) y escribir en el overlay modificó el archivo externo (`victimAfter="CHANGED-VIA-OVERLAY"`).
- En Windows `share()` usa `fs.link` por diseño (fallback copy); en POSIX usa symlink para archivos y hardlinks sólo indirectamente. La explotación requiere que el atacante pueda crear un hardlink dentro de `realHome` hacia un inodo externo (en Windows/POSIX mismo usuario/volumen; `protected_hardlinks` en Linux limita). **Riesgo residual / decisión de modelo**: si el threat model considera hardlinks hostiles, rechazar `nlink>1` o copiar en lugar de hardlink; si se acepta que un hardlink dentro del home es el mismo archivo del usuario, documentarlo y no declararlo frontera infranqueable.

### 6.7 B-08 — TOCTOU de `launchOverlay`/`writeBack` y residuales de plataforma

- `writeBack` (`launchOverlay.ts:178-197`) escribe `temporary` con `wx` y `0o600` y revalida real+tmp antes de `rename`; **no valida `temporary` antes de `fs.writeFile`** (hay una ventana entre `realCheck` y la creación del temp si el directorio cambia; el rercheck posterior detecta y limpia el temp, pero pudo crearlo fuera en esa ventana — riesgo residual de TOCTOU, no reproducido determinísticamente aquí). `moveInto`/unlink de `reconcileLevel` tienen `await` entre validación y mutación (riesgo teórico residual; aplica mismo patrón que configWriter).
- **Permisos NTFS**: `mode: 0o600` en `writeFile` no garantiza ACL restrictiva en Windows; los archivos heredan ACL del directorio (normalmente perfil del usuario). No asumir equivalencia POSIX/NTFS; si la garantía requiere confidencialidad frente a otros usuarios locales en Windows, hace falta verificar ACL/DPAPI, no `mode`.
- **`retireManagedCliCredentials` normal path**: ya no crea `.bak`; temp de staging limpio `wx`/`0o600`; `assertSafePathChain` antes de staging/rename; preplant de `.tmp`/`.bak` falla cerrado (PROBE E EEXIST, víctima intacta). **Parte positiva verificada**. La limpieza de staging tras error controlado dejó `tmp`/`bak` ausentes; no se probó kill -9 real (se documenta residual de crash; no hay barrido de arranque para `.chatsy-retire-*.tmp`/`.chatsy-rollback-*.tmp`).
- **Pruebas Q16 B-08**: sólo cubren junctions estáticas en Windows (las pruebas retornan temprano en no-win32), no cubren TOCTOU, lectura, manifiesto arbitrario, ancla HOME, hardlinks, rollback real ni NTFS ACL. Cuando se ejecuten en Linux, los tests de junction no aplican y los symlinks POSIX quedan sin cobertura Q16.

### 6.8 Garantías demostrables vs mitigaciones parciales (evaluación Q16)

| Mecanismo | Plataforma | Nivel de garantía | Observación |
| --- | --- | --- | --- |
| `lstat`/`realpath` por ruta + base OS (implementación Q16 actual) | Windows/Linux Node | **Mitigación parcial** | Detecta junction/symlink preexistentes en componentes (verificado en sondas), pero no elimina TOCTOU check-use, ni valida ancla HOME/USERPROFILE, ni hardlinks, ni cubre lecturas de configWriter |
| `openat2` (`RESOLVE_BENEATH|NO_SYMLINKS|NO_MAGICLINKS`) + `openat`/`O_NOFOLLOW`/`renameat` desde fd de directorio | Linux ≥5.6 | **Garantía demostrable** | Requiere addon nativo o FFI; no hay API Node pura; el archivo temporal debe crearse `openat(dirfd, random, O_CREAT|O_EXCL|O_WRONLY, 0600)` y `renameat` en el mismo fd |
| `openat`+`O_NOFOLLOW` walk de componentes / `renameat` (macOS/BSD) | POSIX | **Garantía demostrable** (sin `openat2`) | Mismo modelo fd-relativo; verificar con tests de symlink/Junction y TOCTOU |
| `CreateFileW`(`FILE_FLAG_OPEN_REPARSE_POINT`/`BACKUP_SEMANTICS`) + `GetFinalPathNameByHandleW` + `FSCTL_GET_REPARSE_POINT` + `SetFileInformationByHandle(FileRenameInfoEx)` | Windows | **Garantía demostrable** | Sólo con addon/FFI nativo; Node `mode` no controla ACL NTFS; `O_NOFOLLOW` de Node no ofrece esta semántica |
| **Política fail-closed sin escritura automática** en Windows (retirar archivos legacy sólo como `manualCleanupRequired`, sin mutar filesystem) | Todas | **Garantía demostrable por eliminación de la operación** | Elimina write/TOCTOU/junction/ACL; el usuario limpia/rota fuera del proceso; preferible a una mitigación parcial presentada como garantía |
| `retireManagedCliCredentials` con revalidación en hooks (`:664-680`) | Windows | **Mitigación parcial** | Bloquea swap en hooks (`onBeforeRename` verificado Q15), pero queda carrera OS entre `lstat`/`rename` y el fallback trunca (B-08-N12); no es garantía de handle |
| Overlay con manifiesto no ligado a integridad | Windows/Linux | **Mitigación parcial** | Junction realHome bloqueado, pero `manifest.realHome` arbitrario pasa (B-08-N5R); los hardlinks y TOCTOU de `writeBack` quedan |

## 7. R04 — Authorization Before Side Effects (detalle)

### 7.1 Mapa de barreras en Q16

| Ruta | Efecto | Barrera Q16 | Evidencia |
| --- | --- | --- | --- |
| `CodeCliService.run` | lanza CLI | `ensureLegacyCredentialsRetired()` + assert (`CodeCliService.ts:547-549`) | preservado Q15→Q16; gate |
| `CodeCliService.openTerminal` | spawn terminal | `:730-732` al inicio del método, antes de `statSync`/validación/env/spawn | cambio Q16; código |
| `resolveCliProgram` | resolución/lanzamiento Claude, Codex, probes, AcpManagement, acpDriver, WebUIs | barrera central `:136-141`; propaga fallo | Q15 structural PASS; sin cambios Q16 |
| `localAgentCli.resolveLocalAgentCli` | lanzamiento/terminal no-login | llama `resolveCliProgram` + barrera propia | Q15 tests |
| `localAgentCli.openLocalAgentTerminal` (terminal-method) | adapter ACP | `resolveTerminalAuth`→`AcpManagement`→`resolveAcpLaunch`→`resolveCliProgram` | indirecto verificado en Q15; sólo adaptador ACP implementa `resolveTerminalAuth` |
| `HermesDashboardService.start` | stop hijo, resolveRuntime, spawn | `:106` antes de `stopOwnedProcessLocked`/resolve/spawn | Q16 test R04-N3 PASS; mutación 1 fallo |
| `OpenClawService.acquireGateway` | sync config / gateway | `:1083` antes de `syncSelectedConfig` | Q16 test R04-N4 PASS; mutación |
| `OpenClawService.startGateway` | preflight/runtime/spawn | `:1138` antes de runtime/preflight/spawn | Q16 test R04-N4 PASS; mutación |
| `OpenClawService.syncConfig` (viaGateway) | sync de config y preflight `writeValidatedConfig` | **NO llama barrera**; `:1642+` | probe R04 abajo |
| `DeepSeekHarnessService.prepareAgent` | preparación gateway | `:184` antes de operaciones | Q15/Q16 gate |
| `DeepSeekHarnessService.start` | spawn gateway | `:413` barrera; **pero** `:405` stopOwnedProcessLocked y `:395-403` retorno cacheado van **antes** | código + análisis |
| `DeepSeekHarnessService.applyModel` / `selectGatewayModel` | `applyGatewaySelection` + `writeDeepSeekHarnessAgentPreset` | **NO llaman barrera** (`:143`, `:156`, `:250`) | probe R04 abajo |
| `ensureLegacyCredentialMigrationComplete` | helper central | `retireManagedCliCredentials.ts:442-448`: si falta `CodeCliService`, sólo `assertCliCredentialMigrationNotInProgress()` (no fuerza ensure) | residual de servicio ausente; en producción registrado |

### 7.2 R04-N6 — `openclaw.sync_config` viaGateway sin barrera (`STILL OPEN`, ALTA)

- **Archivo/función**: `src/main/services/OpenClawService.ts:1642-1680` (`syncConfig`) → `syncSelectedConfig` (`viaGateway:true`); IPC `openclaw.sync_config` llama `OpenClawService.syncConfig(model, port, true)` sin chequeo previo de migración.
- **Causa raíz**: la autorización se añadió a `startGateway`/`acquireGateway` pero no a la ruta pública de sincronización de configuración; `syncConfig` resuelve `resolveGatewayModel`, ejecuta `resolveOpenClawRuntime()`, `ensureConfigDirectoryAndMigrateLegacy()`, `readFormalConfig()`, `applyGatewaySettings()`, `removeCherryProviders(...)` y `writeValidatedConfig(...)` (con preflight del CLI) aun cuando migración esté pendiente/fallida.
- **Sonda reproducible** (copia aislada `auditq16_r04.test.ts`; `CodeCliService.ensureLegacyCredentialsRetired` mock que lanza `migration-blocked`; spies privados):
  - `ensureCalled=0`.
  - `calls` registrados: `resolveOpenClawRuntime`, `ensureConfigDirectoryAndMigrateLegacy`, `readFormalConfig`, `applyGatewaySettings`, `writeValidatedConfig`.
  - Resultado `{"success":false,"message":"sentinel-writeValidatedConfig"}`; el fallo lo puso mi sentinel en `writeValidatedConfig`, tras los efectos previos.
  - En producción `writeValidatedConfig` ejerce preflight/config write sobre el home de OpenClaw (mismo home con credenciales legacy que se está migrando).
- **Corrección**: invocar `await ensureLegacyCredentialMigrationComplete()` al inicio de `syncConfig` (o de `syncSelectedConfig`) antes de resolver runtime, leer/escribir config o ejecutar preflight, manteniendo el lock; hacer que el handler/IPC devuelva `{success:false}` fail-closed sin side effects. Añadir test con `ensureLegacyCredentialsRetired` rechazando y spies en `resolveOpenClawRuntime`, `ensureConfigDirectoryAndMigrateLegacy`, `writeValidatedConfig`, `getToolSnapshots` y config writes.
- **Aceptación**: con migración denegada, `openclaw.sync_config` (directo o viaGateway) no llama runtime/preflight/sync/write; no hay spawn ni escritura de config; el test mutante que retire la barrera debe fallar.

### 7.3 R04-N7 — `deepseek_harness.apply_model` y `select_gateway_model` sin barrera (`STILL OPEN`, ALTA)

- **Archivo/funciones**: `DeepSeekHarnessService.ts:143` (`applyModel`), `:156` (`selectGatewayModel`), `:250` (`applyGatewaySelection`) → `writeDeepSeekHarnessAgentPreset` (module config). No llaman `ensureLegacyMigrationComplete` (ni `assertCliCredentialMigrationNotInProgress`).
- **Causa**: las rutas gateway de configuración (`deepseek_harness.apply_model` con `mode:'gateway'`, `deepseek_harness.select_gateway_model`) escriben el preset de agente en `settings.yaml` del DSH home (`DSH_HOME` es candidato de migración) sin pasar por la autorización de migración; pueden leer/reescribir el documento con credenciales legacy aún presentes o competir con la migración.
- **Sonda reproducible** (`auditq16_r04.test.ts`; `ensureLegacyCredentialsRetired` mock rechazando; `resolveGatewayTarget` mock; `writeDeepSeekHarnessAgentPreset` mock):
  - `applyModel`: `applyResult="resolved"`, `applyEnsureCalls=0`, `writePresetCallsAfterApply=1` (retorno resuelto; la escritura del preset ya ocurrió).
  - `selectGatewayModel`: `selectResult="resolved"`, `ensureCallsAfterSelect=0` (resuelto tras la ruta de escritura de preset vía `applyGatewaySelection`).
- **Corrección**: llamar `await ensureLegacyCredentialMigrationComplete()` al inicio de `applyModel` y `selectGatewayModel` (o dentro de `applyGatewaySelection` con un parámetro obligatorio) antes de resolver selección/escribir; fallo propagado → handler fail-closed; no invocar `writeDeepSeekHarnessAgentPreset` si la barrera falla. Añadir tests análogos a R04-N6.
- **Aceptación**: denegación de migración no escribe `settings.yaml` ni preferencias; no hay side effects; test discriminante.

### 7.4 R04-N8 — `DeepSeekHarnessService.start` para/reutiliza antes de la barrera (`STILL OPEN`, MEDIA)

- **Código**: `DeepSeekHarnessService.ts:395-403` devuelve `{success:true}` cacheado si `this.child` ya está running y coincide selection, **antes** de `ensureLegacyMigrationComplete()`; `:405` `if (this.child) await this.stopOwnedProcessLocked()` **antes** de la barrera (`:413`).
- **Impacto**: una petición de arranque con migración pendiente/fallida puede detener un proceso gestionado existente antes de que la autorización lo impida; y puede reportar éxito de un proceso ya en marcha sin reevaluar la autorización. Es un efecto sobre un proceso gestionado (no una mera comprobación local).
- **Corrección**: mover la barrera al inicio del bloque del mutex (antes del retorno cacheado si la política exige autorización para exponer el runtime, y antes de `stopOwnedProcessLocked`); o, si el retorno cacheado se considera fuera del alcance, documentarlo explícitamente y aun así barrer antes de `stopOwnedProcessLocked`. Añadir prueba con hijo fake existente + `ensure` rechazando (no debe llamar stop).
- **Aceptación**: con migración denegada no se llama `stopOwnedProcessLocked` ni se devuelve éxito de runtime; test R04 nuevo.

### 7.5 Cobertura de pruebas R04

- Los tests Q16 `[R04-N3]`/`[R04-N4]` validan Hermes.start y OpenClaw startGateway/acquireGateway; la mutación de la barrera (`ensureLegacyCredentialMigrationComplete` no-op) hizo fallar ambos (2/2) → son discriminantes para esas rutas.
- **Faltan** pruebas para `syncConfig`, `applyModel`, `selectGatewayModel`, orden stop-en-DSH y escenarios de migración en curso (paused `beforeWrite` + llamada concurrente) en las rutas nuevas. La cobertura R04-N5 sigue parcial.
- `ensureLegacyCredentialMigrationComplete` depende de `application.getExisting('CodeCliService')`; si el servicio no está registrado, sólo aplica `assertCliCredentialMigrationNotInProgress()` y la barrera no fuerza ensure. En producción es un servicio core; se documenta como residual de arranque.

## 8. R06 — Lease Lifecycle (detalle)

### 8.1 Verificación de cierres Q16

- **Codex**: `CodexSessionHost.ts` usa `spawnLocalAgentStdio(spec, false, onChildSpawned)` y adjunta el handle real al `modelBinding`; `releaseModelBinding` es idempotente (flag `modelBindingDisposed`), fallback `onTerminate` único con guard; las cuatro pruebas Codex que fallaban en Q15 ya pasan (CONNECTIONS_FULL: 287 PASS; los 4 tests `uses the bound gateway model...` / `rejects resuming...` / `starts fresh...` / etc. están en verde; los únicos 3 fallos son ambientales).
- **ACP**: `acpLaunch.ts` Q16 agrega `attachChildProcess` a todos los leases del `AcpChatGateway` combinado (`prepared.gateway` + `modelBinding`), por lo que `AcpConnection.ts` al recibir el child vía `AcpProcess`/`stdioProcess` (`onChildSpawned`) propaga el handle a cada lease. `q16ArchitecturalInvariants` `[R06-N2]` PASS; mutación que elimina `attachChildProcess` de `acpLaunch.ts` hace fallar el test (1/1). `testFiles` gate 8/8.
- **OpenClaw / DSH / Claude**: `attachChildProcess` y liberación por exit/close/error preservados de Q15; R05 ahora rechaza leases de OpenClaw/DSH no certificados (fail-closed); las rutas que aún emiten leases certificados adjuntan handle.
- **No emisiones duplicadas**: el registro (`cliLeaseRegistry`) sin cambios Q16; `issueCliLease` sólo `ApiGatewayService.issueCliLease` (`:651`); R05 tests PASS.
- **Pruebas de mutación R06**: R06-N2 test detecta la ausencia de propagación; el fix Codex está cubierto por 4 tests existentes restaurados a verde.

### 8.2 Residuales R06-N3/N4/N5 (sin cambios Q16; documentar alcance)

- **R06-N3 — `terminal-detached`**: `localAgentCli.openLocalAgentTerminal` usa `launchBinding` con `launchKind:'terminal-detached'` (sin `ChildProcess`); `LocalAgentOverlayService.retainUntilStop` retiene binding/hasta stop; TTL por defecto 30 min/máx 45 min; si el terminal se cierra/killed no hay revocación inmediata y el overlay puede quedar hasta stop/TTL. No hay cambios Q16; sigue `STILL OPEN` como riesgo residual aceptado solo si DIESEL lo delimita en el threat model.
- **R06-N4 — revocación proactiva**: en `ApiGatewayService` sólo Vault bloqueado (`revokeAllCliLeases`) y limpieza de sesión OAuth (`revokeByProvider`) revocan; deshabilitar/eliminar proveedor o modelo durante un lease activo se detecta en el siguiente request (`verify`/`resolveLiveLeaseTarget`) o al TTL, no aborta proactivamente un stream en curso. Sin cambios Q16; `STILL OPEN` residual.
- **R06-N5 — poda/attach tardío**: `cliLeaseRegistry` retiene registros revocados/expirados en `byId`/`byHash`; `hasRawTokenInMemory` escanea historial; `attachChildToRecord` comprueba `exitCode`/`signalCode` pero no puede saber de un evento `error` ya emitido si el attach no es sincrónico; el código actual adjunta sincrónicamente en los flujos cubiertos. Sin cambios Q16; `STILL OPEN` residual.
- **Recomendación**: si Q1 exige cerrar estos residuales, añadir (a) política de TTL/limpieza de overlays terminales, (b) eventos de deshabilitación de proveedor/modelo con revocación/abort, (c) poda de registros y documentar attach síncrono. Si DIESEL los acepta como fuera de alcance, deben quedar declarados en el dictamen final; no son nuevas regresiones Q16.

### 8.3 Aceptación R06 Q16

- Handles reales Codex/ACP adjuntos y probados (tests+mutación), revocación idempotente sin dobles dispose en stubs sin attach, agregación de todos los leases ACP, sin emisiones duplicadas ni huérfanos en los flujos cubiertos; mutación de attach falla el test.
- Residuales N3/N4/N5: documentados arriba; no bloquean por sí solos Q16, pero deben ser explícitamente aceptados por DIESEL.

## 9. Fallas históricas y ambientales (clasificación individual)

Todos los fallos se reprodujeron de forma independiente sobre la copia aislada Q16 y, para los cuatro históricos, también sobre mi copia Q15 (`full15`); los resultados son idénticos (mismos 4 fallos en `g0Mission024o1SecretBoundary.test.ts`), y el diff Q15→Q16 no tocó ese archivo de prueba. La antigüedad **no** se usó como justificación: cada fallo se evaluó contra el comportamiento real de las rutas Q16.

| Fallo | Archivo:línea / prueba | Resultado Q15/Q16 | Evidencia y evaluación | Clase |
| --- | --- | --- | --- | --- |
| B-04 (1.er test) | `src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts:238-294` `[B-04] rejects gateway-backed CLI run/sync` | FAIL en Q15 y Q16 (`code_cli.run accepted a gateway-backed CLI input: expected true to be false`) | La expectativa global Opción B (todo gateway-backed IPC debe lanzar IpcError) es incompatible con Q0 en `code_cli.run` normal (no resuelve claves de proveedor; `CodeCliService.run:547-549` aplica barrera; el flujo antigravity sólo con `gateway:true` usa clave local de API Gateway). **Pero** la lista de intentos incluye `openclaw.sync_config viaGateway:true` y `deepseek_harness.apply_model gateway`, y mi sonda R04 demuestra que esas rutas Q16 ejecutan efectos (runtime/preflight/write config/preset) aun con migración denegada, sin barrera (`ensureCalled=0`). Por tanto la propiedad de seguridad histórica **no es demostrablemente segura** hoy. | **B** (vulnerabilidad histórica que compromete una garantía obligatoria Q1: R04-N6/N7); la parte de rechazo total de rutas Opción B sería C una vez cerrados R04-N6/N7 |
| B-04 (2.º test) | mismo archivo `[B-04] leaves createScopedCredential...` | PASS Q15/Q16 | createScopedCredential no participa en los flujos; la migración a issueCliLease/R05 está aplicada | PASS (sin fallo; C no aplica) |
| B-11 (1.er test) | mismo archivo `:298-350` `[B-11] removes direct provider key...` | FAIL Q15/Q16; `liveRoutes` 6 y `liveHandlers` 6 (`openclaw.sync_config`, `deepseek_harness.apply_model`, `deepseek_harness.select_gateway_model`, `code_cli.read_config`, `code_cli.write_config`, `code_cli.apply_model_config`) | `code_cli.read_config`/`write_config` son rutas activas necesarias y protegidas por R01; `apply_model_config` directo falla cerrado; `openclaw.sync_config` y `deepseek_harness.apply_model/select_gateway_model` **tienen el bypass R04-N6/N7** ya reproducido. La aserción de ausencia total de rutas es Opción B, pero el conjunto retenido no es "demostrablemente seguro" por esas dos rutas. | **B** mientras R04-N6/N7 sigan abiertos; la parte de "read/write config deben existir" es C (contrato vigente) |
| B-11 (2.º test) | mismo archivo `:352-...` `[B-11] leaves bindLaunchModel, ...` | FAIL Q15/Q16; 14 objetos con símbolos (`bindLaunchModel`, `prepareGatewayLaunch`, etc.) | La prueba escanea ausencia de identificadores de la capa broker (launchBinding/OpenClaw/DSH/ACP). Esos símbolos son componentes activos y necesarios del contrato Q0/Q16; no hay una fuga de secretos implícita por su existencia. La seguridad de las rutas que los usan se evalúa en R04/R05/R01 (donde sí hay hallazgos R04-N6/N7, registrados aparte). | **C** (expectativa histórica Opción B incompatible con contrato vigente; los símbolos son capas activas del broker y no constituyen por sí mismos una fuga; la seguridad de las rutas concretas que los usan se evalúa en R04-N6/N7 y R05) |
| B-18 (2.º test) | mismo archivo `:357-...` `[B-18] removes CLI gateway constants...` | FAIL Q15/Q16; `legacySymbols` 46 objetos (p. ej. `createCliGatewayProvider`, `CLI_API_GATEWAY_PROVIDER_ID`, `GATEWAY_CAPABLE_CLI_TOOLS`) | Símbolos y rutas de gateway son parte de la arquitectura Q0/Q13 (provider gateway, allowlist restringida, broker R05); el test exige la eliminación Opción B de constantes/archivos que siguen en uso. No encontré una creación de claves/credenciales de proveedor fuera del broker certificado (`issueCliLease`) en esas rutas; sí existen los huecos R04-N6/N7 en sync, registrados en R04. | **C** (símbolos activos del broker; la expectativa de ausencia es Opción B; huecos R04 aparte) |
| B-18 (1.er test) | `[B-18] dead-code...` | PASS Q15/Q16 | (la prueba de archivos retirados/dependencias pasa) | PASS |
| connections locale | `src/main/ai/runtime/__tests__/connections.test.ts:571` | FAIL Q16: espera `does not support audio`, recibe `Este agente no admite entradas de audio…` | El mensaje proviene de `t()` con `getAppLanguage()`: `src/main/i18n/resolver.ts:70-80` usa preferencia `app.language` y si no cae al locale del sistema (`app.getLocale()`); este host es es-MX. El test asume inglés sin fijar `app.language`/locale; no es un cambio Q15→Q16 ni una fuga. | **D** (fallo ambiental/locale del host) |
| connections EPERM | `connections.test.ts:2125` | FAIL Q16: `EPERM ... symlink 'C:\Program Files\nodejs\node.exe' -> ...\node with spaces.exe` | `symlink()` en Windows requiere privilegio/Developer Mode; el entorno de auditoría no lo tiene y no se solicitó elevación. La prueba queda bloqueada por plataforma; no es un fallo del producto. | **D** (limitación ambiental Windows) |
| connections separadores | `connections.test.ts:4906` | FAIL Q16: espera `path.join(cwd,'plan.md')` (`...\plan.md`), recibe `.../plan.md` | El fixture/agente de prueba entrega separador POSIX `/` dentro de una ruta Windows; el objeto esperado usa `path.join` con `\`. Diferencia de separadores del fixture, no del producto; reproducible en Windows | **D** (limitación ambiental de plataforma/fixture) |

- No se halló un fallo nuevo tipo A en Q16: el test `g0Mission024o1SecretBoundary` y las rutas históricas tienen los mismos 4 fallos que en Q15; los cambios Q16 no introducen un nuevo fallo en esas pruebas.
- **Implicación**: B-04/B-11 no pueden cerrarse como "C" mientras R04-N6/N7 estén abiertos; esto refuerza el dictamen RETURN. B-11(2) y B-18 son C (expectativa histórica); los tres fallos de `connections` son D (ambientales) y no comprometen garantías.

## 10. Resultados exactos de pruebas y discriminación

### 10.1 Gate independiente Q16 (árbol aislado `full16`)

Comandos ejecutados con `node node_modules/vitest/vitest.mjs run … --project main --maxWorkers=1` (logs en scratchpad, hashes en §13):

| Suite | Archivos / comando resumido | Tests | Resultados exactos | Exit |
| --- | --- | --- | --- | --- |
| GATE_Q16 | 8: q0BrokerContract, q0CliBrokerPilots, g0Mission024o1Migration, q1ProductionRemediation, q13AdversarialPreAudit, q15StructuralClosure, q16ArchitecturalInvariants, launchBinding | 93 | **92 passed, 1 skipped** (57.49s) | 0 |
| B03 | `g0Mission024o1SecretBoundary.test.ts -t B-03` | 9 (filtrado) | **3 passed, 6 skipped** (7.90s) | 0 |
| G0_SECRET_BOUNDARY_FULL | `g0Mission024o1SecretBoundary.test.ts` completo | 9 | **4 failed, 5 passed** (22.30s) — ver §9 | 1 |
| CONNECTIONS_FULL | `src/main/ai/runtime/__tests__/connections.test.ts` | 291 | **3 failed, 287 passed, 1 skipped** (101.32s) — 3 ambientales §9; 4 regresiones Codex corregidas | 1 |
| REGRESSIONS_109 | auth + PdfTranslationService + ApiGatewayService (3 archivos) | 109 | **109 passed** (5.44s) | 0 |
| OAUTH_RUNTIME | OAuthRuntimeService (1 archivo) | 27 | **27 passed** (1.13s) | 0 |
| STREAMING_AND_ISOLATION | AiStreamManager ×3 + pipeStreamLoop + cherryCloudIsolation (5 archivos) | 236 | **235 passed, 1 skipped** (11.23s) | 0 |
| Typecheck node | `tsrs.cmd --noEmit -p tsconfig.node.json --composite false` | — | log vacío (0 bytes) | 0 |
| Typecheck web | `tsrs.cmd --noEmit -p tsconfig.web.json --composite false` | — | log vacío (0 bytes) | 0 |
| Oxlint | 13 archivos cambiados, `--threads=4 --deny-warnings` | 226 reglas | `Found 0 warnings and 0 errors` (8.6s) | 0 |
| Oxfmt | 13 archivos | — | `All matched files use the correct format` (2.3s) | 0 |
| Git diff --check | `git diff --check c19..c679` | — | **exit 2**, 559 líneas de avisos sólo en docs report/log; `-- src tests packages` **exit 0** | 2 (docs) / 0 (código) |
| Baseline Q15 | g0SecretBoundary completo en `full15` | 9 | **4 failed, 5 passed** (12.01s), mismos tests que Q16 | 1 |
| Q16-esperado MAGNA | — | — | Conteos de tests coinciden con el log/declaración de MAGNA; `git diff --check` y hash de log tienen las discrepancias §1 | — |

### 10.2 Pruebas de mutación de los tests arquitectónicos Q16

En la copia aislada `full16`, se sustituyó temporalmente cada protección por una versión no-op y se ejecutó el test Q16 correspondiente; se restauró el archivo desde el blob (hash verificado `full16Match=true`).

| Mutación | Archivo | Test filtrado | Resultado |
| --- | --- | --- | --- |
| Desactivar `if (AUTH_FILE_TARGET_RE.test(file.target))` en write guard | `cliConfigRedaction.ts` | `[R01-N7/N3]` | **1 failed**, exit 1 — test detecta la ausencia |
| `assertNoReparseInPathChain` devuelve `{ok:true}` siempre | `safePathBoundary.ts` | `B-08` (4 tests) | **4 failed**, exit 1 — N1/N2*/N4/N5 fallan; (*N2 falla por falta de `stat` en mutación, no prueba rollback) |
| `ensureLegacyCredentialMigrationComplete` no-op | `retireManagedCliCredentials.ts` | `R04` (2 tests) | **2 failed**, exit 1 — Hermes y OpenClaw detectan ausencia de barrera |
| Eliminar `attachChildProcess` del gateway ACP agregado | `acpLaunch.ts` | `[R06-N2]` | **1 failed**, exit 1 — test detecta ausencia de propagación |

**Conclusión**: las pruebas nuevas son discriminantes para lo que explícitamente afirman (auth guard, boundary estática, barrera Hermes/OpenClaw start, agregación ACP attach), pero **no** cubren: edge cases de comentarios R01, `syncConfig`/DSH apply/select, TOCTOU/lectura de `configWriter`, `manifest.realHome` normal arbitrario, rollback real (el test B-08-N2 lanza el hook antes del primer rename), trust-anchor HOME, hardlinks ni symlinks POSIX (los tests de junction retornan temprano fuera de win32).

## 11. Bloqueantes reales, riesgos residuales y recomendaciones

### 11.1 Bloqueantes reales (evidencia reproducible; impiden emisión favorable)

| # | Hallazgo | Severidad | Evidencia/impacto |
| --- | --- | --- | --- |
| 1 | **R01-N9** scanner de comentarios en `hasUnquotedHashComment` (bypass de secreto en comentario + falsos positivos en configs legítimas) | ALTA | Probes: `note: it's fine\n# token: P`, `FOO=it's # token: P`, TOML triple quotes + `# token: P` → ACCEPTED; YAML block scalar `#` legítimo → REJECTED |
| 2 | **R04-N6** `OpenClawService.syncConfig` (viaGateway) sin barrera de migración | ALTA | Probe: `ensureCalled=0`; `calls=["resolveOpenClawRuntime","ensureConfigDirectoryAndMigrateLegacy","readFormalConfig","applyGatewaySettings","writeValidatedConfig"]`; ruta IPC `openclaw.sync_config` activa |
| 3 | **R04-N7** DSH `applyModel`/`selectGatewayModel` gateway sin barrera; **R04-N8** DSH `start` detiene hijo y retorna cacheado antes de la barrera | ALTA / MEDIA | Probe: `applyResult="resolved"`, `applyEnsureCalls=0`, `writePresetCallsAfterApply=1`; `selectResult="resolved"`, `ensureCallsAfterSelect=0`; código `DeepSeekHarnessService.ts:405` vs `:413`, `:395-403` |
| 4 | **B-08-N4R** TOCTOU de `configWriter` (validación única + `await ensureDir` + write) y lectura sin `safePathBoundary` | ALTA | Probe con hook: `outsideContent="{\"theme\":\"PWNED-TOCTOU\"}"`, `homeRealContent="{\"theme\":\"initial\"}"`; lectura por junction devolvió `content="{\"theme\":\"OUTSIDE-READ\"}"` |
| 5 | **B-08-N5R** `launchOverlay` confía en `manifest.realHome` normal arbitrario | ALTA | Probe manifiesto: `victimContent="TAMPERED"`, `createdExists=true` en `victimHome` fuera del overlay |
| 6 | **B-08-N12** rollback `retireManagedCliCredentials` con truncado in-place + `writeSync` sin verificación; `rollbackTmp` con secreto original | ALTA/MEDIA | Probe: `writeSync` simulado deja `f1Size=0`; `rollbackTmpContainsSecret=true`; test Q16 no ejercita rollback |
| 7 | **R01-N10** lectura auth JSON no totalmente redactada; despacho `.env` de lectura sobre `specLanguage` | MEDIA | Probe `codex-auth` `{"value":P}` → P devuelto; `opencode-config` path `.env` → `FOO=P` |
| 8 | **B-04/B-11 históricos clase B** por los huecos R04-N6/N7 en el conjunto de rutas retenidas | ALTA (histórica) | Ver §9; no son clasificables C mientras R04-N6/N7 sigan abiertos |

No se incluyen como bloqueantes las hipótesis no reproducidas: la fuga YAML multidocumento se descartó con evidencia (`FALSE POSITIVE WITH EVIDENCE`), y no se afirma una explotación de carrera sin sonda que la ejerza.

### 11.2 Riesgos residuales delimitados (no bloqueantes primarios; requieren decisión/aceptación o endurecimiento)

- **B-08-N10 (ancla `HOME`/`USERPROFILE` junction)**: reproducido cuando el entorno define `HOME`/`USERPROFILE` como junction (limpieza fuera). Es una dependencia del modelo de amenazas (¿el entorno de lanzamiento es confiable?); si no lo es, validar el ancla con fuente OS/ACL independiente y rechazar reparse en la raíz.
- **B-08-N11 hardlinks**: no detectados; `buildLaunchOverlay` usa hardlinks en Windows por diseño y una escritura en overlay modifica el inodo alias externo si el usuario creó un hardlink desde el home. Requiere capacidad de crear hardlink (mismo usuario/volumen; restricciones POSIX `protected_hardlinks`). Aceptar o añadir política `nlink`/copia.
- **TOCTOU residual OS en `retire`/overlay**: las revalidaciones de Q16 son check-use en espacio de usuario; entre `lstat`/`realpath` y la syscall de rename/unlink queda ventana. No se reprodujo un bypass fuera de la ventana controlada de `configWriter`; para garantía haría falta fd/handle nativo o política sin escritura. `writeBack` no valida el temp antes de `writeFile` (se revalida después y limpia); `reconcileLevel` unlink/moveInto tienen awaits entre check y mutación.
- **Permisos NTFS**: `mode: 0o600` no controla ACL NTFS; la protección efectiva es la ACL heredada del perfil. En POSIX `0o600` es efectivo (umask/creación). No asumir equivalencia.
- **Crash cleanup**: no hay barrido de arranque de `.chatsy-rollback-*.tmp` / `.chatsy-retire-*.tmp`; un kill -9 en staging/rollback puede dejar temporales (los de rollback pueden contener el original). No se ejecutó kill real; es riesgo técnicamente demostrado por código (no hipótesis de explotación).
- **R06-N3/N4/N5**: `terminal-detached` sin revocación por salida (TTL 30/45m, retención hasta stop), revocación proactiva sólo en Vault-lock/stop/logout OAuth (deshabilitar proveedor se evalúa al siguiente request/TTL), registros históricos no podados y attach debe ser sincrónico. Sin cambios Q16; deben ser aceptados explícitamente por DIESEL o corregidos.
- **R05-N2**: `acpLaunch` sigue pasando `config.presetId` como `cliTool`; el allowlist actual bloquea los presets existentes, pero la identidad preset→perfil certificado no está explicitada; riesgo de colisión futura. `CliLeaseRegistry.issue` directo no valida perfiles (sólo usado por tests; producción pasa por `ApiGatewayService.issueCliLease`).
- **R04 helper condicional**: `ensureLegacyCredentialMigrationComplete` sólo llama `ensureLegacyCredentialsRetired` si existe `CodeCliService`; si no existe, sólo assert de flag (fail-open condicional en un contexto sin servicio; en producción registrado). DSH `start` retorno cacheado antes de barrera; ver R04-N8.
- **R01 política de claves**: fail-closed no ASCII y compact substring producen falsos positivos funcionales (`café`, `配置`, `signature_version`, `secretary`, `cookie_preferences`); no se hallaron en fixtures soportadas pero debe validarse/documentarse. Claves de sólo puntuación (`---`) no clasifican; `max_tokens` acepta string arbitrario por allowlist (comportamiento de política).
- **Cobertura de tests**: los nuevos tests son discriminantes para su aserción (4 mutaciones detectadas) pero no cubren los huecos anteriores; `[B-08-N2]` no ejercita rollback; los tests de junction B-08 retornan temprano en no-win32; POSIX symlink no validado en este host Windows (EPERM para file symlink).
- **Proceso/evidencia**: `git diff --check` del commit completo falla sólo por docs (559 líneas), `src/tests/packages` limpio; hash del log requiere CRLF de worktree. Corregir reporte/entrega y aplicar check sobre código o formatear docs.

### 11.3 Recomendaciones priorizadas para MAGNA (siguiente iteración)

**P0 — bloqueantes que requieren corrección antes de DIESEL**
1. **R01-N9**: reemplazar `hasUnquotedHashComment` por manejo de comentarios basado en parser (YAML AST/Document, TOML lexer/parser, dotenv parser) o re-serializar sin comentarios y validar el AST; tests con apóstrofes/triple quotes/blocks legítimos; sin falsos positivos/negativos.
2. **R01-N10**: redacción total de targets auth en lectura (`codex-auth`/`dsh-credentials`/`glm-credentials`), precedencia estricta de `specLanguage` sobre `.env`, pruebas paramétricas por forma/extensión y round-trip de fixtures legítimos.
3. **R04-N6/N7/N8**: insertar `ensureLegacyCredentialMigrationComplete()` al inicio de `OpenClawService.syncConfig`, `DeepSeekHarnessService.applyModel` y `selectGatewayModel`; mover barrera antes del retorno cacheado y `stopOwnedProcessLocked` en `start`; tests de denegación con spies en runtime/preflight/write/spawn/stop; actualizar y extender `q16ArchitecturalInvariants` (mutaciones).
4. **B-08-N4R**: revalidar boundary después de `ensureDir` e inmediatamente antes de `atomicWriteFile`/`remove`; idealmente operaciones relativas a descriptor (Linux `openat2`, Windows handle); aplicar boundary a `readCliConfigFiles`; tests de swap determinista y lectura por junction.
5. **B-08-N5R**: derivar `realHome` de estado confiable (no de `manifest.realHome`), validar esquema/levels/realHome esperado y añadir test con manifiesto manipulado a directorio normal arbitrario.
6. **B-08-N12**: eliminar truncado in-place; restaurar con temp completo+rename atómico (o fallo cerrado sin tocar destino); bucle/`fsync` si descriptor; barrer/recuperar `.chatsy-rollback-*.tmp` al inicio; test real de rollback con 2 archivos y fault injection.

**P1 — según decisión de DIESEL/COMMAND**
7. Definir modelo de amenaza para `HOME`/`USERPROFILE` (B-08-N10), hardlinks (B-08-N11) y NTFS ACL; si son hostiles, endurecer; si se aceptan, documentarlo en el threat model y en el dictamen DIESEL.
8. Resolver o aceptar explícitamente R06-N3/N4/N5; mapear identidad preset→perfil en R05-N2; revisar fail-open condicional del helper R04 si falta `CodeCliService`.
9. Corregir reporte MAGNA: `git diff --check` sobre docs, hash de log CRLF/LF, y afirmaciones de "sin cuestiones abiertas".

**P2 — higiene**
10. Pruebas POSIX symlink en CI Linux/macOS; matrices de configs legítimas por target; mutaciones para cada nuevo test; barrer temporales/overlays huérfanos.

## 12. Limitaciones de esta meta-auditoría

- Auditado exclusivamente el checkpoint `c679ec5c64d772f5ddd4b3525bce9ae44a62f1f5` en extracción aislada; no se modificó el worktree de MAGNA, ni código/pruebas del repositorio, ni se hizo commit/push/ZIP/publicación.
- El árbol `full16` usó `packages`/`native` del workspace principal porque el diff `main..Q16` de esos directorios y configuración es vacío; se comprobó identidad de archivos `full16Match=true` contra los blobs Q16. La primera ejecución de `typecheck:node` falló por falta de `dist` de `native/system-speech` en la extracción; tras enlazar `native`/`packages` idénticos, node y web dan exit 0 con logs vacíos. No fue un fallo de Q16.
- No se ejecutó la suite completa de todo el repositorio (miles de pruebas); se ejecutaron las suites del gate declarado y las dos suites completas adicionales (`g0Mission024o1SecretBoundary`, `connections`), más sondas propias y 4 mutaciones. Otras suites fuera de esos conjuntos quedan no probadas.
- Windows host sin privilegio de creación de symlinks (EPERM documentado en `connections.test.ts:2125`); no se validaron symlinks de archivo POSIX, WSL, Docker, Linux, macOS, mounts, UNC ni APIs nativas de handle (`openat2`/Win32). Las sondas de junction Windows sí se ejecutaron.
- Las sondas TOCTOU/fault-injection usan hooks/mocks controlados para hacer deterministas la sustitución y el fallo (p. ej., `ensureDir` mock, spies de rename/writeSync); demuestran huecos check-use y fallos de manejo de errores bajo esa capacidad de modelo, no una explotación de reloj real contra un atacante arbitrario sin esa capacidad. Se distinguió explícitamente vulnerabilidad reproducible / riesgo residual / hipótesis.
- Sin credenciales reales, Vault real, proveedores, red, UI/Electron ni elevación; todos los secretos son sintéticos. Los resultados de lectura/redacción se obtuvieron en entorno Vitest/Node, no en la app empaquetada.
- **Norton**: no se asumió falso positivo; la alerta `IDP.HELU.PSE97` y la integridad/firma de `powershell.exe` quedan pendientes de verificación independiente (sin `sigcheck`/`signtool` y con PowerShell bloqueado); se respetaron protecciones activas sin exclusiones. No impidió las pruebas Q16 (todo con cmd/Node).
- No se emite aprobación ni se sustituye la auditoría independiente de DIESEL; el dictamen es una preauditoría de cierre basada en evidencia reproducible y puede ser revisado por COMMAND/DIESEL.

## 13. SHA-256 de evidencia

- Checkpoint Git (SHA-1 de commit): `c679ec5c64d772f5ddd4b3525bce9ae44a62f1f5`; Q15: `c19a484e5d9a225963031c117b4d524d1435b1cb`.
- El SHA-256 del entregable actual se publica en el archivo hermano `docs/chatsy/Q1_MISSION_024Q16_NOVA_META_AUDIT.sha256.txt` (calculado tras la escritura final; el propio `.md` no puede autoincrustar su hash sin cambiarlo).

### 13.1 Blobs Q16 verificados (git cat-file blob)

```text
594bb6fb09a42221478aa05b70d8d58967f213862214c9d1bfca38f0a4d90f51  src/main/ai/runtime/acp/acpLaunch.ts
a9e4fe43e723345af8f720a83569393c23521e8f14b553107cc9c65cfed6774d  src/main/ai/runtime/cli/launchOverlay.ts
b40f63e9c64ff461c4d01368dc4e99a01debd4ca68e8df7ce98e7ccd8030f488  src/main/ai/runtime/codex/CodexSessionHost.ts
e733c5c7eb96327c9c583f1e184c64edb7350389cb1e7abb41fbefc030d87fb4  src/main/features/apiGateway/__tests__/q16ArchitecturalInvariants.test.ts
415a1befa6baddba635ed42d74d8f4f6bcfba7e6856f7e3b6af18801dc754f24  src/main/services/HermesDashboardService.ts
e26c6dfd93fb77f7bd9535f09179121144e0f6e635949cd78e1c7487828518f2  src/main/services/OpenClawService.ts
c94d84880e147ba2934cea98914cfde82447540c28eea0e7509f38a0a6ae834a  src/main/services/cliHost/CodeCliService.ts
a4a503629633d166dc93628600fea97d1e8efa0803a209a09c2e3a62e960f936  src/main/services/cliHost/cliConfigRedaction.ts
154e4ef93973c67cbf0640b0908b4244e40d454929583a86ef14dc482a442713  src/main/services/cliHost/configWriter.ts
4cf44d185fe705fdb0e43cdc534e21c1eb766ac0ff28876d5a7ae1ba99930630  src/main/services/cliHost/index.ts
ed1b4c2c22f17c166b8e022704f80535d1cb24dce50d339070da460f83c9af6c  src/main/services/cliHost/retireManagedCliCredentials.ts
4888ffbdaa4f5a10c5d41c6f3da1e76379bae6605c6b04a0766ec5b378791e7a  src/main/services/cliHost/safePathBoundary.ts
df956db3c1a5f693418b5ed8edca0121798b301bd80d36235b1d83e3e1d6fefc  src/shared/ipc/schemas/codeCli.ts
171bb8fbabaa8e3de589643f83ac9507b7847195e19df95aee19e5e5ffca96c8  docs/chatsy/Q1_MISSION_024Q16_STRUCTURAL_REPORT.md
29a6d1c1ef6cd479b706d30eb522d934620bb9994df413b4492224ff6ea24d7f  docs/chatsy/Q1_MISSION_024Q16_TEST_LOG.txt (blob LF)
1e68e7ed89fa6f2ef5c61e8f04bff414cfb901fe6e7356a28b3c197011b7e5f3  docs/chatsy/Q1_MISSION_024Q16_TEST_LOG.txt (worktree CRLF; declarado)
```

### 13.2 Hashes de logs/sondas en scratchpad (evidencia de ejecución)

```text
d6539cbc8f87d9cc680d238d3b6e8cf90631c49b7f2490bc9cdb9a38e60f3271  audit16_gate.log
dc155ed2dfe9ab3b8c2063ab59e54a8b5edd73e84784221a310f68506eb74e46  audit16_b03.log
abb10ba87a7ba04587335ea613092c8a0fe8f08eabf53dc47886c98324645aa3  audit16_secret_full.log
cf967b069a54871748d1896afa5b422aeb95e5f84f70db94b836a5eaf805201f  audit16_connections_full.log
430b1e1dd12e30dabd8b78e5234d598d698b85c25aa360113d7d491708fcb8be  audit16_reg109_fixed.log
f4e3404f010b294f53d6a23c3391a9f9b308bb4ad92a32ded2b7cdfa38c0a295  audit16_oauth_fixed.log
633eb81cb4e646583eeae1cf7df26f1c63b85a89f2231eee8d37d29c62cb66e1  audit16_streams_fixed.log
d985c187681d1a40fbf662ad30d8cdc8ad783f1e51a6d5e1b26ca90575a7773e  audit16_r01_probe.log
eba10dc424cc88a053d349d46348a374013a618b919f0aa0d74346da8559eb10  audit16_r01_edges.log
8f15fc75a0d81edf30d5de988d020d06507f6996fd569e8c2e4c410018a90257  audit16_r01_md.log
f6b7f0298e13f33481aa096f0be7da0b600fb0ebb079139df7068afe88a7a936  audit16_b08_probe.log
efce8b0ed8c100343e8161b72609ce7221dd3d8ab2550d6901ec290dca866564  audit16_b08_probe2.log
e929f540564258425d7ab4f54cfc25698b77c15a31d88cc984255299cb43c1ea  audit16_r04_probe.log
a1e574d51d3f06e0427b4cbc5e889e07ca59368d662ff93650a84235e2c4a352  audit16_mutations.log
aed7650ef234d347755409bacfc3ecbfab1816cc6572b22999b15862d9de82f7  audit16_secret_q15_baseline.log
0ebeab072d83888a79e68703d69b6a183a07ab099e1e22478b437b6c85d39246  audit16_oxlint.log
ea6f118f6fab39edeaad23e4d04741d67d2c92d5c76bab91b8b62b0d00816930  audit16_oxfmt.log
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  audit16_ts_node.log (vacío)
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  audit16_ts_web.log (vacío)
0a8b8ff04aad7f7a18c30c3c09bb453595bfba39b12f2d0ca14bbbb0628a2fda  audit16_r01_quick.log
73a2c46a22cf339ce58f1bdea0a1fba94c91e54ff926c0a5e7ad08c033f406ed  auditq16_r01_quick.test.ts
fe09bfbe0e5b145bb51f85d2518249f4c936de163066080986e8d721bf6306bc  auditq16_r01.test.ts
e7b36c9f7ec8cb5b0e0e07e9d525ff7ad5b8ef4237f9f2870d4c70f27ff8c50e  auditq16_r01_edges.test.ts
eb2198abf96c4613fbce39f8ce7287b796da7ae9ca24bd7110d589100fecf59a  auditq16_b08.test.ts
ff1d6d285ec3d09eee9ecf87107c7ff94f7770ef4c57ae13923e074d6cf5b0ea  auditq16_r04.test.ts
1719249a49479812a4f70fe99c4a63d940b6e8c393724671572e1cabc4efe1f2  run_q16_mutations.mjs
b8a8ad1b5dc1f6f6fc142207c8890019be63ffa025a9073cd7f5ad5ffe4d0eec  docs/chatsy/Q1_MISSION_024Q15_NOVA_META_AUDIT.md (workspace principal)
```

- SHA-256 del reporte MAGNA = `171bb8fb…` (blob y worktree); log = `1e68e7ed…` (worktree CRLF) / `29a6d1c1…` (blob LF, normalizado equivalente); Q15 meta-audit = `b8a8ad1b…`; verificado.
- Los archivos de sonda temporales residen únicamente en scratchpad (`full16/src/main/features/apiGateway/__tests__/auditq16_*.test.ts`) y no en el repositorio; su lógica esencial está en Apéndice A.

## Apéndice A — Sondas reproducibles (esencia)

### A.1 Comandos de suites (desde `full16` aislado)

```text
# GATE_Q16 (8 archivos -> 92 PASS / 1 SKIP)
node node_modules/vitest/vitest.mjs run \
 src/main/features/apiGateway/__tests__/q0BrokerContract.test.ts \
 src/main/services/cliHost/__tests__/q0CliBrokerPilots.test.ts \
 src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts \
 src/main/features/apiGateway/__tests__/q1ProductionRemediation.test.ts \
 src/main/features/apiGateway/__tests__/q13AdversarialPreAudit.test.ts \
 src/main/features/apiGateway/__tests__/q15StructuralClosure.test.ts \
 src/main/features/apiGateway/__tests__/q16ArchitecturalInvariants.test.ts \
 src/main/ai/runtime/cli/__tests__/launchBinding.test.ts \
 --project main --maxWorkers=1

# B03 (3 PASS / 6 SKIP)
node node_modules/vitest/vitest.mjs run src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts -t B-03 --project main --maxWorkers=1
# Secret boundary completo (4 FAIL / 5 PASS; Q15 y Q16 igual)
node node_modules/vitest/vitest.mjs run src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts --project main --maxWorkers=1
# Connections completo (3 FAIL ambientales / 287 PASS / 1 SKIP)
node node_modules/vitest/vitest.mjs run src/main/ai/runtime/__tests__/connections.test.ts --project main --maxWorkers=1
# Regresiones 109
node node_modules/vitest/vitest.mjs run \
 src/main/features/apiGateway/middleware/__tests__/auth.test.ts \
 src/main/services/__tests__/PdfTranslationService.test.ts \
 src/main/features/apiGateway/__tests__/ApiGatewayService.test.ts --project main --maxWorkers=1
# OAuth 27
node node_modules/vitest/vitest.mjs run src/main/services/oauth/runtime/__tests__/OAuthRuntimeService.test.ts --project main --maxWorkers=1
# Streaming/aislamiento 235 PASS / 1 SKIP
node node_modules/vitest/vitest.mjs run \
 src/main/ai/streamManager/__tests__/AiStreamManager.test.ts \
 src/main/ai/streamManager/__tests__/AiStreamManager.dispatch.test.ts \
 src/main/ai/streamManager/__tests__/AiStreamManager.pause.test.ts \
 src/main/ai/streamManager/__tests__/pipeStreamLoop.test.ts \
 src/main/services/cherryCloud/__tests__/cherryCloudIsolation.test.ts --project main --maxWorkers=1
# Typechecks / calidad
node_modules\.bin\tsrs.cmd --noEmit -p tsconfig.node.json --composite false
node_modules\.bin\tsrs.cmd --noEmit -p tsconfig.web.json --composite false
node_modules\.bin\oxlint.cmd --threads=4 --deny-warnings <13 archivos cambiados>
node_modules\.bin\oxfmt.cmd --check <13 archivos cambiados>
git -C C:\Azuara\Chatsy\ Studio diff --check c19a484e5d9a225963031c117b4d524d1435b1cb c679ec5c64d772f5ddd4b3525bce9ae44a62f1f5 -- src tests packages
```

### A.2 R01 — casos borde de comentarios (Vitest aislado; resultado Q16)

```ts
const P = 'probeArbitraryTokenValue123456'
// assertNoSecretsForCliConfigWrite([{ target, content }])
// (resultados exactos en §5.2)
[
  ['poolside-settings', `note: it's fine\n# token: ${P}\n`],                 // ACCEPTED (bypass)
  ['poolside-settings', `instructions: |\n  it's fine\n# token: ${P}\n`],     // ACCEPTED
  ['vibe-env',          `FOO=it's # token: ${P}\n`],                          // ACCEPTED
  ['codex-config',      `x = """\nhello " \n""" # token: ${P}\n`],            // ACCEPTED
  ['codex-config',      `x = '''\nit's\n''' # token: ${P}\n`],                // ACCEPTED
  ['poolside-settings', `instructions: |\n  # heading\n  body\n`],            // REJECTED (falso positivo)
]
// Matriz por target: CLI_CONFIG_TARGET_IDS/CLI_CONFIG_FILE_SPECS; benigno por lenguaje y secreto token P.
// Auth target JSON: {"value":P} -> read contiene P (STILL OPEN); OPENCODE_CONFIG .env -> parse dotenv (STILL OPEN).
```

### A.3 B-08 — sonda aislada (resumen reproducible)

- Mocks de módulo: `vi.mock('@main/utils/shellEnv', getRawShellEnv→envFalso)`; `ensureDir` wrapper para inyectar el swap entre validación y escritura en `configWriter`.
- Junction Windows sin elevación: `fs.symlinkSync(outside, link, 'junction')` (equivale a `mklink /J`).
- Probe configWriter TOCTOU: `writeCliConfigFiles(CodeCli.CLAUDE_CODE, [{target:'claude-settings', content:'{"theme":"PWNED-TOCTOU"}'}])` con `CLAUDE_CONFIG_DIR=home/.claude`; hook `ensureDir` renombra `.claude` a `.claude-old`, crea junction a `outside`, y devuelve; resultado observado: `outsideContent="{\"theme\":\"PWNED-TOCTOU\"}"`, `homeRealContent="{\"theme\":\"initial\"}"`.
- Probe overlay manifest: `overlayDir/manifest.json` con `realHome=victimHome` normal, `levels['']` con `victim.txt` entry cuyos `mtimeMs/size` coinciden; overlay `home/victim.txt='TAMPERED'`, `home/new.txt='CREATED-BY-OVERLAY'`; `reconcileLaunchOverlay(overlayDir)` → victim sobrescrito y nuevo archivo creado.
- Probe rollback: dos candidatos vía `CLAUDE_CONFIG_DIR`/`OPENCODE_CONFIG`; `onBeforeRename` lanza error en el segundo; `fs.promises.rename` falla sólo para `.chatsy-rollback-`; `writeSync` falla; observado `rollbackTmpContainsSecret=true`, `f1Size=0`, `errorMessage='forced-second-failure'`.
- Probe trust anchor: `homeLink` junction→`outside`; `process.env.HOME=process.env.USERPROFILE=homeLink` y shellEnv `{HOME,USERPROFILE,CLAUDE_CONFIG_DIR:homeLink}`; `retireManagedCliCredentials` limpió el archivo externo (`changed=true`, `stillHasSecret=false`).
- Probe hardlink: `fs.linkSync(outsideVictim, path.join(realHome,'alias.txt'))`; `buildLaunchOverlay(... realHome ...)`; escribir en overlay alias → fuera cambia.
- Probe configWriter read: `readCliConfigFiles(['claude-settings'])` con `home/.claude` junction→outside → devuelve `{"theme":"OUTSIDE-READ"}`.
- Números completos y JSON de resultados en `audit16_b08_probe2.log` (SHA-256 `efce8b0e…`), `audit16_r04_probe.log` (`e929f540…`), `audit16_r01_edges.log` (`eba10dc4…`).

### A.4 R04 — sonda de sincronización sin barrera (resumen reproducible)

```ts
// full16, Vitest; mocks de CodeCliService.ensureLegacyCredentialsRetired -> rechaza
const openclaw = new OpenClawService()
vi.spyOn(openclaw as any, 'resolveGatewayModel').mockReturnValue({ uniqueModelId: 'deepseek::gpt-5' })
vi.spyOn(openclaw as any, 'resolveOpenClawRuntime').mockImplementation(async () => { calls.push('resolveRuntime'); return fakeRuntime })
// ... spies en ensureConfigDirectoryAndMigrateLegacy, readFormalConfig, applyGatewaySettings, writeValidatedConfig
const result = await openclaw.syncConfig('deepseek::gpt-5', undefined, true)
// Resultado observado: ensureCalled=0; calls=["resolveOpenClawRuntime","ensureConfigDirectoryAndMigrateLegacy","readFormalConfig","applyGatewaySettings","writeValidatedConfig"]
// result = {"success":false,"message":"sentinel-writeValidatedConfig"}; el fallo lo provoca el sentinel en writeValidatedConfig.
// DeepSeekHarnessService.applyModel/selectGatewayModel: applyResult/selectResult="resolved"; applyEnsureCalls=0; writePresetCallsAfterApply=1; ensureCallsAfterSelect=0.
```

### A.5 Mutaciones (script `run_q16_mutations.mjs` en scratchpad)

Las cuatro mutaciones se ejecutaron sobre `full16` con restauración desde blob y hash verificado:
- `cliConfigRedaction.ts` auth guard no-op → `[R01-N7/N3]` 1 failed.
- `safePathBoundary.ts` retorno ok universal → 4 tests B-08 failed.
- `retireManagedCliCredentials.ts` `ensureLegacyCredentialMigrationComplete` no-op → 2 tests R04 failed.
- `acpLaunch.ts` `attachChildProcess` renombrado → `[R06-N2]` 1 failed.
Resultado completo en `audit16_mutations.log` (`a1e574d5…`).

---

## 14. Dictamen final

**RETURN TO MAGNA**

Existen bloqueantes reproducibles y huecos de cobertura que impiden considerar a Q16 listo para la auditoría final de TAKESHIRO DIESEL. No se aprueba Q1, G2/G5 ni G7. El detalle anterior constituye la evidencia reproducible, las limitaciones y las recomendaciones priorizadas para la siguiente iteración de MAGNA; se entrega a COMMAND y se detiene aquí.

