# MAGNA — MISIÓN 024-J3: Pipeline real del Native Updater (`G24-01`, `G24-02`)

**Fecha:** 2026-12-22  
**Rama:** `mission024d-magna-zero-cost-updater`  
**Base:** `0daf2d1b628b892921fa82489db11953d6cfc587`  
**Worktree:** `C:\Azuara\Chatsy Studio-mission024d`  
**Presupuesto:** `$0 MXN`  
**Estado de gates:** `A-02 = ABIERTO` · `G7 = NO SATISFECHO / BLOCKED` · `CHATSY_APP_UPDATES_ENABLED = false` · `WINDOWS_STABLE_AUTHENTICODE_POLICY = 'require-valid-authenticode'` · claves fijadas vacías (`{}` / `Set()`).

## 1. Resumen ejecutivo

Se conectó el flujo real de empaquetado (`scripts/chatsy/build-portable-zip.mjs` `main()`) y el pipeline oficial inactivo (`.github/workflows/chatsy-release.yml`) a `packagePortableDistribution()`, `materializeUpdaterBootstrapBundle()` y `createDistributionArchive()` sin introducir circularidad criptográfica, preservando íntegramente los controles de higiene de `020-B` y corrigiendo `scripts/__tests__/desktop-packaging.test.ts` con pruebas semánticas y funcionales.

## 2. Arquitectura de 3 capas (sin circularidad)

1. **Capa 1 (`CHATSY-STUDIO-<ver><suffix>-win-x64-portable.zip`):** árbol portátil puro de la app, auditado por `check-release-hygiene.mjs` (antes de `SHA256SUMS.txt`) y `check-chatsy-artifacts.mjs` (antes del ZIP). Prohíbe `updater-bootstrap/` y `chatsy-data/`. Su SHA-256 fija `artifactSha256`.
2. **Capa 2 (`updater-bootstrap/`):** directorio firmado hermano con `root-policy.json`, `installed-release.json`, `chatsy-update-manifest-<ver>.json` (con sus `.sig.json`) y `SHA256SUMS.txt.sig.json`. Excluido de Capa 1 y de `SHA256SUMS.txt`.
3. **Capa 3 (`CHATSY-STUDIO-<ver><suffix>-win-x64-distribution.zip`):** artefacto único autocontenido para descarga y extracción por el usuario, con la app en la raíz y `updater-bootstrap/` como directorio hermano. Al extraerlo, `CHATSY STUDIO.exe` y `updater-bootstrap/` quedan juntos para `enrollFromLocalBootstrap()`. Incluye checksums externos streaming `SHA256SUMS-distribution-<ver><suffix>.txt` y `SHA512SUMS-distribution-<ver><suffix>.txt`.

## 3. Cambios realizados y fallos reales corregidos

- `scripts/chatsy/produce-release-anchor.mjs`: aloja `materializeUpdaterBootstrapBundle()`, `createDistributionArchive()`, `writeArchiveExternalChecksums()` y `signDetachedEd25519File()` (elimina import circular). El CLI `runCli()` acepta `--bootstrap-dir`, `--manifest-sig`, `--checksums-sig` y `--distribution-zip`.
- `scripts/chatsy/build-portable-zip.mjs`: `main()` llama directamente a `packagePortableDistribution()`, registra `check-release-hygiene.mjs` en `beforeChecksums` y `check-chatsy-artifacts.mjs` en `beforeZip`, soporta `--signing-config` / `CHATSY_PORTABLE_SIGNING_CONFIG` y `--source-unpacked` (solo junto a `--candidate-label` para laboratorio aislado).
  - **Bug real detectado por test funcional y corregido:** línea 374 usaba `checksumsSignatureBytes` (no definida) en lugar de `checksumsSignatureBytes: checksumsSigBytes`.
- `.github/workflows/chatsy-release.yml` (sigue **inactivo**, solo `workflow_dispatch`, `draft: true`):
  - `publish-draft` extrae Capa 1 en `extracted-layer1`, invoca `produce-release-anchor.mjs` con `--bootstrap-dir release-assets/updater-bootstrap`, `--distribution-zip`, `--manifest-sig`, `--checksums-sig` y `--unpacked extracted-layer1`, y limpia `extracted-layer1`.
  - **Bug real detectado y corregido:** `gh release create "$RELEASE_TAG" release-assets/*` habría fallado al pasar el directorio `release-assets/updater-bootstrap`. Ahora filtra solo archivos regulares de nivel superior (`find release-assets -maxdepth 1 -type f | sort`).
  - Se amplió el paso de verificación para comprobar `installed-release.json` + `.sig.json`, los 7 archivos de `updater-bootstrap/`, `CHATSY-STUDIO-${VERSION}-win-x64-distribution.zip` y sus checksums streaming SHA-256/SHA-512.
  - Se actualizó `Prepare release notes` para listar el artefacto autocontenido de Capa 3.
- `scripts/__tests__/desktop-packaging.test.ts` (**G24-02**): conserva las pruebas existentes (`electron-builder.yml`, canales, Linux, macOS) y reemplaza la búsqueda literal obsoleta por:
  - Contrato estructural de `main()` y re-exportaciones.
  - Prueba funcional fail-closed: `beforeChecksums` rechaza staging sucio antes de `SHA256SUMS.txt` y sin emitir ZIP ni checksums.
  - Prueba funcional E2E de empaquetado firmado 3 capas con claves efímeras 2-de-3, verificación de orden de hooks, exclusiones de `SHA256SUMS.txt`, vínculo `manifestSha256`/`artifactSha256`, checksums streaming Capa 1/3 y extracción real con `extractZipSafely()`.
  - Prueba de contrato YAML del workflow `chatsy-release.yml`.

## 4. Evidencia reproducible de laboratorio (entrypoint real + Electron 45.2.2)

- **Disponibilidad de Electron:** se extrajo `electron.exe` v45.2.2 (`249,469,440` bytes) desde la caché local existente mediante el script normal del proyecto (`node_modules/.pnpm/electron@45.2.2_supports-color@8.1.1/node_modules/electron/install.js`), sin descargas externas.
- **Hallazgo real de `020-B`:** `electron/dist/locales/es-419.pak` es rechazado por `LOCALE_PAK_PATTERN` en `check-release-hygiene.mjs` (código numérico M.49). No se modificó ni relajó `check-release-hygiene.mjs`; el harness copió exactamente los locales permitidos por `electron-builder.yml` (`en-US`, `zh-CN`, `zh-TW`, `ja`, `ru`, `de`).
- **Ejecución real de `node scripts/chatsy/build-portable-zip.mjs`:**
  - Comando: `--candidate-label lab-024j3 --output-dir <tmp>/out --signing-config <tmp>/signing-config.json --source-unpacked <tmp>/source-unpacked` (claves efímeras 2-de-3 Ed25519).
  - `check-release-hygiene.mjs`: **OK** (23 archivos inspeccionados).
  - `check-chatsy-artifacts.mjs`: **OK** (14 marcadores prohibidos ausentes, 34 archivos checksummeados).
  - **Capa 1:** `CHATSY-STUDIO-0.3.1-lab-024j3-INTERNAL-CANDIDATE-win-x64-portable.zip` (`149,427,392` bytes, SHA-256 `a5e81c80125375cecd6892a55b6059b87910fc974f2a35060736726204e4cea3`).
  - **Capa 2 (`updater-bootstrap/`):** 7 archivos firmados (`SHA256SUMS.txt.sig.json`, `chatsy-update-manifest-0.3.1.json`, `.sig.json`, `installed-release.json`, `.sig.json`, `root-policy.json`, `.sig.json`).
  - **Capa 3:** `CHATSY-STUDIO-0.3.1-lab-024j3-INTERNAL-CANDIDATE-win-x64-distribution.zip` (`149,431,605` bytes, `+4,213` bytes sobre Capa 1, SHA-256 `6d0f5f480c3363e3dfeda60a271b619ae45974d1f919210effb7be322bae2ba8`).
- **Instalación limpia desde Capa 3:** extracción con `tar.exe -xf` en directorio vacío (sin `chatsy-data/`), confirmando `CHATSY STUDIO.exe` y `updater-bootstrap/` lado a lado.
- **Arranque real de Electron 45.2.2:** `CHATSY STUDIO.exe` salió con código `0`, `electronVersion: "45.2.2"`, `nodeVersion: "24.22.2"`, `chromeVersion: "156.0.8078.80"`, `version: "0.3.1"`, `hasBootstrapDir: true`.
  - **Transparencia:** el `resources/app.asar` de laboratorio contenía un harness mínimo de Electron (`out/main.js` + `package.json` + `LICENSE`) para probar el empaquetado, la higiene y el arranque binario real; **no** sustituye un build completo de la interfaz gráfica (`pnpm build` + `electron-builder`) de CHATSY STUDIO.
- **Enrolamiento real desde el artefacto extraído:** prueba temporal Vitest (`_tmp_lab024j3.test.ts`, eliminada tras ejecutarse) verificó `hasLocalBootstrapBundle() === true`, `enrollFromLocalBootstrap()` (`alreadyEnrolled: false` -> `true`), `verifyInstalledReleaseAnchor()` y coherencia de `updater-state.json` contra el binario real `CHATSY STUDIO.exe` de `249 MB` (**1/1 PASS, 1.77 s**).
- **Validación local del workflow:** YAML parseado correctamente y `node --check` aprobado en los **5/5** bloques inline `node <<'NODE'`.

## 5. Resultados de verificación

| Verificación | Resultado |
| --- | --- |
| `scripts/__tests__` (5 archivos: `desktop-packaging`, `release-hygiene`, `artifact-hygiene`, `chatsy-014c-hardening`, `chatsy-015-updater-hardening`) | **27/27 PASS** |
| `src/main/updater/__tests__` (14 archivos) | **114/114 PASS** |
| `src/shared/updater/__tests__` (2 archivos) | **21/21 PASS** |
| `scripts/__tests__/desktop-packaging.test.ts` (tras limpieza `!`) | **10/10 PASS** |
| `oxfmt --check` (3 archivos JS/TS tocados) | **PASS** |
| `oxlint --threads=2 --deny-warnings` (3 archivos JS/TS tocados) | **0 warnings, 0 errors** |
| `git diff --check` | **PASS** |
| `pnpm typecheck:node` | **PASS** |
| `pnpm typecheck:web` | **PASS** |
| Workflow YAML + 5 bloques `node --check` | **PASS** |

## 6. Pendientes explícitos antes de levantar G7 / A-02

- **Reauditoría independiente de DIESEL** sobre este checkpoint para confirmar el cierre de `G24-01` y `G24-02`.
- **Provisión offline de claves productivas 2-de-3** por el propietario (fuera del repositorio) y fijación en `config.ts`.
- **Build completo de UI (`pnpm build` + `electron-builder`)** y prueba E2E física Windows (SSD/USB externo, NTFS/exFAT, rutas Unicode/espacios, sin administrador, `CANDIDATA A -> B -> C` + rollback).
- **Activación explícita** de `CHATSY_APP_UPDATES_ENABLED` y del workflow remoto únicamente tras aprobación final del propietario.
- Sin push, sin tags, sin releases, sin compras y sin cambios en worktrees ajenos.
