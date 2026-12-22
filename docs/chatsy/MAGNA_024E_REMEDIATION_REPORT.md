# Remediación MAGNA — Hallazgos DIESEL 024-E (Native Updater $0)

> **Agente:** MAGNA (Infrastructure & Release Engineering).
> **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Worktree:** `C:\Azuara\Chatsy Studio-mission024d` (`mission024d-magna-zero-cost-updater`).
> **Auditoría atendida:** [DIESEL_CONSOLIDATED_AUDIT_020B_022_023_024D.md](../../C:/Azuara/Chatsy%20Studio-mission024e/docs/chatsy/DIESEL_CONSOLIDATED_AUDIT_020B_022_023_024D.md) (`dbcf3479d9`).
> **Commit previo de 024-D:** `dcc266be3d43d5a801b27de8b5ee39a3231802c2`.
> **Presupuesto:** **$0 MXN** | **Claves:** únicamente de prueba | **Updater:** `CHATSY_APP_UPDATES_ENABLED = false` | **G7:** `NO SATISFECHO / BLOCKED` | **A-02:** `ABIERTO` | **Sin push ni publicación.**

---

## 1. Correcciones aplicadas por hallazgo

### E24-01 — HIGH — ZCU-02: integración obligatoria de root 2-de-3, delegación y revocaciones persistentes

- **Feed (`src/main/updater/feed.ts`):** `checkForUpdate()` obtiene y verifica primero `root-policy.json` + `.sig.json` contra `config.rootKeys` (`threshold >= 2`) y `currentRootVersion` mediante `verifyRootPolicy()`. **Nunca** confía en `config.publicKeys` plano. Solo acepta llaves delegadas por `extractDelegatedReleaseAuthority()` con rol (`prod-primary` en `stable`/`beta`, `dev-internal` en `dev`) y revocaciones acumulativas (compiladas + persistidas + root). Invoca `onRootPolicyVerified` **antes** de verificar el descriptor para que una revocación root se persista incluso cuando el descriptor está firmado por una llave comprometida.
- **Engine (`src/main/updater/engine.ts`):** persiste `root-policy.json`, `root-policy.json.sig.json` y ejecuta `recordRootPolicyState()` de inmediato al verificar la política root. En `downloadUpdate()` y `installUpdate()` re-verifica la política root contra `state.rootVersion` actual y re-deriva las llaves delegadas antes de validar `artifact.sig.json` y `checksums.sig.json`. Guarda `root-policy.json` + `.sig.json` dentro de `staging/<tx>/authority/`.
- **Configuración (`src/main/updater/config.ts`):** añade `DEFAULT_ROOT_POLICY_URL` y `rootPolicyUrlForConfig()`.
- **Helper (`src/main/updater/helper/apply-update.cjs`):** añade `verifyRootPolicyForHelper()` (umbral >= 2, `issuedAt`/`expires`, `minimumRootVersion <= rootVersion`, monotonicidad frente a `state.rootVersion`, exclusión de `root-recovery`/revocadas/expiradas y alineación estricta con `releaseKeyRoleSchema` sin rol `'test'`). `authenticateStagedRelease()` exige `authority/root-policy.json` + `.sig.json`, **siempre** aplica `hasKeyRoles: true` y rechaza si la política delega cero llaves activas. `recordStateAfterCommit()` y `recordStateAfterRollback()` preservan (y avanzan en commit) `maxChannelSequence`, `lastSeenAt`, `rootVersion`, `revokedKeyIds` y `revokedVersions`.
- **Contrato consistente:** `trustPolicy.ts` usa `'root-policy.json'` como nombre esperado por defecto (alineado con `paths.ts`).

### E24-02 — HIGH — ZCU-03: anclaje autenticado del release instalado obligatorio sin rutas de omisión

- **`src/main/updater/helper.ts`:** eliminado por completo el campo opcional `requireInstalledAnchor` de `HelperAuthority` y `normalizeAuthority()`.
- `writeHelperBundle()` y `verifyHelperBundle()` (y por tanto `spawnUpdaterHelper()`) llaman **incondicionalmente** a `verifyInstalledReleaseAnchor()`, que ahora también verifica `root-policy.json` + `.sig.json` (2-de-3) y deriva la autoridad delegada para comprobar `installed-release.json` + `.sig.json`, su enlace con `state.lastHealthyRelease` y el SHA-256 real de `process.execPath` y `helperExe` (sin confiar en `process.execPath` sin ancla).

### E24-03 — MEDIUM — ZCU-04: rechazo de downgrade v2 → v1, replay y rollback de estado

- **`src/main/updater/feed.ts`:** usa exclusivamente `channelDescriptorV2Schema` y `updateManifestV2Schema` (elimina el fallback v1 y el mix v2-descriptor/v1-manifest). Exige `artifactSignatureUrl` y `checksumsSignatureUrl` en Windows v2.
- **`src/main/updater/engine.ts`:** verifica `assertClockNotRolledBack()` antes de red/staging/install y **re-verifica `sequence`** dentro de `installUpdate()` (además de `downloadUpdate()` y `checkForUpdates()`). Exige presencia de `artifactSignatureBytes` y `checksumsSignatureBytes` en Windows v2.
- **`src/main/updater/helper/apply-update.cjs`:** rechaza descriptores y manifiestos con `schemaVersion !== 2`, exige `checksumsSignatureUrl` y `SHA256SUMS.txt.sig.json` en v2, aplica `assertClockNotRolledBackForHelper()`, verifica `transaction.descriptorSequence === descriptor.sequence`, rechaza replay (`sequence <= maxChannelSequence[channel]`) y versiones revocadas (unión de `state`, `rootPolicy` y `descriptor`), y preserva metadatos v2 en `recordStateAfterCommit()` y `recordStateAfterRollback()`.

---

## 2. Regresiones permanentes añadidas (rutas reales de producción)

Archivo nuevo: `src/main/updater/__tests__/diesel024eRegressions.test.ts` (4 pruebas integrales) + fixtures v2/root 2-de-3 por defecto en `src/main/updater/__tests__/fixtures.ts`.

1. **E24-01 / `engine.checkForUpdates()`:** rechaza root policy 1-de-3 (`ROOT_THRESHOLD_UNMET`), acepta root policy 2-de-3 revocando una llave primaria comprometida, **persiste `rootVersion=2` y `revokedKeyIds` aun cuando el descriptor falla con `SIGNATURE_KEY_REVOKED`**, rechaza downgrade a root policy v1 (`ROOT_POLICY_INVALID`) y mantiene el bloqueo incluso ante un root v3 que omita la revocación (`SIGNATURE_KEY_REVOKED`).
2. **E24-01 / `apply-update.cjs` `runApply()`:** rechaza staging sin `root-policy.json`, con firma 1-de-3 y con llave revocada persistida en `state.json` (aunque el root policy de staging la omita).
3. **E24-02 / `writeHelperBundle()` y `verifyHelperBundle()`:** fallan cerrado sin `root-policy.json` ni `installed-release.json` (sin flag de omisión); pasan con ancla válida delegada por 2-de-3; vuelven a fallar cerrado al retirar `installed-release.json.sig.json`.
4. **E24-03 / `feed`, `engine` y `apply-update.cjs`:** rechazan descriptor v1 firmado (`DESCRIPTOR_INVALID`), mezcla v2-descriptor/v1-manifest (`MANIFEST_INVALID`), descriptor v1 en helper (`AUTH_INVALID`), replay de `sequence` entre descarga e instalación (`SEQUENCE_REPLAY_FORBIDDEN`), y verifican preservación/avance de `maxChannelSequence`, `rootVersion`, `revokedKeyIds` y `revokedVersions` en `recordStateAfterCommit()` y `recordStateAfterRollback()`.

Suites existentes actualizadas para ejercer el flujo real v2 + root 2-de-3 + ancla firmada: `productionBoundary.test.ts`, `engine.test.ts`, `feed.test.ts`, `hardening.test.ts`, `helperTransaction.test.ts`, `zeroCostTrust.test.ts` y `src/shared/updater/__tests__/contracts.test.ts`.

---

## 3. Verificación ejecutada (secuencial, máx. 2 workers / 2 hilos)

| Comando / Suite | Resultado |
|---|---|
| `vitest run --project main --maxWorkers=2 --testTimeout=30000 src/main/updater/__tests__` | **PASS** — 12 archivos, **109/109 pruebas** |
| `vitest run --project shared --maxWorkers=2 --testTimeout=30000 src/shared/updater/__tests__` | **PASS** — 2 archivos, **21/21 pruebas** |
| `vitest run --project scripts --maxWorkers=2 --testTimeout=30000 scripts/__tests__/chatsy-015-updater-hardening.test.ts scripts/__tests__/chatsy-014c-hardening.test.ts` | **PASS** — 2 archivos, **8/8 pruebas** |
| `git diff --check` | **PASS** |
| `oxfmt` + `oxlint --threads=2 --deny-warnings` | **PASS** — 0 errores, 0 advertencias |
| `pnpm typecheck:node` y `pnpm typecheck:web` | **PASS** (exit 0) |

---

## 4. Estado preservado

- `CHATSY_APP_UPDATES_ENABLED = false` (`src/shared/utils/constants.ts:8`).
- `WINDOWS_STABLE_AUTHENTICODE_POLICY = 'require-valid-authenticode'`.
- `PINNED_ROOT_KEYS`, `PINNED_RELEASE_PUBLIC_KEYS`, `PINNED_RELEASE_KEY_ROLES`, `PINNED_DEV_PUBLIC_KEYS` y `REVOKED_RELEASE_KEY_IDS`: vacíos (`{}` / `Set()`).
- **A-02 = ABIERTO**, **G7 = NO SATISFECHO / BLOCKED**.
- Siguen pendientes fuera de esta remediación: re-auditoría independiente de DIESEL, `actions/attest` con SHA fijado (ZCU-05), canal independiente de fingerprints / `VERIFY.txt` (ZCU-06), ceremonia offline real 2-de-3 del propietario y E2E físico `CANDIDATA A → CANDIDATA B` en Windows x64.
