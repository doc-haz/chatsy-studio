# CHATSY STUDIO — Trusted Device Auto-Unlock (MISIÓN 020)

> **Base funcional:** v0.3.1 (`chatsy-development`, commit `b5393e94f1`).
> **Rama de trabajo:** `mission020-trusted-device`.
> **Estado:** implementación candidata interna; pendiente de auditoría independiente de DIESEL.
> **Actualización MISIÓN 020-B:** arquitectura, revocación fail-closed, ancla temporal, modo estricto persistido, verificación de estado, secuencia de arranque y cierre ordenado actualizados tras los hallazgos TDA/HYG/CON de la auditoría 020-A. Estado de cierre y evidencia en `TRUSTED_DEVICE_REMEDIATION_REPORT.md`.
> **Alcance:** desbloqueo automático opcional del Credential Vault en equipos autorizados, preservando `ALWAYS PORTABLE` y el esquema criptográfico existente.

## 1. Objetivo y principios

El Credential Vault conserva AES-256-GCM autenticado, DEK aleatoria de 32 bytes y derivación scrypt (`N=32768`, `r=8`, `p=1`, `keyLength=32`). La MISIÓN 020 añade una capa opcional de autorización local en el anfitrión para desbloquear el almacén sin volver a escribir la contraseña maestra en arranques posteriores.

Principios aplicados:

1. **Solicitar contraseña siempre es el comportamiento predeterminado.** Inicializar el almacén, cerrar la app o bloquear manualmente no crea autorizaciones persistentes.
2. **Opt-in explícito.** La autorización persistente solo se crea cuando el usuario elige una modalidad de recordatorio al escribir la contraseña maestra en el diálogo de desbloqueo.
3. **La contraseña maestra nunca se guarda** en disco, IPC, logs ni renderer. Tampoco se guarda la DEK sin protección.
4. **Excepción local explícita.** «Recordar en este equipo» usa almacenamiento protegido del sistema operativo y deja una autorización local en el anfitrión, fuera de `chatsy-data/`. No se sincroniza en la nube.
5. **Portabilidad preservada.** El perfil `chatsy-data/` sigue siendo autocontenido y se puede mover a otro equipo, otra letra de unidad o abrir sin conexión. En un anfitrión distinto se solicita la contraseña maestra.
6. **Sin cambios al núcleo criptográfico del vault.** No se modifican AES-256-GCM, scrypt, la DEK, los AAD por scope, los tokens `CV1:` ni el formato de respaldo cifrado.
7. **Fail-closed.** Si el almacenamiento seguro del sistema no existe, no es verificable o falla, se solicita la contraseña maestra y no se crea una autorización insegura.

## 2. Auditoría del Credential Vault existente (FASE A)

| Aspecto | Implementación existente (v0.3.1) | Decisión MISIÓN 020 |
|---|---|---|
| Derivación de claves | scrypt con sal aleatoria de 16 bytes por vault, parámetros validados y presupuesto de 64 MiB | Sin cambios |
| Cifrado | AES-256-GCM autenticado, IV aleatorio de 96 bits por operación, AAD por scope (`CV1:`) | Sin cambios |
| DEK | 32 bytes aleatorios; envuelta con KEK derivada de la contraseña maestra; AAD `chatsy-vault:v1:wrap-key` | Sin cambios; se reutiliza para autorizaciones locales envueltas |
| Contraseña maestra | Nunca se almacena; mínimo 8 caracteres; bloqueo incorrecto devuelve `VAULT_INVALID_PASSWORD` | Sin cambios |
| Ciclo de vida | DEK en memoria mientras está desbloqueado; `fill(0)` al bloquear/cerrar; sin auto-bloqueo por inactividad | Se añade limpieza al cerrar y revocación en bloqueo manual |
| Persistencia | `chatsy-data/credentials/vault.json` atómico (`tmp` + `rename`), permisos `0600` | Se añade campo opcional `trust` (token de 32 bytes) sin cambiar el formato criptográfico |
| Bloqueo / desbloqueo | Bloqueo manual y desbloqueo con contraseña | Nuevas modalidades + auto-desbloqueo al arranque |
| IPC | `credential_vault.*` con Zod; solo estado y resultados, sin secretos | Se amplían estado y rutas de administración de autorizaciones |
| Frontera de confianza | Renderer sin acceso a la DEK ni a secretos; main posee vault y filesystem | Se mantiene; las autorizaciones viven solo en main |
| Respaldo cifrado | `chatsy-credential-backup` v1 con contraseña de respaldo independiente | Sin cambios; no incluye autorizaciones de dispositivo |
| Compatibilidad portable | Perfil autocontenido en `chatsy-data/`; rutas por registro de rutas | Se mantiene; la autorización local queda fuera del perfil |
| Dependencias | `node:crypto` + `electron.safeStorage` para legado | Se usa `safeStorage` solo como protección del sistema operativo para las autorizaciones |
| Errores | Códigos tipados `CredentialVaultError` y mensajes sanitizados | Se añaden códigos de trusted device y mensajes sin secretos |

**Conclusión de auditoría:** no hay justificación para alterar scrypt, AES-256-GCM, la DEK o los tokens existentes. La única extensión del archivo del vault es un estado opcional de confianza (`trust.version=1`, `trust.token` aleatorio de 32 bytes en base64), que no es una clave y no afecta la capacidad de descifrar perfiles v0.3.1.

## 3. Modalidades de desbloqueo (FASE B)

| Modalidad | Valor | Comportamiento | Persistencia en el anfitrión |
|---|---|---|---|
| Solicitar contraseña siempre | `always_ask` | Predeterminada. Cada arranque y cada bloqueo manual solicitan la contraseña maestra | Ninguna |
| Recordar durante la sesión | `session` | Mantiene el almacén desbloqueado en memoria durante la sesión del proceso; al cerrar la app o bloquear se limpia | Ninguna |
| Recordar durante 24 horas | `24h` | Crea una autorización con vencimiento exacto a las 24 horas de la autenticación explícita | Una autorización local con `expiresAt` |
| Recordar durante 7 días | `7d` | Igual que 24 horas con vencimiento a los 7 días | Una autorización local con `expiresAt` |
| Recordar en este equipo hasta revocación | `until_revoked` | Desbloquea automáticamente en este usuario/anfitrión hasta revocación, cambio de contraseña, bloqueo manual o modo estricto | Una autorización local sin `expiresAt` |

La modalidad «sesión» significa la sesión del proceso de la aplicación, no la sesión del sistema operativo. No escribe ninguna autorización en el anfitrión y no sobrevive a un cierre normal ni a un bloqueo manual.

El diálogo de desbloqueo (panel embebido y diálogo del banner) muestra las cinco opciones, con `always_ask` seleccionada por defecto. Incluye el bloque visible **«Recordar en este equipo»** que explica el uso de almacenamiento protegido del sistema operativo, la autorización local en el anfitrión, la ausencia de sincronización en la nube y la recomendación para equipos compartidos. Las opciones persistentes se deshabilitan si el anfitrión no ofrece almacenamiento protegido verificable.

**Modo portable estricto (MISIÓN 020-B):** bandera persistida en `vault.json`
(`trust.strictMode=true`). Mientras está activa, `unlock` con modalidad persistente
falla con `TRUSTED_DEVICE_STRICT_MODE`, la UI deshabilita esos radios y muestra un
aviso, el auto-desbloqueo no consulta ni escribe autorizaciones del anfitrión y el
almacén local se limpia. La desactivación es explícita (botón «Desactivar modo
estricto» / ruta IPC dedicada).

## 4. Almacenamiento y formato de la autorización (FASES C y D)

### 4.1 Ubicación separada del perfil portable

El registro de rutas expone `feature.credentials.trusted_device_dir`:

- Windows: `%APPDATA%\ChatsyStudio\trusted-devices`
- Linux: `~/.config/ChatsyStudio/trusted-devices` (según el directorio `appData` de Electron)
- macOS: directorio equivalente de `Application Support` de Electron

En modo portable esta carpeta está fuera de `chatsy-data/` y no se incluye en el ZIP ni en `chatsy-credential-backup`. En instalaciones no portables también queda separada de `Credentials/vault.json`. La ruta `feature.credentials.trusted_device_dir` está en `NO_ENSURE` (MISIÓN 020-B): resolverla no auto-crea el directorio; solo el almacén lo materializa al escribir una autorización o ancla temporal real, y `forgetAll` elimina el directorio cuando queda vacío, por lo que el modo estricto no deja escrituras ni directorios vacíos en el anfitrión.

### 4.2 Registro `chatsy-trusted-device` v1

Un archivo `<vaultBinding>.json` (nombre derivado de SHA-256) contiene:

```json
{
  "format": "chatsy-trusted-device",
  "version": 1,
  "modality": "24h | 7d | until_revoked",
  "authorizedAt": "<ISO-8601>",
  "expiresAt": "<ISO-8601> | null",
  "vaultFingerprint": "<sha256 hex>",
  "vaultBinding": "<sha256 hex>",
  "protectedWrapKey": "<base64 del blob protegido por el SO>",
  "wrappedDek": { "v": 1, "iv": "<base64>", "tag": "<base64>", "data": "<base64>" }
}
```

Derivaciones y protección:

1. `vaultFingerprint = SHA-256(canonical(version, cipher, kdf, wrappedKey, createdAt))`. Cambia al cambiar la contraseña maestra (nueva sal y `wrappedKey`), pero no al rotar el token de confianza.
2. `vaultBinding = SHA-256(vaultFingerprint + ":" + trust.token)`.
3. `wrapKey` es aleatoria de 32 bytes por autorización.
4. `wrappedDek` es la DEK cifrada con AES-256-GCM usando `wrapKey` y AAD:
   `chatsy-trusted-device:v1|<vaultFingerprint>|<vaultBinding>|<modality>|<authorizedAt>|<expiresAt|until-revoked>`.
5. `protectedWrapKey` es `wrapKey` cifrada por Electron `safeStorage` (DPAPI en Windows, Keychain en macOS, Secret Service/KWallet en Linux verificado).
6. Se valida tamaño máximo de archivo (16 KiB), archivo regular sin symlink, campos y longitudes antes de descifrar; la escritura es atómica (`tmp` + `rename`) con permisos `0600` cuando el filesystem lo permite.

El token de confianza del vault (`trust.token`, 32 bytes aleatorios en base64) se guarda en `vault.json`. No es una clave criptográfica del vault: actúa como binding de revocación. Los vaults anteriores sin `trust` siguen siendo válidos y se actualizan de forma perezosa cuando se crea una autorización o se rota el estado de confianza.

**Ancla temporal `chatsy-trusted-device-clock` v1 (MISIÓN 020-B; remediación 024-E/024-F).** Junto a las
autorizaciones se guarda un archivo `<vaultFingerprint>.clock` con
`format`, `version`, `vaultFingerprint` y un campo `protected` que contiene, protegido
por el mismo protector del SO, `{ version, vaultFingerprint, highWaterMs,
uptimeSeconds, bootId? }`. El high-water mark es monótono durante la vida del registro; el
uptime del SO permite detectar retrocesos de reloj dentro del mismo arranque y `bootId`
(`BootId` de Windows, `boot_id` de Linux, `kern.boottime` de macOS)
detecta un reinicio aunque la nueva sesión supere el uptime anterior. Se actualiza al
crear la autorización, al auto-desbloquear, al detectar un registro vencido y al cerrar
ordenadamente mientras el vault está desbloqueado. Si el ancla falta, está corrupta, el
protector no está disponible o el reloj/uptime son inconsistentes (tolerancia de 60 s
para correcciones menores), el auto-desbloqueo falla cerrado con estado `unverified`.
Para las modalidades temporales `24h`/`7d`, una caída de uptime, un cambio de `bootId`
o un `bootId` ausente, inválido o ilegible en el ancla o en la observación actual se
rechazan `clock_restart` y exigen contraseña maestra; no hay excepción basada solo en
uptime y una lectura fallida no se cachea como continuidad. Solo `until_revoked`
(sin TTL) sobrevive al reinicio manteniendo la comprobación de reloj. Solo una
autenticación explícita con contraseña reestablece una base temporal nueva. Límite
honesto: el ancla no es un TTL criptográficamente exacto y tolera 60 s de deriva;
cuando el SO no puede proveer `bootId`, las modalidades temporales quedan
deliberadamente indisponibles hasta autenticarse con la contraseña maestra; ver
`TRUSTED_DEVICE_SECURITY.md`.

### 4.3 Vinculación al sistema operativo

- **Windows:** Electron `safeStorage` se apoya en DPAPI del usuario actual. El material auxiliar de Chromium (`Local State`) vive en el perfil de Electron y está protegido por DPAPI; si se copia el perfil a otro usuario/equipo no se puede descifrar. La autorización externa añade el binding por AAD al vault.
- **Linux:** solo se acepta `safeStorage.isEncryptionAvailable()` con backend `gnome_libsecret`, `kwallet`, `kwallet5` o `kwallet6`, y se exige el prefijo `v11` en el blob. `basic_text`, `unknown` o la ausencia de keyring se rechazan y se solicita la contraseña maestra.
- **macOS:** se acepta Keychain cuando `safeStorage` está disponible; no se añade una dependencia nueva.

No se usa un identificador de hardware como única protección, no se usa base64 como mecanismo de seguridad y no existe fallback a texto plano.

## 5. Flujos de ciclo de vida

### 5.1 Inicialización y primer uso

`initialize(password)` crea `vault.json` con el formato v1 y un `trust.token` inicial, deja la DEK en memoria y registra `unlockMode = always_ask`. No crea ninguna autorización en el anfitrión. La migración heredada se ejecuta después, igual que en v0.3.1.

### 5.2 Desbloqueo explícito con modalidad

`unlock(password, modality)`:

1. Valida la modalidad. Si es persistente rechaza el modo estricto con `TRUSTED_DEVICE_STRICT_MODE` y comprueba primero que el almacenamiento protegido del SO esté disponible.
2. Descifra la DEK con la contraseña maestra.
3. Si la modalidad es `always_ask` o `session`, revoca/rota el `trust.token` siempre que exista, aunque el directorio de autorizaciones esté ausente o no sea legible; la limpieza de registros es secundaria. Si la rotación no se puede persistir, se escribe un marcador de revocación pendiente (si es posible) y la operación falla sin desbloquear.
4. Si es persistente, rota el token de confianza del vault, crea el registro con la DEK envuelta y el ancla temporal, y elimina autorizaciones antiguas del mismo vault (conservando el registro nuevo).
5. Solo entonces sustituye la DEK en memoria y publica el estado. Si falla la persistencia, la DEK temporal se limpia con ceros y el vault permanece bloqueado o en su estado anterior.

### 5.3 Auto-desbloqueo al arranque

`src/main/main.ts` ejecuta una sola secuencia `runPrebootAutoUnlockSequence`
(`src/main/core/preboot/startupSequence.ts`): primero los gates que pueden reemplazar,
reiniciar, reubicar o restaurar datos (`runUpdaterPrebootGate`, `runDataReset`,
`runUserDataRelocation`, `runBackupRestoreGate`, `runLegacyUpgradeGate`); si cualquiera
devuelve `handled`, el arranque termina sin tocar el vault. Solo después se espera
`app.whenReady()` y se llama una vez a `attemptCredentialVaultAutoUnlock()`, antes de
`application.registerAll(serviceList)` y del bootstrap de servicios. El intento llama a
`CredentialVaultManager.tryAutoUnlock()`:

1. Si el usuario bloqueó manualmente en este proceso, está activo el modo estricto o existe un marcador de revocación pendiente, no intenta ni escribe en el anfitrión.
2. Lee `vault.json`, calcula `vaultBinding` y busca el registro correspondiente.
3. Rechaza registros ausentes, vencidos, corruptos, manipulados, con estado temporal ausente/corrupto/retrocedido o cuyo blob no pueda descifrar el SO.
4. Descifra `wrapKey` con el SO, abre `wrappedDek` con el AAD vinculado, valida que la DEK tenga 32 bytes y actualiza el ancla temporal antes de conceder la DEK.
5. Coloca la DEK en memoria y deja que, tras terminar el bootstrap y antes de registrar IPC, se ejecute la migración heredada y la notificación de preferencias.

Si el intento falla por cualquier motivo, el vault queda bloqueado y se solicita la contraseña maestra; el estado público no presenta la autorización como `active` ni anuncia modalidad persistente cuando la verificación falla.

### 5.4 Bloqueo manual

`lock()` limpia la DEK, activa la bandera `manualLocked` en el proceso y rota el token de confianza del vault siempre que exista, con independencia de que el directorio de autorizaciones se pueda leer o enumerar; después intenta eliminar registros y ancla temporal como operación secundaria. Si la escritura del vault falla, escribe un marcador de revocación pendiente si el filesystem lo permite, deja un error sanitizado en `trustedDeviceError` y propaga el error cuando la revocación criptográfica no pudo persistirse; el bloqueo de la DEK siempre se completa. El resultado es que el siguiente arranque no puede auto-desbloquear hasta una nueva autenticación explícita. El cierre ordenado (`CredentialVaultLifecycleService.onStop` → `credentialVault.shutdown()`) limpia la DEK y actualiza el ancla temporal en mejor esfuerzo.

### 5.5 Cambio de contraseña maestra

`changePassword(newPassword)` reenvuelve la DEK con una nueva sal scrypt y un nuevo `wrappedKey`, incrementa `generation` y genera un nuevo `trust.token`. El `vaultFingerprint` cambia y las autorizaciones anteriores se eliminan; además, cualquier copia residual de un registro antiguo falla criptográficamente por el nuevo binding/AAD. La sesión actual permanece desbloqueada, pero la modalidad efectiva vuelve a `always_ask`.

### 5.6 Revocación

- **Revocar autorización actual:** rota el token del vault actual sin depender de la enumeración del almacén, elimina sus registros locales y deja la modalidad efectiva en `always_ask` sin bloquear la sesión actual.
- **Revocar una autorización conocida (semántica por fila, MISIÓN 020-B):** elimina únicamente el registro indicado. Si la fila es la autorización actual (`id === currentBinding`), aplica también la rotación del token y la UI la etiqueta como «Revocar autorización actual»; una fila antigua se elimina sin tocar la autorización actual y no puede desbloquear porque su binding/AAD pertenece a un token anterior.
- **Olvidar todos los equipos autorizados:** rota el token del vault actual (si existe) y elimina todos los archivos locales de autorizaciones y anclas temporales.
- **Restaurar modo estricto:** limpia la DEK, activa `manualLocked`, persiste `trust.strictMode=true`, rota el token, elimina todas las autorizaciones/anclas locales y deja el vault bloqueado en `always_ask`.

La UI advierte que la revocación es local al anfitrión y que no existe sincronización en la nube.

## 6. IPC y frontera de confianza

Rutas ampliadas en `src/shared/ipc/schemas/credentialVault.ts`:

- `credential_vault.status.get`: añade `unlockMode`, `strictMode`, `trustedDeviceAvailable`, `trustedDeviceBackend?`, `trustedDeviceReason?`, `currentAuthorization?` (estado `active | expired | corrupt | unverified`, con `reason` saneado opcional) y `trustedDeviceError?`.
- `credential_vault.unlock({ password, modality? })`: `modality` por defecto `always_ask`.
- `credential_vault.trusted_devices.list`: devuelve metadatos (id opaco, modalidad, fechas, estado, `isCurrent`) sin contenido cifrado ni secretos.
- `credential_vault.trusted_devices.revoke_current`
- `credential_vault.trusted_devices.revoke({ id })`
- `credential_vault.trusted_devices.forget_all`
- `credential_vault.trusted_devices.restore_strict`
- `credential_vault.trusted_devices.disable_strict` (desactivación explícita del modo estricto persistido)

El renderer nunca recibe la DEK, la contraseña maestra, el token de confianza, `protectedWrapKey` ni `wrappedDek`. Los errores nuevos usan códigos/mensajes sanitizados (`TRUSTED_DEVICE_UNAVAILABLE`, `TRUSTED_DEVICE_INVALID`, `TRUSTED_DEVICE_CORRUPT`, `TRUSTED_DEVICE_PERSISTENCE_FAILED`, `TRUSTED_DEVICE_STORE_UNREADABLE`, `TRUSTED_DEVICE_CLOCK_INCONSISTENT`, `TRUSTED_DEVICE_STRICT_MODE`) y los logs no incluyen valores secretos. El `trustedDeviceError` publicado se limita a 300 caracteres y no contiene rutas ni material criptográfico. Cuando el vault está bloqueado sin una autorización verificada, `currentAuthorization` no se reporta como `active` y `unlockMode` vuelve a `always_ask`.

## 7. Componentes y archivos

| Archivo | Responsabilidad |
|---|---|
| `src/main/services/credentials/vaultCore.ts` | Criptografía existente + token de confianza opcional y validación de vault |
| `src/main/services/credentials/trustedDeviceStorage.ts` | Política de disponibilidad del SO y adaptador `safeStorage` (DPAPI/Keychain/Secret Service) |
| `src/main/services/credentials/trustedDevice.ts` | Formato, derivaciones, expiración, cifrado/descifrado y almacén de autorizaciones |
| `src/main/services/credentials/credentialVault.ts` | Ciclo de vida de la DEK, modalidades, bloqueo, revocación fail-closed, modo estricto, verificación de estado, auto-desbloqueo y API de estado |
| `src/main/services/credentials/credentialVaultService.ts` | Migración, respaldo/restauración, auto-desbloqueo y operaciones de dispositivo (incluye desactivación explícita de modo estricto) |
| `src/main/services/credentials/CredentialVaultLifecycleService.ts` | Servicio de ciclo de vida registrado en `serviceRegistry.ts`; `onStop()` llama a `credentialVault.shutdown()` |
| `src/main/core/preboot/startupSequence.ts` | Secuencia ordenada de gates de preboot + `whenReady` + auto-desbloqueo antes de servicios |
| `src/main/core/paths/pathRegistry.ts` | Ruta huésped `feature.credentials.trusted_device_dir` fuera del perfil portable |
| `src/main/main.ts` | Usa `runPrebootAutoUnlockSequence` antes de registrar servicios; finaliza migración de auto-desbloqueo tras bootstrap |
| `src/main/ipc/handlers/credentialVault.ts` | Serialización sanitizada de estado y rutas de dispositivo |
| `src/shared/ipc/schemas/credentialVault.ts` | Contratos Zod de las rutas ampliadas |
| `src/renderer/components/credentials/CredentialVaultPanel.tsx` | Selector de modalidad, avisos, estado de protección y gestión/revocación de autorizaciones |
| `src/renderer/i18n/locales/*.json` | Traducciones nuevas; es-MX y es-ES traducidas, resto con textos base en inglés |

## 8. Compatibilidad y límites de diseño

- Los vaults v0.3.1 sin `trust` se abren y desbloquean igual que antes; el campo se añade solo cuando corresponde.
- El campo extra `trust` es ignorado por lectores v0.3.1 (no rompe `isValidVaultFile` anterior) y no altera los tokens `CV1:` ni el respaldo cifrado.
- Las autorizaciones locales no viajan en `chatsy-data/`, en el ZIP portable ni en los respaldos cifrados de credenciales.
- Un perfil copiado a otro usuario/equipo conserva la contraseña maestra manual, pero no la autorización automática.
- Cambiar la letra de unidad o carpeta del perfil en el mismo anfitrión/usuario mantiene la autorización porque el binding no depende de rutas absolutas.
- El bloqueo manual, el cambio de contraseña, la revocación y el modo estricto invalidan autorizaciones para el perfil actualizado.
- Las copias antiguas del perfil y los equipos desconectados no se pueden revocar remotamente; ver `TRUSTED_DEVICE_SECURITY.md`.
- No se modificó el Native Updater, ni `CHATSY_APP_UPDATES_ENABLED`, ni proveedores LOCAL AI, ni se activaron workflows, push o publicación.
