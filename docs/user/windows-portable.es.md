# CHATSY STUDIO — Guía portable Windows x64

**Estado:** candidato pre-release v0.3.1 (commit fuente `b5393e94f1`; solo borrador de release, no es
una versión estable publicada). Los artefactos Windows x64 están actualmente **sin firma
(Authenticode `NotSigned`)**. Verifica los hashes antes de ejecutarlos. Evidencia local v0.3.1:
190/190 pruebas dirigidas (18 archivos), validación dinámica aislada PASS (51/51 aserciones)
incluyendo actualización `0.3.0 → 0.3.1`, respaldo integral verificado de `chatsy-data`, rollback con
cuarentena y health check preboot; artefactos históricos intactos (1,401 archivos / 1,400 hashes
internos). Validación en vivo de proveedores, VM/segunda PC, SSD/USB físicos, Linux x64 y revisión
legal formal (N-07): pendientes.

Guía en español de México. English version: [windows-portable.md](windows-portable.md).
Inicio rápido: [QUICKSTART.es.md](../../QUICKSTART.es.md). Referencia de actualización segura, respaldo y
recuperación: [docs/chatsy/PORTABLE_UPDATE_GUIDE.md](../chatsy/PORTABLE_UPDATE_GUIDE.md). Las
mismas notas se incluyen dentro del ZIP portable como `LEEME.txt` y `README-PORTABLE.txt`
([fuente](../chatsy/portable/LEEME.txt)).

## 1. Requisitos y archivos oficiales

- Windows 10/11 x64.
- Una carpeta local escribible o unidad USB con al menos **64 MiB** libres. No se requiere
  administrador, instalación ni escrituras en el Registro de Windows.
- Archivos oficiales para la versión `<versión>` (candidato pre-release actual: `0.3.1`):
  - `CHATSY-STUDIO-<versión>-win-x64-portable.zip`
  - `SHA256SUMS-<versión>.txt`
  - `SHA512SUMS-<versión>.txt`
- Obtén los tres archivos de la **misma fuente oficial de distribución**. Nunca ejecutes un ZIP de
  un tercero. La release v0.3.1 es un **borrador pre-release** pendiente de gates de distribución;
  no hay versión estable publicada.
- Registro verificado del ZIP v0.3.1: 449,495,914 bytes; SHA-256
  `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`; SHA-512
  `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`.
  Los archivos de checksums publicados con la release siguen siendo la referencia autoritativa. Ver
  [docs/chatsy/RELEASE_V031.md](../chatsy/RELEASE_V031.md).

## 2. Verifica el artefacto antes de extraer

Desde PowerShell, en la carpeta donde descargaste los archivos:

```powershell
Get-FileHash .\CHATSY-STUDIO-<versión>-win-x64-portable.zip -Algorithm SHA256
Get-FileHash .\CHATSY-STUDIO-<versión>-win-x64-portable.zip -Algorithm SHA512
```

Compara ambos resultados con las líneas correspondientes de `SHA256SUMS-<versión>.txt` y
`SHA512SUMS-<versión>.txt`. Si alguno no coincide, **detente**; no extraigas ni ejecutes el archivo.

Después de extraer (paso 3), la carpeta contiene un `SHA256SUMS.txt` interno con el SHA-256 de cada
archivo del árbol portable. Verificación opcional desde la carpeta extraída:

```powershell
Get-Content .\SHA256SUMS.txt | ForEach-Object {
  $hash, $path = $_ -split '  ', 2
  if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $hash.ToUpper()) {
    Write-Error "Checksum mismatch: $path"
  }
}
```

## 3. Extraer e iniciar

1. Extrae **todo** el contenido en una carpeta nueva, vacía y escribible (por ejemplo
   `C:\Apps\CHATSY STUDIO`) o en una unidad USB. No ejecutes `CHATSY STUDIO.exe` desde dentro del ZIP
   ni desde una carpeta de solo lectura.
2. Ejecuta `CHATSY STUDIO.exe`.
3. En el primer arranque la aplicación crea `chatsy-data/` junto al ejecutable. El arranque requiere
   que la carpeta sea escribible y tenga al menos 64 MiB libres; si no, la aplicación muestra un
   error de almacenamiento y no modifica datos personales.
4. No hay instalador NSIS, ni autoextraíble, ni escritura en el Registro, ni actualizaciones
   automáticas.

## 4. Datos persistentes (`chatsy-data/`)

Todo dato persistente queda dentro de la carpeta portable:

| Ruta | Contenido |
|---|---|
| `chatsy-data/profile/` | Perfil de usuario, base SQLite, notas, agentes, skills, mini apps, caché |
| `chatsy-data/home/` | `CHERRY_HOME` portable (configuración de herramientas y repositorios) |
| `chatsy-data/config/` | Configuración de arranque, MCP, Copilot y otros ajustes |
| `chatsy-data/credentials/` | Almacén cifrado (`vault.json`) y `backups/` cifrados |
| `chatsy-data/logs/` | Registros locales (pueden contener rutas o metadatos; la redacción por campos/patrones es mejor esfuerzo, no DLP — revísalos antes de compartir) |
| `chatsy-data/temp/` | Archivos temporales de la aplicación |
| `chatsy-data/backups/` | Respaldos locales creados por el usuario |
| `chatsy-data/crashDumps/` | Volcados locales de fallos (sin subida automática) |

**Mantén la aplicación cerrada al copiar, mover o editar `chatsy-data/`.** El almacén de
credenciales **no** cifra conversaciones, mensajes, adjuntos, notas, conocimiento ni la base SQLite
completa. Trata la carpeta portable y los respaldos locales como datos sensibles. Detalle:
[CREDENTIAL_VAULT.md](../chatsy/CREDENTIAL_VAULT.md) y
[PORTABLE_ARCHITECTURE.md](../chatsy/PORTABLE_ARCHITECTURE.md).

## 5. Primer uso del almacén de credenciales

1. Ve a **Configuración → General → Almacén de credenciales** (o usa el banner de la ventana
   principal).
2. Crea una contraseña maestra de al menos 8 caracteres. No se guarda en disco; si la olvidas y no
   tienes un respaldo cifrado exportado, el contenido cifrado no se puede recuperar.
3. Al inicializar se migran automáticamente las credenciales heredadas de forma no destructiva.
4. Usa **Bloquear** para dejar de exponer secretos en la sesión actual; desbloquea con tu contraseña
   maestra.
5. Exporta respaldos cifrados con una **contraseña de respaldo distinta** desde el panel del almacén
   y guárdalos fuera de la carpeta portable (por ejemplo en un gestor de contraseñas o unidad
   cifrada).
6. El almacén cifra credenciales de proveedores, tokens OAuth de MCP, credenciales de agentes
   locales, token de Copilot, identidad de acceso remoto, secretos de plugins y preferencias
   sensibles explícitas. **No** cifra conversaciones, adjuntos, notas, bases de conocimiento ni toda
   la base SQLite.

## 6. Actualización manual segura (Native Updater implementado pero deshabilitado)

La base del Native Updater está implementada en v0.3.1 pero deshabilitada en distribución
(`CHATSY_APP_UPDATES_ENABLED = false`): no hace comprobaciones automáticas ni autoinstalación y no lee
habilitación, feed ni claves desde variables de entorno. La activación productiva requiere
autorización del propietario, claves Ed25519 de producción, feed público, Authenticode y validación
de campo (ver [PRODUCTION_UPDATER_ACTIVATION_PLAN.md](../chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md)).
El procedimiento manual validado para pasar de una versión portable a otra (por ejemplo
`v0.3.0 → v0.3.1`) es:

1. **Cierra la aplicación por completo** y comprueba en el Administrador de tareas que no quede
   ningún proceso `CHATSY STUDIO.exe` ni procesos hijos.
2. **Crea un punto de rollback:** copia toda la carpeta actual (o al menos `chatsy-data/` completa) a
   otra ubicación segura. Si usas el almacén, exporta además un respaldo cifrado fuera de la carpeta
   portable.
3. **Verifica los hashes del ZIP nuevo** (SHA-256 y SHA-512) contra `SHA256SUMS-<versión>.txt` y
   `SHA512SUMS-<versión>.txt` de la misma fuente. Si no coinciden, detente.
4. **Extrae TODO el ZIP nuevo en una carpeta nueva y vacía** (por ejemplo `CHATSY STUDIO 0.3.1`). No
   lo extraigas encima de la carpeta actual ni ejecutes desde dentro del ZIP.
5. **Conserva `chatsy-data/`:** con la aplicación cerrada, copia tu carpeta `chatsy-data/` existente
   (completa, incluidas `profile`, `home`, `config`, `credentials`, `logs`, `backups`, etc.) junto al
   nuevo `CHATSY STUDIO.exe`.
   - Alternativa equivalente: en tu carpeta actual, reemplaza únicamente los archivos de la
     aplicación por los de la versión nueva **sin borrar, mover ni sobrescribir `chatsy-data/`**. No
     mezcles archivos antiguos de `resources/` con los nuevos.
   - Nunca separes `chatsy-data/` de la carpeta portable, no la edites con la aplicación abierta y
     no la sustituyas por una carpeta vacía.
6. **Abre la versión nueva.** Las migraciones de base de datos (si las hubiera) y el almacén se
   ejecutan automáticamente al arrancar; `vault.json` conserva la misma contraseña maestra y los
   proveedores no requieren reautenticación.
7. **Comprueba:** la aplicación abre en la versión nueva, las conversaciones cargan con su
   contenido, los asistentes importados siguen presentes, el almacén se desbloquea con tu
   contraseña y tus Skills, servidores MCP, bases de conocimiento, ajustes y archivos de usuario
   están presentes.
8. **Si algo falla:** cierra la aplicación y restaura la copia completa previa del paso 2. **No hay
   downgrade soportado** una vez que una versión nueva migró la base SQLite; el rollback depende de
   tu respaldo completo.
9. No hay autoactualización ni instalador; conserva el ZIP nuevo y sus checksums como referencia.
10. **Estado del Native Updater (v0.3.1):** la UI de Acerca de muestra el panel de actualización
    nativa, pero el motor permanece deshabilitado en los artefactos oficiales
    (`CHATSY_APP_UPDATES_ENABLED=false`). Cuando se active en una versión futura autorizada por el
    propietario, usará GitHub Releases público solo por HTTPS, descriptor/manifiestos firmados
    Ed25519, respaldo integral verificado de `chatsy-data` antes del swap, estado anti-replay
    durable y un helper que reautentica el ZIP firmado antes de intercambiar. Detalles:
    [NATIVE_UPDATER_IMPLEMENTATION.md](../chatsy/NATIVE_UPDATER_IMPLEMENTATION.md),
    [RELEASE_V031.md](../chatsy/RELEASE_V031.md) y
    [PRODUCTION_UPDATER_ACTIVATION_PLAN.md](../chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md).

## 7. Mover a otra carpeta, unidad, USB u otra PC

1. Cierra CHATSY STUDIO por completo.
2. Copia la **carpeta completa**, incluida `chatsy-data/`, a la nueva ubicación. No muevas solo el
   ejecutable ni separes `resources/` de `chatsy-data/`.
3. Ejecuta `CHATSY STUDIO.exe` desde la nueva ruta. La detección portable usa `chatsy-portable.json`,
   no una letra de unidad ni una ruta fija.
4. No copies con la aplicación abierta: la base SQLite/WAL puede quedar inconsistente. Si sospechas
   corrupción, restaura la copia anterior o un respaldo de datos.
5. Las referencias a archivos externos que hayas movido fuera de la carpeta portable (proyectos,
   adjuntos externos, workspaces) pueden quedar obsoletas; el perfil, `chatsy-data`, el almacén y los
   binarios integrados se resuelven dentro de la nueva carpeta.
6. La distribución oficial v0.3.1 no usa `%APPDATA%\ChatsyStudio` ni `~/.chatsy-studio` cuando el
   marcador portable está presente.

Las pruebas en USB físico, en una segunda PC Windows y en una VM limpia siguen **pendientes de
validación** (ver [PORTABLE_VALIDATION.md](../chatsy/PORTABLE_VALIDATION.md)).

## 8. Respaldos y recuperación

- **Carpeta completa:** copia `chatsy-data/` (o toda la carpeta) con la aplicación cerrada.
- **Archivos bloqueados al respaldar:** si copiar o respaldar el perfil falla porque otro proceso
  retiene archivos de la carpeta, cierra navegadores, análisis antivirus u otros programas que la
  usen y reintenta (el reporte upstream #28604 tuvo una causa ambiental de archivo bloqueado). Nunca
  asumas que una copia fallida terminó bien; verifica el respaldo antes de depender de él.
- **Credenciales:** exporta respaldos cifrados desde el panel del almacén; se guardan en
  `chatsy-data/credentials/backups/` como `*.chatsy-backup.json`. Cópialos fuera de la carpeta
  portable y recuerda la contraseña de respaldo.
- **Conversaciones/notas:** usa las exportaciones/respaldos locales de la aplicación; el almacén no
  las cifra.
- **Olvidaste la contraseña maestra:** si tienes un respaldo cifrado exportado y recuerdas su
  contraseña de respaldo, puedes restaurarlo (copia el `.chatsy-backup.json` a
  `chatsy-data/credentials/backups/`, desbloquea el almacén y usa **Restaurar**). Sin respaldo, las
  credenciales cifradas no se pueden recuperar; puedes restablecer el almacén y volver a
  autenticarte en tus proveedores. Los datos no sensibles (conversaciones, notas, ajustes no
  sensibles) no dependen de la contraseña maestra.
- **Contraseña incorrecta:** el desbloqueo falla sin modificar `vault.json`.
- **Carpeta de solo lectura o sin espacio:** la aplicación muestra un error y se cierra antes de
  escribir datos personales. Muévela a una ubicación escribible con al menos 64 MiB libres.

## 9. Antivirus / Norton

- No desactives Norton ni crees exclusiones automáticamente.
- La detección `IDP.HELU.PSD11` del antiguo autoextraíble 0.1.2 está documentada en
  [NORTON_DETECTIONS.md](../chatsy/NORTON_DETECTIONS.md). v0.2.x/v0.3.x usan un ZIP con `win-unpacked`
  sin extracción a `%TEMP%`; las ejecuciones controladas v0.2.0/v0.2.1 no registraron bloqueo de
  Norton en el entorno del propietario, pero eso no garantiza otros equipos mientras los artefactos
  sigan sin firma.
- Si Norton u otro antivirus bloquea la ejecución: **detente**, no desactives la protección, no
  crees exclusiones y documenta el caso como `BLOCKED` con captura, ruta y hashes.

## 10. Desinstalación

Cierra la aplicación y elimina la carpeta extraída. No hay entradas de Registro, servicios ni
desinstalador que limpiar. Exporta antes un respaldo si quieres conservar tus datos.

## 11. Limitaciones actuales

- Artefactos Windows x64 **sin firma** (`Authenticode NotSigned`; bloqueador A-02).
- **Native Updater implementado pero deshabilitado** (`CHATSY_APP_UPDATES_ENABLED=false`; sin claves,
  feed ni Authenticode de producción); actualiza manualmente como en la sección 6. No hay
  actualizaciones automáticas.
- **Sin Profile Manager** todavía.
- Validación en vivo con credenciales reales de proveedores, validación en VM/segunda PC y
  validación en USB/SSD físicos: pendientes.
- **Linux x64 no está validado ni soportado todavía** (C-01 pendiente); macOS queda fuera de alcance;
  Android es un proyecto móvil separado pendiente de desarrollo y no se distribuye desde este
  repositorio de escritorio.
- La redacción de logs por campos/patrones es mejor esfuerzo, no DLP; revisa los logs antes de
  compartirlos.
- Los riesgos residuales de seguridad están en [SECURITY.md](../../SECURITY.md) (español: [SECURITY.es.md](../../SECURITY.es.md)).

## Documentos relacionados

- [QUICKSTART.es.md](../../QUICKSTART.es.md)
- [README.md](../../README.md) · [README.es.md](../../README.es.md)
- [PORTABLE_UPDATE_GUIDE.md](../chatsy/PORTABLE_UPDATE_GUIDE.md)
- [PORTABLE_ARCHITECTURE.md](../chatsy/PORTABLE_ARCHITECTURE.md)
- [CREDENTIAL_VAULT.md](../chatsy/CREDENTIAL_VAULT.md)
- [NORTON_DETECTIONS.md](../chatsy/NORTON_DETECTIONS.md)
- [PORTABLE_VALIDATION.md](../chatsy/PORTABLE_VALIDATION.md)
- [RELEASE_V031.md](../chatsy/RELEASE_V031.md) ·
  [RELEASE_V031_PRELIMINARY_NOTES.md](../chatsy/RELEASE_V031_PRELIMINARY_NOTES.md)
- [OFFICIAL_REPOSITORY_LAUNCH.md](../chatsy/OFFICIAL_REPOSITORY_LAUNCH.md) ·
  [PRODUCTION_UPDATER_ACTIVATION_PLAN.md](../chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md)
- [LEEME.txt](../chatsy/portable/LEEME.txt) · [README-PORTABLE.txt](../chatsy/portable/README-PORTABLE.txt)
