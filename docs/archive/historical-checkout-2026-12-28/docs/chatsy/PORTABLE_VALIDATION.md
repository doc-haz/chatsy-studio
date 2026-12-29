# CHATSY STUDIO — Validación portable y evidencia

## v0.3.1 «ALWAYS PORTABLE» — Validación física externa (Misión 016, 2026-12-20/21)

> **Informe completo:** `docs/chatsy/PHYSICAL_PORTABLE_VALIDATION.md` (matriz de compatibilidad, checklist de
> instalación definitiva en CHATSY DRIVE, evidencia y hashes). **Veredicto físico:** PASS en el alcance ejecutado
> (Windows 11 Pro x64, USB externo exFAT, sin administrador, datos sintéticos, harness aislado); sin defectos nuevos
> bloqueantes; sin cambios funcionales, sin incremento de versión, sin push ni release público; updater productivo
> deshabilitado y claves productivas ausentes.
>
> **Entorno y dispositivo confirmado por el propietario:** `H:\00_CHATSY_STUDIO` sobre USB **Kingston DataTraveler
> 3.0**, volumen **H: AIR_RESCUE exFAT removible** (123,945,091,072 bytes; 53,175,779,328 libres al inicio). No se usó
> ni escribió en `I: CHATSY_DRIVE` ni en otros discos; no se formateó ni reparticionó. Sesión `doc_haz`,
> `isAdmin=false` (sin `SeDebugPrivilege`). Evidencia:
> `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-031-physical\evidence\`.

### F.1 Artefacto, integridad y preparación (Fase A)

- **ZIP:** `dist/CHATSY-STUDIO-0.3.1-win-x64-portable.zip` — **449,495,914 bytes**.
  - SHA-256: `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66` (coincide).
  - SHA-512: `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618` (coincide).
- Checksums externos `SHA256SUMS-0.3.1.txt` (`57b86db0…`) y `SHA512SUMS-0.3.1.txt` (`95c53a09…`) coherentes;
  históricos v0.3.0 (`f3b1bd37…91ef`) y v0.2.4 (`9278a21a…2ad`) intactos; `CHATSY STUDIO.exe` **`NotSigned`**
  (`phase-e-authenticode.json`).
- Extracción 7-Zip directa al USB en `H:\00_CHATSY_STUDIO\FASE B Ñandú 日本語\CHATSY STUDIO 0.3.1`:
  **1,401 archivos / 1,115,796,706 bytes**, manifiesto interno `SHA256SUMS.txt` **1,400/1,400**, sin `chatsy-data`
  preexistente ni `app-update.yml` (`phase-b-extraction.json`).
- Fixture de actualización simulada `0.3.2-dev.1` (dev, clave Ed25519 efímera `chatsy-dev-test`, `testOnly:true`)
  generado y verificado con `updater-simulation.mjs`; 6 archivos, sin clave privada persistida
  (`simulated-release-031/`).

### F.2 Portabilidad real en USB externo (Fase B)

- **Ejecución directa sin instalación y sin administrador:** app empaquetada v0.3.1 con `isPackaged=true`,
  `isPortable=true`, rutas bajo `H:\...\chatsy-data`; vault, defaults de privacidad/auto-update en `false`.
- **Datos sintéticos creados** (sin datos clínicos): vault con contraseña ficticia; proveedor mock loopback
  `127.0.0.1:18171` con API key cifrada; modelo `Mock Unicode`; asistente importado; MCP SSE inactivo; base de
  conocimiento + ítem; Skill local; 3 archivos de usuario (incluido `archivo-Ñandú-日本語.txt` y binario 0–255); nota;
  conversación real por UI con streaming SSE y exportación Markdown (`phase-b-seed-report.json`, 276 archivos en
  `chatsy-data`; 0 secretos sintéticos en claro; escaneo posterior de 283 archivos/13,381,734 bytes sin hallazgos).
- **Cierre/reapertura:** tres lanzamientos con perfiles de host **nuevos y vacíos** (incluidos reopen y
  post-reconexión), cierres limpios código 0 (`forcedClose=false`); vault bloqueado/desbloqueado, preferencia sensible,
  API key, asistente, MCP, KB, Skill, nota, conversación y follow-up persistidos; sin U+FFFD; solo loopback en
  NetLog/proxy/netstat (0 conexiones TCP externas, 0 peticiones externas).
- **Expulsión segura + reconexión física:** `Eject` COM retiró H: y el disco pasó a `No Media`; el propietario
  desconectó/reconectó; manifiesto completo idéntico **2,164 entradas / 1,684 archivos** (0 añadidos/eliminados/
  cambiados); app reabrió desde H:, vault/SQLite/chat íntegros y cierre limpio código 0
  (`phase-b-eject.json`, `phase-b-post-reconnect-report.json`).
- **Cambio real de letra H: → J: → H:** realizado por el propietario sin formatear. App desde `J:` con rutas
  `J:\...`, árbol de app **1,401 archivos idéntico byte a byte**, hashes de usuario/nota/exportación/vault idénticos,
  SQLite/chat/asistente, vault desbloqueado y cierre limpio código 0; **13/13 aserciones PASS**
  (`phase-b-letter-change-report.json`). Volumen devuelto a H: y verificado (`phase-b-letter-restored.json`).

### F.3 Persistencia, privacidad y límites (Fase C)

- **22/22 aserciones PASS** (`phase-c-report.json`). En los 3 lanzamientos, 0 archivos propios de CHATSY STUDIO fuera
  del directorio portable en `USERPROFILE/APPDATA/LOCALAPPDATA/TEMP/HOME` aislados; único archivo observado:
  `StartupProfileData-NonInteractive` de PowerShell (cache de SO/herramienta, sin datos de la app).
- Rutas legacy reales `C:\Users\doc_haz\AppData\Roaming\ChatsyStudio` y `C:\Users\doc_haz\.chatsy-studio` tienen mtime
  anterior a la misión y no fueron modificadas; sin claves de Registro de CHATSY STUDIO creadas. Todo dato de la app
  (SQLite, vault 439 bytes, user-files, user-notes, exports, cachés, logs, estado updater) reside bajo `chatsy-data`;
  logs muestran `Native Updater engine initialized` con `"enabled":false`; sin transacción/helper/staging en uso normal.
- **Process Monitor:** `NOT TESTED`/no viable porque Procmon 4.01 requiere elevación y la sesión no es administradora;
  no se desactivaron protecciones ni se pidió UAC. La conclusión se apoya en perfiles aislados, manifiestos, NetLog,
  proxy, netstat, rutas legacy y Registro. No se promete ausencia absoluta de rastros inevitables del SO anfitrión.

### F.4 Actualización transaccional física y compatibilidad (Fases D/E)

- **Fase D (simulación segura en `H:\00_CHATSY_STUDIO\FASE D - pruebas desechables 016`, sin desconexión física):**
  **PASS**, 0 fallos; reporte final `phase-d-report.json` **35/35 aserciones PASS** (incluye 28/28 de la parte 1 y la
  continuación + health commit). Se cubrió: release simulada firmada Ed25519 (`authenticodeSimulated:true`), semilla
  de 15 archivos/15 directorios (SQLite/Unicode/desconocidos/vacío) preservada byte a byte, **3 respaldos v2
  verificados** (15 archivos/15 directorios), interrupción controlada (`swap-old-mid`, `rollback-app-mid`), recuperación
  preboot con app empaquetada (`--chatsy-update-health-check=8b4d7626-162a-4390-ba59-7085b69622b9`: marcador `ok`,
  `committed`, state 0.3.1, limpieza rollback/staging/helper, respaldo conservado), rollback con cuarentena
  (`recovery/8aa813e6-650c-49ad-a0ec-1ad31090f766/`), reintento y commit final, **espacio insuficiente**
  (`INSUFFICIENT_SPACE` con cuota simulada de 1,024 bytes antes de pedir el ZIP), **archivo bloqueado**
  (`FileShare.None`: falla antes de swap sin mutar app/datos) y **pérdida de acceso simulada** (unidad ausente `Z:`
  falla cerrado sin crear rutas; recuperación posterior en ruta distinta completa `rolled-back`). El corte del
  contenedor a 30 min durante el staging de la parte 1 se recuperó como `INTERRUPTED_BEFORE_SWAP` y se completó con
  continuación sobre el estado verificado (no fue fallo del producto).
- **Fase E:** **exFAT en USB externo independiente PASS** (Fases B/C/D/E; limitaciones: sin permisos POSIX/hardlinks/
  symlinks/journaling, límite 4 GiB no alcanzado, usar expulsión segura); **Norton 360 activo** en este equipo sin
  bloqueos, sin desactivar protecciones ni crear exclusiones (**PASS local**; VM limpia no probada). **NTFS en volumen
  externo físico, FAT32, segunda PC/VM limpia, Norton en entorno limpio y Linux/TAR.GZ: NOT TESTED** (sin dispositivo/
  entorno independiente; `I: CHATSY_DRIVE` real intacto). Evidencia previa M015 en NTFS local C: se conserva como
  referencia, no como prueba física USB. Limitaciones FAT32 (4 GiB/archivo, sin journaling/permisos, etc.) y checklist
  de instalación definitiva en CHATSY DRIVE están en `PHYSICAL_PORTABLE_VALIDATION.md` §5 y §7.

### F.5 Evidencia e hashes clave

- `phase-a-artifact-integrity.json` SHA-256 `395648f45afd2dca5eb3f16e50b3a031a6f818cc847fc71770446350976b2d9d`;
  `phase-b-seed-report.json` `90bd07a9a2c94e864aae7b24753140a79929cd7c45f5e2cdee5cda61f02ae867`;
  `phase-b-reopen-report.json` `34bf6629d363f1f3392da85b5e93023f40be9c1b9504d400599bba0d0bc5cbd0`;
  `phase-b-manifest-before-eject.json` `e307df78898e5cc455a920d779aec1878ce4ba1e1a5f4461cbbaa9af9103f917`;
  `phase-b-eject.json` `f99e5c3d51366003663fe4301ba75f8550438b08b7b1b989dd371bd832136281`;
  `phase-b-post-reconnect-report.json` `91658e69cde093714851177a8a365d7a6588c6ba8f1b02e05c435eeaf3a114cf`;
  `phase-b-letter-change-report.json` `1eca538af9a54acb99b05d9c5a012c958e4c0b9184caced52a4933b07a7a49f7`;
  `phase-c-report.json` `013985ced6312ceb40fda0077ba3c7a2b7a3613d8412250b5b81f5b6ebf623c3`;
  `phase-d-part1-dynamic.stdout.log` `14aa53cfba3693d1ee6bb7a1f4041ed8feb8409a5b0505ea6501a5f1bc3d397d`;
  `dynamic-update-physical-cont-031.json` `1e5c23b137fb354dde6292c13516c909bee5147d2eb3a68794c8ed8fc61620ec`;
  `phase-d-report.json` `f215a680f58594ddaeaba14d2dd032f5dd4dca8ce198f5884cfd8f3ab509e4af`.
- Capturas: `phase-b-welcome.png`, `phase-b-main.png`, `seed-016-chat.png`, `phase-b-reopen-chat.png`,
  `phase-b-reopen-followup.png`, `phase-b-post-reconnect-chat.png`, `phase-b-letter-change-J-chat.png`,
  `health-commit-physical-016.png`. Scripts reproducibles copiados en `evidence/*.mjs.txt` y
  `physical-d-*harness.ts.txt`; índice en `evidence-index.json`.

## v0.3.1 «ALWAYS PORTABLE» — Native Updater security & transactional hardening (2026-12-20)

> Entorno: Windows 11 Pro x64 (10.0.26300), Node 26.15.1, pnpm 12.6.0, git 2.56.1.
> Base v0.3.0: `5b120c7c79e3aed70f9af864ff71168fb2162ba5`; misión 015-B
> (`DIESEL_AUDIT_V030.md` POS-015-01..04). Candidato interno; sin push ni release público;
> `CHATSY_APP_UPDATES_ENABLED=false`. Informes: `RELEASE_V031.md`,
> `DIESEL_UPDATER_FINDINGS_RESOLUTION.md`, `NATIVE_UPDATER_IMPLEMENTATION.md`,
> `NATIVE_UPDATER_VALIDATION.md`. Evidencia:
> `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-031\evidence\`.

### B.1 Artefacto final e integridad

- `dist/CHATSY-STUDIO-0.3.1-win-x64-portable.zip` — **449,495,914 bytes**.
  - SHA-256: `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`
  - SHA-512: `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`
- `SHA256SUMS-0.3.1.txt` y `SHA512SUMS-0.3.1.txt` coincidentes. Extracción 7-Zip:
  **1,401 archivos / 1,115,796,706 bytes**; `SHA256SUMS.txt` interno 1,400/1,400 hashes
  verificados; `app.asar` 20,498 entradas / 279 JS en `out/main`; `package.json` interno
  `chatsy-studio` `0.3.1` `AGPL-3.0-or-later`; 9 documentos empaquetados coincidentes byte a byte
  con el repositorio; sin `chatsy-data` preexistente ni `resources/app-update.yml`.
- **Históricos intactos:** v0.3.0 SHA-256
  `f3b1bd37fbf9681a0a42c296c96904b66240783d954c9cae31ed6283184891ef` y v0.2.4 SHA-256
  `9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad`; resto v0.1.2..v0.2.3 sin
  cambios.

### B.2 Construcción, checks y pruebas

- `pnpm chatsy:portable:build` **exit 0**; `check-chatsy-artifacts` **OK** (20,498 entradas, 432
  licencias/avisos, 4,555 archivos de texto, 1,400 checksums, 14 marcadores prohibidos ausentes);
  `chatsy:version:check` OK (`0.3.1`); `chatsy:i18n:check` OK (7,859/425);
  `chatsy:branding:check` OK (46/19); `chatsy:providers:check` OK;
  `build:builtin-knowledge:check` OK; `typecheck:node`/`typecheck:web` exit 0;
  `oxlint --deny-warnings` y `oxfmt --check` OK (33 archivos propios); `git diff --check` OK.
- **Pruebas del alcance:** **190 passed, 0 failed** (18 archivos): main updater 10 archivos **98
  passed**; shared updater 2 **21 passed**; scripts hardening 2 **8 passed**; renderer
  AboutSettings + useDoctorController 2 **29 passed**; doctor provider + IPC app 2 **34 passed**.
- **Fallos históricos preexistentes reproducidos:** `chromiumFlags.test.ts` **11 passed, 1 failed**
  (Linux Wayland; archivos idénticos a la base) y `AiService.test.ts` **220 passed, 2 failed**
  (expectativas en inglés vs. mensajes localizados); no se ocultaron ni modificaron.

### B.3 Validación dinámica Windows x64

- `portable-tools/validate-native-updater-031.mjs`: **PASS, 51 aserciones, 0 fallos**; reporte
  `native-updater-validation.json` SHA-256
  `328d609c50bcc2bab6e687868db50e3ab5a6291d7c8b545fbf2f700dca5e6de9` (coincide con
  `native-updater-validation.sha256.txt`); subreporte dinámico **PASS, 26 aserciones, 0 fallos**.
- **Entorno malicioso sobre app oficial:** arranque con `CHATSY_UPDATER_DEV_TEST=1`, feed y clave
  pública de atacante; onboarding/UI operativos, `state.json` normal 0.3.1 sin `testMode`, sin
  transacción/helper/staging, sin mención al feed alternativo; cierre limpio. `app.asar` con 0
  marcadores `CHATSY_UPDATER_DEV_TEST`, `CHATSY_UPDATER_TEST_FEED_BASE_URL`,
  `CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64`, `chatsy-dev-test`, `isUpdaterTestMode`,
  `CHATSY_UPDATER_`; `provider-local-account`/«Cuenta local predeterminada» conservado y 0
  `provider-cherry-account`/`Cuenta de Cherry`.
- **Fault injection y rollback:** `swap-old-mid` interrumpe el swap y `rollback-app-mid` la
  recuperación; `recover` reanudado restaura app v0.3.0 y datos completos; segundo apply real
  v0.3.0→v0.3.1 autentica el manifiesto Ed25519 y el ZIP oficial, crea respaldo v2 completo (15
  archivos sembrados, modos, directorios, exclusiones), conserva `chatsy-data` byte a byte; la
  versión fallida modifica/elimina/crea datos y, con salud `failed`, el rollback restaura todo byte a
  byte y conserva los cambios nuevos en `recovery/<tx>/`; respaldo intacto.
- **Reintento y health commit empaquetado:** tercer apply real deja `awaiting-first-boot`; la app
  empaquetada v0.3.1 con `--chatsy-update-health-check=<tx>` escribe marcador `ok`, confirma
  `committed`, avanza `state.json` a `currentVersion=maxHealthyVersion=0.3.1`, limpia
  rollback/staging/helper, conserva respaldo y datos de usuario (incluida fila SQLite), coincide con
  el árbol oficial y cierra limpio (tx `853764ac-40f6-422e-a13d-ddd5d9e79688`). Sin procesos
  residuales. Fixture simulado `0.3.2-dev.1` generado/verificado sin clave privada persistida.
- **Límites preservados:** A-02 `NotSigned` (el arnés usa verificador Authenticode simulado marcado
  `authenticodeSimulated:true`), clave/feed de producción, Linux real C-01, USB/SSD físico, cambio de
  letra de unidad, segunda PC/VM/Norton limpio, proveedores reales y revisión legal N-07.

## v0.3.0 «ALWAYS PORTABLE» — Native Updater y validación portable (2026-12-20)

> Entorno: Windows 11 Pro x64 (10.0.26300), Node 26.15.1, pnpm 12.6.0, git 2.56.1.
> Rama `chatsy-development`, base v0.2.4 `223be735082e0280b364bd12d42679bc1210cabc`;
> candidato interno para reauditoría de DIESEL y aceptación del propietario; sin push ni
> release público. `CHATSY_APP_UPDATES_ENABLED=false`.
> Informes: `RELEASE_V030.md`, `NATIVE_UPDATER_IMPLEMENTATION.md`,
> `NATIVE_UPDATER_VALIDATION.md`. Evidencia:
> `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-030\evidence\`
> (`native-updater-validation.json`, `.sha256.txt`, `stdout-*.log`, `stderr-*.log`,
> `close-*.json`, `simulated-release/`).

### A.1 Artefacto final e integridad

- `dist/CHATSY-STUDIO-0.3.0-win-x64-portable.zip` — **449,460,167 bytes**.
  - SHA-256: `f3b1bd37fbf9681a0a42c296c96904b66240783d954c9cae31ed6283184891ef`
  - SHA-512: `4fb192e81d1bf1f3d620e3ada531e5431b7af108cdc40383dcb68469d55cff24ae41971e02773125b9cd121c3c2ee5b2764208cf459548aa8293adcb0e21a18a`
- `SHA256SUMS-0.3.0.txt` y `SHA512SUMS-0.3.0.txt` coincidentes. Extracción 7-Zip:
  **1,401 archivos / 1,115,603,566 bytes**; `SHA256SUMS.txt` interno 1,400 archivos;
  `app.asar` 20,498 entradas / 279 JS en `out/main`; `package.json` interno
  `chatsy-studio` `0.3.0` `AGPL-3.0-or-later`; 9 documentos empaquetados coincidentes byte a
  byte con el repositorio; sin `chatsy-data` preexistente ni `resources/app-update.yml`.
- **Históricos intactos:** v0.1.2, v0.2.0, v0.2.1, v0.2.2, v0.2.3 y v0.2.4 (SHA-256
  `9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad`) sin cambios.

### A.2 Construcción, checks y pruebas

- `pnpm chatsy:portable:build` **exit 0**; `check-chatsy-artifacts` **OK** (20,498
  entradas, 432 licencias/avisos, 4,555 archivos de texto, 1,400 archivos verificados, 14
  marcadores prohibidos ausentes); `chatsy:version:check` OK (`0.3.0`);
  `chatsy:i18n:check` OK (7,859/425); `chatsy:branding:check` OK (46/19);
  `chatsy:providers:check` OK (71/44); `build:builtin-knowledge:check` OK;
  `typecheck:node`/`typecheck:web` exit 0; `oxlint --deny-warnings` y `oxfmt --check` OK
  (54 archivos); `git diff --check` OK.
- **Pruebas:** main afectado 24 archivos **339 passed, 1 failed** — único fallo
  preexistente y ajeno en `chromiumFlags.test.ts` (Linux Wayland espera llamada individual
  `enable-features` vs. lista combinada; archivos idénticos a la base v0.2.4). Sin ese
  archivo: 23 archivos **328 passed, 0 failed** (incluye 7 archivos del updater **78
  passed** y `provider.test.ts` **22 passed**). Shared updater **21 passed** (2 archivos);
  scripts hardening **8 passed** (2 archivos); renderer AboutSettings + useDoctorController
  **29 passed** (2 archivos; AboutSettings 11 con 2 nuevos del panel). Total **397 passed**
  + 1 fallo preexistente; alcance de misión **386 passed, 0 failed**.

### A.3 Validación dinámica Windows x64 (F-06/actualizador)

- `portable-tools/validate-native-updater-030.mjs`: **PASS, 49 aserciones, 0 fallos**;
  `native-updater-validation.json` SHA-256
  `b40cf6727175951871ab01533303c32edcc44cf15a898c7a729c659db0790f6f` (coincide con
  `.sha256.txt`).
- Arranque limpio empaquetado en ruta Unicode/espacios, onboarding y UI principal, creación
  de `chatsy-data/` dentro de la raíz, sin transacción y cierre limpio (`forcedClose=false`);
  health check preboot con marcador `ok`, transacción `committed`, limpieza de
  rollback/staging y cierre limpio.
- Actualización real v0.2.4→v0.3.0 con el helper transaccional: 1,401 archivos antiguos a
  rollback y 1,401 nuevos instalados; asar/checksums v0.3.0 y v0.2.4 verificados; archivo
  desconocido del usuario intacto; `chatsy-data/` preservado byte a byte; journal relativo
  sin rutas absolutas; respaldo automático con manifiesto y 4 entradas verificadas.
- Rollback con salud `failed`: restaura app v0.2.4 y datos previos, elimina archivo nuevo,
  conserva archivo desconocido y copia de recuperación
  (`chatsy-data/recovery/tx-update-030-0001-…`); journal `rolled-back`.
- Segundo apply real + lanzamiento empaquetado v0.3.0 con health check: marcador `ok`,
  `committed`, rollback/staging eliminados (incluido `app.asar` antiguo mediante
  `original-fs`), nota/respaldo conservados, UI principal y cierre limpio; sin procesos
  residuales. `updater-simulation.mjs` generó y verificó un fixture `0.3.1-dev.1` (canal
  dev) con firmas Ed25519 sintéticas sin persistir clave privada.
- **Diagnóstico:** `app.asar`/bundle contiene `provider-local-account` / «Cuenta local
  predeterminada» (22 apariciones) y **0** de `Cuenta de Cherry`/`provider-cherry-account`
  en `out/renderer|main`.

### A.4 Pendientes preservados

- Clave Ed25519 de producción, feed público aprobado y certificados Authenticode (A-02
  `NotSigned`) pendientes del propietario; actualizador deshabilitado en distribución.
- Linux real C-01, USB/SSD físico, segunda PC/VM limpia, Norton en entorno limpio,
  proveedores reales, revisión legal N-07 y riesgos heredados A-06/B-01/B-02.
- Fallos preexistentes registrados sin ocultar: `chromiumFlags.test.ts` (1, ajeno a esta
  misión, archivos idénticos a la base) y 2 de `AiService.test.ts`.

## v0.2.4 «ALWAYS PORTABLE» — Validación final (2026-12-20)

> Entorno: Windows 11 Pro x64 (10.0.26300), Node 26.15.1, pnpm 12.6.0, git 2.56.1.
> Rama: `chatsy-development`, base v0.2.3 `1613bcacaca9bf541f174af0b0c2d4c436f34d72`; los commits
> concurrentes de NOVA permanecen separados. Candidato interno para reauditoría dirigida de DIESEL y
> aceptación del propietario; sin push ni release público. Informe completo:
> `docs/chatsy/RELEASE_V024.md`; cierre de hallazgos: `docs/chatsy/DIESEL_FINDINGS_RESOLUTION.md`.
> Evidencia: `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-024\evidence\`
> (`validation-report.json`, `validation-report.sha256.txt`, `pre-update-manifest.json`,
> `post-update-manifest.json`, `updated-manifest-delta.json`, `netlog-*.json`, `fresh-welcome.png`,
> `fresh-main.png`, `source-023-chat.png`, `updated-chat.png`, `stdout-*.log`, `stderr-*.log`).

### A.1 Artefacto final, hashes y artefactos históricos

- `dist/CHATSY-STUDIO-0.2.4-win-x64-portable.zip` — **449,391,837 bytes**.
  - SHA-256: `9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad`
  - SHA-512: `bbf3d8f9072bc5db08f865f75808237644c2d1701c903b8641630af8ee13a6546541d5d8bbd2e5466ce62e8ccc6ab96389cc0043f7491fd8933c8be8616c79b0`
- `dist/SHA256SUMS-0.2.4.txt` y `dist/SHA512SUMS-0.2.4.txt` generados por
  `scripts/chatsy/build-portable-zip.mjs`; hashes recalculados de forma independiente con
  `Get-FileHash` (SHA-256 y SHA-512) y coincidentes (`match=True` en ambos).
- ZIP extraído limpiamente con 7-Zip: **1,401 archivos, 301 carpetas, 1,115,417,256 bytes**
  descomprimidos; `SHA256SUMS.txt` interno cubre **1,400 archivos**; presentes `chatsy-portable.json`,
  `LEEME.txt` (v0.2.4), `README-PORTABLE.txt`, `LICENSE`, `THIRD_PARTY_NOTICES.md`,
  `LICENSE.electron.txt`, `LICENSES.chromium.html`, `docs/` y `SHA256SUMS.txt`; sin `chatsy-data`
  preexistente ni `resources/app-update.yml`.
- `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`:
  **OK** — **20,498 entradas** en `app.asar`, **432 entradas de licencias/avisos**, **4,555
  archivos de texto**, **1,400 archivos verificados** contra `SHA256SUMS.txt` interno, **14
  marcadores prohibidos ausentes**; `app.asar` con versión `0.2.4`, `name=chatsy-studio`,
  `license=AGPL-3.0-or-later`.
- Inspección independiente de `app.asar`: `package.json` interno con `name=chatsy-studio`,
  `version=0.2.4`, `productName=CHATSY STUDIO`, `license=AGPL-3.0-or-later`; 20,498 entradas y
  279 archivos JS en `out/main`; presentes los marcadores de F-01/F-02 (`gsk_`, `github_pat_`,
  `xox`, `ENCRYPTED`, `stripe-secret-key`, `azure-sas-signature`, `sensitive-url-parameter`,
  `authorization-header`, `structuredContent`) y ausente `Original path:`; el registro de
  proveedores incluye `silicon-cn` y el host global `.com`.
- **Históricos intactos:** `dist/SHA256SUMS.txt` (`23711690…`), v0.1.2 (`setup` `e75a910c…`,
  `portable` `ddcbd9e3…`, `blockmap` `46798050…`, `latest.yml` `374b2309…`,
  `win-unpacked/resources/app.asar` `d156017e…`), v0.2.0 (`da48dfc4…`, `6573e55a…`, `80e36a6d…`),
  v0.2.1 (`20c73186…`, `16238d8d…`, `81ef96b6…`), v0.2.2 (`dd16b8b1…`, `4399bb33…`, `6b368fb6…`) y
  v0.2.3 (ZIP `f1de6b22727035af…` con `checksum_match=True` frente a `SHA256SUMS-0.2.3.txt`;
  `SHA256SUMS-0.2.3.txt` `eaf15ef6…`; `SHA512SUMS-0.2.3.txt` `7c48f16d…`) sin cambios.

### A.2 Construcción, calidad y pruebas funcionales

- `pnpm chatsy:portable:build` **exit 0** (incluye `pnpm build`, typechecks raíz y de paquetes,
  `chatsy:i18n:check` OK con 7,822 claves renderer y 425 main, empaquetado `dir`,
  `check-chatsy-artifacts` OK y staging/ZIP). Verificación independiente final:
  `pnpm typecheck:node` y `pnpm typecheck:web` exit 0; `chatsy:branding:check` OK (46 assets/19
  recursos); `chatsy:providers:check` OK (71 proveedores/44 OpenAI-compatible);
  `build:builtin-knowledge:check` OK; `oxlint --deny-warnings` exit 0 y `oxfmt --check` OK sobre
  14 archivos TS; `git diff --check` sin errores.
- **Pruebas dirigidas finales (sin solapes):** main 22 archivos **1,020 passed, 32 skipped, 2
  failed**; shared `redaction.test.ts` **79 passed**; scripts
  `chatsy-014c-hardening.test.ts` **3 passed**; renderer 3 archivos **116 passed**. Total
  **1,218 passed, 32 skipped**; los 2 fallos son exclusivamente la deuda técnica preexistente de
  `AiService.test.ts` (CherryIN `image/webp` vs `image/png`; imagen Google vacía localizada en
  español vs inglés) y no se ocultaron ni deshabilitaron.
- **Por unidad:** F-01 (`redaction` 79 + `LoggerService` 16 + archivo real 2), F-02 (replay
  MCP/media y presupuesto), F-04 (POSIX `skipped` explícitos en `fs.test.ts`/`dataReset.test.ts`),
  F-06 (`chatsy-014c-hardening`: pins Node y shim `.cmd` real con cross-spawn 7.1.2). Matriz
  completa U-01..U-12 en `DIESEL_FINDINGS_RESOLUTION.md` §7.

### A.3 Validación real, inventarios completos y logs (F-05)

- `validate-portable-024.mjs`: **PASS**, **109 aserciones**, **0 fallos**; `validation-report.json`
  209,864 bytes, SHA-256 `426f9e4bdd4325b10c239cf26b9958f766bb29c3b9a984e490cdac3cdf1862d5`
  (coincide con `validation-report.sha256.txt`). Tres lanzamientos reales del `.exe` empaquetado en
  perfil aislado, todos con código de salida 0 y cierre limpio (sin `forcedClose`):
  `fresh-024` 18.5 s, `source-023` 41.4 s y `updated-024` 29.0 s. Sin errores de consola; todo el
  tráfico observado es loopback (`127.0.0.1`, `127.0.0.1:9`, `127.0.0.1:18141`), sin peticiones
  externas ni proxy. Capturas: `fresh-welcome.png`, `fresh-main.png`, `source-023-chat.png`,
  `updated-chat.png`.
- **Instalación limpia 0.2.4:** `version=0.2.4`, `isPackaged=true`, `isPortable=true`, rutas bajo
  la carpeta extraída `...\chatsy-data\`; defaults de privacidad conservados
  (`remote_catalogs=false`, `data_collection=false`, `auto_update=false`,
  `notification.center.official=false`, `spell_check=false`); vault sin inicializar en perfil
  limpio; sin residuos en `%APPDATA%`/`%LOCALAPPDATA%`/home de la app.
- **Datos 0.2.3 y actualización a 0.2.4:** el perfil 0.2.3 creó vault con contraseña maestra,
  asistente importado, servidor MCP, base de conocimiento e ítem, skill local, nota, archivos de
  usuario con Unicode/Ñandú y exportación con emoji; todo se conservó tras sustituir la app por
  0.2.4. En 0.2.4: desbloqueo del vault con la misma contraseña, respaldo cifrado
  (`chatsy-credentials-….chatsy-backup.json`, 7,442 bytes, formato `chatsy-credential-backup` v1,
  `plaintextLeak=false`), restauración con 73 proveedores/13 preferencias, rechazo de contraseña
  incorrecta y preferencia sensible restaurada; DataApi devolvió asistente, ítem de conocimiento,
  skill y archivos/notas con los hashes esperados.
- **F-05 (inventarios completos y logs):** pre **271** archivos, post **280**; **11 añadidos**
  (1 respaldo del validador, 2 sidecars de auditoría, 7 `LOG.old` de rotación, 1 estado de perfil),
  **46 cambiados** por uso normal y **2 eliminados** (solo `cherrystudio.sqlite-shm`/`-wal`
  efímeros, categoría `sqlite-ephemeral-sidecar`); **ningún** archivo de usuario/notas/exportaciones/
  vault cambió o faltó (5 entradas preservadas con hash idéntico). Logs: 2 `.log` = **93,153 bytes**
  en disco/UTF-8, **92,813 unidades UTF-16**, **92,813 code points**; 4 sidecars `*-audit.json` =
  2,528 bytes; 6 archivos escaneados, **0 fugas** de las credenciales sintéticas. Evidencia:
  `pre-update-manifest.json`, `post-update-manifest.json`, `updated-manifest-delta.json`,
  `netlog-*.json`, `stdout-*.log`, `stderr-*.log`.

### A.4 Actualización segura y pendientes preservados (v0.2.4)

- Procedimiento seguro en `docs/chatsy/PORTABLE_UPDATE_GUIDE.md`, `LEEME.txt` y
  `README-PORTABLE.txt`: cerrar 0.2.3, rollback, verificar hashes 0.2.4, extraer en carpeta nueva y
  copiar `chatsy-data/` (o conservar la carpeta de datos reemplazando solo archivos de app). Probado
  en vivo 0.2.3 → 0.2.4.
- **Pendientes:** proveedores reales con credenciales del propietario, Linux real (C-01),
  A-02 Authenticode (`NotSigned`), USB físicos/segunda PC/VM limpia, Norton en entorno limpio,
  N-07 revisión legal, riesgos heredados A-06/B-01/B-02 y Native Updater (no implementado;
  `CHATSY_APP_UPDATES_ENABLED=false`). Las pruebas POSIX/symlink/fsync se omiten explícitamente en
  Windows y quedan trasladadas a Linux.

## v0.2.3 «ALWAYS PORTABLE» — Validación final (2026-12-20)

> Entorno: Windows 11 Pro x64 (10.0.26300), Node 26.15.1, pnpm 12.6.0, git 2.56.1.
> Rama: `chatsy-development`, base v0.2.2 `c56b5f6bf9`; los commits concurrentes de NOVA ya
> integrados en la rama permanecen separados del commit de MISSION 014-A. Candidato interno para
> auditoría independiente de DIESEL y aceptación del propietario; sin push ni release público.
> Informe completo: `docs/chatsy/RELEASE_V023.md`; matriz: `docs/chatsy/UPSTREAM_ADOPTION_MATRIX.md`.
> Evidencia: `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-023\evidence\`
> (`validation-report.json`, `netlog-*.json`, `fresh-welcome.png`, `fresh-main.png`,
> `source-021-chat.png`, `updated-chat.png`, `stdout-*.log`, `stderr-*.log`).

### A.1 Artefacto final, hashes y artefactos históricos

- `dist/CHATSY-STUDIO-0.2.3-win-x64-portable.zip` — **449,387,211 bytes**.
  - SHA-256: `f1de6b22727035af3e1b3e437ec32f12fd2d8e929f8efc92778f7fb53eea8ffc`
  - SHA-512: `c4c84812762d037285d0f8c9af274ade18dbd776269cee74b5a4b7ecbaa080bb8425592e8f2109dddab55b963fa8771600354a55f5afc3aeea453b150e811023`
- `dist/SHA256SUMS-0.2.3.txt` y `dist/SHA512SUMS-0.2.3.txt` generados por
  `scripts/chatsy/build-portable-zip.mjs`; hashes recalculados de forma independiente con
  `Get-FileHash` (SHA-256 y SHA-512) y coincidentes
  (`Get-FileHash SHA-256/SHA-512: MATCH_SHA256=true, MATCH_SHA512=true`).
- ZIP extraído limpiamente con 7-Zip: **1,401 archivos, 301 carpetas, 1,115,402,210 bytes**
  descomprimidos; `SHA256SUMS.txt` interno cubre **1,400 archivos**; `chatsy-portable.json`,
  `LEEME.txt`, `README-PORTABLE.txt`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `LICENSE.electron.txt`,
  `LICENSES.chromium.html`, `docs/` y `SHA256SUMS.txt` presentes; sin `chatsy-data` preexistente
  ni `resources/app-update.yml`.
- `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`:
  **OK** — **20,498 entradas** en `app.asar`, **432 entradas de licencias/avisos**, **4,555
  archivos de texto**, **1,400 archivos verificados** contra `SHA256SUMS.txt` interno, **14
  marcadores prohibidos ausentes**; `app.asar` con versión `0.2.3`, `name=chatsy-studio`,
  `license=AGPL-3.0-or-later`.
- Inspección independiente de `app.asar`: `package.json` interno con `name=chatsy-studio`,
  `version=0.2.3`, `productName=CHATSY STUDIO`, `license=AGPL-3.0-or-later`; 20,498 entradas y
  279 archivos JS en `out/main`; presentes `https://api.siliconflow.com`, `silicon-cn`,
  `X-OpenRouter-Title`, `github.com/doc-haz/chatsy-studio`, `supported_parameters`,
  `input_modalities`, `output_modalities` y `text-to-image`; ausente la URL exacta
  `https://cherry-ai.com` en `out/main`; `resources/provider-registry` incluye `silicon-cn` y el
  host global `.com` en `providers.json`/`provider-models.json`.
- **Históricos intactos:** `dist/SHA256SUMS.txt` (`23711690…`), v0.1.2 (`setup` `e75a910c…`,
  `portable` `ddcbd9e3…`, `blockmap` `46798050…`, `latest.yml` `374b2309…`,
  `win-unpacked/resources/app.asar` `d156017e…`), v0.2.0 (ZIP `da48dfc4…`,
  `SHA256SUMS-0.2.0.txt` `6573e55a…`, `SHA512SUMS-0.2.0.txt` `80e36a6d…`), v0.2.1
  (ZIP `20c73186…`, `SHA256SUMS-0.2.1.txt` `16238d8d…`, `SHA512SUMS-0.2.1.txt` `81ef96b6…`) y
  v0.2.2 (ZIP `dd16b8b1…` SHA-256 y `38f3dcb4…` SHA-512, con `SHA256SUMS-0.2.2.txt` y
  `SHA512SUMS-0.2.2.txt` revalidados contra el ZIP: ambos `true`) sin cambios.

### A.2 Construcción, calidad y pruebas ejecutadas

- `pnpm typecheck:node`: exit 0; `pnpm typecheck:web`: exit 0.
- `pnpm chatsy:portable:build`: **exit 0** (`pnpm build` + typecheck + `chatsy:i18n:check` +
  electron-builder `dir` + staging + `check-chatsy-artifacts` + ZIP/checksums).
- Checks CHATSY: `chatsy:i18n:check` **OK** (es-MX/es-ES 7,822 claves renderer y 425 main,
  UTF-8 estricto e integridad Unicode); `chatsy:branding:check` **OK** (46 assets / 19 recursos);
  `chatsy:providers:check` **OK** (71 proveedores / 44 OpenAI-compatible);
  `build:builtin-knowledge:check` **OK**; metadatos de release `0.2.3` con notas bilingües
  idénticas byte a byte (`exactNotesMatch=true`, 41 entradas).
- Pruebas (sin sumar suites solapadas):
  - **main dirigido (19 archivos de la misión):** **931 passed, 17 skipped**, 2 fallos
    preexistentes ajenos en `AiService.test.ts` (CherryIN image-compression `image/webp` vs
    `image/png`; mensaje localizado en español vs inglés para imagen Google vacía; documentados en
    M010 y no ocultados).
  - **main ampliado (74 archivos):** logger, messages, MCP connections, localModel
    acquisition/installation, aiSdk retry, restore, file y servicios de reset/backup:
    **1,128 passed, 20 skipped, 0 fallidos**.
  - **renderer dirigido:** 3 archivos **116 passed**; rerun final de `LocalModelsSection` +
    `useProviderEndpointActions` **43 passed**; **renderer utils ampliado**
    (`--maxWorkers=2`, 68 archivos): **1,451 passed**. Un intento sin límite de workers terminó
    con código nativo `0xC0000005` antes de reportar resultados; el reintento limitado pasó.
  - **shared completo:** 163 archivos, **2,958 passed, 2 skipped**; rerun de
    `redaction.test.ts`: **53 passed**.
  - **scripts dirigidos** (`desktop-packaging`, `chatsy-i18n-integrity`, manifiesto de
    conocimiento): 3 archivos, **19 passed**.
  - Cobertura por unidad: U-02 53+16; U-03 5 archivos/79; U-04 3 archivos/99 passed+3 skipped;
    U-05 2 archivos/87 passed+2 skipped; U-06 2 archivos/85 passed+12 skipped; U-07 main 36 /
    renderer 13; U-08 renderer 103; U-09 7 nuevos/de merge; U-10 368; U-11 11.
- **Interrupciones y atomicidad:** `restorePromotion.test.ts` simula crash pre-commit
  (`live-aside`), crash post-commit (`work-promoted`), revert interrumpido y fallo de marker
  write; `dataReset.paths.test.ts` valida el barrido acotado de cuarentenas. `fs.test.ts` +
  `fs.atomic-write-symlink.test.ts` cubren `prepareAtomicWrite`/abort/commit,
  `atomicWriteIfUnchanged`, modo POSIX, límite 40 saltos, `ELOOP` y cadenas colgantes. Las pruebas
  de symlink se omiten en Windows (requieren privilegio) y quedan para validación Linux real.
- `oxfmt --check` dirigido, `oxlint --deny-warnings`, `git diff --check` y resultados finales:
  ver `RELEASE_V023.md` §4.5.

### A.3 Pruebas reales desde extracción limpia y actualización conservando `chatsy-data`

- **Script y resultado:** `portable-tools/validate-portable-023.mjs` — **PASS, 106/106
  aserciones, 0 fallos**. Tres arranques controlados con cierres limpios código 0 sin cierres
  forzados (`forcedClose=false`; duraciones **67.0 s / 35.8 s / 27.0 s**).
- **Arranque 1 — extracción limpia 0.2.3, perfil nuevo:** `version=0.2.3`, `isPackaged=true`,
  `isPortable=true`, `appDataPath`/`configPath`/`logsPath` dentro de `chatsy-data/` de la
  extracción; vault `uninitialized`/`portable=true`; defaults `remote_catalogs=false`,
  `data_collection=false`, `auto_update=false`, `notification.center.official=false`,
  `spell_check=false`; bienvenida y onboarding en español; `GET /providers` offline HTTP 200 con
  `silicon` global (`https://api.siliconflow.com`) y `silicon-cn` regional; DB con ambos
  proveedores. Red: solo loopback (`127.0.0.1:9`, `127.0.0.1`); 0 conexiones TCP externas, 0
  peticiones al proxy, 0 errores de consola.
- **Arranque 2 — origen 0.2.2 con datos reales sembrados:** extracción limpia 0.2.2; vault
  inicializado con contraseña maestra ficticia; proveedor local `chatsy-home` contra mock
  `127.0.0.1:18141/v1` con API key ficticia cifrada; modelo `chatsy-home::mock-unicode`;
  preferencias de modelo/exportación y `data.backup.webdav.pass` cifradas; asistente importado
  «Asistente Importado 0.2.3» con prompt, descripción, emoji, modelo y grupo; MCP ficticio «MCP
  Portable Conservado» inactivo; base de conocimiento «Base Portable Conservada» con ítem de nota;
  Skill local `portable-skill-023`; nota de usuario `nota-portable-023.md` y archivos de usuario
  con Unicode/acentos. Conversación real por UI con el texto exacto de aceptación (acentos, `¿?`,
  `¡!`, emoji/CJK), streaming SSE fragmentado, menú contextual español y exportación Markdown;
  vault bloqueado antes de cerrar. Red: solo loopback (`127.0.0.1:9`, `127.0.0.1`,
  `127.0.0.1:18141`); 0 externas/proxy/errores; manifiesto `chatsy-data`: 272 archivos.
- **Actualización 0.2.2 → 0.2.3:** copia completa de `chatsy-data/` (272 archivos) a una segunda
  extracción limpia 0.2.3 con la app cerrada; carpeta 0.2.2 origen eliminada antes de arrancar la
  actualizada para impedir lecturas desde la ubicación antigua.
- **Arranque 3 — 0.2.3 actualizado con `chatsy-data` conservada:** `version=0.2.3`, rutas
  resueltas en la carpeta nueva; vault bloqueado con `hasVaultFile=true`, contraseña incorrecta
  rechazada y la misma contraseña maestra desbloquea; API key y preferencia sensible legibles tras
  desbloqueo y aún cifradas (`__chatsyVault`, sin texto claro) en SQLite; asistente/MCP/KB+ítem/
  Skill/nota y archivos persistentes vía DataApi; dos archivos de Skill con SHA-256 idéntico
  (`026e3a13…`); nota, exportación Markdown, archivos de usuario y `vault.json` con hash idéntico;
  conversación previa visible con texto exacto sin U+FFFD y mensaje posterior por UI que llevó los
  mensajes de 2 a 4 conservando los originales.
- **Respaldo/restore del vault en 0.2.3:** `credential_vault.export_backup` generó
  `chatsy-credentials-2026-12-20T11-27-28-610Z.chatsy-backup.json` (7,442 bytes, formato
  `chatsy-credential-backup` v1, sin secretos en claro); listado por IPC; restore con contraseña
  incorrecta rechazado y con contraseña correcta aplicado (counts: providers 73, preferences 13,
  skipped 0), restaurando la preferencia sensible modificada.
- **Privacidad de logs:** 2 archivos `.log` (109,261 bytes) en `chatsy-data/logs`; `leaks` todos
  falsos para API key ficticia, contraseña maestra, contraseña de respaldo y preferencia sensible.
- **Aislamiento:** 0 archivos en `.chatsy-studio`/`ChatsyStudio`/`CherryStudio` del perfil
  aislado, 0 archivos bajo `CHERRY_HOME` aislado y 0 escrituras inesperadas fuera de
  `chatsy-data/`; red solo loopback, 0 conexiones externas/proxy y 0 errores de consola.

### A.4 Actualización segura y pendientes preservados (v0.2.3)

- Procedimiento seguro actualizado en `docs/chatsy/PORTABLE_UPDATE_GUIDE.md`,
  `LEEME.txt` y `README-PORTABLE.txt`: cerrar la app, copia de rollback, verificar hashes,
  extraer en carpeta nueva y copiar `chatsy-data/` (o reemplazar solo archivos de app conservando
  `chatsy-data/`), abrir y comprobar. Probado en vivo con 0.2.2 → 0.2.3.
- **LIVE PROVIDER VALIDATION PENDING - OWNER ACTION REQUIRED:** identidad OpenRouter/favicon,
  generación real de imágenes SiliconFlow, Command Code GOAT, OpenCode Go, CHATSY HOME y otros
  proveedores con credenciales reales; favicon OpenRouter pendiente de publicación/solicitud a
  soporte. HOTFIX-001 equivalente a upstream; no requiere cambios.
- A-02 Authenticode (`NotSigned`), Linux x64 real (C-01; pruebas symlink POSIX omitidas en
  Windows), USB físicos CHATSY PRIME/LAB, segunda PC/VM limpia, Norton en entorno limpio,
  revisión legal N-07, riesgos A-06/B-01/B-02 y fallos ambientales F-05/F-06/watcher/symlinks/
  timeout y el crash nativo aislado de un lote renderer sin `--maxWorkers=2`.

## v0.2.2 «ALWAYS PORTABLE» — Validación final (2026-12-20)

> Entorno: Windows 11 Pro x64 (10.0.26300), Node 26.15.0, pnpm 12.6.0, git 2.56.1.
> Rama: `chatsy-development`, commits consolidados `7b4f29c98f`, `7276deed38` y `b4118a2475`
> sobre `2c137360f4` (v0.2.1). Candidato interno para auditoría independiente de NOVA y
> aceptación del propietario; sin push ni release público. Informe completo:
> `docs/chatsy/RELEASE_V022.md`. Evidencia:
> `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-022\evidence\`
> (`validation-report.json`, `netlog-*.json`, `fresh-welcome.png`, `fresh-main.png`,
> `source-021-chat.png`, `updated-chat.png`, `stdout-*.log`, `stderr-*.log`).

### A.1 Artefacto final, hashes y artefactos históricos

- `dist/CHATSY-STUDIO-0.2.2-win-x64-portable.zip` — **449,380,456** bytes.
  - SHA-256: `dd16b8b1cca93fecffec68f060dcd14b99f9894a1d1ca719bdde6d18e57c4eb0`
  - SHA-512: `38f3dcb460e6c6db5b2bb6b5f12fcef333a348f6dd7b16f22f327df93c3cf0eb285f6bb88b67aa8f9bb705d75a6c1eac3cd8ebf48bc65609d48b2ae70a5ca3dd`
- `dist/SHA256SUMS-0.2.2.txt` y `dist/SHA512SUMS-0.2.2.txt` generados por
  `scripts/chatsy/build-portable-zip.mjs`; hashes recalculados de forma independiente con
  `Get-FileHash` (SHA-256 y SHA-512) y coincidentes (`Get-FileHash SHA-256/SHA-512: MATCH_SHA256=true, MATCH_SHA512=true`).
- ZIP extraído limpiamente con 7-Zip: **1,401 archivos, 301 carpetas,
  1,115,381,755 bytes** descomprimidos; `SHA256SUMS.txt` interno cubre
  **1,400 archivos**; marcador `chatsy-portable.json`, `LEEME.txt`,
  `README-PORTABLE.txt`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `LICENSE.electron.txt`,
  `LICENSES.chromium.html`, `docs/` y `SHA256SUMS.txt` presentes; sin `chatsy-data`
  preexistente.
- `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`:
  **OK** — **20,498 entradas** en `app.asar`, **432 entradas de
  licencias/avisos**, **4,555 archivos de texto**, **1,400 archivos verificados**
  contra `SHA256SUMS.txt` interno, **14 marcadores prohibidos ausentes**;
  `app.asar` con versión `0.2.2`, `name=chatsy-studio`, `license=AGPL-3.0-or-later`.
  Inspección independiente del paquete: versión interna `0.2.2`, `name=chatsy-studio`, `license=AGPL-3.0-or-later`; `out/main` contiene `https://api.siliconflow.com`, `silicon-cn`, `X-OpenRouter-Title`, `github.com/doc-haz/chatsy-studio` y señales de metadatos oficiales (`supported_parameters`/`input_modalities`/`output_modalities`/`text-to-image`); 0 cadenas españolas corruptas y 0 URL exacta `https://cherry-ai.com` en `out/main`; `resources/provider-registry` incluye `silicon-cn` y la base global sin `/v1`.
- **Históricos intactos:** `dist/SHA256SUMS.txt` (`23711690…`), v0.1.2 (`setup` `e75a910c…`,
  `portable` `ddcbd9e3…`, `blockmap` `46798050…`, `latest.yml` `374b2309…`,
  `win-unpacked/resources/app.asar` `d156017e…`), v0.2.0 (ZIP `da48dfc4…`,
  `SHA256SUMS-0.2.0.txt` `6573e55a…`, `SHA512SUMS-0.2.0.txt` `80e36a6d…`) y v0.2.1
  (ZIP `20c73186…`, `SHA256SUMS-0.2.1.txt` `16238d8d…`, `SHA512SUMS-0.2.1.txt` `81ef96b6…`)
  sin cambios.

### A.2 Construcción, calidad y pruebas ejecutadas

- `pnpm typecheck:node`: exit 0; `pnpm typecheck:web`: exit 0.
- `pnpm chatsy:portable:build`: **exit 0** (`pnpm build` completo + i18n check +
  electron-builder `dir` + staging + `check-chatsy-artifacts` + ZIP/checksums).
- `pnpm exec oxfmt --check .`: **exit 0**, 10,905 archivos; `git diff --check`: exit 0.
- `oxlint --deny-warnings`: exit 0, 0 diagnósticos (solo aviso informativo de `@shadcn/lint` en stderr).
- Checks CHATSY: `chatsy:i18n:check` **OK** (es-MX/es-ES 7,822 claves renderer y 425 main,
  UTF-8 estricto e integridad Unicode); `chatsy:branding:check` **OK** (46 assets / 19
  recursos); `chatsy:providers:check` **OK** (71 proveedores / 44 OpenAI-compatible, presets
  ACP); `chatsy:artifacts:check` **OK**; `build:builtin-knowledge:check` **OK**.
- Pruebas (sin sumar suites solapadas):
  - **main dirigido** (`config.test.ts`, `listModels.test.ts`, `modelMetadata.test.ts`,
    `providerAttributionHeaders.test.ts`, `siliconProvider.test.ts`,
    `ProviderService.readMerge.test.ts`, `ModelService.test.ts`, `http.test.ts`): 8 archivos,
    **511 passed**.
  - **provider-registry** (`pnpm test:provider-registry`, incluye `silicon-regional.test.ts`):
    47 archivos, **708 passed**.
  - **renderer dirigido** (`modelSync.test.ts`, `useProviderModelPullReconcile.test.ts`,
    `providerSpecificSettingsRegistry.test.ts`, `oauth.test.ts`, `useProviderModelSync.test.tsx`,
    `ProviderSpecificSettings.test.tsx`): 6 archivos, **83 passed**.
  - **shared** (`src/shared/utils/__tests__/model.test.ts`): 1 archivo, **63 passed**.
  - **scripts** (`desktop-packaging.test.ts`, `chatsy-i18n-integrity.test.ts`,
    `generate-cherry-assistant-knowledge/__tests__/manifest.test.ts`):
    3 archivos, **19 passed**.
  - **Metadatos de release:** `readReleaseMetadata`/`readBuilderReleaseNotes`: versión `0.2.2`, primera entrada del historial `0.2.2`, notas bilingües idénticas byte a byte (`exactNotesMatch=true`, 40 entradas).
  - Suite amplia de `backport-release-fixes`/`package-release-freshness` sigue con fallos
    ambientales por `bash`/`jq` ausentes en Windows (F-05), ya documentados y ajenos a v0.2.2.

### A.3 Pruebas reales desde extracción limpia y actualización conservando `chatsy-data`

- **Script y resultado:** `portable-tools/validate-portable-022.mjs` — **PASS, 99/99
  aserciones, 0 fallos**. Tres arranques controlados con cierres limpios código 0 sin cierres
  forzados (duraciones 16.8 s / 33.8 s / 25.4 s); en el arranque actualizado se confirmó el
  diálogo normal «Todavía hay tareas en ejecución → Interrumpir y salir» (sin forzar proceso).
- **Arranque 1 — extracción limpia 0.2.2, perfil nuevo:** ruta
  `CHATSY STUDIO 0.2.2 - Ñandú limpio`; `version=0.2.2`, `isPackaged=true`, `isPortable=true`,
  `appDataPath/configPath/logsPath` bajo `chatsy-data` de la extracción; vault `uninitialized`;
  defaults `remote_catalogs=false`, `data_collection=false`, `auto_update=false`,
  `notification.center.official=false`, `spell_check=false`; bienvenida en español y
  onboarding continuable; `GET /providers` offline HTTP 200 (73 proveedores) con `silicon`
  (`https://api.siliconflow.com`, chat/Anthropic sin `/v1`) y `silicon-cn`
  (`https://api.siliconflow.cn/v1`, Anthropic `.cn`) independientes; DB con filas `silicon` y
  `silicon-cn`. Red: NetLog solo `127.0.0.1:9` y `127.0.0.1`; 0 conexiones TCP externas,
  0 peticiones al proxy, 0 errores de consola.
- **Arranque 2 — v0.2.1 origen con datos reales sembrados:** extracción limpia 0.2.1 en
  `CHATSY STUDIO 0.2.1 - Ñandú origen`; vault inicializado con contraseña maestra ficticia;
  proveedor local `chatsy-home` contra mock `127.0.0.1:18141/v1` con API key ficticia cifrada;
  modelo `chatsy-home::mock-unicode`; preferencias de modelo/exportación y preferencia sensible
  `data.backup.webdav.pass` cifrada; asistente importado «Asistente Importado 0.2.2» con prompt,
  descripción, emoji y grupo; servidor MCP ficticio «MCP Portable Conservado» inactivo;
  base de conocimiento «Base Portable Conservada» con ítem de nota; Skill local
  `portable-skill-022` instalada desde directorio; nota de usuario en SQLite y archivos de
  usuario (`nota-personal-022.md`, `archivo-ñandú.txt`, `nota-portable-022.md`) y exportación
  Markdown. Conversación real por la UI con el texto exacto de aceptación (acentos, ñ, ¿…?,
  emoji/CJK) y streaming SSE fragmentado a 5 bytes; menú contextual español
  `Exportar → Exportar como Markdown` con 3 ocurrencias exactas y 0 U+FFFD; vault bloqueado
  antes de cerrar. Red: solo loopback (`127.0.0.1:9`, `127.0.0.1`, `127.0.0.1:18141`),
  0 externas/proxy/errores de consola. Manifiesto `chatsy-data`: 271 archivos.
- **Actualización 0.2.1 → 0.2.2:** copia completa de `chatsy-data/` (271 archivos) a una
  segunda extracción limpia 0.2.2 (`CHATSY STUDIO 0.2.2 - Ñandú actualizado`) con la app
  cerrada; manifiesto copiado idéntico byte a byte (271/271); carpeta 0.2.1 original eliminada
  antes de arrancar para impedir lecturas desde la ubicación antigua.
- **Arranque 3 — 0.2.2 actualizado con `chatsy-data` conservada:** `version=0.2.2`, rutas
  resueltas en la carpeta nueva; vault persiste bloqueado (`hasVaultFile=true`), contraseña
  incorrecta rechazada y la misma contraseña maestra desbloquea; preferencia sensible y API key
  ficticia legibles tras desbloqueo; en SQLite siguen cifradas (`__chatsyVault`, sin texto
  plano). DataApi devuelve el asistente importado (mismos id/prompt/descripción/grupo), MCP,
  base de conocimiento con su ítem, Skill local, nota de usuario y archivos; SHA-256 idéntico
  antes/después para archivos de usuario, nota, exportación Markdown y `vault.json`; los
  2 archivos de la Skill conservan su hash. La conversación previa se abre con el texto exacto
  sin U+FFFD; se envió además un mensaje posterior con acentos por la UI (respuesta streaming
  del mock) y SQLite pasó de 2 a 4 mensajes en el mismo tema conservando los originales.
  Red: solo loopback; 0 externas/proxy/errores de consola; sin `.chatsy-studio`/`ChatsyStudio`
  en el perfil aislado ni archivos inesperados fuera del árbol portable.

### A.4 Actualización segura y verificación OpenRouter

- Procedimiento seguro documentado en `docs/chatsy/PORTABLE_UPDATE_GUIDE.md` (actualizado),
  `LEEME.txt` y `README-PORTABLE.txt` del ZIP: cerrar la app, copia de rollback, verificar
  hashes, extraer el ZIP nuevo en carpeta nueva y copiar `chatsy-data/` (alternativa: reemplazar
  solo archivos de app conservando `chatsy-data/`), abrir y comprobar. Probado en vivo en
  v0.2.2 con chatsy-data copiada byte a byte (ver A.3).
- Instrucciones breves para que el propietario confirme la nueva identidad OpenRouter con una
  solicitud real autorizada (sin compartir credenciales) en `docs/chatsy/RELEASE_V022.md` §7:
  la app nueva debe aparecer asociada a `https://github.com/doc-haz/chatsy-studio` /
  `CHATSY STUDIO`, separada de Cherry Studio; el favicon propio y el historial de 60.1K tokens
  previo quedan pendientes/no se migran automáticamente.

### A.5 Limitaciones y pendientes preservados (v0.2.2)

- **LIVE PROVIDER VALIDATION PENDING - OWNER ACTION REQUIRED:** confirmación de identidad
  OpenRouter por el propietario, generación real de imágenes con SiliconFlow, Command Code GOAT,
  OpenCode Go, CHATSY HOME y otros proveedores con credenciales reales; favicon OpenRouter
  pendiente de publicación pública/solicitud a soporte.
- A-02 Authenticode (`NotSigned`), segunda PC Windows/VM limpia, USB físicos CHATSY PRIME/LAB,
  Linux x64 real (C-01), revisión legal N-07, riesgos A-06/B-01/B-02 y F-05/F-06/fallos
  ambientales de watcher/symlinks/timeout de lote de `MarketplacePage.test.tsx`.

## v0.2.1 «ALWAYS PORTABLE» — Validación final (2026-12-20)

> Entorno: Windows 11 Pro x64 (10.0.26300), Node 26.15.0, pnpm 12.6.0, git 2.56.1.
> Rama: `chatsy-development`, base `9a3021e5d7` (MISIÓN 009). Candidato interno para
> auditoría independiente de NOVA y aceptación del propietario; sin push ni release público.
> La evidencia completa está en `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-021\evidence\`
> (`validation-report.json`, `netlog-*.json`, `*-chat.png`, `extensions-consent.png`,
> `vault-panel.png`, `export-menu.png`, `welcome.png`).

### A.1 Artefacto final, hashes y artefactos históricos

- `dist/CHATSY-STUDIO-0.2.1-win-x64-portable.zip` — **449,380,950** bytes.
  - SHA-256: `20c73186c2693d803948ca27f0b09c14eaae50be098a7cd66ccb93d6ab9802ec`
  - SHA-512: `8aacdb9a07b57038ecb73dbd9ffe745025e38a76bfd9f4638ed464fd06ad5e7b02d7ca565ae8da761fcb46c251cc27264c79b0363888313d2f270493de6bfb4f`
- `dist/SHA256SUMS-0.2.1.txt` y `dist/SHA512SUMS-0.2.1.txt` generados por
  `scripts/chatsy/build-portable-zip.mjs`; hashes recalculados de forma independiente con
  `Get-FileHash` (SHA-256 y SHA-512) y coincidentes.
- ZIP extraído con 7-Zip: **1,401 archivos, 301 carpetas, 1,115,245,082 bytes**
  descomprimidos; `SHA256SUMS.txt` interno cubre 1,400 archivos; `chatsy-portable.json`,
  `LEEME.txt`, `README-PORTABLE.txt`, `LICENSE`, `THIRD_PARTY_NOTICES.md`,
  `LICENSE.electron.txt`, `LICENSES.chromium.html` y `docs/` presentes; sin `chatsy-data`
  preexistente.
- `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`:
  **OK** (ejecutado por el pipeline antes de crear el ZIP y de nuevo manualmente) —
  `app.asar` con 20,498 entradas, 432 entradas de licencias/avisos, 4,555 archivos de texto,
  1,400 archivos verificados contra `SHA256SUMS.txt` interno, 14 marcadores prohibidos
  ausentes. Verificación independiente del `app.asar`: versión interna `0.2.1`,
  `name=chatsy-studio`, `license=AGPL-3.0-or-later`, `CommandCode-Session-Id` presente en
  `out/main`, textos `es-MX` y `es-ES` corregidos presentes y ausencia de cadenas
  `cat?logos`/`contrase?a`/`Configuración ? General`/`Almacén?` en los bundles.
- **Históricos intactos:** `CHATSY-STUDIO-0.1.2-win-x64-setup.exe` `e75a910c…`,
  `CHATSY-STUDIO-0.1.2-win-x64-portable.exe` `ddcbd9e3…`,
  `CHATSY-STUDIO-0.1.2-win-x64-setup.exe.blockmap` `46798050…`, `latest.yml` `374b2309…`,
  `CHATSY-STUDIO-0.2.0-win-x64-portable.zip` `da48dfc4172065af00bcc15e58e29b1c13d22c7bd662dd0edffa2a4671ca3461`,
  `SHA256SUMS-0.2.0.txt` `6573e55a…`, `SHA512SUMS-0.2.0.txt` `80e36a6d…` y
  `dist/win-unpacked/resources/app.asar` `d156017e9d8b538bb79758322671aaed2486983191f57346a0e1f4c12d8ef8b9`.
  No se modificó `dist/SHA256SUMS.txt`.

### A.2 Construcción, calidad y pruebas ejecutadas

- `pnpm typecheck:node`: exit 0; `pnpm typecheck:web`: exit 0.
- `pnpm build` completo (agent-runtimes + typecheck workspace + electron-vite main/preload/
  renderer + utility-process + pi-acp): **exit 0**. `out/main` contiene `CommandCode-Session-Id`
  y los bundles `es-mx`/`es-es` contienen las traducciones corregidas.
- `pnpm exec oxfmt --check .`: **exit 0**, 10,901 archivos.
- `pnpm exec oxlint --deny-warnings`: **exit 0**, 0 diagnósticos (solo aviso informativo
  conocido de `@shadcn/lint` en stderr).
- `node scripts/chatsy/build-portable-zip.mjs`: **exit 0** (i18n check + electron-builder +
  staging + `check-chatsy-artifacts` + ZIP/checksums). `git diff --check`: exit 0.
- Checks CHATSY: `i18n` **OK** (es-MX/es-ES 7,821 claves renderer y 425 main, UTF-8
  estricto e integridad Unicode verificadas); `branding` **OK** (46 assets / 19 recursos);
  `providers` **OK** (70 proveedores / 43 OpenAI-compatible, presets ACP);
  `artifacts` **OK** (sección A.1).
- Pruebas (sin sumar suites superpuestas como si fueran una sola):
  - **HOTFIX-001 + correcciones F-01/F-02/F-07 + app**: 9 archivos, **829 passed**,
    35.18 s (incluye `conversationHeader`, `config`, `buildAgentParams`,
    `resolveCompressionModel`, `AiStreamManager`, `anthropicAgent.integration`, `vaultCore`,
    `cherryCloudIsolation`, `app.test.ts`).
  - **Regresión main dirigida** (vault/backups, portabilidad, MainWindowService,
    WindowRegistry, PowerService, legacyUpgradeWindow, webviewHost, WebviewService,
    userDataRelocation, PluginStorage, LocalAgent, Copilot, deviceIdentity, skill,
    ProtocolService, SQLite Unicode, archivos Unicode): 26 archivos, **610 passed, 1 skipped**,
    60.26 s.
  - **Pruebas Unicode añadidas**: `sseKeepaliveFilter` (texto de aceptación partido byte a byte,
    sin U+FFFD ni reescritura), `proxyStream.stream` (streaming API Gateway con el texto exacto),
    `GhosttyTerminalCore` (texto de aceptación byte a byte), `TerminalService` matcher
    (`cherryInternalEvents`), `unicodeRoundtrip.test.ts` (SQLite + reapertura) y
    `unicodeFileRoundtrip.test.ts` (archivo/JSON): todas en verde dentro de las corridas
    anteriores.
  - **Lote Unicode inicial** (7 archivos): 299 passed / 1 failed; el fallo es
    `cherryInternalEvents.test.ts > registers workspace.file_changed...` (watcher de archivos,
    timeout de 6 s; reproducible dos veces, subsistema no modificado en M010). No afecta a las
    pruebas nuevas de terminal/SSE/gateway/SQLite/archivos. Se documenta como fallo ajeno al
    alcance; las pruebas de watcher también muestran 3 fallos ambientales `EPERM` de symlink en
    Windows.
  - **API Gateway**: 6 archivos, **279 passed, 1 failed ambiental** (`server.test.ts` intenta
    enlazar `127.0.0.1:1001` esperando `EACCES` y recibe `EADDRINUSE` porque PID 4 de Windows
    escucha en ese puerto; F-06). No se detuvo ningún proceso del sistema.
  - **Renderer** (Marketplace/Extensiones/SkillMarketplaceDialog/MainApp/GeneralSettings/
    AboutSettings/HelpMenu/NewMiniAppPanel/useAppUpdateHandler): primera pasada 16/17 archivos
    con 1 timeout de `MarketplacePage.test.tsx` (límite propio de 60 s bajo carga de lote);
    reejecución aislada del archivo: **3/3 passed** (34.3 s). Resultado efectivo: 17 archivos,
    **159 passed**; se registra el timeout como flake de carga, no como regresión funcional.
  - **Scripts**: i18n/integridad/empaquetado 6 archivos, **53 passed** (3.27 s), incluido
    `desktop-packaging` y `chatsy-i18n-integrity`. `release-workflow.test.ts` con
    `C:\Program Files\Git\bin` añadido solo al PATH del proceso: **105 passed, 3 skipped,
    2 failed** (`/usr/bin/bash: jq: command not found` en dos pruebas de incremental release
    draft). Sin Git Bash: 13 fallos por `spawnSync bash ENOENT`. No se instaló `jq` ni se
    modificó configuración global; F-05 queda acotado a esas 2 pruebas.
  - **Vault (F-02 + límite de memoria F-08)**: `vaultCore.test.ts` 7/7 en el lote; se añadió
    rechazo de respaldos con `N/r` que exceden 64 MiB de presupuesto scrypt, salt vacío o no
    base64, manteniendo compatibilidad con el formato por defecto.

### A.3 Validación en vivo del ZIP v0.2.1 (3 arranques + UNICODE-001)

Metodología: ZIP final extraído con 7-Zip en `…\portable-val-021\CHATSY STUDIO 0.2.1 - Ñandú`
(ruta con espacios y `Ñ`), perfil de entorno aislado (`USERPROFILE`, `HOME`, `APPDATA`,
`LOCALAPPDATA`, `TEMP`, `TMP` en `isolated-env`), sin `CHATSY_PORTABLE_ROOT`; proxy trampa
502 en `127.0.0.1:18130`, proveedor OpenAI-compatible local ficticio en
`http://127.0.0.1:18131/v1` (sin credenciales reales), NetLog `Everything`, sondeo
`netstat -ano -p tcp` del árbol de procesos y automatización CDP. Resultado del reporte:
**PASS, 115/115 aserciones, 0 fallos**. Los tres cierres fueron limpios con `Browser.close`
(código 0, `forcedClose=false`, duraciones 25.1 s / 43.7 s / 17.3 s).

- **Arranque 1 (perfil nuevo):** `version=0.2.1`, `isPackaged=true`, `isPortable=true`,
  `userData=chatsy-data/profile`, `config=chatsy-data/config`, `logs=chatsy-data/logs`,
  `homePath=isolated-env`; vault `uninitialized`; defaults
  `remote_catalogs=false`, `data_collection=false`, `auto_update=false`,
  `notification.center.official=false` (F-01), `spell_check=false`; `/providers` offline
  HTTP 200; Extensiones muestra el gate de consentimiento. **Español/UNICODE-001:** textos
  visibles de bienvenida, gate de catálogos y panel del almacén con acentos, ñ, ¿…? y
  `Configuración → General` correctos; escaneo DOM sin `?` dentro de palabras ni U+FFFD;
  capturas `welcome.png`, `extensions-consent.png`, `vault-panel.png`. Red: NetLog solo
  `127.0.0.1:9` y `127.0.0.1`; 0 conexiones TCP externas; 0 peticiones al proxy; 0 errores
  de consola.
- **Arranque 2 (legacy + vault + respaldo + Unicode end-to-end):** datos legacy ficticios
  sembrados (`sk-legacy-portable-021`, `legacy-webdav-pass-021`, `legacy-plugin-secret-021`);
  sin vault no se exponen; `initialize` migra `providersMigrated=1`, `preferencesMigrated=2`
  (incluye una preferencia sensible), `pluginSecretsMigrated=1`, `errorCount=0`; SQLite
  cifrada (`__chatsyVault`/`CV1:`); bloqueo/contraseña incorrecta/desbloqueo/cambio de
  contraseña/respaldo cifrado/restauración verificados; `restore` revierte la preferencia
  sensible. Con contraseña nueva desbloqueada se configuró `chatsy-home` contra el mock local
  (clave ficticia `sk-mock-unicode-021` cifrada en el vault), modelo `mock-unicode`, y se
  envió el texto exacto de aceptación desde el compositor de la UI:
  `El médico realizó una valoración clínica. La canción del niño tenía emoción. ¡Qué magnífico día! ¿Cómo estás? ÁÉÍÓÚ áéíóú Ññ Üü. 日本語 中文 한국어 🚀🧠`.
  El mock respondió SSE con eventos partidos en fragmentos de 5 bytes (cortando caracteres
  UTF-8 multibyte) y el texto quedó íntegro en el compositor, la UI, el mensaje del usuario y
  la respuesta; el título de la conversación también quedó íntegro. La exportación real desde
  el menú contextual en español (`Exportar → Exportar como Markdown`) generó un `.md` con el
  texto exacto (3 ocurrencias, 0 U+FFFD). SQLite tras cerrar: usuario y asistente exactos,
  `anyReplacement=false`. Captura `chat-unicode.png`, `export-menu.png`. Red: NetLog solo
  loopback (`127.0.0.1:9`, `127.0.0.1`, `127.0.0.1:18131`); 0 conexiones externas; 0
  peticiones externas al proxy; sin hosts prohibidos.
- **Arranque 3 (carpeta movida):** carpeta renombrada a `…\MUDADO - CHATSY STUDIO 0.2.1 (USB simulada)`;
  rutas resueltas bajo la nueva ubicación; vault persiste bloqueado (`generation=2`); la
  contraseña anterior no sirve y la nueva desbloquea; preferencia sensible, API keys y
  conversación persisten; al abrir Chat la conversación previa muestra el texto exacto sin
  corrupción; el Markdown exportado se movió con la carpeta y conserva el texto exacto; SQLite
  exacta. Red: solo loopback `127.0.0.1:9`/`127.0.0.1`; 0 externas/proxy. Captura
  `reopened-chat.png`.
- **Perfil aislado final:** sin `.chatsy-studio`, sin `ChatsyStudio` en Roaming/Local; único
  archivo fuera del árbol portable: `AppData/Local/Microsoft/Windows/PowerShell/StartupProfileData-NonInteractive`
  (metadato de PowerShell, no de la aplicación). La prueba de chat usó loopback y datos
  ficticios; no se usaron credenciales reales.
- **Norton:** Norton permaneció activo; no se desactivó ni se crearon exclusiones. No se
  observó bloqueo en los tres arranques controlados; ver `NORTON_DETECTIONS.md`. Esta
  observación local no constituye garantía para otros equipos.

### A.4 Limitaciones y pendientes preservados (v0.2.1)

- **LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED** para Command Code GOAT,
  OpenCode Go y demás proveedores con credenciales reales; procedimiento en
  `GOAT_LIVE_SMOKE_TEST.md` y `OWNER_ACCEPTANCE_V021.md`.
- A-02 Authenticode (artefactos `NotSigned`), segunda PC Windows/VM limpia, USB físicos
  CHATSY PRIME/LAB, Linux x64 real (C-01), revisión legal N-07, riesgos A-06/B-01/B-02 y
  N-02/N-04 local-only.
- F-05 queda en 2 pruebas que requieren `jq` en Git Bash; F-06 es el puerto 1001 ocupado por
  PID 4; el fallo de watcher `workspace.file_changed` y los symlinks EPERM son ajenos a los
  cambios de v0.2.1 y quedan documentados.

### A.5 Hotfix SiliconFlow Global/China (2026-12-20)

- **Configuración por defecto:** `silicon` (SiliconFlow) apunta a
  `https://api.siliconflow.com` exacto, sin `/v1`, para `openai-chat-completions` y
  `anthropic-messages`. La resolución de configuración añade `/v1` una única vez en chat,
  embeddings, Anthropic Messages, imágenes y en `GET /v1/models`; no se produce `/v1/v1`.
- **Regional China opcional:** `silicon-cn` (SiliconFlow CN, `presetProviderId: 'silicon'`)
  conserva `https://api.siliconflow.cn/v1`, Anthropic `https://api.siliconflow.cn` y los
  enlaces `.cn`, con los mismos 59 modelos/contratos de razonamiento que Global. El icono y el
  panel de facturación funcionan en ambos presets.
- **Enlaces internacionales:** API keys `https://cloud.siliconflow.com/account/ak`, docs
  `https://docs.siliconflow.com/`, modelos `https://cloud.siliconflow.com/models`, web
  `https://www.siliconflow.com`; recarga/facturación
  `https://cloud.siliconflow.com/expensebill` y `https://cloud.siliconflow.com/bills`.
  `MainWindowService` mantiene los popups de facturación de ambos dominios con
  `sandbox: true`; mini app y `.env.example` usan el equivalente internacional.
- **Autenticación/persistencia:** sin cambios en el formato de claves ni en el flujo de
  autenticación (API key manual, `Authorization: Bearer`). Las claves, modelos y endpoints
  personalizados existentes se preservan; el seeding insert-only añade `silicon-cn` sin tocar
  `silicon`, y las instalaciones nuevas usan el host internacional. Overrides personalizados
  (incluido `#` para omitir versión) siguen ganando al preset.
- **Imágenes:** `SiliconExtension` acepta el alias `silicon-cn` y ambos endpoints conservan
  el transporte `SiliconImageModel` y `providerOptions.silicon`. La compatibilidad de
  routing/transporte está cubierta por pruebas; **la validación real de generación de imágenes
  queda PENDING — OWNER ACTION REQUIRED**.
- **Validación real de sincronización de catálogo:** **PASS** según addendum del propietario:
  al cambiar la dirección API a `https://api.siliconflow.com` sin `/v1` y conservar la misma
  API key, el catálogo de modelos se recuperó correctamente. No se registraron ni compartieron
  credenciales.
- **Pruebas/checks ejecutados:** `typecheck:node` y `typecheck:web` OK; `test:provider-registry`
  47 archivos/**708 passed**; lote main `config`, `listModels`, `siliconProvider`,
  `ProviderService.readMerge` 4 archivos/**368 passed** (incluye `siliconProvider.test.ts`
  10/10 tras la normalización de raíces regionales); renderer `oauth` y
  `providerSpecificSettingsRegistry` 2 archivos/**27 passed**; `MainWindowService` **158
  passed**; UI icons **53 passed**; `generate-system-provider-ids` **2 passed**; checks
  `chatsy:i18n:check` (7,822 claves renderer/425 main), `chatsy:providers:check` (71
  proveedores/44 OpenAI-compatible) y `chatsy:branding:check` (46/19) OK. La verificación
  ampliada de `AiService` fuera del alcance del hotfix mostró 2 fallos ajenos al cambio
  (locale español en mensaje esperado en inglés y `image/webp` vs `image/png` en compresión);
  no pertenecen a SiliconFlow y no se modificaron.
- **Alcance:** no se tocaron otros proveedores, autenticación, bóveda ni artefactos históricos;
  el ZIP v0.2.1 existente en `dist/` es el artefacto previo a este hotfix y no se regeneró en
  esta pasada.

### A.6 Hotfix capacidades de modelos (2026-12-20)

- **Causa raíz:** `listModels.ts` no interpretaba la mayoría de los metadatos oficiales
  (`architecture.input_modalities`/`output_modalities`, `supported_parameters`, `reasoning`,
  `endpoints`, `tags`/`modelType`, `capabilities` anidadas, `sub_type` de SiliconFlow,
  `features`/`types` de AIHubMix) y devolvía capacidades vacías o parciales; en renderer,
  `enrichFetchedModels` reemplazaba `capabilities`, modalidades, límites y `endpointTypes`
  detectados con el catálogo estático, y `toCreateModelDto` no enviaba capacidades para modelos
  preset-backed ni modalidades, perdiendo la clasificación oficial al importar. Los selectores
  por defecto (razonamiento, visión, imágenes, embeddings, chat) dependían de esos campos.
- **Solución:** nuevo `src/main/ai/provider/modelMetadata.ts` (extracción defensiva y orden
  canónico compartido en `src/shared/utils/model.ts`); integración en fetchers OpenAI-compatibles
  y específicos (OpenRouter, SiliconFlow `sub_type`, PPIO embeddings, Ollama/LM Studio visión,
  Copilot, Vercel Gateway, AIHubMix, Poe/CommandCode, Codex, Together, Jina/Hugging Face,
  OpenAI y fallback); `modelSync.ts` prioriza la metadata oficial y usa el catálogo solo como
  relleno no contradictorio; `toCreateModelDto` reenvía capacidades y modalidades detectadas;
  `useProviderModelPullReconcile` conserva capacidades/modalidades locales de filas existentes
  al refrescar endpoints. Los deltas manuales de `user_model` siguen intactos y el catálogo no
  sobrescribe ajustes manuales.
- **Reconocimiento vs generación:** capacidades y modalidades separadas (`image-recognition`/
  `input image` no equivalen a `image-generation`/`output image`; `output embeddings` →
  `embedding` con salida `vector`; audio/vídeo/transcripción diferenciados; programación y
  traducción con salida de texto permanecen conversacionales). La capacidad detectada no altera
  por sí sola la disponibilidad/autorización del proveedor/modelo.
- **Casos de aceptación verificados por pruebas de regresión:** Mistral 5 Flash = razonamiento,
  visión, tool calling y salida estructurada; Mistral 5 Nano según su payload de metadatos (sin
  flags de razonamiento no se marca razonamiento); GPT-6 Luna Pro según metadatos (incluye
  entrada de archivos e imagen); FLUX.1 Schnell y Z-Image Turbo = generación de imágenes vía
  `sub_type=text-to-image` de SiliconFlow, salida imagen y selección en pintura; GLM-5.4 =
  visión + vídeo + razonamiento + tool calling + salida estructurada sin generación de imágenes;
  Qwen3 Embedding 8B = embeddings con salida vector y selector de embeddings; actualización de
  catálogo y ajuste manual preservados en `ModelService`.
- **Pruebas ejecutadas:** `typecheck:node` y `typecheck:web` OK; main `listModels` +
  `modelMetadata` + `ModelService` 3 archivos/**259 passed**; main relacionado 6 archivos/**272
  passed**; renderer `modelSync` + `useProviderModelPullReconcile` 2 archivos/**48 passed**;
  renderer relacionado 4 archivos/**72 passed**; shared `model.test.ts` **63 passed**; checks
  `chatsy:i18n:check`, `chatsy:providers:check`, `chatsy:branding:check`, `oxfmt --check` y
  `git diff --check` registrados en la verificación final de la pasada.
- **Estado y pendientes:** el ZIP `dist/CHATSY-STUDIO-0.2.1-win-x64-portable.zip` y sus hashes
  permanecen intactos (no incluyen este hotfix); no se hizo push ni release. Validación real
  contra APIs con credenciales del propietario y regeneración/aceptación del ZIP actualizado:
  **PENDING — OWNER ACTION REQUIRED**. La consulta pública de catálogos de OpenRouter, AIHubMix y
  Vercel AI Gateway durante la investigación confirmó las formas de metadatos usadas en los
  fixtures, sin usar ni exponer credenciales.

### A.7 Hotfix identidad de aplicación OpenRouter (2026-12-20)

- **Causa raíz:** `defaultAppHeaders()` en `src/main/utils/http.ts` enviaba
  `HTTP-Referer: https://cherry-ai.com` (y `X-Title: CHATSY STUDIO`); OpenRouter usa
  `HTTP-Referer` como identificador único de app, por lo que la actividad de CHATSY STUDIO
  se atribuía a la app heredada «Cherry Studio» con su favicon. CHATSY HOME, al ser
  proveedor personalizado sin `presetProviderId`, no recibía cabeceras automáticas y
  aparecía como «Unknown», confirmando que ambas identidades pueden permanecer separadas.
- **Corrección:** `defaultAppHeaders` usa `CHATSY_REPOSITORY_URL`
  (`https://github.com/doc-haz/chatsy-studio`) y `APP_NAME`; nuevo `openRouterAppHeaders`
  agrega `X-OpenRouter-Title: CHATSY STUDIO` manteniendo `X-Title` como alias oficial de
  compatibilidad. `getProviderAppHeaders` aplica el trío OpenRouter solo a proveedores
  canónicos de OpenRouter; otros canónicos reciben el par genérico y los personalizados
  (incluido CHATSY HOME) siguen sin atribución automática, conservando sus
  `settings.extraHeaders` propios.
- **Modalidades cubiertas:** chat, razonamiento, visión, Anthropic Messages, embeddings,
  generación de imágenes, reranking y listado de modelos pasan por
  `getProviderAppHeaders`; probado con captura de encabezados SDK real en chat y
  configuración por modalidad para el resto.
- **Favicon:** OpenRouter no expone encabezado ni API cliente para icono/favicon; su
  documentación oficial solo define `HTTP-Referer`, `X-OpenRouter-Title` (`X-Title`
  heredado), `X-OpenRouter-Categories` y `X-OpenRouter-App-Visibility`, y el OpenAPI añade
  `X-OpenRouter-Metadata` (metadatos de respuesta). La página pública usa el favicon de
  Google a partir de `origin_url`/`favicon_url` interno. Para mostrar el icono CHATSY
  STUDIO el propietario debe alojar públicamente uno de los recursos oficiales existentes
  (`resources/chatsy-branding/generated/web/favicon.ico`, `favicon-32x32.png`,
  `icon-512.png` o `src/renderer/assets/images/favicon.ico`) y/o solicitar a OpenRouter
  Support fijar `favicon_url`/dominio de la nueva app; no se inventó ningún dominio. El
  historial previo de 60.1K tokens bajo «Cherry Studio» no se reasigna automáticamente.
- **Pruebas:** `providerAttributionHeaders.test.ts` + `http.test.ts` 2 archivos/**17
  passed**; `transport.test.ts` + `ApiProviders.test.ts` + `McpServerService.test.ts` +
  `config.test.ts` 4 archivos/**357 passed**; `listModels.test.ts` **136 passed**;
  `typecheck:node`, `typecheck:web`, `oxfmt`, `oxlint` dirigido y checks CHATSY
  verificados en la pasada. No se modificaron credenciales, conversaciones, bases de
  conocimiento, avisos legales/licencias, ZIP ni historial; commit local sin push.

---

## Histórico v0.2.0 — Validación y evidencia

> Fecha: 2026-12-19. Entorno: Windows 11 Pro x64 (10.0.26300), Node 26.15.0,
> pnpm 12.6.0. Base de código: `chatsy-development` sobre el commit de auditoría
> `4bb6abd5bd`. Candidato interno para auditoría independiente de NOVA; sin push ni
> release público.

## 1. Artefacto final y preservación de históricos

- `dist/CHATSY-STUDIO-0.2.0-win-x64-portable.zip` — **449,378,364** bytes.
  - SHA-256: `da48dfc4172065af00bcc15e58e29b1c13d22c7bd662dd0edffa2a4671ca3461`
  - SHA-512: `4e869d8731178053f2f253bd6255d34fb91814ee6ed52f85f9f0872ed0b51b14eaacdd09516d3df5014a3b73c1670523e2e064f46001e1303d812e01db69de1d`
- `dist/SHA256SUMS-0.2.0.txt` y `dist/SHA512SUMS-0.2.0.txt` generados por
  `scripts/chatsy/build-portable-zip.mjs`; hashes recalculados independientemente con
  `Get-FileHash` y coincidentes.
- `pnpm chatsy:artifacts:check` (ejecutado dentro del build y de nuevo manualmente):
  **OK** — `app.asar` con 20,498 entradas, 432 entradas de licencias/avisos,
  4,555 archivos de texto inspeccionados, 1,400 archivos del árbol portable
  verificados contra `SHA256SUMS.txt` interno, 14 marcadores prohibidos ausentes,
  `app-update.yml`, `release-history.json`, `resources/cherry-studio` y
  `@cherryinternal/accounts-portal` ausentes.
- ZIP extraído con 7-Zip: 1,401 archivos, 301 carpetas, 1,115,234,737 bytes
  descomprimidos; `chatsy-portable.json`, `LEEME.txt`, `README-PORTABLE.txt`,
  `LICENSE`, `THIRD_PARTY_NOTICES.md`, `LICENSE.electron.txt`,
  `LICENSES.chromium.html`, `SHA256SUMS.txt` y `docs/` presentes; sin `chatsy-data`
  preexistente.
- **Históricos v0.1.2 en `dist/`:** los hashes de `dist/SHA256SUMS.txt` siguen
  coincidiendo (`setup` `e75a910c…`, `portable` `ddcbd9e3…`, `blockmap` `46798050…`,
  `latest.yml` `374b2309…`). `dist/win-unpacked` conserva el `win-unpacked` 0.1.2
  original restaurado desde el portable 0.1.2 (`resources/app.asar` SHA-256
  `d156017e9d8b538bb79758322671aaed2486983191f57346a0e1f4c12d8ef8b9`, sin los avisos
  Electron/Chromium que v0.1.2 eliminaba). `dist/builder-debug.yml` es un archivo
  auxiliar no incluido en `SHA256SUMS.txt` ni en el contrato de artefactos y fue
  regenerado durante una ejecución de empaquetado. No existen artefactos binarios
  v0.1.1 en el workspace; sus hashes históricos constan en
  `CHATSY_STUDIO_BUILD_PROGRESS.md` y las auditorías.

## 2. Build, typecheck, checks, lint y pruebas

- `pnpm build`: exit 0 en ejecuciones completas (incluye `build:agent-runtimes`,
  typecheck del workspace, `electron-vite build` de main/preload/renderer,
  `build:utility-process` y `build:pi-acp`). Tras el ajuste final de URL de
  diccionario a loopback se ejecutaron `pnpm typecheck:node`,
  `pnpm typecheck:web`, `node scripts/chatsy/run-electron-vite.mjs build` y
  `pnpm run build:utility-process`: todos exit 0.
- `pnpm exec oxfmt --check`: OK (10,893 archivos, sin issues).
- `pnpm exec oxlint --deny-warnings`: full run sin diagnósticos (stdout vacío;
  único aviso informativo de `@shadcn/lint` sobre `components.json`); lint dirigido
  posterior sobre los archivos finales modificados (incluidos
  `spellCheckUrls.ts`, `spellCheck.ts`, `Application.ts`, `MainWindowService.ts`,
  `nativeWindow.ts`, `windowRegistry.ts`, `WebviewService.ts`, `webviewHost.ts`,
  `PowerService.ts`, scripts de empaquetado): exit 0.
- Checks CHATSY:
  - `chatsy:i18n:check`: es-MX renderer 7,821 claves, main 425 claves; completo y
    traducido, placeholders/etiquetas alineados.
  - `chatsy:branding:check`: 46 assets y 19 recursos verificados.
  - `chatsy:providers:check`: 70 proveedores, 43 OpenAI-compatible; OpenCode 67
    modelos; Command Code 0; presets ACP presentes.
  - `chatsy:artifacts:check`: OK (ver sección 1).
- Pruebas dirigidas (todas en verde):
  - Main (conjunto final de credenciales/portable/preferencias/provider/plugin/
    protocolo/skill/copilot/MCP/DB/constantes/userDataLocation): 26 archivos,
    649 passed, 1 skipped.
  - Main (lote ampliado previo que incluye AppMenu/MainWindow/BinaryManager y el
    mismo núcleo): 29 archivos, 818 passed, 1 skipped.
  - Main (ajuste spellcheck/ventanas): `MainWindowService.test.ts` 154 passed;
    `windowRegistry.test.ts` + `windowRegistry.invariants.test.ts` 172 passed junto
    con MainWindowService; `PowerService`, `legacyUpgradeWindow`,
    `webviewHost`, `userDataRelocation/window`, `WebviewService` (seguridad y
    general) pasaron (267 tests en 9 archivos, con las expectativas de
    `spellcheck:false` actualizadas).
  - Renderer (Marketplace/Extensiones/SkillMarketplaceDialog/MainApp/
    GeneralSettings/AboutSettings/HelpMenu/NewMiniAppPanel/useAppUpdateHandler): 17
    archivos, 159 passed.
  - Scripts (`desktop-packaging.test.ts`): 6 passed. `release-workflow.test.ts`
    contiene pruebas que invocan `bash` y fallan con `spawnSync bash ENOENT` en
    Windows sin bash (limitación ambiental preexistente, no regresión de producto);
    las expectativas actualizadas de secretos CherryHQ y empaquetado están
    ajustadas.
- Limitación de entorno: `better-sqlite3` en `node_modules` se reconstruye para
  Electron durante `beforePack`; las pruebas main se ejecutaron antes del
  empaquetado final. La validación en vivo usó `node:sqlite` integrado de Node 26,
  independiente de `better-sqlite3`.

## 3. Validación en vivo del ZIP portable

Evidencia en `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val\evidence\`
(fuera del repositorio): `validation-report.json`, `netlog-first.json`,
`netlog-second.json`, `netlog-moved.json`, `stdout-*.log`, `stderr-*.log`,
`welcome.png`, `main.png`, `extensions-consent.png`.

**Metodología.** ZIP final extraído con 7-Zip en
`…\portable-val\CHATSY STUDIO 0.2.0 - Ñandú` (ruta con espacios y `Ñ`).
Perfil/entorno aislado (`USERPROFILE`, `HOME`, `APPDATA`, `LOCALAPPDATA`, `TEMP`,
`TMP` apuntando a `…\isolated-env`), sin `CHATSY_PORTABLE_ROOT` (detección por
marcador junto al ejecutable). Proxy local trampa en `127.0.0.1:18130` (responde
502), NetLog con `--net-log-capture-mode=Everything`, sondeo `netstat -ano -p tcp`
del árbol de procesos y automatización CDP (`--remote-debugging-port=9360`).
Tres arranques controlados; los tres cerraron de forma limpia con
`Browser.close` (código de salida 0, sin `taskkill` forzado). No se desactivó
Norton ni se crearon exclusiones.

### 3.1 Arranque 1 — perfil nuevo desde el ZIP extraído

- `app.get_info`: `version=0.2.0`, `isPackaged=true`, `isPortable=true`;
  `appDataPath=…\chatsy-data\profile`, `configPath=…\chatsy-data\config`,
  `logsPath=…\chatsy-data\logs`, `installPath=…\CHATSY STUDIO 0.2.0 - Ñandú`;
  `homePath` corresponde al `sys.home` aislado.
- `credential_vault.status.get`: `status=uninitialized`, `hasVaultFile=false`,
  `portable=true`, `minPasswordLength=8`.
- Preferencias por defecto verificadas: `app.privacy.remote_catalogs.enabled=false`,
  `app.privacy.data_collection.enabled=false`, `app.dist.auto_update.enabled=false`,
  `app.notification.center.official.enabled=false`, `app.spell_check.enabled=false`;
  `data.backup.webdav.pass=""` sin vault.
- Bienvenida es-MX: botón “Continuar sin configurar” funciona sin marcar
  privacidad; se entra a la aplicación principal.
- `GET /providers` vía Data API local: HTTP 200 offline (72 proveedores seedeados).
- Clic en **Extensiones** (barra lateral): se muestra
  `[data-testid="remote-catalog-consent-gate"]`; sin peticiones externas.
- Se configuró `app.proxy.mode=custom`, `app.proxy.url=http://127.0.0.1:18130`,
  `app.proxy.bypass_rules=""` para los arranques siguientes.
- Directorios creados bajo la carpeta extraída:
  `chatsy-data/{profile,home,config,credentials,credentials/backups,logs,temp,backups,crashDumps}`.
- Perfil aislado: 0 archivos en `.chatsy-studio`, 0 en
  `AppData/Roaming/ChatsyStudio`, 0 en `AppData/Local/ChatsyStudio`.
- Red: NetLog sin hosts externos; únicamente el intento local de diccionario a
  `127.0.0.1:9` (sin conexión TCP externa, 0 peticiones al proxy, 0 conexiones
  netstat externas, 0 errores de consola, sin archivos `.bdic`). NEL deshabilitado.

### 3.2 Arranque 2 — migración legacy, vault, bloqueo y respaldo

Antes del arranque se sembraron datos legacy en claro directamente en
`chatsy-data/profile/Data/cherrystudio.sqlite` (con `node:sqlite`): API key
`sk-legacy-portable-020` en `user_provider.chatsy-home`, preferencia
`data.backup.webdav.pass="legacy-webdav-pass-020"` y `plugin_secret`
`legacy-plugin/api_token="legacy-plugin-secret-020"`.

- Sin inicializar el vault: `credential_vault.status.get` sigue `uninitialized`;
  `data.backup.webdav.pass` devuelve `""`; `GET /providers` no expone la API key;
  `GET /providers/chatsy-home/api-keys` devuelve error controlado solicitando
  configurar contraseña maestra (sin secreto).
- `credential_vault.initialize` con contraseña maestra de prueba:
  - `status=unlocked`, `hasVaultFile=true`, `generation=1`.
  - Migración: `providersMigrated=1`, `preferencesMigrated=2`,
    `pluginSecretsMigrated=1`, `agentEnvironmentsMigrated=0`,
    `mcpOAuthFilesMigrated=0`, `errorCount=0`.
  - SQLite tras migrar: `api_keys` y preferencia contienen envoltura
    `__chatsyVault` sin texto claro; `plugin_secret` comienza por `CV1:` sin texto
    claro.
  - Desbloqueado: `preference.get` devuelve `"legacy-webdav-pass-020"`;
    `GET /providers/chatsy-home/api-keys` devuelve HTTP 200 con la key descifrada.
- `credential_vault.lock`: estado `locked`; la preferencia sensible vuelve a `""`;
  `api-keys` devuelve error “El almacén de credenciales está bloqueado” sin secreto.
- `unlock` con contraseña incorrecta: rechazo “Contraseña maestra incorrecta” y el
  vault permanece `locked`; con contraseña correcta vuelve a `unlocked` y la
  preferencia reaparece.
- Respaldo cifrado con contraseña de respaldo independiente:
  `chatsy-credentials-…chatsy-backup.json` creado en
  `chatsy-data/credentials/backups/`; formato `chatsy-credential-backup` v1; sin
  secretos en claro; listado por IPC; `restore_backup` con contraseña incorrecta
  falla; tras modificar la preferencia sensible y restaurar con la contraseña
  correcta se revierte a `"legacy-webdav-pass-020"` (counts: providers 72,
  preferences 13, pluginSecrets 1, skipped 0).
- Cambio de contraseña maestra: `generation=2`; tras bloquear, la contraseña
  anterior falla y la nueva desbloquea.
- Red: sin hosts externos (solo loopback `127.0.0.1:9`), 0 peticiones al proxy,
  0 conexiones externas; cierre limpio código 0.

### 3.3 Arranque 3 — carpeta movida (simulación de cambio de carpeta/USB)

La carpeta extraída se renombró a
`…\portable-val\MUDADO - CHATSY STUDIO 0.2.0 (USB simulada)` y se lanzó desde
allí:

- `app.get_info` resuelve `appDataPath`, `configPath`, `logsPath`, `installPath` y
  `appPath` bajo la nueva ubicación; no se recreó la carpeta anterior.
- El vault persiste `locked` con `hasVaultFile=true` y `generation=2`.
- La contraseña anterior no sirve; la nueva desbloquea.
- La preferencia sensible y la API key del proveedor persisten y se descifran;
  SQLite sigue cifrada (sin secretos en claro).
- Red: sin hosts externos (solo loopback `127.0.0.1:9`), 0 peticiones al proxy,
  0 conexiones externas; cierre limpio código 0.
- Perfil aislado final: sin `.chatsy-studio` ni `ChatsyStudio`; únicos archivos
  observados fuera del árbol portable:
  `AppData/Local/Microsoft/PowerShell/StartupProfileData-NonInteractive` y
  `AppData/Local/Microsoft/Windows/PowerShell/StartupProfileData-NonInteractive`,
  metadatos de Windows PowerShell generados por la sonda de terminales del sistema
  (no son datos de la aplicación). Todos los datos de la aplicación permanecen en
  `chatsy-data/`.

### 3.4 Norton (N-02)

Los tres arranques controlados del ZIP v0.2.0 (extraído en ruta con espacios/`Ñ`,
perfil aislado) completaron arranque, interacción, cierre limpio y verificación sin
bloqueo ni detección observada de Norton en el entorno del propietario. No se
desactivó Norton ni se crearon exclusiones. Esta observación es local y **no
constituye garantía** para otros equipos; la firma Authenticode (A-02) y la prueba
en VM limpia/segunda PC siguen pendientes. Si Norton bloquea en otro entorno, el
procedimiento es detener y documentar `BLOCKED` (ver `NORTON_DETECTIONS.md`).

## 4. Pendientes y bloqueos de validación real

- **USB físico (CHATSY PRIME / CHATSY LAB):** PENDIENTE; no se simuló como prueba
  física. La simulación de carpeta movida no sustituye la prueba en USB real.
- **Otra PC Windows / VM limpia:** PENDIENTE; no se ejecutó en un segundo equipo ni
  con Norton/antivirus de otro entorno.
- **Linux x64 (Ubuntu / ROG Ally X):** PENDIENTE (C-01); N-03 corregido en código y
  pruebas unitarias, sin ejecución Linux real. No se declara Linux validado.
- **Firma Authenticode (A-02):** ABIERTO; artefactos Windows `NotSigned`.
- **Proveedores en vivo con credenciales reales (CHATSY HOME, Command Code,
  OpenCode, CherryIN):** NO PROBADO por restricción de credenciales; el propietario
  debe validarlo fuera del repositorio.
- **Revisión legal N-07:** PENDIENTE; avisos Electron/Chromium y licencias de
  dependencias incluidos, sin dictamen legal formal.
- **Riesgos residuales A-06/B-01/B-02:** documentados en `SECURITY.md`; el vault
  cifra credenciales/preferencias sensibles explícitas, no conversaciones,
  adjuntos, notas, KB ni la SQLite completa; sin auto-bloqueo por inactividad;
  CORS del gateway, broadcast de deep links desconocidos y secretos de cliente en
  renderer de algunos OAuth permanecen.
- **Observación N-04:** NetLog muestra un intento local de diccionario dirigido a
  `127.0.0.1:9` (loopback de descarte) que no genera conexión externa ni descarga
  `.bdic`; no aparece `redirector.gvt1.com` en NetLog. No se declara ausencia
  absoluta de `URL_REQUEST` interno, solo ausencia de contacto externo/descarga.
