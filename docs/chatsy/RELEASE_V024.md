# CHATSY STUDIO v0.2.4 «ALWAYS PORTABLE» — Informe de release, privacidad y validación

- **Fecha:** 2026-12-20.
- **Rama:** `chatsy-development`.
- **Commit base:** `1613bcacaca9bf541f174af0b0c2d4c436f34d72` (v0.2.3).
- **Misión:** 014-C — cierre de hallazgos F-01..F-06 de DIESEL (`DIESEL_AUDIT_V023.md`) y deuda
  técnica de `AiService`, sin nuevas funcionalidades, sin cambios de branding y sin Native Updater.
- **Versión:** `0.2.4` en `package.json`, `CHATSY_VERSION`, `product-manifest.json`, notas bilingües
  `electron-builder.yml` / `resources/cherry-studio/release-history.json` y documentación portable.
- **Entorno de build/validación:** Windows 11 Pro x64 (10.0.26300), Node `v26.15.1`, pnpm `12.6.0`,
  git `2.56.1`, Electron empaquetado `45.2.2` (sin cambios).
- **Alcance:** candidato interno para reauditoría dirigida de DIESEL y aceptación del propietario;
  **sin push, sin release público y sin modificar artefactos históricos**.

## 1. Resumen ejecutivo

v0.2.4 responde a los hallazgos de la auditoría 014-B sin ampliar el producto:

- **F-01 (MEDIUM, corregido):** el sistema central de redacción y `LoggerService` cubren ahora
  Authorization Basic/Bearer, cabeceras de autenticación, PEM y `ENCRYPTED PRIVATE KEY`, Stripe,
  Slack, GitHub clásico/fine-grained, Google API/OAuth, Azure SAS, credenciales en URLs y query
  params, JWT, AWS y prefijos de proveedores compatibles, en mensajes, strings anidados, JSON
  serializado, contexto, errores y stacks. Se preservan `isSensitiveKey`, la exención numérica de
  contadores y los diagnósticos benignos; se verificó con archivos `.log` reales.
- **F-02 (LOW, endurecido):** el replay de resultados MCP se reconstruye explícitamente desde
  `content` + `structuredContent`, sin depender de una denylist; se descartan metadatos superiores
  arbitrarios, rutas, IDs y referencias internas, se conserva íntegro `structuredContent` y el aviso
  de media ilegible omite también el basename (solo modalidad/MIME/dimensiones).
- **F-03 (no reproducido):** el incidente nativo `0xC0000005` queda registrado como no reproducido
  y de causa indeterminada, con evidencia original preservada; no se modificó código productivo.
- **F-04 (corregido el falso verde):** las pruebas POSIX que retornaban antes de ejecutar en Windows
  ahora se reportan como `skipped`; la validación dinámica POSIX/symlink/fsync se traslada a la
  misión Linux (C-01), sin declarar soporte Linux.
- **F-05 (evidencia corregida):** el validador v0.2.4 guarda inventarios completos pre/post, delta
  clasificado (Chromium/LevelDB, respaldo del validador, logs y sidecars), bytes reales frente a
  UTF-16/code points y hash del reporte. La evidencia histórica v0.2.3 se preserva sin reescribir.
- **F-06 (complementado):** pruebas dirigidas funcionales por unidad, con escenarios negativos y
  fault injection donde aplica; la matriz y clasificación están en
  `DIESEL_FINDINGS_RESOLUTION.md` §7.
- **`AiService`:** los 2 fallos (CherryIN image-compression y mensaje localizado de imagen Google
  vacía) se registran como deuda técnica preexistente ajena a U-09; no se alteraron expectativas ni
  se deshabilitaron pruebas.

Se mantienen `ALWAYS PORTABLE`, `appId`, `chatsy://`, `chatsy-data/`, vault, branding, es-MX/Unicode,
`CHATSY_UPSTREAM_VERSION=2.2.8`, `CHATSY_APP_UPDATES_ENABLED=false` y `CHATSY_TELEMETRY_ENABLED=false`.

## 2. Cambios implementados

- **F-01:** `src/shared/utils/redaction.ts`, `src/main/core/logger/LoggerService.ts`,
  `redaction.test.ts` (79), `LoggerService.test.ts` (16) y nuevo
  `LoggerService.fileRedaction.test.ts` (2, transports reales y lectura de archivos). `PRIVACY.md` y
  `docs/chatsy/SECURITY.md` documentan garantías demostradas y límites.
- **F-02:** `messageCapabilities.ts` (reconstrucción allowlist `content`/`structuredContent`),
  `messageRules.ts` y `outboundMediaBudget.ts` (sin basename/ruta/`fileEntryId` en media ilegible),
  con regresiones en `messageCapabilities.test.ts`, `toolMediaStore.test.ts` y
  `outboundMediaBudget.test.ts`.
- **F-04:** `fs.test.ts` (10 pruebas) y `dataReset.test.ts` (5 pruebas) convertidas a
  `it.skipIf`/`itPosix`; sin retornos tempranos contados como `passed`.
- **F-06:** nuevo `scripts/__tests__/chatsy-014c-hardening.test.ts` (pins Node y ejecución real de
  `cross-spawn` `.cmd` con argumentos) además de las suites dirigidas existentes por unidad.
- **Versión y documentos:** `package.json`, `constants.ts`, `product-manifest.json`,
  `electron-builder.yml`, `release-history.json`, `PRIVACY.md`, `docs/chatsy/SECURITY.md`,
  `CREDENTIAL_VAULT.md`, `IDENTITY.md`, `PORTABLE_ARCHITECTURE.md`, `PORTABLE_UPDATE_GUIDE.md`,
  `LEEME.txt`, `README-PORTABLE.txt`, `NORTON_DETECTIONS.md`, `THIRD_PARTY_NOTICES.md`,
  `PORTABLE_VALIDATION.md`, `CHANGELOG.md`, `RELEASE_V024.md` y `DIESEL_FINDINGS_RESOLUTION.md`.

## 3. Artefacto final e integridad

- `dist/CHATSY-STUDIO-0.2.4-win-x64-portable.zip` — **449,391,837 bytes**.
  - SHA-256: `9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad`
  - SHA-512: `bbf3d8f9072bc5db08f865f75808237644c2d1701c903b8641630af8ee13a6546541d5d8bbd2e5466ce62e8ccc6ab96389cc0043f7491fd8933c8be8616c79b0`
- `dist/SHA256SUMS-0.2.4.txt` y `dist/SHA512SUMS-0.2.4.txt` generados por
  `scripts/chatsy/build-portable-zip.mjs`; hashes recalculados de forma independiente con
  `Get-FileHash` y coincidentes (`match=True` en SHA-256 y SHA-512).
- ZIP extraído con 7-Zip: **1,401 archivos, 301 carpetas, 1,115,417,256 bytes** descomprimidos;
  `SHA256SUMS.txt` interno cubre **1,400 archivos**; sin `chatsy-data` preexistente ni
  `resources/app-update.yml`. `check-chatsy-artifacts`: **OK**, 20,498 entradas en `app.asar`,
  432 entradas de licencias/avisos, 4,555 archivos de texto, 1,400 archivos verificados y 14
  marcadores prohibidos ausentes. Inspección de `app.asar`: versión `0.2.4`,
  `name=chatsy-studio`, `productName=CHATSY STUDIO`, `license=AGPL-3.0-or-later`.
- **Históricos intactos:** SHA-256 de `dist/SHA256SUMS.txt` (`23711690…`), v0.1.2
  (`e75a910c…`/`ddcbd9e3…`/`46798050…`), v0.2.0 (`da48dfc4…`), v0.2.1 (`20c73186…`), v0.2.2
  (`dd16b8b1…`) y v0.2.3 (ZIP `f1de6b22727035af…` con checksum coincidente) sin cambios.

## 4. Validaciones y pruebas

### 4.1 Build, tipos y checks

- **`pnpm chatsy:portable:build`: exit 0.** Ejecutó `pnpm build`, `typecheck:node`,
  `typecheck:web`, `chatsy:i18n:check` **OK** (7,822 claves renderer y 425 main, UTF-8 estricto e
  integridad Unicode), empaquetado `dir`, `check-chatsy-artifacts` **OK** (20,498 entradas en
  `app.asar`, 432 entradas de licencias/avisos, 4,555 archivos de texto, 1,400 archivos
  verificados, 14 marcadores prohibidos ausentes), staging y ZIP/checksums.
- **Checks independientes finales:** `pnpm typecheck:node` exit 0; `pnpm typecheck:web` exit 0;
  `chatsy:branding:check` **OK** (46 assets/19 recursos); `chatsy:providers:check` **OK** (71
  proveedores/44 OpenAI-compatible); `build:builtin-knowledge:check` **OK**; `oxlint
  --deny-warnings` exit 0 sobre los 14 archivos TS modificados/nuevos; `oxfmt --check` **OK**
  (14 archivos); `git diff --check` sin errores. El ZIP se construyó después del último cambio de
  código (`redaction.ts` y `messageCapabilities.ts`) y contiene los marcadores nuevos.

### 4.2 Pruebas dirigidas, funcionales y deuda técnica

- **Suites dirigidas finales (sin solapes):** main 22 archivos **1,020 passed, 32 skipped, 2
  failed**; shared `redaction.test.ts` **79 passed**; scripts
  `chatsy-014c-hardening.test.ts` **3 passed**; renderer 3 archivos **116 passed**. Total
  **1,218 passed, 32 skipped**; los 2 únicos fallos son la deuda técnica preexistente de
  `AiService.test.ts`.
- **F-01:** `redaction.test.ts` 79 (26 casos sintéticos nuevos), `LoggerService.test.ts` 16 y
  `LoggerService.fileRedaction.test.ts` 2 con `DailyRotateFile` real y lectura de los `.log`
  generados; cubre Basic/Bearer, cabeceras, PEM cifrado, Stripe/Slack/GitHub/Google/Azure,
  URLs/query params, anidados, JSON, errores/stacks y preserva `isSensitiveKey`, contadores
  numéricos y diagnósticos benignos (`promptTokens=123`, `author:`, prosa `Bearer
  authentication`).
- **F-02:** `messageCapabilities.test.ts`, `toolMediaStore.test.ts`,
  `outboundMediaBudget.test.ts`, `durableMediaExtension.test.ts` y `reactiveMediaRetry.test.ts`
  cubren reconstrucción allowlist `content`/`structuredContent`, metadata superior arbitraria,
  campos de negocio preservados, MCP activo/inactivo y solo texto, visión vs texto, presupuesto
  de media y aviso de archivo ilegible sin ruta/nombre/`fileEntryId`.
- **F-04 y F-06:** `fs.test.ts` y `dataReset.test.ts` reportan sus casos POSIX como `skipped`
  (incluidos en los 32 skipped); `scripts/__tests__/chatsy-014c-hardening.test.ts` valida los
  pins de Node y la ejecución real de un shim `.cmd` mediante cross-spawn 7.1.2. La matriz de
  cobertura por unidad (U-01..U-12) con niveles U/I/R y escenarios negativos/fault injection está
  en `DIESEL_FINDINGS_RESOLUTION.md` §7.
- **`AiService` (deuda técnica):** los 2 fallos de `src/main/ai/__tests__/AiService.test.ts`
  persisten sin cambios: CherryIN espera `image/png` y recibe `image/webp`; la imagen Google
  vacía espera el texto en inglés y recibe la cadena localizada en español. Son preexistentes y
  ajenos a U-09; no se alteraron expectativas ni se deshabilitaron pruebas, y no bloquean la
  reauditoría dirigida de F-01..F-06.

### 4.3 Evidencia F-05 y validación portable real

- **`validate-portable-024.mjs`:** **PASS**, **109 aserciones**, 0 fallos; `validation-report.json`
  209,864 bytes, SHA-256 `426f9e4bdd4325b10c239cf26b9958f766bb29c3b9a984e490cdac3cdf1862d5`
  (coincide con `validation-report.sha256.txt`). Tres lanzamientos del `.exe` empaquetado con
  código 0 y cierre limpio: `fresh-024` 18.5 s, `source-023` 41.4 s, `updated-024` 29.0 s; sin
  errores de consola; solo tráfico loopback (`127.0.0.1`, puertos 9 y 18141), sin peticiones
  externas. Evidencia en `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-024\evidence\`.
- **Perfil limpio 0.2.4:** `isPackaged=true`, `isPortable=true`, defaults de privacidad intactos
  (`remote_catalogs=false`, `data_collection=false`, `auto_update=false`,
  `notification.center.official=false`, `spell_check=false`), vault sin inicializar, sin residuos
  fuera de la carpeta portable.
- **Actualización 0.2.3 → 0.2.4:** vault desbloqueado con la misma contraseña, respaldo cifrado
  (7,442 bytes, `plaintextLeak=false`), restauración (73 proveedores, 13 preferencias), rechazo de
  contraseña incorrecta, preferencia sensible restaurada; asistente importado, base de conocimiento
  e ítem, skill local, nota, MCP, archivos de usuario con `ñ`/Unicode y exportación con emoji
  conservados byte a byte.
- **F-05 (evidencia corregida):** pre **271** → post **280** archivos; **11 añadidos** (1 respaldo
  del validador, 2 sidecars de auditoría, 7 `LOG.old` de rotación Chromium/LevelDB, 1 estado de
  perfil), **46 cambiados** por uso normal y **2 eliminados** (`cherrystudio.sqlite-shm`/`-wal`
  efímeros); 0 faltantes inesperados; los 5 archivos de usuario/notas/exportaciones/vault
  conservaron su SHA-256. Logs: **2 `.log` = 93,153 bytes** en disco/UTF-8, **92,813 unidades
  UTF-16**, **92,813 code points**; **4 sidecars `*-audit.json` = 2,528 bytes**; 6 archivos
  escaneados, **0 fugas** de las 4 credenciales sintéticas. Manifiestos y delta completos en la
  carpeta de evidencia (`pre-update-manifest.json`, `post-update-manifest.json`,
  `updated-manifest-delta.json`); el primer intento fallido del validador se conserva en
  `chatsy-014c-evidence\f05-first-validator-attempt-report.json`.

## 5. Actualización segura 0.2.3 → 0.2.4 conservando `chatsy-data`

Procedimiento validado en vivo (detalle en `docs/chatsy/PORTABLE_UPDATE_GUIDE.md`,
`LEEME.txt`/`README-PORTABLE.txt` del ZIP):

1. Cierra CHATSY STUDIO por completo y confirma que no quedan procesos `CHATSY STUDIO.exe`.
2. Guarda una copia completa de la carpeta portable actual (o de `chatsy-data/`) como rollback; si
   usas el vault, exporta además un respaldo cifrado fuera de la carpeta.
3. Verifica SHA-256/SHA-512 del ZIP nuevo contra `dist/SHA256SUMS-0.2.4.txt` y
   `dist/SHA512SUMS-0.2.4.txt`.
4. Extrae **todo** el ZIP nuevo en una carpeta nueva y vacía; nunca lo extraigas encima de la
   carpeta actual.
5. Con la app cerrada, copia tu carpeta `chatsy-data/` existente completa junto al nuevo
   `CHATSY STUDIO.exe` (alternativa: reemplaza solo archivos de la aplicación conservando
   `chatsy-data/`). Nunca edites, muevas ni borres `chatsy-data/` con la app abierta.
6. Abre la nueva versión; el vault conserva la misma contraseña maestra y no requiere reautenticar
   proveedores. Comprueba conversaciones, asistentes importados, credenciales/vault, Skills, MCP,
   bases de conocimiento, ajustes y archivos de usuario.
7. Si algo falla, cierra y restaura la copia completa previa. Tras migrar SQLite no hay downgrade
   soportado. No hay autoactualización ni instalador.

## 6. Bloqueadores y límites preservados

- **DIESEL reaudit:** este informe y `DIESEL_FINDINGS_RESOLUTION.md` son la entrega de EXTRA para
  reauditoría dirigida; la aprobación final y el inicio de Native Updater corresponden al
  propietario tras esa revisión.
- **Validación real de proveedores con credenciales del propietario:** `LIVE PROVIDER VALIDATION
  PENDING - OWNER ACTION REQUIRED` (OpenRouter identidad/favicon, imágenes SiliconFlow, Command Code
  GOAT, OpenCode Go, CHATSY HOME y otros). HOTFIX-001 sigue equivalente a upstream.
- **F-03:** incidente `0xC0000005` no reproducido y de causa indeterminada; sin cambio de producto.
  Evidencia original preservada; si reaparece, capturar código real, WER/minidump y reproducir con
  `maxWorkers` acotado.
- **F-04/C-01 Linux real:** las pruebas POSIX/symlink/fsync se omiten explícitamente en Windows y
  deben ejecutarse en Ubuntu/ROG Ally X; **no se declara soporte Linux estable**.
- **F-02 residual:** `structuredContent` se conserva íntegro como carga de negocio del servidor MCP;
  contenido privado puesto por un servidor dentro de `structuredContent` es visible al modelo por
  diseño.
- **F-01 límites:** defensa por campos y patrones reconocidos, no DLP ni detección universal;
  secretos arbitrarios sin formato, texto libre y valores bajo claves no sensibles pueden persistir
  en logs; revisar antes de compartir.
- **Cuarentenas de restauración:** `restore-staging.corrupt-<epoch>` puede contener datos sensibles
  hasta Reset App Data; no se recoge automáticamente.
- **Distribución:** A-02 Authenticode (`NotSigned`), USB físicos, segunda PC/VM limpia, Norton en
  entorno limpio, N-07 revisión legal, riesgos heredados A-06/B-01/B-02.
- **NOVA:** sus archivos y commits permanecen separados; las políticas raíz `PRIVACY.en.md`,
  `SECURITY.md` y `SECURITY.es.md` de NOVA no se tocaron en esta misión y deben sincronizarse en su
  flujo editorial.
- **AiService:** 2 fallos preexistentes registrados como deuda técnica; no bloquean la reauditoría
  dirigida de F-01..F-06.

## 7. Veredicto final

**Veredicto:** v0.2.4 es un **candidato interno Windows x64 listo para reauditoría dirigida de
DIESEL y aceptación del propietario**. F-01, F-02, F-04, F-05 y F-06 quedan cerrados con
evidencia reproducible y F-03 queda registrado como no reproducido y de causa indeterminada, sin
cambio de producto; los 2 fallos de `AiService` permanecen como deuda técnica preexistente. El
artefacto final es `dist/CHATSY-STUDIO-0.2.4-win-x64-portable.zip` (449,391,837 bytes; SHA-256
`9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad`) y la validación real terminó
**PASS** con 109 aserciones (`validation-report.json` SHA-256
`426f9e4bdd4325b10c239cf26b9958f766bb29c3b9a984e490cdac3cdf1862d5`).

**No es un release público ni autoriza el Native Updater** (`CHATSY_APP_UPDATES_ENABLED=false`).
Siguen pendientes explícitos: validación real de proveedores con credenciales del propietario,
Linux real C-01 (POSIX/symlink/fsync), Authenticode A-02 (`NotSigned`), USB físico/segunda
PC/VM limpia/Norton en entorno limpio, revisión legal N-07, riesgos heredados A-06/B-01/B-02 y
sincronización editorial NOVA de `PRIVACY.en.md`, `SECURITY.md` y `SECURITY.es.md`. Sin push ni
release público; artefactos históricos intactos.
