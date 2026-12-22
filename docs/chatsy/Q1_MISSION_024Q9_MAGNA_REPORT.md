# Q1 — MISIÓN 024-Q9: Implementación del CHATSY Credential Broker (MAGNA)

| Campo | Valor |
|---|---|
| Rama | `mission024q-diesel-credential-broker` |
| Checkpoint base (Q0 APPROVED) | `eb41d0bf0f74b8ea3b622a4be3601fe1612c9b49` |
| Dictamen habilitante | `docs/chatsy/DICTAMEN_Q0_MISSION_024Q8_DIESEL.md` |
| Alcance | Implementación completa Q1 sobre `ApiGatewayService` existente, sin push, ZIP, publicación ni activación |
| Independencia tecnológica | **Cero** dependencias nuevas de `CherryCloudService`, `CherryCloudStatus`, CherryIN o Cherry Flash |

## 1. Módulos implementados y retirados

### Nuevos módulos productivos

- `src/main/features/apiGateway/cliLeaseRegistry.ts`: registro de leases `csb-` aleatorios (256 bits vía `crypto.randomBytes(32).toString('base64url')`), almacenamiento **solo por hash SHA-256**, comparación `timingSafeEqual`, claims congelados (`Object.freeze`) sin `setModel`, topes duros de TTL (`<=45m` terminal / `<=8h` hijo), validación allowlist consciente del protocolo (Anthropic, OpenAI, Responses, Gemini URL, GrokBuild) rechazando overrides anidados, cuotas concurrentes (`maxConcurrent`, `maxRequests`, `maxRequestBytes`, `maxResponseBytes`), `canonicalOrigin` congelado, revocación por proceso hijo (`childProcess.once('exit')`), `hasRawTokenInMemory()` obligatorio y `revokeByProvider()`/`revokeAll()`.
- `src/main/features/apiGateway/cliBrokerFetch.ts`: wrapper endurecido sobre `localAiFetch` con lock de `canonicalOrigin` previo a conectar, allowlist de cabeceras upstream (conserva credenciales sintéticas de main y elimina incondicionalmente `csb-`, cookies, forwarding, `proxy-authorization` y cabeceras desconocidas), `maxRedirects: 0`, bypass de proxy de entorno, `lookup` con detección de DNS rebinding y propagación de `AbortSignal`.
- `src/main/features/apiGateway/certifiedCliBrokerProfiles.ts`: allowlist efectiva desacoplada de `GATEWAY_CAPABLE_CLI_TOOLS` (solo `CodeCli.CLAUDE_CODE` y `CodeCli.OPENAI_CODEX`, con `precedenceCertified: true` y `nativeBinaryVerified: false` hasta G2/G5).
- `src/main/features/apiGateway/cliRequestContext.ts`: contexto `WeakMap<Request, ...>` atómico con `takeCliRequestContext(request)` (corrige una carrera detectada por `A-05` donde liberar antes de leer `signal` perdía la señal de aborto del lease).
- `src/main/services/cliHost/retireManagedCliCredentials.ts`: migrador conservador y atómico para los 23 `FileConfiguredCli` (detección de JSON inválido/llaves duplicadas/TOML parcial/YAML inválido, rechazo de symlinks, rollback atómico vía `.bak` + `rename` con fallback exacto, idempotencia, restauración de `snow`/`glm` desde `cherryPrevious`/`cherry_previous`, limpieza de `openclaw.gateway.auth.token` legacy, aviso de rotación sin fugas, mutex concurrente + `assertCliCredentialMigrationNotInProgress()`).

### Integración en módulos existentes

- `src/main/features/apiGateway/middleware/auth.ts`: superficie `'cli'`, aislamiento estricto de prefijo `csb-` entre superficies y validación allowlist `validateCliRequestScope` en `authorizeCredentialScope`.
- `src/main/features/apiGateway/server.ts` y `bindError.ts`: bind exclusivamente loopback en `surface: 'cli'` (rechaza `0.0.0.0`).
- `src/main/features/apiGateway/app.ts`: app aislada para `surface: 'cli'` (sin CORS, `/health`, `/`, `/docs`, `remoteRoutes`, `knowledgeRoutes`, `mcpRoutes` ni `/v1/models`); monta únicamente las 5 rutas de inferencia bajo guard y presupuesto por lease.
- `src/main/features/apiGateway/ApiGatewayService.ts`: instancia `cliLeaseRegistry` y listener loopback `cli`; suscribe `credentialVault.onChange` (bloqueo) y `OAuthRuntimeService.onSessionCleared` (logout independiente de Cherry Cloud); revoca en `onStop()`; expone `issueCliLease`, `isCliBrokerRequest`, `getCredentialScope`, `getCliLeaseSignal`, `acquireCliLeaseBudget`, `revokeCliLease`, `revokeAllCliLeases`.
- `src/main/features/apiGateway/routes/{messages,chat,responses,gemini,grokBuild}.ts`: usan `takeCliRequestContext(request)` propagando la señal combinada (`AbortSignal.any([request.signal, lease.signal])`) y el `release` de cuota hasta cierre/aborto de `processMessage`.
- `src/main/services/oauth/runtime/OAuthRuntimeService.ts`: añade evento `onSessionCleared` basado en `Set` (sin depender de `Emitter` mockeado en tests existentes) disparado al concluir `clearSession()`.
- `src/main/ai/runtime/cli/launchBinding.ts`: sustituye `createScopedCredential` por `issueCliLease` con fail-closed y validación `assertCertifiedBrokerCliProfile(cliTool)`; preserva bindings Claude Code y OpenAI Codex.
- `src/main/services/localRuntime/localAgentCli.ts`: llama a `assertCliCredentialMigrationNotInProgress()` desde el barrel `@main/services/cliHost` antes de resolver un lanzamiento concurrente durante migración (`B-14`).
- `src/main/services/cliHost/index.ts` y `src/main/ipc/handlers/codeCli.ts`: retiran las exportaciones/llamadas legacy de hidratación (`hydrateCliConfigWriteFiles`, `redactCliConfigReadFiles`, `applyManagedModelConfig`).

### Módulos heredados retirados (`git rm`)

- `src/main/services/cliHost/{configSecrets,effectiveDestinations,cliConfigParser,originPolicy,managedConfig}.ts`
- `src/main/services/cliHost/__tests__/configSecrets{,.adversarial,.legitimate}.test.ts`

### Cambio mínimo en prueba Q0 (únicamente fixture externo de datos)

- `src/main/features/apiGateway/__tests__/q0BrokerContract.test.ts`: dentro de `runWithControlledSse` se agregaron spies únicamente sobre `providerService.getByProviderId` y `modelService.list` (capa de datos externa) para que `prepareGatewayMessage` real resuelva `deepseek:deepseek-chat` en `A-05.1..A-05.4`. **Ninguna aserción, expectativa ni contrato Q0 fue debilitado o modificado.**

## 2. Matriz de cumplimiento Q1 (1–14)

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 1 | Registro seguro de leases efímeros | OK | `cliLeaseRegistry.ts` |
| 2 | Tokens `csb-` aleatorios almacenados por hash | OK | `A-02` (`hasRawTokenInMemory === false`, SHA-256 + `timingSafeEqual`) |
| 3 | Binding inmutable de sesión, CLI, proveedor, modelo, destino y operaciones | OK | `A-03`, `A-07`, `Object.freeze` sin `setModel` |
| 4 | TTL, cuotas, concurrencia y revocación | OK | `A-04` (5 rutas + reloj controlado + concurrencia) |
| 5 | Superficie CLI aislada sobre `ApiGatewayService` | OK | `A-01` (loopback, 0 rutas extra, 0 CORS) |
| 6 | Autenticación y autorización reales en main | OK | `A-01`, `A-02`, `A-03`, `A-06` (post-auth redaction) |
| 7 | Transporte upstream seguro sobre infraestructura existente | OK | `cliBrokerFetch.ts` sobre `localAiFetch` (`A-08..A-10`, `A-12`) |
| 8 | Credenciales reales exclusivamente en main/Vault | OK | `A-08`, `A-11`, `A-12`, `Q-B04/Q-B11` |
| 9 | Preservación de streaming, herramientas y fidelidad de protocolo | OK | `A-12` (SSE, tool, imagen, `count_tokens`, `AnthropicMessageConverter`, cancelación) |
| 10 | Perfiles certificados Claude Code y OpenAI Codex | OK | `certifiedCliBrokerProfiles.ts`, `A-11`, `A-14` |
| 11 | Migración segura de credenciales y configs legacy | OK | `retireManagedCliCredentials.ts`, `A-15`, `B-07..B-14` |
| 12 | Revocación efectiva en Vault lock, stop, logout e hijo | OK | `A-05.1..A-05.4` (stream SSE real cerrado y sin resurrección) |
| 13 | Conservación de autenticación nativa independiente | OK | `B-09` (`CLI_OWN_LOGIN_PROVIDER_ID`), `Q-B15` |
| 14 | Sin fallback silencioso, expansión ni redirecciones inseguras | OK | `A-09`, `A-13`, `A-14` |

## 3. Resultados reproducibles

| Suite / Verificación | Comando / Modo | Resultado |
|---|---|---|
| **Gate unificado Q0** (`q0BrokerContract`, `q0CliBrokerPilots`, `g0Mission024o1Migration`) | `--project main --maxWorkers=1 --reporter=verbose` | **33 passed \| 1 skipped (34), 0 failed** (`Q1_MISSION_024Q9_TEST_LOG.txt`, exit 0) |
| **Regresiones obligatorias** (`auth`, `PdfTranslationService`, `ApiGatewayService`) | `--project main --maxWorkers=4` | **109/109 passed** (23 + 39 + 47, exit 0) |
| **`OAuthRuntimeService.test.ts`** | `--project main --maxWorkers=1` | **27/27 passed** (exit 0) |
| **`AiStreamManager` (3) + `pipeStreamLoop` + `cherryCloudIsolation`** | `--project main --maxWorkers=4` | **5/5 archivos verdes** (exit 0; el único fallo en la corrida conjunta anterior fue `OAuthRuntimeService.test.ts`, luego corregido y verificado 27/27) |
| **`oxfmt` / `oxlint --threads=4 --deny-warnings`** | archivos Q1 modificados | **0 warnings, 0 errors** (exit 0) |
| **`pnpm typecheck:node` / `pnpm typecheck:web`** | completo | **exit 0 / exit 0** |

### Nota transparente sobre el único `skipped` en el gate Q0

En este host Windows sin privilegio de creación de enlaces simbólicos (`EPERM`), `[B-08] refuses to follow a symlinked config file outside the allowed root` ejecuta `context.skip('Windows host lacks symlink creation privilege (EPERM); covered on POSIX runners')` — comportamiento original del test G0 aprobado. **33/33** pruebas ejecutables en este host pasan en verde; el caso symlink queda pendiente de runner POSIX/admin.

## 4. Riesgos residuales y condiciones obligatorias

- **Binario nativo real de Claude (`B-12` / `024M-02` / `A-11`):** sigue siendo condición obligatoria de salida de **G2 y G5** (`.claude/settings.json` malicioso); `nativeBinaryVerified` permanece en `false`.
- **Deuda técnica obligatoria PRE-v1.0.0:** eliminación integral de servicios propietarios heredados de Cherry (`CherryCloudService`, `CherryCloudStatus`, CherryIN, Cherry Flash) y `CHATSY UPSTREAM GUARD`.
- **Symlink `B-08`:** validar en runner POSIX o Windows con privilegio de symlinks.
- **Límites respetados:** sin push, ZIP, publicación ni activación productiva.
