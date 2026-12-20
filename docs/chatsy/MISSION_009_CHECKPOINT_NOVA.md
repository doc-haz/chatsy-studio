# MISIÓN 009 — Checkpoint de avance (NOVA)

> Documento operativo de progreso. Actualizado por bloque para permitir reanudar
> sin repetir trabajo. Rama: `chatsy-development`. Base: `d357f507db`.

## Estado del bloque actual

- [FASE A] Inventario y preservación — COMPLETADA
- [FASE B] Auditoría independiente v0.2.0 — EN CURSO (código revisado; hallazgo F-01)
- [FASE C] Integración HOTFIX-001 — COMPLETADA (paridad upstream verificada; pruebas focalizadas 801/801)
- [FASE D] Pruebas y regresión — EN CURSO (batería main en ejecución)
- [FASE E] Validación real Command Code — PENDIENTE (documento)
- [FASE F] Consolidación y commit local — PENDIENTE

## Verificaciones independientes (2026-12-20)

- ZIP v0.2.0 vs `.portable-build/win-unpacked`: 1,401 archivos, 0 faltantes,
  0 discrepancias de tamaño, `SHA256SUMS.txt` interno idéntico (1,400 líneas).
- `check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`: exit 0
  (20,498 entradas asar, 432 licencias, 4,555 textos, 1,400 hashes, 14 marcadores ausentes).
- Sin rutas del desarrollador (`C:\Azuara`, `doc_haz`) en `src`, `scripts/chatsy`,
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
- **F-02 (LOW, abierto)**: `isValidCredentialBackup` no acota `N/r/p` como `isValidVaultFile`;
  un respaldo local manipulado podría causar consumo de memoria en `scrypt`.
- **F-03 (INFORMATIONAL)**: `writeExternalChecksums` lee el ZIP completo en memoria para SHA-512.
- **F-04 (INFORMATIONAL)**: `build-portable-zip.mjs` escribe ZIP/checksums externos antes de
  ejecutar el check de artefactos; si el check falla, los artefactos quedan en `dist/`.
- **F-05 (ambiental)**: `bash` ausente en Windows; pruebas `release-workflow` que lo invocan
  fallan por entorno, no por regresión.

## Estrategia de recuperación no destructiva

- Respaldo en scratchpad de: `git diff` completo + copias de los 3 archivos no rastreados.
- Sin `git reset`, `git clean`, `checkout` destructivo ni restauración masiva.
- Se preparará commit local nuevo con archivos explícitos (sin `git add -A`).

## Bitácora

- 2026-12-20: Fase A iniciada. Inventario, hashes y estado Git verificados.
