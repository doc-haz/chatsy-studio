# CHATSY STUDIO — MISIÓN 024-Q16 — REPORTE ESTRUCTURAL

**AGENTE:** MAGNA (Principal Software Engineer)  
**AUDITOR INTERMEDIO:** NOVA  
**AUDITOR FINAL:** TAKESHIRO DIESEL  
**AUTORIDAD:** CHATSY COMMAND  
**WORKTREE:** `C:\Azuara\Chatsy Studio-mission022`  
**RAMA:** `mission024q-diesel-credential-broker`  
**BASE CHECKPOINT (Q15):** `c19a484e5d9a225963031c117b4d524d1435b1cb`  
**INFORME BASE (NOVA):** `C:\Azuara\Chatsy Studio\docs\chatsy\Q1_MISSION_024Q15_NOVA_META_AUDIT.md`  
**SHA-256 INFORME NOVA (verificado):** `b8a8ad1b5dc1f6f6fc142207c8890019be63ffa025a9073cd7f5ad5ffe4d0eec`  
**LOG REPRODUCIBLE:** `docs/chatsy/Q1_MISSION_024Q16_TEST_LOG.txt`  
**SHA-256 LOG:** `1e68e7ed89fa6f2ef5c61e8f04bff414cfb901fe6e7356a28b3c197011b7e5f3`  
**ESTADO Q1:** NO APROBADO (pendiente de auditoría NOVA y auditoría final DIESEL)

---

## DICTAMEN

**READY FOR NOVA**

---

## 1. Resumen Ejecutivo

La misión 024-Q16 cerró las familias residuales **R01**, **B-08**, **R04** y **R06** identificadas en la meta-auditoría de NOVA sobre Q15 mediante **invariantes compartidas y verificables**, preservando intactas las garantías previamente verificadas (**R02**, **R03**, **R05**, **R07**, **R08** y **B-03**) y sin introducir nuevas funcionalidades, cambios cosméticos ni modificaciones a contratos Q0/G0 aprobados.

Además, durante la propia ejecución adversarial de Q16 se descubrieron y cerraron **dos defectos adicionales reales**:
1. **R01-N8:** regresión funcional de escritura YAML en targets sin sufijo `-config` (cerrada automáticamente al despachar parser estrictamente por `CLI_CONFIG_FILE_SPECS[target].language`).
2. **B-08-N5 (hardlink escape en `buildLaunchOverlay`):** la prueba adversarial `[B-08-N5]` detectó que `buildLaunchOverlay` podía crear un hardlink sobre un `realHome` que atravesaba un directory junction en Windows, permitiendo que una escritura en el overlay mutara el archivo externo antes de `reconcileLaunchOverlay`. Ahora `buildLaunchOverlay` bloquea fail-closed un `realHome` que falle `assertNoReparseInPathChain`, omite entradas individuales que fallen la frontera de confianza y valida también `moveInto` y `unlink` en `reconcileLevel`.

Todos los gates obligatorios Q16 pasaron con código de salida `0` (`GATE_Q16`: **8/8 archivos, 92 PASS | 1 SKIP**, `B03`: **3/3 PASS**, `REGRESSIONS_109`: **109/109 PASS**, `OAUTH_RUNTIME`: **27/27 PASS**, `STREAMING_AND_ISOLATION`: **235 PASS | 1 SKIP**, `oxfmt --check`, `oxlint --deny-warnings`, `typecheck:node`, `typecheck:web`, `git diff --check`: **0**). En `connections.test.ts` se cerraron las **4 regresiones de Codex (`R06-N6`)**, pasando **287/291** y dejando únicamente los 3 fallos ambientales Windows/locale documentados.

---

## 2. Inventario de Rutas e Invariantes

| Familia | Punto de entrada / Ruta productiva | Invariante compartida aplicada | Archivo principal |
| --- | --- | --- | --- |
| **R01** (`N2`, `N3`, `N6`, `N7`, `N8`) | `code_cli.read_config` y `code_cli.write_config` (IPC + Zod + guard) | Despacho de parser por `CLI_CONFIG_FILE_SPECS[target].language`; rechazo previo de targets de autenticación (`AUTH_FILE_TARGET_RE` + `WRITABLE_CONFIG_TARGET_IDS`); rechazo de comentarios JSONC/YAML/TOML/dotenv en `write_config`; clasificación fail-closed de claves con cualquier carácter no ASCII, control, surrogate solitario o `\p{Cf}`, más coincidencias compactas sin separadores | `src/main/services/cliHost/cliConfigRedaction.ts`, `src/shared/ipc/schemas/codeCli.ts` |
| **B-08** (`N1`, `N2`, `N4`, `N5`) | `retireManagedCliCredentials`, `configWriter.resolveWritePath`, `launchOverlay` (`buildLaunchOverlay`, `writeBack`, `reconcileLevel`) | Módulo único `safePathBoundary.ts` (`assertNoReparseInPathChain`, `isWithinRootPath`, `readRegularFilePinned`) que valida cada componente desde la base OS confiable más profunda (incluyendo raíces configurables como `CLAUDE_CONFIG_DIR`, `OPENCODE_CONFIG` y `realHome`). Cero archivos `.bak` con secretos originales en retiro normal; temporales con nonce `crypto.randomBytes(8)`, `flag: 'wx'`, `mode: 0o600` y directorios de overlay `0o700` | `src/main/services/cliHost/safePathBoundary.ts`, `src/main/services/cliHost/retireManagedCliCredentials.ts`, `src/main/services/cliHost/configWriter.ts`, `src/main/ai/runtime/cli/launchOverlay.ts`, `src/main/services/cliHost/index.ts` |
| **R04** (`N3`, `N4`, defensa `N2`) | `HermesDashboardService.start()`, `OpenClawService.startGateway()`, `OpenClawService.acquireGateway()`, `CodeCliService.openTerminal()` | Invocación obligatoria de `ensureLegacyCredentialMigrationComplete()` (o `ensureLegacyCredentialsRetired()` + `assertCliCredentialMigrationNotInProgress()`) **antes** de resolver runtime, buscar puertos, ejecutar preflight, sincronizar configuración o spawnear procesos | `src/main/services/HermesDashboardService.ts`, `src/main/services/OpenClawService.ts`, `src/main/services/cliHost/CodeCliService.ts` |
| **R06** (`N2`, `N6`) | `prepareAcpChatLaunch` (`AcpChatGateway`), `CodexSessionHost` | `AcpChatGateway.attachChildProcess(child)` propaga el handle real a todos los leases agregados; `CodexSessionHost.releaseModelBinding()` usa bandera booleana idempotente compartida entre `dispose()` y los listeners fallback `exit`/`close`/`error` | `src/main/ai/runtime/acp/acpLaunch.ts`, `src/main/ai/runtime/codex/CodexSessionHost.ts` |

---

## 3. Matriz de Cierre por Hallazgo

| Hallazgo | Familia | Estado Q15 | Estado Q16 | Evidencia de prueba |
| --- | --- | --- | --- | --- |
| **R01-N2** (normalización Unicode, homoglifos, separadores, plurales, sufijos, surrogates) | R01 | OPEN | **CLOSED** | `[R01-N2]` en `q16ArchitecturalInvariants.test.ts` + `[Q14-R01-6]` y `[R01-ADV]` en `q15StructuralClosure.test.ts` |
| **R01-N3 residual** (comentarios JSONC en `write_config`) | R01 | PARTIAL | **CLOSED** | `[R01-N7/N3]` en `q16ArchitecturalInvariants.test.ts` (`hasJsoncComment`) |
| **R01-N6** (regresión TOML en targets `-config`) | R01 | OPEN | **CLOSED** | `[R01-N6]` (4 targets TOML) en `q16ArchitecturalInvariants.test.ts` |
| **R01-N7** (escritura directa de `content` en `codex-auth` y `dsh-credentials`) | R01 | OPEN | **CLOSED** | `[R01-N7/N3]` en Zod `WRITABLE_CONFIG_TARGET_IDS` y guard `AUTH_FILE_TARGET_RE` antes del despacho por formato |
| **R01-N8** (regresión funcional YAML en targets sin sufijo `-config`) | R01 | NEW | **CLOSED** | `[R01-N8]` (7 targets YAML) en `q16ArchitecturalInvariants.test.ts` |
| **B-08-N1** (junctions en raíces configurables `CLAUDE_CONFIG_DIR`, `OPENCODE_CONFIG`, `~/.claude`) | B-08 | OPEN | **CLOSED** | `[B-08-N1 PROBE A/B/F]` en `q16ArchitecturalInvariants.test.ts` |
| **B-08-N2** (backups `.bak` con secretos originales en claro) | B-08 | OPEN | **CLOSED** | `[B-08-N2 PROBE C]` (cero `.bak`/`.tmp` con secretos en retiro; rollback desde memoria) + `[B-08]` en `g0Mission024o1Migration.test.ts` |
| **B-08-N4** (`configWriter.ts` seguía symlinks/junctions vía `realpath`/`readlink`) | B-08 | OPEN | **CLOSED** | `[B-08-N4]` en `q16ArchitecturalInvariants.test.ts` |
| **B-08-N5** (`launchOverlay.ts` sin frontera de confianza en `buildLaunchOverlay`/`writeBack`/`reconcileLevel`) | B-08 | OPEN | **CLOSED** | `[B-08-N5]` en `q16ArchitecturalInvariants.test.ts` (bloquea `buildLaunchOverlay` y omite `reconcileLaunchOverlay` con `realHome` junction) |
| **R04-N3** (`HermesDashboardService.start()` sin barrera antes de side effects) | R04 | OPEN | **CLOSED** | `[R04-N3]` en `q16ArchitecturalInvariants.test.ts` |
| **R04-N4** (`OpenClawService.startGateway()` y `acquireGateway()` con barrera tardía) | R04 | OPEN | **CLOSED** | `[R04-N4]` en `q16ArchitecturalInvariants.test.ts` |
| **R04-N2** (defensa en profundidad `CodeCliService.openTerminal()`) | R04 | PARTIAL | **HARDENED** | Barrera de migración agregada al inicio de `openTerminal()` |
| **R06-N2** (`AcpChatGateway` agregado omitía `attachChildProcess`) | R06 | OPEN | **CLOSED** | `[R06-N2]` en `q16ArchitecturalInvariants.test.ts` |
| **R06-N6** (4 regresiones Codex en `connections.test.ts` por `dispose()` no idempotente) | R06 | OPEN | **CLOSED** | `connections.test.ts`: **287 PASS** (los 4 tests de Codex pasan; 0 regresiones nuevas) |
| **R02, R03, R05, R07, R08, B-03** | Preservadas | CLOSED | **PRESERVED** | Verificadas sin regresión en `GATE_Q16`, `B03`, `REGRESSIONS_109`, `OAUTH_RUNTIME` y `STREAMING_AND_ISOLATION` |

---

## 4. Causa Raíz por Familia y Justificación Arquitectónica

1. **R01 (`cliConfigRedaction.ts` y `codeCli.ts`):**
   - *Causa raíz:* el despacho de parser dependía del sufijo `-config` del target en lugar de la especificación canónica `CLI_CONFIG_FILE_SPECS[target].language`, causando que YAML se intentara antes que TOML (donde YAML interpreta `token = "x"` como un string escalar) y que targets YAML sin `-config` fallaran. Además, `AUTH_FILE_TARGET_RE` se evaluaba después de la rama JSON y el schema Zod aceptaba `content` en `codex-auth` y `dsh-credentials`. La clasificación de claves dependía de un conjunto incompleto de sustituciones Unicode.
   - *Decisión:* seleccionar parser estrictamente por `CLI_CONFIG_FILE_SPECS[target].language` en `write_config` (sin fallback entre lenguajes), permitir `.env` por extensión únicamente en `redactFileContent` (solo lectura, con parser dotenv estricto fail-closed que rechaza contenido no-dotenv como `[REDACTED_UNPARSEABLE_CONFIG]`), rechazar `AUTH_FILE_TARGET_RE` en Zod y antes del despacho por formato, y fallar cerrado (`isSecretKey === true`) ante cualquier carácter no ASCII, control, surrogate solitario o `\p{Cf}`, conservando una allowlist exacta (`BENIGN_TOKEN_KEYS`) solo para claves ASCII limpias como `max_tokens`.

2. **B-08 (`safePathBoundary.ts`, `retireManagedCliCredentials.ts`, `configWriter.ts`, `launchOverlay.ts`):**
   - *Causa raíz:* `assertSafePathChain` hacía `realpathSync(root)` confiando en la raíz misma incluso cuando `CLAUDE_CONFIG_DIR` o `OPENCODE_CONFIG` atravesaba un junction. Además, `retireManagedCliCredentials` escribía el original en claro en `${file}.chatsy-retire-${pid}.bak`, `configWriter` resolvía symlinks con `readlink`/`realpath`, y `launchOverlay` creaba hardlinks y hacía `writeBack`/`moveInto`/`unlink` sin validar la cadena de rutas.
   - *Decisión:* extraer `safePathBoundary.ts` como invariante única consumida por los tres módulos. El validador recorre cada segmento desde la base OS confiable más profunda (`os.homedir()`, `os.tmpdir()`, `HOME`, `USERPROFILE`), rechazando `..`, NUL, `isSymbolicLink()` (incluidos junctions de Windows) y cualquier escape de `realpathSync()`. En retiro normal no se escribe ningún archivo `.bak` con secretos originales (el original se conserva en memoria). En rollback ante fallo de migración, se intenta primero un `rollbackTmp` exclusivo (`flag: 'wx'`, `mode: 0o600`, nonce aleatorio) + `rename` atómico re-verificado (preservando la garantía atómica de `g0Mission024o1Migration.test.ts` `[B-08]`) y, si el propio `rename` falla (p. ej. `EIO`), se elimina el temporal y se restaura en el mismo inodo verificado vía `openSync(O_NOFOLLOW)` + comparación `ino`/`dev` + `ftruncateSync`/`writeSync`.

3. **R04 (`HermesDashboardService.ts`, `OpenClawService.ts`, `CodeCliService.ts`):**
   - *Causa raíz:* `HermesDashboardService.start()` y `OpenClawService.startGateway()`/`acquireGateway()` ejecutaban resolución de binarios, búsqueda de puertos, preflight o sincronización antes de esperar la barrera de retiro de credenciales legacy.
   - *Decisión:* exigir `await ensureLegacyCredentialMigrationComplete()` como primera operación protegida antes de cualquier efecto operativo relevante.

4. **R06 (`acpLaunch.ts`, `CodexSessionHost.ts`):**
   - *Causa raíz:* el wrapper agregado de `AcpChatGateway` no reenviaba `attachChildProcess(child)` a los leases subyacentes. En `CodexSessionHost`, los listeners fallback `exit`/`close`/`error` invocaban `this.modelBinding?.dispose()` sin coordinarse con `dispose()`, provocando llamadas duplicadas (3× en lugar de 1×).
   - *Decisión:* agregar `attachChildProcess` delegando a cada lease que lo implemente, e introducir `modelBindingDisposed` + `releaseModelBinding()` idempotente en `CodexSessionHost`.

---

## 5. Resultados de Pruebas — Antes (Q15) vs Después (Q16)

| Suite / Paso | Resultado Q16 | Código de salida | Comparación vs Q15 / Baseline |
| --- | --- | --- | --- |
| `GATE_Q16` (8 archivos: `q0BrokerContract`, `q0CliBrokerPilots`, `g0Mission024o1Migration`, `q1ProductionRemediation`, `q13AdversarialPreAudit`, `q15StructuralClosure`, `q16ArchitecturalInvariants`, `launchBinding`) | **8/8 archivos, 92 passed \| 1 skipped (93)** | `0` | +11 pruebas nuevas Q16 en verde; 1 skip ambiental preexistente (file-symlink Windows `EPERM` en `g0Mission024o1Migration.test.ts`) |
| `B03` (`g0Mission024o1SecretBoundary.test.ts -t B-03`) | **1/1 archivo, 3 passed \| 6 skipped (9)** | `0` | Preservado |
| `G0_SECRET_BOUNDARY_FULL` (`g0Mission024o1SecretBoundary.test.ts`) | **5 passed \| 4 failed (9)** | `1` | Idéntico al baseline Option-B (ver clasificación abajo) |
| `CONNECTIONS_FULL` (`connections.test.ts`) | **287 passed \| 3 failed \| 1 skipped (291)** | `1` | **Mejora:** 4 regresiones Codex (`R06-N6`) corregidas; solo 3 fallos ambientales Windows/locale |
| `REGRESSIONS_109` (`auth`, `PdfTranslationService`, `ApiGatewayService`) | **3/3 archivos, 109/109 passed** | `0` | Preservado |
| `OAUTH_RUNTIME` (`OAuthRuntimeService.test.ts`) | **1/1 archivo, 27/27 passed** | `0` | Preservado |
| `STREAMING_AND_ISOLATION` (`AiStreamManager` ×3, `pipeStreamLoop`, `cherryCloudIsolation`) | **5/5 archivos, 235 passed \| 1 skipped (236)** | `0` | Preservado |
| `OXFMT_CHECK` (13 archivos Q16) | **All matched files use the correct format** | `0` | Limpio |
| `OXLINT_CHECK` (`--threads=4 --deny-warnings`, 13 archivos Q16) | **0 warnings, 0 errors** | `0` | Limpio |
| `TYPECHECK_NODE` (`pnpm typecheck:node`) | **OK** | `0` | Limpio |
| `TYPECHECK_WEB` (`pnpm typecheck:web`) | **OK** | `0` | Limpio |
| `GIT_DIFF_CHECK` (`git diff --check`) | **OK** | `0` | Limpio |

### Clasificación de Fallos Históricos y Ambientales

**A. Fallos históricos preexistentes Option-B en `g0Mission024o1SecretBoundary.test.ts` (4/9):**
1. `[B-04] rejects gateway-backed CLI runs, syncs and launches before touching services` — espera que `code_cli.run` rechace inputs gateway-backed (contrato G0 de eliminación total; incompatible con Arquitectura Q / Credential Broker aprobado por el propietario).
2. `[B-11] removes direct provider key sync routes and gateway model selection from IPC` — espera `{ liveRoutes: [], liveHandlers: [] }` (6 rutas vivas gestionadas por el broker Q1).
3. `[B-11] leaves bindLaunchModel, DSH projection and OpenClaw sync unreachable from IPC handlers` — contrato G0 previo a la decisión de conservar selección centralizada mediante Credential Broker.
4. `[B-18] removes CLI gateway constants and legacy hydration test coverage` — espera eliminación de constantes del gateway CLI.

Ninguno corresponde a una regresión introducida por Q16; son expectativas históricas del diseño G0 retirado en favor de la Arquitectura Q.

**B. Fallos ambientales en `connections.test.ts` (3/291):**
1. `rejects unsupported inline audio or unreadable audio before sending a prompt (normal)` (línea 571): espera cadena inglesa `'does not support audio'`, pero el entorno responde en locale `es-MX`: `'Este agente no admite entradas de audio. Elimina el audio o elige otro agente.'`
2. `executes terminal-path with the approved command semantics and useful diagnostics` (línea 2125): `EPERM: operation not permitted, symlink ... -> ...\node with spaces.exe` (privilegio de symlink de archivos en Windows).
3. `tracks concurrent multi-plan updates and removals, routes child callbacks, and isolates child traffic` (línea 4906): diferencia de separador de ruta en Windows (`\` vs `/` en `plan.md`).

---

## 6. Archivos Modificados y Hashes SHA-256

`git diff --stat` sobre archivos rastreados: `11 files changed, 356 insertions(+), 312 deletions(-)`, más 2 archivos nuevos (`safePathBoundary.ts`: 162 líneas, `q16ArchitecturalInvariants.test.ts`: 412 líneas).

| Archivo | SHA-256 |
| --- | --- |
| `src/main/services/cliHost/safePathBoundary.ts` (nuevo) | `4888ffbdaa4f5a10c5d41c6f3da1e76379bae6605c6b04a0766ec5b378791e7a` |
| `src/main/services/cliHost/index.ts` | `4cf44d185fe705fdb0e43cdc534e21c1eb766ac0ff28876d5a7ae1ba99930630` |
| `src/shared/ipc/schemas/codeCli.ts` | `df956db3c1a5f693418b5ed8edca0121798b301bd80d36235b1d83e3e1d6fefc` |
| `src/main/services/cliHost/cliConfigRedaction.ts` | `a4a503629633d166dc93628600fea97d1e8efa0803a209a09c2e3a62e960f936` |
| `src/main/services/cliHost/retireManagedCliCredentials.ts` | `ed1b4c2c22f17c166b8e022704f80535d1cb24dce50d339070da460f83c9af6c` |
| `src/main/services/cliHost/configWriter.ts` | `154e4ef93973c67cbf0640b0908b4244e40d454929583a86ef14dc482a442713` |
| `src/main/ai/runtime/cli/launchOverlay.ts` | `a9e4fe43e723345af8f720a83569393c23521e8f14b553107cc9c65cfed6774d` |
| `src/main/services/HermesDashboardService.ts` | `415a1befa6baddba635ed42d74d8f4f6bcfba7e6856f7e3b6af18801dc754f24` |
| `src/main/services/OpenClawService.ts` | `e26c6dfd93fb77f7bd9535f09179121144e0f6e635949cd78e1c7487828518f2` |
| `src/main/services/cliHost/CodeCliService.ts` | `c94d84880e147ba2934cea98914cfde82447540c28eea0e7509f38a0a6ae834a` |
| `src/main/ai/runtime/acp/acpLaunch.ts` | `594bb6fb09a42221478aa05b70d8d58967f213862214c9d1bfca38f0a4d90f51` |
| `src/main/ai/runtime/codex/CodexSessionHost.ts` | `b40f63e9c64ff461c4d01368dc4e99a01debd4ca68e8df7ce98e7ccd8030f488` |
| `src/main/features/apiGateway/__tests__/q16ArchitecturalInvariants.test.ts` (nuevo) | `e733c5c7eb96327c9c583f1e184c64edb7350389cb1e7abb41fbefc030d87fb4` |
| `docs/chatsy/Q1_MISSION_024Q16_TEST_LOG.txt` (nuevo) | `1e68e7ed89fa6f2ef5c61e8f04bff414cfb901fe6e7356a28b3c197011b7e5f3` |

---

## 7. Riesgos Residuales y Obligaciones Preservadas

- **POSIX `0o600`/`0o700` vs ACLs NTFS de Windows:** Node.js no aplica ACLs NTFS equivalentes mediante `mode`; la documentación y comentarios de código reflejan explícitamente esta limitación sin sobreprometer garantías.
- **TOCTOU en user-space vs handles de kernel (`openat2` / `CreateFileW(FILE_FLAG_OPEN_REPARSE_POINT)`):** `assertNoReparseInPathChain` mitiga fuertemente symlinks/junctions y re-verifica inmediatamente antes de cada mutación, pero no equivale a apertura relativa a handle de kernel.
- **Rollback de `retireManagedCliCredentials`:** el camino normal nunca crea `.bak` ni escribe el secreto original en scratch files. En el camino excepcional de `catch` tras fallo parcial de migración, se usa `rollbackTmp` exclusivo (`flag: 'wx'`, `mode: 0o600`, nonce aleatorio) + `rename` atómico (eliminado en `finally` si falla) y fallback inode-pinned (`O_NOFOLLOW` + verificación `ino`/`dev` + `ftruncateSync`/`writeSync`).
- **`B-08` file-symlink en Windows (`EPERM`):** permanece **`NOT TESTED`** en este host Windows sin privilegio de symlinks de archivo (el caso directory junction sí quedó probado y bloqueado).
- **Observaciones no bloqueantes de NOVA preservadas:** `R06-N3/N4/N5` y `R05-N2` (pendientes de seguimiento/certificación posterior).
- **Avisos de entorno:** `Norton IDP.HELU.PSE97` no fue desactivado ni se agregaron exclusiones.
- **Obligaciones PRE-v1.0.0 preservadas (fuera del alcance de Q16):**
  - Validación con binario nativo real de Claude (**G2/G5**).
  - **CHATSY INDEPENDENCE & SECURITY HARDENING**.
  - **CHATSY UPSTREAM GUARD**.
  - Gate **G7** (Native Updater productivo) permanece bloqueado.
- **Aprobaciones no emitidas:** Q1, G2/G5 y G7 NO están aprobados por este reporte.

---

## 8. Veredicto Final

**READY FOR NOVA**
