# CS-FIX-002 — ARQUITECTURA DEL VAULT (FORMATO V2)

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-27<br>
**Rama:** `feature/cs-fix-002-vault-security` · **Baseline:** `59088c5e3e980dfeab503429e71bd2978cec1317`<br>
**Implementación:** `2b542c4be68d42c8f97bd57aa47401589582024c`

## 1. Decisión de arquitectura (U03)

El vault del baseline ya era envelope encryption: una DEK aleatoria de 256 bits cifra cada secreto
con AES-256-GCM y la DEK se envuelve con una KEK derivada de la contraseña maestra mediante scrypt.
Por tanto, CS-FIX-002 **no sustituyó primitivas criptográficas ni incorporó dependencias nuevas**:
extendió el formato a `version: 2` para añadir una segunda envoltura independiente de la misma DEK
con una Recovery Key, manteniendo `chatsy-development`/baseline, `scrypt`, AES-256-GCM, tokens
`CV1:` y respaldos cifrados v1 sin cambios de dependencias ni lockfile.

El modelo resultante cumple el modelo objetivo de COMMAND:

- **DEK aleatoria:** 32 bytes CSPRNG (`randomBytes(32)`), única por vault, nunca almacenada sin
  envolver.
- **Protección por contraseña maestra:** scrypt (`N=32768`, `r=8`, `p=1`, `keyLength=32`) con sal
  aleatoria de 16 bytes propia del vault; AES-256-GCM con AAD `chatsy-vault:v2:wrap-key`.
- **Protección independiente por Recovery Key:** 32 bytes CSPRNG (256 bits) generados localmente;
  scrypt con sal aleatoria independiente y AAD distinto `chatsy-vault:v2:recovery-key`. Ninguna de
  las dos KEK puede derivar la otra; ambas envuelven la misma DEK por separado.
- **Cifrado autenticado:** AES-256-GCM en todas las envolturas y secretos; AAD por scope impide
  sustitución entre campos/contextos.
- **Versionado:** `vault.json` v2 con `recovery` opcional; v1 legible y migrable; v2 no es legible por
  binarios anteriores a CS-FIX-002.
- **Sin segunda copia en texto plano:** `vault.json` solo contiene parámetros KDF, sales, envolturas
  y metadatos; no contiene contraseña maestra, Recovery Key ni DEK sin envolver. No hay claves
  universales, secretos hardcodeados ni bypass locales.

### Formato `vault.json` v2

```json
{
  "version": 2,
  "cipher": "aes-256-gcm",
  "kdf": { "name": "scrypt", "salt": "<base64>", "N": 32768, "r": 8, "p": 1, "keyLength": 32 },
  "wrappedKey": { "iv": "<base64>", "tag": "<base64>", "data": "<base64>" },
  "recovery": {
    "kdf": { "name": "scrypt", "salt": "<base64>", "N": 32768, "r": 8, "p": 1, "keyLength": 32 },
    "wrappedKey": { "iv": "<base64>", "tag": "<base64>", "data": "<base64>" },
    "createdAt": "<ISO-8601>"
  },
  "createdAt": "<ISO-8601>",
  "updatedAt": "<ISO-8601>",
  "generation": 1
}
```

`recovery` es opcional: un vault v2 sin Recovery Key configurada no lo tiene. Los secretos
existentes (`CV1:` y envolturas JSON por campo) no se recifran al cambiar contraseña ni al
migrar: siguen ligados a la misma DEK. La validación (`isValidVaultFile`) exige versión 1 o 2,
cifrado esperado, parámetros scrypt dentro de límites de memoria (`128 * N * r <= 64 MiB`),
envolturas AEAD con IV/tag de longitud correcta y `recovery` válido cuando existe.

### Recovery Key

- Formato: prefijo `CSRK1-` + 12 grupos de 5 caracteres Crockford Base32 (sin `I`, `L`, `O`, `U`),
  con checksum SHA-256 de 40 bits. Los 32 bytes de clave se decodifican a partir de los primeros
  52 caracteres; el checksum detecta errores de transcripción.
- Se acepta mayúsculas/minúsculas y separadores de espacio/guion al introducirla; un checksum o
  carácter inválido se rechaza antes de derivar.
- Se genera en main process con CSPRNG local, se devuelve una única vez por IPC y se muestra en la
  UI con acciones explícitas de copiar/exportar y advertencia de almacenamiento externo. No se
  registra en logs, telemetría ni diagnósticos y no se escribe en el perfil.
- Regenerarla reemplaza la envoltura `recovery` completa (nueva sal, nueva clave, nueva envoltura
  de la misma DEK); la Recovery Key anterior deja de autenticar contra el vault actualizado.

## 2. Operaciones y garantías

### Cambio de contraseña (U01)

1. La UI solicita contraseña actual, nueva y confirmación; el schema exige `currentPassword` y
   `newPassword` (mínimo 8).
2. Main desenvuelve la DEK con la contraseña actual desde `vault.json` y la compara en tiempo
   constante con la DEK viva en memoria (`safeEqual`). No basta con que el vault esté desbloqueado:
   una contraseña actual incorrecta devuelve `VAULT_INVALID_PASSWORD` sin tocar el archivo.
3. Se genera una nueva sal y envoltura de contraseña con AAD v2; se conserva la DEK y la envoltura
   `recovery` vigente; se valida que el nuevo archivo desenvuelva la misma DEK; se escribe de forma
   atómica y se incrementa `generation`. La contraseña anterior deja de funcionar; la Recovery Key
   existente sigue funcionando.
4. Si había contraseña recordada por DPAPI, se actualiza al nuevo valor o se limpia si el llavero no
   está disponible. Los fallos de escritura dejan el archivo y el estado en memoria anteriores.

### Recuperación (U04)

1. En estado bloqueado la UI ofrece **¿Olvidaste tu contraseña?**; si no hay Recovery Key configurada
   muestra un mensaje honesto (no promete recuperación retroactiva).
2. Se introduce Recovery Key, nueva contraseña y confirmación (sin contraseña anterior).
3. Main valida la Recovery Key contra la envoltura `recovery` con su scrypt/AAD independientes,
   obtiene la DEK y crea una envoltura de contraseña nueva para la misma DEK conservando las
   credenciales y la Recovery Key vigente.
4. La escritura es atómica y validada antes de sustituir `vault.json`; el vault queda desbloqueado
   tras el éxito. No se pide eliminar, mover ni recrear `vault.json` y no existe un "Start Fresh"
   como mecanismo de recuperación.

### Generación / regeneración (U02)

- En creación de vault nuevo se ofrece la opción (activada por defecto) de generar Recovery Key; la
  confirmación de contraseña del formulario de creación cumple la doble entrada.
- En un vault existente, generar o regenerar exige la contraseña maestra actual, validada
  criptográficamente igual que en el cambio de contraseña.
- La clave se valida contra la nueva envoltura antes de persistir; nunca se incluye en logs ni en
  `vault.json`.

### Bloqueo automático (U06)

- Ajustes del panel: 5, 15, 30, 60 minutos o nunca; predeterminado 15 minutos. Se persiste en
  `credentials/vault-settings.json` (no secreto) junto al vault y viaja con la carpeta portable.
- El temporizador vive en el proceso principal (`CredentialVaultManager`), no en el renderer. Al
  expirar llama a `lock()`, que sobrescribe la DEK en memoria con ceros; las operaciones que
  requieren la DEK fallan con `VAULT_LOCKED` (no es un mero ocultamiento visual).
- La actividad de la ventana principal se comunica con `credential_vault.activity.touch`
  (throttled en renderer) y reinicia el temporizador.
- Las operaciones del vault (`initialize`, `unlock`, migración, recuperación, export/import de
  respaldo) usan un contador de operaciones activas (`withActivity`) para diferir el bloqueo mientras
  hay una operación en curso y evitar interrupciones destructivas a mitad de escritura.
- El bloqueo manual se conserva.

## 3. Atomicidad y migración (U05)

### Escritura atómica

`vault.json` y `vault-settings.json` se escriben en un archivo temporal exclusivo (`wx`, modo 0600),
se sincronizan con `fsync`, se renombran sobre el destino y se intenta `fsync` del directorio cuando
la plataforma lo permite. Cualquier fallo antes del `rename` elimina el temporal y deja el archivo
anterior intacto; el estado en memoria solo cambia tras persistir correctamente. En el fallo de
escritura se conserva la contraseña/recuperación anterior y no se consume la clave nueva.

### Migración v1 → v2

- Un `vault.json` v1 se acepta en lectura y se desbloquea con su AAD v1 y contraseña actual.
- Solo tras autenticación válida se construye v2 conservando la DEK y los tokens `CV1:` existentes;
  se valida que v2 desenvuelva la misma DEK antes de escribir atómicamente.
- Si la escritura falla o se interrumpe, el v1 original permanece intacto, el temporal se limpia y
  el vault sigue desbloqueado en memoria (estado v1); el siguiente desbloqueo reintenta la
  migración.
- La migración no crea Recovery Key ni habilita recuperación retroactiva. En un vault v1 sin
  Recovery Key configurada, olvidar la contraseña sigue siendo irrecuperable; para obtener una
  Recovery Key hay que desbloquear primero con la contraseña y generarla confirmándola.
- **Compatibilidad:** v0.4.1 y anteriores esperan `version: 1`; tras migrar a v2 no pueden leerlo.
  El rollback requiere restaurar la copia completa previa de `chatsy-data/` (incluido
  `credentials/`). No hay downgrade en sitio.

## 4. IPC, UI y localización

Rutas nuevas/actualizadas en `src/shared/ipc/schemas/credentialVault.ts` y
`src/main/ipc/handlers/credentialVault.ts`:

- `credential_vault.change_password({currentPassword, newPassword})`
- `credential_vault.recovery_key.generate({currentPassword})` → `{status, recoveryKey}` (una vez)
- `credential_vault.recovery_key.recover({recoveryKey, newPassword})` → `{status, migration}`
- `credential_vault.auto_lock.set({autoLockMinutes})`
- `credential_vault.activity.touch()`
- `credential_vault.initialize({password, remember?, generateRecoveryKey?})` → incluye
  `recoveryKey` opcional una vez
- `credential_vault.status.get` incluye `hasRecoveryKey`, `autoLockMinutes` y `vaultVersion`

Los errores de dominio `CredentialVaultError` se convierten en `IpcError` conservando su código
(`VAULT_INVALID_PASSWORD`, `VAULT_INVALID_RECOVERY_KEY`, `VAULT_RECOVERY_NOT_CONFIGURED`, etc.)
para que el renderer muestre mensajes localizados en es-MX/en-US sin registrar fallos esperados de
usuario como errores internos. El panel conserva el diseño visual existente de Configuración →
General y el banner de ventana principal; el diálogo del banner permanece montado tras inicializar
para no perder la revelación única de la Recovery Key. Los textos nuevos están en es-MX, es-ES y
en-US, y sincronizados en los catálogos restantes según la convención del repositorio.

## 5. TOTP / 2FAS (U07)

**Decisión: diferido.** No se implementó TOTP/2FAS como mecanismo de recuperación ni de descifrado.
Motivos:

- Un código TOTP de seis dígitos aporta ~20 bits; no puede usarse como material de descifrado
  offline seguro para una DEK de 256 bits sin debilitar el vault.
- Un secreto TOTP guardado en el mismo perfil portable no es un segundo factor independiente; un
  llavero del sistema operativo sería dependiente del equipo y no portable; la verificación en
  línea requeriría servidores/infraestructura externa, expresamente fuera de alcance.
- No existe una solución sencilla, segura, offline y portable con las restricciones de COMMAND, y
  U07 es deseable pero no obligatorio ni bloquea release. La Recovery Key cubre la recuperación
  criptográfica local.

## 6. Riesgos y límites

- La DEK y los secretos descifrados residen en memoria del proceso mientras el vault está
  desbloqueado; malware con acceso al proceso puede leerlos. El auto-bloqueo reduce la ventana de
  exposición.
- La Recovery Key es un secreto de recuperación: la advertencia UI y la documentación indican
  guardarla fuera del vault y preferentemente fuera de la unidad portable. Exportarla o copiarla
  queda bajo control explícito del usuario.
- No hay recuperación retroactiva para vaults existentes sin Recovery Key; no hay downgrade de v2
  a binarios anteriores.
- No se ejecutó una auditoría criptográfica formal externa en esta misión; se reutilizan las
  primitivas ya auditadas en MISIONES 009/010 y se añadieron pruebas de vectores/formato.
