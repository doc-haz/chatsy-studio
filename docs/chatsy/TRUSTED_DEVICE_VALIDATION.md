# CHATSY STUDIO — Validación de Trusted Device Auto-Unlock (MISIÓN 020)

> **Fecha:** 2026-12-21.
> **Rama/worktree:** `mission020-trusted-device`, worktree independiente sobre `b5393e94f1` (v0.3.1).
> **Restricciones:** perfiles sintéticos en directorios temporales; sin credenciales reales, CHATSY HOME, CHATSY DRIVE real, conversaciones, información clínica ni proveedores reales; sin push, release ni activación de workflows.
> **Conclusión:** la implementación y sus pruebas automatizadas están completas para revisión; la aprobación definitiva queda sujeta a auditoría independiente de DIESEL y a la validación física/Linux pendiente.

## 1. Tipos de evidencia

| Nivel | Descripción | Uso en esta misión |
|---|---|---|
| Unitario/prueba automatizada con protector simulado | `FakeOsProtector` con cifrado AES-GCM y clave por instancia que simula el entorno de usuario/equipo. No es autoridad de producción | Matriz 1–22 en `trustedDevice.test.ts`, componente UI y scripts |
| Integración con SQLite/servicios | `setupTestDatabase` + `CredentialVaultManager` + exportación/importación real de respaldo cifrado | Respaldo/restauración, migración y regresión del vault |
| Integración real del SO (parcial) | Dos procesos Electron reales con `safeStorage` y perfil temporal aislado en el mismo usuario/equipo Windows, con cierre ordenado | Verificación de DPAPI/safeStorage en Windows; no sustituye otro usuario/equipo |
| Física / campo | Otra cuenta Windows, otra PC/VM, USB/SSD físico, Linux real, Norton en entorno limpio | **Pendiente**; no declarada PASS |

## 2. Comandos ejecutados y resultados

```powershell
# Construcción y verificación de tipos
pnpm typecheck:node
pnpm typecheck:web
pnpm build

# Pruebas principales dirigidas
pnpm exec vitest run --project main `
  src/main/services/credentials/__tests__ `
  src/main/core/paths/__tests__/pathRegistry.test.ts `
  src/main/core/preboot/__tests__/portableLayout.test.ts `
  src/main/services/__tests__/CopilotService.test.ts `
  src/main/services/remoteAccess/__tests__/deviceIdentity.test.ts `
  src/main/data/services/__tests__/PluginStorageService.test.ts

pnpm exec vitest run --project renderer `
  src/renderer/components/credentials/__tests__/CredentialVaultPanel.test.tsx `
  src/renderer/pages/settings/GeneralSettings/__tests__/GeneralSettings.test.tsx

pnpm exec vitest run --project scripts `
  scripts/__tests__/release-hygiene.test.ts `
  scripts/__tests__/desktop-packaging.test.ts `
  scripts/__tests__/chatsy-i18n-integrity.test.ts

# Controles CHATSY
pnpm chatsy:i18n:check
pnpm chatsy:hygiene:check
node scripts/chatsy/check-version-consistency.mjs
node scripts/chatsy/check-providers.mjs
```

Resultados verificados en este worktree:

| Comprobación | Resultado |
|---|---|
| `typecheck:node` / `typecheck:web` | 0 errores |
| `pnpm build` | exit 0 (bundle main/renderer/preload/utility/pi-acp) |
| Main dirigido (8 archivos) | **172 passed, 1 skipped, 0 failed** |
| Renderer dirigido (2 archivos) | **44 passed, 0 failed** |
| Scripts dirigidos (3 archivos) | **16 passed, 0 failed** |
| `chatsy:i18n:check` | OK: renderer 7,901 claves; main 425 claves; UTF-8/Unicode/placeholders/terminología |
| `checkTranslationValues` (todos los catálogos) | 168,988 comprobaciones, 0 fallos |
| `pnpm i18n:check` completo | No pasa por desorden de catálogo preexistente en `en-us.json` en HEAD (ver §5); no introducido por esta misión |
| `chatsy:hygiene:check` | OK: 10 archivos fuente empaquetados, 0 findings |
| `chatsy:version:check` / `check-providers` | OK (0.3.1 stable; 71 proveedores) |
| `oxlint --deny-warnings` dirigido | 0 errores / 0 warnings |
| `oxfmt --check` dirigido | OK tras formatear los archivos propios |

## 3. Matriz de pruebas obligatorias (FASE H)

| # | Requisito | Evidencia | Nivel | Resultado |
|---:|---|---|---|---|
| 1 | Primer inicio con contraseña | `trustedDevice.test.ts` «defaults to asking…»: `initialize` deja `always_ask`, no crea archivos en `trustedDeviceDir`; `credentialVaultService.test.ts` migración y bloqueo | Unitario/integración | PASS |
| 2 | Desbloqueo automático en inicio posterior | `trustedDevice.test.ts` «auto-unlocks on a later start…»: nuevo manager lee el mismo vault y descifra un secreto sellado | Unitario simulado | PASS |
| 3 | Modalidad de sesión | `trustedDevice.test.ts` «remembers only for the current session…»: `unlockMode=session`, sin archivos, nuevo manager no auto-desbloquea, `lock` limpia | Unitario simulado | PASS |
| 4 | Expiración de 24 horas | `trustedDevice.test.ts` «expires 24-hour…»: válido a 24h−1s, falla a 24h exactas, estado `expired`, pide contraseña | Unitario simulado | PASS |
| 5 | Expiración de 7 días | `trustedDevice.test.ts` «expires 7-day…»: válido a 7d−1s, falla a 7d+1ms | Unitario simulado | PASS |
| 6 | Autorización persistente | `trustedDevice.test.ts` «auto-unlocks… until revocation» con salto de 5 meses; `shutdown` no revoca | Unitario simulado | PASS |
| 7 | Revocación | `trustedDevice.test.ts` revocación actual, individual, `forget_all` y «restores strict mode…»: sin archivos, sin auto-desbloqueo, bloqueo en modo estricto | Unitario simulado | PASS |
| 8 | Cambio de contraseña maestra | `trustedDevice.test.ts` «master password change invalidates…»: rewrap cambia fingerprint/binding, elimina registros, registro antiguo copiado falla, contraseña anterior falla y nueva funciona | Unitario simulado | PASS |
| 9 | Bloqueo manual | `trustedDevice.test.ts` «manual lock revokes…»: limpia DEK, elimina autorización, `tryAutoUnlock` falso en el proceso y tras reinicio; nueva autenticación explícita funciona | Unitario simulado | PASS |
| 10 | Ausencia de almacenamiento seguro | `trustedDevice.test.ts` «requests the master password… when OS storage unavailable», «production protector fails closed when safeStorage is absent», política Linux `basic_text`/`unknown`; UI deshabilita modalidades persistentes | Unitario simulado | PASS (Linux real pendiente) |
| 11 | Autorización corrupta | `trustedDevice.test.ts` «fails closed on corrupt or tampered…»: JSON inválido y fechas manipuladas fallan cerrado, muestran estado dañado/vencido y permiten contraseña manual | Unitario simulado | PASS |
| 12 | Copia del perfil a otro usuario | `trustedDevice.test.ts` «does not unlock a copied profile…»: mismo almacén con protector de otra clave falla; contraseña manual funciona en la copia | Unitario simulado | PASS (cuenta Windows real pendiente) |
| 13 | Copia del perfil a otro equipo | Mismo test con almacén y protector distintos; el registro copiado no descifra y la contraseña manual sí | Unitario simulado | PASS (segunda PC/VM pendiente) |
| 14 | Cambio de letra de unidad / ruta | Mismo test: copia en otra carpeta con el mismo protector/almacén conserva auto-desbloqueo; binding no depende de rutas; ruta de autorizaciones fuera de `chatsy-data` verificada en `pathRegistry.test.ts` | Unitario simulado | PASS |
| 15 | Compatibilidad con perfiles anteriores | `trustedDevice.test.ts` «works with legacy v0.3.1 vault files…» y `vaultCore.test.ts`: vault sin `trust` válido, se actualiza al recordar; el campo extra es compatible con el formato v1 | Unitario + inspección | PASS |
| 16 | Funcionamiento offline | `trustedDevice.test.ts` «keeps trusted-device source code free of network dependencies»; sin `fetch`/`http`/`net`/`tls` en los módulos nuevos; toda la operación usa filesystem y SO local | Unitario/estático | PASS |
| 17 | Ausencia de secretos en logs | `trustedDevice.test.ts` «does not expose secrets in IPC status, logs…»: contraseña, DEK y secreto sintéticos ausentes en estado, logs simulados, `vault.json` y autorizaciones | Unitario simulado | PASS |
| 18 | Ausencia de claves desprotegidas | `trustedDevice.test.ts` «stores no raw DEK…»: DEK no aparece en el registro; `wrappedDek` requiere `wrapKey` + AAD correcto; archivo protegido por SO; `FakeOsProtector` solo en pruebas | Unitario simulado | PASS |
| 19 | Respaldo y restauración | `credentialVaultService.test.ts` «exports and restores encrypted backups…»: respaldo cifrado no contiene secreto, contraseña, `chatsy-trusted-device` ni ruta de autorizaciones; restaura credencial; `vaultCore.test.ts` conserva pruebas de respaldo | Integración con SQLite | PASS |
| 20 | Fallos durante persistencia | `trustedDevice.test.ts` «fails safely when authorization persistence throws…»: fallo de `protect` y directorio de almacén inválido dejan vault bloqueado, sin registro parcial, y permiten reintento con contraseña | Unitario simulado | PASS |
| 21 | Regresión del Credential Vault | `vaultCore.test.ts`, `credentialVaultService.test.ts`, `CopilotService.test.ts`, `PluginStorageService.test.ts`, `deviceIdentity.test.ts` y `pathRegistry.test.ts` | Unitario/integración | PASS |
| 22 | Regresión de portabilidad | `pathRegistry.test.ts` (ruta de trusted device fuera de `chatsy-data`), `portableLayout.test.ts` y pruebas de copia/cambio de ruta; `pnpm build` OK | Unitario/integración | PASS |
| 23 | Saneamiento del empaquetado | `release-hygiene.test.ts` (4 pruebas), `desktop-packaging.test.ts`, `scripts/chatsy/check-release-hygiene.mjs`, `chatsy:hygiene:check`; auditoría de `NORTON_DETECTIONS.md`; hashes históricos v0.3.1 intactos | Scripts/estático | PASS (control); staging real futuro pendiente |

## 4. Verificación real de DPAPI/safeStorage en Windows

Se ejecutó una sonda Electron real en el anfitrión Windows con un perfil temporal aislado y `app.quit()` ordenado para permitir la persistencia del estado del perfil:

1. Proceso 1: `safeStorage.encryptString` sobre un texto sintético → blob de 61 bytes con prefijo `v10`; el perfil temporal contiene `Local State`.
2. Proceso 2 (independiente): `safeStorage.decryptString` sobre el archivo → `roundTrip: true`.
3. La ruta asíncrona (`encryptStringAsync`/`decryptStringAsync`) también se verificó en dos procesos con `roundTrip: true`.

Conclusión acotada: la protección DPAPI subyacente y el adaptador síncrono usado por `createElectronSecretProtector()` funcionan entre procesos en el mismo usuario/equipo Windows. **No** se validó con una segunda cuenta Windows ni en otro equipo físico; esas pruebas usan el protector simulado. También se observó que un cierre abrupto antes de que el perfil persista `Local State` hace fallar el descifrado en el siguiente arranque, lo que deriva en solicitud de contraseña maestra (fail-closed) y queda documentado como límite.

## 5. Observaciones y pendientes

- **`pnpm i18n:check`:** falla en `en-us.json` por claves fuera de orden lexicográfico que ya existen en la base `b5393e94f1` (`settings.about.releases.button` antes de `settings.about.nativeUpdater.*`). La misión no reordenó 2,881 entradas preexistentes; `checkTranslationValues` (168,988 comprobaciones) y `chatsy:i18n:check` sí pasan, y las claves nuevas están insertadas en orden relativo.
- **`pnpm build`:** compila el bundle; no se generó ZIP ni se ejecutó la app empaquetada para no sobrescribir el artefacto histórico v0.3.1.
- **Pendientes de campo:** validación interactiva en la app empaquetada, segunda cuenta Windows, segunda PC/VM limpia, USB/SSD físico, cambio real de letra de unidad, Linux x64 real (Secret Service/KWallet, `v11`), Norton en entorno limpio, firma Authenticode A-02 y auditoría independiente de DIESEL.
- **Riesgo residual:** la protección local depende del almacén del SO y de la sesión del usuario; no protege contra malware en la misma cuenta ni contra copias antiguas/equipos desconectados (ver `TRUSTED_DEVICE_SECURITY.md`).
