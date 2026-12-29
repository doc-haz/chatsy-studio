# CS-ARCHIVE-002 — Matriz de recuperación remota e integridad

- **Fecha:** 2026-12-29.
- **Agente:** NOVA.
- **Método:** clones espejo limpios desde GitHub en `<TEMP>/…/scratchpad/cs-archive-002` y descargas reales de los doce activos; ninguna fuente fue un worktree, paquete o compilación local.
- **Resultado global:** referencias, tags, ramas, historial, activos, manifiestos y snapshot recuperables; **1 hallazgo de código en la rama de archivo** y **1 observación de privacidad no bloqueante**.

## 1. Referencias y ascendencia

| Objeto | Valor observado | Comprobación |
|---|---|---|
| Tag público `v0.4.1-final` | Objeto tag `52b177730c49d5d6a5e891c8d97febb02ef3cb63` | `git cat-file -t` = `tag` (anotado) |
| Destino del tag | `38f0af80364a40771d69d1bf680f4060e1119bb1` | Commit exacto compilado esperado |
| `chatsy-integration` | `38f0af80364a40771d69d1bf680f4060e1119bb1` | Igual al destino del tag; desciende de `f1d05d8bdc…` |
| `fix/cs-final-004-vault-reset` | `a9ccec1f5663675f57935cbfbcbc535a878aac4e` | Hijo documental de `38f0af80…` |
| `main` | `d80bbb3bf0b59f94d3c17d726758c85e4aaacd0d` | Sin cambios |
| `release/cs-final-003-packaging` | `536e4de1876c38ce70e398c84dc2d9bd4626bd30` | Preservado como histórico |
| `archive/cs-archive-001` | `23c3f37d52caf4d97a80903076dbd41b871c7c1a` | HEAD esperado; base común `f1d05d8bdc…` |
| `archive/cs-archive-001-private` | `e4134fe1100648e45e7e25bf84f6fac9a519a373` | HEAD privado esperado |
| Tag privado `cs-archive-001-evidence` | Objeto `8480885f2799baa25fcbdf5b8b3cc1a049d4d76d` → commit `9502a05d7cdd2cd54463f2eb6591c082b6ef7beb` | Anotado; 9502a05 es ancestro de `e4134fe1…`; no movido |
| `refs/heads/archive/history/*` | 46 refs | Todos los commits legibles |
| `refs/heads/archive/recovery/*` | 21 refs | Todos los commits legibles; sufijo SHA-10 = commit en 21/21 |
| Refs públicas totales | 73 (`for-each-ref`: 72 ramas/tag + 1 tag) | 73/73 objetos legibles |
| Heads de worktrees inventariados | 38/38 | Presentes como commits en el repositorio público |

### 1.1 Hallazgo de la rama de archivo

La rama `archive/cs-archive-001` (`23c3f37d…`) deriva de `f1d05d8bdc…` (CS-FINAL-002) y agrega 151 archivos documentales/evidencia; **no desciende de `38f0af8036…` ni de `a9ccec1f56…`**. Al comparar sus contenidos contra los 30 archivos funcionales modificados por CS-FINAL-004 (`2310a52887…`):

- 29/30 conservan el blob de `f1d05d8bdc…`.
- 1/30 está ausente: `src/main/services/credentials/__tests__/credentialVaultReset.test.ts`.
- 0/30 coinciden con el commit compilado `38f0af8036…`.
- `credentialVaultService.ts` difiere del commit compilado (1,068 líneas menos de implementación de reset).
- Los documentos CS-FINAL-004/005 y la documentación portable sí coinciden con los manifiestos verificados (26/26, 17/17, 22/22).

**Consecuencia:** el código definitivo se recupera correctamente desde `v0.4.1-final` (`38f0af8036…`) y `chatsy-integration`; `archive/cs-archive-001` sirve para documentación/historial, **no como fuente única de código**. Se recomienda que EXTRA/COMMAND decidan una consolidación documental futura sin reescribir historia.

## 2. Activos públicos — descarga real

API de release: `id=502052100`, tag `v0.4.1-final`, `draft=false`, `prerelease=false`.

| Activo | Bytes | SHA-256 | Verificación |
|---|---:|---|---|
| `CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip` | 449,607,993 | `eb17b94ec5a998b4f44d82e13b8441cfc9f3f58da16bcc58bae4768dab1cbc28` | Descargado; SHA-512 `c9e76e5f…`; coincide con API y COMMAND |
| `SHA256SUMS-0.4.1.txt` | 113 | `79f570895c28657303a22663e3daef0836f947a0662e9776fd82d2a935b89764` | Descargado; contenido coincide con ZIP y nombre definitivo |
| `SHA512SUMS-0.4.1.txt` | 177 | `aa7bfb59227d59d1164daf5353efbe975e9e4fbf0c2b4bf0ea10b962a6ff0bdb` | Descargado; contenido coincide con ZIP y nombre definitivo |
| `CS-FINAL-005_BUILD_REPRODUCTION_GUIDE.md` | 7,520 | `479204c6c188576ae594cfa549dba99296ddf238e9f78ffdac8ed62a2fd050f8` | Descargado; coincide con archivo versionado en rama documental/archivo |
| `CS-FINAL-005_KNOWN_LIMITATIONS.md` | 6,877 | `db3653742d62df9aed45dc67c9e88fb4c11564c0154ea7455250dc0fd344d84a` | Descargado; coincide con archivo versionado |
| `NOTAS_DE_PUBLICACION_0.4.1_es-MX.md` | 5,756 | `353f9727a04c77b423d0f38ca79f3b7cd276841b91c110eba07f4aa68a6052f0` | Descargado; coincide con digest API |

**Integridad directa del ZIP descargado:**

- `SHA256SUMS.txt` interno: **1,403/1,403** entradas verificadas, 0 fallos; SHA-256 del manifiesto `1f538da6d909bbd92409faf601654eff6b9f2c1336e9d232db69342716374de6`.
- `CHATSY STUDIO.exe`: 251,082,752 bytes; SHA-256 `c72df953df54e761234c0629d8edcd1fa1ff5b13f18fc730ce2c37d4ca5f9eaa`.
- `chatsy-portable.json`: `format=1`, `product="CHATSY STUDIO"`, `distribution="portable-zip"`.
- Entradas prohibidas: 0; nombres de perfiles/Vault/TASTE dentro del ZIP: 0.
- Documentos empaquetados: `LEEME.txt` y `README-PORTABLE.txt` `0.4.1 FINAL` sin `0.3.1`; `CREDENTIAL_VAULT.md` con reset; `NORTON_DETECTIONS.md` sin rutas del propietario.
- Archivos de texto escaneados dentro del ZIP: 116; hits de rutas locales del propietario: 0.

## 3. Activos privados — descarga y hashes reales

Release privada `cs-archive-001-evidence` (`id=501888603`), 6 activos `uploaded`; todos los hashes SHA-256 calculados sobre bytes descargados coinciden con el digest de la API y con `evidence/CS-ARCHIVE-001A_ASSETS_SHA256.txt` / `evidence/RELEASE_ASSETS_SHA256.txt`.

| Activo privado | Bytes | SHA-256 | Verificación |
|---|---:|---|---|
| `CHATSY-STUDIO-CANDIDATE-CS-QA-001R-0.4.1-win-x64-portable.zip` | 449,479,179 | `01d11b0bf816aca98b1cecfe2df7ac1425d0f648057c769828db34621ea927e6` | Descarga real en streaming; coincide |
| `CHATSY-STUDIO-CANDIDATE-CS-TASTE-003-0.4.1-win-x64-portable.zip` | 449,569,633 | `2a22bc3a423f0145c38c52de97eea8848bfd66b18889895772a071e0b937f1c6` | Descarga real en streaming; coincide |
| `CHATSY-STUDIO-CANDIDATE-CS-FINAL-001-0.4.1-win-x64-portable.zip` | 449,580,172 | `c98b1f9e02e38683c7db4286ecf76986990d4e6fb7ba675e0f9ee55634d18ad3` | Descarga real en streaming; coincide |
| `PENDING_CS-FINAL-004_CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip` | 449,580,237 | `a183cbb2c302d682cf2115d74b4545eeda4966fc6f7703d888b8e6d5855ae4d9` | Descarga real en streaming; coincide (paquete histórico CS-FINAL-003) |
| `CS-ARCHIVE-001_PRIVATE_EVIDENCE.zip` | 32,489,846 | `5d00a798faad07f6df747e693fc3f1661c1dfe919d338daef5495409a5a044da` | Descargado, extraído y manifiesto **1,290/1,290** |
| `CS-ARCHIVE-001A_CS-FINAL-004-005_EVIDENCE.zip` | 6,362,767 | `b3e74213820909cd2154941402fb71eb1819920bb912302f5569be238e961559` | Descargado, extraído y manifiesto **730/730** |

### 3.1 Evidencia histórica

- 1,504 entradas ZIP (incluyendo directorios); 1,291 archivos: 1,290 listados + `MANIFEST_SHA256.txt`.
- Manifiesto `MANIFEST_SHA256.txt`: 168,602 bytes; SHA-256 `e23fb3d5ec55fe4fa50655da4c0ac982040e45789cc30a64ebfe62e4751ad1f1`; idéntico entre rama privada y ZIP.
- Verificación: **1,290/1,290** archivos correctos; 0 fallos.
- Snapshot `historical-owner-checkout`: 310 archivos (306 de contenido + 4 metadatos), 19,272,571 bytes totales / 19,233,828 bytes de contenido; coincide con la guía original.
- Cubre: evidencia DEV/FIX/TASTE/FINAL-002/FINAL-003/QA/TASTE-003/UPSTREAM-001, auditorías Studio, staging, `temp-mission027e` y snapshot histórico privado.

### 3.2 Evidencia CS-FINAL-004/005

- 1,066 entradas ZIP (con directorios); 731 archivos: 730 listados + `MANIFEST_SHA256.txt`.
- Manifiesto `MANIFEST_SHA256.txt`: 116,437 bytes; SHA-256 `d6438089e103a11267c4a12b566dc78fcf10bf76be3674fc8f9f90b100fc1d1b`; idéntico entre rama privada y ZIP.
- Verificación: **730/730** archivos correctos; 0 fallos.
- Contenido: `cs-final-004/` (710 archivos; 44,272,252 bytes) + `cs-final-005/` (19 archivos; 1,168,132 bytes) + README + manifiesto.

## 4. Manifiestos y correspondencia documental

| Manifiesto | Entradas | Verificadas | SHA-256 del manifiesto | Fuente de verificación |
|---|---:|---:|---|---|
| CS-ARCHIVE-001A público | 26 | **26/26** | `0e8bf322bb6a01a6f383613b0928175f58a1a9f28016dd2899e5ab69d0125b1c` | Árbol de `archive/cs-archive-001` |
| CS-ARCHIVE-001A privado raw | 11 | **11/11** | `db19cfcee0a653367165245667abdfea5adf4813e7ff212eab9aeb2f582aa77b` | Árbol de `archive/cs-archive-001-private` |
| CS-ARCHIVE-001 actualizado | 8 | **8/8** | `eb53624e0afa8aa63f0d7ec259c8c30514d711fb40b72404e19f472667425f75` | Versiones públicas redactadas en rama de archivo |
| Evidencia histórica | 1,290 | **1,290/1,290** | `e23fb3d5…` | ZIP privado + manifiesto de rama privada |
| Evidencia CS-FINAL-004/005 | 730 | **730/730** | `d6438089…` | ZIP privado + manifiesto de rama privada |
| CS-FINAL-004 | 17 | **17/17** | `7cee1c6a2055067351abc826cdec9c6687f12651ef5f768f72a8c333a6cd078e` | 4 docs públicos + 13 evidencias/logs privados |
| CS-FINAL-005 | 22 | **22/22** | `36e9c926863b89149fe42708c79b2ee93fbff25398eabbb1f8fe86ded82db0e8` | 4 docs públicos + 3 activos públicos + 15 evidencias/logs/herramientas privados |

Nota: la rama privada incluye una copia de `CS-ARCHIVE-001A_SHA256SUMS.txt` con los mismos 26 hashes públicos y el manifiesto raw de 11 entradas que resuelve sus versiones raw propias. No es un fallo de integridad: los archivos públicos se resuelven en la rama pública y los raw en la privada.

## 5. Cobertura de recuperación histórica

| Activo requerido | Recuperado desde | Estado |
|---|---|---|
| Código fuente definitivo | Tag `v0.4.1-final` → `38f0af8036…`; `chatsy-integration`; `fix/cs-final-004-vault-reset` | OK (no usar `archive/cs-archive-001` como fuente de código) |
| Referencias históricas | 46 `archive/history/*` + 21 `archive/recovery/*` | OK, 67/67 legibles y preservadas |
| Commits recuperados | 38/38 heads de worktrees presentes en objeto remoto | OK |
| Documentación de reproducción | `CS-FINAL-005_BUILD_REPRODUCTION_GUIDE.md` en rama y activo público | OK |
| Documentación del Credential Vault | `docs/chatsy/CREDENTIAL_VAULT.md`, reportes CS-FINAL-004 | OK |
| Documentación de TASTE ENGINE | `docs/chatsy/TASTE_ENGINE_*`, `TASTE_SYNC_PROTOCOL.md`, `TASTE_DATABASE_SCHEMA.md` | OK |
| Limitaciones conocidas | `CS-FINAL-005_KNOWN_LIMITATIONS.md` en rama y activo público | OK |
| Snapshot histórico del propietario | Rama privada + ZIP de evidencia histórica | OK (privado) |
| Evidencias de desarrollo y homologación | ZIP histórico 1,290/1,290 + ZIP CS-FINAL-004/005 730/730 | OK |
| Inventario definitivo de limpieza | Inventario público redactado e inventario raw privado | OK (con desviaciones/actualizaciones documentadas en `CLEANUP_READINESS`) |

## 6. Privacidad — resumen de comprobaciones

- **Secretos reales:** 0. Los patrones de API key/token en código público son fixtures de test o documentación (`sk-layered-svg…`, `CSRK1-000…`, `CSRK1-AAA…`, `Bearer …abc`, etc.); en evidencia histórica privada hay 20 valores `sk-*` sintéticos/QA, 1 secuencia numérica de prueba y 2 encabezados PEM documentales sin bloque real.
- **Capturas históricas de Vault revisadas visualmente:** API key sintética (`sk-synthetic-…`) o campos ocultos/masked; sin contraseña, Recovery Key ni credenciales reales. Capturas CS-FINAL-004/005: diálogos/paneles sin claves visibles.
- **Snapshot crudo:** SQLite `v040-pre-update.sqlite` con 3 mensajes sintéticos, 2 sesiones, configuración/proveedor sintético; respaldos `hkcu-environment-backup.reg` limitados a variables TEMP/TMP/Path/OneDrive/OPENCODE_* y `hkcu-path-backup.json` con PATH; sin secretos reales.
- **Perfiles CS-FINAL-004:** SQLite principal vacío (4,096 bytes), `vault.json` v2 con claves envueltas (`cipher`, `kdf`, `recovery`, `wrappedKey`, sin contraseña ni Recovery Key en claro).
- **Archivos públicos con `chatsy-data`/`taste.store`/`vault.json`:** solo referencias documentales/código y un fixture de test `antigravity-checkpoint.sqlite`; ningún perfil personal real.
- **Inventario público:** redactado con `<WORKSPACE_ROOT>`/`<OWNER_PROFILE>`, sin `C:\Azuara` ni `C:\Users\<OWNER>`; el raw con rutas solo está en privado.
- **Observación no bloqueante:** rutas locales del propietario aparecen en documentación pública histórica (37/92 archivos en rama de archivo; 31/51 en tag; 2 activos documentales públicos con `C:\Azuara`). No son secretos; contradicen la afirmación de CS-ARCHIVE-001A sobre permanencia exclusiva en privado.

## 7. Resultado final de recuperación

**Recuperación remota: APROBADA.** El paquete definitivo, su código fuente, documentación, historial, refs de recuperación, snapshot privado y evidencias son recuperables desde GitHub con los hashes y manifiestos indicados. La única salvedad es no usar `archive/cs-archive-001` como fuente de código definitivo; usar el tag `v0.4.1-final` y las ramas asociadas.
