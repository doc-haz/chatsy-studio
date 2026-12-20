# CHATSY STUDIO v0.3.1 — Resolución de hallazgos DIESEL de seguridad y transacción (MISIÓN 015-B)

- **Fecha:** 2026-12-20.
- **Rama:** `chatsy-development`.
- **Base:** v0.3.0, commit `5b120c7c79e3aed70f9af864ff71168fb2162ba5` (sobre v0.2.4 `223be735082e0280b364bd12d42679bc1210cabc`).
- **Fuente obligatoria:** `C:\Azuara\CHATSY_AUDITS\DIESEL_AUDIT_V030.md` (MISIÓN 015-A), leída íntegramente y reproducida de forma independiente sobre copias desechables antes de modificar código.
- **Objetivo:** cerrar íntegramente los cuatro BLOCKER POS-015-01..04 sin ampliar alcance ni activar el actualizador, workflows o releases.
- **Artefacto objetivo:** `dist/CHATSY-STUDIO-0.3.1-win-x64-portable.zip`.
- **Estado de distribución:** `CHATSY_APP_UPDATES_ENABLED=false`, sin claves privadas productivas, sin push, sin publicación y con los históricos v0.1.2..v0.3.0 intactos.

## TL;DR

**Los cuatro BLOCKER quedaron corregidos en código, con regresiones independientes, artefacto v0.3.1 verificable y validación dinámica aislada.** El actualizador sigue **deshabilitado** en distribución y no existe autoridad de prueba en el binario oficial; las claves públicas de producción siguen vacías hasta que el propietario las provisione. El dictamen de aceptación final corresponde a la reauditoría focalizada de DIESEL.

| ID | Hallazgo auditado | Causa raíz | Corrección principal | Resultado |
|---|---|---|---|---|
| **POS-015-01** | Respaldo/rollback solo cubría cinco raíces, sin modos/directorios y perdía datos de usuario de nivel superior | `BACKUP_ROOTS = ['profile','home','config','credentials','logs']` en `apply-update.cjs`; manifiesto sin `mode`/directorios; rollback movía solo esas raíces | Respaldo integral v2 de todo `chatsy-data` excepto `updates/`, `backups/`, `recovery/`, `temp/`, `crashDumps/`; archivos/directorios desconocidos, modos/mtimes, SQLite/WAL/SHM con cierre coordinado; cuarentena completa en `recovery/<tx>/`; restauración y verificación byte a byte | **PASS** — regresiones `helperTransaction.test.ts`, `hardening.test.ts`: `user-files`, `user-notes`, `exports`, desconocidos, modos, WAL/SHM, bloqueo de archivo, rollback repetido |
| **POS-015-02** | `CHATSY_UPDATER_DEV_TEST=1` y feed/clave de prueba por entorno empaquetados en el binario oficial | `config.ts` leía `CHATSY_UPDATER_DEV_TEST`, URL de feed y clave PEM del entorno; `PortableUpdateService` habilitaba el motor y el estado/UI exponían `testMode` | Runtime de producción sin variables de entorno para activar/feed/clave; autoridad fijada en código (`PINNED_RELEASE_PUBLIC_KEYS` vacío); eliminado `testMode` de estado/UI/IPC; arnés aislado inyecta claves sintéticas explícitamente; `app.asar` escaneado | **PASS** — `productionBoundary.test.ts` y validación dinámica: app oficial arranca con entorno malicioso, crea estado normal sin `testMode`, no crea transacción/helper/staging ni contacta feed alternativo; 0 marcadores prohibidos en `app.asar` |
| **POS-015-03** | Sin `state.json`/`maxHealthyVersion`; `minimumUpdaterVersion` ignorado; replay posible | No existía estado durable; `feed.ts` solo comparaba versión actual y `minimumVersion`; no había reglas de transición de canal explícitas | `state.ts` atómico (`currentVersion`, `maxHealthyVersion` monótono, canal, última transacción e identidad saludable); actualización solo tras health check; `minimumUpdaterVersion` aplicado antes de consumir el manifiesto y revalidado antes de descargar/instalar; replay/downgrade rechazados; orden `dev < beta/rc < stable`; estado ausente/corrupto fail-closed; rollback legítimo preserva agua | **PASS** — `state.test.ts`, `feed.test.ts`, `engine.test.ts`, `helperTransaction.test.ts`, `hardening.test.ts`: sonda `minimumUpdaterVersion=99.0.0` rechazada sin pedir manifiesto, replay, corrupción, transición de canal, rollback/retry |
| **POS-015-04** | Helper confiaba en `SHA256SUMS.txt` mutable; reutilizaba helper por tamaño; aceptaba hardlinks; TOCTOU staging/journal | Sin reautenticación del ZIP firmado dentro del helper; comparación por `size` en `helper.ts`; `verifyInventoryMatchesTree` no comprobaba `nlink` | Helper reautentica descriptor/manifiesto Ed25519 con autoridad embebida, enlaza journal/estado/manifiesto/ZIP, verifica SHA-256/SHA-512 del paquete y compara cada archivo extraído contra el ZIP firmado (nunca contra `SHA256SUMS.txt`); helper ejecutable/script verificados por SHA-256; rechazo de hardlinks/symlinks/reparse points/sustituciones; revalidación antes de cada rename | **PASS** — `hardening.test.ts` + `productionBoundary.test.ts`: 13 mutaciones coordinadas (archivo+checksum, manifiesto, firma, journal, paquete, hardlink, junction, rutas), helper del mismo tamaño, helper hardlinkeado, autoridad no autorizada/revocada; aborto seguro y datos/app intactos |

**Veredicto de implementación:** los cuatro BLOCKER tienen corrección verificable y evidencia reproducible; queda pendiente la reauditoría independiente de DIESEL y los gates de propietario ya conocidos (clave/feed de producción, Authenticode A-02, Linux real C-01, hardware físico/segunda PC/VM/Norton, proveedores reales y revisión legal N-07).

## 1. POS-015-01 — Full Data Backup & Rollback

### 1.1 Causa raíz reproducida

La sonda independiente sobre `apply-update.cjs` real creó datos en las cinco raíces históricas y también en
`user-files/`, `user-notes/`, `exports/` y `unknown-top-level/`. `createDataBackup` generó un manifiesto de
solo cinco entradas con `{relative,size,sha256}` (sin modos ni directorios) y, tras restaurar, los cuatro
dominios de usuario omitidos conservaron el contenido modificado por la versión nueva.

### 1.2 Corrección implementada

- **Respaldo integral (`createDataBackup`, manifiesto schema v2):** recorre todo `chatsy-data` con
  `lstat` sin seguir enlaces, rechaza symlinks/reparse points, hardlinks (`nlink > 1`), archivos especiales
  y cambios de origen durante la copia. Excluye explícitamente solo `updates/`, `backups/`, `recovery/`,
  `temp/` y `crashDumps/`. Registra:
  - `entries[]`: `relative`, `size`, `sha256`, `mode`, `mtimeMs`;
  - `directories[]`: `relative`, `mode`, `mtimeMs` (incluye directorios vacíos);
  - `exclusions`, `sqliteFiles`, `summary`, `platform`, `complete:true`, `transactionId`, versiones.
- **Consistencia SQLite/WAL/SHM:** el helper espera la salida del proceso anterior (`--wait-pid`) y
  adquiere lock exclusivo antes del snapshot; copia los archivos de base de datos y sus sidecars `-wal`/
  `-shm` como parte del árbol completo. La regresión con `better-sqlite3` en modo WAL confirma que el
  respaldo contiene `.sqlite`, `.sqlite-wal` y `.sqlite-shm` y que el rollback restaura la base a su fila
  original, descartando la fila de la versión nueva.
- **Verificación antes de operar:** `verifyDataBackup` valida schema v2, identidad de transacción,
  exclusiones, inventario exacto de archivos y directorios, ausencia de enlaces/hardlinks, tamaños,
  SHA-256, modos y SHA-256 opcional del manifiesto (`backupManifestSha256` persistido en el journal).
  `runApply` y `rollbackApplication` verifican el respaldo antes de operaciones destructivas.
- **Rollback completo (`restoreDataBackup`):** mueve **todas** las entradas actuales no excluidas de
  `chatsy-data` (archivos y directorios desconocidos creados o modificados por la versión fallida) a
  `chatsy-data/recovery/<transactionId>/` (con sufijo único ante colisión, sin sobrescribir), restaura
  directorios/archivos desde el respaldo con copia verificada y metadatos, y verifica el árbol restaurado
  completo (conteos, tamaños, hashes y modos). La fase `rolling-back` persiste `recoveryPath` y
  `dataQuarantineComplete` para reanudación idempotente; el respaldo permanece disponible.
- **Aborto fail-closed:** si el respaldo no puede crearse o verificarse (archivo bloqueado, hardlink,
  symlink, error de copia, falta de espacio), `runApply` marca `failed` antes de `swapApplication` y no
  modifica la app ni los datos de usuario. El planificador de espacio `plan.ts` mide el árbol completo
  con las mismas exclusiones (siempre se presupuesta el respaldo integral).

### 1.3 Regresiones y evidencia

- `src/main/updater/__tests__/helperTransaction.test.ts`: respaldo verificado con las nuevas raíces y
  directorio vacío; rollback restaura `profile`, `config`, `credentials`, `logs`, `user-files`,
  `user-notes`, `exports`, `unknown-top-level` y `empty-user-dir`; cuarentena conserva archivos nuevos;
  rollback repetido/idempotente; failpoints durante backup/swap/rollback.
- `src/main/updater/__tests__/hardening.test.ts`: snapshot completo antes/después; modificación,
  eliminación, creación y borrado de directorio por la versión fallida; cuarentena completa; respaldo
  permanece; SQLite WAL/SHM restaurado; archivo bloqueado con `FileShare.None` en Windows aborta antes de
  tocar app/datos; hardlink en árbol de datos aborta con `BACKUP_FAILED`.
- `src/main/updater/__tests__/plan.test.ts`: estimación de respaldo incluye el árbol completo.
- Validación dinámica aislada: respaldo v2 con todos los archivos sembrados (incluidos `user-files`,
  `user-notes`, `exports`, desconocidos y nivel superior), restauración byte a byte y cuarentena de la
  versión fallida.

### 1.4 Límites residuales

- El snapshot asume cierre coordinado de la app (`--wait-pid` + lock); un proceso externo que escriba
  SQLite durante el respaldo queda fuera del modelo de confianza local.
- `updates/`, `backups/`, `recovery/`, `temp/` y `crashDumps/` se excluyen por diseño (updater/transitorios
  o destinos que no deben recursionarse); el resto de `chatsy-data` se incluye siempre.
- Espacio libre físico, USB/SSD real, FAT32/exFAT y cambios de volumen entre PCs siguen pendientes de
  validación de campo.

## 2. POS-015-02 — Production Trust Boundary

### 2.1 Causa raíz reproducida

El binario oficial v0.3.0 contenía `CHATSY_UPDATER_DEV_TEST`, `CHATSY_UPDATER_TEST_FEED_BASE_URL` y
`CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64`; con `CHATSY_UPDATER_DEV_TEST=1` habilitaba el motor aunque
`CHATSY_APP_UPDATES_ENABLED=false` y aceptaba feed/clave del entorno del lanzador. El estado y la UI
exponían `testMode`.

### 2.2 Corrección implementada

- `src/main/updater/config.ts`: eliminadas `isUpdaterTestMode`, las variables de entorno y el campo
  `testMode` del contrato. `isNativeUpdaterRuntimeEnabled(compiledFlag)` solo devuelve el flag compilado;
  `resolveUpdaterFeedConfig()` no recibe entorno y devuelve `PINNED_RELEASE_PUBLIC_KEYS` /
  `REVOKED_RELEASE_KEY_IDS` fijados en código (vacíos en este candidato).
- `src/main/services/PortableUpdateService.ts`: sin lecturas de entorno; `enabled` deriva únicamente de
  `CHATSY_APP_UPDATES_ENABLED` (constante `false`); no existe rama de modo prueba.
- `src/shared/updater/{types,ipcSchemas}.ts`, `src/renderer/pages/settings/AboutSettings/PortableUpdaterPanel.tsx`:
  retirado `testMode` del estado/UI; no queda control de interfaz que active autoridad de actualización.
- `src/main/updater/helper.ts` y `apply-update.cjs`: la autoridad del helper se inyecta como JSON al
  renderizar el script en `writeHelperBundle(root,{authority})`; en producción el servicio pasa la
  autoridad fijada por el motor (vacía hasta provisión del propietario). El CLI del helper no acepta
  flags ni variables de entorno para failpoints, claves o feed; el filtrado de entorno usa un patrón que
  no reenvía variables `CHATSY_*UPDATER_*` al hijo.
- **Arnés aislado:** las pruebas y el validador dinámico construyen el motor y el helper inyectando
  explícitamente un par Ed25519 sintético efímero en memoria (`createTestKeys` / `createDetachedEd25519SignatureFile`).
  No se persiste ni commitea ninguna clave privada; `updater-simulation.mjs` sigue generando fixtures
  sintéticos `testOnly:true` con clave pública únicamente.

### 2.3 Regresiones y evidencia

- `src/main/updater/__tests__/productionBoundary.test.ts`: con variables maliciosas en `process.env`,
  `isNativeUpdaterRuntimeEnabled(false)===false`, `resolveUpdaterFeedConfig()` no contiene feed/clave de
  ataque y `PINNED_RELEASE_PUBLIC_KEYS` está vacío; escaneo estático de `config.ts`,
  `PortableUpdateService.ts` y `engine.ts` sin marcadores prohibidos; script de helper por defecto con
  autoridad vacía y sin inyección implícita; inyección explícita de prueba funciona.
- `app.asar` oficial v0.3.1: 0 apariciones de `CHATSY_UPDATER_DEV_TEST`,
  `CHATSY_UPDATER_TEST_FEED_BASE_URL`, `CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64`, `chatsy-dev-test`,
  `isUpdaterTestMode` y `CHATSY_UPDATER_` en `out/main/*.js`.
- Validación dinámica: arranque del ejecutable oficial con las tres variables maliciosas; la app completa
  onboarding/UI, crea `state.json` normal (`currentVersion`/`maxHealthyVersion=0.3.1`, sin `testMode`), no
  crea transacción/helper/staging y los logs no mencionan el feed alternativo. Cierre limpio.
- `scripts/__tests__/chatsy-015-updater-hardening.test.ts` sigue verificando `CHATSY_APP_UPDATES_ENABLED = false`
  y el hook Authenticode exclusivo CHATSY.

### 2.4 Límites residuales

- Sin clave pública de producción, cualquier intento de aplicar una actualización en el binario oficial
  falla cerrado (`AUTH_INVALID`), coherente con el actualizador deshabilitado.
- La protección de frontera de entorno no pretende detener a un atacante local que controle el volumen y
  ejecute su propio binario/helper; ver modelo de amenazas §5.

## 3. POS-015-03 — Persistent Anti-Replay

### 3.1 Causa raíz reproducida

No existía `chatsy-data/updates/state.json`; un descriptor firmado con `minimumUpdaterVersion:'99.0.0'`
era aceptado por un updater 0.2.4 y ofrecía 0.3.0; no había `maxHealthyVersion` ni defensa contra replay.

### 3.2 Corrección implementada

- **Estado durable (`src/main/updater/state.ts`):** `chatsy-data/updates/state.json` atómico
  (`atomicWriteJsonDurable`, temp+fsync+rename) con schema estricto:
  `schemaVersion:1`, `currentVersion`, `maxHealthyVersion` monótono, `channel`, `lastTransactionId`,
  `lastTransactionPhase`, `lastHealthyAt`, `updatedAt` y `lastHealthyRelease` (`version`, `channel`,
  `transactionId`, `manifestSha256`, `artifactSha256`, key ids opcionales).
- **Actualización solo tras salud:** `maxHealthyVersion` avanza únicamente en
  `recordCommittedTransaction`/`recordStateAfterCommit` tras el marcador de salud `ok` emitido después de
  bootstrap+IPC; en arranque normal `confirmHealthyInstallation` siembra un árbol limpio o confirma la
  versión saludable. `recordRolledBackTransaction` mantiene `maxHealthyVersion` y registra la transacción
  fallida, permitiendo reintentar el mismo candidato.
- **`minimumUpdaterVersion`:** validado en `feed.ts` contra `currentVersion` real inmediatamente después de
  verificar/parsear el descriptor y **antes de solicitar el manifiesto**; revalidado en
  `engine.downloadUpdate` e `installUpdate` y en `authenticateStagedRelease` del helper. Código
  `MINIMUM_UPDATER_VERSION_UNMET`; el manifiesto no se descarga/consume si no se cumple.
- **Replay y downgrade:** `evaluateUpgradeRules` recibe `maxHealthyVersion` y rechaza candidatos ≤ agua
  confirmada (`REPLAY_FORBIDDEN`); el motor relee el estado antes de ofrecer, descargar e instalar. El
  helper exige `transaction.fromVersion === state.currentVersion` y
  `toVersion > maxHealthyVersion`. Un candidato fallido no avanza el agua y puede reintentarse.
- **Transiciones de canal explícitas:** orden `dev < beta/rc < stable` (`versions.ts` y helper);
  cada canal solo acepta su versión correspondiente; cualquier cambio de canal (con confirmación) exige
  un candidato estrictamente mayor que la versión instalada y que `maxHealthyVersion`. Ejemplos cubiertos:
  `0.4.0-dev.2 → 0.4.0-beta.1` permitido; `0.4.0-beta.1 → 0.4.0` (Stable del mismo core) permitido;
  `0.4.0-beta.1 → 0.4.0-dev.9` y `→ 0.3.9` rechazados.
- **Ausente/corrupto/incompatible:** `readUpdaterState` devuelve `missing`/`corrupt`; el motor falla
  cerrado (`STATE_MISSING`/`STATE_CORRUPT`) antes de I/O de red. `confirmHealthyInstallation` no recrea
  estado si hay evidencia de historial de updater (`transaction.json`, backups, staging, rollback,
  helper, health, lock, log) ni sobrescribe estado corrupto. `recordCommittedTransaction`/
  `recordRolledBackTransaction` cuarentenan copia `state.corrupt-*.json` antes de reescribir solo en
  commit saludable o rollback legítimo.
- **Rollback legítimo:** `rollbackApplication` no se bloquea por estado corrupto; restaura app/datos y
  registra `rolled-back` conservando el agua histórica. La recuperación preboot sigue disponible.

### 3.3 Regresiones y evidencia

- `src/main/updater/__tests__/state.test.ts`: siembra en árbol limpio, bloqueo con historial/corrupto,
  commit/rollback, cuarentena de estado corrupto, `minimumUpdaterVersion=99.0.0`, replay, degradación y
  transiciones Stable/Beta/Dev.
- `feed.test.ts`: sonda de descriptor firmado con `minimumUpdaterVersion=99.0.0` rechazada sin pedir el
  manifiesto ni el ZIP; replay con `maxHealthyVersion`.
- `engine.test.ts`: estado corrupto/ausente falla cerrado sin peticiones HTTP; replay rechazado antes de
  descargar; cambio de agua tras staging bloquea `installUpdate` sin preparar helper; descriptor con
  mínimo 99 rechazado.
- `helperTransaction.test.ts` / `hardening.test.ts`: commit actualiza estado; rollback conserva agua y
  permite retry; helper rechaza estado ausente/corrupto o `fromVersion` manipulado.
- Validación dinámica: estado `0.3.0` → rollback mantiene `maxHealthyVersion=0.3.0` → reintento 0.3.1 →
  health check empaquetado avanza a `0.3.1`; journal/estado sin rutas absolutas.

### 3.4 Modelo de amenazas y límites del estado anti-replay

`state.json` es una defensa en profundidad local contra downgrade accidental, instalación de un árbol
antiguo, replay de un manifiesto ya superado y consumo de contratos futuros (`minimumUpdaterVersion`). No
es una frontera criptográfica frente a un atacante con control total del volumen/cuenta que pueda
modificar simultáneamente el árbol de aplicación, el estado, el journal y ejecutar su propio helper; en
ese modelo el sistema operativo y la cuenta ya están comprometidos. La firma Ed25519 del descriptor/
manifiesto y Authenticode (cuando exista certificado) siguen siendo las fronteras criptográficas. Un
estado ausente con historial o corrupto es fail-closed; el rollback autorizado proviene del journal de una
transacción fallida, nunca de un candidato del feed.

## 4. POS-015-04 — Helper & TOCTOU Hardening

### 4.1 Causa raíz reproducida

1. El helper leía `extracted/SHA256SUMS.txt` y verificaba el árbol contra ese archivo mutable; modificar un
   archivo y su checksum local pasaba.
2. `helper.ts` reutilizaba el ejecutable auxiliar si `existing.size === sourceStats.size`, sin hash.
3. `readInventory`/`verifyInventoryMatchesTree` aceptaban archivos con `nlink=2` (hardlinks).

### 4.2 Corrección implementada

- **Vinculación criptográfica de autoridad (`authenticateStagedRelease`):**
  - El motor escribe en `staging/<tx>/authority/` los bytes crudos y firmas del descriptor y manifiesto
    (`descriptor.json`, `descriptor.sig.json`, `manifest.json`, `manifest.sig.json`) y persiste en el
    journal hashes/key ids/artefacto.
  - El helper renderizado contiene la autoridad pública fijada en código (vacía en producción; inyectada
    explícitamente en pruebas/arnés). Rechaza si no hay claves autorizadas.
  - Verifica sobre bytes exactos las firmas Ed25519 de descriptor y manifiesto (schema/alg/keyId/file/
    sha256/revocación), valida estrictamente sus gramáticas, y enlaza journal ↔ manifiesto firmado
    (`toVersion`, `channel`, `artifactName/size/sha256/sha512`, `manifestSha256`, `descriptorSha256`,
    key ids) y journal ↔ estado durable (`fromVersion === currentVersion`, `toVersion >
    maxHealthyVersion`, `minimumUpdaterVersion`).
  - Exige `staging/<tx>/{authority,download,extracted}` como directorios reales sin symlinks/reparse en
    componentes; artefacto regular sin hardlinks, tamaño/SHA-256/SHA-512 contra el manifiesto firmado.
  - **Verificación del árbol extraído contra el ZIP firmado:** parser ZIP propio en CJS (sin confiar en
    `SHA256SUMS.txt`) que valida directorio central, límites, cifrado, symlinks, duplicados, CRC-32 y
    nombres; descomprime cada entrada en streaming, calcula su SHA-256 y compara byte a byte contra el
    archivo extraído; exige conjunto exacto de archivos, sin hardlinks (`nlink > 1`), symlinks ni
    especiales. El inventario usado por `swapApplication` se deriva de esas entradas autenticadas.
  - Revalidación inmediata antes de mover: cada archivo nuevo se re-hashea contra el inventario autenticado
    justo antes del rename; cada archivo antiguo se verifica (regular, `nlink=1`, hash) antes de moverlo.
- **Integridad del helper:** `writeHelperBundle`/`verifyHelperBundle` calculan SHA-256 del ejecutable
  fuente y del script renderizado; recopian si el hash/tipo difiere y verifican tras escribir; rechazan
  symlinks, hardlinks y sustituciones aunque tengan el mismo tamaño. `spawnUpdaterHelper` reverifica
  justo antes de lanzar. El helper CLI no expone flags/variables de failpoint; los failpoints solo son
  invocables programáticamente por pruebas/arnés.
- **Enlaces y colisiones:** `fs.ts`/`plan.ts`/helper rechazan hardlinks (`nlink > 1`) y symlinks/reparse
  points en inventarios, árboles, respaldos y staging; `swapApplication` verifica colisiones con archivos
  desconocidos antes de mover; `rollbackApplication` restaura/verifica con las mismas reglas.

### 4.3 Regresiones y evidencia

`src/main/updater/__tests__/hardening.test.ts` cubre, con copias desechables y aserciones de preservación
de app y datos:

1. **Archivo + checksum locales modificados coordinadamente** → `AUTH_INVALID`, sin swap ni cambios de
   datos.
2. **Manifiesto/descriptor/firma alterados** (bytes, firma inválida, clave no autorizada/revocada) →
   `AUTH_INVALID`.
3. **Journal manipulado** (`artifactSha256`, `manifestSha256`, `fromVersion`) → `AUTH_INVALID`.
4. **Paquete ZIP alterado** → mismatch SHA contra manifiesto firmado → `AUTH_INVALID`.
5. **Hardlinks (`nlink=2`)** en inventario, árbol extraído, árbol antiguo y árbol de datos → rechazo
   (`APP_TREE_MODIFIED`/`BACKUP_FAILED`/`AUTH_INVALID`); sonda directa `readInventory`/
   `verifyInventoryMatchesTree` reproduce el hallazgo DIESEL y ahora lanza error de hardlink.
6. **Sustitución de rutas tras validación inicial** (directorio `authority` o `extracted` reemplazado por
   junction/symlink) → `AUTH_INVALID`.
7. **Helper sustituido por bytes del mismo tamaño**, script alterado o hardlink al helper → rechazo
   (`HELPER_FAILED` / `/substituted|modified|hardlink/`); `writeHelperBundle` repara copia alterada y
   `verifyHelperBundle` confirma SHA-256 contra el binario en ejecución.
8. **Autoridad no autorizada o revocada** → `AUTH_INVALID`; datos/app intactos; journal `failed`.
9. **TOCTOU en motor (`engine.test.ts`):** modificación de archivo extraído y modificación coordinada
   archivo+`SHA256SUMS.txt` son rechazadas por `verifyExtractedTreeMatchesZip` antes de `installUpdate`.

### 4.4 Riesgos residuales OS/local

- Queda una ventana mínima entre el último hash y el rename/uso de un archivo si un atacante local
  concurrente con escritura en el volumen modifica el archivo en ese intervalo; se mitigó revalidando en
  el punto de uso e impidiendo enlaces/hardlinks, pero no se sustituye el control de acceso del sistema
  operativo. Un atacante con privilegios/cuenta del usuario puede reemplazar el helper o el árbol antes de
  la ejecución; el modelo asume que la cuenta y el SO no están comprometidos.
- La verificación criptográfica del helper para TAR.GZ/Linux queda pendiente de la validación POSIX real
  C-01 (Linux no se declara soportado); en Windows x64 la ruta ZIP está implementada y probada.
- Los failpoints programáticos viven en el módulo CJS para permitir inyección de fallos en pruebas; no son
  accesibles por CLI, entorno ni UI en el binario distribuible.

## 5. Validación integral y evidencia

- **Suites oficiales y regresiones:** **190 passed, 0 failed** en 18 archivos del alcance:
  main updater **98 passed** (10 archivos, incluidas `state.test.ts`, `hardening.test.ts`,
  `productionBoundary.test.ts` y las 7 suites oficiales ampliadas), shared updater **21 passed**
  (2), scripts hardening **8 passed** (2), renderer AboutSettings + useDoctorController **29 passed**
  (2) y doctor `provider.test.ts` + IPC `app.test.ts` **34 passed** (2). Detalle en
  `NATIVE_UPDATER_VALIDATION.md` y `RELEASE_V031.md`.
- **Validación dinámica aislada Windows x64:** `portable-tools/validate-native-updater-031.mjs` +
  arnés `dynamic-update-031.ts`: **PASS, 51 aserciones, 0 fallos**, reporte
  `native-updater-validation.json` SHA-256
  `328d609c50bcc2bab6e687868db50e3ab5a6291d7c8b545fbf2f700dca5e6de9` (sidecar coincidente) y
  subreporte dinámico **PASS, 26 aserciones, 0 fallos**. Incluye actualización real de copias
  v0.3.0 → v0.3.1 sobre el ZIP oficial; fault injection en swap y rollback; recuperación idempotente;
  rollback con datos modificados/eliminados/creados y cuarentena; reintento; commit con health check
  de la app empaquetada (tx `853764ac-40f6-422e-a13d-ddd5d9e79688`, estado `0.3.1`); inventarios
  completos comparados; lanzamiento oficial con entorno malicioso; `app.asar` 20,498 entradas/279 JS
  con 0 marcadores prohibidos; fixture de release simulada `0.3.2-dev.1`; 0 procesos residuales.
  Evidencia en `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-031\evidence\`.
- **Fallos históricos preexistentes reproducidos y preservados:** `chromiumFlags.test.ts`
  **11 passed, 1 failed** (Linux Wayland; archivos idénticos a la base) y `AiService.test.ts`
  **220 passed, 2 failed** (expectativas en inglés frente a mensajes localizados; deuda histórica).
  No se ocultaron ni se deshabilitaron pruebas.
- **Evidencias y checkpoints:** `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-031\evidence\`,
  `...\portable-tools\validate-native-updater-031.mjs`,
  `...\portable-tools\dynamic-update-031.ts` y checkpoints en `...\chatsy-015b-checkpoints\`.
  Commit local limpio sin push; históricos v0.1.2..v0.3.0 intactos.

## 6. Gates preservados

No se activó el actualizador, workflows ni distribución pública. Siguen pendientes/abiertos: provisión de
clave(s) Ed25519 de producción y feed público aprobado; Authenticode A-02 (`NotSigned`); validación Linux
real C-01 y TAR.GZ/helper POSIX; USB/SSD físico, cambio real de letra de unidad, segunda PC/VM limpia,
Norton en entorno limpio y proveedores reales; revisión legal N-07 y riesgos heredados
(`DIESEL_FINDINGS_RESOLUTION.md`). El propietario debe provisionar las claves antes de habilitar
`CHATSY_APP_UPDATES_ENABLED`.
