# MISIÓN 013-C — Inventario de workflows heredados deshabilitados

- **Responsable:** NOVA
- **Fecha:** 2026-12-20
- **Rama:** `chatsy-development`
- **HEAD base:** `223be735082e0280b364bd12d42679bc1210cabc` (v0.2.4)
- **Acción local autorizada:** deshabilitar los **25 workflows heredados** de Cherry Studio preservando contenido e historial.
- **Método:** `git mv` de `.github/workflows/<archivo>.yml` a `.github/workflows-disabled/upstream/<archivo>.yml`, sin editar el contenido. Git conserva la historia por renames y los archivos quedan fuera del descubrimiento de GitHub Actions (solo se descubren YAML directamente bajo `.github/workflows/`).
- **Estado remoto:** nada fue pusheado, activado, deshabilitado en GitHub ni ejecutado. La deshabilitación es exclusivamente local.
- **Workflows CHATSY propios restantes en `.github/workflows/`:** `chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml` — integrados localmente pero **inactivos/no ejecutados**; no se modificaron en este bloque.

## 1. Inventario (25/25)

| # | Workflow original | Ruta deshabilitada | Disparadores auditados | Secretos / infraestructura / permisos relevantes | Riesgo principal / motivo de deshabilitación |
|---:|---|---|---|---|---|
| 1 | `auto-release-build.yml` | `.github/workflows-disabled/upstream/auto-release-build.yml` | `workflow_run` | `actions: write`; guard `CherryHQ/cherry-studio`; automatización release/v | Disparador `workflow_run` de release upstream; ajeno a CHATSY |
| 2 | `auto-update-catalog.yml` | `.github/workflows-disabled/upstream/auto-update-catalog.yml` | `schedule`, `workflow_dispatch` | `contents: write`, `pull-requests: write`; `TOKEN_GITHUB_WRITE`, `FEISHU_WEBHOOK_*` | Programa commits/PRs y notificaciones externas; secretos ajenos |
| 3 | `backport-release-fixes.yml` | `.github/workflows-disabled/upstream/backport-release-fixes.yml` | `pull_request_target` | escritura `contents/issues/pull-requests`; `TOKEN_GITHUB_WRITE` | `pull_request_target` con permisos de escritura; riesgo de seguridad si se altera el guard |
| 4 | `ci-cancel-closed-pr.yml` | `.github/workflows-disabled/upstream/ci-cancel-closed-pr.yml` | `pull_request_target` | `actions: write` | `pull_request_target` con permiso de cancelación API |
| 5 | `ci-metrics.yml` | `.github/workflows-disabled/upstream/ci-metrics.yml` | `workflow_run` | solo lectura; upload-artifact | Métricas/artefactos de CI upstream; ruido |
| 6 | `ci-rerun-on-base-change.yml` | `.github/workflows-disabled/upstream/ci-rerun-on-base-change.yml` | `pull_request` | `actions: write` | Re-ejecuta CI upstream con permiso de escritura sobre Actions |
| 7 | `ci.yml` | `.github/workflows-disabled/upstream/ci.yml` | `schedule`, `push`, `pull_request`, `workflow_dispatch` | `contents: read`; `FEISHU_WEBHOOK_*`; 11 jobs; setup-validation upstream | Duplicaría CI; `push`/`schedule` y lógica CherryHQ; sustituido por `chatsy-ci.yml` (no activo) |
| 8 | `claude.yml` | `.github/workflows-disabled/upstream/claude.yml` | `pull_request`, `issues`, `issue_comment`, reviews, `workflow_dispatch` | `pull-requests: write`, `id-token: write`; `ANTHROPIC_API_KEY`; `anthropics/claude-code-action` | Acción de terceros con OIDC y escritura en PRs; API externa |
| 9 | `deploy-release-sync-scf.yml` | `.github/workflows-disabled/upstream/deploy-release-sync-scf.yml` | `workflow_dispatch` | guard CherryHQ; `TENCENT_CLOUD_SECRET_ID/KEY` | Despliegue Tencent SCF con credenciales ajenas |
| 10 | `e2e-regression-test.yml` | `.github/workflows-disabled/upstream/e2e-regression-test.yml` | `schedule`, `workflow_dispatch` | `CSC_LINK`, `CSC_KEY_PASSWORD`, `CHERRY_TEST_CHERRYIN_*`; 5 jobs | E2E programado con credenciales/cuentas Cherry |
| 11 | `github-content-translator.yml` | `.github/workflows-disabled/upstream/github-content-translator.yml` | `issues`, comentarios, reviews | `issues: write`, `pull-requests: write`; `ANTHROPIC_API_KEY` | Bot externo escribe en issues/PRs |
| 12 | `nightly-build.yml` | `.github/workflows-disabled/upstream/nightly-build.yml` | `schedule`, `workflow_dispatch` | `contents: write`, `actions: write`; Sentry, API keys, CSC/Apple; Docker/QEMU | Build nocturno con escritura y muchos secretos ajenos |
| 13 | `nightly-ci-repair.yml` | `.github/workflows-disabled/upstream/nightly-ci-repair.yml` | `workflow_run` | `TOKEN_GITHUB_WRITE`, `ANTHROPIC_API_KEY`; abre PRs | Reparación automática con IA y token de escritura |
| 14 | `post-release.yml` | `.github/workflows-disabled/upstream/post-release.yml` | `release` | `pull-requests: write`; `TOKEN_GITHUB_WRITE` | Sincronización de metadatos con token de escritura |
| 15 | `prepare-release.yml` | `.github/workflows-disabled/upstream/prepare-release.yml` | `workflow_dispatch` | `id-token: write`; `ANTHROPIC_API_KEY`, `TOKEN_GITHUB_WRITE` | Preparación de release con IA, OIDC y token |
| 16 | `preview-release.yml` | `.github/workflows-disabled/upstream/preview-release.yml` | `workflow_dispatch` | guard CherryHQ; Sentry, API keys, CSC/Apple; Docker/QEMU | Preview release con secretos de terceros |
| 17 | `qa-ondemand.yml` | `.github/workflows-disabled/upstream/qa-ondemand.yml` | `workflow_dispatch` | lectura; upload-artifact; referencias Cherry | Pipeline QA upstream; ajeno a CHATSY |
| 18 | `release-packages.yml` | `.github/workflows-disabled/upstream/release-packages.yml` | `push` (main), `workflow_dispatch` | `contents/pull-requests/id-token: write`; `NPM_TOKEN`; changesets | Publicación automática npm/OIDC |
| 19 | `release-target.yml` | `.github/workflows-disabled/upstream/release-target.yml` | `workflow_call` | runner `self-hosted: windows-signing`; `CHERRY_CERT_*`, Tencent, CSC/Apple; `contents: write` | Runner self-hosted + firma HSM + credenciales ajenas |
| 20 | `release.yml` | `.github/workflows-disabled/upstream/release.yml` | `workflow_dispatch` | 9 jobs; Tencent, Sentry, `GITHUB_TOKEN`, `TOKEN_GITHUB_WRITE`, `GITCODE_TOKEN`, Feishu; escritura | Pipeline de release upstream con múltiples secretos y escritura |
| 21 | `snapshot.yml` | `.github/workflows-disabled/upstream/snapshot.yml` | `workflow_dispatch` | `contents/id-token: write`; `NPM_TOKEN` | Publicación snapshot npm |
| 22 | `sync-legacy-os.yml` | `.github/workflows-disabled/upstream/sync-legacy-os.yml` | `schedule`, `workflow_dispatch` | `contents/pull-requests: write`; `ANTHROPIC_API_KEY`, `TOKEN_GITHUB_WRITE` | Sync programado con IA y PRs automáticos |
| 23 | `sync-registry-data.yml` | `.github/workflows-disabled/upstream/sync-registry-data.yml` | `push`, `release`, `workflow_dispatch` | `contents: write` | Puede sobrescribir `provider-registry` de CHATSY con datos upstream |
| 24 | `sync-website-docs.yml` | `.github/workflows-disabled/upstream/sync-website-docs.yml` | `push`, `repository_dispatch`, `schedule`, `workflow_dispatch` | `WEBSITE_DOCS_APP_PRIVATE_KEY`; `actions/create-github-app-token` | Token de GitHub App y sincronización programada de website docs |
| 25 | `website-docs.yml` | `.github/workflows-disabled/upstream/website-docs.yml` | `pull_request`, `push` | `contents: read`; checkout/setup-node; condiciones CherryHQ | CI de website/docs upstream, no CHATSY |

## 2. Verificación de cuarentena

- `.github/workflows/` contiene exactamente **4** archivos: `chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml`.
- `.github/workflows-disabled/upstream/` contiene exactamente **25** archivos YAML.
- Los workflows CHATSY propios no dependen de ninguno de los 25 archivos movidos ni de los secretos heredados.
- El inventario de riesgos completo, secretos referenciados (26 nombres, sin valores) y controles de los cuatro workflows CHATSY permanece en [`WORKFLOW_AUDIT_NOVA.md`](WORKFLOW_AUDIT_NOVA.md).
- Nota de cuarentena para mantenedores: [`.github/workflows-disabled/README.md`](../../.github/workflows-disabled/README.md).

## 3. SHA-256 de los archivos deshabilitados (contenido preservado)

```text
96f444ab954e3fbed0e08205c2a615f4f8b7c479577ffd9cece3cde3bf9a9de1  .github/workflows-disabled/upstream/auto-release-build.yml
d7dde4e950561d88e7ff2f113e7afe086a398598a1b7111f100852a0120879e3  .github/workflows-disabled/upstream/auto-update-catalog.yml
35cdf983d92bdf80cb692800136910c1dbdb1af18560c0e892c314bafd92f1f4  .github/workflows-disabled/upstream/backport-release-fixes.yml
26bc9de545cdd5f77a3bbc7e69576ac8b64b00ad6dd55a24ee655a6a9485b7d0  .github/workflows-disabled/upstream/ci-cancel-closed-pr.yml
76cf6ffbac649009ad7ff8fc2736a3a687a313c1663faa15492ffb71071dab4b  .github/workflows-disabled/upstream/ci-metrics.yml
5ef253cee84b546cd8952126d0767c420f86c90067914f2651ebf93c0a84f059  .github/workflows-disabled/upstream/ci-rerun-on-base-change.yml
6d9e0766d5bedd285823ed79e3852e57b0db2382554d81835171f954d8cd91c2  .github/workflows-disabled/upstream/ci.yml
8c21a714f384cc917ab93bc3aaf012685e1feb24d2cca4560f637ad0da1074f0  .github/workflows-disabled/upstream/claude.yml
fd6a207ae3d89ebbf5d269d9fb9e01f512c8449cc399723a5fb3ff6e0a662601  .github/workflows-disabled/upstream/deploy-release-sync-scf.yml
29fa72e074240e1daa0b0cfecaa7a243db4c5fc293225bc3be18cddb0671cbb7  .github/workflows-disabled/upstream/e2e-regression-test.yml
5c7da56dda24a2bc562899d53cf4e356d6f7db9f748aecd80c309b342acb7318  .github/workflows-disabled/upstream/github-content-translator.yml
8f1b1c4b2efff15702c842822a53528369b4c742704e362dc3ca5f65841c3d8b  .github/workflows-disabled/upstream/nightly-build.yml
bd529d0980ab2de2473c0d9c18d3cdea62d7b625e45d47fbc5ed00f0326de412  .github/workflows-disabled/upstream/nightly-ci-repair.yml
30585b7fa8589562ff017df92e76c75d6c0e3b8a87c0031e60c5a2e6a1585eb9  .github/workflows-disabled/upstream/post-release.yml
0134ca54d7b391184ffbfb6053b86cf5abac33f30db417e3df4eee419471e4b9  .github/workflows-disabled/upstream/prepare-release.yml
b2710bfbb1862230c62c073a0cff90abd2282bde45b6e2489d7a58b62fea5275  .github/workflows-disabled/upstream/preview-release.yml
044466f423a7b224281c94dedb86bef0e0c342be91c8a2eca2347ea803c8d781  .github/workflows-disabled/upstream/qa-ondemand.yml
53ab6f8dc6c6a368998a3bb162743f2748eb07e7793dc0fafbd26f6d0ae62a39  .github/workflows-disabled/upstream/release-packages.yml
1606b0f72c62b5e8dc69e368edf7bdc1ef87cf730d814bebe3b155b2dc7c7367  .github/workflows-disabled/upstream/release-target.yml
3ca1182b0381fdb20d45d748125e53f077a5e6a06b3bb2258b6f2f7fca9ce57a  .github/workflows-disabled/upstream/release.yml
afd906c7257e6f17122ec5a2214d6b642af8dcef9f4023be01e351b217ea87b8  .github/workflows-disabled/upstream/snapshot.yml
6cd74163052fca770de6134225ed7250fb324a8f0f064488e5ba8d8fca2228dd  .github/workflows-disabled/upstream/sync-legacy-os.yml
ecf191fe8e8f3b95b2a6d58c77184c9eb49763e897186af95ab9aef4f1a96c08  .github/workflows-disabled/upstream/sync-registry-data.yml
b28c47339eb4220824d2d6ca72dfb1d1cf0a469421ceb027d9d536a4b540bd8e  .github/workflows-disabled/upstream/sync-website-docs.yml
a38dc3d5dd30ffede67fafb9e4533dfd2c71e03c4e6a9dbb279c3404d11ab379  .github/workflows-disabled/upstream/website-docs.yml
```

## 4. Reglas de reactivación

Ningún archivo deshabilitado debe moverse de vuelta ni reactivarse en GitHub sin autorización expresa del propietario, reauditoría de secretos/permisos/triggers y sustitución de cualquier referencia a repositorio, runners o servicios de CherryHQ. Los cuatro workflows CHATSY permanecen sin activar; ver `FIRST_PUSH_CHECKLIST.md` para el procedimiento de sincronización inicial.
