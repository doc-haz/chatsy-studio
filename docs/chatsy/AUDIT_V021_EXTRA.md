# CHATSY STUDIO v0.2.1 «ALWAYS PORTABLE» — Auditoría final de integración y release candidate (EXTRA, MISIÓN 010)

- **Fecha:** 2026-12-20.
- **Agente:** EXTRA — Senior Release Engineer, Independent QA & Security Auditor.
- **Rama:** `chatsy-development`.
- **Base de la misión:** `9a3021e5d7` (`docs(chatsy): record MISSION 009 integration commit and final verdicts`).
- **Alcance:** auditoría independiente de la integración NOVA (MISIÓN 009), verificación de
  HOTFIX-001 y correcciones F-01/F-02/F-07, resolución de F-03/F-04, corrección UNICODE-001,
  bump a `0.2.1`, empaquetado, validación real del ZIP y documentación de aceptación.
- **Restricciones respetadas:** sin push, sin release público, sin credenciales reales, sin
  desactivar Norton ni crear exclusiones, sin operaciones destructivas ni sobrescritura de
  artefactos históricos. No se inició CHATSY INSTANT BOOST ni se añadieron funcionalidades.

## 1. Estado inicial del repositorio (FASE A)

- Rama `chatsy-development`; árbol **limpio** (0 staged, 0 unstaged, 0 untracked).
- Commits verificados:
  - `d357f507db` — MISIÓN 008, v0.2.0 ALWAYS PORTABLE (141 archivos).
  - `72a8a6772a` — MISIÓN 009, integración HOTFIX-001 + F-01/F-02/F-07 + documentación (24 archivos).
  - `9a3021e5d7` — registro de hashes y veredictos M009 (3 archivos).
- Entorno: Windows 11 Pro x64 (10.0.26300), Node `v26.15.0`, pnpm `12.6.0`, git `2.56.1.windows.2`.
- Artefactos históricos comprobados antes de empezar:
  - v0.2.0 ZIP `da48dfc4172065af00bcc15e58e29b1c13d22c7bd662dd0edffa2a4671ca3461`
    (SHA-512 `4e869d8731178053f2f253bd6255d34fb91814ee6ed52f85f9f0872ed0b51b14eaacdd09516d3df5014a3b73c1670523e2e064f46001e1303d812e01db69de1d`),
    `SHA256SUMS-0.2.0.txt` `6573e55a…`, `SHA512SUMS-0.2.0.txt` `80e36a6d…`.
  - v0.1.2: setup `e75a910c…`, portable `ddcbd9e3…`, blockmap `46798050…`, `latest.yml` `374b2309…`.
  - `dist/win-unpacked/resources/app.asar` `d156017e9d8b538bb79758322671aaed2486983191f57346a0e1f4c12d8ef8b9`.
- No se detectaron cambios concurrentes ajenos ni archivos inesperados.

## 2. Auditoría independiente de la integración NOVA (FASE B)

### 2.1 F-01 — Privacidad de anuncios oficiales

- **Verificación:** `scripts/data-classify/data/target-key-definitions.json` define
  `app.notification.center.official.enabled` con `defaultValue: false`; el archivo generado
  `src/shared/data/preference/preferenceSchemas.ts` contiene `false` en `DefaultPreferences`.
- **Regeneración:** se ejecutó de nuevo `node scripts/data-classify/scripts/generate-preferences.js`;
  exit 0 y el único cambio en el archivo generado fue el timestamp de generación
  (`Generated at`), manteniendo `false`. La fuente de verdad ya no revierte el control.
- **Pruebas:** `cherryCloudIsolation.test.ts` y `preferenceSchemas.test.ts` en verde (incluidas
  en las corridas de 9/829 y shared 3/3).
- **Perfiles:** en el arranque en vivo con perfil nuevo del ZIP v0.2.1,
  `app.notification.center.official.enabled === false`; en el perfil migrado (con datos legacy)
  el valor por defecto y la migración se conservan sin activar anuncios. Ver `PORTABLE_VALIDATION.md`.
- **Veredicto F-01:** **corregido y verificado**.

### 2.2 F-02 / F-08 — Vault, scrypt y consumo de recursos

- NOVA unificó la validación de `vault.json` y respaldos en `isValidScryptParams`, con límites
  `N` potencia de 2 (16384–1048576), `r` 8–32, `p` 1–4, `keyLength=32`, y añadió la prueba de
  rechazo de respaldos manipulados.
- **Hallazgo adicional F-08 (LOW, corregido en M010):** esos límites aún permitían una
  combinación válida con `N=1048576`, `r=32` (~4 GiB de memoria scrypt) o `N=1048576`, `r=8`
  (~1 GiB), capaz de agotar recursos al restaurar un respaldo local manipulado. Se añadió un
  presupuesto de memoria `128 * N * r <= 64 MiB` (el vault y los respaldos legítimos usan
  ~32 MiB) y validación estricta de `salt` base64 con 16–64 bytes. `deriveKek` mantiene
  `maxmem` acorde al presupuesto; no se debilitó AES-256-GCM ni scrypt y los respaldos
  legítimos de v0.2.0/v0.2.1 siguen siendo compatibles.
- **Pruebas:** `vaultCore.test.ts` 7/7 en el lote de 9 archivos; casos añadidos:
  `N=1<<20,r=8`, `N=32768,r=32`, salt vacío y salt no base64 → `VAULT_MALFORMED_FILE`.
  Migración, lock/unlock, contraseña incorrecta, cambio de contraseña, respaldo y restauración
  verificados en vivo con el ZIP v0.2.1.
- **Veredicto F-02/F-08:** **corregidos y verificados** (sin auditoría criptográfica formal
  externa; riesgos de memoria en proceso mientras está desbloqueado ya documentados).

### 2.3 F-07 — IPC y efectos secundarios de `constants.ts`

- `src/main/ipc/handlers/app.ts` ya no importa `@main/core/paths/constants`; usa
  `Boolean(application.getPath('app.portable.root'))`, equivalencia semántica con
  `isPortableDeployment()` a través del registro de rutas.
- **Pruebas:** `app.test.ts` carga y pasa 12/12 dentro de la corrida de 9 archivos / 829 passed.
  En vivo, el handler devuelve `isPortable: true` y la ruta portable correcta.
- **Veredicto F-07:** **corregido y verificado**.

### 2.4 F-03 / F-04 — Pipeline de empaquetado

- NOVA los dejó como informativos para M010. Se corrigieron en
  `scripts/chatsy/build-portable-zip.mjs`:
  - `hashFile` en streaming (buffer de 1 MiB) reutilizado por SHA-256 y SHA-512; ya no se lee
    el ZIP completo en memoria para SHA-512.
  - El staging completo (incluido `SHA256SUMS.txt` interno) se valida con
    `check-chatsy-artifacts.mjs` **antes** de crear el ZIP o escribir checksums en `dist/`.
  - Si falla la creación del ZIP o los checksums, se eliminan solo las salidas parciales de la
    versión actual (`CHATSY-STUDIO-<version>…`, `SHA256SUMS-<version>.txt`,
    `SHA512SUMS-<version>.txt`), sin tocar históricos.
  - El pipeline ejecuta además `check-es-mx-i18n.mjs` antes de electron-builder para impedir
    empaquetar traducciones corruptas.
- **Prueba añadida:** `desktop-packaging.test.ts` verifica orden staging → check → ZIP y que
  `sha512File` usa `hashFile` en streaming. Suite de scripts i18n/empaquetado: 53/53.
- **Veredicto F-03/F-04:** **corregidos y verificados**.

### 2.5 HOTFIX-001 Command Code GOAT SESSION

Auditoría de código y pruebas (paridad funcional con upstream PR `#28652`, commit `8d6f351`):

- `src/main/ai/provider/conversationHeader.ts`: `buildConversationHeaders` solo transforma
  `CommandCode-Session-Id`; valores válidos ASCII imprimibles 1–256 se conservan (trim),
  inválidos se normalizan a `session-<sha256>` determinista, vacío genera UUID fresco.
  `x-opencode-session` y otros proveedores reciben el id original sin cambios.
- `provider/config.ts`: `buildCommandCodeConfig` se activa por preset `commandcode`
  (`id` o `presetProviderId`); detecta `CommandCode-Session-Id` explícito
  (case-insensitive, valor no vacío) y solo declara `conversationHeader` si falta. Cubre los
  endpoints `openai-compatible`, OpenAI/responses (`open-responses`) y Anthropic; un proveedor
  ajeno en el mismo host no recibe el encabezado.
- `buildAgentParams.ts`: construye y fusiona el encabezado con prioridad para los encabezados
  del llamador; al viajar en `options.headers` se conserva en streaming, reintentos y
  reparación de tool calls.
- `resolveCompressionModel.ts`: aplica el helper al middleware del modelo compresor.
- `AiStreamManager.streamPrompt` + `prepareGatewayMessage.ts`: propagan
  `conversationId`/`agentSessionId` para gateway HTTP y Pi Durable; external gateway sin
  agente conserva `streamId` (mismo alcance upstream, documentado).
- Persistencia y separación: los ids derivan de `topic.id` / `agent_session.id` persistidos en
  SQLite; la prueba `conversationHeader.test.ts` reabre SQLite y recalcula encabezados
  idénticos. `anthropicAgent.integration.test.ts` verifica dos sesiones distintas y valores
  estables en HTTP y Pi Durable, sin solicitudes duplicadas de chat (el stream se inicia una vez).
- **Pruebas:** 6 archivos del hotfix dentro de la corrida de 9 archivos: **829 passed**,
  35.18 s. Incluye streaming, cancelación/timeout previos del gateway, reintentos y reparación.
- **Riesgos residuales preservados:** (1) LIVE PROVIDER VALIDATION PENDING — OWNER ACTION
  REQUIRED (sin credenciales reales; el proveedor aplica `400 session_id_required` desde
  2026-12-23 00:00 UTC); (2) id vacío genera UUID fresco (igual que upstream); (3) gateway
  externo sin sesión de agente usa streamId por solicitud; (4) proveedor personalizado contra
  `api.commandcode.ai` sin preset no recibe encabezado automático (usar preset o encabezado
  explícito). No hay fallback silencioso a otro proveedor.
- **Compatibilidad:** sin dependencias nuevas, sin cambios en migraciones, vault, CHATSY HOME
  o layout portable; probado con el vault desbloqueado en vivo (clave ficticia cifrada).
- **Veredicto HOTFIX-001:** **APPROVED WITH CONDITIONS** (condición: prueba real del
  propietario con Command Code GOAT).

### 2.6 F-05 / F-06 y fallos ajenos observados

- **F-05 (bash/jq en Windows):** con `C:\Program Files\Git\bin` añadido solo al PATH del
  proceso de prueba, `release-workflow.test.ts` pasa de 13 fallos por `spawnSync bash ENOENT`
  a **105 passed, 3 skipped, 2 failed**; los 2 restantes fallan porque Git Bash no tiene `jq`
  (`/usr/bin/bash: line 10: jq: command not found`). No se instaló software global ni se
  alteraron pruebas; la limitación queda acotada a esas 2 pruebas.
- **F-06 (puerto 1001):** PID 4 de Windows mantiene `127.0.0.1:1001` en `Listen`;
  `server.test.ts` espera `EACCES` de puerto privilegiado y recibe `EADDRINUSE`. Lote gateway:
  279 passed + 1 fallo ambiental. No se detuvo el proceso del sistema ni se cambió configuración.
- **Otros fallos ajenos al alcance:** `cherryInternalEvents.test.ts > registers workspace.file_changed...`
  agota 6 s esperando un evento del watcher (reproducido dos veces; no se modificó
  `FileObservationService`/watcher en M010; el resto de pruebas nuevas del archivo pasan).
  `FileObservationService.test.ts` muestra 3 fallos `EPERM` al crear symlinks en Windows.
  `MarketplacePage.test.tsx` agotó su timeout propio de 60 s en la primera pasada bajo carga de
  lote y pasó 3/3 aislado (34.3 s). Se documentan sin ocultarlos; no son regresiones de los
  cambios de v0.2.1.

## 3. UNICODE-001 — hallazgo funcional de localización (Addendum M010)

### 3.1 Causa raíz reproducida

- En Windows PowerShell 5.1 el entorno tiene `$OutputEncoding = us-ascii` (página 20127):
  `$OutputEncoding.GetBytes('canción → niño')` produce `canci?n ? ni?o`. Al canalizar un
  script por stdin a `node -` (`$script | node -`), PowerShell transitaba el script por esa
  codificación y sustituía por `?` todo carácter no ASCII antes de que Node lo ejecutara.
- La evidencia en `git show d357f507db` confirma que M008 introdujo así las traducciones:
  34 cadenas `es-MX` con `?` (`cat?logos`, `contrase?a`, `Configuraci?n ? General`,
  `Almac?n`, `sesi?n`, `im?genes`, `?nicamente`, etc.), el separador `→` convertido en `?`
  en `extensions.remote_catalog.local_note` de los 19 locales, y las 46 claves nuevas de
  `es-ES` quedaron en inglés (con el resumen de privacidad sin actualizar).
- No se trata de un problema de fuentes ni de una corrupción general de UTF-8 en el runtime:
  el problema estaba en los archivos de traducción generados por esa vía.

### 3.2 Correcciones y prevención

- **Archivos de traducción:** se corrigieron las 34 cadenas `es-MX` (tildes, diéresis, ñ,
  signos `¿…?`, `→`) y las 47 claves `es-ES` (46 claves nuevas + resumen de privacidad)
  traducidas al español; se restauró `→` en `local_note` de los 19 locales; no se hicieron
  reemplazos globales de `?`.
- **Nueva prueba automatizada:** `scripts/chatsy/i18n-integrity.mjs` +
  `scripts/__tests__/chatsy-i18n-integrity.test.ts` (5 pruebas). Valida en todos los catálogos:
  decodificación UTF-8 estricta (`TextDecoder` fatal), U+FFFD, `?` dentro de palabras
  (`cat?logos`, `?nicamente`), mojibake en español, preguntas desbalanceadas en `es-MX`/`es-ES`
  y paridad de flechas `→` respecto a `en-US`. Se integra en `pnpm chatsy:i18n:check`
  (también comprueba que `es-ES` esté completo, sin vacíos/TODO/placeholders desalineados) y
  `scripts/chatsy/build-portable-zip.mjs` lo ejecuta antes de empaquetar.
- **Scripts de generación/edición:** `generate-preferences.js` ya escribía UTF-8 explícito; se
  añadió `'utf8'` explícito a escrituras de `sync-release-history.js` y
  `hotfix-release-notes.js`; los scripts nuevos usan UTF-8 estricto. Para futuras ediciones no
  usar tuberías PowerShell 5.1 con texto no ASCII hacia Node/Python; usar archivos UTF-8,
  `edit`/`write` o configurar `$OutputEncoding`/`[Console]::OutputEncoding` UTF-8.
- **Runtime Unicode (auditoría end-to-end):** se revisaron SSE (`sseKeepaliveFilter` usa
  `TextDecoder` con `stream:true`), API Gateway, terminal Ghostty (decodificación por bytes),
  `ShellIntegration` (`StringDecoder`), `processRunner` (`StringDecoder`), utilidades de
  archivo con detección de UTF-8/UTF-16/Windows-1252/CP850/CP437, IPC/JSON/SQLite. Se corrigió
  un decodificador por chunk en `TerminalService.processTerminalOutputForMatchers`
  (`Buffer.toString('utf8')` → `StringDecoder` por matcher/recurso, con flush al cerrar) que
  podía corromper caracteres multibyte partidos entre chunks de stdout/stderr/terminal.
- **Pruebas añadidas:** texto exacto de aceptación
  `El médico realizó una valoración clínica. La canción del niño tenía emoción. ¡Qué magnífico día! ¿Cómo estás? ÁÉÍÓÚ áéíóú Ññ Üü. 日本語 中文 한국어 🚀🧠`
  en: `sseKeepaliveFilter.test.ts` (SSE partido byte a byte), `proxyStream.stream.test.ts`
  (API Gateway), `GhosttyTerminalCore.test.ts` (terminal byte a byte),
  `cherryInternalEvents.test.ts` (matcher de terminal byte a byte),
  `unicodeRoundtrip.test.ts` (SQLite + reapertura) y `unicodeFileRoundtrip.test.ts`
  (archivo/JSON UTF-8). Todas en verde.
- **Evidencia real sobre el ZIP v0.2.1:** arranques 2 y 3 con proveedor local ficticio que
  responde SSE en fragmentos de 5 bytes: el texto quedó íntegro en compositor, UI, SQLite
  (usuario y asistente), exportación Markdown real desde el menú contextual en español y tras
  mover la carpeta/reapertura; escaneo DOM de bienvenida, gate de catálogos, panel del vault y
  chat sin `?` corruptos ni U+FFFD; capturas `welcome.png`, `extensions-consent.png`,
  `vault-panel.png`, `chat-unicode.png`, `export-menu.png`, `reopened-chat.png`.
- **Veredicto UNICODE-001:** **corregido y verificado**; se incorpora como criterio de
  aceptación de v0.2.1. El ZIP incluye las traducciones corregidas en `app.asar`
  (verificado extrayendo `es-mx`/`es-es` del asar).

## 4. Regresión, build y checks (FASE C)

| Verificación | Resultado | Duración / observación |
|---|---|---|
| `pnpm typecheck:node` | exit 0 | — |
| `pnpm typecheck:web` | exit 0 | — |
| `pnpm build` completo | exit 0 | agent-runtimes + typecheck + electron-vite + utility-process + pi-acp |
| `pnpm exec oxlint --deny-warnings` | exit 0, 0 diagnósticos | solo aviso informativo `@shadcn/lint` en stderr |
| `pnpm exec oxfmt --check .` | exit 0, 10,901 archivos | — |
| `git diff --check` | exit 0 | — |
| `pnpm chatsy:i18n:check` | OK es-MX/es-ES 7,821 + 425 | UTF-8 estricto e integridad Unicode |
| `pnpm chatsy:branding:check` | OK 46 assets / 19 recursos | — |
| `pnpm chatsy:providers:check` | OK 70/43 + presets ACP | sin red ni credenciales |
| `check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked` | OK 20,498 / 432 / 4,555 / 1,400 / 14 ausentes | ejecutado por el pipeline y de nuevo manualmente |
| HOTFIX-001 + F-01/F-02/F-07 + app | 9 archivos, 829 passed | 35.18 s |
| Regresión main dirigida | 26 archivos, 610 passed + 1 skipped | 60.26 s |
| Gateway API | 6 archivos, 279 passed + 1 fallo ambiental F-06 | 33.08 s |
| Renderer dirigido | 17 archivos, 159 passed | 1 timeout de lote reejecutado 3/3 en aislamiento |
| Scripts i18n/empaquetado | 6 archivos, 53 passed | 3.27 s |
| `release-workflow` con Git Bash process-local | 105 passed + 3 skipped + 2 fallos por `jq` ausente | 107.30 s; F-05 acotado |
| Validación real del ZIP v0.2.1 | **PASS 115/115**, 3 arranques código 0 | ver sección 5 |

No se suman suites superpuestas como pruebas únicas. El detalle de comandos y resultados está
en `PORTABLE_VALIDATION.md` §A.2 y `CHATSY_STUDIO_BUILD_PROGRESS.md` (MISIÓN 010).

## 5. Versionado, empaquetado y validación real (FASES D–F)

- **Versión 0.2.1 consistente:** `package.json`, `CHATSY_VERSION`,
  `resources/builtin-agents/cherry-assistant/product-manifest.json`, notas bilingües de
  `electron-builder.yml`, `resources/cherry-studio/release-history.json`,
  `THIRD_PARTY_NOTICES.md`, `LEEME.txt`, `README-PORTABLE.txt`, `IDENTITY.md`,
  `PORTABLE_ARCHITECTURE.md`, `PORTABLE_UPDATE_GUIDE.md`, `SECURITY.md`,
  `CREDENTIAL_VAULT.md`, `CHANGELOG.md` y documentación raíz. Las referencias históricas a
  v0.1.2/v0.2.0 se conservan.
- **Empaquetado:** `node scripts/chatsy/build-portable-zip.mjs` exit 0. El ZIP se generó a partir
  de un `pnpm build` fresco, con HOTFIX-001, F-01/F-02/F-07/F-08, F-03/F-04, vault, ALWAYS
  PORTABLE, branding CHATSY, licencias, checksums internos y docs portables actualizados.
  No contiene `chatsy-data`, `app-update.yml`, `release-history.json`,
  `resources/cherry-studio`, `@cherryinternal/accounts-portal`, credenciales reales ni
  perfiles de desarrollo.
- **Artefacto:** `dist/CHATSY-STUDIO-0.2.1-win-x64-portable.zip` — **449,380,950 bytes**.
  - SHA-256: `20c73186c2693d803948ca27f0b09c14eaae50be098a7cd66ccb93d6ab9802ec`
  - SHA-512: `8aacdb9a07b57038ecb73dbd9ffe745025e38a76bfd9f4638ed464fd06ad5e7b02d7ca565ae8da761fcb46c251cc27264c79b0363888313d2f270493de6bfb4f`
  - Checksums externos: `dist/SHA256SUMS-0.2.1.txt`, `dist/SHA512SUMS-0.2.1.txt`,
    recalculados con `Get-FileHash` y coincidentes. ZIP extraíble: 1,401 archivos, 301 carpetas,
    1,115,245,082 bytes.
- **Históricos:** v0.1.2 (4 hashes + `win-unpacked`) y v0.2.0 (ZIP + dos checksums) intactos;
  `dist/win-unpacked/resources/app.asar` sigue en `d156017e…`.
- **Validación real:** 3 arranques controlados del ZIP extraído en ruta con espacios y `Ñ`,
  perfil aislado, proxy trampa 502, NetLog y netstat: **115/115 aserciones**, cierres limpios
  código 0 sin forzar, sin hosts externos, conexiones TCP externas ni peticiones al proxy;
  únicos hosts de NetLog: loopback `127.0.0.1:9`/`127.0.0.1`/`127.0.0.1:18131` (este último por
  el mock local de la prueba Unicode, iniciado por el usuario/prueba); sin escrituras en
  `.chatsy-studio`/`ChatsyStudio` y único archivo fuera del árbol portable:
  `AppData/Local/Microsoft/Windows/PowerShell/StartupProfileData-NonInteractive`.
  Norton activo, sin bloqueo observado en este entorno. Evidencia en
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-021\evidence\`.

## 6. Hallazgos y clasificación final

| ID | Severidad | Estado | Resumen |
|---|---|---|---|
| F-01 | HIGH (privacidad) | Corregido M009, verificado M010 | Default `official.enabled=false` en fuente y generado; regeneración no lo revierte; perfil nuevo en vivo `false`. |
| F-02 | LOW | Corregido M009, reforzado M010 | Validación KDF compartida vault/respaldos; ampliada con presupuesto de memoria y salt. |
| F-03 | INFORMATIONAL | Corregido M010 | SHA-256/SHA-512 en streaming. |
| F-04 | INFORMATIONAL | Corregido M010 | Check de artefactos antes de escribir `dist/`; limpieza de parciales de versión actual. |
| F-05 | Ambiental | Mitigado/acotado M010 | Con Git Bash process-local: 105 passed/3 skipped/2 fallos por `jq` ausente; sin Git Bash 13 fallos. No se modificó el entorno global. |
| F-06 | Ambiental | Documentado | Puerto 1001 ocupado por PID 4; `server.test.ts` recibe `EADDRINUSE` en vez de `EACCES`; no se tocó el sistema. |
| F-07 | MEDIUM | Corregido M009, verificado M010 | Handler app usa registro de rutas; `app.test.ts` 12/12. |
| F-08 | LOW (DoS local) | Corregido M010 | Límite de memoria scrypt 64 MiB + validación de salt en vault/respaldos. |
| UNICODE-001 | HIGH (funcional/localización) | Corregido M010, verificado en vivo | 34 cadenas es-MX, 47 claves es-ES y `→` en 19 locales; causa raíz PowerShell ASCII; prueba de integridad en pipeline; texto exacto validado en UI/SSE/SQLite/export/reopen del ZIP. |
| Observación watcher | Ambiental/ajena | Documentada | `workspace.file_changed` timeout 6 s y symlinks `EPERM` en Windows; subsistema no modificado; pruebas Unicode del archivo pasan. |
| Flake renderer | Ambiental/carga | Documentado | Timeout de 60 s de `MarketplacePage.test.tsx` en lote; 3/3 aislado. |

## 7. Veredictos independientes (FASE 14)

| Dimensión | Veredicto | Motivo |
|---|---|---|
| Auditoría de la integración de NOVA | **APPROVED** | F-01/F-02/F-07 verificados; F-03/F-04 y F-08 corregidos en M010; sin cambios ajenos. |
| HOTFIX-001 | **APPROVED WITH CONDITIONS** | Paridad funcional, pruebas 829/829; condición: validación real con credenciales del propietario. |
| Privacidad | **APPROVED** | Defaults privacidad/consentimiento verificados en fuente, build y perfil nuevo/migrado; sin telemetría ni conexiones externas automáticas. |
| Vault y seguridad | **APPROVED WITH CONDITIONS** | AES-256-GCM/scrypt, límites KDF, migración y respaldos verificados; sin auditoría criptográfica formal externa, sin auto-bloqueo por inactividad y riesgos A-06 documentados. |
| Regresión funcional | **APPROVED WITH CONDITIONS** | Suites dirigidas en verde; fallos ambientales/ajenos (F-05, F-06, watcher, flake de carga) documentados. |
| Empaquetado | **APPROVED** | Pipeline corregido F-03/F-04, build fresco, staging validado antes de `dist/`, artefacto correcto. |
| Integridad del ZIP | **APPROVED** | Hashes independientes, 1,401 archivos, 1,400 checksums internos, asar 0.2.1 con HOTFIX y textos íntegros, históricos intactos. |
| Validación real portable | **APPROVED WITH CONDITIONS** | 3 arranques aislados y 115/115 aserciones; condición: USB físico y segunda PC/VM limpia pendientes. |
| Uso interno Windows x64 | **APPROVED WITH CONDITIONS** | Candidato listo para aceptación del propietario; sin firma Authenticode y con validación de proveedores reales pendiente. |
| Validación real de proveedores | **PENDING VALIDATION** | **LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED** (Command Code GOAT, OpenCode Go, CHATSY HOME, etc.). |
| USB físicos (PRIME/LAB) | **PENDING VALIDATION** | No simulados como prueba física. |
| Segunda PC / VM limpia | **PENDING VALIDATION** | No ejecutada. |
| Linux x64 (C-01) | **PENDING VALIDATION** | Sin entorno Ubuntu/ROG Ally X; N-03 corregido solo en código/pruebas. |
| Distribución pública | **PENDING VALIDATION** | Requiere A-02, N-07, C-01, validación real de proveedores y pruebas en hardware físico; no autorizada. |

## 8. Entregables y commit local

- Documentos nuevos: `AUDIT_V021_EXTRA.md` (este informe), `RELEASE_CANDIDATE_V021.md`,
  `OWNER_ACCEPTANCE_V021.md`.
- Actualizados: `PORTABLE_VALIDATION.md` (v0.2.1 + histórico v0.2.0 preservado),
  `SECURITY.md`, `NORTON_DETECTIONS.md`, `CHATSY_STUDIO_BUILD_PROGRESS.md`, `CHANGELOG.md`,
  documentación raíz y portables.
- **Commit local:** el commit de cierre de MISIÓN 010 en `chatsy-development` que introduce
  estos documentos y los cambios de v0.2.1; **sin push, sin release público**. El árbol de
  trabajo queda limpio salvo artefactos ignorados de `dist/` y `.portable-build/` (fuera de Git).
- **Pendientes fuera de alcance preservados:** A-02 Authenticode, VM limpia/segunda PC, USB
  físicos PRIME/LAB, C-01 Linux, N-07 revisión legal, A-06/B-01/B-02, validación real de
  proveedores y Norton en entorno limpio.
