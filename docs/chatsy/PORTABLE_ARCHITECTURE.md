# CHATSY STUDIO v0.3.1 — Arquitectura portable (`ALWAYS PORTABLE`)

> Estado: arquitectura introducida en v0.2.0, vigente en v0.2.1, v0.2.2, v0.2.3, v0.2.4, v0.3.0 y v0.3.1, y empaquetada
> como ZIP portable Windows x64. La validación en USB físico, otra PC Windows y Linux x64
> sigue pendiente; ver `PORTABLE_VALIDATION.md`.

## 1. Objetivo y contrato de distribución

- La distribución oficial de Windows x64 es un único ZIP portable autocontenido:
  `CHATSY-STUDIO-0.3.1-win-x64-portable.zip`.
- No se genera instalador NSIS ni autoextraíble (SFX) de 7z/NSIS. El ZIP contiene
  directamente el árbol `win-unpacked` de Electron más el marcador portable y la
  documentación.
- El ejecutable se lanza desde la carpeta extraída; no se extrae a `%TEMP%` ni se
  ejecuta desde un directorio temporal.
- No se escribe en el Registro de Windows, no se registran protocolos ni accesos
  directos, no se requieren permisos de administrador y no hay actualizaciones
  automáticas (`CHATSY_APP_UPDATES_ENABLED = false`).
- Los artefactos históricos v0.1.2, v0.2.0, v0.2.1, v0.2.2 y v0.2.3 de `dist/` no se sobrescriben al
  empaquetar: el build v0.3.1 usa `.portable-build/` como salida intermedia y solo agrega el
  ZIP y sus checksums versionados a `dist/`.

## 2. Detección del modo portable

La detección vive en `src/main/core/paths/constants.ts` (preboot temprano, sin
dependencias de negocio) y se resuelve en este orden cuando `app.isPackaged` es true:

1. `CHATSY_PORTABLE_ROOT`: ruta absoluta distinta de la raíz del volumen que contenga
   `chatsy-portable.json` válido. Si la variable está definida pero es inválida o falta
   el marcador, el arranque falla con error explícito (no cae silenciosamente a otro
   modo). Es también el mecanismo previsto para pruebas con raíz aislada.
2. Marcador `chatsy-portable.json` junto al ejecutable (`app.getPath('exe')`): es el
   caso normal del ZIP extraído.
3. `PORTABLE_EXECUTABLE_DIR` heredado de electron-builder 0.1.x: solo se acepta si
   contiene un marcador portable válido; nunca activa el modo portable por sí solo.

Contenido exacto del marcador:

```json
{
  "format": 1,
  "product": "CHATSY STUDIO",
  "distribution": "portable-zip"
}
```

En builds de desarrollo (`app.isPackaged === false`) no se activa el layout portable;
se conserva `CS_DEV_PROFILE_ROOT`/perfil de desarrollo.

## 3. Layout de la carpeta portable

```
CHATSY-STUDIO-0.3.1-win-x64-portable/
├─ CHATSY STUDIO.exe
├─ chatsy-portable.json
├─ LEEME.txt
├─ README-PORTABLE.txt
├─ LICENSE
├─ THIRD_PARTY_NOTICES.md
├─ LICENSE.electron.txt
├─ LICENSES.chromium.html
├─ SHA256SUMS.txt                 # hashes SHA-256 de todo el árbol extraído
├─ docs/                          # guía portable, arquitectura, vault, seguridad, Norton, identidad
├─ locales/
├─ resources/
│  ├─ app.asar
│  ├─ app.asar.unpacked/          # binarios nativos, binarios win32-x64, git portable, pi-acp, licencias...
│  └─ ...
└─ chatsy-data/                   # se crea en el primer arranque; nunca se incluye en el ZIP
   ├─ profile/                    # Electron userData y sessionData
   ├─ home/                       # CHERRY_HOME portable
   ├─ config/                     # boot-config.json, MCP, Copilot, configuración portable
   ├─ credentials/
   │  ├─ vault.json               # almacén cifrado (DEK envuelta)
   │  └─ backups/                 # respaldos cifrados .chatsy-backup.json
   ├─ logs/                       # logs locales de la aplicación
   ├─ temp/                       # app.temp (Electron temp)
   ├─ backups/                    # backups locales del usuario
   ├─ crashDumps/                 # volcados locales de fallos
   └─ updates/                    # creado solo por el Native Updater (deshabilitado por defecto)
      ├─ staging/<tx>/            # descarga + árbol extraído aislado
      ├─ rollback/<tx>/           # árbol anterior recuperable hasta el commit
      ├─ health/<tx>.json         # marcador de arranque saludable
      ├─ helper/                  # copia fuera del árbol de app (ejecutable + script)
      └─ transaction.json         # journal atómico con rutas relativas
```

`buildPortableLayout(root)` en `constants.ts` define las rutas y las expone mediante
`pathRegistry`:

| Ruta lógica (`pathRegistry`) | Portable | No portable (instalado/dev) |
|---|---|---|
| `app.userdata` / `app.session` | `chatsy-data/profile` | `%APPDATA%\ChatsyStudio` (o dev) |
| `cherry.home` | `chatsy-data/home` | `~/.chatsy-studio` |
| `cherry.config` | `chatsy-data/config` | `<CHERRY_HOME>/config` |
| `app.database.file` | `chatsy-data/profile/Data/cherrystudio.sqlite` | `<userData>/Data/cherrystudio.sqlite` |
| `app.logs` | `chatsy-data/logs` | `<userData>/logs` |
| `app.temp` | `chatsy-data/temp/app` | `%TEMP%\CherryStudio` |
| `app.crash_dumps` | `chatsy-data/crashDumps` | `%APPDATA%\ChatsyStudio\Crashpad` (Electron) |
| `feature.credentials.vault_file` | `chatsy-data/credentials/vault.json` | `<userData>/Credentials/vault.json` |
| `feature.credentials.backup_dir` | `chatsy-data/credentials/backups` | `<userData>/Credentials/backups` |
| `feature.credentials.trusted_device_dir` | `%APPDATA%\ChatsyStudio\trusted-devices` (fuera del perfil portable) | `<appData>/ChatsyStudio/trusted-devices` |
| `feature.backup.portable_dir` | `chatsy-data/backups` | `<userData>/Backups` |

`BOOT_CONFIG_PATH` apunta a `chatsy-data/config/boot-config.json` en modo portable.

**Excepción local explícita (MISIÓN 020 / 020-B):** en modo portable, solo la opción
explícita de Trusted Device («Recordar en este equipo») usa almacenamiento protegido
del sistema operativo en el anfitrión, fuera de `chatsy-data/`. No forma parte del
perfil portable, no se copia al mover la carpeta ni se sincroniza en la nube. Las
modalidades `always_ask`/`session` no crean persistencia en el anfitrión. El **modo
portable estricto** es una bandera persistida (`trust.strictMode=true`) que deshabilita
las modalidades persistentes, impide el auto-desbloqueo sin escribir en el anfitrión y
elimina las autorizaciones locales y el directorio vacío; resolver la ruta no lo crea
automáticamente. Se activa con «Restaurar modo estricto» y solo se desactiva mediante
una acción explícita. Detalle en `TRUSTED_DEVICE_ARCHITECTURE.md` y
`TRUSTED_DEVICE_SECURITY.md`.

## 4. Secuencia de arranque y validación de almacenamiento

1. `main.ts` llama a `assertPortableStorageReady()` antes de abrir servicios o bases de
   datos (`src/main/core/preboot/portableStorage.ts`).
2. Se crean los directorios del layout (`profile`, `home`, `config`, `credentials`,
   `credentials/backups`, `logs`, `temp`, `backups`, `crashDumps`).
3. Se comprueba que cada directorio sea legible/escribible y se realiza una prueba real
   de escritura/borrado en `chatsy-data/temp`.
4. Si `fs.statfsSync` está disponible, se exige al menos `64 MiB` libres en
   `chatsy-data`; si el sistema no ofrece la estadística, los chequeos de directorio y
   escritura siguen siendo obligatorios.
5. Ante fallo se muestra un diálogo de error (`showPortableStorageFatalError`) y el
   proceso sale antes de modificar datos personales.
6. `resolveUserDataLocation()` y `userDataLocation.ts` fijan `userData`, `sessionData`,
   `temp` y `crashDumps` a las rutas portables; `userDataRelocation` queda deshabilitado
   en modo portable (`portable_mode`), de modo que ningún puntero de reubicación pueda
   sacar el perfil de la carpeta portable.
7. `DbService` realiza una copia/checkpoint consistente antes de migraciones y hace
   checkpoint WAL al cerrar, para que copiar la carpeta con la app cerrada no pierda
   transacciones recientes.

## 5. Binarios y funcionamiento offline

- Los binarios integrados (Bun, mise, uv, ripgrep, MinGit para Windows, helpers nativos,
  etc.) se empaquetan en `resources/app.asar.unpacked/resources/binaries/win32-x64/`.
- En modo portable `cherry.bin` apunta directamente a ese directorio empaquetado y
  `BinaryManager.extractBundledBinaries()` omite copiarlos a `~/.chatsy-studio/bin` o a
  `chatsy-data/home/bin`. Esto evita cientos de MB duplicados y mantiene la carpeta
  autocontenida.
- `CHATSY_AUTO_RUNTIME_PROVISIONING_ENABLED = false`: PowerShell/Claude Code y otros
  runtimes opcionales no se descargan automáticamente. Las funciones que requieran un
  runtime no incluido deben instalarse por acción explícita del usuario.
- El núcleo (arranque, onboarding, perfil, conversaciones con proveedores locales o
  configurados, ajustes, vault) funciona sin conexión.
- Los catálogos remotos de Extensiones/Marketplace están desactivados por defecto; ver
  `SECURITY.md` y `CREDENTIAL_VAULT.md` para el alcance exacto de red.

## 6. Persistencia, copia y movimiento

- Todo dato persistente generado por la aplicación queda bajo `chatsy-data/`.
- La base SQLite principal (`profile/Data/cherrystudio.sqlite`) y sus adjuntos/notas
  **no están cifrados** por el vault; el vault cifra únicamente las credenciales y
  preferencias sensibles descritas en `CREDENTIAL_VAULT.md`.
- Para mover la carpeta: cerrar la aplicación, copiar toda la carpeta portable y abrirla
  en el destino. Las rutas absolutas históricas de proyectos/adjuntos externos o
  workspaces pueden quedar obsoletas si el usuario movió archivos fuera de la carpeta;
  el perfil y la configuración portable se resuelven dinámicamente dentro de la nueva
  ubicación.
- El ZIP no incluye `chatsy-data`; el marcador y la documentación se agregan en el
  staging de `scripts/chatsy/build-portable-zip.mjs`.

## 7. Construcción y verificación

```powershell
$env:PATH = "$env:APPDATA\fnm\node-versions\v26.15.0\installation;$env:PATH"
pnpm build
node scripts/chatsy/build-portable-zip.mjs
pnpm chatsy:artifacts:check
```

`build-portable-zip.mjs`:

1. Limpia `.portable-build/` y ejecuta electron-builder con
   `--win --x64 --dir --publish never --config.directories.output=.portable-build`.
2. Verifica que existan `CHATSY STUDIO.exe`, `resources/app.asar`,
   `LICENSE.electron.txt` y `LICENSES.chromium.html`, y que no se haya incluido
   `chatsy-data`, `app-update.yml`, `resources/cherry-studio` ni
   `resources/release-history.json`.
3. Copia marcador, `LEEME.txt`, `README-PORTABLE.txt`, `LICENSE`,
   `THIRD_PARTY_NOTICES.md` y documentación seleccionada a `.portable-build/win-unpacked/`.
4. Genera `SHA256SUMS.txt` interno para todos los archivos del árbol.
5. Ejecuta `scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`
   **antes** de escribir en `dist/`; valida la versión dinámica de `package.json`
   (`0.3.1` en este candidato), marcadores prohibidos, ausencia de recursos heredados,
   licencias de Electron/Chromium/dependencias y la integridad de `SHA256SUMS.txt`.
6. Crea `dist/CHATSY-STUDIO-0.3.1-win-x64-portable.zip` (raíz del ZIP = contenido de
   `win-unpacked`), `dist/SHA256SUMS-0.3.1.txt` y `dist/SHA512SUMS-0.3.1.txt` calculando
   ambos hashes en streaming, sin tocar los artefactos históricos v0.1.2..v0.3.0.
   Si falla la creación del ZIP/checksums, elimina solo las salidas parciales de 0.3.1.

## 8. Actualización y conservación de `chatsy-data`

Para actualizar (por ejemplo 0.3.0 → 0.3.1) se cierra la app, se verifica y extrae el ZIP
nuevo en una carpeta nueva y se copia `chatsy-data/` existente junto al nuevo ejecutable
—o se reemplazan solo los archivos de la aplicación manteniendo `chatsy-data/`— antes de
arrancar. El procedimiento completo, con rollback y comprobaciones, está en
`PORTABLE_UPDATE_GUIDE.md`; v0.3.1 conserva conversaciones, asistentes importados,
credenciales/vault, Skills, MCP, bases de conocimiento, ajustes y archivos de usuario sin
cambiar el layout portable ni el formato del vault.

### Actualizador nativo (v0.3.1)

v0.3.0 incorporó el Native Updater en `src/main/updater/` y un helper transaccional copiado a
`chatsy-data/updates/helper/` antes de reemplazar el árbol; v0.3.1 corrige los cuatro BLOCKER de
DIESEL sin activar el servicio (`CHATSY_APP_UPDATES_ENABLED=false`). En distribución no se activa
la UI operativa, no hay comprobaciones automáticas ni mecanismos de prueba por variables de
entorno; la actualización sigue siendo manual. El motor verifica descriptor/manifiesto firmados
con Ed25519, tamaño/SHA-256/SHA-512/Authenticode, extrae en staging aislado con validación de
rutas/symlinks y reautentica el paquete antes de instalar. Antes de cualquier swap crea un
respaldo integral y verificado de `chatsy-data` (salvo `updates/`, `backups/`, `recovery/`,
`temp/` y `crashDumps/`, incluyendo archivos/directorios desconocidos, modos, mtimes y SQLite
WAL/SHM) y confirma el commit solo tras un arranque saludable; el estado durable
`updates/state.json` registra `maxHealthyVersion` y la identidad saludable, bloquea replay y
downgrade, y aplica `minimumUpdaterVersion`. En rollback, el estado de la versión fallida se
conserva íntegro en `chatsy-data/recovery/<transactionId>/` y el árbol previo se restaura y
verifica byte a byte. El helper valida el helper copiado (SHA-256, sin hardlinks/enlaces) y
rechaza staging manipulado, `SHA256SUMS.txt` mutable, symlinks/reparse points, hardlinks y
paquetes o firmas alterados. El journal usa solo rutas relativas, por lo que mover la carpeta o
cambiar la letra de unidad antes de aplicar no rompe la transacción. La guía de operación
permanece vigente.

## 9. Límites conocidos y pendientes de portabilidad

- La firma Authenticode sigue pendiente: todos los ejecutables Windows son `NotSigned`.
- No se ha probado en un USB físico, en otra PC Windows ni en una VM limpia.
- Linux x64 (Ubuntu/ROG Ally X) no está validado; solo se corrigió el registro de
  protocolo `.desktop` para dejar únicamente `chatsy://`.
- Algunos componentes del sistema operativo (p. ej. drivers, antivirus, índice de
  recientes del shell o almacenes de certificados) pueden mantener estado fuera de la
  carpeta; la aplicación no registra asociaciones ni escribe en el Registro.
- La carpeta portable debe ser escribible y no puede estar en una ruta de solo lectura.
- Trusted Device (MISIÓN 020) es la única excepción persistente opt-in en el
  anfitrión: `%APPDATA%\ChatsyStudio\trusted-devices` (o equivalente) queda fuera de la
  carpeta portable y solo se escribe si el usuario elige una modalidad persistente y el
  modo estricto no está activo. En otro usuario/equipo no se puede descifrar; en el
  mismo usuario/equipo el cambio de letra de unidad o carpeta no rompe la
  autorización. El modo portable estricto bloquea esa excepción y borra las
  autorizaciones locales. Las copias antiguas y los equipos desconectados no se revocan
  remotamente; ver `TRUSTED_DEVICE_SECURITY.md`.
