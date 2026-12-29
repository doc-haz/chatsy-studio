# CS-FINAL-004 — Guía de restablecimiento y recuperación del Credential Vault

## 1. Cuándo usar el restablecimiento

Usa **Restablecer almacén de credenciales** cuando no recuerdas la contraseña maestra **y** tampoco tienes la Recovery Key. No recupera ni descifra las credenciales anteriores: crea un Credential Vault nuevo y conserva una copia cifrada del anterior para una recuperación posterior si algún día recuerdas la contraseña/Recovery Key originales.

Si recuerdas la contraseña o tienes la Recovery Key, **no uses el restablecimiento**: desbloquea o recupera normalmente el Vault.

## 2. Procedimiento desde la interfaz

1. Cierra cualquier operación pendiente del Vault. (Si el Vault está desbloqueado, el diálogo te permitirá exportar antes un respaldo cifrado de credenciales; también puedes exportar TASTE desde **Configuración → Información personal → Taste Engine**.)
2. Abre **Configuración → General → Credential Vault**.
3. Pulsa **Restablecer almacén de credenciales**. La opción está disponible con el Vault bloqueado o desbloqueado; no pide la contraseña anterior ni la Recovery Key.
4. Lee las advertencias del diálogo:
   - Las credenciales anteriores dejarán de estar disponibles en el Vault activo.
   - Conversaciones, historial, asistentes, configuración no sensible, modelos/proveedores, archivos, bases de conocimiento, WORK y preferencias visuales se conservan.
   - Las memorias TASTE dependen criptográficamente del Vault anterior; su almacén cifrado se conserva asociado al respaldo.
   - El respaldo cifrado de credenciales no incluye TASTE.
   - Se guardará una copia cifrada del Vault anterior y su TASTE asociado.
   - Necesitarás una contraseña maestra nueva y se generará una Recovery Key nueva.
5. Escribe la contraseña maestra nueva y su confirmación.
6. Escribe exactamente la frase de confirmación mostrada:
   - es-MX: **`RESTABLECER VAULT`**
   - en-US: **`RESET VAULT`**
   El botón permanece deshabilitado hasta que coinciden contraseña, confirmación y frase.
7. Pulsa **Restablecer almacén**. Al terminar se muestra la **nueva Recovery Key**; guárdala fuera del equipo. Después podrás configurar de nuevo credenciales de proveedores, OAuth MCP, etc., y comenzar a usar TASTE con un almacén nuevo (o importar una exportación TASTE compatible).

### Cancelación
**Cancelar** cierra el diálogo sin modificar el Vault. Una frase incorrecta es rechazada por la interfaz y por el backend sin cambios.

## 3. Qué se conserva y qué se limpia

**Se conserva:**
- Conversaciones, historial, asistentes, archivos y documentos, bases de conocimiento, configuración de WORK, ACP/CLI no sensibles y preferencias visuales.
- Metadatos de proveedores/modelos (nombre, endpoint, configuración no sensible). Las credenciales cifradas antiguas dejan de estar activas.
- La copia cifrada del Vault anterior, TASTE anterior, recordatorio cifrado de contraseña (`remembered-key.bin` si existía), `vault-settings.json` y secretos cifrados dependientes en el snapshot.

**Se invalida/limpia en el estado activo:**
- Contraseña recordada (`remembered-key.bin` activo), DEK anterior en memoria y Vault anterior.
- Claves/credenciales de proveedores (`apiKeys`, `authConfig`), preferencias sensibles (vuelven a valores por defecto), `encryptedEnv` de agentes, secretos de plugins, credenciales OAuth MCP (se conserva `discoveryState`), token de Copilot y archivos de identidad remota.
- El directorio TASTE activo se retira tras copiarse al snapshot; no se intenta abrir con la DEK nueva. TASTE crea un almacén nuevo.
- Cachés en memoria relevantes: runtime TASTE, cachés OAuth MCP y conexiones/identidad de acceso remoto. Otras sesiones externas (p. ej. cookies del navegador o Cherry Account, que no dependen de la DEK) no se borran.

## 4. Ubicación del resguardo

Dentro de los datos portables, junto al Vault:

```
<perfil portable>/Credentials/
  vault.json
  vault-settings.json
  remembered-key.bin          (si existía; se elimina del estado activo)
  vault-resets/
    vault-reset-YYYYMMDDTHHMMSSZ-<hex>/
      manifest.json           (formato, versión, conteos, hashes SHA-256; SIN secretos)
      vault/vault.json        (Vault anterior cifrado)
      vault/remembered-key.bin (si existía, cifrado DPAPI/safeStorage)
      vault/vault-settings.json
      taste/...               (almacén TASTE anterior y archivos asociados)
      database/vault-database-secrets.json (secretos cifrados de la DEK anterior)
      files/mcp-oauth/...     (archivos OAuth cifrados, si existían)
      files/copilot-token...  (token cifrado, si existía)
      files/remote-identity/... (identidad remota cifrada, si existía)
```

- Los archivos se crean con permisos restrictivos; el `manifest.json` no contiene secretos.
- Cada restablecimiento crea un ID único con timestamp + sufijo aleatorio; no sobrescribe snapshots previos.
- Los archivos cifrados se guardan sólo si estaban cifrados con Vault o DPAPI/safeStorage. Los secretos legacy en texto plano se limpian y **no** se copian al snapshot.

## 5. Recuperar el Vault anterior si después recuerdas la contraseña

La recuperación se realiza con el Vault anterior y su contraseña original; la DEK anterior no se puede reconstruir sin esa contraseña (o su Recovery Key, si se conserva). El backend incluye y prueba `restoreCredentialVaultResetSnapshot(snapshotId, oldPassword)`, que:

1. Verifica el manifiesto y todos los hashes SHA-256 del snapshot.
2. Verifica la contraseña original contra el `vault/vault.json` archivado (contraseña incorrecta = rechazo sin cambios).
3. Crea automáticamente un snapshot de seguridad del estado actual (`pre-restore`) para no perder el Vault nuevo.
4. Limpia el estado DEK actual y restaura el Vault anterior (v1/v2), el TASTE asociado, los secretos cifrados y los archivos cifrados.
5. Deja el Vault anterior bloqueado: al abrirlo con la contraseña original, TASTE vuelve a leer su almacén anterior y las credenciales cifradas se descifran de nuevo.

Para una recuperación manual/asistida:

1. Cierra CHATSY STUDIO y respalda toda la carpeta `chatsy-data/` actual.
2. Localiza el snapshot deseado en `Credentials/vault-resets/<snapshot-id>/` y valida `manifest.json` (`sha256sum -c`/verificación de hashes).
3. Copia `vault/vault.json` a `Credentials/vault.json` (sustituyendo el actual).
4. Copia el contenido de `taste/` del snapshot a la carpeta TASTE del perfil activo (sustituyendo el almacén nuevo).
5. Restaura los valores cifrados de `database/vault-database-secrets.json` en las tablas/campos correspondientes (`user_provider.apiKeys/authConfig`, preferencias sensibles, `agent_provider.encryptedEnv`, `plugin_secret`) y los archivos de `files/` a sus rutas originales (OAuth MCP, token Copilot, identidad remota). No restaures `vault/remembered-key.bin` salvo que quieras reactivar el desbloqueo recordado en el mismo equipo/usuario.
6. Inicia la app con el Vault anterior bloqueado y desbloquéalo con la contraseña original (o Recovery Key).

> No prometas recuperación si no existe contraseña/Recovery Key original ni material criptográfico suficiente: el snapshot conserva el cifrado anterior, no una llave maestra.

## 6. Interrupciones o fallos

- Si el proceso se interrumpe durante el restablecimiento, al arrancar la app `recoverPendingVaultReset()` completa la limpieza pendiente si el Vault nuevo ya quedó instalado; si el fallo ocurrió antes de instalarlo, el Vault anterior permanece intacto y se retira el journal.
- Si la creación del backup falla, no se modifica el Vault activo ni los secretos.
- Si el Vault nuevo no puede escribirse, el Vault anterior permanece; no se exige restaurar manualmente.
- El snapshot previo y el journal se conservan en `Credentials/` para auditoría/reintento.

## 7. TASTE después del restablecimiento

- El almacén TASTE anterior se conserva en el snapshot con su Vault asociado; no se mezcla con la DEK nueva.
- En el Vault nuevo TASTE inicia vacío al habilitarse de nuevo.
- Para trasladar memorias compatibles, usa la exportación/importación portable de TASTE (con su contraseña de transferencia) antes/después del reset; TASTE conserva sus políticas de memoria y tombstones.
- La exportación cifrada de credenciales del Vault y la exportación TASTE son mecanismos independientes; el respaldo de credenciales no incluye TASTE.

## 8. Checklist rápida

- [ ] Contraseña maestra anterior y Recovery Key realmente no disponibles.
- [ ] Respaldo del perfil/archivos importantes realizado.
- [ ] Vault desbloqueado: exportar credenciales y/o TASTE si se desea.
- [ ] Abrir Configuración → General → Credential Vault → Restablecer almacén de credenciales.
- [ ] Leer advertencias y escribir nueva contraseña + confirmación + frase `RESTABLECER VAULT`.
- [ ] Guardar nueva Recovery Key fuera del equipo.
- [ ] Reconfigurar credenciales necesarias; re-emparejar acceso remoto si aplica.
- [ ] Verificar snapshot en `Credentials/vault-resets/<id>/`.
