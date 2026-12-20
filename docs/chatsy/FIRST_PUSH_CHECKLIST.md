# CHATSY STUDIO — First Push Checklist (sincronización inicial pública)

**Responsable:** NOVA · **Fecha:** 2026-12-20 · **Baseline local de referencia:** `chatsy-development` HEAD `223be73508` + commits de MISIÓN 013-C (ver entrega).
**Estado:** procedimiento histórico de MISIÓN 013-C (no ejecutado entonces). **Ejecutado con autorización expresa del propietario en MISIÓN 017 (2026-12-20)** — ver el registro siguiente y [OFFICIAL_REPOSITORY_LAUNCH.md](OFFICIAL_REPOSITORY_LAUNCH.md).
**Objetivo:** sincronizar por primera vez el código/documentación aprobados con `https://github.com/doc-haz/chatsy-studio` manteniendo **los cuatro workflows CHATSY inactivos**, sin releases/tags y sin exponer secretos, WIP ni trabajo de EXTRA/DIESEL.

> **Regla de oro:** si cualquier checkbox obligatorio no está verificado, **detener**. No usar `--force`, no saltar hooks, no deshabilitar protecciones, no publicar releases, no empujar tags.

> **Registro de ejecución — MISIÓN 017 (2026-12-20):** este checklist fue **ejecutado con
> autorización expresa del propietario** en un worktree aislado (`mission017-worktree`) usando la
> **opción B (historia preservada)** mediante fast-forward `21dd300ffb → 9db24b3f4c` sobre `main`,
> sin force-push ni tags. Antes del push se deshabilitó GitHub Actions (`enabled:false`), se
> verificaron 25/25 hashes de workflows en cuarentena, se saneó documentación y se creó un bundle de
> respaldo. Tras el push se verificó el árbol remoto, README/assets por HTTP 200 y 0 runs; se
> aplicaron protección de `main`, ruleset de tags `v*`, Issues y private vulnerability reporting.
> Se preparó el borrador pre-release v0.3.1 (id `490508611`, 12 assets `uploaded`, sin tag público).
> **Pendientes:** avatar/Social preview manuales, revisión legal N-07, validación física de EXTRA,
> decisión sobre rutas locales empaquetadas en `docs/NORTON_DETECTIONS.md` del ZIP validado, y todas
> las decisiones de activación del updater v0.3.2. Evidencia completa en
> [OFFICIAL_REPOSITORY_LAUNCH.md](OFFICIAL_REPOSITORY_LAUNCH.md). El texto original siguiente se
> conserva como procedimiento histórico.

---

## 0. Autorización y congelamiento

- [ ] Autorización escrita del propietario con fecha, rama/commit exacto aprobado, responsable de ejecución, ventana y confirmación explícita de que se permite el primer push (B-01).
- [ ] Decisión registrada sobre **historia pública** (B-02): (A) snapshot limpio/orphan recomendado o (B) historia completa auditada. Esta checklist asume (A) por defecto; si se elige (B), completar §2.1.
- [ ] Confirmar que EXTRA/DIESEL/MISIÓN 014-C no tienen trabajo en curso ni WIP sin commitear; coordinar freeze de rama y avisar que no habrá pushes concurrentes (B-23).
- [ ] Confirmar `HEAD` y árbol limpio:
  - [ ] `git branch --show-current` → `chatsy-development` (o rama aprobada).
  - [ ] `git rev-parse HEAD` → registrar `APPROVED_COMMIT`.
  - [ ] `git status --porcelain=v1` → **vacío** (sin archivos modificados/untracked). Si hay WIP ajeno, detener y coordinar; nunca incluir archivos ajenos.
  - [ ] `git log --oneline -10` → revisar que los commits incluidos sean los aprobados (misión 013 / EXTRA / DIESEL).
- [ ] Crear respaldo local/offline del repositorio antes de cualquier operación:
  - [ ] `git bundle create ../chatsy-pre-first-push-<fecha>.bundle --all` (fuera del repo; no commitear).
  - [ ] Registrar `APPROVED_COMMIT` y SHA-256 del bundle en bitácora privada.

## 1. Workspace, secretos y archivos prohibidos

- [ ] Verificar que no existan secretos/credenciales/datos personales en el árbol aprobado:
  - [ ] `git ls-files` revisado contra patrones de llaves/certificados: solo deben aparecer fixtures de prueba declarados (`src/main/services/__tests__/fixtures/self-signed-cert.pem` y `self-signed-key.pem`), nunca llaves productivas; **ninguna** llave privada Ed25519, PFX/P12, `.env`, `chatsy-data/`, logs, cache, `dist/`, `.portable-build/`, `node_modules/`, `out/` ni archivos temporales.
  - [ ] Ejecutar escáner de secretos (p. ej. `gitleaks detect --no-git` sobre árbol y `gitleaks detect` sobre historia si opción B) y revisar resultados; no ignorar hallazgos sin resolver.
  - [ ] Confirmar que no hay variables `CHERRY_CERT_*`, tokens CherryHQ, tokens Tencent/Sentry/Feishu/Anthropic/NPM, ni rutas personales en archivos versionados.
  - [ ] Confirmar que `docs/release/` no contiene llaves/certificados privados; que `docs/release/chatsy-release-public-key.pem` no se inventa (solo se añade cuando B-10 se ejecute con autorización).
  - [ ] Revisar que capturas/assets en `docs/assets/` son reales y aprobados; no incluir capturas con datos personales/credenciales (B-17).
- [ ] Verificar `.gitignore` cubre `dist/`, `.portable-build/`, `out/`, `node_modules/`, logs, `chatsy-data/`, archivos de evidencia temporal y llaves locales.
- [ ] Verificar LICENSE, THIRD_PARTY_NOTICES, LICENSES, PRIVACY y assets presentes según el árbol aprobado; considerar el aviso/URL de código fuente correspondiente antes de distribución pública (B-16/B-15).

## 2. Decisión de historia pública

### 2.1 Opción A (recomendada): snapshot limpio / orphan

> Motivo: evita exponer historial privado antiguo con WIP/licencias/fixtures/objetos que no han sido auditados; AGPL exige código fuente correspondiente del binario distribuido, no el historial completo de desarrollo. Conservar el historial privado como archivo/backup offline.

Procedimiento futuro (NO ejecutar en 013-C), a ejecutar por el propietario/operador autorizado en un clon limpio o rama temporal:

- [ ] Confirmar que el árbol de `APPROVED_COMMIT` es exactamente el que se desea publicar (revisar `git ls-tree -r --name-only APPROVED_COMMIT` y `git show APPROVED_COMMIT:README.md` etc.).
- [ ] Crear commit inicial limpio:
  - [ ] En un worktree/clon temporal, `git checkout --orphan public-initial-<fecha> APPROVED_COMMIT`, verificar `git diff --stat APPROVED_COMMIT` vacío (mismo árbol).
  - [ ] `git commit -m "chore: initial public synchronization snapshot (CHATSY STUDIO)"` (sin secretos; trailer/identidad del propietario; si se exige DCO, `-s`).
  - [ ] Registrar el nuevo hash y verificar que el árbol de archivos coincide exactamente con `APPROVED_COMMIT` (`git diff --stat APPROVED_COMMIT HEAD` vacío).
- [ ] Si el propietario exige conservar autores/fechas de commits selectivos, documentar alternativa aprobada; no improvisar filtrado sobre la historia privada sin auditoría.

### 2.2 Opción B: historia completa (solo si owner la aprueba)

- [ ] Auditoría de **toda** la historia: secretos, PII, credenciales antiguas, fixtures, archivos grandes/binarios, licencias, WIP y referencias a infraestructura CherryHQ.
- [ ] Si hay secretos históricos, **no** hacer push; evaluar `git filter-repo` con respaldo y revisión legal/seguridad; rotar cualquier credencial expuesta.
- [ ] Verificar tamaño (`git count-objects -vH`) y que no se superen límites de GitHub; revisar `git log --all --stat` con abogado/seguridad si aplica.

## 3. Verificación de workflows (mantener los 4 CHATSY inactivos)

- [ ] Confirmar que `.github/workflows/` contiene **únicamente** los 4 archivos CHATSY: `chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml`.
- [ ] Confirmar que los **25 workflows heredados** se encuentran en `.github/workflows-disabled/upstream/` con contenido íntegro y coincidencia con hashes del inventario ([DISABLED_WORKFLOWS_INVENTORY.md](DISABLED_WORKFLOWS_INVENTORY.md)); no hay copias activas en `.github/workflows/`.
- [ ] Verificar que los 4 CHATSY no usan secretos heredados CherryHQ; solo referencias `CHATSY_*`; actions externas fijadas por SHA; permisos mínimos; `chatsy-release` solo `workflow_dispatch` + Draft obligatorio; `chatsy-linux` solo `workflow_dispatch`; `chatsy-upstream-watch` solo lectura de código + issues:write condicional; `chatsy-ci` sin secretos.
- [ ] **Control obligatorio de inactividad:** antes del primer push, el propietario deshabilita Actions en el repositorio nuevo (Settings → Actions → General → Disable actions / política equivalente) o usa la variante aprobada de no incluir los 4 workflows activos en el envío inicial y activarlos en seguimiento revisado. **No hacer push con Actions habilitado si se requiere que los 4 sigan inactivos.**
- [ ] No configurar environment/secrets/variables que habiliten `chatsy-release` ni `CHATSY_SIGNING_ENABLED`/`CHATSY_MANIFEST_SIGNING_ENABLED` hasta la activación aprobada.
- [ ] Ejecutar validación local de YAML/JSON y revisar `chatsy-*.yml` con actionlint si está disponible (sin ejecutar workflows remotos). Confirmar que ningún workflow tiene `push` a tags para release ni `publish` automático.

## 4. Validaciones obligatorias antes del push (evidencia real)

Ejecutar en entorno autorizado (idealmente Ubuntu con Node 26.15.1 + pnpm 12.6.0 + bash/jq para suite completa; Windows local documentar fallos de entorno como tales) y guardar salida en bitácora privada **sin secretos**:

- [ ] `git status --porcelain=v1` vacío y `git rev-parse HEAD` = `APPROVED_COMMIT`.
- [ ] `pnpm install --frozen-lockfile` (Node 26.15.1; sin modificar lockfile/versionados; `git status` sigue limpio).
- [ ] `pnpm typecheck:node` y `pnpm typecheck:web`.
- [ ] `pnpm exec oxlint --deny-warnings`, `pnpm exec oxfmt --check .` y `git diff --check`.
- [ ] `pnpm chatsy:branding:check`, `pnpm chatsy:i18n:check`, `pnpm chatsy:providers:check`.
- [ ] `pnpm docs:check` (o scripts individuales de docsGovernance; enlace/estructura/frontmatter/notas/pairing/terminología/índice).
- [ ] `pnpm test` completo en entorno con bash/jq (los tests de scripts que requieren bash no son ejecutables en Windows sin Git Bash; no ocultar fallos de entorno, documentarlos). Al menos `pnpm exec vitest run --project scripts` en Linux/CI.
- [ ] `pnpm build` y, si se valida empaquetado: `pnpm chatsy:portable:build` + `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked` **solo si el propietario autoriza**; no commitear artefactos.
- [ ] Verificar que los resultados no introduzcan archivos nuevos/alteraciones (`git status` limpio al terminar).
- [ ] Registrar comando, entorno, fecha, resultado y fallos de entorno; no declarar pruebas que no se ejecutaron.

## 5. Configuración del repositorio público (antes del primer push)

- [ ] Confirmar/crear `https://github.com/doc-haz/chatsy-studio` como repositorio público solo con autorización (no cambiar visibilidad desde este procedimiento sin orden explícita) (B-03).
- [ ] Deshabilitar Actions a nivel repositorio antes de recibir commits (B-04).
- [ ] Configurar rama por defecto y protección de ramas: `main` y `chatsy-development` (o esquema aprobado); requerir PR/review del propietario; prohibir force-push y borrado; bloquear auto-merge si aplica; requerir status checks solo cuando se activen workflows (inicialmente no exigir checks inexistentes).
- [ ] Configurar tag protection `v*` y regla de no publicar releases/tags en el sync inicial (B-25).
- [ ] Activar Security Advisories privados, secret scanning + push protection, Dependabot alerts/updates, Dependency graph; verificar que Alertas no exponen secretos.
- [ ] Revisar CODEOWNERS (`@doc-haz`) y que el propietario tenga 2FA/MFA; revisar colaboradores/teams (mínimo privilegio).
- [ ] Subir manualmente avatar (`resources/chatsy-branding/generated/png/icon-1024.png` oficial) y Social Preview (`docs/assets/social-preview.png`) solo tras aprobación; descripción/topics del repo alineados a CHATSY STUDIO (sin enlaces Cherry comerciales) (B-17).
- [ ] Verificar que `origin`/URL de destino sea exactamente el repositorio autorizado y no un fork/cuenta equivocada.

## 6. Procedimiento de push inicial (solo tras aprobación; no ejecutado en 013-C)

> Si se elige opción A, usar el commit del snapshot limpio generado en §2.1. Nunca usar `--mirror`, `--all`, `--tags` ni `--force`.

1. [ ] Confirmar que el remoto público autorizado no contiene commits inesperados (`git ls-remote <remote-url>` si es público/vacío; confirmar con owner; no usar credenciales personales en scripts/logs).
2. [ ] Verificar que no se empujan tags: usar solo refspec explícito de rama aprobada, p. ej.:
   - `git push --atomic <remote-url> <approved-commit>:refs/heads/chatsy-development` (o `main` según decisión del owner).
   - No usar `--tags`; no crear release; no activar Actions.
3. [ ] Si se requiere también `main` como rama por defecto, push explícito de la misma referencia aprobada (`<approved-commit>:refs/heads/main`) solo si el owner lo indicó y la protección lo permite; documentar decisión.
4. [ ] Verificar salida del push: sin tags nuevos, sin workflows ejecutados, sin releases, sin ramas inesperadas.

## 7. Verificación posterior al push (owner/operador autorizado)

- [ ] Clonar el repo público en directorio limpio y verificar:
  - [ ] `git rev-parse HEAD` coincide con el commit aprobado.
  - [ ] `git diff --stat` contra el árbol local aprobado vacío (si snapshot) o `git rev-parse tree` idéntico al commit aprobado.
  - [ ] `.github/workflows/` contiene solo los 4 CHATSY; `.github/workflows-disabled/upstream/` contiene los 25 con hashes coincidentes.
  - [ ] No hay workflows ejecutados ni pendientes (Actions sigue deshabilitado; confirmar con el owner).
  - [ ] No hay Releases, tags `v*`, assets ni secretos expuestos.
  - [ ] Archivos `LICENSE`, `THIRD_PARTY_NOTICES.md`, `LICENSES.md`, `PRIVACY.md`, `SECURITY.md`, docs y assets están presentes y legibles.
  - [ ] Escaneo de secretos del remoto/clon limpio (historia incluida según opción elegida) sin hallazgos.
- [ ] Verificar settings del repo (branch protection, social preview, advisories, Dependabot) y que Actions sigue deshabilitado hasta decisión de B-06.
- [ ] Registrar en bitácora: fecha, operador, commit empujado, URL, verificación, incidencias. No publicar announcements/releases todavía.

## 8. Plan de contingencia si algo falla

- [ ] Si se expuso un secreto/credencial: detener, rotar/revocar inmediatamente (ver `SIGNING_AND_KEY_MANAGEMENT.md`), contactar al owner; evaluar hacer privado el repo solo con autorización del owner y soporte de GitHub; no reescribir historia pública sin aprobación.
- [ ] Si se activó un workflow inesperadamente: no publicar; desactivarlo en GitHub Actions/Settings; registrar evento; no usar sus artefactos/secretos hasta revisión.
- [ ] Si el árbol público difiere del aprobado: detener, comparar hashes, no force-push; preparar corrección aprobada por owner.
- [ ] Si el push contiene WIP de EXTRA/DIESEL: no continuar; coordinar contención con propietario y responsables.

## 9. Criterios de salida del primer sync

- [ ] Repo público con árbol aprobado, sin secretos, sin releases/tags, sin workflows activos.
- [ ] 25 workflows heredados preservados deshabilitados; 4 CHATSY inactivos.
- [ ] PROTECCIONES activadas; advisors/Dependabot/secret scanning activos.
- [ ] Bitácora y evidencia de validaciones entregada al propietario.
- [ ] Autorización posterior necesaria para activar cualquier workflow, release o Native Updater (B-06/B-14/B-24/B-25).

---

## Referencias

- [OWNER_BLOCKERS_MATRIX.md](OWNER_BLOCKERS_MATRIX.md) — bloqueadores/decisiones; B-01..B-25.
- [DISABLED_WORKFLOWS_INVENTORY.md](DISABLED_WORKFLOWS_INVENTORY.md) — 25 workflows deshabilitados verificados.
- [WORKFLOW_AUDIT_NOVA.md](WORKFLOW_AUDIT_NOVA.md) — riesgos, secretos/infra heredados y controles de los 4 workflows.
- [SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md) — ceremonia/custodia/rotación/revocación Ed25519 y Authenticode.
- [NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md) — contratos del updater (no implementado).
- [../DISTRIBUTION.md](../DISTRIBUTION.md) — distribución pública sin credenciales privadas.
- [REPOSITORY_RELEASE_READINESS.md](REPOSITORY_RELEASE_READINESS.md) — informe de preparación y validaciones de MISIÓN 013-C.
