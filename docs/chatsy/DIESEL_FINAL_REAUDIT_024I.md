# MISIÓN 024-I — DIESEL — Reauditoría final e integración

> **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Worktree de auditoría:** `C:\Azuara\Chatsy Studio-mission024i`, rama `mission024i-diesel-final-integration`.
> **Candidatas auditadas:** Trusted Device `24b44a914ae21243d3232967da106859530271b2` (congelada, GO previo); LOCAL AI `6ddcb29df37c93210f42228007b724c9a7d52964` (código `be54d96d80`); TASTE `7dbd67d85bf2f1a3a3dab3bef437257dd6600a7d`; Native Updater `0daf2d1b628b892921fa82489db11953d6cfc587`.
> **Dictamen: 020-B GO; LOCAL AI NO GO; TASTE NO GO; Native Updater NO GO; integración NO GO.** Se preservan `A-02 = ABIERTO`, `G7 = NO SATISFECHO / BLOCKED`, `CHATSY_APP_UPDATES_ENABLED = false`, claves productivas vacías, banderas de TASTE/LOCAL AI deshabilitadas, P2 clínico y sync cloud deshabilitados. Sin push, ZIP, publicación ni activación.

## 1. Dictamen y estado de los cuatro hallazgos

| Componente / hallazgo | Dictamen | Estado en esta reauditoría |
|---|---|---|
| **020-B Trusted Device** | **GO** | Congelado en `24b44a914a`. Su suite pasó dentro del smoke combinado; no se encontró evidencia de regresión que justifique reabrirlo. |
| **LOCAL AI — G22-01** | **NO GO — HIGH abierto** | La redacción del GET y las autorizaciones main de un solo uso funcionan en las rutas probadas, pero **quedan dos rutas de exposición de secretos al renderer**: `code_cli.write_config` + `code_cli.read_config` y la sincronización de claves de web search hacia `chat.web_search.provider_overrides`. |
| **TASTE — G23-01** | **NO GO — HIGH abierto (downgrade)** | scrypt, sal, parámetros versionados, AAD por sobre y límites están implementados; la portabilidad y revocaciones pasan pruebas. Sin embargo el importador acepta explícitamente perfiles nuevos **16 veces más baratos** que el perfil de exportación (N=16384,r=1,p=1 frente a N=32768,r=8,p=1), por lo que no se rechaza todo downgrade. |
| **TASTE — G23-02** | **CERRADO** | Las ocho banderas están en la fuente canónica `target-key-definitions.json`, con default `false`; la regeneración en copia temporal solo cambió los timestamps de cabecera. La prueba con `PreferenceService` real pasa. |
| **Native Updater — G24-01** | **NO GO — HIGH abierto** | El enrolamiento está llamado desde preboot/servicio cuando la bandera está activa, y la verificación/rechazo de ataques funciona en laboratorio. Pero el pipeline oficial de empaquetado **no llama a los productores del bootstrap**: ni `build-portable-zip.mjs` (`main`) ni el workflow escriben `updater-bootstrap/`. El directorio que la app necesita no se entrega. |
| **Integración** | **NO GO** | 022+023+024-D fusionan tras resolver un conflicto solo generado; al añadir 020-B hay conflicto documental y de `build-portable-zip.mjs` (en la copia temporal se conservó el superset 024-H3). Typecheck node/web y smoke combinado pasan; persiste un fallo del test existente de empaquetado. Los bloqueos de componente impiden liberar. |

## 2. Bloqueos accionables

### G22-01 — HIGH — Persiste exposición de credenciales almacenadas al renderer

Las siguientes dos rutas no requieren conocer la clave: basta leer el ID del proveedor/llave que el renderer ya recibe. Las dos se reprodujeron/verificaron con datos sintéticos.

1. **CLI: escribir el placeholder y leer el archivo inyectado.** `src/main/ipc/handlers/codeCli.ts:18-35` sustituye `CLI_CONFIG_REDACTED_API_KEY` por una clave guardada cuando `apiKeyRef` apunta a cualquier proveedor/llave habilitada; no limita a qué proveedor ni exige que la config corresponda a un modelo autorizado. `code_cli.read_config` (líneas 14-16) devuelve el contenido del archivo sin redactar. El renderer puede llamar `code_cli.write_config` con un target válido y contenido placeholder, y después `code_cli.read_config` para recibir el secreto completo. La prueba oficial `handlers/__tests__/codeCli.test.ts:64-86` ya confirma que el handler escribe el secreto real en `files`. **Sonda independiente (temporal, retirada):** con `providerService.getApiKeys` simulado como fuente del secreto y un `CodeCliService` de prueba que conserva lo escrito y lo devuelve al leer, `write_config → read_config` devolvió `SYNTHETIC-AUDIT-024I-CLI-STORED-KEY` (1/1). La ruta real de CLI lee exactamente el mismo archivo que escribió. Esto también permite dirigir el CLI a un `baseUrl` atacante mediante el contenido libre de la configuración.
2. **Web search: claves completas escritas en preferencias del renderer.** `src/main/ipc/handlers/webSearch.ts:38-48` lee las llaves habilitadas del proveedor con `getApiKeys` y las guarda en `chat.web_search.provider_overrides[providerId].apiKeys` (p. ej. `deepseek`). La prueba oficial `handlers/__tests__/webSearch.test.ts:26-42` verifica que se persiste `deepseek: { apiKeys: ['sk-model-key'] }`. Esa preferencia es devuelta por `PreferenceService.get`, `getMultipleRaw`, `getAll` y el evento `Preference_Changed` (`src/main/data/PreferenceService.ts:282-307,905`), y el hook `src/renderer/hooks/useWebSearch.ts:70-93` ya lee esos `apiKeys` para la UI. Una vez invocado el nuevo IPC, la credencial está en el renderer.

**Impacto.** Incumple la ausencia de exposición al renderer y reabre G22-01 sin requerir replay de la autorización de origen: se usa una ruta alternativa que no pasa por el binding.

**Remediación mínima.** Para CLI: no aceptar `apiKeyRef` arbitrario con contenido libre; idealmente main construye la configuración y solo escribe un archivo que el renderer no puede releer con secretos, o `read_config` redacta los valores completos de todas las llaves conocidas antes de responder. Para web search: mantener en preferencia solo referencias (`providerId`/`keyId`), resolver la llave en main al ejecutar la búsqueda, y no devolver/persistir el valor en un campo que recibe el renderer. Añadir regresiones de estas dos rutas.

Rutas que sí quedaron cerradas en lo observado: el GET Data API devuelve máscaras; `replaceApiKeys`/`updateApiKey` ya no renuevan binding al reenviar el mismo valor; las autorizaciones main son de un solo uso, TTL 5 min, ligadas a proveedor/llave/huella del secreto/origen; el health check con `apiKeyId` resuelve la llave en main y el binding de `providerAuth` sigue exigiendo origen antes de usarla (no se encontró salida del secreto al renderer en esa ruta). E22-02/E22-03 no muestran regresión en 251 pruebas dirigidas.

### G23-01 — HIGH — El importador acepta perfiles scrypt más débiles que el perfil de exportación

**Evidencia.** `src/main/features/taste/crypto/tasteCrypto.ts:10-14,83-111` fija la exportación en `N=32768, r=8, p=1`, pero `validateTransferKdf` acepta cualquier `N` potencia de dos entre `16384` y `131072`, `r` entre `1` y `16` y `p` entre `1` y `4`. Un sobre construido con `N=16384, r=1, p=1` pasa la validación y se importa. En este host, el perfil de exportación tardó ~65 ms y el perfil aceptado ~4 ms en `scryptSync` (16× más barato), usando la misma contraseña y sal sintéticos.

**Sonda independiente (temporal, retirada).** A partir de un sobre auténtico exportado con contraseña sintética se extrajo la TSK, se volvió a envolver con el mismo password/TSK usando `N=16384,r=1,p=1` y AAD válido, y un `TasteStore` nuevo con otra DEK lo importó: **1/1 aceptado**. La prueba oficial `tasteStore.test.ts:218-230` solo rechaza `n=1024,r=1` (y con `salt` de 4 bytes), no un perfil permitido situado muy por debajo del actual. El AEAD/AAD sí impide modificar los parámetros de un sobre existente sin la contraseña; el hueco es de **política de aceptación de sobres nuevos** y de downgrade de perfiles.

**Remediación mínima.** Fijar el mínimo de importación al perfil actual (o a una política monotónica de versión, p. ej. rechazar N<32768, r<8, p<1) y conservar solo versiones explícitamente aprobadas; actualizar la prueba de downgrade con un perfil válido pero inferior al vigente. Lo demás verificado: scrypt con sal aleatoria de 16 bytes, parámetros versionados, AAD ligado a spaceId/epoch/objectId/parámetros, `maxmem` 64 MiB y límites de tamaño; portabilidad entre Vaults/DEKs independientes y preservación de revocaciones/espacio pasan las 45 pruebas TASTE.

### G23-02 — CERRADO — Banderas canónicas y defaults persistentes

`scripts/data-classify/data/target-key-definitions.json` contiene las ocho claves `taste.*.enabled` con `defaultValue: false`; `preferenceSchemas.ts` se regeneró desde esa fuente. En copia temporal `node scripts/data-classify/scripts/generate-all.js` produjo solo el cambio de timestamp de cabecera en `preferenceSchemas.ts` y `bootConfigSchemas.ts`: las ocho interfaces y los ocho defaults permanecieron. La prueba `tasteRuntime.registration.test.ts` usa el `PreferenceService` real y pasa. No hay intervención pendiente por G23-02.

### G24-01 — HIGH — El bootstrap autenticado no se produce en el pipeline oficial

**Evidencia.** `enrollFromLocalBootstrap` ya se invoca en `updaterGate.ts` y `PortableUpdateService.ts` (condicionado a `CHATSY_APP_UPDATES_ENABLED` y a que exista `<root>/updater-bootstrap/`), y el enrolamiento verifica root 2-de-3, ancla firmada, manifiesto, inventario y ejecutable; **pero el pipeline que realmente construye la distribución no crea ese directorio**:

- El `main()` de `scripts/chatsy/build-portable-zip.mjs` (`:332-440`) sigue siendo el flujo que ejecuta el ZIP: llama a `stagePortableFiles(unpackedDir)`, higiene y `createZip(unpackedDir, zipPath)`, pero **no llama** a `packagePortableDistribution()` ni a `materializeUpdaterBootstrapBundle()`. Esas funciones solo se importan desde pruebas (`anchorLifecycle024f`, `bootstrapEnrollment024h3`, fixtures). El grep del repositorio no encontró otro llamador de producción.
- `.github/workflows/chatsy-release.yml:549-561` sí ejecuta `produce-release-anchor.mjs`, pero no crea ni publica `updater-bootstrap/`; no hay ninguna mención de ese directorio en el workflow.
- La prueba de wiring `bootstrapEnrollment024h3.test.ts:243-255` solo comprueba que los strings `enrollFromLocalBootstrap`/`hasLocalBootstrapBundle` aparezcan en los fuente; construye la distribución llamando directamente a `packagePortableDistribution()` y copia a mano el bootstrap producido por `materializeUpdaterBootstrapBundle()` a `<root>/updater-bootstrap`. No prueba el pipeline real.

**Impacto.** Aunque la app tenga el hook de enrolamiento, en una instalación obtenida del empaquetado oficial `hasLocalBootstrapBundle()` es falso y no existe el bootstrap que exige `enrollFromLocalBootstrap()`; el updater queda inoperante. G24-01 **no puede cerrarse** todavía.

**Remediación mínima.** Hacer que el flujo oficial (`main()` y/o el workflow) use realmente `packagePortableDistribution`/`materializeUpdaterBootstrapBundle` para producir y entregar `updater-bootstrap/` junto al árbol extraído o mediante un artefacto verificable, y que la app distribuida pueda obtenerlo. Después, prueba E2E con el binario GUI Electron empaquetado real; hoy las pruebas usan `process.execPath` de Node como sustituto del ejecutable.

### G24-02 — MEDIUM — Falla un test existente de empaquetado

**Evidencia.** En la candidata 024-D y en el árbol integrado, `scripts/__tests__/desktop-packaging.test.ts` falla (`validates portable staging before writing the ZIP and streams external checksums`). El test busca literalmente `stagePortableFiles()`, `const checksummedFiles = writeInternalChecksums()` y `await createZip()`; el script actual llama `stagePortableFiles(unpackedDir)`, `writeInternalChecksums(unpackedDir)` y `createZip(unpackedDir, zipPath)`. La ejecución de los cinco archivos de scripts seleccionados quedó en **1 fallo, 23 passed** en la candidata 024-D y **1 fallo, 24 passed** en el árbol integrado. El informe 024-H3 no incluyó `desktop-packaging.test.ts` en su suite. Es un bloqueo de CI/higiene de la candidata, no un bypass criptográfico.

**Corrección mínima.** Actualizar el test al contrato actual o restaurar las llamadas sin argumentos manteniendo los nuevos parámetros opcionales; volver a ejecutar la suite de scripts completa.

## 3. Integración temporal

Se creó un worktree temporal aislado desde LOCAL AI `6ddcb29df3`; sobre él se fusionaron en orden TASTE `7dbd67d85b`, Native Updater `0daf2d1b62` y Trusted Device `24b44a914a`.

- **022 + 023:** conflicto únicamente en `src/shared/data/preference/preferenceSchemas.ts` (timestamp y contador de cabecera; el contenido de banderas de 023 es el vigente). Resuelto en temporal eligiendo la versión de 023.
- **+ 024-D:** limpio.
- **+ 020-B:** conflictos en `docs/README.md`, `docs/chatsy/NORTON_DETECTIONS.md` y `scripts/chatsy/build-portable-zip.mjs`. El script de 024-H3 ya contiene el superset de la capacidad de candidata de 020-B y el bootstrap; en la copia temporal se eligió esa versión (la resolución errónea inicial que ejecutaba `main()` al importar fue corregida y no afectó el resultado final). Los conflictos documentales se resolvieron tomando la rama integrada.
- **Typechecks combinados:** `pnpm typecheck:node` **exit 0** y `pnpm typecheck:web` **exit 0** sobre la copia integrada corregida.
- **Smoke combinado:** **117 passed, 8 archivos**, incluyendo Trusted Device, LOCAL AI service, DataAPI providers, codeCli, webSearch, TASTE store/registration y bootstrap enrollment. Un primer intento del smoke falló por la resolución temporal errónea del script, no por el código candidato; se corrigió y el resultado final es PASS.
- **Scripts:** 24 passed / **1 fallido** (ver G24-02). No se ejecutó la app Electron empaquetada real, ni suites renderer completas, ni la totalidad de las 830 pruebas reportadas.

## 4. Bloqueos: integración interna vs publicación pública

**Bloqueos de integración interna (antes de construir el siguiente candidato portable):**
1. G22-01: cerrar las rutas CLI y web search/preferencia acreditadas arriba.
2. G23-01: endurecer el mínimo de KDF aceptado y cubrir el downgrade con una prueba que use parámetros válidos inferiores al perfil vigente.
3. G24-01: conectar el productor real del bootstrap al flujo de empaquetado oficial y entregarlo con la distribución.
4. G24-02: actualizar el test de empaquetado y volver a pasar la suite de scripts.
5. Integración: resolver y registrar los conflictos de `preferenceSchemas.ts` (generado) y de `build-portable-zip.mjs`/documentación; no basta un merge textual.

**Bloqueos de publicación pública / G7 (no se cierran con este código):**
- **A-02/G7:** ceremonia real offline 2-de-3 del propietario, claves productivas, mapas `PINNED_ROOT_KEYS`/`PINNED_RELEASE_KEY_ROLES`/etc. poblados y aprobación explícita de la política compilada; hoy están vacíos, `CHATSY_APP_UPDATES_ENABLED=false` y la política sigue `require-valid-authenticode`.
- **Validación real de Windows:** E2E con el binario GUI Electron empaquetado real en Windows x64 limpio (USB/SSD/exFAT/NTFS, rutas Unicode y con espacios, sin administrador), incluyendo enrolamiento, actualización A→B→C, rotación del ancla, rollback y conservación de datos. Las pruebas actuales con `process.execPath` de Node y procesos auxiliares no sustituyen este gate.
- **Distribución:** `actions/attest` con SHA fijado y validación offline, canal independiente de fingerprints/`VERIFY.txt`, y activación/validación del workflow de release. Siguen pendientes.
- La certificación de 020-B y la decisión final de publicación no se modifican por esta reauditoría; no se autoriza push, ZIP, release ni activación.

## 5. Evidencia resumida

| Comprobación | Resultado |
|---|---|
| 022 main dirigido (LOCAL AI, ProviderService, DataAPI providers, ai/codeCli/webSearch, localAiConfig, utils) | **251 passed**, 14 archivos. |
| Sonda independiente CLI `write_config → read_config` | **1 passed**; devuelve el secreto completo al renderer (temporal, retirada). |
| 023 main (TASTE + IPC; incluye registro real de banderas) | **45 passed**, 12 archivos. |
| Sonda independiente de downgrade scrypt | **1 passed**; acepta `N=16384,r=1,p=1` (temporal, retirada); scrypt default ~65 ms vs ~4 ms. |
| Regeneración de preferencias en copia temporal | Solo timestamps de cabecera; las 8 banderas y defaults persisten. |
| 024-D main updater; shared updater; scripts seleccionados | **114 passed** (14 archivos); **21 passed** (2); **23 passed / 1 failed** (5 archivos). |
| Integración temporal | typecheck node/web **exit 0**; smoke **117 passed** (8 archivos); scripts 24 passed / **1 failed**. |

Las sondas fueron temporales y se retiraron; las cuatro ramas candidatas y el worktree de auditoría quedaron sin cambios no intencionales. No se repitió la suite completa de 830 pruebas. Los bloqueos de G22-01, G23-01, G24-01 y G24-02 son suficientes para **NO GO** de 022, 023, 024-D y de la integración; 020-B permanece GO y congelado. El siguiente candidato portable no debe construirse hasta cerrar los bloqueos internos; incluso después quedan los bloqueos de publicación de G7/A-02.
