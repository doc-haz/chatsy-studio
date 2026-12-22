# MISIÓN 024-O3 — Remediación G0 de CODE CLI (MAGNA)

**Base obligatoria:** `0dee9591193bbf7cdbdbdd543ec101624f6c6d21`  
**Rama:** `mission024n-diesel-code-cli-boundary`  
**Alcance:** exclusivamente los 6 bloqueadores de G0 (`DICTAMEN_G0_MISSION_024O2_DIESEL.md`). **Cero cambios productivos.** Sin broker, sin gateway alternativo, sin push, ZIP ni publicación. **No se avanza a G1.**

## 1. Corrección por bloqueador

| Bloqueador | ID | Archivo | Corrección aplicada | Estado base (`--maxWorkers=1`) |
|---|---|---|---|---|
| **G0-B1** | **B-17** | `src/main/ipc/handlers/__tests__/g0Mission024o1RetiredSurface.test.ts` | Separada la aserción de retirada (`ROUTE_NOT_FOUND`) de la de fuzz operativo. Ahora ejecuta los **6/6** payloads sin cortocircuitar; acepta `{ success: false }` genérico sin mutación ni fuga, y detecta la aceptación real del payload #4 (`write_config` con `file:///etc/passwd` + sentinela sin token `CV1:`, que devuelve `{ success: true }` y llama a `writeConfigFiles`). El payload #3 (`G0_REDACTED_PLACEHOLDER`) queda reclasificado correctamente como rechazo operativo `{ success: false }`. | **ROJO (3/3)** |
| **G0-B2** | **B-09** | `src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts` | Eliminado `as never` y clave falsa `deepseek`. Ahora usa `CodeCliConfigs` tipado real con `claude-code` (gestionado), `kilo` (preset ACP gestionado) y `openai-codex` (ya nativo `own-login`). Verifica transición a `'own-login'` o `null`, preservación de `claude-code.terminal`, `openai-codex`, `feature.api_gateway.enabled`, `app.language` e idempotencia. | **ROJO (1/1)** (`retireManagedCliCredentials.ts` ausente) |
| **G0-B3** | **B-07** | `src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts` | Matriz ampliada de 7 a los **23/23** `FileConfiguredCli` con escritura legacy en `effectiveDestinations.ts` (añadidos: `qwen-code`, `kimi-code`, `pi`, `minimax-code`, `codebuddy-code`, `github-copilot-cli`, `kilo`, `factory-droid`, `poolside`, `grok-build`, `omp`, `goose`, `cline`, `zcode`, `snow`, `glm-acp-agent`), usando sus marcadores reales (`CHERRY_QWEN_API_KEY`, `cherry-*`, `x-cherry-studio`, `[Cherry Studio] `, `cherry-poolside`, `CHERRY_MANAGED`, `cherryManaged`/`cherryPrevious`, `cherry_managed`/`cherry_previous`). Se excluyen con evidencia (0 coincidencias en `adapters.ts`/`extraAdapters.ts`) los 9 restantes: `kiro`, `qoder-cli`, `auggie`, `junie`, `devin`, `amp-acp`, `cortex-code`, `antigravity-cli`, `trae`. | **ROJO (1/1)** (`retireManagedCliCredentials.ts` ausente) |
| **G0-B4** | **B-08** | `src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts` | Separado el test de symlink (sin skip silencioso): ejecuta `fs.symlinkSync` directamente y llama `context.skip(...)` **solo** ante `EPERM` en Windows (cubre Linux, macOS y Windows con Developer Mode). Reemplazado `chmod 0o444` + `.catch(() => undefined)` por inyección determinista de fallo en `fs.promises.rename` (y hook `onBeforeRename`) exigiendo rechazo, rollback íntegro de **ambos** archivos y cero `.tmp` residuales. | **ROJO (3/3)** (`retireManagedCliCredentials.ts` ausente) |
| **G0-B5** | **B-14** | `src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts` | Retirado `code_cli.read_config` como prueba única de concurrencia. Añadida barrera determinista (`beforeWrite`) que pausa la primera migración entre lectura y escritura mientras se invocan en paralelo un lanzamiento nativo real (`resolveLocalAgentCli` con ejecutable fixture) y un segundo `migrate()`, verificando exclusión/no observación de estado semimigrado y cero secretos en `env`. | **ROJO (1/1)** (`retireManagedCliCredentials.ts` ausente) |
| **G0-B6** | **B-05 / B-12** | `src/main/services/localRuntime/__tests__/g0Mission024o1NativeAuth.test.ts` | Añadido caso **positivo** en `B-05`: petición sanitizada `ai.local_agents.authenticate` vía `IpcRouter` real hacia `LocalAgentAuthService.authenticate` (sin `secret`/`env` sensibles) y lectura read-only vía `ai.local_agents.read_account` → `readLocalAgentAccount`. En `B-12` se invoca además `resolveLocalAgentCli` (env limpio) junto al probe loopback `claudeProjectRedirectProbe.mjs` (documentado explícitamente como proceso Node simulado; la prueba nativa real de Claude permanece para G2/G5). | **B-05: 1 ROJO + 2 VERDES** · **B-12: 1 ROJO** (fuga del sentinela confirmada) |

## 2. Evidencia reproducible

```text
node_modules\.bin\vitest.cmd run --project main --maxWorkers=1 --reporter=verbose ^
  src/main/ipc/handlers/__tests__/g0Mission024o1RetiredSurface.test.ts ^
  src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts ^
  src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts ^
  src/main/services/cliHost/__tests__/g0Mission024o1RegressionBaseline.test.ts ^
  src/main/services/localRuntime/__tests__/g0Mission024o1NativeAuth.test.ts
```

- **Resultado:** `Test Files 4 failed | 1 passed (5)` · `Tests 28 failed | 6 passed (34)` · **0 skipped, 0 errores de colección**.
  - **6 verdes (líneas base / contrato positivo):** 2× `B-15`, 1× `B-16`, 1× `B-06` (terminal manual), 2× `B-05` (fixture nativo + camino positivo autenticado sanitizado / read-only).
  - **28 rojos legítimos:** superficies retirables aún vivas, `write_config` aceptando payload #4 de `B-17`, `ai.local_agents.authenticate` aceptando `config.env`/`secret`, `B-12` capturando el sentinela en loopback y WP3 (`retireManagedCliCredentials.ts`) ausente.
- **Log archivado:** `docs/chatsy/G0_MISSION_024O1_TEST_LOG.txt` (LF UTF-8 limpio).
- **Calidad:** `oxfmt --check` PASS · `oxlint --threads=2 --deny-warnings` 0 warnings / 0 errors · `pnpm typecheck:node` PASS · `pnpm typecheck:web` PASS · `git diff --check` PASS.
