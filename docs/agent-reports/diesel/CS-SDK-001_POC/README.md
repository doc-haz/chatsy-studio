# CS-SDK-001 — Prueba de concepto aislada de contrato y adaptadores

**Naturaleza:** spike arquitectónico, no SDK de producción ni cambio de CHATSY STUDIO.<br>
**Ubicación:** worktree de evaluación `C:\Azuara\Chatsy Studio-SDK-EVAL`; no toca `INTEGRATION`, `MAIN`, P03, MAGNA ni v0.4.1.<br>
**Dependencias:** sólo Node.js 26.15.1 incorporado (`node:test`, `node:assert`, `node:crypto`); no usa APIs comerciales ni paquetes npm.

## Qué demuestra

Un consumidor escrito exclusivamente contra un contrato normalizado de CHATSY puede permanecer sin cambios cuando se sustituye la implementación subyacente. El spike usa dos SDK simulados con vocabularios y formatos de cable distintos:

- **SDK A:** mensajes con bloques `content`, herramienta `input_schema`, opciones `thinking.budget_tokens`, eventos `reasoning_delta`, `text_delta`, `tool_arguments_delta`, `usage`, `end`; errores lanzados.
- **SDK B:** `input` con tipos `instructions/model/user/tool_response`, herramienta `parameters`, `reasoning.max_tokens`, eventos `thought`, `word`, `call_arguments`, `accounting`, `complete`; errores emitidos como evento `failure`.

El contrato propio normaliza `start`, `text-delta`, `reasoning-delta`, `tool-call`, `usage`, `finish` y `error`. Los adaptadores preparan mensajes de sistema/usuario/asistente/herramienta, imagen, razonamiento explícito, definiciones de herramientas y resultados de tool; también traducen fragmentos de argumentos a una llamada con argumentos JSON ya validados.

## Escenarios observados

| Escenario | Resultado real |
|---|---|
| Sustituir SDK A por SDK B sin cambiar `runConversation` | Ambos completaron en dos rondas: razonamiento de herramienta, `lookup({"query":"chatsy"})`, resultado `{"query":"chatsy","value":42}`, respuesta final `The answer is 42.`. El resumen normalizado fue idéntico; digest SHA-256 `d66ebc44ac1290fd8e113f55d6d64c7e7e65eef3cb1dcc003129140d116a2cd3`. |
| Preparación divergente del mismo request | Verificado para texto, imagen PNG simulada, system, herramienta, `reasoning.effort/budgetTokens`, historial assistant+tool-call y result de herramienta. Las dos representaciones de cable son distintas; el consumidor no cambia. |
| Cancelación durante texto | En ambos SDK, `AbortSignal` llegó al SDK bruto (`lastSignal.aborted=true`), el texto quedó en `partial`, no llegó el fragmento posterior `must-not-arrive` y el único terminal normalizado fue `finish: cancelled`. |
| Error 429 | SDK A lo lanzó y SDK B lo emitió; ambos resultaron `error.code=rate_limit`, `retryable=true`, `status=429`, sin lanzar el error bruto al consumidor. |
| Error 401 | Ambos resultaron `error.code=auth`, `retryable=false`, `status=401`. |
| Razonamiento | Permanece separado del texto (no se concatena ni se filtra como texto al consumidor); el presupuesto se mapea a cada formato de proveedor. |
| Frontera nativa Claude: `sdk_host_only` | El paquete publicado sin parche descarta el frame `session_state_changed: idle`; un `Transform` externo sobre stdout que quita `sdk_host_only` antes del parser hace que el idle llegue sin modificar el SDK. Se probó con fragmentos partidos dentro de líneas JSON. |

`poc.test.mjs`: **7/7 pruebas pasaron** en 642.88 ms (`test-output.tap`). `result.json` y `run-evidence.log` conservan la salida reproducible. Las pruebas usan sólo proveedores y procesos simulados; no prueban una integración real de CHATSY ni la calidad de un modelo.

## Frontera del parche nativo y límite de la evidencia

El paquete oficial 0.3.350 y 0.3.355 filtra internamente `sdk_host_only` antes de exponer el iterador público: un wrapper que sólo consuma `query()` no puede recuperar ese frame. Sin embargo, `spawnClaudeCodeProcess` es una opción pública y CHATSY ya controla el proceso y su `stdout`. El experimento muestra que un adaptador de transporte puede quitar la marca **antes** del parser sin editar el SDK; por eso el parche de una línea es candidato a adaptador externo. El campo `sdk_host_only` es un detalle de cable no documentado: el adaptador requeriría prueba de compatibilidad en cada actualización y sería preferible un opt-in upstream. El experimento modela el filtro publicado; no ejecuta el binario Claude real bajo 0.3.355.

## Reproducción

```powershell
$node = 'C:\Users\doc_haz\AppData\Roaming\fnm\node-versions\v26.15.1\installation\node.exe'
& $node --test docs\agent-reports\diesel\CS-SDK-001_POC\poc.test.mjs
& $node docs\agent-reports\diesel\CS-SDK-001_POC\run-evidence.mjs
```

El spike no establece por sí solo que deba crearse un SDK de producción. La recomendación y el coste de mantener contratos/adaptadores están en `../CS-SDK-001_RECOMMENDATION.md`.
