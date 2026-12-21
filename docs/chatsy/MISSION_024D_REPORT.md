# MISIÓN 024-D — MAGNA — Implementación del Native Updater de Costo Cero

> **Agente:** MAGNA (Infrastructure & Release Engineering).
> **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Worktree:** `C:\Azuara\Chatsy Studio-mission024d` (`mission024d-magna-zero-cost-updater`).
> **Commit base:** `520a05bea4` (`mission024c-diesel-zero-cost-audit`, cierre de MISIÓN 024-C).
> **Presupuesto:** **$0 MXN** (sin certificados comerciales, sin servicios de firma de pago, sin dependencias comerciales obligatorias).
> **Estado operativo:** **IMPLEMENTACIÓN COMPLETA CON CLAVES DE PRUEBA — PENDIENTE DE AUDITORÍA INDEPENDIENTE DE DIESEL Y E2E REAL.**
> **Gates preservados:** `A-02 = ABIERTO`, `G7 = NO SATISFECHO / BLOCKED`, `CHATSY_APP_UPDATES_ENABLED = false`, mapas de claves productivas vacíos (`{}`), sin push, sin tags, sin releases, sin activación de workflows.

---

## 1. Autorización del propietario aplicada

Conforme a la aprobación expresa previa a esta misión:

1. Redacción definitiva de **A-02** y **G7** aprobada.
2. Umbral root/recovery offline **2-de-3** con llaves independientes aprobado.
3. Política compilada **`ed25519-only-stable-v1`** aprobada (con valor por defecto seguro `require-valid-authenticode` en el código fuente hasta la build expresamente aprobada y auditada). Riesgos residuales de TOFU, SmartScreen, Defender y Norton reconocidos.
4. **Windows x64** como primera plataforma (Linux `C-01` permanece como fase independiente).

---

## 2. Estado de resolución de ZCU-01..ZCU-10

| Hallazgo | Sev. | Implementación realizada en 024-D | Estado honesto |
|---|---|---|---|
| **ZCU-01** | HIGH | Política compilada `WINDOWS_STABLE_AUTHENTICODE_POLICY` y `CHANNEL_AUTHENTICODE_POLICIES` (default `require-valid-authenticode`) en `src/main/updater/config.ts`. Tabla normativa `evaluateWindowsAuthenticodePolicy()` en `src/main/updater/trustPolicy.ts` usada por `authenticode.ts`, `feed.ts` y `helper/apply-update.cjs`. Separa `release_signature` (`ed25519-artifact`), `authenticode_observation` (`valid`/`unsigned`/`invalid`/`unavailable`) y política compilada. Rechaza `none` en Stable/v2, rechaza `invalid`/`unavailable` (nunca degradados a `unsigned`), rechaza discrepancias de declaración. UI (`PortableUpdaterPanel.tsx`) muestra 3 indicadores independientes + aviso honesto de SmartScreen. | Implementado con claves de prueba; pendiente re-auditoría DIESEL. |
| **ZCU-02** | HIGH | Contratos v2 en `src/shared/updater/contracts.ts`: `rootPolicySchema` (`threshold >= 2`), `multiSignatureEnvelopeSchema`, `releaseKeyRoleSchema` (`root-recovery`, `prod-primary`, `dev-internal`, `test`), `channelDescriptorV2Schema` (sin `revokedKeyIds`). `verifyRootPolicy()` en `trustPolicy.ts` valida umbral **2-de-3** de llaves root compiladas distintas, `rootVersion` monótona, `minimumRootVersion` y `expires`. `assertKeyAuthorizedForRoleAndChannel()` impide que `dev-internal`/`test` firmen Stable. `mergePersistentRevocations()` y `mergePersistentRevokedVersions()` aseguran que un descriptor primario con `sequence` mayor no pueda borrar revocaciones previas persistidas en `state.json`. | Implementado con claves de prueba; pendiente ceremonia root offline real (2-de-3) por el propietario y re-auditoría DIESEL. |
| **ZCU-03** | HIGH | `installedReleaseAnchorSchema` en `contracts.ts` y rutas `installedReleaseFile`/`installedReleaseSigFile`/`rootPolicyFile`/`rootPolicySigFile` en `paths.ts`. `verifyInstalledReleaseAnchor()` en `src/main/updater/helper.ts` verifica `installed-release.json` firmado con clave compilada + rol, enlazado a `state.lastHealthyRelease`, `manifestSha256`, `criticalFiles[]` y SHA-256 de `process.execPath`. Sin firma válida o sin vínculo con el release instalado saludable se rechaza. | Implementado con claves de prueba; pendiente build candidata real y re-auditoría DIESEL. |
| **ZCU-04** | MEDIUM | `state.ts` incorpora `maxChannelSequence`, `lastSeenAt`, `rootVersion`, `revokedKeyIds` y `revokedVersions`. `assertClockNotRolledBack()` y `assertDescriptorFreshnessAndSequence()` aplican en `engine.ts`, `feed.ts` y `apply-update.cjs` (expiración bloquea toda instalación, manual y automática). `engine.ts` avanza `maxChannelSequence` únicamente al confirmar commit (`recordCommittedTransaction()` usando `transaction.descriptorSequence`) para permitir reintentos seguros tras fallos transitorios/rollback, y conserva `lastSeenAt`/`rootVersion`/`revokedKeyIds`/`revokedVersions` en commit y rollback. Límite de atacante con control total de cuenta/volumen local preservado como riesgo documentado. | Implementado con claves de prueba; pendiente re-auditoría DIESEL y pruebas en VM con reloj alterado. |
| **ZCU-05** | MEDIUM | `.github/workflows/chatsy-release.yml` (sigue **inactivo**) actualizado para entradas `descriptor_sequence`/`descriptor_ttl_days`, generación de `critical-files.json`, `SHA256SUMS.txt`, firmas v2 y verificación de `ed25519-artifact` + `authenticodeStatus`. `actions/attest` **no** se fijó todavía porque `gh` y acceso de red/API autenticada para verificar el SHA exacto del commit no estuvieron disponibles en este anfitrión; no se inventó un SHA. | Parcial: falta fijar SHA real de `actions/attest` y validar receta offline (`-R doc-haz/chatsy-studio --bundle --custom-trusted-root --signer-workflow --source-ref`) sobre release candidata real. |
| **ZCU-06** | MEDIUM | `PortableUpdaterPanel.tsx` muestra aviso honesto de TOFU/SmartScreen bajo `ed25519-only-stable-v1` sin sugerir desactivar Defender/SmartScreen/Norton. Falta publicación de fingerprints en al menos un canal independiente del repositorio y guía final `VERIFY.txt` antes del lanzamiento. | Parcial: pendiente canal independiente de fingerprints y ensayo en PC/VM limpia sin admin. |
| **ZCU-07** | MEDIUM | Cobertura automatizada añadida en `src/main/updater/__tests__/zeroCostTrust.test.ts` (estados ZCU-01, 2-de-3 root, revocación persistente, anclaje del helper, frescura/reloj/secuencia, `criticalFiles`, `ed25519-artifact`, `checksums.sig.json`). Falta actualización documental consolidada de `UPDATER_PRODUCTION_E2E_PROTOCOL.md` / `G7_COMPLIANCE_MATRIX.md` cuando DIESEL confirme los casos. | Código/pruebas automatizadas listas; sincronización documental pendiente tras re-auditoría. |
| **ZCU-08** | MEDIUM | Este informe usa lenguaje calificado: **no** declara equivalencia universal con Authenticode, **no** declara G7/A-02 cerrados, y distingue pruebas unitarias/simuladas con claves efímeras de E2E real en hardware. | Resuelto en este informe. |
| **ZCU-09** | MEDIUM | Nomenclatura consistente en código: roles `root-recovery`, `prod-primary`, `dev-internal`, `test`; `WINDOWS_STABLE_AUTHENTICODE_POLICY` compilada; `ALLOWED_DOWNLOAD_HOSTS` allowlisted en `network.ts` y `PortableUpdateService.ts`; `UPDATER_USER_AGENT` ligado a `CHATSY_VERSION` (elimina `'0.3.0'` fijo). | Implementado en código; unificación final de runbooks históricos pendiente antes de ceremonia productiva. |
| **ZCU-10** | LOW | `NORMATIVE_CRITICAL_FILES` fijado en `src/shared/updater/contracts.ts`: `['CHATSY STUDIO.exe', 'resources/app.asar', 'chatsy-portable.json', 'SHA256SUMS.txt']`. Excluye el script renderizado `apply-update.cjs` (cuya plantilla queda cubierta por `app.asar` y cuya instancia se autentica por SHA-256 en memoria/disco antes del spawn). `validateNormativeCriticalFiles()` rechaza listas incompletas, extras o duplicadas. | Implementado y cubierto por pruebas. |

---

## 3. Archivos modificados y creados

### Código nuevo (2)
- `src/main/updater/trustPolicy.ts`
- `src/main/updater/__tests__/zeroCostTrust.test.ts`

### Código modificado (20)
- `.github/workflows/chatsy-release.yml` *(inactivo; no activado)*
- `src/main/services/PortableUpdateService.ts`
- `src/main/updater/authenticode.ts`
- `src/main/updater/config.ts`
- `src/main/updater/engine.ts`
- `src/main/updater/errors.ts`
- `src/main/updater/feed.ts`
- `src/main/updater/fs.ts` *(añade verificación `FILE_ATTRIBUTE_REPARSE_POINT` en Windows)*
- `src/main/updater/helper.ts`
- `src/main/updater/helper/apply-update.cjs`
- `src/main/updater/journal.ts`
- `src/main/updater/network.ts`
- `src/main/updater/paths.ts`
- `src/main/updater/state.ts`
- `src/main/updater/__tests__/feed.test.ts`
- `src/main/updater/__tests__/productionBoundary.test.ts`
- `src/renderer/pages/settings/AboutSettings/PortableUpdaterPanel.tsx`
- `src/shared/updater/contracts.ts`
- `src/shared/updater/ipcSchemas.ts`
- `src/shared/updater/types.ts`

### Verificación de fronteras de seguridad
- `CHATSY_APP_UPDATES_ENABLED = false` (`src/shared/utils/constants.ts:8`).
- `WINDOWS_STABLE_AUTHENTICODE_POLICY = 'require-valid-authenticode'` (default compilado).
- `CHANNEL_AUTHENTICODE_POLICIES`: `stable`, `beta` y `dev` permanecen en `'require-valid-authenticode'` por defecto.
- `ROOT_SIGNATURE_THRESHOLD = 2`.
- `PINNED_ROOT_KEYS`, `PINNED_RELEASE_PUBLIC_KEYS`, `PINNED_RELEASE_KEY_ROLES`, `PINNED_DEV_PUBLIC_KEYS` y `REVOKED_RELEASE_KEY_IDS`: todos vacíos (`{}` / `Set()`).
- No se tocó `C:\Azuara\Chatsy Studio` (`chatsy-development` @ `b5393e94f1`), ni los worktrees de NOVA, EXTRA o DIESEL.

---

## 4. Evidencia de verificación ejecutada (secuencial, límites respetados)

Entorno: Node `v26.15.1`, pnpm `12.6.0`, Vitest `5.1.2`, `--maxWorkers=2`, `--threads=2`, `--testTimeout=30000`, NVMe interno.

| Comando | Resultado |
|---|---|
| `pnpm exec vitest run --project main --maxWorkers=2 --testTimeout=30000 src/main/updater/__tests__` | **PASS** — 11 archivos, **105/105 pruebas** (15.28s) |
| `pnpm exec vitest run --project shared --maxWorkers=2 --testTimeout=30000 src/shared/updater/__tests__` | **PASS** — 2 archivos, **21/21 pruebas** (280ms) |
| `pnpm exec vitest run --project scripts --maxWorkers=2 --testTimeout=30000 scripts/__tests__/chatsy-015-updater-hardening.test.ts scripts/__tests__/chatsy-014c-hardening.test.ts` | **PASS** — 2 archivos, **8/8 pruebas** (234ms) |
| `pnpm exec vitest run --maxWorkers=2 --testTimeout=30000 src/renderer/pages/settings/AboutSettings/__tests__/AboutSettings.test.tsx` | **PASS** — 1 archivo, **11/11 pruebas** (11.79s) |
| `git diff --check` | **PASS** — sin errores de espacios ni marcadores de conflicto |
| `pnpm exec oxfmt` + `pnpm exec oxlint --threads=2 --deny-warnings` | **PASS** — 0 errores, 0 advertencias (tras corregir 2 `unicorn(no-useless-fallback-in-spread)` en `state.ts` y formatear 8 archivos) |
| `pnpm typecheck:node` | **PASS** (exit 0) |
| `pnpm typecheck:web` | **PASS** (exit 0) |

**No ejecutado / fuera del alcance de esta misión:**
- Build empaquetada Windows x64 (`CANDIDATA A → CANDIDATA B`) ni E2E físico en USB/SSD/exFAT/NTFS sin administrador.
- Prueba negativa real de `FILE_ATTRIBUTE_REPARSE_POINT` (junction/symlink) en volumen NTFS real.
- Ejecución real de `.github/workflows/chatsy-release.yml` o `gh attestation verify` (`gh` no instalado; workflow permanece inactivo).
- Pruebas globales del repositorio completo (solo suites acotadas al updater y `AboutSettings` por restricciones de estabilidad).

---

## 5. Pendientes explícitos antes de levantar A-02 / G7

1. **Auditoría independiente de DIESEL** sobre el diff de `mission024d-magna-zero-cost-updater`.
2. **Fijar SHA real de `actions/attest`** en `.github/workflows/chatsy-release.yml` y validar verificación offline con `-R doc-haz/chatsy-studio --bundle --custom-trusted-root --signer-workflow --source-ref` y `repository ID`.
3. **Habilitar GitHub Pages (`gh-pages`)** para los descriptores por canal cuando el propietario autorice infraestructura remota.
4. **Ceremonia offline 2-de-3** ejecutada exclusivamente por el propietario para generar las claves productivas reales (`root-recovery` x3, `prod-primary`, opcional `dev-internal`), poblar los mapas pinneados y activar `ed25519-only-stable-v1` en la build aprobada.
5. **Canal independiente de fingerprints** y guía `VERIFY.txt` (ZCU-06).
6. **Validación E2E real `CANDIDATA A → CANDIDATA B`** (E2E-01..E2E-31) en Windows x64, incluyendo USB/SSD/exFAT/NTFS, rutas Unicode/espacios, sin administrador, rollback y conservación íntegra de `chatsy-data`.
7. **Dependencias externas preservadas sin cambios:** `020-A = BLOCKED`, `SEC-01..03 = OPEN HIGH`, `M-03 = OPEN`, `N-07 / C-01 = OPEN`.

---

## 6. Estado final de gates

- **A-02:** `ABIERTO` (implementación con claves de prueba lista para re-auditoría de DIESEL).
- **G7:** `NO SATISFECHO / BLOCKED`.
- **Autorización de publicación / push / activación de updater:** **NO OTORGADA.**
