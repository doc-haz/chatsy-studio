# CHATSY STUDIO — Identidad de producto (v0.1.2)

## Valores oficiales

| Campo | Valor |
|---|---|
| Nombre visible | `CHATSY STUDIO` |
| Versión de producto | `0.1.2` (campo `version` de `package.json`; `CHATSY_VERSION`) |
| Versión upstream de referencia | `2.2.8` (`CHATSY_UPSTREAM_VERSION` en `src/shared/utils/constants.ts`) |
| `appId` | `com.chatsy.studio` |
| Identidad del paquete | `name: chatsy-studio`, `author: CHATSY STUDIO`, `license: AGPL-3.0-or-later`, `productName: CHATSY STUDIO` |
| Producto / ejecutable Windows | `CHATSY STUDIO` |
| Ejecutable Linux | `chatsy-studio` (`chatsy-studio.desktop`) |
| Instalador NSIS GUID | `9d3c3f64-2b7e-5b41-8f8d-7a1e6c9b2f30` |
| Protocolo principal | `chatsy://` (único registrado en el sistema operativo, instalador y Linux) |
| Protocolo heredado | `cherrystudio://` (ya no se registra; solo se acepta si llega por argv/CLI por compatibilidad) |
| Directorio de datos empaquetado | `%APPDATA%\ChatsyStudio` / `~/.config/ChatsyStudio` |
| Directorio de datos dev | `ChatsyStudioDev` (con `CS_DEV_USER_DATA_SUFFIX`) |
| Directorio CHATSY HOME (`cherry.*` interno) | `~/.chatsy-studio` |
| Logs | `<userData>/logs` |
| Identidad visual | `resources/chatsy-branding/` (ver su README y el generador) |

## Decisiones y límites

- Los nombres internos de paquetes (`@cherrystudio/*`), rutas de código, claves de i18n, nombres de proveedores/modelos y atribuciones legales de Cherry Studio se conservan.
- El formato de backups heredados (`appName: "Cherry Studio"`) se mantiene para no romper la restauración; los backups nuevos siguen usando el mismo formato.
- `com.chatsy.studio` y el GUID NSIS son identidades independientes: la app no comparte instalación, datos ni registro con Cherry Studio.
- Los recursos visuales de Cherry Studio usados como identidad de la app fueron sustituidos por la identidad oficial CHATSY en el commit `e462e59e21` (`feat(branding): implement official CHATSY visual identity`) y su cobertura se extendió a todas las ventanas Linux, ventanas de arranque, notificaciones y pantalla de actualización de base de datos. `pnpm chatsy:branding:check` verifica los recursos generados y detecta restauraciones accidentales desde upstream.
- v0.1.2 retiró el registro de `cherrystudio://`, el puente legacy de actualización de Cherry Studio y la integración Cherry Cloud/CherryAI (incluido `@cherryinternal/accounts-portal`); los callbacks `cherry-cloud` se ignoran.
- Los artefactos 0.1.2 usan metadatos propios en el paquete y ejecutables (`ProductName`, `CompanyName`, `LegalCopyright`, `FileDescription`); el empaquetado excluye `release-history.json` y `app-update.yml`.

## Localización es-MX

- Archivos independientes: `src/renderer/i18n/locales/es-mx.json` (7775 claves) y `src/main/i18n/locales/es-mx.json` (425 claves). `es-es.json` de upstream no se modifica.
- `es-MX` es el idioma predeterminado en instalaciones nuevas (`app.language` default `'es-MX'`); `en-US` sigue disponible y todos los idiomas originales se conservan.
- La preferencia global de idioma de respuesta de asistentes (`agent.language`) se inicializa en `'Español de México'` y es configurable en Configuración → General; `null` sigue permitiendo "Seguir idioma de la conversación".
- Formatos regionales: `es-MX` se usa en `Intl.*` a través del código de idioma de la app y dayjs usa el locale `es-mx` (fechas, horas, números y moneda siguen las convenciones de México).
- Validación de cadenas nuevas/faltantes tras actualizar upstream: `pnpm chatsy:i18n:check` (y `pnpm i18n:check`, que valida paridad/orden de todos los catálogos).
- Web/PWA y Android: los recursos visuales están centralizados en `resources/chatsy-branding/generated/`; la integración en el repositorio Mobile queda para la misión correspondiente (no se modificó Mobile en MISIÓN 002).
