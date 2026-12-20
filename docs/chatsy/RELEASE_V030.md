# CHATSY STUDIO v0.3.0 «ALWAYS PORTABLE» — Informe de release e implementación

- **Fecha:** 2026-12-20.
- **Rama:** `chatsy-development`.
- **Commit base:** `223be735082e0280b364bd12d42679bc1210cabc` (v0.2.4).
- **Misión:** 015 — Native Updater (ingeniería interna, sin activación pública).
- **Versión:** `0.3.0` en `package.json`, `CHATSY_VERSION`, `product-manifest.json`, notas
  bilingües de `electron-builder.yml` / `release-history.json` y documentación portable.
- **Entorno:** Windows 11 Pro x64 (10.0.26300), Node `v26.15.1`, pnpm `12.6.0`, git `2.56.1`.
- **Estado:** candidato interno para auditoría independiente de DIESEL; **sin push, sin release
  público y con `CHATSY_APP_UPDATES_ENABLED=false`**.

## 1. Resumen ejecutivo

v0.3.0 implementa el Native Updater conforme a `NATIVE_UPDATER_SPEC.md` sin activar
actualizaciones automáticas:

- Motor portable con SemVer estricto y canales Stable/Beta/Dev; feed HTTPS de GitHub Releases sin
  tokens; manifiestos y descriptores firmados con Ed25519 de forma desacoplada; verificación
  independiente de tamaño, SHA-256, SHA-512 y Authenticode.
- Descarga con progreso, cancelación y reanudación; staging aislado en la misma unidad; extracción
  segura de ZIP y TAR.GZ con rechazo de traversal, symlinks, reparse points, cifrado, duplicados y
  límites; validación de layout y `SHA256SUMS.txt` interno.
- Helper copiado fuera del árbol reemplazado; journal persistente relativo; backup automático
  verificado antes de migraciones; swap idempotente; check de salud al arrancar; rollback
  automático con copia de recuperación; limpieza segura de obsoletos sin tocar `chatsy-data/`.
- Interfaz integrada en Acerca de; auto-check solo opt-in; cambio de canal con confirmación;
  protección contra downgrade; sin telemetría ni credenciales privadas.
- Build portable v0.3.0 con SemVer pre-release en el script de empaquetado y verificación de
  consistencia de versión (`chatsy:version:check`); hook Authenticode solo con variables CHATSY.

## 2. Artefacto final e integridad

- **Artefacto:** `dist/CHATSY-STUDIO-0.3.0-win-x64-portable.zip` — **449,460,167 bytes**.
  - SHA-256: `f3b1bd37fbf9681a0a42c296c96904b66240783d954c9cae31ed6283184891ef`
  - SHA-512: `4fb192e81d1bf1f3d620e3ada531e5431b7af108cdc40383dcb68469d55cff24ae41971e02773125b9cd121c3c2ee5b2764208cf459548aa8293adcb0e21a18a`
- `dist/SHA256SUMS-0.3.0.txt` y `dist/SHA512SUMS-0.3.0.txt` generados por
  `scripts/chatsy/build-portable-zip.mjs`; recalculados independientemente con `Get-FileHash`
  y coincidentes.
- **Extracción 7-Zip:** 1,401 archivos, 1,115,603,566 bytes descomprimidos;
  `SHA256SUMS.txt` interno con 1,400 entradas; `chatsy-portable.json` formato 1; sin
  `chatsy-data` preexistente ni `resources/app-update.yml`. Los 9 documentos empaquetados
  coinciden byte a byte con el repositorio.
- **`app.asar`:** 20,498 entradas; 279 JS en `out/main`; `package.json` interno
  `name=chatsy-studio`, `version=0.3.0`, `productName=CHATSY STUDIO`,
  `license=AGPL-3.0-or-later`; contiene el panel y motor del Native Updater, y la fila de
  diagnóstico renombrada `provider-local-account` / «Cuenta local predeterminada» (0
  apariciones de `provider-cherry-account` / «Cuenta de Cherry»). Sin bloques PEM con clave
  privada real ni tokens GitHub.
- **Históricos intactos:** v0.1.2, v0.2.0, v0.2.1, v0.2.2, v0.2.3 y v0.2.4 (SHA-256
  `9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad`) sin cambios.

## 3. Pruebas y validación

- **Build:** `pnpm chatsy:portable:build` **exit 0**; `check-chatsy-artifacts` **OK**
  (20,498 entradas en `app.asar`, 432 licencias/avisos, 4,555 archivos de texto, 1,400
  archivos verificados, 14 marcadores prohibidos ausentes); `chatsy:i18n:check` OK (7,859/425);
  `chatsy:branding:check` OK (46/19); `chatsy:providers:check` OK (71/44);
  `build:builtin-knowledge:check` OK; `chatsy:version:check` OK; `typecheck:node`/`typecheck:web`
  exit 0; `oxlint --deny-warnings` y `oxfmt --check` OK (54 archivos); `git diff --check` OK.
- **Pruebas finales:** main afectado 24 archivos **339 passed, 1 failed** — el fallo es el
  **preexistente y ajeno** de `chromiumFlags.test.ts` (Linux Wayland: expectativa de llamada
  individual vs. lista combinada; archivos idénticos a la base v0.2.4); sin ese archivo:
  23 archivos **328 passed, 0 failed**. Incluye 7 archivos del updater **78 passed** y
  `provider.test.ts` **22 passed**. Shared updater **21 passed** (2 archivos), scripts
  hardening **8 passed** (2 archivos), renderer `AboutSettings` + `useDoctorController`
  **29 passed** (2 archivos; AboutSettings 11 con 2 pruebas nuevas del panel). Total
  **397 passed** + 1 fallo preexistente; alcance de misión **386 passed, 0 failed**.
- **Validación dinámica Windows x64:** `validate-native-updater-030.mjs` **PASS, 49
  aserciones, 0 fallos**; `native-updater-validation.json` SHA-256
  `b40cf6727175951871ab01533303c32edcc44cf15a898c7a729c659db0790f6f`.
  - Arranque limpio empaquetado en ruta Unicode/espacios, onboarding/UI, `chatsy-data/`
    creado dentro de la raíz, sin transacción y cierre limpio (`forcedClose=false`).
  - Preboot health-check: marcador `ok`, `committed`, limpieza de rollback/staging, cierre limpio.
  - Swap real v0.2.4→v0.3.0 con helper: 1,401 archivos movidos a rollback e instalados,
    asar/checksums v0.3.0 y v0.2.4 verificados, archivo desconocido intacto, `chatsy-data/`
    byte a byte, journal relativo sin rutas absolutas, respaldo automático con 4 entradas
    verificadas; rollback con salud fallida restauró app/datos y preservó copia de recuperación.
  - Segundo apply real + lanzamiento empaquetado v0.3.0: health ok, `committed`, rollback y
    staging eliminados (incluido `app.asar` antiguo), nota/respaldo conservados, UI principal
    y cierre limpio.
  - `updater-simulation.mjs`: fixture `0.3.1-dev.1` (dev) firmado con Ed25519 y verificado
    (tamaño/SHA-256/SHA-512), sin persistir clave privada.
  - Documentos empaquetados coincidentes byte a byte; `app.asar` contiene el panel/motor y
    `provider-local-account`/«Cuenta local predeterminada» (0 rastros de
    `Cuenta de Cherry`/`provider-cherry-account` en `out/renderer|main`). Histórico v0.2.4
    intacto; sin procesos residuales; `CHATSY_APP_UPDATES_ENABLED=false`.

## 4. Límites y bloqueadores preservados

- **Distribución pública bloqueada:** no hay clave Ed25519 de producción ni feed público
  aprobado; el ejecutable sigue `NotSigned` (A-02); falta validación de campo (USB/SSD físico,
  segunda PC/VM limpia, Norton limpio), proveedores reales, revisión legal N-07 y Linux real
  C-01. **No se declara soporte Linux estable.**
- **Activación:** `CHATSY_APP_UPDATES_ENABLED=false` en el código y en los artefactos. Habilitar
  el actualizador, generar claves/certificados reales, publicar releases o activar workflows
  requiere autorización separada del propietario tras auditoría independiente.
- **NOVA:** los archivos y decisiones de NOVA (`NATIVE_UPDATER_SPEC.md`, workflows, políticas
  raíz, documentos de usuario) no fueron sobrescritos; NOVA debe revisar la coordinación de
  claves/feed y sincronizar su documentación editorial.
- **Legacy `electron-updater`:** permanece detrás de la bandera falsa y no se usa en portable;
  `RELEASE_HISTORY_URL` ya no apunta a un dominio `.invalid` y apunta al patrón público de
  GitHub Releases; no se habilitaron comprobaciones automáticas.

## 5. Veredicto interno

**Veredicto interno:** **candidato interno Windows x64 listo para reauditoría independiente
de DIESEL y aceptación del propietario**, con condiciones: `CHATSY_APP_UPDATES_ENABLED=false`
y sin activación pública; provisión pendiente de clave Ed25519 real, feed público aprobado y
certificados Authenticode (A-02 `NotSigned`); Linux real C-01, validación física
USB/SSD/segunda PC/VM/Norton, proveedores reales y revisión legal N-07 pendientes; el fallo
preexistente de `chromiumFlags.test.ts` (ajeno, archivos idénticos a la base) y los 2 fallos
preexistentes de `AiService.test.ts` quedan registrados sin ocultarse. Artefacto final:
`dist/CHATSY-STUDIO-0.3.0-win-x64-portable.zip` (449,460,167 bytes; SHA-256
`f3b1bd37fbf9681a0a42c296c96904b66240783d954c9cae31ed6283184891ef`); validación dinámica
**PASS** (49 aserciones, `native-updater-validation.json` SHA-256
`b40cf6727175951871ab01533303c32edcc44cf15a898c7a729c659db0790f6f`). Sin push ni release
público; artefactos históricos intactos.
