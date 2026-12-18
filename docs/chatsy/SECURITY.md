# CHATSY STUDIO v0.1.0 — Seguridad inicial

## Controles aplicados en v0.1.0

### Actualizaciones

- `CHATSY_APP_UPDATES_ENABLED = false` en `src/shared/utils/constants.ts`.
- `AppUpdaterService` no programa chequeos automáticos, no consulta el feed, no descarga, no instala y no obtiene historial/notas de releases de Cherry cuando la bandera está desactivada. `queryUpdateAvailability()` devuelve `unsupported`, `checkForUpdates()` no hace red y `getUpgradeReleaseNotes()` devuelve `unavailable` sin CORS/red.
- Preferencia `app.dist.auto_update.enabled` por defecto en `false` en instalaciones nuevas (`classification.json` → `preferenceSchemas.ts`).
- Eliminado el feed `https://releases.cherry-ai.com` de `electron-builder.yml` (`publish`). No se genera feed de actualización de Cherry en el paquete.
- `verifyUpdateCodeSignature` queda en `true` (antes `false`) para no dejar deshabilitada la verificación de firma de actualizaciones.
- `dev-app-update.yml` solo apunta a `127.0.0.1:3378` para desarrollo local; no hay feed Cherry en runtime.

### Telemetría y reportes

- `CHATSY_TELEMETRY_ENABLED = false` en `src/shared/utils/constants.ts`.
- Sentry main y renderer (`src/main/services/errorReporting/sentry.ts`, `src/renderer/services/sentry.ts`) no inicializan ni capturan eventos con la bandera desactivada; `ErrorReportingService.enabled` es `false` y su `onInit` no instala integraciones.
- `AnalyticsService` mantiene `desiredEnabled = false` aunque la preferencia de recolección esté activa; no crea cliente ni envía `trackAppLaunch`/`trackTokenUsage`/`trackAppUpdate`.
- Preferencia `app.privacy.data_collection.enabled` por defecto en `false` en instalaciones nuevas.
- Crash reporter local: `uploadToServer: false`, `submitURL: ''`; identidad `CHATSY STUDIO`. Los crash dumps quedan solo en disco local (`app.getPath('crashDumps')`).
- No se añadieron secretos de terceros ni credenciales a la configuración.

### Registro de credenciales

- `LoggerService` redacta mensajes/stacks de error y ahora también claves sensibles en objetos de log (`apiKey`, `token`, `secret`, `auth`, `password`, `cookie`, `session`, `env`, `args`, etc.) usando `isSensitiveKey`/`REDACTED` de `src/shared/utils/redaction.ts`.
- `sanitizeSentryEvent` sigue siendo la segunda capa de sanitización (aunque Sentry está desactivado).
- Los logs de consola de desarrollo no se persistían y se mantienen; los logs a archivo sí pasan por el sanitizador.
- Recomendación: no compartir logs en bruto sin revisión; pueden contener rutas, prompts o metadatos de usuario aunque las credenciales conocidas estén redactadas.

### Autenticación

- No se modificaron los flujos oficiales OAuth/OIDC/PKCE/loopback, device flow, API keys, IAM ni la sesión de proveedores; se conservan tal cual para no romper inicios de sesión existentes.
- Cherry Cloud/auth oficial se mantiene; el acceso remoto directo (LAN/VPN) y el relay personalizado/self-hosted no se tocaron.

### Detecciones de antivirus / Norton

- Las detecciones de Norton se registran en `docs/chatsy/NORTON_DETECTIONS.md` con ejecutable afectado, procedencia, versión, hashes SHA-256, verificación contra la distribución oficial, operación que las provocó e impacto.
- No se desactiva Norton, no se modifican sus configuraciones automáticamente y no se crean exclusiones generales. Si un proceso legítimo resulta bloqueado, se informa al propietario y se continúa con las tareas no afectadas.
- Primera detección registrada: `IDP.HELU.PSE97` sobre `resources/binaries/win32-x64/rg.exe` (ripgrep 14.1.1), verificada íntegra contra el release oficial; falso positivo probable de detección conductual de línea de comandos desde PowerShell.

## Riesgos heredados de Cherry Studio (documentados, no resueltos en v0.1.0)

1. **Credenciales de proveedores en SQLite en claro**: `user_provider.apiKeys` y `authConfig` se guardan como JSON en la base de datos local (sin cifrado por campo).
2. **Secretos de cliente en renderer**: algunos flujos OAuth de proveedores (p. ej. PPIO/AiHubMix) usan secretos embebidos en el renderer; no son secretos de servidor fuertes.
3. **`safeStorage` en Linux sin keyring**: Electron puede degradar a `basic_text`; los tokens locales quedan sin cifrado fuerte en sistemas sin keyring.
4. **Unified Gateway**: CORS abierto (`origin: true`) y gateway local por defecto en `23333`; el acceso remoto directo usa Noise XX y pairing, pero conviene revisar exposición en redes no confiables.
5. **Deep links**: `ProtocolService` aún hace broadcast por defecto de hosts desconocidos a todos los renderers (`TODO(security)` en el código); los hosts sensibles (`mcp`, `providers`, `navigate`, `oauth`, `cherry-cloud`) tienen manejo dedicado. Se conserva `cherrystudio://` como alias de callbacks oficiales.
6. **Actualizaciones**: deshabilitadas temporalmente hasta contar con canal propio firmado. No reutilizar el feed de Cherry ni relajar la verificación de firma.
7. **Dependencias**: Electron/Chromium y paquetes npm heredados de upstream pueden tener vulnerabilidades conocidas; se actualizarán con el ciclo de upstream o auditoría propia.
8. **Backups**: los backups locales/ZIP no están cifrados por defecto; su protección depende del destino (S3/WebDAV/Nutstore) y de las credenciales del usuario.
9. **Herramientas locales/agentes**: la ejecución de comandos y herramientas locales sigue las políticas de aprobación/sandbox existentes; no se desactivó ningún mecanismo de seguridad para compilar.
10. **Sentry DSN heredado**: el DSN de Cherry permanece en el código pero es inalcanzable con `CHATSY_TELEMETRY_ENABLED = false`; si en el futuro se habilita telemetría, debe usarse un proyecto propio y consentimiento explícito.

## Verificación ejecutada

- `pnpm typecheck:node` y `pnpm typecheck:web`: OK.
- Tests: `AppUpdaterService` (41), scheduler (7), notAvailable (8), `AnalyticsService` (15), `sentry` main (38), `sentryLog` (97), `crashTelemetry` (6), `LoggerService` (13), `preferenceSeeder` (4), renderer `sentry` (8), `prepareWindow` (8): todos en verde.
- Los tests de updater/telemetría habilitan explícitamente sus banderas con mocks; en producción las banderas están en `false`.
