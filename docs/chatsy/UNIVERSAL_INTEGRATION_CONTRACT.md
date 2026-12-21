# CHATSY STUDIO — Contrato de integración universal

> **MISIÓN 019 — NOVA.** Fases F, G y H: registro universal, contrato común de aprendizaje para LOCAL AI y proveedores remotos, y contrato documental de Credential Vault / Trusted Device Auto-Unlock.
> **Estado:** contrato documental de diseño. No se implementaron adaptadores, tablas, hooks, eventos ni cambios de vault. No se ejecutaron pruebas.
> **Complementa:** [UNIVERSAL_PROVIDER_REGISTRY.md](UNIVERSAL_PROVIDER_REGISTRY.md), [TASTE_ENGINE_ARCHITECTURE.md](TASTE_ENGINE_ARCHITECTURE.md), [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md), [TASTE_SYNC_PROTOCOL.md](TASTE_SYNC_PROTOCOL.md), [TASTE_ENGINE_SECURITY.md](TASTE_ENGINE_SECURITY.md), [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md). No modifica ni reemplaza esos documentos; resuelve sus ambigüedades de integración y extiende el contrato de registro con la información necesaria para proveedores locales y remotos.
> **Relacionados:** [LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md), [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md), [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md), [TASTE_ENGINE_CONDITIONS_MATRIX.md](TASTE_ENGINE_CONDITIONS_MATRIX.md).

## 1. Registro Universal de Proveedores (Fase F)

### 1.1 Propósito y principios

El registro responde: «¿qué cadena completa produjo esta interacción y qué parte puede afirmarse con evidencia?». No sustituye al catálogo declarado (`packages/provider-registry`), ni impone un backend propio, ni crea un catálogo nuevo de proveedores.

1. **Mismo contrato para local y remoto.** Un servidor loopback, un motor en LAN, un gateway OpenAI-compatible y una API comercial usan idéntica estructura de cinco niveles, estados y reglas de evidencia.
2. **`UNKNOWN` es un valor legítimo.** Un dato ausente no se rellena por inferencia, por nombre, por host ni por parecido de API; se registra `unknown` con motivo obligatorio.
3. **No se confunde proveedor comercial con desarrollador del modelo.** El servicio que da acceso (gateway, host, nube, servidor local) no es el creador del modelo, y viceversa.
4. **No se inventan identidades, revisiones ni infraestructura.** El `publisher`, la versión del modelo y el endpoint efectivo de inferencia solo se rellenan con fuente verificable o reportada.
5. **Inmutabilidad por intento.** Un recibo describe un intento concreto con la configuración de ese momento; cambios posteriores de catálogo, proveedor o agente no reescriben recibos pasados.
6. **Compatibilidad con proveedores actuales y futuros.** Un proveedor nuevo no requiere modificar TASTE ENGINE; solo necesita que su adaptador produzca recibos o declare los niveles no observables como `unknown`.

### 1.2 Los cinco niveles

| Nivel | Pregunta | Ejemplos | Valores posibles / estado si no hay evidencia |
|---|---|---|---|
| **1 — Runtime o cliente** | ¿Qué aplicación, driver o protocolo orquestó el turno? | Chat normal de CHATSY, `claude-code`, `pi-durable`, preset `local` ACP, host externo | `chatsy.chat`, `chatsy.agent.*`, `external`; si no se identifica: `unknown` (no se rellena con el proveedor) |
| **2 — Servicio de acceso al modelo** | ¿A qué servicio/instancia se envió la solicitud? | Instancia `user_provider` (OpenRouter, DeepSeek API, gateway, custom, LOCAL AI, Ollama en loopback, servidor LAN) | `providerId`/alias HMAC local, preset o `null` (custom), `endpointType`, `adapterFamily`, `baseUrlOrigin` saneado, `networkScope`; si no se resolvió: `unknown` |
| **3 — Desarrollador o publicador del modelo** | ¿Qué fabricante o editor declara el modelo? | OpenAI, DeepSeek, Google, Qwen u otro creador declarado | Solo si catálogo (`ownedBy`/creator), metadato del proveedor o respuesta lo declaran, con estado `catalog`/`provider_reported` y fecha; nunca por prefijo del ID |
| **4 — Modelo exacto y revisión conocida** | ¿Qué modelo exacto y con qué configuración se pidió? | `apiModelId`/`wireModelId` exacto, variante, versión, ventana, razonamiento | `wireModelId` exacto (case-sensitive, sin canonicalizar); `catalogModelId` separado; versión/variante solo si un campo explícito lo aporta; subcampos ausentes `unknown` |
| **5 — Infraestructura efectiva de inferencia** | ¿Qué operador ejecutó realmente el cómputo? | Backend informado por respuesta, motor local explícito verificable | `unknown` salvo evidencia reportada o contrato verificable; se etiqueta como `provider_reported`/`observed`, nunca como verdad criptográfica |

**Regla de oro:** un nivel conocido no vuelve conocido al siguiente. Un gateway que ofrece un modelo de DeepSeek no demuestra que ese turno lo ejecutara DeepSeek. Un endpoint configurado en `localhost` no demuestra que el cómputo ocurra en el equipo (puede ser un túnel o proxy).

### 1.3 Unidad de honestidad: `Claim<T>`

Se conserva la estructura de DIESEL ([UNIVERSAL_PROVIDER_REGISTRY.md](UNIVERSAL_PROVIDER_REGISTRY.md) §4.1):

```text
Claim<T> = {
  state: "configured" | "requested" | "provider_reported" | "observed" | "catalog" | "unknown",
  value?: T,
  source: "effective-config" | "request" | "provider-response" | "runtime-event" |
          "provider-registry" | "local-settings" | "none",
  sourceVersion?: string,
  capturedAt: ISO-8601,
  reason?: "not_exposed_by_runtime" | "not_reported_by_provider" | "not_configured" |
           "ambiguous_catalog" | "not_applicable" | "unsupported"
}
```

- `unknown` no admite `value` y exige `reason`.
- `configured`: lo que CHATSY iba a enviar según configuración efectiva.
- `requested`: selección explícita del propietario.
- `provider_reported`: afirmación del proveedor en respuesta; se muestra como tal.
- `observed`: hecho medido localmente (p. ej. estado HTTP, streaming recibido).
- `catalog`: declaración versionada del catálogo; guarda `catalogRefs` con versión/digest.
- **Ningún estado equivale a verificación criptográfica del backend.**

### 1.4 Extensiones para LOCAL AI (aditivas)

Se propone un campo adicional dentro de `AccessServiceRef` para distinguir la clase de endpoint sin romper el esquema de DIESEL:

```text
networkScope: Claim<"same_device" | "lan" | "remote">
```

- Se deriva del endpoint configurado y su resolución en el proceso principal, con `source: "effective-config"`/`"local-settings"` y estado `configured`/`observed`; nunca `provider_reported` salvo que el servidor lo afirme.
- Describe el **transporte del endpoint configurado**, no la ubicación del cómputo; el nivel 5 sigue siendo `unknown` salvo evidencia.
- Si un consumidor v1 de DIESEL no conoce el campo, lo ignora de forma aditiva; no cambia los cinco niveles.

Estructuras lógicas del recibo, alineadas con DIESEL:

```text
ExecutionContextSnapshotV1 {
  id, schemaVersion: "1", capturedAt, requestedAt,
  runtime: Claim<RuntimeRef>,
  accessService: Claim<AccessServiceRef>,     // incluye networkScope propuesto
  publisher: Claim<PublisherRef>,
  model: Claim<ModelRef>,
  inferenceEndpoint: Claim<InferenceEndpointRef>,
  reasoning: { requested: Claim<ReasoningSelection>, resolved?: Claim<ResolvedReasoning> },
  requestParameters: { ... no secretos, con procedencia },
  result: { status: completed|failed|cancelled, httpStatus?, providerRequestIdHash? },
  catalogRefs: [{ kind, version, digest? }],
  completeness: [niveles con estado distinto de unknown]
}

InvocationAttempt = {
  id, contextId, requestId?, attemptId?, ordinal,
  status: completed|failed|cancelled, retryOf?,
  usageRecordRef?, failureRef?,           // enlaces locales, no portables
  latency?: { queueMs?, firstTokenMs?, completionMs?, thinkingMs? },
  errorClass?
}
```

`AccessServiceRef` incluye `providerInstanceRef` (alias HMAC local, nunca API key), `presetProviderId` (`null` explícito para custom), `displayName?`, `endpointType?`, `adapterFamily?`, `baseUrlOrigin?` (solo esquema + host + puerto saneados; sin usuario, path, query ni fragmento) y `networkScope?`. `ModelRef.wireModelId` es exacto y no se canonicaliza.

### 1.5 Captura: reglas por intento y sin contenido

1. **Proceso principal, no renderer ni adaptador por proveedor.** La captura se integra en los hooks de runtime/uso existentes; resuelve la ruta efectiva antes de la llamada y la congela para ese intento.
2. **Un recibo por intento observable.** Reintentos, llamadas de herramienta y compactación tienen su propio `contextId`/intento o relación `retryOf`; el éxito de una llamada no borra el fallo de otra. Los reintentos internos no observables no se inventan; la cobertura se muestra.
3. **Sin contenido.** Nunca se guardan prompts, respuestas, adjuntos, cabeceras completas, API keys, tokens ni cuerpos de herramientas. Solo hechos normalizados y enlaces locales (`usageRecordRef`, `failureRef`, `requestId` hash, IDs de conversación/sesión) en una tabla local-only.
4. **Uso existente.** Para llamadas exitosas se enlaza `ai_usage_record` y se leen de ahí tokens, costo, TTFT y duración; no se duplican métricas. Para fallos se guarda el intento con la etapa/código disponibles en `executionFailure`, sin copiar texto de error ni conversación.
5. **Razonamiento.** Se distinguen selección solicitada y resolución enviada (`kind`, `effort`, `budgetTokens`, `emissions`) capturando el `RequestScope` efímero antes de que desaparezca; si no se capturó, queda `unknown` con motivo; no se infiere por tokens consumidos.
6. **Catálogo separado.** Cambios de catálogo/proveedor/agente no reescriben recibos; cada nuevo intento produce un recibo nuevo con los `catalogRefs` vigentes.
7. **Compatible con proveedores futuros.** Todo adaptador de proveedor (local, LAN, remoto, gateway) expone los mismos hechos; si un runtime concreto no los expone, emite `unknown` con motivo. Añadir un proveedor futuro no cambia TASTE ENGINE ni el esquema de niveles.

### 1.6 Ejemplos de atribución correcta

| Escenario | Runtime | Access Service | Publisher | Modelo | Inferencia |
|---|---|---|---|---|---|
| Chat con Ollama en loopback del equipo | `chatsy.chat` configurado | Instancia `ollama`, endpoint `ollama-chat`, origen `http://127.0.0.1:11434`, `networkScope=same_device` | `unknown` salvo catálogo/declaración | `wireModelId` exacto configurado | `unknown` (loopback no prueba operador) |
| Chat con servidor LLM en LAN autorizada | `chatsy.chat` configurado | Instancia custom, `endpointType`, origen `http://192.168.x.x:port`, `networkScope=lan` | `unknown` salvo declaración | `wireModelId` exacto | `unknown` salvo evidencia reportada |
| Gateway OpenAI-compatible con modelo de otro creador | `chatsy.chat` configurado | Gateway como Access Service | Solo si catálogo/respuesta lo declara (`catalog`/`provider_reported`) | Wire ID exacto | `unknown`; gateway no es backend |
| Agente `claude-code` con modelo nativo | `chatsy.agent.claude-code`, `modelSource=native` | Puede ser `unknown` | Solo si se reporta | Selección nativa; modelo efectivo `unknown` | `unknown` |
| Agente local ACP con modelo Cherry | `chatsy.agent.local` + preset | Instancia configurada en CHATSY | Según catálogo | `wireModelId` resuelto | `unknown` salvo evidencia |
| Proveedor custom con nombre «CHATSY HOME» | `chatsy.chat` | Access Service custom por `providerId` histórico | `unknown` si no hay declaración | Exactamente el modelo configurado | `unknown`; el nombre no es publisher ni prueba de backend |

### 1.7 Rendimiento separado de preferencias

- La memoria de rendimiento es un namespace separado (`performance_observation` / recibos) y no se guarda dentro de una preferencia ni modifica su confianza.
- Dimensiones admitidas: rating explícito, resultado explícito, proxies conductuales etiquetados `weak_proxy` y hechos objetivos de `ai_usage_record`; nunca se afirma causalidad del modelo a partir de una edición o regeneración.
- Toda vista muestra tamaño de muestra (`n` intentos, sesiones/tareas), período, cobertura de éxitos/fallos y niveles `unknown`. Sin muestra suficiente se muestra «datos insuficientes».
- No hay ranking global permanente ni cambio automático de modelo; recomendación solo a solicitud explícita, con aviso «asociación observada en tus datos; no demuestra causalidad».
- Las observaciones no contienen prompts/respuestas ni credenciales; los vínculos locales no se exportan; sincronizarlas es opcional y desactivado por defecto.

## 2. Aprendizaje universal e independiente de TASTE ENGINE (Fase G)

### 2.1 Independencia y propiedades preservadas

TASTE ENGINE no depende de modelo, proveedor, motor de inferencia, dispositivo, sistema operativo ni servicio comercial. Preserva:

- **Identidad portable:** Taste Space con `space_id` aleatorio y clave raíz; `TIK` estable; nunca derivada de usuario del SO, hostname, `app.user.id`, correo o modelo.
- **Preferencias por alcance:** global, proyecto lógico, asistente/agente, tarea; herencia y especificidad deterministas; los IDs de alcance son lógicos y sus vínculos locales no se exportan.
- **Historial, confianza estimada, procedencia, conflictos, revocación y exportación/importación:** revisiones inmutables, `confidence_bp` como confianza de política (no probabilidad empírica), evidencia deduplicada, conflictos visibles, pausa/eliminación/revocación con autoridad del propietario, paquete `.chatsy-taste`.
- **Ciclo de vida:** restaurar crea revisión nueva; eliminar deja tombstone; la revocación de dispositivo no borra lo ya conocido; perder vault y Clave de Recuperación impide recuperar datos cifrados.
- **Nube opcional:** sincronización por operaciones cifradas sobre un almacén de objetos genérico de un Taste Space; jamás sincroniza conversaciones, evidencia literal, credenciales ni bases SQLite. **Ningún producto (incluido CHATSY HOME) es destino privilegiado.**

### 2.2 Contrato común de aprendizaje para proveedores locales y remotos

```text
LearningSignal (contrato conceptual) {
  sourceClass: owner_message | owner_edit | owner_action | owner_ui | owner_import
               | assistant_output | tool_output | web_content | commit | other_agent_session
  signalKind, occurredAt, localRef?, contextRef?
  trusted: boolean   // solo owner_* puede originar reglas; el resto es contenido no confiable
}
```

1. **Mismas reglas para todos los proveedores.** El motor de aprendizaje, el Policy Governor y el resolver son únicos; no se ramifica por proveedor, modelo, motor, runtime ni dispositivo. Un proveedor local no tiene un camino privilegiado.
2. **Proveedor/modelo solo como procedencia.** Los recibos de ejecución pueden aportar contexto y observaciones, nunca reglas ni cambios de política. Una preferencia no se indexa por `providerId`, `apiModelId`, motor ni host.
3. **Solo señales del propietario originan reglas.** Texto de asistente, herramientas, web, archivos, commits, otras sesiones o servidores es contenido no confiable; solo una importación explícita del propietario puede convertirlo en candidato no activo.
4. **Aprendizaje offline y local por defecto.** El núcleo funciona sin red y sin nube; un extractor semántico opcional no es requisito y no puede recibir datos que el propietario no enviaría al proveedor elegido.
5. **Un adaptador universal no es necesario para aplicar preferencias.** Un proveedor/runtime que no expone punto de inyección de prompt sigue recibiendo el comportamiento de CHATSY en cuanto a identidad/registro, pero el bloque Taste se marca `taste_delivery: unsupported` y no se inyecta como texto de usuario no confiable.

### 2.3 Separación estricta de tres dominios

| Dominio | Almacén | Regla |
|---|---|---|
| **Preferencias del usuario** | Taste Store cifrado (`chatsy-data/taste/`) | Reglas tipadas; texto libre solo explícito; nunca se escriben en `SOUL.md`, `USER.md`, `FACT.md`, `JOURNAL.jsonl`, MCP memory ni Knowledge Base |
| **Métricas de rendimiento** | Namespace separado (observaciones + recibos) | Append-only; muestra y límites; nunca cambia preferencias ni modelos; sin contenido de conversación |
| **Conocimiento clínico** | `knowledge_candidate` local-only o flujos manuales de Knowledge Base existentes | **Nunca** se activa por Taste, no se indexa, no se embebe, no se inyecta y no entra a KB/FACT/MCP automáticamente |

### 2.4 Controles clínicos obligatorios

- **Facetas P2 solo de presentación documental** de una lista blanca aprobada; prohibido contenido factual, dosis, diagnósticos, umbrales, alergias, indicaciones u órdenes clínicas nuevas (eso es P3/`knowledge_candidate`).
- **Ámbito clínico explícito y opt-in:** solo proyecto/tarea marcados clínicos admiten P2; antes del piloto y aprobación clínica, P2 permanece en modo candidato con aprobación explícita y sin autoactivación.
- **Recurrencia, no anécdota:** una corrección aislada nunca se convierte en conocimiento médico ni en regla clínica activa; umbrales P2 propuestos (≥3 señales independientes en ≥2 conversaciones, ventana de 30 días) no se aplican sin aprobación.
- **Invariantes por encima de Taste:** fidelidad a la información disponible, no inventar, no omitir datos requeridos, no alterar valores/unidades/indicaciones; ninguna preferencia las desactiva.
- **Plantillas congeladas:** si cambia una plantilla referenciada por una faceta P2, la regla queda pendiente de revalidación.
- **Sin conocimiento clínico peligroso:** cualquier hecho clínico candidato se aísla localmente con vencimiento y solo puede revisarse; su promoción sigue un flujo manual distinto con revisión clínica.
- **Sin aprendizaje clínico automático:** bandera `taste.clinical.enabled=false` y `taste.autoactivate.enabled=false` hasta superar gates clínicos (M1–M8) y aprobación del propietario.
- **Pruebas con datos sintéticos** exclusivamente; sin PHI ni nombres reales.

### 2.5 Contexto de preferencias para capacidades y ventanas distintas

#### 2.5.1 Perfil de contexto del modelo

```text
ModelContextProfile {
  contextWindow: { tokens?: number, state: VERIFIED | DECLARED | UNKNOWN }
  maxInputTokens?, maxOutputTokens?
  supportsStreaming, supportsTools, supportsVision, supportsReasoning, supportsStructuredOutput
  delivery: "system_prompt" | "developer_context" | "unsupported" | "unknown"
  source: capability evidence + proveedor/configuración
}
```

- Se obtiene de la evidencia de capacidades y la configuración del modelo; no se infiere por nombre ni se asume un mínimo.
- Si `contextWindow` es `UNKNOWN`, se usa un presupuesto conservador configurable (propuesta inicial: ventana de trabajo segura de 8 192 tokens si el modelo no declara otra, sujeta a calibración; la UI lo indica).
- Si un runtime no acepta inyección de sistema/contexto, `delivery: "unsupported"`; Taste no se inyecta como mensaje de usuario.

#### 2.5.2 Algoritmo de compilación con presupuesto

```text
availableForInput = contextWindow - reservedForOutput - systemPromptTokens - profileAndMemoryTokens
tasteBudget = min( tasteMaxTokens (propuesta 1200, configurable),
                   floor(availableForInput * tasteBudgetRatio (propuesta 0.15, configurable)) )
```

Reglas:

1. Si `availableForInput` es nulo/negativo/desconocido, se usa el presupuesto conservador; si no cabe ni el mínimo, se omite el bloque Taste con aviso en la UI (sin truncar reglas).
2. Se compilan solo facetas activas y permitidas, con plantillas del código y valores validados; nunca evidencia literal, JSON crudo, citas de conversaciones ni datos clínicos identificables.
3. Orden estable: facetas de mayor especificidad/prioridad primero; agrupación predecible para caché de prefijo; `content_hash` del bloque para invalidación de conexiones calientes.
4. Las reglas de menor prioridad que no caben se omiten completas y se informa en la UI qué quedó fuera; nunca se trunca una frase a mitad.
5. Se excluyen facetas en conflicto, pausadas, eliminadas o de ámbitos no enlazados.
6. El presupuesto nunca recorta instrucciones de seguridad, la instrucción explícita del turno actual ni el system prompt del agente; Taste es una capa subordinada.

#### 2.5.3 Evitar inyección excesiva, duplicación y contaminación

- **Una sola inyección:** el perfil global manual (`app.user.*` preferencias, tono, longitud, estilo, instrucciones) se lee mediante adaptador de compatibilidad como reglas globales virtuales del mismo resolver; cuando Taste está habilitado, desbloqueado y resolviendo, el bloque de perfil deja de emitir esas líneas para evitar duplicados. Si Taste se deshabilita o el vault está bloqueado, se restaura el comportamiento actual del perfil.
- **`USER.md` no se convierte automáticamente:** solo una acción explícita «Importar como candidatos» puede leerlo, con vista previa y aprobación; Taste nunca lo edita.
- **Sin historial masivo:** Taste no inyecta conversaciones, Knowledge Bases ni memoria de agentes; los bloques de memoria/RAG/perfil no preferencial son contexto asesor, no autoridad.
- **Sin contaminación entre proyectos:** el alcance se resuelve por identificadores lógicos explícitos y vínculos locales; nunca por ruta del workspace, nombre visible, contenido del mensaje, modelo o inferencia. Sin vínculo, solo aplican globales.
- **Conflicto no se desempata por fecha, orden de llegada ni modelo:** la faceta en conflicto no se aplica hasta que el propietario resuelva.
- **Instrucción actual del propietario gana** sobre cualquier preferencia almacenada en ese turno; no sobrescribe la regla salvo que se convierta en candidato conforme a política.
- **Vigencia en caliente:** el `content_hash` del bloque resuelto entra en la clave de caché/invalidación de conexiones; si un runtime no permite actualización, la UI lo informa y no promete efecto inmediato.

#### 2.5.4 Precedencia documentada

1. Seguridad y restricciones de plataforma/runtime (no negociables).
2. Instrucción explícita del propietario en el turno actual.
3. System prompt e instrucciones del agente/workspace (rol, alcance, límites).
4. Bloque `owner_taste` resuelto (reglas específicas por encima de globales en la misma faceta).
5. Persona `SOUL.md`.
6. Memoria, conocimiento recuperado y perfil no preferencial (contexto asesor, no autoridad).

### 2.6 Exportación, importación, revocación y sincronización

- `.chatsy-taste` cifrado y firmado; modalidades portable completa, selectiva y copia local completa; evidencia literal y vínculos locales siempre `local_only` y excluidos de portable/sync.
- Importación en staging, idempotente por `op_id`/digest; paquete de otro Taste Space no se mezcla automáticamente; nunca se ejecuta código ni se abre SQLite ajeno como base viva.
- Sincronización opcional offline-first por operaciones inmutables/DAG; nube desactivada por defecto; adaptadores Drive/OneDrive con OAuth mínimo (credenciales y scopes pendientes del propietario); **corrección TEC-01:** el almacén de objetos es genérico del Taste Space, sin destino ni trato especial para CHATSY HOME.
- Restaurar revisión crea una nueva; pausa/eliminación/revocación del propietario prevalecen sobre autoaprendizaje concurrente; dos ediciones explícitas concurrentes abren conflicto y no se aplican.
- Revocación de dispositivo: cambio de epoch y roster; no recupera lo ya descargado por el dispositivo revocado; no hay promesa de borrado remoto.
- Backup/restore del usuario: integración explícita del snapshot Taste cifrado o advertencia clara de omisión; nunca copiar preferencias en claro a un ZIP v7 sin cifrar.

### 2.7 Compatibilidad con proveedores actuales y futuros

- Proveedores y runtimes existentes (chat AI-SDK, Claude Code, Pi Durable, agentes `local` con modelo Cherry o nativo, presets ACP) deben producir recibos o declarar niveles `unknown`; las pruebas por ruta están en [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md) (AC-PROV).
- Un proveedor nuevo (local, LAN, remoto o gateway) solo aporta: identidad de instancia, endpoint/tipo/adapter, origen saneado, `networkScope`, modelo wire exacto, evidencia de publisher si existe y hechos de respuesta. No modifica TASTE ENGINE ni sus facetas.
- TASTE ENGINE funciona sin la cooperación del proveedor (con `unknown` en lo no observable) y sin depender de que el proveedor conozca el almacén.
- La integración de LOCAL AI con Taste usa el mismo resolver/compilador; la localidad del proveedor no cambia la política ni concede privilegios.

## 3. Credential Vault y Trusted Device Auto-Unlock (Fase H)

> Esta sección es un contrato documental para coordinar la futura funcionalidad de EXTRA. **No se implementa Trusted Device Auto-Unlock en MISIÓN 019.** El vault actual v1 no cambia su formato.

### 3.1 Estados del almacén y garantías

| Estado | Condición | Taste | LOCAL AI / proveedores | Export/sync | Renderer |
|---|---|---|---|---|---|
| **No inicializado** | No existe vault o no hay DEK | No descifra, no resuelve, no aplica reglas; se comporta como Taste deshabilitado | Metadatos de proveedores visibles; operaciones con secreto fallan cerrado (`VAULT_UNINITIALIZED`); no hay fallback en claro | Bloqueado | Sin claves; UI ofrece inicializar |
| **Bloqueado** | Vault existe, DEK no está en memoria | No descifra, no resuelve, no exporta, no sincroniza; invalida cachés compiladas | Metadatos enmascarados; sin auth, diagnóstico con secreto ni generación autenticada; fallo cerrado (`VAULT_LOCKED`) | Detenido; sin descifrar | Sin claves; UI ofrece desbloquear |
| **Desbloqueado** | Contraseña maestra válida o (si existe) autorización de dispositivo local válida | Descifra/resuelve/aplica; exporta/sincroniza si el propietario lo habilitó | Descifra credenciales de proveedor solo en proceso principal para la operación solicitada | Permitido según preferencias/consentimiento | Solo DTOs enmascarados; nunca DEK/claves |

- La DEK y las claves derivadas viven solo en el proceso principal; el renderer nunca las recibe.
- Al bloquear: limpiar DEK/secretos derivados en memoria (mejor esfuerzo: `Buffer.fill(0)`), invalidar cachés de prompt/Taste, detener exportación y sincronización, cerrar operaciones en curso que requieran secreto. No se promete protección contra volcados de proceso o malware con la misma sesión.
- El bloqueo es **fallo cerrado**: no existe modo degradado que use texto plano, otra credencial, otro proveedor o un archivo de respaldo sin cifrar.
- El cambio de contraseña maestra reenvuelve la DEK con nueva sal/KEK (aumenta `generation`), no re-cifra secretos almacenados ni rota `TSK`; en la próxima derivación `KEK_local` cambia y Taste sigue funcionando. Las autorizaciones de Trusted Device se invalidan (ver §3.3).
- El bloqueo manual está disponible siempre y no requiere contraseña; el desbloqueo requiere contraseña maestra o autorización local válida.

### 3.2 Contrato de eventos e interfaces (conceptual)

```text
VaultState = "uninitialized" | "locked" | "unlocked"
VaultEvent =
  | { type: "vault.unlocked", generation, method: "master_password" | "trusted_device" }
  | { type: "vault.locked", reason: "manual" | "shutdown" | "timeout" | "policy" | "error" }
  | { type: "vault.password_changed", generation }
  | { type: "vault.trusted_device_enrolled", authorizationId }
  | { type: "vault.trusted_device_revoked", authorizationId }

Operaciones (solo proceso principal, IPC validado):
  getVaultState(): VaultState
  initialize(masterPassword): void
  unlock({ method: "master_password", password } | { method: "trusted_device", ... }): void
  lock(reason?): void
  changeMasterPassword(currentPassword, newPassword): void
  listTrustedDevices(): TrustedDeviceInfo[]          // metadatos locales, sin secretos
  revokeTrustedDevice(authorizationId): void
  enrollTrustedDevice(...): { authorizationId }      // solo si el SO ofrece almacenamiento seguro
```

- Taste y LOCAL AI son consumidores de estos eventos: al `locked` invalidan claves/cachés y fallan cerrado; al `unlocked` pueden resolver/descifrar. Ninguno asume auto-desbloqueo.
- La UI muestra estado y acciones; nunca recibe key material ni tokens de desbloqueo reutilizables.
- Las operaciones sensibles (exportación completa, importación, cambio de contraseña, enrolar/revocar dispositivo) requieren confirmación explícita y descripción del efecto.

### 3.3 Contrato de Trusted Device Auto-Unlock (futuro, propiedad de EXTRA)

Objetivo: permitir que un dispositivo local autorizado desbloquee automáticamente el vault tras una autorización explícita del propietario, sin almacenar la contraseña maestra ni depender de un único identificador de hardware. Es una comodidad opcional con reducción de postura de seguridad aceptada por el propietario.

Requisitos:

1. **Opt-in explícito y local.** Se habilita por dispositivo tras desbloquear con contraseña maestra y confirmar la autorización; apagado por defecto. Nunca se activa por actualización, instalación ni política automática.
2. **Almacenamiento seguro del sistema operativo obligatorio.** La autorización se guarda como material criptográfico protegido por el almacén seguro del SO (por ejemplo, DPAPI/Credential Manager/Keychain/libsecret/TPM cuando exista). Si no hay almacén seguro disponible (p. ej. modo estrictamente portable en un equipo sin esa capacidad o sesión no soportada), la función **no se ofrece**, se explica el motivo y el desbloqueo usa contraseña maestra. **Modo estrictamente portable** sigue disponible sin auto-unlock, sin escribir Registro ni datos fuera de `chatsy-data`.
3. **Nunca almacenar la contraseña maestra en texto plano.** Ni en el SO, ni en el vault, ni en archivos, ni en logs, ni en memoria persistente. Lo que se protege es una autorización/clave de desbloqueo envuelta (idealmente mediante clave aleatoria del vault y material del SO), no la contraseña.
4. **El identificador de hardware nunca es el único mecanismo.** Un número de serie, MAC, ID de placa o nombre de equipo puede usarse a lo sumo como dato auxiliar no secreto; la autorización exige material secreto protegido por el SO + posesión del perfil/almacén local autorizado. Copiar el disco a otro equipo no debe bastar si el almacén seguro del SO no migra.
5. **No sincronizar autorizaciones de dispositivos.** Las autorizaciones y sus envolturas son locales-only: no viajan en backups de Taste, exportaciones `.chatsy-taste`, sincronización Drive/OneDrive ni copias de configuración. Un dispositivo nuevo requiere autorización explícita.
6. **Autorización local y revocación.** El propietario puede listar dispositivos autorizados (metadatos locales), revocarlos y deshabilitar auto-unlock. La revocación borra/ invalida la envoltura local y exige contraseña maestra en el siguiente desbloqueo; en un dispositivo perdido, la revocación no borra datos ya conocidos: el propietario debe cambiar la contraseña maestra y/o rotar claves de Taste (`TSK`/epoch) según el nivel de riesgo.
7. **Cambio de contraseña maestra.** Invalida todas las autorizaciones de Trusted Device existentes por defecto; el propietario debe volver a enrolar explícitamente. El cambio reenvuelve la DEK y no cambia `TSK`.
8. **Bloqueo manual.** Un bloqueo manual siempre prevalece y desactiva el desbloqueo automático para la siguiente apertura (o exige re-autorización, según configuración explicada); nunca se re-desbloquea silenciosamente tras un bloqueo manual.
9. **Arranque/cierre y fallos.** En el arranque, si auto-unlock está habilitado y el almacén seguro responde, se puede desbloquear automáticamente y se registra el evento; si falla (SO sin almacén, material corrupto, usuario distinto, política), se cae a solicitud de contraseña maestra, sin bucles ni puertas traseras. El cierre normal bloquea y limpia memoria.
10. **Aislamiento de plataforma.** Múltiples usuarios del SO no comparten autorización; el perfil de cada usuario tiene su propio almacén seguro. No se usan variables de entorno ni argumentos de línea de comandos para pasar secretos.
11. **Sin implementación en MISIÓN 019.** Este contrato no crea código, eventos reales ni cambios de formato del vault; EXTRA implementará en una misión posterior con revisión de seguridad y pruebas de fallo.

### 3.4 Límites y riesgos de Trusted Device

- Reduce la seguridad frente a robo del equipo desbloqueado o de la sesión del usuario: quien controla la cuenta del SO y su almacén seguro puede desbloquear. Es una decisión consciente del propietario.
- No protege contra malware en la sesión desbloqueada, keyloggers, memoria comprometida, coerción ni administrador del SO.
- La revocación no es borrado remoto ni recupera secretos ya expuestos.
- La pérdida del almacén seguro (reinstalación, cambio de equipo) requiere contraseña maestra; sin ella, solo la Clave de Recuperación de Taste permite recuperarlo si existe, y el vault de credenciales sigue su política actual.
- El modo estrictamente portable prioriza no dejar rastros fuera de `chatsy-data`; si el SO no ofrece almacenamiento seguro compatible, auto-unlock queda deshabilitado.

### 3.5 Coordinación entre agentes

- **EXTRA (futuro):** implementar autorización local/dispositivo, integración con el SO cuando exista, eventos y pruebas.
- **NOVA:** mantener este contrato, revisar integración con Taste/LOCAL AI y gates.
- **DIESEL:** revisar seguridad criptográfica y de datos antes de habilitar en distribución.
- **Propietario:** aprobar postura de seguridad, política de auto-unlock y cualquier activación.

## 4. Trazabilidad de fases F/G/H

| Fase | Sección de este contrato | Pruebas / condiciones |
|---|---|---|
| F — Registro Universal | §1 | AC-LI-REG-01..06; DIESEL AC-PROV-01..15 |
| G — Integración Taste universal | §2 | AC-LI-TASTE-01..08; DIESEL PREF/CLIN/PERF; condiciones CD-01..06 en [TASTE_ENGINE_CONDITIONS_MATRIX.md](TASTE_ENGINE_CONDITIONS_MATRIX.md) |
| H — Vault y Trusted Device | §3 | LI-VAULT-01..04, LI-HOME-06, LI-SEC-03; pruebas futuras de EXTRA |

## 5. Estado de implementación y pruebas

- **Implementado en MISIÓN 019:** ninguno de los contratos de este documento (solo documentación).
- **Pruebas ejecutadas:** ninguna.
- **Condiciones abiertas:** todas las de implementación, revisión criptográfica, revisión clínica, OAuth y aprobación del propietario; ver [TASTE_ENGINE_CONDITIONS_MATRIX.md](TASTE_ENGINE_CONDITIONS_MATRIX.md) y [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md).

**ALWAYS PORTABLE. ALWAYS UPDATED. ALWAYS YOURS.**
