# DIESEL — MISIÓN 015-C — Reauditoría focalizada del Native Updater v0.3.1

## TL;DR

**Veredicto: APPROVED WITH CONDITIONS para continuar la validación física controlada de CHATSY DRIVE en copias de prueba aisladas. POS-015-01, POS-015-02, POS-015-03 y POS-015-04: CLOSED. No se encontró ningún BLOCKER nuevo directamente relacionado con las correcciones.**

El artefacto v0.3.1 es íntegro y coincide con el tamaño/SHA-256/SHA-512 declarados. Reejecuté independientemente las pruebas del updater (98/98), las sondas originales y nuevas sondas negativas sobre copias desechables. Las cuatro correcciones atacan la causa real, no solo el síntoma:

- **POS-015-01 CLOSED:** el backup v2 incluye ahora todas las raíces de usuario, directorios vacíos, modos, mtime y SQLite/WAL/SHM. Mi sonda original recuperó los nueve archivos, incluidos `user-files`, `user-notes`, `exports` y `unknown-top-level`; una sonda adicional con SQLite real en WAL confirmó que el rollback devuelve la base a `ORIGINAL-HEALTHY-DATA`, descarta la escritura de la versión fallida y conserva ésta y archivos nuevos en cuarentena recuperable.
- **POS-015-02 CLOSED:** la autoridad de pruebas por entorno ya no existe en el runtime main del artefacto oficial. `enabled` depende solo del flag compilado `false`; feed y claves productivas están fijados en código (vacíos hasta provisión del propietario). Repetí las variables maliciosas contra las funciones reales: no alteran enabled, URL ni claves. El escaneo de `app.asar` confirma ausencia de esos marcadores en `out/main`; sólo queda la cadena histórica `CHATSY_UPDATER_DEV_TEST` dentro del texto de notas de release en `renderer/release-metadata.js`, sin lectura ni autoridad ejecutable.
- **POS-015-03 CLOSED:** existe `state.json` atómico con `maxHealthyVersion` monótono. Mi descriptor firmado con `minimumUpdaterVersion=99.0.0` fue rechazado con `MINIMUM_UPDATER_VERSION_UNMET` solicitando sólo descriptor y su firma, **antes** de manifiesto, firma del manifiesto o ZIP. El estado ausente/corrupto falla cerrado; un rollback fallido no adelanta el agua y permite reintentar; un commit saludable sí la avanza y el replay se rechaza.
- **POS-015-04 CLOSED:** el helper reautentica descriptor/manifiesto Ed25519 y compara cada archivo extraído con el ZIP autenticado. Mi prueba propia con `LEEME.txt` y `SHA256SUMS.txt` modificados de forma coordinada fue rechazada (`AUTH_INVALID`, «Extracted file does not match authenticated ZIP»). La sustitución de un helper por bytes distintos del mismo tamaño fue rechazada (`HELPER_FAILED`); mi sonda de hardlink `nlink=2` ahora lanza `APP_TREE_MODIFIED`.

La autorización es **exclusivamente para validación física con copias desechables, datos sintéticos/descartables y releases de prueba firmadas por el harness aislado**. No habilita el actualizador productivo, no valida una firma Authenticode real y no autoriza publicar releases. Los gates productivos conocidos permanecen.

| Campo | Resultado |
| --- | --- |
| Responsable | DIESEL |
| Producto | CHATSY STUDIO v0.3.1 |
| Commit objetivo | `b5393e94f113d7643b8a83b161b0a46783b868a8` |
| Base de la revisión | `5b120c7c79e3aed70f9af864ff71168fb2162ba5` (v0.3.0) |
| Ventana | 2026-12-20, 22:26–22:32 UTC aproximadamente |
| Integridad del ZIP | **VERIFIED / PASS** |
| POS-015-01..04 | **4 CLOSED, 0 PARTIALLY CLOSED, 0 OPEN** |
| Nuevos BLOCKER relacionados | **NINGUNO** |
| Validación física controlada CHATSY DRIVE | **AUTORIZADA con las condiciones y límites de §6** |
| Activación productiva / distribución pública | **NO AUTORIZADA por esta reauditoría** |

## 1. Matriz de cierre

| ID | Original 015-A | Corrección verificada | Evidencia independiente DIESEL | Estado |
| --- | --- | --- | --- | --- |
| POS-015-01 | Backup sólo cinco raíces, sin modos/directorios; rollback no restaurada datos de usuario omitidos | Backup schema v2 de todo `chatsy-data` menos exclusiones documentadas; directorios vacíos, modes/mtime, SQLite WAL/SHM; cuarentena total y restauración verificada | Sonda original ahora restaura 9/9; sonda SQLite WAL recupera base original y cuarentena; `hardening`/`helperTransaction` oficiales pasan | **CLOSED** |
| POS-015-02 | `CHATSY_UPDATER_DEV_TEST=1` y feed/clave por entorno empaquetados habilitaban autoridad efímera | Config de producción sin lectura de entorno ni `testMode`; autoridad fijada/inyección explícita solo en harness; helper CLI sin failpoints por entorno | Probe unitario independiente con variables maliciosas; escaneo `app.asar`; evidencia de arranque oficial con entorno malicioso | **CLOSED** |
| POS-015-03 | Sin state/maxHealthyVersion; `minimumUpdaterVersion` ignorado | `state.ts` atómico, min-updater aplicado antes de manifiesto, watermark tras health, fail-closed/replay/rollback | Sonda firmada 99.0.0 rechazada y lista de URLs; estado corrupto/ausente, secuencia rollback/retry/commit/replay probada; suites state/feed/engine/helper verdes | **CLOSED** |
| POS-015-04 | Helper confiaba en SHA256SUMS mutable; reutilizaba helper por tamaño; hardlinks aceptados | Reautenticación Ed25519 y ZIP autenticado; SHA-256 helper; rechazo hardlink/enlaces; revalidación antes de rename | Coordinated tamper propio rechazado; helper mismo tamaño alterado rechazado; hardlink nlink2 rechazado; suites hardening98 incluidas | **CLOSED** |

## 2. POS-015-01 — Respaldo y recuperación: CLOSED

### 2.1. Repetición literal de la sonda original

Reutilicé mi sonda de 015-A sobre el helper real v0.3.1 y un directorio temporal desechable con nueve archivos sintéticos en `profile`, `home`, `config`, `credentials`, `logs`, `user-files`, `user-notes`, `exports` y `unknown-top-level`. Después del backup se simuló que la versión nueva había sobrescrito esos archivos y se ejecutó `restoreDataBackup` real.

- El nuevo `backup-manifest.json` enumeró **9/9 archivos**, incluidos los cuatro dominios antes omitidos.
- Campos del archivo de manifiesto: **`relative`, `size`, `sha256`, `mode`, `mtimeMs`**.
- `restoredFiles:9`; los nueve contenidos volvieron exactamente a los originales. En particular, `user-files/important.txt` volvió a `ORIGINAL-USER-FILE`, `user-notes/journal.md` a `ORIGINAL-USER-NOTE`, `exports/report.md` a `ORIGINAL-EXPORT` y `unknown-top-level/keepsake.txt` a `ORIGINAL-UNKNOWN-USER-DATA`. El defecto original ya no se reproduce.

### 2.2. Sonda independiente adicional: SQLite WAL/SHM, cuarentena y metadatos

Creé una base SQLite real con `journal_mode=WAL`, `wal_autocheckpoint=0`, tabla `records` y fila `ORIGINAL-HEALTHY-DATA`, manteniendo la conexión abierta durante el backup. También creé `user-files/note.txt`, un directorio vacío `empty-user-dir` y archivos en `profile/Data`. Resultados reales:

- Antes del backup existían simultáneamente `cherrystudio.sqlite`, `cherrystudio.sqlite-shm` y `cherrystudio.sqlite-wal`.
- El manifiesto es **schema 2**, `complete:true`, cuatro archivos y cuatro directorios; `empty-user-dir` está incluida; `sqliteFiles` declara la base principal y el inventario contiene **base + WAL + SHM**.
- La versión nueva actualizó la base en WAL a `NEW-FAILED-VERSION-DATA`, cambió la nota a `NEW-FAILED-VERSION-NOTE` y creó `user-files/new-failed-dir/created.txt`.
- Después del rollback real, la consulta SQLite a la base restaurada devolvió **`ORIGINAL-HEALTHY-DATA`**, la nota volvió a `original-user-note`, y `empty-user-dir` sigue existiendo.
- El **modo del archivo restaurado coincide** (`0o100666`) antes/después. El `mtime` se restauró con precisión de milisegundo (véase residual en §5).
- `recoveryPath` devuelto: `chatsy-data/recovery/diesel-v031-sqlite`. En esa cuarentena quedaron conservados `profile/Data/cherrystudio.sqlite`, `user-files/note.txt` y `user-files/new-failed-dir/created.txt`, es decir la versión fallida y los archivos creados por ella no se borraron.
- El respaldo bajo `chatsy-data/backups/pre-update/...` **sigue existiendo** tras el rollback.

### 2.3. Exclusiones, consistencia e interrupciones

- `BACKUP_EXCLUDED_TOP_LEVEL` es exactamente `updates`, `backups`, `recovery`, `temp`, `crashDumps`. Las tres primeras son estado/destinos del updater que causarían recursión o contaminación del snapshot; `temp` y `crashDumps` son transitorios y la especificación §5 permite excluirlos. No se excluyen `user-files`, `user-notes`, `exports`, `home`, `config`, `credentials`, `logs` ni otros nombres de usuario: mi sonda de nombre desconocido lo confirma. El respaldo previo no se borra ni se incluye recursivamente.
- El helper sigue esperando el proceso anterior y adquiriendo lock exclusivo antes de copiar; `copyFileVerified` hashea y comprueba origen/destino, y la verificación posterior recorre el conjunto exacto de archivos/directorios, hashes, tamaños y modos. `runApply` verifica antes de operar y persiste `backupManifestSha256`.
- `restoreDataBackup` cuarentena el árbol actual no excluido antes de restaurar; persiste `recoveryPath`/`dataQuarantineComplete` antes de copiar el respaldo y la verificación final comprueba inventario restaurado. La suite oficial `hardening.test.ts` (#512) ejercita rollback repetido/recovery y `helperTransaction.test.ts` cubre failpoints e idempotencia; **98/98 tests del updater pasaron en mi ejecución aislada**, incluidos los de backup/rollback. No detecté una regresión bloqueante en el flujo interrumpido dentro del modelo de amenazas documentado.

**Cierre:** **CLOSED.** La omisión de datos personales y metadatos que motivó el BLOCKER está corregida y reproducida como corregida.

## 3. POS-015-02 — Frontera de confianza productiva: CLOSED

### 3.1. Código y artefacto oficial

- `config.ts:29-38`: `isNativeUpdaterRuntimeEnabled(compiledFlag)` devuelve únicamente `compiledFlag === true`; `resolveUpdaterFeedConfig()` no toma `process.env`, usa `DEFAULT_CHANNEL_BASE_URL` y las tablas compiladas `PINNED_RELEASE_PUBLIC_KEYS`/`REVOKED_RELEASE_KEY_IDS`, vacías en el candidato.
- `PortableUpdateService.ts`: ya no existe `isUpdaterTestMode` ni lectura de variables `CHATSY_UPDATER_DEV_TEST`; `enabled` nace de `CHATSY_APP_UPDATES_ENABLED` (`false`). El estado/IPC/UI no exponen `testMode`.
- **Escaneo independiente del `app.asar` v0.3.1 real** (20,498 entradas, 279 JS main, versión `0.3.1`): en `out/main/*.js` hay **0 apariciones** de `CHATSY_UPDATER_DEV_TEST`, `CHATSY_UPDATER_TEST_FEED_BASE_URL`, `CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64` y `chatsy-dev-test`. Tampoco hay `BEGIN ENCRYPTED PRIVATE KEY`, RSA/OpenSSH private key ni marcadores de clave productiva. `CHATSY_APP_UPDATES_ENABLED` aparece en catálogos i18n; no es una fuente de autoridad y el flag fuente es `false`.
- **Observación de precisión, no bloqueante:** el escaneo de todo el asar encontró una aparición textual de `CHATSY_UPDATER_DEV_TEST` en `/out/renderer/release-metadata.js`, dentro de las notas históricas de release que describen qué se eliminó («removed CHATSY_UPDATER_DEV_TEST...»). Es contenido informativo, no una lectura de entorno ni una ruta ejecutable, y no aparece en main. Conviene no confundir un escaneo literal de todo el bundle con el escaneo del runtime; no reduce la seguridad de esta frontera.

### 3.2. Repetición independiente con entorno malicioso

En una prueba Vitest propia sobre el código real fijé `CHATSY_UPDATER_DEV_TEST=1`, `CHATSY_UPDATER_TEST_FEED_BASE_URL=https://attacker.invalid/feed` y `CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64` sintética. `isNativeUpdaterRuntimeEnabled(false)` fue **false**, `resolveUpdaterFeedConfig()` devolvió la URL GitHub fija, `publicKeys={}` y revocaciones vacías; el flag true sólo se comportó como flag compilado. La prueba independiente pasó.

La evidencia dinámica oficial registra el lanzamiento real del ejecutable extraído con esas variables: onboarding/UI completaron, se cerró limpiamente y el `state.json` normal quedó `{currentVersion:"0.3.1",maxHealthyVersion:"0.3.1",lastTransactionId:null,lastHealthyRelease:null}` sin `testMode`; no se creó transaction, helper ni staging y los logs no mencionaron el feed alternativo. El JSON aportado coincide con el hash declarado y tiene **51/51 aserciones**. No reejecuté esa GUI completa yo mismo; sí el escaneo del artefacto y las funciones reales de configuración.

### 3.3. Harness separado

La autoridad del helper se construye en `renderHelperScript`/`writeHelperBundle` con parámetro explícito. En producción `productionHelperAuthority()` usa las llaves fijadas (vacías); las pruebas inyectan las efímeras. `spawnUpdaterHelper` calcula y verifica hashes del script/ejecutable, y elimina del entorno del hijo cualquier variable `CHATSY_*UPDATER_*`; el CLI ya no acepta failpoints/key/feed por flags. Las pruebas de frontera y el código revisado confirman que el harness sintético no es alcanzable desde el artefacto de distribución.

**Cierre:** **CLOSED.** No existe autoridad funcional de pruebas seleccionable por entorno en el binario oficial. La cadena en notas históricas es inocua.

## 4. POS-015-03 — Anti-replay y mínimo de updater: CLOSED

### 4.1. Reproducción de la sonda `minimumUpdaterVersion=99.0.0`

Construí un release fixture válido, firmado Ed25519 con clave de prueba, `version 0.3.1`, canal stable y descriptor con `minimumUpdaterVersion='99.0.0'`. Instrumenté el cliente HTTP real para registrar cada URL solicitada. Llamé `checkForUpdate` con el código v0.3.1 y `currentVersion='0.3.0'`:

- Resultado: excepción con código **`MINIMUM_UPDATER_VERSION_UNMET`**.
- URLs solicitadas: exactamente `chatsy-channel-stable.json` y `chatsy-channel-stable.json.sig.json` (descriptor y firma, necesarios para autenticar el mínimo).
- **No se solicitó** el manifiesto, su firma ni el artefacto ZIP. La prueba independiente pasó. El rechazo ocurre antes de consumir/descargar contenido, como exige el campo.
- `engine.ts` vuelve a llamar `assertCandidateAgainstState` antes de ofrecer, descargar e instalar; `feed.ts` aplica el mínimo del descriptor; el helper lo reimpone al autenticar el staged release.

### 4.2. Persistencia, monotonicidad y fail-closed

`state.ts` implementa schema estricto en `chatsy-data/updates/state.json`, escritura atómica durable, `currentVersion`, `maxHealthyVersion`, canal, `lastTransactionId/Phase`, fechas y `lastHealthyRelease`. En mis sondas directas:

1. Árbol temporal limpio: consultar candidato antes de inicializar lanza **`STATE_MISSING`**. `confirmHealthyInstallation(root,'0.3.1')` siembra `currentVersion=0.3.1`, `maxHealthyVersion=0.3.1`.
2. Se reemplaza state por `{broken`: `readUpdaterState` es corrupto, el candidato lanza **`STATE_CORRUPT`** y `confirmHealthyInstallation` responde `blocked-corrupt` sin sobrescribir los bytes corruptos.
3. Secuencia de rollback fallido y retry: con estado saludable `0.3.0`, `recordRolledBackTransaction` de un intento fallido `0.3.0→0.3.1` conserva el agua en `0.3.0`; `assertCandidateAgainstState` permite reintentar `0.3.1`.
4. Commit saludable `0.3.1`: `recordCommittedTransaction` eleva `maxHealthyVersion` a `0.3.1`; un candidato `0.3.1` se rechaza con **`REPLAY_FORBIDDEN`**. Otro rollback no adelanta el agua y no borra la identidad histórica cuando corresponde.
5. Las suites oficiales `state.test.ts`, `feed.test.ts`, `engine.test.ts`, `helperTransaction.test.ts` y `hardening.test.ts` pasan en mi ejecución. Cubren además cambios de canal (dev<beta/rc<stable), corrupción, historial que impide resembrar, manipulación de journal y rollback legítimo.

El helper lee el mismo estado y exige estado OK, `transaction.fromVersion === state.currentVersion` y `toVersion > state.maxHealthyVersion`. La app sólo registra commit tras health ok posterior a bootstrap+IPC; un arranque fallido no debería avanzar `maxHealthyVersion`. La evidencia dinámica oficial deja agua `0.3.0` tras rollback fallido y avanza a `0.3.1` sólo tras reintento y commit real; los JSON muestran la transacción final `committed`. No se apreció una incoherencia bloqueante journal/estado/versión instalada.

**Cierre:** **CLOSED.** La sonda original ya no se reproduce: ahora hay rechazo previo al manifiesto y un estado durable que impide replay/downgrade. La limitación de que un atacante con control total del volumen puede alterar app+estado+journal es la del modelo de amenazas documentado, no una regresión de esta corrección.

## 5. POS-015-04 — Helper y TOCTOU: CLOSED

### 5.1. Sondas originales repetidas

| Sonda original | Resultado v0.3.1 reproducido por DIESEL |
| --- | --- |
| Archivo extraído + `SHA256SUMS.txt` local modificados coordinadamente | **Rechazado.** Creé un ZIP autenticado con `LEEME.txt` original y su `SHA256SUMS.txt`; el árbol extraído tenía ambos archivos sustituidos coherentemente. `verifyZipExtractedTree` real lanzó **`AUTH_INVALID`**: «Extracted file does not match authenticated ZIP: LEEME.txt». Ya no se confía en el checksum local |
| Sustitución del helper por otro del mismo tamaño | **Rechazada.** `writeHelperBundle` real copió el ejecutable; cambié un byte manteniendo exactamente el tamaño (100,523,336 bytes). `verifyHelperBundle` lanzó **`HELPER_FAILED`**: «Helper executable was substituted or modified» |
| Hardlink `nlink>1` en inventario | **Rechazado.** Repetí el script `fs.linkSync` con dos nombres/hashes en `SHA256SUMS.txt` local; `verifyInventoryMatchesTree` lanzó **`APP_TREE_MODIFIED`**: «Inventory file has unauthorized hardlinks». El otro uso de `readInventory` en el helper es el árbol antiguo y va inmediatamente seguido de esta verificación; el inventario del árbol nuevo se deriva del ZIP autenticado |

### 5.2. Cadena de autenticación nueva

- El motor persiste bytes crudos de descriptor/firma y manifiesto/firma bajo `staging/<tx>/authority/`, y journaliza hashes/identidades del artefacto y claves. El helper `authenticateStagedRelease` valida autoridad compilada no vacía, algoritmo/keyId/revocación, firma Ed25519 sobre bytes exactos, nombres de archivo/canal/versión, y enlaza journal ↔ manifiesto firmado ↔ state durable y mínimo de updater. Rechaza autoridad ausente/no autorizada/revocada.
- Verifica que `authority`, `download` y `extracted` estén bajo el staging real de la transacción; artefacto regular no hardlink con tamaño/SHA-256/SHA-512 iguales al manifiesto firmado. El parser ZIP propio en CJS deriva hashes de cada entrada descomprimida y compara el conjunto exacto de archivos extraídos contra ellas, incluyendo rechazo de enlaces/hardlinks; `SHA256SUMS.txt` local deja de ser raíz de verdad.
- `swapApplication` recibe el inventario autenticado; revalida cada archivo contra su hash justo antes de moverlo y rechaza hardlinks/symlinks. Las mutaciones adicionales de manifiesto, journal, paquete, rutas, autoridad revocada y enlaces están cubiertas por `hardening.test.ts`; las diez suites del updater pasaron **98/98** en mi clon aislado.
- `writeHelperBundle` y `verifyHelperBundle` calculan SHA-256 real del ejecutable fuente y script renderizado, replican y verifican tras escribir; `spawnUpdaterHelper` vuelve a verificar antes de lanzar. Ya no se reutiliza sólo por tamaño.
- Las pruebas oficiales verifican además aborto seguro sin cambios de app/datos, journal `failed`, y la evidencia dinámica oficial registra fallos de swap/rollback con recuperación idempotente. Mi sonda de backup confirmó además que los datos previos quedan restaurados y los nuevos en cuarentena.

### 5.3. Ventanas residuales OS/local

Sigue existiendo el intervalo inevitable entre el último hash y el rename/ejecución si un atacante local **concurrente con escritura en el volumen y la cuenta** modifica el archivo en ese instante. Revalidar justo antes del uso y prohibir hardlinks/enlaces reduce la ventana, pero no equivale a control de acceso del SO; un atacante que puede reemplazar ejecutable/helper antes de ejecutarlo no se contiene criptográficamente desde el propio proceso. Esto coincide con el modelo de amenazas declarado en docs y no fue una explotación demostrada contra la corrección. Clasificación **BACKLOG / riesgo aceptado**, no BLOCKER. En Linux/TAR.GZ la verificación criptográfica del helper queda **PLATFORM PENDING C-01**; en Windows x64 la ruta ZIP es la validada.

**Cierre:** **CLOSED.** Las tres causas originales fueron corregidas y las sondas originales ya no tienen éxito.

## 6. Autorización de validación física y gates productivos

### Autorización expresa

**Se autoriza a DIESEL/equipo de validación a iniciar la validación física de CHATSY DRIVE, limitada a copias de prueba aisladas del artefacto v0.3.1, datos de prueba desechables/sintéticos y releases simuladas firmadas con claves efímeras del harness de pruebas.** Puede ejecutarse en el medio físico o copia controlada, incluyendo pruebas de actualización, rollback, cambio de ruta/letra y apagados, siempre que no se use el CHATSY DRIVE real del usuario ni datos personales y no se active el updater de producción.

Esta autorización se basa en: los cuatro BLOCKER originales CLOSED, ausencia de BLOCKER nuevo directamente relacionado, integridad del artefacto y evidencia dinámica consistente. **No autoriza** habilitar `CHATSY_APP_UPDATES_ENABLED`, publicar, firmar un release real, provisionar claves productivas, ni considerar las pruebas sintéticas como homologación de producción. Los pendientes de campo/firma/legal no deben convertirse en nuevas misiones innecesarias antes de esta validación controlada.

### Gates que siguen pendientes para activar producción

- Provisión del propietario de clave(s) Ed25519 reales y feed público aprobado; hoy las tablas fijadas están vacías, por lo que el binario oficial falla cerrado ante cualquier intento de actualización. Este vacío es esperado y no un defecto nuevo.
- Authenticode: el `CHATSY STUDIO.exe` v0.3.1 extraído sigue **NotSigned**. La validación dinámica de EXTRA usó correctamente un verificador Authenticode **simulado** para candidatos de prueba; eso no es firma Authenticode real ni valida Stable productivo. Sigue A-02 RELEASE BLOCKER, no reproche al código de prueba.
- Linux real/TAR.GZ, FAT32/exFAT, permisos limitados, USB/SSD físico, segunda PC/VM limpia, Norton en entorno limpio, proveedores reales y revisión legal: **PLATFORM PENDING / gates de release**, no nuevos BLOCKER de ingeniería.
- El fallo preexistente de `chromiumFlags.test.ts` y los dos de `AiService.test.ts` son deuda histórica ajena; no se exige resolverlos para autorizar esta validación controlada.

## 7. Integridad y resultados independientes v0.3.1

| Comprobación | Resultado |
| --- | --- |
| ZIP | `dist\CHATSY-STUDIO-0.3.1-win-x64-portable.zip`, **449,495,914 bytes**, mtime2026-12-20T21:00:38.367Z |
| SHA-256 | **`6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`**, igual al esperado/checksum/RELEASE |
| SHA-512 | **`77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`**, coincide con `SHA512SUMS-0.3.1.txt` |
| Checksums externos | SHA-256 de `SHA256SUMS-0.3.1.txt`: `57b86db0338e4a028fb360d7da084392e9c7efb40e7418c486dd2daaeec8489c`; de `SHA512SUMS-0.3.1.txt`: `95c53a0953a9022e557157de844a88874d871f4c4fb5e92bb98b15c8300a1124` |
| Extracción independiente Python | **1,702 entradas =1,401 archivos +301 directorios; 1,115,796,706 bytes**;0 rutas inseguras/duplicados/symlinks/cifrado/CRC malo |
| Manifiesto interno | `SHA256SUMS.txt` con1,400 entradas, **1,400/1,400 hashes válidos**, sin archivos extra/missing |
| `app.asar` |20,498 entradas,279 JS main, versión interna **0.3.1**, nombre/producto/licencia coherentes, `chatsy-portable.json` formato1, sin `chatsy-data` ni `app-update.yml`; **NotSigned** |
| Históricos | SHA-256 recalculados: v0.2.4 `9278a21a…cab2ad`, v0.3.0 `f3b1bd37…4891ef`, sin cambio; no se escribió ningún artefacto |
| Evidencia oficial | `native-updater-validation.json` bytes13,780 SHA-256 **`328d609c50bcc2bab6e687868db50e3ab5a6291d7c8b545fbf2f700dca5e6de9`**, `status PASS`,51/51 aserciones,0 fallos; sidecar coincide. `dynamic-update-031.json` bytes7,469 SHA-256 `3ceb430a6bcad63e99c08657196430562a2e0a11174ef527d76de737a0caf6fa`, PASS26/26; no reejecuté su GUI completa |
| Pruebas oficiales updater | **10 archivos, 98 passed,0 failed**: archive, engine, feed, hardening, health, helperTransaction, network, plan, productionBoundary, state |
| Shared updater | **2 archivos,21 passed** |
| Scripts hardening | **2 archivos,8 passed** |
| Pruebas negativas propias | **6/6** pasaron confirmando las correcciones: helper mismo tamaño, ZIP vs árbol coordinado, mínimo99, estado ausente/corrupto, rollback/retry/commit/replay, entorno malicioso sin efecto |
| Sondas helper propias | Backup original9/9 restaurados; SQLite WAL/SHM y cuarentena correctos; hardlink rechazado. Resultados/logs temporales en `%TEMP%\CHATSY_AUDIT_014B_DIESEL_001\v031-*` |
| `chromiumFlags.test.ts` | Reejecutado: **11 passed,1 failed** (Linux Wayland). Diff v0.3.0→v0.3.1 de prueba e implementación vacío, preexistente ajeno |
| `AiService.test.ts` | Reejecutado: **220 passed,2 failed** (CherryIN imagen png/webp y mensaje localizado). Diff vacío, históricos ajenos |
| Banderas | `CHATSY_VERSION='0.3.1'`, `CHATSY_APP_UPDATES_ENABLED=false`, `CHATSY_TELEMETRY_ENABLED=false` en fuentes; no se activó workflow/clave productiva |

## 8. Riesgos residuales y limitaciones

- **BACKLOG:** `mtime` de archivos restaurados se redondea a milisegundo (mi sonda observó diferencia sub-milisegundo de ~0.43 ms); contenido/hash/modo y directorios son correctos. No afecta integridad práctica ni ejecución. La precisión nanométrica no debe bloquear el roadmap.
- **BACKLOG / modelo de amenazas:** última ventana TOCTOU entre rehash y rename/ejecución ante atacante local concurrente con control del volumen; aceptada y documentada, no se reclamó atomicidad imposible. Hardlinks, symlinks, sustituciones de archivos/helper y checksum coordinado sí se rechazan.
- **PLATFORM PENDING:** Linux/TAR.GZ helper, permisos/POSIX reales, FAT32/exFAT, cambio letra físico, energía/interrupción en hardware real. Los failpoints y copias Windows no sustituyen esas pruebas; por eso precisamente se autoriza la siguiente validación física controlada.
- **Limitación de esta reauditoría:** no reejecuté por GUI el recorrido oficial de51 aserciones ni el harness dinámico26; inspeccioné sus JSON/hash y ejecuté independientemente las suites/aislados y sondas arriba. No usé claves ni datos reales, no probé red pública real/certificados productivos. La autorización es acotada; no es una auditoría general nueva del producto.
- El literal `CHATSY_UPDATER_DEV_TEST` en notas históricas de release-metadata es texto inerte. Si se desea un gate de escaneo literal de todo el asar, podría excluir ese archivo o limpiar notas (BACKLOG cosmético); no existe ruta por entorno en main.

## 9. Dictamen final

| Dimensión | Veredicto |
| --- | --- |
| POS-015-01 Backup/rollback | **CLOSED** |
| POS-015-02 Frontera productiva | **CLOSED** |
| POS-015-03 Anti-replay/mínimo updater | **CLOSED** |
| POS-015-04 Helper/TOCTOU | **CLOSED** |
| Nuevos BLOCKER directamente relacionados | **Ninguno** |
| Integridad del artefacto v0.3.1 | **VERIFIED / PASS** |
| Validación física controlada CHATSY DRIVE | **AUTORIZADA** con copias aisladas y datos descartables, según §6 |
| Activación del updater productivo / release público | **NO AUTORIZADA**; persistir gates de llaves reales, feed, Authenticode y campo/legal |
| Veredicto final de la misión | **APPROVED WITH CONDITIONS — los cuatro BLOCKER están cerrados** |

**ALWAYS PORTABLE. ALWAYS UPDATED. ALWAYS YOURS.** El checkout activo quedó intacto y limpio en `b5393e94f113d7643b8a83b161b0a46783b868a8`.
