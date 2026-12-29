# CS-CLEANUP-001A — Plan de ejecución para CS-CLEANUP-001B

- **Misión de preparación:** CS-CLEANUP-001A (sin eliminación).
- **Misión de ejecución futura:** CS-CLEANUP-001B (requiere autorización expresa de CHATSY COMMAND; no concedida todavía).
- **Fecha:** 2026-12-29 (America/Mexico_City).
- **Script preparado:** `CS-CLEANUP-001B_CLEANUP.cjs` (Node.js, sin dependencias externas), archivado junto a este plan.
- **Estado:** **SIMULACIÓN NO DESTRUCTIVA PREPARADA Y EJECUTADA; MODO `execute` NO EJECUTADO.**

## 1. Alcance y principio de seguridad

El procedimiento elimina únicamente las **63 entradas elegibles** del inventario `CS-CLEANUP-001A_FINAL_INVENTORY.json` (57 hojas contabilizadas + 6 worktrees anidados ya incluidos en `STUDIO-001`), sin tocar las 12 entradas excluidas/protegidas. La ejecución es **irreversible** para los archivos eliminados; por eso el script exige inventario raw, autorización explícita, validación de rutas, detección de cambios posteriores (drift) y protecciones estrictas.

Reglas obligatorias:

1. **Cero seguimiento de enlaces:** nunca se atraviesan junctions, symlinks ni otros reparse points. Al encontrar un reparse point se elimina únicamente el enlace (con `unlink`/`rmdir` sin recursión) y no se entra a su destino.
2. **Rutas exactas:** cada ruta debe existir en el inventario raw y coincidir exactamente; nunca se elimina `<WORKSPACE_ROOT>`, la raíz de `TEMP`, `TEMP\opencode` ni una ruta no inventariada.
3. **Protecciones:** se verifica que ninguna ruta elegible sea igual o ancestro de una ubicación protegida. Única excepción explícita: `ITEM-064` usa eliminación selectiva de 5 archivos dentro de `CHATSY_AUDITS`; jamás elimina el contenedor ni los ZIP CLOUD.
4. **Sin doble conteo:** los 6 worktrees anidados se borran antes que su padre `STUDIO-001`; el contenedor agregado `ITEM-039` no se contabiliza ni se borra.
5. **Un solo pase:** si falla una validación, aparece drift no resuelto o falla una eliminación, el script aborta y registra el error; no debe reintentarse a ciegas sin revisar el estado.
6. **Respaldo personal intocable:** `PERSONAL-066` (`<PROTECTED_PERSONAL_BACKUP>`) está excluido permanentemente y no se publica en GitHub.

## 2. Invocación del script

El script se ejecuta con Node.js (probado en Node 26.15.1) desde cualquier directorio; usa `fs.lstatSync`, `fs.readdirSync`, `fs.rmdirSync`, `fs.unlinkSync` y `fs.statfsSync`/PowerShell solo para medir espacio libre.

**Simulación (no destructiva, recomendada antes de cualquier ejecución):**

```powershell
node CS-CLEANUP-001B_CLEANUP.cjs `
  --inventory "C:\ruta\autorizada\CS-CLEANUP-001A_FINAL_INVENTORY.json" `
  --mode simulate `
  --report "C:\ruta\salida\simulation-report.json"
```

**Ejecución destructiva (solo tras autorización expresa de CS-CLEANUP-001B):**

```powershell
node CS-CLEANUP-001B_CLEANUP.cjs `
  --inventory "C:\ruta\autorizada\CS-CLEANUP-001A_FINAL_INVENTORY.json" `
  --mode execute `
  --authorization CS-CLEANUP-001B-AUTORIZADO-COMMAND `
  --report "C:\ruta\salida\execution-report.json"
```

Sin la frase exacta `CS-CLEANUP-001B-AUTORIZADO-COMMAND` el modo `execute` se rechaza. En CS-CLEANUP-001A **no se ejecutó** el modo `execute`.

## 3. Validaciones previas obligatorias

1. **Estructura:** inventario `mission=CS-CLEANUP-001A`, 75 entradas, IDs únicos, rutas absolutas, `cleanup_executed=false`, sin entradas que apunten a raíces prohibidas.
2. **Orden seguro:** todos los elegibles tienen `safe_deletion_order` único; anidados antes que `STUDIO-001`; hijos de contenedor antes que padre.
3. **Exactitud de rutas:** cada ruta elegible existe; raíces de entradas `whole-directory` son directorios no-reparse; `ITEM-064` tiene 5 `target_files` directos regulares y no protegidos.
4. **Ancestro/protegido:** para cada hoja protegida se comprueba que ninguna ruta elegible sea igual o ancestro. Se permite solo `ITEM-064` como eliminación selectiva explícita; `ITEM-064` no puede tocar `MISSION_CC_PWA_*`, `MISSION_031A`, el contenedor ni los dos ZIP CLOUD.
5. **Drift:** escaneo `lstat` sin seguir enlaces comparando bytes, archivos, reparse points y `max_mtime` baseline de cada entrada elegible (los 6 anidados se cubren con el escaneo del padre). En simulación se permite el modo rápido de conteos (`Dirent`, sin `lstat` por archivo) para no recorrer bytes; en `execute` se fuerza el escaneo profundo obligatorio y el script **aborta** si hay drift.
6. **Protegidos:** verifica que las 12 entradas protegidas/ubicaciones raíz sigan existiendo; verifica conteo y bytes de `PERSONAL-066` contra el inventario (1,185 archivos / 105,595,766 bytes).
7. **Espacio libre:** mide el espacio libre de la unidad del workspace antes; en simulación proyecta el espacio posterior sumando los bytes planeados; en ejecución mide antes y después.

## 4. Modos de eliminación y orden seguro

### 4.1 Eliminación selectiva de archivos en contenedor mixto

- **`ITEM-064`** (`<WORKSPACE_ROOT>\CHATSY_AUDITS`): eliminar individualmente solo:
  - `DIESEL_AUDIT_V023.md`
  - `DIESEL_AUDIT_V024.md`
  - `DIESEL_AUDIT_V030.md`
  - `DIESEL_AUDIT_V031.md`
  - `DIESEL_UPSTREAM_AUDIT_001.md`
- Nunca borrar `CHATSY_AUDITS` ni sus subdirectorios/archivos protegidos (`MISSION_031A`, `MISSION_CC_PWA_002/003`, los 2 ZIP CLOUD).

### 4.2 Eliminación de directorios completos sin seguir enlaces

Aplica a las demás 62 entradas elegibles. El algoritmo `removeTreeNoFollow`:

- `lstatSync` de cada ruta; si es reparse/symlink/junction: eliminar **solo el enlace** (`unlinkSync`, o `rmdirSync` si es enlace de directorio), sin recorrer destino.
- Si es archivo regular: `unlinkSync`.
- Si es directorio real: leer hijos y recursar solo en hijos reales; luego `rmdirSync` del directorio vacío.
- No usa `Remove-Item -Recurse`, `rm -rf`, `robocopy /MIR` ni APIs que sigan junctions.

### 4.3 Orden seguro (63 acciones elegibles)

1. `ITEM-064` — 5 archivos selectivos en `CHATSY_AUDITS`.
2. Temporales: `TEMP-056`, `TEMP-057`, `TEMP-058`, `TEMP-059`, `TEMP-060`, `TEMP-061`, `TEMP-062` (solo 449 enlaces internos, sin archivos), `TEMP-067` (entorno NOVA), `TEMP-068..TEMP-075` (temporales EXTRA).
3. Auditorías/extracciones/trials: `ITEM-040`, `ITEM-044`, `ITEM-045`, `ITEM-046`, `ITEM-047`, `ITEM-048`, `ITEM-049`, `ITEM-063`.
4. Worktrees anidados: `NESTED-032..NESTED-037` antes que `STUDIO-001`.
5. Worktrees superiores: `STUDIO-002..STUDIO-032` (cada uno una sola vez; `STUDIO-001` al final).
6. `STUDIO-001` — repositorio raíz y `.git` principal, último.

El orden numérico exacto por entrada está en `safe_deletion_order` del inventario final; grupos con el mismo nivel no tienen dependencia entre sí.

## 5. Procedimiento de ejecución y registro

1. Confirmar autorización escrita de COMMAND para CS-CLEANUP-001B y que el respaldo `PERSONAL-066` sigue íntegro (verificar manifiesto local **sin publicarlo**).
2. Obtener/actualizar el inventario raw autorizado; ejecutar primero `--mode simulate` y revisar `errors=0`, `drift=0` y protecciones.
3. Si hay drift conocido por actividad documental, refrescar tamaños/conteos/fechas del inventario y regenerar checksum antes de ejecutar; no continuar con drift pendiente.
4. Ejecutar `--mode execute` con la frase de autorización; el script registra en el reporte JSON cada acción, bytes, archivos, enlaces, errores y el espacio libre antes/después.
5. Ante cualquier error, detenerse y revisar; no repetir a ciegas ni usar borrado recursivo nativo.
6. Al terminar, verificar: protegidos presentes, `PERSONAL-066` con conteo/bytes esperados, `CHATSY_AUDITS` aún existente con ZIP CLOUD y `MISSION_031A`, y residuos detectados.
7. Conservar el reporte de ejecución y actualizar el archivo/CS-ARCHIVE con el resultado.

## 6. Detección de residuos

Después de la ejecución (y en simulación para diagnóstico) el script busca:

- directorios de nivel superior del workspace con patrón CHATSY que no estén cubiertos por el inventario;
- directorios `cs-archive*`, `cs-cleanup*`, `chatsy-*`, `mission0*`, `cs-taste*` bajo `TEMP\opencode` no inventariados (excluye `uploads`, que no es residuo de desarrollo);
- en modo `execute`, cualquier ruta elegible que siga existiendo.

Los protegidos que permanecen (`CHATSY Studio Portable`, `Chatsy Studio Mobile`, `CHATSY CLOUD*`, `CHATSY Instant Boost`, `CHATSY LoteNal PDF Viewer`, `CHATSY_AUDITS` y `PERSONAL-066`) no son residuos y no se tocan.

## 7. Resultado de la simulación

- **Comando de simulación:** `node CS-CLEANUP-001B_CLEANUP.cjs --inventory <CS-CLEANUP-001A_FINAL_INVENTORY.json raw> --mode simulate --report <simulation-result.json>`.
- **Ejecutada:** `2026-12-29T09:27:08.549Z` → `2026-12-29T09:33:22.797Z` (modo `simulate`; sin eliminación).
- **Resultado:** **errores=0, advertencias=1, drift=6, residuos_no_inventariados=0**.
- **Validaciones superadas:** `estructura-inventario`, `orden-eliminacion`, `protecciones-y-rutas`, `protecciones-presentes`.
- **Detección de drift:** la simulación usa conteos rápidos sin `lstat` por archivo (archivos/directorios/reparse points); el modo `execute` usa escaneo profundo obligatorio (bytes/archivos/reparse/mtime) y aborta ante cualquier drift.
- **Acciones planeadas:** 63 entradas elegibles (57 hojas contabilizadas + 6 worktrees anidados no contabilizados por separado).
- **Bytes a liberar (simulación, hojas contabilizadas):** **185,080,505,491 bytes (172.37 GiB)**; archivos: 5,547,271; reparse points: 264,772.
- **Espacio libre antes:** 573,224,259,584 bytes (533.86 GiB) (fs.statfsSync); **proyección después de simulación:** 758,304,765,075 bytes (706.23 GiB).
- **Protecciones verificadas:** 15/15 ubicaciones protegidas/contenedores presentes; `PERSONAL-066` verificado (1,185 archivos, 105,595,766 bytes).
- **Cambios posteriores al inventario (drift) detectados:**
  - `STUDIO-001`: archivos 1,246,632 → 1,246,646; directorios 181,838 → 181,838; reparse 62,464 → 62,464 (modo fast-counts; bytes sin recalcular).
  - `STUDIO-003`: archivos 180,446 → 180,453; directorios 25,564 → 25,564; reparse 8,683 → 8,683 (modo fast-counts; bytes sin recalcular).
  - `STUDIO-004`: archivos 178,698 → 178,712; directorios 25,868 → 25,870; reparse 8,683 → 8,683 (modo fast-counts; bytes sin recalcular).
  - `TEMP-067`: archivos 2,127 → 2,127; directorios 231 → 570; reparse 0 → 0 (modo fast-counts; bytes sin recalcular).
  - `TEMP-073`: archivos 2,030 → 2,034; directorios 472 → 472; reparse 0 → 0 (modo fast-counts; bytes sin recalcular).
  - `TEMP-075`: archivos 89 → 103; directorios 13 → 14; reparse 0 → 0 (modo fast-counts; bytes sin recalcular).
- **Tratamiento del drift:** los cambios detectados son posteriores al corte del inventario (actividad documental/git de la preparación); **CS-CLEANUP-001B debe refrescar el baseline y repetir la simulación sin drift antes del modo `execute`**, que de otro modo aborta por diseño.
- **Residuos no inventariados:** 0 detectados en workspace y `TEMP\opencode` (excluido `uploads`, que no es residuo de desarrollo).
- **Advertencia:** Detección de cambios (modo fast-counts): 6 entrada(s) con cambios posteriores al inventario; se requiere refresco/revalidación antes de ejecución destructiva.
- **Conclusión de la simulación:** **no destructiva, sin errores de validación**; las protecciones y el orden seguro son válidos; **no se eliminó ninguna carpeta**. La ejecución destructiva sigue bloqueada hasta autorización CS-CLEANUP-001B y, si aplica, refresco de baseline por el drift detectado.

## 8. Estado de autorización

**La limpieza no está autorizada todavía.** No se eliminó ninguna carpeta del proyecto en CS-CLEANUP-001A. La ejecución destructiva corresponde a CS-CLEANUP-001B y requiere autorización posterior de CHATSY COMMAND.
