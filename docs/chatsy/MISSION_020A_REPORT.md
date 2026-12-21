# MISIÓN 020-A — DIESEL — Informe final de auditoría independiente y paquete de remediación 020-B

> **Responsable:** DIESEL. **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Candidata auditada:** rama `mission020-trusted-device`, HEAD `7a04490c9b86c5fec5a97d682cb6784135e4023c`; base v0.3.1 `b5393e94f113d7643b8a83b161b0a46783b868a8`; implementación en `a81a9986612743dcad02476a258cd7d6bc12485e`.
> **Worktree de auditoría:** `C:\Azuara\Chatsy Studio-mission020a`, rama `mission020a-diesel-trusted-device-audit`. **Naturaleza:** auditoría y documentación; no se modificó código productivo, no se integró, no se publicó y no se hizo push.

## 1. Resumen ejecutivo

**Dictamen de MISIÓN 020-A: BLOCKED.** La criptografía base del Credential Vault, el formato v0.3.1 y los flujos normales de revocación/cambio de contraseña resistieron la revisión y las pruebas ejecutadas. No se encontró un CRITICAL ni una forma de recuperar la contraseña maestra o romper AES-256-GCM/scrypt. Sin embargo, la candidata **no puede integrarse, usarse con credenciales reales ni distribuirse**:

1. **TDA-01 (HIGH):** si el directorio de autorizaciones está temporalmente inaccesible, `lock()` y `unlock(..., 'always_ask'/'session')` no rotan el token y devuelven éxito; al volver el acceso, el siguiente arranque puede autodesbloquearse. Se reprodujo con sondas independientes.
2. **TDA-02 (HIGH):** el vencimiento 24 h/7 d depende del reloj de pared. Retroceder el reloj revive una autorización vencida y un reloj adelantado al enrolar prolonga la validez. Se reprodujo con reloj inyectado.
3. **HYG-01 (HIGH):** el control de higiene imprime en `stderr` el valor sensible que detecta, aunque el informe de 020 dice que no lo hace. Se demostró con ruta y token sintéticos en un staging temporal.
4. **TDA-03/TDA-04 y HYG-02/HYG-04, CON-01 (MEDIUM):** el auto-desbloqueo temprano queda fuera de la secuencia de gates de preboot/updater (G7); el modo estrictamente portable no es un invariante aplicado; el escáner de `app.asar` omite bloques PEM/rutas POSIX; el staging no tiene allowlist completa fuera de `docs/`; y hay dos familias distintas de contratos llamadas H-01..H-12.
5. **M-03 no está cerrado:** no se generó ni validó ningún ZIP/artefacto candidato real y el ZIP histórico v0.3.1 sigue conteniendo la versión antigua de `NORTON_DETECTIONS.md` con rutas privadas. El histórico se conserva intacto y no debe distribuirse.
6. **G7 sigue intacto y pendiente:** Native Updater continúa deshabilitado (`CHATSY_APP_UPDATES_ENABLED=false`); no se tocaron claves, feed, Authenticode, workflows ni actualizador. La primera publicación pública sigue condicionada a G7 y a los hallazgos previos SEC-01, SEC-02 y SEC-03, que continúan abiertos HIGH y no fueron causados ni corregidos por 020.

**No se emite `APPROVED WITH CONDITIONS`:** los HIGH de TDA/higiene son bloqueantes y requieren una MISIÓN 020-B con nueva evidencia. El trabajo posterior debe preservar G7 sin activar el updater.

## 2. Dictamen por ámbito de uso

| Ámbito | Dictamen | Condición y alcance |
|---|---|---|
| **Integración de la candidata `7a04490c`** en rama de integración/producto | **BLOCKED — no autorizada** | H-10/REC-25 siguen vigentes. Corregir en 020-B TDA-01, TDA-02 y HYG-01; resolver TDA-03/TDA-04, HYG-02/HYG-04 y CON-01; nueva auditoría independiente. |
| **Uso interno / QA** | **Solo laboratorio con datos sintéticos** | La candidata ya fue usada por DIESEL con fixtures temporales y protectores simulados. **No** se avala su uso con credenciales, conversaciones, datos clínicos, perfiles reales ni secretos del propietario mientras TDA-01/TDA-02 sigan abiertos. |
| **Pruebas de lógica y regresión** | **PASS acotado a lo ejecutado** | Suites dirigidas: 172 passed + 1 skipped / 44 passed / 16 passed; sondas independientes A-01..A-09; sonda real `safeStorage` con perfiles temporales (mismo perfil descifra; perfil distinto falla). Esto no es un PASS de producto ni de campo. |
| **Pruebas físicas y de campo** | **NO EJECUTADAS / PENDIENTES** | Segunda cuenta Windows, segunda PC/VM, USB/SSD físico, cambio real de letra, suspensión/hibernación real, Linux real (`gnome_libsecret`/`kwallet*`, `v11`), Norton en entorno limpio, Authenticode y app empaquetada. No se presentan como PASS. |
| **Distribución pública / release** | **BLOCKED** | G7 innegociable (Native Updater auditado, activado seguro, validado E2E antes de la primera release pública; dos builds candidatas consecutivas, claves/firma/feed y auditoría independiente). Además M-03 abierto, TDA bloqueado, SEC-01/02/03 HIGH abiertos y campos pendientes. No se generó release ni ZIP nuevo. |
| **M-03 release hygiene** | **ABIERTO / BLOCKED** | HYG-01..04 abiertos; control nuevo no probado en staging real. Ver [DIESEL_RELEASE_HYGIENE_AUDIT.md](DIESEL_RELEASE_HYGIENE_AUDIT.md). |
| **Native Updater / G7** | **INTACTO, DESHABILITADO, PENDIENTE** | `src/shared/utils/constants.ts:8` conserva `CHATSY_APP_UPDATES_ENABLED = false`; el diff no toca updater, workflows, claves ni firma. 020 no lo activa y 020-A tampoco. |

## 3. Hallazgos consolidados

| ID | Severidad | Hallazgo | Documento con detalle |
|---|---|---|---|
| TDA-01 | **HIGH** | `lock()`/`always_ask`/`session` no revocan si el directorio de autorizaciones no es legible; el siguiente arranque puede autodesbloquearse | [DIESEL_TRUSTED_DEVICE_AUDIT.md](DIESEL_TRUSTED_DEVICE_AUDIT.md), §3 |
| TDA-02 | **HIGH** | Expiración 24 h/7 d dependiente del reloj de pared: retroceso revive y reloj futuro extiende | [DIESEL_TRUSTED_DEVICE_AUDIT.md](DIESEL_TRUSTED_DEVICE_AUDIT.md), §3 |
| TDA-03 | MEDIUM | Auto-desbloqueo temprano fuera de la secuencia de gates de preboot/updater; sin evidencia G7 | [DIESEL_TRUSTED_DEVICE_AUDIT.md](DIESEL_TRUSTED_DEVICE_AUDIT.md), §3 |
| TDA-04 | MEDIUM | «Modo estrictamente portable» no es un estado aplicado; opt-in persistente disponible en portable y en conflicto con 019-A H-07 | [DIESEL_TRUSTED_DEVICE_AUDIT.md](DIESEL_TRUSTED_DEVICE_AUDIT.md), §3 |
| TDA-05 | LOW | Estado público `active`/`unlockMode` persistente para un registro manipulado que falla el tag o con protector no disponible | [DIESEL_TRUSTED_DEVICE_AUDIT.md](DIESEL_TRUSTED_DEVICE_AUDIT.md), §3 |
| TDA-06 | LOW | Revocar una fila antigua del mismo `vaultFingerprint` rota el token y revoca también la autorización actual; la UI no lo advierte | [DIESEL_TRUSTED_DEVICE_AUDIT.md](DIESEL_TRUSTED_DEVICE_AUDIT.md), §3 |
| TDA-07 | LOW | `shutdown()` no tiene invocador de producción; el cierre normal no ejecuta limpieza explícita de DEK | [DIESEL_TRUSTED_DEVICE_AUDIT.md](DIESEL_TRUSTED_DEVICE_AUDIT.md), §3 |
| HYG-01 | **HIGH** | `check-release-hygiene` imprime el match sensible detectado; contradice el informe y H-12 | [DIESEL_RELEASE_HYGIENE_AUDIT.md](DIESEL_RELEASE_HYGIENE_AUDIT.md), §3 |
| HYG-02 | MEDIUM | Escaneo de artefactos excluye `private-key-block`, `posix-user-home-path` y rutas privadas; cobertura parcial de binarios/unpacked | [DIESEL_RELEASE_HYGIENE_AUDIT.md](DIESEL_RELEASE_HYGIENE_AUDIT.md), §3 |
| HYG-03 | MEDIUM (gate) | M-03 sin artefacto candidato real ni staging/ZIP validado; ZIP histórico contiene rutas privadas y no es publicable | [DIESEL_RELEASE_HYGIENE_AUDIT.md](DIESEL_RELEASE_HYGIENE_AUDIT.md), §3-5 |
| HYG-04 | MEDIUM | El staging no tiene allowlist completa fuera de `docs/`; un archivo raíz extra puede sumarse a checksums y ZIP sin finding | [DIESEL_RELEASE_HYGIENE_AUDIT.md](DIESEL_RELEASE_HYGIENE_AUDIT.md), §3 |
| CON-01 | MEDIUM | Colisión de identificadores H-01..H-12 entre 019-A y 021-A con significados distintos | [DIESEL_TRUSTED_DEVICE_SECURITY_MATRIX.md](DIESEL_TRUSTED_DEVICE_SECURITY_MATRIX.md), §5.2 |

**Totales:** 0 CRITICAL, 3 HIGH, 6 MEDIUM, 3 LOW, 0 INFORMATIONAL clasificados como hallazgo. La matriz completa de escenarios, modalidades y contratos está en [DIESEL_TRUSTED_DEVICE_SECURITY_MATRIX.md](DIESEL_TRUSTED_DEVICE_SECURITY_MATRIX.md).

## 4. Evidencia y pruebas

| Prueba | Resultado independiente |
|---|---|
| Main dirigida, 8 archivos | **172 passed, 1 skipped, 0 failed**. Skip preexistente `it.skipIf(windows)` en `deviceIdentity.test.ts:173`, no modificado por 020 ni relacionado con TDA. No hay skip/todo en los archivos nuevos de TDA. |
| Renderer dirigida, 2 archivos | **44 passed, 0 failed**. |
| Scripts, 3 archivos | **16 passed, 0 failed**. |
| `pnpm chatsy:hygiene:check` | Código 0; **10 archivos fuente, 0 findings** (no cubre el defecto de impresión porque no hubo finding). |
| Staging sintético | Bueno: código 0. Con ruta/token sintéticos: código 1, detecta reglas, **imprime los valores** (HYG-01). Con archivo raíz extra no prohibido: `findings: []` (HYG-04). |
| `app.asar` sintético | Sólo detectó el token conocido/ruta Windows admitida; no bloqueó PEM ni ruta POSIX (HYG-02). |
| Sondas A-01..A-09 | 9/9 ejecutadas; ver detalle en la matriz §4. A-04, A-05 y A-06 confirman integridad/compatibilidad; A-01/A-02/A-03/A-07/A-08/A-09 reproducen los hallazgos. |
| `safeStorage` real sintético | Tres procesos Electron con perfiles temporales: disponible `true`; escritura con prefijo `v10`; mismo perfil con cierre ordenado descifra (`true`); perfil distinto falla; cierre inmediato antes de persistir `Local State` falla cerrado. No valida otra cuenta Windows ni otra PC. |
| ZIP histórico v0.3.1 | SHA-256 y SHA-512 coinciden con el reporte y checksums externos; contiene la versión antigua de `NORTON_DETECTIONS.md`; no se modificó. No hay ZIP nuevo en M020 ni en M020-A. |
| `git diff --check` de la candidata | Código 0; 53 archivos, +4,391/−42. |

**No ejecutado por DIESEL:** build completo de la app, `typecheck`, lint global, app empaquetada, pipeline real de ZIP/staging, G7/updater, pruebas físicas enumeradas en §2. Los resultados de build/typecheck declarados por EXTRA no se sustituyen por la auditoría.

Los pasos exactos de reproducción de cada hallazgo están en las secciones de detalle de los dos informes referidos. Las sondas se ejecutaron con un harness temporal que se retiró del worktree; no se añadieron pruebas ni código productivo a la candidata.

## 5. Compatibilidad OLA 0, VaultPort y hallazgos previos

- **MISIÓN 020 no está integrada** y sigue congelada. La evaluación de 019-A H-10/REC-25 se mantiene; el dictamen BLOCKED no autoriza merge. Cualquier cambio de 020-B en archivos compartidos (`credentialVault.ts`, `vaultCore.ts`, `credentialVaultService.ts`, `trustedDevice*.ts`, `pathRegistry.ts`, IPC/UI, i18n, `main.ts`, `package.json`) requiere coordinación de propiedad y no puede hacerse en paralelo con 022/023.
- **VaultPort:** 020 no añade `src/main/features/taste/vaultPort.ts` ni bus de eventos. 019-A ya decidió que 023 use un puerto de solo lectura con sondeo y sin asumir eventos; la interfaz queda pendiente de 023/integración. No hay DEK en renderer.
- **Compatibilidad de formato:** AES-256-GCM/scrypt/DEK/AAD/CV1 preservados, `trust` aditivo y Vault v0.3.1 abre con contraseña (sondas/pruebas). El backup cifrado de credenciales no incluye autorizaciones (prueba de integración). El `providerSecrets.ts` no fue tocado.
- **TDA no es autorización de red/exportación/sync:** no hay imports de red nuevos; sí existe el riesgo de que la DEK esté disponible al arranque por opt-in; no se extendió a proveedores ni a red. No se tocó Native Updater.
- **SEC-01, SEC-02 y SEC-03:** siguen **ABIERTOS HIGH**. 020 no los corrige ni los agrava por intención. No se emite un PASS conjunto de release por el buen resultado de TDA.
- **Colisión H-01..H-12:** usar siempre prefijos (`019-A H-xx` vs `021-A H-xx`). Ver CON-01. No se editaron los documentos de otras misiones.
- **Restricciones respetadas:** no se accedió a CHATSY HOME, DRIVE, perfiles, credenciales, conversaciones ni datos clínicos reales; no se ejecutaron migraciones reales; no se generaron claves; no se activaron workflows/updater; no se modificó ni sobrescribió ningún ZIP o checksum histórico; no se hizo push ni se tocaron ramas ajenas.

## 6. Paquete de remediación propuesto para MISIÓN 020-B

La futura 020-B debe ser una misión de corrección acotada, sin activar updater, sin firma y sin release. Debe partir de esta candidata congelada o de la base que indique el integrador, preservar el formato Vault y volver a pasar auditoría independiente.

### 6.1 Bloqueantes de corrección obligatoria antes de cualquier integración

| Requisito | Hallazgo | Trabajo y prueba de aceptación |
|---|---|---|
| **R-01** | TDA-01 (HIGH) | Rotar el `trust.token` siempre que exista token en `lock`, `revokeCurrentTrustedDeviceAuthorization` y desbloqueo no persistente, sin condicionar a `hasAuthorizationForVault`. Distinguir lectura fallida de ausencia y propagar error. Añadir regresiones permanentes derivadas de A-08/A-09: directorio inaccesible/renombrado, `lock` y `always_ask`/`session`, luego restaurar y exigir `tryAutoUnlock() === false`; el token debe haber cambiado. |
| **R-02** | TDA-02 (HIGH) | Implementar defensa contra retroceso de reloj (high-water mark monotónico protegido por SO o mecanismo equivalente) y rechazar fechas futuras/anteriores inconsistentes; o, si el propietario acepta el reloj editable, documentar la excepción y bajar la afirmación de seguridad (no contarla como PASS de expiración). Convertir A-01/A-02 en regresiones que exijan bloqueo. Probar 24 h/7 d, límite exacto, reloj futuro al crear y manager nuevo tras cada transición. |
| **R-03** | HYG-01 (HIGH) | Quitar `finding.match` de los diagnósticos de `check-release-hygiene` y de cualquier log; reportar solo archivo/línea/regla o metadato no reversible. Prueba de salida con valor centinela sintético que no aparece. Corregir la afirmación de `RELEASE_HYGIENE_REPORT.md:72` y pruebas que asuman el comportamiento actual. |

### 6.2 Correcciones requeridas para integrar / cerrar contratos

| Requisito | Hallazgo | Trabajo y prueba de aceptación |
|---|---|---|
| **R-04** | TDA-03 (MEDIUM) | Reordenar el auto-desbloqueo dentro de la máquina de estados de preboot (después de updater/reset/reubicación/restauración que puedan reemplazar datos; antes de servicios). Añadir prueba E2E con build empaquetada de actualización/rollback pendiente y TDA; sin DEK obsoleto. G7 sigue separado. |
| **R-05** | TDA-04 (MEDIUM) | Decidir con el propietario: implementar un strict portable aplicado (bandera persistida que bloquee persistencia y borre el directorio) o aprobar y documentar la excepción de opt-in. Actualizar 019-A/universal y textos de UI; prueba en build portable real de ausencia de escrituras cuando aplique. |
| **R-06** | TDA-05 (LOW/MEDIUM opcional) | Separar «registro presente» de «autorización activa verificada»; no devolver `active` ni modalidad persistente si falla tag/protector. Prueba A-07 y caso protector no disponible. |
| **R-07** | TDA-06 (LOW) | Definir y fijar la semántica de revocación individual (por fila vs por Vault) y etiqueta/confirmación correspondiente. Prueba A-03 con la semántica elegida. |
| **R-08** | TDA-07 (LOW) | Registrar `credentialVault.shutdown()`/`clearDek()` en el cierre ordenado real y probar que un cierre deja la DEK bloqueada. |
| **R-09** | HYG-02 (MEDIUM) | Ampliar el escaneo de artefactos a PEM/POSIX/rutas privadas con reglas contextualizadas y allowlist estrecha para literales de parser legítimos; documentar cobertura de binarios/unpacked. Fixtures positivos por regla y no-regresión de falsos positivos. |
| **R-10** | HYG-04 (MEDIUM) | Allowlist explícita del árbol de staging (raíz, `resources`, `locales`, etc.) antes de checksums/ZIP; archivo extra debe fallar. Prueba con archivo raíz no listado. |
| **R-11** | HYG-03 (gate) | Generar un artefacto candidato nuevo (ZIP/staging) sin tocar el histórico; ejecutar pipeline completo, staging real `--unpacked`, checksums internos/externos, verificación de hashes y prueba de ejecución desde el ZIP. Registrar fecha, versión y salidas; actualizar `RELEASE_HYGIENE_REPORT.md` y la matriz de validación. Mantener v0.3.1 fuera de distribución. |
| **R-12** | CON-01 (MEDIUM) | Publicar crosswalk de identificadores con prefijos únicos (`OLA-Hxx`, `D21-Hxx`); toda orden de 020-B y todo criterio de aceptación deben usar el prefijo. Sin editar los documentos fuente de otras misiones. |
| **R-13** | Verdad de estado | Actualizar afirmaciones de `TRUSTED_DEVICE_VALIDATION.md` (especialmente fila 11) y demás reportes con los resultados reales; mantener como pendientes todos los campos no ejecutados. |

### 6.3 Todos de prueba permanentes sugeridos (a partir de las sondas DIESEL)

| Sonda | Convertir en regresión con expectativa corregida |
|---|---|
| A-01 / A-02 | Tras R-02: reloj retrocedido o corregido desde futuro ⇒ `tryAutoUnlock() === false`; no basta con que `getStatus()` diga locked en el proceso. |
| A-03 | Semántica de revocación individual decidida; si es por fila, revocar la fila A no invalida B; si es por Vault, la UI/confirmación debe decir el alcance. |
| A-04 / A-05 / A-06 | Mantener en verde (integridad, invalidación por cambio de contraseña, compatibilidad v0.3.1). |
| A-07 | Tras R-06: `currentAuthorization.status` no puede ser `active`; `unlockMode` no persistente si el intento falló. |
| A-08 / A-09 | Tras R-01: aun con directorio inaccesible, `lock`/`always_ask`/`session` rotan token; al restaurar, `tryAutoUnlock() === false` y se pide contraseña. |

### 6.4 Criterios de salida de 020-B

1. R-01, R-02 y R-03 cerrados con pruebas permanentes, salida reproducible y sin regresiones en las suites dirigidas.
2. R-04, R-05, R-09, R-10 y R-12 resueltos o con decisión formal del propietario; ningún HIGH abierto.
3. R-11 ejecutado sobre un artefacto candidato real (ZIP/staging); M-03 y G7 no se declaran cerrados por inferencia.
4. Evidencia de no activación de updater/workflows/claves/firma y de hashes históricos intactos.
5. Nueva auditoría independiente posterior a los cambios. Solo entonces podrá levantarse el BLOCKED de TDA/M-03; la publicación pública seguirá bloqueada hasta G7 y el cierre de SEC-01..03 y de los campos pendientes.

## 7. Entregables, trazabilidad y estado

### 7.1 Entregables de esta misión

- [DIESEL_TRUSTED_DEVICE_AUDIT.md](DIESEL_TRUSTED_DEVICE_AUDIT.md) — auditoría TDA, hallazgos TDA-01..07 y evaluación de OLA 0.
- [DIESEL_TRUSTED_DEVICE_SECURITY_MATRIX.md](DIESEL_TRUSTED_DEVICE_SECURITY_MATRIX.md) — modalidades, escenarios, sondas, contratos 021-A/019-A y CON-01.
- [DIESEL_RELEASE_HYGIENE_AUDIT.md](DIESEL_RELEASE_HYGIENE_AUDIT.md) — HYG-01..04, artefactos históricos y estado M-03.
- `MISSION_020A_REPORT.md` — este informe y paquete 020-B.
- `DIESEL_MISSION_020A_SHA256SUMS.txt` — SHA-256 de los cuatro informes, generado después de fijar su contenido y preservado en un commit local posterior.

No se incluyeron hashes de los propios informes en sus cuerpos para evitar autorreferencia; el manifiesto es la fuente de verdad. Los commits de preservación/hashes y sus identificadores se registran en la entrega local de la rama `mission020a-diesel-trusted-device-audit`; no hubo push.

### 7.2 Estado final del worktree y no intervención

- La rama de auditoría nace de `7a04490c9b86c5fec5a97d682cb6784135e4023c`; el único contenido añadido a la candidata son estos entregables documentales y el manifiesto. No hay cambios productivos, pruebas nuevas persistidas ni cambios en los documentos de MISIÓN 020.
- La rama/worktree de MISIÓN 020 permaneció limpia y sin modificaciones. El árbol principal conserva el trabajo ajeno (NOVA/EXTRA) sin tocarse. Los worktrees de 019-A y 021 se leyeron solo como referencia.
- No se ejecutó push, release, firma, migración real, activación de updater o workflow. No se tocaron ZIP/checksums históricos ni CHATSY HOME/DRIVE/datos reales.
- El worktree de auditoría contiene dependencias instaladas y salidas de compilación de workspace ignoradas por Git para ejecutar las pruebas; no forman parte de los entregables ni de la candidata.

## 8. Conclusión

MISIÓN 020 dejó una base criptográfica correcta y un buen conjunto de pruebas de flujo normal, pero la auditoría independiente encontró dos HIGH de TDA y un HIGH de higiene, además de brechas MEDIUM de arranque, contrato portable, cobertura y coordinación. El dictamen final es **BLOCKED**. La siguiente acción legítima es una MISIÓN 020-B que implemente R-01 a R-13 (empezando por R-01, R-02 y R-03) y vuelva a auditoría. Mientras tanto, la candidata no se integra, no se usa con datos reales, M-03 sigue abierto, G7 permanece innegociable y el ZIP histórico v0.3.1 no se distribuye.
