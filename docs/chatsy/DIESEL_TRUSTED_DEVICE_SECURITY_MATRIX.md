# MISIÓN 020-A — DIESEL — Matriz de seguridad y contratos de Trusted Device

> **Fecha de corte:** 2026-12-21 (America/Mexico_City). **Candidata:** `mission020-trusted-device` @ `7a04490c9b86c5fec5a97d682cb6784135e4023c`. **Base:** `b5393e94f113d7643b8a83b161b0a46783b868a8`.
> **Dictamen de la matriz: NO ACEPTADA (`BLOCKED`).** Los hallazgos TDA y de higiene están detallados en [DIESEL_TRUSTED_DEVICE_AUDIT.md](DIESEL_TRUSTED_DEVICE_AUDIT.md) y [DIESEL_RELEASE_HYGIENE_AUDIT.md](DIESEL_RELEASE_HYGIENE_AUDIT.md). Esta matriz registra qué se probó, con qué resultado y qué contrato queda incumplido o pendiente.

## 1. Activos, fronteras y supuestos

- **Activos protegidos:** DEK del Credential Vault, contraseña maestra (solo durante el desbloqueo), secretos de proveedor, vault.json, copias/backups cifrados y material de autorización del anfitrión.
- **Fronteras:** main (DEK y criptografía) ↔ renderer (solo estado y fechas); perfil portable (`chatsy-data`) ↔ almacén del anfitrión (`%APPDATA%\\ChatsyStudio\\trusted-devices`); usuario/equipo actual ↔ copia en otro usuario/equipo; almacén del SO (DPAPI/Keychain/Secret Service) ↔ archivo de registro.
- **Lo que TDA no protege (documentado):** malware o keyloggers en la misma sesión, coerciones, administrador del SO, volcados de memoria, copias antiguas del perfil con su autorización antigua y equipos desconectados sin sincronización. TDA es comodidad de autenticación local; no es consentimiento de red, exportación, Taste ni sincronización (021-A H-02).
- **Supuesto de prueba:** las pruebas propias usan un protector sintético AES-GCM de 32 bytes con una clave distinta por instancia y un reloj inyectable. No son una prueba de DPAPI, Keychain, KWallet/Secret Service ni de la app empaquetada.

## 2. Matriz de modalidades

| Modalidad | Persistencia en anfitrión | Comportamiento normal verificado | Expiración | Resultado DIESEL |
|---|---|---|---|---|
| `always_ask` (default) | Ninguna si no había autorización; si existía, debe revocarla | Inicio bloqueado; pide contraseña; no crea archivos en el flujo limpio | N/A | **CUMPLE en flujo limpio.** **NO CUMPLE** si el directorio de autorizaciones está inaccesible: TDA-01. La UI y la API localizan una preferencia `always_ask` tras el fallo. |
| `session` | Ninguna | La DEK vive en memoria del proceso; un manager nuevo no autodesbloquea; `lock()` la borra | Fin del proceso/bloqueo | **CUMPLE** en las pruebas unitarias; misma salvedad de TDA-01 si había una autorización previa inaccesible. `shutdown()` no está conectado al cierre real (TDA-07). |
| `24h` | Registro `<binding>.json` + `trust.token` rotado | Manager nuevo desbloquea en el mismo usuario/equipo/protector | `now >= authorizedAt + 24 h` | **CUMPLE solo con reloj confiable.** Retroceso de reloj reactiva una vencida (TDA-02). AAD ata fechas; la integridad sí se conserva (A-04). |
| `7d` | Igual que 24 h | Igual que 24 h | `now >= authorizedAt + 7 d` | Mismo resultado que 24 h: TDA-02. |
| `until_revoked` | Igual que 24 h, `expiresAt: null` | Manager nuevo desbloquea hasta bloqueo/revocación/cambio de contraseña; duración indefinida por diseño | Solo revocación | **CUMPLE** en pruebas de flujo normal; la revocación falla abierta ante almacén inaccesible (TDA-01) y no hay revocación remota (límite documentado). |

## 3. Escenarios adversariales y resultados

| ID | Escenario | Resultado esperado | Resultado observado | Evidencia | Estado |
|---|---|---|---|---|---|
| S-01 | `initialize()` y `unlock()` sin modalidad; nuevo manager tras bloqueo normal | `always_ask`, sin archivos ni auto-desbloqueo | Observado | `trustedDevice.test.ts:174-190`; suite main 172/1 skip | CUMPLE (simulado) |
| S-02 | `session` y reinicio del manager | Sin archivo; `tryAutoUnlock() === false` | Observado | `trustedDevice.test.ts:192-206` | CUMPLE (simulado) |
| S-03 | `until_revoked`, manager nuevo meses después | Auto-desbloqueo y apertura de secreto | Observado | `trustedDevice.test.ts:208-228` | CUMPLE (simulado) |
| S-04 | 24 h y 7 d, límites `−1 s`, `==` y `+1 ms` | Válido antes; falla en el límite y después | Observado con reloj hacia adelante | `trustedDevice.test.ts:230-273`; `TRUSTED_DEVICE_VALIDATION.md` | CUMPLE con reloj normal; no cubre retroceso |
| S-05 | Bloquear manualmente tras `until_revoked` en condiciones normales | DEK limpia, registro borrado, sin auto-desbloqueo en proceso o reinicio | Observado | `trustedDevice.test.ts:275-295` | CUMPLE (flujo normal) |
| S-06 | Bloqueo manual o `always_ask` con directorio de autorizaciones temporalmente inaccesible | Rotar token y no autodesbloquear después | **No rota; devuelve locked sin error; al restaurar el directorio el manager nuevo autodesbloquea** | Sondas A-08/A-09; `credentialVault.ts:348-383, 442-495, 537-553`; `trustedDevice.ts:244-255, 357-368` | **FALLA — TDA-01 HIGH** |
| S-07 | Registro viejo tras cambio de contraseña maestra | Fallo criptográfico; contraseña anterior rechazada; nueva abre | Observado | `trustedDevice.test.ts:297-327`; sonda A-05 | CUMPLE (simulado) |
| S-08 | Revocar autorización actual, fila individual, `forget_all`, modo estricto | Sin archivos, sin auto-desbloqueo; `always_ask` | Observado en flujo normal | `trustedDevice.test.ts:329-377`; sonda A-03 para el matiz de fila antigua | CUMPLE con la salvedad semántica TDA-06 |
| S-09 | Manipular modalidad, fechas, `wrappedDek`, `protectedWrapKey` o `vaultBinding` | `tryAutoUnlock() === false`; bloqueado | Observado en A-04 | Sondas A-04; `trustedDevice.test.ts:400-431` | CUMPLE (integridad) |
| S-10 | Estado público de un registro manipulado que falla el tag | No presentarse como activo | **`currentAuthorization.status: 'active'` y `unlockMode: '24h'` a la vez que `trustedDeviceError`** | Sonda A-07; `trustedDevice.ts:339-354`; `credentialVault.ts:233-237` | **BRECHA — TDA-05 LOW** |
| S-11 | Registro copiado a otro usuario/equipo con otro protector | No desbloquear; contraseña manual sí | Observado con protector sintético distinto | `trustedDevice.test.ts:433-486` | CUMPLE (simulado; campo pendiente) |
| S-12 | Copia a otra carpeta/letra en el mismo anfitrión/usuario | Conserva autorización; binding no usa ruta | Observado en prueba unitaria | `trustedDevice.test.ts:441-456`; `pathRegistry.test.ts` | CUMPLE (simulado; cambio real pendiente) |
| S-13 | Linux con `basic_text`, `unknown`, backend no listado; prefijo no `v11` | No ofrecer modalidades persistentes; fallar cerrado | Pruebas de política y `protect` lo rechazan; **no hay Linux real** | `trustedDevice.test.ts:591-624`; `trustedDeviceStorage.ts:31-69, 104-109, 128-133` | CUMPLE unitario; campo pendiente |
| S-14 | Protector del SO ausente o falla `protect`/escritura | Bloquear, sin registro parcial, permitir reintento por contraseña | Observado | `trustedDevice.test.ts:379-398, 503-525` | CUMPLE para fallos que se manifiestan como excepción; TDA-01 cubre el fallo silencioso de lectura |
| S-15 | Directorio de autorizaciones convertido en archivo o `protect` falla al crear | Error; sin archivo; estado bloqueado | Observado | Mismo bloque, `trustedDevice.test.ts:515-525` | CUMPLE |
| S-16 | Respaldos cifrados de credenciales y restauración | No incluir ni restaurar autorizaciones de dispositivo | Observado | `credentialVaultService.test.ts` (3 pruebas); suite main | CUMPLE (integración con SQLite simulada) |
| S-17 | Vault v0.3.1 sin `trust` | Abrir con contraseña; no inventar autorización | Observado | `trustedDevice.test.ts:487-501`; sonda A-06 | CUMPLE |
| S-18 | Reloj de pared retrocedido tras vencer 24 h; reloj futuro al crear | Fallar cerrado y pedir contraseña | **Ambos desbloquean** | Sondas A-01/A-02; `trustedDevice.ts:125-133, 296-303, 370-381` | **FALLA — TDA-02 HIGH** |
| S-19 | Revocar fila no actual con mismo `vaultFingerprint` | Según semántica: por fila no debe afectar la actual | **Rota token y revoca también la actual** | Sonda A-03; `credentialVault.ts:668-690` | BRECHA semántica — TDA-06 LOW |
| S-20 | Cierre normal de la aplicación | Limpiar DEK y bloquear | `shutdown()` existe sin invocadores de producción; la DEK no se limpia explícitamente antes de que termine el proceso | Búsqueda en `src/main`; `credentialVault.ts:754-758` | BRECHA de contrato — TDA-07 LOW |
| S-21 | Arranque con transacción de updater/reset/reubicación/restauración pendiente | No usar DEK obsoleto; gates antes de cualquier lectura | No hay prueba; el callback `whenReady` compite con la secuencia de `startApp()` | `main.ts:83-116`; `TRUSTED_DEVICE_VALIDATION.md` no tiene fila E2E | **GAP — TDA-03 MEDIUM** |
| S-22 | Build o ZIP portable con opt-in persistente | Strict portable sin escritura fuera de `chatsy-data` (si H-07 de 019-A es invariante) | La UI no consulta `portable` para deshabilitar radios; `unlock()` no consulta portable | `CredentialVaultPanel.tsx:294-296, 401-404`; `credentialVault.ts:442-495`; `PORTABLE_ARCHITECTURE.md:107-112` | **GAP contractual — TDA-04 MEDIUM** |
| S-23 | Registro con symlink, archivo no regular o > 16 KiB | Rechazar y fallar cerrado | Código `lstat`, `isFile`, límite de 16 KiB | `trustedDevice.ts:231-242`; revisión estática | CUMPLE por inspección; no se probó TOCTOU de FS local |
| S-24 | AAD/fuga de secretos por IPC/estado/logs | Sin contraseña, DEK, blob ni `wrapKey` | Pruebas y revisión; `publicStatus()` elimina `id` | `trustedDevice.test.ts:527-577`; handler `credentialVault.ts:19-51` | CUMPLE en TDA; no cubre higiene de CLI (HYG-01) |

## 4. Sondas independientes DIESEL (harness temporal)

Las sondas se ejecutaron con `CredentialVaultManager.configureForTesting` en directorios temporales y un protector sintético propio (AES-256-GCM, clave aleatoria por instancia). No se usó ningún dato real y el harness no se conservó en el commit.

| Sonda | Fixture y operación | Observación que fija el resultado |
|---|---|---|
| A-01 | Inicializar, bloquear, `unlock(P,'24h')` con reloj 2026-12-21T12:00Z; reloj a +24 h; luego a +23 h | A +24 h: `tryAutoUnlock() === false`, `locked`. A +23 h: `true`, `unlocked`, `unlockMode: '24h'`. Confirma TDA-02. |
| A-02 | Crear autorización 24 h con reloj 2030-01-01; corregir a 2026-12-21; manager nuevo | `tryAutoUnlock() === true`, `unlocked`. Confirma TDA-02. |
| A-03 | A `until_revoked`; A se guarda y se reemplaza por B nueva; se restaura A; `revokeTrustedDeviceAuthorization(idA)` | A se lista no actual/activa; al revocar A se borran A y B y un manager nuevo no autodesbloquea. Fija TDA-06. |
| A-04 | Alterar modalidad; fechas manteniendo forma/TTL; `wrappedDek.data`; `protectedWrapKey`; `vaultBinding` | Las cinco variantes: `tryAutoUnlock()` falso y estado `locked`. Confirma integridad esperada. |
| A-05 | Guardar registro antiguo; `changePassword(Q)`; restaurar registro antiguo; probar P y Q | Manager nuevo no autodesbloquea; P lanza «Contraseña maestra incorrecta»; Q abre. Confirma revocación criptográfica. |
| A-06 | Guardar Vault y quitar `trust`; escribir el archivo; manager nuevo | `tryAutoUnlock()` falso; `unlock(P)` funciona; no hay registros; fingerprint válido. Confirma compatibilidad v0.3.1. |
| A-07 | Autorización 24 h; editar `authorizedAt` −60 s y recalcular `expiresAt` con TTL; manager nuevo | `tryAutoUnlock() === false`, `locked`, pero `currentAuthorization.status === 'active'`, `unlockMode === '24h'` y `trustedDeviceError` definido. Fija TDA-05. |
| A-08 | Autorización `until_revoked`; renombrar temporalmente el directorio de autorizaciones; `lock()`; restaurar nombre; manager nuevo | `lock()` devuelve `locked`, sin `trustedDeviceError`; `trust.token` no cambia; el registro sigue existiendo; manager nuevo `tryAutoUnlock() === true`. Fija TDA-01. |
| A-09 | Autorización `until_revoked` existente; directorio inaccesible; manager nuevo `unlock(P,'always_ask')`; restaurar directorio; manager nuevo | El desbloqueo explícito devuelve `unlocked`/`always_ask`; después el manager nuevo autodesbloquea en `until_revoked`. Fija TDA-01. |

**Lectura correcta de las sondas:** A-04, A-05 y A-06 demuestran controles que sí funcionan; A-01, A-02, A-03, A-07, A-08 y A-09 reproducen comportamientos defectuosos o una semántica no alineada con la UI. Que la sonda tenga aserciones en verde significa que el comportamiento quedó confirmado, **no** que el hallazgo esté aprobado.

## 5. Evaluación de contratos 021-A y OLA 0

### 5.1 Handoff DIESEL 021-A (H-01..H-12)

| Contrato 021-A | Evaluación independiente de 020-A |
|---|---|
| H-01 alcance cerrado | **CUMPLE.** El diff de 53 archivos se limita a TDA, UI/IPC/i18n/pathRegistry/arranque, docs y controles de higiene. No cambia proveedores, auth, red, migración, registry ni TASTE; `providerSecrets.ts` no se modificó. |
| H-02 TDA no es autorización de red | **CUMPLE estático/unitario.** Sin imports/calls de red en módulos TDA; la prueba estática pasó. No se hizo prueba de firewall ni arranque empaquetado. |
| H-03 frontera de secretos | **CUMPLE en el alcance TDA.** El renderer/IPC recibe metadatos; pruebas de fuga y recorte de `publicStatus`; no se encontró ruta nueva de DEK/wrapKey/contraseña al renderer. SEC-02 sigue abierto por fuera de TDA. |
| H-04 Vault y providerId intactos | **CUMPLE.** AES-GCM/scrypt/DEK/AAD/CV1 conservados; `trust` aditivo opcional; `providerSecrets.ts` intacto; pruebas de criptografía y backup verdes. |
| H-05 fail-closed sin atajos | **NO CUMPLE.** Fallo de directorio ilegible no es distinguido de ausencia y permite TDA-01; el estado público también sobreafirma `active` en un registro que no pasa tag (TDA-05). |
| H-06 revocación y bloqueo respetados | **NO CUMPLE.** Flujos normales pasan, pero TDA-01 deja auto-desbloqueo tras bloqueo manual/`always_ask` con almacén temporalmente ilegible, y TDA-02 permite extender/reutilizar expiraciones por reloj. |
| H-07 portabilidad preservada | **CUMPLE la letra del handoff 021-A** (registros fuera de `chatsy-data`, no viajan en backup cifrado, binding sin ruta, simulación de copia). La pruebas de staging/ZIP real no se ejecutaron (HYG-03). **En conflicto con 019-A H-07** por TDA-04/CON-01. |
| H-08 sin red, telemetría ni descargas nuevas | **CUMPLE estático/unitario.** No se añadió red. La prueba física de red vacía no se ejecutó. |
| H-09 no filtrar secretos en nuevos diagnósticos | **CUMPLE para TDA.** Mensajes genéricos y recorte de 300; prueba de logs no contiene contraseña, DEK ni secreto sintético. HYG-01 es un defecto separado del CLI de higiene, no de TDA runtime. |
| H-10 compatibilidad y no destructividad | **PARCIAL.** Vaults v0.3.1, backups y fallos de `protect` simulados pasan; no se ejecutó build real, staging/ZIP, migración real ni prueba G7. |
| H-11 release hygiene sin publicar | **CUMPLE en no publicación.** No se modificó Native Updater ni `CHATSY_APP_UPDATES_ENABLED=false`; no hay workflows, claves, firma ni release. M-03 sigue abierto por HYG-01..04. |
| H-12 verdad de estado | **NO CUMPLE parcialmente.** `RELEASE_HYGIENE_REPORT.md:72` afirma que el control reporta «sin imprimir secretos encontrados»; el código imprime el match (HYG-01). `TRUSTED_DEVICE_VALIDATION.md:81` sobreafirma el estado visual de registros manipulados (TDA-05). El resto de pendientes de campo sí se declara honestamente. |

### 5.2 Contratos 019-A / OLA 0

| Tema OLA 0 | Evaluación |
|---|---|
| REC-25 / H-10 (019-A): no integrar 020 sin dictamen independiente | Cumplido hasta esta fecha: 020 no estaba integrada. El dictamen es **BLOCKED**; se mantiene la orden de no integrar. |
| H-02 (019-A): TDA no es consentimiento de red/exportación/sync | CUMPLE en diseño; no hay cambios de proveedores ni red. |
| H-03 (019-A): registros TDA sin secretos de proveedor, URLs ni tokens | CUMPLE para el registro: solo metadatos, `protectedWrapKey` y `wrappedDek` cifrado; no incluye secretos. No confundir con SEC-02, que es un problema anterior fuera de TDA. |
| H-04 (019-A): formato/AAD/DEK del Vault compatibles, `trust` aditivo | CUMPLE en pruebas unitarias; sigue pendiente la build empaquetada real. |
| H-05 (019-A): revocación, cambio de contraseña y bloqueo sin canal remoto, sin filtrar material | Parcial: no remoto, cambio de contraseña y flujos normales pasan; TDA-01/TDA-02 incumplen la garantía local fuerte. |
| H-07 (019-A): strict portable sin auto-unlock ni escrituras fuera de `chatsy-data` | **NO CUMPLE como invariante**: TDA-04. El opt-in persistente se ofrece en portable y escribe fuera; la excepción solo está en docs de 020, no en el contrato 019-A. |
| H-08 (019-A): renderer sin DEK/TSK/secretos de proveedor | CUMPLE para lo añadido por TDA; no se abrió nueva ruta. Los problemas ya abiertos de secretos fuera del Vault siguen en SEC-02. |
| H-10 (019-A): dictamen independiente y freeze de archivos de 020 | Se respetó el freeze durante la auditoría; el dictamen BLOCKED mantiene la integración no autorizada. Cualquier 020-B requiere coordinación de propiedad. |
| H-12 (019-A): no cerrar sin implementación y evidencia verificable | Se respeta; este informe no cierra M-03 ni G7 y marca los PASS no ejecutados como pendientes. |
| VaultPort y eventos | La candidata no añade `VaultPort` ni bus de eventos; 019-A ya decidió que 023 use sondeo sin asumir eventos. Compatible con condición; la implementación de `VaultPort` corresponde a 023/integración. No hay prueba Taste en este worktree. |

### CON-01 — MEDIUM — Colisión de identificadores H-01..H-12 entre 019-A y 021-A

| Campo | Evidencia y análisis |
|---|---|
| **Severidad** | MEDIUM (coordinación contractual; no es un defecto de ejecución de TDA). |
| **Evidencia** | Ambas familias usan exactamente `H-01..H-12` con significados distintos. Ejemplos: 019-A H-07 = «modo estrictamente portable sin auto-unlock ni escrituras fuera de chatsy-data»; 021-A H-07 = «portabilidad preservada: autorizaciones fuera de chatsy-data, no en ZIP/backup, binding sin ruta». 019-A H-08 = «renderer nunca recibe DEK/TSK/secretos de proveedor»; 021-A H-08 = «sin red, telemetría ni descargas nuevas». 019-A H-10 = «020 no se integra hasta dictamen independiente»; 021-A H-10 = «compatibilidad y no destructividad». La colisión se confirmó leyendo `mission019a-worktree/docs/chatsy/FINAL_ARCHITECTURE_RECONCILIATION.md:195-213` frente a `mission021/docs/chatsy/DIESEL_SECURITY_HANDOFF.md` (commit `67cc7c4c79d3b538de2bce75a7e998d2e56ca335`). |
| **Impacto** | Una instrucción «cumple H-07» puede significar rigor de portabilidad o prohibición de escribir fuera de `chatsy-data`; una revisión de 020-B podría cerrar el contrato equivocado. Aumenta el riesgo de que el integrador aplique una excepción de 020 como si estuviera aprobada por OLA 0. |
| **Reproducción** | Comparar las dos tablas citadas; no requiere ejecución. En este informe se usan etiquetas `019-A H-xx` y `021-A H-xx` para evitar ambigüedad. |
| **Remediación recomendada** | El integrador/NOVA debe publicar un crosswalk con prefijos únicos (por ejemplo `OLA-Hxx` y `D21-Hxx`), y toda instrucción nueva debe usar esos prefijos. No editar los documentos congelados 019-A/021-A fuera de su misión; registrar la equivalencia en el próximo documento de reconciliación. |
| **Criterio de cierre** | Crosswalk revisado por NOVA/EXTRA/owner; búsquedas de aceptación y briefs 020-B usan identificadores sin colisión; ninguna condición queda cerrada contra la tabla equivocada. |

## 6. Piezas de contrato que siguen siendo límites, no PASS

- **Pruebas físicas de campo:** no ejecutadas por DIESEL (segunda cuenta Windows, segunda PC/VM, USB/SSD, cambio real de letra, suspensión/hibernación, Linux real, Authenticode). Las pruebas unitarias no las sustituyen.
- **M-03 y release:** no se generó ZIP nuevo; el histórico v0.3.1 no es publicable por el documento sin sanear; ver [DIESEL_RELEASE_HYGIENE_AUDIT.md](DIESEL_RELEASE_HYGIENE_AUDIT.md).
- **G7 Native Updater:** intacto, deshabilitado y no validado extremo a extremo. No se activó ni se firmó nada.
- **SEC-01..03:** HIGH abiertos en la línea base; no son causados por TDA y no se cierran con esta misión. Un `BLOCKED` de TDA no los sustituye.

## 7. Conclusión de la matriz

La matriz no sostiene un dictamen aprobatorio: hay controles criptográficos que pasan y límites honestamente documentados, pero **TDA-01, TDA-02, TDA-03, TDA-04, TDA-05, TDA-06 y TDA-07** dejan abiertos comportamientos de revocación, expiración, arranque, contrato portable, estado y cierre. A ello se suman **HYG-01..04** y **CON-01**. Se requiere la remediación 020-B y nueva evidencia; hasta entonces el dictamen sigue siendo **BLOCKED**.
