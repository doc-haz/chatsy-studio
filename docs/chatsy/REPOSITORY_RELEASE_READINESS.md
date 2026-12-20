# CHATSY STUDIO — Repository Release Readiness (MISIÓN 013-C)

**Responsable:** NOVA (Arquitecto de Software Senior, Ingeniero de Integración y Auditor de Seguridad)  
**Fecha:** 2026-12-20  
**Baseline verificado:** rama `chatsy-development`, HEAD `223be73508` (`release(chatsy): v0.2.4 DIESEL F-01..F-06 hardening and portable validation`), árbol limpio al inicio de la misión.  
**Estado:** preparación local completada para **futura** sincronización controlada; **sin `git push`, sin publicación de releases, sin cambio de visibilidad y sin activar workflows**. Esperando autorización expresa del propietario.

**Documentos de esta misión:** [SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md) · [FIRST_PUSH_CHECKLIST.md](FIRST_PUSH_CHECKLIST.md) · [OWNER_BLOCKERS_MATRIX.md](OWNER_BLOCKERS_MATRIX.md) · [DISABLED_WORKFLOWS_INVENTORY.md](DISABLED_WORKFLOWS_INVENTORY.md) · [NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md) (actualizado) · [MISSION_013C_CHECKPOINT_NOVA.md](MISSION_013C_CHECKPOINT_NOVA.md) (checkpoint por bloques).

> **Resumen ejecutivo:** los 25 workflows heredados de Cherry Studio quedaron **deshabilitados localmente** (movidos con `git mv` a `.github/workflows-disabled/upstream/`, contenido e historial preservados); los cuatro workflows CHATSY permanecen en `.github/workflows/` pero **inactivos/no ejecutados**. Se revisaron triggers, permisos, secretos, pins de acciones y referencias; se añadió fallback público verificado para advisories upstream; se actualizó el workflow de release al hook `win-sign.js` v0.2.4. Se diseñó la ceremonia/custodia/rotación/revocación de llaves Ed25519 y se investigaron alternativas/costos Authenticode sin contratar ni generar llaves productivas. La especificación Native Updater incorpora los hallazgos DIESEL. Se identificaron asuntos legales/AGPL que requieren revisión jurídica. Nada remoto fue ejecutado.

---

## 1. Progreso por bloques y archivos producidos

| Bloque | Estado | Resultado principal |
|---|---|---|
| B0 — Verificación inicial / reanudación | Completado | HEAD `223be73508`, árbol limpio, sin procesos pendientes, sin trabajo parcial 013-C; `DIESEL_AUDIT_V023.md` §7 / `DIESEL_AUDIT_V024.md` y `DIESEL_FINDINGS_RESOLUTION.md` revisados |
| B1 — Deshabilitar 25 workflows heredados | Completado | 25 `git mv` a `.github/workflows-disabled/upstream/`; `DISABLED_WORKFLOWS_INVENTORY.md`; `.github/workflows-disabled/README.md`; `WORKFLOW_AUDIT_NOVA.md` actualizado; 4 workflows CHATSY intactos y no ejecutados |
| B2 — Auditoría de referencias/permisos/secretos/triggers/acciones/advisories | Completado | Pins SHA verificados contra tags; secretos activos solo `CHATSY_*`; referencias de lectura de tests actualizadas; endpoint público de advisories verificado; fallback añadido a `chatsy-upstream-watch.yml`; `chatsy-release.yml` alineado con `win-sign.js` v0.2.4 |
| B3 — Gestión de llaves + Authenticode | Completado (diseño/investigación, sin contratar/generar) | `SIGNING_AND_KEY_MANAGEMENT.md` con separación de roles, ceremonia/custodia/rotación/revocación Ed25519, matriz de opciones/costos Authenticode con fuentes 2026-12-20 |
| B4 — Hallazgos DIESEL → Native Updater | Completado | `NATIVE_UPDATER_SPEC.md` actualizado a baseline v0.2.4: transacción de árbol completo, journal durable, recuperación, rollback verificable, health check, chatsy-data, rechazo symlinks/reparse, Windows/POSIX, manifiestos firmados, anti-downgrade, canales, SSD/USB, independencia de letra de unidad, límites de primitivas v0.2.3/v0.2.4 y pruebas DIESEL |
| B5 — Revisión legal/AGPL/atribuciones | Completado (identificación para abogado; no asesoría legal) | §7 de este informe; referencias a `LICENSE`, `THIRD_PARTY_NOTICES.md`, `LICENSES.md`, `PRIVACY.md`, `docs/chatsy/IDENTITY.md` y verificación del ZIP v0.2.4 |
| B6 — Procedimiento de primer push y matriz owner | Completado | `FIRST_PUSH_CHECKLIST.md` y `OWNER_BLOCKERS_MATRIX.md` (B-01..B-25, D-01..D-08, estado actualizado R-01..R-12) |
| B7 — Validaciones finales y cierre | Completado localmente | Validaciones abajo; sin builds/tests completos/remotos; sin push/releases/activación |

Checkpoint persistente por bloque: [MISSION_013C_CHECKPOINT_NOVA.md](MISSION_013C_CHECKPOINT_NOVA.md).

---

## 2. Auditoría de workflows, permisos, secretos, triggers y acciones

### 2.1 25 workflows heredados — deshabilitados localmente

- Inventario completo con rutas, disparadores, secretos/infraestructura y riesgos: [DISABLED_WORKFLOWS_INVENTORY.md](DISABLED_WORKFLOWS_INVENTORY.md).
- Método: `git mv` de cada archivo desde `.github/workflows/` a `.github/workflows-disabled/upstream/`; contenido byte a byte preservado; hashes SHA-256 listados en el inventario; historial Git sigue el rename. GitHub Actions solo descubre archivos directamente en `.github/workflows/` con extensión `.yml`/`.yaml`; la carpeta `workflows-disabled` queda inerte.
- Verificación: `.github/workflows/` contiene ahora solo los 4 `chatsy-*.yml`; `.github/workflows-disabled/upstream/` contiene 25 archivos con hashes coincidentes.
- Advertencia preservada: no copiar de vuelta a `.github/workflows/` sin autorización del propietario; nunca configurar secretos/infra CherryHQ/Tencent/Sentry/Feishu/NPM/Apple/GitCode/Anthropic en CHATSY.
- Referencias actualizadas: 15 archivos de tests heredados en `scripts/**/__tests__` que leían workflows por ruta fija ahora leen desde `.github/workflows-disabled/upstream/`; no se modificó lógica productiva, ni fixtures temporales, ni aserciones de contenido. Referencias residuales documentadas abajo (B-07).

### 2.2 Cuatro workflows CHATSY (inactivos)

| Workflow | Triggers | Permisos | Secretos/vars | Riesgo publicador | Estado |
|---|---|---|---|---|---|
| `chatsy-ci.yml` | `pull_request` (`chatsy-development`,`main`), `push` (`chatsy-development`), `workflow_dispatch` | Top `contents: read` | Ninguno | Bajo; valida docs/branding/i18n/providers + tests Ubuntu + build Windows portable y sube artefacto sin secretos | En repo, **no ejecutado/activado** |
| `chatsy-linux.yml` | Solo `workflow_dispatch` | Top `contents: read` | Ninguno | Bajo; artefactos marcados **UNVALIDATED**; no publica | En repo, **no ejecutado/activado**; Linux sigue pendiente C-01 |
| `chatsy-release.yml` | Solo `workflow_dispatch`; input `draft` debe ser `true` (cualquier `false` falla) | Top `contents: read`; job publish `contents: write`; environment `chatsy-release` | `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64`, `CHATSY_WIN_CERT_PFX_BASE64`/`CHATSY_WIN_CERT_PASSWORD` o HSM `CHATSY_WIN_CERT_PATH`/`_KEY`/`_CSP`; vars `CHATSY_MANIFEST_SIGNING_ENABLED`, `CHATSY_MANIFEST_KEY_ID`, `CHATSY_SIGNING_ENABLED`, `CHATSY_STABLE_RELEASE_READY` | Alto si se activara sin revisión; mitigado: solo Draft, Stable bloqueado sin firma Ed25519 + Authenticode + vars, sin auto-publicación, environment protegido | En repo, **no ejecutado/activado** |
| `chatsy-upstream-watch.yml` | `schedule` semanal (lunes 14:00 UTC), `workflow_dispatch` | Top `contents: read`, `issues: write`; job solo si `github.repository == 'doc-haz/chatsy-studio'` | `GITHUB_TOKEN` built-in; sin secretos externos | Bajo/medio: solo informa novedades relevantes creando Issue; no modifica código, no hace PR/merge/push; fallback público sin auth para advisories | En repo, **no ejecutado/activado** |

- **Verificación de acciones externas:** las 6 acciones usadas por los 4 workflows están fijadas a SHA completo y cada pin se contrastó con su tag (`git ls-remote` 2026-12-20): `actions/checkout` v7, `actions/setup-node` v7, `pnpm/action-setup` v5, `actions/cache` v6, `actions/upload-artifact` v7, `actions/download-artifact` v8. Sin acciones sin fijar.
- **Secretos heredados en workflows activos:** 0 referencias a `CHERRY_*`, `TOKEN_GITHUB_WRITE`, `NPM_TOKEN`, `TENCENT_*`, `SENTRY_*`, `FEISHU_*`, `ANTHROPIC_*`, `CSC_*`, `APPLE_*`, `GITCODE_*`, `WEBSITE_DOCS_*` en `.github/workflows/chatsy-*.yml`.
- **Alineación `chatsy-release.yml` con v0.2.4:** el paso de firma ahora activa `CHATSY_SIGNING_ENABLED=true` y pasa secretos PFX o HSM con nombres CHATSY al hook `scripts/packaging/win-sign.js` (que ya los consume y verifica `Get-AuthenticodeSignature Valid`); ya no depende de `WIN_SIGN`/variables Cherry; el preflight exige firma Ed25519 del manifiesto y `docs/release/chatsy-release-public-key.pem` (ausente hasta ceremonia de llaves).

### 2.3 Referencias y deuda residual

- **Tests actualizados** (solo lectura de archivo, sin cambiar aserciones): `scripts/e2e/ondemand/__tests__/workflow.test.ts`, `scripts/e2e/regression/__tests__/{cases,dispatchIdentity,reportBundle}.test.ts`, `scripts/__tests__/{backport-release-fixes,ciCancellation,gitcode-sync,package-release-freshness,release-baseline,release-performance,release-tool-preparation,release-workflow,sentry-build,changeset-policy,validationWorkflow}.test.ts` (los dos últimos ajustan `workflowRoot`/ruta a `workflows-disabled/upstream`; fixtures temporales quedan intactos).
- **Referencias actualizadas adicionalmente:** 14 archivos `.agents/notes` EN/ZH (24 enlaces históricos) apuntan a `.github/workflows-disabled/upstream/` y sus `.i18n.yaml` fueron regenerados (pairing 489 pares OK); `docs/dev/contrib/release-workflow.md` actualizó sus 10 rutas `sources:` a la carpeta deshabilitada; `docs/dev/sources-index.json` y `docs/dev/README.md` fueron regenerados con `gen-doc-index.ts` (check OK).
- **Referencias residuales (no tocadas)**: `scripts/release/validate-release-state.js:102` (script de release heredado no usado por CHATSY; decidir retiro/actualización); ejecución histórica de `docs/dev/contrib/release-workflow.md` (runbook upstream en CherryHQ; fuentes actualizadas, texto histórico no reescrito), `.github/actionlint.yaml` (config con paths de workflows movidos; no lo usan los workflows CHATSY), READMEs de `scripts/e2e/ondemand/` y `scripts/validation/` (documentación heredada). No son workflows activos; documentados en B-07.
- **Pruebas de scripts tras la cuarentena:** en Windows sin `bash`/`jq` en PATH, 6 archivos de test pasaron y 4 fallaron exclusivamente con `spawnSync bash ENOENT` (entorno preexistente, no rutas faltantes); en `release-workflow.test.ts` filtro `release workflow gates` 19 passed / 11 failed solo por `bash ENOENT`. No se observaron `ENOENT` de archivos de workflow tras actualizar rutas. La suite completa debe ejecutarse en Linux/CI con bash/jq antes del primer push (B-07/B-22); no se declara ejecutada.

### 2.4 Mecanismos de consulta de advisories upstream — verificación

- **Verificado 2026-12-20 (sin autenticación):** `GET https://api.github.com/repos/CherryHQ/cherry-studio/security-advisories?state=published&per_page=100` → **HTTP 200**, 4 advisories críticos (los mismos GHSA-2025 registrados en `UPSTREAM_AUDIT_001.md`; publicados 2025, corregidos antes de 1.6.4/1.5.2/1.5.1, anteriores a la base 2.2.8).
- **Permisos en GitHub Actions:** no se pudo validar `GITHUB_TOKEN` localmente; `chatsy-upstream-watch.yml` usa `gh api` con token y, si falla, **fallback con `curl` sin autenticación** al endpoint público; si ambos fallan marca `ADVISORIES_STATUS=unavailable` y **nunca** asume “0 advisories”; el reporte indica revisión manual (`https://github.com/CherryHQ/cherry-studio/security/advisories`).
- El JSON se valida como array antes de confiar en el conteo; el workflow solo crea Issue si detecta novedad relevante (release/tag semver mayor, advisory o `force_report`); no modifica código, no hace merge/PR/push. Se mantiene inactivo. Tras futura activación, el propietario debe ejecutar un `workflow_dispatch` de prueba y confirmar el fallback (B-08).
- **Observación de seguridad:** los 4 advisories históricos corresponden a versiones antiguas; la base 2.2.8/v0.2.4 incluye endurecimientos de protocolo/MCP documentados en `docs/chatsy/SECURITY.md` y validaciones v0.2.x; los riesgos residuales A-06/B-01/B-02 siguen rastreados en `SECURITY.md`. No hay advisories nuevos publicados al 2026-12-20 en la consulta.

---

## 3. Firma y gestión de llaves (resumen de `SIGNING_AND_KEY_MANAGEMENT.md`)

- **Separación formal:** firma Ed25519 de manifiesto/descriptor (autenticidad del manifiesto) ≠ SHA-256/SHA-512 (integridad, sin secreto) ≠ Authenticode Windows (identidad publisher PE + timestamp). La verificación en app sigue la cadena descriptor firmado → manifiesto firmado → hash/tamaño → extracción segura → Authenticode `Valid` (Stable Windows) → swap. Detalle y matriz en [SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md) §2.
- **Diseño Ed25519:** primaria operativa (`chatsy-<año>-primary`, secreto solo en environment `chatsy-release`, pública fijada en app/repo), llave offline de recuperación (`chatsy-<año>-recovery`) para rotación/revocación de emergencia, llaves anteriores archivadas y `dev/test` efímeras no productivas. Formato: Ed25519 `node:crypto`, firma desacoplada `.sig.json` sobre bytes exactos del JSON; pública SPKI PEM; privada PKCS#8 PEM base64. Procedimiento de ceremonia offline, doble respaldo cifrado, prueba de restauración, rotación con cadena de confianza, revocación y respuesta a incidentes documentado en §3 de ese documento.
- **Estado real:** **no existe** `docs/release/chatsy-release-public-key.pem`, no hay llaves productivas ni secretos de firma configurados; los únicos `.pem` versionados son fixtures de prueba (`self-signed-cert.pem`/`self-signed-key.pem`), nunca usables en releases. No se generó ninguna llave en esta misión.
- **`win-sign.js` v0.2.4:** ya soporta `CHATSY_SIGNING_ENABLED=true` con PFX (`CHATSY_WIN_CERT_PFX_BASE64` + password, temporal en `os.tmpdir` con limpieza) o HSM (`CHATSY_WIN_CERT_PATH/KEY/CSP`), `signtool` sha256/timestamp, verificación `Get-AuthenticodeSignature Valid`, omisión de binarios upstream-signed válidos y caché opcional; sigue requiriendo certificado/secretos reales (A-02 abierto). `chatsy-release.yml` alineado y no activo.

### 3.1 Authenticode — alternativas y costos investigados (sin contratar)

| Opción | Referencia pública 2026-12-20 | Elegibilidad/condiciones | Evaluación |
|---|---|---|---|
| **Azure Artifact Signing** (ex Trusted Signing) | ≈ **US$9.99/mes** (Microsoft Learn); requiere suscripción Azure pagada, sin free/trial/sponsored; SKU/cuotas a confirmar en pricing oficial | Organizaciones EE.UU./Canadá/UE/UK; individuos solo EE.UU./Canadá; validación de identidad; certificados gestionados; FIPS 140-3 L3; no EV; sin token físico | Menor fricción/costo si la entidad califica; **verificar jurisdicción del propietario (p. ej. México podría no calificar como organización/individuo)**; confirmar cuota/SKU y facturación no prorrateada |
| **SignPath Foundation** | **US$0** para OSS que califique (suscripción gratuita) | Licencia OSI sin dual-licensing comercial ni componentes propietarios, mantenido, ya liberado, política de firma pública, roles/MFA/aprobación manual; certificado emitido a nombre de **SignPath Foundation**, no CHATSY STUDIO; aceptación discrecional | Única opción $0; evaluar después de liberación pública y requisitos; tradeoff de publisher y control; no asumir aceptación |
| **OV tradicional + cloud HSM/token** | Microsoft Learn ~**US$150–300/año**; p. ej. SSL.com eSigner desde **$20/mes o $180/año** tier bajo (1 credencial, 20 firmas/mes o 240/año, 30 días prueba; certificado aparte); tope de certificado **458 días** (CA/B) → reemisión frecuente | Validación identidad; HSM/token/cloud obligatorio desde 2023; cloud evita token USB en GitHub-hosted; DigiCert KeyLocker limita 1,000 firmas/certificado y 1 firmante; certificado + suscripción | Opción realista si Azure no califica y se requiere publisher propio; presupuestar certificado + suscripción + reemisiones; medir firmas/build (~238 PE candidatos, 109 exe/110 dll/19 node; hook salta algunos upstream-signed) |
| **EV** | **US$400+/año** + HSM/cloud | Validación más estricta | **No evita SmartScreen desde 2024**; solo si requisito enterprise; no recomendado solo por SmartScreen |
| **Microsoft Store MSIX** | Firma Store gratuita | Requiere publicar en Store | Contradice ALWAYS PORTABLE/ZIP; descartado para v1.0.0 |
| **Autofirmado** | $0 | Solo dev/test | Prohibido para distribución/Stable |

- **Recomendación:** decidir según jurisdicción/elegibilidad y presupuesto (B-11 del `OWNER_BLOCKERS_MATRIX.md`): Azure si califica; SignPath Foundation si el owner acepta publisher/condiciones; OV+cloud HSM si se requiere publisher propio; EV solo si requisito. **No se contrató nada, no se creó cuenta ni se pagó.** Fuentes y URLs en `SIGNING_AND_KEY_MANAGEMENT.md` §8 (verificadas 2026-12-20; precios dinámicos no vinculantes).

---

## 4. Native Updater — hallazgos DIESEL incorporados a `NATIVE_UPDATER_SPEC.md`

Se actualizó [NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md) (sin implementar el actualizador; `CHATSY_APP_UPDATES_ENABLED=false`) con:

- **Baseline v0.2.4 y límites de primitivas** (`fs.ts`/`restorePromotion.ts`/`LegacyBackupManager.ts`/`dataReset.ts`/bóveda): `prepareAtomicWrite` solo archivos pequeños, no ACL/xattrs/owner, sigue symlinks vía `resolveWriteTarget`; `atomicWriteIfUnchanged` no es CAS (TOCTOU); streams no heredan modo/symlink; `fsyncDirectoryOf` mejor esfuerzo y `fsyncDir` no-op Windows; `renameDurable` privado; `restorePromotion` no reutilizable fuera de dominio; `LegacyBackupManager` no es motor de backup completo; cuarentena `restore-staging.corrupt-*` no debe usarse para limpiar updater y retención no borra backups/rollbacks referenciados. Se requiere `DurableFileSystem`/`UpdaterBackupService` propios (DIESEL_AUDIT_V023 §7).
- **Transacción de árbol completo:** inventario app-owned verificable (baseline `SHA256SUMS.txt` interno/excluir `chatsy-data`), archivos desconocidos preservados/colisión aborta, staging same-volume, helper fuera del árbol reemplazado, swap completo, verificación estructural, sin mezcla de versiones.
- **Journal persistente y recuperación:** escritura durable explícita con `FlushFileBuffers`/fsync + verificación read-back + rename atómico con reintentos; journal versionado con `transactionId`, nonce, generación, hashes, rutas relativas; toda transición irreversible journalizada antes; recuperación idempotente en arranque/helper; journal corrupto se preserva/cuarentena sin borrar única copia; `recovery-required` fail-closed.
- **Rollback verificable + health check:** rollback tree completo con manifiesto de hashes/modos y verificación antes de restaurar; health check no confirma hasta DB/migraciones/servicios/window listos; timeout/crash revierte; marker corrupto se ignora; no loop infinito; restaura backup solo si migración; datos nuevos pos-migración se preservan en `recovery` (nunca borrado silencioso).
- **Protección `chatsy-data`:** backup automático separado con snapshot consistente, manifiesto por archivo + hashes, verificación completa, marca de finalización, espacio/margen, falla = aborta antes de tocar datos; retención state-aware; bóveda/backups cifrados independientes.
- **Rechazo de symlinks/puntos de reanálisis/TOCTOU:** inspección `lstat`/atributos `FILE_ATTRIBUTE_REPARSE_POINT`, rechazo de symlinks, junctions, mount points, hardlinks, dispositivos/FIFO, rutas absolutas/`..`/NUL/UNC/reservadas; sin `resolveWriteTarget` en rutas updater; revalidación antes de swap/cleanup; cleanup no sigue enlaces; ZIP/TAR rechazan enlaces/path traversal/zip bomb/permisos setuid; TAR.GZ Linux sin symlinks en árbol app-owned (excepción solo owner-approved con allowlist interno).
- **Windows vs POSIX:** sección explícita de durabilidad/locks/case/reservadas/long paths/reparse/Authenticode vs fsync de directorio, modos/exec bits, umask, symlinks/hardlinks, rename sin cruce de dispositivo, TAR.GZ; Windows sin `fsyncDir`; reintentos EPERM/EBUSY por antivirus/indexer; POSIX requiere validación Linux real.
- **Manifiestos firmados:** contrato Ed25519, `keyId` pinneado/revocación, verificación descriptor+manifiesto, hashes/tamaño, HTTPS, límites, vectores de ataque DIESEL (firma ausente/inválida, keyId desconocido/revocado, hash/size mismatch, HTTP redirect, traversal, zip bomb, downgrade, canal incorrecto, Stable sin Authenticode) — enlazado a `SIGNING_AND_KEY_MANAGEMENT.md`.
- **Anti-downgrade:** `maxHealthyVersion`/high-water persistente en `chatsy-data/updates/state.json`; rechazo de candidato ≤ versión actual/marca alta; replay de manifiesto viejo firmado rechazado; estado corrupto fail-closed; downgrade solo manual fuera del updater con advertencia.
- **Canales Stable/Beta/Dev:** separación estricta de descriptor/manifiesto/canal/versionado, staging no reutilizado entre canales, cambio explícito sin downgrade automático, Stable solo sin prerelease y con Authenticode/Ed25519/gates; Beta/RC `-beta.N`/`-rc.N`; Dev `-dev.N`.
- **SSD/USB e independencia de letra:** todo relativo (nunca letra/unidad/absolutas persistidas), reconstrucción de raíz desde ejecutable actual, mismo volumen, sin `%TEMP%`/`/tmp`; límites FAT32/exFAT/NTFS/ReFS/POSIX; desconexión USB a mitad de descarga/swap/recuperación; cambio de letra/renombrado entre transacción y recuperación; sin admin/Registro/servicios; bloqueos AV como entorno recuperable.
- **Pruebas:** criterios 11.1-11.3 incluyen las 10 pruebas adicionales obligatorias DIESEL (inventario/desconocidos, swap+rollback, helper externo/health, symlinks/reparse/re-point TOCTOU, backup/migración/retención, terminación en cada estado/recuperación, TAR.GZ modos/symlinks, unidad/renombrado/Unicode/long paths, case-insensitive/FAT32/exFAT, vectores de seguridad).
- **Condiciones DIESEL:** v0.2.3 §7 aprobó iniciar ingeniería tras cerrar bloqueadores; DIESEL_AUDIT_V024 `APPROVED WITH CONDITIONS` para empezar detrás de flag falsa y sin release público; F-04 POSIX/Linux real sigue pendiente (C-01) y `CHATSY_APP_UPDATES_ENABLED=false`. Todo el detalle/mapa DIESEL está en `NATIVE_UPDATER_SPEC.md` §13.

---

## 5. Verificación de cumplimiento de restricciones 013-C

- [x] No se generó ni almacenó llave privada productiva, certificado ni secreto; no se ejecutó ceremonia.
- [x] No se incorporaron secretos al repositorio; escaneo de archivos versionados (`git ls-files`) solo muestra fixtures de test `self-signed-*` (declarados no productivos); sin `docs/release/chatsy-release-public-key.pem`.
- [x] No se activaron workflows; los 4 CHATSY están en repo pero no ejecutados; los 25 heredados están movidos a carpeta inerte.
- [x] No se realizó `git push`, release, tag ni cambio de visibilidad; sin contratos/servicios.
- [x] No se modificó código productivo bajo responsabilidad de EXTRA (solo tests de lectura de workflows heredados actualizados a la ruta deshabilitada, workflows/infra/docs; `src/**` intacto).
- [x] No se amplió el alcance congelado v1.0.0 (solo preparación documental/infra).
- [x] No se interfirió con EXTRA/DIESEL/MISIÓN 014-C (árbol limpio al inicio; lecturas externas en solo lectura; commits aislados).
- [x] AGPL/atribuciones preservadas; sin cambios a `LICENSE`, `THIRD_PARTY_NOTICES.md`, `LICENSES.md`, `PRIVACY.md`, `docs/chatsy/IDENTITY.md` ni artefactos históricos.

---

## 6. Validaciones ejecutadas (evidencia real)

| Validación | Método/comando (entorno Node 26.15.1 / Git Bash vía fnm cuando aplica) | Resultado |
|---|---|---|
| Estado inicial | `git rev-parse HEAD`, `git branch --show-current`, `git status --porcelain` (individual) | `223be73508`, `chatsy-development`, árbol limpio; sin procesos activos pendientes; sin trabajo parcial 013-C |
| Cuarentena de workflows | `git mv` de 25 heredados; `dir .github\workflows` vs `.github\workflows-disabled\upstream` | 4 CHATSY en `.github/workflows`; 25 heredados en disabled; hashes SHA-256 del inventario contrastados 25/25 OK |
| Auditoría estática de workflows CHATSY | Script Node/YAML sobre los 4 `chatsy-*.yml` | Triggers/permisos/secretos revisados; solo `CHATSY_*`; 0 secretos CherryHQ; 6 actions SHA-pinned |
| Pins de acciones | `git ls-remote` público 2026-12-20 para `actions/checkout v7`, `setup-node v7`, `pnpm/action-setup v5`, `cache v6`, `upload-artifact v7`, `download-artifact v8` | 6/6 SHA coinciden con tag |
| Advisories upstream | `curl` público a `/repos/CherryHQ/cherry-studio/security-advisories?state=published&per_page=100` | HTTP 200 sin auth, 4 advisories; fallback añadido al workflow; `GITHUB_TOKEN` queda a validar en dispatch de prueba |
| Referencias de workflows | Revisión Node de todas las referencias en scripts/docs/`.github`; actualización de lecturas de tests | 0 referencias de lectura activas a rutas movidas en tests; residuales documentadas (B-07) |
| Pruebas dirigidas de scripts | `vitest run --project scripts` sobre tests con referencias actualizadas (Windows sin bash/jq) | 6 archivos passed / 4 failed **solo** `spawnSync bash ENOENT`; `release workflow gates`: 19 passed / 11 failed solo bash; sin `ENOENT` de archivos de workflows. Suite completa/Linux pendiente |
| YAML/JSON finales | Parse YAML (repo `yaml`) de los 29 workflows (25 deshabilitados + 4 CHATSY) + JSON de schema/template; inventario de hashes de 25 workflows deshabilitados | 29 workflows + 2 JSON parseados OK; inventario de hashes 25/25 OK; `.github/workflows` contiene exactamente los 4 CHATSY |
| Verificación de paquete legal | `tar -tf dist/CHATSY-STUDIO-0.2.4-win-x64-portable.zip` y listados `dist/win-unpacked/resources` | ZIP contiene LICENSE, THIRD_PARTY_NOTICES, LICENSE.electron.txt, LICENSES.chromium.html, licencias UI/pi-acp/computer-use/voice-audio/terminal/pdfjs/git/etc.; hallazgo B-16 (sin URL de fuente explícita/PRIVACY en raíz) |
| Documentación | `docsGovernance`: `check-doc-links.ts`, `verify-doc-structure.ts`, `verify-doc-frontmatter.ts`, `verify-agent-note-format.ts`, `verify-translation-pairing.ts`, `gen-doc-terminology.ts --check`, `gen-doc-index.ts --check` (directo con `tsx`/Node 26.15.1) | **Links: 1416 markdown, todos válidos; structure OK; frontmatter OK (tras actualizar sources de runbook dev); agent notes OK; pairing 489 pares OK; terminology OK; index OK** |
| Branding/proveedores | `node scripts/chatsy/generate-branding-assets.mjs --check`; `node scripts/chatsy/check-providers.mjs` | Branding **46 assets / 19 resources OK**; providers **71 providers / 44 OpenAI-compatible OK** (opencode=67 modelos, commandcode=0) |
| NO ejecutado | Builds, suite completa, E2E, workflows remotos, release, push, publicación, contratos, ceremonia de llaves | **No declarado como ejecutado** |

> Nota 1: los resultados de documentación se obtuvieron tras añadir los entregables 013-C y actualizar referencias históricas; `docs:check-links` detectó inicialmente 17 enlaces rotos (1 en `SIGNING_AND_KEY_MANAGEMENT.md` y 16 en `.agents/notes`) más 10 `sources` de runbook dev; todos fueron corregidos y revalidados.
> Nota 2: al cierre apareció trabajo concurrente ajeno no commiteado (ver §10); las validaciones de documentación/YAML se ejecutaron sobre el estado antes de incorporar/commitear ese WIP y NOVA no lo auditó. Cualquier re-ejecución futura debe repetirse tras reconciliación del WIP por EXTRA/MISIÓN 014-C.

---

## 7. Revisión legal, atribuciones y obligaciones AGPL (identificación para abogado; no asesoría legal)

**Base revisada:** `LICENSE` (AGPLv3), `THIRD_PARTY_NOTICES.md` v0.2.4, `LICENSES.md`, `PRIVACY.md` v0.2.4 (y `PRIVACY.en.md`), `docs/chatsy/IDENTITY.md` v0.2.4, `README.md`/`README.es.md`, ZIP v0.2.4 (contenido de licencias), `CONTRIBUTING.md`, `SECURITY.md`/`SECURITY.es.md`, `docs/chatsy/RELEASE_V024.md`, `DIESEL_FINDINGS_RESOLUTION.md`.

| ID | Tema legal/AGPL | Hallazgo/evidencia | Requiere revisión jurídica / acción |
|---|---|---|---|
| L-01 | **AGPL §13 (interacción por red)** | App incluye API Gateway HTTP/Pi Durable, `remote-protocol`, acceso remoto/gateway y MCP remoto; si una versión modificada permite interactuar por red, AGPL §13 exige ofrecer Corresponding Source a esos usuarios | Confirmar alcance con abogado; incluir oferta de fuente en UI/Acerca de/gateway o documentar por qué no aplica; mantener aviso AGPL visible |
| L-02 | **AGPL Corresponding Source / oferta de fuente** | ZIP v0.2.4 contiene `LICENSE`, `THIRD_PARTY_NOTICES`, `docs/SECURITY.md`, `README-PORTABLE.txt`, pero **no** incluye `PRIVACY.md` ni una URL/oferta explícita de código fuente correspondiente en la raíz o About; repo público aún no sincronizado | Antes de distribución pública: publicar repo/código correspondiente (incluidos scripts de build/empaquetado y parches CHATSY) y añadir URL/oferta clara en paquete/README/Acerca de; coordinar EXTRA; abogado confirme cumplimiento AGPL (no solo licencia en raíz) |
| L-03 | **Licencias de terceros / componentes embebidos** | ZIP contiene Electron (MIT), Chromium notices, licencias node_modules, binarios Bun/mise/uv/rg/MinGit/git con múltiples licencias (GPL/MPL/LGPL/BSD/MIT/etc.), Ghostty/T3, pdfjs (Foxit/Liberation), skills, UI lobe-icons/acp-registry/elevenlabs-ui, pi-acp, computer-use, voice-audio. `THIRD_PARTY_NOTICES` reconoce que es resumen, no sustituto | Abogado verifique completitud de avisos y obligaciones de código fuente/oferta/licencias para binarios embebidos y deps; revisar compatibilidad AGPL con todas las licencias; confirmar que `LICENSES.chromium.html`/notices de binarios cubren el build exacto v0.2.4 y builds futuros |
| L-04 | **Atribución/marcas Cherry Studio / CherryHQ / CherryAI** | Se conserva atribución a Cherry Studio 2.2.8; nombres internos `@cherrystudio/*`, recursos `cherry-assistant`, `CHERRY_HOME` portable/env, protocolo legacy aceptado por argv, `UpgradeChannel`/formatos backup heredados; README declara no afiliación; N-06 dice enlaces visibles apuntan a canales CHATSY/upstream explícito | Confirmar uso nominativo permitido y disclaimers; asegurar que no queden logos/dominios/ofertas comerciales Cherry; revisar nombres internos que puedan confundir; política de marca y respuesta a reclamaciones |
| L-05 | **Marca CHATSY STUDIO / icono maestro / assets** | Icono maestro y generados en `resources/chatsy-branding/`; banner/social preview derivados del icono oficial; capturas reales de validación; no consta búsqueda de anterioridad de marca ni cesión/autores del icono | Búsqueda de marca/clearance «CHATSY STUDIO» y dominio; documentar autoría/cesión del icono maestro y licencia de docs/assets (¿AGPL o licencia separada?); revisar fuentes/tratamiento en banner/social; aprobación owner antes de publicar |
| L-06 | **Proveedores/API/terceros y logos** | 71 presets de proveedores, logos/iconos de terceros, cabeceras de atribución OpenRouter (`HTTP-Referer`/`X-OpenRouter-Title`) a repo GitHub; términos de servicio de proveedores no reproducidos; catálogos remotos requieren consentimiento | Revisar términos de proveedores/uso de marcas/logos (fair use, no endoso); confirmar que la app no redistribuye claves/contenido de terceros; revisar política de catálogos remotos (skills, MCP, GitHub modelscope/dashscope URLs); abogado revise términos OpenRouter/proveedores |
| L-07 | **Privacidad y protección de datos** | `PRIVACY.md` v0.2.4 (ES) y `PRIVACY.en.md`; sin telemetría propia; datos locales en `chatsy-data`; logs con redacción best-effort no DLP; prompts/mensajes/adjuntos se envían a proveedores elegidos; catálogos remotos opt-in; retención local/hasta borrado; cuarentenas pueden contener datos sensibles; no asesoría legal | Revisión jurídica LFPDPPP (México) y GDPR/CCPA según usuarios; claridad de responsable/encargado, transferencias internacionales a proveedores de IA, derechos ARCO/DSAR, consentimiento, retención, logs/diagnósticos, privacidad de menores; asegurar paridad ES/EN de PRIVACY antes de publicación; publicar PRIVACY en paquete/oficial |
| L-08 | **Contribuciones / licencia inbound-outbound** | `CONTRIBUTING.md` exige AGPL-3.0-or-later y DCO (`Signed-off-by`), sin CLA; no hay declaración explícita de licencia de documentación/assets (asumida AGPL); contribuciones de empleados/terceros | Abogado confirme DCO suficiente o requiera CLA; declaración explícita de licencia para docs/assets/icono; revisar contribuciones de EXTRA/DIESEL/NOVA y autoría; política de contribuciones de terceros |
| L-09 | **Firma de código / términos de certificado** | No hay contrato/certificado Authenticode; alternativas Azure Artifact Signing/SignPath/OV+cloud HSM; términos de suscriptor/CA no firmados; dependencia de términos SignPath/Microsoft; uso de marca en certificado (publisher SignPath Foundation vs CHATSY) | Antes de contratar: revisar términos de suscriptor, elegibilidad, jurisdicción, propiedad de la entidad, uso de marca en certificado, revocación/responsabilidad; abogado/finanzas aprueben proveedor; no contratado aún |
| L-10 | **Logs/diagnósticos/seguridad y divulgación** | R-01 mitigado v0.2.3/v0.2.4 pero es best-effort no DLP; QA upstream #29176/#29175/#29177 sobre enmascarado se documentan; `SECURITY.md` pide no adjuntar secretos; logs pueden contener rutas/prompts/metadatos; cuarentenas `restore-staging.corrupt-*` pueden tener datos sensibles | Revisar si se requiere aviso/consentimiento para diagnósticos; confirmar que reportes de seguridad y plantillas de issues no incentivan envío de secretos/PII; evaluar obligaciones de notificación de brechas según jurisdicción |
| L-11 | **Fixtures de pruebas con llaves** | `src/main/services/__tests__/fixtures/self-signed-cert.pem` y `self-signed-key.pem` están versionados; son autofirmados de prueba sin valor productivo, pero escáneres pueden alertar | Confirmar que no son llaves reales ni reutilizadas; añadir comentario/README de fixture test-only; excluir de cualquier flujo de firma; revisar que no haya otras llaves históricas |
| L-12 | **Capturas reales / contenido de terceros** | `docs/assets/screenshots` usa capturas reales v0.2.1/v0.2.2 de validación (incluyen UI de prueba, proveedor mock, cadenas de prueba); no contienen credenciales ni datos personales según inspección; capturas v0.2.4 no integradas aún | Aprobar publicación de capturas; considerar actualizar con capturas v0.2.4 reales sin datos personales; revisar derechos de UI/iconos/logos de proveedores visibles; mantener procedencia en `docs/assets/screenshots/README.md` |
| L-13 | **Exportación/criptografía/sanciones** | Se distribuye Electron/Chromium con criptografía y se documenta Ed25519/firma; AGPL open source; sin evaluación legal de export controls/sanciones | Confirmar cumplimiento aplicable (EE.UU./México) para criptografía open source y distribución internacional; incluir avisos estándar si counsel lo indica |
| L-14 | **Catálogos remotos/plugins/skills/MCP y contenido de usuarios** | App permite instalar skills/MCP/agentes/binarios opcionales y catálogos remotos opt-in (skills.cherryin.ai, skills.sh, api.claude-plugins.dev, clawhub.ai, github, etc.); `THIRD_PARTY_NOTICES` cubre paquetes; contenido de terceros no auditado legalmente | Revisar términos de cada marketplace/destino, consentimiento, licencias de contenido, seguridad de descargas opcionales (R-02), responsabilidad por extensiones; revisar si se requiere ToS/aceptación para catálogos remotos |

**Conclusión legal:** no hay asesoría legal emitida por NOVA. La revisión jurídica **N-07** sigue pendiente; antes de publicación pública/distribución, un abogado debe validar L-01..L-14, en particular AGPL §13/Corresponding Source (L-01/L-02), marcas/atribución (L-04/L-05), licencias de terceros/binarios (L-03) y privacidad (L-07). `THIRD_PARTY_NOTICES.md` declara explícitamente que la revisión legal de obligaciones de terceros para distribución pública sigue pendiente.

---

## 8. Bloqueadores y decisiones pendientes (resumen)

Matriz completa con 25 bloqueadores y 8 decisiones firmables: [OWNER_BLOCKERS_MATRIX.md](OWNER_BLOCKERS_MATRIX.md).

- **P0 antes de cualquier operación remota:** B-01 autorización expresa; B-02 estrategia de historia pública (snapshot limpio recomendado); B-03 configuración/visibilidad repo; B-04 mantener los 4 CHATSY inactivos (deshabilitar Actions antes del primer push o variante aprobada); B-23 congelar coordinación EXTRA/DIESEL.
- **P1 bloquea Stable/distribución:** B-05 environments/secretos; B-06 activación individual aprobada; B-10 llaves Ed25519 (no existen); B-11 Authenticode A-02 (selección/contrato/proveedor); B-12 custodia/rotación/revocación; B-13 Linux C-01/DIESEL F-04/TAR.GZ/firma Linux; B-14 Native Updater no implementado y SemVer prerelease pendiente; B-15/B-16 revisión legal/AGPL y aviso de fuente en paquete; B-22 validaciones de campo pendientes; B-24 topología pública/canal firmado; B-25 tags/releases.
- **P2/P3:** B-07 referencias heredadas residuales y tests Linux; B-08 validar fallback de advisories en dispatch futuro; B-09 pins (cerrado, mantener); B-17 assets/capturas; B-18 R-02 SHA-256 agentes (pendiente); B-19 R-03 dangling refs (pendiente); B-20 estado Mixto R-04/R-07/R-01 resueltos, R-05/R-06 pendientes; B-21 tracker.
- **Veredicto de preparación:** **READY FOR OWNER REVIEW / NOT READY FOR PUBLIC RELEASE OR REMOTE OPERATION**. Los entregables locales están completos y verificados; cualquier paso remoto, activación, publicación o generación de llaves requiere autorización expresa y cierre de P0/P1 según alcance.

---

## 9. Próximos pasos recomendados (en orden, solo con autorización)

1. Propietario revisa `OWNER_BLOCKERS_MATRIX.md`, responde D-01..D-08 y autoriza (o no) primer push con B-01..B-04/B-23 cerrados.
2. Ejecutar `FIRST_PUSH_CHECKLIST.md` (idealmente opción A snapshot limpio) con Actions deshabilitado; verificar repo público y no activar workflows.
3. Si se autoriza: activar `chatsy-ci` primero y validar en Linux/CI; mantener `chatsy-linux`, `chatsy-release`, `chatsy-upstream-watch` inactivos hasta sus propias condiciones (C-01, llaves/firma, dispatch de prueba).
4. Autorizar ceremonia de llaves Ed25519 y decisión/contratación Authenticode; provisionar environment `chatsy-release`; ejecutar Draft de prueba en rama/tag no público cuando owner lo permita.
5. Abogado revisa L-01..L-14 y se actualiza empaquetado con oferta de código fuente/PRIVACY si aplica (coordinado con EXTRA sin tocar código productivo en 013-C).
6. Solo con todo aprobado: MISIÓN 014 Native Updater (EXTRA) y eventualmente v1.0.0 según roadmap congelado; nunca publicar releases/tags ni activar publicaciones automáticas sin autorización.

---

## 10. Concurrencia observada al cierre (trabajo ajeno no atribuido a NOVA)

Durante la ejecución de 013-C, después de la verificación inicial limpia en `223be73508`, aparecieron en el árbol compartido cambios **ajenos y no commiteados** compatibles con otra misión activa (probable MISIÓN 014-C / EXTRA): `src/main/updater/**`, `src/main/services/PortableUpdateService.ts`, `src/main/core/preboot/updaterGate.ts`, `src/shared/updater/**`, `src/renderer/pages/settings/AboutSettings/PortableUpdaterPanel.tsx`, docs nuevos `docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md`, `NATIVE_UPDATER_VALIDATION.md`, `RELEASE_V030.md`, tests/scripts `scripts/__tests__/chatsy-015-updater-hardening.test.ts`, `scripts/chatsy/{check-version-consistency,release-version,updater-simulation}.mjs`, y modificaciones externas a `src/**`, locales, `package.json`, `electron-builder.yml`, `scripts/chatsy/build-portable-zip.mjs`, `scripts/packaging/win-sign.js`, `CHANGELOG.md`, `PRIVACY.md`, `THIRD_PARTY_NOTICES.md`, docs/chatsy heredados y recursos.

- NOVA **no leyó, auditó, modificó, probó ni incluyó** esos cambios en sus commits; todos los commits de 013-C se limitan a rutas explícitas propias.
- Los estados/afirmaciones de este informe corresponden al baseline `223be73508` y a los archivos de 013-C; el WIP ajeno puede modificar los bloqueadores B-10/B-11/B-14/B-18..B-20 y las afirmaciones sobre `build-portable-zip.mjs`, `win-sign.js`, `CHATSY_APP_UPDATES_ENABLED`, versiones o documentación legal cuando su responsable lo integre.
- Antes de cualquier primer push o activación, el propietario/EXTRA debe reconciliar/commitear ese trabajo, re-ejecutar la checklist de validaciones completas y re-auditar las afirmaciones afectadas (B-23). Cualquier `git status` sucio al cierre debe considerarse señal de no congelado.

---

**FIN DEL INFORME 013-C.** Cualquier operación remota (`git push`, publicación, visibilidad, activación de workflows, ceremonia de llaves, contratación) permanece **prohibida** hasta autorización expresa del propietario.
