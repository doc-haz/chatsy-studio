# CHATSY STUDIO v0.2.3 «ALWAYS PORTABLE» — Informe de release, pruebas y bloqueadores

- **Fecha:** 2026-12-20.
- **Rama:** `chatsy-development`. Base v0.2.2: `c56b5f6bf95847653ad61431bbba9b88b3d5f35c`.
  Los commits documentales/CI concurrentes de NOVA ya integrados en la rama (último observado
  `413c84bd29`) permanecen como commits separados y **no forman parte de este commit de EXTRA**.
- **Versión:** `0.2.3` en `package.json`, `CHATSY_VERSION`, `product-manifest.json`, notas bilingües
  `electron-builder.yml` / `resources/cherry-studio/release-history.json` y documentación portable.
- **Misión:** 014-A — consolidación selectiva de mejoras upstream de seguridad y fiabilidad
  (auditoría fuente `C:\Azuara\CHATSY_AUDITS\DIESEL_UPSTREAM_AUDIT_001.md`, `CherryHQ/cherry-studio`
  `main` al corte `627e0aa00f391341f9a0c273075c18f36e9691e7`).
- **Entorno de build/validación:** Windows 11 Pro x64 (10.0.26300), Node `v26.15.1`, pnpm `12.6.0`,
  git `2.56.1`, Electron empaquetado `45.2.2` (sin cambio).
- **Alcance:** candidato interno para auditoría independiente de DIESEL y aceptación del propietario;
  **sin push, sin release público y sin modificar artefactos históricos**.

## 1. Resumen ejecutivo

v0.2.3 incorpora de forma selectiva **17 commits upstream en 12 unidades** (9 `ADOPT`, 8 `ADAPT`,
0 nuevas dependencias de runtime salvo el patch de herramientas `cross-spawn 7.1.2`) más el commit
test-only `fac69afab5` necesario para la suite U-03. No se actualizó la versión upstream de
referencia (`CHATSY_UPSTREAM_VERSION=2.2.8`), no se hizo merge de v2.2.9 y no se incorporó el
cambio político de la bandera de Taiwán del selector de emojis (PR #29070, REJECT).

La consolidación cubre: Node 26.15.1 para CVE-2026-143945 (herramientas build/CI, no runtime
empaquetado), enmascarado de tokens en logs, privacidad/integridad del replay de media de
herramientas, cuarentena del staging de restauración, retención de respaldos por timestamp del
nombre, escritura atómica con modo POSIX/symlink, fallback saneado de modelos locales, validación
estricta de hosts API, merge exacto de modelos con namespace, omisión de `tool_choice` huérfano,
aborto de tareas MCP al cerrar y `cross-spawn 7.1.2`.

La matriz completa de decisión, desviaciones, adaptaciones CHATSY y verificación independiente está
en `docs/chatsy/UPSTREAM_ADOPTION_MATRIX.md`.

## 2. Cambios incorporados

### 2.1 Unidades adoptadas y adaptadas

| Unidad | Decisión | Cambio consolidado |
|---|---|---|
| U-01 | ADOPT | Node.js `26.15.1` en `.node-version`, `.nvmrc` y `engines.node >=26.15.1 <27` para CVE-2026-143945; Electron 45.2.2 sin cambios. |
| U-02 | ADAPT | `redaction.ts` + `LoggerService` enmascaran tokens Google/JWT/Bearer/Basic/`key=value`/PEM en mensajes, strings anidados, errores y stacks; se conserva `isSensitiveKey` de CHATSY con exención numérica de contadores de tokens. |
| U-03a | ADOPT | Hidratación y normalización de media de herramientas no vinculadas para modelos de visión. |
| U-03b | ADOPT | Presupuesto de media multi-paso: solo resultados posteriores al último assistant quedan protegidos; `outboundMediaBudget.ts`/`durableMediaExtension.ts`. |
| U-03c | ADAPT | Conserva `structuredContent` y campos de negocio; requiere el soporte test-only `fac69afab5`; no se aplicó el retry no encolado `af7c7b0fba`. |
| U-03d | ADAPT | Aviso textual de media ilegible **sin ruta local absoluta ni `fileEntryId`**; solo basename/MIME (adaptación de privacidad CHATSY). |
| U-03e | ADAPT | Elimina el envelope interno (`image_ref`, `fileEntryId`, `_meta`, `metadata`, `isError`) en replays solo texto y conserva trazabilidad por `toolCallId`. |
| U-04 | ADAPT | `quarantineCorruptJournal()` renombra journal y staging a `*.corrupt-<epoch>` con `renameDurable` en vez de borrar la única copia de la base viva; `dataReset.shouldWipe()` limpia solo `restore-staging.corrupt-<dígitos>`; mensajes de marca CHATSY preservados. |
| U-05 | ADAPT | Retención de backups por timestamp del nombre (14→17 dígitos), desempate por `mtime`/nombre; `lstat` excluye symlinks y tolera entradas ilegibles; pruebas de symlink omitidas en Windows. |
| U-06a | ADOPT | `fs.ts` preserva el modo POSIX (`mode & 0o777`) del destino existente si no hay `mode` explícito; Windows sin cambio de herencia. |
| U-06b | ADAPT | `resolveWriteTarget()` sigue el symlink final (incluidas cadenas colgantes, límite 40 saltos) y actualiza el archivo enlazado sin reemplazar el enlace; streams/copias entre dispositivos fuera de alcance. |
| U-07 | ADOPT | Fallback de descarga de modelos locales con `LocalModelDownloadError`, diagnóstico saneado por intento (`origin+pathname`, sin query/fragmento/ruta), `errorDetail` Zod opcional y mirror sticky. |
| U-08 | ADOPT | Validación cruda de autoridad `http(s)://` en renderer contra prefijos malformados, espacios, controles y backslashes. |
| U-09 | ADOPT | Merge exacto de IDs de modelos con namespace (`normalizeModelId`, `seenFull`/`seenBare`). |
| U-10 | ADOPT | Omite `tool_choice` personalizado huérfano cuando el body no envía tools/functions y el SDK no añadió uno. |
| U-11 | ADOPT | Propaga signal compuesto a `getTask`/`updateTask`/`cancelTask` y usa `AbortSignal.any` en polling MCP; `close()` no cancela remotamente tareas de usuario. |
| U-12 | ADAPT | `cross-spawn 7.1.2` solo en pin directo, override de workspace y lockfile propios; `pnpm why cross-spawn` devuelve únicamente `7.1.2`. |
| S1 | TEST-ONLY | `fac69afab5` aporta imports y cobertura para `toolMediaStore.test.ts` de la serie U-03; sin código productivo. |

### 2.2 Preservación de identidad, portabilidad y alcance

- Se preservaron `ALWAYS PORTABLE`, `chatsy-data/`, `appId=com.chatsy.studio`, protocolo
  `chatsy://`, marca/identidad visual, localizaciones es-MX/es-ES, vault y valores de privacidad
  por defecto. Sin migración de SQLite, cambio de vault, merge de `main` ni actualización de
  `CHATSY_UPSTREAM_VERSION` (`2.2.8`).
- Se conservaron mensajes de marca CHATSY en `dataReset.ts`/`LegacyBackupManager.ts`, avisos
  legales y atribuciones AGPL. Se excluyeron cambios políticos (bandera de Taiwán PR #29070),
  metadatos de release Cherry, Electron 45.8.2, refactors y funcionalidades ajenas.

## 3. Artefacto final y verificación de integridad

- `dist/CHATSY-STUDIO-0.2.3-win-x64-portable.zip` — **449,387,211 bytes**.
  - SHA-256: `f1de6b22727035af3e1b3e437ec32f12fd2d8e929f8efc92778f7fb53eea8ffc`
  - SHA-512: `c4c84812762d037285d0f8c9af274ade18dbd776269cee74b5a4b7ecbaa080bb8425592e8f2109dddab55b963fa8771600354a55f5afc3aeea453b150e811023`
- `dist/SHA256SUMS-0.2.3.txt` y `dist/SHA512SUMS-0.2.3.txt` generados por
  `scripts/chatsy/build-portable-zip.mjs`; hashes recalculados de forma independiente con
  `Get-FileHash` (SHA-256 y SHA-512) y coincidentes
  (`Get-FileHash SHA-256/SHA-512: MATCH_SHA256=true, MATCH_SHA512=true`).
- ZIP extraído limpiamente con 7-Zip: **1,401 archivos, 301 carpetas, 1,115,402,210 bytes**
  descomprimidos; `SHA256SUMS.txt` interno cubre **1,400 archivos**; `chatsy-portable.json`,
  `LEEME.txt`, `README-PORTABLE.txt`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `LICENSE.electron.txt`,
  `LICENSES.chromium.html`, `docs/` y `SHA256SUMS.txt` presentes; sin `chatsy-data` preexistente
  ni `resources/app-update.yml`.
- `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`:
  **OK** — **20,498 entradas** en `app.asar`, **432 entradas de licencias/avisos**, **4,555
  archivos de texto**, **1,400 archivos verificados** contra `SHA256SUMS.txt` interno, **14
  marcadores prohibidos ausentes**; versión interna `0.2.3`, `name=chatsy-studio`,
  `license=AGPL-3.0-or-later`.
- Inspección independiente de `app.asar` y recursos: `package.json` interno con
  `name=chatsy-studio`, `version=0.2.3`, `productName=CHATSY STUDIO` y
  `license=AGPL-3.0-or-later`; 20,498 entradas y 279 archivos JS en `out/main`; presentes
  `https://api.siliconflow.com`, `silicon-cn`, `X-OpenRouter-Title`,
  `github.com/doc-haz/chatsy-studio`, `supported_parameters`, `input_modalities`,
  `output_modalities` y `text-to-image`; ausente la URL exacta `https://cherry-ai.com` en
  `out/main`; `resources/provider-registry` incluye `silicon-cn` y el host global `.com` en
  `providers.json`/`provider-models.json`.
- **Históricos verificados sin cambios:** `dist/SHA256SUMS.txt` (`23711690…`), v0.1.2 (`setup`
  `e75a910c…`, `portable` `ddcbd9e3…`, `blockmap` `46798050…`, `latest.yml` `374b2309…`,
  `win-unpacked/app.asar` `d156017e…`), v0.2.0 (ZIP `da48dfc4…`, `SHA256SUMS-0.2.0.txt`
  `6573e55a…`, `SHA512SUMS-0.2.0.txt` `80e36a6d…`), v0.2.1 (ZIP `20c73186…`,
  `SHA256SUMS-0.2.1.txt` `16238d8d…`, `SHA512SUMS-0.2.1.txt` `81ef96b6…`) y v0.2.2 (ZIP
  `dd16b8b1…`, `38f3dcb4…`; checksums `SHA256SUMS-0.2.2.txt` y `SHA512SUMS-0.2.2.txt`
  revalidados contra el ZIP: `MATCH_SHA256=true, MATCH_SHA512=true`).

## 4. Validaciones, pruebas e interrupciones

### 4.1 Build, tipos, checks y metadatos

- `pnpm typecheck:node`: exit 0; `pnpm typecheck:web`: exit 0; `pnpm chatsy:portable:build`:
  **exit 0** (build completo + empaquetado + `check-chatsy-artifacts` + ZIP/checksums) con Node
  `v26.15.1` y pnpm `12.6.0`.
- `pnpm build:builtin-knowledge:check` **OK**; `pnpm chatsy:i18n:check` **OK** (es-MX/es-ES: 7,822
  claves renderer y 425 main, UTF-8 estricto e integridad Unicode); `pnpm chatsy:branding:check`
  **OK** (46 assets / 19 recursos); `pnpm chatsy:providers:check` **OK** (71 proveedores / 44
  OpenAI-compatible).
- Metadatos de release: primera entrada del historial `0.2.3`; notas bilingües de
  `electron-builder.yml` y `release-history.json` idénticas byte a byte
  (`exactNotesMatch=true`, 41 entradas); `package.json` `version=0.2.3`,
  `engines.node >=26.15.1 <27`, `cross-spawn=7.1.2`.
- Formato/lint y whitespace: resultados registrados en la sección 4.5.

### 4.2 Pruebas automatizadas

- **Main dirigido (cambios de la misión; 19 archivos):** **931 passed, 17 skipped**, 2 fallos
  preexistentes ajenos en `AiService.test.ts` (CherryIN image-compression `image/webp` vs
  `image/png`; mensaje localizado en español vs inglés para imagen Google vacía; ya documentados
  en M010 y no ocultados ni tocados fuera de U-09).
- **Main ampliado (74 archivos de logger, messages, MCP connections, localModel
  acquisition/installation, aiSdk retry, restore, file y servicios de reset/backup):**
  **1,128 passed, 20 skipped, 0 fallidos**.
- **Renderer dirigido (3 archivos):** **116 passed**; rerun final de
  `LocalModelsSection.test.tsx` + `useProviderEndpointActions.test.tsx`: **43 passed**.
- **Renderer utils ampliado (`--maxWorkers=2`, 68 archivos):** **1,451 passed**. Un primer
  intento sin límite de workers se interrumpió con código nativo `0xC0000005` antes de producir
  resultados; el reintento limitado pasó completo.
- **Shared completo:** 163 archivos, **2,958 passed, 2 skipped**; rerun final de
  `redaction.test.ts`: **53 passed**.
- **Scripts dirigidos (`desktop-packaging`, `chatsy-i18n-integrity`, manifiesto de conocimiento):**
  3 archivos, **19 passed**.
- **Cobertura específica de las unidades:** U-02 `redaction.test.ts` 53 y `LoggerService.test.ts`
  16; U-03 5 archivos **79 passed**; U-04 3 archivos **99 passed / 3 skipped**; U-05 2 archivos
  **87 passed / 2 skipped**; U-06 2 archivos **85 passed / 12 skipped**; U-07 main 36 / renderer
  13; U-08 renderer 103; U-09 7 tests nuevos/de merge; U-10 main 368; U-11 11. Los RC/omisiones
 Windows de symlink se documentan en §6 y requieren Linux real (C-01).

### 4.3 Interrupciones, restauración, respaldo, privacidad y atomicidad

- **Crash/restart de restauración:** `restorePromotion.test.ts` simula crash pre-commit
  (`live-aside`, restaura la base vieja y elimina aditivos), crash post-commit (`work-promoted`,
  reanuda y completa), revert interrumpido (termina la reversión en vez de avanzar), fallo de
  marker write (no es crash) y cuarentena de journal/staging corrupto; `dataReset.paths.test.ts`
  verifica el barrido acotado de `restore-staging.corrupt-<dígitos>` sin tocar otros nombres.
- **Atomicidad y permisos:** `fs.test.ts` + `fs.atomic-write-symlink.test.ts` cubren
  `prepareAtomicWrite`/commit/abort, `atomicWriteIfUnchanged`, herencia de modo POSIX, límite de
  40 saltos, `ELOOP`, cadenas colgantes y escritura en el archivo enlazado sin reemplazar el
  enlace. En Windows las pruebas POSIX/symlink se omiten por privilegios; Windows no cambia la
  herencia de modo.
- **Retención de backups:** `LegacyBackupManager.retention.test.ts` cubre orden por timestamp del
  nombre frente a `mtime`, empates, formatos de 14/17 dígitos, nombres ajenos, entrada desaparecida
  y symlinks (omitidos en Windows). `AutoBackupService.test.ts` y `LegacyBackupManager.test.ts`
  pasan en el lote ampliado.
- **Privacidad de logs:** `LoggerService.test.ts` + `redaction.test.ts` cubren tokens Google/JWT,
  `maskSecretTokens`, strings anidados, stacks/errores, PEM y la exención de contadores numéricos
  conservando `apiKey`/`authorization` sensibles redactados; no es DLP completo.
- **Replay de media:** la prueba CHATSY `toolMediaStore.test.ts` exige que el aviso de media
  ilegible no contenga `missingSourcePath` ni `Original path` en texto ni en el request
  serializado; `messageCapabilities.test.ts`/`outboundMediaBudget.test.ts` cubren
  `structuredContent`, campos de negocio, envelope solo en replays transformados y presupuesto
  multi-paso.
- **Proveedores/MCP:** `downloadEngine.test.ts`/`BundleInstaller.test.ts` cubren diagnóstico
  saneado e intentos de fallback; `api.test.ts`/`useProviderEndpointActions.test.tsx` validación
  de hosts; `buildAgentParams.test.ts`/`customParamsFetch.test.ts` `tool_choice` huérfano; y
  `ClientMcpConnection.tasks.test.ts` aborto/polling.

### 4.4 Validación portable real (Windows x64, perfil aislado)

- **Script y evidencia:** `portable-tools/validate-portable-023.mjs` — **PASS, 106/106
  aserciones, 0 fallos**. Evidencia:
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-023\evidence\`
  (`validation-report.json`, `netlog-*.json`, `fresh-welcome.png`, `fresh-main.png`,
  `source-021-chat.png`, `updated-chat.png`, `stdout-*.log`, `stderr-*.log`).
- **Tres arranques controlados**, cierres limpios código 0 (`forcedClose=false`; duraciones
  **67.0 s / 35.8 s / 27.0 s**; sin cierres forzados).
- **Arranque 1 — extracción limpia 0.2.3, perfil nuevo:** `version=0.2.3`, `isPackaged=true`,
  `isPortable=true`, `appDataPath`/`configPath`/`logsPath` bajo `chatsy-data/` de la extracción;
  vault `uninitialized`/`portable=true`; defaults `remote_catalogs=false`,
  `data_collection=false`, `auto_update=false`, `notification.center.official=false`,
  `spell_check=false`; bienvenida y onboarding en español; `GET /providers` offline HTTP 200;
  presets `silicon` global `.com` y `silicon-cn` regional presentes. Red: solo loopback
  `127.0.0.1:9` y `127.0.0.1`; 0 conexiones TCP externas, 0 peticiones al proxy, 0 errores de
  consola.
- **Arranque 2 — origen 0.2.2 con datos sembrados:** vault inicializado con contraseña maestra
  ficticia; proveedor local `chatsy-home` contra mock `127.0.0.1:18141/v1` con API key ficticia
  cifrada; modelo `chatsy-home::mock-unicode`; preferencia de modelo/exportación y preferencia
  sensible `data.backup.webdav.pass` cifrada; asistente importado «Asistente Importado 0.2.3»
  (prompt, descripción, emoji, modelo y grupo); MCP ficticio «MCP Portable Conservado» inactivo;
  base de conocimiento «Base Portable Conservada» con ítem de nota; Skill local
  `portable-skill-023`; nota de usuario `nota-portable-023.md` y archivos de usuario con
  Unicode/acentos. Conversación real por UI con texto exacto (acentos, `¿?`, `¡!`, emoji/CJK),
  streaming SSE fragmentado, menú contextual español y exportación Markdown; vault bloqueado
  antes de cerrar. Red: solo loopback (`127.0.0.1:9`, `127.0.0.1`, `127.0.0.1:18141`); 0
  externas/proxy/errores; manifiesto `chatsy-data`: 272 archivos.
- **Actualización 0.2.2 → 0.2.3:** copia completa de `chatsy-data/` a una extracción limpia nueva
  0.2.3 con la app cerrada; carpeta origen eliminada antes de arrancar la actualizada (sin
  lecturas desde la ubicación antigua).
- **Arranque 3 — 0.2.3 actualizado con `chatsy-data` conservada:** `version=0.2.3`, rutas
  resueltas bajo la carpeta nueva; vault bloqueado con `vault.json` (`hasVaultFile=true`),
  contraseña incorrecta rechazada y misma contraseña maestra desbloquea; API key y preferencia
  sensible legibles tras desbloqueo y aún cifradas (`__chatsyVault`, sin texto claro) en SQLite;
  asistente/MCP/KB+ítem/Skill/nota y archivos persistentes vía DataApi; dos archivos de Skill con
  SHA-256 idéntico (`026e3a13…`); exportación Markdown/nota/archivos/vault con hashes idénticos;
  conversación previa visible con texto exacto sin U+FFFD y mensaje posterior por UI que elevó los
  mensajes de 2 a 4 conservando los originales. **Respaldo cifrado del vault:** exportado
  `chatsy-credentials-…chatsy-backup.json` (7,442 bytes, formato `chatsy-credential-backup` v1,
  sin secretos en claro); listado IPC; restauración con contraseña incorrecta rechazada y con
  contraseña correcta aplicada (providers 73, preferences 13, skipped 0), restaurando la
  preferencia sensible. **Privacidad de logs:** 2 archivos `.log` (109,261 bytes) sin API key,
  contraseña maestra, contraseña de respaldo ni preferencia sensible en claro.
- **Aislamiento:** 0 archivos en `.chatsy-studio`/`ChatsyStudio`/`CherryStudio` del perfil
  aislado y 0 escrituras inesperadas fuera de `chatsy-data/`; red solo loopback, 0 conexiones TCP
  externas, 0 peticiones al proxy y 0 errores de consola en los tres arranques.

### 4.5 Formato, lint y whitespace

- `oxfmt --check` dirigido sobre los 48 archivos soportados modificados/nuevos de la misión: **OK**
  ("All matched files use the correct format."); se corrigió previamente el formato de
  `LegacyBackupManager.retention.test.ts` con `oxfmt`.
- `oxlint --deny-warnings` dirigido sobre los 45 archivos TS/TSX modificados/nuevos: **exit 0,
  0 diagnósticos**. Incluye los tags explícitos `native-platform/explicit-tags` en las dos pruebas
  de symlink POSIX de `LegacyBackupManager.retention.test.ts`.
- `git diff --check` sobre todos los archivos de la misión: **exit 0**.

## 5. Actualización segura 0.2.2 → 0.2.3 conservando `chatsy-data`

Procedimiento validado en vivo (detalle en §4 y en `docs/chatsy/PORTABLE_UPDATE_GUIDE.md`,
`LEEME.txt`/`README-PORTABLE.txt` del ZIP):

1. Cierra CHATSY STUDIO por completo y confirma que no quedan procesos `CHATSY STUDIO.exe`.
2. Guarda una copia completa de la carpeta portable actual (o de `chatsy-data/`) como punto de
   rollback; si usas el vault, exporta además un respaldo cifrado fuera de la carpeta.
3. Verifica SHA-256/SHA-512 del ZIP nuevo contra `dist/SHA256SUMS-0.2.3.txt` y
   `dist/SHA512SUMS-0.2.3.txt`.
4. Extrae **todo** el ZIP nuevo en una carpeta nueva y vacía; no lo extraigas encima de la carpeta
   actual.
5. Con la app cerrada, copia tu carpeta `chatsy-data/` existente completa junto al nuevo
   `CHATSY STUDIO.exe` (alternativa: reemplaza en la carpeta actual solo los archivos de la
   aplicación conservando `chatsy-data/`). Nunca borres, muevas o edites `chatsy-data/` con la app
   abierta.
6. Abre la nueva versión; las migraciones y el vault se resuelven automáticamente con la misma
   contraseña maestra. Comprueba conversaciones, asistentes importados, credenciales/vault, Skills,
   MCP, bases de conocimiento, ajustes y archivos de usuario.
7. Si algo falla, cierra y restaura la copia completa previa. Tras migrar la base SQLite no hay
   downgrade soportado. No hay autoactualización ni instalador.

## 6. Bloqueadores y limitaciones preservadas

- **Validación real de proveedores con credenciales del propietario:**
  `LIVE PROVIDER VALIDATION PENDING - OWNER ACTION REQUIRED` (OpenRouter identidad/favicon,
  generación real de imágenes SiliconFlow, Command Code GOAT, OpenCode Go, CHATSY HOME y otros).
  HOTFIX-001 sigue equivalente a upstream y no requiere nueva implementación; falta la prueba real
  autorizada del propietario.
- **Node 26.15.1:** requerido para desarrollo/CI/build por `engines.node >=26.15.1 <27`; no se
  actualizó Electron 45.2.2 ni el runtime Node 24.22.2 embebido.
- **Linux real (C-01):** pendiente. Las pruebas de symlink POSIX de U-05/U-06 se omiten en Windows
  (requieren privilegios/desarrollo); la lógica POSIX y la herencia de modo están cubiertas por
  pruebas unitarias y requieren validación en Ubuntu/ROG Ally X.
- **Privacidad:** el enmascarado de logs no es DLP completo; secretos sin formato reconocido y el
  texto libre de usuario pueden persistir en logs. El aviso de media ilegible ya no envía rutas
  locales ni `fileEntryId`, solo basename/MIME.
- **Cuarentenas de restauración:** `restore-staging.corrupt-<epoch>` puede acumular datos sensibles
  hasta Reset App Data; no se borra automáticamente.
- **Seguridad y distribución:** A-02 Authenticode pendiente (`NotSigned`), USB físicos
  CHATSY PRIME/LAB, segunda PC/VM limpia, Norton en entorno limpio, riesgos heredados
  A-06/B-01/B-02, N-07 revisión legal y F-05/F-06/fallos ambientales de watcher/symlinks/timeout
  de lotes UI.
- **Coordinación NOVA:** los commits documentales/CI de NOVA ya están en la rama como commits
  separados; este commit de EXTRA no los modifica ni los incluye. El checkout puede seguir
  recibiendo trabajo concurrente de NOVA, por lo que el commit de EXTRA se limita a la lista
  explícita de archivos de la misión.

## 7. Veredicto final

**PASS INTERNO — apto para auditoría independiente de DIESEL y aceptación del propietario; no es
un release público.** Las 12 unidades/17 commits de la cola fueron verificados e integrados con
adaptaciones documentadas, el build y empaquetado v0.2.3 completaron con exit 0, el artefacto tiene
hashes verificados y ZIP limpio de 1,401 archivos, las pruebas dirigidas/ampliadas no muestran
regresiones de la misión (salvo los 2 fallos preexistentes ajenos de `AiService.test.ts` y las
omisiones Windows de symlink) y la actualización real 0.2.2 → 0.2.3 preservó `chatsy-data` con
106/106 aserciones en verde. Queda pendiente la acción del propietario para credenciales reales,
Linux real, firma Authenticode, dispositivos/PC/VM y revisión legal.
