# CHATSY STUDIO — Changelog

## 0.4.1 — 2026-12-23 (MISIÓN 027-E — Final Portable Convergence)

> Convergencia portable definitiva sobre **CHATSY STUDIO v0.4.1** (`3d3c215151c02d07b5932329e269809f747634af`),
> atendiendo los cuatro puntos requeridos por COMMAND tras la aceptación 027-D de EXTRA.
> Rama: `mission027-functional-portable` (`C:\Azuara\Chatsy Studio-v040`).
> Artefacto definitivo: `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.zip` (**449,461,204 bytes**;
> SHA-256 `960e0e766ff7ae238b784f32f8b701652819fc81449fc8a84f9e6f845b8fd58d`;
> SHA-512 `1e8db7af9691b35cf10b226169ffc0878dcdda9135e4685c73b0e3639f34940df4ec66fa5b81c1e65b7c31c4d36fb1d155b8217da5a6ff628a0ff643ca5c1570`).
> Artefacto previo 027-C preservado: `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.validated-027c.zip`
> (449,461,561 bytes; SHA-256 `ceb5b6bfde6edc2df1b410327172f41dcd2fbc484494645e5af52479707a1b8b`).

- **PORTABLE-01:** en modo portable, `BinaryManager.getToolSnapshots()` e `installedCli.selectInstallation()` priorizan siempre ejecutables gestionados (`mise` / `portable-tools` / `bundled`) sobre instalaciones globales (`system`); `LocalAgentInstallService.performInstall()` no reutiliza un global cuando se solicita instalación portable; `LocalAgentDirectory.tsx` identifica claramente origen `Portable` vs `Externo` vs incluida y ofrece **`Instalar en portable`** incluso cuando existe un ejecutable global en el host (probado con `C:\Users\doc_haz\.local\bin\vibe-acp.exe` intacto y traslado real entre unidades `C:\ → D:\`).
- **PORTABLE-02:** `probePortableManagedPython()` detecta Python gestionado dentro de `portable-tools\uv\python\cpython-*\`; `Configuración → Herramientas → Herramientas locales` muestra **`Python · Portable · v3.13.18`** sin botón duplicado de instalación y **`Node.js · Externo`** con **`Instalar localmente`**.
- **HOME-01:** retirado el botón y flujo especial «Conectar con CHATSY HOME» de la pantalla de bienvenida (`OnboardingPage.tsx`); `ChatsyHomeProviderSeeder.ts` crea `chatsy-home` con `isEnabled: false` en perfiles nuevos (conservando configuraciones existentes en actualizaciones).
- **HOME-02:** `ProviderAvatarPrimitive` aplica el logotipo oficial existente `src/renderer/assets/images/chatsy-mark.png` (C luminosa azul/violeta con cerebro central) para `chatsy-home` en lista de proveedores, configuración y selectores de modelos.

## 0.4.1 — 2026-12-23 (MISIÓN 027-C — Functional Convergence)

> Convergencia funcional sobre **CHATSY STUDIO v0.4.1** (`e722e948cadfc7d7e0357472a733e55c3630d0d2`)
> resolviendo los defectos bloqueantes y de UX reproducidos por EXTRA en la **MISIÓN 027-B**
> (`MISSION_027B_EXTRA_FUNCTIONAL_ACCEPTANCE.md`).
> Rama: `mission027-functional-portable` (`C:\Azuara\Chatsy Studio-v040`).
> Artefacto definitivo: `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.zip` (**449,461,561 bytes**;
> SHA-256 `ceb5b6bfde6edc2df1b410327172f41dcd2fbc484494645e5af52479707a1b8b`;
> SHA-512 `9c083f34f5e53aafb9449a68d2be43227437d580ec50e2c8d1dca587792366ba54527a79ba50daca1024f3123d6e63c90d0f67747a9f53a0af03b16d1c86cc82`).
> Artefacto anterior rechazado preservado: `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.rejected-027b.zip`
> (450,392,556 bytes; SHA-256 `5b2dadb690b852a61deb8caf9fdd4fc09f6f09f5a568d92c83ad30859e9a82d6`).
> `CHATSY_APP_UPDATES_ENABLED=false`; sin push ni publicación pública; instalación personal del propietario, Q17 e históricos intactos.

### Convergencia funcional (FIX-01 a FIX-06)

- **FIX-01 (`commandResolver.ts`):** exceptuadas exclusivamente las raíces gestionadas de CHATSY (`cherry.bin`, `feature.binary.data`) del filtro de `process.cwd()` en Windows; conserva la protección contra ejecutables arbitrarios en directorios de trabajo y permite lanzar `uv.exe` / `mise.exe` empaquetados desde el directorio de instalación.
- **FIX-02 (`binaryEnv.ts`, `portableUv.ts`, `BinaryManager.ts`, `LocalAgentInstallService.ts`, `localAgentCli.ts`):**
  - Añadidos `UV_MANAGED_PYTHON=1`, `UV_PYTHON=3.13` (evita compilar `tree-sitter`/`pyyaml` en Python 3.15 sin MSVC) y `UV_SYSTEM_CERTS=true` (evita `UnknownIssuer` en almacenes TLS de Windows).
  - `BinaryManager.probePortableTools()` detecta herramientas instaladas en `portable-tools/{uv,npm}/bin`.
  - Nuevo `repairPortableUvToolsIfRelocated()` ejecutado desde `detectLocalAgents()` y `LocalAgentInstallService.detect()`: tras mover la carpeta portable, repara `pyvenv.cfg` y regenera trampolines Windows y `uv-receipt.toml` **100% offline desde la caché local** (~3 s en prueba real con `mistral-vibe 3.2.8`).
  - Añadida desinstalación portable de herramientas `uv` dentro de `LocalAgentInstallService.removalAction()`.
- **FIX-03 (`EnvironmentDependencies.tsx`, `BinaryManager.ts`, `LocalAgentDirectory.tsx`):**
  - Registrados `python` (`python@3.12`) y `node` (`node@22`) en `FIXED_CATALOG` para instalación local bajo demanda.
  - Nueva sección **Herramientas portátiles** en `Configuración → Herramientas → Herramientas locales` mostrando `uv / uvx`, `Python` y `Node.js / npm / npx`, su ruta real `chatsy-data\profile\Toolchain\mise\portable-tools\`, distinción entre instalación portable vs sistema externo y botón **Instalar localmente**.
  - En agentes locales (`LocalAgentDirectory.tsx`), `missing_runtime` muestra una tarjeta **Dependencia necesaria: {{manager}}** con acción **Instalar {{manager}} localmente** que continúa automáticamente con la instalación del agente.
- **FIX-04 (`CredentialVaultPanel.tsx`, `AppShell.tsx`, `MainApp.tsx`):** `CredentialVaultBanner` reubicado **en flujo** (`position: static`) entre la barra de pestañas y `<main>`, con sincronización instantánea por evento `chatsy:credential-vault-status-changed` (0 solapamientos en workbench, configuración general, proveedores y agentes).
- **FIX-05 (`useAssistantCatalogPresets.ts`, `AssistantLibraryDialog.tsx`):** restaurado el catálogo completo de 780 asistentes para `es-MX` (eliminado retorno `[]`), con etiquetas de categorías en español (`SPANISH_GROUP_LABELS`) y búsqueda/filtrado funcionales.
- **FIX-06 (`MobileAppShowcase.tsx`, `es-mx.json`, `es-es.json`):** retiradas las imágenes heredadas `mobile-chat.webp`, `mobile-agent.webp` y `mobile-image.webp` (reducen ~0.9 MB del ZIP) y sustituidas por vista neutral LAN/VPN de CHATSY STUDIO; corregida `settings.tray.show` → **`Mostrar icono en la bandeja del sistema`**.

## 0.4.1 — 2026-12-22 (MISIÓN 027)

> Pulido funcional, recuperación del Vault y portabilidad integral **ALWAYS PORTABLE** sobre **CHATSY STUDIO v0.4.0**
> (`a0cb1b1728388aee6f8427f55c0c64dfe2d83e8d`), conforme a la MISIÓN 027.
> Rama: `mission027-functional-portable` (`C:\Azuara\Chatsy Studio-v040`).
> Artefacto final: `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.zip` (**450,392,556 bytes**;
> SHA-256 `5b2dadb690b852a61deb8caf9fdd4fc09f6f09f5a568d92c83ad30859e9a82d6`;
> SHA-512 `76b13d72a561000ef97055f3d1c0b3643a8a6b581270a0ec3fd33eaf21d731b0c4592dd92b03b8a3b07bc06ca803b99f09b256e0634335fac4711ac6ffba6fe0`).
> `CHATSY_APP_UPDATES_ENABLED=false`; sin push ni publicación pública; instalación personal del propietario, Q17 e históricos intactos.

### Correcciones funcionales (FT-01 a FT-09)

- **FT-01:** Reemplazadas las claves faltantes `settings.privacy.remote_catalogs.*` en `GeneralSettings.tsx` por las claves localizadas existentes y completada la descripción en `es-MX` / `es-ES`.
- **FT-02:** `useAssistantCatalogPresets.ts` retorna `[]` para idiomas `es*` (evita cargar 780 presets en inglés y elimina el `ENOENT` de `resources\data\agents-es.json` en `app-error.log`); corregidas `selector.assistant.filter` y `selector.assistant.search_placeholder`.
- **FT-03:** Retirada la entrada `id: "cherryin"` de `packages/provider-registry/data/providers.json` (`71 → 70` proveedores).
- **FT-04:** Retirado `skills.cherryin.ai` de `REMOTE_CATALOG_DESTINATIONS` en `RemoteCatalogConsent.tsx` y localizada la línea de URLs de suscripción personalizadas en los 19 idiomas.
- **FT-05:** Deshabilitado `OfficialAnnouncementService.configure()` (no contacta `api.cherry-ai.com`) y retirado el interruptor `official` de `NotificationSettings.tsx`.
- **FT-06:** Reubicado `CredentialVaultBanner` de `fixed right-4 bottom-4 z-40` a `fixed top-12 right-4 z-40`, despejando el composer, el selector de modelos y el botón Enviar.
- **FT-07:** Añadido `allowLockedMetadata?: boolean` a `ProviderService.getApiKeys()` y activado en `GET /providers/:providerId/api-keys` para devolver metadatos sin lanzar errores cuando el Vault está bloqueado o no inicializado.
- **FT-08:** Corregidos `closeLabel` en `ResourceCreateWizard.tsx`, `settings.about.feedback.button` → `"Enviar comentarios"` y `library.config.agent.field.runtime.option.pi_durable` → `"Motor integrado (Pi Durable)"`.
- **FT-09:** Elevados `CodeBuddyWebUiService` y `LocalAgentWebUiService` de `Phase.Background` a `Phase.WhenReady`.

### Vault y recordar contraseña

- Restaurado `<CredentialVaultPanel />` en `Configuración general` (`setting-general-credential-vault`), preservando el formato criptográfico Vault v1, AAD y compatibilidad con v0.3.1/v0.4.0.
- Añadida opción **Recordar contraseña en este equipo** usando DPAPI de Windows mediante Electron `safeStorage` (`chatsy-data/credentials/remembered-key.bin`, nunca en texto plano), con aviso explícito de que la persistencia es específica del equipo/usuario y botón **Dejar de recordar contraseña**. Re-cifra automáticamente al cambiar la contraseña maestra y ejecuta desbloqueo silencioso opcional al iniciar.

### ALWAYS PORTABLE y runtimes gestionados

- `DoctorService.ts` y `checks/install.ts`: corregida la detección `Aplicación portátil: No` utilizando `isPortableDeployment() || isPortable` (layout real `chatsy-portable.json` / `PORTABLE_PATHS`).
- `binaryEnv.ts` y `LocalAgentInstallService.ts`: añadido flujo `installPackagePortable()` para instalaciones en modo portable que busca primero runtimes gestionados (`uv`/`node`), los aprovisiona bajo demanda vía `BinaryManager.installByName()` y redirige directorios y cachés a `chatsy-data/profile/Data/Toolchain/portable-tools/{uv,npm}/` (resuelve la causa raíz del fallo de `uv` en Mistral Vibe sin requerir instalaciones globales).

### Identidad, voz, respaldos y servicios

- Renombrado el ejecutable auxiliar propio `cherry-system-speech.exe` → **`chatsy-speech.exe`** (`native/system-speech/dist/native/win32-x64/chatsy-speech.exe`, 349,696 bytes, `/W4 /WX`).
- Avatares de agentes (`packages/cherry-avatar/src/presets.ts`): **azul oficial (`cobalt`)** colocado como primera opción y color predeterminado, conservando los otros 7 colores y la selección aleatoria.
- Rutas predeterminadas de respaldo WebDAV / Nutstore / S3 actualizadas a `/chatsy-studio` (sin alterar configuraciones previas del usuario).
- `DeviceDownloadStep.tsx`: retirados enlaces y QR de apps móviles Cherry, sustituidos por aviso honesto de que CHATSY MOBILE aún no está disponible (conservando conexión LAN/VPN).
- `DiagnosticBundlePanel.tsx`: retirado `support@cherry-ai.com` y acciones de correo (conservando exportación local del paquete diagnóstico).

## 0.4.0 — 2026-12-22

> Actualización mayor sobre base limpia **Cherry Studio v2.2.10** (`0621bfa4faa18e20ebb053825ed73731bf60d126`),
> preservando el estrato funcional de **CHATSY STUDIO v0.3.1** (`b5393e94f113d7643b8a83b161b0a46783b868a8`)
> conforme a la estrategia Ruta C aprobada en la MISIÓN 026.
> Rama: `mission026-chatsy-v040` (`C:\Azuara\Chatsy Studio-v040`).
> Artefacto final: `dist/CHATSY-STUDIO-0.4.0-win-x64-portable.zip` (**450,377,694 bytes**;
> SHA-256 `4b8ae9c90c8122e2c0f45d0bfb5e14938178d94626b3e849e6e1802e1522667c`;
> SHA-512 `b14b7cc675de2f65eb0e6194a8c43dd92611a8dac2cb1046a8e51ff614de88c7214044f347215040fb5082a7d1775dcb99dce7797f9ef77473a20638996506cc`).
> `CHATSY_APP_UPDATES_ENABLED=false`; sin push ni publicación pública; instalación personal del propietario e históricos intactos.

### Incorporado desde Cherry Studio 2.2.10

- Base runtime actualizada: **Electron 45.8.2**, **@cherrystudio/computer-use 0.4.1**, **MCP SDK 2.6.0** (tasks/events/elicitation), **Pi Durable** (reemplaza `@cherrystudio/agent-behavior`).
- Mejoras funcionales upstream: CHAT, Agent Workbench, Projects y VCS/GitHub, Extensions Center (con consentimiento remoto explícito y sin catálogo propietario obligatorio), Scheduled Tasks, Gen-UI (branding CHATSY STUDIO), proveedores y modelos, interfaz, rendimiento y correcciones de errores.
- Migraciones SQLite aditivas `0063_complete_baron_strucker` (`agent_workspace.icon`) y `0064_agent_session_completed_at` (`agent_session.completed_at`).
- Endurecimiento de redacción en `LoggerService` / `redaction.ts` (Basic auth, encabezados exactos, preservación de descriptores de política como `requiresAuthorization`, `ENCRYPTED PRIVATE KEY`, Stripe/Slack/GitHub/Google/Azure y guardia de prosa para `Bearer authentication`).

### Preservado de CHATSY STUDIO v0.3.1

- Identidad **CHATSY STUDIO**, 46 recursos de branding y 19 locales con **es-MX** completo (7,967 claves renderer + 433 main).
- **ALWAYS PORTABLE**: marcador `chatsy-portable.json`, layout `chatsy-data/{profile,home,config,credentials,logs,temp,backups,crashDumps,updates}` y `feature.agents.projects` bajo `CHERRY_HOME` portable.
- **Vault v1** intacto (AES-256-GCM, scrypt N=32768/r=8/p=1, prefijo `CV1:`, AAD por `providerId` y preferencias sensibles). Hooks preservados en `ProviderService` y `PreferenceService`.
- **CHATSY HOME**: proveedor `chatsy-home` (OpenAI-compatible) y directorio portable `CHERRY_HOME`.
- **Native Updater v0.3.1** preservado con `CHATSY_APP_UPDATES_ENABLED=false`.
- **Independencia de servicios propietarios Cherry**: `@cherryinternal/accounts-portal` eliminado de `package.json`, `pnpm-workspace.yaml` y `pnpm-lock.yaml`; Cherry Cloud, CherryIN, Official Relay y workflows de publicación Cherry deshabilitados; verificación de 14 marcadores prohibidos en `app.asar` superada.
- **Instant Boost**: sin implementación en el repositorio v0.3.1 ni en Cherry 2.2.10 (referencia externa fuera de alcance, preservada sin cambios).

### Fuera de alcance en v0.4.0

- No se incorporan Locode, TASTE Engine posterior a v0.3.1, LOCAL AI universal posterior a v0.3.1, capas de updater costo-cero posteriores a v0.3.1, Credential Broker Q17, leases, overlays de seguridad, trusted-device ni remediaciones adicionales Q1.
- Q17 (`6cbc1b04092eb3f19850348011edbe2239e80b07`) y ramas funcionales permanecen intactas.

### Compatibilidad y actualización

- Compatible con datos de v0.3.1 (migración `0062` → `0064`), preservando Vault, AAD, `providerId`, `chatsy-home`, API Keys, proveedores, conversaciones, asistentes y preferencias (398 claves). No se requiere reintroducir API Keys; usar la contraseña maestra habitual del Vault.
- Procedimiento manual portable: cerrar v0.3.1, verificar SHA-256/SHA-512, extraer en una carpeta nueva y conservar `chatsy-data/`. Los binarios permanecen sin firma Authenticode (`NotSigned`).

## 0.3.1 — 2026-12-20

> Candidato interno en la rama `chatsy-development` para reauditoría focalizada de DIESEL (MISIÓN
> 015-B) y aceptación del propietario; no autoriza activación del actualizador ni distribución
> pública. Corrige íntegramente POS-015-01..04 de `DIESEL_AUDIT_V030.md` sobre la base v0.3.0
> `5b120c7c79e3aed70f9af864ff71168fb2162ba5`. `CHATSY_APP_UPDATES_ENABLED=false`; sin claves
> productivas, workflows ni push.
> Artefacto final: `dist/CHATSY-STUDIO-0.3.1-win-x64-portable.zip` (**449,495,914 bytes**;
> SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`; SHA-512
> `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`).
> Históricos v0.1.2..v0.3.0 intactos; sin release público.

### POS-015-01 — Respaldo integral y rollback completo

- `createDataBackup` reemplaza las cinco raíces por un respaldo schema v2 de todo `chatsy-data`
  excluyendo solo `updates/`, `backups/`, `recovery/`, `temp/` y `crashDumps/`. Incluye archivos y
  directorios desconocidos, archivos de nivel superior, directorios vacíos, `mode`, `mtimeMs`,
  tamaños/SHA-256, `sqliteFiles` y resumen; rechaza symlinks/reparse points, hardlinks (`nlink>1`),
  especiales y cambios de origen durante la copia. El snapshot se realiza tras cierre coordinado
  (`--wait-pid` + lock) e incluye SQLite/WAL/SHM.
- `verifyDataBackup` valida schema, identidad de transacción, inventario exacto de archivos y
  directorios, enlaces, tamaños, hashes, modos y SHA-256 del manifiesto (`backupManifestSha256` en
  journal) antes de operar. El espacio se planifica con el árbol completo; el respaldo se realiza
  siempre antes de cada swap.
- `restoreDataBackup` cuarentena todas las entradas actuales no excluidas en
  `chatsy-data/recovery/<transactionId>/` (sufijo único ante colisión), restaura directorios/archivos
  con copia verificada y metadatos, y verifica el árbol restaurado completo (conteos, tamaños,
  SHA-256, modos). Fase `rolling-back` persiste `recoveryPath`/`dataQuarantineComplete` para
  recuperación idempotente; el respaldo permanece. Regresiones: datos desconocidos, modificaciones,
  eliminaciones, creaciones, directorio vacío, WAL/SHM, archivo bloqueado (`FileShare.None`), hardlink
  en datos, rollback repetido y fault injection.

### POS-015-02 — Frontera de confianza de producción

- Eliminadas de `config.ts`, `PortableUpdateService`, estado/IPC/UI y helper las variables
  `CHATSY_UPDATER_DEV_TEST`, `CHATSY_UPDATER_TEST_FEED_BASE_URL` y
  `CHATSY_UPDATER_TEST_PUBLIC_KEY_PEM_BASE64`, el campo `testMode` y `isUpdaterTestMode`.
  `isNativeUpdaterRuntimeEnabled(compiledFlag)` solo respeta el flag compilado
  (`CHATSY_APP_UPDATES_ENABLED=false`); `PINNED_RELEASE_PUBLIC_KEYS` queda fijado en código (vacío).
- El helper renderizado embebe la autoridad JSON explícita; en producción es vacía y todo apply falla
  cerrado. El arnés aislado inyecta claves Ed25519 sintéticas efímeras explícitamente; el CLI no
  acepta flags/variables de failpoint, feed o clave.
- `app.asar` oficial: 0 apariciones de marcadores de prueba/overrides; lanzamiento oficial con
  entorno malicioso sin transacción, helper, staging ni contacto con feed alternativo; estado local
  normal sin `testMode`.

### POS-015-03 — Anti-replay durable

- Nuevo `src/main/updater/state.ts`: `chatsy-data/updates/state.json` atómico con `currentVersion`,
  `maxHealthyVersion` monótono, canal, última transacción/fase e identidad de release saludable
  (hashes de manifiesto/artefacto y key ids). Se actualiza solo tras health check válido; rollback
  conserva el agua y permite reintento del candidato fallido.
- `minimumUpdaterVersion` del descriptor firmado se aplica contra la versión real antes de pedir el
  manifiesto y se revalida antes de descargar/instalar y en el helper. Replay sobre
  `maxHealthyVersion` y downgrade se rechazan (`REPLAY_FORBIDDEN`/`UPGRADE_FORBIDDEN`); estado
  ausente/corrupto/versión desconocida falla cerrado (`STATE_MISSING`/`STATE_CORRUPT`); estado
  corrupto se cuarentena al reescribirse solo en commit/rollback.
- Transiciones de canal explícitas `dev < beta/rc < stable`; cambio de canal con confirmación solo
  permite candidatos más nuevos. Modelo de amenazas y límites frente a manipulación local
  privilegiada documentados en `DIESEL_UPDATER_FINDINGS_RESOLUTION.md` §3.4.

### POS-015-04 — Helper y TOCTOU

- El helper reautentica con su autoridad embebida las firmas Ed25519 del descriptor/manifiesto
  (`staging/<tx>/authority/`), valida sus esquemas, enlaza journal ↔ manifiesto ↔ estado durable,
  verifica tamaño/SHA-256/SHA-512 del paquete y compara cada archivo extraído byte a byte contra las
  entradas descomprimidas del ZIP firmado (CRC-32, tamaño y SHA-256), sin confiar en el
  `SHA256SUMS.txt` mutable. El inventario del swap se deriva de esas entradas autenticadas.
- `writeHelperBundle`/`verifyHelperBundle` validan por SHA-256 (nunca por tamaño) el ejecutable y el
  script, rechazan hardlinks/symlinks/reparse points y sustituciones del mismo tamaño; el helper
  revalida cada archivo justo antes de moverlo. `fs.ts`/`plan.ts`/helper rechazan `nlink>1` y enlaces
  en inventarios, árboles, staging y respaldos.
- Regresiones: matriz de 13 mutaciones (archivo+checksum coordinados, descriptor/manifiesto/firma,
  journal, paquete, hardlinks, junctions/symlinks de authority/extracted), autoridad no autorizada y
  revocada, helper sustituido mismo tamaño/script/hardlink, sonda `readInventory`/
  `verifyInventoryMatchesTree`, TOCTOU de motor con archivo+`SHA256SUMS.txt`.

### Tooling, versión y documentación

- Versión `0.3.1` en `package.json`, `CHATSY_VERSION`, `product-manifest.json`, `release-history.json`
  (notas bilingües), `electron-builder.yml`, `IDENTITY.md` y documentación portable vigente;
  `updater-simulation.mjs` acepta `--minimum-updater-version`; `DIESEL_UPDATER_FINDINGS_RESOLUTION.md`,
  `RELEASE_V031.md`, `NATIVE_UPDATER_IMPLEMENTATION.md`, `NATIVE_UPDATER_VALIDATION.md`,
  `PORTABLE_VALIDATION.md`, `PRIVACY.md`, `SECURITY.md`, `PORTABLE_ARCHITECTURE.md`,
  `PORTABLE_UPDATE_GUIDE.md`, `CREDENTIAL_VAULT.md`, `NORTON_DETECTIONS.md`, `LEEME.txt` y
  `README-PORTABLE.txt` actualizados; diagnóstico `provider-local-account`/«Cuenta local
  predeterminada» preservado.

### Verificación v0.3.1

- **Build/checks:** `pnpm chatsy:portable:build` exit 0; `check-chatsy-artifacts` OK (20,498 entradas
  en `app.asar`, 432 licencias/avisos, 4,555 texto, 1,400 checksums, 14 marcadores ausentes);
  `typecheck:node`/`typecheck:web` exit 0; `oxlint --deny-warnings` y `oxfmt --check` OK;
  `git diff --check` OK; `chatsy:version:check` OK (`0.3.1`); `chatsy:i18n:check` OK (7,859/425);
  `chatsy:branding:check` OK (46/19); `chatsy:providers:check` OK; `build:builtin-knowledge:check` OK.
- **Pruebas:** alcance misión **190 passed, 0 failed** (18 archivos): main updater 10 archivos **98
  passed**; shared updater 2 **21**; scripts hardening 2 **8**; renderer About+doctor 2 **29**;
  main doctor provider + IPC app 2 **34**. Fallos preexistentes reproducidos sin ocultar:
  `chromiumFlags.test.ts` 11 passed/1 failed (Linux Wayland, archivos idénticos a base) y
  `AiService.test.ts` 220 passed/2 failed (expectativas de idioma históricas).
- **Validación dinámica Windows x64:** `validate-native-updater-031.mjs` **PASS, 51 aserciones, 0
  fallos**; `native-updater-validation.json` SHA-256
  `328d609c50bcc2bab6e687868db50e3ab5a6291d7c8b545fbf2f700dca5e6de9`; subreporte dinámico PASS 26
  aserciones; actualización real aislada v0.3.0→v0.3.1, fault injection swap/rollback, rollback
  completo con cuarentena, reintento, health check empaquetado (tx
  `853764ac-40f6-422e-a13d-ddd5d9e79688`), inventarios completos, entorno malicioso, 0 marcadores
  prohibidos, fixture simulado sin clave privada, 0 procesos residuales. Evidencia:
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-031\evidence\`.
- **Pendientes preservados:** clave(s) Ed25519 de producción y feed aprobado, Authenticode A-02,
  Linux real C-01/TAR.GZ, USB/SSD físico, cambio de letra de unidad, segunda PC/VM/Norton limpio,
  proveedores reales, revisión legal N-07 y riesgos heredados; el actualizador sigue deshabilitado.

## 0.3.0 — 2026-12-20

> Candidato interno en la rama `chatsy-development` para auditoría independiente de DIESEL y
> aceptación del propietario; no autoriza activación ni distribución pública. Implementa el Native
> Updater conforme a `NATIVE_UPDATER_SPEC.md`, sin activar workflows ni releases. Commit base:
> `223be735082e0280b364bd12d42679bc1210cabc` (v0.2.4).
> Artefacto final: `dist/CHATSY-STUDIO-0.3.0-win-x64-portable.zip` (449,460,167 bytes;
> SHA-256 `f3b1bd37fbf9681a0a42c296c96904b66240783d954c9cae31ed6283184891ef`; SHA-512
> `4fb192e81d1bf1f3d620e3ada531e5431b7af108cdc40383dcb68469d55cff24ae41971e02773125b9cd121c3c2ee5b2764208cf459548aa8293adcb0e21a18a`).
> Históricos v0.1.2..v0.2.4 intactos; sin push ni release público.

### Native Updater

- **Motor y contratos:** SemVer estricto (`X.Y.Z` y `-(beta|rc|dev).N`), canales Stable/Beta/Dev,
  comparación y reglas de upgrade/downgrade/`minimumVersion`; manifiesto y descriptor v1 con Zod
  estricto; URLs HTTPS sin credenciales; selección de asset Windows x64 `portable-zip` y Linux x64
  `tar.gz`.
- **Criptografía:** firma Ed25519 desacoplada de descriptor y manifiesto sobre bytes exactos,
  `keyId` fijado por mapa de claves y revocación; verificación de tamaño, SHA-256, SHA-512 y
  Authenticode del ejecutable extraído (Stable exige `Valid`; Beta/Dev etiquetan `UNSIGNED`
  explícito; Linux no aplica). Sin claves privadas de producción ni tokens en ejecutables.
- **Descarga y staging:** HTTPS con redirecciones validadas, límites de tamaño, timeout,
  progreso, cancelación y reanudación por `Range`; staging aislado
  `chatsy-data/updates/staging/<tx>/`; extracción segura ZIP/TAR.GZ sin traversal, symlinks,
  reparse points, cifrado ni duplicados; validación de layout y `SHA256SUMS.txt`.
- **Transacción y recuperación:** journal atómico con rutas relativas; helper copiado fuera del
  árbol reemplazado; swap idempotente en el mismo volumen; backup automático verificado antes de
  migraciones; check de salud tras bootstrap; commit solo tras salud válida; rollback automático
  de app y datos con copia de recuperación; reconciliación preboot; limpieza de obsoletos sin
  tocar `chatsy-data/` ni archivos desconocidos; protección contra colisiones y downgrades.
- **UI y controles:** panel en Acerca de con estado, canal (cambio con confirmación), auto-check
  opt-in (apagado por defecto), notas, tamaño, firma, respaldo requerido, progreso, cancelación e
  instalación con confirmación; `CHATSY_APP_UPDATES_ENABLED=false` en artefactos; modo prueba solo
  con `CHATSY_UPDATER_DEV_TEST=1` y claves sintéticas.
- **Tooling:** `build-portable-zip.mjs` acepta `X.Y.Z-(beta|rc|dev).N`; nuevo
  `chatsy:version:check`; hook Authenticode solo con variables CHATSY (`CHATSY_WIN_CERT_*` /
  `CHATSY_SIGNING_ENABLED`) con verificación `Valid`; entorno simulado de releases con
  `scripts/chatsy/updater-simulation.mjs`. `release-history.json`/`electron-builder.yml` con notas
  bilingües exactas.
- **Diagnóstico del sistema:** la comprobación heredada `provider-cherry-account` se renombró a
  `provider-local-account` y su etiqueta visible es «Cuenta local predeterminada» / «Default local
  account» (detalle de sesión local); se eliminaron las referencias visibles a Cherry en esa fila
  del diagnóstico. La atribución legal AGPL/upstream se conserva en `LICENSE` y
  `THIRD_PARTY_NOTICES.md`.
- **Límites:** el actualizador nativo no se activa en producción; faltan clave Ed25519 real, feed
  público aprobado, Authenticode (artefacto `NotSigned`), Linux real C-01 y validación de campo.
  Informe: `docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md`,
  `docs/chatsy/NATIVE_UPDATER_VALIDATION.md`, `docs/chatsy/RELEASE_V030.md`.

### Verificación v0.3.0

- **Build y checks:** `pnpm chatsy:portable:build` exit 0; `check-chatsy-artifacts` OK
  (20,498 entradas en `app.asar`, 1,400 archivos verificados, 14 marcadores prohibidos
  ausentes); `chatsy:version:check` OK (`0.3.0`); `chatsy:i18n:check` OK (7,859/425);
  `chatsy:branding:check` OK (46/19); `chatsy:providers:check` OK (71/44);
  `build:builtin-knowledge:check` OK; `typecheck:node`/`typecheck:web` exit 0;
  `oxlint --deny-warnings` y `oxfmt --check` OK (54 archivos); `git diff --check` OK.
- **Pruebas finales (sin solapes):** main afectado 24 archivos **339 passed, 1 failed**;
  el único fallo es el preexistente y ajeno de `chromiumFlags.test.ts` (Linux Wayland espera
  llamada individual `enable-features` vs. lista combinada; archivos idénticos a la base
  v0.2.4); sin él, 23 archivos **328 passed, 0 failed** (incluye 7 archivos del updater
  **78 passed** y `provider.test.ts` **22 passed**). Shared updater **21 passed** (2
  archivos); scripts hardening **8 passed** (2 archivos); renderer AboutSettings +
  useDoctorController **29 passed** (2 archivos; AboutSettings 11 con 2 nuevas del panel).
  Total **397 passed** + 1 fallo preexistente; alcance de misión **386 passed, 0 failed**.
- **Validación portable dinámica:** `validate-native-updater-030.mjs` **PASS, 49
  aserciones, 0 fallos**; `native-updater-validation.json` SHA-256
  `b40cf6727175951871ab01533303c32edcc44cf15a898c7a729c659db0790f6f`; arranque limpio,
  preboot health-check, swap real 0.2.4→0.3.0 con 1,401 archivos por lado, respaldo
  automático verificado, rollback con restauración de datos y copia de recuperación, commit
  real con limpieza de rollback/staging, cierre limpio, fixture de release simulada firmado
  y verificado, documentos empaquetados coincidentes y 0 rastros visibles
  `Cuenta de Cherry`/`provider-cherry-account` en el asar (fila renombrada a
  `provider-local-account`/«Cuenta local predeterminada»). Histórico v0.2.4 intacto; sin
  procesos residuales; `CHATSY_APP_UPDATES_ENABLED=false`.
- **Evidencia y límites:** `docs/chatsy/RELEASE_V030.md`,
  `docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md`,
  `docs/chatsy/NATIVE_UPDATER_VALIDATION.md` y
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-030\evidence\`. Pendientes:
  clave Ed25519 de producción, feed público, Authenticode, Linux C-01 y campo. Sin push ni
  release público.

## 0.2.4 — 2026-12-20

> Candidato integrado en la rama `chatsy-development` para reauditoría dirigida de DIESEL y
> aceptación del propietario; no es una autorización de distribución pública. Cierra los hallazgos
> F-01..F-06 de la auditoría 014-B (`DIESEL_AUDIT_V023.md`) sin funciones nuevas, sin cambios de
> branding y sin Native Updater. Commit base: `1613bcacaca9bf541f174af0b0c2d4c436f34d72` (v0.2.3).
> Artefacto final: `dist/CHATSY-STUDIO-0.2.4-win-x64-portable.zip` (449,391,837 bytes;
> SHA-256 `9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad`; SHA-512
> `bbf3d8f9072bc5db08f865f75808237644c2d1701c903b8641630af8ee13a6546541d5d8bbd2e5466ce62e8ccc6ab96389cc0043f7491fd8933c8be8616c79b0`).
> Históricos v0.1.2, v0.2.0, v0.2.1, v0.2.2 y v0.2.3 intactos; sin push ni release público.

### F-01 — Privacidad de logs endurecida

- `src/shared/utils/redaction.ts` y `LoggerService` cubren Authorization/Proxy-Authorization Basic
  y Bearer, cabeceras de autenticación, PEM y `ENCRYPTED PRIVATE KEY`, Stripe, Slack, GitHub
  clásico/fine-grained, Google API/OAuth, Azure SAS y claves compartidas, credenciales en URL y
  query params, JWT, AWS y prefijos de proveedores compatibles en mensajes, strings anidados, JSON
  serializado, contexto, errores y stacks.
- Se conservan `isSensitiveKey`, la exención numérica de contadores y los diagnósticos benignos
  (`promptTokens=123`, `author:`); `LoggerService` aplica una pasada final antes de persistir u
  observar. `PRIVACY.md` y `docs/chatsy/SECURITY.md` documentan solo garantías demostradas y sus
  límites: es defensa por campos/patrones, no DLP universal.
- Pruebas: `redaction.test.ts` 79 passed; `LoggerService.test.ts` 16 passed; nuevo
  `LoggerService.fileRedaction.test.ts` 2 passed con `DailyRotateFile` real y lectura de archivos
  generados 100 % sintéticos.

### F-02 — Replay MCP por allowlist y sin basename de media ilegible

- El replay MCP sin herramientas vinculadas reconstruye solo `content` + `structuredContent`;
  descarta metadatos internos conocidos y hermanos superiores arbitrarios (rutas, IDs, refs) en
  vez de usar una denylist, y conserva sin filtrar los campos de negocio dentro de
  `structuredContent`. También cubre resultados MCP solo texto cuando el servidor está
  deshabilitado/desconectado.
- El aviso de media ilegible omite también el basename: solo modalidad, MIME y dimensiones; sin
  ruta, nombre, `fileEntryId` ni excepción. Documentado en `DIESEL_FINDINGS_RESOLUTION.md`.

### F-04, F-05, F-06, F-03 y deuda técnica

- **F-04:** las pruebas POSIX que retornaban temprano en Windows ahora usan `it.skipIf`/`itPosix`
  (`fs.test.ts` 10, `dataReset.test.ts` 5) y se reportan como skipped; la validación dinámica
  POSIX/symlink/fsync queda trasladada a la misión Linux (C-01), sin declarar soporte Linux.
- **F-05:** el validador v0.2.4 guarda inventarios completos pre/post, delta clasificado
  (Chromium/LevelDB, respaldo del validador, logs/sidecars), bytes reales vs UTF-16/code points y
  hash del reporte; conserva sin reescribir la evidencia v0.2.3 y corrige el conteo 272→280/282 y
  los 109,261 caracteres UTF-16 frente a bytes reales.
- **F-06:** pruebas dirigidas para las 12 unidades, incluidas redacción real en archivos, replay
  MCP activo/inactivo con visión y solo texto, cuarentena/restauración, retención, escritura
  atómica, fallback local, validación de hosts, namespace de modelos, `tool_choice`, cancelación
  MCP y ejecución real de shim `.cmd` con cross-spawn 7.1.2; matriz y niveles en
  `DIESEL_FINDINGS_RESOLUTION.md` §7.
- **F-03:** incidente `0xC0000005` del lote renderer registrado como no reproducido y de causa
  indeterminada; evidencia original preservada; sin cambio de código productivo.
- **AiService:** 2 fallos preexistentes ajenos a U-09 registrados como deuda técnica; no se
  alteraron expectativas ni se deshabilitaron pruebas.
- Versión `0.2.4` en `package.json`, `CHATSY_VERSION`, `product-manifest.json`, notas bilingües de
  `electron-builder.yml`/`release-history.json` y documentos portables; `appId`, protocolo
  `chatsy://`, layout `chatsy-data/`, vault, branding y defaults de privacidad sin cambios.

### Verificación v0.2.4

- **Build y checks:** `pnpm chatsy:portable:build` **exit 0**; `check-chatsy-artifacts` **OK**
  (20,498 entradas en `app.asar`, 432 licencias/avisos, 4,555 archivos de texto, 1,400 archivos
  verificados, 14 marcadores prohibidos ausentes); `chatsy:i18n:check` OK (7,822 claves renderer y
  425 main, UTF-8 estricto); `chatsy:branding:check` OK (46 assets/19 recursos);
  `chatsy:providers:check` OK (71 proveedores/44 OpenAI-compatible);
  `build:builtin-knowledge:check` OK; `typecheck:node`/`typecheck:web` exit 0; `oxlint
  --deny-warnings` y `oxfmt --check` OK sobre 14 archivos TS modificados.
- **Pruebas dirigidas finales (sin solapes):** main 22 archivos **1,020 passed, 32 skipped, 2
  failed** (solo los 2 fallos preexistentes de `AiService.test.ts`); shared `redaction.test.ts`
  **79 passed**; scripts `chatsy-014c-hardening.test.ts` **3 passed**; renderer 3 archivos
  **116 passed**. Total **1,218 passed, 32 skipped** más los 2 fallos de deuda técnica de
  `AiService`.
- **Validación portable real:** `validate-portable-024.mjs` **PASS**, 109 aserciones, 0 fallos;
  reporte SHA-256
  `426f9e4bdd4325b10c239cf26b9958f766bb29c3b9a984e490cdac3cdf1862d5`; inventarios 271→280
  archivos, 0 faltantes inesperados, 5 preservados; 2 logs = 93,153 bytes/92,813 unidades UTF-16
  y 4 sidecars = 2,528 bytes, 0 fugas; actualización 0.2.3→0.2.4, vault, backup y restore
  comprobados.
- **Evidencia y límites:** detalle en `docs/chatsy/RELEASE_V024.md`,
  `docs/chatsy/DIESEL_FINDINGS_RESOLUTION.md` y `docs/chatsy/PORTABLE_VALIDATION.md`; artefactos
  históricos y evidencia v0.2.3 intactos; sin push ni release público.

## 0.2.3 — 2026-12-20

> Candidato integrado en la rama `chatsy-development` para validación interna y aceptación del
> propietario; no es una autorización de distribución pública. Consolida selectivamente 17 commits
> de Cherry Studio `main` en 12 unidades (auditoría `DIESEL_UPSTREAM_AUDIT_001`) más el soporte de
> pruebas `fac69afab5` para U-03, sin merge de `v2.2.9`, sin actualizar `CHATSY_UPSTREAM_VERSION`
> (`2.2.8`) y sin cambios políticos o cosméticos. Artefacto final:
> `dist/CHATSY-STUDIO-0.2.3-win-x64-portable.zip` (449,387,211 bytes; SHA-256
> `f1de6b22727035af3e1b3e437ec32f12fd2d8e929f8efc92778f7fb53eea8ffc`; SHA-512
> `c4c84812762d037285d0f8c9af274ade18dbd776269cee74b5a4b7ecbaa080bb8425592e8f2109dddab55b963fa8771600354a55f5afc3aeea453b150e811023`).
> Históricos v0.1.2, v0.2.0, v0.2.1 y v0.2.2 intactos; sin push ni release público.

### Toolchain de build y compatibilidad Windows

- Node.js fijado en `26.15.1` (`.node-version`, `.nvmrc`, `engines.node >=26.15.1 <27`) para
  CVE-2026-143945: corrupción de memoria crítica en `JSON.parse` de V8 14.6, presente en Node 26
  hasta 26.15.0 y corregida en 26.15.1; Node 24/22 no estaban afectados. El riesgo es de
  herramientas de desarrollo/CI/build, no del runtime Electron 45.2.2 empaquetado (Node 24.22.2),
  que no se actualizó.
- `cross-spawn` actualizado a `7.1.2` (pin directo, override de workspace y lockfile propios) para
  la resolución de comandos `.cmd/.bat` en Windows; `pnpm install --frozen-lockfile` y
  `pnpm why cross-spawn` confirman una sola versión instalada.

### Privacidad de logs y replay de media de herramientas

- **Logs (U-02):** nuevo `redaction.ts` con patrones Google API key/JWT, `maskSecretTokens()` y
  enmascarado en `LoggerService` de mensajes, strings anidados, errores, stacks y tareas de
  error/observabilidad; conserva la redacción de campos sensibles de CHATSY (`isSensitiveKey`) con
  exención acotada para contadores numéricos de tokens (`promptTokens`, `totalTokens`, etc.). No
  es DLP completo: secretos arbitrarios sin formato reconocido o texto libre del usuario pueden
  persistir en logs; revísalos antes de compartirlos.
- **Replay de media (U-03a..e + test-only `fac69afab5`):** normalización de salidas de herramientas
  no vinculadas; hidratación de `image_ref` persistida para modelos de visión en cables
  OpenAI/Ollama; conservación de `structuredContent` y campos de negocio; eliminación del envelope
  interno (`image_ref`, `fileEntryId`, `_meta`, `metadata`, `isError`) en replays solo texto; y
  presupuesto de media multi-paso que protege únicamente resultados posteriores al último
  assistant (`outboundMediaBudget.ts` / `durableMediaExtension.ts`). Si el archivo persistido falta
  o no puede leerse, el aviso textual de CHATSY solo muestra basename/MIME, **sin ruta local
  absoluta, `fileEntryId` ni detalle de excepción**. La fila persistida no se modifica.

### Integridad de restauración, respaldos y escritura atómica

- **Cuarentena de restauración (U-04):** `quarantineCorruptJournal()` renombra journal y árbol
  `restore-staging` a `*.corrupt-<epoch>` con `renameDurable` en vez de borrar el staging, que
  puede contener la única copia de la base viva en `aside/`. `dataReset.shouldWipe()` limpia solo
  `restore-staging.corrupt-<dígitos>` además de los nombres exactos existentes; las cuarentenas no
  se recogen automáticamente, pueden contener datos sensibles y ocupar espacio.
- **Retención de respaldos (U-05):** `LegacyBackupManager.cleanupOldBackups()` ordena por
  timestamp del nombre (14 dígitos normalizados a 17), desempata por `mtime` y nombre;
  `listLocalBackupFiles()` usa `lstat`, excluye symlinks (incluidos colgantes) y omite entradas
  ilegibles con warning. Aplica a retención local, WebDAV y S3; no cambia formato ni cifrado.
- **Escritura atómica POSIX (U-06a/U-06b):** `fs.ts` preserva el modo POSIX (`mode & 0o777`) del
  destino existente salvo `mode` explícito; sigue el symlink final (incluidas cadenas colgantes,
  límite 40 saltos) y actualiza el archivo enlazado sin reemplazar el enlace. Cubre
  `prepareAtomicWrite`/`atomicWriteFile`/`atomicWriteIfUnchanged`; streams y copias entre
  dispositivos quedan fuera. En Windows no cambia la herencia de modo; las pruebas de symlink
  POSIX se omiten allí por privilegios y requieren validación Linux real (C-01).

### Proveedores, modelos locales, agentes y MCP

- **Fallback de modelos locales (U-07):** `LocalModelDownloadError` con hasta 4 intentos y
  diagnóstico saneado por intento (`origin+pathname`, sin query/fragmento/ruta local), límites Zod
  y `errorDetail` opcional; mirror sticky; UI/renderer muestran detalle acotado. Documentación de
  modelos locales actualizada. Sin migración de esquema.
- **Hosts API (U-08):** validación cruda de autoridad `http(s)://` en el renderer, rechazando
  prefijos malformados, espacios, controles y backslashes sin romper URLs válidas.
- **Merge de modelos (U-09):** `normalizeModelId()` y `seenFull`/`seenBare` evitan colisiones entre
  IDs con namespace; solo IDs planos coinciden por sufijo.
- **`tool_choice` huérfano (U-10):** `customParamsFetch.ts` elimina el `tool_choice` del snapshot
  personalizado cuando el body no envía tools/functions y el SDK no añadió uno propio.
- **Tareas MCP (U-11):** `ClientMcpConnection` compone signal para `getTask`/`updateTask`/
  `cancelTask` y usa `AbortSignal.any` en polling; al cerrar la conexión aborta peticiones y
  polling sin cancelar remotamente tareas de usuario.

### Empaquetado, actualización portable y verificación v0.2.3

- Versión `0.2.3` en `package.json`, `CHATSY_VERSION`, `product-manifest.json`, notas bilingües de
  `electron-builder.yml` / `resources/cherry-studio/release-history.json`, documentación portable
  y nombres de artefactos. Sin cambios de `appId`, protocolo `chatsy://`, layout `chatsy-data/`,
  formato del vault, autenticación ni identidad visual; sin autoactualización ni instalador.
- `dist/SHA256SUMS-0.2.3.txt` y `dist/SHA512SUMS-0.2.3.txt` generados por
  `scripts/chatsy/build-portable-zip.mjs`; hashes recalculados con `Get-FileHash` y coincidentes. ZIP
  extraído con 7-Zip: 1,401 archivos, 301 carpetas, 1,115,402,210 bytes; `SHA256SUMS.txt` interno
  con 1,400 archivos; `check-chatsy-artifacts` OK (20,498 entradas asar, 432 licencias/avisos,
  4,555 textos, 1,400 hashes, 14 marcadores prohibidos ausentes).
- Matriz completa de decisiones/adaptaciones en `docs/chatsy/UPSTREAM_ADOPTION_MATRIX.md`; informe
  de release, pruebas, bloqueadores y evidencia en `docs/chatsy/RELEASE_V023.md` y
  `docs/chatsy/PORTABLE_VALIDATION.md`.
- **Pendientes preservados:** validación real de proveedores con credenciales del propietario
  (OpenRouter identidad/favicon, generación de imágenes SiliconFlow, Command Code GOAT, OpenCode
  Go, CHATSY HOME), A-02 Authenticode, Linux real (C-01), USB físicos/segunda PC/VM limpia, Norton
  en entorno limpio, revisión legal N-07 y riesgos heredados documentados.

### Verificación v0.2.3

- `pnpm typecheck:node`/`typecheck:web` exit 0; `pnpm chatsy:portable:build` exit 0; checks
  `chatsy:i18n:check` OK (7,822/425 claves), `chatsy:branding:check` OK (46/19),
  `chatsy:providers:check` OK (71/44), `build:builtin-knowledge:check` OK y metadatos de release
  0.2.3 con notas bilingües idénticas (`exactNotesMatch=true`, 41 entradas).
- Pruebas: main dirigido 19 archivos, **931 passed / 17 skipped** (2 fallos preexistentes ajenos
  en `AiService.test.ts`); main ampliado 74 archivos, **1,128 passed / 20 skipped**; renderer
  dirigido 3 archivos 116 passed y utils ampliado con `--maxWorkers=2` 68 archivos /**1,451
  passed**; shared completo 163 archivos /**2,958 passed / 2 skipped**; scripts dirigidos 3
  archivos/19 passed; cobertura U-02..U-11 detallada en `RELEASE_V023.md`. `oxfmt --check`
  dirigido (48 archivos) OK; `oxlint --deny-warnings` dirigido (45 archivos) exit 0, 0
  diagnósticos; `git diff --check` OK.
- **ZIP, extracción y hashes:** `CHATSY-STUDIO-0.2.3-win-x64-portable.zip` 449,387,211 bytes;
  SHA-256 `f1de6b22…` y SHA-512 `c4c84812…` (completos arriba); `Get-FileHash` coincide
  (`MATCH_SHA256=true, MATCH_SHA512=true`); 7-Zip: 1,401 archivos, 301 carpetas, 1,115,402,210
  bytes, 1,400 hashes internos; `check-chatsy-artifacts` OK (20,498 entradas asar, 432
  licencias/avisos, 4,555 textos, 1,400 hashes, 14 marcadores ausentes).
- **Prueba real:** extracción limpia 0.2.3 + origen 0.2.2 sembrado + actualización 0.2.2 → 0.2.3
  conservando `chatsy-data` (272 → 280 archivos; 2 archivos Skill con hash idéntico;
  asistente/MCP/KB/Skill/nota conservados; vault cifrado, misma contraseña maestra; backup
  cifrado/restore; conversación exacta y mensajes 2→4; 2 logs sin secretos): **PASS 106/106
  aserciones, 0 fallos**, 3 arranques con cierre limpio código 0 sin cierres forzados, sin red
  externa/proxy/errores. Evidencia en
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-023\evidence\`.
- **Históricos intactos:** v0.1.2, v0.2.0, v0.2.1 y v0.2.2 en `dist/` sin cambios (ZIP v0.2.2 y
  sus checksums revalidados: `MATCH_SHA256=true, MATCH_SHA512=true`). Los commits concurrentes
  de NOVA quedan separados del commit de EXTRA.

## 0.2.2 — 2026-12-20

> Candidato integrado en la rama `chatsy-development` para validación interna y aceptación del
> propietario; no es una autorización de distribución pública. Consolida sobre v0.2.1 los commits
> locales `7b4f29c98f` (SiliconFlow), `7276deed38` (capacidades de modelos) y `b4118a2475`
> (identidad OpenRouter CHATSY STUDIO). Artefacto final:
> `dist/CHATSY-STUDIO-0.2.2-win-x64-portable.zip` (449,380,456 bytes; SHA-256
> `dd16b8b1cca93fecffec68f060dcd14b99f9894a1d1ca719bdde6d18e57c4eb0`; SHA-512 `38f3dcb460e6c6db5b2bb6b5f12fcef333a348f6dd7b16f22f327df93c3cf0eb285f6bb88b67aa8f9bb705d75a6c1eac3cd8ebf48bc65609d48b2ae70a5ca3dd`). Históricos v0.1.2, v0.2.0 y v0.2.1 intactos; sin push ni
> release público.

### SiliconFlow — global por defecto y China regional opcional

- El preset `silicon` usa por defecto `https://api.siliconflow.com` exacto (sin `/v1`) para
  `openai-chat-completions` y `anthropic-messages`; la resolución de configuración añade `/v1`
  exactamente una vez en chat, embeddings, Anthropic Messages, imágenes y `GET /v1/models`, sin
  `/v1/v1`. Los overrides personalizados de `baseUrl` siguen teniendo prioridad.
- Nuevo preset independiente y opcional `silicon-cn` (`presetProviderId: 'silicon'`) con
  `https://api.siliconflow.cn/v1`, Anthropic `https://api.siliconflow.cn`, enlaces `.cn` y los
  mismos 59 modelos/contratos de razonamiento que Global. `SiliconExtension` acepta el alias y el
  icono/panel de facturación cubren ambos presets; allowlist de popups `.com`/`.cn` con
  `sandbox: true`.
- Enlaces internacionales (API key, docs, modelos, web, facturación/recarga) apuntan a
  `siliconflow.com`; sin cambios de autenticación (`Authorization: Bearer`/API keys). El seeding
  insert-only añade `silicon-cn` sin sobrescribir `silicon` ni claves/modelos/endpoints existentes.
- **Validación real:** sincronización real de catálogo reportada **PASS** por el propietario al
  usar `https://api.siliconflow.com` sin `/v1` con su API key; generación real de imágenes
  **PENDING - OWNER ACTION REQUIRED**. Pruebas: provider-registry 47/708 (incluido
  `silicon-regional.test.ts`), `config.test.ts`, `listModels.test.ts`,
  `siliconProvider.test.ts`, `ProviderService.readMerge.test.ts`, `oauth.test.ts`,
  `providerSpecificSettingsRegistry.test.ts`, `MainWindowService` y UI icons.

### Capacidades de modelos — detección oficial y preservación de ajustes

- Nuevo extractor puro `src/main/ai/provider/modelMetadata.ts` y orden canónico compartido en
  `src/shared/utils/model.ts`: interpreta `architecture.input_modalities`/`output_modalities`/
  `modality`, `supported_parameters`, `reasoning`, `endpoints`/`supported_endpoints`,
  `tags`/`modelType`, `capabilities`, `types`/`features`, `sub_type` de SiliconFlow y límites;
  diferencia reconocimiento de generación (`input image` ≠ `output image`), audio/vídeo/
  transcripción, embeddings, rerank, tool calling y salida estructurada; programación/traducción
  con salida de texto siguen siendo conversacionales.
- Integración en `listModels.ts` para OpenAI-compatibles y proveedores específicos (OpenRouter,
  SiliconFlow `sub_type=embedding|reranker|text-to-image|image-to-image|speech-to-text|text-to-video`,
  AIHubMix, Vercel AI Gateway, Copilot, Ollama, LM Studio, PPIO, Poe, CommandCode, Codex,
  Together, Jina, Hugging Face, OpenAI y fallback).
- `modelSync.ts` prioriza la metadata oficial cuando declara capacidades/modalidades; el catálogo
  estático solo completa campos no declarados. `toCreateModelDto` reenvía capacidades y
  modalidades para modelos custom y preset-backed; `ModelService` guarda solo deltas frente al
  baseline; `useProviderModelPullReconcile` conserva capacidades/modalidades locales mientras
  refresca endpoints. Los ajustes manuales/detectados sobreviven a sincronizaciones y
  actualizaciones de catálogo.
- Pruebas: `modelMetadata.test.ts`, `listModels.test.ts`, `ModelService.test.ts`,
  `modelSync.test.ts`, `useProviderModelPullReconcile.test.ts`, `useProviderModelSync.test.tsx`,
  `ProviderSpecificSettings.test.tsx`, `src/shared/utils/__tests__/model.test.ts`. Validación
  real contra APIs con credenciales del propietario: **PENDING - OWNER ACTION REQUIRED**.

### Identidad de aplicación OpenRouter — CHATSY STUDIO

- `src/main/utils/http.ts`: `defaultAppHeaders` usa la URL oficial existente del proyecto
  `https://github.com/doc-haz/chatsy-studio` (`CHATSY_REPOSITORY_URL`) en `HTTP-Referer` y
  `APP_NAME` en `X-Title`, eliminando `https://cherry-ai.com` como valor por defecto. Nuevo
  `openRouterAppHeaders` añade `X-OpenRouter-Title: CHATSY STUDIO` manteniendo `X-Title` como
  alias de compatibilidad.
- `src/main/ai/utils/provider.ts`: `getProviderAppHeaders` aplica el trío OpenRouter solo a
  proveedores canónicos/registrados de OpenRouter; los demás canónicos reciben el par genérico y
  CHATSY HOME/custom (`presetProviderId: null` o copias con id propio) siguen sin atribución
  automática, conservando sus `settings.extraHeaders`. Cubre chat, razonamiento, visión, Anthropic
  Messages, embeddings, imágenes, reranking y listado de modelos.
- **Favicon PENDING:** OpenRouter no expone cabecera ni API cliente para el icono; la nueva app
  queda separada de Cherry Studio, pero el favicon CHATSY requiere que el propietario aloje
  públicamente un recurso oficial existente y/o lo solicite a OpenRouter Support. No se inventó
  ningún dominio; el historial previo de 60.1K tokens bajo «Cherry Studio» no se migra
  automáticamente. Instrucciones breves de confirmación en `docs/chatsy/RELEASE_V022.md` §7.
- Pruebas: `http.test.ts`, `providerAttributionHeaders.test.ts`, `config.test.ts`,
  `listModels.test.ts`, `transport.test.ts`, `McpServerService.test.ts`. No se tocaron
  credenciales, conversaciones, bases de conocimiento ni avisos legales.

### Empaquetado, actualización portable y conservación de datos

- Versión `0.2.2` en `package.json`, `CHATSY_VERSION`, `product-manifest.json`,
  `electron-builder.yml`, `resources/cherry-studio/release-history.json`, documentación portable y
  nombres de artefactos. Sin cambios en `appId`, protocolo, layout portable, formato del vault ni
  identidad visual.
- `docs/chatsy/PORTABLE_UPDATE_GUIDE.md`, `LEEME.txt` y `README-PORTABLE.txt` documentan el
  procedimiento seguro de actualización: cerrar la app, copiar la carpeta/`chatsy-data` como
  rollback, verificar hashes, extraer el ZIP nuevo en una carpeta nueva y copiar `chatsy-data/`
  junto al nuevo ejecutable (o reemplazar solo archivos de app conservando `chatsy-data/`), abrir
  y comprobar. Sin autoactualización ni instalador; tras migrar SQLite no hay downgrade soportado.
- Se conservan conversaciones, asistentes importados, credenciales/vault, Skills, servidores MCP,
  bases de conocimiento, ajustes y archivos de usuario; prueba real desde extracción limpia y
  actualización v0.2.1 → v0.2.2 registrada en `docs/chatsy/PORTABLE_VALIDATION.md` y
  `docs/chatsy/RELEASE_V022.md`.

### Verificación v0.2.2

- `pnpm typecheck:node`/`typecheck:web` exit 0; `pnpm chatsy:portable:build` exit 0;
  `oxfmt --check .` OK (10,905 archivos); `oxlint --deny-warnings` exit 0, 0 diagnósticos (solo aviso informativo de `@shadcn/lint` en stderr); `git diff --check` OK.
- Checks: `chatsy:i18n:check` OK (7,822/425 claves), `chatsy:branding:check` OK (46/19),
  `chatsy:providers:check` OK (71/44), `chatsy:artifacts:check` OK y
  `build:builtin-knowledge:check` OK.
- Pruebas dirigidas: main 8 archivos/511 passed; provider-registry 47/708; renderer 6/83; shared
  1/63; scripts de empaquetado/i18n/manifiesto 3 archivos, 19 passed.
- **ZIP y hashes:** `CHATSY-STUDIO-0.2.2-win-x64-portable.zip` 449,380,456 bytes; SHA-256
  `dd16b8b1cca93fecffec68f060dcd14b99f9894a1d1ca719bdde6d18e57c4eb0`; SHA-512 `38f3dcb460e6c6db5b2bb6b5f12fcef333a348f6dd7b16f22f327df93c3cf0eb285f6bb88b67aa8f9bb705d75a6c1eac3cd8ebf48bc65609d48b2ae70a5ca3dd`; `SHA256SUMS-0.2.2.txt`/`SHA512SUMS-0.2.2.txt`
  recalculados con `Get-FileHash` (`Get-FileHash SHA-256/SHA-512: MATCH_SHA256=true, MATCH_SHA512=true`). `check-chatsy-artifacts` OK
  (20,498 entradas asar, 432 licencias, 4,555 textos,
  1,400 hashes internos, 14 marcadores ausentes).
- **Prueba real:** extracción limpia 0.2.2 + extracción limpia 0.2.1 con datos sembrados + actualización copiando chatsy-data (271 archivos idénticos byte a byte) a una extracción limpia 0.2.2: **PASS 99/99 aserciones**, 0 fallos, 3 arranques con cierre código 0 sin cierres forzados, sin hosts externos, conexiones TCP externas ni peticiones al proxy, sin errores de consola; el arranque actualizado mostró el diálogo normal de confirmación de salida por tarea en segundo plano y se confirmó «Interrumpir y salir» sin forzar el proceso. Evidencia en
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-022\evidence\`.
- **Históricos intactos:** v0.1.2, v0.2.0 y v0.2.1 en `dist/` sin cambios.

### Pendientes y acciones del propietario

- **LIVE PROVIDER VALIDATION PENDING - OWNER ACTION REQUIRED:** confirmar la nueva app OpenRouter
  con una solicitud real autorizada (ver `RELEASE_V022.md` §7), generación real de imágenes con
  SiliconFlow, Command Code GOAT, OpenCode Go, CHATSY HOME y otros proveedores con credenciales
  reales. Favicon OpenRouter pendiente de publicación pública/solicitud a soporte.
- A-02 Authenticode, segunda PC/VM limpia, USB físicos CHATSY PRIME/LAB, Linux x64 real (C-01),
  revisión legal N-07, Norton en entorno limpio, riesgos A-06/B-01/B-02, F-05 (`jq`), F-06
  (puerto 1001 PID 4) y fallos ambientales de watcher/symlinks/timeout de lote.

## 0.2.1 — 2026-12-20

> Candidato integrado en la rama `chatsy-development` para validación interna y aceptación del
> propietario; no es una autorización de distribución pública. Artefacto final:
> `dist/CHATSY-STUDIO-0.2.1-win-x64-portable.zip` (449,380,950 bytes; SHA-256
> `20c73186c2693d803948ca27f0b09c14eaae50be098a7cd66ccb93d6ab9802ec`).

### Command Code GOAT — HOTFIX-001

- Envía el encabezado `CommandCode-Session-Id` estable por conversación/sesión de agente en los
  tres endpoints del Provider API (`chat/completions`, `responses`, `messages`), con paridad
  funcional respecto al parche upstream CherryHQ/cherry-studio PR `#28652` (commit `8d6f351`).
- Nuevo helper `src/main/ai/provider/conversationHeader.ts`: normaliza valores a 1–256 caracteres
  ASCII imprimibles (trim; valor inválido → `session-<sha256>` determinista; sin identificador →
  UUID fresco) y solo transforma `CommandCode-Session-Id` (OpenCode y otros proveedores intactos).
- Cobertura: chat/agentes (streaming, reintentos y reparación de tool calls), compresión de
  contexto (`resolveCompressionModel`), gateway API HTTP y Pi Durable (`prepareGatewayMessage` y
  `AiStreamManager.streamPrompt` con `conversationId`); encabezados explícitos del proveedor o del
  llamador se respetan; proveedores ajenos en el mismo host no reciben el encabezado.
- La sesión se deriva de identificadores persistidos en SQLite (`topic.id` / `agent_session.id`);
  prueba con reapertura real de SQLite. Sin dependencias nuevas ni cambios en CHATSY HOME/vault.

### Correcciones de auditoría independiente (MISIÓN 009, NOVA) y revisión M010

- **F-01 (HIGH, privacidad):** `app.notification.center.official.enabled` vuelve a ser `false` por
  defecto en la fuente (`scripts/data-classify/data/target-key-definitions.json`) y en
  `preferenceSchemas.ts` regenerado; v0.2.0 lo había revertido a `true` al regenerar. Restaura las
  pruebas `cherryCloudIsolation.test.ts` y `preferenceSchemas.test.ts`. M010 volvió a ejecutar el
  generador y confirmó que el default permanece `false`; perfil nuevo del ZIP lo verifica en vivo.
- **F-02/F-08 (LOW):** `isValidCredentialBackup` comparte `isValidScryptParams` con
  `isValidVaultFile`; M010 añadió presupuesto de memoria scrypt de 64 MiB (`128*N*r <= 64 MiB`) y
  validación de salt base64 de 16–64 bytes para rechazar respaldos locales manipulados con
  parámetros de varios GiB, manteniendo compatibilidad con el coste por defecto y los respaldos
  legítimos de v0.2.0/v0.2.1. Pruebas añadidas en `vaultCore.test.ts`.
- **F-07 (MEDIUM):** `src/main/ipc/handlers/app.ts` usa `Boolean(application.getPath('app.portable.root'))`
  en lugar de importar `@main/core/paths/constants` (que ejecutaba efectos secundarios de Electron
  al cargar el módulo); restaura la carga de `app.test.ts` (12/12).
- **F-03/F-04 (INFORMATIONAL):** `scripts/chatsy/build-portable-zip.mjs` calcula SHA-256/SHA-512
  en streaming, ejecuta `check-chatsy-artifacts.mjs` sobre el staging antes de escribir ZIP o
  checksums en `dist/` y limpia solo las salidas parciales de la versión actual si falla la
  creación del ZIP/checksums. `desktop-packaging.test.ts` cubre el orden y el hashing en streaming.

### UNICODE-001 — integridad Unicode y localización española

- **Causa raíz:** PowerShell 5.1 usa `$OutputEncoding=us-ascii` (CP20127) al canalizar texto a
  `node -`; M008 introdujo las traducciones por ese medio y convirtió acentos, ñ, diéresis, `→` y
  otros caracteres no ASCII en `?` (`canción → niño` se reprodujo como `canci?n ? ni?o`). Se
  corrompieron 34 cadenas `es-MX` (catálogos remotos, onboarding, vault, Configuración general) y
  el separador `→` de `local_note` en los 19 locales; las 46 claves nuevas de `es-ES` quedaron en
  inglés y su resumen de privacidad desactualizado.
- **Corrección:** se repararon los textos `es-MX` con tildes/diéresis/ñ/¿…?/`→` correctos, se
  tradujeron al español las 46 claves nuevas de `es-ES` y el resumen de privacidad, y se restauró
  `→` en los 19 locales; sin sustituciones artificiales ni eliminación de acentos. Se añadieron
  `scripts/chatsy/i18n-integrity.mjs`, su prueba y la integración en `chatsy:i18n:check`: UTF-8
  estricto, U+FFFD, mojibake, `?` dentro de palabras, preguntas desbalanceadas en español y
  paridad de flechas respecto a `en-US`; el empaquetador ejecuta el check antes de construir.
- **Cobertura añadida:** SSE con el texto exacto partido byte a byte, API Gateway en streaming,
  terminal Ghostty byte a byte, matcher de terminal con `StringDecoder`, SQLite + reapertura,
  archivos/JSON UTF-8 y archivos de locales. En el ZIP v0.2.1 se validó en vivo el texto exacto
  «El médico realizó una valoración clínica… 🚀🧠» por la UI, streaming SSE fragmentado, SQLite,
  exportación Markdown y reapertura tras mover la carpeta; los menús/bienvenida/gate/vault se
  inspeccionaron en español sin `?` corruptos ni U+FFFD. Los scripts de release/generación usan
  UTF-8 explícito.

### Hotfix SiliconFlow — Global por defecto y China regional opcional

- **Global como predeterminado:** el preset `silicon` (SiliconFlow) usa la base exacta
  `https://api.siliconflow.com` (sin `/v1`) en `openai-chat-completions` y
  `anthropic-messages`; la capa de configuración/modelos añade `/v1` una sola vez para chat,
  embeddings, Anthropic Messages, imágenes y `GET /v1/models`, sin generar `/v1/v1`.
  `siliconProvider.ts` expone `SILICON_DEFAULT_BASE_URL = 'https://api.siliconflow.com'` y
  formatea el fallback con `formatApiHost`; los endpoints personalizados recibidos del
  configurador se conservan intactos (incluido el opt-out con `#`).
- **China independiente y opcional:** nuevo preset `silicon-cn` (SiliconFlow CN,
  `presetProviderId: 'silicon'`) con `https://api.siliconflow.cn/v1`, Anthropic
  `https://api.siliconflow.cn`, enlaces `.cn` y la misma lista de 59 modelos/contratos de
  razonamiento que `silicon`; `SiliconExtension` lo acepta como alias y su icono reutiliza el
  de SiliconFlow. Añadido a `SystemProviderIds`, `provider.silicon-cn` en los 19 locales y
  panel de facturación para ambos presets.
- **Enlaces internacionales:** obtención de API key `https://cloud.siliconflow.com/account/ak`,
  documentación `https://docs.siliconflow.com/`, modelos
  `https://cloud.siliconflow.com/models`, web oficial `https://www.siliconflow.com`; recarga y
  facturación en `https://cloud.siliconflow.com/expensebill` y
  `https://cloud.siliconflow.com/bills`. Los enlaces de China se conservan para `silicon-cn`;
  la allowlist de popups de facturación acepta ambos dominios y mantiene `sandbox: true`.
  Mini app de SiliconFlow y `.env.example` apuntan al equivalente internacional.
- **Persistencia y compatibilidad:** sin cambios en autenticación (API key manual, formato
  `Bearer`/claves existentes) ni migraciones destructivas. Las filas existentes conservan sus
  claves API, modelos, nombre y `baseUrl` personalizado como override delta; el seeder
  insert-only añade `silicon-cn` sin sobrescribir `silicon`, y las instalaciones nuevas resuelven
  automáticamente el endpoint internacional. La generación de imágenes sigue usando
  `SiliconExtension` (`providerId: 'silicon'`, namespace `providerOptions.silicon`) para ambos
  endpoints.
- **Validación real (addendum del propietario):** cambiar la dirección API de SiliconFlow a
  `https://api.siliconflow.com` sin `/v1`, conservando la misma API key, recuperó el catálogo de
  modelos → **sincronización real de catálogo: PASS** (sin compartir credenciales). La
  validación real de generación de imágenes con el ZIP/cuenta del propietario queda
  **PENDING — OWNER ACTION REQUIRED**; solo se verificó compatibilidad de transporte/routing en
  pruebas.
- **Pruebas añadidas/actualizadas:** `silicon-regional.test.ts` (presets, enlaces, paridad de
  catálogo y contratos), `config.test.ts` (chat/embeddings/Anthropic/imagen, sin `/v1/v1`, auth,
  overrides personalizados), `listModels.test.ts` (`/v1/models` global y CN, Bearer),
  `siliconProvider.test.ts` (default global), `ProviderService.readMerge.test.ts` (instalación
  nueva + preservación de claves/modelos/endpoint personalizado al sembrar China),
  `oauth.test.ts`, `providerSpecificSettingsRegistry.test.ts`, `MainWindowService.test.ts` e
  icono UI. Suites dirigidas en verde: provider-registry 47 archivos/708 passed; main
  config/listModels/siliconProvider/readMerge 4 archivos/368 passed; renderer
  oauth/registro 2 archivos/27 passed; MainWindowService 158 passed; UI icons 53 passed;
  scripts system-provider-ids 2 passed; typecheck node/web, i18n (7,822 claves), branding y
  providers (71 proveedores/44 OpenAI-compatible) OK.

### Hotfix capacidades de modelos — detección oficial, clasificación y preservación

- **Causa raíz:** los fetchers de `listModels.ts` descartaban la mayoría de los metadatos
  oficiales de `/models` y solo marcaban capacidades en casos aislados (OpenRouter imagen/rerank,
  Gemini por métodos, Ollama tools/thinking, etc.); además `enrichFetchedModels` en
  `modelSync.ts` sobrescribía `capabilities`, modalidades y límites detectados con el catálogo
  estático, y `toCreateModelDto` omitía `capabilities` en filas con `presetModelId` y no enviaba
  modalidades. Los selectores de modelos predeterminados y las pestañas de tipo leían esos campos
  incompletos. OpenRouter no interpretaba `architecture`, `supported_parameters`, `reasoning` ni
  `endpoints`; SiliconFlow no consultaba sus familias `sub_type`; PPIO no marcaba embeddings y
  Ollama/LM Studio ignoraban `vision`.
- **Metadatos oficiales:** nuevo helper puro `src/main/ai/provider/modelMetadata.ts` que
  normaliza `architecture.input_modalities`/`output_modalities`, `architecture.modality`,
  `supported_parameters` (array o registro), `reasoning` (descriptor/booleano), `endpoints` y
  `supported_endpoints`, `tags`/`modelType` (Vercel Gateway), `capabilities` (Copilot/Ollama/LM
  Studio), `types`/`features`/modalidades en texto separado por comas (AIHubMix) y límites.
  Diferencia conversación, razonamiento, visión, generación de imágenes, audio
  (reconocimiento/generación/transcripción), vídeo (reconocimiento/generación), embeddings,
  rerank, tool calling y salidas estructuradas; los modelos de programación/traducción con salida
  `text` siguen siendo conversacionales. El reconocimiento (`input image` →
  `image-recognition`, `input audio` → `audio-recognition`, etc.) no implica generación
  (`output image` → `image-generation`, `output embeddings` → `embedding`). El orden canónico de
  capacidades se comparte en `src/shared/utils/model.ts` (`MODEL_CAPABILITY_ORDER` /
  `orderModelCapabilities`) para evitar deltas falsos por orden distinto.
- **Integración por proveedor:** `listModels.ts` usa el extractor en el fallback OpenAI-compatible
  y en OpenAI, Together, Jina, Hugging Face, AIHubMix, Vercel AI Gateway, Codex, Copilot, Poe,
  CommandCode, NewAPI/TokenDance (metadatos y endpoints existentes), PPIO (embeddings), Ollama y
  LM Studio (`vision` y modalidad de imagen). OpenRouter combina `/models`,
  `/embeddings/models`, `/images/models` y rerank, interpretando `architecture`,
  `supported_parameters`, `reasoning` y `endpoints`; los endpoints no-chat se guardan como
  `endpointTypes` (p. ej. `openai-embeddings`), mientras los endpoints chat no alteran el
  enrutado por defecto. SiliconFlow consulta `sub_type=embedding|reranker|text-to-image|image-to-image|speech-to-text|text-to-video`
  sobre `/v1/models` (tolerante a fallos opcionales), por lo que FLUX.1 Schnell y Z-Image Turbo se
  clasifican como generadores de imágenes sin depender de nombres ni del catálogo. Los campos
  opcionales se declaran permisivos en `listModelsSchemas.ts`.
- **Prioridad y ajustes manuales:** en `modelSync.ts`, la metadata oficial de la API prevalece
  cuando declara capacidades/modalidades; el catálogo solo completa categorías no declaradas (si
  la API publica input y output, no resucita flags estáticos no confirmados). `toCreateModelDto`
  envía capacidades ordenadas y `inputModalities`/`outputModalities` tanto para modelos custom
  como preset-backed; `ModelService` guarda únicamente los deltas distintos del baseline, de modo
  que los valores iguales al catálogo no se congelan y los ajustes manuales/detectados se
  conservan tras actualizaciones de catálogo. En el drawer de sincronización,
  `useProviderModelPullReconcile` conserva capabilities y modalidades locales de filas
  existentes mientras refresca `endpointTypes` descubiertos, sin modificar la base de datos.
- **Casos de aceptación cubiertos con regresiones:** Mistral 5 Flash = razonamiento (+ visión,
  tool calling y salida estructurada); Mistral 5 Nano según sus metadatos (el fixture sin flags
  de razonamiento no es razonamiento, sin heurística de nombre); GPT-6 Luna Pro según metadatos
  (razonamiento, visión, tool calling, salida estructurada y entrada de archivos); FLUX.1 Schnell
  y Z-Image Turbo = `image-generation` con salida imagen; GLM-5.4 = visión + vídeo + razonamiento
  + tool calling + salida estructurada, sin generación de imágenes; Qwen3 Embedding 8B =
  `embedding` con salida `vector`, selector de embeddings y exclusión de chat; programación y
  traducción permanecen en conversación. Las pruebas de `ModelService` crean una fila preset con
  capabilities/modalidades detectadas y verifican que un cambio posterior de catálogo y un ajuste
  manual no las sobrescriben; filas sin delta siguen heredando campos nuevos del catálogo.
- **Archivos modificados:** nuevos `src/main/ai/provider/modelMetadata.ts` y
  `src/main/ai/provider/__tests__/modelMetadata.test.ts`; actualizados
  `src/main/ai/provider/listModels.ts`, `listModelsSchemas.ts`, `src/shared/utils/model.ts`,
  `src/renderer/pages/settings/ProviderSettings/utils/modelSync.ts`,
  `src/renderer/pages/settings/ProviderSettings/ModelList/useProviderModelPullReconcile.ts` y
  pruebas de `listModels`, `modelSync`, `ModelService` y `useProviderModelPullReconcile`.
- **Pruebas/checks ejecutados:** `typecheck:node` y `typecheck:web` OK; lote main
  `listModels` + `modelMetadata` + `ModelService`: 3 archivos/**259 passed**; lote main
  relacionado (`listModels.codex`, `listModels.integration`, `config`,
  `ProviderRegistryService` ×3): 6 archivos/**272 passed**; renderer `modelSync` +
  `useProviderModelPullReconcile`: 2 archivos/**48 passed**; renderer relacionado
  (`modelListDerivedState`, `helpers`, `modelPurpose`, `useProviderModelSync`): 4 archivos/**72
  passed**; shared `model.test.ts`: **63 passed**.
- **Alcance y pendientes:** no se tocaron autenticación, credenciales, conversaciones, vault ni
  artefactos históricos; el ZIP de `dist/` sigue sin incorporar este hotfix. La validación real
  contra las APIs con credenciales del propietario y el empaquetado/validación del ZIP actualizado
  quedan **PENDING — OWNER ACTION REQUIRED**. La consulta pública de catálogos de OpenRouter,
  AIHubMix y Vercel durante la investigación confirmó las formas de metadatos usadas en los
  fixtures; no se compartieron claves.

### Hotfix identidad de aplicación OpenRouter — CHATSY STUDIO

- **Causa raíz:** `src/main/utils/http.ts` enviaba por defecto `HTTP-Referer:
  https://cherry-ai.com` y `X-Title: CHATSY STUDIO` en todas las solicitudes canónicas,
  incluido OpenRouter. OpenRouter identifica la aplicación por el valor de
  `HTTP-Referer`; por ello las solicitudes de CHATSY STUDIO se agrupaban bajo la app
  heredada «Cherry Studio» (nombre y favicon de `cherry-ai.com`). `X-OpenRouter-Title` no
  se enviaba y `X-Title` heredado no crea una app independiente.
- **Identidad independiente:** `defaultAppHeaders` usa ahora la URL oficial existente del
  proyecto `CHATSY_REPOSITORY_URL` (`https://github.com/doc-haz/chatsy-studio`, definida en
  `src/shared/utils/chatsyLinks.ts` y usada por `package.json#homepage`) y `APP_NAME`
  (`CHATSY STUDIO`). Nuevo `openRouterAppHeaders` añade `X-OpenRouter-Title: CHATSY STUDIO`
  (encabezado actual documentado) manteniendo `X-Title` como alias de compatibilidad.
  `getProviderAppHeaders` envía el trío OpenRouter solo a proveedores canónicos/registrados
  de OpenRouter; el resto de proveedores canónicos recibe el par genérico
  `HTTP-Referer`/`X-Title`. No se inventaron dominios ni URLs públicas.
- **Cobertura de solicitudes:** el cambio aplica a todas las rutas que pasan por
  `getProviderAppHeaders`: chat, razonamiento y visión (chat completions/responses),
  Anthropic Messages, embeddings, generación de imágenes, reranking y listado de modelos.
  Se verificó con captura real de encabezados SDK en chat y con configuración dirigida por
  modalidad para endpoints Anthropic, embeddings, imágenes y rerank.
- **CHATSY HOME independiente:** los proveedores personalizados (incluido `chatsy-home`,
  `presetProviderId: null`, y copias de presets con id propio) siguen sin recibir
  atribución automática; pueden definir o conservar su propia identidad mediante
  `settings.extraHeaders`. Las cabeceras explícitas del usuario mantienen precedencia.
- **Investigación de favicon (sin cambio de código posible):** la documentación oficial
  de OpenRouter App Attribution solo admite `HTTP-Referer`, `X-OpenRouter-Title`
  (`X-Title` heredado), `X-OpenRouter-Categories` y
  `X-OpenRouter-App-Visibility`; el OpenAPI añade `X-OpenRouter-Metadata` (metadatos de
  enrutado en la respuesta, no atribución). No existe encabezado ni endpoint cliente para
  favicon/icono. La ficha pública de OpenRouter muestra el icono mediante el servicio de
  favicon de Google a partir de `origin_url` (o `favicon_url` interno de la ficha); en la
  app heredada `favicon_url` era `null` y el origen era `https://cherry-ai.com/`. Para
  mostrar el favicon oficial CHATSY STUDIO hace falta un dominio/URL pública que aloje uno
  de los recursos existentes (`resources/chatsy-branding/generated/web/favicon.ico`,
  `favicon-32x32.png`, `icon-512.png`, o `src/renderer/assets/images/favicon.ico`) y que el
  propietario lo publique o solicite a OpenRouter Support fijar `favicon_url`/el origen de
  la nueva app; no se inventó un dominio. Con la URL oficial de GitHub como `HTTP-Referer`
  la nueva app se crea como entidad separada de Cherry Studio, pero el icono automático de
  GitHub no es el logotipo CHATSY hasta completar esa acción del propietario. El historial
  de tokens ya atribuido a «Cherry Studio» (60.1K) no se migra automáticamente desde el
  cliente.
- **Pruebas añadidas/actualizadas:** `src/main/utils/__tests__/http.test.ts` (identidad
  exacta, sin `cherry-ai.com`); `src/main/ai/provider/__tests__/providerAttributionHeaders.test.ts`
  (OpenRouter chat real, modalidades embeddings/Anthropic/imágenes/rerank, proveedores
  canónicos y CHATSY HOME independiente con cabeceras propias); fixtures de
  `McpServerService.test.ts` y `transport.test.ts` alineados a la nueva identidad.
  Resultados: `providerAttributionHeaders` + `http` 2 archivos/**17 passed**; lote
  `transport` + `ApiProviders` + `McpServerService` + `config` 4 archivos/**357 passed**;
  `listModels` **136 passed**.
- **Alcance:** no se tocaron credenciales, conversaciones, bases de conocimiento,
  atribuciones legales ni licencias (AGPL-3.0-or-later y avisos de Cherry Studio se
  conservan); el ZIP de `dist/` no se regeneró y el commit es local sin push.

### Documentación, empaquetado y validación

- Nuevos: `docs/chatsy/AUDIT_V021_EXTRA.md`, `docs/chatsy/RELEASE_CANDIDATE_V021.md`,
  `docs/chatsy/OWNER_ACCEPTANCE_V021.md`; actualizados `PORTABLE_VALIDATION.md` (sección v0.2.1
  y evidencia v0.2.0 preservada), `SECURITY.md`, `NORTON_DETECTIONS.md`, `IDENTITY.md`,
  `CREDENTIAL_VAULT.md`, `PORTABLE_ARCHITECTURE.md`, `PORTABLE_UPDATE_GUIDE.md`,
  `LEEME.txt`, `README-PORTABLE.txt`, `THIRD_PARTY_NOTICES.md` y
  `CHATSY_STUDIO_BUILD_PROGRESS.md`; se conservan `AUDIT_V020_NOVA.md`,
  `INTEGRATION_V021_NOVA.md`, `GOAT_LIVE_SMOKE_TEST.md` y `HOTFIX_001_GOAT_SESSION.md`.
- Versión `0.2.1` en `package.json`, `CHATSY_VERSION`, `product-manifest.json`, notas de versión
  bilingües de `electron-builder.yml`, `release-history.json` y artefactos/checksums 0.2.1.
- Verificación M010: `pnpm build` exit 0; `typecheck:node`/`typecheck:web` exit 0;
  `oxlint --deny-warnings` 0 diagnósticos; `oxfmt --check` OK (10,901 archivos);
  `git diff --check` exit 0; checks i18n (7,821/425), branding (46/19), providers (70/43) y
  artifacts (20,498/432/4,555/1,400/14) OK. Pruebas: HOTFIX+F-01/F-02/F-07 9 archivos/829
  passed; regresión main 26 archivos/610 passed + 1 skipped; gateway 279 passed + 1 fallo
  ambiental F-06; renderer 159 passed (con un timeout de lote reejecutado en verde); scripts
  i18n/empaquetado 53 passed; `release-workflow` con Git Bash 105 passed/3 skipped/2 fallos por
  `jq` ausente (F-05 acotado). Validación en vivo del ZIP: **115/115 aserciones, 3 arranques,
  cierres código 0, sin hosts externos, conexiones TCP externas ni peticiones al proxy**, sin
  escrituras fuera de `chatsy-data/` salvo metadato de PowerShell; Norton activo sin bloqueo
  observado en el entorno del propietario. Detalle en `PORTABLE_VALIDATION.md` y
  `AUDIT_V021_EXTRA.md`.
- **Pendiente:** validación en vivo de Command Code GOAT/OpenCode Go/proveedores por el
  propietario (`GOAT_LIVE_SMOKE_TEST.md`; `LIVE PROVIDER VALIDATION PENDING — OWNER ACTION
  REQUIRED`), firma Authenticode A-02, VM limpia/segunda PC, USB físicos, Linux real C-01,
  revisión legal N-07, proveedores en vivo y riesgos A-06/B-01/B-02.

## 0.2.0 — 2026-12-19

Actualización **ALWAYS PORTABLE**: distribución Windows x64 exclusivamente en ZIP
portable autocontenido, almacén de credenciales cifrado y remediación N-01..N-07 de
la auditoría independiente v0.1.2.

### Distribución portable y almacenamiento

- La distribución oficial Windows x64 es `CHATSY-STUDIO-0.2.0-win-x64-portable.zip`
  (target electron-builder `dir` + staging y ZIP en
  `scripts/chatsy/build-portable-zip.mjs`); se eliminaron instalador NSIS, portable
  SFX y sus secciones de configuración.
- Marcador `chatsy-portable.json` (o `CHATSY_PORTABLE_ROOT` absoluto válido) activa
  el layout portable; `chatsy-data/` junto al ejecutable contiene `profile`, `home`,
  `config`, `credentials`, `logs`, `temp`, `backups` y `crashDumps`.
- `userData`/`sessionData`, `CHERRY_HOME`, `BOOT_CONFIG_PATH`, logs, temp y
  crashDumps se redirigen a `chatsy-data`; `userDataRelocation` queda deshabilitado
  en portable.
- `portableStorage.ts` valida permisos con sonda de escritura y 64 MiB libres antes
  de abrir servicios; error fatal claro si la carpeta no es utilizable.
- Los binarios empaquetados se usan en sitio desde `app.asar.unpacked/resources/binaries/<platform-arch>`
  sin copiar ~290 MB al perfil; sin Registro de Windows, administrador ni
  actualizaciones automáticas.
- `DbService` crea snapshot previo a migraciones y hace checkpoint WAL al cerrar.

### Almacén de credenciales cifrado

- Nuevo vault con AES-256-GCM autenticado, DEK aleatoria de 32 bytes envuelta por
  KEK derivada con scrypt (`N=32768`, `r=8`, `p=1`, `keyLength=32`), AAD por scope,
  tokens `CV1:`, archivo `vault.json` v1; contraseña maestra mínimo 8 caracteres
  nunca almacenada; DEK limpiada de memoria al bloquear/cerrar.
- Cifra en reposo claves/configuración de proveedores, preferencias sensibles
  explícitas, entornos de agentes locales, credenciales OAuth de MCP, token de
  Copilot, identidad de acceso remoto y secretos de plugins.
- Migración automática, idempotente y no destructiva desde SQLite/archivos/safeStorage;
  en modo empaquetado los secretos heredados no se exponen mientras el vault está
  bloqueado o sin inicializar.
- Nuevo panel en Configuración → General y banner global: inicializar, desbloquear,
  bloquear, cambiar contraseña, exportar respaldo cifrado independiente, listar y
  restaurar respaldos; manejo explícito de contraseña incorrecta.
- **Límite documentado:** no cifra conversaciones, mensajes, adjuntos, notas, bases
  de conocimiento, logs ni la SQLite completa; sin auto-bloqueo por inactividad.
- Ver `docs/chatsy/CREDENTIAL_VAULT.md`.

### Remediación N-01..N-07

- **N-01:** nueva preferencia `app.privacy.remote_catalogs.enabled=false`; gate de
  consentimiento con lista de destinos y nota offline; carga manual en
  Extensiones/Marketplace; sin paginación automática de 14 páginas CherryIN; una
  sola página; avatares GitHub solo con consentimiento; sin `FallbackFavicon`
  remoto en MCP/fuentes; guard en handlers main `skill.*`; NEL deshabilitado.
- **N-02:** detección Norton `IDP.HELU.PSD11` documentada en
  `docs/chatsy/NORTON_DETECTIONS.md`; ZIP `win-unpacked` sin SFX/NSIS; validación
  controlada sin bloqueo observado en el entorno del propietario; firma Authenticode
  y pruebas en otros entornos pendientes.
- **N-03:** `ProtocolService` solo escribe `x-scheme-handler/chatsy;` en el
  `.desktop` de AppImage Linux.
- **N-04:** spellcheck desactivado antes de crear ventanas/sesiones, `spellcheck:false`
  por defecto en ventanas gestionadas/auxiliares y webviews, y descargador de
  diccionarios apuntando a `http://127.0.0.1:9/` mientras está desactivado; NetLog
  sin hosts externos ni descarga `.bdic`; `NetworkErrorLogging` deshabilitado.
- **N-05:** retirados secretos CherryHQ de workflows y caché de bundles, tipos
  `MAIN_VITE_CHERRY_CONFIG_ORIGIN` fuera de `env.d.ts`, README CherryCloud marcado
  como deshabilitado, sufijo heredado reconstruido por fragmentos en el escáner.
- **N-06:** enlaces visibles de Ayuda/Acerca de/menú/actualizador/feedback/
  notificaciones/integraciones redirigidos a canales CHATSY/referencia upstream;
  README/PRIVACY/SECURITY raíz reescritos; licencia `AGPL-3.0-or-later` unificada.
- **N-07:** `after-pack.js` exige y conserva `LICENSE.electron.txt` y
  `LICENSES.chromium.html`; `electron-builder.yml` conserva licencias de
  `node_modules`; `THIRD_PARTY_NOTICES.md` incluido; `chatsy:artifacts:check`
  valida licencias, versión dinámica 0.2.0, recursos heredados, 14 marcadores
  prohibidos y `SHA256SUMS.txt` interno.

### Versión, documentación y empaquetado

- Versión `0.2.0` en `package.json`, `CHATSY_VERSION`, `product-manifest.json`,
  release notes bilingües en `electron-builder.yml` y `release-history.json`.
- Nuevos documentos: `PORTABLE_ARCHITECTURE.md`, `CREDENTIAL_VAULT.md`,
  `PORTABLE_UPDATE_GUIDE.md`, `PORTABLE_VALIDATION.md`,
  `IMPLEMENTATION_V020_EXTRA.md`, `REMEDIATION_V012_RECONSTRUCTED.md`
  (reconstrucción retrospectiva de v0.1.2 que NOVA no encontró), `LEEME.txt`,
  `README-PORTABLE.txt`, `THIRD_PARTY_NOTICES.md`.
- `dist/` conserva intactos los artefactos históricos v0.1.2 (hashes de
  `SHA256SUMS.txt` y `win-unpacked` restaurado con `app.asar` `d156017e…`); el ZIP
  y checksums 0.2.0 se agregan como archivos nuevos en `dist/` (ignorado por Git),
  junto a los históricos.

### Validación (2026-12-19)

- `pnpm build` completo (typecheck workspace + electron-vite + utility + pi-acp):
  exit 0; `pnpm typecheck:node`/`typecheck:web`: OK; `oxfmt --check`: OK;
  `oxlint --deny-warnings`: sin diagnósticos; checks `chatsy:i18n:check`,
  `chatsy:branding:check`, `chatsy:providers:check`, `chatsy:artifacts:check`: OK
  (20,498 entradas en `app.asar`, 432 avisos de licencias, 4,555 archivos de texto,
  1,400 archivos verificados por SHA-256 interno, 14 marcadores prohibidos ausentes).
- Pruebas dirigidas: main 26 archivos / 649 passed + 1 skipped (lote ampliado
  29/818) y MainWindowService 154, windowRegistry 172; renderer
  17 archivos / 159 passed; scripts `desktop-packaging` 6/6 (release-workflow con
  fallos ambientales de `bash` ausente en Windows).
- Validación en vivo del ZIP extraído en ruta con espacios/`Ñ`, perfil aislado
  (sin `CHATSY_PORTABLE_ROOT`), proxy trampa 502, NetLog y netstat: 3 arranques
  controlados (perfil nuevo + consentimiento de catálogos; migración legacy + vault
  init/lock/unlock/cambio de contraseña/respaldo/restauración; carpeta movida),
  cierres limpios código 0, sin hosts externos ni conexiones TCP ni peticiones al
  proxy, sin `.chatsy-studio` ni `ChatsyStudio` en el perfil aislado, todos los
  datos en `chatsy-data/`. Detalle en `docs/chatsy/PORTABLE_VALIDATION.md`.
- Artefacto: `dist/CHATSY-STUDIO-0.2.0-win-x64-portable.zip`, **449,378,364**
  bytes, SHA-256 `da48dfc4172065af00bcc15e58e29b1c13d22c7bd662dd0edffa2a4671ca3461`.

### Pendientes conocidos

- Firma Authenticode (A-02), validación en USB físico, segunda PC Windows/VM
  limpia, Linux x64 real (C-01), proveedores en vivo con credenciales del
  propietario y revisión legal N-07.
- Riesgos residuales A-06 (SQLite conversaciones/adjuntos/KB sin cifrar, CORS
  gateway, broadcast de deep links desconocidos, secretos de cliente en renderer de
  algunos OAuth, backups generales sin cifrar por defecto) y observaciones B-01/B-02.
- N-02/N-04: resultado de Norton solo local; intento de diccionario residual
  dirigido a loopback `127.0.0.1:9` sin contacto externo ni descarga.

## 0.1.2 — 2026-12-19

Actualización de seguridad, privacidad, estabilidad e independencia.

### Seguridad y privacidad

- Importación de avatar por URL endurecida contra SSRF, DNS rebinding, redirecciones no validadas, respuestas sobresaturadas y contenido falso: solo destinos públicos, límite de bytes en streaming y validación real de imagen antes de almacenar.
- Consentimiento de privacidad explícito en instalaciones nuevas: la casilla de la bienvenida inicia desmarcada y no se registra `policy_version` sin acción afirmativa; un consentimiento válido previo se conserva y no se renueva automáticamente.
- La preferencia de corrector ortográfico se aplica también a las particiones de webviews restringidas y `persist:webview`, evitando la descarga automática de diccionarios de Chromium cuando el corrector está desactivado.
- Monitoreo del paquete en vivo sin solicitudes externas automáticas al arrancar (0 conexiones remotas y 0 diccionarios descargados en 42 s).

### Independencia de Cherry Cloud/CherryAI y servicios heredados

- Cherry Cloud y CherryAI quedan aislados y deshabilitados por defecto: eliminada la dependencia `@cherryinternal/accounts-portal`; servicios `CherryCloudService`, notificaciones y relay oficial fuera del registro; proveedores gestionados fallan con `ModelUnavailableError`; inicio de sesión, planes, cuotas, suscripciones, ofertas y cuotas de UI quedan inertes.
- `cherry-cloud` deja de procesarse como deep link y `cherrystudio://` deja de registrarse en el sistema operativo y en el paquete Linux; solo se registra `chatsy://` (el alias heredado se acepta únicamente si llega por argv).
- Actualizador y catálogo remotos heredados desactivados: URL de historial en dominio `.invalid`, endpoints integrados vacíos, actualizador de catálogo condicionado a bandera, `publish: []` y `--publish never` en scripts, `app-update.yml` eliminado tras empaquetar y `release-history.json` excluido del paquete.
- Anuncios oficiales deshabilitados por defecto en perfiles nuevos y desactivados en perfiles heredados mediante `ChatsyOfficialAnnouncementDisableSeeder`.
- Provisión automática de runtimes (PowerShell/Claude Code) desactivada por defecto (`CHATSY_AUTO_RUNTIME_PROVISIONING_ENABLED = false`).
- Se retiró el puente de actualización legacy de Cherry Studio del arranque; se conserva la recuperación local de bandeja para portables interrumpidos.
- Región y edición resueltas localmente por locale del sistema, sin consultas a servicios Cherry; `ui.model_selector.cherryai_pinned` por defecto `false`.

### Modelos, identidad y empaquetado

- Eliminados fallbacks residuales a CherryAI en nombres automáticos y migrados modelos de agentes; defaults independientes por categoría sin cascada ni fallback remoto; limpieza de cadenas visibles heredadas.
- Metadatos propios de CHATSY STUDIO en `package.json` y ejecutables: `name: chatsy-studio`, versión `0.1.2`, autor/descripción/homepage/licencia y copyright CHATSY; `CHATSY_VERSION` actualizada a `0.1.2`.
- Nuevo check `pnpm chatsy:artifacts:check` para verificar aislamiento del paquete (marcadores prohibidos, metadatos y recursos).

### Validación

- `pnpm build` completo y typecheck node/web: OK; 698 pruebas en 24 archivos de la misión y 37 de `WebviewService`: todas en verde.
- `pnpm chatsy:artifacts:check`: OK (20,099 entradas en `app.asar`, 4,553 archivos de texto, 14 marcadores prohibidos ausentes); sin `app-update.yml`, `release-history.json` ni `@cherryinternal/accounts-portal` en el paquete.
- Pruebas en vivo Windows x64 (unpacked y portable): bienvenida es-MX con privacidad desmarcada; perfil nuevo con defaults `null`, anuncios oficiales y actualizaciones en `false`; perfil existente conserva datos personales/avatar y migra defaults; avatar URL bloqueado contra loopback/metadatos; duplicado de conversación funcional.
- Artefactos Windows x64 0.1.2 regenerados con hashes en `dist/SHA256SUMS.txt`; instalador, portable y `win-unpacked` con metadatos CHATSY STUDIO.

### Pendientes conocidos

- Artefactos Windows x64 sin firma Authenticode (`NotSigned`); verificar SHA-256 antes de ejecutar.
- Validación real en Linux x64 (Ubuntu/ROG Ally X) pendiente según `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md`; no se declara Linux validado.
- Instalación/desinstalación/actualización en VM limpia Windows y pruebas en vivo de proveedores con credenciales del propietario pendientes.
- Riesgos heredados de seguridad (A-06) documentados en `docs/chatsy/SECURITY.md`; observaciones menores B-01/B-02 (límite de UI del idioma preferido y endurecimiento del contexto de perfil) permanecen abiertas.

## 0.1.1 — 2026-12-19

Actualización de identidad y personalización de CHATSY STUDIO.

### Identidad y bienvenida

- Asistentes integrados renombrados a CHATSY Assistant, CHATSY Support y CHATSY Doctor, con avatares oficiales CHATSY; los valores heredados se migran sin sobrescribir personalizaciones.
- Nueva pantalla de bienvenida con tres opciones: Conectar con CHATSY HOME, Configurar proveedores de IA y Continuar sin configurar. CherryIN deja de ser el mecanismo principal; el aviso de privacidad es local y no enlaza políticas de terceros.

### Perfil personal y avatares

- Información personal ampliada con campos opcionales (apellidos, apodo, nombre de usuario, profesión, acerca de mí, preferencias, instrucciones personalizadas, idioma preferido, zona horaria, formato regional y tono/extensión/estilo de respuestas).
- Avatar con iconos CHATSY, emoji, carga desde archivo con recorte, importación desde URL validada y almacenada localmente, pegado desde portapapeles y restablecimiento.
- Uso del perfil como contexto de IA opcional (desactivado por defecto); solo se envía cuando el usuario lo habilita.

### Proveedores y modelos

- CHATSY HOME queda preconfigurado como proveedor compatible con OpenAI API, editable y con visibilidad preferente junto con Command Code, OpenCode y proveedores locales.
- Eliminada la dependencia predeterminada de CherryAI; los modelos predeterminados quedan vacíos hasta que el usuario los elija. Se añaden defaults independientes para conversación, respuestas rápidas, razonamiento, programación, traducción, visión, embeddings y generación de imágenes; los defaults locales de voz se conservan.
- CherryIN/CherryAI permanecen como proveedores opcionales cuando el usuario los configure; sin promoción de suscripciones.

### Traductor y localización

- Español de México añadido como idioma independiente de traducción con bandera de México, destino inicial es-MX, detección automática de origen y conservación de Español de España, demás idiomas y preferencias guardadas.
- Limpieza terminológica es-MX (Agregar, Haz clic, Ingresa, endpoint, generación de imágenes, Configuración general, Acerca de CHATSY STUDIO) y validaciones automáticas.

### Experiencia y documentación

- Acción para duplicar conversaciones desde el menú contextual.
- Funcionalidades existentes y elementos arquitectónicos diferidos documentados en `docs/chatsy/UX_FEATURES_V011.md`.

### Validación

- Build, typecheck y verificación de identidad es-MX en verde; pruebas de onboarding, perfil/avatar, migración segura de perfiles existentes y arranque sin cuenta Cherry con CHATSY HOME desconectado ejecutadas sobre el paquete Windows x64.
- Artefactos Windows x64 0.1.1 (instalador y portable) regenerados localmente con hashes registrados en `dist/SHA256SUMS.txt`; Linux x64 y pruebas en vivo de proveedores siguen pendientes.

### Pendientes conocidos

- Artefactos Windows x64 sin firma Authenticode (`NotSigned`); verificar SHA-256 antes de ejecutar.
- Validación real en Linux x64 (Ubuntu/ROG Ally X) pendiente según `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md`.
- Pruebas en vivo de proveedores requieren credenciales del propietario fuera del repositorio.

## 0.1.0 — 2026-12-17

Primera versión de CHATSY STUDIO basada en Cherry Studio 2.2.8 (referencia upstream).

### Identidad y marca

- Nombre visible CHATSY STUDIO, versión de producto 0.1.0 y versión upstream de referencia separada.
- Identidad de aplicación independiente (`com.chatsy.studio`), directorio de datos propio (`ChatsyStudio`, `~/.chatsy-studio`), ejecutable/instalador propios y protocolo `chatsy://` (se conserva `cherrystudio://` para callbacks oficiales de autenticación).
- Identidad visual oficial CHATSY aplicada en Windows, Linux, web/PWA, recursos Android y bandeja del sistema (iconos a color y variantes monocromáticas).

### Localización

- Localización completa al español de México (`es-MX`) como idioma predeterminado en instalaciones nuevas; `en-US` y todos los idiomas originales se conservan.
- Preferencia configurable de idioma de respuesta de asistentes con `Español de México` por defecto.
- Formatos regionales de México mediante `es-MX` en fechas, horas y números; día de la semana/mes con locale `es-mx`.
- Script `pnpm chatsy:i18n:check` para detectar cadenas nuevas o faltantes después de actualizaciones de upstream.

### Retirada comercial

- Eliminados botones, recordatorios y promociones de suscripción/planes de pago de Cherry Studio.
- Desactivada la adopción automática de modelos por defecto de planes comerciales.
- Se conservan proveedores externos, suscripciones a feeds de Skills, cuota genérica, autenticación oficial, acceso remoto directo y CherryAI gratuito cuando aplique.

### Seguridad inicial

- Actualizaciones automáticas de Cherry Studio deshabilitadas y feed de actualizaciones de Cherry eliminado del empaquetado.
- Telemetría/reportes a Cherry (Sentry, Analytics, ErrorReporting) deshabilitados en producción; crash reporter solo local.
- Redacción de claves sensibles (`apiKey`, `token`, `secret`, etc.) en logs de archivo.
- Detecciones de antivirus/Norton documentadas en `docs/chatsy/NORTON_DETECTIONS.md`; sin desactivar protecciones ni crear exclusiones generales.

### Proveedores y agentes

- Proveedores existentes conservados (70 en el registro; 43 con endpoints OpenAI-compatible).
- Command Code (API OpenAI-compatible/Anthropic/Responses y agente ACP `command-code`) y OpenCode (API con 67 modelos y paquete ACP) disponibles mediante los adaptadores existentes.
- Proveedores personalizados OpenAI-compatible y validación de URL disponibles para conectar CHATSY HOME sin modificar ese servicio.

### Pendientes conocidos

- Las pruebas en vivo con credenciales del propietario (CHATSY HOME, Command Code, OpenCode) deben ejecutarse fuera del repositorio y documentarse.
- Los paquetes Linux x64 (AppImage, DEB, RPM) se preparan con el pipeline existente, pero no se declaran validados hasta ejecutar pruebas reales en Ubuntu (ROG Ally X).
- El helper nativo `prepare:system-speech` requiere el componente ATL de Visual Studio Build Tools en Windows; sin ese componente el empaquetado Windows puede requerir instalarlo.
- Riesgos heredados de seguridad documentados en `docs/chatsy/SECURITY.md`.
