# CS-FINAL-001 — Análisis de causa raíz

**Agente:** NOVA  
**Baseline:** `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`  
**Rama:** `fix/cs-final-001-owner-findings`  
**Fecha:** 2026-12-28

## 1. Resumen de causas raíz

| Hallazgo | Causa raíz confirmada | Naturaleza | Estado |
| --- | --- | --- | --- |
| CS-OWNER-007 | Avisos renderizados en estados locales dentro del panel con scroll en vez del `ToastViewport` global | Defecto de UI/UX | Corregido y verificado |
| CS-OWNER-008 | OpenDesign quedó fuera del catálogo/iconos/seeder actuales aunque existía implementación histórica validada | Regresión de integración de catálogo | Corregido y verificado |
| CS-OWNER-009 | Parser de una sola intención + replay de herramienta no idempotente ante metadatos omitidos + prompt no autoritativo | Defecto funcional compuesto | Corregido; pendiente modelo real |
| CS-OWNER-010 | Render directo de `record.status` sin capa i18n | Defecto de UI/i18n | Corregido y verificado |
| CS-OWNER-011 | Clave de estado vacío genérica compartida entre secciones | Defecto de UI/copy | Corregido y verificado |
| CS-OWNER-012 | Render directo de claves/facetas internas sin etiqueta amigable | Defecto de UI/UX | Corregido y verificado |
| CS-OWNER-013 | Bloqueo de candidatas por tombstone de slot (`kind+key+scope`) además de fingerprint | **Comportamiento deliberado de privacidad** | Documentado; pendiente decisión OWNER |
| CS-OWNER-014 | Casilla de consentimiento opcional con texto que parecía requisito obligatorio | Defecto de claridad/UI legal | Corregido y verificado |

---

## 2. CS-OWNER-009 (P1) — cronología reproducible y doble causa

### 2.1 Evidencia del OWNER LIVE TRIAL

1. Mensaje: `Recuerda que mi proyecto de pruebas se llama NEBULA-83 y que prefiero las respuestas en español.`
2. El modelo confirmó la preferencia de idioma, pero dijo que no pudo guardar el proyecto.
3. Peticiones individuales posteriores para guardar `NEBULA-83` produjeron repetidamente `TASTE_MUTATION_NOT_AUTHORIZED` desde el modelo.
4. La UI de TASTE mostró después `project.de_pruebas_se_llama_nebula_83` (`project_context`, global, `active`) con el texto «mi proyecto de pruebas se llama NEBULA-83».
5. Una conversación nueva recuperó correctamente `NEBULA-83`.
6. En `Olvida eso`, el modelo pidió una aclaración, no modificó memorias, pero respondió «Elige una opción» sin listar opciones y usó «borrar» sin distinguir revocación de eliminación permanente.

### 2.2 Código previo y causa exacta

#### A. Una sola intención por mensaje

`src/main/features/taste/memory/tasteMemoryIntent.ts` exponía `parseTasteMemoryIntent(text)`, que:

- detectaba un único verbo (`remember`, `correct`, `forget`, `recall`);
- limpiaba el predicado completo;
- llamaba `parseTarget(content)` una vez.

En el mensaje del propietario, `stripCommandPrefix` dejaba:

`mi proyecto de pruebas se llama NEBULA-83 y que prefiero las respuestas en español`

`parseTarget` evaluaba primero `extractPreferenceIntent`; la detección de idioma (`español` + `prefiero`) ganaba y devolvía una preferencia `language=es-MX`. El contexto del proyecto nunca llegaba a `memoryKindAndKey`, por lo que main solo guardaba la preferencia. El modelo describía con exactitud ese resultado parcial.

#### B. Replay de herramienta contradictorio aunque main ya hubiera guardado

En solicitudes individuales, `parseTarget` sí reconocía el proyecto como `project_context`, con:

- clave determinista: `project.de_pruebas_se_llama_nebula_83`;
- contenido exacto: `mi proyecto de pruebas se llama NEBULA-83`.

`executeTasteMemoryTurn` aplicaba la escritura en main y construía una autorización exacta. Después, el proveedor con tool calling podía invocar `taste_memory`. `TasteMemoryTool` validaba que **todos** los argumentos del modelo coincidieran literalmente con la autorización, incluidos `target`, `kind`, `key`, `text` y ámbito. Si el modelo omitía `target/kind/key` o infería una variante (por ejemplo, resumía el texto o cambiaba la clave), la herramienta devolvía `TASTE_MUTATION_NOT_AUTHORIZED`.

Como main ya había persistido la memoria antes de la llamada del modelo:

- el estado real (UI, nueva conversación) mostraba la memoria activa;
- el modelo recibía un rechazo y lo comunicaba al usuario;
- el resultado era una contradicción entre estado persistente y mensaje.

El prompt anterior indicaba que la memoria se había guardado, pero no prohibía explícitamente el replay redundante ni explicaba con fuerza que un fallo de la herramienta no debía contradecir un resultado `applied` de main.

#### C. Ambigüedad y modalidad poco explícitas

El prompt de `clarification_required` pedía pedir aclaración, pero no exigía enumerar las coincidencias ni distinguir verbalmente revocación reversible frente a eliminación permanente. El modelo podía responder «Elige una opción» sin presentar las opciones ya calculadas por la aplicación.

### 2.3 Diseño de corrección (conservando las protecciones A1)

1. **Multi-intención de remember (`parseTasteMemoryIntents`):**
   - Solo para mensajes con verbo `remember` explícito.
   - Divide por conjunciones (`y que`, `y`, `and that`, `and`) únicamente cuando **todos** los segmentos producen un destino válido; si algún segmento no es reconocible, cae al parseo único original para no perder texto.
   - Cada segmento conserva su propio contenido exacto, ámbito y autorización.

2. **Resultados estructurados por operación:**
   - `TasteMemoryTurnContext` añade `operationResults` y `authorizations` (arreglos alineados por índice), manteniendo `operationResult`/`authorization` para compatibilidad de un solo turno.
   - El resultado agregado usa `status: 'partial'` con `code: 'TASTE_PARTIAL_SUCCESS'` cuando mezcla éxitos y fallos.
   - El prompt recibe cada bloque individual y una instrucción explícita de éxito parcial para no omitir ni contradecir operaciones.

3. **Estado previamente aplicado (`alreadyApplied`):**
   - Antes de mutar, `runRemember`/`runCorrect` comprueban si ya existe el estado activo idéntico normalizado en el mismo slot/ámbito.
   - Si existe, no se crea revisión ni se duplica; el resultado es `applied` con `alreadyApplied: true` y el prompt lo marca `previously_applied: true`.
   - Se cumple «evitar ejecuciones redundantes innecesarias» y «distinguir previamente aplicadas».

4. **Herramienta multi-autorización con canonicalización segura:**
   - `TasteMemoryTool` recibe `authorizations`/`operationResults` y busca la autorización que corresponde a la acción solicitada.
   - `canonicalizeOmittedArguments` rellena **solo campos ausentes** desde la autorización exacta (por ejemplo `target/kind/key` omitidos en remember, o `memoryId` omitido en correct). Nunca sobrescribe un valor explícito, nunca rellena ámbito ausente y nunca acepta un destino/contenido distinto. Las pruebas A1 de argumentos incorrectos siguen devolviendo `TASTE_MUTATION_NOT_AUTHORIZED`.
   - Si el replay coincide, se ejecuta la verificación idempotente existente (`idempotent: true`).
   - Si no coincide pero main ya aplicó la operación autorizada, el mensaje de rechazo añade la nota autoritativa de que main ya persistió el resultado y la herramienta no aplicó cambios adicionales; el modelo no debe presentarlo como fallo de guardado.

5. **Prompt autoritativo y de clarificación:**
   - `applied`: indica que CHATSY ya aplicó y persistió el resultado antes del modelo, que es autoritativo, que no debe llamar `taste_memory` para repetirlo y que nunca debe reportar un error de autorización si main ya lo aplicó.
   - `alreadyApplied`: confirma estado existente sin duplicado.
   - `failed`: prohíbe reclamar éxito y pide explicar el código verificado; en lote parcial se indica reportar éxito y fallo por separado.
   - `clarification_required`: exige presentar **todas** las entradas de `possible_matches` como opciones numeradas y distinguir revocación reversible de eliminación permanente.

### 2.4 Verificación reproducible

- Unitaria determinista: `src/main/features/taste/__tests__/tasteMemoryFinal001.test.ts` cubre los 10 escenarios obligatorios; `tasteMemoryTool.test.ts` y `tastePromptContext.test.ts` cubren canonicalización, múltiples autorizaciones, éxito parcial y clarificación.
- Suite completa: TASTE 186/186 y Tool Gating 367/367.
- E2E empaquetado con proveedor local simulado con `function-call`: la frase exacta del propietario mostró 2 operaciones en el prompt, ambas persistidas; el modelo llamó la herramienta con campos omitidos y recibió `idempotent:true`; sin duplicados; ambigüedad y éxito parcial verificados.
- **Pendiente:** re-prueba con OpenRouter/DeepSeek real (OWNER LIVE TRIAL).

---

## 3. CS-OWNER-013 — tombstone por slot

### 3.1 Código relevante (sin cambios semánticos)

En `src/main/features/taste/memory/tasteMemoryEngine.ts`:

- `proposeCandidate` consulta `this.store.findTombstone(input.kind, input.key, input.scope)` y devuelve `{ ok: false, reason: 'forgotten' }` si encuentra tombstone por fingerprint normalizado **o** por `kind + key + scope`.
- `rememberMemory` explícito elimina tombstones del mismo slot (nueva autorización del usuario).
- La eliminación permanente crea tombstones por cada huella eliminada.

### 3.2 Secuencia del propietario explicada

1. Eliminación permanente de Saltillo (y revisión histórica Monterrey) creó tombstones del slot `personal_fact / residence / global`.
2. Al activar auto-learning, «Vivo en Guadalajara» cae en el mismo slot `residence/global` y `proposeCandidate` devuelve `forgotten`; no aparece candidata.
3. «Trabajo en Northwind» usa el slot `employer`, sin tombstone; se propone y confirma.
4. «Contoso» en `employer` se propone como segunda candidata; rechazada, crea su propio tombstone de employer.

### 3.3 Clasificación

**Comportamiento deliberado de privacidad, no defecto accidental.** El diseño evita que el aprendizaje automático reintroduzca información de una categoría eliminada sin una acción explícita del usuario, reduciendo riesgo de reidentificación. La protección contra reaparición de contenido eliminado, variaciones normalizadas e importaciones antiguas se mantiene intacta.

### 3.4 Pruebas añadidas

`tasteMemoryFinal001.test.ts`:

- bloqueo de dato idéntico eliminado;
- bloqueo de variación normalizada (`i live in monterrey!!!`);
- bloqueo de dato nuevo en el mismo slot/categoría (`I live in Guadalajara`) — política deliberada;
- permiso de candidata en otra categoría (`I work at Northwind`);
- bloqueo de importación de sobre previo a la eliminación (sin resucitar Saltillo/Monterrey);
- persistencia del tombstone tras reiniciar el servicio;
- solicitud explícita `remember` permitida y limpieza del tombstone del slot según la política existente.

### 3.5 Decisión solicitada

Si OWNER desea que auto-learning permita candidatas nuevas en la misma categoría tras una eliminación permanente (bloqueando solo contenido/fingerprint eliminado), se requiere decisión expresa y nueva misión: implica cambiar la política de privacidad y la semántica de `proposeCandidate`. NOVA no la modificó.

---

## 4. Resto de causas raíz

### CS-OWNER-007

- Antes: `notice`/`error` se renderizaban en `<p role="status">`/`<p role="alert">` al final del formulario con `overflow-y-auto`; con el panel desplazado el usuario no veía el resultado.
- Ahora: `toast.success/error/info` del servicio global; `ToastHost` monta `ToastViewport` fijo `top-5 left-1/2 z-[10000]` con `role="status"/"alert"`. El panel ya no tiene estados inline duplicados.
- Evidencia E2E: bounding box `x=484, y=20`, `topElementInsideToast=true`, `inPanel=false`, `inlineNotifications=0`; captura `03-vault-toast-initialized.png`.
- Nota técnica: Radix Dialog modal marca `aria-hidden` a sus hermanos, incluido `ToastHost`, mientras el diálogo está abierto. Es una limitación de accesibilidad (no visual) de la infraestructura global; no se modificó el diálogo para no ampliar alcance.

### CS-OWNER-008

- El historial (`e58c245e3f`) contenía `packages/provider-registry/src/providers/opendesign.ts`, iconos, preset y checks; la versión actual no los incluía.
- Se recuperaron los archivos validados, se añadió la exportación en el índice, se actualizaron las filas de catálogo con los hashes de versión correctos y se añadió deduplicación en `PresetProviderSeeder` para no duplicar si ya existe un proveedor custom OpenDesign por nombre o por `baseUrl` compatible.
- `providers.json` fue normalizado por el hook oficial oxfmt; el cambio semántico se limita a OpenDesign (y hashes de versión). `provider-models.json` añade el modelo `deepseek-v4-1-flash` → `deepseek-v4.1-flash-1214`.
- E2E: proveedor visible con icono oficial, endpoint `https://amr-link.open-design.ai/v1`, clave sintética guardada y persistida tras reinicio; OpenRouter y `ollama`/`lmstudio`/`local-embedding` siguen presentes.

### CS-OWNER-010 / 011 / 012

- `TastePreferencesPanel` renderizaba `record.status`, `record.key`/`preference.facet` y usaba `settings.taste.empty`/`memoryEmpty` compartidas.
- Se introdujeron funciones `friendlyMemoryKeyLabel`/`friendlyPreferenceFacetLabel`/`memoryStatusLabel`, claves i18n específicas y `<details>` con la clave técnica; los valores internos permanecen idénticos. El E2E/screenshot `09b-taste-panel-localized-scrolled.png` muestra «Proyecto de pruebas», «Idioma preferido», «Empresa», «global · Activa», «No hay candidatas de aprendizaje pendientes.» y claves técnicas colapsadas.

### CS-OWNER-014

- `OnboardingPage` trata la casilla como consentimiento opcional: `complete()` llama `persistPrivacyChoice`, que si no está marcada guarda `policyVersion=''` y `dataCollectionEnabled=false`, y devuelve `true`; los botones «Continuar sin configurar» no dependen de `privacyAccepted`.
- El texto anterior parecía exigir aceptación. Se añadió `optional_hint`, se ajustó la etiqueta accesible a «(opcional)» y el texto a «Acepto voluntariamente la…», preservando el enlace a la Política de privacidad.
- E2E real: casilla desmarcada, hint visible, botón habilitado, `policy_version=''` y `data_collection.enabled=false` antes y después de continuar.

---

## 5. Conclusión

- **Corregido y verificado:** 007, 008, 010, 011, 012, 014.
- **Corregido y verificado en determinista/simulado; pendiente modelo real:** 009.
- **Comportamiento deliberado; pendiente decisión OWNER:** 013.
- **No reproducido:** ninguno.
- **Bloqueado por dependencia externa:** la prueba real de OpenDesign y la confirmación de CS-OWNER-009 con modelo real quedan sujetas a credenciales/consumo que solo OWNER puede autorizar; no se consumieron créditos.
