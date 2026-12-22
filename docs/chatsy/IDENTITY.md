# CHATSY STUDIO — Identidad de producto (v0.3.1)

## Valores oficiales

| Campo | Valor |
|---|---|
| Nombre visible | `CHATSY STUDIO` |
| Versión de producto | `0.3.1` (campo `version` de `package.json`; `CHATSY_VERSION`) |
| Versión upstream de referencia | `2.2.8` (`CHATSY_UPSTREAM_VERSION` en `src/shared/utils/constants.ts`) |
| `appId` | `com.chatsy.studio` |
| Identidad del paquete | `name: chatsy-studio`, `author: CHATSY STUDIO`, `license: AGPL-3.0-or-later`, `productName: CHATSY STUDIO` |
| Producto / ejecutable Windows | `CHATSY STUDIO` (`CHATSY STUDIO.exe`) |
| Distribución oficial Windows x64 | ZIP portable autocontenido `CHATSY-STUDIO-0.3.1-win-x64-portable.zip` (`win-unpacked` + `chatsy-portable.json`); sin instalador NSIS ni SFX |
| Ejecutable Linux | `chatsy-studio` (`chatsy-studio.desktop`) |
| GUID NSIS histórico v0.1.x | `9d3c3f64-2b7e-5b41-8f8d-7a1e6c9b2f30` (solo trazabilidad histórica; v0.2.0, v0.2.1, v0.2.2, v0.2.3, v0.2.4, v0.3.0 y v0.3.1 no generan instalador NSIS) |
| Protocolo principal | `chatsy://` (único registrado en el sistema operativo, instalador y `.desktop` Linux) |
| Protocolo heredado | `cherrystudio://` (ya no se registra; solo se acepta si llega por argv/CLI por compatibilidad) |
| Directorio de datos portable | `chatsy-data/` junto al ejecutable (`profile`, `home`, `config`, `credentials`, `logs`, `temp`, `backups`, `crashDumps`) |
| Directorio de datos no portable | `%APPDATA%\ChatsyStudio` / `~/.config/ChatsyStudio` (solo `win-unpacked` sin marcador o builds no oficiales) |
| Directorio de datos dev | `ChatsyStudioDev` (con `CS_DEV_USER_DATA_SUFFIX`) |
| Directorio CHATSY HOME (`cherry.*` interno) | Portable: `chatsy-data/home`; no portable: `~/.chatsy-studio` (directorio de datos de la app; **no** es el proveedor `chatsy-home`, que ya no se siembra por defecto) |
| Logs | Portable: `chatsy-data/logs`; no portable: `<userData>/logs` |
| Almacén de credenciales | Portable: `chatsy-data/credentials/vault.json` y `chatsy-data/credentials/backups/` |
| Autorizaciones Trusted Device (MISIÓN 020 / 020-B) | Fuera del perfil portable: `%APPDATA%\ChatsyStudio\trusted-devices` (Windows) o `<appData>/ChatsyStudio/trusted-devices`; opt-in explícito, no se copian con `chatsy-data/` y se bloquean/eliminan en modo portable estricto persistido |
| Identidad visual | `resources/chatsy-branding/` (ver su README y el generador) |

## Decisiones y límites

- Los nombres internos de paquetes (`@cherrystudio/*`), rutas de código, claves de i18n, nombres de proveedores/modelos y atribuciones legales de Cherry Studio se conservan.
- El formato de backups heredados (`appName: "Cherry Studio"`) se mantiene para no romper la restauración; los backups nuevos siguen usando el mismo formato.
- `com.chatsy.studio` es una identidad independiente: la app no comparte instalación, datos ni registro con Cherry Studio.
- Los recursos visuales de Cherry Studio usados como identidad de la app fueron sustituidos por la identidad oficial CHATSY en el commit `e462e59e21` (`feat(branding): implement official CHATSY visual identity`) y su cobertura se extendió a todas las ventanas Linux, ventanas de arranque, notificaciones y pantalla de actualización de base de datos. `pnpm chatsy:branding:check` verifica los recursos generados y detecta restauraciones accidentales desde upstream.
- v0.1.2 retiró el registro de `cherrystudio://`, el puente legacy de actualización de Cherry Studio y la integración Cherry Cloud/CherryAI (incluido `@cherryinternal/accounts-portal`); los callbacks `cherry-cloud` se ignoran.
- v0.2.0 convierte la distribución Windows x64 en ZIP portable autocontenido: detecta `chatsy-portable.json` (o `CHATSY_PORTABLE_ROOT` válido), redirige todos los datos persistentes a `chatsy-data/`, usa binarios integrados en sitio, deshabilita reubicación de perfil y no escribe Registro de Windows ni requiere administrador.
- v0.2.1 conserva la arquitectura ALWAYS PORTABLE e integra HOTFIX-001 Command Code GOAT SESSION, las correcciones de auditoría F-01/F-02/F-07, las mejoras de empaquetado F-03/F-04 y la corrección de localización/UTF-8 UNICODE-001; no cambia `appId`, protocolo, layout portable ni identidad visual.
- v0.2.2 consolida tres hotfixes sobre v0.2.1 sin cambios de `appId`, protocolo, layout portable, identidad visual ni autenticación: SiliconFlow global por defecto (`https://api.siliconflow.com` sin `/v1`) con `silicon-cn` regional opcional; detección de capacidades/modalidades desde metadatos oficiales de proveedores con la metadata oficial prioritaria sobre el catálogo estático y preservación de ajustes manuales; e identificación de CHATSY STUDIO en OpenRouter (`HTTP-Referer: https://github.com/doc-haz/chatsy-studio`, `X-OpenRouter-Title: CHATSY STUDIO` y `X-Title` como alias) solo para proveedores canónicos, manteniendo CHATSY HOME y proveedores personalizados independientes. El favicon propio de OpenRouter queda pendiente de acción del propietario/OpenRouter Support; no se inventó ningún dominio y el historial previo atribuido a Cherry Studio no se migra automáticamente.
- v0.2.3 consolida selectivamente 17 commits posteriores de Cherry Studio `main` (seguridad, privacidad, integridad de datos y compatibilidad) sin actualizar la versión upstream de referencia (`2.2.8`), sin merge de v2.2.9 y sin cambios de `appId`, protocolo, layout portable, identidad visual, formato del vault ni autenticación: toolchain Node 26.15.1 (CVE-2026-143945) y cross-spawn 7.1.2; enmascarado de tokens en logs; cadena de replay de media de herramientas con presupuesto multi-paso, `structuredContent` y sin rutas locales; cuarentena del staging de restauración; retención de backups por timestamp del nombre; escritura atómica con preservación de modo y seguimiento de symlinks; fallback de modelos locales saneado; validación estricta de prefijos HTTP; merge exacto de IDs con namespace; omisión de `tool_choice` huérfano; y aborto de tareas MCP al cerrar. El detalle y la matriz están en `UPSTREAM_ADOPTION_MATRIX.md` y `RELEASE_V023.md`.
- v0.3.0 incorpora el Native Updater para la distribución portable (motor HTTPS, SemVer/canales, firmas Ed25519, staging, journal transaccional, backup/rollback y health check) detrás de `CHATSY_APP_UPDATES_ENABLED = false`; sin activarlo ni publicar releases. Detalle en `NATIVE_UPDATER_IMPLEMENTATION.md`, `NATIVE_UPDATER_VALIDATION.md` y `RELEASE_V030.md`.
- v0.2.4 endurece la privacidad de logs (Basic/Bearer, cabeceras, PEM/ENCRYPTED PRIVATE KEY, Stripe, Slack, GitHub, Google OAuth/API, Azure SAS, URLs y prefijos de proveedores) y el replay MCP (solo `content` + `structuredContent`; sin metadatos superiores, rutas ni basenames de media ilegible), sin cambiar `appId`, protocolo, layout portable, identidad visual, vault ni autenticación. Detalle en `DIESEL_FINDINGS_RESOLUTION.md` y `RELEASE_V024.md`.
- v0.3.1 endurece el Native Updater sin activarlo: respaldo integral verificable de `chatsy-data` (archivos/directorios desconocidos, modos, SQLite/WAL/SHM), rollback completo con cuarentena en `recovery/`; frontera de confianza de producción sin variables de entorno de prueba ni override de feed/clave; estado anti-replay durable (`updates/state.json`, `maxHealthyVersion`, `minimumUpdaterVersion` aplicado antes de consumir el manifiesto); y helper que reautentica descriptor/manifiesto/paquete/ZIP y rechaza hardlinks, symlinks/reparse points y sustitutos del propio helper. `CHATSY_APP_UPDATES_ENABLED=false`; sin claves de producción ni push. Detalle en `DIESEL_UPDATER_FINDINGS_RESOLUTION.md`, `NATIVE_UPDATER_IMPLEMENTATION.md`, `NATIVE_UPDATER_VALIDATION.md` y `RELEASE_V031.md`.
- Los artefactos 0.2.x/v0.3.x (v0.2.0, v0.2.1, v0.2.2, v0.2.3, v0.2.4, v0.3.0 y v0.3.1) usan metadatos propios en el paquete y ejecutables (`ProductName`, `CompanyName`, `LegalCopyright`, `FileDescription`); el empaquetado excluye `release-history.json` y `app-update.yml`, conserva licencias de Electron/Chromium y de dependencias, e incluye `LICENSE`, `THIRD_PARTY_NOTICES.md`, documentación portable y `SHA256SUMS.txt` interno.
- Enlaces visibles de Ayuda/Acerca de, menú, actualizador, notificaciones y documentación se dirigen a canales CHATSY o referencias upstream explícitas, no a sitios comerciales CherryHQ/CherryAI (N-06).
- La licencia declarada es `AGPL-3.0-or-later`, coherente con `package.json`, `app.asar`, `LICENSE` (AGPLv3) y la documentación raíz; las atribuciones a Cherry Studio 2.2.8 se conservan.

## Localización es-MX

- Archivos independientes: `src/renderer/i18n/locales/es-mx.json` y `src/main/i18n/locales/es-mx.json`. `es-es.json` se conserva y, desde v0.2.1, se traducen las claves nuevas de CHATSY que habían quedado en inglés; las traducciones existentes no se sobrescriben. `pnpm chatsy:i18n:check` valida integridad UTF-8/Unicode y ausencia de corrupción por `?` en ambos locales españoles.
- `es-MX` es el idioma predeterminado en instalaciones nuevas (`app.language` default `'es-MX'`); `en-US` sigue disponible y todos los idiomas originales se conservan.
- La preferencia global de idioma de respuesta de asistentes (`agent.language`) se inicializa en `'Español de México'` y es configurable en Configuración → General; `null` sigue permitiendo "Seguir idioma de la conversación".
- Formatos regionales: `es-MX` se usa en `Intl.*` a través del código de idioma de la app y dayjs usa el locale `es-mx` (fechas, horas, números y moneda siguen las convenciones de México).
- Validación de cadenas nuevas/faltantes tras actualizar upstream: `pnpm chatsy:i18n:check` (y `pnpm i18n:check`, que valida paridad/orden de todos los catálogos).
- Web/PWA y Android: los recursos visuales están centralizados en `resources/chatsy-branding/generated/`; la integración en el repositorio Mobile queda para la misión correspondiente (no se modificó Mobile en la MISIÓN 002).
