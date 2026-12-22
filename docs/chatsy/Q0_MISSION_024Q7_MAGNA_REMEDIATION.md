# Q0 — MISIÓN 024-Q7: Cierre del Bloqueador Residual A-05 (MAGNA)

| Campo | Valor |
|---|---|
| Rama | `mission024q-diesel-credential-broker` |
| Checkpoint base | `af16233b24837b89e63e4b11c0c657266d5a2a54` |
| Dictamen atendido | `docs/chatsy/DICTAMEN_Q0_MISSION_024Q6_DIESEL.md` |
| Alcance | Cierre exclusivo de `Q4-B1 / A-05`; `Q4-B2..Q4-B5` intactos; **cero cambios productivos** |
| Evidencia preservada | `Q0_MISSION_024Q1_TEST_LOG.txt`, `Q0_MISSION_024Q3_TEST_LOG.txt`, `Q0_MISSION_024Q5_TEST_LOG.txt` y suite G0 sin cambios |

## 1. Aclaración arquitectónica: estado de `CherryCloudService`

1. **¿Activo o heredado?** Código heredado **aislado y desactivado**. En el commit `3cf9134f2b` (*"fix(v0.1.2): isolate Cherry Cloud and harden network and packaging"*), `CherryCloudService`, `CherryCloudNotificationService` y `OfficialRelayAccessService` fueron retirados de `services` en `src/main/core/application/serviceRegistry.ts` y mantenidos solo como tipos bajo `DisabledLegacyServiceRegistry`.
2. **¿Se inicializa al arrancar?** **No.** `serviceList = Object.values(services)` no incluye `CherryCloudService`; `Application.registerAll()` no lo registra ni lo instancia.
3. **¿Puede realizar conexiones externas?** Mientras no se registre/instancie, **no**. Su código fuente heredado permanece en disco (`src/main/services/cherryCloud/`) con referencias residuales a `net.fetch` (`https://cloud.cherryai.com` / `.cn`) y `shell.openExternal(...)`; `@cherryinternal/accounts-portal` ya fue retirado de `package.json`.
4. **¿Dependencias con `ApiGatewayService` y `AiStreamManager`?** Ninguna con `AiStreamManager`. Con `ApiGatewayService` únicamente: (a) llamada unidireccional inalcanzable `application.get('ApiGatewayService').start()` en `CherryCloudService.ts:642`, y (b) lectura defensiva `application.getExisting('CherryCloudService')` en `src/main/features/apiGateway/utils/models.ts:53`, que devuelve `undefined` (`new Set()` vacío).
5. **¿Rama antigua o actual?** Permanece físicamente aislado en la rama actual (`mission024q-diesel-credential-broker`) junto con `cherryCloudIsolation.test.ts`. No se eliminó código en Q7.

**Resultado:** El nuevo Credential Broker y la prueba `A-05.3` tienen **cero dependencia funcional** de `CherryCloudService`, `CherryCloudStatus`, CherryIN o Cherry Flash.

## 2. Matriz de los cuatro eventos de cancelación activa (`A-05`)

Todos los casos usan un upstream loopback SSE controlado (`createControlledSseUpstream()`), un `ApiGatewayService` real (`BaseService.resetInstances()` + `_doInit()`), un `AiStreamManager` simulado exclusivamente como frontera externa conectada al upstream loopback real (emitiendo `{ type: 'text-delta', id: 'txt-1', delta: 'chunk-1' }` y abortando el `fetch` al recibir `abort(streamId)`), sincronización determinista con `withTimeout(..., 3_000)` sin sleeps arbitrarios, **cero** `AbortController` o `credentialVault.onChange` registrados por la prueba y **cero** llamadas directas a `revokeAllCliLeases`.

| Caso | Evento ejercido | Precondición verificada | Aserciones obligatorias tras el evento | Estado actual (Q0) |
|---|---|---|---|---|
| **`A-05.1`** | `credentialVault.lock()` real | Primer chunk `chunk-1` recibido por el gateway y `upstream.isOpen() === true` | `issued.signal.aborted === true`, lector SSE terminado, `upstream.closed` resuelto e `isOpen() === false`, `isCliBrokerRequest === false`, rechazo HTTP (`401`/`403`) y no resurrección tras `credentialVault.unlock()` | RED legítima: faltan métodos CLI en `ApiGatewayService` real |
| **`A-05.2`** | `await gatewayService._doStop()` real | Primer chunk `chunk-1` recibido y `upstream.isOpen() === true` | Misma verificación completa + no resurrección tras `await gatewayService._doInit()` | RED legítima: faltan métodos CLI en `ApiGatewayService` real |
| **`A-05.3`** | `await oauthRuntime.logout(OPENAI_CODEX_PROVIDER_ID)` (servicio activo `OAuthRuntimeService`, independiente de Cherry Cloud; solo se stubbea `tokenStore.clear`) | Primer chunk `chunk-1` recibido y `upstream.isOpen() === true` | Misma verificación completa + no resurrección; cero dependencia de `CherryCloudService` y cero llamada directa a `revokeAllCliLeases` | RED legítima: faltan métodos CLI en `ApiGatewayService` real |
| **`A-05.4`** | Terminación real de proceso hijo (`node:child_process.spawn` → `child.kill('SIGTERM')`, vinculado vía `childProcess: child` en `CliLeaseIssueInput`) | Primer chunk `chunk-1` recibido y `upstream.isOpen() === true` | Espera determinista del evento `exit`, misma verificación completa + no resurrección tras crear un proceso hijo de reemplazo; limpieza garantizada (`SIGKILL` en `finally`) | RED legítima: faltan métodos CLI en `ApiGatewayService` real |

Nota: el contrato previo de `Q4-B2`, `Q4-B3`, `Q4-B4` y `Q4-B5` permanece sin cambios.

## 3. Gate unificado Q0 (`docs/chatsy/Q0_MISSION_024Q7_TEST_LOG.txt`)

Comando canónico único (3 archivos, secuencial):

```text
vitest run --project main --maxWorkers=1 --reporter=verbose --no-color \
  src/main/features/apiGateway/__tests__/q0BrokerContract.test.ts \
  src/main/services/cliHost/__tests__/q0CliBrokerPilots.test.ts \
  src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts
```

- **Resultado real:** **34 pruebas: 28 failed, 6 passed, 0 skipped, 0 errores de colección**
  - `q0BrokerContract.test.ts`: 14 failed | 3 passed (`[A-05 baseline]`, `[A-09 baseline]`, `[A-08 baseline]`)
  - `q0CliBrokerPilots.test.ts`: 7 failed | 3 passed (`[A-15 baseline]`, `[Q-B15 baseline]`, `[Q-B16 baseline]`)
  - `g0Mission024o1Migration.test.ts`: 7 failed | 0 passed (todas por ausencia de `retireManagedCliCredentials.ts`)

## 4. Regresiones obligatorias (109/109) y calidad

- `auth.test.ts`: **23/23 passed**
- `PdfTranslationService.test.ts`: **39/39 passed**
- `ApiGatewayService.test.ts`: **47/47 passed**
- **Total:** **109/109 passed** (`--project main --maxWorkers=4`, exit 0)
- `pnpm exec oxfmt` (2 archivos modificados): **exit 0**
- `pnpm exec oxlint --threads=4 --deny-warnings`: **0 warnings, 0 errors, exit 0**
- `pnpm typecheck:node` y `pnpm typecheck:web`: **exit 0**
- **Binario nativo real de Claude (`B-12` / `024M-02` / `A-11`):** permanece como condición obligatoria de salida de **G2 y G5**.
