# CHATSY STUDIO — Seguridad y privacidad (v0.1.2)

Este documento conserva los controles aplicados en v0.1.0 y registra el endurecimiento de v0.1.2. Las pruebas de seguridad descritas se ejecutaron sobre el paquete Windows x64 0.1.2 en un perfil aislado; Linux real y la instalación en VM limpia siguen pendientes.

## Controles aplicados en v0.1.2

### Importación de avatar por URL (A-01)

- `profile.fetch_avatar_url` dejó el `fetch` directo y usa el flujo remoto endurecido: resolución y validación de destino público (bloqueo de loopback, redes privadas, link-local, metadatos y DNS rebinding), revalidación de cada redirección, límite de bytes en streaming y verificación de contenido real de imagen antes de transcodificar y almacenar localmente.
- Pruebas de `profile.test.ts` cubren URL a loopback, redirecciones no permitidas, tamaño excesivo, MIME/contenido falso, timeout y aceptación de imagen válida.

### Consentimiento de privacidad (M-01)

- En instalaciones nuevas la casilla de la bienvenida inicia desmarcada (`aria-checked="false"`, `data-state="unchecked"`) y `app.privacy.policy_version` no se registra sin acción afirmativa.
- Un consentimiento válido previo se conserva y no se renueva automáticamente; la recolección de datos (`app.privacy.data_collection.enabled`) sigue desactivada por defecto.
- Verificado en vivo en perfil nuevo: tras “Continuar sin configurar”, `app.privacy.policy_version = ""` y `app.privacy.data_collection.enabled = false`.

### Aislamiento de Cherry Cloud y CherryAI

- Eliminada la dependencia `@cherryinternal/accounts-portal` de `package.json` y `pnpm-lock.yaml`; ausente del paquete (`app.asar` inspeccionado).
- `CherryCloudService`, `CherryCloudNotificationService` y `OfficialRelayAccessService` dejaron de registrarse en `serviceRegistry`; los consumidores usan `getExisting` o comprueban disponibilidad. El portal de inicio de sesión (`portalSignIn`) resuelve como no disponible.
- Los proveedores gestionados `cherryai` y `cherryai-subscription` fallan cerrados con `ModelUnavailableError`; se retiraron los secretos de compilación y la firma HMAC heredada de CherryAI (`SignatureClient` exige credenciales explícitas).
- Handlers IPC de Cherry Cloud (estado, login, cancelación, planes, suscripción, cuenta, modelos, AMD, notificaciones) quedan inertes o en estado sin sesión; la UI de inicio de sesión, ofertas, cuotas y suscripciones quedó neutralizada.
- El deep link `cherry-cloud://` se ignora sin mostrar la ventana principal; `cherrystudio://` ya no se registra en el sistema operativo, instalador ni Linux (solo `chatsy://`).
- `ui.model_selector.cherryai_pinned` cambió su valor por defecto a `false`.

### Actualizador, catálogo remoto y puente legacy

- `CHATSY_APP_UPDATES_ENABLED = false` se mantiene; `RELEASE_HISTORY_URL` apunta a `https://updates.chatsy.invalid/release-history.json`, `builtinEndpoints()` devuelve `[]` y `ProviderRegistryUpdaterService` queda desactivado salvo bandera explícita de catálogo remoto.
- `electron-builder.yml` usa `publish: []`; los scripts `build:*` agregan `--publish never`; `after-pack.js` elimina `app-update.yml` y su blockmap del paquete; `resources/cherry-studio/release-history.json` queda excluido del empaquetado.
- `latest.yml` se sigue generando en `dist/` como metadato de empaquetado, pero la app no lo consume y no tiene actualizaciones habilitadas.
- `runLegacyUpgradeGate` ya no muestra ventanas de descarga/instalación de Cherry Studio ni consulta orígenes remotos; solo conserva la recuperación local de bandeja para portables interrumpidos (`portableTrayRestore`).
- Región/edición se resuelven localmente por locale del sistema; sin consultas a servicios Cherry.

### Anuncios oficiales y provisión de runtimes

- `app.notification.center.official.enabled` tiene valor por defecto `false`; `ChatsyOfficialAnnouncementDisableSeeder` desactiva el valor heredado activo en perfiles existentes.
- `CHATSY_AUTO_RUNTIME_PROVISIONING_ENABLED = false`: PowerShell y Claude Code no descargan/instalan runtimes automáticamente al iniciar; requieren acción explícita.

### Red, corrector ortográfico y sesiones

- La preferencia de spellcheck se aplica también a las sesiones de partición restringidas (`html-artifact-preview`, `agent-browser`, `agent-dev-preview`, `agent-html-artifact`) y a `persist:webview`, evitando la descarga automática del diccionario de Chromium cuando el corrector está desactivado (por defecto).
- Verificación en vivo del paquete 0.1.2 (42 s, proxy local + sondeo netstat de todos los procesos): 0 solicitudes al proxy, 0 conexiones remotas y 0 archivos `.bdic`; se capturó previamente que el binario anterior solicitaba `https://redirector.gvt1.com/edgedl/chrome/dict/en-us-10-2.bdic`, ya eliminado.

### Empaquetado e identidad

- `package.json` y ejecutables usan identidad propia: `name: chatsy-studio`, versión `0.1.2`, `author: CHATSY STUDIO`, licencia `AGPL-3.0-or-later`, copyright CHATSY STUDIO y descripción propia; `ProductName`/`CompanyName`/`LegalCopyright` CHATSY STUDIO en setup, portable y ejecutable.
- `CHATSY_VERSION` actualizada a `0.1.2`.
- `pnpm chatsy:artifacts:check` valida el conjunto empaquetado: 14 marcadores prohibidos ausentes (incluidos secretos y hosts Cherry Cloud), 20,099 entradas en `app.asar`, 4,553 archivos de texto inspeccionados; `app-update.yml`, `release-history.json` y `@cherryinternal/accounts-portal` ausentes.

### Verificación ejecutada en v0.1.2

- `pnpm build` (incluye typecheck de todo el workspace): OK; `pnpm typecheck:node` y `pnpm typecheck:web`: OK.
- Pruebas dirigidas: 24 archivos / 698 pruebas de la misión + `WebviewService` (37) = todas en verde; incluye `profile.test.ts` (SSRF), onboarding/privacidad, defaults independientes, aislamiento Cherry Cloud, seeder de anuncios, empaquetado y componentes renderer.
- Checks CHATSY: `chatsy:i18n:check` (7,775/425 claves), `chatsy:branding:check` (46 assets/19 recursos), `chatsy:providers:check`, `chatsy:artifacts:check`: OK.
- Pruebas en vivo del paquete Windows x64 (unpacked, migración y portable): bienvenida es-MX, privacidad desmarcada, perfil y avatar con bloqueo SSRF, conversación duplicada, defaults neutrales, anuncios/actualizaciones desactivados y `externalResources: []`; red sin conexiones remotas.
- Artefactos en `dist/` con hashes en `dist/SHA256SUMS.txt`; setup y portable `NotSigned`.

## Controles aplicados en v0.1.0 (histórico)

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

- `LoggerService` redacta mensajes/stacks de error y claves sensibles en objetos de log (`apiKey`, `token`, `secret`, `auth`, `password`, `cookie`, `session`, `env`, `args`, etc.) usando `isSensitiveKey`/`REDACTED` de `src/shared/utils/redaction.ts`.
- `sanitizeSentryEvent` sigue siendo la segunda capa de sanitización (aunque Sentry está desactivado).
- Los logs de consola de desarrollo no se persistían y se mantienen; los logs a archivo sí pasan por el sanitizador.
- Recomendación: no compartir logs en bruto sin revisión; pueden contener rutas, prompts o metadatos de usuario aunque las credenciales conocidas estén redactadas.

### Autenticación

- No se modificaron los flujos oficiales OAuth/OIDC/PKCE/loopback, device flow, API keys, IAM ni la sesión de proveedores; se conservan tal cual para no romper inicios de sesión existentes.
- **Nota v0.1.2:** Cherry Cloud/CherryAI dejaron de estar disponibles en CHATSY STUDIO; proveedores externos como CherryIN siguen siendo opcionales si el usuario los configura. El acceso remoto directo (LAN/VPN) y el relay personalizado/self-hosted no se tocaron.

### Detecciones de antivirus / Norton

- Las detecciones de Norton se registran en `docs/chatsy/NORTON_DETECTIONS.md` con ejecutable afectado, procedencia, versión, hashes SHA-256, verificación contra la distribución oficial, operación que las provocó e impacto.
- No se desactiva Norton, no se modifican sus configuraciones automáticamente y no se crean exclusiones generales. Si un proceso legítimo resulta bloqueado, se informa al propietario y se continúa con las tareas no afectadas.
- Primera detección registrada: `IDP.HELU.PSE97` sobre `resources/binaries/win32-x64/rg.exe` (ripgrep 14.1.1), verificada íntegra contra el release oficial; falso positivo probable de detección conductual de línea de comandos desde PowerShell.

## Riesgos heredados y pendientes (estado tras v0.1.2)

1. **Credenciales de proveedores en SQLite en claro**: `user_provider.apiKeys` y `authConfig` se guardan como JSON en la base de datos local (sin cifrado por campo).
2. **Secretos de cliente en renderer**: algunos flujos OAuth de proveedores (p. ej. PPIO/AiHubMix) usan secretos embebidos en el renderer; no son secretos de servidor fuertes.
3. **`safeStorage` en Linux sin keyring**: Electron puede degradar a `basic_text`; los tokens locales quedan sin cifrado fuerte en sistemas sin keyring.
4. **Unified Gateway**: CORS abierto (`origin: true`) y gateway local por defecto en `23333`; el acceso remoto directo usa Noise XX y pairing, pero conviene revisar exposición en redes no confiables.
5. **Deep links**: solo se registra `chatsy://`; `cherrystudio://` únicamente se acepta por argv/CLI y `cherry-cloud://` se ignora. Persiste el broadcast por defecto de hosts desconocidos a todos los renderers (`TODO(security)` en `ProtocolService`); los hosts sensibles tienen manejo dedicado.
6. **Actualizaciones**: deshabilitadas y sin `app-update.yml` en el paquete hasta contar con canal propio firmado. No reutilizar el feed de Cherry ni relajar la verificación de firma.
7. **Dependencias**: Electron/Chromium y paquetes npm heredados de upstream pueden tener vulnerabilidades conocidas; se actualizarán con el ciclo de upstream o auditoría propia.
8. **Backups**: los backups locales/ZIP no están cifrados por defecto; su protección depende del destino (S3/WebDAV/Nutstore) y de las credenciales del usuario.
9. **Herramientas locales/agentes**: la ejecución de comandos y herramientas locales sigue las políticas de aprobación/sandbox existentes; la provisión automática de runtimes está desactivada por defecto.
10. **Sentry DSN heredado**: el DSN de Cherry permanece en el código pero es inalcanzable con `CHATSY_TELEMETRY_ENABLED = false`; si en el futuro se habilita telemetría, debe usarse un proyecto propio y consentimiento explícito.
11. **Observaciones menores B-01/B-02**: límite de UI de idioma preferido (80 vs 50 en `AgentLanguageSchema`) y etiquetas fijas en inglés/escape del contexto `<user_profile>` permanecen abiertas; este último solo aplica con `app.user.profile_context_enabled = true` (por defecto `false`).
12. **Firma y distribución**: artefactos Windows x64 `NotSigned`; falta instalar/desinstalar/actualizar en VM limpia y validar Linux x64 real (C-01/A-02).
