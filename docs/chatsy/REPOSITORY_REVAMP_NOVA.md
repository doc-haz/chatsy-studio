# CHATSY STUDIO — MISIÓN 013: REPOSITORIO REVAMP & INFRAESTRUCTURA DE RELEASE

**Responsable:** NOVA — Senior Software Architect, Integration Engineer & Security Auditor
**Fecha:** 2026-12-20
**Estado:** integración **local únicamente**; sin push, sin publicación, sin activación de workflows. Esperando autorización del propietario.
**Repositorio oficial:** <https://github.com/doc-haz/chatsy-studio>
**Rama:** `chatsy-development`
**Commit base verificado:** `c56b5f6bf9` (`release(chatsy): v0.2.2 portable consolidation of hotfixes`)
**Staging revisado:** `<local-workspace>\CHATSY_REPOSITORY_STAGING` (39 archivos; manifiesto SHA-256 38/38 verificado al inicio)

## Registro de avance por etapas

| Etapa | Estado | Resultado |
|---|---|---|
| 0. Verificación inicial | Completada | HEAD `c56b5f6bf9`, rama `chatsy-development`; árbol limpio salvo `docs/planning/`; staging 39 archivos / manifiesto 38/38 OK; 39 archivos revisados |
| 1. Inteligencia upstream | Completada | Verificación pública de v2.2.9, 5 PRs, advisories, issues y Discussions; `docs/chatsy/UPSTREAM_AUDIT_001.md`; sin merge ni implementación |
| 2. Documentación y presentación | Completada | README EN/ES-MX, FEATURES, PROVIDERS, ROADMAP, CONTRIBUTING EN/ZH, LICENSES, PRIVACY.en, principios, identidad visual y assets reales |
| 3. Infraestructura GitHub | Completada con condiciones | 4 workflows CHATSY integrados con acciones fijadas por SHA; plantillas/CODEOWNERS/Dependabot; auditoría de 25 workflows heredados; **no activos** |
| 4. Native Updater (preparación) | Completada | `NATIVE_UPDATER_SPEC.md` + `MISSION_014_EXTRA.md`; contratos, SemVer/firma resueltos documentalmente; sin implementación |
| 5. Seguridad y distribución | Completada con bloqueadores | Políticas EN/ES, estrategia de distribución, manifiesto v1; bloqueadores A-02/Ed25519/SemVer/C-01 documentados |
| 6. Roadmap congelado | Completado | Seis objetivos únicamente para v1.0.0; backlog post-v1.0.0 con Intelligence Monitor (prioridad alta) y video |
| 7. Validaciones, commits e informe | Completada | Checks de documentación/branding/proveedores ejecutados; 6 commits de dominio + este informe |

## 1. Verificación inicial y cambios concurrentes ajenos

Al inicio de la misión se confirmó:

- `git rev-parse HEAD` = `c56b5f6bf9`, rama `chatsy-development`.
- `git status --short` solo mostraba `?? docs/planning/` (el informe 013-A aún sin incorporar).
- `<local-workspace>\CHATSY_REPOSITORY_STAGING` contiene 39 archivos; el manifiesto `STAGING_MANIFEST.sha256` verificó 38/38 entradas correctas (el propio manifiesto no se incluye).

**Hallazgo operativo importante:** durante la misión aparecieron cambios **no producidos por NOVA** en el árbol de trabajo compartido (modificaciones concurrentes en `src/main/**`, `package.json`, `pnpm-lock.yaml`, `PRIVACY.md`, `THIRD_PARTY_NOTICES.md`, `docs/chatsy/IDENTITY.md`, `docs/chatsy/SECURITY.md`, entre otros; archivos no rastreados como `docs/chatsy/RELEASE_V023.md` y `docs/chatsy/UPSTREAM_ADOPTION_MATRIX.md`). Corresponden a trabajo concurrente de otro actor/EXTRA y **no fueron revisados, modificados ni incluidos** en los commits de esta misión. Los commits de NOVA se hicieron con rutas explícitas y quedaron aislados. Antes de cualquier push, el propietario/EXTRA debe reconciliar ese trabajo concurrente (incluido `PRIVACY.md` v0.2.3 frente a `PRIVACY.en.md` v0.2.2) y confirmar que no colisiona con los documentos integrados.

## 2. Entregables y mapa de commits locales

| # | Ámbito | Hash de commit | Resumen |
|---|---|---|---|
| 1 | Incorporación 013-A | `a998657622cf3bfccb6dc53776d7ded556babbd7` | `docs(chatsy): incorporate mission 013-A pre-release intelligence report` — agrega [planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](../planning/NOVA_PRE_RELEASE_INTELLIGENCE.md) |
| 2 | Documentación | `c30002cc507e41c011119f60237aa517f98ebacb` | `docs(chatsy): renew bilingual product documentation and visual assets` — 23 archivos: README EN/ES-MX, FEATURES, PROVIDERS, ROADMAP, CONTRIBUTING EN/ZH (+`i18n.yaml`), LICENSES, PRIVACY.en, `docs/README.md`, PRINCIPLES, VISUAL_IDENTITY, assets visuales y 5 capturas reales |
| 3 | Seguridad / auditoría | `8558d8822a71bc22b2bdde9f772b3e2b02638ec1` | `docs(security): add bilingual policy and upstream intelligence audit 001` — 5 archivos: SECURITY EN/ES, UPSTREAM_POLICY, UPSTREAM_TRACKER, UPSTREAM_AUDIT_001 |
| 4 | Distribución | `cee4c9cfb5f82f9c2a2a17d0b84c042563ee68c7` | `docs(distribution): add bilingual user guides and v1 release manifest contract` — 9 archivos: QUICKSTART EN/ES, guías Windows/Linux EN/ES, DISTRIBUTION, schema/template v1 |
| 5 | Infraestructura | `978d8b3e52c01b7c6ecfb8037181797dd2d67831` | `ci(chatsy): integrate SHA-pinned workflows and GitHub templates` — 13 archivos: 4 workflows `chatsy-*.yml`, CODEOWNERS, Dependabot, 4 issue forms + config, PR template, WORKFLOW_AUDIT_NOVA |
| 6 | Native Updater (prep.) | `1235f199f2c20c0bfc707820c120d2f22b61ff2f` | `docs(updater): add Native Updater specification and mission 014 brief` — 2 archivos: NATIVE_UPDATER_SPEC, MISSION_014_EXTRA |
| 7 | Informe/validaciones | Ver hash entregado en el mensaje final | Este documento (`docs/chatsy/REPOSITORY_REVAMP_NOVA.md`) |

El historial local conserva `HEAD` actual en 7 commits de misión sobre `c56b5f6bf9`. Los artefactos históricos, licencias y atribuciones no fueron modificados ni reescritos.

### Entregables solicitados

- Repositorio local reorganizado — **sí** (commits 1–6 y este informe).
- Documentación profesional bilingüe — **sí**: [README.md](../../README.md), [README.es.md](../../README.es.md), [QUICKSTART.md](../../QUICKSTART.md), [QUICKSTART.es.md](../../QUICKSTART.es.md), [SECURITY.md](../../SECURITY.md), [SECURITY.es.md](../../SECURITY.es.md), [PRIVACY.en.md](../../PRIVACY.en.md), guías Windows/Linux EN/ES; `CONTRIBUTING.md`/`CONTRIBUTING.zh.md` con paridad.
- Infraestructura CI/CD preparada — **sí, no activa**: [chatsy-ci.yml](../../.github/workflows/chatsy-ci.yml), [chatsy-linux.yml](../../.github/workflows/chatsy-linux.yml), [chatsy-release.yml](../../.github/workflows/chatsy-release.yml), [chatsy-upstream-watch.yml](../../.github/workflows/chatsy-upstream-watch.yml); acciones fijadas por SHA.
- [docs/chatsy/REPOSITORY_REVAMP_NOVA.md](REPOSITORY_REVAMP_NOVA.md) — este informe.
- [docs/chatsy/NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md) — especificación técnica para MISIÓN 014.
- [docs/chatsy/UPSTREAM_AUDIT_001.md](UPSTREAM_AUDIT_001.md) — auditoría upstream independiente.
- [docs/chatsy/MISSION_014_EXTRA.md](MISSION_014_EXTRA.md) — brief accionable para EXTRA.
- Informe de validaciones y bloqueadores — §10 y §11.

Documentos adicionales de apoyo: [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](WORKFLOW_AUDIT_NOVA.md) (auditoría completa de workflows) y [docs/README.md](../README.md) (índice actualizado).

## 3. Documentación y presentación profesional

- [README.md](../../README.md) en inglés y [README.es.md](../../README.es.md) completo en español de México, actualizados al estado **v0.2.2 consolidado** (commit `c56b5f6bf9`), con evidencia local verificada: 3 arranques, 99/99 aserciones, ZIP de 449,380,456 bytes con SHA-256/SHA-512 publicados, actualización 0.2.1→0.2.2 con 271 archivos de `chatsy-data` idénticos, artefactos históricos intactos (1,401 archivos / 1,400 hashes internos).
- [FEATURES.md](../../FEATURES.md): matriz honesta (Verified/Partial/Experimental/Pending) con evidencia v0.2.2 y límites; [PROVIDERS.md](../../PROVIDERS.md) generado desde el registro verificado (71 presets, 44 OpenAI-compatible; runtime `/providers` 73 entradas; OpenCode 67 modelos, Command Code 0).
- [ROADMAP.md](../../ROADMAP.md): base v0.2.2 y renovación del repositorio documentadas como completadas/localizadas; alcance congelado v1.0.0 con **exactamente** los seis objetivos restantes: Native Updater, Validación SSD/USB, Profile Manager, Linux x64, Native Artifacts, Seguridad/estabilidad/auditoría final. Backlog post-v1.0.0: **CHATSY Intelligence Monitor (prioridad alta)** con todas las métricas solicitadas y regla de mostrar solo métricas disponibles o estimaciones etiquetadas, más **generación de video** futura y otras mejoras aprobadas posteriormente.
- [docs/PRINCIPLES.md](../PRINCIPLES.md): separación explícita entre principios de diseño, funcionalidades verificadas y objetivos futuros; “ALWAYS UPDATED” no se presenta como autoactualización disponible y se añade la advertencia R-01 de logs.
- [QUICKSTART.md](../../QUICKSTART.md) / [QUICKSTART.es.md](../../QUICKSTART.es.md), [windows-portable.md](../user/windows-portable.md) / [windows-portable.es.md](../user/windows-portable.es.md), [linux.md](../user/linux.md) / [linux.es.md](../user/linux.es.md). Linux figura **pendiente de validación (C-01)**, nunca como plataforma estable.
- [SECURITY.md](../../SECURITY.md) / [SECURITY.es.md](../../SECURITY.es.md), [PRIVACY.en.md](../../PRIVACY.en.md) (espejo del español existente), [CONTRIBUTING.md](../../CONTRIBUTING.md) / [CONTRIBUTING.zh.md](../../CONTRIBUTING.zh.md) con pairing registrado, [LICENSES.md](../../LICENSES.md) y [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) preservado. Se conservan [LICENSE](../../LICENSE), [PRIVACY.md](../../PRIVACY.md) existente (modificado concomitantemente por EXTRA, no incluido por NOVA), [CHANGELOG.md](../../CHANGELOG.md), [CODE_OF_CONDUCT.md](../../CODE_OF_CONDUCT.md) y todos los informes históricos de `docs/chatsy/`.
- Atribución a Cherry Studio 2.2.8, AGPL-3.0-or-later y aviso de no afiliación con CherryHQ/CherryAI presentes en README, LICENSES, CONTRIBUTING y documentación de seguridad.
- `docs/website/` sigue marcado como contenido upstream heredado, no documentación CHATSY.

## 4. Identidad gráfica oficial y capturas reales

- **Recursos oficiales:** master congelado y assets generados de `resources/chatsy-branding/`; `pnpm chatsy:branding:check` verificado (46 assets / 19 recursos de app).
- **Banner principal:** [docs/assets/banner.png](../assets/banner.png), 2560×640 px, 517,424 bytes, SHA-256 `67a7af3b97e4e900e954552e53bc8fd76349d98ed89eb7572cdc0569479320f8`; composición sobria con `icon-512.png` oficial, textos de marca, fondo `#050C3F` y acentos muestreados del icono oficial. Integrado en ambos README.
- **Logotipo:** [docs/assets/icon-256.png](../assets/icon-256.png), copia exacta del oficial (256×256, SHA-256 `71a0ecec…ccaf7b4` coincide con el manifiesto de branding); avatar del repositorio se sube manualmente con `icon-1024.png` (ya existe, no se modificó).
- **Social Preview:** [docs/assets/social-preview.png](../assets/social-preview.png), 1280×640 px, 248,392 bytes, SHA-256 `68132d2d30ae3056c14c7d2e496274bc87a23253c2b531c74dd195d10e417252`; upload manual en GitHub Settings pendiente del propietario. No se incrusta en README.
- **Capturas reales:** 5 capturas reales de evidencia de validación (v0.2.1: `01-welcome.png`, `04-credential-vault.png`, `05-remote-catalog-consent.png`; v0.2.2: `02-main-workspace.png`, `03-chat-es-mx.png`), copiadas sin retoque, con versión, fecha, dimensiones, bytes y SHA-256 en [docs/assets/screenshots/README.md](../assets/screenshots/README.md). **No se fabricó ninguna captura ni resultado**. Se identifican como pendientes del propietario capturas adicionales de proveedores, knowledge/RAG, Skills/MCP y ajustes, además de la aprobación/upload de avatar y Social Preview.
- Reglas de iconografía, paleta, ubicaciones, dimensiones y política de badges en [docs/VISUAL_IDENTITY.md](../VISUAL_IDENTITY.md); sin badges de CI/tests ni “signed”/“stable” no verificables, y sin assets Cherry.

## 5. Infraestructura GitHub y auditoría de workflows

### 5.1 Workflows CHATSY integrados (no activos)

Los 4 workflows están en `.github/workflows/` con permisos mínimos (`contents: read` por defecto; `contents: write` solo en el job de Draft release; `issues: write` solo en upstream watch) y todas las acciones externas **fijadas a SHA completos** verificados el 2026-12-20 (`actions/checkout`, `setup-node`, `pnpm/action-setup`, `cache`, `upload-artifact`, `download-artifact`).

- `chatsy-ci.yml`: `pull_request`/`push` a `chatsy-development`/`workflow_dispatch`; validaciones docs/tipos/lint/branding/i18n/providers, tests en Ubuntu y build portable Windows sin secretos; sube artefactos, no publica.
- `chatsy-linux.yml`: solo `workflow_dispatch`; construye targets Linux (AppImage/TAR.GZ/deb/rpm) para pruebas, checksums y artefacto marcado **no validado** hasta C-01; no publica.
- `chatsy-release.yml`: solo `workflow_dispatch`; `draft` debe ser `true` (falla si no); preflight de versión/canal/consistencia; bloquea tag/release existentes; exige firma Ed25519 del manifiesto (`CHATSY_MANIFEST_SIGNING_ENABLED`, `CHATSY_MANIFEST_KEY_ID`, `docs/release/chatsy-release-public-key.pem`, secreto `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` en `chatsy-release`); firma `.sig.json` y verifica con la clave pública; genera manifiesto con `requiresDataBackup` y URL HTTPS; bloquea Stable salvo `CHATSY_SIGNING_ENABLED=true` + `CHATSY_STABLE_RELEASE_READY=true`, y bloquea versiones pre-release hasta que `build-portable-zip.mjs` soporte SemVer; publica solo **Draft** (publicación manual del propietario). Contrato de firma Windows: `CHATSY_WIN_CERT_PFX_BASE64`/`CHATSY_WIN_CERT_PASSWORD` (requiere actualización de `win-sign.js`, A-02).
- `chatsy-upstream-watch.yml`: `schedule` semanal + dispatch; lee `docs/UPSTREAM_TRACKER.md`, consulta releases/tags/commits/advisories públicos y solo abre issue/artefacto cuando hay novedad relevante; no hace commits, PRs ni merges; limitación conocida: la API de security advisories puede requerir permisos no disponibles en `GITHUB_TOKEN` y debe validarse/manual fallback antes de activar.

### 5.2 Auditoría de workflows heredados

La misión mencionó “23 workflows heredados”; el directorio real contenía **25** archivos heredados antes de integrar los 4 CHATSY (29 hoy). La auditoría completa (disparadores, permisos, secretos referenciados, acciones externas, runners, infraestructura) está en [WORKFLOW_AUDIT_NOVA.md](WORKFLOW_AUDIT_NOVA.md). Hallazgos clave:

- 26 nombres de secretos referenciados, incluidos credenciales CherryHQ/certificados/HSM, Apple/Microsoft, Tencent Cloud SCF, Sentry, Feishu, NPM, Anthropic, GitHub App de website y `TOKEN_GITHUB_WRITE`/`GITCODE_TOKEN`.
- Runner self-hosted `["self-hosted","windows-signing"]` en `release-target.yml`.
- 2 workflows con `pull_request_target` (`backport-release-fixes.yml`, `ci-cancel-closed-pr.yml`) y varios con `workflow_run`, escritura de contenidos/PRs/actions, publicación npm/snapshots y sync programado.
- **Acción obligatoria del propietario antes de cualquier push:** deshabilitar/archivar los 25 workflows heredados en GitHub Actions para evitar fallos por secretos CherryHQ o sincronizaciones no deseadas. NOVA no los modificó ni ejecutó. No se creó ningún secreto ni se usó infraestructura/credenciales de CherryHQ.
- `scripts/chatsy/check-providers.mjs`/branding verificados; no se modificó código funcional de EXTRA.

## 6. Seguridad, privacidad y auditoría upstream

- [UPSTREAM_AUDIT_001.md](UPSTREAM_AUDIT_001.md) verifica independientemente la release oficial **v2.2.9** (publicada 2026-12-20T03:50:04Z, tag `7ad25442d33eb358284edb2edba012f1143ef86c`, 12 commits sobre v2.2.8), los 5 PRs solicitados y actividad reciente de issues/PRs/Discussions.
- Resultados: la mayoría de fixes de v2.2.9 son **ALREADY FIXED** en CHATSY v0.2.2; el filtro regional de EmojiPicker es **REJECT**. PR #29098 **ADAPT** (alta, estabilidad), #29053 **ADAPT** (media-alta, descargas de modelos locales), #29148 y #29085 **REJECT** (rutas de código ausentes en 0.2.2), #29099 **INVESTIGATE** (componente diverge).
- Hallazgos de seguridad/stabilidad adicionales: **R-01 ADAPT crítica** (enmascarado de credenciales en texto libre de logs: PR #29003 ausente en CHATSY y QA issues abiertos #29176/#29175/#29177 sobre Basic/Bearer/argumentos string), **R-02 ADAPT alta** (SHA-256 obligatorio en instalación de agentes binarios, PR #29021 abierto; CHATSY `installBinary.ts` aún acepta receta sin `sha256`), **R-05 INVESTIGATE** (tools MCP ausentes en pi-durable v2.2.8, PR #28796 abierto), **R-11 reference** (firma de plugins/JWS, PR #28677), y reporte recurrente de respaldo bloqueado (#28604, causa ambiental documentada en guías). No se implementó ni fusionó ningún cambio upstream.
- Advisories públicos: 4 críticos de 2025 ya corregidos en versiones anteriores a 1.6.4/1.5.x; CHATSY se basa en 2.2.8 y conserva los riesgos residuales documentados (A-06/B-01/B-02) sujetos a aceptación del propietario. No se encontró nuevo advisory 2026 en esta revisión; la API de advisories debe validarse antes de activar el watch automático.
- Políticas actualizadas: [SECURITY.md](../../SECURITY.md), [SECURITY.es.md](../../SECURITY.es.md), [UPSTREAM_POLICY.md](../UPSTREAM_POLICY.md), [UPSTREAM_TRACKER.md](../UPSTREAM_TRACKER.md). Sin credenciales ni datos personales añadidos; sin merges automáticos; atribuciones/licencias preservadas.

## 7. Distribución

- [DISTRIBUTION.md](../DISTRIBUTION.md), [update-manifest.schema.json](../release/update-manifest.schema.json) y [update-manifest.template.json](../release/update-manifest.template.json) actualizados al contrato v1: URLs HTTPS obligatorias, `requiresDataBackup`, hashes SHA-256/SHA-512 reales, firma Ed25519 desacoplada `.sig.json`, estados de firma de artefacto, canales Dev/Beta/Stable y publicación sin entregar credenciales del repositorio privado (opciones: repo público, repo público de solo releases con token fine-grained protegido, o hosting estático con credenciales de solo subida). Los usuarios nunca reciben PAT/tokens/llaves.
- Evidencia v0.2.2 integrada: tamaño, SHA-256 y SHA-512 reales del ZIP; no se publicó ninguna release ni tag. Sin auto-publicación: `chatsy-release.yml` solo crea Draft y el propietario publica manualmente.
- Bloqueadores de distribución: clave pública Ed25519 + secretos/variables de firma (no existen aún), certificado/implementación Authenticode A-02 + renombrado de variables en `win-sign.js`, soporte SemVer pre-release en `build-portable-zip.mjs`, canal público/distribución y descriptor firmado, C-01/TAR.GZ para Linux, revisión legal N-07.

## 8. Native Updater — preparación para MISIÓN 014

[NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md) define infraestructura y contratos; [MISSION_014_EXTRA.md](MISSION_014_EXTRA.md) es el brief ejecutable para EXTRA (implementación pendiente de autorización). Cubre todos los puntos solicitados:

- GitHub Releases / feed HTTPS público y descubrimiento mediante descriptor de canal firmado; sin tokens privados en la app.
- Manifiesto v1 + firma Ed25519 obligatoria por canal; verificación de firma → hashes → extracción segura → Authenticode; checksums SHA-256/SHA-512.
- Windows x64 y Linux x64 (portable TAR.GZ para updater v1); SSD/USB con staging en el mismo volumen, `fsync`, preflight de espacio/FS, independencia de letra de unidad y rechazo de rutas absolutas persistidas.
- Preservación estricta de `chatsy-data/`; actualizaciones transaccionales con helper externo al árbol reemplazado, journal atómico, máquina de estados, recuperación idempotente ante interrupciones, rollback y respaldo automático completo antes de migraciones de datos.
- Eliminación controlada de archivos obsoletos solo desde inventario de app anterior, nunca `chatsy-data/`, archivos desconocidos ni siguiendo symlinks.
- Canales Stable/Beta/Dev con reglas SemVer 2.0.0 y cambio de canal explícito; sin autoinstalación al salir; updater deshabilitado por defecto (`CHATSY_APP_UPDATES_ENABLED=false`).
- **Resolución documental SemVer:** tags `vX.Y.Z`, `vX.Y.Z-beta.N`, `vX.Y.Z-rc.N`, `vX.Y.Z-dev.N` sin build metadata; EXTRA debe actualizar `build-portable-zip.mjs` y el chequeo de versión; mientras no exista, el preflight del release bloquea pre-release.
- **Resolución documental de firma:** Ed25519 para manifiestos/descriptores con clave pública fijada en app y repo (`docs/release/chatsy-release-public-key.pem`, pendiente de provisión por el propietario) y secreto solo en `chatsy-release`; Windows Authenticode obligatorio para Stable (A-02, contrato PFX/HSM con nombres CHATSY); firma de paquetes Linux pendiente de decisión; sin llaves privadas en repo/artefactos.

## 9. Roadmap congelado v1.0.0 y backlog

[ROADMAP.md](../../ROADMAP.md) mantiene **exclusivamente** los seis objetivos restantes de v1.0.0: Native Updater, Validación SSD/USB, Profile Manager, Linux x64, Native Artifacts, Seguridad/estabilidad y auditoría final. Registra como completados/base v0.2.2 (`c56b5f6bf9`) y la renovación local del repositorio. Backlog post-v1.0.0: **CHATSY Intelligence Monitor — PRIORIDAD ALTA** (consumo/distribución de contexto; tokens de entrada/salida/caché; cuotas por proveedor; costos de sesión; velocidad; estado Git; Skills/MCP/memoria/RAG; RAM/VRAM/métricas de modelos locales; solo métricas disponibles o estimaciones etiquetadas) y **generación de video** futura, sin fechas ni compromisos. No se amplió el alcance.

## 10. Validaciones ejecutadas (evidencia real)

Herramientas usadas con Node 26.15.1 vía fnm para respetar `engines`; sin ejecutar builds ni workflows.

| Validación | Resultado |
|---|---|
| Integridad staging `STAGING_MANIFEST.sha256` (39 archivos, 38 hashes) | 38/38 OK |
| HEAD/rama/estado inicial | `c56b5f6bf9`, `chatsy-development`, solo `?? docs/planning/` |
| Parseo YAML (10 archivos: dependabot, 4 issue forms + config, 4 workflows) | 10/10 OK |
| Parseo JSON (schema y template del manifiesto) | 2/2 OK |
| `check-doc-links.ts` (repo completo, incluye este informe) | **1,405 markdown, todos los enlaces válidos** |
| `verify-doc-structure.ts` / `verify-doc-frontmatter.ts` / `verify-agent-note-format.ts` | OK / OK / OK |
| `verify-translation-pairing.ts` | **489 pares OK** (incluye CONTRIBUTING EN/ZH) |
| `gen-doc-terminology.ts --check` / `gen-doc-index.ts --check` | OK / OK |
| `node scripts/chatsy/generate-branding-assets.mjs --check` | **46 branding assets, 19 app resources** OK |
| `node scripts/chatsy/check-providers.mjs` | **71 providers, 44 OpenAI-compatible**; OpenCode 67 modelos, Command Code 0; presets ACP OK |
| Hashes/dimensiones de assets integrados | banner 2560×640/517,424 B; social 1280×640/248,392 B; icon-256 coincide con manifiesto oficial; 5 capturas con dimensiones/bytes/SHA-256 verificados |
| Hooks de pre-commit (oxfmt/bilingual pairing) durante los commits 1–6 | Passed/restaurados correctamente; sin cambios ajenos incluidos |
| `git log` de integración | 6 commits de dominio con `Co-authored-by` registrados; sin push |

**No ejecutado / no reclamado:** builds de la app, tests unitarios/E2E, ejecución de workflows, publicación o liberación de artefactos, verificación en hardware Linux/USB/segunda PC/VM, creación de llaves/certificados. El árbol contiene cambios concurrentes ajenos no auditados por NOVA; las validaciones anteriores cubren los archivos de esta misión y el repo en su estado de trabajo actual.

## 11. Bloqueadores y pendientes del propietario

1. **Reconciliación de trabajo concurrente ajeno:** revisar/commitear el WIP externo (`src/**`, `package.json`/lock, `PRIVACY.md` v0.2.3, `RELEASE_V023.md`, `UPSTREAM_ADOPTION_MATRIX.md`, docs modificados) y alinear `PRIVACY.en.md`/docs con esa evolución antes de push.
2. **Autorización de push/activación:** nada remoto; confirmar owner, branch protection, environments `chatsy-release` (revisores) y `chatsy-public-distribution` si aplica.
3. **Retirar/deshabilitar los 25 workflows heredados** antes de cualquier push; no configurar secretos CherryHQ.
4. **Firma de manifiestos Ed25519:** generar keypair offline, commitear `docs/release/chatsy-release-public-key.pem`, fijar `CHATSY_MANIFEST_SIGNING_ENABLED`, `CHATSY_MANIFEST_KEY_ID` y secreto `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64`.
5. **A-02 Authenticode:** certificado/servicio, contrato CHATSY PFX/HSM, actualizar `scripts/packaging/win-sign.js` (nombres CHATSY) y validar firma; Stable bloqueado hasta cerrarlo.
6. **SemVer pre-release:** aprobar/implementar en MISIÓN 014 soporte `-beta.N/-rc.N/-dev.N` en `build-portable-zip.mjs` y consistencia de versión; hoy bloquea tags pre-release.
7. **Linux x64 C-01:** validación real, TAR.GZ target/config, evidencia; no anunciar soporte antes.
8. **Distribución pública:** decidir repo público/repo de releases/hosting y URL base HTTPS del feed/descriptor firmado; usuarios sin credenciales.
9. **Validar API de security advisories** para `chatsy-upstream-watch.yml` o mantener fallback manual; revisar `actionlint` al activar.
10. **Decisiones de seguridad pendientes:** R-01 (crítica, logs), R-02 (alta, SHA-256 instalación de agentes), R-05/R-11; no implementadas en esta misión.
11. **Recursos gráficos/finalización:** aprobar banner/social preview/avatar y subir avatar+Social Preview manualmente; proporcionar capturas reales adicionales para providers/knowledge/Skills-MCP/settings si se desean; no fabricar.
12. **Revisión legal N-07** y aceptación de riesgos residuales A-06/B-01/B-02 antes de distribución pública/stable.

## 12. Veredictos independientes

- **Documentación:** **APROBADA LOCALMENTE** — cobertura bilingüe completa (README/QUICKSTART/SECURITY/guías; CONTRIBUTING EN/ZH con pairing), datos v0.2.2 verificados, atribuciones preservadas, enlaces y checks de documentación en verde. Condición: reconciliar el WIP concurrente v0.2.3 (`PRIVACY.md`, etc.) y obtener push autorizado.
- **Infraestructura:** **APROBADA CON CONDICIONES** — 4 workflows integrados, permisos mínimos, acciones fijadas por SHA, Draft-only/no publicación automática, YAML válido; condición: deshabilitar los 25 workflows heredados y configurar environments/variables/secretos antes de cualquier push/activación.
- **Seguridad:** **APROBADA CON HALLAZGOS ABIERTOS** — políticas EN/ES y auditoría 001 completas; sin secretos/credenciales; A-02 pendiente, R-01/R-02 requieren decisión del propietario e implementación separada por EXTRA; no se hicieron merges/arreglos upstream en esta misión.
- **Distribución:** **APROBADA CON BLOQUEADORES** — contrato de distribución/manifiesto v1 y guías reales; sin publicación; bloqueada por llaves Ed25519, Authenticode, SemVer pre-release, C-01, canal público y N-07.
- **Preparación del Native Updater:** **APROBADA PARA HANDOFF A MISIÓN 014** — especificación y brief cubren SemVer, firma, GitHub Releases públicas, transacciones, rollback, backups, SSD/USB, letra de unidad, `chatsy-data`, limpieza controlada y canales; la implementación queda a EXTRA y las llaves/certificados al propietario. No se habilitó ni implementó el actualizador.

## 13. Restricciones respetadas

- ALWAYS PORTABLE preservado; sin instaladores, registro, autoactualizaciones ni telemetría; capturas reales y datos honestos.
- Sin credenciales, tokens ni datos personales añadidos; sin acceso a credenciales ajenas.
- Ingeniería funcional de EXTRA no modificada por NOVA; artefactos históricos y atribuciones/licencias AGPL preservados.
- Sin push, sin releases, sin cambio de visibilidad, sin activación/ejecución de workflows de publicación; sin merges upstream automáticos.
- Alcance v1.0.0 congelado; backlog post-v1.0.0 registrado; commits locales exclusivamente de la misión; avances guardados por etapas en este documento y en el historial de commits.

## 14. Próximo paso

Esperar autorización expresa del propietario antes de cualquier `git push`, activación de workflows o publicación. Tras autorización: reconciliar trabajo concurrente, deshabilitar workflows heredados, aprovisionar llaves/firma/canal público, ejecutar checks en CI y entregar a EXTRA la MISIÓN 014 usando [NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md) y [MISSION_014_EXTRA.md](MISSION_014_EXTRA.md).
