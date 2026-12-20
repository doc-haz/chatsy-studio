# CHATSY STUDIO v0.3.0 — Validación del Native Updater

- **Fecha:** 2026-12-20.
- **Entorno:** Windows 11 Pro x64 (`10.0.26300`), Node `v26.15.1`, pnpm `12.6.0`, git `2.56.1`.
- **Base:** v0.2.4 (`223be735082e0280b364bd12d42679bc1210cabc`).
- **Alcance:** validación interna Windows x64; el actualizador permanece deshabilitado en
  distribución (`CHATSY_APP_UPDATES_ENABLED=false`) y no se declara soporte Linux estable.

## 1. Pruebas automatizadas

- **Typecheck:** `pnpm typecheck:node` exit 0; `pnpm typecheck:web` exit 0.
- **Lint/formato:** `oxlint --deny-warnings` exit 0 y `oxfmt --check` OK sobre 54
  archivos modificados/nuevos (updater, UI, doctor, scripts); `git diff --check` sin errores.
- **Checks:** `chatsy:version:check` OK (`0.3.0`, stable, package/constants/manifest/history/
  builder/identity); `chatsy:i18n:check` OK (7,859 claves renderer y 425 main, UTF-8 estricto);
  `chatsy:branding:check` OK (46 assets/19 recursos); `chatsy:providers:check` OK (71
  proveedores/44 OpenAI-compatible); `build:builtin-knowledge:check` OK;
  `check-chatsy-artifacts` OK (20,498 entradas en `app.asar`, 432 licencias/avisos, 4,555
  archivos de texto, 1,400 checksums, 14 marcadores prohibidos ausentes).
- **Suites finales (sin solapes):**
  - **main afectado (24 archivos): 339 passed, 1 failed (340).** El único fallo es
    **preexistente y ajeno**: `src/main/core/preboot/__tests__/chromiumFlags.test.ts`
    («Linux Wayland» espera una llamada individual `enable-features, GlobalShortcutsPortal`
    mientras la implementación agrega la lista combinada; ambos archivos son idénticos a la
    base `223be735082e…` y no fueron tocados por la misión). Excluyendo ese archivo:
    **23 archivos, 328 passed, 0 failed**. Incluye los **7 archivos del updater: 78 passed**,
    doctor `provider.test.ts` 22 passed, preboot, `app.test.ts` y `AppUpdaterService*`.
  - **shared updater (2 archivos):** `versions.test.ts` 4 + `contracts.test.ts` 17 =
    **21 passed**.
  - **scripts hardening (2 archivos):** `chatsy-014c-hardening` 3 +
    `chatsy-015-updater-hardening` 5 = **8 passed**.
  - **renderer (2 archivos):** `AboutSettings.test.tsx` 11 (incluye 2 nuevos del panel Native
    Updater) + `useDoctorController.test.tsx` 18 = **29 passed**.
  - **Total:** **397 passed** y el único fallo preexistente de `chromiumFlags`; sin ese archivo
    ajeno, **386 passed, 0 failed** en el alcance de la misión.

## 2. Matriz de fallos y recuperación

| Escenario | Evidencia automatizada | Resultado |
|---|---|---|
| Firmas Ed25519 | `signature-feed`/`feed.test.ts`: manifiesto/descriptor manipulados, clave privada incorrecta, sobre inválido, `keyId` desconocido y revocado | PASS |
| Manifiesto/descriptor | `contracts.test.ts`: schema estricto, canal/versión incoherentes, URL HTTP, credenciales en URL, asset incorrecto, duplicados, build metadata; `feed.test.ts`: downgrade, `minimumVersion`, versión no coincidente, canal erróneo | PASS |
| Descarga/hashes | `network.test.ts`: HTTPS obligatorio, redirecciones inseguras/excesivas, límites de tamaño, progreso, cancelación, reanudación con `Range`, `Content-Range` inválido; `feed.test.ts`: tamaño/SHA-256/SHA-512; `engine.test.ts`: artefacto corrupto | PASS |
| Espacio insuficiente | `plan.test.ts`: fórmula exacta 15%, umbral y `assertEnoughSpace`; `engine.test.ts`: falla antes de descargar sin escribir staging | PASS |
| Paquetes maliciosos | `archive.test.ts`: path traversal, absolutos, unidades, nombres reservados, symlinks, hardlinks, cifrado, duplicados, CRC corrupto, límites; TAR.GZ traversal/symlinks/enlaces duros/truncado; layout y `SHA256SUMS.txt` | PASS |
| Preparación UI/servicio | `engine.test.ts`: check→download→extracción→validación→staging→TOCTOU→awaiting-restart; `discardStaged`; canal con confirmación; opt-in auto-check; deshabilitado | PASS |
| Actualización correcta | `engine.test.ts` + `helper-transaction.test.ts`: swap, conservación de `chatsy-data`/archivos desconocidos, limpieza de obsoletos, salud `ok` y commit | PASS |
| Interrupción en cada fase | `helper-transaction.test.ts` failpoints en backup, swap, rollback de app y restauración de datos; `health.test.ts` fases pre-swap/swap/rolling-back; rollback idempotente | PASS |
| Fallo de arranque / rollback | `helper-transaction.test.ts`: nueva versión sale con código 1, marcador `failed`, timeout de salud sin matar; rollback automático y relanzamiento de versión anterior | PASS |
| Migraciones y vault | `plan.test.ts`: detección SQLite/journals; `helper-transaction.test.ts`: backup verificado, restauración con copia de recuperación y vault cifrado preservado/restaurado; `engine.test.ts`: migración pendiente fuerza respaldo | PASS |
| Cambio de ruta portable | `helper-transaction.test.ts`: raíz movida a ruta Unicode/espacios antes de aplicar; journal sin rutas absolutas | PASS |
| Concurrencia | `helper-transaction.test.ts`: lock exclusivo rechaza segundo apply (`UPDATER_BUSY`) | PASS |
| Versión/artefactos | `scripts/__tests__/chatsy-015-updater-hardening.test.ts`: SemVer beta/rc/dev, nombres ZIP, consistencia de versión, hook CHATSY-only | PASS |
| Linux (compatibilidad estática/fixtures) | `archive.test.ts` TAR.GZ/PAX/permisos; `versions.test.ts` nombres Linux; **no validación Linux real (C-01)** | PARCIAL/PENDIENTE |

## 3. Entorno local de releases simuladas

`scripts/chatsy/updater-simulation.mjs` genera manifiesto y descriptor firmados con una clave
Ed25519 sintética efímera (la clave privada no se guarda) para un ZIP real, y permite verificar
firmas/hashes con `verify`. Las pruebas de `src/main/updater/__tests__/fixtures.ts` construyen
paquetes ZIP/TAR.GZ y respuestas HTTPS simuladas con las mismas reglas de contrato.

## 4. Validación dinámica Windows x64 sobre artefactos reales

- **Artefacto validado:** `dist/CHATSY-STUDIO-0.3.0-win-x64-portable.zip`,
  **449,460,167 bytes**, SHA-256
  `f3b1bd37fbf9681a0a42c296c96904b66240783d954c9cae31ed6283184891ef` (coincide con
  `SHA256SUMS-0.3.0.txt` y el reporte), SHA-512
  `4fb192e81d1bf1f3d620e3ada531e5431b7af108cdc40383dcb68469d55cff24ae41971e02773125b9cd121c3c2ee5b2764208cf459548aa8293adcb0e21a18a`.
- **Validador:** `portable-tools/validate-native-updater-030.mjs`;
  evidencia en `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-030\evidence\`.
  Reporte `native-updater-validation.json` **PASS, 49 aserciones, 0 fallos**, SHA-256
  `b40cf6727175951871ab01533303c32edcc44cf15a898c7a729c659db0790f6f` (coincide con
  `native-updater-validation.sha256.txt`).
- **Contenido del ZIP:** extracción 7-Zip con **1,401 archivos / 1,115,603,566 bytes**;
  `SHA256SUMS.txt` interno con 1,400 entradas; `app.asar` con 20,498 entradas y 279 JS en
  `out/main`; `package.json` interno `chatsy-studio` `0.3.0` `AGPL-3.0-or-later`; sin
  `chatsy-data` preexistente ni `resources/app-update.yml`. Los 9 documentos empaquetados
  (6 de `docs/`, `LEEME.txt`, `README-PORTABLE.txt`, `THIRD_PARTY_NOTICES.md`) coinciden
  byte a byte con el repositorio. `app.asar` contiene los marcadores del updater y del panel
  (`chatsy-update-health-check=`, `chatsy-channel-`, `nativeUpdater`, etc.), 22 apariciones
  de `provider-local-account`/`Cuenta local predeterminada` y **0** de
  `Cuenta de Cherry`/`provider-cherry-account` en `out/renderer|main`.
- **Arranque limpio 0.3.0:** la app empaquetada arranca desde una ruta con espacios/Unicode
  (`CHATSY STUDIO 0.3.0 - Ñandú 🚀`), completa onboarding («Continuar sin configurar»),
  muestra la UI principal, crea `chatsy-data/` dentro de la raíz portable (DB SQLite, logs,
  config), no crea transacción de actualización y cierra limpio por CDP
  (`forcedClose=false`). Sin residuos fuera de la raíz en el entorno aislado.
- **Health check preboot:** con una transacción `awaiting-first-boot` (`tx-health-030-0001`)
  y directorios sintéticos de rollback/staging, el lanzamiento empaquetado con
  `--chatsy-update-health-check=<tx>` escribe
  `chatsy-data/updates/health/<tx>.json` (`status=ok`, versión `0.3.0`), marca el journal
  `committed` y elimina rollback/staging; la app permanece operativa y cierra limpia.
- **Swap real 0.2.4 → 0.3.0:** raíz extraída del ZIP histórico v0.2.4 con datos sintéticos
  (nota Unicode, `vault.json`, `boot.json`, log) y archivo desconocido del usuario; paquete
  v0.3.0 extraído en `chatsy-data/updates/staging/<tx>/extracted`; transacción con
  `requiresDataBackup=true`; helper real invocado con Node (equivalente a la copia externa
  del helper). Resultado: `status=swapped`, **1,401 archivos antiguos movidos a rollback y
  1,401 nuevos instalados**, `resources/app.asar` y `SHA256SUMS.txt` de la raíz coinciden con
  el paquete v0.3.0, `LEEME.txt` actualizado, rollback conserva asar/checksums v0.2.4,
  archivo desconocido intacto, `chatsy-data/` preservado byte a byte, journal en
  `awaiting-first-boot` con `backupPath` relativo y sin rutas absolutas, respaldo automático
  completo con manifiesto y 4 entradas verificadas por hash.
- **Rollback y restauración de datos:** tras el swap se modificó la nota de usuario y se
  creó un archivo nuevo; con marcador de salud `failed`, el helper `recover` devolvió
  `status=rolled-back`, restauró la app v0.2.4 (asar/checksums idénticos), restauró los
  datos previos, eliminó el archivo nuevo, preservó el archivo desconocido y creó
  `chatsy-data/recovery/tx-update-030-0001-…` con el contenido de la versión nueva; el
  journal quedó `rolled-back`.
- **Actualización real + commit:** segundo `apply` real, lanzamiento de la app empaquetada
  v0.3.0 con `--chatsy-update-health-check=tx-update-030-0002`: marcador `ok`, journal
  `committed`, rollback/staging eliminados (incluido `app.asar` antiguo gracias a
  `original-fs`), nota y respaldo conservados, onboarding/UI principal completados y cierre
  limpio. **No quedaron procesos `CHATSY STUDIO.exe`.**
- **Entorno simulado de releases:** `scripts/chatsy/updater-simulation.mjs generate` con el
  ZIP v0.3.0 produjo un fixture `0.3.1-dev.1` (canal `dev`) con manifiesto, descriptor y
  firmas Ed25519 desacopladas; `verify` confirmó firmas y tamaño/SHA-256/SHA-512 del ZIP; no
  se persistió ninguna clave privada (solo `test-public-key.pem` y `release-info.json` con
  `testOnly:true`).
- **Históricos y límites:** SHA-256 del ZIP v0.2.4 permaneció
  `9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad`; el ejecutable
  empaquetado sigue `NotSigned` (A-02).

## 4. Limitaciones y pendientes

- **Producción:** no hay clave Ed25519 real, feed público ni certificado Authenticode; el
  actualizador no debe habilitarse hasta provisión del propietario y autorización expresa.
- **A-02:** el ejecutable v0.3.0 sigue `NotSigned`; Stable permanece bloqueado.
- **Linux real:** TAR.GZ y reglas de plataforma están implementados y probados con fixtures,
  pero no se ejecutó validación dinámica Linux (C-01) ni se declara soporte.
- **Campo:** USB/SSD físico, cambio real de letra de unidad entre PCs, segunda PC/VM limpia,
  Norton en entorno limpio y proveedores reales quedan pendientes.
- **Helper:** se probó con el helper real en Windows x64 sobre el paquete v0.3.0 y raíces
  portables sintéticas; la copia del ejecutable para `ELECTRON_RUN_AS_NODE` y su tamaño están
  contemplados en el preflight de espacio.
