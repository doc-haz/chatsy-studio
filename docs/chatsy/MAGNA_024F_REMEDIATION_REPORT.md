# Remediación MAGNA 024-F — F24-01 (Ciclo de vida completo del ancla autenticada)

> **Agente:** MAGNA (Infrastructure & Release Engineering).
> **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Worktree:** `C:\Azuara\Chatsy Studio-mission024d` (`mission024d-magna-zero-cost-updater`).
> **Alcance estricto:** **exclusivamente `F24-01`** de [DIESEL_FINAL_REAUDIT_024F.md](../../C:/Azuara/Chatsy%20Studio-mission024f/docs/chatsy/DIESEL_FINAL_REAUDIT_024F.md) (`2f5c29ce91`).
> **Presupuesto:** **$0 MXN** | **Claves:** únicamente de prueba | **Updater:** `CHATSY_APP_UPDATES_ENABLED = false` | **A-02:** `ABIERTO` | **G7:** `NO SATISFECHO / BLOCKED` | **Sin push ni publicación.**

---

## 1. Arquitectura implementada para F24-01

El ancla `installed-release.json` contiene `artifactSha256` (del ZIP) y `manifestSha256` (del manifiesto), por lo que no puede vivir dentro del mismo ZIP sin crear un ciclo criptográfico. Se implementa como **artefacto hermano firmado dentro de la distribución oficial**, producido únicamente por la cadena de empaquetado/release real — **nunca autofirmado en el cliente ni fabricado por un fixture como sustituto del productor**:

1. **Productor real de empaquetado/release (`scripts/chatsy/produce-release-anchor.mjs` + `scripts/chatsy/build-portable-zip.mjs` + `.github/workflows/chatsy-release.yml`):**
   - `produceSignedReleaseAnchor()` verifica la política root **2-de-3** (`root-policy.json` + `.sig.json`), exige delegación activa por rol (`prod-primary` en `stable`/`beta`, `dev-internal` en `dev`) y canal, valida el ZIP (`size`, `sha256`, `sha512`) y `criticalFiles[]` (incluyendo verificación contra el árbol `unpackedDir` cuando se proporciona), firma `installed-release.json` y se autoverifica contra la llave delegada antes de escribir `installed-release.json` + `installed-release.json.sig.json`.
   - `packagePortableDistribution()` exportada por `scripts/chatsy/build-portable-zip.mjs` reutiliza el empaquetado real (`SHA256SUMS.txt`, ZIP portable, checksums externos, `critical-files.json`) e invoca `produceSignedReleaseAnchor()`.
   - `.github/workflows/chatsy-release.yml` (sigue **inactivo**) añade `installedReleaseUrl` / `installedReleaseSignatureUrl` al manifiesto v2 e invoca `node scripts/chatsy/produce-release-anchor.mjs`.
2. **Enrolamiento inicial fail-closed (`src/main/updater/enrollment.ts`):**
   - `enrollInstalledRelease()` enrola una instalación limpia o existente **sin excepciones de primer arranque ni autofirma**. Verifica: política root 2-de-3, firma y rol del ancla, vínculo opcional con manifiesto v2 y ZIP firmado, integridad completa de `SHA256SUMS.txt` y cada entrada de `criticalFiles[]`, SHA-256 real del ejecutable (`process.execPath`), y no regresión frente a cualquier `state.json` previo. Solo entonces escribe `root-policy.json` + `.sig.json` + `installed-release.json` + `.sig.json` + `state.lastHealthyRelease` y ejecuta `verifyInstalledReleaseAnchor()` como post-condición.
3. **Contratos y verificación en `feed.ts` / `engine.ts` (`src/shared/updater/contracts.ts`, `src/main/updater/feed.ts`, `src/main/updater/engine.ts`):**
   - `updateManifestV2Schema` añade `installedReleaseUrl` y `installedReleaseSignatureUrl` (basenames exactos `installed-release.json` / `installed-release.json.sig.json`).
   - `feed.checkForUpdate()` y `engine.ts` exigen ambas URLs en Windows v2, validan firma/rol/`manifestSha256`/`artifactSha256`/`criticalFiles[]` con `verifyCandidateInstalledAnchor()` y guardan ambos archivos en `staging/<tx>/authority/`.
4. **Rotación en commit y restauración en rollback (`src/main/updater/helper/apply-update.cjs`):**
   - `authenticateStagedRelease()` valida `authority/installed-release.json` + `.sig.json` antes de cualquier respaldo o swap (`verifyInstalledReleaseAnchorForHelper()`).
   - `swapApplication()` guarda una copia verificada (`SHA-256` + `rootVersion`) del ancla y política root previos en `rollbackDir/authority-prev/` (`snapshotPreviousAuthority()`).
   - `waitForHealthAndCommit()` y `runRecover()` (re-verificando firma 2-de-3 y ancla desde staging) rotan atómicamente `installed-release.json` + `.sig.json` y avanzan `root-policy.json` + `.sig.json` (sin degradar `rootVersion`) **solo después** de un arranque saludable (`rotateInstalledAuthorityOnCommit()`), coherente con `recordStateAfterCommit()`.
   - `rollbackApplication()` restaura `installed-release.json` + `.sig.json` previos (verificados por SHA-256) para mantener coherencia con el árbol restaurado y `state.lastHealthyRelease`, **nunca degrada `root-policy.json`** si `rootVersion` en disco es mayor, y preserva el estado monotónico (`maxHealthyVersion`, `maxChannelSequence`, `lastSeenAt`, `rootVersion`, `revokedKeyIds`, `revokedVersions`).
   - `recordStateAfterCommit()` acepta `options.now` para coherencia determinista de `lastSeenAt` en pruebas y runtime.

---

## 2. Validación E2E ejecutada (productor real, sin fixtures sustitutos)

Archivo nuevo: `src/main/updater/__tests__/anchorLifecycle024f.test.ts`.

1. **Ciclo completo real:** empaquetado **A (`0.3.1`)** mediante `packagePortableDistribution()` + `produceSignedReleaseAnchor()` (usando bytes reales de `process.execPath` como `CHATSY STUDIO.exe`) → instalación limpia sin `chatsy-data/` (falla cerrado antes del enrolamiento) → `enrollInstalledRelease()` (pasa `writeHelperBundle()`/`verifyHelperBundle()`) → empaquetado **B (`0.4.0`, `seq=2`, `rootVersion=1`)** → actualización A → B (`engine` + `apply-update.cjs`, health `ok`) → rotación confirmada de `installed-release.json` y `lastHealthyRelease` a B → reinicio simulado en B → empaquetado **C (`0.5.0`, `seq=3`, `rootVersion=2`, `revokedVersions=['0.3.2']`)** → actualización B → C con health `failed` → **rollback controlado a B**: árbol B restaurado, `installed-release.json` restaurado a B, `lastHealthyRelease` en B, **`root-policy.json` conservado en `rootVersion=2`**, `revokedVersions` contiene `'0.3.2'`, `maxChannelSequence.stable = 2` y datos de usuario intactos.
2. **Pruebas negativas permanentes:** productor rechaza root 1-de-3; enrolamiento rechaza árbol manipulado, ejecutable con SHA-256 distinto, ancla autofirmada/llave incorrecta y versión revocada; `feed.checkForUpdate()` rechaza manifiesto sin `installedReleaseUrl`/`installedReleaseSignatureUrl`.
3. `src/main/updater/__tests__/fixtures.ts` también genera `installed-release.json` usando el productor real `produceSignedReleaseAnchor()` para releases v2 consistentes.

---

## 3. Verificación secuencial (máx. 2 workers / 2 hilos)

| Suite / Verificación | Resultado |
|---|---|
| `vitest run --project main --maxWorkers=2 --testTimeout=60000 src/main/updater/__tests__` | **PASS** — 13 archivos, **111/111 pruebas** |
| `vitest run --project shared --maxWorkers=2 --testTimeout=30000 src/shared/updater/__tests__` | **PASS** — 2 archivos, **21/21 pruebas** |
| `vitest run --project scripts --maxWorkers=2 --testTimeout=30000 scripts/__tests__/chatsy-015-updater-hardening.test.ts scripts/__tests__/chatsy-014c-hardening.test.ts` | **PASS** — 2 archivos, **8/8 pruebas** |
| `git diff --check`, `oxfmt`, `oxlint --threads=2 --deny-warnings` | **PASS** — 0 errores, 0 advertencias |
| `pnpm typecheck:node` y `pnpm typecheck:web` | **PASS** (exit 0 tras añadir `import type { Stats } from 'node:fs'` en `enrollment.ts`) |

---

## 4. Límites preservados

- Solo se abordó `F24-01`; no se tocaron 020-B, 022 ni 023.
- `CHATSY_APP_UPDATES_ENABLED = false`, `WINDOWS_STABLE_AUTHENTICODE_POLICY = 'require-valid-authenticode'`, mapas de claves productivas vacíos.
- Presupuesto **$0 MXN**, claves exclusivamente de prueba, **`A-02 = ABIERTO`**, **`G7 = NO SATISFECHO / BLOCKED`**.
- Sin push, sin tags, sin releases y sin activación de workflows. Listo para re-auditoría independiente de DIESEL.
