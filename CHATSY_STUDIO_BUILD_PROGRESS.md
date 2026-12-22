# CHATSY STUDIO — BUILD PROGRESS (MISIONES 002–004)

- Fecha: 2026-12-17 (actualizado 2026-12-19)
- Rama de desarrollo: `chatsy-development`
- Repositorio: `C:\Azuara\Chatsy Studio` (Desktop)
- Prioridad de plataformas (enmienda): **Windows 11 x64 y Ubuntu Linux x64 a la misma prioridad desde v0.1.0**. Linux no se difiere. Ubuntu será el entorno principal de CHATSY HOME/servicios centrales. La validación Linux real queda pendiente (ver `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md`).
- Reglas permanentes: no push, no releases, no modificar Mobile, no modificar CHATSY HOME, no MAGI, no memoria compartida, no ocultar errores.

## Estado Git de línea base

- Rama: `chatsy-development`.
- Remotos: `origin` = `https://github.com/doc-haz/chatsy-studio.git`; `upstream` = `https://github.com/CherryHQ/cherry-studio.git`.
- Punto de recuperación: tag anotado `chatsy-baseline-20261217` en `5c56372b69` (documentación de auditoría).
- `git fetch --all --prune` ejecutado. `upstream/main` = `5b573a235d`.
- Merge de sincronización: `b9fe53ec59` (`merge: sync upstream/main 5b573a235d into chatsy-development`), sin conflictos (`merge-tree` limpio previamente verificado).
  - 16 commits de upstream, 364 archivos, +35134/-7666; incluye refactor de `plugin-sdk`/`plugins/github`/`plugins/vcs`, cambios en `src/main`/`src/renderer`, migración SQLite `0062_slow_query_indexes.sql` y `pnpm-lock.yaml`.
- Documentos de auditoría preservados en `docs/chatsy/`; `.commandcode/` excluido en `.git/info/exclude`.
- Mobile (`C:\Azuara\Chatsy Studio Mobile`): sin cambios; `git fetch` previo mostró 0/0.

## BLOQUE 1 — LÍNEA BASE (COMPLETADO)

- [x] Comprobar estado Git y remotos.
- [x] `git fetch` para estado real de upstream.
- [x] Revisar cambios recientes de upstream antes de integrarlos (listado, stat, archivos clave y `merge-tree` sin conflictos).
- [x] Preservar documentos de auditoría y configuraciones locales.
- [x] Crear punto de recuperación (`tag chatsy-baseline-20261217`).
- [x] Verificar versiones de Node, pnpm y dependencias:
  - Node del sistema: v24.24.0; Node exigido: `>=26.15.0 <27` (`engineStrict: true`).
  - `fnm` disponible; Node **v26.15.0** instalado en `%APPDATA%\fnm\node-versions\v26.15.0\installation` (incluye pnpm). PATH usado para builds: esa instalación primero.
  - pnpm `12.6.0`; Electron `45.2.2`; electron-vite `6.0.0`; electron-builder `26.15.6`; better-sqlite3 `13.0.3`; React `19.3.1`; TypeScript `5.9.3`.
  - `pnpm install --frozen-lockfile --offline` OK; `pnpm exec install-electron` → `electron.exe` presente, `electron --version` = `v45.2.2`; `pnpm rebuild:electron` → `✔ Rebuild Complete`; `pnpm download:binaries` descargó mise/bun/uv/rg/MinGit a `resources/binaries/win32-x64`.
- [x] Compilar Cherry Studio sin modificaciones funcionales:
  - `pnpm build` completo OK tras resolver el error de `dotenv-cli` (ver abajo): build de 35 runtimes + typecheck + electron-vite (main/preload/renderer) + utility processes + pi-acp.
  - Se compilaron addons nativos `native/external-app` y `terminal-scope` durante el build.
- [x] Ejecutar Cherry Studio sin modificaciones y registrar resultado:
  - Ejecución con perfil aislado (`CS_DEV_PROFILE_ROOT` en scratchpad) mediante `pnpm exec electron-vite dev`.
  - Logs: `Bootstrap Summary` con **119 servicios en 1185 ms** (106 whenReady, 7 background), `Window created` para `main` (dev server `http://localhost:5173/windows/main/index.html`) y `subWindow`; sin errores fatales; advertencias normales de arranque (incluye auto-heal de proveedores `cherryai`/`cherryai-subscription` en perfil nuevo).
  - Proceso detenido correctamente al terminar la prueba; sin procesos `electron.exe` residuales.
- [x] Errores encontrados y resolución:
  1. **`dotenv -- electron-vite build` falla en Windows con ruta con espacio** (`Cannot find module 'C:\Azuara\electron-vite\bin\electron-vite.js'`): `dotenv-cli`/`cross-spawn` rompe el shim `.CMD` cuando la ruta del repo contiene espacios (`Chatsy Studio`).
     - Resolución: nuevo wrapper cross-platform `scripts/chatsy/run-electron-vite.mjs` (carga `.env` con `dotenv` si existe, resuelve `electron-vite/bin/electron-vite.js` y lo lanza con `process.execPath` sin `.cmd`). Scripts `build`, `dev`, `dev:watch` y `debug` de `package.json` usan el wrapper. `pnpm build` verificado OK; `node scripts/chatsy/run-electron-vite.mjs --version` → `electron-vite/6.0.0 win32-x64 node-v26.15.0`.
  2. **`pnpm prepare:system-speech` falla** (`Visual Studio C++ x64 tools with ATL were not found`): VS 2022 Build Tools está instalado (MSVC 14.44.35207, C++ y Python 3.14 disponibles) pero falta el componente `Microsoft.VisualStudio.Component.VC.ATL`; el entorno no tiene permisos de administrador (`net session` → NOT_ADMIN) y no hay otra instalación de VS con ATL.
     - Impacto: el helper nativo SAPI `cherry-system-speech.exe` no se compila; la app inicia igualmente (el resto de funciones no depende de él). `pnpm dev` se detiene en `preview:system-speech` hasta instalar ATL.
     - Acción para el propietario (Windows): abrir Visual Studio Installer → Build Tools 2022 → Modificar → instalar "C++ ATL for latest v143 build tools (x86 & x64)" (`Microsoft.VisualStudio.Component.VC.ATL`), o ejecutar como administrador:
       `"C:\Program Files (x86)\Microsoft Visual Studio\Installer\setup.exe" modify --installPath "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools" --add Microsoft.VisualStudio.Component.VC.ATL --quiet --norestart`
     - **Resuelto 2026-12-18:** el propietario instaló `Microsoft.VisualStudio.Component.VC.ATL`; `vswhere` reconoce el componente, `atlbase.h` existe y `pnpm prepare:system-speech` termina con exit 0. Ver BLOQUE 6.
  3. Node del sistema es v24.24.0 (no cumple `engines`): se usa Node 26.15.0 de `fnm` anteponiendo su ruta al PATH. No se modificó la configuración global del sistema.
- [x] Comandos y hallazgos para Ubuntu/ROG Ally X: documentados en `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md` (pendiente de ejecución real).

### Comandos Windows usados (referencia)

```bat
set "PATH=%APPDATA%\fnm\node-versions\v26.15.0\installation;%PATH%"
pnpm install --frozen-lockfile
pnpm exec install-electron
pnpm rebuild:electron
pnpm download:binaries
pnpm build
set "CS_DEV_PROFILE_ROOT=C:\ruta\perfil-aislado"
node scripts/chatsy/run-electron-vite.mjs dev
```

## Enmienda — LOCALIZACIÓN ESPAÑOL DE MÉXICO (es-MX)

Requisito de aceptación de v0.1.0 (no mejora futura):
- es-MX como idioma **predeterminado** en instalaciones nuevas; inglés de EE. UU. como alternativa; conservar todos los idiomas originales de Cherry Studio.
- Traducción completa de la interfaz (menús, settings, notificaciones, errores, diálogos, onboarding) usando el sistema i18n existente, con archivos de localización independientes para `es-MX`; evitar español de España; formatos regionales de México (fecha, hora, números, moneda).
- Mantener intactos nombres oficiales de modelos, proveedores, protocolos y tecnologías.
- Aplicar a Desktop Windows, Desktop Linux, Web y posteriormente Android; permitir cambio de idioma en configuración.
- Preferencia configurable para que los asistentes respondan en es-MX por defecto.
- Detectar cadenas nuevas/faltantes tras cada actualización de upstream.
- No modificar los archivos de español existentes de upstream cuando sea posible crear una localización independiente.
- Estado: **COMPLETADO** (v0.1.0).
  - `src/renderer/i18n/locales/es-mx.json` (7730 claves) y `src/main/i18n/locales/es-mx.json` (425 claves), creados como archivos independientes; `es-es.json` de upstream intacto.
  - Adaptación a español de México (computadora, celular, mouse, video, costo, presionar, etc.), traducción de cadenas que seguían en inglés y sustitución del nombre visible por `CHATSY STUDIO`; nombres oficiales de modelos/proveedores/protocolos conservados.
  - `es-MX` añadido a `LanguageVarious`, selector de idioma, resolver de renderer/main, loader perezoso, dayjs `es-mx`, emojis, OCR, categorías de marketplace y ventana de reubicación.
  - Defaults: `app.language` = `'es-MX'` y `agent.language` = `'Español de México'` en las fuentes de preferencias (`classification.json` / `target-key-definitions.json`), con soporte `nullable` en el generador para conservar `| null` (p. ej. "Seguir idioma de la conversación"). `getLanguage` cae a `defaultAppLanguage` (`es-MX`) si no hay preferencia.
  - Validación: `pnpm chatsy:i18n:check` OK (renderer 7730/7730, main 425/425); `pnpm exec tsx scripts/i18n-check.ts` OK (165,739 traducciones).
  - Tests: `OnboardingPage`, `RelocationApp`, `ExtensionsSourcesPage`, `resolver.test`, `GeneralSettings`, `AgentLanguageField`, `agentLanguage`, `AboutSettings`, `main i18n` y pruebas de identidad ajustadas pasan.

## BLOQUE 2 — IDENTIDAD CHATSY STUDIO (COMPLETADO)

- [x] **Identidad visual oficial CHATSY** — commit `e462e59e21` (`feat(branding): implement official CHATSY visual identity`): 69 archivos, imagen maestra preservada, PNG 16–1024, ICO multirresolución, ICNS, favicon web, PWA 192/512 + maskable, Android adaptativo por densidad, bandeja monocromática, generador reproducible y README.
- [x] **Nombre visible** `CHATSY STUDIO`: catálogos en-US y es-MX, títulos de ventanas HTML, About, onboarding, bandeja, diálogos/ventanas propias y textos de identidad seleccionados (MCP, API Gateway, OAuth, exportación). Sin reemplazos globales indiscriminados de nombres internos/atribuciones.
- [x] **Versión de producto** `0.1.0` en `package.json`; versión upstream de referencia `2.2.8` conservada en `src/shared/utils/constants.ts` y documentada en `docs/chatsy/IDENTITY.md`.
- [x] **Identidad independiente**: `appId` `com.chatsy.studio` (`electron-builder.yml` + `appEdition.ts`), GUID NSIS propio, `productName` `CHATSY STUDIO`, ejecutable Windows `CHATSY STUDIO`, Linux `chatsy-studio` (`chatsy-studio.desktop`, `StartupWMClass: chatsy-studio`).
- [x] **Directorio de datos independiente**: userData `ChatsyStudio` (dev `ChatsyStudioDev`), logs en `<userData>/logs`, CHATSY home `~/.chatsy-studio`; sin tocar datos existentes de Cherry Studio. Portable conserva `data/` junto al ejecutable.
- [x] **Protocolo propio**: `chatsy://` registrado (electron-builder, Linux mimeTypes, desktop file de AppImage y `ProtocolService`); `cherrystudio://` queda registrado como alias heredado para callbacks OAuth existentes.
- [x] **Iconos en Windows/Linux**: reemplazados `build/icon.*`, `build/icons/*`, `build/tray_icon*`, logo del renderer y favicon; temas claros/oscuros compatibles (variantes monocromáticas de bandeja).
- [x] **Cobertura completa de identidad visual (enmienda)**: icono CHATSY en todas las ventanas gestionadas y de arranque en Linux (`src/main/utils/appIcon.ts`), icono en notificaciones (`NotificationService`), pantalla de actualización de base de datos con marca CHATSY (sustituye `pixel-cherries.png`), pantalla de carga/Acerca sin recorte circular, glifos monocromáticos de bandeja limpios y verificación reproducible `pnpm chatsy:branding:check` (46 recursos generados, 19 destinos) para detectar restauraciones accidentales desde upstream.
- [x] **es-MX** como requisito de aceptación: ver sección de la enmienda arriba. `docs/chatsy/IDENTITY.md` resume valores y decisiones.
- [ ] Pendiente opcional: otros idiomas originales (distintos de es-MX/en-US/es-ES) conservan las cadenas de nombre de producto de upstream; no se tocaron para minimizar conflictos.
- Verificación: `pnpm typecheck:node` OK; `pnpm typecheck:web` OK; `pnpm i18n:check` OK; `pnpm chatsy:i18n:check` OK; tests dirigidos de rutas/identidad/i18n/preferencias/onboarding pasan. Nota: `moveToTrash.test.ts` falla en este Windows por `EPERM` al crear symlinks (restricción del entorno, no del cambio).

## BLOQUE 3 — RETIRADA COMERCIAL (COMPLETADO)

- [x] Eliminados recordatorios y adopción automática de planes comerciales:
  - `MainApp.tsx` ya no invoca `useCherryCloudSubscriptionReminder` (sin toast de activación de plan ni adopción automática del modelo por defecto).
  - IPC `cherry_cloud.default_model.adopt` devuelve `false` (no adopta modelos de planes comerciales aunque se invoque).
  - `UserAccountMenu` sin punto/descripción de "suscribirse"; `UserAccountPanel` sin fila de suscripción, plan, cuota promocional ni portal de planes; se conserva identidad de cuenta, login oficial CN y menú de notificaciones/apariencia/ayuda/settings.
  - `ProfileSettings` ya no muestra `SubscriptionSettings`; la ruta `/settings/subscription` sigue redirigiendo a `/settings/profile` y el componente queda sin render (reversible).
  - `CherryCloudModelSelector`: por defecto oculta ofertas de planes pagados; conserva ofertas gratuitas de CherryAI (sign-in) y AMD. `false` explícito sigue ocultando todas las filas bloqueadas (painters/knowledge/config); `true` queda como opt-in para pruebas. `ModelSettings` dejó de activar planes pagados.
  - `CherryCloudQuotaNotice`: sin botón "ir a suscribirse" ni "ver uso" de plan; conserva mensaje de cuota, login de CherryAI gratuito, entrada AMD gratuita y cambio de modelo.
  - `ProviderQuotaNotice`: aviso genérico de cuota de proveedor con cambio de modelo; eliminada la promoción de plan CherryAI.
  - Conexión remota: eliminados botones "ver planes" (`RemoteConnectionSettings` / `RemoteRelaySettings`); se conservan acceso directo LAN/VPN, relay personalizado/self-hosted, login y estado de entitlement sin CTA comercial.
- [x] Conservado: proveedores externos, feeds/suscripciones de Skills, cuota genérica, autenticación oficial, acceso remoto directo y CherryAI gratuito cuando aplique. No se intenta evadir entitlements ni restricciones de servicios comerciales.
- [x] Tests actualizados para la UI sin promociones: `UserAccountPanel`, `CherryCloudModelSelector`, `useCherryCloudModelSelectorData`, `CherryCloudQuotaNotice`, `ProviderQuotaNotice`, `ProfileSettings`, `ShellTabBarActions`, `Sidebar`, `DeviceConnectionsSettings`, `ModelSettings`, `ChatComposer` (204), `AgentComposer` (198), `MainApp`. Todos en verde.
- Nota: `CherryCloudNotificationService` (recordatorios de renovación/suscripción) ya estaba restringido a edición CN por upstream; la edición de CHATSY es global. `SubscriptionSettings.tsx` queda sin uso para no perder código reversible.

## BLOQUE 4 — SEGURIDAD INICIAL (COMPLETADO)

- [x] Actualizaciones de Cherry bloqueadas/deshabilitadas:
  - `CHATSY_APP_UPDATES_ENABLED = false`; `AppUpdaterService` sin chequeo automático, sin red, sin descarga/instalación ni historial de releases cuando está desactivado; `quitAndInstall` no-op.
  - `app.dist.auto_update.enabled` default `false`; eliminado `publish` (`releases.cherry-ai.com`) de `electron-builder.yml`; `verifyUpdateCodeSignature` restaurado a `true`.
  - `queryUpdateAvailability()` → `unsupported`; `getUpgradeReleaseNotes()` → `unavailable` sin red; doctor/runtime no contactan el feed Cherry.
- [x] Telemetría/reportes a Cherry deshabilitados:
  - `CHATSY_TELEMETRY_ENABLED = false`; Sentry main/renderer no inicializan ni capturan; `ErrorReportingService` deshabilitado; `AnalyticsService` no activa cliente aunque la preferencia esté marcada; `app.privacy.data_collection.enabled` default `false`.
  - Crash reporter local con `uploadToServer: false` y sin `submitURL`, identidad CHATSY STUDIO.
- [x] Credenciales: `LoggerService` ahora redacta claves sensibles en objetos de log (`isSensitiveKey`/`REDACTED`) además de mensajes/stacks; sin secretos nuevos; auth oficial intacta.
- [x] Documento `docs/chatsy/SECURITY.md` con controles aplicados y riesgos heredados (SQLite en claro, secretos en renderer, safeStorage Linux, CORS/gateway, deep links, backups, dependencias, DSN heredado).
- Verificación: `pnpm typecheck:node`/`web` OK; tests updater/scheduler/notAvailable/Analytics/Sentry/SentryLog/LoggerService/crashTelemetry/preferenceSeeder/renderer Sentry/prepareWindow OK (380+ pruebas).

## BLOQUE 5 — PROVEEDORES (COMPLETADO — validación sin credenciales; pruebas en vivo pendientes del propietario)

- [x] Inventario y verificación reproducible con `pnpm chatsy:providers:check` (`scripts/chatsy/check-providers.mjs`):
  - 70 proveedores; 43 con endpoints OpenAI-compatible.
  - `commandcode` (Command Code): OpenAI-compatible/Anthropic/Responses en `https://api.commandcode.ai/provider/v1`; preset ACP existente `command-code` (`command-code acp`, env `COMMAND_CODE_API_KEY`); 0 modelos empaquetados (usar API `/models` o añadir manualmente).
  - `opencode` (OpenCode Go): OpenAI-compatible/Anthropic/Responses en `https://opencode.ai/zen/go/v1`; 67 modelos con contratos de razonamiento; paquete ACP `@cherrystudio/agent-runtime-opencode-acp` y preset/CLI existentes.
  - Creación de proveedor personalizado existente soporta OpenAI Chat Completions/Responses/Anthropic/Google; válida URLs.
- [x] No se crearon adaptadores nuevos ni se modificó CHATSY HOME; no se pidieron ni guardaron credenciales reales.
- [x] Tests ejecutados (sin red/credenciales): suite main de proveedores/streaming/razonamiento/herramientas/cancelación/ACP 1011 passed + 18 skipped; renderer `customProviderCreation` + `ProviderApiOptionsDrawer` 27 passed; shared `codeCliTools` 6 passed. Ajuste menor: `CodeCliService.test` compara mensaje localizado con `t(...)` por default es-MX.
- [x] Documento `docs/chatsy/PROVIDERS_VALIDATION.md` con inventario, evidencia y checklist de pruebas en vivo con credenciales del propietario (CHATSY HOME OpenAI-compatible, Command Code API+ACP, OpenCode API+ACP, streaming/razonamiento/herramientas/cancelación/selección de modelos). No se declaran pruebas en vivo no ejecutadas.

## BLOQUE 6 — COMPILACIÓN Y ENTREGA (COMPLETADO EN WINDOWS x64 — 2026-12-18; LINUX/ROG ALLY X Y PRUEBAS EN VIVO PENDIENTES)

- [x] Metadatos de versión 0.1.0:
  - `electron-builder.yml`: notas de release CHATSY STUDIO 0.1.0 (sin contenido comercial de Cherry), `npmRebuild: false` para evitar doble reconstrucción nativa (`before-pack.js` ya reconstruye `better-sqlite3`); sin feed `publish`.
  - `resources/cherry-studio/release-history.json`: entrada 0.1.0 al inicio; JSON válido.
  - `CHANGELOG.md`: changelog 0.1.0 con identidad, localización es-MX, retirada comercial, seguridad inicial, proveedores/agentes y pendientes conocidos.
- [x] Compilación local con Node 26.15.0: `pnpm build` exit 0 y `out/` regenerado (main, preload, renderer, utility-process, pi-acp); `pnpm typecheck` completo OK.
- [x] Verificaciones: `pnpm chatsy:branding:check` (46 assets y 19 recursos), `pnpm chatsy:i18n:check` (es-MX: 7730 claves renderer y 425 main), `pnpm chatsy:providers:check` (70 proveedores, 43 OpenAI-compatible), `oxlint` sobre hooks de empaquetado (0 errores/0 warnings), `oxfmt --check` OK y JSON de `release-history.json` válido.
- [x] **Resolución de ATL y empaquetado actualizado (2026-12-18)**:
  - El propietario instaló `Microsoft.VisualStudio.Component.VC.ATL`; `vswhere` reconoce el componente y `atlbase.h` existe. `pnpm prepare:system-speech` exit 0 → `native/system-speech/dist/native/win32-x64/cherry-system-speech.exe` (349,696 bytes, SHA-256 `f40771d19b281f299fb4bb652aa0e9887b41c042944e9e4b16050c44496de356`); copia empaquetada en `dist/win-unpacked/resources/system-speech/cherry-system-speech.exe` con SHA-256 idéntico.
  - `pnpm run build` exit 0 (main/preload/renderer/utility-process/pi-acp; typecheck integrado) y `pnpm exec electron-builder --win --x64` exit 0; artefactos regenerados el 2026-12-18 desde HEAD `3567ed8fe8` (sin cambios funcionales posteriores; solo documentación). Los artefactos obsoletos de `dist/` fueron reemplazados.
  - **Instalador Windows x64:** `dist/CHATSY-STUDIO-0.1.0-win-x64-setup.exe` — 334,795,344 bytes — SHA-256 `67fbf4680a4c9a4f3cba8e54d594831c8079dfecfeb7c07d1086682ed1d2138b`.
  - **Portable Windows x64:** `dist/CHATSY-STUDIO-0.1.0-win-x64-portable.exe` — 334,263,491 bytes — SHA-256 `ca64e5067ed7ca46c841a8af874c0234e795aff4637825f3799a4e9a15d03808`.
  - Blockmap: `dist/CHATSY-STUDIO-0.1.0-win-x64-setup.exe.blockmap` — 349,689 bytes — SHA-256 `284c800a05873b9e95e45f74fc790c0699b562d618cc9796ea7abba123dc3104`; `dist/latest.yml` — 2,564 bytes — SHA-256 `ce0e775f8b27b78902221af55e691acf69748c9837be5b0ab4000e1e01011ceb` (SHA-512 de `latest.yml` coincide con el SHA-512 real del setup; generado localmente, sin publicar; actualizaciones deshabilitadas). `dist/SHA256SUMS.txt` generado con hashes de los artefactos finales.
  - Firma Authenticode de setup/portable/unpacked: `NotSigned` (sin certificado configurado; no se falsificó ninguna firma ni se relajó la verificación de actualizaciones; pendiente de certificado si el propietario lo decide).
  - **Verificación de identidad visual del paquete:**
    - `pnpm chatsy:branding:check` (repetido tras empaquetar): 46 assets y 19 recursos OK (exit 0).
    - Iconos extraídos de `CHATSY STUDIO.exe`, setup y portable: 32×32, todos con la C estilizada azul/cian/violeta y núcleo central de CHATSY (inspección visual; sin icono heredado de Cherry Studio).
    - `app.asar` empaquetado: coinciden SHA-256 con origen `build/icon.png`, `logo.png`, `chatsy-mark`, `favicon.ico`, `tray_icon*.png` e imagen maestra; incluye `resources/chatsy-branding` y el chunk `es-mx-CoibYqqF.js`.
    - Metadatos del ejecutable empaquetado: `ProductName=CHATSY STUDIO`, `FileDescription=CHATSY STUDIO`, `ProductVersion=0.1.0`; título de ventana y `document.title` = `CHATSY STUDIO`. Se conservan las atribuciones legales de Cherry Studio en `package.json`/licencias (no se modificaron). Nota: los instaladores/portable muestran `ProductName=CHATSY STUDIO` y `ProductVersion=0.1.0`, pero conservan el `FileDescription` heredado de `package.json` (`A powerful AI assistant for producer.`); se documenta para revisión sin cambiar metadatos funcionales en esta entrega.
  - **Verificación del español de México (empaquetado):**
    - `pnpm chatsy:i18n:check` (repetido tras empaquetar): `[renderer] es-MX OK: 7730 keys, complete and translated` y `[main] es-MX OK: 425 keys, complete and translated` (exit 0).
    - Perfil nuevo de la app empaquetada (unpacked y portable): `document.documentElement.lang = es-MX`; UI de bienvenida en español mexicano visible (“Español de México”, “Bienvenido a CHATSY STUDIO”, “Conecta un proveedor para activar tu estación de trabajo de IA todo en uno”, etc.).
    - SQLite del perfil de prueba (`Data/cherrystudio.sqlite`, 84 tablas): `app.language = "es-MX"` y `agent.language = "Español de México"`, tanto en unpacked como en portable.
  - **Prueba de inicio de la aplicación empaquetada:**
    - `dist/win-unpacked/CHATSY STUDIO.exe` con `PORTABLE_EXECUTABLE_DIR` apuntando a perfil temporal aislado: ventana `CHATSY STUDIO` visible y respondiendo; `Bootstrap complete (544–565 ms)`, migración SQLite OK, 6 skills integradas instaladas, 106 servicios `whenReady`; sin errores fatales; CDP local devolvió `title=CHATSY STUDIO`, `lang=es-MX` y texto de bienvenida; captura de pantalla revisada visualmente. Procesos detenidos sin residuos.
    - `dist/CHATSY-STUDIO-0.1.0-win-x64-portable.exe` copiado a directorio temporal y ejecutado con datos junto al portable (`data/`): extracción y arranque OK; `title=CHATSY STUDIO`, `lang=es-MX`, misma bienvenida; `Bootstrap complete (902.971 ms)`; DB con `app.language=es-MX` y `agent.language=Español de México`; procesos detenidos.
    - El instalador NSIS se generó y verificó (icono, metadatos, SHA-256/SHA-512); **no se ejecutó la instalación/desinstalación real para no modificar el sistema sin autorización**; queda para un entorno de revisión seguro.
  - Logs de prueba conservados en el scratchpad de la sesión; se verificó que los perfiles de usuario no existían antes de las pruebas y se limpiaron los directorios temporales creados por ellas.
- [x] Instrucciones reproducibles para Ubuntu x64 en ROG Ally X actualizadas en `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md` (requisitos, build, empaquetado AppImage/deb/rpm, identidad visual, es-MX, arranque aislado, hashes y evidencia). La validación Linux real sigue pendiente y no se declara Linux validado.
- [ ] Validación Linux real (AppImage/deb/rpm, X11/Wayland, acceso remoto, gateway) en Ubuntu/ROG Ally X: pendiente según `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md`; no se declara Linux validado.
- [ ] Pruebas en vivo de proveedores con credenciales del propietario (CHATSY HOME, Command Code, OpenCode): pendientes según BLOQUE 5; no ejecutadas ni declaradas.
- [x] Sin push, sin release publicado y sin cambios en Mobile, CHATSY HOME ni MAGI.

## Enmienda — DETECCIONES DE NORTON (DOCUMENTADO)

- [x] Registro en `docs/chatsy/NORTON_DETECTIONS.md`: alerta `IDP.HELU.PSE97` (detectada 28/11/2026 16:43, último uso 17/12/2026 21:23, estado Reparado); actividad `powershell.exe` → `resources/binaries/win32-x64/rg.exe`, `__PSSCRIPTPOLICYTEST_TLFGCQ2U.HCV.PS1` eliminado y hash `14E086393D14A1FCF18F12BF8A154879` eliminado.
- [x] Ejecutable afectado, procedencia y versión: `rg.exe` (ripgrep 14.1.1, rev 4649aa9700) empaquetado por `scripts/download-binaries.js` desde el release oficial BurntSushi/ripgrep; SHA-256 del proyecto y caché `f162b54de2adfc72d78adb1dbada2dedda111ae0a5e2f6e9500f4f909664c5d2`; MD5 informativo `221254977da4eec7b09733b68df6c15e`; tamaño 5,407,744 bytes; Authenticode `NotSigned`.
- [x] Verificación de integridad contra distribución oficial (2026-12-18): ZIP oficial `ripgrep-14.1.1-x86_64-pc-windows-msvc.zip` con SHA-256 `d0f534024c42afd6cb4d38907c25cd2b249b79bbe6cc1dbee8e3e37c2b6e25a1` (coincide con el valor fijado en el script) y `rg.exe` extraído con SHA-256 idéntico al del proyecto y la caché; resultado: íntegro.
- [x] Operación identificada: búsqueda de texto con el `rg.exe` del proyecto lanzada desde PowerShell durante la sesión de desarrollo (coincide con el último uso reportado); el `.ps1` temporal es la sonda estándar de política de ejecución de PowerShell, no pertenece al repositorio, y no existe código del proyecto que invoque PowerShell para lanzar `rg`.
- [x] Interrupción/evaluación: Norton terminó los procesos y eliminó el archivo temporal/hash asociado; `rg.exe` permanece en proyecto y caché. Falso positivo probable de detección conductual de línea de comandos; no se confirmó compromiso. Documentada la acción del propietario para recurrencia o cuarentena (restaurar o `pnpm download:binaries` y verificar SHA-256).
- [x] No se desactivó Norton, no se modificó su configuración y no se establecieron exclusiones generales; las tareas no afectadas continuaron (`pnpm build`, `pnpm typecheck`, checks CHATSY).

## Registro de cambios propios (para sincronización upstream)

| Archivo | Motivo | Test/verificación |
|---|---|---|
| `scripts/chatsy/run-electron-vite.mjs` (nuevo) | Evitar fallo de `dotenv-cli`/`cross-spawn` con rutas Windows con espacio; wrapper cross-platform que carga `.env` y lanza `electron-vite` con `node`. | `node scripts/chatsy/run-electron-vite.mjs --version`; `pnpm build` completo. |
| `package.json` (scripts `build`, `dev`, `dev:watch`, `debug`) | Usar el wrapper anterior solo en invocaciones a `electron-vite`; resto de scripts intactos. | `pnpm build` OK; `pnpm exec electron-vite dev`/wrapper dev probado. |
| `resources/chatsy-branding/**`, `scripts/chatsy/generate-branding-assets.mjs`, `build/icon*`, `build/icons/*`, `build/logo.png`, `build/tray_icon*`, `src/renderer/assets/images/logo.png`, `src/renderer/assets/images/favicon.ico`, `src/renderer/windows/main/index.html` | Identidad visual oficial CHATSY centralizada y generador reproducible. | Commit `e462e59e21`; validación ICO/ICNS/PNG y build de renderer. |
| `electron-builder.yml`, `package.json`, `src/main/utils/appEdition.ts`, `src/main/core/paths/constants.ts`, `src/main/core/preboot/userDataLocation.ts`, `src/main/main.ts`, `src/main/services/protocol/ProtocolService.ts`, títulos/alt/textos visibles de identidad | Identidad independiente CHATSY STUDIO v0.1.0 (appId, datos, protocolo, nombres, versión). | Typecheck node/web OK; tests rutas/ProtocolService/appEdition/i18n pasan. |
| `src/{renderer,main}/i18n/locales/es-mx.json`, `en-us.json` (nombre), resolvers/listas de idioma, `scripts/data-classify/**`, `preferenceSchemas.ts`, `AgentLanguageField`/presets, mapas emoji/marketplace/OCR, `scripts/chatsy/check-es-mx-i18n.mjs`, `docs/chatsy/IDENTITY.md` | Localización es-MX completa, default es-MX, preferencia de respuesta de asistentes y detección de faltantes. | `pnpm i18n:check` OK; `pnpm chatsy:i18n:check` OK; typecheck y tests dirigidos OK. |
| `docs/chatsy/NORTON_DETECTIONS.md`, `docs/chatsy/SECURITY.md`, `CHANGELOG.md` | Registro de detección de Norton y política de manejo sin desactivar protecciones ni crear exclusiones; integridad de `rg.exe` verificada contra release oficial. | ZIP oficial y `rg.exe` SHA-256 coinciden con proyecto/caché; JSON, oxlint y build OK. |
| `electron-builder.yml` (releaseNotes CHATSY 0.1.0 y `npmRebuild: false`), `resources/cherry-studio/release-history.json`, `CHANGELOG.md` | Metadatos de entrega CHATSY STUDIO 0.1.0 y evitar doble rebuild nativo en empaquetado. | `pnpm build`, `pnpm typecheck`, oxfmt/oxlint y JSON OK; empaquetado final completado 2026-12-18 (ver BLOQUE 6). |
| `CHATSY_STUDIO_BUILD_PROGRESS.md`, `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md` | Registro de resultados del empaquetado Windows x64 (instalador, portable, identidad visual, es-MX, arranque, hashes) y guía reproducible de compilación/validación para Ubuntu x64 en ROG Ally X. | `pnpm chatsy:branding:check` (46/19), `pnpm chatsy:i18n:check` (7730/425), arranque empaquetado unpacked y portable, hashes SHA-256 registrados; validación Linux real pendiente de ejecución en la ROG Ally X. |

## MISIÓN 004 — CHATSY STUDIO v0.1.1 — IDENTITY & PERSONALIZATION UPDATE

- Fecha de cierre: 2026-12-19. Autorización del propietario: implementación aprobada.
- Estado: bloques 1–8 y validación/empaquetado Windows x64 completados. Validación real en Linux x64 y pruebas en vivo de proveedores con credenciales siguen pendientes y no se declaran realizadas.
- Reglas respetadas: sin push, sin releases públicos, sin modificar CHATSY HOME, Mobile, MAGI ni Norton; sin reemplazos globales indiscriminados; se conservan atribuciones legales, licencias, identificadores internos y proveedores legítimos.

### Resumen por bloque

| Bloque | Estado | Evidencia principal |
|---|---|---|
| 1 — Identidad interna | Completado | `resources/builtin-agents/**` en CHATSY Assistant/Support/Doctor; `ChatsyIdentityUpgradeSeeder`; avatar `chatsy:*`; prompts/herramientas visibles en CHATSY STUDIO. |
| 2 — Pantalla de bienvenida | Completado | `OnboardingPage.tsx` con título/subtítulo es-MX, tres opciones (CHATSY HOME, proveedores, continuar sin configurar), sin CherryIN principal; `PrivacyPolicyLink.tsx` con aviso local. |
| 3 — Perfil personal | Completado | `PersonalProfileFields.tsx`, `UserProfileEditor.tsx`, `ProfileService`/IPC/schema, `userProfileContext.ts` opt-in; avatar local con emoji, iconos CHATSY, archivo/recorte, URL validada, portapapeles y restablecer. |
| 4 — Proveedores | Completado (validación en vivo con credenciales pendiente) | `ChatsyHomeProviderSeeder` crea una vez `chatsy-home` editable con `http://localhost:3000/v1`; `ProviderList` prioriza CHATSY HOME, Command Code, OpenCode y locales; CherryIN/CherryAI opcionales. |
| 5 — Modelos predeterminados | Completado | Sin dependencia de `cherryai::qwen`; defaults independientes por categoría; voz local conservada; estado neutral con defaults `null` en perfil nuevo; sin fallback remoto automático. |
| 6 — Traductor | Completado | es-MX independiente con 🇲🇽 como destino inicial; `useDetectLang` detecta español como es-MX; `ChatsyTranslateDefaultUpgradeSeeder` migra solo defaults intactos; prompt de traducción neutro. |
| 7 — Localización | Completado | es-MX sin términos heredados (Agregar, Haz clic, Ingresa, endpoint, generación de imágenes, Configuración general, Acerca de CHATSY STUDIO, Automático); `check-es-mx-i18n.mjs` valida placeholders/HTML y términos; todos los idiomas originales conservados. |
| 8 — Experiencia de usuario | Completado (bajo riesgo) | `docs/chatsy/UX_FEATURES_V011.md`; acción “Duplicar conversación” en menú contextual reutilizando `POST /topics/:id/duplicate`; prueba unitaria de `topic.duplicate`; elementos arquitectónicos diferidos documentados. |
| 9 — Validación | Windows x64 completado; Linux real pendiente | Build/typecheck/checks/tests dirigidos, empaquetado 0.1.1 final, pruebas en vivo de perfiles y actualización de guía Linux. |

### Detalle de implementación

- **Bloque 1:** recursos de agentes integrados actualizados (incluidas skills y manifiesto regenerado con `pnpm build:builtin-knowledge`, versión 0.1.1); `ChatsyIdentityUpgradeSeeder` solo migra nombres/avatares stock (`Cherry Assistant`, `Cherry Support`, `Cherry Doctor` o nombres chinos, avatares 🍒/🧰/🩺) sin tocar prompts, nombres, configuraciones ni archivos de avatar personalizados. `chatsyAvatar.ts`/`chatsyAvatarAssets.ts` (en `renderer/utils`), `ChatsyAvatar`, `AssistantAvatarImage`, `MessageAvatar`, `TabIcon`, `useAvatar` y selector del perfil usan los recursos oficiales `logo.png` y `chatsy-mark.png`. Pasada selectiva en prompts/mensajes visibles de asistentes y herramientas (`builtinAgentGuardRules`, `agentConfigTool`, `doctorTools`, `scheduledTriggerFraming`, `assistant` MCP, `cherryAutonomyTools`, `taskFormatting`, `McpTaskService`, `citations`, `sandboxSettings`, `AgentService`, `errorDiagnosis`, `piApprovalFacts.test.ts`), conservando rutas heredadas, compat de backups y nombres de proveedores.
- **Bloque 2:** la bienvenida no exige cuentas externas y permite continuar sin configurar; el aviso de privacidad es texto local de CHATSY STUDIO. En renderer/main en-US y es-MX no quedan cadenas visibles `Cherry Assistant`, `Cherry Support`, `Cherie` ni `Cherry Studio`.
- **Bloque 3:** 14 campos de perfil persistidos en preferencias existentes (`app.user.*` y `agent.language`), avatar con validación de tipo/tamaño/URL (solo http/https, sin credenciales embebidas), transcodificación local y sin solicitudes externas al mostrar el perfil. El contexto de perfil se inyecta en `buildAgentPrompt`/`assembleSystemPrompt` solo con `app.user.profile_context_enabled = true` (por defecto `false`).
- **Bloque 4:** `ChatsyHomeProviderSeeder` registrado en `seederRegistry`, con prueba de no sobrescritura de ediciones; `PROVIDERS_VALIDATION.md` actualizado. CherryIN se conserva deshabilitado como preset opcional; no se siembra CherryAI por defecto.
- **Bloque 5:** `CherryAiDefaultModelSeeder` ya no adopta `cherryai::qwen` y limpia selecciones heredadas; `ModelService`, `useModel` y `ModelSettings` incorporan razonamiento, programación, visión y embeddings junto con conversación, respuestas rápidas, traducción e imágenes; voz conserva defaults locales. En perfil nuevo todos los defaults de modelo quedan `null`.
- **Bloque 6:** `translateLanguages.ts` agrega es-MX independiente y conserva es-ES y los demás idiomas; `TranslateSettings`/`useDetectLang`/`PreferenceService` actualizados; `ChatsyTranslateDefaultUpgradeSeeder` conserva preferencias personalizadas (verificado en vivo con `action.preferred_lang = fr-fr`).
- **Bloque 7:** `scripts/chatsy/check-es-mx-i18n.mjs` ampliado para comparar placeholders/etiquetas HTML contra en-US y bloquear términos heredados; 17 idiomas originales conservados (los locales distintos de en-US/es-MX mantienen textos upstream de nombre de producto para minimizar conflictos).
- **Bloque 8:** inventario y clasificación en `docs/chatsy/UX_FEATURES_V011.md`; duplicado de conversación conectado al endpoint existente en `TopicListBody`; la falta de prueba unitaria propia de `TopicListBody` queda declarada en el documento.
- **Metadatos:** `package.json` a `0.1.1`; `electron-builder.yml` con notas de release 0.1.1; `resources/cherry-studio/release-history.json` con entrada 0.1.1; `docs/chatsy/IDENTITY.md` a v0.1.1; `CHANGELOG.md`, guía Linux y validación de proveedores actualizados.

### Validación ejecutada (2026-12-19)

- `pnpm build`: exit 0 (incluye typecheck y builds de main/preload/renderer/utility/pi-acp).
- `pnpm typecheck`: exit 0 (node, web y paquetes del workspace).
- `pnpm exec oxlint` sobre 59 archivos tocados: 0 warnings, 0 errores.
- `pnpm exec oxfmt --check` sobre 58 archivos de código y 21 JSON de locales: OK.
- Checks CHATSY: `pnpm chatsy:branding:check`, `pnpm chatsy:i18n:check`, `pnpm chatsy:providers:check`, `pnpm build:builtin-knowledge:check` OK; `pnpm exec tsx scripts/i18n-check.ts` OK (166,594 traducciones).
- Pruebas main confirmadas en verde (8 archivos, 36 pruebas): `mission004Seeding.test.ts` (4), `defaultAssistantSeeder.test.ts` (6), `cherrySupportSeeder.test.ts` (6), `cherryaiDefaultModelSeeder.test.ts` (4), `PreferenceService.translateLanguages.test.ts` (2), `translateLanguageSeeder.test.ts` (2), `userProfileContext.test.ts` (3), `profile.test.ts` (9).
- Pruebas dirigidas adicionales en verde: `buildAgentPrompt`, `assembleSystemPrompt`, `ModelService`/`ModelService.edition`, `AgentService` (96), `McpTaskService` (15), `agentConfigTools.integration` (47), `scheduledTriggerFraming` (6), `sandboxEscapeGuidance` (5); renderer: `UserProfileEditor` (10), `AvatarCropPopup` (7), `useAvatar` (5), `AssistantAvatarImage` (4), `topicContextMenuActions` (6), onboarding, perfiles, proveedores, modelos, traductor, `TabIcon`, `MessageAvatar`, `useDetectLang`.
- Fallos ambientales preexistentes no relacionados con la misión y no declarados en verde: `piApprovalFacts.test.ts` (4 aserciones en inglés frente a mensajes localizados es-MX), `doctorTools.test.ts` (2 `EPERM` por symlinks en Windows) y `sandboxSettings.test.ts` (12 `spawn claude ENOENT` con fixtures POSIX).

### Empaquetado Windows x64 0.1.1 definitivo

- Comando: `pnpm exec electron-builder --win --x64 --publish never` (exit 0).
- Artefactos en `dist/` (sin datos de perfil residuales; los 0.1.0 se movieron al scratchpad de la sesión):
  - `CHATSY-STUDIO-0.1.1-win-x64-setup.exe` — 334,821,030 bytes — SHA-256 `deb26998c7e28a5c6e7a8a4a1f705cb2d516508bc7c6fb5f1bd2949ac5ee78e1`.
  - `CHATSY-STUDIO-0.1.1-win-x64-portable.exe` — 334,289,259 bytes — SHA-256 `3253bac99b78ddb3d81145a48f47a681e620fe9e38aacc81dd6643faf0731144`.
  - `CHATSY-STUDIO-0.1.1-win-x64-setup.exe.blockmap` — 350,045 bytes — SHA-256 `3d799a5b375011478375eb9eaee55f227523c0672bf0f48eb95f56d49184fd7b`.
  - `latest.yml` — 4,614 bytes — SHA-256 `68bd4a68508ba142733a74d1719011226e3d086826f579eb3dc08d76d8e5c7da`; `sha512` `sJHlSi3MMUkT15gPoD7vZpj5AszvKPT5WnOYqJp9gktHuZLe7PA5E9pAwzihwKWNIZscTy66AycpNj9967eGMg==` coincide con el instalador.
- `dist/SHA256SUMS.txt` actualizado con los cuatro hashes.
- Versión/firma: `ProductVersion 0.1.1.0`, `FileDescription CHATSY STUDIO`, Authenticode `NotSigned` en instalador y portable (sin cambios en Norton).

### Pruebas en vivo del paquete (perfil aislado en scratchpad)

- **Perfil nuevo (onboarding):** título “Bienvenido a CHATSY STUDIO”, subtítulo de estación de trabajo, tres opciones y aviso local de privacidad en es-MX; SQLite: `chatsy-home` habilitado y primero (`orderKey Zz`, `endpointConfigs.openai-chat-completions.baseUrl = http://localhost:3000/v1`), `cherryin` deshabilitado, CherryAI sin configurar, agentes `CHATSY Assistant`/`CHATSY Support` con avatares `chatsy:assistant`/`chatsy:support`, asistente `CHATSY` con emoji `chatsy:studio`, defaults de modelos `null`, traducción destino `es-mx`/origen `auto`, `app.language = es-MX`, `agent.language = Español de México`.
- **Perfil y avatar vía IPC:** 14 campos personales persistidos y releídos (`Ana`, `López`, instrucciones, zona horaria, formato regional, tono/extensión/estilo, `profile_context_enabled`); avatar emoji → preset `assistant` → restablecer → preset `studio` con valores persistidos correctos; conservados al relanzar.
- **Perfil existente simulado (estado 0.1.0):** nombres/avatares Cherry y asistente `Cherie`/😀, `chatsy-home` eliminado, defaults zh-cn y `action.preferred_lang = fr-fr` como personalización, estado de seeders eliminado. Al relanzar: migraron identidad a CHATSY Assistant/Support y asistente CHATSY, se recreó `chatsy-home`, se registraron seeders, los defaults de traducción pasaron a es-MX conservando `fr-fr`, y se mantuvieron los campos personales y el avatar `chatsy:studio`.
- **Sin cuenta Cherry / CHATSY HOME desconectado:** “Continuar sin configurar” abrió el inicio con agentes CHATSY, idioma es-MX (“Agregar Agente”) y `externalResources: []` (sin solicitudes externas automáticas).
- **Paquete final reconstruido:** smoke test sobre perfil existente; título `CHATSY STUDIO`, es-MX, imágenes `assets/logo-EvLWpuJ2.png` (1024 px) y `assets/chatsy-mark-7lwwLHQs.png` (64 px) cargadas, `brokenImages: []`, `externalResources: []`; app detenida y puerto CDP 9333 liberado.

### Commits locales (rama `chatsy-development`)

- `f400aec97a` — feat(identity): rebrand built-in assistants and runtime prompts to CHATSY
- `37140c3603` — feat(onboarding): add CHATSY welcome screen and local privacy notice
- `eb52aebc6d` — feat(profile): expand personal profile, avatars and opt-in AI context
- `58b4923fb4` — feat(providers): seed editable CHATSY HOME provider and prioritize ecosystem providers
- `c10608ec0f` — feat(models): remove legacy CherryAI default and add independent defaults
- `26b73b5408` — feat(translate): add es-MX translation language and migrate legacy defaults
- `112888f1dd` — feat(i18n): complete es-MX localization and strengthen terminology checks
- `c4c722d383` — feat(ux): add duplicate conversation action and document v0.1.1 UX review
- `b94d8048b3` — docs(review): add independent v0.1.0 acceptance review
- Los metadatos de release y este registro se incluyen en el commit final de la serie. Sin push ni publicación.

### Pendientes

- Validación real en Ubuntu Linux x64/ROG Ally X con la guía actualizada (no se declara Linux validado).
- Pruebas en vivo de conexión/sincronización con CHATSY HOME, Command Code y OpenCode usando credenciales del propietario fuera del repositorio.
- Firma Authenticode pendiente; artefactos actuales `NotSigned`.
- Cadenas upstream de nombre de producto en locales distintos de en-US/es-MX conservadas deliberadamente para reducir conflictos con upstream.

## MISIÓN 006 — CHATSY STUDIO v0.1.2 — SECURITY, PRIVACY, STABILITY & INDEPENDENCE UPDATE

- Fecha de cierre: 2026-12-19. Autorización del propietario: remediación de `docs/chatsy/AUDIT_V011_EXTRA.md` y aislamiento de Cherry Cloud/CherryAI conforme a `docs/chatsy/CHERRY_FLASH_FEASIBILITY.md` (sin integración de Cherry Flash).
- Estado: Windows x64 construido, empaquetado y validado en perfiles aislados. Linux x64 real, firma Authenticode, instalación/desinstalación en VM limpia y pruebas en vivo de proveedores con credenciales siguen pendientes y no se declaran realizadas.
- Reglas respetadas: sin push ni release público; sin modificar CHATSY HOME, Mobile, MAGI ni Norton; sin credenciales reales en el repositorio.

### Hallazgos de auditoría

| Hallazgo | Estado | Evidencia principal |
|---|---|---|
| A-01 — SSRF en avatar por URL | Cerrado | `profile.fetch_avatar_url` con validación de destino público, redirecciones revalidadas, límite en streaming y verificación real de imagen; pruebas de loopback, redirección, tamaño, MIME falso y timeout (`ba6b6fb35a`). |
| M-01 — Consentimiento de privacidad | Cerrado | Casilla de bienvenida desmarcada; sin `policy_version` sin acción afirmativa; consentimiento válido previo conservado; pruebas de onboarding y seeder (`d30d58c450`). |
| M-02 — Fallback CherryAI | Cerrado | Sin fallback a `cherryai::qwen` en nombres automáticos; modelos de agentes heredados migrados (`cd507ddb30`). |
| M-03 — Defaults independientes | Cerrado | `setDefaultModel`/resolución sin cascada silenciosa ni fallback remoto; defaults `null` en perfil nuevo; pruebas por categoría (`0a3645f4c2`). |
| M-04 — Identidad residual | Cerrado | Limpieza de cadenas visibles “Cherry Studio/Cherry Support” fuera de i18n (`06132510b4`). |
| M-05 — Catálogo remoto CherryHQ | Cerrado | `ProviderRegistryUpdaterService` condicionado a bandera y desactivado por defecto; `builtinEndpoints()` vacío; pruebas de no consulta. |
| A-03 — Metadatos heredados | Cerrado | `package.json` y ejecutables con nombre, autor, descripción, homepage, copyright, licencia y versión CHATSY STUDIO; `product-manifest.json` actualizado. |
| A-04 — Actualizador/legado residual | Cerrado (nota) | `publish: []`, `--publish never`, `app-update.yml` eliminado tras empaquetar, `release-history.json` excluido, `RELEASE_HISTORY_URL` en dominio `.invalid`, puente legacy retirado. `latest.yml` sigue generándose en `dist/` como metadato de electron-builder, sin consumo por la app. |
| A-05 — Retirada comercial | Cerrado | Cherry Cloud/CherryAI aislados: `@cherryinternal/accounts-portal` eliminado, servicios fuera del registro, proveedores gestionados fallan cerrados, UI de login/planes/ofertas/cuotas inerte, `cherry-cloud` ignorado. |
| A-02 — Firma Authenticode | Abierto | Setup, portable y ejecutable `NotSigned`; verificar SHA-256 antes de ejecutar. |
| C-01 — Linux x64 | Abierto | Sin artefactos ni ejecución real en Ubuntu/ROG Ally X; guía actualizada a 0.1.2. |
| A-06 — Riesgos heredados | Abierto/documentado | SQLite en claro, secretos en renderer, `safeStorage`, CORS gateway, broadcast de deep links desconocidos, backups sin cifrar. |
| B-01/B-02 — Observaciones menores | Abierto | Límite UI 80 vs 50 de idioma preferido y etiquetas en inglés/escape del bloque `<user_profile>` (solo con contexto de perfil opt-in). |
| B-03 — `CHATSY_VERSION` | Cerrado | Actualizada a `0.1.2`. |
| B-04 — Cobertura de pruebas | Parcial | Nuevas pruebas de SSRF, aislamiento Cherry Cloud, seeder de anuncios, empaquetado, updater, región, spellcheck y renderer; quedan pendientes pruebas de integración amplias y E2E. |

### Implementación

- **Aislamiento Cherry Cloud/CherryAI:** eliminado `@cherryinternal/accounts-portal` (package.json/pnpm-lock); `CherryCloudService`, `CherryCloudNotificationService` y `OfficialRelayAccessService` fuera de `serviceRegistry`; consumidores usan `getExisting`/comprobaciones; `portalSignIn` devuelve no disponible; `cherryai`/`cherryai-subscription` lanzan `ModelUnavailableError`; secretos HMAC de CherryAI retirados de `env.d.ts`/`cherryai.ts`; handlers IPC y componentes `AccountSignOutButton`, `UserAccountPanel`, `CherryCloudModelSelector`, `useCherryCloudModelSelectorData` y `CherryCloudQuotaNotice` neutralizados; `ui.model_selector.cherryai_pinned = false`.
- **Actualizador, catálogo y legado:** `RELEASE_HISTORY_URL` en `updates.chatsy.invalid`; `builtinEndpoints()` devuelve `[]`; `ProviderRegistryUpdaterService` desactivado por defecto; `electron-builder.yml` con `publish: []`, copyright CHATSY, maintainer propio, exclusión de `resources/cherry-studio/**` y sin protocolo `cherrystudio`; scripts de build con `--publish never`; `after-pack.js` elimina `app-update.yml`; `ProtocolService` solo registra `chatsy://` e ignora `cherry-cloud`; `legacyUpgradeGate` ya no descarga/instala Cherry Studio (solo `portableTrayRestore`).
- **Anuncios y runtimes:** `app.notification.center.official.enabled = false` por defecto; `ChatsyOfficialAnnouncementDisableSeeder` desactiva el valor heredado activo; `CHATSY_AUTO_RUNTIME_PROVISIONING_ENABLED = false` desactiva provisión automática de PowerShell y Claude Code.
- **Región:** `RegionService`/`DesktopRegionService` resuelven país/edición localmente por locale; sin consultas a servicios Cherry.
- **Red y spellcheck:** detectado en el paquete 0.1.2 previo tráfico a `https://redirector.gvt1.com/edgedl/chrome/dict/en-us-10-2.bdic` (netlog). Causa: las particiones de webviews restringidas se creaban en `MainWindowService.onInit` antes de aplicar la preferencia de corrector ortográfico y heredaban el spellchecker activado con `en-US`. Se añadió `src/main/utils/spellCheck.ts` y se aplica la preferencia a las sesiones restringidas y a `persist:webview` (con sincronización en cambios de preferencia). Revalidado: 0 solicitudes externas.
- **Empaquetado/identidad:** `package.json` (`chatsy-studio`, 0.1.2, autor/homepage/licencia/descripción CHATSY); `CHATSY_VERSION = 0.1.2`; `resources/builtin-agents/cherry-assistant/product-manifest.json` y `release-history.json` actualizados; `scripts/chatsy/check-chatsy-artifacts.mjs` nuevo y script `pnpm chatsy:artifacts:check`.
- **Pruebas nuevas/actualizadas:** `config.test.ts` (178), `CherryCloudService.test.ts` (188), `MainWindowService.test.ts` (154), `WebviewService.test.ts` (37), `AppUpdaterService.test.ts` (41), `ClaudeCodeBinaryService.test.ts` (26), `ProtocolService.test.ts` (25), `models.test.ts` (22), `PowerShellRuntimeService.test.ts` (11), `cherryCloudIsolation.test.ts` (9), `DesktopRegionService.test.ts` (8), `desktop-packaging.test.ts` (6), `cherryCloud.test.ts` (5), `RegionService.test.ts` (4), `usageCapture.test.ts` (4), `legacyUpgradeGate.test.ts` (3), `ProviderRegistryUpdaterService.test.ts` (3), `preferenceSchemas.test.ts` (3), `ChatsyOfficialAnnouncementDisableSeeder.test.ts` (2), renderer components (1 c/u) y `portalSignIn.test.ts` (1).

### Validación ejecutada (2026-12-19)

- `pnpm typecheck:node` y `pnpm typecheck:web`: OK.
- `pnpm build`: exit 0 (incluye typecheck completo del workspace y builds de main/preload/renderer/utility/pi-acp).
- Pruebas dirigidas: 24 archivos / 698 pruebas de la misión en verde + `WebviewService` (37) = todas en verde.
- Checks CHATSY: `chatsy:i18n:check` (renderer 7,775 / main 425 claves), `chatsy:branding:check` (46 assets, 19 recursos), `chatsy:providers:check` (70 proveedores, 43 OpenAI-compatible, OpenCode 67 modelos, Command Code 0), `chatsy:artifacts:check` (20,099 entradas, 4,553 archivos de texto, 14 marcadores prohibidos ausentes): OK.
- **Prueba de red en vivo (42 s):** `net-probe` con proxy local y sondeo netstat de todos los procesos del paquete: `proxyRequests: []`, `remoteSeen: []`, sin archivos `.bdic` en el perfil.
- **Validación en vivo por CDP (unpacked y portable):**
  - Perfil nuevo: bienvenida es-MX, casilla de privacidad `aria-checked=false`/`data-state=unchecked`; `app.privacy.policy_version=""`, `app.privacy.data_collection.enabled=false`, `app.notification.center.official.enabled=false`, `app.dist.auto_update.enabled=false`, defaults de modelos `null`, `chatsy-home` habilitado, `cherryin` deshabilitado; sin recursos externos del renderer.
  - Perfil y avatar: 14 campos persistidos; avatar emoji/preset; `profile.fetch_avatar_url` rechaza loopback y metadatos (`Avatar URL destination is not allowed`).
  - Conversación duplicada y perfil conservado al reiniciar (migración); anuncios oficiales y defaults permanecen desactivados/neutrales; `externalResources: []`.
  - Portable: arranque con datos junto al ejecutable, bienvenida es-MX con privacidad desmarcada y preferencias por defecto correctas.
- No se ejecutó el instalador NSIS para no modificar el sistema del propietario; la instalación/desinstalación en VM limpia sigue pendiente.

### Empaquetado Windows x64 0.1.2 definitivo

- Comando: `pnpm exec electron-builder --win --x64 --publish never` (exit 0).
- Artefactos en `dist/` (0.1.1 preservado en el scratchpad de la sesión anterior; se eliminaron residuos 0.1.1 de `dist/`):
  - `CHATSY-STUDIO-0.1.2-win-x64-setup.exe` — 334,659,835 bytes — SHA-256 `e75a910ca3db41e334ce6b9efbdc8452a6a5834ed69fde7c4122b23abe1136fa`; SHA-512 `203ULkYPFtQMfa4knDHFU8qmRO3rqeS0hP2lmNTA/NQvqznm4SY+cKntD+8NCxIsxmSH8oOb0woKT3RJNaZbWg==` (coincide con `latest.yml`).
  - `CHATSY-STUDIO-0.1.2-win-x64-portable.exe` — 334,128,559 bytes — SHA-256 `ddcbd9e3e6094fa57674babfa64df0c46b119068188245d081e27b5c1978d952`.
  - `CHATSY-STUDIO-0.1.2-win-x64-setup.exe.blockmap` — 349,695 bytes — SHA-256 `467980506b4b88f59c9f737634bc759ec227ad972f90cc11512e8c9b579f7cb2`.
  - `latest.yml` — 1,615 bytes — SHA-256 `374b23091445d7fe7aee73c243722edb05f644da6a0c5fc7d8950be464e411a8`; `version: 0.1.2`, `path: CHATSY-STUDIO-0.1.2-win-x64-setup.exe`, `size: 334659835`.
- `dist/SHA256SUMS.txt` actualizado con los cuatro hashes.
- Metadatos: setup y portable `ProductName=CHATSY STUDIO`, `ProductVersion=0.1.2`, `CompanyName=CHATSY STUDIO`, `LegalCopyright=Copyright © 2026 CHATSY STUDIO`, `FileDescription` = descripción de CHATSY STUDIO, `NotSigned`; ejecutable desempaquetado `ProductVersion=0.1.2.0`, `FileDescription=CHATSY STUDIO`.
- `app.asar`: 20,099 entradas; `package.json` interno `name=chatsy-studio`, `version=0.1.2`, `author=CHATSY STUDIO`, `license=AGPL-3.0-or-later`; ausentes `app-update.yml`, `release-history.json` y `@cherryinternal/accounts-portal`.

### Commits locales (rama `chatsy-development`)

- `ba6b6fb35a` — fix(security): harden remote avatar imports against SSRF
- `d30d58c450` — fix(privacy): require explicit privacy consent on new profiles
- `cd507ddb30` — fix(M-02): remove residual CherryAI default dependency
- `0a3645f4c2` — fix(M-03): isolate model defaults per category
- `06132510b4` — fix(M-04): clean residual visible identity strings
- Los cambios de aislamiento Cherry Cloud/CherryAI, actualizador, empaquetado 0.1.2, fix de red/spellcheck, pruebas y documentación se incluyen en el commit final de la serie. Sin push ni publicación.

### Pendientes

- Firma Authenticode (A-02) y verificación de instalación/desinstalación/actualización en VM limpia Windows.
- Validación Linux x64 real en Ubuntu/ROG Ally X según `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md`.
- Pruebas en vivo con credenciales del propietario para CHATSY HOME, Command Code y OpenCode.
- Riesgos heredados A-06 y observaciones menores B-01/B-02.

## MISIÓN 008 — CHATSY STUDIO v0.2.0 — ALWAYS PORTABLE

- Fecha de cierre: 2026-12-19. Base: `4bb6abd5bd` (auditoría independiente v0.1.2 sobre `3cf9134f2b`).
- Estado: candidato portable Windows x64 construido, empaquetado y validado en copia local/perfil aislado; pendiente auditoría independiente de NOVA, firma Authenticode, USB físico, segunda PC/VM limpia y Linux real.
- Reglas respetadas: sin push ni release público; sin credenciales reales; sin Cherry Flash, MAGI ni MCP HUB; Norton no fue desactivado ni se crearon exclusiones; artefactos históricos v0.1.2 de `dist/` preservados.

### Implementación

- **Portable autocontenido:** `src/main/core/paths/constants.ts` (marcador `chatsy-portable.json`, `CHATSY_PORTABLE_ROOT`, layout `chatsy-data/*`), `preboot/portableStorage.ts` (permisos, sonda de escritura, 64 MiB libres), `pathRegistry.ts` (`app.portable.*`, credenciales, backups, `cherry.bin` en sitio), `preboot/userDataLocation.ts`, `services/userDataRelocation/*` (reubicación deshabilitada), `binaryManager/BinaryManager.ts` (uso de binarios empaquetados sin copia), `data/db/DbService.ts` (snapshot pre-migración, checkpoint WAL), `ipc/handlers/app.ts` (`isPortable`).
- **Almacén cifrado:** `src/main/services/credentials/{vaultCore,credentialVault,credentialVaultService,providerSecrets,preferenceSecrets,credentialScopes}.ts` con AES-256-GCM, DEK 32 bytes, scrypt `N=32768,r=8,p=1`, AAD por scope, tokens `CV1:`, contraseña maestra mínimo 8 nunca almacenada, DEK limpiada al bloquear/cerrar; integración en ProviderService, PreferenceService (incluida notificación de cambios al bloquear/desbloquear/restaurar), PluginStorageService, localAgentCredentials, MCP OAuth storage, CopilotService y deviceIdentity; IPC `credential_vault.*`; `CredentialVaultPanel` + `CredentialVaultBanner`; migración no destructiva y respaldos cifrados independientes.
- **N-01:** preferencia `app.privacy.remote_catalogs.enabled=false`; `RemoteCatalogConsentGate`/`RemoteCatalogLoadNotice`; carga manual y una página CherryIN en `useMarketplace`; avatares GitHub solo con consentimiento; sin favicons remotos en `MarketplaceMcp`/`ExtensionsSourcesPage`; guard en `skill.*` handlers con `SKILL_REMOTE_CATALOG_CONSENT_REQUIRED`; `NetworkErrorLogging` desactivado.
- **N-02:** `docs/chatsy/NORTON_DETECTIONS.md` documenta `IDP.HELU.PSD11` y el resultado de la validación controlada del ZIP.
- **N-03/N-04:** `ProtocolService` solo `chatsy` en `.desktop`; spellcheck aplicado temprano y `spellcheck:false` por defecto en ventanas/webviews; descargador de diccionarios a loopback `http://127.0.0.1:9/` mientras está desactivado; `disable-features=NetworkErrorLogging`.
- **N-05/N-06/N-07:** secretos CherryHQ retirados de workflows y caché de bundles; `env.d.ts`/README CherryCloud limpiados; sufijo heredado fragmentado; `chatsyLinks.ts` y enlaces visibles a canales CHATSY/upstream; README/PRIVACY/SECURITY raíz reescritos; licencia `AGPL-3.0-or-later`; `after-pack.js` conserva/exige avisos Electron/Chromium; `electron-builder.yml` conserva licencias de dependencias y excluye `dist/**`/`.portable-build/**` del asar; `THIRD_PARTY_NOTICES.md`; `check-chatsy-artifacts.mjs` con versión dinámica, licencias, recursos heredados, marcadores y hashes internos.
- **Empaquetado:** `electron-builder.yml` target Windows `dir` sin NSIS/SFX; `scripts/chatsy/build-portable-zip.mjs` empaqueta en `.portable-build/`, agrega marcador/LEEME/README/LICENSE/THIRD_PARTY_NOTICES/docs, genera `SHA256SUMS.txt` interno, ZIP y `SHA256SUMS-0.2.0.txt`/`SHA512SUMS-0.2.0.txt`; versión `0.2.0` en `package.json`, `CHATSY_VERSION`, `product-manifest.json`, release notes y `release-history.json`.
- **Documentación:** `PORTABLE_ARCHITECTURE.md`, `CREDENTIAL_VAULT.md`, `PORTABLE_UPDATE_GUIDE.md`, `PORTABLE_VALIDATION.md`, `IMPLEMENTATION_V020_EXTRA.md`, `REMEDIATION_V012_RECONSTRUCTED.md`, `LEEME.txt`, `README-PORTABLE.txt`, `THIRD_PARTY_NOTICES.md`, `IDENTITY.md`, `SECURITY.md`, `NORTON_DETECTIONS.md`, README/PRIVACY/SECURITY raíz y CHANGELOG actualizados.

### Validación ejecutada (2026-12-19)

- `pnpm build` completo: exit 0 (typecheck workspace, electron-vite main/preload/renderer, utility-process, pi-acp). Tras el ajuste final de descargador de diccionarios a loopback: `pnpm typecheck:node`, `pnpm typecheck:web`, `node scripts/chatsy/run-electron-vite.mjs build` y `pnpm run build:utility-process`: exit 0.
- `pnpm exec oxfmt --check`: OK (10,893 archivos). `pnpm exec oxlint --deny-warnings`: sin diagnósticos; lint dirigido final sobre archivos modificados: exit 0.
- Checks CHATSY: `chatsy:i18n:check` (es-MX 7,821/425 claves), `chatsy:branding:check` (46 assets/19 recursos), `chatsy:providers:check` (70/43, OpenCode 67, Command Code 0), `chatsy:artifacts:check` (20,498 entradas en `app.asar`, 432 licencias/avisos, 4,555 archivos de texto, 1,400 archivos verificados por `SHA256SUMS.txt` interno, 14 marcadores prohibidos ausentes): OK.
- Pruebas dirigidas: main 26 archivos / 649 passed + 1 skipped (lote ampliado previo 29/818); MainWindowService 154 passed; windowRegistry 172 passed; PowerService/legacyUpgradeWindow/webviewHost/userDataRelocation/WebviewService (267 en 9 archivos) en verde; renderer 17 archivos / 159 passed; scripts `desktop-packaging` 6/6. Fallos de `release-workflow` por `bash` ausente en Windows son ambientales.
- **Validación en vivo del ZIP (3 arranques, perfil aislado, proxy trampa 502, NetLog, netstat, CDP):** extracción en ruta con espacios/`Ñ`; modo portable por marcador; layout `chatsy-data/*`; `version=0.2.0`; defaults privacidad/red/spellcheck; Extensiones muestra consent gate sin red; `/providers` offline; siembra legacy y migración (provider 1, preferencias 2, plugin secret 1, errores 0); cifrado en SQLite; bloqueo/desbloqueo/contraseña incorrecta/cambio de contraseña; respaldo cifrado + restauración; carpeta movida con persistencia de datos y contraseña nueva; cierres limpios código 0; sin hosts externos (solo loopback `127.0.0.1:9`), sin conexiones TCP externas, sin peticiones al proxy, sin `.chatsy-studio` ni `ChatsyStudio` en perfil aislado. Norton no bloqueó en el entorno del propietario; no se desactivó ni se crearon exclusiones. Evidencia detallada en `docs/chatsy/PORTABLE_VALIDATION.md`.

### Empaquetado Windows x64 0.2.0

- `dist/CHATSY-STUDIO-0.2.0-win-x64-portable.zip` — **449,378,364** bytes — SHA-256 `da48dfc4172065af00bcc15e58e29b1c13d22c7bd662dd0edffa2a4671ca3461`; SHA-512 `4e869d8731178053f2f253bd6255d34fb91814ee6ed52f85f9f0872ed0b51b14eaacdd09516d3df5014a3b73c1670523e2e064f46001e1303d812e01db69de1d`.
- `dist/SHA256SUMS-0.2.0.txt` y `dist/SHA512SUMS-0.2.0.txt` generados; el ZIP contiene `SHA256SUMS.txt` interno para 1,400 archivos.
- Históricos v0.1.2 conservados en `dist/` (setup `e75a910c…`, portable `ddcbd9e3…`, blockmap `46798050…`, `latest.yml` `374b2309…`, `win-unpacked` con `app.asar` `d156017e…`). No hay artefactos v0.1.1 en el workspace.

### Pendientes

- Auditoría independiente de NOVA del candidato v0.2.0.
- Firma Authenticode (A-02) y prueba en VM limpia/segunda PC Windows.
- Pruebas en USB físicos CHATSY PRIME/LAB (no simulados).
- Validación Linux x64 real en Ubuntu/ROG Ally X (C-01; N-03 corregido en código).
- Pruebas en vivo de proveedores con credenciales del propietario.
- Revisión legal formal N-07 y riesgos heredados A-06/B-01/B-02.

## MISIÓN 009 — INDEPENDENT AUDIT & GOAT HOTFIX INTEGRATION (NOVA)

- Fecha de cierre: 2026-12-20. Base: `d357f507db` (v0.2.0, EXTRA); rama `chatsy-development`.
- Estado: auditoría independiente completada; HOTFIX-001 integrado; 3 correcciones de auditoría
  aplicadas; commit local creado (sin push ni release). Versión objetivo propuesta `v0.2.1`;
  el empaquetado final corresponde a EXTRA en MISIÓN 010.
- Reglas respetadas: sin push, sin release, sin credenciales reales, sin desactivar Norton, sin
  modificaciones destructivas; artefactos históricos v0.1.2 y v0.2.0 intactos.

### Auditoría independiente v0.2.0

- ZIP v0.2.0 verificado independientemente: 449,378,364 bytes; SHA-256 `da48dfc4…3461` y SHA-512
  `4e869d87…de1d` coincidentes con los checksums externos; 1,401 archivos / 301 directorios;
  correspondencia 1:1 con `.portable-build/win-unpacked` (0 faltantes, 0 diferencias de tamaño);
  `SHA256SUMS.txt` interno idéntico (1,400 líneas); sin `chatsy-data` ni `app-update.yml`.
- `check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`: exit 0 (20,498 entradas
  asar, 432 licencias, 4,555 textos, 1,400 hashes, 14 marcadores ausentes).
- Históricos v0.1.2 (setup/portable/blockmap/latest) y `app.asar` `d156017e…` revalidados.
- Evidencia en vivo de EXTRA inspeccionada (`validation-report.json`: `status PASS`, 91/91
  aserciones, 0 fallos, 3 lanzamientos); no re-ejecutada por NOVA.
- Controles verificados en código: portabilidad (detección estricta por marcador, storage check
  previo al arranque, reubicación deshabilitada, binarios en sitio, snapshot pre-migración/WAL),
  vault (AES-256-GCM, scrypt, AAD por scope, DEK limpiada, escrituras atómicas, migración y
  respaldos), privacidad (consentimiento de catálogos, telemetría/actualizaciones off,
  spellcheck/NEL) y empaquetado/licencias.

### Hallazgos y correcciones

- **F-01 (HIGH, corregido):** default `app.notification.center.official.enabled` revertido a
  `true` por regeneración en v0.2.0; corregido en `target-key-definitions.json` + regeneración de
  `preferenceSchemas.ts`; pruebas de aislamiento y esquema en verde (12/12).
- **F-02 (LOW, corregido):** validación de parámetros scrypt en respaldos cifrados compartida con
  el vault (`isValidScryptParams`) + prueba; 9/9 pruebas de vault.
- **F-07 (MEDIUM, corregido):** `ipc/handlers/app.ts` evita importar `constants.ts` (efectos
  secundarios Electron) y usa `application.getPath('app.portable.root')`; `app.test.ts` 12/12.
- **F-03/F-04 (INFORMATIONAL, para M010):** lectura completa del ZIP en memoria para SHA-512 y
  orden de escritura/chequeo en `build-portable-zip.mjs`.
- **F-05/F-06 (ambientales):** `bash` ausente en Windows (13 fallos en `release-workflow`) y
  puerto 1001 ocupado por PID 4 (`server.test.ts`, 1 fallo); no son regresiones de producto.

### HOTFIX-001 Command Code GOAT

- Paridad funcional verificada contra upstream PR `#28652` (commit `8d6f351`): helper
  `conversationHeader.ts`, `buildCommandCodeConfig`, `buildAgentParams`, `resolveCompressionModel`,
  `AiStreamManager.streamPrompt` (`conversationId`) y `prepareGatewayMessage`; más la prueba local
  `conversationHeader.test.ts` (8 pruebas con reapertura SQLite).
- Suite focalizada: 6 archivos / 801 pruebas passed (17.85 s). Riesgo residual principal:
  validación en vivo con credenciales del propietario
  (`LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED`), documentada en
  `docs/chatsy/GOAT_LIVE_SMOKE_TEST.md`.

### Validación ejecutada (2026-12-20)

- `pnpm build`: exit 0; `pnpm typecheck:node` y `pnpm typecheck:web`: exit 0;
  `oxlint --deny-warnings`: 0/0 (11,530 archivos); `oxfmt --check`: OK (10,896 archivos);
  `git diff --check`: exit 0.
- Pruebas: HOTFIX 6/801; lote amplio main 36 archivos → 815/816 passed (1 fallo ambiental F-06)
  tras corregir F-07; vault 2/9; renderer 9/106; scripts 100 passed + 3 skipped + 13 fallos
  ambientales F-05; `desktop-packaging` 6/6.
- Checks CHATSY: `i18n` (7,821/425), `branding` (46/19), `providers`, `artifacts` (20,498/432/
  4,555/1,400/14): OK.

### Entregables

- `docs/chatsy/AUDIT_V020_NOVA.md`, `docs/chatsy/INTEGRATION_V021_NOVA.md`,
  `docs/chatsy/GOAT_LIVE_SMOKE_TEST.md`, `docs/chatsy/MISSION_009_CHECKPOINT_NOVA.md`;
  `CHANGELOG.md` y este documento actualizados; `docs/chatsy/HOTFIX_001_GOAT_SESSION.md`
  conservado e incluido. Commit local en `chatsy-development` (sin push).

### Pendientes preservados

- Validación en vivo de Command Code por el propietario (antes/después de 2026-12-23 00:00 UTC).
- A-02 (Authenticode), VM limpia/segunda PC, USB físicos CHATSY PRIME/LAB, C-01 (Linux real),
  N-07 (revisión legal), proveedores en vivo y riesgos residuales A-06/B-01/B-02.
- EXTRA (MISIÓN 010): bump a 0.2.1, nuevo ZIP/checksums, aplicar F-03/F-04 y revalidación.

## MISIÓN 010 — CHATSY STUDIO v0.2.1 ALWAYS PORTABLE (EXTRA)

- **Fecha:** 2026-12-20. **Base:** `9a3021e5d7` (sobre `d357f507db` y `72a8a6772a`).
- **Estado:** release candidate Windows x64 construido, empaquetado, validado y documentado para
  aceptación del propietario y auditoría independiente; **sin push ni release público**.
- **Estado inicial:** rama `chatsy-development`, árbol limpio; entorno Windows 11 Pro x64
  (10.0.26300), Node 26.15.0, pnpm 12.6.0, git 2.56.1. Históricos v0.1.2 y v0.2.0 verificados.

### Auditoría independiente de NOVA y hallazgos

- **F-01 (HIGH, corregido/verificado):** `app.notification.center.official.enabled=false` en
  `target-key-definitions.json` y `preferenceSchemas.ts`; regeneración ejecutada de nuevo
  (solo cambió timestamp, default permaneció `false`); perfil nuevo en vivo `false`.
- **F-02 + F-08 (LOW, corregido):** `isValidScryptParams` compartido para vault/respaldos;
  M010 añadió presupuesto de memoria `128*N*r <= 64 MiB` y validación de salt base64 16–64 bytes
  para impedir DoS por respaldos manipulados; compatible con vaults/respaldos legítimos.
- **F-07 (MEDIUM, corregido/verificado):** `ipc/handlers/app.ts` usa el registro de rutas sin
  importar `constants.ts`; `app.test.ts` 12/12.
- **F-03/F-04 (informativos, corregidos):** `build-portable-zip.mjs` valida staging con
  `check-chatsy-artifacts` antes de escribir en `dist/`, calcula SHA-256/SHA-512 en streaming,
  limpia parciales de la versión actual si falla el ZIP/checksums y ejecuta i18n check antes de
  electron-builder. Prueba añadida en `desktop-packaging.test.ts`.
- **HOTFIX-001:** paridad funcional auditada extremo a extremo (helper de encabezado, preset
  Command Code, `buildAgentParams`, compresión, gateway HTTP/Pi Durable, persistencia SQLite);
  sin duplicación de chat ni fallback silencioso; proveedores ajenos intactos. Suite focalizada
  9 archivos / 829 passed. **LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED.**
- **F-05:** con `C:\Program Files\Git\bin` en PATH solo del proceso: 105 passed, 3 skipped,
  2 fallos por `jq` ausente en Git Bash (antes 13 fallos por bash ENOENT). No se modificó el
  entorno global. **F-06:** puerto 1001 sigue ocupado por PID 4; gateway 279 passed + 1 fallo
  ambiental EADDRINUSE. Fallos ajenos adicionales documentados: watcher `workspace.file_changed`
  (timeout 6 s), symlinks `EPERM` y timeout de lote en `MarketplacePage.test.tsx` (3/3 aislado).

### UNICODE-001 (Addendum M010)

- **Causa raíz:** PowerShell 5.1 con `$OutputEncoding=us-ascii` (CP20127) al canalizar scripts a
  `node -` sustituyó por `?` acentos/ñ/diéresis/`→`; se reprodujo `canción → niño` como
  `canci?n ? ni?o`. M008 introdujo así 34 cadenas `es-MX` corruptas, `→`→`?` en
  `local_note` de 19 locales y 46 claves nuevas de `es-ES` en inglés.
- **Corrección:** textos `es-MX` reparados (tildes/ñ/diéresis/¿…?/`→`), 46 claves nuevas +
  resumen de privacidad traducidos en `es-ES`, `→` restaurado en los 19 locales; sin reemplazos
  globales de `?`. Nuevo `scripts/chatsy/i18n-integrity.mjs` + prueba + integración en
  `chatsy:i18n:check` (UTF-8 estricto, U+FFFD, mojibake, `?` dentro de palabra, preguntas
  desbalanceadas, paridad de flechas). `StringDecoder` en matcher de terminal para multibyte
  fragmentado. Pruebas añadidas con el texto exacto de aceptación en SSE, API Gateway, terminal
  Ghostty, matcher, SQLite+reapertura y archivos/JSON; scripts de release con UTF-8
  explícito.
- **Verificación empaquetada:** el texto exacto permaneció íntegro en UI, streaming SSE partido
  en fragmentos de 5 bytes, SQLite (usuario y asistente), exportación Markdown real y
  reapertura tras mover la carpeta; menús/bienvenida/gate/vault en español sin `?` corruptos ni
  U+FFFD; capturas en la evidencia.

### Versionado, empaquetado y validación

- Versión `0.2.1` en `package.json`, `CHATSY_VERSION`, `product-manifest.json`, notas bilingües
  `electron-builder.yml`/`release-history.json`, documentación y nombres de artefactos.
- Build/calidad: `pnpm typecheck:node`/`typecheck:web` exit 0; `pnpm build` completo exit 0;
  `oxlint --deny-warnings` 0 diagnósticos; `oxfmt --check .` OK (10,901 archivos);
  `git diff --check` exit 0; checks i18n (7,821/425, es-MX/es-ES), branding (46/19), providers
  (70/43) y artifacts OK.
- Pruebas: HOTFIX+F-01/F-02/F-07+app 9/829; regresión main 26/610 + 1 skipped; gateway 279 +
  1 ambiental; renderer 17/159 (timeout de lote reejecutado 3/3); scripts i18n/empaquetado 53;
  `release-workflow` con Git Bash 105+3 skipped+2 fallos `jq`.
- **ZIP final:** `dist/CHATSY-STUDIO-0.2.1-win-x64-portable.zip` — **449,380,950 bytes**;
  SHA-256 `20c73186c2693d803948ca27f0b09c14eaae50be098a7cd66ccb93d6ab9802ec`;
  SHA-512 `8aacdb9a07b57038ecb73dbd9ffe745025e38a76bfd9f4638ed464fd06ad5e7b02d7ca565ae8da761fcb46c251cc27264c79b0363888313d2f270493de6bfb4f`.
  Checksums `dist/SHA256SUMS-0.2.1.txt` y `dist/SHA512SUMS-0.2.1.txt`, recalculados con
  `Get-FileHash`. 7-Zip: 1,401 archivos, 301 carpetas, 1,115,245,082 bytes. Check de artefactos
  OK (20,498 entradas asar, 432 licencias, 4,555 textos, 1,400 hashes internos, 14 marcadores
  ausentes). `app.asar` contiene `0.2.1`, HOTFIX y textos es-MX/es-ES íntegros.
- **Históricos:** v0.1.2 (hashes y `app.asar` `d156017e…`) y v0.2.0 (ZIP `da48dfc4…` y
  checksums) sin cambios.
- **Validación real:** ZIP extraído en ruta con espacios y `Ñ`, perfil aislado, proxy trampa
  502, NetLog/netstat/CDP: **115/115 aserciones, 3 arranques, cierres código 0 sin forzar**,
  sin hosts externos, conexiones TCP externas ni peticiones al proxy; únicos hosts NetLog:
  loopback `127.0.0.1:9`/`127.0.0.1` y `127.0.0.1:18131` (mock local de la prueba Unicode).
  Sin `.chatsy-studio`/`ChatsyStudio` en perfil aislado; único archivo externo:
  `AppData/Local/Microsoft/Windows/PowerShell/StartupProfileData-NonInteractive`. Norton activo
  sin bloqueo observado en el entorno del propietario. Evidencia en
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-021\evidence\`.

### Entregables

- `docs/chatsy/AUDIT_V021_EXTRA.md`, `docs/chatsy/RELEASE_CANDIDATE_V021.md`,
  `docs/chatsy/OWNER_ACCEPTANCE_V021.md`.
- `docs/chatsy/PORTABLE_VALIDATION.md` (v0.2.1 + histórico v0.2.0), `docs/chatsy/SECURITY.md`,
  `docs/chatsy/NORTON_DETECTIONS.md`, `docs/chatsy/IDENTITY.md`,
  `docs/chatsy/CREDENTIAL_VAULT.md`, `docs/chatsy/PORTABLE_ARCHITECTURE.md`,
  `docs/chatsy/PORTABLE_UPDATE_GUIDE.md`, `docs/chatsy/portable/LEEME.txt`,
  `docs/chatsy/portable/README-PORTABLE.txt`, `THIRD_PARTY_NOTICES.md`, `README.md`,
  `PRIVACY.md`, `SECURITY.md`, `CHANGELOG.md` y este documento.
- Commit local de cierre de MISIÓN 010 en `chatsy-development` (sin push ni release público).

### Pendientes preservados

- **LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED:** Command Code GOAT, OpenCode Go,
  CHATSY HOME y otros proveedores; `GOAT_LIVE_SMOKE_TEST.md` / `OWNER_ACCEPTANCE_V021.md`.
- A-02 Authenticode, segunda PC/VM limpia, USB físicos CHATSY PRIME/LAB, C-01 Linux real,
  N-07 revisión legal, A-06/B-01/B-02, F-05 (`jq`), F-06 (puerto 1001 PID 4), Norton en
  entorno limpio y distribución pública.

## MISIÓN 012 — CHATSY STUDIO v0.2.2 ALWAYS PORTABLE (EXTRA)

- **Fecha:** 2026-12-20. **Rama:** `chatsy-development`. **Base:** `2c137360f4` (v0.2.1).
- **Commits consolidados:** `7b4f29c98f` (SiliconFlow global/CN), `7276deed38` (capacidades
  desde metadatos oficiales) y `b4118a2475` (identidad OpenRouter CHATSY STUDIO).
- **Estado:** release candidate interno Windows x64 construido, empaquetado, validado y
  documentado; **sin push, sin release público y sin modificar artefactos históricos**.
- **Restricciones respetadas:** ALWAYS PORTABLE; sin credenciales reales; sin modificar la
  instalación activa del propietario; sin resolver todavía el favicon OpenRouter; sin nuevas
  funcionalidades; sin Native Artifacts; commit local únicamente.

### Versión, notas y empaquetado

- Versión `0.2.2` en `package.json`, `CHATSY_VERSION`, `product-manifest.json` (regenerado),
  notas bilingües en `electron-builder.yml` y `resources/cherry-studio/release-history.json`
  (sincronizado con `--target-version 0.2.2`), documentación portable y nombres de artefactos.
- `docs/chatsy/PORTABLE_UPDATE_GUIDE.md`, `LEEME.txt` y `README-PORTABLE.txt` documentan la
  actualización segura conservando `chatsy-data`; `RELEASE_V022.md` incluye el informe de
  release, instrucciones breves de verificación OpenRouter y veredicto; actualizados
  `CHANGELOG.md`, `PORTABLE_VALIDATION.md`, `IDENTITY.md`, `SECURITY.md` (raíz y docs/chatsy),
  `PRIVACY.md`, `README.md`, `PORTABLE_ARCHITECTURE.md`, `CREDENTIAL_VAULT.md`,
  `NORTON_DETECTIONS.md`, `THIRD_PARTY_NOTICES.md` y este documento.
- **ZIP final:** `dist/CHATSY-STUDIO-0.2.2-win-x64-portable.zip` — **449,380,456 bytes**;
  SHA-256 `dd16b8b1cca93fecffec68f060dcd14b99f9894a1d1ca719bdde6d18e57c4eb0`; SHA-512 `38f3dcb460e6c6db5b2bb6b5f12fcef333a348f6dd7b16f22f327df93c3cf0eb285f6bb88b67aa8f9bb705d75a6c1eac3cd8ebf48bc65609d48b2ae70a5ca3dd`; checksums externos
  `dist/SHA256SUMS-0.2.2.txt`/`dist/SHA512SUMS-0.2.2.txt` verificados con `Get-FileHash`
  (`Get-FileHash SHA-256/SHA-512: MATCH_SHA256=true, MATCH_SHA512=true`). `check-chatsy-artifacts`: OK (20,498 entradas asar,
  432 licencias, 4,555 textos, 1,400 hashes internos, 14 marcadores
  ausentes). Históricos v0.1.2, v0.2.0 y v0.2.1 intactos.

### Validación

- `pnpm typecheck:node`/`typecheck:web` exit 0; `pnpm chatsy:portable:build` exit 0;
  `oxfmt --check .` OK (10,905 archivos); `git diff --check` OK; `oxlint --deny-warnings` exit 0, 0 diagnósticos (solo aviso informativo de `@shadcn/lint` en stderr).
- Checks: `chatsy:i18n:check` OK (7,822/425), `chatsy:branding:check` OK (46/19),
  `chatsy:providers:check` OK (71/44), `chatsy:artifacts:check` OK,
  `build:builtin-knowledge:check` OK.
- Pruebas dirigidas: main 8 archivos/511 passed; provider-registry 47/708; renderer 6/83;
  shared 1/63; scripts de empaquetado/i18n/manifiesto 3 archivos, 19 passed.
- **Pruebas reales:** extracción limpia 0.2.2 + extracción limpia 0.2.1 con datos sembrados + actualización copiando chatsy-data (271 archivos idénticos byte a byte) a una extracción limpia 0.2.2: **PASS 99/99 aserciones**, 0 fallos, 3 arranques con cierre código 0 sin cierres forzados, sin hosts externos, conexiones TCP externas ni peticiones al proxy, sin errores de consola; el arranque actualizado mostró el diálogo normal de confirmación de salida por tarea en segundo plano y se confirmó «Interrumpir y salir» sin forzar el proceso. Evidencia en
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-022\evidence\`.
- **Veredicto final:** **PASS** en validaciones automatizadas y controladas; candidato interno v0.2.2 listo para aceptación del propietario y auditoría independiente; sin release pública.

### Pendientes preservados

- **LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED:** verificación de identidad
  OpenRouter con una solicitud real autorizada (`RELEASE_V022.md` §7), generación real de
  imágenes con SiliconFlow, Command Code GOAT, OpenCode Go, CHATSY HOME y otros proveedores.
- **Favicon OpenRouter:** pendiente de publicación pública de un recurso oficial CHATSY y/o
  solicitud a OpenRouter Support; no existe cabecera/API cliente; el historial de 60.1K tokens
  bajo Cherry Studio no se migra automáticamente.
- A-02 Authenticode, segunda PC/VM limpia, USB físicos CHATSY PRIME/LAB, C-01 Linux real,
  N-07 revisión legal, A-06/B-01/B-02, F-05 (`jq`), F-06 (puerto 1001 PID 4), Norton en entorno
  limpio y distribución pública.
