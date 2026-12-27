# CS-SDK-001 — Recomendación y estimación

**Fecha:** 2026-12-27 · **Agente:** DIESEL<br>
**Decisión propuesta a COMMAND:** **no crear un SDK general de CHATSY ahora; mantener A en producción y autorizar, si se prioriza, un piloto B de transporte acotado al evento nativo de Claude.**<br>
**Estado de esta misión:** evaluación terminada; ninguna recomendación se ejecutó sobre producción.

## 1. Recomendación ejecutiva

1. **Rechazar D y E** (SDK independiente sobre librerías de proveedores / SDK totalmente propio) como programa general. No hay justificación económica ni funcional: el stack actual ya ofrece streaming, herramientas, razonamiento, multimodalidad, imagen, retries y amplia cobertura; desplegar un reemplazo exigiría igualar decenas de miles de líneas y todos los quirks de proveedores. El valor propio de CHATSY está en catálogo, políticas, contexto y experiencia, no en reescribir el transporte HTTP de cada proveedor.
2. **No promover C** (fork derivado con sincronización selectiva) ahora. Un fork del Claude SDK propietario o de los paquetes AI SDK añade versionado, releases, rebases y responsabilidad de seguridad. La única ventaja sería controlar mejor cambios internos; no se demostró que el coste de parches actual sea mayor. Debe quedar como contingencia si upstream rechaza de forma repetida correcciones necesarias.
3. **Mantener A** para el stack AI SDK v6/Pi: 18 parches núcleo son herencia de CherryHQ y upstream los mantiene; 11 de ellos son D y no se eliminan con un wrapper. Crear un SDK paralelo duplicaría el mantenimiento en vez de reducirlo.
4. **Aprobar un piloto B-SDK-01, pequeño y reversible, sólo para Claude Agent SDK:** mover el único parche `sdk_host_only` a un adaptador de transporte `stdout` de CHATSY usando el punto público `spawnClaudeCodeProcess`, dejando el paquete npm sin editar. El POC demuestra el principio y el punto de integración existe; antes de retirar el parche hará falta un piloto con CLI real y todas las rutas de spawn. Si el piloto no demuestra paridad o gobernanza no acepta el campo de cable no documentado, **mantener el parche actual de una línea**.
5. **Separar U06-01 del bump `.355`.** El clasificador Auto Mode local puede adaptarse sobre `.350` con pruebas focalizadas; actualizar a `.355` es un cambio de dependencia separado, útil por sus propios fixes, no un requisito de API de U06-01. No hacer ninguno de los dos dentro de esta evaluación.
6. **Para el futuro, contrato neutral sólo si hay consumidor real.** Si CLOUD o portabilidad futura necesitan un contrato común, extraer un esquema versionado y serializable como capa nueva que adapte el stack actual; no renombrar tipos AI SDK ni migrar a ciegas los consumidores. Sin backend CLOUD tocado y sin un nuevo paquete «CHATSY AI SDK» todavía.

## 2. ¿Reduce realmente el trabajo recurrente?

**Un SDK general propio hoy: no.** El trabajo recurrente principal son cambios de protocolos de proveedores, razonamiento firmado/cifrado, parsers de tool-calls, medios, estados de contexto y fixes de runtime. Los parches D contienen precisamente esa lógica; para reemplazarlos sin parches habría que reproducirla y poseerla. Además, el mantenimiento actual está subvencionado por CherryHQ: el rango `v2.2.10→v2.2.12` mantiene 24 archivos de parche relevantes de IA —incluido el mismo cambio de Claude en `.355`— y una capa nueva de CHATSY no heredaría ese mantenimiento.

**El piloto de transporte Claude: sí elimina un tipo concreto de trabajo, con matiz.** Quita un archivo de parche, la entrada `patchedDependencies`, el hash de lockfile y la edición de un bundle minificado en cada bump. No reduce a cero la validación: seguimos dependiendo de `sdk_host_only`, un campo de cable no documentado; cada SDK/CLI nuevo exige revalidarlo. El ahorro es de fricción/limpieza y propiedad del código, no de varias semanas al año. Si Anthropic añade un opt-in público, el shim se elimina y el ahorro pasa a ser real y estable.

**B general como contrato de portabilidad/CLOUD:** puede aportar valor si aparece un consumidor real (Android/web, gateway CLOUD, aislamiento de tipos). No ahorra los parches internos; agrega adaptadores y pruebas propias. Sólo debe financiarse por ese valor de producto, no con la promesa de “menos parches”.

## 3. Estimas de esfuerzo

Son estimaciones de planificación estática con **confianza baja–media**, no medidas de equipo. Incluyen análisis, implementación y pruebas focalizadas; no incluyen certificación de release, auditoría legal, laboratorio físico ni trabajo de otras unidades.

| Opción / entrega | Esfuerzo inicial | Mantenimiento futuro | Código o deuda que añade | ¿Reduce trabajo recurrente? |
|---|---:|---:|---|---|
| **A0 — seguir como ahora** | 0 nuevo | Asumido por upstream en gran parte; CHATSY dedica reconciliación selectiva y pruebas cuando actualiza. El bump Claude regenera un hunk; no hay datos históricos suficientes para tarifar horas por release. | Parches existentes: núcleo 788 KB de texto, 767 hunks; Claude sólo 53 caracteres semánticos. | Es la línea base; no se afirma que sea cero trabajo. |
| **B-SDK-01 — shim `stdout` Claude** | **4–7 d-ingeniero** para piloto completo en `.350` no parcheado, todas las rutas, fixtures, CLI real simulada localmente y fallback al parche. Añadir bump `.355` y sus dos ajustes nativos: otros **2–4 d**. | **0.5–2 d por actualización de Claude SDK/CLI** para correr contrato de wire y regresión de background; si cambia el campo, adaptar o volver al parche. Con opt-in upstream, mantenimiento del shim → 0. | ~100–250 líneas de producción/pruebas, sin dependencia nueva; un contrato con un campo privado. | **Sí para el archivo de parche/edición de bundle; no demuestra reducción sustancial de horas** hasta retirar también la dependencia del campo privado. |
| **B1 — contrato neutral + adaptador al stack actual, sin migrar consumidores** | **20–40 d** (≈4–8 semanas) para contenido/eventos/errores/uso versionados, puente bidireccional, pruebas de conformidad, sin filtrar tipos `ai` y con campo opaco de proveedor. | Cambios del contrato con semver; pruebas de conformidad cada bump de AI SDK; probablemente 1–4 d por release relevante que afecte el mapeo. | Miles de líneas y una suite nueva; el pipeline actual sigue. | **No** reduce los 11 parches D; habilita portabilidad/CLOUD. |
| **B2 — migrar un vertical real al contrato** | **20–60 d adicionales** para un slice Claude Messages o chat con streaming/tools/razonamiento/cancelación detrás de flag, paridad contra el camino actual y rollback. Cobertura multimodelo completa: meses. | Cada proveedor/feature nuevo necesita adaptador y conformidad; los parches internos que no se externalicen permanecen. | Adaptadores y coordinación de dos caminos durante la transición. | Sólo si elimina parches D concreta y medidamente; hoy no está probado. |
| **C — fork derivado con sync selectivo** | **4–8 semanas** para un fork mínimo operativo y proceso de release; un fork completo AI SDK es bastante mayor. | Rebase/conflictos, build, firma/distribución y seguimiento de seguridad propio por cada upstream; semanas de esfuerzo recurrente. | Copia completa del upstream bifurcado y divergencia. | No por sí solo; podría si upstream rechazara fixes indispensables. |
| **D — SDK independiente sobre librerías de proveedores** | **6–12+ meses** para paridad seria multiproveedor; primer slice Claude-only posible en semanas, pero no es un SDK general. | Propio parser/loop/replay/contexto/medios y compatibilidad con cada librería/proveedor continuamente. | Gran base nueva y matriz de pruebas. | **No**; traslada y multiplica el trabajo. |
| **E — SDK totalmente propio** | **Años-persona** para la cobertura actual; no hay caso de negocio identificado. | Permanente para cada protocolo, herramienta, quirk y cambio de proveedor. | Casi todo el stack de inferencia y agentes. | **No**; máximo coste recurrente. |

## 4. Diseño mínimo recomendado para el piloto B-SDK-01

**No implementar ahora.** Si COMMAND lo autoriza, sería una unidad independiente sobre rama aislada:

1. Trabajar con el SDK **oficial no parcheado** 0.3.350 primero y confirmar sus hashes. No empezar retirando `patchedDependencies` en producción.
2. Insertar un normalizador JSONL en el punto común de `ClaudeCodeProcessManager.spawn`/`SpawnedProcess.stdout` antes de entregar el stream al SDK. Para frames `type=system`, `subtype=session_state_changed`, `sdk_host_only:true`, quitar la marca (o usar side-channel propio) y reenviar el resto sin cambios. Cubrir frío `query()`, warm `startup()`, `LocalClaudeConnection`, probes y fallback de `ClaudeOwner`; un solo camino sin cobertura invalida la retirada del parche.
3. Probar con el CLI real apropiado y un endpoint local guionado que genere trabajo de fondo: sin shim, el iterador público no ve el idle y `backgroundWorkActive`/`settled()` no libera; con shim, llega exactamente una vez, se vacían resultados pendientes, `drainChildWrites()` termina, `isIdleForStop()` es true, y el resto de eventos/resultados queda igual. No registrar frames crudos.
4. Cubrir chunks partidos, varios frames por chunk, línea malformada, backpressure, cierre/abort del proceso, ausencia de doble reenvío si upstream ya lo reenvía, y compatibilidad de las features de `ClaudeOwner`/archive/fork. Añadir un test de contrato que falle ruidosamente si el campo desaparece.
5. Medir el resultado: si no se puede demostrar paridad, no reducir el bundle ni hacer el field portable con una prueba estable, **no migrar**. Si funciona, retirar el parche sólo para Claude; no usar este éxito como argumento para un SDK general ni para tocar los parches D del stack AI SDK.
6. En paralelo o después, abrir una propuesta upstream para una opción pública (`includeHostOnlyEvents`, callback de estado o `waitForIdle`). Cuando exista, borrar el shim; es la solución de mantenimiento mínimo.

## 5. Orden propuesto de trabajo (fuera de esta misión)

1. **Ahora:** congelar decisión en A; ninguna dependencia de producción cambia. Documentar U06-01 como adaptación independiente de gateway/retry. No crear paquete SDK.
2. **Si hay prioridad:** B-SDK-01 (4–7 d) como experimento medible; decide con evidencia si se elimina el parche Claude. No mezcla U06-01.
3. **Después, si se decide:** actualizar Claude a `.355` como unidad convencional de dependencia con sus pruebas nativas; aplicar U06-01 en el baseline que corresponda, validando `CLAUDE_CODE_AUTO_MODE_SERVER` y fail-closed sin el shim como excusa.
4. **Sólo con consumidor real:** diseñar el contrato neutral de contenido/eventos/errores con puente al stack actual. Primero un vertical Claude Messages, no migración masiva. Si no reduce parches o no destraba una plataforma/CLOUD, no continuar.
5. **C, D, E:** no iniciar. Reevaluar únicamente si aparecen múltiples fixes internos que upstream rechace de forma persistente o si Vercel AI SDK deja de ser viable por una razón objetiva (licencia/plataforma/seguridad), con una decisión separada de COMMAND.

## 6. Límites de la recomendación

La viabilidad de B está demostrada sólo por un POC de contrato con mocks y un modelo del filtro de Claude; no prueba integración real con el CLI propietario. A y el parche actual están en producción y deben conservarse hasta que un piloto real pruebe lo contrario. No se emitió dictamen legal sobre el SDK propietario ni se modificó CLOUD, MAIN, integración, P03, MAGNA o v0.4.1. El contenido y evidencia están en los otros tres informes y `CS-SDK-001_POC/`.
