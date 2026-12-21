# TASTE DATABASE — Esquema portable, versionado y cifrado

> **MISIÓN 018 — DIESEL.** Fase VI y contrato de datos del Taste Engine.
> Baseline: `chatsy-development` @ `b5393e94f1` (v0.3.1), 20 de diciembre de 2026.
> **Estado:** esquema lógico normativo propuesto. No se creó ninguna tabla ni migración; el DDL de este documento no se ejecuta.

## 1. Alcance y decisiones

Este documento define el **Taste Store** propio del motor, su formato portable `.chatsy-taste`, su ciclo de versiones, su política de integridad y su relación con la base principal de CHATSY. No modifica el esquema de `cherrystudio.sqlite` ni el formato del vault de credenciales.

Decisiones que gobiernan el esquema:

1. **Almacén separado** bajo `chatsy-data/taste/`. Evita mezclar preferencias con ajustes operativos, conversaciones y conocimiento; permite cifrar el contenido y versionar su formato sin migrar la base principal.
2. **Ledger de operaciones + revisiones inmutables.** El estado actual se deriva de operaciones idempotentes y revisiones; una edición o restauración crea una revisión nueva y no borra historia. La sincronización y el historial usan el mismo modelo.
3. **Contenido cifrado, metadatos mínimos.** Valores, frases, etiquetas, evidencia literal y cadenas de ejecución son sobres AEAD. Permanecen como metadatos los identificadores opacos, fechas, estado, contadores, categoría y vínculos de alcance; esto reduce la exposición pero no hace anónima la base.
4. **La evidencia literal nunca es portable.** Se separan encabezados de evidencia (tipo, fecha, huellas) de su cuerpo local (`source_ref`, extracto). Lo primero puede viajar; lo segundo jamás sale del dispositivo por exportación ni sincronización.
5. **Un solo espacio lógico por propietario; varias réplicas.** El Taste Space es la identidad portable. Un dispositivo/replica tiene su propia clave de firma y no se confunde con el propietario ni con un modelo.
6. **Formato portable y canonicalización explícita.** Los objetos se serializan en JSON canónico RFC 8785 antes de cifrar y de calcular hashes; los números son enteros o decimales finitos con semántica definida. No se usan campos con `undefined` ni serializaciones dependientes del orden de inserción.

## 2. Archivos y roles

```text
chatsy-data/taste/
├─ manifest.json           # identidad, versiones, epoch; JSON pequeño sin contenido
├─ taste.sqlite            # ledger y proyecciones; WAL en uso
├─ keyring.json            # envolturas de claves; nunca la clave en claro
├─ snapshots/              # snapshots locales verificados (antes de migración/import)
├─ recovery/               # archivos corruptos o importaciones inválidas en cuarentena
├─ exports/                # paquetes .chatsy-taste generados explícitamente
└─ sync/                   # estado local del adaptador; fuera de exportaciones
   ├─ outbox/              # estado de entrega, no datos fuente
   └─ state.sqlite         # cursores, objetos vistos, cuentas; no credenciales
```

- `manifest.json` y `keyring.json` se escriben con `tmp` único en el mismo volumen, `fsync` del archivo, `rename` y `fsync` del directorio best-effort, siguiendo las utilidades existentes. `taste.sqlite` usa transacciones propias y checkpoint WAL al cerrar.
- Las claves y tokens OAuth nunca se guardan aquí. Los tokens de Google/Microsoft siguen en el almacén de credenciales existente con su propio scope. `sync/state.sqlite` contiene solo IDs de carpeta, cursores y nombres de cuenta no secretos.
- Los paths absolutos de workspace no se guardan. Los vínculos locales usan IDs de entidad de CHATSY y se excluyen de las exportaciones portables; un workspace movido no invalida las reglas, solo su enlace.
- Los directorios `snapshots`, `recovery`, `exports` y `sync` están fuera del paquete de datos y nunca se sincronizan como registros.

## 3. Identidad y llaves

### 3.1 Identificadores

| Identificador | Forma | Persistencia | Uso |
|---|---|---|---|
| `space_id` | `tsp_` + 128 bits efectivos (UUID/ULID aleatorio) | portable | Identidad lógica del propietario; no depende de equipo ni cuenta |
| `store_id` | UUID aleatorio | local | Instalación del Taste Store; no identifica al propietario |
| `replica_id` | `trp_` + UUID aleatorio | local/sync | Instancia que firma operaciones; una copia restaurada o importada genera una nueva al enrolar |
| `project_target_id` | `tproj_` + UUID | portable | Proyecto lógico (CHATSY IMSS, etc.) |
| `agent_target_id` | `tagent_` + UUID | portable | Agente lógico (NOVA, EXTRA, etc.) |
| `task_target_id` | `ttask_` + UUID | portable | Categoría de tarea (documentación clínica, investigación, etc.) |
| `preference_id` | `tpref_` + 128 bits de HMAC | portable | Ranura lógica única `(scope, facet_key)` dentro del espacio |
| `revision_id` | `trev_` + UUIDv7 | portable | Revisión inmutable de una preferencia |
| `op_id` | `top_` + UUIDv7 | portable | Operación idempotente del ledger |
| `context_id` | `tec_` + UUIDv7 | portable | Recibo inmutable de ejecución |
| `observation_id` | `tobs_` + UUIDv7 | portable si se exporta | Observación de rendimiento |
| `evidence_id` | `tev_` + UUIDv7 | mixto | Encabezado portable o cuerpo local-only |

`preference_id` se calcula dentro del espacio como `tpref_` + HMAC-SHA-256 con `K_id` sobre la representación canónica de `(scope_key, facet_key)`. La clave estable de identidad es `TIK = HKDF(TSK_0, info="chatsy-taste/v1/identity")`: se obtiene al crear el espacio y se conserva envuelta aunque se rote la clave de contenido de epoch (`TSK_epoch`). `K_id`, `K_dedupe` y `K_index` derivan de `TIK`, no dependen del modelo, gateway, agente local ni dispositivo. Dos dispositivos con el mismo espacio que aprenden la misma faceta en el mismo alcance convergen al mismo `preference_id`; sus revisiones concurrentes se resuelven según el protocolo de sync. Un texto libre personalizado usa una faceta `custom.<uuid>` para que cada texto explícito tenga identidad propia.

Los IDs de conversación, mensaje, sesión, `requestId` y workspace son **referencias locales**: no se usan para calcular IDs portables ni salen del dispositivo. `context_id` es aleatorio y no se deriva de una conversación.

El alcance y la faceta son inmutables para un `preference_id`: cambiar de ámbito o de faceta se representa como crear otra preferencia y retirar la anterior, no como una revisión que cambia su identidad. Los valores, títulos, explicación, estado, aprobación, confianza y frecuencia sí evolucionan mediante revisiones.

### 3.2 Resumen de claves

| Clave | Origen | Custodia | Función |
|---|---|---|---|
| `DEK_vault` (existente) | Aleatoria del Credential Vault | Vault, en memoria mientras está desbloqueado | Fuente para envolver la clave del Taste Space; nunca se usa directamente para cifrar registros Taste |
| `TSK` (Taste Space Key) | 256 bits aleatorios al crear el espacio; `TSK_epoch` puede rotar | Envuelta por `KEK_local` y por la Clave de Recuperación | Secreto raíz simétrico del espacio para contenido y sync; el `TSK_0` original crea `TIK` |
| `TIK` (Taste Identity Key) | `HKDF(TSK_0, info="chatsy-taste/v1/identity")` | Conservada envuelta a través de rotaciones de epoch | Base estable de IDs deterministas y huellas; no se deriva de un dispositivo |
| `KEK_local` | `HKDF-SHA-256(DEK_vault, salt=space_id, info="chatsy-taste/v1/local-wrap")` | Derivada en memoria | Envuelve `TSK` para uso local |
| `K_recovery` | `HKDF-SHA-256(R, salt=space_id, info="chatsy-taste/v1/recovery-wrap")` | Derivada al introducir la Clave de Recuperación `R` de 256 bits | Envuelve `TSK` en el keybox portable/cloud |
| `K_content(epoch)` | `HKDF(TSK_epoch, salt=id+tabla+versión, info="chatsy-taste/v1/content")` | Derivada en memoria | AES-256-GCM por registro y propósito |
| `K_id`, `K_dedupe`, `K_index` | `HKDF(TIK, info` específica`)` | Derivadas en memoria | IDs deterministas, huellas de evidencia e índices HMAC |
| `K_sync(epoch)` | `HKDF(TSK_epoch, info="chatsy-taste/v1/sync")` | Derivada en memoria | Sobres de objetos remotos y deltas |
| Clave Ed25519 de réplica | Aleatoria local al enrolar | Privada envuelta por `KEK_local`; pública en el roster | Firma de operaciones y recibos de sync; no protege contra quien posea `TSK` |

`TSK` no se deriva de la contraseña maestra. La contraseña solo protege la DEK del vault que envuelve la KEK local. La Clave de Recuperación es un secreto aleatorio de 256 bits mostrado una sola vez (con opción de regenerarlo); no se usa una frase humana débil para envolver claves en la nube. Si en el futuro se admite una frase, requerirá KDF memory-hard y una política de entropía independiente.

El keybox contiene `wrapRecovery(TSK)` y metadatos públicos (space_id, versión, algoritmo, `created_at`), nunca `R`. En un dispositivo nuevo se introduce `R` una vez; se desenvuelve `TSK`, se crea una nueva réplica y su clave Ed25519 se registra en el roster cifrado. La exportación local y el primer enrolamiento remoto son los dos caminos de incorporación.

## 4. Modelo lógico

Diagrama entidad-relación (las claves y el detalle de cifrado están en las tablas siguientes):

```mermaid
erDiagram
  TARGET ||--o{ PREFERENCE : "constraints"
  PREFERENCE ||--o{ PREFERENCE_REVISION : "history"
  PREFERENCE_REVISION ||--o{ EVIDENCE : "supports"
  EVIDENCE ||--o| LOCAL_EVIDENCE : "detail local-only"
  EXECUTION_CONTEXT ||--o{ PREFERENCE_REVISION : "origin"
  EXECUTION_CONTEXT ||--o{ PERFORMANCE_OBSERVATION : "measured by"
  TARGET ||--o{ PERFORMANCE_OBSERVATION : "task"
  OP_LOG ||--o| PREFERENCE_REVISION : "creates"
  PREFERENCE ||--o{ CONFLICT : "may have"
```

### 4.1 Metadatos y objetivos

```sql
-- DDL lógico; no ejecutado. *_ct = sobre AEAD; *_tag = HMAC.
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
-- Claves: format_version='1', schema_version='1', min_reader_schema='1',
-- space_id, store_id, created_at, key_epoch, last_migration_id, policy_version.

CREATE TABLE target (
  id TEXT PRIMARY KEY,                       -- tproj_ / tagent_ / ttask_
  kind TEXT NOT NULL CHECK (kind IN ('project','agent','task')),
  label_ct BLOB NOT NULL,                    -- nombre legible cifrado
  note_ct BLOB,                              -- opcional, cifrado
  created_at INTEGER NOT NULL,               -- ms UTC
  retired_at INTEGER
);

CREATE TABLE local_binding (
  target_id TEXT NOT NULL REFERENCES target(id),
  binding_kind TEXT NOT NULL CHECK (binding_kind IN ('workspace','agent','conversation','assistant')),
  local_ref TEXT NOT NULL,                    -- ID local de CHATSY, no path
  workspace_id TEXT,                          -- contexto para desambiguar, local-only
  created_at INTEGER NOT NULL,
  PRIMARY KEY (target_id, binding_kind, local_ref)
);
```

`local_binding` es local-only: no se exporta, no se sincroniza y nunca decide por sí sola un ámbito de otro dispositivo. El propietario crea/vinculará el proyecto `CHATSY IMSS` o el agente lógico `NOVA` explícitamente. El label y note cifrados pueden contener nombres internos; no se incluyen en logs.

### 4.2 Preferencias, revisiones, evidencia

```sql
CREATE TABLE preference (
  id TEXT PRIMARY KEY,                        -- tpref_ derivado de scope_key + facet_key
  scope_key TEXT NOT NULL,                    -- 'G' o 'P:<id>|A:<id>|T:<id>' ordenado
  scope_kind TEXT NOT NULL CHECK (scope_kind IN ('global','project','agent','task','compound')),
  constraint_count INTEGER NOT NULL CHECK (constraint_count BETWEEN 0 AND 3),
  project_target_id TEXT REFERENCES target(id),
  agent_target_id TEXT REFERENCES target(id),
  task_target_id TEXT REFERENCES target(id),
  facet_token BLOB NOT NULL,                  -- HMAC(K_index, facet_key), para índice
  facet_key_ct BLOB NOT NULL,                 -- facet_key, versión de faceta y categoría cifradas
  category TEXT NOT NULL CHECK (category IN
    ('formatting','communication','workflow','project','clinical_documentation')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  current_revision_id TEXT,                   -- última revisión materializada
  deleted_at INTEGER,                         -- tombstone lógico; purga posterior
  UNIQUE (scope_key, facet_token)
);

CREATE TABLE preference_revision (
  id TEXT PRIMARY KEY,                        -- trev_ + UUIDv7
  preference_id TEXT NOT NULL REFERENCES preference(id),
  parent_revision_ids TEXT NOT NULL,          -- JSON array; vacío al crear; varios en merge
  value_ct BLOB NOT NULL,                     -- JSON canónico tipado, cifrado
  title_ct BLOB NOT NULL,                     -- frase corta para UI/prompt, cifrada
  statement_ct BLOB,                          -- explicación opcional del propietario
  facet_schema_version INTEGER NOT NULL,
  confidence_bp INTEGER NOT NULL CHECK (confidence_bp BETWEEN 0 AND 10000),
  frequency INTEGER NOT NULL CHECK (frequency >= 0),
  evidence_count INTEGER NOT NULL CHECK (evidence_count >= 0),
  approval_state TEXT NOT NULL CHECK (approval_state IN
    ('pending','owner_approved','policy_auto_approved','owner_rejected')),
  lifecycle_state TEXT NOT NULL CHECK (lifecycle_state IN ('candidate','active','paused','withdrawn')),
  origin_kind TEXT NOT NULL CHECK (origin_kind IN
    ('owner_declared','owner_edit','owner_action','learned_inferred','imported','migrated','restored')),
  origin_execution_context_id TEXT REFERENCES execution_context(id),
  policy_version TEXT NOT NULL,
  reason_code TEXT,
  created_by TEXT NOT NULL CHECK (created_by IN ('owner','policy','import','migration','sync')),
  created_at INTEGER NOT NULL,
  restored_from_revision_id TEXT REFERENCES preference_revision(id),
  content_hash TEXT NOT NULL,                 -- SHA-256 del contenido canónico en claro
  op_id TEXT NOT NULL UNIQUE                  -- operación que la creó
);

CREATE TABLE evidence (
  id TEXT PRIMARY KEY,                        -- tev_...
  preference_id TEXT NOT NULL REFERENCES preference(id),
  revision_id TEXT REFERENCES preference_revision(id), -- revisión que la tomó en cuenta
  signal_kind TEXT NOT NULL CHECK (signal_kind IN
    ('explicit_declaration','manual_correction','response_edit','rejection','acceptance',
     'repeated_instruction','recurring_format_change','owner_evaluation','imported_history')),
  source_class TEXT NOT NULL CHECK (source_class IN
    ('owner_message','owner_edit','owner_action','owner_ui','owner_import')),
  occurred_at INTEGER NOT NULL,
  dedupe_tag BLOB NOT NULL UNIQUE,            -- HMAC de (fuente, unidad lógica, señal)
  independence_tag BLOB NOT NULL,             -- HMAC de conversación/sesión/origen normalizado
  classification TEXT NOT NULL CHECK (classification IN
    ('formatting_preference','communication_preference','workflow_preference','project_preference',
     'model_performance_observation','clinical_documentation_preference','knowledge_candidate')),
  polarity INTEGER NOT NULL CHECK (polarity IN (-1,1)),
  weight_bp INTEGER NOT NULL CHECK (weight_bp BETWEEN 0 AND 10000),
  origin_execution_context_id TEXT REFERENCES execution_context(id)
);

CREATE TABLE local_evidence (
  evidence_id TEXT PRIMARY KEY REFERENCES evidence(id),
  source_ref_ct BLOB NOT NULL,               -- IDs locales de conversación/mensaje, cifrados
  excerpt_ct BLOB,                            -- extracto mínimo cifrado; local-only
  expires_at INTEGER,                         -- retención; NULL = hasta borrado manual
  created_at INTEGER NOT NULL
);
```

Notas de integridad lógica:

- `approval_state='pending'` y `lifecycle_state='candidate'` van juntos; una regla `active` requiere `owner_approved` o `policy_auto_approved`. `owner_rejected` no puede estar activo. `withdrawn` sustituye al borrado lógico en revisiones; `preference.deleted_at` marca el tombstone.
- Solo los valores de `category` de preferencia (`formatting`, `communication`, `workflow`, `project`, `clinical_documentation`) pueden estar en una revisión activa. `model_performance_observation` y `knowledge_candidate` no se guardan aquí como preferencias: van a sus tablas o a la cola local correspondiente.
- `content_hash` se calcula sobre `scope_key`, `facet_key`, `facet_schema_version`, `value`, `title`, `statement`, `category` y estado de aprobación/lifecycle en claro. No se usa como prueba de autenticidad por sí solo; la prueba es el AEAD. Sirve para deduplicar y verificar tras descifrar.
- `parent_revision_ids` enlaza una revisión con la anterior o con varias tras un merge. El reducer de sync decide los padres causales; la rama conservada nunca se borra.
- Los campos cifrados se guardan como `{v, alg, iv, tag, data}` binario/base64url con versión de clave; el `_ct` del esquema lógico es el sobre completo, no un blob sin autenticación.
- Las fechas son milisegundos UTC; las cantidades de confianza y pesos son enteros en puntos básicos. El orden de serialización es determinista.

### 4.3 Contexto de ejecución y rendimiento

```sql
CREATE TABLE execution_context (
  id TEXT PRIMARY KEY,                        -- tec_ + UUIDv7
  schema_version INTEGER NOT NULL DEFAULT 1,
  captured_at INTEGER NOT NULL,
  result_status TEXT NOT NULL CHECK (result_status IN ('completed','failed','cancelled','unknown')),
  payload_ct BLOB NOT NULL,                   -- ExecutionContextSnapshotV1 cifrado, sin IDs locales
  content_hash TEXT NOT NULL
);

CREATE TABLE execution_context_local (
  context_id TEXT PRIMARY KEY REFERENCES execution_context(id),
  request_id TEXT,
  message_kind TEXT CHECK (message_kind IN ('chat','agent-session')),
  message_id TEXT,
  session_id TEXT,
  usage_record_id TEXT,
  failure_ref TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE performance_observation (
  id TEXT PRIMARY KEY,                        -- tobs_ + UUIDv7
  context_id TEXT NOT NULL REFERENCES execution_context(id),
  task_target_id TEXT REFERENCES target(id),
  task_kind TEXT NOT NULL,                    -- p. ej. clinical_documentation, audit, implementation
  observed_at INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN
    ('explicit_rating','explicit_outcome','behavioral_proxy','attempt_outcome')),
  outcome TEXT NOT NULL CHECK (outcome IN
    ('accepted','edited','rejected','regenerated','helpful','unhelpful','failed','cancelled','unknown')),
  strength TEXT NOT NULL CHECK (strength IN ('explicit','weak_proxy','objective')),
  rating INTEGER CHECK (rating IS NULL OR rating BETWEEN 1 AND 5),
  details_ct BLOB,
  policy_version TEXT NOT NULL,
  portable INTEGER NOT NULL DEFAULT 1 CHECK (portable IN (0,1))
);

CREATE TABLE performance_local_link (
  observation_id TEXT PRIMARY KEY REFERENCES performance_observation(id),
  usage_record_id TEXT,
  local_ref_ct BLOB
);
```

`payload_ct` contiene los cinco niveles como `Claim<T>` con `state`, `value`, `source`, versión, fecha y motivo, según [UNIVERSAL_PROVIDER_REGISTRY.md](UNIVERSAL_PROVIDER_REGISTRY.md). No contiene el prompt, la respuesta, cabeceras, URLs completas, tokens ni `apiKey`. El vínculo con `requestId`, tema, mensaje o sesión está en `execution_context_local`, que no se exporta. `failure_ref` es un identificador local opaco, no el texto del error.

`performance_local_link.local_ref_ct` guarda el extracto de evidencia conductual local si se necesita para auditoría; no se exporta. `heavy`/`details_ct` puede incluir solo agregados (por ejemplo, bucket de distancia de edición, categoría de corrección), nunca texto de la conversación. Los tokens, costo y tiempos se leen de `ai_usage_record` enlazado; no se duplican en esta tabla.

### 4.4 Aprendizaje, conflicto y auditoría

```sql
CREATE TABLE learning_event (
  id TEXT PRIMARY KEY,                        -- tle_ + UUIDv7
  occurred_at INTEGER NOT NULL,
  signal_kind TEXT NOT NULL,
  source_class TEXT NOT NULL,
  classification TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN
    ('rejected_policy','knowledge_candidate','candidate_created','candidate_updated',
     'activated_policy','activated_owner','blocked_conflict','deleted')),
  preference_id TEXT REFERENCES preference(id),
  revision_id TEXT REFERENCES preference_revision(id),
  evidence_id TEXT REFERENCES evidence(id),
  context_id TEXT REFERENCES execution_context(id),
  policy_version TEXT NOT NULL,
  extractor_version TEXT,
  dedupe_tag BLOB UNIQUE
);

CREATE TABLE conflict (
  id TEXT PRIMARY KEY,                        -- tcf_ + UUIDv7
  preference_id TEXT NOT NULL REFERENCES preference(id),
  kind TEXT NOT NULL CHECK (kind IN ('same_specificity','concurrent_edits','owner_vs_policy','other')),
  candidate_revision_ids TEXT NOT NULL,       -- JSON array
  detected_at INTEGER NOT NULL,
  resolved_by_revision_id TEXT REFERENCES preference_revision(id),
  resolved_at INTEGER,
  resolution TEXT CHECK (resolution IS NULL OR resolution IN ('owner_choice','policy_tiebreak','withdrawn')),
  status TEXT NOT NULL CHECK (status IN ('open','resolved','ignored'))
);

CREATE TABLE knowledge_candidate (
  id TEXT PRIMARY KEY,                        -- tkc_ + UUIDv7 (local-only)
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  text_ct BLOB NOT NULL,                      -- contenido candidato cifrado; nunca se aplica
  source_evidence_id TEXT REFERENCES evidence(id),
  context_id TEXT REFERENCES execution_context(id),
  status TEXT NOT NULL CHECK (status IN ('pending','rejected','expired','exported_manual')),
  reviewed_at INTEGER
);

CREATE TABLE audit_event (
  id TEXT PRIMARY KEY,                        -- tae_ + UUIDv7
  occurred_at INTEGER NOT NULL,
  actor TEXT NOT NULL CHECK (actor IN ('owner','policy','system','import','sync')),
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  result TEXT NOT NULL,
  detail_ct BLOB                              -- sin secretos ni contenido clínico literal
);
```

`knowledge_candidate` es local-only, cifrado y con vencimiento (propuesta: 30 días si no se revisa). Nunca se inserta en `knowledge_base`, `knowledge_item`, `index.sqlite`, `FACT.md` ni en el bloque de prompt. La única salida es que el propietario lo descarte o lo lleve manualmente a un flujo existente de conocimiento con su propia revisión.

`learning_event` no contiene el texto de la conversación ni el extracto; conserva la trazabilidad de la decisión. `audit_event.detail_ct` tiene prohibido guardar secretos, extractos clínicos o cuerpos de mensaje; la UI obtiene el detalle de la revisión, no de un log paralelo.

## 5. Cifrado y minimización de metadatos

### 5.1 Cifrado por registro

Cada sobre usa AES-256-GCM con clave derivada de `TSK_epoch`, IV aleatorio de 96 bits por operación de cifrado y etiqueta de autenticación de 128 bits. El AAD incluye, como mínimo:

```text
"chatsy-taste:v1" || space_id || table_name || record_id || record_version || key_epoch
```

El AAD impide mover un registro a otra tabla, espacio, id, revisión o epoch sin que falle la autenticación. Los sobres guardan un identificador de clave (`key_epoch`) para permitir rotación; las claves de epoch anteriores se conservan envueltas hasta que ya no existan registros que las usen.

Los campos cifrados son, entre otros: `label_ct`, `note_ct`, `facet_key_ct`, `value_ct`, `title_ct`, `statement_ct`, `payload_ct`, `details_ct`, `source_ref_ct`, `excerpt_ct`, `text_ct` y `detail_ct`. El texto de una preferencia no aparece en claro en la DB, el WAL, el journal de sync ni un volcado de logs. Los sobres no se comprimen antes de cifrar si el tamaño revelara contenido; la exportación puede comprimir después de cifrar, con límites de descompresión.

### 5.2 Qué queda visible y qué no

| Tabla | Metadatos en claro (mínimos) | Cifrado |
|---|---|---|
| `meta` | versión, `space_id`, `store_id`, epoch, política | ninguno necesario; no contiene secretos |
| `target` | id, kind, fechas | `label_ct`, `note_ct` |
| `preference` | id, `scope_key` con UUID de objetivo, kind, contadores, categoría, estado por revisión, fechas | facet key/versión, contenido asociado |
| `preference_revision` | ids, fechas, confianza, frecuencia, número de evidencias, aprobación, lifecycle, origen, política, hash | `value`, `title`, `statement`, facet schema |
| `evidence` | id, tipo de señal, clase de fuente, fecha, clasificación, polaridad, peso | huellas HMAC; el cuerpo de `local_evidence` siempre cifrado |
| `execution_context` | id, fecha, estado del resultado, hash | toda la cadena de cinco niveles |
| `performance_observation` | id, contexto, tarea, tipo, outcome, fuerza, rating si existe | detalles y vínculos locales |
| `sync/state` | ids de objetos/carpetas, fechas | payload remoto cifrado; tokens fuera |

El volumen de reglas, sus fechas, la categoría, el proyecto/agente enlazado por UUID y los estados siguen siendo información personal. Por eso el archivo completo se cifra en reposo y no se comparte. La base principal de CHATSY sigue sin cifrar; Taste no empeora ese hecho ni pretende proteger conversaciones que ya existen.

### 5.3 Claves y bloqueo

`keyring.json` guarda `{wrappedLocal, wrappedRecovery, epoch, kdf, created_at}`. `wrappedLocal` es AEAD de `TSK` bajo `KEK_local`; `wrappedRecovery` es AEAD bajo `K_recovery` derivada de la Clave de Recuperación. Ninguno de los dos permite recuperar `TSK` sin la DEK desbloqueada o la Clave de Recuperación, respectivamente. La clave privada Ed25519 de réplica se envuelve de forma análoga.

- Si el vault está bloqueado o no inicializado, no se descifra contenido, no se resuelve ni aplica Taste, no se exporta y no se sincroniza. Las cachés compiladas se invalidan. Es un fallo cerrado, no un fallback a datos en claro.
- Al bloquear, el proceso principal descarta las claves derivadas de memoria (mejor esfuerzo con `Buffer.fill(0)`, sin prometer protección frente a volcados de proceso o malware con la misma cuenta).
- Cambiar la contraseña del vault no rota `TSK`; el vault reenvuelve su DEK y `KEK_local` cambia en la próxima derivación. La recuperación con un vault nuevo exige introducir la Clave de Recuperación o restaurar el vault anterior.
- Rotar la Clave de Recuperación reenvuelve `TSK`; no cambia las preferencias. Rotar `TSK` es una operación de seguridad de espacio (epoch nuevo); no es un simple cambio de contraseña.
- Perder el vault **y** la Clave de Recuperación hace irrecuperable el contenido cifrado. El motor debe mostrarlo antes de habilitar la nube y nunca guardar la Clave de Recuperación en la nube o en logs.

## 6. Ledger de operaciones y estado local de sincronización

El estado materializado de las tablas anteriores se reconstruye aplicando las operaciones del ledger. Las operaciones no se editan ni se borran; una corrección es otra operación. El protocolo de reducción y los conflictos se especifican en [TASTE_SYNC_PROTOCOL.md](TASTE_SYNC_PROTOCOL.md).

```sql
CREATE TABLE op_log (
  id TEXT PRIMARY KEY,                        -- top_ + UUIDv7; único en el espacio
  hlc TEXT NOT NULL,                          -- Hybrid Logical Clock serializable
  parents_json TEXT NOT NULL,                 -- op_ids causales; array vacío en raíz
  kind TEXT NOT NULL,                         -- preference.revise, preference.pause, target.create, ...
  entity_type TEXT NOT NULL CHECK (entity_type IN ('space','target','preference','revision','observation','device')),
  entity_id TEXT NOT NULL,
  payload_hash TEXT NOT NULL,                 -- SHA-256 del payload canónico en claro
  payload_ct BLOB NOT NULL,                   -- payload canónico cifrado localmente
  author_replica_id TEXT NOT NULL,
  signature BLOB NOT NULL,                    -- Ed25519 sobre el encabezado canónico + payload_hash
  key_epoch INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  origin TEXT NOT NULL CHECK (origin IN ('local','imported','remote')),
  received_at INTEGER NOT NULL
);

CREATE TABLE replica_roster (
  replica_id TEXT PRIMARY KEY,
  public_key BLOB NOT NULL,                   -- Ed25519, 32 bytes
  label_ct BLOB,                              -- nombre local del dispositivo, opcional
  enrolled_at INTEGER NOT NULL,
  enroll_proof BLOB NOT NULL,                 -- HMAC/autenticación con clave derivada de TSK
  revoked_at INTEGER,
  revoked_by_op_id TEXT
);

CREATE TABLE local_outbox (
  op_id TEXT NOT NULL REFERENCES op_log(id),
  remote_key TEXT NOT NULL,                   -- proveedor + carpeta lógica, sin token
  state TEXT NOT NULL CHECK (state IN ('pending','in_flight','acked','failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at INTEGER,
  last_error_code TEXT,
  remote_object_id TEXT,
  PRIMARY KEY (op_id, remote_key)
);

CREATE TABLE remote_object (
  remote_key TEXT NOT NULL,
  object_id TEXT NOT NULL,                    -- id opaco generado por el emisor
  sha256 TEXT NOT NULL,
  ciphertext_bytes INTEGER NOT NULL,
  first_seen_at INTEGER NOT NULL,
  verified_at INTEGER,
  state TEXT NOT NULL CHECK (state IN ('downloaded','verified','rejected','applied','superseded')),
  PRIMARY KEY (remote_key, object_id)
);

CREATE TABLE sync_checkpoint (
  remote_key TEXT PRIMARY KEY,                -- p. ej. drive:<folderId>, onedrive:<folderId>
  space_id TEXT NOT NULL,
  cursor TEXT,                                -- pageToken/deltaLink opaco del proveedor
  last_scan_at INTEGER,
  last_success_at INTEGER,
  conflict_count INTEGER NOT NULL DEFAULT 0,
  paused INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE sync_local_audit (
  id TEXT PRIMARY KEY,
  occurred_at INTEGER NOT NULL,
  remote_key TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('scan','download','verify','reject','apply','upload','ack','conflict')),
  object_id TEXT,
  op_id TEXT,
  detail_ct BLOB                              -- sanitizado; nunca payload, token ni respuesta clínica
);
```

Los nombres de carpeta, tokens de página y `remote_object` son locales y no se exportan. `op_log.payload_ct` es el registro canónico de la operación en el almacén local; el paquete de sync vuelve a cifrar el conjunto de operaciones con `K_sync` para que el objeto remoto sea autocontenido. La doble capa es intencional: una base local copiada no equivale a un objeto de nube válido y viceversa.

`replica_roster` se distribuye cifrado con el protocolo. Un nuevo dispositivo prueba posesión de `TSK` para enrolarse; la lista de réplicas no es un sistema de identidad de usuario ni revoca criptográficamente el acceso de un dispositivo que ya posee la clave. La revocación se trata en el documento de seguridad y en el protocolo.

## 7. Catálogo de facetas y política de aprendizaje

### 7.1 Catálogo versionado

El catálogo de facetas es código y datos versionados de CHATSY, no una tabla editable por el modelo. Una faceta declara:

```text
facet_key, version, value_type/allowed_values, category, risk_class,
render_template, allowed_auto_activation, min_policy_version, presentation_note
```

Ejemplos iniciales, sujetos a aprobación clínica y de producto:

| `facet_key` | Tipo / valores | Categoría | Riesgo | Activación inferida propuesta |
|---|---|---|---|---|
| `communication.concision` | Enum `concise`, `balanced`, `detailed` | Communication | P1 | Tras umbral P1 |
| `communication.tone` | Enum aprobado de tono profesional | Communication | P1 | Tras umbral P1 |
| `format.no_repetition` | Booleano / `avoid` | Formatting | P1 | Tras umbral P1 |
| `format.avoid_unnecessary_commentary` | Booleano no clínico | Formatting | P1 | Tras umbral P1 |
| `workflow.plan_before_structural_change` | Booleano | Workflow | P1 | Tras umbral P1; nunca cambia permisos de herramientas |
| `workflow.verify_before_claiming_done` | Booleano | Workflow | P1 | Tras umbral P1 |
| `format.clinical.exam_style` | `narrative_text` | Clinical documentation | P2 | Solo candidato hasta piloto; luego umbral P2 con opt-in |
| `format.clinical.labs_style` | Enum `table`, `single_line`; el aprendizaje propuesto es `single_line` | Clinical documentation | P2 | Igual |
| `format.clinical.indications_order` | `template_defined` + ID de plantilla aprobada | Clinical documentation | P2 | Igual; no crea un orden clínico nuevo |
| `format.clinical.copy_ready` | `true` | Clinical documentation | P2 | Igual |
| `format.clinical.avoid_nonrequired_observations` | `true` | Clinical documentation | P2 | Igual; no autoriza omitir contenido requerido |
| `custom.<uuid>` | Texto tipado por el propietario | La que declare el propietario (no clínica) | P1 especial | Solo alta/aprobación explícita; nunca inferida |

La lista no convierte una frase en una regla: `indications_order` solo puede referenciar una plantilla existente aprobada, y las facetas P2 no admiten contenido factual, dosis, diagnóstico, umbrales, alergias ni órdenes clínicas nuevas. Cualquier hecho de ese tipo es `knowledge_candidate`, no una faceta.

### 7.2 Política versionada

`policy_version` se almacena en cada decisión y revisión. La política define, por clase de riesgo y vía de origen:

- señales positivas/negativas admisibles, su peso (`weight_bp`) y polaridad;
- mínimo de señales independientes, mínimo de conversaciones/sesiones distintas y ventana temporal;
- umbral de `confidence_bp` y regla de agregación determinista;
- si se exige ámbito clínico declarado y opt-in, y qué facetas están permitidas;
- si la activación puede ser automática o requiere aprobación del propietario.

Valores iniciales propuestos, no calibrados ni activados:

| Vía | Señales independientes | Contextos distintos | Ventana | Confianza mínima | Resultado inicial |
|---|---:|---:|---:|---:|---|
| Alta explícita en Taste UI | 0 | 0 | — | — | `owner_approved` + `active` inmediata para P1/P2 permitidas |
| P1 recurrente | ≥ 2 | ≥ 2 turnos | 90 días | ≥ 8000 bp | `policy_auto_approved` + `active` tras validar |
| P2 clínica | ≥ 3 | ≥ 2 conversaciones/encuentros | 30 días | ≥ 8500 bp | Solo candidato durante el piloto; después evaluación P2 |
| Texto libre `custom` | — | — | — | — | Solo aprobación explícita |
| P3 / conocimiento clínico | — | — | — | — | Nunca se activa; `knowledge_candidate` local o rechazo |

La evidencia de una misma conversación/rama no cuenta dos veces; la reimportación del mismo historial no infla la frecuencia. Un rechazo explícito del propietario fija `owner_rejected` y bloquea la autoactivación equivalente; las contradicciones abren conflicto y suspenden la faceta. La confianza es un número de la política, no una probabilidad empírica. El primer despliegue no debe habilitar autoactivación P2 y puede mantener toda autoactivación desactivada hasta superar las pruebas de aceptación.

### 7.3 Transiciones de estado

```mermaid
stateDiagram-v2
  [*] --> candidate: señal permitida
  candidate --> active: owner_approved / policy_auto_approved
  candidate --> withdrawn: rechazo del propietario
  active --> paused: pausa o contradicción
  paused --> active: reanudar o resolver conflicto
  active --> withdrawn: retirar / eliminar
  active --> active: nueva revisión
  withdrawn --> [*]: purga tras retención
```

Una revisión `active` exige aprobación válida. Eliminar crea un tombstone en el ledger, fija `deleted_at` y oculta la regla de inmediato; el contenido se purga localmente tras la ventana de deshacer (propuesta: 30 días) y en las demás réplicas por operación de eliminación. El tombstone mínimo —id, fecha, op_id— se conserva para no resucitar la regla. Pausar no borra historia ni evidencia.

## 8. Formato portable `.chatsy-taste`

### 8.1 Contenedor

Un archivo `.chatsy-taste` es un contenedor ZIP sin cifrado propio del ZIP, con nombres ASCII restringidos y sin symlinks, que se inspecciona en staging. Su contenido:

```text
manifest.json
keybox.json
payloads/0001.ct
payloads/0002.ct
signatures/replica-<id>.sig     # opcional; integridad de manifiesto/payloads
```

`manifest.json` es JSON canónico pequeño y visible: `format: "chatsy-taste-export"`, `formatVersion`, `schemaVersion`, `minReaderSchema`, `spaceId`, `exportedAt`, `scope: "portable" | "selective" | "local-backup"`, `counts`, `payloads[{id, sha256, bytes, minReaderSchema}]`, `keybox`. No contiene títulos, valores, targets ni filtros en claro. Los payloads son objetos cifrados con `K_content`/clave de exportación derivada de `TSK`; su AAD incluye `spaceId`, `objectId` y versión. Los mensajes de error de importación no imprimen contenido descifrado.

### 8.2 Tres modalidades

| Modalidad | Incluye | Excluye siempre | Uso |
|---|---|---|---|
| **Portable completa** | Todo el espacio portable: targets, preferencias, todas las revisiones, encabezados de evidencia, conflictos, eventos y observaciones de rendimiento; historial de operaciones | `local_evidence` (extractos/referencias), `execution_context_local`, `performance_local_link.local_ref`, `local_binding`, outbox, snapshots, tokens, logs | Mover el Taste Space a otra PC, USB, Linux futuro o CHATSY HOME |
| **Selectiva** | Subconjunto elegido por ámbito, categoría, estado, rango de fechas y si incluye rendimiento; conserva dependencias mínimas (targets padres) | Igual que la portable; se excluyen también registros no seleccionados | Compartir o migrar solo un proyecto/agente; revisar duplicados antes de importar |
| **Copia local completa** | Todo lo portable más evidencia literal, vínculos locales y datos necesarios para recuperar el mismo dispositivo | Credenciales, tokens OAuth, claves sin envolver, logs | Recuperación del propietario en el mismo equipo o tras mover el almacén con su vault; **nunca se ofrece a sincronización** |

La «exportación completa» de la misión se cumple sin llevar extractos clínicos: lo portable es todo el dominio de preferencias e historial; los cuerpos de evidencia y referencias a conversaciones están clasificados como local-only por diseño. La copia local completa existe para recuperación y también está cifrada.

### 8.3 Keybox y apertura

`keybox.json` contiene la clave `TSK` envuelta por `K_recovery` (y por la clave de exportación derivada si el formato lo requiere), parámetros y versión. No contiene la Clave de Recuperación. Al importar:

1. Se valida primero el contenedor (tamaño, entradas, rutas, límites de descompresión, hash de payloads) sin confiar en nombres ni contenido.
2. Se pide la Clave de Recuperación o se usa la clave del espacio actual ya desbloqueado; se desenvuelve `TSK` y se verifica AEAD.
3. Se descifra un manifiesto interno de datos y se valida el esquema antes de tocar el almacén vivo.
4. Se crea una copia/snapshot del estado actual si la importación va a modificar el espacio; se aplica en una transacción o se instala un almacén staged y se promueve.
5. Se registra el `import_id`, digest del archivo y recuento de duplicados/omitidos.

Un paquete de otro Taste Space no se mezcla automáticamente. La UI ofrece inspeccionarlo y copiar reglas seleccionadas como entidades nuevas con procedencia «importado»; nunca adopta el `space_id`, las claves ni la identidad del otro espacio. La importación de una copia local completa solo se acepta para el mismo espacio y con confirmación explícita.

### 8.4 Integridad

- Cada payload y registro tiene SHA-256; el AEAD autentica el contenido y su AAD. Las firmas de réplica son una capa de atribución/integridad del protocolo, no protección contra quien posee `TSK`.
- Un hash inválido, AEAD inválido, firma desconocida, registro con ID duplicado y contenido divergente, ruta absoluta/traversal, symlink, entrada extraña o tamaño fuera de límite se rechaza y se registra sin contenido. Nada se ejecuta al importar.
- La integridad referencial se comprueba tras descifrar (targets, revisiones padres, conflictos, evidencia, contextos). Una referencia rota invalida el paquete, no se rellena con placeholders.

## 9. Importación, deduplicación, migración y recuperación

### 9.1 Deduplicación

1. **Operación:** `op_id` único; reaplicar la misma operación es idempotente. Si el mismo `op_id` llega con `payload_hash` distinto, se cuarentena y no se sobrescribe.
2. **Preferencia lógica:** mismo Taste Space + mismo `scope_key` + misma `facet_key` produce el mismo `preference_id`; no se crean filas duplicadas por dos dispositivos. Revisiones concurrentes se conservan y siguen el protocolo.
3. **Evidencia:** `dedupe_tag` evita contar dos veces la misma señal; el historial importado dos veces no incrementa frecuencia.
4. **Paquete:** digest del contenedor y `import_id` evitan repetir una importación ya confirmada; la UI muestra «ya importado» con la fecha.
5. **Entre espacios distintos:** coincidencias semánticas de texto o facetas son solo sugerencias de revisión. No se fusionan automáticamente preferencias de otro propietario/espacio.

### 9.2 Migraciones

Sea `schema_version` un entero monotónico; `min_reader_schema` la mínima versión necesaria para interpretar un registro. Reglas:

- Un lector rechaza una base o paquete con `min_reader_schema` mayor que el suyo; muestra «requiere actualizar CHATSY». No abre una versión superior en modo escritura ni la degrada.
- Las migraciones viven en el código de Taste, con ID, desde/hasta, precondiciones y comprobaciones; son deterministas y transaccionales. Nunca se reescriben migraciones ya publicadas.
- Antes de migrar se crea un snapshot local cifrado, se detiene el SyncEngine y se bloquea el almacén a escritores. Se migra una copia staged; se valida `PRAGMA integrity_check`, invariantes, recuentos y referencias; se promueve por rename atómico en el mismo volumen. Un fallo deja la versión anterior intacta y la copia fallida en `recovery/`.
- Un snapshot lleva versión de formato, `space_id`, fecha y digest; restaurar uno anterior crea la versión que corresponde a ese snapshot y registra el evento. La versión futura no se abre con un binario más viejo.
- Las migraciones no descifran hacia logs ni a archivos temporales en claro; trabajan en memoria y sobres cifrados.

### 9.3 Recuperación ante corrupción

1. Al abrir se ejecuta `PRAGMA quick_check` y se verifica el manifiesto; los fallos de AEAD se detectan al leer cada registro.
2. Un archivo corrupto se mueve a `recovery/<timestamp>-<motivo>/` completo (incluidos WAL/SHM si existen) y se registra un diagnóstico sanitizado.
3. Se intenta el snapshot local verificado más reciente compatible. Restaurar un snapshot no es una operación de sincronización: el SyncEngine se detiene y, tras restaurar, se reconcilia como una réplica que ya conoce ciertas operaciones. Si el snapshot es más antiguo puede faltar estado; se ofrecen exportaciones recientes y recuperación desde otras réplicas antes de reanudar.
4. Si no hay snapshot válido, no se crea un almacén vacío ni se borra el original. La UI informa que Taste queda desactivado y ofrece importar un `.chatsy-taste` o pedir recuperación de otra copia.
5. Un snapshot se verifica descifrando y comprobando su manifiesto antes de promoverlo; nunca se pone en producción un archivo parcial.

### 9.4 Retención

- Extractos y referencias de `local_evidence`: por defecto 30 días si no se fijan manualmente, con opción de conservar. Al borrar una preferencia, el contenido se purga tras la ventana de deshacer. Las huellas mínimas y tombstones se conservan para idempotencia.
- `learning_event` y recibos de ejecución: retención local configurable; por defecto una ventana suficiente para auditar (propuesta: 12 meses), sin texto de conversación. Los agregados de rendimiento pueden conservarse más tiempo.
- Los snapshots locales conservan los últimos N verificados (propuesta: 5) más los referenciados por una recuperación en curso; nunca se borra un snapshot que una transacción activa necesite. La retención no elimina evidencia de una investigación de seguridad abierta.
- La nube conserva solo objetos que el usuario decidió subir; la eliminación remota y la recolección de basura se especifican en el protocolo de sync. La falta de un objeto remoto no es prueba de que otro dispositivo ya lo tenga.

## 10. Invariantes comprobables del esquema

| ID | Invariante | Comprobación |
|---|---|---|
| I-01 | No hay tablas Taste en `cherrystudio.sqlite`; no se modifica el esquema principal | Inspección de migraciones y búsqueda de artefactos |
| I-02 | Todo `scope_key` satisface exactamente las columnas de alcance y `constraint_count` | CHECK/validación y prueba de importación |
| I-03 | `preference.id` coincide con el HMAC del espacio para `(scope_key, facet_key)` | Recalcular al crear/importar |
| I-04 | Toda revisión pertenece a su preferencia; cada `op_id` aparece una vez; grafo de padres acíclico | FK, transacción y validación de DAG |
| I-05 | Una revisión activa tiene aprobación válida y categoría de preferencia, nunca P3 | Validación de reducer y CHECK de aplicación |
| I-06 | `knowledge_candidate` no tiene relación de aplicación ni se copia a KB/FACT/prompt | Búsqueda y pruebas de aceptación AC-CLIN |
| I-07 | Los `local_evidence` no se incluyen en exportación portable ni en payloads de sync | Pruebas de allowlist y revisión de manifiesto |
| I-08 | Ningún campo `_ct` se lee sin AAD correcto; un intercambio de tabla/id/epoch falla | Pruebas de AEAD/AD |
| I-09 | El estado actual se reconstruye desde el ledger de forma determinista; reaplicar operaciones no cambia el resultado | Reducer y pruebas de idempotencia |
| I-10 | Un paquete/sección con versión superior no se abre en escritura; una migración fallida deja el original intacto | Pruebas de versión y rollback |
| I-11 | El backup de usuario y el restore incorporan el snapshot Taste o lo omiten con una advertencia explícita; nunca lo borran silenciosamente | Pruebas de backup/restore y documentación de cobertura |
| I-12 | Las métricas de rendimiento no contienen prompts/respuestas y los vínculos locales no se exportan | Pruebas de allowlist y revisión de payload |

El cumplimiento de estas invariantes se comprueba con el plan de [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md), bloques **AC-DATA**, **AC-PORT**, **AC-SYNC** y **AC-SEC**. Ninguna se declara verificada en esta misión.
