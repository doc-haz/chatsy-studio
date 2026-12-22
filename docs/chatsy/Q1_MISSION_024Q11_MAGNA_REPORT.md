# Q1 — MISIÓN 024-Q11: Remediación de Integración Productiva y Seguridad (MAGNA)

| Campo | Valor |
|---|---|
| Rama / worktree | `mission024q-diesel-credential-broker` / `C:\Azuara\Chatsy Studio-mission022` |
| Checkpoint productivo previo | `7c1e5dd1d093411440ad54b37d45511ae42e7e68` |
| Checkpoint de auditoría base | `640ec61806b2f1c18d38ea45d501fbe3db83e84e` |
| Dictamen atendido | `docs/chatsy/DICTAMEN_Q1_MISSION_024Q10_DIESEL.md` |
| SHA-256 real del dictamen Q10 | `eb83555bb513721650cd628130c74231bfec42fbef46ffbb9bcb3716b5783d7b` (nota: 1 carácter difiere del esperado en prompt `...fbff...` vs archivo en commit `...fbef...`) |
| Independencia Cherry | **Cero** imports o dependencias nuevas de `CherryCloudService`, `CherryCloudStatus`, CherryIN o Cherry Flash |

## 1. Matriz de cierre R01–R08

| ID | Hallazgo | Estado | Ruta productiva y cadena real | Evidencia de prueba |
|---|---|---|---|---|
| **R01** | F1 — Secretos sin redactar en IPC `read_config`/`write_config` | **CLOSED** | `src/main/ipc/handlers/codeCli.ts` → `@main/services/cliHost` → `cliConfigRedaction.ts` (`redactCliConfigFilesForRenderer`, `assertNoSecretsForCliConfigWrite`). `apply_model_config` permanece fail-closed. | `q1ProductionRemediation.test.ts` (R01 ×2 PASS): redacta `G0_SENTINEL_SECRET`, `sk-*`, `csb-`, JSON duplicado/malformado → `[REDACTED_UNPARSEABLE_CONFIG]`, preserva `theme`/`KEEP_FLAG`; rechaza secretos, placeholders y `codex-auth` en `write_config` sin invocar `writeConfigFiles`. |
| **R02** | F2 — `cliBrokerFetch` sin integración productiva | **CLOSED** | `app.ts` / `routes/{messages,chat,responses,gemini,grokBuild}.ts` → `runWithCliBrokerTransport(scope, ...)` (`cliBrokerTransportContext.ts`, `AsyncLocalStorage`) → `src/main/ai/provider/config.ts` (`config.providerSettings.fetch = cliBrokerFetch`) **y** barrera de defensa en profundidad en `src/main/ai/utils/customFetch.ts` (nunca llega a `net.fetch` cuando hay scope activo). | `q1ProductionRemediation.test.ts` (R02 PASS): ejecuta `customFetch` real dentro de scope activo → 0 hits en proxy, 0 hits en redirect 302, strip `csb-`/cookie, preserva `x-api-key` de main, bloquea origen distinto. |
| **R03** | F3 — Identidad y origen congelados no verificados en petición | **CLOSED** | `ApiGatewayService.acquireCliLeaseSlot()` resuelve estado vivo desde `providerService.getByProviderId` y `modelService.list`, enriquece `providerEnabled`/`modelEnabled`/`currentCanonicalOrigin` antes de `cliLeaseRegistry.acquireSlot()` (revoca + 403 ante deriva); `provider/config.ts` revalida `provider.id`, `endpointType` y `origin` al construir el proveedor. | `q1ProductionRemediation.test.ts` (R03 PASS): deriva de `canonicalOrigin` y deshabilitación de proveedor mid-lease → HTTP `403`, `signal.aborted === true` y revocación irreversible. Además `q0BrokerContract.test.ts` `A-05.3` detectó y obligó a alinear su fixture `providerId`/`uniqueModelId`/`modelAddress`. |
| **R04** | F4 — Migración legacy nunca ejecutada en producción | **CLOSED** | `CodeCliService.onInit()` dispara `ensureLegacyCredentialsRetired()` (memoizado sobre `retireManagedCliCredentials()`); `CodeCliService.run()` espera su finalización y verifica `assertCliCredentialMigrationNotInProgress()`; `resolveLocalAgentCli()` mantiene la barrera concurrente. | `q1ProductionRemediation.test.ts` (R04 PASS) + `g0Mission024o1Migration.test.ts` (6/6 ejecutables PASS, 1 symlink NOT TESTED). |
| **R05** | F5 — `allowedPaths` globales; Claude pierde `count_tokens` | **CLOSED** | `launchBinding.ts` emite `allowedPaths: [...profile.allowedPaths]` desde `assertCertifiedBrokerCliProfile(cliTool)` (Claude: `['/v1/messages', '/v1/messages/count_tokens']`; Codex: `['/v1/responses']`). | `q1ProductionRemediation.test.ts` (R05 PASS): scopes exactos verificados vía `bindLaunchModel` + `ApiGatewayService.getCredentialScope`. |
| **R06** | F6 — Terminación del proceso hijo no vinculada al lease | **PARTIAL** | `LaunchModelBinding.attachChildProcess` → `lease.attachChildProcess` → `cliLeaseRegistry.attachChildProcess()` (cubre procesos ya terminados). Conectado en `LocalClaudeConnection.ts` envolviendo `createSpawnClaudeCodeProcess(...)` (revoca al salir o fallar `spawn`). Otros runtimes (Codex/ACP/OpenClaw/DSH) quedan pendientes de conectar su handle de spawn. | `q1ProductionRemediation.test.ts` (R06 PASS): proceso hijo real (`spawn` → `SIGTERM`) y proceso ya terminado revocan inmediatamente el lease emitido por `bindLaunchModel`. |
| **R07** | F7 — Discrepancia UI/12 CLIs y consumidores legacy `createScopedCredential` | **PARTIAL** | Se creó `CERTIFIED_CLI_BROKER_TOOLS = { CLAUDE_CODE, OPENAI_CODEX }` en `src/shared/types/codeCli.ts`; `certifiedCliBrokerProfiles.ts` se alinea con él; `useManagedLocalAgentDetails.ts` restringe `showGatewayCard` a `CERTIFIED_CLI_BROKER_TOOLS`. **No** se certificó artificialmente ningún CLI sin evidencia. | `q1ProductionRemediation.test.ts` (R07 PASS); `launchBinding.test.ts`: 6 PASS / 10 FAIL (4 fail-closed esperados para `pi`×2, `opencode`, `cline`; 6 mocks obsoletos de `createScopedCredential`). |
| **R08** | F8 — `maxResponseBytes`, TTL activo y carrera lock/stop | **CLOSED** | `cliLeaseRegistry.ts`: `recordResponseBytes` aborta/revoca al exceder `maxResponseBytes`; timer activo `expiryTimer` (`.unref?.()`) aborta al expirar sin polling. `cliRequestContext.ts`: `enforceCliResponseByteLimit()` envuelve la respuesta con `TransformStream` y libera slot en `flush`/`cancel`. `ApiGatewayService.ts`: `cliLifecycleGeneration` + `cliStopping` revalidan tras `await ensureCliListener()`. | `q1ProductionRemediation.test.ts` (R08 ×2 PASS): corte de stream por `maxResponseBytes`, expiración por timer falso sin `verify()` y rechazo de `issueCliLease` ante `credentialVault.lock()` concurrente. |

## 2. Inventario de los 12 `GATEWAY_CAPABLE_CLI_TOOLS` (R07)

| CLI | Estado broker | UI gateway card | Ruta / nota |
|---|---|---|---|
| `claude-code` | Certificado (piloto) | Habilitada | `bindLaunchModel` → `issueCliLease` (`['/v1/messages', '/v1/messages/count_tokens']`); `nativeBinaryVerified: false` (G2/G5) |
| `openai-codex` | Certificado (piloto) | Habilitada | `bindLaunchModel` → `issueCliLease` (`['/v1/responses']`); `nativeBinaryVerified: false` |
| `opencode` | No certificado | Oculta | Fail-closed en `launchBinding`; requiere evidencia de precedencia |
| `pi` | No certificado | Oculta | Fail-closed en `launchBinding` (2 tests antiguos fallan como esperado) |
| `omp` | No certificado | Oculta | Fail-closed en `launchBinding` |
| `qwen-code` | No certificado | Oculta | Fail-closed en `launchBinding` |
| `kimi-code` | No certificado | Oculta | Fail-closed en `launchBinding` |
| `hermes` | No certificado | Oculta | Fail-closed; gestionado vía `hermes_dashboard.*` |
| `minimax-code` | No certificado | Oculta | Fail-closed en `launchBinding` |
| `antigravity-cli` | No certificado | Oculta | Fail-closed en `launchBinding` |
| `openclaw` | Pendiente migración | Oculta | Sigue usando `createScopedCredential` en `OpenClawService.ts:1219` (fuera de alcance Q11; marcado pendiente) |
| `deepseek-harness` | Pendiente migración | Oculta | Sigue usando `createScopedCredential` en `DeepSeekHarnessService.ts:262` (fuera de alcance Q11; marcado pendiente) |

Nota adicional: `acpLaunch.ts:53` conserva `createScopedCredential` para ACP genérico; su migración al lease `csb-` queda documentada como pendiente.

## 3. Resultados reproducibles

| Suite | Modo | Resultado |
|---|---|---|
| **Gate Q0 + R01–R08** (`q0BrokerContract`, `q0CliBrokerPilots`, `g0Mission024o1Migration`, `q1ProductionRemediation`) | `--project main --maxWorkers=1 --reporter=verbose` | **42 passed \| 1 skipped (43), 0 failed** (`Q1_MISSION_024Q11_TEST_LOG.txt`, exit 0) |
| **109 regresiones** (`auth`, `PdfTranslationService`, `ApiGatewayService`) | `--project main --maxWorkers=4` | **109/109 passed** (exit 0) |
| **`OAuthRuntimeService.test.ts`** | `--project main --maxWorkers=1` | **27/27 passed** (exit 0) |
| **`AiStreamManager` ×3 + `pipeStreamLoop` + `cherryCloudIsolation`** | `--project main --maxWorkers=4` | **235 passed \| 1 skipped (236), 0 failed** (exit 0) |
| **`launchBinding.test.ts`** (diagnóstico) | `--project main --maxWorkers=1` | **6 passed \| 10 failed** (4 fail-closed esperados + 6 mocks obsoletos `createScopedCredential`) |
| **`g0Mission024o1SecretBoundary.test.ts` `-t B-03`** (diagnóstico) | `--project main --maxWorkers=1` | **3 failed** (expectativas Opción B que exigen `IpcError`/retiro de `read_config`/`write_config`/`apply_model_config`/`openclaw.sync_config`; contención material demostrada en R01) |
| **`oxfmt` / `oxlint --threads=4 --deny-warnings`** | 22 archivos tocados | **0 warnings, 0 errors, exit 0** |
| **`pnpm typecheck:node` / `pnpm typecheck:web`** | completo | **exit 0 / exit 0** |

## 4. Clasificación `B-03`, `B-08` symlink y obligaciones pendientes

- **Clasificación Opción B (`G0 B-03`):** los 3 fallos en `g0Mission024o1SecretBoundary.test.ts -t B-03` reflejan el contrato anterior de Opción B (lanzar `IpcError` y eliminar `read_config`/`write_config`/`apply_model_config`). Bajo el Broker aprobado por el propietario, `read_config` y `write_config` se preservan con protección estructurada fail-closed (R01 CLOSED), `apply_model_config` devuelve `{ success: false }`, y `openclaw.sync_config` queda registrado como **pendiente** (R07 PARTIAL).
- **`B-08` symlink:** **NOT TESTED** en este host Windows (`fs.symlinkSync` devuelve `EPERM` sin privilegios de symlink/WSL/Docker). Obligación preservada para runner POSIX o Windows con privilegio de symlinks.
- **Pendientes explícitos (sin declarar aprobados):**
  - R06: cablear `attachChildProcess` en el lanzador de Codex, ACP, OpenClaw y DeepSeek Harness (Claude ya conectado en `LocalClaudeConnection.ts`).
  - R07: migrar `acpLaunch.ts`, `OpenClawService.ts` y `DeepSeekHarnessService.ts` de `createScopedCredential` a `issueCliLease` y actualizar los 6 mocks antiguos de `launchBinding.test.ts` sin certificar CLIs no probados.
  - **Binario nativo real de Claude (`G2/G5`)**, **`CHATSY INDEPENDENCE & SECURITY HARDENING`**, **`CHATSY UPSTREAM GUARD`** y **`G7`** permanecen abiertos y obligatorios PRE-v1.0.0.
