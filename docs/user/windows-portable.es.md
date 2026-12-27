# CHATSY STUDIO — Guía portable Windows x64

**Estado:** candidato consolidado v0.2.2 (commit `c56b5f6bf9`; no es una release pública).
Los artefactos Windows x64 están actualmente **sin firma (Authenticode `NotSigned`)**. Verifica los
hashes antes de ejecutarlos. Evidencia local v0.2.2: 3 arranques, 99/99 aserciones; la actualización
0.2.1 → 0.2.2 conservó 271 archivos de `chatsy-data` idénticos byte a byte; artefactos históricos
intactos (1,401 archivos / 1,400 hashes internos). Validación en vivo de proveedores, VM/segunda PC y
SSD/USB físicos: pendientes.

Guía en español de México. English version: [windows-portable.md](windows-portable.md).
Inicio rápido: [QUICKSTART.es.md](../../QUICKSTART.es.md). Referencia de actualización segura, respaldo y
recuperación: [docs/chatsy/PORTABLE_UPDATE_GUIDE.md](../chatsy/PORTABLE_UPDATE_GUIDE.md). Las
mismas notas se incluyen dentro del ZIP portable como `LEEME.txt` y `README-PORTABLE.txt`
([fuente](../chatsy/portable/LEEME.txt)).

## 1. Requisitos y archivos oficiales

- Windows 10/11 x64.
- Una carpeta local escribible o unidad USB con al menos **64 MiB** libres. No se requiere
  administrador, instalación ni escrituras en el Registro de Windows.
- Archivos oficiales para la versión `<versión>` (candidato consolidado actual: `0.2.2`):
  - `CHATSY-STUDIO-<versión>-win-x64-portable.zip`
  - `SHA256SUMS-<versión>.txt`
  - `SHA512SUMS-<versión>.txt`
- Obtén los tres archivos de la **misma fuente oficial de distribución**. Nunca ejecutes un ZIP de
  un tercero.
- Registro verificado del ZIP v0.2.2: 449,380,456 bytes; SHA-256
  `dd16b8c0f1f871f6d609b65cdc04f8e46b526c94c588a7a6d663cc48aea0b1dc`; SHA-512
  `38f312f67a8e7b2575415db0cac4e72df0d0ff607be83157b770b99b800342c91ac97c7ebca0b2a50f3f9287fe17da6625f687f37d1592483f26d06319f69aa2`.
  Los archivos de checksums publicados con la release siguen siendo la referencia autoritativa.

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
| `chatsy-data/credentials/` | Almacén cifrado (`vault.json`, `vault-settings.json`) y `backups/` cifrados |
| `chatsy-data/logs/` | Registros locales (pueden contener rutas o metadatos; el enmascarado de credenciales en texto libre R-01 está pendiente — revísalos antes de compartir) |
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
2. Crea una contraseña maestra de al menos 8 caracteres. No se guarda en disco. Durante la
   creación puedes generar una **Recovery Key** de 256 bits; si la olvidas y no tienes Recovery Key
   ni un respaldo cifrado exportado, el contenido cifrado no se puede recuperar.
3. Al inicializar se migran automáticamente las credenciales heredadas de forma no destructiva.
   Los almacenes existentes de formato v1 se migran a v2 tras un desbloqueo válido; la migración
   no habilita recuperación retroactiva si nunca se configuró una Recovery Key.
4. Generar o regenerar una Recovery Key exige confirmar la contraseña maestra actual. Se muestra
   una sola vez; cópiala o expórtala mediante una acción explícita y guárdala fuera del almacén y
   preferentemente fuera de la unidad portable. Regenerarla invalida la Recovery Key anterior.
5. Si olvidas la contraseña maestra, usa **¿Olvidaste tu contraseña?** en el almacén bloqueado:
   ingresa la Recovery Key y una nueva contraseña maestra. Tus credenciales se conservan sin
   eliminar, mover ni recrear `vault.json`.
6. El bloqueo automático es configurable por inactividad (5, 15, 30 o 60 minutos; nunca; valor
   predeterminado 15). **Bloquear ahora** sigue disponible. El bloqueo borra la clave de datos de
   la memoria del proceso principal y bloquea las operaciones que requieren el almacén.
7. Exporta respaldos cifrados con una **contraseña de respaldo distinta** desde el panel del almacén
   y guárdalos fuera de la carpeta portable (por ejemplo en un gestor de contraseñas o unidad
   cifrada).
8. El almacén cifra credenciales de proveedores, tokens OAuth de MCP, credenciales de agentes
   locales, token de Copilot, identidad de acceso remoto, secretos de plugins y preferencias
   sensibles explícitas. **No** cifra conversaciones, adjuntos, notas, bases de conocimiento ni toda
   la base SQLite.

## 6. Actualización manual segura (sin actualizaciones automáticas)

Las actualizaciones automáticas están deshabilitadas (`CHATSY_APP_UPDATES_ENABLED = false`; aún no
existe Native Updater). El procedimiento validado para pasar de una versión portable a otra (por
ejemplo v0.2.1 → v0.2.2) es:

1. **Cierra la aplicación por completo** y comprueba en el Administrador de tareas que no quede
   ningún proceso `CHATSY STUDIO.exe` ni procesos hijos.
2. **Crea un punto de rollback:** copia toda la carpeta actual (o al menos `chatsy-data/` completa) a
   otra ubicación segura. Si usas el almacén, exporta además un respaldo cifrado fuera de la carpeta
   portable. Si vas a desbloquear un `vault.json` v1 con una versión nueva, conserva esa copia
   previa de `chatsy-data/credentials/` para poder volver a una versión anterior.
3. **Verifica los hashes del ZIP nuevo** (SHA-256 y SHA-512) contra `SHA256SUMS-<versión>.txt` y
   `SHA512SUMS-<versión>.txt` de la misma fuente. Si no coinciden, detente.
4. **Extrae TODO el ZIP nuevo en una carpeta nueva y vacía** (por ejemplo `CHATSY STUDIO 0.2.2`). No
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
   proveedores no requieren reautenticación. Al desbloquear un `vault.json` v1 se migra de forma
   atómica al formato v2; desde ese momento una versión anterior a CS-FIX-002 no puede leerlo y el
   rollback exige restaurar la copia completa previa de `chatsy-data/` (incluido `credentials/`).
7. **Comprueba:** la aplicación abre en la versión nueva, las conversaciones cargan con su
   contenido, los asistentes importados siguen presentes, el almacén se desbloquea con tu
   contraseña y tus Skills, servidores MCP, bases de conocimiento, ajustes y archivos de usuario
   están presentes.
8. **Si algo falla:** cierra la aplicación y restaura la copia completa previa del paso 2. **No hay
   downgrade soportado** una vez que una versión nueva migró la base SQLite o el almacén a v2; el
   rollback depende de tu respaldo completo.
9. No hay autoactualización ni instalador; conserva el ZIP nuevo y sus checksums como referencia.

## 7. Mover a otra carpeta, unidad, USB u otra PC

1. Cierra CHATSY STUDIO por completo.
2. Copia la **carpeta completa**, incluida `chatsy-data/`, a la nueva ubicación. No muevas solo el
   ejecutable ni separes `resources/` de `chatsy-data/`.
3. Ejecuta `CHATSY STUDIO.exe` desde la nueva ruta. La detección portable usa `chatsy-portable.json`,
   no una letra de unidad ni una ruta fija.
4. No copies con la aplicación abierta: la base SQLite/WAL puede quedar inconsistente. Si sospechas
   corrupción, restaura la copia anterior o un respaldo de datos.
5. Las referencias a archivos externos que hayas movido fuera de la carpeta portable (proyectos,
   adjuntos externos, workspaces) pueden quedar obsoletas; el perfil, `chatsy-data`, el almacén, su
   configuración de bloqueo automático y los binarios integrados se resuelven dentro de la nueva
   carpeta.
6. La Recovery Key no depende de la ruta ni del equipo: funciona tras mover la carpeta portable a
   otra ruta, unidad o PC. La opción **Recordar contraseña en este equipo** sí usa el llavero del
   sistema operativo (DPAPI) y no se transfiere de equipo.
7. La distribución oficial v0.2.2 no usa `%APPDATA%\ChatsyStudio` ni `~/.chatsy-studio` cuando el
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
- **Olvidaste la contraseña maestra:** desde el almacén bloqueado usa **¿Olvidaste tu contraseña?**
  e ingresa la Recovery Key configurada junto con una nueva contraseña maestra. La recuperación
  conserva las credenciales y no requiere eliminar, mover ni recrear `vault.json`. La Recovery Key
  debe haberse generado antes del olvido; no hay recuperación retroactiva para almacenes existentes
  que nunca configuraron una. Si tienes un respaldo cifrado exportado y recuerdas su contraseña de
  respaldo, también puedes restaurarlo desde el panel tras desbloquear o inicializar un almacén
  (copiando el `.chatsy-backup.json` a `chatsy-data/credentials/backups/` si hace falta). Sin
  Recovery Key ni respaldo, las credenciales cifradas no se pueden recuperar; los datos no sensibles
  (conversaciones, notas, ajustes no sensibles) no dependen de la contraseña maestra.
- **Recovery Key perdida o expuesta:** si aún puedes desbloquear el almacén, genera una nueva desde
  el panel confirmando la contraseña maestra actual; la clave anterior deja de funcionar. Si la
  pierdes y olvidas la contraseña, no habrá forma de recuperar el almacén.
- **Contraseña incorrecta:** el desbloqueo falla sin modificar `vault.json`.
- **Carpeta de solo lectura o sin espacio:** la aplicación muestra un error y se cierra antes de
  escribir datos personales. Muévela a una ubicación escribible con al menos 64 MiB libres.

## 9. Antivirus / Norton

- No desactives Norton ni crees exclusiones automáticamente.
- La detección `IDP.HELU.PSD11` del antiguo autoextraíble 0.1.2 está documentada en
  [NORTON_DETECTIONS.md](../chatsy/NORTON_DETECTIONS.md). v0.2.x usa un ZIP con `win-unpacked` sin
  extracción a `%TEMP%`; las ejecuciones controladas v0.2.0/v0.2.1 no registraron bloqueo de Norton
  en el entorno del propietario, pero eso no garantiza otros equipos mientras los artefactos sigan
  sin firma.
- Si Norton u otro antivirus bloquea la ejecución: **detente**, no desactives la protección, no
  crees exclusiones y documenta el caso como `BLOCKED` con captura, ruta y hashes.

## 10. Desinstalación

Cierra la aplicación y elimina la carpeta extraída. No hay entradas de Registro, servicios ni
desinstalador que limpiar. Exporta antes un respaldo si quieres conservar tus datos.

## 11. Limitaciones actuales

- Artefactos Windows x64 **sin firma** (`Authenticode NotSigned`; bloqueador A-02).
- **Sin actualizaciones automáticas / sin Native Updater**; actualiza manualmente como en la
  sección 6. El contrato técnico está en `docs/chatsy/NATIVE_UPDATER_SPEC.md`, pero la implementación está pendiente (MISIÓN 014).
- **Sin Profile Manager** todavía.
- **TOTP/2FAS no implementado:** se difirió por no existir una solución offline, portable y sencilla
  que no debilite el cifrado; no bloquea el release ni sustituye a la Recovery Key.
- **Recuperación no retroactiva:** un almacén existente sin Recovery Key configurada no puede
  recuperarse si se olvida su contraseña; desbloquéalo primero con la contraseña para generar una.
- **Formato de almacén v2:** versiones anteriores a CS-FIX-002 no leen `vault.json` v2; para volver
  atrás se requiere la copia completa previa de `chatsy-data/`.
- Validación en vivo con credenciales reales de proveedores, validación en VM/segunda PC y
  validación en USB/SSD físicos: pendientes.
- **Linux x64 no está validado ni soportado todavía**; macOS y móvil quedan fuera de alcance.
- Los riesgos residuales de seguridad están en [SECURITY.md](../../SECURITY.md) (español: [SECURITY.es.md](../../SECURITY.es.md)).
- Enmascarado de credenciales en texto libre dentro de logs (R-01): pendiente de decisión del propietario; revisa los logs antes de compartir.

## Documentos relacionados

- [QUICKSTART.md](../../QUICKSTART.md)
- [README.md](../../README.md) · [README.es.md](../../README.es.md)
- [PORTABLE_UPDATE_GUIDE.md](../chatsy/PORTABLE_UPDATE_GUIDE.md)
- [PORTABLE_ARCHITECTURE.md](../chatsy/PORTABLE_ARCHITECTURE.md)
- [CREDENTIAL_VAULT.md](../chatsy/CREDENTIAL_VAULT.md)
- [NORTON_DETECTIONS.md](../chatsy/NORTON_DETECTIONS.md)
- [PORTABLE_VALIDATION.md](../chatsy/PORTABLE_VALIDATION.md)
- [LEEME.txt](../chatsy/portable/LEEME.txt) · [README-PORTABLE.txt](../chatsy/portable/README-PORTABLE.txt)
