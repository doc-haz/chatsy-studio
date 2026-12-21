# CHATSY STUDIO v0.3.1 — Almacén de credenciales cifrado

> Arquitectura introducida en v0.2.0, vigente en v0.2.1, v0.2.2, v0.2.3, v0.2.4, v0.3.0 y v0.3.1 con validación
> reforzada de parámetros scrypt. v0.3.1 no modifica el formato del vault ni el alcance de
> cifrado; endurece el respaldo integral del Native Updater (el vault se copia y restaura tal cual)
> y elimina la autoridad de prueba por variables de entorno del binario de distribución.

## 1. Resumen

El almacén (`credential vault`) protege las credenciales en reposo dentro de la carpeta
portable mediante cifrado autenticado AES-256-GCM con una clave de datos aleatoria
(DEK) envuelta por una clave derivada de una contraseña maestra con scrypt. La
contraseña maestra nunca se almacena en disco. El usuario puede bloquear manualmente el
almacén y exportar/restaurar respaldos cifrados con una contraseña de respaldo
independiente.

Archivos principales:

- `src/main/services/credentials/vaultCore.ts`: primitivas criptográficas y formatos.
- `src/main/services/credentials/credentialVault.ts`: gestor de proceso, estado, DEK en
  memoria, bloqueo, cambio de contraseña, vault file.
- `src/main/services/credentials/credentialVaultService.ts`: migración no destructiva,
  respaldos cifrados, recolección de snapshot.
- `src/main/services/credentials/providerSecrets.ts`,
  `preferenceSecrets.ts`, `credentialScopes.ts`: sellado/decodificación por scope.
- `src/main/ipc/handlers/credentialVault.ts` y `src/shared/ipc/schemas/credentialVault.ts`:
  IPC `credential_vault.*`.
- `src/renderer/components/credentials/CredentialVaultPanel.tsx`: panel en
  Configuración → General y banner de estado en la ventana principal.

## 2. Criptografía

| Parámetro | Valor |
|---|---|
| Cifrado | AES-256-GCM autenticado (`aes-256-gcm`) |
| DEK | 32 bytes aleatorios (`randomBytes(32)`) |
| KDF de la contraseña maestra | scrypt, `N=32768`, `r=8`, `p=1`, `keyLength=32`, sal aleatoria de 16 bytes por vault |
| Límites de validación KDF | `N` potencia de 2 entre 16384 y 1048576, `r` 8–32, `p` 1–4, `keyLength=32`, sal base64 de 16–64 bytes y presupuesto de memoria `128 * N * r <= 64 MiB` (el valor por defecto usa ~32 MiB) |
| Envoltura de DEK | AES-256-GCM con KEK derivada, AAD `chatsy-vault:v1:wrap-key` |
| IV | 96 bits aleatorios por cada operación de cifrado |
| Token de secreto | prefijo `CV1:` + JSON `{v,iv,tag,data}` en base64url |
| AAD por scope | Cada campo/token usa AAD específico (proveedor, preferencia, plugin, MCP OAuth, etc.) para impedir sustitución entre contextos |
| Versión de archivo | `vault.json` formato `version: 1`, con `createdAt`, `updatedAt`, `generation` |
| Contraseña mínima | 8 caracteres (contraseña maestra y contraseña de respaldo) |

`vault.json` solo contiene parámetros KDF, sal, DEK envuelta y metadatos; no contiene
la contraseña maestra ni la DEK sin envolver. La DEK se mantiene en memoria mientras el
almacén está desbloqueado y se sobrescribe con ceros (`fill(0)`) al bloquear o cerrar.
El archivo se escribe de forma atómica (`tmp` + `rename`) y con permisos `0600` cuando el
sistema de archivos lo permite.

`isValidScryptParams` se aplica de forma consistente a `vault.json` y a los respaldos
cifrados (`chatsy-credential-backup` v1) antes de derivar la KEK. Un archivo o respaldo
local manipulado con `N`/`r` enormes, salt inválido o una combinación que exceda el
presupuesto de 64 MiB se rechaza con `VAULT_MALFORMED_FILE` sin reservar memoria
desmesurada. Los vaults y respaldos legítimos creados por v0.2.0/v0.2.1/v0.2.2/v0.2.3/v0.2.4/v0.3.0/v0.3.1 usan los valores
por defecto (`N=32768`, `r=8`, `p=1`, sal de 16 bytes) y siguen siendo compatibles; no se
debilita AES-256-GCM ni scrypt.

## 3. Alcance: qué cifra y qué no

Se cifran en reposo (cuando el almacén está inicializado/desbloqueado o la app está
empaquetada y exige vault):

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

## 5. UI e IPC

- `credential_vault.status.get`: estado `uninitialized | locked | unlocked`, si es
  portable, longitud mínima de contraseña, generación y último error sanitizado.
- `credential_vault.initialize({password})`: crea `vault.json`, lo deja desbloqueado y
  ejecuta la migración.
- `credential_vault.unlock({password})`: desbloquea y completa migración; contraseña
  incorrecta devuelve error `VAULT_INVALID_PASSWORD` sin modificar el vault.
- `credential_vault.lock`: bloquea y limpia la DEK de memoria; notifica a la UI.
- `credential_vault.change_password({newPassword})`: reenvuelve la DEK con una nueva
  contraseña sin volver a cifrar cada secreto.
- `credential_vault.export_backup({password})`: exporta un respaldo cifrado a
  `chatsy-data/credentials/backups/chatsy-credentials-<timestamp>.chatsy-backup.json`.
- `credential_vault.list_backups`: lista respaldos presentes en esa carpeta.
- `credential_vault.restore_backup({fileName, password})`: descifra y restaura el
  snapshot (requiere vault desbloqueado; solo actualiza proveedores/preferencias/agentes
  existentes y hace upsert de secretos de plugins; cuenta elementos omitidos).

El panel muestra estado, formularios de inicializar/desbloquear/cambiar contraseña,
botón de bloqueo, exportación de respaldo, lista de respaldos y restauración. Un
banner en la ventana principal avisa cuando el almacén está bloqueado o sin inicializar
y ofrece acceso directo al panel. El bloqueo es manual; no hay temporizador de
inactividad automático en v0.3.1.

## 6. Respaldo cifrado y recuperación

Formato del respaldo: `format: "chatsy-credential-backup"`, `version: 1`, `exportedAt`,
`cipher: "aes-256-gcm"`, parámetros scrypt con sal propia del respaldo, `iv`, `tag` y
`data`. La contraseña de respaldo es independiente de la contraseña maestra y no se
almacena. El snapshot interno contiene proveedores (incluidas claves descifradas),
preferencias sensibles, entornos de agentes, secretos de plugins, MCP OAuth, Copilot e
identidad remota; siempre se guarda cifrado.

Procedimiento de recuperación:

- **Contraseña olvidada con respaldo:** restaurar el respaldo cifrado desde el panel
  tras inicializar/desbloquear un vault (o copiar el archivo de respaldo a
  `credentials/backups/` si se recupera en otra carpeta) usando la contraseña de
  respaldo.
- **Cambio de contraseña:** si se conoce la contraseña actual, desbloquear y usar
  "Cambiar contraseña". No se requiere reautenticar proveedores.
- **Sin contraseña ni respaldo:** no existe recuperación criptográfica. Las credenciales
  cifradas son irrecuperables. Se puede apartar/eliminar `credentials/vault.json` para
  inicializar un almacén nuevo, pero los valores cifrados antiguos en SQLite/archivos MCP
  no podrán descifrarse: restaurar un backup de datos previo o volver a introducir las
  credenciales en la UI. Las conversaciones, notas y ajustes no sensibles no dependen
  de la contraseña maestra.
- **Mover a otro equipo:** al ser la DEK independiente de DPAPI/safeStorage, una vez
  migradas las credenciales el vault y sus respaldos se pueden mover con la carpeta
  portable. Los elementos heredados que aún dependan de `safeStorage` deben migrarse en
  el equipo original antes de mover la carpeta.

## 7. Riesgos y límites conocidos

- No es cifrado de disco completo ni de toda la aplicación; ver sección 3.
- La DEK y los secretos descifrados existen en memoria del proceso mientras el almacén
  está desbloqueado; malware con acceso al proceso o a la sesión del usuario puede
  leerlos.
- No hay auto-bloqueo por inactividad en v0.3.1. El Native Updater copia `chatsy-data/credentials/`
  (incluido `vault.json` cifrado y `credentials/backups/`) en el respaldo integral verificado antes
  del swap y restaura todo el árbol de datos en rollback sin descifrar el vault; `CHATSY_APP_UPDATES_ENABLED` sigue `false`.
- La contraseña mínima de 8 caracteres es una política de producto, no una garantía de
  entropía; se recomienda una contraseña larga y única.
- Los logs pasan por el sanitizador de campos y patrones reconocidos, pero pueden contener
  rutas, texto de usuario o metadatos; revisarlos antes de compartirlos. No es DLP completo.
- El archivo `vault.json` no se sincroniza automáticamente; el usuario debe respaldarlo
  junto con la carpeta o exportar respaldos cifrados periódicamente.
- El diseño criptográfico fue auditado por NOVA en la MISIÓN 009 (`AUDIT_V020_NOVA.md`)
  y revisado por EXTRA en la MISIÓN 010 (`AUDIT_V021_EXTRA.md`); no sustituye una
  auditoría criptográfica formal externa ni una revisión legal.

## 8. Trusted Device Auto-Unlock (MISIÓN 020)

La MISIÓN 020 añade modalidades opcionales de desbloqueo automático sin cambiar
AES-256-GCM, scrypt, la DEK, los AAD por scope ni el formato de los respaldos cifrados:

- `always_ask` (predeterminado), `session`, `24h`, `7d` y `until_revoked`.
- El diálogo de desbloqueo muestra las opciones y el bloque visible **«Recordar en
  este equipo»**, que explica que usa almacenamiento protegido del sistema operativo
  (DPAPI en Windows; keyring/Secret Service verificado en Linux) y deja una
  autorización local en el anfitrión.
- Las autorizaciones locales se guardan fuera de `chatsy-data/`, en
  `%APPDATA%\ChatsyStudio\trusted-devices` (o el equivalente de `appData`), y no se
  incluyen en el perfil portable, en el ZIP ni en los respaldos cifrados.
- `vault.json` admite un campo opcional `trust` (`version: 1`, token aleatorio de 32
  bytes y `strictMode` booleano opcional) para invalidar criptográficamente
  autorizaciones anteriores al bloquear manualmente, cambiar la contraseña maestra,
  revocar o restaurar el modo estricto. Los vaults v0.3.1 sin `trust` siguen siendo
  compatibles.
- **Modo portable estricto aplicado (MISIÓN 020-B):** es una bandera persistida
  (`trust.strictMode=true`) que bloquea modalidades persistentes con
  `TRUSTED_DEVICE_STRICT_MODE`, deshabilita sus radios en la UI, impide el
  auto-desbloqueo sin escribir en el anfitrión y elimina autorizaciones, anclas
  temporales y el directorio local vacío (resolver la ruta no lo crea). Su
  desactivación es una acción explícita del usuario.
- **Revocación fail-closed (MISIÓN 020-B):** bloquear, revocar o desbloquear con
  `always_ask`/`session` rota el `trust.token` siempre que exista, aunque el
  directorio de autorizaciones no sea legible o esté ausente; la limpieza de archivos
  es secundaria. Un fallo de escritura del vault se propaga y deja un marcador de
  revocación pendiente que impide el auto-desbloqueo hasta una autenticación explícita.
- **Ancla temporal protegida (MISIÓN 020-B):** cada vault tiene un estado
  `<vaultFingerprint>.clock` protegido por el SO con un high-water mark de reloj y una
  observación de uptime. Un ancla ausente/corrupta, un reloj retrocedido o una
  creación con reloj adelantado hacen fallar cerrado el auto-desbloqueo; solo la
  contraseña maestra reestablece una base temporal nueva. Límite: si el reloj se
  manipula mientras la app está cerrada sin una observación previa más alta, no hay
  tiempo confiable externo; ver `TRUSTED_DEVICE_SECURITY.md`.
- El auto-desbloqueo ocurre una sola vez después de los gates de preboot (updater,
  reset, reubicación, restauración, actualización legacy) y `app.whenReady()`, antes
  de registrar servicios; si el registro falta, expiró, está dañado, el estado
  verificado no es `active`, el SO no ofrece almacenamiento seguro o el perfil se
  copió a otro usuario/equipo, se solicita la contraseña maestra. El estado público
  muestra `unverified` cuando la integridad o el protector no pueden verificarse y no
  anuncia una modalidad persistente activa si el intento falló.
- La revocación por fila elimina solo el registro elegido; si la fila es la
  autorización actual, rota el token y la UI lo etiqueta como revocación actual. El
  cierre ordenado de la aplicación limpia la DEK en memoria mediante el servicio de
  ciclo de vida del vault.
- El panel del almacén incorpora estado de protección, preferencia actual, estado y
  fechas de la autorización del equipo, administración/revocación de autorizaciones
  conocidas, «Olvidar todos los equipos autorizados», «Restaurar modo estricto» y
  «Desactivar modo estricto» cuando aplica.
- Límite documentado: la revocación es local al anfitrión; las copias antiguas del
  perfil y los equipos desconectados conservan su autorización hasta actualizarse o
  revocarse allí. Ver `TRUSTED_DEVICE_ARCHITECTURE.md` y
  `TRUSTED_DEVICE_SECURITY.md`.
