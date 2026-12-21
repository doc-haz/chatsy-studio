# CHATSY STUDIO v0.1.0 — Validación de proveedores (BLOQUE 5)

Objetivo: confirmar que los proveedores existentes de Cherry Studio siguen disponibles y que Command Code, OpenCode, proveedores OpenAI-compatible personalizados y CHATSY HOME pueden usarse mediante los adaptadores ya existentes, **sin crear adaptadores nuevos ni modificar CHATSY HOME**. No se solicitaron ni almacenaron credenciales reales.

## Inventario verificado

| Caso | Implementación existente | Evidencia |
|---|---|---|
| Proveedores externos | Registro de proveedores de upstream | 70 proveedores en `packages/provider-registry/data/providers.json`; 43 con endpoints `openai-compatible` |
| Proveedor OpenAI-compatible personalizado | Creación de proveedor custom (`CUSTOM_PROVIDER_TEXT_ENDPOINTS`) | `src/renderer/pages/settings/ProviderSettings/ProviderList/customProviderCreation.ts`: admite `openai-chat-completions`, `openai-responses`, `anthropic-messages`, `google-generate-content` y endpoints de imagen; valida/forma la URL base |
| Command Code (API de proveedor) | Proveedor `commandcode` | `providers.json`: nombre `Command Code`, endpoint por defecto `openai-chat-completions`, `adapterFamily: openai-compatible`, URL base `https://api.commandcode.ai/provider/v1`; también Anthropic Messages y OpenAI Responses |
| Command Code (agente ACP existente) | Preset de agente local `command-code` | `src/shared/data/presets/localAgents.ts`: `protocol: 'acp'`, `executable: 'command-code'`, `npmPackage: 'command-code'`, `args: ['acp']`, `loginArgs: ['login']`, `credentialEnvironment: ['COMMAND_CODE_API_KEY']`, sonda `command-code status --json`, ayuda `https://commandcode.ai/docs/acp` |
| OpenCode (API de proveedor) | Proveedor `opencode` (`OpenCode Go`) | `providers.json`: endpoint por defecto `openai-chat-completions`, `adapterFamily: openai-compatible`, URL base `https://opencode.ai/zen/go/v1`; Anthropic Messages y OpenAI Responses; 67 modelos en `provider-models.json` con contratos de razonamiento |
| OpenCode (agente ACP existente) | Paquete `@cherrystudio/agent-runtime-opencode-acp` | `packages/agent-runtime-opencode-acp/src/{cli,adapter,tools,openCodeSkills}.ts`; preset incluido en `localAgents.ts`; herramienta CLI `opencode` (`opencode-ai`) en `codeCliTools.ts` |
| CHATSY HOME | Servicio externo, no modificado | No hay servicio CHATSY HOME en este entorno ni credenciales; se validará como proveedor OpenAI-compatible personalizado cuando el propietario indique URL/modelo/API key |

Notas:
- `commandcode` no trae modelos en `provider-models.json` (`commandcode=0`): los modelos deben obtenerse de la API oficial (`/models`) o añadirse manualmente en Configuración → Proveedores. No se creó un adaptador nuevo.
- `openai` del registro usa `openai-responses` por defecto; los proveedores personalizados pueden usar `openai-chat-completions` si el endpoint es compatible con Chat Completions.

## Validación ejecutada (sin credenciales, sin red externa)

- `pnpm chatsy:providers:check` (script nuevo `scripts/chatsy/check-providers.mjs`): OK.
  - 70 proveedores; 43 OpenAI-compatible.
  - `openai`, `commandcode` y `opencode` presentes; `commandcode` y `opencode` con endpoint OpenAI-compatible.
  - OpenCode: 67 modelos; Command Code: 0 modelos empaquetados.
  - Creación de proveedor custom soporta OpenAI Chat Completions.
  - Presets ACP de Command Code y OpenCode presentes y paquete ACP de OpenCode existente.
- Tests ejecutados:
  - Proveedores/streaming/razonamiento/herramientas/cancelación/ACP (main): `config`, `endpoint`, `factory`, `listModels`, `reasoningModelTransform`, `openaiCompatibleHybridExtensions`, `openaiCompatibleToolCallSkeletonPatch`, `openaiCompatibleEmbeddingPatch`, `openaiCompatibleImagePatch`, `AiStreamManager`, `AiStreamManager.pause`, `pipeMessageStream`, `reasoningExtraction`, `toolSchemaCompatibility`, `acpCommandRouting`, `acpSteerAdapters`, `localRuntime/launch`, `CodeCliService` (OpenCode/Claude/terminal launch), `conversationImport/opencode`: **1011 passed, 18 skipped** (omisiones de plataforma).
  - Renderer: `customProviderCreation` (19) + `ProviderApiOptionsDrawer` (8): **27 passed**.
  - Shared: `codeCliTools` (6): **6 passed**.
- No se modificaron adaptadores de proveedores ni CHATSY HOME; solo se añadió el script de verificación y se ajustó un test de `CodeCliService` para comparar el mensaje localizado con `t(...)` (el idioma por defecto ahora es es-MX).

## Pendiente de validación por el propietario (requiere credenciales/servicios reales)

No se declaran como probados en vivo. Pasos sugeridos (usar un perfil aislado si se desea, p. ej. `CS_DEV_PROFILE_ROOT`):

1. **CHATSY HOME (endpoint OpenAI-compatible)**
   - Configuración → Proveedores → añadir proveedor personalizado/OpenAI-compatible.
   - URL base y modelo indicados por el propietario (p. ej. `http://<host>:<port>/v1`); clave solo si el servicio la exige.
   - Añadir modelo y probar: streaming, tool calling, cancelación y selección de modelo.
2. **Command Code**
   - Proveedor `Command Code`: configurar API key oficial (no guardar en el repo).
   - Agente local `Command Code` (ACP): `command-code login` o `COMMAND_CODE_API_KEY`; verificar descubrimiento de modelos, streaming, razonamiento, herramientas y cancelación.
   - Si faltan modelos en el selector, importar/añadir los IDs oficiales del proveedor.
3. **OpenCode**
   - Proveedor `OpenCode Go`: configurar API key oficial o usar el flujo oficial que corresponda.
   - Agente local OpenCode (ACP/CLI): iniciar sesión oficial del CLI y probar streaming, razonamiento, herramientas, cancelación y selección de modelos.
4. Registrar los resultados reales en este documento cuando el propietario ejecute las pruebas; no asumir éxito sin evidencia.

## Actualización CHATSY STUDIO v0.1.1 (2026-12-19)

- **CHATSY HOME preconfigurado:** `ChatsyHomeProviderSeeder` siembra una sola vez el proveedor personalizado `chatsy-home` (nombre `CHATSY HOME`, `endpointConfigs.openai-chat-completions.baseUrl = http://localhost:3000/v1`, endpoint por defecto OpenAI Chat Completions, habilitado). El usuario puede editar dirección del servidor, puerto/URL base y autenticación mediante la configuración de proveedor existente; el seeder no sobrescribe ediciones posteriores. Prueba de conexión y sincronización de modelos reutilizan las funciones existentes de `ProviderSettings`.
- **Visibilidad preferente:** `ProviderList` prioriza CHATSY HOME, Command Code, OpenCode y proveedores locales (Ollama, LM Studio, OVMS, oMLX, Rapid-MLX, GPUStack) dentro de habilitados/deshabilitados, conservando búsqueda y filtros existentes.
- **Modelos predeterminados:** se retiró la dependencia automática de CherryAI (`CherryAiDefaultModelSeeder` solo limpia selecciones heredadas `cherryai::qwen`); los defaults quedan vacíos hasta que el usuario elija y hay selección independiente para conversación, respuestas rápidas, razonamiento, programación, traducción, visión, embeddings y generación de imágenes (más los defaults locales de voz existentes).
- **Opcionales conservados:** CherryIN/CherryAI permanecen como proveedores opcionales cuando el usuario los configuren; no se añadió promoción de suscripciones.
- **Pruebas ejecutadas (sin red/credenciales):** `pnpm chatsy:providers:check` OK; `mission004Seeding.test.ts` (4 pruebas, incluido CHATSY HOME sin sobrescritura), `ProviderList.test.tsx`, `ModelSettings.test.tsx`, `useModel.test.ts` y ajustes de `DefaultModel` en verde. La validación en vivo con credenciales del propietario sigue pendiente y no se declara realizada.

## Actualización CHATSY STUDIO v0.1.2 (2026-12-19)

- **Cherry Cloud/CherryAI deshabilitados:** los proveedores gestionados `cherryai` y `cherryai-subscription` fallan cerrados con `ModelUnavailableError`; se eliminó `@cherryinternal/accounts-portal`, los servicios de Cherry Cloud salieron del registro y la UI de login/planes/cuotas/suscripciones quedó inerte. CherryIN (`cherryin`) sigue siendo un proveedor opcional independiente si el usuario lo configura; los proveedores externos y CHATSY HOME no se modificaron.
- **Catálogo remoto:** `ProviderRegistryUpdaterService` quedó condicionado a bandera y desactivado por defecto; `pnpm chatsy:providers:check` sigue validando el inventario empaquetado sin red (70 proveedores, 43 OpenAI-compatible, OpenCode 67 modelos, Command Code 0).
- **Pruebas:** `config.test.ts` (178, incluye Cherry Cloud/CherryAI no disponibles), `models.test.ts` (22), `usageCapture.test.ts` (4), `cherryCloudIsolation.test.ts` (9), `ProviderRegistryUpdaterService.test.ts` (3) y `cherryCloud.test.ts` (5) en verde. La validación en vivo con credenciales del propietario continúa pendiente y no se declara realizada.

## Actualización MISIÓN 022 — LOCAL AI universal (2026-12-21, candidato con banderas en false)

- **CHATSY HOME ya no se siembra:** `ChatsyHomeProviderSeeder` salió del registro activo y solo siembra con la bandera heredada explícita `feature.chatsy_home.legacy_seed.enabled=true`; un perfil limpio no crea fila `chatsy-home`, journal, CTA ni prioridad en `ProviderList`. El onboarding usa un CTA genérico «Conectar IA local».
- **Migración en sitio explícita:** los perfiles con la fila histórica `chatsy-home` pueden migrarla con `feature.local_ai.chatsy_home_migration.enabled=true` conservando `providerId`, modelos `providerId::modelId`, credenciales cifradas/AAD y referencias; es idempotente, offline, con snapshot local restringido y sin cambios ante datos ambiguos.
- **Nuevo núcleo LOCAL AI:** auth sin llave/Bearer/cabecera personalizada, timeouts OD-03, política de red con pinning DNS/consentimiento LAN/redirecciones solo del mismo origen, descubrimiento OpenAI-compatible/Ollama/LM Studio/OVMS/oMLX y evidencia de capacidad en la migración aditiva `0063`. Las pruebas de MISIÓN 022 están descritas en [MISSION_022_REPORT.md](MISSION_022_REPORT.md); las banderas `feature.local_ai.*` permanecen en `false` y no se declara validación en vivo de proveedores locales ni cierre de `SEC-01..SEC-03`.
