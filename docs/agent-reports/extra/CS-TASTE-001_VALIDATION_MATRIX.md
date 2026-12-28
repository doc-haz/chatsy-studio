# CS-TASTE-001 — MATRIZ DE VALIDACIÓN

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-28  
**Worktree:** `C:\Azuara\Chatsy Studio-TASTE-001` · **Rama:** `feature/cs-taste-001-historical-recovery`  
**Baseline:** `dee59210f0ed8ed5499eba02fd19933b9e48d239` · **Commit de implementación:** `6006dd9a7cfa9b54a98d7e087fdb273d6770aaa6`  
**Entorno:** Windows 11 Pro x64 · Node `v26.15.1` · pnpm `12.6.0` (corepack) · Electron `45.8.2`

## 1. Matriz de requisitos

| Requisito CS-TASTE-001 | Resultado | Evidencia ejecutada / archivo | Observaciones |
|---|---|---|---|
| 32 archivos TASTE recuperados desde fuente histórica | **PASS** | `git hash-object` vs `mission028-upstream-v2211`: 32/32 idénticos, 0 diferencias (`CS-TASTE-001_SOURCE_PROVENANCE.md`) | 24 features/taste + 3 contratos + 1 test contratos + esquema IPC + handler + test handler + panel UI |
| Hooks en `assembleSystemPrompt.ts`, `buildAgentPrompt.ts`, `userProfileContext.ts` | **PASS** | Diff mínimo; pruebas 35/35 PASS; smoke Chat + Work PASS | Sin renombre CHATSY Work; se conserva CHATSY Assistant |
| Hooks en `ProfileSettings.tsx`, `ipcHandlers.ts`, `ipcSchemas.ts` | **PASS** | Panel visible en `/settings/profile`; IPC `taste.*` operativo; smoke Electron PASS | Solo registro/inserción mínima |
| `preferenceSchemas.ts` regenerado con generador canónico | **PASS** | `corepack pnpm data:generate`; 8 claves `taste.*` en `PreferenceSchemas` y `DefaultPreferences: false`; 406 ítems; `tasteRuntime.registration.test.ts` 3/3 PASS | `bootConfigSchemas.ts` solo tenía cambio de timestamp y se revirtió |
| Banderas `taste.*` desactivadas por defecto | **PASS** | `preferenceSchemas.ts` (8×`false`), test de registro y smoke Electron (`initialFlags` todas `false`) | Clínica/autoactivación/sync forzadas `false` en `tasteRuntime` |
| 26 claves i18n en 19 idiomas | **PASS** | 19×26 = 494 líneas añadidas; `chatsy:i18n:check` exit 0 (8077 claves renderer / 436 main) | Solo adiciones; se preservan claves CS-FIX-002 |
| 9 documentos históricos TASTE recuperados | **PASS** | `git hash-object` vs `mission023-taste-engine`: 9/9 idénticos, 0 diferencias | Documentos de diseño/auditoría, no evidencia de ejecución |
| Preservación Credential Vault / CS-FIX-002 | **PASS** | 0 archivos de Vault modificados; Vault main 24/24 PASS; Vault UI 9/9 PASS; smoke Electron Vault v2 + Recovery Key + bloqueo/desbloqueo + auto-lock 15 + credencial `Bearer mock-key` | Adaptación Vault en TASTE: 0 cambios; solo se consume la API existente |
| TASTE fail-closed con Vault bloqueado | **PASS** | `tasteE2E.test.ts` 2/2; `tasteRuntime.test.ts` 3/3; smoke Electron tras reinicio y bloqueo manual: `TASTE_LOCKED`, panel sin preferencias | Recuperación tras desbloqueo verificada en ambos casos |
| Almacenamiento `chatsy-data/profile/taste/` formato `chatsy-taste-store` v2 | **PASS** | `TasteService` usa `application.getPath('app.userdata')/taste/taste.store.json`; en portable `app.userdata = chatsy-data/profile`; smoke: `chatsy-taste-store` v2, registros sellados, sin texto plano, hash y 5257 bytes | Smoke en dev aislado usó `<root>/userData/taste/taste.store.json`; traslado del árbol completo verificado; no se empaquetó ZIP |
| Panel TASTE en Configuración → Información personal | **PASS** | `[data-ui="settings.taste"]` visible en `/settings/profile`; 12 capturas; panel con activación/alta/corrección/confirmación/revocación/export/import | Sin rediseño; UI histórica recuperada |
| No implementar CS-TASTE-002 | **PASS** | Sin captura automática desde mensajes; solo `set_preference`/`confirm_candidate`/panel/IPC manuales | Banderas y superficies históricas sin cambios funcionales |
| No cherry-pick completo de `e58c245e3f` | **PASS** | 0 archivos OpenDesign/CHATSY Work/terminal/cache/version/lockfile en el diff; solo TASTE + hooks mínimos | Ver `CS-TASTE-001_SOURCE_PROVENANCE.md` §5 |
| No cambiar versión del producto | **PASS** | `package.json` sin cambios; versión `0.4.1` | `pnpm-lock.yaml` sin cambios |
| Sin dependencias/servicios/DB externos | **PASS** | Cero cambios en `package.json`/`pnpm-lock.yaml`; motor usa `node:crypto`/`fs`/`path`, `zod` y React/i18next existentes | Sin red externa; proveedor loopback sintético en smoke |
| Restricciones de baselines protegidos | **PASS** | `chatsy-integration` `dee592...` limpio; `v040` `c79b...` limpio; `mission023` `d8ab...` limpio; principal `b5393e94f` sin cambios de esta misión; QA/FIX-EXTRA-002 limpios | Sin merge/push/release/portable diario/CHATSY CLOUD |

## 2. Pruebas TASTE, contratos y prompts

Comando ejecutado (log `.context/verification/cs-taste-001/logs/taste-suite-final.log`, JSON `logs/taste-suite-results.json`):

```
corepack pnpm exec vitest run --project main --project shared \
  src/main/features/taste/__tests__ \
  src/main/ipc/handlers/__tests__/taste.test.ts \
  src/shared/data/types/__tests__/taste.test.ts \
  src/main/ai/agents/prompt/buildAgentPrompt.test.ts \
  src/main/ai/runtime/aiSdk/params/__tests__/assembleSystemPrompt.test.ts \
  src/main/ai/utils/__tests__/userProfileContext.test.ts
```

Resultado: **16 archivos / 102 tests PASS**, exit 0.

| Grupo | Archivos / tests | Resultado |
|---|---|---|
| TASTE features (`src/main/features/taste/__tests__`) | 11 archivos / **44 tests** | 44/44 PASS |
| TASTE IPC handler (`src/main/ipc/handlers/__tests__/taste.test.ts`) | 1 archivo / **4 tests** | 4/4 PASS |
| **Total histórico TASTE** | **12 archivos / 48 tests** | **48/48 PASS** |
| Contratos compartidos (`src/shared/data/types/__tests__/taste.test.ts`) | 1 archivo / **19 casos runtime** (11 declaraciones `it`/`it.each` en fuente) | 19/19 PASS |
| `buildAgentPrompt.test.ts` (incluye agente directo y Pi Durable con Taste) | 1 archivo / 18 tests | 18/18 PASS |
| `assembleSystemPrompt.test.ts` (incluye `<user_taste>` único y supresión de perfil) | 1 archivo / 11 tests | 11/11 PASS |
| `userProfileContext.test.ts` (incluye omisión de preferencias) | 1 archivo / 6 tests | 6/6 PASS |
| **Integración de prompts** | **3 archivos / 35 tests** | **35/35 PASS** |
| **Total ejecutado** | **16 archivos / 102 tests** | **102/102 PASS** |

Desglose de los 11 archivos TASTE features (casos runtime): `tasteContextCompiler` 3, `tasteE2E` 2, `tasteLearningEngine` 4, `tastePromptContext` 4, `tasteRegistryRecorder` 2, `tasteResolver` 3, `tasteRuntime.registration` 3, `tasteRuntime` 3, `tasteStore` 14, `vaultKeyProvider` 2, `vaultPort` 4 = 44 + handler 4 = 48.

### Suite focalizada adicional (mensaje inicial de verificación)

`.context/verification/cs-taste-001/logs/taste-tests.log`: 16 archivos / 102 tests PASS (mismo conjunto).

## 3. Pruebas Credential Vault / CS-FIX-002

| Suite | Comando | Resultado | Log |
|---|---|---|---|
| Vault main | `corepack pnpm exec vitest run --project main src/main/services/credentials src/main/ipc/handlers/__tests__/credentialVault.test.ts` | **3 archivos / 24 tests PASS**, exit 0 | `logs/vault-main-tests.log` |
| Vault UI | `corepack pnpm exec vitest run --project renderer src/renderer/components/credentials/__tests__/CredentialVaultPanel.test.tsx` | **1 archivo / 9 tests PASS**, exit 0 | `logs/vault-ui-tests.log` |
| Estado del código Vault | `git status` / `git diff` | 0 archivos `credentialVault*`, `vaultCore*`, IPC/UI/i18n del Vault modificados | consola |

## 4. Regresión Chat/Work

Comando ejecutado (log `.context/verification/cs-taste-001/logs/chat-work-regression.log`):

```
corepack pnpm exec vitest run --project main --testTimeout=20000 \
  src/main/ai/runtime/aiSdk src/main/ai/runtime/piDurable src/main/ai/utils
```

Resultado TASTE-001: **106 archivos** → 100 passed / 5 failed / 1 skipped; **2605 tests** → 2577 passed / 18 failed / 10 skipped; duración 188.05 s; exit 1 solo por residuales.

Comparación con baseline `dee59210f0` (worktree temporal aislado, mismos 5 archivos fallidos; log `logs/baseline-pi-durable-residuals.log`): **5 archivos → 5 failed**; **361 tests** → 336 passed / 18 failed / 7 skipped; exit 1.

| Archivo con fallos residuales | Fallos TASTE-001 | Fallos baseline `dee59210f0` | ¿Nuevo? |
|---|---:|---:|---|
| `src/main/ai/runtime/piDurable/durableDesktop.test.ts` | 3 | 3 | No |
| `src/main/ai/runtime/piDurable/durablePromptPreview.test.ts` | 2 | 2 | No |
| `src/main/ai/runtime/piDurable/durableSandbox.native.test.ts` | 1 | 1 | No |
| `src/main/ai/runtime/piDurable/piApprovalFacts.test.ts` | 4 | 4 | No |
| `src/main/ai/runtime/piDurable/PiDurableRuntimeConnection.native.test.ts` | 8 | 8 | No |
| **Total** | **18** | **18** | **0 regresiones nuevas** |

Naturaleza de los residuales (preexistentes, ajenos a TASTE): expectativas dependientes del locale es-MX por defecto, separadores de ruta Windows, expectativa Linux `/usr/bin:/bin` en `durableSandbox.native`, branding Cherry/CHATSY y pruebas nativas Pi Durable con tiempos/entorno. No se corrigieron por estar fuera de alcance.

## 5. Typecheck, build y controles estáticos

| Comprobación | Comando | Resultado | Log |
|---|---|---|---|
| Typecheck completo | `corepack pnpm typecheck` | exit 0 | `logs/typecheck.log` |
| Build oficial | `corepack pnpm build` | exit 0 | `logs/build.log` |
| i18n CHATSY | `corepack pnpm chatsy:i18n:check` | exit 0; 8077 claves renderer / 436 main | `logs/i18n-check.log` |
| Estructura documental | `corepack pnpm docs:check-structure` | exit 0 (`Docs structure OK.`) | `logs/docs-check-structure.log` |
| Lint focalizado | `corepack pnpm lint:changed --base HEAD` | exit 0; 42 archivos fuente + case-collisions | `logs/lint-changed.log` |
| Formato | `corepack pnpm exec oxfmt --check` sobre archivos cambiados | exit 0 (`All matched files use the correct format`, 60 archivos) | `logs/format-check.log` |
| Whitespace/diff | `git diff --check` | exit 0 | consola |

## 6. Smoke Electron real — matriz de 14 demostraciones

Comando base: `node .context/verification/cs-taste-001/tools/taste-e2e.cjs --app "C:\Azuara\Chatsy Studio-TASTE-001" --profile "<temp>/perfil inicial" --moved "<temp>/portable traslado/perfil TASTE" ...`  
Resultado: **18/18 checks PASS**, `demoCoverage` 14/14 `true`, **0 page errors**, **0 console errors**, exit 0.  
Evidencia: `electron/taste-e2e-report.json`, `logs/taste-e2e.log`, 12 capturas en `electron/screenshots/`.

| # | Demo | Resultado | Evidencia concreta |
|---|---|---|---|
| 1 | Panel | **PASS** | `panel`: `/settings/profile`, encabezado “Preferencias de Taste”, `01-panel-taste.png` |
| 2 | Activación | **PASS** | `activation`: 8 flags iniciales `false`; UI activa engine+learning; registry `false`; `02-taste-enabled.png` |
| 3 | Preferencia | **PASS** | `preference`: `language=es-MX`, `formatting=markdown`, `code_style=functional` (assistant A) guardadas desde panel |
| 4 | Candidato | **PASS** | `candidate`: `verbosity=concise` `proposed` visible → confirmada `active`; `03-taste-candidate.png`, `04-taste-preferences.png` |
| 5 | `<user_taste>` en Chat | **PASS** | `chat_user_taste`: request capturado con `<user_taste>` único y 4 facetas; reply `TASTE_REPLY_CHAT1`; `05-chat-taste.png` |
| 6 | Contexto Work | **PASS** | `work_context`: `agent.system_prompt.preview` devuelve bloque `taste` con `<user_taste>` (globales; sin `code_style` assistant-scoped) |
| 7 | Sin duplicación | **PASS** | `no_duplication` (Chat y Work): `<user_profile>` con `Name: Ana`; ausentes `Personal preferences`, `Custom instructions`, `Preferred language`, `Response tone/Length/Style`; `<user_taste>` una vez; `06-chat-no-duplication.png` |
| 8 | Persistencia tras reinicio | **PASS** | `persistence_restart`: flags y preferencias persisten; store `chatsy-taste-store` v2 con 9 registros sellados, 5257 bytes, sha256 `f10c5506...`, sin texto plano |
| 9 | Revocación | **PASS** | `revocation`: `formatting` fuera de activos, registro `revoked`, prompt posterior sin `formatting`; `09-taste-revoked.png` |
| 10 | Aislamiento de ámbitos | **PASS** | `scope_isolation`: Assistant A con `code_style`; Assistant B sin `code_style` y con globales |
| 11 | Vault bloqueado | **PASS** | `vault_locked`: tras reinicio `taste.status {enabled:true, unlocked:false}`, IPC `TASTE_LOCKED`, panel “Desbloquea el Credential Vault…” sin listas; `07-vault-locked-taste.png`; repetido con bloqueo manual tras traslado (`12-manual-lock-taste.png`) |
| 12 | Recuperación tras desbloqueo | **PASS** | `unlock_recovery` (x2): desbloqueo UI restaura panel/preferencias y aplicación en prompts; `08-taste-after-unlock.png` |
| 13 | Traslado portable | **PASS** | `portable_relocation`: perfil movido a `...\portable traslado\perfil TASTE`; relanzamiento; flags/preferencias/store cifrado/credencial Vault (`Bearer mock-key`)/prompt persisten; `10-portable-moved-taste.png`, `11-chat-after-move.png` |
| 14 | Sin regresiones | **PASS** | Chat real con proveedor loopback y credencial descifrada; Work preview; Vault v2 + Recovery Key + auto-lock 15; 0 errores página/consola |

### Evidencia de Vault/portabilidad en smoke

- `vaultFileRelative`: `userData\Credentials\vault.json` (dev aislado); `vaultVersion: 2`, `hasRecoveryKey: true`, `autoLockMinutes: 15`, Recovery Key con formato `CSRK1-...` generada desde UI y ocultada.
- `tasteStore.pathRelative`: `userData\taste\taste.store.json` (dev aislado; en portable el contrato `app.userdata` = `chatsy-data/profile` ⇒ `chatsy-data/profile/taste/taste.store.json`).
- Mock requests: 5 (CHAT1, CHAT2, CHATB, REVOKED, MOVED); todos con `Authorization: Bearer mock-key` cuando aplica Chat; sin texto plano de preferencias en el archivo sellado.
- Capturas generadas: 12 (listadas en §6 del reporte de recuperación); sin captura de Recovery Key ni secretos sintéticos.

## 7. Limitaciones de la validación

- El smoke Electron se ejecutó sobre el build oficial de desarrollo (`out/`) con `CS_DEV_PROFILE_ROOT` aislado y traslado del árbol de perfil completo a ruta con espacios; **no se empaquetó ZIP portable** ni se probó USB/otra PC. La ruta portable final `chatsy-data/profile/taste/taste.store.json` se verificó por contrato de paths/código (`buildPortableLayout` + `TasteService`).
- No se usaron proveedores, modelos, credenciales, perfiles ni datos reales; todo fue sintético/local.
- No se ejecutó la suite completa del repositorio; se ejecutaron suites focalizadas TASTE/Vault/prompts y regresión Chat/Work, con residuales Pi Durable preexistentes comparados 1:1 contra baseline `dee59210f0`.
- No se implementó ni validó CS-TASTE-002 (captura automática/memoria libre), sync Drive/OneDrive, clínica P2 ni métricas de rendimiento; las banderas siguen `false`.
- No se corrigieron los 18 fallos residuales preexistentes de Pi Durable (fuera de alcance).

**Veredicto de validación:** todos los requisitos de CS-TASTE-001 tienen evidencia PASS; los únicos fallos observados son residuales preexistentes idénticos al baseline.
