# MISIÓN 024-O5 — Cierre del último bloqueador G0 (`G0-B2 / B-09`)

**Base:** `83f7dd34e414ae3431c0f240b9f3bc4818e02ad7`
**Rama:** `mission024n-diesel-code-cli-boundary`
**Referencia:** `docs/chatsy/DICTAMEN_G0_MISSION_024O4_DIESEL.md`
**Alcance:** corrección exclusiva de `G0-B2 / B-09` y registro formal de la condición obligatoria de salida de `G2` y `G5`. **Cero cambios productivos.** Sin push, ZIP ni publicación. **Detenido antes de G1.**

## 1. Corrección aplicada

- `src/main/services/cliHost/__tests__/g0Mission024o1Migration.test.ts` (`B-09`): se importó `CLI_OWN_LOGIN_PROVIDER_ID` (`'cherry:cli-own-login'`) desde `@shared/types/codeCli` y se reemplazó el literal ficticio `'own-login'` tanto en el fixture (`claude-code`, `openai-codex`) como en las expectativas, conservando `null` para estado no disponible, la preservación de `claude-code.terminal`, `openai-codex`, `feature.api_gateway.enabled`, `app.language` y la idempotencia.

## 2. Condición obligatoria de salida de G2 y G5

Conforme a `DICTAMEN_G0_MISSION_024O4_DIESEL.md` §3 (`G0-B6 / B-05–B-12`):

- **La prueba con el binario nativo real de Claude (`B-12` / `024M-02`) es condición obligatoria de salida tanto de `G2` como de `G5`.** El probe Node simulado (`claudeProjectRedirectProbe.mjs`) no sustituye la verificación contra el ejecutable nativo real de Claude y no podrá usarse por sí solo para cerrar `G2` ni `G5` / `G22-01`.

## 3. Verificación reproducible (`--project main --maxWorkers=1`)

- **Suite G0:** `Test Files 4 failed | 1 passed (5)` · `Tests 28 failed | 6 passed (34)` · **0 skipped · 0 errores de colección** (`20.09s`).
  - Los 5 bloqueadores previamente resueltos (`G0-B1`, `G0-B3`, `G0-B4`, `G0-B5`, `G0-B6`) no fueron reabiertos ni modificados.
  - Los conteos se mantienen exactamente en **28 rojos legítimos / 6 verdes permitidos**.
- **Calidad:** `oxfmt --check` PASS · `oxlint --threads=2 --deny-warnings` 0 warnings / 0 errors · `pnpm typecheck:node` PASS · `pnpm typecheck:web` PASS · `git diff --check` PASS.
- **Log archivado:** `docs/chatsy/G0_MISSION_024O1_TEST_LOG.txt` (UTF-8 LF limpio).
- **Nota no bloqueante (024-O4 §5):** se deja intacto el documento histórico sellado `G0_MISSION_024O3_MAGNA_REMEDIATION.md` (dos espacios finales en líneas 3-4) para no ampliar alcance ni reescribir entregas cerradas; este entregable y el diff de `024-O5` pasan `git diff --check` con código `0`.
