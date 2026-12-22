# Q0 — MISIÓN 024-Q5: Cierre de los Cinco Bloqueadores Q4 (MAGNA)

| Campo | Valor |
|---|---|
| Rama | `mission024q-diesel-credential-broker` |
| Checkpoint base | `9569e444f1e122a438ee788b28d7aa2e13dba4b0` |
| Dictamen atendido | `docs/chatsy/DICTAMEN_Q0_MISSION_024Q4_DIESEL.md` |
| Alcance | Cierre exclusivo de `Q4-B1..Q4-B5`; **cero cambios productivos** |
| Evidencia preservada | `Q0_MISSION_024Q1_TEST_LOG.txt`, `Q0_MISSION_024Q3_TEST_LOG.txt` y suite G0 intactos |

## 1. Matriz de cierre de los cinco bloqueadores

| Bloqueador | Corrección aplicada | Estado en gate Q0 |
|---|---|---|
| **Q4-B1 (`A-05`)** — Integración real del Vault | Se eliminaron el `credentialVault.onChange(...)` y el puente manual `lease.signal -> controller.abort()` registrados por la prueba. Ahora se instancia el **`ApiGatewayService` real** (`new ApiGatewayService()` + `BaseService.resetInstances()` + `_doInit()`), se obtiene la interfaz real mediante `requireRealCliBrokerService(gatewayService)` y se ejercen: `credentialVault.lock()` (con stream en vuelo por el listener loopback real) → no resurrección tras `unlock()`, `revokeAllCliLeases('logout')` y `_doStop()`. | RED legítima: `Real ApiGatewayService is missing required CLI broker methods (Q1–Q3): issueCliLease, isCliBrokerRequest, acquireCliLeaseBudget, revokeCliLease, revokeAllCliLeases` |
| **Q4-B2 (`A-01`, `A-04`, `A-06`)** — Eliminación de stubs del servicio | Se eliminó el `apiGatewayStub` completo en `q0BrokerContract.test.ts`; solo se simulan servicios hermanos externos (`PreferenceService`, `CacheService`, `RemoteAccessService`, `AgentSessionRuntimeService`). `[A-01]` usa `issueCliLease` real y `vi.spyOn(broker, 'isCliBrokerRequest')`. `[A-03]` usa `issueCliLease` real y `authorizeCredentialScope` real. `[A-04]` usa `vi.spyOn(broker, 'acquireCliLeaseBudget')` cubriendo las **5 rutas de inferencia**: `/v1/messages`, `/v1/chat/completions`, `/v1/responses`, `/v1beta/models/deepseek:deepseek-chat:generateContent` y `/v1/agents/grok-build/session-summary/chat/completions`. `[A-06]` autentica con un lease real, exige `status` fuera de `[401, 403]` (error post-guard) y valida redacción en logs y cuerpo HTTP. | RED legítima en las 4 pruebas por ausencia de los métodos reales en `ApiGatewayService` (y rutas no permitidas en `A-01` neg, `cliLeaseRegistry.ts` en `A-04`) |
| **Q4-B3 (`A-15`)** — Migración efectiva en el mismo gate | `[A-15]` ahora siembra un archivo real `.claude/settings.json` con `G0_SENTINEL_SECRET`, `theme: 'dark'` y `KEEP_ENV: 'user-value'` dentro de `tempDir`, ejecuta `migrate()` y exige que el centinela se elimine y los datos legítimos se preserven (un migrador vacío falla). Además, las **7 pruebas** de `g0Mission024o1Migration.test.ts` quedan integradas dentro del **mismo comando único de gate Q0**. | RED legítima: `[A-15]` + las 7 pruebas G0 fallan por ausencia de `retireManagedCliCredentials.ts` |
| **Q4-B4 (`A-14`)** — Miembros reales no certificados | `[A-14]` ahora prueba miembros reales de `GATEWAY_CAPABLE_CLI_TOOLS` (`CodeCli.QWEN_CODE`, `CodeCli.HERMES`, `CodeCli.OPEN_CODE`) exigiendo `has === true`, `isCertified === false` y que `assertCertified` lance; comprueba que al menos un miembro real del conjunto quede rechazado y verifica coherencia de `precedenceCertified === true` y `typeof nativeBinaryVerified === 'boolean'` para `CodeCli.CLAUDE_CODE` y `CodeCli.OPENAI_CODEX`. | RED legítima por ausencia de `certifiedCliBrokerProfiles.ts` |
| **Q4-B5 (`A-02`, `A-08`, `A-11`, `A-12`)** — Cobertura positiva y hash obligatorio | `[A-02]` convierte `hasRawTokenInMemory(token: string): boolean` en método **obligatorio** de `CliLeaseRegistryContract` (sin `?`). `[A-08]` valida **simultáneamente** que el credencial sintético de main (`Authorization: Bearer sk-main-upstream-synthetic-024q5` y, en segunda llamada, `x-api-key: sk-main-anthropic-synthetic-024q5`) **sí llega** al upstream mientras `csb-` y cabeceras del cliente se eliminan. `[A-11]` ejerce `bindLaunchModel` para **Claude Code y Codex** (`presetId: 'codex'`, `-c` overrides y variables envenenadas). `[A-12]` ejecuta `new AnthropicMessageConverter().toUIMessages(...)` y `.toAiSdkTools(...)` con imagen+tool, verifica `x-api-key` sintético upstream, `POST /v1/messages/count_tokens`, SSE y cancelación por `AbortController`. | RED legítima por ausencia de `cliLeaseRegistry.ts`, `cliBrokerFetch.ts` y `certifiedCliBrokerProfiles.ts` |

## 2. Gate unificado Q0 (`docs/chatsy/Q0_MISSION_024Q5_TEST_LOG.txt`)

Comando canónico único (3 archivos, ejecución secuencial):

```text
vitest run --project main --maxWorkers=1 --reporter=verbose --no-color \
  src/main/features/apiGateway/__tests__/q0BrokerContract.test.ts \
  src/main/services/cliHost/__tests__/q0CliBrokerPilots.test.ts \
  src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts
```

- **Resultado real:** **31 pruebas: 25 failed, 6 passed, 0 skipped, 0 errores de colección**
  - `q0BrokerContract.test.ts`: 11 failed | 3 passed (`[A-05 baseline]`, `[A-09 baseline]`, `[A-08 baseline]`)
  - `q0CliBrokerPilots.test.ts`: 7 failed | 3 passed (`[A-15 baseline]`, `[Q-B15 baseline]`, `[Q-B16 baseline]`)
  - `g0Mission024o1Migration.test.ts`: 7 failed | 0 passed (todas por ausencia de `retireManagedCliCredentials.ts`)

## 3. Regresiones obligatorias (109/109)

Comando secuencial: `vitest run --project main --maxWorkers=4 --no-color src/main/features/apiGateway/middleware/__tests__/auth.test.ts src/main/services/__tests__/PdfTranslationService.test.ts src/main/features/apiGateway/__tests__/ApiGatewayService.test.ts`

- `auth.test.ts`: **23/23 passed**
- `PdfTranslationService.test.ts`: **39/39 passed**
- `ApiGatewayService.test.ts`: **47/47 passed**
- **Total:** **109/109 passed** (exit 0)

## 4. Calidad y condiciones obligatorias

- `pnpm exec oxfmt` (3 archivos Q0): **exit 0**.
- `pnpm exec oxlint --threads=4 --deny-warnings` (`q0BrokerContract.test.ts`, `q0CliBrokerPilots.test.ts`): **0 warnings, 0 errors, exit 0**.
- `pnpm typecheck:node`: **exit 0**.
- `pnpm typecheck:web`: **exit 0**.
- **Binario nativo real de Claude (`B-12` / `024M-02` / `A-11`):** permanece como condición obligatoria de salida de **G2 y G5**.
- **Límites respetados:** cero cambios productivos, Q1 no iniciado, sin nuevos worktrees, sin push, ZIP ni publicación.
