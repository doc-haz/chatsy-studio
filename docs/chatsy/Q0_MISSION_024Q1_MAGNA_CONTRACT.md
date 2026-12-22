# MISIÓN 024-Q1 — CHATSY SECURE CLI BROKER — Contrato Q0 (MAGNA)

**Rama:** `mission024q-diesel-credential-broker`
**Base obligatoria:** `7da2ae6a1acec169742b9f88a44a40da2b5e5e70`
**Referencia:** `docs/chatsy/PROPUESTA_ARQUITECTURA_MISSION_024Q_DIESEL.md`
**Alcance:** **Q0 exclusivamente** (viabilidad técnica, contrato de aceptación `A-01..A-15`, disposición `B-*` y pruebas rojas). **Cero cambios productivos.** No reutiliza `wip/024p1-g1-suspended`. Sin push, ZIP, publicación ni activación. **Detenido para validación independiente de DIESEL.**

## 1. Auditoría de viabilidad y mejoras arquitectónicas propuestas

La implementación de un broker acotado sobre `ApiGateway` es **plenamente viable con costo de infraestructura `$0 MXN`**, pero el código real presenta **seis brechas concretas** que Q1–Q3 deberán cerrar:

1. **`app.ts` expone rutas no-inferencia y CORS permisivo incluso en `surface: 'internal'`:** actualmente monta `/health`, `/`, `/docs`, `/docs/json`, `remoteRoutes`, `knowledgeRoutes`, `createMcpRoutes`, `modelsRoutes` (catálogo sin filtrar) y `cors({ origin: true, allowedHeaders: true })`.
   - **Mejora propuesta:** `surface: 'cli'` debe montar **exclusivamente** rutas de inferencia certificadas (`messages`, `chat`, `responses`, `grokBuild` si el perfil lo exige y `createGeminiRoutes('cli')`), **sin** CORS wildcard ni rutas auxiliares/keyless.
2. **`middleware/auth.ts` (`authorizeCredentialScope`) no valida rutas Gemini ni overrides de destino:** solo lee `body.model` (Gemini envía el modelo en el segmento de URL `/v1beta/models/{model}:{method}`) y no rechaza `baseURL`, `baseUrl`, `providerId`, `headers`, `proxy` ni `providerOptions` en el body.
   - **Mejora propuesta:** el guard `cli` debe parsear el modelo canónico según el protocolo (body o URL Gemini) y rechazar con `403` cualquier campo de destino/credencial/proxy/headers en el body.
3. **Tokens sin hash ni inmutabilidad en `ApiGatewayService`:** `scopedCredentials` usa `Map.get(token)` en claro, no expone TTL ni `revokeAll()` y tiene `setModel` mutable en caliente.
   - **Mejora propuesta:** `cliLeaseRegistry.ts` almacena únicamente **SHA-256** del token de 256 bits (`csb-`), compara con `crypto.timingSafeEqual`, congela `providerId`, `uniqueModelId`, `modelAddress`, `endpointType` y `canonicalOrigin`, **elimina `setModel`** (cambio de modelo = revocar + emitir) y fija TTL duros (`<= 45 min` terminal sin handle; `<= 8 h` hijo gestionado).
4. **Presupuesto no uniforme y falta de revocación por bloqueo del Vault:** `acquireInternalRequestBudget()` solo se invoca en `messages.ts` (faltan `chat`, `responses`, `gemini`, `grokBuild`); `ApiGatewayService` no se suscribe a `credentialVault.onChange` ni limpia/aborta streams en `onStop()`.
   - **Mejora propuesta:** aplicar cuotas por lease (concurrencia, peticiones, bytes, duración) **en el guard común de `surface: 'cli'`** y conectar `credentialVault.onChange` + `onStop()` a `revokeAll()` + `AbortController` de streams en vuelo.
5. **Reutilización verificada de `localAiFetch` con `maxRedirects: 0`:** `src/main/features/localAi/security/localAiFetch.ts` tiene `DEFAULT_MAX_REDIRECTS = 5`, pero ya acepta `maxRedirects: 0`, validación DNS de todas las direcciones, pinning de socket, TLS estricto y ausencia de proxy de sesión/entorno.
   - **Mejora propuesta:** introducir `cliBrokerFetch.ts` como wrapper mínimo sobre `localAiFetch` con `maxRedirects: 0` y depuración explícita de `authorization`, `x-api-key`, `x-goog-api-key`, `cookie`, `host`, `proxy-authorization`, `forwarded`/`x-forwarded-*` y cualquier token `csb-` (nunca `customFetch`).
6. **Compatibilidad con `PdfTranslationService`:** `createScopedCredential` tiene un consumidor no-CLI legítimo (`src/main/services/PdfTranslationService.ts`); debe permanecer intacto para no-CLI y prohibirse exclusivamente en flujos de CLIs externos.

## 2. Matriz de cobertura Q0 (`A-01..A-15` y disposiciones `B-*`)

| ID | Suite permanente | Estado Q0 (`--maxWorkers=1`) | Qué valida |
|---|---|---|---|
| **A-01** | `q0BrokerContract.test.ts` | **ROJO (2/2)** | `surface: 'cli'` sin `/health`, `/`, `/docs`, `/v1/knowledge-bases`, `/v1/mcps`, `/v1/models`, sin CORS wildcard ni keyless |
| **A-02** | `q0BrokerContract.test.ts` | **ROJO (2/2)** | `cliLeaseRegistry.ts` (`csb-`, SHA-256, `timingSafeEqual`, sin `setModel`); rechazo cruzado entre `cli`/`public`/`internal` |
| **A-03** | `q0BrokerContract.test.ts` | **ROJO (1/1)** | Scope inmutable, rechazo de overrides en body (`baseURL`, `providerId`, `headers`, `proxy`, `providerOptions`) y rutas Gemini |
| **A-04** | `q0BrokerContract.test.ts` | **ROJO (1/1)** | TTL duro (`<=45m`/`<=8h`) y cuotas por lease uniformes en las 5 rutas de inferencia |
| **A-05** | `q0BrokerContract.test.ts` | **1 ROJO + 1 VERDE** | Suscripción `credentialVault.onChange` + abort en `onStop()` (baseline verde: `onChange` dispara al bloquear el Vault) |
| **A-06** | `q0BrokerContract.test.ts` | **ROJO (1/1)** | Ausencia de logs de `authorization`/`x-api-key`/`csb-` y contrato de redacción |
| **A-07** | `q0BrokerContract.test.ts` | **ROJO (1/1)** | Congelamiento de `providerId`, `uniqueModelId`, `endpointType`, `canonicalOrigin` |
| **A-08..A-10** | `q0BrokerContract.test.ts` | **1 ROJO + 2 VERDES** | `cliBrokerFetch.ts` (`localAiFetch` + `maxRedirects: 0` + scrubbing, nunca `customFetch`). Baselines verdes reales: bloqueo de `302` sin reenvío y bloqueo de `[93.184.216.34, 169.254.169.254]` |
| **A-11** | `q0CliBrokerPilots.test.ts` | **ROJO (1/1)** | Pilotos certificados **Claude Code** y **Codex** (`CLAUDE_CODE_USE_FOUNDRY`, precedencia; binario real de Claude obligatorio en G2/G5) |
| **A-12** | `q0CliBrokerPilots.test.ts` | **ROJO (1/1)** | Matriz `cliBrokerFidelity.test.ts` (streaming SSE, tool-calling, `count_tokens`, imágenes, razonamiento, cancelación, cero fuga `csb-`) |
| **A-13** | `q0CliBrokerPilots.test.ts` | **ROJO (1/1)** | Fail-closed sin fallback a Vault, API key persistente ni `createScopedCredential` |
| **A-14** | `q0CliBrokerPilots.test.ts` | **ROJO (1/1)** | Allowlist `CERTIFIED_BROKER_CLI_PROFILES` separada de `GATEWAY_CAPABLE_CLI_TOOLS` (12 entradas comerciales) |
| **A-15** | `q0CliBrokerPilots.test.ts` | **1 ROJO + 1 VERDE** | Retirada de exportaciones G0 sin importarlas al broker; baseline verde: exclusiones de `isGatewayRoutableModel`/`isNonChatModel` |
| **Q-B04 / Q-B11** | `q0CliBrokerPilots.test.ts` | **ROJO (1/1)** | Sustituyen prohibición total de G0: prohíben `createScopedCredential` y sync directo de claves reales en CLIs; admiten únicamente `csb-` |
| **Q-B18** | `q0CliBrokerPilots.test.ts` | **ROJO (1/1)** | Retira los 5 módulos de hidratación; **preserva** los adaptadores de `ApiGateway` necesarios para el broker |
| **Q-B15 / Q-B16** | `q0CliBrokerPilots.test.ts` | **VERDE (2/2)** | Preserva rutas/preferencias públicas, `PdfTranslationService` y TLS estricto en `localAiFetch` |

**Evidencia histórica G0 preservada intacta:** los 5 archivos `g0Mission024o1*.test.ts`, `G0_MISSION_024O1_TEST_LOG.txt` y `DICTAMEN_G0_MISSION_024O6_DIESEL.md` permanecen sin modificar como registro de la opción B. Los casos `B-01`, `B-02`, `B-03`, `B-05`, `B-06`, `B-07..B-09`, `B-10`, `B-12`, `B-13`, `B-14`, `B-15`, `B-16` y `B-17` continúan vigentes; únicamente `B-04`, `B-11` y `B-18` se sustituyen por `Q-B04`, `Q-B11` y `Q-B18`.

## 3. Pilotos nativos y limitaciones reales de compatibilidad

- **Pilotos ola 1:** **Claude Code** (`--settings` overlay, Anthropic Messages + `count_tokens`) y **Codex** (`-c` overrides, OpenAI Responses).
- **Condición obligatoria vinculante:** la prueba con el **binario nativo real de Claude** y un `.claude/settings.json` malicioso (`B-12` / `024M-02` / `A-11`) continúa siendo **condición obligatoria de salida de `G2` y `G5`**. El probe Node simulado es exclusivamente apoyo rápido de Q0.
- **Limitaciones honestas (sin recortar funcionalidad innecesariamente):**
  - Un bearer `csb-` en un CLI nativo es reutilizable durante la vida del lease (no existe single-use compatible con múltiples llamadas de sesión); se mitiga con alcance inmutable, TTL, cuotas y revocación.
  - Malware ejecutándose bajo la misma sesión de usuario del SO queda fuera de la frontera del proceso hijo (`LOCAL_AI_SECURITY_MODEL.md`).
  - Suscripciones OAuth de consumidor (Claude Pro/Max, ChatGPT Plus/Pro, Copilot) y proveedores `external-cli` / CherryAI gestionado no son elegibles para intermediación por defecto; permanecen con autenticación nativa sin bloquear el soporte de API keys de usuario ni LOCAL AI.

## 4. Verificación reproducible Q0

- **Suite Q0 (`--project main --maxWorkers=1 --reporter=verbose`):**
  - `Test Files  2 failed (2)`
  - `Tests  17 failed | 6 passed (23)` · **0 skipped · 0 errores de colección** (`7.46s`).
  - Log archivado: `docs/chatsy/Q0_MISSION_024Q1_TEST_LOG.txt` (UTF-8 LF limpio).
- **Calidad:** `oxfmt --check` PASS · `oxlint --threads=2 --deny-warnings` 0 warnings / 0 errors · `pnpm typecheck:node` PASS · `pnpm typecheck:web` PASS · `git diff --check` PASS.
- **Cero cambios productivos.** Detenido para validación independiente de **DIESEL** antes de iniciar Q1.
