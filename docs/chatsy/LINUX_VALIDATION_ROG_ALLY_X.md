# Validación Linux x64 (Ubuntu / ASUS ROG Ally X)

> **Estado: PENDIENTE DE EJECUCIÓN REAL.** Este documento prepara la compilación y las pruebas para ejecutarlas en Ubuntu x64 (ROG Ally X). No se declara Linux validado hasta obtener evidencia real de arranque, build, empaquetado y pruebas en ese entorno. Actualizado 2026-12-19 para CHATSY STUDIO v0.1.2: en Windows x64 se generaron y probaron los artefactos 0.1.2; Linux conserva la misma prioridad y su validación real sigue pendiente.

Contexto de la enmienda de plataformas de la MISIÓN 002:
- **Windows 11 x64 y Ubuntu Linux x64 tienen la misma prioridad** desde CHATSY STUDIO v0.1.0; Linux no se difiere.
- Ubuntu será el entorno principal del servidor CHATSY HOME y de los servicios centrales del ecosistema CHATSY.
- Se mantiene una única base de código multiplataforma; no usar soluciones temporales exclusivas de Windows que comprometan Linux.
- CHATSY HOME y llama.cpp son servicios independientes y no se modifican.
- Validar X11 **y** Wayland; conservar compatibilidad con GPU AMD y NVIDIA mediante los mecanismos existentes.
- No desactivar protecciones del sistema, no instalar paquetes del sistema ni cambiar configuraciones sin autorización del propietario; registrar cada bloqueo y continuar con lo no afectado.

## 1. Requisitos en Ubuntu (ROG Ally X)

Instalar/verificar (con autorización del propietario para cambios del sistema):

- Node **26.15.0** (el repo exige `>=26.15.0 <27` con `engineStrict`). Opciones: `fnm`, `nvm` o paquete del sistema; comprobar `node -v`.
- `corepack enable` y pnpm `12.6.0` (el repo fija `packageManager: pnpm@12.6.0+sha512...`).
- Git, Python 3, `make`, `g++`, `pkg-config`, `curl`, `unzip`, `tar`, `rpm`, `rpm2cpio` y `cpio` (para validar RPM sin instalarlo).
- `sqlite3` y `desktop-file-validate` (`desktop-file-utils`) para validar preferencias es-MX y entradas `.desktop`.
- Bibliotecas que usa el pipeline Linux (según `.github/workflows` y `docs/dev/contrib/linux-packaging.md`):
  `rpm libglib2.0-dev libgdk-pixbuf-2.0-dev libevdev-dev libxtst-dev libx11-dev libxfixes-dev libwayland-dev`.
- Docker (+ QEMU solo si se compila arm64; para x64 no es necesario QEMU). `beforePack` compila `external-app.node` dentro de la imagen `almalinux:8-minimal` con `gcc-toolset-11`; Docker debe estar instalado y en ejecución. No omitir este paso ni forzar el empaquetado si falla.
- Entorno gráfico: sesiones X11 y Wayland disponibles; drivers GPU (Mesa/RADV para AMD; NVIDIA propietario o Nouveau según el equipo) y Vulkan/OpenGL funcionando.
- (Opcional) FUSE 2 para ejecutar AppImage (`libfuse2` en Ubuntu 22.04 o `libfuse2t64` en Ubuntu 24.04), `xdg-utils`, `libnss3`, `libasound2`/`libasound2t64`, `libgbm1`, `libgtk-3-0`/`libgtk-3-0t64` si Electron/AppImage lo requiere. Si FUSE no está disponible, `--appimage-extract-and-run` es solo diagnóstico; no cambiar la configuración del sistema sin autorización.

Instalación base sugerida (ejecutar solo si el propietario autoriza cambios del sistema):

```bash
sudo apt update
sudo apt install -y git python3 make g++ pkg-config curl unzip tar rpm rpm2cpio cpio \
  sqlite3 desktop-file-utils \
  libglib2.0-dev libgdk-pixbuf-2.0-dev libevdev-dev libxtst-dev libx11-dev libxfixes-dev libwayland-dev
```

Verificación rápida:

```bash
node -v                      # v26.15.0
corepack pnpm --version      # 12.6.0
docker info >/dev/null && echo "Docker OK"
echo "$XDG_SESSION_TYPE"     # x11 o wayland
glxinfo -B 2>/dev/null | head -n 20 || true
vulkaninfo --summary 2>/dev/null | head -n 30 || true
```

## 2. Preparar el repositorio y línea base (reproducible)

```bash
mkdir -p "$HOME/chatsy-evidence"
cd /ruta/a/chatsy-studio
git fetch --all --prune
git checkout chatsy-development
git status --short              # debe estar vacío; no continuar con cambios ajenos
git rev-parse HEAD | tee "$HOME/chatsy-evidence/git-head.txt"

node -v
corepack pnpm --version

corepack pnpm install --frozen-lockfile
corepack pnpm exec install-electron
corepack pnpm rebuild:electron
corepack pnpm download:binaries     # descarga binarios linux-x64
corepack pnpm prepare:system-speech # en Linux es no-op y debe terminar con exit 0
corepack pnpm run build             # incluye build:agent-runtimes, typecheck y utility processes
corepack pnpm typecheck             # verificación explícita adicional
corepack pnpm chatsy:branding:check
corepack pnpm chatsy:i18n:check     # incluye claves, placeholders/etiquetas y terminología es-MX
corepack pnpm chatsy:providers:check
corepack pnpm build:builtin-knowledge:check
```

Registrar `exit 0` de cada paso en `$HOME/chatsy-evidence/commands.txt` (o salida de terminal). Si algo falla, conservar el mensaje exacto y no declarar el paso como aprobado.

Notas:
- En Linux, `prepare:system-speech` no compila el helper nativo (el paquete solo actúa en Windows x64 y macOS; en Linux retorna `null` y exit 0).
- `better-sqlite3` en Linux se obtiene del artefacto precompilado de `scripts/linux-native/release.json` (GLIBC compatible) durante el empaquetado; en desarrollo, `pnpm rebuild:electron` debe completar sin errores.
- `external-app.node` se compila con las herramientas locales o en Docker según `docs/dev/contrib/linux-packaging.md`; `node-pty` no se incluye en el paquete Linux final (se usa PTY de MXC).
- `download:binaries` descarga los binarios de `linux-x64` a `resources/binaries/linux-x64`.
- No hacer push ni publicar releases.

## 3. Ejecutar la aplicación en modo desarrollo

```bash
export CS_DEV_PROFILE_ROOT="$HOME/chatsy-evidence/dev-profile"
mkdir -p "$CS_DEV_PROFILE_ROOT"
```

### X11 (sesión Xorg)

```bash
XDG_SESSION_TYPE=x11 node scripts/chatsy/run-electron-vite.mjs dev
# alternativa: XDG_SESSION_TYPE=x11 corepack pnpm exec electron-vite dev
```

### Wayland (sesión Wayland nativa y XWayland)

```bash
XDG_SESSION_TYPE=wayland node scripts/chatsy/run-electron-vite.mjs dev
# Si hay problemas de backend Ozono, probar explícitamente:
# XDG_SESSION_TYPE=wayland ELECTRON_OZONE_PLATFORM_HINT=auto node scripts/chatsy/run-electron-vite.mjs dev
# XDG_SESSION_TYPE=wayland ELECTRON_OZONE_PLATFORM_HINT=wayland node scripts/chatsy/run-electron-vite.mjs dev
```

Alternativa: `corepack pnpm dev` (en Linux `prepare:system-speech` es no-op; `rebuild:electron` y `download:binaries` se ejecutan; requiere el wrapper `scripts/chatsy/run-electron-vite.mjs`).

Comprobar en la app:
- Título de ventana `CHATSY STUDIO` y pantalla de bienvenida con “Bienvenido a CHATSY STUDIO”, logo CHATSY y selector “Español de México”.
- Logs en `$CS_DEV_PROFILE_ROOT/logs/` (no en `~/.config/CherryStudioDev/logs/`, ruta heredada de Cherry Studio): buscar `userData set from dev profile root`, `Database migration completed successfully`, `Bootstrap complete` y `Built-in skills installed`; sin errores fatales.
- Terminal (utility process `terminal-host`), Browser/Computer Use si aplica, Skills/MCP cargados.
- GPU: abrir `chrome://gpu` (o el equivalente) y confirmar aceleración/backend; probar con AMD y NVIDIA si hay disponibilidad.
- Repetir la prueba en una sesión X11 y en una sesión Wayland reales; no sustituir una por otra.

## 4. Pruebas de acceso remoto y anfitrión de agentes (Linux)

- Activar **Settings → Device Connections → Allow network access** (esto inicia/expone el Unified Gateway en el puerto configurado, por defecto `23333`).
- Emparejar desde Windows/Android en la misma LAN/VPN/Tailscale; verificar QR v4, grants independientes `configuration` y `agent`, revocación y reconexión.
- Comprobar que Linux actúa como anfitrión de sesiones de agente y conexiones remotas (no solo cliente).
- Probar firewall (`ufw`/`firewalld`): permitir el puerto del Gateway solo en la red confiable; no exponer MCP/API a redes no confiables; mantener TLS/VPN cuando corresponda.
- El Relay oficial depende de Cherry Cloud; para pruebas sin suscripción usar conexión directa LAN/VPN o Relay autoalojado si se dispone de él.

## 5. Empaquetado Linux x64

```bash
# Opción recomendada (ejecuta build y electron-builder --linux --x64):
corepack pnpm build:linux:x64

# Equivalente explícito si dotenv-cli presenta problemas con la ruta del repo:
corepack pnpm run build
corepack pnpm exec electron-builder --linux --x64
```

Targets configurados en `electron-builder.yml`: **AppImage**, **deb** y **rpm**. El hook `scripts/packaging/artifact-build-completed.js` normaliza los nombres a:

- `dist/CHATSY-STUDIO-0.1.2-linux-x64.AppImage`
- `dist/CHATSY-STUDIO-0.1.2-linux-x64.deb`
- `dist/CHATSY-STUDIO-0.1.2-linux-x64.rpm`

Comprobar primero la salida real con `ls -lh dist/`. Notas del pipeline (`docs/dev/contrib/linux-packaging.md`):
- `beforePack` descarga el prebuild fijado de `better-sqlite3` en `scripts/linux-native/prebuilt/` (git-ignored), verifica su checksum y compila `external-app.node` en Docker (`almalinux:8-minimal`, `gcc-toolset-11`).
- `afterPack` verifica ABI de Electron, arquitectura ELF, checksum y requisitos máximos `GLIBC 2.28`, `GLIBCXX 3.4.25`, `CXXABI 1.3.11`; si falta o está caducado, falla el empaquetado. No omitir estas verificaciones.
- AppImage puede requerir FUSE; si no está instalado, usar `--appimage-extract-and-run` solo como diagnóstico.

Definir rutas absolutas de trabajo y evidencia:

```bash
EVIDENCE="$HOME/chatsy-evidence/linux-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$EVIDENCE"
APPIMAGE="$(realpath dist/*.AppImage | head -n 1)"
DEB="$(realpath dist/*.deb | head -n 1)"
RPM="$(realpath dist/*.rpm | head -n 1)"
ls -lh "$APPIMAGE" "$DEB" "$RPM"
```

### 5.1 Integridad, arquitectura y metadatos

```bash
sha256sum "$APPIMAGE" "$DEB" "$RPM" | tee "$EVIDENCE/sha256sums-linux.txt"
file "$APPIMAGE" "$DEB" "$RPM"
dpkg-deb -f "$DEB" Package Version Architecture Maintainer
rpm -qip "$RPM" | sed -n '1,25p'
```

Confirmar: arquitectura x86_64/x64, versión `0.1.2`, metadatos coherentes de CHATSY STUDIO (`maintainer: CHATSY STUDIO <noreply@chatsy.studio>`) y hashes registrados. No publicar estos artefactos ni hacer release.

### 5.2 Verificación de identidad visual en paquetes

Configuración esperada en `electron-builder.yml`: `executableName: chatsy-studio`, `Name: CHATSY STUDIO`, `StartupWMClass: chatsy-studio`, MIME `x-scheme-handler/chatsy` (único protocolo registrado; `cherrystudio` ya no se declara), iconos de `build/icons/` (derivados de `resources/chatsy-branding`). Confirmar también que el paquete no incluye `app-update.yml`, `resources/cherry-studio/release-history.json` ni `@cherryinternal/accounts-portal`, y que `pnpm chatsy:artifacts:check` pasa sobre `dist/win-unpacked` o el paquete Linux equivalente.

```bash
# DEB: inspeccionar sin instalar
rm -rf "$EVIDENCE/deb-root"
dpkg-deb -x "$DEB" "$EVIDENCE/deb-root"
find "$EVIDENCE/deb-root/usr/share/applications" -name '*.desktop' -exec sh -c 'echo "--- $1"; cat "$1"' _ {} \;
find "$EVIDENCE/deb-root/usr/share/icons" -type f -name '*.png' -exec sha256sum {} + | sort -k2 | tee "$EVIDENCE/deb-icons-sha256.txt"
# Comprobar visualmente/por hash contra los PNG oficiales generados:
sha256sum resources/chatsy-branding/generated/png/icon-*.png | sort -k2

# AppImage: extraer sin FUSE
rm -rf "$EVIDENCE/appimage-root"
mkdir -p "$EVIDENCE/appimage-root"
(cd "$EVIDENCE/appimage-root" && "$APPIMAGE" --appimage-extract >/dev/null)
find "$EVIDENCE/appimage-root/squashfs-root" -maxdepth 4 -type f \
  \( -name '*.desktop' -o -iname '*chatsy*.png' -o -path '*/icons/*' \) | sort | head -n 60
cat "$EVIDENCE/appimage-root/squashfs-root/"*.desktop

# RPM: extraer sin instalarlo
rm -rf "$EVIDENCE/rpm-root"
mkdir -p "$EVIDENCE/rpm-root"
(cd "$EVIDENCE/rpm-root" && rpm2cpio "$RPM" | cpio -idmv >/dev/null)
find "$EVIDENCE/rpm-root/usr/share" -type f \( -name '*.desktop' -o -name '*.png' \) | sort | head -n 60

# Recursos de marca y locale empaquetados dentro de app.asar
node -e "const a=require('@electron/asar');const l=a.listPackage('dist/linux-unpacked/resources/app.asar');console.log(l.filter(f=>/chatsy-branding|es-mx-|chatsy-mark|favicon/.test(f)).slice(0,30).join('\n'))"
```

Criterios de aceptación visual:
- `Name=CHATSY STUDIO`, `StartupWMClass=chatsy-studio`, `Exec` apunta a `chatsy-studio`, entrada `.desktop` con protocolo `chatsy` y sin icono principal heredado de Cherry Studio.
- Iconos instalados en `hicolor`/tema y dentro de AppImage corresponden a los PNG/ICO oficiales CHATSY (16–1024 px) y a la C estilizada azul/cian/violeta con núcleo central; abrir la app y verificar icono de ventana/bandeja.
- `app.asar` contiene `resources/chatsy-branding`, `chatsy-mark`, `favicon` y el chunk `es-mx-*.js`.

### 5.3 Prueba de arranque empaquetado y es-MX (perfil aislado)

Usar un perfil temporal para no tocar `~/.config/ChatsyStudio` ni `~/.chatsy-studio` del propietario. En Linux, `XDG_CONFIG_HOME` controla `userData` y logs; `HOME` aísla `~/.chatsy-studio` (configuración de arranque y binarios). Ejecutar con la sesión gráfica real (X11 y Wayland):

```bash
TEST_ROOT="$EVIDENCE/run-profile"
mkdir -p "$TEST_ROOT/home" "$TEST_ROOT/config" "$TEST_ROOT/cache" "$TEST_ROOT/tmp"
HOME="$TEST_ROOT/home" \
XDG_CONFIG_HOME="$TEST_ROOT/config" \
XDG_CACHE_HOME="$TEST_ROOT/cache" \
TMPDIR="$TEST_ROOT/tmp" \
  "$APPIMAGE" --remote-debugging-port=9333 >"$EVIDENCE/appimage-run.log" 2>&1 &
APP_PID=$!
```

Esperar a que aparezca la ventana y comprobar:
- Título `CHATSY STUDIO` y pantalla de bienvenida “Bienvenido a CHATSY STUDIO” con selector “Español de México”, logo CHATSY y las tres opciones “Conectar con CHATSY HOME”, “Configurar proveedores de IA” y “Continuar sin configurar”.
- Opcional (solo validación local loopback): `curl -sS http://127.0.0.1:9333/json/list` debe listar la página `windows/main/index.html` con título `CHATSY STUDIO`; cerrar la app al terminar para no dejar el puerto de depuración abierto.

Cerrar la ventana normalmente (o `kill "$APP_PID"` y `wait "$APP_PID"` si se lanzó en segundo plano; verificar con `pgrep -a chatsy-studio` que no queden procesos). Después revisar logs y preferencias:

```bash
# Logs esperados en $TEST_ROOT/config/ChatsyStudio/logs/
grep -E 'Bootstrap complete|Database migration completed successfully|Built-in skills installed|userData set' \
  "$TEST_ROOT/config/ChatsyStudio/logs/"app.*.log | tail -n 12

# Preferencias predeterminadas de México (app cerrada; SQLite puede leerse con WAL)
sqlite3 "$TEST_ROOT/config/ChatsyStudio/Data/cherrystudio.sqlite" \
  "select key, value from preference where key in ('app.language','agent.language');"
# Esperado:
# app.language|"es-MX"
# agent.language|"Español de México"

# CHATSY HOME preconfigurado y asistentes con identidad CHATSY (v0.1.1)
sqlite3 "$TEST_ROOT/config/ChatsyStudio/Data/cherrystudio.sqlite" \
  "select provider_id, name, is_enabled from user_provider where provider_id='chatsy-home';"
sqlite3 "$TEST_ROOT/config/ChatsyStudio/Data/cherrystudio.sqlite" \
  "select name, json_extract(configuration,'$.builtin_role'), json_extract(configuration,'$.avatar') from agent where json_extract(configuration,'$.builtin_role') in ('assistant','support','doctor');"
# Esperado (perfil nuevo): chatsy-home | CHATSY HOME | 1; agentes CHATSY Assistant/CHATSY Support con avatar chatsy:* (CHATSY Doctor solo aparece si el perfil ya tenía un agente Doctor).
```

La prueba de perfil/avatar de v0.1.1 (campos personales, avatar por emoji/icono/archivo/URL/portapapeles y restablecer) debe repetirse en Linux y quedar registrada; el avatar se almacena localmente y no se realizan solicitudes externas automáticas al mostrar el perfil.

Registrar captura de pantalla de la bienvenida para la evidencia de identidad visual y es-MX. Repetir la prueba de arranque en X11 y Wayland, y también con el paquete `deb` instalado solo si el propietario autoriza la instalación (`sudo dpkg -i "$DEB"`, abrir desde menú, verificar `dpkg-deb -f "$DEB" Package` para desinstalar después). Para RPM en Ubuntu, validar con `rpm -qip`/`rpm2cpio` o en una distro/entorno RPM si está disponible.

## 6. Evaluación de servicios centrales persistentes (sin ventana gráfica)

Objetivo de la enmienda: evaluar la ejecución persistente de los servicios centrales sin depender de una ventana gráfica abierta.

- Verificar si el `Unified Gateway`/servicios de agente pueden iniciarse con la app en segundo plano (tray/autostart) o si requieren ventana visible; documentar hallazgos.
- Evaluar `systemd --user` + sesión Wayland/X11 (o `Xvfb`) para entornos sin pantalla; **no** modificar CHATSY HOME ni servicios externos.
- Documentar si el servidor depende de Alienware/otro cliente (no debe depender); el acceso desde Windows/Android debe funcionar con Linux como único anfitrión.
- No implementar aún cambios estructurales de servicio headless sin diseño/aprobación; esta sección es de evaluación y evidencia.

## 7. Pruebas de regresión y preservación

Ejecutar como mínimo:

```bash
corepack pnpm check:all
corepack pnpm test
# pruebas enfocadas por área si el suite completo es costoso:
corepack pnpm test:main
corepack pnpm test:renderer
corepack pnpm test:remote-protocol
corepack pnpm test:remote-transport
```

Comprobar la matriz de preservación:
- Proveedores (70 del registry + personalizados OpenAI-compatible, Ollama/LM Studio si están configurados).
- Agentes (Claude Code, Pi Durable, Codex, Cursor, ACP/OpenCode/Command Code según CLIs disponibles).
- Skills y MCP (carga, listado, habilitación, permisos).
- Acceso remoto (pairing, sesión de agente, uploads, cancelación, revocación).
- Tareas programadas, canales, backup/restore y utilidades multimodales (voz/OCR/embeddings locales según soporte Linux).

## 8. Evidencia a registrar en la ROG Ally X

Guardar en `$HOME/chatsy-evidence/` y enlazar en el informe de pruebas:
- `git rev-parse HEAD` y rama, `git status --short` limpio.
- Distro y kernel (`lsb_release -a`, `uname -a`), tipo de sesión (`$XDG_SESSION_TYPE`), escritorio (GNOME/KDE/Sway/Hyprland), GPU y driver (`lspci -k`, `glxinfo`/`vulkaninfo`), versiones de Node/pnpm/Docker.
- Comandos ejecutados y resultados (OK/fallo con mensaje exacto).
- Tipos de paquete generados (AppImage/deb/rpm), tamaños y salida de `sha256sum`.
- Verificación de identidad visual: entrada `.desktop`, iconos extraídos/hashes o capturas, recursos `app.asar`, ventana y bandeja.
- Verificación es-MX: captura de bienvenida/configuración, salida de `sqlite3` con `app.language`/`agent.language`, salida de `pnpm chatsy:i18n:check` y `pnpm chatsy:branding:check`.
- Prueba de arranque empaquetado: logs `Bootstrap complete`/migración/skills, ausencia de errores fatales, cierre limpio sin procesos residuales.
- Pruebas X11 y Wayland, GPU AMD/NVIDIA, acceso remoto desde Windows/Android y persistencia/headless.
- Cualquier diferencia con Windows y cualquier limitación pendiente.

**No marcar Linux como validado hasta completar estas pruebas con evidencia real.**
