# MISIÓN 024-H3 — MAGNA — Cierre de G24-01 y resolución semántica con 020-B

> **Agente:** MAGNA (Infrastructure & Release Engineering).
> **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Worktree:** `C:\Azuara\Chatsy Studio-mission024d` (`mission024d-magna-zero-cost-updater`).
> **Commit base:** `e5b1851c681b73e371a67f81f9b3ae697ce7a3ec`.
> **Auditoría atendida:** [DIESEL_FINAL_REAUDIT_024G.md](../../C:/Azuara/Chatsy%20Studio-mission024g/docs/chatsy/DIESEL_FINAL_REAUDIT_024G.md) (`5b04225484`).
> **Presupuesto:** **$0 MXN** | **Claves:** únicamente efímeras de laboratorio (mapas productivos vacíos) | **Updater:** `CHATSY_APP_UPDATES_ENABLED = false` | **A-02:** `ABIERTO` | **G7:** `NO SATISFECHO / BLOCKED` | **Sin push, tags, releases ni workflows remotos.**

---

## 1. Arquitectura de enrolamiento en producción (G24-01)

1. **Artefactos firmados no circulares (`updater-bootstrap/`):**
   - El ZIP portable interno (`CHATSY-STUDIO-<ver>-win-x64-portable.zip`) permanece puro: **no** contiene `chatsy-data` ni `updater-bootstrap/`, ni aparece un ciclo de hash en `SHA256SUMS.txt`.
   - `materializeUpdaterBootstrapBundle()` en `scripts/chatsy/build-portable-zip.mjs` escribe el directorio hermano `updater-bootstrap/` **en la distribución externa**, con `root-policy.json`, `root-policy.json.sig.json`, `installed-release.json`, `installed-release.json.sig.json`, `chatsy-update-manifest-<ver>.json`, `chatsy-update-manifest-<ver>.json.sig.json` y opcionalmente `SHA256SUMS.txt.sig.json` / ZIP + `.sig.json`.
   - `src/main/updater/paths.ts` define la ruta determinista `bootstrapDir: path.join(resolvedRoot, 'updater-bootstrap')`.
2. **Ruta de producción verificable (`enrollFromLocalBootstrap()`):**
   - Implementada en `src/main/updater/enrollment.ts` (`hasLocalBootstrapBundle()` y `enrollFromLocalBootstrap()`).
   - Rechaza symlinks, hardlinks, tamaños inválidos, archivos faltantes, `installed-release.json` con `version !== currentVersion`, ZIP huérfano sin `.sig.json`, `SHA256SUMS.txt.sig.json` manipulado, política root < 2-de-3, versiones revocadas, downgrade y sustitución del ancla cuando ya existe `state.lastHealthyRelease`.
   - Utiliza exclusivamente la autoridad compilada (`PINNED_ROOT_KEYS`, `ROOT_SIGNATURE_THRESHOLD`, `REVOKED_RELEASE_KEY_IDS`, `CHANNEL_AUTHENTICODE_POLICIES`) en producción. Nunca autofirma en el cliente ni acepta variables de entorno.
3. **Integración en el ciclo real de arranque de CHATSY STUDIO:**
   - `src/main/core/preboot/updaterGate.ts` (`completeUpdaterStartupHealth()`): tras confirmar una instalación sana, si `isNativeUpdaterRuntimeEnabled(CHATSY_APP_UPDATES_ENABLED)` y existe `updater-bootstrap/` y `lastHealthyRelease === null`, invoca `enrollFromLocalBootstrap()` fail-closed.
   - `src/main/services/PortableUpdateService.ts` (`onInit()` y `checkForUpdates()`): invoca `tryEnrollFromLocalBootstrap()` antes de cualquier chequeo o helper cuando `enabled === true` y `lastHealthyRelease === null`. Con `CHATSY_APP_UPDATES_ENABLED = false` el servicio permanece inerte.

---

## 2. Resolución semántica del conflicto de `build-portable-zip.mjs` con 020-B

Se incorporaron los scripts y pruebas de higiene de `020-B` (`24b44a914a`):
- `scripts/chatsy/release-hygiene-rules.mjs`
- `scripts/chatsy/check-release-hygiene.mjs`
- `scripts/chatsy/check-chatsy-artifacts.mjs`
- `scripts/__tests__/artifact-hygiene.test.ts`
- `scripts/__tests__/release-hygiene.test.ts`

En `scripts/chatsy/build-portable-zip.mjs` se conservaron **simultáneamente** ambas capacidades:
- **020-B:** `PACKAGED_CHATSY_DOCS`, `parseCandidateArgs()` (`--candidate-label` + `--output-dir` aislando candidatas internas de `dist/`), `check-release-hygiene.mjs --unpacked` antes de checksums, `check-chatsy-artifacts.mjs --unpacked`, y metadatos `CANDIDATE-<label>-INFO.json`.
- **024-F / 024-H3:** `packagePortableDistribution()` parametrizada, `collectCriticalFiles()`, `SHA256SUMS.txt`, `critical-files.json`, `produceSignedReleaseAnchor()` y `materializeUpdaterBootstrapBundle()`. Prohibición explícita de `updater-bootstrap` dentro de `win-unpacked` (`stagePortableFiles`).

---

## 3. Evidencia reproducible ejecutada

Archivo nuevo: `src/main/updater/__tests__/bootstrapEnrollment024h3.test.ts`.

1. **Aislamiento 020-B + no circularidad:** verifica `parseCandidateArgs()`, emisión de `CANDIDATE-lab-g24-INTERNAL-CANDIDATE` / `CANDIDATE-lab-g24-INFO.json`, y confirma que `updater-bootstrap/` y `installed-release.json` **no** aparecen en `SHA256SUMS.txt` ni dentro del ZIP interno.
2. **Controles negativos y wiring real:** comprueba imports/llamadas reales en `PortableUpdateService.ts` y `updaterGate.ts`; verifica enrolamiento positivo, idempotencia, rechazo de `version` distinta, rechazo de sustitución de ancla sobre `chatsy-data` ya enrolado, rechazo de `SHA256SUMS.txt.sig.json` manipulado, rechazo de hardlink en `updater-bootstrap/` y rechazo de ZIP huérfano sin `.sig.json`.
3. **Ciclo completo con procesos reales de SO (sin mocks de `EventEmitter`):**
   - Empaquetado interno A (`0.3.1`, usando bytes reales de `process.execPath` como `CHATSY STUDIO.exe`) + `updater-bootstrap/` externo.
   - Instalación limpia → `enrollFromLocalBootstrap()` → `writeHelperBundle()`.
   - Empaquetado B (`0.4.0`, `seq=2`, `rootVersion=1`) → `engine.checkForUpdates()` / `downloadUpdate()` / `installUpdate()` → **proceso OS real independiente del helper (`chatsy-updater-helper.exe` ejecutando `apply-update.cjs`)** → **proceso OS real de arranque de B** escribiendo health `ok` → commit y rotación confirmada del ancla a B.
   - Empaquetado C (`0.5.0`, `seq=3`, `rootVersion=2`, `revokedVersions=['0.3.2']`) → proceso OS real del helper + proceso OS real de C escribiendo health `failed` → **rollback controlado a B**: ancla y `lastHealthyRelease` restaurados a B (`0.4.0`), `rootVersion=2` preservado, `revokedVersions` contiene `'0.3.2'`, y datos sintéticos intactos.

---

## 4. Verificación secuencial y límites honestos

| Suite / Verificación (máx. 2 workers / 2 hilos) | Resultado |
|---|---|
| `vitest run --project main --maxWorkers=2 --testTimeout=90000 src/main/updater/__tests__` | **PASS** — 14 archivos, **114/114 pruebas** (31.83s) |
| `vitest run --project shared --maxWorkers=2 --testTimeout=30000 src/shared/updater/__tests__` | **PASS** — 2 archivos, **21/21 pruebas** (484ms) |
| `vitest run --project scripts --maxWorkers=2 --testTimeout=30000 scripts/__tests__/release-hygiene.test.ts scripts/__tests__/artifact-hygiene.test.ts scripts/__tests__/chatsy-015-updater-hardening.test.ts scripts/__tests__/chatsy-014c-hardening.test.ts` | **PASS** — 4 archivos, **17/17 pruebas** (939ms) |
| `git diff --check`, `oxfmt`, `oxlint --threads=2 --deny-warnings` | **PASS** — 0 errores, 0 advertencias |
| `pnpm typecheck:node` y `pnpm typecheck:web` | **PASS** (exit 0) |

**Límites honestos preservados (por qué G7 sigue BLOCKED):**
- `electron.exe` no estaba extraído en `node_modules` de este worktree; la prueba con procesos OS reales usó `process.execPath` (Node) como ejecutable real para el helper y el arranque de prueba de B/C. La prueba con el **binario GUI Electron empaquetado completo** (`electron-builder`) en Windows x64 limpio (USB/SSD/exFAT/NTFS sin admin) permanece pendiente para el gate **G7**.
- `CHATSY_APP_UPDATES_ENABLED = false`, `WINDOWS_STABLE_AUTHENTICODE_POLICY = 'require-valid-authenticode'`, mapas de claves productivas vacíos.
- **`A-02 = ABIERTO`**, **`G7 = NO SATISFECHO / BLOCKED`**.
- Pendientes externos: ceremonia offline real **2-de-3** del propietario, `actions/attest` con SHA fijado, canal independiente de fingerprints / `VERIFY.txt`, y re-auditoría independiente de DIESEL.
