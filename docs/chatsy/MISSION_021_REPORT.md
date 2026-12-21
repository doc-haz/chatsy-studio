# MISIÓN 021 — DIESEL — Informe final de auditoría independiente LOCAL AI y desacoplamiento de CHATSY HOME

> **Responsable:** DIESEL. **Base funcional:** CHATSY STUDIO v0.3.1 (`b5393e94f113d7643b8a83b161b0a46783b868a8`).
> **Fecha de corte:** 2026-12-21 (America/Mexico_City). **Prioridad:** CRITICAL.
> **Modalidad:** auditoría independiente y análisis estático. **Worktree:** `C:\Azuara\Chatsy Studio-mission021`, rama `mission021-diesel-local-ai-audit`.
> **Estado:** entregables documentales; sin implementación, sin pruebas de producto ejecutadas, sin conexiones, sin push y sin releases.

## 1. TL;DR

1. **CHATSY STUDIO v0.3.1 no depende funcionalmente del servidor CHATSY HOME para arrancar o conversar**, pero **sí lo aprovisiona y privilegia por diseño**: se siembra habilitado y primero, aparece como CTA principal del onboarding, y su ID se fuerza antes que otros proveedores. Para el objetivo de esta misión, eso es un **CRITICAL de producto y aceptación**.
2. **No hace falta reescribir la capa de proveedores.** 71 proveedores, 44 con endpoint OpenAI-compatible, adaptadores probados para Ollama/LM Studio/OVMS, descubrimiento por estrategia y un contrato `user_provider`/`user_model` que ya puede representar a CHATSY HOME como un custom más. Tampoco hace falta un runtime LLM nativo ni empaquetar llama.cpp.
3. **Faltan seis costuras para un cliente universal:** un proveedor custom no puede declarar «sin autenticación» (LAI-01); el timeout guardado no se aplica (LAI-02); capacidad/publisher desconocidos se presentan como valores optimistas o inferidos (LAI-03); los endpoints múltiples no se enrutan por modelo (LAI-04); auth y redirecciones no están expresadas como política de main/Vault (LAI-06, SEC-01..03); y los presets locales canónicos no se pueden eliminar, solo deshabilitar (LAI-08).
4. **La migración correcta es conservar la fila con su ID histórico**, retirar la semilla/privilegios y clasificar la fila (ausente, prístina, personalizada, corrupta). Renombrar el `providerId` o borrar/recrear rompería AAD del Vault, FKs y referencias históricas. No se ejecutó migración alguna.
5. **La seguridad necesita política positiva por origen, no una prohibición global de loopback/LAN.** Los hallazgos HIGH son: ausencia de validación de destino en main, secretos en URL/`extraHeaders` fuera del Vault, y redirecciones que pueden reenviar cuerpo o cabeceras personalizadas. El fallback cloud está apagado por defecto, pero un fallback configurado por el usuario puede cruzar a nube.
6. **Se diseñaron 70 casos de aceptación** (fixtures y oráculos incluidos), se contrastaron los ocho documentos de MISIÓN 018 y se documentaron 28 hallazgos: **1 CRITICAL, 10 HIGH, 12 MEDIUM, 2 LOW y 3 INFORMATIONAL**. **Ninguna prueba funcional fue ejecutada.**

## 2. Dictamen

**NO-GO para declarar que v0.3.1 cumple «CHATSY HOME no será una dependencia de CHATSY STUDIO».** La independencia de ejecución existe de forma parcial, pero falta independencia de producto y contrato.

**APPROVED WITH CONDITIONS para autorizar una misión de implementación incremental**, sin reescritura, una vez cerrados los bloqueadores y reconciliados los hallazgos con MISIÓN 019 cuando esta concluya. Este informe no autoriza implementación por sí mismo.

El veredicto es independiente de MISIÓN 019: no se utilizó su contenido ni se presume su resultado. En el checkout consultado no había un informe o worktree identificado como 019; solo se encontraron los worktrees principal, `mission017-worktree`, `mission020-trusted-device` y uno temporal ajeno.

## 3. Alcance, método y restricciones respetadas

### 3.1 Método

- Se creó el worktree aislado `C:\Azuara\Chatsy Studio-mission021` con la rama nueva `mission021-diesel-local-ai-audit` en el commit `b5393e94f113d7643b8a83b161b0a46783b868a8` (v0.3.1).
- El worktree principal `C:\Azuara\Chatsy Studio` estaba sucio con documentos ajenos de NOVA/EXTRA (TASTE y UNIVERSAL_PROVIDER_REGISTRY, más un cambio en `PORTABLE_VALIDATION.md`). **No se modificó ninguno.** Los ocho documentos de MISIÓN 018 se leyeron allí en modo solo lectura desde sus archivos no rastreados.
- Se inspeccionaron estáticamente código TypeScript, catálogos generados, esquemas Drizzle, SQL de migraciones, pruebas existentes, documentación, traducciones y configuración de empaquetado.
- Se hicieron búsquedas literales de `CHATSY HOME`, `Chatsy Home`, `chatsy-home`, `chatsyHome`, `chatsyhome`, `localhost:3000`, `:3000/v1` y de las categorías relevantes. Se siguió cada coincidencia funcional hasta su flujo de uso.
- **No** se abrió CHATSY HOME, ni CHATSY DRIVE, ni el servidor real, ni un perfil real, ni bases SQLite de usuario. **No** se crearon claves, no se hicieron peticiones de red a proveedores, no se ejecutó la app, build, migración, prueba E2E ni unitaria, no se tocaron workflows, no se hizo push ni release.

### 3.2 Restricciones respetadas

| Restricción | Cumplimiento |
|---|---|
| No modificar código productivo ni implementar | Solo se añadieron seis archivos Markdown nuevos bajo `docs/chatsy/` del worktree aislado. |
| No modificar CHATSY HOME; no conectar su servidor real | No se accedió a HOME ni a ningún endpoint real. |
| No acceder a datos reales; no usar CHATSY DRIVE real | Todos los ejemplos y pruebas son sintéticos y están solo diseñados. No se abrieron datos de usuario. |
| No modificar trabajo de NOVA o EXTRA | El worktree principal y los documentos 018 permanecieron intactos; solo se leyeron. |
| Utilizar worktree independiente | `C:\Azuara\Chatsy Studio-mission021`, rama `mission021-diesel-local-ai-audit`, sí. |
| No generar claves productivas, no activar workflows, no publicar releases, no hacer push | No se realizó ninguna de esas acciones. |
| No modificar artefactos oficiales | No se generaron ni tocaron builds, instaladores, `release-history.json` ni ZIP. |

### 3.3 Límites de la evidencia

- Todo hecho de código es **lectura estática en la base indicada**; que un comportamiento exista en el código no demuestra que haya sido ejercitado en runtime en v0.3.1.
- Las afirmaciones de auditorías anteriores sobre arranques reales sin HOME se citan solo como antecedente documental, no como evidencia ejecutada por DIESEL en esta misión.
- Los documentos de MISIÓN 018 son especificaciones no implementadas (ellos mismos lo declaran). Las pruebas de compatibilidad con Taste están diseñadas y bloqueadas hasta que exista código.
- No se hizo una auditoría criptográfica formal del Vault ni de Taste. Se auditó el uso de sus contratos por LOCAL AI.

## 4. Inventario de acoplamiento a CHATSY HOME

Detalle completo, evidencia por línea, comportamiento, impacto y remediación: [DIESEL_HOME_COUPLING_AUDIT.md](DIESEL_HOME_COUPLING_AUDIT.md).

### 4.1 Resumen por categoría

| Categoría | Acoplamiento verificado | Severidad / estado |
|---|---|---|
| Identificadores | `CHATSY_HOME_PROVIDER_ID='chatsy-home'`, nombre `CHATSY HOME`, semilla `chatsyHomeProvider`; constante duplicada en onboarding. | Base de todo el acoplamiento; HIGH/MEDIUM. |
| Proveedores y endpoints | Semilla custom `presetProviderId:null`, endpoint `openai-chat-completions`, base `http://localhost:3000/v1`. | Fuente principal del sesgo. |
| Configuración inicial | Se inserta `isEnabled:true` y `position:'first'` en toda base sin journal de la semilla; el onboarding permite omitir y no depende de HOME. | **CRITICAL (HOME-F01).** |
| Onboarding/UI | Primer botón «Conectar con CHATSY HOME»; el botón genérico abre la pantalla de proveedores, que sin selección previa elige el primer proveedor visible: HOME. | **HIGH (HOME-F02).** |
| Orden de proveedores | `PREFERRED_PROVIDER_IDS` contiene `chatsy-home` junto a Command Code, OpenCode y locales. | MEDIUM (HOME-F04). |
| Ciclo de vida | La versión de la semilla es el hash de la fila; si cambia, `SeedRunner` la vuelve a ejecutar y la recrea si faltaba. | **HIGH (HOME-F03).** |
| Modelos predeterminados | Ninguno: la semilla no crea modelos ni preferencias de modelo. | Sin acoplamiento funcional (positivo). |
| Prompts, asistentes y agentes | Sin referencias funcionales a HOME; los vínculos son por `providerId::modelId`. | Sin acoplamiento funcional. |
| Skills, MCP y bases de conocimiento | Sin referencias funcionales a HOME. | Sin acoplamiento funcional. |
| Migraciones SQL | Ninguna inserta o referencia HOME; el acoplamiento está en seeders de arranque. | No requiere migración estructural. |
| Traducciones | Clave `onboarding.welcome.connect_chatsy_home` en 19/19 catálogos; solo es-MX la traduce. | LOW (HOME-F05). |
| Servicios internos / telemetría | No hay servicio, proceso, cliente, cuenta ni telemetría específicos de HOME. | Sin acoplamiento funcional. |
| Fallbacks | No hay fallback específico de HOME; el fallback genérico de modelos es opt-in y apagado por defecto. | Sin acoplamiento HOME; riesgo SEC-05. |
| Pruebas | Solo siembra/no sobrescritura y atribución/routeado; sin pruebas de borrado durable, onboarding neutral, orden ni no-red. | Cobertura insuficiente. |
| Documentación / empaquetado | Notas históricas y `PROVIDERS_VALIDATION.md`/`IDENTITY.md` presentan el estado anterior como contrato. No hay servicio HOME empaquetado ni configuración de build que lo incluya. `docs/chatsy/IDENTITY.md:21` usa `chatsy-data/home` como directorio de datos, no como servicio. | LOW documental; informativo en empaquetado. |

### 4.2 Búsqueda cuantitativa

- 71 coincidencias literales en `src` (incluye 19 archivos de locales); 0 en `packages`, `scripts`, `tests` y `.github`; 5 en `resources`, todas texto de notas de versión/histórico o marca.
- En `docs/chatsy` hay referencias históricas de misiones previas; no se modificó ninguna.
- La semilla se registra después de `PresetProviderSeeder`, y su inserción con `position:'first'` la vuelve la primera fila visible.

## 5. Hallazgos por severidad

La clasificación es de esta auditoría: CRITICAL bloquea el objetivo de independencia; HIGH debe cerrarse antes de autorizar la implementación definitiva; MEDIUM/LOW se gestionan en la misión de implementación/documentación; INFORMATIONAL documenta hechos o controles positivos. `MIG-01` y `MIG-02` son restricciones de alto riesgo si se ignora la estrategia, no defectos del producto actual.

| ID | Sev. | Hallazgo | Evidencia principal |
|---|---|---|---|
| **HOME-F01** | **CRITICAL** | Semilla automática de CHATSY HOME habilitada y en primer lugar en todo perfil nuevo; no es opt-in. | `ChatsyHomeProviderSeeder.ts:18-64`; `seederRegistry.ts:48-49`; `DbService.ts:149-152`. |
| HOME-F02 | HIGH | Onboarding con CTA exclusiva de HOME; el flujo genérico también aterriza en HOME si no hay selección previa. | `OnboardingPage.tsx:278-309`; `ProviderSettingsPage.tsx:99-111`; `ProviderList.tsx:30-40,180-186`. |
| HOME-F03 | HIGH | La eliminación de HOME no sobrevive a un cambio futuro de la definición de semilla: se recrea habilitada y primera. | `ChatsyHomeProviderSeeder.ts:44-64`; `SeedRunner.ts:33-41`. |
| HOME-F04 | MEDIUM | Lista estática de proveedores preferidos con `chatsy-home`; el trato depende del ID comercial. | `ProviderList.tsx:30-40,180-186`. |
| HOME-F05 | LOW | Constante de ID duplicada y traducción de la CTA solo en es-MX (19 locales). | `OnboardingPage.tsx:44`; `i18n/locales/*.json`. |
| HOME-F06 | LOW | Documentación activa describe la semilla y prioridad como contrato deseado; debe distinguirse de historia. | `PROVIDERS_VALIDATION.md:54-55`; `IDENTITY.md:35`; `CHANGELOG.md:727,751`. |
| HOME-F07 | INFORMATIONAL | Control positivo: no hay dependencia de servicio/login/modelo, y HOME no recibe cabeceras automáticas de CHATSY STUDIO. | Ausencia de llamadas; `src/main/ai/utils/provider.ts:79-105`; `providerAttributionHeaders.test.ts:225-252`. |
| **LAI-01** | **HIGH** | Un proveedor custom no puede declarar autenticación opcional/inexistente; el asistente y la prueba de salud exigen llave ficticia. | `schemas/providers.ts:98-121`; `ProviderService.ts:326-355,507-546`; `ProviderApiSetupDialog.tsx:275-307`; `healthCheck.ts:41-49`. |
| LAI-02 | HIGH | `providerSettings.timeout` no se aplica; chat usa solo inactividad de 120 min y el descubrimiento no lleva plazo. | `provider.ts:183-189`; `providerExport.ts:75-77`; `AiStreamManager.ts:2433-2449`; `constants.ts:7`; `modelSync.ts:237-248`. |
| LAI-03 | HIGH | Capacidades desconocidas se vuelven `[]`, streaming se asume `true` y publisher/razonamiento se infieren por ID: contradice `Claim`/`unknown` de 018. | `listModels.ts:216-231,1196-1222`; `ProviderRegistryService.ts:340-355,432-455`; `ModelService.ts:350-360`. |
| LAI-04 | MEDIUM | Varios endpoints en un proveedor custom no generan `endpointTypes` por modelo; todos usan el default salvo edición manual. | `listModels.ts:1196-1222`; `modelSync.ts:38-51`; `config.ts:221-240`. |
| LAI-05 | MEDIUM | OVMS especial está atado al ID canónico y a Windows+Intel; copias/remotos pierden fetcher y visibilidad. | `listModels.ts:567-587`; `ProviderList.tsx:169-170`; `ipc/handlers/ovms.ts:26`. |
| LAI-06 | MEDIUM | Auth fija Bearer + X-Api-Key; `headerName`/`prefix` de `AuthConfigApiKey` no se consumen; no hay esquemas arbitrarios cifrados. | `utils/provider.ts:98-105`; `config.ts:658-669,941-958`; `types/provider.ts:79-85`. |
| LAI-07 | INFORMATIONAL | No existe preset `llama-cpp` ni runtime LLM nativo; el camino es custom OpenAI-compatible y no se requiere empaquetar llama.cpp. | Catálogo de 71; `config.test.ts:258-275`; `localModel/catalog/`. |
| LAI-08 | MEDIUM | Los presets locales canónicos no se pueden eliminar; solo deshabilitar. «Eliminar todos los proveedores locales» no se cumple en sentido estricto. | `ProviderService.ts:991-1001`; `PresetProviderSeeder`; `canManageProvider` en la UI de proveedores. |
| **SEC-01** | **HIGH** | La validación de URL es del renderer y permisiva; main persiste y usa cualquier URL HTTP(S) sin política de destino/consentimiento. SSRF/DNS rebinding quedan sin frontera efectiva. | `renderer/utils/api.ts:71-95`; `schemas/providers.ts:42-48`; `ProviderService.ts:242-283,514-518`; `customFetch.ts:158-200`. |
| **SEC-02** | **HIGH** | Secretos en `extraHeaders` y en userinfo/query de la URL quedan fuera del Vault y en claro en DB/WAL/backups. | `providerSecrets.ts:57-75,116-132`; `types/provider.ts:186-190`; `ProviderCustomHeaderDrawer.tsx:328-349`. |
| **SEC-03** | **HIGH** | Redirecciones hasta 20 saltos: 307/308 conservan cuerpo y cabeceras personalizadas sensibles pueden pasar a otro origen. | `customFetch.ts:31-33,71-140`. |
| SEC-04 | MEDIUM | HTTP fuera de loopback aceptado sin consentimiento por origen; sin CA/cliente cert por proveedor; el TLS del sistema es correcto. | `renderer/utils/api.ts:71-95`; `utils/provider.ts:98-105`; `listModels.ts:95-109`. |
| SEC-05 | MEDIUM | Fallback de modelos apagado por defecto, pero si el usuario lo activa puede incluir un modelo cloud y reenviar el prompt local. | `retryPolicy.ts:40-50`; `preferenceSchemas.ts:951-953`; `buildFallbackModels.ts:113-165`. |
| SEC-06 | MEDIUM | La importación por deep link pone la API key en Base64 en la URL y en el query de la ventana. | `providersImport.ts:24-53`; `useProviderDeepLinkImport.ts:35-41,93-118`. |
| SEC-07 | MEDIUM | Con modo desarrollador se persisten hasta 512 KB de cuerpos de prompt/respuesta por tramo en JSONL local en claro. | `httpTraceFetch.ts:21-27,40-47,190-200`; `TraceStorageService.ts:226,569-575`. |
| MIG-01 | HIGH (riesgo) | Cambiar el `providerId` invalida el AAD de credenciales y rompe FKs/IDs/referencias; el borrado en cascada y los snapshots sin FK agravan el daño. | `providerSecrets.ts:29-30`; `userModel.ts:37-46`; `ProviderService.ts:976-1041`; `aiUsageRecord.ts:36-57`. |
| MIG-02 | HIGH (riesgo) | Borrar y recrear no preserva modelos, pines, override, selecciones ni credenciales; la semilla los reemplazaría por una fila vacía. | `ProviderService.ts:976-1041`; `aiUsageRecord.ts:36-42`; `painting.ts:21-22`; `miniApp.ts:150-151`. |
| MIG-03 | MEDIUM | El journal de semilla no es tombstone de usuario; un cambio de hash puede recrear la fila eliminada. | `SeedRunner.ts:33-41`; `ChatsyHomeProviderSeeder.ts:44-64`. |
| MIG-04 | MEDIUM | No hay transacción común entre DB principal, Vault y Taste; la migración debe tocar solo `user_provider` y no escribir otros almacenes. | `TASTE_ENGINE_ARCHITECTURE.md §9.1` (propuesta); `withWriteTx` de DB principal. |
| MIG-05 | MEDIUM | El snapshot de recuperación contiene datos sensibles; el backup ZIP v7 no cifra todo. Debe ser local, restringido y fuera del repo. | `CREDENTIAL_VAULT.md:60-89`; `LegacyBackupManager.ts:71-73`. |
| MIG-06 | INFORMATIONAL | La semilla no crea modelos/defaults; los defaults reales del usuario deben conservarse sin reescribir. | `ChatsyHomeProviderSeeder.ts:18-34`; `preferenceSchemas.ts:917,952,1078-1080,1104`. |

**Conteo:** 28 hallazgos únicos — 1 CRITICAL, 10 HIGH, 12 MEDIUM, 2 LOW, 3 INFORMATIONAL.

### 5.1 Riesgos priorizados

| Riesgo | Consecuencia si no se corrige | Hallazgos |
|---|---|---|
| Deriva de producto | Se anuncia independencia mientras la instalación sigue creando y priorizando HOME; el usuario percibe una dependencia. | HOME-F01..F06 |
| Falso “universal” | Un servidor local sin llave exige una llave ficticia; un modelo con tools/vision reales parece no soportarlas o se sobrepromete streaming; los presets locales no se pueden eliminar en sentido estricto. | LAI-01..LAI-06, LAI-08 |
| Fuga de credenciales/datos | Un proveedor o redirección puede recibir secretos/prompt fuera del origen autorizado; DB/backup exponen cabeceras secretas. | SEC-01..SEC-07 |
| Pérdida de datos en migración | Renombrar/borrar el proveedor limpia modelos, defaults y pistas de uso; el re-cifrado queda inservible. | MIG-01..MIG-05 |
| Bloqueo por servidor local | Descubrimiento/chat sin plazo puede quedar “cargando” o retener operaciones indefinidamente; los timeouts no son los que la UI declara. | LAI-02 |
| Incompatibilidad 018 | Recibos con publisher/backend inferidos, reescritura de pasados o secretos en renderer contradicen Universal Provider Registry/Taste Security. | LAI-03; SEC-02; MIG-01; REG-01..REG-06 |

## 6. Evidencia estática y comprobaciones ejecutadas

### 6.1 Comprobaciones ejecutadas (no son pruebas de producto)

| Comprobación | Comando/observación | Resultado |
|---|---|---|
| Línea base y aislamiento | `git worktree add -b mission021-diesel-local-ai-audit ... b5393e94f1`; `git rev-parse HEAD`; `git status --short --branch` | Rama y worktree aislados en `b5393e94f1`; estado inicial limpio; el worktree principal no se tocó. |
| Búsqueda de acoplamiento | Herramienta de búsqueda de contenido sobre el worktree aislado, variantes de CHATSY HOME y `localhost:3000` | 71 coincidencias en `src`; 0 en `packages`/`scripts`/`tests`/`.github`; 5 en `resources`, todas textuales. |
| Catálogo de proveedores | `node scripts/chatsy/check-providers.mjs` (solo lectura, sin red) | Exit 0; `Provider registry: 71 providers; 44 OpenAI-compatible`; presets de OpenAI, Command Code, OpenCode y agentes presentes; `opencode=67, commandcode=0` modelos en `provider-models.json`. |
| Catálogos i18n | Parseo JSON de los catálogos de `src/renderer/i18n/locales` | 19 archivos; 19 con la clave de onboarding; solo `es-mx.json` traducida. |
| Huellas de los ocho documentos 018 | SHA-256 de archivos leídos en el worktree principal | Registradas en §6.2; no se modificaron ni copiaron. |
| Lectura de código y esquema | Herramienta de lectura sobre archivos citados y búsquedas anteriores | Evidencia por línea incorporada en los cinco anexos. |
| Validación documental | `corepack pnpm --config.verify-deps-before-run=false docs:check` con Node 26.15.1 y dependencias del checkout principal enlazadas temporalmente | Exit 0: 1,424 archivos Markdown con enlaces válidos; estructura, frontmatter, Agent Notes, pairing (489 pares), terminología e índice OK. El enlace de dependencias se retiró al terminar. |
| Formato de los nuevos archivos | `.oxfmtrc.json:7-8` ignora `**/*.md`; se revisó además línea final, espacios finales y referencias | No hay gate de oxfmt para Markdown. Las 91 referencias de ruta/línea de los seis entregables resuelven a archivos existentes; 0 líneas fuera de rango. |
| Alcance y estado final | `corepack pnpm --config.verify-deps-before-run=false change:scope --base b5393e94f1`; `docs:affected --base b5393e94f1`; `git status --short`; `git diff --check` | Seis archivos no rastreados en `docs/chatsy/`; 0 archivos rastreados modificados; `docs:affected` no encontró prefijos de código afectados; `git diff --check` exit 0 (sin cambios rastreados). Sin código, DB, artefactos ni commits. |

**Pruebas de producto ejecutadas: NINGUNA.** No se ejecutaron Vitest, Playwright, builds, scripts de migración, restore, vault, servidores simulados, peticiones HTTP reales/simuladas de la app ni validación visual. No se usaron credenciales reales ni datos del propietario.

### 6.2 Evidencia documental de MISIÓN 018 (solo lectura)

Se leyeron los ocho documentos entregados en el worktree principal. En el worktree aislado no existen (son archivos no rastreados allí), por lo que no se enlazan como documentos vivos ni se copiaron. Huellas al corte:

| Documento | Líneas | SHA-256 |
|---|---:|---|
| `UNIVERSAL_PROVIDER_REGISTRY.md` | 291 | `34eb4eb7ba564f3a84106d1ad509eeb4578b39c194bf9ec67a492bd0b00a58b2` |
| `TASTE_ENGINE_ARCHITECTURE.md` | 465 | `0acc0b6c282b5a4f71702790b02c2b90ebb0d4201cb539d4920b75941add2f34` |
| `TASTE_ENGINE_SECURITY.md` | 302 | `b7d131e17a870f2d191f71f85c8aa37d711bdad2c1016217ff8fb8cdcb85d840` |
| `TASTE_DATABASE_SCHEMA.md` | 611 | `2867e10ae2f28ecfbcdc0dc3a19945c9f77826c51b71ee6783798960ae9460a9` |
| `TASTE_SYNC_PROTOCOL.md` | 330 | `407630de20d49ef377df7414467c611353daf22a718df854c7336885fc06bfe5` |
| `TASTE_ENGINE_ACCEPTANCE_TESTS.md` | 264 | `f123597e945242a205bd39a5673028740b11ac6c5598be95ac76ce69192b78a9` |
| `TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md` | 191 | `684420bfe8060e5b3a43c408aa9db32c448ee5914c61a919bdb84e4fa4518722` |
| `TASTE_ENGINE_AUDIT.md` | 209 | `d6e17ef84fc2b8d4c44917882a10a6b8b6b4c2e305b21aee71ced7af4877e4f5` |

Los documentos declaran que Taste y el Universal Provider Registry **no están implementados**; el análisis de compatibilidad se hizo contra su diseño, no contra una ejecución.

### 6.3 Evidencia de código por anexo

- Acoplamiento, flujos, conteo y remediaciones: [DIESEL_HOME_COUPLING_AUDIT.md](DIESEL_HOME_COUPLING_AUDIT.md).
- Matriz de proveedores, reutilización y hallazgos LAI: [DIESEL_LOCAL_AI_PROVIDER_AUDIT.md](DIESEL_LOCAL_AI_PROVIDER_AUDIT.md).
- Fronteras, amenazas y hallazgos SEC: [DIESEL_LOCAL_AI_SECURITY_AUDIT.md](DIESEL_LOCAL_AI_SECURITY_AUDIT.md).
- Preservación, rollback y contraste con los ocho documentos 018: [DIESEL_LOCAL_AI_MIGRATION_AUDIT.md](DIESEL_LOCAL_AI_MIGRATION_AUDIT.md).
- Fixtures, oráculos y matriz `AC-*`: [DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md](DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md).

## 7. Componentes reutilizables y bloques que no deben reescribirse

| Componente existente | Reutilización | Límite / ajuste necesario |
|---|---|---|
| `packages/provider-registry` y sus catálogos generados | Presets, endpoints, auth opcional, modelos y capacidades declaradas por proveedor. | No editar JSON generados a mano; no confundir `ownedBy` con backend observado. |
| `ProviderService` + DTO + esquemas Zod | Persistencia, merge de overrides, claves cifradas y settings; `withWriteTx`. | Añadir contrato de auth y validación de destinos; no crear otro almacén de proveedores. |
| `ProviderRegistryService` / `ModelService` | Separación de ID exacto, ids compuestos, overrides y enriquecimiento. | Corregir `unknown` y publisher inferido; evitar cambios de ID. |
| `resolveProviderAiSdkConfig` + adaptadores | 71 proveedores y familias; Ollama, LM Studio, OVMS, oMLX, Rapid-MLX, LiteLLM, New API y custom. | Un único punto para auth, timeout, redirección y capacidades; no adaptadores nuevos para protocolos estándar. |
| `listModels` por estrategia y fallback OpenAI-compatible | Descubrimiento para protocolos no estándar y fallback universal; permite alta manual. | Añadir procedencia/capabilities y timeouts; corregir OVMS/ID. |
| `Credential Vault` (`vaultCore`, `providerSecrets`) | AES-256-GCM por campo, AAD por providerId, DEK, bloqueo y backups cifrados. | No cambiar formato ni AAD sin migración; nuevos secretos de auth/encabezado deben pasar por aquí. |
| `customFetch` y utilidades de red | Pila Chromium/proxy/TLS coherente; redacciones y pruebas existentes. | Aplicar aquí la política por origen, redirecciones y deadlines; no desactivar TLS global. |
| `ProviderEditorDrawer`, `ProviderModelPullReconcile`, `ModelList`, `ProviderList` | Crear/editar, descubrir, seleccionar, reconciliar y gestionar modelos. | Neutralizar HOME; sustituir categorías por nombre por preferencias/estado del usuario; UI de auth sin llave. |
| `DbService`, `SeedRunner`, `withWriteTx` | Transacciones, migraciones, journal y snapshot. | Retirar la semilla de HOME; usar transacción y backup para la adopción; no modificar Taste. |
| `localModel` en proceso y descargas verificadas | OCR, ASR, TTS y embeddings; catálogo/versiones/hashes y cancelación. | No es un runtime de LLM; reutilizar como patrón, no mezclarlo con `user_provider`. |
| `ai_usage_record` y observabilidad | Uso histórico y trazas locales. | No reescribir snapshots al migrar; preservar redacción y contenido bajo opt-in de desarrollo. |

**No se recomienda:** un segundo registro de proveedores, un `ChatsyHomeService`, un `LlamaCppManager` nativo, un escáner de puertos, empaquetar GGUF ni una reescritura de `ai-core`.

## 8. Bloqueadores y recomendaciones

### 8.1 Bloqueadores (P0) antes de autorizar implementación definitiva

1. **B-01 — Independencia de producto (HOME):** retirar la semilla de todo perfil nuevo, la CTA y la constante duplicada, el ID de preferidos y el fallback de selección inicial. Sin esto, no se cumple la misión aunque el resto funcione. **HOME-F01..F04.**
2. **B-02 — Contrato de autenticación local:** permitir un modo sin auth explícito y otros esquemas respaldados por el Vault; hoy el flujo oficial exige llave y la tratada como obligatoria. **LAI-01, LAI-06, SEC-02.**
3. **B-03 — Política de red en main:** validar destinos, autorizar loopback/LAN explícitamente, bloquear redirecciones cruzadas con cuerpo/cabeceras secretas, deadlines y TLS sin bypass. **SEC-01..SEC-04, LAI-02.**
4. **B-04 — Contrato honesto de capacidades/publisher:** distinguir desconocido de no soportado y no emitir inferencias como evidencia; definir cómo se captura en el futuro recibo universal. **LAI-03, REG-01.**
5. **B-05 — Migración aprobada:** ID histórico conservado, clasificación de variantes, sin rekey, con backup/rollback y prueba de no-resiembra; no tocar Taste/Vault. **MIG-01..MIG-05.**
6. **B-06 — Reconciliación con MISIÓN 019:** cuando concluya, contrastar sus hallazgos con estos antes de la implementación definitiva, por instrucción expresa. Este informe no la sustituye ni la anticipa.

### 8.2 Recomendaciones para la misión de implementación (no ejecutadas aquí)

1. **Fase 0 — Decisiones y contrato (documental):** aprobar alcance, semántica de borrado/ocultamiento de presets canónicos (LAI-08), valores de timeout, UX de autenticación y etiqueta de la fila migrada. Actualizar documentación activa sin reescribir historia.
2. **Fase 1 — Desacoplamiento de producto:** retirar semilla/CTA/preferidos; tratar `chatsy-home` como ID histórico opaco; onboarding genérico; pruebas AC-HOME y AC-MIG sin red.
3. **Fase 2 — Contrato de proveedor:** auth tipada con `none`/Bearer/cabecera/OAuth según haga falta; pedir/almacenar secretos solo en Vault; validar URL y origen en main; aplicar timeout, abort y redirección; exponer errores saneados. Pruebas AC-CFG y AC-SEC.
4. **Fase 3 — Descubrimiento y capacidades:** tri-estado/procedencia, publisher explícito, endpoint por modelo, corregir OVMS/ID, no inferir por nombre; mantener alta manual. Pruebas AC-PROV y AC-REG.
5. **Fase 4 — Migración de datos y verificación:** adopción in-place con snapshot y rollback; probar variantes, Vault bloqueado, idempotencia, portabilidad real y export/import. No usar perfiles reales.
6. **Fase 5 — Reconciliación y aceptación ejecutada:** ejecutar la matriz en entorno autorizado, con evidencia por caso; actualizar documentación y pedir revisión independiente. No hacer push, release ni publicación sin autorización expresa.

## 9. Pruebas diseñadas, pruebas ejecutadas y cierre de la misión

- **Diseñadas:** 70 casos de aceptación con 12 fixtures/entornos simulados y oráculos trazables: 8 `AC-HOME`, 10 `AC-CFG`, 12 `AC-PROV`, 12 `AC-SEC`, 12 `AC-MIG`, 5 `AC-PORT`, 6 `AC-TASTE` y 5 `AC-REG`. Todas están en [DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md](DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md).
- **Ejecutadas:** ninguna prueba funcional, de integración, E2E, de seguridad, de migración, de portabilidad ni de Taste/Registry. Las únicas acciones ejecutadas fueron las comprobaciones estáticas de §6.1.
- **Condiciones para autorizar la implementación:** (1) reconciliación con MISIÓN 019 cuando concluya; (2) aceptación expresa de las decisiones de producto y del plan de migración; (3) cierre de los bloqueadores P0 de seguridad/contrato en el diseño de la misión; (4) definición de entorno de pruebas aislado y criterios de evidencia; (5) misión/worktree independiente y autorización del propietario. Este documento no implementa ni autoriza automáticamente nada.
- **Estado final:** solo seis documentos nuevos en `docs/chatsy/` del worktree aislado. Sin cambios en código productivo, migraciones, i18n, base de datos, vault, artefactos, workflows, CHATSY HOME, CHATSY DRIVE, Mobile, NOVA/EXTRA ni worktree principal. Sin commit, push ni release.

## 10. Conclusión

CHATSY STUDIO v0.3.1 ya tiene la materia prima de un cliente universal de IA local y remota; no necesita un subsistema CHATSY HOME. El trabajo pendiente es quitar la semilla y el privilegio de producto, convertir auth/red/tiempos/capacidades en contratos verificables y migrar conservando la identidad. **Mientras esos puntos sigan abiertos, no puede afirmarse ni “HOME no es dependencia” ni “cualquier LOCAL AI funciona”; el dictamen es NO-GO para ese estado y APPROVED WITH CONDITIONS para iniciar la adaptación después de la reconciliación.**

**BYOLLM — BRING YOUR OWN LARGE LANGUAGE MODEL.**

**ALWAYS PORTABLE. ALWAYS UPDATED. ALWAYS YOURS.**
