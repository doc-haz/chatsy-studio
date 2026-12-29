# CHATSY TASTE ENGINE — Auditoría del sistema existente

> **MISIÓN 018 — DIESEL.** Fase I: auditoría de solo lectura.
> Baseline: `chatsy-development` @ `b5393e94f1` (CHATSY STUDIO v0.3.1), 20 de diciembre de 2026.
> **Estado:** hallazgos estáticos verificados en el checkout. No se ejecutaron la aplicación, pruebas de producto, migraciones, restores, proveedores ni sincronización.

## 1. Resumen

CHATSY STUDIO ya tiene piezas valiosas para construir Taste Engine: almacenamiento SQLite con migraciones, un vault de credenciales portable, un catálogo generado de proveedores y modelos, registro local de uso, memoria por agente, Knowledge Bases con RAG, un harness de prompts común y una interfaz de Configuración madura. Ninguna de esas piezas es hoy un motor de preferencias aprendidas con alcance, historial y sincronización.

Los hallazgos que más condicionan el diseño son:

1. **No existe Taste Engine ni una entidad de proyecto.** `PreferenceService` es un mapa global de ajustes; `agent_workspace` es una ruta local, no un proyecto portable. Las preferencias escritas aparecen en el perfil global y en archivos `USER.md` por agente, sin un registro canónico ni historial.
2. **La memoria y el conocimiento deben permanecer separados.** La memoria de agentes es texto editable y herramientas del modelo; las Knowledge Bases son documentos indexados con recuperación. Ninguna sirve como registro auditable de preferencias.
3. **Falta contexto persistido de ejecución.** `ai_usage_record` registra muy bien tokens, costo y tiempos de invocaciones exitosas, pero no el runtime completo, el endpoint efectivo ni el razonamiento resuelto. La propuesta debe capturarlos sin confundir gateway con backend.
4. **La portabilidad existe, pero el backup de usuario no cubre automáticamente un almacén nuevo.** El ZIP v7 no es cifrado, no incluye todo `chatsy-data` y su restore solo acepta la versión actual. Taste necesita su propio snapshot, cifrado y migraciones, además de integración explícita con backup/restore.
5. **No hay sincronización general ni Google Drive/OneDrive.** El servicio llamado `AutoBackupService` solo programa subidas de backups a local, WebDAV, S3 o Nutstore; no hay merge, conflictos ni versiones por archivo.
6. **Hay dos riesgos de integración concretos:** el perfil global ya se inyecta en chat y agentes, por lo que Taste no debe duplicarlo; y algunas conexiones de agente pueden no reconstruir su prompt al cambiar una preferencia en caliente.

El veredicto y sus condiciones están en [TASTE_ENGINE_ARCHITECTURE.md](TASTE_ENGINE_ARCHITECTURE.md#16-veredicto-de-diesel): **APPROVED WITH CONDITIONS**.

## 2. Método, alcance y evidencias

- Revisión estática del árbol de trabajo, código TypeScript, schemas Drizzle, migraciones, componentes de UI, configuración de build y documentación CHATSY vigente.
- Se inspeccionaron en particular `src/main/data`, `src/main/ai`, `src/main/services`, `src/main/features/knowledge`, `src/main/core/paths`, `src/renderer/routes/settings*` y `packages/provider-registry`.
- Se comprobó el journal de migraciones y el estado del checkout. Al inicio solo existía un archivo no rastreado ajeno a esta misión, `.tmp-validate-physical-d-031.ts`; no se abrió ni modificó.
- La referencia funcional de Command Code se tomó de las tres capturas adjuntas por el propietario, del artefacto local `.commandcode/taste/taste-—-command-code/taste.md` y de la documentación pública oficial consultada el 20-12-2026: [Taste](https://commandcode.ai/docs/taste), [Quickstart](https://commandcode.ai/docs/quickstart) e [Import](https://commandcode.ai/docs/import). No se inspeccionaron binarios de Command Code ni su algoritmo.
- No se abrieron bases SQLite reales, archivos de usuario, credenciales ni `mission017-worktree`. No se hizo red con proveedores, OAuth ni nubes. No se modificó código productivo, configuración ni base de datos.

Toda afirmación de este informe es **HECHO VERIFICADO en lectura estática** salvo que se marque como inferencia o propuesta. Que un comportamiento exista en el código no demuestra que haya sido validado en ejecución.

## 3. Referencia funcional observable: Taste Learning de Command Code

### 3.1 Lo observado

Las capturas del propietario muestran tres comportamientos:

| Captura | Comportamiento observable | Lectura para el diseño |
|---|---|---|
| Nota en el chat | Una línea `taste learned: …` con un porcentaje de confianza y una ruta al archivo de Taste | El aprendizaje puede explicarse en el flujo sin abrir una pantalla administrativa; el porcentaje es una confianza declarada, no una precisión demostrada |
| Ajustes «Taste learning» | Interruptor «From all your chats», «Say when it learns» y selector «From this project» con valor «Same as all chats» | Hay control global y por proyecto, herencia del comportamiento global y opción de aviso |
| «Learned preferences» | Rutas de carpeta global y de proyecto; acciones «Learn» sobre historial del repositorio y sesiones de otros agentes; estado vacío del proyecto | Se puede aprender de fuentes distintas del chat actual mediante una acción explícita y ver el resultado por ámbito |

El artefacto local bajo `.commandcode/taste/taste-—-command-code/taste.md:1-18` es coherente con esa observación. Tiene un encabezado y 17 viñetas autoafirmativas, la mayoría en inglés, cada una con una confianza entre 0.70 y 0.85; incluye preferencias de auditoría, commits locales sin push, honestidad de reportes, es-MX y manejo de fallos. Es un archivo legible y editable. Su ubicación y encabezado permiten atribuirlo razonablemente a la herramienta que lo generó, pero **no** demuestran el algoritmo, la fórmula de confianza ni su precisión.

La documentación oficial de Command Code consultada el 20-12-2026 describe Taste como aprendizaje en segundo plano, con aviso en el transcript, confianza, controles por usuario/proyecto y aprendizaje desde otros historiales. La página oficial es una afirmación del fabricante, no una especificación independiente ni una garantía de comportamiento. Los rótulos exactos de las capturas pueden variar según versión.

### 3.2 Lo que no se puede asumir

- No se conoce el algoritmo de extracción, promoción, deduplicación, decaimiento o resolución de conflictos.
- No está demostrado que el porcentaje sea una probabilidad calibrada ni que el archivo sea la base de datos interna.
- El formato Markdown con viñetas y `Confidence:` no es un contrato de CHATSY. Copiar ese formato no daría historial, integridad, ámbitos de agente/tarea, sincronización ni control clínico.
- Que la herramienta esté encendida por defecto no obliga a CHATSY a adoptar ese valor; las decisiones de privacidad de CHATSY son propias.

### 3.3 Conceptos reproducibles legítimamente

Se adoptan como ideas funcionales, con implementación y formato propios: (a) control global y por ámbito; (b) aviso opcional y no intrusivo de lo aprendido; (c) confianza explícita y editable; (d) aprendizaje desde historial o sesiones de otros agentes solo por acción del propietario; (e) separación entre preferencias globales y de proyecto. Se añaden por diseño: ámbitos de agente y tarea, evidencia, revisión, conflictos, cifrado, portabilidad, sincronización y política clínica conservadora. No se reutilizan código, iconos, nombres de producto ni textos de la interfaz.

## 4. Estado actual por dominio

| ID | Dominio | Evidencia principal | Estado verificado | Límite para Taste |
|---|---|---|---|---|
| C-01 | SQLite, DataApi y migraciones | `src/main/data/db/DbService.ts:41-59,193-205,292-346`; `migrations/sqlite-drizzle/meta/_journal.json` | Una base principal `chatsy-data/profile/Data/cherrystudio.sqlite`; `better-sqlite3` con WAL, claves foráneas y `withWriteTx` síncrono; 63 migraciones append-only (0000–0062); snapshot previo a migración best-effort | No hay tablas de Taste. La base principal no está cifrada. Un almacén separado necesita su propia transacción, checkpoint, migración y backup |
| C-02 | `chatsy-data` y modo portable | `docs/chatsy/PORTABLE_ARCHITECTURE.md:50-126`; `src/main/core/paths/constants.ts:96-136` | Layout portable y resolución dinámica; se crean `profile`, `home`, `config`, `credentials`, `logs`, `temp`, `backups`, `crashDumps`; se valida escritura y 64 MiB libres | El contenido nuevo debe ir bajo `chatsy-data/` y evitar rutas absolutas; el layout no incluye aún `taste/` |
| C-03 | `PreferenceService` y tabla `preference` | `src/main/data/db/schemas/preference.ts:5-13`; `src/main/data/PreferenceService.ts:224-235,415-445,581-590` | Mapa JSON global; PK `(scope,key)` con `scope='default'` en uso; defaults y caché en memoria; algunos valores sensibles se sellan con el vault | No tiene ámbitos de proyecto/agente/tarea, historial, evidencia, aprobación, conflictos ni aprendizaje. No se usa como almacén Taste |
| C-04 | Perfil global de usuario | `src/main/ai/utils/userProfileContext.ts:11-46`; `src/shared/data/preference/preferenceSchemas.ts:873-888`; `src/renderer/components/PersonalProfileFields.tsx:8-23,156-173` | Campos opcionales de nombre, profesión, preferencias personales, instrucciones, tono, longitud y estilo; bloque `<user_profile>` solo si `app.user.profile_context_enabled=true` (falso por defecto); se inyecta en chat y agentes | Es preferencia explícita global en texto libre. Debe integrarse sin duplicarse ni contradecirse con Taste; no tiene historial ni sync |
| C-05 | Asistentes y agentes | `src/main/data/db/schemas/assistant.ts:16-37`; `src/main/data/db/schemas/agent.ts:7-27`; `resources/builtin-agents/cherry-assistant/agent.json:6-20` | `assistant` es definición heredada de modelo+prompt; el «CHATSY Assistant» actual es un Agent builtin `pi-durable`; Agent tiene instrucciones, modelos, herramientas deshabilitadas y configuración JSON | Ninguno es propietario ni almacén de preferencias. Los IDs de modelo/agent no identifican al usuario |
| C-06 | Memoria por agente | `src/main/ai/agents/agentDataDirectory.ts:114-156`; `src/main/ai/mcp/servers/agentMemory.ts:92-145,206-241`; `src/renderer/components/resourceCatalog/dialogs/edit/AgentMemoryPanel.tsx:91-140` | Archivos por agente `SOUL.md`, `USER.md`, `memory/FACT.md`, `memory/JOURNAL.jsonl`; el editor escribe con versión esperada; la herramienta MCP `agent-memory` permite al modelo sobrescribir FACT o añadir al diario; se inyecta como identidad/memoria dinámica | Texto libre, por agente y no por proyecto; no hay evidencia estructurada, aprobación ni historial completo. Taste no debe escribir allí aquello que gobierna |
| C-07 | Memoria MCP global | `src/main/ai/mcp/servers/memory.ts:18-19,81-125,255-282`; `src/main/core/paths/pathRegistry.ts:267-271` | Preset `@cherry/memory` en memoria del proceso; grafo de entidades/relaciones en `$CHERRY_HOME/config/memory.json` (portable `chatsy-data/config`), compartido por quien lo enlace | Es conocimiento global, no preferencia por usuario; puede ser escrito por el modelo. No es namespace válido de Taste |
| C-08 | Historial de conversaciones | `src/main/data/db/schemas/topic.ts:13-38`; `src/main/data/db/schemas/message.ts:18-55,119-209`; `src/main/data/db/schemas/agentSession.ts:14-47` | Topics/mensajes con árbol, ramas, adjuntos, FTS5 y resúmenes de compactación; sesiones y mensajes de agentes con FTS5 y checkpoints propios | Historial y búsqueda, no memoria semántica ni gustos. Sirve como fuente de señales con consentimiento del ámbito; no se sincroniza |
| C-09 | Knowledge Bases y RAG | `src/main/features/knowledge/README.md:3-25,43-68`; `src/main/data/db/schemas/knowledge.ts:23-50,86-119` | Base e ítems en SQLite principal; `raw/` y `index.sqlite` por base con FTS/BM25 y sqlite-vec; herramientas `kb_*` con scope; tipos `file|url|note|directory` fijados en schema | Conocimiento documental, no preferencias. `Knowledge Candidate` no debe indexarse ni embeberse automáticamente; añadir un tipo de ítem exige migración y lector |
| C-10 | Skills | `src/main/data/db/schemas/agentGlobalSkill.ts:6-26`; `src/main/data/db/schemas/agentSkill.ts:14-24`; `src/main/data/db/schemas/agentProvider.ts:9-38` | Biblioteca global con `contentHash`/`version`; activación por agente mediante join; archivos y mirror externo; algunos agentes reciben skills locales del workspace | Instala capacidades y procedimientos; no representa gustos. Taste no debe conceder permisos ni modificar Skills |
| C-11 | Proveedores, modelos y catálogo | `packages/provider-registry/docs/architecture.md:26-34`; `src/main/data/db/schemas/userProvider.ts:31-75`; `src/main/data/db/schemas/userModel.ts:34-114` | Catálogo generado: creadores (`ownedBy`), proveedores (conexión) y ofertas M:N con `apiModelId`; `user_provider` es instancia con endpoints/credenciales; `user_model` guarda deltas del modelo, contexto y reasoning | El catálogo no afirma el backend efectivo. `ownedBy` es declaración de creador. Guardar el `providerId` o el host no responde «quién ejecutó la inferencia» |
| C-12 | Runtime de agentes | `src/main/data/db/schemas/agentSession.ts:14-47`; `src/main/ai/agentSession/AgentSessionRuntimeService.ts:317-353,1409-1416`; `src/main/ai/runtime/aiSdk/params/scope.ts:30-48` | Tipos de agente `claude-code`, `pi-durable`, `local`; ACP es protocolo de algunos presets local; el runtime/modelo efectivo puede variar por sesión. El alcance de invocación rico (`RequestScope`) es efímero | No hay recibo persistido por intento con runtime completo, endpoint y reasoning resuelto; capturarlo sin tocar la DB principal es trabajo nuevo |
| C-13 | Uso, errores y evaluación | `src/main/data/db/schemas/aiUsageRecord.ts:44-91`; `src/shared/data/types/aiUsageRecord.ts:118-173`; `docs/dev/references/ai/ai-usage-records.md:52-54,275-335` | `ai_usage_record` por invocación exitosa con proveedor/modelo, tokens, costo, TTFT, duración y snapshot de precio; solo éxitos; no guarda runtime, endpoint, esfuerzo ni error. Fallos en `message`/`agent_session_message` y `executionFailure` | No hay ratings/thumbs/benchmark ni join analítico directo de errores; los proxies conductuales son débiles. Taste necesita observaciones propias y no debe presentar ausencia de datos como rendimiento |
| C-14 | Backup, import/export y nube | `src/main/services/LegacyBackupManager.ts:71,250-272,1059-1074`; `src/main/services/AutoBackupService.ts:312-377`; `docs/chatsy/CREDENTIAL_VAULT.md:85-89` | Backup de usuario ZIP **sin cifrar**, formato v7; «full» cubre partes de `profile` pero no todo `chatsy-data`; restore es sustituto de snapshot; AutoBackup solo sube a local/WebDAV/S3/Nutstore, sin merge | Un `taste/` nuevo no queda cubierto por el backup actual ni por el ZIP portable; la nube de archivos Google Drive/OneDrive no existe; no hay protocolo de sincronización |
| C-15 | Criptografía y credenciales | `src/main/services/credentials/vaultCore.ts:17-67,102-139,194-244`; `docs/chatsy/CREDENTIAL_VAULT.md:31-58,85-89` | Vault AES-256-GCM con DEK aleatoria envuelta con scrypt; contraseña maestra; bloqueo manual; migración y backup cifrado solo de secretos listados | No cifra la DB general, conversaciones, KB ni backups ZIP. No hay auto-bloqueo. Es reutilizable como custodio de una clave hija, no como cifrado universal |
| C-16 | Interfaz y localización | `src/renderer/components/settingsMenu.ts:52-74`; `src/renderer/pages/settings/SettingsPage.tsx:94-168`; `src/renderer/components/SettingsPrimitives.tsx:24-63`; `src/renderer/pages/settings/NotificationSettings/NotificationSettings.tsx:37-50`; `src/renderer/i18n/locales/es-mx.json` | Sección de Configuración basada en `settingsMenu`, rutas file-based, primitivas de ajustes, notificaciones no modales y catálogos i18n es-MX/es-ES con gate propio | No hay ruta, traducciones ni sección Taste. Ya existen patrones reutilizables de edición con conflicto y de importación con vista previa |

### 4.1 Persistencia y preferencias: detalle relevante

`DbService` abre una conexión síncrona a la base principal y aplica WAL y `synchronous=NORMAL`. `withWriteTx` usa `BEGIN IMMEDIATE`; es atómico dentro del proceso, pero no es un lock entre procesos ni sirve para coordinar un segundo SQLite. Antes de migrar crea un snapshot de la base principal en `chatsy-data/backups/pre-migration` y conserva los cinco más recientes; no encontré una restauración automática de ese snapshot si la migración falla. La detección de migraciones pendientes se basa en el journal y `__drizzle_migrations`.

`PreferenceService` es el almacén de ajustes operativos globales. La tabla reserva una columna `scope`, pero el servicio consulta y escribe solo `default`; los valores se almacenan como JSON y el contrato generado de claves no es una validación Zod completa del valor en `set`. La migración del vault sella solo las claves sensibles catalogadas. Añadir ámbitos e historial a esa tabla mezclaría dos ciclos de vida y obligaría a tocar migraciones ya desplegadas; por eso Taste usa un almacén propio.

`app.user.id` es un UUID local generado si falta y guardado como preferencia (no es autenticación ni una identidad verificada). Puede copiarse, editarse y no se sincroniza con una cuenta. El `space_id` de Taste debe ser nuevo y criptográficamente aleatorio, no una reutilización de ese valor.

### 4.2 Memoria, conocimiento y prompts: detalle relevante

- La memoria de agente se escribe por el propietario en el editor o por el propio modelo mediante `agent-memory`. El servidor `update` sobrescribe `FACT.md`; `append` agrega entradas al diario; `search` busca subcadenas del diario. No hay extracción automática desde conversaciones a archivos de memoria; el modelo puede decidir escribir.
- En chat y agentes, `buildUserProfileContext()` ya inyecta `<user_profile>` con preferencias explícitas si el propietario activó el contexto de perfil. En el assistant se coloca después de `assistant.prompt` (`assembleSystemPrompt.ts:36-87`); en el agente se coloca antes del contexto de workspace/plugins (`buildAgentPrompt.ts:141-185`). Por tanto Taste no puede añadir otro bloque con las mismas frases sin una regla de autoridad y una prueba de no duplicación.
- Hay tres rutas de ensamblado: `assembleSystemPrompt` para assistant/AI-SDK; `buildAgentPrompt`/`PromptBuilder` para Claude Code; `buildAgentPrompt` más secciones dinámicas para Pi Durable. El punto común correcto es resolver antes de esos builders y añadir un bloque en ambos contratos, no ramificar por proveedor dentro de cada adaptador.
- La foto de identidad de Claude/Pi se actualiza dinámicamente, pero el perfil global se materializa al construir conexiones. En Pi Durable no aparece en la firma de conexión; es una inferencia razonable que un cambio de Taste no refresque una conexión caliente. Debe probarse por runtime e invalidar por hash resuelto.
- El grafo `@cherry/memory` es global y compartido; la memoria `agent-memory` es por agente. Un workspace puede compartirse entre agentes y sesiones, y un topic no tiene workspace. Ninguno de los dos ofrece aislamiento por proyecto que Taste pueda heredar.

### 4.3 Conocimiento y Skills: detalle relevante

Knowledge Base es una biblioteca global enlazable por asistentes/agentes. La recuperación usa herramientas y un scope congelado; no se inyecta todo el RAG en el prompt. El índice es un SQLite derivado por base (`Data/KnowledgeBase/<baseId>/.cherry/index.sqlite`), con embeddings y FTS. Es un lugar para documentos y citas, no para reglas de preferencia. Un candidato de conocimiento clínico no debe entrar en su pipeline (ni siquiera un job de embeddings) hasta que el propietario lo apruebe por un flujo distinto.

Las Skills tienen biblioteca, activación por agente, contenido versionado por hash y mirror externo; no encontré historial general de versiones ni rollback. Son capacidades, no gustos. Taste no debe tocarlas.

### 4.4 Cadena de ejecución y rendimiento: detalle relevante

El catálogo de proveedores contiene tres artefactos generados: modelos canónicos, proveedores/canales y ofertas M:N. La canonicalización del catálogo puede quitar prefijos o sufijos de variante; es útil para metadatos, pero **no debe usarse como identidad exacta** de lo enviado. `apiModelId` es el ID de wire y `presetModelId` enlaza el modelo canónico. Un catálogo remoto puede enriquecer modelos; las conexiones del paquete son la autoridad de routing.

En `user_provider`, el endpoint se expresa por `endpointConfigs` y `defaultChatEndpoint`; no existe una columna `providerType` ni un backend. `ownedBy` del catálogo es procedencia declarada del modelo, no prueba de ejecución. `chatsy-home` se siembra como proveedor custom habilitado con `http://localhost:3000/v1` y sin modelos embebidos. `commandcode` es un preset de proveedor y también existe un preset distinto de agente local `command-code`; `opencode` tiene proveedor y runtime ACP. Son planos distintos que no deben colapsarse.

Los tipos de agente actuales son `claude-code`, `pi-durable` y `local`. Los runtimes ACP se expresan como presets `local` con `agent_provider.preset_id`; `agent_provider_binding.model` distingue modelo nativo, por defecto nativo o Cherry. En un agente local con modelo nativo, CHATSY puede no observar la llamada de inferencia; en la rama Cherry sí pasa por su gateway interno con captura de proveedor. Por eso la cadena debe registrar lo observado y declarar desconocido lo demás.

`ai_usage_record` es un hecho local de invocación exitosa, no un recibo completo de intento. Guarda proveedor/modelo, credencial enmascarada, tokens, costo y tiempos; no guarda topicId, endpoint, adapter, runtime, esfuerzo/budget ni error. Los fallos viven en los mensajes (`status='error'`, partes de error, `executionFailure`), con frecuencia sin un `providerId` completo. Los reintentos internos que el SDK no expone no se cuentan. Los resúmenes nativos de agentes (`localTurnUsage`) son otra fuente y no se suman a los totales de proveedor.

No hay tabla de ratings, thumbs, feedback ni benchmark. Las acciones existentes (regenerar, editar-y-reenviar, borrar, pausar) permiten proxies conductuales, pero no demuestran calidad ni causalidad: el propietario puede regenerar por curiosidad o borrar por privacidad. Taste debe distinguir observación explícita de proxy y no presentar tasas de corrección como calidad objetiva.

### 4.5 Portabilidad, backup y nube: detalle relevante

- La base principal portable está en `chatsy-data/profile/Data/cherrystudio.sqlite`. Existen SQLite derivados por Knowledge Base y almacenes propios de Pi Durable; no todos están cubiertos por la misma verificación de backup.
- El backup de usuario v7 es un ZIP sin cifrar. «Full» incluye `cache.json`, IndexedDB, Local Storage y `userData/Data` (menos WAL/SHM de la base principal); no incluye todo `home`, `config`, `credentials` ni `backups`. La restauración exige `appName: "Cherry Studio"`, versión 7 exacta y reemplaza el conjunto tras un journal de restore. No es un mecanismo de sincronización ni de merge.
- `AutoBackupService` solo programa subidas por intervalo a local, WebDAV, S3 o Nutstore; el nombre de archivo incluye host y tipo de dispositivo. No descarga, no compara versiones ni resuelve conflictos. Los términos `auto_sync` son herencia de nombre.
- No hay implementación ni UI de Google Drive o OneDrive en las fuentes revisadas. `cherryCloud` está desactivado en CHATSY y su sincronización histórica es de cuenta/catálogo, no de archivos. `remoteStorage` solo conserva clasificación de errores.
- El Native Updater desactivado sí tiene un backup integral v2 que incluye directorios desconocidos de `chatsy-data` (excepto `updates`, `backups`, `recovery`, `temp`, `crashDumps`) y rollback verificado. No debe usarse como el backup de usuario ni presentarse como activo: `CHATSY_APP_UPDATES_ENABLED=false`. Es una referencia útil de durabilidad, no el plan de Taste.

### 4.6 Criptografía y acceso: detalle relevante

El vault existente cifra valores seleccionados de credenciales y preferencias sensibles con AES-256-GCM y una DEK aleatoria de 32 bytes envuelta por una KEK derivada con scrypt (`N=32768`, `r=8`, `p=1`, sal de 16 bytes). La contraseña maestra no se guarda; el bloqueo vacía la DEK en memoria; no hay auto-bloqueo por inactividad. El formato del vault v1 y sus AAD son específicos de credenciales.

Taste puede reutilizar la DEK del vault como fuente para envolver su propia clave raíz, derivando una KEK de dominio distinto y un AAD propio. No debe reutilizar la DEK directamente como clave de todos los registros ni añadir scopes al vault existente sin revisar el formato. La disponibilidad de Taste queda ligada al desbloqueo del vault; si el vault no está inicializado, Taste no debe almacenar contenido real. El backup cifrado del vault solo contiene el snapshot de secretos, no Taste; la exportación `.chatsy-taste` tendrá su propia clave de recuperación.

### 4.7 Interfaz: detalle relevante

`settingsMenu` es la fuente de verdad de la navegación y la búsqueda; añadir una entrada ahí y una ruta hija en `/settings` es suficiente para una sección propia. Hay primitivas de página, grupos y filas, switches con estado de error, diálogos de confirmación reintentables, avisos no modales y un patrón de edición con versión esperada en `AgentMemoryPanel`. No existe una bandeja de aprendidas/aprobadas ni un Taste en la navegación. Los textos visibles usan i18n con catálogos es-MX y es-ES sujetos a un gate de integridad.

## 5. Matriz de reutilización

| Componente | Decisión | Justificación y límite |
|---|---|---|
| `PreferenceService`, tabla `preference`, claves tipadas de banderas | **Reutilizar para ajustes** | Almacén operativo global para opt-in, avisos y sincronización. No se amplía con ámbitos ni historial de Taste |
| Perfil global (`app.user.*`, `buildUserProfileContext`) | **Reutilizar/adaptar** | Es la captura explícita global existente. Taste lo lee mediante adaptador de compatibilidad y evita duplicar el bloque; no copia en silencio |
| Memoria de agentes y su editor | **Conservar, no usar como registro** | UI de edición con conflicto y archivos por agente son útiles; el dominio y el alcance no son los de Taste. Solo importación explícita a candidatos |
| Memoria MCP y Knowledge Bases | **No reutilizar como preferencias** | Son conocimiento y recuperación; no tienen procedencia de regla ni aprobación. Un candidato clínico nunca se autoindexa |
| `Credential Vault` | **Reutilizar como custodio de clave** | DEK derivada por dominio y AAD propios; no se modifica el formato del vault. La disponibilidad depende del desbloqueo |
| Utilidades de escritura atómica, validación de archivos y locks existentes | **Reutilizar/adaptar** | Escritura `.tmp + fsync + rename` y validaciones de symlink sirven; Taste necesita además transacción SQLite y lock de instancia para sync |
| `ai_usage_record` y `AiUsageRecordService` | **Reutilizar hechos objetivos** | Tokens/costo/tiempos y enlaces a mensajes siguen siendo la fuente. Los recibos Taste aportan runtime/razonamiento/errores y se unen localmente; no se duplican métricas de uso |
| `packages/provider-registry` | **Reutilizar catálogo declarado** | Publisher/catálogo y `apiModelId` enriquecen el recibo; no sustituyen observación del backend. No se editan datos generados a mano |
| `assembleSystemPrompt`, `buildAgentPrompt`, `PromptBuilder`, `buildDurablePrompt`, `RequestContext` | **Adaptar** | Añadir un bloque `owner_taste` resuelto antes del SDK y una regla de precedencia. Requiere pruebas en AI-SDK, Claude Code, Pi Durable y presets local/ACP aplicables |
| `settingsMenu`, `SettingsPrimitives`, rutas, i18n, notificaciones | **Reutilizar** | Nueva ruta/vistas con componentes existentes; avisos discretos, confirmaciones no destructivas y accesibilidad |
| `LegacyBackupManager` y restore v7 | **Adaptar/extender** | Añadir snapshot y restauración del Taste Store cifrado; verificar migraciones compatibles sin romper el formato v7 existente |
| `AutoBackupService` | **No confundir con sync** | Solo es subida de copias. Taste tiene su propio SyncEngine y adaptadores; puede inspirarse en reintentos y programación |
| Native Updater | **No usar como servicio activo** | Está desactivado; sus ideas de backup/journal/rollback son referencia de diseño, no API disponible |
| Clave/identidad de usuario | **Nuevo** | `app.user.id` no es identidad verificada; Taste Space y claves propias. No se reutiliza hostname ni path de workspace |
| Almacén y protocolo de sincronización | **Nuevo** | No existe mecanismo equivalente en el repo; ver [TASTE_SYNC_PROTOCOL.md](TASTE_SYNC_PROTOCOL.md) |

## 6. Brechas frente a la misión

| ID | Brecha verificada | Severidad | Respuesta de diseño |
|---|---|---|---|
| G-01 | No hay Taste Engine, proyecto lógico ni reglas con alcance | Crítica | Almacén nuevo, proyecto lógico y catálogo de facetas; [Arquitectura §7](TASTE_ENGINE_ARCHITECTURE.md#7-alcance-herencia-y-resolución) |
| G-02 | Las preferencias existentes son texto global o archivos por agente, sin historial ni aprobación | Alta | Un solo registro canónico para lo aprendido; adaptador de compatibilidad con perfil; no duplicar en memoria |
| G-03 | No hay aprendizaje de correcciones, ediciones, rechazos o repeticiones | Crítica | Learning Engine con señales, deduplicación, política y candidatos; nunca autoactivar conocimiento clínico |
| G-04 | No hay modelo de evidencia, confianza, frecuencia, aprobación ni vigencia | Alta | Esquema de revisiones, evidencia y política versionada |
| G-05 | No hay forma de identificar un proyecto de manera portable | Alta | `project_target` y enlaces locales separados; nada de paths absolutos ni inferencia por contenido |
| G-06 | El contexto de ejecución relevante no se persiste por intento | Alta | Recibo de invocación inmutable de cinco niveles; estados de procedencia; enlace local con usage |
| G-07 | `ai_usage_record` omite fallos, backend efectivo, runtime, esfuerzo resuelto y no hay ratings | Alta | Registro de performance aparte, intentos fallidos y feedback explícito/proxy etiquetado |
| G-08 | No hay almacén cifrado general; el backup v7 es legible y parcial | Crítica | Snapshot propio cifrado, AEAD por campo con clave envuelta por vault, exportación cifrada; no depender del ZIP v7 |
| G-09 | El backup/restore de usuario no incluye un futuro `chatsy-data/taste/` | Alta | Integrarlo explícitamente con snapshot consistente, verificación y restore; actualizar documentación y pruebas |
| G-10 | No hay sincronización archivo a archivo ni Drive/OneDrive; el «auto backup» solo sube | Crítica para Fase VII | Protocolo de operaciones inmutables y adaptadores nuevos; desactivado por defecto |
| G-11 | No hay protocolo de conflictos, tombstones, versiones ni recuperación de sincronización | Alta | DAG causal, merge determinista, conflictos conservados, restauración por revisión nueva |
| G-12 | No hay invalidación demostrada de conexiones calientes ante un cambio de preferencia | Alta | Hash del bloque en la clave de conexión o invalidación; prueba por runtime; no prometer efecto inmediato donde no se cumpla |
| G-13 | Hay tres fuentes de texto de preferencia (perfil, `USER.md`, ajustes de assistant) con autoridades distintas | Alta | Separar ajustes de asistente, preservar memoria, adaptar perfil y no ingerir `USER.md` sin acción explícita |
| G-14 | No hay validez comprobada de portabilidad de Taste en Linux, USB ni otra PC; el repo solo documenta validaciones parciales de la app | Alta | Pruebas diseñadas en [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md); no afirmar soporte hasta ejecutarlas |
| G-15 | No existen UI, textos i18n, pruebas de aceptación ni OAuth de Taste | Media | Fases de la hoja de ruta; primero local y offline, nube al final |

## 7. Riesgos de la auditoría

| Riesgo | Por qué importa aquí | Mitigación arquitectónica |
|---|---|---|
| **R-01 — Contaminación clínica** | Una edición aislada o una salida del modelo puede parecer una regla médica; aplicarla podría omitir o inventar datos | Lista blanca P2 de presentación, ámbito clínico explícito, umbral de recurrencia, Knowledge Candidate aislado, invariantes no negociables y pruebas sintéticas |
| **R-02 — Doble inyección y contradicción** | Perfil global, `USER.md`, Taste y prompts de agente pueden decir cosas distintas | Una sola resolución; adaptador de compatibilidad; precedencia documentada; tests de prompts en las tres rutas |
| **R-03 — Atribución engañosa** | El catálogo no sabe quién ejecutó la inferencia; culpar al modelo oculta gateway/config | Recibo de intención/procedencia con `unknown`; agrupar por ruta de acceso; sin recomendación automática |
| **R-04 — Pérdida de datos** | Un almacén nuevo fuera del backup v7, una clave sin recuperación o un restore que lo omita pueden borrar años de preferencias | Exportación portable cifrada, recovery code, snapshot propio verificado, integración con backup/restore y pruebas de fallo |
| **R-05 — Fuga por exportación o nube** | Evidencia literal puede contener datos clínicos; un ZIP del backup v7 no está cifrado | Evidencia local-only, allowlist en el pack, AEAD antes de subir, escaneo de secretos, nube opt-in y sin credenciales |
| **R-06 — Corrupción o archivo parcial** | La nube puede exponer un archivo a medio sincronizar; abrir SQLite remoto agravaría el daño | Objetos inmutables, staging local, verificación completa antes de aplicar, snapshots y cuarentena |
| **R-07 — Conflicto silencioso** | Dos dispositivos pueden editar, pausar o borrar la misma regla | DAG de operaciones, reglas de precedencia explícitas, conservar conflictos y revisiones; restore no reescribe |
| **R-08 — Falso aprendizaje** | Un patrón accidental o un texto de tercero puede convertirse en regla no deseada | Señales del propietario, deduplicación por interacción, umbrales versionados, extracción sin autoridad, no autoaplicar texto libre |
| **R-09 — Preferencia que no surte efecto** | Una conexión caliente o un runtime externo puede seguir con el prompt anterior | Invalidación por hash, pruebas de vigencia por runtime, `taste_delivery: unsupported` explícito |
| **R-10 — Deriva del proveedor** | El catálogo cambia y la canonicalización puede fusionar variantes; los IDs no son estables | Guardar `apiModelId` exacto y hechos con fecha; no reescribir snapshots; no normalizar para identidad |
| **R-11 — Fatiga de UI** | Un aviso por cada inferencia compite con la guardia clínica | Avisos no modales y opcionales, historial en Configuración, autoactivación discreta, nada de popups por aprendizaje |
| **R-12 — Superficie criptográfica nueva** | Claves, sync y merge son sensibles a errores; una implementación casera puede dar falsa seguridad | Reutilizar primitivas, AAD versionado, revisión independiente, pruebas de manipulación, límites de recuperación documentados |
| **R-13 — Deriva entre referencia y producto** | Copiar la interfaz o los porcentajes de Command Code no prueba precisión propia ni respeta la clean-room | Conceptos funcionales propios, esquema propio, sin marca/textos ajenos, pruebas con datos propios |
| **R-14 — Coste/latencia y volumen** | Resolver y cifrar en cada turno o guardar evidencia ilimitada puede degradar el flujo | Resolución local determinista, presupuesto de tokens, retención y purga de evidencia, métricas de rendimiento |

## 8. Validación realizada y pendientes

### 8.1 Realizado (solo lectura)

- Revisión de árbol, historial reciente, `git status`, scripts de paquete y documentación CHATSY.
- Conteo y lectura del journal de migraciones: 63 entradas; revisión de schemas y servicios citados.
- Revisión del vault, layout portable, backup, restore, AutoBackup y proveedores.
- Revisión de la referencia observable de Taste y consulta de documentación pública oficial.
- Comprobación de enlaces documentales del repositorio con el gate existente; no es una prueba de producto ni de Taste.

### 8.2 No realizado

- No se ejecutaron pruebas unitarias, integración, E2E, build, migraciones sobre bases pobladas, restores reales, pruebas de corrupción, de encendido o de rendimiento.
- No se abrió la base SQLite real, ni se inspeccionaron preferencias, conversaciones o archivos de usuario; no se usaron credenciales.
- No se probó Command Code, no se accedió a su código y no se validaron sus afirmaciones de precisión.
- No se validó Google Drive, OneDrive, OAuth, WebDAV/S3/Nutstore, ni sincronización alguna; no existe implementación de Taste que probar.
- No se verificó la plataforma Linux, un USB físico ni un segundo equipo para Taste; la documentación de la app mantiene pendientes esas validaciones generales.

Estas ausencias no se subsanan con este documento: delimitan exactamente lo que la misión puede afirmar hoy. Las pruebas que deberán ejecutarse antes de declarar implementada la arquitectura están en [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md); el orden y las condiciones de aprobación, en [TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md](TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md).
