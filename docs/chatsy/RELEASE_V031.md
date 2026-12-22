# CHATSY STUDIO v0.3.1 — Native Updater Security & Transactional Hardening

- **Fecha:** 2026-12-20.
- **Rama:** `chatsy-development`.
- **Base:** v0.3.0, commit `5b120c7c79e3aed70f9af864ff71168fb2162ba5` (sobre v0.2.4 `223be735082e0280b364bd12d42679bc1210cabc`).
- **Misión:** 015-B — resolver los cuatro BLOCKER de `C:\Azuara\CHATSY_AUDITS\DIESEL_AUDIT_V030.md`.
- **Estado:** candidato interno Windows x64 corregido y validado; **actualizador deshabilitado en distribución** (`CHATSY_APP_UPDATES_ENABLED=false`); sin push ni release público; históricos v0.1.2..v0.3.0 intactos.
- **Informes:** `DIESEL_UPDATER_FINDINGS_RESOLUTION.md`, `NATIVE_UPDATER_IMPLEMENTATION.md`, `NATIVE_UPDATER_VALIDATION.md`, `PORTABLE_VALIDATION.md`, `CHANGELOG.md`.

## 1. Artefacto final e integridad

- **ZIP:** `dist/CHATSY-STUDIO-0.3.1-win-x64-portable.zip` — **449,495,914 bytes**.
  - SHA-256: `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`
  - SHA-512: `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`
- **Checksums externos:** `dist/SHA256SUMS-0.3.1.txt` y `dist/SHA512SUMS-0.3.1.txt`, calculados en streaming y coincidentes con ambos hashes.
- **Contenido:** extracción independiente 7-Zip en ruta Unicode/espacios; `app.asar` con 20,498 entradas y 279 JS en `out/main`; `package.json` interno `chatsy-studio` `0.3.1` `AGPL-3.0-or-later`; `SHA256SUMS.txt` interno con 1,400 archivos verificados; 9 documentos empaquetados coincidentes byte a byte con el repositorio; sin `chatsy-data` preexistente ni `resources/app-update.yml`.
- **Históricos:** v0.3.0 SHA-256 `f3b1bd37fbf9681a0a42c296c96904b66240783d954c9cae31ed6283184891ef` y v0.2.4 SHA-256 `9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad` intactos; el resto de artefactos v0.1.2..v0.2.3 no se tocó.
- **Firma:** `CHATSY STUDIO.exe` continúa `NotSigned` (Authenticode A-02 pendiente del propietario); no se usaron secretos reales ni se alteró el hook CHATSY-only.

## 2. Hallazgos corregidos (matriz de cierre)

| ID | Causa raíz | Corrección | Regresión / evidencia | Resultado |
|---|---|---|---|---|
| **POS-015-01** Respaldo/rollback incompletos | `BACKUP_ROOTS` limitado a 5 raíces; manifiesto sin modos/directorios; rollback restauraba solo esas raíces | Respaldo integral v2 de `chatsy-data` (excluye solo `updates/`, `backups/`, `recovery/`, `temp/`, `crashDumps/`) con archivos/directorios desconocidos, modos/mtimes, directorios vacíos y SQLite/WAL/SHM tras cierre coordinado; verificación criptográfica y de inventario; cuarentena completa en `recovery/<tx>/`; restauración y verificación byte a byte | `helperTransaction.test.ts`, `hardening.test.ts` (datos desconocidos, modos, WAL/SHM, archivo bloqueado, rollback repetido, cuarentena), `plan.test.ts`; validación dinámica v0.3.0→v0.3.1 | **PASS** |
| **POS-015-02** Autoridad de prueba por entorno en binario oficial | `CHATSY_UPDATER_DEV_TEST`, feed y clave pública leídos de `process.env`; estado/UI con `testMode` | Autoridad fijada en código (`PINNED_RELEASE_PUBLIC_KEYS` vacío); sin variables de entorno para activar/feed/claves; `testMode` retirado de estado/UI/IPC; helper solo acepta autoridad embebida en script generado; arnés aislado inyecta claves sintéticas explícitamente | `productionBoundary.test.ts`; escaneo de `app.asar` (0 marcadores prohibidos); lanzamiento oficial con entorno malicioso (sin transacción/helper/staging/feed alternativo; estado normal sin `testMode`) | **PASS** |
| **POS-015-03** Sin anti-replay ni `minimumUpdaterVersion` | No existía `state.json`/`maxHealthyVersion`; `minimumUpdaterVersion` solo era validado por Zod; sin reglas de canal explícitas | `state.ts` atómico con `currentVersion`, `maxHealthyVersion` monótono, canal, última transacción e identidad saludable; actualización solo tras health check; `minimumUpdaterVersion` aplicado antes de pedir el manifiesto y revalidado antes de descargar/instalar; replay/downgrade rechazados; orden `dev < beta/rc < stable`; estado ausente/corrupto fail-closed; rollback legítimo preserva agua y permite retry | `state.test.ts`, `feed.test.ts`, `engine.test.ts`, `helperTransaction.test.ts`, `hardening.test.ts`; validación dinámica con rollback y reintento | **PASS** |
| **POS-015-04** TOCTOU/helper/hardlinks | Helper confiaba en `SHA256SUMS.txt` mutable; helper reutilizado solo por tamaño; hardlinks (`nlink>1`) aceptados | Reautenticación Ed25519 de descriptor/manifiesto y binding journal↔estado↔manifiesto↔ZIP en el helper; verificación byte a byte del árbol extraído contra entradas del ZIP firmado; SHA-256 del helper ejecutable/script (no tamaño); rechazo de hardlinks, symlinks/reparse points, junctions y sustituciones; revalidación antes de cada rename | `hardening.test.ts` (matriz de 13 mutaciones, autoridad no autorizada/revocada, hardlinks, helper mismo tamaño/hardlink, rutas sustituidas), `engine.test.ts` (archivo+checksum coordinados), `productionBoundary.test.ts` | **PASS** |

El detalle completo de causa raíz, cambios, pruebas y límites está en
`docs/chatsy/DIESEL_UPDATER_FINDINGS_RESOLUTION.md`.

## 3. Validación integral

- **Pruebas automatizadas:** **190 passed, 0 failed** en el alcance de la misión (18 archivos):
  - main `src/main/updater/__tests__` (10 archivos): **98 passed** (incluye las 7 suites oficiales
    previas ampliadas y las nuevas `state.test.ts`, `hardening.test.ts`, `productionBoundary.test.ts`);
  - shared updater (2): **21 passed**; scripts hardening (2): **8 passed**;
  - renderer AboutSettings + useDoctorController (2): **29 passed**;
  - main doctor `provider.test.ts` + IPC `app.test.ts` (2): **34 passed**.
- **Fallos históricos preexistentes reproducidos:** `chromiumFlags.test.ts` **11 passed, 1 failed**
  (Linux Wayland; archivos idénticos a la base) y `AiService.test.ts` **220 passed, 2 failed**
  (expectativas en inglés frente a mensajes localizados; deuda histórica). No se ocultaron ni se
  modificaron esas pruebas.
- **Validación dinámica aislada Windows x64:** `portable-tools/validate-native-updater-031.mjs` +
  arnés `dynamic-update-031.ts` — **PASS, 51 aserciones, 0 fallos**; reporte
  `native-updater-validation.json` SHA-256
  `328d609c50bcc2bab6e687868db50e3ab5a6291d7c8b545fbf2f700dca5e6de9` (coincide con el sidecar
  `.sha256.txt`), subreporte dinámico **PASS, 26 aserciones, 0 fallos**. Cubre: extracción/verificación
  de 1,401 archivos y 1,400 checksums; `app.asar` 20,498 entradas/279 JS con 0 marcadores prohibidos;
  lanzamiento de la app oficial con entorno malicioso sin activación/transacción/helper/staging;
  actualización real de copias v0.3.0→v0.3.1 con ZIP oficial y helper real autenticado con clave
  sintética; fault injection (`swap-old-mid`, `rollback-app-mid`) y recuperación idempotente;
  rollback con datos modificados/eliminados/creados, cuarentena completa, respaldo v2 conservado y
  restauración byte a byte; reintento; health check preboot de la app empaquetada (tx
  `853764ac-40f6-422e-a13d-ddd5d9e79688`) que confirma `committed`, avanza
  `state.json` a `0.3.1`, limpia rollback/staging y conserva datos de usuario/SQLite; fixture simulado
  `0.3.2-dev.1` sin clave privada persistida; 0 procesos residuales. Evidencia en
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-031\evidence\`.
- **A-02 y límites de laboratorio:** el ejecutable oficial sigue `NotSigned`; el arnés dinámico inyecta
  un verificador Authenticode simulado para ejercitar la ruta Stable y lo marca
  (`authenticodeSimulated:true`). No sustituye la provisión de certificado real ni la validación de
  campo.
- **Checks estáticos:** `typecheck:node` y `typecheck:web` exit 0; `oxlint --deny-warnings` y
  `oxfmt --check` OK (33 archivos propios); `git diff --check` OK; `chatsy:version:check`
  (`0.3.1`, stable); `chatsy:i18n:check` OK (7,859/425); `chatsy:branding:check` OK (46/19);
  `chatsy:providers:check` OK; `build:builtin-knowledge:check` OK; `check-chatsy-artifacts` OK
  (20,498 entradas, 432 licencias/avisos, 4,555 texto, 1,400 checksums, 14 marcadores ausentes).

## 4. Diagnóstico y preservación

- Se mantiene el renombrado `provider-local-account` / «Cuenta local predeterminada» y la ausencia de rastros visibles de Cherry en la fila del doctor; la atribución legal AGPL/upstream se conserva en `LICENSE` y `THIRD_PARTY_NOTICES.md`.
- `chatsy-data` preservado en swap y restaurado en rollback; archivos desconocidos y de usuario (`user-files`, `user-notes`, `exports`, nivel superior, nombres Unicode/espacios) intactos; datos nuevos de versión fallida conservados en `recovery/`; respaldo pre-update conservado.
- Sin claves privadas reales, tokens, credenciales ni feed productivo. Sin activación de workflows; commits y trabajo de NOVA preservados; sin push ni publicación.

## 5. Gates y pendientes preservados

Provisión de clave(s) Ed25519 de producción y feed público aprobado; Authenticode A-02; validación Linux real C-01 y helper TAR.GZ/POSIX; USB/SSD físico, cambio real de letra de unidad, segunda PC/VM limpia, Norton en entorno limpio y proveedores reales; revisión legal N-07 y riesgos heredados de `DIESEL_FINDINGS_RESOLUTION.md`. El actualizador permanece deshabilitado (`CHATSY_APP_UPDATES_ENABLED=false`) hasta autorización expresa del propietario y reauditoría de DIESEL.
