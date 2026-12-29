# CS-FINAL-004 — Matriz de validación

**Baseline funcional:** `f1d05d8bdc2f5e4e67a0086c5a6e3a498926f393`  
**Commit funcional:** `2310a528877f05785863b004d1204e064dff8651` (rama `fix/cs-final-004-vault-reset`)  
**Perfiles:** exclusivamente sintéticos en directorios temporales / `userData` de pruebas; sin credenciales ni perfiles reales.

## 1. Escenarios obligatorios (18)

| # | Escenario | Cobertura determinista / evidencia | Resultado |
|---:|---|---|---|
| 1 | Restablecimiento desde Vault bloqueado | `credentialVaultReset.test.ts` → “resets a locked vault after explicit confirmation…”; UI test bloqueado y captura `03-vault-reset-dialog-locked.png` | PASS |
| 2 | Restablecimiento desde Vault desbloqueado | `supports unlocked reset, successive resets…`; UI test desbloqueado y captura `02-vault-reset-dialog-unlocked.png` | PASS |
| 3 | Compatibilidad perfiles v1 y v2 | v2 en pruebas locked/unlocked; v1 en “resets a legacy v1 vault…” (archivo v1, restauración y migración al desbloquear) | PASS |
| 4 | Cancelación sin modificaciones | UI `credentialVaultPanel.test`: cancela diálogo y no llama `credential_vault.reset`; servicio no crea snapshot si falla validación previa a backup | PASS |
| 5 | Confirmación incorrecta sin modificaciones | Servicio rechaza `VAULT_RESET_CONFIRMATION_INVALID` antes de snapshot; UI botón deshabilitado hasta frase exacta; phrase es-MX `RESTABLECER VAULT`, en-US `RESET VAULT` | PASS |
| 6 | Conservación de conversaciones y configuraciones | Preferencia no sensible `ui.theme_mode=dark`, metadatos de proveedor y `discoveryState` OAuth preservados; limpieza selectiva por consumidores de DEK | PASS |
| 7 | Invalidación de credenciales y sesiones anteriores | DEK anterior borrada; `remembered-key` activo eliminado; provider keys/authConfig limpiados; `agent_provider.encryptedEnv` y `plugin_secret` limpiados; `resetTasteRuntime`, `resetMcpOAuthStorageCaches`, `RemoteAccessService.invalidateForVaultReset`; contraseña vieja falla tras reset | PASS |
| 8 | Inicialización de nueva contraseña maestra | `installResetVault`; prueba locked/unlocked: nueva contraseña desbloquea, antigua no | PASS |
| 9 | Generación de nueva Recovery Key | `recoveryKey` formato `CSRK1-…`, `hasRecoveryKey=true`; prueba usa recovery key para recuperar con nueva contraseña | PASS |
| 10 | Restauración del respaldo cifrado de credenciales | Export antes del reset + import tras reset en nuevo Vault; `decodeProviderApiKeys` recupera el secreto cifrado | PASS |
| 11 | Conservación del almacén TASTE anterior | Snapshot contiene `taste/` antiguo con hash; limpieza retira el directorio activo; restauración del snapshot recupera almacén y memoria (“I live in Saltillo”) | PASS |
| 12 | Importación de respaldo TASTE compatible | Export TASTE antes del reset; `TasteService` nuevo sobre Vault nuevo importa el sobre portable (contraseña de transferencia) y recupera memoria | PASS |
| 13 | Recuperación del Vault anterior con contraseña original | `restoreCredentialVaultResetSnapshot`: contraseña incorrecta rechazada; correcta restaura Vault, secretos, OAuth/Copilot/identidad y TASTE; snapshot `pre-restore` de seguridad | PASS |
| 14 | Reinicio de la aplicación | Prueba `supports unlocked reset, successive resets…` reconfigura el vault desde disco (reinicio lógico) y desbloquea; `recoverPendingVaultReset` probado en arranque | PASS |
| 15 | Traslado del perfil portable | Prueba copia el árbol sintético a una ruta con espacios, reconfigure vault/backup, desbloquea y verifica snapshots | PASS |
| 16 | Restablecimientos sucesivos sin sobrescritura | Dos snapshots con IDs distintos, hashes de vault antiguos conservados; snapshots previos intactos | PASS |
| 17 | Interrupción o fallo durante el restablecimiento | Simulación de estado parcial (journal + Vault nuevo activo + datos DEK restaurados) → `recoverPendingVaultReset()` completa limpieza y elimina journal; fallo de snapshot antes de instalar no cambia el Vault | PASS |
| 18 | Ausencia de secretos en logs/evidencias | Escaneo recursivo del snapshot contra secretos sintéticos en claro: 0 coincidencias; manifest sin secretos; logs de reset sólo IDs/conteos; pruebas y UI no imprimen contraseñas/claves | PASS |

## 2. Suites y comprobaciones

| Suite / check | Resultado | Log |
|---|---|---|
| Vault main (`src/main/services/credentials/__tests__`) | **4 archivos / 29 pruebas PASS** | `.context/verification/cs-final-004/logs/vault-tests.log` |
| Vault UI (`CredentialVaultPanel.test.tsx`) | **12 PASS** | `logs/vault-ui-tests.log` |
| TASTE completa (main + shared) | **25 archivos / 188 PASS** | `logs/taste-suite.log` |
| Tool Gating | **2 archivos / 367 PASS** | `logs/tool-gating.log` |
| TypeScript | PASS | `logs/typecheck.log` |
| i18n es-MX/es-ES | 8162+436 claves OK, 19 locales con paridad | `logs/i18n-check.log` |
| oxfmt | PASS (30 archivos) | `logs/format.log` |
| oxlint | 0 warnings / 0 errores | `logs/lint.log` |
| Compilación oficial de validación (`pnpm build`) | exit 0 | `logs/build.log` |
| Evidencia visual Electron aislado | 6/6 PASS | `evidence/vault-reset-ui.json` |

## 3. Pruebas nuevas de backend (`credentialVaultReset.test.ts`)

1. **Locked reset completo:** confirmación obligatoria, snapshot cifrado, conservación de no sensibles, limpieza DEK-bound, ausencia de texto plano en snapshot, import de respaldo de credenciales, creación de nuevo TASTE e import TASTE, restauración del snapshot antiguo, recuperación con contraseña original, rechazo de contraseña incorrecta.
2. **Unlocked reset + sucesivos + reinicio + traslado:** nuevo Vault/Recovery Key, exclusión de sobrescritura, persistencia en disco y copia relocalizada a ruta con espacios.
3. **Vault v1 legado:** snapshot `source.vaultVersion=1`, restauración del archivo v1, apertura con contraseña original y migración al Vault v2.
4. **Concurrencia:** reset rechazado con `VAULT_BUSY` mientras hay operación activa.
5. **Interrupción:** journal de reset parcial → `recoverPendingVaultReset()` termina la limpieza de forma idempotente y conserva snapshot/Vault nuevo.

## 4. Evidencias visuales

- `evidence/screenshots/01-vault-panel-unlocked-reset-option.png`
- `evidence/screenshots/02-vault-reset-dialog-unlocked.png`
- `evidence/screenshots/03-vault-reset-dialog-locked.png`
- `evidence/vault-reset-ui.json` — texto del panel/diálogo es-MX, 6 checks PASS, 0 errores de página.

## 5. Evidencia fuera de Git

Todo `.context/verification/cs-final-004/` está ignorado por Git (incluye perfiles sintéticos visuales y logs); debe respaldarse/archivarse aparte. No contiene credenciales reales; los perfiles visuales son sintéticos y regenerables.
