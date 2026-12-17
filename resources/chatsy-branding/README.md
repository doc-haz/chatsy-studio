# Identidad visual CHATSY

Imagen maestra oficial aprobada por el propietario: `master/chatsy-studio-icon-master.png` (1254×1254, PNG con transparencia). **No se modifica ni se rediseña**; cualquier cambio requiere autorización del propietario.

Elementos que deben conservarse: la C estilizada, el núcleo central de inteligencia artificial, la combinación azul eléctrico/cian/violeta y el fondo oscuro con estética tecnológica.

## Generación reproducible

Requisitos: Node 26 y dependencias instaladas (`pnpm install`). El script usa `sharp` (ya presente en el proyecto) y no añade dependencias.

```bash
node scripts/chatsy/generate-branding-assets.mjs
```

El script:

1. Limpia y regenera `generated/` a partir de la imagen maestra.
2. Genera PNG de 16, 24, 32, 48, 64, 128, 256, 512 y 1024 px.
3. Genera ICO multirresolución (`ico/chatsy-studio.ico`) e ICNS (`icns/chatsy-studio.icns`).
4. Genera recursos web/PWA (`web/`): favicon ICO/PNG, `apple-touch-icon.png`, iconos 192/512, variantes *maskable* y `site.webmanifest`.
5. Genera iconos Android (`android/`): legacy, foreground/background adaptativos por densidad y XML `adaptive-icon` para `mipmap-anydpi-v26`.
6. Genera iconos de bandeja (`tray/`): color para Windows/Linux y glifo monocromático oscuro/claro extraído de la C + cerebro para macOS/temas.
7. Copia los recursos de Desktop a sus ubicaciones de la app (`build/` y `src/renderer/assets/images/`).
8. Escribe `generated/manifest.json` con hashes SHA-256, tamaños y destinos para verificación.

## Destinos en Desktop

| Recurso de la app | Origen generado |
|---|---|
| `build/icon.png`, `build/logo.png`, `src/renderer/assets/images/logo.png` | `png/icon-1024.png` |
| `build/icons/<N>x<N>.png` | `png/icon-<N>.png` |
| `build/icon.ico` | `ico/chatsy-studio.ico` |
| `build/icon.icns` | `icns/chatsy-studio.icns` |
| `build/tray_icon.png` | `tray/tray-icon.png` (color, Windows/Linux) |
| `build/tray_icon_dark.png` | `tray/tray-icon-monochrome-dark.png` |
| `build/tray_icon_light.png` | `tray/tray-icon-monochrome-light.png` |
| `src/renderer/assets/images/favicon.ico` | `web/favicon.ico` |

`electron-builder` usa por defecto `build/icon.ico`, `build/icon.png`, `build/icon.icns` y `build/icons/` para instalador, ejecutable, acceso directo, inicio y paquetes Linux (AppImage/DEB/RPM). La ventana principal/subventana y la bandeja consumen `build/icon.png` y `build/tray_icon*.png` vía `?asset` en `MainWindowService.ts`, `SubWindowService.ts` y `TrayService.ts`.

## Web, PWA y Mobile

- `generated/web/` centraliza favicon, iconos PWA y `site.webmanifest` para CHATSY HOME WEB / futuras superficies web.
- `generated/android/` contiene los recursos adaptativos listos para integrarlos en CHATSY MOBILE en la misión correspondiente (en la MISIÓN 002 no se modifica el repositorio Mobile).
- Los mismos archivos PNG/ICO/ICNS pueden reutilizarse en otras aplicaciones del ecosistema CHATSY (HOME, MAGI, etc.) sin regenerar.

## Compatibilidad y atribuciones

- No se eliminan las atribuciones legales de Cherry Studio ni los logotipos de proveedores externos.
- Los recursos de identidad de Cherry Studio se sustituyen solo en las ubicaciones de identidad de la aplicación; el resto de assets (proveedores, mini-apps, iconos de modelos, etc.) se conservan.
- Si una actualización de upstream sobrescribe recursos de `build/` o `src/renderer/assets/images/logo.png`, volver a ejecutar el generador y comprobar `git diff` para restaurar la identidad CHATSY.
