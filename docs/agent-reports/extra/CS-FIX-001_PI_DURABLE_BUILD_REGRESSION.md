# CS-FIX-001 — PI DURABLE BUILD REGRESSION

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-27<br>
**Prioridad:** P1 — Release Blocker<br>
**Estado:** corrección local completada; sin push, merge, release ni cambio de versión<br>
**DICTAMEN:** **APPROVED**

Se corrigieron los cinco errores TypeScript del paquete `@cherrystudio/agent-runtime-pi-durable` reportados por NOVA en CS-QA-001, restaurando el typecheck del repositorio y el **build oficial completo** (`corepack pnpm build`) con código de salida 0. Las correcciones son semánticas y de contratos de tipos, sin `any`, `@ts-ignore`, `@ts-nocheck`, casts inseguros, supresiones ni eliminación de pruebas.

## 1. Baseline, aislamiento y trazabilidad

| Elemento | Verificación |
|---|---|
| Baseline obligatorio | `C:\Azuara\Chatsy Studio-INTEGRATION`, rama `chatsy-integration`, HEAD `6cb54fbee5153fb6e8ca9731cc9216071e917317` (`docs(chatsy): record CS-DEV-005 documents and browser delivery`), árbol limpio y ascendencia verificada. |
| Worktree de corrección | `C:\Azuara\Chatsy Studio-FIX-EXTRA-001`; ruta y rama nuevas verificadas ausentes antes de crearlo. |
| Rama | `fix/cs-fix-001-pi-durable-build`; sin seguimiento remoto, push, merge ni release. |
| Entorno | Windows x64; Node `v26.15.1`, pnpm `12.6.0` y corepack `0.37.0`; `pnpm install --frozen-lockfile --prefer-offline` sin instalación global ni cambios de dependencias/lockfile (`pnpm-install.log`). |
| Evidencia NOVA | Leída en modo lectura desde `C:\Azuara\Chatsy Studio-QA-NOVA\.context\verification\cs-qa-001\logs\build.log`; extracto de errores en `nova-build-errors-excerpt.log`. El worktree de NOVA no fue modificado. |
| Commit de origen identificado | `6e2ca4a36a847f1dbfc8d8a73cdfad9f5dfbd414` (`fix(chatsy): bound goal completion failures and recover goal references`, P02B/CS-WORK-001). |
| Preservación | No se modificaron MAIN, `chatsy-integration`, el checkout principal del propietario, el worktree de NOVA, CHATSY CLOUD, la versión portable 0.4.1, SDK, dependencias, lockfiles, U06-01 ni P01–P05. |

### 1.1 Commit funcional

El HEAD de implementación es `29a37701d0acd19acd665c0ec352992c519c2e4c` (`fix(chatsy): restore Pi Durable goal build types`). El commit documental es el HEAD final y queda reflejado en `.context/verification/cs-fix-001/final-state.txt`.

- **Archivos modificados (4):**
  - `packages/agent-runtime-pi-durable/src/behavior/core/goal/goalTools.ts`
  - `packages/agent-runtime-pi-durable/src/behavior/core/keys.ts`
  - `packages/agent-runtime-pi-durable/tests/core/goal/goalTools.test.ts`
  - `packages/agent-runtime-pi-durable/tests/projection.test.ts`
- **Diff:** `+20/−18` (incluye el formateo Oxfmt del archivo de prueba); sin cambios de dependencias ni lockfile.

## 2. Reproducción y causa raíz individual

La reproducción en este worktree con `corepack pnpm --filter @cherrystudio/agent-runtime-pi-durable run typecheck` devolvió exactamente los cinco errores reportados por NOVA (`typecheck-pi-durable-before.log`, exit 1).

| # | Error original | Causa raíz confirmada | Corrección semántica |
|---|---|---|---|
| 1 | `goalTools.ts(212,93)`: `string` no asignable a `Key` en `keys.goalAdmit(pending.id)` | `keys.goalAdmit` exigía el tipo nominal `Key`, pero la ruta de admisión pre-verificación de P02B pasa `pending.id` de `RoundDetails`, que es el identificador serializado de la ronda (`string`) recuperado de la historia. El runtime produce el mismo formato `goal-admit:<roundKey>`. | `keys.goalAdmit(roundKey: string): Key` acepta tanto el `Key` derivado como el mismo valor restaurado desde `RoundDetails.id`; sigue siendo `core/keys.ts` quien acuña el `Key` de salida y mantiene el formato `goal-admit:<roundKey>`. Sin casts ni ampliación de otros tipos de dominio. |
| 2 | `goalTools.ts(268,105)`: `JsonValue \| undefined` no asignable a `Record<string, JsonValue> \| undefined` | `GoalError.details` es `JsonValue` (puede ser objeto, array, primitivo, null o undefined), mientras `completionFailure` esperaba siempre un objeto para esparcir `extra`. P02B pasaba `error.details` directamente. | `completionFailure` recibe `extra?: JsonValue` y normaliza con el guard existente `fieldsOf(extra)`; sólo los campos de un objeto JSON se preservan y siempre se añade `goalCompletionFailure`. El resultado `details` se tipa como `Record<string, JsonValue>`. Para los objetos reales de `staleError`/`not_met`/`verifier_unavailable` el comportamiento no cambia y los valores no-objeto no corrompen el objeto de detalles. |
| 3 | `goalTools.ts(353,40)`: `VerifierFailureKind` no asignable a `GoalStopCode`, incluyendo `verifier_unavailable` | `classifyVerifierFailure` devolvía `code` y `fatal` como campos independientes, sin correlación discriminada. `verifier_unavailable` es un fallo transitorio que se contabiliza en `completionFailure` y termina en `verification_exhausted`; no es un `GoalStopCode` fatal válido. | Se modela el retorno como unión discriminada: `{ code: FatalVerifierFailureKind; fatal: true }` (`context_exhausted` \| `verification_error`, ambos en `GoalStopCode`) o `{ code: 'verifier_unavailable'; fatal: false }`. En la rama fatal `failure.code` queda estrechado a códigos de parada válidos; no se amplió `GoalStopCode` con `verifier_unavailable`. Comportamiento de bloqueo inmediato y de contador acotado intacto. |
| 4 | `goalTools.test.ts(231,74)`: `.details` no existe en `ToolResultFact \| VerifyDraft` | `decideUpdateGoal` devuelve `Step<ToolResultFact \| VerifyDraft>` porque la fase 1 de `complete` devuelve un borrador de verificación. En el test con `verdict`, el resultado es `ToolResultFact`, pero TypeScript no estrecha por los argumentos; el acceso directo `.details` y los casts existentes evitaban el chequeo. | Se añadió el helper de prueba `resultDetails(outcome)` que estrecha con `'verify' in outcome.result` y lanza un error explícito si llega un borrador; se usa en los tres accesos de la prueba, sustituyendo también los casts previos por narrowing real. Sin `as` inseguro ni supresión. |
| 5 | `projection.test.ts(1093,30)`: `ENTRY_KINDS.shellTaskNotification` no existe | El baseline CHATSY no define el entry kind `shellTaskNotification` del upstream v2.2.12; una adaptación local previa (`53a5c86610`) ya lo había sustituido por un marcador interno existente. P02B U02-03 reintrodujo el test upstream con el nombre no disponible. | Se restaura la adaptación CHATSY: el caso usa `ENTRY_KINDS.summaryUsage` con texto `Summary usage marker` (igual que `53a5c86610`). La lógica de proyección no cambia y el test sigue verificando que sólo se proyectan entradas de diálogo permitidas y se omiten resúmenes de compactación, resets y marcadores internos. |

## 3. Validación ejecutada

| Orden / comprobación | Resultado | Evidencia |
|---|---|---|
| 1. Reproducción del fallo original | `5` errores TS exactos, exit `1` (coincide con NOVA) | `nova-build-errors-excerpt.log`, `typecheck-pi-durable-before.log` |
| 2. Typecheck focalizado `corepack pnpm --filter @cherrystudio/agent-runtime-pi-durable run typecheck` | exit `0` (ambos `tsconfig.json` y `tsconfig.core.json`) | `typecheck-pi-durable-after.log`, `typecheck-pi-durable-final.log` |
| 3. Pruebas focalizadas `goalTools.test.ts` + `projection.test.ts` | `2 files / 66 passed` | `test-pi-durable-focused.log`, `test-pi-durable-focused-final.log` |
| 4. Regresión completa del paquete Pi Durable (`60` archivos de prueba) | `60 files / 704 passed` con `--testTimeout=20000` | `test-pi-durable-full.log`, `test-pi-durable-full-final.log` |
| 4b. Nota de timeout por defecto | `runtime.test.ts > keeps native compaction summaries out of live observations and committed archives` tarda ~11 s en este Windows y excede el timeout por defecto de 5 s; pasa aislado y completo con `--testTimeout=20000`. No es causado por la corrección; no se modificó el test. | `test-pi-durable-runtime-default-timeout.log`, `test-pi-durable-runtime-only.log`, `test-pi-durable-runtime-single-20s.log` |
| 5. Regresión P02B afectada (`piCompactionBudget`, `durablePrompt.projectIsolation`, `piBehaviorHost`, `PiDurableRuntimeDriver`) | `4 files / 17 passed` | `test-p02b-regression-main.log` |
| 6. Typecheck completo `corepack pnpm run typecheck` | exit `0` (todos los proyectos/grupos, incluidos node/web/paquetes/agentes/plugins) | `typecheck-full.log`, `typecheck-full-final.log` |
| 7. Build oficial completo `corepack pnpm build` | exit `0`: `build:agent-runtimes` (incluye `agent-runtime-pi-durable`), `typecheck` completo, Electron-Vite y `build:utility-process` (`electron-vite` entries + `pi-acp`) | `build-full.log`, `build-full-final.log` |
| 8. Oxfmt / Oxlint `--deny-warnings` sobre 4 archivos | exit `0` / exit `0`; commit hooks Oxfmt/Oxlint/Bilingual pairing en verde | `format-check.log`, `lint-files.log`, `commit-fix.log` |
| 9. `git diff --check` baseline..HEAD | exit `0` | `git-diff-check.log` |
| 10. Verificación de alcance | sólo 4 archivos de `agent-runtime-pi-durable`; sin SDK, dependencias ni lockfile | `scope-check.log`, `files-changed.txt` |
| Manifiesto SHA-256 | Verificado desde la raíz del worktree | `docs/agent-reports/extra/CS-FIX-001_SHA256SUMS.txt` |

El build oficial completo se ejecutó dos veces (una tras la corrección y otra sobre el HEAD final tras el formateo Oxfmt), ambas con código 0; la evidencia final es `build-full-final.log`. No se sustituyó por un build aislado de Electron-Vite.

## 4. Regresiones verificadas y límites

- **Goals:** admisión de ronda pendiente (clave estable `goal-admit:<roundKey>`), referencias pre/post-admisión, revisiones obsoletas, finalización idempotente, límites de intentos de finalización y bloqueos por verificador fatal/transitorio se mantienen; cubierto por `goalTools.test.ts`, `goalResilience.test.ts` y la suite completa de 704 pruebas.
- **Proyección:** la prueba de proyección selectiva de diálogo continúa y pasa con el entry kind existente de CHATSY; no se modificó `content.ts` ni `projection.ts`.
- **P02B:** presupuesto de compactación, aislamiento de proyecto, host de comportamiento y driver Pi Durable pasan la regresión focalizada (`17 passed`).
- **Build/portabilidad:** las etapas de build de agent-runtimes, typecheck global, Electron-Vite y utility-process/pi-acp terminaron correctamente; no se añadieron dependencias, binarios ni requisitos de administrador.
- **Limitaciones:** el timeout por defecto de 5 s de un test de runtime (`runtime.test.ts`) es insuficiente en el Windows local (el test tarda ~11 s), por lo que la regresión completa se ejecutó con `--testTimeout=20000`; no se alteró esa prueba ni la configuración de Vitest para no ampliar el alcance. No se ejecutó prueba interactiva Electron ni empaquetado/homologación portable definitiva, que permanecen bajo responsabilidad de NOVA. El build genera artefactos en `out/`/`packages/*/dist` ignorados por Git; no se versionó ningún binario.

## 5. Procedimiento de reversión

- **Reversión funcional:** revertir `29a37701d0acd19acd665c0ec352992c519c2e4c` restaura los cuatro archivos al baseline `6cb54fbee5…`. No hay migraciones de datos, cambios de almacenamiento, lockfile ni configuración de usuario.
- **Reversión documental:** si se revierte la entrega completa, revertir primero el commit documental y después el commit funcional.
- **Impacto esperado de reversión:** se restauran los cinco errores TypeScript originales en `agent-runtime-pi-durable` y el build oficial vuelve a fallar en el typecheck del paquete; el runtime JavaScript de goals/proyección no cambia porque las correcciones son de contratos de tipos y narrowing, salvo la normalización defensiva de `details` no-objeto (sin efecto en los objetos usados actualmente).

## 6. Entregables

- `docs/agent-reports/extra/CS-FIX-001_PI_DURABLE_BUILD_REGRESSION.md`
- `docs/agent-reports/extra/CS-FIX-001_SHA256SUMS.txt`
- Evidencia en `.context/verification/cs-fix-001/`

**APPROVED:** los cinco errores de compilación están corregidos en `29a37701d0`, el typecheck focalizado y completo pasan, la regresión del paquete Pi Durable (`704 passed`) y la regresión P02B pasan, y el build oficial completo finaliza con código 0. Limitación declarada: el timeout por defecto de 5 s de `tests/runtime.test.ts` en este Windows requiere `--testTimeout=20000` para la corrida completa; no afecta al build ni a la corrección.
