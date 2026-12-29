# CHATSY STUDIO — Almacén de credenciales cifrado (formato v2)

> Arquitectura introducida en v0.2.0 y vigente en v0.2.1–v0.4.1. **CS-FIX-002** incorpora el
> formato de archivo v2 con envelope encryption para contraseña maestra y Recovery Key independiente,
> recuperación en la aplicación, migración no destructiva v1 → v2 y bloqueo automático por
> inactividad. El formato v1 sigue siendo legible para migración; los vault nuevos y migrados usan v2.

## 1. Resumen

El almacén (`credential vault`) protege las credenciales en reposo dentro de la carpeta portable
mediante cifrado autenticado AES-256-GCM con una clave de datos aleatoria de 256 bits (DEK)
envuelta por una clave derivada de una contraseña maestra con scrypt. Opcionalmente, la misma DEK
se envuelve de forma independiente con una **Recovery Key** aleatoria de 256 bits generada
localmente mediante CSPRNG. La contraseña maestra y la Recovery Key nunca se almacenan en texto
plano dentro del perfil ni en `vault.json`.

El usuario puede:

- cambiar la contraseña maestra confirmando criptográficamente la contraseña actual;
- generar o regenerar una Recovery Key confirmando la contraseña maestra actual;
- recuperar el acceso desde el estado bloqueado con la Recovery Key, sin la contraseña anterior;
- configurar el bloqueo automático por inactividad (5, 15, 30, 60 minutos o nunca; predeterminado
  15) y conservar el bloqueo manual;
- exportar y restaurar respaldos cifrados con una contraseña de respaldo independiente;
- restablecer selectivamente el almacén cuando se perdió la contraseña maestra y también la
  Recovery Key, con confirmación explícita y respaldo cifrado del almacén anterior (CS-FINAL-004).

Archivos principales:

- `src/main/services/credentials/vaultCore.ts`: primitivas criptográficas, Recovery Key, formatos
  v1/v2 y validación.
- `src/main/services/credentials/credentialVault.ts`: gestor de proceso, estado, DEK en memoria,
  bloqueo manual/automático, verificación de contraseña actual, generación/regeneración de Recovery
  Key, recuperación, migración v1 → v2 y escritura atómica.
- `src/main/services/credentials/credentialVaultService.ts`: migración no destructiva de
  credenciales heredadas, recuperación, respaldos cifrados y recolección de snapshot.
- `src/main/services/credentials/providerSecrets.ts`,
  `preferenceSecrets.ts`, `credentialScopes.ts`: sellado/decodificación por scope.
- `src/main/ipc/handlers/credentialVault.ts` y `src/shared/ipc/schemas/credentialVault.ts`:
  IPC `credential_vault.*`.
- `src/renderer/components/credentials/CredentialVaultPanel.tsx`: panel en
  Configuración → General y banner de estado en la ventana principal.

## 2. Criptografía (formato v2)

| Parámetro | Valor |
|---|---|
| Cifrado | AES-256-GCM autenticado (`aes-256-gcm`) |
| DEK | 32 bytes aleatorios (`randomBytes(32)`) |
| KDF de contraseña maestra | scrypt, `N=32768`, `r=8`, `p=1`, `keyLength=32`, sal aleatoria de 16 bytes por vault |
| Envoltura de DEK con contraseña maestra | AES-256-GCM con KEK derivada; AAD `chatsy-vault:v2:wrap-key` (v1 legado: `chatsy-vault:v1:wrap-key`) |
| Recovery Key | 32 bytes CSPRNG (256 bits), formato Crockford Base32 con checksum y prefijo `CSRK1-`; se muestra una vez y no se guarda en el perfil |
| Envoltura de DEK con Recovery Key | scrypt con sal aleatoria independiente de la del password; AES-256-GCM con AAD independiente `chatsy-vault:v2:recovery-key` |
| Separación | La KEK de contraseña y la KEK de recuperación derivan de secretos distintos, usan sales propias y AAD distintos; cada una envuelve la DEK por separado |
| IV | 96 bits aleatorios por cada operación de cifrado |
| Token de secreto | prefijo `CV1:` + JSON `{v,iv,tag,data}` en base64url (sin cambios; sigue usando la DEK) |
| AAD por scope | Cada campo/token usa AAD específico (proveedor, preferencia, plugin, MCP OAuth, etc.) para impedir sustitución entre contextos |
| Versión de archivo | `vault.json` formato `version: 2`, con `createdAt`, `updatedAt`, `generation` y `recovery` opcional; `version: 1` se acepta solo para lectura/migración |
| Contraseña mínima | 8 caracteres (contraseña maestra y contraseña de respaldo) |

`vault.json` solo contiene parámetros KDF, sales, DEK envuelta por contraseña, DEK envuelta por
Recovery Key (si existe) y metadatos; no contiene la contraseña maestra, la Recovery Key ni la DEK
sin envolver. La DEK se mantiene en memoria mientras el almacén está desbloqueado y se sobrescribe
con ceros (`fill(0)`) al bloquear, cerrar o recuperar. El archivo se escribe de forma atómica
(archivo temporal exclusivo + `fsync` + `rename`) y con permisos `0600` cuando el sistema de
archivos lo permite; si la escritura falla, el archivo anterior queda intacto y el temporal se
limpia.

`isValidScryptParams` se aplica de forma consistente a `vault.json`, a la envoltura de Recovery Key
y a los respaldos cifrados (`chatsy-credential-backup` v1) antes de derivar cualquier KEK. Un
archivo o respaldo local manipulado con `N`/`r` enormes, salt inválido o una combinación que exceda
el presupuesto de 64 MiB se rechaza con `VAULT_MALFORMED_FILE` sin reservar memoria desmesurada.
Los vaults v1 legítimos siguen siendo compatibles y se migran a v2 al desbloquear con una contraseña
válida.

## 3. Alcance: qué cifra y qué no

Se cifran en reposo (cuando el almacén está inicializado/desbloqueado o la app está empaquetada y
exige vault):

- `user_provider.api_keys` (lista completa de claves, con metadatos no secretos que
  pueden mostrarse bloqueados sin revelar claves).
- `user_provider.auth_config` cuando contiene tokens/credenciales (OAuth, IAM, etc.).
- Preferencias sensibles explícitas (`preferenceSecrets.ts`):
  `data.backup.nutstore.token`, `data.backup.s3.access_key_id`,
  `data.backup.s3.secret_access_key`, `data.backup.webdav.pass`,
  `data.integration.joplin.token`, `data.integration.notion.api_key`,
  `data.integration.siyuan.token`, `data.integration.yuque.token`,
  `feature.api_gateway.api_key`, `chat.web_search.provider_overrides`,
  `feature.file_processing.overrides`, `feature.binary.install_settings`,
  `feature.code_cli.configs`.
- `agent_provider.encryptedEnv` (variables cifradas de agentes locales).
- `encryptedCredentials` de MCP OAuth (archivos MCP OAuth).
- Token de Copilot (`feature.copilot.token_file`).
- Identidad de acceso remoto (`feature.remote_access.identity_file` y staged/backup
  asociados en el flujo correspondiente).
- `plugin_storage.secret_value` (`plugin_secret` de plugins).
- Cualquier valor nuevo que pase por los helpers `encodeProviderApiKeys`,
  `encodeProviderAuthConfig`, `encodePreferenceValue` o `sealToken`.

**No se cifra con este almacén:** conversaciones, mensajes, historial, notas, adjuntos,
bases de conocimiento, embeddings, mini-apps, archivos temporales, logs, ajustes no
sensibles, ni la base SQLite completa. El formato de backups generales de la aplicación
tampoco se cifra por defecto. Por tanto, el ZIP portable no debe distribuirse con un
perfil `chatsy-data` que contenga datos sensibles.

En builds empaquetados, mientras el almacén está bloqueado o sin inicializar, los
secretos heredados en texto plano no se exponen: las lecturas devuelven valores vacíos
o por defecto y las escrituras exigen desbloquear/inicializar el almacén. En desarrollo
no empaquetado se conserva compatibilidad con el almacenamiento heredado cuando aún no
existe `vault.json`.

## 4. Migración no destructiva

### 4.1 Credenciales heredadas

Al inicializar el almacén o desbloquearlo, `credentialVaultService` ejecuta una
migración automática e idempotente:

1. Proveedores: convierte `api_keys`/`auth_config` en texto plano a envolturas cifradas
   por campo.
2. Preferencias sensibles: sella valores en claro no vacíos.
3. Agentes locales: descifra `encryptedEnv` heredado de `safeStorage` cuando es posible
   y lo vuelve a sellar con el vault.
4. Secretos de plugins: sella valores en claro.
5. MCP OAuth: convierte `encryptedCredentials` heredados o estructuras legadas en tokens
   del vault y elimina las claves legadas del archivo tras sellar.
6. Copilot e identidad remota: convierte tokens heredados si existen.

La migración no elimina datos de negocio; ante un error de un elemento continúa y
registra el error en el resumen de migración (`errors`/`errorCount`). Si el vault se
bloquea antes de completar la migración, los datos pendientes siguen en su formato
heredado y se protegen al no exponerse en modo empaquetado; se completarán en el
siguiente desbloqueo. Los datos heredados descifrables por `safeStorage` dependen de
que el perfil se abra en el mismo equipo/usuario donde se crearon (la limitación de
DPAPI se conserva solo para elementos heredados aún no migrados).

### 4.2 Migración de `vault.json` v1 → v2

- Un vault v1 se desbloquea con su contraseña actual y su AAD v1; solo tras autenticación válida
  se construye el archivo v2 conservando la misma DEK y todos los tokens `CV1:` ya existentes.
- La escritura es atómica. Antes de reemplazar el archivo se valida que el nuevo formato desenvuelva
  la misma DEK con la contraseña actual. Si la escritura se interrumpe o falla, `vault.json` v1
  original permanece intacto, el temporal se elimina y el vault sigue desbloqueado en memoria; la
  migración se reintenta en el siguiente desbloqueo.
- La migración no crea una Recovery Key ni habilita recuperación retroactiva: un vault v1 que nunca
  configuró una Recovery Key no puede recuperarse si se olvidó su contraseña. Para obtener una
  Recovery Key en un vault existente debe desbloquearse con la contraseña actual y generarla desde
  el panel (confirmando de nuevo la contraseña maestra).
- **Compatibilidad de versiones:** las versiones anteriores a CS-FIX-002 esperan `version: 1` y
  rechazan `version: 2`. Un rollback a un binario anterior requiere restaurar la copia completa
  previa de `chatsy-data/` (incluido `credentials/`); no hay downgrade en sitio de v2 a v1.

## 5. Bloqueo manual y automático

- El bloqueo manual (`credential_vault.lock`) sigue disponible y limpia la DEK de la memoria del
  proceso principal.
- El bloqueo automático se configura en ajustes del Vault con opciones de 5, 15, 30, 60 minutos o
  nunca; el valor predeterminado es 15 minutos. Se persiste en
  `chatsy-data/credentials/vault-settings.json` (no contiene secretos) y viaja con la carpeta
  portable.
- El temporizador vive en el proceso principal y ejecuta `lock()` real: las operaciones que
  requieren la DEK (`sealToken`, `openToken`, sellado/decodificación de proveedores y preferencias,
  respaldos, recuperación, etc.) fallan con `VAULT_LOCKED`. No es solo un ocultamiento de interfaz.
- La actividad del usuario en la ventana principal reinicia el temporizador mediante
  `credential_vault.activity.touch` (throttled en renderer). Las operaciones del Vault usan un
  contador de actividad para diferir el bloqueo mientras hay una operación en curso y evitar
  interrupciones destructivas a mitad de una migración o restauración.
- Al bloquear automáticamente, la interfaz se actualiza al siguiente sondeo/estado y solicita
  desbloqueo para continuar usando credenciales.

## 6. UI e IPC

- `credential_vault.status.get`: estado `uninitialized | locked | unlocked`, si es portable,
  `remembered`/`rememberAvailable`, longitud mínima, `hasRecoveryKey`, `autoLockMinutes`,
  `vaultVersion`, generación y último error sanitizado.
- `credential_vault.initialize({password, remember?, generateRecoveryKey?})`: crea `vault.json` v2,
  lo deja desbloqueado, ejecuta la migración heredada y devuelve `recoveryKey` una sola vez si se
  solicitó.
- `credential_vault.unlock({password, remember?})`: desbloquea, migra v1 → v2 si aplica y completa
  la migración heredada; contraseña incorrecta devuelve error `VAULT_INVALID_PASSWORD` sin modificar
  el vault.
- `credential_vault.lock`: bloquea y limpia la DEK de memoria; notifica a la UI.
- `credential_vault.change_password({currentPassword, newPassword})`: valida criptográficamente la
  contraseña actual en main (no confía solo en el estado desbloqueado), reenvuelve la DEK con nueva
  sal y AAD v2, conserva la Recovery Key existente y las credenciales, incrementa `generation`, y
  actualiza la contraseña recordada por DPAPI si estaba activa. La contraseña anterior deja de
  funcionar.
- `credential_vault.recovery_key.generate({currentPassword})`: valida la contraseña actual, genera
  una Recovery Key CSPRNG de 256 bits o reemplaza la existente, valida la nueva envoltura antes de
  escribir de forma atómica y devuelve la clave una sola vez. Regenerar invalida la Recovery Key
  anterior. La clave nunca se registra en logs, telemetría ni diagnósticos ni se guarda en el perfil.
- `credential_vault.recovery_key.recover({recoveryKey, newPassword})`: valida la Recovery Key
  criptográficamente contra la envoltura independiente, crea una nueva envoltura de contraseña para
  la misma DEK (sin exigir la contraseña anterior), conserva credenciales y Recovery Key vigente,
  escribe atómicamente y deja el vault desbloqueado.
- `credential_vault.auto_lock.set({autoLockMinutes})`: persiste el intervalo permitido
  (`5 | 15 | 30 | 60 | null`) y reprograma el temporizador.
- `credential_vault.activity.touch`: reinicia el temporizador de inactividad si el vault está
  desbloqueado.
- `credential_vault.export_backup({password})`, `credential_vault.list_backups` y
  `credential_vault.restore_backup({fileName, password})`: respaldos cifrados independientes;
  restaurar requiere el vault desbloqueado.
- `credential_vault.reset({newPassword, confirmation})`: restablecimiento explícito disponible
  con el almacén bloqueado o desbloqueado. Exige la frase localizada (`RESTABLECER VAULT` /
  `RESET VAULT`), usa una operación exclusiva fail-closed (`VAULT_BUSY`), crea un snapshot
  atómico del almacén anterior y de sus dependencias antes de reemplazar `vault.json`, genera una
  Recovery Key nueva y devuelve el estado desbloqueado y la clave una sola vez. La recuperación
  técnica del snapshot anterior se realiza con `restoreCredentialVaultResetSnapshot(snapshotId,
  oldPassword)` (prueba la contraseña original contra el vault archivado antes de modificar).

El panel muestra estado; formularios de inicializar (con opción de generar Recovery Key), desbloquear
y recuperar con **¿Olvidaste tu contraseña?**; botón de bloqueo manual; cambio de contraseña con
contraseña actual; generación/regeneración de Recovery Key con confirmación de contraseña actual y
revelado único con acciones explícitas de copiar/exportar; configuración de bloqueo automático;
exportación de respaldo; lista y restauración. Un banner en la ventana principal avisa cuando el
almacén está bloqueado o sin inicializar y ofrece acceso directo al panel.

## 7. Respaldo cifrado y recuperación

Formato del respaldo: `format: "chatsy-credential-backup"`, `version: 1`, `exportedAt`,
`cipher: "aes-256-gcm"`, parámetros scrypt con sal propia del respaldo, `iv`, `tag` y
`data`. La contraseña de respaldo es independiente de la contraseña maestra y no se
almacena. El snapshot interno contiene proveedores (incluidas claves descifradas),
preferencias sensibles, entornos de agentes, secretos de plugins, MCP OAuth, Copilot e
identidad remota; siempre se guarda cifrado.

Procedimientos de recuperación:

- **Contraseña olvidada con Recovery Key:** desde el Vault bloqueado, usar **¿Olvidaste tu
  contraseña?**, ingresar la Recovery Key y una nueva contraseña maestra. No se requiere la
  contraseña anterior ni eliminar/mover/recrear `vault.json`. Las credenciales se conservan.
- **Recovery Key perdida o filtrada:** si aún se puede desbloquear el Vault, regenerar la Recovery
  Key confirmando la contraseña actual; la clave anterior queda invalidada para el vault actualizado.
- **Contraseña olvidada sin Recovery Key:** si el vault nunca configuró una Recovery Key, no es
  posible recuperarlo criptográficamente; no hay recuperación retroactiva. Se conservan las copias
  previas de `vault.json`/`chatsy-data` si el propietario las tenía. Los datos no cifrados
  (conversaciones, notas, ajustes no sensibles) no dependen de la contraseña maestra.
- **Respaldo cifrado:** si existe un respaldo `.chatsy-backup.json` exportado y se recuerda su
  contraseña de respaldo, puede restaurarse desde el panel tras desbloquear o inicializar un vault
  (copiando el archivo a `chatsy-data/credentials/backups/` si se recupera en otra carpeta).
- **Cambio de contraseña:** si se conoce la contraseña actual, desbloquear y usar **Cambiar
  contraseña** ingresando la contraseña actual, la nueva y su confirmación. No se requiere
  reautenticar proveedores.
- **Mover a otro equipo:** la DEK es independiente de DPAPI/safeStorage y la Recovery Key no depende
  de la ruta ni del hardware; una vez migradas las credenciales, el vault y sus respaldos se pueden
  mover con la carpeta portable. Los elementos heredados que aún dependan de `safeStorage` deben
  migrarse en el equipo original antes de mover la carpeta. La opción de recordar contraseña en el
  equipo no se transfiere.

### 7.1 Restablecimiento selectivo del almacén (CS-FINAL-004)

Disponible en **Configuración → General → Almacén de credenciales → Restablecer almacén de
credenciales**, incluso cuando el almacén está bloqueado. El diálogo explica las consecuencias,
solicita la frase `RESTABLECER VAULT` (es-MX; `RESET VAULT` en inglés) y, si el almacén está
desbloqueado, ofrece antes la exportación de respaldo cifrado; la exportación TASTE permanece en
Configuración → Información personal. Al confirmar se crea una contraseña maestra nueva y una
Recovery Key nueva, mostrada una sola vez. No se usan contraseñas universales ni puertas traseras y
no se debilita el cifrado.

Antes de reemplazar el vault activo se crea un snapshot atómico e irrepetible en
`chatsy-data/credentials/vault-resets/<snapshot-id>/` (junto a `vault.json`, por lo que viaja con
la carpeta portable), con `manifest.json` (hashes y conteos, sin secretos), `vault/vault.json`,
`vault/remembered-key.bin` (si existía), `vault/vault-settings.json`, `taste/` (almacén TASTE
anterior completo), `data/vault-database-secrets.json` (solo valores aún cifrados: proveedores,
preferencias sensibles, agentes, plugins; nunca texto plano heredado) y `files/` (OAuth MCP, token
Copilot e identidad remota cifrados). Un journal en `credentials/vault-reset-journal.json` permite
que `recoverPendingVaultReset()` complete la limpieza si el proceso se interrumpe después de
instalar el vault nuevo.

Se conservan conversaciones, historial, asistentes, metadatos de modelos/proveedores, archivos,
bases de conocimiento, configuración no sensible de WORK/ACP/CLI y preferencias visuales. Se
invalidan la DEK anterior, la contraseña recordada y las copias activas de credenciales cifradas
de proveedores, preferencias sensibles, agentes, plugins, OAuth MCP, Copilot e identidad remota
(las conexiones remotas y cachés locales se invalidan). **TASTE ENGINE depende de la DEK
anterior:** su almacén no se elimina ni se abre con la nueva DEK; se archiva en el snapshot y el
vault nuevo inicia un almacén TASTE vacío. Un respaldo TASTE portable compatible exportado antes
puede importarse después; para abrir el almacén TASTE antiguo debe recuperarse el vault anterior
con su contraseña original.

Limitaciones: los secretos heredados que estuvieran en texto plano y nunca se sellaron no se
guardan en el snapshot (se limpian de la copia activa y no son recuperables); la recuperación del
snapshot anterior es un procedimiento técnico/asistido, no un botón de interfaz, y requiere la
contraseña original (no la Recovery Key si no se recuerda la contraseña del archivo archivado);
las copias solo pueden descifrarse con el vault anterior; no hay promesa de recuperación sin
material criptográfico suficiente. Las credenciales de Cherry Account/cookies de navegador no
dependen de esta DEK y no forman parte del restablecimiento.

## 8. TOTP / 2FAS (U07 diferido)

La funcionalidad TOTP/2FAS se evaluó y se difiere: es deseable pero no obligatoria y no bloquea el
release. Un código TOTP de seis dígitos aporta ~20 bits y no puede usarse como material de descifrado
offline; además, un secreto TOTP almacenado en el mismo perfil portable no constituye un segundo
factor independiente, mientras que verificar códigos en un servidor externo o depender del llavero
del sistema operativo queda fuera de alcance (sin servidores externos, infraestructura adicional ni
mecanismos dependientes del SO). No se implementó recuperación mediante TOTP ni se añadió ningún
bypass local.

## 9. Riesgos y límites conocidos

- No es cifrado de disco completo ni de toda la aplicación; ver sección 3.
- La DEK y los secretos descifrados existen en memoria del proceso mientras el almacén
  está desbloqueado; malware con acceso al proceso o a la sesión del usuario puede
  leerlos. El bloqueo automático reduce la ventana de exposición, pero no elimina ese riesgo.
- La Recovery Key es un secreto de recuperación: si se copia al portapapeles, se exporta o se
  imprime, debe guardarse fuera del Vault y preferentemente fuera de la unidad portable. No se
  guarda en texto plano en el perfil, pero el archivo exportado/copia externa queda bajo control del
  usuario.
- La recuperación no es retroactiva: un vault existente sin Recovery Key configurada no puede
  recuperarse si se olvidó la contraseña. El formato v2 no es legible por versiones anteriores a
  CS-FIX-002; el rollback requiere la copia completa previa de `chatsy-data/`.
- El Native Updater copia `chatsy-data/credentials/` (incluido `vault.json` cifrado,
  `vault-settings.json` y `credentials/backups/`) en el respaldo integral verificado antes del swap
  y restaura todo el árbol de datos en rollback sin descifrar el vault; `CHATSY_APP_UPDATES_ENABLED`
  sigue `false`.
- La contraseña mínima de 8 caracteres es una política de producto, no una garantía de entropía; se
  recomienda una contraseña larga y única.
- Los logs pasan por el sanitizador de campos y patrones reconocidos, pero pueden contener rutas,
  texto de usuario o metadatos; revisarlos antes de compartirlos. No es DLP completo. Las Recovery
  Keys no se registran en logs, telemetría ni diagnósticos.
- El archivo `vault.json` no se sincroniza automáticamente; el usuario debe respaldarlo junto con la
  carpeta o exportar respaldos cifrados periódicamente.
- El diseño criptográfico fue auditado por NOVA en la MISIÓN 009 (`AUDIT_V020_NOVA.md`) y revisado
  por EXTRA en la MISIÓN 010 (`AUDIT_V021_EXTRA.md`); CS-FIX-002 incorpora envelope encryption con
  Recovery Key y bloqueo automático sin sustituir las primitivas existentes. Esto no sustituye una
  auditoría criptográfica formal externa ni una revisión legal.
