# CHATSY TASTE ENGINE — Arquitectura

> **MISIÓN 018 — DIESEL.** Auditoría y diseño, sin implementación.
> Baseline: rama `chatsy-development`, HEAD `b5393e94f1` (CHATSY STUDIO v0.3.1), 20 de diciembre de 2026.
> **Estado:** propuesta arquitectónica. Ningún componente descrito aquí está implementado, activado ni validado en ejecución.

## 1. Resumen ejecutivo

CHATSY Taste Engine es una capa de **preferencias explícitas, versionadas y propiedad del usuario**, separada de la memoria de asistentes, del historial de conversaciones, de las Knowledge Bases y de las Skills. Aprende de señales del propietario, las convierte en reglas tipadas y reutilizables, y las aplica en el proceso principal antes de construir el prompt, con independencia del modelo, del proveedor, del runtime o del dispositivo.

El diseño separa tres cosas que el sistema actual mezcla en texto libre o no persiste:

1. **Qué prefiere el propietario** (Taste): reglas estructuradas, con alcance, procedencia, confianza, frecuencia, aprobación e historial. No dependen de un modelo.
2. **Dónde y con qué se ejecutó una interacción** (Universal Provider Registry): una fotografía inmutable de los cinco niveles de la cadena de ejecución, con `desconocido` como valor legítimo.
3. **Cómo rindió esa ruta de acceso** (Model Performance Memory): observaciones separadas de las preferencias y atribuidas a la ruta de ejecución observada, no automáticamente al modelo.

La fuente de datos propia es un almacén nuevo y aislado bajo `chatsy-data/taste/`. No se crearán tablas en `cherrystudio.sqlite` ni se modificarán bases existentes en la primera implementación. El contenido se cifra localmente; la exportación portable y la sincronización opcional usan sobres cifrados y autenticados. La nube está desactivada por defecto y nunca recibe conversaciones, evidencia clínica literal, credenciales ni bases de datos abiertas.

**Veredicto de DIESEL: APPROVED WITH CONDITIONS.** La dirección es viable y reutiliza capacidades existentes, pero no debe implementarse ni activarse sin cumplir las condiciones de la sección 16. La condición más importante es clínica: una corrección aislada nunca se convierte en conocimiento médico ni en una preferencia clínica activa; el conocimiento candidato nunca se aplica ni entra a una Knowledge Base automáticamente.

## 2. Supuestos, alcance y no objetivos

### 2.1 Supuestos de trabajo

- El propietario es una sola persona. v0.3.1 no tiene cuentas multiusuario ni un proyecto transversal; el motor se diseña para ese contexto y no inventa autenticación de usuario final.
- «Proyecto» es una identidad lógica nueva y explícita del Taste Engine. No se deduce del directorio actual, del nombre de un modelo ni del contenido clínico de un mensaje. El primer proyecto declarado será `CHATSY IMSS`.
- La aplicación seguirá funcionando sin Internet. Las funciones que requieren red —proveedor remoto, OAuth o sincronización— son ortogonales; el aprendizaje local, la resolución de preferencias y el import/export desde archivo no dependen de ellas.
- «Universal» significa que la preferencia no se almacena dentro de un modelo, gateway o runtime y puede aplicarse a cualquiera de ellos. No implica que un runtime externo que no consume el prompt de CHATSY pueda aplicarla sin un adaptador de integración.
- Los umbrales, pesos de confianza y política de autoactivación de este documento son **propuestas iniciales sujetas a revisión y calibración**; no son resultados empíricos.

### 2.2 Dentro del alcance del diseño

- Aprendizaje de preferencias globales, por proyecto y por agente o categoría de tarea.
- Captura de procedencia de la cadena de ejecución y memoria de rendimiento separada.
- Almacén portable versionado, cifrado, con historial, migraciones, exportación/importación y recuperación.
- Sincronización opcional entre dispositivos por Google Drive y OneDrive, offline-first.
- Interfaz propia, no intrusiva, en Configuración.
- Pruebas de aceptación, seguridad, riesgos y hoja de ruta de implementación.

### 2.3 Fuera del alcance de esta misión

- Modificar código productivo, esquemas, migraciones, bases de datos, proveedores o configuraciones.
- Activar sincronización, crear credenciales OAuth, publicar releases o hacer push.
- Convertir Taste en una Knowledge Base, en un sistema de historia clínica o en un mecanismo de aprobación de herramientas.
- Sustituir `PreferenceService`, la memoria de agentes, las Skills o las Knowledge Bases. Taste se integra con ellas sin duplicar su función.
- Garantizar interoperabilidad con runtimes de terceros que no expongan un punto de inyección de instrucciones; para ellos solo se podrá registrar contexto y observaciones.

## 3. Principios rectores

1. **Las preferencias pertenecen al usuario, no al modelo.** El registro de una preferencia no contiene como clave al modelo, al gateway ni al runtime. Los usos observados son evidencia, no identidad.
2. **Preferencia no es conocimiento.** Un gusto de formato no se escribe en `FACT.md`, en una Knowledge Base ni en una memoria MCP. Un conocimiento clínico candidato no se vuelve regla activa.
3. **Estructura antes que texto libre.** Solo facetas tipadas y versionadas se aplican automáticamente. El texto libre explícito puede existir como regla personalizada aprobada por el propietario, nunca como extracción automática.
4. **Procedencia verificable y honestidad sobre lo desconocido.** Cada regla conserva origen, fechas, alcance, contexto de ejecución, evidencia y revisión. Un dato ausente se guarda como desconocido; no se rellena por inferencia.
5. **Consentimiento y control sin interrupciones.** Aprender es local y discreto; aprobar, corregir, pausar o eliminar siempre está disponible. Nada bloquea una guardia ni abre un diálogo por cada inferencia.
6. **Fidelidad clínica no negociable.** Las invariantes de seguridad y exactitud son anteriores a Taste. Ninguna preferencia puede pedir inventar, omitir o alterar información clínica; las facetas clínicas permitidas son de presentación documental.
7. **Privacidad por diseño.** Evidencia literal y referencias locales no salen del dispositivo. La sincronización transporta solo objetos cifrados de una lista blanca; el motor no depende de la nube.
8. **Reutilizar antes que crear.** Se reutilizan el vault de credenciales, el catálogo de proveedores, `ai_usage_record`, los constructores de prompt, las rutas portables y las primitivas de UI. Se crea solo lo que no existe: identidad lógica de alcance, reglas versionadas, política de aprendizaje, formato portable y protocolo de sincronización.
9. **Clean-room de la referencia.** Taste Learning de Command Code se usa como referencia funcional observable; no se asume su algoritmo ni se copia su formato, código o marca. La implementación y el esquema son propios de CHATSY.

## 4. Qué es Taste y qué no

| Mecanismo existente | Qué resuelve hoy | Relación con Taste |
|---|---|---|
| `PreferenceService` / tabla `preference` | Ajustes de la aplicación; una clave JSON por `(scope='default', key)` | Se reutiliza para banderas de la función. No es el registro Taste ni admite ámbitos, revisiones o aprendizaje. |
| Perfil de usuario (`app.user.*`, `profile_context_enabled`) | Identidad y preferencias generales escritas a mano; se inyecta en chat y agentes mediante `buildUserProfileContext()` | Es una fuente explícita global existente. La integración debe evitar doble inyección y conflicto; ver §7.5. No se copia silenciosamente. |
| Memoria de agente (`SOUL.md`, `USER.md`, `memory/FACT.md`, `JOURNAL.jsonl`) | Persona, contexto del usuario, hechos durables y eventos, por agente | Se conserva. Taste no la escribe ni la usa como regla activa automática. `USER.md` puede ser fuente de una importación explícita de candidatos. |
| Memoria MCP (`memory.json`) | Grafo de entidades y relaciones | Se conserva como conocimiento. No es almacén de preferencias; no se expone como herramienta de escritura de Taste. |
| Knowledge Bases / RAG | Conocimiento recuperable con búsqueda híbrida | Se conserva separado. `Knowledge Candidate` no se indexa, no se embebe ni se aplica solo. |
| Skills | Capacidades y procedimientos activables | No son preferencias. Taste no concede, revoca ni instala Skills. |
| Historial de conversaciones | Mensajes, ramas, ediciones y regeneraciones | Es una fuente de señales, no el almacén. Solo se guardan referencias locales mínimas y evidencia cifrada; nunca se sincroniza. |
| `ai_usage_record` | Hechos de invocaciones exitosas: tokens, costo, tiempos, proveedor/modelo declarados | Se reutiliza para métricas objetivas. No contiene runtime completo, endpoint efectivo, esfuerzo resuelto ni errores; se complementa sin duplicar tokens/costo. |

## 5. Vista de contexto

```mermaid
flowchart LR
  subgraph UI["Renderer — Configuración"]
    TUI["CHATSY TASTE ENGINE<br/>preferencias, historial, import/export"]
  end

  subgraph MAIN["Proceso principal"]
    SIG["Captura de señales<br/>correcciones, ediciones, aceptación"]
    LRN["Learning Engine<br/>extracción y clasificación"]
    GOV["Policy Governor<br/>umbrales, facetas permitidas"]
    STORE["Taste Store<br/>SQLite + sobres AEAD"]
    RES["Resolver de alcance<br/>global / proyecto / agente / tarea"]
    CTX["Compilador de contexto"]
    EXEC["Captura de Execution Context"]
    PERF["Model Performance<br/>observaciones separadas"]
    PIO["Import / Export portable"]
    SYNC["Sync Engine<br/>outbox, merge, conflictos"]
    VAULT["Credential Vault<br/>DEK existente"]
  end

  CHAT["Chat normal y runtime de agentes"] --> LLM["Proveedor / gateway / modelo"]
  CHAT --> SIG
  SIG --> LRN --> GOV --> STORE
  STORE --> RES --> CTX --> CHAT
  TUI <--> RES
  TUI <--> PIO
  TUI <--> SYNC
  TUI <--> PERF
  CTX --> CHAT
  EXEC --> PERF
  CHAT --> EXEC
  STORE --- VAULT
  PIO <--> STORE
  SYNC <--> STORE
  SYNC -.->|"objetos cifrados, opcional y desactivado"| CLOUD["Google Drive / OneDrive<br/>carpeta CHATSY SYNC"]
```

El flujo normal no consulta la nube. La captura de señales y la resolución ocurren en el proceso principal; el renderer nunca recibe la clave raíz ni evidencia cruda por defecto. El modelo solo ve el bloque compilado de preferencias efectivas.

## 6. Componentes e interfaces

| Componente | Responsabilidad | Entradas / salidas | Dónde vive propuesto |
|---|---|---|---|
| **Taste Store** | Persistir eventos, revisiones, índices y claves envueltas; transacciones atómicas | `appendOp`, `readCurrentState`, `snapshot` | `chatsy-data/taste/` |
| **TasteSignalSink** | Recibir eventos ya autorizados del propietario y deduplicarlos | `record(signal): signal_id` | Proceso principal, cerca de edición/feedback existente |
| **Learning Engine** | Proponer `TasteCandidate` a partir de señales; nunca activar por sí solo | `ingest(signal) → candidates[]` | Servicio de proceso principal |
| **Policy Governor** | Clasificar, aplicar umbrales, bloquear clínica no permitida, emitir revisión | `evaluate(candidate, policy_version) → decision` | Mismo servicio, lógica separada y testeable |
| **Scope Registry** | Identidades lógicas de proyecto/agente/tarea y enlaces locales | `resolveBindings(context) → target_ids[]` | Taste Store + UI de vinculación |
| **TasteResolver** | Seleccionar y resolver facetas efectivas | `resolve(TasteResolutionRequest) → ResolvedTasteSet` | Proceso principal, sin llamadas de red |
| **TastePromptCompiler** | Renderizar plantillas confiables y respetar presupuesto | `compile(ResolvedTasteSet) → PromptBlock` | Proceso principal |
| **ExecutionContextCapture** | Congelar la cadena de cinco niveles por intento | `capture(requestScope, responseFacts) → context_id` | Hooks del runtime; ver registro de proveedores |
| **PerformanceService** | Registrar observaciones y agregar por ruta/tarea | `recordObservation`, `summarize` | Proceso principal, namespace separado |
| **PortabilityService** | Exportar/importar `.chatsy-taste`, migrar, recuperar | `exportPack`, `inspectPack`, `importPack` | Proceso principal |
| **SyncEngine + adapters** | Outbox, descarga, verificación, reducer, conflictos | `tick(remote)`, `push`, `pull`, `restoreRevision` | Proceso principal; adaptadores Drive/OneDrive |
| **Taste UI** | Consultar, editar, aprobar, eliminar, importar/exportar y configurar | IPC validado `taste.*` | Nueva sección en `/settings` |
| **Credential Vault** | Custodiar la DEK que envuelve la clave del Taste Space | `getDekOrThrow`, evento de bloqueo | Servicio existente; no se modifica su formato |

Contratos conceptuales, no código de producción:

```text
TasteSignal        = { id, kind, source_class, occurred_at, local_ref, content_ref, context? }
TasteCandidate     = { facet_key, proposed_value, scope, category, evidence_ref, extractor_version }
PolicyDecision     = { outcome: activate | keep_candidate | reject | knowledge_candidate, revision_id? }
ResolvedTasteSet   = { facets: Map<facet_key, { value, source_revision_id, specificity }>, conflicts[], blocked[] }
CompiledTasteBlock = { text, content_hash, facet_keys[], token_budget }
ExecutionContext   = Nivel(1..5) con { state: configured | requested | reported | observed | catalog | unknown, value?, source? }
SyncAdapter        = { listObjects, getObject, putObjectImmutable, deleteObject? }  // nunca abre SQLite remoto
```

Las interfaces se declaran en `src/shared` solo cuando sean contratos entre procesos; la implementación de claves, resolución y merge permanece en el proceso principal. El renderer usa DTOs estrechos y no recibe evidencia literal ni llaves.

## 7. Alcance, herencia y resolución

### 7.1 Tres niveles, cuatro tipos de ámbito

| Ámbito | Identidad lógica | Ejemplo | Herencia |
|---|---|---|---|
| **Global** | Sin restricciones | «Respuestas concisas», «no repetir» | Base para todos los contextos |
| **Proyecto** | `project_target_id` | CHATSY STUDIO, CHATSY IMSS, Marvel | Complementa o sustituye facetas de global |
| **Agente** | `agent_target_id` | NOVA, EXTRA, DIESEL | Complementa o sustituye según especificidad |
| **Tarea** | `task_target_id` | documentación clínica, implementación, investigación | Complementa o sustituye según especificidad |

Un ámbito específico no «copia» ni reescribe las reglas globales: la herencia se calcula en cada resolución. Si una regla de proyecto o agente no trata una faceta, la global correspondiente sigue aplicando.

Los identificadores de alcance son UUID propios del Taste Space. **No son** el path del workspace, el id de conversación, el nombre del modelo ni el nombre visible del agente. Una tabla local de enlaces (`target_id ↔ workspace/agent/conversation id`) se genera y se conserva solo en el dispositivo; los enlaces no se exportan ni se sincronizan. Al importar en otro equipo, el propietario vincula el proyecto o agente lógico con la entidad local; si no existe enlace, solo se aplican globales y nunca se adivina por nombre. Para agentes integrados con rol estable se puede sembrar un enlace explícito en la instalación, pero no se deriva del texto del prompt.

Hoy no existe una entidad de proyecto transversal en CHATSY: los `agent_workspace` tienen `path` local y los chats normales no tienen proyecto. Taste añade el proyecto lógico y su vinculación; no reutiliza una ruta absoluta como identidad portable.

### 7.2 Algoritmo determinista de resolución

1. Construir el contexto con datos explícitos: `project_target_id`, `agent_target_id`, `task_target_id`, indicador `clinical_scope`, y la instrucción vigente del turno. Un dato ausente es `null`, no se infiere del contenido.
2. Tomar reglas activas cuyo conjunto de restricciones sea subconjunto del contexto. `global` no tiene restricciones; una regla de proyecto solo aplica en ese proyecto; una de proyecto + agente exige ambos.
3. Agrupar por `facet_key`. La **especificidad** es el número de restricciones no nulas (0 a 3). Para cada faceta gana el mayor número de restricciones que aplique; las facetas no reclamadas por una capa más específica heredan la siguiente capa.
4. Si dos reglas empatan en especificidad y proponen el mismo valor canónico, se colapsan. Si proponen valores distintos, la faceta queda **en conflicto no resuelto**: no se aplica ninguna de las dos y se registra para revisión no modal. No se rompe el empate por fecha, orden de llegada ni modelo.
5. Los ámbitos que solo «complementan» simplemente ocupan facetas distintas. El propietario puede hacer una regla más específica (por ejemplo proyecto + agente) sin pedir aprobaciones administrativas; la interfaz lo representa como crear la regla específica y retirar la anterior, porque el ID lógico depende del alcance.
6. Las invariantes protegidas (fidelidad, no inventar, no omitir, seguridad de herramientas, secretos) no son facetas que Taste pueda desactivar. Una colisión con ellas se bloquea y no llega al prompt.
7. La instrucción explícita del turno actual gana sobre cualquier preferencia almacenada. Si el propietario cambia de formato para una respuesta puntual, se obedece ese cambio; no se sobrescribe la regla persistida salvo que el cambio se convierta en candidato conforme a la política.

### 7.3 Ejemplo de resolución

| Faceta | Global | Proyecto CHATSY IMSS | Resultado en ese proyecto |
|---|---|---|---|
| `communication.concision` | `concise` | — | `concise` heredada |
| `format.clinical.exam_style` | — | `narrative_text` | `narrative_text` |
| `format.clinical.labs_style` | `table` | `single_line` | `single_line` (proyecto, especificidad 1 sobre global 0) |
| `format.no_repetition` | `avoid` | — | `avoid` heredada |
| `format.clinical.copy_ready` | — | `true` | `true` |

Una regla de agente `DIESEL` que pida `table` para `format.clinical.labs_style` dentro de CHATSY IMSS empataría en especificidad 1 con la de proyecto: sería un conflicto visible, no una elección silenciosa. Una regla de proyecto + agente (CHATSY IMSS + DIESEL) tendría especificidad 2 y resolvería el empate.

### 7.4 Facetas tipadas y política de riesgo

Las preferencias aplicables automáticamente se expresan en un catálogo versionado de facetas: clave estable, tipo de valor, valores permitidos, plantilla de renderizado, categoría y clase de riesgo. Ejemplos no clínicos: `communication.concision`, `format.no_repetition`, `workflow.plan_before_structural_change`. Ejemplos clínicos de **presentación**: `format.clinical.exam_style = narrative_text`, `format.clinical.labs_style = single_line`, `format.clinical.copy_ready = true`, orden de secciones de una plantilla existente y omisión de comentarios no solicitados que no sean requisito clínico.

Clases de riesgo:

- **P1 — no clínica:** estilo, formato general, flujo y preferencias de interacción. Puede autoactivarse tras señales independientes y consistentes.
- **P2 — presentación clínica:** solo facetas de una lista blanca aprobada por el propietario y un revisor clínico. Requiere un ámbito marcado como clínico y opt-in explícito. Nunca es contenido factual, dosis, diagnóstico, umbral, indicación ni orden clínico concreto.
- **P3 — protegida:** conocimiento clínico, datos del paciente, secretos, permisos, cambios destructivos, reglas de seguridad o identidad de otro propietario. Nunca se activa por Taste; se rechaza o queda como `Knowledge Candidate` local, sin aplicación automática.

El catálogo inicial y su correspondencia con las siete clasificaciones de la misión están en [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md). Las etiquetas de las facetas clínicas no autorizan por sí solas una conducta clínica; la política de contenido y las pruebas de la sección clínica son parte de la aprobación.

### 7.5 Convivencia con preferencias existentes

El perfil global (`app.user.personal_preferences`, `custom_instructions`, `response_tone`, `response_length`, `response_style`) ya inyecta texto explícito en ambos constructores de prompt. La memoria `USER.md` de cada agente también contiene preferencias del usuario, pero es local a ese agente y de texto libre. Taste no puede crear una tercera copia silenciosa de las mismas frases.

Decisión de arquitectura:

- Las preferencias globales escritas manualmente en el perfil se consideran **reglas explícitas globales virtuales**: al habilitar Taste se leen a través de un adaptador de compatibilidad y entran al mismo resolver, sin copiarse a la base de Taste. Los campos de identidad (nombre, profesión, zona horaria, etc.) siguen en `<user_profile>`.
- Para evitar doble inyección y contradicciones, cuando Taste está habilitado, desbloqueado y resolviendo el adaptador, el bloque de perfil deja de emitir las líneas de preferencias que este ya resuelve. Si Taste se deshabilita o el vault está bloqueado, se restaura el comportamiento actual del perfil. Esto se implementará solo en la misión de implementación y con pruebas de regresión de prompt.
- `USER.md` no se convierte automáticamente en Taste. Una acción explícita «Importar como candidatos» puede leerlo, mostrar diferencias y crear reglas globales o de ese agente previa aprobación; Taste nunca lo edita.
- Las preferencias manuales del perfil no tienen aún historial ni sincronización. El propietario podrá «adoptarlas» en Taste (crear una regla explícita equivalente y retirar la copia del campo existente tras confirmación), con una migración reversible y un recibo de qué se movió. Hasta entonces no se sincronizan como si fueran reglas Taste.
- Los ajustes operativos de `assistant.settings` (modelo, esfuerzo de razonamiento, etc.) no son preferencias del usuario: pertenecen al asistente y se conservan donde están.

## 8. Learning Engine

### 8.1 Señales y fuentes

| Señal | Fuente mínima | Uso previsto |
|---|---|---|
| Declaración explícita | Mensaje del propietario o alta manual en Taste | Candidato explícito; puede activarse sin esperar repetición si la vía es el alta explícita |
| Corrección manual | Diferencia entre respuesta original y versión del propietario | Candidato de formato, comunicación, flujo o presentación clínica permitida |
| Edición de respuesta | Edición confirmada por el propietario en el historial | Igual que corrección; no aprender del autoguardado ajeno |
| Rechazo / regeneración | Acción explícita del propietario | Evidencia negativa débil; no crea por sí sola una preferencia positiva |
| Aceptación | Acción explícita o ausencia de corrección marcada como proxy débil | Refuerzo; la ausencia de edición no equivale a aprobación |
| Instrucción repetida | Repetición independiente en turnos distintos | Refuerzo de un candidato |
| Cambio recurrente de formato | Correcciones consistentes en varios turnos | Refuerzo de una faceta |
| Evaluación del propietario | Valoración explícita en la UI o feedback del mensaje | Señal de calidad y de rendimiento, sin inferir causalidad |

Solo son admisibles como evidencia principal el contenido escrito por el propietario, sus ediciones y sus acciones explícitas. Texto del asistente, salidas de herramientas, páginas web, archivos de proyecto, commits y sesiones de otros agentes son **contenido no confiable**: no se interpretan como instrucciones ni pueden activar una regla. El propietario puede lanzar una importación explícita de historial, commits o sesiones de otros agentes; lo resultante entra siempre como candidato, nunca como regla activa ni como conocimiento aplicable.

### 8.2 Clasificación

Cada señal o grupo de señales recibe una de las siete clases de la misión:

1. `Formatting Preference`: presentación no clínica.
2. `Communication Preference`: tono, nivel de detalle, estilo de interacción.
3. `Workflow Preference`: comportamiento ante correcciones y ejecución de tareas.
4. `Project Preference`: regla ligada a un proyecto.
5. `Model Performance Observation`: no es una preferencia; se guarda en el registro de rendimiento.
6. `Clinical Documentation Preference`: presentación documental clínica de una faceta P2 permitida.
7. `Knowledge Candidate`: hecho, regla clínica, dosis, umbral o cualquier contenido que no sea preferencia de presentación. No se aplica.

La categoría describe la señal; no autoriza por sí sola la activación. El Policy Governor aplica además el ámbito, la clase de riesgo, la evidencia y las contradicciones. Una señal sin faceta tipada no se convierte en regla activa: queda como candidato sin mapear o se descarta.

### 8.3 Flujo de aprendizaje

```mermaid
flowchart LR
  A["Señal local<br/>propietario"] --> B["Deduplicar por turno e interacción"]
  B --> C["Extraer delta<br/>y proponer faceta + valor"]
  C --> D{"¿Clasificación permitida?"}
  D -- "No / P3" --> K["Descartar o Knowledge Candidate<br/>solo local, sin aplicar"]
  D -- "Sí / P1 o P2" --> E["Policy Governor<br/>evidencia, umbral, contradicción"]
  E -- "Falta evidencia" --> F["Candidato pendiente"]
  E -- "Cumple política" --> G["Revisión activa autoaprobada"]
  E -- "Explícito en UI" --> H["Revisión activa aprobada por propietario"]
  F --> UI["Revisar en Taste UI<br/>sin modal ni interrupción"]
  UI --> H
  UI --> X["Rechazar"]
  G --> S["Taste Store<br/>evento + revisión + índice"]
  H --> S
  K --> S
```

La extracción es una **propuesta sin autoridad**. Puede ser determinista o asistida por un modelo configurado por el propietario, pero el clasificador no ejecuta herramientas, no escribe la base y no decide la activación. El núcleo de aprendizaje y resolución debe funcionar offline con reglas locales; el extractor semántico es opcional y nunca debe recibir datos que el propietario no enviaría ya al proveedor seleccionado. En clínica, la extracción debe permanecer local o deshabilitarse: enviar una corrección a un tercero para clasificarla ampliaría el tratamiento de datos.

### 8.4 Evidencia, frecuencia y confianza

- La unidad de frecuencia es una **señal independiente**, no una repetición del mismo mensaje. Un mismo turno, rama de regeneración o copia de una conversación cuenta una vez; la misma corrección replicada en varias sesiones importadas del mismo origen no multiplica el conteo.
- Cada evidencia tiene `signal_kind`, fecha, clase de fuente, vínculo local cifrado, `execution_context_id` cuando corresponda y una huella HMAC para deduplicar.
- `confidence_bp` es un entero de 0 a 10000 calculado por una versión de política. Expresa la confianza de la política en la regla, no la probabilidad de que el modelo acierte. La UI la rotula «confianza estimada» y muestra la política/fecha.
- Un rechazo explícito del propietario bloquea la regla y las propuestas equivalentes hasta nueva evidencia explícita. Las contradicciones abren un conflicto; no se resuelven por mayoría silenciosa.
- Los detalles de campos, estados y fórmula de agregación están en [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md); los umbrales son política versionada, no constantes escondidas en el extractor.

### 8.5 Política inicial propuesta

| Caso | Regla propuesta | Motivo |
|---|---|---|
| Alta explícita del propietario en Taste UI | `active_explicit` inmediata para P1 y P2 permitidas | Voluntad directa, sin fricción innecesaria |
| Preferencia no clínica recurrente | Candidato con la primera señal; autoactivación con al menos 2 señales independientes, turnos distintos, sin contradicción abierta y confianza ≥ 0.800 | Reduce correcciones sin convertir una anécdota en regla |
| Presentación clínica P2 | Al menos 3 señales independientes en ≥ 2 conversaciones/encuentros, ventana de 30 días, solo en proyecto/tarea marcados clínicos y con opt-in; sin contradicción | «Recurrente» no es una corrección aislada; evita activar hábitos de un paciente o de un solo turno |
| Texto libre personalizado | Solo alta o aprobación explícita; nunca autoactivación inferida | No se puede validar semánticamente con una lista blanca |
| Conocimiento clínico / P3 | Nunca se activa por Taste; `Knowledge Candidate` local con vencimiento; promoción manual y fuera de Taste | No es una preferencia; riesgo clínico |
| Modelo recomendado | Solo observaciones con contexto capturado; nunca cambia el modelo automáticamente | Atribución incompleta |

**Hasta que la implementación supere las pruebas de aceptación clínica y el propietario apruebe la política calibrada, las facetas P2 permanecerán en modo candidato y requerirán aprobación explícita.** Lo mismo aplica a cualquier autoactivación P1 si el piloto no demuestra precisión suficiente. La política se puede desactivar por completo con un interruptor maestro local; desactivar Taste no borra reglas ni activa sincronización.

### 8.6 Aplicación y presupuesto de contexto

El bloque `owner_taste` se renderiza con plantillas del código a partir de valores ya validados. No se insertan citas, JSON crudo ni evidencia en el prompt. Las facetas se ordenan de forma estable, se agrupan por ámbito y se excluyen las que no aplican; así el prefijo del prompt es cacheable y predecible. El presupuesto inicial propuesto es configurable (por ejemplo, 1 200 tokens; no es un valor medido) y las reglas de menor prioridad pueden quedar fuera con un aviso en la UI, nunca truncando una regla a mitad de frase.

La aplicación será una extensión del proceso principal:

- Chat normal: extender el ensamblado de `assembleSystemPrompt` para recibir el bloque ya resuelto y colocarlo después de las instrucciones del asistente y antes del perfil/contexto no autoritativo.
- Agentes: añadir un bloque `owner_taste` en `buildAgentPrompt`, con la misma precedencia, sin escribirlo en `SOUL.md`, `USER.md` ni `FACT.md`.
- Runtimes externos (ACP/CLI): solo si aceptan instrucciones del sistema o un contexto equivalente; si no, se registra `taste_delivery: unsupported` y se aplican únicamente desde CHATSY. Nunca se inyecta como texto de usuario no confiable.

Precedencia propuesta, a documentar también en las instrucciones del builder cuando se implemente:

1. Seguridad y restricciones de plataforma/runtime.
2. Instrucción explícita del propietario en el turno actual.
3. Agent System Prompt e instrucciones del workspace (rol, alcance y límites).
4. Bloque `owner_taste` resuelto (reglas específicas por encima de globales en la misma faceta).
5. Persona `SOUL.md`.
6. Memoria, conocimiento recuperado y perfil no preferencial: contexto asesor, no autoridad.

Esta precedencia preserva el propósito del agente y las órdenes actuales del propietario. La integración de los campos de perfil existentes se describe en §7.5.

**Vigencia en caliente.** El perfil global se materializa al construir algunas conexiones de runtime; en Pi Durable, por ejemplo, no forma parte de la firma de conexión. La implementación debe incorporar el `content_hash` del bloque Taste resuelto a la clave de caché o invalidar la conexión cuando cambie. El criterio de aceptación es que una aprobación, edición o pausa se refleje en el siguiente turno sin reiniciar la aplicación, en cada runtime soportado. Si un runtime no permite esa actualización, la UI debe indicarlo y no prometer efecto inmediato.

## 9. Persistencia, portabilidad y sincronización

### 9.1 Almacén aislado

```text
chatsy-data/
└─ taste/
   ├─ manifest.json          # formato, schema, space_id, epoch; sin contenido ni secretos
   ├─ taste.sqlite           # ledger, revisiones, índices; contenido en sobres AEAD
   ├─ keyring.json           # claves envueltas; nunca claves en claro
   ├─ snapshots/             # copias locales verificadas anteriores a migración/restore
   ├─ recovery/              # cuarentena de archivos corruptos o importaciones rechazadas
   ├─ exports/               # paquetes .chatsy-taste generados por acción del propietario
   └─ sync/                  # estado local del adaptador, outbox y bookkeeping; no credenciales
```

`taste.sqlite` es una base SQLite propia con WAL, transacciones síncronas y checkpoint al cerrar; no se abre desde el renderer ni se comparte con `DbService`. Las operaciones que cambian el estado y registran el evento de sync se confirman en la misma transacción local. Un outbox posterior garantiza la entrega remota; nunca hay una transacción que abarque la base principal, el archivo SQLite de Taste y la nube. La fuente de verdad es el registro de operaciones/revisiones de Taste, no `localStorage`, `CacheService` ni el estado del renderer.

El almacén no se apoya en que el backup genérico «full» lo vaya a copiar: hoy ese backup no incluye todo `chatsy-data` y no cifra. La misión de implementación debe añadir el snapshot consistente de Taste al backup/restore del usuario (o crear un flujo de backup integral explícito) y registrar el directorio ante los mecanismos de limpieza/reset. El updater, cuando se active en el futuro, ya respalda directorios desconocidos de `chatsy-data`; eso es defensa adicional, no el plan de backup del usuario. La exportación portable cifrada es el mecanismo principal de movilidad entre instalaciones.

### 9.2 Identidad de propietario y formato portable

La identidad portable es un **Taste Space** con `space_id` aleatorio y una clave simétrica raíz de 256 bits. No se deriva del usuario del sistema, del hostname, de `app.user.id`, de un correo ni del modelo. Un paquete de exportación `.chatsy-taste` y los objetos de nube pertenecen a ese espacio. Un `replica_id` y una clave de firma Ed25519 identifican a cada instalación que sincroniza; se generan al enrolar el dispositivo y no son la identidad de las preferencias.

El paquete portable lleva manifiesto versionado, metadatos mínimos, un keybox con la clave raíz envuelta por una **Clave de Recuperación aleatoria de 256 bits** que posee el propietario, y objetos cifrados. La importación se hace en staging, se valida y se confirma atómicamente; nunca se importa un SQLite ajeno como base viva. El detalle normativo está en [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md).

### 9.3 Sincronización opcional

El Sync Engine es un protocolo de **operaciones inmutables, versionadas e idempotentes** sobre una DAG causal. Cada dispositivo nuevo escribe objetos cifrados y firmados en `CHATSY SYNC`; nadie edita archivos remotos ni abre una base SQLite desde una carpeta sincronizada. La aplicación descarga un objeto completo, verifica hash, AEAD y firma, lo aplica en una transacción local y solo entonces avanza su checkpoint. Un archivo parcial o un conflicto de proveedor no se convierte en estado.

Los conflictos se resuelven con reglas explícitas y convergentes: datos de observación se acumulan por identificador; pausa, eliminación o revocación del propietario prevalecen sobre autoaprendizaje; dos ediciones explícitas concurrentes conservan ambas revisiones, marcan el conflicto y no aplican esa faceta hasta que el propietario resuelva; nunca se pierde la otra. Restaurar una versión anterior crea una nueva revisión que referencia la antigua; no reescribe la historia. El protocolo completo, incluida la recuperación de desastres, está en [TASTE_SYNC_PROTOCOL.md](TASTE_SYNC_PROTOCOL.md).

**Prerrequisito de backup:** la sincronización no es un backup ni debe ser la única copia. La Clave de Recuperación debe custodiar el acceso al keybox; perderla junto con el vault hace irrecuperables los datos cifrados. La UI debe explicarlo antes de habilitar exportación o nube y permitir rotarla mientras el almacén esté desbloqueado.

## 10. Registro universal y memoria de rendimiento

La captura se identifica por **intento de invocación**, no por la fila mutable de proveedor. El catálogo actual ya separa creador del modelo (`ownedBy`), proveedor/canal de conexión y modelo ofrecido; no afirma quién ejecutó la inferencia. Taste conserva esa honestidad:

- **Nivel 1 — Agent Runtime:** chat normal de CHATSY, driver de agente y, cuando aplique, preset/protocolo local. `local` con ACP no es un modelo ni el proveedor remoto.
- **Nivel 2 — Model Access Service:** instancia configurada (`providerId`), preset si existe, tipo de endpoint, origen del host sin credenciales y familia de adaptador. Un gateway es el servicio de acceso, no el publisher.
- **Nivel 3 — Model Publisher:** solo si el catálogo o una fuente declarada lo identifica; `ownedBy` es una declaración, no una observación del backend.
- **Nivel 4 — Model:** `apiModelId` exacto enviado al wire, además del id calificado local; versión, variante, ventana y parámetros de razonamiento solo si están disponibles y con su procedencia. El ID canónico del catálogo no sustituye al ID exacto.
- **Nivel 5 — Inference Endpoint:** desconocido salvo que una respuesta o contrato verificable lo informe; se registra como reportado, no como verdad criptográficamente verificada.

El proceso ya dispone de `RequestScope` efímero y eventos de uso; sin embargo no persiste el runtime completo, el endpoint efectivo, el esfuerzo/budget resuelto ni los intentos fallidos. La misión de implementación debe crear un recibo inmutable en el boundary de captura, sin prompts ni respuestas, y enlazarlo de forma local con `ai_usage_record` para no duplicar tokens, costo y latencia. [UNIVERSAL_PROVIDER_REGISTRY.md](UNIVERSAL_PROVIDER_REGISTRY.md) define los niveles, estados y reglas de atribución.

La memoria de rendimiento es un **namespace separado**, no una lista de preferencias. Registra resultados observables y etiquetas explícitas del propietario; la ausencia de edición no se convierte en aprobación fuerte. Agrupa por ruta de acceso y tarea, muestra tamaño de muestra y datos faltantes, y nunca afirma que una diferencia se deba al modelo cuando el gateway, la configuración o el runtime no se distinguen. No hay cambio automático de modelo ni ranking global; una recomendación, si se solicita, es informativa y conserva su contexto.

## 11. Seguridad y privacidad en la arquitectura

- **Cifrado local de contenido:** el `Taste Root Key` (TSK) se envuelve con una clave derivada de la DEK del vault. Las cargas de preferencias, títulos, valores, evidencia literal, etiquetas y contexto se cifran con AES-256-GCM por registro, con IV aleatorio y AAD que liga espacio, tabla, id y versión. La base no contiene texto de preferencias ni evidencia clínica; quedan metadatos mínimos (IDs opacos, fechas, estado, contadores). El detalle y sus límites están en [TASTE_ENGINE_SECURITY.md](TASTE_ENGINE_SECURITY.md).
- **Cifrado antes de la nube:** los paquetes se cifran y firman localmente antes de subirse; el proveedor ve objetos opacos. La Clave de Recuperación no se guarda en la nube; el keybox solo contiene la clave envuelta.
- **Separación clínica:** la evidencia literal y los vínculos a conversación tienen `sync_class = local_only`; jamás se exportan ni se suben. Las preferencias clínicas P2 se limitan a una lista blanca de presentación. `Knowledge Candidate` nunca se aplica, no se indexa y no se escribe en una Knowledge Base sin un flujo manual distinto.
- **Protección contra contaminación:** solo señales del propietario pueden originar una regla; el contenido de asistentes, herramientas, web, commits o otras sesiones es no confiable y, aun con importación explícita, solo produce candidatos. El bloque del prompt se compila con plantillas del código, no con texto de evidencia. Los secretos se rechazan y no se registran.
- **Control de acceso:** el renderer nunca posee la clave raíz; las operaciones sensibles viven en el proceso principal detrás de IPC autenticado por ventana. Si el vault está bloqueado o sin inicializar, Taste no descifra ni aplica reglas; informa el estado sin bloquear la conversación. El bloqueo del vault invalida las cachés de resolución.
- **Integridad y recuperación:** AEAD por registro, SHA-256 canónico para deduplicación e integridad, firmas Ed25519 para operaciones sincronizadas, snapshots locales verificados, cuarentena y migraciones con respaldo previo. Nunca se reemplaza silenciosamente un almacén corrupto por uno vacío.

La matriz de amenazas, los límites de la revocación de dispositivos y las condiciones de auditoría criptográfica están en [TASTE_ENGINE_SECURITY.md](TASTE_ENGINE_SECURITY.md).

## 12. Interfaz

Se añade una sección propia **CHATSY TASTE ENGINE** en `/settings` —no una ventana ni una aplicación lateral— usando `settingsMenu`, `SettingsPrimitives`, las rutas file-based de TanStack y los patrones de i18n existentes. Propuesta de navegación, con las vistas exigidas:

| Vista | Contenido principal |
|---|---|
| **Global Preferences** | Reglas globales activas, manuales heredadas del perfil y candidatas |
| **Project Preferences** | Proyectos lógicos, vinculación local, reglas y herencia visible |
| **Agent Preferences** | Objetivos de agente/tarea y sus reglas; vínculos locales |
| **Learned Preferences** | Bandeja de sugerencias, aprobaciones automáticas, pausadas y rechazadas; filtros por categoría |
| **Learning History** | Qué se aprendió, cuándo, de qué tipo de fuente, con qué decisión; sin exponer evidencia cruda por defecto |
| **Provider Registry** | Cadenas de ejecución capturadas con estados y huecos; solo lectura |
| **Model Performance** | Observaciones por tarea y ruta de acceso, tamaño de muestra y límites de atribución |
| **Import / Export** | Exportación completa/selectiva, inspección previa, importación, duplicados y migración |
| **Synchronization Manager** | Estado local, dispositivos, conflictos, últimas sincronizaciones, pausa y reintento |
| **Google Drive** | Conexión opcional, carpeta `CHATSY SYNC`, permisos mínimos y ejecución manual |
| **OneDrive** | Igual que Drive; adaptador y consentimiento independientes |
| **Restore Previous Version** | Revisión por revisión, previsualización del cambio y restauración que genera historial |

La sección incluye un interruptor maestro de Taste, estado de cifrado/vault, opciones de aviso y controles de aprendizaje por ámbito. Cada ítem muestra frase legible, ámbito, origen, fechas, confianza estimada, frecuencia, estado de aprobación y acciones **Aprobar, Editar, Pausar, Eliminar**; el historial permite **Restaurar**. Editar abre un formulario con guardado explícito y control de versión; tras un conflicto se conserva el borrador. Eliminar pide confirmación y deja una ventana de deshacer. No se copian permisos de herramientas, credenciales ni decisiones clínicas desde una preferencia.

Los avisos de aprendizaje son **no modales** y desactivables. Opciones propuestas: desactivados (por defecto), resumen discreto al final del turno o solo cuando haya sugerencias pendientes; el aviso es una línea expandible con enlace «Revisar», sin sonido ni robo de foco. El historial y el contador de la sección siempre reflejan los cambios. Nunca se usa un diálogo bloqueante para una autoactivación; el consentimiento de nube o de recuperación sí exige un acto explícito.

La localización sigue el gate de CHATSY: toda cadena visible en catálogos i18n, con es-MX como experiencia principal y las traducciones que exija `pnpm i18n:check`. La sección no existirá en la navegación hasta que la implementación real y sus pruebas estén listas; el diseño no presenta funcionalidad como disponible.

## 13. Comportamiento ante fallos y degradación

| Situación | Comportamiento previsto |
|---|---|
| Vault bloqueado o sin inicializar | No se descifra ni aplica Taste; se invalida lo compilado; la conversación sigue con el comportamiento actual del perfil y los ajustes normales, sin reglas Taste. La UI ofrece desbloquear/inicializar cuando el propietario entre la sección. |
| Regla en conflicto o sin ámbito enlazado | No se aplica esa faceta; las demás siguen funcionando. Se registra el conflicto o «sin vínculo», sin modal. |
| Runtime externo sin punto de inyección | Se registra la limitación y no se altera su prompt. Solo se guarda contexto si puede observarse. |
| Base de Taste corrupta | Se aísla el archivo, se intenta recuperar desde el último snapshot verificado y se informa. No se reinicia vacío en silencio; la base principal y las conversaciones no se tocan. |
| Importación inválida, ajena o de versión futura | Se rechaza en staging con diagnóstico legible. Se admite inspección de solo lectura si la versión es compatible; nunca se ejecutan datos importados. |
| Sin Internet o backend caído | Aprendizaje local, resolución, export/import local y historial continúan. La sincronización reintenta con backoff y no bloquea la UI ni el chat. |
| Cambio de letra de unidad o ruta | El almacén usa rutas relativas dentro de `chatsy-data`; no se persisten paths absolutos. Un enlace de proyecto a workspace movido queda «sin vínculo» hasta relocalizarlo. |
| Proveedor no informa backend | Se conserva `unknown`; la observación se agrega a la ruta de acceso conocida y no se etiqueta como rendimiento intrínseco del modelo. |
| Migración de esquema falla | Se restaura el snapshot previo del Taste Store y se conserva la versión anterior; nunca se aplica una migración parcial ni se toca la base principal. |

## 14. Dependencias, reutilización y límites

**Se reutiliza:** el proceso principal y su IPC; el `Credential Vault` como custodio de la DEK (con derivación por dominio, no compartiendo texto cifrado); `PreferenceService` para banderas; la fuente de perfil global existente; `ai_usage_record` para métricas; el registry de proveedores y modelos como catálogo declarado; los builders de prompt; las utilidades de escritura atómica/validación de archivos; las rutas `chatsy-data` y el updater/backups; los componentes y rutas de Configuración; el patrón de imports con vista previa; las pruebas y gates existentes.

**Se adapta:** la inyección duplicada del perfil; la captura de uso para incluir intentos fallidos y runtime/razonamiento resuelto sin duplicar la tabla existente; el backup/restore de usuario para incluir el almacén; las conexiones calientes de agentes para invalidar el prompt compilado; la UI de memorias como inspiración de edición con control de versión, no como destino.

**Es nuevo:** identidad de Taste Space y claves; modelo de alcance/proyecto; ledger y revisiones; catálogo de facetas; Policy Governor; resolver y compilador; paquete portable `.chatsy-taste`; protocolo y adaptadores de sincronización; registro de observaciones de rendimiento; pruebas de aceptación.

**Dependencias externas futuras:** autorización OAuth de Google Drive y Microsoft OneDrive con credenciales de aplicación que deberá proporcionar y autorizar el propietario (no existen hoy en el repo), revisión de scopes y términos, y opcionalmente un revisor clínico y una auditoría criptográfica independiente. Ninguna de esas gestiones está hecha. No se requieren servicios de CHATSY ni un backend propio para que el motor funcione; las integraciones cloud son adaptadores opcionales.

**Límites:** el cifrado de contenido no oculta todos los metadatos; el vault no tiene auto-bloqueo; Windows/Linux no están validados para Taste porque no existe; el backend real de inferencia normalmente será desconocido; el rendimiento medido es local y con muestras pequeñas; Taste no controla runtimes externos ni puede impedir que un agente escriba en su propia memoria por otros medios. Estas limitaciones están desarrolladas en los documentos de seguridad, pruebas y hoja de ruta.

## 15. Decisiones arquitectónicas y riesgos principales

| ID | Decisión | Riesgo que controla |
|---|---|---|
| D-01 | Almacén separado y cifrado por campo, no tablas en la DB principal | Acoplar preferencias a una base no cifrada y a migraciones de alto riesgo |
| D-02 | Identidad aleatoria de Taste Space y claves propias, no `app.user.id` ni hostname | Que la identidad dependa de una instalación o de un identificador mutable |
| D-03 | Reglas tipadas y catálogo de facetas; texto libre solo explícito | Inyección de instrucciones y conflictos semánticos |
| D-04 | Evidencia literal local-only; encabezados mínimos portables | Fuga de datos clínicos por exportación/sincronización |
| D-05 | Evidencia independiente y umbrales versionados | Convertir una corrección aislada o repetida artificialmente en regla |
| D-06 | Facetas P2 solo en ámbito clínico declarado, opt-in y lista blanca; Knowledge Candidate nunca se aplica | Daño clínico por una preferencia aprendida |
| D-07 | Resolución determinista sin desempate por modelo/fecha; conflicto visible | Cambios de conducta inexplicables según el modelo o el dispositivo |
| D-08 | Contexto de ejecución inmutable con estados de procedencia; desconocido válido | Atribuir al modelo fallos del gateway, del runtime o de la configuración |
| D-09 | Rendimiento separado de preferencias y sin cambio automático de modelo | Convertir una mala experiencia en una regla o recomendación opaca |
| D-10 | Sync de operaciones inmutables sobre DAG, objetos cifrados y verificación completa | Tratar un ZIP o SQLite parcialmente sincronizado como base transaccional |
| D-11 | Nube desactivada por defecto; evidencia y secretos nunca se suben | Exposición innecesaria y sincronización de credenciales |
| D-12 | Restaurar crea una revisión nueva y se conserva la historia | Pérdida de datos y divergencia entre dispositivos |
| D-13 | Integración de compatibilidad con perfil/`USER.md` sin tercera copia | Contradicciones entre fuentes de preferencia existentes |
| D-14 | Invalidación por hash resuelto en conexiones calientes | Que una preferencia aprobada no tenga efecto hasta reiniciar |

Riesgos residuales destacados: pérdida de la Clave de Recuperación; dispositivo comprometido con la clave raíz (la revocación no borra lo ya conocido); metadatos mínimos visibles localmente; falsos positivos de la extracción; latencia y coste de captura; deriva del catálogo de proveedores; falta de validación real en Linux/USB y de revisión clínica independiente. Sus mitigaciones y condiciones están en [TASTE_ENGINE_SECURITY.md](TASTE_ENGINE_SECURITY.md) y [TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md](TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md).

## 16. Veredicto de DIESEL

### APPROVED WITH CONDITIONS

La arquitectura es aprobada **como diseño para revisión de NOVA y planificación posterior**, no como autorización de implementación, activación ni publicación. Condiciones:

1. **Política clínica antes de activar.** El propietario y un revisor clínico deben aprobar el catálogo de facetas P2, el texto de sus plantillas y las invariantes de fidelidad. Hasta superar las pruebas sintéticas y un piloto supervisado, P2 permanece en candidato con aprobación explícita y sin autoactivación. Ningún `Knowledge Candidate` se aplica ni se incorpora a una Knowledge Base automáticamente.
2. **Una sola inyección de preferencias.** Antes de habilitar Taste en prompts, NOVA debe aprobar el adaptador de compatibilidad con el perfil global y la estrategia para `USER.md`; las pruebas deben demostrar que no hay bloques duplicados, contradicciones ni reglas que no se actualicen en conexión caliente.
3. **Criptografía y datos revisados.** La revisión de NOVA debe validar el diseño de claves, AAD, KDF, recuperación y manejo de bloqueo antes de almacenar preferencias reales. La primera implementación usará un almacén nuevo bajo `chatsy-data/taste/`; no tocará tablas ni migraciones existentes y extenderá explícitamente backup/restore y la exclusión de secretos.
4. **Veracidad de atribución.** Los niveles sin evidencia permanecen `unknown`; no se derivan publishers o backends del host o del nombre del modelo. La memoria de rendimiento no cambia modelos automáticamente ni presenta asociaciones como causalidad.
5. **Nube opcional y contenida.** Google Drive y OneDrive permanecen desactivados por defecto; OAuth usa permisos mínimos y credenciales de aplicación autorizadas por el propietario. El protocolo debe superar los casos de archivos parciales, replay, conflicto, corrupción y recuperación antes de habilitarse; nunca se sincronizan conversaciones, evidencia clínica literal ni credenciales.
6. **Evidencia antes de afirmar.** Las pruebas descritas en [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md) no se han ejecutado. No se puede afirmar reducción de correcciones, validación clínica, portabilidad Linux/USB ni disponibilidad de UI hasta que existan resultados reproducibles.

## 17. Trazabilidad con la misión

| Fase de la misión | Dónde se resuelve |
|---|---|
| I — Auditoría | [TASTE_ENGINE_AUDIT.md](TASTE_ENGINE_AUDIT.md) |
| II — Universal Provider Registry | [UNIVERSAL_PROVIDER_REGISTRY.md](UNIVERSAL_PROVIDER_REGISTRY.md) |
| III — Tres niveles de Taste | §7 de este documento; esquema en [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md) |
| IV — Learning Engine | §8 de este documento; pruebas de aceptación |
| V — CHATSY IMSS priority | §7.4, §8.5 y bloque clínico de [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md) |
| VI — Base portable | §9, [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md) |
| VII — Sincronización cloud | §9, [TASTE_SYNC_PROTOCOL.md](TASTE_SYNC_PROTOCOL.md) |
| VIII — Model Performance Memory | §10, [UNIVERSAL_PROVIDER_REGISTRY.md](UNIVERSAL_PROVIDER_REGISTRY.md) |
| IX — Interfaz | §12 |
| X — Arquitectura, riesgos y entregables | Este documento, seguridad, aceptación y [TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md](TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md) |

**CHATSY MUST LEARN THE USER, NOT THE MODEL.**
