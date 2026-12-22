# CHATSY STUDIO — Inicio rápido

**Estado: candidato consolidado v0.2.2 — todavía no es una publicación pública.** Esta guía cubre la
distribución portable Windows x64. Linux x64 **todavía no es compatible** (validación C-01
pendiente). macOS y móvil están fuera del alcance.

## Windows x64 (ZIP portable)

### 1. Obtén los archivos oficiales

Usa el canal oficial de distribución de CHATSY STUDIO designado por el propietario. Para esta línea
de versión (`0.2.2`), la distribución Windows x64 consiste en:

- `CHATSY-STUDIO-0.2.2-win-x64-portable.zip` — **449,380,456 bytes**
- `SHA256SUMS-0.2.2.txt` — checksum SHA-256 externo
- `SHA512SUMS-0.2.2.txt` — checksum SHA-512 externo

Hashes verificados del ZIP (también registrados en
[docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md)):

- SHA-256: `dd16b8b1cca93fecffec68f060dcd14b99f9894a1d1ca719bdde6d18e57c4eb0`
- SHA-512: `38f312f67a8e7b2575415db0cac4e72df0d0ff607be83157b770b99b800342c91ac97c7ebca0b2a50f3f9287fe17da6625f687f37d1592483f26d06319f69aa2`

No uses un ZIP de terceros. Los artefactos históricos de v0.1.2, v0.2.0 y v0.2.1/0.2.2 se conservan
intactos en la carpeta de desarrollo `dist/` (1,401 archivos / 1,400 hashes internos verificados) y
no se mezclan con una nueva entrega.

### 2. Verifica SHA-256 y SHA-512 antes de ejecutar

En PowerShell, desde la carpeta que contiene los archivos descargados:

```powershell
Get-FileHash .\CHATSY-STUDIO-0.2.2-win-x64-portable.zip -Algorithm SHA256
Get-FileHash .\CHATSY-STUDIO-0.2.2-win-x64-portable.zip -Algorithm SHA512
```

Ambos valores deben coincidir con las líneas correspondientes de `SHA256SUMS-0.2.2.txt` y
`SHA512SUMS-0.2.2.txt` **de la misma fuente**. Si un valor no coincide, detente y no extraigas ni
ejecutes el archivo.

La carpeta extraída contiene `SHA256SUMS.txt` con 1,400 entradas internas. Verificación opcional de
integridad dentro de la carpeta extraída:

```powershell
Get-Content .\SHA256SUMS.txt | ForEach-Object {
  $hash, $path = $_ -split '  ', 2
  if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $hash.ToUpper()) {
    Write-Error "Checksum mismatch: $path"
  }
}
```

### 3. Extrae y ejecuta

1. Extrae **todo** el ZIP en una carpeta local escribible o unidad USB (por ejemplo
   `C:\Apps\CHATSY STUDIO`). Usa una carpeta local con al menos **64 MiB** libres. No ejecutes la app
   desde dentro del ZIP ni en una carpeta de solo lectura.
2. Ejecuta `CHATSY STUDIO.exe`.
3. No se usa instalación, permisos de administrador, entradas del Registro de Windows ni
   actualizaciones automáticas. En el primer arranque la app crea `chatsy-data/` junto al ejecutable.

### 4. Qué se almacena en `chatsy-data/`

Todos los datos persistentes permanecen dentro de la carpeta portable:

| Carpeta | Contenido |
|---|---|
| `profile/` | Perfil, base SQLite, notas, agentes, skills, mini apps, caché |
| `home/` | `CHERRY_HOME` portable (configuración de herramientas y repositorios) |
| `config/` | Configuración de arranque, MCP, Copilot y otros ajustes |
| `credentials/` | Almacén cifrado (`vault.json`) y `backups/` cifrados |
| `logs/` | Logs locales (pueden contener rutas o metadatos; el enmascarado de credenciales en texto libre está pendiente R-01; revisa antes de compartir) |
| `temp/` | Archivos temporales de la aplicación |
| `backups/` | Respaldos locales creados por el usuario |
| `crashDumps/` | Volcados de fallos locales (nunca se suben automáticamente) |

Nunca copies, muevas ni edites `chatsy-data/` mientras CHATSY STUDIO está abierto. Trata toda la
carpeta como información sensible: las conversaciones, adjuntos, notas y la base SQLite **no** están
cifradas por el almacén de credenciales.

### 5. Almacén de credenciales (contraseña maestra)

- En el primer uso del almacén, crea una contraseña maestra de al menos 8 caracteres. La contraseña
  nunca se guarda en disco; si la olvidas y no tienes un respaldo cifrado exportado, las credenciales
  cifradas no se pueden recuperar.
- El almacén usa AES-256-GCM con derivación scrypt (`N=32768, r=8, p=1`). Protege credenciales de
  proveedores, tokens OAuth de MCP, credenciales de agentes locales, token de Copilot, identidad de
  acceso remoto, secretos de plugins y preferencias sensibles explícitas.
- **No** cifra conversaciones, mensajes, adjuntos, notas, contenido de bases de conocimiento ni la
  base SQLite completa.
- Puedes bloquear el almacén manualmente en **Configuración → General**. Exporta respaldos cifrados
  con su propia contraseña y guárdalos fuera de la carpeta portable.
- Consulta [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md) para el alcance
  completo y las reglas de recuperación.

### 6. Actualización segura (manual; sin autoactualización)

Las actualizaciones automáticas están desactivadas. La evidencia consolidada v0.2.2 verificó una
actualización real de v0.2.1 a v0.2.2 conservando **271 archivos de `chatsy-data` idénticos byte a
byte** (99/99 aserciones en total, 3 arranques). Para actualizar a una versión más nueva conservando
tus datos:

1. Cierra CHATSY STUDIO por completo y confirma que no quede ningún proceso `CHATSY STUDIO.exe`.
2. Haz una copia de reversión de toda la carpeta portable (o al menos de `chatsy-data/`). Si otro
   programa mantiene abiertos archivos de la carpeta de datos (por ejemplo un navegador o antivirus),
   ciérralo primero para que la copia completa termine. Si usas el almacén, exporta además un respaldo
   cifrado a un lugar seguro.
3. Verifica SHA-256 y SHA-512 del ZIP nuevo contra `SHA256SUMS-<versión>.txt` y
   `SHA512SUMS-<versión>.txt` nuevos.
4. Extrae **todo el ZIP nuevo en una carpeta nueva y vacía** — no lo extraigas sobre la carpeta
   actual ni lo ejecutes desde dentro del ZIP.
5. Con la app cerrada, copia tu carpeta `chatsy-data/` existente junto al nuevo `CHATSY STUDIO.exe`.
   Alternativamente, reemplaza solo los archivos de aplicación en tu carpeta actual manteniendo
   `chatsy-data/` intacto; no mezcles `resources/` viejos con archivos nuevos.
6. Inicia la nueva versión. Las conversaciones, asistentes importados, credenciales/almacén (misma
   contraseña maestra), Skills, servidores MCP, bases de conocimiento, ajustes y archivos de usuario
   se conservan. Verifica que la app abra, que las conversaciones carguen y que el almacén se
   desbloquee.
7. Si algo falla, restaura la copia completa anterior. **La degradación (downgrade) no está
   soportada** después de que una versión nueva migra la base SQLite; la reversión depende de tu
   respaldo completo.

Pasos completos: [docs/user/windows-portable.es.md](docs/user/windows-portable.es.md) (español),
[docs/user/windows-portable.md](docs/user/windows-portable.md) (English), y
[docs/chatsy/PORTABLE_UPDATE_GUIDE.md](docs/chatsy/PORTABLE_UPDATE_GUIDE.md).

### 7. Mover, respaldar y desinstalar

- **Mover a otra carpeta, unidad, USB o PC:** cierra la app, copia la **carpeta completa** incluida
  `chatsy-data/` y abre `CHATSY STUDIO.exe` desde la nueva ubicación. La detección portable usa
  `chatsy-portable.json`, no una letra de unidad fija.
- **Respaldar:** copia `chatsy-data/` (o toda la carpeta) con la app cerrada. Exporta por separado
  los respaldos cifrados del almacén con su propia contraseña. Los respaldos locales no se cifran por
  defecto.
- **Desinstalar:** cierra la app y elimina la carpeta extraída. No hay entradas de Registro, servicios
  ni desinstalador que limpiar. Exporta primero un respaldo si quieres conservar tus datos.

### 8. Antivirus / Norton

Los artefactos Windows están actualmente sin firma (`Authenticode NotSigned`, A-02 abierto). La
detección antigua `IDP.HELU.PSD11` en el SFX portable 0.1.2 está documentada en
[docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md). **No desactives Norton ni
crees exclusiones automáticamente.** Si Norton bloquea el ZIP o el ejecutable, detente, mantén la
protección activa y reporta el caso como `BLOCKED` con el hash del artefacto y los detalles.

### 9. Limitaciones actuales y validaciones pendientes

- Artefactos sin firma (la firma Authenticode `A-02` está pendiente).
- La validación en vivo con credenciales reales de proveedores, la confirmación de identidad
  OpenRouter, la generación real de imágenes de SiliconFlow, la validación en VM limpia/segunda PC y
  en USB/SSD físico siguen pendientes.
- Sin actualizaciones automáticas ni Native Updater todavía (especificación preparada para MISIÓN 014).
- Sin Profile Manager todavía.
- Linux x64 aún no tiene soporte validado (C-01 pendiente).
- Los logs de archivo redactan nombres de claves sensibles, pero el endurecimiento del enmascarado de
  credenciales en texto libre (R-01) está pendiente; revisa los logs antes de compartirlos.

## Linux x64 (planificado; validación pendiente)

**Linux x64 todavía no es compatible.** El repositorio declara objetivos AppImage, deb y rpm;
TAR.GZ está planificado y la validación real en hardware Ubuntu x64 (C-01) está pendiente. No se han
validado ni publicado artefactos Linux oficiales.

Si eres constructor o validador, consulta [docs/user/linux.es.md](docs/user/linux.es.md) para el
procedimiento completo y requisitos:
[docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md](docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md). No anuncies
soporte Linux, no publiques paquetes ni declares validación hasta completar la evidencia documentada.

## Mapa de documentación

- [README.es.md](README.es.md) · [README.md](README.md) · [QUICKSTART.md](QUICKSTART.md)
- [FEATURES.md](FEATURES.md) — matriz de funciones y estado
- [PROVIDERS.md](PROVIDERS.md) — proveedores verificados
- [ROADMAP.md](ROADMAP.md) — alcance congelado v1.0.0 y backlog
- [SECURITY.es.md](SECURITY.es.md) · [SECURITY.md](SECURITY.md) — reporte de vulnerabilidades y límites
- [docs/user/windows-portable.es.md](docs/user/windows-portable.es.md) /
  [docs/user/windows-portable.md](docs/user/windows-portable.md)
- [docs/user/linux.es.md](docs/user/linux.es.md) / [docs/user/linux.md](docs/user/linux.md)
- [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) — canales, integridad y política de publicación
