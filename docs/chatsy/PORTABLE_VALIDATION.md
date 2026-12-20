# CHATSY STUDIO v0.2.0 «ALWAYS PORTABLE» — Validación y evidencia

> Fecha: 2026-12-19. Entorno: Windows 11 Pro x64 (10.0.26300), Node 26.15.0,
> pnpm 12.6.0. Base de código: `chatsy-development` sobre el commit de auditoría
> `4bb6abd5bd`. Candidato interno para auditoría independiente de NOVA; sin push ni
> release público.

## 1. Artefacto final y preservación de históricos

- `dist/CHATSY-STUDIO-0.2.0-win-x64-portable.zip` — **449,378,364** bytes.
  - SHA-256: `da48dfc4172065af00bcc15e58e29b1c13d22c7bd662dd0edffa2a4671ca3461`
  - SHA-512: `4e869d8731178053f2f253bd6255d34fb91814ee6ed52f85f9f0872ed0b51b14eaacdd09516d3df5014a3b73c1670523e2e064f46001e1303d812e01db69de1d`
- `dist/SHA256SUMS-0.2.0.txt` y `dist/SHA512SUMS-0.2.0.txt` generados por
  `scripts/chatsy/build-portable-zip.mjs`; hashes recalculados independientemente con
  `Get-FileHash` y coincidentes.
- `pnpm chatsy:artifacts:check` (ejecutado dentro del build y de nuevo manualmente):
  **OK** — `app.asar` con 20,498 entradas, 432 entradas de licencias/avisos,
  4,555 archivos de texto inspeccionados, 1,400 archivos del árbol portable
  verificados contra `SHA256SUMS.txt` interno, 14 marcadores prohibidos ausentes,
  `app-update.yml`, `release-history.json`, `resources/cherry-studio` y
  `@cherryinternal/accounts-portal` ausentes.
- ZIP extraído con 7-Zip: 1,401 archivos, 301 carpetas, 1,115,234,737 bytes
  descomprimidos; `chatsy-portable.json`, `LEEME.txt`, `README-PORTABLE.txt`,
  `LICENSE`, `THIRD_PARTY_NOTICES.md`, `LICENSE.electron.txt`,
  `LICENSES.chromium.html`, `SHA256SUMS.txt` y `docs/` presentes; sin `chatsy-data`
  preexistente.
- **Históricos v0.1.2 en `dist/`:** los hashes de `dist/SHA256SUMS.txt` siguen
  coincidiendo (`setup` `e75a910c…`, `portable` `ddcbd9e3…`, `blockmap` `46798050…`,
  `latest.yml` `374b2309…`). `dist/win-unpacked` conserva el `win-unpacked` 0.1.2
  original restaurado desde el portable 0.1.2 (`resources/app.asar` SHA-256
  `d156017e9d8b538bb79758322671aaed2486983191f57346a0e1f4c12d8ef8b9`, sin los avisos
  Electron/Chromium que v0.1.2 eliminaba). `dist/builder-debug.yml` es un archivo
  auxiliar no incluido en `SHA256SUMS.txt` ni en el contrato de artefactos y fue
  regenerado durante una ejecución de empaquetado. No existen artefactos binarios
  v0.1.1 en el workspace; sus hashes históricos constan en
  `CHATSY_STUDIO_BUILD_PROGRESS.md` y las auditorías.

## 2. Build, typecheck, checks, lint y pruebas

- `pnpm build`: exit 0 en ejecuciones completas (incluye `build:agent-runtimes`,
  typecheck del workspace, `electron-vite build` de main/preload/renderer,
  `build:utility-process` y `build:pi-acp`). Tras el ajuste final de URL de
  diccionario a loopback se ejecutaron `pnpm typecheck:node`,
  `pnpm typecheck:web`, `node scripts/chatsy/run-electron-vite.mjs build` y
  `pnpm run build:utility-process`: todos exit 0.
- `pnpm exec oxfmt --check`: OK (10,893 archivos, sin issues).
- `pnpm exec oxlint --deny-warnings`: full run sin diagnósticos (stdout vacío;
  único aviso informativo de `@shadcn/lint` sobre `components.json`); lint dirigido
  posterior sobre los archivos finales modificados (incluidos
  `spellCheckUrls.ts`, `spellCheck.ts`, `Application.ts`, `MainWindowService.ts`,
  `nativeWindow.ts`, `windowRegistry.ts`, `WebviewService.ts`, `webviewHost.ts`,
  `PowerService.ts`, scripts de empaquetado): exit 0.
- Checks CHATSY:
  - `chatsy:i18n:check`: es-MX renderer 7,821 claves, main 425 claves; completo y
    traducido, placeholders/etiquetas alineados.
  - `chatsy:branding:check`: 46 assets y 19 recursos verificados.
  - `chatsy:providers:check`: 70 proveedores, 43 OpenAI-compatible; OpenCode 67
    modelos; Command Code 0; presets ACP presentes.
  - `chatsy:artifacts:check`: OK (ver sección 1).
- Pruebas dirigidas (todas en verde):
  - Main (conjunto final de credenciales/portable/preferencias/provider/plugin/
    protocolo/skill/copilot/MCP/DB/constantes/userDataLocation): 26 archivos,
    649 passed, 1 skipped.
  - Main (lote ampliado previo que incluye AppMenu/MainWindow/BinaryManager y el
    mismo núcleo): 29 archivos, 818 passed, 1 skipped.
  - Main (ajuste spellcheck/ventanas): `MainWindowService.test.ts` 154 passed;
    `windowRegistry.test.ts` + `windowRegistry.invariants.test.ts` 172 passed junto
    con MainWindowService; `PowerService`, `legacyUpgradeWindow`,
    `webviewHost`, `userDataRelocation/window`, `WebviewService` (seguridad y
    general) pasaron (267 tests en 9 archivos, con las expectativas de
    `spellcheck:false` actualizadas).
  - Renderer (Marketplace/Extensiones/SkillMarketplaceDialog/MainApp/
    GeneralSettings/AboutSettings/HelpMenu/NewMiniAppPanel/useAppUpdateHandler): 17
    archivos, 159 passed.
  - Scripts (`desktop-packaging.test.ts`): 6 passed. `release-workflow.test.ts`
    contiene pruebas que invocan `bash` y fallan con `spawnSync bash ENOENT` en
    Windows sin bash (limitación ambiental preexistente, no regresión de producto);
    las expectativas actualizadas de secretos CherryHQ y empaquetado están
    ajustadas.
- Limitación de entorno: `better-sqlite3` en `node_modules` se reconstruye para
  Electron durante `beforePack`; las pruebas main se ejecutaron antes del
  empaquetado final. La validación en vivo usó `node:sqlite` integrado de Node 26,
  independiente de `better-sqlite3`.

## 3. Validación en vivo del ZIP portable

Evidencia en `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val\evidence\`
(fuera del repositorio): `validation-report.json`, `netlog-first.json`,
`netlog-second.json`, `netlog-moved.json`, `stdout-*.log`, `stderr-*.log`,
`welcome.png`, `main.png`, `extensions-consent.png`.

**Metodología.** ZIP final extraído con 7-Zip en
`…\portable-val\CHATSY STUDIO 0.2.0 - Ñandú` (ruta con espacios y `Ñ`).
Perfil/entorno aislado (`USERPROFILE`, `HOME`, `APPDATA`, `LOCALAPPDATA`, `TEMP`,
`TMP` apuntando a `…\isolated-env`), sin `CHATSY_PORTABLE_ROOT` (detección por
marcador junto al ejecutable). Proxy local trampa en `127.0.0.1:18130` (responde
502), NetLog con `--net-log-capture-mode=Everything`, sondeo `netstat -ano -p tcp`
del árbol de procesos y automatización CDP (`--remote-debugging-port=9360`).
Tres arranques controlados; los tres cerraron de forma limpia con
`Browser.close` (código de salida 0, sin `taskkill` forzado). No se desactivó
Norton ni se crearon exclusiones.

### 3.1 Arranque 1 — perfil nuevo desde el ZIP extraído

- `app.get_info`: `version=0.2.0`, `isPackaged=true`, `isPortable=true`;
  `appDataPath=…\chatsy-data\profile`, `configPath=…\chatsy-data\config`,
  `logsPath=…\chatsy-data\logs`, `installPath=…\CHATSY STUDIO 0.2.0 - Ñandú`;
  `homePath` corresponde al `sys.home` aislado.
- `credential_vault.status.get`: `status=uninitialized`, `hasVaultFile=false`,
  `portable=true`, `minPasswordLength=8`.
- Preferencias por defecto verificadas: `app.privacy.remote_catalogs.enabled=false`,
  `app.privacy.data_collection.enabled=false`, `app.dist.auto_update.enabled=false`,
  `app.notification.center.official.enabled=false`, `app.spell_check.enabled=false`;
  `data.backup.webdav.pass=""` sin vault.
- Bienvenida es-MX: botón “Continuar sin configurar” funciona sin marcar
  privacidad; se entra a la aplicación principal.
- `GET /providers` vía Data API local: HTTP 200 offline (72 proveedores seedeados).
- Clic en **Extensiones** (barra lateral): se muestra
  `[data-testid="remote-catalog-consent-gate"]`; sin peticiones externas.
- Se configuró `app.proxy.mode=custom`, `app.proxy.url=http://127.0.0.1:18130`,
  `app.proxy.bypass_rules=""` para los arranques siguientes.
- Directorios creados bajo la carpeta extraída:
  `chatsy-data/{profile,home,config,credentials,credentials/backups,logs,temp,backups,crashDumps}`.
- Perfil aislado: 0 archivos en `.chatsy-studio`, 0 en
  `AppData/Roaming/ChatsyStudio`, 0 en `AppData/Local/ChatsyStudio`.
- Red: NetLog sin hosts externos; únicamente el intento local de diccionario a
  `127.0.0.1:9` (sin conexión TCP externa, 0 peticiones al proxy, 0 conexiones
  netstat externas, 0 errores de consola, sin archivos `.bdic`). NEL deshabilitado.

### 3.2 Arranque 2 — migración legacy, vault, bloqueo y respaldo

Antes del arranque se sembraron datos legacy en claro directamente en
`chatsy-data/profile/Data/cherrystudio.sqlite` (con `node:sqlite`): API key
`sk-legacy-portable-020` en `user_provider.chatsy-home`, preferencia
`data.backup.webdav.pass="legacy-webdav-pass-020"` y `plugin_secret`
`legacy-plugin/api_token="legacy-plugin-secret-020"`.

- Sin inicializar el vault: `credential_vault.status.get` sigue `uninitialized`;
  `data.backup.webdav.pass` devuelve `""`; `GET /providers` no expone la API key;
  `GET /providers/chatsy-home/api-keys` devuelve error controlado solicitando
  configurar contraseña maestra (sin secreto).
- `credential_vault.initialize` con contraseña maestra de prueba:
  - `status=unlocked`, `hasVaultFile=true`, `generation=1`.
  - Migración: `providersMigrated=1`, `preferencesMigrated=2`,
    `pluginSecretsMigrated=1`, `agentEnvironmentsMigrated=0`,
    `mcpOAuthFilesMigrated=0`, `errorCount=0`.
  - SQLite tras migrar: `api_keys` y preferencia contienen envoltura
    `__chatsyVault` sin texto claro; `plugin_secret` comienza por `CV1:` sin texto
    claro.
  - Desbloqueado: `preference.get` devuelve `"legacy-webdav-pass-020"`;
    `GET /providers/chatsy-home/api-keys` devuelve HTTP 200 con la key descifrada.
- `credential_vault.lock`: estado `locked`; la preferencia sensible vuelve a `""`;
  `api-keys` devuelve error “El almacén de credenciales está bloqueado” sin secreto.
- `unlock` con contraseña incorrecta: rechazo “Contraseña maestra incorrecta” y el
  vault permanece `locked`; con contraseña correcta vuelve a `unlocked` y la
  preferencia reaparece.
- Respaldo cifrado con contraseña de respaldo independiente:
  `chatsy-credentials-…chatsy-backup.json` creado en
  `chatsy-data/credentials/backups/`; formato `chatsy-credential-backup` v1; sin
  secretos en claro; listado por IPC; `restore_backup` con contraseña incorrecta
  falla; tras modificar la preferencia sensible y restaurar con la contraseña
  correcta se revierte a `"legacy-webdav-pass-020"` (counts: providers 72,
  preferences 13, pluginSecrets 1, skipped 0).
- Cambio de contraseña maestra: `generation=2`; tras bloquear, la contraseña
  anterior falla y la nueva desbloquea.
- Red: sin hosts externos (solo loopback `127.0.0.1:9`), 0 peticiones al proxy,
  0 conexiones externas; cierre limpio código 0.

### 3.3 Arranque 3 — carpeta movida (simulación de cambio de carpeta/USB)

La carpeta extraída se renombró a
`…\portable-val\MUDADO - CHATSY STUDIO 0.2.0 (USB simulada)` y se lanzó desde
allí:

- `app.get_info` resuelve `appDataPath`, `configPath`, `logsPath`, `installPath` y
  `appPath` bajo la nueva ubicación; no se recreó la carpeta anterior.
- El vault persiste `locked` con `hasVaultFile=true` y `generation=2`.
- La contraseña anterior no sirve; la nueva desbloquea.
- La preferencia sensible y la API key del proveedor persisten y se descifran;
  SQLite sigue cifrada (sin secretos en claro).
- Red: sin hosts externos (solo loopback `127.0.0.1:9`), 0 peticiones al proxy,
  0 conexiones externas; cierre limpio código 0.
- Perfil aislado final: sin `.chatsy-studio` ni `ChatsyStudio`; únicos archivos
  observados fuera del árbol portable:
  `AppData/Local/Microsoft/PowerShell/StartupProfileData-NonInteractive` y
  `AppData/Local/Microsoft/Windows/PowerShell/StartupProfileData-NonInteractive`,
  metadatos de Windows PowerShell generados por la sonda de terminales del sistema
  (no son datos de la aplicación). Todos los datos de la aplicación permanecen en
  `chatsy-data/`.

### 3.4 Norton (N-02)

Los tres arranques controlados del ZIP v0.2.0 (extraído en ruta con espacios/`Ñ`,
perfil aislado) completaron arranque, interacción, cierre limpio y verificación sin
bloqueo ni detección observada de Norton en el entorno del propietario. No se
desactivó Norton ni se crearon exclusiones. Esta observación es local y **no
constituye garantía** para otros equipos; la firma Authenticode (A-02) y la prueba
en VM limpia/segunda PC siguen pendientes. Si Norton bloquea en otro entorno, el
procedimiento es detener y documentar `BLOCKED` (ver `NORTON_DETECTIONS.md`).

## 4. Pendientes y bloqueos de validación real

- **USB físico (CHATSY PRIME / CHATSY LAB):** PENDIENTE; no se simuló como prueba
  física. La simulación de carpeta movida no sustituye la prueba en USB real.
- **Otra PC Windows / VM limpia:** PENDIENTE; no se ejecutó en un segundo equipo ni
  con Norton/antivirus de otro entorno.
- **Linux x64 (Ubuntu / ROG Ally X):** PENDIENTE (C-01); N-03 corregido en código y
  pruebas unitarias, sin ejecución Linux real. No se declara Linux validado.
- **Firma Authenticode (A-02):** ABIERTO; artefactos Windows `NotSigned`.
- **Proveedores en vivo con credenciales reales (CHATSY HOME, Command Code,
  OpenCode, CherryIN):** NO PROBADO por restricción de credenciales; el propietario
  debe validarlo fuera del repositorio.
- **Revisión legal N-07:** PENDIENTE; avisos Electron/Chromium y licencias de
  dependencias incluidos, sin dictamen legal formal.
- **Riesgos residuales A-06/B-01/B-02:** documentados en `SECURITY.md`; el vault
  cifra credenciales/preferencias sensibles explícitas, no conversaciones,
  adjuntos, notas, KB ni la SQLite completa; sin auto-bloqueo por inactividad;
  CORS del gateway, broadcast de deep links desconocidos y secretos de cliente en
  renderer de algunos OAuth permanecen.
- **Observación N-04:** NetLog muestra un intento local de diccionario dirigido a
  `127.0.0.1:9` (loopback de descarte) que no genera conexión externa ni descarga
  `.bdic`; no aparece `redirector.gvt1.com` en NetLog. No se declara ausencia
  absoluta de `URL_REQUEST` interno, solo ausencia de contacto externo/descarga.
