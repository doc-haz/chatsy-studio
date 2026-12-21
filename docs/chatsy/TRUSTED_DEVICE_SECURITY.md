# CHATSY STUDIO — Seguridad de Trusted Device Auto-Unlock (MISIÓN 020)

> **Base:** v0.3.1 + MISIÓN 020.
> **Estado:** controles implementados y probados con protectores simulados; validación física/Linux y auditoría independiente pendientes.
> **Documento relacionado:** [TRUSTED_DEVICE_ARCHITECTURE.md](TRUSTED_DEVICE_ARCHITECTURE.md), [CREDENTIAL_VAULT.md](CREDENTIAL_VAULT.md).

## 1. Modelo de amenazas y activos

Activos protegidos:

1. La DEK de 32 bytes que descifra los secretos del Credential Vault.
2. La contraseña maestra, que nunca debe persistirse.
3. `credentials/vault.json`, que contiene la DEK envuelta, parámetros KDF, sal y el token de confianza.
4. Las autorizaciones locales de dispositivo, que permiten recuperar la DEK sin escribir la contraseña maestra en el mismo anfitrión/usuario.
5. El perfil portable `chatsy-data/` y los respaldos cifrados `chatsy-credential-backup`.

Adversarios considerados:

- Persona con acceso físico al equipo pero sin la sesión desbloqueada del usuario.
- Otro usuario del mismo equipo o un perfil portable copiado a otro usuario/equipo.
- Copia o sustitución de archivos del perfil portable o del almacén de autorizaciones.
- Perfil portable movido de letra de unidad o carpeta.
- Fallo de disponibilidad del almacén de secretos del sistema operativo (keyring ausente/bloqueado).
- Aplicación o dependencia comprometida que intente leer secretos desde IPC, logs o renderer.
- Reutilización de una autorización antigua contra un perfil actualizado.

Fuera de alcance: malware con la misma cuenta de usuario y privilegios equivalentes, administrador local/root, depuración del proceso desbloqueado, acceso a memoria del proceso, captura de pantalla, ataque de canal lateral, compromiso del sistema operativo, backup del perfil con la sesión abierta y ataques físicos al hardware.

## 2. Controles criptográficos

### 2.1 Vault existente (sin cambios de esquema)

- Cifrado autenticado AES-256-GCM.
- DEK aleatoria de 32 bytes por vault.
- Derivación scrypt `N=32768`, `r=8`, `p=1`, `keyLength=32`, sal aleatoria de 16 bytes; presupuesto de memoria de 64 MiB.
- AAD distinto por scope para impedir sustitución entre contextos.
- Contraseña maestra no almacenada; mínimo 8 caracteres; error de autenticación `VAULT_INVALID_PASSWORD`.
- DEK en memoria mientras el vault está desbloqueado y sobrescrita con ceros al bloquear/cerrar.
- Escritura atómica de `vault.json` con modo `0600` cuando el sistema lo permite.

### 2.2 Autorización de dispositivo

- `wrapKey`: 32 bytes aleatorios por autorización.
- `wrappedDek`: DEK cifrada con AES-256-GCM bajo `wrapKey`, con AAD que incluye `vaultFingerprint`, `vaultBinding`, modalidad, `authorizedAt` y `expiresAt`/`until-revoked`.
- `protectedWrapKey`: `wrapKey` protegida por Electron `safeStorage`; nunca se guarda `wrapKey` en claro.
- `vaultFingerprint`: SHA-256 de los parámetros públicos del vault (`version`, `cipher`, `kdf`, `wrappedKey`, `createdAt`). Cambia con la contraseña maestra.
- `vaultBinding`: SHA-256 de `vaultFingerprint + ":" + trust.token`; cambia al rotar el token de confianza.
- `trust.token`: 32 bytes aleatorios incluidos en `vault.json`; no es una clave de cifrado del vault y no permite descifrar secretos por sí solo.
- Registro de autorización: archivo JSON `<vaultBinding>.json`, límite de 16 KiB, validación estricta de estructura, fechas ISO, modalidad y longitudes; se rechazan symlinks y archivos no regulares; escritura atómica `tmp` + `rename` con `0600`.
- Se comprueba que `expiresAt` corresponda exactamente a `authorizedAt + 24h/7d` o `null` para `until_revoked`.
- Un registro vencido nunca descifra la DEK y se considera fallo cerrado; la UI muestra el estado vencido y ofrece revocarlo.

### 2.3 Protección del sistema operativo (FASE C)

**Windows**

- Electron `safeStorage` utiliza DPAPI del usuario actual. El material auxiliar de Chromium para OSCrypt (`Local State`) se protege con DPAPI y pertenece al perfil de Electron; si el perfil se copia a otro usuario/equipo, el blob no se puede descifrar.
- La autorización añade binding criptográfico al vault mediante AAD, por lo que copiar un registro a otro vault o perfil actualizado no sirve.
- Verificación real en el anfitrión de la misión: dos procesos Electron consecutivos con `safeStorage` (ruta síncrona y asíncrona) cifraron y descifraron un valor sintético en el mismo usuario/equipo; el perfil temporal se conservó durante el cierre ordenado. Ver `TRUSTED_DEVICE_VALIDATION.md`.
- **Dependencia conocida:** si `Local State` se pierde, se daña o el proceso termina abruptamente antes de que Chromium persista el estado del perfil, el descifrado falla y la app solicita la contraseña maestra (comportamiento fail-closed). La autorización no se considera recuperable sin volver a autenticarse.

**Linux**

- Se evalúa Electron `safeStorage` con backend de Secret Service/KWallet.
- Solo se acepta si `isEncryptionAvailable()` es verdadero, el backend seleccionado es `gnome_libsecret`, `kwallet`, `kwallet5` o `kwallet6`, y el blob cifrado tiene prefijo `v11` (protección por keyring). Se rechazan `basic_text` y `unknown`.
- Si no existe keyring verificado, las modalidades persistentes se deshabilitan, el backend rechaza `unlock(..., modality persistente)` con `TRUSTED_DEVICE_UNAVAILABLE` y se solicita la contraseña maestra.
- No se ejecutó validación en Linux real (C-01 sigue pendiente); la política y los rechazos están cubiertos por pruebas unitarias, no por evidencia de campo.

**macOS**

- Se acepta Keychain a través de `safeStorage` cuando está disponible; no forma parte de la matriz de validación física de esta misión.

## 3. Prohibiciones verificadas

| Prohibición | Implementación |
|---|---|
| Contraseñas maestras en texto plano | No se escriben en ningún archivo, registro, IPC, log ni renderer; solo se usan para derivar la KEK existente |
| Claves de descifrado desprotegidas | La DEK solo se guarda envuelta por AES-256-GCM bajo una `wrapKey` aleatoria protegida por el SO |
| Base64 como mecanismo de seguridad | Base64 solo codifica blobs ya cifrados; la protección real es DPAPI/Keychain/Secret Service + AES-GCM |
| Identificadores de hardware como única protección | No se usa identificación de hardware; se usa el almacén del SO y binding criptográfico |
| Fallbacks inseguros | Ausencia de SO protector, backend `basic_text`, registro corrupto o expirado => se pide contraseña maestra |
| Sincronización cloud de autorizaciones | Sin red, sin IPC de nube y sin incluir autorizaciones en respaldos o perfiles |
| Exposición de secretos por IPC, logs o renderer | Las rutas devuelven metadatos; no se envían DEK, contraseña, `wrapKey`, `trust.token` ni contenido cifrado |
| Almacenamiento simulado como autoridad productiva | Solo existe `FakeOsProtector` dentro de pruebas; el código de producción usa `createElectronSecretProtector()` |
| Almacenamiento de autorizaciones dentro del perfil portable | `feature.credentials.trusted_device_dir` apunta a `%APPDATA%/ChatsyStudio/trusted-devices` (o equivalente), fuera de `chatsy-data/` |

## 4. Revocación e invalidación criptográfica

### 4.1 Cuándo se invalida una autorización

| Evento | Efecto en el perfil actualizado |
|---|---|
| Cambio de contraseña maestra | Nuevo `wrappedKey`, nueva sal scrypt, `vaultFingerprint` distinto, `trust.token` rotado y registros antiguos eliminados |
| Bloqueo manual | DEK limpia, `manualLocked` en el proceso, token rotado y registros del vault eliminados |
| Revocar autorización actual | Token rotado, binding inválido y registros eliminados; la modalidad efectiva vuelve a `always_ask` |
| Revocar una autorización conocida | Se elimina el registro; si pertenece al vault actual se rota el token |
| Olvidar todos los equipos autorizados | Token del vault actual rotado y todos los registros `.json` locales eliminados |
| Restaurar modo estricto | DEK limpia, bloqueo, token rotado, registros eliminados y modalidad `always_ask` |
| Expiración 24 h / 7 días | El registro existe pero `now >= expiresAt`; el auto-desbloqueo falla cerrado |

La rotación de `trust.token` cambia `vaultBinding`, que forma parte del AAD de `wrappedDek` y del nombre del archivo. Una copia del registro anterior no puede descifrar la DEK del perfil actualizado aunque se renombre o se manipulen sus metadatos: el tag AES-GCM falla.

### 4.2 Límites de revocación que deben permanecer documentados

1. **Copias antiguas del perfil:** si un usuario copia `chatsy-data/` antes de una revocación y conserva también una copia local antigua de la autorización en el mismo usuario/equipo, esa copia antigua contiene el vault anterior y su binding antiguo; la revocación del perfil actualizado no puede alterar una copia que no se actualice. La app no puede borrar copias externas ni perfiles desconectados.
2. **Equipos desconectados:** no hay sincronización ni revocación remota. Un equipo desconectado con su propio vault y su propia autorización local sigue desbloqueándose hasta que reciba un perfil actualizado, se revoque localmente o cambie la contraseña maestra y se copie el nuevo perfil.
3. **Perfil actualizado en otro equipo:** al copiar el perfil actualizado (`vault.json` con token rotado) a otro equipo, el registro local antiguo de ese equipo deja de coincidir con el binding y el auto-desbloqueo falla; se pide contraseña maestra.
4. **Mismo usuario y mismo equipo:** la autorización local es válida para ese entorno de seguridad. Cualquier proceso o persona que use la misma cuenta del sistema operativo y pueda acceder al almacén protegido del SO o a la sesión de la app puede aprovecharla. Por eso la UI advierte sobre equipos compartidos.
5. **Respaldos cifrados de credenciales:** no contienen autorizaciones de dispositivo; restaurar un respaldo no crea ni restaura una autorización local. El respaldo del vault en sí (copia de `vault.json` + respaldos) tampoco incluye la autorización del anfitrión.
6. **Modo estricto:** no crea autorizaciones persistentes. Al bloquear, cerrar o restaurar modo estricto se pide la contraseña maestra en cualquier equipo compatible.

## 5. Aislamiento entre procesos y registro

- La DEK y las operaciones de descifrado viven únicamente en el proceso main.
- El renderer solo recibe estado, modalidad, fechas y errores sanitizados; no recibe `vaultFile` content, DEK, contraseña, `protectedWrapKey`, `wrappedDek` ni `trust.token`.
- El handler IPC `publicStatus()` recorta errores a 300 caracteres y excluye el `id` interno de autorizaciones en el estado; la lista de autorizaciones expone un id opaco necesario para revocar y nunca el contenido del registro.
- Las pruebas verifican que la contraseña sintética, la DEK, el secreto sintético y los blobs no aparecen en el estado IPC, los logs simulados, `vault.json` ni los archivos de autorización.
- El almacén de autorizaciones no registra valores; los errores de descifrado se convierten en mensajes genéricos sin incluir ciphertext, rutas de usuario ni nombres de archivo completos.

## 6. Riesgos residuales y pendientes

- **Validación Linux real pendiente:** no se ejecutó en Ubuntu/ROG Ally X; el comportamiento de `gnome_libsecret`/KWallet y `v11` debe validarse en campo.
- **Validación con otro usuario Windows y otra PC/VM pendiente:** las pruebas automáticas simulan un protector distinto (clave distinta) y un almacén distinto; no se cambió de cuenta ni de equipo físico. La protección DPAPI real se verificó en el mismo usuario/equipo con dos procesos.
- **Sin auto-bloqueo por inactividad:** el almacén queda desbloqueado hasta bloqueo manual, cierre o bloqueo del SO; ya era un límite de v0.3.1.
- **Memoria del proceso:** mientras está desbloqueado, la DEK y los secretos descifrados existen en memoria; malware en la misma sesión puede leerlos.
- **Protección del SO:** `safeStorage` en Windows depende de DPAPI y del `Local State` del perfil; en Linux depende de un keyring desbloqueado; si el usuario cambia la contraseña del keyring o el backend rota la clave, la autorización puede dejar de descifrarse y se pedirá contraseña maestra.
- **Copias antiguas/equipos desconectados:** documentadas en §4.2; no hay revocación remota.
- **Auditoría independiente:** DIESEL debe revisar el diseño y las pruebas antes de considerar la funcionalidad aprobada definitivamente.
- **M-03:** la documentación empaquetada fue saneada y existe un control automático; el ZIP histórico v0.3.1 permanece intacto con la copia antigua del documento y no debe distribuirse como si estuviera saneado. Ver `RELEASE_HYGIENE_REPORT.md`.
