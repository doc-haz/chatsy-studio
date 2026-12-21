# CHATSY STUDIO v0.3.1 — Validación física portable (Misión 016)

**ALWAYS PORTABLE — PHYSICAL VALIDATION**

- **Fecha de la misión:** 2026-12-20 (ventana UTC hasta 2026-12-21T00:22Z).
- **Responsable:** EXTRA. **Auditor:** DIESEL. **Operador de hardware:** Propietario.
- **Versión objetivo:** CHATSY STUDIO v0.3.1.
- **Commit base:** `b5393e94f113d7643b8a83b161b0a46783b868a8`.
- **Artefacto:** `dist/CHATSY-STUDIO-0.3.1-win-x64-portable.zip` — **449,495,914 bytes**.
  - SHA-256: `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`.
  - SHA-512: `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`.
- **Autorización:** `C:\Azuara\CHATSY_AUDITS\DIESEL_AUDIT_V031.md` — APPROVED WITH CONDITIONS; validación física
  controlada autorizada sobre copias desechables, datos sintéticos y releases firmadas con claves efímeras del
  harness aislado.
- **Dispositivo externo confirmado por el propietario:** volumen **H: AIR_RESCUE** (USB Kingston DataTraveler 3.0,
  exFAT, removible, 123,945,091,072 bytes, 53,175,779,328 bytes libres al inicio), usando **exclusivamente**
  `H:\00_CHATSY_STUDIO` (vacío al inicio). **No** se usó ni escribió en `I: CHATSY_DRIVE` (CHATSY DRIVE real), ni en
  `E:`, `F:`, `G:`; no se formateó, reparticionó ni modificó hardware.
- **Alcance de datos:** exclusivamente sintéticos (vault y credenciales ficticias, proveedor mock loopback, archivos
  de usuario/notas/exportaciones de prueba). Sin datos clínicos reales, sin claves productivas, sin activar el feed
  productivo, sin push ni release público, sin cambios funcionales ni incremento de versión.
- **Evidencia:** `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-031-physical\evidence\`.
  Scripts reproducibles copiados en la misma carpeta (`validate-physical-b-031.mjs.txt`,
  `validate-phase-c-031.mjs.txt`, `validate-physical-d-031.mjs.txt`, `validate-physical-d-continuation-031.mjs.txt`,
  `validate-letter-change-031.mjs.txt`, `physical-d-harness.ts.txt`, `physical-d-cont-harness.ts.txt`). Índice de
  hashes: `evidence-index.json`.

## TL;DR — Resultado por prueba

| Prueba | Resultado | Evidencia / nota |
| --- | --- | --- |
| Integridad del artefacto ZIP, SHA-256/SHA-512 y checksums | **PASS** | Coincide con `SHA256SUMS-0.3.1.txt` y `SHA512SUMS-0.3.1.txt`; históricos v0.3.0/v0.2.4 intactos. |
| Extracción y verificación interna directamente en USB externo | **PASS** | 7-Zip en `H:\00_CHATSY_STUDIO\FASE B Ñandú 日本語\CHATSY STUDIO 0.3.1`; 1,401 archivos, 1,115,796,706 bytes, `SHA256SUMS.txt` 1,400/1,400. |
| Fixture de actualización firmada con clave Ed25519 efímera | **PASS** | `0.3.2-dev.1` (dev), `chatsy-dev-test`, `testOnly:true`; 6 archivos; sin clave privada persistida; fixture y ZIP verifican. |
| Ejecución directa desde dispositivo externo sin instalación | **PASS** | `version=0.3.1`, `isPackaged=true`, `isPortable=true`; `appDataPath`/`configPath`/`logsPath` bajo `H:\...\chatsy-data`. |
| Funcionamiento sin privilegios administrativos | **PASS** | Sesión `doc_haz`, `isAdmin=false`, sin `SeDebugPrivilege`; la app arrancó, operó y cerró sin elevación ni instalación. |
| Creación y persistencia de conversaciones, asistentes, configuración, documentos y archivos sintéticos | **PASS** | SQLite con conversación/mensajes exactos, asistente importado, MCP inactivo, KB+ítem, Skill, nota, 3 archivos de usuario, exportación Markdown y vault cifrado; todo bajo `chatsy-data`. |
| Cierre limpio y reapertura con perfil de host nuevo y vacío | **PASS** | 3 lanzamientos físicos con perfiles aislados nuevos; cierres código 0 (`forcedClose=false`); conversación y follow-up visibles; vault exige contraseña. |
| Expulsión segura, reconexión física y verificación de integridad | **PASS** | Eject COM retiró H: y dejó disco Kingston “No Media”; propietario desconectó/reconectó; manifiesto idéntico **2,164 entradas / 1,684 archivos** (0 añadidos/eliminados/cambiados); app reabrió y datos persistieron. |
| Rutas con espacios y caracteres Unicode | **PASS** | Ruta raíz con espacios + `Ñandú 日本語`; archivo `archivo-Ñandú-日本語.txt` y exportación con acentos/Unicode; sin U+FFFD en UI/DB/exportación. |
| Cambio real de letra de unidad H: → J: → H: | **PASS** | Operador cambió letra del volumen autorizado sin formatear; app desde `J:` con rutas `J:\...`, vault, SQLite, chat y hashes íntegros; 13/13 aserciones; volumen devuelto a H: y verificado. |
| Segunda computadora Windows / VM limpia | **NOT TESTED** | Solo se dispuso de este equipo; protocolo reproducible incluido en §9. |
| Escrituras propias fuera del directorio portable | **PASS** | 0 escrituras propias en `USERPROFILE/APPDATA/LOCALAPPDATA/TEMP/HOME` aislados en los 3 lanzamientos; solo cache de PowerShell del SO/herramienta; rutas legacy reales intactas. |
| Ubicación de conversaciones, configuración, credenciales, cachés, logs y generados | **PASS** | Todo dentro de `chatsy-data`; vault 439 bytes; escaneo de 283 archivos/13,381,734 bytes sin secretos sintéticos en claro; logs con updater `enabled:false`. |
| Independencia de perfiles previos de Windows | **PASS** | Perfiles de host nuevos y vacíos por lanzamiento; rutas legacy `Roaming\ChatsyStudio` y `.chatsy-studio` con mtime anterior a la misión, no modificadas; sin claves de Registro de CHATSY STUDIO. |
| Ausencia de sincronización externa involuntaria | **PASS** | NetLog/proxy/netstat solo loopback (`127.0.0.1`, `127.0.0.1:9`, `127.0.0.1:18171`); 0 conexiones TCP externas; 0 peticiones externas al proxy; sin transacción/helper/staging en uso normal. |
| Captura con Process Monitor de escrituras del SO | **NOT TESTED** | Process Monitor 4.01 requiere elevación; sesión no administradora, no se pidió UAC ni se desactivaron protecciones. Se usaron perfiles aislados, manifiestos, NetLog, proxy y netstat. No se promete ausencia absoluta de rastros del SO. |
| Actualización simulada firmada con harness aislado | **PASS** | Escenarios D1–D3 con Ed25519 efímero y `authenticodeSimulated:true`; el binario oficial sigue `NotSigned` (A-02). |
| Conservación integral de `chatsy-data` | **PASS** | Semilla sintética de 15 archivos/15 directorios (incluye SQLite, Unicode, desconocidos, directorios vacíos): hash idéntico antes/después de swap y tras rollback; fila SQLite conservada tras health commit. |
| Respaldo verificado v2 | **PASS** | 3 respaldos `backup-manifest.json` schema 2, `complete:true`, 15 archivos y 15 directorios cada uno; verificados por helper; excluye solo `updates/backups/recovery/temp/crashDumps`. |
| Interrupción controlada de procesos | **PASS** | Failpoints `swap-old-mid` y `rollback-app-mid`; además corte del contenedor durante descarga parcial de escenario 3 dejó transacción `downloading`, recuperada como `INTERRUPTED_BEFORE_SWAP` sin cambios. |
| Recuperación preboot | **PASS** | App empaquetada v0.3.1 con `--chatsy-update-health-check`: marcador `ok`, `committed`, state a 0.3.1, limpieza de rollback/staging/helper; recuperación de interrupciones/fallos vía helper aislado. |
| Rollback | **PASS** | Restauración byte a byte de app 0.3.0 y datos originales; cuarentena completa de cambios de versión fallida; respaldo conservado; `maxHealthyVersion` permanece 0.3.0. |
| Reintento posterior a fallo | **PASS** | Tras rollback, segundo apply real v0.3.0→v0.3.1 completó swap, respaldo v2 y health commit final; app coincide con v0.3.1 oficial. |
| Espacio insuficiente | **PASS** | Cuota simulada de 1,024 bytes inyectada en engine: `downloadUpdate` falla `INSUFFICIENT_SPACE` antes de pedir el ZIP; sin transacción; app/datos intactos. |
| Archivos bloqueados | **PASS** | Bloqueo exclusivo Windows (`FileShare.None`) sobre `user-files/important.txt`: `runApply` falla antes de swap, transacción `failed`, app y datos intactos. |
| Pérdida de acceso al dispositivo mediante simulación segura | **PASS** | Ruta en unidad ausente `Z:` falla cerrado sin crear rutas; árbol fuera de línea intacto; recuperación posterior desde ruta distinta tras “reconexión” completa rollback. |
| Desconexión física durante escrituras | **NOT TESTED** | No autorizada por el propietario; solo simulación segura sin desconexión física. |
| NTFS como sistema principal en volumen externo físico | **NOT TESTED** | No hubo dispositivo externo NTFS desechable autorizado; `I: CHATSY_DRIVE` real permaneció intacto. Evidencia previa M015 en NTFS local C: se conserva como referencia, no como prueba física de esta misión. |
| exFAT en dispositivo externo independiente | **PASS** | Volumen H: AIR_RESCUE exFAT removible; Fases B/C/D/E ejecutadas íntegramente allí; limitaciones documentadas en §8. |
| FAT32 en dispositivo/imagen independiente | **NOT TESTED** | Sin dispositivo FAT32 independiente ni imagen montable sin elevación; no se formateó ningún medio. Limitaciones reales documentadas en §8. |
| Norton activo en el entorno disponible | **PASS** | Norton 360 activo (`productState=266240`), procesos Norton presentes; no se desactivó ni crearon exclusiones; ningún bloqueo/cuarentena observado en los lanzamientos. |
| Norton en VM/segunda PC limpia | **NOT TESTED** | No disponible segundo entorno. |
| Linux / TAR.GZ / Profile Manager | **NOT TESTED** | Fuera de alcance y restringido por la misión. |

**Dictamen:** **PASS en el alcance físico ejecutado** (Windows 11 x64, USB externo exFAT, sin administrador, datos
sintéticos, harness transaccional aislado). **Sin defectos nuevos bloqueantes del producto.** Los ítems no ejecutados
se declaran `NOT TESTED` y no se presentan como aprobados. No se modificó código funcional ni versión; el actualizador
productivo permanece deshabilitado.

## 1. Fase A — Preparación, entorno e integridad

### 1.1 Entorno registrado

| Campo | Valor verificado |
| --- | --- |
| Equipo / SO | `ALIENWARE-X16-R`; Microsoft Windows 11 Pro 10.0.26300 x64 |
| Usuario | `ALIENWARE-X16-R\doc_haz`; **`isAdmin=false`**, sin `SeDebugPrivilege` |
| Herramientas | Node `v26.15.1`, pnpm `12.6.0`, git `2.56.1.windows.2`, 7-Zip `C:\Program Files\7-Zip\7z.exe`, PowerShell `5.1` |
| Dispositivo externo | Disco USB #5 **Kingston DataTraveler 3.0**, bus `USB`, GPT, `USBSTOR\DISK&VEN_KINGSTON&PROD_DATATRAVELER_3.0...`, 123,983,626,240 bytes |
| Volumen autorizado | **H: AIR_RESCUE**, exFAT, `Removable`, `Healthy`, 123,945,091,072 bytes; 53,175,779,328 bytes libres al inicio |
| Ruta de prueba | `H:\00_CHATSY_STUDIO` (vacía al inicio); luego `H:\00_CHATSY_STUDIO\FASE B Ñandú 日本語\CHATSY STUDIO 0.3.1` y `H:\00_CHATSY_STUDIO\FASE D - pruebas desechables 016` |
| Permisos de escritura | Sonda sintética crear/borrar en `H:\00_CHATSY_STUDIO` OK (`writable=true`, `canDelete=true`) |
| Confirmación del propietario | H: AIR_RESCUE exclusivamente en `H:\00_CHATSY_STUDIO`; Fase D solo simulación segura, sin desconexión física; solo este equipo con Norton activo; cambio de letra H:→J:→H: realizado por el operador. |

Evidencia: `phase-a-environment.json`, `phase-a-volumeinfo-h.txt`, `phase-a-write-probe.json`.

### 1.2 Artefacto y fixtures

- SHA-256 y SHA-512 recalculados independientemente y coincidentes con los checksums externos; v0.3.0
  (`f3b1bd37…91ef`) y v0.2.4 (`9278a21a…2ad`) intactos (`phase-a-artifact-integrity.json`).
- Extracción 7-Zip directamente sobre H: con ruta de espacios/Unicode; **1,401 archivos**, **1,115,796,706 bytes**;
  `SHA256SUMS.txt` interno **1,400/1,400** hashes válidos; sin `chatsy-data` preexistente ni
  `resources/app-update.yml` (`phase-b-extraction.json`).
- Fixture de actualización simulada generado con `scripts/chatsy/updater-simulation.mjs` y verificado con el ZIP
  oficial: `0.3.2-dev.1` (dev), `testOnly:true`, `keyId=chatsy-dev-test`, 6 archivos, sin clave privada ni marcador
  `PRIVATE KEY` persistido (`simulated-release-031/`, `phase-a-fixture-generate.log`, `phase-a-fixture-verify.log`).
- Firma Authenticode del ejecutable oficial: **`NotSigned`** (`phase-e-authenticode.json`), gate A-02 preexistente.
- No se formateó, reparticionó ni modificó ningún dispositivo; `I: CHATSY_DRIVE` no fue usado.

## 2. Fase B — Portabilidad real en USB externo

### 2.1 Extracción, arranque y creación de datos sintéticos

- La app se extrajo y ejecutó directamente desde el USB externo, sin instalación, con perfil de host aislado nuevo y
  vacío (variables `USERPROFILE/APPDATA/LOCALAPPDATA/TEMP/HOME` redirigidas a un directorio vacío en C:).
- Verificado: `version=0.3.1`, `isPackaged=true`, `isPortable=true`, rutas resueltas a
  `H:\00_CHATSY_STUDIO\FASE B Ñandú 日本語\CHATSY STUDIO 0.3.1\chatsy-data\{profile,config,logs}`; vault
  `uninitialized`; defaults de privacidad/auto-update/anuncios/spellcheck en `false`.
- Datos sintéticos creados: vault con contraseña maestra ficticia; proveedor local `chatsy-home` contra mock loopback
  `127.0.0.1:18171` con API key ficticia cifrada; modelo `Mock Unicode`; asistente importado
  `Asistente Físico 016`; servidor MCP SSE inactivo; base de conocimiento con ítem; Skill local
  `portable-skill-016`; tres archivos de usuario (Markdown, texto con `Ñandú`/japonés, binario 0–255); nota de usuario;
  conversación real por UI con streaming SSE y exportación Markdown (`phase-b-seed-report.json`).
- Cierre limpio: código 0, `forcedClose=false`, 57.7 s desde arranque; NetLog solo loopback; sin errores de consola;
  perfil aislado sin rutas `ChatsyStudio`/`.chatsy-studio` (solo `StartupProfileData-NonInteractive` de PowerShell).
- Persistencia verificada tras cierre en SQLite y árbol de archivos; `chatsy-data` con **276 archivos**; escaneo de
  secretos sintéticos en claro: 0 hallazgos; `state.json` `{currentVersion:"0.3.1", maxHealthyVersion:"0.3.1"}` sin
  transacción/helper/staging.

Hashes de artefactos sintéticos (semilla, antes de reapertura):

| Artefacto | SHA-256 |
| --- | --- |
| `chatsy-data/user-files/documento-sintetico-016.md` | `59d5c05cb4aea611ff66db2e113c03d2522a3ed2b03d574e9fd68682a0d8cc67` |
| `chatsy-data/user-files/sub/archivo-Ñandú-日本語.txt` | `9c0cba31bfaa43151b4c0dabfea176ccd04600d5ef3406222fe06cc46b3c8fed` |
| `chatsy-data/user-files/sub/datos-sinteticos-016.bin` | `40aff2e9d2d8922e47afd4648e6967497158785fbd1da870e7110266bf944880` |
| `chatsy-data/user-notes/nota-portable-016.md` | `f624f38fd33e4dcbe84dfe559fad2e972f1a265cf9225acd830d6390b51b974f` |
| Exportación Markdown (`Prueba física 016_…2026-12-20-17-07-22.md`) | `f3520857c2bf0c2a1e2c9672fb8854b6d0279e7391bd2eaf2738af74894f05eb` |
| `chatsy-data/credentials/vault.json` | `d95931f3a89d6c0be603e482055f0b130292ced1dc5fa880ee8c3ad376efb11a` |

### 2.2 Reapertura y perfil de host nuevo

- Segundo y tercer lanzamientos desde H con **nuevos** perfiles de host vacíos: vault bloqueado con `vault.json`,
  contraseña incorrecta rechazada, misma contraseña maestra desbloquea; preferencia sensible y API key descifradas;
  asistente, MCP, Skill, nota y KB verificados por DataApi; conversación previa visible con texto exacto sin U+FFFD;
  follow-up añadido y persistido; cierre limpio código 0 en ambos casos (74.4 s y 54.6 s).
- Archivos de usuario, exportación y `vault.json` conservan SHA-256; delta tras reapertura: 7 añadidos de estado
  Chromium/logs, 0 eliminados, 34 cambiados de estado de app/perfil; sin cambios en datos preservados.
- Manifiesto previo a expulsión: **2,164 entradas / 1,684 archivos**
  (`phase-b-manifest-before-eject.json`, SHA-256 `e307df78898e5cc455a920d779aec1878ce4ba1e1a5f4461cbbaa9af9103f917`).

### 2.3 Expulsión segura, reconexión física y cambio real de letra

- **Expulsión segura:** verbo COM `Eject` sobre H:; H: dejó de montarse y el disco Kingston pasó a `No Media`
  (`phase-b-eject.json`, 2026-12-20T23:10:35Z→23:10:44Z). Sin procesos abiertos desde H:.
- **Reconexión física:** el propietario desconectó y reconectó el USB; Windows remontó H: AIR_RESCUE exFAT sano.
  Antes de abrir la app se comparó el manifiesto completo: **2,164 entradas / 1,684 archivos idénticos, delta vacío**;
  después se abrió la app desde H:, rutas correctas, vault/SQLite/chat/conversación íntegros y cierre limpio código 0
  (`phase-b-post-reconnect-report.json`).
- **Cambio real de letra:** el propietario cambió el volumen autorizado de H: a J: (solo letra de montaje, sin
  formatear). Verificado J: AIR_RESCUE exFAT removible sano y H: ausente; árbol de app **1,401 archivos idéntico byte
  a byte**; archivos de usuario/nota/exportación/vault con SHA-256 idéntico; SQLite con conversación/asistente;
  lanzamiento desde `J:\...` con `appDataPath` bajo J:, vault bloqueado/desbloqueado, chat visible y cierre limpio
  código 0 (`phase-b-letter-change-report.json`, 13/13 PASS, duración 51.4 s). El propietario devolvió J:→H: y se
  confirmó H: AIR_RESCUE montado y raíces intactas (`phase-b-letter-restored.json`).

## 3. Fase C — Persistencia, privacidad y límites del anfitrión

- **Instrumentación:** 3 lanzamientos con perfiles de host aislados y vacíos; snapshot de archivos, NetLog de Chromium
  (`--log-net-log`), proxy loopback, `netstat` del árbol de procesos, manifiestos SHA-256, inspección de rutas legacy
  y claves de Registro. **Process Monitor no se ejecutó** porque el usuario no es administrador y Procmon 4.01
  requiere elevación; no se pidió UAC ni se desactivaron protecciones.
- **Escrituras fuera del directorio portable:** 0 archivos propios de CHATSY STUDIO en `USERPROFILE`, `APPDATA`,
  `LOCALAPPDATA`, `TEMP` o `HOME` aislados; 0 en `CHERRY_HOME`/`Roaming`/`Local`. El único archivo observado fue
  `AppData/Local/Microsoft/Windows/PowerShell/StartupProfileData-NonInteractive`, cache de PowerShell del sistema/
  herramienta de terminal sin datos de la app; se clasifica como artefacto de SO/herramienta, no como dato CHATSY.
- **Rutas legacy reales:** `C:\Users\doc_haz\AppData\Roaming\ChatsyStudio` (6 archivos, 1,241,049 bytes, mtime máximo
  2026-12-19T22:06:57Z) y `C:\Users\doc_haz\.chatsy-studio` (10 archivos, 288,482,002 bytes, mtime máximo
  2026-12-18T12:37:37Z) existían de sesiones anteriores y **no fueron modificadas durante la misión**
  (`modifiedDuringMission=false`). La app en modo portable no dependió de ellas y funcionó con perfiles nuevos vacíos.
- **Registro:** claves `HKCU/HKLM\Software\ChatsyStudio`, `chatsy-studio` y `WOW6432Node` ausentes; sin entrada de
  desinstalador de CHATSY STUDIO (solo existe un registro histórico ajeno “CHATSY HOME Chat” de otra aplicación).
- **Ubicación de datos (todo bajo `chatsy-data`):**

| Categoría | Ruta / medición |
| --- | --- |
| Conversaciones, asistentes, MCP, KB | `chatsy-data/profile/Data/cherrystudio.sqlite` (1,814,528 bytes; SHA-256 `e09dd5f8…b13b46`); 1 tema, 6 mensajes, asistente/MCP/KB persistidos |
| Credenciales | `chatsy-data/credentials/vault.json` (439 bytes, SHA-256 `d95931f3…fb11a`); backups de credenciales 0 archivos en esta prueba |
| Documentos y archivos de usuario | `chatsy-data/user-files` (3 archivos), `user-notes` (1), `exports` (1 Markdown) |
| Cachés / perfil Chromium | `chatsy-data/profile` (271 archivos, 13,199,495 bytes; `Cache`, `Code Cache`, `Local Storage`, etc.) |
| Logs | `chatsy-data/logs` (4 archivos, 180,538 bytes; logs + `-audit.json`); `Native Updater engine initialized` con `"enabled":false` |
| Temporales / crashDumps / backups | `temp` 0 archivos; `crashDumps` 1 `settings.dat` (40 bytes); `backups` 0; `home` 0; `config` 0 archivos |
| Estado updater | `chatsy-data/updates/state.json` 0.3.1 healthy; sin `transaction.json`, `helper/` ni `staging/` |
| Privacidad de secretos | Escaneo de 283 archivos / 13,381,734 bytes de `chatsy-data`: 0 coincidencias de API key, contraseña maestra, preferencia sensible o contraseña de respaldo en claro |

- **Red:** NetLog/proxy/netstat solo loopback (`127.0.0.1`, `127.0.0.1:9`, `127.0.0.1:18171`), 0 URLs externas,
  0 conexiones TCP externas, 0 peticiones externas al proxy; sin indicios de sincronización externa involuntaria.
- **Límites:** no se promete ausencia absoluta de rastros del anfitrión. Windows puede generar Prefetch, Amcache,
  Registro de eventos, indexación, telemetría del SO, análisis antivirus y metadatos de volumen; no se auditaron
  exhaustivamente sin Procmon/elevación y no son datos de CHATSY.

## 4. Fase D — Actualización transaccional física (simulación segura)

Todo se ejecutó en `H:\00_CHATSY_STUDIO\FASE D - pruebas desechables 016` con el harness autorizado, claves Ed25519
efímeras (`chatsy-dynamic-harness-031`) y **verificador Authenticode simulado** (`authenticodeSimulated:true`; el
ejecutable oficial sigue `NotSigned`). Sin desconexión física durante escrituras, sin claves productivas, sin feed
productivo. Semilla sintética de **15 archivos + 15 directorios** (SQLite, `user-files`, `user-notes`, `exports`,
`unknown-top-level`, nombres Unicode/espacios, directorio vacío, modos/mtime).

**Nota de ejecución:** por el límite de 30 min del proceso contenedor, la primera ejecución se cortó durante el
staging del escenario 3 (no por fallo del producto). La parte 1 completó escenarios 0, 1 y 2 con **28/28 aserciones
PASS** (`phase-d-part1-dynamic.stdout.log`). La continuación verificó app v0.3.0 restaurada
(`SHA256SUMS.txt` 1,400/1,400), datos restaurados idénticos a la semilla, respaldos/cuarentenas íntegros, recuperó la
descarga parcial como `INTERRUPTED_BEFORE_SWAP`, ejecutó escenario 3 y el health commit; reporte final **35/35 PASS,
0 fallos** (`phase-d-report.json`, SHA-256 `f215a680…e4af`).

| Escenario / requisito | Resultado | Detalle verificado |
| --- | --- | --- |
| Actualización simulada firmada | **PASS** | Fixture `0.3.2-dev.1` verificado sin clave privada; release de harness v0.3.1 firmada Ed25519/descriptor/manifiesto; helper reautentica ZIP extraído; `authenticodeSimulated:true` marcado. |
| Conservación integral de `chatsy-data` | **PASS** | 15 archivos + 15 directorios con hashes idénticos antes/después de swap; incluye SQLite, archivos Unicode/espacios, desconocidos, vacíos; fila SQLite `Conversación portable Ñandú` conservada tras health commit. |
| Respaldo verificado | **PASS** | 3 respaldos v2 (`0.3.0-to-0.3.1-2026-12-20T23-40-12-393Z`, `…23-47-43-755Z`, `…2026-12-21T00-00-43-869Z`), `complete:true`, 15 entradas, 15 directorios, `exclusions` correctas; verificados con `verifyDataBackup`; el respaldo permanece tras rollback/commit. |
| Interrupción controlada de procesos | **PASS** | `swap-old-mid` interrumpe swap y deja journal `swapping`; `rollback-app-mid` interrumpe recuperación y deja `rolling-back`; corte de contenedor durante descarga deja `downloading` y `recover` responde `INTERRUPTED_BEFORE_SWAP` sin tocar app/datos. |
| Recuperación preboot | **PASS** | App empaquetada v0.3.1 con `--chatsy-update-health-check=8b4d7626-162a-4390-ba59-7085b69622b9` escribe marcador `ok` (2026-12-21T00:02:15.981Z), journal `committed`, state `currentVersion=maxHealthyVersion=0.3.1`, `lastTransactionPhase=committed`; limpia rollback/staging/helper; app coincide con v0.3.1 oficial (1,401 archivos, hashes clave); cierre limpio código 0. |
| Rollback | **PASS** | Escenario 1: tras fallos de swap/recuperación, app v0.3.0 y datos originales restaurados byte a byte; `maxHealthyVersion=0.3.0`, `lastTransactionPhase=rolled-back`. Escenario 2: versión nueva simulada modifica/elimina/crea datos y salud `failed`; rollback restaura todo y conserva cambios fallidos en `chatsy-data/recovery/8aa813e6-650c-49ad-a0ec-1ad31090f766/` (incluye `new-export.txt`, `brand-new-unknown-dir/created.txt`), respaldo intacto. |
| Reintento posterior a fallo | **PASS** | Tercer apply real tras rollback (tx `8b4d7626-162a-4390-ba59-7085b69622b9`) completa swap v0.3.0→v0.3.1, respaldo v2 verificado y deja `awaiting-first-boot`; health commit final confirma instalación. |
| Espacio insuficiente | **PASS** | `freeBytesProvider=1024` en engine sobre H: (espacio real >49 GB): `checkForUpdates` available, `downloadUpdate` falla `INSUFFICIENT_SPACE` **antes** de solicitar el ZIP; sin transacción; app y datos intactos. |
| Archivos bloqueados | **PASS** | PowerShell mantiene `user-files/important.txt` con `FileShare.None`; `runApply` falla antes de swap, marca transacción `failed`, app y datos intactos. |
| Pérdida de acceso al dispositivo (simulación segura) | **PASS** | Tras `swap-old-mid`, raíz se renombra a “dispositivo ausente” y se intenta `runApply`/`runRecover` sobre `Z:\CHATSY_MISSING_DEVICE_016\...`: falla cerrado sin crear rutas; árbol fuera de línea/tx sin cambios; tras “reconexión” en ruta distinta, `runRecover` completa `rolled-back` con app/datos originales. |
| Desconexión física durante escrituras | **NOT TESTED** | No autorizada; solo simulación segura. |

El journal final no contiene rutas absolutas ni letras de unidad; `rollback/staging/helper` quedaron eliminados y el
respaldo v2 permaneció. No quedaron procesos `CHATSY STUDIO.exe` desde H:.

## 5. Fase E — Matriz de compatibilidad y limitaciones reales

| Entorno / sistema de archivos | Resultado | Evidencia y limitaciones reales |
| --- | --- | --- |
| Windows 11 Pro x64, **USB externo exFAT** (Kingston DataTraveler 3.0, AIR_RESCUE H:, sin admin) | **PASS** | Fases A/B/C/D/E completas; rutas espacios/Unicode, vault/SQLite, exportación, eject/reconexión, cambio H↔J y harness transaccional. exFAT no tiene permisos POSIX/ACL, hardlinks/symlinks ni journaling; límite de archivo 4 GiB no alcanzado (mayor archivo extraído ~250 MB, ZIP ~449 MB); usar expulsión segura y respaldo. |
| Windows 11 x64, **NTFS local C:** (referencia previa M015) | **PASS (referencia)** | Validación v0.3.1 local previa en NTFS C: (no física USB de esta misión). NTFS conserva modos/ACL, journaling y es el FS objetivo principal de CHATSY DRIVE. |
| **NTFS en volumen externo físico** desechable | **NOT TESTED** | No se dispuso de dispositivo externo NTFS desechable autorizado; `I: CHATSY_DRIVE` real no se tocó. Gate pendiente antes de declarar validación física NTFS; el checklist §7 incluye verificación controlada en CHATSY DRIVE. |
| **FAT32** en dispositivo/imagen independiente | **NOT TESTED** | No había dispositivo FAT32 independiente ni imagen montable sin elevación; no se formateó nada. Limitaciones reales a considerar cuando se pruebe: archivo individual máximo 4 GiB (afecta ZIPs/instaladores grandes si se guardan dentro), sin journaling/permisos, límites de volumen y de entradas, peor manejo de fallos; no asumir equivalencia con exFAT/NTFS. |
| **Segunda PC Windows / VM limpia** | **NOT TESTED** | Solo este equipo; protocolo reproducible en §9 para el operador. |
| **Norton 360 activo** en este equipo | **PASS (observación local)** | `productState=266240`, `NortonSvc`/`NortonUI` activos; no se desactivó ni se crearon exclusiones; sin bloqueo/cuarentena observados en los lanzamientos. No sustituye prueba en VM/segunda PC limpia con Norton. |
| **Norton en VM/segunda PC limpia** | **NOT TESTED** | No disponible segundo entorno. |
| **Linux / TAR.GZ / POSIX / Profile Manager** | **NOT TESTED** | Fuera de alcance por restricciones de la misión. |
| **Authenticode real / updater productivo** | **NO ACTIVADO / GATE** | Ejecutable `NotSigned` (A-02); claves/feed productivos vacíos; `CHATSY_APP_UPDATES_ENABLED=false`; harness usa verificador simulado marcado. No se activó nada productivo. |

## 6. Hallazgos, defectos y clasificación

- **Defectos nuevos bloqueantes del producto:** ninguno. No se requirió ni realizó modificación funcional.
- **Observaciones no bloqueantes / de entorno:**
  - **BACKLOG / entorno:** `StartupProfileData-NonInteractive` de PowerShell aparece en `AppData/Local/Microsoft/Windows/PowerShell`
    del perfil aislado durante el arranque (cache de herramienta/SO sin datos de la app). No es una fuga de datos.
  - **LIMITACIÓN DE EVIDENCIA:** Process Monitor no se ejecutó por falta de privilegios de administrador; se aplicó
    instrumentación alternativa. No se afirma ausencia absoluta de rastros del SO anfitrión.
  - **GATE PREEXISTENTE A-02:** ejecutable `NotSigned`; el harness transaccional usa verificación Authenticode
    simulada marcada `authenticodeSimulated:true`.
  - **NOTA DE HERRAMIENTA DE PRUEBA:** el wrapper de Fase D tiene límite de 30 min; la primera parte se cortó durante
    staging del escenario 3 tras 28/28 aserciones PASS. La continuación verificó el estado restaurado y completó el
    escenario 3/health commit; el corte del proceso dejó además evidencia real de recuperación de descarga parcial
    (`INTERRUPTED_BEFORE_SWAP`). No fue un fallo del producto.
  - **Rutas legacy preexistentes:** `Roaming\ChatsyStudio` y `.chatsy-studio` existen de sesiones antiguas y quedaron
    intactas; la app portable no dependió de ellas.

## 7. Checklist de instalación definitiva en CHATSY DRIVE

> No ejecutar este checklist sobre el volumen real sin autorización final del propietario y cierre de gates de
> release. Hasta entonces, el updater productivo permanece deshabilitado y no se usan datos reales.

1. **Confirmar gates y respaldo:** autorización del propietario, gates A-02/Authenticode, claves/feed productivos si
   se activará el updater (no requerido para uso manual pausado) y respaldo cifrado del vault si ya existe. Cerrar
   cualquier instancia de CHATSY STUDIO; confirmar 0 procesos `CHATSY STUDIO.exe`.
2. **Verificar el volumen real:** confirmar etiqueta `CHATSY_DRIVE`, sistema **NTFS**, salud, letra asignada y espacio
   libre suficiente (al menos ~2 GB para la app + datos; idealmente >5 GB). No formatear ni reparticionar.
3. **Verificar el artefacto oficial:** recalcular SHA-256 y SHA-512 del ZIP `CHATSY-STUDIO-0.3.1-win-x64-portable.zip`
   contra `SHA256SUMS-0.3.1.txt` y `SHA512SUMS-0.3.1.txt` de la misma fuente; no continuar si no coinciden.
4. **Respaldar datos existentes:** si hay `chatsy-data` previo, copiarlo completo con la app cerrada (incluido
   `credentials/vault.json` y backups) y exportar respaldo cifrado del vault fuera del dispositivo.
5. **Extraer limpio:** extraer todo el ZIP a una carpeta nueva y vacía dentro de `I:\00_CHATSY_STUDIO` (por ejemplo
   `I:\00_CHATSY_STUDIO\CHATSY STUDIO 0.3.1`). No extraer sobre una carpeta anterior ni ejecutar desde el ZIP. Si se
   migra, copiar `chatsy-data/` completo junto al nuevo ejecutable; nunca mezclar recursos antiguos/nuevos.
6. **Integridad local:** verificar `SHA256SUMS.txt` interno (1,400/1,400), `chatsy-portable.json` formato 1,
   `CHATSY STUDIO.exe` y `resources/app.asar` presentes, sin `chatsy-data` preexistente en extracción limpia ni
   `resources/app-update.yml`. Registrar hashes e inventario del ZIP y de la carpeta extraída.
7. **Primer arranque controlado (usuario estándar, sin admin):** ejecutar `CHATSY STUDIO.exe`; confirmar versión 0.3.1,
   modo portable, rutas `appDataPath/configPath/logsPath` bajo `I:\...\chatsy-data`, defaults de privacidad/auto-update
   en `false`, updater `enabled:false`, vault bloqueado/desbloqueado y datos migrados visibles.
8. **Smoke sintético en CHATSY DRIVE:** con datos de prueba (no clínicos), crear conversación/asistente/nota/archivo,
   cerrar limpiamente, reabrir y verificar persistencia; confirmar que `chatsy-data` creció solo en el volumen y que no
   aparecieron `ChatsyStudio`/`.chatsy-studio` en `%APPDATA%`/`%USERPROFILE%`. Verificar logs sin secretos en claro.
9. **Portabilidad final:** probar expulsión segura, reconexión y (si el operador lo requiere) cambio de letra de unidad;
   reabrir y confirmar integridad de hashes de usuario/notas/exportaciones/vault. Mantener `SHA256SUMS.txt` y el
   inventario como línea base.
10. **Cierre:** conservar el ZIP y checksums oficiales, respaldo cifrado del vault fuera del dispositivo y este
    informe. No activar el updater productivo hasta provisión de claves/feed, Authenticode y autorización expresa;
    mantener `CHATSY_APP_UPDATES_ENABLED=false`. Los artefactos de prueba de esta misión permanecen únicamente en
    `H:\00_CHATSY_STUDIO` (USB de pruebas), no en el CHATSY DRIVE real.

## 8. Limitaciones residuales

- No se probó segunda PC/VM limpia, Norton en entorno limpio, NTFS en volumen externo físico desechable, FAT32 ni
  Linux/TAR.GZ; quedan como gates/`NOT TESTED` con protocolo reproducible.
- No se autorizó ni ejecutó desconexión física durante escrituras; la pérdida de acceso se validó mediante simulación
  segura en ruta de unidad ausente y recuperación en ruta distinta.
- La prueba de espacio insuficiente usó cuota simulada determinista en engine (1,024 bytes) sobre un volumen con
  espacio real abundante; no se llenó el dispositivo físico.
- Process Monitor no fue viable sin elevación; la evidencia de escrituras fuera del portable se basa en perfiles
  aislados, manifiestos, NetLog, proxy y netstat, más inspección de rutas legacy/Registro. Los rastros inevitables del
  SO anfitrión no se declaran ausentes.
- Authenticode sigue `NotSigned` y el updater productivo sigue deshabilitado; toda la Fase D es simulación aislada con
  claves efímeras y verificador Authenticode simulado marcado.
- El cambio de letra fue realizado manualmente por el propietario sobre el volumen USB autorizado AIR_RESCUE; no se
  modificó el CHATSY DRIVE real.

## 9. Protocolo reproducible y evidencia

### 9.1 Comandos base

```powershell
$env:PATH = "$env:APPDATA\fnm\node-versions\v26.15.1\installation;$env:PATH"
Get-FileHash .\dist\CHATSY-STUDIO-0.3.1-win-x64-portable.zip -Algorithm SHA256
Get-FileHash .\dist\CHATSY-STUDIO-0.3.1-win-x64-portable.zip -Algorithm SHA512
& 'C:\Program Files\7-Zip\7z.exe' x -y "-oH:\00_CHATSY_STUDIO\FASE B Ñandú 日本語\CHATSY STUDIO 0.3.1" `
  .\dist\CHATSY-STUDIO-0.3.1-win-x64-portable.zip
node C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-tools\validate-physical-b-031.mjs prepare
node C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-tools\validate-physical-b-031.mjs seed
node C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-tools\validate-physical-b-031.mjs reopen
# Expulsión segura COM sobre H:; reconexión física por el operador; luego:
node C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-tools\validate-physical-b-031.mjs post-reconnect `
  "H:\00_CHATSY_STUDIO\FASE B Ñandú 日本語\CHATSY STUDIO 0.3.1"
# Cambio de letra a J: por el operador; luego:
node C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-tools\validate-letter-change-031.mjs
# Devolver J: -> H: y verificar; análisis de privacidad:
node C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-tools\validate-phase-c-031.mjs
# Fase D (harness aislado; usar timeout amplio del contenedor):
node C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-tools\validate-physical-d-031.mjs
node C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-tools\validate-physical-d-continuation-031.mjs
```

Los scripts se copiaron también en `evidence/*.mjs.txt` y los harness TS en `physical-d-harness.ts.txt` /
`physical-d-cont-harness.ts.txt`. Antes de reejecutar Fase D debe confirmarse que el dispositivo externo sigue siendo
un dispositivo de prueba autorizado y desechable; nunca apuntar estos comandos al CHATSY DRIVE real.

### 9.2 Evidencia principal y hashes

| Evidencia | Bytes | SHA-256 |
| --- | ---: | --- |
| `phase-a-environment.json` | 5,661 | `c2c5515d5d92f7bc800cbe6615f7e978ea6616f86c8428e56f8c3da2699dc702` |
| `phase-a-artifact-integrity.json` | 1,445 | `395648f45afd2dca5eb3f16e50b3a031a6f818cc847fc71770446350976b2d9d` |
| `phase-b-extraction.json` | 859 | `a4ddd647610dc942104bcb7ce5cb0faa3f4d341eb58add52ad598ec9bdec1281` |
| `phase-b-seed-report.json` | 11,452 | `90bd07a9a2c94e864aae7b24753140a79929cd7c45f5e2cdee5cda61f02ae867` |
| `phase-b-reopen-report.json` | 14,025 | `34bf6629d363f1f3392da85b5e93023f40be9c1b9504d400599bba0d0bc5cbd0` |
| `phase-b-manifest-before-eject.json` | 430,968 | `e307df78898e5cc455a920d779aec1878ce4ba1e1a5f4461cbbaa9af9103f917` |
| `phase-b-eject.json` | 6,880 | `f99e5c3d51366003663fe4301ba75f8550438b08b7b1b989dd371bd832136281` |
| `phase-b-post-reconnect-report.json` | 9,612 | `91658e69cde093714851177a8a365d7a6588c6ba8f1b02e05c435eeaf3a114cf` |
| `phase-b-letter-change-report.json` | 9,268 | `1eca538af9a54acb99b05d9c5a012c958e4c0b9184caced52a4933b07a7a49f7` |
| `phase-b-letter-restored.json` | 834 | `251b1191680bebf271e0879aa1c429e7e0e06b626fa3ab48d5e2c09e3cafc65f` |
| `phase-c-report.json` | 24,683 | `013985ced6312ceb40fda0077ba3c7a2b7a3613d8412250b5b81f5b6ebf623c3` |
| `phase-d-part1-dynamic.stdout.log` | 2,006 | `14aa53cfba3693d1ee6bb7a1f4041ed8feb8409a5b0505ea6501a5f1bc3d397d` |
| `dynamic-update-physical-cont-031.json` | 12,752 | `1e5c23b137fb354dde6292c13516c909bee5147d2eb3a68794c8ed8fc61620ec` |
| `phase-d-report.json` | 19,533 | `f215a680f58594ddaeaba14d2dd032f5dd4dca8ce198f5884cfd8f3ab509e4af` |
| `phase-e-authenticode.json` | 573 | `92351735fc13158b6abaa0f219ca51b0afdeb6849775f506a37eb8bf6303875c` |
| `phase-e-norton.json` | 1,935 | `5649eb2cc1c66240b46e0c89f88bfd9c10c9520b19f3a75e8df5ccbca6f7c35b` |

Capturas principales: `phase-b-welcome.png`, `phase-b-main.png`, `seed-016-chat.png`, `phase-b-reopen-chat.png`,
`phase-b-reopen-followup.png`, `phase-b-post-reconnect-chat.png`, `phase-b-letter-change-J-chat.png`,
`health-commit-physical-016.png`. NetLogs por lanzamiento: `netlog-*.json`.

### 9.3 Estado del repositorio

Sin cambios funcionales, sin incremento de versión, sin push ni releases; solo se agregan/actualizan los documentos de
validación (`docs/chatsy/PHYSICAL_PORTABLE_VALIDATION.md` y `docs/chatsy/PORTABLE_VALIDATION.md`). Los archivos de
prueba permanecen en el USB de pruebas `H:\00_CHATSY_STUDIO` y la evidencia en el directorio temporal indicado.

**ALWAYS PORTABLE. ALWAYS UPDATED. ALWAYS YOURS.**
