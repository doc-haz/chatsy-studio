# CHATSY STUDIO — NATIVE UPDATER SPEC (MISSION 014)

**Responsable de infraestructura y contratos:** NOVA
**Implementación:** EXTRA (MISIÓN 014)
**Estado:** especificación de preparación; **Native Updater no está implementado ni habilitado en v0.2.2** (`CHATSY_APP_UPDATES_ENABLED = false`)
**Fecha:** 2026-12-20
**Documentos relacionados:** [MISSION_014_EXTRA.md](MISSION_014_EXTRA.md), [../DISTRIBUTION.md](../DISTRIBUTION.md), [../release/update-manifest.schema.json](../release/update-manifest.schema.json), [UPSTREAM_AUDIT_001.md](UPSTREAM_AUDIT_001.md), [SECURITY.md](SECURITY.md), [PORTABLE_ARCHITECTURE.md](PORTABLE_ARCHITECTURE.md)

---

## 1. Objetivo y límites

Implementar un actualizador nativo para las distribuciones portables de CHATSY STUDIO que:

- funcione en Windows x64 y Linux x64 (distribución portable TAR.GZ en Linux; se detalla en §10);
- se distribuya por **GitHub Releases** u otro canal HTTPS público aprobado, sin entregar tokens ni credenciales del repositorio privado a los usuarios;
- verifique criptográficamente autenticidad e integridad antes de ejecutar o instalar nada;
- preserve siempre `chatsy-data/` y funcione desde SSD o USB, independientemente de la letra de unidad;
- aplique actualizaciones transaccionales con respaldo previo a migraciones de datos, recuperación ante interrupciones y rollback;
- soporte canales **Stable**, **Beta**, **Dev** con reglas deterministas de selección;
- mantenga **ALWAYS PORTABLE**: sin instalador, sin Registro de Windows, sin permisos de administrador, sin servicios del sistema y sin auto-instalación al salir.

**Fuera de alcance de MISSION 014:** activar `CHATSY_APP_UPDATES_ENABLED` en producción, publicar releases, generar o custodiar certificados/llaves reales, cambiar la visibilidad del repositorio, implementar Profile Manager o cambios funcionales ajenos al actualizador. La activación y publicación requieren autorización del propietario.

### 1.1 Estado actual que NO debe romperse

- `src/shared/utils/constants.ts`: `CHATSY_APP_UPDATES_ENABLED = false`, `CHATSY_TELEMETRY_ENABLED = false`, `CHATSY_VERSION = '0.2.2'`.
- `src/main/services/AppUpdaterService.ts`: compuerta maestra, `autoUpdater.autoInstallOnAppQuit = false`, exclusión de comprobaciones automáticas en modo portable (`this.isPortable()`), `autoDownload` apagado y `RELEASE_HISTORY_URL = 'https://updates.chatsy.invalid/release-history.json'` (placeholder inválido que debe resolverse o quedar deshabilitado antes de habilitar).
- `scripts/chatsy/build-portable-zip.mjs` exige hoy SemVer estable `/^\d+\.\d+\.\d+$/` y produce `CHATSY-STUDIO-<version>-win-x64-portable.zip`, `SHA256SUMS-<version>.txt`, `SHA512SUMS-<version>.txt` y `SHA256SUMS.txt` interno.
- `chatsy-portable.json` y `chatsy-data/` son la base del modo portable; el layout y las rutas relativas están descritos en [PORTABLE_ARCHITECTURE.md](PORTABLE_ARCHITECTURE.md).

El actualizador nativo debe ser un servicio nuevo/adaptado detrás de la compuerta `CHATSY_APP_UPDATES_ENABLED`, sin reutilizar el flujo NSIS de `electron-updater` para la carpeta portable ni reactivar descargas/instalaciones automáticas.

---

## 2. SemVer, etiquetas, artefactos y canales

### 2.1 Resolución documental de la limitación SemVer

El script `scripts/chatsy/build-portable-zip.mjs` solo acepta versiones estables (`X.Y.Z`). Para habilitar Beta/Dev sin romper nombres de artefactos ni tags:

- Formato de versión permitido en `package.json` y resto de fuentes:
  - Stable: `MAJOR.MINOR.PATCH` (`^\d+\.\d+\.\d+$`).
  - Pre-release: `MAJOR.MINOR.PATCH-(beta|rc|dev).N` (`^\d+\.\d+\.\d+-(beta|rc|dev)\.[0-9]+$`), con `N` entero sin ceros a la izquierda.
  - Se **prohíbe** build metadata `+...` en versiones publicadas y tags (para evitar ambigüedad de nombres de asset).
- Tag Git publicado: `v` + versión exacta (`v0.2.2`, `v0.3.0-beta.1`, `v0.3.0-rc.2`, `v0.3.0-dev.4`). `package.json.version` debe ser idéntico al tag sin `v`. No se reutiliza jamás un tag.
- Canales y versiones:
  - `stable`: versión sin sufijo; `GitHub Release` no prerelease; solo manifiestos `channel: "stable"`.
  - `beta`: versión `-beta.N` o `-rc.N`; release marcada prerelease; manifiesto `channel: "beta"`. `rc` pertenece a Beta (no hay canal RC separado en v1).
  - `dev`: versión `-dev.N`; release marcada prerelease o artefacto interno; manifiesto `channel: "dev"`. Los builds Dev no se distribuyen al público general sin aprobación.
- El script de empaquetado portable debe aceptar el patrón SemVer anterior y generar:
  - `CHATSY-STUDIO-<version>-win-x64-portable.zip`
  - Linux normalizado: `CHATSY-STUDIO-<version>-linux-x64.{tar.gz,AppImage,deb,rpm}` (TAR.GZ es el formato actualizable portable en v1; AppImage/deb/rpm quedan como artefactos de distribución sujetos a decisión del propietario y validación C-01).
- Todos los puntos de verificación de versión deben comparar `package.json`, `CHATSY_VERSION`, `product-manifest.json`, `release-history.json`, `electron-builder.yml` y `docs/chatsy/IDENTITY.md`; el workflow `chatsy-release.yml` ya cuenta con un preflight inline que debe actualizarse/validarse cuando EXTRA modifique `build-portable-zip.mjs`. Se recomienda un script permanente `chatsy:version:check` (propuesta; no existe hoy).
- Comparación: SemVer 2.0.0 estándar; un pre-release es menor que su versión estable; `beta.N < rc.N < stable`; `dev` es canal interno. Se ignoran build metadata si existieran en datos remotos, pero se rechaza el manifiesto si no cumple el patrón.

### 2.2 Artefactos y manifiestos

- Cada release debe publicar:
  - artefacto(s) de aplicación verificables (`portable-zip` Windows, `tar.gz` Linux portable);
  - `SHA256SUMS-<version>.txt` y `SHA512SUMS-<version>.txt` externos;
  - `chatsy-update-manifest-<version>.json` firmado de forma desacoplada (`chatsy-update-manifest-<version>.json.sig.json`);
  - el archivo de checksums externo también puede firmarse con el mismo mecanismo si el propietario lo decide (opcional; el manifiesto firmado ya cubre hashes de assets).
- El manifiesto debe cumplir [../release/update-manifest.schema.json](../release/update-manifest.schema.json) (`schemaVersion: 1`). Campos principales:
  - `schemaVersion`, `product`, `channel`, `version`, `releasedAt`, `requiresDataBackup`, `notesUrl?`, `minimumVersion?`, `assets[]`.
  - `assets[]`: `platform`, `arch`, `kind`, `name`, `url` (**HTTPS obligatorio**), `size`, `sha256`, `sha512`, `signature` (`authenticode`/`none`, `status`).
- La URL pública de cada asset debe ser HTTPS y accesible sin credenciales del repositorio. Para GitHub Releases en repositorio público: `https://github.com/<owner>/<repo>/releases/download/<tag>/<asset>`; si el repo permanece privado, se publica en un repositorio/canal público de distribución aprobado (ver [../DISTRIBUTION.md](../DISTRIBUTION.md)). **La aplicación nunca recibe ni usa el token del repositorio privado.**
- Descubrimiento por canal (contrato `ChannelDescriptor`, esquema v1):
  - Archivo `chatsy-channel-<channel>.json` + `chatsy-channel-<channel>.json.sig.json` en una URL pública HTTPS fija del canal.
  - Campos: `schemaVersion: 1`, `product: "CHATSY STUDIO"`, `channel`, `latestVersion`, `releaseTag`, `manifestFile`, `manifestUrl` (HTTPS), `manifestSignatureUrl` (HTTPS), `publishedAt`, `minimumUpdaterVersion?`.
  - Firmado con la misma llave Ed25519 del manifiesto y verificado antes de leer `manifestUrl`. El manifiesto también se verifica de forma independiente.
  - La publicación/actualización del descriptor de canal es una operación explícita del propietario/workflow de distribución pública; no se hace en cada push ni automáticamente al crear un Draft.
- No usar la API de GitHub con token desde la app. Si se usa `releases/latest/download/...` como atajo para Stable, debe verificarse igualmente la firma del descriptor/manifiesto; para Beta/Dev se usa el descriptor de canal. La app no debe depender de límites de tasa de la API de GitHub.

---

## 3. Requisitos criptográficos y de firma

### 3.1 Firma del manifiesto y del descriptor de canal (obligatoria)

- Algoritmo: **Ed25519** mediante `node:crypto` (sin dependencias nativas nuevas).
- Bytes firmados: los bytes UTF-8 exactos del archivo JSON correspondiente (sin re-serializar; la verificación usa el buffer recibido).
- Archivo desacoplado `*.sig.json`:
  ```json
  {
    "schemaVersion": 1,
    "algorithm": "ed25519",
    "keyId": "chatsy-<año>-primary",
    "file": "chatsy-update-manifest-<version>.json",
    "sha256": "<sha256 hex del archivo firmado>",
    "signature": "<base64 de la firma Ed25519>"
  }
  ```
- **Llave pública:** se fija en el código de la app (mapa `keyId → SPKI PEM`) y se publica en el repositorio en `docs/release/chatsy-release-public-key.pem` (pendiente de provisión del propietario; no existe todavía una llave real). La app debe rechazar cualquier `keyId` desconocido o revocado.
- **Llave privada:** solo en el environment protegido `chatsy-release` de GitHub Actions como secreto `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` (PEM PKCS#8 codificado en base64); nunca en el repositorio, artefactos, logs ni app. El workflow la decodifica en memoria con Node, firma y no la escribe a disco.
- Firma obligatoria para **todos** los canales que habiliten el actualizador (Stable/Beta/Dev). Un manifiesto sin firma válida se rechaza siempre.
- Rotación: `keyId` nuevo + llave pública añadida a la app; conservar llaves antiguas mientras existan manifiestos/rollbacks referenciables; lista de revocación explícita. Rotación documentada y aprobada por el propietario.

### 3.2 Windows Authenticode (A-02 — pendiente de provisión del propietario)

- **Estado:** v0.2.2 se distribuye `NotSigned` (A-02 abierto). Stable no puede habilitarse hasta que exista un certificado de code signing válido y el workflow/app verifiquen la firma.
- Contrato de secretos (nombres CHATSY, nunca los heredados `CHERRY_CERT_*`):
  - Modo PFX recomendado para el arranque: `CHATSY_WIN_CERT_PFX_BASE64`, `CHATSY_WIN_CERT_PASSWORD`.
  - Modo HSM/OV opcional: `CHATSY_WIN_CERT_PATH`, `CHATSY_WIN_CERT_KEY`, `CHATSY_WIN_CERT_CSP` (requiere runner con acceso al contenedor/HSM aprobado).
- El hook actual `scripts/packaging/win-sign.js` espera variables heredadas de Cherry (`WIN_SIGN`, `CHERRY_CERT_PATH/KEY/CSP`) y no soporta PFX con contraseña. **EXTRA debe implementar la integración con los nombres CHATSY y el modo elegido por el propietario** antes de cerrar A-02; el workflow `chatsy-release.yml` solo debe invocar el hook cuando `vars.CHATSY_SIGNING_ENABLED == 'true'` y los secretos existan en el environment protegido.
- Verificación tras compilar: `Get-AuthenticodeSignature` sobre `CHATSY STUDIO.exe` (y binarios `.node`/`.exe` que el hook firme) debe devolver `Valid`. Un estado `NotSigned`, `HashMismatch`, `NotTrusted` o `UnknownError` bloquea Stable y debe quedar marcado explícitamente en Beta/Dev si el propietario autoriza publicar artefactos sin firma.
- La app, antes de instalar un artefacto Windows, debe verificar Authenticode del ejecutable descargado/extraído; para Stable exige `Valid`. Si falla o está sin firmar en Stable, aborta sin tocar la instalación actual.
- Nunca pedir al usuario desactivar antivirus ni aceptar certificados desconocidos; documentar Norton/FPs según `NORTON_DETECTIONS.md`.

### 3.3 Matriz de firma por canal

| Requisito | Stable | Beta | Dev |
|---|---|---|---|
| Firma Ed25519 de manifiesto/descriptor | Obligatoria (`keyId` producción) | Obligatoria (`keyId` producción) | Obligatoria (llave de producción o `dev` fijada; sin llave efímera en builds públicos) |
| Authenticode Windows en artefacto | **Obligatorio `Valid`** | Requerido si `CHATSY_SIGNING_ENABLED`; si no, etiqueta `UNSIGNED` explícita y aprobación del propietario | Opcional interno; nunca publicado como Stable |
| SHA-256 + SHA-512 del asset en manifiesto | Obligatorios | Obligatorios | Obligatorios |
| Firma de checksums externos | Opcional/recomendada | Opcional | Opcional |
| Linux (TAR.GZ portable) | Integridad por manifiesto firmado + SHA; firma de paquete Linux pendiente de decisión | Igual | Igual |

---

## 4. Contrato de actualización y estados

### 4.1 Flujo de usuario

1. El usuario abre “Buscar actualizaciones” (manual) o, solo si lo activó explícitamente en preferencias y no está en modo portable por defecto, se ejecuta una comprobación programada con opt-in. En portable/USB el valor por defecto es **no hacer comprobaciones automáticas** (mantener el comportamiento actual de `AppUpdaterService.onAllReady`, ampliándolo solo con consentimiento explícito guardado).
2. La app verifica el descriptor de canal (HTTPS, firma Ed25519, canal coincidente), luego el manifiesto de versión (HTTPS, firma, `product`, `channel`, SemVer > versión actual, `minimumVersion` si aplica) y muestra versión, notas, tamaño, canal y estado de firma antes de descargar.
3. Si el usuario acepta descargar, se guarda el artefacto en staging temporal; se verifica tamaño, SHA-256, SHA-512 y (Windows) Authenticode; se extrae a un directorio de staging aislado con protección de path traversal/symlinks; se valida la estructura mínima esperada (`CHATSY STUDIO.exe`/`chatsy-portable.json`/`resources/...` en Windows; ejecutable/recursos en Linux + `SHA256SUMS.txt` interno) y la integridad de los archivos extraídos.
4. La app calcula espacio libre necesario (ver §7) y prepara la transacción. Solo entonces presenta la acción explícita **“Instalar actualización y reiniciar”**. Nunca instala silenciosamente ni al salir (`autoInstallOnAppQuit = false`).
5. Al aceptar, la app cierra ventanas/DB de forma ordenada, libera el lock y lanza el **helper de actualización** desde una copia fuera del árbol de la app; el helper realiza el swap y arranque con health check. Si la primera ejecución de la nueva versión es sana, la transacción se confirma; si falla/crashea/timeout, se hace rollback automático.
6. La app no debe descargar ni ejecutar código del actualizador desde el árbol que se va a reemplazar durante el swap; el helper se copia a `chatsy-data/updates/helper/` o reside en un binario/script auxiliar independiente y verificado.

### 4.2 Estructura de estados (`transaction.json`)

Estados mínimos, persistidos de forma atómica (write temp + fsync + rename) en `chatsy-data/updates/transaction.json`:

`idle` → `downloading` → `staged` → `backup-pending` → `backup-complete` → `awaiting-restart` → `swapping` → `awaiting-first-boot` → `committed`

Estados de error/recuperación: `failed` (sin cambios aplicados), `rolling-back`, `rolled-back`, `recovery-required`. Cada transición debe ser **idempotente** y registrar `transactionId`, `fromVersion`, `toVersion`, `channel`, `startedAt`, `updatedAt`, `phase`, hashes de manifiesto/artefacto, rutas **relativas** (nunca letras de unidad ni rutas absolutas persistidas), y flags (`dataBackupPath?`, `requiresDataBackup`, `migrationStarted`).

### 4.3 Instalación transaccional y archivos obsoletos

- El swap se hace **en el mismo volumen** que la carpeta portable:
  1. El helper adquiere lock exclusivo (`chatsy-data/updates/updater.lock`) y confirma que no hay otra instancia/proceso de la app usando el árbol.
  2. Registra inventario de archivos app-owned actuales (excluyendo `chatsy-data/` y archivos desconocidos del usuario) y mueve/renombra el árbol actual a `chatsy-data/updates/rollback/<fromVersion>/app/` (renombres atómicos por archivo/directorio dentro del volumen; en Windows, tras el cierre completo del proceso).
  3. Mueve los archivos de la nueva app desde `chatsy-data/updates/staging/<toVersion>/extracted/` a la raíz portable, preservando `chatsy-data/` y sin sobrescribir archivos desconocidos fuera del inventario. En caso de colisión con archivo desconocido, abortar y hacer rollback (no destruir datos del usuario).
  4. `fsync`/flush de archivos y directorios; escribe estado `awaiting-first-boot`; lanza la nueva versión con marca de transacción (`--chatsy-update-health-check=<id>` o variable de entorno equivalente, sin credenciales).
- **Limpieza controlada de obsoletos:** solo se eliminan (o mueven a cuarentena durante commit) archivos que estaban en el inventario de la versión anterior y ya no existen en la nueva; nunca se borra `chatsy-data/`, ni archivos creados por el usuario, ni rutas symlink/reparse point, ni se sigue un enlace fuera de la raíz. Los directorios vacíos obsoletos se eliminan solo dentro del árbol de app.
- La confirmación de commit ocurre únicamente tras el health check de la nueva versión; hasta entonces el árbol anterior permanece recuperable en rollback.

---

## 5. Respaldo automático, migraciones y rollback

- **Backup automático antes de migraciones de datos:** si el manifiesto declara `requiresDataBackup: true` **o** la nueva versión detecta migraciones pendientes de SQLite/esquema, la app debe crear un respaldo completo de datos de usuario **antes** de abrir/migrar la base:
  - destino: `chatsy-data/backups/pre-update/<fromVersion>-to-<toVersion>-<UTC-timestamp>/`;
  - incluye `profile/`, `home/`, `config/`, `credentials/` (almacén cifrado tal cual), `logs/` u otros datos de usuario; excluye `updates/`, temporales y `crashDumps/` para evitar recursión;
  - escribe `backup-manifest.json` con inventario relativo, tamaños y SHA-256 (o SHA-512) de cada archivo y marca `complete` al final; verifica el backup antes de continuar;
  - si no hay espacio suficiente o el backup falla, **aborta la actualización antes de migrar** y hace rollback del swap de app; nunca continúa con datos sin respaldo.
- Si el backup pertenece a una migración que falla o la nueva versión no alcanza health check: antes de restaurar, mover los datos actuales a `chatsy-data/recovery/<timestamp>/` (no borrar cambios del usuario), restaurar el backup verificado y registrar el resultado en la transacción y en logs.
- **Health check de la nueva versión:** al arrancar con marca de transacción, la nueva app debe completar inicialización mínima (cargar prerequisitos/rutas portables, abrir DB tras backup/migración, registrar servicios críticos, verificar que `chatsy-data/` sigue en su lugar) y escribir `chatsy-data/updates/health/<transactionId>.json` con versión, resultado y timestamp. El helper espera ese marcador o la salida del proceso con timeout (p. ej. 120 s; valor definitivo a criterio de EXTRA) y confirma `committed` o inicia rollback. Si la app queda abierta pero sin health a tiempo, el helper no debe matar datos; debe coordinarse con recuperación en siguiente arranque.
- **Rollback:**
  - Automático si la nueva versión no alcanza health check, falla el arranque o el swap se interrumpe.
  - Restaura el árbol de app anterior desde rollback y, si hubo migración iniciada, restaura el backup de datos de forma transaccional conservando copia de recuperación de los datos nuevos.
  - No se ofrece downgrade automático fuera de una transacción fallida; un downgrade manual/excepcional requiere confirmación explícita, verificación de firma/fechas y advertencia de compatibilidad de datos. Nunca actualizar a una versión menor por un descriptor malicioso o canal incorrecto.
- **Recuperación ante interrupciones:** al arrancar (o en el helper), si existe una transacción en `swapping`, `awaiting-first-boot`, `rolling-back` o `backup-pending`, ejecutar un reconciliador idempotente que inspeccione el estado real de raíz/rollback/staging y repare o complete rollback. Si la ambigüedad es irrecuperable, preservar datos y backup, bloquear instalación nueva y ofrecer instrucciones/recuperación manual; nunca dejar una app parcialmente mezclada sin aviso.

---

## 6. Seguridad de actualización y distribución sin secretos

- La app solo descarga por HTTPS desde URLs allowlisted/configuradas en el canal público; rechaza HTTP, `file:`, rutas locales no autorizadas y esquemas desconocidos. Valida redirecciones (solo HTTPS, límite de redirecciones) y tamaño máximo antes de escribir.
- Orden de verificación obligatorio antes de extraer/ejecutar: firma del descriptor → firma del manifiesto → versión/canal/SemVer → nombre/tamaño/hashes del asset → descarga en staging → re-verificación de hashes → extracción segura (sin `..`, sin rutas absolutas, sin symlinks/hardlinks que escapen, límites de tamaño/entradas) → verificación estructural/integridad → verificación Authenticode (Windows) → swap.
- **Cero tokens privados en la app o en los usuarios:** no incluir PAT, tokens de GitHub. El usuario descarga assets públicos del release/canal público. El repositorio privado solo construye con `GITHUB_TOKEN` dentro de Actions; si se requiere un repo público de distribución, el workflow usa un secreto de environment protegido únicamente para publicar copias aprobadas (ver [../DISTRIBUTION.md](../DISTRIBUTION.md)).
- No incluir credenciales, certificados ni llaves privadas en el ZIP, `chatsy-data/`, logs o artefactos. No loguear URLs con tokens ni contenido de manifiestos no sanitizado.
- La actualización no debe ejecutar código descargado antes de verificar firma/hash ni modificar Registro, servicios, tareas programadas, asociaciones del sistema o ubicaciones fuera de la carpeta portable. No requiere elevación (UAC/admin).
- Proteger archivos de staging/transacción con permisos de usuario; evitar TOCTOU entre verificación y swap; lock exclusivo; comparar rutas canónicas; rechazar reparse points/symlinks en el árbol app-owned; no seguir enlaces al borrar.
- **Privacidad:** sin telemetría de actualizaciones; las consultas al canal no envían identificadores de usuario, credenciales ni datos de conversaciones. Si se añade un User-Agent/versión de app, documentarlo y mantenerlo mínimo. Mantener `CHATSY_TELEMETRY_ENABLED = false`.

---

## 7. SSD, USB e independencia de la letra de unidad

- Rutas persistentes **relativas** a la raíz portable resuelta en tiempo de ejecución (`process.execPath`/`__dirname`/env portable). Nunca guardar `C:\...`, `/media/...` ni letras de unidad en `transaction.json`, manifiestos, logs de transacción o preferencias del updater.
- Si el usuario cambia letra de unidad, mueve la carpeta o la USB entre PCs antes de aplicar una transacción, el helper debe localizar la raíz a partir de su propia ubicación/argumento relativo actual; si la transacción quedó en estado intermedio en el volumen, debe reconciliar usando rutas relativas y hashes, no rutas antiguas.
- Preflight de volumen antes de staging/swap:
  - mismo volumen para staging, rollback, backup y raíz (evitar copias entre volúmenes que rompan atomicidad);
  - espacio libre suficiente: tamaño del ZIP/TAR + árbol extraído nuevo + rollback del árbol anterior + backup de datos si aplica + margen de seguridad (p. ej. 15%; EXTRA define fórmula exacta y la prueba);
  - capacidad de renombrado atómico, escritura de archivos temporales, `fsync`/flush y nombres Unicode (espacios, Ñ, rutas largas Windows >260 si el manifiesto/instalador original los soporta);
  - sistemas de archivos sin permisos POSIX/symlinks (FAT32/exFAT en USB): manejar límites de tamaño de archivo, rechazar si la extracción/rename no es fiable, preservar case-insensitivity Windows; en Linux preservar bits de ejecución del tar.
- Si la USB se retira o el volumen pasa a solo lectura durante staging/swap: abortar en un estado sin cambios (`failed`) o, si el swap ya inició, recuperar al reconectar usando journal/rollback/backup en el mismo volumen; explicar al usuario y no borrar `chatsy-data/`. Detectar pérdida de volumen antes de confirmar commit.
- SSD: sin requisitos especiales; rendimiento y fsync normales; validar también en SSD externo/letra distinta. No usar `%TEMP%`/`/tmp` del sistema para staging de actualización.
- Windows: resolver bloqueos de ejecutables/DLL con helper fuera del árbol; cerrar la app y esperar salida; reintentos cortos ante antivirus/indexador; no usar `MoveFileEx` con reinicio del sistema ni registro.

---

## 8. Canales Stable / Beta / Dev y selección de versión

- El canal seleccionado por el usuario (preferencia local, por defecto `stable`) determina qué descriptor de canal se consulta y se valida; el campo `channel` del descriptor/manifiesto debe coincidir exactamente con el canal solicitado.
- Reglas:
  - `stable`: solo versiones estables `X.Y.Z`; nunca instala pre-releases; una versión menor/igual no se instala; solo aplica si `semver.gt(candidate, current)`.
  - `beta`: acepta `beta` y `rc` (pre-release) según SemVer y solo versiones mayores que la actual; puede degradar conceptualmente de un estable a un RC de la **misma** versión solo si `semver.gt` no aplica? Si la versión actual es `0.2.2` y el canal Beta ofrece `0.2.3-beta.1`, es mayor; si ofrece `0.2.2-rc.1`, SemVer es menor y no se ofrece como actualización automática. Cambiar de Stable a Beta no instala automáticamente una versión menor; se informa.
  - `dev`: versiones `-dev.N` y cualquier versión mayor en ese canal; builds internos; no se publica automáticamente.
- Cambio de canal: acción explícita del usuario con confirmación; se borra/ignora staging de otro canal (verificar firma/canal); no cambia datos; se conserva preferencia. La UI debe mostrar claramente canal, versión, fecha, tamaño y estado de firma.
- La app debe comprobar que `latestVersion` del descriptor y `version` del manifiesto coinciden (o que el descriptor apunta a un manifiesto `manifestUrl` cuyo `version` es la última del canal); si hay discrepancia, rechazar y reportar error de feed.

---

## 9. Windows y Linux: detalles de implementación

### 9.1 Windows x64 portable

- Helper separado (binario/script empaquetado fuera del árbol que se reemplaza; puede ser un ejecutable auxiliar propio de CHATSY o runtime copiado a `chatsy-data/updates/helper/` con verificación de origen) para evitar bloqueos de `CHATSY STUDIO.exe`/DLL/`.node`.
- Verificación Authenticode de `CHATSY STUDIO.exe` y binarios firmados antes de ejecutar; manejo de rutas largas y case-insensitive; rechazo de junctions/reparse points; `MoveFile`/`FlushFileBuffers`; liberar handles de logs/DB antes de salir.
- `chatsy-data/` permanece en la raíz portable; no tocar `%APPDATA%` ni Registro; no instalar servicios/autoarranque; no requerir administrador.
- Actualización desde un ZIP extraído a USB/SSD; soportar espacios, Ñ, Unicode y letra de unidad cambiada; conflicto con antivirus/Norton debe reportarse como error de entorno recuperable, nunca pidiendo desactivar AV.

### 9.2 Linux x64

- **Estado:** Linux x64 sigue pendiente de validación (C-01). El actualizador Linux no puede declararse estable hasta cerrar C-01 en hardware real (verificar SSD/USB y X11/Wayland).
- Distribución actualizable v1: layout portable extraído de `TAR.GZ` (misma raíz con `chatsy-data/`); AppImage/deb/rpm pueden publicarse como artefactos de distribución, pero su actualización queda delegada al gestor de paquetes o a un flujo específico aprobado; no simular autoactualización de AppImage/deb/rpm en v1 sin diseño y validación adicionales.
- Preservar permisos de ejecución y bits del tar al extraer; rechazar rutas absolutas/`..`/symlinks fuera de raíz; manejar case-sensitive; verificar ejecutable/recursos; usar helper fuera del árbol o reemplazo atómico por renombres (Linux permite renombrar mientras el proceso antiguo sigue abierto, pero el helper mantiene el mismo protocolo de transacción/rollback).
- `chatsy-data/` en la raíz portable; `.desktop`, iconos y asociación `chatsy://` no deben quedar rotos por la actualización; si el layout los incluye, reemplazarlos como app-owned.
- Canales y firma: manifiesto Ed25519 + SHA-256/512 obligatorios; Authenticode no aplica; decisión de firma de paquetes Linux (GPG/DEB/RPM) pendiente del propietario y debe documentarse antes de Stable.

---

## 10. Interfaces y archivos que EXTRA debe tocar (MISSION 014)

> NOVA define contratos; EXTRA implementa. No modificar funcionalidad ajena al updater.

- **Scripts/empaquetado:**
  - `scripts/chatsy/build-portable-zip.mjs`: aceptar SemVer pre-release `-(beta|rc|dev).N`, nombres coherentes, validación de versión y checksums; no alterar formato del ZIP ni artefactos históricos.
  - `scripts/chatsy/check-chatsy-artifacts.mjs`: validar layout actualizado si cambia algo; añadir verificación de manifiesto/estructura si aplica.
  - `scripts/packaging/win-sign.js` (o hook nuevo): leer únicamente variables CHATSY (`CHATSY_WIN_CERT_*`) y soportar el modo aprobado (PFX/HSM) sin loguear secretos; nunca usar credenciales CherryHQ.
  - Opcional recomendado: `scripts/chatsy/check-version-consistency.mjs` / `pnpm chatsy:version:check` para el preflight del workflow.
- **Lógica main:**
  - nuevo servicio/gestor de actualización portable (p. ej. `src/main/services/PortableUpdateService.ts` y módulo de transacción) o adaptación controlada de `AppUpdaterService.ts`; mantener `CHATSY_APP_UPDATES_ENABLED=false` como compuerta maestra hasta autorización y `autoInstallOnAppQuit=false`.
  - reconciliación de arranque temprana antes de abrir DB/servicios que puedan migrar (`src/main/core/preboot` o punto equivalente), usando rutas relativas de `src/main/core/paths/constants.ts` (`CHATSY_PORTABLE`/`chatsy-portable.json`).
  - helper de swap/health/rollback (proceso separado; entrada de build/empaquetado) y protocolo de marcador de health.
  - verificación criptográfica con `node:crypto` Ed25519 y Authenticode Windows (PowerShell/WinVerifyTrust o utilidad sin elevar); parser de manifiesto estricto con JSON Schema/Zod.
  - integración de canales/preferencias y consentimiento; estado/eventos IPC y UI de actualización en main/renderer (sin exponer tokens).
  - resolver/deshabilitar `RELEASE_HISTORY_URL` placeholder y cualquier ruta de `electron-updater` NSIS que no aplique a portable; no permitir descargas automáticas.
- **Pruebas:**
  - unitarias de SemVer/canales, verificación de firma/manifiesto, hashes, path traversal, plan de espacio, journal/reconciliación, inventario/limpieza, backup/restore, nombre Unicode/letra de unidad simulada.
  - integración con sistema de archivos temporal (staging/rollback/health/rollback/interrupción con failpoints), Windows y Linux (contenedor/CI Linux; Linux real solo tras C-01).
  - E2E/verificación manual en copia USB/SSD, cambio de letra de unidad, cierre forzado en cada fase, backup antes de migración, rollback, actualización desde v0.2.2 a versión de prueba con `chatsy-data` intacto.
- **Documentación:** actualizar `README.md`/`README.es.md`, `docs/DISTRIBUTION.md`, `docs/chatsy/PORTABLE_UPDATE_GUIDE.md`, `docs/chatsy/PORTABLE_ARCHITECTURE.md`, `docs/chatsy/REPOSITORY_REVAMP_NOVA.md`/informe de implementación de EXTRA; no editar informes históricos de validación.

---

## 11. Criterios de aceptación (resumen verificable)

1. **SemVer/canales:** `build-portable-zip` acepta `X.Y.Z`, `-beta.N`, `-rc.N`, `-dev.N`; los artefactos se nombran correctamente; el preflight de release valida todas las fuentes de versión; tags/versiones inválidos fallan.
2. **Integridad:** un manifiesto con firma inválida/ausente, `keyId` desconocido, hash erróneo, tamaño incorrecto, URL HTTP, canal distinto o versión no superior se rechaza **antes** de extraer/escribir en raíz; pruebas con vectores sintéticos.
3. **Firma:** Ed25519 verificado en app y workflow; Authenticode `Valid` obligatorio en Stable; binario sin firmar no se instala en Stable; pruebas con certificado de prueba/entorno controlado.
4. **Sin tokens privados:** un usuario sin credenciales descarga/verifica un release público desde GitHub Releases/canal aprobado; no hay tokens en ZIP, app, logs ni configuración; la URL pública es la única entrada de red.
5. **Transacción:** actualización completa deja app nueva y `chatsy-data/` preservado byte a byte cuando no hay migración; los archivos obsoletos del árbol anterior se eliminan solo según inventario y los archivos desconocidos no se tocan.
6. **Backup/migración:** cuando `requiresDataBackup=true` o hay migraciones, se crea backup verificado antes de tocar datos; si el backup falla no se migra; un fallo de migración/health restaura app y datos (conservando copia de recuperación de datos nuevos).
7. **Interrupciones/rollback:** matar el proceso/failpoint en cada transición (`staged`, `backup`, `swapping`, `awaiting-first-boot`, `rolling-back`) deja un estado recuperable; al reiniciar se completa rollback o commit idempotente; nunca queda app mezclada sin aviso.
8. **SSD/USB/letra:** probar en carpeta local SSD, SSD/USB con letra distinta y cambio de letra/renombrado de raíz; sin rutas absolutas persistidas; espacio insuficiente/volumen solo lectura/USB desconectada abortan o recuperan sin perder datos; `fsync` y staging en el mismo volumen.
9. **Windows/Linux:** helper resuelve bloqueos Windows sin admin/Registro/servicios; Linux TAR.GZ portable preserva permisos y layout; no se afirma Linux estable hasta C-01 y evidencia real.
10. **Canales/consentimiento:** por defecto no hay comprobaciones programadas en portable; opt-in explícito; `autoInstallOnAppQuit=false`; cambiar canal requiere confirmación; Stable no acepta pre-release; Beta/Dev no se publican automáticamente; UI muestra versión/canal/firma/notas.
11. **Privacidad y regresión:** sin telemetría ni envío de datos de usuario; pruebas existentes de `AppUpdaterService`/portable siguen pasando; `chatsy-portable.json` y `chatsy-data/` no se rompen; `RELEASE_HISTORY_URL` placeholders no se usan.

---

## 12. Prerrequisitos y bloqueadores para habilitar (owner / EXTRA)

- **A-02:** certificado Authenticode o HSM aprobado, provisión de secretos en environment `chatsy-release`, implementación de hook con nombres CHATSY y verificación `Valid`; sin esto **Stable bloqueado**.
- **Llave Ed25519:** el propietario genera/custodia el par; publica la llave pública en `docs/release/chatsy-release-public-key.pem` y proporciona `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` al environment protegido; registrar `keyId`.
- **Canal público:** decidir si el repo será público o si se publica en un repo/canal público de releases aprobado; configurar URL base de canal/descargas y flujo de publicación controlada (sin exponer tokens).
- **SemVer:** cambiar `build-portable-zip.mjs`/preflight/version checks y validar artefactos beta/dev; el workflow `chatsy-release.yml` actual bloquea tags pre-release mientras el script siga siendo solo estable.
- **Linux C-01:** validación real en Ubuntu x64/ROG Ally X y decisión de firma Linux antes de prometer updater Linux estable.
- **Validación de campo:** USB/SSD físicos, cambio de letra, otra PC/VM limpia, backup/migración/rollback y Norton; sin declarar completado lo no probado.
- **Gobernanza:** ninguna activación/publicación se realiza en esta misión; `CHATSY_APP_UPDATES_ENABLED` permanece `false` hasta autorización expresa del propietario y cierre de controles.
