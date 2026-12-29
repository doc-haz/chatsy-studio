# CS-ARCHIVE-001 — Referencias históricas, ramas y recuperación

> **Actualizacion CS-ARCHIVE-001A (2026-12-29):** COMMAND levanto la suspension tras cerrar CS-FINAL-004/CS-FINAL-005. El tag `v0.4.1-final` apunta al commit compilado `38f0af80364a40771d69d1bf680f4060e1119bb1` y la release publica `CHATSY STUDIO 0.4.1 FINAL` fue publicada y verificada. El estado descrito originalmente en este informe corresponde al cierre historico de CS-ARCHIVE-001; consulta `CS-ARCHIVE-001A_FINAL_PUBLICATION_REPORT.md`, `CS-ARCHIVE-001A_REMOTE_VERIFICATION.md` y `CS-ARCHIVE-001A_FINAL_CLEANUP_INVENTORY.json`. No se elimino ninguna carpeta local.


- **Fecha:** 2026-12-28 (America/Mexico_City).
- **Repositorio público oficial:** https://github.com/doc-haz/chatsy-studio (propietario `doc-haz`; fork público de CherryHQ/cherry-studio; permiso admin/push/pull verificado).
- **Repositorio privado de archivo:** https://github.com/doc-haz/chatsy-studio-archive (privado; creado para evidencia raw, inventario con rutas privadas y snapshot histórico no publicable).
- **Estado de publicación:** referencias de archivo/evidencia/históricas publicadas y verificadas; **tag `v0.4.1-final` y release pública `CHATSY STUDIO 0.4.1 FINAL` NO publicados: SUSPENDIDOS por CS-FINAL-004 hasta nueva autorización de CHATSY COMMAND**.

## 1. Referencias definitivas de código

| Referencia | Commit | Significado |
|---|---|---|
| Integración protegida (`chatsy-integration`, publicada en origin) | `f1d05d8bdc2f5e4e67a0086c5a6e3a498926f393` | Baseline de integración CHATSY STUDIO 0.4.1; árbol limpio; ancestro de la rama de empaquetado. |
| Último commit funcional | `028481282df7d4e824d3ef7e37741678c203eead` | CS-FINAL-002 functional closure; código funcional aprobado. |
| Rama de empaquetado (`release/cs-final-003-packaging`, publicada en origin) | `536e4de1876c38ce70e398c84dc2d9bd4626bd30` | Commit documental definitivo CS-FINAL-003. |
| Commit utilizado para compilar | `28ba9d0761de877e74ce1f9c82407440768721d2` | Higiene documental de empaquetado (`docs/chatsy/NORTON_DETECTIONS.md`, sin cambio funcional); padre de `536e4de`. |
| Rama de archivo (`archive/cs-archive-001`, publicada en origin) | `7c456e42c33e3697c732cac1cced47beceba0cbe` (commit A de consolidación; se avanza con los informes CS-ARCHIVE-001) | Rama de archivo con consolidación documental y referencias; no es tag de producto. |
| Tag de producto | **NO CREADO / NO PUBLICADO** | `v0.4.1-final` no existe local ni remotamente; publicación suspendida por CS-FINAL-004. La publicación futura deberá apuntar al commit realmente compilado que autorice COMMAND. |
| Release de producto | **NO CREADA / NO PUBLICADA** | No se creó release `CHATSY STUDIO 0.4.1 FINAL`. Existe una release borrador previa v0.3.1 (id 490508611, tag provisional `untagged-737064e56763f36c3127`) que **no fue modificada ni eliminada**. |

## 2. Ramas históricas preservadas

Todas las ramas locales CHATSY (49 sin contar `main`) quedaron publicadas en `origin`:

- **Nombres originales:** `chatsy-integration` (`f1d05d8bdc`), `release/cs-final-003-packaging` (`536e4de187`), `archive/cs-archive-001` (rama nueva de consolidación).
- **Bajo `refs/heads/archive/history/<rama>`:** 46 ramas restantes, incluyendo 31 no ancestras de la rama de archivo que contienen trabajo histórico único (línea `chatsy-development` v0.3.1 y ramas de misión v0.3.x) y ramas DEV/FIX/TASTE/QA ya ancestras de la línea de archivo. Ejemplos clave:
  - `archive/history/chatsy-development` → `b5393e94f1…` (v0.3.1; línea antigua; `origin/main` la contiene parcialmente).
  - `archive/history/qa/cs-taste-003-portable-homologation` → `979c20f520…` (docs CS-TASTE-003 consolidados además en la rama de archivo).
  - `archive/history/evaluation/cs-sdk-001-feasibility` → `3b7c448aaf…` (1 commit único).
  - `archive/history/mission028-upstream-v2211` → `c79b51ec80…` (35 commits únicos; worktree `Chatsy Studio-v040`).
  - `archive/history/wip/024p1-g1-suspended` → `b0e392a9f2…` (94 commits únicos; checkpoint suspendido 024-P1).
  - `archive/history/mission024q-diesel-credential-broker` → `6cbc1b0409…` (112 commits únicos; worktree `mission022`).
  - `archive/history/fix/cs-final-004-vault-reset` → `f1d05d8bdc…` (snapshot del estado inicial del worktree activo CS-FINAL-004; su trabajo posterior deberá archivarse al cerrar CS-FINAL-004).
  - `archive/history/mission017-official-launch` → `d80bbb3bf0…` (idéntico a `origin/main`).
  - DEV/FIX/CS-TASTE/CS-QA: `feature/cs-dev-001…005`, `feature/cs-fix-002-vault-security`, `fix/cs-fix-001-pi-durable-build`, `feature/cs-taste-001-historical-recovery`, `feature/cs-taste-002-natural-memory`, `fix/cs-final-001-owner-findings`, `fix/cs-final-002-functional-closure`, `qa/cs-qa-001-full-homologation`, `mission026-chatsy-v040`, `mission027-functional-portable` (todas ya ancestras de la rama de archivo; se conserva su nombre histórico como ref explícita).

La lista completa de las 49 ramas con tip y destino remoto está en el inventario JSON y en el remoto (`git ls-remote --heads origin 'refs/heads/archive/history/*'`).

## 3. Commits recuperables por reflog/fsck

`git fsck --full --unreachable --no-reflogs` detectó 230 commits inalcanzables por refs. La mayoría (209) corresponden a objetos de historia upstream CherryHQ ya públicos en el remoto upstream/fork, sin trabajo CHATSY único. Se identificaron **21 commits de autoría/pertinencia CHATSY** y se publicaron como refs `refs/heads/archive/recovery/<sha10>`:

- **16 merges de trabajo (doc_haz, 2026-12-21):** `1ea5633541`, `be87cd46a1`, `0345430028`, `f528ff752d`, `808c5cdc5c`, `e80b99cf49`, `b25b4c0c92`, `2b9513b47c`, `d758b3c57e`, `fe5e8315ac`, `e53b9bef60`, `13b6d5f620`, `c1ffd3d545`, `8b3d6d9ba1`, `46824c232c`, `ff5bd45f5c` (combinaciones de ramas de misión 019–024; preservan resoluciones/estados de trabajo no referenciados).
- **5 commits únicos:**
  - `e6598afb2a` — docs(chatsy): record DIESEL 024-M verdict SHA-256 manifest.
  - `cd50bbe348` — test(cli-broker): remediate Q0 contract with executable behavioral tests (024-Q3), +1648/–265, 5 archivos (tests/docs de broker de credenciales).
  - `cf8d0d7acc` — docs(chatsy): record CS-DEV-001 portable safety delivery (documento/sumario CS-DEV-001).
  - `438d33b573` — docs(chatsy): record CS-DEV-002B work runtime resilience delivery.
  - `3226346824` — docs(chatsy): record CS-SDK-001 architectural feasibility.

Ninguno de estos commits contiene secretos reales tras el escaneo proporcional (coincidencias solo de fixtures/placeholder sintéticos documentados); se preservan como refs remotas verificables.

## 4. Checkout histórico del propietario (`Chatsy Studio`, rama `chatsy-development` @ `b5393e94f1`)

Estado real al 2026-12-28: **no** son exactamente 27 cambios; son **306 archivos**:

- **2 archivos modificados:** `docs/chatsy/NORTON_DETECTIONS.md` (sección IDP.HELU.PSE97/NOVA) y `docs/chatsy/PORTABLE_VALIDATION.md` (validación física USB v0.3.1).
- **304 archivos no rastreados:** 272 en `docs/chatsy/evidence/**` (capturas, JSON, exportes de registro, SQLite sintético, logs), 25 docs en `docs/chatsy/**` (TASTE ENGINE, MISSION_025/027, Q1, diagnóstico, validación física, etc.), 3 en `docs/agent-reports/` (CS-UPSTREAM-001_SELECTIVE_EVALUATION/IMPLEMENTATION_PROPOSAL y CS-TASTE-000_HISTORICAL_RECOVERY_REPORT) y 6 en `docs/chatsy/cdp-tools/` (scripts CDP y README).
- **Tamaño:** 306 archivos / 19,233,828 bytes (snapshot de trabajo con `git diff --stat`, `git diff` y estado: 310 archivos / 19,272,571 bytes).

### Preservación y trazabilidad

| Elemento | Destino remoto | Estado |
|---|---|---|
| Snapshot raw completo (306 archivos + `_ORIGIN.txt`, `_git-status-porcelain.txt`, `_git-diff-stat.txt`, `_git-diff-working.patch`) | Repo privado `doc-haz/chatsy-studio-archive`, rama `archive/cs-archive-001-private`, carpeta `historical-owner-checkout/`; también dentro de `CS-ARCHIVE-001_PRIVATE_EVIDENCE.zip` | Verificado (commit y manifiesto privados) |
| Documentos y scripts públicos (29 archivos: 24 `.md`, 4 `.cjs`, 1 `.ps1`, excluyendo evidencia) | Repo público `doc-haz/chatsy-studio`, rama `archive/cs-archive-001`, `docs/archive/historical-checkout-2026-12-28/` con rutas originales | Verificado por rama remota |
| Capturas/JSON/registro/SQLite de Vault y evidencia | **Solo privado** (`historical-owner-checkout/` y evidencia privada); nunca en repo público | Privado verificado |

**Clasificación:** los documentos de arquitectura/TASTE/misiones son documentación histórica valiosa; los cambios de `NORTON_DETECTIONS`/`PORTABLE_VALIDATION` son correcciones/evidencias documentales no integradas; los cdp-tools son utilidades de verificación; la evidencia de Vault/perfiles es sintética pero sensible para publicación; no se mezcló nada en el código final ni se reactivaron funcionalidades descartadas. La ausencia de **CHATSY PATCH ENGINE** se investigó: no hay documentos dedicados ni implementación en ramas, reflogs, docs ni worktrees; solo referencias de exclusión (“no se desarrolló PATCH ENGINE”) en `CS-FINAL-001_VALIDATION_MATRIX.md`, `CS-FINAL-003_BUILD_REPRODUCTION_GUIDE.md` y `CS-FINAL-003_ARCHIVE_INVENTORY.md`. No se inventó documentación; las decisiones técnicas recuperables (base Cherry Studio selectiva, sin motor de parches propio, sin sincronización masiva) quedan citadas desde esas fuentes existentes.

## 5. Consolidación documental en la rama de archivo pública

Además de las refs históricas, la rama `archive/cs-archive-001` incorpora en `docs/`:

- **CS-TASTE-003 (5 archivos)** copiados desde la rama histórica `qa/cs-taste-003-portable-homologation` a `docs/agent-reports/nova/CS-TASTE-003_*` (commit fuente `979c20f520`; ref `archive/history/qa/cs-taste-003-portable-homologation`).
- **CS-UPSTREAM-001 (5 informes + SHA256SUMS + 16 archivos de evidencia)** en `docs/agent-reports/extra/CS-UPSTREAM-001/` (manifiesto 21/21 verificado); se excluyó `upstream-reference` (clon upstream).
- **Auditorías Studio**: `docs/archive/historical-audits/` con `DIESEL_AUDIT_V023/V024/V030/V031`, `DIESEL_UPSTREAM_AUDIT_001`, informes de `MISSION_030A` (Locode/CHATSY WORK) y `MISSION_031A` (PWA/Mobile). `MISSION_CC_PWA_*` (CHATSY CLOUD) no se incluyeron ni tocaron.
- **Staging de repositorio 013-B:** `docs/archive/repository-staging-2026-12-20/` (39 archivos).
- **Checkout histórico público:** `docs/archive/historical-checkout-2026-12-28/` (29 archivos + README).
- **Informes CS-ARCHIVE-001:** `docs/agent-reports/extra/CS-ARCHIVE-001_*` (7 Markdown + JSON + SHA256SUMS).
- **Misiones previas ya presentes en la línea de archivo:** CS-FINAL-001/002 en `docs/agent-reports/nova/`; CS-QA-001R en `docs/agent-reports/nova/` (rama QA ya ancestral y también ref histórica); CS-DEV-002A/002B/003/004/005, CS-FIX-001/002, CS-TASTE-001/002/A1 y CS-FINAL-003 en `docs/agent-reports/extra|nova`; documentación CHATSY histórica (portabilidad, ACP/CLI, Toolchain portable, Credential Vault, CHATSY WORK, OpenDesign, LOCAL AI, TASTE) en `docs/chatsy/`, `docs/agent-reports/` y ramas históricas publicadas.
- **Evidencia curada:** `CS-ARCHIVE-001_PRIVATE_EVIDENCE.zip` (1,290 entradas manifiesto, 32,489,846 bytes, SHA-256 `5d00a798…`) en la release privada `cs-archive-001-evidence`, más ZIPs candidatos históricos y ZIP final pendiente en la misma release privada; ver `CS-ARCHIVE-001_REMOTE_VERIFICATION.md`.

## 6. Tags y stashes

- **Stashes:** 0 en el repositorio principal.
- **Tags locales:** existen ~300 tags heredados de Cherry Studio (`v0.x`, `v1.x`, `v2.x`, incluidos `v0.4.0`/`v0.4.1` de 2024 que **no** identifican a CHATSY STUDIO 0.4.1), `upstream-v2.2.10` y el tag CHATSY `chatsy-baseline-20261217` (anotado; apunta a `4536e06c38`/commit base histórico). **No se publicó ninguno** para evitar confusión con versiones Cherry; el baseline queda preservado por la línea `chatsy-development`/`archive/history` y documentado aquí.
- **Tags remotos en origin:** 0 antes y después de la publicación de refs (verificado por `ls-remote` y API). No se creó `v0.4.1-final`; su creación está suspendida.
- **Tags en repo privado:** `cs-archive-001-evidence` (anotado) como ancla de la evidencia privada; no es tag de producto.

## 7. Procedencia de incorporaciones selectivas previas

La línea de archivo conserva la trazabilidad documentada en los informes existentes: base Cherry Studio v2.2.10 (`0621bfa4fa`), capa CHATSY v0.3.1/v0.4.0/v0.4.1, CS-DEV-001..005 (P01–P05), CS-WORK-001/002/003, CS-FIX-001/002, CS-TASTE-001/002-A1, CS-FINAL-001/002/003 y CS-UPSTREAM-001; los commits y reportes referenciados siguen accesibles en la rama `archive/cs-archive-001`, sus ramas `archive/history/...` y el historial. No se modificó el código funcional ni la versión durante CS-ARCHIVE-001.
