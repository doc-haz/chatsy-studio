# MISIÓN 020-A — DIESEL — Auditoría independiente de higiene de release (M-03)

> **Responsable:** DIESEL. **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Candidata:** `mission020-trusted-device` @ `7a04490c9b86c5fec5a97d682cb6784135e4023c`; implementación `a81a9986612743dcad02476a258cd7d6bc12485e`. **Base:** `b5393e94f113d7643b8a83b161b0a46783b868a8`.
> **Dictamen de higiene de release: BLOCKED. M-03 ABIERTO.** No se generó ni publicó ningún ZIP/artefacto candidato nuevo. El ZIP histórico v0.3.1 no es publicable en su estado actual. Se identificaron defectos HIGH y MEDIUM en el control nuevo, además de huecos de cobertura; el control nunca se ejecutó sobre un staging real en esta misión.

## 1. Alcance y estado de evidencia

Se revisaron los scripts nuevos y modificados de MISIÓN 020: `release-hygiene-rules.mjs`, `check-release-hygiene.mjs`, `check-chatsy-artifacts.mjs`, `build-portable-zip.mjs`, `desktop-packaging.test.ts`, `release-hygiene.test.ts`, `NORTON_DETECTIONS.md` y `RELEASE_HYGIENE_REPORT.md`. Se ejecutaron las pruebas de scripts dirigidas y `pnpm chatsy:hygiene:check` en el worktree de auditoría. Se hicieron fixtures sintéticos de staging y de `app.asar`; **no** se ejecutó `build-portable-zip.mjs`, no se construyó un ZIP y no se tocó `C:\Azuara\Chatsy Studio\dist`.

`RELEASE_HYGIENE_REPORT.md` declara pendiente la validación de un staging real (líneas 80-87) y atribuye al ZIP histórico v0.3.1 la copia anterior de `NORTON_DETECTIONS.md` (líneas 60-64). La auditoría confirma esos dos puntos con lectura del artefacto histórico y con fixtures, no con una build nueva.

## 2. Controles y orden del pipeline

El orden implementado en `scripts/chatsy/build-portable-zip.mjs` es:

1. `stagePortableFiles()` (línea 171) copia la documentación en lista blanca desde `PACKAGED_CHATSY_DOCS` y escribe `chatsy-portable.json`.
2. `check-release-hygiene.mjs --unpacked <win-unpacked>` (línea 174): escanea fuentes y staging, ausencia de nombres prohibidos, docs en lista blanca, coincidencia byte a byte con las fuentes y algunos archivos extra.
3. `writeInternalChecksums()` (línea 175).
4. `check-chatsy-artifacts.mjs --unpacked <win-unpacked>` (líneas 180-184): tokens prohibidos, app.asar, app.asar.unpacked, payload portable, checksums internos y el ejecutable.
5. Solo si ambos controles pasan: se eliminan salidas de la versión actual y se crea el ZIP; después se escriben los checksums externos (`cleanupCurrentVersionOutputs`, `createZip`, `writeExternalChecksums`, líneas 186-193).
6. Si la creación del ZIP falla, se limpian solo las salidas de la versión actual; no se toca el ZIP histórico (mismo bloque 186-194).

La prueba `scripts/__tests__/desktop-packaging.test.ts:41-53` comprueba las posiciones de las cadenas en el script, no ejecuta el pipeline. No se encontró una contradicción de orden en el código, pero **el orden en una build real sigue sin validar** (HYG-03).

## 3. Hallazgos de higiene

### HYG-01 — HIGH — El control imprime el valor sensible que detecta, aunque el informe afirme lo contrario

| Campo | Evidencia y análisis |
|---|---|
| **Severidad** | HIGH. |
| **Evidencia** | `scripts/chatsy/check-release-hygiene.mjs:29-35`: `scanText()` construye el finding con `${JSON.stringify(finding.match)}`; el `main()` de las líneas 115-123 imprime cada finding en `stderr`. `docs/chatsy/RELEASE_HYGIENE_REPORT.md:72` afirma que reporta «archivo/línea/regla sin imprimir secretos encontrados». El defecto también aplica a rutas de usuario, cabeceras `Authorization`, tokens y rutas privadas, no solo a contraseñas. |
| **Impacto** | Cuando el control detecta una ruta, un token o una cabecera real en un documento o staging, el valor completo se copia en la salida de error (consola, log de build o artefacto de CI). Eso amplía la exposición que el control pretende evitar. Es una contradicción directa de la afirmación de seguridad del propio informe y del requisito H-09/H-12 de no filtrar secretos en diagnósticos. |
| **Reproducción** | Se construyó un staging temporal con los 10 archivos fuente empaquetados y `chatsy-portable.json`; `node scripts/chatsy/check-release-hygiene.mjs --unpacked <stage>` devolvió 0 (21 archivos inspeccionados). Se añadieron a la copia de `docs/NORTON_DETECTIONS.md` una ruta sintética `C:\\Users\\AUDITUSER_SYNTHETIC\\private-file.txt` y un token sintético `sk-AuditSyntheticTokenValue0123456789`: el código devolvió 1, detectó `windows-user-profile-path` y `known-api-token`, y la salida de error contenía literalmente ambos valores sintéticos. No se usó ningún valor real. |
| **Remediación recomendada** | No incluir `finding.match` en el texto de findings. Reportar archivo, línea, regla y, si hace falta diagnóstico, solo una longitud o un hash no reversible. Añadir una prueba que capture stdout/stderr del CLI con una entrada sintética y assert que el valor centinela no aparece; revisar también las pruebas auxiliares que imprimen `finding.match`. Actualizar el informe de higiene para que describa el comportamiento real. |
| **Criterio de cierre** | `check-release-hygiene.mjs` falla con código distinto de 0 en un fixture con token/ruta sintética y su salida **no contiene** el token ni la ruta completos; las pruebas de la regla siguen detectando el rule id, línea y archivo; documentación y logs revisados. |

### HYG-02 — MEDIUM — El escaneo de artefactos excluye bloques PEM y rutas POSIX/absolutas fuera de Windows

| Campo | Evidencia y análisis |
|---|---|
| **Severidad** | MEDIUM. |
| **Evidencia** | `scripts/chatsy/check-chatsy-artifacts.mjs:102-106` llama a `scanTextForReleaseHygiene(...).filter(...)` y solo acepta `windows-user-profile-path`, `known-api-token` y `authorization-header`. Excluye deliberadamente `private-key-block`, `posix-user-home-path`, `windows-private-absolute-path` y no reescanea `authorization-header` con otros formatos. Además, `checkAsar()` solo mira extensiones de texto en `out/` y `resources/` (183-195); `checkUnpackedResources()` solo archivos de texto ≤ 8 MiB (201-214); `scanBinaries()` solo escanea `CHATSY STUDIO.exe` (307-313). El control nuevo no es un DLP general. |
| **Impacto** | Un bloque PEM con clave privada o una ruta `/home/usuario/...` dentro de JavaScript empaquetado en `app.asar` no produce finding de higiene con estas reglas, aunque `check-release-hygiene` sí las detectaría en documentos. Los literales de parser de `VertexAiService.ts` explican la exclusión para evitar falsos positivos, pero la exclusión total de `private-key-block` deja sin cobertura ese indicador de alta confianza. Tampoco hay cobertura sistemática de binarios distintos de `.exe`, ni de todos los archivos de `app.asar.unpacked` si superan 8 MiB o no tienen extensión listada. |
| **Reproducción** | Se creó un `app.asar` temporal con `package.json` mínimo, `LICENSE`, y `out/main/leak.js` con un literal `-----BEGIN PRIVATE KEY-----`, una ruta `/home/audit_alice/private.txt`, una ruta Windows de perfil y un token sintético. `check-chatsy-artifacts` marcó los tokens/ruta Windows que su filtro admite, pero no emitió finding de higiene para `private-key-block` ni `posix-user-home-path`. En otra variante con barra invertida simple en plantilla JS se marcó `windows-user-profile-path` (confirma que el filtro sí funciona para esa regla). |
| **Remediación recomendada** | Cubrir todas las reglas de alta confianza en los archivos empaquetados o justificar por escrito cada exclusión con un detector contextual (por ejemplo, permitir los dos literales de parser de `VertexAiService.ts` por archivo/línea y seguir bloqueando bloques PEM reales). Añadir reglas para rutas POSIX y Windows con escapes de JS; documentar el límite de tamaño/extensiones y el conjunto de binarios revisados. Las pruebas deben cubrir falsos positivos del código actual y un fixture positivo por regla. |
| **Criterio de cierre** | Fixture sintético de `app.asar` con cabecera PEM, ruta POSIX y token falla por las tres reglas; los literales legítimos del parser no generan falsos positivos o están en una allowlist estrecha revisada; el alcance de binarios y unpacked está documentado y probado. |

### HYG-03 — MEDIUM (gate de liberación) — M-03 no está validado sobre una candidata real y el ZIP histórico no es publicable

| Campo | Evidencia y análisis |
|---|---|
| **Severidad** | MEDIUM (bloqueo de cierre de M-03 / publicación). |
| **Evidencia** | `RELEASE_HYGIENE_REPORT.md:80-87` dice que no se ejecutó el empaquetado completo para no sobrescribir el ZIP histórico y que la validación de staging real debe repetirse en la próxima compilación candidata. En la auditoría no existe `dist/CHATSY-STUDIO-0.3.1-win-x64-portable.zip` en el worktree de M020; en el árbol principal el histórico existe y hash coincide con el declarado, pero su entrada `docs/NORTON_DETECTIONS.md` no contiene `<REPO>` y contiene un patrón de perfil de usuario (`[A-Za-z]:\\Users\\`), tal como el propio informe advierte. No se generó ningún ZIP nuevo ni se ejecutó `build-portable-zip.mjs`. |
| **Impacto** | Los controles nuevos solo se validaron contra fixtures/estados sintéticos y con `chatsy:hygiene:check` sobre 10 fuentes. No hay evidencia de que el staging real de electron-builder, el `app.asar` real, los checksums internos y el ZIP final pasen el pipeline. El único ZIP existente conserva rutas privadas y no debe publicarse ni presentarse como saneado. Declarar M-03 cerrado ahora sería un PASS sin evidencia (H-12). |
| **Reproducción** | (1) `Test-Path` del ZIP en `mission020-trusted-device` y en el worktree de auditoría: ausente. (2) En el árbol principal: `Get-FileHash` SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`, SHA-512 `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`, coincidentes con `SHA256SUMS-0.3.1.txt` y `SHA512SUMS-0.3.1.txt`; al abrir la entrada `docs/NORTON_DETECTIONS.md` sin extraerla se observó ausencia de `<REPO>` y presencia del patrón de perfil de usuario. (3) Este archivo histórico no se modificó. |
| **Remediación recomendada** | Tras 020-B, construir una candidata nueva en un árbol/artefacto controlado sin sobrescribir la versión histórica; ejecutar `build-portable-zip.mjs` completo en un staging no histórico o en el flujo que acuerde el owner; verificar salida, hashes externos, staging y ZIP; inspeccionar el ZIP con el mismo control; registrar la salida real con fecha, versión y hashes en un reporte nuevo. Mantener el ZIP v0.3.1 fuera de distribución hasta que exista una nueva build validada. |
| **Criterio de cierre** | Build candidata real generada y conservada con hashes; `check-release-hygiene --unpacked`, `check-chatsy-artifacts --unpacked`, `SHA256SUMS` y prueba de instalación/ejecución desde el ZIP en verde; el ZIP histórico sigue intacto y marcado no distribuible; el informe final ya no contiene la palabra «pendiente» para el staging real. |

### HYG-04 — MEDIUM — El staging no tiene una allowlist completa; archivos extra en la raíz pueden incluirse y sumarse a los checksums

| Campo | Evidencia y análisis |
|---|---|
| **Severidad** | MEDIUM. |
| **Evidencia** | `check-release-hygiene.mjs:37-47` escanea solo `PACKAGED_TEXT_SOURCES`; `scanUnpacked()` (49-105) solo bloquea `FORBIDDEN_PAYLOAD_NAMES` en la raíz y `resources/`, valida nombres en `docs/` y revisa un conjunto fijo de extras (`chatsy-portable.json`, `SHA256SUMS.txt`, licencias). No hay allowlist de todos los archivos de la raíz/staging. `check-chatsy-artifacts.mjs:246-304` exige que todo archivo real esté listado en `SHA256SUMS.txt` y que los hashes coincidan, pero no rechaza un archivo extra que no esté en `REQUIRED_PORTABLE_FILES` ni en una lista prohibida; `writeInternalChecksums()` por diseño incluye todo archivo del staging. |
| **Impacto** | Un archivo de trabajo con nombre no prohibido (por ejemplo, `private-working-notes.txt`) colocado en la raíz antes de los checksums no produce finding del escáner de higiene, se suma a `SHA256SUMS.txt` y se incluye en el ZIP. Dentro de `docs/` el control sí rechaza nombres no listados; fuera de `docs/` la protección es por denylist parcial, no por allowlist. |
| **Reproducción** | Fixture temporal: staging con los 10 archivos empaquetados y `chatsy-portable.json`; se añadió `private-working-notes.txt` con contenido sintético no secreto. `checkReleaseHygiene({ projectRoot, unpackedDir })` devolvió `findings: []` y 21 archivos escaneados. La revisión de `check-chatsy-artifacts.mjs` confirma que no existe una lista de permitidos fuera de los archivos requeridos. |
| **Remediación recomendada** | Definir y validar una allowlist explícita o un conjunto de patrones esperados para cada nivel del staging (raíz, `resources/`, `locales/`, etc.) con base en el layout de electron-builder; rechazar cualquier archivo no clasificado antes de checksums y ZIP. Si se aceptan archivos generados por el builder, documentar el patrón y el alcance. Añadir prueba con archivo raíz extra que falle. |
| **Criterio de cierre** | Un staging con un archivo raíz no listado falla con un finding claro; el staging real de la build candidata no contiene archivos fuera de la allowlist revisada; las pruebas existentes de docs no listados y de checksums siguen en verde. |

## 4. Cobertura, falsos positivos y falsos negativos

- **Resultado actual:** `pnpm chatsy:hygiene:check` terminó 0 con «10 file(s) inspected; no private paths, usernames or secrets found». El staging sintético bueno terminó 0 con 21 archivos. Las pruebas de `release-hygiene.test.ts` y `desktop-packaging.test.ts` pasan (parte de los 16 tests de scripts). No se observó un falso positivo en los documentos actuales ni en los ejemplos permitidos (`<REPO>`, `%TEMP%`, rutas del sistema, `C:\Users\<usuario>`).
- **La regla es una lista de patrones, no un DLP universal:** al invocar directamente `scanTextForReleaseHygiene` con `API_KEY=not-a-known-prefix-secret-value-1234567890` no devolvió findings; con `Authorization: Bearer abcdefghijk` (token de 11 caracteres) tampoco. Detecta formatos conocidos (`sk-...`, `ghp_...`, etc.), no cualquier secreto. Esto debe seguir documentado para no presentar «0 findings» como prueba de ausencia de secretos.
- **Filtro de alta confianza en artefactos:** además de HYG-02, la regla de ruta de perfil Windows no detecta un literal JS con barras invertidas escapadas (`C:\\Users\\...` en el texto del archivo) aunque sí una plantilla con barra invertida simple; es otro límite del escaneo textual. La comprobación de binarios se limita a `CHATSY STUDIO.exe`; no hay un inventario de todos los binarios/recursos empaquetados.
- **No hay evidencia real:** los fixtures no reemplazan la ejecución sobre `app.asar`, instalador/portable unpacked y ZIP reales; por eso HYG-03 permanece abierto y M-03 no se cierra.

## 5. Artefactos históricos y estado M-03

| Elemento | Estado verificado por DIESEL |
|---|---|
| `dist/CHATSY-STUDIO-0.3.1-win-x64-portable.zip` en el árbol principal | Existe; SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`, SHA-512 `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`; coinciden con los checksums externos y con el reporte. No se modificó. |
| `docs/NORTON_DETECTIONS.md` dentro del ZIP histórico | Contiene la versión anterior sin `<REPO>` y con patrón de perfil de usuario. **No publicable como saneado**. |
| ZIP histórico en worktrees M020/M020-A | Ausente; no se generó un ZIP nuevo en esta misión. |
| M-03 | **ABIERTO.** Controles nuevos existen y pasan pruebas sintéticas, pero HYG-01, HYG-02, HYG-04 y la falta de staging real (HYG-03) impiden cerrar. |

## 6. Dictamen de higiene

**BLOCKED para cierre de M-03 y para distribución pública.** El sello hash de los artefactos históricos se mantiene; el ZIP v0.3.1 no debe publicarse. Antes de cerrar M-03 se requiere corregir HYG-01/02/04, generar un artefacto candidato real (ZIP/staging) sin tocar el histórico, ejecutar el pipeline completo y documentar el resultado y hashes (HYG-03). No se activó ni se modificó Native Updater, no se tocaron workflows, claves, firma ni release, y no se hizo push.
