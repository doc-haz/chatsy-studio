# CHATSY STUDIO — Informe de remediación Trusted Device y Release Hygiene (MISIÓN 020-B)

> **Fecha:** 2026-12-21 (America/Mexico_City).
> **Base:** candidata congelada de MISIÓN 020 `7a04490c9b86c5fec5a97d682cb6784135e4023c` sobre v0.3.1 `b5393e94f113d7643b8a83b161b0a46783b868a8`.
> **Rama/worktree:** `mission020b-trusted-device-remediation`, worktree independiente `Chatsy Studio-mission020b`.
> **Dictamen máximo de esta entrega:** **READY FOR INDEPENDENT REAUDIT** (listo para reauditoría independiente). No se declara `APPROVED`: los hallazgos se corrigen en la implementación candidata y **solo DIESEL/auditoría independiente puede cerrarlos**. No se autoriza integración a main/OLA 0, uso con credenciales reales, distribución pública ni activación del Native Updater.
> **Evidencia y detalle:** [TRUSTED_DEVICE_REMEDIATION_MATRIX.md](TRUSTED_DEVICE_REMEDIATION_MATRIX.md), [TRUSTED_DEVICE_REGRESSION_TESTS.md](TRUSTED_DEVICE_REGRESSION_TESTS.md), [RELEASE_HYGIENE_REMEDIATION.md](RELEASE_HYGIENE_REMEDIATION.md), [MISSION_020B_REPORT.md](MISSION_020B_REPORT.md).

## 1. Objetivo y restricciones respetadas

Implementar el paquete R-01..R-13 del informe de auditoría `MISSION_020A_REPORT.md` §6 sobre la candidata congelada de 020, sin modificar los documentos originales de auditoría ni sus hashes, sin integrar a main/OLA 0, sin cambiar contratos congelados de OLA 0, sin implementar LOCAL AI/TASTE, sin tocar CHATSY HOME/DRIVE/NOVA, sin claves productivas, firma, release, push ni Native Updater (`CHATSY_APP_UPDATES_ENABLED=false`).

- Todos los documentos de auditoría de `mission020a` permanecieron intactos; los cinco entregables nuevos de 020-B se listan en §6.
- El ZIP histórico `CHATSY-STUDIO-0.3.1-win-x64-portable.zip` y sus checksums no se modificaron. Cualquier candidata 020-B es un artefacto interno no distributable en un directorio separado, con nombre/sufijo `INTERNAL-CANDIDATE` y metadata explícita; no es un artefacto oficial.
- SEC-01, SEC-02 y SEC-03 siguen **abiertos HIGH**; G7 (primera publicación con updater) sigue siendo gate obligatorio; no se cerraron por inferencia.
- No se usaron datos reales, credenciales reales ni perfiles de producción; todas las pruebas nuevas usan perfiles/vaults/secretos sintéticos en directorios temporales.

## 2. Decisiones de diseño registradas

| Tema | Decisión 020-B | Motivo |
|---|---|---|
| **R-01 revocación** | Rotar `trust.token` siempre que exista, aun si el directorio de autorizaciones está ausente/ilegible; limpieza de archivos secundaria. Distinguir ausente/ilegible. Si la escritura del vault falla, no informar éxito: propagar error y escribir marcador `vault.trust-revocation.json` si es posible. | Cumple el contrato de bloqueo manual/revocación de OLA-H05/D21-H06; el token es la garantía criptográfica. |
| **R-02 temporal** | Ancla `<vaultFingerprint>.clock` protegida por SO con `highWaterMs` + `uptimeSeconds` + `bootId`; tolerancia 60 s; fail-closed ante ausente/corrupto/retroceso/futuro/uptime inconsistente; 024-E (E20-01): caída de uptime, cambio de `bootId` o uptime inválido rechazan `24h`/`7d` con `clock_restart`; 024-F (F20-01): si `bootId` falta, es inválido o no puede leerse en el ancla o en la observación actual, `24h`/`7d` rechazan incondicionalmente sin excepción por uptime y las lecturas fallidas no se cachean; `until_revoked` (sin TTL) conserva su política; base nueva solo por contraseña explícita. Límite documentado: tolerancia 60 s, `until_revoked` sin caducidad y spoofing de `bootId` solo con control del arranque/SO. | Defensa proporcionada sin introducir una dependencia de tiempo externo ni cambiar el esquema criptográfico del vault; se documenta honestamente el límite. |
| **R-04 arranque** | Extraer `runPrebootAutoUnlockSequence` y llamar al auto-desbloqueo después de todos los gates de preboot y `app.whenReady()`, antes de `registerAll`/bootstrap. G7 no se declara cerrado por esto. | Evita competir con updater/reset/reubicación/restauración; mantiene G7 separado. |
| **R-05 strict portable** | **Ruta A**: bandera persistida `trust.strictMode=true` en `vault.json`, bloqueo de modalidades persistentes, UI deshabilitada, auto-desbloqueo sin lecturas/escrituras del almacén, limpieza de autorizaciones/anclas y desactivación explícita (`disable_strict`). `feature.credentials.trusted_device_dir` se añadió a `NO_ENSURE` en `pathRegistry.ts` para que resolver la ruta no auto-cree el directorio del anfitrión; solo una escritura real de autorización/ancla lo materializa. No se editaron contratos congelados de OLA 0. | Aplica el modo estricto como invariante ejecutable sin romper compatibilidad de vaults v0.3.1. El opt-in portable fuera de `chatsy-data/` queda documentado como excepción cuando strict no está activo (OLA-H07 / D21-H07). |
| **R-06 estado verificado** | `verifyCurrent` valida estructura + protector + descifrado AAD + ancla temporal; estados `active/expired/corrupt/unverified`; `unlockMode` persistente solo si `active` y sin fallo de intento. | Evita presentar como activa una autorización que no puede usarse (TDA-05/A-07). |
| **R-07 revocación por fila** | Revocar fila antigua solo borra esa fila; solo la fila actual (`id === currentBinding`) rota token y revoca; UI etiqueta «Revocar autorización actual» vs «Revocar». | Semántica explícita y predecible; A-03. |
| **R-08 cierre** | `CredentialVaultLifecycleService` registrado al final de `serviceRegistry.ts`; `onStop` llama `credentialVault.shutdown()`; `shutdown` limpia DEK, marca bloqueo y actualiza ancla. | Cierre ordenado real; cubre TDA-07 sin depender solo de terminación del proceso. |
| **R-03/R-09/R-10** | Diagnósticos de higiene sin valor detectado; reglas de artefactos para PEM/POSIX/rutas privadas Windows/tokens con allowlist contextual PEM estrecha; allowlist de staging por niveles y rechazo de archivos extra. | Cierra HYG-01/02/04 con pruebas positivas/negativas y límites documentados. |
| **R-11 candidata** | Modo candidato separado de `dist/` con sufijo `INTERNAL-CANDIDATE`; ejecución completa de staging/higiene/checksums/artefactos/ZIP y smoke de ejecución; histórico v0.3.1 intacto. | Evidencia real para HYG-03 sin convertirse en artefacto oficial ni tocar v0.3.1. |
| **R-12 crosswalk** | Prefijos únicos `OLA-Hxx` (019-A) y `D21-Hxx` (021-A) publicados en la matriz §2; toda orden/aceptación 020-B usa prefijo. Documentos fuente congelados sin editar. | Resuelve CON-01. |
| **R-13 verdad** | Corregidas las afirmaciones falsas de los reportes 020 (fila 11 de validación, higiene sin impresión, modo estricto, arranque temprano, estado activo manipulado) y añadida evidencia 020-B; pendientes de campo siguen pendientes. | Cumple verdad de estado sin inflar PASS. |

## 3. Evidencia antes → después (sondas A-01..A-09)

| Sonda | 020-A (observado por DIESEL) | 020-B (implementación y prueba permanente) |
|---|---|---|
| A-01 | Tras vencer 24 h y retroceder el reloj a +23 h, manager nuevo autodesbloqueaba | `tryAutoUnlock() === false`; 24 h/7 d en límite exacto y retroceso posterior fallan; estado no `active`, `unlockMode always_ask` |
| A-02 | Autorización creada con reloj 2030 seguía desbloqueando al corregir a 2026 | Rechazo fail-closed tras corrección; solo contraseña explícita reestablece y permite nueva autorización |
| A-03 | Revocar fila antigua A borraba también la actual B | Revocar A solo elimina A; token sin cambio; B sigue autodesbloqueando; revocar B actual rota token y bloquea |
| A-04 | Manipulación de modalidad/fechas/blob/binding fallaba cerrado | Se mantiene (no regresión de integridad AES-GCM/AAD/estructura) |
| A-05 | Cambio de contraseña invalidaba registro antiguo | Se mantiene (contraseña anterior falla; nueva abre; registro antiguo no autodesbloquea) |
| A-06 | Vault v0.3.1 sin `trust` compatible | Se mantiene; `trust` y `strictMode` son aditivos |
| A-07 | Registro manipulado se mostraba `active` y `unlockMode 24h` pese al fallo | Estado `corrupt`/`unverified` (nunca `active`), `unlockMode always_ask`, error definido; protector no disponible también `unverified` |
| A-08 | `lock()` con directorio inaccesible no rotaba token ni daba error; al restaurar autodesbloqueaba | `lock()` rota token aun con directorio ausente o ilegible; en ilegible deja `trustedDeviceError`; al restaurar, manager nuevo no autodesbloquea |
| A-09 | `unlock('always_ask')` con directorio inaccesible dejaba autorización viva | Rota token, devuelve estado solicitado con error sanitizado; al restaurar, manager nuevo no autodesbloquea |

Pruebas adicionales de remediación: fallo de escritura del vault en `lock`/`unlock` con marcador pendiente; ancla temporal ausente/corrupta/uptime inconsistente; modo estricto persistido y desactivación explícita; cierre real `will-quit` con DEK en ceros; orden de preboot; CLI de higiene con centinelas sin fuga; escaneo de artefacto con PEM/POSIX/rutas privadas/tokens y allowlist contextual; staging con archivo raíz extra falla.

**Remediación 024-E (TDA-02/E20-01):** `trustedDevice.test.ts` añade la regresión permanente del bypass reportado (autorización `24h`/`7d`, `shutdown()`, caída de uptime y reloj dentro del TTL → `tryAutoUnlock() === false`, estado `unverified` con `reason: clock_restart`, `unlockMode: always_ask`), el reinicio enmascarado con `bootId` distinto y uptime que supera la base, la ausencia de `bootId` cuando el SO lo provee, la lectura de uptime `NaN` y la supervivencia de `until_revoked` al reinicio con rechazo de retroceso de reloj.

**Remediación 024-F (F20-01):** para `24h`/`7d`, un `bootId` ausente, inválido o ilegible en el ancla o en la observación actual rechaza incondicionalmente el auto-desbloqueo (`clock_restart`/`clock_corrupt`) y exige contraseña; no existe excepción basada solo en uptime y `readSystemBootId` ya no cachea lecturas fallidas. Regresiones permanentes con ambos `bootId` nulos, solo el actual nulo, proveedor que lanza, `7d`, ancla con `bootId` inválido y política conservada de `until_revoked`.

## 4. Archivos modificados/creados (código y pruebas)

**Main/shared:**
- `src/main/services/credentials/vaultCore.ts` (`trust.strictMode` aditivo + códigos de error)
- `src/main/services/credentials/trustedDevice.ts` (ancla temporal, verificación/estados, revocación por fila, errores estrictos, limpieza de anclas)
- `src/main/services/credentials/credentialVault.ts` (rotación fail-closed, marcador pendiente, modo estricto, verificación de estado, `disableStrictMode`, `shutdown`)
- `src/main/services/credentials/credentialVaultService.ts` (`disableStrictCredentialVaultMode`)
- `src/main/services/credentials/CredentialVaultLifecycleService.ts` (nuevo)
- `src/main/core/application/serviceRegistry.ts` (registro del servicio de ciclo de vida)
- `src/main/core/preboot/startupSequence.ts` (nuevo) y `src/main/main.ts` (orden de preboot/auto-unlock)
- `src/main/core/paths/pathRegistry.ts` (`feature.credentials.trusted_device_dir` en `NO_ENSURE`: sin auto-creación al resolver ruta)
- `src/main/ipc/handlers/credentialVault.ts` y `src/shared/ipc/schemas/credentialVault.ts` (`strictMode`, `unverified`/`reason`, ruta `disable_strict`)
- `src/renderer/components/credentials/CredentialVaultPanel.tsx` y `src/renderer/i18n/locales/*.json` (18 catálogos; 4 claves nuevas en cada uno: `authorization_status.unverified`, `strict_mode_active_notice`, `strict_mode_disabled_notice`, `disable_strict_mode`)

**Higiene/empaquetado:**
- `scripts/chatsy/release-hygiene-rules.mjs` (reglas y findings sanitizados)
- `scripts/chatsy/check-release-hygiene.mjs` (allowlist de staging y salida sanitizada)
- `scripts/chatsy/check-chatsy-artifacts.mjs` (reglas ampliadas, allowlist contextual PEM, cobertura y errores sanitizados)
- `scripts/chatsy/build-portable-zip.mjs` (modo candidato interno separado de `dist/`)
- `.gitignore` (ignora `.portable-build*` de staging/candidatos)

**Pruebas:**
- `src/main/services/credentials/__tests__/trustedDevice.test.ts` (33 pruebas)
- `src/main/core/application/__tests__/Application.shutdown.test.ts` (cierre real)
- `src/main/core/preboot/__tests__/startupSequence.test.ts` (nuevo)
- `src/renderer/components/credentials/__tests__/CredentialVaultPanel.test.tsx` (6 pruebas)
- `scripts/__tests__/release-hygiene.test.ts` (ampliada)
- `scripts/__tests__/artifact-hygiene.test.ts` (nuevo)

**Documentación:** nuevos entregables listados en §6; actualización de verdad de estado en `TRUSTED_DEVICE_ARCHITECTURE.md`, `TRUSTED_DEVICE_SECURITY.md`, `TRUSTED_DEVICE_VALIDATION.md`, `RELEASE_HYGIENE_REPORT.md`, `MISSION_020_REPORT.md`, `CREDENTIAL_VAULT.md`, `PORTABLE_ARCHITECTURE.md`, `SECURITY.md` e `IDENTITY.md`.

## 5. Evidencia de build candidato y ejecución

### 5.1 Candidata 020-B

- Build interno: `2026-12-21T18:23:26.695Z`, versión empaquetada `0.3.1`, etiqueta `020b`.
- ZIP interno separado de `dist/`: `.portable-build-020b-artifacts/CHATSY-STUDIO-0.3.1-020b-INTERNAL-CANDIDATE-win-x64-portable.zip` (449,532,647 bytes).
  - SHA-256: `70ace4161468d7a7e9dd5adcc373b0dbec81dcbdb54d662fdfe4552868c1198e`
  - SHA-512: `478d4a509a6c420d5f02a28cd392a5ba3def8f21da199cab8c5f161a5ed70df0992370b5529135c18163b4faa1e5b7c6379880ef100a6e3a95c0b69a8cd625f4`
- `CANDIDATE-020b-INFO.json`: `internalCandidate: true`, `distributable: false`; checksums externos coincidentes; `SHA256SUMS.txt` interno verificado sobre 1,400 archivos.
- Histórico `CHATSY-STUDIO-0.3.1-win-x64-portable.zip` intacto (SHA-256 y SHA-512 verificados de nuevo); sin `dist/` oficial en el worktree 020-B.

### 5.2 Controles ejecutados sobre la candidata

- `check-release-hygiene --unpacked`: 23 archivos en staging / 24 en extracción limpia, 0 findings; salida sanitizada.
- `check-chatsy-artifacts --unpacked`: exit 0; `app.asar` 20,498 entradas, 4,555 textos; `app.asar.unpacked` 533 textos ≤ 8 MiB escaneados, 0 mayores omitidos, 563 no-texto no escaneados por contenido; 1,400 checksums verificados; 14 marcadores prohibidos ausentes.
- Smoke de ejecución desde el ZIP extraído: vault sintético con `trust.strictMode=true`; `CHATSY STUDIO.exe` arrancó con renderer cargado (CDP `ready: true`, Chrome 156), `Browser.close` con salida `exitCode: 0`, `forced: false`; `chatsy-data` creado dentro del árbol extraído; **`%APPDATA%\ChatsyStudio\trusted-devices` ausente antes y después** (`hostTrustedDevicesExists: false`), validando R-05/TDA-04 en build portable real (incluida la corrección `NO_ENSURE` de `pathRegistry`: resolver la ruta no crea el directorio y estricto no lo materializa).
- Observación de smoke: cerrar por CDP a los 2 s de cargar el primer target, mientras una subventana aún inicializaba, produjo un `TypeError: Object has been destroyed` de `BrowserWindow` registrado por CrashTelemetry (sin tocar vault/trusted-device); con 15 s de asentamiento no se reprodujo y el cierre terminó en código 0. Se documenta como carrera de cierre/ventana observada en la app empaquetada, no como PASS de prueba interactiva completa; no afecta la evidencia de no-escritura en modo estricto.

### 5.3 Evidencia de pruebas de la remediación

- Main dirigido (10 archivos): **196 passed, 1 skipped, 0 failed**; el skip es preexistente (`deviceIdentity.test.ts`, Windows).
- Renderer dirigido (2 archivos): **46 passed, 0 failed**.
- Scripts dirigidos (4 archivos): **22 passed, 0 failed**.
- `typecheck:node` / `typecheck:web`: 0 errores; `pnpm build`: exit 0; `chatsy:i18n:check`: OK (7,905 renderer / 425 main); `chatsy:hygiene:check`: 10 archivos / 0 findings; `oxlint --deny-warnings` y `oxfmt --check` dirigidos: OK.
- Detalle y comandos: `TRUSTED_DEVICE_REGRESSION_TESTS.md`, `MISSION_020B_REPORT.md` §5-§6 y `RELEASE_HYGIENE_REMEDIATION.md` §5.

## 6. Handoff para reauditoría independiente

1. Verificar el crosswalk `OLA-Hxx`/`D21-Hxx` en `TRUSTED_DEVICE_REMEDIATION_MATRIX.md` §2 y que las órdenes/aceptación citen prefijos.
2. Reproducir las regresiones A-01..A-09 y fallos de escritura/modo estricto/cierre en `trustedDevice.test.ts`, `Application.shutdown.test.ts`, `startupSequence.test.ts` y UI.
3. Reproducir HYG-01 con centinelas en CLI, HYG-02 con fixtures `app.asar`, HYG-04 con archivo raíz extra y R-11 sobre la candidata interna.
4. Confirmar hashes del histórico v0.3.1 y de los documentos de auditoría 020-A; no integrar a main/OLA 0 hasta dictamen independiente.
5. Mantener SEC-01..03 y G7 como gates abiertos; no publicar/distribuir la candidata interna ni el ZIP histórico.

## 6. Entregables nuevos

- `docs/chatsy/TRUSTED_DEVICE_REMEDIATION_REPORT.md` (este documento)
- `docs/chatsy/TRUSTED_DEVICE_REMEDIATION_MATRIX.md`
- `docs/chatsy/TRUSTED_DEVICE_REGRESSION_TESTS.md`
- `docs/chatsy/RELEASE_HYGIENE_REMEDIATION.md`
- `docs/chatsy/MISSION_020B_REPORT.md`

## 7. Riesgos residuales y límites honestos

1. **Reloj local:** el ancla temporal detecta retrocesos observados y creaciones adelantadas, y desde 024-F exige contraseña para `24h`/`7d` cuando no puede verificar `bootId` en ambas observaciones. No es una fuente de tiempo confiable externa: la tolerancia de 60 s puede extender el TTL como máximo 60 s, `until_revoked` no caduca por definición y un atacante con control del arranque/SO podría falsificar `bootId`; no se presenta como expiración criptográficamente exacta ante ese adversario.
2. **Mismo usuario/equipo:** la autorización local es válida para el entorno de seguridad del usuario/equipo; malware o cualquier proceso en la misma sesión puede usar o leer el almacén desbloqueado. No protege contra administrador local, keyloggers ni volcados de memoria.
3. **Copias antiguas/equipos desconectados:** no hay revocación remota; copias previas del perfil con su autorización antigua siguen válidas en su propio equipo hasta actualizarse/revocarse allí.
4. **G7 / Native Updater:** no se activó el updater; la prueba E2E de actualización/rollback con TDA en builds empaquetadas sigue siendo un gate separado no cerrado por 020-B.
5. **SEC-01..03:** HIGH abiertos fuera de alcance; no se corrigieron ni se declaran cerrados.
6. **Campos físicos/Linux/Mac:** segunda cuenta Windows, segunda PC/VM, USB/SSD físico, cambio real de letra de unidad, suspensión/hibernación, Linux real con keyring/prefijo `v11`, macOS Keychain, Norton en entorno limpio y Authenticode siguen pendientes; no hay PASS de campo.
7. **Higiene:** el control es de patrones de alta confianza, no DLP universal; hay límites de extensiones/tamaño en `app.asar.unpacked` y binarios distintos de `CHATSY STUDIO.exe` no se escanean por contenido; documentado en `RELEASE_HYGIENE_REMEDIATION.md`.
8. **M-03:** el control y la candidata interna se validaron con evidencia real y el histórico v0.3.1 sigue intacto/no publicable; el cierre formal de M-03 y cualquier publicación requieren reauditoría independiente y gates de release/owner.
