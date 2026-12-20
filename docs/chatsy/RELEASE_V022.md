# CHATSY STUDIO v0.2.2 «ALWAYS PORTABLE» — Informe de release, validación y actualización

- **Fecha:** 2026-12-20.
- **Rama:** `chatsy-development`.
- **Commits consolidados (base `2c137360f4`):** `7b4f29c98f` (SiliconFlow global/China), `7276deed38` (capacidades de modelos desde metadatos oficiales), `b4118a2475` (identidad OpenRouter CHATSY STUDIO).
- **Versión:** `0.2.2` en `package.json`, `CHATSY_VERSION`, `resources/builtin-agents/cherry-assistant/product-manifest.json`, notas bilingües `electron-builder.yml` / `resources/cherry-studio/release-history.json` y documentación portable.
- **Entorno:** Windows 11 Pro x64 (10.0.26300), Node 26.15.0, pnpm 12.6.0, git 2.56.1.
- **Alcance:** release candidate interno para auditoría y aceptación del propietario; **sin push, sin release público y sin modificar artefactos históricos**.

## 1. Resumen ejecutivo

v0.2.2 consolida en un único ZIP portable Windows x64 los tres hotfixes ya commiteados en la rama:
SiliconFlow con endpoint global por defecto y variante China regional independiente, detección de
capacidades/modalidades desde metadatos oficiales de proveedores con prioridad sobre el catálogo
estático y preservación de ajustes manuales, e identificación de CHATSY STUDIO en OpenRouter
manteniendo CHATSY HOME y proveedores personalizados independientes.

No se añadieron funcionalidades, proveedores, credenciales, migraciones destructivas ni cambios en
`appId`, protocolo, layout portable, formato del vault o identidad visual. Los históricos v0.1.2,
v0.2.0 y v0.2.1 de `dist/` permanecen intactos.

## 2. Cambios incluidos

### 2.1 SiliconFlow — global por defecto y China regional opcional

- Preset `silicon` (SiliconFlow) por defecto en `https://api.siliconflow.com` exacto (sin `/v1`)
  para chat compatible y Anthropic; la capa de configuración añade `/v1` una única vez en chat,
  embeddings, Anthropic Messages, imágenes y `GET /v1/models`, sin `/v1/v1`.
- Nuevo preset `silicon-cn` (`presetProviderId: 'silicon'`) independiente y opcional con
  `https://api.siliconflow.cn/v1`, Anthropic `https://api.siliconflow.cn`, enlaces `.cn` y los
  mismos 59 modelos/contratos de razonamiento. `SiliconExtension` acepta el alias y el panel de
  facturación admite ambos dominios; enlaces internacionales en `.com`, allowlist de popups
  `sandbox: true`.
- Sin cambios de autenticación (API key manual, `Authorization: Bearer`): claves, modelos, nombre y
  `baseUrl` personalizados existentes se conservan; el seeding es insert-only y añade
  `silicon-cn` sin sobrescribir `silicon`.
- Pruebas: `packages/provider-registry` (incluido `silicon-regional.test.ts`), `config.test.ts`,
  `listModels.test.ts`, `siliconProvider.test.ts`, `ProviderService.readMerge.test.ts`,
  `oauth.test.ts`, `providerSpecificSettingsRegistry.test.ts`, `MainWindowService` e iconos.

### 2.2 Capacidades de modelos desde metadatos oficiales

- Nuevo extractor puro `src/main/ai/provider/modelMetadata.ts`: interpreta
  `architecture.input_modalities`/`output_modalities`/`modality`, `supported_parameters`,
  `reasoning`, `endpoints`/`supported_endpoints`, `tags`/`modelType`, `capabilities` anidadas,
  `types`/`features`, `sub_type` de SiliconFlow y límites; diferencia reconocimiento de generación,
  audio/vídeo/embeddings/rerank/tool calling/salida estructurada y conserva programación y
  traducción como conversacionales si la salida es texto.
- Integración en `listModels.ts` para proveedores OpenAI-compatibles y específicos (OpenRouter,
  SiliconFlow, AIHubMix, Vercel AI Gateway, Copilot, Ollama, LM Studio, PPIO, Poe, CommandCode,
  Codex, Together, Jina, Hugging Face, OpenAI y fallback). Orden canónico compartido en
  `src/shared/utils/model.ts`.
- `modelSync.ts` prioriza la metadata oficial cuando declara capacidades/modalidades; el catálogo
  estático solo completa campos no declarados. `toCreateModelDto` envía capacidades y modalidades;
  `ModelService` guarda solo deltas respecto al baseline; `useProviderModelPullReconcile` conserva
  capacidades/modalidades locales de filas existentes al refrescar endpoints. Los ajustes manuales
  sobreviven a sincronizaciones y actualizaciones de catálogo.
- Pruebas: `modelMetadata.test.ts`, `listModels.test.ts`, `ModelService.test.ts`,
  `modelSync.test.ts`, `useProviderModelPullReconcile.test.ts`, `useProviderModelSync.test.tsx`,
  `ProviderSpecificSettings.test.tsx` y `src/shared/utils/__tests__/model.test.ts`.

### 2.3 Identidad de aplicación OpenRouter — CHATSY STUDIO

- `src/main/utils/http.ts` y `src/main/ai/utils/provider.ts`: `defaultAppHeaders` usa
  `https://github.com/doc-haz/chatsy-studio` (URL oficial existente en `chatsyLinks.ts` y
  `package.json#homepage`) y `APP_NAME`; `openRouterAppHeaders` añade
  `X-OpenRouter-Title: CHATSY STUDIO` manteniendo `X-Title: CHATSY STUDIO` como alias de
  compatibilidad. Se elimina `https://cherry-ai.com` como `HTTP-Referer` por defecto.
- `getProviderAppHeaders` envía el trío OpenRouter solo a proveedores canónicos/registrados de
  OpenRouter; el resto de proveedores canónicos recibe el par genérico y CHATSY HOME/custom
  (`presetProviderId: null` o copias con id propio) siguen sin atribución automática, conservando
  sus `settings.extraHeaders` propios. Cubre chat, razonamiento, visión, Anthropic Messages,
  embeddings, imágenes, reranking y listado de modelos.
- **Favicon pendiente:** OpenRouter no expone encabezado ni API cliente para el icono; la nueva app
  queda separada de Cherry Studio, pero el icono oficial CHATSY requiere que el propietario aloje
  públicamente un recurso existente y/o lo solicite a OpenRouter Support. No se inventó ningún
  dominio. El historial previo de 60.1K tokens atribuido a «Cherry Studio» no se migra
  automáticamente.
- Pruebas: `http.test.ts`, `providerAttributionHeaders.test.ts`, `config.test.ts`,
  `listModels.test.ts`, `transport.test.ts`, `McpServerService.test.ts`.

## 3. Artefacto final y verificación de integridad

- `dist/CHATSY-STUDIO-0.2.2-win-x64-portable.zip` — **449,380,456** bytes.
  - SHA-256: `dd16b8b1cca93fecffec68f060dcd14b99f9894a1d1ca719bdde6d18e57c4eb0`
  - SHA-512: `38f3dcb460e6c6db5b2bb6b5f12fcef333a348f6dd7b16f22f327df93c3cf0eb285f6bb88b67aa8f9bb705d75a6c1eac3cd8ebf48bc65609d48b2ae70a5ca3dd`
- `dist/SHA256SUMS-0.2.2.txt` y `dist/SHA512SUMS-0.2.2.txt` generados por
  `scripts/chatsy/build-portable-zip.mjs`; hashes recalculados de forma independiente con
  `Get-FileHash` (SHA-256 y SHA-512) y coincidentes. Ver Get-FileHash SHA-256/SHA-512: MATCH_SHA256=true, MATCH_SHA512=true.
- ZIP extraído limpiamente con 7-Zip: **1,401 archivos, 301 carpetas,
  1,115,381,755 bytes** descomprimidos. `SHA256SUMS.txt` interno cubre **1,400
  archivos**; `chatsy-portable.json`, `LEEME.txt`, `README-PORTABLE.txt`, `LICENSE`,
  `THIRD_PARTY_NOTICES.md`, `LICENSE.electron.txt`, `LICENSES.chromium.html`, `docs/` y
  `SHA256SUMS.txt` presentes; sin `chatsy-data` preexistente ni `app-update.yml`.
- `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`:
  **OK** — **20,498 entradas** en `app.asar`, **432 entradas de
  licencias/avisos**, **4,555 archivos de texto**, **1,400 archivos verificados**
  contra `SHA256SUMS.txt` y **14 marcadores prohibidos ausentes**; versión interna
  `0.2.2`, `name=chatsy-studio`, `license=AGPL-3.0-or-later`.
- Inspección independiente de `app.asar` y recursos: versión interna `0.2.2`, `name=chatsy-studio`, `license=AGPL-3.0-or-later`; `out/main` contiene `https://api.siliconflow.com`, `silicon-cn`, `X-OpenRouter-Title`, `github.com/doc-haz/chatsy-studio` y señales de metadatos oficiales (`supported_parameters`/`input_modalities`/`output_modalities`/`text-to-image`); 0 cadenas españolas corruptas y 0 URL exacta `https://cherry-ai.com` en `out/main`; `resources/provider-registry` incluye `silicon-cn` y la base global sin `/v1`.
- **Históricos intactos:** v0.1.2 (`setup` `e75a910c…`, `portable` `ddcbd9e3…`, `blockmap`
  `46798050…`, `latest.yml` `374b2309…`, `SHA256SUMS.txt` `23711690…`, `win-unpacked/app.asar`
  `d156017e…`), v0.2.0 (`CHATSY-STUDIO-0.2.0-win-x64-portable.zip` `da48dfc4…`,
  `SHA256SUMS-0.2.0.txt` `6573e55a…`, `SHA512SUMS-0.2.0.txt` `80e36a6d…`) y v0.2.1
  (`CHATSY-STUDIO-0.2.1-win-x64-portable.zip` `20c73186…`, `SHA256SUMS-0.2.1.txt` `16238d8d…`,
  `SHA512SUMS-0.2.1.txt` `81ef96b6…`) sin cambios.

## 4. Validaciones de calidad y pruebas

- Tipo: `pnpm typecheck:node` y `pnpm typecheck:web` — **exit 0**.
- Compilación/empaquetado: `pnpm chatsy:portable:build` (`pnpm build` completo + i18n check +
  electron-builder `dir` + staging + verificación + ZIP/checksums) — **exit 0**.
- Formato: `pnpm exec oxfmt --check .` — **exit 0**, 10,905 archivos.
- Lint: `oxlint --deny-warnings` — exit 0, 0 diagnósticos (solo aviso informativo de `@shadcn/lint` en stderr).
- Checks CHATSY: `chatsy:i18n:check` **OK** (es-MX/es-ES 7,822 claves renderer y 425 main, UTF-8
  estricto e integridad Unicode); `chatsy:branding:check` **OK** (46 assets / 19 recursos);
  `chatsy:providers:check` **OK** (71 proveedores / 44 OpenAI-compatible, presets ACP);
  `chatsy:artifacts:check` **OK**; `build:builtin-knowledge:check` **OK**.
- Pruebas dirigidas (sin solapamientos contados dos veces):
  - main (config/listModels/modelMetadata/attribution/siliconProvider/readMerge/ModelService/http):
    8 archivos, **511 passed**.
  - provider-registry: 47 archivos, **708 passed**.
  - renderer (modelSync/useProviderModelPullReconcile/registry/oauth/useProviderModelSync/
    ProviderSpecificSettings): 6 archivos, **83 passed**.
  - shared (`model.test.ts`): 1 archivo, **63 passed**.
  - scripts (`desktop-packaging`, `chatsy-i18n-integrity`, `generate-cherry-assistant-knowledge`):
    3 archivos, **19 passed**.
  - Validación de metadatos de release: `node scripts/release/validate-prepared-release.js` /
    comprobación de release history `readReleaseMetadata`/`readBuilderReleaseNotes`: versión `0.2.2`, primera entrada del historial `0.2.2`, notas bilingües idénticas byte a byte (`exactNotesMatch=true`, 40 entradas).
- Checks de seguridad/portabilidad aplicados: ausencia de marcadores prohibidos y recursos
  heredados en el paquete; hashes internos; red aislada con proxy trampa/NetLog/netstat en las
  pruebas en vivo; `git diff --check` sin errores.

## 5. Pruebas reales desde extracción limpia y actualización conservando `chatsy-data`

Metodología: extracción limpia con 7-Zip de los ZIP v0.2.1 y v0.2.2 en rutas aisladas con espacios
y `Ñ`; perfil de entorno aislado (`USERPROFILE`, `HOME`, `APPDATA`, `LOCALAPPDATA`, `TEMP`, `TMP`);
sin `CHATSY_PORTABLE_ROOT`; proxy trampa 502 en `127.0.0.1:18140`; proveedor OpenAI-compatible
ficticio local en `http://127.0.0.1:18141/v1`; NetLog `Everything`, sondeo `netstat -ano -p tcp`
del árbol de procesos y automatización CDP. Sin credenciales reales. Evidencia:
`C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-022\evidence\`
(`validation-report.json`, `netlog-*.json`, `*-chat.png`, `fresh-welcome.png`, `fresh-main.png`).

- **Script y resultado:** `portable-tools/validate-portable-022.mjs` — **PASS, 99/99
  aserciones, 0 fallos**. Tres arranques controlados con cierres limpios código 0 sin cierres
  forzados (duraciones 16.8 s / 33.8 s / 25.4 s); en el arranque actualizado se confirmó el
  diálogo normal «Todavía hay tareas en ejecución → Interrumpir y salir» (sin forzar proceso).
- **Arranque 1 — extracción limpia 0.2.2, perfil nuevo:** ruta
  `CHATSY STUDIO 0.2.2 - Ñandú limpio`; `version=0.2.2`, `isPackaged=true`, `isPortable=true`,
  `appDataPath/configPath/logsPath` bajo `chatsy-data` de la extracción; vault `uninitialized`;
  defaults `remote_catalogs=false`, `data_collection=false`, `auto_update=false`,
  `notification.center.official=false`, `spell_check=false`; bienvenida en español y
  onboarding continuable; `GET /providers` offline HTTP 200 (73 proveedores) con `silicon`
  (`https://api.siliconflow.com`, chat/Anthropic sin `/v1`) y `silicon-cn`
  (`https://api.siliconflow.cn/v1`, Anthropic `.cn`) independientes; DB con filas `silicon` y
  `silicon-cn`. Red: NetLog solo `127.0.0.1:9` y `127.0.0.1`; 0 conexiones TCP externas,
  0 peticiones al proxy, 0 errores de consola.
- **Arranque 2 — v0.2.1 origen con datos reales sembrados:** extracción limpia 0.2.1 en
  `CHATSY STUDIO 0.2.1 - Ñandú origen`; vault inicializado con contraseña maestra ficticia;
  proveedor local `chatsy-home` contra mock `127.0.0.1:18141/v1` con API key ficticia cifrada;
  modelo `chatsy-home::mock-unicode`; preferencias de modelo/exportación y preferencia sensible
  `data.backup.webdav.pass` cifrada; asistente importado «Asistente Importado 0.2.2» con prompt,
  descripción, emoji y grupo; servidor MCP ficticio «MCP Portable Conservado» inactivo;
  base de conocimiento «Base Portable Conservada» con ítem de nota; Skill local
  `portable-skill-022` instalada desde directorio; nota de usuario en SQLite y archivos de
  usuario (`nota-personal-022.md`, `archivo-ñandú.txt`, `nota-portable-022.md`) y exportación
  Markdown. Conversación real por la UI con el texto exacto de aceptación (acentos, ñ, ¿…?,
  emoji/CJK) y streaming SSE fragmentado a 5 bytes; menú contextual español
  `Exportar → Exportar como Markdown` con 3 ocurrencias exactas y 0 U+FFFD; vault bloqueado
  antes de cerrar. Red: solo loopback (`127.0.0.1:9`, `127.0.0.1`, `127.0.0.1:18141`),
  0 externas/proxy/errores de consola. Manifiesto `chatsy-data`: 271 archivos.
- **Actualización 0.2.1 → 0.2.2:** copia completa de `chatsy-data/` (271 archivos) a una
  segunda extracción limpia 0.2.2 (`CHATSY STUDIO 0.2.2 - Ñandú actualizado`) con la app
  cerrada; manifiesto copiado idéntico byte a byte (271/271); carpeta 0.2.1 original eliminada
  antes de arrancar para impedir lecturas desde la ubicación antigua.
- **Arranque 3 — 0.2.2 actualizado con `chatsy-data` conservada:** `version=0.2.2`, rutas
  resueltas en la carpeta nueva; vault persiste bloqueado (`hasVaultFile=true`), contraseña
  incorrecta rechazada y la misma contraseña maestra desbloquea; preferencia sensible y API key
  ficticia legibles tras desbloqueo; en SQLite siguen cifradas (`__chatsyVault`, sin texto
  plano). DataApi devuelve el asistente importado (mismos id/prompt/descripción/grupo), MCP,
  base de conocimiento con su ítem, Skill local, nota de usuario y archivos; SHA-256 idéntico
  antes/después para archivos de usuario, nota, exportación Markdown y `vault.json`; los
  2 archivos de la Skill conservan su hash. La conversación previa se abre con el texto exacto
  sin U+FFFD; se envió además un mensaje posterior con acentos por la UI (respuesta streaming
  del mock) y SQLite pasó de 2 a 4 mensajes en el mismo tema conservando los originales.
  Red: solo loopback; 0 externas/proxy/errores de consola; sin `.chatsy-studio`/`ChatsyStudio`
  en el perfil aislado ni archivos inesperados fuera del árbol portable.

## 6. Procedimiento seguro de actualización portable (0.2.1 → 0.2.2)

Procedimiento validado en la prueba real y documentado en `PORTABLE_UPDATE_GUIDE.md`,
`LEEME.txt` y `README-PORTABLE.txt` incluidos en el ZIP:

1. Cierra CHATSY STUDIO por completo y confirma que no quedan procesos `CHATSY STUDIO.exe`.
2. Guarda una copia completa de la carpeta portable actual (o de `chatsy-data/`) como punto de
   rollback; si usas el vault, exporta además un respaldo cifrado fuera de la carpeta.
3. Verifica SHA-256/SHA-512 del ZIP nuevo contra `SHA256SUMS-0.2.2.txt` y `SHA512SUMS-0.2.2.txt`.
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
   downgrade soportado. No hay auto-actualización ni instalador.

## 7. Verificación de la nueva identidad OpenRouter por el propietario

**Objetivo:** confirmar con una solicitud real autorizada desde el build 0.2.2 que OpenRouter crea
una aplicación propia para CHATSY STUDIO, separada de Cherry Studio. **No pegues API keys, tokens
ni capturas con secretos en el repositorio, chats o informes.**

1. Autoriza y ejecuta **una** solicitud real mínima desde la interfaz de esta versión (por ejemplo,
   un mensaje breve `OK` a un modelo OpenRouter disponible), configurando tu API key únicamente en
   la UI de tu perfil de prueba. No hace falta compartir la key.
2. Abre en tu cuenta de OpenRouter la sección de actividad/aplicaciones (Apps/Activity) y localiza
   la solicitud. Debe aparecer bajo una app nueva asociada a `HTTP-Referer`
   `https://github.com/doc-haz/chatsy-studio` y título `CHATSY STUDIO` (`X-OpenRouter-Title` /
   `X-Title`), **no** bajo `cherry-ai.com` / «Cherry Studio».
3. Comprueba que la app es una entidad separada de Cherry Studio. El historial previo de ~60.1K
   tokens bajo «Cherry Studio» no se reasigna automáticamente al cliente.
4. **Favicon:** el icono CHATSY no aparecerá automáticamente en esta versión salvo que OpenRouter
   muestre un icono derivado de GitHub; el favicon propio queda **PENDING** de que el propietario
   publique un recurso público CHATSY y/o lo solicite a OpenRouter Support. No se inventó ningún
   dominio ni se tocaron credenciales.
5. Reporta solo: fecha/hora, versión `0.2.2`, nombre de app y origen observados, si quedó separada
   de Cherry Studio, resultado de favicon y `PASS` / `FAIL` / `BLOCKED`. No incluyas claves ni
   datos personales. Si la solicitud no se ejecuta, el estado permanece
   `LIVE PROVIDER VALIDATION PENDING - OWNER ACTION REQUIRED`.

## 8. Limitaciones y pendientes preservados

- **LIVE PROVIDER VALIDATION PENDING - OWNER ACTION REQUIRED:** confirmación de identidad OpenRouter
  por el propietario (sección 7), generación real de imágenes con SiliconFlow, Command Code GOAT,
  OpenCode Go, CHATSY HOME y demás proveedores con credenciales reales; pruebas de proveedores con
  metadatos reales del propietario.
- **Favicon OpenRouter:** pendiente de publicación pública de un recurso oficial CHATSY / solicitud
  a OpenRouter Support; no existe cabecera ni API cliente para fijarlo desde la app.
- **A-02:** artefactos Windows x64 sin firma Authenticode (`NotSigned`).
- **Portabilidad real:** USB físicos CHATSY PRIME/LAB, segunda PC Windows, VM limpia y Norton en
  entorno limpio; Linux x64 real (Ubuntu/ROG Ally X, C-01).
- **N-07:** revisión legal formal pendiente; se conservan `AGPL-3.0-or-later` y avisos de terceros.
- **F-05/F-06 y fallos ambientales:** pruebas `release-workflow` que requieren `jq`/Git Bash y el
  puerto 1001 ocupado por PID 4; watcher/symlinks y timeout de lote de `MarketplacePage.test.tsx`
  documentados como ajenos; no se modificó el entorno del sistema.
- **Riesgos heredados:** A-06/B-01/B-02 y límites del vault (no cifra conversaciones, adjuntos,
  notas, conocimiento ni SQLite completa; sin auto-bloqueo por inactividad).

## 9. Veredicto final

**PASS — candidato interno v0.2.2 válido para aceptación del propietario y auditoría independiente.**
El artefacto `CHATSY-STUDIO-0.2.2-win-x64-portable.zip` (449,380,456 bytes) coincide con sus
checksums SHA-256/SHA-512, pasa `check-chatsy-artifacts` (20,498 entradas, 432 licencias, 4,555
textos, 1,400 hashes internos, 14 marcadores ausentes) y conserva intactos los históricos v0.1.2,
v0.2.0 y v0.2.1. Typecheck, formato, checks de i18n/Unicode, branding, proveedores y manifiesto,
pruebas dirigidas (main 511, provider-registry 708, renderer 83, shared 63, scripts 19) y las
pruebas reales (99/99 aserciones; 3 arranques; actualización 0.2.1 → 0.2.2 con 271 archivos de
`chatsy-data` idénticos) pasan en verde. **No es una release pública ni autoriza push/distribución:**
quedan pendientes la confirmación de identidad OpenRouter y demás validaciones con credenciales
reales del propietario, la generación real de imágenes con SiliconFlow, el favicon OpenRouter, la
firma Authenticode A-02, USB físicos/segunda PC/VM limpia, Linux x64 real (C-01) y la revisión
legal N-07.
