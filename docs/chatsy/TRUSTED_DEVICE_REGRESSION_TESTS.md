# CHATSY STUDIO — Pruebas de regresión permanentes de Trusted Device (MISIÓN 020-B)

> **Fecha:** 2026-12-21 (America/Mexico_City).
> **Rama:** `mission020b-trusted-device-remediation`.
> **Datos:** exclusivamente perfiles, vaults, credenciales, rutas y protectores sintéticos en directorios temporales; sin datos reales, CHATSY HOME/DRIVE, proveedores ni credenciales de producción.
> **Propósito:** convertir las sondas A-01..A-09 de la auditoría DIESEL en regresiones permanentes con la expectativa corregida, y cubrir los controles añadidos por R-01..R-13.

## 1. Suites permanentes añadidas o ampliadas

| Archivo | Pruebas | Cobertura principal |
|---|---|---|
| `src/main/services/credentials/__tests__/trustedDevice.test.ts` | 34 (20 originales + 11 de remediación + 2 de TDA-02/E20-01/F20-01) | A-01/A-02/A-03/A-07/A-08/A-09, fallos de escritura del vault y marcador pendiente, ancla temporal ausente/corrupta/uptime, TDA-02/E20-01 (reinicio o discontinuidad exige contraseña en `24h`/`7d`, `bootId` y uptime enmascarado, `until_revoked` sobrevive), F20-01 (`bootId` nulo/inválido/ilegible en cualquiera de las dos observaciones exige contraseña sin fallback de uptime; null transitorio no se cachea), protector no disponible, modo estricto persistido y desactivación explícita, revocación por fila, cierre con `shutdown()` y zeroización de DEK, no-regresión de A-04/A-05/A-06, criptografía base y ausencia de secretos |
| `src/main/services/credentials/__tests__/credentialVaultService.test.ts` | 2 | Integración con SQLite, migración, bloqueo, preferencias selladas y respaldo cifrado sin autorizaciones de dispositivo |
| `src/main/services/credentials/__tests__/vaultCore.test.ts` | suite existente | Compatibilidad CV1, scrypt/AES-GCM/AAD, `trust` opcional y `trust.strictMode` aditivo |
| `src/main/core/application/__tests__/Application.shutdown.test.ts` | suite existente + 1 nueva | R-08: cierre real `will-quit`/`LifecycleManager` con `CredentialVaultLifecycleService.onStop()`; DEK sobrescrita con ceros y `getDekOrThrow()` bloqueado (no solo llamada manual a `shutdown()`) |
| `src/main/core/preboot/__tests__/startupSequence.test.ts` | 5 | R-04: orden updater → reset → reubicación → restauración → upgrade → `whenReady` → auto-desbloqueo; corto-circuito por gate `handled`; error de auto-desbloqueo contenido; verificación estática de `main.ts` antes de `registerAll`/bootstrap y ausencia de `app.whenReady().then` |
| `src/renderer/components/credentials/__tests__/CredentialVaultPanel.test.tsx` | 6 (4 originales + 2 nuevas) | Radios persistentes deshabilitados en modo estricto, aviso y ruta `disable_strict`; estado `unverified`; etiquetas distintas de revocación de fila actual vs antigua y ruta con `id` |
| `scripts/__tests__/release-hygiene.test.ts` | 7 (4 originales reemplazadas/ampliadas + 3 nuevas) | HYG-01 centinelas ausentes en findings y stdout/stderr del CLI; errores CLI genéricos; rutas escapadas JS y PEM; allowlist de staging con archivo raíz extra, doc no listado, dir prohibido y stale doc |
| `src/main/core/paths/__tests__/pathRegistry.test.ts` | suite existente + aserción nueva | `shouldAutoEnsure('feature.credentials.trusted_device_dir') === false`: resolver la ruta no auto-crea el directorio del anfitrión (hallazgo detectado en smoke real 020-B) |
| `scripts/__tests__/artifact-hygiene.test.ts` | 2 (nueva) | HYG-02: fixture `app.asar` con PEM/POSIX/ruta privada Windows/ruta de perfil/token falla por cada regla; allowlist contextual PEM acepta solo literales de parser legítimos; salida sin valor centinela |
| `scripts/__tests__/desktop-packaging.test.ts` | suite existente + 1 nueva | Orden staging → higiene → checksums internos → artefactos → ZIP en `build-portable-zip.mjs`; modo candidato interno separado de `dist/` con metadata `internalCandidate`/`distributable:false` |
| `scripts/__tests__/chatsy-i18n-integrity.test.ts` | suite existente | Integridad UTF-8/Unicode de catálogos, incluidas claves nuevas de modo estricto/estado `unverified`/etiquetas |

## 2. Sondas A-01..A-09 convertidas en regresión

| Sonda | Comportamiento defectuoso 020-A | Expectativa corregida 020-B | Prueba permanente |
|---|---|---|---|
| **A-01** | Vencida 24 h/7 d y reloj retrocedido volvía a autodesbloquear | Límite exacto `now === expiresAt` falla; retroceso horario posterior a un vencimiento observado falla (`tryAutoUnlock() === false`, `locked`, `currentAuthorization.status !== 'active'`, `unlockMode === 'always_ask'`); manager nuevo en cada transición | `trustedDevice.test.ts` «rejects clock rollback after 24h and 7d expiry, including exact boundary (A-01)» |
| **A-02** | Autorización creada con reloj 2030 seguía válida al corregir a 2026 | Tras corregir el reloj, `tryAutoUnlock() === false`, estado no `active`, `unlockMode === 'always_ask'`, error definido; solo la contraseña explícita crea una base temporal nueva | `trustedDevice.test.ts` «rejects authorizations created with a future clock and recovers only after password auth (A-02)» |
| **A-03** | Revocar fila antigua A borraba también la actual B | Revocar A solo elimina A, el token no cambia y B sigue autodesbloqueando; revocar B (actual) sí rota el token, borra B y bloquea el auto-desbloqueo; UI distingue etiquetas | `trustedDevice.test.ts` «revokes old rows individually without invalidating the current authorization (A-03 / R-07)»; `CredentialVaultPanel.test.tsx` |
| **A-04** | Manipulación de modalidad/fechas/blob/binding | Se mantiene en verde: AAD y validación estructural fallan cerrado; no regresión | `trustedDevice.test.ts` «fails closed on corrupt or tampered authorization records» y «stores no raw DEK…»; `vaultCore.test.ts` |
| **A-05** | Cambio de contraseña invalida autorización antigua | Se mantiene en verde: registro antiguo no desbloquea; contraseña anterior falla; nueva abre | `trustedDevice.test.ts` «master password change invalidates earlier authorizations cryptographically»; `credentialVaultService.test.ts` backup/restore |
| **A-06** | Compatibilidad vault v0.3.1 sin `trust` | Se mantiene en verde: abre con contraseña, no inventa autorización, `trust` se añade al recordar | `trustedDevice.test.ts` «works with legacy v0.3.1 vault files without a trust token»; `vaultCore.test.ts` |
| **A-07** | Registro manipulado se mostraba `active` y `unlockMode: '24h'` pese a fallar | `tryAutoUnlock() === false`; `currentAuthorization.status` es `corrupt`/`unverified` (nunca `active`); `unlockMode === 'always_ask'`; protector no disponible también deja `unverified` | `trustedDevice.test.ts` «does not report active status for tampered or unprotectable authorizations (A-07 / R-06)» |
| **A-08** | `lock()` con directorio inaccesible no rotaba token ni reflejaba error | Con directorio renombrado (ausente) o reemplazado por archivo (ilegible), `lock()` rota siempre el token; en ilegible deja `trustedDeviceError`; al restaurar directorio y con manager nuevo `tryAutoUnlock() === false` | `trustedDevice.test.ts` «rotates the trust token on lock even when the host store is absent or unreadable (A-08)»; «distinguishes unreadable stores…» |
| **A-09** | `unlock(P, 'always_ask'/'session')` con directorio inaccesible dejaba autorización persistente viva | Rota el token aunque el almacén esté ilegible, devuelve error sanitizado y `unlockMode` solicitado; al restaurar directorio el manager nuevo no autodesbloquea | `trustedDevice.test.ts` «rotates the trust token on always_ask/session unlock with an unreadable store (A-09)» |

## 3. Regresiones adicionales de remediación

| Caso | Expectativa | Prueba |
|---|---|---|
| Vault no escribible en `lock()` | Lanza `CredentialVaultError`, DEK limpia, token sin cambiar, marcador `vault.trust-revocation.json` presente, manager nuevo no autodesbloquea, contraseña explícita desbloquea y limpia marcador | `trustedDevice.test.ts` «propagates vault write failure and leaves a fail-closed revocation marker» |
| Vault no escribible en `unlock(P, 'always_ask')` | No desbloquea, queda `locked`, token sin cambiar, marcador presente, siguiente manager no autodesbloquea | Mismo test |
| Ancla temporal corrupta/ausente/uptime inconsistente | `tryAutoUnlock() === false`, estado `unverified`, `unlockMode === 'always_ask'`, error definido; contraseña explícita reestablece y permite nueva autorización | `trustedDevice.test.ts` «fails closed on missing, corrupt or uptime-inconsistent temporal anchors (R-02)» |
| TDA-02 / E20-01 (remediación 024-E) | Tras `shutdown()` y reinicio (caída de uptime) o discontinuidad no verificable, `24h`/`7d` dentro del TTL dan `tryAutoUnlock() === false`, `unverified`/`clock_restart`, `always_ask` y error definido; también con `bootId` distinto y uptime mayor, `bootId` ausente o uptime `NaN`; contraseña explícita reestablece; `until_revoked` sobrevive reinicio pero rechaza retroceso de reloj | `trustedDevice.test.ts` «requires the master password after a restart within the TTL for 24h and 7d authorizations (TDA-02 / E20-01)»; «keeps until_revoked auto-unlock across a restart while rejecting clock rollback» |
| F20-01 (remediación 024-F) | Para `24h`/`7d`, `bootId` ausente, inválido o ilegible en el ancla o en la observación actual da `tryAutoUnlock() === false`, `unverified` (`clock_restart`/`clock_corrupt`), `always_ask` y contraseña requerida; cubre ambos nulos, solo el actual nulo, proveedor que lanza, `7d`, ancla protegida con `bootId` inválido y null transitorio no cacheado; `until_revoked` conserva su política | `trustedDevice.test.ts` «rejects 24h and 7d auto-unlock when boot identity is missing, invalid or unreadable (F20-01)» |
| Modo estricto persistido | Manager nuevo conserva `strictMode=true`; `24h`/`7d`/`until_revoked` lanzan `TRUSTED_DEVICE_STRICT_MODE`; `restoreStrictMode()` revoca y elimina el directorio local cuando queda vacío; en estricto no se crea/lee `trustedDeviceDir`; `disableStrictMode()` explícito permite después persistir y autodesbloquear; resolver `feature.credentials.trusted_device_dir` no auto-crea el directorio (`shouldAutoEnsure === false`) | `trustedDevice.test.ts` «persists strict portable mode, blocks persistent unlock and permits explicit disable (R-05)»; `CredentialVaultPanel.test.tsx`; `pathRegistry.test.ts` |
| `shutdown()` y cierre real | `shutdown()` limpia DEK y actualiza ancla; `Application` cierre real por `will-quit` con `CredentialVaultLifecycleService` deja `isUnlocked() === false`, buffer en ceros y `getDekOrThrow()` bloqueado | `trustedDevice.test.ts` «shutdown clears the DEK and records a temporal observation»; `Application.shutdown.test.ts` «clears the live credential vault DEK through the real will-quit shutdown path» |
| Arranque con gates de preboot | Auto-desbloqueo solo después de todos los gates y `whenReady`, antes de registrar servicios; un gate `handled` no llama a `autoUnlock`; error de auto-desbloqueo se contiene | `startupSequence.test.ts` |
| CLI de higiene | Token/ruta sintéticos disparan findings pero valores centinela no aparecen en stdout/stderr; argumento inválido con ruta centinela no se refleja | `release-hygiene.test.ts` |
| Escaneo de artefacto `app.asar` | PEM/POSIX/ruta privada Windows/ruta de perfil/token fallan por regla; literales de parser PEM legítimos no producen falso positivo; allowlist no acepta PEM real ni contexto incompleto | `artifact-hygiene.test.ts` |
| Staging allowlist | Archivo raíz no listado (`private-working-notes.txt`), doc no listado, `chatsy-data` y doc obsoleto producen findings y fallan el control | `release-hygiene.test.ts` |

## 4. Comandos reproducibles

```powershell
# Desde la raíz del worktree mission020b, con Node 26.15.1 en PATH
pnpm exec vitest run --project main `
  src/main/services/credentials/__tests__/trustedDevice.test.ts `
  src/main/services/credentials/__tests__/credentialVaultService.test.ts `
  src/main/services/credentials/__tests__/vaultCore.test.ts `
  src/main/core/application/__tests__/Application.shutdown.test.ts `
  src/main/core/preboot/__tests__/startupSequence.test.ts `
  src/main/core/preboot/__tests__/portableLayout.test.ts `
  src/main/core/paths/__tests__/pathRegistry.test.ts

pnpm exec vitest run --project renderer `
  src/renderer/components/credentials/__tests__/CredentialVaultPanel.test.tsx

pnpm exec vitest run --project scripts `
  scripts/__tests__/release-hygiene.test.ts `
  scripts/__tests__/artifact-hygiene.test.ts `
  scripts/__tests__/desktop-packaging.test.ts `
  scripts/__tests__/chatsy-i18n-integrity.test.ts

pnpm typecheck:node
pnpm typecheck:web
pnpm chatsy:i18n:check
pnpm chatsy:hygiene:check
```

## 5. Resultado de ejecución

Ejecución verificada en el worktree `mission020b` (Windows x64, Node v26.15.1, pnpm 12.6.0, Vitest 5.1.2, 2026-12-21):

| Ejecución | Resultado observado |
|---|---|
| Main dirigido (10 archivos: credentials 3, Application.shutdown, startupSequence, portableLayout, pathRegistry, CopilotService, deviceIdentity, PluginStorageService) | **10/10 archivos, 196 passed, 1 skipped, 0 failed**. El skip es la prueba preexistente `it.skipIf(windows)` de `deviceIdentity.test.ts`, no relacionada con 020-B |
| Renderer dirigido (2 archivos: `CredentialVaultPanel.test.tsx`, `GeneralSettings.test.tsx`) | **2/2 archivos, 46 passed, 0 failed** |
| Scripts dirigidos (4 archivos: `release-hygiene`, `artifact-hygiene`, `desktop-packaging`, `chatsy-i18n-integrity`) | **4/4 archivos, 22 passed, 0 failed** |
| `pnpm typecheck:node` / `pnpm typecheck:web` | 0 errores |
| `pnpm chatsy:i18n:check` | OK: renderer 7,905 claves; main 425 claves; UTF-8/Unicode/placeholders/terminología |
| `pnpm chatsy:hygiene:check` | OK: 10 archivos fuente empaquetados, 0 findings |
| `pnpm chatsy:version:check` / `pnpm chatsy:providers:check` | OK (0.3.1 stable; 71 proveedores) |
| `pnpm exec oxlint --deny-warnings` dirigido a archivos tocados | 0 errores / 0 warnings |
| `pnpm exec oxfmt --check` dirigido a archivos de código tocados | OK |
| `pnpm build` | exit 0 (main, renderer, preload, utility-process, pi-acp) |
| Higiene/artefactos sobre staging real de la candidata | ver `RELEASE_HYGIENE_REMEDIATION.md` §5 y `MISSION_020B_REPORT.md` §5 |

**Límite de evidencia:** las pruebas main/renderer/scripts usan `FakeOsProtector`/protector sintético y directorios temporales; no sustituyen la validación DPAPI en otra cuenta/equipo, Linux real con keyring, ni la reauditoría independiente. La sonda Windows real de DPAPI de 020 (dos procesos, mismo usuario/equipo) se conserva documentada en `TRUSTED_DEVICE_VALIDATION.md` §4 y no se repitió en 020-B.

Los resultados detallados de esta ejecución (conteos, hashes de la candidata y limitaciones) se registran en `MISSION_020B_REPORT.md` §6. Las pruebas con protector simulado no sustituyen la validación física/Linux ni la reauditoría independiente.
