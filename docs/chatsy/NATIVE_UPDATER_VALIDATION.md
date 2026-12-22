# CHATSY STUDIO v0.3.1 — Validación del Native Updater (MISIÓN 015-B)

- **Fecha:** 2026-12-20.
- **Entorno:** Windows 11 Pro x64 (`10.0.26300`), Node `v26.15.1`, pnpm `12.6.0`, git `2.56.1`.
- **Base:** v0.3.0 (`5b120c7c79e3aed70f9af864ff71168fb2162ba5`), sobre v0.2.4 (`223be735082e0280b364bd12d42679bc1210cabc`).
- **Auditoría origen:** `C:\Azuara\CHATSY_AUDITS\DIESEL_AUDIT_V030.md` (POS-015-01..04).
- **Alcance:** validación interna Windows x64; el actualizador permanece deshabilitado en distribución (`CHATSY_APP_UPDATES_ENABLED=false`), sin claves productivas y sin declarar soporte Linux estable.

## 1. Pruebas automatizadas y checks

- **Typecheck:** `pnpm typecheck:node` exit 0; `pnpm typecheck:web` exit 0.
- **Lint/formato:** `oxlint --deny-warnings` exit 0; `oxfmt --check` OK sobre 33 archivos propios; `git diff --check` exit 0.
- **Checks:** `chatsy:version:check` OK (`0.3.1`, stable, package/constants/manifest/history/builder/identity); `chatsy:i18n:check` OK (7,859 claves renderer y 425 main, UTF-8 estricto); `chatsy:branding:check` OK (46 assets/19 recursos); `chatsy:providers:check` OK; `build:builtin-knowledge:check` OK; `check-chatsy-artifacts` OK (20,498 entradas en `app.asar`, 432 licencias/avisos, 4,555 archivos de texto, 1,400 checksums, 14 marcadores prohibidos ausentes).
- **Suites ejecutadas en esta misión (sin solapes):**
  - **main `src/main/updater/__tests__` (10 archivos):** **98 passed, 0 failed**. Incluye las suites oficiales previas ampliadas (`archive`, `engine`, `feed`, `health`, `helperTransaction`, `network`, `plan`) y las nuevas `state.test.ts`, `hardening.test.ts` y `productionBoundary.test.ts`.
  - **shared `src/shared/updater/__tests__` (2 archivos):** **21 passed, 0 failed** (`versions` con orden `dev<beta/rc<stable` y replay; `contracts`).
  - **scripts hardening (2 archivos):** **8 passed, 0 failed** (`chatsy-014c-hardening`, `chatsy-015-updater-hardening`).
  - **renderer AboutSettings + useDoctorController (2 archivos):** **29 passed, 0 failed** (11 + 18).
  - **main doctor `provider.test.ts` + IPC `app.test.ts` (2 archivos):** **34 passed, 0 failed** (22 + 12).
  - **Total alcance de la misión:** **190 passed, 0 failed** (18 archivos).
- **Fallos históricos preexistentes (reproducidos, no ocultados):**
  - `src/main/core/preboot/__tests__/chromiumFlags.test.ts`: **11 passed, 1 failed** (Linux Wayland espera llamada individual `enable-features, GlobalShortcutsPortal` vs. lista combinada; archivos idénticos a la base v0.3.0/v0.2.4).
  - `src/main/ai/__tests__/AiService.test.ts`: **220 passed, 2 failed** (expectativas en inglés frente a mensajes localizados; deuda histórica documentada desde misiones anteriores).

## 2. Matriz de cierre POS-015-01..04

| Hallazgo | Regresiones independientes | Resultado |
|---|---|---|
| **POS-015-01** Respaldo integral/rollback | `helperTransaction.test.ts`: `user-files`, `user-notes`, `exports`, `unknown-top-level`, `empty-user-dir`, modos, cuarentena completa, rollback repetido; `hardening.test.ts`: modificaciones/eliminaciones/creaciones, cuarentena con contenido nuevo, WAL/SHM (`better-sqlite3`) restaurado, archivo bloqueado (`FileShare.None`) aborta antes de swap, hardlink en datos aborta; `plan.test.ts`: medición completa; dinámico: v0.3.0→v0.3.1 con datos sembrados | **PASS** |
| **POS-015-02** Frontera de confianza | `productionBoundary.test.ts`: entorno malicioso no cambia habilitación/feed/claves; mapa fijado vacío; fuentes sin marcadores; helper por defecto con autoridad vacía; inyección explícita de prueba; `app.asar` oficial sin `CHATSY_UPDATER_DEV_TEST`/URLs/clave de prueba/`chatsy-dev-test`/`CHATSY_UPDATER_`; lanzamiento oficial con entorno malicioso sin transacción/helper/staging ni feed alternativo | **PASS** |
| **POS-015-03** Anti-replay durable | `state.test.ts`: siembra limpia, bloqueo con historial/corrupto, commit/rollback, cuarentena, `minimumUpdaterVersion=99.0.0`, replay, canales; `feed.test.ts`: rechazo antes de pedir manifiesto, replay; `engine.test.ts`: estado corrupto/ausente falla cerrado sin HTTP, replay, cambio de agua antes de instalar, descriptor futuro; `helperTransaction`/`hardening`: commit/rollback/retry; dinámico: rollback conserva `maxHealthyVersion=0.3.0`, reintento y commit a 0.3.1 | **PASS** |
| **POS-015-04** Helper/TOCTOU/hardlinks | `hardening.test.ts`: matriz de 13 mutaciones (archivo+`SHA256SUMS.txt` coordinados, descriptor/manifiesto/firma, journal, paquete, hardlink en autoridad/extraído/árbol/datos, junction/symlink de `authority`/`extracted`), autoridad no autorizada/revocada, helper sustituido mismo tamaño/script/hardlink, `readInventory`/`verifyInventoryMatchesTree` rechazan `nlink>1`, recuperación idempotente; `engine.test.ts`: archivo+checksum coordinados; dinámico: helper CLI autentica y aplica el fixture firmado; fault injection | **PASS** |

## 3. Entorno local de releases simuladas

`scripts/chatsy/updater-simulation.mjs` genera descriptor/manifiesto firmados con clave Ed25519
sintética efímera (no persiste la privada) y verifica firmas/tamaños/SHA-256/SHA-512. En la validación
dinámica se generó y verificó el fixture `0.3.2-dev.1` (canal dev) con `--minimum-updater-version 0.3.0`
sobre el ZIP oficial v0.3.1: 6 archivos (`release-info.json` con `testOnly:true`, `test-public-key.pem`,
manifiesto/descriptor y sus `.sig.json`), sin clave privada ni `PRIVATE KEY` en los archivos. Las pruebas
unitarias usan el mismo modelo de fixtures en memoria (`createTestKeys`, `createTestRelease`).

## 4. Validación dinámica Windows x64

### 4.1 Artefacto y escaneo

- **Artefacto:** `dist/CHATSY-STUDIO-0.3.1-win-x64-portable.zip`, **449,495,914 bytes**,
  SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`,
  SHA-512 `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`;
  coincidente con `SHA256SUMS-0.3.1.txt`/`SHA512SUMS-0.3.1.txt`.
- **Integridad:** extracción 7-Zip en ruta Unicode/espacios: **1,401 archivos / 1,115,796,706 bytes**;
  `SHA256SUMS.txt` interno con 1,400 entradas y **1,400/1,400** hashes verificados; 9 documentos
  empaquetados coincidentes byte a byte con el repositorio; sin `chatsy-data` ni `app-update.yml`.
- **`app.asar`:** 20,498 entradas, 279 JS en `out/main`, `package.json` interno
  `chatsy-studio` `0.3.1` `AGPL-3.0-or-later`; 0 apariciones de `CHATSY_UPDATER_DEV_TEST`,
  `CHATSY_UPDATER_TEST_FEED_BASE_URL`, `CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64`,
  `chatsy-dev-test`, `isUpdaterTestMode` y `CHATSY_UPDATER_`; marcadores funcionales del updater
  presentes; `provider-local-account`/«Cuenta local predeterminada» presentes y 0 de
  `provider-cherry-account`/`Cuenta de Cherry` en `out/renderer|main`.
- **Históricos:** v0.3.0 SHA-256 `f3b1bd37fbf9681a0a42c296c96904b66240783d954c9cae31ed6283184891ef` y
  v0.2.4 SHA-256 `9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad` intactos.

### 4.2 Lanzamiento oficial con variables maliciosas

La app empaquetada v0.3.1 se lanzó desde la extracción limpia con
`CHATSY_UPDATER_DEV_TEST=1`, `CHATSY_UPDATER_TEST_FEED_BASE_URL=https://attacker.invalid/feed` y
`CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64` de atacante: completó onboarding y UI principal, creó
`chatsy-data/updates/state.json` normal (`currentVersion=maxHealthyVersion=0.3.1`, sin `testMode`),
no creó `transaction.json`, `helper/` ni `staging/`, no contactó el feed alternativo y cerró limpio
(`forcedClose=false`).

### 4.3 Flujo transaccional aislado v0.3.0 → v0.3.1

Arnés aislado (`portable-tools/dynamic-update-031.ts`) con motor real, `UpdaterHttpClient` alimentado
desde el ZIP oficial v0.3.1, autoridad Ed25519 sintética efímera y helper CLI renderizado con esa
autoridad (misma lógica de inyección que `writeHelperBundle`). El verificador Authenticode se inyectó
como `valid` únicamente para ejercitar la ruta Stable porque A-02 sigue `NotSigned`; el reporte lo marca
`authenticodeSimulated: true`.

- **Escenario 1 — fault injection y recuperación:** `swap-old-mid` interrumpe el swap (`FAILPOINT`,
  journal `swapping`); `rollback-app-mid` interrumpe la recuperación (`FAILPOINT`, journal
  `rolling-back`); `recover` reanudado completa `rolled-back`, restaura la app v0.3.0 y los datos
  completos, y conserva `maxHealthyVersion=0.3.0`.
- **Escenario 2 — swap y rollback con datos modificados:** helper CLI autentica el manifiesto firmado,
  verifica el árbol extraído contra el ZIP, crea respaldo v2 integral (15 archivos sembrados en el
  arnés, manifiesto con modos/directorios/exclusiones) y aplica swap: la app coincide con la extracción
  oficial v0.3.1 y `chatsy-data` queda byte a byte igual; journal `awaiting-first-boot` relativo sin
  rutas absolutas; `backupManifestSha256` verificado. La versión nueva simulada modifica
  `user-files/important.txt`, elimina `user-notes/journal.md`, crea `exports/new-export.txt` y
  `brand-new-unknown-dir/created.txt`, modifica `unknown-top-level/keepsake.txt` y elimina
  `empty-user-dir`. Con salud `failed`, `recover` restaura app v0.3.0 y datos byte a byte, conserva el
  contenido de la versión fallida en `recovery/<tx>/` y mantiene el respaldo; estado `rolled-back` con
  `maxHealthyVersion=0.3.0`.
- **Escenario 3 — reintento y commit empaquetado:** nuevo check/download/install y helper CLI aplican
  v0.3.1 (app idéntica a la extracción oficial, datos preservados, respaldo verificado) y dejan
  `awaiting-first-boot`. La app empaquetada v0.3.1 se lanza con `--chatsy-update-health-check=<tx>`:
  escribe marcador `ok` (tx `853764ac-40f6-422e-a13d-ddd5d9e79688`, versión 0.3.1), confirma
  `committed`, actualiza `state.json` a `currentVersion=maxHealthyVersion=0.3.1`, elimina
  rollback/staging y helper, conserva el respaldo y los datos de usuario (incluida la fila SQLite
  sembrada), coincide con el árbol oficial y cierra limpio. Sin procesos residuales.

### 4.4 Evidencia reproducible

- **Validador:** `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-tools\validate-native-updater-031.mjs`
  (SHA-256 `fb5b9d050fbd8a13340077df9e35e123cc7625d35dc57461ddc55775c5661c86`).
- **Arnés:** `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-tools\dynamic-update-031.ts`
  (SHA-256 `9141829482cfa4b9efd357b41aee07981c2bae131a57a889b3fac8aba5f067f7`); copia en evidencia
  `dynamic-update-031-harness.ts.txt`.
- **Reporte final:** `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-031\evidence\native-updater-validation.json`
  — **PASS, 51 aserciones, 0 fallos**, SHA-256
  `328d609c50bcc2bab6e687868db50e3ab5a6291d7c8b545fbf2f700dca5e6de9` (coincide con
  `native-updater-validation.sha256.txt`); incluye el subreporte `dynamic-update-031.json`
  (**PASS, 26 aserciones, 0 fallos**) y logs de lanzamiento/cierre.
- **Build:** `pnpm chatsy:portable:build` exit 0; log
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-build-031.log`.

## 5. Limitaciones y pendientes

- **Producción:** sin clave Ed25519 real ni feed público aprobado; `PINNED_RELEASE_PUBLIC_KEYS` vacío;
  cualquier apply en el binario oficial falla cerrado hasta provisión del propietario.
- **A-02:** ejecutable `NotSigned`; Stable permanece bloqueado en producción; la validación dinámica usa
  verificador Authenticode simulado marcado en evidencia.
- **Linux real (C-01):** TAR.GZ y reglas de plataforma tienen cobertura de fixtures; la
  reautenticación del helper para TAR.GZ/POSIX y la validación real Linux quedan pendientes y no se
  declara soporte.
- **Campo:** USB/SSD físico, cambio real de letra de unidad, segunda PC/VM limpia, Norton en entorno
  limpio, proveedores reales y revisión legal N-07 siguen pendientes.
- **Riesgo residual TOCTOU:** ventana mínima entre el último hash y el rename/uso ante un atacante local
  con escritura concurrente; documentada en `DIESEL_UPDATER_FINDINGS_RESOLUTION.md` §4.4.
