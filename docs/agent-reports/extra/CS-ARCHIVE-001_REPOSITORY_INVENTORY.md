# CS-ARCHIVE-001 â€” Inventario de repositorios, worktrees y entornos locales

> **Actualizacion CS-ARCHIVE-001A (2026-12-29):** COMMAND levanto la suspension tras cerrar CS-FINAL-004/CS-FINAL-005. El tag `v0.4.1-final` apunta al commit compilado `38f0af80364a40771d69d1bf680f4060e1119bb1` y la release publica `CHATSY STUDIO 0.4.1 FINAL` fue publicada y verificada. El estado descrito originalmente en este informe corresponde al cierre historico de CS-ARCHIVE-001; consulta `CS-ARCHIVE-001A_FINAL_PUBLICATION_REPORT.md`, `CS-ARCHIVE-001A_REMOTE_VERIFICATION.md` y `CS-ARCHIVE-001A_FINAL_CLEANUP_INVENTORY.json`. No se elimino ninguna carpeta local.


- **MisiÃ³n:** CS-ARCHIVE-001 (archivado integral y respaldo remoto de CHATSY STUDIO).
- **Fecha:** 2026-12-28 (hora local America/Mexico_City).
- **Estado:** inventario completado; **publicaciÃ³n de tag/release definitiva de CHATSY STUDIO 0.4.1 FINAL SUSPENDIDA por CS-FINAL-004**; **no se eliminÃ³ ninguna carpeta local**.
- **RaÃ­z examinada:** `<WORKSPACE_ROOT>` (y ubicaciones temporales referenciadas por Git/worktrees/documentaciÃ³n).
- **Inventario estructurado:** `CS-ARCHIVE-001_CLEANUP_INVENTORY.json` y `CS-ARCHIVE-001_CLEANUP_INVENTORY.md` (copia pÃºblica redactada; versiÃ³n raw con rutas absolutas en el repositorio privado `doc-haz/chatsy-studio-archive`, rama `archive/cs-archive-001-private`).

## 1. Resumen cuantitativo

| Concepto | Cantidad |
|---|---:|
| Repositorios Git con commits vÃ¡lidos inspeccionados | 4 |
| Repositorio principal CHATSY STUDIO | 1 (`Chatsy Studio/.git`, con historial upstream y CHATSY) |
| Worktrees registrados en el repositorio principal | 39 (38 rutas dentro del workspace + 1 ruta temporal prunable) |
| Worktrees anidados dentro de `Chatsy Studio` | 6 (`mission017`, `mission019`, `mission019a`, `mission019b`, `mission019c`, `mission023`) |
| Ramas locales CHATSY (excluyendo `main`) | 49 |
| Ramas Ãºnicas respecto a la rama de archivo | 31 (sin contar la lÃ­nea antigua ya publicada en `main` remoto) |
| Referencias de recuperaciÃ³n (commits inalcanzables por refs de autorÃ­a CHATSY) | 21 |
| Entradas del inventario de limpieza | 62 (52 elegibles incluyendo 6 anidados; 10 excluidas) |
| Cambios Ãºnicos del checkout histÃ³rico del propietario | 306 archivos (2 modificados + 304 no rastreados), 19,233,828 bytes |
| Stashes | 0 |
| Tags remotos existentes antes de esta misiÃ³n | 0 |
| Carpetas eliminadas durante CS-ARCHIVE-001 | **0** |

## 2. Repositorios Git identificados

| Repositorio | Ruta | Remoto / tipo | Estado | ClasificaciÃ³n / destino |
|---|---|---|---|---|
| CHATSY STUDIO (principal) | `<WORKSPACE_ROOT>/Chatsy Studio/.git` | Repo de trabajo CHATSY; remoto `origin` â†’ `https://github.com/doc-haz/chatsy-studio.git` (fork pÃºblico de CherryHQ/cherry-studio) | HEAD `b5393e94f1â€¦` rama `chatsy-development`; 306 entradas de estado (2 modificados + 304 untracked) | **Incluido**. Historial, ramas, worktrees y checkout histÃ³rico preservados; raÃ­z del Ã¡rbol de worktrees. |
| CHATSY STUDIO Mobile | `<WORKSPACE_ROOT>/Chatsy Studio Mobile/.git` | Repo independiente; remoto `doc-haz/chatsy-studio-mobile` | HEAD `55e238f1bâ€¦`, rama `chatsy-development`, limpio | **Excluido**: proyecto independiente; no intervenir. |
| CherryHQ/cherry-studio v2.2.12 (copia de auditorÃ­a) | `<WORKSPACE_ROOT>/CS-UPSTREAM-001-AUDIT/upstream-reference/.git` | Copia independiente de upstream; remoto local `reference` â†’ repositorio de integraciÃ³n | HEAD `947ccd131câ€¦`, `v2.2.12`, limpio | **Excluido del respaldo permanente**: clon upstream regenerable; solo se preservaron informes/evidencia CS-UPSTREAM-001. |
| Locode (referencia de auditorÃ­a MISSION_030A) | `<WORKSPACE_ROOT>/CHATSY_AUDITS/MISSION_030A/locode-src/.git` | Clon externo `https://github.com/octavia-23/locode.git` @ `754a6daa790b8315714dcbe66e91d5564d1eb44b` | Limpio | **Excluido del respaldo permanente**: fuente externa de terceros; se preservaron informes/evidencia de la auditorÃ­a. |

Adicionalmente se detectaron **clones temporales incompletos** en `%TEMP%/opencode/mission025b-scratch/{cherry-2.2.10,locode}` (dirs `.git` sin rama/HEAD resoluble) y una carpeta `repo` cuyo worktree registrado estÃ¡ marcado `prunable` en Git; se clasifican como temporales/externos sin trabajo CHATSY Ãºnico.

## 3. Worktrees del repositorio principal

`git -C <WORKSPACE_ROOT>/Chatsy Studio worktree list --porcelain` reporta **39** worktrees registrados: 38 rutas dentro del workspace y 1 ruta temporal (`%TEMP%/opencode/chatsy-031-probes/repo`, marcada `prunable` porque el `gitdir` no existe; la carpeta residual contiene solo `tests/e2e`). Todos los worktrees existentes dentro del workspace estaban limpios (`status --porcelain` vacÃ­o) al momento del inventario, **excepto** el checkout principal `Chatsy Studio` con 306 cambios histÃ³ricos del propietario.

### 3.1 Worktrees de referencia y paquete

| Worktree | Rama | HEAD | Estado local | ClasificaciÃ³n |
|---|---|---|---|---|
| `Chatsy Studio` | `chatsy-development` | `b5393e94f1â€¦` | 2 modificados + 304 untracked | Repo principal + checkout histÃ³rico; **no eliminar antes de respaldar**; snapshot privado y pÃºblico parcial ya preservados. |
| `Chatsy Studio-INTEGRATION` | `chatsy-integration` | `f1d05d8bdc2f5e4e67a0086c5a6e3a498926f393` | Limpio | Baseline protegido de integraciÃ³n; referencia publicada en origin. |
| `Chatsy Studio-FINAL-002` | `release/cs-final-003-packaging` (y rama local nueva `archive/cs-archive-001`) | `536e4de1876c38ce70e398c84dc2d9bd4626bd30` | Limpio | Worktree de empaquetado; contiene `dist/CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip`; rama documental definitiva publicada; **no es tag/release**; elegible tras CS-FINAL-004 y autorizaciÃ³n. |
| `Chatsy Studio-FINAL-004` | `fix/cs-final-004-vault-reset` | `f1d05d8bdc2f5e4e67a0086c5a6e3a498926f393` | Limpio; `.context/verification/cs-final-004` activo (2 archivos) | **Activo CS-FINAL-004**: no eliminar hasta cierre, archivo y verificaciÃ³n de la correcciÃ³n del Vault. |

### 3.2 Worktrees histÃ³ricos (32 adicionales)

- **Misiones y archivo (`archive/history/...` publicados):**
  - `Chatsy Studio-QA-NOVA` (`qa/cs-qa-001-full-homologation`, `dee59210f0â€¦`), `TASTE-QA` (`qa/cs-taste-003-portable-homologation`, `979c20f520â€¦`), `TASTE-001` (`a1cc312920â€¦`), `TASTE-002` (`ef8079ed47â€¦`), `FINAL-001` (`076c91e318â€¦`), `SDK-EVAL` (`3b7c448aafâ€¦`), `v040` (`mission028-upstream-v2211`, `c79b51ec80â€¦`).
  - `DEV-DIESEL` (`6b463ec093â€¦`), `DEV-EXTRA` (`b9df86019câ€¦`), `DEV-EXTRA-P02B` (`ec7b272735â€¦`), `DEV-EXTRA-P03` (`d2f40369c9â€¦`), `DEV-EXTRA-P04` (`5edee3292eâ€¦`), `DEV-EXTRA-P05` (`6cb54fbee5â€¦`), `FIX-EXTRA-001` (`59088c5e3eâ€¦`), `FIX-EXTRA-002` (`a82411020dâ€¦`).
  - `mission020` (`7a04490c9bâ€¦`), `mission020a` (`8ff20d978eâ€¦`), `mission020b` (`24b44a914aâ€¦`), `mission021` (`b031d4a8eaâ€¦`), `mission022` (`6cbc1b0409â€¦`), `mission024a` (`e454d0ae24â€¦`), `mission024c` (`520a05bea4â€¦`), `mission024d` (`90d7df6b12â€¦`), `mission024e` (`dbcf3479d9â€¦`), `mission024f` (`2f5c29ce91â€¦`), `mission024g` (`5b04225484â€¦`), `mission024i` (`db57d6ebadâ€¦`), `mission024k` (`399eb29b6dâ€¦`).
- **Worktrees anidados dentro de `Chatsy Studio` (incluidos en el tamaÃ±o del padre, no duplicar al estimar espacio):** `mission017-worktree` (`d80bbb3bf0â€¦`), `mission019-worktree` (`589fd23780â€¦`), `mission019a-worktree` (`237f1b456bâ€¦`), `mission019b-worktree` (`f39a6fda70â€¦`), `mission019c-worktree` (`d1282b3c77â€¦`), `mission023-worktree` (`d8ab9904cfâ€¦`).
- **Rama sin worktree adicional:** `chatsy-development` (checkout principal), `main` local (rama upstream detrÃ¡s de `origin/main`; no se tocÃ³ ni publicÃ³ de nuevo), `fix/cs-final-004-vault-reset`, `wip/024p1-g1-suspended`, `mission024n-diesel-code-cli-boundary`, `mission024q-diesel-credential-broker`, `mission026-chatsy-v040` (ancestro del historial de archivo), `mission027-functional-portable`, etc. La tabla completa de las 49 ramas locales estÃ¡ en `CS-ARCHIVE-001_HISTORICAL_REFERENCES.md` y en el JSON.

## 4. Directorios no Git y copias de paquete/trial

| Directorio | Tipo | Bytes aprox. | ClasificaciÃ³n | Elegible limpieza |
|---|---|---:|---|---|
| `CHATSY STUDIO-OWNER-FINAL-001A` | Copia portable extraÃ­da + `chatsy-data` de prueba (313 archivos, 13.7MB) | 1,131,518,045 | Paquete/binario regenerable; perfil privado no respaldado | SÃ­, tras autorizaciÃ³n (perfil excluido) |
| `CHATSY STUDIO-OWNER-TRIAL` | Copia portable + `test project` + `chatsy-data` (545 archivos, 77MB) | 1,195,373,781 | Paquete regenerable; perfil privado no respaldado | SÃ­, tras autorizaciÃ³n (perfil excluido) |
| `CHATSY STUDIO-FINAL-OWNER-TRIAL` | Copia portable + `chatsy-data` (316 archivos, 13.8MB) | 1,131,603,758 | Paquete regenerable; perfil privado no respaldado | SÃ­, tras autorizaciÃ³n (perfil excluido) |
| `Chatsy Studio-FINAL-003-VERIFY` | Copia extraÃ­da para verificaciÃ³n CS-FINAL-003 (1,662 archivos) | 1,130,129,291 | Regenerable desde ZIP final; evidencia/logs estÃ¡n en `.context/verification/cs-final-003` | SÃ­, regenerable |
| `CHATSY Studio Portable` | **Portable diario del propietario** (perfil personal) | 4,052,177,370 | **Excluido: uso personal; no tocar, no inspeccionar, no eliminar** | **No** |
| `Chatsy Studio Mobile` | Repo independiente del proyecto Mobile | 228,522,364 | **Excluido: proyecto independiente** | **No** |
| `CHATSY CLOUD`, `CHATSY CLOUD-REVIEW`, `CHATSY Instant Boost`, `CHATSY LoteNal PDF Viewer` | Proyectos ajenos a STUDIO | 2 KB / 973 MB / 97 MB / 81 MB | **Excluidos: no intervenir** | **No** |

## 5. Directorios de auditorÃ­a, staging y evidencia

| Directorio | Bytes | ClasificaciÃ³n / respaldo | Elegible limpieza |
|---|---:|---|---|
| `CHATSY_AUDITS` | 3,730,478,635 | Contenedor mixto. Archivos raÃ­z DIESEL_AUDIT_V023/V024/V030/V031 y DIESEL_UPSTREAM_AUDIT_001 + `MISSION_030A` + `MISSION_031A` respaldados en docs pÃºblicos/evidencia privada. `MISSION_CC_PWA_002/003` (CHATSY CLOUD) excluidos y no tocados. | **No como contenedor**; solo subelementos STUDIO tras autorizaciÃ³n. |
| `CHATSY_REPOSITORY_STAGING` | 433,448 | Staging documental 013-B (39 archivos); preservado en `docs/archive/repository-staging-2026-12-20` y evidencia privada | SÃ­ |
| `CS-UPSTREAM-001-AUDIT` | 741,770,708 | Informes/evidencia CS-UPSTREAM-001 preservados pÃºblico/privado; `upstream-reference` (clon upstream) excluido regenerable | SÃ­ |
| `CHATSY_AUDITS/MISSION_030A` | 304,985,033 | Informes/logs preservados; `locode-src` (~305MB, clon externo) excluido | SÃ­ (con exclusiÃ³n externa) |
| `CHATSY_AUDITS/MISSION_031A` | 3,252,404,772 | Informes/`poc-pwa`/evidencia preservados; directorios grandes (`artifact-v041-asar`, `artifact-v041-extracted`, `artifacts`, `cs-v041-src`, `upstream-main`, `upstream-mobile`) excluidos por regenerables/externos | SÃ­ (con exclusiones) |

## 6. Ubicaciones temporales identificadas

| Ruta | Bytes / archivos | ClasificaciÃ³n | Destino |
|---|---:|---|---|
| `%TEMP%/opencode/mission027e` | 561,124 / 32 | Evidencia ACP/Work 027E | Respaldada en evidencia privada; elegible para limpieza |
| `%TEMP%/opencode/cs-taste-001-e2e` | 20,613,385 / 375 | Perfil sintÃ©tico E2E TASTE-001 | Excluido regenerable; capturas/logs en cs-taste-001 |
| `%TEMP%/opencode/cs-taste-002-e2e` | 41,786,883 / 744 | Perfiles sintÃ©ticos E2E TASTE-002 | Excluido regenerable |
| `%TEMP%/opencode/cs-taste-002-a1-e2e` | 20,447,836 / 349 | Perfil sintÃ©tico E2E TASTE-002-A1 | Excluido regenerable |
| `%TEMP%/opencode/chatsy-031-probes/repo` | 1,343 / 1 | Worktree temporal prunable | Sin datos Ãºnicos; elegible tras limpieza |
| `%TEMP%/opencode/mission025b-scratch` | 1,343 / 1 | Clones externos scratch | Excluido externo; elegible como scratch |
| `%TEMP%/opencode/cs-taste-baseline-wt` | 0 | Carpeta vacÃ­a | Elegible |

## 7. Worktrees no registrados, enlaces y puntos de reanÃ¡lisis

- **No se identificaron worktrees Git funcionales no registrados** en el workspace; todas las rutas con `.git` de tipo archivo corresponden a los 39 worktrees listados por `git worktree list` (incluido el prunable temporal). Los repositorios independientes se listan en Â§2.
- **Reparse points/junctions:** los worktrees contienen junctions/symlinks de `pnpm` dentro de `node_modules` (8,683 en la mayorÃ­a de worktrees recientes, 8,923 en misiones antiguas, 8705 en v040, 62,464 en el Ã¡rbol raÃ­z `Chatsy Studio`). `CHATSY_AUDITS/MISSION_031A/poc-pwa/node_modules` es un **junction** hacia `Chatsy Studio-v040/node_modules`; se excluyÃ³ del archivo. Cualquier limpieza futura debe usar borrado que **no siga** reparse points.
- **Sin rutas anidadas inadvertidas** mÃ¡s allÃ¡ de los 6 worktrees dentro de `Chatsy Studio` listados en Â§3.2.

## 8. Conteo de repositorios y worktrees inspeccionados

- **Repositorios:** 4 con commits vÃ¡lidos (CHATSY Studio principal, CHATSY Studio Mobile, upstream-reference, locode-src) + 2 clones scratch incompletos.
- **Worktrees:** 39 registrados en el repositorio principal (38 en workspace + 1 temporal prunable); 6 de ellos anidados en el Ã¡rbol raÃ­z.
- **Ramas:** 49 ramas locales CHATSY (excluyendo `main`); 31 no son ancestro de la rama de archivo (incluye la lÃ­nea histÃ³rica `chatsy-development` y ramas de misiÃ³n/evaluaciÃ³n); todas quedaron preservadas en `origin` bajo `archive/history/...` o en la lÃ­nea de archivo.
- **Commits recuperables por reflog/fsck:** 230 commits inalcanzables en el repositorio; 21 de autorÃ­a/pertinencia CHATSY (16 merges de trabajo, 5 commits documentales/prueba) preservados en `archive/recovery/<sha>`; el resto corresponde a objetos de la historia upstream de CherryHQ ya pÃºblica, no publicados como refs CHATSY.
- **No se eliminÃ³, moviÃ³ ni limpiÃ³ ninguna carpeta, worktree, rama o tag local.**
