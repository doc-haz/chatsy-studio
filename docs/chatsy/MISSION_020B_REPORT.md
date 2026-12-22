# CHATSY STUDIO — Informe final MISIÓN 020-B (Remediación Trusted Device y Release Hygiene)

> **Misión:** MISIÓN 020-B — remediación de los hallazgos TDA-01..07, HYG-01..04, CON-01 y paquete R-01..R-13 de la auditoría independiente 020-A.
> **Fecha:** 2026-12-21 (America/Mexico_City).
> **Base:** candidata congelada `7a04490c9b86c5fec5a97d682cb6784135e4023c` (v0.3.1 `b5393e94f113d7643b8a83b161b0a46783b868a8`).
> **Rama/worktree:** `mission020b-trusted-device-remediation` en `C:\Azuara\Chatsy Studio-mission020b`.
> **Dictamen máximo:** **READY FOR INDEPENDENT REAUDIT** (listo para reauditoría independiente de DIESEL). **No es APPROVED.** No se integra a main/OLA 0, no se publica, no se firma, no se activa el updater, no se hace push ni release.

## 1. Resultado ejecutivo

Se implementó y probó localmente el paquete completo R-01..R-13 sobre la candidata de 020 en una rama/worktree independiente:

- **R-01 (TDA-01 HIGH):** revocación fail-closed; `trust.token` rota siempre que exista, aunque el almacén esté ausente/ilegible; distinción ausente vs ilegible; propagación de fallo de escritura del vault y marcador pendiente.
- **R-02 (TDA-02 HIGH):** ancla temporal protegida por SO (`highWaterMs` + `uptimeSeconds` + `bootId`) con tolerancia de 60 s; rechazo fail-closed de retroceso, futuro, ancla ausente/corrupta/uptime inconsistente; desde 024-E (E20-01), reinicio o discontinuidad exige contraseña para `24h`/`7d`; desde 024-F (F20-01), si `bootId` está ausente, es inválido o no puede verificarse en el ancla o en la observación actual, `24h`/`7d` rechazan incondicionalmente con `clock_restart` y exigen contraseña, sin excepción basada solo en uptime; las lecturas fallidas no se cachean como continuidad; solo `until_revoked` conserva su política sin TTL.
- **R-03 (HYG-01 HIGH):** diagnósticos de higiene/artefactos sin imprimir valores detectados; pruebas centinela demuestran que tokens/rutas sintéticos no aparecen en stdout/stderr.
- **R-04 (TDA-03 MEDIUM):** secuencia de preboot ordenada (`startupSequence.ts`) antes de `app.whenReady()` y del auto-desbloqueo, antes de servicios; G7 sigue separado.
- **R-05 (TDA-04 MEDIUM):** ruta A con bandera persistida `trust.strictMode=true`, bloqueo de modalidades persistentes, UI deshabilitada/avisada, limpieza del almacén y desactivación explícita; `feature.credentials.trusted_device_dir` en `NO_ENSURE` para que resolver la ruta no auto-cree el directorio del anfitrión (detectado y corregido durante el smoke de la candidata real); sin editar contratos OLA 0.
- **R-06 (TDA-05):** estado público verificado (`active`/`expired`/`corrupt`/`unverified`), sin anunciar modalidad persistente ni `active` si falla integridad/protector/auto-desbloqueo.
- **R-07 (TDA-06):** semántica de revocación por fila; solo la fila actual rota token/revoca; UI etiqueta la fila actual de forma distinta.
- **R-08 (TDA-07):** `CredentialVaultLifecycleService` en `serviceRegistry.ts` llama `credentialVault.shutdown()` en el cierre ordenado real; prueba con `Application`/`will-quit` verifica DEK en ceros.
- **R-09 (HYG-02):** reglas de artefactos ampliadas a PEM/POSIX/rutas privadas Windows (incluye escapes JS)/tokens con allowlist contextual PEM estrecha y límites de cobertura documentados.
- **R-10 (HYG-04):** allowlist explícita del staging por niveles; archivo raíz extra falla.
- **R-11 (HYG-03):** candidata interna real generada fuera de `dist/`, con nombre/`metadata` `INTERNAL-CANDIDATE`; staging real, higiene, artefactos, checksums internos/externos, inspección de ZIP y smoke de ejecución extraído; v0.3.1 intacto.
- **R-12 (CON-01):** crosswalk `OLA-Hxx` / `D21-Hxx` publicado en `TRUSTED_DEVICE_REMEDIATION_MATRIX.md`.
- **R-13:** reportes 020 actualizados con la verdad de estado (fila 11 de validación, higiene, modo estricto, arranque, estado manipulado) y evidencia 020-B; campos no ejecutados siguen pendientes.

**Límites no cerrados:** SEC-01, SEC-02 y SEC-03 siguen **ABIERTOS HIGH**; G7 sigue abierto; M-03 no se declara cerrado por auditoría independiente; los campos físicos/Linux/Mac siguen pendientes. Detalle en `TRUSTED_DEVICE_REMEDIATION_REPORT.md` §7.

## 2. Entregables y handoff

Documentos nuevos obligatorios:

- [TRUSTED_DEVICE_REMEDIATION_REPORT.md](TRUSTED_DEVICE_REMEDIATION_REPORT.md)
- [TRUSTED_DEVICE_REMEDIATION_MATRIX.md](TRUSTED_DEVICE_REMEDIATION_MATRIX.md)
- [TRUSTED_DEVICE_REGRESSION_TESTS.md](TRUSTED_DEVICE_REGRESSION_TESTS.md)
- [RELEASE_HYGIENE_REMEDIATION.md](RELEASE_HYGIENE_REMEDIATION.md)
- `MISSION_020B_REPORT.md` (este informe)

Documentos 020 actualizados para verdad de estado: `TRUSTED_DEVICE_ARCHITECTURE.md`, `TRUSTED_DEVICE_SECURITY.md`, `TRUSTED_DEVICE_VALIDATION.md`, `RELEASE_HYGIENE_REPORT.md`, `MISSION_020_REPORT.md`; documentos empaquetados `CREDENTIAL_VAULT.md`, `PORTABLE_ARCHITECTURE.md`, `SECURITY.md`, `IDENTITY.md`.

Manifiesto de hashes: `docs/chatsy/MISSION_020B_SHA256SUMS.txt` (SHA-256 de los cinco entregables nuevos generados después de fijar su contenido; este informe no se autorreferencia en su cuerpo).

SHA-256 de los otros cuatro entregables nuevos:

- `da507d2245ad8266ab549ea9ab0491c1ee1d2aba511f9be1940c32aedf8865f0` — `docs/chatsy/TRUSTED_DEVICE_REMEDIATION_REPORT.md`
- `5667fd222abf270e94aa640deb125d965bfe879130fcdc298c222755882e8f91` — `docs/chatsy/TRUSTED_DEVICE_REMEDIATION_MATRIX.md`
- `cd56bcaaea553574b86afc53627de01769d76216f377f699b9a9a24a58d299fb` — `docs/chatsy/TRUSTED_DEVICE_REGRESSION_TESTS.md`
- `b93a3be7bc51373c3fc83fbf4f1096087fa07d4ea97cb319a8649809987351e0` — `docs/chatsy/RELEASE_HYGIENE_REMEDIATION.md`

El SHA-256 de `MISSION_020B_REPORT.md` y el de los otros cuatro se registran en `MISSION_020B_SHA256SUMS.txt` (manifiesto final de la rama).

## 3. Hechos verificados de restricciones

- Documentos originales de auditoría en `mission020a` no modificados; SHA-256 recalculados el 2026-12-21 y coincidentes con `DIESEL_MISSION_020A_SHA256SUMS.txt`:
  - `DIESEL_TRUSTED_DEVICE_AUDIT.md`: `8fd1bd54d8791025f14ff4fa191091e809286708848c60fba32bc675fdf39fb1`
  - `DIESEL_TRUSTED_DEVICE_SECURITY_MATRIX.md`: `d711b5319383af49102bd547182eb9045673cb7108de52c8636156be132d46a1`
  - `DIESEL_RELEASE_HYGIENE_AUDIT.md`: `b4131c6af94a9b058f57b36f4b814f92b0345e1a2bd8cdec9e47fcd9318ee917`
  - `MISSION_020A_REPORT.md`: `7f31dc1482e9ba569b5be27526dc3b73a9cb63c91ce811daecbeb3b3d509824d`
- ZIP histórico v0.3.1 en `C:\Azuara\Chatsy Studio\dist` verificado de nuevo: SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`, SHA-512 `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`; coinciden con `SHA256SUMS-0.3.1.txt` y `SHA512SUMS-0.3.1.txt`; el worktree `mission020b` no tiene `dist/` oficial (la candidata interna vive en `.portable-build-020b-artifacts/` ignorado).
- `CHATSY_APP_UPDATES_ENABLED = false` verificado en `src/shared/utils/constants.ts:8`; sin cambios en workflows, firma, claves productivas, `providerSecrets.ts`/red, LOCAL AI/TASTE, CHATSY HOME/DRIVE, NOVA; sin push.
- Sin integración a main/OLA 0; sin edición de contratos congelados 019-A/021-A; worktree original `mission020` en `7a04490c9b` limpio; worktree de auditoría `mission020a` en `8ff20d978e` limpio; main conserva solo archivos NOVA/TASTE preexistentes sin cambios nuestros.

## 4. Decisiones y riesgos residuales

Ver `TRUSTED_DEVICE_REMEDIATION_REPORT.md` §2 y §7 y `TRUSTED_DEVICE_REMEDIATION_MATRIX.md` §3/§5. Resumen: R-05 ruta A; R-02 ancla temporal con `highWaterMs` + `uptimeSeconds` + `bootId`; 024-E exige contraseña ante reinicio y 024-F cierra el residual de identidad no verificable (24 h/7 d fallan cerrado si `bootId` falta, es inválido o no puede leerse en cualquiera de las dos observaciones, sin fallback de uptime); residual honesto reducido a la tolerancia de 60 s y a que `until_revoked` no caduca por definición; SEC-01..03 abiertos; G7 no cerrado; M-03 pendiente de reauditoría; campos físicos/Linux/Mac pendientes.

## 5. R-11 — Candidata interna real y smoke

- **Build:** `2026-12-21T18:23:26.695Z`, versión empaquetada `0.3.1`, etiqueta `020b`, ejecutado tras `pnpm build` (exit 0).
- **Salida separada de `dist/`:** `.portable-build-020b-artifacts/` (ignorado por git mediante `.portable-build*`; el worktree no tiene `dist/` oficial).
- **ZIP:** `CHATSY-STUDIO-0.3.1-020b-INTERNAL-CANDIDATE-win-x64-portable.zip` — **449,532,647 bytes**.
  - SHA-256: `70ace4161468d7a7e9dd5adcc373b0dbec81dcbdb54d662fdfe4552868c1198e`
  - SHA-512: `478d4a509a6c420d5f02a28cd392a5ba3def8f21da199cab8c5f161a5ed70df0992370b5529135c18163b4faa1e5b7c6379880ef100a6e3a95c0b69a8cd625f4`
  - `SHA256SUMS-0.3.1-020b-INTERNAL-CANDIDATE.txt` y `SHA512SUMS-0.3.1-020b-INTERNAL-CANDIDATE.txt` coincidentes con los hashes calculados; `CANDIDATE-020b-INFO.json` declara `internalCandidate: true` y `distributable: false`.
- **Staging real:** `.portable-build-020b/win-unpacked`; **1,400 archivos** con checksum interno `SHA256SUMS.txt`; extracción del ZIP: 1,401 archivos.
- **Pipeline:** staging → `check-release-hygiene` (23 archivos, 0 findings) → checksums internos → `check-chatsy-artifacts` (exit 0: `app.asar` 20,498 entradas, 4,555 textos; `app.asar.unpacked` 533 textos ≤8 MiB, 0 mayores omitidos, 563 no-texto no escaneados por contenido; 1,400 checksums verificados; 14 marcadores prohibidos ausentes) → ZIP → checksums externos → metadata candidato.
- **Revalidación sobre ZIP extraído limpio:** `check-release-hygiene` 24 archivos / 0 findings; `check-chatsy-artifacts` exit 0 con los mismos conteos y checksums internos válidos.
- **Smoke desde el ZIP extraído:** vault sintético con `trust.strictMode=true`; ejecución de `CHATSY STUDIO.exe --remote-debugging-port=9336`; `ready: true` (Chrome/156.0.8078.80; 2 page targets; renderer principal `.../resources/app.asar/out/renderer/windows/main/index.html`), cierre por CDP `Browser.close`, `exited: true`, `exitCode: 0`, `forced: false`; `chatsy-data/` creado en el árbol extraído y vault preservado con `trust.strictMode === true`; **`%APPDATA%\ChatsyStudio\trusted-devices` no existía antes ni después** (`hostTrustedDevicesExists: false`; tampoco bajo el `APPDATA` aislado). Un primer intento cerrando a los 2 s del primer target (subventana aún inicializando) registró un `TypeError: Object has been destroyed` de `BrowserWindow` sin tocar vault/trusted-device; con 15 s de asentamiento no se reprodujo y el cierre terminó en código 0 (se documenta como carrera de cierre observada en la app empaquetada).
- **Histórico v0.3.1:** `C:\Azuara\Chatsy Studio\dist\CHATSY-STUDIO-0.3.1-win-x64-portable.zip` sigue con SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66` y SHA-512 `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`; no se tocó. La candidata no es un artefacto oficial y no debe distribuirse.
- **Cobertura documental:** detalle completo en `RELEASE_HYGIENE_REMEDIATION.md` §5.

## 6. Pruebas y comandos ejecutados

Ejecutado en `mission020b` (Windows x64, Node v26.15.1, pnpm 12.6.0, Vitest 5.1.2) el 2026-12-21:

```powershell
# Main dirigido (10 archivos)
pnpm exec vitest run --project main `
  src/main/services/credentials/__tests__ `
  src/main/core/application/__tests__/Application.shutdown.test.ts `
  src/main/core/preboot/__tests__/startupSequence.test.ts `
  src/main/core/preboot/__tests__/portableLayout.test.ts `
  src/main/core/paths/__tests__/pathRegistry.test.ts `
  src/main/services/__tests__/CopilotService.test.ts `
  src/main/services/remoteAccess/__tests__/deviceIdentity.test.ts `
  src/main/data/services/__tests__/PluginStorageService.test.ts

# Renderer dirigido (2 archivos)
pnpm exec vitest run --project renderer `
  src/renderer/components/credentials/__tests__/CredentialVaultPanel.test.tsx `
  src/renderer/pages/settings/GeneralSettings/__tests__/GeneralSettings.test.tsx

# Scripts dirigidos (4 archivos)
pnpm exec vitest run --project scripts `
  scripts/__tests__/release-hygiene.test.ts `
  scripts/__tests__/artifact-hygiene.test.ts `
  scripts/__tests__/desktop-packaging.test.ts `
  scripts/__tests__/chatsy-i18n-integrity.test.ts

pnpm typecheck:node
pnpm typecheck:web
pnpm build
pnpm chatsy:i18n:check
pnpm chatsy:hygiene:check
pnpm chatsy:version:check
pnpm chatsy:providers:check
pnpm exec oxlint --deny-warnings <archivos tocados>
pnpm exec oxfmt --check <archivos de código tocados>
```

| Comprobación | Resultado observado |
|---|---|
| Main dirigido (10 archivos) | **196 passed, 1 skipped, 0 failed** (skip preexistente `it.skipIf(windows)` en `deviceIdentity.test.ts`) |
| Renderer dirigido (2 archivos) | **46 passed, 0 failed** |
| Scripts dirigidos (4 archivos) | **22 passed, 0 failed** |
| `typecheck:node` / `typecheck:web` | exit 0, 0 errores |
| `pnpm build` | exit 0 (main, renderer, preload, utility-process, pi-acp) |
| `chatsy:i18n:check` | OK: renderer 7,905 claves; main 425 claves; placeholders/terminología/UTF-8 OK |
| `chatsy:hygiene:check` | OK: 10 archivos fuente empaquetados, 0 findings |
| `chatsy:version:check` / `chatsy:providers:check` | OK (0.3.1 stable; 71 proveedores) |
| Oxlint dirigido / Oxfmt check dirigido | 0 errores/warnings; formato correcto |

La matriz de pruebas y sondas A-01..A-09 está en `TRUSTED_DEVICE_REGRESSION_TESTS.md`; los límites de evidencia (protector simulado, campos físicos/Linux/Mac, G7, reauditoría) se mantienen explícitos.

**Remediación 024-E (rama `mission020b-024e-remediation`):** `trustedDevice.test.ts` incluye la regresión E20-01/TDA-02; se ejecutaron además `src/main/services/credentials/__tests__`, `Application.shutdown.test.ts` y `startupSequence.test.ts` (5 archivos, **56 passed**), `typecheck:node` y `typecheck:web` (exit 0), `oxlint --deny-warnings` y `oxfmt --check` dirigidos (OK). Sin push, release ni activación de updater.

**Remediación 024-F (rama `mission020b-024f-remediation`, commit `6f837eb5d7`):** F20-01 exige contraseña para `24h`/`7d` cuando `bootId` falta, es inválido o no puede leerse en el ancla o en la observación actual, sin excepción por uptime; una lectura fallida no se cachea como continuidad. Regresiones permanentes con ambos `bootId` nulos, solo el actual nulo, proveedor que lanza, `7d`, ancla protegida con `bootId` inválido y política conservada de `until_revoked`. Misma suite dirigida: **57 passed**; `typecheck:node`/`typecheck:web`, `oxlint --deny-warnings` y `oxfmt --check` en verde. Sin push, release ni activación de updater.

## 7. Commits locales y estado final del worktree

- `4cb197c621a8141aae36aa575321141d89bce80b` — `fix(security): remediate trusted-device audit findings and release hygiene`: implementación R-01..R-13, pruebas permanentes, higiene/empaquetado, i18n, documentos empaquetados y actualización de verdad de estado de documentos 020 existentes.
- `e4d4c08494` — `fix(security): require password after restart for timed trusted-device unlock (TDA-02)` en rama de remediación `mission020b-024e-remediation` (creada desde la candidata auditada `779df7aaa4`): `bootId` best-effort, rechazo `clock_restart` para `24h`/`7d`, regresiones E20-01/TDA-02 y actualización documental mínima.
- `6f837eb5d7` — `fix(security): fail closed for timed unlocks when boot identity is unverifiable (F20-01)` en rama `mission020b-024f-remediation` (creada desde la candidata 024-F `758da0758b`): `24h`/`7d` fallan cerrado sin `bootId` válido en ambas observaciones, sin cachear lecturas fallidas y con regresiones F20-01.
- Commit documental final de la rama (HEAD al cierre): agrega los cinco entregables nuevos de MISIÓN 020-B y `docs/chatsy/MISSION_020B_SHA256SUMS.txt`. Su hash no se incluye en su propio cuerpo; se reporta en la entrega final.
- Sin push, sin merge a main/OLA 0, sin release ni firma. Worktree limpio de cambios productivos no comprometidos.

## 8. Conclusión

La implementación candidata de MISIÓN 020-B está lista para reauditoría independiente (**READY FOR INDEPENDENT REAUDIT**): R-01..R-13 tienen implementación y pruebas permanentes, la candidata interna fue construida/validada sin tocar el histórico v0.3.1 y los límites no cubiertos se declaran honestamente. La integración, publicación, cierre de M-03, G7 y SEC-01..03 requieren auditoría independiente y gates del owner; no se declaran cerrados por esta misión.
