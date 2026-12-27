# CS-FIX-002 — VERIFICACIÓN

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-27<br>
**Rama:** `feature/cs-fix-002-vault-security` · **Worktree:** `C:\Azuara\Chatsy Studio-FIX-EXTRA-002`<br>
**Baseline:** `59088c5e3e980dfeab503429e71bd2978cec1317`<br>
**Implementación:** `2b542c4be68d42c8f97bd57aa47401589582024c`

## 1. Entorno y alcance

| Elemento | Resultado |
|---|---|
| SO | Windows 11 Pro x64 |
| Node / gestor | Node `v26.15.1` (fnm); pnpm `12.6.0` vía corepack; Electron `45.8.2` |
| Instalación | `corepack pnpm install --frozen-lockfile` (sin cambios de dependencias ni lockfile) |
| Perfil de prueba | Perfil aislado sintético `CS_DEV_PROFILE_ROOT=.context/verification/cs-fix-002/electron-profile-smoke`; nunca se tocó el perfil real, el portable diario v0.4.1 ni el worktree de NOVA |
| Credenciales | Solo contraseñas, Recovery Keys y datos sintéticos |
| Evidencia | `.context/verification/cs-fix-002/` |

## 2. Pruebas automatizadas

### 2.1 Núcleo y gestor del Vault (`test-main-credentials-final.log`)

Comando: `corepack pnpm exec vitest run --project main src/main/services/credentials/__tests__`

Resultado: **3 archivos / 24 pruebas aprobadas (24 passed)**, exit `0`.

Cobertura por requisito:

| Requisito U09 | Caso verificado | Resultado |
|---|---|---|
| Vault nuevo | `createVaultFile` v2, inicialización, recuperación y estado; verificación de que no hay contraseña/DEK/Recovery Key en `vault.json` | PASS |
| Vault existente | Fixture v1 generado con primitivas/AAD legados; desbloqueo, migración atómica y conservación de token `CV1:` | PASS |
| Cambio de contraseña correcto/incorrecto | Contraseña actual incorrecta rechazada sin modificar archivo ni generación; correcta reenvuelve DEK y conserva secreto | PASS |
| Rechazo de contraseña anterior | Nuevo gestor tras cambio: desbloqueo con contraseña anterior falla; nueva funciona | PASS |
| Generación de Recovery Key | Formato `CSRK1-`, 256 bits CSPRNG, validez criptográfica, no almacenada en archivo | PASS |
| Regeneración de Recovery Key | Nueva clave distinta; clave anterior rechazada contra el archivo actualizado; secreto conservado | PASS |
| Recovery Key incorrecta | Formato inválido, checksum inválido y clave incorrecta rechazados con `VAULT_INVALID_RECOVERY_KEY`; archivo y estado bloqueado intactos | PASS |
| Rechazo de clave anterior tras regeneración | Clave anterior falla tras regenerar; nueva recupera el vault | PASS |
| Recuperación sin contraseña anterior | Desde bloqueado con Recovery Key + nueva contraseña; desbloquea y conserva secreto; no exige contraseña previa | PASS |
| Preservación de credenciales | Token sintético preservado tras cambio, regeneración y recuperación; prueba de servicio conserva proveedor migrado (`sk-recovery-secret`) tras recuperación | PASS |
| Migración interrumpida | Fallo simulado de `renameSync` durante migración v1→v2: archivo v1 intacto, temporal limpiado, vault sigue desbloqueado; siguiente desbloqueo migra | PASS |
| Fallos de escritura | Fallos simulados en cambio de contraseña, generación de clave, recuperación y guardado de auto-lock: archivo/estado previos intactos y sin temporales | PASS |
| Reinicio de aplicación | Nuevos gestores sobre el mismo directorio leen el vault persistido; prueba Electron real con relanzamiento (sección 4) | PASS |
| Bloqueo manual y automático | Manual limpia DEK; automático por defecto 15 min, opciones 5/15/30/60/nunca, reset por actividad, persistencia entre reinicios y rechazo de escritura fallida; operación activa difiere el bloqueo | PASS |
| Portabilidad entre rutas/equipos | Copia de `vault.json` + `vault-settings.json` a otro directorio: desbloqueo, ajuste y recuperación funcionan; archivo no contiene rutas ni secretos | PASS |
| Offline | Toda la criptografía/KDF/RRG usa `node:crypto` local y archivos locales; no hay red ni servidores en el flujo | PASS |

### 2.2 UI (`test-renderer-credential-panel-final.log`)

Comando: `corepack pnpm exec vitest run --project renderer src/renderer/components/credentials/__tests__/CredentialVaultPanel.test.tsx`

Resultado: **1 archivo / 9 pruebas aprobadas**, exit `0`.

Cubre: recuperación desde bloqueado con Recovery Key y nueva contraseña sin pedir la anterior; error
localizado de Recovery Key inválida; estado honesto sin Recovery Key (sin promesa retroactiva);
contraseña actual obligatoria en cambio de contraseña y envío de ambos campos; generación con
confirmación + copiar/exportar explícitos; opción de Recovery Key en creación y revelado único;
persistencia de auto-lock vía IPC; envío de actividad de ventana; y diálogo del banner que permanece
montado tras inicializar para no perder la revelación de la Recovery Key.

## 3. Verificaciones estáticas y de repositorio

| Comprobación | Resultado | Evidencia |
|---|---|---|
| Typecheck oficial completo `corepack pnpm typecheck` | exit `0` | `typecheck-full.log`, `typecheck-full-final.log` |
| Build oficial completo `corepack pnpm build` (agent runtimes, typecheck, Electron-Vite, utility/pi-acp) | exit `0` | `build-full.log`, `build-full-final.log` |
| Oxfmt sobre 10 archivos modificados/nuevos | exit `0` | `format-check.log` |
| Oxlint `--deny-warnings` sobre 10 archivos modificados/nuevos | exit `0` | `lint-changed.log` |
| `git diff --check` | exit `0` | ejecutado en consola; sin salida |
| `chatsy:i18n:check` (es-MX/es-ES/en-US y catálogos) | exit `0`: renderer 8051 claves; main 436 claves; integridad UTF-8/placeholders/términos OK | `i18n-chatsy-final.log` |
| `pnpm docs:check-structure` | exit `0` (`Docs structure OK`) | `docs-structure.log` |
| `pnpm docs:check` / `i18n:check` completos | fallan por defectos **preexistentes y ajenos** al Vault: enlaces a `.github/workflows/*` inexistentes en docs/notes del baseline y `extensions.remote_catalog.description` (es-MX/es-ES omite el término intransferible `MCP`); ningún archivo de CS-FIX-002 aparece en esos fallos | `docs-check.log`, `docs-links.log`, `docs-frontmatter.log`, `i18n-full-check.log` |
| Escaneo de Recovery Key en perfil y logs sintéticos de Electron | `0` coincidencias de `CSRK1-` en archivos del perfil y logs | `secret-scan.log` |

## 4. Smoke Electron real (U09)

Scripts reproducibles: `node .context/verification/cs-fix-002/electron-smoke.cjs` y
`node .context/verification/cs-fix-002/electron-restart.cjs` (tras el build oficial; usan
`CS_DEV_PROFILE_ROOT` aislado y datos sintéticos).

### 4.1 Flujo principal (`electron-smoke-final.log`): **33 PASS, exit 0**

1. Arranque Electron aislado, onboarding sintético sin configurar proveedores.
2. Apertura del panel del Vault desde el banner de la ventana principal.
3. Creación de vault v2 con contraseña sintética y Recovery Key por defecto; la UI revela una
   `CSRK1-…` válida una sola vez y el diálogo permanece montado.
4. Copia explícita de la Recovery Key con confirmación visible.
5. Inspección del `vault.json` real en disco: `version: 2`, `wrappedKey` + `recovery` independientes,
   sin contraseña, sin Recovery Key en texto plano y sin DEK expuesta.
6. Cambio de contraseña con contraseña actual incorrecta: error visible, sin cambios; luego con la
   actual correcta: éxito, incremento de generación y sin contraseñas en claro en disco.
7. Bloqueo manual; estado bloqueado con opción **¿Olvidaste tu contraseña?**.
8. Recuperación con Recovery Key y nueva contraseña sin la contraseña anterior; queda desbloqueado.
9. Regeneración de Recovery Key confirmando contraseña actual: clave distinta, no almacenada en
   `vault.json`; ocultar la revelación funciona.
10. La Recovery Key anterior es rechazada tras regenerar; la nueva recupera el vault.
11. Cambio de auto-lock a 5 minutos vía selector UI: se persiste `autoLockMinutes: 5` en
    `vault-settings.json` sin claves.
12. Bloqueo y verificación de que la contraseña anterior es rechazada y la contraseña recuperada
    desbloquea.
13. Cero errores de consola del renderer durante todo el flujo.

Capturas: `smoke-00-main-window.png`, `smoke-01-initialized-recovery-key.png`,
`smoke-02-wrong-current-password.png`, `smoke-03-locked.png`, `smoke-04-recovery-form.png`,
`smoke-05-recovered-unlocked.png`, `smoke-06-regenerated-recovery-key.png`,
`smoke-07-old-recovery-key-rejected.png`, `smoke-08-auto-lock-updated.png`,
`smoke-09-final-unlocked.png`.

### 4.2 Reinicio real de la aplicación (`electron-restart-final.log`): **3 PASS, exit 0**

Se cerró Electron y se relanzó sobre el mismo perfil aislado: el vault arranca bloqueado, el banner
muestra el estado bloqueado y la contraseña recuperada desbloquea el vault persistido. Captura:
`smoke-10-after-restart-unlocked.png`.

### 4.3 Nota sobre el smoke

El smoke usó el build de desarrollo no empaquetado (`out/` con `CS_DEV_PROFILE_ROOT`), no un ZIP
portable release; los logs principales contienen únicamente avisos esperados de `BinaryManager` por
marcadores de binarios no empaquetados en este checkout, sin errores del Vault. El diálogo nativo de
exportación de Recovery Key no se automatizó en Electron; la acción explícita de exportación se
verifica en la prueba de componente (`file.save_text` con nombre `chatsy-recovery-key.txt` y
contenido exacto) y el mecanismo de guardado existente tiene pruebas propias.

## 5. Evidencia de diseño de pruebas (contract/fault)

| Contrato independiente | Fallo plausible que la prueba detecta | Aserción distintiva |
|---|---|---|
| U01 exige confirmación criptográfica de contraseña actual | Aceptar el cambio solo por estar desbloqueado | `changePassword('wrong…')` lanza `VAULT_INVALID_PASSWORD`, bytes del archivo y generación sin cambio |
| U01 invalida la contraseña anterior | Reutilizar la misma sal/envoltura o no persistir la nueva | Nuevo gestor: `unlock(old)` falla; `unlock(new)` funciona y conserva el token |
| U02 no almacena Recovery Key en claro | Guardar la cadena de recuperación en `vault.json` o logs | `JSON.stringify(vault)` no contiene la clave; `secret-scan.log` 0 coincidencias |
| U02 regenerar invalida la anterior | Reemplazar solo metadatos o conservar dos envolturas | Clave anterior lanza error; clave nueva desenvuelve la misma DEK |
| U03 separación de mecanismos | Usar la misma sal/AAD/KEK para contraseña y recuperación | Envoltorios separados con `kdf`/AAD propios; cambio de contraseña no invalida Recovery Key |
| U04 recuperar sin contraseña anterior | Exigir desbloqueo previo o borrar/recrear `vault.json` | `recoverWithRecoveryKey` desde estado bloqueado tiene éxito y conserva token de proveedor |
| U05 migración no destructiva/atómica | Actualizar memoria antes de escribir o dejar temporal corrupto | Fallo simulado de `renameSync`: archivo v1 y token intactos, sin temporales; reintento migra |
| U06 bloqueo efectivo | Solo ocultar UI o no limpiar DEK | Tras expirar el temporizador, `openToken`/`sealToken` lanzan `VAULT_LOCKED`; actividad reinicia plazo; `withActivity` difiere bloqueo |
| U08 UI conserva revelación única | Desmontar el diálogo del banner al pasar a desbloqueado | Prueba de `CredentialVaultBanner` y smoke: la Recovery Key recién creada sigue visible |

## 6. Limitaciones de la verificación

- No se ejecutó el empaquetado portable ni el binario v0.4.1 diario (fuera de alcance de CS-FIX-002);
  el smoke fue sobre build Electron local aislado.
- El temporizador real de 5 minutos no se esperó en tiempo real durante el smoke; se verificó la
  persistencia del ajuste en Electron y la expiración/bloqueo real con temporizadores simulados en
  las pruebas del gestor principal.
- La migración v1→v2 se verificó con fixtures y gestor/servicio reales en pruebas main, no mediante
  un `vault.json` v1 interactivo en Electron.
- `pnpm i18n:check` y `pnpm docs:check` conservan fallos preexistentes ajenos al Vault documentados
  en la sección 3; `chatsy:i18n:check` y `docs:check-structure` pasan.
- U07 TOTP/2FAS queda diferido (ver arquitectura y reporte de implementación); no bloquea release.
- No se ejecutó una auditoría criptográfica formal externa.
