# Q0 — MISIÓN 024-Q3: Remediación Conductual del Contrato (MAGNA)

| Campo | Valor |
|---|---|
| Rama | `mission024q-diesel-credential-broker` |
| Checkpoint base | `b8f091daee26d2af95ce68e330ef443027b24864` |
| Dictamen atendido | `docs/chatsy/DICTAMEN_Q0_MISSION_024Q2_DIESEL.md` |
| Alcance | Contrato de aceptación ejecutable Q0 + interfaces normativas para Q1–Q3; **cero cambios productivos** |
| Evidencia histórica preservada | `Q0_MISSION_024Q1_TEST_LOG.txt` y suite G0 (`g0Mission024o1*.test.ts`, `G0_MISSION_024O1_TEST_LOG.txt`, `DICTAMEN_G0_MISSION_024O6_DIESEL.md`) intactos |

## 1. Interfaces contractuales normativas (`tests/helpers/cliBrokerContractQ0.ts`)

Se definieron las interfaces exactas que Q1–Q3 implementarán, junto con cargadores dinámicos que fallan de forma explícita mientras el módulo real no exista y ejecutan las aserciones conductuales en cuanto exista (sin stubs productivos ni mocks de la implementación bajo prueba):

| Módulo esperado (Q1–Q3) | Exportación requerida | Contrato principal |
|---|---|---|
| `src/main/features/apiGateway/cliLeaseRegistry.ts` | `createCliLeaseRegistry` / `CliLeaseRegistry` | `issue`, `verify`, `acquireSlot`, `revoke`, `revokeAll`, `hasRawTokenInMemory?`, `getStatus`; prefijo `csb-`, TTL `<=45m` (`terminal-detached`) / `<=8h` (`managed-child`), reloj controlado `{ now?: () => number }` |
| `src/main/features/apiGateway/cliBrokerFetch.ts` | `cliBrokerFetch` / `createCliBrokerFetch` | Wrapper sobre `localAiFetch` con allowlist de cabeceras upstream, `maxRedirects: 0`, bloqueo de proxy heredado, lock de `canonicalOrigin`, bloqueo DNS rebinding y `AbortSignal` |
| `src/main/features/apiGateway/certifiedCliBrokerProfiles.ts` | `CERTIFIED_BROKER_CLI_PROFILES`, `isCertifiedBrokerCliTool`, `getCertifiedBrokerCliProfile`, `assertCertifiedBrokerCliProfile` | Allowlist efectiva desacoplada de `GATEWAY_CAPABLE_CLI_TOOLS` (12 herramientas) |
| `src/main/services/cliHost/retireManagedCliCredentials.ts` | `retireManagedCliCredentials` (o `default`) | Retiro conservador y atómico de credenciales heredadas sin importarlas como leases |

## 2. Resultado de la suite conductual Q0 (`Q0_MISSION_024Q3_TEST_LOG.txt`)

Comando secuencial: `vitest run --project main --maxWorkers=1 --reporter=verbose --no-color src/main/features/apiGateway/__tests__/q0BrokerContract.test.ts src/main/services/cliHost/__tests__/q0CliBrokerPilots.test.ts`

- **Resultado real:** **24 pruebas: 18 failed, 6 passed, 0 skipped, 0 errores de colección**.
- **Nota sobre conteo respecto a 024-Q2 (17 rojas + 6 verdes):** la prueba adicional #18 corresponde al caso **positivo** separado de `[A-01]` exigido en `DICTAMEN_Q0_MISSION_024Q2_DIESEL.md` (§5.2: demostrar admisión de un `POST /v1/messages` autorizado en el listener loopback real sobre `surface: 'cli'`), que falla legítimamente porque `surface: 'cli'` aún no invoca `isCliBrokerRequest`.
- **Cero falsos positivos ni falsos negativos:** durante la verificación de 024-Q3 se detectaron y corrigieron dos defectos en las pruebas propias antes de sellar el log:
  1. `[A-01]`/`[A-04]`/`[A-06]` enviaban `messages: []`, disparando `422` de `MessagesBodySchema` (`min(1)`) antes de `beforeHandle`; se sustituyó por un mensaje válido y `[A-01]` ahora exige explícitamente `expect(apiGatewayStub.isCliBrokerRequest).toHaveBeenCalled()` y `not.toContain(422)`.
  2. `[A-15 baseline]` pasaba `{ providerId: 'cherryai', id: 'cherryai::x' }` en lugar del modelo por defecto gestionado; se corrigió usando `CHERRYAI_PROVIDER_ID` y `CHERRYAI_DEFAULT_UNIQUE_MODEL_ID` (`cherryai::qwen`).
  3. `[A-12]` agregó una comprobación real de cancelación de stream SSE colgado vía `AbortController`.

## 3. Matriz de cobertura Q0 (`A-01..A-15`, `Q-B*`)

| ID | Archivo | Estado | Comportamiento ejecutado y causa exacta de falla (si aplica) |
|---|---|---|---|
| `A-01` (neg) | `q0BrokerContract.test.ts` | RED | Prueba rutas no inferencia (`/health`, `/`, `/docs`, `/docs/json`, KB, MCP, `/v1/models`), petición sin llave + CORS y bind `0.0.0.0`. Falla porque `surface: 'cli'` expone 6 rutas no permitidas (`GET /health -> 200`, `GET / -> 200`, `GET /v1/knowledge-bases -> 403`, `POST /v1/knowledge-bases/search -> 422`, `GET /v1/mcps -> 403`, `GET /v1/models -> 403`). |
| `A-01` (pos) | `q0BrokerContract.test.ts` | RED | Arranca `ApiGateway` real en `127.0.0.1:0` y envía `POST /v1/messages` válido con `csb-`. Falla porque `isCliBrokerRequest` no es consultado (`expected "vi.fn()" to be called at least once`). |
| `A-02` (registry) | `q0BrokerContract.test.ts` | RED | Valida prefijo `csb-`, entropía `>=256 bits`, ausencia de `setModel`, `Object.isFrozen(claim)`, `hasRawTokenInMemory === false`, manipulación de token y rechazo de tokens ajenos. Falla por ausencia de `cliLeaseRegistry.ts`. |
| `A-02` (isolation) | `q0BrokerContract.test.ts` | RED | Ejecuta `authorizeApiRequest` real cruzando `cs-sk-`, `cs-internal-`, `cs-agent-`, `CV1:`, secreto Vault y `csb-` entre superficies. Falla porque `surface: 'cli'` no rechaza `cs-sk-024N-G` (`expected undefined to be 403`). |
| `A-03` | `q0BrokerContract.test.ts` | RED | Casos positivos Anthropic/OpenAI Chat/OpenAI Responses/Gemini URL y negativos (método incorrecto, ruta incorrecta, modelo distinto, overrides top-level y anidados `providerOptions.baseURL`, `metadata.baseURL`, `extra.proxy`). Falla porque `GET /v1/messages` no falla cerrado en `authorizeCredentialScope` (`expected undefined to be defined`). |
| `A-04` (TTL) | `q0BrokerContract.test.ts` | RED | Reloj controlado `{ now: () => nowMs }`, topes `<=45m` / `<=8h`, validez en `expiresAt - 1`, expiración en `expiresAt + 1` y estado `'expired'`. Falla por ausencia de `cliLeaseRegistry.ts`. |
| `A-04` (cuotas) | `q0BrokerContract.test.ts` | RED | Concurrencia real en `acquireSlot` (`maxConcurrent=2`, `maxRequests=3`, `maxRequestBytes=256`, liberación de slots) e invocación uniforme de `acquireCliLeaseBudget` en `/v1/messages`, `/v1/chat/completions`, `/v1/responses`. Falla por ausencia de `cliLeaseRegistry.ts`. |
| `A-05` | `q0BrokerContract.test.ts` | RED | Stream SSE loopback en vuelo + `credentialVault.lock()` -> `revokeAll`, aborto de `reader.read()` y no resurrección tras `credentialVault.unlock()`. Falla por ausencia de `cliLeaseRegistry.ts`. |
| `A-05` (baseline) | `q0BrokerContract.test.ts` | GREEN | `credentialVault.onChange` emite evento inmediatamente al bloquear el Vault. |
| `A-06` | `q0BrokerContract.test.ts` | RED | Captura `mockMainLoggerService` y cuerpo HTTP real con token `csb-` activo y centinela Vault. Falla por ausencia de `cliLeaseRegistry.ts`. |
| `A-07` | `q0BrokerContract.test.ts` | RED | Congelamiento de `canonicalOrigin` y revocación cuando cambia el origen o se deshabilita proveedor/modelo. Falla por ausencia de `cliLeaseRegistry.ts`. |
| `A-08/A-09/A-10` | `q0BrokerContract.test.ts` | RED | Servidores loopback + trampa `HTTP_PROXY`: allowlist de cabeceras (sin `csb-`, cookies, proxy-auth, forwarding, `x-attacker-header`), 0 hits en redirect 302, 0 hits en proxy, bloqueo de origen distinto antes de conectar y DNS rebinding (1ra pública -> 2da `169.254.169.254`). Falla por ausencia de `cliBrokerFetch.ts`. |
| `A-09` (baseline) | `q0BrokerContract.test.ts` | GREEN | `localAiFetch` con `maxRedirects: 0` bloquea HTTP 302 real (`REDIRECT_BLOCKED`, 0 hits en atacante). |
| `A-08` (baseline) | `q0BrokerContract.test.ts` | GREEN | `localAiFetch` bloquea IP de metadata y respuestas mixtas de DNS rebinding. |
| `A-11` | `q0CliBrokerPilots.test.ts` | RED | Carga perfiles certificados y ejecuta `bindLaunchModel` frente a `ANTHROPIC_BASE_URL`, `ANTHROPIC_API_KEY`, `CLAUDE_CODE_USE_FOUNDRY=1` y `ANTHROPIC_CUSTOM_HEADERS` maliciosos. Falla por ausencia de `certifiedCliBrokerProfiles.ts`. |
| `A-12` | `q0CliBrokerPilots.test.ts` | RED | Streaming SSE real (`thinking_delta`, `input_json_delta`) vía `cliBrokerFetch`, cancelación por `AbortController` y cero fuga de `csb-` hacia upstream. Falla por ausencia de `cliBrokerFetch.ts`. |
| `A-13` | `q0CliBrokerPilots.test.ts` | RED | `bindLaunchModel` con `issueCliLease` rechazado debe fallar cerrado sin fallback a Vault ni `createScopedCredential`. Falla porque actualmente resuelve con `ANTHROPIC_AUTH_TOKEN: "cs-internal-legacy-forbidden"`. |
| `A-14` | `q0CliBrokerPilots.test.ts` | RED | Confirma `GATEWAY_CAPABLE_CLI_TOOLS.size === 12` y exige rechazo de herramienta no certificada vía `certifiedCliBrokerProfiles.ts`. Falla por ausencia de `certifiedCliBrokerProfiles.ts`. |
| `A-15` | `q0CliBrokerPilots.test.ts` | RED | Ejecuta `retireManagedCliCredentials` y verifica en `CliLeaseRegistry.verify` que ni `G0_SENTINEL_SECRET` ni `G0_GATEWAY_KEY` se importen como leases. Falla por ausencia de `retireManagedCliCredentials.ts`. |
| `A-15` (baseline) | `q0CliBrokerPilots.test.ts` | GREEN | `isNonChatModel` bloquea `embedding` e `isGatewayRoutableModel` bloquea `CHERRYAI_DEFAULT_UNIQUE_MODEL_ID` (`cherryai::qwen`). |
| `Q-B04/Q-B11` | `q0CliBrokerPilots.test.ts` | RED | **Positiva + negativa (no manipulable eliminando la función):** exige que `bindLaunchModel` devuelva un binding con `ANTHROPIC_AUTH_TOKEN` prefijado con `csb-`, sin llamar a `createScopedCredential` y sin filtrar secretos. Falla porque el token actual no inicia con `csb-`. |
| `Q-B18` | `q0CliBrokerPilots.test.ts` | RED | Exige retiro de los 5 módulos de hidratación heredados (`configSecrets.ts`, `effectiveDestinations.ts`, `cliConfigParser.ts`, `originPolicy.ts`, `managedConfig.ts`) e importa realmente los 4 conversores de mensajes (`Anthropic`, `OpenAi`, `OpenAiResponses`, `Gemini`). Falla porque los 5 módulos heredados siguen presentes. |
| `Q-B15` (baseline) | `q0CliBrokerPilots.test.ts` | GREEN | Preserva rutas IPC públicas de gateway (`api_gateway.start/stop/restart/models`) y defaults (`enabled: false`, `api_key: null`). |
| `Q-B16` (baseline) | `q0CliBrokerPilots.test.ts` | GREEN | `localAiFetch` bloquea esquema `file:///etc/passwd` con `LocalAiTransportError` (`POLICY_BLOCKED`). |

## 4. Regresiones obligatorias y contrato G0 preservado

| Suite | Comando / Modo | Resultado |
|---|---|---|
| `src/main/features/apiGateway/middleware/__tests__/auth.test.ts` | `--project main --maxWorkers=4` | **23/23 passed** |
| `src/main/services/__tests__/PdfTranslationService.test.ts` | `--project main --maxWorkers=4` | **39/39 passed** |
| `src/main/features/apiGateway/__tests__/ApiGatewayService.test.ts` | `--project main --maxWorkers=4` | **47/47 passed** |
| **Total regresiones obligatorias** | secuencial | **109/109 passed** |
| `src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts` | `--project main --maxWorkers=1` | **7/7 failed** (todas estrictamente por ausencia de `retireManagedCliCredentials.ts`; sin errores de colección) |

## 5. Condiciones obligatorias preservadas

- **Binario nativo real de Claude (`B-12` / `024M-02` / `A-11`):** la prueba con el binario nativo real de Claude frente a `.claude/settings.json` malicioso permanece como condición obligatoria de salida de **G2 y G5** (no sustituible por simulación en Node).
- **Seis mejoras arquitectónicas aprobadas en 024-Q2:** conservadas íntegramente sin rediseño.
- **Límites respetados:** cero cambios productivos, Q1 no iniciado, componentes congelados sin tocar, sin nuevos worktrees, sin push, ZIP ni publicación.

## 6. Verificaciones de calidad

- `pnpm exec oxfmt` (3 archivos Q0): **exit 0**.
- `pnpm exec oxlint --threads=4 --deny-warnings` (archivos Q0; nota: `tests/helpers/` está fuera de la configuración activa de oxlint): **0 warnings, 0 errors, exit 0**.
- `pnpm typecheck:node`: **exit 0**.
- `pnpm typecheck:web`: **exit 0**.
