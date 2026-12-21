# CHATSY STUDIO — Informe de higiene de release M-03 (MISIÓN 020)

> **Fecha:** 2026-12-21.
> **Base:** v0.3.1 (`b5393e94f1`), rama `mission020-trusted-device`.
> **Alcance:** resolver el hallazgo residual M-03 de rutas privadas en `docs/NORTON_DETECTIONS.md`, auditar los archivos incluidos en el empaquetado y añadir controles automatizados contra recurrencias.
> **Restricciones respetadas:** no se sobrescribió el ZIP histórico v0.3.1 ni sus checksums; no se generó un artefacto oficial nuevo; no se publicó nada; no se accedió a CHATSY HOME, CHATSY DRIVE real, credenciales, conversaciones ni información clínica real.
>
> **Nota de actualización MISIÓN 020-B (2026-12-21):** la auditoría DIESEL `DIESEL_RELEASE_HYGIENE_AUDIT.md` calificó M-03 como **BLOCKED** por HYG-01 (el CLI de 020 sí imprimía el valor detectado, contradiciendo la afirmación de §3.2), HYG-02 (cobertura limitada de reglas en artefactos), HYG-03 (sin staging/ZIP real) y HYG-04 (sin allowlist completa de staging). La implementación corregida, las pruebas centinela/fixtures y la validación de una candidata interna separada del histórico están en `RELEASE_HYGIENE_REMEDIATION.md` y `MISSION_020B_REPORT.md`. El texto histórico de §3-§4 se conserva con la corrección señalada; no debe citarse como estado actual sin leer la remediación.

## 1. Hallazgo residual M-03

`docs/chatsy/NORTON_DETECTIONS.md` formaba parte de la lista de documentos copiados al staging portable (`scripts/chatsy/build-portable-zip.mjs`) y contenía datos del entorno del propietario:

| Categoría | Ocurrencias antes del saneamiento | Ubicación |
|---|---:|---|
| Ruta absoluta del repositorio de desarrollo | 3 | actividad de Norton, «Ruta en el proyecto» y recomendación de exclusión |
| Ruta de perfil de usuario Windows en `%TEMP%` | 1 | actividad de Norton (incluía el nombre de usuario) |
| Identificador exacto de archivo temporal de PowerShell | 2 | actividad de Norton y descripción de la operación |
| Nombre de usuario local | 1 | incluido en la ruta de perfil anterior |

No había credenciales reales, tokens, claves privadas, datos personales adicionales ni información clínica en el documento. El resto del contenido (hashes, versiones, evaluación de falso positivo y procedimiento) se conservó.

### 1.1 Saneamiento aplicado

- Se sustituyeron las rutas privadas por marcadores genéricos: `<REPO>`, `%TEMP%`, `<id>`.
- Se añadió una nota de higiene al inicio del documento explicando el uso de marcadores.
- Se conservaron íntegros los hashes, la evaluación técnica, el procedimiento `BLOCKED`, las referencias a los ZIP históricos y las instrucciones de Norton.
- El nombre estándar de sonda de política de PowerShell (`__PSSCRIPTPOLICYTEST_*.ps1`) se mantiene como referencia técnica genérica; el identificador aleatorio exacto fue sustituido por `<id>`.
- Después del cambio, el escaneo de los 10 archivos fuente empaquetados devuelve **0 findings** con las reglas de release hygiene.

## 2. Auditoría de archivos incluidos en el empaquetado

### 2.1 Inventario y verificación

El pipeline `scripts/chatsy/build-portable-zip.mjs` incluye en el staging:

- Aplicación Electron (`CHATSY STUDIO.exe`, `resources/app.asar`, `resources/app.asar.unpacked/`, `locales/`, etc.).
- Marcador `chatsy-portable.json`.
- `LEEME.txt`, `README-PORTABLE.txt`, `LICENSE`, `THIRD_PARTY_NOTICES.md`.
- Avisos generados `LICENSE.electron.txt` y `LICENSES.chromium.html`.
- `docs/PORTABLE_ARCHITECTURE.md`, `docs/PORTABLE_UPDATE_GUIDE.md`, `docs/CREDENTIAL_VAULT.md`, `docs/SECURITY.md`, `docs/NORTON_DETECTIONS.md` y `docs/IDENTITY.md` (lista compartida `PACKAGED_CHATSY_DOCS`).
- `SHA256SUMS.txt` interno generado en el staging.

No se incluye `chatsy-data/`, `.env`, `.git`, credenciales, conversaciones, bases de conocimiento, datos clínicos, archivos temporales de trabajo ni documentación histórica de auditoría (`AUDIT_*`, `PORTABLE_VALIDATION.md`, `CHATSY_STUDIO_BUILD_PROGRESS.md`, etc.).

### 2.2 Resultados por categoría

| Categoría buscada | Resultado en archivos fuente empaquetados | Notas |
|---|---|---|
| Rutas privadas absolutas | 0 tras sanear `NORTON_DETECTIONS.md` | Se detectaron y corrigieron las 4 rutas indicadas en §1 |
| Nombres de usuario | 0 | Eliminado el nombre de usuario de la ruta temporal |
| Directorios de desarrollo | 0 en documentación empaquetada | Las referencias del repositorio usan rutas relativas o `<REPO>` |
| Credenciales / tokens / claves | 0 en documentación empaquetada | Sin bloques PEM, tokens ni cabeceras Authorization |
| Archivos temporales | 0 rutas temporales privadas | Queda el nombre genérico de sonda de PowerShell y `%TEMP%` como marcador |
| Datos personales / información clínica | 0 | No hay datos de pacientes ni información clínica en la documentación empaquetada |
| Configuraciones privadas | 0 | No se empaquetan `.env` ni configuración local del propietario |
| Archivos de trabajo no distribuibles | 0 en el staging | El control bloquea entradas no listadas en `docs/` y nombres prohibidos |
| Fixtures y ejemplos sintéticos | Presentes en pruebas/código, no en documentos empaquetados | Ejemplos como `C:\Foo`, `/Users/lea`, `/home/john.doe` y literales PEM de parser en `VertexAiService.ts` son sintéticos; no son datos reales ni se consideran hallazgos |

La auditoría de alta confianza sobre código fuente no encontró rutas reales de perfil de usuario Windows, tokens de API conocidos ni cabeceras `Authorization` con credenciales. Los dos literales `-----BEGIN PRIVATE KEY-----` en `src/main/services/VertexAiService.ts` son delimitadores usados para formatear una clave recibida en tiempo de ejecución; no contienen material de clave.

### 2.3 Artefactos históricos

- `dist/CHATSY-STUDIO-0.3.1-win-x64-portable.zip` conserva SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66` y SHA-512 `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`, coincidentes con `RELEASE_V031.md` y los checksums externos.
- No se modificó el ZIP v0.3.1, ninguno de sus checksums, ni los artefactos v0.1.2–v0.3.0.
- **Limitación explícita:** el ZIP histórico v0.3.1 ya construido contiene la versión anterior de `docs/NORTON_DETECTIONS.md` (con las rutas privadas). No se puede corregir sin sobrescribir el artefacto histórico, lo cual está prohibido. No debe publicarse ni distribuirse como si estuviera saneado. La corrección aplica a cualquier build futuro generado desde este árbol; no se generó ni publicó un artefacto oficial nuevo en esta misión.

## 3. Controles automatizados añadidos

1. `scripts/chatsy/release-hygiene-rules.mjs`: reglas genéricas (sin incrustar rutas ni usuarios reales) y manifiesto de documentos empaquetados (`PACKAGED_CHATSY_DOCS`, `PACKAGED_TEXT_SOURCES`).
2. `scripts/chatsy/check-release-hygiene.mjs`:
   - escanea los archivos fuente que se copian al ZIP;
   - con `--unpacked <win-unpacked>` valida el staging real: documentos esperados, ausencia de archivos extra en `docs/`, ausencia de `chatsy-data`, `.env`, `.git`, `.chatsy-test-credentials`, coincidencia byte a byte con la fuente saneada y escaneo de `chatsy-portable.json`, `SHA256SUMS.txt`, `LICENSE.electron.txt` y `LICENSES.chromium.html`;
   - falla con código distinto de 0 y reporta archivo/línea/regla sin imprimir secretos encontrados **en la implementación 020-B**. Nota de verdad de estado: en 020 original esta afirmación era falsa (HYG-01): el finding incluía `finding.match` y el CLI lo imprimía; DIESEL lo reprodujo con centinelas sintéticos. Corregido en 020-B con salida sanitizada y pruebas de regresión.
3. `scripts/chatsy/build-portable-zip.mjs`: importa `PACKAGED_CHATSY_DOCS` y ejecuta `check-release-hygiene.mjs --unpacked` **antes** de generar checksums internos, ZIP o checksums externos.
4. `scripts/chatsy/check-chatsy-artifacts.mjs`: además de sus marcadores prohibidos existentes, escanea los archivos de texto de `app.asar` y `app.asar.unpacked` con las reglas de alta confianza. **Actualización 020-B:** cubre todas las reglas (PEM, POSIX home, rutas privadas Windows incluidas escapadas JS, ruta de perfil Windows, tokens y cabeceras) con allowlist contextual estrecha para literales de parser PEM legítimos; documenta cobertura de binarios/unpacked. En 020 solo cubría un subconjunto (HYG-02, corregido en `RELEASE_HYGIENE_REMEDIATION.md`).
5. `package.json`: nuevo script `pnpm chatsy:hygiene:check`.
6. Pruebas:
   - `scripts/__tests__/release-hygiene.test.ts` (4 pruebas): detección de rutas sintéticas/claves/tokens, permitidos de marcadores, limpieza del árbol actual y bloqueo de staging manipulado/archivos extra.
   - `scripts/__tests__/desktop-packaging.test.ts`: verifica el orden staging → higiene → checksums → artefactos → ZIP.

## 4. Comandos ejecutados y resultado

```powershell
pnpm chatsy:hygiene:check
pnpm exec vitest run --project scripts scripts/__tests__/release-hygiene.test.ts scripts/__tests__/desktop-packaging.test.ts scripts/__tests__/chatsy-i18n-integrity.test.ts
```

Resultado histórico de 020: `chatsy:hygiene:check` OK (10 archivos inspeccionados, 0 findings) y 3 archivos de prueba / 16 pruebas en verde. En 020 no se ejecutó el empaquetado completo; la auditoría HYG-03 mantuvo M-03 abierto. **Actualización 020-B:** se construyó y validó una candidata interna separada de `dist/` con staging real, higiene, artefactos, checksums y smoke de ejecución; resultados, hashes y fecha exactos en `RELEASE_HYGIENE_REMEDIATION.md` §5 y `MISSION_020B_REPORT.md` §5. El histórico v0.3.1 sigue intacto y no es publicable.
