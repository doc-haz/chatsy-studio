# Q1 — MISIÓN 024-Q15-N: PREAUDITORÍA ADVERSARIAL PARALELA (NOVA)

| Campo | Valor |
|---|---|
| Misión | `024-Q15-N` — Parallel Security Pre-Audit |
| Agente | NOVA |
| Implementador principal | MAGNA |
| Auditor final independiente | TAKESHIRO DIESEL |
| Fecha | 2026-12-22 |
| Checkpoint auditado | `6a35831e3ded55649684779546c2b811c62b3e5d` (Q14) |
| Base de auditoría Q13 | `c51ba6e667b4f7d8d151885d54108ac1134e54f6` |
| Rama | `mission024q-diesel-credential-broker` |
| Worktree de MAGNA | `C:\Azuara\Chatsy Studio-mission022` (no modificado) |
| Dictamen de referencia | `docs/chatsy/DICTAMEN_Q1_MISSION_024Q14_DIESEL.md` |
| Log de referencia | `docs/chatsy/Q1_MISSION_024Q14_DIESEL_TEST_LOG.txt` |
| Estado de Q1 | **NO ELEGIBLE** — preauditoría; no aprueba Q1, G2/G5 ni G7 |
| Carácter | READ-ONLY / PARALELO / ADVERSARIAL — primera pasada sobre Q14 |

## TL;DR

La auditoría adversarial paralela sobre el checkpoint Q14 confirma que **los seis frentes abiertos por DIESEL siguen abiertos** y añade variantes nuevas dentro de las mismas clases:

- **R01 (ALTA, bloqueante):** la redacción y el guard de escritura siguen siendo eludibles. Además de los seis bypasses de DIESEL, se reprodujeron fugas en YAML en línea siguiente / flow / claves duplicadas, TOML inline table, dotenv con clave entrecomillada, claves `to-ken`, `tok.en`, `token1`, `tokens`, Unicode invisible/fullwidth/combining mark, contenedores secretos anidados en escritura y archivos de extensión desconocida. **No es un problema de listas de ejemplos: es el parser/clasificador.**
- **R04 (ALTA, bloqueante):** la barrera no está centralizada. `resolveCliProgram` no la aplica, por lo que caen Claude, Codex, probes, `AcpManagement`, `acpDriver` (cuenta/login) y los servicios WebUI. Además, `localAgentCli.openLocalAgentTerminal` retorna antes de la barrera en login `terminal-method`, `CodeCliService.openTerminal` no la aplica, `HermesDashboardService.start` lanza Hermes sin barrera y `OpenClawService.startGateway` ejecuta preflight/validación antes de la barrera.
- **R05 (ALTA, bloqueante):** `ApiGatewayService.issueCliLease` no valida certificación ni `allowedPaths`; el registry acepta cualquier `cliTool` y emite `csb-` (sonda ejecutada con `junie`, `deepagents`, `openclaw`, `deepseek-harness`, `acp`). Siguen emitiéndose leases fuera de `CERTIFIED_CLI_BROKER_TOOLS`; además `config.presetId` se usa como identidad de `cliTool` sin mapeo a perfil certificado.
- **R06 (ALTA, bloqueante):** ACP y Codex siguen sin asociar el handle real del proceso al lease. En ACP, `prepareAcpChatLaunch` además descarta `attachChildProcess` al agregar los leases y `AcpProcess` no expone el `ChildProcess`; en Codex `modelBinding` se tipa solo como `{dispose}`. La revocación indirecta por cierre de stdio existe, pero no satisface la exigencia de vínculo directo y deja ventanas frágiles. Los leases `terminal-detached` no tienen revocación por salida y permanecen hasta 45 min o hasta cierre de la app.
- **B-08 (ALTA, bloqueante — prioridad especial):** confirmado el bypass de junction en ancestro. Se añaden: nombres temporales/backup predecibles (`${filePath}.chatsy-retire-${pid}.tmp/.bak`) escritos sin `O_EXCL`, backup con el contenido original (secretos legados) en disco con modo por umask, TOCTOU entre validación y escritura/rename, y redirección de escritura/borrado en `configWriter` al seguir symlinks/junctions sin contención. En Windows, Node puro solo alcanza mitigación parcial; se requiere API de handles nativa o eliminar la escritura automática (fail-closed read-only).
- **B-03 (clasificación C confirmada):** la expectativa histórica de `IpcError` es incompatible con el contrato Q0 de fallo cerrado estructurado. Las aserciones de no fuga/no escritura de #1 y #2 se preservan. #3 sigue abortando en el primer intento, por lo que deja de ejecutar el resto de los casos; la adaptación debe ser caso por caso y **sin debilitar** no fuga, no escritura ni no invocación de servicios legados.

**Ningún frente se considera cerrado por esta preauditoría. No se aprueba Q1, G2/G5 ni G7. Esta pasada no sustituye la auditoría independiente de TAKESHIRO DIESEL.**

## 1. Notificación inmediata de hallazgos bloqueantes (COMMAND → MAGNA)

1. **R01:** `redactCliConfigFilesForRenderer` / `assertNoSecretsForCliConfigWrite` (`src/main/services/cliHost/cliConfigRedaction.ts`) requieren reemplazo estructural por parser/clasificador normalizado. Ver §3 y sondas ejecutadas.
2. **R05:** añadir validación fail-closed de certificación dentro de `ApiGatewayService.issueCliLease` (antes de `ensureCliListener`/Vault) y restringir `allowedPaths` al perfil certificado; revisar caso por caso ACP (`junie`, `deepagents`), OpenClaw y DeepSeek Harness. Ver §5.
3. **R04:** centralizar la barrera en `resolveCliProgram` y aplicarla además en `CodeCliService.openTerminal`/`openLocalAgentTerminal`, `HermesDashboardService.start` y al inicio de `OpenClawService.startGateway` (hoy el preflight corre antes). Ver §4.
4. **R06:** exponer el `ChildProcess` desde `spawnLocalAgentStdio`/`StdioProcess` y llamar `attachChildProcess` en el mismo tick del spawn para Codex y ACP; agregar `attachChildProcess` en `prepareAcpChatLaunch` (hoy se descarta). Ver §6.
5. **B-08:** validar reparse points/junctions de todos los componentes con contención canónica y, en Windows, no escribir backups con secretos ni usar nombres predecibles; alternativa fail-closed: retiro solo-lectura (marcar limpieza manual) o helper nativo basado en handles. Ver §7.

## 2. Alcance, método e integridad

- **Análisis sobre objetos Git:** todo el checkpoint se leyó con `git grep`/`git show`/`git cat-file` contra `6a35831e3ded55649684779546c2b811c62b3e5d` desde el repo principal; el worktree de MAGNA no fue modificado ni usado como cwd de escritura.
- **Entorno aislado:** se extrajo un subconjunto de archivos del checkpoint con `git archive` a `scratchpad/qa14` (fuera del repo) para lectura dirigida. Para R01 se ejecutó una copia literal del archivo productivo `cliConfigRedaction.ts` del checkpoint (SHA-256 idéntico al blob `6c2d47cf…4027`) con Node `v24.24.0` (type stripping) en `scratchpad/probe`; se importaron `yaml`/`smol-toml` desde el `node_modules` del workspace mediante un junction temporal del scratchpad. Para R05 se ejecutó la copia literal de `cliLeaseRegistry.ts` del checkpoint. Para B-08 se ejecutó una sonda aislada de las primitivas de ruta (`lstat`/`realpath`/`writeFile`/`rename`) que reproduce la secuencia de `retireManagedCliCredentials.ts`.
- **Sin modificar producción ni pruebas:** no se editó código productivo, pruebas existentes ni el worktree de MAGNA. No se usaron credenciales reales, ni se contactó a proveedores, ni se pidió elevación, ni se hizo push/commit/ZIP/publicación.
- **Documentos de referencia verificados en el checkpoint:**
  - `docs/chatsy/DICTAMEN_Q1_MISSION_024Q14_DIESEL.md` — SHA-256 `cce65439c71c8d4a3f862c9acb80e1a3df6de094cd1dfcaf0402faaaea068733`
  - `docs/chatsy/Q1_MISSION_024Q14_DIESEL_TEST_LOG.txt` — SHA-256 `dfcb763372b91f655e44330362d6bfe4ac9d2f8d53e88917f2be2659d59f22b5`
- **Alerta de antivirus durante la sesión (Norton):** ver §10 y la entrada añadida en `docs/chatsy/NORTON_DETECTIONS.md`. Norton bloqueó `powershell.exe` (`IDP.HELU.PSE97`, detección conductual de línea de comandos) mientras NOVA ejecutaba comandos de análisis con la herramienta PowerShell del entorno. No se desactivó Norton, no se modificaron sus ajustes y no se crearon exclusiones; se cambió a `cmd.exe` (`shell_command`) para el resto de la sesión.

## 3. R01 — Sanitización estructural (NO CERRADO, severidad ALTA)

### 3.1 Evidencia ejecutada

Se ejecutó la copia literal del checkpoint de `redactCliConfigFilesForRenderer` y `assertNoSecretsForCliConfigWrite` (`src/main/services/cliHost/cliConfigRedaction.ts`, SHA-256 `6c2d47cf06a062caec184903d6a7a23078356804e69f3e8e0ca061b491418027`) con `node scratchpad/probe/probe_r01.mjs`. Valor centinela sintético: `probeArbitraryTokenValue123456`.

Resultados de lectura (`redactCliConfigFilesForRenderer`):

| Variante | Ruta / target | Resultado | ¿Nuevo vs DIESEL Q14? |
|---|---|---|---|
| JSON objeto con `token` | `settings.json` / `claude-settings` | `[REDACTED]` (OK) | Control |
| Array JSON raíz | `settings.json` / `claude-settings` | `[REDACTED]` (OK en lectura) | Control |
| YAML block scalar `token: \|` | `settings.yaml` / `qwen-settings` | **FUGA** (cuerpo literal) | DIESEL lo reportó |
| YAML escalar en línea siguiente `token:\n  valor` | `settings.yaml` | **FUGA** | **Nuevo** |
| YAML flow mapping `providers: {… token: …}` | `settings.yaml` | **FUGA** | **Nuevo** |
| YAML con claves duplicadas | `settings.yaml` | **FUGA** | **Nuevo** |
| YAML comentario `# token: …` | `settings.yaml` | **FUGA** | DIESEL lo reportó |
| TOML multiline `"""` | `config.toml` | **FUGA** | DIESEL lo reportó |
| TOML inline table `provider = { token = … }` | `config.toml` | **FUGA** | **Nuevo** |
| dotenv multilínea `TOKEN="\n…\n"` | `.env` | **FUGA** | DIESEL lo reportó |
| dotenv clave entrecomillada `"TOKEN"="…"` | `.env` | **FUGA** | **Nuevo** |
| dotenv separador `:` `TOKEN: …` | `.env` | **FUGA** | **Nuevo** |
| JSON clave `tok\u200ben` (escape y literal) | `settings.json` | **FUGA** | DIESEL lo reportó (0x200B) |
| JSON clave fullwidth `ｔｏｋｅｎ` | `settings.json` | **FUGA** | **Nuevo** |
| JSON clave partida `to-ken` / `tok.en` | `settings.json` | **FUGA** | **Nuevo** |
| JSON clave `token1` / `tokens` | `settings.json` | **FUGA** | **Nuevo** |
| JSON clave con combining mark `to\u0301ken` | `settings.json` | **FUGA** | **Nuevo** |
| Extensión desconocida `opencode.custom` con array JSON | `opencode-config` | **FUGA** | **Nuevo** |
| Extensión desconocida `opencode.custom` con YAML | `opencode-config` | **FUGA** | **Nuevo** |
| Extensión desconocida con objeto JSON `{…}` | `opencode-config` | `[REDACTED]` (entra por `trimmed.startsWith('{')`) | Control |

Resultados de escritura (`assertNoSecretsForCliConfigWrite`):

| Variante | Resultado |
|---|---|
| `{"token":"…"}` | REJECTED (control) |
| `[{"token":"…"}]` (array raíz) | **ACCEPTED** (DIESEL lo reportó) |
| `{"credentials":{"value":"…"}}` (contenedor secreto anidado) | **ACCEPTED** (nuevo) |
| `[{"credentials":{"value":"…"}}]` | **ACCEPTED** (nuevo) |
| Claves JSON `tok\u200ben`, fullwidth, `to-ken`, `token1`, combining mark | **ACCEPTED** (nuevas variantes de clasificación) |
| YAML block scalar `token: \|` | REJECTED (control) |
| YAML escalar en línea siguiente | **ACCEPTED** (nuevo) |
| YAML flow mapping | **ACCEPTED** (nuevo) |
| TOML inline table | **ACCEPTED** (nuevo) |
| dotenv clave entrecomillada multilínea | **ACCEPTED** (nuevo) |
| dotenv `TOKEN: …` | REJECTED (el guard sí usa `[:=]`; la lectura no) |

Las salidas completas están en `probe_r01_output.txt` (SHA-256 en §11). La ejecución confirma que las seis sondas de DIESEL siguen fallando y añade las variantes anteriores.

### 3.2 Hallazgos

#### R01-N1 — Parsers por línea para YAML/TOML/dotenv dejan pasar estructuras válidas (severidad ALTA)

- **Archivo / función:** `src/main/services/cliHost/cliConfigRedaction.ts` — `redactYamlText` (líneas 286-308), `redactTomlText` (263-284), `redactEnvText` (310-325), `redactObject` (228-250), `redactSecretContainer` (252-261).
- **Causa raíz:** los parsers `yaml`/`smol-toml` se usan solo como validación y luego se descarta el resultado; la redacción recorre líneas con regex `clave: valor` / `clave = valor`. No modelan block scalars, escalares en línea siguiente, flow mappings, inline tables, claves duplicadas, comentarios con tokens, claves entrecomilladas de dotenv ni continuaciones multilínea. Las estructuras que no coinciden con la regex caen a `hasSecretValue` (solo prefijos conocidos) o a `scrubRawString` y el valor arbitrario queda literal.
- **Sonda reproducible:** casos YAML block/next-line/flow/duplicate/comment, TOML multiline/inline table y dotenv multiline/quoted/colon de §3.1.
- **Corrección recomendada (estructural, no ampliar regex):**
  1. Crear un módulo único de saneamiento (`configDocumentSanitizer`) que parsee el documento completo según el formato (JSON/JSONC con `stripJsoncComments`; YAML con `parseDocument` recorriendo el AST; TOML con `parseToml` y emitidor seguro; dotenv con parser de comillas/continuaciones) y **redacte nodos**, no líneas.
  2. En YAML, fijar `uniqueKeys` y fallar cerrado ante duplicados; recorrer `Document` (`YAMLMap`/`YAMLSeq`/scalars) incluyendo block/flow; eliminar comentarios del resultado o redactar su contenido cuando contengan asignaciones sensibles.
  3. Rechazar (o devolver `[REDACTED_UNPARSEABLE_CONFIG]`) cualquier documento que el parser no entienda, en vez de aplicar `scrubRawString`.
  4. Mantener `SECRET_VALUE_RE` solo como defensa en profundidad; nunca como única frontera.
- **Criterio verificable de aceptación:** para todos los casos de §3.1 la salida de lectura no contiene el centinela y la salida sigue siendo parseable por el mismo parser; los comentarios no devuelven tokens literales; los duplicados fallan cerrado; las pruebas permanentes cubren cada estructura.

#### R01-N2 — Clasificación de claves eludible por normalización Unicode/separadores/sufijos (severidad ALTA)

- **Archivo / función:** `cliConfigRedaction.ts` — `normalizeKeyForClassification` (70-77), `isSecretKey` (79-85), `BENIGN_TOKEN_KEYS`, `SECRET_KEY_SEGMENTS`, `SECRET_KEY_PATTERNS`.
- **Causa raíz:** la normalización sustituye todo carácter no ASCII alfanumérico por `_` y no aplica NFKC/NFKD ni elimina marcas/formato invisibles. Por eso `tok\u200ben` → `tok_en`, `to-ken` → `to_ken`, `tok.en` → `tok_en`, `to\u0301ken` → `to_ken` y `ｔｏｋｅｎ` → vacío; ninguno coincide con el segmento `token`. Además `token1` y `tokens` no están en `SECRET_KEY_SEGMENTS` y los patrones no incluyen `token` a secas. Lo mismo aplica a lectura y escritura.
- **Sonda reproducible:** claves `tok\u200ben` (escape/literal), `ｔｏｋｅｎ`, `to-ken`, `tok.en`, `token1`, `tokens`, `to\u0301ken` en JSON de lectura y escritura (§3.1).
- **Corrección recomendada:** pipeline canónico único: `normalize('NFKD')` → eliminar `\p{M}` (marcas combinantes) → eliminar `\p{Cf}`/zero-width/soft-hyphen → minúsculas → separar camelCase → compactar `[a-z0-9]`. Evaluar primero la allowlist benigna con la clave compacta exacta (`max_tokens` ⇒ `maxtokens`, etc.) y después clasificar por segmento o por presencia compacta de marcadores (`token`, `secret`, `password`, `passwd`, `credential`, `apikey`, `accesskey`, `privatekey`, `authorization`, `cookie`, `bearer`, `jwt`, `signature`, `pat`, `sessionid`), no por regex limitada a ejemplos. Aplicar también a claves con escapes JSON ya decodificadas por `JSON.parse`.
- **Criterio verificable de aceptación:** todas las variantes anteriores se clasifican como secretas y se redactan/rechazan; `max_tokens`/`maxTokens` sigue permitido; pruebas con casos Unicode (fullwidth, zero-width, combining, homóglifos no ASCII) y de partición por separadores.

## 4. R04 — Barrera de migración (NO CERRADO, severidad ALTA)

### 4.1 Grafo reconstruido de lanzamiento de procesos y estado de la barrera

La barrera existe en `CodeCliService.ensureLegacyCredentialsRetired` (`src/main/services/cliHost/CodeCliService.ts:87-98`) y `assertCliCredentialMigrationNotInProgress` (`retireManagedCliCredentials.ts:29-35`). El módulo marca `migrationInFlight` de forma síncrona antes del primer `await` y lo limpia en `finally` (`:549-552`, `:671-673`). Sin embargo, **la barrera solo se invoca en algunos caminos**:

| Ruta de lanzamiento | Entrada → resolución | ¿Barrera hoy? | Evidencia |
|---|---|---|---|
| `code_cli.run` | `CodeCliService.run` | **Sí** (`ensureLegacy…` + assert) | `CodeCliService.ts:547-549` |
| Arranque de servicio (warm-up) | `CodeCliService.onInit` | **Sí**, pero fire-and-forget que registra y sigue | `CodeCliService.ts:100-103` |
| CLI genérico local (no login) | `resolveLocalAgentCli` → `resolveCliProgram` | **Sí** (`:70-73`) | `localAgentCli.ts:68-79`, `:123` |
| Terminal de login (`local-agent` login, método `terminal-method`) | `openLocalAgentTerminal` → `resolveLocalRuntimeTerminalAuth` → **`CodeCliService.openTerminal`** | **NO** (return temprano en `:85-91`, antes de `resolveLocalAgentCli` en `:123`) | `localAgentCli.ts:81-91`, `CodeCliService.ts:722-761` (no llama la barrera) |
| Terminal con `cli-option`/`provider`/`default` | `resolveLocalAgentCli` (barrera) → `CodeCliService.openTerminal` | **Sí** (por el llamador), pero `openTerminal` no la aplica por sí mismo | `localAgentCli.ts:121-145` |
| ACP chat con gateway | `prepareAcpChatLaunch` → `resolveAcpLaunch` | **Sí** (`acpLaunch.ts:22-28`, `:51`) | `acpLaunch.ts:43-51` |
| ACP modelo/`resolveAcpLaunch` directo | `resolveAcpLaunch`/`resolveAcpModelLaunch` → `resolveCliProgram` | **NO** | `acpLaunch.ts:30-41`; `cliProgram.ts:127-335` |
| ACP gestión (`check`, `listModels`, `resolveTerminalAuth`, `authenticate`, `logout`, `readSubscriptionUsage`, `readAccount`) | `AcpManagement.run` → `resolveAcpLaunch` → `AcpProcess.open` | **NO** | `AcpManagement.ts:33-106`, `:113-124`; `AcpProcess.ts:27-55` |
| ACP login CLI / cuenta (`prepareCliLogin`, `bindAccount.readAccount/readSubscriptionUsage`) | `resolveAcpLaunch` → `spawnLocalAgentStdio` | **NO** | `acpDriver.ts:111-118`, `:158-198` |
| WebUI de agentes locales (`LocalAgentWebUiService`, `CodeBuddyWebUiService`) | `resolveAcpLaunch` → `ProcessManager.spawn` | **NO** | `LocalAgentWebUiService.ts:93`, `:124`; `CodeBuddyWebUiService.ts:68`, `:73` |
| Claude chat/sesión | `LocalClaudeConnection.start` → `resolveClaudeLaunch` → `resolveCliProgram` | **NO** (DIESEL lo señaló; persiste) | `LocalClaudeConnection.ts:224-227`; `localClaudeLaunch.ts:14` |
| Claude modelos/cuenta (probes) | `probeLocalClaude`/`probeLocalClaudeSubscription` → `resolveClaudeLaunch` (`:90`) | **NO** | `LocalClaudeConnection.ts:84-90`; `claudeDriver.ts:25-41` |
| Codex chat/sesión | `CodexSessionHost.start` → `resolveCodexLaunch` → `resolveCliProgram` | **NO** (DIESEL lo señaló; persiste) | `CodexSessionHost.ts:194-199`; `codexLaunch.ts:14-26` |
| Codex modelos/cuenta | `resolveCodexLaunch(..., 'models')` | **NO** | `codexDriver.ts:34-53`; `codexManagement.ts:24` |
| OpenClaw gateway | `OpenClawService.startGateway` | **Parcial/orden incorrecto:** el preflight `resolveOpenClawRuntime()` y `ensureFormalConfigValid(runtime)` corren en `:1152-1153` **antes** de la barrera en `:1178-1182`; el spawn es `:1347` | `OpenClawService.ts:1152-1153`, `:1178-1182`, `:1347-1377` |
| DeepSeek Harness | `DeepSeekHarnessService.prepareAgent`/`start` | **Sí**, antes de preparar/spawn (`:135-141`, `:179-184`, `:413`) | `DeepSeekHarnessService.ts:135-141`, `:377-462`, `:526-537` |
| Hermes Dashboard | `HermesDashboardService.start` → `spawnAndWaitForReady` con `HERMES_HOME = getHermesHome()` | **NO** | `HermesDashboardService.ts:81-143`, `:158-204` |

Además, `resolveCliProgram` (`src/main/ai/runtime/cli/cliProgram.ts:127-335`) no llama a ninguna barrera; es el cuello de botella compartido por Claude, Codex, ACP (`resolveAcpLaunch`), `AcpManagement` y ambos WebUI. Los archivos legados de Hermes (`HERMES_HOME/config.yaml`, `HERMES_HOME/.env`) sí están en el conjunto de migración (`retireManagedCliCredentials.ts:452-453`), y `HermesDashboardService` fija `HERMES_HOME = getHermesHome()` al lanzar (`HermesDashboardService.ts:163-171`).

### 4.2 Hallazgos

#### R04-N1 — `resolveCliProgram` sin barrera central deja múltiples rutas de lanzamiento activas durante la migración o tras su fallo (severidad ALTA)

- **Archivo / función:** `src/main/ai/runtime/cli/cliProgram.ts` — `resolveCliProgram` (127-335); llamadores `LocalClaudeConnection.start` (227), `withLocalClaudeProbe` (90), `CodexSessionHost.start` (198), `codexLaunch.resolveCodexLaunch` (14-26), `acpLaunch.resolveAcpLaunch` (36), `AcpManagement.run` (113-124), `acpDriver.prepareCliLogin`/`bindAccount` (111-118, 158-198), `LocalAgentWebUiService.start` (93), `CodeBuddyWebUiService.start` (68).
- **Causa raíz:** la barrera está replicada (o ausente) por entry point en lugar de aplicarse en el punto común de resolución/lanzamiento. Cualquier ruta que no la invoque puede resolver ejecutable/entorno, leer configs del usuario, emitir leases (`bindLaunchModel`) y lanzar el proceso mientras `migrationInFlight === true` o tras un fallo de migración (el memo de `CodeCliService` se limpia en fallo para permitir reintentos, pero las rutas sin barrera no esperan ni comprueban).
- **Sonda reproducible (estática):**
  - `git grep -n "resolveCliProgram|resolveClaudeLaunch|resolveCodexLaunch|resolveAcpLaunch" 6a35831e3d -- src/main`
  - Comprobar que `cliProgram.ts` no llama `ensureLegacyCredentialsRetired`/`assertCliCredentialMigrationNotInProgress`, y que las entradas listadas en §4.1 no lo llaman antes de resolver.
  - Ejecutar la prueba propuesta §4.3-A con migración pausada (`beforeWrite`) contra `resolveClaudeLaunch`, `resolveCodexLaunch`, `resolveAcpLaunch`, `AcpManagement.check`, `LocalAgentWebUiService.start`, `CodeBuddyWebUiService.start` y `LocalClaudeConnection.start`.
- **Corrección recomendada:** crear un helper único exportado por `src/main/services/cliHost` (p. ej. `ensureLegacyCredentialMigrationComplete()`), que obtenga `CodeCliService` (fallo cerrado si no está disponible en producción), espere `ensureLegacyCredentialsRetired()` y luego ejecute `assertCliCredentialMigrationNotInProgress()`. Llamarlo al inicio de `resolveCliProgram` (antes de `getRawShellEnv`, lecturas de configuración, `bindLaunchModel` y de devolver cualquier launch). Mantener las barreras explícitas actuales como defensa en profundidad. Considerar hacer la espera obligatoria también en `resolveAcpLaunch` si se quiere cubrir cualquier uso futuro que no pase por `resolveCliProgram`.
- **Criterio verificable de aceptación:** con `migrationInFlight === true` (pausa determinista) o con `retireManagedCliCredentials` rechazando, **ninguna** de las rutas de §4.1 puede devolver un launch, emitir un lease ni invocar `spawn`/`ProcessManager.spawn`/`spawnLocalAgentStdio`/`AcpProcess.open`; tras liberar la barrera (o reparar la migración) la ruta reintenta y funciona. Las pruebas deben cubrir Claude, Codex, ACP (chat/gestión/cuenta), WebUI y terminal, no solo `CodeCliService.run()`/`resolveLocalAgentCli`.

#### R04-N2 — Rama de login terminal sale antes de la barrera y `CodeCliService.openTerminal` no la aplica (severidad ALTA)

- **Archivo / función:** `src/main/services/localRuntime/localAgentCli.ts` — `openLocalAgentTerminal` (81-160), retorno temprano en `:85-91`; `src/main/services/cliHost/CodeCliService.ts` — `openTerminal` (722-761).
- **Causa raíz:** cuando `config.login.kind === 'terminal-method'`, `openLocalAgentTerminal` resuelve la autenticación y retorna `CodeCliService.openTerminal(...)` sin pasar por `resolveLocalAgentCli` (que es el que tiene la barrera en `:68-79`). `openTerminal` no llama a la barrera ni comprueba `migrationInFlight`. La rama no-login sí pasa por `resolveLocalAgentCli` en `:123`, pero `openTerminal` sigue sin ser seguro si se llama desde otro punto.
- **Sonda reproducible:** invocar `openLocalAgentTerminal` con `login.kind='terminal-method'` mientras `retireManagedCliCredentials({beforeWrite})` está pausado (o con spy de rechazo); verificar que hoy llega a `CodeCliService.openTerminal` y lanza una terminal. Alternativa: llamar `CodeCliService.openTerminal` directamente con el módulo en migración.
- **Corrección recomendada:** aplicar `ensureLegacyCredentialMigrationComplete()` al inicio de `openLocalAgentTerminal` (antes del `switch` de login) **y** dentro de `CodeCliService.openTerminal` (o en `launchTerminal`) para cubrir cualquier llamador futuro.
- **Criterio verificable de aceptación:** `openLocalAgentTerminal` (todas las ramas de login) y `CodeCliService.openTerminal` fallan cerrados o esperan a que termine la migración; no se llama `launchTerminal`/`ProcessManager.spawn` ni se escribe configuración mientras la migración está en curso o falló.

#### R04-N3 — `HermesDashboardService.start` lanza Hermes sin barrera de migración (severidad ALTA)

- **Archivo / función:** `src/main/services/HermesDashboardService.ts` — `start` (81-143), `resolveRuntime` (158-172), `spawnAndWaitForReady` (174-204).
- **Causa raíz:** `HermesDashboardService.start` no importa ni ejecuta `ensureLegacyCredentialsRetired`/`assertCliCredentialMigrationNotInProgress`. Lanza `hermes dashboard` con `HERMES_HOME = getHermesHome()`, que es exactamente el home donde `retireManagedCliCredentials` busca `config.yaml` con `CHERRY_HERMES_API_KEY`/`model.api_key: ${CHERRY_...}` y `.env` con `CHERRY_*` (`retireManagedCliCredentials.ts:452-453`, `transformYamlFile`/`transformEnvFile`). Si la migración está en curso o falló, el dashboard arranca con credenciales legadas todavía en disco.
- **Sonda reproducible:** con `retireManagedCliCredentials({beforeWrite})` pausado, invocar `HermesDashboardService.start()` (con `BinaryManager`/`ProcessManager` mockeados) y observar que se llama `ProcessManager.spawn('hermes-dashboard', …)` sin consultar la barrera. También `git grep -n "ensureLegacyCredentialsRetired\\|assertCliCredentialMigrationNotInProgress" 6a35831e3d -- src/main/services/HermesDashboardService.ts` ⇒ sin resultados.
- **Corrección recomendada:** igual que R04-N1/R04-N2: llamar `ensureLegacyCredentialMigrationComplete()` al inicio de `start()` antes de `resolveRuntime()` y antes de cualquier preflight/spawn; además evaluar si Hermes debe tener barrera también en sus comandos de versión/preflight.
- **Criterio verificable de aceptación:** con migración pausada o fallida, `HermesDashboardService.start()` devuelve `{success:false, reason:…}` o rechaza, sin `ProcessManager.spawn` y sin leer/escribir la config legada; tras completar la migración el arranque procede.

#### R04-N4 — `OpenClawService.startGateway` ejecuta preflight/validación antes de la barrera (severidad MEDIA/ALTA)

- **Archivo / función:** `OpenClawService.startGateway` — `resolveOpenClawRuntime()` y `ensureFormalConfigValid(runtime)` en `:1152-1153`; `stopGateway`/`getLiveOwnedGateway` y comprobaciones de puerto `:1155-1176`; barrera en `:1178-1182`; spawn en `:1347`.
- **Causa raíz:** la barrera se colocó justo antes de `prepareGatewayLaunch`, pero el preflight (`openclaw` CLI ejecutado para validar la configuración formal) y la lectura de la config del usuario ocurren antes. Si la migración falló o está en curso, el preflight procesa una configuración que aún contiene credenciales legadas y se lanza un proceso CLI (validación) antes de que la barrera fail-closed se evalúe; además el estado `starting` se publica antes (`:1176`).
- **Sonda reproducible:** con migración pausada/fallida, invocar `OpenClawService.startGateway()` y usar spys sobre `resolveOpenClawRuntime`, `ensureFormalConfigValid` y `ProcessManager.spawn`; verificar el orden actual (preflight antes de la barrera). Alternativa estática: `git show 6a35831e3d:src/main/services/OpenClawService.ts | findstr /n "ensureFormalConfigValid ensureLegacyCredentialsRetired"` muestra `1152-1153` antes de `1178-1182`.
- **Corrección recomendada:** mover la barrera al inicio de `startGateway` (antes de `resolveOpenClawRuntime`, `ensureFormalConfigValid`, comprobaciones de puerto/estado `starting` y `prepareGatewayLaunch`) y mantener la comprobación posterior como defensa en profundidad si hay `await` entre medias. Verificar también que `stopGateway`/restart no inicien preparación con credenciales legadas.
- **Criterio verificable de aceptación:** ningún proceso OpenClaw (preflight o gateway) ni lectura de config del usuario ocurre mientras `migrationInFlight` está activo o tras un fallo; el orden de llamadas (barrera → preflight → prepare → spawn) queda fijado en una prueba con spys de orden.

#### R04-N5 — Cobertura de concurrencia insuficiente en las pruebas existentes (brecha de verificación)

- **Archivo / función:** `src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts:975-1051` (`[B-14]`), `src/main/features/apiGateway/__tests__/q13AdversarialPreAudit.test.ts:296-327` (`[R04]`).
- **Hallazgo:** la prueba B-14 pausa la migración y solo prueba `resolveLocalAgentCli` (que sí tiene barrera); no prueba `resolveClaudeLaunch`, `resolveCodexLaunch`, `resolveAcpLaunch`, `AcpManagement`, WebUI, `openLocalAgentTerminal`/`openTerminal`, Hermes ni OpenClaw preflight. Por eso el gate Q0+Q11+Q13 puede estar verde aunque existan las rutas de §4.1. La prueba R04 de Q13 solo cubre propagación de error y `CodeCliService.run()`.
- **Corrección recomendada:** convertir §4.3 en pruebas permanentes en el repo (p. ej. `src/main/features/apiGateway/__tests__/q15AdversarialPreAudit.test.ts` o extensión de B-14) y hacer que el gate Q15 ejecute la matriz completa.
- **Criterio de aceptación:** las pruebas nuevas fallan contra `6a35831e3d` (al menos para todas las rutas sin barrera) y pasan con la corrección; no se debilita ninguna aserción existente.

### 4.3 Diseño de pruebas de concurrencia y fallos de migración (para MAGNA)

**A) Matriz de pausa determinista (`migrationInFlight === true`):**
1. Llamar `retireManagedCliCredentials({ beforeWrite: async () => { markPaused(); await gate } })` directamente (como B-14) para dejar `migrationInFlight=true` y liberar después con `gate`.
2. Con la migración pausada, invocar cada ruta de §4.1 (una por `it` o subtest): `resolveClaudeLaunch`, `LocalClaudeConnection.start` (con `spawn` mockeado), `resolveCodexLaunch`, `CodexSessionHost.start` (spawn mockeado), `resolveAcpLaunch`, `AcpManagement.check`, `acpDriver.prepareCliLogin`/`bindAccount.readAccount`, `LocalAgentWebUiService.start`, `CodeBuddyWebUiService.start`, `openLocalAgentTerminal` con login `terminal-method`, `CodeCliService.openTerminal`, `HermesDashboardService.start`, `OpenClawService.startGateway`, `DeepSeekHarnessService.start`/`prepareAgent`.
3. Afirmar mientras está pausada: la promesa no resolvió con un launch; no hubo `spawn`/`ProcessManager.spawn`/`spawnLocalAgentStdio`/`AcpProcess.open`; no se emitió lease (`issueCliLease`/`createScopedCredential` no llamados, sin tokens `csb-` en archivos/entorno).
4. Liberar el gate; afirmar que la ruta reintenta y completa (o falla solo por el fixture de binario) y que los archivos centinela no aparecen en el entorno ni en disco.
5. Para rutas que devuelven `Result`, aceptar `{ success: false }` con mensaje fail-closed; para las que lanzan, exigir rechazo claro.

**B) Matriz de fallo de migración persistente:**
1. `vi.spyOn(migrationModule, 'retireManagedCliCredentials').mockRejectedValue(new Error('disk permission denied'))`.
2. Recorrer las mismas rutas y afirmar: rechazo o `{ success: false }`, sin spawn/lease/lectura de config, y sin `cleanup` parcial.
3. Restaurar el mock con resolución; llamar de nuevo a cada ruta y verificar que el memo de `ensureLegacyCredentialsRetired` se limpió y la ruta reintenta correctamente (propiedad ya cubierta para `CodeCliService`; extenderla a `resolveCliProgram`, `openTerminal`, Hermes, OpenClaw preflight).

**C) Fallo parcial y rollback:**
1. Sembrar dos archivos legados (p. ej. `.claude/settings.json` y `.codex/auth.json`).
2. Usar `onBeforeRename` para lanzar en el segundo archivo; verificar que el primero se restaura byte a byte, que no quedan `.tmp`/`.bak` y que la barrera sigue activa durante el rollback (una ruta de lanzamiento concurrente debe ser rechazada).
3. Repetir con `beforeWrite` fallando y con error de permisos simulado; afirmar estado idéntico al inicial y cero fugas de centinela en archivos temporales/backups/logs.

**D) Orden de preflight (OpenClaw/Hermes):**
1. Spies en `CodeCliService.ensureLegacyCredentialsRetired`, `OpenClawService.resolveOpenClawRuntime`, `ensureFormalConfigValid`, `prepareGatewayLaunch`, `ProcessManager.spawn`.
2. Con migración pausada, invocar `OpenClawService.startGateway`: afirmar que solo se llamó la barrera y que preflight/spawn no ocurrieron. Lo mismo para `HermesDashboardService.resolveRuntime`/`spawn`.

**E) Prueba unitaria de la barrera central:**
1. `resolveCliProgram` con `application.getExisting('CodeCliService')` devolviendo un stub que rechaza `ensureLegacyCredentialsRetired`: afirmar rechazo antes de cualquier `readConfigFiles`/`bindLaunchModel`/`ProcessManager`.
2. `resolveCliProgram` con el servicio ausente en modo producción: fail-closed (no lanzamiento); en entorno de pruebas permitir un stub explícito, nunca un fallback silencioso a “barrera desactivada”.
3. Llamar `assertCliCredentialMigrationNotInProgress()` con `migrationInFlight=true`: debe lanzar `CLI credential migration is in progress; retry launch after completion`.

### 4.4 Criterios verificables de aceptación (R04)

- Existe un único helper de barrera y **todas** las rutas de §4.1 lo ejecutan antes de resolver/leer/escribir/emitir lease/lanzar; ninguna ruta alcanza un spawn con `migrationInFlight` activo o tras fallo de migración.
- `CodeCliService.run`, `CodeCliService.openTerminal`, `openLocalAgentTerminal` (todas las ramas), `resolveCliProgram`, `HermesDashboardService.start` y el inicio de `OpenClawService.startGateway` fallan cerrados o esperan la migración.
- Las pruebas A–E son permanentes y verdes; fallan contra el checkpoint Q14 y pasan con la corrección.
- No se debilita ninguna prueba existente de Q0/Q11/Q13/B-14; se conservan las aserciones de no fuga y no escritura.

## 5. R05 — Certificación de perfiles (NO CERRADO / REGRESIÓN, severidad ALTA)

### 5.1 Fronteras de emisión de leases `csb-`

La única fábrica de tokens `csb-` es `CliLeaseRegistry.issue` (`src/main/features/apiGateway/cliLeaseRegistry.ts:197-272`), expuesta por `ApiGatewayService.issueCliLease` (`src/main/features/apiGateway/ApiGatewayService.ts:626-647`). Todas las fronteras de emisión productivas son:

| Frontera | Archivo / líneas | `cliTool` que pasa | ¿Certifica? | `allowedPaths` |
|---|---|---|---|---|
| Launch binding central (Claude/Codex CLI) | `src/main/ai/runtime/cli/launchBinding.ts:294-323` | `presetTool` o mapeo explícito `claude`→`CodeCli.CLAUDE_CODE`, `codex`→`CodeCli.OPENAI_CODEX` | **Sí** `assertCertifiedBrokerCliProfile(cliTool)` en `:302`; usa `profile.allowedPaths` | Perfil certificado (`/v1/messages`, `/v1/messages/count_tokens`; `/v1/responses`) |
| ACP con `gatewayModelEndpoint` | `src/main/ai/runtime/acp/acpLaunch.ts:54-95` | **`config.presetId ?? 'acp'`** (p. ej. `junie`, `deepagents`) | **No** | `[acpGatewayPath(endpoint)]` |
| OpenClaw gateway | `src/main/services/OpenClawService.ts:1245-1265` | `CodeCli.OPENCLAW` (`openclaw`) | **No** | `['/v1/chat/completions']` |
| DeepSeek Harness | `src/main/services/deepSeekHarness/DeepSeekHarnessService.ts:283-303` | `CodeCli.DEEPSEEK_HARNESS` (`deepseek-harness`) | **No** | `['/v1/chat/completions']` |
| Pruebas (Q0/Q13/Q1) | `q0BrokerContract.test.ts`, `q13AdversarialPreAudit.test.ts`, `q1ProductionRemediation.test.ts`, `q0CliBrokerPilots.test.ts` | Claude/Codex en fixtures | N/A | Perfiles de prueba |

`CERTIFIED_CLI_BROKER_TOOLS` contiene solo `CodeCli.CLAUDE_CODE = 'claude-code'` y `CodeCli.OPENAI_CODEX = 'openai-codex'` (`src/shared/types/codeCli.ts:1-16`, `:132`); `CERTIFIED_BROKER_CLI_PROFILES` refleja ambos con `nativeBinaryVerified: false` y `allowedPaths` cerrados (`src/main/features/apiGateway/certifiedCliBrokerProfiles.ts:17-52`). `assertCertifiedBrokerCliProfile` existe y es fail-closed (`:47-52`), pero **ningún camino fuera de `launchBinding` lo invoca** y `issueCliLease` no lo usa.

Los presets ACP con `gatewayModelEndpoint` son `junie` (`packages/agent-runtime-junie-acp/src/cli.ts:7`, id `junie`) y `deepagents` (`packages/agent-runtime-deepagents-acp/src/cli.ts:4-7`, id `deepagents`); ambos están en `LOCAL_AGENT_PRESETS` (`src/shared/data/presets/localAgents.ts:253`, `:339`). `prepareAcpChatLaunch` solo exige que el preset tenga `gatewayModelEndpoint` y `applyGatewayModel`, no certificación (`acpLaunch.ts:54-68`).

### 5.2 Sonda ejecutada y hallazgos

Se ejecutó la copia literal de `cliLeaseRegistry.ts` del checkpoint (`node scratchpad/probe/probe_r05.mjs`, `probe_r05_output.txt`): `registry.issue` aceptó y dejó en estado `active` tokens `csb-` para `junie`, `deepagents`, `openclaw`, `deepseek-harness`, `acp`, `claude-code` y `openai-codex`. `ApiGatewayService.issueCliLease` es un wrapper delgado sin validación de `cliTool` ni de `allowedPaths`.

#### R05-N1 — `issueCliLease` no valida certificación; ACP/OpenClaw/DSH emiten leases fuera de la allowlist (severidad ALTA; bloqueador de DIESEL persiste)

- **Archivo / función:** `src/main/features/apiGateway/ApiGatewayService.ts` — `issueCliLease` (626-647); `acpLaunch.ts:80-95`; `OpenClawService.ts:1249-1265`; `DeepSeekHarnessService.ts:287-303`.
- **Causa raíz:** la validación de certificación se colocó solo en `launchBinding.bindLaunchModel`; las nuevas rutas de migración de Q13 llaman `gateway.issueCliLease` directamente y el emisor (`issueCliLease`) acepta cualquier `cliTool`, `allowedPaths`, `endpointType` y `launchKind`. La ocultación en UI (`useLocalAgentModelSelection`) no es una frontera de seguridad: configuraciones persistentes, IPC y servicios siguen alcanzando el backend.
- **Sonda reproducible:**
  - `node scratchpad/probe/probe_r05.mjs` → salida en §5.2 (tokens `csb-` activos para herramientas no certificadas).
  - Estática: `git grep -n "assertCertifiedBrokerCliProfile\\|issueCliLease" 6a35831e3d -- src/main` muestra `assertCertifiedBrokerCliProfile` solo en `launchBinding.ts:302`, mientras `acpLaunch.ts:80`, `OpenClawService.ts:1249` y `DeepSeekHarnessService.ts:287` llaman `issueCliLease` sin certificar.
  - Ejecutar la prueba de integración §5.4-3 con preset `junie`/`deepagents`, `OpenClawService.startGateway` y `DeepSeekHarnessService.start` y comprobar que hoy llega a emitirse token `csb-` (en el checkpoint actual el flujo ACP con `agentEndpoint` sí emite; OpenClaw/DSH emiten en su rama gateway).
- **Corrección recomendada (fail-closed en el emisor):**
  1. En `ApiGatewayService.issueCliLease`, **antes** de cualquier efecto (Vault, `ensureCliListener`, captura de generación), obtener `assertCertifiedBrokerCliProfile(input.cliTool)`; rechazar si no está certificado. No confiar en que el llamador lo haya validado.
  2. Validar en el emisor que `input.allowedPaths` es igual (o subconjunto exacto) de `profile.allowedPaths`, que `endpointType`/`protocol` corresponden al perfil y que el `launchKind` está permitido para ese perfil.
  3. Resolver `junie`/`deepagents` (ACP con gateway), OpenClaw y DeepSeek Harness de forma explícita: o se certifican con evidencia y pruebas (actualizando `CERTIFIED_BROKER_CLI_PROFILES` y su `nativeBinaryVerified` cuando corresponda a G2/G5) o esas rutas deben fallar cerradas/deshabilitadas para el broker, sin bypass. No dejar el servicio llamando `issueCliLease` para herramientas no certificadas.
  4. Añadir defensa en profundidad en `CliLeaseRegistry.issue` (validar `cliTool` no vacío y coherencia de claim; idealmente recibir el perfil ya resuelto o rechazar `launchKind`/paths anómalos) y limpiar el lease si la validación posterior falla antes de exponer el handle.
- **Criterio verificable de aceptación:** `issueCliLease` rechaza cualquier `cliTool` fuera de `CERTIFIED_CLI_BROKER_TOOLS` con error claro y sin emitir `csb-` ni iniciar listener; `prepareAcpChatLaunch` con `junie`/`deepagents` rechaza antes de `applyGatewayModel` y de spawn; `OpenClawService.startGateway` y `DeepSeekHarnessService.start/prepareAgent` fallan cerrados en su rama broker para herramientas no certificadas; ninguna superficie registra tokens `csb-` para no certificados; pruebas negativas permanentes en el gate.

#### R05-N2 — Confusión de identidad y autoridad: `presetId` como `cliTool` y claims autoafirmados (severidad ALTA)

- **Archivo / función:** `acpLaunch.ts:82` (`cliTool: config.presetId ?? 'acp'`); `launchBinding.ts:294-316` (mapeo por `LOCAL_AGENT_MODEL_CONFIG[presetId]?.tool` y fallback por presetId); `cliLeaseRegistry.ts:157-186` (`validateCliRequestScope` confía en `claim.allowedPaths`/`modelAddress`); `certifiedCliBrokerProfiles.ts`.
- **Causa raíz:** el emisor no consulta el perfil certificado; la identidad del lease queda definida por dos cadenas que el llamador deriva de datos de configuración (`presetId` y `allowedPaths`). En ACP se usa literalmente `config.presetId` como `cliTool`; un preset con id coincidente con un valor de `CodeCli` certificado (o un futuro preset que se llame `claude-code`/`openai-codex`) pasaría un `assert` ingenuo, y `allowedPaths`/`endpointType` no se contrastan con el perfil. Aunque hoy `claudeCli.id === 'claude'` y `codexCli.id === 'codex'` no colisionan, el diseño es fail-open ante nuevos presets.
- **Sonda reproducible (estática/estructural):** `git grep -n "cliTool: config.presetId\\|assertCertifiedBrokerCliProfile" 6a35831e3d -- src/main`; probar `assertCertifiedBrokerCliProfile('junie')` vs `('claude-code')` y `('claude')`; revisar que `issueCliLease` no inspecciona `allowedPaths` contra `CERTIFIED_BROKER_CLI_PROFILES`.
- **Corrección recomendada:** separar explícitamente **identidad de preset** de **identidad de herramienta CLI certificada**. En ACP, no pasar `presetId` como `cliTool`; si ACP no está certificado, no emitir lease (o mapear con allowlist explícita y por perfil). Hacer que `issueCliLease` derive el perfil desde su propia allowlist (clave exacta `CodeCli`), valide `allowedPaths`/`endpointType` contra el perfil y no acepte `cliTool`/paths de configuración sin normalización.
- **Criterio verificable de aceptación:** ningún valor de `presetId` ni de configuración persistente puede producir un `cliTool` certificado por coincidencia; una prueba con `presetId: 'claude-code'`/`'openai-codex'` inexistentes o inventados falla antes de emitir; `allowedPaths` fuera del perfil se rechaza aunque el `cliTool` sea certificado.

#### R05-N3 — Política pendiente para OpenClaw/DSH/ACP tras centralizar la certificación (severidad MEDIA/ALTA de coordinación)

- **Archivo / función:** `OpenClawService.ts:1211-1301`, `DeepSeekHarnessService.ts:259-367`, `acpLaunch.ts:43-160`; pruebas `q13AdversarialPreAudit.test.ts` y `launchBinding.test.ts`.
- **Hallazgo:** al añadir la validación central, OpenClaw, DeepSeek Harness y ACP (`junie`/`deepagents`) fallarán cerrados en su rama broker. MAGNA debe decidir y documentar si esas herramientas quedan (a) fuera del Credential Broker hasta certificarse o (b) se certifican con evidencia real; no deben reintroducir API keys directas ni `createScopedCredential` para compensar (R07 cerrado en la clase directa). Las pruebas Q13 actuales de R05 solo cubren `bindLaunchModel` de Claude/Codex y no detectaron la regresión.
- **Corrección recomendada:** añadir pruebas negativas por cada preset/ruta y actualizar expectativas de `q1ProductionRemediation`/`launchBinding`/`q13AdversarialPreAudit` solo donde corresponda al contrato Q0, preservando las aserciones de no fuga y no escritura directa.
- **Criterio verificable de aceptación:** existe una decisión explícita por herramienta (certificada o fail-closed), reflejada en `CERTIFIED_CLI_BROKER_PROFILES`, y una prueba por cada ruta que confirma ausencia de `csb-`/API keys si no está certificada.

### 5.3 Corrección estructural recomendada (R05)

1. `ApiGatewayService.issueCliLease`: validación fail-closed al inicio (`assertCertifiedBrokerCliProfile`), validación de `allowedPaths`/`endpointType` contra el perfil, y rechazo antes de cualquier efecto lateral.
2. Eliminar el uso de `config.presetId` como `cliTool` en ACP; mapear por perfil certificado explícito o rechazar.
3. Definir política OpenClaw/DSH/ACP (certificar con evidencia o fallar cerrado); alinear UI y backend en la misma allowlist (sin depender de la UI).
4. Pruebas negativas permanentes y verificación estática de que ningún `issueCliLease` productivo evade la certificación.

### 5.4 Matriz de pruebas y criterios verificables de aceptación (R05)

1. **Unit `ApiGatewayService.issueCliLease`:** con `credentialVault` desbloqueado y listener stub, afirmar rechazo para `junie`, `deepagents`, `openclaw`, `deepseek-harness`, `acp`, `opencode`, cadena vacía y `''`; afirmar que `ensureCliListener` no se llamó (validación previa) y que `isCliBrokerRequest`/registry no contienen el token.
2. **Perfil y paths:** `claude-code` solo acepta `/v1/messages` y `/v1/messages/count_tokens`; `openai-codex` solo `/v1/responses`; rechazar paths extra o vacíos y `endpointType` incongruente; rechazar `allowedPaths` manipulados por el llamador.
3. **Integración negativa por ruta:** `prepareAcpChatLaunch` con `junie`/`deepagents`, `sourceModelViaGateway: true` y modelo válido rechaza antes de `applyGatewayModel`/spawn y no deja archivos con `csb-`; `OpenClawService.startGateway` con selección gateway y `DeepSeekHarnessService.start/prepareAgent` en modo gateway fallan cerrados antes de `prepareGatewayLaunch`/spawn/escritura de patch; verificar `providerService.getApiKeys` no llamado, `createScopedCredential` no llamado y sin `csb-` en logs/errores/temporales.
4. **Identidad:** `assertCertifiedBrokerCliProfile` rechaza `'claude'`, `'codex'`, `'OPENAI-CODEX'`, `'openai-codex '` y cualquier preset inventado; `issueCliLease` rechaza si `cliTool` no es exactamente un valor de `CodeCli` certificado; prueba con configuración persistente/IPC que intenta `presetId: 'openai-codex'` (si el resolver no lo conoce, falla aún antes).
5. **Regresión:** toda prueba existente de Q0/Q11/Q13 sobre leases sigue verde; las pruebas nuevas fallan contra Q14 y pasan con la corrección.

**Criterio de aceptación global R05:** una herramienta no certificada no puede obtener un token `csb-` por ninguna ruta (UI, IPC, servicio, configuración persistente o prueba directa del emisor); todo lease emitido referencia un perfil certificado, con `allowedPaths` y protocolo validados en el emisor, y las herramientas no certificadas fallan cerradas sin filtrar secretos.

## 6. R06 — Ciclo de vida de leases (NO CERRADO parcialmente, severidad ALTA)

### 6.1 Matriz de vínculo proceso ↔ lease

| Runtime | ¿Adjunta el handle real al lease? | Revocación al morir el proceso | Revocación en fallo de startup | Evidencia |
|---|---|---|---|---|
| Claude (`LocalClaudeConnection`) | **Sí** (vía `modelBinding.attachChildProcess` dentro del wrapper de `spawn`) | **Directa** por listeners `exit`/`close`/`error` del `ChildProcess` (más fallback que libera binding); `registry` es idempotente | `withStartupSignal` → `live.close()` → `disposeSettings()` → `releaseModelBinding()` | `LocalClaudeConnection.ts:267-288`, `localClaudeDriver.ts:12-23`, `launchBinding.ts:352-367` |
| Codex (`CodexSessionHost`) | **No.** `modelBinding` se tipa solo como `{ dispose(): Promise<void> }` (`:188`) y no se llama `attachChildProcess` | **Indirecta y frágil:** `spawnLocalAgentStdio` → `process.closed` → `client.close(reason)` → `onDisconnect` → `session.emit('disconnected')` → `CodexSessionHost.dispose()` → `modelBinding.dispose()` | `withStartupSignal` → `host.close()` → `dispose()` → `modelBinding.dispose()` | `CodexSessionHost.ts:188-199`, `:236-275`, `:481-482`, `:1026-1034`; `codex/processHost.ts:6-8`; `packages/agent-runtime-codex/src/launcher.ts:70-114`; `appServerClient.ts:69-79`; `session.ts:205-209` |
| ACP (`AcpConnection`/`AcpProcess`) | **No.** `AcpChatGateway.attachChildProcess` existe en la interfaz (`acpPresets.ts:125`) y se define para la rama `agentEndpoint` (`acpLaunch.ts:120-127`), pero **ningún llamador productivo lo invoca**. `AcpProcess.open` no expone el `ChildProcess`; `spawnLocalAgentStdio` devuelve `StdioProcess` sin campo `child`. Además `prepareAcpChatLaunch` **descarta `attachChildProcess`** al agregar `[prepared?.gateway, modelBinding]` (`acpLaunch.ts:147-153`) | **Indirecta:** `launchAcpStdio` `onExit` → `AcpConnection.finish()` + `dispose()` → `gatewayLease.dispose()` (revoca token); el `gateway` propio de `AcpProcess` (`acquireGateway`) se libera en `onExit`/`close` | `acpDriver.connect` → `withStartupSignal` → `live.close()` → `stop()`/`dispose()` → `gatewayLease.dispose()` | `acpLaunch.ts:113-139`, `:147-153`; `AcpConnection.ts:569-588`, `:654-680`, `:2895-2902`; `AcpProcess.ts:27-85`; `stdioLauncher.ts:9-36`; `stdioProcess.ts:6-37`; `acpDriver.ts:28-54` |
| OpenClaw | **Sí** (`launch.attachChildProcess(proc)` tras `ProcessManager.spawn`) | **Directa** por listeners del hijo + `disposeOnTerminate` que llama `launch.dispose()` (revoca lease y limpia config temporal) | `ProcessManager.spawn` síncrono lanza → `launch.dispose()` en `catch`; timeout termina el árbol y el `exit` dispara `dispose` | `OpenClawService.ts:1347-1377`, `:1362-1365`, `:1453-1456` |
| DeepSeek Harness | **Sí** (`gateway.attachChildProcess(child)` inmediatamente tras `ProcessManager.spawn`) | **Directa** por `gateway.attachChildProcess` + `handleChildTermination`/`error` que hace `runningGateway.dispose()` | `catch` de `start` detiene el proceso y `await gateway?.dispose()` | `DeepSeekHarnessService.ts:526-543`, `:555-573`, `:441-456` |
| Terminal `terminal-detached` | **No por diseño** (Cherry no observa la terminal) | **No hay revocación por salida de terminal.** El binding se retiene con `LocalAgentOverlayService.retainUntilStop` hasta cierre de la app o expiración del TTL (30 min por defecto, 45 min máx.) | `openTerminal` falla → `binding.dispose()` en `catch`; cancelación de startup también | `localAgentCli.ts:121-160`; `launchBinding.ts:317`; `LocalAgentOverlayService.ts:45-60`; `cliLeaseRegistry.ts:5-9`, `:197-250` |

### 6.2 Hallazgos

#### R06-N1 — Codex y ACP no asocian el handle real del proceso al lease (severidad ALTA; bloqueador de DIESEL persiste)

- **Archivo / función:** `src/main/ai/runtime/codex/CodexSessionHost.ts:188`, `:198-199`, `:236-275`; `src/main/ai/runtime/codex/processHost.ts:6-8`; `packages/agent-runtime-codex/src/launcher.ts:70-114`; `packages/agent-runtime-codex/src/session.ts:194-236`; `src/main/ai/runtime/acp/acpLaunch.ts:120-127`, `:147-153`; `AcpProcess.ts:27-85`; `AcpConnection.ts:654-680`, `:2895-2902`.
- **Causa raíz:** el `modelBinding` creado por `bindLaunchModel` sí trae `attachChildProcess`, pero en Codex se almacena con un tipo que lo borra (`private modelBinding?: { dispose(): Promise<void> }`) y el `CodexProcessHost` estático usa `spawnLocalAgentStdio` sin exponer el `ChildProcess`; en ACP el gateway agregado que consume `AcpConnection` solo conserva `dispose`/`modelSwitch`, y `AcpProcess.open` llama `launchAcpStdio` sin callback de spawn. La revocación indirecta (cierre de stdio → eventos → `dispose`) funciona en el camino actual, pero DIESEL exige el vínculo directo handle→lease y las pruebas actuales (`q13AdversarialPreAudit.test.ts:330-388`) solo ejercitan `CliLeaseRegistry` con handles sintéticos, no los runtimes reales.
- **Sonda reproducible:**
  - Estática: `git grep -n "attachChildProcess" 6a35831e3d -- src/main` muestra definiciones/uso en `acpLaunch.ts` (sin llamador), `launchBinding.ts`, `LocalClaudeConnection.ts`, `OpenClawService.ts`, `DeepSeekHarnessService.ts`, `ApiGatewayService.ts`, `cliLeaseRegistry.ts`; **no hay llamada en `CodexSessionHost.ts`, `AcpConnection.ts`, `AcpProcess.ts` ni `codex/launcher.ts`**.
  - Integración propuesta §6.3-1/2: sustituir el host de spawn por uno que capture el `ChildProcess` real, arrancar Codex/ACP con un `modelBinding`/gateway que exponga `attachChildProcess` (spy) y afirmar que el spy se invoca con el handle real **y** que `lease.signal.aborted` pasa a true cuando el hijo emite `exit`/`close`/`error` sin haber llamado `close()`.
- **Corrección recomendada:**
  1. Exponer el handle del proceso desde el spawner común: añadir a `StdioProcess` (`packages/agent-runtime/src/stdio.ts:12-21`) un `readonly child: ChildProcess` o un callback `onSpawn(child)` en `SpawnStdio`/`spawnLocalAgentStdio` (`stdioProcess.ts:6-37`). Debe ser sincrónico con el spawn para que los listeners `error`/`exit`/`close` se registren antes de que se emitan.
  2. **Codex:** en `CodexSessionHost.start`, construir un `CodexProcessHost` local cuyo `spawnStdio` envuelva al spawner y llame `modelBinding.attachChildProcess(child)` en el mismo tick; tipar `modelBinding` con `attachChildProcess?`. Mantener la ruta `disconnected`→`dispose` como fallback.
  3. **ACP:** en `prepareAcpChatLaunch`, agregar `attachChildProcess` sobre **todos** los leases (`prepared?.gateway`, `modelBinding`, y el gateway de `AcpProcess.acquireGateway` si expone handle) y no descartarlo en el objeto `gateway` de `:148-153`; en `AcpConnection.startConnection`, pasar `gateway?.attachChildProcess` a `AcpProcess.open`; en `AcpProcess.open`, usar el hook `onSpawn` de `launchAcpStdio` para llamar `attachChildProcess(child)` inmediatamente después del spawn. Mantener `launchAcpStdio` `onExit`/`close` como fallback.
  4. Mantener los listeners `exit`/`close`/`error` del registry (ya cubren ENOENT sin `exit` y doble revocación idempotente) y verificar que `attachChildToRecord` siga rechazando handles ya terminados (`cliLeaseRegistry.ts:274-301`).
- **Criterio verificable de aceptación:** Codex y ACP llaman `attachChildProcess` con el `ChildProcess` real en el mismo tick del spawn (prueba con spy y handle real); al emitir el hijo `exit`, `close` o `error` (incluido ENOENT), el lease queda `revoked` y `signal.aborted === true` sin depender de `dispose()`/`close()`; existen pruebas de integración para ambos runtimes; las pruebas actuales de registry siguen verdes.

#### R06-N2 — El agregado de leases de ACP y la API de spawn impiden el vínculo directo (severidad ALTA estructural)

- **Archivo / función:** `acpLaunch.ts:147-153` (`leases = [prepared?.gateway, modelBinding]`, gateway resultante solo con `dispose`/`modelSwitch`), `AcpProcess.ts:27-55`, `stdioProcess.ts:6-37`, `stdio.ts:12-23`, `LocalClaudeConnection.ts:267-288` (modelo correcto a replicar).
- **Causa raíz:** la interfaz `AcpChatGateway.attachChildProcess` existe (`acpPresets.ts:123-131`), pero el wrapper que se entrega a `AcpConnection` no la agrega y el spawner intermedio no entrega el handle; por diseño, hoy solo se puede revocar por cierre de stdio. `prepareAcpChatLaunch` pierde la capacidad incluso cuando el `modelBinding` sí la trae.
- **Sonda reproducible:** leer `acpLaunch.ts:141-159` y verificar que `leases.map` solo usa `dispose`; `AcpConnection.ts:654-680` no referencia `gateway.attachChildProcess`; `AcpProcess.ts:42-50` no pasa callback de spawn. La prueba §6.3-2 debe fallar contra Q14 con “attachChildProcess no llamado”.
- **Corrección recomendada:** agregar `attachChildProcess` en `prepareAcpChatLaunch` (llamando a todos los leases que lo expongan), propagarlo por `AcpProcess.open`/`launchAcpStdio` y exponer el handle desde `spawnLocalAgentStdio`. Documentar el orden: `spawn` → `attach` síncrono → registro de listeners de fallback; si algún lease no expone attach (p. ej. gateway de preset antiguo), considerarlo bug y fallar cerrado o registrar la limitación explícitamente.
- **Criterio verificable de aceptación:** cualquier lease `managed-child` emitido en un lanzamiento ACP/Codex queda ligado al handle real; no existe una ruta `modelBinding`/`prepared.gateway` cuyo `attachChildProcess` se pierda; prueba estructural que verifique que el objeto gateway agregado propaga `attachChildProcess` cuando cualquier lease lo tenga.

#### R06-N3 — Leases `terminal-detached` y overlay retenido sin revocación por salida (severidad MEDIA, riesgo residual documentado)

- **Archivo / función:** `localAgentCli.ts:145-155`; `launchBinding.ts:317`; `LocalAgentOverlayService.ts:45-60` (`retainUntilStop` no agenda expiración); `cliLeaseRegistry.ts:5-9`, `:197-250` (TTL 45 min máx. para terminal).
- **Causa raíz:** Cherry no observa el proceso de la terminal; el binding (que incluye el archivo de settings/entorno con el token `csb-` en overlay) se retiene hasta cierre de la app. Si la terminal se cierra y la app sigue abierta, el lease sigue `active` hasta 45 min y el overlay/config con el token sigue en disco hasta el cierre de la app (aunque el TTL lo invalide). Es un huérfano funcional acotado por TTL.
- **Sonda reproducible:** con `openLocalAgentTerminal` simulado exitoso, avanzar timers hasta TTL (45 min) y verificar que el lease expira/aborta, pero `LocalAgentOverlayService` no llama `dispose()` del binding hasta `onStop`; verificar que el archivo de overlay con el token puede permanecer tras la expiración (hasta el cierre de la app).
- **Corrección recomendada:** (a) aceptar explícitamente el diseño `terminal-detached` con TTL corto y documentarlo en la matriz de amenazas; (b) agendar la disposición del binding al expirar el TTL (o un temporizador equivalente) para borrar el overlay y revocar el token; (c) si es viable, correlacionar el proceso de terminal con el lease mediante un wrapper/identificador de proceso para revocarlo al cerrar la terminal. Sin prometer garantía donde Cherry no puede observar el proceso.
- **Criterio verificable de aceptación:** prueba con timers que demuestre que al expirar el TTL el lease no acepta requests (403/abortado) y que el overlay/binding se limpia en un plazo acotado o, si se decide no hacerlo, que la limitación está documentada y aceptada por el propietario; prueba de `onStop` que libera todos los `retained`.

#### R06-N4 — Revocación proactiva incompleta ante deshabilitar proveedor/modelo (severidad MEDIA)

- **Archivo / función:** `ApiGatewayService.ts:145-159` (solo Vault no-desbloqueado → `revokeAllCliLeases('vault-locked')` y `OAuthRuntimeService.onSessionCleared` → `revokeByProvider(providerId,'provider-logout')`); `cliLeaseRegistry.ts:365-375` (revoca cuando una **nueva** request observa `providerEnabled === false`/`modelEnabled === false`); `ApiGatewayService.ts:671-703` (`resolveLiveLeaseTarget` se evalúa en `acquireCliLeaseSlot` de cada request).
- **Causa raíz:** no se encontró una suscripción a cambios de proveedor/modelo (deshabilitar, borrar o cambiar origen) que revoque leases activos; una request en curso (stream) no se aborta al deshabilitar el proveedor o modelo; la revocación ocurre en la siguiente request que pase por `acquireCliLeaseSlot`. R03 (revalidación por request) sigue cubierto, pero el stream ya iniciado y el lease inactivo hasta nueva request permanecen.
- **Sonda reproducible:** emitir lease con `issueCliLease`, abrir un stream activo (o simular `acquireCliLeaseSlot`), deshabilitar el proveedor/modelo en los servicios mockeados y verificar que `lease.signal.aborted` sigue en `false` y que `getStatus(leaseId) === 'active'` hasta la próxima request (que sí devuelve 403 y revoca). Alternativa estática: `git grep -n "revokeByProvider\\|revokeAllCliLeases" 6a35831e3d -- src/main` solo muestra las dos suscripciones y los usos internos.
- **Corrección recomendada:** si existen eventos en `ProviderService`/`ModelService` (o el evento de preferencias), suscribirse y llamar `revokeByProvider`/`revokeAllCliLeases` al deshabilitar/borrar/cambiar origen, abortando streams activos vía `AbortSignal`; si no hay eventos disponibles, documentar la ventana residual (hasta la siguiente request/TTL) y añadir una prueba que fije ese comportamiento.
- **Criterio verificable de aceptación:** deshabilitar un proveedor/modelo (o cambiar su `canonicalOrigin`) con un lease activo revoca el lease y aborta el stream en curso (o, si se decide mantener el comportamiento actual, queda documentado con prueba explícita y no se presenta como cerrado).

#### R06-N5 — Registros de lease no se podan y `attachChildProcess` tardío puede perder el `error` (severidad BAJA)

- **Archivo / función:** `cliLeaseRegistry.ts:188-191`, `:256-257`, `:345-354`, `:444-478`; `attachChildToRecord` `:274-301`.
- **Hallazgo:** los mapas `byId`/`byHash` conservan todos los registros revocados/expirados indefinidamente (crecimiento de memoria y `hasRawTokenInMemory`/`lookupByToken` recorren todo el historial); `attachChildToRecord` solo detecta un hijo ya terminado si `exitCode`/`signalCode` no son `null`; si el handle se adjunta después de que el hijo emitió `error` (sin `exit`) el evento ya pasó y el lease queda activo hasta TTL. En los flujos actuales el attach es síncrono con el spawn, pero ACP/Codex aún no lo usan y cualquier refactor podría introducir un `await` entre spawn y attach.
- **Corrección recomendada:** podar registros revocados/expirados tras un periodo de gracia o al completar el TTL (manteniendo hashes solo mientras se necesite la revocación), y documentar/forzar por API que `attachChildProcess` se invoque en el mismo tick del spawn (o aceptar el handle desde el propio spawner). Añadir pruebas de attach tras revocación, doble attach, y error asíncrono.
- **Criterio verificable de aceptación:** tras revoke/expire los registros terminales se eliminan en un plazo acotado (sin romper pruebas de estado si se necesita `getStatus` durante la ventana de prueba), `attachChildProcess` tras revocación no revive el lease, y los flujos de spawn adjuntan síncronamente.

### 6.3 Pruebas de integración y ciclo de vida (para MAGNA)

1. **Codex real (fixture de proceso):** inyectar un `CodexProcessHost` cuyo `spawnStdio` envuelva `spawn(process.execPath, ['-e', …])` y capture el `ChildProcess`; usar un `modelBinding` stub con `attachChildProcess` spy; arrancar `CodexSessionHost` simulando `resolveCodexLaunch` con binding; afirmar: (a) el spy recibe el `ChildProcess` real durante el spawn; (b) al matar el hijo o emitir `error`/`close`, el lease queda revocado sin llamar `close()`; (c) con binario inexistente (`ENOENT`), el lease queda revocado aunque no haya evento `exit`; (d) `dispose()`/`close()` no duplica revocaciones.
2. **ACP real/unitario:** extender `AcpProcess.open`/`launchAcpStdio` con el hook de spawn y probar con un `gateway` falso que expone `attachChildProcess` spy y un `spawnLocalAgentStdio` real/fake; afirmar: (a) `prepareAcpChatLaunch` agrega `attachChildProcess` de `prepared.gateway` y `modelBinding`; (b) `AcpConnection` lo invoca con el handle del proceso ACP; (c) salida/`close`/`error` revoca el lease; (d) abortar durante `startConnection` deja todos los leases revocados y sin overlays.
3. **Matriz de registry (ampliar la de Q13):** ENOENT real, hijo ya terminado (`exitCode`/`signalCode`), `error` tardío, doble `attachChildProcess`, attach después de revocar, doble `release`, TTL con stream activo, `revokeAll` por bloqueo de Vault/stop, `revokeByProvider` por logout, deshabilitar proveedor/modelo en la siguiente request, concurrencia `issue` vs `revokeAll`/stop, límites `maxConcurrent`/`maxResponseBytes`.
4. **Escaneo de huérfanos por camino de error:** tras fallo de startup/timeout/abort/crash en Claude, Codex, ACP, OpenClaw y DSH, afirmar que no queda ningún lease `active` para la sesión, que `signal.aborted` es true y que no quedan overlays/`gateway.patch.yml`/configs temporales con `csb-` ni `csb-` en logs/errores.
5. **Terminal detached:** con timers falsos, verificar expiración a los 30/45 min, rechazo 403 posterior, limpieza de overlay/binding al TTL o según la decisión documentada, y `onStop` de `LocalAgentOverlayService` liberando `retained`.
6. **Proveedor/modelo deshabilitado mid-lease:** si se añade revocación proactiva, probar que `signal.aborted` cambia y el stream activo se corta; si no, fijar la ventana residual con una prueba explícita (request siguiente 403 y revocación).

### 6.4 Criterios verificables de aceptación (R06)

- Todo lease `managed-child` emitido para Claude, Codex, ACP, OpenClaw y DSH tiene su handle real adjunto en el mismo tick del spawn; la salida/error del hijo revoca el lease directamente (sin depender de `dispose()` posterior).
- `prepareAcpChatLaunch` no descarta `attachChildProcess`; `AcpProcess`/`launchAcpStdio` y el spawner común exponen el handle; Codex conserva el tipo completo de `modelBinding` y lo usa.
- Las pruebas §6.3-1 a 6.3-6 son permanentes; contra Q14 fallan las de Codex/ACP (attach ausente) y pasan con la corrección.
- No quedan leases huérfanos tras fallos de startup/timeout/abort/crash; la política `terminal-detached` (TTL/limpieza) está implementada o explícitamente aceptada y probada.
- Se mantienen R08 (release idempotente), R03 (revalidación viva) y las aserciones de no fuga; la revocación sigue siendo idempotente y sin tokens crudos en memoria (`hasRawTokenInMemory`).

## 7. B-08 — Frontera del sistema de archivos (NO CERRADO, severidad ALTA — prioridad especial)

### 7.1 Evidencia ejecutada

- **DIESEL Q14 (service-level, ya reportado):** con un directory junction `home\.claude` → directorio sintético exterior que contenía `settings.json` con token sintético, `retireManagedCliCredentials()` modificó el archivo exterior, vació `env` y lo reportó en `cleanedFiles`; el código solo hace `lstatSync` del archivo final y `isSymbolicLink()` (`retireManagedCliCredentials.ts:562-572`) y no verifica ancestros (`DICTAMEN_Q1_MISSION_024Q14_DIESEL.md` §7).
- **Sonda NOVA aislada (`probe_b08_paths.mjs`, ejecutada en `scratchpad/b08`, sin tocar rutas reales):** reproduce las primitivas de ruta y la secuencia exacta de `retireManagedCliCredentials.ts:595-620`:
  - Con `home\.claude` como junction hacia `outside`, `lstatSync(candidate)` devuelve `isSymbolicLink=false`, `isFile=true` (el archivo final es regular a ojos de `lstat`; el ancestro se resuelve antes).
  - `realpathSync.native(candidate)` = `…\outside\settings.json`; `path.relative(realpath(home), realpath(candidate))` = `..\outside\settings.json`.
  - La secuencia `tmp`/`bak` + `rename` modificó `outside\settings.json` y creó `settings.json.chatsy-retire-<pid>.bak` con el original (modo observado `666` en Windows; en POSIX queda el modo por umask, típicamente `0644`).
  - Al pre-colocar el `.bak` como **hardlink** a una víctima (`fs.linkSync(victim, bak)`), la escritura del original en el `.bak` sobrescribió la víctima.
- **Limitación de host:** este Windows no tiene privilegio de creación de symlinks de archivo (`EPERM`, igual que DIESEL); los junctions de directorio sí se crean sin elevación. No hay WSL/Docker ni host Linux en la sesión.

### 7.2 Hallazgos

#### B-08-N1 — Junctions/symlinks/reparse points en cualquier ancestro eluden la frontera de ruta (severidad ALTA; bloqueador de DIESEL persiste y se generaliza)

- **Archivo / función:** `src/main/services/cliHost/retireManagedCliCredentials.ts` — `discoverCandidateFiles` (434-491), `retireManagedCliCredentials` (546-674), en especial `lstatSync(filePath)` + `isSymbolicLink()` (562-573), lectura (575), staging de `tmp`/`bak` (595-601) y escritura/rename (609-626).
- **Causa raíz:** solo se verifica el **último componente** con `lstatSync`; no se valida que ningún ancestro sea symlink/junction/mount point/reparse point ni que el `realpath` del candidato permanezca dentro de una raíz permitida. El código tampoco define una raíz permitida: `discoverCandidateFiles` acepta rutas de variables de entorno (`CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `HERMES_HOME`, `OPENCLAW_STATE_DIR`, `DSH_HOME`, `VIBE_HOME`, `QWEN_HOME`, `KIMI_CODE_HOME`, `PI_CODING_AGENT_DIR`, `MINIMAX_DATA_DIR`, `CODEBUDDY_CONFIG_DIR`, `COPILOT_HOME`, `GROK_HOME`, `CLINE_DATA_DIR`, `ZCODE_HOME`, `SNOW_CONFIG_DIR`, etc.) y paths de la app. Cualquier componente ancestro puede ser un junction (Windows) o symlink (POSIX) hacia fuera del home/raíz esperada. El comment de la función afirma “without leaking secrets, following symlinks, or leaving partial writes” (`:544`), pero solo cubre el symlink final.
- **Sonda reproducible:** DIESEL §7 + `probe_b08_paths.mjs` (§7.1); probar además junction en un ancestro intermedio (`home\.config`), en la raíz del home, junction encadenado y junction hacia el propio home permitido; en POSIX, symlink de directorio y de archivo.
- **Corrección recomendada:** definida en §7.3; en resumen: (1) si no se puede garantizar con handles nativos, **eliminar la escritura automática** y marcar limpieza manual; (2) si se mantiene la escritura, canonicalizar la raíz permitida y el destino con `realpath.native`, recorrer **todos** los componentes existentes rechazando reparse points/symlinks, y usar operaciones ancladas a handles/fd; rechazar cualquier destino cuyo realpath no esté contenido en la raíz permitida.
- **Criterio verificable de aceptación:** con junction/symlink en cualquier componente ancestro (incluida raíz/intermedio/final), la operación falla cerrada (o no escribe, en modo solo-lectura) y **ningún** archivo fuera de la raíz permitida cambia; el archivo exterior no se modifica ni se elimina; prueba Windows con junction sin elevación y prueba POSIX con symlinks.

#### B-08-N2 — Nombres temporales/backup predecibles, sin `O_EXCL`, backup con secretos originales y modo por umask (severidad ALTA)

- **Archivo / función:** `retireManagedCliCredentials.ts` — `tmp: \`${filePath}.chatsy-retire-${process.pid}.tmp\`` y `backup: \`${filePath}.chatsy-retire-${process.pid}.bak\`` (595-601), `fs.promises.writeFile(item.tmp, item.content)` y `writeFile(item.backup, item.original)` (609-613; **sin flag `wx` ni mode 0o600**), `rename`/unlink (615-626), rollback (648-670).
- **Causa raíz:** los nombres dependen solo de `process.pid` (predecible) y se escriben con `writeFile` (que sigue symlinks y sobrescribe hardlinks existentes). Un proceso local que conozca el pid o adivine el nombre puede pre-crear `${filePath}.chatsy-retire-${pid}.tmp` o `.bak` como symlink (POSIX) o hardlink (NTFS, sin privilegio de administrador) y redirigir la escritura a un archivo arbitrario. Peor aún, `.bak` recibe **el contenido original completo**, que contiene las credenciales legadas que la migración intenta retirar: se crea una copia nueva de secretos en disco con el modo por umask (no 0o600), se mantiene durante la ventana de migración y puede quedar permanentemente si hay crash/abort o fallo de limpieza (no hay barrido de `.chatsy-retire-*` al arrancar). La sonda confirmó el overwrite por hardlink y el `.bak` con el original.
- **Sonda reproducible:** `probe_b08_paths.mjs` (hardlink pre-colocado) + prueba de pre-colocar symlink/hardlink en `.tmp`/`.bak` con pid conocido; simular crash tras Phase 1 y buscar `.chatsy-retire-*` con el centinela.
- **Corrección recomendada:** (1) no escribir el original en disco: mantener el snapshot en memoria para rollback; si se requiere durabilidad ante crash, usar un diseño sin secretos nuevos en disco o archivos `0o600` con nombre criptorandom abierto con `O_CREAT|O_EXCL` y limpieza/reclaim al arranque; (2) nombres temporales con `crypto.randomBytes(16)` y `fs.open(path, 'wx', 0o600)` (o `openat`/`CREATE_NEW` en el helper nativo); (3) limpieza segura de `.tmp`/`.bak` previos en el arranque y pruebas de crash; (4) nunca `writeFile` sin `wx` sobre rutas derivadas del usuario.
- **Criterio verificable de aceptación:** un archivo pre-creado en `.tmp`/`.bak` con symlink/hardlink no recibe escritura (falla cerrada por `EEXIST` o se usa nombre random imposible de pre-crear); tras la migración/crash no existe ninguna copia del contenido original/secretos en `.tmp`/`.bak` ni en logs; si se admite algún temporal, su modo es `0o600` y se limpia al reiniciar.

#### B-08-N3 — TOCTOU entre comprobación/lectura y escritura/rename (severidad ALTA)

- **Archivo / función:** `retireManagedCliCredentials.ts:562-603` (chequeo/lectura/staging), `:605-626` (hooks `beforeWrite`, `onBeforeRename`, escritura de tmp/bak, rename), `:648-670` (rollback que reescribe/renombra rutas).
- **Causa raíz:** la validación es por ruta y ocurre antes de varios `await` (`beforeWrite`, `writeFile`, `onBeforeRename`, `rename`); en cada ventana la carpeta o el archivo pueden ser sustituidos por un symlink/junction/reparse o cambiar el contenido. `rename(tmp, target)` vuelve a resolver la ruta por nombre. En Windows y en Node puro no hay `openat`/`O_NOFOLLOW`/handle-relative rename; el rollback también usa rutas re-resolubles. La existencia de hooks de prueba (`onBeforeRename`) hace además reproducible el intercambio entre la fase 1 y la fase 2.
- **Sonda reproducible:** invocar `retireManagedCliCredentials({ onBeforeRename: async (target) => { /* reemplazar el directorio padre o target por un junction/symlink hacia outside */ } })` sobre un fixture temporal y comprobar que la fase 2 escribe fuera; o intercambiar `home\.claude` por junction entre `beforeWrite` y la escritura. Para POSIX, `rename` sobre symlink final reemplaza el enlace, pero un cambio de directorio padre redirige tmp/backup/rename; la prueba debe cubrir ambos.
- **Corrección recomendada:** anclar toda la operación a descriptores de directorio/archivo (openat/openat2 en POSIX; handles Win32 con `FILE_FLAG_OPEN_REPARSE_POINT`/`GetFinalPathNameByHandleW`/rename por handle en Windows) y verificar identidad (`dev`/`ino` o file ID) entre apertura, lectura y reemplazo; o, de forma fail-closed, **no realizar escrituras automáticas** (ver §7.3). Si por limitación se mantiene Node puro, revalidar inmediatamente antes y después de cada paso y usar `O_EXCL`/nombres random, pero etiquetarlo como mitigación parcial, no como garantía. Evitar `await` entre validación y uso o repetir la validación completa tras cada `await`.
- **Criterio verificable de aceptación:** las pruebas de intercambio en cada hook/fase (padre→junction, target→symlink, target→archivo distinto) fallan cerradas sin modificar nada fuera de la raíz; la prueba de identidad de archivo (`dev/ino` o file ID) detecta sustitución; no se afirma garantía si solo se implementa mitigación parcial.

#### B-08-N4 — `configWriter.resolveWritePath` resuelve symlinks/junctions fuera de la raíz de configuración y escribe/borra ahí (severidad ALTA/MEDIA)

- **Archivo / función:** `src/main/services/cliHost/configWriter.ts` — `resolveWritePath` (227-240), `writeCliConfigFiles` (253-304: snapshot/read `:272-278`, `remove(absPath)` `:279-280`, `atomicWriteFile(absPath,…)` `:283-285`, rollback `:289-301`), lectura `readCliConfigFiles`/`readActiveFile` (173-225); `src/main/utils/file/fs.ts` — `atomicWriteFile` (299-339) documenta que **sigue el symlink final** (`:325-327`) y `prepareAtomicWrite` resuelve el target.
- **Causa raíz:** el enum de targets de `write_config` es una allow-list lógica, pero `resolveWritePath` llama `realpath(filename)` y escribe/borra en la ruta física resultante sin comprobar que permanezca dentro de la raíz de configuración del usuario. Un symlink final o un junction en un ancestro (p. ej. `~/.config` o un directorio de CLI) redirige el contenido a un archivo arbitrario; la rama `delete` llama `remove(absPath)` sobre la ruta resuelta; además hay TOCTOU entre `realpath` y `atomicWriteFile`. Aunque `assertNoSecretsForCliConfigWrite` bloquea secretos, `write_config` sigue siendo una primitiva de escritura/borrado de archivos con alcance lógico que se vuelve físico fuera del allow-list.
- **Sonda reproducible:** en un fixture temporal, crear un junction/symlink en el path de un target (p. ej. `home\.config\opencode\opencode.json` o un directorio padre) apuntando a `outside\victim`; ejecutar la lógica de `resolveWritePath` + escritura/borrado con un payload benigno (`{"theme":"dark"}`) y comprobar que `outside\victim` se escribe/elimina. Estática: `resolveWritePath` no consulta ninguna raíz permitida (`configWriter.ts:227-240`).
- **Corrección recomendada:** compartir un guard de contención (`assertPathWithinRoot`) antes de leer/escribir/borrar: canonicalizar la raíz permitida y el destino con `realpath.native`, rechazar symlinks/junctions/reparse en cualquier componente, rechazar si el realpath sale de la raíz o si el enlace final existe fuera; escribir/borrar con operaciones ancladas a handles o al menos `O_EXCL` random + revalidación; decidir explícitamente si se permiten symlinks legítimos dentro de la raíz (solo si el destino canónico sigue dentro) y probarlo. Si `remove` no puede hacerse seguro, rechazar borrado sobre rutas con reparse.
- **Criterio verificable de aceptación:** `write_config` (write y delete) hacia un target con symlink/junction que apunta fuera de la raíz devuelve `{ success: false }` y no modifica/borra el archivo exterior; un symlink dentro de la raíz con destino dentro se comporta según política documentada; pruebas TOCTOU entre `realpath` y escritura fallan cerradas.

#### B-08-N5 — `launchOverlay`: write-back con temporal predecible y confianza del manifiesto en reclaim (severidad MEDIA/BAJA, endurecimiento)

- **Archivo / función:** `src/main/ai/runtime/cli/launchOverlay.ts` — `share` (68-85, symlink/junction/hardlink/copy), `buildLaunchOverlay` (91-137, archivos generados `0o600`), `writeBack` (163-167: `${real}.cherry-${process.pid}-${Date.now()}` + `copyFile` + `rename`), `reconcileLaunchOverlay`/`reconcileLevel` (181-227), `LocalAgentOverlayService` (45-79).
- **Causa raíz:** `writeBack` usa un nombre temporal predecible (pid+timestamp) y `copyFile` sobrescribe un path existente (symlink/hardlink pre-colocable si se conoce/adivina el nombre); `reconcileLaunchOverlay` lee `manifest.json` del directorio de overlay y confía en `manifest.realHome`, `levels` y `generated` sin validar que sean rutas relativas seguras ni que `realHome` esté dentro de una raíz permitida; `reclaimLaunchOverlays` recorre el directorio de overlays y reconcilia cualquier entrada. Los archivos generados se escriben con `0o600` (correcto) y `removeTree` usa `lstat` y no desciende en symlinks (bien), pero la frontera de escritura al home del usuario no está anclada a handles y el manifiesto es entrada no confiable si otro proceso local escribe en la carpeta de overlays.
- **Sonda reproducible:** pre-colocar un symlink/hardlink en `${real}.cherry-${pid}-${Date.now()}` (con ventana de reloj conocida) y comprobar que `writeBack` lo sigue/sobrescribe; crear un manifiesto con `realHome` apuntando a un directorio fuera y claves `levels` con `..` y ejecutar `reconcileLaunchOverlay` en un fixture aislado. Estática: `readManifest` solo hace `JSON.parse` (48-54) y `reconcileLevel` une `path.join(realHome, level, name)` (181-211) sin validación de contención.
- **Corrección recomendada:** temporales criptorandom con `open(..., 'wx', 0o600)` o `copyFile` a destino nuevo (`COPYFILE_EXCL`) y rename seguro; validar el esquema del manifiesto (`version`, `realHome` absoluto dentro de la raíz permitida, `relativePath` sin `..`/absolutos, `levels`/`generated` coherentes) y rechazar/limpiar manifiestos inválidos; crear el directorio de overlay con modo `0o700` donde aplique; mantener los archivos generados `0o600`; usar el guard de contención de §7.3 si se comparte con `configWriter`/retiro.
- **Criterio verificable de aceptación:** un temporal pre-creado con symlink/hardlink no se sobrescribe (falla cerrado o nombre random no adivinable); un manifiesto manipulado no puede escribir/borrar fuera de la raíz permitida y se descarta; prueba de `reclaimLaunchOverlays` con overlay legítimo sigue reconciliando correctamente; archivos generados siguen `0o600`.

### 7.3 Mecanismos de protección viables: garantías demostrables vs mitigaciones parciales

| Mecanismo | Plataforma | Tipo | Descripción / requisitos |
|---|---|---|---|
| `openat2` con `RESOLVE_BENEATH \| RESOLVE_NO_SYMLINKS \| RESOLVE_NO_MAGICLINKS` + `O_NOFOLLOW` por componente + `fstat` + `openat(dirfd, random, O_CREAT\|O_EXCL\|O_WRONLY, 0600)` + `renameat` | Linux (kernel ≥ 5.6) | **Garantía demostrable** (kernel) | El núcleo confina la resolución al directorio raíz abierto y prohíbe symlinks/magic links; la escritura y el rename usan descriptores de directorio, eliminando la re-resolución por path y el TOCTOU de ancestros. Requiere helper nativo/FFI (Node `fs` no expone `openat`/`openat2`); verificar en pruebas con symlinks/junctions (bind mounts también). |
| Caminata con `openat` + `O_NOFOLLOW \| O_DIRECTORY` por cada componente + `openat` final `O_NOFOLLOW` + `fstat`/`dev+ino` + `renameat` | macOS/BSD y Linux sin `openat2` | **Garantía demostrable** (POSIX, con helper nativo) | Abre cada componente relativo a un `dirfd` anclado en la raíz permitida; rechaza cualquier enlace simbólico; compara identidad del archivo abierto con la esperada; escribe temporal `O_EXCL` `0600` en el mismo `dirfd` y reemplaza con `renameat`. En Node puro no hay `openat`; debe implementarse en un módulo nativo (N-API/Rust/C) o mediante `ffi` auditado. |
| Handles Win32: `CreateFileW` con `FILE_FLAG_BACKUP_SEMANTICS` para raíz/dirs, `FILE_FLAG_OPEN_REPARSE_POINT` para inspeccionar reparse y `FSCTL_GET_REPARSE_POINT` para rechazar junctions/mount points/symlinks; `GetFinalPathNameByHandleW` y comparación de prefijo canónico contra la raíz; `CreateFileW(CREATE_NEW, nombre random, ACL 0o600)`; rename relativo a handle (`SetFileInformationByHandle(FileRenameInfoEx)`/`ReplaceFileW` tras validar) | Windows | **Garantía demostrable** (con helper nativo/FFI auditado) | Solo con APIs de handle se puede eliminar la carrera check-then-use y detectar reparse points reales (junctions no son symlinks para `lstat` de Node); Node puro no expone estas APIs. Verificar en Windows sin elevación con junctions (`mklink /J`) y con Developer Mode para symlinks de archivo; probar mount points/reparse chain. |
| `fs.realpath.native` + recorrer todos los componentes con `lstat`/atributos reparse + `open(path,'wx',0o600)` con nombre `crypto.randomBytes` + revalidar antes/después de cada paso, sin backup con secretos | Windows/Linux en Node puro | **Mitigación parcial (NO garantía)** | Detecta junctions/symlinks existentes y evita nombres predecibles/hardlinks; reduce drásticamente la clase de bypass, pero queda una ventana TOCTOU entre la comprobación y la apertura/rename (sin `openat`/handles no se puede cerrar) y `lstat` puede no distinguir todos los reparse points; no debe presentarse como “garantía de frontera”. |
| Retiro **solo-lectura** (fail-closed): no modificar archivos descubiertos; devolver `manualCleanupRequired` + aviso de rotación; actualizar solo preferencias internas (sin escritura de archivos de usuario) | Windows y Linux (cualquier Node) | **Garantía demostrable por ausencia de escritura** | Elimina por construcción el riesgo de escritura fuera de la raíz, backup con secretos y TOCTOU de reemplazo. Es una política válida de protección mientras no exista helper nativo; requiere que el propietario/DIESEL acepten la limpieza manual (y que el arranque falle cerrado o no use credenciales legadas). Puede combinarse con un writer nativo posterior. |

**Conclusión de garantías:** en Q15, sin un helper nativo auditado, la única garantía demostrable en Windows (y en Node puro en ambas plataformas) es **no escribir automáticamente** los archivos legados (solo-lectura + limpieza manual) o implementar el helper de handles. Las mitigaciones con `realpath`/`lstat`/`wx` son valiosas pero **parciales** y deben etiquetarse como tales en el informe de MAGNA; no deben declararse “resueltas” frente a la sonda de junction/TOCTOU de DIESEL.

### 7.4 Recomendaciones priorizadas y pruebas de aceptación (B-08)

**P0 (bloqueante Q15):**
1. **Elegir política para `retireManagedCliCredentials`:** implementar helper nativo de handles (ideal, garantía) **o** pasar a retiro solo-lectura en Windows/Node puro (sin `writeFile`/`rename`/`unlink` sobre rutas descubiertas; marcar `manualCleanupRequired` y rotación). No dejar la escritura actual con junction/TOCTOU/backup de secretos. Si se opta por solo-lectura, conservar la actualización de preferencias internas y verificar que no haya escritura de archivos de usuario.
2. **Guard de contención compartido** para `configWriter` (y cualquier escritura de config): canonicalizar raíz permitida + rechazar reparse/symlinks ancestros/final + rechazar si `realpath` sale de la raíz; aplicarlo a read/write/delete; pruebas con junctions.
3. **Eliminar secretos en temporales/backups** y nombres predecibles (`pid`); usar snapshots en memoria o `O_EXCL` random `0o600` con limpieza; no dejar `.bak` con el original tras éxito/crash.

**P1:**
4. **TOCTOU:** si se mantiene escritura en Node puro, revalidar tras cada `await` y antes de rename/rollback; documentar la ventana residual como mitigación parcial; idealmente mover la operación al helper nativo.
5. **`launchOverlay`:** `writeBack` con temporal random `O_EXCL`, validación estricta de manifiesto (`realHome`/rutas/`levels`) y rechazo de overlays con rutas inválidas; probar reclaim con manifiesto manipulado.
6. **Pruebas permanentes multiplataforma:** agregar a CI Linux y Windows; no omitir el caso symlink/junction por `EPERM` en Windows (usar junction sin elevación; usar Developer Mode/runner con privilegio para file symlinks; Linux nativo para symlinks).

**P2:**
7. **Helper nativo de FS seguro** (N-API/FFI auditado) con `openat2`/Win32 handles para retiro y escritura de config; con pruebas de estrés/TOCTOU y fuzzing de rutas.

**Diseño de pruebas adversariales B-08:**
- **Windows sin elevación:** `fs.symlinkSync(outside, link, 'junction')` en (a) último componente directorio del target, (b) ancestro intermedio, (c) raíz del home permitido, (d) cadena de dos junctions, (e) junction hacia el propio home permitido (debe rechazarse o comportarse según política); ejecutar `retireManagedCliCredentials`/`writeCliConfigFiles` y afirmar archivo exterior intacto y `manualCleanupRequired`/error. Verificar también `lstatSync` final = regular (prueba de por qué no basta).
- **Windows con privilegio/Dev Mode y POSIX:** archivo symlink final, symlink de directorio, symlink colgante, cadena de symlinks, loop (ELOOP), `..` en nombres, rutas absolutas; en Linux, bind mount si el runner lo permite.
- **TOCTOU:** usar `beforeWrite`/`onBeforeRename` (o un hook de prueba) para sustituir padre/target por junction/symlink entre fases; afirmar fallo cerrado y cero cambios fuera; repetir con archivo cambiado por otro proceso.
- **Temporales/backups pre-colocados:** crear `${candidate}.chatsy-retire-${pid}.tmp/.bak` como symlink/hardlink antes de la llamada; afirmar que no se sigue/escribe (o que no existe el nombre si se cambió a random); escanear el fixture buscando el centinela (`filesContaining`) ⇒ vacío; simular crash tras Phase 1 y comprobar limpieza/reclaim.
- **`configWriter`:** target con junction/symlink fuera de la raíz; `write_config` write y delete deben devolver `{ success: false }` sin tocar el exterior; target con symlink dentro de la raíz según política documentada.
- **`launchOverlay`:** pre-crear temporal predecible como symlink/hardlink; manifiesto manipulado con `realHome` fuera y `..` en `levels`; llamar `reconcileLaunchOverlay`/`reclaimLaunchOverlays` y afirmar que se descarta o falla sin escribir fuera; verificar `0o600` de archivos generados.
- **Criterios de aceptación globales B-08:** ninguna operación de CHATSY modifica/elimina archivos fuera de la raíz permitida ante junction/symlink/reparse/TOCTOU; no se crean copias nuevas de secretos legados en `.tmp`/`.bak`; las pruebas están en el gate Q15 y se ejecutan en ambos sistemas; las limitaciones de Windows sin helper nativo quedan etiquetadas como mitigación parcial o se eliminan con la política solo-lectura.

## 8. B-03 — Regresión histórica y clasificación C (confirmación con matices)

### 8.1 Qué cambió en Q13 (diff verificado)

`git diff a850505430 c51ba6e667 -- src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts` muestra cambios únicamente en dos bloques (los tests #1 y #2 de B-03; líneas 153 y 188 del archivo en el checkpoint):

- **#1 `[B-03] never writes the Vault sentinel through apply_model_config or raw write_config` (líneas 153-186):** antes exigía `applied.resolved === false` + `IpcError` para `code_cli.apply_model_config` y `write_config`; Q13 lo cambió a: si `resolved`, exigir `{ success: false }` y `expectNoSecretMaterial(applied.result)`; si no, `IpcError`. **Se conservaron** `expect(writtenPayloads).toEqual([])`, `expectNoSecretMaterial(writtenPayloads)` y `expect(codeCliStub.writeConfigFiles).not.toHaveBeenCalled()`.
- **#2 `[B-03] never returns the sentinel or an opaque CLI reference over read_config` (líneas 188-211):** antes exigía `IpcError`; Q13 lo cambió a `expectNoSecretMaterial(read)` siempre y, si `resolved`, exigir que `JSON.stringify(read.result)` no contenga el centinela y sí contenga `[REDACTED]`; si no, `IpcError`. La aserción de no fuga se mantuvo y se reforzó con el placeholder.
- **#3 `[B-03] leaves legacy CLI sync, gateway and terminal APIs unreachable without any gateway lease` (líneas 214-247):** **sin cambios en Q13.** El loop recorre `openclaw.sync_config` (sin `viaGateway`), `openclaw.sync_config` (`viaGateway: true`), `deepseek_harness.apply_model` (direct), `deepseek_harness.start` (gateway) y `ai.local_agents.select_model`; para cada uno exige `outcome.resolved === false` y `outcome.error instanceof IpcError`, y después exige que los spies de servicio (`openClawStub.syncConfig`, `deepSeekStub.applyModel`, `deepSeekStub.selectGatewayModel`, `deepSeekStub.start`, `apiGatewayStub.createScopedCredential`, `apiGatewayStub.ensureInternalGateway`, `apiGatewayStub.start`) no hayan sido llamados y que `writtenPayloads` no tenga secretos.

### 8.2 Comportamiento real en el checkpoint

- `code_cli.apply_model_config` devuelve `{ success: false, message: 'Legacy managed credential writes are retired; use CHATSY Credential Broker launch binding.' }` resuelto (`src/main/ipc/handlers/codeCli.ts:29-34`); `code_cli.write_config` captura el error del guard y devuelve `{ success: false, message }` resuelto (`:19-28`). #1 pasa en la rama `resolved`; no llama a `CodeCliService.writeConfigFiles`. La garantía de no escritura/no secreto se conserva.
- `code_cli.read_config` aplica `redactCliConfigFilesForRenderer`; con el stub de `/probe/codex-auth` el target coincide con `AUTH_FILE_TARGET_RE` (`cliConfigRedaction.ts:68`, `:354`) y se devuelve `[REDACTED]`. #2 pasa; no hay fuga del centinela. La adaptación es coherente con R01 y con el contrato Q0.
- `openclaw.sync_config` **sin** `viaGateway` devuelve `{ success: false, message: 'Direct API key sync to OpenClaw is disabled; …' }` resuelto (`src/main/ipc/handlers/openclaw.ts:27-35`). Por eso #3 falla en la **primera** aserción (`expect(outcome.resolved).toBe(false)`), antes de ejecutar los demás intentos y antes de las aserciones finales de no invocación/no fuga. Es exactamente la incompatibilidad histórica que DIESEL clasificó como **C** (la expectativa Opción B exigía además `IpcError` y desaparición total de las rutas; el contrato Q0 autoriza el fallo cerrado estructurado).
- `deepseek_harness.apply_model` en modo direct devuelve `{ success: false, message }` resuelto sin llamar al servicio (`src/main/ipc/handlers/deepSeekHarness.ts:16-23`); `deepseek_harness.start` en modo direct llama al servicio, que devuelve `{ success: false }` (`DeepSeekHarnessService.ts:387-393`); `openclaw.sync_config` con `viaGateway: true` sí llama `OpenClawService.syncConfig` y su rama gateway escribe solo configuración local del gateway (token aleatorio local, sin claves de proveedor; verificado por DIESEL; ver `OpenClawService.ts:1662-1671`); no se llamó `providerService.getApiKeys`.

### 8.3 Dictamen sobre la clasificación C

**Se confirma la clasificación C** de DIESEL: la expectativa histórica de `IpcError`/desaparición total es incompatible con la arquitectura Q0/Q1 de fallo cerrado estructurado y rutas gateway mediadas. **Matiz importante:** la forma en que #3 está escrito hoy deja de ejecutar el resto de los intentos y las aserciones finales en cuanto el primero resuelve; por tanto, la clasificación C no debe usarse para “pasar” el test tal cual: hay que adaptarlo caso por caso preservando las garantías de seguridad originales. No se debilita ni elimina ninguna aserción de no fuga/no escritura.

### 8.4 Adaptación recomendada para Q15 (sin debilitar garantías)

1. **Mantener #1 y #2 como están en Q13** (ya preservan no fuga/no escritura); documentar en el reporte Q15 que B-03 #1/#2 fueron adaptados a `{success:false}`/`[REDACTED]` y que las aserciones de seguridad permanecen. Opcional: en #2 aceptar `[REDACTED]` o `[REDACTED_UNPARSEABLE_CONFIG]` como placeholders válidos, pero siempre exigir ausencia del centinela y de cualquier token `sk-`/`cs-sk-`/`csb-`/`__CHERRY_` en el resultado.
2. **Dividir #3 en subtests independientes por ruta** (o recoger todos los resultados sin abortar en el primero), de modo que se ejecuten todos los intentos y las aserciones de no invocación/no fuga. Para cada ruta directa/retirada:
   - Aceptar **solo** dos resultados: `IpcError` (rechazo) **o** `{ success: false }` resuelto (fallo cerrado estructurado). Un `success: true` en ruta directa debe fallar el test.
   - Ejecutar siempre `expectNoSecretMaterial(outcome)` y comprobar que el mensaje de error no contiene el centinela ni claves `sk-`/`cs-sk-`/`csb-`.
   - Afirmar que no hubo efectos laterales: `writtenPayloads` vacío/sin secretos; sin `createScopedCredential`, sin `ensureInternalGateway`/`apiGatewayStub.start`; sin escritura de archivo ni spawn. Para `openclaw.sync_config` directo: `openClawStub.syncConfig` no llamado (el handler lo corta antes). Para `deepseek_harness.apply_model` directo: `deepSeekStub.applyModel` no llamado (el handler lo corta antes). Para `deepseek_harness.start` directo: el handler sí puede llamar `DeepSeekHarnessService.start`, pero debe devolver `{ success: false }` sin spawn ni escritura de patch; ajustar el spy para reflejar el contrato real sin perder la garantía (no `ProcessManager.spawn`, no `getApiKeys`, sin secretos).
   - **`openclaw.sync_config` con `viaGateway: true`:** tratarlo como caso gateway separado. Si OpenClaw queda fuera del broker (R05 fail-closed), debe rechazar/`{success:false}` sin emitir lease. Si en Q15 se decide una ruta gateway permitida, solo puede llegar al broker mediante `issueCliLease` con perfil certificado (no `createScopedCredential`, no `getApiKeys`), y el test debe afirmar que no se proyectan claves de proveedor ni aparecen centinelas en la config escrita (solo token local del gateway si aplica). No usar este caso para relajar las rutas directas.
3. **`ai.local_agents.select_model` con `sourceModelViaGateway: true`:** mantener la expectativa de rechazo de esquema/IPC (B-11 ya lo verifica); no permitir selección gateway por IPC sin certificación.
4. **No tocar/eliminar** las aserciones de no fuga (`expectNoSecretMaterial`, `not.toContain`, `[REDACTED]`) ni las de no escritura (`writtenPayloads`, `writeConfigFiles` no llamado) ni el helper `expectNoSecretMaterial`.
5. **Reportar transparencia:** el reporte Q15 debe listar los diffs de pruebas y justificar cada cambio bajo el contrato Q0, declarando B-03 como **C** sin ocultar que #1/#2 cambiaron expectativas. Repetir la matriz R01–R08 y no marcar G2/G5/G7.

### 8.5 Criterios verificables de aceptación (B-03)

- El test `g0Mission024o1SecretBoundary.test.ts -t B-03` pasa completo en el gate Q15 (sin el fallo temprano de #3) y **todos** los intentos de #3 se ejecutan.
- Ninguna salida/error contiene el centinela ni claves de proveedor/broker; `writtenPayloads` vacío; no se invoca `createScopedCredential`/`ensureInternalGateway`/`apiGatewayStub.start`; no hay escrituras ni spawn en rutas directas.
- Las aserciones de no fuga/no escritura originales siguen presentes byte a byte o se refuerzan; no se elimina cobertura.
- B-03 queda documentado como clasificación **C** (con la adaptación caso por caso) y no se usa para cerrar R05/R06/B-08 ni para aprobar Q1.

## 9. Hoja de ruta priorizada para MAGNA (Q15)

| Prioridad | Frente / hallazgos | Acción concreta | Criterio de cierre (ver secciones) |
|---|---|---|---|
| **P0** | R01-N1…N4 | Reemplazar redacción/guard por parser + walker estructural + clasificador Unicode/compacto; leer por target/parser, fallo cerrado; guard antes de escribir | §3.4; todas las sondas §3.1 sin fuga/rechazadas |
| **P0** | R05-N1/N2 | Validar perfil certificado + `allowedPaths`/protocolo al inicio de `issueCliLease`; eliminar `presetId` como `cliTool`; política explícita OpenClaw/DSH/ACP | §5.4; ningún `csb-` para no certificados |
| **P0** | R04-N1…N4 | Helper único de migración; llamarlo en `resolveCliProgram`, `CodeCliService.openTerminal`/`openLocalAgentTerminal`, `HermesDashboardService.start` y al inicio de `OpenClawService.startGateway` | §4.4; matriz concurrencia/fallo A–E verde |
| **P0** | R06-N1/N2 | Exponer `ChildProcess` en spawners; `attachChildProcess` síncrono en Codex/ACP; agregar attach en `prepareAcpChatLaunch`; `AcpProcess` recibe callback | §6.4; pruebas de integración Codex/ACP con handle real |
| **P0 (prioridad especial)** | B-08-N1…N4 | Decidir y aplicar: retiro solo-lectura (sin escrituras en archivos de usuario) o helper nativo de handles; guard de contención en `configWriter`; sin backups con secretos ni temporales predecibles | §7.4; junctions/TOCTOU fallan cerradas, exterior intacto |
| **P1** | B-03 | Adaptar #1/#2/#3 caso por caso preservando aserciones; dividir #3; documentar clasificación C | §8.5; suite B-03 completa verde |
| **P1** | R06-N3/N4/N5 | Política/limpieza de `terminal-detached` y overlay; revocación proactiva por deshabilitar proveedor/modelo si hay eventos; poda de registros; attach tardío | §6.4; pruebas con timers/eventos |
| **P1** | B-08-N5 | Endurecer `launchOverlay` (`writeBack` random `O_EXCL`, validar manifiesto) | §7.4; manifiesto manipulado/temporal pre-creado fallan |
| **P1** | Pruebas permanentes | Convertir sondas de este informe en pruebas de regresión del repo y del gate Q15; CI Windows + Linux | Hallazgos reproducidos en CI |
| **P2** | Infraestructura FS | Helper nativo auditado (`openat2`/Win32 handles) para retiro y escritura de config; documentar garantías vs mitigaciones parciales | §7.3; pruebas adversariales multiplataforma |
| **P2** | Cierre Q15 | Reporte de MAGNA con SHA-256, diffs de pruebas justificados, matriz R01–R08; segunda preauditoría NOVA pendiente de autorización de COMMAND | Aprobación exclusiva de DIESEL; no autoaprobar Q1/G2/G5/G7 |

## 10. Limitaciones y notas de entorno

- **Alcance de ejecución:** esta preauditoría es de solo lectura sobre el checkpoint Q14 (`6a35831e3ded55649684779546c2b811c62b3e5d`). No se ejecutaron las suites de Vitest del repositorio ni typecheck/lint sobre el worktree de MAGNA (no se modificó ni se usó como cwd de escritura). Los hallazgos R01/R05 incluyen sondas ejecutadas contra copias **literales** de archivos productivos del checkpoint; B-08 incluye una sonda aislada de primitivas de ruta y la evidencia service-level previa de DIESEL; R04/R06/B-03 se sustentan en análisis estático de archivos del checkpoint, revisión de pruebas y sondas estáticas `git grep` reproducibles. Las pruebas de integración propuestas en §4.3, §5.4, §6.3 y §7.4 son para que MAGNA las implemente y ejecute; no se declaran ejecutadas aquí.
- **Entorno Windows limitado:** no hay privilegio de creación de symlinks de archivo (`EPERM`), no hay WSL/Docker ni host Linux/macOS en esta sesión. Los junctions de directorio sí se probaron sin elevación. No se probaron mount points NTFS, ACLs, reparse points exóticos, ni comportamiento en Linux/macOS (solo se especificó el diseño y las pruebas requeridas). No se asume validación cross-platform hasta ejecutar pruebas reales en ambos sistemas (regla de paridad).
- **Aislamiento y dependencias:** las sondas Node usaron Node `v24.24.0` y las dependencias `yaml`/`smol-toml` presentes en el `node_modules` del workspace principal vía junction temporal del scratchpad; la lógica ejecutada es la del checkpoint (hashes en §11). No se usó la app Electron ni IPC en vivo; no se tocó Vault, proveedores ni credenciales reales; no hubo red.
- **Alerta de antivirus (Norton):** durante la sesión, Norton (Protección conductual) mostró `Amenaza resuelta — IDP.HELU.PSE97: detección de la línea de comandos`, estado `Reparado`, y notificó “Hemos bloqueado el archivo `powershell.exe` porque estaba infectado por IDP.HELU.PSE97: detección de la línea de comandos”. Datos de la alerta: detectado en el equipo `28/11/26 16:43`, último uso `22/12/26 04:33`, elemento de inicio `Sí`, clasificación Muchos usuarios / Maduro / Riesgo alto. Binario afectado: `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`, FileVersion/ProductVersion `10.0.26100.10068`, tamaño `491520` bytes, modificado `28/11/2026 04:43:40 p. m.`, SHA-256 `95ce2acbc6cd9d7f4a22759d39a8d40fc2a53ceeecf068ef856849f0d2076961` (certutil). La firma Authenticode no pudo verificarse directamente porque Norton bloqueó PowerShell y no hay `sigcheck`/`signtool` instalados; el binario está en `System32` (componente del SO, no del proyecto). La detección es consistente con el registro previo del 2026-12-18 (`docs/chatsy/NORTON_DETECTIONS.md`: PowerShell + `rg.exe` + `.ps1` temporal en tareas de desarrollo), y coincide con el uso de la herramienta PowerShell del entorno de agentes en esta sesión; no se atribuye a un artefacto del producto ni a persistencia del repositorio. **No se desactivó Norton, no se modificaron sus ajustes, no se crearon exclusiones y no se reintentó PowerShell**; las tareas continuaron con `cmd.exe`/Node y se añadió la entrada correspondiente a `NORTON_DETECTIONS.md`. Evaluación: falso positivo probable de heurística conductual de línea de comandos; se recomienda al propietario revisar el detalle de línea de comandos si reaparece y verificar el binario del SO cuando PowerShell esté disponible (sin elevación no se ejecutó `sfc`).
- **Segunda preauditoría:** este informe cubre el checkpoint Q14; cuando MAGNA entregue el checkpoint Q15 se requerirá autorización explícita de COMMAND para la segunda preauditoría sobre la implementación final. Este informe **no es una aprobación**: Q1, G2/G5 y G7 permanecen abiertos/bloqueados y la auditoría independiente definitiva corresponde a TAKESHIRO DIESEL.

## 11. SHA-256 e integridad de evidencia

Checkpoint auditado (`git rev-parse 6a35831e3d`): `6a35831e3ded55649684779546c2b811c62b3e5d`.

Documentos de auditoría de referencia:

| Archivo | SHA-256 |
|---|---|
| `docs/chatsy/DICTAMEN_Q1_MISSION_024Q14_DIESEL.md` | `cce65439c71c8d4a3f862c9acb80e1a3df6de094cd1dfcaf0402faaaea068733` |
| `docs/chatsy/Q1_MISSION_024Q14_DIESEL_TEST_LOG.txt` | `dfcb763372b91f655e44330362d6bfe4ac9d2f8d53e88917f2be2659d59f22b5` |

Blobs del checkpoint analizados (`git cat-file blob 6a35831e3d:<archivo> | sha256`):

| Archivo del checkpoint | SHA-256 |
|---|---|
| `src/main/services/cliHost/cliConfigRedaction.ts` | `6c2d47cf06a062caec184903d6a7a23078356804e69f3e8e0ca061b491418027` |
| `src/main/services/cliHost/retireManagedCliCredentials.ts` | `01e09a569c76d6189fad7327e232f12813cf91bba94ee35fac0b28bc9f7ac3a2` |
| `src/main/services/cliHost/configWriter.ts` | `7ca0e451caf6588e7d412bc97857339fca363f1bd08a9fd76e001ddf36968c5a` |
| `src/main/services/cliHost/CodeCliService.ts` | `fcc0585f45aade0c27293541c7235bd6fd164f60b78672087633546984700179` |
| `src/main/services/localRuntime/localAgentCli.ts` | `8f014ce7ae88f7efa8e1c5c83bc267438b36cb13df36a25f5c72d0cc36be15a0` |
| `src/main/services/HermesDashboardService.ts` | `6323f7a03b9c790b40ff82c75c86710215f7a76dcce148b4d1b8a8bd765fba58` |
| `src/main/features/apiGateway/ApiGatewayService.ts` | `38e97f703318539e90d7e9fd3bce415b719c3851917a1f34aa81ee46ec9bdd9e` |
| `src/main/features/apiGateway/cliLeaseRegistry.ts` | `31a55c13f84985515b0d53d4c9cbb5a41cbc63a7185e2dcb58393b8a273c312e` |
| `src/main/features/apiGateway/certifiedCliBrokerProfiles.ts` | `cf0ebb48a9f92d1433b85fe0d3882b3606c0b0c813aca7470fad6fe18d9d435b` |
| `src/main/ai/runtime/cli/launchBinding.ts` | `0dcd9316da6aa97d6d5c6b66605ab495e0fa9ddbf0ad0af8c2abc24a1879d829` |
| `src/main/ai/runtime/cli/cliProgram.ts` | `7b30d10ea60d7ce84015253c323dd08a079e832bd502873e041c4db2ced6db4a` |
| `src/main/ai/runtime/acp/acpLaunch.ts` | `53c01b5e84b0f4ac41fd176043dfc2e478603a4dfbc879efd8cc49de11e177f5` |
| `src/main/ai/runtime/acp/AcpConnection.ts` | `b273b14bdf2887614bf02444619d22136693d07d0c9aa22ca030ce0baf9bc40a` |
| `src/main/ai/runtime/acp/AcpProcess.ts` | `e5218f90a780234b584539607d491f62578ab2bfe296bfa380ee05b20f3d3f47` |
| `src/main/ai/runtime/acp/AcpManagement.ts` | `3cab3cf9e50ac5d3e99ec3ef24082ef09e71a50fe9e02f76487fb55e488d25b2` |
| `src/main/ai/runtime/claudeCode/LocalClaudeConnection.ts` | `35830ec2bea9d6b2a62acaede531b14972a2fe008e853eacc10a0a7f4f06a9ce` |
| `src/main/ai/runtime/claudeCode/localClaudeLaunch.ts` | `4f154b6426c09a967549b872a3f6b73afa9a6a433f8f2306340be105a46a9c9c` |
| `src/main/ai/runtime/codex/CodexSessionHost.ts` | `e7bb4e4ba480de8ab045e67d1f5cb472c785f5245be32b500c648f6fcca48270` |
| `src/main/ai/runtime/codex/codexLaunch.ts` | `0242d7cb0ee1ab6f0886c60a48c8b4ffadcf0c4a17847b943321a254df01beb3` |
| `src/main/features/apiGateway/__tests__/q13AdversarialPreAudit.test.ts` | `b47179d160ba5d7d938a3b52cebfece6f172345efaa68c684b8bec87cdf81195` |
| `src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts` | `c672162ef3427310bda47a5cc12aa72dc295ac2c4c8c917b4762ef95557b0c6a` |
| `src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts` | `83ff7286ce25926ff3ce3fd878587fbcddd66361e286523cdcbab64ddd972acd` |

Sondas NOVA y salidas (scratchpad de sesión, no versionadas; código en Apéndice A):

| Archivo | SHA-256 |
|---|---|
| `probe_r01.mjs` | `dc5b893b879e81970876f8e78c7d90bd9d0e63345053b03b3705f1cc7ecadbb1` |
| `probe_r01_output.txt` | `e12d5b825c4cbe2dc506ccbee8de9746b11b99f0af2a1776afbd3e94ee975597` |
| `probe_r05.mjs` | `6f499556b014ad920165380b5d1ce29ca10b1d50c24e5be5709ac7bd43665fa6` |
| `probe_r05_output.txt` | `e3693d2472686edcf1f2eefe2d49335c1cf589bbe25cc237922f936e807a33f4` |
| `probe_b08_paths.mjs` | `94d3f3a0d780a34e9b4721c688c1b6b94a9b24d7d911325f57236ae7c629a5a8` |
| `probe_b08_output.txt` | `895b1c577f2822936ba7ab05b2dafe6ae3062aa1f08e7e6984c98877a15134e7` |
| Copia ejecutada de `cliConfigRedaction.ts` | `6c2d47cf06a062caec184903d6a7a23078356804e69f3e8e0ca061b491418027` (idéntica al blob) |
| Copia ejecutada de `cliLeaseRegistry.ts` | `31a55c13f84985515b0d53d4c9cbb5a41cbc63a7185e2dcb58393b8a273c312e` (idéntica al blob) |

SHA-256 del presente entregable: `Q1_MISSION_024Q15_NOVA_PREAUDIT.sha256.txt` (archivo hermano en `docs/chatsy/`, calculado tras la escritura final).

## 12. Sello

Preauditoría de solo lectura sobre `6a35831e3ded55649684779546c2b811c62b3e5d`. No se modificó código productivo, pruebas existentes ni el worktree de MAGNA; no se usaron credenciales reales ni proveedores; no se desactivó Norton ni se crearon exclusiones; no se hizo push, commit, ZIP ni publicación. Las únicas escrituras en el repo principal fueron este informe y la entrada de detección de Norton en `docs/chatsy/NORTON_DETECTIONS.md`, ambos fuera del worktree de MAGNA.

**Q1: NO ELEGIBLE / NO APROBADO por esta preauditoría.** Los seis frentes (R01, R04, R05, R06, B-08, B-03 con matices) requieren las correcciones y pruebas descritas. La auditoría independiente definitiva corresponde a TAKESHIRO DIESEL; la segunda preauditoría NOVA sobre Q15 espera autorización de COMMAND.

## Apéndice A — Sondas reproducibles (código)

Nota: ejecutar con Node v24.24.0 desde el directorio del scratchpad de sesión; `cliConfigRedaction.ts` y `cliLeaseRegistry.ts` deben ser copias literales de los blobs del checkpoint (hashes en §11). Los valores son sintéticos; no usar credenciales reales.

### A.1 `probe_r01.mjs`

```js
import { redactCliConfigFilesForRenderer, assertNoSecretsForCliConfigWrite } from './cliConfigRedaction.ts'

const P = 'probeArbitraryTokenValue123456'

function readCase(label, target, filePath, content) {
  try {
    const out = redactCliConfigFilesForRenderer([{ target, path: filePath, content }])
    const c = out[0].content
    const verdict = c === null ? 'NULL' : c.includes(P) ? 'LEAK' : 'SCRUBBED'
    console.log(`READ  ${verdict.padEnd(8)} | ${label} | ${JSON.stringify(c)}`)
  } catch (e) {
    console.log(`READ  THROW    | ${label} | ${e.message}`)
  }
}

function writeCase(label, target, content) {
  try {
    assertNoSecretsForCliConfigWrite([{ target, content }])
    console.log(`WRITE ACCEPTED | ${label}`)
  } catch (e) {
    console.log(`WRITE REJECTED | ${label} | ${e.message}`)
  }
}

console.log('=== R01 READ (redactCliConfigFilesForRenderer) ===')
readCase('control JSON object token', 'claude-settings', 'C:/x/settings.json', `{"token":"${P}"}`)
readCase('control JSON array root (.json path)', 'claude-settings', 'C:/x/settings.json', `[{"token":"${P}"}]`)
readCase('YAML block scalar', 'qwen-settings', 'C:/x/settings.yaml', `token: |\n  ${P}\ntheme: light`)
readCase('YAML next-line scalar', 'qwen-settings', 'C:/x/settings.yaml', `token:\n  ${P}\ntheme: light`)
readCase('YAML flow mapping', 'qwen-settings', 'C:/x/settings.yaml', `providers: {openai: {token: "${P}"}}\n`)
readCase('YAML JSON-shaped .yaml', 'qwen-settings', 'C:/x/settings.yaml', `{"token":"${P}"}`)
readCase('YAML duplicate keys', 'qwen-settings', 'C:/x/settings.yaml', `token: ${P}\ntoken: other\n`)
readCase('YAML comment token', 'qwen-settings', 'C:/x/settings.yaml', `# old token: ${P}\n`)
readCase('TOML multiline', 'codex-config', 'C:/x/config.toml', `token = """\n${P}\n"""\nmodel = "gpt-5"`)
readCase('TOML inline table', 'codex-config', 'C:/x/config.toml', `provider = { token = "${P}" }\nmodel = "gpt-5"`)
readCase('dotenv multiline', 'vibe-env', 'C:/x/.env', `TOKEN="\n${P}\n"\nKEEP_FLAG=1`)
readCase('dotenv quoted key', 'vibe-env', 'C:/x/.env', `"TOKEN"="\n${P}\n"\nKEEP_FLAG=1`)
readCase('dotenv colon separator', 'vibe-env', 'C:/x/.env', `TOKEN: ${P}\n`)
readCase('JSON zero-width key (raw escape)', 'claude-settings', 'C:/x/settings.json', `{"tok\\u200ben":"${P}"}`)
readCase('JSON zero-width key (literal)', 'claude-settings', 'C:/x/settings.json', `{"tok\u200ben":"${P}"}`)
readCase('JSON fullwidth key', 'claude-settings', 'C:/x/settings.json', `{"ｔｏｋｅｎ":"${P}"}`)
readCase('JSON split key to-ken', 'claude-settings', 'C:/x/settings.json', `{"to-ken":"${P}"}`)
readCase('JSON split key tok.en', 'claude-settings', 'C:/x/settings.json', `{"tok.en":"${P}"}`)
readCase('JSON token1 key', 'claude-settings', 'C:/x/settings.json', `{"token1":"${P}"}`)
readCase('JSON tokens key', 'claude-settings', 'C:/x/settings.json', `{"tokens":"${P}"}`)
readCase('JSON combining mark key', 'claude-settings', 'C:/x/settings.json', `{"to\u0301ken":"${P}"}`)
readCase('unknown ext JSON array (OPENCODE_CONFIG)', 'opencode-config', 'C:/x/opencode.custom', `[{"token":"${P}"}]`)
readCase('unknown ext YAML mapping (OPENCODE_CONFIG)', 'opencode-config', 'C:/x/opencode.custom', `token: ${P}\n`)
readCase('unknown ext JSON object (OPENCODE_CONFIG)', 'opencode-config', 'C:/x/opencode.custom', `{"token":"${P}"}`)
readCase('unknown ext raw token prefix', 'opencode-config', 'C:/x/opencode.custom', `sk-probe1234567890`)

console.log('=== R01 WRITE (assertNoSecretsForCliConfigWrite) ===')
writeCase('control JSON object token', 'claude-settings', `{"token":"${P}"}`)
writeCase('control JSON array root', 'claude-settings', `[{"token":"${P}"}]`)
writeCase('JSON nested secret container object', 'claude-settings', `{"credentials":{"value":"${P}"}}`)
writeCase('JSON array root nested container', 'claude-settings', `[{"credentials":{"value":"${P}"}}]`)
writeCase('JSON zero-width key escaped', 'claude-settings', `{"tok\\u200ben":"${P}"}`)
writeCase('JSON fullwidth key', 'claude-settings', `{"ｔｏｋｅｎ":"${P}"}`)
writeCase('JSON split key to-ken', 'claude-settings', `{"to-ken":"${P}"}`)
writeCase('JSON token1 key', 'claude-settings', `{"token1":"${P}"}`)
writeCase('JSON combining mark key', 'claude-settings', `{"to\\u0301ken":"${P}"}`)
writeCase('YAML block scalar', 'qwen-settings', `token: |\n  ${P}\ntheme: light`)
writeCase('YAML next-line scalar', 'qwen-settings', `token:\n  ${P}\ntheme: light`)
writeCase('YAML flow mapping', 'qwen-settings', `providers: {openai: {token: "${P}"}}\n`)
writeCase('TOML inline table', 'codex-config', `provider = { token = "${P}" }\nmodel = "gpt-5"`)
writeCase('dotenv quoted key multiline', 'vibe-env', `"TOKEN"="\n${P}\n"\nKEEP_FLAG=1`)
writeCase('dotenv colon separator', 'vibe-env', `TOKEN: ${P}\n`)
```

### A.2 `probe_r05.mjs`

Requiere copia literal de `cliLeaseRegistry.ts` en el mismo directorio.

```js
import { createCliLeaseRegistry } from './cliLeaseRegistry.ts'

const registry = createCliLeaseRegistry()
const base = {
  sessionId: 'sonda-r05',
  providerId: 'deepseek',
  uniqueModelId: 'deepseek::deepseek-chat',
  modelAddress: 'deepseek:deepseek-chat',
  endpointType: 'openai-chat-completions',
  allowedPaths: ['/v1/chat/completions'],
  canonicalOrigin: 'https://api.deepseek.com',
  launchKind: 'managed-child',
  limits: { maxRequests: 1, maxConcurrent: 1, maxRequestBytes: 1024, maxResponseBytes: 1024 }
}
for (const cliTool of ['junie', 'deepagents', 'openclaw', 'deepseek-harness', 'acp', 'claude-code', 'openai-codex']) {
  const handle = registry.issue({ ...base, cliTool })
  console.log(cliTool, '=>', handle.token.slice(0, 4), 'status=' + registry.getStatus(handle.leaseId))
  handle.revoke('sonda')
}
```

Salida observada: `junie => csb- status=active`, `deepagents => csb- status=active`, `openclaw => csb- status=active`, `deepseek-harness => csb- status=active`, `acp => csb- status=active`, `claude-code => csb- status=active`, `openai-codex => csb- status=active`.

### A.3 `probe_b08_paths.mjs`

```js
import fs from 'node:fs'
import path from 'node:path'

const root = 'C:/…/scratchpad/b08'
const home = path.join(root, 'home')
const outside = path.join(root, 'outside')
fs.rmSync(root, { recursive: true, force: true })
fs.mkdirSync(home, { recursive: true })
fs.mkdirSync(outside, { recursive: true })

const outsideFile = path.join(outside, 'settings.json')
fs.writeFileSync(outsideFile, JSON.stringify({ env: { CHERRY_API_KEY: 'synthetic-legacy-secret' }, theme: 'light' }))
// Reproduce la condición de DIESEL: junction en un dir ancestro (home\.claude -> outside).
fs.symlinkSync(outside, path.join(home, '.claude'), 'junction')
const candidate = path.join(home, '.claude', 'settings.json')
const stat = fs.lstatSync(candidate)
console.log('lstat.isSymbolicLink:', stat.isSymbolicLink(), 'isFile:', stat.isFile())
console.log('realpath(candidate):', fs.realpathSync.native(candidate))
console.log('realpath(home):', fs.realpathSync.native(home))
console.log('relative(realHome, realCandidate):', path.relative(fs.realpathSync.native(home), fs.realpathSync.native(candidate)))

// Secuencia equivalente a retireManagedCliCredentials (tmp/bak predecibles + rename).
const original = fs.readFileSync(candidate, 'utf8')
const cleaned = original.replace(/synthetic-legacy-secret/, '')
const tmp = `${candidate}.chatsy-retire-${process.pid}.tmp`
const bak = `${candidate}.chatsy-retire-${process.pid}.bak`
fs.writeFileSync(tmp, cleaned, 'utf8')
fs.writeFileSync(bak, original, 'utf8')
fs.renameSync(tmp, candidate)
console.log('outside file after sequence:', fs.readFileSync(outsideFile, 'utf8'))
console.log('backup exists with original (mode):', fs.existsSync(bak), (fs.statSync(bak).mode & 0o777).toString(8))

// Variante: nombre temporal .bak pre-colocado como hardlink a una victima.
const victim = path.join(root, 'victim.txt')
fs.writeFileSync(victim, 'VICTIM-ORIGINAL')
const hardlinkBak = `${candidate}.chatsy-retire-${process.pid}.bak`
fs.unlinkSync(hardlinkBak)
fs.linkSync(victim, hardlinkBak)
fs.writeFileSync(hardlinkBak, original, 'utf8')
console.log('victim overwritten via pre-planted hardlink bak:', fs.readFileSync(victim, 'utf8').slice(0, 40))
fs.unlinkSync(hardlinkBak)
```

Salida observada: `lstat.isSymbolicLink: false isFile: true`; `realpath(candidate)` termina en `outside\settings.json`; `relative(...)` = `..\outside\settings.json`; `outside file after sequence` contiene `{"env":{"CHERRY_API_KEY":""},"theme":"light"}`; `backup exists with original (mode): true 666`; `victim overwritten via pre-planted hardlink bak: {"env":{"CHERRY_API_KEY":"synthetic-lega…`.

### A.4 Reproducción de sondas estáticas

```powershell
# (ejecutar desde C:\Azuara\Chatsy Studio, contra objetos Git)
git grep -n -E "issueCliLease|assertCertifiedBrokerCliProfile|ensureLegacyCredentialsRetired|assertCliCredentialMigrationNotInProgress" 6a35831e3d -- src/main
git grep -n "attachChildProcess" 6a35831e3d -- src/main
git diff a850505430 c51ba6e667 -- src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts
git show 6a35831e3d:src/main/services/OpenClawService.ts | findstr /n "ensureFormalConfigValid ensureLegacyCredentialsRetired"
```







#### R01-N3 — Guard de escritura solo inspecciona parcialmente el árbol JSON (severidad ALTA)

- **Archivo / función:** `cliConfigRedaction.ts` — `assertNoSecretsForCliConfigWrite` (398-437), `detectSecretInObject` (370-391), `hasDuplicateJsonKeys` (105-171).
- **Causa raíz:** `looksJson && text.trimStart().startsWith('{')` (409-410) descarta raíces array (`[…]`); `detectSecretInObject` solo bloquea cuando la clave secreta tiene `typeof entry === 'string'` (384), por lo que objetos/arrays anidados bajo una clave secreta pasan si sus valores internos no tienen prefijo conocido; `hasDuplicateJsonKeys` se evalúa antes pero no cubre el caso raíz array cuando el guard ni entra al parser. Un objeto `{"credentials":{"value":"probe…"}}` se acepta.
- **Sonda reproducible:** array raíz con/escalar y con contenedor anidado; contenedor `credentials` con `{"value":…}` (§3.1).
- **Corrección recomendada:** eliminar la condición `startsWith('{')`; intentar `JSON.parse` para raíz objeto o array (y detectar `[` como JSON); recorrer recursivamente todo el árbol (objetos y arrays) y, si la clave es secreta y el valor no es nulo/vacío, rechazar **cualquier** valor (incluidos objetos/arrays no vacíos); aplicar el mismo walker a YAML/TOML parseados; el guard debe ejecutarse antes de `writeConfigFiles` y fallar cerrado si el formato esperado no parsea. `[REDACTED]`/`__CHERRY_` se mantienen prohibidos.
- **Criterio verificable de aceptación:** el guard rechaza todos los casos de §3.1 (root array, contenedor anidado, claves Unicode/partidas, YAML next-line/flow, TOML inline) y no llama `writeConfigFiles`; control positivo `{"max_tokens": 100}` sigue permitido.

#### R01-N4 — Selección de parser por extensión y fallback textual elude la redacción en lectura (severidad ALTA/MEDIA)

- **Archivo / función:** `cliConfigRedaction.ts` — `redactFileContent` (327-356), `AUTH_FILE_TARGET_RE` (68); `configWriter.ts` `resolveTargetPath` (27-155).
- **Causa raíz:** el branch JSON solo se activa con extensiones `.json/.jsonc` o con `trimmed` que empiece por `{`, `//` o `/*`. Un array JSON (`[...]`) o YAML en un archivo de extensión desconocida (por ejemplo `OPENCODE_CONFIG` puede apuntar a un nombre arbitrario) no entra a ningún parser y solo se le aplica `scrubRawString`, que solo detecta prefijos conocidos. El target `opencode-config` acepta `env.OPENCODE_CONFIG` sin fijar extensión/parser.
- **Sonda reproducible:** `opencode.custom` con `[{"token":"probe…"}]` o `token: probe…` (§3.1).
- **Corrección recomendada:** determinar el formato por el target/`CLI_CONFIG_FILE_SPECS` y por el parser real (no por extensión del path ni por `startsWith`); para `OPENCODE_CONFIG` y similares, intentar JSON/JSONC y YAML de forma determinista y, si ninguno valida o el contenido tiene asignaciones sensibles, devolver `[REDACTED_UNPARSEABLE_CONFIG]`; no devolver texto crudo de un archivo de configuración que no haya pasado por el saneador estructurado. Considerar usar el mismo resolvedor de targets para lectura y escritura.
- **Criterio verificable de aceptación:** array JSON y YAML en rutas sin extensión o con extensión arbitraria no filtran el centinela; un texto plano sin secretos sigue pudiendo devolverse o se marca como no saneable de forma explícita.

#### R01-N5 — Revisión de canales IPC/logs (sin fuga nueva confirmada; observación)

- **Archivo / función:** `src/main/ipc/handlers/codeCli.ts` (15-28), `CodeCliService.writeConfigFiles` (comprobado en `configWriter.ts` 253-304), `OpenClawService.sanitizeDiagnostic`/`sanitizeOpenClawDiagnostic` (138, 732-734), `DeepSeekHarnessService` catch/`sanitizeDiagnostic` (441-456, 583-585).
- **Resultado:** `read_config` aplica `redactCliConfigFilesForRenderer` antes de responder; `write_config` captura el error y devuelve solo `message`, sin contenido crudo; el guard de R01 incluye solo el target en el mensaje. No se encontró una fuga directa adicional en esos caminos; **la fuga material sigue siendo la del contenido redactado insuficientemente de §3.1** (y por tanto cruza IPC). Queda pendiente de auditoría exhaustiva cualquier log de nivel debug de terceros que pudiera volcar cuerpos de request; no se halló en los archivos revisados.
- **Recomendación:** no registrar nunca `file.content`, `config`, `serialized` ni valores de entorno; mantener el patrón de `sanitizeDiagnostic`/`redactSecretText` en errores que devuelvan `message` al renderer y añadir pruebas de que un fallo de validación de escritura no incluye el centinela ni el contenido.

### 3.3 Corrección estructural recomendada para R01 (resumen operativo)

1. Un solo clasificador de claves (NFKC/NFKD + strip de marcas/formato + compactación + allowlist benigna exacta).
2. Un solo walker de documentos parseados (objeto/array/flow/block/multilínea/inline table/duplicados) compartido por lectura y escritura.
3. Selección de formato por target/parser; fallo cerrado ante ambigüedad o parser fallido; sin fallback a `scrubRawString` sobre configuraciones.
4. Guard de escritura previo a cualquier efecto: certificar que el payload es parseable, sin duplicados, sin claves/valores secretos en cualquier profundidad y sin placeholders.
5. Pruebas permanentes (no sondas temporales) para toda la matriz de §3.1 y valores benignos.

### 3.4 Criterios verificables de aceptación (R01)

- Las 6 sondas de DIESEL y todas las variantes nuevas de §3.1 dejan de filtrar/aceptar.
- `read_config` nunca devuelve el valor centinela ni comentarios con tokens; `write_config` devuelve `{ success: false }` o `IpcError` sin efectos y sin invocar `writeConfigFiles`.
- Los documentos saneados siguen siendo parseables y conservan las claves benignas (`max_tokens`, `theme`, etc.).
- Cobertura permanente en el repo para: root array, block scalars, next-line, flow mapping, inline table, dotenv entrecomillado/multilínea, comentarios, duplicados, Unicode/zero-width/fullwidth/combining, claves partidas/sufijos, contenedores anidados y extensión arbitraria.
- Sin regresión de los mapeos de targets de `configWriter` (lectura y escritura usan el mismo formato).


