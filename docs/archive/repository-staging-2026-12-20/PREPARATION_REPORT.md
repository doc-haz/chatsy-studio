# MISIÓN 013-B — REPOSITORY REVAMP PREPARATION — Informe de preparación

**Proyecto:** CHATSY STUDIO · **Repositorio oficial:** https://github.com/doc-haz/chatsy-studio
**Responsable:** NOVA · **Fecha:** 2026-12-20 · **Estado:** preparación externa **COMPLETA**, pendiente de autorización del propietario para integrar
**Carpeta entregable:** `C:\Azuara\CHATSY_REPOSITORY_STAGING` (fuera del repositorio activo)
**Fuente principal:** `docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md` (leído en solo lectura)
**Contexto:** al inicio de la misión EXTRA estaba en consolidación v0.2.2; durante la preparación EXTRA commiteó `c56b5f6bf9` (`release(chatsy): v0.2.2 portable consolidation of hotfixes`) en `chatsy-development`. NOVA no modificó el árbol de trabajo compartido.

---

## 1. Resumen ejecutivo

Se preparó una carpeta de staging externa con todos los borradores solicitados para la renovación del
repositorio oficial, sin tocar el repositorio activo:

- **Documentación profesional:** README en inglés + espejo en español (México), FEATURES, ROADMAP,
  QUICKSTART, SECURITY, CONTRIBUTING, LICENSES, PRINCIPLES e índice `docs/README.md`.
- **Plantillas GitHub:** formularios de issue (bug, feature, pregunta, otro + config con canal privado
  de seguridad), plantilla de Pull Request, CODEOWNERS y Dependabot ampliado.
- **Identidad visual:** estructura gráfica del README definida con recursos oficiales; icono oficial
  `icon-256.png` copiado y verificado por SHA-256; banner, social preview y capturas reales quedan
  documentados como **pendientes** (no se fabricaron ni se añadieron al README).
- **Guías de distribución:** guías Windows y Linux en inglés y español (México). Linux queda marcado
  explícitamente como **NO SOPORTADO / validación pendiente (C-01)**.
- **Infraestructura de distribución:** estrategia de publicación, manifiestos de actualización
  (esquema + plantilla), checksums, firma digital, protección de secretos, canales Stable/Beta/Dev y
  borradores de workflows `chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`.
- **Vigilancia upstream permanente:** `docs/UPSTREAM_POLICY.md`, `docs/UPSTREAM_TRACKER.md` y borrador
  `chatsy-upstream-watch.yml` (NOVA responsable), con referencia Cherry Studio `2.2.8` / commit
  `c7f224673d6e9e1e56344232308daee827d8091b`, clasificación ADOPT/ADAPT/DEFER/REJECT y prohibición de
  merges automáticos.
- **Roadmap:** alcance v1.0.0 congelado en los 8 objetivos indicados; backlog post-v1.0.0 con
  **CHATSY Intelligence Monitor (prioridad alta)** y generación de video como funcionalidad futura.
- **Control de entrega:** `PROGRESS.md` (avance por etapas), `INVENTORY.md` (inventario y mapeo),
  `STAGING_MANIFEST.sha256` (hashes de todos los archivos) y este informe.

**Nada fue integrado, commiteado, pusheado, publicado ni activado.** No se accedió a credenciales
personales. Todo el trabajo de NOVA fue de solo lectura sobre el repositorio activo y de escritura
únicamente en `C:\Azuara\CHATSY_REPOSITORY_STAGING`.

---

## 2. Estructura de la carpeta de staging

```text
C:\Azuara\CHATSY_REPOSITORY_STAGING\
├── PROGRESS.md                  # Bitácora de etapas (recuperación ante timeout)
├── INVENTORY.md                 # Inventario, mapeo a rutas finales, assets pendientes y retiros
├── PREPARATION_REPORT.md        # Este informe
├── STAGING_MANIFEST.sha256      # SHA-256 de todos los archivos (excluye a sí mismo)
└── root/                        # Espejo de la raíz futura del repositorio
    ├── README.md
    ├── README.es.md
    ├── FEATURES.md
    ├── ROADMAP.md
    ├── QUICKSTART.md
    ├── SECURITY.md
    ├── CONTRIBUTING.md
    ├── LICENSES.md
    ├── .github/
    │   ├── CODEOWNERS
    │   ├── dependabot.yml
    │   ├── pull_request_template.md
    │   ├── ISSUE_TEMPLATE/{0_bug_report,1_feature_request,2_question,3_other,config}.yml
    │   └── workflows/{chatsy-ci,chatsy-linux,chatsy-release,chatsy-upstream-watch}.yml
    └── docs/
        ├── README.md
        ├── PRINCIPLES.md
        ├── VISUAL_IDENTITY.md
        ├── DISTRIBUTION.md
        ├── UPSTREAM_POLICY.md
        ├── UPSTREAM_TRACKER.md
        ├── assets/{icon-256.png,README.md,screenshots/README.md}
        ├── release/{update-manifest.schema.json,update-manifest.template.json}
        └── user/{windows-portable.md,windows-portable.es.md,linux.md,linux.es.md}
```

**Conteo final:** 39 archivos (4 meta de staging + 35 borradores en `root/`). El detalle completo,
acción propuesta y propósito de cada archivo está en `INVENTORY.md`.

---

## 3. Documentación profesional preparada

| Archivo | Idioma | Decisiones y contenido clave |
|---|---|---|
| `root/README.md` | Inglés | Fachada GitHub; estado honesto de pre-release/candidato interno, sin firma, validaciones pendientes; principios; distribución Windows; enlaces a documentación; comandos de desarrollo; seguridad; licencia/atribución; upstream watch. Usa el icono oficial `docs/assets/icon-256.png` a 128×128 y badges verificables (licencia, estado, Windows, Linux pendiente, versión 0.2.2). No incluye banner/capturas inexistentes. |
| `root/README.es.md` | Español (México) | Espejo íntegro del README en inglés, con el mismo estado y advertencias. |
| `root/FEATURES.md` | Inglés | Matriz de capacidades basada en la §1.2 del informe NOVA, con estados **Verified / Partial / Experimental / Pending / Out of scope**; incluye límites, números verificados del corte (71 proveedores / 44 OpenAI-compatible, 6 skills integradas, 11 code-mate, etc.), no-afirmaciones explícitas de v0.2.2 y enlaces a evidencia. |
| `root/ROADMAP.md` | Inglés | Plan (no anuncio). Alcance v1.0.0 **congelado** con los 8 objetivos indicados; condiciones de salida existentes (A-02, N-07, C-01, etc.) como compuertas, no como scope nuevo; **backlog post-v1.0.0**: CHATSY Intelligence Monitor — prioridad alta (con detalle de métricas y regla de mostrar solo disponibles o estimaciones etiquetadas) y generación de video como funcionalidad futura; versionado y canales. |
| `root/QUICKSTART.md` | Inglés | Verificación SHA-256/512, extracción, ejecución, datos en `chatsy-data/`, vault, actualización manual segura, movimiento/USB, respaldo/recuperación, Norte/Norton, desinstalación, limitaciones y sección Linux marcada como no soportada/pendiente. |
| `root/SECURITY.md` | Inglés | Política raíz: versiones soportadas (0.2.2 candidato interno; históricas sin soporte; Linux no soportado), reporte privado por GitHub Security Advisories, alcance del vault, red/telemetría, portabilidad, integridad/firma, Norton, riesgos residuales y divulgación/atribución. Reemplaza la versión en español como fachada; el detalle técnico queda en `docs/chatsy/SECURITY.md`. |
| `root/CONTRIBUTING.md` | Inglés | Guía propia CHATSY (sin enlaces/labels CherryHQ): principios, entorno Node 26.15.0/pnpm 12.6.0, modelo de ramas propuesto (`chatsy-development` → `main`), checks obligatorios, pruebas (nota de `release-workflow` y bash), DCO `Signed-off-by`, governance documental, política upstream, seguridad y licencias. |
| `root/LICENSES.md` | Inglés | Mapa de licencias y atribuciones: AGPL-3.0-or-later, Cherry Studio 2.2.8 (tag/commit), Electron MIT, Chromium, dependencias en `app.asar`, utilidades nativas, `resources/licenses/ui`, avisos empaquetados, marcas; aclara que la revisión legal N-07 sigue pendiente. |
| `root/docs/PRINCIPLES.md` | Inglés | Separa explícitamente **principios de diseño**, **capacidades verificadas** y **objetivos futuros**. Define los 8 principios oficiales y aclara que “ALWAYS UPDATED” no significa auto-update disponible hoy. |
| `root/docs/README.md` | Inglés | Índice documental; secciones de docs CHATSY, usuario, visual, distribución, upstream, dev y `website` marcado como contenido upstream de Cherry que no debe publicarse como CHATSY. |

**Conservados sin re-draft:** `LICENSE`, `PRIVACY.md`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md`,
`CODE_OF_CONDUCT.md`, `docs/chatsy/**`, `docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md`, `docs/dev/**`
y recursos de branding. Extensión: NOVA no tocó el repo; al integrar, el propietario deberá reconciliar
los cambios v0.2.2 consolidados por EXTRA (`c56b5f6bf9`) con los nuevos documentos.

---

## 4. Identidad visual

- **Fuente de verdad:** `resources/chatsy-branding/master/chatsy-studio-icon-master.png` (1254×1254,
  PNG con transparencia, SHA-256 `877ec743c3a86a0d8bde4b46ffbb48d8e38625ccad77bc5a67345a68a71fc265`),
  congelada; no se modificó ni se rediseñó.
- **Asset oficial copiado al staging:** `root/docs/assets/icon-256.png` desde
  `resources/chatsy-branding/generated/png/icon-256.png`. SHA-256 verificado:
  `71a0ecec79e9301976d75d611e5b9d82b1de4a1d3c73d342e4f1f50e4ccaf7b4`, idéntico al manifiesto oficial.
- **Documentado en `root/docs/VISUAL_IDENTITY.md`, `root/docs/assets/README.md` y
  `root/docs/assets/screenshots/README.md`:**
  - **Banner principal (pendiente):** `docs/assets/banner.png`, 2560×640 px (display 1280×320), fondo
    `#050C3F`, icono oficial + nombre/tagline, sRGB, < 1 MiB, aprobación del propietario; no se añade al
    README hasta existir (no se fabricó).
  - **Logotipo/avatar:** README usa `docs/assets/icon-256.png`; avatar del repo se sube manualmente con
    el oficial `icon-1024.png` (SHA-256 `24c3812e808f6b2390fab499dcca7964117361f480b75ee318a12be56db0d7fc`,
    verificado contra el manifiesto oficial).
  - **Social Preview (pendiente):** `docs/assets/social-preview.png`, 1280×640 (2:1), icono oficial sobre
    `#050C3F`, subida manual en GitHub Settings; sin capturas falsas.
  - **Capturas reales (pendientes):** `docs/assets/screenshots/01-main-chat.png`, `02-providers.png`,
    `03-knowledge-rag.png`, `04-skills-mcp.png`, `05-credential-vault-portable.png` (opcional
    `06-settings-es-mx.png`), 1440×900/1600×1000 PNG, build real CHATSY v0.2.2+, perfil de prueba limpio,
    sin datos sensibles, con versión/commit/fecha/SHA-256/aprobación registrados.
  - **Iconografía:** solo derivados oficiales `resources/chatsy-branding/generated/**`; nada de Cherry.
  - **Badges permitidos:** licencia AGPL, estado pre-release/candidato interno, Windows x64 portable,
    Linux x64 (validation pending), versión 0.2.2; prohibidos CI/tests hasta workflows CHATSY activos,
    “stable/signed” mientras no aplique y cualquier badge/enlace CherryHQ/CherryAI.
- **Verificación de hashes:** los valores de `icon-256.png` e `icon-1024.png` en
  `root/docs/VISUAL_IDENTITY.md`, `root/docs/assets/README.md` y este informe se contrastaron
  programáticamente contra `resources/chatsy-branding/generated/manifest.json`.

---

## 5. Infraestructura de distribución (borradores, no activos)

**Estrategia (`root/docs/DISTRIBUTION.md`):**

- **Estado actual:** sin releases públicos CHATSY, sin CI/CD CHATSY, sin feed updater, `publish: []`,
  `CHATSY_APP_UPDATES_ENABLED=false`, URL `.invalid`; artefactos Windows sin firma (A-02).
- **Distribución a usuarios sin credenciales del repositorio privado:** el usuario solo descarga
  artefactos/checksums/manifiestos/notas desde un canal público aprobado; nunca recibe PAT, claves SSH
  ni secretos del repo. Opciones documentadas: (A) hacer público el repo antes de Stable y usar GitHub
  Releases; (B) repositorio público dedicado de releases con token fino `contents:write` limitado al repo
  público y guardado en environment protegido `chatsy-public-distribution`; (C) hosting estático con
  credencial de subida protegida. Los tokens nunca se exponen en PRs, logs, artefactos ni la app.
- **Checksums:** SHA-256/SHA-512 externos del ZIP + `SHA256SUMS.txt` interno; reutiliza el empaquetado
  en streaming y `check-chatsy-artifacts` antes de escribir en `dist/`; hashes históricos intactos.
- **Firma digital:** A-02 abierto; Stable bloqueado mientras no haya Authenticode válido y verificado con
  `Get-AuthenticodeSignature`. El workflow mapea secretos CHATSY del environment protegido
  `chatsy-release` y deja explícito que el script actual `win-sign.js` usa nombres HSM heredados
  `CHERRY_CERT_*`; el propietario debe aprobar implementación/nombres CHATSY antes de activar. Firma
  opcional de checksums (GPG/minisign) pendiente de decisión. Nada de certificados en el repo.
- **Canales:** tabla Dev/Beta/Stable con tags, audiencia, tipo de release, firma y auto-update (ninguno
  hoy). El workflow siempre crea **Draft**; `draft=false` se rechaza; publicación final manual del
  propietario. Nota: `UpgradeChannel` interno no es operativo mientras el updater está apagado.
- **Manifiestos de actualización:** esquema JSON `docs/release/update-manifest.schema.json` (v1) +
  plantilla con placeholders; el workflow de release genera un manifiesto real con tamaño/hashes/firma
  y lo adjunta al Draft. **No lo consume la app hoy** (Native Updater no existe).
- **Protección de secretos:** permisos mínimos (`contents: read`; `contents: write` solo en el job de
  Draft), environments con revisores, `persist-credentials: false`, sin secretos en PRs/forks, actions a
  fijar por SHA antes de activar, Dependabot/secret scanning/branch protection, retirar workflows
  upstream con secretos CherryHQ. Lista solo de nombres de secretos (sin valores).
- **Workflows borrador:**

| Workflow | Trigger propuesto | Controles clave | Estado |
|---|---|---|---|
| `chatsy-ci.yml` | PR (`chatsy-development`, `main`), push `chatsy-development`, dispatch | Ubuntu validate (tipos, lint, formato, `git diff --check`, `chatsy:branding/i18n/providers:check`, `docs:check`), Ubuntu full tests (bash disponible), Windows portable build + upload artifact sin secretos | **Borrador, no activo** |
| `chatsy-linux.yml` | Solo `workflow_dispatch` | Instala prerequisitos, build Linux x64 para targets indicados (propuesto AppImage tar.gz deb rpm), checksums por plataforma, artefacto marcado **UNVALIDATED**; sin publicación | **Borrador, no activo; bloqueado por C-01** |
| `chatsy-release.yml` | Solo `workflow_dispatch` | Preflight de consistencia de versión (package.json, `CHATSY_VERSION`, product-manifest, release-history, releaseInfo, IDENTITY), rechazo de `draft=false`, exigencia de firma+`CHATSY_STABLE_RELEASE_READY` para Stable, build Windows opcionalmente firmado, verificación de checksums, generación de manifiesto, notas desde `release-info` + nota ES, creación de **Draft** + `--prerelease` para Dev/Beta; nunca publica | **Borrador, no activo** |
| `chatsy-upstream-watch.yml` | Semanal (lunes 14:00 UTC) + dispatch con `force_report` | Lee referencia del tracker, consulta releases/tags/HEAD/compare/avisos (best-effort), relevanta solo con novedad, abre issue `[UPSTREAM WATCH]` y artifact; sin cambios de código, merges ni edición del tracker | **Borrador, no activo** |

Los borradores incluyen cabecera visible de “DRAFT — NOT ACTIVE” y viven fuera del repositorio activo.

---

## 6. Política permanente de vigilancia upstream (CHATSY UPSTREAM WATCH)

- **Responsable:** NOVA.
- **Upstream vigilado:** https://github.com/CherryHQ/cherry-studio
- **Referencia registrada:** Cherry Studio **2.2.8**, tag `v2.2.8`, commit
  `c7f224673d6e9e1e56344232308daee827d8091b` (2026-12-10, `chore(release): prepare v2.2.8`), resuelto
  localmente en solo lectura; `CHATSY_UPSTREAM_VERSION='2.2.8'` en `src/shared/utils/constants.ts`.
- **Documentos:**
  - `root/docs/UPSTREAM_POLICY.md`: propósito, alcance (releases, tags, commits, avisos de seguridad),
    prohibiciones (sin merges automáticos, sin sobrescribir personalizaciones, sin código upstream sin
    auditoría y autorización, v1.0.0 congelado, preservar licencias/atribuciones), proceso de detección
    → triage NOVA → instrucciones para EXTRA → autorización del propietario → integración y
    actualización del tracker; definiciones **ADOPT / ADAPT / DEFER / REJECT**; checklist de conflicto
    con branding, ALWAYS PORTABLE, Native Updater, Profile Manager, Linux, vault, privacidad,
    empaquetado, dependencias y licencias; prioridad a correcciones de seguridad; informe solo con
    novedades relevantes; gobierno de la automatización con límites de API de avisos.
  - `root/docs/UPSTREAM_TRACKER.md`: tabla de referencia (version/tag/commit/fecha/constante/baseline
    CHATSY/last review/workflow status), bitácora de watch y procedimiento de actualización.
  - `root/.github/workflows/chatsy-upstream-watch.yml`: borrador no activo; reporta solo si hay release/
    tag más nuevo, comparación relevante o avisos accesibles (o `force_report`); `workflow_dispatch`
    manual; issue único `[UPSTREAM WATCH]` + artifact; no modifica código/tracker ni hace merges.

---

## 7. Roadmap: alcance congelado y backlog

- **Alcance v1.0.0 congelado (8 objetivos, sin ampliaciones):** Consolidación v0.2.2; Renovación del
  repositorio; Native Updater; Validación SSD/USB; Profile Manager; Linux x64; Native Artifacts;
  Auditoría final multiplataforma.
- **Condiciones existentes (no scope nuevo):** G-01 firma Authenticode (A-02), G-02 revisión legal
  (N-07), G-03 Linux/C-01, G-04 validación viva de proveedores, G-05 VM/segunda PC/USB/Norton, G-06
  riesgos residuales A-06/B-01/B-02, G-07 documentación, G-08 CI/CD, G-09 consistencia de versión.
- **Backlog post-v1.0.0 registrado en `ROADMAP.md`:**
  - **CHATSY Intelligence Monitor — PRIORIDAD ALTA:** panel de información de sesión con consumo y
    distribución del contexto; tokens de entrada, salida y caché; cuotas disponibles por proveedor;
    costos de sesión; velocidad de generación; estado Git; Skills, MCP, memoria y RAG; RAM, VRAM y
    métricas de modelos locales. Regla explícita: mostrar solo métricas disponibles o estimaciones
    identificadas como tales; nunca inventar valores; local-first/privacidad; provider-agnostic. **No
    pertenece a v1.0.0 ni está implementado.**
  - **Generación de video:** funcionalidad futura (sin versión/fecha, sin diseño aprobado; no
    implementada). **No pertenece a v1.0.0.**

---

## 8. Hallazgos y bloqueadores detectados (no amplían el alcance)

1. **Versiones prerelease y build portable:** `scripts/chatsy/build-portable-zip.mjs` exige SemVer
   numérico estable (`/^\d+\.\d+\.\d+$/`). Por tanto, los tags de canal propuestos `vX.Y.Z-beta.N`,
   `-rc.N`, `-dev.N` **no pueden construirse hoy** con ese script. Los borradores de canal los
   documentan y el preflight de `chatsy-release.yml` falla rápido con explicación; se requiere decisión
   y cambio autorizado del script (o estrategia alterna de tags) antes de usar Beta/Dev/RC con sufijos.
   *(Hallazgo verificado en el código actual, no se modificó.)*
2. **Firma Authenticode (A-02):** `scripts/packaging/win-sign.js` usa `WIN_SIGN=1` y variables de estilo
   HSM `CHERRY_CERT_PATH` / `CHERRY_CERT_KEY` / `CHERRY_CERT_CSP`; no hay certificado CHATSY ni
   implementación PFX con contraseña. El workflow de release mapea secretos CHATSY de environment
   protegido a esas variables (pendiente renombrar/implementar con nombres CHATSY y aprobar
   provisionamiento) y verifica `Get-AuthenticodeSignature`; Stable permanece bloqueado.
3. **Consistencia de versión:** la consolidación v0.2.2 de EXTRA (`c56b5f6bf9`) se commiteó durante la
   preparación; la consistencia de versiones debe re-verificarse en la integración autorizada. La
   verificación del workflow de release es inline; se recomienda crear también un script/check
   permanente `chatsy:version:check`. No se modificó el trabajo de EXTRA.
4. **Avisos de seguridad upstream vía API:** el endpoint de advisories puede no ser accesible con
   `GITHUB_TOKEN` por defecto. El workflow reporta explícitamente “API unavailable — manual check
   required” (no asume ausencia) y la política exige verificación manual como fallback. Validar
   permisos antes de activar.
5. **Workflows upstream heredados:** `.github/workflows/` contiene 25 archivos (el informe de
   inteligencia citaba 23) con referencias a secretos/infraestructura CherryHQ, certificados Cherry,
   runners self-hosted y sync de website. Deben desactivarse/archivarse antes de activar los
   `chatsy-*` para evitar ejecuciones ruidosas o no deseadas. No se tocaron.
6. **Legal N-07 y licencias:** mapa `LICENSES.md` y avisos preservados; la revisión legal formal sigue
   pendiente. El `THIRD_PARTY_NOTICES.md` existente (actualizado en la consolidación v0.2.2) se conserva
   sin cambios.
7. **Assets pendientes:** banner, social preview y capturas reales no existen; cualquier intento de
   generarlos requiere autorización del propietario (y las capturas requieren build real). No se
   fabricó ninguna imagen ni resultado de prueba.
8. **CODEOWNERS:** se usó `@doc-haz` (cuenta propietaria del repo según URL/remoto); confirmar cuenta o
   equipo antes de activar protecciones.

---

## 9. Validaciones ejecutadas realmente (sin tocar el repo)

| Validación | Comando / método | Resultado |
|---|---|---|
| Sintaxis YAML/JSON de borradores | Parseo con el paquete `yaml` del repo sobre los 10 YAML (dependabot, 4 issue forms + config, 4 workflows) + 2 JSON (`update-manifest.schema.json`, `update-manifest.template.json`) | **12/12 OK** |
| Enlaces relativos Markdown | Script Node sobre todos los `.md`/`.txt` de `root/`, resolviendo contra staging y como respaldo la misma ruta del repo fuente; ignorando URLs http/# | **323 enlaces revisados, 0 rotos** |
| Integridad del icono oficial | SHA-256 de `root/docs/assets/icon-256.png` vs `resources/chatsy-branding/generated/manifest.json`; SHA-256 de `icon-1024.png` fuente vs manifiesto | **Coinciden** (`icon-256`: `71a0ecec…7b4`; `icon-1024`: `24c3812e…7fc`) |
| Referencia upstream | `git rev-parse v2.2.8` / `git rev-list -n 1 v2.2.8` / `git log -1 --format=… v2.2.8` (solo lectura) | **`c7f224673d6e9e1e56344232308daee827d8091b`**, 2026-12-10, `chore(release): prepare v2.2.8` |
| Estado del repositorio activo | `git rev-parse HEAD`, `git branch --show-current`, `git status --short` al cierre (solo lectura; EXTRA avanzó de forma independiente durante la misión) | HEAD `c56b5f6bf95847653ad61431bbba9b88b3d5f35c` (`chatsy-development`, `release(chatsy): v0.2.2 portable consolidation of hotfixes`); `git status --short` solo muestra `?? docs/planning/`; **ningún archivo de staging dentro del repo** |
| Manifiesto de integridad de staging | `STAGING_MANIFEST.sha256` generado sobre todos los archivos finales (excluye a sí mismo) | Generado; ver §12 |

**No ejecutado en esta misión (no se declara como hecho):** builds, pruebas unitarias/E2E, ejecución de
la app, llamadas en vivo a proveedores, ejecución/activación de workflows, `pnpm docs:check` sobre la
integración real, publicación de releases, commits, push, ni verificación de firma. No se usaron
credenciales. Las evidencias de validaciones pasadas citadas en la documentación provienen de los
documentos/reportes existentes del repo y están etiquetadas como tales.

---

## 10. Restricciones cumplidas

- No se modificó el repositorio activo `C:\Azuara\Chatsy Studio` (solo lecturas).
- No se interfirió con EXTRA; su consolidación v0.2.2 (`c56b5f6bf9`) avanzó de forma independiente y NOVA no la modificó.
- No se hicieron commits ni push.
- No se publicaron releases.
- No se activaron workflows (borradores fuera de `.github/workflows` del repo).
- No se accedió a credenciales personales ni secretos.
- Se preservaron licencias y atribuciones upstream (AGPL-3.0-or-later, Cherry Studio 2.2.8, avisos de terceros).
- No se amplió el alcance de v1.0.0; Intelligence Monitor y video quedaron en backlog post-v1.0.0.
- Progreso guardado por etapas en `PROGRESS.md`.

---

## 11. Checklist de integración futura (solo tras autorización del propietario)

1. Confirmar el estado de aceptación de la consolidación v0.2.2 (`c56b5f6bf9`) y revisar la evidencia
   actualizada de `RELEASE_V022.md`/`PORTABLE_VALIDATION.md`; reconciliar los cambios v0.2.2 de
   `README.md`, `CHANGELOG.md`, `SECURITY.md`, `THIRD_PARTY_NOTICES.md`, etc. antes de sustituir.
2. Revisar y aprobar el contenido de `root/` (documentación, plantillas, política upstream, guías y
   borradores de workflows). No integrar los meta-archivos de staging salvo que se decida archivarlos
   en `docs/planning/`.
3. Integrar por bloques revisables y commits separados: (a) documentación raíz + `docs/PRINCIPLES.md`,
   `docs/README.md`; (b) plantillas GitHub + CODEOWNERS + dependabot; (c) docs de usuario, visual y
   assets oficiales; (d) distribución/upstream docs; (e) borradores de workflows solo cuando el
   propietario decida activarlos. Evitar copiar assets pendientes inexistentes.
4. Ejecutar en el repo integrado (no antes): `pnpm docs:check`, `pnpm chatsy:branding:check`,
   `pnpm chatsy:i18n:check`, `pnpm chatsy:providers:check`, typecheck/lint/formato y las pruebas que
   correspondan; corregir enlaces/checks si algo falla. No declarar pruebas no ejecutadas.
5. Configurar GitHub: protección de ramas `main`/`chatsy-development` y tags `v*`, environments
   `chatsy-release` (revisores obligatorios) y opcional `chatsy-public-distribution`, secret scanning +
   push protection, actions fijadas por SHA, Dependabot, CODEOWNERS confirmado; desactivar/archivar
   workflows upstream no aplicables. Validar permisos de la API de avisos upstream.
6. Resolver bloqueadores antes de Stable: A-02 firma Authenticode + implementación de firma;
   actualización autorizada del script de build para SemVer prerelease o decisión de tags alterna;
   C-01 Linux (incluido target TAR.GZ); N-07 revisión legal; validaciones vivas de proveedores,
   VM/segunda PC, USB/SSD y Norton controlado.
7. Añadir banner, social preview y capturas reales solo cuando existan y estén aprobados; entonces
   actualizar README (EN/ES) y `docs/assets/**`, y volver a ejecutar `pnpm docs:check`.
8. Activar únicamente los workflows aprobados, uno por uno, tras revisión; nunca publicar releases
   automáticamente desde push; publicación final manual del propietario.

---

## 12. Cierre

- **Entregable:** `C:\Azuara\CHATSY_REPOSITORY_STAGING` con 39 archivos (meta + 35 borradores), inventario
  (`INVENTORY.md`), bitácora (`PROGRESS.md`), manifiesto SHA-256 (`STAGING_MANIFEST.sha256`) y este
  informe.
- **Verificación de integridad:** ejecutar desde la carpeta de staging en un entorno con `sha256sum`
  (Git Bash/Linux): `sha256sum -c STAGING_MANIFEST.sha256`; en Windows PowerShell se puede comprobar
  cada línea con `Get-FileHash` (el manifiesto usa rutas relativas con `/`).
- **Siguiente acción:** **esperar autorización del propietario** antes de integrar cualquier material al
  repositorio oficial. No se realizó ninguna integración, commit, push, release ni activación.
- **Veredicto de preparación:** **COMPLETE — AWAITING OWNER AUTHORIZATION** (borradores listos y
  verificados en sintaxis/estructura; bloqueadores reales documentados; sin afirmar pruebas no
  ejecutadas).
