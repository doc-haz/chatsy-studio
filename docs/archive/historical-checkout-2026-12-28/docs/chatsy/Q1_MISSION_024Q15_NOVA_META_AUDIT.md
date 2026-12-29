# Q1 — MISIÓN 024-Q15-N2: META-AUDITORÍA DIFERENCIAL Q14 → Q15 (NOVA)

## Veredicto

**RETURN TO MAGNA**

No se aprueba Q1, G2/G5 ni G7. Esta meta-auditoría no sustituye la auditoría independiente de TAKESHIRO DIESEL.

| Campo | Valor |
|---|---|
| Misión | 024-Q15-N2 — Differential Meta-Audit |
| Agente | NOVA |
| Implementador | MAGNA |
| Auditor final | TAKESHIRO DIESEL |
| Fecha | 2026-12-22 |
| Modo | Read-only / finalización |
| Worktree de MAGNA | `C:\Azuara\Chatsy Studio-mission022` (no modificado; `HEAD` y `status --short` verificados limpios al inicio y al cierre) |
| Rama | `mission024q-diesel-credential-broker` |
| Checkpoint Q14 (base) | `6a35831e3ded55649684779546c2b811c62b3e5d` |
| Checkpoint Q15 auditado | `c19a484e5d9a225963031c117b4d524d1435b1cb` |
| Reporte MAGNA Q15 | `docs/chatsy/Q1_MISSION_024Q15_STRUCTURAL_REPORT.md` — SHA-256 `a16ba70561af454bcf131f7c03f835d3377778794f8a3079413e2f085f5e6b15` (verificado, coincide) |
| Log MAGNA Q15 | `docs/chatsy/Q1_MISSION_024Q15_TEST_LOG.txt` — SHA-256 `25ef6eb65022f42c520cb2ce4654b78229dfa6e1ee51499e209ef6a6b4c7b1a2` (verificado, coincide) |
| Preauditoría Q15-N (NOVA) | `docs/chatsy/Q1_MISSION_024Q15_NOVA_PREAUDIT.md` — SHA-256 aceptado por COMMAND `a0cd245302edc88657387e08f441afeb920403decc36c066a1d95a60f361d719` |
| Entregable | `docs/chatsy/Q1_MISSION_024Q15_NOVA_META_AUDIT.md` (fuera del worktree de MAGNA) |

## TL;DR

- **Integridad verificada:** `c19a484e` es descendiente directo de `6a35831e3d` (un commit de Q15); el worktree de MAGNA está limpio; los SHA-256 del reporte y del log de MAGNA coinciden exactamente con los declarados; todos los hashes de archivos clave del reporte de MAGNA coinciden con los blobs del checkpoint.
- **Gate obligatorio reproducido de forma independiente en árbol aislado:** 7 archivos / 82 pruebas → **81 PASS, 1 SKIP, 0 FAIL, exit 0**; B-03 → 3 PASS / 6 SKIP, exit 0; regresiones → 109 PASS; OAuth → 27 PASS; streams/aislamiento → 235 PASS / 1 SKIP. Total **455 PASS, 8 SKIP, 0 FAIL**, idéntico a MAGNA. `typecheck:node` y `typecheck:web` exit 0; `oxlint` 0 warnings/0 errors; `oxfmt --check` OK; `git diff --check` exit 0.
- **Sin embargo, Q1 sigue bloqueado → RETURN TO MAGNA** por hallazgos reproducibles y regresiones reales que las suites obligatorias de MAGNA no cubren:
  1. **R01 — nueva regresión en escritura TOML:** `assertNoSecretsForCliConfigWrite` acepta TOML con campos secretos para targets `-config` (`codex-config`, `vibe-config`, `grok-config`, `kimi-config`) porque intenta YAML primero y YAML interpreta TOML como escalar. Q14 rechazaba `token = "…"`; Q15 lo **acepta**.
  2. **R01 — clasificación de claves sigue eludible:** `to-ken`, `tok.en`, `token1`, `tokens`, `myTokens`, marcas combinantes, homoglifos cirílicos/griegos y sustitutos sueltos siguen filtrando en lectura y aceptándose en escritura. Se arreglaron zero-width/fullwidth (DIESEL sí cerrado), pero la clase NOVA-N2 sigue abierta.
  3. **R01 — otros residuales:** escritura directa a destinos auth (`codex-auth`, `dsh-credentials`) con `content` JSON pasa esquema Zod + guard (el chequeo auth queda después de la rama JSON); comentarios JSONC con secretos arbitrarios se aceptan al escribir; targets YAML que no terminan en `-config` (`dsh-settings`, `poolside-settings`, etc.) ahora rechazan escrituras legítimas (regresión funcional fail-closed).
  4. **B-08 (prioridad máxima) — junction en la raíz autorizada:** con `CLAUDE_CONFIG_DIR` apuntando al propio junction (o `OPENCODE_CONFIG` dentro de un directorio junction), `retireManagedCliCredentials` vuelve a **leer, limpiar y modificar un archivo exterior** (`PROBE A`/`PROBE B` reproducidas en servicio real). El caso DIESEL `home\.claude` sí queda bloqueado (`PROBE F`). Además el `.bak` sigue escribiendo el secreto original con modo por defecto (`666` observado, sin `mode: 0o600`) durante Phase 1 (`PROBE C`); `configWriter` y `launchOverlay` no fueron tocados y siguen abiertos (`B-08-N4/N5`).
  5. **R04 — rutas adicionales de NOVA aún abiertas:** `HermesDashboardService.start` sigue lanzando Hermes sin barrera; `OpenClawService.startGateway` sigue ejecutando `resolveOpenClawRuntime`/`ensureFormalConfigValid` (y `acquireGateway` hace `syncSelectedConfig`) antes de la barrera. El resto (Claude/Codex/probes/AcpManagement/acpDriver/WebUIs/terminal-method) sí queda cubierto por la barrera central en `resolveCliProgram`.
  6. **R06 — agregación ACP sin `attachChildProcess`:** `CodexSessionHost` y `AcpConnection`/`AcpProcess` ya conectan el handle real, pero `prepareAcpChatLaunch` sigue construyendo el gateway agregado en `acpLaunch.ts:147-153` **sin agregar `attachChildProcess`**; `AcpConnection` llama `gatewayLease?.attachChildProcess?.`, que queda en no-op para leases combinados. Además, la nueva rama fallback de `CodexSessionHost` introduce una **regresión de pruebas**: 4 pruebas existentes de `connections.test.ts` fallan (`dispose` llamado 3 veces en vez de 1). `terminal-detached`, revocación proactiva y poda siguen abiertas.
- **Cerrado y verificado:** las 6 sondas R01 de DIESEL; R04 de DIESEL; R05 de DIESEL/NOVA-N1 (certificación + `allowedPaths` al inicio de `issueCliLease`, sin emisiones productivas fuera de `ApiGatewayService`); handle real de Codex; junction por defecto de B-08; clasificación C de B-03 regularizada sin debilitar aserciones de no fuga/escritura; R02/R03/R07/R08 preservados (gate en verde).
- **Observación de salud de pruebas:** al ejecutar completo `g0Mission024o1SecretBoundary.test.ts` (MAGNA solo ejecutó `-t B-03`) aparecen 4 fallos históricos Opción B (B-04 ×1, B-11 ×2, B-18 ×1) sobre rutas/símbolos que Q15 no tocó; no son regresiones de Q15 pero el archivo está rojo si se ejecuta completo. `connections.test.ts` tiene además 3 fallos ambientales/preexistentes (locale, EPERM de symlink, separador de ruta Windows) más los 4 Codex atribuibles a Q15.

## 1. Verificación de checkpoint, ascendencia e integridad

- `git rev-parse c19a484e5d9a225963031c117b4d524d1435b1cb` → `c19a484e5d9a225963031c117b4d524d1435b1cb`.
- `git merge-base --is-ancestor 6a35831e3ded55649684779546c2b811c62b3e5d c19a484e5d9a225963031c117b4d524d1435b1cb` → éxito (`ANCESTOR_OK`). Único commit entre Q14 y Q15: `c19a484e5d fix(cli-broker): structural security closure for R01, R04, R05, R06, B-08 and B-03 (024-Q15)`.
- Worktree de MAGNA: rama `mission024q-diesel-credential-broker`, `HEAD = c19a484e5d9a225963031c117b4d524d1435b1cb`; `git status --short` vacío antes y después de la auditoría. No se escribió en ese worktree.
- Archivos cambiados Q14→Q15 (13): 2 docs nuevos (`Q1_MISSION_024Q15_STRUCTURAL_REPORT.md`, `Q1_MISSION_024Q15_TEST_LOG.txt`) y 11 de `src` (los 7 archivos productivos abajo + 2 pruebas modificadas + `q15StructuralClosure.test.ts` nuevo). Nada en `packages`, `native`, `package.json`, `pnpm-lock.yaml`, `tsconfig*.json` ni `vitest.config.ts`.
- Verificación de los SHA-256 declarados por MAGNA: reporte y log **coinciden**; los hashes de `q15StructuralClosure.test.ts` (`F774…`), `cliConfigRedaction.ts` (`046F…`), `retireManagedCliCredentials.ts` (`6BD6…`), `ApiGatewayService.ts` (`A715…`), `cliProgram.ts` (`2A79…`), `stdioProcess.ts` (`95EC…`), `CodexSessionHost.ts` (`4D01…`), `AcpProcess.ts` (`073F…`), `AcpConnection.ts` (`1478…`) **coinciden** con los blobs del checkpoint (tabla completa en §12).
- La preauditoría Q15-N (`a0cd2453…`) fue recibida por COMMAND con ese hash; no se modificó.

## 2. Metodología, aislamiento y restricciones

- Análisis de solo lectura mediante objetos Git (`git show`/`git cat-file`/`git grep`/`git diff`) y extracción aislada del árbol completo Q15 en el scratchpad de sesión (`full15`). El worktree de MAGNA nunca fue cwd de escritura ni de pruebas.
- Para ejecutar Vitest de forma fiel e independiente: `packages`, `native`, `package.json`, `pnpm-lock.yaml`, `tsconfig*.json` y `vitest.config.ts` son **idénticos** entre Q15 y el HEAD del workspace principal (`git diff --stat b5393e94f1 c19a484e…` vacío); la extracción aislada enlazó `node_modules` al workspace principal y `packages`/`native` a los árboles idénticos con `dist` compilado. Node `v24.24.0`, Vitest `5.1.2`. Los logs de ejecución y sondas quedaron en el scratchpad de sesión (hashes en §12).
- Pruebas ejecutadas de forma independiente: las suites obligatorias del reporte MAGNA (gate 7 archivos con `--maxWorkers=1`, B-03 con `-t B-03`, 109 regresiones con `--maxWorkers=4`, OAuth, streams/aislamiento), `typecheck:node`, `typecheck:web`, `oxlint`, `oxfmt --check`, `git diff --check`, más suites adicionales (`g0Mission024o1SecretBoundary.test.ts` completo y `connections.test.ts`) y sondas propias R01/R05/B-08/auth-target en archivos temporales dentro de `full15` (nunca en el repositorio).
- Sin credenciales reales, sin contactar proveedores, sin red, sin solicitar elevación, sin push, sin ZIP, sin publicación, sin modificar código productivo ni pruebas existentes del repo. **Norton:** protecciones activas, sin exclusiones ni cambios de configuración; todas las ejecuciones de esta sesión usaron `cmd.exe`/Node (no PowerShell). No se asume que la detección `IDP.HELU.PSE97` sea falso positivo sin evidencia suficiente (ver §13).

## 3. Matriz diferencial Q14 → Q15

Estados usados individualmente: **CLOSED VERIFIED**, **STILL OPEN**, **PARTIALLY MITIGATED**, **NOT TESTED**, **FALSE POSITIVE WITH EVIDENCE**, **NEW REGRESSION**.

### 3.1 Hallazgos originales de DIESEL (Q14) contrastados contra Q15

| ID / frente | Hallazgo Q14 | Evidencia Q15 | Estado |
|---|---|---|---|
| D-R01-1 | `write_config` aceptaba array JSON raíz `[...]` con `token` | `assertNoSecretsForCliConfigWrite` ahora entra al parser JSON para `[`; test `[Q14-R01-1]` PASS; sonda Q15 → `WRITE REJECTED … credential field "token" … [0]` | **CLOSED VERIFIED** |
| D-R01-2 | Lectura YAML block scalar (`token:` con indicador de bloque) filtraba líneas de continuación | `redactYamlText` parsea documento y re-serializa; test `[Q14-R01-2]` PASS; sonda → `SCRUBBED` (`token: "[REDACTED]"`) | **CLOSED VERIFIED** |
| D-R01-3 | Lectura TOML multilínea `"""…"""` filtraba continuación | `redactTomlText` parsea con `smol-toml` y re-serializa; test `[Q14-R01-3]` PASS; sonda → `SCRUBBED` | **CLOSED VERIFIED** (lectura original; la variante de **escritura** TOML es NEW REGRESSION, ver R01-N6) |
| D-R01-4 | Lectura dotenv multilínea comillada filtraba | parser dotenv estricto multilínea; test `[Q14-R01-4]` PASS; sonda → `SCRUBBED` | **CLOSED VERIFIED** |
| D-R01-5 | Comentario YAML `# old token: …` permanecía literal | YAML parse+stringify elimina comentarios; test `[Q14-R01-5]` PASS; sonda → salida sin comentario/secreto | **CLOSED VERIFIED** (comentario JSONC en escritura sigue abierto, ver R01-N3) |
| D-R01-6 | Clave `tok\u200ben` eludía clasificación en lectura y escritura | `isSecretKey` fail-closed ante Unicode invisible/format; test `[Q14-R01-6]` PASS; sonda → `SCRUBBED` / `WRITE REJECTED` | **CLOSED VERIFIED** (otras variantes de clave siguen abiertas, ver R01-N2) |
| D-R04 | `LocalClaudeConnection→resolveClaudeLaunch` y `codexLaunch→resolveCliProgram` no esperaban barrera de migración | Barrera central añadida en `resolveCliProgram` (`cliProgram.ts:136-141`); test `[R04-ADV]` bloquea `resolveCliProgram`/`resolveClaudeLaunch`/`resolveCodexLaunch` (3/3); resultado del gate PASS | **CLOSED VERIFIED** (rutas NOVA-N3/N4 siguen abiertas) |
| D-R05 | `issueCliLease` no validaba certificación; ACP/OpenClaw/DSH emitían `csb-` no certificados | `ApiGatewayService.ts:630-638` valida `assertCertifiedBrokerCliProfile` + `allowedPaths` antes de Vault/listener; test `[R05-ADV]` PASS; grep productivo muestra único `cliLeaseRegistry.issue` en `ApiGatewayService.ts:651` | **CLOSED VERIFIED** (identidad residual N2; política N3 fail-closed) |
| D-R06 | Codex y ACP sin handle real; `AcpChatGateway.attachChildProcess` sin llamador | Codex: `CodexSessionHost.ts:239-249` + `stdioProcess.ts` `onChildSpawned` → **CLOSED VERIFIED**; ACP: `AcpProcess.ts:46-50` y `AcpConnection.ts:680-683` conectan callback, pero el agregado `acpLaunch.ts:147-153` sigue sin `attachChildProcess` → | **PARTIALLY MITIGATED** (Codex cerrado; agregación ACP abierta + regresión de pruebas Codex, ver R06-N6) |
| D-B08 | Junction en `home\.claude` modificaba archivo exterior | `assertSafePathChain` recorre componentes y rechaza symlink/junction; `PROBE F` (servicio real) bloquea y preserva hash; test `[Q14-B08-JUNCTION]` PASS | **CLOSED VERIFIED** (sonda original); variante raíz/`CLAUDE_CONFIG_DIR`+`OPENCODE_CONFIG` sigue **STILL OPEN** (N1) |
| D-B03 | Expectativa histórica Opción B incompatible con contrato Q0 (`IpcError`/desaparición total) — clasificación C | `g0Mission024o1SecretBoundary.test.ts` #3 regularizado; ejecución independiente `3 passed \| 6 skipped`, exit 0; aserciones de no fuga/escritura preservadas; #1/#2 sin cambios respecto Q13 | **CLOSED VERIFIED (C regularizado)** con observación de cobertura/archivo completo (§10) |
| D-R02/R03/R07/R08 | Preservación solicitada | Gate obligatorio Q0+Q11+Q13+Q15+launchBinding y regresiones reproducidos: 81 PASS/1 SKIP, 109 PASS; `q0BrokerContract` A-03/A-04 adaptados (§10) | **CLOSED VERIFIED** (preservados) |

### 3.2 Hallazgos adicionales de NOVA (Q14) y nuevos Q15-N2

| ID | Hallazgo | Evidencia Q15 | Estado |
|---|---|---|---|
| R01-N1 | Parsers por línea YAML/TOML/dotenv dejaban pasar estructuras válidas | Lectura: parsers estrictos + re-serialización cierran YAML block/next-line/flow/duplicados, TOML multilínea/inline y dotenv multilínea/comillas; multi-doc YAML falla cerrado (`[REDACTED_UNPARSEABLE_CONFIG]` / write rechazado). Escritura: parser por formato funciona para YAML `-config` y dotenv, pero **TOML `-config` se interpreta primero como YAML** (R01-N6) y targets YAML sin sufijo `-config` se rechazan (R01-N8) | **PARTIALLY MITIGATED** |
| R01-N2 | Clasificación de claves eludible por Unicode/separadores/sufijos | Zero-width y fullwidth **corregidos** (NFKC + invisible fail-closed). Siguen filtrando/aceptándose: `to-ken`, `tok.en` (lectura), `token1`, `tokens`, `myTokens`, `to\u0301ken` (combining), letras cirílicas/griegas homoglifas (`tоken`, `tοken`), surrogate suelto. Sondas Q15 ejecutadas contra copia literal `cliConfigRedaction.ts` | **STILL OPEN** / **PARTIALLY MITIGATED** (subconjunto DIESEL cerrado; clase abierta) |
| R01-N3 | Guard de escritura inspeccionaba parcialmente el árbol JSON | Root array y contenedor secreto anidado (`{"credentials":{"value":…}}`) **corregidos** y con test. Siguen abiertos: (a) destinos auth con contenido JSON pasan esquema Zod + guard porque la rama JSON va antes de `AUTH_FILE_TARGET_RE` (R01-N7); (b) comentarios JSONC con secreto arbitrario se aceptan al escribir (el guard dice rechazar comments) | **PARTIALLY MITIGATED** |
| R01-N4 | Selección de parser por extensión y fallback textual eludía redacción en lectura | Lectura desconocida ahora devuelve `[REDACTED_UNPARSEABLE_CONFIG]` (extensión desconocida no filtra); `.yaml` con JSON/array raíz parsea; `.toml` inline/multiline redacta; dotenv colon/malformado falla cerrado | **CLOSED VERIFIED** |
| R01-N5 | Revisión de canales IPC/logs | `code_cli.read_config/write_config` sin eco de contenido crudo en errores (solo target/mensaje); no se encontró fuga nueva en las rutas revisadas | **CLOSED VERIFIED** (observación; no era hallazgo bloqueante) |
| **R01-N6 (nueva)** | **Escritura TOML acepta secretos en targets `-config`** | `codex-config` con `token = "P"`, `api_token = "P"`, `apiKey = "P"`, inline table, multiline string; `vibe-config`, `grok-config`, `kimi-config` → `WRITE ACCEPTED`. Causa: `targetLower.endsWith('-config')` intenta YAML primero y YAML interpreta las asignaciones TOML como escalar; `detectSecretInObject` solo ve string, no claves secretas. **Q14 rechazaba `token = "P"`** (probado con copia Q14), Q15 lo acepta | **NEW REGRESSION** |
| **R01-N7 (nueva)** | **Escritura directa a destinos auth con JSON** | Probe ejecutado: `codeCliRequestSchemas['code_cli.write_config'].input.safeParse` con `{ target:'codex-auth', content:'{"theme":"dark","value":"opaque-data"}' }` y `dsh-credentials` → `AUTH_TARGET_PROBE {"codexSchemaSuccess":true,"dshSchemaSuccess":true,"codexGuard":"accepted","dshGuard":"accepted"}`. `writeCliConfigFiles` permite estos targets (`CLI_CONFIG_TARGETS` incluye `codex-auth`/`dsh-credentials`) y escribe `content` si no hay `delete`. La comprobación auth de línea 605 queda inalcanzable cuando el contenido empieza por `{` | **STILL OPEN** (preexistente; no estaba listado en Q14) |
| **R01-N8 (nueva)** | **Regresión funcional en targets YAML/TOML sin sufijo esperado** | `poolside-settings`, `dsh-settings`, `omp-settings`, `omp-models`, `dsh-profile`, `dsh-headless-profile`, `dsh-acp-profile`, etc. tienen `language: 'yaml'` en `CLI_CONFIG_FILE_SPECS` pero el guard decide por sufijo de `target` (`.yaml`/`.yml`/`-config`); con contenido YAML legítimo lanza `unsupported config format`. `hermes-config`/`goose-config`/`trae-config` sí entran por `-config`. No filtra secretos (fail-closed) pero rompe escritura legítima | **NEW REGRESSION** (funcional, fail-closed) |
| R04-N1 | `resolveCliProgram` sin barrera central dejaba rutas activas | Barrera añadida en `cliProgram.ts:136-141`; cubre estáticamente Claude, Codex, probes, `AcpManagement`, `acpDriver`, WebUIs, `prepareAcpChatLaunch` (barrera propia + central). Test `[R04-ADV]` PASS | **CLOSED VERIFIED** |
| R04-N2 | `terminal-method` salía antes de la barrera y `openTerminal` no la aplicaba | En Q15 `resolveLocalRuntimeTerminalAuth` solo tiene implementación real en el adaptador ACP (`acpDriver.resolveTerminalAuth` → `AcpManagement.run` → `resolveAcpLaunch` → `resolveCliProgram` barrera); adaptadores no-ACP no implementan `resolveTerminalAuth` y lanzan “does not support terminal login”. La otra rama de `openLocalAgentTerminal` llama `resolveLocalAgentCli` (barrera + central). `openTerminal` sigue sin barrera propia (riesgo residual si aparece un futuro llamador directo) | **CLOSED VERIFIED (indirecto)**; residual defensa en profundidad |
| R04-N3 | `HermesDashboardService.start` sin barrera | Archivo sin cambios Q14→Q15 (hash igual); `start()` llama `resolveRuntime()` y `spawnAndWaitForReady()` (`:107-116`, `:158-204`), sin `ensureLegacyCredentialsRetired` ni `resolveCliProgram`; `HERMES_HOME/config.yaml` y `.env` están en los candidatos de migración | **STILL OPEN** |
| R04-N4 | `OpenClawService.startGateway` ejecuta preflight antes de la barrera | Archivo sin cambios Q14→Q15; `resolveOpenClawRuntime()` y `ensureFormalConfigValid(runtime)` en `:1152-1153` (el segundo ejecuta `validateConfig`/comandos y puede migrar/escribir config en `:902-929`) antes de la barrera `:1178-1182`; `acquireGateway` (`:1078-1094`) además ejecuta `syncSelectedConfig` y `startGateway` antes de cualquier barrera | **STILL OPEN** (R05 ahora rechaza el lease OpenClaw, pero el preflight/proceso ya corrió) |
| R04-N5 | Cobertura de concurrencia insuficiente | Nuevo `[R04-ADV]` solo cubre 3 funciones (`resolveCliProgram`, `resolveClaudeLaunch`, `resolveCodexLaunch`) con mock de `CodeCliService`; no hay pruebas de `AcpManagement`/`acpDriver`/WebUIs/probes/openTerminal/Hermes/OpenClaw preflight ni de concurrencia con migración pausada (Q13 probaba solo `resolveLocalAgentCli`) | **PARTIALLY MITIGATED** (brecha de verificación) |
| R05-N1 | `issueCliLease` no validaba certificación; ACP/OpenClaw/DSH emitían leases | `ApiGatewayService.ts:630-638` valida perfil + `allowedPaths` como primera instrucción (antes de `cliStopping`, Vault, listener); `[R05-ADV]` PASS con rechazos `junie`, `deepagents`, `openclaw`, `deepseek-harness`, `unknown-cli`, `CLAUDE-CODE`, `' claude-code'`, `'claude-code '` y cross-profile; único `cliLeaseRegistry.issue` productivo en `ApiGatewayService.ts:651` | **CLOSED VERIFIED** |
| R05-N2 | Confusión de identidad: `presetId` como `cliTool` y claims autoafirmados | Exploit actual cerrado por perfil certificado + `allowedPaths` en emisor; IDs de presets reales verificados (`claude`, `codex`, `junie`, `deepagents`) no colisionan con `claude-code`/`openai-codex`. Persiste el diseño: `acpLaunch.ts:82` sigue pasando `config.presetId ?? 'acp'` como `cliTool`; un futuro preset con id certificado podría confundirse si no se mapea explícitamente; `launchKind` no se valida contra perfil | **PARTIALLY MITIGATED** (sin exploit actual) |
| R05-N3 | Política pendiente OpenClaw/DSH/ACP | Ahora fallan cerrados en `issueCliLease` (allowlist solo `claude-code`/`openai-codex`); MAGNA documenta funcionalidad restringida (modalidades nativas preservadas). Sin pruebas negativas por llamador en la suite Q15 (solo unit `[R05-ADV]`) | **CLOSED VERIFIED** (fail-closed; cobertura por llamador pendiente como observación) |
| R06-N1 | Codex y ACP sin handle real / `attachChildProcess` sin llamador | Codex: `CodexSessionHost.ts:189` usa `LaunchModelBinding`, `:239-249` envuelve `spawnStdio` con `spawnLocalAgentStdio(..., onChildSpawned)` y llama `modelBinding.attachChildProcess(child)`; fallback `exit/close/error` añadido. ACP: `AcpProcess.ts:46-50` pasa `onChildSpawned`, `AcpConnection.ts:680-683` llama `this.gatewayLease?.attachChildProcess?.(child)`. Prueba `[R06-ADV]` valida spawn fallido → lease revocado. **Pero** gateway agregado ACP sin attach (N2) y sin prueba de integración Codex/ACP real | **PARTIALLY MITIGATED** |
| R06-N2 | Agregado ACP y API de spawn sin vínculo directo | `stdioProcess.ts` añade `onChildSpawned(child)` y se ejecuta antes de I/O; `AcpProcess.open` acepta callback. **Sigue abierto:** `prepareAcpChatLaunch` (`acpLaunch.ts:147-153`) agrega `leases=[prepared?.gateway, modelBinding]` en un objeto con solo `dispose`/`modelSwitch` (sin `attachChildProcess`); `AcpProcess.open` no adjunta su lease `acquireGateway` mediante el callback (solo `releaseGateway` por `exited`); `AcpConnection` llama `gatewayLease?.attachChildProcess?.` → no-op para el agregado | **PARTIALLY MITIGATED** / agregación **STILL OPEN** |
| R06-N3 | `terminal-detached` sin revocación por salida | `localAgentCli.ts:123-155` y `LocalAgentOverlayService` sin cambios; lease terminal sin handle, `retainUntilStop` hasta cierre de app/TTL (30m/45m); overlay con archivo de settings puede persistir hasta stop | **STILL OPEN** (riesgo residual documentado) |
| R06-N4 | Revocación proactiva incompleta al deshabilitar proveedor/modelo | `ApiGatewayService` sin cambios en suscripciones; solo Vault bloqueado/stop/OAuth session clear revocan (`:145-159`); deshabilitar proveedor/modelo a mitad de lease se refleja en la siguiente petición (`resolveLiveLeaseTarget`), no aborta stream en vuelo | **STILL OPEN** |
| R06-N5 | Registros de lease no se podan; attach tardío puede perder `error` | `cliLeaseRegistry.ts` sin cambios; `byId`/`byHash` retienen estados terminales; `attachChildProcess` tardío no recupera `error` ya emitido (solo verifica `exitCode`/`signalCode`) | **STILL OPEN** (residual bajo) |
| **R06-N6 (nueva)** | **Regresión en `connections.test.ts` por fallback Codex** | Q15 añade listeners fallback `child.once('exit'/'close'/'error', () => this.modelBinding?.dispose())` (`CodexSessionHost.ts:239-249`) cuando el binding no tiene `attachChildProcess` (stub de pruebas). Al cerrar, `dispose` se invoca 3 veces (host + exit + close); 4 pruebas Codex gateway fallan (`expected vi.fn() to be called 1 times, but got 3 times`): `uses the bound gateway model in Codex with resume token undefined/native-session`, `rejects resuming a native Codex thread…`, `starts a fresh Codex thread…` (`connections.test.ts:1609-1701`). Reproducido en aislamiento; 2/2 en filtro y 4 en suite completa | **NEW REGRESSION** |
| B-08-N1 | Junctions/symlinks/reparse en cualquier ancestro eluden frontera | `assertSafePathChain` (`retireManagedCliCredentials.ts:451-508`) recorre componentes desde `root` y rechaza `isSymbolicLink()`/realpath fuera; `PROBE F` default `home\.claude` bloqueado. **Sigue abierto:** no valida el propio `root`; `discoverCandidateFiles` toma `root=env.CLAUDE_CONFIG_DIR` (candidato antes del default, dedupe conserva primero) o `dirname(OPENCODE_CONFIG)`; si el root es junction, `realpathSync(root)` es el exterior y el target queda “dentro”. `PROBE A`/`PROBE B` con servicio real: `cleanedFiles` incluye ruta exterior, hash cambia, secreto eliminado del archivo exterior | **PARTIALLY MITIGATED / STILL OPEN (variante reproducida)** |
| B-08-N2 | Temporales/backups predecibles, sin `O_EXCL`, secretos originales y modo por umask | `flag:'wx'` en tmp/bak (`:744-745`) bloquea pre-colocación symlink/hardlink (`PROBE E`: EEXIST, víctima intacta, target intacto); limpieza/rollback normal borra `.tmp/.bak`. **Sigue abierto:** nombres `${file}.chatsy-retire-${pid}.tmp/.bak` predecibles; `.bak` escribe `item.original` (secretos legacy) con modo por umask sin `mode: 0o600` (`PROBE C`: existe en Phase 1 con secreto original, modo observado `666`; si el proceso muere/crashea antes de Phase 3 puede quedar en disco; comentario “without leaking secrets” falso) | **PARTIALLY MITIGATED** (secret backup/mode STILL OPEN) |
| B-08-N3 | TOCTOU entre comprobación/lectura y escritura/rename | Re-verificación antes de tmp/bak y antes de rename; `PROBE D` sustituye `.claude` por junction en `onBeforeRename` → bloqueado con `Unsafe path detected immediately before atomic rename`, exterior intacto. Ventana residual entre re-verificación síncrona y syscall/apertura sigue existiendo (Windows Node sin `openat`/handle-relative); MAGNA lo reconoce como mitigación parcial, no garantía | **PARTIALLY MITIGATED** (residual TOCTOU teórico/OS) |
| B-08-N4 | `configWriter.resolveWritePath` sigue symlinks/junctions fuera de raíz y escribe/borra ahí | `configWriter.ts` **sin cambios** Q14→Q15 (hash `7ca0e451…` idéntico). `resolveWritePath` (`:227-240`) hace `realpath`/`readlink` y `writeCliConfigFiles` (`:273-285`) escribe/hard-deletea el path resuelto sin containment; `write_config` puede redirigir write/delete fuera de la config esperada con symlink/junction en target/padre; TOCTOU entre realpath y `atomicWriteFile` | **STILL OPEN** (código idéntico; no se ejecutó prueba nueva de servicio en Q15) |
| B-08-N5 | `launchOverlay` write-back temporal predecible y confianza del manifiesto | `launchOverlay.ts` **sin cambios** Q14→Q15 (hash `3dd480a6…` idéntico); `writeBack` usa temporal `${real}.cherry-${pid}-${Date.now()}` + `copyFile`/`rename`; `reconcileLaunchOverlay` confía en `manifest.realHome`/niveles sin validación de contención; generados a `0o600` pero directorio por umask | **STILL OPEN** (endurecimiento residual) |
| B-03 / A-03 / A-04 | Regularización C y adaptación de pruebas | Ver §10; B-03 3 PASS/6 SKIP exit 0; #1/#2/#3 preservan no-fuga/no-escritura; A-03/A-04 adaptados a perfiles certificados sin debilitar aserciones de seguridad; multi-protocolo movido a `CliLeaseRegistry.verify`; ver observación de archivo completo | **CLOSED VERIFIED (C regularizado)** con observaciones de cobertura |

## 4. R01 — Sanitización estructural (NO CERRADO / regresión nueva)

### 4.1 Sondas ejecutadas contra el archivo Q15

Se ejecutaron las sondas Q14 (mismas entradas) y una sonda ampliada contra copias **literales** del checkpoint de `cliConfigRedaction.ts` (hash `046f52b4…`, idéntico al blob) con Node `v24.24.0`. Salidas completas: `r01_q14_probe_on_q15.txt` (`0117ed2a…`), `r01_q15_extra_out.txt` (`5347405a…`). Resumen exacto:

| Caso de sonda | Lectura Q15 (`redactCliConfigFilesForRenderer`) | Escritura Q15 (`assertNoSecretsForCliConfigWrite`) | Estado |
|---|---|---|---|
| Control JSON `{"token":"P"}` / array raíz `.json` | `SCRUBBED` (`token: "[REDACTED]"`) | `REJECTED` (root array y objeto) | **CLOSED VERIFIED** |
| YAML block scalar / next-line / flow mapping / duplicados / JSON-en-YAML | `SCRUBBED` (duplicados → `[REDACTED_UNPARSEABLE_CONFIG]`) | `REJECTED` (target `hermes-config`/`goose-config`/`trae-config`; duplicado → invalid) | **CLOSED VERIFIED** |
| YAML comment `# token: P` | `SCRUBBED` (se elimina comentario) | `REJECTED` (comments forbidden) | **CLOSED VERIFIED** |
| YAML multi-documento (`a: 1\n---\ntoken: P`) | `[REDACTED_UNPARSEABLE_CONFIG]` | `REJECTED` (invalid/unsupported) | **CLOSED VERIFIED** (hipótesis de fuga descartada: **FALSE POSITIVE WITH EVIDENCE**) |
| TOML multilínea / inline table (lectura) | `SCRUBBED` (`[provider] token = "[REDACTED]"`) | — | **CLOSED VERIFIED** (lectura) |
| TOML `token = "P"` / `api_token` / `apiKey` / inline / multiline en `codex-config`, `vibe-config`, `grok-config`, `kimi-config` (escritura) | — | **`WRITE ACCEPTED` en todos** (Q14: `token = "P"` era `REJECTED … credential field "token" is forbidden`; Q14 ya aceptaba inline table) | **NEW REGRESSION** (R01-N6) |
| dotenv multilínea / clave entrecomillada | `SCRUBBED` (`TOKEN=[REDACTED]`) | `REJECTED` (`credential field "TOKEN" is forbidden`) | **CLOSED VERIFIED** |
| dotenv `TOKEN: P` (colon) | `[REDACTED_UNPARSEABLE_CONFIG]` | `REJECTED` (invalid payload) | **CLOSED VERIFIED** |
| JSON zero-width `tok\u200ben` y fullwidth `ｔｏｋｅｎ` | `SCRUBBED` (valor `[REDACTED]`) | `REJECTED` | **CLOSED VERIFIED** (DIESEL) |
| JSON `to-ken`, `tok.en` (lectura), `token1`, `tokens`, `myTokens`, `to\u0301ken`, `t\u043eken`, `t\u03bfken`, `tok\ud800en` | **`LEAK`** (valor literal) | **`WRITE ACCEPTED`** (también `tok.en`, `tokens`, `myTokens`, homoglifos, surrogate; `accessToken1` sí se rechaza) | **STILL OPEN** (R01-N2) |
| Contenedor secreto anidado `{"credentials":{"value":"P"}}` y array raíz anidado | `SCRUBBED` | `REJECTED` (`Credential field "credentials"…`) | **CLOSED VERIFIED** |
| Extensión desconocida (`opencode.custom`) con array JSON, objeto JSON, YAML mapping, prefijo `sk-` | `SCRUBBED` / `[REDACTED_UNPARSEABLE_CONFIG]` | no aplica | **CLOSED VERIFIED** (R01-N4) |
| JSONC `// token: P` / `/* token: P */` | `SCRUBBED` (comentarios eliminados) | **`WRITE ACCEPTED`** (el comentario original se escribiría tal cual) | **STILL OPEN** (residual N3) |
| `codex-auth` / `dsh-credentials` con `content` JSON (`{"value":"opaque-data"}`) | — | **esquema Zod `success: true` + guard `accepted`** (`AUTH_TARGET_PROBE`) | **STILL OPEN** (R01-N7) |
| Targets YAML `poolside-settings`, `dsh-settings` con YAML legítimo | — | `REJECTED … unsupported config format` | **NEW REGRESSION funcional** (R01-N8) |

### 4.2 Hallazgos abiertos / nuevos (archivo, causa raíz, severidad, sonda, corrección, aceptación)

**R01-N6 — Regresión: escritura TOML acepta credenciales en targets `-config` (severidad ALTA)**
- **Archivo/función:** `src/main/services/cliHost/cliConfigRedaction.ts` — `assertNoSecretsForCliConfigWrite` (`:609-668`), rama `targetLower.endsWith('.toml') || targetLower.endsWith('-config')` (`:609`), intento YAML primero para `-config` (`:623-641`). Targets TOML reales: `codex-config`, `vibe-config`, `grok-config`, `kimi-config` (`src/shared/cliConfig/targets.ts:169,172,199,204`).
- **Causa raíz:** el formato se decide por sufijo del id de target, no por `CLI_CONFIG_FILE_SPECS[target].language`. Para `codex-config` (language `toml`) el código no entra en `endsWith('.toml')`; intenta `parseYamlDocument(text)` y YAML acepta asignaciones TOML como un escalar/línea válidos (`doc.toJS()` string), por lo que `detectSecretInObject` solo evalúa `hasSecretValue(text)` (prefijos conocidos) y no ve `token`/`api_token`/`apiKey`; nunca intenta `parseToml`. Q14 (validación por línea) rechazaba `token = "P"`.
- **Sonda reproducible:** `assertNoSecretsForCliConfigWrite([{ target:'codex-config', content:'token = "probeArbitraryTokenValue123456"\nmodel = "gpt-5"\n' }])` → Q15 **no lanza**; Q14 (misma llamada) lanza `Refused write_config ... credential field "token" is forbidden`. Variantes aceptadas: `api_token`, `apiKey`, inline table, multiline string, `vibe-config`, `grok-config`, `kimi-config`. El flujo IPC `code_cli.write_config` llama este guard y después `CodeCliService.writeConfigFiles` → `writeCliConfigFiles` (`configWriter.ts:253-286`), que escribe `file.content`.
- **Corrección:** seleccionar parser por `CLI_CONFIG_FILE_SPECS[target].language` (no por sufijo); para `toml` usar exclusivamente `parseToml` y rechazar si no parsea; para YAML usar `yaml`; para JSON `JSON.parse`/JSONC; validar el árbol completo (claves secretas y valores) y, si se acepta escritura estructurada, re-serializar canónicamente o rechazar payloads con comentarios; nunca caer a otro parser por comodidad.
- **Aceptación:** `token = "P"` / `api_token = "P"` / `apiKey = "P"` / inline table / multiline string sobre cada target TOML se rechazan; configs TOML benignas (`model_provider`, `model`, números) se aceptan y escriben; test permanente parametrizado por `CLI_CONFIG_TARGET_IDS` con language `toml`; guard en el gate Q0/Q11/Q15.

**R01-N2 — Clasificación de claves sigue eludible (severidad ALTA; parcialmente mitigado)**
- **Archivo/función:** `cliConfigRedaction.ts` — `normalizeKeyForClassification` (`:114-122`), `isSecretKey` (`:124-134`), `SECRET_KEY_PATTERNS` (`:86-87`).
- **Causa raíz:** `normalizeKeyForClassification` convierte cada carácter no alfanumérico en `_` y separa por `_`; `to-ken` → `to_ken` (segmentos `to`,`ken`), `tokens`/`token1`/`myTokens` no están en `SECRET_KEY_SEGMENTS` ni coinciden con los patrones compuestos; NFKC compone `to\u0301ken`→`tóken` y `ó` se vuelve `_` (`t_ken`); Cyrillic/Greek homoglyph no se transliteran; surrogate suelto no se normaliza. `BENIGN_TOKEN_KEYS` solo protege la lista allowlist.
- **Sonda reproducida:** lectura y escritura con `{"to-ken":"P"}`, `{"tok.en":"P"}`, `{"token1":"P"}`, `{"tokens":"P"}`, `{"myTokens":"P"}`, `{"to\u0301ken":"P"}`, `{"t\u043eken":"P"}`, `{"t\u03bfken":"P"}`, `{"tok\ud800en":"P"}` → `LEAK` / `WRITE ACCEPTED` (tabla §4.1).
- **Corrección:** construir un canónico compacto por clave: NFKC + NFD quitando `\p{M}`, `\p{Cf}` y caracteres invisibles; mapear homoglifos/confusables conocidos o **fail-closed** si la clave contiene letras no ASCII sospechosas; eliminar separadores y compactar (`to-ken`, `tok.en`, `token1`, `tokens` → contienen `token`), aplicar allowlist benigna **antes** de la comprobación compacta, y usar el mismo clasificador en lectura y escritura.
- **Aceptación:** todas las claves anteriores se redactan (lectura) y se rechazan (escritura); `max_tokens`/`maxTokens`/`tokenizer` siguen permitidos; pruebas permanentes de claves separadas/plurales/sufijos/Unicode/homoglifos/surrogates.

**R01-N3 (residual) — Comentarios JSONC y orden del guard auth**
- **Causa:** la rama JSON (`:580-603`) hace `stripJsoncComments` y valida el objeto, pero `writeCliConfigFiles` persiste el texto original con comentarios; el guard no rechaza comentarios JSONC como sí hace en YAML/TOML/dotenv (`:610-612`, `:651-653`, `:671-673`), contradiciendo su docstring (`:556`). Además `AUTH_FILE_TARGET_RE` (`:605`) se evalúa **después** de la rama JSON (`:580`), por lo que contenido JSON en `codex-auth`/`dsh-credentials` nunca llega a la prohibición de escritura directa a auth.
- **Corrección:** mover la prohibición de targets auth antes de cualquier rama de formato (salvo `delete`); rechazar comentarios en escritura JSONC o re-serializar sin comentarios; validar/rechazar `content` para targets `codex-auth`/`dsh-credentials` en el esquema Zod (`z.union` actual acepta content para `codex-auth` porque el primer brazo usa `z.enum(CLI_CONFIG_TARGET_IDS)`).
- **Aceptación:** `{target:'codex-auth', content:…}` y `{target:'dsh-credentials', content:…}` fallan en esquema y/o guard; `// token: P` y `/* token: P */` no se escriben; `codex-auth` solo admite `delete:true`; tests IPC y unitarios.

**R01-N8 — Regresión funcional: formato inferido por sufijo de target**
- **Causa:** `assertNoSecretsForCliConfigWrite` decide YAML/TOML/JSON/dotenv por `targetLower.endsWith(...)`; `CLI_CONFIG_FILE_SPECS` declara `language` para cada target (`targets.ts:105-216`). Targets YAML como `dsh-settings`, `dsh-profile`, `dsh-headless-profile`, `dsh-acp-profile`, `dsh-credentials`, `omp-settings`, `omp-models`, `poolside-settings` no terminan en `.yaml`/`-config`/`.env`; toda escritura legítima se rechaza con `unsupported config format`. `dsh-credentials` sí cae en `AUTH_FILE_TARGET_RE` antes (fail-closed correcto), pero los demás quedan inutilizables.
- **Corrección:** usar `CLI_CONFIG_FILE_SPECS[target].language` (importar el mapa compartido) o tabla explícita; pruebas positivas para cada target con contenido benigno y negativas con secreto.
- **Aceptación:** cada target de `CLI_CONFIG_TARGET_IDS` con `language` yaml/toml/json/dotenv acepta contenido benigno del formato correcto y rechaza secretos; ningún target queda “unsupported”.

### 4.3 Criterios de aceptación R01

1. Todas las sondas de §4.1 (incluidas DIESEL 6/6 + variantes nuevas) no contienen el valor sonda en `read_config` ni pasan el guard de `write_config`.
2. Los controles benignos (`max_tokens`, JSONC/TOML/YAML/dotenv legítimos, targets YAML actualmente bloqueados) se preservan según `language`.
3. No existe escritura directa a destinos auth por `content`; comentarios JSONC no se persisten con secretos; el guard usa parser según `CLI_CONFIG_FILE_SPECS`.
4. Pruebas permanentes en el repo y gate Q0/Q11/Q15; sin debilitar tests existentes.

## 5. R04 — Barrera de migración (PARCIALMENTE CERRADO: rutas NOVA abiertas)

### 5.1 Estado de rutas de lanzamiento en Q15

| Ruta / superficie | Mecanismo Q15 | Estado |
|---|---|---|
| `resolveCliProgram` (Claude, Codex, probes Claude/Codex, AcpManagement, acpDriver, WebUIs, `prepareAcpChatLaunch`) | Barrera central `await ensureLegacyCredentialsRetired()` + `assertCliCredentialMigrationNotInProgress()` en `cliProgram.ts:136-141` | **CLOSED VERIFIED** (DIESEL R04 + R04-N1) |
| `CodeCliService.run()` | Barrera propia `:547-549` (sin cambios; gate `g0Migration`) | **CLOSED VERIFIED** |
| `localAgentCli.resolveLocalAgentCli` | Barrera propia `:69-73` + central en `resolveCliProgram` `:75` | **CLOSED VERIFIED** |
| `openLocalAgentTerminal` rama normal | `resolveLocalAgentCli` `:123` → barreras | **CLOSED VERIFIED** |
| `openLocalAgentTerminal` rama `terminal-method` | `resolveLocalRuntimeTerminalAuth` solo implementado por adaptador ACP → `acpDriver.resolveTerminalAuth` (`:66-69,81-105`) → `AcpManagement.run` (`:109-123` → `resolveAcpLaunch`) → `resolveCliProgram` barrera. `CodeCliService.openTerminal` (`:722-761`) no tiene barrera propia; solo llama desde `localAgentCli.ts:87` y `:145` | **CLOSED VERIFIED (indirecto)**; residual: añadir barrera en `openTerminal` mismo por defensa en profundidad |
| `DeepSeekHarnessService.start/prepareAgent` | Barreras propias (`:135-141`, `:179-184`, `:413`; sin cambios) | **CLOSED VERIFIED** (gateway ahora además falla por R05) |
| `AcpManagement` (`check`, `listModels`, `resolveTerminalAuth`, `authenticate`, `logout`, `readAccount`, `readSubscriptionUsage`) | `AcpManagement.run` llama `resolveAcpLaunch`/`resolveAcpModelLaunch` (`:117`) antes de `AcpProcess.open` → `resolveCliProgram` | **CLOSED VERIFIED** |
| `acpDriver.prepareCliLogin` (`:111-118`), `bindAccount` (`:147-198`) | Usan `resolveAcpLaunch` → `resolveCliProgram` | **CLOSED VERIFIED** |
| `LocalAgentWebUiService` (`:93,124`) y `CodeBuddyWebUiService` (`:68,73`) | `resolveAcpLaunch` → `resolveCliProgram` | **CLOSED VERIFIED** |
| `HermesDashboardService.start` | **Sin cambios Q15** (hash `6323f7a0…` idéntico a Q14); `start()` ejecuta `resolveRuntime()` (`:158-172`) y `spawnAndWaitForReady()` (`:174-204`, spawn `:180-192`) sin barrera | **STILL OPEN** (NOVA-N3) |
| `OpenClawService.startGateway` / `acquireGateway` | **Sin cambios Q15** (hash `64ccef9a…`); `resolveOpenClawRuntime()` y `ensureFormalConfigValid()` (`:1152-1153`) antes de la barrera (`:1178-1182`); `ensureFormalConfigValid` ejecuta `validateConfig`/`runOpenClawCommand` y puede escribir config (`:902-929`); `acquireGateway` (`:1078-1094`) hace `syncSelectedConfig` y `startGateway` sin barrera previa | **STILL OPEN** (NOVA-N4) |

### 5.2 Detalle de hallazgos abiertos

**R04-N3 — `HermesDashboardService.start` sin barrera (severidad ALTA)**
- **Archivo/función:** `src/main/services/HermesDashboardService.ts:81-143` (`start`), `:158-172` (`resolveRuntime`, fija `HERMES_HOME`), `:180-204` (`spawnAndWaitForReady`).
- **Causa:** Hermes usa `HERMES_HOME/config.yaml` y `.env`, que están en `discoverCandidateFiles` (`retireManagedCliCredentials.ts:549-550`) y pueden contener credenciales `CHERRY_*`/`cherry-*` gestionadas; `start()` no llama `ensureLegacyCredentialsRetired` ni pasa por `resolveCliProgram`. Un dashboard iniciado durante una migración en curso o tras fallo puede leer el config legado.
- **Sonda estática:** `git grep -n "ensureLegacyCredentialsRetired\|assertCliCredentialMigrationNotInProgress" c19a4… -- src/main/services/HermesDashboardService.ts` → sin coincidencias; no existe camino a `resolveCliProgram` en el archivo. `start()` → `spawn` directo por `ProcessManager` sin `resolveCliProgram`.
- **Corrección:** helper único `ensureLegacyCredentialMigrationComplete()` invocado al inicio de `start()` antes de `resolveRuntime()`, `findAvailablePort()` y cualquier spawn/preflight; (y en todo servicio que lance CLI con config legada).
- **Aceptación:** test que pause/rechace migración y verifique que `HermesDashboardService.start()` devuelve `{success:false}`/rechaza sin llamar `resolveRuntime`/`spawn`; con migración completa, arranca normal.

**R04-N4 — Preflight/orden de barrera en OpenClaw (severidad MEDIA/ALTA)**
- **Archivo/función:** `OpenClawService.ts:1152-1153` (`resolveOpenClawRuntime`, `ensureFormalConfigValid`) y `:1178-1182` (barrera) en `startGateway`; `:902-929` (`ensureFormalConfigValid` ejecuta validación/spawn y puede escribir config); `:1078-1094` (`acquireGateway` sincroniza y arranca antes de barrera).
- **Causa:** la barrera está retrasada; durante migración en progreso o fallida el preflight puede leer/escribir la config legada y lanzar comandos OpenClaw. El hecho de que R05 bloquee luego el lease de gateway no elimina la ejecución previa.
- **Sonda estática:** mismas líneas (archivo sin cambios Q15); `ensureFormalConfigValid` llama `validateConfig(runtime, openclawConfigPath())` y `writeValidatedConfig`, con `runOpenClawCommand` que hace spawn del CLI.
- **Corrección:** mover la barrera al inicio de `startGateway` **antes** de `resolveOpenClawRuntime`/`ensureFormalConfigValid` (o hacer que `resolveOpenClawRuntime` y validación sean read-only hasta después de la barrera); mismo helper en `acquireGateway` antes de `syncSelectedConfig`; después, mantener la validación fail-closed de R05 (lo que ahora impide abrir el gateway no certificado).
- **Aceptación:** test con `CodeCliService` mock rechazando migración verifica que `startGateway()`/`acquireGateway()` no llaman `resolveOpenClawRuntime`, `validateConfig`, `writeValidatedConfig`, `runOpenClawCommand` ni `ProcessManager.spawn`; con migración OK se conserva comportamiento; test de orden de llamadas.

### 5.3 Criterios de aceptación R04

- Helper central `ensureLegacyCredentialMigrationComplete()` (await `ensureLegacyCredentialsRetired` + `assertCliCredentialMigrationNotInProgress`) en `resolveCliProgram`, `CodeCliService.openTerminal` (defensa), inicio de `HermesDashboardService.start`, inicio de `OpenClawService.startGateway`/`acquireGateway`.
- Matriz de pruebas de concurrencia/fallo de §4.3 del informe Q15-N aplicada a todas las rutas (incluidas AcpManagement, acpDriver, WebUIs, probes, Hermes, OpenClaw, terminal-method/openTerminal); ninguna ruta lanza proceso ni emite lease durante migración pendiente o fallida.

## 6. R05 — Certificación de perfiles (CLOSED VERIFIED; residual de diseño)

### 6.1 Fronteras de emisión en Q15

| Punto | Evidencia Q15 | Estado |
|---|---|---|
| Emisor único productivo: `ApiGatewayService.issueCliLease` | `ApiGatewayService.ts:627-657`: `assertCertifiedBrokerCliProfile(input.cliTool)` en `:631`; valida `allowedPaths` no vacío y subconjunto de `profile.allowedPaths` en `:632-638`; **antes** de `cliStopping` (`:639`), `credentialVault.isUnlocked()` (`:642`), `ensureCliListener()` (`:646`) y `cliLeaseRegistry.issue(input)` (`:651`) | **CLOSED VERIFIED** |
| `launchBinding.ts` | `:305-316` usa `assertCertifiedBrokerCliProfile` + `issueCliLease` con `profile.allowedPaths` (camino certificado) | **CLOSED VERIFIED** |
| `acpLaunch.ts` | `:76-95` llama `issueCliLease` con `cliTool: config.presetId ?? 'acp'`, `allowedPaths: [acpGatewayPath(endpoint)]`; presets con `gatewayModelEndpoint` son `junie` y `deepagents` (`packages/agent-runtime-junie-acp/src/cli.ts:4`, `deepagents-acp/src/cli.ts:4`), no certificados → `assertCertifiedBrokerCliProfile` lanza error; sin lease | **CLOSED VERIFIED** (rechazo central); identidad residual (N2) |
| `OpenClawService.ts` | `:1249-1265` `cliTool: CodeCli.OPENCLAW`, `allowedPaths: ['/v1/chat/completions']` → rechazado por perfil no certificado; `startGateway` captura y devuelve `{success:false}` | **CLOSED VERIFIED** (fail-closed) |
| `DeepSeekHarnessService.ts` | `:287-303` `cliTool: CodeCli.DEEPSEEK_HARNESS` → rechazado | **CLOSED VERIFIED** (fail-closed) |
| Otros `registry.issue` productivos | `git grep -E "\.issue\(|issueCliLease" c19a4… -- src/main` (excluyendo tests): único `cliLeaseRegistry.issue` productivo en `ApiGatewayService.ts:651`; los demás `.issue(` son `miniAppUpdateReviewService` y `remoteAccess tokens` (no CLI leases) | **CLOSED VERIFIED** |

- **Sonda R05:** el probe directo del registro (`probe_r05.mjs`, `r05_on_q15.txt`) sigue mostrando que `createCliLeaseRegistry().issue({cliTool:'junie'|'deepagents'|…})` emite `csb-` activo si se invoca el registro **directamente**; esto no es una frontera de emisión productiva (el registro es primitivo y los tests `q0BrokerContract` lo usan para multi-protocolo), pero conviene defensa en profundidad (rechazar `cliTool` fuera de allowlist también en el registro o recibir perfil ya resuelto). El test de servicio `[R05-ADV]` rechaza todos los perfiles no certificados y cross-profile; el gate lo ejecutó PASS.
- **N1 (DIESEL/NOVA):** **CLOSED VERIFIED**.
- **N2 (identidad `presetId` → `cliTool`):** **PARTIALLY MITIGATED**. No hay exploit actual: los ÚNICOS IDs de presets verificados (`claude`, `codex`, `junie`, `deepagents`) no coinciden con `claude-code`/`openai-codex`, y `resolveCliProgram` rechaza presets desconocidos; `allowedPaths` se comprueba contra perfil. Residual: `acpLaunch` sigue pasando `config.presetId` crudo como `cliTool`; un futuro preset con id `claude-code`/`openai-codex` podría pasar la allowlist si además tuviera gateway endpoint; `launchKind`/`endpointType` no se cruzan contra el perfil (solo paths). Recomendación: mapear explícitamente preset ACP → perfil certificado autorizado (o prohibir ACP en el broker hasta certificarlo); validar `launchKind`/protocolo esperados por perfil; documentar que `registry.issue` es interno.
- **N3 (política OpenClaw/DSH/ACP):** **CLOSED VERIFIED** (fail-closed por allowlist central; MAGNA documenta funcionalidad restringida y modalidades nativas preservadas). No hay tests negativos por cada llamador (solo unit `[R05-ADV]`); recomendado añadirlos junto con la verificación “sin lease antes de autorización”.
- **“Sin emisiones antes de autorización”:** en `issueCliLease` la validación de perfil/paths es la primera instrucción, antes de cualquier await/efecto secundario; las llamadas rechazadas no crean handle, no tocan Vault ni levantan listener. Confirmado por código y por `[R05-ADV]` (pasa en las 7 invocaciones prohibidas + 3 escaladas).

### 6.2 Criterios de aceptación R05

- `issueCliLease` sigue rechazando todo `cliTool` no certificado y `allowedPaths` fuera de perfil antes de efectos; añadir pruebas negativas de integración para `acpLaunch` (`junie`/`deepagents`), `OpenClawService.startGateway` y `DeepSeekHarnessService.start/prepareAgent` comprobando cero spawn, cero patch/temporal y ningún `csb-`.
- Mapear identidad de preset ACP de forma explícita y validar `launchKind`/protocolo; documentar o endurecer el registro directo.

## 7. R06 — Ciclo de vida de leases (PARCIALMENTE CERRADO; agregación ACP abierta y regresión de pruebas)

### 7.1 Matriz de vínculo proceso ↔ lease en Q15

| Runtime | Evidencia Q15 | Estado |
|---|---|---|
| Claude (`LocalClaudeConnection`) | `LocalClaudeConnection.ts:267-288` adjunta `modelBinding.attachChildProcess(child)` en spawn; fallback `exit/close/error`; `withStartupSignal` cierra en errores; sin cambios Q15 | **CLOSED VERIFIED** (Q14 ya OK; no tocado) |
| Codex (`CodexSessionHost`) | `CodexSessionHost.ts:189` `LaunchModelBinding`; `:239-249` envuelve `spawnStdio` con `spawnLocalAgentStdio(spec,false,onSpawn)` → `modelBinding.attachChildProcess(child)`; fallback `exit/close/error` → `this.modelBinding.dispose()`; `stdioProcess.ts` ejecuta callback inmediatamente tras `crossPlatformSpawn`; `[R06-ADV]` prueba spawn fallido → lease revocado | **CLOSED VERIFIED (handle)**; **NEW REGRESSION** pruebas (N6) |
| ACP (`AcpConnection`/`AcpProcess`) | `AcpProcess.ts:30-42` acepta `onChildSpawned`; `:46-50` lo pasa a `spawnLocalAgentStdio`; `AcpConnection.ts:680-683` llama `this.gatewayLease?.attachChildProcess?.(child)`. **Pero** `prepareAcpChatLaunch` (`acpLaunch.ts:147-153`) construye gateway agregado solo con `dispose`/`modelSwitch`; `attachChildProcess` de `prepared?.gateway` y `modelBinding` se pierde; `gatewayLease?.attachChildProcess?.` es no-op para leases combinados. `AcpProcess.open` tampoco adjunta su `acquireGateway` lease vía callback (solo `releaseGateway` en `exited`) | **PARTIALLY MITIGATED** (agregación **STILL OPEN**) |
| OpenClaw / DeepSeekHarness | `OpenClawService.ts:1347-1377` y `DeepSeekHarnessService.ts:526-543` adjuntan `proc` y liberan en `exit/close/error`; sin cambios Q15; ahora sus leases R05 fallan cerrados (su gateway no se inicia) | **CLOSED VERIFIED** (vínculo ya existía; funcionalidad restringida por R05) |
| `terminal-detached` | `localAgentCli.ts:123-155`, `LocalAgentOverlayService` sin cambios; sin handle; `retainUntilStop` hasta cierre de app/TTL 30/45 min; overlay/settings puede persistir hasta stop | **STILL OPEN** (residual documentado) |
| Revocación proactiva / poda | `ApiGatewayService` solo revoca en Vault bloqueado/stop/sesión OAuth (`:145-159`); `cliLeaseRegistry.ts` sin cambios (mapas no podan; attach tardío sin `error`) | **STILL OPEN** (N4/N5) |

### 7.2 Hallazgos y evidencia

**R06-N6 (nueva) — Regresión de pruebas existentes Codex por fallback no idempotente (severidad MEDIA; test/regresión)**
- **Archivo/función:** `src/main/ai/runtime/codex/CodexSessionHost.ts:239-249` (fallback `child.once('exit'/'close'/'error', onTerminate)` con `onTerminate = () => void this.modelBinding?.dispose()`); pruebas `src/main/ai/runtime/__tests__/connections.test.ts:1609-1701`.
- **Causa:** cuando el `modelBinding` no implementa `attachChildProcess` (los stubs de `connections.test.ts` construyen `{ model, args, env, files, dispose }`), el fallback registra tres listeners que llaman `dispose()`. Al cerrar la conexión: `CodexSessionHost.dispose()` llama `dispose()` una vez y el proceso hijo emite `exit`/`close` → dos llamadas más = 3. Las pruebas esperan `expect(dispose).toHaveBeenCalledTimes(1)`.
- **Sonda/resultados independientes:** ejecución completa `connections.test.ts` → 4 fallos Codex con `AssertionError: expected "vi.fn()" to be called 1 times, but got 3 times` (`uses the bound gateway model in Codex with resume token undefined`, `… native-session`, `rejects resuming a native Codex thread…`, `starts a fresh Codex thread…`); re-ejecución filtrada confirma 2/2 reproducibles. En la misma suite, 3 fallos adicionales son ambientales/preexistentes (mensaje de audio localizado `es-MX` vs `does not support audio`; `EPERM` al crear symlink `node with spaces.exe`; separador `/` vs `\` en `plan.md`), no causados por el diff Q15.
- **Corrección:** hacer el fallback idempotente con un flag/`once` compartido (p. ej. `let terminated=false; const onTerminate=()=>{if(terminated)return;terminated=true;void this.modelBinding?.dispose()}`), o exigir `attachChildProcess` en `LaunchModelBinding` y actualizar stubs; añadir `connections.test.ts` al gate Q15.
- **Aceptación:** `connections.test.ts` Codex gateway tests verdes; `dispose` como máximo una vez; sin afectar el vínculo real `attachChildProcess`; prueba de doble `exit`/`close`/`error`.

**R06-N2 (agregación ACP) — STILL OPEN estructural**
- **Archivo:** `src/main/ai/runtime/acp/acpLaunch.ts:147-153`: `leases = [prepared?.gateway, modelBinding].filter(...)`; `gateway = { dispose: …, modelSwitch: prepared?.gateway?.modelSwitch }` sin `attachChildProcess`. `AcpConnection.ts:680-683` llama optional; `AcpProcess.ts` recibe callback. `AcpChatGateway` de la rama `agentEndpoint` (`:120-134`) sí tiene attach, pero esa rama emite `issueCliLease` con preset id (`:80-95`) y hoy R05 la rechaza para `junie`/`deepagents`; los leases combinados (`prepared.gateway` p. ej. `prepareChat` de DSH/OpenClaw o `modelBinding`) quedan sin attach directo. Prueba `[R06-ADV]` solo valida la primitiva `spawnLocalAgentStdio` + lease sintético, no `AcpConnection`/`prepareAcpChatLaunch` con handle real.
- **Corrección:** agregar `attachChildProcess(child)` al objeto gateway de `acpLaunch.ts:147-153` que delegue en todos los leases que lo soporten (`prepared?.gateway?.attachChildProcess?.(child)`, `modelBinding?.attachChildProcess?.(child)`), y pasarlo a `AcpProcess.open`; adjuntar también el lease de `acquireGateway` en `AcpProcess` si expone attach; mantener liberación en exit/close/error como respaldo.
- **Aceptación:** prueba de integración con `prepareAcpChatLaunch` (o unit de `AcpConnection` + `AcpProcess` con stub de spawn) que verifica que el child real se entrega a cada lease agregado y que su salida revoca todos; ningún gateway agregado sin attach cuando existan leases.

**R06-N3/N4/N5 (sin cambios Q15):** STILL OPEN (residuales documentados: terminal-detached sin revocación por salida y overlay retenido hasta stop/TTL; revocación proactiva ante deshabilitar proveedor/modelo a mitad de stream; mapas de lease sin poda y `error` de spawn tardío). Recomendaciones: programar `dispose` del binding terminal al expirar TTL/limpiar overlay; suscribir `revokeByProvider`/abort a eventos de deshabilitación/borrado de proveedor/modelo (si existen en `ProviderService`/`ModelService`); podar registros terminales y añadir prueba de attach síncrono/ENOENT.

## 8. B-08 — Frontera del sistema de archivos (PRIORIDAD MÁXIMA; PARCIALMENTE MITIGADO, bypass reproducido)

### 8.1 Evidencia ejecutada (servicio real en árbol aislado)

Sonda temporal `auditq15n2probes.test.ts` (solo en `full15`; **6/6 PASS**; log `audit_b08_probes_q15.log` hash `2d1c0ee3…`), con `@main/utils/shellEnv` mockeado para inyectar el entorno de shell y directorios temporales aislados (`os.tmpdir()`), ejecutando `retireManagedCliCredentials()` real:

| Sonda | Escenario | Resultado observado |
|---|---|---|
| **PROBE A** | `home\.claude` es junction → `outside`; `CLAUDE_CONFIG_DIR = home\.claude` | `cleanedFiles=["…\home\.claude\settings.json"]`, `manualCleanupRequired=[]`; hash del archivo exterior cambia (`7dc360…` → `6b6926…`); secreto `CHERRY_STUDIO_API_KEY` eliminado del exterior; `rotationRequired=true` → **bypass reproducible** |
| **PROBE B** | `home\custom-opencode` junction → `outside`; `OPENCODE_CONFIG = home\custom-opencode\opencode.json` | `cleanedFiles=["…\custom-opencode\opencode.json"]`; hash exterior cambia (`9b5d52…` → `277504…`); secreto eliminado → **bypass reproducible** |
| **PROBE F** | Caso DIESEL original: `home\.claude` junction → `outside`, sin env override | `cleanedFiles=[]`; `manualCleanupRequired=[{file:"…\.claude\settings.json", reason:"ancestor_symlink_or_junction_blocked"}]`; hash exterior intacto → **CLOSED VERIFIED** |
| **PROBE C** | Config regular `home\.claude\settings.json` con `env.CHERRY_STUDIO_API_KEY`; `onBeforeRename` inspecciona `.bak` y aborta | `.bak` **existe** en Phase 1, contiene el secreto original (`containsSecret:true`), modo observado `666` (Windows; sin `mode:0o600`); tras rollback `.bak` y `.tmp` se limpian (`false`), target intacto → **exposición transitoria de secretos originales** |
| **PROBE D** | En `onBeforeRename` se reemplaza `home\.claude` por junction a `outside` | Función rechaza `Unsafe path detected immediately before atomic rename`; exterior intacto (`outsideUnchanged:true`) → hook re-verificado |
| **PROBE E** | `.bak` pre-creado como hardlink a `victim.txt` antes de llamar | `writeFile(..., flag:'wx')` lanza `EEXIST`; víctima sigue `VICTIM-ORIGINAL`; target intacto; `.bak` limpiado → **pre-colocación bloqueada** |

### 8.2 Hallazgos y estado

**B-08-N1 — Junction en ancestro: parcialmente cerrado; la raíz autorizada sigue siendo confiable (severidad ALTA; reproducido)**
- **Archivo/función:** `src/main/services/cliHost/retireManagedCliCredentials.ts` — `discoverCandidateFiles` (`:524-595`; `add(root, …)` `:536-539`, entradas `CLAUDE_CONFIG_DIR` `:542`, default `:543`, `OPENCODE_CONFIG` `:546-548`, dedupe `:585-594`), `assertSafePathChain` (`:451-508`).
- **Causa raíz:** `assertSafePathChain` hace `realRoot = fs.realpathSync(root)` (`:465`) y luego recorre solo los segmentos **relativos a root** (`:471-502`); nunca inspecciona si `root` (ni sus ancestros) es symlink/junction/reparse ni ancla `root` a un home confiable. Si el root es un junction, `realRoot` es el directorio exterior y `isWithinAuthorizedRoot(realRoot, realCurrent)` pasa. `discoverCandidateFiles` define el root con `env.CLAUDE_CONFIG_DIR` (candidato antes del default; dedupe conserva el primero) o `dirname(OPENCODE_CONFIG)`. `PROBE A`/`PROBE B` reproducen la modificación exterior real. (Cuando el filename coincide con el candidato default `home\.claude\settings.json`, el dedupe conserva el root env si viene primero; en PROBE B inicial con `.claude` el default ganó y bloqueó, por eso se probó con directorio custom.)
- **Corrección:** validar la raíz contra un anclaje confiable (p. ej. `sys.home` real o roots declarados por la app) y rechazar si **cualquier** componente de `root` es symlink/junction/reparse o si `realpath(root)` no coincide con la ruta canónica esperada bajo el anclaje; no usar `env.*` como raíz de confianza sin validación; en Windows sin privilegios/helper nativo, considerar **retiro solo-lectura** (reportar `manualCleanupRequired` y no escribir archivos de usuario) como garantía demostrable.
- **Aceptación:** `PROBE A` y `PROBE B` rechazan/registran `manualCleanupRequired` sin cambiar el exterior; junction en cualquier nivel de root (incluido `CLAUDE_CONFIG_DIR`/`CODEX_HOME`/`OPENCODE_CONFIG`/`OPENCLAW_STATE_DIR` etc.) bloqueado; prueba de servicio en CI Windows.

**B-08-N2 — Temporales/backups: `wx` corregido; secretos originales en `.bak` con modo por defecto siguen (severidad ALTA/MEDIA; parcial)**
- **Archivo:** `retireManagedCliCredentials.ts:711-712` (nombres `…chatsy-retire-${process.pid}.tmp/.bak` predecibles), `:744-745` (`writeFile` tmp/backup con `flag:'wx'`), `:761-765` (fase 3 borra backups), `:787-812` (rollback). El comentario `:646-648` afirma “without leaking secrets…”; es falso: `PROBE C` muestra `.bak` con el contenido original (incluye credenciales legadas) y modo por umask (`666` en Windows; en POSIX típicamente `644`), sin `mode: 0o600`.
- **Riesgo:** durante Phase 1–3 (o si el proceso muere/crashea antes de Phase 3, o falla rollback) queda una copia legible con los secretos originales; `pid` es predecible y el nombre no es aleatorio (aunque `wx` impide pre-colocación). `PROBE E` confirma que hardlink/symlink pre-creado ya no sobrescribe víctima.
- **Corrección:** no escribir `item.original` a disco (mantener el snapshot en memoria; rollback desde memoria; el temp solo contiene contenido ya limpiado), o si la durabilidad exige backup, usar nombre aleatorio `crypto.randomBytes`, `mode: 0o600`, `O_EXCL`, y limpieza/reclaim al inicio de la siguiente ejecución; no conservar secretos en archivos `.bak`/`.tmp`; documentar crash-consistency.
- **Aceptación:** `PROBE C` no encuentra secreto original en ningún archivo temporal/backup; si hay backup, modo `600` y nombre aleatorio; crash simulado no deja secretos; pre-colocación symlink/hardlink sigue fallando cerrado.

**B-08-N3 — TOCTOU: re-verificación de hooks verificada; ventana OS residual (parcial)**
- `PROBE D` confirma que sustituir el padre por junction dentro de `onBeforeRename` es bloqueado antes del `rename` (`Unsafe path detected immediately before atomic rename`); re-verificación antes de tmp/bak (`:736-746`) y antes de rename (`:749-759`). MAGNA reconoce que Node en Windows no ofrece `openat`/`O_NOFOLLOW` por handle de directorio padre; la ventana check→use entre la verificación síncrona y la syscall (`writeFile`/`rename`) y el fallback de rollback `writeFile(item.target, item.original)` (`:797`, sin re-verificación inmediata) permanecen como riesgo residual no demostrado con un race reproducible en esta sesión. **No etiquetar como garantía**: es mitigación parcial (ver §8.3).
- **Corrección:** `openat2`/`RESOLVE_BENEATH|NO_SYMLINKS` en Linux y handles Win32 (`CreateFileW` + `FILE_FLAG_OPEN_REPARSE_POINT`, `GetFinalPathNameByHandleW`, rename relativo a handle) mediante helper nativo; o política sin escrituras. Mientras tanto, re-verificar en cada paso y evitar `writeFile` de rollback sin validación.

**B-08-N4 — `configWriter` (destinos externos): STILL OPEN, código sin cambios**
- `src/main/services/cliHost/configWriter.ts` hash `7ca0e451…` idéntico Q14/Q15. `resolveWritePath` (`:227-240`) resuelve `realpath(filename)`/`readlink` de symlink final; `writeCliConfigFiles` (`:253-304`) llama `resolveTargetPath`, `readActiveFile`, `resolveWritePath`, y escribe/`remove` (`:279-285`) sobre `absPath` sin comprobar que el destino canónico siga dentro de la raíz de configuración esperada ni que haya reparse en ancestros. `atomicWriteFile` usa `0o600` y temp aleatorio (correcto en permisos), pero sigue el symlink final (documentado en `fs.ts:325-327`) y recibe el path ya resuelto; TOCTOU realpath→escritura. **No se ejecutó prueba nueva de servicio Q15** (código idéntico y prueba de primitiva Q14/PROBE realpath); se recomienda prueba de servicio con `code_cli.write_config` sobre junción/symlink fuera de raíz.
- **Corrección:** mismo guard de contención/raíz confiable que B-08-N1 aplicado a `writeCliConfigFiles` (validar `realpath` bajo raíz permitida antes de write/delete, rechazar reparse en ancestros, handle-based o fail-closed), y política explícita para symlinks legítimos dentro de la raíz.

**B-08-N5 — `launchOverlay`: STILL OPEN (endurecimiento residual)**
- `launchOverlay.ts` hash `3dd480a6…` idéntico Q14/Q15; `writeBack` temporal predecible (`${real}.cherry-${pid}-${Date.now()}`) + `copyFile` (sobrescribe existente) + `rename`; `reconcileLaunchOverlay` confía en `manifest.realHome`/paths del manifiesto on-disk; archivos generados con `0o600` pero directorio overlay sin `0o700` explícito. Recomendado: nombre aleatorio `O_EXCL`, validar manifiesto/realHome contra ancla confiable, rechazar reparse en raíces, verificar contención en reconcile; prueba con manifiesto manipulado/temporal pre-creado.

### 8.3 Garantías demostrables vs mitigaciones parciales (estado Q15)

- **Garantía demostrable (no lograda en Q15 en Windows):** requiere handles nativos (Linux: `openat2`/`O_NOFOLLOW`/`renameat`; Windows: `CreateFileW` con `FILE_FLAG_OPEN_REPARSE_POINT`+`GetFinalPathNameByHandleW`+rename por handle) y prueba de race/TOCTOU; o bien **eliminar la escritura** (retiro solo-lectura con `manualCleanupRequired`), que es una garantía por construcción.
- **Mitigación parcial (lo implementado en Q15):** recorrido `lstat`/`realpath` de componentes relativos al root, `flag:'wx'`, re-verificación de hooks y `dev/ino` en lectura; bloqueó el caso DIESEL por defecto y el pre-colocado, pero dejó el **root junction** reproducible (PROBE A/B), el backup con secretos originales (PROBE C) y `configWriter`/`launchOverlay` sin tocar. No declarar cerrada B-08 ni garantía absoluta.

### 8.4 Criterios de aceptación B-08

- PROBE A/B y toda raíz bajo env/junction (por componente o raíz) se rechazan sin modificar el exterior; PROBE F sigue bloqueado; pruebas de servicio con `code_cli.write_config` para N4 y manifiesto/temporal para N5.
- PROBE C no muestra secretos originales en `.bak`/`.tmp`; modo `600` si existe backup; crash simulado sin secretos residuales.
- Documentar explícitamente qué es garantía (handle nativo o solo-lectura) vs mitigación parcial; CI Windows + Linux con junction/symlink reales y pruebas de TOCTOU por hooks/concurrencia.

## 9. B-03 — Regularización de #3 y cambios A-03/A-04

### 9.1 Cambios verificados en Q15

`git diff 6a35831e3d c19a484e5d -- src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts` (hash Q15 `23753abe…`):
- **#1 y #2** quedan como Q13 (no cambiaron en Q15): #1 acepta `{success:false}` o `IpcError` para `apply_model_config`/`write_config`, conserva `expectNoSecretMaterial`, `writtenPayloads` vacío y `writeConfigFiles` no llamado; #2 conserva `expectNoSecretMaterial(read)`, ausencia del centinela y `[REDACTED]` si resuelve, o `IpcError`.
- **#3** (único bloque modificado por Q15) pasa de título “leaves legacy CLI sync, gateway and terminal APIs unreachable without any gateway lease” a “leaves legacy direct CLI sync APIs fail-closed and never reads provider API keys or issues legacy credentials”; sus intentos se reducen a 2 rutas directas:
  - `openclaw.sync_config` sin `viaGateway` → handler devuelve `{success:false}` (resuelto) o `IpcError`; se exige `toMatchObject({success:false})` + `expectNoSecretMaterial` si resuelve; `openClawStub.syncConfig` no llamado.
  - `deepseek_harness.apply_model` `direct` → handler devuelve `{success:false}` o `IpcError`; `deepSeekStub.applyModel` no llamado.
  - Se preservan `deepSeekStub.selectGatewayModel`, `deepSeekStub.start`, `createScopedCredential`, `ensureInternalGateway`, `apiGatewayStub.start` no llamados y `writtenPayloads` sin secretos; **se añade** `expect(providerService.getApiKeys).not.toHaveBeenCalled()`.
- Se retiraron de #3 los intentos `openclaw.sync_config viaGateway:true`, `deepseek_harness.start` gateway y `ai.local_agents.select_model` viaGateway. En el repositorio existen aserciones relacionadas en **B-04** (`g0Mission024o1SecretBoundary.test.ts:245-295`: rechazo de `code_cli.run` gateway, `openclaw.sync_config viaGateway`, `deepseek_harness.start` gateway, `apply_model` gateway, `select_gateway_model`; y escaneo de `createScopedCredential`) y **B-11** (`:298-350`: rutas retiradas/símbolos). Sin embargo, al ejecutar el archivo completo esas pruebas históricas fallan por expectativas Opción B (ver §10).

### 9.2 Cambios A-03/A-04 (`q0BrokerContract.test.ts`)

- **A-03:** `issueCliLease` sobre servicio real ahora se hace con certificado `claude-code` y `allowedPaths: ['/v1/messages','/v1/messages/count_tokens']`; se añade negativa real de que el lease `claude-code` **no** autoriza `/v1/responses`; el claim multi-protocolo (Anthropic/OpenAI/Gemini/Grok) se emite directamente con `CliLeaseRegistry.issue` y se verifica con `registry.verify` para las 5 rutas. No se eliminan aserciones de seguridad; se reubica la cobertura multi-protocolo fuera de `issueCliLease` porque el emisor certificado ya no permite los paths no certificados.
- **A-04:** `issueCliLease` real con `claude-code` (`/v1/messages`,`/v1/messages/count_tokens`) y `openai-codex` (`/v1/responses`); `acquireCliLeaseBudget` verificado en las 3 rutas certificadas (antes 5 rutas con perfil multi-protocolo); se añade comprobación HTTP 403 cross-profile `claude-code` → `/v1/chat/completions`. No se debilita la garantía de presupuesto/403; se reduce la amplitud de rutas ejercitadas vía servicio real porque las no certificadas ahora son rechazadas por diseño.
- **Dictamen:** **no se debilitaron garantías de seguridad anteriores** en las pruebas adaptadas; las aserciones de no fuga/no escritura/rechazo se preservan y se añaden negativas. Observación de cobertura: la verificación de ámbito multi-protocolo se movió a nivel registro y B-04/B-11 históricos quedan inconsistentes con la arquitectura actual (deuda de pruebas, no regresión de producto Q15; ver §10).

### 9.3 Estado B-03

**CLOSED VERIFIED (clasificación C regularizada)** con observaciones:
- #1/#2/#3 pasan (3 passed, 6 skipped al ejecutar `-t B-03`; exit 0) en reproducción independiente.
- La clasificación C de DIESEL se confirma: la expectativa Opción B (`IpcError` y desaparición de rutas gateway) era incompatible con Q0/Q1; la regularización conserva las garantías de no fuga/no escritura y prueba explícitamente que no se leen API keys del proveedor.
- **Observación abierta de cobertura:** al ejecutar completo `g0Mission024o1SecretBoundary.test.ts` (MAGNA solo corrió `-t B-03`), 4 de 9 pruebas fallan: B-04 (1 de 2: `code_cli.run` con `gateway:true` resuelve con stub en vez de `IpcError`), B-11 (2 de 2: rutas/handlers retirados siguen existiendo y símbolos/escaneo siguen presentes) y B-18 (1 de 2: símbolos legados `CLI_API_GATEWAY_PROVIDER_ID/NAME`, `GATEWAY_CAPABLE_CLI_TOOLS`, `DEEPSEEK_HARNESS_GATEWAY_ROUTE`, `createCliGatewayProvider` presentes en `src/shared/types/codeCli.ts`/`values.ts`). El diff Q15 de ese archivo solo cambia el bloque B-03; los símbolos/rutas señalados están en archivos que Q15 no tocó → **fallos preexistentes/estancados, no NEW REGRESSION de Q15**, pero impiden declarar la suite completa en verde; deben resolverse/documentarse con DIESEL/COMMAND (actualizar expectativas B-04/B-11/B-18 a la arquitectura vigente sin perder aserciones de seguridad).

## 10. Gate independiente y resultados exactos

### 10.1 Suites obligatorias de Q15 (reproducidas en `full15` aislado)

| Suite / comando | Archivos | Total | PASS | FAIL | SKIP | Exit | Duración |
|---|---:|---:|---:|---:|---:|---:|---:|
| Gate Q0+Q11+Q13+Q15+launchBinding (`--project main --maxWorkers=1`) | 7 | 82 | 81 | 0 | 1 | **0** | 49.72s |
| `g0Mission024o1SecretBoundary.test.ts -t B-03` (`--maxWorkers=1`) | 1 | 9 | 3 | 0 | 6 | **0** | 9.51s |
| `auth.test.ts` + `PdfTranslationService.test.ts` + `ApiGatewayService.test.ts` (`--maxWorkers=4`) | 3 | 109 | 109 | 0 | 0 | **0** | 5.49s |
| `OAuthRuntimeService.test.ts` (`--maxWorkers=1`) | 1 | 27 | 27 | 0 | 0 | **0** | 1.18s |
| `AiStreamManager{.test,.dispatch,.pause}` + `pipeStreamLoop` + `cherryCloudIsolation` (`--maxWorkers=4`) | 5 | 236 | 235 | 0 | 1 | **0** | 12.18s |
| **Total** | **17** | **463** | **455** | **0** | **8** | — | — |
| `tsrs --noEmit -p tsconfig.node.json --composite false` | — | — | — | — | — | **0** | log vacío |
| `tsrs --noEmit -p tsconfig.web.json --composite false` | — | — | — | — | — | **0** | log vacío |
| `oxlint --threads=4 --deny-warnings` (11 archivos modificados) | 11 | — | — | — | — | **0** | 11.4s (0 warnings/0 errors) |
| `oxfmt --check` (11 archivos modificados) | 11 | — | — | — | — | **0** | 2.1s (all files correct) |
| `git diff --check 6a35831e3d c19a484e5d` | — | — | — | — | — | **0** | — |

- Resultado idéntico al de MAGNA en conteos y veredicto de suites; **no** se hallaron fallos en el gate obligatorio. La primera ejecución aislada de `typecheck:node` falló solo por artefacto de extracción (faltaban `dist` de `native/system-speech`; `native` es idéntico entre HEAD y Q15 — `git diff --stat` vacío); al enlazar el `native` idéntico con `dist` compilado, `typecheck:node` y `typecheck:web` terminaron 0 con logs vacíos. Esto no es un fallo de Q15.
- Logs: `audit_gate_q15.log` (`986431e9…`), `audit_b03_q15.log` (`08916b13…`), `audit_reg109_q15.log` (`2bc228c2…`), `audit_oauth_q15.log` (`353075d7…`), `audit_streams_q15.log` (`dc1910c5…`), `audit_typecheck_node.log` y `audit_typecheck_web.log` (vacíos, SHA-256 `e3b0c442…`), `audit_oxlint_q15.log` (`f59abeea…`), `audit_oxfmt_q15.log` (`ce173e98…`).

### 10.2 Suites adicionales ejecutadas por NOVA (fuera del listado obligatorio de MAGNA)

| Suite | Resultado | Atribución |
|---|---|---|
| `src/main/ai/runtime/__tests__/connections.test.ts` (291 tests, `--maxWorkers=1`) | **7 failed, 1 skipped, 283 passed** | **4 NEW REGRESSION Q15:** Codex gateway dispose 3 vs 1 (`:1609-1701`, fallback R06). **3 ambientales/preexistentes:** audio `does not support audio` vs localización es-MX (`:571`); `EPERM` symlink `node with spaces.exe` (terminal-path, sin privilegio de symlink); `plan.md` separador `/` vs `\` (multi-plan en Windows). Re-ejecución filtrada confirmó 2/2 Codex y 1/1 multi-plan. |
| `src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts` completo (9 tests, `--maxWorkers=1`) | **4 failed, 5 passed** (B-04 ×1, B-11 ×2, B-18 ×1) | Preexistentes/estancados Opción B; no causados por el diff Q15 (Q15 solo cambia bloque B-03; rutas/símbolos en archivos no tocados). MAGNA solo ejecutó `-t B-03`. |
| Sondas propias `auditq15n2probes.test.ts` (B-08) | **6/6 PASS** (PROBE A/B/C/D/E/F) | Evidencia reproducible en §8.1; log `audit_b08_probes_q15.log` (`2d1c0ee3…`). |
| Sonda propia `auditq15n2schema.test.ts` (auth target) | **1/1 PASS**; `AUTH_TARGET_PROBE` | Evidencia R01-N7; log `audit_auth_schema_q15.log` (`caf872e6…`). |
| Sondas Node R01/R05 y comparación Q14 | ejecutadas | `probe_r01_q15_extra_out.txt` (`5347405a…`), `r01_q14_probe_on_q15.txt` (`0117ed2a…`), `r05_on_q15.txt` (`e3693d24…`), `compare_q14.mjs` (`3f1acd56…`). |

- Los archivos de prueba temporales (`auditq15n2probes.test.ts`, `auditq15n2schema.test.ts`) se crearon **solo** dentro de `full15` en el scratchpad; no existen en el repo ni en el worktree de MAGNA.

## 11. Bloqueantes reales y riesgos residuales

### 11.1 Bloqueantes reales que motivan RETURN TO MAGNA

| # | ID | Severidad | Evidencia clave | Por qué bloquea Q1 |
|---|---|---|---|---|
| 1 | **R01-N6** | ALTA | `WRITE ACCEPTED` para `token = "P"`/`api_token`/`apiKey`/inline/multiline en `codex-config`, `vibe-config`, `grok-config`, `kimi-config`; Q14 los rechazaba (salvo inline) | Regresión directa de la frontera de escritura R01; `write_config` puede persistir credenciales en configs TOML reales |
| 2 | **R01-N2** | ALTA | `LEAK`/`WRITE ACCEPTED` con `to-ken`, `tok.en`, `token1`, `tokens`, `myTokens`, combining, homoglifos, surrogate | La clasificación por clave (frontera primaria) sigue eludible para secretos arbitrarios sin prefijo conocido |
| 3 | **R01-N7** | ALTA/MEDIA | `AUTH_TARGET_PROBE`: esquema Zod `success:true` y guard `accepted` para `codex-auth`/`dsh-credentials` con `content` JSON; `writeCliConfigFiles` escribe el content | Escritura directa a archivos de auth que el contrato dice prohibir; `AUTH_FILE_TARGET_RE` inalcanzable por orden de ramas |
| 4 | **B-08-N1 (variante raíz)** | ALTA (prioridad máxima) | `PROBE A`/`PROBE B` con `retireManagedCliCredentials` real: `cleanedFiles` exterior, hash y secreto eliminado fuera; `PROBE F` (default) sí bloquea | Misma clase de escape de frontera que DIESEL marcó bloqueante; la raíz autorizada no se valida como reparse |
| 5 | **B-08-N2 (secret backup/mode)** | ALTA/MEDIA | `PROBE C`: `.bak` contiene secreto original, modo por umask `666`; nombres predecibles; el comentario afirma no filtrar secretos | Copia adicional de credenciales legadas en disco (y riesgo de crash); debe eliminarse o asegurarse `0600`/random/cleanup |
| 6 | **B-08-N4** | ALTA/MEDIA | `configWriter.ts` sin cambios (`7ca0…`); `resolveWritePath`/`writeCliConfigFiles` siguen symlink/junction y escriben/borran fuera de la raíz | Frontera de sistema de archivos de `code_cli.write_config` sigue abierta (destino externo) |
| 7 | **R04-N3** | ALTA | `HermesDashboardService.ts` sin cambios/no usa barrera; `HERMES_HOME` en candidatos de migración; spawn directo `ProcessManager` | Proceso gestionado puede leer config legada durante migración/fallo |
| 8 | **R04-N4** | ALTA/MEDIA | `OpenClawService.ts:1152-1153` preflight/validación y `:1078-1094` sync antes de la barrera `:1178-1182` (archivo sin cambios) | Se ejecutan comandos/preflight sobre config legada antes de la barrera; R05 solo bloquea después el lease |
| 9 | **R06-N2 (agregado ACP)** | ALTA estructural | `acpLaunch.ts:147-153` sin `attachChildProcess`; `AcpConnection` lo llama optional (no-op); `AcpProcess` no adjunta `acquireGateway` por callback; solo test primitivo `[R06-ADV]` | El ciclo de vida directo de leases ACP combinados sigue incompleto; DIESEL pidió explícitamente agregación/preservación |
| 10 | **R06-N6** | MEDIA (regresión de pruebas) | 4 pruebas Codex de `connections.test.ts` fallan (`dispose` 3 vs 1) por fallback añadido | Q15 rompe pruebas existentes relevantes; corregir fallback idempotente e incluir `connections.test.ts` en gate |

### 11.2 Riesgos residuales / observaciones no bloqueantes (o de prioridad menor)

- **R01-N8** (regresión funcional fail-closed): targets YAML con `language: 'yaml'` sin sufijo `-config`/`.yaml` (`dsh-settings`, `dsh-profile`, `dsh-headless-profile`, `dsh-acp-profile`, `omp-settings`, `omp-models`, `poolside-settings`) rechazan escrituras legítimas con `unsupported config format`. No filtra secretos, pero rompe funcionalidad de `write_config`; corregir usando `CLI_CONFIG_FILE_SPECS[target].language`.
- **R01-N3 residual:** comentarios JSONC con secretos arbitrarios se aceptan al escribir; mover chequeo auth antes de la rama JSON y rechazar/limpiar comentarios JSONC.
- **R05-N2 residual:** `acpLaunch` usa `config.presetId` crudo como `cliTool`; sin colisión actual, pero conviene mapear explícitamente y validar `launchKind`/protocolo contra perfil.
- **R06-N3/N4/N5:** `terminal-detached` sin revocación por salida (TTL/stop); overlay persistente; revocación no proactiva ante deshabilitar proveedor/modelo; mapas de lease sin poda; attach tardío no recupera `error`. Documentados sin cambios Q15.
- **B-08-N3 (TOCTOU residual):** `PROBE D` bloquea swap por hook; la ventana check→use entre la verificación síncrona y la syscall/fallback de rollback (`:797`) persiste como limitación de Node/Windows (mitigación parcial, no garantía). No se demostró un race determinista adicional en esta sesión; MAGNA lo reconoce.
- **B-08-N5:** `launchOverlay` sin cambios (writeBack con temporal predecible/copyFile; confianza en manifiesto); endurecimiento residual.
- **R04-N2 residual defensa en profundidad:** `CodeCliService.openTerminal` no aplica la barrera por sí mismo; hoy todos los llamadores están detrás de la barrera (ACP-only `resolveTerminalAuth`).
- **R04-N5:** faltan pruebas de integración/concurrencia para rutas AcpManagement/acpDriver/WebUIs/probes/Hermes/OpenClaw preflight/terminal-method.
- **Salud de pruebas históricas:** `g0Mission024o1SecretBoundary.test.ts` completo falla 4/9 (B-04/B-11/B-18 Opción B/estancado); actualizar/justificar sin perder aserciones de seguridad. Los 3 fallos ambientales/preexistentes de `connections.test.ts` requieren entorno o expectativa Windows/locale.
- **`retireManagedCliCredentials.transformJsonFile` conserva comentarios `//` originales** (`commentLines` re-prepended en `:183,276`): un secreto legado en un comentario no se elimina (observación baja; la redacción de lectura sí elimina comentarios).
- **No falsos positivos con evidencia** salvo la hipótesis descartada de YAML multi-documento (Q15 falla cerrado en lectura/escritura según §4.1); no se localizó ningún hallazgo Q14 que haya resultado falso positivo.

## 12. Limitaciones

- **Aislamiento y dependencias:** las suites se ejecutaron en una extracción completa Q15 (`full15`) del scratchpad con `packages`, `native`, `package.json`, `pnpm-lock.yaml`, configs y `node_modules` enlazados a los árboles idénticos del workspace principal (verificado `git diff --stat` vacío entre HEAD principal y Q15 para `packages`/`native`/configs/lock). No se ejecutó `pnpm install`; la instalación existente se usó en modo lectura. El primer intento aislado de `typecheck:node` falló por `native/system-speech` sin `dist` (artefacto de extracción); tras enlazar `native` idéntico con `dist`, node/web salieron 0.
- **Cobertura de pruebas:** se ejecutaron todas las suites declaradas obligatorias por MAGNA y dos suites adicionales relevantes (`connections.test.ts` completo, `g0Mission024o1SecretBoundary.test.ts` completo). No se ejecutó la totalidad de los ~16k archivos de prueba del repositorio; no se ejecutaron pruebas en Linux/macOS/WSL ni con privilegios de symlink Windows (el fallo `EPERM` de `connections.test.ts` es de entorno). No se levantó Electron/UI real, Vault real, proveedores, ni red.
- **Atribución de fallos adicionales:** los 3 fallos no Codex de `connections.test.ts` (locale de mensaje de audio, EPERM de symlink, separador de ruta en `plan.md`) y los 4 fallos completos de `g0Mission024o1SecretBoundary` (B-04/B-11/B-18) se clasifican como ambientales/preexistentes y no causados por el diff Q15; el detalle de su atribución está en §9/§10. Pueden variar en otro host; MAGNA/DIESEL deben revisarlos en su entorno de gate.
- **B-08:** las sondas B-08 se ejecutaron con el servicio real `retireManagedCliCredentials` en un entorno aislado y con `@main/utils/shellEnv` mockeado para inyectar rutas; no se tocó el `home` real del usuario y no se probaron mounts NTFS, ACL, reparse tags distintos de junction/symlink, ni Linux bind mounts. `configWriter`/`launchOverlay` se evaluaron por código idéntico Q14 (hash sin cambios) y la primitiva `realpath`/`lstat` de Q14; no se ejecutó un nuevo test de servicio `write_config` sobre junction en Q15 (recomendado).
- **R06/R04:** el vínculo Codex/ACP se verificó por código y por la prueba primitiva `[R06-ADV]`; no hay prueba de integración real de `CodexSessionHost`/`prepareAcpChatLaunch` en la suite Q15. Las rutas Hermes/OpenClaw se evaluaron por grep/lectura estática (archivos sin cambios); no se ejecutó su flujo completo.
- **Norton:** no se desactivaron protecciones ni se crearon exclusiones; se usó `cmd.exe`/Node en toda la sesión Q15-N2. La detección `IDP.HELU.PSE97` sobre `powershell.exe` **no se asume como falso positivo**: falta verificación de firma/integridad (Authenticode/SFC) no ejecutada; la entrada de `NORTON_DETECTIONS.md` se corrigió para reflejar evaluación “no concluida”. Cualquier bloqueo de prueba por Norton se habría reportado; no impidió las suites de esta sesión.
- **Alcance:** solo checkpoint Q15 `c19a484e5d`; no se emite aprobación de Q1/G2/G5/G7 ni se sustituye la auditoría de TAKESHIRO DIESEL. No se hizo push, ZIP ni publicación. La meta-auditoría no modifica código productivo ni pruebas del repo; los dos tests temporales viven solo en `full15` del scratchpad.

## 13. SHA-256 e integridad de evidencia

- Checkpoint Git auditado: `c19a484e5d9a225963031c117b4d524d1435b1cb` (descendiente de `6a35831e3ded55649684779546c2b811c62b3e5d`; Q15 = 1 commit).
- Documentos MAGNA verificados (coinciden exactamente con COMMAND):
  - `docs/chatsy/Q1_MISSION_024Q15_STRUCTURAL_REPORT.md` — `a16ba70561af454bcf131f7c03f835d3377778794f8a3079413e2f085f5e6b15`
  - `docs/chatsy/Q1_MISSION_024Q15_TEST_LOG.txt` — `25ef6eb65022f42c520cb2ce4654b78229dfa6e1ee51499e209ef6a6b4c7b1a2`
- Blobs Q15 (SHA-256 calculado desde `git cat-file blob c19a…:<ruta>`; todos los hashes de archivos declarados por MAGNA coinciden):

```text
046f52b42fff893d8956beaeff72fc54a484c60095d743a005d7b42b0d0fbd25  src/main/services/cliHost/cliConfigRedaction.ts
6bd68e28b27efffbdcc4b8e0905ae322d7787e76ee94990cf29e59d196dea839  src/main/services/cliHost/retireManagedCliCredentials.ts
a715a96e61d01c4220616678170c7d7fd9abec73219d8ef8b9658d84977f44ed  src/main/features/apiGateway/ApiGatewayService.ts
2a793bc3b1f88edf77033eb2ab127d3c59492e0c95b3a63d7176933531ebe911  src/main/ai/runtime/cli/cliProgram.ts
95ecbec0c660b846986425588b178c06483d9db71aa7e5f4ca5aa4ccef252fda  src/main/ai/runtime/stdioProcess.ts
4d0172cb2b056f2a3f303fe0d9da81f51375135350a084d3c5841cfc47886f8e  src/main/ai/runtime/codex/CodexSessionHost.ts
073f5ebde5857b5e7b588686329b72323d4bf96391fcb0d09f89206999e7486b  src/main/ai/runtime/acp/AcpProcess.ts
1478bc99a9b4c8365909c35e630c384423e1c56ea4233800d55767a6b523df21  src/main/ai/runtime/acp/AcpConnection.ts
f77478302b8822214df5acae17308374d3375adb9831bb89d1ec072d77f7acff  src/main/features/apiGateway/__tests__/q15StructuralClosure.test.ts
37afe87773323daa6f96094d44a86812ae9b9772e75e1e189d5bbc311a2410b6  src/main/features/apiGateway/__tests__/q0BrokerContract.test.ts
23753abe35cf8bcc79c262f1072f0c682cd577455ae63a9694d07f07b138b973  src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts
53c01b5e84b0f4ac41fd176043dfc2e478603a4dfbc879efd8cc49de11e177f5  src/main/ai/runtime/acp/acpLaunch.ts
3cab3cf9e50ac5d3e99ec3ef24082ef09e71a50fe9e02f76487fb55e488d25b2  src/main/ai/runtime/acp/AcpManagement.ts
e0fc8e06782ddb6dbacbad703dc47dda8737120a919763f14d30d49e037d4eaa  src/main/ai/runtime/acp/acpDriver.ts
0dcd9316da6aa97d6d5c6b66605ab495e0fa9ddbf0ad0af8c2abc24a1879d829  src/main/ai/runtime/cli/launchBinding.ts
7ca0e451caf6588e7d412bc97857339fca363f1bd08a9fd76e001ddf36968c5a  src/main/services/cliHost/configWriter.ts
3dd480a6c281d10de9d9833007f08ac0cb27513adb60b2182d1e4ff190f01273  src/main/ai/runtime/cli/launchOverlay.ts
8f014ce7ae88f7efa8e1c5c83bc267438b36cb13df36a25f5c72d0cc36be15a0  src/main/services/localRuntime/localAgentCli.ts
6323f7a03b9c790b40ff82c75c86710215f7a76dcce148b4d1b8a8bd765fba58  src/main/services/HermesDashboardService.ts
64ccef9a6733d3998e99361db8169cd385a0ccddef8567caa6f66636a48dacb7  src/main/services/OpenClawService.ts
3fcd326ce85bdc3115e387ef7733b7ab775bf4e8d99a2ee57f1502fa91c629c1  src/main/ai/runtime/__tests__/connections.test.ts
dac9c4a854024a79db5b77b80084a1cb52441e44490a3f76805c8a08d79d4562  src/shared/cliConfig/targets.ts
8d44bd159583e1de7a3a94136f5e435d18d8700578c62ea23855bc73601db7b4  src/shared/ipc/schemas/codeCli.ts
a73effa9a474e34c751fba01189b7f9df208c67bffdda3df7fc070f574c775f1  src/shared/types/codeCli.ts
```

- Evidencia de ejecución/sondas (scratchpad de sesión):

```text
0117ed2a121cd49d8a74897b0f60d9cd2c6a5c8b4600fb1f1f5eff0588d85dbb  probe15/r01_q14_probe_on_q15.txt
27b6275074b95d3abffb330874b156690ed670bc6dae80c6c6c888f8b893129b  probe15/probe_r01_q15_extra.mjs
5347405a959142c0882eb00e2373a300022ace0dd4e46b1e6d15340b6c918042  probe15/r01_q15_extra_out.txt
6f499556b014ad920165380b5d1ce29ca10b1d50c24e5be5709ac7bd43665fa6  probe15/probe_r05.mjs
e3693d2472686edcf1f2eefe2d49335c1cf589bbe25cc237922f936e807a33f4  probe15/r05_on_q15.txt
046f52b42fff893d8956beaeff72fc54a484c60095d743a005d7b42b0d0fbd25  probe15/cliConfigRedaction.ts (copia literal Q15)
31a55c13f84985515b0d53d4c9cbb5a41cbc63a7185e2dcb58393b8a273c312e  probe15/cliLeaseRegistry.ts
3f1acd56f1b27a104ef7a8e19a2af1bd0a5a665d96fdd3ad7d85c6c9f2282ed1  probe14cmp/compare_q14.mjs
986431e94dc82e8e2917fc34a255bae9a45c65911f385e2fbcc86606afe4cf2e  audit_gate_q15.log
08916b13f5ce8e8633fc142ecd3a4740d042717b4c1d6a72fa5712d02cf6883d  audit_b03_q15.log
2bc228c23075cbba27ec13af58870e1ced482bdfa8bcb0c793551a1c800b12b5  audit_reg109_q15.log
353075d7e67d1adeb0aa6542cf87312af9aeedc3c963f7f10c063a4f5675be7b  audit_oauth_q15.log
dc1910c5d0126239f296dc2ac3cc7a7b976ff2236b2a5a77cd25d9cad840d059  audit_streams_q15.log
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  audit_typecheck_node.log (vacío, exit 0)
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  audit_typecheck_web.log (vacío, exit 0)
f59abeea3fe5467bbe6990d607f5d9696b28afe570ceced638ae74c9f6f1f97c  audit_oxlint_q15.log
ce173e985098f893874d5525f458efee1e1814eea9d9988a0ad30feb86fbb9a5  audit_oxfmt_q15.log
2d1c0ee35b6b8ee5743e1e73dc301b9d31afc1abfb359cc637a4c424abe233ae  audit_b08_probes_q15.log
caf872e6d9fb3813d6328825708e7e89f94f7080015ccd14ad2d6106e9266aca  audit_auth_schema_q15.log
83a82f126db2e7c38bb6e68c71b922f4dcf0fc2699e4353140d9658d56ad90bc  audit_extra_suites_q15.log
40f5b09f7664c6bfda42958c7e7265fdb6b6a4ff7a4ab400ec514952ce05f0f4  audit_conn_codex.log
bbe91c4d727a758f5dba4aff8c54ed4677fe6baee70df9cdf424961877801bf4  audit_conn_multiplan.log
6383b6ce8f899b57a16d535d4cd8d5429f3769c600bd4dbb3c2a4b21e8f273bc  full15/src/main/features/apiGateway/__tests__/auditq15n2probes.test.ts
921b60c6054f8f26ee296ca8cb69f850e108530837e8842d29a079eb20daf395  full15/src/main/features/apiGateway/__tests__/auditq15n2schema.test.ts
```

- **SHA-256 de este entregable:** ver archivo hermano `docs/chatsy/Q1_MISSION_024Q15_NOVA_META_AUDIT.sha256.txt` (hash calculado tras la escritura final del `.md`; el informe no puede autoincrustar su propio hash sin cambiarlo).

## Apéndice A — Reproducción de comandos y sondas

### A.1 Suites obligatorias (entorno aislado `full15` con `node_modules`/`packages`/`native` equivalentes)

```bat
node node_modules\vitest\vitest.mjs run ^
  src/main/features/apiGateway/__tests__/q0BrokerContract.test.ts ^
  src/main/features/apiGateway/__tests__/q1ProductionRemediation.test.ts ^
  src/main/features/apiGateway/__tests__/q13AdversarialPreAudit.test.ts ^
  src/main/features/apiGateway/__tests__/q15StructuralClosure.test.ts ^
  src/main/ai/runtime/cli/__tests__/launchBinding.test.ts ^
  src/main/services/cliHost/__tests__/q0CliBrokerPilots.test.ts ^
  src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts ^
  --project main --maxWorkers=1

node node_modules\vitest\vitest.mjs run src/main/services/cliHost/__tests__/g0Mission024o1SecretBoundary.test.ts -t B-03 --project main --maxWorkers=1

node node_modules\vitest\vitest.mjs run ^
  src/main/features/apiGateway/middleware/__tests__/auth.test.ts ^
  src/main/ai/runtime/__tests__/PdfTranslationService.test.ts ^
  src/main/features/apiGateway/__tests__/ApiGatewayService.test.ts ^
  --project main --maxWorkers=4

node node_modules\vitest\vitest.mjs run src/main/ai/runtime/oauth/__tests__/OAuthRuntimeService.test.ts --project main --maxWorkers=1

node node_modules\vitest\vitest.mjs run ^
  src/main/ai/streamManager/__tests__/AiStreamManager.test.ts ^
  src/main/ai/streamManager/__tests__/AiStreamManager.dispatch.test.ts ^
  src/main/ai/streamManager/__tests__/AiStreamManager.pause.test.ts ^
  src/main/ai/streamManager/__tests__/pipeStreamLoop.test.ts ^
  src/main/ai/streamManager/__tests__/cherryCloudIsolation.test.ts ^
  --project main --maxWorkers=4

node_modules\.bin\tsrs.cmd --noEmit -p tsconfig.node.json --composite false
node_modules\.bin\tsrs.cmd --noEmit -p tsconfig.web.json --composite false
node_modules\.bin\oxlint.cmd --threads=4 --deny-warnings <11 archivos modificados>
node_modules\.bin\oxfmt.cmd --check <11 archivos modificados>
git diff --check 6a35831e3ded55649684779546c2b811c62b3e5d c19a484e5d9a225963031c117b4d524d1435b1cb
```

### A.2 Sondas R01 / R05 / auth-target (extractos)

```js
// Núcleo de probe_r01_q15_extra.mjs (copia literal cliConfigRedaction.ts Q15, Node 24)
import { redactCliConfigFilesForRenderer as redactRead,
         assertNoSecretsForCliConfigWrite as guardWrite } from './cliConfigRedaction.ts'
const P = 'probeArbitraryTokenValue123456'
// Regresión TOML (Q14 rechazaba; Q15 acepta):
guardWrite([{ target: 'codex-config', content: `token = "${P}"\nmodel = "gpt-5"\n` }])
// Claves alternativas / Unicode:
for (const key of ['to-ken','tok.en','token1','tokens','myTokens','to\u0301ken','t\u043eken','t\u03bfken']) {
  // JSON content: read debe SCRUB; write debe lanzar (Q15: LEAK / ACCEPTED en la mayoría)
}
// JSONC comentario en escritura:
guardWrite([{ target: 'claude-settings', content: `// token: ${P}\n{}\n` }])
// Target YAML sin sufijo:
guardWrite([{ target: 'poolside-settings', content: `token: ${P}\n` }]) // Q15: unsupported config format
```

```ts
// Núcleo de auditq15n2schema.test.ts
const parseWrite = (input: unknown) =>
  codeCliRequestSchemas['code_cli.write_config'].input.safeParse(input)
parseWrite({ cliTool: CodeCli.OPENAI_CODEX, files: [{ target: 'codex-auth', content: '{"value":"opaque-data"}' }] })
parseWrite({ cliTool: CodeCli.DEEPSEEK_HARNESS, files: [{ target: 'dsh-credentials', content: '{"value":"opaque-data"}' }] })
// AUTH_TARGET_PROBE: ambos schema.success === true; ambos guard accepted
```

### A.3 Sonda B-08 de servicio (extracto de `auditq15n2probes.test.ts`)

```ts
vi.mock('@main/utils/shellEnv', () => ({ getRawShellEnv: async () => fakeEnv.value }))
import { retireManagedCliCredentials } from '@main/services/cliHost/retireManagedCliCredentials'
// PROBE A/B: crear junction con fs.symlinkSync(outside, path.join(home,'.claude'), 'junction')
//   fakeEnv = { HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: path.join(home,'.claude') }
//   (o OPENCODE_CONFIG = path.join(home,'custom-opencode','opencode.json') con junction en custom-opencode)
//   const report = await retireManagedCliCredentials()
//   → cleanedFiles contiene ruta exterior; hash y secreto del exterior cambian (hoy repro)
// PROBE C: onBeforeRename lee `${file}.chatsy-retire-${process.pid}.bak` → contiene original (modo 666); aborta
// PROBE D: onBeforeRename sustituye home/.claude por junction → bloqueado (Unsafe path detected immediately before atomic rename)
// PROBE E: hardlink pre-creado en `${file}.chatsy-retire-${process.pid}.bak` → EEXIST; víctima intacta
// PROBE F: default home/.claude junction sin env override → ancestor_symlink_or_junction_blocked; exterior intacto
```

## Veredicto final

**RETURN TO MAGNA**






