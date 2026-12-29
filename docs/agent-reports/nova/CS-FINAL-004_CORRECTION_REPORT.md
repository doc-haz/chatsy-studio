# CS-FINAL-004 — Restablecimiento selectivo del Credential Vault

**Agente:** NOVA  
**Autoridad:** OWNER / CHATSY COMMAND  
**Idioma:** Español de México (es-MX)  
**Dictamen:** **READY FOR DEFINITIVE PACKAGING (CS-ARCHIVE-001 / CS-FINAL-003 final)** — con limitaciones documentadas.

## 1. Base y alcance

- Integración protegida verificada: `C:\Azuara\Chatsy Studio-INTEGRATION`, rama `chatsy-integration`, HEAD `f1d05d8bdc2f5e4e67a0086c5a6e3a498926f393`, limpia.
- Commit de compilación CS-FINAL-003 en `release/cs-final-003-packaging`: `28ba9d0761de877e74ce1f9c82407440768721d2` (solo saneamiento documental; código funcional intacto).
- Worktree aislado CS-FINAL-004: `C:\Azuara\Chatsy Studio-FINAL-004`, rama `fix/cs-final-004-vault-reset`, creada desde `f1d05d8bdc`.
- No se modificaron integración, worktree `CS-FINAL-002`, archivos de CS-ARCHIVE-001, portable diario, perfil real de OWNER, CLOUD ni HOME. No se generó ZIP, tag ni release; versión interna `0.4.1` sin cambios.
- Coordinación con EXTRA/CS-ARCHIVE-001: el trabajo se aisló en una rama/worktree independiente para que el archivo histórico pueda consolidar este commit funcional posteriormente sin intervenir sus artefactos en curso.

## 2. Causa raíz

CS-RECOVERY-001 confirmó que Credential Vault no ofrecía un reinicio soportado cuando OWNER perdía simultáneamente la contraseña maestra y la Recovery Key. El Vault v1/v2 envuelve una DEK con la contraseña maestra/Recovery Key; de esa DEK dependen credenciales de proveedores, preferencias sensibles, entornos de agentes, secretos de plugins, OAuth MCP, token de Copilot, identidad remota y la clave de TASTE (`vaultKeyProvider` deriva una clave desde la DEK). Borrar sólo `vault.json` habría dejado estados mixtos/inutilizables y habría puesto en riesgo el almacén TASTE asociado.

## 3. Diseño implementado

### 3.1 Experiencia de usuario
En **Configuración → General → Credential Vault** se añadió **Restablecer almacén de credenciales**, visible con Vault bloqueado y desbloqueado:

- Diálogo con las advertencias obligatorias: pérdida de credenciales del Vault activo; conservación de conversaciones/configuraciones no sensibles; dependencia criptográfica de TASTE respecto del Vault anterior; respaldo de credenciales sin memorias TASTE; copia cifrada del Vault anterior; nueva contraseña maestra y nueva Recovery Key.
- Confirmación explícita escribiendo la frase localizada: **`RESTABLECER VAULT`** (es-MX) / **`RESET VAULT`** (en-US); el botón permanece deshabilitado hasta coincidencia exacta y el backend rechaza frases incorrectas.
- Si está desbloqueado, ofrece exportar respaldo cifrado de credenciales y señala la ruta de exportación TASTE en Información personal.
- Cancelar cierra sin cambios. El éxito muestra la nueva Recovery Key con el componente existente de revelación única.

### 3.2 Backend y seguridad
- `resetCredentialVault(newPassword, confirmación)` opera con exclusión (`beginResetExclusive`/`VAULT_BUSY`), impidiendo operaciones concurrentes incompatibles.
- Antes de mutar el estado activo crea un snapshot verificable en `<Credenciales>/vault-resets/<snapshot-id>/` (misma raíz portable), con `manifest.json` sin secretos y hashes SHA-256/tamaños por archivo.
- El snapshot conserva: Vault anterior (`vault/vault.json`), `remembered-key.bin` si existe (cifrado por DPAPI/safeStorage), `vault-settings.json`, almacén TASTE (`taste/`), secretos cifrados dependientes de la DEK (`database/vault-database-secrets.json`), archivos OAuth MCP, token Copilot e identidad remota **sólo cuando están cifrados** (Vault/DPAPI); nunca contraseñas ni claves en claro.
- El snapshot se escribe en directorio temporal y se publica con `rename` (sin sobrescritura). El identificador incluye timestamp UTC + sufijo aleatorio; reinicios sucesivos crean snapshots distintos.
- Tras confirmar snapshot se escribe un journal local sin secretos; se instala atómicamente el Vault nuevo con `createVaultFile(..., { generateRecoveryKey: true })`, se limpia la DEK anterior en memoria, se borra `remembered-key.bin` activo, se programan auto-bloqueo y se emite el nuevo estado. Si la escritura del Vault nuevo falla, el Vault anterior queda intacto.
- Se limpian de forma idempotente todos los consumidores de la DEK anterior: `user_provider.apiKeys/authConfig` (se preservan metadatos de proveedores), preferencias sensibles (se vuelven a valores por defecto), `agent_provider.encryptedEnv`, `plugin_secret`, credenciales OAuth MCP (se preserva `discoveryState`), token Copilot, archivos de identidad remota, `remembered-key.bin` y el directorio TASTE activo (ya respaldado).
- Invalidación en memoria: `resetTasteRuntime()`, limpieza de cachés de almacenamiento OAuth MCP, invalidación de identidad/conexiones de `RemoteAccessService` y recarga/notificación de preferencias sensibles.
- **Resiliencia a interrupciones:** el journal `vault-reset-journal.json` permite a `recoverPendingVaultReset()` al arrancar completar la limpieza si el proceso murió después de instalar el Vault nuevo; si murió antes de instalarlo (hash del Vault coincide con el anterior) retira el journal sin tocar datos. La operación es fail-closed y no requiere red, créditos ni credenciales reales.
- **Recuperación del Vault anterior:** `restoreCredentialVaultResetSnapshot(snapshotId, oldPassword)` valida manifiesto/hashes y contraseña original contra el Vault archivado; crea un snapshot de seguridad del estado actual (`reason: pre-restore`), limpia el estado DEK actual y restaura Vault v1/v2, TASTE, secretos cifrados y archivos; el Vault restaurado queda bloqueado y se abre con la contraseña original. Procedimiento documentado en `CS-FINAL-004_VAULT_RESET_RECOVERY_GUIDE.md`.

### 3.3 TASTE ENGINE
- No se elimina silenciosamente `taste.store.json`: el directorio TASTE completo se copia al snapshot asociado al Vault anterior y se retira del perfil activo.
- El Vault nuevo no intenta abrir el almacén anterior; TASTE crea un almacén nuevo cuando corresponde.
- La sección activa no se sobrescribe con memorias viejas; el respaldo TASTE anterior permanece íntegro y asociado al snapshot del Vault anterior.
- La importación de un respaldo TASTE compatible (exportación portable existente con contraseña de transferencia) sigue disponible y fue probada en el almacén nuevo.
- No se rediseñó TASTE ni se cambiaron políticas de memoria/tombstones.

## 4. Archivos modificados (commit funcional)

Commit funcional: `2310a528877f05785863b004d1204e064dff8651` (`fix/cs-final-004-vault-reset`). 30 archivos:

- `src/main/services/credentials/vaultCore.ts`: códigos de error `VAULT_BUSY`, `VAULT_RESET_CONFIRMATION_INVALID`, `VAULT_RESET_SNAPSHOT_INVALID`.
- `src/main/services/credentials/credentialVault.ts`: exclusión de reset, `installResetVault`, `installRestoredVaultFromSnapshot`, bloqueo de operaciones concurrentes y reseteo de estado de pruebas.
- `src/main/services/credentials/credentialVaultService.ts`: snapshot, limpieza, journal, reset, recuperación al arranque, restauración de snapshot, respaldo/restore de secretos cifrados y registro de no-secretos.
- `src/main/ipc/handlers/credentialVault.ts` y `src/shared/ipc/schemas/credentialVault.ts`: ruta `credential_vault.reset` con validación y respuesta (estado, Recovery Key, snapshotId, conteos).
- `src/main/ai/mcp/oauth/storage.ts`: `resetMcpOAuthStorageCaches()` para invalidar mapas volátiles/cachés de instancias.
- `src/main/services/remoteAccess/RemoteAccessService.ts`: `invalidateForVaultReset()` (identidad, emparejamientos, tokens, anuncio, relay, conexiones activas y endpoint).
- `src/main/main.ts`: `recoverPendingVaultReset()` al arrancar antes del auto-desbloqueo.
- `src/renderer/components/credentials/CredentialVaultPanel.tsx`: botón/diálogo de reset, confirmación explícita, oferta de respaldo cuando desbloqueado y revelación de nueva Recovery Key.
- `src/renderer/i18n/locales/*.json` (19 locales): claves de UI/errores; es-MX/es-ES traducidas y paridad verificada.
- Pruebas: `src/main/services/credentials/__tests__/credentialVaultReset.test.ts` (nuevo) y nuevos casos en `src/renderer/components/credentials/__tests__/CredentialVaultPanel.test.tsx`.

PreferenceService ya contaba con `captureVaultSensitivePreferences`/`reloadVaultSensitivePreferences`; se reutilizó para notificar los valores nuevos tras la limpieza y al restaurar.

## 5. Compatibilidad histórica

- Vault v1 y v2: probado reset con ambos; el v1 se archiva tal cual y la restauración lo carga y migra al desbloquear con la contraseña original.
- Snapshot con `remembered-key.bin` DPAPI/safeStorage y Recovery Key envuelta dentro de `vault.json`; no se guardan contraseñas/DEKs en claro.
- Secretos legacy en texto plano detectados (proveedores/preferencias/agentes/OAuth/identidad): se limpian del estado activo y **no** se copian en claro al snapshot (limitación documentada).
- Formato de exportación/importación TASTE y respaldo cifrado de credenciales existentes no cambiaron.

## 6. Resultados verificables

| Prueba | Resultado | Evidencia |
|---|---:|---|
| Vault main (incluye 5 pruebas nuevas de reset) | 4 archivos / **29 PASS** | `.context/verification/cs-final-004/logs/vault-tests.log` |
| Vault UI (incluye 2 pruebas nuevas de reset) | **12 PASS** | `.context/verification/cs-final-004/logs/vault-ui-tests.log` |
| TASTE suite completa | 25 archivos / **188 PASS** | `.context/verification/cs-final-004/logs/taste-suite.log` |
| Tool Gating | 2 archivos / **367 PASS** | `.context/verification/cs-final-004/logs/tool-gating.log` |
| TypeScript | **PASS** | `.context/verification/cs-final-004/logs/typecheck.log` |
| i18n es-MX/es-ES (8162 renderer / 436 main) | **OK** | `.context/verification/cs-final-004/logs/i18n-check.log` |
| oxfmt / oxlint (0 warnings, 0 errores) | **PASS** | `logs/format.log`, `logs/lint.log` |
| Compilación oficial (`pnpm build`) | **exit 0** | `logs/build.log` |
| Evidencia visual real (Electron aislado, es-MX) | **6/6 PASS** | `evidence/vault-reset-ui.json`, 3 capturas |
| Escaneo de snapshot contra secretos en claro | 0 coincidencias | prueba `credentialVaultReset.test.ts` |

Evidencias visuales:
- `evidence/screenshots/01-vault-panel-unlocked-reset-option.png`
- `evidence/screenshots/02-vault-reset-dialog-unlocked.png`
- `evidence/screenshots/03-vault-reset-dialog-locked.png`

La UI mostró advertencias completas, oferta de respaldo/Taste con Vault desbloqueado, y opción/diálogo disponible con Vault bloqueado sin pedir contraseña anterior.

## 7. Riesgos residuales y limitaciones

Ver `CS-FINAL-004_KNOWN_LIMITATIONS.md`. Puntos clave: secretos legacy en texto plano no respaldados; recuperación del Vault anterior es procedimiento técnico/asistido basado en snapshot (no botón de UI); TASTE antiguo sólo se recupera con Vault anterior (o importando exportación portable previa); cookies de navegador/Cherry Account no dependen de la DEK y no se borran; identidades remotas emparejadas requieren re-emparejamiento; no se auditó criptográficamente el diseño; no se generó ZIP ni release ni backup remoto.

## 8. Estado e integración

- Worktree `C:\Azuara\Chatsy Studio-FINAL-004`, rama `fix/cs-final-004-vault-reset`, commit funcional `2310a528877f05785863b004d1204e064dff8651`; commit documental posterior en esta misma rama.
- Integración protegida `f1d05d8bdc` y rama CS-FINAL-003 no modificadas; no integrar automáticamente.
- Sin cambios de versión (`0.4.1`), sin ZIP definitivo ni publicación; sin CHATSY CLOUD/HOME; sin perfiles reales, credenciales reales ni créditos.
- El ZIP final deberá generarse en la siguiente etapa autorizada una vez que COMMAND/EXTRA integren este commit funcional en la línea de archivo/empaquetado.

**Dictamen:** corrección lista para revisión e integración controlada antes del empaquetado definitivo. Esperar instrucciones de CHATSY COMMAND; no iniciar misiones adicionales.
