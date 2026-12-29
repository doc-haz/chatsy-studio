# CS-FINAL-003 — Inventario de Archivo Histórico y Evidencias

**Proyecto:** CHATSY STUDIO 0.4.1 FINAL  
**Agente:** NOVA  
**Fecha:** 2026-12-28  
**Objetivo:** Identificar todo material necesario para el archivo definitivo, verificar manifiestos SHA-256 existentes y clasificar archivos antes de CS-ARCHIVE-001. No se eliminó, movió ni modificó ninguna evidencia histórica durante esta misión.

> Las rutas locales mencionadas describen el estado actual del equipo del propietario. **No son un mecanismo de respaldo permanente.** CS-ARCHIVE-001 deberá consolidar y subir el repositorio completo (con historial/ramas), el manifiesto de release y las evidencias seleccionadas a almacenamiento remoto, verificando los hashes allí. El respaldo remoto aún no se ha realizado ni verificado.

## 1. Código, ramas y documentación versionable (Git)

- Repositorio de integración protegido: `C:\Azuara\Chatsy Studio-INTEGRATION`, rama `chatsy-integration`, HEAD `f1d05d8bdc2f5e4e67a0086c5a6e3a498926f393` (sin cambios en CS-FINAL-003).
- Commit funcional aprobado CS-FINAL-002: `028481282df7d4e824d3ef7e37741678c203eead`.
- Rama auxiliar autorizada local de esta misión: `release/cs-final-003-packaging` en worktree `C:\Azuara\Chatsy Studio-FINAL-002`.
  - Commit de higiene de empaquetado (docs-only): `28ba9d0761de877e74ce1f9c82407440768721d2` (`docs/chatsy/NORTON_DETECTIONS.md`).
  - Los seis documentos/reporte de CS-FINAL-003 se registran en el commit documental final de esta rama (no publicado ni integrado; consolidación en CS-ARCHIVE-001).
- Documentación de misiones ya versionada en la baseline `f1d05d8bdc`: `docs/agent-reports/nova/` contiene CS-QA-001R (4 archivos), CS-FINAL-001 (5) y CS-FINAL-002 (5), además de reportes históricos de otros agentes en `docs/agent-reports/`.
- **Pendiente de consolidar desde ramas/worktrees:** los reportes de **CS-TASTE-003** están en la rama local `qa/cs-taste-003-portable-homologation` (commit documental `979c20f520...`, worktree `C:\Azuara\Chatsy Studio-TASTE-QA`) y no aparecen en `git ls-files docs/agent-reports/nova` de la baseline `f1d05d8bdc`; deben integrarse al archivo histórico en CS-ARCHIVE-001. Otros worktrees históricos (DIESEL/EXTRA/TASTE-001/TASTE-002/FIX-EXTRA-001/FIX-EXTRA-002/P0X) contienen commits/ramas locales y documentación que deben consolidarse o archivarse desde sus repositorios/ramas, no copiando sólo el working tree.
- No se modificó el checkout histórico del propietario ni el portable diario.

## 2. Evidencias no versionadas (ignoradas por Git)

Las evidencias `.context/verification/...` están ignoradas por Git y **no se incorporan automáticamente** al repositorio. Requieren respaldo separado en CS-ARCHIVE-001. Inventario verificado en solo lectura:

| Misión | Worktree / ruta | Archivos | Bytes | Manifiesto SHA-256 | Resultado |
|---|---|---:|---:|---|---|
| CS-QA-001R | `C:\Azuara\Chatsy Studio-QA-NOVA\.context\verification\cs-qa-001r` | 14,032 | 10,278,271,486 | `docs/agent-reports/nova/CS-QA-001R_SHA256SUMS.txt` | **30/30 OK** |
| CS-TASTE-001 | `C:\Azuara\Chatsy Studio-TASTE-001\.context\verification\cs-taste-001` | 31 | 2,838,963 | `docs/agent-reports/extra/CS-TASTE-001_SHA256SUMS.txt` | **42/42 OK** |
| CS-TASTE-002 | `C:\Azuara\Chatsy Studio-TASTE-002\.context\verification\cs-taste-002` | 46 | 3,868,387 | `docs/agent-reports/extra/CS-TASTE-002_SHA256SUMS.txt` | **63/63 OK** |
| CS-TASTE-002-A1 | `C:\Azuara\Chatsy Studio-TASTE-002-A1\.context\verification\cs-taste-002-a1` | 15 | 1,724,316 | — (no existe manifiesto propio) | **Discrepancia de completitud documentada** |
| CS-TASTE-003 | `C:\Azuara\Chatsy Studio-TASTE-QA\.context\verification\cs-taste-003` | 3,414 | 2,718,547,127 | `docs/agent-reports/nova/CS-TASTE-003_SHA256SUMS.txt` (en su rama) | **44/44 OK** (incluye ZIP candidato y copias extraídas) |
| CS-FINAL-001 | `C:\Azuara\Chatsy Studio-FINAL-001\.context\verification\cs-final-001` | 1,746 | 1,587,988,926 | `docs/agent-reports/nova/CS-FINAL-001_SHA256SUMS.txt` | **33/33 OK** |
| CS-FINAL-002 | `C:\Azuara\Chatsy Studio-FINAL-002\.context\verification\cs-final-002` | 28 | 2,282,732 | `docs/agent-reports/nova/CS-FINAL-002_SHA256SUMS.txt` | **23/23 OK** (verificación solicitada explícitamente) |
| CS-FINAL-003 | `C:\Azuara\Chatsy Studio-FINAL-002\.context\verification\cs-final-003` | ~24 (evidence/logs/tools) + capturas | ~1.6 MB | `docs/agent-reports/nova/CS-FINAL-003_SHA256SUMS.txt` | **Verificado en este manifiesto** |
| CS-UPSTREAM-001 | `C:\Azuara\CS-UPSTREAM-001-AUDIT` (incluye `.git`/repo de auditoría y `reports\DIESEL`) | 17,158 | 741,770,708 | `CS-UPSTREAM-001_SHA256SUMS.txt` | **21/21 OK**; conservar reportes y evidencia; el repo de auditoría es referencia grande (ver clasificación) |
| Evidencias DEV/FIX/TASTE adicionales (DIESEL/EXTRA/FIX) | 10 raíces `.context\verification\cs-*` en worktrees `Chatsy Studio-DEV-*`, `Chatsy Studio-FIX-*` | 117 | 16,170,199 | 10 manifiestos en `docs/agent-reports/{diesel,extra}` | **525/525 OK**, 0 faltantes/discrepancias en worktrees origen |

### 2.1 Verificación de manifiestos SHA-256

Resultados de `evidence/archive-audit.json` y `evidence/extra-manifests-verified.json`:

- **Manifiestos de misiones:** CS-QA-001R 30/30, CS-TASTE-001 42/42, CS-TASTE-002 63/63, CS-TASTE-003 44/44, CS-FINAL-001 33/33, **CS-FINAL-002 23/23**, CS-UPSTREAM-001 21/21. **Suma: 256 entradas verificadas, 0 discrepancias.**
- **Manifiestos DEV/FIX/TASTE adicionales:** 10 manifiestos, **525 entradas verificadas, 0 faltantes, 0 discrepancias** al resolverlas desde sus worktrees origen. (Incluye CS-TASTE-001/002 revalidados en su worktree; no duplicar cómputo al reportar total único.)
- **Discrepancias y notas:**
  1. CS-TASTE-002-A1 no tiene manifiesto SHA-256 independiente; su evidencia existe (15 archivos, 1.72 MB). No se creó uno retroactivo para no alterar evidencias históricas; CS-ARCHIVE-001 puede aceptar la ausencia o generar un manifiesto de archivo complementario.
  2. Al verificar desde el checkout de integración (que no contiene `.context`), varias entradas de evidencias `.context` aparecen ausentes; al resolverlas en sus worktrees origen (donde se ejecutaron) todas verifican. No se copiaron evidencias a la integración.
  3. Los manifiestos SHA-256 del payload interno de paquetes extraídos (p. ej. `SHA256SUMS.txt` dentro de copias portables) son verificados por los scripts de empaquetado y por la verificación del paquete final (1403/1403); no se rehashearon todas las copias grandes históricas en este inventario, se clasifican como regenerables/almacenamiento grande.
  4. El paquete final CS-FINAL-003 no contiene texto/configuración con rutas del propietario; la documentación empaquetada `NORTON_DETECTIONS.md` fue sanitizada en `28ba9d0761`. Dos binarios nativos conservan la ruta de compilación del worktree como metadato (sin usuario/secretos), documentado en limitaciones.
  5. No se encontraron documentos dedicados del cancelado **CHATSY PATCH ENGINE** en los directorios de trabajo/documentación inspeccionados; sólo referencias de exclusión en reportes/órdenes. No hay evidencia PATCH ENGINE que respaldar; CS-ARCHIVE-001 puede reconfirmar en el historial completo de ramas.

## 3. Binarios de release y archivos grandes

- **ZIP definitivo (obligatorio para release/archivo remoto):**
  - `C:\Azuara\Chatsy Studio-FINAL-002\dist\CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip`
  - 449,580,237 bytes; SHA-256 `a183cbb2c302d682cf2115d74b4545eeda4966fc6f7703d888b8e6d5855ae4d9`.
  - Debe almacenarse en release/objeto remoto por CS-ARCHIVE-001; no en Git ordinario.
- **ZIPs candidatos históricos conservados en evidencias:** CS-TASTE-003 y CS-FINAL-001 (~449 MB cada uno) bajo sus `.context/.../portable-candidate`; son binarios históricos de evidencia/homologación, no la release final; almacenar aparte o comprimir según política, no publicar como release final.
- **Copia de verificación extraída de CS-FINAL-003:** `C:\Azuara\Chatsy Studio-FINAL-003-VERIFY` (1,662 archivos, 1,130,129,291 bytes). Es reproducibilidad de verificación; clasificada como **grande/regenerable**; puede excluirse del respaldo permanente tras conservar evidencias/hashes (no eliminar durante esta misión).
- **Copias extraídas y perfiles sintéticos dentro de `.context`:** dominan los 10.3 GB de CS-QA-001R, 2.72 GB de CS-TASTE-003 y 1.59 GB de CS-FINAL-001. Son perfiles sintéticos/ZIPs extraídos para validación. Se recomienda preservar los manifiestos, logs, JSON, capturas y ZIPs candidatos; las carpetas extraídas completas pueden considerarse **grandes y regenerables desde sus ZIP** para evitar respaldo innecesario, salvo decisión de archivo en frío de CS-ARCHIVE-001.
- **No respaldar como evidencia:** `out/`, `.portable-build/`, `node_modules/`, cachés de Electron/pnpm, `.git` de trabajo (salvo repo/ramas completas), logs de build temporales no referenciados, archivos borrador. Son regenerables desde repositorio + lockfile + scripts oficiales.

## 4. Clasificación según destino de archivo

| Clasificación | Elementos principales | Acción recomendada CS-ARCHIVE-001 |
|---|---|---|
| **Código y documentación versionables** | Repositorio Git completo; ramas `chatsy-integration` (f1d05d8), `release/cs-final-003-packaging`, ramas históricas locales y reportes en `docs/agent-reports` (incluyendo consolidar CS-TASTE-003) | Subir repo con historial/ramas/refs; verificar commits y `git fsck`; no depender de worktrees locales |
| **Evidencias históricas** | Raíces `.context/verification/...` listadas en §2 (logs, JSON, capturas, manifiestos, evidencia CS-UPSTREAM-001, extra DEV/FIX) | Respaldar en archivo remoto; verificar manifiestos; conservar aunque no se publiquen en repo público |
| **Binarios de release** | ZIP `CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip`; sidecars SHA-256/SHA-512; (opcional histórico) ZIPs candidatos TASTE-003/FINAL-001 | Subir a almacenamiento de release/objeto; verificar SHA-256/SHA-512; no incluir en Git |
| **Archivos grandes que requieren almacenamiento apropiado / regenerables** | Copias extraídas de paquetes y perfiles sintéticos en QA-NOVA/TASTE-QA/FINAL-001 (≈15 GB combinados); `CS-FINAL-003-VERIFY` (1.13 GB); repo auditoría CS-UPSTREAM (741.8 MB) | Evaluar respaldo selectivo/comprimido; no perder ZIP/logs; excluir o almacenar aparte copias extraídas regenerables si el presupuesto lo requiere |
| **Información privada que no debe publicarse** | Perfil `C:\Azuara\CHATSY Studio Portable` del propietario y cualquier perfil personal/credencial real; historial de desarrollo completo del propietario no verificado aquí | Excluir del repo público/paquete; no accedido ni respaldado por NOVA; no publicar sin consentimiento expreso |
| **Archivos regenerables sin respaldo necesario** | `node_modules`, `out`, `.portable-build`, cachés de herramientas/Electron/pnpm, copias extraídas tras conservar evidencia primaria | Reconstruir con guía CS-FINAL-003_BUILD_REPRODUCTION_GUIDE.md; no requiere respaldo permanente |

## 5. Evidencias con datos sintéticos y consideraciones de publicación

- Las evidencias contienen perfiles sintéticos de prueba con contraseñas maestras y claves simuladas (p. ej. `mock-key`); **no son credenciales reales**, pero no deben publicarse en un repo público ni reutilizarse.
- Algunas evidencias históricas contienen rutas locales `C:\Azuara\...` y nombres de estación; se conservan para auditoría privada. Para publicación pública, revisar/redactar primero.
- La documentación empaquetada saneada `docs/chatsy/NORTON_DETECTIONS.md` eliminó rutas absolutas de propietario; el escaneo de texto del paquete final no encontró rutas de propietario ni credenciales, sólo el prefijo documental `CSRK1-`.
- No se eliminó ninguna evidencia, worktree, rama ni carpeta durante esta misión.

## 6. Estado de preparación del archivo

1. Identificar y conservar las ramas locales históricas en el espejo remoto (CS-ARCHIVE-001); no depender de los worktrees locales.
2. Subir el repositorio completo incluyendo el commit documental CS-FINAL-003 y consolidar reportes CS-TASTE-003/otros agentes.
3. Almacenar el ZIP final y sidecars, verificar sus hashes en destino.
4. Respaldar evidencias `.context` según clasificación §3/§4; verificando CS-FINAL-002 (23/23 ya verificado localmente), CS-FINAL-003 y los demás manifiestos.
5. Documentar la ausencia de manifiesto CS-TASTE-002-A1 y cualquier decisión de exclusión de copias extraídas grandes.
6. Verificar el respaldo remoto completo antes de que OWNER elimine las carpetas locales de desarrollo.

**Este inventario no declara completado el respaldo remoto; la consolidación y verificación de archivo quedan a cargo de CS-ARCHIVE-001.**
