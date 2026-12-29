# CS-CLEANUP-001A — Preservación de datos personales de trials OWNER-*

- **Misión:** CS-CLEANUP-001A (resolución de bloqueos y preparación de limpieza; sin eliminación).
- **Agente:** EXTRA.
- **Fecha:** 2026-12-29 (America/Mexico_City).
- **Idioma:** Español de México.
- **Estado:** **DATOS PRESERVADOS LOCALMENTE Y VERIFICADOS; ORIGINALES INTACTOS; NADA PUBLICADO EN GITHUB.**

## 1. Decisión de protección

Los perfiles encontrados en los tres trials `OWNER-*` se tratan como **datos personales potenciales hasta demostrar lo contrario**, conforme a COMMAND. No se intentó descifrar credenciales, no se leyeron conversaciones ni memorias, no se abrió contenido de SQLite ni de Vault, y no se interpretó ningún archivo personal. La preservación se realizó por copia íntegra de directorios/archivos y verificación por SHA-256.

## 2. Ubicación local protegida

Los respaldos se conservan en:

`<PROTECTED_PERSONAL_BACKUP>`

Esta ubicación fue creada como carpeta local protegida de nivel superior, **fuera de todas las rutas elegibles de eliminación** y fuera del portable diario. No es descendiente de ninguna entrada elegible. En el inventario final se registra como `PERSONAL-066`, excluida permanentemente de cualquier limpieza.

No se mezclaron perfiles entre sí: cada trial conserva su carpeta original y sus rutas relativas internas:

```text
<PROTECTED_PERSONAL_BACKUP>\
  CHATSY STUDIO-OWNER-FINAL-001A\
    chatsy-data\
    chatsy-portable.json
  CHATSY STUDIO-OWNER-TRIAL\
    chatsy-data\
    test project\
    chatsy-portable.json
  CHATSY STUDIO-FINAL-OWNER-TRIAL\
    chatsy-data\
    chatsy-portable.json
  PRESERVATION_PROVENANCE.md
  SHA256SUMS.txt
```

## 3. Procedencia y contenido preservado

| Entrada | Trial original | Directorios/archivos preservados | Archivos | Bytes |
|---|---|---|---:|---:|
| ITEM-047 | `<WORKSPACE_ROOT>\CHATSY STUDIO-OWNER-FINAL-001A` | `chatsy-data` completo (incluye Vault, TASTE ENGINE, configuración y archivos asociados) + `chatsy-portable.json` | 314 | 13,706,566 |
| ITEM-048 | `<WORKSPACE_ROOT>\CHATSY STUDIO-OWNER-TRIAL` | `chatsy-data` completo (incluye Vault, `remembered-key.bin`, configuración y archivos asociados; TASTE si existe) + `test project` + `chatsy-portable.json` | 552 | 77,852,623 |
| ITEM-049 | `<WORKSPACE_ROOT>\CHATSY STUDIO-FINAL-OWNER-TRIAL` | `chatsy-data` completo (incluye Vault, TASTE ENGINE, configuración y archivos asociados) + `chatsy-portable.json` | 317 | 13,845,628 |
| **Total datos** | — | — | **1,183** | **105,404,817** |

Los archivos binarios de la aplicación (`.exe`, DLL, recursos, documentación empaquetada) no se copiaron porque son regenerables desde la release pública; los datos de perfil y `test project` sí se preservaron íntegramente. Se conservaron las rutas relativas originales dentro de cada trial y los tres `chatsy-portable.json` de marcador portable.

## 4. Integridad verificada

- Se generó el manifiesto local `<PROTECTED_PERSONAL_BACKUP>\SHA256SUMS.txt` con **1,184 entradas** (los 1,183 archivos de datos + `PRESERVATION_PROVENANCE.md`), verificado **1,184/1,184** con 0 fallos.
- Cada archivo copiado se comparó por SHA-256 contra su original: **1,183/1,183 coincidencias, 0 discrepancias**; conteos y bytes coinciden.
- La carpeta protegida completa tiene **1,185 archivos / 105,595,766 bytes / 0 reparse points** (incluye el manifiesto local).
- SHA-256 del manifiesto local verificado y conservado únicamente en el almacenamiento local protegido (no publicado).
- Los originales en `ITEM-047`, `ITEM-048`, `ITEM-049` no fueron modificados ni eliminados. Permanecen presentes para la futura CS-CLEANUP-001B.

## 5. Protecciones y prohibiciones

- **No publicar** estos respaldos, sus manifiestos ni copias en GitHub, ni siquiera en el repositorio privado `doc-haz/chatsy-studio-archive`.
- **No eliminar** `<PROTECTED_PERSONAL_BACKUP>` en CS-CLEANUP-001B; está excluida permanentemente (`PERSONAL-066`).
- **No mezclar** con el portable diario `<WORKSPACE_ROOT>\CHATSY Studio Portable` ni con otros perfiles.
- **No leer** conversaciones, no descifrar credenciales, no abrir Vault/TASTE/SQLite durante la limpieza.
- Las carpetas originales `ITEM-047`, `ITEM-048`, `ITEM-049` quedan desbloqueadas para limpieza de sus binarios/directorios originales solo después de la autorización expresa de CS-CLEANUP-001B; sus datos ya están preservados aquí.

## 6. Resultado del bloqueo

Los bloqueos **B-04, B-05 y B-06 quedan RESUELTOS**: los datos potencialmente personales de los tres trials OWNER están preservados íntegramente en ubicación local protegida, con integridad verificada, sin publicación remota y sin tocar los originales.
