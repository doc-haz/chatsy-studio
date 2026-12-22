# Q1 — MISIÓN 024-Q13: Remediación Integral de Seguridad y Pre-Auditoría Adversarial (MAGNA)

| Campo | Valor |
|---|---|
| Rama / worktree | `mission024q-diesel-credential-broker` / `C:\Azuara\Chatsy Studio-mission022` |
| Checkpoint productivo Q11 | `1f0292d9bd71880d7507512091033ec8255908de` |
| Checkpoint de auditoría Q12 | `a850505430b516c95c4d54a1e3d73e496f811d31` |
| Dictamen atendido | `docs/chatsy/DICTAMEN_Q1_MISSION_024Q12_DIESEL.md` |
| SHA-256 verificado del dictamen Q12 | `B6CF5F1ACBEBCC9B54CF662046A762556DD7DA33B269C5EAD11F2E1D04356696` |
| Ascendencia Git | `ANC_Q11_Q12=True` |
| Independencia Cherry | **Cero** imports o dependencias nuevas de `CherryCloudService`, `CherryCloudStatus`, CherryIN o Cherry Flash |

## 1. Resumen ejecutivo

Se remediaron integralmente los seis bloqueadores residuales de Q12 (**R07**, **R01**, **R04**, **R02**, **R06**, **R08**), preservando **R03** y **R05** ya verificados por DIESEL. Se reprodujeron y convirtieron en pruebas permanentes de regresión las **cuatro sondas independientes de Q12** junto con variantes adversariales adicionales en `src/main/features/apiGateway/__tests__/q13AdversarialPreAudit.test.ts`.

No se declara aprobado Q1, G2/G5 ni G7; la aprobación definitiva corresponde exclusivamente a DIESEL.

## 2. Matriz R01–R08 (estado, rutas productivas y evidencia)

| ID | Estado | Ruta productiva y cadena real | Corrección de clase aplicada en Q13 | Evidencia reproducible |
|---|---|---|---|---|
| **R01** | **CLOSED** | `src/main/ipc/handlers/codeCli.ts` → `@main/services/cliHost` → `cliConfigRedaction.ts` | Lexer consciente de strings para comentarios JSONC (`//` y `/* */`), fallo cerrado ante comentarios sin cerrar, serialización JSON estructurada sin re-adjuntar comentarios crudos, clasificación normalizada (camelCase/snake/kebab/dotted) que incluye `token`/`botToken`/`jwt`/`Basic`/claves anidadas/arrays (preservando allowlist benigna como `max_tokens`), decodificación `\uXXXX` en detección de llaves duplicadas y scrub de comentarios `#` en YAML/TOML/ENV. | `q13AdversarialPreAudit.test.ts`: `[Q12-P1]`, `[Q12-P2]`, `[Q12-P3]`, `[R01]` PASS; `q1ProductionRemediation.test.ts` R01 ×2 PASS; `g0Mission024o1SecretBoundary.test.ts` B-03 #1 y #2 PASS. |
| **R02** | **CLOSED** | Rutas gateway → `runWithCliBrokerTransport` → `src/main/ai/provider/config.ts` → wrappers de proveedor (`buildCodexFetch`, `buildGrokCliFetch`, Doubao, DashScope, Azure, LM Studio Anthropic) → `customFetch.ts` → `cliBrokerFetch.ts` | Ya no sobrescribe wrappers específicos de proveedor: los envuelve con `runWithCliBrokerTransport(effectiveBrokerScope, ...)` para mantener `AsyncLocalStorage` activo hasta `customFetch` → `cliBrokerFetch`. Para LOCAL AI, reemplaza `localAiFetch` por `cliBrokerFetch` preservando `grants` LAN y `timeouts`. | `q13AdversarialPreAudit.test.ts`: `[R02]` Codex OAuth (Bearer OAuth + `store:false` + cero fuga `csb-`) y `[R02]` `customFetch` (0 hits en redirect 302) PASS; `q1ProductionRemediation.test.ts` R02 PASS. |
| **R03** | **CLOSED** *(preservado)* | `ApiGatewayService.acquireCliLeaseSlot()` → `resolveLiveLeaseTarget()` → `cliLeaseRegistry.verify()` y revalidación en `config.ts`. | Preservado sin cambios regresivos. | `q1ProductionRemediation.test.ts` R03 PASS; `q0BrokerContract.test.ts` A-07 PASS. |
| **R04** | **CLOSED** | `CodeCliService.onInit()` / `run()`, `OpenClawService.startGateway()`, `DeepSeekHarnessService.start()` / `prepareAgent()`, `acpLaunch.prepareAcpChatLaunch()`, `localAgentCli.resolveLocalAgentCli()`. | `CodeCliService.ensureLegacyCredentialsRetired()` ahora **re-lanza errores** (fail-closed) y limpia el memo en fallo para permitir reintento tras reparación; `onInit()` atrapa sólo para evitar unhandled rejection en arranque. Las rutas alternativas OpenClaw, DSH, ACP y `localAgentCli` ejecutan la misma barrera antes de lanzar. | `q13AdversarialPreAudit.test.ts`: `[R04]` PASS (propagación de error, bloqueo de `CodeCliService.run()` y reintento posterior); `g0Mission024o1Migration.test.ts`: 6/6 ejecutables PASS (1 symlink `NOT TESTED`). |
| **R05** | **CLOSED** *(preservado)* | `launchBinding.ts` emite `allowedPaths` desde `certifiedCliBrokerProfiles.ts`. | Preservado sin cambios regresivos (Claude: `/v1/messages`, `/v1/messages/count_tokens`; Codex: `/v1/responses`). `nativeBinaryVerified: false` permanece obligación G2/G5. | `q1ProductionRemediation.test.ts` R05 PASS; `q0CliBrokerPilots.test.ts` A-11/A-12/A-14 PASS. |
| **R06** | **CLOSED** *(ver nota de runtimes)* | `cliLeaseRegistry.attachChildToRecord()` + `LocalClaudeConnection.ts` + `OpenClawService.startAndWaitForGateway()` + `DeepSeekHarnessService.spawnAndWaitForReady()` + `acpLaunch.ts` (`AcpChatGateway.attachChildProcess`). | `cliLeaseRegistry` escucha **`exit`, `close` y `error`** (limpiando los 3 listeners e invocando revocación idempotente). `LocalClaudeConnection`, `OpenClawService` y `DeepSeekHarnessService` enlazan el handle real del hijo y además registran fallback en `exit`/`close`/`error`. Nota: `AcpConnection` mantiene `attachChildProcess` expuesto en `AcpChatGateway` cuando el spawn lo provee. | `q13AdversarialPreAudit.test.ts`: `[R06]` spawn real de binario inexistente (`error: ENOENT` + `close`, **sin `exit`**) revoca inmediatamente; `[R06]` `close` + `error` tardío idempotentes PASS; `q1ProductionRemediation.test.ts` R06 PASS. |
| **R07** | **CLOSED** | `ipc/handlers/openclaw.ts`, `ipc/handlers/deepSeekHarness.ts`, `OpenClawService.ts`, `DeepSeekHarnessService.ts`, `acpLaunch.ts`, `useLocalAgentModelSelection.ts`. | **Doble capa fail-closed** (IPC y servicio) para `openclaw.sync_config` sin `viaGateway`, `deepseek_harness.apply_model` modo `direct` y `deepseek_harness.start` modo `direct`. Eliminados `resolveSyncConfig`, `resolveSyncApiKey`, `gatewayModelAddress`, `toOpenClawProviderType`, `ensureSyncProviderSupported`, `syncConfig`/`resolveProjection` directos y toda llamada a `providerService.getApiKeys` en `DeepSeekHarnessService`. Migrados ACP, OpenClaw y DSH de `createScopedCredential` a `issueCliLease` `csb-` (DSH usa `setModel: () => false` por claim inmutable). `pruneScopedGatewayModels` también poda prefijo `csb-`. `useLocalAgentModelSelection.ts` restringe `gatewayAtLaunch` y `managedDeepSeekHarness` a `CERTIFIED_CLI_BROKER_TOOLS`. | `git grep createScopedCredential` en `src/main/ai/`, `OpenClawService.ts` y `deepSeekHarness/`: **0 usos productivos** (sólo `PdfTranslationService.ts` interno). `q13AdversarialPreAudit.test.ts`: `[R07]` ×2 PASS. `launchBinding.test.ts`: **16/16 PASS** (4 no certificados validados fail-closed; 6 mocks actualizados a `issueCliLease`). |
| **R08** | **CLOSED** | `cliRequestContext.enforceCliResponseByteLimit()` + 5 rutas (`messages`, `chat`, `responses`, `gemini`, `grokBuild`). | Reemplazo de `pipeThrough(TransformStream)` por `ReadableStream` explícito con `releaseOnce()` idempotente ejecutado en: fin normal, error de body upstream, corte por `maxResponseBytes`, `cancel()` del cliente y respuesta con body `null` (204). Cuando `!recordResponseBytes` (peticiones internas), el caller mantiene propiedad de `release` para evitar liberación prematura. Las 5 rutas liberan el slot en `catch` si `processMessage` lanza antes de devolver `Response`. | `q13AdversarialPreAudit.test.ts`: `[Q12-P4]` (`maxConcurrent: 1`, error upstream, body `null`, `cancel()`, fin normal + doble `release()`) PASS; `q1ProductionRemediation.test.ts` R08 ×2 PASS. |

## 3. Resultados reproducibles (secuencial, máx. 4 workers / 4 threads)

| Suite | Modo | Resultado |
|---|---|---|
| **Gate Q0 + Q11 + Q13 + `launchBinding`** (`q0BrokerContract`, `q0CliBrokerPilots`, `g0Mission024o1Migration`, `q1ProductionRemediation`, `q13AdversarialPreAudit`, `launchBinding`) | `--project main --maxWorkers=1 --reporter=verbose` | **6/6 files, 70 passed \| 1 skipped (71), 0 failed** (`GATE_Q13_EXIT=0`, log: `docs/chatsy/Q1_MISSION_024Q13_TEST_LOG.txt`) |
| **109 regresiones obligatorias** (`auth`, `PdfTranslationService`, `ApiGatewayService`) | `--project main --maxWorkers=4` | **3/3 files, 109/109 passed** (`R109_EXIT=0`) |
| **`OAuthRuntimeService.test.ts`** | `--project main --maxWorkers=1` | **1/1 file, 27/27 passed** (`OAUTH_EXIT=0`) |
| **`AiStreamManager` ×3 + `pipeStreamLoop` + `cherryCloudIsolation`** | `--project main --maxWorkers=4` | **5/5 files, 235 passed \| 1 skipped (236), 0 failed** (`STREAM_EXIT=0`) |
| **`g0Mission024o1SecretBoundary.test.ts -t B-03`** | `--project main --maxWorkers=1` | **2 passed \| 1 failed \| 6 skipped** (ver §4) |
| **`oxfmt --write` / `--check`** | 24 archivos tocados | **0 errores (`OXFMT_EXIT=0`)** |
| **`oxlint --threads=4 --deny-warnings`** | 24 archivos tocados | **0 warnings, 0 errors (`OXLINT_EXIT=0`)** |
| **`pnpm typecheck:node`** | completo | **exit 0 (`TC_NODE_EXIT=0`)** |
| **`pnpm typecheck:web`** | completo | **exit 0 (`TC_WEB_EXIT=0`)** |

## 4. Clasificación transparente de pruebas históricas y pendientes

- **`launchBinding.test.ts` (16/16 PASS):**
  - Las 4 pruebas que fallaban en Q11/Q12 (`pi-acp` ×2, `cline`, `opencode`) ahora verifican el rechazo **fail-closed** real exigido por `A-14` (`assertCertifiedBrokerCliProfile`) sin emitir lease ni mutar archivos del usuario. No se certificó artificialmente ningún CLI sin evidencia.
  - Los 6 mocks obsoletos de `createScopedCredential` fueron migrados al contrato `issueCliLease` (`csb-`, `revoke`, `attachChildProcess`) aprobado en Q0.
- **`g0Mission024o1SecretBoundary.test.ts -t B-03` (2 PASS / 1 FAIL):**
  - `#1` (`apply_model_config` / `write_config`): **PASS** (contención material verificada, cero escrituras, cero secretos).
  - `#2` (`read_config`): **PASS** (redacción estructurada verificada, centinela ausente).
  - `#3` (`leaves legacy CLI sync, gateway and terminal APIs unreachable`): el único fallo refleja la expectativa histórica de Opción B (exigir `IpcError` y eliminar incluso `viaGateway: true` / `deepseek_harness.start` / `ai.local_agents.select_model`). Bajo la arquitectura Credential Broker aprobada por el propietario, los modos directos (`!viaGateway`, `mode: 'direct'`) fallan cerrados con `{ success: false }` en IPC y servicio, y los flujos gateway operan mediante leases `csb-`. No se debilitó ni eliminó este test histórico.
- **`[B-08]` symlink:** **NOT TESTED** en este host Windows (`EPERM` sin privilegio de symlinks, sin WSL/Docker). Obligación preservada para entorno compatible.
- **Obligaciones abiertas PRE-v1.0.0 / posteriores:**
  - Validación con el **binario nativo real de Claude** (`G2/G5`, `nativeBinaryVerified: false`).
  - `CHATSY INDEPENDENCE & SECURITY HARDENING` (retiro integral de código heredado deshabilitado de CherryCloud).
  - `CHATSY UPSTREAM GUARD`.
  - `G7` permanece bloqueado.
  - Nota menor residual: `OpenClawService.syncProviderConfig` sigue existiendo como método público para sus unit tests heredados en `OpenClawService.test.ts`, pero no tiene **ningún** invocador productivo en `src/main` ni ruta IPC alcanzable.

## 5. Instrucciones mínimas de reproducción para DIESEL

```powershell
Set-Location "C:\Azuara\Chatsy Studio-mission022"
pnpm exec vitest run --project main --maxWorkers=1 --reporter=verbose `
  src/main/features/apiGateway/__tests__/q0BrokerContract.test.ts `
  src/main/services/cliHost/__tests__/q0CliBrokerPilots.test.ts `
  src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts `
  src/main/features/apiGateway/__tests__/q1ProductionRemediation.test.ts `
  src/main/features/apiGateway/__tests__/q13AdversarialPreAudit.test.ts `
  src/main/ai/runtime/cli/__tests__/launchBinding.test.ts
```

## 6. SHA-256 de entregables y archivos clave

| Archivo | SHA-256 |
|---|---|
| `docs/chatsy/Q1_MISSION_024Q13_TEST_LOG.txt` | `25CAC0B1482588F15E688F715DDF3C9D23F35BC84B5DB579A7FB230614F86BD1` |
| `src/main/features/apiGateway/__tests__/q13AdversarialPreAudit.test.ts` | `B47179D160BA5D7D938A3B52CEBFECE6F172345EFAA68C684B8BEC87CDF81195` |
| `src/main/services/cliHost/cliConfigRedaction.ts` | `6C2D47CF06A062CAEC184903D6A7A23078356804E69F3E8E0CA061B491418027` |
| `src/main/features/apiGateway/cliRequestContext.ts` | `2780A0D647410E806D640FB67B9F144468712A99CB03F0DFB7E983BC578B9695` |
| `src/main/features/apiGateway/cliLeaseRegistry.ts` | `31A55C13F84985515B0D53D4C9CBB5A41CBC63A7185E2DCB58393B8A273C312E` |
| `src/main/features/apiGateway/cliBrokerTransportContext.ts` | `5D0BFEC8C662A8F407E67717E89C8A4AF5ABEB0C75C86C501471B24B48403B57` |
| `src/main/ai/provider/config.ts` | `7B0CCB3DC7CC5D41F6E84572F82615A9578A81CB0C5A6753DD6DB5289E630ACD` |
| `src/main/services/OpenClawService.ts` | `64CCEF9A6733D3998E99361DB8169CD385A0CCDDEF8567CAA6F66636A48DACB7` |
| `src/main/services/deepSeekHarness/DeepSeekHarnessService.ts` | `12F6A4F833E57BD7ADD2140D3F54CB93FED98E91C1D790BE1D247D3B8737BB23` |
| `src/main/ai/runtime/acp/acpLaunch.ts` | `53C01B5E84B0F4AC41FD176043DFC2E478603A4DFBC879EFD8CC49DE11E177F5` |
