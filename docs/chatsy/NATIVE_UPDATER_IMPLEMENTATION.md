# CHATSY STUDIO — Native Updater v0.3.1: informe de implementación

- **Misión:** 015-B — Native Updater Security & Transactional Hardening (cierre POS-015-01..04).
- **Base certificada:** v0.3.0, commit `5b120c7c79e3aed70f9af864ff71168fb2162ba5` (sobre v0.2.4 `223be735082e0280b364bd12d42679bc1210cabc`).
- **Versión objetivo:** `0.3.1`.
- **Estado:** implementación interna completa y revalidada en Windows x64; **el actualizador
  permanece deshabilitado en artefactos de distribución** (`CHATSY_APP_UPDATES_ENABLED=false`).
  No se generaron claves privadas de producción, no se publicó ningún release y no se hizo push.
- **Especificación de referencia:** `docs/chatsy/NATIVE_UPDATER_SPEC.md` (NOVA) y
  `docs/release/update-manifest.schema.json`; auditoría origen: `DIESEL_AUDIT_V030.md`.
- **Documentos relacionados:** `DIESEL_UPDATER_FINDINGS_RESOLUTION.md`, `NATIVE_UPDATER_VALIDATION.md`,
  `RELEASE_V031.md`, `PORTABLE_ARCHITECTURE.md`, `SECURITY.md`, `PRIVACY.md`, `PORTABLE_UPDATE_GUIDE.md`.

## 1. Alcance y principios preservados

Se implementó un actualizador nativo para la distribución portable Windows x64 con arquitectura
compatible con Linux x64 (TAR.GZ), sin activar workflows, sin distribuir release público y sin
incorporar tokens ni credenciales privadas:

- **ALWAYS PORTABLE / ALWAYS UPDATED / ALWAYS YOURS:** todo dato persistente sigue bajo
  `chatsy-data/`; el staging, journal, respaldos, cuarentena y helper viven en la misma carpeta
  portable y volumen. No hay instalador, Registro de Windows, servicios, UAC ni auto-instalación
  al salir (`autoInstallOnAppQuit=false` en el actualizador heredado).
- **PRIVACY FIRST / LOCAL FIRST:** el feed público es HTTPS sin tokens; no hay telemetría; las
  comprobaciones automáticas requieren opt-in explícito y por defecto están apagadas; los logs y el
  journal evitan rutas absolutas y secretos.
- **NO VENDOR LOCK-IN / NO MANDATORY SUBSCRIPTIONS:** el feed se descubre en GitHub Releases del
  repositorio `doc-haz/chatsy-studio` o en la URL HTTPS pública configurada para pruebas; el
  formato de manifiesto es abierto y verificado localmente con Ed25519.

La bandera `CHATSY_APP_UPDATES_ENABLED` sigue en `false` y `CHATSY_TELEMETRY_ENABLED` en `false`.
**Frontera de confianza POS-015-02:** el runtime distribuible no lee activación, feed ni clave pública
del updater desde variables de entorno; `CHATSY_UPDATER_DEV_TEST` y los overrides de prueba fueron
retirados del código de producción, del estado y de la UI. `PINNED_RELEASE_PUBLIC_KEYS` se compila
vacío (el propietario debe provisionar la clave real); las pruebas dinámicas se ejecutan en un arnés
aislado que inyecta explícitamente claves Ed25519 sintéticas efímeras.

## 2. Arquitectura y archivos

### 2.1 Contratos compartidos

| Archivo | Función |
|---|---|
| `src/shared/updater/versions.ts` | SemVer estricto (`X.Y.Z` o `X.Y.Z-(beta|rc|dev).N`, sin build metadata), canales `stable`/`beta`/`dev`, orden explícito `dev < beta/rc < stable`, comparación SemVer, reglas de upgrade/downgrade/`minimumVersion`/`maxHealthyVersion` (replay), nombres deterministas de manifiesto/descriptor/artefactos. |
| `src/shared/updater/contracts.ts` | Esquemas Zod estrictos del manifiesto v1, descriptor de canal v1 (incluido `minimumUpdaterVersion`) y sobre de firma Ed25519; valida URLs HTTPS sin credenciales, nombres de artefacto, plataforma/arquitectura/tipo, hashes, canal coherente con la versión y `minimumVersion <= version`. |
| `src/shared/updater/types.ts` | Fases de transacción, registro de journal, configuración local (`channel`, `autoCheck`), resumen de release, estado IPC, marcador de salud y `UpdaterStateRecord` anti-replay. |
| `src/shared/updater/ipcSchemas.ts` | Esquemas Zod de entrada/salida/eventos IPC del actualizador (sin campo de modo prueba). |

### 2.2 Motor y módulos de main

| Archivo | Función |
|---|---|
| `src/main/updater/errors.ts` | Códigos de error tipados y sanitizados para UI/logs. |
| `src/main/updater/config.ts` | Configuración de producción fijada en código: URL base HTTPS, `PINNED_RELEASE_PUBLIC_KEYS`/`REVOKED_RELEASE_KEY_IDS` (vacíos hasta provisión del propietario), habilitación solo por bandera compilada y objetivo de plataforma (Windows x64 `portable-zip`; Linux x64 `tar.gz`). Sin lectura de entorno. |
| `src/main/updater/signature.ts` | Verificación/creación de firmas Ed25519 desacopladas; comprueba `file`, `sha256`, `keyId`, revocación y algoritmo Ed25519; nunca reserializa el JSON firmado. |
| `src/main/updater/network.ts` | Cliente HTTPS con redirecciones validadas (máximo 5, solo HTTPS sin credenciales), límites de tamaño, timeout, descarga con progreso, cancelación y reanudación mediante `Range`/`.part` + metadatos. |
| `src/main/updater/feed.ts` | Orden de verificación: firma descriptor → esquema/canal → `minimumUpdaterVersion` contra la versión real **antes de pedir el manifiesto** → firma manifiesto → esquema/versión/canal/reglas SemVer + `maxHealthyVersion` → selección de asset. Conserva bytes crudos de descriptor/manifiesto y firmas para el helper. |
| `src/main/updater/authenticode.ts` | Verificación Authenticode en Windows con PowerShell `Get-AuthenticodeSignature` sin elevación; política por canal (Stable exige declarado `authenticode/valid` y real `Valid`; Beta/Dev permiten `UNSIGNED` explícito, rechazan `invalid`; Linux no aplica). |
| `src/main/updater/archive.ts` | Extractor ZIP propio con parser de directorio central, CRC-32, límites de entradas/tamaño, rechazo de cifrado/ZIP64 no soportado/symlinks/entradas especiales/traversal/duplicados; extractor TAR.GZ USTAR/PAX/longname y rechazo de enlaces; `verifyExtractedTreeMatchesZip()` reautentica el árbol extraído contra los bytes descomprimidos del ZIP firmado sin confiar en `SHA256SUMS.txt`. Valida layout portable, marcador y checksums internos. |
| `src/main/updater/fs.ts`, `updaterFs.ts`, `paths.ts` | Rutas relativas seguras bajo la raíz, rechazo de symlinks/reparse points y hardlinks (`nlink > 1`), escritura atómica temp+fsync+rename, hashes en streaming, medición de espacio libre, limpieza sin seguir enlaces, ruta `updates/state.json`. En Electron usa `original-fs` para que la capa asar no intercepte rutas `resources/app.asar`. |
| `src/main/updater/journal.ts`, `settings.ts` | Journal atómico validado con Zod (`chatsy-data/updates/transaction.json`), campos de identidad de release/backup/cuarentena, marcadores de salud y ajustes locales (`chatsy-data/config/updater-settings.json`). Sin rutas absolutas persistidas. |
| `src/main/updater/state.ts` | Estado durable anti-replay en `chatsy-data/updates/state.json`: `currentVersion`, `maxHealthyVersion` monótono, canal, última transacción/fase, `lastHealthyAt` e identidad de release saludable (`manifestSha256`, `artifactSha256`, key ids). Lectura estricta fail-closed; siembra solo en árbol limpio tras salud; cuarentena de estado corrupto antes de reescribir en commit/rollback; `assertCandidateAgainstState()` aplica `minimumUpdaterVersion`, replay, downgrade y canal antes de ofrecer/descargar/instalar. |
| `src/main/updater/plan.ts`, `inventory.ts` | Fórmula de espacio con margen 15%, mismo volumen, detección de migraciones SQLite pendientes contra el journal de la versión entrante (fail-closed), inventario `SHA256SUMS.txt` e estimación de respaldo integral de `chatsy-data` con las mismas exclusiones seguras. |
| `src/main/updater/engine.ts` | Máquina de estados del servicio: valida estado anti-replay; check, cambio de canal con confirmación, opt-in de auto-check, descarga/extracción/validación/staging, preflight de espacio (respaldo siempre), detección de migraciones, reverificación TOCTOU (ZIP vs árbol extraído), escritura del bundle de autoridad firmado en `staging/<tx>/authority/` y preparación del helper con la autoridad que verificó el manifiesto. Revalida estado/versión mínima/replay antes de descargar e instalar. |
| `src/main/updater/helper/apply-update.cjs` | Helper autocontenido (solo built-ins de Node) copiado fuera del árbol reemplazado. Ejecuta lock exclusivo, **reautenticación Ed25519/descriptor/manifiesto/ZIP vs árbol extraído con la autoridad embebida**, binding journal↔manifiesto↔estado, respaldo integral v2 de `chatsy-data`, intercambio idempotente, marcador de salud, commit/limpieza, rollback de app + restauración completa de datos con cuarentena en `recovery/<tx>/`, reconciliación y failpoints programáticos solo de importación/pruebas (sin CLI/entorno). |
| `src/main/updater/helper.ts` | Renderiza el script del helper inyectando la autoridad JSON fijada en código (vacía en producción), copia el ejecutable actual y el script a `chatsy-data/updates/helper/`, valida ambos por SHA-256 (no por tamaño), rechaza symlinks/hardlinks, reverifica justo antes de lanzar con `ELECTRON_RUN_AS_NODE=1` y no reenvía variables de entorno del updater. |
| `src/main/updater/health.ts`, `src/main/core/preboot/updaterGate.ts` | Inspección de arranque, marcador de salud, commit al finalizar bootstrap+IPC actualizando `state.json` con identidad de release, confirmación de lanzamiento saludable, fallo de arranque, bloqueo en `recovery-required` y recuperación delegada al helper antes de `runDataReset`, restauración o migraciones en `main.ts`. |
| `src/main/services/PortableUpdateService.ts` | Servicio de ciclo de vida (`WhenReady`) detrás de la bandera compilada `CHATSY_APP_UPDATES_ENABLED`; sin modo prueba por entorno; HTTP con `net.fetch`; broadcast IPC; prepara helper con la autoridad verificada y lo lanza en `will-quit` solo tras acción explícita de instalar. |

### 2.3 IPC, UI y documentación

- Rutas IPC añadidas en `src/shared/ipc/schemas/app.ts` y `src/main/ipc/handlers/app.ts`:
  `app.updater.native.state`, `.check`, `.channel.set`, `.auto_check.set`, `.download`,
  `.cancel_download`, `.discard`, `.install`; eventos `app.updater.native.state` y
  `.progress`.
- `src/renderer/pages/settings/AboutSettings/PortableUpdaterPanel.tsx` integra el panel en
  Acerca de: estado, versión/canal, selector con confirmación, auto-check opt-in, comprobación
  manual, notas, tamaño, firma, respaldo requerido, descarga con progreso/cancelación, estado
  preparado, instalación con confirmación y descarte. En artefactos deshabilitados muestra el
  estado deshabilitado.
- Claves i18n añadidas a `en-us`, `es-mx`, `es-es` y con fallback en inglés en el resto de
  locales del renderer (`chatsy:i18n:check` OK).
- `scripts/chatsy/release-version.mjs` centraliza la validación SemVer; `build-portable-zip.mjs`
  acepta `-(beta|rc|dev).N`; `scripts/chatsy/check-version-consistency.mjs` (`chatsy:version:check`)
  valida `package.json`, `constants.ts`, `product-manifest.json`, `release-history.json`,
  `electron-builder.yml` y `IDENTITY.md`.
- `scripts/packaging/win-sign.js` usa exclusivamente variables CHATSY (`CHATSY_SIGNING_ENABLED`,
  `CHATSY_WIN_CERT_PFX_BASE64` + `CHATSY_WIN_CERT_PASSWORD` o `CHATSY_WIN_CERT_PATH/KEY/CSP`),
  verifica `Authenticode Valid` tras firmar y no registra secretos. No se activó.
- `scripts/chatsy/updater-simulation.mjs`: entorno local de releases simuladas; genera
  manifiesto/descriptor firmados con clave Ed25519 sintética efímera (no persiste la privada) y
  permite verificar hashes/firmas de un ZIP real.
- `release-history.json` y `electron-builder.yml` incluyen notas bilingües idénticas para
  `0.3.1`; versión aplicada a `package.json`, `CHATSY_VERSION`, `product-manifest.json` y
  documentación portable vigente. `DIESEL_UPDATER_FINDINGS_RESOLUTION.md` y
  `RELEASE_V031.md` cierran la MISIÓN 015-B.

## 3. Flujo transaccional, autoridad y estados

1. **Detección/consulta:** `checkForUpdates()` exige estado anti-replay válido (fail-closed si
   falta o está corrupto), lee descriptor/manifiesto firmados, valida `minimumUpdaterVersion`
   antes de pedir el manifiesto y aplica canal/SemVer/`minVersion`/`maxHealthyVersion`; no
   descarga nada.
2. **Descarga y staging:** el usuario pulsa descargar; se revalida estado/versión mínima/replay,
   se crea `transaction.json` con `transactionId`, versiones, canal, hashes de manifiesto,
   descriptor, artefacto y key ids; se escribe el artefacto en
   `chatsy-data/updates/staging/<tx>/download/` con `.part` reanudable, se verifica
   tamaño/SHA-256/SHA-512, se extrae a `staging/<tx>/extracted/`, se valida estructura, layout,
   checksums internos y Authenticode, se detectan migraciones pendientes y se planifica espacio
   (fórmula: `artifact + extracted + rollback + backup integral + helper + 15%`). Fase `staged`.
3. **Preparación de instalación:** `installUpdate()` revalida estado anti-replay/versión mínima,
   reverifica artefacto, **árbol extraído contra el ZIP firmado** (`verifyExtractedTreeMatchesZip`),
   layout y Authenticode; escribe el bundle de autoridad (`descriptor.json`,
   `descriptor.sig.json`, `manifest.json`, `manifest.sig.json`) en `staging/<tx>/authority/`;
   prepara el helper con la autoridad que verificó el manifiesto y escribe fase
   `awaiting-restart`. El servicio lanza el helper en `will-quit` con `--wait-pid` y cierra la app.
4. **Aplicación (helper):**
   `awaiting-restart → backup-pending → backup-complete → swapping → awaiting-first-boot`.
   - **Reautenticación POS-015-04:** antes de tocar nada el helper verifica las firmas Ed25519 de
     descriptor y manifiesto con la autoridad embebida en su script, valida los esquemas, enlaza
     `transactionId`/versiones/canal/nombre/tamaño/SHA-256/SHA-512/hashes de manifiesto y
     descriptor con el manifiesto firmado, exige que `transaction.fromVersion` coincida con
     `state.json` y que el candidato supere `maxHealthyVersion`, comprueba tamaño/SHA-256/SHA-512
     del ZIP, y compara **cada archivo extraído byte a byte contra las entradas descomprimidas del
     ZIP firmado** (CRC-32, tamaño y SHA-256). No usa el `SHA256SUMS.txt` mutable del staging como
     raíz de confianza. Rechaza hardlinks (`nlink > 1`), symlinks/reparse points, ficheros
     especiales y rutas sustituidas.
   - **Respaldo integral POS-015-01:** siempre (independiente de `requiresDataBackup`) copia y
     verifica todo `chatsy-data` salvo `updates/`, `backups/`, `recovery/`, `temp/` y
     `crashDumps/` a `chatsy-data/backups/pre-update/<from>-to-<to>-<timestamp>/` con
     `backup-manifest.json` v2 (`complete:true`, `exclusions`, `directories`, `entries` con
     tamaño/SHA-256/mode/mtimeMs, `sqliteFiles` y resumen). Incluye archivos y directorios
     desconocidos, archivos de usuario de nivel superior, modos/mtimes, directorios vacíos y
     SQLite/WAL/SHM; la app se cierra coordinadamente (`--wait-pid` + lock exclusivo) antes del
     snapshot. El manifiesto se verifica antes de cualquier operación destructiva y su SHA-256 se
     persiste en el journal (`backupManifestSha256`). Si el respaldo no puede garantizarse
     (archivo bloqueado, hardlink/symlink, espacio, error de copia) se aborta antes del swap.
   - **Swap mismo volumen:** lee el inventario antiguo (`SHA256SUMS.txt` propio), valida cada
     archivo antiguo (regular, sin enlaces/hardlinks, hash) justo antes de moverlo, detecta
     colisiones con archivos desconocidos del usuario, mueve archivos antiguos a
     `rollback/<tx>/app/`, mueve los nuevos desde staging verificando su hash contra el inventario
     autenticado justo antes del rename y verifica el hash instalado. Los renombres reintentan
     bloqueos transitorios de Windows; nunca sigue enlaces.
   - **Salud y commit:** lanza la nueva versión con `--chatsy-update-health-check=<tx>`; la app
     nueva escribe `health/<tx>.json` tras `bootstrap` + `registerIpc` (DB/migraciones y servicios
     ya inicializados) y actualiza `updates/state.json` con `currentVersion=toVersion`,
     `maxHealthyVersion` monótono e identidad de release. El helper confirma `committed` solo tras
     marcador `ok`/versión correcta y elimina rollback/staging/helper. Si la versión sale con
     error o escribe salud `failed`, ejecuta rollback automático y relanza la anterior. Si expira
     el timeout, deja `awaiting-first-boot` sin matar la app; el siguiente arranque/recovery
     reconcilia.
5. **Rollback POS-015-01:** verifica el respaldo (manifest SHA-256, inventario exacto, hashes,
   modos, sin hardlinks/symlinks) antes de cualquier paso destructivo; fase `rolling-back`,
   restaura la app anterior desde rollback verificando hash, elimina únicamente archivos nuevos
   verificados por hash, y restaura los datos:
   - mueve **todas** las entradas actuales no excluidas de `chatsy-data` a
     `chatsy-data/recovery/<transactionId>/` (cuarentena recuperable; si hay colisión usa sufijo
     único, sin sobrescribir);
   - recrea directorios/archivos desde el backup con copia verificada y metadatos;
   - verifica el árbol restaurado completo (conteos, tamaños, SHA-256, modos) antes de declarar
     `rolled-back`; si falla → `recovery-required` preservando todo;
   - conserva el respaldo y registra `currentVersion=fromVersion` en `state.json` manteniendo
     `maxHealthyVersion` (el candidato fallido puede reintentarse; un release ya saludable no se
     repite).
6. **Recuperación al arranque:** `runUpdaterPrebootGate` se ejecuta en `startApp()` antes de
   `runDataReset`, restauración, migraciones y servicios:
   - fases pre-swap (`downloading`, `staged`, `awaiting-restart`, `backup-*`) → helper `recover`
     marca `failed` sin tocar la app;
   - `swapping`/`rolling-back` o salud fallida/versión incorrecta → helper `recover` completa
     rollback y relanza;
   - `awaiting-first-boot` con versión nueva → continúa el arranque y confirma salud tras
     bootstrap/IPC; `confirmHealthyInstallation` siembra estado en árbol limpio o confirma la
     versión saludable sin recrear estado ausente si hay historial de updater;
   - `recovery-required` o journal corrupto → bloqueo con aviso explícito (datos preservados).
   - estado ausente/corrupto/versión de esquema desconocida → fail-closed en el motor
     (`STATE_MISSING`/`STATE_CORRUPT`); no se acepta silenciosamente un candidato.

Todas las rutas persistidas en el journal son relativas a la raíz portable
(`chatsy-data/updates/...`, `chatsy-data/backups/...`), nunca letras de unidad ni rutas
absolutas; mover la carpeta o cambiar la letra de unidad antes de aplicar conserva la transacción.

## 4. Seguridad, claves y limitaciones

- **Firma de manifiestos/descriptores y frontera de autoridad:** Ed25519 con `node:crypto`; el
  archivo `.sig.json` contiene `schemaVersion`, `algorithm`, `keyId`, `file`, `sha256` y
  `signature` base64. Se verifica la firma sobre los bytes exactos recibidos y se rechaza cualquier
  `keyId` desconocido o revocado. **Claves de producción:** `PINNED_RELEASE_PUBLIC_KEYS` está vacío
  intencionalmente; el propietario debe custodiar el par, publicar la clave pública y añadir el
  `keyId`/PEM al mapa antes de habilitar el actualizador. El binario distribuible no acepta claves,
  feed ni activación por variables de entorno; el harness aislado inyecta autoridad explícitamente
  y usa únicamente pares efímeros en memoria, sin commitear claves privadas.
- **Reautenticación en el helper:** el helper embebido en el script generado por
  `writeHelperBundle` contiene la autoridad fijada (vacía en producción) y revalida descriptor,
  manifiesto, ZIP y árbol extraído antes del swap. Si el helper oficial no tiene claves
  provisionadas, todo apply falla cerrado (`AUTH_INVALID`), coherente con el actualizador
  deshabilitado. El ejecutable copiado y el script se verifican por SHA-256 (nunca por tamaño) y se
  rechazan symlinks/hardlinks; el CLI no expone flags ni variables de entorno para relajar la
  verificación o inyectar failpoints.
- **Modelo de amenazas del estado anti-replay (POS-015-03):** `updates/state.json` es defensa en
  profundidad persistente frente a reinstalaciones/copias de una app antigua, replay de manifiestos
  ya superados, downgrades entre canales y protocolos futuros (`minimumUpdaterVersion`). Un
  atacante local con escritura arbitraria en el volumen puede alterar el estado junto con el árbol
  o ejecutar su propio helper; el modelo asume que el sistema operativo y la cuenta del usuario no
  están comprometidos. Estado ausente con historial de updater o corrupto no se recrea
  silenciosamente; solo el commit saludable o el rollback legítimo lo reescriben (cuarentenando
  copia `state.corrupt-*`). El rollback autorizado procede del journal de una transacción fallida,
  nunca del feed.
- **Reglas de canal:** `dev < beta/rc < stable`; un candidato debe ser estrictamente mayor que la
  versión instalada y que `maxHealthyVersion`. Cambiar de canal (con confirmación) solo permite
  candidatos más nuevos según SemVer; p.ej. de `0.4.0-beta.1` a Stable se acepta `0.4.0` pero se
  rechaza `0.3.9` o `0.4.0-dev.N`. Un candidato fallido que hizo rollback no avanza el agua y puede
  reintentarse.
- **Authenticode vs Ed25519:** son controles independientes. Authenticode autentica el PE de
  Windows; Ed25519 autentica descriptor, manifiesto y binding del paquete al helper. El ejecutable
  empaquetado sigue `NotSigned` (A-02 abierto); Stable permanece bloqueado hasta certificado real.
  El hook de firma está implementado pero no se invocó con secretos reales; la validación dinámica
  de laboratorio inyecta un verificador simulado solo para ejercitar la ruta Stable y lo marca
  explícitamente en la evidencia.
- **Feed público:** no hay URL de producción ni asset `release-history.json` publicado; la app usa
  el patrón HTTPS público de GitHub Releases con `PINNED_RELEASE_PUBLIC_KEYS` (vacío). No se usan
  tokens de GitHub en la app ni en los usuarios.
- **Aislamiento de ejecución y TOCTOU:** el helper se copia a `chatsy-data/updates/helper/` junto
  con una copia del ejecutable actual y se ejecuta como Node (`ELECTRON_RUN_AS_NODE=1`) tras la
  salida de la app. El helper reautentica staging justo antes del backup/swap y revalida cada
  archivo antes de moverlo; la revalidación de estado y árbol extraído contra el ZIP firmado ocurre
  también en `installUpdate`. Queda una ventana mínima entre el último hash y el rename/uso que
  depende de un atacante local con acceso concurrente al volumen; se documenta como riesgo
  residual y no se pretende sustituir controles del sistema operativo/cuenta.
- **Privacidad:** sin telemetría de actualizaciones; el único tráfico es HTTPS GET al feed con
  `User-Agent` de la app y `Cache-Control: no-store`; los logs del helper usan eventos y códigos,
  no URLs ni rutas absolutas.
- **Límites y pendientes:** validación física USB/SSD, cambio real de letra de unidad, segunda
  PC/VM limpia/Norton limpio, proveedores reales, Linux real (C-01) y revisión legal N-07 quedan
  pendientes. Linux TAR.GZ se implementó y probado con fixtures, pero **no se declara soporte
  Linux estable** y la reautenticación del helper para TAR.GZ queda sujeta a la validación POSIX
  C-01. No se activó `CHATSY_APP_UPDATES_ENABLED` ni se tocaron workflows/archivos de NOVA.

## 5. Diagnóstico del sistema y marca

La comprobación heredada del doctor `provider-cherry-account` se renombró a
`provider-local-account` (`localAccount` en `src/main/services/diagnostics/doctor/checks/provider.ts`,
registro y tipos compartidos) y sus claves i18n en los 19 locales pasaron a
`settings.doctor.checks.provider-local-account.*` con etiqueta «Cuenta local predeterminada» /
«Default local account» y detalle de sesión local. En edición global (CHATSY STUDIO) la
comprobación continúa devolviendo `pass` sin consultar sesiones externas; no se muestran
referencias visibles a Cherry en esa fila. Las menciones internas de proveedores heredados y la
atribución legal del upstream en `LICENSE`/`THIRD_PARTY_NOTICES.md` se mantienen por
cumplimiento AGPL y no son una cuenta ni integración de CHATSY STUDIO.

## 6. Decisiones de adaptación

- El respaldo integral excluye solo `updates/`, `backups/`, `recovery/`, `temp/` y
  `crashDumps/` (updater/transitorios o destinos que no deben recursionarse); incluye
  `profile`, `home`, `config`, `credentials`, `logs` y cualquier archivo/directorio desconocido
  (incluidos `user-files`, `user-notes`, `exports`, archivos de nivel superior, directorios
  vacíos y SQLite/WAL/SHM). Se copia de forma consistente tras el cierre coordinado de la app y
  bajo lock exclusivo; el vault se copia cifrado tal cual.
- La detección de migraciones usa `better-sqlite3` en modo solo lectura sobre
  `profile/Data/cherrystudio.sqlite` y el `_journal.json` incluido en el árbol extraído; cualquier
  error de inspección falla de forma segura marcando `pendingDataMigrations=true`, aunque el
  respaldo integral se realiza siempre antes de cada swap.
- La decisión de ofrecer/descargar/instalar combina versión instalada real, `maxHealthyVersion`
  persistido, canal seleccionado y `minimumUpdaterVersion` del descriptor firmado; el estado
  `currentVersion` se actualiza en cada arranque saludable o commit/rollback y `maxHealthyVersion`
  nunca decrece excepto si el estado se reconstruye desde un rollback legítimo sin historial.
- El preflight previo a descarga usa una estimación conservadora del árbol extraído (3× ZIP en
  Windows, 4× en Linux) y el tamaño real del respaldo integral; tras descargar el ZIP se calcula
  el tamaño real del directorio central y se vuelve a planificar antes de extraer/aplicar.
- Los errores de validación del paquete extraído se reportan con el código específico
  (`HASH_MISMATCH`, `PACKAGE_INVALID`, `ARCHIVE_*`, `AUTH_INVALID`), sin exponer contenido de
  archivos. El helper standalone reimplementa en CJS las comprobaciones críticas para no depender
  del árbol que va a reemplazar.
- La UI usa el tema y componentes existentes de Ajustes; se retiró el indicador `testMode` del
  estado/panel al eliminar el modo de prueba de producción. No se añadieron funciones ajenas al
  actualizador ni branding nuevo.
