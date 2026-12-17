# Validación Linux x64 (Ubuntu / ASUS ROG Ally X)

> **Estado: PENDIENTE DE EJECUCIÓN REAL.** Este documento prepara la compilación y las pruebas para ejecutarlas en Ubuntu x64 (ROG Ally X). No se declara Linux validado hasta obtener evidencia real de arranque, build, empaquetado y pruebas en ese entorno.

Contexto de la enmienda de plataformas de la MISIÓN 002:
- **Windows 11 x64 y Ubuntu Linux x64 tienen la misma prioridad** desde CHATSY STUDIO v0.1.0; Linux no se difiere.
- Ubuntu será el entorno principal del servidor CHATSY HOME y de los servicios centrales del ecosistema CHATSY.
- Se mantiene una única base de código multiplataforma; no usar soluciones temporales exclusivas de Windows que comprometan Linux.
- CHATSY HOME y llama.cpp son servicios independientes y no se modifican.
- Validar X11 **y** Wayland; conservar compatibilidad con GPU AMD y NVIDIA mediante los mecanismos existentes.

## 1. Requisitos en Ubuntu (ROG Ally X)

Instalar/verificar:

- Node **26.15.0** (el repo exige `>=26.15.0 <27` con `engineStrict`). Opciones: `fnm`, `nvm` o paquete del sistema; comprobar `node -v`.
- `corepack enable` y pnpm `12.6.0` (el repo fija `packageManager: pnpm@12.6.0+sha512...`).
- Git, Python 3, `make`, `g++`, `pkg-config`, `curl`, `unzip`, `tar`, `rpm` (para el target RPM), Docker + QEMU si se compila arm64 (no necesario para x64).
- Bibliotecas que usa el pipeline Linux (según `.github/workflows` y `docs/dev/contrib/linux-packaging.md`):
  `rpm libglib2.0-dev libgdk-pixbuf-2.0-dev libevdev-dev libxtst-dev libx11-dev libxfixes-dev libwayland-dev`
- Entorno gráfico: sesiones X11 y Wayland disponibles; drivers GPU (Mesa/RADV para AMD; NVIDIA propietario o Nouveau según el equipo) y Vulkan/OpenGL funcionando.
- (Opcional) `xdg-utils`, `libnss3`, `libasound2`, `libgbm1`, `libgtk-3-0` si Electron/AppImage lo requiere en la distro elegida.

Verificación rápida:

```bash
node -v                      # v26.15.0
corepack pnpm --version      # 12.6.0
docker --version
echo "$XDG_SESSION_TYPE"     # x11 o wayland
glxinfo -B 2>/dev/null | head -n 20 || true
vulkaninfo --summary 2>/dev/null | head -n 30 || true
```

## 2. Preparar el repositorio y línea base

```bash
cd /ruta/a/chatsy-studio
git remote -v
git fetch --all --prune
git status -sb                # debe estar limpio en chatsy-development
git checkout chatsy-development
git pull --ff-only            # si se trabaja desde este fork; no hacer push sin autorización
corepack pnpm install --frozen-lockfile
corepack pnpm exec install-electron
corepack pnpm rebuild:electron
corepack pnpm download:binaries
corepack pnpm build
```

Notas:
- En Linux, `prepare:system-speech` no compila helper nativo (el paquete solo actúa en Windows x64 y macOS; en Linux retorna `null`).
- `better-sqlite3` en Linux se obtiene del artefacto precompilado de `scripts/linux-native/release.json` (GLIBC compatible) durante el empaquetado; en desarrollo, `pnpm rebuild:electron` debe completar sin errores.
- `external-app.node` se compila con las herramientas locales o en Docker según `docs/dev/contrib/linux-packaging.md`; `node-pty` se compila si es necesario (el paquete Linux final usa PTY de MXC).
- `download:binaries` descarga los binarios de `linux-x64` a `resources/binaries/linux-x64`.

## 3. Ejecutar la aplicación en modo desarrollo

### X11

```bash
XDG_SESSION_TYPE=x11 corepack pnpm exec electron-vite dev
# alternativa con el wrapper CHATSY (si se usa el script cross-platform):
# XDG_SESSION_TYPE=x11 node scripts/chatsy/run-electron-vite.mjs dev
```

### Wayland

```bash
XDG_SESSION_TYPE=wayland corepack pnpm exec electron-vite dev
# Si hay problemas de backend Ozono, probar explícitamente:
# ELECTRON_OZONE_PLATFORM_HINT=auto corepack pnpm exec electron-vite dev
# ELECTRON_OZONE_PLATFORM_HINT=wayland corepack pnpm exec electron-vite dev
```

Alternativa: `corepack pnpm dev` (en Linux `prepare:system-speech` es no-op; `rebuild:electron` y `download:binaries` se ejecutan; requiere que el wrapper `scripts/chatsy/run-electron-vite.mjs` esté presente).

Comprobar en la app:
- Ventana principal visible, tema e idioma correctos, sin errores en `~/.config/CherryStudioDev/logs/` (o el `CS_DEV_PROFILE_ROOT` configurado).
- `Window created` para `main`; `Bootstrap Summary` con ~119 servicios (según versión actual).
- Terminal (utility process `terminal-host`), Browser/Computer Use si aplica, Skills/MCP cargados.
- GPU: abrir `chrome://gpu` (o el equivalente) y confirmar aceleración/backend; probar con AMD y NVIDIA si hay disponibilidad.

## 4. Pruebas de acceso remoto y anfitrión de agentes (Linux)

- Activar **Settings → Device Connections → Allow network access** (esto inicia/expone el Unified Gateway en el puerto configurado, por defecto `23333`).
- Emparejar desde Windows/Android en la misma LAN/VPN/Tailscale; verificar QR v4, grants independientes `configuration` y `agent`, revocación y reconexión.
- Comprobar que Linux actúa como anfitrión de sesiones de agente y conexiones remotas (no solo cliente).
- Probar firewall (`ufw`/`firewalld`): permitir el puerto del Gateway solo en la red confiable; no exponer MCP/API a redes no confiables; mantener TLS/VPN cuando corresponda.
- El Relay oficial depende de Cherry Cloud; para pruebas sin suscripción usar conexión directa LAN/VPN o Relay autoalojado si se dispone de él.

## 5. Empaquetado Linux x64

```bash
corepack pnpm build:linux:x64
# o de forma explícita para los targets del proyecto:
# corepack pnpm build && corepack pnpm exec electron-builder --linux AppImage deb rpm --x64
```

Targets configurados en `electron-builder.yml`: **AppImage**, **deb** y **rpm**. Verificar artefactos en `dist/`:
- `*.AppImage` (ejecutable con `chmod +x` y arranque).
- `*.deb` (instalar con `sudo dpkg -i`, resolver dependencias si aplica, arrancar desde menú y desde terminal).
- `*.rpm` (si el pipeline original lo permite sin trabajo adicional significativo; probar en distro RPM o con `rpm -qip`/`rpm2cpio` si no hay entorno RPM).
- Comprobar `resources/` empaquetados: `migrations/sqlite-drizzle`, `provider-registry`, `pi-acp`, binarios/MXC y helper de terminal.
- Verificar que el binario resultante arranca en X11 y Wayland y que los logs no muestran errores fatales.

Consideraciones:
- El build Linux usa Docker/QEMU y descarga artefactos precompilados (`better-sqlite3` GLIBC-compatible; `external-app.node` se compila en AlmaLinux 8). Documentar versiones de Docker/imagen si se usan.
- `node-pty` no se incluye en el paquete Linux final (se usa PTY de MXC); validar terminal en la app empaquetada.
- Si AppImage requiere FUSE y no está instalado, probar `--appimage-extract-and-run` solo como diagnóstico; no cambiar la configuración del sistema sin autorización.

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

Registrar en el informe de pruebas:
- `git rev-parse HEAD` y rama.
- Distro y kernel (`lsb_release -a`, `uname -a`), tipo de sesión (`$XDG_SESSION_TYPE`), escritorio (GNOME/KDE/Sway/Hyprland), GPU y driver (`lspci -k`, `glxinfo`/`vulkaninfo`).
- Comandos ejecutados y resultados (OK/fallo con mensaje exacto).
- Tipos de paquete generados (AppImage/deb/rpm) y resultado de instalación/arranque.
- Pruebas X11 y Wayland, GPU AMD/NVIDIA, acceso remoto desde Windows/Android y persistencia/headless.
- Cualquier diferencia con Windows y cualquier limitación pendiente.

**No marcar Linux como validado hasta completar estas pruebas con evidencia real.**
