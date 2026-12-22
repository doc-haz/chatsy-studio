# CHATSY STUDIO — Matriz de remediación Trusted Device (MISIÓN 020-B)

> **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Base:** candidata congelada de MISIÓN 020 `7a04490c9b86c5fec5a97d682cb6784135e4023c` (v0.3.1 `b5393e94f1`).
> **Rama/worktree:** `mission020b-trusted-device-remediation`, worktree `Chatsy Studio-mission020b`.
> **Dictamen de esta matriz:** **READY FOR INDEPENDENT REAUDIT**. No es un APPROVED de DIESEL; TDA-01..07, HYG-01..04 y CON-01 quedan **corregidos en la implementación candidata y pendientes de verificación independiente**. SEC-01..03, G7 y M-03 como cierre independiente no se declaran cerrados.

## 1. Trazabilidad R-01..R-13 → hallazgo → evidencia

| Requisito | Hallazgo origen | Cambio implementado | Prueba/evidencia reproducible | Estado 020-B |
|---|---|---|---|---|
| **R-01** | TDA-01 HIGH | `credentialVault.revokeCurrentTrustedAuthorization()` rota `trust.token` siempre que exista, sin condicionar a enumerar el almacén; distingue ausente/ilegible (`TRUSTED_DEVICE_STORE_UNREADABLE`); propaga fallo de escritura del vault, escribe marcador `vault.trust-revocation.json` si la revocación criptográfica no se puede persistir y falla cerrado. `lock()`, `unlock(..., 'always_ask'/'session')`, `revokeCurrentTrustedDeviceAuthorization()` y revocación de fila actual lo usan. | `trustedDevice.test.ts`: regresiones A-08 (`lock` con directorio movido y con almacén no-directorio), A-09 (`always_ask`/`session` con almacén ilegible), revocación actual ilegible, error de escritura del vault en `lock` y `unlock`; token cambia y `tryAutoUnlock() === false` tras restaurar. | Corregido en candidata; reauditoría pendiente |
| **R-02** | TDA-02 HIGH | Ancla temporal `<vaultFingerprint>.clock` protegida por SO (`highWaterMs` + `uptimeSeconds` + `bootId`); tolerancia de reloj 60 s; rechazo fail-closed de ancla ausente/corrupta, retroceso, futuro e inconsistencia con uptime; 024-E (E20-01): caída de uptime, cambio de `bootId` o uptime inválido exigen contraseña para `24h`/`7d` (`clock_restart`); 024-F (F20-01): `bootId` ausente, inválido o ilegible en el ancla o en la observación actual rechaza incondicionalmente `24h`/`7d`, sin excepción por uptime y sin cachear lecturas fallidas; solo `until_revoked` (sin TTL) conserva su política; actualización en creación, auto-desbloqueo, vencimiento y cierre; la contraseña explícita reestablece la base. Límite documentado: tolerancia 60 s, `until_revoked` sin caducidad y spoofing de `bootId` solo con control del arranque/SO. | `trustedDevice.test.ts`: A-01 (24 h/7 d límite exacto y retroceso), A-02 (creación con reloj 2030 y corrección), ancla corrupta/ausente/uptime inconsistente, `shutdown` actualiza high-water; TDA-02/E20-01 (`24h`/`7d` con caída de uptime y reloj dentro del TTL, reinicio enmascarado con `bootId` distinto y uptime mayor, `bootId` ausente, uptime `NaN`, `until_revoked` sobrevive reinicio); F20-01 (ambos `bootId` nulos, solo actual nulo, proveedor que lanza, `7d`, ancla con `bootId` inválido, null transitorio no cacheado). | Corregido en candidata; reauditoría pendiente |
| **R-03** | HYG-01 HIGH | `scanTextForReleaseHygiene` devuelve solo regla/categoría/severidad/descripción/recomendación/línea/columna; nunca `match`, `lineText` ni valor crudo. CLI de higiene y artefactos usa mensajes/errores genéricos, sin imprimir el valor ni argumentos con ruta. | `release-hygiene.test.ts`: pruebas de ausencia de `match`/valor centinela en findings y en stdout/stderr del CLI con token/ruta POSIX/ruta Windows sintéticos; error de CLI no refleja ruta. | Corregido en candidata; reauditoría pendiente |
| **R-04** | TDA-03 MEDIUM | `main.ts` usa `runPrebootAutoUnlockSequence` (`startupSequence.ts`): updater → reset → reubicación → restauración → upgrade → `beforeReady`/`app.whenReady()` → auto-desbloqueo → `registerAll`/bootstrap. Si un gate devuelve `handled`, no se toca el vault. Sin `app.whenReady().then(autoUnlock)` temprano. | `startupSequence.test.ts`: orden, corto-circuito por cada gate, error contenido, verificación estática de `main.ts`; smoke de arranque de la candidata empaquetada en `MISSION_020B_REPORT.md`. G7 de updater/rollback extremo a extremo sigue siendo gate separado. | Implementado y probado en unidad/orden; G7 no cerrado |
| **R-05** | TDA-04 MEDIUM | Ruta A sin modificar contratos OLA 0: bandera persistida `trust.strictMode=true` en `vault.json`; rechaza modalidades persistentes (`TRUSTED_DEVICE_STRICT_MODE`), UI deshabilita radios y muestra aviso, `tryAutoUnlock` no consulta/escribe el almacén, `restoreStrictMode` limpia autorizaciones y anclas; ruta IPC `disable_strict` + botón explícito. `feature.credentials.trusted_device_dir` se añadió a `NO_ENSURE` en `pathRegistry.ts` para que resolver la ruta no cree el directorio del anfitrión (solo el almacén lo materializa al escribir una autorización/ancla real); `forgetAll` elimina el directorio cuando queda vacío. | `trustedDevice.test.ts`: persistencia entre managers, bloqueo de `24h`/`7d`/`until_revoked`, ausencia de escrituras en `trustedDeviceDir` en estricto y eliminación del directorio, desactivación explícita; `CredentialVaultPanel.test.tsx`: radios deshabilitados, aviso y ruta `disable_strict`; `pathRegistry.test.ts`: `shouldAutoEnsure('feature.credentials.trusted_device_dir') === false`; smoke de candidata extraída con vault sintético en `strictMode` sin crear `trusted-devices` en AppData. | Implementado; reauditoría pendiente |
| **R-06** | TDA-05 LOW/MEDIUM | `verifyCurrent` valida estructura, protector y descifrado autenticado + ancla temporal; nuevos estados `unverified`/`corrupt`; `unlockMode` persistente solo si `active` y el intento no falló; `reason` saneado en estado público. | `trustedDevice.test.ts`: A-07 (AAD inválido), protector no disponible; `credentialVaultPanel.test.tsx`: estado `unverified`. | Corregido en candidata; reauditoría pendiente |
| **R-07** | TDA-06 LOW | Semántica por fila: `revokeTrustedDeviceAuthorization(id)` borra solo esa fila salvo que `id === currentBinding`; solo la actual rota token/revoca. UI etiqueta la fila actual como «Revocar autorización actual» y la antigua como «Revocar». | `trustedDevice.test.ts`: A-03 (A antigua no invalida B actual; B actual sí rota token); `CredentialVaultPanel.test.tsx`: etiquetas distintas y ruta con id antiguo. | Corregido en candidata; reauditoría pendiente |
| **R-08** | TDA-07 LOW | `CredentialVaultLifecycleService` registrado al final de `serviceRegistry.ts`; `onStop()` llama `credentialVault.shutdown()`; `shutdown()` limpia DEK, marca bloqueo y actualiza ancla. | `Application.shutdown.test.ts`: cierre real por `will-quit`/LifecycleManager con el servicio; DEK sobrescrita con ceros y `getDekOrThrow()` bloqueado. `trustedDevice.test.ts`: `shutdown` directo. | Corregido en candidata; reauditoría pendiente |
| **R-09** | HYG-02 MEDIUM | Reglas de alta confianza ampliadas: PEM, ruta de perfil Windows, ruta privada Windows (incluye escapes JS), ruta POSIX home y tokens; `check-chatsy-artifacts` aplica todas con allowlist contextual estrecha solo para literales de parser PEM legítimos (Vertex `formatPrivateKey`/`reconstructPemKey` y Google auth edge `GOOGLE_PRIVATE_KEY_ID`). Cobertura y límites de binarios/unpacked se registran en salida. | `artifact-hygiene.test.ts`: fixture `app.asar` con PEM/POSIX/ruta privada/Windows user/token falla por cada regla; allowlist no acepta PEM real; `release-hygiene.test.ts`: rutas escapadas JS y no-regresión de placeholders; ejecución real sobre `app.asar` de la candidata. | Corregido en candidata; reauditoría pendiente |
| **R-10** | HYG-04 MEDIUM | `check-release-hygiene --unpacked` valida allowlist explícita en raíz, `docs/`, `locales/`, `resources/`, `resources/app.asar.unpacked` y `.../resources/` antes de checksums/ZIP; rechaza archivos/directorios no listados, symlinks/tipos no regulares y nombres prohibidos recursivos. | `release-hygiene.test.ts`: archivo raíz extra falla (`unlisted-file`), doc no listado, directorio prohibido y stale doc fallan; staging real de la candidata verde. | Corregido en candidata; reauditoría pendiente |
| **R-11** | HYG-03 gate | `build-portable-zip.mjs` admite modo candidato interno (`--candidate-label` + `--output-dir` separado de `dist/`, sufijo `INTERNAL-CANDIDATE`, metadata `CANDIDATE-*-INFO.json`). Se generó ZIP candidato nuevo sin sobrescribir v0.3.1, con staging real, higiene, artefactos, checksums internos/externos, inspección del ZIP y smoke de ejecución extraído. | Evidencia, fecha, versión, hashes y salida en `MISSION_020B_REPORT.md` §5 y `RELEASE_HYGIENE_REMEDIATION.md` §5. ZIP v0.3.1 y checksums históricos verificados intactos. | Ejecutado sobre candidata; M-03 cierre independiente pendiente |
| **R-12** | CON-01 MEDIUM | Crosswalk de identificadores con prefijos únicos `OLA-Hxx` (019-A) y `D21-Hxx` (021-A) en §2; toda orden/criterio 020-B usa identificadores con prefijo. Documentos congelados de 019-A/021-A no se editaron. | Este documento §2; revisión de `MISSION_020B_REPORT.md` y `TRUSTED_DEVICE_REGRESSION_TESTS.md` usando prefijos. | Publicado; revisión de integrador/owner pendiente |
| **R-13** | Verdad de estado | `TRUSTED_DEVICE_VALIDATION.md` fila 11 corregida (`corrupt`/`unverified`, sin modalidad persistente falsa) y demás reportes 020 actualizados con estado real 020-B; campos no ejecutados siguen marcados pendientes. | Secciones de actualización en los cinco documentos 020 y nuevos entregables; evidencia de ejecuciones solo verificadas. | Actualizado; reauditoría pendiente |

## 2. Crosswalk de identificadores CON-01 (sin editar documentos congelados)

Los documentos fuente de MISIÓN 019-A y 021-A **no se modificaron**. Este crosswalk usa prefijos únicos para que ninguna orden 020-B pueda cerrarse contra la tabla equivocada.

| Prefijo único | Contrato (fuente) | Resumen | Prefijo único | Contrato (fuente) | Resumen |
|---|---|---|---|---|---|
| **OLA-H01** | 019-A H-01 | Secretos de proveedor solo en el Vault; no en claro en DB/WAL/logs/backups | **D21-H01** | 021-A H-01 | Alcance cerrado: sin cambios de proveedores/auth/red/registry/TASTE |
| **OLA-H02** | 019-A H-02 | TDA es disponibilidad de credenciales, no consentimiento de red/exportación/sync | **D21-H02** | 021-A H-02 | La autorización TDA no es autorización de red ni dispara descubrimiento |
| **OLA-H03** | 019-A H-03 | Registros TDA sin secretos de proveedor, URLs ni tokens | **D21-H03** | 021-A H-03 | Frontera de secretos: DEK/contraseña/wrapKey/wrappedDek/token en main; renderer/IPC/logs solo metadatos |
| **OLA-H04** | 019-A H-04 | Formato/contratos del Vault (CV1/AAD/DEK) conservados; `trust` aditivo | **D21-H04** | 021-A H-04 | Vault y `providerId` intactos; AES-GCM/scrypt/DEK/AAD/CV1 y AAD por scope |
| **OLA-H05** | 019-A H-05 | Revocación, cambio de contraseña y bloqueo manual sin canal remoto ni filtrado | **D21-H05** | 021-A H-05 | Fail-closed sin atajos: SO ausente/backend inseguro/archivo inválido => contraseña |
| **OLA-H06** | 019-A H-06 | La contraseña maestra nunca se persiste, ni en el almacén del SO | **D21-H06** | 021-A H-06 | Revocación y bloqueo respetados; cambio de contraseña/revocación/modo estricto invalidan |
| **OLA-H07** | 019-A H-07 | Modo estrictamente portable sin auto-unlock ni escrituras fuera de `chatsy-data` | **D21-H07** | 021-A H-07 | Portabilidad preservada: autorizaciones fuera de `chatsy-data`, no en ZIP/backup, binding sin ruta |
| **OLA-H08** | 019-A H-08 | El renderer nunca recibe DEK, TSK ni secretos de proveedor | **D21-H08** | 021-A H-08 | Sin red, telemetría ni descargas nuevas en TDA |
| **OLA-H09** | 019-A H-09 | TDA no cambia fallback, política SSRF ni autenticación de proveedores | **D21-H09** | 021-A H-09 | No filtrar secretos en nuevos diagnósticos; errores genéricos y recortados |
| **OLA-H10** | 019-A H-10 | MISIÓN 020 no se integra hasta dictamen independiente de DIESEL | **D21-H10** | 021-A H-10 | Compatibilidad y no destructividad; vaults/backups v0.3.1 preservados |
| **OLA-H11** | 019-A H-11 | Migración conserva AAD, alias de recibos y credenciales; no re-cifra ni clona v1 | **D21-H11** | 021-A H-11 | Release hygiene sin publicar: updater deshabilitado, sin firma/release/workflows |
| **OLA-H12** | 019-A H-12 | Ninguna condición se cierra sin implementación y evidencia verificable | **D21-H12** | 021-A H-12 | Verdad de estado; lo no validado sigue pendiente y no se declara PASS |

### 2.1 Evaluación 020-B contra el crosswalk

| Contrato | Evaluación 020-B |
|---|---|
| OLA-H01 | No se tocaron `providerSecrets.ts` ni el cifrado de secretos de proveedor; sigue siendo un límite separado de TDA. |
| OLA-H02 / D21-H02 | Sin superficie de red añadida; prueba estática existente y nueva revisión sin imports de red en módulos TDA. TDA no autoriza red. |
| OLA-H03 / D21-H03 | Registros TDA solo contienen metadatos, `protectedWrapKey` y `wrappedDek` cifrado; ancla temporal contiene `highWaterMs`/`uptimeSeconds` protegidos; sin contraseña/DEK/wrapKey en claro. |
| OLA-H04 / D21-H04 | AES-256-GCM/scrypt/DEK/AAD/CV1 preservados; `trust.strictMode` es aditivo y compatible con vaults v0.3.1; `providerSecrets.ts` intacto. |
| OLA-H05 / D21-H05 / D21-H06 | R-01/R-02 corrigen revocación y expiración fail-closed; A-08/A-09/A-01/A-02 y pruebas de fallo de escritura en verde. |
| OLA-H06 | La contraseña maestra no se persiste; las autorizaciones solo envuelven la DEK con `wrapKey` protegida por SO. |
| OLA-H07 | Ruta A implementada: bandera persistida `strictMode` bloquea persistencia y limpia el almacén; el opt-in portable explícito queda documentado como excepción (ver §3). |
| D21-H07 | Las autorizaciones y anclas viven fuera de `chatsy-data/`, no se incluyen en ZIP/respaldo cifrado y el binding no depende de ruta. Smoke de la candidata extraída del ZIP verificó ausencia de datos de dispositivo en el perfil portable. |
| OLA-H08 | `publicStatus()` sigue sin exponer DEK/contraseña/`protectedWrapKey`/`wrappedDek`/`trust.token`; pruebas de fuga en verde. |
| OLA-H09 | `providerSecrets.ts` y política SSRF no modificados; SEC-01..03 siguen abiertos HIGH y fuera de alcance. |
| OLA-H10 | No se integró a main/OLA 0; rama/worktree independiente; no push. |
| OLA-H11 | Migración heredada intacta; sin migraciones reales; pruebas de vaults v0.3.1 y backups cifrados en verde. |
| OLA-H12 / D21-H12 | Este documento distingue implementación, pruebas ejecutadas y pendientes; no cierra hallazgos de auditoría por inferencia. |
| D21-H08 | Sin red/telemetría/descargas nuevas en TDA. |
| D21-H09 | HYG-01 corregido: diagnósticos de higiene/artefactos no imprimen valores; pruebas centinela en verde. |
| D21-H10 | Vaults v0.3.1, backups y fallos de persistencia probados; artefacto histórico v0.3.1 intacto y candidato separado. |
| D21-H11 | `CHATSY_APP_UPDATES_ENABLED=false`, workflows no modificados, sin firma ni release ni push; G7 sigue abierto. |

## 3. Decisión R-05 / TDA-04 (ruta A)

Se eligió la ruta A del paquete de auditoría, sin editar contratos congelados de OLA 0:

- El modo estricto es una bandera persistida en `vault.json` (`trust.strictMode=true`), no solo una sugerencia de UI.
- Con la bandera activa, `unlock` persistente falla con `TRUSTED_DEVICE_STRICT_MODE`, la UI deshabilita radios persistentes y `tryAutoUnlock` no lee ni escribe el almacén del anfitrión.
- Restaurar modo estricto limpia DEK, rota token, borra autorizaciones y anclas; desactivarlo requiere una acción explícita.
- En portable sin modo estricto, «Recordar en este equipo» sigue siendo un opt-in explícito que escribe la autorización local fuera de `chatsy-data/` (excepción documentada en `PORTABLE_ARCHITECTURE.md` y `CREDENTIAL_VAULT.md`); la UI ya no muestra el aviso de modo estricto cuando la bandera no está activa.
- Prueba en build portable real: `TRUSTED_DEVICE_REGRESSION_TESTS.md` y `MISSION_020B_REPORT.md` registran el smoke de la candidata extraída y la ausencia de escrituras en el anfitrión cuando el modo estricto está persistido.

## 4. Hallazgos de auditoría 020-A → estado 020-B

| Hallazgo | Severidad | Requisito | Estado en candidata 020-B | Cierre |
|---|---|---|---|---|
| TDA-01 | HIGH | R-01 | Corregido y probado con A-08/A-09 y fallos de escritura | Pendiente de reauditoría independiente |
| TDA-02 | HIGH | R-02 | Corregido tras 024-E/024-F: ancla temporal + `bootId`, A-01/A-02, regresiones E20-01 y F20-01; reinicio, discontinuidad o identidad de arranque no verificable exigen contraseña en `24h`/`7d` sin fallback de uptime | Pendiente de reauditoría independiente |
| TDA-03 | MEDIUM | R-04 | Reordenado en secuencia de preboot; prueba unidad/orden + smoke empaquetado | Pendiente de reauditoría; G7 separado |
| TDA-04 | MEDIUM | R-05 | Modo estricto persistido aplicado (ruta A); prueba unidad/UI/smoke | Pendiente de reauditoría/owner |
| TDA-05 | LOW | R-06 | Estado verificado (`unverified`/`corrupt`), sin modalidad persistente falsa | Pendiente de reauditoría |
| TDA-06 | LOW | R-07 | Semántica por fila fijada y etiquetada en UI | Pendiente de reauditoría |
| TDA-07 | LOW | R-08 | Servicio de ciclo de vida conectado a `will-quit`; prueba real Application | Pendiente de reauditoría |
| HYG-01 | HIGH | R-03 | Diagnósticos sanitizados; prueba centinela CLI | Pendiente de reauditoría |
| HYG-02 | MEDIUM | R-09 | Reglas ampliadas + allowlist contextual PEM; fixture positivo/negativo | Pendiente de reauditoría |
| HYG-03 | MEDIUM/gate | R-11 | Candidata real generada, staging/ZIP/checksums/smoke documentados | Pendiente de reauditoría/M-03 |
| HYG-04 | MEDIUM | R-10 | Allowlist de staging; archivo raíz extra falla | Pendiente de reauditoría |
| CON-01 | MEDIUM | R-12 | Crosswalk `OLA-Hxx` / `D21-Hxx` publicado | Pendiente de revisión de integrador/owner |

## 5. Límites que no se cierran en 020-B

- **SEC-01, SEC-02 y SEC-03:** siguen **ABIERTOS HIGH**; no se tocaron proveedores, red ni `providerSecrets.ts`.
- **G7 Native Updater:** sigue siendo gate obligatorio de primera publicación; `CHATSY_APP_UPDATES_ENABLED=false`; la prueba E2E de actualización/rollback pendiente con TDA en builds empaquetadas no se declara cerrada por el smoke de arranque de 020-B.
- **M-03:** el control y la candidata están validados internamente; el cierre formal y la decisión de distribución corresponden a reauditoría/owner. El ZIP histórico v0.3.1 sigue intacto y no es publicable.
- **Campos de dispositivo:** segunda cuenta Windows, segunda PC/VM, USB/SSD físico, cambio real de letra de unidad, suspensión/hibernación, Linux real con keyring y prefijo `v11`, Norton en entorno limpio, Authenticode y firma de updater siguen pendientes.
- **Reloj local y reinicios:** la defensa R-02 detecta retrocesos dentro del mismo arranque con `highWaterMs` + `uptimeSeconds` y, desde 024-E/024-F, rechaza `24h`/`7d` con `clock_restart` ante caída de uptime, cambio de `bootId`, uptime inválido o `bootId` ausente/inválido/ilegible en cualquiera de las dos observaciones, sin excepción basada solo en uptime y sin cachear lecturas fallidas. No es una fuente de tiempo confiable externa: la tolerancia de 60 s puede extender el TTL como máximo 60 s; `until_revoked` no caduca por definición; y un atacante con control del arranque/SO podría falsificar `bootId`. Si el SO no puede proveer `bootId`, las modalidades temporales quedan deliberadamente indisponibles hasta autenticarse. Se documenta como riesgo residual y no como PASS de expiración criptográficamente exacta.
