# CHATSY STUDIO v0.2.3 — Matriz de adopción selectiva upstream (MISIÓN 014-A)

- **Fecha:** 2026-12-20.
- **Rama:** `chatsy-development`.
- **Commit base:** `c56b5f6bf95847653ad61431bbba9b88b3d5f35c` (v0.2.2).
- **Fuente principal:** `C:\Azuara\CHATSY_AUDITS\DIESEL_UPSTREAM_AUDIT_001.md` (MISIÓN 012-B, DIESEL), verificada independientemente contra el espejo bare de solo lectura en `%TEMP%\CHATSY_AUDIT_012B_DIESEL_001\upstream.git` y el árbol activo.
- **Referencias upstream:** `CherryHQ/cherry-studio` `main` al corte `627e0aa00f391341f9a0c273075c18f36e9691e7`; tag `v2.2.9` → `7ad25442d33eb358284edb2edba012f1143ef86c`; tag `v2.2.8` → `c7f224673d6e9e1e56344232308daee827d8091b`.
- **Alcance:** adopción selectiva de 17 commits en 12 unidades (P1/P2/P3) + un commit test-only de soporte, sin merge de `main`, sin actualizar la versión upstream de referencia (`CHATSY_UPSTREAM_VERSION=2.2.8`) y sin cambios políticos, cosméticos ni funcionalidades nuevas.

## 1. Verificación independiente de la auditoría DIESEL

| Comprobación | Resultado verificado |
|---|---|
| Ancestro común `HEAD` (base) ↔ `v2.2.9` | `git merge-base --all c56b5f6bf9 v2.2.9` → único `a722c29d003a51549edc63793bd96150421f690c` |
| Tag/release v2.2.9 | `v2.2.9` apunta a `7ad25442d33eb358284edb2edba012f1143ef86c`; `v2.2.8` a `c7f22467…`; `upstream/main` al corte `627e0aa00f…` |
| Nueve correcciones anunciadas de v2.2.9 | Los nueve commits originales de `main` (`ce773e50e2`, `0f4f36e44c`, `0fb2f62a78`, `4d3b07d691`, `1f5a4ad87e`, `df8368e8b2`, `7dd2609950`, `9c04e7b5d3`, `5bf67596c5`) son ancestros de `HEAD`; sus fuentes/pruebas ya están presentes. No se re-portaron. |
| Décimo cambio de la etiqueta (bandera de Taiwán, PR #29070) | **REJECT** como cambio de producto/cultural fuera de alcance; no es corrección técnica. No se tocó EmojiPicker. |
| Commits de metadatos de release Cherry (v2.2.8/v2.2.9) | **REJECT**; no se copiaron versiones/notas/identidad Cherry. |
| HOTFIX-001 Command Code GOAT (`8d6f35141b`, PR #28652) | **ALREADY FIXED** por EXTRA/NOVA (`72a8a6772a`): `conversationHeader.ts`, `config.ts`, `buildAgentParams.ts`, `resolveCompressionModel.ts`, `AiStreamManager.ts` y `prepareGatewayMessage.ts` presentes. `8d6f35141b` no está en el historial local; sigue pendiente solo la validación real autorizada del proveedor. |
| Aplicabilidad de los 17 commits | Verificada por comparación de blobs padre ↔ `HEAD`: 9 unidades/commits exactos (`ADOPT`) y 8 con adaptación local (`ADAPT`) por marca/customizaciones CHATSY, documentados abajo. |
| CVE-2026-143945 (Node.js) | Advisory oficial de Node.js consultada: afecta a Node 26 hasta 26.15.0 (V8 14.6, corrupción de memoria en `JSON.parse`; crítico), corregido en 26.15.1; Node 24/22 no afectados; Electron 45.2.2 embebe Node 24.22.2. Se instaló Node `v26.15.1` y `pnpm 12.6.0` para build/validación. |
| `cross-spawn` | `pnpm view cross-spawn@7.1.2` devuelve versión e integrity `sha512-8BPK2r+sKWC8sDinRwLwrFMq2lXTBBwzYYEB9LiCznfMurOi4FOvQflq3XOLGG+HPdMSVpe+k/s96+AtDEOgPg==`; instalado con lockfile congelado y `pnpm why cross-spawn` solo muestra `7.1.2`. |

### 1.1 Hallazgos y desviaciones respecto al informe DIESEL

1. **Commit test-only omitido en la serie U-03:** `fac69afab5` (`test(ai): cover persisted MCP tool image replay on OpenAI-compatible wire (#28655)`) también modifica `src/main/ai/contextBuild/__tests__/toolMediaStore.test.ts` entre U-03a y U-03c. Aunque es solo prueba, aporta imports (`sharp`, `createOpenAICompatible`, `generateText`, `trimOversizedToolOutputs`, `toContentRole`) y cobertura necesaria para que los tests de U-03c/d/e compilen y se ejecuten. Se incorporó **solo como soporte de pruebas** (sin código productivo), clasificado como dependencia de pruebas P3.
2. **Commit de pruebas ajeno a la cola:** `af7c7b0fba` (`fix(retry): recognize structured image format rejections in media retry (#28656)`, anexo B.1) aparece al final de `reactiveMediaRetry.test.ts` pero pertenece a un cambio funcional no encolado. Se excluyó su prueba/código: se restauró el archivo base y se aplicó únicamente el parche U-03b.
3. **U-02 conflicto real con la mitigación previa de EXTRA:** `isSensitiveKey()` de CHATSY coincide por subcadena con `TOKEN`, por lo que `promptTokens: 123` (contador diagnóstico) se convertía en `<redacted>`, contradiciendo la prueba upstream. Se preservó la rama de campos sensibles de EXTRA y se añadió una exención acotada para contadores numéricos de tokens (`prompt|completion|total|cached|reasoning|input|output_tokens`), con prueba propia que confirma que `apiKey`, `authorization` y valores de secreto siguen redactados.
4. **U-03d adaptación de privacidad:** upstream incluye `Original path: "/tmp/..."` en el aviso de media ilegible; para CHATSY se **omite la ruta local absoluta** (solo basename) y no se envía `fileEntryId` ni detalle de excepción. La prueba propia afirma ausencia de la ruta en el texto y en el request serializado.
5. **U-05 symlinks en Windows:** dos pruebas upstream crean symlinks reales y fallan con `EPERM` sin privilegio de desarrollador/administrador en Windows. Se marcan `it.skipIf(process.platform === 'win32')`; la lógica `lstat` se mantiene y las pruebas se ejecutarán en Linux real (C-01 pendiente). El resto de la matriz de retención (nombre vs mtime, empates, 14/17 dígitos, entrada desaparecida) pasa en Windows.
6. **U-06 symlinks:** las pruebas upstream de symlink se omiten automáticamente en Windows (`cannotCreateSymlinks`); la preservación de modo POSIX también es específica de POSIX. Windows no cambia su comportamiento de escritura atómica; validación Linux real pendiente.
7. **U-09 fallos preexistentes ajenos:** el archivo completo `AiService.test.ts` conserva los 2 fallos ya documentados en M010 (middleware CherryIN y salida de imagen Google/localización), ajenos a `mergeProviderModelsWithRegistry`; los 7 tests nuevos/de merge pasan. No se modificó código fuera de U-09 para ocultarlos.
8. **NOVA trabajó en paralelo en el mismo checkout:** durante la misión, NOVA desarrolló y
   consolidó sus propios cambios (documentación bilingüe, workflows CI, guías de distribución y
   documentos de Native Updater) en **commits separados** sobre `chatsy-development` (desde
   `a998657622` hasta `413c84bd29` observado al cierre de la preparación). EXTRA no editó ni
   incluye esos archivos en su commit; su commit se limita a la lista explícita de archivos de
   MISSION 014-A. La documentación raíz y los documentos de NOVA permanecen íntegros en sus
   propios commits para auditoría conjunta.

## 2. Matriz definitiva de implementación

Leyenda de decisión: **ADOPT** = parche exacto; **ADAPT** = lógica upstream con ajustes CHATSY; **TEST-ONLY** = soporte de pruebas; **REJECT/DEFER** = fuera de alcance.

| # | Unidad | Commit upstream | PR / Issue | Clase | Prioridad final | Archivos principales | Decisión y adaptación CHATSY | Pruebas / estado |
|---:|---|---|---|---|---|---|---|---|
| 1 | U-01 Node 26.15.1 | `7099afc00138e7779d56127a05f3125fc47042af` | #28645 | ADOPT | P1 toolchain/build (no runtime empaquetado) | `.node-version`, `.nvmrc`, `package.json` (`engines.node`) | `26.15.1`; rango `>=26.15.1 <27`; sin tocar Electron 45.2.2 | Node v26.15.1 + pnpm 12.6.0; typecheck/build exit 0 |
| 2 | U-02 Logger mask | `697ede0999ee26006fc67688302670240b10332b` | #29003 | **ADAPT** | P1 privacidad | `src/shared/utils/redaction.ts`, `redaction.test.ts`, `LoggerService.ts`, `LoggerService.test.ts` | Se añaden `maskSecretTokens`, Google/JWT, `safeText`, strings/errores; se conserva `isSensitiveKey` de EXTRA con exención numérica de contadores; no se copian `.agents/notes` upstream | `redaction.test.ts` 53 passed; `LoggerService.test.ts` 16 passed (incluye prueba propia de campos sensibles) |
| 3 | U-03a Hydratación media visión | `82636ddcc5c026d13e31f72acdef245dd0409f54` | #28606 | ADOPT | P1 paquete U-03 (intrínseco P2) | `messageCapabilities.ts`, `messageRules.ts`, `toolMediaStore.test.ts` | Inicio de serie; `hydrationCaps.image`, normalización de media no vinculada | Incluido en suite U-03 de 5 archivos / 79 passed |
| 4 | U-03b Presupuesto multi-paso | `db0845ea7e7317b375a2028fa375ff21d9be5537` | #28643 | ADOPT | P2 intrínseco / P1 por serie | `outboundMediaBudget.ts`, `durableMediaExtension.ts` + tests | `resolveProtectedMessageIndex()` compartido; se elimina copia `resolvePiProtectedMessageIndex()`; `outboundMediaBudget.test.ts`, `reactiveMediaRetry.test.ts`, `durableMediaExtension.test.ts` | Incluido en suite U-03 de 5 archivos / 79 passed |
| 5 | U-03c `structuredContent` | `d20d68e14ee10737efd44e45d2a47dc31ab7d627` | #28905 / #28898 | **ADAPT** (depende U-03a) | P1 paquete U-03 (intrínseco P2) | `messageCapabilities.ts`, `messageCapabilities.test.ts`, `toolMediaStore.test.ts` | Conserva campos de negocio y `structuredContent`; requiere test-only `fac69afab5` | Incluido en suite U-03 5/79 |
| 6 | U-03d Aviso media ilegible | `bfcb0e4ea9a0e3d70c9488ff2da2bd6a890725fe` | #29005 / #28899 | **ADAPT** | P1 privacidad/MCP | `messageRules.ts`, `outboundMediaBudget.ts` + tests | Aviso textual; **sin ruta absoluta ni `fileEntryId`**; test CHATSY exige ausencia de ruta | Incluido en suite U-03 5/79 |
| 7 | U-03e Strip envelope | `3b5680ad96a61861bc7e12f948e5ef210ef8820e` | #29148 / #29122 | **ADAPT** (serie completa) | P1 privacidad | `messageCapabilities.ts`, `messageRules.ts`, `messageCapabilities.test.ts`, `toolMediaStore.test.ts` | `normalizeUnformattedToolMediaOutputs` + trazabilidad por `toolCallId`; se conserva `structuredContent` | Incluido en suite U-03 5/79 |
| 8 | U-04 Cuarentena restore | `bdb378de87acfe80a37db887195fa8f9ed885218` | #29023 | **ADAPT** | P1 integridad de datos | `restorePromotion.ts`, `dataReset.ts`, `restore/README.md` + tests | `renameDurable` del staging a `.corrupt-<epoch>`; `shouldWipe` exportada con regex anclada; mensajes de marca CHATSY preservados | 3 archivos: 99 passed, 3 skipped (102) |
| 9 | U-05 Retención backups | `dfa9b9e0f42ece3e82698cf8047f549f093b455a` | #29022 | **ADAPT** | P1 integridad de datos | `LegacyBackupManager.ts`, nueva `LegacyBackupManager.retention.test.ts` | Orden por nombre (14→17), mtime, nombre; `lstat` excluye symlinks y tolera ilegibles; marca CHATSY intacta; 2 tests symlink `skipIf(win32)` | 2 archivos: 87 passed, 2 skipped (89) |
| 10 | U-06a Modo POSIX | `d51bfbe279b2da646c3b8a9d22ff2b450dc7f23b` | #28957 | ADOPT | P1 seguridad POSIX | `src/main/utils/file/fs.ts`, `fs.test.ts` | `tmpFileMode()` hereda `mode & 0o777` del destino; modo explícito prevalece; sin cambio Windows | `fs.test.ts` + symlink: 85 passed, 12 skipped (97) |
| 11 | U-06b Seguir symlink | `68090ff62f291f42b924773a04172178081c6104` | #29024 | **ADAPT** | P1 integridad/portabilidad POSIX | `fs.ts`, nueva `fs.atomic-write-symlink.test.ts`, doc arquitectura | `resolveWriteTarget()` con límite 40 saltos; `atomicWriteIfUnchanged` valida destino real; streams fuera de alcance | Incluido en 85 passed / 12 skipped; symlinks Windows omitidos, Linux pendiente |
| 12 | U-07 Fallback modelos locales | `57f7c0bc2308c42c617e34d6544f50721e1d73c0` | #29053 / #29040 | ADOPT | P2 privacidad/proveedores | `downloadEngine.ts`, `bundleDownload.ts`, `BundleInstaller.ts`, `LocalModelService.ts`, `useLocalModel.ts`, `LocalModelsSection.tsx`, presets y schemas locales, docs | `LocalModelDownloadError` con hasta 4 intentos, diagnóstico saneado sin query/fragmento/ruta, `errorDetail` Zod opcional; mirror sticky | main 2 archivos 36 passed; renderer `LocalModelsSection` 13 passed |
| 13 | U-08 Validación host API | `9b7e334f422f5b6609d65ce5f6f09e3b02f8d4e7` | #28505 / #28498 | ADOPT | P2 proveedores | `src/renderer/utils/api.ts`, `api.test.ts`, `useProviderEndpointActions.test.tsx` | Autoridad cruda `^https?://` no vacía sin whitespace/controles/backslashes; mantiene URLs válidas | renderer 2 archivos 103 passed |
| 14 | U-09 Merge IDs con namespace | `cc306567224ad19726afa6b029cb9335a72dbb14` | #28738 / #28730 | ADOPT | P2 proveedores/modelos | `src/main/ai/AiService.ts`, `AiService.test.ts` | `normalizeModelId()` + `seenFull`/`seenBare`; solo IDs planos coinciden por sufijo | 7 tests nuevos/merge passed; archivo completo 220 passed/2 fallos preexistentes ajenos documentados |
| 15 | U-10 `tool_choice` huérfano | `a6396087ee603abf3093f593ed9113e6a404dbe2` | #28485 / #28463 | ADOPT | P2 proveedores | `customParamsFetch.ts`, `buildAgentParams.test.ts`, `customParamsFetch.test.ts` | Elimina solo `tool_choice` del snapshot personalizado si el body no tiene tools/functions y el SDK no envió uno | main 2 archivos 368 passed |
| 16 | U-11 Tareas MCP abort | `80422468170ade5bc4e5533bb35dda6bafa1f568` | #28458 | ADOPT | P3 estabilidad MCP | `ClientMcpConnection.ts`, `ClientMcpConnection.tasks.test.ts` | Pasa signal compuesto a get/update/cancel; `AbortSignal.any` en polling; no cancela remoto si el abort viene de `close()` | 1 archivo 11 passed |
| 17 | U-12 cross-spawn 7.1.2 | `2e910fa3947ff3547bbe50baa1bc02e01b7d6648` | #28567 / #28559 | **ADAPT** | P3 compatibilidad Windows/dev | `package.json` (`dependencies`), `pnpm-workspace.yaml` override, `pnpm-lock.yaml` | Solo pin/override/lock de `cross-spawn` a 7.1.2 (sin cherry-pick de `package.json`/lock Cherry); `pnpm install --frozen-lockfile` | `pnpm why cross-spawn` → solo 7.1.2; integridad coincide con registro; 19 líneas lock |
| S1 | Soporte test U-03 | `fac69afab5` (PR #28655) | #28655 | **TEST-ONLY** | P3 pruebas | `src/main/ai/contextBuild/__tests__/toolMediaStore.test.ts` | Solo pruebas/imports para la cadena U-03; sin código productivo; hallazgo no listado en la cola DIESEL | Incluido en suite U-03 5 archivos / 79 passed |

### 2.1 Reclasificaciones y notas de severidad

- **U-01:** se mantiene P1 de seguridad de cadena de herramientas; se acota que el CVE afecta a Node.js 26 usada en desarrollo/CI/build y no al runtime Electron 45.2.2 (Node 24.22.2 no afectado). No se actualizó Electron.
- **U-03a/U-03b/U-03c:** se conservan como eslabones obligatorios de la unidad P1 U-03; aplicarlos por separado dejaría regresiones intermedias o filtraciones (U-03d/e dependen de la normalización y del `toolCallId`). No se aceptó implementación parcial.
- **U-03d:** confirmado P1 de privacidad; la adaptación CHATSY elimina la ruta local absoluta que upstream sí enviaba al modelo, por lo que la severidad residual baja al quedar solo nombre base y MIME.
- **U-05:** P1 de integridad de datos; la cobertura Windows de symlinks queda limitada por privilegios del sistema, no por lógica; pendiente Linux real.
- **U-09:** los 2 fallos del archivo completo de `AiService` no son regresiones de U-09 ni de esta misión (preexistentes y ajenos; ver M010) y no se ocultaron ni se modificó código ajeno para silenciarlos.
- **S1 `fac69afab5`:** nueva dependencia de pruebas no inventariada por DIESEL; solo se aceptó como soporte de la suite U-03, sin impacto en producto.

## 3. Dependencias, datos y compatibilidad

- **Sin dependencias npm nuevas de runtime** para U-02..U-11. U-12 actualiza solo `cross-spawn` 7.1.1 → 7.1.2 (dependencia directa/transitiva de herramientas); `@types/cross-spawn` no cambia.
- **Sin migración de SQLite, sin cambio de vault, `appId`, protocolo, layout portable ni `CHATSY_UPSTREAM_VERSION`**. `errorDetail` de modelos locales es un campo IPC opcional/aditivo; la cuarentena de restore añade directorios de disco (`restore-staging.corrupt-<epoch>`) que no alteran el esquema de la base.
- **Node.js:** `26.15.1` instalado y fijado; `pnpm install --frozen-lockfile` con Node 26.15.1; Electron 45.2.2 intacto.
- **Privacidad de logs:** mejora defensiva, no DLP completo; los secretos sin formato reconocido y el texto libre de usuario siguen requiriendo revisión antes de compartir logs.
- **Datos en cuarentena:** los directorios `restore-staging.corrupt-*` pueden contener la única copia de la SQLite viva y datos sensibles; no se borran automáticamente y se limpian únicamente con Reset App Data, documentado en guías/seguridad.

## 4. Coordinación con NOVA y preservación CHATSY

- Se preservaron `ALWAYS PORTABLE`, `chatsy-data/`, `appId=com.chatsy.studio`, protocolo `chatsy://`, marca CHATSY, localizaciones es-MX/es-ES, vault y valores de privacidad por defecto.
- Los mensajes de marca CHATSY en `dataReset.ts` y `LegacyBackupManager.ts` se conservaron; el parche U-04/U-05 aplicó solo lógica y pruebas.
- **Cambios concurrentes de NOVA:** NOVA consolidó su documentación bilingüe, workflows CI,
  guías de distribución y documentos de Native Updater en commits separados ya presentes en
  `chatsy-development` (desde `a998657622` hasta `413c84bd29` observado al cierre). EXTRA no tocó
  esos archivos ni los incluye en su commit; los archivos propios de EXTRA se limitan a la lista
  explícita de la misión. `UPSTREAM_AUDIT_001.md` de NOVA es un documento distinto de la fuente
  primaria DIESEL en `C:\Azuara\CHATSY_AUDITS`.

## 5. Exclusiones explícitas (no adoptadas)

- Los 9 fixes de v2.2.9 ya presentes; cambio de bandera de Taiwán de PR #29070 (REJECT de producto).
- Metadatos de release Cherry v2.2.8/v2.2.9 (`c7f22467`, `31021f0a`, `7ad25442`) y archivos `.agents/notes` de Cherry.
- Electron 45.8.2 (`891855d0`), nuevas funciones/refactors de main, cambios de marca/avatares Cherry (`f551b099`) y los 191 commits restantes del inventario (DEFER/REJECT).
- `af7c7b0fba` (tests/posible cambio de retry no encolado) no se incorporó; solo se aplicó el parche U-03b en `reactiveMediaRetry.test.ts`.

## 6. Verificación final y evidencia

### 6.1 Fuente, toolchain y dependencias

- **Verificación de commits/fuentes:** los 17 commits de la cola se contrastaron contra el espejo
  bare upstream y el árbol local; el resultado de aplicabilidad fue 9 `ADOPT` / 8 `ADAPT` y los
  hallazgos S1 (`fac69afab5` test-only necesario) y la exclusión de `af7c7b0fba` quedaron
  documentados en §1.1/§2. El cambio político de la bandera de Taiwán (#29070) y los metadatos de
  release Cherry se rechazaron.
- **CVE-2026-143945 / Node:** `.node-version` y `.nvmrc` = `26.15.1`; `package.json#engines.node`
  = `>=26.15.1 <27`; `pnpm typecheck:node` y `pnpm typecheck:web` exit 0; build/empaquetado con
  Node `v26.15.1` y pnpm `12.6.0`; Electron 45.2.2 sin cambios. No se actualizó `CHATSY_VERSION`
  upstream (`2.2.8` se conserva en `CHATSY_UPSTREAM_VERSION`).
- **`cross-spawn`:** `pnpm install --frozen-lockfile` OK; `pnpm why cross-spawn` presenta
  únicamente `cross-spawn@7.1.2`; el integrity del lockfile coincide con el registro; el diff del
  lockfile es de 19 líneas (sin cambios de otras dependencias).
- **Versión/metadatos:** `package.json` `version=0.2.3`, `name=chatsy-studio`,
  `license=AGPL-3.0-or-later`, `productName=CHATSY STUDIO`, `author=CHATSY STUDIO`;
  `product-manifest.json` `0.2.3`; primera entrada de `release-history.json` `0.2.3`; notas
  bilingües de `electron-builder.yml` y del historial idénticas byte a byte
  (`exactNotesMatch=true`, 41 entradas).
- **Build/checks:** `pnpm chatsy:portable:build` exit 0; `build:builtin-knowledge:check` OK;
  `chatsy:i18n:check` OK (7,822 claves renderer / 425 main, UTF-8 estricto e integridad Unicode);
  `chatsy:branding:check` OK (46 assets/19 recursos); `chatsy:providers:check` OK (71/44).

### 6.2 Pruebas automatizadas, interrupciones y privacidad

- **Main dirigido (19 archivos):** 931 passed, 17 skipped; 2 fallos preexistentes ajenos en
  `AiService.test.ts` (CherryIN image-compression `image/webp` vs `image/png`; mensaje localizado
  en español vs inglés para imagen Google vacía; M010, no ocultados).
- **Main ampliado (74 archivos):** 1,128 passed, 20 skipped, 0 fallidos (logger, messages, MCP
  connections, localModel acquisition/installation, aiSdk retry, restore, file y servicios de
  reset/backup).
- **Renderer:** dirigido 3 archivos 116 passed; rerun `LocalModelsSection` +
  `useProviderEndpointActions` 43 passed; utils ampliado con `--maxWorkers=2` (68 archivos)
  1,451 passed (un intento previo sin límite de workers terminó con código nativo `0xC0000005`).
- **Shared completo:** 163 archivos, 2,958 passed, 2 skipped; `redaction.test.ts` 53 passed.
- **Scripts dirigidos:** 3 archivos, 19 passed (`desktop-packaging`, `chatsy-i18n-integrity`,
  manifiesto de conocimiento).
- **Cobertura de seguridad/integridad:** U-02 53+16 (tokens y campos sensibles); U-03 5
  archivos/79 (media, `structuredContent`, presupuesto multi-paso, ausencia de ruta local);
  U-04 3 archivos/99 passed + 3 skipped (crash pre/post-commit, revert interrumpido, marker
  write, cuarentena de staging y reset acotado); U-05 2 archivos/87 passed + 2 skipped (orden por
  timestamp, `lstat`, symlinks); U-06 2 archivos/85 passed + 12 skipped (modo POSIX, cadenas
  symlink/`ELOOP`, fallo limpio, `atomicWriteIfUnchanged`); U-07 main 36 / renderer 13; U-08
  renderer 103; U-09 7 nuevos/de merge; U-10 main 368; U-11 11.
- **Formato/lint/whitespace:** `oxfmt --check` dirigido (48 archivos soportados) OK;
  `oxlint --deny-warnings` dirigido (45 archivos TS/TSX cambiados) exit 0, 0 diagnósticos;
  `git diff --check` sobre los archivos de la misión exit 0.
- **Limitaciones de ejecución:** las pruebas de symlink POSIX de U-05/U-06 se omiten en Windows y
  requieren Linux real (C-01); el lote `piDurable` completo (29 archivos, fuera del main
  ampliado) presentó fallos nativos/ambientales y expectativas de branding Cherry ajenas a U-03,
  mientras que `durableMediaExtension.test.ts` y resto de la suite U-03 pasan en las corridas
  dirigidas; un primer intento de renderer utils sin `--maxWorkers=2` terminó en `0xC0000005`
  antes de reportar resultados y el reintento limitado pasó.

### 6.3 Artefacto, integridad y validación portable

- **ZIP:** `dist/CHATSY-STUDIO-0.2.3-win-x64-portable.zip`, 449,387,211 bytes; SHA-256
  `f1de6b22727035af3e1b3e437ec32f12fd2d8e929f8efc92778f7fb53eea8ffc`; SHA-512
  `c4c84812762d037285d0f8c9af274ade18dbd776269cee74b5a4b7ecbaa080bb8425592e8f2109dddab55b963fa8771600354a55f5afc3aeea453b150e811023`;
  `Get-FileHash` SHA-256/SHA-512 coinciden con `dist/SHA256SUMS-0.2.3.txt` y
  `dist/SHA512SUMS-0.2.3.txt` (`MATCH_SHA256=true, MATCH_SHA512=true`).
- **Contenido:** extracción limpia 7-Zip = 1,401 archivos, 301 carpetas, 1,115,402,210 bytes;
  1,400 hashes internos; `check-chatsy-artifacts` OK (20,498 entradas asar, 432 licencias/avisos,
  4,555 textos, 1,400 verificados, 14 marcadores prohibidos ausentes); `app.asar` `0.2.3`,
  `name=chatsy-studio`, `license=AGPL-3.0-or-later`; `out/main` contiene las cadenas esperadas y
  no la URL exacta `https://cherry-ai.com`; `resources/provider-registry` incluye `silicon-cn` y
  el host global `.com`.
- **Históricos:** hashes SHA-256 de v0.1.2, v0.2.0, v0.2.1 y v0.2.2 verificados sin cambios
  (`e75a910c…`, `ddcbd9e3…`, `46798050…`, `374b2309…`, `23711690…`, `d156017e…`, `da48dfc4…`,
  `6573e55a…`, `80e36a6d…`, `20c73186…`, `16238d8d…`, `81ef96b6…`, `dd16b8b1…`/`38f3dcb4…`);
  los checksums v0.2.2 revalidaron contra su ZIP.
- **Validación real:** `validate-portable-023.mjs` **PASS 106/106 aserciones, 0 fallos**; tres
  arranques con cierre limpio código 0 y `forcedClose=false`; extracción limpia 0.2.3 y origen
  0.2.2 sembrado; actualización 0.2.2 → 0.2.3 preservando `chatsy-data` (2 archivos Skill con
  hash idéntico, asistente/MCP/KB/Skill/nota conservados, credenciales/vault cifrados y
  desbloqueables con la misma contraseña, backup cifrado/restore correcto, mensajes 2→4,
  conversación exacta sin U+FFFD); logs (2 archivos, 109,261 bytes) sin API key, contraseña
  maestra, contraseña de backup ni preferencia sensible en claro; sin hosts externos, conexiones
  TCP externas, peticiones al proxy ni errores de consola; sin escrituras fuera de `chatsy-data/`.
  Evidencia: `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-023\evidence\`.

### 6.4 Coordinación y límites

- Los commits concurrentes de NOVA (documentación bilingüe, workflows CI, guías y documentos
  Native Updater, desde `a998657622` hasta `413c84bd29` al cierre) están en la rama como commits
  separados; el commit de EXTRA se limita a los 70 archivos de la misión (66 modificados + 4
  nuevos) y no modifica archivos de NOVA.
- **Pendientes:** validación real de proveedores con credenciales del propietario (OpenRouter
  identidad/favicon, imágenes SiliconFlow, Command Code GOAT, OpenCode Go, CHATSY HOME), A-02
  Authenticode (`NotSigned`), Linux real (C-01), USB físicos/segunda PC/VM limpia, Norton en
  entorno limpio, revisión legal N-07 y riesgos residuales A-06/B-01/B-02/F-05/F-06.
