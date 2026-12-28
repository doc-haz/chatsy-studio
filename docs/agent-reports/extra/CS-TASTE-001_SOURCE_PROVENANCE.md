# CS-TASTE-001 — PROCEDENCIA DE FUENTES

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-28  
**Worktree:** `C:\Azuara\Chatsy Studio-TASTE-001` · **Rama:** `feature/cs-taste-001-historical-recovery`  
**Baseline de integración:** `dee59210f0ed8ed5499eba02fd19933b9e48d239`  
**Commit de implementación CS-TASTE-001:** `6006dd9a7cfa9b54a98d7e087fdb273d6770aaa6`

## 1. Referencias verificadas

| Rol | Referencia Git / worktree | Commit verificado | Uso en CS-TASTE-001 |
|---|---|---|---|
| Baseline documental de integración | `chatsy-integration` / `C:\Azuara\Chatsy Studio-INTEGRATION` | `dee59210f0ed8ed5499eba02fd19933b9e48d239` | Base exacta del worktree nuevo (`git worktree add -b ... dee59210f0`) |
| Baseline funcional | `feature/cs-fix-002-vault-security` | `a82411020d1d5608d83ccc4026d8e5064ef97904` | Padre funcional de `dee59210f0`; Vault CS-FIX-002 preservado |
| Fuente principal TASTE | `mission028-upstream-v2211` / `C:\Azuara\Chatsy Studio-v040` (solo lectura) | `c79b51ec8051b87b39584375edbe8aa1b615d1d9` | **32 archivos TASTE** + hunks de hooks/UI/flags/i18n recuperados selectivamente |
| Fuente secundaria/canónica TASTE | `mission023-taste-engine` / `C:\Azuara\Chatsy Studio\mission023-worktree` (solo lectura) | `d8ab9904cf397673264f081813c1a92568166c93` | **9 documentos históricos** `docs/chatsy/TASTE_*` de trazabilidad |
| Línea intermedia (no usada como checkout) | `mission027-functional-portable` | `1f61790fc021a704ca85ade9eae1df2aad13ea5d` (contiene `e58c245e3f`) | Se verificó que TASTE no cambió entre 027G y 028 (`git diff` vacío en rutas TASTE); **no se hizo cherry-pick de `e58c245e3f`** |
| Ancestro común | — | `105c48fb375bc8e83649fc434a808e19eb38d499` | Punto de divergencia entre `chatsy-integration` y `mission027/028` |
| Checkout principal | `C:\Azuara\Chatsy Studio` (`chatsy-development`, con cambios/untracked preexistentes) | `b5393e94f113d7643b8a83b161b0a46783b868a8` | Solo lectura; no modificado por CS-TASTE-001 |

### Commits históricos relevantes de TASTE

| Commit | Rama | Papel |
|---|---|---|
| `4c2f16712b` | `mission019b-wave-zero` | Contratos compartidos `taste.ts`, `universalRegistry.ts`, `networkPolicy.ts`, `VaultPort` |
| `92c4b131ad` | `mission023-taste-engine` | Núcleo funcional TASTE (store, crypto, learning, resolver, compiler, registry, service) |
| `c204d2c665` | `mission023-taste-engine` | IPC, panel UI, i18n e integración con prompt/ProfileSettings |
| `50b791bfc6` | `mission023-taste-engine` | Evidencia E2E sintética Misión 023 |
| `b483e227ba`, `2085deb06a`, `7dbd67d85b`, `d8ab9904cf` | `mission023-taste-engine` | Remediaciones DIESEL 024-E/F/H2/J2 y tip canónico TASTE |
| `e58c245e3f` | `mission027-functional-portable` | Recuperación selectiva 027G sobre v0.4.1→v0.4.2 (incluye TASTE + cambios ajenos como OpenDesign/CHATSY Work/versión) |
| `c79b51ec80` | `mission028-upstream-v2211` | v0.4.3 con TASTE adaptado sin cambios posteriores; fuente principal usada |
| `a82411020d`, `dee59210f0` | `feature/cs-fix-002-vault-security`, `chatsy-integration` | Candidato actual sin TASTE; baseline de esta misión |

## 2. Procedencia de los 32 archivos TASTE (byte-idénticos a `c79b51ec80`)

Verificación: para cada ruta se comparó `git hash-object` del archivo en el worktree contra `git rev-parse mission028-upstream-v2211:<ruta>` ⇒ **32/32 coincidencias exactas, 0 diferencias**. Todos provienen de `mission028-upstream-v2211` @ `c79b51ec80` (que hereda sin cambios el TASTE de `e58c245e3f` y de `d8ab9904cf` con adaptaciones v0.4.x).

### Núcleo — 24 archivos en `src/main/features/taste/**`

```
src/main/features/taste/index.ts
src/main/features/taste/tasteRuntime.ts
src/main/features/taste/tasteService.ts
src/main/features/taste/vaultPort.ts
src/main/features/taste/vaultKeyProvider.ts
src/main/features/taste/credentialVaultPort.ts
src/main/features/taste/store/tasteStore.ts
src/main/features/taste/crypto/tasteCrypto.ts
src/main/features/taste/learning/tasteLearningEngine.ts
src/main/features/taste/resolution/tasteResolver.ts
src/main/features/taste/context/tasteContextCompiler.ts
src/main/features/taste/conversation/tastePromptContext.ts
src/main/features/taste/registry/tasteRegistryRecorder.ts
src/main/features/taste/__tests__/tasteContextCompiler.test.ts
src/main/features/taste/__tests__/tasteE2E.test.ts
src/main/features/taste/__tests__/tasteLearningEngine.test.ts
src/main/features/taste/__tests__/tastePromptContext.test.ts
src/main/features/taste/__tests__/tasteRegistryRecorder.test.ts
src/main/features/taste/__tests__/tasteResolver.test.ts
src/main/features/taste/__tests__/tasteRuntime.registration.test.ts
src/main/features/taste/__tests__/tasteRuntime.test.ts
src/main/features/taste/__tests__/tasteStore.test.ts
src/main/features/taste/__tests__/vaultKeyProvider.test.ts
src/main/features/taste/__tests__/vaultPort.test.ts
```

### Contratos compartidos — 4 archivos

```
src/shared/data/types/taste.ts
src/shared/data/types/universalRegistry.ts
src/shared/data/types/networkPolicy.ts
src/shared/data/types/__tests__/taste.test.ts
```

### IPC — 3 archivos

```
src/shared/ipc/schemas/taste.ts
src/main/ipc/handlers/taste.ts
src/main/ipc/handlers/__tests__/taste.test.ts
```

### UI — 1 archivo

```
src/renderer/components/TastePreferencesPanel.tsx
```

## 3. Procedencia de hooks e integración (adaptación selectiva)

Los hunks TASTE de estos archivos existen en `e58c245e3f` y se heredan sin cambios en `c79b51ec80`; se portaron sobre el contenido del baseline `dee59210f0`, sin arrastrar cambios ajenos de la línea 027/028.

| Archivo destino | Origen del hunk | Diferencia deliberada respecto a `c79b51ec80` |
|---|---|---|
| `src/main/ai/runtime/aiSdk/params/assembleSystemPrompt.ts` | `c79b51ec80` | Ninguna; la base v0.4.1 del candidato coincide con la base del hunk |
| `src/main/ai/runtime/aiSdk/params/__tests__/assembleSystemPrompt.test.ts` | `c79b51ec80` | Ninguna |
| `src/main/ai/agents/prompt/buildAgentPrompt.ts` | `c79b51ec80` | Se conservan los literales **CHATSY Assistant** del candidato; **no** se aplica el renombre `CHATSY Work` que `e58c245e3f` introdujo en la línea 027/028 |
| `src/main/ai/agents/prompt/buildAgentPrompt.test.ts` | `c79b51ec80` | El agente sintético de la prueba se llama `CHATSY Assistant` en vez de `CHATSY Work` para no introducir el renombre ajeno |
| `src/main/ai/utils/userProfileContext.ts` | `c79b51ec80` | Ninguna |
| `src/main/ai/utils/__tests__/userProfileContext.test.ts` | `c79b51ec80` | Ninguna |
| `src/renderer/pages/settings/ProfileSettings.tsx` | `c79b51ec80` | Ninguna (import + `<div id="setting-profile-taste">`) |
| `src/main/ipc/handlers/ipcHandlers.ts` | `c79b51ec80` | Ninguna (import + spread de `tasteHandlers`) |
| `src/shared/ipc/schemas/ipcSchemas.ts` | `c79b51ec80` | Ninguna (import + spread de `tasteRequestSchemas`) |
| `scripts/data-classify/data/target-key-definitions.json` | `c79b51ec80` | Solo se añaden las 8 definiciones `taste.*`; **no** se copia el reordenamiento de `ui.sidebar_shortcut` (`assistants`/`agents`) de 027G |
| `src/shared/data/preference/preferenceSchemas.ts` | Generado canónicamente desde el `target-key-definitions.json` resultante | No se copia el archivo de `c79b51ec80`; se ejecutó `corepack pnpm data:generate` y se revirtió el cambio de timestamp de `bootConfigSchemas.ts` (sin cambios funcionales) |
| `src/renderer/i18n/locales/*.json` (19) | `c79b51ec80` | Solo se extraen las 26 claves `settings.taste.*` por locale; se excluyen las demás altas/cambios de 027/028 (OpenDesign, terminal, CHATSY Work, etc.) y se conservan las claves CS-FIX-002/candidato |

### Claves de banderas añadidas (predeterminado `false`)

`taste.engine.enabled`, `taste.learning.enabled`, `taste.registry.enabled`, `taste.performance.enabled`, `taste.clinical.enabled`, `taste.autoactivate.enabled`, `taste.sync.drive.enabled`, `taste.sync.onedrive.enabled`.

`preferenceSchemas.ts` quedó con **406** ítems (398 previos + 8) y `tasteRuntime` fuerza `clinical`, `autoactivate`, `syncDrive` y `syncOneDrive` a `false`.

### Claves i18n recuperadas (26 por locale en 19 locales)

`settings.taste.activation`, `addCorrection`, `candidates`, `confirm`, `description`, `disabled`, `empty`, `engine`, `error`, `export`, `exported`, `facet`, `import`, `imported`, `learning`, `locked`, `preferences`, `registry`, `revoke`, `save`, `saved`, `scope`, `scopeId`, `title`, `transferPassword`, `value` (bajo el prefijo `settings.taste.`). Locales: `cs-cz`, `de-de`, `el-gr`, `en-us`, `es-es`, `es-mx`, `fr-fr`, `it-it`, `ja-jp`, `ko-kr`, `pl-pl`, `pt-pt`, `ro-ro`, `ru-ru`, `th-th`, `tr-tr`, `vi-vn`, `zh-cn`, `zh-tw`.

## 4. Procedencia de los 9 documentos históricos (byte-idénticos a `d8ab9904cf`)

Comparación `git hash-object` contra `mission023-taste-engine:<ruta>` ⇒ **9/9 coincidencias exactas, 0 diferencias**.

```
docs/chatsy/TASTE_DATABASE_SCHEMA.md
docs/chatsy/TASTE_ENGINE_ACCEPTANCE_TESTS.md
docs/chatsy/TASTE_ENGINE_ARCHITECTURE.md
docs/chatsy/TASTE_ENGINE_AUDIT.md
docs/chatsy/TASTE_ENGINE_CONDITIONS_MATRIX.md
docs/chatsy/TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md
docs/chatsy/TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md
docs/chatsy/TASTE_ENGINE_SECURITY.md
docs/chatsy/TASTE_SYNC_PROTOCOL.md
```

No se modificaron; documentan el diseño histórico (incluidas piezas no implementadas como SQLite/ledger, sync, clínica, rendimiento y captura automática).

## 5. Cambios de `e58c245e3f` / `c79b51ec80` NO importados

- OpenDesign: proveedor, modelos, iconos, catálogo, seeder, preset.
- Renombre CHATSY Work y literales asociados en agentes/skills/chat/UI.
- Hotfix de limpieza de sesiones/terminal/workbench (`TerminalPane`, `AgentWorkbench*`, `cacheSchemas`, etc.).
- Upstream Cherry Studio v2.2.11 y cambios de `provider-registry`.
- Versión `0.4.2`/`0.4.3`, `electron-builder.yml`, `release-history.json`, `IDENTITY.md`, `scripts/chatsy/check-providers.mjs` y cambios de `package.json`.
- Cualquier cambio de `credentialVault*`, `vaultCore*` o UI/schema del Vault CS-FIX-002.
- Cualquier funcionalidad CS-TASTE-002 (captura automática desde Chat, memoria libre conversacional, autoactivación).

## 6. Evidencia histórica vs. evidencia nueva

| Evidencia | Ubicación | Tratamiento en CS-TASTE-001 |
|---|---|---|
| Evidencia E2E Misión 023 (`MISSION_023_E2E_EVIDENCE.json`) | `mission023-taste-engine` | Referencia histórica de diseño/pruebas; **no** se presenta como ejecución nueva |
| Informe Misión 027G (`MISSION_027G_NOVA_PORTABLE_CONSOLIDATION.md`) | `mission027-functional-portable` | Referencia histórica de la recuperación 027G y sus 48 pruebas; no reutilizada como evidencia de esta misión |
| Informe Misión 028 y `artifact-smoke-summary.json` + capturas | `mission028-upstream-v2211` / `C:\Azuara\Chatsy Studio-v040\docs\chatsy\evidence\mission-028\` | Referencia histórica de v0.4.3 y su smoke; no se copian capturas ni se alegan como ejecución de CS-TASTE-001 |
| Nueva ejecución CS-TASTE-001 | `C:\Azuara\Chatsy Studio-TASTE-001\.context\verification\cs-taste-001\` | Logs, `taste-e2e-report.json`, 12 capturas nuevas, JSON de Vitest, script de smoke, `final-state.txt`; **sí** corresponde a esta misión |

## 7. Integridad de la recuperación

- 32/32 archivos TASTE idénticos al blob de `c79b51ec80`; 9/9 documentos idénticos al blob de `d8ab9904cf`.
- 71 archivos en el commit de implementación `6006dd9a7c...`: 32 TASTE + 9 documentos + 30 archivos de integración/generados (incluye 19 locales con solo 26 líneas añadidas cada uno y `preferenceSchemas.ts` regenerado).
- Sin cambios en `package.json`, `pnpm-lock.yaml`, `credentialVault*`, `vaultCore*`, `electron-builder.yml` ni versión del producto.
- `preferenceSchemas.ts` regenerado por el generador canónico (`scripts/data-classify/scripts/generate-all.js`), no editado a mano.
- Hashes de evidencia y reportes en `CS-TASTE-001_SHA256SUMS.txt`.
