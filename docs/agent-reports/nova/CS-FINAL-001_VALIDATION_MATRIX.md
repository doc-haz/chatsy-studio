# CS-FINAL-001 — Matriz de validación y regresión

**Agente:** NOVA  
**Baseline:** `ef8079ed471986c6cfb4b1195ea5539b273ed9cd` (0.4.1)  
**Rama:** `fix/cs-final-001-owner-findings`  
**Commit funcional:** `c94188e57ed7cff055a80c5560ecca5c1bc3af4d`  
**Commit documental:** commit que contiene estos entregables al cierre de la rama.

## 1. Matriz de hallazgos del propietario

| ID | Evidencia original | Causa identificada | Archivos modificados | Corrección implementada | Pruebas ejecutadas | Resultado | Limitaciones | Riesgo de regresión | Estado final |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **CS-OWNER-007** P2 | Éxito al exportar Recovery Key aparecía al final del panel con scroll; el dueño no sabía si funcionó | Avisos en estados inline al pie del panel en lugar de notificaciones globales | `CredentialVaultPanel.tsx`, `CredentialVaultPanel.test.tsx` | Se eliminó el aviso inline y se enrutaron éxito/error a `toast` (`ToastViewport` global); éxito solo tras operación confirmada; exportación cancelada no reporta éxito; sin secretos en avisos | 10 pruebas UI Vault; 42 renderer; E2E portable: init/copiar/regenerar/error, bounding box y capa superior | PASS: 4 toasts visibles fuera del panel, `inlineNotifications=0`, error visible con `role=alert` | Subárbol de toast marcado `aria-hidden` por Radix modal mientras el diálogo está abierto (no afecta visibilidad visual) | Bajo | **Corregido y verificado** |
| **CS-OWNER-008** P2 | OpenDesign ausente del catálogo predeterminado del portable | Integración histórica existente en `e58c245e3f` no presente en catálogo/íconos/seeder actuales | `provider-registry/src/providers/opendesign.ts`, `index.ts`, `data/providers.json`, `provider-models.json`, iconos `packages/ui/src/components/icons/providers/opendesign/*`, `catalog.ts`, `index.ts`, `loaders.ts`, `meta-catalog.ts`, `src/shared/data/presets/opendesign.ts`, `presetProviderSeeder.ts` y test, `label.ts`, 19 locales, `check-providers.mjs` | Recuperada integración histórica validada: base `https://amr-link.open-design.ai/v1`, modelo `deepseek-v4-1-flash` → `deepseek-v4.1-flash-1214`, icono oficial histórico, etiqueta i18n, dedupe de seeder por nombre/`baseUrl`; `providers.json` normalizado por hook oxfmt y hashes de versión actualizados | `check-providers.mjs` OK; `presetProviderSeeder.test.ts` 9/9; `catalog-source-sync` 11/13 (2 fallos preexistentes ajenos); E2E: seed, UI detalle, clave guardada y persistida, OpenRouter/LOCAL AI presentes | PASS: catálogo runtime tiene `opendesign`, nombre OpenDesign, icono y endpoint; clave sintética guardada desde UI y persistida; OpenRouter + `ollama`/`lmstudio`/`local-embedding` intactos | Sin prueba de inferencia real ni consumo de créditos; 2 fallos preexistentes `catalog-source-sync` (`radeon-cloud`/`amd-tokenlab`, fila extra `cherryin`) | Medio-bajo (aditivo + dedupe) | **Corregido y verificado (sin llamada real a OpenDesign)** |
| **CS-OWNER-009** P1 | Frase NEBULA-83 + español: modelo dijo guardar solo preferencia; luego `TASTE_MUTATION_NOT_AUTHORIZED` repetido aunque UI mostraba memoria activa; «Olvida eso» sin opciones ni distinción revocar/permanente | 1) Parser de una sola intención priorizó preferencia y descartó proyecto; 2) main guardaba, pero `taste_memory` rechazaba args omitidos/inferidos; prompt no marcaba resultado de main como autoritativo ni impedía replay; clarificación sin exigir opciones ni distinguir modalidad | `tasteMemoryIntent.ts`, `tasteMemoryOperations.ts`, `tasteMemoryResolution.ts`, `tasteMemoryEngine.ts` (comentario), `tasteResolver.ts`, `TasteMemoryTool.ts`, `aiSdk/context.ts`, `buildAgentParams.ts`, `tastePromptContext.ts`, tests `tasteMemoryFinal001.test.ts`, `tasteMemoryTool.test.ts`, `tastePromptContext.test.ts` | Multi-intención remember por conjunción; `operationResults`/`authorizations` alineadas; estado `partial`; detección `alreadyApplied`; prompt autoritativo por operación y anti-replay; canonicalización solo de campos omitidos desde autorización exacta; multi-autorización en tool; nota autoritativa en rechazo; instrucciones de opciones numeradas y revocación vs permanente | 10 escenarios obligatorios (`tasteMemoryFinal001`), pruebas tool/prompt nuevas; TASTE 186/186; Tool Gating 367/367; E2E portable simulado tool-capable: frase exacta, replay idempotente, ambigüedad, éxito parcial | PASS determinista + simulado: 2 operaciones en prompt, proyecto+preferencia activos una sola vez, replay `idempotent:true`, sin duplicados; ambigüedad no muta; parcial rechaza contraseña y marca preferencia `previously_applied` | Confirmación con OpenRouter/DeepSeek real pendiente (OWNER TRIAL); el texto del modelo no es controlable, aunque recibe resultados deterministas inequívocos | Medio (núcleo TASTE) mitigado con 186 + 367 + E2E | **Corregido y verificado determinístico/simulado; pendiente modelo real** |
| **CS-OWNER-010** P3 | UI es-MX mostraba `active`, `superseded`, `revoked`, `proposed` | Render directo de `record.status` sin claves i18n | `TastePreferencesPanel.tsx`, 19 locales, `TastePreferencesPanel.test.tsx` | Claves `settings.taste.memoryStatus.*`: Activa/Superada/Revocada/Propuesta (es-MX), en-US y fallback; valores internos intactos | `TastePreferencesPanel.test.tsx`; renderer 42/42; E2E es-MX; i18n check 8141/436 | PASS: panel real muestra «global · Activa»; sin migración de almacenamiento | Otros idiomas usan fallback inglés para etiquetas nuevas | Bajo | **Corregido y verificado** |
| **CS-OWNER-011** P3 | Candidatas mostraban «No hay memorias guardadas.» habiendo memorias activas | Clave de estado vacío genérica compartida | `TastePreferencesPanel.tsx`, 19 locales, test panel | Claves por sección: `preferencesEmpty`, `preferenceCandidatesEmpty`, `memoryCandidatesEmpty`, `memoryEmpty` | Test panel vacío/datos; E2E portable con memorias activas | PASS: memoria activa junto a «No hay candidatas de aprendizaje pendientes.» | Ninguna funcional | Bajo | **Corregido y verificado** |
| **CS-OWNER-012** P3 | UI normal exponía `residence`, `employer`, `project.de_pruebas_se_llama_nebula_83` | Render directo de claves/facetas internas | `TastePreferencesPanel.tsx`, 19 locales, test panel | Etiquetas amigables localizadas (Residencia, Empresa, Profesión, Proyecto de pruebas, Idioma preferido, etc.), fallback humanizado, clave cruda en `<details>` y visible en edición/exportación; claves persistentes intactas | Test panel; E2E + captura `09b-taste-panel-localized-scrolled.png` | PASS: «Proyecto de pruebas», «Idioma preferido», «Empresa» visibles; clave técnica solo en detalle expandible | Claves futuras usan humanización automática | Bajo | **Corregido y verificado** |
| **CS-OWNER-013** P2 | Tras eliminar Saltillo y activar auto-learning, Guadalajara no generó candidata; Northwind sí | `proposeCandidate` bloquea deliberadamente por tombstone de fingerprint **o** por `kind+key+scope` (slot); no es parser/proveedor | Solo pruebas `tasteMemoryFinal001.test.ts` y comentario en `tasteMemoryEngine.ts`; **sin cambio semántico** | Se documentó y probó la política vigente; no se modificó por prioridad de privacidad y mandato de decisión OWNER | Pruebas: idéntico, variación normalizada, misma categoría bloqueada, otra categoría permitida, sobre previo bloqueado, persistencia tras reinicio, remember explícito permitido; TASTE 186/186 | PASS para política deliberada; secuencia del OWNER explicada al 100 % | **Decisión pendiente OWNER/COMMAND**: si se desea limitar bloqueo a contenido/fingerprint y permitir nueva candidata misma categoría, requiere cambio de política | Ninguno (sin cambio de código semántico) | **Comportamiento deliberado — pendiente decisión** |
| **CS-OWNER-014** P3 | Casilla de Política de privacidad parecía requisito que no condicionaba el acceso | Casilla es consentimiento opcional; al no marcarla guarda `policyVersion=''` y `dataCollectionEnabled=false`, pero el texto sugería obligatoriedad | `OnboardingPage.tsx`, 19 locales, `OnboardingPage.test.tsx` | Etiqueta accesible «(opcional)», texto «Acepto voluntariamente la…» y aviso «Opcional: puedes continuar sin aceptarla. La recolección de datos y la telemetría permanecen desactivadas.»; enlaces y persistencia de consentimiento preservados | Onboarding tests (30 en suite renderer 42/42); E2E primer arranque: casilla desmarcada, botón habilitado, hint visible, `policy_version=''`, `data_collection=false` | PASS: control coherente, no bloqueante, sin eliminar avisos legales | Pista opcional usa fallback inglés en idiomas distintos de es-MX/en-US | Bajo | **Corregido y verificado** |

## 2. Matriz de pruebas ejecutadas

| Área | Comando / prueba | Resultado | Evidencia |
| --- | --- | --- | --- |
| TASTE completa | `vitest --project main` (25 archivos con nuevas pruebas) | **186/186 PASS** | `logs/taste-suite-final.log` |
| Nuevas pruebas deterministas TASTE | `tasteMemoryFinal001.test.ts`, `tasteMemoryTool.test.ts`, `tastePromptContext.test.ts`, `presetProviderSeeder.test.ts` | **30/30 PASS** (4 archivos) | `logs/focused-main-new-tests.log` |
| Tool Gating | `buildAgentParams.test.ts`, `registerBuiltinTools.test.ts` | **367/367 PASS** | `logs/tool-gating-final.log` |
| Credential Vault main | `src/main/services/credentials/__tests__` | **24/24 PASS** (3 archivos) | `logs/vault-main-final.log` |
| Renderer focalizado | `CredentialVaultPanel.test.tsx`, `TastePreferencesPanel.test.tsx`, `OnboardingPage.test.tsx` | **42/42 PASS** (3 archivos) | `logs/renderer-focused-final.log` |
| TypeScript | `corepack pnpm typecheck` y build oficial | **PASS** | `logs/typecheck.log`; `logs/portable-build.log` |
| i18n | `chatsy:i18n:check` | **OK** 8141 renderer / 436 main; es-MX/es-ES completos | `logs/i18n-check.log` |
| Proveedores/presets | `node scripts/chatsy/check-providers.mjs` | **OK** (sin red ni credenciales) | `logs/providers-check.log` |
| Formato/lint | Pre-commit hooks oxfmt/oxlint (repositorio) | **PASS** en 21 archivos + formato completo | `logs/functional-commit.log`; `logs/oxfmt.log`; `logs/oxlint.log` |
| Build portable oficial | `corepack pnpm chatsy:portable:build` | **PASS** exit 0; 1403 archivos; 14 marcadores prohibidos ausentes | `logs/portable-build.log`; `logs/portable-build-exit.txt` |
| Integridad payload extraído | Verificador SHA-256 propio | **1403/1403, 0 discrepancias** | `evidence/protected-references.json` |
| E2E empaquetado real | `cs-final-001-e2e.cjs` sobre ZIP extraído en ruta con espacios | **12/12 PASS; 0 errores consola/página** | `evidence/e2e/cs-final-001-e2e-report.json`; `logs/e2e.log` |

### 2.1 Matriz E2E sobre ejecutable portable real (12 checks)

| Check E2E | Resultado | Evidencia clave |
| --- | --- | --- |
| CS-OWNER-014 privacy optional | PASS | `privacyBefore/After`: `policyVersion=""`, `dataCollection=false`; hint visible; checkbox accesible opcional; `screenshots/01-privacy-optional-default.png` |
| CS-OWNER-007 Vault toasts | PASS | 4 toasts visibles (`role=status/alert`, `y=20`, `inPanel=false`), `inlineNotifications=0`; `screenshots/03-vault-toast-initialized.png`, `04`, `05` |
| Vault v2 cifrado y sin secretos | PASS | `vault.json` v2 con envelope recovery; escaneo de perfil sin contraseña ni Recovery Keys en claro |
| CS-OWNER-008 OpenDesign | PASS | `seeded=true`, `providerName=OpenDesign`, `openRouterPresent=true`, `localProviders=[ollama,lmstudio,local-embedding]`, clave UI guardada; `screenshots/06`, `07` |
| TASTE flags default | PASS | 9 flags `false`; activación explícita Motor Taste + Aprendizaje; `memory.autolearn.enabled=false` |
| CS-OWNER-009 owner NEBULA-83 | PASS | `operationsInPrompt=2`, proyecto+preferencia activos, 2 roundtrips tool, `idempotent=true`, sin duplicados; `screenshots/08` |
| CS-OWNER-009 ambigüedad | PASS | `clarificationRequired=true`, sin mutaciones, instrucción de opciones numeradas y revocación vs permanente |
| CS-OWNER-009 éxito parcial | PASS | `PARTIAL SUCCESS`, `TASTE_SENSITIVE_CONTENT`, `previously_applied=true`, sin contraseña persistida, sin duplicar preferencia |
| CS-OWNER-010/011/012 panel | PASS | «Proyecto de pruebas», «Idioma preferido», «No hay candidatas de aprendizaje pendientes.», clave cruda en `<details>`; `screenshots/09`, `09b` |
| Cierre y sin huérfanos (1er arranque) | PASS | `close-final-e2e.leftover=0` |
| Persistencia tras reinicio | PASS | memorias, preferencias, flags y clave OpenDesign persistidos; Vault vuelve a pedir desbloqueo; `screenshots/10` |
| Cierre y sin huérfanos (reinicio) | PASS | `close-restart.leftover=0` |

## 3. Matriz de portabilidad y arranque (candidato CS-FINAL-001)

| Aspecto | Resultado | Evidencia |
| --- | --- | --- |
| ZIP generado por procedimiento oficial | PASS | `dist\CHATSY-STUDIO-0.4.1-win-x64-portable.zip`, 449,580,172 bytes |
| SHA-256 / SHA-512 del ZIP | Coincide con `dist\SHA256SUMS-0.4.1.txt` / `SHA512SUMS-0.4.1.txt` | `c98b1f9e…`; `576a588b…` |
| Payload portable | **1403/1403** entradas verificadas | `evidence/protected-references.json` |
| Marcador portable | `{format:1, product:"CHATSY STUDIO", distribution:"portable-zip"}` | mismo JSON |
| Ejecutable | 251,082,752 bytes; SHA-256 `3b8b1a7a…` | mismo JSON |
| Arranque sin privilegios | PASS; Medium Integrity; grupo Administradores deny-only | mismo JSON (`elevation`) |
| Ruta con espacios | PASS; extraído en `...\candidato final con espacios\CHATSY STUDIO` y ejecutado | E2E report |
| Versión | 0.4.1 sin bump; no se reemplazó portable diario ni candidato CS-TASTE-003 | build log + `protected-references.json` |

## 4. Referencias protegidas

`evidence/protected-references.json` confirma:

- Integración `chatsy-integration`: HEAD `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`, worktree limpio.
- Worktree CS-TASTE-003: HEAD `979c20f520…`, limpio; ZIP candidato sigue con SHA-256 `2a22bc3a…`.
- Worktree CS-QA-001R: HEAD `dee59210f0…`, limpio.
- Portable diario: `C:\Azuara\CHATSY Studio Portable\CHATSY STUDIO.exe` 251,082,752 bytes, SHA-256 `cfdc906549f93ec614329c20a3d450cb11ed855a3c70133020466d21bbbd531d` (sin cambios).
- Perfil OWNER LIVE TRIAL: no accedido ni modificado.

## 5. Clasificación final de estados

- **Corregido y verificado:** CS-OWNER-007, CS-OWNER-008 (sin inferencia real), CS-OWNER-010, CS-OWNER-011, CS-OWNER-012, CS-OWNER-014.
- **Corregido y verificado en determinista + simulado; pendiente prueba con modelo real:** CS-OWNER-009.
- **No reproducido:** ninguno.
- **Comportamiento deliberado (pendiente decisión OWNER):** CS-OWNER-013.
- **Bloqueado por dependencia externa:** prueba real OpenDesign y confirmación de CS-OWNER-009 con OpenRouter/DeepSeek requieren credenciales/consumo bajo autorización OWNER.

## 6. Riesgos residuales y notas

- **Preexistente:** `packages/provider-registry/src/__tests__/catalog-source-sync.test.ts` tiene 2 fallos ajenos a OpenDesign: slot 19 `radeon-cloud` vs `amd-tokenlab` y fila extra `cherryin`. Los 11 checks restantes incluyendo hashes de versión, overrides y compatibilidad de fuentes OpenDesign pasan.
- **Accesibilidad:** toasts visibles al frente durante diálogo Vault modal, pero el subárbol de notificaciones queda `aria-hidden` por Radix; visualmente cumplen el requisito P2; no se modificó la capa global de diálogos.
- **Formato:** el hook pre-commit oxfmt normalizó `providers.json` en el commit funcional (sin cambios semánticos fuera de OpenDesign).
- **Sin release:** no se creó release pública, no se hizo push/merge, no se tocó CHATSY CLOUD/HOME ni se desarrolló PATCH ENGINE.
