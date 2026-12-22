# CHATSY STUDIO v0.3.1 — Guía portable: uso, actualización, respaldo y recuperación

## 1. Verificar e iniciar

1. Descarga el ZIP oficial `CHATSY-STUDIO-0.3.1-win-x64-portable.zip` y los archivos
   `SHA256SUMS-0.3.1.txt` / `SHA512SUMS-0.3.1.txt` desde la misma fuente.
2. Verifica el hash antes de extraer (PowerShell):

   ```powershell
   Get-FileHash .\CHATSY-STUDIO-0.3.1-win-x64-portable.zip -Algorithm SHA256
   Get-FileHash .\CHATSY-STUDIO-0.3.1-win-x64-portable.zip -Algorithm SHA512
   ```

   Compara con `dist/SHA256SUMS-0.3.1.txt` y `dist/SHA512SUMS-0.3.1.txt`.
3. Extrae **todo** el contenido en una carpeta escribible (disco local o USB). No
   ejecutes desde dentro del ZIP ni desde una ruta de solo lectura.
4. Ejecuta `CHATSY STUDIO.exe`. En el primer arranque se crea `chatsy-data/` junto al
   ejecutable. Si la carpeta no es escribible o faltan 64 MiB libres, la app muestra un
   error y no modifica datos.
5. Comprueba la integridad interna si lo deseas: `SHA256SUMS.txt` dentro de la carpeta
   extraída contiene el SHA-256 de todos los archivos del árbol portable.

## 2. Primer uso del almacén de credenciales

1. Ve a **Configuración → General → Almacén de credenciales** (o usa el banner de la
   ventana principal).
2. Crea una contraseña maestra de al menos 8 caracteres. No se guarda en disco; no la
   pierdas.
3. Al inicializar se migran automáticamente las credenciales heredadas (proveedores,
   preferencias sensibles, agentes locales, MCP OAuth, Copilot, identidad remota y
   secretos de plugins) de forma no destructiva.
4. Para dejar de exponer secretos en la sesión, pulsa **Bloquear**. Para volver a usarlos,
   desbloquea con la contraseña maestra.
5. Exporta un respaldo cifrado con una contraseña de respaldo distinta y guárdalo fuera
   de la carpeta portable (por ejemplo, en un gestor de contraseñas o unidad cifrada).
6. Recuerda: el almacén cifra credenciales y preferencias sensibles explícitas, **no**
   conversaciones, adjuntos, notas ni la base SQLite completa. Protege la carpeta
   `chatsy-data` como dato sensible.

## 3. Mover la carpeta portable (cambio de carpeta, letra de unidad, USB u otra PC)

1. Cierra CHATSY STUDIO por completo y verifica que no queden procesos
   `CHATSY STUDIO.exe`.
2. Copia la carpeta completa, incluida `chatsy-data/`, a la nueva ubicación. No muevas
   solo el ejecutable ni separes `resources/` de `chatsy-data/`.
3. Abre `CHATSY STUDIO.exe` desde la nueva ruta. La detección se basa en
   `chatsy-portable.json`, no en la letra de unidad ni en una ruta fija.
4. Si la app estaba abierta durante la copia, la base SQLite/WAL puede quedar
   inconsistente; cierra siempre antes de copiar. Si sospechas corrupción, restaura la
   copia anterior o un backup de datos previo.
5. Las referencias a archivos externos que el usuario haya movido fuera de la carpeta
   (proyectos, adjuntos externos, workspaces) pueden quedar obsoletas; el perfil,
   `chatsy-data`, el vault y los binarios integrados sí se resuelven dentro de la nueva
   carpeta.
6. Si la app se abrió antes en modo no portable (por ejemplo, un `win-unpacked` sin
   marcador), su perfil estaba en `%APPDATA%\ChatsyStudio` y `~/.chatsy-studio`; la
   distribución oficial v0.3.1 (igual que v0.3.0, v0.2.3, v0.2.2, v0.2.1 y v0.2.0) no usa esas rutas cuando el marcador
   portable está presente.

## 4. Actualizar a una nueva versión (por ejemplo 0.3.0 → 0.3.1) conservando `chatsy-data`

Todos tus datos persistentes viven en `chatsy-data/` junto al ejecutable; la actualización
consiste en sustituir el programa sin tocar esa carpeta. Los pasos siguientes son el
procedimiento seguro validado en v0.3.1 (conserva conversaciones, asistentes importados,
credenciales/vault, Skills, MCP, bases de conocimiento, ajustes y archivos de usuario):

1. **Cierra la aplicación por completo** y comprueba en el Administrador de tareas que no
   quede ningún proceso `CHATSY STUDIO.exe` (ni procesos hijos de la app).
2. **Crea un punto de rollback:** copia toda la carpeta portable actual, o al menos
   `chatsy-data/` completa, a otra ubicación segura. Si usas el vault, exporta además un
   respaldo cifrado desde el panel del almacén y guárdalo fuera de la carpeta portable.
3. **Verifica los hashes del ZIP nuevo** (SHA-256 y SHA-512) contra `SHA256SUMS-<versión>.txt`
   y `SHA512SUMS-<versión>.txt` de la misma fuente. Si no coinciden, detente.
4. **Extrae TODO el ZIP nuevo en una carpeta nueva y vacía** (por ejemplo
   `CHATSY STUDIO 0.3.1`). No extraigas el ZIP encima de la carpeta actual ni ejecutes
   desde dentro del ZIP. La carpeta nueva aún no contiene `chatsy-data/`.
5. **Conserva `chatsy-data/`:** con la app cerrada, copia tu carpeta `chatsy-data/`
   existente (completa, incluidas `profile`, `home`, `config`, `credentials`, `logs`,
   `backups`, etc.) junto al nuevo `CHATSY STUDIO.exe` en la carpeta nueva.
   - Alternativa equivalente: en tu carpeta actual, reemplaza únicamente los archivos de la
     aplicación por los de la versión nueva **sin borrar, mover ni sobrescribir**
     `chatsy-data/`. No mezcles archivos antiguos de `resources/` con los nuevos.
   - Nunca separes `chatsy-data/` de la carpeta portable, no la edites con la app abierta y
     no la sustituyas por una carpeta vacía.
6. **Abre la nueva versión** desde la carpeta nueva. Las migraciones de base de datos (si
   las hubiera) y el vault se ejecutan automáticamente al arrancar; `vault.json` conserva
   la misma contraseña maestra y no requiere reautenticar proveedores.
7. **Comprueba:** la app arranca en la versión nueva, tus conversaciones se abren con su
   contenido, tus asistentes importados siguen en la biblioteca, el vault se desbloquea con
   tu contraseña, y Skills, servidores MCP, bases de conocimiento, ajustes y archivos de
   usuario están presentes.
8. **Si algo falla:** cierra la app y restaura la copia completa previa (paso 2). **No hay
   downgrade soportado** una vez que una versión nueva migró la base SQLite; para volver
   atrás usa la copia completa anterior.
9. No hay auto-actualización ni instalador; la actualización es siempre manual desde un ZIP
   verificado. Conserva el ZIP nuevo y sus checksums como referencia.
10. **Actualizador nativo v0.3.1:** la interfaz de actualizaciones nativas en Acerca de está
    integrada, pero el motor permanece deshabilitado por defecto en los artefactos
    (`CHATSY_APP_UPDATES_ENABLED=false`): no hace comprobaciones automáticas ni
    autoinstalación y no acepta activación, feed ni claves por variables de entorno. La
    activación requiere autorización del propietario, clave Ed25519 de producción, canal
    público, Authenticode y validación de campo; hasta entonces sigue este procedimiento
    manual. Cuando se active, el respaldo previo es integral y verificado sobre todo
    `chatsy-data` (excluyendo solo `updates/`, `backups/`, `recovery/`, `temp/` y
    `crashDumps/`), el estado `updates/state.json` impide replay/downgrade y el helper
    reautentica el ZIP firmado antes de intercambiar el árbol. Los detalles técnicos están
    en `docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md` y
    `docs/chatsy/DIESEL_UPDATER_FINDINGS_RESOLUTION.md` (repositorio).

## 5. Respaldos

- **Carpeta completa:** copia `chatsy-data/` (o toda la carpeta) con la app cerrada.
- **Credenciales:** exporta respaldos cifrados desde el panel del almacén. Se guardan en
  `chatsy-data/credentials/backups/` como `*.chatsy-backup.json`; cópialos fuera de la
  carpeta y recuerda la contraseña de respaldo.
- **Conversaciones/notas:** usan los backups locales/ZIP existentes de la aplicación en
  `chatsy-data/backups/` o los destinos que el usuario configure; no se cifran con el
  vault.
- **No copies la carpeta mientras la app está abierta.**
- **Retención y cuarentenas:** la retención local ordena los respaldos por el timestamp del
  nombre del archivo (no por la fecha de modificación) y omite symlinks/entradas ilegibles.
  Si un journal de restauración está corrupto, la app conserva el staging en
  `restore-staging.corrupt-<epoch>` en lugar de borrar la única copia de la base viva; esos
  directorios pueden contener datos sensibles y ocupar espacio, no se eliminan solos y se
  limpian al ejecutar **Reset App Data**.

## 6. Recuperación de problemas

### Contraseña maestra olvidada

- Si tienes un respaldo cifrado y recuerdas su contraseña de respaldo: prepara una
  carpeta/vault (inicializa una contraseña nueva si hace falta), copia el archivo
  `.chatsy-backup.json` a `chatsy-data/credentials/backups/` si no está, desbloquea el
  vault y usa **Restaurar** con la contraseña de respaldo.
- Sin respaldo no hay recuperación criptográfica. Puedes apartar `vault.json` y crear un
  vault nuevo, pero los blobs cifrados antiguos no se descifrarán; reingresa tus
  credenciales en la UI o restaura un backup de datos anterior al cifrado.
- Los datos no cifrados por el vault (conversaciones, notas, ajustes no sensibles) no
  dependen de la contraseña maestra.

### Contraseña incorrecta

- El desbloqueo falla sin modificar `vault.json`; vuelve a intentarlo con la contraseña
  correcta. Si cambiaste la contraseña recientemente, usa la nueva.

### Carpeta de solo lectura o sin espacio

- La app muestra un error de almacenamiento portable y se cierra antes de escribir datos
  personales. Copia la carpeta a una ubicación escribible con al menos 64 MiB libres.

### Norton u otro antivirus bloquea la ejecución

- No desactives Norton ni crees exclusiones automáticamente. Detén la prueba y registra
  el caso como `BLOCKED` en `docs/chatsy/NORTON_DETECTIONS.md` con hash, ruta y captura.
  Ver `docs/chatsy/NORTON_DETECTIONS.md` para el antecedente `IDP.HELU.PSD11` del SFX
  0.1.2; esta versión usa un ZIP sin autoextracción a `%TEMP%`, pero sigue sin firma
  Authenticode.

### Mover a otro equipo Windows o USB

- Esperado: funciona al copiar la carpeta completa; pendiente de validación real en USB
  físico y segunda PC. Si Windows bloquea archivos descargados de Internet, verifica el
  hash y aplica el desbloqueo estándar de Windows solo tras tu propia verificación.
- No se requiere administrador ni instalación.

## 7. Desinstalación

Cierra la app y elimina la carpeta extraída. No hay entradas de Registro, servicios ni
desinstalador que limpiar. Exporta antes un respaldo si quieres conservar datos.
