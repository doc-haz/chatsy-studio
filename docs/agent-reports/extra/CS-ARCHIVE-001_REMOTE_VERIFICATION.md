# CS-ARCHIVE-001 — Verificación remota

> **Actualizacion CS-ARCHIVE-001A (2026-12-29):** COMMAND levanto la suspension tras cerrar CS-FINAL-004/CS-FINAL-005. El tag `v0.4.1-final` apunta al commit compilado `38f0af80364a40771d69d1bf680f4060e1119bb1` y la release publica `CHATSY STUDIO 0.4.1 FINAL` fue publicada y verificada. El estado descrito originalmente en este informe corresponde al cierre historico de CS-ARCHIVE-001; consulta `CS-ARCHIVE-001A_FINAL_PUBLICATION_REPORT.md`, `CS-ARCHIVE-001A_REMOTE_VERIFICATION.md` y `CS-ARCHIVE-001A_FINAL_CLEANUP_INVENTORY.json`. No se elimino ninguna carpeta local.
>
> **Nota de vigencia:** la ausencia de tag/release y el estado suspendido documentados abajo son el estado historico al cierre de CS-ARCHIVE-001; la verificacion vigente de la publicacion definitiva esta en `CS-ARCHIVE-001A_REMOTE_VERIFICATION.md`.


- **Fecha de verificación:** 2026-12-28 (America/Mexico_City; 2026-12-29 UTC).
- **Alcance:** repositorio público `doc-haz/chatsy-studio`, repositorio privado `doc-haz/chatsy-studio-archive`, release privada `cs-archive-001-evidence`, refs históricas y de recuperación, ausencia de tag/release definitiva y estado del borrador previo.
- **Resultado general:** **refs públicas de archivo/históricas verificadas y evidencia privada verificada; tag `v0.4.1-final` y release `CHATSY STUDIO 0.4.1 FINAL` NO publicados (SUSPENDIDOS por CS-FINAL-004)**. No se modificó ninguna ref publicada previamente ni el borrador `v0.3.1`.

## 1. Repositorio público oficial

| Comprobación | Resultado |
|---|---|
| URL | https://github.com/doc-haz/chatsy-studio |
| Metadatos API | `full_name=doc-haz/chatsy-studio`, `private=false`, `fork=true`, `default_branch=main`, `archived=false`, permisos admin/push/pull verdaderos |
| `origin/main` | `d80bbb3bf0b59f94d3c17d726758c85e4aaacd0d` (sin cambios) |
| Rama de archivo | `refs/heads/archive/cs-archive-001` → `7c456e42c33e3697c732cac1cced47beceba0cbe` (commit de consolidación); commit verificado que añade los 9 entregables CS-ARCHIVE-001 → `7e96b2e4ec707d41780af204d8fed10d67af1688` (el HEAD final de la rama puede avanzar solo por fast-forward documental; ver §2.1 y §7) |
| Rama de integración | `refs/heads/chatsy-integration` → `f1d05d8bdc2f5e4e67a0086c5a6e3a498926f393` |
| Rama de empaquetado | `refs/heads/release/cs-final-003-packaging` → `536e4de1876c38ce70e398c84dc2d9bd4626bd30` |
| `git ls-remote origin` (conteo) | **72 refs totales**: 1 `main`, 3 ramas especiales (`archive/cs-archive-001`, `chatsy-integration`, `release/cs-final-003-packaging`), 46 `archive/history/...`, 21 `archive/recovery/...`, 0 tags |
| API de tags | `count=0` |
| API de releases (autenticada) | 1 release existente: `id=490508611`, `tag_name=v0.3.1`, `draft=true`, `prerelease=true`, nombre `CHATSY STUDIO v0.3.1 - Native Updater Foundation`; **no modificada, no eliminada** |
| Release `CHATSY STUDIO 0.4.1 FINAL` | **NO EXISTE** (no publicada) |
| Tag `v0.4.1-final` | **NO EXISTE** local ni remotamente; `git ls-remote --tags` vacío |

## 2. Verificación mediante clon independiente

Se creó un clon parcial independiente en `%TEMP%/opencode/cs-archive-001-verify-public` (sin reutilizar el repositorio de trabajo):

```powershell
git clone --filter=blob:none --no-checkout --depth 1 --single-branch `
  --branch archive/cs-archive-001 https://github.com/doc-haz/chatsy-studio.git $verify
git -C $verify rev-parse HEAD
git -C $verify ls-remote origin refs/heads/main refs/heads/chatsy-integration `
  refs/heads/release/cs-final-003-packaging refs/heads/archive/cs-archive-001 refs/tags/*
```

Resultados observados:

- `HEAD` del clon = `7c456e42c33e3697c732cac1cced47beceba0cbe` en rama `archive/cs-archive-001`.
- `ls-remote` del clon confirmó `main`, `chatsy-integration` y `release/cs-final-003-packaging` en los SHA de la tabla anterior; ninguna ref `refs/tags/*` devuelta.
- El árbol del clon contiene `docs/archive/historical-checkout-2026-12-28/README.md` (y 30 entradas en ese directorio, incluyendo README y 29 archivos) y `docs/agent-reports/extra/CS-UPSTREAM-001/CS-UPSTREAM-001_EXECUTIVE_REPORT.md`.
- El clon se mantiene como evidencia temporal de verificación; no se modificó ni se hizo push desde él.

### 2.1 Verificación posterior de los entregables publicados (commit `7e96b2e4`)

Se creó un segundo clon parcial independiente en `%TEMP%/opencode/cs-archive-001-verify-final` (sin reutilizar el repositorio de trabajo) con `git clone --filter=blob:none --no-checkout --depth 1 --single-branch --branch archive/cs-archive-001 https://github.com/doc-haz/chatsy-studio.git`, seguido de `sparse-checkout` únicamente para `docs/agent-reports/extra/CS-ARCHIVE-001*`.

Resultados observados:

- `HEAD` del clon y `git ls-remote origin refs/heads/archive/cs-archive-001` = **`7e96b2e4ec707d41780af204d8fed10d67af1688`**.
- Los 9 entregables estuvieron presentes en el árbol remoto con los tamaños esperados (Master 19,757 bytes; Repository Inventory 13,557; Historical References 12,306; Remote Verification 10,745 en ese commit; Recovery Guide 14,326; Privacy Exclusions 8,744; Cleanup Inventory MD 22,674; JSON 48,329; SHA256SUMS 1,029).
- La verificación de las 8 entradas de `CS-ARCHIVE-001_SHA256SUMS.txt` contra los archivos del clon independiente dio **8/8 correctos, `bad=0`**.
- Este commit es un avance fast-forward sobre `7c456e42…`; no hubo force-push ni reescritura de refs.

## 3. Refs históricas y de recuperación verificadas

- **46 refs** `refs/heads/archive/history/...` publicadas en `origin`, incluyendo:
  - `archive/history/chatsy-development` → `b5393e94f113d7643b8a83b161b0a46783b868a8`
  - `archive/history/qa/cs-taste-003-portable-homologation` → `979c20f52020dc252da0961799f3af7f3707dd96`
  - `archive/history/evaluation/cs-sdk-001-feasibility` → `3b7c448aaff53a0b17f506fe32133ea1bef72bc8`
  - `archive/history/mission028-upstream-v2211` → `c79b51ec8051b87b39584375edbe8aa1b615d1d9`
  - `archive/history/wip/024p1-g1-suspended` → `b0e392a9f2…`
  - `archive/history/mission024q-diesel-credential-broker` → `6cbc1b0409…`
  - `archive/history/fix/cs-final-004-vault-reset` → `f1d05d8bdc…` (snapshot inicial del worktree activo; el trabajo posterior de CS-FINAL-004 queda pendiente)
- **21 refs** `refs/heads/archive/recovery/<sha10>` publicadas:
  - 16 merges de trabajo: `1ea5633541`, `be87cd46a1`, `0345430028`, `f528ff752d`, `808c5cdc5c`, `e80b99cf49`, `b25b4c0c92`, `2b9513b47c`, `d758b3c57e`, `fe5e8315ac`, `e53b9bef60`, `13b6d5f620`, `c1ffd3d545`, `8b3d6d9ba1`, `46824c232c`, `ff5bd45f5c`.
  - 5 commits únicos: `e6598afb2a`, `cd50bbe348`, `cf8d0d7acc`, `438d33b573`, `3226346824`.
- Conteo final de refs remotas = 1 (`main`) + 3 especiales + 46 históricas + 21 recuperación = **71 ramas**, 0 tags; `git ls-remote` reporta 72 líneas porque incluye `HEAD` simbólico apuntando a `main`.

## 4. Repositorio privado de archivo

| Comprobación | Resultado |
|---|---|
| URL | https://github.com/doc-haz/chatsy-studio-archive |
| Metadatos API | `full_name=doc-haz/chatsy-studio-archive`, `private=true`, `fork=false`, `default_branch=archive/cs-archive-001-private`, `archived=false`, admin=true |
| Rama inicial verificada | `refs/heads/archive/cs-archive-001-private` → `9502a05d7cdd2cd54463f2eb6591c082b6ef7beb` (commit de snapshot histórico crudo + manifiestos; posteriormente actualizado con los entregables raw) |
| Tag anotado de anclaje | `cs-archive-001-evidence` (tag object `8480885f2799baa25fcbdf5b8b3cc1a049d4d76d`, apunta a `9502a05d7cdd2cd54463f2eb6591c082b6ef7beb`; no es tag de producto) |
| Acceso | Solo con credenciales del propietario; `private=true` confirmado en API; nunca se publicó como público |
| Contenido | `historical-owner-checkout/` (310 archivos de snapshot, 306 de contenido), `evidence/MANIFEST_SHA256.txt`, `evidence/ASSET_HASHES.txt`, `README.md`; entregables raw e inventario con rutas absolutas en `docs/agent-reports/extra/` |

El snapshot histórico crudo se verificó localmente y coincide con los conteos publicados: 310 archivos totales / 19,272,571 bytes; 306 archivos de contenido / 19,233,828 bytes.

## 5. Release privada y activos

Release: https://github.com/doc-haz/chatsy-studio-archive/releases/tag/cs-archive-001-evidence (`id=501888603`, `draft=false`, `prerelease=false`, nombre `CS-ARCHIVE-001 - Evidencia privada y snapshot historico`, 5 activos).

| Activo | Asset ID | Bytes | Estado | SHA-256 (digest API = hash local) |
|---|---:|---:|---|---|
| `CS-ARCHIVE-001_PRIVATE_EVIDENCE.zip` | 962909292 | 32,489,846 | uploaded | `5d00a798faad07f6df747e693fc3f1661c1dfe919d338daef5495409a5a044da` |
| `CHATSY-STUDIO-CANDIDATE-CS-QA-001R-0.4.1-win-x64-portable.zip` | 962910729 | 449,479,179 | uploaded | `01d11b0bf816aca98b1cecfe2df7ac1425d0f648057c769828db34621ea927e6` |
| `CHATSY-STUDIO-CANDIDATE-CS-TASTE-003-0.4.1-win-x64-portable.zip` | 962915185 | 449,569,633 | uploaded | `2a22bc3a423f0145c38c52de97eea8848bfd66b18889895772a071e0b937f1c6` |
| `CHATSY-STUDIO-CANDIDATE-CS-FINAL-001-0.4.1-win-x64-portable.zip` | 962918119 | 449,580,172 | uploaded | `c98b1f9e02e38683c7db4286ecf76986990d4e6fb7ba675e0f9ee55634d18ad3` |
| `PENDING_CS-FINAL-004_CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip` | 962920940 | 449,580,237 | uploaded | `a183cbb2c302d682cf2115d74b4545eeda4966fc6f7703d888b8e6d5855ae4d9` |

Verificación de descarga real:

- Se descargó el activo `CS-ARCHIVE-001_PRIVATE_EVIDENCE.zip` usando el endpoint de API `https://api.github.com/repos/doc-haz/chatsy-studio-archive/releases/assets/962909292` con `Accept: application/octet-stream` y token de `git credential fill` (sin imprimir el token).
- Resultado: HTTP 200, **32,489,846 bytes**, SHA-256 calculado **`5d00a798faad07f6df747e693fc3f1661c1dfe919d338daef5495409a5a044da`**, coincidencia exacta con el digest del servidor y con el ZIP local. El archivo descargado se eliminó después de verificar; el ZIP local y el activo remoto permanecen.
- El ZIP contiene 1,504 entradas de directorio/archivo y su manifiesto interno `MANIFEST_SHA256.txt` tiene 1,290 entradas; la verificación local del manifiesto contra `evidence-stage` dio 1,290/1,290 correctos y 0 fallos.
- Los cuatro ZIPs grandes restantes no se descargaron completos (1.8 GB); se verificó en la API el tamaño, estado `uploaded` y digest SHA-256 del servidor, que coincide exactamente con el hash SHA-256 calculado localmente antes de subir. Esto satisface la verificación de integridad remota sin duplicar transferencia masiva.
- La descarga web directa de la release privada (`github.com/.../releases/download/...`) devolvió 404 sin sesión interactiva; el acceso por API con credenciales funcionó. Para recuperación manual usar API o un helper de Git autenticado (ver `CS-ARCHIVE-001_RECOVERY_GUIDE.md`).

## 6. Manifiestos y evidencia verificada localmente

- Verificación local de manifiestos: QA-001R 30/30, TASTE-001 42/42, TASTE-002 63/63, TASTE-003 44/44, FINAL-001 33/33, FINAL-002 23/23, FINAL-003 26/26, UPSTREAM-001 21/21, DEV-001 25/25, DEV-002A 37/37, DEV-002B 84/84, DEV-003 118/118, DEV-004 34/34, DEV-005 44/44, FIX-001 35/35, FIX-002 43/43, STAGING 38/38.
- Reconciliación TASTE-002/A1: TASTE-002 (45 entradas) + A1 (14 entradas) + 4 documentos = 63 entradas del manifiesto combinado. A1 contiene 15 archivos en disco (1,724,316 bytes) sin manifiesto propio; se generó `cs-taste-002-a1_ARCHIVE_SHA256SUMS.txt` y se preservó en la evidencia privada.
- La evidencia curada se generó sin seguir symlinks/reparse points (`reparse_points_in_stage=0`) y se empaquetó en `CS-ARCHIVE-001_PRIVATE_EVIDENCE.zip` (32,489,846 bytes).
- `CS-ARCHIVE-001_SHA256SUMS.txt`, en `docs/agent-reports/extra/`, contiene los SHA-256 de los ocho entregables públicos de esta misión para verificación reproducible.

## 7. Verificación de los entregables y estado remoto final

- El commit de consolidación `7c456e42c33e3697c732cac1cced47beceba0cbe` fue verificado en clon independiente y en `git ls-remote`; contiene la consolidación documental previa (CS-TASTE-003, CS-UPSTREAM-001, auditorías, staging y checkout histórico público).
- El commit **`7e96b2e4ec707d41780af204d8fed10d67af1688`** fue verificado en un segundo clon independiente: contiene los 9 entregables CS-ARCHIVE-001 (7 Markdown + JSON + manifiesto SHA-256) y el manifiesto validó 8/8 hashes sin fallos.
- Cualquier actualización documental posterior sobre `archive/cs-archive-001` debe ser fast-forward, regenerar `CS-ARCHIVE-001_SHA256SUMS.txt` y verificarse de nuevo. El SHA exacto del HEAD final de la rama se reporta en la entrega a COMMAND y es comprobable con `git ls-remote origin refs/heads/archive/cs-archive-001`.
- Estado vigente al cierre: **tag `v0.4.1-final` ausente; release pública `CHATSY STUDIO 0.4.1 FINAL` ausente; borrador previo `v0.3.1` intacto; 0 tags remotos; ninguna carpeta local eliminada.**
