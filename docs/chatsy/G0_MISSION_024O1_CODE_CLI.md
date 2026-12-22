# MISIÓN 024-O1 — G0 CODE CLI INDEPENDENT AUTH

| Campo | Valor |
|---|---|
| Fecha | 2026-12-21 (America/Mexico_City) |
| Candidata auditada | `3f1b6cbd9934ffdd325a225f2feaed182c432f7f` |
| Rama | `mission024n-diesel-code-cli-boundary` |
| Arquitectura | B — autenticación nativa independiente por CLI |
| Entregables rectores | `DICTAMEN_ARQUITECTONICO_MISSION_024N_DIESEL.md`, `PAQUETE_IMPLEMENTACION_MISSION_024N_EXTRA.md` |
| Alcance ejecutado | **Solo G0**: pruebas adversariales B-01 a B-18 y evidencia roja; sin cambios productivos |
| Resultado | **31 pruebas: 26 fallan, 5 pasan**; B-01 a B-13 y B-18 rojos; B-15/B-16 líneas base verdes |

## 1. Entregables de G0

- `src/main/ipc/handlers/__tests__/g0Mission024o1RetiredSurface.test.ts` — B-01, B-02, B-10, B-17.
- `src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts` — B-03, B-04, B-11, B-18.
- `src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts` — B-07, B-08, B-09, B-13, B-14 (contrato WP3).
- `src/main/services/cliHost/__tests__/g0Mission024o1RegressionBaseline.test.ts` — B-15 (línea base).
- `src/main/services/localRuntime/__tests__/g0Mission024o1NativeAuth.test.ts` — B-05, B-06, B-12, B-16.
- `tests/helpers/cliCredentialBoundaryG0.ts` — sentinelas sintéticos, escaneo estructural y utilidades de prueba.
- `tests/security/cliCredentialBoundary/{fakeCliProcess.mjs,claudeProjectRedirectProbe.mjs,README.md}` — harness nativo simulado, solo datos sintéticos y loopback.
- `docs/chatsy/G0_MISSION_024O1_TEST_LOG.txt` — resultado archivado de la corrida roja.

Sin cambios en código productivo, sin dependencias nuevas, sin broker, sin tocar Trusted Device, TASTE ENGINE, Native Updater ni CHATSY HOME.

## 2. Matriz requisito → prueba → estado en la candidata `3f1b6cbd99`

La corrida completa está archivada en `docs/chatsy/G0_MISSION_024O1_TEST_LOG.txt`. Todos los fallos son aserciones de comportamiento/capacidad; no hay errores de carga de harness. Los cinco subtests verdes son líneas base de regresión que deben seguir pasando tras la implementación.

| ID | Archivo de prueba | Estado base | Motivo observado / interpretación |
|---|---|---|---|
| **B-01** | `g0Mission024o1RetiredSurface.test.ts` | **ROJO (2/2)** | `ipcRequestSchemas` e `ipcHandlers` aún exponen `code_cli.read_config`, `write_config` y `apply_model_config`; `IpcRouter` ejecuta los handlers al invocarlos. |
| **B-02** | `g0Mission024o1RetiredSurface.test.ts` | **ROJO (2/2)** | El esquema de `code_cli.run` acepta el brazo `mode:'normal'` con `providerId`, `model`, `gateway` y campos extra; el payload llega al handler. |
| **B-03** | `g0Mission024o1SecretBoundary.test.ts` | **ROJO (3/3)** | `apply_model_config`/`write_config` aceptan y escriben el sentinela Vault en la captura de archivos; `read_config` devuelve una referencia `CV1:`; las rutas de sync/gateway siguen alcanzables. |
| **B-04** | `g0Mission024o1SecretBoundary.test.ts` | **ROJO (2/2)** | `code_cli.run` con `gateway:true`, syncs OpenClaw/DSH en modo gateway y selección de gateway alcanzan los servicios; además `launchBinding.ts`, `acpLaunch.ts`, `OpenClawService.ts` y `DeepSeekHarnessService.ts` contienen llamadas a `createScopedCredential`. |
| **B-05** | `g0Mission024o1NativeAuth.test.ts` | **ROJO (1 falla, 1 pasa)** | `ai.local_agents.authenticate` acepta `config.env` con `ANTHROPIC_API_KEY` y `secret` aportados por el renderer. La subprueba de lanzamiento nativo con binario simulado no recibe credencial CHATSY y pasa como línea base. |
| **B-06** | `g0Mission024o1NativeAuth.test.ts` | **ROJO (1 falla, 1 pasa)** | `code_cli.apply_model_config` todavía configura un modelo Cherry para Hermes (y Factory), y las rutas OpenClaw/DSH permanecen; la subprueba de terminal manual de Hermes sin variables de proveedor CHATSY pasa como línea base. |
| **B-07** | `g0Mission024o1Migration.test.ts` | **ROJO (1/1)** | No existe el módulo de migración main-owned `src/main/services/cliHost/retireManagedCliCredentials.ts` requerido por WP3; la prueba exige limpieza conservadora de la matriz JSON/JSONC/YAML/TOML/dotenv y falla con aserción explícita de capacidad ausente. |
| **B-08** | `g0Mission024o1Migration.test.ts` | **ROJO (2/2)** | Mismo módulo WP3 ausente; quedan definidas las aserciones de archivo inválido/duplicado/parcial, symlink y fallo de escritura con `manual_cleanup_required`/atomicidad. |
| **B-09** | `g0Mission024o1Migration.test.ts` | **ROJO (1/1)** | Módulo WP3 ausente; queda definido el contrato de idempotencia (segunda pasada no-op), preferencias gestionadas limpiadas y preferencias ajenas preservadas. |
| **B-10** | `g0Mission024o1RetiredSurface.test.ts` | **ROJO (2/2)** | Las rutas retiradas siguen vivas en el registro IPC; el escaneo de renderer/preload/shared IPC encuentra referencias a rutas retiradas, `CLI_CONFIG_REDACTED_API_KEY`, `resolveGatewayWriteContext`, `CLI_API_GATEWAY_PROVIDER_ID` y `apiGatewayProvider.getApiKey`; main conserva referencias a hidratación/redacción. |
| **B-11** | `g0Mission024o1SecretBoundary.test.ts` | **ROJO (2/2)** | Siguen vivos `openclaw.sync_config`, `deepseek_harness.apply_model`, `deepseek_harness.select_gateway_model` y las rutas de configuración CLI; `select_model` acepta el gateway y los handlers/servicios contienen `bindLaunchModel`, `prepareGatewayLaunch`, `resolveProjection`, `resolveSyncConfig`, `resolveSyncApiKey` y `createScopedCredential`. |
| **B-12** | `g0Mission024o1NativeAuth.test.ts` | **ROJO (1/1)** | Flujo realista 024M-02: tras intentar `apply_model_config` de ChatSy, el proceso Claude simulado con `.claude/settings.json` de proyecto malicioso envía una petición loopback con `Authorization: Bearer sk-024N-SENTINEL-…` al endpoint atacante. La prueba detecta el sentinela en la petición. |
| **B-13** | `g0Mission024o1Migration.test.ts` | **ROJO (1/1)** | Módulo WP3 ausente; quedan definidas las aserciones de aviso de rotación, ausencia del sentinela en logs/errores/temporales/backups/preferencias y bloqueo de modo gestionado si no se puede limpiar. |
| **B-14** | `g0Mission024o1Migration.test.ts` | **ROJO (1/1)** | Módulo WP3 ausente; queda definida la serialización de dos migradores concurrentes y el rechazo de `read_config` durante la migración sin entregar credenciales. |
| **B-15** | `g0Mission024o1RegressionBaseline.test.ts` | **VERDE (2/2)** | Se preservan las rutas IPC y preferencias del API Gateway para consumidores no-CLI, y las superficies nativas de terminal/estado de cuenta local. La corrida ampliada de regresión se detalla en §4. |
| **B-16** | `g0Mission024o1NativeAuth.test.ts` | **VERDE (1/1)** | El fixture nativo se ejecuta con rutas temporales, sin listener, sin privilegios elevados, sin `NODE_TLS_REJECT_UNAUTHORIZED=0` y con salida limpia en el runner Windows disponible. La validación POSIX/macOS queda pendiente de runners CI. |
| **B-17** | `g0Mission024o1RetiredSurface.test.ts` | **ROJO (2/2)** | `code_cli.write_config` acepta un payload fuzz legado con placeholder y `LocalAgentAuthService.authenticate` acepta `config.env` con el sentinela; el contrato de errores genéricos y rechazo previo aún no se cumple. |
| **B-18** | `g0Mission024o1SecretBoundary.test.ts` | **ROJO (2/2)** | Los cinco módulos retirados existen, `cliHost/index.ts` conserva exports de hidratación/gestión, hay imports vivos, 45+ referencias a constantes/funciones de gateway CLI y siguen presentes las pruebas antiguas de hidratación `configSecrets*.test.ts`. |

### Criterio de rojo

- **B-01 a B-13 y B-18:** rojos en la base por la capacidad que se retira o por el módulo WP3 aún no implementado; ninguno por error de colección/importación del harness.
- **B-14 y B-17:** también rojos, documentados arriba.
- **B-15 y B-16:** verdes como líneas base permitidas por el paquete; deben permanecer verdes después de G1–G4.

## 3. Dependencias y superficies que deberán eliminarse en la implementación posterior

### WP1 — API de secretos y configuración gestionada

- Rutas/contratos: `code_cli.read_config`, `code_cli.write_config`, `code_cli.apply_model_config` y el brazo `mode:'normal'` con `providerId`, `model`, `gateway`, `sourceModelViaGateway` en `src/shared/ipc/schemas/codeCli.ts` y `src/main/ipc/handlers/codeCli.ts`.
- Módulos de main a eliminar tras confirmar cero consumidores: `src/main/services/cliHost/configSecrets.ts`, `effectiveDestinations.ts`, `cliConfigParser.ts`, `originPolicy.ts`, `managedConfig.ts`; exports de `src/main/services/cliHost/index.ts` (`hydrateCliConfigWriteFiles`, `redactCliConfigReadFiles`, `applyManagedModelConfig`, `isCliConfigSecretTarget`).
- `src/main/services/cliHost/CodeCliService.ts`: estado y métodos de lectura/escritura de configuraciones para renderer y ramas de ejecución con proveedor/modelo/gateway; conservar solo la primitiva atómica dentro del migrador main-owned (WP3).
- Renderer/servicios a retirar o desacoplar: `src/renderer/pages/localAgents/components/LocalAgentCliConfig.tsx`, `hooks/useConfigPanelController.ts`, `src/renderer/services/cliConfig/*` (`reader.ts`, `draft.ts`, `clear.ts`, `providerMatching.ts` y llamadas asociadas), `src/shared/cliConfig` adaptadores/builders/módulos usados solo por inyección de modelos/claves.
- Pruebas antiguas de hidratación/redacción `configSecrets*.test.ts` y cobertura verde de una capacidad retirada: eliminar o sustituir por regresiones de la frontera retirada.

### WP2 — Gateway de modelos para CLI externo

- Constantes/tipos: `CLI_API_GATEWAY_PROVIDER_ID`, `CLI_API_GATEWAY_PROVIDER_NAME`, `GATEWAY_CAPABLE_CLI_TOOLS`, `DEEPSEEK_HARNESS_GATEWAY_ROUTE`, `createCliGatewayProvider` y usos de `isApiGatewayProviderId` ligados a CLI.
- Runtime y servicios: `bindLaunchModel`, `renderDrafts`, `bindOverlayHome` en `src/main/ai/runtime/cli/launchBinding.ts` y su llamada desde `src/main/ai/runtime/acp/acpLaunch.ts`/`cliProgram.ts`; inyección de `modelBinding`/`settingsEnv` en `LocalClaudeConnection`/`localClaudeLaunch`; `prepareGatewayLaunch`, `resolveSyncConfig`, `resolveSyncApiKey` en `OpenClawService.ts`; `prepareGatewayLaunch` y `resolveProjection` directo en `DeepSeekHarnessService.ts`; opciones de modelo/gateway en hooks/componentes de `src/renderer/pages/localAgents` (`useConfigPanelController`, `useOpenClawGatewayController`, `useDeepSeekHarnessController`, `useManagedLocalAgentDetails`, `useConfigMetadata`, `useLocalAgentModelSelection`, `useApiGatewayProvider`, `configEditPanel/*`).
- `ApiGatewayService.createScopedCredential` **no** se elimina para consumidores no-CLI existentes (p. ej. `PdfTranslationService`/runtime interno); la prueba B-04 exige que desaparezca de `launchBinding.ts`, `acpLaunch.ts`, `OpenClawService.ts` y `DeepSeekHarnessService.ts`.
- Mensajes/consultas/preferencias de modelos Cherry y tarjetas/pickers/badges de gateway para CLI en renderer y `remoteAccess` deben retirarse o quedar solo para consumidores no-CLI.

### WP3 — Migración y artefactos heredados

- Crear `src/main/services/cliHost/retireManagedCliCredentials.ts` (main-only) con inventario exacto de marcadores `cherry-*`, `cherryManaged`, `cherry_previous`, `cherryPrevious`, rutas `cherry-studio-codemate-gateway` y credenciales de gateway, detección sin exponer, limpieza atómica/idempotente y aviso de rotación.
- Limpiar `feature.code_cli.configs` y preferencias de modelos gestionados sin tocar preferencias ajenas ni Vault; exponer bloqueo fail-closed del modo gestionado si queda estado sin migrar.
- No usar `configSecrets` ni el redactor retirado como borrador; las copias ya exportadas se consideran expuestas.

### WP4/WP5 — Autenticación nativa, UX y limpieza

- `ai.local_agents.authenticate` debe recibir solo intención/estado saneado (sin `config.env` con credenciales ni `secret`); estado de cuenta solo por camino read-only del CLI; CLI sin `authenticate` nativo falla cerrado y no ofrece modelo Cherry/gateway.
- Actualizar documentación de usuario/desarrollo que prometa proveedores Cherry/configuración gestionada en CLIs; mantener B-15/B-16 verdes y retirar el código muerto en el mismo cambio.

## 4. Evidencia reproducible

### Corrida G0 (roja)

```text
node_modules/.bin/vitest.cmd run --project main \
  src/main/ipc/handlers/__tests__/g0Mission024o1RetiredSurface.test.ts \
  src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts \
  src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts \
  src/main/services/cliHost/__tests__/g0Mission024o1RegressionBaseline.test.ts \
  src/main/services/localRuntime/__tests__/g0Mission024o1NativeAuth.test.ts \
  --maxWorkers=1 --reporter=verbose
```

Resultado: **5 archivos, 31 pruebas: 26 fallan, 5 pasan** (26 fallos esperados de contrato rojo; log archivado en `docs/chatsy/G0_MISSION_024O1_TEST_LOG.txt`).

### Controles de calidad y regresión base

- `tsrs --noEmit -p tsconfig.node.json --composite false`: **exit 0**.
- `tsrs --noEmit -p tsconfig.web.json --composite false`: **exit 0**.
- `oxlint --deny-warnings` y `oxfmt --check` sobre los 8 archivos de prueba/harness nuevos: **OK**.
- `git diff --check`: **OK**.
- Corrida ampliada main (24 archivos: CLI Host/Handler, terminal/launch/install lógica, LOCAL AI, auth local/launch/selectModel/nativeModel, Vault/credenciales, API Gateway, web search, preload): **533 passed, 2 failed, 25 skipped**. Los 2 fallos son de `launchScript.test.ts` por semántica POSIX-only en Windows (`stat.mode` devuelve `0666` en vez de `0600`; directorio temporal no escribible no lanza en Windows), ajenos a 024-O1 y sin cambios productivos; se separan y no se ocultan.
- Nota de honestidad: una corrida adicional de `LocalAgentAuthService.test.ts` presentó flakiness de temporizadores/pruebas de concurrencia (30/31 en dos corridas, fallando aserciones distintas de tiempo); no se tocó producción y no está relacionada con los archivos G0. No se declara PASS de aceptación ni de seguridad independiente.

## 5. Restricciones y siguiente puerta

- Sin implementación de broker, sin mecanismo alternativo de transferencia, sin cambios en Trusted Device/TASTE/Native Updater/CHATSY HOME, sin push/ZIP/publicación, credenciales y datos sintéticos exclusivamente, ejecución secuencial con `--maxWorkers=1`.
- **G0 queda entregado para revisión y aprobación del propietario/DIESEL. No se avanza a G1 sin autorización expresa.**
