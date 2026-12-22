# CHATSY STUDIO — AUDITORÍA DE WORKFLOWS GITHUB

**Responsable:** NOVA
**Fecha:** 2026-12-20
**Alcance:** `.github/workflows/` del repositorio local `chatsy-development`, commit base `c56b5f6bf9`
**Aviso:** la misión citaba 23 workflows heredados; el directorio contiene **25 archivos heredados**. Tras la integración de MISSION 013 se añadieron 4 workflows CHATSY propios, para un total de **29 archivos**. **Ningún workflow fue ejecutado, activado ni desactivado en remoto por NOVA.** No se accedió a secretos ni a infraestructura de CherryHQ.
**Actualización MISIÓN 013-C (2026-12-20):** los **25 workflows heredados fueron deshabilitados localmente** mediante `git mv` a `.github/workflows-disabled/upstream/` (contenido preservado; sin push). `.github/workflows/` conserva solo los 4 workflows CHATSY propios, **inactivos/no ejecutados**. Ver [`DISABLED_WORKFLOWS_INVENTORY.md`](DISABLED_WORKFLOWS_INVENTORY.md) para inventario, rutas y hashes SHA-256.

## 1. Resumen de riesgo

- **25 workflows heredados** de Cherry Studio; todos contienen supuestos de repositorio (`github.repository == 'CherryHQ/cherry-studio'`), secretos/infraestructura de CherryHQ/terceros o automatizaciones ajenas a CHATSY.
- **26 nombres de secretos referenciados** en total (solo referencias; ningún valor presente en el repo). Principales grupos:
  - CherryHQ/upstream: `CHERRY_CERT_PATH`, `CHERRY_CERT_KEY`, `CHERRY_CERT_CSP`, `CHERRY_TEST_CHERRYIN_ACCOUNT`, `CHERRY_TEST_CHERRYIN_PASSWORD`.
  - Firma/notarización: `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`.
  - Servicios/terceros: `ANTHROPIC_API_KEY`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `NPM_TOKEN`, `TENCENT_CLOUD_SECRET_ID`, `TENCENT_CLOUD_SECRET_KEY`, `FEISHU_WEBHOOK_URL`, `FEISHU_WEBHOOK_SECRET`, `GITCODE_TOKEN`, `TOKEN_GITHUB_WRITE`, `WEBSITE_DOCS_APP_PRIVATE_KEY`, `MAIN_VITE_MINERU_API_KEY`, `RENDERER_VITE_AIHUBMIX_SECRET`, `RENDERER_VITE_PPIO_APP_SECRET`, `GITHUB_TOKEN`.
- **Runners/infra:** un runner **self-hosted** `["self-hosted", "windows-signing"]` en `release-target.yml`; Docker/QEMU en `nightly-build.yml`, `preview-release.yml`, `release-target.yml`; despliegue Tencent SCF (`deploy-release-sync-scf.yml`); sincronización con website/GitCode/Feishu/Sentry/npm; firma Windows HSM y notarización Apple.
- **Disparadores peligrosos:** 2 workflows con `pull_request_target` (`backport-release-fixes.yml`, `ci-cancel-closed-pr.yml`), 5 con `workflow_run`/`repository_dispatch`/API write, varios `schedule` con permisos de escritura (`auto-update-catalog`, `nightly-build`, `sync-legacy-os`, `sync-website-docs`), y `release`/`push` con publicación automática (`release-packages`, `snapshot`, `post-release`, `sync-registry-data`).
- **Recomendación obligatoria antes de cualquier push remoto:** el propietario debe **deshabilitar/archivar los 25 workflows heredados en GitHub Actions** (o eliminarlos en una decisión separada) antes de subir `chatsy-development`/`main`, y **no** configurar secretos de CherryHQ en el repo CHATSY. Los workflows CHATSY nuevos no dependen de ninguno de esos secretos; solo los suyos (pendientes de provisión en environments protegidos).
- **Ejecutado localmente en MISIÓN 013-C:** los 25 heredados ya están fuera de `.github/workflows/` en `.github/workflows-disabled/upstream/`; antes del primer push remoto el propietario debe confirmar que no los reactiva ni pulsa "Enable workflow" en GitHub. El inventario y las reglas de reactivación están en [`DISABLED_WORKFLOWS_INVENTORY.md`](DISABLED_WORKFLOWS_INVENTORY.md).

## 2. Matriz de auditoría de los 25 workflows heredados

| Workflow | Disparadores | Escritura / runner / secretos e infraestructura | Riesgo principal | Acción recomendada |
|---|---|---|---|---|
| `auto-release-build.yml` | `workflow_run` | `actions: write`; guard repo CherryHQ; release/v | Dispara automatización de release por workflow_run | Deshabilitar/archivar |
| `auto-update-catalog.yml` | `schedule`, `workflow_dispatch` | `contents: write`, `pull-requests: write`; `TOKEN_GITHUB_WRITE`, `FEISHU_WEBHOOK_*`; PRs automáticos | Programa commits/PRs y notificaciones externas | Deshabilitar/archivar |
| `backport-release-fixes.yml` | `pull_request_target` | jobs con `contents/issues/pull-requests: write`; `TOKEN_GITHUB_WRITE` | `pull_request_target` + escritura; riesgo si se elimina guard | Deshabilitar antes de cualquier push |
| `ci-cancel-closed-pr.yml` | `pull_request_target` | `actions: write` | `pull_request_target` con permisos de cancelación API | Deshabilitar/archivar |
| `ci-metrics.yml` | `workflow_run` | solo lectura; upload-artifact | Métricas/artefactos de CI upstream; ruido | Deshabilitar/archivar |
| `ci-rerun-on-base-change.yml` | `pull_request` | `actions: write` | Re-ejecuta CI de upstream con permiso de escritura | Deshabilitar/archivar |
| `ci.yml` | `schedule`, `push`, `pull_request`, `workflow_dispatch` | `contents: read`; `FEISHU_WEBHOOK_*`; 11 jobs, setup-validation upstream | Duplica/reemplaza CI; disparadores de push/schedule y lógica CherryHQ | Deshabilitar (sustituido por `chatsy-ci.yml`) |
| `claude.yml` | `pull_request`, `issues`, `issue_comment`, reviews, `workflow_dispatch` | `pull-requests: write`, `id-token: write`; `ANTHROPIC_API_KEY`; `anthropics/claude-code-action` | Acción de terceros con `id-token` y escritura PR; API de terceros | Deshabilitar/archivar |
| `deploy-release-sync-scf.yml` | `workflow_dispatch` | guard CherryHQ; `TENCENT_CLOUD_SECRET_ID/KEY` | Despliegue Tencent SCF con credenciales ajenas | Deshabilitar/archivar |
| `e2e-regression-test.yml` | `schedule`, `workflow_dispatch` | `CSC_LINK`, `CSC_KEY_PASSWORD`, `CHERRY_TEST_CHERRYIN_*`; 5 jobs, upload-artifact | Programa E2E con credenciales Cherry y cuentas de prueba | Deshabilitar/archivar |
| `github-content-translator.yml` | `issues`, comments, reviews | `issues: write`, `pull-requests: write`; `ANTHROPIC_API_KEY`; github-script | Bot externo escribe en issues/PRs | Deshabilitar/archivar |
| `nightly-build.yml` | `schedule`, `workflow_dispatch` | `contents: write`, `actions: write`; Sentry, API keys, CSC/Apple; Docker/QEMU | Build nightly con escritura y muchos secretos | Deshabilitar/archivar |
| `nightly-ci-repair.yml` | `workflow_run` | `TOKEN_GITHUB_WRITE`, `ANTHROPIC_API_KEY`; abre PRs | Reparación automática con IA y token de escritura | Deshabilitar/archivar |
| `post-release.yml` | `release` | `pull-requests: write`; `TOKEN_GITHUB_WRITE` | Sincronización de metadatos con token de escritura | Deshabilitar/archivar |
| `prepare-release.yml` | `workflow_dispatch` | `id-token: write`; `ANTHROPIC_API_KEY`, `TOKEN_GITHUB_WRITE`; upload-artifact | Preparación de release con IA/token y OIDC | Deshabilitar/archivar |
| `preview-release.yml` | `workflow_dispatch` | guard CherryHQ; Sentry, API keys, CSC/Apple; Docker/QEMU | Preview release con secretos de terceros | Deshabilitar/archivar |
| `qa-ondemand.yml` | `workflow_dispatch` | lectura; upload-artifact; referencias Cherry | Pipeline QA upstream | Deshabilitar/archivar |
| `release-packages.yml` | `push` (main), `workflow_dispatch` | `contents/pull-requests/id-token: write`; `NPM_TOKEN`; changesets | Publicación automática npm con OIDC/token | Deshabilitar antes de push |
| `release-target.yml` | `workflow_call` | self-hosted `windows-signing`; `CHERRY_CERT_*`, Tencent, CSC/Apple; `contents: write` upload draft | Runner self-hosted + firma HSM + credenciales Tencent/Apple | Deshabilitar antes de push |
| `release.yml` | `workflow_dispatch` | 9 jobs, 968 líneas; Tencent, Sentry, env secrets, `GITHUB_TOKEN`, `TOKEN_GITHUB_WRITE`, `GITCODE_TOKEN`, Feishu; escritura | Release completa upstream con múltiples credenciales/escritura | Deshabilitar antes de push |
| `snapshot.yml` | `workflow_dispatch` | `contents/id-token: write`; `NPM_TOKEN` | Publica snapshot npm | Deshabilitar/archivar |
| `sync-legacy-os.yml` | `schedule`, `workflow_dispatch` | jobs `contents: write`, `pull-requests: write`; `ANTHROPIC_API_KEY`, `TOKEN_GITHUB_WRITE` | Sync programado con IA y PRs automáticos | Deshabilitar/archivar |
| `sync-registry-data.yml` | `push`, `release`, `workflow_dispatch` | `contents: write` | Puede sobrescribir datos de `provider-registry` de CHATSY con datos upstream | Deshabilitar/archivar |
| `sync-website-docs.yml` | `push`, `repository_dispatch`, `schedule`, `workflow_dispatch` | `WEBSITE_DOCS_APP_PRIVATE_KEY`; `actions/create-github-app-token` | Token GitHub App de website docs con sync programado | Deshabilitar/archivar |
| `website-docs.yml` | `pull_request`, `push` | `contents: read`; checkout/setup-node; condiciones CherryHQ | CI de website/docs upstream, no CHATSY | Deshabilitar/archivar |

> `dir /b .github/workflows` confirma 25 archivos heredados antes de integrar `chatsy-*.yml`. No se modificó ni se ejecutó ninguno.

## 3. Workflows CHATSY integrados y controles de seguridad

| Workflow | Disparadores | Permisos | Secretos/entorno | Controles |
|---|---|---|---|---|
| `chatsy-ci.yml` | `pull_request` (chatsy-development/main), `push` chatsy-development, `workflow_dispatch` | `contents: read` | Ninguno; `GITHUB_TOKEN` implícito solo lectura | Sin `pull_request_target`; `persist-credentials: false`; instalación `--frozen-lockfile`; validaciones separadas + tests Ubuntu + build portable Windows; sube artefacto, no publica |
| `chatsy-linux.yml` | Solo `workflow_dispatch` | `contents: read` | Ninguno | Manual; construye/valida Linux x64 y empaqueta targets solicitados; checksums y artifact; **no publica**; marcado no validado hasta C-01 |
| `chatsy-release.yml` | Solo `workflow_dispatch` (`tag`, `channel`, `draft` obligatorio true, `requires_data_backup`, `download_base_url` opcional) | Top `contents: read`; job publish `contents: write` | `environment: chatsy-release`; secreto de firma Ed25519 y PFX solo en entorno protegido; `GITHUB_TOKEN` del job | Acciones fijadas por SHA; falla si `draft=false`; preflight de versión/canal/consistencia; bloquea tag/release existente; exige firma Ed25519 del manifiesto (`CHATSY_MANIFEST_SIGNING_ENABLED`, `CHATSY_MANIFEST_KEY_ID`, clave pública `docs/release/chatsy-release-public-key.pem` y secreto en `chatsy-release`); bloquea Stable sin `CHATSY_SIGNING_ENABLED` + `CHATSY_STABLE_RELEASE_READY`; bloquea prerelease hasta soporte SemVer; genera checksums verificados, manifiesto v1 con `requiresDataBackup`/URL HTTPS y `.sig.json` verificado; crea **Draft Release** únicamente (publicación final manual); no usa tokens privados de usuario/repositorio |
| `chatsy-upstream-watch.yml` | `schedule` semanal + `workflow_dispatch` | `contents: read`, `issues: write` | Solo `GITHUB_TOKEN`; sin credenciales externas | Solo lee upstream público y abre issue de informe cuando hay novedad; no hace commits, PRs ni merges; API de advisories verificada públicamente 2026-12-20 (HTTP 200 sin auth, 4 GHSA); fallback público sin auth implementado en el workflow y verificación manual en https://github.com/CherryHQ/cherry-studio/security/advisories como último recurso |

### 3.1 Aprobación manual, publicación controlada y permisos mínimos

- **Publicación:** ningún workflow publica automáticamente. `chatsy-release.yml` solo crea borradores; el propietario debe revisar y publicar manualmente. `chatsy-ci.yml` y `chatsy-linux.yml` solo producen artefactos de Actions. `chatsy-upstream-watch.yml` solo informa.
- **Aprobación:** los jobs con secretos de release usan el environment `chatsy-release`; el propietario debe configurarlo con revisores obligatorios y restricción de rama/tag. Para distribución pública sin exponer el repo privado, se documenta un environment independiente `chatsy-public-distribution` con token fine-grained mínimo (no implementado ni activado; ver `docs/DISTRIBUTION.md`).
- **Permisos mínimos:** top-level `contents: read` en los 4 workflows; solo el job `publish-draft` de release escala a `contents: write`; upstream-watch solo `issues: write`. Sin `pull_request_target`, sin `id-token: write`, sin permisos `packages`, `actions` ni `pull-requests`.
- **Secretos:** ningún secreto se referencia en `pull_request`/CI; no se usan variables `CHERRY_CERT_*`; los workflows CHATSY usan contratos `CHATSY_*` y fallan/bloquean Stable si faltan. Las acciones de los cuatro workflows están **fijadas a SHA completos** verificados 2026-12-20; el propietario debe validar `actionlint` y las variables/secretos del entorno antes de activar.
- **Protección de rama:** exigir PR + `chatsy-ci` verde, impedir push directo a `main`/`chatsy-development`, y deshabilitar los 25 workflows heredados antes de cualquier push remoto.

## 4. Acciones recomendadas antes de push (lista de bloqueo)

1. Deshabilitar/archivar en GitHub los 25 workflows heredados; no crear secretos CherryHQ/Tencent/Sentry/Feishu/npm/Apple en el repositorio CHATSY.
2. Configurar environments `chatsy-release` (revisores obligatorios) y, si se autoriza distribución pública, `chatsy-public-distribution`.
3. Provisionar solo secretos CHATSY reales cuando se cierren A-02/llaves Ed25519; nunca valores de prueba en el repo.
4. Validar YAML/actionlint, revisar las acciones ya fijadas por SHA y hacer una prueba controlada sin publicación cuando el propietario active el primer workflow.
5. Revisar y aprobar `docs/chatsy/UPSTREAM_AUDIT_001.md`; no habilitar merges automáticos upstream.
6. Confirmar que `chatsy-release.yml` y el manifiesto cumplen el contrato v1 de `NATIVE_UPDATER_SPEC.md` (firma Ed25519, `requiresDataBackup`, URLs HTTPS) antes de cualquier release.

## 5. Estado local tras MISIÓN 013-C

- **25 workflows heredados deshabilitados localmente:** movidos con `git mv` a `.github/workflows-disabled/upstream/`; el contenido no se editó y se conserva en el historial Git. Inventario: [`DISABLED_WORKFLOWS_INVENTORY.md`](DISABLED_WORKFLOWS_INVENTORY.md).
- **4 workflows CHATSY propios:** permanecen en `.github/workflows/` (`chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml`) sin ser ejecutados ni activados; no hubo push. Ver [`REPOSITORY_RELEASE_READINESS.md`](REPOSITORY_RELEASE_READINESS.md) y [`FIRST_PUSH_CHECKLIST.md`](FIRST_PUSH_CHECKLIST.md).
- **Sin cambios remotos:** no se modificó visibilidad, secretos, environments, branch protection ni workflows en GitHub.
