# CHATSY STUDIO — NATIVE UPDATER SPEC (MISSION 014)

**Responsable de infraestructura y contratos:** NOVA
**Implementación:** EXTRA (MISIÓN 014)
**Estado:** especificación técnica actualizada tras DIESEL (v0.2.3/v0.2.4); **Native Updater no está implementado ni habilitado en v0.2.4** (`CHATSY_APP_UPDATES_ENABLED = false`). La autorización DIESEL para iniciar ingeniería es solo detrás de feature flag; no autoriza activación, publicación, push ni generación de llaves/certificados de producción.
**Fecha de actualización:** 2026-12-20 (MISIÓN 013-C; base v0.2.4 `223be73508`).
**Documentos relacionados:** [MISSION_014_EXTRA.md](MISSION_014_EXTRA.md), [SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md), [../DISTRIBUTION.md](../DISTRIBUTION.md), [../release/update-manifest.schema.json](../release/update-manifest.schema.json), [UPSTREAM_AUDIT_001.md](UPSTREAM_AUDIT_001.md), [SECURITY.md](SECURITY.md), [PORTABLE_ARCHITECTURE.md](PORTABLE_ARCHITECTURE.md), [DIESEL_FINDINGS_RESOLUTION.md](DIESEL_FINDINGS_RESOLUTION.md)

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

- `src/shared/utils/constants.ts`: `CHATSY_APP_UPDATES_ENABLED = false`, `CHATSY_TELEMETRY_ENABLED = false`, `CHATSY_VERSION = '0.2.4'` (base actual; v0.2.2/v0.2.3 son hitos históricos).
- `src/main/services/AppUpdaterService.ts`: compuerta maestra, `autoUpdater.autoInstallOnAppQuit = false`, exclusión de comprobaciones automáticas en modo portable (`this.isPortable()`), `autoDownload` apagado y `RELEASE_HISTORY_URL = 'https://updates.chatsy.invalid/release-history.json'` (placeholder inválido que debe resolverse o quedar deshabilitado antes de habilitar).
- `scripts/chatsy/build-portable-zip.mjs` exige hoy SemVer estable `/^\d+\.\d+\.\d+$/` y produce `CHATSY-STUDIO-<version>-win-x64-portable.zip`, `SHA256SUMS-<version>.txt`, `SHA512SUMS-<version>.txt` y `SHA256SUMS.txt` interno.
- `chatsy-portable.json` y `chatsy-data/` son la base del modo portable; el layout y las rutas relativas están descritos en [PORTABLE_ARCHITECTURE.md](PORTABLE_ARCHITECTURE.md).

El actualizador nativo debe ser un servicio nuevo/adaptado detrás de la compuerta `CHATSY_APP_UPDATES_ENABLED`, sin reutilizar el flujo NSIS de `electron-updater` para la carpeta portable ni reactivar descargas/instalaciones automáticas.

### 1.2 Hallazgos DIESEL relacionados con Native Updater (obligatorio)

DIESEL_AUDIT_V023 §7 y DIESEL_AUDIT_V024 (v0.2.3/v0.2.4) fijaron estos límites y condiciones:

- **Autorización limitada:** DIESEL aprueba **iniciar ingeniería** del updater detrás de `CHATSY_APP_UPDATES_ENABLED = false`; no aprueba activación ni distribución pública. `CHATSY_APP_UPDATES_ENABLED`, bandera portable y verificador de distribución deben estar apagados por defecto.
- **Primitivas existentes no son un updater:** `prepareAtomicWrite`/`atomicWriteFile`, `atomicWriteIfUnchanged`, variantes stream, `fsyncDirectoryOf`/`fsyncDir`, `renameDurable`, `restorePromotion`, cuarentena/`dataReset` y `LegacyBackupManager` tienen contratos parciales descritos en §1.3; EXTRA debe crear abstracciones propias del updater y documentar su reutilización.
- **Transacción de árbol completo:** nunca actualización en sitio archivo-por-archivo; inventario completo de archivos app-owned, árbol anterior recuperable, `chatsy-data/` intacto y archivos desconocidos preservados o colisión abortada.
- **Journal persistente:** estado durable con flush/fsync por plataforma, sin depender de `fsyncDir` no-op en Windows; recuperación idempotente tras terminación en cualquier transición, incluso durante recuperación.
- **Rollback verificable y health check:** no se declara éxito hasta health check real; rollback solo si el árbol restaurado se verifica por hashes/inventario; nunca borrar la única copia de datos/rollback/backup.
- **Rechazo de symlinks/reparse:** rechazar symlinks, junctions, mount points, reparse points y hardlinks en árbol app-owned/staging; no usar `resolveWriteTarget` en rutas del updater; revalidar antes del swap contra TOCTOU; nunca seguir enlaces al limpiar.
- **Pruebas DIESEL adicionales:** probar tree inventory, swap con rollback, helper externo, health/commit, backup/migración, terminación en cada estado, symlink re-apuntado, TAR.GZ Linux con permisos/symlinks válidos sin escape, cambio de letra/renombre de raíz, rutas Windows largas/Unicode/case-insensitive y límites FAT32/exFAT. Ver §11.3.
- **Límites de plataforma:** Linux/POSIX real sigue pendiente de validación C-01; Windows permanece como única plataforma con evidencia. La limitación SemVer del script portable y la falta de llaves/certificado reales siguen bloqueando canales Beta/Dev/Stable.

### 1.3 Límites de primitivas v0.2.3/v0.2.4 y reutilización permitida

| Primitiva existente | Contrato real / límite | Uso permitido en Native Updater |
|---|---|---|
| `prepareAtomicWrite`, `PreparedAtomicWrite`, `atomicWriteFile` | Solo archivos pequeños; `resolveWriteTarget` sigue symlinks; no conserva ACL/xattrs/owner; `fsyncDirectoryOf` best-effort; no es lock ni CAS | No usar directamente en rutas app-owned del updater; crear `DurableFileSystem`/`UpdateJournal` propios |
| `atomicWriteIfUnchanged` | OCC parcial, no CAS atómico; hash opcional; TOCTOU | No usar para coordinar helper/journal; lock + generación/nonce son obligatorios |
| variantes stream | No heredan mode/symlink del destino; temporales fuera del staging seguro | Solo staging nuevo con path confinado y revalidación |
| `fsyncDirectoryOf` / `fsyncDir` | No es contrato de durabilidad; Windows `fsyncDir` es no-op; errores silenciados | Implementar flush explícito por plataforma y fallar cerrado si no se puede garantizar |
| `renameDurable`/retry | Privado/no exportado; sin garantía completa Windows | Nuevo helper/transacción con reintentos documentados y failpoints |
| `restorePromotion` | Lógica de dominio; no generar reutilizable directamente | Reutilizar solo invariantes: punto de no retorno, marker como pista, idempotencia, nunca borrar única recuperación, cuarentena antes de cleanup |
| cuarentena / `dataReset` | Prefijo/formato/allowlist propios; no conserva rollback | Cuarentena/rollback propios del updater; prohibido usar `dataReset` para limpiar staging/rollback/backups |
| `LegacyBackupManager` | Deprecado; naming/retención no cubren backup completo | Crear `UpdaterBackupService` separado: snapshot completo consistente, manifest/hashes, verificación, restauración con copia de recuperación, retención state-aware |
| backups de bóveda | Solo credenciales cifradas, no perfil completo | Mantener independientes; no usar como backup de migración del perfil/app |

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

### 2.3 Protección contra downgrade no autorizado y separación de canales

- **Regla SemVer estricta:** el updater solo ofrece una versión `candidate` si `semver.gt(candidate, currentVersion)` y, además, `semver.gt(candidate, maxHealthyVersion)` o retry del mismo candidato no confirmado; nunca se acepta `candidate <= currentVersion` ni un pre-release cuando el canal es Stable. Un manifiesto viejo pero válidamente firmado (replay) se rechaza por versión/downgrade antes de descargar.
- **Marca de agua local (`chatsy-data/updates/state.json`):** persistir atómicamente `currentVersion`, `maxHealthyVersion` (máximo instalado y confirmado por health check), canal preferido, `lastTransactionId` y fecha. Se actualiza `maxHealthyVersion` **solo** tras commit saludable; si una transacción falla y hace rollback, se permite reintentar el mismo candidato. Se pierde/daña el estado → fail-closed para Stable y aviso de recuperación manual; nunca resetearlo silenciosamente. La protección es defensa en profundidad frente a replay/manifiesto viejo; un atacante local con control del volumen ya controla el dispositivo.
- **Sin downgrade automático:** el updater nunca desciende de canal/versión por sí solo; cambiar de Beta a Stable con versión menor, o un rollback automático, no se publica como actualización. Un downgrade o reinstalación manual excepcional se realiza fuera del updater (ZIP/TAR completo), con confirmación explícita, advertencia de compatibilidad de datos, respaldo previo y verificación de firma/fechas.
- **Separación de canales:** descriptores y manifiestos firmados independientes por canal; validar la coincidencia exacta `channel` solicitado = `descriptor.channel` = `manifest.channel`, `latestVersion` = `manifest.version`, tag/versión coincidentes; un artefacto/staging de Beta o Dev nunca se reutiliza para Stable y viceversa. Cambio de canal es acción explícita con confirmación, borra staging pendiente del canal anterior y muestra versión/estado de firma; no cambia datos ni oculta downgrade. No hay fallback automático a un canal más antiguo o menos seguro.
- **Coherencia de feed:** rechazar si `descriptor.latestVersion` no coincide con el `version` del manifiesto descargado o si `publishedAt`/`releaseTag` es inválido; un canal Dev no sirve manifiestos Stable y viceversa. Dev/Beta no se publican automáticamente; Stable exige firma Authenticode `Valid` y aprobación del propietario.
- **Vectores de seguridad DIESEL obligatorios:** cubrir en pruebas rechazo de firma inválida/ausente, `keyId` desconocido/revocado, tamaño/hash incorrectos, descarga HTTP, path traversal/zip bomb, downgrade/replay, canal incorrecto y artefacto unsigned en Stable (§11.2).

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
- Rotación: `keyId` nuevo + llave pública añadida a la app; conservar llaves antiguas mientras existan manifiestos/rollbacks referenciables; lista de revocación explícita. La ceremonia completa de generación, custodia, respaldo, rotación, revocación, recuperación y respuesta a compromiso se define en [SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md). Ninguna llave privada de producción se genera o almacena en esta misión.
- `docs/release/chatsy-release-public-key.pem` es un prerrequisito del propietario y no existe todavía; el workflow `chatsy-release.yml` bloquea la firma/preflight mientras falte, y la app debe incluir el mapa `keyId → SPKI PEM` embebido antes de habilitar el actualizador.

### 3.2 Windows Authenticode (A-02 — pendiente de provisión del propietario)

- **Estado v0.2.4:** los artefactos se distribuyen `NotSigned` (A-02 abierto; sin certificado/HSM real). Stable no puede habilitarse hasta que exista certificado de code signing válido, secretos provisionados y verificación `Valid` en workflow/app.
- Contrato de secretos (nombres CHATSY, nunca heredados `CHERRY_CERT_*`), ya implementado en `scripts/packaging/win-sign.js` v0.2.4:
  - Modo PFX (recomendado para GitHub-hosted Windows runner): `CHATSY_SIGNING_ENABLED=true` + `CHATSY_WIN_CERT_PFX_BASE64` + `CHATSY_WIN_CERT_PASSWORD`. El hook decodifica el PFX a archivo temporal con mode `0600` bajo `os.tmpdir()`, firma con `signtool` SHA-256/timestamp y lo elimina en `finally`; nunca imprime contraseña.
  - Modo HSM/OV (requiere runner owner-approved con contenedor/CSP disponible): `CHATSY_SIGNING_ENABLED=true` + `CHATSY_WIN_CERT_PATH` + `CHATSY_WIN_CERT_KEY` + `CHATSY_WIN_CERT_CSP`.
  - Opcionales: `CHATSY_WIN_SIGN_TIMESTAMP_URLS` (lista por comas; por defecto DigiCert/Sectigo/GlobalSign) y `CHATSY_WIN_SIGN_CACHE_DIR` (caché de firmas para dependencias node_modules).
- `win-sign.js` v0.2.4 firma PE Windows `.exe/.dll/.node` (omite binarios ELF/Mach-O, salta dependencias node_modules `.exe/.dll` ya firmadas válidamente y las re-firma si la firma no es confiable), verifica cada archivo con `Get-AuthenticodeSignature` y exige `Valid`. El workflow `chatsy-release.yml` invoca el build firmado solo con `vars.CHATSY_SIGNING_ENABLED == 'true'`, fija `CHATSY_SIGNING_ENABLED=true` en el step y pasa los secretos del environment protegido `chatsy-release`; sin secretos falla antes de compilar. **No requiere cambios de ingeniería adicionales para PFX en Windows-hosted; solo provisión de certificado/secretos, verificación y activación del propietario.**
- Verificación tras compilar: `Get-AuthenticodeSignature` sobre `CHATSY STUDIO.exe` (y binarios `.node`/`.exe` que el hook firme) debe devolver `Valid`. Un estado `NotSigned`, `HashMismatch`, `NotTrusted` o `UnknownError` bloquea Stable y debe quedar marcado explícitamente en Beta/Dev si el propietario autoriza publicar artefactos sin firma.
- La app, antes de instalar un artefacto Windows, debe verificar Authenticode del ejecutable descargado/extraído; para Stable exige `Valid`. Si falla o está sin firmar en Stable, aborta sin tocar la instalación actual. Los PE de terceros no firmados por CHATSY quedan inventariados y cubiertos por el hash del manifiesto; la política por archivo debe aprobarla el propietario.
- Nunca pedir al usuario desactivar antivirus ni aceptar certificados desconocidos; documentar Norton/FPs según `NORTON_DETECTIONS.md`. La investigación de costos/alternativas (Azure Artifact Signing, SignPath Foundation, OV/EV y cloud HSM) está en [SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md); sin servicio contratado ni certificado generado.

### 3.3 Matriz de firma por canal

| Requisito | Stable | Beta | Dev |
|---|---|---|---|
| Firma Ed25519 de manifiesto/descriptor | Obligatoria (`keyId` producción) | Obligatoria (`keyId` producción) | Obligatoria (llave de producción o `dev` fijada; sin llave efímera en builds públicos) |
| Authenticode Windows en artefacto | **Obligatorio `Valid`** | Requerido si `CHATSY_SIGNING_ENABLED`; si no, etiqueta `UNSIGNED` explícita y aprobación del propietario | Opcional interno; nunca publicado como Stable |
| SHA-256 + SHA-512 del asset en manifiesto | Obligatorios | Obligatorios | Obligatorios |
| Firma de checksums externos | Opcional/recomendada; los checksums solos no son autenticidad | Opcional | Opcional |
| Linux (TAR.GZ portable) | Integridad por manifiesto firmado + SHA; firma de paquete Linux pendiente de decisión | Igual | Igual |

### 3.4 Separación de propósitos criptográficos (obligatoria)

| Mecanismo | Qué autentica | Qué NO hace | Custodia / clave | Obligatoriedad |
|---|---|---|---|---|
| Firma Ed25519 del descriptor/manifiesto | Bytes exactos del descriptor y manifiesto JSON (canal, versión, URLs, hashes, tamaños) | No firma ejecutables PE ni reemplaza Authenticode; no valida semántica de JSON por sí sola | Par Ed25519 del propietario; pública fijada en app y `docs/release/chatsy-release-public-key.pem`; privada solo en environment `chatsy-release` como `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` | Obligatoria en todos los canales |
| SHA-256 / SHA-512 del artefacto y de listas de archivos | Integridad byte a byte del contenido (corrupción/truncamiento) | **No** autentica origen ni identidad; un hash en un canal inseguro puede ser reemplazado | Sin secreto; se publica en manifiesto firmado y archivos externos `SHA256SUMS/SHA512SUMS` | Obligatorios en manifiesto y verificación de descarga/extracción |
| Authenticode Windows | Identidad del publisher y autenticidad/integridad de binarios PE (`exe/dll/node`) vía PKI de Windows + timestamp RFC 3161 | No cubre el ZIP completo, JSON/manifiestos, Linux ni configuración; no es reemplazo del manifiesto firmado | Certificado/clave de code signing emitido por CA, en HSM/token/cloud/secret protegido; **separado** de la llave Ed25519 | Obligatorio `Valid` en Stable Windows; Beta/Dev según matriz |
| Firma/notarización Linux (futura) | Paquetes/Deb/Rpm o checksums Linux si el propietario lo decide | No sustituye manifiesto firmado ni Authenticode | Par/clave separada, pendiente de decisión | Pendiente de decisión antes de Stable Linux |

- **Custodia separada:** la llave Ed25519 de manifiestos **no** se usa para Authenticode ni viceversa; las llaves/certificados/contraseñas nunca se comparten entre roles, repositorios o workflows. Los checksums no requieren llave y nunca deben presentarse como firma.
- **Doble verificación en Windows:** manifiesto firmado → hashes del ZIP → extracción segura → Authenticode `Valid` de `CHATSY STUDIO.exe` y binarios app-owned firmados por el hook; cualquier fallo bloquea la instalación. Los binarios PE de terceros no firmados por CHATSY deben quedar inventariados y cubiertos por el hash del manifiesto, con política explícita del propietario.
- **Transparencia de la app/UI:** mostrar por separado "manifiesto verificado (keyId)", "integridad SHA-256/512 verificada" y "Authenticode: Valid/UNSIGNED/error", sin confundirlos.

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

Estados mínimos, persistidos de forma atómica y durable en `chatsy-data/updates/transaction.json` mediante `DurableFileSystem`/`UpdateJournal` propios (no `fsyncDir`/`fsyncDirectoryOf` best-effort):

`idle` → `checking` → `downloading` → `staged-verified` → `backup-pending` → `backup-complete` → `awaiting-restart` → `swapping` → `awaiting-first-boot` → `committed`

Estados de error/recuperación: `failed` (sin cambios aplicados), `rolling-back`, `rolled-back`, `recovery-required`, `recovering`. Cada transición debe ser **idempotente**, escribirse **antes** de la acción irreversible correspondiente, flush/fsync de archivo y, en POSIX, del directorio; en Windows `FlushFileBuffers` sobre archivo + rename atómico con reintentos; verificar lectura posterior. El journal registra `schemaVersion`, `transactionId` aleatorio/criptográfico, `nonce`, `generation` monótona, `fromVersion`, `toVersion`, `channel`, `startedAt`, `updatedAt`, `phase`, `keyId`, hashes/tamaños del manifiesto y artefacto, inventario/recuentos, rutas **relativas** (nunca letras de unidad ni rutas absolutas persistidas), y flags (`dataBackupPath?`, `requiresDataBackup`, `migrationStarted`, `helperHash`). Un journal corrupto o ilegible se cuarentena (copia) para diagnóstico, nunca se usa `dataReset` para limpiarlo y no se borra la única copia de staging/backup/rollback.

### 4.3 Instalación transaccional y archivos obsoletos

- El swap se hace **en el mismo volumen** que la carpeta portable, como **transacción de árbol completo** (nunca archivo-por-archivo en sitio):
  1. El helper (copia verificada fuera del árbol reemplazable, p. ej. `chatsy-data/updates/helper/`) adquiere lock exclusivo (`chatsy-data/updates/updater.lock`) y confirma que no hay otra instancia/proceso de la app usando el árbol ni transacción previa activa; detecta locks obsoletos sin asumir seguridad.
  2. Construye/verifica inventario completo de archivos app-owned actuales a partir del `SHA256SUMS.txt` interno de la instalación y metadatos de raíz, excluyendo siempre `chatsy-data/` y archivos desconocidos del usuario; guarda inventario relativo con tamaños/hashes/modos. Verifica que cada entrada sea archivo/directorio regular, sin symlinks/reparse/hardlinks (§4.4). Ante cualquier colisión con archivo desconocido, aborta antes de modificar.
  3. Registra journal `swapping`; mueve/renombra el árbol actual completo a `chatsy-data/updates/rollback/<fromVersion>/app/` (renombres atómicos dentro del volumen; en Windows tras el cierre completo del proceso) y escribe manifest de rollback con hashes/modos; conserva copia íntegra hasta commit.
  4. Mueve la nueva app completa desde `chatsy-data/updates/staging/<toVersion>/extracted/` a la raíz portable, preservando `chatsy-data/` y archivos desconocidos sin sobrescribir. Verifica número/hashes/estructura del árbol nuevo; si falta o sobra algo inesperado, revierte.
  5. `FlushFileBuffers`/`fsync` de archivos y de directorios (POSIX); escribe journal `awaiting-first-boot`; lanza la nueva versión con marca de transacción (`--chatsy-update-health-check=<id>` o variable equivalente, sin credenciales).
- **Limpieza controlada de obsoletos:** solo se eliminan tras commit saludable (o se mueven a cuarentena durante commit) archivos que estaban en el inventario de la versión anterior y ya no existen en la nueva; nunca se borra `chatsy-data/`, ni archivos creados por el usuario, ni rutas symlink/reparse point, ni se sigue un enlace fuera de la raíz. Los directorios vacíos obsoletos se eliminan solo dentro del árbol de app. La retención de backups/rollbacks nunca elimina copias referenciadas por una transacción en curso o recuperación.
- La confirmación de commit ocurre únicamente tras el health check de la nueva versión; hasta entonces el árbol anterior permanece recuperable en rollback. Un fallo de fsync/flush, hueco de espacio o cambio de volumen aborta antes del punto de no retorno.

### 4.4 Rechazo de symlinks, junctions, reparse points y rutas peligrosas

- **Regla por defecto:** rechazar en árbol app-owned, staging, rollback y extracción cualquier symlink, junction, mount point, reparse point, hardlink inesperado (`nlink > 1`), dispositivo/FIFO/socket. Solo se aceptan archivos regulares y directorios reales.
- Validación de rutas: rechazar rutas absolutas, `..` que escapen la raíz, letras de unidad/UNC, NUL/controles, nombres reservados o terminaciones inválidas de Windows, colisiones case-insensitive en Windows y colisiones Unicode normalizadas; limitar longitud de ruta/componentes y número/tamaño de entradas (anti zip-bomb).
- No usar `resolveWriteTarget`/follow de symlinks en rutas del updater. Inspeccionar cada entrada con `lstat`/API nativa; en Windows verificar `FILE_ATTRIBUTE_REPARSE_POINT` y tipo de reparse; en POSIX usar `lstat` y `O_NOFOLLOW` donde aplique; comprobar que la raíz canónica resuelta no cambió.
- **TOCTOU:** verificar y bloquear contra re-apuntado de symlink/junction entre verificación y swap/cleanup; revalidar inmediatamente antes de cada renombrado/borrado; si la raíz o una entrada cambió, abortar/rollback. La limpieza nunca sigue enlaces fuera de la raíz.
- **Empaquetado Linux TAR.GZ:** el artefacto portable app-owned no debe contener symlinks que el updater deba seguir; si un TAR.GZ de distribución incluye symlinks internos válidos, se valida que no escapen de la raíz y el updater los rechaza por defecto. Cualquier allowlist de enlaces internos requiere aprobación explícita del propietario, canonicalización estricta y pruebas DIESEL; nunca se permiten enlaces absolutos/`..` ni se siguen en cleanup. Hasta esa aprobación, el empaquetado debe producir árbol app-owned sin enlaces.
- **Extracción:** rechazar entradas tipo link/dispositivo, `setuid`/`setgid`, rutas peligrosas, ratio/tamaño descomprimido excesivo y archivos inesperados; validar recuento y tamaño contra límites definidos y probados; no ejecutar nada extraído antes de completar verificación.

### 4.5 Journal persistente, recuperación tras interrupciones y rollback verificable

- **Arranque temprano:** antes de abrir DB/servicios/migraciones, la app (y el helper si corre) detecta `transaction.json` y reconciliación idempotente:
  - `downloading`/`staged-verified`/`backup-pending` sin puntos de no retorno → limpiar staging temporal de forma segura, dejar instalación actual intacta.
  - `backup-complete`/`awaiting-restart` → no hay swap; confirmar backup si existe y esperar/limpiar staging.
  - `swapping`/`awaiting-first-boot`/`rolling-back`/`recovering` → inspeccionar árbol real (app-owned vs rollback/staging por hashes/inventario), completar rollback o commit según estado verificable; si es ambiguo, conservar todo, pasar a `recovery-required` y mostrar instrucciones; nunca dejar app mezclada.
- **Interrupción en recuperación:** la recuperación también debe soportar terminación en cualquier punto; un segundo arranque debe llegar al mismo resultado sin borrar única copia de recuperación/backup/datos. Fallos de copia/restauración de datos no deben borrar el original antes de verificar la copia.
- **Marker de health como pista, no verdad:** el estado del journal y la verificación del árbol real mandan; un marker incompleto/falso/corrupto no confirma commit. El commit solo tras health check real válido (§5) y árbol nuevo verificado; `maxHealthyVersion` se actualiza tras commit.
- **Rollback verificable:** antes de restaurar, verificar manifest/hashes/modos del árbol de rollback; mover/aislar la app nueva fallida a staging/cuarentena (no sobrescribir el rollback); restaurar árbol viejo completo; verificar hashes/estructura restaurados; si hubo migración iniciada, restaurar backup de datos conservando copia de recuperación de datos nuevos; registrar `rolled-back` y comprobar que la versión anterior arranca. Si la verificación del rollback falla, detener reapuntes automáticos, pasar a `recovery-required` y conservar todo para recuperación manual.
- **Sin bucles infinitos:** limitar reintentos automáticos de rollback/arranque; un fallo repetido pasa a `recovery-required` con datos/backups intactos y guía clara.
- **Locks:** lock exclusivo con dueño/PID/instancia; detectar locks obsoletos con verificación de proceso; no permitir dos helpers/transacciones simultáneas; no bloquear indefinidamente al usuario.

---

## 5. Respaldo automático, migraciones y rollback

- **Backup automático antes de migraciones de datos:** si el manifiesto declara `requiresDataBackup: true` **o** la nueva versión detecta migraciones pendientes de SQLite/esquema, un `UpdaterBackupService` separado (no `LegacyBackupManager`, no el backup de bóveda) debe crear un respaldo completo de datos de usuario **antes** de abrir/migrar la base:
  - destino: `chatsy-data/backups/pre-update/<fromVersion>-to-<toVersion>-<UTC-timestamp>/`; snapshot consistente con la app detenida/antes de migrar, sin escrituras concurrentes;
  - incluye `profile/`, `home/`, `config/`, `credentials/` (almacén cifrado tal cual), `logs/` u otros datos de usuario; excluye `updates/`, temporales y `crashDumps/` para evitar recursión; el backup de bóveda cifrado existente sigue siendo independiente (no sustituye este backup completo);
  - escribe `backup-manifest.json` con inventario relativo, tamaños, SHA-256 (o SHA-512) y modos por archivo, y marca `complete` al final; **verifica** el backup completo (releer/hashear) antes de continuar;
  - fórmula de espacio libre incluye backup + rollback + árbol nuevo + margen de seguridad; si no hay espacio suficiente o el backup/verificación falla, **aborta la actualización antes de migrar** y hace rollback del swap de app; nunca continúa con datos sin respaldo verificado;
  - retención state-aware: nunca borrar backups/rollbacks referenciados por transacción, rollback o recuperación; no usar `dataReset` para limpiar backups.
- Si el backup pertenece a una migración que falla o la nueva versión no alcanza health check: antes de restaurar, mover los datos actuales a `chatsy-data/recovery/<timestamp>/` (cuarentena/recovery, no `dataReset`; no borrar cambios del usuario), restaurar el backup verificado y registrar el resultado en la transacción y en logs. Si la restauración no se puede verificar, conservar original+backup y pasar a `recovery-required`.
- **Health check verificable de la nueva versión:** al arrancar con marca de transacción, la nueva app debe completar inicialización mínima (rutas portables, apertura de DB tras backup/migración, servicios críticos, verificación de `chatsy-data/` en su lugar y coherencia de árbol/manifiesto) y escribir atómicamente `chatsy-data/updates/health/<transactionId>.json` con `transactionId`, versión, resultado, `schemaVersion`, hash del manifiesto y timestamp. El helper espera ese marcador o la salida del proceso con timeout (p. ej. 120 s; valor definitivo a criterio de EXTRA, configurable y probado) y confirma `committed` solo si el health check es válido y el árbol nuevo coincide; si no, inicia rollback. Si la app queda abierta pero sin health a tiempo, el helper no debe matar datos; debe coordinarse con recuperación en el siguiente arranque. Un marker corrupto/incompleto/ajeno no confirma commit.
- **Rollback verificable:**
  - Automático si la nueva versión no alcanza health check, falla el arranque, falla verificación de árbol nuevo o el swap se interrumpe.
  - Antes de restaurar, verificar manifest/hashes/modos del árbol de rollback; aislar/mover la app nueva fallida a staging/cuarentena sin sobrescribir el rollback; restaurar el árbol de app anterior completo; verificar hashes/estructura restaurados; si hubo migración iniciada, restaurar el backup de datos de forma transaccional conservando copia de recuperación de los datos nuevos.
  - Registrar `rolled-back`; comprobar que la versión anterior arranca; si la verificación del rollback falla o el árbol restaurado no coincide, detener reintentos automáticos, pasar a `recovery-required` y conservar todo. No se ofrece downgrade automático fuera de una transacción fallida; un downgrade manual excepcional requiere confirmación explícita, verificación de firma/fechas, respaldo previo y advertencia de compatibilidad de datos.
- **Recuperación ante interrupciones:** al arrancar (o en el helper, antes de abrir DB/servicios), si existe una transacción en `downloading`, `staged-verified`, `backup-pending`, `backup-complete`, `awaiting-restart`, `swapping`, `awaiting-first-boot`, `rolling-back`, `recovering` o `recovery-required`, ejecutar reconciliación idempotente que inspeccione el estado real de raíz/rollback/staging/backup y repare, complete rollback o pase a recuperación manual. Si la ambigüedad es irrecuperable, preservar datos, staging, rollback y backups, bloquear instalación nueva y ofrecer instrucciones; nunca dejar una app parcialmente mezclada sin aviso. `dataReset` no se usa en este flujo.

---

## 6. Seguridad de actualización y distribución sin secretos

- La app solo descarga por HTTPS desde URLs allowlisted/configuradas en el canal público; rechaza HTTP, `file:`, rutas locales no autorizadas y esquemas desconocidos. Valida redirecciones (solo HTTPS, límite de redirecciones) y tamaño máximo antes de escribir.
- Orden de verificación obligatorio antes de extraer/ejecutar: firma Ed25519 del descriptor con `keyId` conocido/no revocado y llave pública fijada → firma del manifiesto → coherencia canal/versión/tag/SemVer/anti-downgrade (`maxHealthyVersion`) → URL HTTPS/nombre/tamaño/hashes del asset → descarga en staging confinado → re-verificación de tamaño/hashes → extracción segura (sin `..`, rutas absolutas, symlinks/junctions/reparse/hardlinks, setuid/setgid, zip bomb; límites de entradas/tamaño) → verificación estructural/integridad completa del árbol → verificación Authenticode `Valid` (Windows Stable) → swap transaccional. Cualquier fallo bloquea antes de tocar la raíz.
- **Cero tokens privados en la app o en los usuarios:** no incluir PAT, tokens de GitHub. El usuario descarga assets públicos del release/canal público. El repositorio privado solo construye con `GITHUB_TOKEN` dentro de Actions; si se requiere un repo público de distribución, el workflow usa un secreto de environment protegido únicamente para publicar copias aprobadas (ver [../DISTRIBUTION.md](../DISTRIBUTION.md)).
- No incluir credenciales, certificados ni llaves privadas en el ZIP, `chatsy-data/`, logs o artefactos. No loguear URLs con tokens ni contenido de manifiestos no sanitizado.
- La actualización no debe ejecutar código descargado antes de verificar firma/hash ni modificar Registro, servicios, tareas programadas, asociaciones del sistema o ubicaciones fuera de la carpeta portable. No requiere elevación (UAC/admin).
- Proteger archivos de staging/transacción con permisos de usuario; evitar TOCTOU entre verificación y swap; lock exclusivo; comparar rutas canónicas; rechazar reparse points/symlinks/junctions/hardlinks en el árbol app-owned/staging/rollback; revalidar antes del swap (§4.4); no seguir enlaces al borrar; no usar `resolveWriteTarget` en rutas del updater.
- **Vectores de ataque obligatorios (DIESEL):** manifiesto sin firma/firma inválida, `keyId` desconocido/revocado, hash/tamaño incorrecto, HTTP/redirecciones no HTTPS, path traversal/zip bomb/enlaces, archivo de más/menos en el árbol extraído, downgrade/replay de manifiesto viejo válido, canal cruzado, artefacto unsigned en Stable y manipulación de `state.json`; todos deben fallar cerrado con mensaje claro y sin tocar instalación/datos.
- **Privacidad y logs (DIESEL F-01):** sin telemetría de actualizaciones; las consultas al canal no envían identificadores de usuario, credenciales ni datos de conversaciones. Si se añade un User-Agent/versión de app, documentarlo y mantenerlo mínimo. Logs del updater sin secretos/tokens/URLs firmadas ni contenido de datos; mantener `CHATSY_TELEMETRY_ENABLED = false`. El enmascarado de credenciales en logs del producto sigue sujeto a R-01 (`UPSTREAM_AUDIT_001.md`) y no debe empeorarse.

---

## 7. SSD, USB e independencia de la letra de unidad

- Rutas persistentes **relativas** a la raíz portable resuelta en tiempo de ejecución (`process.execPath`/`__dirname`/env portable). Nunca guardar `C:\...`, `/media/...` ni letras de unidad en `transaction.json`, manifiestos, backups, rollbacks, logs de transacción o preferencias del updater. La raíz se redescubre en cada ejecución del helper/app.
- Si el usuario cambia letra de unidad, mueve/renombra la carpeta o la USB entre PCs antes de aplicar una transacción, el helper debe localizar la raíz a partir de su propia ubicación/argumento relativo actual; si la transacción quedó en estado intermedio en el volumen, debe reconciliar usando rutas relativas + hashes/inventario, no rutas antiguas. Si la raíz no puede verificarse de forma única, fail-closed/recovery-required sin borrar datos.
- Preflight de volumen antes de staging/swap:
  - mismo volumen para staging, rollback, backup y raíz (evitar copias entre volúmenes que rompan atomicidad); no usar `%TEMP%`/`/tmp`/AppData del sistema;
  - espacio libre suficiente: tamaño del ZIP/TAR + árbol extraído nuevo + rollback del árbol anterior + backup de datos si aplica + margen de seguridad (fórmula exacta definida y probada por EXTRA, margen al menos 15%);
  - capacidad de renombrado atómico, escritura de archivos temporales, flush/fsync real, soporte Unicode (espacios, Ñ, rutas largas Windows >260 si el formato lo soporta) y ausencia de reparse/symlink en el árbol;
  - FAT32/exFAT en USB: respetar límite de tamaño de archivo/volumen, case-insensitivity Windows, sin symlinks/POSIX modes; en Linux los bits de ejecución no existen en FAT32/exFAT → rechazar actualización/instalación si no se pueden garantizar permisos/modos, salvo política aprobada y probada;
  - verificar espacio real al final del staging y antes del swap; si el margen no se cumple, abortar antes del punto de no retorno.
- Si la USB se retira, la unidad se desmonta o pasa a solo lectura durante staging/swap: abortar sin cambios (`failed`) o, si el swap ya inició, recuperar al reconectar usando journal/rollback/backup en el mismo volumen; explicar al usuario, no borrar `chatsy-data/` y no asumir que el estado persistió si falló flush. Si la reconexión cambia letra de unidad, reconciliar por rutas relativas/hashes. Detectar pérdida de volumen antes de confirmar commit.
- SSD: validar carpeta local SSD y SSD externo/letra distinta, con rendimiento/flush normales; no requiere cambios de sistema. `chatsy-data/` permanece en la raíz portable.
- Windows: resolver bloqueos de ejecutables/DLL/`.node` con helper fuera del árbol; cerrar la app/DB y esperar salida; reintentos cortos ante antivirus/indexador; `FlushFileBuffers`; no usar `MoveFileEx` con reinicio del sistema, Registro, servicios ni elevación. Conflicto con antivirus/Norton se reporta como error de entorno recuperable, nunca pidiendo desactivar AV.
- POSIX/Linux: preservar bits de ejecución/modos al extraer/restaurar; `fsync` de archivo y directorio tras rename/create/unlink; no staging en otro filesystem; validar solo tras C-01 en hardware real (SSD/USB y X11/Wayland).

---

## 8. Canales Stable / Beta / Dev y selección de versión

- El canal seleccionado por el usuario (preferencia local, por defecto `stable`) determina qué descriptor de canal se consulta y se valida; `channel` del descriptor/manifiesto debe coincidir exactamente con el canal solicitado. Los canales están separados también en staging, estado y verificación de firma (§2.3); nunca se cruzan manifiestos/artefactos entre canales.
- Reglas deterministas:
  - `stable`: solo versiones estables `X.Y.Z`; nunca instala pre-releases; solo aplica si `semver.gt(candidate, current)` y `semver.gt(candidate, maxHealthyVersion)`.
  - `beta`: acepta `-beta.N` y `-rc.N`; solo versiones mayores según SemVer 2.0.0 que la actual y `maxHealthyVersion`; no ofrece un RC menor que un estable instalado como actualización automática. Cambiar de Stable a Beta no degrada; se informa y requiere acción explícita.
  - `dev`: versiones `-dev.N` y mayores en ese canal; builds internos; no se publica automáticamente ni se mezcla con Stable/Beta.
- Cambio de canal: acción explícita con confirmación; descarta staging del canal anterior (verificado por `channel`); no modifica datos; conserva preferencia; no permite downgrade oculto. La UI muestra canal, versión, fecha, tamaño y estado de firma/Authenticode por separado.
- La app debe comprobar que `latestVersion` del descriptor y `version` del manifiesto coinciden, que `releaseTag` corresponde al manifiesto y que el canal coincide; si hay discrepancia, rechaza y reporta error de feed. Rechaza manifiestos viejos válidamente firmados mediante SemVer/`maxHealthyVersion` (§2.3).

---

## 9. Windows y Linux: detalles de implementación

### 9.1 Windows x64 portable

- Helper separado (binario/script empaquetado fuera del árbol que se reemplaza; puede ser un ejecutable auxiliar propio de CHATSY o runtime copiado a `chatsy-data/updates/helper/` con verificación de hash/origen) para evitar bloqueos de `CHATSY STUDIO.exe`/DLL/`.node`. El helper no se actualiza a sí mismo durante el swap.
- **Durabilidad Windows:** no existe `fsync` de directorio equivalente; usar `FlushFileBuffers` sobre handles de archivo/volumen, write-through/verificación de lectura cuando corresponda, y rename atómico dentro del mismo volumen con reintentos acotados ante `EPERM/EACCES/EBUSY` (antivirus/indexador/otros procesos). No confiar en `fsyncDir` no-op ni en `renameDurable` privado sin contrato; no usar `MoveFileEx` con reinicio del sistema, Registro ni elevación.
- **Reparse/symlinks:** detectar `FILE_ATTRIBUTE_REPARSE_POINT`, junctions, mount points y hardlinks (`nlink > 1`) en árbol app-owned/staging/rollback; rechazar y fallar cerrado. Comparar colisiones case-insensitive y nombres reservados (`CON`, `PRN`, `AUX`, `NUL`, `COM1..9`, `LPT1..9`) y terminaciones con punto/espacio; soportar rutas largas solo si el formato/empaquetado las soporta y están probadas, con manejo `\\?\` sin aceptar rutas fuera de la raíz; nunca usar `resolveWriteTarget` para seguir enlaces del updater.
- **Authenticode:** verificar `Get-AuthenticodeSignature`/WinVerifyTrust (o equivalente sin elevación) de `CHATSY STUDIO.exe` y binarios app-owned firmados por el hook; `Valid` obligatorio en Stable; timestamp RFC 3161; nunca aceptar certificado autofirmado en Stable; no pedir desactivar AV/certificados desconocidos.
- `chatsy-data/` permanece en la raíz portable; no tocar `%APPDATA%`, Registro, servicios, tareas programadas ni autoarranque; no requerir administrador/UAC. Liberar handles de logs/DB y esperar salida completa de la app antes del swap.
- Actualización desde ZIP extraído a USB/SSD: soportar espacios, Ñ, Unicode, letra de unidad cambiada y re-conexión; FAT32/exFAT solo con límites validados (tamaño máximo de archivo/volumen, colisiones case-insensitive, sin symlinks); conflicto con antivirus/Norton se reporta como error de entorno recuperable.

### 9.2 Linux x64

- **Estado:** Linux x64 sigue pendiente de validación (C-01) y de pruebas POSIX reales (DIESEL_AUDIT_V023 §7 / F-04). El actualizador Linux no puede declararse estable hasta cerrar C-01 en hardware real (verificar SSD/USB y X11/Wayland). No habilitar Linux por defecto antes de eso.
- Distribución actualizable v1: layout portable extraído de `TAR.GZ` (misma raíz con `chatsy-data/`); AppImage/deb/rpm pueden publicarse como artefactos de distribución, pero su actualización queda delegada al gestor de paquetes o a un flujo específico aprobado; no simular autoactualización de AppImage/deb/rpm en v1 sin diseño y validación adicionales.
- **Durabilidad POSIX:** `fsync` de cada archivo escrito antes del rename y `fsync` del directorio contenedor tras create/rename/unlink (abrir directorio con `O_RDONLY|O_DIRECTORY` y comprobar errores; no silent ignore); rename atómico solo dentro del mismo filesystem; staging/rollback/backup en el mismo volumen; fallar cerrado si no se puede garantizar flush/rename.
- **Links/permisos:** usar `lstat` y `O_NOFOLLOW` donde aplique; rechazar symlinks/hardlinks/FIFOs/dispositivos por defecto en árbol app-owned/staging/rollback; preservar bits de ejecución/modos del tar (p. ej. ejecutables `0755`) con `chmod` explícito independiente de umask; no `setuid`/`setgid`; no seguir symlinks al limpiar; si el TAR.GZ de distribución contiene symlinks internos válidos, validar que no escapen y aplicar la política por defecto de rechazo/allowlist aprobada (§4.4).
- Case-sensitive: comparar rutas distinguiendo mayúsculas/minúsculas, sin asumir equivalencia Windows; detectar colisiones Unicode normalizadas; `chatsy-data/` en la raíz portable; `.desktop`, iconos y asociación `chatsy://` reemplazados como app-owned si están en el layout.
- No usar `%TEMP%`/`/tmp` del sistema; FAT32/exFAT sin bits POSIX/executables → no soportado para updater Linux salvo política validada y aprobada; validar ext4/xfs/btrfs (y sistemas aprobados) en hardware real.
- Canales y firma: manifiesto Ed25519 + SHA-256/512 obligatorios; Authenticode no aplica; decisión de firma de paquetes Linux (GPG/DEB/RPM/minisign) pendiente del propietario y debe documentarse antes de Stable; nunca declarar Linux estable sin evidencia C-01 y pruebas POSIX.

### 9.3 Diferencias Windows vs POSIX — contrato de implementación

| Aspecto | Windows (NTFS/ReFS; FAT32/exFAT con límites) | POSIX/Linux (ext4/xfs/btrfs) | Contrato obligatorio |
|---|---|---|---|
| Flush durable | `FlushFileBuffers` en archivo/handle; verificación de lectura; no hay fsync de directorio | `fsync` archivo + directorio tras rename/create/unlink | Éxitos verificados; error → abortar/fail-closed; no confiar en `fsyncDir` no-op |
| Rename atómico | Mismo volumen; archivos abiertos bloquean; reintentos `EPERM/EACCES/EBUSY` | `rename()` atómico en mismo filesystem; `fsync` directorio; sin cross-device | Staging/rollback/backup en mismo volumen; jamás copiar entre volúmenes como swap |
| Locks/procesos | Exe/DLL/`.node` bloqueados mientras corren; helper fuera del árbol; AV/indexador | Proceso viejo puede coexistir con archivos unlink/rename; aun así usar helper/lock | Lock exclusivo, esperar fin de app, reintentos acotados, sin UAC/root |
| Enlaces/reparse | Junctions/mount points/reparse/symlinks/hardlinks; detectar atributos | symlinks/hardlinks/FIFOs/devices; `lstat`/`O_NOFOLLOW` | Rechazar por defecto en app-owned/staging/rollback; revalidar antes de swap/cleanup |
| Case/Unicode | Case-insensitive, nombres reservados, trailing dot/space, rutas largas | Case-sensitive, normalización Unicode | Normalizar y detectar colisiones peligrosas; nunca escapar de raíz |
| Permisos/modos | ACL no requerida para portable; no requiere admin | Bits de ejecución/modos POSIX; sin setuid/setgid; no root | Preservar/verificar modos en POSIX; no depender de privilegios |
| Filesystem USB | FAT32/exFAT sin symlinks/POSIX; límites de tamaño/volumen | FAT32/exFAT sin exec/POSIX → rechazar updater; ext4/otros validados | Preflight de capacidades reales; rechazar si no se cumplen garantías |
| Red/actualización | Manifiesto firmado + Authenticode `Valid` Stable | Manifiesto firmado; firma de paquetes pendiente decisión | No simular Authenticode en Linux ni omitir firma del manifiesto |

---

## 10. Interfaces y archivos que EXTRA debe tocar (MISSION 014)

> NOVA define contratos; EXTRA implementa. No modificar funcionalidad ajena al updater.

- **Módulos/contratos nuevos obligatorios (nombres de referencia; EXTRA puede ajustar estructura sin cambiar garantías):**
  - `DurableFileSystem`: API explícita por plataforma (`writeFileDurable`, `renameDurable`, `flushFile`, `flushDirectory` POSIX, `verifyReadback`), errores propagados, sin `fsyncDir` no-op ni `resolveWriteTarget`, failpoints solo en builds/tests; no reutilizar `fs.ts` en rutas app-owned del updater.
  - `UpdateJournal`: máquina de estados durable con `transactionId`/nonce/generación, escritura antes de acciones irreversibles, recuperación idempotente, cuarentena de journal corrupto sin `dataReset`.
  - `UpdateSafetyValidator`: validación de rutas, `lstat`/reparse/junction/hardlink, colisiones Windows case-insensitive/Unicode, límites anti zip-bomb, extracción segura, modos POSIX/TAR.GZ.
  - `UpdateFeedClient`: HTTPS, redirecciones limitadas, timeouts, User-Agent mínimo, sin tokens; descarga con tamaño máximo y staging en la raíz portable.
  - `UpdateManifestVerifier` / `UpdateSignatureVerifier`: parser JSON estricto/JSON Schema, firma Ed25519 con mapa `keyId → SPKI` y revocación, `channel`/SemVer/anti-downgrade/`maxHealthyVersion`, hashes/tamaños/URLs HTTPS.
  - `UpdateTransactionService`: inventario app-owned, preflight de volumen/espacio, staging, helper, swap de árbol completo, commit/health, limpieza controlada y cuarentena.
  - `UpdaterBackupService`: backup completo de datos con snapshot consistente, manifest/hashes/`complete`, verificación, restauración con copia de recuperación, retención state-aware; separado de `LegacyBackupManager`/bóveda.
  - `UpdaterRecoveryService`: reconciliación temprana antes de DB/servicios, root relativo redescubierto, locks obsoletos, `recovery-required`, sin borrar única copia.
  - `UpdaterHelper`: proceso separado copiado con hash verificado fuera del árbol, argumentos internos, sin secretos, health/rollback, lock exclusivo, soporte Windows/POSIX.
  - `AuthenticodeVerifier` (Windows): WinVerifyTrust/equivalente sin elevación, `Valid` obligatorio Stable, lista de binarios app-owned firmados y política para PE de terceros.
  - `UpdateStateStore`: `chatsy-data/updates/state.json` atómico con `currentVersion`/`maxHealthyVersion`/canal/`lastTransactionId`; fail-closed si se corrompe.
- **Scripts/empaquetado:**
  - `scripts/chatsy/build-portable-zip.mjs`: aceptar SemVer pre-release `-(beta|rc|dev).N`, nombres coherentes, validación de versión y checksums; no alterar formato del ZIP ni artefactos históricos.
  - `scripts/chatsy/check-chatsy-artifacts.mjs`: validar layout actualizado si cambia algo; añadir verificación de manifiesto/estructura si aplica.
  - `scripts/packaging/win-sign.js`: v0.2.4 ya lee solo variables CHATSY (`CHATSY_SIGNING_ENABLED`, `CHATSY_WIN_CERT_*`), soporta PFX/HSM, verifica `Valid`, salta upstream-signed válidos y sanitiza logs; EXTRA debe mantenerlo y añadir/ajustar pruebas si cambia el contrato, sin reintroducir `CHERRY_CERT_*`.
  - Opcional recomendado: `scripts/chatsy/check-version-consistency.mjs` / `pnpm chatsy:version:check` para el preflight del workflow.
- **Lógica main:**
  - nuevo servicio/gestor de actualización portable (p. ej. `src/main/services/PortableUpdateService.ts` y módulo de transacción) o adaptación controlada de `AppUpdaterService.ts`; mantener `CHATSY_APP_UPDATES_ENABLED=false` como compuerta maestra hasta autorización y `autoInstallOnAppQuit=false`.
  - reconciliación de arranque temprana antes de abrir DB/servicios que puedan migrar (`src/main/core/preboot` o punto equivalente), usando rutas relativas de `src/main/core/paths/constants.ts` (`CHATSY_PORTABLE`/`chatsy-portable.json`).
  - helper de swap/health/rollback (proceso separado; entrada de build/empaquetado) y protocolo de marcador de health.
  - verificación criptográfica con `node:crypto` Ed25519 y Authenticode Windows (PowerShell/WinVerifyTrust o utilidad sin elevar); parser de manifiesto estricto con JSON Schema/Zod.
  - integración de canales/preferencias y consentimiento; estado/eventos IPC y UI de actualización en main/renderer (sin exponer tokens).
  - resolver/deshabilitar `RELEASE_HISTORY_URL` placeholder y cualquier ruta de `electron-updater` NSIS que no aplique a portable; no permitir descargas automáticas.
- **Pruebas:**
  - unitarias de SemVer/canales, verificación de firma/manifiesto/revocación, hashes/tamaños, path traversal/reparse/symlinks, anti zip-bomb, plan de espacio, journal/reconciliación, inventario/limpieza, backup/restore, `state.json`/downgrade, colisiones Unicode/case y letra de unidad simulada.
  - integración con sistema de archivos temporal (staging/rollback/health/rollback/interrupción con failpoints y terminación durante recuperación), Windows y Linux (contenedor/CI Linux; Linux real solo tras C-01 y pruebas POSIX DIESEL).
  - E2E/verificación manual en copia USB/SSD, cambio de letra/renombre de raíz, cierre forzado en cada fase, backup antes de migración, rollback verificable, actualización desde v0.2.4 (y v0.2.2 histórica si se autoriza) a versión de prueba con `chatsy-data` intacto.
- **Documentación:** actualizar `README.md`/`README.es.md`, `docs/DISTRIBUTION.md`, `docs/chatsy/PORTABLE_UPDATE_GUIDE.md`, `docs/chatsy/PORTABLE_ARCHITECTURE.md`, `docs/chatsy/SIGNING_AND_KEY_MANAGEMENT.md` si cambia el contrato y crear `docs/chatsy/IMPLEMENTATION_NATIVE_UPDATER_EXTRA.md` con evidencia/hallazgos; no editar informes históricos de validación (`RELEASE_V022.md`, `RELEASE_V023.md`, `RELEASE_V024.md`, auditorías DIESEL).

---

## 11. Criterios de aceptación (resumen verificable)

### 11.1 Funcionales y de contrato

1. **SemVer/canales:** `build-portable-zip` acepta `X.Y.Z`, `-beta.N`, `-rc.N`, `-dev.N`; artefactos nombrados correctamente; preflight de release valida todas las fuentes de versión; tags/versiones inválidos fallan; canales separados y anti-downgrade con `maxHealthyVersion`.
2. **Integridad y firma:** manifiesto/descriptor firmados Ed25519 verificados en app y workflow; `keyId` conocido/no revocado; hashes SHA-256/512 y tamaño correctos; `Authenticode Valid` obligatorio en Stable Windows; manifiesto viejo/HTTP/canal distinto/versión no superior se rechazan **antes** de extraer/escribir en raíz.
3. **Sin tokens privados:** usuario sin credenciales descarga/verifica release público desde GitHub Releases/canal aprobado; no hay tokens en ZIP, app, logs ni configuración; URL pública HTTPS es la única entrada de red; sin telemetría.
4. **Transacción de árbol completo:** actualización completa deja app nueva y `chatsy-data/` preservado byte a byte cuando no hay migración; inventario completo; archivos obsoletos se retiran solo según inventario y archivos desconocidos no se tocan; colisión con desconocido aborta/rollback.
5. **Journal y recuperación:** journal durable con flush verificado; terminación/failpoint en cada transición (incluida la propia recuperación) deja estado recuperable; reinicio completa rollback/commit idempotente; nunca app mezclada; journal corrupto se cuarentena sin borrar única copia.
6. **Backup/migración y rollback verificable:** `requiresDataBackup=true` o migraciones crean backup completo verificado antes de tocar datos; si falla no se migra; fallo de migración/health restaura app y datos conservando copia de recuperación de datos nuevos; rollback solo se declara tras verificar hashes/modos del árbol restaurado; fallo de verificación → `recovery-required`.
7. **Health check:** nueva versión escribe marcador válido solo tras inicialización/DB/servicios; helper confirma commit solo con health válido + árbol verificado; marker ausente/falso/corrupto dispara rollback; timeout no destruye datos.
8. **Rechazo de enlaces:** symlinks/junctions/mount points/reparse/hardlinks/FIFOs/dispositivos rechazados en árbol app-owned/staging/rollback; revalidación TOCTOU/Symlink re-apuntado antes de swap/cleanup; sin follow al borrar; no `resolveWriteTarget`.
9. **SSD/USB/letra:** probar carpeta local SSD, SSD/USB con letra distinta, cambio de letra/renombre de raíz y reconexión; sin rutas absolutas persistidas; espacio insuficiente/solo lectura/USB desconectada abortan o recuperan sin perder datos; flush/fsync y staging en el mismo volumen; FAT32/exFAT y límites case-insensitive evaluados.
10. **Windows/Linux:** helper resuelve bloqueos Windows sin admin/Registro/servicios; Windows `FlushFileBuffers` + rename atómico; Linux TAR.GZ portable preserva permisos/modos y layout, con `fsync` de directorio; Linux no se declara estable hasta C-01 + pruebas POSIX reales (DIESEL F-04).
11. **Canales/consentimiento:** por defecto no hay comprobaciones programadas en portable; opt-in explícito; `autoInstallOnAppQuit=false`; cambio de canal requiere confirmación y no permite downgrade; Stable no acepta pre-release; Beta/Dev no se publican automáticamente; UI muestra versión/canal/firma/notas y separa firma manifiesto/checksums/Authenticode.
12. **Privacidad y regresión:** sin telemetría ni envío de datos de usuario; logs del updater sin secretos; pruebas existentes de `AppUpdaterService`/portable siguen pasando; `chatsy-portable.json` y `chatsy-data/` no se rompen; `RELEASE_HISTORY_URL` placeholder no se usa.

### 11.2 Vectores de seguridad DIESEL (obligatorios)

Deben existir pruebas automatizadas positivas/negativas para: manifiesto o descriptor sin firma/firma inválida; `keyId` desconocido o revocado; `sha256`/`sha512`/tamaño incorrectos; URL HTTP o redirect a esquema no permitido; path traversal/`..`/rutas absolutas/letras de unidad; zip bomb (entradas/tamaño/ratio excesivos); symlink/junction/reparse/hardlink malicioso y symlink re-apuntado entre verificación y swap; archivo extra/faltante en árbol extraído; downgrade/replay de manifiesto viejo válidamente firmado; canal incorrecto (Beta/Dev/Stable cruzados); artefacto unsigned en Stable; manipulación/borrado de `state.json` high-water; y fallo de TOCTOU/cleanup siguiendo enlace. Cada caso debe fallar cerrado sin modificar instalación/datos y registrar error sanitizado.

### 11.3 Pruebas adicionales DIESEL (obligatorias; DIESEL_AUDIT_V023 §7)

1. Inventario de árbol app-owned vs archivos desconocidos: colisión con desconocido aborta sin borrar; `chatsy-data/` excluido siempre; archivos desconocidos preservados.
2. Transacción completa de staging/swap con rollback: árbol nuevo completo, árbol anterior en rollback, `chatsy-data/` intacto; verificación de hashes/modos; archivo extra/faltante detectado.
3. Helper separado fuera del árbol: resuelve bloqueos de ejecutables/DLL/AV; commit solo tras health real; no puede modificarse a sí mismo durante swap.
4. Rechazo de symlinks/junctions/reparse/hardlinks y no follow en cleanup; caso de symlink re-apuntado entre verificación y swap; revalidación/abort; `resolveWriteTarget` no usado en rutas updater.
5. Backup completo antes de migración: manifest/hashes/`complete`, verificación completa; fallos de espacio/escritura/verificación abortan antes de migrar; rollback restaura app+datos con copia de recuperación; retención no borra backup/rollback referenciado; backup de bóveda separado.
6. Inyección de terminación/failpoints en cada estado y durante recuperación: reconciliación idempotente, sin duplicar/borrar única copia, sin app mezclada; `state.json` corrupto fail-closed.
7. Linux TAR.GZ: preservar bits ejecutables/modos, extracción sin escape, política de symlinks (rechazo por defecto; allowlist interna aprobada si aplica), layout `.desktop`/`chatsy://`, pruebas POSIX reales antes de habilitar Linux (C-01).
8. Cambio de letra de unidad/renombre de raíz entre preparación, swap y recuperación; espacios/Ñ/Unicode/rutas largas Windows; helper redescubre raíz por ruta relativa/hashes.
9. Colisiones case-insensitive y nombres reservados Windows; límites FAT32/exFAT USB (tamaño de archivo/volumen, sin symlinks/POSIX; Linux sin exec → rechazar), volumen removido/solo lectura.
10. Vectores §11.2 completos + canal/anti-downgrade/high-water + Authenticode `Valid`/unsigned/self-signed/expired en Windows; `UpdaterBackupService` separado y sin reutilizar `LegacyBackupManager`/`dataReset`.

### 11.4 Evidencia mínima de entrega de EXTRA

- Pruebas unitarias/integración ejecutadas en Windows (failpoints, filesystem real/temporal) y Linux (contenedor/CI; Linux real solo tras C-01).
- Pruebas manuales documentadas en SSD/USB físicos, segunda PC/VM limpia, cambio de letra/renombre, backup/migración/rollback, Norton; capturas/logs sanitizados sin datos personales.
- Informe `docs/chatsy/IMPLEMENTATION_NATIVE_UPDATER_EXTRA.md` con: archivos creados/modificados, contratos implementados, reutilización de primitivas v0.2.3/v0.2.4 justificada, comandos/pruebas ejecutados y resultados reales, limitaciones no probadas y bloqueadores restantes. No declarar pruebas no ejecutadas.

---

## 12. Prerrequisitos y bloqueadores para habilitar (owner / EXTRA)

- **A-02 Authenticode:** certificado/HSM/cloud opciones evaluadas en [SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md); provisión de secretos en environment `chatsy-release`; implementación de hook con nombres CHATSY (`CHATSY_WIN_CERT_*`) y verificación `Valid`; sin esto **Stable bloqueado**. No contratar ni generar certificados en esta misión.
- **Llave Ed25519:** el propietario ejecuta ceremonia de generación/custodia/rotación/revocación descrita en `SIGNING_AND_KEY_MANAGEMENT.md`; publica `docs/release/chatsy-release-public-key.pem` y proporciona `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` al environment protegido; registra `keyId` y llave de recuperación offline. No se genera ni almacena ninguna llave privada en esta misión.
- **Canal público:** decidir repo público vs repo/canal público de releases aprobado; configurar URLs base de canal/descargas, descriptor `chatsy-channel-<channel>.json` firmado y publicación controlada sin exponer tokens.
- **SemVer:** EXTRA actualiza `build-portable-zip.mjs`/preflight/version checks y valida artefactos beta/dev; `chatsy-release.yml` bloquea tags pre-release mientras siga siendo solo estable.
- **Linux C-01 y POSIX DIESEL F-04:** validación real Ubuntu x64/ROG Ally X, pruebas POSIX de durabilidad/symlinks/modos y decisión de firma Linux antes de prometer updater Linux estable.
- **Validación de campo:** USB/SSD físicos, cambio de letra/renombre, otra PC/VM limpia, backup/migración/rollback, failpoints, Norton; sin declarar completado lo no probado.
- **Distribución/seguridad:** `OWNER_BLOCKERS_MATRIX.md` y `FIRST_PUSH_CHECKLIST.md`; workflows no activos, sin push/publicación; revisión legal N-07 y R-01/R-02 pendientes de decisión.
- **Gobernanza:** ninguna activación/publicación se realiza en esta misión; `CHATSY_APP_UPDATES_ENABLED` permanece `false` hasta autorización expresa del propietario y cierre de controles.

---

## 13. Mapa de hallazgos DIESEL incorporados

| Hallazgo DIESEL | Sección de esta especificación |
|---|---|
| DIESEL_AUDIT_V023 §7: autorización para iniciar solo detrás de flag; no publicar | Prerrequisitos/§1.2/§12; encabezado y estado |
| Primitivas `fs.ts` limitadas, symlinks, fsyncDir no-op, rename no exportado, restorePromotion no reutilizable | §1.3 (tabla) y §4.2/§4.3 |
| Cuarentena/dataReset y retención; no borrar única copia/backups referenciados | §1.3, §4.2, §4.5, §5, §11.3 |
| `LegacyBackupManager` no es backup completo; bóveda separada | §1.3 y §5 (UpdaterBackupService) |
| 10 pruebas DIESEL (inventario, transacción+rollback, helper, symlink/reparse, backup/migración, terminación, Linux, letra/Unicode, FAT32/exFAT/case, vectores) | §11.2 y §11.3 (1–10) |
| Vectores de seguridad (firma inválida/ausente, keyId desconocido/revocado, hash/size, HTTP, traversal, zip bomb, downgrade, canal, unsigned stable) | §2.3, §6, §11.2, §11.3.10 |
| Windows vs POSIX (fsync dir, locks, modes, reparse, case, FAT/exFAT) | §7, §9.1–§9.3 |
| Downgrade/replay y separación Stable/Beta/Dev | §2.3, §8, §11.1 |
| DIESEL_AUDIT_V024 F-01 privacidad/logs | §6 (logs sin secretos/telemetría) |
| DIESEL_AUDIT_V024 F-04 POSIX/Linux pendiente | §1.2, §9.2, §12 (C-01/F-04) |
| DIESEL_AUDIT_V024 F-02 replay MCP | Fuera de alcance del updater; no se mezcla con esta spec |
