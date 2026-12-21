# UNIVERSAL PROVIDER REGISTRY — Cadena de ejecución y atribución

> **MISIÓN 018 — DIESEL.** Fase II y base de Fase VIII.
> Baseline: `chatsy-development` @ `b5393e94f1` (v0.3.1), 20 de diciembre de 2026.
> **Estado:** especificación de diseño. No se añadieron tablas, campos, hooks ni interfaces de programación de aplicaciones (API).

## 1. Propósito

Este registro responde una pregunta distinta de «¿qué modelo elegí?»: **¿qué cadena completa produjo esta interacción y qué parte de ella puede afirmarse con evidencia?** Su salida se usa para tres fines separados:

1. Conservar la procedencia de una preferencia aprendida (qué modelo, gateway y runtime la vieron nacer, sin convertir esa procedencia en parte de su identidad).
2. Registrar observaciones de rendimiento de forma que no se atribuya al modelo un fallo del gateway, del runtime o de la configuración.
3. Permitir comparaciones honestas entre rutas de acceso cuando el propietario las solicite.

No es un catálogo nuevo de proveedores. El catálogo existente en `packages/provider-registry` sigue siendo la autoridad declarada sobre qué modelos existen y cómo se conectan; este registro añade **recibos inmutables de ejecución** y un vocabulario común para sus niveles. Las preferencias no dependen de estos recibos para aplicarse.

## 2. Los cinco niveles

| Nivel | Pregunta | Ejemplo | Fuente admisible | Si no hay evidencia |
|---|---|---|---|---|
| **1 — Agent Runtime** | ¿Qué aplicación, driver o protocolo de agente orquestó el turno? | chat normal de CHATSY; `claude-code`; `pi-durable`; preset `local` ACP como `command-code`; un host externo | Configuración efectiva del turno, driver y preset/protocolo; contexto de sesión capturado | `unknown` con razón; nunca se completa con el proveedor del modelo |
| **2 — Model Access Service** | ¿A qué servicio de acceso se envió la solicitud? | OpenRouter, SiliconFlow, OpenCode Go, DeepSeek API, OpenAI API, Google AI, CHATSY HOME, un gateway compatible o una instancia custom | `user_provider` efectivo, preset, tipo de endpoint, familia de adaptador y origen del host | `unknown` si no se resolvió la ruta; no se deriva del nombre del modelo |
| **3 — Model Publisher** | ¿Qué fabricante declara el modelo? | OpenAI, DeepSeek, Google, Qwen u otro creador | Catálogo de modelos (`ownedBy`/creator), metadato del proveedor o respuesta que lo declare, con su fuente y fecha | `unknown`; el prefijo del ID no basta |
| **4 — Model** | ¿Qué modelo exacto y con qué configuración se pidió? | `apiModelId` exacto, modelo catalogado, versión/variante si existe, ventana y razonamiento | Modelo efectivo de la petición, `RequestScope`, `apiModelId`, settings del modelo y selección resuelta de razonamiento | Los subcampos ausentes son `unknown`; no se rellenan con un valor por defecto |
| **5 — Inference Endpoint** | ¿Qué operador ejecutó efectivamente la inferencia? | Un backend identificado por la respuesta, un motor local explícito | Respuesta/encabezado del proveedor, contrato verificable o registro local del runtime; se etiqueta como informado | `unknown`; que el host sea de un gateway no identifica el backend |

**Regla de oro:** un nivel conocido no vuelve conocido al siguiente. El catálogo puede saber que un gateway ofrece un modelo de DeepSeek y que el wire ID es `deepseek/...`; eso no demuestra que la solicitud de este turno haya sido atendida por DeepSeek ni por un backend concreto.

## 3. Dos planos que no se mezclan

| Plano | Ejemplo | Mutabilidad | Uso |
|---|---|---|---|
| **Catálogo declarado** | `providers.json`, `models.json`, `provider-models.json`; preset `commandcode` | Versionado y generado; cambia entre releases | Saber qué conexión y metadatos declara el producto |
| **Recibo de ejecución** | `ExecutionContextSnapshotV1` de un intento concreto | Inmutable; guarda la versión de catálogo/efectiva usada | Evidencia de qué se configuró, pidió, informó u observó en ese intento |
| **Observación de rendimiento** | «Corrección manual en tarea de documentación con esta ruta; n=…» | Append-only; agrupable | Analizar asociaciones, nunca reescribir el recibo |

El catálogo puede cambiar sin reescribir recibos. Si la configuración de un proveedor se edita después, el recibo histórico sigue describiendo la configuración anterior. El `providerId` guardado en `ai_usage_record` es un buen snapshot de identidad, pero no sustituye el recibo completo porque no incluye runtime, endpoint efectivo, reasoning resuelto ni intento fallido.

### 3.1 Lo que ya existe y lo que falta

| Dato | Dónde está hoy | Qué falta para el recibo |
|---|---|---|
| Runtime de chat | Flujo AI-SDK de `assistant` y `topic`; el chat normal no es un `agent_session` | Un identificador de runtime `chatsy.chat` con versión y modo; no hay un campo persistido |
| Runtime de agente | `agent_session_context.runtime_kind`, `agent_session.local_provider_id → agent_provider.preset_id`, `agent.type` (`claude-code`, `pi-durable`, `local`) | Congelar por intento; el `agent` actual puede cambiar y no es prueba del historial |
| Servicio de acceso | `user_provider`: `providerId`, `presetProviderId`, `endpointConfigs`, `defaultChatEndpoint`; el adaptador y `baseUrl` efectivos se resuelven | Origen de URL saneado, endpoint elegido y adaptador en el recibo; no hay columna `apiHost` ni backend |
| Publisher | `ownedBy`/creator del catálogo; `presetModelId`/modelo efectivo | Fecha/versión del catálogo y estado `catalog`; no asumir que sea el ejecutor |
| Modelo exacto | `user_model.modelId`, `apiModelId`, `presetModelId`, `endpointTypes`, `contextWindow`, `reasoning`, settings | `apiModelId` exacto, variante/versión explícita y contexto solicitado en el recibo |
| Razonamiento resuelto | `RequestScope.reasoning` es efímero; `message.data.turnOptions` solo conserva selección de chat; `ai_usage_record` guarda tokens de razonamiento | Persistir el `ResolvedReasoningInvocation` del intento sin datos sensibles |
| Resultado y uso | `ai_usage_record` por invocación exitosa; errores en partes de mensaje; estadísticas de tokens/costo | Recibo por intento fallido/reintento y enlace local; no duplicar tokens/costo existentes |
| Endpoint de inferencia | No hay campo; `baseUrl` es a quién se envía | `unknown` por defecto; `provider_reported` solo si la respuesta lo afirma |

## 4. Modelo de datos lógico

La representación física vive en el Taste Store y se detalla en [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md). Las entidades lógicas son:

### 4.1 `ExecutionContextSnapshotV1`

```text
id                     UUID opaco del recibo (no contiene identidad de conversación)
schemaVersion          "1"
capturedAt             fecha/hora del intento
requestedAt            inicio de la petición
runtime                Claim<RuntimeRef>
accessService          Claim<AccessServiceRef>
publisher              Claim<PublisherRef>
model                  Claim<ModelRef>
inferenceEndpoint      Claim<InferenceEndpointRef>
reasoning              { requested: Claim<ReasoningSelection>, resolved?: Claim<ResolvedReasoning> }
requestParameters      { serviceTier?, fastMode?, otherNonSecret }  // lo realmente enviado, con procedencia
result                 { status: completed | failed | cancelled, httpStatus?, providerRequestIdHash? }
catalogRefs            [{ kind, version, digest? }]
completeness           [niveles con estado distinto de unknown]
```

`Claim<T>` es la unidad de honestidad:

```text
Claim<T> = {
  state: "configured" | "requested" | "provider_reported" | "observed" | "catalog" | "unknown",
  value?: T,
  source: "effective-config" | "request" | "provider-response" | "runtime-event" | "provider-registry" | "local-settings" | "none",
  sourceVersion?: string,
  capturedAt: ISO-8601,
  reason?: "not_exposed_by_runtime" | "not_reported_by_provider" | "not_configured" | "ambiguous_catalog" | "not_applicable" | "unsupported"
}
```

- `unknown` no admite `value`; el motivo es obligatorio.
- `configured` describe lo que CHATSY iba a enviar; `requested` describe la selección del propietario; `provider_reported` es una afirmación del proveedor; `observed` es un hecho medido por el instrumento local (por ejemplo, estado HTTP); `catalog` es una declaración versionada del catálogo.
- **Ningún estado equivale a «verificado criptográficamente».** `provider_reported` se muestra como tal. Una respuesta que dice `model: X` no demuestra por sí sola el backend que ejecutó el cómputo.
- Un dato que no se capture en el momento no se reconstruye después con la configuración actual. El recibo debe quedar incompleto o no emitirse; no se inventa retroactivamente.

### 4.2 `RuntimeRef`

```text
RuntimeRef = {
  kind: "chatsy.chat" | "chatsy.agent" | "external",
  key: string,             // p. ej. chatsy.agent.claude-code; chatsy.agent.local + preset/protocolo
  displayName?: string,
  appVersion: string,
  agentType?: "claude-code" | "pi-durable" | "local",
  presetId?: string,       // identidad de catálogo, no credenciales
  transport?: "native" | "acp" | "sdk" | "http",
  modelSource?: "cherry" | "native-default" | "native" | "unknown"
}
```

`local` no significa «modelo local»: puede ser un CLI/ACP remoto. ACP es protocolo, no un cuarto tipo de agente. Para un host externo sin identificador estable se usa el nombre declarado con namespace de procedencia y nunca se confunde con el gateway del modelo.

### 4.3 `AccessServiceRef`

```text
AccessServiceRef = {
  providerInstanceRef,   // HMAC/alias local opaco; nunca API key
  presetProviderId?,     // null explícito = custom; no se reclasifica por nombre del host
  displayName?,
  endpointType?,         // p. ej. openai-chat-completions, openai-responses, anthropic-messages
  adapterFamily?,
  baseUrlOrigin?,        // scheme + host + puerto, sin usuario, path, query ni fragmento
  apiFormat?: string
}
```

El host se guarda solo si la configuración es la fuente. No se almacenan URLs completas, cabeceras, tokens, query strings ni rutas que puedan incluir identificadores de despliegue. La instancia del proveedor es local: para exportar rendimiento se reemplaza por un alias estable del catálogo cuando exista; un `providerId` custom aleatorio no se interpreta en otro dispositivo.

### 4.4 `PublisherRef` y `ModelRef`

```text
PublisherRef = { creatorId: string, displayName?: string, registryVersion?: string }

ModelRef = {
  wireModelId: string,      // exactamente el valor enviado; case-sensitive, sin canonicalizar
  qualifiedModelId?: string,// providerId::modelId local cuando sea útil
  catalogModelId?: string, // modelo canónico relacionado, si el catálogo lo declara
  version?: string,         // solo si un campo/etiqueta lo aporta; no se extrae por suposición
  variant?: string,         // solo si el modelo/config lo identifica; p. ej. una variante explícita
  contextWindowTokens?: number,
  contextSource?: "catalog" | "configured" | "provider_reported",
  reasoningSelection?: string,
  reasoningCapabilities?: unknown,
  capabilities?: string[]
}
```

- `wireModelId` no se normaliza, recorta sufijos ni reemplaza por el canónico. El catálogo puede guardar además `catalogModelId`.
- `contextWindowTokens` es una ventana declarada/configurada, no una garantía de tokens disponibles en cada llamada. Si no hay dato, se omite o queda `unknown`; no se pone 0.
- `version`/`variant` no se deducen de la forma del ID fuera de lo que el catálogo o el proveedor declaren explícitamente. Un nombre con fecha o cuantización no es un campo verificado de versión.
- Los parámetros de razonamiento deben distinguir **selección solicitada** y **resolución enviada** (`kind`, `effort`, `budgetTokens`, `emissions`). Esta última normalmente no se persiste hoy; debe capturarse antes de que desaparezca `RequestScope`. No se infiere de los tokens de razonamiento consumidos.

### 4.5 `InferenceEndpointRef`

```text
InferenceEndpointRef = {
  operatorId?: string,
  endpointOrigin?: string,
  region?: string,
  reportedBy?: "provider-response" | "provider-contract" | "local-runtime"
}
```

Solo se rellena con evidencia. La respuesta de un gateway puede indicar un upstream; se guarda `state: provider_reported`. Si la API no lo expone, `state: unknown`, `reason: not_reported_by_provider`. El host configurado del gateway no se copia aquí.

### 4.6 `InvocationAttempt` y enlace con uso

Un turno puede producir varias llamadas al modelo (herramientas, reintentos, modelo auxiliar, compactación). El recibo se emite por **intento observable**:

```text
InvocationAttempt = {
  id, contextId, requestId?, attemptId?, ordinal,
  status: completed | failed | cancelled,
  retryOf?: attemptId,
  usageRecordRef?, failureRef?,   // vínculos locales, no portables
  latency?: { queueMs?, firstTokenMs?, completionMs?, thinkingMs? },
  errorClass?: string
}
```

- Para invocaciones exitosas se enlaza `ai_usage_record.id` y se leen de ahí tokens, costo, TTFT y duración; Taste no los copia como si fueran suyos.
- Para fallos se conserva un recibo de intento con la etapa y el código ya disponibles en `executionFailure`, sin copiar el texto del error ni la conversación. Los errores de proveedor que no se pueden correlacionar quedan `unknown`.
- Los reintentos internos no observables no se cuentan. La cobertura se muestra junto a cualquier estadística: los datos son best-effort.
- `register_usage` no debe usarse como sustituto del recibo: mide llamadas exitosas y puede omitir runtime/razonamiento.

### 4.7 `ExecutionChainProvenance` y rendimiento

La memoria de rendimiento no se guarda dentro de la preferencia ni viceversa. Su unidad es una observación separada:

```text
PerformanceObservation = {
  id, contextId, observedAt, taskTargetId?,
  kind: "explicit_rating" | "explicit_outcome" | "behavioral_proxy" | "attempt_outcome",
  outcome: "accepted" | "edited" | "rejected" | "regenerated" | "helpful" | "unhelpful" | "failed" | "cancelled" | "unknown",
  rating?: { scale: 1..5, value },
  strength: "explicit" | "weak_proxy" | "objective",
  details?: { editDistanceBucket?, correctionCategory?, notes? }, // sin texto de la conversación
  ratedBy: "owner" | "system-policy",
  policyVersion
}
```

Los campos objetivos de latencia, tokens, éxito y número de intentos se obtienen del `ai_usage_record`/`InvocationAttempt` enlazado localmente. Las categorías de calidad, fidelidad a instrucciones, utilidad contextual y consistencia solo deben mostrarse como **evaluación del propietario** o proxy rotulado; no como una puntuación objetiva inventada por el motor. El texto de la corrección no se guarda en la observación de rendimiento.

## 5. Captura en CHATSY: reglas de implementación futura

La captura pertenece al proceso principal y debe ejecutarse una vez por intento, antes/después de la llamada, reutilizando la misma instrumentación que ya construye `RequestScope` y observa el evento de uso. No se debe implementar en el renderer ni en un adaptador por proveedor.

1. **Resolver la ruta efectiva antes de la llamada.** Congelar `runtime`, `accessService`, `model` y `reasoning` desde la configuración ya resuelta para este intento; no leer de nuevo el proveedor global al terminar.
2. **Registrar la selección del propietario.** `requested` frente a `configured`/`catalog` ayuda a distinguir una preferencia del usuario de un default. Para un agente con modelo nativo, la selección puede ser nativa y el modelo efectivo puede ser desconocido.
3. **Observar la respuesta y el uso sin contenido.** `response.model`, estado HTTP, request-id del proveedor (o su hash), tokens y tiempos pueden entrar como afirmaciones/observaciones; nunca el cuerpo, los encabezados completos ni la API key.
4. **Observar el razonamiento resuelto.** Capturar la estructura efímera que produce el resolvedor (`kind`, `effort`, `budgetTokens`, `emissions`) o declarar `unknown`; no derivar esfuerzo por los tokens consumidos. En los agentes locales, usar el valor efectivo de la sesión si está accesible.
5. **Un recibo por intento.** Un reintento o llamada de herramienta recibe su propio `contextId`/intento o una relación de reintento, con el mismo turno lógico. El éxito de una llamada no borra el fallo de otra.
6. **Enlazar en local, no en la nube.** Los IDs de topic/mensaje/sesión y `requestId` se guardan en una tabla local-only; el recibo portable solo conserva IDs opacos de contexto y la cadena normalizada.
7. **Probar cada ruta.** Chat AI-SDK, Claude Code, Pi Durable, agentes `local` con modelo Cherry, agentes `local` con modelo nativo y presets ACP deben producir recibos o marcar explícitamente los niveles no observables.

### 5.1 Ejemplos de atribución correcta

Los siguientes son escenarios ilustrativos, no afirmaciones sobre la implementación actual de esos proveedores.

| Escenario | Runtime (1) | Access Service (2) | Publisher (3) | Model (4) | Inference (5) |
|---|---|---|---|---|---|
| Chat normal que usa una instancia etiquetada OpenRouter | `chatsy.chat` configurado | `openrouter` configurado, endpoint y host de origen | `deepseek` **si** el catálogo lo declara; estado `catalog` | `wireModelId` exacto enviado | `unknown` si la respuesta no identifica backend |
| Agente local preset `command-code` que usa modelo Cherry | `chatsy.agent.local`, preset `command-code`, transporte ACP, `modelSource=cherry` | Instancia configurada en CHATSY | Según catálogo | `apiModelId` resuelto | `unknown` salvo evidencia |
| Agente `claude-code` con modelo nativo | `chatsy.agent.claude-code`, `modelSource=native` | Puede ser `unknown` si el CLI no expone su ruta | Solo si se reporta | Preferencia/selección nativa; modelo efectivo `unknown` | `unknown` |
| Proveedor custom llamado CHATSY HOME en loopback | `chatsy.chat` | `providerId=chatsy-home`, custom; host local configurado | `unknown` si no hay declaración | Exactamente el modelo configurado para la instancia | `unknown`; que sea localhost no prueba qué motor responde |
| Proveedor `commandcode` usado desde chat | `chatsy.chat` | `commandcode`, endpoint elegido | Solo si hay declaración | `apiModelId` exacto | No confundir con el runtime de agente `command-code` |

«Command Code» puede aparecer en dos planos: como proveedor/gateway y como preset de agente local. Son entradas distintas; compartir nombre comercial no las identifica.

## 6. Identidad, normalización y saneamiento

- **IDs internos:** `contextId` es UUIDv7/UUID opaco; los IDs de proveedor local se transforman en alias HMAC con la clave de índice del Taste Space. Los alias no se exportan como si identificaran a otro dispositivo.
- **Clave de nivel:** un identificador namespaced y estable por nivel (`chatsy.chat`, `chatsy.agent.local`, `catalog:openrouter`, `creator:deepseek`). Los IDs del runtime y del proveedor no se mezclan con el `id` del modelo.
- **Modelo:** se conserva el `wireModelId` exacto como cadena opaca y, si existe, la relación con el canónico `catalogModelId`. La canonicalización sirve para buscar metadatos, nunca para deduplicar rendimiento o preferencias entre IDs que podrían ser variantes distintas.
- **URL:** se guarda solo origen saneado si es configuración. No se guardan credenciales embebidas, query, fragmento, path completo ni cabeceras.
- **Sin deducciones por nombre:** ni prefijo de modelo, ni host, ni `ownedBy` demuestran backend. Tampoco que un modelo se llame `local` implica ejecución local.
- **Inmutabilidad:** los recibos no se actualizan cuando cambia el catálogo, la fila `user_provider`, el agente o la preferencia. Una nueva resolución produce otro recibo.

## 7. Memoria de rendimiento de modelos

### 7.1 Separación

| Aspecto | Preferencia (Taste) | Observación de rendimiento |
|---|---|---|
| Pregunta | «¿Cómo quiero que responda?» | «¿Cómo se comportó esta ruta en esta tarea?» |
| Identidad | Ámbito + faceta; no depende del modelo | `contextId` + tarea + resultado observado |
| Fuente | Corrección/declaración del propietario | Rating explícito, proxy conductual o hecho de uso |
| Ciclo | Candidato → activo/pausado/eliminado | Append-only; se agrega, no se «aprueba» |
| Efecto | Se compila en el prompt | Solo informa una vista o recomendación solicitada |

Nunca se crea una preferencia del tipo «este modelo es malo» a partir de una observación. Tampoco una observación de rendimiento modifica la confianza de una preferencia.

### 7.2 Qué se puede evaluar

| Dimensión pedida | Señal admisible | Límite de interpretación |
|---|---|---|
| Calidad de respuesta | Rating explícito del propietario; evaluación de tarea | Subjetiva; no se infiere de la longitud ni de la velocidad |
| Velocidad | TTFT/duración/tokens por segundo derivados de `ai_usage_record` y del recibo | Incluye red, cola del gateway, carga del sistema; no es velocidad del modelo aislada |
| Fidelidad a instrucciones | Evaluación explícita o corrección clasificada | Una edición puede deberse al gusto, a ambigüedad o al contexto; es proxy débil salvo rating |
| Cantidad de correcciones | Proxies de edición/regeneración/rechazo, con dedupe | No equivale a tasa de error objetivo; cambia cuando Taste aplica preferencias |
| Utilidad contextual | Rating o resultado de tarea | Depende de tarea y contexto; no se generaliza a todos los dominios |
| Consistencia | Varias observaciones comparables de la misma tarea/configuración | Requiere muestra y período; la varianza del proveedor puede cambiar |
| Rendimiento por tarea | Agrupación por `taskTargetId` y período | Grupos con pocos casos no producen conclusiones |
| Gateway/runtime | Estratificación por `accessService`/`runtime` con el mismo `wireModelId` | Es una comparación de rutas de acceso, no del modelo puro |

### 7.3 Agregación y atribución

- Toda vista parte del **recibo** y declara cuántos niveles están `unknown`. Si el endpoint efectivo o el publisher faltan, no se muestra una conclusión «del modelo»; se muestra la ruta conocida y la limitación.
- Para comparar modelos se exige mismo `wireModelId` exacto, misma tarea y condiciones de razonamiento declaradas; si difieren, se marca la diferencia como confusor. Para comparar gateways/runtimes se mantiene el mismo modelo exacto y se agrupa por ruta.
- La muestra debe informar `n` de intentos, `n` de sesiones/tareas distintas, período, cantidad de datos faltantes y si son solo éxitos. Los intentos fallidos y reintentos deben incluirse si fueron capturados; no se puede afirmar «mejor» solo con éxitos.
- Proxies de corrección: se etiquetan como `weak_proxy`; no se presentan como «errores del modelo». Un cambio de preferencia aprendido durante el período se registra como confusor si afecta la comparación.
- **Recomendaciones:** no hay ranking global permanente ni cambio automático de modelo. Una recomendación solo se calcula a solicitud explícita del propietario y con un mínimo de política (propuesta inicial: ≥ 5 observaciones comparables en al menos 2 sesiones/tareas, sin diferencias de reasoning no controladas). Debe mostrar el enunciado «asociación observada en tus datos; no demuestra causalidad ni rendimiento universal». Si no se cumple el mínimo, se muestra «datos insuficientes». El propietario decide si cambia algo.

### 7.4 Privacidad y sincronización

- Las observaciones no contienen prompts, respuestas, archivos, datos del paciente, nombres de conversación ni credenciales. Pueden contener `taskTargetId` y una cadena de ejecución normalizada; el propietario puede excluirlas de exportación y sincronización.
- Por defecto, el rendimiento es local. Si se elige sincronizarlo, solo viaja el agregado/observación portátil; los vínculos a mensajes, IDs de conversación y evidencia literal quedan fuera.
- Los tokens/costo se leen localmente de `ai_usage_record` y no se duplican en el paquete de sincronización si no se decide una exportación específica. El consentimiento de nube de Taste no cambia el consentimiento de telemetría general de la aplicación.

## 8. Interfaz futura del registro

Vistas de solo lectura en **Provider Registry**: lista de recibos por fecha/tarea/ruta; cada nivel con etiqueta de estado; huecos visibles; detalle de la evidencia normalizada; nunca la API key ni el cuerpo de la solicitud. **Model Performance**: filtros por tarea, modelo exacto, gateway y runtime; tarjetas con muestra, período, cobertura de intentos y errores; comparación con avisos de confusión. La UI no permite editar un recibo histórico. Las observaciones personales pueden eliminarse según la política de retención, conservando el agregado o una marca de eliminación según corresponda.

## 9. Límites y riesgos

- **Backend efectivo casi siempre desconocido.** Es una propiedad del diseño, no un fallo a ocultar. Muchos gateways no exponen el upstream por respuesta.
- **Catálogo ≠ realidad.** `ownedBy` puede ser una inferencia del fabricante y el catálogo remoto puede tener desactualización. Se marca `catalog` y se fecha.
- **Solo algunas rutas son observables.** Un agente local con modelo nativo puede escapar de la instrumentación de CHATSY. Registrar `unsupported/unknown` es preferible a una cadena falsa.
- **Proxies sesgados.** Ediciones/rechazos no miden calidad per se. La evaluación explícita es costosa y escasa; la UI debe tolerar datos incompletos.
- **Colisión de nombres.** `commandcode` (proveedor) frente a `command-code` (preset de agente), `opencode` (proveedor) frente a runtime ACP, `chatsy-home` (proveedor custom) son ejemplos que prohíben llaves por nombre comercial.
- **Privacidad de metadatos.** Incluso sin contenido, la cadena de ejecución puede revelar hábitos. Se cifra localmente y se excluye de exportación cuando el propietario lo decide.

Las pruebas que verifican estos límites —incluido que un gateway no se convierta en backend— están en [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md), bloque **AC-PROV**.
