# CS-DEV-004 — LOCAL AI & WATCHDOG

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-27<br>
**Estado:** implementación local completada; sin push, merge, release ni asignación de versión<br>
**DICTAMEN:** **APPROVED WITH LIMITATIONS**

Se implementó la única unidad asignada a **P04 — LOCAL AI Hardening** en la evaluación selectiva: **U04-01**, watchdog de inactividad por intento de descarga de espejos locales. El commit upstream `584d92beef9bce49565f27e9b9e8fca6158db7e5` se aplicó limpio sobre el downloader presente en el baseline de integración `d2f40369c90cf59678e7fb07c8ed288ab624e4cf` (entrega CS-DEV-003, versión 0.4.1), con tres pruebas locales adicionales de cancelación y agotamiento de espejos. U04-02, U04-03 y U04-04 permanecen **DEFER** conforme a la matriz; no se importó la pila gestionada GGUF/HOME, el planner de memoria ni Ryzen Hybrid Bridge.

## 1. Entorno y trazabilidad

| Elemento | Verificación |
|---|---|
| Repositorio y remotos | `C:\Azuara\Chatsy Studio`; `origin=https://github.com/doc-haz/chatsy-studio.git`; `upstream=https://github.com/CherryHQ/cherry-studio.git`. |
| Baseline de integración | `C:\Azuara\Chatsy Studio-INTEGRATION`; rama `chatsy-integration`; HEAD limpio `d2f40369c90cf59678e7fb07c8ed288ab624e4cf` (`docs(chatsy): record CS-DEV-003 provider compatibility delivery`). Verificado antes de crear el worktree. |
| Worktree de trabajo | `C:\Azuara\Chatsy Studio-DEV-EXTRA-P04`; ruta y rama nuevas verificadas ausentes antes de crearlo. |
| Rama | `feature/cs-dev-004-local-ai-watchdog`; sin seguimiento remoto, push ni merge. |
| Entorno local | Windows x64; Node `v26.15.1` y pnpm `12.6.0` locales. `pnpm install --frozen-lockfile --prefer-offline` en el worktree nuevo, sin instalación global y sin cambios en `package.json` ni `pnpm-lock.yaml` (`.context/verification/cs-dev-004/pnpm-install.log`). |
| Hooks | `pre-commit` vía `prek`: Oxfmt, Oxlint y Bilingual pairing en verde en el commit funcional y en el documental; no se omitió ningún hook (`commit-u04-01.log`). |
| Preservación | No se modificaron `C:\Azuara\Chatsy Studio`, `C:\Azuara\Chatsy Studio-INTEGRATION`, `C:\Azuara\Chatsy Studio-DEV-EXTRA-P03` ni los worktrees anteriores. P01, P02A, P02B y P03 se conservan; ACP/CLI, CHATSY WORK, configuración/datos del usuario, proveedores y SDK/parches actuales quedan intactos. No se tocaron MAIN, CHATSY CLOUD, CHATSY HOME, la versión portable 0.4.1, DIESEL/CS-SDK-001, U06-01, parches SDK diferidos de P03 ni P05. |
| Referencia upstream | Cherry Studio `v2.2.12 = 947ccd131c09475d56b60d5c42ef23fd3d114d59`; U04-01 `584d92beef9bce49565f27e9b9e8fca6158db7e5` (`fix(local-model): time out stalled mirror attempts so fallback recovers (#29279)`). Sin notas/documentación upstream no solicitada ni actualización de dependencias. |
| Evidencia | `.context/verification/cs-dev-004/` (ignorado por Git), con diffs upstream/aplicación, logs de pruebas, builds, typecheck, lint, i18n, hooks, metadatos y manifiesto SHA-256. |

### 1.1 Commits de implementación

El HEAD de implementación es `28063ecb1ad4c70200a4aeda3eed652b13771f7d`. El commit documental es el HEAD final y su SHA, junto con el estado limpio del worktree, queda en `.context/verification/cs-dev-004/final-state.txt`.

| Unidad | Commit CHATSY | Resumen |
|---|---|---|
| U04-01 | `28063ecb1ad4c70200a4aeda3eed652b13771f7d` | Watchdog de inactividad de 30 s por intento de descarga en `downloadEngine.ts` (headers y chunks), con fallback al siguiente espejo, cancelación inmediata, limpieza de temporales y pruebas upstream más cobertura local de cancelación/agotamiento. |
| Documentación | Commit documental separado | Este informe, informe de adaptación upstream y manifiesto SHA-256. |

El commit funcional suma **3 archivos** y **+732/−37** respecto del baseline (`commits.txt`, `files-changed.txt`). No hay migraciones de datos, dependencias nuevas, cambios de lockfile ni cambios de versión.

## 2. Alcance P04 y decisión de adaptación

| Unidad | Clase | Decisión |
|---|---|---|
| U04-01 — watchdog por intento de descarga espejo | **ADOPT** | Única unidad autorizada para P04. Aplicada en `28063ecb1a`; producción idéntica al diff upstream y pruebas upstream aplicadas limpias; se añadieron 3 pruebas locales de aceptación. |
| U04-02 — pila gestionada GGUF / `llama-server` | **DEFER** | Fuera de alcance por matriz: nueva pila de chat local con binarios/runtimes/UI y arquitectura propuesta; pertenece a evaluación separada de CHATSY HOME. No se instalaron binarios, CUDA ni modelos. |
| U04-03 — planner de memoria/contexto/cuantización | **DEFER** | Fuera de alcance: asesoría de VRAM/contexto sin validación de hardware en este baseline; requiere evaluación futura de CHATSY HOME. |
| U04-04 — Ryzen Hybrid Bridge | **DEFER** | Fuera de alcance: worker nativo de terceros y matriz de hardware no validada; no se incorporó. |
| U06-01, U03-06/U03-07, parches SDK de U03-05 y P05 | **Fuera de alcance** | No tocados en esta misión. |

La matriz selectiva (`CS-UPSTREAM-001_IMPLEMENTATION_PROPOSAL.md`, paquete P04) establece explícitamente **sólo U04-01** y el resultado esperado: que las descargas existentes no queden colgadas para siempre ante un espejo que deja de responder y puedan pasar al siguiente, adaptado al downloader realmente presente en el baseline. No se amplió el alcance a supervisión/reinicio de servidores locales ni a la pila gestionada de HOME.

## 3. Comportamiento implementado

### 3.1 Watchdog de inactividad por intento (`downloadEngine.ts`)

- Se exporta `DOWNLOAD_IDLE_TIMEOUT_MS = 30_000` (30 s de silencio máximo para headers o chunks de cuerpo).
- `createAttemptWatchdog(signal)` crea un `AbortController` propio del intento, ligado al `AbortSignal` del llamador:
  - si el llamador ya está abortado, el intento nace abortado con su `reason`;
  - `touch()` reinicia el temporizador en cada avance; al vencer marca `timedOut` y aborta **sólo** el intento actual con `Error('net::ERR_TIMED_OUT')`;
  - `disarm()` detiene el temporizador antes del `fsync`/rename local (commit lento no dispara falso timeout);
  - `dispose()` limpia siempre el timer y elimina el listener de abort del llamador desde `finally`; si el intento no completó, además aborta el controlador del intento;
  - `toError()` traduce el fallo del intento a `net::ERR_TIMED_OUT` sólo si venció el watchdog y el llamador no canceló; una cancelación del llamador conserva su error original.
- `streamToFileVerified`:
  - pasa la señal del watchdog a `net.fetch` y a `pipeline`;
  - rearma el plazo al llegar los headers y en cada chunk del `Transform`;
  - desarma el plazo en `flush` antes del commit local y lo libera en `finally`;
  - en respuestas no-OK cancela el cuerpo no leído; mantiene sin cambios la verificación SHA-256, la escritura atómica por `.tmp-*`, el rename final y el progress.
- `fetchTextVerified`:
  - usa la misma señal de intento y lee el cuerpo por `ReadableStream` cuando existe, reiniciando el plazo por chunk; para respuestas sin `body` conserva el camino `arrayBuffer()` con desarme;
  - cancela cuerpos no leídos en errores HTTP, libera el reader y mantiene la verificación SHA-256 y el resultado de texto.
- `withMirrorFallback` no cambia su semántica: itera los espejos finitos, considera el timeout un fallo de intento (`net::ERR_TIMED_OUT` ya permitido por `describeFailure`), registra el intento saneado y pasa al siguiente; si el llamador canceló, relanza sin iniciar más espejos; si todos fallan, lanza `LocalModelDownloadError` con los intentos acotados/redactados.
- El downloader compartido se usa tanto para archivos de modelos (`bundleDownload.ts`) como para runtime compartido (`tarballArtifact.ts`); el cambio no modifica catálogo, URLs, orden de espejos ni formato de datos de usuario.

### 3.2 Pruebas añadidas por CHATSY

Además de las pruebas upstream aplicadas limpias (`downloadEngine.test.ts` y `regionalDownload.test.ts`), el commit incluye tres pruebas locales en `downloadEngine.test.ts`:

1. Cancelación del llamador con headers pendientes: rechaza inmediatamente con el error de cancelación, no intenta el siguiente espejo y no deja archivo.
2. Cancelación del llamador durante un cuerpo estancado tras el primer chunk: rechaza sin esperar el timeout, no intenta el siguiente espejo, no deja destino ni temporales.
3. Todos los espejos de streaming estancados: cada uno consume un solo timeout de 30 s, el resultado final es `LocalModelDownloadError` con ambos intentos `net::ERR_TIMED_OUT`, sin bucle de reintentos ni archivos temporales.

## 4. Criterios de aceptación del watchdog

| Criterio de COMMAND | Verificación en este cambio |
|---|---|
| No generar ciclos de reinicio infinitos | El watchdog no reinicia procesos ni descargas: es un temporizador por intento dentro de `withMirrorFallback`, que recorre una lista finita de URLs sin bucle. Prueba local de todos los espejos estancados confirma 2 intentos y error terminal (`test-u04-01-acquisition.log`). |
| No duplicar procesos o supervisores | El diff sólo crea un `AbortController` y un timer por intento, liberados en `finally`; no crea procesos, workers ni supervisores. `scope-check.log` y `files-changed.txt` muestran sólo 3 archivos de adquisición. |
| No interferir con servidores externos administrados por el usuario | No se tocaron proveedores, configuración de endpoints ni procesos de Ollama, LM Studio, llama.cpp, vLLM u OpenAI-compatible. El cambio sólo abre `net.fetch` de descarga de modelos/runtimes ya existente y aborta su propio intento. Regresión de proveedores locales/compatibles: `7 files / 137 passed` (`test-u04-01-provider-noninterference.log`). |
| No cerrar procesos ajenos a CHATSY | No hay `child_process`, `spawn`, `kill`, `exec` ni cambios en `UtilityProcessManager`/`InferenceServiceBase`; `scope-check.log` confirma ausencia de referencias en el diff. |
| Respetar cancelación y cierre de aplicación | El `AbortSignal` del llamador se propaga al intento y a `net.fetch`/`pipeline`; al abortar se limpia timer/listener y `withMirrorFallback` no prueba más espejos. Las pruebas upstream y las 2 pruebas locales de cancelación cubren headers y cuerpo. La ruta existente `BundleInstaller.cancel/settle` → `LocalModelService.onStop` sigue usando el mismo contrato (regresión local: `142 passed`, incluye cancelación, settle y borrado). |
| Distinguir indisponibilidad temporal de fallos persistentes | Un espejo que no envía headers o deja de enviar chunks 30 s se marca como intento `net::ERR_TIMED_OUT` y permite fallback a otro espejo; un stream lento pero activo sigue completando porque cada chunk reinicia el plazo; HTTP no-OK, hash incorrecto y cancelación conservan su tratamiento previo. Si todos los espejos fallan, se devuelve el diagnóstico acotado existente sin reintento automático infinito. |
| No bloquear el uso de proveedores comerciales | No se modificó ningún archivo de proveedores, autenticación, gateway ni red comercial; el cambio queda confinado a `src/main/ai/localModel/acquisition/`. No se consumieron créditos ni se hicieron llamadas reales. |
| Preservar LOCAL AI y proveedores locales | Sin cambios en Ollama/LM Studio/llama.cpp/vLLM/OpenAI-compatible, catálogo de modelos locales, inferencia local ni datos de usuario. Las pruebas de no interferencia y la regresión de adquisición/instalación/IPC están en verde. |

### 4.1 Pruebas simuladas y límites de evidencia

Todas las pruebas son **simuladas/deterministas**: usan `net.fetch` mockeado, `ReadableStream` sintéticos, temporizadores falsos (`vi.useFakeTimers`), respuestas HTTP simuladas y directorios temporales locales. No se descargaron modelos reales ni runtime nativo, no se consumieron créditos comerciales, no se realizaron llamadas a proveedores y no se requirió GPU, CUDA ni modelos pesados. No se ejecutó una prueba real de tarpit de red en Electron ni una prueba interactiva E2E de descarga; la verificación de integración es unitaria más typecheck/build.

## 5. Validación ejecutada

Evidencia completa en `.context/verification/cs-dev-004/`.

| Comprobación | Resultado | Evidencia |
|---|---|---|
| `git apply --check` del commit upstream U04-01 sobre baseline | exit `0` | `check-apply-u04-01.log` |
| Pruebas focalizadas U04-01 (`downloadEngine`, `regionalDownload`, `bundleDownload`) | `3 files / 38 passed` | `test-u04-01-acquisition.log` |
| Regresión local model: adquisición, instalación, `LocalModelService` e IPC `localModel` | `11 files / 142 passed` | `test-u04-01-regression-local-model.log` |
| Regresión de proveedores locales/compatibles (Ollama/LM Studio/OpenAI-compatible/endpoint) | `7 files / 137 passed` | `test-u04-01-provider-noninterference.log` |
| Renderer de descarga/estado local (`LocalModelDownloadPopup`, `useLocalModel`) | `2 files / 10 passed` | `test-u04-01-renderer-local-model.log` |
| `pnpm typecheck:node` | exit `0` | `typecheck-node.log` |
| `pnpm typecheck:web` | exit `0` | `typecheck-web.log` |
| Build Electron-Vite (`node scripts/chatsy/run-electron-vite.mjs build`) | exit `0` | `electron-vite-build.log` |
| `node scripts/chatsy/check-es-mx-i18n.mjs` | exit `0` (renderer 8007, main 436; es-MX/es-ES OK) | `i18n-check.log` |
| Oxfmt sobre 3 archivos modificados | exit `0` | `format-check-u04-01.log`, `format-check-final.log` |
| Oxlint `--deny-warnings` sobre 3 archivos + colisiones de mayúsculas | exit `0` | `lint-u04-01.log`, `lint-changed.log` |
| `git diff --check` baseline..HEAD | exit `0` | `git-diff-check.log` |
| Alcance y no interferencia de procesos/proveedores | sólo 3 archivos de adquisición; sin `child_process`/`kill`/`spawn` ni proveedores | `scope-check.log`, `files-changed.txt` |
| Hooks de commits | Oxfmt, Oxlint y Bilingual pairing en verde | `commit-u04-01.log` |
| Docs checks de los informes nuevos | Ver resultado en `docs-checks*.log`: structure, notes, pairing, terminology, index en verde; links/frontmatter conservan fallos preexistentes del baseline por `.github/workflows/*` ausentes | `docs-checks*.log` |

**Limitaciones de validación declaradas:** no se ejecutaron pruebas reales de red/descarga ni E2E Electron; no se probaron U04-02/03/04 ni CHATSY HOME; no se ejecutó la suite completa del repositorio (se ejecutaron pruebas focalizadas y regresiones de los componentes afectados). Los fallos preexistentes de `docs:check-links`/`docs:check-frontmatter` por workflows ausentes no son atribuibles a estos informes.

## 6. Riesgos, reversión y entregables

- **Riesgos:** un espejo legítimamente lento que pausa más de 30 s sin enviar headers ni chunks será abortado y se pasará al siguiente espejo o se devolverá `net::ERR_TIMED_OUT`; es el comportamiento buscado para evitar bloqueos indefinidos. Los streams lentos pero activos no se cortan porque cada chunk reinicia el plazo. El cambio en `fetchTextVerified` lee el cuerpo por reader cuando existe; está cubierto por pruebas de contenido, hash, timeout, cancelación y error HTTP. No se añadió supervisión de procesos ni reinicio automático de servidores locales, por lo que no hay riesgo de ciclos de reinicio ni de cierre de procesos ajenos.
- **Reversión:** revertir el commit `28063ecb1ad4c70200a4aeda3eed652b13771f7d` restaura el downloader y sus pruebas del baseline; si se revierte la entrega documental completa, revertir primero el commit documental. No hay migraciones de datos, cambios de esquema, dependencias nuevas, lockfile, parches SDK ni configuración de proveedor que deshacer. El cambio no deja estado persistido; los `.tmp-*` siguen limpiándose por la ruta atómica existente y el barrido de inicio.
- **Entregables:** este informe, `docs/agent-reports/extra/CS-DEV-004_UPSTREAM_ADAPTATION.md`, `docs/agent-reports/extra/CS-DEV-004_SHA256SUMS.txt` y evidencia en `.context/verification/cs-dev-004/`.

**APPROVED WITH LIMITATIONS:** U04-01 queda implementado y probado focalmente sobre el baseline `d2f40369…`; U04-02/U04-03/U04-04 siguen diferidos por alcance/P04 y CHATSY HOME, la validación es simulada y local (sin red real, modelos pesados, créditos comerciales ni E2E interactiva), y no se añadió un supervisor de procesos fuera de la unidad autorizada.
