# CHATSY STUDIO v0.2.0 «ALWAYS PORTABLE» — Auditoría independiente (NOVA)

- **Misión:** 009 — Independent Audit & GOAT Hotfix Integration.
- **Auditor:** NOVA (arquitectura de software, integración y seguridad).
- **Fecha:** 2026-12-20.
- **Rama:** `chatsy-development`.
- **Candidato auditado:** `d357f507db4d2f8520e849d4e9f5943d0fc63db0` — `feat(chatsy): v0.2.0 ALWAYS PORTABLE portable distribution and credential vault`. Base anterior: `4bb6abd5bd` (auditoría independiente v0.1.2).
- **Alcance:** auditoría independiente del candidato de EXTRA (código, documentación, artefactos y evidencias), sin limitarse a reproducir sus conclusiones; revisión de coexistencia con HOTFIX-001; verificación de artefactos históricos.
- **Restricciones respetadas:** sin push, sin release, sin credenciales reales, sin desactivar Norton, sin modificaciones destructivas. Los artefactos históricos v0.1.2 y v0.2.0 no se modificaron.

## 1. Resumen ejecutivo

El candidato v0.2.0 de EXTRA es **coherente con su documentación** y su artefacto oficial es
**íntegro**: los hashes SHA-256/SHA-512 del ZIP, los checksums externos, los hashes históricos
v0.1.2 y el `app.asar` restaurado coinciden exactamente con lo registrado. El ZIP contiene
1,401 archivos y `SHA256SUMS.txt` interno para 1,400 de ellos, idéntico al staging
`.portable-build/win-unpacked`; el chequeo de artefactos (`check-chatsy-artifacts.mjs`) pasa
con 0 violaciones y 14 marcadores prohibidos ausentes.

La auditoría de código confirma los controles documentados: layout portable con detección
estricta por marcador y validación de almacenamiento previa al arranque; vault AES-256-GCM con
scrypt, AAD por scope, DEK limpiada en memoria, escrituras atómicas, migración no destructiva y
respaldos cifrados independientes; catálogos remotos desactivados por defecto con consentimiento
explícito y carga manual; telemetría y actualizaciones deshabilitadas; spellcheck/NEL acotados.

Se encontraron **dos regresiones reales introducidas por el commit de EXTRA** que sus pruebas
no detectaron, más un riesgo bajo de validación criptográfica:

| ID | Severidad | Estado | Resumen |
|---|---|---|---|
| F-01 | HIGH (privacidad) | **Corregido en M009** | Al regenerar `preferenceSchemas.ts` se revirtió el default `false` de `app.notification.center.official.enabled` a `true`; rompía 2 pruebas y contradecía el control documentado de v0.1.2. |
| F-02 | LOW | **Corregido en M009** | `isValidCredentialBackup` no acotaba `N/r/p` de scrypt como `isValidVaultFile`; un respaldo local manipulado podía forzar consumo de memoria. |
| F-03 | INFORMATIONAL | Abierto (M010) | `writeExternalChecksums` lee el ZIP completo en memoria para calcular SHA-512. |
| F-04 | INFORMATIONAL | Abierto (M010) | El script de empaquetado escribe ZIP y checksums externos antes de ejecutar el check de artefactos; si el check falla, quedan archivos en `dist/`. |
| F-05 | Ambiental | Documentado | `bash` ausente en Windows: 13 pruebas de `release-workflow.test.ts` fallan por `spawnSync bash ENOENT`; no es regresión de producto. |
| F-06 | Ambiental | Documentado | `apiGateway/server.test.ts` falla en este host porque el puerto 1001 está ocupado por el PID 4 (servicio de Windows, `EADDRINUSE`); la prueba espera `EACCES` de puerto privilegiado o `skip`. |
| F-07 | — | **Corregido en M009** | `ipc/handlers/app.ts` importaba `constants.ts` (con efectos secundarios de Electron al cargar) y rompía `app.test.ts` (suite no cargaba). Se usa el registro de rutas. |

Los dos hallazgos funcionales/privacidad (F-01, F-07) y el riesgo bajo F-02 quedaron corregidos
en esta misma misión, con pruebas en verde. El resto de pendientes son los ya documentados
(firma Authenticode A-02, VM limpia/segunda PC, USB físico, Linux real C-01, revisión legal N-07,
proveedores en vivo y riesgos residuales A-06/B-01/B-02).

**Veredicto de la auditoría:** **APPROVED WITH CONDITIONS** (ver §13). El artefacto publicado
v0.2.0 no cambia; el candidato integrado para v0.2.1 queda listo para empaquetado por EXTRA en
MISIÓN 010.

## 2. Estado inicial del repositorio y preservación

- Rama: `chatsy-development`; HEAD (`d357f507db`) con el commit de EXTRA v0.2.0.
- `git status` inicial: 10 archivos rastreados modificados y 3 no rastreados, todos del
  HOTFIX-001 de NOVA:
  - Modificados: `src/main/ai/provider/config.ts`, `src/main/ai/provider/__tests__/config.test.ts`,
    `src/main/ai/contextBuild/resolveCompressionModel.ts`,
    `src/main/ai/contextBuild/__tests__/resolveCompressionModel.test.ts`,
    `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts`,
    `src/main/ai/runtime/aiSdk/params/__tests__/buildAgentParams.test.ts`,
    `src/main/ai/streamManager/AiStreamManager.ts`,
    `src/main/ai/streamManager/__tests__/AiStreamManager.test.ts`,
    `src/main/features/apiGateway/prepareGatewayMessage.ts`,
    `src/main/features/apiGateway/__tests__/anthropicAgent.integration.test.ts`.
  - Nuevos: `src/main/ai/provider/conversationHeader.ts`,
    `src/main/ai/provider/__tests__/conversationHeader.test.ts`,
    `docs/chatsy/HOTFIX_001_GOAT_SESSION.md`.
- `git diff --check`: 0 errores.
- No se detectaron cambios concurrentes inesperados ni conflictos. No se ejecutó `git reset`,
  `git clean`, `checkout` destructivo ni ningún comando equivalente.
- Herramientas disponibles: Windows 11 Pro x64, Node `v26.15.0` (fnm) y pnpm `12.6.0`
  (el Node global por defecto es `v24.24.0`; se usó la instalación de Node 26 para replicar el
  entorno de EXTRA), git `2.56.1.windows.2`. `bash` no está disponible en el PATH.
- **Estrategia de recuperación no destructiva:** copia del `git diff` completo y de los 3
  archivos no rastreados del HOTFIX en el directorio temporal de sesión (scratchpad), fuera del
  repositorio. El commit de consolidación se preparó con archivos explícitos (sin `git add -A`).
- El commit histórico de EXTRA (`d357f507db`) se preserva intacto; los cambios se consolidan en
  un commit local nuevo.

## 3. Verificación independiente de artefactos e integridad

### 3.1 ZIP oficial v0.2.0

Verificado con `Get-FileHash` sobre `dist/CHATSY-STUDIO-0.2.0-win-x64-portable.zip`:

| Dato | Valor verificado |
|---|---|
| Tamaño | `449,378,364` bytes |
| SHA-256 | `da48dfc4172065af00bcc15e58e29b1c13d22c7bd662dd0edffa2a4671ca3461` |
| SHA-512 | `4e869d8731178053f2f253bd6255d34fb91814ee6ed52f85f9f0872ed0b51b14eaacdd09516d3df5014a3b73c1670523e2e064f46001e1303d812e01db69de1d` |

Ambos coinciden exactamente con `dist/SHA256SUMS-0.2.0.txt` y `dist/SHA512SUMS-0.2.0.txt`.

### 3.2 Contenido del ZIP y correspondencia con el staging

Inspección directa con `System.IO.Compression` sobre el ZIP:

- 1,701 entradas: **1,401 archivos** y 301 directorios (coincide con `PORTABLE_VALIDATION.md`).
- Presentes: `CHATSY STUDIO.exe`, `chatsy-portable.json`, `LEEME.txt`, `README-PORTABLE.txt`,
  `LICENSE`, `THIRD_PARTY_NOTICES.md`, `LICENSE.electron.txt`, `LICENSES.chromium.html`,
  `SHA256SUMS.txt`, `docs/`, `locales/`, `resources/`.
- Ausentes: `chatsy-data/` y `resources/app-update.yml`.
- Comparación contra `.portable-build/win-unpacked`: 1,401 archivos, 0 faltantes, 0 discrepancias
  de tamaño. El `SHA256SUMS.txt` interno del ZIP es idéntico al del staging y contiene 1,400
  líneas (todas las entradas excepto el propio archivo de checksums).
- El marcador del staging es `{"format":1,"product":"CHATSY STUDIO","distribution":"portable-zip"}`.

### 3.3 Chequeo de artefactos ejecutado independientemente

`node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`:

```
Inspected .portable-build\win-unpacked\resources\app.asar (20498 entries)
Inspected app.asar license/notice entries inspected: 432
Inspected app.asar text files inspected: 4555
Inspected resources/app.asar.unpacked
Inspected portable payload checksummed: 1400 files
Inspected .portable-build\win-unpacked\CHATSY STUDIO.exe
CHATSY artifact isolation check OK for 0.2.0 (.portable-build\win-unpacked): 14 forbidden markers absent.
```

Código de salida 0. Los conteos coinciden exactamente con lo reportado por EXTRA
(20,498 entradas, 432 licencias, 4,555 textos, 1,400 hashes, 14 marcadores).

### 3.4 Artefactos históricos v0.1.2

Hashes recalculados y comparados contra `dist/SHA256SUMS.txt`:

- `CHATSY-STUDIO-0.1.2-win-x64-setup.exe` → `e75a910c…36fa` (coincide).
- `CHATSY-STUDIO-0.1.2-win-x64-portable.exe` → `ddcbd9e3…d952` (coincide).
- `CHATSY-STUDIO-0.1.2-win-x64-setup.exe.blockmap` → `46798050…7cb2` (coincide).
- `latest.yml` → `374b2309…11a8` (coincide).
- `dist/win-unpacked/resources/app.asar` → `d156017e9d8b538bb79758322671aaed2486983191f57346a0e1f4c12d8ef8b9`
  (coincide con lo documentado).
- `dist/CHATSY-STUDIO-0.2.0-win-x64-portable.zip` y sus checksums permanecen presentes y sin
  cambios durante la misión.

### 3.5 Evidencia en vivo de EXTRA

El directorio de evidencia referido en `PORTABLE_VALIDATION.md`
(`C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val\`) sigue disponible fuera del
repositorio. Se inspeccionó `evidence/validation-report.json` de forma selectiva:

- `status: "PASS"`, `failures: 0`, `assertions: 91` (todas con `pass: true`), `launches: 3`.
- Consent gate de catálogos remotos detectado (`consentGate: true`).
- Estado final de aislamiento: 0 archivos en `AppData/Roaming/ChatsyStudio` y 0 en
  `AppData/Local/ChatsyStudio`; solo 2 archivos de metadatos de PowerShell de Windows.
- Contiene valores de prueba de la validación (no credenciales reales); no se reproducen en
  esta auditoría.

NOVA **no re-ejecutó** los tres arranques en vivo del ZIP: la evidencia se inspeccionó y se
contrastó con el código y el artefacto; la re-ejecución en máquina limpia/segunda PC sigue
pendiente como prueba del propietario.

## 4. Auditoría de portabilidad (código y contrato)

### 4.1 Resolución de rutas y detección del modo portable

`src/main/core/paths/constants.ts` (revisado línea por línea):

- Solo se activa con `app.isPackaged === true`; en desarrollo se conserva
  `CS_DEV_PROFILE_ROOT`/perfil de desarrollo (no se contamina un paquete con el entorno del
  desarrollador).
- Orden de detección: (1) `CHATSY_PORTABLE_ROOT` — debe ser ruta absoluta distinta de la raíz
  del volumen y contener `chatsy-portable.json` válido; si la variable existe pero es inválida o
  falta el marcador, **lanza error explícito** (no cae en silencio a otro modo); (2) marcador junto
  al ejecutable (`path.dirname(app.getPath('exe'))`); (3) `PORTABLE_EXECUTABLE_DIR` heredado solo
  si contiene marcador válido.
- El marcador se valida campo por campo (`format===1`, `product==='CHATSY STUDIO'`,
  `distribution==='portable-zip'`); JSON corrupto devuelve `false` sin lanzar.
- `buildPortableLayout(root)` construye todas las rutas con `path.join`/`path.normalize`
  (compatible con espacios y Unicode; sin concatenación manual de separadores).
- `preparePortableLayout()` crea los 10 directorios (`profile`, `home`, `config`, `credentials`,
  `credentials/backups`, `logs`, `temp`, `backups`, `crashDumps`) y fija
  `app.setPath('userData'|'sessionData'|'temp'|'crashDumps')` más `app.setAppLogsPath(logs)`.
  Si falla, el error se guarda en `PORTABLE_LAYOUT_ERROR` (fail-closed).

### 4.2 Validación de almacenamiento y arranque

`src/main/core/preboot/portableStorage.ts` y `src/main/main.ts`:

- `assertPortableStorageReady()` se ejecuta **antes** de `resolveUserDataLocation()` y antes de
  abrir servicios o bases de datos; en fallo muestra `dialog.showErrorBox` y ejecuta `app.exit(1)`
  (el proceso sale antes de tocar datos personales).
- Comprueba que cada directorio exista, sea directorio y tenga `R_OK|W_OK`; realiza una **sonda
  real de escritura/borrado** en `chatsy-data/temp` (`.write-probe-<pid>`) y exige ≥ 64 MiB libres
  con `fs.statfsSync` cuando está disponible (si `statfsSync` no existe, los chequeos de directorio
  y escritura siguen siendo obligatorios).

### 4.3 Aislamiento y prevención de pérdida de datos

- `userDataLocation.ts`: en modo portable empaquetado fija `userData`, `sessionData`, `temp` y
  `crashDumps` dentro de `chatsy-data/` e **ignora** el mapeo `app.user_data_path` de
  `boot-config.json`; `getNormalizedExecutablePath()` devuelve `'chatsy-portable'` para no persistir
  rutas absolutas dependientes de unidad.
- `userDataRelocation`: en modo portable `inspect` devuelve `{valid:false, reason:'portable_mode'}`,
  `request` lanza error explicativo y `runUserDataRelocation` limpia cualquier puntero pendiente
  (`temp.user_data_relocation`) y se omite. Ningún puntero obsoleto puede sacar el perfil de la
  carpeta portable.
- `pathRegistry.ts`: `cherry.bin` apunta a
  `resources/app.asar.unpacked/resources/binaries/<platform-arch>` y
  `BinaryManager.extractBundledBinaries()` omite la copia cuando `path.resolve(binDir) ===
  path.resolve(bundledDir)` (sin duplicar ~290 MB en el perfil ni escribir en `~/.chatsy-studio`).
  Todas las rutas de credenciales, backups, MCP OAuth, Copilot y configuración se derivan de
  `CHERRY_CONFIG_DIR`/`PORTABLE_PATHS`.
- `DbService`: crea snapshot `chatsy-before-migration-*.sqlite` en
  `chatsy-data/backups/pre-migration` antes de migraciones (conserva los 5 más recientes, best-effort)
  y ejecuta `wal_checkpoint(TRUNCATE)` al cerrar para que la carpeta sea consistente al copiarla.

### 4.4 Comportamiento ante carpeta movida, espacios, Unicode y solo lectura

- **Carpeta movida:** todas las rutas se resuelven en tiempo de ejecución a partir de la raíz
  detectada por marcador; no se persiste ninguna ruta absoluta de la carpeta (el executable path
  normalizado es `'chatsy-portable'`). La evidencia en vivo de EXTRA (arranque 3) y el
  `validation-report.json` son consistentes: `appDataPath`, `configPath`, `logsPath`,
  `installPath` y `appPath` se recalcularon bajo la nueva ubicación y el vault/datos persistieron.
  Limitación documentada: rutas absolutas de proyectos/adjuntos externos al árbol portable pueden
  quedar obsoletas si el usuario los movió fuera.
- **Espacios/Unicode:** sin manejo especial frágil; las rutas se construyen con APIs de `path`.
  EXTRA ejecutó el ZIP extraído en una ruta con espacios y `Ñ`; el código revisado no contradice
  esa evidencia.
- **Solo lectura/sin permisos:** `mkdirSync`/sonda de escritura fallan y el arranque se detiene con
  diálogo y código 1 antes de abrir servicios. Los `mkdirSync` del layout ocurren a nivel de módulo
  (`preparePortableLayout`); si la creación falla a medias puede dejar directorios vacíos, pero no
  modifica datos personales.
- **Pérdida de datos:** snapshot pre-migración + checkpoint WAL + escrituras atómicas del vault y
  respaldos. Los backups generales del perfil y la SQLite completa **no** se cifran (documentado).

### 4.5 Ausencia de dependencias del entorno del desarrollador

- Búsqueda en `src`, `scripts/chatsy` y `packages/provider-registry` de `C:\Azuara`, `doc_haz`:
  0 coincidencias.
- Las URLs visibles usan `src/shared/utils/chatsyLinks.ts` (repositorio/issues/releases/docs
  propios) y referencias upstream explícitas.
- `dev-app-update.yml` apunta solo a `127.0.0.1:3378` para desarrollo y no se incluye en el ZIP
  (verificado por ausencia de `resources/app-update.yml`).
- **Riesgos residuales de portabilidad:** USB físico CHATSY PRIME/LAB, segunda PC Windows y VM
  limpia, Linux x64 real (C-01) y firma Authenticode (A-02) siguen pendientes; componentes del
  sistema operativo (drivers, antivirus, recientes del shell) pueden mantener estado fuera de la
  carpeta. `dist/builder-debug.yml` es un auxiliar regenerado fuera del contrato de checksums.

## 5. Auditoría del vault de credenciales

### 5.1 Criptografía y formatos (`vaultCore.ts`)

Verificado directamente en código:

- **AES-256-GCM** autenticado (`aes-256-gcm`) con IV aleatorio de 12 bytes por operación y tag de
  16 bytes; `setAAD` siempre aplicado.
- **DEK** de 32 bytes (`randomBytes(32)`), envuelta con KEK derivada por **scrypt**
  (`N=32768, r=8, p=1, keyLength=32`), sal aleatoria de 16 bytes por vault; AAD de envoltura
  `chatsy-vault:v1:wrap-key`. La KEK temporal se limpia con `fill(0)` en `finally`.
- **Contraseña maestra:** nunca se guarda; longitud mínima 8 (`assertMasterPassword`); el archivo
  `vault.json` (versión 1) solo contiene parámetros KDF, sal, DEK envuelta y metadatos
  (`createdAt`, `updatedAt`, `generation`).
- **Validación de archivo:** `isValidVaultFile` exige versión/cifrado, `salt` string y parámetros
  scrypt acotados (`N` potencia de 2 entre 16384 y 1048576, `r` 8–32, `p` 1–4, `keyLength` 32),
  `wrappedKey` con iv/tag/data strings y `generation` entero. IV/tag se validan en longitud al
  descifrar (12/16 bytes).
- **Tokens y AAD por scope:** `CV1:` + base64url de `{v:1,iv,tag,data}`; scopes estables en
  `credentialScopes.ts` (agente local, MCP OAuth, Copilot, identidad remota, plugin por
  `pluginId`/`key`, backup). Proveedores usan AAD con `providerId`; preferencias con la clave.
- **Cambio de contraseña:** `rewrapVaultFile` genera sal nueva, reenvuelve la DEK e incrementa
  `generation` **sin re-cifrar** los secretos existentes; la contraseña anterior deja de abrir.
- **Contraseña incorrecta:** el fallo de autenticación de la envoltura se traduce a
  `VAULT_INVALID_PASSWORD` sin modificar el archivo.
- **F-02 (corregido):** `isValidCredentialBackup` ahora reutiliza `isValidScryptParams` (mismos
  límites que el vault), evitando que un respaldo manipulado declare `N/r/p` desmesurados y fuerce
  a scrypt a reservar memoria excesiva antes de fallar. Prueba añadida en `vaultCore.test.ts`.

### 5.2 Estado, bloqueo y desbloqueo (`credentialVault.ts`)

- Máquina de estados `uninitialized | locked | unlocked`; `ensureLoaded` relee del disco si es
  necesario; `refreshFromDisk` solo con el vault bloqueado.
- `initialize` crea y persiste `vault.json` antes de quedar desbloqueado; no permite sobrescribir
  un vault existente; `unlock` reemplaza la DEK previa limpiándola; `clearDek` hace `fill(0)` y
  `shutdown` limpia DEK y listeners.
- Escritura **atómica** (`tmp` + `rename`) con modo `0600` (chmod best-effort en Windows).
- `requiresEncryptedSecrets()` es `true` en modo empaquetado o cuando ya existe `vault.json`; así,
  empaquetado nunca escribe/expone secretos en claro aunque el vault no se haya inicializado.
- El estado público (`getPublicStatus`) no expone secretos; `lastError` se trunca a 300 caracteres
  en IPC; `exportVaultFileCopy`/`restoreVaultFile` **no** se exponen por IPC.

### 5.3 Migración legacy y respaldos (`credentialVaultService.ts`)

- **Migración automática al inicializar/desbloquear**, no destructiva e idempotente:
  - Base de datos en una transacción de escritura: `user_provider.api_keys`/`auth_config`
    envolturas cifradas; 13 preferencias sensibles explícitas (`preferenceSecrets.ts`); entornos de
    agentes locales (`safeStorage` heredado → token del vault; si no se puede descifrar se deja
    intacto para no destruir datos); `plugin_secret` → token con AAD por plugin/clave.
  - Archivos: MCP OAuth (`encryptedCredentials` heredado o estructura antigua
    clientInfo/tokens/codeVerifier) → token; token de Copilot; identidad remota (archivo, staged y
    backup).
  - Errores por elemento se acumulan en `errors` y solo se registra el conteo en logs; no se
    aborta toda la migración por un elemento.
- **Respaldo cifrado independiente:** formato `chatsy-credential-backup` v1, contraseña de respaldo
  propia (mínimo 8), sal scrypt aleatoria por respaldo, AES-256-GCM con AAD
  `chatsy-vault-backup:v1`; exportación requiere vault desbloqueado; snapshot interno con
  secretos descifrados que se cifra siempre antes de escribir; nombre con timestamp
  `chatsy-credentials-*.chatsy-backup.json` en `chatsy-data/credentials/backups/`; escritura
  atómica 0600; `list_backups` solo devuelve nombres/fechas.
- **Restauración:** requiere vault desbloqueado; valida nombre (`path.basename(fileName) ===
  fileName` y sufijo `.chatsy-backup.json`, bloqueando path traversal); valida formato AEAD y
  estructura del snapshot; actualiza solo proveedores/preferencias/agentes existentes (cuenta
  omitidos), hace upsert de secretos de plugins, escribe archivos MCP OAuth, Copilot e identidad
  remota; notifica a renderers tras init/unlock/lock/restauración.

### 5.4 Exposición de secretos y memoria

- `providerSecrets.ts`: `apiKeys` se sellan en un sobre con metadatos claros (id/label/isEnabled)
  y AAD por `providerId`; mientras está bloqueado solo se devuelven metadatos sin clave
  (`key: ''`) o se lanza error de vault; `rowToRuntimeProvider` siempre elimina la clave antes de
  devolver el proveedor al renderer. `authConfig` solo se sella si contiene secretos; al leer
  bloqueado devuelve una cáscara sin credenciales.
- `preferenceSecrets.ts`: lista cerrada de 13 claves sensibles; valores vacíos no se sellan; con el
  vault bloqueado y política activa, las lecturas devuelven el default (fail-closed) y las escrituras
  exigen desbloqueo (`getDekOrThrow`).
- Integraciones verificadas en diffs de `d357f507db`: `PreferenceService` (get/set/setMultiple con
  aviso a renderers al cambiar el estado del vault), `ProviderService` (todas las altas/ediciones y
  lecturas de claves), `PluginStorageService` (`secretValue`), `localAgentCredentials`,
  `ai/mcp/oauth/storage.ts` (cifra MCP OAuth), `CopilotService`, `remoteAccess/deviceIdentity`
  (sella/descifra identidad con token del vault cuando aplica).
- **Sin credenciales en texto plano en logs/errores/artefactos conocidos:** los logs del vault no
  imprimen contraseñas ni valores; el status IPC no expone secretos; el ZIP no contiene
  `chatsy-data`; el escáner de artefactos busca marcadores y secretos heredados y no encuentra 14
  marcadores prohibidos.
- **Límites aceptados (documentados):** la DEK y los secretos descifrados existen en memoria del
  proceso mientras está desbloqueado; no hay auto-bloqueo por inactividad; sin contraseña ni
  respaldo no hay recuperación criptográfica; el vault no cifra conversaciones, adjuntos, notas,
  KB ni la SQLite completa.
- **Pruebas:** `vaultCore.test.ts` (7, incluida la nueva de límites KDF) y
  `credentialVaultService.test.ts` (2) en verde (ver §9).

## 6. Auditoría de privacidad y seguridad

### 6.1 Consentimiento de catálogos remotos (N-01)

- Preferencia `app.privacy.remote_catalogs.enabled` con default `false` (verificado en
  `preferenceSchemas.ts` tras la corrección F-01 y en las definiciones fuente).
- `RemoteCatalogConsentGate` lista los destinos
  (`skills.cherryin.ai`, `skills.sh`, `api.claude-plugins.dev`, `clawhub.ai`, `github.com`,
  `raw.githubusercontent.com`, `avatars.githubusercontent.com`, `www.modelscope.cn`,
  `dashscope.aliyuncs.com`, URLs de suscripción del usuario), explica la nota offline y solo
  habilita la preferencia tras acción explícita.
- `MarketplacePage`: sin consentimiento muestra el gate; con consentimiento pero sin clic en
  “Cargar” **no monta el fetch remoto** (`remoteLoadActive = remoteCatalogsEnabled &&
  remoteLoadRequested`); la barra de suscripciones y filtros de categorías remotas solo aparecen
  con consentimiento; `useMarketplace` usa caché persistida local si no se pidió carga remota y
  carga una sola página CherryIN (eliminado el bucle de 14 páginas).
- Guard en main (`ipc/handlers/skill.ts`): `skill.marketplace.list|detail|install` y
  `skill.subscription.add|refresh|detail|install` lanzan `SKILL_REMOTE_CATALOG_CONSENT_REQUIRED`
  si la preferencia está desactivada.
- Pruebas de consentimiento (renderer y handlers) en verde (ver §9).

### 6.2 Hallazgo F-01 — regresión del default de anuncios oficiales (corregido)

- El commit `d357f507db` regeneró `src/shared/data/preference/preferenceSchemas.ts` desde
  `scripts/data-classify/data/target-key-definitions.json` para agregar
  `app.privacy.remote_catalogs.enabled`. Esa definición conservaba
  `defaultValue: true` para `app.notification.center.official.enabled`; el parche de v0.1.2
  (`3cf9134f2b`) solo había editado el archivo generado y su prueba, dejando la fuente desalineada.
- Consecuencia: `DefaultPreferences.default['app.notification.center.official.enabled']` volvió a
  ser `true`, rompiendo `cherryCloudIsolation.test.ts` y `preferenceSchemas.test.ts`, y
  contradiciendo el control documentado (`false` por defecto). En perfiles nuevos, el seeder
  `ChatsyOfficialAnnouncementDisableSeeder` corre después de `PreferenceSeeder` y corrige el valor
  sembrado a `false` (mitigación de runtime), pero el contrato de código quedaba roto y
  `OfficialAnnouncementService` consulta `https://api.cherry-ai.com/api/announcements` si la
  preferencia se activa.
- **Corrección M009:** `defaultValue: false` en `target-key-definitions.json` (fuente de verdad) y
  regeneración con `node scripts/data-classify/scripts/generate-preferences.js` (diff mínimo:
  timestamp del generador y el default corregido). Pruebas de aislamiento y del esquema de
  preferencias en verde; un futuro regenerado ya no reintroducirá el valor activo.

### 6.3 Telemetría, actualizaciones, descargas y diccionarios

- `src/shared/utils/constants.ts`: `CHATSY_APP_UPDATES_ENABLED = false`,
  `CHATSY_TELEMETRY_ENABLED = false`, `CHATSY_AUTO_RUNTIME_PROVISIONING_ENABLED = false`
  (re-verificado en esta auditoría; los controles de v0.1.0/v0.1.2 permanecen).
- `electron-builder.yml` sin secciones NSIS/portable, `publish` ya deshabilitado de v0.1.2,
  `after-pack.js` elimina `app-update.yml`; el ZIP no lo contiene.
- **Spellcheck/NEL (N-04):** `Application.ts` aplica la preferencia de spellcheck a
  `session.defaultSession` antes de `Phase.WhenReady`; `MainWindowService.onInit` llama
  `setupSpellCheck()` antes de crear particiones; ventanas gestionadas/auxiliares y webviews
  (`nativeWindow`, `windowRegistry`, `webviewHost`, `WebviewService`, `PowerService`,
  `legacyUpgradeWindow`, `userDataRelocation/window`, `MainWindowService`) fijan
  `spellcheck:false`. Mientras está desactivado, el descargador de diccionarios apunta a
  `http://127.0.0.1:9/`; `chromiumFlags.ts` agrega `disable-features=NetworkErrorLogging`
  conservando `GlobalShortcutsPortal` en Linux Wayland por composición de features.
- Los catálogos remotos, extensiones y proveedores siguen siendo la única vía de red opcional;
  las métricas en vivo de EXTRA (NetLog) solo registran el intento loopback de diccionario.

### 6.4 IPC, preload, permisos y validación de entradas

- Nuevo contrato `credential_vault.*` con `zod` estricto (`strictObject`), contraseñas
  `min(8).max(1024)` en inicializar/cambiar, `unlock`/`restore_backup` con `min(1).max(1024)`,
  `fileName` `min(1).max(200)`. Las salidas no exponen secretos (solo estados y conteos).
- **F-07 (corregido):** `src/main/ipc/handlers/app.ts` importaba
  `isPortableDeployment` de `@main/core/paths/constants`. Ese módulo ejecuta efectos secundarios de
  Electron al cargar (`app.isPackaged`, `app.getPath`, `app.setAppLogsPath`), lo que rompía la carga
  de `ipc/handlers/__tests__/app.test.ts` cuyo mock de Electron no define `getPath`. La suite
  completa no cargaba (12 pruebas no ejecutadas). Se corrigió consultando el registro de rutas que
  el handler ya usa: `isPortable: Boolean(application.getPath('app.portable.root'))`, equivalente a
  `isPortableDeployment()` (`''` en no portable, raíz en portable). La prueba queda en verde sin
  modificarla.
- Validación de rutas: `CHATSY_PORTABLE_ROOT` absoluto no-raíz con marcador; backup `fileName`
  sin traversal; `decodePreferenceValue` falla cerrado devolviendo el default cuando no puede
  descifrar; `decodeProviderApiKeys` lanza error de vault si hace falta la DEK (salvo lectura
  explícita de metadatos para listados).
- Seguridad de ventanas/webviews: sin relajaciones nuevas; `webviewTag=false` y `sandbox=true`
  siguen aplicando en las políticas existentes; los únicos cambios son `spellcheck:false` y el
  descargador loopback.

### 6.5 Persistencia de configuraciones de privacidad y fallbacks

- `app.privacy.remote_catalogs.enabled` persiste en SQLite y se notifica a renderers por el canal
  existente (`usePreference`).
- La preferencia de privacidad/herramientas y el resto de defaults se siembran con
  `PreferenceSeeder`; el seeder de anuncios oficiales corrige perfiles heredados y nuevos.
- No se introdujeron fallbacks silenciosos hacia proveedores externos, telemetría o red: las
  operaciones con secretos bloqueados fallan con error tipado y las lecturas sensibles devuelven
  valores vacíos/default explícitos.

## 7. Auditoría de empaquetado, branding y licencias

- `electron-builder.yml`: target Windows `dir` (sin NSIS/SFX), `extraResources` conserva
  `sqlite-vec`; `after-pack.js` exige y conserva `LICENSE.electron.txt` y
  `LICENSES.chromium.html` en Windows (falla si faltan o están vacíos); las exclusiones de
  licencias de `node_modules` se retiraron (solo `README.md`/`CHANGELOG.md`).
- `scripts/chatsy/build-portable-zip.mjs`: verifica archivos obligatorios y ausencia de
  `chatsy-data`, `resources/app-update.yml`, `resources/cherry-studio`,
  `resources/release-history.json`; agrega marcador, `LEEME.txt`, `README-PORTABLE.txt`, `LICENSE`,
  `THIRD_PARTY_NOTICES.md` y 6 documentos; genera `SHA256SUMS.txt` interno; crea el ZIP y los
  checksums externos SHA-256/SHA-512; ejecuta el check de artefactos con `--unpacked`.
- `scripts/chatsy/check-chatsy-artifacts.mjs`: valida versión dinámica (`package.json` 0.2.0),
  nombre/licencia del `package.json` interno, entradas de licencias/avisos en `app.asar` (432),
  ausencia de entradas prohibidas (`@cherryinternal`, `accounts-portal`, `resources/cherry-studio`,
  `release-history.json`), 14 marcadores prohibidos en textos y en `CHATSY STUDIO.exe`, ausencia de
  updater/recursos heredados, presencia de archivos portables obligatorios, marcador correcto y
  todos los hashes de `SHA256SUMS.txt` (1,400 archivos). Escaneó 20,498 entradas y 4,555 textos.
- **F-03 (INFORMATIONAL):** `writeExternalChecksums` calcula SHA-512 con
  `fs.readFileSync(filePath)` sobre el ZIP completo (~450 MB en memoria en el proceso de empaquetado).
  No afecta al artefacto; recomendación para M010: usar streaming como en `sha256File`.
- **F-04 (INFORMATIONAL):** el script crea ZIP y checksums externos **antes** de ejecutar
  `check-chatsy-artifacts.mjs`; si el check fallara, los artefactos quedarían escritos en `dist/`
  pese al código de salida 1. Recomendación para M010: ejecutar la validación sobre el staging o
  limpiar los archivos generados en caso de fallo.
- Branding/identidad: `package.json` (`name: chatsy-studio`, `version: 0.2.0`,
  `license: AGPL-3.0-or-later`, autor/descripción CHATSY), release notes bilingües 0.2.0 y
  `release-history.json` actualizado; `CHATSY_VERSION` y `product-manifest.json` en 0.2.0.
- **Correspondencia código ↔ documentación ↔ artefacto:** verificada (mismo conjunto de archivos,
  mismo marcador, mismos hashes); la única discrepancia encontrada fue F-01 (default de
  anuncios oficiales), ya corregida en el árbol de código v0.2.1. El ZIP v0.2.0 publicado conserva
  el comportamiento anterior (mitigado en runtime por el seeder) y no se modificó.

## 8. Hallazgos y clasificación

### 8.1 Nuevos (encontrados por esta auditoría)

| ID | Severidad | Clasificación | Estado | Descripción y evidencia |
|---|---|---|---|---|
| F-01 | **HIGH** | Regresión nueva de `d357f507db` (privacidad) | **Corregido en M009** | Default de `app.notification.center.official.enabled` revertido a `true` al regenerar `preferenceSchemas.ts` desde `target-key-definitions.json`. Evidencia: `git show d357f507db -- src/shared/data/preference/preferenceSchemas.ts` (`- false / + true`), fallo reproducido de `cherryCloudIsolation.test.ts` (`expected true to be false`) y de `preferenceSchemas.test.ts` (`official: false`). Corrección: fuente `defaultValue:false` + regeneración; 12/12 pruebas en verde. |
| F-02 | LOW | Riesgo nuevo de validación (DoS local) | **Corregido en M009** | `isValidCredentialBackup` validaba `N/r/p` solo como enteros; un respaldo local manipulado con `N`/`r` enormes podía forzar memoria excesiva en scrypt al restaurar. Corrección: `isValidScryptParams` compartido con `isValidVaultFile` + prueba de respaldo con `N`/`r` fuera de rango (`VAULT_MALFORMED_FILE`). |
| F-07 | MEDIUM | Regresión nueva de `d357f507db` (pruebas/arquitectura) | **Corregido en M009** | El handler `ipc/handlers/app.ts` importaba `@main/core/paths/constants` (efectos secundarios de Electron al cargar módulo: `app.getPath`, `app.setAppLogsPath`), lo que impedía cargar `ipc/handlers/__tests__/app.test.ts` en vitest (`TypeError: app.getPath is not a function`). Corrección: `Boolean(application.getPath('app.portable.root'))` (equivalente semántico vía registro de rutas); suite 12/12 en verde. |
| F-03 | INFORMATIONAL | Observación de empaquetado | Abierto (M010) | `writeExternalChecksums` en `build-portable-zip.mjs` lee el ZIP completo en memoria para SHA-512 (~450 MB). Sin impacto en el artefacto; recomendación: streaming. |
| F-04 | INFORMATIONAL | Observación de empaquetado | Abierto (M010) | El script crea ZIP y checksums externos antes de ejecutar el check de artefactos; un fallo del check deja archivos en `dist/`. Recomendación: validar staging antes de escribir `dist/` o limpiar en fallo. |

### 8.2 Fallos ambientales de esta máquina (no funcionales)

| ID | Clasificación | Evidencia |
|---|---|---|
| F-05 | Ambiental | `bash` no existe en el PATH de Windows; `release-workflow.test.ts` falla 13 pruebas con `spawnSync bash ENOENT` (3 omitidas, 94 aprobadas de 110). No relacionado con cambios de M009 (mismo comportamiento documentado por EXTRA). |
| F-06 | Ambiental | `apiGateway/__tests__/server.test.ts` tiene 1 fallo de 13 pruebas: la prueba intenta enlazar `127.0.0.1:1001` esperando `EACCES` de puerto privilegiado y en este host recibe `EADDRINUSE`. Verificado con `Get-NetTCPConnection -LocalPort 1001`: puerto en `Listen` por PID 4 (servicio de Windows). Test y `ApiGateway` no fueron modificados por EXTRA ni por M009. |

### 8.3 Problemas previamente documentados (sin cambio nuevo)

- **A-06 residual:** conversaciones/adjuntos/notas/KB/SQLite completa sin cifrar; CORS del gateway;
  broadcast de deep links desconocidos; secretos de cliente en renderer de algunos OAuth; backups
  generales sin cifrar por defecto.
- **B-01/B-02:** límite de UI de idioma preferido y etiquetas fijas/escape de `<user_profile>`.
- **A-02:** firma Authenticode ausente (`NotSigned`).
- **C-01:** Linux x64 real (Ubuntu/ROG Ally X) no validado; N-03 corregido solo en código.
- **N-02:** Norton `IDP.HELU.PSD11` documentado; la ausencia de bloqueo solo aplica al entorno del
  propietario validado; sin garantía para otros equipos.
- **N-04:** intento residual de diccionario a loopback `127.0.0.1:9` sin contacto externo observado.
- **N-07:** revisión legal formal pendiente.
- **Vault:** sin auto-bloqueo por inactividad, DEK en memoria mientras desbloqueado, recuperación
  imposible sin contraseña ni respaldo.

### 8.4 Falsos positivos descartados

- Cambio de `app.get_info.isPortable`: la sustitución en v0.2.0 (`isPortableDeployment()` en lugar
  de `PORTABLE_EXECUTABLE_DIR` en env) es correcta; el problema era la importación del módulo
  (F-07), no la lógica.
- `unlock`/`restore_backup` aceptan contraseñas de 1 carácter en el esquema IPC: es intencional para
  poder devolver `VAULT_INVALID_PASSWORD` al usuario; la política de longitud mínima se aplica al
  crear/cambiar contraseña.
- Filtro `.json`/`_oauth.json` redundante en `migrateMcpOAuthFiles`: sin efecto de seguridad; solo
  procesa archivos con estructuras reconocidas.
- El comentario de cabecera de `preferenceSchemas.ts` menciona `classification.json`; el generador
  real combina `classification.json` + `target-key-definitions.json` (y este último tiene
  prioridad). No es un defecto funcional, pero explica el origen de F-01.

## 9. Pruebas, checks y regresión ejecutados en M009 (2026-12-20)

Entorno: Windows 11 Pro x64; Node `v26.15.0` y pnpm `12.6.0` (instalación fnm), git
`2.56.1.windows.2`. Los resultados por lote se registran sin sumar suites superpuestas.

### 9.1 Pruebas

| Lote | Comando (resumen) | Archivos | Pruebas | Resultado |
|---|---|---|---|---|
| Suite focalizada HOTFIX-001 | `vitest run --project main` con los 6 archivos del hotfix | 6 | 801 | **801 passed**; 17.85 s; exit 0 |
| Aislamiento + default de preferencias (tras F-01) | `vitest run cherryCloudIsolation.test.ts preferenceSchemas.test.ts` | 2 | 12 | **12 passed** (9 + 3); exit 0 |
| Lote amplio main (vault, portabilidad, ventanas, webviews, relocation, migración, gateway, proveedores, preferencias, seeding, consentimiento, `app.test.ts`) | `vitest run --project main` con 36 archivos | 36 | 804 (+12 de `app.test.ts` que no cargó en la corrida inicial) | 34 archivos verdes; **803/804 passed y 1 fallo ambiental** (F-06, `server.test.ts` puerto 1001). Tras la corrección F-07, `app.test.ts` **12/12 passed**. Total efectivo del lote: **815/816 passed**, 1 fallo ambiental. |
| Vault tras F-02 | `vitest run --project main vaultCore.test.ts credentialVaultService.test.ts` | 2 | 9 | **9 passed** (7 + 2, incluida la prueba nueva de límites KDF); exit 0 |
| Renderer (consentimiento/ajustes) | `vitest run --project renderer` con 9 archivos (Marketplace*, useMarketplace, SkillMarketplaceDialog, ExtensionsSourcesPage, HelpMenu, AboutSettings, GeneralSettings) | 9 | 106 | **106 passed**; 41.94 s; exit 0 |
| Scripts (empaquetado) | `vitest run --project scripts desktop-packaging.test.ts release-workflow.test.ts` | 2 | 116 | **100 passed, 3 skipped, 13 failed**; los 13 fallos son el bloqueo ambiental F-05 (`bash` ausente, `release-workflow`); `desktop-packaging.test.ts` **6/6 verde** |

### 9.2 Verificaciones estáticas y de compilación

| Verificación | Comando | Resultado |
|---|---|---|
| Typecheck node | `pnpm typecheck:node` | **exit 0** |
| Typecheck web | `pnpm typecheck:web` | **exit 0** |
| Lint | `pnpm exec oxlint --deny-warnings` | **exit 0**; 0 advertencias, 0 errores; 11,530 archivos, 226 reglas, 101 s (aviso informativo de `@shadcn/lint` ya conocido) |
| Formato | `pnpm exec oxfmt --check` | **exit 0** final: 10,896 archivos; requirió formatear el nuevo `vaultCore.test.ts` |
| Espacios en blanco | `git diff --check` | **exit 0** |
| Build | `pnpm build` (agent-runtimes + typecheck de workspace + electron-vite main/preload/renderer + utility-process + pi-acp) | **exit 0** |
| i18n CHATSY | `pnpm chatsy:i18n:check` | **exit 0**; es-MX 7,821 claves renderer / 425 main completas y traducidas |
| Branding CHATSY | `pnpm chatsy:branding:check` | **exit 0**; 46 assets y 19 recursos verificados |
| Proveedores CHATSY | `pnpm chatsy:providers:check` | **exit 0** (presets y registro validados sin credenciales ni red) |
| Artefactos CHATSY | `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked` | **exit 0**; 20,498 entradas asar, 432 licencias, 4,555 textos, 1,400 hashes, 14 marcadores ausentes |

### 9.3 Pruebas no ejecutadas o no concluyentes

- Suite completa del repositorio y E2E de escritorio (`playwright`): no ejecutadas.
- Los tres arranques en vivo del ZIP no fueron re-ejecutados por NOVA (evidencia existente
  inspeccionada, ver §3.5).
- `release-workflow.test.ts`: 13 fallos ambientales por `bash` ausente (F-05); no se ocultaron ni
  se alteraron aserciones.
- `server.test.ts`: 1 fallo ambiental por puerto 1001 ocupado por PID 4 (F-06).
- Validación real de proveedores/Command Code: no ejecutada (sin credenciales).

## 10. Limitaciones de esta auditoría

- La revisión de código fue dirigida a los módulos de portabilidad, vault, privacidad,
  empaquetado y arranque; no es una auditoría de seguridad formal de toda la aplicación.
- La evidencia en vivo de EXTRA se verificó a nivel de reporte JSON y correlación con el código;
  no se re-ejecutaron los escenarios con CDP/NetLog/proxy trampa.
- No se validó en USB físico, segunda PC Windows, VM limpia ni Linux x64 real.
- La revisión legal de licencias (N-07) y la firma Authenticode (A-02) no son concluyentes con los
  medios de esta misión.
- No se utilizaron credenciales reales del propietario.

## 11. Pendientes preservados (sin cierre artificial)

- **A-02:** firma Authenticode de ejecutables/ZIP (artefactos `NotSigned`).
- **VM limpia / segunda PC Windows:** prueba no ejecutada.
- **USB físicos CHATSY PRIME y CHATSY LAB:** no simulados como prueba física.
- **C-01:** Linux x64 real en Ubuntu / ROG Ally X; N-03 corregido en código, sin ejecución Linux.
- **Validación real de proveedores con credenciales del propietario** (incluida Command Code
  GOAT): pendiente; procedimiento en `GOAT_LIVE_SMOKE_TEST.md`.
- **N-07:** revisión legal formal.
- **A-06, B-01 y B-02:** riesgos residuales documentados.
- **N-02/N-04:** observación local de Norton y loopback de diccionario; sin garantía para otros
  equipos.

## 12. Veredictos finales (MISIÓN 009)

| Dimensión | Veredicto |
|---|---|
| Auditoría de v0.2.0 ALWAYS PORTABLE | **APPROVED WITH CONDITIONS** |
| Integración HOTFIX-001 | **APPROVED WITH CONDITIONS** (condición: validación en vivo del propietario) |
| Seguridad y privacidad | **APPROVED WITH CONDITIONS** (F-01/F-02 corregidos; residuales documentados) |
| Regresión funcional | **APPROVED WITH CONDITIONS** (fallos ambientales F-05/F-06 documentados; sin regresiones abiertas en el alcance probado) |
| Validación real de Command Code | **PENDING VALIDATION** — LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED |
| Uso interno Windows x64 | **APPROVED WITH CONDITIONS** (v0.2.1 a empaquetar por EXTRA en M010) |
| Preparación para empaquetado por EXTRA | **APPROVED** (aplicar F-03/F-04, bump 0.2.1, regenerar ZIP/checksums y revalidar) |
| Distribución pública | **PENDING VALIDATION** (A-02, N-07, C-01 y validación en vivo pendientes) |

Las correcciones de auditoría (F-01, F-02, F-07) y el HOTFIX-001 quedaron consolidados en el
commit local `72a8a6772af3745ceeb4d379917fa8c8133a4435` de la rama `chatsy-development`; el
detalle de integración, archivos y recomendaciones para MISIÓN 010 está en
`INTEGRATION_V021_NOVA.md`. El procedimiento de validación en vivo para el propietario está en
`GOAT_LIVE_SMOKE_TEST.md`.




