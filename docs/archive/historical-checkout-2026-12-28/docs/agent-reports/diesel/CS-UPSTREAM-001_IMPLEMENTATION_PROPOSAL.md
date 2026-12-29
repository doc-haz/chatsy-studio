# CS-UPSTREAM-001 — Propuesta de implementación selectiva

**Agente:** DIESEL · **Fecha:** 2026-12-26<br>
**Estado:** PROPUESTA — no autorizada su ejecución por este documento<br>
**Baseline objetivo:** CHATSY STUDIO v0.4.1, commit `105c48fb375bc8e83649fc434a808e19eb38d499`<br>
**Referencia:** hallazgos, commits, archivos y aceptación detallada en `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md`

No se propone una versión definitiva de CHATSY STUDIO. El tag local `v0.4.1` apunta a un commit upstream de 2024 y no debe usarse para iniciar la implementación; COMMAND debe fijar el SHA homologado. La rama no homologada v0.4.3 sirve como precedente de algunos ports, no como base de esta propuesta.

## 1. Cartera y orden

| Orden | Paquete funcional | Hallazgos | Agentes recomendados | Esfuerzo estático | Dependencias internas / paralelismo |
|---:|---|---|---|---:|---|
| 1 | **P01 — Portable Safety & Cleanup** | U01-01…05; U06-02…05 | DIESEL; MAGNA para terminal nativo y empaquetado Linux | **5–10 d** | `9381b66→48b2e3c`; `bbfa053→2527339`; U06-02 después de tocar `ManagedProcess` o integrarlo con el par nativo. Los demás son independientes. |
| 2 | **P02 — CHATSY WORK Reliability** | U02-01…07; U06-01 | DIESEL y NOVA; revisión de seguridad de MAGNA para U06-01 | **18–30 d** | `60f19b5` antes de `7547c37`; backend MCP antes de invalidación renderer; U06-01 al final por alcance SDK/retry. |
| 3 | **P03 — Provider Compatibility** | U03-01…05 | EXTRA como responsable de proveedores; DIESEL revisa contrato y adaptación | **4.5–8.5 d** | U03-01 y U03-03 comparten `buildAgentParams`/retry: aplicarlos en serie. U03-05 sólo toma el slice seguro; no importa los parches SDK completos. |
| 4 | **P05 — Documents & Browser** | U05-01, U05-02 | PIXEL para webview; DIESEL para la guarda Claude Code | **0.5–1.7 d** | U05-01 independiente. U05-02 toca archivos Claude Code compartidos con U06-01: aplicarlo después o rebasar sobre P02. |
| 5 | **P04 — LOCAL AI Hardening** | U04-01 | DIESEL | **0.5–1.5 d** | Independiente; U04-01 puede paralelizarse con P01/P03. No incluye la pila gestionada GGUF/HOME. |

**Total orientativo:** ≈29–52 días-ingeniero incluyendo pruebas focalizadas y revisión, sin laboratorio de release. Con 2–3 agentes en frentes disjuntos puede acortarse el calendario, pero la ruta crítica debe respetar P01 antes de P02. P01, P03 y U04-01 no tienen dependencia de datos entre sí; U05-01 también puede empezar en paralelo. No asignar trabajos nuevos desde este informe: los agentes indicados son una recomendación para cuando COMMAND autorice.

## 2. Paquetes de implementación

### P01 — Portable Safety & Cleanup

**Resultado esperado:** una limpieza de agentes no puede confundir memoria del proyecto con transcripts; la confirmación de terminación no se pierde por una carrera de socket; la portabilidad Linux/WSL y las fronteras de Notes dejan de tener fallos mecánicos. No cambia Native Updater ni datos del propietario.

**Alcance:** U01-01 a U01-05, U06-02 a U06-05.

**Archivos probablemente afectados:**

- Limpieza/contexto: `src/main/ai/runtime/registerDrivers.ts`, `src/main/data/services/AgentSessionMessageService.ts`, `src/main/ai/agentSession/AgentSessionDeliveryService.ts`, `src/main/ai/agents/agentOrphanSweep.ts`.
- Terminal: `native/terminal-scope/{terminalScope.c,terminalScopeWindows.c}`, `src/main/services/terminal/{TerminalService.ts,utilityEntries/ManagedProcess.ts,utilityEntries/TerminalHost.ts}`.
- Portabilidad: `src/main/utils/windowsExecutableSignature.ts`, `src/main/services/file/{nativeWatcher.ts,watcher.ts,watcherProtocol.ts}`, `src/main/services/notesDirectory.ts`, `src/main/services/file/utils/managedStorageGuard.ts`, `scripts/packaging/before-pack.js`.
- Robustez/entrada: `src/main/utils/env.ts` (nuevo), `src/main/core/preboot/sanitizeProcessEnv.ts` (nuevo), `src/main/main.ts`, `src/main/utils/{shellEnv,processRunner}.ts`, `src/shared/utils/redaction.ts` y las fronteras de spawn indicadas en la matriz; `src/main/utils/mcpPackageManifest.ts`.
- Pruebas hermanas de esos módulos, pruebas nativas de terminal y matriz de contenido empaquetado.

**Agentes:** DIESEL dirige y adapta la lógica TS/SQL; MAGNA posee el helper nativo Windows/Linux, la verificación de empaquetado Linux y la revisión de portabilidad. Si no hay capacidad de build Linux, U06-05 queda pendiente y no se declara aceptado.

**Tiempo estimado:** 5–10 d. El par nativo es el componente de mayor incertidumbre; no reducirlo a un cherry-pick de TypeScript.

**Pruebas mínimas de aceptación:**

1. Fixture temporal de proyecto Claude con `memory/MEMORY.md`, `session-env/state.json`, índice obsoleto y transcripts UUID: sólo se elimina el UUID no reclamado; el contexto migrado/ramificado activo sobrevive a reconciliación pre-start; un contexto legado realmente colgado sigue reclamable. Incluir log con más de 50 rutas y comprobar truncado.
2. En Windows empaquetado y en Linux nativo: cierres cortos repetidos de pipe y PTY confirman `empty` más cierre del helper sin perder el recibo; un descendiente vivo aún recibe terminación forzada; fallo de admisión previo al dispatch no deja lease huérfana; pérdida posterior al dispatch devuelve `outcome_unknown`, conserva protección y no reenvía start; `seal` de generación ajena/obsoleta no confirma. Un fallo o identidad no verificable permanece no confirmado.
3. Matriz PE propuesta en U01-03, incluida cabecera tras 512 bytes y truncamientos; no confundir certificado presente con confianza de firma.
4. Watcher: Windows `EISDIR` cae una sola vez a polling y entrega snapshot/cambio; Linux `EISDIR` no cambia de estrategia y conserva código; Notes acepta hermano con prefijo y rechaza symlink/ruta real hacia almacenamiento gestionado.
5. Variables heredadas/configuradas con NUL no llegan a MCP, Claude, terminal ni utility process; manifiesto MCP con `[".."]` falla; redacción JSON conserva campos ajenos y sigue redactando credenciales; si Linux es objetivo, el paquete conserva `node-pty` y sólo el prebuild de su arquitectura, y arranca con pipe y PTY.

**Reversión:** commits separados por hallazgo; revertir juntos TS+nativo de U01-02 y reconstruir el helper, nunca dejar Main nuevo con binario viejo o al revés. U01-05 se revierte en orden inverso (`2527339`, luego `bbfa053`). U06-02 revierte en bloque para no dejar fronteras con saneo distinto. U01-01 no migra datos de usuario ni borra archivos al revertir. U06-05 sólo exige regenerar el paquete Linux; Windows no cambia.

### P02 — CHATSY WORK Reliability

**Resultado esperado:** menor pérdida de borradores, pins, agendas y contextos; compactación observable y sin borrar historial mostrado; reconexión sin tormentas; estado operativo y suscripciones MCP veraces; auto-mode Claude local conserva una política fail-closed.

**Alcance:** U02-01 a U02-07 y U06-01. **No incluye** `0e1add1d…` (U02-08).

**Archivos probablemente afectados:**

- Sesión/trabajo: `src/main/data/services/AgentSessionService.ts`; renderer `pages/agents/{AgentPage,AgentChat}.tsx`, `components/sessions/Sessions.tsx`, `types.ts` y `src/shared/data/cache/cacheSchemas.ts`.
- Borradores/estado: `src/renderer/components/composer/variants/AgentComposer.tsx`, `agent/agentDraftCache.ts`, nuevo `AgentDraftRevisionManager.ts`; `AgentSessionRuntimeService.ts`, `AiStreamManager.ts`, `AcpConnection.ts`, shared `agentSessionBackgroundTasks.ts`, hook/lista de sesiones y bloques de proceso.
- Compactación: `packages/agent-runtime-pi-durable/src/{content,projection,recovery,runtime}.ts`, `packages/agent-runtime-claude-code/src/{projection,archive,archiveWorker.mjs}`, `src/shared/ai/compaction.ts`, `taskCompaction.ts`, `inLoopCompaction.ts`, `claudeCode/{environment,settingsBuilder,agentSessionWarmup}.ts`, renderer de contexto/mensajes y locales.
- Conexión/MCP: `DurableBackend.ts`, `PiDurableRuntimeConnection.ts`, `LocalConnection.ts`, `LocalAgentAuthService.ts`, `ipc/handlers/ai.ts`, `LocalAgentLogin.tsx`; `McpRuntimeService.ts`, `ExternalMcpConnection.ts`, `useMcpServer.ts`, `SessionMcpConnectorsSection.tsx` y la infraestructura de actividad que deba incorporarse.
- Conversación: `AiStreamManager.ts`, `api/handlers/messages.ts`.
- Auto-mode: `apiGateway/claudeAutoModeClassifier.ts` y `utils/autoModeClassifier.ts` nuevos, rutas gateway, `launchBinding.ts`, `AiService.ts`, retry/fallback y pruebas loopback; cualquier ajuste del parche SDK debe ir en pieza separada y justificada.

**Agentes:** DIESEL en runtime/servicios/compactación; NOVA en renderer, draft, estados y UX; MAGNA revisa la política y pruebas de U06-01 antes de aceptar.

**Tiempo estimado:** 18–30 d. Es el paquete dominante; puede subdividirse en entregas internas sin crear más de cinco paquetes: primero aislamiento/borradores/contexto, después conexión/MCP/estado/limpieza de chat, y U06-01 al último tras una prueba de compatibilidad del SDK.

**Pruebas mínimas de aceptación:**

1. Nueva tarea con sesión A vacía pero con pin, agenda, borrador y terminal, y sesión B vacía: B se reutiliza sin tocar A; creación global/agent-only usa workspace de sistema; proyecto explícito y conversación actual conservan su repositorio; ningún flujo borra otras sesiones.
2. Dos compositores de una sesión: B guarda texto más nuevo, A se desmonta tarde y al reabrir aparece B; un único compositor aún persiste al desmontar; handoff/envío/borrado no pierden el borrador válido.
3. Contexto nativo con resumen de compactación: el modelo lo conserva, feed/archivo no lo muestra; meta con `tool_result` actualiza la herramienta; recorte de ventana publica snapshot sin `message.remove` ni pérdida de partes persistidas; `/context`, umbral Pi Durable y reserva Anthropic coinciden con la matriz; fallo de resumen forzado mantiene contexto sin comprimir y produce un aviso claro; no se afirma resuelto CS-WORK-001.
4. Cola de una generación fallida reconecta una vez y conserva el texto; hijos archivados no se abren al inicio; error auth reconstruye una sola conexión compartida y signed-out; MCP 404 caducado sustituye una sesión, mientras 401/404 inicial no; al volver a Work oculto se refresca la suscripción sin estado “watching” falso; limpiar mensajes durante stream aborta y persiste sin `NOT_FOUND`.
5. Estado de sesión: Idle cuando no hay stream/trabajo, Needs you ante aprobación o subagente `requires_action`, Active con trabajo vivo, monitoring visible sin Active permanente; steering pendiente retira entrega obsoleta. No confundir estos avisos con CS-WORK-004.
6. Auto-mode: override local por defecto y override explícito respetado; clasificador aislado sin reasoning; respuestas vacías/malformadas se recuperan sólo con fallback acotado; `<block>yes</block>` o vacío persistente deniegan; una llamada no-clasificadora no cambia. Repetir con el SDK y parche exactos que finalmente autorice COMMAND.

**Reversión:** un commit por unidad lógica. Los cambios de proyección/estado y los avisos pueden dejar datos nuevos en conversaciones o preferencias; antes de promover, abrir el perfil sintético con la compilación anterior para comprobar tolerancia a valores nuevos. No ejecutar migraciones inversas ni borrar borradores, mensajes o sesiones durante rollback. U06-01 se revierte por separado; si vuelve el comportamiento anterior, no dejar override a medias sin el clasificador asociado. Las conexiones se reconstruyen al reiniciar; no tocar credenciales guardadas.

### P03 — Provider Compatibility

**Resultado esperado:** mejor compatibilidad con OpenRouter, relays y servidores locales OpenAI-compatibles mediante normalización y fallback acotado, sin añadir proveedores cloud, cuentas ni credenciales nuevas.

**Alcance:** U03-01 a U03-05. U03-05 es sólo el slice de normalizador/errores/gateway; los parches SDK masivos quedan fuera.

**Archivos probablemente afectados:** `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts`, `params/customParamsFetch.ts`, `params/features/toolSchemaCompatibility.ts`, `retry/{createRetryableWrap,responsesDeveloperRoleRetry,chatBodyRetry}.ts`, `src/main/ai/AiService.ts`, `deepSeekHarness/*`, `src/main/utils/providerEndpoint.ts`, `src/main/ai/utils/toolSchema.ts`, `src/main/ai/provider/config.ts`, `src/main/utils/provider.ts`, `modelParameters.ts`, `noThink.ts`, `packages/ai-sdk-provider/src/reasoningModelTransform.ts`, `responsesSseNormalizer.ts` nuevo, `providerError.ts`, converter/SSE del gateway, `packages/provider-registry/src/patterns/reasoning-*` y pruebas/locales.

**Agentes:** EXTRA como responsable de proveedores; DIESEL revisa los límites de adaptación, persistencia y credenciales.

**Tiempo estimado:** 4.5–8.5 d para el alcance propuesto. No incluye los 3–5 d de U03-06, 4–6 d de U03-07 ni 4–7 d del commit Responses completo.

**Pruebas mínimas de aceptación:**

1. `developerRole`: custom con dialecto ausente/off envía `system` o `instructions` desde primera petición; `true` explícito conserva developer; 400/422 de rol en Chat y Responses se recuperan una vez; error ajeno, aborto, rol `system` y gateway público no se tocan; configuración persiste tras reload/copia.
2. Normalizadores: URL sin esquema/HTTP mayúsculas, regex bajo `dependencies`, `additionalProperties:{}`, `$id` inválido, alias `:free` y enums Gemini siguen la matriz; entradas inválidas siguen fallando y las válidas no cambian; input no se muta.
3. Razonamiento: namespace `external/gpt-...` convierte en primer body; cap explícito gana; Anthropic con toggle sin budget resta 1024; adaptativo con `budget_tokens` falla localmente antes de red; protocolo ajeno intacto; copias de proveedor aplican temperatura/no-think/thinking de preset, sin adoptar el token OAuth global.
4. Slice Responses: frame SSE válido y payload normal idénticos; `data:` vacío descartado, keepalive y `[DONE]` preservados; tipo recuperado de `event:`; error plano clasificado; opciones `tool_choice`/paralelo/resumen y citas deduplicadas llegan; un stream no-SSE o HTTP no-OK conserva su error.
5. Repetir regresiones existentes de OpenRouter, Ollama/LM Studio y proveedores personalizados; ninguna prueba puede implicar llamada comercial. Las pruebas de relay usan loopback/fixtures.

**Reversión:** cambios de request/retry puros, sin migración de esquema. Revertir en orden inverso; si un proveedor queda con una combinación inválida, retirar el retry nuevo antes que la normalización de request que lo acompaña. No borrar ni sobrescribir configuraciones de proveedor al revertir. Cualquier expansión futura de parches SDK/lockfile debe ser un paquete de dependencias separado con rollback binario, no una ampliación silenciosa de P03.

### P04 — LOCAL AI Hardening

**Resultado esperado:** las descargas existentes de recursos locales no quedan colgadas para siempre ante un espejo que deja de responder y pueden pasar al siguiente.

**Alcance:** únicamente U04-01, commit `584d92beef9bce49565f27e9b9e8fca6158db7e5`.

**Archivos probablemente afectados:** `src/main/ai/localModel/acquisition/downloadEngine.ts`, `acquisition/__tests__/downloadEngine.test.ts`, `regionalDownload.test.ts`; adaptar al downloader realmente presente en `105c48fb…`, no al de v0.4.3.

**Agente recomendado:** DIESEL.

**Tiempo estimado:** 0.5–1.5 d.

**Pruebas mínimas de aceptación:** con `net.fetch`/streams simulados, headers pendientes y cuerpo abierto tras bytes parciales agotan 30 s de inactividad, liberan temporal y pasan al siguiente espejo; un chunk reinicia el plazo; cancelar al usuario aborta inmediatamente y no intenta otro espejo; una descarga normal y el fallo de todos los espejos conservan diagnóstico/atomicidad/hash existentes. No descargar modelos reales.

**Reversión:** un commit puro de timers/AbortSignal; revertir no altera archivos ya verificados ni estado persistente. No confundir este arreglo con un port de la nueva arquitectura `llama-server`.

### P05 — Documents & Browser

**Resultado esperado:** desaparecen pestañas muertas tras `window.close()` y Claude Code no intenta reenviar un PDF como `document` por rutas que no lo soportan. No se modifica CDP, Playwright ni el navegador de agentes.

**Alcance:** U05-01 y U05-02.

**Archivos probablemente afectados:** `src/renderer/components/WebviewHost.tsx`, `AgentBrowserRuntimeHost.tsx`, `components/__tests__/AgentBrowserRuntimeHost.test.tsx`; `src/main/ai/runtime/claudeCode/{agentSessionWarmup,guardRules,hooks,settingsBuilder}.ts`, `src/main/ai/toolApproval/toolGuards.ts` y sus tres pruebas.

**Agentes:** PIXEL para la parte webview; DIESEL para la guarda Claude Code y su adaptación al nombre real de la herramienta.

**Tiempo estimado:** 0.5–1.7 d.

**Pruebas mínimas de aceptación:** (a) dos guests, el segundo emite `close` y desaparece sólo él, actualizando activo, tanto en scope agente como topic; reload/navegación y cierre manual no se confunden; (b) matriz de ruta final, todos los slots y modos: PDF denegado si no hay soporte, permitido en Anthropic oficial/soporte real; la ayuda apunta a `mcp__cherry-tools__to_markdown`; la sesión se recalcula al cambiar ruta; no se guarda un bloque document tras denegar; `.docx`, mayúsculas y Bash no se bloquean por error.

**Reversión:** U05-01 es un listener opcional aislado; revertir sólo devuelve la pestaña muerta. U05-02 revierte las cinco piezas de producción y la matriz de pruebas juntas; no elimina transcriptos ni intenta “descontaminar” datos ya guardados. No hay cambio de navegador que revertir.

## 3. Dependencias y paralelización

- **Ruta crítica:** P01 → P02 → P03 → U05-02. P02 es el mayor esfuerzo; intentar adelantarlo antes de P01 sólo si se trabaja en archivos disjuntos y se integra primero P01, para no duplicar riesgo nativo.
- **Sin dependencia dura:** U04-01, U05-01, PE, Notes, watcher, redacción, manifiesto MCP y Linux packaging pueden validarse en paralelo. COMPARTEN archivos `ManagedProcess.ts` U06-02 y U01-02; programarlos secuencialmente o con coautoría explícita.
- **Dentro de P02:** proyección/recorte antes de presupuestos/avisos; backend MCP antes de suscripciones; U06-01 al final. U02-06 estados y U02-05 renderer pueden solaparse en UI: una sola persona integra esos cambios.
- **Dentro de P03:** U03-01 y U03-03 tocan parámetros/retry; U03-04 comparte utilidades de proveedor; integrar en serie. U03-05 no requiere actualizar todavía el SDK global. U03-06/U03-07 permanecen fuera precisamente porque obligarían a un tren de dependencias/parches propio.
- **Prueba de regresión transversal:** usar perfiles sintéticos aislados; no tocar perfiles del propietario. Comprobar que un ajuste de proveedor no se filtra a otro perfil, que un modelo local no aparece como proveedor cloud externo, que no se introduce Cherry Cloud/IN y que los artefactos portables siguen funcionando sin privilegios administrativos.

## 4. Cambios descartados para esta propuesta

| Cambio o grupo | Decisión y motivo |
|---|---|
| Merge, rebase o checkout del árbol v2.2.12; tag local `v0.4.1` | **Reject.** 2 780 archivos y +180 674/−39 304 líneas netas; sobrescribiría componentes propios y no aísla resultados. El tag local es upstream de 2024. |
| U02-08 `0e1add1d…` — ocultar avisos y Reintentar cierre | **Reject íntegro.** Suprime avisos y polling, deja backend/protección igual; no arregla CS-WORK-004 y elimina la única acción de recuperación visible. |
| U03-06 `68383b66…` y U03-07 `d6b540da…`; expansión SDK completa de U03-05 `6e4a8fbf…` | **Defer.** Valor alto pero arrastran actualizaciones coordinadas de SDK, lockfile y miles de líneas de parches. Sólo se toma el slice de normalización/errores/gateway de U03-05. |
| U03-04 OAuth de Copilot copiado, `af53aba9…` | **Defer/Reject** hasta aislar credenciales por perfil. Usa el token global del preset Copilot y contradice Profile Manager/independencia de credenciales. |
| U04-02/03/04 — pila gestionada GGUF, catálogo, descarga reanudable, planner, Ryzen Hybrid Bridge y `selectableEfforts` | **Defer** a evaluación separada de CHATSY HOME; no sustituir LOCAL AI actual. Aún es feature nueva con runtimes/binarios, arquitectura propuesta y validación de hardware pendiente. No instalar modelos/CUDA. |
| U06-06 `c2b8236e…`, `8d507bd2…`, `f302386e…` — catálogo y tarballs npm firmados | **Defer.** Sin caller de producción en el target y sin canal npm CHATSY propio; exigiría claves, URL y ceremonia operativa propias. No usar claves CherryHQ. |
| U03 independientes y presentación (`0a40a543…` filas planas) | **Defer.** Los proveedores ya tienen identidades independientes; cambia UI, no aislamiento. No ampliar catálogos de modelos ni proveedores cloud. |
| Updates de CLI `9d12e2d5…`, historial de cambios `de09b404…`, fondo Bash `c01ee5f8…`/`dc05a7df…`, drafts extra `f1c8183a…`/`e66d20c2…`/`ec58214c…` | **Defer** por alcance feature-scale, dependencias de estado/Activity o riesgo de ejecutar self-updaters fuera de toolchain portable. No son necesarios para las correcciones propuestas. |
| Límites de admisión de terminal `05501a55…` | **Defer/Reject.** Elimina topes de recursos; requiere medición de memoria/procesos antes de aceptar mayor blast-radius. No era una corrección de evidencia de limpieza. |
| `1a9030d8…` gzip CherryIN/Cloud; `5da44b4d…` refresh Cherry Cloud; `a8837dd4…` onboarding cloud; `8df00446…` Codex OAuth/websocket; catálogos y facturación de vendors; `b8b9b084…` CherryIN | **Reject por independencia.** No habilitar proveedores/integraciones cloud adicionales ni reutilizar componentes CherryIN/Cloud/Flash. |
| Cambios de toolchain TypeScript/tsrs/Oxlint, lockfile y parches SDK del rango | **Defer.** No se instalan ni actualizan dependencias en esta misión; cualquier tren futuro exige validación separada, incluyendo portabilidad y arranque reproducible. |

## 5. Condición de inicio y cierre

Antes de implementar, COMMAND debe autorizar el alcance, fijar por SHA el baseline v0.4.1 —sin confiar en el tag homónimo— y aceptar que P02 es una entrega de varias iteraciones. El primer gate es P01 con sus pruebas nativas y fixture de preservación; ningún avance de P02 puede relajar las leases de workspace ni la protección de archivos. El segundo gate es la compatibilidad de perfiles/credenciales de P02/P03. U04-01 y U05-01 pueden entrar como correcciones independientes de bajo riesgo.

**No se ha modificado código funcional, rama, tag, Native Updater, perfiles ni credenciales.** Cualquier versión futura queda a decisión de COMMAND. DIESEL permanece disponible para la regresión de autenticación de NOVA en CHATSY CLOUD, fuera de esta evaluación.
