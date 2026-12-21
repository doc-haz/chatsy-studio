# CHATSY STUDIO — Informe final MISIÓN 020

> **Misión:** Trusted Device Auto-Unlock & Release Hygiene (M-03).
> **Base funcional:** v0.3.1 (`b5393e94f1`), rama `mission020-trusted-device` en worktree independiente.
> **Fecha:** 2026-12-21.
> **Responsable:** EXTRA.
> **Estado:** implementación y pruebas automatizadas completadas; **pendiente de auditoría independiente de DIESEL**. No se autoriza distribución pública.
>
> **Nota de actualización MISIÓN 020-B (2026-12-21):** este informe describe la candidata 020 previa a la auditoría DIESEL `MISSION_020A_REPORT.md`, cuyo dictamen fue **BLOCKED** con TDA-01..07, HYG-01..04 y CON-01. Las afirmaciones de 020 sobre auto-desbloqueo temprano (`app.whenReady().then`), modo estricto aplicado, higiene sin impresión de valores y estado público de autorizaciones manipuladas quedaron corregidas en la rama `mission020b-trusted-device-remediation`. La fuente de verdad actualizada es `MISSION_020B_REPORT.md`, `TRUSTED_DEVICE_REMEDIATION_REPORT.md`, `TRUSTED_DEVICE_REMEDIATION_MATRIX.md`, `TRUSTED_DEVICE_REGRESSION_TESTS.md` y `RELEASE_HYGIENE_REMEDIATION.md`. Este documento se conserva como registro histórico de 020; no declara cierre de auditoría.

## 1. TL;DR

Se implementó el desbloqueo automático opcional del Credential Vault con cinco modalidades: `always_ask` (predeterminada), `session`, `24h`, `7d` y `until_revoked`. Las autorizaciones persistentes se guardan fuera de `chatsy-data/` en almacenamiento protegido del sistema operativo (DPAPI en Windows; keyring/Secret Service verificado en Linux; Keychain en macOS), con binding criptográfico al vault y revocación por rotación de token + AAD. La contraseña maestra y la DEK nunca se guardan sin protección.

Se saneó `docs/chatsy/NORTON_DETECTIONS.md` (M-03), se añadió un control automático de higiene al pipeline de empaquetado y se conservaron intactos el ZIP histórico v0.3.1 y sus checksums. No se tocaron CHATSY HOME, CHATSY DRIVE real, credenciales reales, conversaciones, información clínica, proveedores LOCAL AI, Native Updater ni workflows; no hubo push, release ni artefacto oficial nuevo.

## 2. Dictamen

- **Implementación:** completa para el alcance solicitado, con pruebas unitarias, de componente, integración con SQLite y una verificación real parcial de DPAPI/safeStorage en Windows.
- **Dictamen:** **LISTO PARA AUDITORÍA INDEPENDIENTE DE DIESEL**; no aprobado definitivamente. No se declara PASS físico ni Linux real.
- **Distribución pública:** **NO AUTORIZADA**. El actualizador permanece deshabilitado (`CHATSY_APP_UPDATES_ENABLED=false`); no se generó un ZIP nuevo.

## 3. Arquitectura implementada

| Área | Implementación |
|---|---|
| Criptografía del vault | Sin cambios en AES-256-GCM, scrypt (`N=32768, r=8, p=1`), DEK, AAD por scope ni tokens `CV1:` |
| Extensión de formato | Campo opcional `trust: { version: 1, token }` en `vault.json` (32 bytes aleatorios); compatible con vaults v0.3.1 sin el campo |
| Modalidades | `always_ask`, `session`, `24h`, `7d`, `until_revoked`; `always_ask` es el valor predeterminado en backend y UI |
| Autorización local | Registro `chatsy-trusted-device` v1 en `<appData>/ChatsyStudio/trusted-devices` (Windows: `%APPDATA%\ChatsyStudio\trusted-devices`), fuera de `chatsy-data/` |
| Protección de la DEK | `wrapKey` aleatoria de 32 bytes protege la DEK con AES-256-GCM y AAD `chatsy-trusted-device:v1\|fingerprint\|binding\|modalidad\|fechas`; `wrapKey` se protege con `safeStorage` del SO |
| Vinculación | `vaultFingerprint` (material criptográfico del vault) + `vaultBinding` (fingerprint + token de confianza); no depende de rutas ni de la letra de unidad |
| Lifecycle | Auto-desbloqueo temprano al arrancar antes de servicios `WhenReady`; migración/preferencias tras bootstrap; bloqueo manual revoca; cambio de contraseña invalida; revocaciones y modo estricto rotan token y eliminan registros |
| Protección Windows | Electron `safeStorage`/DPAPI del usuario; el `Local State` del perfil está protegido por DPAPI; fallo => contraseña maestra |
| Protección Linux | Solo `gnome_libsecret`, `kwallet`, `kwallet5`, `kwallet6` con `v11`; `basic_text`/`unknown`/ausencia de keyring => persistente deshabilitado y contraseña maestra |
| IPC | Rutas `credential_vault.status.get`, `unlock({password, modality?})`, `trusted_devices.list|revoke_current|revoke|forget_all|restore_strict`; solo metadatos, sin secretos ni DEK |
| UI | Selector de modalidad visible con bloque **«Recordar en este equipo»**, aviso de almacenamiento del SO y equipos compartidos; estado de protección, autorización actual, fechas, modalidad, lista de autorizaciones conocidas, revocación, olvidar todas y modo estricto |
| Traducciones | es-MX y es-ES traducidas; en-US base; resto de locales con las nuevas claves para mantener paridad; `chatsy:i18n:check` OK |
| Higiene M-03 | `NORTON_DETECTIONS.md` saneado; `release-hygiene-rules.mjs`, `check-release-hygiene.mjs`, `pnpm chatsy:hygiene:check`, integración antes de checksums/ZIP y escaneo de alta confianza en `check-chatsy-artifacts.mjs` |

Documentos de diseño y seguridad: `TRUSTED_DEVICE_ARCHITECTURE.md`, `TRUSTED_DEVICE_SECURITY.md`, `TRUSTED_DEVICE_VALIDATION.md`, `RELEASE_HYGIENE_REPORT.md`.

## 4. Archivos modificados y creados

**Código main/shared:**
- `src/main/services/credentials/vaultCore.ts`
- `src/main/services/credentials/trustedDeviceStorage.ts` (nuevo)
- `src/main/services/credentials/trustedDevice.ts` (nuevo)
- `src/main/services/credentials/credentialVault.ts`
- `src/main/services/credentials/credentialVaultService.ts`
- `src/main/core/paths/pathRegistry.ts`
- `src/main/ipc/handlers/credentialVault.ts`
- `src/main/main.ts`
- `src/shared/ipc/schemas/credentialVault.ts`

**Renderer e i18n:**
- `src/renderer/components/credentials/CredentialVaultPanel.tsx`
- `src/renderer/i18n/locales/*.json` (18 catálogos; 42 claves nuevas en cada uno)

**Pruebas:**
- `src/main/services/credentials/__tests__/trustedDevice.test.ts` (nuevo; 20 pruebas)
- `src/main/services/credentials/__tests__/credentialVaultService.test.ts`
- `src/main/core/paths/__tests__/pathRegistry.test.ts`
- `src/renderer/components/credentials/__tests__/CredentialVaultPanel.test.tsx` (nuevo; 4 pruebas)
- `scripts/__tests__/release-hygiene.test.ts` (nuevo; 4 pruebas)
- `scripts/__tests__/desktop-packaging.test.ts`

**Empaquetado e higiene:**
- `scripts/chatsy/release-hygiene-rules.mjs` (nuevo)
- `scripts/chatsy/check-release-hygiene.mjs` (nuevo)
- `scripts/chatsy/check-chatsy-artifacts.mjs`
- `scripts/chatsy/build-portable-zip.mjs`
- `package.json`

**Documentación:**
- Nuevos: `docs/chatsy/TRUSTED_DEVICE_ARCHITECTURE.md`, `TRUSTED_DEVICE_SECURITY.md`, `TRUSTED_DEVICE_VALIDATION.md`, `RELEASE_HYGIENE_REPORT.md`, `MISSION_020_REPORT.md`.
- Actualizados: `docs/chatsy/NORTON_DETECTIONS.md`, `CREDENTIAL_VAULT.md`, `PORTABLE_ARCHITECTURE.md`, `SECURITY.md`, `IDENTITY.md`, `portable/LEEME.txt`, `portable/README-PORTABLE.txt`, `docs/README.md`.

## 5. Commits locales

- `a81a998661` — `feat(credentials): add trusted-device auto-unlock and M-03 release hygiene` (código, pruebas, traducciones, documentos de arquitectura/seguridad/validación/higiene y controles).
- `c07f0cea23` — `docs(chatsy): add mission 020 final report` (este informe).
- Commit documental que registra los hashes anteriores: el último commit de la rama `mission020-trusted-device`.

No se hizo push. El trabajo de NOVA/DIESEL y el worktree `mission017-worktree` no se modificaron.

## 6. Pruebas ejecutadas

| Prueba | Resultado | Tipo |
|---|---|---|
| `typecheck:node` y `typecheck:web` | 0 errores | Estático |
| `pnpm build` | exit 0 (main, renderer, preload, utility-process, pi-acp) | Build |
| Main dirigido: 8 archivos | 172 passed, 1 skipped, 0 failed | Unitario/integración |
| Renderer dirigido: 2 archivos | 44 passed, 0 failed | Componente/jsdom |
| Scripts dirigidos: 3 archivos | 16 passed, 0 failed | Unitario |
| `chatsy:i18n:check` | OK: 7,901 renderer / 425 main; UTF-8/Unicode/placeholders/terminología | Control |
| `checkTranslationValues` | 168,988 comprobaciones, 0 fallos | Control |
| `chatsy:hygiene:check` | OK: 10 archivos empaquetados, 0 findings | Control |
| `check-version-consistency` / `check-providers` | OK (0.3.1 stable; 71 proveedores) | Control |
| `oxlint --deny-warnings` / `oxfmt --check` dirigidos | OK | Estático |
| Sonda real DPAPI/safeStorage (2 procesos, Windows, usuario/equipo actual) | `roundTrip: true` en rutas síncrona y asíncrona | Integración real parcial |

Matriz completa 1–23 en `TRUSTED_DEVICE_VALIDATION.md`. Las pruebas 1–23 están cubiertas con protectores simulados/archivos sintéticos, excepto la sonda real DPAPI parcial indicada. `pnpm i18n:check` completo falla por orden preexistente de catálogo en `en-us.json` en HEAD, no por las claves nuevas (ver `TRUSTED_DEVICE_VALIDATION.md` §5).

## 7. Pruebas pendientes

- Validación interactiva de la app empaquetada y de un staging `win-unpacked` real con `chatsy:hygiene:check --unpacked` (no se ejecutó `build-portable-zip` para no sobrescribir v0.3.1).
- Segunda cuenta Windows real y segunda PC/VM limpia (copia de perfil entre usuarios/equipos).
- USB/SSD físico y cambio real de letra de unidad en campo.
- Linux x64 real: Secret Service/KWallet, prefijo `v11`, ausencia de keyring y bloqueo de sesión.
- Norton en entorno limpio, Authenticode A-02 y proveedores reales.
- Auditoría independiente de DIESEL.

## 8. Riesgos residuales

- Copias antiguas del perfil y equipos desconectados conservan su autorización local hasta actualizarse o revocarse allí; no hay revocación remota ni sincronización.
- Con la misma cuenta del sistema operativo y el mismo equipo, la autorización local puede ser usada por cualquier proceso de esa sesión; en equipos compartidos se recomienda `always_ask` o `session`.
- La protección depende de `safeStorage`/DPAPI/keyring; si el `Local State` se pierde, se daña o el keyring rota/bloquea, el auto-desbloqueo falla cerrado y se pide contraseña maestra.
- La DEK y secretos descifrados están en memoria mientras el vault está desbloqueado; no hay auto-bloqueo por inactividad.
- La autorización local no sustituye la contraseña maestra en otro equipo; el perfil portable sigue siendo transferible con contraseña.
- El ZIP histórico v0.3.1 conserva la versión antigua de `NORTON_DETECTIONS.md` con rutas privadas; no debe distribuirse como saneado ni sobrescribirse.

## 9. Limitaciones Windows / Linux

- **Windows:** DPAPI + `Local State` del perfil; verificado con dos procesos en el mismo usuario/equipo. No validado con segunda cuenta real ni en otra máquina física. El ejecutable sigue `NotSigned` (A-02).
- **Linux:** implementación condicionada a keyring verificado (`gnome_libsecret`/`kwallet*`, `v11`); sin keyring se solicita contraseña maestra. **No existe validación en Linux real** (C-01 pendiente). El modo estricto y `session` no dependen de keyring.
- **macOS:** Keychain mediante `safeStorage` cuando está disponible; fuera de la matriz de campo de esta misión.

## 10. Estado de M-03

- **Corregido en fuente:** `docs/chatsy/NORTON_DETECTIONS.md` sin rutas privadas absolutas, nombres de usuario ni identificador temporal exacto; placeholders `<REPO>`, `%TEMP%`, `<id>`.
- **Control automatizado:** `pnpm chatsy:hygiene:check`, integrado en `build-portable-zip.mjs` antes de checksums/ZIP y reforzado en `check-chatsy-artifacts.mjs` para texto de `app.asar`/`app.asar.unpacked` (reglas de alta confianza).
- **Auditoría de empaquetado:** inventario de 10 archivos fuente empaquetados sin hallazgos; fixtures/ejemplos sintéticos distinguidos; sin credenciales, tokens, datos clínicos ni archivos de trabajo en la lista de distribución.
- **Histórico:** `CHATSY-STUDIO-0.3.1-win-x64-portable.zip` SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66` y SHA-512 `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618` intactos; no se generó artefacto nuevo.
- **Limitación:** el ZIP v0.3.1 ya existente contiene la copia antigua del documento; no debe publicarse como saneado. La verificación sobre staging real se hará en la próxima compilación candidata.

## 11. Compatibilidad portable

- `chatsy-data/` no contiene autorizaciones de dispositivo y sigue siendo autocontenido.
- El binding de autorización no usa rutas absolutas: cambiar letra de unidad/carpeta en el mismo anfitrión/usuario conserva el auto-desbloqueo; copiar a otro usuario/equipo falla cerrado y permite desbloqueo manual con contraseña maestra.
- Los vaults y respaldos cifrados v0.3.1 son compatibles; el campo opcional `trust` no rompe el formato criptográfico ni los tokens `CV1:`.
- El modo estricto no crea autorizaciones persistentes en el anfitrión.

## 12. Requisitos para auditoría independiente

DIESEL debe revisar, como mínimo:

1. Revisión criptográfica del registro `chatsy-trusted-device` v1, AAD, derivación de `vaultFingerprint`/`vaultBinding`, rotación de `trust.token` y compatibilidad con vaults v0.3.1.
2. Semántica exacta de las cinco modalidades, especialmente `session` y expiraciones en el límite (`now >= expiresAt`).
3. Invariantes de revocación: bloqueo manual, cambio de contraseña, revocación individual/global, modo estricto y límites de copias antiguas/equipos desconectados.
4. Frontera de confianza: ausencia de secretos en IPC/logs/renderer y ausencia de fallback inseguro (`basic_text`, texto plano, almacenamiento simulado en producción).
5. Revisión del hooks de arranque (`main.ts`) y del orden auto-desbloqueo/migración/preferencias.
6. Validación independiente en campo: segunda cuenta Windows, segunda PC/VM, USB físico, Linux real, Norton y Authenticode.
7. Revisión de higiene de release y confirmación de que el histórico v0.3.1 no se sobrescribió ni se distribuyó con las rutas privadas.

**ALWAYS PORTABLE. ALWAYS UPDATED. ALWAYS YOURS.**
