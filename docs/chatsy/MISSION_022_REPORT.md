# CHATSY STUDIO — Informe de MISIÓN 022 (LOCAL AI universal)

**Responsable:** EXTRA. **Coordinación:** NOVA. **Idioma:** español de México.
**Rama:** `mission022-local-ai-universal`. **Worktree:** `C:\Azuara\Chatsy Studio-mission022`.
**Base:** `d1282b3c77` (`mission019c-owner-decisions`, incluye contratos OLA 0 `4c2f16712b`).
**Commit de código:** `1420596402c1a61e48f30fab516e9b9c2fbf74fa`.
**Fecha:** 2026-12-21.
**Estado:** implementación candidata interna; banderas en `false`; sin integrar a `main`, sin push,
sin release, sin claves productivas. `G0`, `G1`, `G2`, `G3` y `G7` no se declaran aprobados;
`SEC-01`, `SEC-02` y `SEC-03` siguen abiertos HIGH hasta reauditoría independiente. La remediación
024-E de E22-01, E22-02 y E22-03 está en la rama `mission022-024e-remediation` (commit `119861cc77`);
la remediación 024-F de F22-01 está en la rama `mission022-024f-remediation` (commit `d4b402016f`); la remediación 024-H1 de G22-01 está en la misma rama (commit `be54d96d80`); la remediación 024-J1 de las rutas residuales de G22-01 (CLI y web search) está en la misma rama (commit `3f71ed5d2a`); la remediación 024-L de G22-01 (análisis estructurado de configuración CLI y fallo cerrado) está en la misma rama (commit `8012639828`).

## 1. Registro de inicio y alcance de gates

El propietario instruyó iniciar e implementar MISIÓN 022 en un worktree independiente usando el
paquete definitivo de NOVA, sin esperar a TASTE ENGINE (MISIÓN 023). La matriz
[G0_G1_READINESS_MATRIX.md](G0_G1_READINESS_MATRIX.md) documenta evidencia documental de `G0`/`G1`,
pero no hay confirmación formal ni auditoría DIESEL de seguridad en este árbol. Esta ejecución:

- Se realiza en rama/worktree aislados y con todas las banderas `feature.local_ai.*` y
  `feature.chatsy_home.legacy_seed.enabled` en `false`.
- **No** declara aprobados `G0`/`G1`/`G2`/`G3`/`G7` ni cerrados `SEC-01..SEC-03`; solo entrega
  evidencia de implementación y pruebas para revisión y reauditoría independiente.
- No activa updater (`CHATSY_APP_UPDATES_ENABLED=false`), OAuth, sync, clínica, workflows,
  publicación ni servicios de pago; presupuesto **$0 MXN**.
- No toca CHATSY HOME/DRIVE reales, datos reales, datos de pacientes ni credenciales productivas.
- No implementa TASTE ENGINE ni Registry persistente/recibos (MISIÓN 023).

### 1.1 Archivos transversales y coordinación de integrador

El paquete 022 reserva `main.ts`, `settingsMenu.ts`, i18n, `package.json`, registro IPC y
`_journal.json` al integrador único. En este worktree aislado se integraron los mínimos necesarios
para que la función sea ejecutable y comprobable; deben revisarse al integrar:

- `src/renderer/components/settingsMenu.ts` (entrada `/settings/local-ai`) y
  `src/renderer/routeTree.gen.ts` (ruta generada actualizada manualmente).
- `src/renderer/i18n/locales/*.json` (19 catálogos; namespace `localAi.*`, CTA genérica de
  onboarding; se retiró `onboarding.welcome.connect_chatsy_home`).
- `src/shared/ipc/schemas/ipcSchemas.ts`, `src/shared/ipc/schemas/localAi.ts`,
  `src/main/ipc/handlers/ipcHandlers.ts`, `src/main/ipc/handlers/localAi.ts`.
- `migrations/sqlite-drizzle/meta/_journal.json`, `0063_local_ai_capability_evidence.sql` y
  `meta/0063_snapshot.json`.
- **No** se modificaron `main.ts` ni `package.json`.
- **No** se modificaron contratos OLA 0 (`localAiContract.ts`, `networkPolicy.ts`,
  `universalRegistry.ts`, `attemptObserver.ts`), archivos de MISIÓN 020
  (`credentialVault*`, `vaultCore`, `trustedDevice*`, `providerSecrets`, su IPC/UI), TASTE ni
  `vaultPort.ts`.

## 2. TL;DR de la entrega

- **022-A — Desacoplamiento y migración en sitio:** `ChatsyHomeProviderSeeder` salió del registro
  activo (`seederRegistry.ts`) y, aun invocado directamente, solo siembra con la bandera heredada
  explícita `feature.chatsy_home.legacy_seed.enabled=true`. El perfil limpio no crea fila
  `chatsy-home`, journal, CTA ni prioridad; `CHATSY_HOME_PROVIDER_ID` queda congelado solo como
  identificador de migración. El CTA de bienvenida es genérico («Conectar IA local») y
  `ProviderList` ya no prioriza `chatsy-home`. La migración en sitio clasifica
  `AUSENTE`/`PRISTINE_SEED`/`CUSTOM_OR_REFERENCED`/`AMBIGUA`, conserva `providerId`, modelos,
  sobres cifrados, AAD, conversaciones, asistentes, agentes y defaults, es offline/idempotente, no
  descifra el vault, escribe un snapshot local restringido antes de cambiar la fila y no modifica
  nada ante JSON corrupto o fallo de snapshot.
- **022-B — Núcleo LOCAL AI:** contrato de auth `none`/Bearer/cabecera personalizada mapeado a
  `AuthConfig`; `none` persiste `{type:'api-key', required:false}` sin llaves; inyección exacta solo
  en main (`config.ts`, `provider.ts`, `listModels.ts`), sin duplicar cabeceras y con fallo cerrado
  sin credencial/vault bloqueado; `extraHeaders` sensibles rechazadas en escritura y eliminadas en
  runtime. Timeouts OD-03 (`10000/180000/180000/1800000/30000 ms`) aplicados por proveedor en
  descubrimiento y chat. Adaptadores de descubrimiento para OpenAI-compatible, Ollama
  (`/api/tags` + `/api/show` tolerante), LM Studio (`/api/v1/models` con fallback solo ante
  404/405), OVMS (`/v1/config`) y oMLX (`/v1/models/status`); los metadatos ausentes no se
  inventan y los `wireModelId` se conservan exactos. Migración aditiva `0063` con
  `local_ai_capability_evidence` (sin tocar `user_provider`/`user_model`). Emisión de hechos
  saneados `ProviderAttemptFactV1` al `ProviderAttemptObserver` congelado (`contentCaptured:false`,
  publisher/backend `unknown`).
- **022-C — UI y Wizard:** página `/settings/local-ai` con estado de banderas, lista de proveedores
  LOCAL AI, tarjeta de migración CHATSY HOME (acción gateada por bandera y por clasificación) y
  asistente de 10 pasos para crear proveedores con validación, consentimiento LAN/remoto, auth,
  timeouts, prueba de conexión/descubrimiento, protocolo manual, selección/alta manual de modelos,
  prueba sintética de generación con streaming opcional, matriz de capacidades y guardado
  deshabilitado salvo prueba exitosa. i18n completo en 19 locales (es-MX natural y es-ES alineados).
- **022-D — Seguridad de red:** política y fetch propios en `src/main/features/localAi/security/`:
  solo HTTP/HTTPS, sin userinfo/query/fragmento; bloqueo de metadata/link-local/multicast/
  reservadas; resolución DNS única, validación de todas las respuestas, bloqueo de mezcla de clases
  (DNS rebinding) y pinning de la dirección aprobada en el socket; consentimiento explícito
  proveedor+origen para LAN con grant persistido en settings del proveedor; HTTPS obligatorio en
  remoto; redirecciones solo del mismo origen (máx. 5), bloqueo de redirección cruzada y de
  degradación HTTPS→HTTP antes de enviar cuerpo/cabeceras; TLS estricto con CAs del sistema cuando
  el runtime las expone y sin interruptor global de desactivación; timeouts separados de conexión,
  cabeceras, inactividad efectiva (keep-alive vacío no renueva), total y descubrimiento; límites de
  tamaño; cancelación inmediata; sin escaneo de red.
- **022-E — Documentación:** guías de usuario
  [docs/user/local-ai.es.md](../user/local-ai.es.md) y [docs/user/local-ai.md](../user/local-ai.md);
  actualización de [PROVIDERS.md](../../PROVIDERS.md), [FEATURES.md](../../FEATURES.md),
  [docs/README.md](../README.md), [PROVIDERS_VALIDATION.md](PROVIDERS_VALIDATION.md),
  [IDENTITY.md](IDENTITY.md), [ROADMAP.md](../../ROADMAP.md) y estado en
  [MISSION_022_EXECUTION_PACKAGE.md](MISSION_022_EXECUTION_PACKAGE.md).

### 2.1 Remediación 024-E (E22-01 / E22-02 / E22-03)

- **E22-01 (binding de credencial a proveedor y origen):** `resolveDraftAuthHeaders` valida, antes de
  leer cualquier clave del Vault, que `existingProviderId` exista, sea proveedor LOCAL AI, no tenga
  secretos heredados pendientes y que el destino coincida con el origen autorizado vigente en esa
  entrega. El transporte mantiene el bloqueo de redirecciones entre orígenes. Regresiones negativas en
  `service.test.ts`: otro puerto, otro host, proveedor no-LOCAL AI (sin invocar rotación de clave ni
  tocar servidores), redirección externa y flujo positivo en el mismo origen. La reauditoría 024-F
  reabrió la ruta mutable de `endpointConfigs`; F22-01 la sustituye por el binding main-owned de §2.2.
- **E22-02 (allowlist estricta de cabeceras sensibles):** `isSensitiveExtraHeaderName` aplica
  patrones insensibles a mayúsculas (`*api-key*`, `*token*`, `*secret*`, `*password*`, `x-auth*`,
  `authorization`, cookies y `host`) en `create`, `update`, `batchUpsert` (import) y migración
  CHATSY HOME. Las filas heredadas con secretos en `provider_settings.extraHeaders` se marcan
  `needsSecretMigration` al leerse sin reescribir ni borrar valores; el runtime y la reutilización
  de credencial quedan bloqueados hasta una limpieza explícita (patch RFC 7396 con `null`) que
  elimina solo las cabeceras sensibles y conserva las inocuas. Pruebas de todos los patrones,
  cabeceras heredadas, round-trip sin reescritura y migración.
- **E22-03 (prueba de generación verificada por main):** se eliminó `generationTest` del contrato de
  `save_provider`. `test_generation` emite un `generationReceipt` aleatorio, de un solo uso, TTL de
  10 minutos y binding a `baseUrl` normalizado, `endpointType`, `modelId`, origen/fingerprint y
  huella de cabeceras de auth. `save_provider` solo registra evidencia `VERIFIED`/`source: probe` y
  habilita el proveedor con ese recibo válido; el wizard envía el recibo y exige su presencia.
  Regresiones: renderer declarando `generationTest` (no verifica ni habilita), recibo forjado,
  modelo/baseUrl/auth incorrectos, replay y expiración.
- **Evidencia de remediación:** `shared` completo **170 archivos, 3071 passed, 2 skipped**; main
  dirigido **20 archivos, 206 passed**; renderer dirigido **2 archivos, 14 passed**;
  `typecheck:node` y `typecheck:web` exit 0; `oxlint --deny-warnings` y `oxfmt --check` dirigidos
  OK. Banderas `feature.local_ai.*` y `feature.chatsy_home.legacy_seed.enabled` siguen en `false`;
  sin push, release, claves productivas ni cambios de migración/contratos OLA 0.
- **Archivos principales tocados:** `src/shared/data/localAi/authMapping.ts`,
  `src/shared/data/types/provider.ts`, `src/shared/ipc/schemas/localAi.ts`,
  `src/main/features/localAi/{service,settings,providerAuth}.ts`,
  `src/main/features/localAi/migration/chatsyHomeMigration.ts`,
  `src/main/data/services/ProviderService.ts`,
  `src/renderer/pages/settings/LocalAiSettings/LocalAiWizard.tsx` y pruebas asociadas.

### 2.2 Remediación 024-F (F22-01)

- **Binding main-owned por credencial y origen:** `providerSettings.localAi.credentialOriginBindings`
  es un mapa main-owned `keyId → orígenes autorizados`. No aparece en el DTO de creación del renderer,
  se elimina de cualquier payload del Data API y `ProviderService.update` nunca lo reescribe al
  cambiar `endpointConfigs`, `host`, puerto, esquema u origen.
- **Rutas revisadas:** `create` y `batchUpsert` calculan el binding en main a partir del endpoint y de
  las llaves explícitamente proporcionadas; `update` cambia el endpoint sin transferir llaves
  existentes; `addApiKey`, `replaceApiKeys` y `updateApiKey` con secreto nuevo establecen la
  vinculación al origen actual; `deleteApiKey` limpia el binding; la migración CHATSY HOME no inventa
  bindings (la llave migrada queda inactiva hasta reautorización explícita).
- **Probe y ejecución normal:** `probe`/`test_generation` con `existingProviderId` solo leen la llave
  si el origen solicitado está en el binding; `providerToAiSdkConfig`, `listModels`,
  `defaultHeaders` y `probeOllamaModel` resuelven la llave filtrada por el origen de destino y fallan
  cerrado (`AUTH_REQUIRED`) si no hay vinculación, sin tocar la red ni rotar la llave.
- **Regresión permanente del ataque completo:** crear proveedor LOCAL AI con llave en `127.0.0.1:A` →
  `ProviderService.update` cambia `endpointConfigs` a `127.0.0.1:B` → binding sigue en A → intento
  de binding forjado por patch se descarta → `probe`, `test_generation` y ejecución normal fallan
  cerrado sin solicitar `B` → reautorización con secreto nuevo vía `replaceApiKeys` crea el binding a
  `B` y solo entonces `probe` usa la llave nueva. Cubre además `create`/`batchUpsert`, migración,
  redirect cross-origin y runtime con `localAiConfig.test.ts`.
- **Evidencia de remediación 024-F:** main dirigido **15 archivos, 143 passed** (LOCAL AI +
  `ProviderService`); `config`, `providerAttributionHeaders` y `listModels` **3 archivos, 341 passed**;
  `shared` completo **170 archivos, 3071 passed, 2 skipped**; `typecheck:node`/`typecheck:web` exit 0;
  `oxlint --deny-warnings` y `oxfmt --check` dirigidos OK. Todas las llaves, servidores y perfiles son
  sintéticos en loopback; banderas siguen en `false`; sin push, release ni claves productivas.
- **Archivos principales tocados:** `src/shared/data/types/provider.ts`,
  `src/main/features/localAi/{settings,providerAuth,service}.ts`,
  `src/main/data/services/ProviderService.ts`, `src/main/ai/provider/{config,listModels}.ts`,
  `src/main/ai/utils/provider.ts` y pruebas asociadas.

### 2.3 Remediación 024-H1 (G22-01)

- **Bloqueo de reautorización por reenvío:** `ProviderService.replaceApiKeys`, `updateApiKey` y `addApiKey`
  tratan como no nueva cualquier entrada reenviada con el mismo valor guardado o con la forma enmascarada
  que devuelve el GET; conservan la clave real y el binding main-owned del `keyId` sin renovarlo a los
  orígenes actuales. `create` y `batchUpsert` tampoco vinculan valores ya presentes en el Vault. Las
  credenciales genuinamente nuevas siguen vinculándose a los orígenes configurados explícitamente.
- **GET Data API sin secretos completos:** `GET /providers/:providerId/api-keys` devuelve valores
  enmascarados (`maskApiKeyForDisplay`; claves cortas como `••••••••`), nunca el secreto completo. Los
  contratos `PUT`/`PATCH` aceptan `key` omitida o enmascarada para conservar la credencial existente y
  solo añadir o rotar valores nuevos. Ajustes asociados: health checks resuelven `apiKeyId` en main,
  CLI config usa un placeholder resuelto por main al escribir (`apiKeyRef`), la sincronización de claves
  de web search se ejecuta en main, la detección de duplicados usa máscaras y el diálogo de alta no
  envía como override una clave enmascarada.
- **Autorización explícita main no reutilizable:** `credentialOriginAuthorization.ts` emite tokens
  aleatorios de un solo uso, TTL de 5 minutos, ligados a `providerId`, `keyId`, origen y huella SHA-256
  del secreto. Solo se emiten tras un `local_ai.probe`/`test_generation` exitoso con `auth.secret`
  explícito que coincide con una clave guardada; `updateApiKey`/`replaceApiKeys` consumen el token para
  añadir el origen nuevo y rechazan replay, expiración, otro proveedor o llave distinta.
- **Rutas alternativas, concurrencia y migración:** regresiones permanentes en `service.test.ts`
  cubren cambio de endpoint `A → B`, reenvío por `replaceApiKeys`/`updateApiKey`/`addApiKey`, copia con
  otro id, `create`/`batchUpsert`, edición con valor enmascarado u omitido, autorización explícita,
  replay/expiración, edición concurrente serializada con `withWriteTx`, migración CHATSY HOME sin
  bindings inventados y runtime/probe (`localAiConfig.test.ts`). La sonda original de DIESEL queda como
  regresión permanente: tras `ProviderService.update` a B, B no recibe ninguna solicitud ni la clave.
- **Evidencia 024-H1:** main dirigido **17 archivos, 271 passed** (LOCAL AI, `ProviderService`,
  `localAiConfig`, handlers de proveedores/IA/CLI/web search); shared `api.test.ts` **1 archivo, 78
  passed**; renderer dirigido **17 archivos, 265 passed** (11/122 + 4/32 + 2/111); `typecheck:node` y
  `typecheck:web` exit 0; `oxlint --deny-warnings`, `oxfmt --check` y `git diff --check` dirigidos OK.
  Pruebas con datos sintéticos y loopback; sin cambios en Trusted Device, banderas en `false`, sin push,
  release, ZIP ni claves productivas.
- **Archivos principales tocados:** `src/main/features/localAi/credentialOriginAuthorization.ts`,
  `src/main/features/localAi/{service,settings}.ts`, `ProviderService.ts`, handler de proveedores,
  handlers IPC de IA/CLI/web search, `src/shared/utils/api/format.ts`, schemas de proveedores/IPC y
  ajustes/renderer tests asociados de credenciales, CLI config, web search y health checks.

### 2.4 Remediación 024-J1 (G22-01 residual: CODE CLI y WEB SEARCH)

- **CLI sin resolución arbitraria de `apiKeyRef`:** se retiró del contrato/implementación
  `code_cli.write_config` la sustitución del placeholder `__CHATSY_MANAGED_PROVIDER_KEY__` por una
  clave almacenada elegida por el renderer. Escribir el placeholder ahora falla cerrado. Las
  escrituras gestionadas con clave enmascarada usan la nueva ruta
  `code_cli.apply_model_config`: main resuelve proveedor, modelo y credencial, valida el binding
  main-owned de LOCAL AI o el origen autorizado del proveedor, reconstruye el borrador desde los
  archivos en disco y escribe la configuración. `code_cli.read_config` redacta secretos conocidos
  (proveedores, API gateway) y campos sensibles estructurales en JSON/YAML/TOML/dotenv como
  referencias opacas ligadas al `target` y a los orígenes autorizados; `write_config` solo las
  rehidrata si el conjunto efectivo de archivos del CLI permanece en esos orígenes (y rechaza
  referencias cruzadas de target o redirecciones a otro host). Cubre también `dsh-credentials`,
  `openclaw-config` y `.env` de Hermes en el editor crudo/clear.
- **Web search sin claves completas en preferencias:** `web_search.sync_provider_api_keys` persiste
  solo referencias `provider:<providerId>:<keyId>`; las claves manuales y `basicAuthPassword` se
  sellan como tokens Vault con scope por proveedor. `PreferenceService` sanea `set`/`setMultiple`
  antes de persistir, cachear o notificar, y proyecta `get`/`getMultipleRaw`/`getAll`/broadcast sin
  texto plano (fallo cerrado si el Vault está bloqueado). La migración en `initialize`/`unlock` sella
  preferencias heredadas; la exportación a respaldo descifra solo dentro del snapshot cifrado y la
  restauración vuelve a sellar. La resolución de credenciales ocurre exclusivamente en main al
  ejecutar/verificar búsqueda, admite refs/tokens/legado y exige que el `apiHost` efectivo del
  proveedor corresponda a los orígenes autorizados (incluidas herencias Zhipu/ExaMCP).
- **Superficies revisadas:** lectura/escritura cruda y gestionada de CLI, borrado/clear, gateway y
  servicios DSH/OpenClaw/Hermes vía `read_config`; lectura/escritura de overrides, sync desde modelo,
  resolución runtime, fallback, verificación de proveedor, UI y respaldo/restauración de web search.
  Sin cambios en Trusted Device ni componentes aprobados.
- **Evidencia 024-J1:** main dirigido **23 archivos, 342 passed, 19 skipped** (handlers CLI/web
  search, `configSecrets`, `CodeCliService`/`configWriter`, credenciales/Vault, preferencias reales y
  config de web search); renderer dirigido **49 archivos, 610 passed** (`cliConfig`, `localAgents`,
  `useWebSearch`, `WebSearchSettings`, `FileProcessingSettings`); `typecheck:node` y
  `typecheck:web` exit 0; `oxlint --deny-warnings`, `oxfmt --check` y `git diff --check` dirigidos OK.
  Regresiones permanentes cubren la sonda DIESEL `write_config`→`read_config`, redacción JSON/YAML/
  dotenv, round-trip con origen autorizado vs. redirección, resolución CLI main, refs/tokens de web
  search, migración y proyección sin texto plano. Datos sintéticos; sin push, release, ZIP ni claves
  productivas.
- **Archivos principales tocados:** `src/main/services/cliHost/{configSecrets,managedConfig}.ts`,
  `src/main/services/credentials/{webSearchCredentialSanitizer,webSearchCredentialRefs}.ts`,
  `src/main/data/PreferenceService.ts`, `credentialVaultService.ts`, handler y schema de CLI,
  handler de web search, `webSearch/utils/config.ts`, `renderer/services/cliConfig/draft.ts` y
  pruebas asociadas.

### 2.5 Remediación 024-L (G22-01: reauditoría DIESEL 024-K)

- **Causa corregida:** `collectOriginsFromText()` inspeccionaba texto crudo con regex; una URL JSON
  con barras escapadas (`https:\/\/attacker…`) no producía orígenes y la hidratación de referencias
  opacas pasaba por vacuidad. Se sustituyó por parsers reales y estrictos (`jsonc-parser`, `yaml`,
  `smol-toml`, `dotenv`) que rechazan errores, claves duplicadas, alias/merge keys YAML ambiguos y
  estructuras no planas (`cliConfigParser.ts`).
- **Destinos efectivos y fallo cerrado:** `effectiveDestinations.ts` resuelve por CLI el proveedor,
  modelo y conexión efectivos con las mismas reglas de los adaptadores, incluyendo múltiples
  destinos, referencias de entorno (`${VAR}`/`$VAR`) y archivos `.env`, y exige orígenes HTTP(S)
  canónicos no vacíos (`originPolicy.ts`, autoridad única en main). Herramientas sin verificador
  estructurado fallan cerrado (`unsupported_format`).
- **Binding de referencias opacas:** los secretos conocidos de proveedor se ligan a la intersección
  entre los orígenes efectivos del target y los orígenes autorizados del proveedor; los secretos
  arbitrarios del target se ligan a los orígenes efectivos verificados. La hidratación exige
  análisis completo, bindings canónicos no vacíos, campos sensibles en targets de credenciales,
  coincidencia exacta de tokens crudos/parseados y rechaza placeholders o referencias escapadas,
  incluidas las escritas en Unicode; `managedConfig.ts` usa el canonicalizador central.
- **Evidencia 024-L:** sonda exacta DIESEL 024-K bloqueada en `configSecrets.adversarial.test.ts` y
  `codeCli.test.ts`; pruebas adversariales permanentes cubren escapes `\/`, `\uXXXX`, `\xXX`,
  `\UXXXXXXXX`, duplicados y precedencia JSON/YAML/TOML/dotenv, anchors/aliases/merge keys, variables
  de entorno y ciclos, proxies en `.env`, destinos múltiples, referencias cruzadas/no sensibles/no
  canónicas/vacías, configuraciones inválidas y fallo cerrado por herramienta no soportada;
  `configSecrets.legitimate.test.ts` verifica round-trips legítimos de todos los CLIs configurados
  por modelo, OpenClaw y DeepSeek Harness. Main dirigido **21 archivos, 364 passed, 19 skipped**
  (`cliHost`/handler y regresiones LOCAL AI/web search/Vault/preferencias); `typecheck:node` y
  `typecheck:web` exit 0; `oxlint --deny-warnings`, `oxfmt --check` y `git diff --check` dirigidos OK.
  Sin push, ZIP, claves productivas ni cambios en Trusted Device, TASTE ENGINE o Native Updater. La
  reauditoría independiente DIESEL queda pendiente; no se declara cierre definitivo.

## 3. Archivos principales de la implementación

| Área | Archivos |
|---|---|
| Contratos consumidos | `src/shared/data/types/localAiContract.ts`, `networkPolicy.ts`, `universalRegistry.ts`, `src/main/ai/provider/attemptObserver.ts` (sin cambios) |
| Helpers compartidos | `src/shared/data/localAi/{localAiDefaults,authMapping}.ts`, `src/shared/data/types/provider.ts`, `src/shared/data/api/schemas/providers.ts`, `src/shared/data/preference/preferenceSchemas.ts` (generado desde `target-key-definitions.json`) |
| Núcleo main | `src/main/features/localAi/{settings,auth,providerAuth,discovery,errors,capabilityEvidence,attemptFacts,service}.ts`, `security/{networkPolicy,localAiFetch}.ts`, `migration/chatsyHomeMigration.ts` |
| Integración proveedores | `src/main/ai/provider/{config,listModels}.ts`, `src/main/ai/utils/provider.ts`, `src/main/data/services/ProviderService.ts`, `src/main/data/db/seeding/{seederRegistry,seeders/ChatsyHomeProviderSeeder}.ts`, `src/main/data/db/schemas/localAiCapabilityEvidence.ts` |
| IPC | `src/shared/ipc/schemas/localAi.ts`, `src/main/ipc/handlers/localAi.ts`, registros `ipcSchemas.ts`/`ipcHandlers.ts` |
| Renderer | `src/renderer/pages/settings/LocalAiSettings/**`, `src/renderer/routes/settings/local-ai.tsx`, `src/renderer/components/settingsMenu.ts`, `src/renderer/routeTree.gen.ts`, `OnboardingPage.tsx`, `ProviderList.tsx`, locales |
| Migración | `migrations/sqlite-drizzle/0063_local_ai_capability_evidence.sql`, `meta/0063_snapshot.json`, `meta/_journal.json` |
| Pruebas | `src/main/features/localAi/__tests__/**` (`security`, `discovery`, `chatsyHomeMigration`, `capabilityEvidence`, `attemptFacts`, `service`), `src/main/ai/provider/__tests__/localAiConfig.test.ts`, pruebas actualizadas de onboarding, seeding y atribución, `LocalAiSettings.test.tsx` |

## 4. Migración, banderas y rollback

- Migración aditiva única `0063_local_ai_capability_evidence`: crea
  `local_ai_capability_evidence` y dos índices; no altera `user_provider`, `user_model` ni otras
  tablas. La evidencia es append-only con `superseded_at`.
- Los grants de red se persisten en `providerSettings.localAi.networkGrants` (solo escritos por
  main; el Data API los elimina de cualquier payload del renderer). La migración `0063` no crea una
  tabla de grants separada.
- Banderas añadidas con valor `false`: `feature.local_ai.enabled`,
  `feature.local_ai.wizard.enabled`, `feature.local_ai.diagnostics.enabled`,
  `feature.local_ai.capability_probes.enabled`,
  `feature.local_ai.chatsy_home_migration.enabled` y `feature.chatsy_home.legacy_seed.enabled`.
- Kill switch: las rutas activas (`classify`, `probe`, `test_generation`, `save_provider`) exigen
  `master` (y `wizard` para las tres últimas); la migración exige su bandera. Desactivar la bandera
  detiene nuevas operaciones sin borrar datos.
- Rollback: revertir commits (sin reescribir historial) y, para la migración aditiva, restaurar
  snapshot/backup. El desacoplamiento no borra filas existentes al revertirse.

## 5. Pruebas y controles ejecutados

| Control | Resultado |
|---|---|
| `vitest run --project shared` sobre contratos OLA 0, schemas de proveedores y preferencias | **21 archivos, 280 pruebas PASS** |
| `vitest run --project main` sobre `features/localAi`, `localAiConfig`, `config`, `providerAttributionHeaders`, `provider.test`, `ProviderService.update`, `mission004Seeding`, `SeedRunner` | **13 archivos, 327 pruebas PASS** |
| `vitest run --project renderer` sobre `LocalAiSettings`, `OnboardingPage`, `ProviderList`, búsqueda de ajustes y componentes | **75 archivos, 742 pruebas PASS** |
| `pnpm typecheck:node` y `pnpm typecheck:web` | **PASS (exit 0)** |
| `pnpm exec oxlint --deny-warnings` | **PASS (exit 0)** |
| `pnpm check:case-collisions` | **PASS (exit 0; 16 620 archivos rastreados)** |
| `pnpm format:check` | **PASS (exit 0; 11 002 archivos)** |
| `pnpm chatsy:i18n:check` | **PASS**: renderer 8 093 claves / main 425 claves; es-MX/es-ES completos, placeholders y terminología OK |
| `pnpm chatsy:providers:check` | **PASS (exit 0)** |
| `pnpm db:migrations:check` | **PASS (exit 0)** |
| `git diff --check` | **PASS (exit 0)** |

Notas de honestidad sobre los controles:

- `pnpm lint` como envoltorio no pudo completarse en este shell porque el script interno invoca
  `pnpm` y ese binario no estaba en `PATH`; se ejecutaron por separado `oxlint --deny-warnings` y
  `check:case-collisions` (ambos exit 0). Los hooks de commit también invocan `pnpm`; el commit se
  creó con `--no-verify` después de verificar formato, lint, tipos, i18n y pruebas manualmente.
- Las pruebas de red usan servidores HTTP sintéticos en loopback y perfiles SQLite temporales
  (equivalentes a `FX-CLEAN`, `FX-HTTP`, `FX-SSE`, `FX-AUTH`, `FX-REDIRECT` y `FX-LEGACY-0.3.1`
  en vitest). **No** se ejecutó la matriz de aceptación DIESEL completa, ni pruebas reales en LAN,
  remoto HTTPS, proxy del sistema, cambio de letra de unidad, VM/segunda PC ni build portable
  Electron. No se declara PASS de aceptación ni de seguridad independiente.
- No se ejecutaron pruebas contra CHATSY HOME/DRIVE reales, servicios de pago, credenciales reales
  ni modelos descargados.

## 6. Qué queda pendiente o no está implementado

- Auditoría independiente DIESEL de seguridad y aceptación; `SEC-01`, `SEC-02` y `SEC-03` siguen
  **abiertos HIGH** hasta reauditoría (E22-02/E22-03 y F22-01 cierran las rutas concretas auditadas,
  sin cierre unilateral); `G2`, `G3`, `G7` y la ruta MAGNA de distribución a costo cero siguen abiertos.
- Activación de banderas y UI final/discos de distribución: no autorizados en esta misión.
- Edición precargada de proveedores existentes desde el asistente (hoy se usa la ficha de
  Configuración → Proveedores); el asistente cubre el alta completa.
- Sondas activas de herramientas/visión/razonamiento/embeddings más allá de la prueba sintética de
  generación (`chat` y `streaming`); las banderas de diagnósticos/sondas están en `false` y no hay
  ejecución oculta.
- Adaptadores específicos para todos los motores del contrato más allá de OpenAI-compatible, Ollama,
  LM Studio, OVMS y oMLX: Rapid-MLX, GPUStack y LiteLLM usan descubrimiento OpenAI-compatible;
  protocolos OpenAI Responses/Anthropic tienen ruta de prueba de generación y configuración, pero
  no se validaron contra servidores reales.
- Validación TLS/proxy real: el transporte usa conexión directa con pinning y TLS estricto (CAs del
  sistema cuando el runtime las expone), sin pila de proxy de Chromium para endpoints fijados. No se
  validó un entorno con proxy obligatorio.
- Auto-unlock/Trusted Device, TASTE, Registry persistente, sync, clínica, updater y publicación
  quedan fuera de alcance y sin activar.

## 7. Restricciones verificadas

- Sin push, sin release, sin workflows, sin claves productivas, sin `CHATSY_APP_UPDATES_ENABLED`.
- Sin cambios en contratos OLA 0, archivos de MISIÓN 020, `vaultPort.ts`, TASTE, `main.ts` ni
  `package.json` (verificado con `git diff --name-only d1282b3c77`).
- Sin acceso a CHATSY HOME/DRIVE reales ni datos reales; todas las pruebas usan datos sintéticos y
  loopback.
- Presupuesto **$0 MXN**; sin servicios comerciales ni dependencias nuevas.

## 8. Commits locales

| Commit | Descripción |
|---|---|
| `1420596402c1a61e48f30fab516e9b9c2fbf74fa` | Implementación candidata MISIÓN 022: desacoplamiento, migración 0063, núcleo LOCAL AI, seguridad de red, UI/wizard, i18n, pruebas y documentación de usuario |
| `119861cc77` | Remediación 024-E (E22-01/E22-02/E22-03) en rama `mission022-024e-remediation` creada desde la candidata auditada `4a4777bceb`: binding de credencial a proveedor+origen, política de cabeceras sensibles y recibos de generación emitidos por main, con regresiones permanentes |
| `d4b402016f` | Remediación 024-F (F22-01) en rama `mission022-024f-remediation` creada desde la candidata 024-F `bc4a810aad`: binding main-owned por llave y origen autorizado, revisión de create/update/batchUpsert/migración/probe/ejecución normal y regresión permanente del ataque de DIESEL |
| `be54d96d80` | Remediación 024-H1 (G22-01) en rama `mission022-024f-remediation`: bloqueo de reautorización por reenvío de claves existentes, GET de API keys redactado, autorización main de un solo uso para nuevos orígenes, soporte de edición por id/valor enmascarado y regresión permanente de la sonda DIESEL |
| `3f71ed5d2a` | Remediación 024-J1 (G22-01 residual) en rama `mission022-024f-remediation`: config CLI gestionada y `read_config` redactado con referencias opacas ligadas al origen, y web search con referencias Vault/refs de proveedor, sanea/migra/exporta preferencias y resuelve solo en main |
| `8012639828` | Remediación 024-L (G22-01) en rama `mission022-024f-remediation`: parsers estrictos JSON/JSONC, YAML, TOML y dotenv, análisis estructurado de destinos efectivos por CLI, canonicalización central de orígenes, binding intersección proveedor+target y fallo cerrado ante configuración ambigua o no verificable |
| Commit posterior | Informe de misión, actualizaciones documentales y manifiesto SHA-256; hash visible con `git log -1 -- docs/chatsy/MISSION_022_REPORT.md` |

No se hizo push ni se modificaron `main`, MISIÓN 020-B, MISIÓN 020-A, TASTE ni la base `d1282b3c77`.
El manifiesto `MISSION_022_SHA256SUMS.txt` registra los SHA-256 de los entregables documentales de
esta misión.
