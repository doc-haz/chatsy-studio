# CHATSY STUDIO — Informe de lanzamiento del repositorio oficial (MISIÓN 017)

**Responsable:** NOVA · **Coordinación:** CHATSY · **Ingeniería:** EXTRA · **Auditor:** DIESEL
**Fecha:** 2026-12-20
**Repositorio oficial:** <https://github.com/doc-haz/chatsy-studio>
**Commit de referencia v0.3.1:** `b5393e94f113d7643b8a83b161b0a46783b868a8`
**Commit de renovación publicado (C1):** `9db24b3f4cf4e626f4dec2e71d0548b44cfa06f0`

> **Estado:** ejecutado con autorización expresa del propietario para el push del código fuente
> v0.3.1 y la renovación integral del repositorio oficial. Este informe se añade como un commit
> fast-forward de documentación sobre C1; no modifica código de aplicación ni historial. La release
> v0.3.1 permanece como **borrador pre-release no publicado** y sujeta a gates.

## TL;DR

- El repositorio oficial ya muestra la identidad de **CHATSY STUDIO**: README principal y es-MX,
  banner, logotipo, social preview en repo, cinco capturas reales y documentación actualizada a
  v0.3.1; descripción, homepage y topics corregidos (se retiró la homepage heredada de CherryAI).
- El código v0.3.1 y la documentación renovada se publicaron en `main` por **fast-forward**
  (`21dd300ffb → 9db24b3f4c`), sin force-push ni reescritura de historial; el árbol remoto coincide
  con el local.
- **GitHub Actions está deshabilitado** desde antes del primer push (`enabled:false`, 0 ejecuciones);
  los 25 workflows heredados siguen en cuarentena con **25/25 hashes** verificados y los 4 workflows
  CHATSY permanecen inactivos.
- La release preliminar **CHATSY STUDIO v0.3.1 — Native Updater Foundation** existe como **borrador
  pre-release** (ID `490508611`, `draft=true`, `prerelease=true`, sin tag y no visible al público),
  con el ZIP validado (449,495,914 bytes, SHA-256/SHA-512 verificados), checksums, notas, instrucciones
  portables, código fuente correspondiente/licencias y avisos: **12 assets `uploaded`**.
- **Nada se publicó como estable.** Gates pendientes: revisión legal **N-07**, validación física de
  **EXTRA**, subida manual de avatar/Social preview en GitHub, decisión sobre el hallazgo residual de
  rutas locales en la copia empaquetada de `docs/NORTON_DETECTIONS.md` dentro del ZIP validado (sin
  secretos), y todas las decisiones del updater productivo v0.3.2
  ([PRODUCTION_UPDATER_ACTIVATION_PLAN.md](PRODUCTION_UPDATER_ACTIVATION_PLAN.md)).

## 1. Preflight verificado

| Verificación | Resultado |
|---|---|
| Worktree aislado | `mission017-worktree` creado desde `b5393e94f1` en rama `mission017-official-launch`; working tree principal y rama `chatsy-development` sin cambios; MISIÓN 016 de EXTRA no fue tocada |
| Relación de ancestros | `21dd300ffb8b0ca9f59508b92a41bebb2a41225d` (`origin/main` previo) es ancestro de `b5393e94f1`; fast-forward verificado antes y durante el push |
| Integridad del commit v0.3.1 | `b5393e94f113d7643b8a83b161b0a46783b868a8` verificado; 63 archivos en el commit; sin cambios de código en esta misión |
| Cuarentena de workflows | **25/25** hashes SHA-256 coinciden con [DISABLED_WORKFLOWS_INVENTORY.md](DISABLED_WORKFLOWS_INVENTORY.md); `.github/workflows/` contiene solo los 4 `chatsy-*.yml` |
| Archivos prohibidos versionados | 0 rutas `dist/`, `.portable-build/`, `out/`, `node_modules/` ni `chatsy-data/`; solo `.env.example`; únicos `.pem` son los fixtures de pruebas `self-signed-cert.pem` y `self-signed-key.pem` |
| Escaneo de secretos | 28 coincidencias de patrones, **todas** en fixtures/placeholders/pruebas/parser de redacción (p. ej. el fixture de llave autofirmada de pruebas, tokens y claves de ejemplo de AWS/Slack/GitHub en tests, marcadores PEM en tests/código); **ninguna credencial, token ni llave productiva real** |
| Rutas locales privadas en repo | Saneados prefijos locales de usuario/workspace/auditoría en **23 documentos versionados** durante C1; coincidencias absolutas privadas restantes en el árbol publicado: **0** (este informe evita reproducirlas) |
| Artefacto v0.3.1 | `dist/CHATSY-STUDIO-0.3.1-win-x64-portable.zip`: **449,495,914 bytes**, SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`, SHA-512 `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`; coinciden exactamente con `SHA256SUMS-0.3.1.txt`, `SHA512SUMS-0.3.1.txt` y `RELEASE_V031.md` |
| Hashes de checksums externos | `SHA256SUMS-0.3.1.txt` (107 bytes) SHA-256 `57b86db0338e4a028fb360d7da084392e9c7efb40e7418c486dd2daaeec8489c`; `SHA512SUMS-0.3.1.txt` (171 bytes) SHA-256 `95c53a0953a9022e557157de844a88874d871f4c4fb5e92bb98b15c8300a1124` |
| Respaldo pre-push | `git bundle` local `chatsy-pre-official-push-20261220.bundle` (459,875,702 bytes; SHA-256 `ac7950f48180951fc3b28d3a986b7ff2cc88e3b43335871363ce6a1aee9614a7`) creado antes de las operaciones remotas (guardado fuera del repo) |
| Atribución y licencias | `LICENSE`, `LICENSES.md`, `THIRD_PARTY_NOTICES.md` y atribución a Cherry Studio 2.2.8 preservados; AGPL-3.0-or-later; aviso de Corresponding Source añadido en README/LICENSES/notas/borrador; revisión legal N-07 sigue pendiente |
| Higiene del ZIP validado | Escaneo de texto del ZIP: **1 entrada** con rutas locales antiguas (`docs/NORTON_DETECTIONS.md`: 1 ruta de usuario + 3 de workspace; 0 correos, 0 credenciales). El documento del repo fue saneado en C1, pero el artefacto validado no se reconstruyó (se preserva su hash/size). **Se reporta como hallazgo residual para decisión/rebuild antes de publicación**; el borrador sigue privado |

## 2. Renovación integral del repositorio

### 2.1 Presentación y documentación

- `README.md` (EN) y `README.es.md` (es-MX) actualizados a **v0.3.1 pre-release candidate**: estado
  honesto, evidencia real, límites (unsigned, Native Updater deshabilitado, validación física en
  curso, Linux pendiente C-01, Android proyecto móvil separado pendiente de desarrollo, macOS fuera
  de alcance), principios oficiales y enlaces a los nuevos informes.
- Documentos actualizados/verificados: `FEATURES.md`, `PROVIDERS.md`, `ROADMAP.md`,
  `QUICKSTART.md/.es.md`, `SECURITY.md/.es.md`, `PRIVACY.md/.en.md`, `CONTRIBUTING.md/.zh.md`,
  `LICENSES.md`, `CHANGELOG.md` (saneado), guías `docs/user/windows-portable` y `linux` (EN/es-MX),
  `docs/PRINCIPLES.md`, `docs/DISTRIBUTION.md`, `docs/README.md`, `docs/VISUAL_IDENTITY.md`,
  `docs/assets/README.md`, `docs/assets/screenshots/README.md`, `docs/UPSTREAM_POLICY.md`,
  `docs/UPSTREAM_TRACKER.md`.
- Nuevos documentos: [RELEASE_V031_PRELIMINARY_NOTES.md](RELEASE_V031_PRELIMINARY_NOTES.md),
  [PRODUCTION_UPDATER_ACTIVATION_PLAN.md](PRODUCTION_UPDATER_ACTIVATION_PLAN.md) y este informe.
- Plantillas: `0_bug_report.yml`, `1_feature_request.yml`, `2_question.yml`, `3_other.yml` y
  `pull_request_template.md` alineados con `main`, v0.3.1 y estado de plataformas; se **eliminó**
  `.github/ISSUE_TEMPLATE/3_others.yml` (plantilla heredada con enlaces de CherryHQ/CherryAI).
  `CODEOWNERS` actualizado a `@doc-haz`.
- Assets en `docs/assets/`: banner (2560×640), logo (256×256), social preview (1280×640) y cinco
  capturas reales con hashes/tamaños verificados contra el manifiesto; sin fabricar capturas nuevas.
  La subida manual del **avatar** y **Social preview** en GitHub queda pendiente del propietario
  (no expuesta por la API usada).

### 2.2 Metadatos del repositorio (antes → después)

| Campo | Antes | Después |
|---|---|---|
| Descripción | “CHATSY Studio — Hybrid AI Workspace for Local and Cloud Models, Advanced Reasoning, Agents and Productivity.” | “CHATSY STUDIO - Your AI. Your Data. Your Freedom. Local-first, privacy-first, multi-model portable AI workstation for Windows x64. ALWAYS PORTABLE - ALWAYS UPDATED - ALWAYS YOURS. No vendor lock-in, no mandatory subscriptions. v0.3.1 pre-release; Linux validation pending.” |
| Homepage | Homepage heredada de CherryAI (retirada) | `https://github.com/doc-haz/chatsy-studio` |
| Topics | (ninguno) | 17 topics: `agent-skills`, `ai-agents`, `ai-assistant`, `ai-workstation`, `chatsy`, `chatsy-studio`, `desktop-app`, `electron`, `llm`, `local-first`, `mcp`, `multi-model`, `no-vendor-lock-in`, `portable`, `privacy-first`, `rag`, `windows` |
| Issues | deshabilitadas | **habilitadas** (plantillas utilizables) |
| Private vulnerability reporting | deshabilitado | **habilitado** |
| Secret scanning / push protection | habilitados | habilitados (confirmado) |
| Relación de fork | fork de `CherryHQ/cherry-studio` | **se conserva** como atribución histórica/legal; GitHub no permite desvincularla por API sin recrear el repositorio. Decisión opcional del propietario |

## 3. Estado remoto y publicación del código

| Verificación remota | Evidencia |
|---|---|
| GitHub Actions antes del push | `PUT /repos/.../actions/permissions` → `{"enabled":false}` confirmado con GET antes de empujar |
| Push | `git push --porcelain origin HEAD:refs/heads/main`; salida `21dd300ffb..9db24b3f4c` **fast-forward**; duración 13.9 s; sin `--force`, sin tags, sin otras ramas |
| `main` remoto | `9db24b3f4cf4e626f4dec2e71d0548b44cfa06f0` (C1); árbol remoto `b6b24679f0913f8cbb83aa7ea98ccda04e59fa31` **idéntico** al local |
| Ramas / tags | Única rama remota `main`; **0 tags** (`git ls-remote --tags` vacío, API tags `[]`) |
| Releases públicos | **0** (consulta no autenticada a `/releases` devuelve `[]`; el borrador v0.3.1 no es visible) |
| GitHub Actions tras el push | `enabled:false`; `actions/runs` → `total_count: 0`; los 4 workflows presentes pero inactivos |
| Protección de `main` | Rama `protected=true`; `allow_force_pushes=false`, `allow_deletions=false`, `enforce_admins=false` |
| Protección de tags | Ruleset activo `Protect release tags v*` (id `30075696`, target `tag`, reglas `deletion` + `non_fast_forward`) |
| Archivos públicos | HTTP 200 para `README.md`, `README.es.md`, `docs/assets/banner.png`, `docs/assets/icon-256.png`, `docs/assets/social-preview.png` y las 5 capturas; README crudo contiene `v0.3.1`, `pre-release candidate` y el enlace al informe de lanzamiento |
| Enlaces y checks | `docs:check-links` sobre 1,421 archivos Markdown: **todos los enlaces válidos** |

> Este informe (C2) y las actualizaciones de matriz/checklist se publican como un commit
> fast-forward de documentación sobre C1; no cambia código de aplicación ni la release preliminar.
> El hash final de `main` se registra en el reporte de cierre de la misión.

## 4. Release preliminar v0.3.1 (borrador)

| Campo | Valor |
|---|---|
| ID | `490508611` |
| Nombre | `CHATSY STUDIO v0.3.1 — Native Updater Foundation` (em dash U+2014 verificado en servidor) |
| Estado | `draft=true`, `prerelease=true` — **PRE-RELEASE NO PUBLICADA**, oculta al público, sin tag creado |
| `tag_name` / `target_commitish` | `v0.3.1` / `b5393e94f113d7643b8a83b161b0a46783b868a8` (commit fuente v0.3.1) |
| URL de borrador | Página privada de borrador del repositorio; GitHub muestra un slug `untagged-…` temporal (no público; no usar como enlace público). La referencia estable es el ID `490508611` y `tag_name` `v0.3.1`. |
| Cuerpo | 11,899 caracteres; em dash UTF-8 correcto; identifica PRE-RELEASE, Windows x64, `NotSigned`, Native Updater deshabilitado, validación física en curso, Linux no homologado, Android separado, fuente correspondiente, licencias/avisos y limitaciones |
| Assets | **12/12 en estado `uploaded`** |
| Tags tras crear/adjuntar | **0** (el borrador no creó `v0.3.1` en refs) |
| Visibilidad pública | `/releases` sin autenticación → `[]` |

### 4.1 Assets del borrador

| Asset | Tamaño (bytes) | Estado |
|---|---:|---|
| `CHATSY-STUDIO-0.3.1-win-x64-portable.zip` | 449,495,914 | uploaded |
| `SHA256SUMS-0.3.1.txt` | 107 | uploaded |
| `SHA512SUMS-0.3.1.txt` | 171 | uploaded |
| `CHATSY-STUDIO-0.3.1-RELEASE-NOTES.md` | 10,563 | uploaded |
| `README-PORTABLE.txt` | 6,061 | uploaded |
| `LEEME.txt` | 6,827 | uploaded |
| `LICENSE` | 34,523 | uploaded |
| `LICENSE.electron.txt` | 1,096 | uploaded |
| `THIRD_PARTY_NOTICES.md` | 2,004 | uploaded |
| `LICENSES.md` | 7,005 | uploaded |
| `PRIVACY.md` | 12,401 | uploaded |
| `SOURCE_AND_LICENSES-0.3.1.txt` | 4,204 | uploaded |

### 4.2 Contenido obligatorio incluido

- **PRE-RELEASE / no estable**; Windows x64 únicamente.
- Ejecutable/Authenticode: **`NotSigned`** (A-02 abierto) + hashes/verificación.
- **Native Updater productivo deshabilitado** (`CHATSY_APP_UPDATES_ENABLED=false`; claves/feed/Auth
  de producción ausentes).
- **Validación física en curso**; **Linux todavía no homologado** (C-01); **Android** como proyecto
  móvil separado pendiente de desarrollo; macOS fuera de alcance.
- `SHA256SUMS-0.3.1.txt`, `SHA512SUMS-0.3.1.txt`, notas de release, instrucciones portables
  (`LEEME.txt`/`README-PORTABLE.txt` + enlaces a guías), información de código fuente correspondiente
  (repo + commit `b5393e94f1` + archivos fuente automáticos al publicar), licencias/avisos y
  limitaciones conocidas.
- Gate explícito: mantener como borrador hasta cerrar legal N-07, validación física de EXTRA y
  revisión del propietario; no publicar en Stable/`latest`.

## 5. Checklist de publicación

- [x] Autorización expresa del propietario para push del código fuente y renovación (MISIÓN 017).
- [x] Worktree aislado desde el commit aprobado; sin tocar `chatsy-development` ni MISIÓN 016.
- [x] Estado local/remoto, ancestros e integridad verificados; fast-forward confirmado.
- [x] Sin force-push ni reescritura de historial; solo `main` con refspec explícito; sin tags.
- [x] Escaneo de secretos y datos privados (solo fixtures/placeholders; 0 credenciales reales;
      rutas locales saneadas en repo; hallazgo residual del ZIP documentado).
- [x] Cuarentena íntegra de los 25 workflows (25/25 hashes) y 4 workflows CHATSY inactivos.
- [x] Actions deshabilitado antes del primer push; 0 ejecuciones tras el push.
- [x] Atribución, licencias y aviso AGPL/Corresponding Source preservados/añadidos (legal N-07
      sigue pendiente).
- [x] Renovación integral publicada y verificada (README, assets, metadatos, topics, plantillas).
- [x] Protección de `main` y regla de tags `v*` configuradas; private vulnerability reporting e
      Issues habilitados.
- [x] Release preliminar preparada como **borrador pre-release** con 12 assets y sin tag público.
- [ ] Subida manual de avatar y Social preview en GitHub Settings (pendiente del propietario).
- [ ] Revisión legal N-07 y cierre de obligaciones AGPL/distribución (pendiente).
- [ ] Validación física de EXTRA y validaciones de proveedores/VM/USB/Linux (pendiente).
- [ ] Decisión sobre rebuild del ZIP para eliminar rutas locales empaquetadas en
      `docs/NORTON_DETECTIONS.md` (o aceptación documentada) antes de publicar el borrador.
- [ ] Activación de workflows/environments y demás decisiones del updater v0.3.2 (pendiente).

## 6. Matriz de decisiones pendientes del propietario

> El detalle operativo del Native Updater v0.3.2 está en
> [PRODUCTION_UPDATER_ACTIVATION_PLAN.md](PRODUCTION_UPDATER_ACTIVATION_PLAN.md) (§12).

| ID | Decisión | Recomendación | Bloquea | Estado |
|---|---|---|---|---|
| M-01 | Subir manualmente el avatar oficial (`icon-1024.png`) y Social preview (`docs/assets/social-preview.png`) en GitHub Settings | Hacerlo desde la interfaz de GitHub; la API no expone estas cargas | Presentación completa del repo | Pendiente |
| M-02 | Relación de fork con `CherryHQ/cherry-studio` | Mantenerla como atribución histórica/legal; desvincular requeriría recrear el repo y perdería historial | Identidad visual GitHub | Pendiente (informativo) |
| M-03 | Rebuild/respin del ZIP v0.3.1 para sanear copias empaquetadas antiguas (`docs/NORTON_DETECTIONS.md`) o aceptación documentada | Recomendado regenerar y revalidar (cambia hash) antes de publicar el borrador; no reconstruir sin autorización expresa | Publicación de la release v0.3.1 | Pendiente |
| M-04 | Aprobación final para publicar el borrador v0.3.1 | Mantenerlo como borrador hasta cerrar N-07 + validación física + M-03 | Release v0.3.1 pública | Pendiente |
| M-05 | Habilitar Dependabot alerts/updates y protección adicional si se publica `chatsy-development` | Revisar tras decidir topología de ramas; Actions sigue deshabilitado | Gobernanza futura | Pendiente |
| U-01 | Autorizar ceremonia Ed25519 productiva (primaria + recovery) y custodios | Ceremonia offline con 2 roles, acta y respaldos cifrados separados | Todo el Native Updater productivo | Pendiente |
| U-02 | Elegir método Authenticode (A-02) | Azure Artifact Signing si califica jurisdicción; SignPath Foundation si califica OSS; OV cloud HSM si se requiere publisher propio; EV solo si requisito; nunca autofirmado/MSIX | Stable Windows / SmartScreen | Pendiente |
| U-03 | Presupuesto/contratación/jurisdicción/entidad legal para firma | Validar elegibilidad y cotización; sin contratación hoy | Firma A-02 | Pendiente |
| U-04 | Política de canales Beta/Dev (feed/descriptores, unsigned permitido, audiencia) | Beta/Dev solo testers/auditores con manifiesto firmado; Dev interno; Stable con Authenticode | Publicación de canales no-Stable | Pendiente |
| U-05 | Autorizar environment `chatsy-release`, reviewers/variables/secretos y habilitar Actions cuando corresponda | Solo tras revisión; Actions permanece deshabilitado hasta entonces | Ejecución del workflow de release | Pendiente |
| U-06 | Autorizar publicación controlada de v0.3.2 y política de tags `v*` | Draft → revisión → publicación manual; nunca automática | Publicación de release v0.3.2 | Pendiente |
| U-07 | Revisión legal N-07 (AGPL/source offer, assets/docs, marcas/proveedores) | Completar antes de Stable público; borrador v0.3.1 sigue privado | Distribución pública / Stable | Pendiente |
| U-08 | Validación física de EXTRA (SSD/USB, segunda PC, VM, Norton, proveedores en vivo) | Completar con evidencia real antes de publicar | Publicación de release | Pendiente |
| U-09 | Política de firma Linux y cierre C-01/POSIX | Definir antes de habilitar Linux; Linux sigue no soportado hoy | Linux updater/distribución | Pendiente |
| U-10 | Plan de rotación/revocación y custodios; retención de llaves/releases/rollbacks | Aprobar procedimiento y responsables; nunca reutilizar `keyId` | Operación productiva/incidentes | Pendiente |

## 7. Validaciones ejecutadas en esta misión

- `docs:check-links` (1,421 archivos Markdown): **OK, todos los enlaces válidos**.
- `docs:check-structure`, `docs:check-frontmatter`, `docs:check-notes`, `docs:check-pairing`,
  `docs:check-terminology`, `docs:check-index`: **OK** (exit 0).
- `chatsy:version:check`: `Version consistency OK: 0.3.1` (package/manifest/history/builder/identity/constants).
- `chatsy:branding:check`: 46 branding assets y 19 recursos de app **OK**.
- `chatsy:i18n:check`: `es-MX`/`es-ES` completos y traducidos (7,859 keys renderer; 425 keys main) **OK**.
- `chatsy:providers:check`: registro y presets de agentes validados sin credenciales ni red **OK**.
- `oxfmt --check` sobre archivos modificados JSON/YAML/CSS/HTML: **OK** (los 4 formularios YAML
  reformateados; Markdown no es gestionado por oxfmt en los hooks del repo); `git diff --check`: **OK**.
- Hooks de pre-commit (prek) ejecutados al crear C1: formato JSON/YAML y pairing bilingüe **OK**.
- **No se re-ejecutaron** las suites completas de unidad/build porque esta misión no modificó código
  de aplicación, dependencias ni empaquetado; la evidencia v0.3.1 existente (190/190 pruebas
  dirigidas; validación dinámica aislada 51/51 aserciones) permanece documentada en
  [RELEASE_V031.md](RELEASE_V031.md) y [NATIVE_UPDATER_VALIDATION.md](NATIVE_UPDATER_VALIDATION.md).
  No se declaran pruebas nuevas no ejecutadas.
- Escaneo de artefacto/base: SHA-256/SHA-512/tamaño verificados; escaneo de texto del ZIP reportó la
  entrada residual descrita en §1; comunicación HTTPS/listado/estado de assets y borrador verificado
  vía API.

## 8. Limitaciones y pendientes explícitos

- El borrador v0.3.1 **no está publicado**; no presentarlo como versión estable ni anunciarlo.
- El artefacto es **Windows x64**, **unsigned** y con **Native Updater productivo deshabilitado**.
- **Linux x64 sigue sin homologar** (C-01); **Android** es un proyecto móvil separado pendiente de
  desarrollo; macOS fuera de alcance.
- Avatar y Social preview en GitHub Settings requieren carga manual del propietario.
- Revisión legal N-07 y validación física/real de EXTRA siguen pendientes antes de distribución.
- El ZIP validado conserva una copia empaquetada de `docs/NORTON_DETECTIONS.md` con rutas locales
  (sin secretos) porque no se reconstruyó; el repo fuente ya las saneó. Decisión/rebuild en M-03.
- La relación de fork con CherryHQ se conserva como atribución; no se puede desvincular por API.
- Las decisiones U-01..U-10 del updater productivo v0.3.2 siguen pendientes; **no se generaron
  llaves productivas, no se contrataron certificados, no se activaron workflows y no se tocó la
  MISIÓN 016**.

## 9. Documentos relacionados

- [RELEASE_V031.md](RELEASE_V031.md) · [RELEASE_V031_PRELIMINARY_NOTES.md](RELEASE_V031_PRELIMINARY_NOTES.md)
- [PRODUCTION_UPDATER_ACTIVATION_PLAN.md](PRODUCTION_UPDATER_ACTIVATION_PLAN.md)
- [FIRST_PUSH_CHECKLIST.md](FIRST_PUSH_CHECKLIST.md) · [OWNER_BLOCKERS_MATRIX.md](OWNER_BLOCKERS_MATRIX.md)
- [DISABLED_WORKFLOWS_INVENTORY.md](DISABLED_WORKFLOWS_INVENTORY.md)
- [SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md) · [NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md)
- [REPOSITORY_RELEASE_READINESS.md](REPOSITORY_RELEASE_READINESS.md) ·
  [REPOSITORY_REVAMP_NOVA.md](REPOSITORY_REVAMP_NOVA.md)
