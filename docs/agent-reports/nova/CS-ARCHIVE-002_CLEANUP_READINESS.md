# CS-ARCHIVE-002 — Preparación y bloqueos de limpieza local

- **Fecha:** 2026-12-29.
- **Agente:** NOVA.
- **Estado:** **NO SE EJECUTÓ LIMPIEZA NI SE ELIMINÓ NINGUNA CARPETA.**
- **Dictamen:** **APROBADO CON BLOQUEOS ESPECÍFICOS.** La aprobación no autoriza borrado; CS-CLEANUP-001 requiere instrucción expresa de COMMAND tras resolver los bloqueos.

## 1. Validación aritmética y real del inventario

Inventario auditado: `CS-ARCHIVE-001A_FINAL_CLEANUP_INVENTORY.json` (raw privado con rutas absolutas; copia pública redactada).

### 1.1 Valores declarados

| Métrica | Valor declarado | Comprobación |
|---|---:|---|
| Entradas totales | **64** | Conteo exacto; IDs únicos |
| Entradas elegibles | **55** | 32 worktrees superiores + 6 worktrees anidados + 17 otros (auditorías, staging, trials, temporales, verificaciones) |
| Entradas excluidas | **9** | Portable diario, Mobile, CLOUD, CLOUD-REVIEW, Instant Boost, LoteNal, contenedor CHATSY_AUDITS y MISSION_CC_PWA_002/003 |
| Bytes elegibles sin anidados | **186,109,597,336** (~173.33 GiB) | Aritméticamente consistente: 211,642,652,192 − 25,533,054,856 |
| Bytes de 6 anidados incluidos en padre | 25,533,054,856 | No deben sumarse dos veces |
| Bytes excluidos | 9,163,051,688 | 9 entradas protegidas |

**La aritmética declarada coincide exactamente** con los totales esperados de COMMAND (64/55/9/186,109,597,336 bytes).

### 1.2 Medición real actual (sin seguir reparse points)

Escaneo de metadatos de las 64 entradas con protección de reparse points/junctions y sin abrir credenciales ni conversaciones. La medición del sistema de archivos difiere del inventario:

| Métrica actual | Valor medido |
|---|---:|
| Elegibles actuales ajustados (sin anidados; ITEM-064 corregido a sus 7 archivos raíz reales) | **186,627,360,663 bytes** (~173.81 GiB) |
| Diferencia contra declarado | **+517,763,327 bytes** |
| Excluidos actuales | 9,161,215,327 bytes (diferencia −1,836,361) |
| Reparse points en entradas elegibles | 318,316 incluyendo anidados / 264,778 sin anidados |
| Reparse points hacia rutas protegidas, personales o externas | **0** |
| Enlaces dentro de la misma entrada | Todos excepto 3 en ITEM-041 |
| Enlaces de ITEM-041 hacia otra entrada elegible | 3 hacia `STUDIO-019` (`Chatsy Studio-v040\node_modules`) |

### 1.3 Desviaciones detectadas después del inventario (2026-12-29T08:03:48Z)

| ID | Actual vs inventario | Archivos con mtime posterior al corte | Explicación / acción |
|---|---|---:|---|
| STUDIO-001 | +7,004,304 bytes; +269 archivos | 48 | Objetos/refs `.git` y metadatos de worktree actualizados al publicar `archive/cs-archive-001` (08:06–08:11). Contenido remoto preservado; refrescar inventario antes de borrar. |
| STUDIO-003 | +3,989,080 bytes; +143 archivos | 12 | Documentos CS-ARCHIVE-001A y objetos git nuevos; coinciden con la rama pública/privada (26/26 y 11/11). Refrescar inventario. |
| ITEM-040 | 307,589,239 / 14,629 vs 304,985,033 / 14,601 | 0 | +2,604,206 bytes y +28 archivos sin mtime posterior; discrepancias no explicadas. **Bloqueado** hasta refrescar/confirmar que el excedente es el clon upstream `locode-src`, no contenido único. |
| ITEM-041 | 3,421,432,938 / 60,219 / 3 reparse vs 3,252,404,772 / 60,165 / 1 | 0 | +169,028,166 bytes, +54 archivos y +2 reparse. Además su alcance es CHATSY MOBILE/WEB PWA. **Bloqueado** por alcance y discrepancia. |
| ITEM-046 | Tamaño/conteo iguales | 1,228 | Archivos con mtime posterior al corte (posible reextracción o desfase de reloj); copia de verificación sintética/regenerable; sin contenido único. Refrescar inventario; no bloquea contenido. |
| ITEM-050 | 4,051,829,877 / 9,732 vs 4,052,177,370 / 9,735 | 1,228 | Portable diario excluido y protegido; cambios confirman uso activo. **No tocar.** |
| ITEM-053 | 971,495,874 / 54,857 vs 972,984,742 / 54,859 | 0 | CLOUD-REVIEW excluido y protegido; fuera de alcance. **No tocar.** |
| TEMP-058 | 506,771,286 / 10 vs 1,343 / 1 | 0 | Contiene packs git de clones upstream `cherry-2.2.10` y `locode`; no exclusivo de STUDIO. **Bloqueado.** |
| TEMP-062 | 449 reparse points vs 0 | 0 | Inventariado como vacío; contiene árbol de 449 enlaces internos, 0 archivos regulares. **Bloqueado** hasta actualizar inventario y borrado no-follow. |
| ITEM-064 | 7 archivos raíz / 678,105 bytes vs 89 / 172,310,477 | 0 | El inventario contó mal los archivos raíz. Los 7 reales incluyen 2 ZIP de CHATSY CLOUD (392,930 bytes) y 5 auditorías STUDIO (285,175 bytes). **Bloqueado** y reclasificado. |

## 2. Revisión de alcance y contenido por grupos

### 2.1 Worktrees de desarrollo STUDIO (38 entradas: 32 superiores + 6 anidados)

- 38/38 heads registrados en el inventario existen en el repositorio público remoto (`git cat-file -e`).
- Los 6 anidados (`mission017-worktree`, `mission019-worktree`, `mission019a/019b/019c/023-worktree`) están contenidos en el byte total de `STUDIO-001`; no sumar dos veces. Borrar anidados antes que el worktree raíz.
- `STUDIO-001` conserva el snapshot histórico dirty de **306 archivos de contenido** (310 con metadatos; 19,272,571 / 19,233,828 bytes) verificado en el ZIP privado y referencia pública parcial de 29 documentos/scripts. No hay pérdida de contenido único.
- Los worktrees `STUDIO-005` (QA-NOVA), `STUDIO-006` (TASTE-QA) y `STUDIO-009` (FINAL-001) contienen perfiles `chatsy-data` **sintéticos de verificación bajo `.context/verification/cs-*`**; sus logs/JSON/capturas/ZIP y evidencia curada están en el archivo privado. No son perfiles personales del propietario; son regenerables.
- Reparse points: todos los enlaces de worktrees apuntan dentro de la misma entrada; 0 apuntan a perfiles personales, CLOUD, HOME o fuera del inventario. Aun así, el borrado futuro **debe ser no-follow** (no seguir junctions/symlinks) y usar orden hijos → padre.
- `STUDIO-004` (worktree FINAL-004) era elegible según el inventario, pero esta misión añade en él los entregables CS-ARCHIVE-002 (`docs/agent-reports/nova/CS-ARCHIVE-002_*`). Queda **bloqueado hasta que EXTRA incorpore los nuevos informes al archivo remoto permanente**.

### 2.2 Auditorías y directorios de documentación

- `ITEM-039` (`CHATSY_AUDITS`) está excluido como contenedor mixto porque incluye auditorías de CHATSY CLOUD; **no debe borrarse en bloque nunca**.
- `ITEM-042` (`MISSION_CC_PWA_002`) e `ITEM-043` (`MISSION_CC_PWA_003`): excluidos/protegidos (CHATSY CLOUD); no tienen descendientes elegibles.
- `ITEM-040` (`MISSION_030A`): auditoría CHATSY WORK/LOCODE; sus 9 documentos superiores coinciden con el archivo privado; el excedente corresponde al clon upstream `locode-src`. **Bloqueado** por desviación de +2.6 MB/+28 archivos hasta refrescar inventario.
- `ITEM-041` (`MISSION_031A`): el documento principal se titula **“CHATSY MOBILE / CHATSY WEB — AUDITORÍA ARQUITECTÓNICA PWA”** e incluye CHATSY SERVER/HOME; no es exclusivamente desarrollo de CHATSY STUDIO y toca proyectos protegidos (Mobile). **Bloqueado** por alcance; mantener hasta decisión de COMMAND. Sus 3 junctions apuntan a `STUDIO-019`; no seguir.
- `ITEM-044` (`CHATSY_REPOSITORY_STAGING`): 433,448 bytes/39 archivos; copia íntegra archivada en `docs/archive/repository-staging-2026-12-20` de la rama pública. Elegible tras refresco.
- `ITEM-045` (`CS-UPSTREAM-001-AUDIT`): 741,770,708 bytes/17,158 archivos; documentación y evidencia curada en archivo privado/público. Elegible tras refresco.
- `ITEM-046` (`Chatsy Studio-FINAL-003-VERIFY`) e `ITEM-063` (`Chatsy Studio-FINAL-005-VERIFY`): copias extraídas de verificación con perfil sintético; evidencia primaria y paquetes están en releases/archivo privado; regenerables. Elegibles tras refrescar el mtime anómalo de ITEM-046.
- `ITEM-064` (archivos raíz de `CHATSY_AUDITS`): **bloqueado**. El inventario declara 89 archivos/172,310,477 bytes, pero hay 7/678,105 bytes: 5 documentos de auditoría STUDIO (285,175 bytes) y 2 ZIP `MISSION_CC_PWA_002_COMPLETA.zip` / `MISSION_CC_PWA_003_COMPLETA.zip` (392,930 bytes) que pertenecen a CHATSY CLOUD y deben protegerse. Solo podría limpiarse individualmente lo STUDIO si COMMAND lo autoriza.

### 2.3 Trials `OWNER-*` — contenido posiblemente personal no respaldado

Los tres son copias de binarios regenerables, pero contienen perfiles locales no archivados. El escaneo automático revisó solo nombres/tamaños/ubicaciones; **no abrió credenciales ni conversaciones**. Por incertidumbre, los tres quedan bloqueados por completo:

| ID | Ruta relativa | Contenido de perfil detectado (metadatos) | Bloqueo |
|---|---|---|---|
| ITEM-047 | `<WORKSPACE_ROOT>/CHATSY STUDIO-OWNER-FINAL-001A` | `chatsy-data` (313 archivos, 13,706,484 bytes) con `credentials/vault.json`, `profile/taste/taste.store.json`, SQLite de perfil | **Bloqueado** hasta preservar/clasificar; no borrar el perfil |
| ITEM-048 | `<WORKSPACE_ROOT>/CHATSY STUDIO-OWNER-TRIAL` | `chatsy-data` (545 archivos, 77,118,135 bytes) con `vault.json`, `remembered-key.bin` (40 bytes), SQLite de agente durable; además `test project` (6 archivos, 734,406 bytes) | **Bloqueado**; es el caso de mayor riesgo personal |
| ITEM-049 | `<WORKSPACE_ROOT>/CHATSY STUDIO-FINAL-OWNER-TRIAL` | `chatsy-data` (316 archivos, 13,845,546 bytes) con `vault.json`, `taste.store.json`, SQLite de perfil | **Bloqueado** hasta preservar/clasificar |

El inventario los marca `eligible_for_cleanup=true` con condición de revisar `chatsy-data`/`test project`, pero `backup_status` es `excluido-perfil-privado` y no existe respaldo remoto de esos perfiles. **No se cumple aún “cada elegible exclusivamente desarrollo de STUDIO”** para estas tres entradas.

### 2.4 Temporales `TEMP-*`

- `TEMP-057` (`mission027e`): 32 archivos/561,124 bytes; copia exacta en el ZIP histórico privado (`temp-mission027e`). Elegible.
- `TEMP-059` (`cs-taste-001-e2e`, 20,613,385 bytes/375 archivos), `TEMP-060` (`cs-taste-002-e2e`, 41,786,883/744), `TEMP-061` (`cs-taste-002-a1-e2e`, 20,447,836/349): perfiles sintéticos de QA TASTE con `vault.json`/`taste.store.json`; evidencia curada en archivo privado; regenerables/sintéticos, sin contenido personal. Elegibles tras refresco.
- `TEMP-056` (`chatsy-031-probes`): 1,343 bytes/1 archivo fixture upstream (`sample.odt`); nombre/alcance vinculable a MISSION_031A (Mobile/Web PWA). **Bloqueado** por incertidumbre de alcance.
- `TEMP-058` (`mission025b-scratch`): **bloqueado**; 506,771,286 bytes/10 archivos vs 1,343/1 declarados; contiene packs git de `cherry-2.2.10` y `locode` (proyectos upstream ajenos a STUDIO).
- `TEMP-062` (`cs-taste-baseline-wt`): **bloqueado**; 449 enlaces internos y 0 archivos, vs inventario vacío 0/0/0.

### 2.5 Entorno temporal creado durante esta misión

Se creó un entorno limpio de verificación fuera del workspace, dentro del directorio temporal de la sesión: `<TEMP>/commandcode/<session>/scratchpad/cs-archive-002`. Contiene clones remotos público/privado, activos descargados y copias extraídas de la evidencia privada (incluido snapshot histórico sintético). Tamaño al cierre del análisis: **1,152,812,265 bytes / 2,119 archivos**. **No forma parte del inventario de limpieza**, contiene material privado (aunque sin secretos reales) y no debe borrarse sin autorización/sesión; no se eliminó por la restricción vigente.

## 3. Bloqueos específicos para limpieza

| Bloqueo | Entrada(s) | Motivo | Bytes actuales |
|---|---|---|---:|
| B-01 | STUDIO-004 | Nuevos entregables CS-ARCHIVE-002 en `docs/agent-reports/nova`; archivar en remoto antes de borrar | 6,776,951,932 |
| B-02 | ITEM-040 | +2.6 MB/+28 archivos sin explicar; refrescar inventario | 307,589,239 |
| B-03 | ITEM-041 | Alcance CHATSY MOBILE/WEB PWA (no exclusivo STUDIO) + discrepancia +169 MB/+54 archivos/3 reparse | 3,421,432,938 |
| B-04 | ITEM-047 | `chatsy-data` no respaldado/posible personal | 1,131,518,045 |
| B-05 | ITEM-048 | `chatsy-data` + `remembered-key.bin` + `test project` no respaldados/posible personal | 1,195,373,781 |
| B-06 | ITEM-049 | `chatsy-data` no respaldado/posible personal | 1,131,603,758 |
| B-07 | ITEM-064 | 2 ZIP de CHATSY CLOUD en archivos raíz + conteo declarado erróneo | 678,105 |
| B-08 | TEMP-056 | Alcance incierto (031 probes) | 1,343 |
| B-09 | TEMP-058 | 506 MB vs 1,343 bytes; clones upstream ajenos a STUDIO | 506,771,286 |
| B-10 | TEMP-062 | Inventario vacío vs 449 reparse points | 0 |
| **Total bloqueado** | **10 entradas** | | **14,471,920,427 (~13.48 GiB)** |

**Espacio potencialmente recuperable:** inventario declarado **186,109,597,336 bytes (~173.33 GiB)**; medición actual ajustada **186,627,360,663 bytes (~173.81 GiB)**; tras excluir los bloqueos, **172,155,440,236 bytes (~160.33 GiB)** sujetos a actualizar el inventario y a autorización expresa. La cifra de 160.33 GiB **no es una orden de borrado**.

## 4. Protecciones y exclusiones confirmadas

- Protegidos y fuera de limpieza: `CHATSY Studio Portable` (portable diario), `Chatsy Studio Mobile`, `CHATSY CLOUD`, `CHATSY CLOUD-REVIEW`, `CHATSY Instant Boost`, `CHATSY LoteNal PDF Viewer`, `CHATSY_AUDITS` como contenedor mixto y `MISSION_CC_PWA_002/003` (CLOUD).
- `CHATSY HOME` no existe bajo `<WORKSPACE_ROOT>`; cualquier ubicación personal equivalente queda protegida.
- Todos los directorios externos no-STUDIO del workspace (más de 130 proyectos ajenos) están fuera del inventario y no se tocaron.
- El portable diario y los respaldos personales permanecen fuera del alcance de eliminación; el portable diario mostró cambios de uso normal y sigue excluido.
- **Nunca borrar en bloque `CHATSY_AUDITS`** ni seguir reparse points/junctions; los enlaces de `ITEM-041` apuntan a `STUDIO-019` y `TEMP-062` contiene 449 enlaces internos.

## 5. Contenido único pendiente de preservación

1. Perfiles `chatsy-data` y `test project` dentro de `ITEM-047`, `ITEM-048`, `ITEM-049` (posible información personal, no archivada; bloqueo total).
2. Nuevos entregables CS-ARCHIVE-002 en `STUDIO-004` (deben incorporarse al archivo remoto por EXTRA; bloqueo B-01 hasta entonces).
3. Los dos ZIP `MISSION_CC_PWA_002_COMPLETA.zip` y `MISSION_CC_PWA_003_COMPLETA.zip` de CHATSY CLOUD en la raíz de `CHATSY_AUDITS` (protegidos, no eliminar; B-07).
4. Verificar el excedente de `ITEM-040` y `ITEM-041` tras refrescar inventario; la documentación/evidencia curada ya está archivada, pero el inventario no representa su estado real.
5. Todo lo demás relevante está preservado en remoto: 38 heads de worktrees, snapshot 306/310 archivos, refs históricas 46/21, paquetes públicos 6/6, evidencia privada 1,290/1,290 y 730/730, manifiestos 26/26, 11/11, 8/8, 17/17, 22/22.

No se identificó otro contenido personal en entradas elegibles mediante revisión automática de nombres/marcadores (`chatsy-data`, `test project`, `credentials`, `vault.json`, `taste.store.json`, SQLite). Los perfiles de verificación/QA en worktrees y temporales son sintéticos y regenerables/archivados.

## 6. Precondiciones obligatorias para CS-CLEANUP-001

1. Autorización explícita de COMMAND; esta verificación no la concede.
2. Actualizar el inventario con la medición real y separar explícitamente los 10 bloqueos; resolver B-01..B-10.
3. Incorporar estos informes y evidencia al archivo remoto (EXTRA) antes de considerar `STUDIO-004`.
4. Preservar o clasificar sin exponer contenido los perfiles de los tres trials `OWNER-*`; no borrarlos sin decisión del propietario.
5. Borrado con protección de junctions/reparse points (no-follow), validando cada ruta; ordenar worktrees anidados antes que su padre y no borrar `CHATSY_AUDITS` en bloque.
6. Preservar `MISSION_CC_PWA_002/003`, ambos ZIP CLOUD raíz y las 9 entradas excluidas.
7. Registrar cada eliminación, bytes liberados y verificación posterior; detenerse ante cualquier error o contenido no previsto no presente en este documento.

## 7. Conclusión

**Limpieza local: APROBADA CON BLOQUEOS ESPECÍFICOS.** El inventario esperado es aritméticamente correcto, pero no está listo para ejecución sin resolver los 10 bloqueos anteriores. **No se eliminó ninguna carpeta.**
