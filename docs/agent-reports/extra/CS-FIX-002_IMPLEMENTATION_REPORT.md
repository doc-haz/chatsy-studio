# CS-FIX-002 — REPORTE DE IMPLEMENTACIÓN

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-27<br>
**Prioridad:** P1 — Release Blocker<br>
**Estado:** implementación y verificación locales completadas; sin push, merge, release, integración ni modificación del portable diario<br>
**DICTAMEN:** **APPROVED**

CS-FIX-002 queda implementado y verificado en la rama `feature/cs-fix-002-vault-security`:
cambio voluntario de Master Password con confirmación criptográfica, Recovery Key CSPRNG de
256 bits con envelope encryption independiente, recuperación en la aplicación sin contraseña
anterior, migración atómica y no destructiva de vaults v1 a v2, bloqueo automático efectivo por
inactividad y UI localizada es-MX/en-US. U07 (TOTP/2FAS) se difirió conforme a la aclaración del
propietario, documentando la decisión; su ausencia no bloquea release.

## 1. Baseline, aislamiento y trazabilidad

| Elemento | Verificación |
|---|---|
| Baseline de integración | `59088c5e3e980dfeab503429e71bd2978cec1317` (`docs(chatsy): record CS-FIX-001 Pi Durable build regression`) |
| Worktree independiente | `C:\Azuara\Chatsy Studio-FIX-EXTRA-002`; creado desde el baseline, sin tocar `C:\Azuara\Chatsy Studio-QA-NOVA` ni `C:\Azuara\Chatsy Studio` |
| Rama | `feature/cs-fix-002-vault-security`; sin seguimiento remoto, push, merge ni release |
| Commit de implementación | `2b542c4be68d42c8f97bd57aa47401589582024c` (`feat(chatsy): add vault recovery key and auto-lock`) |
| Commit documental final | Registrado en `.context/verification/cs-fix-002/final-state.txt` (HEAD final del worktree; `status=clean`) |
| Entorno | Windows 11 Pro x64; Node `v26.15.1`; pnpm `12.6.0` vía corepack; Electron `45.8.2` |
| Dependencias | Sin altas/bajas ni cambios de `package.json`/`pnpm-lock.yaml`; se reutilizaron `node:crypto` y primitivas existentes |
| Evidencia NOVA | Leída en modo solo lectura desde `C:\Azuara\Chatsy Studio-QA-NOVA\.context\verification\cs-qa-001r\evidence\vault-security-requirements-gap.txt` |
| Preservación | No se modificaron MAIN, `chatsy-integration`, el worktree de NOVA, CHATSY CLOUD, la versión portable diaria v0.4.1, dependencias, lockfiles ni binarios versionados; solo se usaron credenciales sintéticas y perfiles aislados |
| Firma del commit | `git commit -S` no pudo ejecutarse porque el entorno no tiene clave GPG/SSH de firma configurada (`gpg: No secret key`; el baseline tampoco está firmado); se usó `--no-gpg-sign --signoff` conservando `Signed-off-by` |

### Archivos modificados (35 en el commit de implementación)

- **Núcleo y gestor:** `src/main/services/credentials/vaultCore.ts`,
  `credentialVault.ts`, `credentialVaultService.ts`.
- **IPC:** `src/main/ipc/handlers/credentialVault.ts`, `src/shared/ipc/schemas/credentialVault.ts`.
- **UI:** `src/renderer/components/credentials/CredentialVaultPanel.tsx` y catálogos
  `src/renderer/i18n/locales/*.json` (44 claves nuevas en es-MX, es-ES y en-US; fallback en el
  resto de locales según la convención del repositorio).
- **Pruebas:** `src/main/services/credentials/__tests__/vaultCore.test.ts`,
  `credentialVault.test.ts` (nueva), `credentialVaultService.test.ts`,
  `src/renderer/components/credentials/__tests__/CredentialVaultPanel.test.tsx` (nueva).
- **Documentación:** `docs/chatsy/CREDENTIAL_VAULT.md`,
  `docs/chatsy/PORTABLE_UPDATE_GUIDE.md`, `docs/chatsy/portable/LEEME.txt`,
  `docs/chatsy/portable/README-PORTABLE.txt`, `docs/user/windows-portable.es.md`,
  `docs/user/windows-portable.md`.
- **Entregables nuevos:** `docs/agent-reports/extra/CS-FIX-002_IMPLEMENTATION_REPORT.md`,
  `CS-FIX-002_VAULT_ARCHITECTURE.md`, `CS-FIX-002_VERIFICATION.md` y
  `CS-FIX-002_SHA256SUMS.txt` (commit documental).

## 2. Cambios por requisito

| Requisito | Implementación | Verificación principal |
|---|---|---|
| **U01 Cambio de Master Password** | `currentPassword` + `newPassword` en schema/IPC/UI; main valida la contraseña actual desenvolviendo la DEK del archivo y comparándola en tiempo constante con la DEK viva; reenvuelve solo la DEK con nueva sal/AAD v2; conserva Recovery Key y credenciales; actualiza contraseña recordada DPAPI si existe; escritura atómica validada; invalida la contraseña anterior | `credentialVault.test.ts` (incorrecta/correcta/antigua rechazada/credencial conservada), `CredentialVaultPanel.test.tsx`, smoke Electron |
| **U02 Recovery Key** | 32 bytes CSPRNG (256 bits), formato Crockford Base32 con checksum `CSRK1-`; scrypt con sal propia y AAD independiente `chatsy-vault:v2:recovery-key`; disponible al crear vault (checkbox por defecto) y en ajustes; exige contraseña actual para generar/regenerar; copiar/exportar por acción explícita con advertencia de almacenamiento externo; nunca en logs/perfil/`vault.json`; regenerar invalida la anterior | `vaultCore.test.ts`, `credentialVault.test.ts`, componente UI (copiar/exportar), smoke Electron (generar/copiar/regenerar/clave anterior rechazada) y escaneo `secret-scan.log` |
| **U03 Arquitectura criptográfica** | Envelope encryption existente extendido a `vault.json` v2: DEK aleatoria, envoltura por KEK de contraseña y envoltura independiente por KEK de Recovery Key, AES-256-GCM autenticado, AAD separados vinculados a versión, versionado del formato; sin dependencias nuevas ni secretos hardcodeados; sin segunda copia en claro | `CS-FIX-002_VAULT_ARCHITECTURE.md`; pruebas de envolturas, AAD, manipulación y migración |
| **U04 Recuperación in-app** | Botón visible **¿Olvidaste tu contraseña?** en estado bloqueado; formulario Recovery Key + nueva contraseña + confirmación; main valida Recovery Key contra su envoltura, reenvuelve la DEK con la nueva contraseña y conserva credenciales sin pedir la anterior; sin eliminar/mover/recrear `vault.json`; sin "Start Fresh" como recuperación; estado honesto si el vault no tiene Recovery Key | `vaultCore.test.ts`, `credentialVault.test.ts`, `credentialVaultService.test.ts`, `CredentialVaultPanel.test.tsx`, smoke Electron |
| **U05 Migración de vaults existentes** | v1 legible con su AAD; tras desbloqueo válido se migra atómicamente a v2 conservando DEK y tokens `CV1:`; validación de la DEK antes y después; fallo de escritura deja v1 intacto y reintenta; no crea Recovery Key retroactiva; documentadas compatibilidad y limitaciones de rollback | `credentialVault.test.ts` (fixture v1, fallo de `renameSync`, reintento y reinicio), `vaultCore.test.ts`; documentación actualizada |
| **U06 Auto-lock** | Ajuste 5/15/30/60/nunca, predeterminado 15; persistido en `credentials/vault-settings.json`; temporizador en main; `lock()` limpia la DEK y bloquea operaciones reales (`VAULT_LOCKED`); actividad de ventana reinicia el plazo; contador de operación activa difiere el bloqueo para no interrumpir escrituras/migraciones; bloqueo manual conservado | `credentialVault.test.ts` (temporizadores simulados, actividad, opciones, persistencia, fallo de escritura, `withActivity`), `CredentialVaultPanel.test.tsx`, smoke Electron (persistencia real) |
| **U07 TOTP / 2FAS** | **Diferido**; no se implementó recuperación con códigos de 6 dígitos ni almacenamiento de secreto TOTP; sin servidores externos, infraestructura ni dependencia del SO | Decisión razonada en `CS-FIX-002_VAULT_ARCHITECTURE.md` §5 y este reporte |
| **U08 UI / UX** | Integración dentro del panel existente de Configuración → General y banner; incluye cambiar contraseña, generar/regenerar Recovery Key, auto-lock, bloquear y recuperar desde bloqueado; localización es-MX/en-US (y es-ES); sin rediseño global de Settings | `CredentialVaultPanel.test.tsx`, smoke Electron con capturas, `chatsy:i18n:check` |
| **U09 Verificación** | Pruebas unitarias/integración del Vault, componente UI, typecheck/build oficiales, lint/format focalizados, smoke Electron real con reinicio, escaneo de claves y documentación de limitaciones | `CS-FIX-002_VERIFICATION.md` y `.context/verification/cs-fix-002/` |

## 3. Resultados de verificación (resumen)

| Comprobación | Resultado | Evidencia |
|---|---|---|
| Pruebas main del Vault | `3 archivos / 24 passed`, exit 0 | `test-main-credentials-final.log` |
| Pruebas renderer del panel | `1 archivo / 9 passed`, exit 0 | `test-renderer-credential-panel-final.log` |
| Smoke Electron real | `33 PASS`, exit 0, 0 errores de renderer | `electron-smoke-final.log`, capturas `smoke-0*.png` |
| Reinicio real de Electron | `3 PASS`, exit 0 | `electron-restart-final.log`, `smoke-10-after-restart-unlocked.png` |
| Escaneo de Recovery Key en perfil/logs | `0` coincidencias `CSRK1-` | `secret-scan.log` |
| Typecheck oficial | exit 0 | `typecheck-full-final.log` |
| Build oficial completo | exit 0 | `build-full-final.log` |
| Oxfmt / Oxlint focalizados | exit 0 / exit 0 | `format-check.log`, `lint-changed.log` |
| `chatsy:i18n:check` | exit 0 (8051 claves renderer, 436 main) | `i18n-chatsy-final.log` |
| `docs:check-structure` | exit 0 | `docs-structure.log` |
| `git diff --check` | exit 0 | consola |
| Comprobaciones full-repo con fallos preexistentes | `i18n:check` falla en `extensions.remote_catalog.description` (es-MX/es-ES omiten `MCP`) y `docs:check` falla por enlaces a workflows inexistentes en notas del baseline; ajenos al Vault | `i18n-full-check.log`, `docs-check.log`, `docs-links.log`, `docs-frontmatter.log` |

Detalle completo, matriz U09 y limitaciones en `CS-FIX-002_VERIFICATION.md`.

## 4. Decisiones y compatibilidad

- **U03:** no fue necesario escalar a COMMAND ni sustituir primitivas porque el baseline ya cumplía
  envelope encryption con DEK + scrypt + AES-256-GCM; la extensión v2 añade la segunda envoltura
  independiente y versionado usando las mismas dependencias y `node:crypto`.
- **U07:** diferido por ausencia de una solución offline/portable sencilla que no debilite el
  cifrado; un código de 6 dígitos no es material de descifrado y un secreto almacenado en el mismo
  perfil portable no es un segundo factor independiente.
- **Compatibilidad:** v1 sigue siendo legible y se migra a v2 tras un desbloqueo válido y atómico.
  Los binarios anteriores a CS-FIX-002 no leen `vault.json` v2; el rollback exige restaurar la
  copia completa previa de `chatsy-data/` (incluido `credentials/`).
- **Recuperación no retroactiva:** un vault existente que nunca configuró Recovery Key sigue sin
  poder recuperarse si se olvida la contraseña. La UI lo indica y no promete lo contrario.
- **Alcance de auto-lock:** el temporizador bloquea las operaciones reales del Vault y difiere el
  bloqueo durante operaciones del propio Vault; no intenta pausar tareas ajenas de la aplicación.
  El bloqueo no destruye datos y la aplicación puede seguir en modo local hasta requerir
  credenciales.

## 5. Limitaciones

- No se construyó ni ejecutó el ZIP portable release ni el portable diario v0.4.1; el smoke se
  ejecutó sobre el build local no empaquetado con perfil aislado.
- El temporizador real de 5 minutos no se esperó en tiempo real en Electron; la expiración se
  verificó con temporizadores simulados en main y la persistencia del ajuste en Electron real.
- La migración v1→v2 se verificó con pruebas main con filesystem real y fixture v1, no desde la UI
  Electron interactiva.
- La exportación mediante diálogo nativo de guardado no se automatizó en Electron; se probó la
  acción explícita en el test de componente y el mecanismo `file.save_text` existente.
- `pnpm i18n:check` y `pnpm docs:check` completos mantienen fallos preexistentes ajenos al Vault;
  las comprobaciones aplicables (`chatsy:i18n:check`, `docs:check-structure`) y los archivos nuevos
  están limpios.
- No se realizó auditoría criptográfica formal externa. Persisten los límites de memoria del
  proceso desbloqueado y la responsabilidad del usuario de resguardar su Recovery Key fuera del
  Vault y preferentemente fuera de la unidad portable.

## 6. Entregables

- `docs/agent-reports/extra/CS-FIX-002_IMPLEMENTATION_REPORT.md`
- `docs/agent-reports/extra/CS-FIX-002_VAULT_ARCHITECTURE.md`
- `docs/agent-reports/extra/CS-FIX-002_VERIFICATION.md`
- `docs/agent-reports/extra/CS-FIX-002_SHA256SUMS.txt`
- Evidencia en `.context/verification/cs-fix-002/`

**Sin integración, push, merge, release ni modificación del portable diario. Queda a la espera de
autorización explícita de COMMAND para integración.**
