# CHATSY STUDIO v0.2.0 «ALWAYS PORTABLE» — Informe de implementación (MISIÓN 008)

> Candidato portable para auditoría independiente de NOVA. Sin push, release público,
> credenciales reales, Cherry Flash, MAGI ni MCP HUB. Base: commit de auditoría
> `4bb6abd5bd` (sobre `3cf9134f2b`, v0.1.2). Los artefactos históricos v0.1.2 de
> `dist/` conservan sus hashes en `dist/SHA256SUMS.txt`.

## 1. Resumen de cambios

| Área | Implementación principal |
|---|---|
| Distribución portable | Target Windows `dir`; `scripts/chatsy/build-portable-zip.mjs` empaqueta `.portable-build/win-unpacked`, agrega marcador/documentación/checksums internos y crea `dist/CHATSY-STUDIO-0.2.0-win-x64-portable.zip` + `SHA256SUMS-0.2.0.txt` + `SHA512SUMS-0.2.0.txt`. Sin NSIS/SFX. |
| Layout portable | `src/main/core/paths/constants.ts`, `pathRegistry.ts`, `preboot/portableStorage.ts`, `preboot/userDataLocation.ts`, `Application.ts` (`app.get_info().isPortable`), `services/userDataRelocation/*`, `services/binaryManager/BinaryManager.ts`, `data/db/DbService.ts`. |
| Almacén cifrado | `src/main/services/credentials/*` (`vaultCore`, `credentialVault`, `credentialVaultService`, `providerSecrets`, `preferenceSecrets`, `credentialScopes`), integración en ProviderService/PreferenceService/PluginStorageService/localAgentCredentials/mcp oauth storage/CopilotService/deviceIdentity, IPC `credential_vault.*`, `CredentialVaultPanel` + banner. |
| N-01 catálogos remotos | Preferencia `app.privacy.remote_catalogs.enabled=false`, `RemoteCatalogConsent.tsx`, gate/carga manual en `MarketplacePage`, `MarketplaceSkills`/`MarketplaceMcp`/`RegistrySkillsCatalog`, `SkillMarketplaceDialog`, `MarketplaceSkillIcon`, `ExtensionsSourcesPage`; guard en handlers main `skill.*`; una página CherryIN; sin favicons remotos en MCP/fuentes; `NetworkErrorLogging` desactivado. |
| N-02 Norton | `docs/chatsy/NORTON_DETECTIONS.md` con `IDP.HELU.PSD11`; ZIP `win-unpacked` sin SFX/NSIS; procedimiento de parada `BLOCKED`; resultado de prueba controlada en `PORTABLE_VALIDATION.md`. |
| N-03..N-07 | `ProtocolService` `.desktop` solo `chatsy`; spellcheck temprano + NEL; workflows/caché sin secretos CherryHQ, sufijo fragmentado, `env.d.ts`/README CherryCloud; `chatsyLinks.ts` y redirección de enlaces visibles; README/PRIVACY/SECURITY raíz; licencias Electron/Chromium conservadas, licencias de `node_modules` incluidas, `THIRD_PARTY_NOTICES.md`, check de artefactos con versión dinámica/licencias/checksums. |
| Versión y documentos | `0.2.0` en `package.json`, `CHATSY_VERSION`, `product-manifest.json`, release notes bilingual en `electron-builder.yml` y `release-history.json`; nuevos documentos portables/vault/validación/reconstrucción v0.1.2; `IDENTITY.md`, `SECURITY.md`, `CHANGELOG.md`, `CHATSY_STUDIO_BUILD_PROGRESS.md`. |

## 2. Layout y arranque portable

- Marcador `chatsy-portable.json` (`{"format":1,"product":"CHATSY STUDIO","distribution":"portable-zip"}`).
- Detección: `CHATSY_PORTABLE_ROOT` válido (ruta absoluta no raíz + marcador) → marcador junto al ejecutable → `PORTABLE_EXECUTABLE_DIR` heredado solo con marcador. Variable/marcador inválidos fallan explícitamente.
- `app.isPackaged` requerido; en desarrollo no se activa el layout portable.
- Directorios creados antes de abrir servicios: `chatsy-data/{profile,home,config,credentials,credentials/backups,logs,temp,backups,crashDumps}`.
- `portableStorage.assertPortableStorageReady`: comprueba existencia/tipo, permisos R/W, sonda real de escritura en `temp`, y 64 MiB libres con `statfsSync` cuando está disponible. Error fatal con diálogo y salida antes de tocar datos personales.
- `userData=sessionData=chatsy-data/profile`; `temp=chatsy-data/temp`; `crashDumps=chatsy-data/crashDumps`; `CHERRY_HOME=chatsy-data/home`; `CHERRY_CONFIG_DIR=chatsy-data/config`; `BOOT_CONFIG_PATH=chatsy-data/config/boot-config.json`; `app.logs=chatsy-data/logs`; `app.portable.root/data` expuestos en `pathRegistry`.
- `cherry.bin` portable apunta a `resources/app.asar.unpacked/resources/binaries/<platform-arch>`; `BinaryManager.extractBundledBinaries()` omite la copia (~290 MB) y usa los binarios en sitio. `CHATSY_AUTO_RUNTIME_PROVISIONING_ENABLED=false`.
- `userDataRelocation`: inspección devuelve `portable_mode`, solicitud lanza error explicativo, ejecución ignora punteros obsoletos en modo portable.
- `DbService`: snapshot/backup consistente previo a migraciones en `chatsy-data/backups/pre-migration` y checkpoint WAL al cerrar.
- `resolveUserDataLocation` ignora `boot-config.json` `app.user_data_path` absoluto en portable; `getNormalizedExecutablePath()` devuelve `'chatsy-portable'`.

## 3. Almacén de credenciales

- AES-256-GCM, DEK de 32 bytes, scrypt `N=32768,r=8,p=1,keyLength=32`, sal 16 bytes por vault, IV 12 bytes por operación, AAD por scope; archivo `vault.json` v1; tokens `CV1:` base64url; contraseña maestra mínimo 8 y nunca almacenada; DEK limpiada con `fill(0)` al bloquear/cerrar.
- Nuevo `CredentialVaultPanel` (Configuración → General) y `CredentialVaultBanner` (ventana principal, polling 15 s): inicializar, desbloquear, bloquear, cambiar contraseña, exportar respaldo cifrado, listar y restaurar respaldos.
- Migración automática al inicializar/desbloquear: proveedores (`api_keys`/`auth_config`), preferencias sensibles explícitas, `agent_provider.encryptedEnv`, `plugin_secret`, MCP OAuth (`encryptedCredentials` y estructuras legadas), Copilot token e identidad remota. Idempotente, no destructiva y con errores por elemento.
- En modo empaquetado (`app.isPackaged`) o cuando existe `vault.json`, los secretos heredados no se exponen mientras el vault está bloqueado/sin inicializar; las escrituras requieren desbloquear.
- `PreferenceService` ahora captura el valor lógico previo y notifica a renderers tras initialize/unlock/lock (`captureVaultSensitivePreferences`/`reloadVaultSensitivePreferences`) para que las preferencias sensibles se oculten al bloquear y aparezcan al desbloquear sin reiniciar.
- Respaldos cifrados independientes `chatsy-credential-backup` v1 con contraseña de respaldo propia (scrypt + AES-256-GCM autenticado, AAD `chatsy-vault-backup:v1`), guardados en `chatsy-data/credentials/backups/`.
- Límites documentados en `CREDENTIAL_VAULT.md`: no cifra conversaciones/adjuntos/notas/KB/SQLite completa; sin auto-bloqueo por inactividad; sin recuperación sin contraseña o respaldo.

## 4. Remediación N-01..N-07

### N-01 — Catálogos remotos y consentimiento

- Preferencia nueva `app.privacy.remote_catalogs.enabled=false` en `target-key-definitions.json`, `preferenceSchemas.ts` y defaults.
- `RemoteCatalogConsentGate`: muestra propósito, nota offline y lista de destinos antes de permitir. `RemoteCatalogLoadNotice`: exige clic manual en Cargar; opción Desactivar.
- `MarketplacePage`: sin consentimiento muestra el gate en Skills (y fuentes MCP); con consentimiento pero sin clic no monta el fetch remoto (`remoteLoadRequested=false`); guarda `active={remoteCatalogsEnabled && remoteLoadRequested}`. La barra de suscripciones y filtros de categorías remotas solo se muestran con consentimiento.
- `useMarketplace`: una sola página de CherryIN (`offset:0,limit:100`), sin bucle de 14 páginas; `fetchRemote` opcional; usa caché persistida local si no se solicitó carga remota; `isLoading/error` coherentes con offline.
- `SkillMarketplaceDialog`, `MarketplaceSkillIcon`, `ExtensionsSourcesPage`, `MarketplaceMcp`: consentimiento y sin solicitudes automáticas de avatares/favicons remotos; avatares GitHub solo con consentimiento.
- Guard main `assertRemoteCatalogConsent` en `skill.marketplace.list|detail|install` y `skill.subscription.add|refresh|detail|install`; error `SKILL_REMOTE_CATALOG_CONSENT_REQUIRED`.
- `chromiumFlags`: `disable-features=NetworkErrorLogging` (sin reportes NEL a Cloudflare).

### N-02 — Norton `IDP.HELU.PSD11`

- Documentado en `docs/chatsy/NORTON_DETECTIONS.md` con archivo/hash/fecha/evidencia y evaluación de falso positivo probable.
- Empaquetado oficial v0.2.0: ZIP con `win-unpacked` y marcador; sin NSIS/SFX ni extracción a `%TEMP%`.
- Firma Authenticode sigue pendiente (A-02). Si Norton bloquea, detener y documentar `BLOCKED`; nunca desactivar Norton ni crear exclusiones automáticamente.

### N-03 — Protocolo Linux

- `ProtocolService.setupAppImageDeepLink`: `MimeType=x-scheme-handler/chatsy;` únicamente; comentario actualizado; prueba `ProtocolService.test.ts` actualizada. Validación en Ubuntu real pendiente (C-01).

### N-04 — Spellcheck/NEL

- `Application.ts`: antes de `Phase.WhenReady` aplica preferencia de spellcheck a `defaultSession`.
- `MainWindowService.onInit`: `setupSpellCheck()` antes de crear particiones de webviews.
- `chromiumFlags.ts`: NEL desactivado y `GlobalShortcutsPortal` conservado en Linux Wayland mediante composición de features.
- Las mediciones de red se redactan como “0 conexiones/solicitudes observadas en el escenario probado”, no como ausencia absoluta.

### N-05 — Higiene de secretos heredados

- Retiradas variables `MAIN_VITE_CHERRYAI_CLIENT_SECRET` y `MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET` de `.github/workflows/{release,preview-release,nightly-build}.yml` y `scripts/release/js-bundle-cache.js`; `MAIN_VITE_CHERRY_CONFIG_ORIGIN` fuera de `env.d.ts` (quedan tipos opcionales para el arnés de pruebas deshabilitado de Cherry Cloud, sin uso en la app).
- `cherryCloud/README.md` actualizado a servicio deshabilitado; workflows/tests de release actualizados.
- Sufijo heredado CherryAI reconstruido por fragmentos en `check-chatsy-artifacts.mjs` y `cherryCloudIsolation.test.ts` (sin valor completo en reposo). Código muerto de Cherry Cloud/relay y claves i18n históricas permanecen como deuda documentada.

### N-06 — Enlaces visibles y documentación raíz

- Nuevo `src/shared/utils/chatsyLinks.ts` con URLs CHATSY/repositorio/issues/releases/docs; aplicado en AboutSettings, HelpMenu, AppMenuService, MainWindowService, FeedbackDialog, useAppUpdateHandler, Siyuan/S3/Notion, SelectionAssistant, LocalAgentDirectory, NewMiniAppPanel, RemoteConnection/Relay y TabsProvider.
- `README.md`, `PRIVACY.md` y `SECURITY.md` raíz reescritos para CHATSY STUDIO v0.2.0; atribución a Cherry Studio 2.2.8 conservada; licencia `AGPL-3.0-or-later` unificada con `package.json`, `LICENSE` y `IDENTITY.md`.

### N-07 — Licencias

- `scripts/packaging/after-pack.js`: en Windows exige y conserva `LICENSE.electron.txt` y `LICENSES.chromium.html` (antes los eliminaba).
- `electron-builder.yml`: eliminadas exclusiones amplias de licencias/avisos de `node_modules`; conserva `LICENSE`/`NOTICE` de dependencias.
- `THIRD_PARTY_NOTICES.md` raíz y copia en el ZIP; `check-chatsy-artifacts.mjs` verifica presencia de licencias de Electron/Chromium y al menos un aviso de terceros dentro de `app.asar`. Revisión legal formal pendiente.

## 5. Empaquetado y verificación

- `electron-builder.yml`: target Windows `dir`; secciones `nsis` y `portable` eliminadas; `publish: []`; `releaseInfo.releaseNotes` 0.2.0 bilingüe.
- `scripts/chatsy/build-portable-zip.mjs`: ejecuta electron-builder en `.portable-build/`, valida archivos obligatorios, agrega marcador/LEEME/README/LICENSE/THIRD_PARTY_NOTICES/docs, genera `SHA256SUMS.txt` interno, crea ZIP con `archiver`, genera checksums externos (`SHA256SUMS-0.2.0.txt`, `SHA512SUMS-0.2.0.txt`) y llama al check de artefactos.
- `scripts/chatsy/check-chatsy-artifacts.mjs`: acepta `--unpacked`, usa versión de `package.json`, valida marcador, documentos, ausencia de `chatsy-data`/recursos heredados/updater, licencias Electron/Chromium, entradas de licencia en asar, 14 marcadores prohibidos, versión/licencia del `package.json` interno, hashes internos y binario principal.
- `dist/` v0.1.2: setup/portable/blockmap/latest/SHA256SUMS y `win-unpacked` restaurado con `app.asar` SHA-256 `d156017e…`; hashes oficiales revalidados. Los nuevos artefactos 0.2.0 son adicionales en `dist/` (ignorado por Git).

## 6. Pruebas y validación

Los resultados finales de ejecución completos están en `PORTABLE_VALIDATION.md` y en
`CHATSY_STUDIO_BUILD_PROGRESS.md`. Resumen al cierre de este informe:

- Build/calidad: `pnpm build` completo exit 0 (incluye typecheck del workspace,
  electron-vite y utility/pi-acp); tras el ajuste final del descargador de diccionarios
  a loopback se ejecutaron `pnpm typecheck:node`, `pnpm typecheck:web`,
  `node scripts/chatsy/run-electron-vite.mjs build` y `pnpm run build:utility-process`
  con exit 0. `oxfmt --check` OK (10,893 archivos); `oxlint --deny-warnings` completo sin
  diagnósticos y lint dirigido final exit 0. Checks `chatsy:i18n:check`,
  `chatsy:branding:check`, `chatsy:providers:check`, `chatsy:artifacts:check` OK.
- Pruebas nuevas/actualizadas en verde: `vaultCore.test.ts` (6),
  `credentialVaultService.test.ts` (2), `portableLayout.test.ts` (2), main dirigido 26
  archivos / 649 passed + 1 skipped (lote ampliado 29/818), `MainWindowService` 154,
  `windowRegistry` 172, ventanas/webviews 267 en 9 archivos, renderer
  17 archivos / 159 passed, `desktop-packaging` 6/6. Fallos de `release-workflow`
  por `bash` ausente en Windows son ambientales.
- Empaquetado: `dist/CHATSY-STUDIO-0.2.0-win-x64-portable.zip` (449,378,364 bytes;
  SHA-256 `da48dfc4…3461`, SHA-512 `4e869d87…de1d`); check de artefactos OK (20,498
  entradas en `app.asar`, 432 licencias/avisos, 4,555 archivos de texto, 1,400
  archivos verificados con `SHA256SUMS.txt` interno, 14 marcadores prohibidos
  ausentes).
- Validación en vivo (ZIP extraído en ruta con espacios/`Ñ`, perfil aislado sin
  `CHATSY_PORTABLE_ROOT`, proxy trampa 502, NetLog, netstat, CDP): 3 arranques
  controlados con cierre limpio código 0 — perfil nuevo + consentimiento de catálogos
  sin red; migración legacy (provider 1, preferencias 2, plugin secret 1, errorCount
  0), cifrado en SQLite, bloqueo/desbloqueo/contraseña incorrecta/cambio de contraseña,
  respaldo cifrado y restauración; carpeta movida con persistencia de datos y
  contraseña nueva; sin hosts externos ni conexiones TCP ni peticiones al proxy; sin
  `.chatsy-studio` ni `ChatsyStudio` en perfil aislado. Norton no bloqueó en el entorno
  del propietario (sin desactivarlo ni crear exclusiones). Detalle en
  `PORTABLE_VALIDATION.md`.

## 7. Pendientes y condiciones

- A-02: firma Authenticode de ejecutables/ZIP (no resuelta).
- C-01: validación Linux x64 real en Ubuntu/ROG Ally X; N-03 corregido en código pero no validado en Linux real.
- A-06 residual: conversaciones/adjuntos/notas/KB/SQLite completa sin cifrar; CORS gateway; broadcast de deep links desconocidos; secretos de cliente en renderer de algunos OAuth; backups locales generales sin cifrar; dependencias heredadas de upstream.
- B-01/B-02 observaciones menores de idioma/escape `<user_profile>`.
- N-02: prueba/revisión Norton del ZIP en entorno autorizado/VM limpia y firma; si Norton bloquea, `BLOCKED`.
- N-07: revisión legal formal de licencias/atribuciones para distribución pública.
- Validación en USB físico, otra PC Windows y VM limpia (no simulados en esta misión).
- Proveedores en vivo con credenciales reales (no usadas; el propietario debe probar).
