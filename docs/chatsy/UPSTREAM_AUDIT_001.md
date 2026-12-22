# CHATSY STUDIO — UPSTREAM AUDIT 001

**Responsable:** NOVA
**Fecha de auditoría:** 2026-12-20
**Repositorio upstream:** https://github.com/CherryHQ/cherry-studio
**Base CHATSY auditada:** v0.2.2 (`chatsy-development`, commit `c56b5f6bf9`)
**Referencia upstream registrada en el código:** Cherry Studio 2.2.8 (`v2.2.8`, commit `c7f224673d6e9e1e56344232308daee827d8091b`)

Este informe es evidencia de auditoría y planificación. **No se realizaron merges automáticos, no se incorporó código upstream y no se modificó la ingeniería funcional de EXTRA durante esta misión.**

## 1. Método y limitaciones

- Verificación independiente con API pública de GitHub y `git ls-remote` sobre el repositorio upstream, sin credenciales personales ni tokens privados.
- Descarga de metadatos de releases, tags, comparación `v2.2.8...v2.2.9`, PRs solicitados y archivos de parche, issues recientes, advisories públicos y la página pública de Discussions.
- Comparación de cada parche contra el árbol actual de CHATSY v0.2.2 mediante inspección de código y contraste automatizado de líneas añadidas/eliminadas de los hunks.
- No se ejecutaron pruebas ni builds nuevos para esta auditoría; las conclusiones de aplicabilidad son de código y evidencia documental. Las pruebas de aceptación propuestas se enumeran para que EXTRA las implemente cuando el propietario autorice la corrección.
- La búsqueda de issues recientes es una muestra de alta señal; no sustituye un triage exhaustivo de los más de mil issues creados en el mes.

## 2. Estado oficial del upstream verificado

| Elemento | Evidencia verificada |
|---|---|
| Última release oficial | **v2.2.9**, publicada `2026-12-20T03:50:04Z` (creada `03:11:01Z`) — https://github.com/CherryHQ/cherry-studio/releases/tag/v2.2.9 |
| Tag/commit v2.2.9 | `v2.2.9` → `7ad25442d33eb358284edb2edba012f1143ef86c` |
| Tag/commit de referencia CHATSY | `v2.2.8` → `c7f224673d6e9e1e56344232308daee827d8091b` (`CHATSY_UPSTREAM_VERSION = '2.2.8'`) |
| Commits `v2.2.8...v2.2.9` | **12 commits**; incluye fixes de modelo, Nutstore, Unicode en knowledge, editor, markdown, API gateway, rich editor, perfil y release chore |
| Avisos de seguridad públicos del repositorio | 4 advisories críticos de 2025 (ver §3); no se localizaron avisos nuevos en la ventana revisada |
| PRs solicitados | Los 5 PRs están **merged en `main` el 2026-12-20**, pero **no forman parte del tag `v2.2.9`** (sus archivos no aparecen en `compare v2.2.8...v2.2.9`) |
| Estado de CHATSY v0.2.2 | `CHATSY_VERSION = '0.2.2'`, `CHATSY_APP_UPDATES_ENABLED = false`, `CHATSY_TELEMETRY_ENABLED = false`; evidencia local en `RELEASE_V022.md` y `PORTABLE_VALIDATION.md` |

Commits en `v2.2.8...v2.2.9` (resumen verificado):

- `d911b62e39` fix(renderer): backport selection fix for v2.2.9 (incluye cambios de EmojiPicker)
- `31021f0aac` chore(release): prepare v2.2.9
- `fd9d13e3ae` fix(rich-editor): match Turkish commands after default lowercasing (#27099)
- `984e6e0e54` fix(nutstore): read Link response header via Headers.get during directory pagination (#27227)
- `e32397f409` fix(knowledge): preserve Unicode in URL snapshot names (#25825)
- `cfba1d77a7` fix(editor): let Tab and Shift+Tab leave the table action menu (#26940)
- `3d56e66c2f` fix(markdown): accept uppercase and tab GFM task markers for $$ math (#27167)
- `178110b80b` fix(api-gateway): forward media-type-less PDF data URLs in Chat attachments (#27333)
- `6e0c52357f` fix(rich-editor): ignore stale image reads after closing or replacing upload (#27485)
- `ff7a6e39ed` fix(chat): honor explicit model selection when assistant has no bound model (#27775)
- `2613b8a2aa` fix(profile): keep the avatar emoji picker open when reopened (#28175)
- `7ad25442d3` chore(release): document v2.2.9 backports

## 3. Avisos de seguridad (GHSA/CVE)

Se consultó la lista pública de security advisories del repositorio upstream. Los cuatro avisos existentes son críticos, de 2025, y afectan versiones antiguas de Cherry Studio:

| Advisory | CVE | Severidad | Rango vulnerable | Resumen |
|---|---|---|---|---|
| GHSA-hh6w-rmjc-26f6 | CVE-2025-61929 | critical | `<1.6.4` | One-click on a specific URL to cause a command to execute |
| GHSA-gjp6-9cvg-8w93 | CVE-2025-54382 | critical | `1.5.1` | Cherry Studio RCE Vulnerability Disclosure |
| GHSA-8xr5-732g-84px | CVE-2025-54074 | critical | `v1.2.5-v1.5.1` | OS Command Injection during Connection with a Malicious MCP Server |
| GHSA-p6vw-w3p8-4g72 | CVE-2025-54063 | critical | `v1.4.8-v1.5.0` | One-click RCE through Custom URL Handling |

**Clasificación: ALREADY FIXED / NOT APPLICABLE por versión base.** CHATSY v0.2.2 se basa en Cherry Studio 2.2.8 (posterior a las versiones corregidas) y conserva los endurecimientos de protocolo/MCP documentados en `docs/chatsy/SECURITY.md` y `docs/chatsy/PORTABLE_VALIDATION.md`. Los riesgos residuales propios de CHATSY (A-06 gateway CORS, B-01 deep-link broadcast, B-02 secretos en renderer, dependencias heredadas) siguen registrados y **no** los resuelve ningún aviso upstream nuevo; cualquier cambio en esos vectores debe seguir el proceso de `../UPSTREAM_POLICY.md`. No se detectaron advisories públicos nuevos para 2026 en la ventana revisada.

## 4. Cambios v2.2.9: clasificación contra CHATSY v0.2.2

Evidencia de aplicabilidad: comparación de los hunks upstream con el código actual de CHATSY. La mayoría de los fixes de v2.2.9 **ya están presentes** en CHATSY v0.2.2 (coincidencia de líneas añadidas y ausencia de las líneas pre-fix eliminadas).

| Fix v2.2.9 (commit/PR) | Clasificación | Evidencia y observación |
|---|---|---|
| Honor explicit model selection when assistant has no bound model (#27775) | **ALREADY FIXED** | `src/main/ai/streamManager/context/PersistentChatContextProvider.ts` y `modelResolution.ts` contienen el comportamiento posterior al fix. |
| Nutstore `Headers.get('link')` (#27227) | **ALREADY FIXED** | `src/main/services/nutstore/NutstoreService.ts` ya usa `Headers.get`. |
| Unicode en nombres de snapshot URL de knowledge (#25825) | **ALREADY FIXED** | `src/main/features/knowledge/pipeline/sources/urlSnapshot.ts` coincide con el fix. |
| Tab/Shift+Tab en tabla del editor (#26940) | **ALREADY FIXED** | `src/renderer/components/RichEditor/components/ActionMenu.tsx` coincide con los hunks posteriores. |
| Marcadores GFM task con `$$` math (#27167) | **ALREADY FIXED** | `src/renderer/utils/remarkLatexMath.ts` contiene el fix. |
| PDF data URLs sin media-type en API gateway (#27333) | **ALREADY FIXED** | `src/main/features/apiGateway/adapters/converters/OpenAiMessageConverter.ts` contiene el fix. |
| Lecturas de imagen obsoletas en RichEditor (#27485) | **ALREADY FIXED** | `src/renderer/components/RichEditor/components/ImageUploader.tsx` contiene el fix. |
| Comandos turcos tras lowercasing (#27099) | **ALREADY FIXED** | `src/renderer/components/RichEditor/command.ts` contiene el fix. |
| Mantener selector de emoji abierto (#28175) | **ALREADY FIXED** | `src/renderer/components/UserProfileEditor.tsx` contiene el fix. |
| `d911b62e39`: EmojiPicker/`emojiData.ts` (backport de selección) | **REJECT** | Añade filtrado regional de emojis (`BLOCKED_EMOJI_IDS`, incluye la bandera de Taiwán) no descrito como fix funcional de CHATSY; no hay requisito de producto ni beneficio de seguridad/estabilidad para CHATSY. No se incorpora; si el propietario quisiera una política regional, debe decidirse explícitamente. |
| `electron-builder.yml` y metadatos de release upstream | **REJECT** | La configuración de empaquetado y release history de CHATSY es propia (portable, sin NSIS/SFX, 0.2.2). No se sobrescribe con la de upstream. |
| Traducciones/i18n upstream de v2.2.9 | **REJECT / no aplicar directamente** | CHATSY tiene su propio conjunto de 19 locales (incluye `es-mx`, `pt-pt`) y `pnpm chatsy:i18n:check`; cualquier texto nuevo debe adaptarse a los 19 locales. |

**Recomendación para EXTRA:** no portar v2.2.9 en bloque. No hay cambios de v2.2.9 pendientes de valor alto en CHATSY salvo el filtrado regional de EmojiPicker, que se rechaza por alcance. Mantener el registro de v2.2.9 como referencia upstream observada en `../UPSTREAM_TRACKER.md`.

## 5. Investigación de los 5 PRs solicitados

> Todos fueron fusionados en `main` el 2026-12-20 y no están contenidos en el tag `v2.2.9`.

### 5.1 PR #29148 — `fix(ai-messages): strip internal media envelope from unbound text-only tool replays`

- **Evidencia upstream:** https://github.com/CherryHQ/cherry-studio/pull/29148 · merge commit `3b5680ad96a61861bc7e12f948e5ef210ef8820e` · 4 archivos (2 fuente + 2 tests).
- **Problema original:** al reproducir historial con una llamada a herramienta sin herramienta vinculada y modelo solo texto, el AI SDK dejaba el resultado como JSON de texto y filtraba el sobre interno `<persisted_media>` con `image_ref`/`video_ref`/metadatos de medios. El PR normaliza esos outputs y compacta el sobre en `messageCapabilities.ts`, además de ajustar `messageRules.ts` y sus tests.
- **Aplicabilidad a CHATSY v0.2.2:** **REJECT (no aplica con el código actual).** CHATSY no contiene `normalizeUnformattedToolMediaOutputs` ni `hasPersistedToolMediaRef` (búsqueda en `src/main` y `src/shared` sin coincidencias); `messageCapabilities.ts` es anterior a esa ruta y `hydratePersistedToolMediaForModel` devuelve `T[]` en `messageRules.ts:432`, no un objeto con transformación de envelopes no vinculados. La ruta funcional que corrige el PR no existe en v0.2.2.
- **Archivos afectados si se adopta en el futuro:** `src/main/ai/messages/messageCapabilities.ts`, `src/main/ai/messages/messageRules.ts`, `src/main/ai/contextBuild/toolMediaStore.ts` (solo si se adopta el pipeline más nuevo), tests `messageCapabilities.test.ts` y `toolMediaStore.test.ts`.
- **Dependencias:** pipeline de replay de mensajes posterior a la base de CHATSY; no introducir de forma aislada.
- **Riesgos de regresión:** bajo si no se toca; si se adopta el pipeline nuevo, riesgo de alterar hidratación de medios y presupuesto de tokens.
- **Solución recomendada:** ninguna acción para v1.0.0. Revisar de nuevo solo si una futura integración upstream actualiza el pipeline de replay; en ese momento adaptar el PR y sus tests.
- **Pruebas de aceptación (si se revisita):** un mensaje con tool output no vinculado que contenga `image_ref`/`video_ref` dirigido a un modelo solo texto no debe incluir `persisted_media` ni base64; el texto del asistente debe permanecer; los tests de media store y capabilities deben pasar.
- **Prioridad:** ninguna (no hay bug aplicable).

### 5.2 PR #29098 — `fix(agents): keep Work reply when message references are dangling`

- **Evidencia upstream:** https://github.com/CherryHQ/cherry-studio/pull/29098 · merge commit `78b4eda4bc2fc416bf3442e30a91ec58b98c5468` · 24 archivos (2 fuente, 3 tests, 19 locales).
- **Problema original:** en sesiones “Work” con referencias colgantes de `modelId`/`contextId`, la persistencia de la respuesta fallaba con `FOREIGN KEY constraint failed`; la UI perdía la respuesta y reportaba un error genérico; el listener tampoco protegía el último error.
- **Aplicabilidad a CHATSY v0.2.2:** **ADAPTABLE — bug aplicable.** CHATSY conserva `upsertMessage` pre-fix en `src/main/data/services/AgentSessionMessageService.ts:3558-3630` (resuelve `existingRow?.contextId ?? …` y usa `modelId` sin validar referencias) y el `catch` pre-fix en `src/main/ai/streamManager/listeners/PersistenceListener.ts:143-184`. No existe `resolveExistingModelIdTx` en CHATSY. El flujo `defaultHandlersFor('Message', …)` sí está presente. CHATSY tiene 19 locales (`es-mx` y `pt-pt` adicionales respecto a los 18 del PR).
- **Archivos afectados:** `src/main/data/services/AgentSessionMessageService.ts`, `src/main/ai/streamManager/listeners/PersistenceListener.ts`, `src/renderer/i18n/locales/*.json` (19), `src/renderer/components/chat/messages/blocks/...` (consumo de la clave de error), tests `AgentSessionMessageService.test.ts`, `AgentSessionMessageBackend.test.ts`, `PersistenceListener.test.ts`, `ErrorBlock.test.tsx` (adaptar a rutas existentes).
- **Dependencias:** helpers `defaultHandlersFor`/`DataApiErrorFactory` ya existentes; esquema drizzle/SQLite de sesiones; claves i18n `turn.persist_failed` y nueva `error.turn.persist_missing_reference` (o equivalente CHATSY).
- **Riesgos de regresión:** altos si se oculta un error real de FK; el fallback debe aplicarse solo a referencias ausentes y conservar errores de integridad genuinos. Revisar contextos ramificados/checkpoints, rol `root` y actualización de mensajes existentes.
- **Solución recomendada:** portar/adaptar el PR: helper transaccional `resolveExistingModelIdTx` que convierte referencias ausentes en `null` (sin ocultar errores ajenos), fallback de `contextId` al contexto de rama cuando corresponda, y serialización segura del error del listener; añadir la clave i18n al conjunto completo de 19 locales y al bloque de error del renderer.
- **Pruebas de aceptación:** actualizar un mensaje cuyo `modelId` ya no existe no debe romper la respuesta (se conserva con `null`/fallback); un `contextId` colgante no provoca FK y el contexto válido de rama se usa si existe; un FK realmente inválido sigue fallando y se registra; un fallo de persistencia muestra mensaje localizado en `es-mx` y en los demás 18 locales; tests de `PersistenceListener`, backend y `ErrorBlock` pasan.
- **Prioridad:** **Alta** (estabilidad/pérdida de respuesta del asistente; candidato a corrección de estabilidad con autorización del propietario; no es seguridad crítica).

### 5.3 PR #29085 — `fix(mcp): stop rewriting third-party MCP pause reasons as circuit breaker`

- **Evidencia upstream:** https://github.com/CherryHQ/cherry-studio/pull/29085 · merge commit `7f60f8bc44c8e2a634f34b7a1ad12086689e3ca0` · 3 archivos (1 fuente, 2 tests).
- **Problema original:** el metadata de suscripciones MCP de terceros convertía `paused` en `circuit_open`/un motivo de “circuit breaker” al proyectar el modelo de lectura, ocultando que el usuario o el servidor habían pausado la suscripción.
- **Aplicabilidad a CHATSY v0.2.2:** **REJECT (no aplica).** `src/main/data/services/McpAutomationReadService.ts` de CHATSY no contiene `legacyReasonCode`, `lastErrorCode` ni la normalización de estados de suscripción del PR; solo hay un lector simple de `readMcpEventScheduleMetadata` (`status`, `lastError`, etc.) sin esa ruta. Tampoco existe la sección de UI/tests que consume el nuevo estado.
- **Archivos afectados si se adopta el modelo MCP más nuevo:** `src/main/data/services/McpAutomationReadService.ts`, `src/main/ai/mcp/events/McpEventSubscriptionService.ts`, `src/renderer/pages/agents/components/AgentRightPane/SessionMcpConnectorsSection.tsx` y tests.
- **Dependencias:** modelo de eventos MCP/suscripciones posterior a v0.2.2; no traer de forma aislada.
- **Riesgos de regresión:** nulos si no se aplica; si se adopta el modelo nuevo, riesgo de clasificar mal pausas legítimas o circuitos reales.
- **Solución recomendada:** ninguna acción en v0.2.2; revisar al adoptar futuras mejoras MCP.
- **Pruebas de aceptación (si se revisita):** una suscripción pausada por el usuario conserva motivo `paused`; solo el circuito real se presenta como `circuit_open`; las alertas de UI y locales correspondientes se actualizan.
- **Prioridad:** ninguna para v0.2.2.

### 5.4 PR #29053 — `fix(local-model): harden regional download fallback and surface source failures`

- **Evidencia upstream:** https://github.com/CherryHQ/cherry-studio/pull/29053 · merge commit `57f7c0bc2308c42c617e34d6544f50721e1d73c0` · 12 archivos (8 fuente/tests + docs).
- **Problema original:** los bundles de modelos locales fallaban de forma poco tolerante cuando un espejo regional respondía 404 o devolvía bytes corruptos; no se distinguía el error real de la fuente y la UI mostraba un error genérico. El PR hace “sticky” el orden de espejos por ejecución, reintenta el siguiente espejo ante fallo de verificación/HTTP, agrega un error tipado con detalle por archivo/fuente y lo propaga por IPC/UI.
- **Aplicabilidad a CHATSY v0.2.2:** **ADAPTABLE — bug aplicable.** `src/main/ai/localModel/acquisition/downloadEngine.ts` de CHATSY contiene `withMirrorFallback` pre-fix (líneas 31-48) y no tiene `LocalModelDownloadError` ni el detalle estructurado; `bundleDownload.ts` usa el orden fijo simple (`withMirrorFallback` por archivo) y `BundleInstaller.ts`, `LocalModelService.ts`, `useLocalModel.ts`, `LocalModelsSection.tsx`, `src/shared/ipc/schemas/localModel.ts` y `src/shared/data/presets/localModel.ts` existen con la forma pre-fix. El contraste de hunks da `addInChatsy` bajo y todas las líneas eliminadas presentes.
- **Archivos afectados:** `src/main/ai/localModel/acquisition/downloadEngine.ts`, `bundleDownload.ts`, `src/main/ai/localModel/installation/BundleInstaller.ts`, `src/main/ai/localModel/LocalModelService.ts`, `src/renderer/hooks/useLocalModel.ts`, `src/renderer/pages/settings/DependenciesSettings/LocalModelsSection.tsx`, `src/shared/ipc/schemas/localModel.ts`, `src/shared/data/presets/localModel.ts`, tests `downloadEngine.test.ts`, `bundleDownload.test.ts`, `BundleInstaller.test.ts`, `LocalModelsSection.test.tsx`, y `docs/dev/references/ai/local-models.md`.
- **Dependencias:** `electron.net.fetch`, esquema compartido de IPC, hooks/UI de DependenciesSettings; sin dependencias nuevas. Revisar `chatsy:i18n:check` si se añade texto visible; el PR upstream no declara nuevas claves i18n.
- **Riesgos de regresión:** reintentos duplicados o loops si el espejo responde con error de integridad; respetar `AbortSignal` y cancelación; no romper el peso de progreso; mantener compatibilidad con respuestas IPC antiguas si el renderer/main se actualizan juntos; no descargar desde URLs no verificadas.
- **Solución recomendada:** portar/adaptar el PR completo: error tipado con fuente/detalle, orden de espejos sticky y fallback tras fallo de verificación, propagación por schema IPC/UI hasta `LocalModelsSection`; conservar `sha256` obligatorio en Streaming verification y no aceptar archivos corruptos.
- **Pruebas de aceptación:** un primer espejo 404/corrupto y un segundo válido termina con éxito y conserva el orden en los archivos siguientes; si todos fallan, el error enumera las fuentes intentadas y el motivo; cancelar aborta inmediatamente sin recorrer espejos; un checksum inválido no se escribe en disco; la UI muestra el detalle en `es-mx`/`es-es`; los tests de `downloadEngine`, `bundleDownload`, `BundleInstaller` y `LocalModelsSection` pasan.
- **Prioridad:** **Media-Alta** (descargas de modelos locales; sin impacto de credenciales; candidata a corrección de estabilidad si el propietario lo aprueba).

### 5.5 PR #29099 — `fix(mcp): publish resource preview refresh failure as accessibility status update`

- **Evidencia upstream:** https://github.com/CherryHQ/cherry-studio/pull/29099 · merge commit `cf7f87550a5a8408eb5d003daa50c97c1e252372` · 2 archivos (componente y test).
- **Problema original:** si una vista previa MCP ya cargada fallaba al refrescarse, el aviso de error se renderizaba condicionalmente y los lectores de pantalla no anunciaban el cambio; el PR mantiene una región `role="status" aria-live="polite"` y conserva/prioriza el contenido anterior.
- **Aplicabilidad a CHATSY v0.2.2:** **INVESTIGATE (no aplicar directo).** `src/renderer/pages/extensions/mcp/McpResourcePreview.tsx` sí existe, pero su lógica es anterior/diferente: usa `failed ? <Alert error> : !preview ? <Spinner> : …` (líneas 84-100), sin estado `refreshFailed` ni conservación de vista previa en fallo de refresh. El PR asume un modelo de estados que CHATSY no tiene; portarlo literal no compila. Sí existe una carencia de accesibilidad al anunciar errores de carga/refresco.
- **Archivos afectados:** `src/renderer/pages/extensions/mcp/McpResourcePreview.tsx`, test `src/renderer/pages/extensions/mcp/__tests__/McpResourcePreview.test.tsx` (confirmar si existe o crearlo).
- **Dependencias:** `@cherrystudio/ui` Alert/Spinner, `useTranslation`; sin dependencias nuevas.
- **Riesgos de regresión:** UI de recursos MCP, doble anuncio de estado, pérdida de contenido ante refresh fallido; requiere decisión de UX sobre conservar el preview anterior.
- **Solución recomendada:** investigar primero con una prueba visual/lector de pantalla; si se aprueba, adaptar el PR implementando una región live persistente y definiendo explícitamente si un fallo de refresh conserva el contenido previo (como upstream) o muestra error; no copiar el patch literal.
- **Pruebas de aceptación:** el cambio de carga→contenido anuncia estado una sola vez; un fallo inicial anuncia error accesible; un fallo de refresh conserva el contenido previo y anuncia “no se pudo actualizar”; reintentar limpia el estado; tests de componente + revisión manual con lector de pantalla.
- **Prioridad:** **Baja-Media** (accesibilidad, no bloqueante; candidato a backlog de estabilidad/UX).

## 6. Hallazgos adicionales de seguridad y estabilidad (Issues/PRs/Discussions)

### 6.1 CRÍTICO — Enmascarado de credenciales en logs (PR upstream #29003 + QA issues #29176/#29175/#29177)

- **Clasificación:** **ADAPT — Seguridad alta prioridad; recomendado para revisión del propietario dentro de v1.0.0 (Seguridad/estabilidad).**
- **Evidencia upstream:**
  - PR #29003 `fix(logger): mask credential-shaped strings in the log transport` (merged 2026-12-19, https://github.com/CherryHQ/cherry-studio/pull/29003) añade `maskSecretTokens` a `sanitizeLogValue` y al mensaje de archivo; también amplía `SECRET_TOKEN_PATTERNS` con Google API key y JWT.
  - Issues QA abiertos del 2026-12-20 contra `main @ 3b5680ad96` (post-PR #29003): [#29176](https://github.com/CherryHQ/cherry-studio/issues/29176) Basic auth en texto plano en logs; [#29175](https://github.com/CherryHQ/cherry-studio/issues/29175) enmascarado inconsistente de argumentos string; [#29177](https://github.com/CherryHQ/cherry-studio/issues/29177) el enmascarado Bearer se come el espacio siguiente (`Bearer de****2345response status 403`).
- **Problema original:** el transporte de logs escribía credenciales en texto libre (API keys, Bearer/Basic, PEM) porque solo había redacción por nombre de clave en call sites; incluso la solución upstream quedó incompleta según los QA issues.
- **Confirmación de aplicabilidad a CHATSY v0.2.2:** **aplicable y más amplio.** En `src/main/core/logger/LoggerService.ts`:
  - `sanitizeLogValue` (líneas 79-91) solo redacta por nombre de clave; los strings libres se devuelven sin cambios.
  - `fileMessage` (línea 316) se escribe sin enmascarar; `redactSecretText` solo se aplica a errores (`safeErrorText`/`toSafeError`, líneas 54-77), no a strings arbitrarios.
  - `src/shared/utils/redaction.ts` define `SECRET_TOKEN_PATTERNS` y `redactSecretTokens`, pero `LoggerService` no los usa; el patrón `bearer-token` termina en `(?:\s|$)` y `redactSecretTokens` lo sustituye por `<redacted>`, reproduciendo el bug #29177 si se activa sin corrección. `Basic` no está en `SECRET_TOKEN_PATTERNS` (solo en `redactSecretText`, no aplicado al transporte).
  - `SECURITY.md`/`PRIVACY.md` deben matizarse: “redacción de claves sensibles” no equivale aún a enmascarado de tokens en texto libre.
- **Archivos afectados:** `src/main/core/logger/LoggerService.ts`, `src/shared/utils/redaction.ts`, tests `LoggerService.test.ts`, `redaction.test.ts`; opcionalmente `src/main/core/diagnostics` si exporta logs; documentación `SECURITY.md`, `PRIVACY.md`.
- **Dependencias:** `winston` actual, `@shared/utils/redaction`; sin paquetes nuevos (implementar con utilidades propias).
- **Riesgos de regresión:** sobre-redacción de logs útiles (tokens de uso `promptTokens`/`completionTokens` deben permanecer); preservar espacios y texto de estado HTTP; no romper errores/stack; rendimiento de regex sobre cada string; no exponer la clave en dev console si se decide enmascarar solo archivo; coordinación con exportación de diagnósticos.
- **Solución recomendada:** portar el enfoque de #29003 adaptado y **corregir los tres QA issues**: aplicar enmascarado de tokens en todo string que llegue al transporte de archivo (`fileMessage`, metadata, `rest`, `context`, errores); cubrir Basic, Bearer, JWT, Google `AIza…`, `sk-…`, PEM, `key=value`, pero conservar separadores/espacios y texto de estado; decidir si dev console también se enmascara (recomendado para privacidad); añadir pruebas de QA sintéticas y no incluir valores reales.
- **Pruebas de aceptación:** logs con `Authorization: Basic <sintético>` no contienen el valor original ni en `message`, `data`, `context` o `stack`; `Bearer <sintético> response status 403` conserva espacio y “response status 403” con token enmascarado; dos argumentos string en la misma línea se enmascaran de forma consistente; JWT/`AIza`/`sk-`/PEM se enmascaran; campos `promptTokens`/`completionTokens` no se alteran; tests existentes de `LoggerService`/`redaction` pasan.
- **Prioridad:** **Crítica (seguridad)**; no implementada en esta misión. Recomendar al propietario autorizar una corrección de seguridad separada/prioritaria, ya que la auditoría de seguridad de v1.0.0 la requiere.

### 6.2 ALTA — Instalación de agentes binarios sin SHA-256 obligatorio (PR abierto #29021)

- **Clasificación:** **ADAPT — Seguridad alta prioridad; candidato a corrección de seguridad v1.0.0.**
- **Evidencia upstream:** https://github.com/CherryHQ/cherry-studio/pull/29021 (abierto, no mergeado; autor GeorgeDong32; 2026-12-20). El cuerpo reporta 37 de 149 entradas binarias del registro público sin `sha256`; el registro remoto es un JSON sin firmar/pinnear.
- **Problema original:** `installBinaryAgent` solo comparaba el digest si `recipe.sha256` existía; el esquema Zod lo declara opcional. Una entrada de registro sin digest se descargaba, extraía y publicaba sin integridad.
- **Confirmación de aplicabilidad a CHATSY v0.2.2:** **aplicable.** `src/main/services/cliHost/installBinary.ts:77` tiene exactamente `if (recipe.sha256 && checksum !== recipe.sha256.toLowerCase())`; `installRecipe.ts:13-16` declara `sha256: z.string().regex(...).optional()`. `LocalAgentInstallService.ts:67,854-858` descarga el registro remoto `https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json` (JSON público sin firma) y resuelve recetas binarias; los presets `devin`/`cortex-code` pueden usar esa vía.
- **Archivos afectados:** `src/main/services/cliHost/installBinary.ts`, `src/main/services/cliHost/installRecipe.ts` (posible validación de entradas), tests `src/main/services/cliHost/__tests__/installBinary.test.ts` y `installRecipe.test.ts`, `docs/dev/references/ai/local-agent-runtime.md`.
- **Dependencias:** fetch/streaming y extracción ya existentes; sin paquetes nuevos. Decidir política para presets afectados (fallar instalación hasta que publicadores añadan digest; no relajar el requisito).
- **Riesgos de regresión:** instalaciones de agentes construidos cuyo registro no tenga digest fallarán con error explícito; la extracción segura (zip-slip/symlink/límite 2 GB) ya existe y debe conservarse; no romper desinstalación/upgrade (el PR mantiene el esquema permisivo a propósito).
- **Solución recomendada:** portar el PR: rechazar la instalación antes de mkdir/fetch/chmod si falta `sha256`; comparar siempre cuando exista; documentar que el registro remoto es no confiable y que futuros catálogos deberán firmarse; añadir verificación de que el digest nunca se omita para nuevas instalaciones.
- **Pruebas de aceptación:** receta binaria sin `sha256` falla antes de crear directorios/descargar con error “Agent registry entry has no SHA-256”; digest incorrecto falla sin publicar binario; digest correcto instala; uninstall sigue funcionando para entradas sin digest; tests de `installBinary`/`installRecipe` actualizados pasan.
- **Prioridad:** **Alta (seguridad)**; requiere decisión del propietario sobre impacto en presets; no implementada aquí.

### 6.3 MEDIA — MCP tools ausentes en sesiones `pi-durable` (issue v2.2.8 #28779, PR abierto #28796)

- **Clasificación:** **INVESTIGATE (upstream PR abierto, no mergeado; aplicable al código v2.2.8 de CHATSY).**
- **Evidencia upstream:** https://github.com/CherryHQ/cherry-studio/issues/28779 (v2.2.8, Windows 11, `pi-durable`) · PR https://github.com/CherryHQ/cherry-studio/pull/28796 `fix(agent): refresh pi-durable MCP tools after cache recovery` (abierto, no mergeado).
- **Problema original:** una sesión de agente `pi-durable` vinculada a un servidor MCP Streamable HTTP sano recibía las instrucciones pero cero herramientas; el catálogo cacheaba el fallo 30 s, el bridge enumeraba herramientas una sola vez e ignoraba `tools/list_changed`, y las sesiones no se reconciliaban al actualizar catálogo/config.
- **Confirmación de aplicabilidad:** CHATSY contiene todos los archivos fuente afectados (`McpCatalogService.ts`, `AgentSessionRuntimeService.ts`, `runtime/piDurable/DurableBackend.ts`, `DurableBackend.ts`, `durableMcp.ts`, `durableDesktop.ts`, etc.) y el contraste de hunks muestra estado pre-fix en la mayoría (p. ej. `DurableBackend.ts` 0/11 añadidos presentes, 6/6 eliminados; `durableMcp.ts` 18/64 añadidos, 27/28 eliminados). No se localizó una corrección CHATSY equivalente.
- **Archivos afectados:** los 13 archivos fuente/tests listados en el PR (principalmente `src/main/ai/mcp/McpCatalogService.ts`, `src/main/ai/agentSession/AgentSessionRuntimeService.ts`, `src/main/ai/runtime/agentMcpServers.ts`, `src/main/ai/runtime/piDurable/*`), además de tests `durableMcp`, `McpCatalogService`, `McpRuntimeService`, `AgentSessionRuntimeService`.
- **Dependencias:** runtime `pi-durable`/ACP y catálogo MCP; cambio amplio con posible conflicto con personalizaciones CHATSY (agent session, MCP connectors). Requiere rebase cuidadoso, no merge ciego.
- **Riesgos de regresión:** reconexiones innecesarias, romper el contrato de arranque no bloqueante, filtrar herramientas deshabilitadas, cambios de firma/protocolo de conexión duradera; PR upstream aún abierto y sin evidencia de merge.
- **Solución recomendada:** mantener en **INVESTIGATE** hasta que upstream lo fusione/estabilice; pedir a NOVA revisión de compatibilidad y preparar adaptación si el propietario prioriza la corrección de sesiones agente. No implementar en MISSION 014 sin autorización expresa.
- **Pruebas de aceptación (si se adopta):** servidor Streamable HTTP sano expone sus 5 herramientas en sesión nueva y existente; `tools/list_changed` refresca el registro en vivo sin reiniciar; corregir config limpia backoff 30 s; limpieza de caché no hace warm-up ni reconexión eager; herramientas deshabilitadas quedan filtradas; pruebas del PR y suites MCP/agent pasan.
- **Prioridad:** **Media** (estabilidad; no crítica de seguridad).

### 6.4 Referencia futura — Firma de artefactos/catálogos de plugins (PR abierto #28677)

- **Clasificación:** **INVESTIGATE / referencia de diseño para Native Updater.**
- **Evidencia upstream:** https://github.com/CherryHQ/cherry-studio/pull/28677 `feat(plugin-signing): sign release assets and advance verified catalogs offline` (abierto; JWS detached, separación de roles de claves, verificación offline de catálogo y expiración/revocación/retención de piso de seguridad).
- **Aplicabilidad:** no es una dependencia directa de CHATSY v0.2.2 (plataforma de plugins distinta), pero sus principios refuerzan el contrato del Native Updater: firmar manifiestos/artefactos, separar claves por rol, verificar offline contra claves públicas fijadas, y no exponer credenciales en runtime. Ver `NATIVE_UPDATER_SPEC.md`.
- **Prioridad:** **Baja / referencia** (sin adopción de código en esta misión).

### 6.5 Otros reportes de usuarios y Discussions

- **Issue #28604** “Unable to back up in the latest version” (v2.2.8; cerrado 2026-12-18): causa raíz ambiente — otro proceso (Edge) bloqueaba archivos de datos; el backup lite funcionaba. **Clasificación: REJECT (no es bug de código)**; añadir nota de solución de problemas en guía de usuario (cerrar apps que tengan abierta la carpeta de datos antes de backup completo). Actualmente la documentación Windows recomienda cerrar la app/copia; ampliar con este caso si el propietario lo desea.
- **Discussions recientes (muestra de la página pública, 26 enlaces):** predominan promoción de MCP/Skills de terceros, guías de configuración de proveedores, peticiones de grupos anidados de asistentes (#27951, #27970), memoria global (#26794), respuestas multi-modelo (#28082), refresh de directorio de KB (#12093), conservar texto detenido al cambiar de asistente (#28392) y un reporte de fallo de arranque tras actualización (#23897). Ninguno modifica el alcance congelado v1.0.0; se registran como señales de comunidad/backlog futuro, no como compromisos.
- **Issues/PRs recientes adicionales:** #29122/#29087/#29068/#29095 corresponden a los bugs corregidos por los PRs #29148/#29098/#29085/#29099; no requieren acción aparte. #29176/#29175/#29177 tratados en §6.1.

## 7. Resumen de recomendaciones para EXTRA (sin implementar en esta misión)

| ID | Tema | Clasificación | Prioridad | Destinatario / condición |
|---|---|---|---|---|
| R-01 | Log masking: PR #29003 + QA #29176/#29175/#29177 | **ADAPT** | **Crítica (seguridad)** | Requiere autorización del propietario; candidato de seguridad v1.0.0 |
| R-02 | SHA-256 obligatorio en instalación binaria de agentes (PR #29021) | **ADAPT** | **Alta (seguridad)** | Requiere decisión del propietario por presets sin digest |
| R-03 | PR #29098 persistencia con referencias dangling | **ADAPT** | **Alta (estabilidad)** | Candidato a ventana de estabilidad v1.0.0 con autorización |
| R-04 | PR #29053 fallback de espejos de modelos locales | **ADAPT** | **Media-Alta (estabilidad)** | Autorización del propietario; archivos pre-fix confirmados |
| R-05 | Issue #28779 / PR #28796 MCP en pi-durable | **INVESTIGATE** | **Media (estabilidad)** | PR upstream abierto; no portar sin merge/estabilización |
| R-06 | PR #29099 accesibilidad de preview MCP | **INVESTIGATE** | **Baja-Media** | Componente divergente; requiere decisión UX/a11y |
| R-07 | PR #29148 sobre de medios en tool replay | **REJECT (no aplica v0.2.2)** | Ninguna | Revisar solo si se adopta el pipeline nuevo |
| R-08 | PR #29085 pausa MCP/circuit breaker | **REJECT (no aplica v0.2.2)** | Ninguna | Revisar si se adopta modelo MCP nuevo |
| R-09 | Fixes v2.2.9 (10) | **ALREADY FIXED** | Ninguna | Evidencia de contraste de código |
| R-10 | EmojiPicker regional v2.2.9 `d911b62e39` | **REJECT** | Ninguna | Política regional no aplicable a CHATSY |
| R-11 | PR #28677 firma de plugins/catálogos | **INVESTIGATE / referencia** | Baja | Referencia de diseño para Native Updater |
| R-12 | Issue #28604 backup bloqueado por proceso externo | **REJECT (causa ambiente)** | Baja | Nota de troubleshooting en guía de usuario |

**Nota de gobierno:** las correcciones R-01 a R-04 son recomendaciones técnicas; no amplían por sí mismas el alcance funcional v1.0.0. El propietario debe decidir explícitamente cuáles entran como correcciones de seguridad/estabilidad antes de que EXTRA las implemente. Los PRs upstream no se mergean automáticamente y cualquier adaptación debe conservar las atribuciones AGPL de Cherry Studio y registrar su trazabilidad en `../UPSTREAM_TRACKER.md`.
