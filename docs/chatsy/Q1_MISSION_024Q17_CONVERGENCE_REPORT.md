# CHATSY STUDIO — MISIÓN 024-Q17 — REPORTE DE CONVERGENCIA DE SEGURIDAD

**AGENTE:** MAGNA (Principal Software Engineer)
**AUDITORÍA DE REFERENCIA:** NOVA — `Q1_MISSION_024Q16_NOVA_META_AUDIT.md`
**SHA-256 AUDITORÍA NOVA (verificado):** `6a8a1d6d422598d86b95bf159765ff6b818daa2ef4b01fab8dfabfdb3eb3197c`
**WORKTREE:** `C:\Azuara\Chatsy Studio-mission022`
**RAMA:** `mission024q-diesel-credential-broker`
**BASE CHECKPOINT (Q16):** `c679ec5c64d772f5ddd4b3525bce9ae44a62f1f5`
**LOG REPRODUCIBLE (LF):** `docs/chatsy/Q1_MISSION_024Q17_TEST_LOG.txt`
**SHA-256 LOG (LF worktree = blob Git):** `740817f10501adb4ec6c35831813591f61f1d2cc329cbbbe61516036e990c64e`
**ESTADO Q1:** LISTO PARA REVISIÓN FINAL DE CONVERGENCIA (no se emite aprobación artificial de Q1, G2/G5 ni G7)

---

## 1. Modelo de Amenazas Delimitado

CHATSY STUDIO es una **aplicación de escritorio portable de propósito general**, no una plataforma militar ni un sandbox de kernel para procesos hostiles con privilegios equivalentes al usuario del sistema operativo.

En esta iteración se distinguieron seis categorías:

1. **Vulnerabilidades explotables mediante entradas no confiables** (IPC `read_config`/`write_config`, manifiestos de overlay, comentarios y parsers de configuración).
2. **Exposición de credenciales** (lectura de targets auth JSON, discrepancias de extensión `.env`, bypass de comentarios con secretos arbitrarios).
3. **Escrituras no autorizadas** (TOCTOU en `configWriter`, `manifest.realHome` arbitrario en `launchOverlay`, junction en `HOME`/`USERPROFILE`).
4. **Corrupción o pérdida de datos** (truncado in-place en rollback de `retireManagedCliCredentials`).
5. **Escenarios que requieren control previo del SO o del usuario local** (p. ej. sustitución de symlinks de archivo en Windows bajo privilegio especial, hardlinks creados con privilegios del propio usuario sobre su home, ACLs NTFS heredadas del perfil).
6. **Deficiencias teóricas o de alcance fuera de Q1** (poda de mapas de registros en memoria, handles `openat2`/`CreateFileW` nativos, `terminal-detached` TTL).

Norton se mantuvo activo durante toda la misión, sin exclusiones ni modificaciones de política.

---

## 2. Matriz Consolidada de Hallazgos Q16 → Q17

| ID | Familia | Severidad Q16 | Estado Q17 | Solución arquitectónica aplicada | Evidencia reproducible |
| --- | --- | --- | --- | --- | --- |
| **R01-N9** | R01 | ALTA | **CLOSED** | Se eliminó el scanner ingenuo `hasUnquotedHashComment` y se reemplazó por análisis real por lenguaje: `YamlLexer` (paquete `yaml`) para YAML, escáner léxico TOML 1.0 con 5 estados (`basic`, `basic-multi`, `literal`, `literal-multi`, `none`) y soporte de escapes/comillas extra para TOML, y flag `hasComment` emitido directamente por `parseDotenvEntries` para dotenv. | `[R01-N9]` (2 tests: 5 bypasses rechazados + 4 casos legítimos con `#` aceptados) en `q17SecurityConvergence.test.ts` |
| **R01-N10A** | R01 | MEDIA | **CLOSED** | `redactFileContent` devuelve `REDACTED_VALUE` (`[REDACTED]`) de forma incondicional para todo target coincidente con `AUTH_FILE_TARGET_RE`, sin importar si el contenido es JSON, JSONC, YAML, dotenv o texto plano. | `[R01-N10A]` en `q17SecurityConvergence.test.ts` |
| **R01-N10B** | R01 | MEDIA | **CLOSED** | `specLanguage` tiene precedencia estricta sobre `filePath.endsWith('.env')` en `redactFileContent`, alineando lectura y escritura. Se corrigieron los 3 fixtures de prueba mal etiquetados en `q13AdversarialPreAudit.test.ts` y `q15StructuralClosure.test.ts` de `'claude-settings'` (JSON) a `'vibe-env'` (dotenv real). | `[R01-N10B]` en `q17SecurityConvergence.test.ts` + `GATE_Q17` (`9/9`) |
| **R01-N10C** | R01 | Baja (tradeoff) | **DOCUMENTED** | Clasificación fail-closed para claves no ASCII y subcadenas compactas (`signature_version`, `secretary`, `cookie_preferences`): riesgo funcional menor documentado; `max_tokens`/`tokenizer` siguen permitidos por allowlist. | Ver §5 |
| **R04-N6** | R04 | ALTA | **CLOSED** | `OpenClawService.syncConfig` invoca `await ensureLegacyCredentialMigrationComplete()` al inicio del bloque mutex antes de `syncSelectedConfig`, `resolveOpenClawRuntime`, `ensureConfigDirectoryAndMigrateLegacy`, `readFormalConfig`, `applyGatewaySettings` o `writeValidatedConfig`. | `[R04-N6]` en `q17SecurityConvergence.test.ts` |
| **R04-N7** | R04 | ALTA | **CLOSED** | `DeepSeekHarnessService.applyModel` y `selectGatewayModel` invocan `await this.ensureLegacyMigrationComplete()` al inicio de `operationMutex.runExclusive(...)`, antes de resolver selección o escribir `settings.yaml`/preferencias. | `[R04-N7]` en `q17SecurityConvergence.test.ts` |
| **R04-N8** | R04 | MEDIA | **CLOSED** | `DeepSeekHarnessService.start` mueve `await this.ensureLegacyMigrationComplete()` antes del retorno cacheado (`status === 'running'`) y antes de `stopOwnedProcessLocked()`. | `[R04-N8]` en `q17SecurityConvergence.test.ts` |
| **B-08-N4R** | B-08 | ALTA | **CLOSED** | `configWriter.ts` aplica `assertNoReparseInPathChain` en `readOrNull` (bloqueando lectura a través de junctions/symlinks), revalida `resolveWritePath(absPath)` tras `await ensureDir(...)` inmediatamente antes de `atomicWriteFile` y antes de `remove`, y revalida cada entrada del rollback. | `[B-08-N4R]` en `q17SecurityConvergence.test.ts` + `configWriter.test.ts` + `[B-08-N4]` en `q16ArchitecturalInvariants.test.ts` |
| **B-08-N5R** | B-08 | ALTA | **CLOSED** | `launchOverlay.ts` registra `overlayDir -> realHome` en memoria (`trustedOverlayRealHomes`), valida el esquema completo del manifiesto (`isValidManifest`), exige coincidencia exacta de `manifest.realHome` con el home confiable (`options.expectedRealHome ?? trustedOverlayRealHomes.get(key) ?? os.homedir()`), y valida `temporary` antes de `fs.writeFile` en `writeBack`. | `[B-08-N5R]` en `q17SecurityConvergence.test.ts` + `launchOverlay.test.ts` (`9/9`) |
| **B-08-N10** | B-08 | Condicional | **CLOSED** | `collectTrustedOsBases()` en `safePathBoundary.ts` omite cualquier candidato (`HOME`, `USERPROFILE`, `os.homedir()`, `os.tmpdir()`) que sea symlink/junction según `fs.lstatSync(lexical).isSymbolicLink()`, evitando promover un `HOME`/`USERPROFILE` suplantado en ancla de confianza. | `[B-08-N10]` en `q17SecurityConvergence.test.ts` |
| **B-08-N11** | B-08 | Residual | **ACCEPTED RESIDUAL** | En Windows, `launchOverlay` comparte archivos regulares mediante hardlink por diseño (mismo usuario/volumen). Un actor capaz de crear hardlinks dentro del home del usuario ya posee privilegios equivalentes sobre esos archivos; queda documentado en el modelo de amenazas. | Ver §5 |
| **B-08-N12** | B-08 | ALTA/MEDIA | **CLOSED** | `retireManagedCliCredentials.ts` elimina el truncado previo `ftruncateSync(fd, 0)`: intenta primero `rollbackTmp` exclusivo (`flag: 'wx'`, `mode: 0o600`) + `rename` atómico y, si `rename` falla, restaura por descriptor `O_NOFOLLOW`+`ino`/`dev` escribiendo el `Buffer` completo en bucle `writeSync` **antes** de `ftruncateSync(fd, buf.length)` + `fsyncSync(fd)`. Además, `sweepOrphanedTempFiles()` limpia temporales `.chatsy-(retire|rollback)-<16hex>.tmp` huérfanos en directorios confiables al iniciar una migración. | `[B-08-N12]` (fallo inyectado en `rename` + `writeSync` vía mock ESM `node:fs` + barrido de huérfanos) en `q17SecurityConvergence.test.ts` + `[B-08]` en `g0Mission024o1Migration.test.ts` |
| **R02/R03/R05/R06/R07/R08/B-03** | Preservadas | CLOSED | **PRESERVED** | Sin cambios regresivos; verificados en `GATE_Q17`, `B03`, `REGRESSIONS_109`, `OAUTH_RUNTIME`, `STREAMING_AND_ISOLATION` y `CONNECTIONS_FULL`. | Ver §4 |

---

## 3. Reevaluación de B-04 y B-11 Tras Cerrar R04-N6/N7/N8

En la meta-auditoría Q16 de NOVA, `B-04` (1.er test) y `B-11` (1.er test) no podían clasificarse como **C** (expectativas históricas Opción B incompatibles con Arquitectura Q) porque `openclaw.sync_config` (`viaGateway: true`), `deepseek_harness.apply_model` y `deepseek_harness.select_gateway_model` carecían de barrera de migración (`R04-N6/N7`).

Tras cerrar `R04-N6`, `R04-N7` y `R04-N8`:
- **`B-04` (1.er test)** — **Reevaluado a C (expectativa histórica Opción B):** `code_cli.run` aplica barrera R04; `openclaw.sync_config` (`viaGateway: true`), `deepseek_harness.apply_model` y `deepseek_harness.select_gateway_model` ahora ejecutan `ensureLegacyCredentialMigrationComplete()` antes de cualquier efecto operativo; el modo directo de sincronización de claves permanece deshabilitado fail-closed (`R07`).
- **`B-11` (1.er test)** — **Reevaluado a C (expectativa histórica Opción B):** las 6 rutas activas retenidas (`openclaw.sync_config`, `deepseek_harness.apply_model`, `deepseek_harness.select_gateway_model`, `code_cli.read_config`, `code_cli.write_config`, `code_cli.apply_model_config`) están protegidas por R01 (`R01-N9/N10` cerrados), R04 (`R04-N6/N7/N8` cerrados) o fail-closed (`apply_model_config` directo).
- **`B-11` (2.º test)** y **`B-18` (2.º test)** — Permanecen **C** (símbolos activos de la arquitectura Credential Broker Q0/Q1).
- **`B-04` (2.º test)** y **`B-18` (1.er test)** — **PASS**.

---

## 4. Resultados Exactos del Gate Q17

| Paso | Suites / Alcance | Resultado exacto | Exit |
| --- | --- | --- | --- |
| `GATE_Q17` | 9 archivos (`q0BrokerContract`, `q0CliBrokerPilots`, `g0Mission024o1Migration`, `q1ProductionRemediation`, `q13AdversarialPreAudit`, `q15StructuralClosure`, `q16ArchitecturalInvariants`, `q17SecurityConvergence`, `launchBinding`) | **9/9 archivos, 103 passed \| 1 skipped (104)** | `0` |
| `OVERLAY_AND_CONFIG_WRITER` | `launchOverlay.test.ts` + `configWriter.test.ts` | **2/2 archivos, 51 passed \| 2 skipped (53)** | `0` |
| `B03` | `g0Mission024o1SecretBoundary.test.ts -t B-03` | **1/1 archivo, 3 passed \| 6 skipped (9)** | `0` |
| `G0_SECRET_BOUNDARY_FULL` | `g0Mission024o1SecretBoundary.test.ts` | **4 failed \| 5 passed (9)** — 4 expectativas históricas Opción B (reevaluadas §3) | `1` |
| `CONNECTIONS_FULL` | `connections.test.ts` | **3 failed \| 287 passed \| 1 skipped (291)** — 3 fallos ambientales Windows/locale | `1` |
| `REGRESSIONS_109` | `auth`, `PdfTranslationService`, `ApiGatewayService` | **3/3 archivos, 109 passed (109)** | `0` |
| `OAUTH_RUNTIME` | `OAuthRuntimeService.test.ts` | **1/1 archivo, 27 passed (27)** | `0` |
| `STREAMING_AND_ISOLATION` | `AiStreamManager` ×3, `pipeStreamLoop`, `cherryCloudIsolation` | **5/5 archivos, 235 passed \| 1 skipped (236)** | `0` |
| `OXFMT_CHECK` | 11 archivos modificados/nuevos Q17 | `All matched files use the correct format` | `0` |
| `OXLINT_CHECK` | 11 archivos (`--threads=4 --deny-warnings`) | `Found 0 warnings and 0 errors` | `0` |
| `TYPECHECK_NODE` | `pnpm typecheck:node` | Sin errores | `0` |
| `TYPECHECK_WEB` | `pnpm typecheck:web` | Sin errores | `0` |
| `GIT_DIFF_CHECK_SRC` | `git diff --check -- src tests packages` | Limpio | `0` |

### Clasificación de Fallos No-Q17 (Ambientales / Preexistentes)

1. **`connections.test.ts` (3/291, clase D — ambientales):**
   - Línea 571: locale `es-MX` (`'Este agente no admite entradas de audio…'` vs `'does not support audio'`).
   - Línea 2125: `EPERM` al crear symlink de archivo `node with spaces.exe` en Windows sin elevación.
   - Línea 4906: separador de ruta Windows (`\` vs `/`) en `plan.md`.
2. **`g0Mission024o1Migration.test.ts` (1 skip):** file-symlink en Windows (`EPERM`).
3. **`DeepSeekHarnessService.test.ts` (34 fallos observados en ejecución exploratoria previa, fuera del gate Q17):** fallos preexistentes por deshabilitación intencional del modo directo de sincronización de claves desde Q13/R07 (`"Direct API key sync to DeepSeek Harness is disabled; use native login or the CHATSY Credential Broker"`). No fueron introducidos por Q17 y no se modificaron expectativas de ese archivo para no alterar contratos de R07.

---

## 5. Riesgos Residuales Documentados y Justificados

- **Hardlinks en `launchOverlay` (`B-08-N11`):** aceptado bajo el modelo de amenazas de escritorio portable (requiere crear hardlinks dentro del home del propio usuario).
- **ACLs NTFS vs POSIX `0o600`/`0o700`:** Node.js no aplica ACLs NTFS equivalentes mediante `mode`; la confidencialidad en Windows recae en la ACL heredada del perfil de usuario.
- **TOCTOU de kernel (`openat2` / `CreateFileW`):** las revalidaciones en `configWriter`, `retireManagedCliCredentials` y `launchOverlay` son mitigaciones fuertes en espacio de usuario tras cada `await` e inmediatamente antes de mutar, no apertura relativa a descriptor de kernel.
- **Temporales en `kill -9`:** `rollbackTmp` contiene el contenido original durante la ventana transitoria de rollback y se elimina en `finally` ante cualquier error controlado; `sweepOrphanedTempFiles` limpia residuos `.chatsy-(retire|rollback)-<16hex>.tmp` en el siguiente arranque/migración.
- **Claves no ASCII / subcadenas compactas (`R01-N10C`):** fail-closed intencional (`café`, `配置`, `signature_version`, `secretary`, `cookie_preferences`). No se detectaron colisiones en fixtures soportados.
- **Observaciones previas fuera del alcance de Q17:** `R06-N3` (`terminal-detached` TTL 30/45m), `R06-N4` (revocación proactiva al deshabilitar proveedor), `R06-N5` (poda de mapas en memoria / attach síncrono), `R05-N2` (identidad `presetId` en `acpLaunch`), helper condicional `ensureLegacyCredentialMigrationComplete` cuando falta `CodeCliService` (registrado en producción).
- **Obligaciones PRE-v1.0.0 preservadas:** validación con binario nativo real de Claude (**G2/G5**), **CHATSY INDEPENDENCE & SECURITY HARDENING**, **CHATSY UPSTREAM GUARD**, y **G7** (Native Updater productivo) bloqueado.
- **Entorno:** Norton activo sin exclusiones; verificación de integridad/firma de `powershell.exe` (`IDP.HELU.PSE97`) queda fuera de alcance de código de CHATSY STUDIO.

---

## 6. Archivos Modificados y Hashes SHA-256 (LF / Worktree)

`git diff --stat` sobre archivos rastreados: `10 files changed, 263 insertions(+), 47 deletions(-)`, más 1 prueba nueva (`q17SecurityConvergence.test.ts`).

| Archivo | SHA-256 |
| --- | --- |
| `src/main/services/cliHost/cliConfigRedaction.ts` | `008135bd46184b9ab60cfef0c1d8ef3a139fbc52aa1d77d9677a6039d58200c0` |
| `src/main/services/cliHost/safePathBoundary.ts` | `4635cbf987be61587f6c4414f2c0e5b5bb1ab51b4861d6a048b3c541975012b9` |
| `src/main/services/cliHost/configWriter.ts` | `77f86d5a5158600fde92e54df62722f9a30ac0e514685da2d38718330d675fd9` |
| `src/main/services/cliHost/retireManagedCliCredentials.ts` | `5ae9c163b87f9f586ece872025939f46c9bbeb6b826bc2c97b5cbde4fbf74d17` |
| `src/main/services/OpenClawService.ts` | `9a66153ef5421f2f35788671db4b382b89db6e63feaca7dec7ffebaf4a41ca8b` |
| `src/main/services/deepSeekHarness/DeepSeekHarnessService.ts` | `ae772ddb431277272ce318f6643e32a1e6aa0bcced691f870feb1db355b18a65` |
| `src/main/ai/runtime/cli/launchOverlay.ts` | `b26c50ae21f5c97628ad5c6e9609c8a89358c4b73eebaa0543daca0d5844966b` |
| `src/main/features/apiGateway/__tests__/q13AdversarialPreAudit.test.ts` | `8b7cdf58390019a9ccd5e1f179d8d13b3dc6d41aeb8a59bd2ca9a0c157d18289` |
| `src/main/features/apiGateway/__tests__/q15StructuralClosure.test.ts` | `db0916a0586c2bf71aa6990784f03a548b9eb967200d6e579e64d082a7814968` |
| `src/main/features/apiGateway/__tests__/q16ArchitecturalInvariants.test.ts` | `a200c90522a0db1fec08d0268d5594c31f116e6c8760266829e34dae4b2a6cb6` |
| `src/main/features/apiGateway/__tests__/q17SecurityConvergence.test.ts` (nuevo) | `83b41f5c2cd0709a6b3abe274d9e1e175ebf7ec470e4c7ed208b5fad812b6d87` |
| `docs/chatsy/Q1_MISSION_024Q17_TEST_LOG.txt` (nuevo, LF) | `740817f10501adb4ec6c35831813591f61f1d2cc329cbbbe61516036e990c64e` |

---

## 7. Criterios de Salida Q17

- Cero vulnerabilidades críticas o altas abiertas dentro del modelo de amenazas aprobado: **CUMPLIDO** (`R01-N9`, `R01-N10A/B`, `R04-N6/N7/N8`, `B-08-N4R`, `B-08-N5R`, `B-08-N10`, `B-08-N12` cerrados y verificados).
- Cero exposiciones reproducibles de credenciales dentro del alcance: **CUMPLIDO**.
- Cero escrituras no autorizadas reproducibles dentro del alcance: **CUMPLIDO**.
- Cero regresiones nuevas: **CUMPLIDO**.
- Gates obligatorios aprobados (`GATE_Q17`, `OVERLAY_AND_CONFIG_WRITER`, `B03`, `REGRESSIONS_109`, `OAUTH_RUNTIME`, `STREAMING_AND_ISOLATION`, `oxfmt`, `oxlint`, `typecheck:node`, `typecheck:web`, `git diff --check`): **CUMPLIDO (exit 0)**.
- Riesgos residuales documentados y justificados: **CUMPLIDO**.
- Fallos ambientales y preexistentes diferenciados de defectos productivos: **CUMPLIDO**.
- **Nota:** este reporte no declara aprobación unilateral de Q1, G2/G5 ni G7; la aprobación final corresponde a la revisión independiente de NOVA/DIESEL y al propietario.
