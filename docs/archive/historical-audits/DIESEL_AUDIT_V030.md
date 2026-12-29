# DIESEL — MISIÓN 015-A — Auditoría independiente del Native Updater v0.3.0

## TL;DR

**Veredicto técnico: BLOCKED — NO-GO para activar el actualizador productivo y para iniciar todavía la validación física transaccional de CHATSY DRIVE.** El artefacto v0.3.0 es íntegro y coincide con el commit/hashes declarados; las suites oficiales del updater pasan (78/78) y la implementación cubre bien gran parte de firmas, SemVer, descarga, extracción, swap y recuperación. Sin embargo, la auditoría independiente encontró **defectos concretos fuera de las pruebas verdes**, uno de ellos reproducido dinámicamente sobre el helper real:

1. **BLOCKER de integridad/recuperación:** el respaldo previo a migraciones solo copia cinco raíces (`profile`, `home`, `config`, `credentials`, `logs`). Omite `user-files/`, `user-notes/`, `exports/` y cualquier otro dato de usuario de nivel superior, además de no registrar modos. En una prueba independiente, tras un rollback real del helper, los cinco dominios incluidos volvieron a su contenido anterior, pero los archivos de usuario omitidos **quedaron con el contenido modificado por la versión nueva**. El rollback no restaura todo lo que la especificación exige.
2. **BLOCKER de autenticidad:** el ejecutable oficial contiene y obedece `CHATSY_UPDATER_DEV_TEST=1`. Esa variable de entorno activa el motor aunque `CHATSY_APP_UPDATES_ENABLED=false` y le permite aceptar una URL de feed y una clave pública Ed25519 aportadas por quien lanza el proceso. Es un mecanismo de pruebas efímeras empaquetado en el binario de distribución; contradice «el actualizador permanece desactivado» y la especificación de no incluir llave efímera en builds públicos.
3. **BLOCKER de anti-replay/integración:** no existe `chatsy-data/updates/state.json`, ni `maxHealthyVersion`, ni condición de salud persistida que impida repetir un candidato firmado ya superado. Además `minimumUpdaterVersion` se valida en el esquema pero nunca se hace cumplir: una sonda independiente con descriptor firmado válido que exigía `99.0.0` fue **aceptada** por un updater `0.2.4` y ofreció `0.3.0`.
4. **BLOCKER/RELEASE BLOCKER de seguridad de frontera:** la revalidación TOCTOU del helper se apoya en el `SHA256SUMS.txt` mutable del árbol extraído, no en el ZIP firmado; verifica coherencia consigo mismo, no autenticidad. El helper ejecutable ya existente se reutiliza comprobando solo tamaño, no hash; y el inventario acepta hardlinks (`nlink=2` reproducido) pese al rechazo obligatorio. Requieren corrección antes de confiar en staging/helper para una activación real.

Nada de esto reprocha los pendientes ya conocidos de firma productiva, Authenticode, Linux, hardware físico, revisión legal o proveedores. Son defectos nuevos de la implementación auditada que sus pruebas no cubren. No hacen falta misiones infinitas: hay que corregir estos puntos concretos, añadir regresiones y repetir la evidencia acotada. **No se modificó el checkout activo ni ningún artefacto oficial.**

| Campo | Resultado |
| --- | --- |
| Responsable | DIESEL |
| Producto/versión | CHATSY STUDIO v0.3.0 |
| Commit objetivo | `5b120c7c79e3aed70f9af864ff71168fb2162ba5` |
| Base previa | `223be735082e0280b364bd12d42679bc1210cabc` (v0.2.4) |
| Ventana | 2026-12-20, 19:42–19:50 UTC aproximadamente |
| Integridad del artefacto | **PASS / VERIFIED** |
| Implementación Native Updater | **BLOCKED por hallazgos nuevos corregibles** |
| Autorización para iniciar validación física transaccional de CHATSY DRIVE | **NO OTORGADA / HOLD** hasta resolver los BLOCKER y aportar regresiones; no es un juicio sobre la calidad física del hardware |
| Activación productiva | **NO AUTORIZADA** |
| Veredicto final | **BLOCKED** |

## 1. Alcance, método y evidencia reproducible

- Estado inicial y final del checkout activo: rama `chatsy-development`, HEAD `5b120c7c79e3aed70f9af864ff71168fb2162ba5`, sin cambios. El commit objetivo es único respecto de la base v0.2.4 y contiene el release/implementación; antes hay cuatro commits de CI/docs de NOVA/EXTRA. El checkout solo se leyó; las pruebas y sondas se ejecutaron en un clon temporal aislado actualizado a ese commit, con Node26.15.1 real y dependencias existentes del lockfile.
- Se leyeron especificación, implementación, validación, release, gestión de claves y bloqueos. Se inspeccionó el código de producción relevante: contratos/versiones, config, firma, feed, red, extracción, fs, plan, journal, health, engine, helper real `apply-update.cjs`, preboot, servicio y main. No se reabrieron funcionalidades ajenas.
- **Pruebas oficiales reejecutadas por DIESEL:** updater7 archivos **78/78 passed**; shared updater2 archivos **21/21**; scripts hardening2 archivos **8/8**; renderer About/doctor **29/29**; doctor provider **22/22**; `app.test.ts` **12/12**; consumidores `AppUpdaterService*` localizados **56/56**; `chromiumFlags.test.ts` **11 passed,1 failed**. Las cifras oficiales principales se corroboraron en el entorno aislado.
- **Evidencia dinámica de EXTRA:** se leyó `%TEMP%\opencode\portable-val-030\evidence\native-updater-validation.json`, SHA-256 `b40cf6727175951871ab01533303c32edcc44cf15a898c7a729c659db0790f6f`, tamaño25,433 bytes, coincide con el SHA declarado. JSON `status=PASS`, **49/49 aserciones ok**, `failures=[]`; registra lanzamiento, health, swap, rollback/commit y release simulada. No se reejecutó esa GUI completa; su existencia y validez documental se cotejó, pero **no se usó como sustituto de las pruebas independientes de abajo**.
- Pruebas destructivas: únicamente directorios desechables bajo `%TEMP%` generados por sondas propias y eliminados al finalizar. Las sondas propias no se cuentan en las cifras oficiales. Los logs y resultados temporales quedan para trazabilidad; el único entregable nuevo es este informe.

## 2. Integridad del ZIP, versión y trazabilidad — PASS

| Comprobación | Resultado independiente |
| --- | --- |
| ZIP oficial | `dist\CHATSY-STUDIO-0.3.0-win-x64-portable.zip`, **449,460,167 bytes**, mtime2026-12-20T19:29:45.925Z |
| SHA-256 | `f3b1bd37fbf9681a0a42c296c96904b66240783d954c9cae31ed6283184891ef`, idéntico al esperado, `SHA256SUMS-0.3.0.txt` y RELEASE |
| SHA-512 | `4fb192e81d1bf1f3d620e3ada531e5431b7af108cdc40383dcb68469d55cff24ae41971e02773125b9cd121c3c2ee5b2764208cf459548aa8293adcb0e21a18a`, coincide con `SHA512SUMS-0.3.0.txt` y RELEASE |
| Checksums externos | SHA-256 de los archivos de checksums: SHA256 `562ec181aba59ca97b0543857b9042460ef47dad1803d6b3cc147026f08d119b`; SHA512 `482c3a0516a3485f568beb00e31e0397e8da260e190bc5d644f476d5621fea68` |
| Extracción independiente Python `zipfile` | **1,702 entradas =1,401 archivos +301 directorios**, **1,115,603,566 bytes** extraídos/declarados;0 nombres inseguros/duplicados,0 symlinks,0 cifrado,0 CRC fallido |
| Manifiesto interno | `SHA256SUMS.txt`:1,400 entradas; **1,400/1,400 hashes internos verificados**, sin faltantes, sobrantes ni mismatch |
| `app.asar` |20,498 entradas,279 JS main; package interno `name=chatsy-studio`, `version=0.3.0`, `productName=CHATSY STUDIO`, `license=AGPL-3.0-or-later`. `chatsy-portable.json` formato1. Sin `chatsy-data` ni `app-update.yml` en el ZIP |
| Firma del ejecutable | `Get-AuthenticodeSignature` → **NotSigned**. Es A-02 preexistente; impide Stable, no invalida el hash del candidato interno |
| Histórico v0.2.4 | El ZIP anterior conserva SHA-256 `9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad`; la evidencia dinámica lo registra como `sha024Before` y el nuevo no lo modifica |

Los hashes, tamaño, versión empaquetada, estructura y manifiesto son autoconsistentes. **Integridad del artefacto: PASS.** Que el ZIP sea íntegro no valida por sí solo la lógica de actualización.

## 3. Hallazgos nuevos

### POS-015-01 — BLOCKER — Backup pre-migración y rollback omiten datos personales de nivel superior

**Requisito:** `NATIVE_UPDATER_SPEC.md:228-232` exige respaldo completo de datos de usuario antes de migrar, incluyendo profile/home/config/credentials/logs **u otros datos de usuario**, con inventario, tamaños, SHA-256 **y modos**, `complete` y verificación; el rollback debe restaurar app y datos conservando copia de recuperación. Criterios §11.1: chatsy-data y archivos desconocidos preservados.

**Código:** `src/main/updater/helper/apply-update.cjs:18` fija `BACKUP_ROOTS = ['profile','home','config','credentials','logs']`. `createDataBackup` (`:440-495`) recorre solo esas raíces; `verifyDataBackup` (`:498-524`) solo admite esas raíces; `restoreDataBackup` (`:526-568`) solo mueve/restaura esas raíces. No existen `user-files`, `user-notes`, `exports`, `recovery`, ni un recorrido seguro de todo `chatsy-data` menos exclusiones. Los datos reales del perfil portable v0.2.4 incluían `user-files/`, `user-notes/` y `exports/`; no son hipotéticos.

**Reproducción independiente DIESEL (helper real, directorio desechable):** se crearon `chatsy-data` con archivos sintéticos en las cinco raíces incluidas y además en `user-files/important.txt`, `user-notes/journal.md`, `exports/report.md`, `unknown-top-level/keepsake.txt`. Se llamó `createDataBackup(root, transaction)` y `restoreDataBackup(root, txConBackupPath)` exportados por el helper real, simulando que la versión nueva había modificado todos esos archivos antes del rollback.

Resultado real:

| Archivo | Contenido original | Después del rollback |
| --- | --- | --- |
| `profile/Data/conversation.txt` | `old-profile-data` | `old-profile-data` — restaurado |
| `home/note.txt` | `old-home` | `old-home` — restaurado |
| `config/settings.json` | `{"old":true}` | igual — restaurado |
| `credentials/vault.json` | `{"cipher":"old"}` | igual — restaurado |
| `logs/app.log` | `old-log` | `old-log` — restaurado |
| `user-files/important.txt` | `ORIGINAL-USER-FILE` | **`NEW-VERSION-CHANGED-IT` — no restaurado** |
| `user-notes/journal.md` | `ORIGINAL-USER-NOTE` | **`NEW-NOTE-CHANGED` — no restaurado** |
| `exports/report.md` | `ORIGINAL-EXPORT` | **`NEW-EXPORT-CHANGED` — no restaurado** |
| `unknown-top-level/keepsake.txt` | `ORIGINAL-UNKNOWN-USER-DATA` | **`NEW-UNKNOWN-CHANGED` — no restaurado** |

El `backup-manifest.json` real contenía **solo cinco entradas**: `profile/Data/conversation.txt`, `home/note.txt`, `config/settings.json`, `credentials/vault.json`, `logs/app.log`. Cada entrada tenía únicamente `{relative,size,sha256}`: **no se registran `mode` ni directorios**. `restoreDataBackup` informó `files:5`.

**Impacto:** el backup de la app nueva no contiene datos personales fuera de esas cinco raíces. Un fallo de arranque de la nueva versión que haya escrito notas, archivos adjuntos, exportaciones u otros datos dejará esos cambios de la versión fallida junto a la app/DB antiguas restauradas. Puede además quedar inconsistencia entre DB restaurada y archivos nuevos, y no existe restauración pre-migración de esos datos. No afirma que el swap borre esos archivos —no los borra—; el defecto es que **el respaldo y rollback exigidos no los cubren ni restauran**. La evidencia oficial dinámica reporta `backupEntries:4`, consistente con fixtures pequeños que no ejercieron estas raíces.

**Estado:** abierto, **BLOCKER**. Condición de cierre: respaldar de forma consistente todo dato de usuario bajo `chatsy-data` con exclusiones explícitas y seguras de `updates/`, temporales y `crashDumps/`, nunca recursar backups; registrar/verificar hashes,tamaños,modos/directorios aplicables; restaurar el conjunto completo conservando cambios de la versión nueva en `recovery/`; agregar una regresión con `user-files`, `user-notes`, `exports` y un directorio desconocido, además de un fallo antes/después de migración.

### POS-015-02 — BLOCKER — Modo test efímero activable por entorno está empaquetado en el binario oficial

**Requisito:** v0.3.0 se declara con actualizador deshabilitado en distribución; `NATIVE_UPDATER_SPEC.md:152` exige firma obligatoria y «sin llave efímera en builds públicos». La confianza de producción debe estar fijada en el binario, no elegida por variables de entorno del usuario.

**Código y binario real:**

- `src/main/updater/config.ts:25-35`: `isUpdaterTestMode(env) => env.CHATSY_UPDATER_DEV_TEST === '1'`; `isNativeUpdaterRuntimeEnabled(env, compiledFlag) => compiledFlag || isUpdaterTestMode(env)`.
- `:48-69`: con esa variable activa, `CHATSY_UPDATER_TEST_FEED_BASE_URL` y `CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64` definen libremente base del feed y la única clave pública, bajo `keyId='chatsy-dev-test'`, ignorando `PINNED_RELEASE_PUBLIC_KEYS`, que además está vacío (`:15`). El modo también deja `revokedKeyIds` vacío.
- `PortableUpdateService.ts:37-56` obtiene `enabled` y `testMode` de esas funciones/entorno al iniciar el proceso y construye el motor real con verificación Authenticode; en canales Dev/Beta el ejecutable puede estar `NotSigned`/no verificado y se acepta la política no-Stable (`authenticode.ts:55-85`).
- **No es código exclusivo de fuentes/test:** el escaneo independiente de los bundles del `app.asar` oficial v0.3.0 encontró `CHATSY_UPDATER_DEV_TEST` y `CHATSY_UPDATER_TEST_FEED_BASE_URL` y `CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64` empaquetados en `out/main/main.js`; también `chatsy-dev-test` y el marker de release. No requiere una build de desarrollo distinta.

**Impacto:** aunque el flag compilado sea `false`, el binario distribuible puede habilitar el subsistema completo con una variable de entorno y substituir el anclaje de confianza por una clave del llamador. Quien pueda lanzar el proceso con esas variables puede presentar su propio feed HTTPS y candidato firmado con su clave efímera; en canal dev/beta no hay requisito Authenticode válido. Es una puerta de pruebas con autoridad de actualización dentro del producto, no una mera función UI. Puede considerarse riesgo local (requiere control del entorno de lanzamiento), pero invalida las afirmaciones de deshabilitación y el modelo de confianza de producción; no debe enviarse así a distribución pública.

**Estado:** abierto, **BLOCKER**. Condición de cierre: excluir el modo test y las variables de clave/feed del artefacto de distribución (compilación condicional en build de pruebas, o binario separado explícitamente no-publicable); en producción no debe existir ruta por entorno que active el updater ni sustituya `PINNED_RELEASE_PUBLIC_KEYS`. Añadir prueba sobre el bundle empaquetado que confirme ausencia de los símbolos/puertas de test. Hasta entonces la evidencia dinámica obtenida en modo test es valiosa para ingeniería, pero no demuestra seguridad del binario de producción.

### POS-015-03 — BLOCKER — Falta la marca de agua anti-replay y `minimumUpdaterVersion` no se aplica

**Requisito:** `NATIVE_UPDATER_SPEC.md:104-105` obliga a comparar también contra `maxHealthyVersion` persistido y a mantener atómicamente `chatsy-data/updates/state.json` con `currentVersion`, `maxHealthyVersion`, canal, `lastTransactionId` y fecha; se actualiza solo tras commit saludable; estado perdido/dañado ⇒ fail-closed. El descriptor define `minimumUpdaterVersion?` (`:97`).

**Verificado:**

- Búsqueda global en el código de producción: **cero apariciones** de `maxHealthyVersion`, `lastTransactionId`, `state.json` del updater o `minimumUpdaterVersion` fuera del propio contrato Zod. `paths.ts` no define `stateFile`; journal/health solo guardan la transacción/marcador actuales; `completeUpdaterHealthCheck` marca `committed` pero no eleva marca alguna de versión saludable.
- `feed.ts:148-153` llama `evaluateUpgradeRules` únicamente con `currentVersion`, `candidateVersion`, canal y `minimumVersion` de la app. `versions.ts:94-112` solo rechaza candidato ≤ versión actual en ejecución y comprueba la versión mínima **de la aplicación**. El descriptor validado incluye `minimumUpdaterVersion`, pero `checkForUpdate` no lo lee para decidir.
- **Reproducción independiente:** creé un fixture real firmado Ed25519 con descriptor `channel stable`, `latestVersion 0.3.0`, `minimumUpdaterVersion:'99.0.0'` y clave pública de prueba válida. Llamando `checkForUpdate({currentVersion:'0.2.4',channel:'stable',…})` el resultado fue **`DIESEL_MIN_UPDATER_VERSION_ACCEPTED 0.3.0 current=0.2.4 required=99.0.0`**. La prueba independiente pasó confirmando la aceptación; es decir, no se rechazó como exige el campo.

**Impacto:** la única defensa es la versión del ejecutable actual. Si se reinstala/copia una app antigua que aún contiene el updater o el estado se revierte junto al árbol de aplicación, un manifiesto antiguo válidamente firmado y ya superado puede volver a ofrecerse; no hay máximo saludable persistente que lo impida ni estado fail-closed. Un binario antiguo tampoco rechaza un descriptor que declara requerir un updater más nuevo, por lo que puede interpretar un contrato futuro que no comprende. La firma evita contenido no autorizado, no resuelve replay ni compatibilidad de protocolo.

**Estado:** abierto, **BLOCKER de seguridad/integridad de anti-downgrade**. Condición de cierre: implementar state.json durable con `maxHealthyVersion` actualizado solo tras health/commit confirmado; rechazar candidatos ≤ máximo saludable salvo retry no confirmado permitido; fail-closed ante pérdida/corrupción; comprobar `minimumUpdaterVersion` contra versión real del updater antes de consumir manifiesto; pruebas de replay, rollback del árbol, corrupción de estado y versión mínima superior.

### POS-015-04 — BLOCKER — Frontera TOCTOU/helper confía en datos mutables y no exige hashes de helper ni rechazo de hardlinks

Se agrupan tres controles obligatorios de la misma frontera de confianza local (§4.4/§11.2). El modelo de la spec contempla explícitamente archivos del staging alterados, symlinks re-apuntados y hardlinks inesperados; no son ataques arbitrarios fuera de alcance.

1. **El helper no reautentica el árbol extraído contra el ZIP/manifiesto firmado.** `engine.installUpdate()` (`engine.ts:555-582`) valida el ZIP firmado, el árbol y Authenticode antes de cerrar. Pero cuando el helper se ejecuta después del cierre, `swapApplication` (`apply-update.cjs:584-587`) hace `readInventory(extractedDir)`, que toma hashes de `extractedDir/SHA256SUMS.txt` (`:361-380`), y solo verifica que los archivos locales coincidan con ese manifiesto local. No compara contra `artifactSha256`, no reabre/verifica el ZIP firmado ni hay inventario esperado firmado. El journal contiene hashes pero el helper no los usa para autenticar el árbol. Si entre el cierre y el swap se modifica un archivo extraído **y su línea en SHA256SUMS.txt local**, `newInventory` refleja el archivo alterado y el swap lo instala; si se mantiene el hash firmado solo en el ZIP, no se detecta. La prueba oficial de engine denominada TOCTOU modifica un archivo dejando el checksum local intacto; por eso pasa, pero no cubre el vector real de manifiesto local mutable.
2. **Helper preexistente reutilizado por tamaño.** `helper.ts:47-52` solo copia el ejecutable desde `process.execPath` si `existing.size !== sourceStats.size`. Si `chatsy-data/updates/helper/chatsy-updater-helper.exe` ya existe con el mismo tamaño, se reutiliza sin SHA-256, Authenticode ni comprobación de contenido; el script `.cjs` se reescribe pero el ejecutable que interpreta no. Es un binario en directorio de datos escribible y se ejecuta en la siguiente actualización. La spec exige copia verificada fuera del árbol. No se comprobó que el helper oficial se firme o verifique; el código no lo hace.
3. **Hardlinks aceptados.** `verifyInventoryMatchesTree` (`apply-update.cjs:383-395`) y `readInventory` solo exigen `isFile()`, no `nlink===1`; el inventario del helper tampoco guarda modos. Una sonda con `fs.linkSync` creó `binary.dll` y `alias.dll` con `nlink=2`, ambos hashes cubiertos por el SHA256SUMS local; `readInventory` y `verifyInventoryMatchesTree` finalizaron sin error (`void`). La spec §4.4 exige rechazar hardlinks inesperados (`nlink>1`) en árbol app-owned/staging/rollback. Un alias puede modificar contenido tras la verificación y compartir inodo con destinos fuera del árbol.

**Impacto:** la autenticidad Ed25519 del artefacto es sólida en la descarga inicial, pero la cadena de custodia entre terminal y swap no conserva ese anclaje frente a modificación local del staging/helper. En el modelo de la misión esos vectores están expresamente obligados. Se clasifica **BLOCKER de seguridad**; no se afirma que un atacante remoto sin escritura local pueda explotarlo. Debe corregirse antes de una validación con autoridad de producción.

**Condición de cierre:** reautenticar el árbol extraído antes del swap contra el artefacto ZIP cuyo hash está en manifiesto firmado (o inventario derivado de bytes autenticados), y fallar si staging/checksum local diverge; no confiar en el SHA256SUMS del staging como raíz de verdad. Calcular y comparar SHA-256 del helper en cada uso, recopiarlo si difiere, y validar firma según política aplicable. Rechazar `nlink>1` y reparse points en inventario/verificación/swap con pruebas de manipulación posterior al cierre. Si el modelo solo defendiera atacantes remotos, la spec debe cambiarse explícitamente; mientras diga lo contrario, es incumplimiento.

## 4. Áreas verificadas sin nuevo defecto crítico

- **Ed25519 y contrato:** `verifyDetachedEd25519Signature` exige schema estricto, `file`, `sha256` de los bytes sin reserializar, `keyId` conocido/no revocado, clave Ed25519 real y firma verificada con `crypto.verify`; descriptor y manifiesto se verifican separadamente y se enlazan por canal/versión/nombre de archivo. Firma y manipulación de manifiesto están cubiertas por pruebas oficiales; la clave privada de prueba solo se genera efímeramente en fixtures. La debilidad encontrada es la puerta de entorno POS-015-02, no la primitiva criptográfica.
- **SemVer/canales:** parser estricto sin ceros iniciales/build metadata; `channelForVersion` stable/beta(incluye rc)/dev; comparación núcleo/prerelease; rechazo de igual/descendente, canal incorrecto y `minimumVersion` de app. Canal estable exige Authenticode declarado y realmente válido. No se halló un bypass de canal en las rutas revisadas. Las pruebas shared21/21 incluyen estos casos.
- **Descarga:** HTTPS obligatorio sin credenciales/fragmento, redirecciones https validadas con límite, progreso, cancelación, tamaño máximo, `Content-Range` y reanudación con metadata URL/tamaño; el artefacto final se comprueba por tamaño, SHA-256 y SHA-512 contra el manifiesto firmado. La reanudación con prefijo alterado falla el hash final. No se observó una corrupción silenciosa en el código revisado; no se probó contra Internet real.
- **Extracción:** ZIP con parser central-directory propio, límites de entradas/bytes/ratio, CRC, UTF-8 estricto, rechazo de nombres absolutos/traversal/unidades/reservados/duplicados/cifrado/symlinks/hardlinks de entrada; TAR.GZ valida tipos y rutas/límites. Validación del layout portable, docs, marcadores y checksums internos. Pruebas oficiales `archive.test.ts` y `engine.test.ts` forman parte de78/78. La debilidad POS-015-04 es posterior a esta extracción, al confiar en el árbol ya mutable para el swap.
- **Journal, swap, health y rollback:** el helper real mueve archivos app-owned al rollback, instala inventario nuevo, verifica hash de destino, registra `swapping` antes de la acción y `awaiting-first-boot` tras completar; recuperación por versión/health y rollback verificado están implementados y las pruebas oficiales de falpoints/recuperación pasan. `runUpdaterPrebootGate` corre antes de reset/migraciones/servicios. El defecto POS-015-01 es la cobertura del backup/datos y POS-015-04 la autenticidad de su fuente; no se encontró que el swap borre `chatsy-data/` durante una actualización sana.
- **Portabilidad y activación:** rutas relativas y prohibiciones Windows; stage/rollback/backup/helper bajo la misma raíz portable; no `%TEMP%` para persistencia; Unicode/espacios manejados por `path`/validadores; journal usa relativos. La lógica común y fixtures Windows pasan. Cambio real de letra, USB/SSD físico, permisos limitados, locks externos, FAT32/exFAT y Linux real siguen **PLATFORM PENDING** por ausencia de entorno, no convertidos en nueva misión.
- **Fallos/deuda preexistente:** `chromiumFlags.test.ts` se reejecutó: **11 passed,1 failed** (`Linux Wayland` espera llamada individual `enable-features, GlobalShortcutsPortal`; implementación combina la lista). `git diff base→target` de prueba e implementación da exit0 y ambos blobs hash `3402c01a8cde1b7fd3f1f0ebcc4d476fbfef2db5`; es preexistente, ajeno y no bloquea. El fallo no se ocultó ni se modificó la prueba.
- **NOVA/EXTRA, alcance y banderas:** `CHATSY_VERSION='0.3.0'`, `CHATSY_APP_UPDATES_ENABLED=false`, `CHATSY_TELEMETRY_ENABLED=false` en fuentes. Cero cambios en `src/main/services/credentials` y `resources/chatsy-branding`; el diff contiene la implementación y UI del updater, i18n, doctor y pruebas/documentación esperadas, sin pérdida observada de código previo de v0.2.4. Los commits previos de NOVA incluyen la cuarentena de workflows heredados (borrados de `.github/workflows`, con dos workflows CHATSY modificados); DIESEL no activó ninguno ni auditó aquí esa higiene CI, ajena al updater. El artefacto escaneado no contiene una clave privada PEM completa ni `BEGIN ENCRYPTED/RSA/OPENSSH PRIVATE KEY`; las apariciones de `BEGIN PRIVATE KEY` en `main.js`/bundles SDK son cadenas de librerías para formatear/parsear claves, no material secreto. Sí contiene el modo test de POS-015-02. No se generó ninguna clave productiva.

## 5. Resultados independientes y evidencia oficial

| Prueba DIESEL | Resultado |
| --- | --- |
| `src/main/updater/__tests__/*.test.ts` (7) | **78 passed,0 failed** |
| shared `versions.test.ts` + `contracts.test.ts` | **21 passed** |
| scripts `chatsy-014c-hardening` + `chatsy-015-updater-hardening` | **8 passed** |
| renderer AboutSettings + useDoctorController |11 +18 = **29 passed** |
| doctor provider | **22 passed** |
| `ipc/handlers/__tests__/app.test.ts` | **12 passed** |
| `AppUpdaterService*` tres archivos | **56 passed** |
| `chromiumFlags.test.ts` | **11 passed,1 failed** preexistente ajeno |
| Sonda propio backup/rollback real | Reproduce POS-015-01: cinco restaurados, cuatro dominios de usuario omitidos quedaron alterados |
| Sonda propio `minimumUpdaterVersion` firmado | Reproduce POS-015-03: acepta `0.3.0` pese a exigir updater `99.0.0` desde `0.2.4` |
| Sonda propio hardlinks | Reproduce POS-015-04: `nlink=2` aceptado por `readInventory` y `verifyInventoryMatchesTree` |
| Inspección de bundle oficial | `CHATSY_UPDATER_DEV_TEST`, URLs y variable de clave pública de test en `out/main/main.js`; puerta alcanzable en build oficial |
| Integridad independiente ZIP | SHA/tamaño/extracción/manifiesto PASS detallado en §2 |
| Evidencia JSON EXTRA | SHA-256 declarado coincide; `PASS`,49/49,0 failures; GUI no reejecutada por DIESEL |

Las sondas propias fueron pruebas negativas diseñadas para confirmar el defecto; su «passed» significa que la conducta insegura se reprodujo, no que el updater la supere. Los hashes/logs de esas ejecuciones quedan en `%TEMP%\CHATSY_AUDIT_014B_DIESEL_001\` (`v030-backup-probe-result.json`, `v030-hardlink-probe-result.json`, `v030-diesel-feed-probe.log`, `zip-integrity-v030.json`, `asar-marker-scan-v030.json`). No son artefactos oficiales de release.

## 6. Clasificación y condiciones

| ID | Hallazgo | Clasificación | ¿Impide continuar ingeniería interna? |
| --- | --- | --- | --- |
| POS-015-01 | Backup/rollback omite datos de usuario fuera de cinco raíces y modos | **BLOCKER** integridad/recuperación | No impide seguir corrigiendo; sí impide validar rollback con datos reales y activar el updater |
| POS-015-02 | Modo test con clave/feed por entorno empaquetado en binario oficial | **BLOCKER** autenticidad/configuración de producción | No impide pruebas en build de desarrollo aislado; sí impide tratar este binario como producto confiable o publicarlo |
| POS-015-03 | Sin state.json/maxHealthyVersion; minimumUpdaterVersion ignorado | **BLOCKER** anti-downgrade/compatibilidad | No impide corregir; sí impide activación productiva |
| POS-015-04 | TOCTOU sobre SHA256SUMS mutable, helper reutilizado solo por tamaño, hardlinks aceptados | **BLOCKER** seguridad de frontera local | No impide corregir; sí impide afirmar cadena de custodia robusta para activación |
| — | Firma/feed productivos reales ausentes; Authenticode v0.3.0 NotSigned | **RELEASE BLOCKER conocido**, no defecto nuevo | No bloquea ingeniería; sigue impidiendo Stable/publicación |
| — | Linux real, FAT/exFAT, USB/SSD, segunda PC/VM, Norton, proveedores reales | **PLATFORM PENDING** | No bloquea ingeniería ni debe crear misión innecesaria; pendiente de campo |
| — | Mejoras no críticas de robustez de locks/reintentos, cobertura amplia adicional | **BACKLOG** | No debe detener roadmap por sí solo |

**Condiciones para activar el actualizador productivo:** corregir y evidenciar los cuatro BLOCKER; retirar del binario de distribución cualquier puerta de pruebas que permita clave/feed propios; provisión real de llaves Ed25519 y feed público aprobado por el propietario; Authenticode válido para Stable; rerun de regresiones de backup/rollback, anti-replay, manipulación de staging y build oficial empaquetado; más los gates ya conocidos de plataforma/legal/hardware. No se exige cobertura infinita ni convertir pendientes externos en nuevas funciones.

**Autorización para iniciar validación física de CHATSY DRIVE: RECHAZADA TEMPORALMENTE (HOLD).** No se otorga porque una validación transaccional con el código actual puede dejar datos de usuario modificados por una versión fallida fuera del backup y porque el binario oficial permite autoridad de actualización por entorno. Una vez corregidos POS-015-01..04 con regresiones revisables, puede repetirse esta revisión focalizada para habilitarla. Solo cabría autorizar antes una comprobación mecánica no destructiva de hardware con datos desechables y sin ejecutar transacciones de actualización, que no es lo que solicita esta autorización.

## 7. Limitaciones de esta auditoría

- No se reejecutó el recorrido GUI completo ni se repitió la validación dinámica sobre las tres copias del artefacto oficial; se verificó su JSON/hash y se reejecutaron las suites/aislados indicados. La conclusión negativa no depende de esa evidencia GUI, sino de código real y sondas independientes.
- No se probó Internet real, certificados Authenticode reales, firma productiva, Linux, FAT32/exFAT, USB/SSD físico, cambio de letra entre PCs, Norton, VM limpia ni proveedores reales. Los resultados positivos de esos ámbitos no se extrapolan.
- No se hizo una prueba de penetración integral del repositorio ni se auditó de nuevo cada función de NOVA/EXTRA ajena al updater. El foco fueron las áreas obligatorias y los defectos reproducibles de la implementación.
- Las sondas de backup/hardlinks operaron sobre directorios temporales desechables con archivos sintéticos y el helper/exportaciones reales del checkout; se limpiaron al terminar. No se tocaron datos personales ni artefactos oficiales.

**Cierre:** artefacto íntegro, ingeniería prometedora y pruebas verdes, pero **NO APTO todavía para autorización física transaccional ni activación**. Corregir los defectos concretos descritos, aportar regresiones y volver a verificar de forma acotada. El checkout activo quedó limpio en `5b120c7c79e3aed70f9af864ff71168fb2162ba5`.
