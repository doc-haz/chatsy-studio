# CHATSY STUDIO — Estado de Linux x64 y guía prevista de distribución

> **ESTADO: TODAVÍA NO SOPORTADO — validación real pendiente (C-01).**
> **No existen artefactos Linux x64 validados ni una release oficial de Linux.** El repositorio
> configura objetivos de build AppImage, deb y rpm y propone TAR.GZ, pero no se ha completado
> ninguna validación de ejecución, empaquetado, GPU ni Wayland/X11. **No anuncies soporte Linux ni
> publiques paquetes Linux hasta que C-01 cierre con evidencia real.** Este documento es una guía de
> planificación y validación, no una promesa de instalación.

Guía en español de México. English version: [linux.md](linux.md).
Procedimiento de validación:
[docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md](../chatsy/LINUX_VALIDATION_ROG_ALLY_X.md) (estado:
pendiente de ejecución real). Notas de empaquetado:
[docs/dev/contrib/linux-packaging.md](../dev/contrib/linux-packaging.md). Identidad de producto:
[docs/chatsy/IDENTITY.md](../chatsy/IDENTITY.md).

## 1. Estado actual

| Elemento | Estado (2026-12-20) |
|---|---|
| Objetivos Linux en `electron-builder.yml` | AppImage, deb, rpm declarados |
| Objetivo TAR.GZ | Definido en el plan de distribución/Native Updater; **no configurado ni validado hoy** |
| Artefactos Linux construidos/validados | **Ninguno** |
| Validación real en hardware (Ubuntu x64 / ASUS ROG Ally X) | **Pendiente (C-01)** |
| Arranque X11 y Wayland | **No validado** |
| Validación GPU AMD/NVIDIA | **No validada** |
| Evidencia `.desktop` / iconos / es-MX / protocolo | **No validada** |
| Gateway/acceso remoto/anfitrión de agentes en Linux | **No validado** |
| Workflow CI de Linux | Presente en `.github/workflows/chatsy-linux.yml` (acciones fijadas por SHA); GitHub Actions del repositorio está **deshabilitado** y el workflow **no está activo** |
| Política de firma Linux/checksums | Pendiente de decisión del propietario; el contrato de manifiesto firmado será obligatorio cuando existan assets de updater/Linux |
| Native Updater en Linux | El contrato admite `tar.gz` Linux; la ruta Windows x64 ZIP está validada; **la ruta Linux/POSIX TAR.GZ y durabilidad POSIX quedan pendientes de C-01 / DIESEL F-04**; actualizador productivo deshabilitado |
| Android | Proyecto móvil separado **pendiente de desarrollo**; no se distribuye desde este repositorio de escritorio |

Linux x64 tiene la misma prioridad de producto que Windows x64 en la dirección de plataformas de
CHATSY STUDIO, pero prioridad no significa soporte: se declarará soportado solo cuando C-01 cierre
con evidencia real. El repositorio oficial es público, pero eso no cambia el estado de validación
Linux y GitHub Actions permanece deshabilitado.

## 2. Distribución prevista (una vez validada)

Los nombres previstos siguen el contrato de normalización de artefactos del repositorio:

- `CHATSY-STUDIO-<versión>-linux-x64.AppImage`
- `CHATSY-STUDIO-<versión>-linux-x64.tar.gz` (requiere añadir `tar.gz` a `linux.target`)
- `CHATSY-STUDIO-<versión>-linux-x64.deb`
- `CHATSY-STUDIO-<versión>-linux-x64.rpm`
- Checksums externos: `SHA256SUMS-<versión>.txt` y `SHA512SUMS-<versión>.txt`, previstos para cubrir
  todos los artefactos Linux.

Propiedades esperadas tras la validación:

- Ejecutable `chatsy-studio`; entrada `.desktop` con `Name=CHATSY STUDIO`,
  `StartupWMClass=chatsy-studio`, único protocolo `x-scheme-handler/chatsy` (`cherrystudio://` ya no
  se registra).
- Iconos oficiales CHATSY de `build/icons/` (generados desde `resources/chatsy-branding/`).
- En builds Linux no portables, los datos de usuario viven en `~/.config/ChatsyStudio` y
  `CHERRY_HOME` en `~/.chatsy-studio`; los perfiles dev usan `CS_DEV_PROFILE_ROOT`.
- AppImage puede requerir FUSE 2 (`libfuse2` en Ubuntu 22.04 o `libfuse2t64` en Ubuntu 24.04);
  `--appimage-extract-and-run` es solo diagnóstico, no un cambio de configuración del sistema.
- `xdg-utils`, `libnss3`, `libasound2`/`libasound2t64`, `libgbm1`, `libgtk-3-0`/`libgtk-3-0t64`
  pueden ser necesarios según la distribución/runtime de AppImage.
- Deben validarse X11 **y** Wayland; GPU AMD y NVIDIA según disponibilidad.

**No publiques comandos de instalación para usuarios como soportados hasta contar con artefactos,
hashes y evidencia de validación aprobados.** Cuando existan artefactos, la verificación de
checksums usará `sha256sum -c` contra el archivo de checksums publicado.

## 3. Requisitos para builders/validadores (Ubuntu x64)

No instales paquetes del sistema ni cambies configuraciones de la máquina sin autorización del
propietario.

- Node **26.15.1** (`.node-version`; engines `>=26.15.1 <27`), pnpm **12.6.0** (`corepack enable`).
- Git, Python 3, `make`, `g++`, `pkg-config`, `curl`, `unzip`, `tar`, `rpm`, `rpm2cpio`, `cpio`.
- `sqlite3` y `desktop-file-validate` (`desktop-file-utils`) para comprobar datos y `.desktop`.
- Bibliotecas del pipeline: `rpm libglib2.0-dev libgdk-pixbuf2.0-dev libevdev-dev libxtst-dev
  libx11-dev libxfixes-dev libwayland-dev`.
- Docker instalado y en ejecución: `beforePack` compila `external-app.node` dentro de
  `almalinux:8-minimal` con `gcc-toolset-11`. No omitas ni fuerces el empaquetado si falla.
- Sesiones gráficas disponibles para X11 y Wayland; drivers GPU (Mesa/RADV para AMD, NVIDIA
  propietario o Nouveau) y Vulkan/OpenGL funcionando.
- Opcional para AppImage: FUSE 2; `xdg-utils`.

Paquetes base sugeridos (ejecutar solo con autorización del propietario):

```bash
sudo apt update
sudo apt install -y git python3 make g++ pkg-config curl unzip tar rpm rpm2cpio cpio \
  sqlite3 desktop-file-utils \
  libglib2.0-dev libgdk-pixbuf2.0-dev libevdev-dev libxtst-dev libx11-dev libxfixes-dev libwayland-dev
```

Verificación rápida del entorno:

```bash
node -v                      # v26.15.1
corepack pnpm --version      # 12.6.0
docker info >/dev/null && echo "Docker OK"
echo "$XDG_SESSION_TYPE"     # x11 o wayland
```

## 4. Procedimiento de build y validación (según instrucciones existentes del repositorio)

El procedimiento completo con comandos de evidencia está en
[LINUX_VALIDATION_ROG_ALLY_X.md](../chatsy/LINUX_VALIDATION_ROG_ALLY_X.md). Resumen:

```bash
corepack pnpm install --frozen-lockfile
corepack pnpm exec install-electron
corepack pnpm rebuild:electron
corepack pnpm download:binaries     # descarga binarios linux-x64
corepack pnpm prepare:system-speech # no-op en Linux; debe terminar con exit 0
corepack pnpm build
corepack pnpm typecheck
corepack pnpm chatsy:branding:check
corepack pnpm chatsy:i18n:check
corepack pnpm chatsy:providers:check
corepack pnpm build:builtin-knowledge:check
corepack pnpm build:linux:x64
```

Notas:

- `build:linux:x64` ejecuta el build y `electron-builder --publish never --linux --x64`; los
  objetivos configurados son actualmente AppImage, deb y rpm. Para producir TAR.GZ, añade `tar.gz`
  a `linux.target` (o pasa objetivos explícitamente a electron-builder) **solo en un cambio
  autorizado**.
- `beforePack` verifica/descarga el prebuild fijado de `better-sqlite3` compatible con GLIBC y
  compila `external-app.node` en Docker; `afterPack` verifica ABI de Electron, arquitectura ELF,
  checksum y requisitos máximos GLIBC/GLIBCXX/CXXABI. No omitas estas verificaciones.
- Nunca compiles ni publiques con credenciales o perfiles personales. Usa perfiles de prueba
  aislados.
- Verifica los nombres reales de salida con `ls -lh dist/`; registra `sha256sum` de cada artefacto.

Pruebas de ejecución requeridas (todas pendientes):

1. Ejecución de desarrollo en **X11** y **Wayland** (una no sustituye a la otra).
2. Ejecución empaquetada con `HOME`, `XDG_CONFIG_HOME`, `XDG_CACHE_HOME` y `TMPDIR` aislados;
   verificar bienvenida, identidad CHATSY, valores predeterminados de español (México), logs, cierre
   limpio y ausencia de procesos residuales.
3. Verificar entrada `.desktop` (`Name=CHATSY STUDIO`, `StartupWMClass=chatsy-studio`, `Exec`,
   protocolo `chatsy`), iconos contra hashes de los PNG oficiales y recursos de `app.asar`
   (`chatsy-branding`, `chatsy-mark`, `favicon`, chunk es-MX), sin `app-update.yml`,
   `release-history.json` ni `@cherryinternal/accounts-portal`.
4. Comprobar `dpkg-deb -f`, `rpm -qip`, extracción de AppImage (sin FUSE si hace falta) y metadatos
   del paquete; verificar `Maintainer: CHATSY STUDIO <noreply@chatsy.studio>`.
5. Gateway/acceso remoto y anfitrión de agentes en Linux desde un cliente Windows en LAN/VPN
   confiable; reglas de firewall solo en redes confiables; sin exposición a redes no confiables.
6. Registrar evidencia en `$HOME/chatsy-evidence/` (distro/kernel, tipo de sesión, GPU/driver,
   versiones Node/pnpm, códigos de salida, tamaños y hashes de artefactos, evidencia de
   identidad/locale, logs limpios, resultados X11/Wayland, diferencias pendientes). **Cierra C-01
   solo con evidencia real.**

Checks de consistencia disponibles para el candidato:

```bash
corepack pnpm check:all
corepack pnpm test
```

## 5. Expectativas de seguridad y distribución

- Sin telemetría; el núcleo arranca sin conexión; catálogos remotos desactivados por defecto con
  consentimiento.
- El alcance del almacén de credenciales es igual que en Windows (solo credenciales y preferencias
  sensibles explícitas; no conversaciones/notas/KB/SQLite completa). En Linux, `safeStorage` sin
  keyring puede degradar datos heredados a `basic_text`; ver
  [docs/chatsy/SECURITY.md](../chatsy/SECURITY.md).
- La política de firma de artefactos/checksums Linux está pendiente; no declares paquetes firmados.
- La distribución a usuarios nunca debe requerir credenciales del repositorio; ver
  [docs/DISTRIBUTION.md](../DISTRIBUTION.md).
- Workflow CI Linux: `chatsy-linux.yml` está presente con acciones fijadas por SHA, GitHub Actions
  del repositorio está **deshabilitado** y el workflow **no está activo**; no debe habilitarse
  antes de C-01 y la autorización del propietario.
- El contrato del Native Updater para Linux (layout portable TAR.GZ, durabilidad POSIX, permisos y
  política de symlinks) está definido en
  [docs/chatsy/NATIVE_UPDATER_SPEC.md](../chatsy/NATIVE_UPDATER_SPEC.md); el motor está implementado
  en v0.3.0/v0.3.1 pero la activación productiva está deshabilitada y la ruta Linux TAR.GZ/POSIX
  sigue pendiente de C-01 y DIESEL F-04. Ver
  [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](../chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md).

## 6. Lo que no se debe afirmar

- No digas que Linux x64 está soportado, validado, estable o firmado.
- No listes paquetes Linux como activos oficiales descargables hasta que estén construidos,
  validados y aprobados.
- No uses `--appimage-extract-and-run` como solución silenciosa a la falta de validación.
- No presentes macOS ni Android/móvil como parte de este repositorio de escritorio; Android es un
  proyecto móvil separado pendiente de desarrollo.

## Documentos relacionados

- [LINUX_VALIDATION_ROG_ALLY_X.md](../chatsy/LINUX_VALIDATION_ROG_ALLY_X.md)
- [docs/dev/contrib/linux-packaging.md](../dev/contrib/linux-packaging.md)
- [IDENTITY.md](../chatsy/IDENTITY.md)
- [NATIVE_UPDATER_SPEC.md](../chatsy/NATIVE_UPDATER_SPEC.md) ·
  [PRODUCTION_UPDATER_ACTIVATION_PLAN.md](../chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md)
- [RELEASE_V031.md](../chatsy/RELEASE_V031.md) ·
  [OFFICIAL_REPOSITORY_LAUNCH.md](../chatsy/OFFICIAL_REPOSITORY_LAUNCH.md)
- [README.md](../../README.md) · [README.es.md](../../README.es.md)
- [FEATURES.md](../../FEATURES.md) · [ROADMAP.md](../../ROADMAP.md)
- [SECURITY.md](../../SECURITY.md)
