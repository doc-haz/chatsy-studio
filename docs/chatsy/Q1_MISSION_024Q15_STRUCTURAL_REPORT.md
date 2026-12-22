# Q1 — MISIÓN 024-Q15: Structural Security Closure Report (MAGNA)

| Campo | Valor |
|---|---|
| Rama / worktree | `mission024q-diesel-credential-broker` / `C:\Azuara\Chatsy Studio-mission022` |
| Checkpoint productivo Q13 | `c51ba6e667b4f7d8d151885d54108ac1134e54f6` |
| Checkpoint auditoría Q14 (base) | `6a35831e3ded55649684779546c2b811c62b3e5d` |
| Dictamen atendido | `docs/chatsy/DICTAMEN_Q1_MISSION_024Q14_DIESEL.md` (`CCE65439C71C8D4A3F862C9ACB80E1A3DF6DE094CD1DFCAF0402FAAAEA068733`) |
| Log Q14 | `docs/chatsy/Q1_MISSION_024Q14_DIESEL_TEST_LOG.txt` (`DFCB763372B91F655E44330362D6BFE4AC9D2F8D53E88917F2BE2659D59F22B5`) |
| Ascendencia Git | `ANC_Q13_Q14=True` |
| Independencia Cherry | **Cero** imports o dependencias nuevas de Cherry Cloud / CherryIN / Cherry Flash |

## 1. Resumen ejecutivo

Se cerraron estructuralmente los seis ítems autorizados en Q15 (**R01**, **R04**, **R05**, **R06**, **B-08** y regularización documentada de **B-03**), preservando **R02**, **R03**, **R07** y **R08** ya acreditados por DIESEL.

Todas las sondas independientes fallidas de Q14 fueron **reproducidas antes de modificar código productivo** (9/9 FAIL en ejecución previa `BEFORE_EXIT=1`) y convertidas en regresiones permanentes en `src/main/features/apiGateway/__tests__/q15StructuralClosure.test.ts` (**11/11 PASS** tras la corrección).

No se declara aprobado Q1, G2/G5 ni G7; la aprobación definitiva corresponde exclusivamente a DIESEL.

## 2. Matriz de hallazgos (causa raíz, frontera corregida, antes/después)

| ID | Causa raíz | Frontera arquitectónica corregida | Evidencia antes → después | Estado |
|---|---|---|---|---|
| **R01** | Redacción YAML/TOML/dotenv basada en regex por línea (sin soporte multilínea ni re-serialización AST); `write_config` no entraba al parser JSON para arrays raíz `[...]`; comentarios `#` arbitrarios permanecían literales; claves con Unicode invisible (`tok\u200ben`, `max\u200b_tokens`) eludían clasificación. | `src/main/services/cliHost/cliConfigRedaction.ts`: parsers estrictos y re-serialización canónica (`JSON.parse`/`JSON.stringify` para objetos **y** arrays raíz; `yaml` `parseDocument({ strict: true, uniqueKeys: true })` + `stringify`; `smol-toml` `parse`/`stringify`; parser dotenv multilínea estricto con soporte `export`, `'...'`, `"..."`, `` `...` ``). Eliminados todos los comentarios crudos. Clasificación de claves con normalización NFKC y detección por code point de Unicode invisible/bidi/formato/control (cualquier clave con Unicode invisible se clasifica fail-closed como sospechosa, sin honrar allowlist benigna). `max_tokens` legítimo preservado. Formatos desconocidos/ambiguos/malformados fallan cerrados. | 6/6 sondas R01 Q14 + `[R01-ADV]` **FAIL** (`BEFORE_EXIT=1`) → **PASS** (`GATE_Q15_EXIT=0`). | **CLOSED** |
| **R02** | *(Preservado de Q13/Q14)* | `provider/config.ts` compone wrappers con `runWithCliBrokerTransport` sobre `customFetch`→`cliBrokerFetch`; LOCAL AI conserva `grants` LAN y `timeouts`. | `q13AdversarialPreAudit` `[R02]` ×2 PASS; `q1ProductionRemediation` R02 PASS. | **CLOSED** *(preservado)* |
| **R03** | *(Preservado de Q11/Q14)* | `ApiGatewayService.acquireCliLeaseSlot()` + `provider/config.ts` revalidan identidad viva. | `q1ProductionRemediation` R03 PASS; `q0BrokerContract` A-07 PASS. | **CLOSED** *(preservado)* |
| **R04** | `LocalClaudeConnection`→`resolveClaudeLaunch` y `codexLaunch`→`resolveCliProgram` no esperaban la barrera de retiro de credenciales legacy antes de lanzar. | `src/main/ai/runtime/cli/cliProgram.ts`: barrera obligatoria única al inicio de `resolveCliProgram()` (`await codeCliService.ensureLegacyCredentialsRetired()` + `assertCliCredentialMigrationNotInProgress()`), cubriendo Claude, Codex, ACP y lanzamientos CLI desde una sola frontera común (además de `CodeCliService.run()`, `OpenClawService.startGateway()` y `DeepSeekHarnessService.start()`/`prepareAgent()`). | `R04-ADV` verifica que `resolveCliProgram`, `resolveClaudeLaunch` y `resolveCodexLaunch` esperan y rechazan ante migración fallida (**3/3 invocaciones bloqueadas, PASS**). | **CLOSED** |
| **R05** | `ApiGatewayService.issueCliLease()` no validaba `cliTool` ni `allowedPaths`, permitiendo que rutas migradas (`acpLaunch`, `OpenClawService`, `DeepSeekHarnessService`) emitieran leases `csb-` para perfiles no certificados (`junie`, `deepagents`, `openclaw`, `deepseek-harness`). | `src/main/features/apiGateway/ApiGatewayService.ts`: `issueCliLease()` ejecuta **`assertCertifiedBrokerCliProfile(input.cliTool)`** y exige **`input.allowedPaths.every((p) => profile.allowedPaths.includes(p))`** como primera instrucción, antes de comprobar Vault o levantar listener. Ningún llamador (ACP, OpenClaw, DSH, IPC, config persistida, llamada directa o perfil manipulado) puede emitir leases fuera de `CERTIFIED_CLI_BROKER_TOOLS` ni obtener capacidades de otro perfil. | `[R05-ADV]` **FAIL** antes → **PASS** después (`junie`, `deepagents`, `openclaw`, `deepseek-harness`, `unknown-cli`, `CLAUDE-CODE`, `' claude-code'`, `'claude-code '` y escaladas cross-profile rechazados). | **CLOSED** |
| **R06** | `AcpChatGateway.attachChildProcess` carecía de llamador productivo; Codex no conectaba su handle real de proceso al ciclo de vida del lease. | `stdioProcess.ts`: añadido callback `onChildSpawned(child)` ejecutado inmediatamente tras `crossPlatformSpawn`. Conectado en `CodexSessionHost.ts` (`spawnStdio` → `modelBinding.attachChildProcess`, fallback `exit`/`close`/`error`), en `AcpProcess.ts` y en `AcpConnection.ts` (`this.gatewayLease?.attachChildProcess?.(child)`). `cliLeaseRegistry` escucha `exit`, `close` y `error` con limpieza e idempotencia. | `[R06-ADV]` **FAIL** antes → **PASS** después (entrega real del handle en `spawnLocalAgentStdio`, fallo de spawn / `ENOENT` revoca el lease de inmediato). | **CLOSED** |
| **R07** | *(Preservado de Q13/Q14)* | Bypass directo en `openclaw.sync_config` y `deepseek_harness.apply_model`/`start` cerrado en IPC y servicio; 0 usos productivos de `createScopedCredential` en CLI flows. | `q13AdversarialPreAudit` `[R07]` ×2 PASS. | **CLOSED** *(preservado)* |
| **R08** | *(Preservado de Q13/Q14)* | `ReadableStream` explícito con `releaseOnce()` idempotente en los 5 routes. | `q13AdversarialPreAudit` `[Q12-P4]` PASS. | **CLOSED** *(preservado)* |
| **B-08** | `retireManagedCliCredentials.ts` sólo ejecutaba `lstatSync` sobre el archivo final, permitiendo escape mediante Windows directory junction en un ancestro (`home\.claude` → directorio exterior). | `src/main/services/cliHost/retireManagedCliCredentials.ts`: `discoverCandidateFiles()` empareja cada ruta con su `root` autorizado; `assertSafePathChain()` recorre **cada componente** desde `root` hasta el destino rechazando traversal (`..`), `isSymbolicLink()` (archivos, directorios y junctions), y cualquier `realpathSync()` fuera de `realRoot`. Lectura fijada por descriptor (`O_NOFOLLOW` + verificación `dev`/`ino`). Re-verificación antes de temp (`flag: 'wx'`), backup (`flag: 'wx'`), `rename`, rollback y `unlink`. | `[Q14-B08-JUNCTION]` **FAIL** antes (modificaba archivo exterior) → **PASS** después (no leído indebidamente, no modificado, no eliminado, SHA-256 idéntico antes/después, registrado en `manualCleanupRequired`). File-symlink original sigue **`NOT TESTED`** (`EPERM` en este host Windows sin privilegios de symlink). | **CLOSED (junction)** / **`NOT TESTED` (file-symlink EPERM)** |
| **B-03** | Expectativa histórica Opción B (`IpcError`/retiro incluso de `viaGateway: true`), clasificada **C** por DIESEL en Q14. | Regularizada en `g0Mission024o1SecretBoundary.test.ts` #3 conservando **todas** las garantías: verifica `{ success: false }` fail-closed en rutas directas (`openclaw.sync_config` sin `viaGateway`, `deepseek_harness.apply_model` `direct`), cero llamadas a `providerService.getApiKeys`, cero escrituras, cero `createScopedCredential`, cero secretos en respuestas o errores. | `2 passed \| 1 failed` → **`3 passed \| 6 skipped (9)`, `B03_EXIT=0`**. | **REGULARIZED (C)** |

## 3. Cambios justificados en pruebas Q0 existentes (`q0BrokerContract.test.ts`)

Para hacer cumplir estrictamente **R05** dentro de `ApiGatewayService.issueCliLease()` (rechazar `allowedPaths` fuera del perfil certificado):
- **`A-03`:** mantiene la verificación real en `ApiGatewayService` con `claude-code` sobre `['/v1/messages', '/v1/messages/count_tokens']`, añade verificación negativa de que un lease `claude-code` **no** permite `/v1/responses`, y conserva la cobertura de claims multi-protocolo (Anthropic/OpenAI/Gemini) mediante `CliLeaseRegistry.verify`.
- **`A-04`:** emite leases certificados reales (`claude-code` sobre `/v1/messages` + `/v1/messages/count_tokens`, `openai-codex` sobre `/v1/responses`), verifica que `acquireCliLeaseBudget` protege las 3 rutas certificadas, y añade verificación negativa HTTP `403` ante intento cross-profile (`claude-code` → `/v1/chat/completions`).
- **Cero** aserciones de seguridad debilitadas o eliminadas.

## 4. Resultados exactos de la batería obligatoria (secuencial)

| Suite / Verificación | Files | Total | PASS | FAIL | SKIP | Exit |
|---|---:|---:|---:|---:|---:|---:|
| **Gate Q0 + Q11 + Q13 + Q15 + `launchBinding`** (`--maxWorkers=1`) | 7 | 82 | 81 | 0 | 1 | **0** |
| **`g0Mission024o1SecretBoundary.test.ts -t B-03`** (`--maxWorkers=1`) | 1 | 9 | 3 | 0 | 6 | **0** |
| **109 regresiones** (`auth`, `PdfTranslationService`, `ApiGatewayService`) (`--maxWorkers=4`) | 3 | 109 | 109 | 0 | 0 | **0** |
| **`OAuthRuntimeService.test.ts`** (`--maxWorkers=1`) | 1 | 27 | 27 | 0 | 0 | **0** |
| **`AiStreamManager` ×3 + `pipeStreamLoop` + `cherryCloudIsolation`** (`--maxWorkers=4`) | 5 | 236 | 235 | 0 | 1 | **0** |
| **`pnpm typecheck:node`** | — | — | — | — | — | **0** |
| **`pnpm typecheck:web`** | — | — | — | — | — | **0** |
| **`oxfmt --write`** (11 archivos modificados) | — | — | — | — | — | **0** |
| **`oxlint --threads=4 --deny-warnings`** (11 archivos modificados) | — | — | — | — | — | **0** (0 warnings, 0 errors) |
| **`git diff --check`** | — | — | — | — | — | **0** |

Log completo reproducible: `docs/chatsy/Q1_MISSION_024Q15_TEST_LOG.txt`.

## 5. Limitaciones residuales y cambios de funcionalidad

- **Funcionalidad afectada (deliberada por R05):** los perfiles no certificados (`junie`, `deepagents`, `openclaw`, `deepseek-harness`) ya **no** pueden recibir leases `csb-` del Broker hasta superar su propia certificación de precedencia y seguridad. Sus modalidades nativas independientes se preservan.
- **TOCTOU de SO en Windows (B-08):** Windows no ofrece `openat(O_NOFOLLOW)` por handle de directorio padre en Node `fs`. Mitigado mediante recorrido `lstatSync` + `realpathSync` de cada componente, lectura por descriptor fijado (`dev`/`ino`), `flag: 'wx'` en staging y re-verificación antes de cada `rename`/`unlink`/rollback.
- **File-symlink B-08:** permanece **`NOT TESTED`** en este Windows (`EPERM` sin Developer Mode / privilegio de symlink, sin WSL/Docker).
- **Obligaciones abiertas posteriores:** validación con **binario nativo real de Claude (`G2/G5`, `nativeBinaryVerified: false`)**, **`CHATSY INDEPENDENCE & SECURITY HARDENING`**, **`CHATSY UPSTREAM GUARD`** y **`G7` bloqueado**.

## 6. SHA-256 de entregables y archivos clave

| Archivo | SHA-256 |
|---|---|
| `docs/chatsy/Q1_MISSION_024Q15_TEST_LOG.txt` | `25EF6EB65022F42C520CB2CE4654B78229DFA6E1EE51499E209EF6A6B4C7B1A2` |
| `src/main/features/apiGateway/__tests__/q15StructuralClosure.test.ts` | `F77478302B8822214DF5ACAE17308374D3375ADB9831BB89D1EC072D77F7ACFF` |
| `src/main/services/cliHost/cliConfigRedaction.ts` | `046F52B42FFF893D8956BEAEFF72FC54A484C60095D743A005D7B42B0D0FBD25` |
| `src/main/services/cliHost/retireManagedCliCredentials.ts` | `6BD68E28B27EFFFBDCC4B8E0905AE322D7787E76EE94990CF29E59D196DEA839` |
| `src/main/features/apiGateway/ApiGatewayService.ts` | `A715A96E61D01C4220616678170C7D7FD9ABEC73219D8EF8B9658D84977F44ED` |
| `src/main/ai/runtime/cli/cliProgram.ts` | `2A793BC3B1F88EDF77033EB2AB127D3C59492E0C95B3A63D7176933531EBE911` |
| `src/main/ai/runtime/stdioProcess.ts` | `95ECBEC0C660B846986425588B178C06483D9DB71AA7E5F4CA5AA4CCEF252FDA` |
| `src/main/ai/runtime/codex/CodexSessionHost.ts` | `4D0172CB2B056F2A3F303FE0D9DA81F51375135350A084D3C5841CFC47886F8E` |
| `src/main/ai/runtime/acp/AcpProcess.ts` | `073F5EBDE5857B5E7B588686329B72323D4BF96391FCB0D09F89206999E7486B` |
| `src/main/ai/runtime/acp/AcpConnection.ts` | `1478BC99A9B4C8365909C35E630C384423E1C56EA4233800D55767A6B523DF21` |
