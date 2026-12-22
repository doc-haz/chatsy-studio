# CHATSY STUDIO — MISIÓN 024-Q17 — FINAL SECURITY CLOSURE REPORT

**DICTAMEN: READY FOR FINAL AUDIT**

| Campo | Valor |
| --- | --- |
| Misión | 024-Q17 — Final Security Closure |
| Agente | MAGNA |
| Autoridad | CHATSY COMMAND |
| Rama | `mission024q-diesel-credential-broker` |
| Worktree | `C:\Azuara\Chatsy Studio-mission022` |
| Baseline Q16 | `c679ec5c64d772f5ddd4b3525bce9ae44a62f1f5` |
| Commit previo Q17 (convergencia) | `1bbe79cdee7f923c1cde769fcd3ba283bb09de9f` |
| Auditoría NOVA Q16 | `docs/chatsy/Q1_MISSION_024Q16_NOVA_META_AUDIT.md` |
| SHA-256 auditoría NOVA (verificado) | `6a8a1d6d422598d86b95bf159765ff6b818daa2ef4b01fab8dfabfdb3eb3197c` |
| Log reproducible (LF puro) | `docs/chatsy/Q1_MISSION_024Q17_TEST_LOG.txt` |
| SHA-256 log (LF worktree = blob Git) | `5a6bd1f69a2df5331e497d5e3a22ed1e161a910027117841a0865d3667670a0c` |
| Estado Q1 | NO APROBADO (pendiente de auditoría final y decisión de COMMAND) |

---

## 1. Modelo de Amenazas y Principio de Proporcionalidad

CHATSY STUDIO es una aplicación de escritorio portable de uso personal y profesional. No se requiere seguridad militar, defensa contra un sistema operativo completamente comprometido ni garantías de kernel frente a atacantes con privilegios equivalentes o superiores al proceso.

Se garantiza protección efectiva y proporcional contra:
- Entradas no confiables (IPC `read_config`/`write_config`, manifiestos de overlay, formatos YAML/TOML/JSON/JSONC/dotenv).
- Exposición de credenciales administradas y comentarios con secretos arbitrarios.
- Ejecución o sincronización no autorizada antes de completar la migración de credenciales legacy.
- Escrituras arbitrarias fuera de la raíz autorizada (junctions, symlinks, `HOME`/`USERPROFILE` suplantado, `manifest.realHome` manipulado, hardlinks en retiro de credenciales).
- Pérdida o corrupción de datos causada por la propia aplicación (eliminación definitiva de rollback in-place con truncado/escritura fallida).

Norton se mantuvo activo durante toda la misión, sin exclusiones ni modificaciones de política.

---

## 2. Correcciones Obligatorias Cerradas

| ID | Estado | Implementación y garantía verificable | Evidencia |
| --- | --- | --- | --- |
| **R01-N9** | **CLOSED** | `src/main/services/cliHost/cliConfigRedaction.ts`: eliminado el scanner ingenuo `hasUnquotedHashComment`. Sustituido por `YamlLexer` (paquete `yaml`), escáner léxico TOML 1.0 de 5 estados (`hasTomlComment`, con escapes y comillas extra de cierre) y flag `hasComment` emitido directamente por `parseDotenvEntries`. Rechaza los 5 bypasses con secretos en comentarios tras comillas/apóstrofes desbalanceados y acepta `#` legítimo dentro de contenido YAML/TOML/dotenv. | `[R01-N9]` (2 tests) en `q17SecurityConvergence.test.ts` |
| **R01-N10A** | **CLOSED** | `redactFileContent` devuelve siempre `[REDACTED]` en targets coincidentes con `AUTH_FILE_TARGET_RE` (`codex-auth`, `dsh-credentials`, `glm-credentials`), independientemente de la forma del archivo. | `[R01-N10A]` en `q17SecurityConvergence.test.ts` |
| **R01-N10B** | **CLOSED** | `specLanguage` tiene precedencia estricta sobre `filePath.endsWith('.env')` en lectura (alineado con escritura; fail-closed como `[REDACTED_UNPARSEABLE_CONFIG]` ante spoof `.env`). Los 3 fixtures de prueba mal etiquetados en `q13`/`q15` se corrigieron de `'claude-settings'` (JSON) a `'vibe-env'` (dotenv real). | `[R01-N10B]` en `q17SecurityConvergence.test.ts` |
| **R04-N6** | **CLOSED** | `src/main/services/OpenClawService.ts`: `syncConfig` invoca `await ensureLegacyCredentialMigrationComplete()` al inicio del bloque mutex antes de `syncSelectedConfig`, `resolveOpenClawRuntime`, `ensureConfigDirectoryAndMigrateLegacy`, `readFormalConfig`, `applyGatewaySettings` o `writeValidatedConfig`. | `[R04-N6]` en `q17SecurityConvergence.test.ts` |
| **R04-N7** | **CLOSED** | `src/main/services/deepSeekHarness/DeepSeekHarnessService.ts`: `applyModel` y `selectGatewayModel` invocan `await this.ensureLegacyMigrationComplete()` antes de resolver selección o escribir `settings.yaml`/preferencias. | `[R04-N7]` en `q17SecurityConvergence.test.ts` |
| **R04-N8** | **CLOSED** | `DeepSeekHarnessService.start` mueve `await this.ensureLegacyMigrationComplete()` antes del retorno cacheado (`status === 'running'`) y antes de `stopOwnedProcessLocked()`. | `[R04-N8]` en `q17SecurityConvergence.test.ts` |
| **B-08-N5R** | **CLOSED** | `src/main/ai/runtime/cli/launchOverlay.ts`: vincula cada overlay a su `realHome` en memoria (`trustedOverlayRealHomes`), valida el esquema completo del manifiesto (`isValidManifest`), exige coincidencia exacta de `manifest.realHome` con el home confiable (`options.expectedRealHome ?? trustedOverlayRealHomes.get(key) ?? os.homedir()`), valida `temporary` antes de `fs.writeFile` en `writeBack` y preserva el funcionamiento portable. | `[B-08-N5R]` en `q17SecurityConvergence.test.ts` + `launchOverlay.test.ts` (`9/9`) |
| **B-08-N12** | **CLOSED** | `src/main/services/cliHost/retireManagedCliCredentials.ts`: **eliminado completamente** el fallback in-place (`openSync`/`writeSync`/`ftruncateSync`/`fsyncSync`). El rollback usa exclusivamente `rollbackTmp` exclusivo (`flag: 'wx'`, `mode: 0o600`, nonce aleatorio) + `rename` atómico re-verificado. Si `rename` falla (p. ej. `EIO`), elimina `rollbackTmp` en `finally`, deja el destino intacto (sin truncar ni corromper parcialmente), registra el error y propaga la excepción original fail-closed. Además `sweepOrphanedTempFiles()` limpia residuos `.chatsy-(retire|rollback)-<16hex>.tmp` en la siguiente migración. | `[B-08-N12]` (`writeSyncCalls === 0`, cero truncado, cero residuos) en `q17SecurityConvergence.test.ts` |
| **B-04 / B-11 (1.er test)** | **Reevaluados (C)** | Tras cerrar `R04-N6/N7/N8`, las rutas activas retenidas (`code_cli.run`, `openclaw.sync_config`, `deepseek_harness.apply_model`, `deepseek_harness.select_gateway_model`, `code_cli.read_config`, `code_cli.write_config`, `code_cli.apply_model_config`) aplican barreras R01/R04 o fallan cerrado. La exigencia histórica de eliminación total pertenece al contrato Opción B retirado. | Ver §4 |

### Nota Transparente sobre `g0Mission024o1Migration.test.ts` `[B-08]`

Al eliminar el fallback in-place destructivo conforme a la directiva expresa de COMMAND (§3 `B-08-N12`: *"Si no existe una restauración segura, detener la operación y comunicar el error. No utilizar fallbacks destructivos para satisfacer expectativas históricas de pruebas"*), **no se modificó** el test histórico `g0Mission024o1Migration.test.ts:835-872`.

Ese test inyecta `EIO` específicamente en `fs.promises.rename` cuando `renameAttempts === 2` (el propio `rename` de rollback de `f1`) y exige que `f1` vuelva a `firstOriginal`. Sin fallback in-place no atómico, cuando el `rename` de rollback falla por `EIO`, la aplicación hace exactamente lo seguro: elimina `rollbackTmp`, **no trunca ni sobrescribe `f1`**, conserva `f1` en su contenido limpio válido (`{\n  "env": {}\n}\n`) y propaga el error original. **El fallo 1/105 de `GATE_Q17` queda documentado y sometido a decisión de COMMAND/DIESEL** sobre si actualizar esa expectativa histórica en una misión separada.

---

## 3. Evaluación Proporcional de `B-08-N4R`, `B-08-N10` y `B-08-N11`

| Hallazgo | Origen de entrada / Privilegios requeridos | Capacidad de explotación desde STUDIO | Impacto | Mitigación aplicada en Q17 | Riesgo residual |
| --- | --- | --- | --- | --- | --- |
| **B-08-N4R** (`configWriter` TOCTOU y lectura) | Directorio de configuración sustituido por junction antes de leer o durante `await ensureDir`. Requiere proceso local concurrente con privilegio de renombrar/crear junctions en el perfil del usuario. | Baja/Media si ya existe un junction previo; baja en carrera determinista. | Lectura/escritura fuera de la raíz de configuración. | **CLOSED:** `assertNoReparseInPathChain` en `readOrNull` (bloquea lectura vía junction), revalidación `resolveWritePath` tras `await ensureDir` inmediatamente antes de `atomicWriteFile`/`remove`, y revalidación en rollback. | Ventana sub-milisegundo inherente a Node.js sin `openat2`/`CreateFileW` nativo (aceptable en escritorio). |
| **B-08-N10** (`HOME`/`USERPROFILE` junction) | Variables de entorno `HOME`/`USERPROFILE` apuntando a un junction externa. Requiere control previo del entorno de lanzamiento. | No explotable desde inputs IPC/renderer de STUDIO. | Redirección de la raíz ancla en retiro de credenciales. | **CLOSED:** `collectTrustedOsBases()` en `safePathBoundary.ts` excluye cualquier candidato (`HOME`, `USERPROFILE`, `os.homedir()`, `os.tmpdir()`) que sea symlink/junction según `lstatSync().isSymbolicLink()`. | Si el SO entero o `os.homedir()` a nivel OS está comprometido, queda fuera del modelo de amenazas. |
| **B-08-N11** (hardlinks) | Archivo regular con `nlink > 1` dentro del home del usuario enlazado a un inodo externo. Requiere capacidad de crear hardlinks en el mismo volumen con privilegios del usuario. | Media si el usuario/otro proceso enlaza un archivo de credenciales; baja en uso normal. | Mutación indirecta del inodo externo al retirar credenciales o escribir desde overlay. | **MITIGADO EN OPERACIÓN SENSIBLE:** `safePathBoundary.ts` incorpora `rejectHardlinks?: boolean` y `retireManagedCliCredentials.ts` rechaza hardlinks (`hardlink_manual_cleanup_required`) sin mutar el archivo. En `launchOverlay.ts` de Windows se conservan hardlinks por diseño para no degradar portabilidad/rendimiento. | En `launchOverlay` de Windows, un hardlink ya existente en el home del propio usuario comparte inodo por diseño (riesgo residual aceptado). |

---

## 4. Resultados Exactos del Gate Final Q17

| Paso | Suites / Alcance | Resultado exacto | Exit |
| --- | --- | --- | --- |
| `GATE_Q17` | 9 archivos (`q0BrokerContract`, `q0CliBrokerPilots`, `g0Mission024o1Migration`, `q1ProductionRemediation`, `q13AdversarialPreAudit`, `q15StructuralClosure`, `q16ArchitecturalInvariants`, `q17SecurityConvergence`, `launchBinding`) | **8/9 archivos, 103 passed \| 1 failed (histórico `[B-08]`) \| 1 skipped (`EPERM` symlink) (105)** | `1` (esperado, ver §2) |
| `OVERLAY_AND_CONFIG_WRITER` | `launchOverlay.test.ts` + `configWriter.test.ts` | **2/2 archivos, 51 passed \| 2 skipped (53)** | `0` |
| `B03` | `g0Mission024o1SecretBoundary.test.ts -t B-03` | **1/1 archivo, 3 passed \| 6 skipped (9)** | `0` |
| `G0_SECRET_BOUNDARY_FULL` | `g0Mission024o1SecretBoundary.test.ts` | **4 failed \| 5 passed (9)** — expectativas históricas Opción B (reevaluadas a C) | `1` |
| `CONNECTIONS_FULL` | `connections.test.ts` | **3 failed \| 287 passed \| 1 skipped (291)** — clase D ambientales Windows/locale | `1` |
| `REGRESSIONS_109` | `auth`, `PdfTranslationService`, `ApiGatewayService` | **3/3 archivos, 109 passed (109)** | `0` |
| `OAUTH_RUNTIME` | `OAuthRuntimeService.test.ts` | **1/1 archivo, 27 passed (27)** | `0` |
| `STREAMING_AND_ISOLATION` | `AiStreamManager` ×3, `pipeStreamLoop`, `cherryCloudIsolation` | **5/5 archivos, 235 passed \| 1 skipped (236)** | `0` |
| `OXFMT_CHECK` | Archivos modificados en esta fase final | `All matched files use the correct format` | `0` |
| `OXLINT_CHECK` | `--threads=4 --deny-warnings` | `Found 0 warnings and 0 errors` | `0` |
| `TYPECHECK_NODE` | `pnpm typecheck:node` | Sin errores | `0` |
| `TYPECHECK_WEB` | `pnpm typecheck:web` | Sin errores | `0` |
| `GIT_DIFF_CHECK_SRC` | `git diff --check -- src tests packages` | Limpio | `0` |

### Clasificación de Fallos Ambientales (Clase D) y Preexistentes
1. `connections.test.ts` (3/291):
   - Línea 571: locale `es-MX` (`'Este agente no admite entradas de audio…'` vs `'does not support audio'`).
   - Línea 2125: `EPERM` en Windows al crear symlink `node with spaces.exe`.
   - Línea 4906: separador de ruta Windows (`\` vs `/`) en `plan.md`.
2. `g0Mission024o1Migration.test.ts` (1 skip): file-symlink en Windows (`EPERM`).
3. `DeepSeekHarnessService.test.ts` (34 fallos observados en ejecución exploratoria previa, fuera del gate): expectativas preexistentes del modo directo deshabilitado desde Q13/R07 (`"Direct API key sync to DeepSeek Harness is disabled..."`).

### Higiene Documental y Evidencia Original
- Se preserva intacta la evidencia original de Q16 (`docs/chatsy/Q1_MISSION_024Q16_STRUCTURAL_REPORT.md` y `docs/chatsy/Q1_MISSION_024Q16_TEST_LOG.txt`) sin alterar retrospectivamente los artefactos auditados por NOVA.
- Los entregables de Q17 (`Q1_MISSION_024Q17_FINAL_SECURITY_REPORT.md` y `Q1_MISSION_024Q17_TEST_LOG.txt`) se generan en LF puro y sin espacios finales (`git diff --cached --check` exit 0).

---

## 5. Matriz de Riesgos Residuales Delimitados

| Riesgo | Categoría | Privilegios requeridos | Decisión / Seguimiento |
| --- | --- | --- | --- |
| `g0Mission024o1Migration.test.ts` `[B-08]` rollback con `EIO` en `renameAttempts === 2` | Contrato histórico de prueba | N/A | Incompatible con prohibición `B-08-N12` de fallback in-place; actualizar expectativa en paso separado si COMMAND lo autoriza. |
| Hardlinks en `launchOverlay.ts` (Windows) | Residual aceptado (`B-08-N11`) | Mismo usuario/volumen | Retiro de credenciales sí rechaza hardlinks; overlay conserva hardlinks por rendimiento/portabilidad. |
| ACLs NTFS vs `mode: 0o600`/`0o700` | Limitación de plataforma | Otro usuario local sin ACL restrictiva | Node.js depende de la ACL heredada del perfil de Windows. |
| TOCTOU de kernel (`openat2` / `CreateFileW`) | Limitación de Node.js | Proceso concurrente del mismo usuario | Mitigado en user-space con revalidaciones tras cada `await` e inmediatamente antes de mutar. |
| Temporales de rollback tras `kill -9` | Residual de crash | Mismo usuario | Eliminados en `finally` ante error controlado y barridos al arranque por `sweepOrphanedTempFiles()`. |
| Claves no ASCII y subcadenas compactas (`R01-N10C`) | Tradeoff funcional | N/A | Fail-closed intencional (`café`, `配置`, `signature_version`, `secretary`, `cookie_preferences`). |
| `R06-N3/N4/N5` y `R05-N2` | Residuales no bloqueantes previos | N/A | Documentados en meta-auditoría NOVA; fuera del alcance congelado de Q17. |
| File-symlink Windows (`EPERM`) | `NOT TESTED` en host Windows | Developer Mode / elevación | No se solicitó elevación; cubierto en POSIX CI. |
| Validación nativa real Claude (`G2/G5`), `CHATSY INDEPENDENCE & SECURITY HARDENING`, `CHATSY UPSTREAM GUARD`, `G7` | Obligaciones PRE-v1.0.0 | N/A | Preservadas fuera del alcance de Q17; `G7` permanece bloqueado. |

---

## 6. Hashes SHA-256 de Archivos de Esta Fase Final (LF / Worktree)

| Archivo | SHA-256 |
| --- | --- |
| `src/main/services/cliHost/safePathBoundary.ts` | `79f9b6266b17d4c446056ce5c16ffb2dde4f72b431a817e64ecb66c474e3d661` |
| `src/main/services/cliHost/retireManagedCliCredentials.ts` | `8f620f0c8316cc237f6e57479317090dc5d9f77c27d1555d2f96f06254203f82` |
| `src/main/features/apiGateway/__tests__/q17SecurityConvergence.test.ts` | `8224328f89c2ee2f636cf47f47a800b30e046a850e991de9ff1db2bcc95e69f6` |
| `docs/chatsy/Q1_MISSION_024Q17_TEST_LOG.txt` | `5a6bd1f69a2df5331e497d5e3a22ed1e161a910027117841a0865d3667670a0c` |

(Los demás archivos modificados en Q17 — `cliConfigRedaction.ts`, `configWriter.ts`, `OpenClawService.ts`, `DeepSeekHarnessService.ts`, `launchOverlay.ts`, `q13`, `q15`, `q16` — conservan exactamente los hashes registrados en el commit `1bbe79cdee7f923c1cde769fcd3ba283bb09de9f`.)

---

## 7. Dictamen Final

**READY FOR FINAL AUDIT**
