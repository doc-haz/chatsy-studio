# CHATSY STUDIO — Native Updater v0.3.0: informe de implementación

- **Misión:** 015 — Native Updater.
- **Base certificada:** v0.2.4, commit `223be735082e0280b364bd12d42679bc1210cabc`.
- **Versión objetivo:** `0.3.0`.
- **Estado:** implementación interna completa y validada en Windows x64; **el actualizador
  permanece deshabilitado en artefactos de distribución** (`CHATSY_APP_UPDATES_ENABLED=false`).
  No se generaron claves privadas de producción, no se publicó ningún release y no se hizo push.
- **Especificación de referencia:** `docs/chatsy/NATIVE_UPDATER_SPEC.md` (NOVA) y
  `docs/release/update-manifest.schema.json`.
- **Documentos relacionados:** `NATIVE_UPDATER_VALIDATION.md`, `RELEASE_V030.md`,
  `PORTABLE_ARCHITECTURE.md`, `SECURITY.md`, `PRIVACY.md`, `PORTABLE_UPDATE_GUIDE.md`.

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
Las pruebas controladas habilitan el motor únicamente con `CHATSY_UPDATER_DEV_TEST=1` y una clave
pública Ed25519 efímera inyectada por variables de entorno; no existe clave de producción en el
repositorio ni en el ejecutable.

## 2. Arquitectura y archivos

### 2.1 Contratos compartidos

| Archivo | Función |
|---|---|
| `src/shared/updater/versions.ts` | SemVer estricto (`X.Y.Z` o `X.Y.Z-(beta|rc|dev).N`, sin build metadata), canales `stable`/`beta`/`dev`, comparación SemVer, reglas de upgrade/downgrade/`minimumVersion`, nombres deterministas de manifiesto/descriptor/artefactos. |
| `src/shared/updater/contracts.ts` | Esquemas Zod estrictos del manifiesto v1, descriptor de canal v1 y sobre de firma Ed25519; valida URLs HTTPS sin credenciales, nombres de artefacto, plataforma/arquitectura/tipo, hashes, canal coherente con la versión y `minimumVersion <= version`. |
| `src/shared/updater/types.ts` | Fases de transacción, registro de journal, configuración local (`channel`, `autoCheck`), resumen de release, estado IPC y marcador de salud. |
| `src/shared/updater/ipc-schemas.ts` | Esquemas Zod de entrada/salida/eventos IPC del actualizador. |

### 2.2 Motor y módulos de main

| Archivo | Función |
|---|---|
| `src/main/updater/errors.ts` | Códigos de error tipados y sanitizados para UI/logs. |
| `src/main/updater/config.ts` | Configuración del feed, resolución de clave pública fijada, detección de modo prueba, objetivo de plataforma (Windows x64 `portable-zip`; Linux x64 `tar.gz`). |
| `src/main/updater/signature.ts` | Verificación/creación de firmas Ed25519 desacopladas; comprueba `file`, `sha256`, `keyId`, revocación y algoritmo Ed25519; nunca reserializa el JSON firmado. |
| `src/main/updater/network.ts` | Cliente HTTPS con redirecciones validadas (máximo 5, solo HTTPS sin credenciales), límites de tamaño, timeout, descarga con progreso, cancelación y reanudación mediante `Range`/`.part` + metadatos. |
| `src/main/updater/feed.ts` | Orden de verificación: firma descriptor → esquema/ canal → firma manifiesto → esquema/versión/canal/reglas SemVer → selección de asset. Verifica tamaño, SHA-256 y SHA-512 del artefacto descargado. |
| `src/main/updater/authenticode.ts` | Verificación Authenticode en Windows con PowerShell `Get-AuthenticodeSignature` sin elevación; política por canal (Stable exige declarado `authenticode/valid` y real `Valid`; Beta/Dev permiten `UNSIGNED` explícito, rechazan `invalid`; Linux no aplica). |
| `src/main/updater/archive.ts` | Extractor ZIP propio con parser de directorio central, CRC-32, límites de entradas/tamaño, rechazo de cifrado/ZIP64 no soportado/symlinks/entradas especiales/traversal/duplicados; extractor TAR.GZ con soporte USTAR/PAX/longname, preservación de bits de ejecución y rechazo de enlaces; valida layout portable, marcador y `SHA256SUMS.txt` interno. |
| `src/main/updater/fs.ts`, `updaterFs.ts`, `paths.ts` | Rutas relativas seguras bajo la raíz, rechazo de symlinks/reparse points, escritura atómica temp+fsync+rename, hashes en streaming, medición de espacio libre, limpieza sin seguir enlaces. En Electron usa `original-fs` para que la capa asar no intercepte rutas `resources/app.asar` (evita `EBUSY` al limpiar rollback o extraer el paquete nuevo). |
| `src/main/updater/journal.ts`, `settings.ts` | Journal atómico validado con Zod (`chatsy-data/updates/transaction.json`), marcadores de salud y ajustes locales (`chatsy-data/config/updater-settings.json`). Sin rutas absolutas persistidas. |
| `src/main/updater/plan.ts`, `inventory.ts` | Fórmula de espacio con margen 15%, verificación de mismo volumen, detección de migraciones SQLite pendientes contra el journal de la versión entrante (fail-closed), inventario `SHA256SUMS.txt` y estimación de respaldo. |
| `src/main/updater/engine.ts` | Máquina de estados del servicio: check, cambio de canal con confirmación, opt-in de auto-check, descarga/extracción/validación/staging, preflight de espacio, detección de migraciones y preparación de instalación con reverificación TOCTOU. |
| `src/main/updater/helper/apply-update.cjs` | Helper autocontenido (solo built-ins de Node) que se copia fuera del árbol reemplazado. Ejecuta lock exclusivo, respaldo verificado, intercambio idempotente, marcador de salud, commit/limpieza, rollback de app y restauración de datos con copia de recuperación, reconciliación y failpoints de prueba. |
| `src/main/updater/helper.ts` | Copia el helper y una copia del ejecutable actual a `chatsy-data/updates/helper/`, y lanza el helper con `ELECTRON_RUN_AS_NODE=1` (evita bloqueos del ejecutable en Windows). |
| `src/main/updater/health.ts`, `src/main/core/preboot/updaterGate.ts` | Inspección de arranque, marcador de salud, commit al finalizar bootstrap+IPC, fallo de arranque, bloqueo en `recovery-required` y recuperación delegada al helper antes de `runDataReset`, restauración o migraciones en `main.ts`. |
| `src/main/services/PortableUpdateService.ts` | Servicio de ciclo de vida (`WhenReady`) detrás de la bandera; HTTP con `net.fetch`; broadcast IPC; lanzamiento del helper en `will-quit` solo tras acción explícita de instalar. |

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
  `0.3.0`; versión aplicada a `package.json`, `CHATSY_VERSION`, `product-manifest.json` y
  documentación portable vigente.

## 3. Flujo transaccional y estados

1. **Detección/consulta:** `checkForUpdates()` lee el descriptor de canal y el manifiesto firmados,
   valida reglas de canal/SemVer y devuelve un resumen; no descarga nada.
2. **Descarga y staging:** el usuario pulsa descargar; se crea `transaction.json` con
   `transactionId`, versiones, canal, hash del manifiesto, tamaño y hashes del artefacto; se
   escribe el artefacto en `chatsy-data/updates/staging/<tx>/download/` con `.part` reanudable,
   se verifica tamaño/SHA-256/SHA-512, se extrae a `staging/<tx>/extracted/`, se valida estructura,
   integridad interna, rutas y Authenticode, se detectan migraciones pendientes y se planifica
   espacio (fórmula: `artifact + extracted + rollback + backup + helper + 15%`). Fase `staged`.
3. **Preparación de instalación:** `installUpdate()` reverifica artefacto/árbol extraído/firma y
   espacio, copia el helper fuera del árbol y escribe fase `awaiting-restart`; el servicio lanza
   el helper en `will-quit` con `--wait-pid` y cierra la app.
4. **Aplicación (helper):**
   `awaiting-restart → backup-pending → backup-complete → swapping → awaiting-first-boot`.
   - Backup automático si `requiresDataBackup` (manifiesto o migración detectada): copia
     `profile/`, `home/`, `config/`, `credentials/`, `logs/` a
     `chatsy-data/backups/pre-update/<from>-to-<to>-<timestamp>/` con
     `backup-manifest.json` (`complete:true`, tamaño y SHA-256 por archivo) y lo verifica antes
     de continuar. Se excluyen `updates/`, `temp/`, `crashDumps/` y `backups/` (para evitar
     recursión); el vault se copia cifrado tal cual.
   - Swap mismo volumen: valida inventario antiguo contra `SHA256SUMS.txt` real, valida inventario
     nuevo, detecta colisiones con archivos desconocidos del usuario, mueve archivos antiguos a
     `rollback/<tx>/app/`, mueve los nuevos desde staging y verifica hash por archivo. Los
     renombres reintentan bloqueos transitorios de Windows; nunca sigue enlaces.
   - Lanza la nueva versión con `--chatsy-update-health-check=<tx>`; la nueva app escribe
     `chatsy-data/updates/health/<tx>.json` tras `bootstrap` + `registerIpc` (DB/migraciones y
     servicios ya inicializados). El helper confirma `committed` y elimina rollback/staging.
     Si la nueva versión sale con error o escribe salud `failed`, el helper ejecuta rollback
     automático y relanza la versión anterior. Si expira el timeout, deja
     `awaiting-first-boot` con error de timeout sin matar la app; el siguiente arranque/recovery
     reconcilia.
5. **Rollback:** `rolling-back → rolled-back` restaura el árbol anterior desde rollback, elimina
   únicamente archivos nuevos verificados por hash, restaura el backup de datos si existía
   (moviendo los datos actuales a `chatsy-data/recovery/<tx>-<timestamp>/` como copia de
   recuperación) y conserva el backup completo. Nunca borra datos del usuario ni sigue enlaces.
6. **Recuperación al arranque:** `runUpdaterPrebootGate` se ejecuta en `startApp()` antes de
   `runDataReset`, restauración, migraciones y servicios:
   - fases pre-swap (`downloading`, `staged`, `awaiting-restart`, `backup-*`) → helper `recover`
     marca `failed` sin tocar la app;
   - `swapping`/`rolling-back` o salud fallida/versión incorrecta → helper `recover` completa
     rollback y relanza;
   - `awaiting-first-boot` con versión nueva → continúa el arranque y confirma salud tras
     bootstrap; escritura de salud `ok` marca `committed` y limpia artefactos;
   - `recovery-required` o journal corrupto → bloqueo con aviso explícito (datos preservados).

Todas las rutas persistidas en el journal son relativas a la raíz portable
(`chatsy-data/updates/...`, `chatsy-data/backups/...`), nunca letras de unidad ni rutas
absolutas; mover la carpeta o cambiar la letra de unidad antes de aplicar conserva la transacción.

## 4. Seguridad, claves y limitaciones

- **Firma de manifiestos/descriptores:** Ed25519 con `node:crypto`; el archivo `.sig.json`
  contiene `schemaVersion`, `algorithm`, `keyId`, `file`, `sha256` y `signature` base64. Se
  verifica la firma sobre los bytes exactos recibidos y se rechaza cualquier `keyId` desconocido
  o revocado. **Claves de producción:** `PINNED_RELEASE_PUBLIC_KEYS` está vacío intencionalmente;
  el propietario debe generar/custodiar el par, publicar la clave pública y añadir el `keyId`/
  PEM al mapa antes de habilitar el actualizador. Las pruebas usan únicamente pares efímeros
  generados en memoria; no se commiteó ninguna clave privada.
- **Authenticode vs Ed25519:** son controles independientes. Authenticode autentica el PE de
  Windows; Ed25519 autentica descriptor y manifiesto. El ejecutable empaquetado sigue
  `NotSigned` (A-02 abierto); Stable permanece bloqueado hasta certificado real. El hook de firma
  está implementado pero no se invocó con secretos reales.
- **Feed público:** no hay URL de producción ni asset `release-history.json` publicado; la app
  usa el patrón HTTPS público de GitHub Releases y la URL base puede sustituirse solo en modo
  prueba. No se usan tokens de GitHub en la app ni en los usuarios.
- **Aislamiento de ejecución:** el helper se copia a `chatsy-data/updates/helper/` junto con una
  copia del ejecutable actual y se ejecuta como Node (`ELECTRON_RUN_AS_NODE=1`) tras la salida de
  la app; esto evita bloqueos del ejecutable que se reemplaza. El coste de la copia está incluido
  en el preflight de espacio.
- **Privacidad:** sin telemetría de actualizaciones; el único tráfico es HTTPS GET al feed con
  `User-Agent` de la app y `Cache-Control: no-store`; los logs del helper usan eventos y códigos,
  no URLs ni rutas absolutas.
- **Límites y pendientes:** validación física USB/SSD, cambio real de letra de unidad, segunda
  PC/VM limpia/Norton limpio, proveedores reales, Linux real (C-01) y revisión legal N-07 quedan
  pendientes. Linux TAR.GZ se implementó y probado con fixtures, pero **no se declara soporte
  Linux estable**. No se activó `CHATSY_APP_UPDATES_ENABLED` ni se tocaron workflows/archivos
  de NOVA.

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

- El respaldo automático excluye `backups/` para evitar copiar recursivamente su propio destino;
  conserva `profile`, `home`, `config`, `credentials` y `logs`, que contienen conversaciones,
  asistentes, configuración, vault, MCP, skills, bases de conocimiento y archivos de usuario.
- La detección de migraciones usa `better-sqlite3` en modo solo lectura sobre
  `profile/Data/cherrystudio.sqlite` y el `_journal.json` incluido en el árbol extraído; cualquier
  error de inspección falla de forma segura exigiendo respaldo (`pendingDataMigrations=true`).
- El preflight previo a descarga usa una estimación conservadora del árbol extraído (3× ZIP en
  Windows, 4× en Linux); tras descargar el ZIP se calcula el tamaño real del directorio central
  y se vuelve a planificar antes de extraer/aplicar.
- Los errores de validación del paquete extraído se reportan con el código específico
  (`HASH_MISMATCH`, `PACKAGE_INVALID`, `ARCHIVE_*`), sin exponer contenido de archivos.
- La UI usa el tema y componentes existentes de Ajustes; no se añadieron funciones ajenas al
  actualizador ni branding nuevo.
