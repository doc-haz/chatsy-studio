# MISIÓN 009 — Checkpoint de avance (NOVA)

> Documento operativo de progreso. Actualizado por bloque para permitir reanudar
> sin repetir trabajo. Rama: `chatsy-development`. Base: `d357f507db`.

## Estado del bloque actual

- [FASE A] Inventario y preservación — COMPLETADA
- [FASE B] Auditoría independiente v0.2.0 — COMPLETADA (F-01/F-02/F-07 corregidos; F-03/F-04 informativos; F-05/F-06 ambientales)
- [FASE C] Integración HOTFIX-001 — COMPLETADA (paridad upstream verificada; pruebas focalizadas 801/801)
- [FASE D] Pruebas y regresión — COMPLETADA (ver AUDIT §9; solo fallos ambientales documentados)
- [FASE E] Validación real Command Code — COMPLETADA (documento `GOAT_LIVE_SMOKE_TEST.md`; LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED)
- [FASE F] Consolidación y commit local — COMPLETADA (commit `72a8a6772af3745ceeb4d379917fa8c8133a4435`; sin push)

## Verificaciones independientes (2026-12-20)

- ZIP v0.2.0 vs `.portable-build/win-unpacked`: 1,401 archivos, 0 faltantes,
  0 discrepancias de tamaño, `SHA256SUMS.txt` interno idéntico (1,400 líneas).
- `check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`: exit 0
  (20,498 entradas asar, 432 licencias, 4,555 textos, 1,400 hashes, 14 marcadores ausentes).
- Sin rutas del desarrollador (`<local-workspace>`, `doc_haz`) en `src`, `scripts/chatsy`,
  `packages/provider-registry`.
- HOTFIX-001 vs upstream `8d6f351` (PR #28652): paridad funcional exacta en 11 archivos;
  único extra local `conversationHeader.test.ts` (8 pruebas con reapertura SQLite).
- Suite focalizada HOTFIX: 6 archivos, 801 pruebas passed, 17.85 s, exit 0.

## Hallazgos

- **F-01 (HIGH, corregido)**: `app.notification.center.official.enabled` volvió a `true` en
  `preferenceSchemas.ts` al regenerar desde `target-key-definitions.json` (v0.1.2 solo parcheó
  el archivo generado). Rompía `cherryCloudIsolation.test.ts` y `preferenceSchemas.test.ts`.
  Corrección: `defaultValue: false` en `target-key-definitions.json` + regeneración; pruebas
  de aislamiento/default en verde (2 archivos, 12 pruebas).
- **F-02 (LOW, corregido)**: `isValidCredentialBackup` no acotaba `N/r/p` como `isValidVaultFile`;
  un respaldo local manipulado podría causar consumo de memoria en `scrypt`. Corregido con
  `isValidScryptParams` compartido + prueba.
- **F-03 (INFORMATIONAL)**: `writeExternalChecksums` lee el ZIP completo en memoria para SHA-512.
- **F-04 (INFORMATIONAL)**: `build-portable-zip.mjs` escribe ZIP/checksums externos antes de
  ejecutar el check de artefactos; si el check falla, los artefactos quedan en `dist/`.
- **F-05 (ambiental)**: `bash` ausente en Windows; pruebas `release-workflow` que lo invocan
  fallan por entorno, no por regresión.
- **F-06 (ambiental)**: `apiGateway/server.test.ts` 1 fallo por puerto 1001 ocupado por PID 4.
- **F-07 (MEDIUM, corregido)**: `ipc/handlers/app.ts` importaba `constants.ts` (efectos
  secundarios de Electron) y rompía la carga de `app.test.ts`; corregido usando el registro de
  rutas (`application.getPath('app.portable.root')`).

## Validación final (2026-12-20)

- `pnpm build` exit 0; `typecheck:node`/`typecheck:web` exit 0; `oxlint --deny-warnings` 0/0;
  `oxfmt --check` OK (10,896 archivos); `git diff --check` exit 0.
- Pruebas: HOTFIX 6/801; aislamiento+default 2/12; lote main 36 archivos 815/816 (1 ambiental
  F-06); vault 2/9; renderer 9/106; scripts 100 passed + 3 skipped + 13 ambientales F-05.
- Checks CHATSY: i18n (7,821/425), branding (46/19), providers, artifacts (20,498/432/4,555/
  1,400/14): OK.
- Commit local: `72a8a6772af3745ceeb4d379917fa8c8133a4435`; árbol de trabajo limpio; sin push.

## Estrategia de recuperación no destructiva

- Respaldo en scratchpad de: `git diff` completo + copias de los 3 archivos no rastreados.
- Sin `git reset`, `git clean`, `checkout` destructivo ni restauración masiva.
- Se preparará commit local nuevo con archivos explícitos (sin `git add -A`).

## Bitácora

- 2026-12-20: Fase A iniciada. Inventario, hashes y estado Git verificados.
