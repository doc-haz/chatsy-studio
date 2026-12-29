# CS-TASTE-000 — TASTE ENGINE: HISTORICAL RECOVERY & IMPLEMENTATION AUDIT

**Agente:** EXTRA (OpenCode) · **Modelo:** DeepSeek V4.1 Flash 1214 · **Fecha:** 2026-12-27  
**Prioridad:** Alta · **Modalidad:** investigación de solo lectura  
**Proyecto:** CHATSY STUDIO  
**Estado:** auditoría read-only completada; ninguna implementación iniciada; sin cambios de código, rama, merge, dependencias ni perfiles

## HEAD verificado y alcance de la investigación

| Referencia | Commit | Estado observado |
|---|---|---|
| Checkout principal (`C:\Azuara\Chatsy Studio`, rama `chatsy-development`) | `b5393e94f113d7643b8a83b161b0a46783b868a8` | HEAD verificado al inicio; contiene modificaciones/untracked preexistentes ajenos a esta auditoría; no se tocó |
| Referencia funcional conocida (`feature/cs-fix-002-vault-security`) | `a82411020d1d5608d83ccc4026d8e5064ef97904` | Verificado; worktree limpio; 0 archivos TASTE |
| Referencia documental conocida (`chatsy-integration`, `qa/cs-qa-001-full-homologation`) | `dee59210f0ed8ed5499eba02fd19933b9e48d239` | Verificado; worktree limpio; solo añade 4 reportes QA sobre `a824...` |
| `mission023-taste-engine` (`C:\Azuara\Chatsy Studio\mission023-worktree`) | `d8ab9904cf397673264f081813c1a92568166c93` | Worktree limpio; implementación TASTE completa + 9 documentos |
| `mission027-functional-portable` | `1f61790fc021a704ca85ade9eae1df2aad13ea5d` | Contiene la recuperación TASTE `e58c245e3f` |
| `mission028-upstream-v2211` (`C:\Azuara\Chatsy Studio-v040`, v0.4.3) | `c79b51ec8051b87b39584375edbe8aa1b615d1d9` | Worktree limpio; contiene TASTE adaptado y evidencia de smoke |

Método: inspección de objetos/ramas/árboles Git, diffs y archivos de solo lectura, más lectura de informes y
JSON de evidencia existentes. **No se ejecutaron pruebas, builds, instalaciones ni la aplicación**; los
resultados de pruebas que se citan son evidencia histórica registrada en los commits/artefactos indicados,
complementada con conteo estático de casos en el código fuente.

---

## 1. Resumen ejecutivo

**TASTE ENGINE existe y fue implementado funcionalmente; no es solo documentación.** El núcleo se
desarrolló en la rama local `mission023-taste-engine` (7 commits sobre contratos compartidos de la ola
`mission019b`, base `d1282b3c77`, tip `d8ab9904cf`), con almacén cifrado, aprendizaje de preferencias,
resolución por ámbitos, compilador de contexto, integración con prompts de Chat y agentes, IPC, panel en
Configuración → Información personal, exportación/importación cifrada y pruebas.

Esa implementación **fue recuperada selectivamente** el 2026-12-23 en el commit `e58c245e3f` (Misión
027G) sobre la línea v0.4.1 → v0.4.2 (`mission027-functional-portable`) y quedó incluida, sin cambios
funcionales posteriores, en la rama v0.4.3 `mission028-upstream-v2211` (`c79b51ec80`, worktree
`C:\Azuara\Chatsy Studio-v040`). En esa rama sí está conectada al flujo conversacional: inyecta
`<user_taste>` en `assembleSystemPrompt` (Chat) y `buildAgentPrompt` (agentes) y tiene UI de
administración.

Sin embargo, el **candidato actual** (`a824...`) y la integración (`dee592...`), ambos versión **0.4.1**,
**no contienen TASTE ENGINE**: 0 archivos de `src/main/features/taste`, 0 banderas `taste.*`, 0 rutas
IPC, 0 panel UI, 0 hooks de prompt y 0 traducciones TASTE. La línea de integración y la línea
`mission027/028` divergieron tras el ancestro común `105c48fb375bc8e83649fc434a808e19eb38d499` (Misión
027E, v0.4.1); `e58c245e3f` y la versión 0.4.3 nunca se incorporaron a `chatsy-integration`.

Además, aun en la rama v0.4.3, TASTE es **memoria estructurada de preferencias, opt-in y de configuración
manual**:

- Las 8 banderas `taste.*` están registradas con valor predeterminado **`false`**; hay que activar
  explícitamente **Motor Taste** y **Aprendizaje de preferencias** en Configuración → Información
  personal → Taste.
- El Credential Vault debe estar desbloqueado; si está bloqueado, TASTE falla cerrado y oculta las
  preferencias.
- El aprendizaje **no captura automáticamente correcciones desde los mensajes de Chat**. Solo existen
  altas/correcciones manuales mediante el panel o la ruta IPC `taste.set_preference` (botón
  **Registrar corrección**). No hay hook en el envío/edición de mensajes de Chat.
- No es memoria episódica libre de conversaciones: es un motor de facetas tipadas (`language`,
  `formatting`, `verbosity`, etc.) con ámbito (`global`, `project`, `assistant`, `agent`, `task`) y valor.

Por tanto, la ausencia de “memoria persistente funcional desde Chat” se explica por dos causas
independientes: **(1)** el candidato 0.4.1/integración no contiene el código TASTE; **(2)** en la rama
v0.4.3 que sí lo contiene, está apagado por defecto y no aprende automáticamente desde Chat.

**Clasificación (sección 4 de la orden): B** — implementado en ramas que nunca se integraron al
candidato/línea de integración actual. En la línea v0.4.3 existe además conectado al prompt pero opt-in y
sin captura automática desde Chat. **Veredicto: `FOUND — IMPLEMENTED BUT DISCONNECTED`**, con
recuperabilidad total del núcleo desde `mission028-upstream-v2211` (no requiere reconstrucción desde cero).

---

## 2. Cronología histórica

| Fecha (2026) | Commit / rama / artefacto | Hecho verificado |
|---|---|---|
| 2026-12-19 | `eb52aebc6d` | Antecedente upstream/CHATSY: perfil personal opt-in (`userProfileContext`) y campos `app.user.*`; no es TASTE |
| 2026-12-20 | Documentos `TASTE_ENGINE_*` / `TASTE_*` (mtime local) | Misión 018 DIESEL: auditoría y diseño (8 documentos de arquitectura, seguridad, esquema, sync, pruebas, roadmap) |
| 2026-12-21 09:45 | `f681675775` (ramas `mission019*`) | Preserva los entregables de Misión 016/018, incluidos 7 documentos `TASTE_*` en Git |
| 2026-12-21 10:13 | `9b1a88eb35` | Consolidación Misión 019 (arquitectura/contratos LOCAL AI), incluye matriz de condiciones TASTE |
| 2026-12-21 11:16 | `4c2f16712b` (rama `mission019b-wave-zero`) | Ola cero de contratos compartidos: `taste.ts`, `universalRegistry.ts`, `networkPolicy.ts`, `vaultPort.ts` y pruebas |
| 2026-12-21 10:56 | `118c32e5d0` | Paquete documental de implementación TASTE (aún “no iniciado” en ese commit) |
| 2026-12-21 12:00 | `92c4b131ad` | Implementación funcional del núcleo TASTE: store, crypto, learning, resolver, compiler, registry, service, pruebas unitarias |
| 2026-12-21 13:22 | `c204d2c665` | IPC, panel de ajustes, claves i18n, integración con `assembleSystemPrompt`/`ProfileSettings`, pruebas de prompt/handler |
| 2026-12-21 13:25 | `50b791bfc6` | Evidencia E2E sintética (`MISSION_023_E2E_EVIDENCE.json`): PASS con datos sintéticos, sin clínica/cloud |
| 2026-12-21 15:11–20:10 | `b483e227ba`, `2085deb06a`, `7dbd67d85b`, `d8ab9904cf` | Remediaciones de auditorías DIESEL 024-E/F/H2/J2: bloqueo fail-closed, cifrado/AAD, export/import, scrypt cerrado, banderas registradas; tip `mission023-taste-engine` |
| 2026-12-23 08:12 | `e58c245e3f` (rama `mission027-functional-portable`) | **Misión 027G: recuperación selectiva de TASTE** desde `d8ab9904cf` sobre base 027E (`105c48fb37`, v0.4.1); adaptaciones a v0.4.2, Vault actual, almacén JSON v2 en `app.userdata/taste`, inyección en Chat/Work, i18n 19 locales, pruebas 48/48 |
| 2026-12-23 08:29–08:35 | `41cb1a3499`, `1f61790fc0` | Informe Mission 027G y corrección de evidencia de fallos preexistentes; artefacto v0.4.2 |
| 2026-12-23 09:46 | `8675235b8b` | Release v0.4.3 con integración selectiva upstream Cherry Studio v2.2.11; TASTE permanece |
| 2026-12-23 10:32 | `c79b51ec80` (rama `mission028-upstream-v2211`) | Informe Mission 028 + evidencia de smoke v0.4.3: panel Taste, preferencia persistida, fail-closed con Vault bloqueado, traslado portable |
| 2026-12-27 11:02 | `a82411020d` (`feature/cs-fix-002-vault-security`) | Candidato funcional de referencia; sin TASTE |
| 2026-12-27 12:28 | `dee59210f0` (`chatsy-integration`) | Sobre `a824...`; solo añade 4 documentos QA; sin TASTE |

**Referencias remotas/tags:** `git branch -r --contains` no devuelve ninguna rama remota para
`d8ab9904cf`, `e58c245e3f` ni `c79b51ec80`; `git tag --contains` no devuelve tags. TASTE es una línea
local, no publicada.

---

## 3. Evidencia verificable de implementación

### 3.1 Evidencia Git verificada en esta auditoría

- `mission023-taste-engine` contiene **32 archivos de código/prueba TASTE** y **9 documentos**:
  24 archivos bajo `src/main/features/taste/**` (13 de código + 11 de pruebas), 3 contratos compartidos
  (`src/shared/data/types/{taste,universalRegistry,networkPolicy}.ts`), prueba de tipos `taste.test.ts`,
  esquema IPC, handler IPC + prueba, panel UI, y 9 `docs/chatsy/TASTE_*`.
- `mission028-upstream-v2211` contiene los mismos **32 archivos de código/prueba TASTE** (24 en
  `src/main/features/taste/**` + 3 compartidos + 1 prueba de tipos compartida + esquema + handler +
  panel + 1 prueba de handler) y 2 capturas de evidencia
  (`settings-taste-enabled.png`, `settings-taste-preference.png`); no contiene los 9 documentos de
  diseño (quedaron en `mission023-taste-engine`; 7 existen además como untracked en el checkout
  principal con blob Git **idéntico** al de la rama).
- `git diff mission027-functional-portable mission028-upstream-v2211 -- <rutas TASTE>` está **vacío**:
  TASTE no cambió entre ambas ramas.
- La rama v0.4.3 está limpia (`worktree C:\Azuara\Chatsy Studio-v040`, HEAD `c79b51ec80`); la rama
  `mission023-taste-engine` está limpia (`worktree C:\Azuara\Chatsy Studio\mission023-worktree`, HEAD
  `d8ab9904cf`).
- Los únicos worktrees con `src/main/features/taste` completo (store/service/runtime/prompt) son
  `mission023-worktree` y `Chatsy Studio-v040`. Los worktrees de `mission019b/c` y `mission024*` solo
  contienen 2 archivos de la ola cero (`vaultPort.ts` + prueba), no el motor.
- `a82411020d` y `dee59210f0`: 0 archivos `src/main/features/taste`, 0 coincidencias de código
  `taste.*` en `src/` (solo menciones en informes/documentación y falsos positivos de palabras como
  “Taste/geschmack” en locales alemanes).

### 3.2 Evidencia histórica de pruebas y funcionamiento

| Evidencia | Ubicación | Resultado registrado |
|---|---|---|
| Evidencia E2E Misión 023 | `mission023-taste-engine:docs/chatsy/MISSION_023_E2E_EVIDENCE.json` | `PASS`, sintético; captura→candidato→confirmación→aplicación en modelo local/remoto→persistencia tras reinicio→revocación→aislamiento de ámbitos; bloqueo de vault, banderas y clínica/cloud desactivados; correcciones E23-01..04, F23-01/02, G23-01/02 |
| Informe Misión 027G | `mission027-functional-portable:docs/chatsy/MISSION_027G_NOVA_PORTABLE_CONSOLIDATION.md` §6 | Recuperación selectiva de TASTE; **48/48 pruebas** (44 de features + 4 de handler; las 11 pruebas de tipos compartidos son adicionales); prueba UI real en portable v0.4.2 aislado: panel, preferencia explícita `formatting=markdown`, corrección `verbosity=concise` → candidata → confirmada, captura de `<user_taste>` en request LM Studio y Ollama, persistencia tras traslado/reinicio, revocación, fail-closed con Vault bloqueado |
| Informe Misión 028 + resumen | `mission028-upstream-v2211:docs/chatsy/MISSION_028_EXTRA_UPSTREAM_V2211.md` y `docs/chatsy/evidence/mission-028/artifact-smoke-summary.json` | v0.4.3: panel “Preferencias de Taste” presente; activación explícita de Motor Taste/Aprendizaje; preferencia `language=es-MX` persistida en `chatsy-data/profile/taste/taste.store.json` (formato `chatsy-taste-store` v2, 1476 bytes, registros sellados, sin texto plano); tras mover la carpeta y reiniciar, Vault bloqueado → mensaje fail-closed y, tras desbloquear, la preferencia y banderas persisten |
| Capturas | `docs/chatsy/evidence/mission-028/settings-taste-enabled.png`, `settings-taste-preference.png` | Existencia verificada en la rama/worktree v040 |
| Pruebas estáticas en fuente | `src/main/features/taste/__tests__` (11 archivos, 44 casos `it`), `src/main/ipc/handlers/__tests__/taste.test.ts` (4), `src/shared/data/types/__tests__/taste.test.ts` (11) | 13 archivos, **59 casos** estáticos (48 del bloque histórico + 11 de contratos de tipos) |

### 3.3 Distinción entre código funcional, prototipos, diseño y documentación

- **Código funcional existente:** motor TASTE, cifrado, almacén, resolución, compilador de contexto,
  learning manual, registry recorder, runtime/feature flags, IPC, UI, integración de prompts Chat/agentes,
  pruebas y traducciones (en `mission028-upstream-v2211` y `mission023-taste-engine`).
- **Documentación de diseño (no ejecutada por sí misma):** 9 documentos `TASTE_*`; proponen esquema
  SQLite `taste.sqlite`, ledger/sync Drive/OneDrive, clínica P2, rendimiento y gobierno; **no** son
  evidencia de que esas piezas estén implementadas.
- **Prototipo/implementación parcial respecto al diseño:** la implementación real usa un **único archivo
  JSON cifrado** `taste.store.json` (formato v2) en lugar de la base SQLite/ledger del diseño; sync
  Drive/OneDrive, clínica P2, observaciones de rendimiento y autoactivación no están implementados
  (banderas forzadas a `false`); no hay captura automática de correcciones desde Chat.
- **Ruido de búsqueda descartado:** los archivos `.commandcode/taste/taste*.md` del checkout principal
  son notas de preferencias de un agente/herramienta externa (Command Code), no código ni memoria de
  CHATSY STUDIO; no forman parte del build.

---

## 4. Commits y archivos relevantes

### 4.1 Commits

| Commit | Fecha | Rama | Papel |
|---|---|---|---|
| `4c2f16712b` | 2026-12-21 | `mission019b-wave-zero` | Contratos compartidos: `taste.ts`, `universalRegistry.ts`, `networkPolicy.ts`, `VaultPort` |
| `92c4b131ad` | 2026-12-21 | `mission023-taste-engine` | Núcleo funcional TASTE (store, crypto, learning, resolver, compiler, registry, service) |
| `c204d2c665` | 2026-12-21 | `mission023-taste-engine` | IPC, panel de ajustes, integración en `assembleSystemPrompt`, `ProfileSettings`, i18n |
| `50b791bfc6` | 2026-12-21 | `mission023-taste-engine` | Evidencia E2E sintética |
| `b483e227ba` | 2026-12-21 | `mission023-taste-engine` | Remediación DIESEL 024-E (E23-01..04: fail-closed, AAD/TSK, export/import, flags) |
| `2085deb06a` | 2026-12-21 | `mission023-taste-engine` | Remediación DIESEL 024-F (F23-01/02: transferencia scrypt entre vaults, flags canónicas) |
| `7dbd67d85b` | 2026-12-21 | `mission023-taste-engine` | Remediación DIESEL 024-H2 (G23-01/02: scrypt cerrado, generador de banderas) |
| `d8ab9904cf` | 2026-12-21 | `mission023-taste-engine` | Cierre G23-01 residual; **tip TASTE original** |
| `e58c245e3f` | 2026-12-23 | `mission027-functional-portable` | **Recuperación Misión 027G** de TASTE + adaptaciones v0.4.x; incluye cambios NO relacionados (OpenDesign, CHATSY Work, cleanup, versión 0.4.2) |
| `41cb1a3499`, `1f61790fc0` | 2026-12-23 | `mission027-functional-portable` | Informe 027G y corrección de evidencia |
| `8675235b8b`, `c79b51ec80` | 2026-12-23 | `mission028-upstream-v2211` | v0.4.3 (upstream v2.2.11) e informe 028 con smoke TASTE |
| `a82411020d`, `dee59210f0` | 2026-12-27 | `feature/cs-fix-002-vault-security`, `chatsy-integration` | Referencias actuales; **sin TASTE** |

### 4.2 Archivos y componentes (ubicación en `mission028-upstream-v2211` / worktree v040)

| Grupo | Rutas relevantes |
|---|---|
| Núcleo | `src/main/features/taste/{index,tasteRuntime,tasteService,vaultKeyProvider,vaultPort,credentialVaultPort}.ts`; `store/tasteStore.ts`; `crypto/tasteCrypto.ts`; `learning/tasteLearningEngine.ts`; `resolution/tasteResolver.ts`; `context/tasteContextCompiler.ts`; `conversation/tastePromptContext.ts`; `registry/tasteRegistryRecorder.ts` |
| Contratos compartidos | `src/shared/data/types/taste.ts`, `universalRegistry.ts`, `networkPolicy.ts`; `src/shared/ipc/schemas/taste.ts` |
| IPC | `src/main/ipc/handlers/taste.ts`; registro en `src/main/ipc/handlers/ipcHandlers.ts` y `src/shared/ipc/schemas/ipcSchemas.ts` |
| UI | `src/renderer/components/TastePreferencesPanel.tsx`; inclusión en `src/renderer/pages/settings/ProfileSettings.tsx`; 26 claves `settings.taste.*` en 19 locales (`src/renderer/i18n/locales/*.json`) |
| Prompts | `src/main/ai/runtime/aiSdk/params/assembleSystemPrompt.ts`; `src/main/ai/agents/prompt/buildAgentPrompt.ts`; `src/main/ai/utils/userProfileContext.ts`; pruebas de los tres |
| Banderas | 8 claves `taste.*` en `scripts/data-classify/data/target-key-definitions.json` y `src/shared/data/preference/preferenceSchemas.ts` (todas `false`) |
| Pruebas | 11 archivos en `src/main/features/taste/__tests__/`; `src/main/ipc/handlers/__tests__/taste.test.ts`; `src/shared/data/types/__tests__/taste.test.ts`; pruebas de prompts/perfil |
| Documentación | 9 `docs/chatsy/TASTE_*.md` en `mission023-taste-engine`; informes 027G/028 y evidencias en `mission028-upstream-v2211` |

---

## 5. Comparación con el candidato actual y equivalentes upstream

### 5.1 Candidato actual (`a82411020d`) e integración (`dee59210f0`)

- **Versión:** ambos `package.json` = `0.4.1`; la rama v0.4.3 (`c79b51ec80`) = `0.4.3`.
- **Código TASTE:** ausente por completo en `a824...` y `dee592...` (0 archivos en
  `src/main/features/taste`, 0 contratos `taste.ts`/`universalRegistry.ts`/`networkPolicy.ts`, 0 IPC,
  0 panel UI, 0 banderas `taste.*`, 0 locales TASTE).
- **Integración de prompts:** `assembleSystemPrompt` y `buildAgentPrompt` del candidato no llaman a
  `buildTasteContextBlock`; solo usan `buildUserProfileContext()` sin supresión de duplicados.
- **Relación de ramas:** `105c48fb37` (027E, v0.4.1) es ancestro común de `chatsy-integration`
  (`dee592...`) y de `mission028-upstream-v2211` (`c79b51...`). La línea de integración incorporó
  CS-DEV/CS-FIX-001/002; la línea 027/028 incorporó `e58c245e3f` (TASTE + otros cambios 027G) y upstream
  v2.2.11. Nunca hubo merge entre ambas. `dee592` es `a824` + 4 documentos QA; no aporta código funcional.
- **Consecuencia:** un binario construido desde el candidato 0.4.1/integración no muestra panel Taste ni
  inyecta preferencias TASTE en Chat. Si el OWNER LIVE TRIAL usó ese candidato, la ausencia de memoria es
  esperada; si usó el portable 0.4.3 que contiene la rama 028, el panel existe pero requiere activación
  explícita y configuración manual, y no aprende automáticamente desde Chat.

### 5.2 Componentes equivalentes existentes en Cherry Studio upstream / CHATSY actual

| Componente | Ubicación/estado en candidato/upstream | Relación con TASTE |
|---|---|---|
| Perfil personal opt-in | `src/main/ai/utils/userProfileContext.ts` (introducido en `eb52aebc6d`, 2026-12-19), preferencias `app.user.*`, activado por `app.user.profile_context_enabled`; panel `PersonalProfileFields` | Memoria estática/manual de perfil, no aprendizaje estructurado; TASTE lo reutiliza y suprime campos de preferencia duplicados cuando inyecta `<user_taste>` |
| Memoria de agentes / Work | `SOUL.md`, `USER.md`, `memory/FACT.md`, `memory/JOURNAL.jsonl`, MCP `agent-memory` (`agentDataDirectory.ts`, `promptContext.ts`, `buildAgentPrompt.ts`) | Existe para agentes/Work, no para Chat; archivos/prompt de agente, sin facetas/ámbitos/learning TASTE |
| Contexto persistente de conversación | `PersistentChatContextProvider` / compactación y contexto por conversación | Gestión de contexto/ventana conversacional, no memoria de preferencias a largo plazo |
| Base de conocimiento | `KnowledgeService` / RAG documental | Conocimiento documental, no preferencias personales |
| Preferencias de aplicación | `PreferenceService` / `preferenceSchemas.ts` | Ajustes persistidos; no motor de aprendizaje/resolución por ámbito |
| TASTE upstream Cherry Studio | No se encontró TASTE ENGINE en upstream; es diseño/implementación CHATSY local | No duplicar con una reconstrucción: recuperar la rama CHATSY existente |

---

## 6. Componentes recuperables

**Recuperables íntegramente desde `mission028-upstream-v2211` @ `c79b51ec80` (recomendado) o desde
`mission023-taste-engine` @ `d8ab9904cf` (canónico original):**

1. **Núcleo TASTE (13 módulos):** `TasteStore` cifrado JSON v2 (`taste.store.json`), `tasteCrypto`
   (HKDF-SHA256, AES-256-GCM, scrypt de transferencia con perfil cerrado `scrypt-v1`), `TasteLearningEngine`,
   `tasteResolver`, `tasteContextCompiler`, `tastePromptContext`, `TasteRegistryRecorder`, `TasteService`,
   `tasteRuntime` + flags, `vaultPort`/`vaultKeyProvider`/`credentialVaultPort`.
2. **Contratos y esquemas:** `taste.ts`, `universalRegistry.ts`, `networkPolicy.ts`, esquema IPC
   `taste.ts` y sus pruebas.
3. **IPC:** `handlers/taste.ts` con 11 rutas (`taste.status`, `list_preferences`, `list_candidates`,
   `list_history`, `list_conflicts`, `list_receipts`, `set_preference`, `confirm_candidate`,
   `revoke_preference`, `resolve_conflict`, `export`, `import`) y registro en `ipcHandlers`/`ipcSchemas`.
4. **UI:** `TastePreferencesPanel.tsx` con activación de banderas, alta/corrección manual, confirmación,
   revocación, export/import por portapapeles con contraseña de transferencia; integrado en
   `ProfileSettings.tsx` (Configuración → Información personal), 26 claves i18n en 19 locales.
5. **Integración con Chat y agentes:** hooks en `assembleSystemPrompt.ts` (Chat, `assistantId`) y
   `buildAgentPrompt.ts` (agentes, `agentId` + `tasteContext` opcional), supresión de preferencias
   duplicadas en `userProfileContext.ts`, con pruebas asociadas.
6. **Banderas:** 8 claves `taste.*` en `target-key-definitions.json` + `preferenceSchemas.ts`
   (predeterminado `false`); `tasteRuntime` fuerza clínica/autoactivación/sync a `false`.
7. **Pruebas:** 11 archivos/44 casos de features + 4 de handler + 11 de tipos compartidos (59 casos
   estáticos); evidencia histórica 48/48 (027G) y smoke v0.4.3 (028).
8. **Documentación:** 7 documentos `TASTE_*` untracked en checkout principal (idénticos a
   `mission023-taste-engine`) + 2 documentos adicionales solo en la rama (`TASTE_ENGINE_CONDITIONS_MATRIX.md`,
   `TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md`); informes 027G/028 y capturas en la rama 028.

**Adaptaciones ya presentes en `mission028-upstream-v2211` (usar esta fuente, no la 023 cruda):**
almacén JSON v2 en `application.getPath('app.userdata')/taste/taste.store.json` (portable:
`chatsy-data/profile/taste/`), puerto de Vault adaptado a estados actuales, hash SHA-256 real en
historial, historial de revocación único, scrypt cerrado para transferencia, inyección única de
`<user_taste>` en Chat/agentes y supresión de perfil duplicado, 19 locales con paridad.

**Compatibilidad con la arquitectura portable/candidato actual:**
- `application.getPath('app.userdata')` existe en el candidato y resuelve a `chatsy-data/profile` en
  portable; el almacén queda dentro de la carpeta portable.
- El contrato `VaultPort` usa `getStatus()`, `isUnlocked()`, `getDekOrThrow()` y `onChange()` de
  `credentialVault`; CS-FIX-002 (v2, Recovery Key, auto-lock) conserva esas APIs y no colisiona con
  TASTE; el fail-closed al bloquear sigue siendo válido.
- No hay dependencias nuevas: usa Node `crypto`/`fs`/`path`, `zod`, React/i18next/UI ya existentes.
- Las versiones objetivo de los archivos de integración (`ProfileSettings.tsx`, `ipcHandlers.ts`,
  `ipcSchemas.ts`, prompts) están sin cambios entre `105c48fb37` y `a824...`; el port selectivo es
  directo y verificable.

---

## 7. Componentes faltantes o no implementados

### En el candidato actual / integración (`a824...`, `dee592...`)

- Todo el subsistema TASTE: núcleo, contratos, esquema IPC, handler, panel UI, banderas, hooks de prompt,
  supresión de perfil duplicado, traducciones y pruebas.
- `universalRegistry.ts` / `networkPolicy.ts` tampoco existen en el candidato (forman parte de los
  contratos compartidos necesarios para `taste.ts`).

### En la rama recuperada `mission028-upstream-v2211` frente al diseño/expectativa de producto

- **Captura automática de aprendizaje desde Chat/agentes:** no existe; `TasteLearningEngine` solo recibe
  entradas manuales desde el panel/IPC (`taste.set_preference`, `source: owner_explicit|owner_correction`).
  No hay hook en envío/edición/regeneración de mensajes que detecte correcciones del propietario.
- **Memoria conversacional libre/episódica:** no existe; TASTE almacena facetas estructuradas con ámbito y
  valor, no conversaciones ni hechos libres. La memoria de agentes (`USER.md`/`FACT.md`/MCP memory) es un
  mecanismo separado que no aplica al Chat normal.
- **Autoactivación:** `taste.autoactivate.enabled` está registrado pero forzado a `false` en runtime.
- **Ámbitos project/task en producción:** el resolver/UI soportan `project`/`task`, pero no se encontró
  llamador de producción que pase `projectId`/`taskId`; Chat aporta `assistantId` y agentes `agentId`
  automáticamente.
- **Sincronización Drive/OneDrive:** no implementada (sin adaptadores, OAuth, outbox ni SyncEngine); flags
  forzadas a `false`.
- **Clínica P2 / Knowledge Candidates:** no implementada; flag forzada a `false`.
- **Rendimiento/métricas:** no implementadas; `taste.performance.enabled` registrada pero sin consumidor;
  `TasteRegistryRecorder` escribe `registry.jsonl` y no se encontró llamador de producción de
  `recordAttempt` fuera del servicio/pruebas.
- **UI de administración avanzada:** el panel es mínimo; no hay vista de historial, conflictos, recibos de
  proveedor ni gestión de evidencias; export/import usa portapapeles con contraseña de transferencia.
- **Almacén SQLite/ledger/snapshots/cuarentena del diseño 018:** no implementado; se usa JSON v2 con
  respaldo `.bak` y temp+rename (sin `fsync` explícito como el Vault), sin migraciones propias ni ledger
  SQLite; sin carpeta `snapshots/`/`recovery/`.
- **Prompts/entrega en todos los runtimes:** Chat AI SDK y buildAgentPrompt tienen hook; Pi Durable usa
  `buildAgentPrompt` (cubierto), pero no se encontró consumidor explícito de `tasteContext` project/task
  ni integración en otros runtimes fuera de esos caminos.

---

## 8. Propuesta mínima de recuperación e integración

> Propuesta para autorización posterior de COMMAND; **no ejecutada** en esta misión de solo lectura.

**Fuente recomendada:** `mission028-upstream-v2211` @ `c79b51ec80` (TASTE ya adaptado y sin cambios
respecto a `mission027-functional-portable`; evita reintroducir divergencias 023→027G).  
**No hacer cherry-pick completo de `e58c245e3f`:** mezcla TASTE con OpenDesign, renombre CHATSY Work,
hotfix de cleanup de sesiones, versión 0.4.2 y 110 archivos; se debe portar selectivamente solo TASTE y
sus hooks.

Pasos mínimos propuestos (en una misión de implementación separada y autorizada):

1. Crear worktree/rama desde la baseline de integración vigente (no tocar `chatsy-integration`,
   `mission023`, `mission028` ni el portable diario).
2. Incorporar los **32 archivos TASTE** desde `c79b51ec80`:
   - `src/main/features/taste/**` (24 archivos, incluidos 11 tests);
   - `src/shared/data/types/{taste,universalRegistry,networkPolicy}.ts` y
     `src/shared/data/types/__tests__/taste.test.ts`;
   - `src/shared/ipc/schemas/taste.ts`, `src/main/ipc/handlers/taste.ts` y su test;
   - `src/renderer/components/TastePreferencesPanel.tsx`.
3. Portar los hooks de integración (hunks TASTE, sin cambios ajenos):
   - `ipcHandlers.ts` / `ipcSchemas.ts` (registro de `tasteHandlers`/`tasteRequestSchemas`);
   - `ProfileSettings.tsx` (`<TastePreferencesPanel />`);
   - `assembleSystemPrompt.ts`, `buildAgentPrompt.ts`, `userProfileContext.ts` + sus 3 tests;
   - añadir solo el bloque de 8 claves `taste.*` a `target-key-definitions.json` y regenerar
     `preferenceSchemas.ts` con el generador canónico (`pnpm data:generate`), sin copiar el reordenamiento
     de sidebar de 027G.
4. Añadir las 26 claves `settings.taste.*` a los 19 catálogos de locales, con es-MX/en-US correctos y
   `pnpm i18n:sync`/verificación; conservar las claves de CS-FIX-002 y del candidato.
5. Verificar compatibilidad Vault v2/CS-FIX-002: pruebas TASTE existentes + caso bloqueo/auto-lock/
   recuperación (TASTE debe fallar cerrado y no descifrar con Vault bloqueado; `onChange` sigue
   funcionando); no tocar `credentialVault*` salvo adaptación mínima si hiciera falta.
6. Definir explícitamente la expectativa de producto antes de cerrar:
   - **Recuperación del motor actual:** preferencias estructuradas manuales + inyección en Chat/agentes;
     decidir si las banderas siguen `false` por defecto (contrato 018/023) o si OWNER autoriza otro valor/UX
     de activación.
   - **“Memoria persistente desde Chat” automática:** si se exige captura automática de correcciones o
     memoria libre de conversación, eso **no existe** en la rama recuperada y requiere una nueva misión de
     diseño/implementación (no es recuperación histórica).
7. Validar con pruebas focalizadas, typecheck/build oficial y smoke Electron real sintético (Chat y
   agente, `<user_taste>` capturado, persistencia tras reinicio/traslado portable, Vault bloqueado/
   desbloqueado); actualizar documentación y reporte de entrega.
8. Opcional: recuperar los 9 documentos `TASTE_*` y los informes 027G/028 para trazabilidad, sin
   presentarlos como código ejecutado.

**Riesgos/controles:** no usar `taste.store.json` de perfiles reales; no ejecutar sobre bases del
propietario; mantener Vault como frontera de claves; conservar banderas clínica/sync/autoactivación
apagadas; respetar portabilidad `chatsy-data/profile/taste/` y no introducir dependencias.

---

## 9. Estimación de complejidad

| Trabajo | Complejidad | Base |
|---|---|---|
| Localizar y verificar implementación histórica | **Baja** | Completado en esta auditoría; ramas/commits/worktrees verificados |
| Recuperar selectivamente TASTE existente (32 archivos + hooks de integración + flags + 19 locales) sobre candidato actual | **Media (M)** — aprox. 1–2 días de agente/desarrollador, sin diseño nuevo | Código y pruebas ya existen; los archivos de integración están sin cambios entre `105c48fb37` y `a824`; principales tareas: adaptación de imports/alias, generación de `preferenceSchemas`, i18n y validación Vault v2 |
| Pruebas/regresión + build + smoke Electron real | **Media-baja** | Suites TASTE recuperables (48+11 casos), smoke histórico v0.4.3 reproducible; requiere entorno aislado |
| Recuperación de documentación 018/023/027G/028 | **Baja** | Archivos/ramas existen; copiar/enlazar sin modificar código |
| Captura automática de aprendizaje desde Chat / memoria conversacional libre | **Alta (nueva funcionalidad)** | No existe en la rama; requiere diseño de señales, privacidad, hooks de mensajes, pruebas y decisión de producto; no debe confundirse con recuperación |
| Sync Drive/OneDrive, clínica P2, métricas de rendimiento | **Alta / diferida** | Diseñadas en documentos, no implementadas; flags forzadas a `false` |

La recuperación del **motor TASTE existente** es de complejidad **media** y no requiere reimplementarlo.
La expectativa de memoria automática “desde Chat” es un trabajo nuevo de complejidad alta si OWNER la
exige.

---

## 10. Veredicto final

**Clasificación:** **B — fue implementado en una rama que nunca se integró** al candidato/línea de
integración actual (`a824...`/`dee592...`). En la línea paralela `mission028-upstream-v2211` (v0.4.3)
existe, está conectado a los prompts de Chat/agentes y fue probado funcionalmente, pero es **opt-in por
banderas (`false` por defecto)**, depende de Vault desbloqueado y **no captura automáticamente**
correcciones desde Chat. No es C en el candidato (ausente por completo), no es E (hay código funcional,
UI, pruebas y evidencia de ejecución), y no es NOT FOUND. También se localizó en otro componente/worktree
local del ecosistema CHATSY (`C:\Azuara\Chatsy Studio-v040`), sin rama remota ni tag publicado.

**Veredicto:** **`FOUND — IMPLEMENTED BUT DISCONNECTED`**  
**Recuperabilidad:** núcleo TASTE **totalmente recuperable** desde `mission028-upstream-v2211` @
`c79b51ec80` (misma implementación que `mission023-taste-engine` @ `d8ab9904cf` con adaptaciones v0.4.x);
no requiere desarrollo nuevo para restaurar el motor existente. La memoria automática desde Chat y las
capacidades de sincronización/clínica/rendimiento **no existen** y requerirían autorización y diseño
nuevos.

No se modificó código funcional, ramas, checkouts protegidos, perfiles, bases de datos, dependencias ni
CHATSY CLOUD. **STANDBY.**
