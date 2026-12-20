# CHATSY STUDIO — Validación portable y evidencia

## v0.2.1 «ALWAYS PORTABLE» — Validación final (2026-12-20)

> Entorno: Windows 11 Pro x64 (10.0.26300), Node 26.15.0, pnpm 12.6.0, git 2.56.1.
> Rama: `chatsy-development`, base `9a3021e5d7` (MISIÓN 009). Candidato interno para
> auditoría independiente de NOVA y aceptación del propietario; sin push ni release público.
> La evidencia completa está en `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-021\evidence\`
> (`validation-report.json`, `netlog-*.json`, `*-chat.png`, `extensions-consent.png`,
> `vault-panel.png`, `export-menu.png`, `welcome.png`).

### A.1 Artefacto final, hashes y artefactos históricos

- `dist/CHATSY-STUDIO-0.2.1-win-x64-portable.zip` — **449,380,950** bytes.
  - SHA-256: `20c73186c2693d803948ca27f0b09c14eaae50be098a7cd66ccb93d6ab9802ec`
  - SHA-512: `8aacdb9a07b57038ecb73dbd9ffe745025e38a76bfd9f4638ed464fd06ad5e7b02d7ca565ae8da761fcb46c251cc27264c79b0363888313d2f270493de6bfb4f`
- `dist/SHA256SUMS-0.2.1.txt` y `dist/SHA512SUMS-0.2.1.txt` generados por
  `scripts/chatsy/build-portable-zip.mjs`; hashes recalculados de forma independiente con
  `Get-FileHash` (SHA-256 y SHA-512) y coincidentes.
- ZIP extraído con 7-Zip: **1,401 archivos, 301 carpetas, 1,115,245,082 bytes**
  descomprimidos; `SHA256SUMS.txt` interno cubre 1,400 archivos; `chatsy-portable.json`,
  `LEEME.txt`, `README-PORTABLE.txt`, `LICENSE`, `THIRD_PARTY_NOTICES.md`,
  `LICENSE.electron.txt`, `LICENSES.chromium.html` y `docs/` presentes; sin `chatsy-data`
  preexistente.
- `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`:
  **OK** (ejecutado por el pipeline antes de crear el ZIP y de nuevo manualmente) —
  `app.asar` con 20,498 entradas, 432 entradas de licencias/avisos, 4,555 archivos de texto,
  1,400 archivos verificados contra `SHA256SUMS.txt` interno, 14 marcadores prohibidos
  ausentes. Verificación independiente del `app.asar`: versión interna `0.2.1`,
  `name=chatsy-studio`, `license=AGPL-3.0-or-later`, `CommandCode-Session-Id` presente en
  `out/main`, textos `es-MX` y `es-ES` corregidos presentes y ausencia de cadenas
  `cat?logos`/`contrase?a`/`Configuración ? General`/`Almacén?` en los bundles.
- **Históricos intactos:** `CHATSY-STUDIO-0.1.2-win-x64-setup.exe` `e75a910c…`,
  `CHATSY-STUDIO-0.1.2-win-x64-portable.exe` `ddcbd9e3…`,
  `CHATSY-STUDIO-0.1.2-win-x64-setup.exe.blockmap` `46798050…`, `latest.yml` `374b2309…`,
  `CHATSY-STUDIO-0.2.0-win-x64-portable.zip` `da48dfc4172065af00bcc15e58e29b1c13d22c7bd662dd0edffa2a4671ca3461`,
  `SHA256SUMS-0.2.0.txt` `6573e55a…`, `SHA512SUMS-0.2.0.txt` `80e36a6d…` y
  `dist/win-unpacked/resources/app.asar` `d156017e9d8b538bb79758322671aaed2486983191f57346a0e1f4c12d8ef8b9`.
  No se modificó `dist/SHA256SUMS.txt`.

### A.2 Construcción, calidad y pruebas ejecutadas

- `pnpm typecheck:node`: exit 0; `pnpm typecheck:web`: exit 0.
- `pnpm build` completo (agent-runtimes + typecheck workspace + electron-vite main/preload/
  renderer + utility-process + pi-acp): **exit 0**. `out/main` contiene `CommandCode-Session-Id`
  y los bundles `es-mx`/`es-es` contienen las traducciones corregidas.
- `pnpm exec oxfmt --check .`: **exit 0**, 10,901 archivos.
- `pnpm exec oxlint --deny-warnings`: **exit 0**, 0 diagnósticos (solo aviso informativo
  conocido de `@shadcn/lint` en stderr).
- `node scripts/chatsy/build-portable-zip.mjs`: **exit 0** (i18n check + electron-builder +
  staging + `check-chatsy-artifacts` + ZIP/checksums). `git diff --check`: exit 0.
- Checks CHATSY: `i18n` **OK** (es-MX/es-ES 7,821 claves renderer y 425 main, UTF-8
  estricto e integridad Unicode verificadas); `branding` **OK** (46 assets / 19 recursos);
  `providers` **OK** (70 proveedores / 43 OpenAI-compatible, presets ACP);
  `artifacts` **OK** (sección A.1).
- Pruebas (sin sumar suites superpuestas como si fueran una sola):
  - **HOTFIX-001 + correcciones F-01/F-02/F-07 + app**: 9 archivos, **829 passed**,
    35.18 s (incluye `conversationHeader`, `config`, `buildAgentParams`,
    `resolveCompressionModel`, `AiStreamManager`, `anthropicAgent.integration`, `vaultCore`,
    `cherryCloudIsolation`, `app.test.ts`).
  - **Regresión main dirigida** (vault/backups, portabilidad, MainWindowService,
    WindowRegistry, PowerService, legacyUpgradeWindow, webviewHost, WebviewService,
    userDataRelocation, PluginStorage, LocalAgent, Copilot, deviceIdentity, skill,
    ProtocolService, SQLite Unicode, archivos Unicode): 26 archivos, **610 passed, 1 skipped**,
    60.26 s.
  - **Pruebas Unicode añadidas**: `sseKeepaliveFilter` (texto de aceptación partido byte a byte,
    sin U+FFFD ni reescritura), `proxyStream.stream` (streaming API Gateway con el texto exacto),
    `GhosttyTerminalCore` (texto de aceptación byte a byte), `TerminalService` matcher
    (`cherryInternalEvents`), `unicodeRoundtrip.test.ts` (SQLite + reapertura) y
    `unicodeFileRoundtrip.test.ts` (archivo/JSON): todas en verde dentro de las corridas
    anteriores.
  - **Lote Unicode inicial** (7 archivos): 299 passed / 1 failed; el fallo es
    `cherryInternalEvents.test.ts > registers workspace.file_changed...` (watcher de archivos,
    timeout de 6 s; reproducible dos veces, subsistema no modificado en M010). No afecta a las
    pruebas nuevas de terminal/SSE/gateway/SQLite/archivos. Se documenta como fallo ajeno al
    alcance; las pruebas de watcher también muestran 3 fallos ambientales `EPERM` de symlink en
    Windows.
  - **API Gateway**: 6 archivos, **279 passed, 1 failed ambiental** (`server.test.ts` intenta
    enlazar `127.0.0.1:1001` esperando `EACCES` y recibe `EADDRINUSE` porque PID 4 de Windows
    escucha en ese puerto; F-06). No se detuvo ningún proceso del sistema.
  - **Renderer** (Marketplace/Extensiones/SkillMarketplaceDialog/MainApp/GeneralSettings/
    AboutSettings/HelpMenu/NewMiniAppPanel/useAppUpdateHandler): primera pasada 16/17 archivos
    con 1 timeout de `MarketplacePage.test.tsx` (límite propio de 60 s bajo carga de lote);
    reejecución aislada del archivo: **3/3 passed** (34.3 s). Resultado efectivo: 17 archivos,
    **159 passed**; se registra el timeout como flake de carga, no como regresión funcional.
  - **Scripts**: i18n/integridad/empaquetado 6 archivos, **53 passed** (3.27 s), incluido
    `desktop-packaging` y `chatsy-i18n-integrity`. `release-workflow.test.ts` con
    `C:\Program Files\Git\bin` añadido solo al PATH del proceso: **105 passed, 3 skipped,
    2 failed** (`/usr/bin/bash: jq: command not found` en dos pruebas de incremental release
    draft). Sin Git Bash: 13 fallos por `spawnSync bash ENOENT`. No se instaló `jq` ni se
    modificó configuración global; F-05 queda acotado a esas 2 pruebas.
  - **Vault (F-02 + límite de memoria F-08)**: `vaultCore.test.ts` 7/7 en el lote; se añadió
    rechazo de respaldos con `N/r` que exceden 64 MiB de presupuesto scrypt, salt vacío o no
    base64, manteniendo compatibilidad con el formato por defecto.

### A.3 Validación en vivo del ZIP v0.2.1 (3 arranques + UNICODE-001)

Metodología: ZIP final extraído con 7-Zip en `…\portable-val-021\CHATSY STUDIO 0.2.1 - Ñandú`
(ruta con espacios y `Ñ`), perfil de entorno aislado (`USERPROFILE`, `HOME`, `APPDATA`,
`LOCALAPPDATA`, `TEMP`, `TMP` en `isolated-env`), sin `CHATSY_PORTABLE_ROOT`; proxy trampa
502 en `127.0.0.1:18130`, proveedor OpenAI-compatible local ficticio en
`http://127.0.0.1:18131/v1` (sin credenciales reales), NetLog `Everything`, sondeo
`netstat -ano -p tcp` del árbol de procesos y automatización CDP. Resultado del reporte:
**PASS, 115/115 aserciones, 0 fallos**. Los tres cierres fueron limpios con `Browser.close`
(código 0, `forcedClose=false`, duraciones 25.1 s / 43.7 s / 17.3 s).

- **Arranque 1 (perfil nuevo):** `version=0.2.1`, `isPackaged=true`, `isPortable=true`,
  `userData=chatsy-data/profile`, `config=chatsy-data/config`, `logs=chatsy-data/logs`,
  `homePath=isolated-env`; vault `uninitialized`; defaults
  `remote_catalogs=false`, `data_collection=false`, `auto_update=false`,
  `notification.center.official=false` (F-01), `spell_check=false`; `/providers` offline
  HTTP 200; Extensiones muestra el gate de consentimiento. **Español/UNICODE-001:** textos
  visibles de bienvenida, gate de catálogos y panel del almacén con acentos, ñ, ¿…? y
  `Configuración → General` correctos; escaneo DOM sin `?` dentro de palabras ni U+FFFD;
  capturas `welcome.png`, `extensions-consent.png`, `vault-panel.png`. Red: NetLog solo
  `127.0.0.1:9` y `127.0.0.1`; 0 conexiones TCP externas; 0 peticiones al proxy; 0 errores
  de consola.
- **Arranque 2 (legacy + vault + respaldo + Unicode end-to-end):** datos legacy ficticios
  sembrados (`sk-legacy-portable-021`, `legacy-webdav-pass-021`, `legacy-plugin-secret-021`);
  sin vault no se exponen; `initialize` migra `providersMigrated=1`, `preferencesMigrated=2`
  (incluye una preferencia sensible), `pluginSecretsMigrated=1`, `errorCount=0`; SQLite
  cifrada (`__chatsyVault`/`CV1:`); bloqueo/contraseña incorrecta/desbloqueo/cambio de
  contraseña/respaldo cifrado/restauración verificados; `restore` revierte la preferencia
  sensible. Con contraseña nueva desbloqueada se configuró `chatsy-home` contra el mock local
  (clave ficticia `sk-mock-unicode-021` cifrada en el vault), modelo `mock-unicode`, y se
  envió el texto exacto de aceptación desde el compositor de la UI:
  `El médico realizó una valoración clínica. La canción del niño tenía emoción. ¡Qué magnífico día! ¿Cómo estás? ÁÉÍÓÚ áéíóú Ññ Üü. 日本語 中文 한국어 🚀🧠`.
  El mock respondió SSE con eventos partidos en fragmentos de 5 bytes (cortando caracteres
  UTF-8 multibyte) y el texto quedó íntegro en el compositor, la UI, el mensaje del usuario y
  la respuesta; el título de la conversación también quedó íntegro. La exportación real desde
  el menú contextual en español (`Exportar → Exportar como Markdown`) generó un `.md` con el
  texto exacto (3 ocurrencias, 0 U+FFFD). SQLite tras cerrar: usuario y asistente exactos,
  `anyReplacement=false`. Captura `chat-unicode.png`, `export-menu.png`. Red: NetLog solo
  loopback (`127.0.0.1:9`, `127.0.0.1`, `127.0.0.1:18131`); 0 conexiones externas; 0
  peticiones externas al proxy; sin hosts prohibidos.
- **Arranque 3 (carpeta movida):** carpeta renombrada a `…\MUDADO - CHATSY STUDIO 0.2.1 (USB simulada)`;
  rutas resueltas bajo la nueva ubicación; vault persiste bloqueado (`generation=2`); la
  contraseña anterior no sirve y la nueva desbloquea; preferencia sensible, API keys y
  conversación persisten; al abrir Chat la conversación previa muestra el texto exacto sin
  corrupción; el Markdown exportado se movió con la carpeta y conserva el texto exacto; SQLite
  exacta. Red: solo loopback `127.0.0.1:9`/`127.0.0.1`; 0 externas/proxy. Captura
  `reopened-chat.png`.
- **Perfil aislado final:** sin `.chatsy-studio`, sin `ChatsyStudio` en Roaming/Local; único
  archivo fuera del árbol portable: `AppData/Local/Microsoft/Windows/PowerShell/StartupProfileData-NonInteractive`
  (metadato de PowerShell, no de la aplicación). La prueba de chat usó loopback y datos
  ficticios; no se usaron credenciales reales.
- **Norton:** Norton permaneció activo; no se desactivó ni se crearon exclusiones. No se
  observó bloqueo en los tres arranques controlados; ver `NORTON_DETECTIONS.md`. Esta
  observación local no constituye garantía para otros equipos.

### A.4 Limitaciones y pendientes preservados (v0.2.1)

- **LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED** para Command Code GOAT,
  OpenCode Go y demás proveedores con credenciales reales; procedimiento en
  `GOAT_LIVE_SMOKE_TEST.md` y `OWNER_ACCEPTANCE_V021.md`.
- A-02 Authenticode (artefactos `NotSigned`), segunda PC Windows/VM limpia, USB físicos
  CHATSY PRIME/LAB, Linux x64 real (C-01), revisión legal N-07, riesgos A-06/B-01/B-02 y
  N-02/N-04 local-only.
- F-05 queda en 2 pruebas que requieren `jq` en Git Bash; F-06 es el puerto 1001 ocupado por
  PID 4; el fallo de watcher `workspace.file_changed` y los symlinks EPERM son ajenos a los
  cambios de v0.2.1 y quedan documentados.

### A.5 Hotfix SiliconFlow Global/China (2026-12-20)

- **Configuración por defecto:** `silicon` (SiliconFlow) apunta a
  `https://api.siliconflow.com` exacto, sin `/v1`, para `openai-chat-completions` y
  `anthropic-messages`. La resolución de configuración añade `/v1` una única vez en chat,
  embeddings, Anthropic Messages, imágenes y en `GET /v1/models`; no se produce `/v1/v1`.
- **Regional China opcional:** `silicon-cn` (SiliconFlow CN, `presetProviderId: 'silicon'`)
  conserva `https://api.siliconflow.cn/v1`, Anthropic `https://api.siliconflow.cn` y los
  enlaces `.cn`, con los mismos 59 modelos/contratos de razonamiento que Global. El icono y el
  panel de facturación funcionan en ambos presets.
- **Enlaces internacionales:** API keys `https://cloud.siliconflow.com/account/ak`, docs
  `https://docs.siliconflow.com/`, modelos `https://cloud.siliconflow.com/models`, web
  `https://www.siliconflow.com`; recarga/facturación
  `https://cloud.siliconflow.com/expensebill` y `https://cloud.siliconflow.com/bills`.
  `MainWindowService` mantiene los popups de facturación de ambos dominios con
  `sandbox: true`; mini app y `.env.example` usan el equivalente internacional.
- **Autenticación/persistencia:** sin cambios en el formato de claves ni en el flujo de
  autenticación (API key manual, `Authorization: Bearer`). Las claves, modelos y endpoints
  personalizados existentes se preservan; el seeding insert-only añade `silicon-cn` sin tocar
  `silicon`, y las instalaciones nuevas usan el host internacional. Overrides personalizados
  (incluido `#` para omitir versión) siguen ganando al preset.
- **Imágenes:** `SiliconExtension` acepta el alias `silicon-cn` y ambos endpoints conservan
  el transporte `SiliconImageModel` y `providerOptions.silicon`. La compatibilidad de
  routing/transporte está cubierta por pruebas; **la validación real de generación de imágenes
  queda PENDING — OWNER ACTION REQUIRED**.
- **Validación real de sincronización de catálogo:** **PASS** según addendum del propietario:
  al cambiar la dirección API a `https://api.siliconflow.com` sin `/v1` y conservar la misma
  API key, el catálogo de modelos se recuperó correctamente. No se registraron ni compartieron
  credenciales.
- **Pruebas/checks ejecutados:** `typecheck:node` y `typecheck:web` OK; `test:provider-registry`
  47 archivos/**708 passed**; lote main `config`, `listModels`, `siliconProvider`,
  `ProviderService.readMerge` 4 archivos/**368 passed** (incluye `siliconProvider.test.ts`
  10/10 tras la normalización de raíces regionales); renderer `oauth` y
  `providerSpecificSettingsRegistry` 2 archivos/**27 passed**; `MainWindowService` **158
  passed**; UI icons **53 passed**; `generate-system-provider-ids` **2 passed**; checks
  `chatsy:i18n:check` (7,822 claves renderer/425 main), `chatsy:providers:check` (71
  proveedores/44 OpenAI-compatible) y `chatsy:branding:check` (46/19) OK. La verificación
  ampliada de `AiService` fuera del alcance del hotfix mostró 2 fallos ajenos al cambio
  (locale español en mensaje esperado en inglés y `image/webp` vs `image/png` en compresión);
  no pertenecen a SiliconFlow y no se modificaron.
- **Alcance:** no se tocaron otros proveedores, autenticación, bóveda ni artefactos históricos;
  el ZIP v0.2.1 existente en `dist/` es el artefacto previo a este hotfix y no se regeneró en
  esta pasada.

### A.6 Hotfix capacidades de modelos (2026-12-20)

- **Causa raíz:** `listModels.ts` no interpretaba la mayoría de los metadatos oficiales
  (`architecture.input_modalities`/`output_modalities`, `supported_parameters`, `reasoning`,
  `endpoints`, `tags`/`modelType`, `capabilities` anidadas, `sub_type` de SiliconFlow,
  `features`/`types` de AIHubMix) y devolvía capacidades vacías o parciales; en renderer,
  `enrichFetchedModels` reemplazaba `capabilities`, modalidades, límites y `endpointTypes`
  detectados con el catálogo estático, y `toCreateModelDto` no enviaba capacidades para modelos
  preset-backed ni modalidades, perdiendo la clasificación oficial al importar. Los selectores
  por defecto (razonamiento, visión, imágenes, embeddings, chat) dependían de esos campos.
- **Solución:** nuevo `src/main/ai/provider/modelMetadata.ts` (extracción defensiva y orden
  canónico compartido en `src/shared/utils/model.ts`); integración en fetchers OpenAI-compatibles
  y específicos (OpenRouter, SiliconFlow `sub_type`, PPIO embeddings, Ollama/LM Studio visión,
  Copilot, Vercel Gateway, AIHubMix, Poe/CommandCode, Codex, Together, Jina/Hugging Face,
  OpenAI y fallback); `modelSync.ts` prioriza la metadata oficial y usa el catálogo solo como
  relleno no contradictorio; `toCreateModelDto` reenvía capacidades y modalidades detectadas;
  `useProviderModelPullReconcile` conserva capacidades/modalidades locales de filas existentes
  al refrescar endpoints. Los deltas manuales de `user_model` siguen intactos y el catálogo no
  sobrescribe ajustes manuales.
- **Reconocimiento vs generación:** capacidades y modalidades separadas (`image-recognition`/
  `input image` no equivalen a `image-generation`/`output image`; `output embeddings` →
  `embedding` con salida `vector`; audio/vídeo/transcripción diferenciados; programación y
  traducción con salida de texto permanecen conversacionales). La capacidad detectada no altera
  por sí sola la disponibilidad/autorización del proveedor/modelo.
- **Casos de aceptación verificados por pruebas de regresión:** Mistral 5 Flash = razonamiento,
  visión, tool calling y salida estructurada; Mistral 5 Nano según su payload de metadatos (sin
  flags de razonamiento no se marca razonamiento); GPT-6 Luna Pro según metadatos (incluye
  entrada de archivos e imagen); FLUX.1 Schnell y Z-Image Turbo = generación de imágenes vía
  `sub_type=text-to-image` de SiliconFlow, salida imagen y selección en pintura; GLM-5.4 =
  visión + vídeo + razonamiento + tool calling + salida estructurada sin generación de imágenes;
  Qwen3 Embedding 8B = embeddings con salida vector y selector de embeddings; actualización de
  catálogo y ajuste manual preservados en `ModelService`.
- **Pruebas ejecutadas:** `typecheck:node` y `typecheck:web` OK; main `listModels` +
  `modelMetadata` + `ModelService` 3 archivos/**259 passed**; main relacionado 6 archivos/**272
  passed**; renderer `modelSync` + `useProviderModelPullReconcile` 2 archivos/**48 passed**;
  renderer relacionado 4 archivos/**72 passed**; shared `model.test.ts` **63 passed**; checks
  `chatsy:i18n:check`, `chatsy:providers:check`, `chatsy:branding:check`, `oxfmt --check` y
  `git diff --check` registrados en la verificación final de la pasada.
- **Estado y pendientes:** el ZIP `dist/CHATSY-STUDIO-0.2.1-win-x64-portable.zip` y sus hashes
  permanecen intactos (no incluyen este hotfix); no se hizo push ni release. Validación real
  contra APIs con credenciales del propietario y regeneración/aceptación del ZIP actualizado:
  **PENDING — OWNER ACTION REQUIRED**. La consulta pública de catálogos de OpenRouter, AIHubMix y
  Vercel AI Gateway durante la investigación confirmó las formas de metadatos usadas en los
  fixtures, sin usar ni exponer credenciales.

### A.7 Hotfix identidad de aplicación OpenRouter (2026-12-20)

- **Causa raíz:** `defaultAppHeaders()` en `src/main/utils/http.ts` enviaba
  `HTTP-Referer: https://cherry-ai.com` (y `X-Title: CHATSY STUDIO`); OpenRouter usa
  `HTTP-Referer` como identificador único de app, por lo que la actividad de CHATSY STUDIO
  se atribuía a la app heredada «Cherry Studio» con su favicon. CHATSY HOME, al ser
  proveedor personalizado sin `presetProviderId`, no recibía cabeceras automáticas y
  aparecía como «Unknown», confirmando que ambas identidades pueden permanecer separadas.
- **Corrección:** `defaultAppHeaders` usa `CHATSY_REPOSITORY_URL`
  (`https://github.com/doc-haz/chatsy-studio`) y `APP_NAME`; nuevo `openRouterAppHeaders`
  agrega `X-OpenRouter-Title: CHATSY STUDIO` manteniendo `X-Title` como alias oficial de
  compatibilidad. `getProviderAppHeaders` aplica el trío OpenRouter solo a proveedores
  canónicos de OpenRouter; otros canónicos reciben el par genérico y los personalizados
  (incluido CHATSY HOME) siguen sin atribución automática, conservando sus
  `settings.extraHeaders` propios.
- **Modalidades cubiertas:** chat, razonamiento, visión, Anthropic Messages, embeddings,
  generación de imágenes, reranking y listado de modelos pasan por
  `getProviderAppHeaders`; probado con captura de encabezados SDK real en chat y
  configuración por modalidad para el resto.
- **Favicon:** OpenRouter no expone encabezado ni API cliente para icono/favicon; su
  documentación oficial solo define `HTTP-Referer`, `X-OpenRouter-Title` (`X-Title`
  heredado), `X-OpenRouter-Categories` y `X-OpenRouter-App-Visibility`, y el OpenAPI añade
  `X-OpenRouter-Metadata` (metadatos de respuesta). La página pública usa el favicon de
  Google a partir de `origin_url`/`favicon_url` interno. Para mostrar el icono CHATSY
  STUDIO el propietario debe alojar públicamente uno de los recursos oficiales existentes
  (`resources/chatsy-branding/generated/web/favicon.ico`, `favicon-32x32.png`,
  `icon-512.png` o `src/renderer/assets/images/favicon.ico`) y/o solicitar a OpenRouter
  Support fijar `favicon_url`/dominio de la nueva app; no se inventó ningún dominio. El
  historial previo de 60.1K tokens bajo «Cherry Studio» no se reasigna automáticamente.
- **Pruebas:** `providerAttributionHeaders.test.ts` + `http.test.ts` 2 archivos/**17
  passed**; `transport.test.ts` + `ApiProviders.test.ts` + `McpServerService.test.ts` +
  `config.test.ts` 4 archivos/**357 passed**; `listModels.test.ts` **136 passed**;
  `typecheck:node`, `typecheck:web`, `oxfmt`, `oxlint` dirigido y checks CHATSY
  verificados en la pasada. No se modificaron credenciales, conversaciones, bases de
  conocimiento, avisos legales/licencias, ZIP ni historial; commit local sin push.

---

## Histórico v0.2.0 — Validación y evidencia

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
