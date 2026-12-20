# CHATSY STUDIO v0.2.1 (candidato) — Integración HOTFIX-001 y consolidación (NOVA)

- **Misión:** 009 — Independent Audit & GOAT Hotfix Integration.
- **Fecha:** 2026-12-20.
- **Rama:** `chatsy-development`.
- **Commit base:** `d357f507db4d2f8520e849d4e9f5943d0fc63db0` (v0.2.0 ALWAYS PORTABLE, EXTRA) — se
  preserva intacto.
- **Commit de integración local:** ver §7 (commit nuevo en esta rama; **sin push ni release**).
- **Versión objetivo propuesta:** `v0.2.1`. En esta misión **no** se modificó `package.json`
  (sigue en `0.2.0`) ni los artefactos oficiales v0.1.2/v0.2.0; el bump de versión, el nuevo ZIP,
  sus checksums y la auditoría del paquete corresponden a EXTRA en MISIÓN 010.

## 1. Resumen

El commit de integración consolida, sobre el commit histórico de EXTRA (`d357f507db`):

1. **HOTFIX-001 Command Code GOAT SESSION** (12 archivos: 10 modificados rastreados + 2 nuevos),
   con paridad funcional respecto al parche upstream oficial (PR `#28652`, commit
   `8d6f35141b37b7037663c8c1e268495d7b52c04d`).
2. **Tres correcciones confirmadas por la auditoría independiente** (F-01, F-02, F-07; ver
   `AUDIT_V020_NOVA.md` §8).
3. **Documentación de la misión:** `AUDIT_V020_NOVA.md`, este documento,
   `GOAT_LIVE_SMOKE_TEST.md`, `CHANGELOG.md` y `CHATSY_STUDIO_BUILD_PROGRESS.md` actualizados.

No se introdujeron cambios arquitectónicos, dependencias nuevas, migraciones de datos, cambios en
CHATSY HOME/almacenamiento portable/credenciales ni alteraciones a los artefactos publicados.

## 2. Preservación del trabajo previo

- `d357f507db` (EXTRA v0.2.0) permanece como commit padre; no se reescribió historia.
- El árbol de trabajo contenía exactamente los 10 archivos modificados y 3 no rastreados del
  HOTFIX-001 antes de esta misión; no había cambios concurrentes inesperados.
- Respaldo no destructivo del diff y de los 3 archivos nuevos del HOTFIX guardado en el
  scratchpad de sesión antes de tocar el árbol.
- Se preservan `docs/chatsy/HOTFIX_001_GOAT_SESSION.md` (documento original de NOVA) y los
  artefactos históricos de `dist/` (ver `AUDIT_V020_NOVA.md` §3).

## 3. Integración del HOTFIX-001

### 3.1 Comparación con upstream

Se descargó el parche oficial del commit `8d6f35141b37b7037663c8c1e268495d7b52c04d`
(`fix(provider): send CommandCode-Session-Id header for Command Code (#28652)`) y se comparó con
el árbol local. Resultado: **paridad funcional exacta** en los 11 archivos del parche original:

| Archivo | Parche upstream | Estado local |
|---|---|---|
| `src/main/ai/provider/conversationHeader.ts` (nuevo) | 16 líneas (helper, normalización, `CommandCode-Session-Id`) | Idéntico |
| `src/main/ai/provider/config.ts` | dispatch por preset `commandcode` + `buildCommandCodeConfig` con detección de encabezado explícito | Idéntico |
| `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts` | `buildConversationHeaders(...)` antes de `mergeHeaders` | Idéntico |
| `src/main/ai/contextBuild/resolveCompressionModel.ts` | helper en middleware `defaultSettingsMiddleware` | Idéntico |
| `src/main/ai/streamManager/AiStreamManager.ts` | `conversationId?: string` y prioridad `conversationId ?? usageContext?.agentSessionId ?? streamId` | Funcionalmente idéntico (sin el comentario JSDoc del upstream) |
| `src/main/features/apiGateway/prepareGatewayMessage.ts` | `conversationId: request.agentSessionId` en `gatewayPromptOptions` | Idéntico |
| 5 archivos de pruebas upstream | Matriz de compresión, config, buildAgentParams, AiStreamManager, gateway/agente | Equivalentes (misma cobertura) |
| Extra local | — | `src/main/ai/provider/__tests__/conversationHeader.test.ts`: 8 pruebas (valores válidos 1–256, normalización determinista `session-<sha256>`, UUID fresco para id vacío, persistencia con **reapertura real de SQLite** de `topic` y `agent_session`) — no presente en upstream |

### 3.2 Rutas salientes y comportamiento verificados en código local

- **Chat y agentes (streaming y no streaming):** `buildAgentParams` en `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts:930-932`
  construye `{ CommandCode-Session-Id: valorNormalizado }` y lo fusiona con `mergeHeaders(...,
  callerHeaders)`; los encabezados del llamador tienen prioridad. Las mismas `options.headers`
  se reutilizan en reintentos/reparación de tool calls.
- **Compresión de contexto:** `resolveCompressionModel` usa `buildConversationHeaders` en el
  middleware (línea 87), con la misma conversación/sesión.
- **Gateway API (HTTP y Pi Durable):** `gatewayPromptOptions` envía `conversationId:
  request.agentSessionId` aunque no haya `usageContext` activo; `streamPrompt` usa
  `input.conversationId ?? input.usageContext?.agentSessionId ?? input.streamId`.
- **Proveedor Command Code:** `buildCommandCodeConfig` elige `buildOpenResponsesConfig`
  (`open-responses`), `buildOpenAICompatibleConfig` (`openai-compatible`) o
  `buildGenericProviderConfig` (resto, p. ej. `anthropic`); detecta
  `CommandCode-Session-Id` explícito en `providerSettings.headers` (que incluye
  `getExtraHeaders`, insensible a mayúsculas, valor no vacío tras `trim`) y, si no existe,
  declara `conversationHeader: 'CommandCode-Session-Id'`.
- **Normalización (solo para `CommandCode-Session-Id`):** `conversationId.trim()`; vacío →
  `session-${randomUUID()}`; `^[!-~]{1,256}$` → valor recortado; otro → `session-${sha256(conversationId)}`
  determinista con el valor original. Otros encabezados (OpenCode `x-opencode-session`) no se
  transforman.
- **Separación entre conversaciones:** el valor se deriva de `topic.id` (chats) o
  `agent_session.id` (sesiones de agente), ambos UUID persistidos en SQLite; conversaciones
  distintas producen valores distintos. No hay estado compartido entre sesiones.
- **Errores y cancelación:** el flujo existente de streaming/errores del proveedor no cambió; no
  hay fallback silencioso a otro proveedor. Los reintentos de la SDK reutilizan los mismos
  encabezados. La cancelación sigue el mecanismo previo de `AiStreamManager` (sin cambios de
  arquitectura).
- **Persistencia tras cerrar y reabrir CHATSY STUDIO:** cubierta indirectamente por el diseño
  (ids de SQLite) y por la prueba de reapertura de SQLite; la **prueba manual completa** queda
  pendiente para el propietario (`GOAT_LIVE_SMOKE_TEST.md`).

### 3.3 Resultados de pruebas del HOTFIX (M009)

- Suite focalizada (6 archivos: `config.test.ts`, `conversationHeader.test.ts`,
  `resolveCompressionModel.test.ts`, `buildAgentParams.test.ts`, `AiStreamManager.test.ts`,
  `anthropicAgent.integration.test.ts`): **801/801 pruebas aprobadas** (17.85 s, exit 0).
- En el lote amplio de main también quedaron en verde los archivos de gateway:
  `proxyStream.stream`, `objectStream.startup`, `proxyStream.promptCacheKey`,
  `proxyStream.parse`, `server.test` (con 1 fallo ambiental ajeno), `ApiGatewayService.test`,
  `agentContinuation.test`, y `AiStreamManager.dispatch`/`AiStreamManager.pause`.
- Typecheck node/web, oxlint, oxfmt, `git diff --check` y `pnpm build`: exit 0 (detalle en
  `AUDIT_V020_NOVA.md` §9).

### 3.4 Riesgos residuales del HOTFIX (se preservan)

1. **Validación en vivo contra Command Code pendiente** (proveedor aplica el rechazo
   `400 session_id_required` desde 2026-12-23 00:00 UTC). **Estado: LIVE PROVIDER VALIDATION
   PENDING — OWNER ACTION REQUIRED.** Procedimiento en `GOAT_LIVE_SMOKE_TEST.md`.
2. Identificador de conversación vacío no estable entre solicitudes (UUID fresco por solicitud;
   solo aplica a llamadas sintéticas sin id; upstream igual).
3. Gateway externo sin sesión de agente usa `streamId` por solicitud (mismo alcance upstream).
4. Proveedor personalizado hacia `api.commandcode.ai` sin preset `commandcode`/`presetProviderId`
   no recibe encabezado automático (mitigación: usar el preset o declarar
   `CommandCode-Session-Id` explícito).
5. Cobertura focalizada, no suite completa ni E2E de escritorio.
6. Contenido del encabezado: id opaco o hash; no es credencial ni contenido clínico; no se
   registra en logs.

## 4. Correcciones de auditoría aplicadas en este commit

| ID | Archivos | Justificación | Pruebas |
|---|---|---|---|
| F-01 | `scripts/data-classify/data/target-key-definitions.json` (`defaultValue:false` para `app.notification.center.official.enabled`), `src/shared/data/preference/preferenceSchemas.ts` (regenerado con `node scripts/data-classify/scripts/generate-preferences.js`; solo cambia timestamp del generador y el default) | v0.2.0 regeneró el archivo desde la fuente que seguía con `true` y revirtió el control de privacidad de v0.1.2; rompía 2 pruebas (`cherryCloudIsolation.test.ts`, `preferenceSchemas.test.ts`). Corregir la fuente evita reintroducción futura. | 2 archivos / 12 pruebas en verde |
| F-02 | `src/main/services/credentials/vaultCore.ts` (`isValidScryptParams` compartido para vault y respaldos), `src/main/services/credentials/__tests__/vaultCore.test.ts` (prueba de respaldo con `N`/`r`/no potencia de 2 fuera de rango → `VAULT_MALFORMED_FILE`) | Un respaldo local manipulado podía declarar parámetros scrypt desmesurados y forzar reserva de memoria al restaurar. | 2 archivos / 9 pruebas en verde |
| F-07 | `src/main/ipc/handlers/app.ts` (eliminada la importación de `@main/core/paths/constants`; `isPortable: Boolean(application.getPath('app.portable.root'))`) | Importar `constants.ts` en el handler ejecutaba efectos secundarios de Electron al cargar el módulo y rompía la carga de `app.test.ts` (12 pruebas no ejecutadas). El registro de rutas ya se usa en el mismo handler y es semánticamente equivalente (`''` vs raíz portable). | `app.test.ts` 12/12 en verde |

No se modificó ninguna prueba para ocultar fallos: `app.test.ts` no se editó; las pruebas de
aislamiento/default ya exigían el valor correcto; la prueba nueva de F-02 refuerza la validación.

## 5. Archivos incluidos en el commit local

**HOTFIX-001 (12):**

- `src/main/ai/provider/conversationHeader.ts` (nuevo)
- `src/main/ai/provider/__tests__/conversationHeader.test.ts` (nuevo)
- `src/main/ai/provider/config.ts`
- `src/main/ai/provider/__tests__/config.test.ts`
- `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts`
- `src/main/ai/runtime/aiSdk/params/__tests__/buildAgentParams.test.ts`
- `src/main/ai/contextBuild/resolveCompressionModel.ts`
- `src/main/ai/contextBuild/__tests__/resolveCompressionModel.test.ts`
- `src/main/ai/streamManager/AiStreamManager.ts`
- `src/main/ai/streamManager/__tests__/AiStreamManager.test.ts`
- `src/main/features/apiGateway/prepareGatewayMessage.ts`
- `src/main/features/apiGateway/__tests__/anthropicAgent.integration.test.ts`

**Correcciones de auditoría (5):**

- `scripts/data-classify/data/target-key-definitions.json`
- `src/shared/data/preference/preferenceSchemas.ts`
- `src/main/ipc/handlers/app.ts`
- `src/main/services/credentials/vaultCore.ts`
- `src/main/services/credentials/__tests__/vaultCore.test.ts`

**Documentación (6):**

- `docs/chatsy/HOTFIX_001_GOAT_SESSION.md` (original de NOVA, se conserva e incluye)
- `docs/chatsy/AUDIT_V020_NOVA.md` (nuevo)
- `docs/chatsy/INTEGRATION_V021_NOVA.md` (nuevo, este documento)
- `docs/chatsy/GOAT_LIVE_SMOKE_TEST.md` (nuevo)
- `docs/chatsy/MISSION_009_CHECKPOINT_NOVA.md` (bitácora operativa de la misión)
- `CHANGELOG.md` y `CHATSY_STUDIO_BUILD_PROGRESS.md` (actualizados)

**No incluidos / intactos:** artefactos históricos de `dist/` (v0.1.2 y v0.2.0), checksums
históricos, `.portable-build/`, `package.json` (versión 0.2.0), documentación v0.2.0 existente,
credenciales o archivos ajenos. El commit se preparó con `git add` de rutas explícitas.

## 6. Resumen de validación (detalle completo en `AUDIT_V020_NOVA.md` §9)

- Pruebas: HOTFIX 6 archivos / 801 passed; aislamiento+default 2/12; lote amplio main 36 archivos
  → 815/816 passed con 1 fallo ambiental (puerto 1001, PID 4) tras corregir F-07; vault 2/9;
  renderer 9/106; scripts 100 passed / 3 skipped / 13 fallos ambientales (`bash` ausente);
  `desktop-packaging` 6/6.
- Estáticas: `typecheck:node` y `typecheck:web` exit 0; `oxlint --deny-warnings` 0/0 (11,530
  archivos); `oxfmt --check` OK (10,896 archivos); `git diff --check` exit 0; `pnpm build` exit 0.
- Checks CHATSY: `i18n` OK (7,821/425), `branding` OK (46/19), `providers` OK, `artifacts` OK
  (20,498/432/4,555/1,400/14) sobre `.portable-build/win-unpacked`.
- Artefactos: SHA-256/SHA-512 del ZIP v0.2.0, checksums externos, hashes v0.1.2 y `app.asar`
  restaurado verificados; ZIP ↔ staging 1,401 archivos sin discrepancias; `SHA256SUMS.txt` interno
  idéntico (1,400 líneas).

## 7. Commit local y estado final del árbol de trabajo

- **Commit local:** `72a8a6772af3745ceeb4d379917fa8c8133a4435` —
  `feat(chatsy): integrate Command Code GOAT session hotfix and v0.2.1 audit corrections`
  (24 archivos, 1,945 inserciones, 72 eliminaciones; hooks de oxfmt/oxlint y pairing en verde).
- **Estado final del árbol:** limpio (sin archivos modificados ni no rastreados pendientes); los
  artefactos no rastreados de `dist/` y `.portable-build/` permanecen en disco, fuera de Git, sin
  modificarse.
- **Sin push, sin release, sin publicación.** El commit es local en `chatsy-development` sobre
  `d357f507db`.

## 8. Veredictos

| Dimensión | Estado |
|---|---|
| Auditoría de v0.2.0 ALWAYS PORTABLE | **APPROVED WITH CONDITIONS** |
| Integración HOTFIX-001 | **APPROVED WITH CONDITIONS** (condición: validación en vivo del propietario) |
| Seguridad y privacidad | **APPROVED WITH CONDITIONS** (F-01/F-02 corregidos; residuales documentados) |
| Regresión funcional | **APPROVED WITH CONDITIONS** (fallos ambientales documentados; sin regresiones abiertas en el alcance probado) |
| Validación real de Command Code | **PENDING VALIDATION** — LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED |
| Uso interno Windows x64 | **APPROVED WITH CONDITIONS** |
| Preparación para empaquetado por EXTRA (M010) | **APPROVED** |
| Distribución pública | **PENDING VALIDATION** |

Condiciones comunes: empaquetar v0.2.1 con las correcciones aplicadas, regenerar checksums y
revalidar; completar la validación en vivo de Command Code; preservar los pendientes A-02, VM/otra
PC, USB físicos, C-01, N-07, proveedores en vivo y riesgos A-06/B-01/B-02.

## 9. Instrucciones y recomendaciones para EXTRA (MISIÓN 010)

1. **Versión 0.2.1:** actualizar `package.json`, `CHATSY_VERSION`, `product-manifest.json`, notas
   de versión en `electron-builder.yml` y `release-history.json`; el CHANGELOG ya contiene la
   sección 0.2.1 propuesta.
2. **Empaquetado:** ejecutar `pnpm build` y `node scripts/chatsy/build-portable-zip.mjs`
   (equivale a `pnpm chatsy:portable:build`). Con versión 0.2.1 el script generará
   `dist/CHATSY-STUDIO-0.2.1-win-x64-portable.zip`, `SHA256SUMS-0.2.1.txt` y
   `SHA512SUMS-0.2.1.txt` **sin sobrescribir** los históricos v0.1.2 ni el ZIP v0.2.0. Verificar
   los hashes por una segunda vía y actualizar `dist/SHA256SUMS.txt` solo si el contrato lo exige
   (no alterar hashes históricos).
3. **Aplicar F-03/F-04** en `scripts/chatsy/build-portable-zip.mjs`: calcular SHA-512 en
   streaming y ejecutar el chequeo de artefactos sobre el staging antes de escribir en `dist/`
   (o limpiar los archivos generados si el check falla).
4. **Revalidación:** `pnpm typecheck:node`, `pnpm typecheck:web`,
   `pnpm exec oxlint --deny-warnings`, `pnpm exec oxfmt --check`, `git diff --check`, `pnpm build`,
   `chatsy:i18n:check`, `chatsy:branding:check`, `chatsy:providers:check`,
   `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked` y las
   suites focalizadas del HOTFIX y del vault.
5. **Validación en vivo del ZIP 0.2.1:** repetir los tres arranques controlados (perfil nuevo,
   migración/vault/respaldo, carpeta movida) con el nuevo ZIP y registrar nueva evidencia;
   confirmar en perfil nuevo que `app.notification.center.official.enabled` resulta `false` y que
   `app.get_info.isPortable` es `true` en la carpeta extraída.
6. **Validación real de Command Code:** el propietario ejecuta `GOAT_LIVE_SMOKE_TEST.md` con su
   API key (NOVA no recibe credenciales). Registrar el resultado y el estado final; si aparece
   `400 session_id_required` en un build que debería incluirlo, reportar BLOCKED y revisar el
   paquete. Considerar la fecha de entrada en vigor del proveedor (2026-12-23 00:00 UTC).
7. **Pendientes que no deben cerrarse artificialmente:** A-02 (Authenticode), VM limpia/segunda PC
   Windows, USB físicos CHATSY PRIME/LAB, C-01 (Linux real), N-07 (legal), validación en vivo de
   proveedores y riesgos residuales A-06/B-01/B-02.
8. **No hacer push ni release público** sin autorización expresa del propietario.

## 10. Procedimiento de reversión

- El commit de integración no añade migraciones, dependencias ni datos; la reversión segura es
  `git revert <hash-del-commit>` (o restaurar explícitamente los archivos listados en §5 si aún no
  se confirma). No usar `git reset --hard` ni `git clean`.
- Revertirlo restaura el árbol al estado de `d357f507db` + los cambios del HOTFIX sin confirmar
  (si se revierte antes de otros commits), y el proveedor Command Code volverá a no enviar
  `CommandCode-Session-Id` (fallo `400` desde la fecha de entrada en vigor).

