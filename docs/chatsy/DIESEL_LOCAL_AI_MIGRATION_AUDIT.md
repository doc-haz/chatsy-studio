# MISIÓN 021 — DIESEL — Auditoría de migración a LOCAL AI y conciliación con MISIÓN 018

> **Responsable:** DIESEL. **Base funcional:** v0.3.1 (`b5393e94f113d7643b8a83b161b0a46783b868a8`).
> **Fecha de corte:** 2026-12-21. **Modalidad:** diseño estático de migración; no se ejecutó ninguna migración, no se tocaron SQLite/vault reales, no se hicieron conexiones y no se modificó la DB.
> **Resultado:** diseño propuesto, no implementado ni probado en runtime.

## 1. Resumen ejecutivo y dictamen

**Dictamen: la migración debe ser una adopción local y reversible de la fila existente, no un traslado destructivo a otro ID.** El esquema actual ya representa a `chatsy-home` como `user_provider` personalizado; la mayor parte de “migrar” consiste en retirar la semilla y los privilegios de presentación, conservar la fila y sus modelos/credenciales, y decidir solo si una fila prístina debe quedar archivada/deshabilitada. Renombrar `providerId`, borrar y recrear, o tocar los tokens cifrados sin descifrarlos son las alternativas peligrosas.

La migración puede preservar **todos** los datos relevantes sin copiar secretos a texto claro: conserva el `providerId` histórico `chatsy-home` como identificador opaco, las llaves cifradas con su AAD, los `user_model.id` compuestos, las preferencias y todas las referencias. No inicia conexiones y se apoya en el journal de migraciones/estado ya existente en main.

| Decisión propuesta | Motivo |
|---|---|
| Mantener `providerId = 'chatsy-home'` como ID histórico opaco para la fila existente | Evita romper AAD de credenciales, FKs, IDs de modelo y recibos futuros. Deja de tener privilegios cuando el código deja de consultarlo por nombre. |
| No crear filas nuevas, no clonar y no renombrar el ID en v1 | Un clon/rekey exigiría descifrar, re-cifrar y remapear referencias distribuidas; aumento de riesgo sin beneficio funcional. |
| Retirar la semilla del producto antes de la migración de datos | Si se migra y la semilla sigue activa, una actualización puede recrear la fila eliminada (HOME-F03). |
| Conservar datos distintos por variante: ausente, prístina, personalizada, con referencias | La configuración del usuario no es descartable. Solo la fila no usada que coincide con la semilla puede deshabilitarse de forma conservadora. |
| No consultar red, modelos, ni salud durante la migración | Requisito explícito y evita enviar credenciales a un servicio ausente. |
| Snapshot local previo y rollback de la transacción | Recuperabilidad; el snapshot contiene datos sensibles y debe tener permisos restringidos, nunca ir al repositorio. |

## 2. Inventario de datos y referencias que deben preservarse

La tabla siguiente resume los vínculos encontrados en el esquema Drizzle y las migraciones. No pretende ser un grafo exhaustivo de todo el producto; identifica por qué renombrar/eliminar el proveedor no es seguro.

| Capa | Tabla/campo | Relación o comportamiento | Consecuencia para la migración |
|---|---|---|---|
| Proveedor | `user_provider.provider_id`, `preset_provider_id`, `name`, `endpoint_configs`, `default_chat_endpoint`, `api_keys`, `auth_config`, `provider_settings`, `is_enabled`, `order_key` | PK; `preset_provider_id` nulo = custom. `api_keys`/`auth_config` pueden ser sobres cifrados. | Conservar la fila y todos los campos; cambiar solo `is_enabled` en el caso prístino y, opcionalmente, nombre visible con acción explícita. |
| Modelos | `user_model.provider_id` FK a `user_provider` con `ON DELETE CASCADE`; `user_model.id = providerId::modelId` | `src/main/data/db/schemas/userModel.ts:37-46`; migración `0000_orange_jasper_sitwell.sql:780-800`. | No borrar/recrear ni cambiar `provider_id`; conservar `id`, `apiModelId` exacto, settings, contexto y razonamiento. |
| Credenciales | `api_keys` / `auth_config` cifrados con AAD `chatsy:provider:<providerId>:api_keys:v1` / `:auth_config:v1` | `src/main/services/credentials/providerSecrets.ts:29-30,57-75,116-132`. | Si el `providerId` cambia, el texto cifrado deja de autenticar. Si se decide un rekey, debe hacerse descifrando y volviendo a cifrar con el nuevo ID dentro del main y con el Vault desbloqueado. |
| Referencias de modelos con FK | `assistant.model_id`, `message.model_id`, `agent.model`, `agent.plan_model`, `agent.small_model`, `agent_session.model`, `agent_session_message.model_id`, `knowledge_base.embedding_model_id` (sin acción), `rerank_model_id` (set null), `agent_task.model`, etc. | `assistant.ts:27-41`; `message.ts:39-40`; `agent.ts:15`; `agentSession.ts:26`; `agentSessionMessage.ts:25`; migraciones `0000...:16-18,108,304,503-504,622`, `0010...:22`, `0032...:25`, `0038...:1`, `0040...:25`, `0061...:44`. | Conservar el ID del modelo evita cascadas set-null y pérdida de selecciones. |
| Referencias sin FK | `ai_usage_record.provider_id`, `.model_id`; `painting.provider_id`, `.model_id`; `mini_app_installation.ai_model_id`, `.ai_quick_model_id`; preferencias de modelo; `local_model` JSON en sesiones; posiblemente otras columnas JSON. | `aiUsageRecord.ts:36-57` documenta que son snapshots sin FK para no cambiar atribución al renombrar/eliminar; `painting.ts:21-22`; `miniApp.ts:150-151`; `preferenceSchemas.ts:236,306,558,562,610`. | No hay cascada que salve estas referencias. Cambiar el ID exigiría inventariarlas y reescribirlas; conservar `chatsy-home` las preserva sin tocar. |
| Defaults y selecciones | `chat.default_model_id`, `chat.retry.fallback_model_ids`, `feature.quick_assistant.model_id`, `feature.reasoning.model_id`, `feature.translate.model_id`; predeterminados de agentes/asistentes; defaults por categoría que el usuario haya elegido. | `preferenceSchemas.ts` líneas citadas; defaults `null`/`[]` en 917, 952, 1078-1080, 1104. La semilla no crea defaults de modelo. | Si el usuario tiene un modelo `chatsy-home::…` como default, la migración no lo cambia ni lo limpia. Solo una fila sin referencias puede deshabilitarse. |
| Historial y exportaciones | `message`, `ai_usage_record`, exportaciones Markdown, snapshots de conversación, títulos y procedencia. | El historial conserva IDs de modelo históricos; los exportadores pueden mostrar proveedor. | No reescribir mensajes, uso ni exportaciones. La narrativa “migrado de CHATSY HOME” puede añadirse sin modificar datos históricos. |
| Vault y backups | `vault.json`, `chatsy-credential-backup-v1`, backups v7 y respaldo integral del updater. | `CREDENTIAL_VAULT.md:60-89,144-170`; `LegacyBackupManager.ts:1-17,71-73`. El backup ZIP v7 no cifra todo el perfil. | Un snapshot de migración debe ser local, con permisos restringidos; no copiar secretos descifrados a archivos, logs ni repo. Probar restauración del snapshot antes de declararla recuperable. |
| Taste Engine | Futuro `chatsy-data/taste/taste.sqlite`, `keyring.json`, ledger y recibos. | Aún no existe implementación (018); el recibo debe ser inmutable y `providerInstanceRef` es un alias HMAC del ID. | La migración no debe escribir en Taste. Si Taste ya estuviera activo en el futuro, sus recibos anteriores conservan el alias del ID previo. |

### 2.1 Por qué el nombre del proveedor no es su identidad

`name` es un dato visible y editable; `providerId` es la identidad local que compone IDs de modelo y AAD. El nombre por defecto “CHATSY HOME” puede conservarse como procedencia o cambiarse por una etiqueta neutra si el usuario lo confirma, pero **cambiar el nombre visible no requiere tocar el ID**. Esto permite eliminar el tratamiento privilegiado sin romper credenciales ni referencias. La propuesta no elimina el literal histórico de migración ni de los recibos; lo confina a código de detección/migración inerte.

## 3. Hallazgos y restricciones de migración

### MIG-01 — Renombrar o recrear `providerId` rompería integridad criptográfica y referencias

- **Severidad:** HIGH (restricción de riesgo si se intenta una migración ingenua).
- **Evidencia:** AAD con `providerId` en `providerSecrets.ts:29-30,57-75,116-132`; FK en cascada `user_model.provider_id` en `userModel.ts:41-44`; IDs compuestos en `model.ts:131-197`; referencias sin FK en `aiUsageRecord`, `painting`, `miniApp` y preferencias. Las eliminaciones de proveedor borran modelos, pines, plugin storage y limpian `local_model`/sesiones (`ProviderService.ts:976-1041`).
- **Impacto:** un `UPDATE user_provider SET provider_id=…` con FKs activas no tiene `ON UPDATE CASCADE` y puede fallar o dejar referencias huérfanas; mover datos a otro ID sin re-cifrar invalida las llaves; borrar y recrear dispara cascadas y puede limpiar selecciones. Copiar el blob cifrado a otro ID (mismo texto, nueva AAD) produce fallo de descifrado.
- **Remediación/decisión:** no cambiar el ID de la fila existente. Si en el futuro se requiere un ID nuevo, será una operación separada, offline y con mapa de referencias, re-cifrado desde el Vault desbloqueado, recuentos por tabla/JSON, rollback y pruebas de todos los consumidores. No entra en el alcance de la primera migración.

### MIG-02 — Eliminar y recrear tampoco es aceptable

- **Severidad:** HIGH si se usa como estrategia.
- **Evidencia:** `ProviderService.delete` elimina modelos en cascada y purga pines, plugin storage y sesiones (`ProviderService.ts:976-1041`); los campos de uso e historial están deliberadamente sin FK (`aiUsageRecord.ts:36-42`); la semilla recrearía un proveedor vacío con nuevas llaves ausentes.
- **Impacto:** se perderían modelos, selecciones, overrides, pines y credenciales, mientras los recibos históricos quedarían apuntando a un proveedor distinto. Es exactamente lo contrario de “preservar conversaciones, asistentes, agentes, identificadores, modelos, configuraciones y credenciales”.
- **Remediación:** actualizar la fila existente in situ o no tocarla; no usar `ProviderService.delete`/recreación como migración.

### MIG-03 — La semilla puede resucitar tras una actualización

- **Severidad:** MEDIUM en esta auditoría (duplicado de HOME-F03 en el plan de datos).
- **Evidencia:** `SeedRunner.ts:33-41`; `ChatsyHomeProviderSeeder.ts:44-48,50-64`.
- **Impacto:** si se borra la fila y luego se publica una versión que cambia el hash de semilla, se recrea un proveedor habilitado. El journal no es un tombstone de usuario.
- **Remediación:** la implementación debe retirar la semilla del registro **antes** de habilitar la migración que borra o archiva; conservar `app_state/seed:chatsyHomeProvider` sin reescribir para que una versión anterior vuelva a verlo y no re-siembre si se hace rollback del binario. Probar explícitamente la actualización con cambio de versión de semilla y la eliminación posterior.

### MIG-04 — No existe atomicidad entre DB principal, Vault y Taste

- **Severidad:** MEDIUM.
- **Evidencia:** SQLite principal y `chatsy-data/taste/` serían bases separadas (TASTE_ARCHITECTURE §9.1); el Vault es un archivo aparte (`CREDENTIAL_VAULT.md:17-50`); el updater tiene su propio backup integral desactivado. `withWriteTx` solo coordina la DB principal.
- **Impacto:** una migración que pretenda modificar simultáneamente proveedor, secretos y Taste no puede ser atómica entre archivos; un fallo intermedio dejaría recibos o credenciales incoherentes.
- **Remediación:** la adopción propuesta toca **solo** columnas no secretas de `user_provider` (si corresponde) en una transacción de la DB principal y no modifica Vault ni Taste. Si una implementación futura necesita re-cifrar o cambiar Taste, deberá usar snapshots por almacén, write barrier, journal de recuperación y conciliación explícita; no prometer atomicidad distribuida.

### MIG-05 — Recuperabilidad y secretos del snapshot

- **Severidad:** MEDIUM.
- **Evidencia:** `CREDENTIAL_VAULT.md:85-89` (backups generales no cifrados por defecto); `LegacyBackupManager.ts:71-73` (backup v7); pruebas existentes de migración de la DB principal no se ejecutaron aquí.
- **Impacto:** el snapshot necesario para recuperar una migración contiene DB completa, posiblemente texto de conversaciones y llaves cifradas; si se coloca en el repo, en una carpeta compartida o en logs, aumenta la exposición.
- **Remediación:** snapshot con permisos de propietario, fuera del repo, ruta de datos de la app, naming de cuarentena y retención definidos; integrar con el mecanismo de backup existente sin duplicar secretos en claro. Nunca incluir el snapshot ni credenciales en el informe o en fixtures.

### MIG-06 — La semilla de HOME no crea defaults, pero los defaults del usuario sí importan

- **Severidad:** INFORMATIONAL.
- **Evidencia:** `ChatsyHomeProviderSeeder.ts:18-34` no inserta modelos ni preferencias; `preferenceSchemas.ts:917,952,1078-1080,1104` tienen defaults nulos/vacíos.
- **Lectura:** en una instalación nueva sin configuración, deshabilitar/archivar la fila prístina no rompe defaults. Si el usuario sí creó modelos o los seleccionó, esos datos deben clasificarse como personalizados y conservarse activos.

## 4. Estrategia de migración recomendada (diseño, no implementación)

### 4.1 Secuencia propuesta

1. **Congelar y verificar precondiciones.** Comprobar versión de esquema, estado del Vault, ausencia de escritores de proveedores/modelos (el main coordina; la UI debe quedar en solo lectura para proveedores durante la operación). No abrir red. No modificar Taste ni ejecutar limpieza de archivos.
2. **Clasificar la variante** de la fila `chatsy-home` sin leer secretos:
   - `AUSENTE`: no hay fila → no-op registrado; no recrear.
   - `PRISTINE_SEED`: coincide con la semilla exacta (nombre, `presetProviderId:null`, único endpoint HTTP://localhost:3000/v1, endpoint OpenAI Chat Completions, `apiKeys:[]`, `authConfig:null`, `providerSettings:null`, `isEnabled:true`); no existen `user_model.provider_id='chatsy-home'` ni referencias en preferencias/agentes/asistentes/sesiones.
   - `CUSTOM_OR_REFERENCED`: cualquier otro caso (nombre editado, otro host, llave, modelo, preferencia, cambio de ajustes, etc.).
   - `AMBIGUA/INVÁLIDA`: JSON no parseable, cifrado corrupto o datos inesperados → no tocar; informar error saneado.
3. **Seleccionar el efecto mínimo:**
   - `AUSENTE`: nada.
   - `PRISTINE_SEED`: conservar fila, endpoints, ID y journal; poner `isEnabled=false` y, si se desea, etiqueta neutra solo sobre el nombre por defecto. No borrar. Es un proveedor personalizado archivado que el usuario puede renombrar, configurar o eliminar después.
   - `CUSTOM_OR_REFERENCED`: no deshabilitar ni renombrar automáticamente; conservar todo. La fila ya es `presetProviderId:null`; tras retirar las ramas de privilegio, se comporta como un custom normal. Ofrecer en la UI una acción informativa “migrado de CHATSY HOME” y un botón opcional para renombrar; no es requisito técnico.
   - `AMBIGUA`: no modificar; reportar diagnóstico sin llaves ni URL completa.
4. **Aplicar en transacción local síncrona** (`DbService.withWriteTx`), registrando una marca idempotente de migración (por ejemplo, una clave nueva en `app_state` o mecanismo equivalente de migración de datos ya existente) con versión, decisión, fecha y recuentos no sensibles. No reutilizar el journal del seeder como tombstone de usuario.
5. **Verificar postcondiciones.** Para todas las variantes: `PRAGMA foreign_key_check` sin filas (o comparación de integridad), recuentos de `user_provider`, `user_model`, `assistant`, `message`, `agent`, preferencias y claves sin cambios; para credenciales, comparar huellas del texto cifrado o el digest del campo sin descifrarlo. Para Taste: huella de archivos si ya existe (el diseño 018 no la implementa hoy).
6. **Cerrar sin red.** No invocar descubrimiento, prueba de conexión, precarga de modelos, actualizador ni retry. El arranque debe completar con un cortafuegos simulado; ver AC-MIG-04 y AC-NET-01.

### 4.2 Por qué no se re-cifra ni se mueve la llave

Al conservar `providerId`, la AAD sigue siendo la misma y no hace falta abrir el Vault para migrar. Si la aplicación está en modo empaquetado con el Vault bloqueado, la meta de conservar el blob cifrado se cumple sin exponerlo; el usuario podrá desbloquearlo después para usar el proveedor. Un rekey sería una operación explícita distinta y debe aplazarse hasta que existan pruebas de integración con Vault y todos los consumidores de IDs.

### 4.3 Reversibilidad y recuperación

| Punto de fallo | Estado esperado | Recuperación |
|---|---|---|
| Antes de escribir | Sin cambios. | Reintentar o cancelar. |
| Dentro de la transacción | Rollback completo de la DB; sin cambios en Taste/Vault. | Se conserva el snapshot previo y la marca de intento puede quedar registrada fuera de la transacción solo si es seguro; no dejar estado parcial. |
| Después de confirmar | Fila prístina deshabilitada (o custom intacta). | Rollback lógico: restaurar `isEnabled` y nombre previo desde el registro de migración; no hace falta re-cifrar ni remapear nada. |
| Snapshot/restauración | La versión previa de la app abre la DB/archivos restaurados; la fila existe con su ID. | Restauración completa en app cerrada por el mecanismo de backup existente, verificada con recuentos y hashes. No hacerlo con la app en ejecución. |
| Rollback a binario v0.3.1 | La fila conserva `chatsy-home` y su journal; el seeder v0.3.1 la considera existente. | No se requiere recrear el proveedor. Si se hubiera eliminado la fila desde la nueva versión, el journal evita resiembra mientras no cambie la versión de semilla. Actualizar documentación para no restaurar la CTA como contrato. |

La migración debe ser **idempotente**: ejecutarla dos veces no cambia recuentos, no re-cifra, no re-habilita una fila deshabilitada ni crea duplicados. Si la fila prístina fue editada después, la segunda ejecución la clasifica `CUSTOM_OR_REFERENCED` y no la toca.

## 5. Exportación, importación y portabilidad

- **Backup completo de la app:** el backup/restore incluye la DB principal. Conservar el `provider_id` histórico garantiza que las conversaciones, el uso, los defaults y los exports sigan resolviendo después de restaurar. Un restore debe validar que no existan conflictos de ID y que no se haya filtrado un `vault.json` sin su correspondiente DEK utilizable.
- **Exportación/importación de proveedor:** la importación por enlace/JSON existente (`useProviderDeepLinkImport`, `providersImport`) no es un backup completo: solo transporta un proveedor, su llave en claro en URL y no modelos/conversaciones. No usarla para la migración. Si se ofrece un export portable de proveedor, los campos secretos deben seguir en el Vault o en un sobre cifrado; no exportar `extraHeaders` sensibles en claro.
- **Colisiones de ID:** si un perfil importado contiene `chatsy-home` y el destino ya tiene otro, las políticas actuales de merge/replace del importador de proveedor no garantizan preservar preferencias; la importación de perfil completo debe tratarse como restauración (reemplazo controlado), no como merge silencioso. El test de importación debe usar una copia aislada y comparar IDs y recuentos.
- **Cambio de letra de unidad:** los IDs y URLs de proveedor no dependen de la letra. Un perfil portable copiado con la app cerrada debe abrir con las mismas filas y llaves siempre que también se copie el Vault y la base; no hay rutas absolutas nuevas que introducir. La aceptación separa renombrado de ruta (simulable) de letra de unidad real (requiere volumen asignado en un entorno de prueba; no se declara validado).
- **Taste Engine:** los paquetes `.chatsy-taste` excluyen proveedores y credenciales por diseño (SYNC_PROTOCOL §2); la migración no debe empaquetar config de proveedor dentro de ellos ni incluir llaves en el backup de Taste. La metadata del proveedor no pertenece al Taste Space.

## 6. FASE E — Contraste con los ocho documentos de MISIÓN 018

Los ocho documentos se consultaron desde `C:\Azuara\Chatsy Studio\docs\chatsy` sin modificarlos. No forman parte del commit base del worktree aislado; sus hashes y estado de lectura están en [MISSION_021_REPORT.md](MISSION_021_REPORT.md). Se tratan como **diseño propuesto**, no como funcionalidad implementada.

| Documento (018) | Resumen relevante para LOCAL AI | Contraste / conflicto | Decisión propuesta |
|---|---|---|---|
| `UNIVERSAL_PROVIDER_REGISTRY.md` | Cinco niveles con `Claim<T>` y `unknown` obligatorio; catálogo ≠ backend; `wireModelId` exacto; receipts inmutables; no deducir publisher del nombre; capturar en main. | **Conflicto real con LAI-03:** el código actual usa `ownedBy` inferido por ID/servicio y `supportsStreaming:true` por defecto; no distingue capacidad desconocida. También el recibo usa `providerId`/alias HMAC: renombrar el proveedor rompería continuidad (MIG-01). | Corregir modelo/captura antes de emitir recibos; tratar publisher/backend como unknown por defecto; mantener IDs estables. No implementar recibos en esta misión. |
| `TASTE_ENGINE_ARCHITECTURE.md` | Preferencias independientes del modelo/proveedor; almacén separado; perfil no duplicado; captura por intento; `unknown` honesto; no cambiar modelo automáticamente. | No hay conflicto con preferencias por proveedor: el diseño exige que Taste no dependa de él. Sí hay dependencia compartida del `providerId` en recibos (alias HMAC) y en evidencia de contexto; la migración de proveedor no debe reescribir Taste. | Conservar ID, no tocar Taste; incluir pruebas de que cambiar/eliminar un proveedor no altera reglas ni recibos históricos. |
| `TASTE_DATABASE_SCHEMA.md` | Store separado, AEAD por registro, migraciones staged con snapshot; `local_evidence` local-only; paquetes `.chatsy-taste`; `execution_context` cifrado. | **Tensión de persistencia:** “no agregar tablas a la DB principal” y snapshot propio del Taste Store no pueden asumirse atómicos con la migración de `user_provider`; el backup v7 actual no cifra todo. | No hacer migración cross-store. Snapshot de DB principal separado del snapshot de Taste; no añadir columnas nuevas de proveedor al Taste Store. Las mejoras de backup se implementan en la misión de Taste con sus gates. |
| `TASTE_SYNC_PROTOCOL.md` | Allowlists; nunca sincroniza proveedores, credenciales, prompts ni conversaciones; núcleo local sin red; sync opt-in. | No hay conflicto si se mantiene la frontera. Un intento de portar credenciales de proveedor o “migrar” a través de `.chatsy-taste` violaría la allowlist. | Mantener proveedores y Vault fuera de Taste Sync. Verificar en export/import que no aparecen URLs, llaves ni IDs de conversación. |
| `TASTE_ENGINE_SECURITY.md` | Renderer no posee claves; bloqueo del Vault fail-closed; logs sin contenido; OAuth/tokens no salen; import staging. | **Tensión con SEC-02/SEC-06:** hoy el renderer ve la API key en el flujo de importación por URL y en el editor; `extraHeaders` queda fuera del Vault. Taste exige que el renderer no reciba secretos. | Extender el modelo de Vault/auth también a LOCAL AI; no reutilizar el flujo de deep-link para migrar llaves. Las pruebas SEC-01..07 deben preceder a cualquier promesa de seguridad de recibos Taste. |
| `TASTE_ENGINE_ACCEPTANCE_TESTS.md` | AC-PROV exige `unknown`, no inferir backend, privacidad de URLs; AC-DATA/PORT/SYNC/SEC. Estado: ninguna prueba ejecutada. | No hay conflicto de objetivos, pero el contrato actual no cumple AC-PROV-02/05/08/09/12 por los hechos de LAI-03 y SEC-02. Nuestras pruebas propias son independientes; no se declara PASS de Taste. | Añadir las pruebas de contrato LOCAL AI a la futura misión; no ejecutar ni marcar PASS las de Taste hasta que exista el código. |
| `TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md` | Implementación no autorizada; Taste se desarrolla en misión aparte; no tocar DB principal; pruebas reproducibles. | La migración de `chatsy-home` es cambio de datos en la DB principal y debe pertenecer a la misión LOCAL AI, no a Taste. La hoja de ruta recomienda no reabrir decisiones de Taste sin justificar. | Separar ambas iniciativas; la única reconciliación necesaria es la interfaz de recibos/IDs y el Vault. No crear tablas Taste para resolver el acoplamiento de HOME. |
| `TASTE_ENGINE_AUDIT.md` | Auditoría de base v0.3.1: no hay Taste, ni proyecto lógico, ni sync; el backup v7 no cubre un `taste/` nuevo; `user_provider` es instancia; `ownedBy` es declaración, no ejecución. | Confirma los hechos de partida y refuerza MIG-04/05. Afirma que no hay Taste implementado; por tanto las pruebas de compatibilidad con Taste son **diseñadas/bloqueadas**, no ejecutadas. | Usar la auditoría como fuente de hechos existentes; no editar ni “cerrar” sus brechas desde esta misión. |

### 6.1 Síntesis de conflictos y armonizaciones

1. **Publisher/capacidades (`REG-01`):** el Universal Provider Registry prohíbe derivar publisher del nombre y exige unknown; `ProviderRegistryService.inferCustomModelReasoning` y `createCustomModel` derivan metadatos del ID. Armonización: el `ownedBy` actual queda solo como vista heredada; el recibo usa fuente declarada y `unknown` si no hay evidencia. No usar `ownedBy` actual como `Claim` de publisher.
2. **Identidad de proveedor (`REG-02`):** Taste conserva alias HMAC de IDs locales en recibos inmutables y Vault usa el ID como AAD. Renombrar el proveedor contradice ambos. Armonización: ID histórico estable; etiqueta visible es cosmética; rekey solo como operación futura con migración explícita.
3. **Secretos fuera de Vault (`REG-03`):** Taste Security exige que renderer no reciba credenciales y que el Vault sea la única custodia; LOCAL AI hoy acepta URL con userinfo y cabeceras secretas en claro. Armonización: mover auth al contrato tipado y al Vault antes de conectar ambos sistemas.
4. **Persistencia (REG-04):** El Taste Store no comparte transacción con la DB principal. Armonización: dos snapshots, cero escritura cruzada; documentar que no hay restore atómico común.
5. **Fallback y disponibilidad (REG-05):** Taste requiere que una falla de proveedor no destruya reglas; LOCAL AI puede fallar/timeout. La separación de `unknown` y la política de timeout/fallback debe garantizar que una caída del proveedor no se convierta en mutación de Taste ni en reenvío cloud no autorizado.
6. **Sync (REG-06):** Ningún dato de proveedor, llave o configuración de endpoint debe viajar en `.chatsy-taste`; el protocolo ya lo prohíbe. Las pruebas de exportación deben demostrarlo.

**Veredicto de compatibilidad:** **APPROVED WITH CONDITIONS para el diseño**, sin conflicto insalvable. Los conflictos son de implementación/contrato y deben resolverse en la reconciliación antes de implementar. No se modifica ninguno de los ocho documentos ni se declara Taste implementado.

## 7. Pruebas diseñadas y no ejecutadas

La matriz completa está en [DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md](DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md). Este documento solo registra los criterios de migración y portabilidad:

- `AC-MIG-01..12`: variantes de fila (ausencia, prístina, personalizada, referenciada, corrupta), bloqueo de Vault, idempotencia, fallo inyectado, rollback, actualización futura sin resiembra, recuentos/FKs, export/import y ausencia de red.
- `AC-PORT-01..05`: cambio de ruta con espacios/Unicode, cambio de letra de unidad real en entorno aislado, credenciales cifradas tras copiar, restauración con backup completo y conservación de modelo por defecto.
- `AC-TASTE-01..05`: Taste no se escribe, recibos inmutables, IDs/alias estables, zero secretos en paquetes, fallback no muta Taste.

**Estado de ejecución: ninguna de estas pruebas fue ejecutada.** Las únicas comprobaciones ejecutadas en MISIÓN 021 fueron lectura estática, conteo/parseo de JSON, hashes de los documentos 018, `git status`/`git worktree` y `node scripts/chatsy/check-providers.mjs`; no hubo ejecución de la app, migraciones, servidores mock ni pruebas de red.

## 8. Condiciones específicas para autorizar la migración

1. La misión de implementación debe retirar la semilla y los privilegios antes de ejecutar cualquier cambio de datos; no se autoriza una migración que deje activa la resiembra.
2. Aprobar la estrategia de ID estable y la clasificación de variantes; cualquier rekey/clonado queda fuera de v1.
3. Implementar y aprobar el snapshot/rollback y sus controles de acceso, y demostrar idempotencia y fallo inyectado en pruebas sintéticas.
4. Aprobar las pruebas de no-red y de conservación de recuentos/FKs con base poblada sintética de v0.3.1 antes de tocar perfiles reales.
5. Resolver antes el contrato de auth sin llave (LAI-01), la política de destinos/credenciales (SEC-01/02/03) y el rechazo a inferir publisher (REG-01); sin ello, una fila migrada seguiría siendo un proveedor de segunda clase o inseguro.
6. Reconciliar con MISIÓN 019 cuando exista y esté concluida. Esta auditoría no incorpora sus hallazgos ni presume su resultado.
