# CS-TASTE-001 — RECUPERACIÓN SELECTIVA DE TASTE ENGINE

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-28  
**Prioridad:** Alta · **Modalidad:** implementación, verificación y entrega local en worktree aislado  
**Proyecto:** CHATSY STUDIO  
**Rama:** `feature/cs-taste-001-historical-recovery`  
**Worktree:** `C:\Azuara\Chatsy Studio-TASTE-001`  
**Baseline de integración/documental:** `dee59210f0ed8ed5499eba02fd19933b9e48d239`  
**Commit de implementación:** `6006dd9a7cfa9b54a98d7e087fdb273d6770aaa6`  
**Estado:** recuperación selectiva completada, verificada y comprometida localmente; árbol limpio tras el commit documental final; **sin push, merge, release ni integración**; **STANDBY**.

## 1. Resumen ejecutivo

Se recuperó selectivamente **TASTE ENGINE** desde la fuente histórica `mission028-upstream-v2211` (`c79b51ec8051b87b39584375edbe8aa1b615d1d9`, worktree de solo lectura `C:\Azuara\Chatsy Studio-v040`) y se reintegró sobre el candidato actual `dee59210f0` / funcional `a82411020d` **sin reconstruir el motor** y **sin hacer cherry-pick completo de `e58c245e3f`**.

Resultado:

- **32 archivos TASTE** recuperados byte a byte idénticos a `c79b51ec80` (24 en `src/main/features/taste/**`, 3 contratos compartidos, 1 prueba de contratos, 1 esquema IPC, 1 handler IPC + prueba, 1 panel UI).
- **9 documentos históricos TASTE** recuperados byte a byte idénticos a `mission023-taste-engine` (`d8ab9904cf397673264f081813c1a92568166c93`).
- **Hooks de integración** portados de forma mínima en `assembleSystemPrompt.ts` (Chat) y `buildAgentPrompt.ts` (Work/agentes), con supresión de preferencias duplicadas en `userProfileContext.ts`, registro IPC y panel en Configuración → Información personal.
- **`preferenceSchemas.ts` regenerado** con el generador canónico tras añadir las 8 claves `taste.*` a `target-key-definitions.json`; todas permanecen con valor predeterminado `false`.
- **26 claves `settings.taste.*`** añadidas a los **19 idiomas**; `chatsy:i18n:check` pasa con 8077 claves renderer / 436 main.
- **Credential Vault / CS-FIX-002 intacto**: no se modificó ningún archivo del Vault; las pruebas main (3 archivos / 24 tests) y UI (1 archivo / 9 tests) pasan; TASTE falla cerrado con Vault bloqueado y se recupera al desbloquear.
- **Homologación ejecutada**: 48 pruebas históricas TASTE + 11 declaraciones de contratos compartidos (19 casos runtime) + 35 pruebas de integración de prompts = **102/102 tests en 16 archivos**; typecheck completo exit 0; `corepack pnpm build` exit 0; smoke Electron real aislado **18/18 checks / 14 demostraciones PASS** con reinicio real, bloqueo/desbloqueo del Vault, revocación, aislamiento de ámbitos y traslado del perfil a ruta con espacios.
- **Versión del producto:** permanece **0.4.1** (`package.json` y `pnpm-lock.yaml` sin cambios).
- **CS-TASTE-002 no implementado:** TASTE sigue siendo memoria estructurada opt-in, de configuración manual desde panel/IPC; no hay captura automática desde Chat ni memoria libre conversacional.

## 2. Baseline, aislamiento y trazabilidad

| Elemento | Verificación |
|---|---|
| Baseline de integración/documental | `dee59210f0ed8ed5499eba02fd19933b9e48d239` (`docs(chatsy): complete CS-QA-001R full homologation on a8241102`) |
| Baseline funcional | `a82411020d1d5608d83ccc4026d8e5064ef97904` (`docs(chatsy): record CS-FIX-002 vault security delivery`); `dee59210f0` solo añade 4 reportes QA sobre `a824` |
| Fuente principal TASTE | `c79b51ec8051b87b39584375edbe8aa1b615d1d9` (`mission028-upstream-v2211`; worktree de solo lectura `C:\Azuara\Chatsy Studio-v040`) |
| Fuente secundaria/canónica | `d8ab9904cf397673264f081813c1a92568166c93` (`mission023-taste-engine`; worktree de solo lectura `C:\Azuara\Chatsy Studio\mission023-worktree`) |
| Ancestro común de líneas | `105c48fb375bc8e83649fc434a808e19eb38d499` (Misión 027E, v0.4.1) |
| Worktree de trabajo | `C:\Azuara\Chatsy Studio-TASTE-001`, rama `feature/cs-taste-001-historical-recovery`, creado desde `dee59210f0` |
| Commit de implementación | `6006dd9a7cfa9b54a98d7e087fdb273d6770aaa6` — `feat(chatsy): recover historical TASTE ENGINE (CS-TASTE-001)` (71 archivos) |
| Commit documental final | Registrado en `.context/verification/cs-taste-001/final-state.txt` (`HEAD` final del worktree, `status=clean`); este reporte y los otros entregables se incorporan en el commit documental posterior |
| Entorno | Windows 11 Pro x64; Node `v26.15.1`; pnpm `12.6.0` vía corepack; Electron `45.8.2` |
| Dependencias y versión | Sin cambios en `package.json` ni `pnpm-lock.yaml`; versión del producto **0.4.1** conservada |
| Límites de actuación | No se modificaron `chatsy-integration`, checkout principal (`b5393e94f` con cambios preexistentes), `Chatsy Studio-v040`, `mission023-worktree`, `Chatsy Studio-QA-NOVA`, `Chatsy Studio-FIX-EXTRA-002`, portable diario ni CHATSY CLOUD; sin push, merge ni release; solo perfiles sintéticos aislados |

### Baselines protegidos verificados al cierre

| Worktree / referencia | HEAD verificado | Estado |
|---|---|---|
| `C:\Azuara\Chatsy Studio-INTEGRATION` | `dee59210f0ed8ed5499eba02fd19933b9e48d239` | limpio |
| `C:\Azuara\Chatsy Studio-v040` | `c79b51ec8051b87b39584375edbe8aa1b615d1d9` | limpio |
| `C:\Azuara\Chatsy Studio\mission023-worktree` | `d8ab9904cf397673264f081813c1a92568166c93` | limpio |
| `C:\Azuara\Chatsy Studio-QA-NOVA` | `dee59210f0ed8ed5499eba02fd19933b9e48d239` | limpio |
| `C:\Azuara\Chatsy Studio-FIX-EXTRA-002` | `a82411020d1d5608d83ccc4026d8e5064ef97904` | limpio |
| Checkout principal `C:\Azuara\Chatsy Studio` | `b5393e94f113d7643b8a83b161b0a46783b868a8` | sin cambios de CS-TASTE-001; conserva sus modificaciones/untracked preexistentes |

## 3. Recuperación selectiva realizada

### 3.1 Archivos TASTE (32 archivos, byte-idénticos a `c79b51ec80`)

- **Núcleo (24 archivos en `src/main/features/taste/**`)** — 13 módulos + 11 pruebas:
  - `index.ts`, `tasteRuntime.ts`, `tasteService.ts`, `vaultPort.ts`, `vaultKeyProvider.ts`, `credentialVaultPort.ts`
  - `store/tasteStore.ts`, `crypto/tasteCrypto.ts`, `learning/tasteLearningEngine.ts`, `resolution/tasteResolver.ts`, `context/tasteContextCompiler.ts`, `conversation/tastePromptContext.ts`, `registry/tasteRegistryRecorder.ts`
  - `__tests__/`: `tasteContextCompiler.test.ts`, `tasteE2E.test.ts`, `tasteLearningEngine.test.ts`, `tastePromptContext.test.ts`, `tasteRegistryRecorder.test.ts`, `tasteResolver.test.ts`, `tasteRuntime.registration.test.ts`, `tasteRuntime.test.ts`, `tasteStore.test.ts`, `vaultKeyProvider.test.ts`, `vaultPort.test.ts`
- **Contratos compartidos (4 archivos):**
  - `src/shared/data/types/taste.ts`
  - `src/shared/data/types/universalRegistry.ts`
  - `src/shared/data/types/networkPolicy.ts`
  - `src/shared/data/types/__tests__/taste.test.ts`
- **IPC (3 archivos):**
  - `src/shared/ipc/schemas/taste.ts`
  - `src/main/ipc/handlers/taste.ts`
  - `src/main/ipc/handlers/__tests__/taste.test.ts`
- **UI (1 archivo):**
  - `src/renderer/components/TastePreferencesPanel.tsx`

Verificación de identidad: comparación `git hash-object` de los 32 archivos contra `mission028-upstream-v2211` ⇒ **32/32 idénticos, 0 diferencias**.

### 3.2 Hooks de integración portados (sin cambios ajenos)

| Archivo | Cambio portado | Adaptación mínima / control |
|---|---|---|
| `src/main/ai/runtime/aiSdk/params/assembleSystemPrompt.ts` | Import de `buildTasteContextBlock`/`TasteResolutionContext`, `tasteContext` opcional en input, inyección única de `<user_taste>` y supresión de preferencias de perfil duplicadas | Se conserva la base v0.4.1; sin renombres CHATSY Work ni cambios upstream |
| `src/main/ai/runtime/aiSdk/params/__tests__/assembleSystemPrompt.test.ts` | Prueba de inyección única de Taste y supresión de preferencias de perfil | Solo hunks TASTE |
| `src/main/ai/agents/prompt/buildAgentPrompt.ts` | Import de Taste, `agent.id` opcional para ámbito agente, `tasteContext` opcional, bloque `taste` y `includePreferences: !tasteBlock` en `user_profile` | Se conservan literalmente los textos **CHATSY Assistant** del candidato; **no** se incorpora el renombre CHATSY Work de la línea v0.4.3 |
| `src/main/ai/agents/prompt/buildAgentPrompt.test.ts` | Prueba de inyección única en agente directo y Pi Durable y supresión de duplicados | Se usa nombre sintético `CHATSY Assistant` en lugar de `CHATSY Work` para no introducir el renombre ajeno |
| `src/main/ai/utils/userProfileContext.ts` | `UserProfileContextOptions.includePreferences` para omitir campos de preferencia cuando Taste gobierna el prompt | Solo hunk TASTE; conserva identidad y preferencias manuales cuando no hay Taste |
| `src/main/ai/utils/__tests__/userProfileContext.test.ts` | Prueba de omisión de preferencias duplicadas | Solo hunk TASTE |
| `src/renderer/pages/settings/ProfileSettings.tsx` | Import y contenedor `<div id="setting-profile-taste"><TastePreferencesPanel /></div>` | Inserción mínima en Configuración → Información personal |
| `src/main/ipc/handlers/ipcHandlers.ts` | Import `tasteHandlers` y spread `...tasteHandlers` | Registro mínimo |
| `src/shared/ipc/schemas/ipcSchemas.ts` | Import `tasteRequestSchemas` y spread `...tasteRequestSchemas` | Registro mínimo |
| `scripts/data-classify/data/target-key-definitions.json` | Bloque de 8 definiciones `taste.*` (`false` por defecto) | **No** se copia el reordenamiento de `ui.sidebar_shortcut` de 027G |
| `src/shared/data/preference/preferenceSchemas.ts` | Regenerado con `corepack pnpm data:generate` desde `target-key-definitions.json` | 398 → 406 ítems; las 8 claves `taste.*` con default `false`; se revirtió el único cambio de timestamp en `bootConfigSchemas.ts` |
| `src/renderer/i18n/locales/*.json` (19) | 26 claves `settings.taste.*` por locale (es-MX/en-US y resto de idiomas desde `c79b51ec80`) | Solo adiciones; se conservan las claves CS-FIX-002 y del candidato; 19 × 26 = 494 líneas añadidas |

### 3.3 Documentos históricos recuperados (9 archivos)

Desde `mission023-taste-engine` @ `d8ab9904cf`, byte-idénticos (9/9, 0 diferencias):

- `docs/chatsy/TASTE_DATABASE_SCHEMA.md`
- `docs/chatsy/TASTE_ENGINE_ACCEPTANCE_TESTS.md`
- `docs/chatsy/TASTE_ENGINE_ARCHITECTURE.md`
- `docs/chatsy/TASTE_ENGINE_AUDIT.md`
- `docs/chatsy/TASTE_ENGINE_CONDITIONS_MATRIX.md`
- `docs/chatsy/TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md`
- `docs/chatsy/TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md`
- `docs/chatsy/TASTE_ENGINE_SECURITY.md`
- `docs/chatsy/TASTE_SYNC_PROTOCOL.md`

Son documentación de diseño/auditoría histórica; no se presentan como código ejecutado ni como evidencia de funciones no implementadas (SQLite/ledger, sync Drive/OneDrive, clínica P2, métricas, captura automática).

### 3.4 Exclusiones deliberadas de `e58c245e3f` / v0.4.3

No se incorporaron: OpenDesign (proveedor, iconos, seeders, catálogo), renombre CHATSY Work, cambios de productos/seeders, hotfix de limpieza de sesiones/terminal/workbench, cambios de cache schemas, upstream Cherry Studio v2.2.11, versión 0.4.2/0.4.3, `electron-builder.yml`, scripts de release ni `pnpm-lock.yaml`. Tampoco se implementó CS-TASTE-002 (memoria libre/captura automática desde Chat).

## 4. Compatibilidad con Credential Vault / CS-FIX-002

- **No se modificó ningún archivo del Vault** (`credentialVault*`, `vaultCore*`, schema/handler/UI del Vault, claves i18n del Vault).
- `vaultPort.ts` usa únicamente las APIs existentes de `credentialVault`: `getStatus()`, `isUnlocked()`, `getDekOrThrow()` y `onChange()` mediante `credentialVaultPort.ts`; encaja con Vault v2, Recovery Key y auto-lock de CS-FIX-002.
- Al bloquear el Vault, `tasteRuntime` limpia el servicio cacheado y `tasteService`/`TasteStore` lanzan `TASTE_LOCKED`; el panel muestra el mensaje fail-closed y oculta preferencias; la ruta IPC `taste.list_preferences` falla cerrada.
- Al desbloquear de nuevo, las banderas y preferencias persisten y vuelven a resolverse (`taste.store.json` sellado sigue en disco).
- Pruebas Vault ejecutadas sin cambios: **main 3 archivos / 24 tests PASS**; **renderer `CredentialVaultPanel` 1 archivo / 9 tests PASS**.
- En el smoke Electron real se verificó Vault v2 con Recovery Key, bloqueo tras reinicio real, desbloqueo por UI con contraseña sintética, persistencia de credencial sintética (`Authorization: Bearer mock-key`) y auto-lock predeterminado de 15 minutos.

## 5. Resultados de homologación (resumen)

| Comprobación | Resultado | Evidencia |
|---|---|---|
| TASTE histórico (44 features + 4 handler) | **48/48 PASS** | `.context/verification/cs-taste-001/logs/taste-suite-final.log` |
| Contratos compartidos `taste.test.ts` | **19/19 casos runtime PASS** (11 declaraciones `it`/`it.each` en fuente; 19 casos expandidos) | `taste-suite-final.log`, `taste-suite-results.json` |
| Integración de prompts (`buildAgentPrompt` + `assembleSystemPrompt` + `userProfileContext`) | **35/35 PASS** (18 + 11 + 6) | `taste-suite-final.log` |
| **Total ejecutado TASTE + contratos + prompts** | **16 archivos / 102 tests PASS**, exit 0 | `taste-suite-final.log`, `taste-suite-results.json` |
| Credential Vault main | **3 archivos / 24 tests PASS**, exit 0 | `logs/vault-main-tests.log` |
| Credential Vault UI | **1 archivo / 9 tests PASS**, exit 0 | `logs/vault-ui-tests.log` |
| Regresión Chat/Work (main: `aiSdk`, `piDurable`, `ai/utils`) | 106 archivos: 100 passed / 5 failed / 1 skipped; 2577 passed / 18 failed / 10 skipped | `logs/chat-work-regression.log` |
| Comparación de residuales contra baseline `dee59210f0` | **Mismos 5 archivos y mismos 18 fallos** en baseline (5 archivos: 3+2+1+4+8) ⇒ **0 regresiones nuevas** | `logs/baseline-pi-durable-residuals.log` |
| `corepack pnpm typecheck` | exit 0 | `logs/typecheck.log` |
| `corepack pnpm build` (procedimiento oficial) | exit 0 | `logs/build.log` |
| `corepack pnpm chatsy:i18n:check` | PASS: 8077 claves renderer / 436 main | `logs/i18n-check.log` |
| `corepack pnpm docs:check-structure` | PASS | `logs/docs-check-structure.log` |
| `corepack pnpm lint:changed --base HEAD` | PASS (42 archivos fuente) | `logs/lint-changed.log` |
| `oxfmt --check` archivos cambiados | PASS (60 archivos verificados) | `logs/format-check.log` |
| `git diff --check` | exit 0 | consola |
| Smoke Electron real aislado | **18/18 checks PASS, 14/14 demos**, 0 page errors, 0 console errors | `electron/taste-e2e-report.json`, `logs/taste-e2e.log` |

Los 18 fallos residuales de Chat/Work son **preexistentes e idénticos en el baseline `dee59210f0`** ejecutado en un worktree temporal aislado: `durableDesktop.test.ts` (3), `durablePromptPreview.test.ts` (2), `durableSandbox.native.test.ts` (1), `piApprovalFacts.test.ts` (4) y `PiDurableRuntimeConnection.native.test.ts` (8). Incluyen expectativas dependientes de entorno/locale es-MX, separadores Windows, branding Cherry/CHATSY y pruebas nativas; no son atribuibles a CS-TASTE-001.

## 6. Evidencia Electron real y portabilidad

Smoke ejecutado con `playwright` `_electron` sobre el build oficial de desarrollo, perfil **sintético aislado** (`CS_DEV_PROFILE_ROOT`) en `C:\Users\doc_haz\AppData\Local\Temp\opencode\cs-taste-001-e2e\perfil inicial`, proveedor HTTP loopback simulado y credencial sintética `mock-key`; sin proveedores, perfiles ni datos reales.

**Resultado:** `TASTE E2E COMPLETE`, exit 0; **18/18 checks PASS**, `demoCoverage` con los 14 puntos en `true`; 5 peticiones capturadas al proveedor simulado; 0 errores de página y 0 errores de consola.

### Cobertura de las 14 demostraciones

| # | Demostración | Verificación en Electron |
|---|---|---|
| 1 | Panel | `[data-ui="settings.taste"]` visible en `/settings/profile` → “Preferencias de Taste”, captura `01-panel-taste.png` |
| 2 | Activación | 8 banderas `taste.*` inicialmente `false`; activación UI de Motor Taste y Aprendizaje de preferencias; `registry` permanece `false` |
| 3 | Preferencia | Preferencias explícitas guardadas desde panel: `language=es-MX` global, `formatting=markdown` global y `code_style=functional` assistant-scoped |
| 4 | Candidato | Corrección `verbosity=concise` creada como `proposed`; visible en Candidatas pendientes; confirmada a `active`; candidatas vacías |
| 5 | `<user_taste>` en Chat | Petición real al proveedor simulado contiene `<user_taste>` una vez con `language`, `formatting`, `verbosity`, `code_style`; respuesta visible |
| 6 | Contexto Work | `ai.agent.create` + `agent.system_prompt.preview` real devuelve bloque `taste` con `<user_taste>` (language/formatting/verbosity) y sin `code_style` assistant-scoped |
| 7 | Sin duplicación | Con perfil personal activado (`Name: Ana`, preferencias, tono, etc.), Chat y Work conservan `<user_profile>` con Name y suprimen `Personal preferences`, `Custom instructions`, `Preferred language`, `Response tone/Length/Style`; `<user_taste>` aparece exactamente una vez |
| 8 | Persistencia tras reinicio | Cierre y relanzamiento reales: banderas y preferencias persisten; tienda cifrada `chatsy-taste-store` v2 (5257 bytes, 9 registros sellados, sin texto plano); Vault bloqueado y Taste fail-closed; tras desbloquear vuelven las preferencias |
| 9 | Revocación | Revocar `formatting` desde panel lo retira del listado activo, conserva registro `revoked`, y la siguiente petición Chat ya no contiene `formatting` |
| 10 | Aislamiento de ámbitos | `TASTE Assistant A` recibe `code_style=functional` assistant-scoped; `TASTE Assistant B` no lo recibe y ambos reciben las preferencias globales |
| 11 | Vault bloqueado | Tras reinicio (Vault bloqueado): `taste.status` → `{enabled:true, unlocked:false}`, `taste.list_preferences` falla con `TASTE_LOCKED`, panel muestra “Desbloquea el Credential Vault para leer o cambiar preferencias.” y ninguna lista; se repite con bloqueo manual tras el traslado |
| 12 | Recuperación tras desbloqueo | Desbloqueo por UI con contraseña sintética restaura panel, listas y aplicación en prompts; tras bloqueo manual también |
| 13 | Traslado portable | Cierre real, traslado del árbol de perfil a `...\portable traslado\perfil TASTE` (ruta con espacios), relanzamiento, desbloqueo: persisten banderas, preferencias, tienda cifrada, credencial Vault (`Bearer mock-key`) y `<user_taste>` en Chat |
| 14 | Sin regresiones | Chat responde vía proveedor simulado con credencial descifrada; Work preview funciona; Vault v2 + Recovery Key + auto-lock 15 intactos; 0 page/console errors |

### Evidencia y capturas

- Reporte JSON: `.context/verification/cs-taste-001/electron/taste-e2e-report.json`
- Log: `.context/verification/cs-taste-001/logs/taste-e2e.log`
- Script: `.context/verification/cs-taste-001/tools/taste-e2e.cjs`
- Capturas: `.context/verification/cs-taste-001/electron/screenshots/`:
  `01-panel-taste.png`, `02-taste-enabled.png`, `03-taste-candidate.png`, `04-taste-preferences.png`, `05-chat-taste.png`, `06-chat-no-duplication.png`, `07-vault-locked-taste.png`, `08-taste-after-unlock.png`, `09-taste-revoked.png`, `10-portable-moved-taste.png`, `11-chat-after-move.png`, `12-manual-lock-taste.png`.

### Nota de portabilidad

El smoke usó el layout de desarrollo aislado: `CS_DEV_PROFILE_ROOT` almacena la tienda Taste en `<root>/userData/taste/taste.store.json` y el Vault en `<root>/userData/Credentials/vault.json` (reportado en el JSON como `userData\taste\taste.store.json`). El traslado se demostró moviendo el árbol de perfil completo a otra ruta con espacios y relanzando. En layout portable empaquetado, `application.getPath('app.userdata')` resuelve a `chatsy-data/profile` (`buildPortableLayout` en `src/main/core/paths/constants.ts`), por lo que `TasteService` conserva la ruta **`chatsy-data/profile/taste/taste.store.json`** con formato `chatsy-taste-store` v2. No se generó ni empaquetó ZIP portable en CS-TASTE-001; la evidencia empaquetada v0.4.3 de Misión 028 es histórica y no se presenta como ejecución nueva.

## 7. Limitaciones y alcance diferido

1. **Sin captura automática ni memoria libre desde Chat (CS-TASTE-002):** TASTE no aprende automáticamente de mensajes; las preferencias se registran manualmente desde panel/IPC (`owner_explicit`/`owner_correction` con confirmación para candidatas).
2. **Banderas opt-in:** las 8 banderas `taste.*` permanecen `false` por defecto hasta decisión del OWNER; clínica, autoactivación y sync están forzadas a `false` en runtime.
3. **Capacidades del diseño histórico no implementadas:** SQLite/ledger/snapshots/cuarentena, sincronización Drive/OneDrive, clínica P2, métricas de rendimiento y UI avanzada de historial/conflictos/recibos no forman parte del motor recuperado.
4. **Comportamiento histórico preservado:** `listPreferences(includeRevoked=false)` devuelve registros no revocados (incluye `proposed` además de `active`), de modo que una candidata puede aparecer en el listado no revocado y en Candidatas pendientes hasta confirmarse; la confirmación cambia `proposed` → `active`. Se preservó el código fuente sin alterarlo.
5. **Smoke Electron en build de desarrollo aislado:** no se empaquetó ZIP portable ni se probó hardware USB/otra PC en esta misión; el traslado se validó moviendo el árbol de perfil a ruta con espacios y la ruta portable se verificó por contrato de paths/código.
6. **Residuales preexistentes de Pi Durable:** los 18 fallos de Chat/Work observados están presentes en el baseline `dee59210f0` con la misma distribución; no se corrigieron por estar fuera de alcance.
7. **Vault CS-FIX-002:** TOTP/2FAS sigue diferido por decisión previa de OWNER; no se modificó.
8. **Sin credenciales reales:** toda la evidencia usa contraseñas, Recovery Key, `mock-key` y modelos/proveedores sintéticos en perfil temporal; no se touched perfiles reales.

## 8. Procedimiento de integración (para COMMAND / OWNER)

1. Revisar la rama `feature/cs-taste-001-historical-recovery` en `C:\Azuara\Chatsy Studio-TASTE-001` y sus dos commits locales (implementación `6006dd9a7c...` + commit documental de estos entregables).
2. Integrar en `chatsy-integration` cuando COMMAND lo autorice, sin push ni release automáticos:
   - Opción recomendada: merge/fast-forward controlado de la rama sobre `chatsy-integration` vigente, resolviendo solo si el baseline avanzó; los archivos de integración tocados son mínimos y aislados (prompts, IPC registry, ProfileSettings, i18n, target-key-definitions/preferenceSchemas).
   - Verificar que no se cuelen cambios de `package.json`/`pnpm-lock` (no debe haberlos) ni archivos OpenDesign/CHATSY Work.
3. Re-ejecutar como mínimo: pruebas TASTE (48) + contratos compartidos (19 runtime) + prompts (35), Vault main/UI, `corepack pnpm typecheck`, `corepack pnpm build`, `chatsy:i18n:check` y smoke Electron aislado de los 14 puntos.
4. Confirmar que `C:\Azuara\Chatsy Studio-INTEGRATION` conserva Vault v2/CS-FIX-002 y que el portable diario no se toca.
5. El OWNER decide si mantiene las banderas `taste.*` en `false` (comportamiento actual recuperado) o autoriza una misión posterior para cambios de UX/CS-TASTE-002; **no se incluyó captura automática desde Chat**.

## 9. Entregables y evidencia local

- `docs/agent-reports/extra/CS-TASTE-001_RECOVERY_REPORT.md` (este archivo)
- `docs/agent-reports/extra/CS-TASTE-001_SOURCE_PROVENANCE.md`
- `docs/agent-reports/extra/CS-TASTE-001_VALIDATION_MATRIX.md`
- `docs/agent-reports/extra/CS-TASTE-001_SHA256SUMS.txt`
- Evidencia de ejecución no versionada (`.gitignore`): `.context/verification/cs-taste-001/` (logs, JSON, capturas, script, `final-state.txt`).

**Dictamen:** **APPROVED FOR OWNER/COMMAND REVIEW** — recuperación selectiva completa, sin reconstrucción, sin regresiones atribuibles y con evidencia reproducible. Sin integrar; **STANDBY**.
