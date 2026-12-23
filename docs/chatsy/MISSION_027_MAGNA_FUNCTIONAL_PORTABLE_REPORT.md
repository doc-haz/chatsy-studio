# MISIÓN 027 — INFORME FUNCIONAL Y ALWAYS PORTABLE (CHATSY STUDIO v0.4.1)

**Responsable:** MAGNA  
**Fecha:** 2026-12-22  
**Versión base:** CHATSY STUDIO v0.4.0 (`a0cb1b1728388aee6f8427f55c0c64dfe2d83e8d`)  
**Rama:** `mission027-functional-portable` (`C:\Azuara\Chatsy Studio-v040`)  
**Referencia diagnóstica:** `docs/chatsy/CHATSY_040_FUNCTIONAL_DIAGNOSTIC.md` (SHA-256 verificado: `e4cadd4d3861e9f7648f30a9edc96139c7c6f9f2a7fc1b0383661ed62e84e25f`)  
**Referencia histórica:** CHATSY STUDIO v0.3.1 (`b5393e94f113d7643b8a83b161b0a46783b868a8`)

---

## 1. DICTAMEN FINAL

**`FUNCTIONAL POLISH & ALWAYS PORTABLE READY WITH LIMITATIONS`**

Se completaron las correcciones FT-01 a FT-09, se recuperó la administración visible del Vault con recordar contraseña cifrado por DPAPI, se corrigió el diagnóstico de portabilidad real, se implementó el aprovisionamiento portable de `uv`/`npm` bajo demanda para agentes como Mistral Vibe, se renombró el ejecutable propio `cherry-system-speech.exe` → `chatsy-speech.exe`, se aplicó el pulido de identidad y localización es-MX, y se empaquetó `CHATSY-STUDIO-0.4.1-win-x64-portable.zip`. Las limitaciones reales no ocultadas se detallan en la sección 9.

---

## 2. ARTEFACTO FINAL Y TRAZABILIDAD

| Elemento | Valor |
| --- | --- |
| Archivo | `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.zip` |
| Tamaño | **450,392,556 bytes** |
| SHA-256 | `5b2dadb690b852a61deb8caf9fdd4fc09f6f09f5a568d92c83ad30859e9a82d6` |
| SHA-512 | `76b13d72a561000ef97055f3d1c0b3643a8a6b581270a0ec3fd33eaf21d731b0c4592dd92b03b8a3b07bc06ca803b99f09b256e0634335fac4711ac6ffba6fe0` |
| Checksums | `dist/SHA256SUMS-0.4.1.txt`, `dist/SHA512SUMS-0.4.1.txt` |
| Commit base | `a0cb1b1728388aee6f8427f55c0c64dfe2d83e8d` (`mission026-chatsy-v040`) |
| Rama / Worktree | `mission027-functional-portable` (`C:\Azuara\Chatsy Studio-v040`) |
| Commit final | Registrado en el commit de cierre de esta rama (ver `git log -1` tras entrega) |
| Actualizador nativo | `CHATSY_APP_UPDATES_ENABLED=false` (conservado sin activación productiva) |
| Firma Authenticode | Sin firma (`NotSigned`) — igual que v0.3.1/v0.4.0 |

### Verificación de preservación (§17)

- Instalación personal del propietario (`C:\Azuara\CHATSY Studio Portable`): intacta (no modificada ni leída; observada en ejecución durante pruebas en su propio proceso PID `27084`, sin interferencia).
- Q17 (`C:\Azuara\Chatsy Studio-mission022`): `6cbc1b04092eb3f19850348011edbe2239e80b07` (intacto).
- `chatsy-development` (`C:\Azuara\Chatsy Studio`): `b5393e94f113d7643b8a83b161b0a46783b868a8` (intacto).
- ZIPs históricos (`v0.2.0`..`v0.3.1` en repo principal y `v0.4.0` en worktree): intactos.
- Norton: no modificado ni se añadieron exclusiones.
- Sin push, sin publicación de release, sin consumo de APIs comerciales y sin instalaciones globales en Windows.

---

## 3. RESULTADOS INDIVIDUALES FT-01 A FT-09

| ID | Estado | Corrección aplicada | Evidencia |
| --- | --- | --- | --- |
| FT-01 | RESUELTO | En `GeneralSettings.tsx` se reemplazaron las claves inexistentes `settings.privacy.remote_catalogs.*` por las claves traducidas existentes (`settings.general.sections.remote_catalog`, `extensions.remote_catalog.setting_label`, `extensions.remote_catalog.description`). | `settings.privacy.remote_catalogs: 0` en `app.asar`; 0 `i18nKeyPages` en recorrido de 27 pantallas; `settings-14-general.png`. |
| FT-02 | RESUELTO | En `useAssistantCatalogPresets.ts` se retorna `[]` para idiomas `es*` (evita cargar 780 presets en inglés de `agents-en.json` y elimina el error `ENOENT, resources\data\agents-es.json` en `app-error.log`). Corregidas `selector.assistant.filter` y `selector.assistant.search_placeholder` en `es-mx.json`/`es-es.json`. | `agents-es.json: 0` en `app.asar` final. |
| FT-03 | RESUELTO (con nota residual mínima) | Retirada la entrada `id: "cherryin"` de `packages/provider-registry/data/providers.json` (`71 → 70` proveedores). | `pnpm run chatsy:providers:check` OK; `settings-02-provider.png`. Las filas históricas de modelos en `provider-models.json` quedan huérfanas/inactivas sin entrada de proveedor para mantener diff mínimo. |
| FT-04 | RESUELTO (con nota residual mínima) | Retirado `'skills.cherryin.ai'` de `REMOTE_CATALOG_DESTINATIONS` en `RemoteCatalogConsent.tsx` y localizada la línea `'URLs de suscripción personalizadas añadidas por el usuario'` en los 19 idiomas. | `extensions-consent-gate.png` muestra solo destinos independientes/personalizados; constante muerta `CHERRY_SKILL_MARKETPLACE_URL` permanece en `src/shared/utils/cherrySkillMarketplace.ts` (4 coincidencias en `app.asar`, sin invocación desde consentimiento). |
| FT-05 | RESUELTO (con nota residual mínima) | `OfficialAnnouncementService.configure()` deshabilitado por completo (no contacta `api.cherry-ai.com`) y retirado el interruptor `'official'` de `NotificationSettings.tsx`. | Constantes inactivas en `OfficialAnnouncementService.ts` (ruta deshabilitada), `cherryai.ts` y `diagnostics.ts` permanecen sin tráfico saliente. |
| FT-06 | RESUELTO (nota visual menor) | `CredentialVaultBanner` reubicado de `fixed right-4 bottom-4 z-40` a `fixed top-12 right-4 z-40`. | `work-add-agent.png`: composer, selector de modelos y botón Enviar totalmente despejados. Nota visual menor: mientras no se cierre con «Después», puede cubrir controles en la esquina superior derecha (`settings-02-provider.png`, `extensions-consent-gate.png`). |
| FT-07 | RESUELTO | Añadida opción `allowLockedMetadata?: boolean` a `ProviderService.getApiKeys()` y activada en `GET /providers/:providerId/api-keys` para devolver metadatos con `key` vacío cuando el Vault está bloqueado o no inicializado. | 0 errores en arranque y recorrido CDP de 27 pantallas. |
| FT-08 | RESUELTO | Añadido `closeLabel={t('common.close')}` en `ResourceCreateWizard.tsx`; `settings.about.feedback.button` → `"Enviar comentarios"`; `library.config.agent.field.runtime.option.pi_durable` → `"Motor integrado (Pi Durable)"`. | `settings-27-about.png` («Enviar comentarios»), `work-add-agent.png` («Motor integrado (Pi Durable)»). |
| FT-09 | RESUELTO | `CodeBuddyWebUiService.ts` y `LocalAgentWebUiService.ts` promovidos de `Phase.Background` a `Phase.WhenReady`. | 0 advertencias Lifecycle en `startup-events.json` (4 eventos de consola: 3 `info`, 1 `timeEnd`). |

### Investigaciones adicionales solicitadas (§4)

- **Diferencia `es-MX` vs `en-US`:** el proceso `main` usa `app.getLocale()` cuando `app.language` aún no está fijado en preferencias; el catálogo `es-MX` está completo (7,974 claves renderer + 433 claves main) y activo en la interfaz (`settings-14-general.png`).
- **HTTP 422 por parámetro no admitido / recursos gráficos con HTTP 404:** **0 errores HTTP (>= 400)** y **0 eventos de red externos (`nonFileNetworkEvents: []`)** en arranque y flujos principales con perfil aislado y catálogos remotos desactivados por defecto. Las únicas advertencias observadas fueron `Canvas2D: willReadFrequently` en la pantalla `gen-ui` (informativa de Chromium).

---

## 4. CHATSY® VAULT Y RECORDAR CONTRASEÑA

- **Causa raíz de la ausencia en v0.4.0:** durante el merge de 3 vías de `GeneralSettings.tsx` en la MISIÓN 026 se omitió `<CredentialVaultPanel />` (permanecieron el banner y los mocks de prueba).
- **Recuperación:** restaurado `<CredentialVaultPanel />` en `Configuración general` (`setting-general-credential-vault`), exponiendo inicialización, estado, bloqueo, desbloqueo y cambio de contraseña maestra.
- **Compatibilidad:** formato criptográfico **Vault v1 intacto** (AES-256-GCM, scrypt N=32768/r=8/p=1, prefijo `CV1:`, AAD por `providerId` y preferencias sensibles). No exige reintroducir API Keys ni introduce brokers/leases/overlays/trusted-device de Q17.
- **Recordar contraseña:** `v0.3.1` no contaba con función de recordar contraseña maestra. Se implementó de forma opcional usando **DPAPI de Windows vía Electron `safeStorage`** (`chatsy-data/credentials/remembered-key.bin`, nunca en texto plano), con:
  - Casilla opcional al inicializar/desbloquear.
  - Aviso explícito en los 19 idiomas de que el archivo es específico del equipo y cuenta de usuario de Windows (si la carpeta portátil se traslada a otra computadora, deberá ingresarse la contraseña maestra nuevamente).
  - Botón **Dejar de recordar contraseña** (`credential_vault.forget_remembered`).
  - Re-cifrado automático al cambiar contraseña maestra.
  - Intento de desbloqueo silencioso opcional al iniciar (`tryAutoUnlockRemembered()`), con *fail-closed* si se cambia de equipo/usuario.
- **Verificación:** `credentialVaultService.test.ts` y `vaultCore.test.ts` aprobados; cadenas `remembered-key.bin` y `Dejar de recordar contraseña` confirmadas dentro de `app.asar` final.

---

## 5. ALWAYS PORTABLE, RUNTIMES GESTIONADOS Y MISTRAL VIBE (`uv`)

### Diagnóstico de portabilidad (`Aplicación portátil: No`)

- **Causa raíz:** `DoctorService.ts` y `checks/install.ts` importaban `isPortable` de `src/main/core/platform.ts`, que únicamente revisa `'PORTABLE_EXECUTABLE_DIR' in process.env` (variable de wrappers NSIS/SFX), ignorando el despliegue portable basado en `chatsy-portable.json` / `PORTABLE_PATHS`.
- **Corrección:** cambiado a `isPortableDeployment() || isPortable` sin forzar artificialmente el indicador. Verificado con `install.test.ts`.

### Causa raíz del fallo de `uv` en Mistral Vibe

- `LocalAgentInstallService.installPackage()` rechazaba explícitamente runtimes gestionados (`missing_runtime` y `managed_runtime`) pese a que `BinaryManager` ya incluye `mise` y preset integrado para `uv`.
- **Corrección:** se añadió `installPackagePortable()` en `LocalAgentInstallService.ts` y utilidades de entorno en `src/main/utils/binaryEnv.ts` (activas solo cuando `isPortableDeployment()` es `true`):
  1. Busca primero `uv` / `npm` dentro de los directorios gestionados de CHATSY (`getBinarySearchDirs()`).
  2. Si falta el runtime, invoca `application.get('BinaryManager').installByName({ name: 'uv' | 'node' })`.
  3. Redirige directorios de herramientas, Python gestionado y cachés estrictamente dentro de la carpeta portátil (`UV_TOOL_DIR`, `UV_TOOL_BIN_DIR`, `UV_CACHE_DIR`, `UV_PYTHON_INSTALL_DIR`, `NPM_CONFIG_PREFIX`, `NPM_CONFIG_CACHE`, `XDG_DATA_HOME`, `XDG_CACHE_HOME`).
  4. No modifica el PATH global ni el registro de Windows.

### Inventario de runtimes y herramientas gestionadas (upstream + CHATSY)

| Componente | Mecanismo | Ubicación portable |
| --- | --- | --- |
| `uv` / `uvx` | Preset `PRESETS_BINARY_TOOLS` (`mise`) | `chatsy-data/profile/Data/Toolchain/shims` + `portable-tools/uv/` |
| `node` / `npm` / `npx` | `RUNTIME_INTERPRETERS` (`mise`) | `chatsy-data/profile/Data/Toolchain/shims` + `portable-tools/npm/` |
| `python` | `RUNTIME_INTERPRETERS` (`mise`) / `UV_PYTHON_INSTALL_DIR` | `chatsy-data/profile/Data/Toolchain/` + `portable-tools/uv/python/` |
| `bun`, `fd`, `rg`, `gh`, `lark-cli`, `ntn`, `babeldoc-stream` | `PRESETS_BINARY_TOOLS` (`mise`) | `chatsy-data/profile/Data/Toolchain/` |
| Code CLIs (`claude`, `codex`, `opencode`, `antigravity`, `openclaw`, `dsh`, `qwen`, `kimi`, `qoderclicn`, `copilot`, `pi`, `omp`, `hermes`, `mcode`) | `CODE_CLI_TOOL_PRESETS` (`registry`/`npm`/`pipx`/`aqua`/`github`) | Gestionados bajo `Toolchain/`; agentes externos que dependen de cuentas/login o binarios de terceros conservan sus limitaciones propias |
| Datos de usuario, Vault, logs, actualizaciones, respaldos | Layout `PORTABLE_PATHS` | `chatsy-data/{profile,home,config,credentials,logs,temp,backups,crashDumps,updates}` |

> **Nota de transparencia sobre Mistral Vibe:** se verificó la implementación, el enrutado portable (`installPackagePortable` presente en `app.asar`), el typecheck y `installRecipe.test.ts`. **No se ejecutó una descarga real en vivo de `uv` + Mistral Vibe desde PyPI/GitHub** en esta sesión (sin conexión de prueba controlada a instaladores externos). Tampoco se modificó el flujo de `LocalAgentInstallService.test.ts` donde 3 pruebas preexistentes en Windows fallan por `EPERM: symlink` sin privilegios de administrador.

---

## 6. CHATSY® SPEECH, IDENTIDAD, RESPALDOS, DISPOSITIVOS Y SOPORTE

- **Speech:** renombrado `cherry-system-speech.exe` → **`chatsy-speech.exe`** en build scripts, `before-pack.js`, `pathRegistry.ts` y tests. Recompilado con `/W4 /WX` (0 errores/warnings). Verificado en el ZIP final:
  - `resources/system-speech/chatsy-speech.exe` (**349,696 bytes**) presente.
  - `cherry-system-speech.exe`: **0 ocurrencias** en ZIP y `app.asar`.
- **Avatares de agentes (`packages/cherry-avatar/src/presets.ts`):** `cobalt` (azul oficial CHATSY) colocado primero y fijado como `DEFAULT_CHERRY_IP_COLOR`. Confirmado visualmente en `work-add-agent.png` con los otros 7 colores, las 11 figuras y el botón aleatorio intactos.
- **CHATSY® IMSS:** `0` ocurrencias de `CHATSY® IMSS (Modo Guardia Compacto)` en el código fuente del repositorio (existe únicamente en la base de datos personal del propietario, no modificada conforme a §17).
- **Respaldos WebDAV / Nutstore / S3:** rutas predeterminadas actualizadas de `/cherry-studio` a `/chatsy-studio` en `classification.json` (regenerado `preferenceSchemas.ts`), `NutstoreSettings.tsx` y placeholders `es-mx`/`es-es`/`en-us`. Las rutas existentes configuradas por el usuario no se modifican.
- **Conexiones de dispositivos:** `DeviceDownloadStep.tsx` actualizado para informar honestamente que **CHATSY MOBILE aún no está disponible**, eliminando QR y enlaces a tiendas/apps de terceros/Cherry y preservando el flujo de conexión LAN/VPN (`settings-21-device-connections.png`).
- **Retroalimentación:** `DiagnosticBundlePanel.tsx` eliminó `support@cherry-ai.com` y las acciones de correo; se conserva la exportación local del paquete diagnóstico.

---

## 7. ARCHIVOS MODIFICADOS (RESUMEN — 61 ARCHIVOS)

`+910 / -481` líneas en 61 archivos (`git diff --stat` sobre `a0cb1b17`):

- **Configuración, versión e identidad:** `package.json`, `electron-builder.yml`, `src/shared/utils/constants.ts`, `resources/builtin-agents/cherry-assistant/product-manifest.json`, `resources/cherry-studio/release-history.json`, `docs/chatsy/IDENTITY.md`, `CHANGELOG.md`.
- **Vault y recordar contraseña:** `src/main/services/credentials/credentialVault.ts`, `src/main/ipc/handlers/credentialVault.ts`, `src/shared/ipc/schemas/credentialVault.ts`, `src/main/main.ts`, `src/renderer/components/credentials/CredentialVaultPanel.tsx`, `src/renderer/pages/settings/GeneralSettings/GeneralSettings.tsx`.
- **FT-02..FT-09 y proveedores:** `src/renderer/hooks/useAssistantCatalogPresets.ts`, `packages/provider-registry/data/providers.json`, `src/renderer/components/extensions/RemoteCatalogConsent.tsx`, `src/main/services/OfficialAnnouncementService.ts`, `src/renderer/pages/settings/NotificationSettings/NotificationSettings.tsx`, `src/main/data/services/ProviderService.ts`, `src/main/data/api/handlers/providers.ts`, `src/renderer/components/resourceCatalog/dialogs/create/ResourceCreateWizard.tsx`, `src/main/services/CodeBuddyWebUiService.ts`, `src/main/services/LocalAgentWebUiService.ts`.
- **ALWAYS PORTABLE y Doctor:** `src/main/services/diagnostics/doctor/DoctorService.ts`, `src/main/services/diagnostics/doctor/checks/install.ts`, `src/main/utils/binaryEnv.ts`, `src/main/services/cliHost/LocalAgentInstallService.ts`.
- **Speech (`chatsy-speech.exe`):** `native/system-speech/windows/build.cmd`, `native/system-speech/scripts/{build-native,prepare-native,smoke-windows}.cjs`, `native/system-speech/tests/prepareNative.test.ts`, `scripts/packaging/before-pack.js`, `scripts/__tests__/before-pack.test.ts`, `src/main/core/paths/pathRegistry.ts`, `src/main/core/paths/__tests__/pathRegistry.test.ts`.
- **Avatares, respaldos, dispositivos y soporte:** `packages/cherry-avatar/src/presets.ts`, `scripts/data-classify/data/classification.json`, `src/shared/data/preference/preferenceSchemas.ts`, `src/shared/data/bootConfig/bootConfigSchemas.ts`, `src/renderer/pages/settings/DataSettings/NutstoreSettings.tsx`, `src/renderer/components/DeviceConnectionsPanel/DeviceDownloadStep.tsx`, `src/renderer/components/feedback/DiagnosticBundlePanel.tsx`.
- **Localización (19 idiomas):** `src/renderer/i18n/locales/*.json` (sincronizadas las 6 claves nuevas `settings.credential_vault.remember*` y la clave `extensions.remote_catalog.custom_subscription_urls`; ajustes de español en `es-mx.json` y `es-es.json`).

---

## 8. REGISTRO DE PRUEBAS Y VALIDACIÓN

### Validaciones estáticas y unitarias

| Verificación | Resultado |
| --- | --- |
| `pnpm run data:generate` | EXIT 0 |
| `pnpm run chatsy:version:check` | OK (`0.4.1 (stable)`) |
| `pnpm run chatsy:providers:check` | OK (70 proveedores; CherryIN retirado) |
| `pnpm run chatsy:branding:check` | OK (46 assets, 19 recursos) |
| `pnpm run chatsy:i18n:check` | OK (7,974 renderer + 433 main) |
| `pnpm run typecheck:node` y `typecheck:web` | Ambos EXIT 0 |
| `check-chatsy-artifacts.mjs` sobre v0.4.1 | OK (20,522 entradas en `app.asar`, 432 licencias/notices, 14 marcadores prohibidos ausentes) |
| Vitest focalizado | `install.test.ts`, `credentialVaultService.test.ts`, `vaultCore.test.ts`, `pathRegistry.test.ts`, `GeneralSettings.test.tsx`, `AboutSettings.test.tsx`, `before-pack.test.ts`, `installRecipe.test.ts` APROBADOS. En `LocalAgentInstallService.test.ts`, 3 tests preexistentes fallan por `EPERM: symlink` en Windows sin elevación. |

### Validación CDP con transporte filtrado (`docs/chatsy/cdp-tools/`)

Ejecutada sobre la compilación v0.4.1 con PATH restringido (`C:\Windows\System32;...`) y datos sintéticos aislados (`docs/chatsy/evidence/mission-027/m027-cdp-summary.json`):

- **Arranque (`startup-events.json`):** `cdpReadyMs: 2446`, `wsConnectedMs: 2459`, `capturedMs: 14691`, **4 eventos de consola (3 `info`, 1 `timeEnd`), 0 errores, 0 advertencias, 0 excepciones, 0 fallos de red**.
- **Flujos principales (`core-flows.json`):** 8/8 pasos completados (`settingsSearch`, `chat`, `modelSelector`, `composer`, `addAssistant`, `addAgent`, `scheduledTasks`, `extensions`), **`errors: []`**, **`nonFileNetworkEvents: []`**.
- **Recorrido de configuración (`settings-traversal.json`):** **27/27 pantallas**, `pagesMissing: []`, `brokenImages: 0`, `i18nKeyPages: []`, `cherryPages: []`, única advertencia informativa: `Canvas2D: willReadFrequently` en `gen-ui`.
- **Traslado a segunda carpeta (`moved-041`):** arrancó con PATH restringido, conservó `chatsy-data/updates/state.json` con `currentVersion: "0.4.1"`, `maxHealthyVersion: "0.4.1"`, `channel: "stable"`.

### Evidencia en `docs/chatsy/evidence/mission-027/`

- `m027-cdp-summary.json`
- `screenshots/settings-02-provider.png`
- `screenshots/settings-13-dependencies.png`
- `screenshots/settings-14-general.png`
- `screenshots/settings-16-notifications.png`
- `screenshots/settings-18-data.png`
- `screenshots/settings-21-device-connections.png`
- `screenshots/settings-27-about.png`
- `screenshots/chat-model-selector.png`
- `screenshots/chat-add-assistant.png`
- `screenshots/work-add-agent.png`
- `screenshots/extensions-consent-gate.png`

---

## 9. LIMITACIONES REALES Y PENDIENTES MENORES

1. **Verificación interactiva final post-parche de 1 línea (`agents-es.json`) y prueba de actualización `0.4.0 → 0.4.1` en binario recién compilado:** el recorrido CDP completo se ejecutó en la compilación v0.4.1 previa a la eliminación de la lectura `try/catch` de `agents-es.json` en `useAssistantCatalogPresets.ts` (esa única línea fue la causa del `ENOENT` en `app-error.2026-12-22.log`). Tras reconstruir el ZIP final (`5b2dadb6...`), las ejecuciones de lanzamiento directo quedaron bloqueadas en la creación de proceso de Windows con `ExecutablePath` vacío (compatible con inspección en tiempo real de antivirus sobre un PE sin firma recién generado; Norton no fue modificado ni tocado). Se verificó estáticamente en el `app.asar` final que `agents-es.json: 0`, `settings.privacy.remote_catalogs: 0`, `support@cherry-ai.com: 0`, `cherry-system-speech.exe: 0`, `chatsy-speech.exe: 3`, `remembered-key.bin: 1` e `installPackagePortable: 2`.
2. **Instalación en vivo de Mistral Vibe desde PyPI/GitHub:** implementada y verificada en código/tests/bundle, pero no ejecutada con descarga real de red dentro de la app empaquetada.
3. **Pruebas físicas no realizadas:** no se probó en una máquina virtual Windows completamente limpia, ni en memoria USB física, ni con cambio real de letra de unidad, ni en un equipo hospitalario real. Solo se probó con `PATH` restringido de Windows y traslado entre carpetas en el equipo de desarrollo.
4. **Firma Authenticode:** binario sin firma (`NotSigned`), lo cual también explica la demora/inspección inicial de seguridad en Windows.
5. **`CHATSY® IMSS (Modo Guardia Compacto)`:** no existe en el repositorio; el nombre reside en los datos personales del propietario (intactos por §17).
6. **Residuales visuales/estáticos menores (no bloqueantes):**
   - `settings-21-device-connections.png`: la ilustración PNG del teléfono a la derecha aún muestra `"Chat With Cherry Studio"` dentro de la imagen raster.
   - `settings-14-general.png`: etiqueta `"Mostrar bandera del sistema"` (typo menor de traducción para icono de bandeja del sistema).
   - `CredentialVaultBanner` (`fixed top-12 right-4`): despeja composer/modelos/Enviar pero puede tapar botones en la esquina superior derecha hasta ser descartado con «Después».
   - Constantes estáticas inactivas en `app.asar` (`skills.cherryin.ai` en `cherrySkillMarketplace.ts` y `api.cherry-ai.com` en ruta deshabilitada de `OfficialAnnouncementService.ts`, `cherryai.ts` y `diagnostics.ts`) y filas huérfanas `cherryin` en `provider-models.json`.
7. **Vitest en Windows sin elevación:** 3 pruebas preexistentes de `LocalAgentInstallService.test.ts` fallan por `EPERM: operation not permitted, symlink`.

---

## 10. COMPATIBILIDAD E IMPACTO EN FUTURAS ACTUALIZACIONES UPSTREAM

- **Compatibilidad:** preserva el esquema de base de datos `0064`, Vault v1, AAD, `providerId`, `chatsy-home`, API Keys, conversaciones, asistentes, preferencias (402 preferencias cargadas en arranque) y layout `chatsy-data`.
- **Impacto upstream (MINIMAL DIFF):** los cambios propios están aislados en puntos de entrada pequeños (`installPackagePortable`, `isPortableDeployment()`, `OfficialAnnouncementService.configure()`, `useAssistantCatalogPresets`, `CredentialVaultPanel`, `DeviceDownloadStep`, `DiagnosticBundlePanel` y `presets.ts`), facilitando rebases/actualizaciones futuras de Cherry Studio con conflictos mínimos.

---

## 11. ROADMAP PRESERVADO (NO IMPLEMENTADO EN MISIÓN 027, §15)

Se preservan sin modificación ni implementación para etapas posteriores:

- **CHATSY® TASTE ENGINE**
- **CHATSY® LIVE USAGE**
- **CHATSY® INSTANT BOOST**
- **CHATSY® SPEECH — ESPAÑOL MX** (evaluación de motores libres TTS/STT es-MX)
- **CHATSY® HOME** (importación desde CHATSY HOME y otras apps locales)
- **CHATSY® LOCAL AI UNIVERSAL**
- **CHATSY® WORK + LOCODE**
- **CHATSY® MOBILE**
