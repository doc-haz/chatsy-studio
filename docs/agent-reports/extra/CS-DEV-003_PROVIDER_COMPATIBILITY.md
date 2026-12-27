# CS-DEV-003 — PROVIDER COMPATIBILITY

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-27<br>
**Estado:** implementación local completada; sin push, merge, release ni asignación de versión<br>
**DICTAMEN:** **APPROVED WITH LIMITATIONS**

Se adaptaron selectivamente **U03-01…U03-05** desde Cherry Studio v2.2.12 sobre el baseline de integración `ec7b272735c7d909c1bfd521be7283e8f587ca61` (entrega CS-DEV-002B, versión 0.4.1). U03-05 se limitó al slice seguro de producto y no importó los parches SDK/lockfile del commit completo. La observación adicional sobre modelos de generación de imágenes sin icono de capacidad se resolvió en un commit independiente (`f2506743f8`). La aprobación cubre la implementación local, las pruebas focalizadas, el typecheck, el build Electron-Vite y la evidencia adjunta; no declara validación con proveedores comerciales reales ni sustituye una prueba interactiva Electron.

## 1. Entorno y trazabilidad

| Elemento | Verificación |
|---|---|
| Repositorio y remotos | `C:\Azuara\Chatsy Studio`; `origin=https://github.com/doc-haz/chatsy-studio.git`; `upstream=https://github.com/CherryHQ/cherry-studio.git`. |
| Worktree de trabajo | `C:\Azuara\Chatsy Studio-DEV-EXTRA-P03`; ruta y rama nuevas verificadas ausentes antes de crearlo desde `C:\Azuara\Chatsy Studio-INTEGRATION`. |
| Rama | `feature/cs-dev-003-provider-compatibility`; sin seguimiento remoto, push ni merge. |
| Baseline | `ec7b272735c7d909c1bfd521be7283e8f587ca61` (`docs(chatsy): record CS-DEV-002B work runtime resilience delivery`, versión 0.4.1). No se usó el checkout activo, `main`, `chatsy-development` ni una rama de versión como baseline. |
| Entorno local | Windows x64; Node `v26.15.1` y pnpm `12.6.0` locales. `pnpm install --frozen-lockfile --prefer-offline` en el worktree nuevo, sin instalación global y sin cambios en `package.json` ni `pnpm-lock.yaml` (`.context/verification/cs-dev-003/pnpm-install.log`). |
| Hooks | `pre-commit` vía `prek`: Oxfmt, Oxlint y Bilingual pairing en verde en los seis commits de implementación; no se omitió ningún hook (`commit-*.log`). |
| Preservación | No se modificaron `C:\Azuara\Chatsy Studio`, `C:\Azuara\Chatsy Studio-INTEGRATION` ni los worktrees anteriores P01/P02A/P02B. P01/P02A/P02B se conservan; U06-01 sigue diferido; no se inició P04/P05; no se tocaron CHATSY CLOUD, MAIN ni la versión 0.4.1. |
| Referencia upstream | Cherry Studio `v2.2.12 = 947ccd131c09475d56b60d5c42ef23fd3d114d59`; matriz selectiva `U03-01…U03-05` de `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md`. Sin notas/documentación upstream no solicitada ni actualización de dependencias. |
| Evidencia | `.context/verification/cs-dev-003/` (ignorado por Git), con diffs upstream/aplicación, logs de pruebas, builds, typecheck, lint, i18n, hooks, metadatos y manifiesto SHA-256. |

### 1.1 Commits de implementación

El HEAD de implementación es `f2506743f83901115e2927d469142d9a290865c5`. El commit documental es el HEAD final y su SHA, junto con el estado limpio del worktree, queda en `.context/verification/cs-dev-003/final-state.txt`.

| Unidad | Commit CHATSY | Resumen |
|---|---|---|
| U03-02 | `f9eacd3daba3004a26ae11d240ca9be4bdffaef1` | Normalización de endpoints, esquemas de herramientas y niveles de esfuerzo/razonamiento (incluye registro de proveedores). |
| U03-04 | `606b1fd9bb046b368c9be27f16c073ecb22af2ed` | Identidad de preset preservada en proveedores copiados para temperatura, `/no_think` OVMS y `enable_thinking`. |
| U03-03 | `490a4f91076edef7c712aa41978eb3f8c60b4e22` | IDs de razonamiento con namespace, conversión de tokens en el primer body, presupuesto Anthropic y rechazo local de thinking adaptativo con `budget_tokens`. |
| U03-01 | `bc632e96c76f3281cf72db71809ac51553dd3dec` | Dialecto `developerRole` respetado y fallback acotado de rol `developer` en Chat/Responses y DeepSeek Harness. |
| U03-05 | `d9d99c5a203dc35ce18a59a05177b7d677bf9932` | Slice seguro Responses: normalizador SSE, errores planos y opciones/citas del gateway; sin parches SDK ni lockfile. |
| Observación de icono de imagen | `f2506743f83901115e2927d469142d9a290865c5` | Icono de capacidad propio para `image-generation` declarado, distinto de visión, y corrección de etiqueta es-MX de visión. |
| Documentación | Commit documental separado | Este informe, informe de adaptación upstream y manifiesto SHA-256. |

Los seis commits de implementación suman **91 archivos** y **+3590/−168** respecto del baseline (`commits.txt`, `files-changed.txt`). No hay migraciones de datos, dependencias nuevas ni cambios de versión.

## 2. Adaptación upstream resumida

El detalle por unidad y por commits upstream está en `docs/agent-reports/extra/CS-DEV-003_UPSTREAM_ADAPTATION.md`.

| Unidad | Clasificación | Resultado |
|---|---|---|
| U03-01 | ADAPT | Aplicado en `bc632e96c7`. El dialecto explícito `dialect.developerRole` manda; los proveedores custom/copiados sin dialecto usan `system`/`instructions` por defecto y los del sistema conservan su comportamiento. El reparado reactivo cubre 400/422 de rol `developer` en Chat y Responses con detección estructurada y presupuesto acotado; no reintenta errores ajenos, abortos ni rutas externas del gateway. DeepSeek Harness propaga `compat.supportsDeveloperRole`. Pruebas main, gateway y aimock en verde. |
| U03-02 | ADOPT/ADAPT | Aplicado en `f9eacd3dab`. Endpoint con detección anclada a `http(s)://` y sin distinguir mayúsculas; schemas portables (mapas `dependencies`, `$id` inválido, `additionalProperties: {}` vacío, poda de `pattern` sin mutar el original); niveles Gemini normalizados desde enum/numérico/centinela; nombres base de razonamiento normalizados para prefijos y sufijos de listado. Pruebas focalizadas main y provider-registry en verde. |
| U03-03 | ADAPT | Aplicado en `490a4f9107`. IDs con namespace usan el último segmento; la conversión a `max_completion_tokens` se aplica al primer body si existe `max_tokens`; Anthropic resta el presupuesto por defecto de 1024 al calcular `maxOutputTokens`; el envelope adaptativo con `budget_tokens` falla localmente antes de red con clave `error.adaptive_thinking_budget` en los 19 catálogos main. La prueba upstream de CherryAI se adaptó a la política CHATSY que lo deshabilita. |
| U03-04 | ADAPT | Aplicado en `606b1fd9bb`. `matchesPreset` usa `presetProviderId` en reglas de temperatura DashScope/Zhipu, sufijo `/no_think` de OVMS y gate `enable_thinking`. No se incorporó el commit de OAuth Copilot (`af53aba…`). |
| U03-05 | ADAPT (slice seguro) | Aplicado en `d9d99c5a20`. Sólo producto: `responsesSseNormalizer.ts` conectado al endpoint Responses, normalización de frames SSE vacíos/`type` desde cabecera, extracción de errores planos `{ code, message }`, opciones `tool_choice`/paralelo/resumen y citas deduplicadas en el gateway. Se excluyeron parches `@ai-sdk/*` y `pnpm-lock.yaml`/workspace. Pruebas main y shared en verde. |
| U03-06 / U03-07 | DEFER (fuera de alcance) | No incorporados; pertenecen a tránsito posterior según la evaluación selectiva. |
| U06-01 | DEFER | No aplicado por mandato; conserva los conflictos de `AiService.ts`/`prepareGatewayMessage.ts` y el desajuste SDK `0.3.350` frente a `0.3.355`/parche regenerado. |

## 3. Detalle de comportamiento por unidad

### 3.1 U03-01 — dialecto `developer` y fallback acotado

- `buildAgentParams.ts` calcula `developerRoleAllowed` con `endpointDisablesDeveloperRole`: si `endpointConfigs[endpointType].dialect.developerRole` está declarado, ese valor manda; si falta, los proveedores no-sistema (custom/copiados) quedan con `false` y los del sistema conservan su default nativo. Para Chat/Responses de proveedores OpenAI-compatible con dialecto deshabilitado se fija `openai.systemMessageMode: 'system'` sin pisar una opción explícita ya establecida. Las instrucciones de Responses para GPT-6.2+ dejan de usar `developer` cuando el dialecto está deshabilitado.
- `responsesDeveloperRoleRetry.ts` se generaliza a `developerRoleRetry(maxRetries, { labelClaudeCodeRuntimeContext })`. Reconoce rechazos de rol `developer` con detalles estructurados (`loc` de `messages`/`input`) y mensajes de error representativos, acepta 400 y 422, repara `systemMessageMode: 'system'` en Chat y reubica mensajes de sistema en `instructions`/turnos posteriores en Responses. Sólo se activa si el body contiene realmente `role: 'developer'`, la URL termina en `/chat/completions` o `/responses`, y el error es de rol; abortos, errores ajenos y reintentos agotados no se reparan.
- `createRetryableWrap.ts` usa el nuevo retry con `requestRepairRetries`; `AiService.ts` pasa `labelClaudeCodeRuntimeContext: Boolean(request.replayProviderState)` en vez del antiguo flag exclusivo de Responses. El contexto de runtime Claude Code sólo se etiqueta cuando corresponde; el gateway externo no recibe reparaciones que no le pertenecen.
- `DeepSeekHarnessService`/`config` proyectan `supportsDeveloperRole` al bloque `compat` del modelo administrado sólo para protocolos `openai-completions`/`openai-responses`, y lo retiran al cambiar a otro protocolo.
- Se importaron las pruebas upstream de `createRetryableWrap`, `DeepSeekHarnessService`, `config`, `buildAgentParams` y el test de integración con `@copilotkit/aimock` (`developerRoleFallback.aimock.integration.test.ts`), además de la cobertura de gateway en `anthropicAgent.integration.test.ts`. No fue necesario importar el helper `tests/helpers/ai/aimockServer.ts`, ausente en el baseline.

### 3.2 U03-02 — endpoints, schemas y esfuerzo

- `providerEndpoint.ts`: `providerChatBaseUrl` reconoce sólo `http://`/`https://` reales (insensible a mayúsculas) en vez de cualquier cadena que empiece por `http`, evitando duplicar `https://` o dejar inválida una URL sin esquema.
- `toolSchema.ts`: `hasSchemaResourceId` trata un `$id` no parseable como identidad cerrada en lugar de lanzar; `dependencies` se recorre como mapa de schemas; la poda de `pattern` no muta el schema original y conserva propiedades de objeto/predicados.
- `toolSchemaCompatibility.ts`: los mapas se construyen con `Object.defineProperty` para no romper claves como `__proto__`; se elimina `additionalProperties: {}` vacío y se conservan `additionalProperties: false` y objetos con claves reales.
- `providerOptionsMapper.ts` y `GeminiMessageConverter.ts`: `thinkingLevel` admite números ProtoJSON (0 centinela, 1 low, 2 medium, 3 high, 4 minimal) y normaliza mayúsculas/espacios; los valores desconocidos se dejan pasar para que los valide el SDK; el centinela `thinking_level_unspecified` se omite.
- `packages/provider-registry`: `normalizeReasoningBaseName` unifica la normalización de prefijos/sufijos de listado (`:free`, `(free)`, `:cloud`) y Fireworks `1p5 → 1.5` entre familias, dialectos wire y membresía de razonamiento. La prueba `reasoningControls.test.ts` cubre los alias.

### 3.3 U03-03 — razonamiento con namespace y presupuestos Anthropic

- `packages/ai-sdk-provider/src/reasoningModelTransform.ts`: los IDs OpenAI de razonamiento se detectan por el último segmento tras `/` y, si existe, tras `:` (p. ej. `external/gpt-5.6-luna`, `openai:gpt-6.1-sol`), sin tocar nombres excluidos.
- `customParamsFetch.ts`: la conversión `max_tokens` → `max_completion_tokens` se dispara siempre que el body combinado conserve `max_tokens` (incluido el primer body custom), y la clave de caché separa el ámbito Anthropic.
- `buildAgentParams.ts`: `resolveEffectiveThinkingBudget` contabiliza el presupuesto por defecto de 1024 que `@ai-sdk/anthropic` suma a `max_tokens` cuando `thinking.type === 'enabled'` omite `budgetTokens` (sólo para `anthropic-messages`), evitando exceder el máximo solicitado.
- Para `anthropic-messages`, un envelope `thinking.type === 'adaptive'` con `budget_tokens` se rechaza localmente antes de red con `InvalidAdaptiveThinkingBudgetError` y el mensaje localizado `error.adaptive_thinking_budget`; no se envía ninguna petición. Los protocolos ajenos permanecen intactos.
- `chatBodyRetry.ts` lee el mensaje de errores planos del body (hasta 16 KiB) para detectar rechazos de `max_tokens`/`max_completion_tokens` aunque `error.data` no exista, sin registrar el cuerpo crudo.
- Se añadió `error.adaptive_thinking_budget` a los 19 catálogos de `src/main/i18n/locales`, con es-MX/es-ES verificados. La prueba `reasoningModelTransform.test.ts` adapta la ruta CherryAI al rechazo explícito `ModelUnavailableError: CherryAI is disabled in CHATSY STUDIO.`.

### 3.4 U03-04 — identidad de preset en proveedores copiados

- `stripUnsupportedModelParams` recibe el `Provider` además del `Model` y usa `matchesPreset(provider, …)` para las reglas DashScope/Qwen (normalización de temperatura) y Zhipu/GLM-5.1 (clamp), de modo que una copia con `presetProviderId` conserva la misma política que el preset original.
- El feature `no-think` usa `matchesPreset(provider, 'ovms')` para añadir `/no_think` con herramientas MCP.
- `isSupportEnableThinkingProvider` usa `matchesPreset(provider, id)` para la lista Ollama/LM Studio/NVIDIA/GPStack; una copia mantiene la restricción y un proveedor custom real no hereda política ajena.
- Las pruebas cubren proveedores copiados de DashScope, Zhipu, OVMS y Qwen, y confirman que los parámetros explícitos siguen ganando.

### 3.5 U03-05 — slice seguro de compatibilidad Responses

- Nuevo `src/main/ai/utils/responsesSseNormalizer.ts`: sólo actúa sobre respuestas `text/event-stream` exitosas; conserva el resto sin tocar. Procesa bloques SSE a través de límites de chunk (`TextDecoder` con streaming), descarta frames `data:` vacíos, preserva `: keepalive` y `[DONE]`, y cuando una cabecera `event:` declara un tipo ausente en el JSON lo rellena sin sobrescribir `type` existentes. Un cuerpo no JSON queda intacto. Se conecta en `provider/config.ts` únicamente para `ENDPOINT_TYPE.OPENAI_RESPONSES`.
- `providerError.ts`: `extractProviderErrorFromValidationValue` desenvuelve también payloads planos `{ code, message }` (código string o entero, mensaje string) y rechaza envelopes de eventos `response.*` para no confundir eventos normales con errores; los wrappers `{ error: {...} }` siguen funcionando igual.
- `OpenAiResponsesMessageConverter.ts` conserva `tool_choice` (`auto`/`none`/`required`/función concreta), `parallel_tool_calls` y `reasoning.summary` en las opciones de streaming/generación.
- `AiSdkToOpenAiResponsesSse.ts` convierte chunks `source-url` en anotaciones `url_citation` deduplicadas por URL, asociándolas al último ítem de texto o pendientes para el siguiente, sin perder anotaciones nativas ni texto.
- **Exclusiones deliberadas del commit upstream `6e4a8fbf7b23bc3310e5a50ce629b88924a645c2`:** no se importaron `patches/@ai-sdk__open-responses@1.0.34.patch`, `patches/@ai-sdk__openai@3.0.149.patch`, `patches/@ai-sdk__xai@3.0.126.patch`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` ni los cambios de pruebas/helpers ajenos al slice. El commit upstream completo mueve ~7.8k líneas y queda para un tránsito separado si COMMAND lo decide.

## 4. Observación adicional — modelos de generación de imágenes sin icono

### 4.1 Diagnóstico

`UI_CAPABILITY_TAGS` ya incluía `MODEL_CAPABILITY.IMAGE_GENERATION`, pero `MODEL_DISPLAY_CAPABILITY_TAGS` (la lista que alimenta los iconos/filtros de modelos) no lo incluía y `ModelTag` no tenía componente para ese tag. En el catálogo del baseline hay 159 filas con `image-generation`; varias de ellas (p. ej. modelos texto-a-imagen con `inputModalities: ['text']`) no mostraban ningún icono de capacidad, y otras con entrada de imagen podían mostrar sólo el icono de visión. La edición no es una capacidad separada en el vocabulario canónico: se expresa mediante `imageGeneration.modes.edit` cuando el catálogo la declara.

### 4.2 Corrección implementada (commit `f2506743f8`)

- Se añadió `MODEL_CAPABILITY.IMAGE_GENERATION` a `MODEL_DISPLAY_CAPABILITY_TAGS` y el componente `ImageGenerationTag` con icono **`ImagePlus`** (`lucide-react`), color magenta `#eb2f96` y tooltip/localización propia `models.type.image_generation` (`Image generation` / `Generación de imagen`). El nuevo icono es distinto de visión (`Eye`), razonamiento (`Lightbulb`), herramientas (`Wrench`), audio (`Ear`), vídeo (`Video`), embeddings (`Boxes`) y re-ranking (`ArrowUpDown`).
- El tag se muestra **sólo** cuando el modelo declara explícitamente `capabilities: ['image-generation']`. No se infiere desde `outputModalities: ['image']` ni desde la mera presencia de `imageGeneration.modes` o `inputModalities`; una prueba unitaria fija esta regla.
- **Edición vs. generación:** no se inventó una capacidad `image-edit` inexistente. Los modos explícitos (`generate`, `edit`, etc.) siguen mostrándose en la tarjeta de detalle con `models.detail.image_modes` cuando `imageGeneration.modes` los declara; no se deriva edición a partir de `inputModalities: ['image']`. Si COMMAND desea un icono independiente de edición, requeriría ampliar el vocabulario canónico de capacidades/filtros y se deja documentado como seguimiento, no como parte de este arreglo pequeño.
- Se añadió la clave `models.type.image_generation` a los 19 catálogos del renderer. En es-MX y es-ES se corrigió `models.type.vision` de `"Imagen"` a `"Visión"` para que el tooltip de visión no colisione con imagen/generación de imagen.
- Pruebas nuevas: `src/renderer/utils/model/__tests__/tags.test.ts` (declaración explícita, no inferencia desde modalidad/metadatos y separación de tags) y `src/renderer/components/tags/Model/__tests__/ModelTag.test.tsx` (icono `ImagePlus` y etiqueta distintos de `Eye`/visión). Resultado focalizado: `26 passed` (`test-image-capability.log`).

La observación cabe en P03 como cambio acotado de UI/tags y quedó en commit independiente, sin rediseño amplio ni necesidad de autorización adicional.

## 5. Validación ejecutada

Evidencia completa en `.context/verification/cs-dev-003/`.

| Comprobación | Resultado | Evidencia |
|---|---|---|
| U03-02 main focalizado | `4 files / 264 passed` | `test-u03-02-main.log` |
| U03-02 provider-registry | `1 file / 99 passed` | `test-u03-02-provider-registry.log` |
| U03-04 main focalizado | `3 files / 448 passed` | `test-u03-04-main.log` |
| U03-04 shared | `1 file / 5 passed` | `test-u03-04-shared.log` |
| U03-03 main focalizado | `6 files / 552 passed` | `test-u03-03-main.log` |
| U03-03 `agentLoop` | `1 file / 34 passed` | `test-u03-03-agentloop.log` |
| U03-05 main focalizado | `3 files / 93 passed` | `test-u03-05-main.log` |
| U03-05 shared | `1 file / 188 passed` | `test-u03-05-shared.log` |
| U03-01 main focalizado | `4 files / 532 passed` | `test-u03-01-main.log` |
| U03-01 gateway (`anthropicAgent.integration.test.ts`) | `1 file / 56 passed` | `test-u03-01-gateway.log` |
| U03-01 aimock (`developerRoleFallback.aimock.integration.test.ts`) | `1 file / 8 passed` | `test-u03-01-aimock.log` |
| Observación icono de imagen (renderer focalizado) | `4 files / 26 passed` | `test-image-capability.log` |
| Regresión final main de los 20 archivos afectados | `20 files / 1195 passed` | `final-main-tests.log` |
| Regresión final shared | `2 files / 193 passed` | `final-shared-tests.log` |
| Regresión final provider-registry | `1 file / 99 passed` | `final-provider-registry-tests.log` |
| Regresión final renderer (ModelSelector, utils/model, tags, sync, local agent) | `18 files / 166 passed` | `final-renderer-tests.log` |
| `src/main/ai/provider/__tests__/config.test.ts` | `175 passed / 9 failed` preexistentes de Cherry Cloud/CherryAI deshabilitados en CHATSY (`ModelUnavailableError`) | `test-u03-05-provider-config.log` |
| `pnpm typecheck:node` | exit `0` | `typecheck-node.log` |
| `pnpm typecheck:web` | exit `0` | `typecheck-web.log` |
| Build workspace `@cherrystudio/provider-registry` | exit `0` | `build-provider-registry.log` |
| Build workspace `@cherrystudio/ai-sdk-provider` | exit `0` | `build-ai-sdk-provider.log` |
| Build Electron-Vite (`node scripts/chatsy/run-electron-vite.mjs build`) | exit `0` | `electron-vite-build.log` |
| `node scripts/chatsy/check-es-mx-i18n.mjs` | exit `0` (renderer 8007 claves, main 436; es-MX/es-ES OK) | `i18n-check-final.log`, `i18n-check-u03-03.log`, `i18n-check-image-capability.log` |
| Oxfmt sobre 91 archivos modificados | exit `0` | `format-check-code.log` |
| Oxlint `--deny-warnings` sobre 53 TS/TSX modificados + colisiones de mayúsculas | exit `0` | `lint-changed.log` |
| `git diff --check` baseline..HEAD | exit `0` | `git-diff-check.log` |
| Hooks de commits | Oxfmt/Oxlint/Bilingual pairing en verde | `commit-*.log` |
| Docs checks de los informes nuevos | Ver resultado en `docs-checks*.log` (structure, notes, pairing, terminology, index en verde; links/frontmatter conservan fallos preexistentes del baseline por workflows ausentes) | `docs-checks*.log` |
| Oxfmt sobre informes Markdown | exit `2` sin targets porque Oxfmt ignora `docs/` (mismo comportamiento que P02B); `git diff --check` valida el contenido | `docs-format-check.log` |

**Limitaciones de validación declaradas:** los 9 fallos de `config.test.ts` son aserciones upstream de Cherry Cloud/CherryAI que el baseline CHATSY deshabilita por política y no se atribuyen a P03. Los fallos preexistentes ya documentados del baseline (`durablePromptPreview`, `connections`, timer de `LocalAgentAuthService`) no fueron reintroducidos; no se ejecutaron llamadas a proveedores comerciales reales, créditos comerciales, pruebas E2E interactivas Electron ni U06-01. El slice U03-05 no incorpora los parches SDK/lockfile del commit completo.

## 6. Riesgos, reversión y entregables

- **Riesgos:** U03-01 cambia el default de algunos proveedores custom existentes (rol `system` en vez de `developer`) y amplía el retry acotado a 400/422 de rol; U03-05 normaliza streams de terceros y puede ocultar frames vacíos que antes fallaban (comportamiento buscado). U03-03 añade un rechazo local de configuraciones adaptativas inválidas antes de red. La observación de icono es visual y no altera capacidades persistidas ni metadatos de proveedor.
- **Reversión:** cada unidad y la observación de UI están en commits independientes (`commits.txt`). El commit documental debe revertirse primero si se revierte la entrega completa. No hay migraciones de datos, cambios de lockfile, dependencias nuevas ni instalación global. Los parches SDK excluidos no requieren reversión porque nunca se importaron.
- **Entregables:** este informe, `docs/agent-reports/extra/CS-DEV-003_UPSTREAM_ADAPTATION.md`, `docs/agent-reports/extra/CS-DEV-003_SHA256SUMS.txt` y evidencia en `.context/verification/cs-dev-003/`.

**APPROVED WITH LIMITATIONS:** U03-01…U03-05 (U03-05 sólo slice seguro) y la observación de icono de generación de imágenes están implementados, separados en commits, compilados y probados focalmente sobre el baseline `ec7b2727…`; U06-01 sigue diferido, los parches SDK/lockfile de U03-05 quedan fuera, U03-06/U03-07 no se abordan y la validación es local (sin proveedores reales ni E2E interactiva Electron).
