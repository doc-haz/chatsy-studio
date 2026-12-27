# CS-DEV-004 — UPSTREAM ADAPTATION

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-27<br>
**Alcance:** adaptación selectiva de P04 (Local AI Hardening) desde Cherry Studio v2.2.12 sobre el baseline `d2f40369c90cf59678e7fb07c8ed288ab624e4cf`. Única unidad P04: U04-01. Sin merge del árbol upstream, sin actualizar dependencias/lockfile, sin notas/documentación upstream no solicitada, sin CherryIN/Cherry Cloud/Flash/LoCode, sin versión de producto ni push.

## 1. Referencia y método

- Upstream evaluado: Cherry Studio `v2.2.12 = 947ccd131c09475d56b60d5c42ef23fd3d114d59`; matriz selectiva `docs/agent-reports/diesel/CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` y propuesta `CS-UPSTREAM-001_IMPLEMENTATION_PROPOSAL.md` (paquete **P04 — LOCAL AI Hardening**, alcance **únicamente U04-01**).
- Baseline CHATSY: `d2f40369c90cf59678e7fb07c8ed288ab624e4cf` (`docs(chatsy): record CS-DEV-003 provider compatibility delivery`, versión 0.4.1).
- Worktree: `C:\Azuara\Chatsy Studio-DEV-EXTRA-P04`, rama `feature/cs-dev-004-local-ai-watchdog`.
- Diffs upstream conservados en `.context/verification/cs-dev-004/upstream-u04-01-584d92b.diff` y `apply-u04-01.diff`; resumen de estadísticas en `upstream-stats.txt`.
- Criterio upstream first: comprobar aplicación sobre el downloader realmente presente en el baseline (no el de v0.4.3), conservar contrato de descarga/verificación/atomicidad, no ampliar a pila gestionada ni a procesos, y añadir sólo pruebas locales de aceptación justificadas.

## 2. Matriz de adaptación

| Unidad | Commit(s) upstream | Clase | Commit CHATSY | Resultado y adaptación |
|---|---|---|---|---|
| **U04-01** watchdog de inactividad por intento de descarga | `584d92beef9bce49565f27e9b9e8fca6158db7e5` | **ADOPT** | `28063ecb1ad4c70200a4aeda3eed652b13771f7d` | `git apply --check` y aplicación en verde sobre el baseline: el downloader y sus pruebas son compatibles sin modificar producción. Se aplicaron `downloadEngine.ts` (`createAttemptWatchdog`, `DOWNLOAD_IDLE_TIMEOUT_MS = 30_000`, timeout en `streamToFileVerified` y `fetchTextVerified`, cancelación y limpieza) y las pruebas upstream de `downloadEngine.test.ts`/`regionalDownload.test.ts` sin cambios semánticos. Se añadieron **3 pruebas locales** de aceptación (cancelación con headers pendientes, cancelación durante cuerpo estancado sin fallback, y agotamiento de todos los espejos con error `net::ERR_TIMED_OUT` acotado). Sin cambios en catálogo, `bundleDownload.ts`, `tarballArtifact.ts`, proveedores, procesos, SDK ni lockfile. |
| **U04-02** pila gestionada GGUF / `llama-server` | `e9506bde77f6609bd3a3376feccf1043f6ec8a3e`, `70feee346af00e36e6c2f73db8f10d13529d9440`, `8d3ced8d9d74b9f43e5722dcd6932890b35191da`, `d056de3eca9edea0207e33084de77ab6721e1bdd`, `636418f98db6abe9ce6c3aa98c2f20d45f5f1a17`, `6a83bf58948fdaf6794fd4e31627c185e3fa0ac7` | **DEFER** | — | No incluido por alcance P04/matriz: nueva pila de chat local gestionada, catálogo GGUF, binarios, UI y runtime; pertenece a evaluación separada de CHATSY HOME y requiere validación de hardware/binarios. No se instalaron modelos, CUDA ni dependencias. |
| **U04-03** planner de memoria/contexto/cuantización | `e9506bde77f6609bd3a3376feccf1043f6ec8a3e`, `636418f98db6abe9ce6c3aa98c2f20d45f5f1a17`, `60e43b9b736acea6a56cae10181f9b75785b8e6d` | **DEFER** | — | No incluido: planificador de VRAM/contexto/cuantización sin medición de hardware real en este baseline; fuera de P04. |
| **U04-04** Ryzen Hybrid Bridge | `8d3ced8d9d74b9f43e5722dcd6932890b35191da` | **DEFER** | — | No incluido: worker nativo de terceros, binarios y matriz de hardware no validada; no procede en esta actualización. |
| **U03-05 parches SDK** y **U06-01** | — | **Fuera de alcance / diferido** | — | No tocados: se preservan SDK/parches actuales y la decisión de diferir U06-01. P05 no iniciado. |

La evaluación selectiva indicaba para U04-01 **ADOPT → P04** y para U04-02/03/04 **DEFER** (pila gestionada, planner, Ryzen Hybrid Bridge y `selectableEfforts` a evaluación separada de CHATSY HOME). La propuesta fijaba como alcance P04 únicamente el commit `584d92beef9bce49565f27e9b9e8fca6158db7e5` y sus tres archivos de adquisición, advirtiendo que debía adaptarse al downloader realmente presente en el baseline. Al comprobar que el downloader del baseline es compatible y el parche aplica limpio, no fue necesaria divergencia funcional.

## 3. Divergencias respecto a upstream

- **Producción:** ninguna divergencia funcional; `src/main/ai/localModel/acquisition/downloadEngine.ts` corresponde al diff upstream aplicado limpiamente. El commit CHATSY incluye además el registro de evidencia local y tres pruebas adicionales en `downloadEngine.test.ts` para cubrir explícitamente los criterios de cancelación y ausencia de ciclos de reintento de COMMAND.
- **Pruebas:** las pruebas upstream de `downloadEngine.test.ts` y `regionalDownload.test.ts` se aplicaron sin cambios; las tres pruebas locales adicionales no alteran código de producción ni contratos.
- **Exclusiones deliberadas:** no se tocaron `package.json`, `pnpm-lock.yaml`, parches SDK, providers Ollama/LM Studio/llama.cpp/vLLM/OpenAI-compatible, catálogo de modelos locales, `BundleInstaller`, `LocalModelStorageService`, `LocalModelService`, `InferenceServiceBase`, `UtilityProcessManager` ni CHATSY HOME. No se incorporaron notas/documentación upstream ni artefactos de P04 diferidos.
- **Preservación CHATSY:** la arquitectura LOCAL AI de CHATSY y sus proveedores locales/remotos configurables permanecen sin cambios; el watchdog es exclusivamente de descarga y no de procesos/servidores.

## 4. Verificación por unidad (evidencia local)

| Unidad | Pruebas focalizadas y resultado | Log |
|---|---|---|
| U04-01 | Aplicación upstream: `git apply --check` exit 0. Pruebas focalizadas de adquisición (`downloadEngine`, `regionalDownload`, `bundleDownload`): `3 files / 38 passed` (incluye 3 pruebas locales nuevas). | `check-apply-u04-01.log`, `test-u04-01-acquisition.log` |
| U04-01 regresión | Subsistema local model: adquisición + instalación + `LocalModelService` + IPC `localModel`: `11 files / 142 passed`. | `test-u04-01-regression-local-model.log` |
| U04-01 no interferencia | Proveedores locales/compatibles (Ollama, LM Studio, OpenAI-compatible, endpoint): `7 files / 137 passed`. Renderer de descarga/estado local: `2 files / 10 passed`. | `test-u04-01-provider-noninterference.log`, `test-u04-01-renderer-local-model.log` |
| U04-01 calidad | `pnpm typecheck:node` exit 0; `pnpm typecheck:web` exit 0; Electron-Vite build exit 0; `check-es-mx-i18n.mjs` exit 0; Oxfmt/Oxlint/diff check exit 0. | `typecheck-node.log`, `typecheck-web.log`, `electron-vite-build.log`, `i18n-check.log`, `format-check-*.log`, `lint-*.log`, `git-diff-check.log` |
| U04-02 / U04-03 / U04-04 | No aplicadas por decisión DEFER de P04; sin archivos tocados ni pruebas de modelos pesados/hardware. | `upstream-stats.txt`, `scope-check.log` |

Las pruebas son simuladas (mock de `net.fetch`, streams sintéticos, fake timers, HTTP simulado y archivos temporales). No se realizaron descargas reales de modelos, pruebas de tarpit de red en Electron, llamadas comerciales ni validación E2E de inferencia local.

## 5. Conclusión

U04-01 queda adaptado en el baseline `d2f40369…` con implementación upstream aplicada limpia, pruebas focalizadas y tres pruebas locales de aceptación; U04-02, U04-03 y U04-04 permanecen diferidos conforme a la matriz P04 y a la evaluación selectiva. No se modificaron dependencias, lockfile, SDK, parches, proveedores locales ni procesos. **APPROVED WITH LIMITATIONS** para la entrega local; cualquier trabajo futuro sobre pila gestionada GGUF, planner de memoria o Ryzen Hybrid Bridge requiere una unidad separada de CHATSY HOME con validación de hardware y alcance explícito de COMMAND.
