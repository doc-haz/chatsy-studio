# DIESEL — MISIÓN 012-B — Auditoría diferencial upstream

**Cherry Studio v2.2.9 frente a CHATSY STUDIO v0.2.2**

| Campo | Valor |
| --- | --- |
| Responsable | DIESEL |
| Informe | `DIESEL_UPSTREAM_AUDIT_001` |
| Fecha de corte | 2026-12-20, 10:29–10:35 UTC |
| Repositorio auditado | `C:\Azuara\Chatsy Studio` |
| Rama / HEAD | `chatsy-development` / `c56b5f6bf95847653ad61431bbba9b88b3d5f35c` |
| Upstream | [CherryHQ/cherry-studio](https://github.com/CherryHQ/cherry-studio) |
| Release estudiada | [v2.2.9](https://github.com/CherryHQ/cherry-studio/releases/tag/v2.2.9) |
| Repositorio propio público | [doc-haz/chatsy-studio](https://github.com/doc-haz/chatsy-studio) |
| Carácter | Auditoría de solo lectura. No se implementó, mergeó, commiteó ni hizo push. |

## 1. Dictamen ejecutivo

1. **v2.2.9 existe y está publicada oficialmente.** GitHub devuelve la release `489671953`, no borrador y no prerelease, publicada el **2026-12-20 a las 03:50:04 UTC**. Su etiqueta `v2.2.9` es lightweight y apunta directamente al commit **`7ad25442d33eb358284edb2edba012f1143ef86c`**. El commit está firmado y GitHub lo marca `verified=true` (clave SSH válida). Las notas publicadas contienen nueve correcciones de errores; el diff de la etiqueta contiene además un cambio de producto que las notas omiten.
2. **El ancestro común real con la release no es el último sync de `main`.** `git merge-base --all c56b5f6bf9 v2.2.9` devuelve un único commit: **`a722c29d003a51549edc63793bd96150421f690c`**, del 2026-12-10. En cambio, el ancestro con `upstream/main` observado (`627e0aa00f`) es **`5b573a235dc05bee7df1015073331c403f454531`**, último sync incorporado por CHATSY el 2026-12-17. La rama de mantenimiento de v2.2.9 se separó antes y recibió backports; no es un descendiente lineal de `5b573`.
3. **Ninguna de las nueve correcciones anunciadas en v2.2.9 requiere implementación nueva en CHATSY.** Sus nueve commits originales de `main` son ancestros de `c56b5f6bf9`. En ocho de las nueve correcciones, todos los archivos fuente y pruebas son byte a byte iguales a los del commit original y a v2.2.9; la novena (`2613b8a2aa`, picker de perfil) conservó el arreglo dentro de la ampliación propia de EXTRA y su archivo de prueba sigue idéntico al de release. La décima corrección funcional de la etiqueta, `d911b62e...` (PR #29070), es una **exclusión deliberada de la bandera de Taiwán del selector de emojis**, no un defecto técnico; se clasifica **REJECT** para este alcance. Los tres commits restantes de la línea son metadatos de versión/notas de Cherry y tampoco se incorporan.
4. **Hay correcciones posteriores en `main` que sí afectan a CHATSY.** Al corte, `main` había avanzado **210 commits** desde `5b573a`. La cola recomendada contiene **17 commits seleccionados, agrupados en 12 unidades de trabajo**: seguridad de la cadena de herramientas, privacidad de logs, integridad/privacidad del replay de media de herramientas, recuperación de datos, retención de respaldos, escritura atómica, proveedores/modelos, MCP y compatibilidad Windows. No se recomienda actualizar todo upstream.
5. **EXTRA ya resolvió de forma equivalente el cambio más urgente de proveedor posterior al sync.** El commit upstream **`8d6f35141b37b7037663c8c1e268495d7b52c04d`** (PR #28652, Issue #28636), que envía `CommandCode-Session-Id` a Command Code, **no está incluido en v2.2.9** y no es ancestro de CHATSY, pero EXTRA implementó paridad funcional en `72a8a6772a`. Se clasifica **ALREADY FIXED**; queda pendiente únicamente la validación real del proveedor con credenciales del propietario, ya declarada por EXTRA. No debe abrirse otra tarea de implementación para esto.
6. **La adopción recomendada es selectiva y con pruebas.** No se justifica un merge completo: hay cambios de arquitectura de mensajes, funcionalidades nuevas y actualizaciones de Electron que exceden el alcance congelado de v1.0.0. Se preservan `ALWAYS PORTABLE`, `appId`, protocolo, marca, vault, texto es-MX, versión CHATSY y política de privacidad.

**Semáforo final:** release verificada; nueve fixes de v2.2.9 ya presentes; un cambio de contenido upstream rechazado; 17 commits de `main` recomendados para una cola selectiva; un equivalente ya implementado por EXTRA. **No se ejecutó ninguna corrección. Se espera autorización del propietario.**

## 2. Alcance, método y cadena de evidencia

### 2.1. Qué se verificó y cómo

- Se comprobó primero el estado activo: rama `chatsy-development`, HEAD `c56b5f6bf95847653ad61431bbba9b88b3d5f35c`, sin cambios en `git diff` ni en el índice. Ya existía `?? docs/planning/` sin rastrear; no se tocó ni se usó como evidencia. El estado final fue el mismo.
- `git ls-remote` y la API REST de GitHub se usaron para resolver `refs/tags/v2.2.9`, `refs/tags/v2.2.8`, `refs/heads/main`, la release, PRs e Issues públicos. Las consultas se hicieron contra `CherryHQ/cherry-studio`; no se usó autenticación ni se escribió en GitHub.
- Para leer objetos remotos sin alterar refs ni objeto alguno del repositorio activo, se creó un **bare repository temporal fuera del proyecto**, con un archivo `objects/info/alternates` que solo lee el almacén de objetos local. Allí se hicieron los `fetch` de `v2.2.8`, `v2.2.9` y `main`. Todos los cálculos de historia, blobs, diffs y parches posteriores se ejecutaron en ese espejo temporal.
- Se usaron `git merge-base --all`, `git merge-base --is-ancestor`, `git rev-list --left-right --count`, `git rev-parse <rev>:<ruta>`, `git diff --numstat`, `git log`, `git show` y lectura directa de archivos del checkout activo. La comparación de blobs permite afirmar igualdad byte a byte del contenido fuente, no solo parecido del título del commit.
- Se leyeron los cuerpos de los PR/commits, los enlaces `Fixes/Closes/Refs`, las notas de release y las pruebas añadidas por upstream. También se consultó la [advisory oficial de Node.js para CVE-2026-143945](https://nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability) y las fichas oficiales de Electron [45.2.2](https://releases.electronjs.org/release/v45.2.2) y [45.8.2](https://releases.electronjs.org/release/v45.8.2).

### 2.2. Límites

- **No se ejecutaron pruebas, builds ni la aplicación.** La consigna prohíbe modificar el repositorio activo; incluso pruebas que escriben cachés o artefactos podrían contaminarlo. Los resultados de las pruebas que se citan son los publicados por upstream o por los informes de EXTRA; no son una reejecución independiente de DIESEL.
- La evidencia de afectación a CHATSY es estática y reproducible: historia Git, igualdad de blobs, lectura de la función y de sus consumidores. No se reprodujo cada fallo en tiempo de ejecución ni con credenciales reales.
- El upstream es móvil. La ventana de `main` queda congelada en **`627e0aa00f391341f9a0c273075c18f36e9691e7`**; al cierre de la auditoría `git ls-remote` seguía devolviendo ese mismo SHA y los tags no cambiaron. Commits posteriores a ese instante no están cubiertos.
- La revisión de los 210 commits de `main` fue un **cribado dirigido**: se leyeron todos los títulos, se inspeccionaron los cuerpos/parches de los candidatos de seguridad, privacidad, datos, proveedores, modelos, MCP y compatibilidad, y se comprobó la deriva de sus fuentes contra CHATSY. Los 191 restantes quedan inventariados en el anexo; no se certifica que sean inofensivos ni se revisó línea por línea cada refactor o feature.
- No se verificó la autenticidad binaria de cada asset de la release ni se descargaron instaladores. La verificación de publicación, tag, commit y notas se hizo por API oficial y Git.

## 3. Publicación oficial de Cherry Studio v2.2.9

| Dato | Resultado verificado |
| --- | --- |
| Repositorio | `CherryHQ/cherry-studio`, upstream público, no archivado |
| Release | id `489671953`; `tag_name=v2.2.9`; `name=v2.2.9` |
| Estado | `draft=false`, `prerelease=false`, publicada; `immutable=false` |
| Creación / publicación | `2026-12-20T03:11:01Z` / **`2026-12-20T03:50:04Z`** |
| Tag | `v2.2.9` → **`7ad25442d33eb358284edb2edba012f1143ef86c`** |
| Tipo de tag | Objeto Git de tipo `commit` (tag lightweight); `git ls-remote` no ofrece peeled distinto |
| Commit de destino | igual al tag: `7ad25442...`; padre único `2613b8a2...`; árbol `3f8ad0c6...` |
| Firma | commit SSH; GitHub `verification.verified=true`, `reason=valid`; payload con `parent 2613b8a2...` |
| Tag anterior | `v2.2.8` → `c7f224673d6e9e1e56344232308daee827d8091b`, lightweight, del 2026-12-10 |
| Delta publicado | `v2.2.8..v2.2.9`: 12 commits; desde el ancestro común `a722c29...`: 13 commits |
| Enlaces de control | [release](https://github.com/CherryHQ/cherry-studio/releases/tag/v2.2.9) · [commit](https://github.com/CherryHQ/cherry-studio/commit/7ad25442d33eb358284edb2edba012f1143ef86c) · [compare](https://github.com/CherryHQ/cherry-studio/compare/v2.2.8...v2.2.9) |

La API devolvió el cuerpo completo de las notas y los assets Windows x64/arm64, Linux x64/arm64 y macOS x64/arm64, además de `latest*.yml` y `release-history.json`. La existencia de esos assets y metadatos confirma una publicación de release, no solo un tag. El cuerpo enumera estas nueve categorías: chat sin modelo por defecto del asistente; paginación de carpetas de Nutstore; nombres Unicode de snapshots web; imagen obsoleta en Notas; foco Tab/Shift+Tab en el menú de tablas; búsqueda de comandos en turco; matemáticas `$$...$$` en tareas GFM; PDF sin media type en API Gateway; y reapertura del picker de avatar.

**Observación de gobierno de release:** el tag contiene un décimo cambio funcional que no figura en las notas: la exclusión de la bandera de Taiwán del selector de emojis (PR #29070), marcado por su propio autor como `release-note NONE`. Por tanto, las notas de v2.2.9 no son un inventario exhaustivo del diff. Para una futura actualización no debe confiarse solo en el changelog.

## 4. Ancestro común y geometría de la divergencia

### 4.1. Resultado

| Comparación | SHA | Fecha del commit | Significado |
| --- | --- | --- | --- |
| HEAD CHATSY | `c56b5f6bf95847653ad61431bbba9b88b3d5f35c` | 2026-12-20 09:26:35Z | `release(chatsy): v0.2.2 portable consolidation of hotfixes` |
| Ancestro común único HEAD ↔ v2.2.9 | **`a722c29d003a51549edc63793bd96150421f690c`** | 2026-12-10 04:42:31Z | `docs(website-docs): synchronize shared content (#27078)` |
| Sync de `main` incorporado por CHATSY | **`5b573a235dc05bee7df1015073331c403f454531`** | 2026-12-17 19:26:19Z | `refactor(plugins): align host peer dependencies and document ownership`; segundo padre del merge CHATSY `b9fe53ec59` |
| `upstream/main` observado | `627e0aa00f391341f9a0c273075c18f36e9691e7` | 2026-12-20 10:10:25Z | `fix(mcp): only pause active MCP event subscriptions to preserve pause reasons (#29158)` |

`git merge-base --all HEAD v2.2.9` devolvió solo `a722c29...`. `a722` no es ancestro de v2.2.9 por casualidad de rama: la cadena de la release desde ese punto es lineal y tiene 13 commits. Tampoco `5b573` es ancestro de v2.2.9 (`merge-base --is-ancestor` devuelve 1), aunque sí es ancestro de CHATSY y del `main` actual.

### 4.2. Conteos direccionales

| Extremos | Solo izquierda | Solo derecha | Lectura |
| --- | ---: | ---: | --- |
| `HEAD...v2.2.9` | 615 | 13 | CHATSY contiene toda la evolución de `main` desde `a722` más sus propios cambios; a la release solo le faltan incorporar los 13 commits de su rama |
| `HEAD...upstream/main` (corte) | 40 | 210 | CHATSY tiene 40 commits propios desde el sync; `main` avanzó 210 commits que CHATSY no tiene |
| `HEAD...5b573` | 40 | 0 | El último sync es ancestro directo de HEAD |

La conclusión operativa es doble: **contra v2.2.9 no se debe hacer un merge de la etiqueta** (arrastraría metadatos Cherry y la política de emojis, y retrocedería arquitectura); contra `main` tampoco procede un fast-forward. Se comparan parches concretos contra los blobs de CHATSY.

## 5. Auditoría de la línea de release v2.2.9 (13 commits)

### 5.1. Las nueve correcciones anunciadas: ALREADY FIXED

Todos los PR están cerrados y fusionados en `main`. La columna «original» es el commit de `main` del que se hizo cherry-pick, según el trailer del backport; se verificó que es ancestro de HEAD. En las ocho primeras filas, la columna «blob» es el prefijo del objeto Git de la fuente en `HEAD`, `v2.2.9` y el commit original: los tres coinciden. La novena fila es la excepción documentada de `UserProfileEditor`, donde EXTRA amplió la fuente pero preservó la lógica; su prueba es idéntica a la de release.

| Backport en el tag | Original en main | PR / Issue / motivación | Defecto y archivos | Evidencia en c56 y clasificación |
| --- | --- | --- | --- | --- |
| `fd9d13e3ae` | `ce773e50e2` | [#27099](https://github.com/CherryHQ/cherry-studio/pull/27099) · [#27088](https://github.com/CherryHQ/cherry-studio/issues/27088), QA bot, `bug/p3` | Bajo `tr-TR`, `'İtalik'.toLowerCase()` deja `i` + U+0307, que `toLocaleLowerCase('tr')` no colapsa; `filterCommands()` no encontraba el comando. `RichEditor/command.ts` | blob `78f284f605`; prueba `commandSuggestion.test.ts` idéntica. **ALREADY FIXED** |
| `984e6e0e54` | `0f4f36e44c` | [#27227](https://github.com/CherryHQ/cherry-studio/pull/27227), sin issue; auditoría tras #27190 | `response.headers['link']` sobre `Headers` de Fetch siempre era `undefined`; Nutstore se quedaba en la primera página. `NutstoreService.ts`, `getDirectoryContents()` | blob `a6bd5b9ae2`; prueba de paginación idéntica. **ALREADY FIXED** |
| `e32397f409` | `0fb2f62a78` | [#25825](https://github.com/CherryHQ/cherry-studio/pull/25825), sin issue; hallado por inspección | `.slice(0, 80)` podía partir un par sustituto; nombre y título de snapshot con reemplazo o filename roto. `urlSnapshot.ts`, `deriveUrlSnapshotTitle/Slug`, `preferredTitle` | blobs `b75944189e`; pruebas Unicode idénticas. **ALREADY FIXED** |
| `cfba1d77a7` | `4d3b07d691` | [#26940](https://github.com/CherryHQ/cherry-studio/pull/26940) · [#26935](https://github.com/CherryHQ/cherry-studio/issues/26935), QA, `bug/p2` | Radix atrapaba Tab/Shift+Tab en el menú de tabla de Notas; no se podía salir con teclado. `ActionMenu.tsx`, `focusTabbableOutsideMenu`, `handleKeyDown` | blob `fb2be3dfb2`; pruebas de foco idénticas. **ALREADY FIXED** |
| `3d56e66c2f` | `1f5a4ad87e` | [#27167](https://github.com/CherryHQ/cherry-studio/pull/27167); referencia #26510, sin `Fixes` directo | La regex de ítem GFM solo aceptaba `[ ]`/`[x]`; una fórmula `$$...$$` de una línea tras `[X]` o tab no se renderizaba como display math. `remarkLatexMath.ts`, `isDollarDisplayMath` | blob `08eec1e470`; pruebas idénticas. **ALREADY FIXED** |
| `178110b80b` | `df8368e8b2` | [#27333](https://github.com/CherryHQ/cherry-studio/pull/27333), sin issue propio; seguimiento de #27262/#26228 | PDF en `file_data` con data URL `data:;base64,...` quedaba con media type vacío y el convertidor Chat Completions fallaba HTTP 500. `OpenAiMessageConverter.ts`, `hasBase64PdfHeader` | blob `7b1bbf6f07`; pruebas de PDF idénticas. **ALREADY FIXED** |
| `6e0c52357f` | `7dd2609950` | [#27485](https://github.com/CherryHQ/cherry-studio/pull/27485), sin issue; contribución | `convertFileToBase64` pendiente tras cerrar o reemplazar la selección podía insertar la imagen vieja y cerrar un diálogo reabierto. `ImageUploader.tsx`, `activeRead`, `useLayoutEffect` | blob `596cb4578c`; prueba de cancelación idéntica. **ALREADY FIXED** |
| `ff7a6e39ed` | `9c04e7b5d3` | [#27775](https://github.com/CherryHQ/cherry-studio/pull/27775) · [#27767](https://github.com/CherryHQ/cherry-studio/issues/27767), usuario, `bug/p2` | Asistente con `modelId=null` lanzaba «has no model configured» aunque el compositor tuviera modelo explícito. `resolveAssistantModelId(..., fallbackModelId)` y `PersistentChatContextProvider.prepareDispatch` | blobs `57405f6912` y `ffc8e7c1d3`; pruebas de regresión y fan-out idénticas. **ALREADY FIXED** |
| `2613b8a2aa` | `5bf67596c5` | [#28175](https://github.com/CherryHQ/cherry-studio/pull/28175) · [#28173](https://github.com/CherryHQ/cherry-studio/issues/28173), feedback interno, Windows 11 | Al reabrir el picker de emoji del avatar, el menú en cierre recuperaba el foco y el popover se cerraba. `UserProfileEditor.tsx`, `onCloseAutoFocus` | El original es ancestro de HEAD; EXTRA amplió el perfil y **conservó** el `setEmojiPickerOpen(true)` dentro de `onCloseAutoFocus` (`UserProfileEditor.tsx:224-230`). El archivo de prueba es idéntico al de release e incluye reapertura y foco. **ALREADY FIXED / preservado por EXTRA** |

No se encontró ningún defecto funcional de estas nueve correcciones que siga abierto en CHATSY. No hay que «volver a portar» estos parches ni crear tareas duplicadas para EXTRA.

### 5.2. Cambio de producto omitido en las notas: REJECT

**`d911b62e3969e604a4098ce423b4998182f29d6f`** — `fix(renderer): backport selection fix for v2.2.9`, cherry-pick de **`f3b9324fd63a161e039816c209a8ff4c7d2773bd`**, [PR #29070](https://github.com/CherryHQ/cherry-studio/pull/29070), fusionado el 2026-12-20 03:00:21 UTC. No tiene Issue ni motivación técnica enlazada: el PR dice `Fixes: N/A`, `Links to places where the discussion took place: N/A`. El diff define `BLOCKED_EMOJI_IDS = [nativeEmojiToUnified('🇹🇼')]` y filtra ese emoji de catálogos localizados y del catálogo empaquetado, también durante el fallback; su propia nota de release es `Removed the emoji flag from the app’s emoji selectors.` El backport no lo incluye en las notas de v2.2.9.

- **Evidencia de afectación:** CHATSY no contiene ese filtro. `EmojiPicker/emojiData.ts:99-108` solo descarta por categoría y `EmojiPickerContent.tsx:98,134-140` solo oculta emojis ZWJ no soportados. El blob de HEAD `cf69041d9d` difiere del de release `61625b0c6c` únicamente por los cambios propios de idiomas; el comportamiento upstream no está presente.
- **Dictamen:** **REJECT** como «corrección». No repara un fallo de seguridad, privacidad, datos ni compatibilidad: cambia la oferta de contenido de una aplicación independiente. Adoptarlo exigiría una decisión explícita de producto, fuera de esta auditoría y del congelamiento de v1.0.0. No entra en la cola.
- **Riesgo de arrastrarlo:** modifica resultados de búsqueda, recientes, avatares e iconos de espacio de trabajo y es un cambio cultural/político no justificado por tecnología. Si el propietario algún día quisiera alinearse con la política de Cherry, debe tratarse como misión de producto separada con pruebas de i18n y consentimiento; no como hotfix.

### 5.3. Metadatos de release: no incorporar

| Commit | Contenido | Clasificación y motivo |
| --- | --- | --- |
| `c7f224673d` | `chore(release): prepare v2.2.8`; versión, manifiesto, historial y notas de Cherry | **REJECT** para CHATSY: es metadata de la versión 2.2.8 de otro producto; pisaría identidad/versión propia |
| `31021f0aac` | `chore(release): prepare v2.2.9`; versión 2.2.9, manifiesto, historial y notas Cherry | **REJECT** para CHATSY: versión propia 0.2.2 y `CHATSY_UPSTREAM_VERSION=2.2.8`; no se cambia por una release no fusionada |
| `7ad25442d3` | `chore(release): document v2.2.9 backports`; solo `electron-builder.yml` y `release-history.json` | **REJECT** como cambio de código; se leyó como evidencia de notas, no se incorpora |

## 6. Cambios posteriores al último sync en `upstream/main` — cola recomendada para EXTRA

**Advertencia de alcance:** ninguno de estos 17 commits forma parte de la etiqueta v2.2.9 ni fue heredado por CHATSY. Pertenecen a `main` observado en `627e0aa00f`; algunos se fusionaron incluso después de publicarse v2.2.9. No son una «actualización a v2.2.9»: son backports selectivos desde main, con evidencia propia. Sus PR están cerrados/fusionados salvo donde se indique; la evidencia de pruebas es la publicada por upstream. Los números de prioridad son de esta auditoría: **P1 alta**, **P2 media**, **P3 baja**.

### U-01 — Actualizar el toolchain Node.js a 26.15.1 por CVE crítico

- **Commit / PR upstream:** `7099afc00138e7779d56127a05f3125fc47042af`, PR [#28645](https://github.com/CherryHQ/cherry-studio/pull/28645), fusionado el 2026-12-18. No hay Issue de usuario; cita la vulnerabilidad upstream.
- **Problema:** Node.js 26 hasta 26.15.0 contiene corrupción de memoria en `JSON.parse()` de V8 14.6 (CVE-2026-143945, CVSS 9.8). La advisory oficial dice que un fallo de parseo puede dejar memoria corrupta aunque se capture la excepción, causar crash y, bajo condiciones demostradas, ejecución remota de código. 26.15.1 es la primera versión corregida de la línea 26; Node 24 y 22 no están afectados según la advisory. Upstream actualiza `.node-version`, `.nvmrc` y el mínimo de `engines.node`.
- **Evidencia de afectación a CHATSY:** `.node-version:1` y `.nvmrc:1` contienen `26.15.0`; `package.json` declara `engines.node =>=26.15.0 <27` y el informe de release v0.2.2 registró Node 26.15.0 para el build. Son los pines que usarían desarrollo, CI y empaquetado. La sesión de auditoría, en cambio, ejecutó `node --version` y obtuvo `v24.24.0` (no afectado por esta CVE); no se pudo verificar el Node de cada job histórico. Electron 45.2.2 empaqueta Node 24.22.2, también fuera de las líneas afectadas por la advisory. El riesgo confirmado es de **herramientas de desarrollo/CI/build**, no se demostró RCE en la app empaquetada.
- **Archivos / funciones afectados:** `.node-version`, `.nvmrc`, `package.json` (`engines.node`); cualquier CI que instale el pin. No hay función de aplicación que modificar.
- **Dependencias necesarias:** instalar Node 26.15.1 o posterior dentro de la línea 26 y reiniciar procesos; actualizar cachés de CI. No cambia dependencias npm ni el lockfile. Electron no se actualiza con este commit.
- **Solución técnica recomendada:** aplicar exactamente los tres cambios de versión del commit, manteniendo `<27`. Validar el toolchain en un entorno limpio y regenerar solo artefactos propios con autorización. No copiar el cambio de versión de la app Cherry.
- **Riesgos de integración:** bajo; es un patch de runtime. Un desarrollador con 26.15.0 quedará por debajo del mínimo. Puede requerir reinstalar el runtime en los equipos/CI, pero no toca formato de datos, vault, perfil, red ni empaquetado lógico. No se debe saltar a Node 27 para evitar incompatibilidades de engine.
- **Pruebas de aceptación:** `node -v` = `v26.15.1` o posterior 26.x en dev/CI; `pnpm install --frozen-lockfile`; typecheck, lint y pruebas dirigidas de main; build de producción y smoke del portable extraído en perfil aislado. Confirmar que ningún job siga usando 26.15.0. No se exige validar el CVE con un exploit.
- **Prioridad y justificación:** **P1 — seguridad de cadena de herramientas.** CVSS crítico, parche económico y sin cambio de arquitectura. Es primera en la cola por seguridad, aunque su exposición sea de build/dev y no de usuario final.

### U-02 — Enmascarar credenciales en texto libre dentro del transporte de logs

- **Commit / PR upstream:** `697ede0999ee26006fc67688302670240b10332b`, PR [#29003](https://github.com/CherryHQ/cherry-studio/pull/29003), fusionado el 2026-12-19. Sin Issue enlazado; auditoría interna.
- **Problema:** el logger ya redactaba claves por nombre de propiedad, pero no todos los strings libres. Una API key pegada en un mensaje, un error, un stack o un campo de texto podía persistir en disco. El PR añade `AIza…` (Google) y JWT a los patrones, un reemplazo por función y `maskSecretTokens()`: conserva forma diagnóstica (dos primeros/cuatro últimos caracteres), esquema Bearer/Basic y nombre de clave en `clave=valor`; un PEM se elimina entero. Se aplica a mensaje, meta, errores, stack, código y razón.
- **Evidencia de afectación a CHATSY:** `src/shared/utils/redaction.ts` es byte a byte igual al padre del commit: no tiene `maskSecretTokens`, ni los patrones Google/JWT, ni reemplazo por función. `src/main/core/logger/LoggerService.ts:54-90,314-327` sí tiene una mitigación previa de EXTRA: `isSensitiveKey(key)` oculta el valor de propiedades con nombres sensibles. Esa mitigación es real pero parcial; no recorre strings libres ni stacks con la nueva máscara. Por ello el problema residual afecta a CHATSY y la solución debe integrarse sin perder el cambio de EXTRA.
- **Archivos / funciones afectados:** `src/shared/utils/redaction.ts` (`SECRET_TOKEN_PATTERNS`, `redactSecretTokens`, nuevos `maskSecretTokens`, `maskRecognizedToken`); `src/main/core/logger/LoggerService.ts` (`safeText`, `safeErrorText`, `toSafeError`, `sanitizeLogValue`, construcción de `fileMessage`). Pruebas: `src/main/core/logger/__tests__/LoggerService.test.ts`, `src/shared/utils/__tests__/redaction.test.ts`.
- **Dependencias necesarias:** ninguna dependencia nueva. Adaptación textual: conservar el import `isSensitiveKey` y la rama `isSensitiveKey(key) ? REDACTED : sanitizeLogValue(...)` que EXTRA añadió. Upstream solo trae `redactSecretText` en ese import.
- **Solución técnica recomendada:** portar los patrones y helpers puros; envolver con `safeText()` todas las rutas de error; en `sanitizeLogValue`, devolver `maskSecretTokens(value)` cuando el valor sea string antes de recorrer objetos; sanear `message` desde el inicio. Mantener los campos sensibles de EXTRA en `<redacted>`. Portar las pruebas de ambos archivos y añadir una que verifique que la rama de clave de EXTRA sigue vigente.
- **Riesgos de integración:** los patrones compartidos se usan también fuera del logger; un patrón demasiado amplio podría ocultar texto legítimo. La máscara solo reconoce formatos conocidos: secretos arbitrarios (por ejemplo claves S3/WebDAV de 40 caracteres sin prefijo) pueden seguir sin detectarse, y los dos/cuatro caracteres visibles son deliberados. No debe presentarse como DLP completo. Los tests deben cubrir `$` en valores para evitar sustitución indeseada. No hay cambio de esquema ni de red.
- **Pruebas de aceptación:** con tokens ficticios, el archivo de log no contiene el valor completo en mensaje, meta string, `Error.message`, stack ni campos anidados; sí queda la forma enmascarada. Cubrir Google, JWT, OpenAI `sk-`, Anthropic, Bearer/Basic, `clave=valor`, PEM y token corto. Verificar que el objeto con `apiKey`, `authorization`, etc. sigue produciendo `<redacted>` por la vía de EXTRA. Confirmar que texto normal no cambia. No usar credenciales reales en las pruebas.
- **Prioridad y justificación:** **P1 — privacidad.** Los logs sobreviven a la sesión y pueden acabar en respaldos o diagnósticos; cerrar la fuga en texto libre es barato y de bajo riesgo funcional.

### U-03 — Cadena de integridad y privacidad del replay de media de herramientas

Los cinco commits siguientes son una **serie ordenada**, no cinco parches independientes. El primero (`82636`) parte de un árbol de producción idéntico al de CHATSY HEAD; el segundo (`db084`) también; los tres finales modifican funciones creadas o ampliadas por los anteriores. Se verificó que los únicos commits de `main` en tocar estos archivos entre la base y el último son, en este orden: `82636 → db084 → d20d → bfcb → 3b568`. Aplicar solo el último produciría conflictos y podría dejar regresiones intermedias. La unidad completa se justifica por la fuga de metadatos internos que cierran `bfcb` y `3b568`; por eso hereda prioridad P1.

#### U-03a — Hidratar imágenes persistidas de herramientas para modelos de visión en cables OpenAI/Ollama

- **Commit / PR upstream:** `82636ddcc5c026d13e31f72acdef245dd0409f54`, PR [#28606](https://github.com/CherryHQ/cherry-studio/pull/28606), fusionado el 2026-12-18. Sin Issue; hallado al auditar #28197.
- **Problema:** para OpenAI, OpenAI-compatible y Ollama, `toolResultCaps` puede ser `NO_MEDIA` aunque el modelo sea de visión. `toModelMessages()` pasaba esos caps a la hidratación de `image_ref` persistidos; no se hidrataban y el modelo recibía «the model cannot see this content» en vez de la imagen. El arreglo calcula `hydrationCaps.image = effectiveToolCaps.image || modelCaps.image`, deja audio/video bajo los caps efectivos y normaliza salidas de herramientas no vinculadas antes de enrutar la media.
- **Evidencia de afectación a CHATSY:** los blobs de `messageCapabilities.ts` y `messageRules.ts` en HEAD son idénticos a los del padre de este commit. CHATSY ya contiene la externalización `image_ref` previa (#28197). En `src/main/ai/messages/messageRules.ts:623-633`, `effectiveToolCaps` se pasa sin combinar con `modelCaps`; no existe `normalizeUnformattedToolMediaOutputs`. El fallo es de lógica compartida y no depende de una plataforma.
- **Archivos / funciones afectados:** `messageRules.ts` → `toModelMessages()`; `messageCapabilities.ts` → nuevos `normalizeUnformattedToolMediaOutputs()`, `toContentItemFromUnformattedBlock()`, `unwrapRecognizedMediaNode()`, `isObjectRecord()` y helpers de esquemas de media. El commit añade las pruebas de regresión en `src/main/ai/contextBuild/__tests__/toolMediaStore.test.ts`; los commits posteriores de la serie amplían también `messages/__tests__/messageCapabilities.test.ts`.
- **Dependencias necesarias:** ninguna nueva; parte exactamente del estado de CHATSY. Es prerrequisito de U-03c/d/e. No aplicar en un hotfix parcial si el propietario aprueba la cadena completa, salvo que se documente que faltan las protecciones posteriores.
- **Solución técnica recomendada:** portar el commit completo con sus pruebas. Revisar que `routeToolResultMedia` siga recibiendo `modelCaps` y `effectiveToolCaps` correctos, y que la normalización de salidas `json` no altere resultados con herramientas todavía vinculadas.
- **Riesgos de integración:** toca el camino común de todos los proveedores; una normalización demasiado amplia puede cambiar el formato de salida de herramientas históricas. El commit restringe la conversión a resultados `json` con media reconocida y conserva texto. Es imprescindible ejecutar también los tests de consumidores de retry multimodal y no solo los tres archivos modificados.
- **Pruebas de aceptación:** un modelo de visión OpenAI/Ollama con `toolResultCaps` sin imagen recibe la imagen persistida en el turno siguiente; un modelo sin visión no la recibe ni gana la capacidad; audio/video respetan los caps efectivos. Follow-up de herramienta no vinculada con `image-data`/`image_ref` no envía base64 crudo ni JSON de envelope; el presupuesto de media se aplica. Conservar los casos existentes de proveedores con soporte nativo de imagen en tool result.
- **Prioridad y justificación:** **P1 dentro de U-03 por dependencia y privacidad de la cadena**; intrínsecamente es P2 de proveedores/modelos. Sin este commit no se pueden aplicar de forma limpia las protecciones de privacidad de U-03d/e.

#### U-03b — Presupuesto de media correcto en bucles de herramientas multi-paso

- **Commit / PR upstream:** `db0845ea7e7317b375a2028fa375ff21d9be5537`, PR [#28643](https://github.com/CherryHQ/cherry-studio/pull/28643), fusionado el 2026-12-18. Sin Issue; auditoría de #28197.
- **Problema:** `resolveProtectedMessageIndex()` calculaba `min(lastAssistant + 1, lastUser)`. Si el mensaje inicial era `user` y seguían `assistant → tool/toolResult`, `lastUser` quedaba en 0: todo el historial se trataba como turno actual, no se reducían imágenes históricas ni se podaba el presupuesto. Ante 413/400, el retry borraba la imagen más grande del turno actual en vez de comprimir el historial. `piDurable` tenía una copia duplicada del mismo cálculo.
- **Evidencia de afectación a CHATSY:** ambos archivos fuente son idénticos a los del padre del commit. `src/main/ai/messages/outboundMediaBudget.ts:345` contiene la fórmula antigua; `src/main/ai/runtime/piDurable/durableMediaExtension.ts:268-274` replica el helper y lo usa en la línea 306. No hay diferencia de plataforma.
- **Archivos / funciones afectados:** `outboundMediaBudget.ts` → `resolveProtectedMessageIndex()`; `durableMediaExtension.ts` → eliminar `resolvePiProtectedMessageIndex()` y usar el helper compartido en `projectPiDurableRequestMessages()`. Pruebas de outbound media, `reactiveMediaRetry` y pi-durable según el commit.
- **Dependencias necesarias:** ninguna dependencia nueva; el parche es exacto sobre el estado base. Se mantiene después de U-03a para que la serie coincida con el orden de `main`.
- **Solución técnica recomendada:** si el último `assistant` no es el último mensaje, devolver `lastAssistant + 1`; solo si la historia termina en `assistant` caer a `lastUser`/último índice. Reutilizar una única función en ambos caminos. No tocar presupuestos, tamaños ni persistencia.
- **Riesgos de integración:** cambia qué imágenes se consideran históricas en bucles de agente; podría aumentar la compresión de adjuntos antiguos (deseado) y debe verificarse que no afecta al turno actual. La prueba debe cubrir tanto el wire AI SDK como pi-durable para evitar que la copia vuelva a divergir.
- **Pruebas de aceptación:** con mensaje inicial `user`, varios pasos y luego `tool/toolResult`, las imágenes de pasos anteriores se reducen/podan y las del paso actual quedan intactas; con historia terminada en `assistant` se conserva el fallback a `lastUser`; ante 413 y 400 por cantidad de imágenes, `reactiveMediaRetry` reduce primero el historial y no descarta la imagen más nueva. Mantener los tests existentes de presupuesto.
- **Prioridad y justificación:** **P2 — estabilidad/proveedores**, incluido como habilitante de la serie P1 U-03. Evita fallos 413/400 evitables y pérdida de calidad de adjuntos en agentes multi-paso.

#### U-03c — Conservar `structuredContent` al reproducir resultados de herramienta no vinculada con media

- **Commit / PR upstream:** `d20d68e14ee10737efd44e45d2a47dc31ab7d627`, PR [#28905](https://github.com/CherryHQ/cherry-studio/pull/28905), fusionado el 2026-12-19. Issue [#28898](https://github.com/CherryHQ/cherry-studio/issues/28898).
- **Problema:** tras U-03a, `normalizeUnformattedToolMediaOutputs()` tomaba solo `rawValue.content`. En un resultado MCP reproducido sin la herramienta en `tools`, la imagen llegaba pero se perdían `structuredContent` y campos de negocio hermanos (p. ej. un `inventoryId`). El arreglo reutiliza `mcpModelContent()` y conserva esos campos, ignorando el envelope interno.
- **Evidencia de afectación a CHATSY:** el estado de CHATSY es el padre de U-03a; no tiene la función de normalización. Al incorporar U-03a sin este commit se introduciría la pérdida descrita. `src/main/ai/mcp/toolResult.ts` ya existe en CHATSY por ser parte de la base; no se requiere un módulo nuevo. El commit se apoya en U-03a y produce el estado que espera el siguiente.
- **Archivos / funciones afectados:** `messageCapabilities.ts` → `unformattedMediaContent()`, `IGNORED_UNFORMATTED_ENVELOPE_KEYS`, integración en `normalizeUnformattedToolMediaOutputs()`; pruebas `toolMediaStore` y `messageCapabilities`.
- **Dependencias necesarias:** **U-03a obligatorio**. En la serie ordenada se aplica después de U-03b, que ya forma parte de la misma foto de archivos. Sin U-03a no existe la función que este commit repara.
- **Solución técnica recomendada:** portar el diff después de los dos anteriores. Mantener la lista de claves internas ignoradas y la deduplicación de `mcpModelContent()`; no sustituirla por una whitelist que rompa herramientas no MCP.
- **Riesgos de integración:** la lista de claves ignoradas es finita; campos internos con otros nombres pueden seguir serializándose. Es una decisión declarada upstream. La normalización solo debe ocurrir cuando hay media reconocida; resultados JSON textuales sin media deben quedar igual. No cambia DB ni herramientas vinculadas.
- **Pruebas de aceptación:** resultado MCP no vinculado con imagen + `structuredContent` llega al modelo con la imagen y el campo de negocio; `_meta`, `metadata`, `isError`, `content` crudo e `image_ref` no se filtran; campos extra de herramientas no estándar se conservan; resultados sin media y herramientas vinculadas mantienen su forma.
- **Prioridad y justificación:** **P2 — MCP/proveedores**, habilitante de la protección de privacidad posterior. Evita pérdida silenciosa de datos funcionales de MCP.

#### U-03d — Aviso de media persistida ilegible en vez de filtrar la referencia interna

- **Commit / PR upstream:** `bfcb0e4ea9a0e3d70c9488ff2da2bd6a890725fe`, PR [#29005](https://github.com/CherryHQ/cherry-studio/pull/29005), fusionado el 2026-12-20. Issue [#28899](https://github.com/CherryHQ/cherry-studio/issues/28899).
- **Problema:** si el archivo respaldado de un `image_ref`/`audio_ref`/`video_ref` faltaba o no podía leerse, `hydratePersistedToolMediaForModel()` capturaba la excepción y devolvía el bloque crudo. En herramientas no vinculadas, ese objeto con `fileEntryId`, mime, dimensiones y otra metadata interna llegaba al proveedor como JSON; en las vinculadas se perdía la explicación útil. El arreglo devuelve un placeholder de texto, conserva hermanos legibles y no modifica el registro persistido.
- **Evidencia de afectación a CHATSY:** `messageRules.ts:546-548` contiene exactamente el `catch { return block }` señalado. CHATSY ya persiste `image_ref` (base anterior al sync). No existe `formatUnavailableMediaPlaceholder` en su `outboundMediaBudget.ts`. Requiere la cadena anterior para que el resultado sea consistente.
- **Archivos / funciones afectados:** `messageRules.ts` → rama `catch` de `hydratePersistedToolMediaForModel()`; `outboundMediaBudget.ts` → nuevo `formatUnavailableMediaPlaceholder()`; pruebas `toolMediaStore` y `outboundMediaBudget`.
- **Dependencias necesarias:** **U-03a y U-03c** (y el estado acumulado de U-03b para aplicar la serie sin conflictos). Sin la normalización de U-03a/c, el placeholder puede no ser suficiente para resultados no vinculados.
- **Solución técnica recomendada:** portar el placeholder y la rama de error. **Adaptación de privacidad recomendada:** upstream incluye opcionalmente nombre y `sourcePath` original en el texto que se envía al modelo. Para CHATSY, omitir la ruta absoluta local o reducirla a basename; no enviar `fileEntryId` ni detalles de excepción. Mantener en el registro local el dato intacto para que al restaurar el archivo vuelva la imagen. Pruebas propias deben afirmar ausencia de ruta absoluta, no copiar la expectativa upstream que la incluya.
- **Riesgos de integración:** el placeholder es visible por el modelo y puede contener nombre de archivo sensible; por eso la adaptación anterior. Si el archivo reaparece, la reproducción debe volver a hidratar. Solo aplica a media persistida; no cambiar el comportamiento de modelos sin visión. No hay migración.
- **Pruebas de aceptación:** borrar/mover un archivo respaldado y hacer follow-up con modelo de visión produce un aviso textual comprensible, sin JSON de `image_ref` ni `fileEntryId`; las imágenes legibles hermanas siguen llegando; la fila DB original no se muta; al restaurar el archivo se vuelve a enviar la imagen; no se expone ruta absoluta ni stack.
- **Prioridad y justificación:** **P1 — privacidad/MCP** dentro de U-03. Cierra una fuga de identificadores internos y mejora el diagnóstico de adjuntos faltantes.

#### U-03e — Eliminar el envelope interno en replays de herramientas no vinculadas a modelos solo texto

- **Commit / PR upstream:** `3b5680ad96a61861bc7e12f948e5ef210ef8820e`, PR [#29148](https://github.com/CherryHQ/cherry-studio/pull/29148), fusionado el 2026-12-20. Issue [#29122](https://github.com/CherryHQ/cherry-studio/issues/29122).
- **Problema:** AI SDK no ejecuta `toModelOutput()` si la herramienta histórica ya no está en `tools` y emite `output.type='json'`. En un replay a modelo sin visión, la media se omitía pero el JSON aún llevaba `_meta`, `image_ref` (`fileEntryId`, bytes…), `metadata` e `isError`. El arreglo normaliza también referencias persistidas y placeholders de hidratación, no solo media inline; conserva `structuredContent` y campos de negocio, y elimina solo claves internas conocidas.
- **Evidencia de afectación a CHATSY:** el estado base no contiene `normalizeUnformattedToolMediaOutputs`; `messageRules.ts:624-633` convierte e inmediatamente enruta media sin normalización de envelopes no vinculados. La fuga es plausible por el mismo camino descrito por el PR, pero la función exacta llega con U-03a y las correcciones asociadas con U-03c/d; por eso no se declara un cherry-pick independiente. `git diff --numstat` muestra 113 líneas de deriva en `messageCapabilities.ts` y 33 en `messageRules.ts` contra el padre del arreglo upstream, explicadas por los cuatro commits previos de la serie.
- **Archivos / funciones afectados:** `messageCapabilities.ts` → `normalizeUnformattedToolMediaOutputs(messages, normalizedMediaToolCallIds?)`, rama `unformattedMediaContent()`; `messageRules.ts` → `hydratePersistedToolMediaForModel()` devuelve también `transformedToolCallIds`, y `toModelMessages()` lo pasa a la normalización. Pruebas en `messageCapabilities.test.ts` y `toolMediaStore.test.ts`.
- **Dependencias necesarias:** **U-03a, U-03b, U-03c y U-03d** en ese orden. No hay paquetes nuevos. No aplicar aislado: el padre inmediato ya tiene las funciones que CHATSY no posee.
- **Solución técnica recomendada:** incorporar la serie completa y luego este commit; conservar el filtro de envelope y la proyección de `structuredContent` de U-03c. No rehidratar para modelos sin visión. Después de aplicar todo, ejecutar las pruebas de los cinco commits y las de consumidores (`messageRules`, `toolMediaStore`, `reactiveMediaRetry`, `mcpModelContent`).
- **Riesgos de integración:** cambia el contrato de salidas JSON de herramientas no vinculadas; podría eliminar campos internos que alguna herramienta no estándar esperaba que el modelo viera. Upstream acepta conservar campos de negocio de nivel superior y solo excluye claves conocidas; documentarlo. La trazabilidad por `toolCallId` es necesaria; no usar una heurística global por forma del objeto. Verificar la serialización final en los cables OpenAI-compatible y Anthropic, no solo el objeto intermedio.
- **Pruebas de aceptación:** para herramienta no vinculada y modelo de texto, el request serializado no contiene `_meta`, `metadata`, `isError`, `image_ref`, `fileEntryId` ni base64; sí conserva texto, `structuredContent` y campos de negocio. Un modelo de visión sigue recibiendo la imagen; herramientas vinculadas y resultados solo texto no cambian; placeholders de hidratación degradada se normalizan por `toolCallId`; la DB no se modifica. Repetir con audios/videos si están presentes.
- **Prioridad y justificación:** **P1 — privacidad**. Envía metadatos internos y referencias de archivos a un tercero (proveedor del modelo) sin necesidad; es exactamente la clase de fuga que la política CHATSY debe evitar.

### U-04 — Cuarentenar el staging de restauración ante un journal corrupto, sin destruir la copia de la base viva

- **Commit / PR upstream:** `bdb378de87acfe80a37db887195fa8f9ed885218`, PR [#29023](https://github.com/CherryHQ/cherry-studio/pull/29023), fusionado el 2026-12-19. Sin Issue; auditoría interna `N6-F1/V6`.
- **Problema:** el journal de restauración se escribe atómicamente, pero ante un fallo independiente que lo haga ilegible, `quarantineCorruptJournal()` renombraba el journal y luego ejecutaba `rmSync(restore-staging, recursive)`. Ese árbol contiene `restore-staging/<restoreId>/aside/cherrystudio.sqlite`, la única copia de la base viva cuando un crash dejó la base principal ausente. El resultado podía ser arrancar con base vacía y haber destruido el undo. El arreglo renombra el staging a `restore-staging.corrupt-<epoch>` con `renameDurable` (reintentos para locks de Windows), no borra si falla el rename y hace que `dataReset.shouldWipe()` elimine esos cuarentenados solo con el patrón numérico anclado.
- **Evidencia de afectación a CHATSY:** `src/main/data/db/restore/restorePromotion.ts` es idéntico al padre del commit; en `:618-629` están el rename del journal y el `fs.rmSync(...restore-staging..., {recursive:true,force:true})`. `src/main/services/dataReset.ts:433` solo hace `USER_DATA_WIPE.includes(entry)`. CHATSY conserva el flujo de restauración de base y usa el mismo `dataReset`. La deriva de `dataReset.ts` frente al padre son únicamente siete mensajes visibles rebrandeados a CHATSY; no cambia la lógica.
- **Archivos / funciones afectados:** `restorePromotion.ts` → `quarantineCorruptJournal()`, uso de `renameDurable()`; `dataReset.ts` → `shouldWipe()` exportada y nueva regex de cuarentenas; pruebas `restorePromotion.test.ts`, `dataReset.paths.test.ts`, `dataReset.test.ts`.
- **Dependencias necesarias:** ninguna nueva. Clasificación **ADAPT** por el conflicto textual con los mensajes de marca de EXTRA; no se deben revertir esos textos. No hay migración ni cambio de esquema del journal.
- **Solución técnica recomendada:** portar la lógica y pruebas; conservar todas las cadenas CHATSY de `dataReset.ts`. Aplicar el rename atómico al staging; si falla, no borrar y registrar el error. Mantener el journal corrupto aparte y añadir solo la regex de wipe de cuarentenas, no un borrado genérico.
- **Riesgos de integración:** los directorios `restore-staging.corrupt-*` no tienen garbage collection hasta un Reset App Data; consumen espacio y contienen datos sensibles. Documentarlo en privacidad/operación. Si el rename del staging falla, el árbol canónico permanece, pero el journal ya no está: nada lo presenta como restauración pendiente. No añadir borrado automático sin cifrado/consentimiento. La rareza del caso no reduce el impacto: pérdida total silenciosa.
- **Pruebas de aceptación:** journal corrupto + staging existente → ambos quedan en ubicaciones `.corrupt-<epoch>` y el aside sigue siendo una base SQLite recuperable; journal corrupto sin staging no falla; rename de staging fallido deja el árbol en su sitio y no llama `rmSync`; un `restore-staging.corrupt-123` sí se limpia en Reset, pero un nombre de usuario parecido no; los textos de marca CHATSY no cambian. Idealmente, reabrir la copia cuarentenada en una prueba de recuperación manual.
- **Prioridad y justificación:** **P1 — integridad de datos.** Probabilidad baja, consecuencia catastrófica e irreversible; el parche es pequeño y preserva datos en vez de eliminarlos.

### U-05 — Ordenar la retención de respaldos por el timestamp del nombre de archivo

- **Commit / PR upstream:** `dfa9b9e0f42ece3e82698cf8047f549f093b455a`, PR [#29022](https://github.com/CherryHQ/cherry-studio/pull/29022), fusionado el 2026-12-19. Sin Issue; auditoría interna `N3/V3`.
- **Problema:** `cleanupOldBackups()` reutilizaba la lista ordenada por `mtime` de la UI y borraba `files.slice(maxBackups)`. Un `mtime` alterado por copia, reloj, futuro, empate en el mismo milisegundo o symlink podía hacer que se borrara el respaldo cuyo nombre indica que es el más nuevo. El arreglo ordena por timestamp del nombre (14 dígitos de segundos normalizados a 17), desempata por `mtime` y luego nombre; `listLocalBackupFiles()` usa `lstat`, excluye symlinks y omite con log una entrada ilegible en vez de tumbar el listado. Aplica a retención local, WebDAV y S3.
- **Evidencia de afectación a CHATSY:** `src/main/services/LegacyBackupManager.ts:304-324` conserva `cleanupOldBackups()` y el `slice(maxBackups)` sin orden por nombre; `:1955` usa `fs.stat(filePath)`. El archivo difiere del padre solo en mensajes visibles ya rebrandeados por EXTRA (siete líneas), no en la lógica de retención. La exposición existe si el usuario activa retención (`max_backups` por defecto es 0); el daño es pérdida del respaldo más nuevo.
- **Archivos / funciones afectados:** `LegacyBackupManager.ts` → `cleanupOldBackups()`, `listLocalBackupFiles()`; nueva prueba `LegacyBackupManager.retention.test.ts`.
- **Dependencias necesarias:** ninguna nueva. Clasificación **ADAPT** por los mismos conflictos de marca; conservar los textos CHATSY y no copiar el archivo de prueba como reemplazo ciego.
- **Solución técnica recomendada:** portar `fileNameTimestamp()` y el comparador de tres claves; usar `lstat` con captura de error por entrada; mantener el orden de visualización actual. Verificar que los tres backends convergen en `cleanupOldBackups()`. No renombrar backups existentes ni cambiar su formato.
- **Riesgos de integración:** con `mtime` incorrecto, el orden de la UI puede diferir del orden de retención (tradeoff upstream documentado); el nombre es autoridad. Los symlinks dejan de mostrarse como backups, cambio conservador. Un archivo mal nombrado que no pase el filtro no entra. No afecta a backups no locales más que por la función común. No hay cifrado nuevo: los respaldos siguen con la protección que ya tuviera CHATSY.
- **Pruebas de aceptación:** el más nuevo por nombre sobrevive aunque su `mtime` sea el más antiguo; empate de `mtime` se rompe de forma determinista; un `mtime` futuro no conserva un backup viejo; symlinks y enlaces colgantes no se listan ni borran; entrada que desaparece entre readdir y stat no falla todo; nombres de 14 y 17 dígitos se ordenan correctamente; con timestamps y mtime coherentes se borran primero los más viejos; probar los tres backends o al menos la función común con sus tres llamadores.
- **Prioridad y justificación:** **P1 — integridad de datos.** La retención está diseñada precisamente para borrar; un orden incorrecto destruye la copia buena y puede dejar solo versiones viejas. Bajo esfuerzo, sin dependencias.

### U-06 — Semántica segura de escritura atómica: preservar modo y seguir symlinks

Son dos commits secuenciales sobre `src/main/utils/file/fs.ts`. El primero es un parche exacto sobre CHATSY; el segundo asume el estado del primero y además requiere la actualización de imports. Orden obligatorio: **U-06a → U-06b**.

#### U-06a — Preservar el modo POSIX de un archivo existente al reemplazarlo atómicamente

- **Commit / PR upstream:** `d51bfbe279b2da646c3b8a9d22ff2b450dc7f23b`, PR [#28957](https://github.com/CherryHQ/cherry-studio/pull/28957), fusionado el 2026-12-19. Sin Issue; auditoría de seguridad de permisos.
- **Problema:** al guardar un archivo existente sin pasar `mode` (editor de archivos del agente, `file.write_if_unchanged` por ruta), `prepareAtomicWrite()` creaba el temporal con el modo por defecto del umask y el rename reemplazaba el inodo. Un archivo deliberadamente `0600` pasaba a `0644` en POSIX: se ampliaban permisos de lectura a otros usuarios/grupos. El arreglo hereda el modo del destino existente cuando el caller no especifica uno; un `mode` explícito sigue ganando, un destino nuevo mantiene umask y Windows no cambia.
- **Evidencia de afectación a CHATSY:** `src/main/utils/file/fs.ts` es idéntico al padre del commit. En `:469-475`, `prepareAtomicWrite(target,data,options)` usa `fsOpen(tmp,'w',options?.mode)` y no consulta el modo del destino existente. No hay protección equivalente en la primitiva; los callers que sí pasan modo explícito no se ven afectados, pero los que no lo hacen sí. CHATSY soporta Linux y el código POSIX aplica también a macOS aunque el foco sea Windows/Linux.
- **Archivos / funciones afectados:** `src/main/utils/file/fs.ts` → nuevo `tmpFileMode()`, uso en `prepareAtomicWrite()`, contrato documentado de `atomicWriteFile()`/`atomicWriteIfUnchanged()`; pruebas `src/main/utils/file/__tests__/fs.test.ts`.
- **Dependencias necesarias:** ninguna nueva. Es el primer commit de la serie; CHATSY no requiere adaptación de lógica. U-06b depende de éste.
- **Solución técnica recomendada:** aplicar el diff tal cual; en POSIX, si no hay `options.mode`, hacer `stat` del destino y usar `mode & 0o777` como modo del temporal; ignorar `ENOENT` y advertir otros errores. No cambiar la rama de streams ni Windows. Mantener el principio de que un modo explícito puede restringir secretos.
- **Riesgos de integración:** solo cubre la ruta buffer `prepareAtomicWrite`, no `createAtomicWriteStream` ni la copia entre dispositivos; no prometer más de lo que hace. La ventana entre `stat` y rename puede conservar un modo obsoleto si otro proceso reemplaza el destino; es la misma clase de carrera que la verificación de versión existente. Pruebas con umask predecible para que no oculten la regresión. No afecta a Windows.
- **Pruebas de aceptación:** destino existente `0600`, escritura sin `mode` por `atomicWriteFile` y por `atomicWriteIfUnchanged` ⇒ sigue `0600`; destino nuevo ⇒ modo por defecto del umask; `mode` explícito más restrictivo ⇒ se respeta; destino de solo lectura/otros modos conserva bits de permiso; Windows mantiene comportamiento. Ejecutar también pruebas de durabilidad y de escritura atómica existentes.
- **Prioridad y justificación:** **P1 — seguridad/privacidad POSIX.** Ampliar permisos puede exponer archivos del usuario a otras cuentas o servicios locales; el arreglo es localizado y sin dependencias. En Windows no hay cambio, por lo que la validación Linux real sigue siendo necesaria antes de release.

#### U-06b — Seguir el symlink final y escribir en el archivo enlazado, preservando el enlace

- **Commit / PR upstream:** `68090ff62f291f42b924773a04172178081c6104`, PR [#29024](https://github.com/CherryHQ/cherry-studio/pull/29024), fusionado el 2026-12-19. Sin Issue; auditoría `N9-A/V9`.
- **Problema:** la escritura atómica creaba el temporal junto al enlace y hacía rename sobre el propio enlace. El archivo enlazado quedaba con el contenido viejo, el symlink se convertía en archivo regular y `atomicWriteIfUnchanged()` comparaba la versión del destino enlazado pero reemplazaba otro inodo. El fix resuelve el symlink final antes de preparar: `realpath` si existe o un recorrido acotado de `readlink` para cadenas colgantes; luego temp, modo, control de versión y rename recaen en el destino real. `ELOOP`/`EACCES` se propagan. Los streams quedan fuera.
- **Evidencia de afectación a CHATSY:** el blob de `fs.ts` en HEAD coincide con el padre de U-06a; tras aplicar U-06a el archivo coincide con el padre de este commit. `prepareAtomicWrite()` aún no resuelve symlinks y el rename se hará sobre `target`. CHATSY usa la primitiva en configuraciones, editor y memoria; el riesgo aplica a instalaciones Linux que enlazan dotfiles/config y a Windows con symlinks, aunque upstream no probó estos últimos.
- **Archivos / funciones afectados:** `fs.ts` → nuevos `resolveWriteTarget()`, `MAX_SYMLINK_HOPS`, import `readlink`; `prepareAtomicWrite()` resuelve el destino antes de `tmpNameFor()` y `assertPathVersionUnchanged()` usa `prepared.target`; nueva prueba `fs.atomic-write-symlink.test.ts` y suites existentes.
- **Dependencias necesarias:** **U-06a obligatorio**. No hay paquetes nuevos. Si se aplica aislado, el padre del parche no coincide con CHATSY y además el modo heredado podría ser incorrecto.
- **Solución técnica recomendada:** aplicar U-06b inmediatamente después de U-06a, con sus pruebas. No sustituir por una comprobación `lstat` que rechace el enlace: el contrato acordado por upstream es escribir a través del enlace existente. Mantener el límite de 40 saltos. No ampliar el cambio a streams en esta misión.
- **Riesgos de integración:** cambia el comportamiento de escrituras sobre symlinks: los enlaces colgantes ahora crean el archivo destino si el directorio padre existe; los errores de permisos/bucle se hacen visibles en vez de convertir el enlace. Un enlace re-apuntado entre la resolución y el commit sigue siendo una carrera; el control de versión cubre el destino resuelto, no el `stat` de modo. Pruebas upstream de symlinks se omiten en Windows: no afirmar cobertura Windows. Los streams y la copia entre dispositivos conservan la limitación.
- **Pruebas de aceptación:** escribir por un enlace existente actualiza el archivo enlazado, conserva el symlink y el contenido del archivo real; el modo se hereda del destino real; write-if-unchanged detecta cambio en el archivo real y no confunde inodo; cadena relativa colgante se crea al final; bucle produce `ELOOP`; permisos denegados producen `EACCES`; ruta normal no cambia; no queda temporal huérfano; pruebas de U-06a y de durabilidad siguen verdes. Añadir prueba real Linux y, si se desea soporte Windows, una prueba específica de junction/symlink no cubierta por upstream.
- **Prioridad y justificación:** **P1 — integridad de datos/portabilidad.** Puede destruir la estructura de symlinks del usuario y romper la garantía de detección de cambios; depende de un compañero directo ya recomendado. El riesgo de regresión se acota con la cadena de pruebas upstream.

### U-07 — Endurecer fallback de descargas de modelos locales y mostrar el origen real del fallo sin filtrar URLs firmadas

- **Commit / PR upstream:** `57f7c0bc2308c42c617e34d6544f50721e1d73c0`, PR [#29053](https://github.com/CherryHQ/cherry-studio/pull/29053), fusionado el 2026-12-20 01:43 UTC. Issue [#29040](https://github.com/CherryHQ/cherry-studio/issues/29040), `bug/p2/macos/models`, cerrado por el PR.
- **Problema:** el issue reportó Qwen3-TTS local en macOS: el asset global daba 404 y los mirrors fallaban; `withMirrorFallback()` solo conservaba el último error, la UI mostraba «download failed» genérico y no se sabía la causa. Además, el log previo incluía `url` completa y el mensaje crudo de red; una URL firmada puede llevar credenciales en query y un error nativo puede contener rutas locales. El PR agrega `LocalModelDownloadError` con hasta cuatro intentos, guarda origen+ruta (sin query), solo códigos de diagnóstico permitidos (HTTP status, `net::ERR_*`, SHA mismatch, errno), mantiene el mirror verificado para los archivos restantes del mismo bundle, comprueba abort antes de cada intento y propaga `errorDetail` opcional por IPC/UI.
- **Evidencia de afectación a CHATSY:** todos los archivos de producción afectados son idénticos a los del padre del commit: `downloadEngine.ts`, `bundleDownload.ts`, `BundleInstaller.ts`, `LocalModelService.ts`, el hook y la sección de UI, los tipos/esquemas compartidos. En `downloadEngine.ts:31-47` CHATSY solo guarda `lastError` y lanza el último; `:66,86,108,112` incorporan URL/mensaje crudo a errores. La lógica de descarga/fallback es independiente de la plataforma; el issue se observó en macOS, pero CHATSY Windows/Linux usa el mismo código y no se encontró un guard distinto. No se necesita credencial real para el fallo (404 + mirror inaccesible).
- **Archivos / funciones afectados:** `src/main/ai/localModel/acquisition/downloadEngine.ts` → `LocalModelDownloadError`, `HttpError`, `describeFailure`, `withMirrorFallback`, `streamToFileVerified`, `fetchTextVerified`; `acquisition/bundleDownload.ts` → `downloadBundleFiles` y región sticky; `installation/BundleInstaller.ts` → `lastDownloadError`, `getStatusInfo`, rama de error; `LocalModelService.ts` → snapshot; `renderer/hooks/useLocalModel.ts`, `DependenciesSettings/LocalModelsSection.tsx`; `shared/data/presets/localModel.ts` y `shared/ipc/schemas/localModel.ts`.
- **Dependencias necesarias:** ninguna nueva. Clasificación **ADOPT** para el código y pruebas; importar solo el parche funcional, no la documentación de gobernanza upstream. El cambio de esquema IPC es aditivo y opcional (`errorDetail`), sin migración. Mantener branding/versión CHATSY.
- **Solución técnica recomendada:** portar el commit funcional completo. En `describeFailure()` no pasar nunca el mensaje nativo ni la URL completa: reconstruir `origin + pathname`, truncar y limitar a cuatro intentos. Mantener verificación SHA-256 existente; el fallback solo cambia de URL tras un fallo, no relaja integridad. La región «pegajosa» dura solo el bucle de archivos del bundle actual. Actualizar las pruebas de descarga, instalador y UI.
- **Riesgos de integración:** el detalle de error viaja por Shared Cache/IPC a la UI; debe cumplir los límites Zod (`url≤1024`, `reason≤96`, target≤256, attempts≤4) para no abrir una superficie nueva. El sanitizador puede perder detalle útil de terceros; acepta códigos acotados. Cambia el orden de mirrors dentro de un bundle si el primero falla y el segundo funciona: es intencional y puede afectar expectativas de tests existentes. No toca el modelo en sí ni claves. Un `http:` permitido en el diagnóstico no significa que se haya cambiado la política de URLs.
- **Pruebas de aceptación:** dos archivos, el primero falla en global y acierta en mirror ⇒ el segundo intenta primero el mirror que ya funcionó; todos los orígenes fallan ⇒ error con todos los intentos sanitizados, sin query/token/fragmento/ruta local; la UI muestra el detalle por intento y no solo el código genérico; abortar antes/durante el intento detiene el siguiente; un hash incorrecto sigue abortando la instalación y no se acepta el archivo; reintento descarga solo los archivos faltantes; validar límites del esquema IPC. Portar pruebas `downloadEngine`, `BundleInstaller`, `LocalModelsSection` y añadir una que intente una URL firmada ficticia y compruebe que el query no aparece.
- **Prioridad y justificación:** **P2 — privacidad/proveedores-modelos locales.** El error diagnóstico deja de filtrar URLs firmadas y se vuelve accionable; mejora disponibilidad de modelos locales. No es P1 porque el reporte real es específico de un modelo/plataforma y no se reprodujo contra un mirror de CHATSY.

### U-08 — Rechazar prefijos HTTP malformados en la validación del host del proveedor

- **Commit / PR upstream:** `9b7e334f422f5b6609d65ce5f6f09e3b02f8d4e7`, PR [#28505](https://github.com/CherryHQ/cherry-studio/pull/28505), fusionado el 2026-12-18 06:39 UTC. Issue [#28498](https://github.com/CherryHQ/cherry-studio/issues/28498), QA, `bug/p2/ui-ux/provider`, cerrado.
- **Problema:** `validateApiHost()` solo buscaba espacios comprobando `^https?://` con una captura que quedaba vacía ante `https:////host`; luego `new URL()` normalizaba las barras extra y eliminaba tabs, de modo que entradas como `https:////exam<Tab>ple.test/v1` se aceptaban y persistían literalmente. La UI mostraba un host engañoso y el guardado no revertía. El fix exige una autoridad cruda `^https?://` no vacía y sin whitespace antes de parsear; rechaza prefijos no estándar, controles, backslashes y espacios en el host.
- **Evidencia de afectación a CHATSY:** `src/renderer/utils/api.ts` es idéntico al padre del commit. `:39` define `hasRawHostWhitespace` y `:69` `validateApiHost`; la condición `if (hasRawHostWhitespace(trimmed)) return false` permite el vacío que el PR demuestra. El mismo validador se usa en `ProviderCustomHeaderDrawer.tsx` y `ProcessorPanel.tsx`; es una ruta de ajustes de proveedor activa en CHATSY. No se afirma SSRF ni ejecución: el impacto demostrado es validación/estado persistido incorrecto.
- **Archivos / funciones afectados:** `src/renderer/utils/api.ts` → reemplazo de `hasRawHostWhitespace` por `hasValidRawHttpAuthority` y `HTTP_AUTHORITY_REGEX`, cambio en `validateApiHost()`; pruebas `src/renderer/utils/__tests__/api.test.ts`, `useProviderEndpointActions.test.tsx` y consumidores `ApiHost`.
- **Dependencias necesarias:** ninguna. Aplica exacto; clasificación **ADOPT**. No toca el backend de red ni los proveedores guardados válidos.
- **Solución técnica recomendada:** portar el diff y sus casos. La validación debe operar sobre la cadena cruda antes de `new URL()`. Mantener vacío permitido como hasta ahora, IPv4, IPv6 entre corchetes, IDN/punycode, puertos, rutas, query y fragmento con `http/https`.
- **Riesgos de integración:** endurecimiento deliberado: deja de aceptar algunas URLs que el parser normalizaba, por ejemplo `https:/host` o `https:////host`; si un usuario tenía una guardada malformada, al editarla se rechazará y se restaurará la última válida. No corrige automáticamente valores ya persistidos; no hay migración. No convertir esto en una denylist SSRF: la política de red de proveedores sigue siendo otra capa.
- **Pruebas de aceptación:** los casos del issue (`https://example .com/v1`, tab en el host, `https:////exam<Tab>ple.test/v1`, backslashes/control en el esquema, whitespace crudo) devuelven inválido; la UI muestra «API address is invalid», restaura el host guardado y no persiste el malformado tras blur/recarga; URLs válidas de la matriz existente siguen aceptándose; el botón de guardar no avanza con inválido.
- **Prioridad y justificación:** **P2 — proveedores/validación.** Bajo esfuerzo y evidencia exacta de afectación; reduce configuraciones rotas o engañosas, sin ser una vulnerabilidad crítica por sí sola.

### U-09 — Emparejar IDs de modelo con namespace por ID completo al fusionar catálogo remoto y registro

- **Commit / PR upstream:** `cc306567224ad19726afa6b029cb9335a72dbb14`, PR [#28738](https://github.com/CherryHQ/cherry-studio/pull/28738), fusionado el 2026-12-19 02:09 UTC. Issue [#28730](https://github.com/CherryHQ/cherry-studio/issues/28730), QA, `bug/p2/models`, cerrado.
- **Problema:** `mergeProviderModelsWithRegistry()` reducía todo ID a su último segmento (`bareModelKey`). Un modelo «decision-only» de otro publisher con el mismo último segmento (`other/fast`) marcaba como visto `fast` y suprimía la ruta legítima del registro, por ejemplo la ruta Fast de Fireworks (`fireworks/...`). El fix normaliza el ID completo (trim+lowercase); si el ID remoto/excluido tiene `/`, solo coincide por ID completo; los IDs planos siguen pudiendo coincidir con el sufijo del registro para no romper PPIO.
- **Evidencia de afectación a CHATSY:** `src/main/ai/AiService.ts` es idéntico al padre del commit. En `:204-208` `bareModelKey()` corta tras la última `/` y en `:361-...` `mergeProviderModelsWithRegistry()` construye un único `seen` de claves desnudas para remotos y excluidos. La función se usa en la actualización de modelos (referencia en `:1890`). El fallo es de datos de catálogo, no de UI ni plataforma.
- **Archivos / funciones afectados:** `AiService.ts` → nuevo `normalizeModelId()`, `bareModelKey()`, `mergeProviderModelsWithRegistry()`; pruebas `src/main/ai/__tests__/AiService.test.ts`.
- **Dependencias necesarias:** ninguna nueva; parche exacto, **ADOPT**.
- **Solución técnica recomendada:** portar los dos conjuntos `seenFull`/`seenBare`: añadir siempre el ID completo normalizado a `seenFull` y añadir a `seenBare` solo si no contiene `/`. Para modelos del registro, excluir si el ID completo está visto o si su último segmento está visto por un remoto plano. Mantener exclusiones explícitas con la misma regla.
- **Riesgos de integración:** un proveedor que publica el mismo modelo con dos prefijos puede mostrar dos entradas ahora (tradeoff upstream); IDs con punto/guion no se normalizan más allá de trim/minúsculas; no se debe «arreglar» colisiones por sufijo de forma más agresiva sin datos. Es una función pura de listado; no modifica credenciales ni modelo seleccionado, pero cambia lo que se muestra en el selector. Probar catálogo grande/orden estable.
- **Pruebas de aceptación:** `vendor/fast` y `fast` sobreviven cuando otro publisher excluye `other/fast`; un modelo remoto con el mismo último segmento que una ruta del registro no elimina la ruta; trim/mayúsculas se ignoran al excluir un ID completo; la ruta Fireworks Fast solo se excluye si su propio ID completo es decision-only; remoto plano sigue ocultando la ruta del registro correspondiente; catálogos sin colisiones no cambian.
- **Prioridad y justificación:** **P2 — proveedores/modelos.** Puede hacer desaparecer modelos legítimos del selector y de la sincronización; arreglo pequeño, determinista y sin migración.

### U-10 — No enviar `tool_choice` personalizado huérfano cuando el request no lleva herramientas

- **Commit / PR upstream:** `a6396087ee603abf3093f593ed9113e6a404dbe2`, PR [#28485](https://github.com/CherryHQ/cherry-studio/pull/28485), fusionado el 2026-12-18 15:09 UTC. Issue [#28463](https://github.com/CherryHQ/cherry-studio/issues/28463), QA, `bug/p3/chat/provider`, cerrado.
- **Problema:** si `model.customParameters` contiene `tool_choice: "auto"` y el usuario, siguiendo la indicación de un error de vLLM, desactiva la capacidad Tool del modelo, el SDK deja de enviar `tools`, pero el fetch de parámetros personalizados reinyectaba `tool_choice`. vLLM 0.10.2 sin `--enable-auto-tool-choice`/parser lo rechazaba de nuevo con HTTP 400. El fix elimina solo `tool_choice` procedente del snapshot personalizado cuando el body saliente no tiene `tools` ni `functions` no vacíos.
- **Evidencia de afectación a CHATSY:** `src/main/ai/runtime/aiSdk/params/customParamsFetch.ts` es idéntico al padre del commit. CHATSY conserva `createCustomParamsFetch()` y en `:71` aplica `applyChatTokenFieldRetry(merged)` sin ninguna guarda de herramientas; la capacidad Tool se puede desactivar por modelo. Hay pruebas locales de `defaultToolChoicePatch` y `customParamsFetch`, lo que confirma que la ruta está activa. No se encontró un guard equivalente en otro punto.
- **Archivos / funciones afectados:** `customParamsFetch.ts` → nuevo `hasRequestTools()`, rama en `createCustomParamsFetch()` antes de `innerFetch`; pruebas `buildAgentParams.test.ts` y `customParamsFetch.test.ts` según el commit.
- **Dependencias necesarias:** ninguna nueva; parche exacto **ADOPT**.
- **Solución técnica recomendada:** portar la comprobación con las condiciones exactas: `body.tool_choice === undefined` (no pisar una elección que el SDK sí envió), `customParamsSnapshot.tool_choice !== undefined` y ausencia de tools/functions. Borrar del body combinado, no del snapshot persistido ni de `customParameters` guardados. Mantener proveedores que no usan este fetch sin cambios.
- **Riesgos de integración:** si un proveedor exige `tool_choice` incluso sin herramientas, ese caso ya sería inválido; la corrección solo quita el valor inyectado, no una elección propia del SDK o caller. No cambia la persistencia ni la UI; el usuario puede reactivar Tool y el parámetro vuelve a enviarse. Debe cubrirse `tool_choice` objeto y valores `none/required/auto`.
- **Pruebas de aceptación:** `tool_choice:auto` + tools presentes se conserva; sin tools/functions no aparece en el body y no hay HTTP 400 simulado; tras desactivar Tool, el request siguiente tiene éxito sin editar manualmente los parámetros; `tool_choice` enviado por el SDK se conserva aun sin tools; `tools: []` y `functions: []` no cuentan como herramientas; otros parámetros personalizados y reintentos existentes no cambian.
- **Prioridad y justificación:** **P2 — proveedores/modelos.** Bloquea el chat en configuraciones vLLM/OpenAI-compatible concretas y contradice la guía de error que la propia app ofrece; cambio de 14 líneas productivas y bajo riesgo.

### U-11 — Cancelar solicitudes y polling de tareas MCP al cerrar la conexión

- **Commit / PR upstream:** `80422468170ade5bc4e5533bb35dda6bafa1f568`, PR [#28458](https://github.com/CherryHQ/cherry-studio/pull/28458), fusionado el 2026-12-18 03:39 UTC. Sin Issue; auditoría de #28159.
- **Problema:** `getTask()`, `updateTask()` y `cancelTask()` envolvían el RPC en `withRequestContext(options, ...)` pero descartaban el `signal` compuesto que éste crea y pasaban solo `options?.signal`; se ignoraban cierre de conexión, timeout por defecto de 60 s y `maxTotalTimeoutMs`. `runTaskToResult()` tampoco componía `subscriptionAbort.signal` en la espera de polling: `connection.close()` podía seguir esperando el intervalo (p. ej. 30 s) y el `catch` enviaba un `cancelTask` espurio durante el teardown. El fix reenvía el signal compuesto y usa `AbortSignal.any([subscriptionAbort.signal, options.signal])` para poll, get/update/cancel y validaciones; suprime el cancel remoto si el abort vino del cierre.
- **Evidencia de afectación a CHATSY:** `src/main/ai/mcp/connections/ClientMcpConnection.ts` es idéntico al padre del commit. En `:635-675` se ven los tres RPC y en `:702-...` `runTaskToResult()`; el mismo archivo y tareas MCP son parte de la base. La ruta solo se activa con servidores MCP que negocian Tasks, no con cualquier MCP; no se probó contra un servidor real de CHATSY.
- **Archivos / funciones afectados:** `ClientMcpConnection.ts` → `getTask()`, `updateTask()`, `cancelTask()`, `runTaskToResult()`, `pollSignal`, condición del `catch`; prueba `src/main/ai/mcp/connections/__tests__/ClientMcpConnection.tasks.test.ts` ampliada en 109 líneas.
- **Dependencias necesarias:** ninguna nueva; parche exacto **ADOPT**. No hay cambio de API pública ni de esquema persistido.
- **Solución técnica recomendada:** portar el diff y sus tres pruebas de regresión. Pasar el parámetro `signal` compuesto que recibe el callback a `tasksExtension`; no reconstruir desde `options`. Componer el signal de polling con `AbortSignal.any`. Mantener la cancelación remota cuando el abort lo inicia el caller, no cuando es teardown.
- **Riesgos de integración:** es código asíncrono con varias ramas; una composición inversa cancelaría tareas de usuario al cerrar. Verificar que `connection.close()` sea idempotente y que no se llame ningún RPC tras cerrar. No afecta a servidores MCP sin Tasks. La prueba upstream usa `InMemoryTransport`; para aceptación CHATSY conviene añadir un smoke con un servidor MCP de tareas de prueba y timeout corto, sin red externa.
- **Pruebas de aceptación:** `getTask/updateTask/cancelTask` abortan antes de 500 ms con `maxTotalTimeoutMs:50` frente a un servidor que no responde; `callTool` con poll de 30 s regresa inmediatamente al cerrar y no invoca `cancelTask`; `forwardRequest` sin tasks capability no envía `cancelTask` al cerrar; un abort iniciado por el usuario sí cancela la tarea remota; suite de conexión MCP y tareas sigue verde.
- **Prioridad y justificación:** **P3 — estabilidad MCP.** Es una corrección real y pequeña, pero restringida a tareas MCP y sin pérdida de datos demostrada. Se encola al final de la ventana de mantenimiento.

### U-12 — Actualizar la dependencia cross-spawn a 7.1.2 para recuperar la resolución de comandos Windows

- **Commit / PR upstream:** `2e910fa3947ff3547bbe50baa1bc02e01b7d6648`, PR [#28567](https://github.com/CherryHQ/cherry-studio/pull/28567), fusionado el 2026-12-17 21:03 UTC. Issue [#28559](https://github.com/CherryHQ/cherry-studio/issues/28559), QA, `bug/p1/windows/dependencies`, cerrado. El problema lo introdujo la actualización a 7.1.1 de #28322.
- **Problema:** en Windows, cross-spawn 7.1.1 podía lanzar un `.cmd/.bat` hallado en PATH con el directorio de trabajo como directorio del shim. El shim de pnpm buscaba Electron Vite fuera de `node_modules` y terminaba en `MODULE_NOT_FOUND`; afectaba desarrollo y builds E2E (incluido `pnpm dev` y consumidores de dotenv-cli). 7.1.2 usa la ruta resuelta del batch. No es una vulnerabilidad de memoria ni afecta el runtime empaquetado por sí solo.
- **Evidencia de afectación a CHATSY:** `package.json:174` fija `cross-spawn: 7.1.1`; `pnpm-workspace.yaml` fuerza el override `"cross-spawn@<7.1.1": "7.1.1"` y el lockfile contiene 7.1.1. El release v0.2.2 registra un build Windows exitoso; esto demuestra que el comando usado entonces no cayó en el caso, no que otros comandos del desarrollador/E2E estén inmunes. El mismo pin/versión y la misma regresión upstream están presentes.
- **Archivos / funciones afectados:** `package.json` (dev/dependency directa), `pnpm-workspace.yaml` (override), `pnpm-lock.yaml`; consumidores transitivos de dotenv-cli/Electron Vite. No hay código fuente de app que cambiar.
- **Dependencias necesarias:** actualizar el runtime npm a cross-spawn **7.1.2** en la dependencia directa y el override, y regenerar el lockfile con el pnpm del proyecto; después instalar en forma congelada. Clasificación **ADAPT**: no hacer cherry-pick de `package.json` ni del lockfile Cherry, que contienen versión Electron/versión propia distintas y formatos con otra deriva. No actualizar Electron de paso.
- **Solución técnica recomendada:** cambiar solo la versión directa y el override a 7.1.2; regenerar únicamente las entradas necesarias o aplicar el cambio de lockfile equivalente sobre el lock de CHATSY; revisar `pnpm why cross-spawn` para todos los consumidores. Mantener Node dentro de la línea aprobada por U-01. Hacer el cambio en rama autorizada, no durante esta auditoría.
- **Riesgos de integración:** es una actualización patch de una dependencia usada por scripts y procesos hijos; puede cambiar cómo resuelve argumentos en Windows. No afecta el núcleo de datos, pero el lockfile está congelado y cualquier regeneración puede arrastrar cambios ajenos: revisar diff exacto y evitar `pnpm up` global. No prometer que arregla un fallo actual del build portable ya validado; su valor es prevenir el fallo de comandos Windows que upstream reprodujo.
- **Pruebas de aceptación:** `pnpm why cross-spawn` sin 7.1.1; `pnpm install --frozen-lockfile`; en Windows limpio, `pnpm dev` debe criar la ventana sin `Cannot find module electron-vite`; ejecutar los comandos dotenv que usa el proyecto (`pnpm i18n:check` o el wrapper propio), build E2E si existe y `pnpm chatsy:portable:build` con su smoke ya establecido; en Linux/macOS verificar que el lockfile instala y los scripts no cambian. Revisar que no se actualizó Electron, Node ni otro paquete por accidente.
- **Prioridad y justificación:** **P3 — compatibilidad Windows/dev.** El issue upstream es P1 para su flujo de build, pero en CHATSY el empaquetado Windows v0.2.2 ya está validado y no se demostró el fallo en el comando usado. Es un patch de dependencia de bajo costo, recomendable en la próxima ventana, sin desplazar seguridad o datos.

## 7. Correcciones equivalentes ya implementadas por EXTRA — ALREADY FIXED

### 7.1. Command Code GOAT: `CommandCode-Session-Id` estable por conversación

- **Upstream:** commit **`8d6f35141b37b7037663c8c1e268495d7b52c04d`**, PR [#28652](https://github.com/CherryHQ/cherry-studio/pull/28652), Issue [#28636](https://github.com/CherryHQ/cherry-studio/issues/28636). PR fusionado en `main` el 2026-12-18 05:52 UTC; Issue cerrado. **No está en la etiqueta v2.2.9** y `merge-base --is-ancestor 8d6f35141b c56b5f6bf9` devuelve 1: no fue heredado por sync.
- **Problema:** los endpoints Provider API de Command Code (Chat Completions, Responses y Anthropic Messages) iban a exigir, desde el **2026-12-23 00:00 UTC**, una cabecera `CommandCode-Session-Id` de 1–256 caracteres ASCII imprimibles, estable por sesión; sin ella responderían HTTP 400 `session_id_required`. El proveedor integrado de Cherry v2.2.8 no la enviaba. El arreglo la deriva de `topic.id`/`agent_session.id`, normaliza valores no ASCII a `session-<sha256>` determinista, genera UUID solo para un id vacío, respeta un encabezado explícito del usuario y no altera otros proveedores.
- **Equivalente de EXTRA:** EXTRA/NOVA lo integraron en **`72a8a6772a`** (MISIÓN 009), antes de que el commit upstream estuviera en los objetos locales. La documentación propia lo detalla en [HOTFIX_001_GOAT_SESSION.md](C:/Azuara/Chatsy%20Studio/docs/chatsy/HOTFIX_001_GOAT_SESSION.md) y [INTEGRATION_V021_NOVA.md](C:/Azuara/Chatsy%20Studio/docs/chatsy/INTEGRATION_V021_NOVA.md), y fue reauditado en [AUDIT_V021_EXTRA.md](C:/Azuara/Chatsy%20Studio/docs/chatsy/AUDIT_V021_EXTRA.md), sección 2.5. La revisión independiente de DIESEL confirma en el árbol activo:
  - `src/main/ai/provider/conversationHeader.ts:3-16`: constante y `buildConversationHeaders()` con normalización limitada a esa cabecera.
  - `src/main/ai/provider/config.ts:268,524-538`: `buildCommandCodeConfig` se registra por preset y solo declara `conversationHeader` si no hay uno explícito.
  - `src/main/ai/contextBuild/resolveCompressionModel.ts:87`, `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts:932`: aplican el helper en compresión y en la construcción de headers; los encabezados del caller se fusionan con prioridad.
  - `src/main/ai/streamManager/AiStreamManager.ts:1088,1125`: `conversationId` explícito tiene prioridad sobre `usageContext.agentSessionId` y `streamId`; `src/main/features/apiGateway/prepareGatewayMessage.ts:281` propaga `agentSessionId`.
  - `src/main/ipc/handlers/app.ts`, vault y pruebas de conversación fueron correcciones de la misma misión EXTRA, no forman parte del parche de proveedor.
- **Dictamen:** **ALREADY FIXED (EXTRA)**. No se encola implementación duplicada. El propio informe EXTRA deja una condición de aceptación real: **LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED**. Antes/después del 23 de diciembre debería hacerse una prueba autorizada mínima con credenciales del propietario y verificar que el proveedor acepta la cabecera; esto no es código nuevo ni lo puede resolver esta auditoría de solo lectura. Riesgos residuales ya documentados: proveedor personalizado contra el mismo host sin preset no recibe el header automático; gateway externo sin sesión de agente usa `streamId` por solicitud; id vacío genera UUID nuevo; valores explícitos tienen prioridad.

### 7.2. Solapamientos parciales que no son equivalentes completos

- **Redacción de credenciales:** EXTRA ya añadió `isSensitiveKey(key)` en `sanitizeLogValue` para campos nombrados como sensibles. Es una mitigación valiosa, pero no la equivalencia de U-02: no añade patrones Google/JWT ni enmascara strings libres, errores o stacks. Por eso U-02 es **ADAPT**, no ALREADY FIXED.
- **Aislamiento y privacidad de red de EXTRA:** la importación de avatar por URL fue endurecida contra SSRF, Cherry Cloud/telemetría/updater fueron aislados y el catálogo remoto desactivado. Nada de eso cubre la validación de prefijos de host local (U-08), las URLs firmadas del modelo local (U-07) ni el logger (U-02); son capas distintas. No se encontró otro commit de la cola cuyo defecto estuviera ya cerrado por esas correcciones.
- **Vault ALWAYS PORTABLE:** no equivale a la preservación de modo ni symlinks de U-06; el vault usa sus propios caminos y modos explícitos. U-06 protege archivos arbitrarios del usuario y configuración que no pasan necesariamente por el vault.
- **Búsqueda completa:** se revisaron los informes EXTRA/NOVA disponibles y los marcadores de código. El único equivalente funcional completo identificado en este cribado para un commit de `main` posterior al sync es el HOTFIX-001 descrito arriba.

## 8. Evaluación de dependencias, incompatibilidades y riesgos de regresión

### 8.1. Matriz de integración

| Unidad | Clase | Dependencia / deriva comprobada | Riesgo principal de regresión | Mitigación exigida |
| --- | --- | --- | --- | --- |
| U-01 Node | ADOPT | `.node-version` y `.nvmrc` iguales al padre; `package.json` propio difiere en versión/deps → editar mínimo | Runtime local/CI viejo; cambios ajenos si se copia package completo | Cambiar solo tres declaraciones; reinstalar runtime; no actualizar Electron |
| U-02 Logger | **ADAPT** | `redaction.ts` idéntico al padre; `LoggerService.ts` tiene la rama de clave de EXTRA | Perder la redacción por nombre al sobrescribir; regex más amplia | Integrar `isSensitiveKey` con `safeText`; pruebas de ambos orígenes |
| U-03a media visión | ADOPT | Ambos blobs de producción iguales al padre; sin paquetes nuevos | Toca el camino común de mensajes; cambia formato de salida de tools históricas | Aplicar primero; pruebas de proveedores con/sin visión y consumidores de retry |
| U-03b outbound budget | ADOPT | Ambos blobs iguales al padre | Cambia qué media se considera histórica; bucle de tools | Pruebas AI SDK y pi-durable; no tocar presupuesto actual |
| U-03c structuredContent | **ADAPT** | Depende de U-03a; `mcpModelContent` ya existe en CHATSY | Forma de resultados no vinculados; campos desconocidos | Aplicar tras U-03a/b; conservar solo campos de negocio documentados |
| U-03d media ilegible | **ADAPT** | Depende de U-03a/c; `catch { return block }` local confirmado | Placeholder puede enviar ruta/nombre local al modelo | Omitir ruta absoluta en CHATSY; no enviar fileEntryId; prueba de no fuga |
| U-03e envelope | **ADAPT** | Depende de los cuatro anteriores; sin ellos hay 113/33 líneas de deriva | Normalización demasiado amplia; campos internos con otro nombre | Serie completa; trazabilidad por toolCallId; inspeccionar request final serializado |
| U-04 restore | **ADAPT** | `restorePromotion.ts` igual; `dataReset.ts` solo mensajes de marca distintos | Borrar staging por fallo de rename; acumulación de datos sensibles en cuarentena | No borrar; conservar textos CHATSY; documentar cuarentenas; pruebas de recuperación |
| U-05 backup retention | **ADAPT** | `LegacyBackupManager.ts` solo difiere en textos de marca | Cambia orden relativo UI vs retención; symlinks ocultos | Mantener UI; probar todos los desempates y backends |
| U-06a modo POSIX | ADOPT | `fs.ts` idéntico byte a byte al padre | Solo cubre ruta buffer; streams y copia entre dispositivos quedan fuera | Pruebas con umask/modos; no prometer cobertura universal |
| U-06b symlink | **ADAPT** | Requiere U-06a; tests upstream omiten Windows | Semántica de enlaces; TOCTOU; crear destino de enlace colgante | Aplicar en orden; pruebas Linux reales; no extender a streams sin misión |
| U-07 modelo local | ADOPT | Ocho archivos de producción iguales al padre; esquema IPC aditivo | Fugas en el nuevo detalle de error; conflicto de UI/i18n; cambios de orden de mirrors | Zod con límites; prueba de URL firmada; tests UI i18n preservados |
| U-08 host API | ADOPT | `renderer/utils/api.ts` idéntico al padre | Rechaza prefijos no estándar antes aceptados; no migra valores viejos | Probar matriz válida y el flujo UI de restauración |
| U-09 modelos | ADOPT | `AiService.ts` idéntico al padre | Duplicados legítimos con prefijos distintos; orden del selector | Pruebas de colisión, IDs planos y exclusiones |
| U-10 tool_choice | ADOPT | `customParamsFetch.ts` idéntico al padre | Borrar una elección del SDK; afectar tools presentes | Condiciones exactas; pruebas de objeto/valores y persistencia intacta |
| U-11 MCP tasks | ADOPT | `ClientMcpConnection.ts` idéntico al padre | Cancelar tarea de usuario al cerrar o dejar RPC colgado | Pruebas de timeout/close/caller abort; smoke MCP local |
| U-12 cross-spawn | **ADAPT** | `package.json` y lock propios derivan; solo pin/override son comparables | Lockfile con cambios ajenos; otros consumidores | Cambiar pin+override, regenerar mínimo, `pnpm why`, build Windows |

No hay **nuevas dependencias npm de runtime** para U-02 a U-11: todos los parches usan paquetes/módulos ya presentes. U-01 requiere el binario Node actualizado; U-12 es la única actualización de paquete y es patch de una dependencia de herramientas. Ninguno requiere migración de SQLite, cambio de vault, de `appId`, protocolo o ruta portable. U-07 añade un campo opcional al contrato IPC; U-04 añade nombres de cuarentena en disco, no cambia el formato de la base.

### 8.2. Riesgos de una actualización completa de upstream — no recomendada

- **Incompatibilidad de arquitectura:** entre `5b573` y el `main` observado hay refactors grandes (`pi-durable`, SDK MCP 2.6, UI de extensiones, gen-UI, computer-use, cambios de sesión/entrega). Un merge forzado expondría 210 commits no auditados en profundidad y conflicto con las modificaciones de marca/seguridad de EXTRA. Ejemplos concretos de deriva que impiden cherry-pick aislado: `170994ff80` depende de cambios sustanciales en `providerError.ts`/`errorCategory.ts`; `3b5680ad96` depende de cuatro backports previos. La cola convierte el segundo en una serie controlada; el primero queda fuera hasta reproducir y adaptar.
- **Metadatos y versión:** v2.2.9 actualiza versión/manifiesto/historial Cherry; aplicarlo pisaría la versión 0.2.2 y la identidad. No se recomienda cambiar `CHATSY_UPSTREAM_VERSION` ni la versión propia en esta misión.
- **Marca:** `f551b099bc` renueva avatares por defecto de asistentes/producto Cherry; además de no ser un defecto, toca recursos y seeders que CHATSY personalizó. Se clasifica **REJECT por marca y alcance**. Igual criterio para cualquier cambio de recursos Cherry no incluido en la cola.
- **Dependencia de escritorio:** Electron 45.2.2 de CHATSY vs 45.8.2 de `main` no es un simple patch de código. Implica runtime, ABI/prebuilds Linux y validación de empaquetado Windows/Linux. Se clasifica **DEFER**; no se demostró que el CVE de Node 26 afecte a Electron 45.2.2 (su Node embebido es 24.22.2, no afectado por la advisory). Si se desea seguirla, debe ser una misión de dependencias separada con matriz de regresión portable, no parte de este hotfix.
- **Funcionalidades nuevas:** la mayoría de `feat(...)` de la ventana (nuevos flujos de workspace, plugins, timeline, gen-UI, etc.) están fuera del alcance congelado de v1.0.0 y no reparan un fallo de las prioridades. Se difieren; no se mezclan con seguridad.

### 8.3. Orden de aplicación y lotes propuestos tras autorización

1. **Ola A — P1 seguridad/privacidad/datos (U-01 a U-06):** Node, logger, cadena U-03 completa, cuarentena de restore, retención de backups, serie de escritura atómica. No dividir U-03 ni invertir U-06a/b. Hacer commits pequeños por unidad, con pruebas propias; si una prueba de consumidor falla, detener la serie y no aplicar el resto como «parcialmente verde».
2. **Ola B — P2 proveedores/modelos/media (U-07 a U-10):** local models, validación de host, merge de catálogo, `tool_choice`.
3. **Ola C — P3 mantenimiento (U-11, U-12):** tareas MCP y cross-spawn. No bloquean una aceptación de seguridad; pueden esperar la ventana ordinaria.

Tras cada ola: revisar el diff contra `c56b5f6bf9`; ejecutar las pruebas dirigidas upstream y las de consumidores CHATSY; `git diff --check`; `pnpm typecheck:node` y `pnpm typecheck:web` según alcance; lint/formato solo de archivos tocados; checks CHATSY de i18n/Unicode, branding, proveedores y artefactos cuando corresponda; build y smoke portable **solo con autorización y en rama de trabajo**, nunca en esta auditoría. Preservar las pruebas propias de EXTRA que ya pasan (829 del HOTFIX-001, etc.) y el release v0.2.2 hasta que exista una nueva versión autorizada.

## 9. Cola de implementación ordenada para EXTRA

La prioridad de fila es la del paquete; un subcommit habilitante puede tener menor prioridad intrínseca pero debe respetar el orden indicado. **Ninguno de estos commits es una actualización a v2.2.9.**

| Orden | ID | Commit upstream | PR | Clase | Prioridad | Depende / objetivo |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | U-01 | `7099afc00138e7779d56127a05f3125fc47042af` | [#28645](https://github.com/CherryHQ/cherry-studio/pull/28645) | ADOPT | **P1 seguridad** | Node 26.15.1, CVE crítico de herramientas |
| 2 | U-02 | `697ede0999ee26006fc67688302670240b10332b` | [#29003](https://github.com/CherryHQ/cherry-studio/pull/29003) | **ADAPT** | **P1 privacidad** | Conservar rama `isSensitiveKey`; enmascarar tokens en strings/errores |
| 3 | U-03a | `82636ddcc5c026d13e31f72acdef245dd0409f54` | [#28606](https://github.com/CherryHQ/cherry-studio/pull/28606) | ADOPT | **P1 paquete U-03** | Inicio de serie; media persistida para visión OpenAI/Ollama |
| 4 | U-03b | `db0845ea7e7317b375a2028fa375ff21d9be5537` | [#28643](https://github.com/CherryHQ/cherry-studio/pull/28643) | ADOPT | **P2 intrínseco / P1 por serie** | Presupuesto multi-paso; mantener orden de la serie |
| 5 | U-03c | `d20d68e14ee10737efd44e45d2a47dc31ab7d627` | [#28905](https://github.com/CherryHQ/cherry-studio/pull/28905) | **ADAPT** | **P1 paquete U-03** | Depende U-03a/b; conservar structuredContent |
| 6 | U-03d | `bfcb0e4ea9a0e3d70c9488ff2da2bd6a890725fe` | [#29005](https://github.com/CherryHQ/cherry-studio/pull/29005) | **ADAPT** | **P1 privacidad** | Depende U-03a/c; placeholder sin ruta local |
| 7 | U-03e | `3b5680ad96a61861bc7e12f948e5ef210ef8820e` | [#29148](https://github.com/CherryHQ/cherry-studio/pull/29148) | **ADAPT** | **P1 privacidad** | Depende de los cuatro anteriores; quitar envelope interno |
| 8 | U-04 | `bdb378de87acfe80a37db887195fa8f9ed885218` | [#29023](https://github.com/CherryHQ/cherry-studio/pull/29023) | **ADAPT** | **P1 integridad de datos** | Conservar textos CHATSY; cuarentena de restore |
| 9 | U-05 | `dfa9b9e0f42ece3e82698cf8047f549f093b455a` | [#29022](https://github.com/CherryHQ/cherry-studio/pull/29022) | **ADAPT** | **P1 integridad de datos** | Conservar textos CHATSY; retención por nombre |
| 10 | U-06a | `d51bfbe279b2da646c3b8a9d22ff2b450dc7f23b` | [#28957](https://github.com/CherryHQ/cherry-studio/pull/28957) | ADOPT | **P1 seguridad POSIX** | Preservar modo; primer commit de la pareja |
| 11 | U-06b | `68090ff62f291f42b924773a04172178081c6104` | [#29024](https://github.com/CherryHQ/cherry-studio/pull/29024) | **ADAPT** | **P1 integridad de datos** | Obligatorio después de U-06a; seguir symlink |
| 12 | U-07 | `57f7c0bc2308c42c617e34d6544f50721e1d73c0` | [#29053](https://github.com/CherryHQ/cherry-studio/pull/29053) | ADOPT | **P2 privacidad/proveedores** | Fallback local; sanitizar detalle; esquema IPC aditivo |
| 13 | U-08 | `9b7e334f422f5b6609d65ce5f6f09e3b02f8d4e7` | [#28505](https://github.com/CherryHQ/cherry-studio/pull/28505) | ADOPT | **P2 proveedores** | Validación cruda de prefijo HTTP |
| 14 | U-09 | `cc306567224ad19726afa6b029cb9335a72dbb14` | [#28738](https://github.com/CherryHQ/cherry-studio/pull/28738) | ADOPT | **P2 proveedores/modelos** | IDs con namespace exactos |
| 15 | U-10 | `a6396087ee603abf3093f593ed9113e6a404dbe2` | [#28485](https://github.com/CherryHQ/cherry-studio/pull/28485) | ADOPT | **P2 proveedores** | No reinyectar `tool_choice` sin tools |
| 16 | U-11 | `80422468170ade5bc4e5533bb35dda6bafa1f568` | [#28458](https://github.com/CherryHQ/cherry-studio/pull/28458) | ADOPT | **P3 MCP** | Abortar tareas/polling al cerrar conexión |
| 17 | U-12 | `2e910fa3947ff3547bbe50baa1bc02e01b7d6648` | [#28567](https://github.com/CherryHQ/cherry-studio/pull/28567) | **ADAPT** | **P3 Windows/dev** | cross-spawn 7.1.2; pin/override/lock propios |

**Resumen de cola:** 17 commits: 9 ADOPT, 8 ADAPT, 0 ALREADY FIXED nuevos (el único equivalente completo es el HOTFIX-001 ya cerrado), 0 DEFER dentro de las 17 entradas recomendadas. Las clases DEFER/REJECT/INVESTIGATE restantes describen cambios no encolados.

## 10. Otros cambios evaluados que no entran en la cola

| Commit / PR | Evaluación | Clase y motivo |
| --- | --- | --- |
| `8c7913e97654aff4e14beb516ac22642f1c3d131` / #28445, Issue #28427 | Si el modelo de compresión guardado es embedding-only sin `supportsChat`, la UI no avisa; `ContextManagementSettings.tsx:207` solo comprueba `supportsChat === false`. El fix reutiliza `isNonChatModel()` | **DEFER — P3 UI/configuración.** Corrección aplicable y de bajo riesgo, pero solo añade aviso; no corrompe datos ni bloquea el chat. Candidata a próxima ventana, no a hotfix P1 |
| `6ee468966ce3a70363cd45c3dd0697fdf1612022` / #28381, Issue #28216 | Un endpoint secundario borrado seguía ofreciéndose como predeterminado y un endpoint guardado no mostraba el host de fallback; `ProviderCustomHeaderDrawer.tsx:428-445` conserva la condición antigua | **DEFER — P3 UI/proveedores.** Flujo de ajustes poco frecuente, sin pérdida de datos; fácil de portar más adelante |
| `4cc0e330ebf2f14a44a2e07b8b3acc2930b436f7` / #28800, Issue #28791 | La compresión previa de imágenes CherryIN podía aplanar PNG transparente a JPEG blanco | **DEFER — P2/P3, proveedor específico.** Deterioro visual de un proveedor concreto, no pérdida local; el blob es igual pero la prioridad de esta misión es seguridad/datos. No se recomienda tocarlo en la misma ventana |
| `b1dee395f7a8927bec76c4259c05dc3d5f45f405` / #28554 y `14076340cf07d22958e8d7149ebce4a61baff94d` / #29028 | Títulos de directorios con whitespace Unicode o marcas finales tapadas por elipsis se ven ambiguos; el fix los marca y permite que el título ocupe varias líneas | **DEFER — P3 UI/RAG.** Sin pérdida de datos ni seguridad; seguimiento de accesibilidad/observabilidad |
| `505f071aa3...` / #28364 | Solo refresca previews MCP expandidas tras reinicio del servidor | **DEFER — P3 UI MCP**; no afecta al resultado del modelo ni a persistencia |
| `170994ff808a67133a69d731280e7bb497141c38` / #27978 | Desenvolver errores de proveedor dentro de `TypeValidationError` y clasificar prefijos 5xx como servidor | **INVESTIGATE.** `errorCategory.ts`/`providerError.ts` de CHATSY son arquitecturas anteriores, faltan `extractProviderErrorFromValidationValue`/`extractProviderServerStatus` y la deriva es de cientos de líneas; no se demuestra que el fallo alcance a CHATSY ni que el parche sea portable sin una cadena grande. No encolar sin reproducción |
| `891855d06736cbe147de1ac9ed79e2f4ec9de7ee` / #28679 | Electron 45.2.2 → 45.8.2; Chromium 156.0.8078.159 y Node embebido 24.24.0 (fichas oficiales). No acredita CVE concreta en el mensaje upstream | **DEFER — dependencia de runtime.** Requiere misión propia, build Linux y smoke completo; no confundir con CVE de Node 26 de U-01 |
| `f551b099bc530cc3062c0fd7ad9bad924f43bac9` / #28698 | Renueva avatares por defecto de asistentes/producto Cherry mediante seeder y recursos | **REJECT para CHATSY** por marca y alcance: no es defecto y pisa identidad propia; si se desea un rediseño, misión separada |
| `8d93a03ef6689ab1b61509f355c7a3a01633137d`; `49c26eb09a`, `d6164b0a41` y demás `feat/refactor` de la ventana | Cambia defaults de plugins o introduce/refactoriza capacidades de workspace, agentes, UI y plugin platform | **DEFER/REJECT de alcance.** No son parches de seguridad/datos; congelamiento v1.0.0 y minimización de conflicto |

Los 191 commits restantes se enumeran en el anexo B.1. Se recomienda mantenerlos en observación upstream y reevaluarlos en una sincronización planificada, no incorporarlos dentro de esta cola.

## 11. Limitaciones residuales y conclusión

- **No hay una prueba dinámica de aceptación ejecutada por DIESEL.** Las pruebas descritas son criterios para EXTRA y provienen tanto de los casos upstream como de análisis propio de privacidad (por ejemplo, no enviar `sourcePath` en U-03d). EXTRA debe ejecutarlas después de recibir autorización, en una rama controlada.
- **La reproducción real de proveedores sigue pendiente.** HOTFIX-001 está implementado, pero la condición de validación real con Command Code no se satisface con este informe. Tampoco se probaron credenciales reales de OpenAI/Ollama/vLLM/MCP; las afectaciones son inferencias directas de código y datos de fallo upstream.
- **La cobertura es asimétrica por prioridad.** La línea de release v2.2.9 se revisó entera (13 commits). De `main` se auditó la ventana completa a nivel de inventario y se profundizó en los candidatos que entran en seguridad, privacidad, integridad, proveedores/modelos, MCP y compatibilidad. Los cambios cosméticos, i18n, tests, docs, refactors y funcionalidades nuevas quedan fuera de la cola y no deben interpretarse como auditados en detalle.
- **Linux real sigue sin validación de release propia.** U-06 afecta POSIX y la documentación CHATSY reconoce que Linux x64 real está pendiente; una aprobación estática no reemplaza esa prueba. Windows no cambia por U-06a y los tests de symlinks upstream se omiten allí.
- **Persistencia y secretos:** la cola mejora logging y archivos, pero no resuelve los riesgos heredados A-06 (SQLite completa sin cifrar, backups sin cifrar, CORS del gateway, etc.) ni el límite de los patrones de token. No debe declararse «100 % privado» tras aplicar estos parches.

La recomendación es: **no actualizar Cherry Studio ni mergear v2.2.9; reconocer las nueve correcciones ya heredadas; rechazar la exclusión del emoji de Taiwán como cambio de producto; confirmar que HOTFIX-001 sigue cubierto por EXTRA; y autorizar, si se acepta, la cola selectiva de 17 commits en tres olas.** DIESEL no realizó ninguna modificación al repositorio activo y espera autorización antes de cualquier implementación.

## Anexo A — Referencias primarias y reproducibilidad

- Release oficial: <https://github.com/CherryHQ/cherry-studio/releases/tag/v2.2.9>; API `releases/tags/v2.2.9` (id 489671953, publicada `2026-12-20T03:50:04Z`).
- Commit de release: <https://github.com/CherryHQ/cherry-studio/commit/7ad25442d33eb358284edb2edba012f1143ef86c>; su mensaje es `chore(release): document v2.2.9 backports`; verificación SSH válida.
- Tag v2.2.9: API `git/ref/tags/v2.2.9` → `{sha: 7ad25442..., type: commit}`; `v2.2.8` → `c7f22467...`.
- Línea de release, en orden: `c7f224673d`, `d911b62e39`, `31021f0aac`, `fd9d13e3ae`, `984e6e0e54`, `e32397f409`, `cfba1d77a7`, `3d56e66c2f`, `178110b80b`, `6e0c52357f`, `ff7a6e39ed`, `2613b8a2aa`, `7ad25442d3`.
- Merge-base único: `a722c29d003a51549edc63793bd96150421f690c`; último sync de main: `5b573a235dc05bee7df1015073331c403f454531`; main observado: `627e0aa00f391341f9a0c273075c18f36e9691e7`.
- PRs de release consultados por API: #29070, #27099, #27227, #25825, #26940, #27167, #27333, #27485, #27775, #28175: todos `closed` y `merged`. Issues enlazados #27088, #26935, #27767, #28173: cerrados.
- PRs de main recomendados: #28645, #29003, #28606, #28643, #28905, #29005, #29148, #29023, #29022, #28957, #29024, #29053, #28505, #28738, #28485, #28458, #28567. Todos los consultados figuran fusionados en `main`; los issues enlazados están cerrados.
- HOTFIX-001 de EXTRA: `72a8a6772a` y documentación [HOTFIX_001_GOAT_SESSION.md](C:/Azuara/Chatsy%20Studio/docs/chatsy/HOTFIX_001_GOAT_SESSION.md), [INTEGRATION_V021_NOVA.md](C:/Azuara/Chatsy%20Studio/docs/chatsy/INTEGRATION_V021_NOVA.md), [AUDIT_V021_EXTRA.md](C:/Azuara/Chatsy%20Studio/docs/chatsy/AUDIT_V021_EXTRA.md). Commit upstream equivalente: `8d6f35141b37b7037663c8c1e268495d7b52c04d`, PR #28652, Issue #28636.
- Advisory externa: [Node.js 26.15.1 fixes a critical vulnerability in JSON.parse](https://nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability) (CVE-2026-143945, crítica; Node 24/22 no afectados según el propio aviso). Fichas de runtime: [Electron 45.2.2](https://releases.electronjs.org/release/v45.2.2) y [Electron 45.8.2](https://releases.electronjs.org/release/v45.8.2).
- Evidencia local de estado al cierre (2026-12-20 ~10:35 UTC): `git status --short --branch` → `## chatsy-development` + `?? docs/planning/` preexistente; `git rev-parse HEAD` → `c56b5f6bf95847653ad61431bbba9b88b3d5f35c`; `git diff --name-only` y `git diff --cached --name-only` vacíos. Esta auditoría solo creó el presente informe fuera del repositorio y objetos temporales aislados; no hizo `fetch`, checkout, merge, commit ni push en el checkout activo.

## Anexo B — Inventario de la ventana de main observada (210 commits)

### B.1. Resto del inventario de `main` no encolado en esta misión (191 commits)

Lista íntegra de los commits de la ventana `5b573a235d..627e0aa00f` que no cuentan con una entrada de implementación, una equivalencia ya corregida o un rechazo razonado en las secciones anteriores. La ausencia de cola no es un certificado de inocuidad: agrupa mejoras menores de UI/accesibilidad/i18n, pruebas, documentación, cambios de versión, refactors y capacidades nuevas fuera del alcance congelado. Los casos que ameritan seguimiento se indican en la sección 10.

- `6aade18d47` — perf(plugin-vcs): preload and reuse Git branch references (#28508)
- `c2b4d406f8` — fix(resource-list): fade rows under headers and keep scrollbars clear of content
- `4934d379d5` — feat(tabs): default to floating tabs and offer connected tabs in Labs (#28430)
- `a1c1740dee` — docs(computer-use): specify window tasks and method selection (#27949)
- `5db1a6b05b` — feat(computer-use): bind desktop tasks to authorized windows (#27971)
- `05127f61d0` — feat(agent-create): explain agent model vs runtime hint (#28303)
- `02c5348174` — fix(knowledge): localize legacy reindex OCR failure prefixes (#28306)
- `3a35446979` — fix(reasoning-panel): restore slider controls with GPU visuals (#28524)
- `0412996d41` — fix(terminal): unify output actions in the header menu (#28569)
- `475f40a340` — chore: version packages (#28557)
- `40e155dd6a` — feat(computer-use): find controls beyond the preview with SDK 0.4.0 (#28307)
- `2451f5b271` — fix(scheduled-tasks): localize the reason for overlapping runs (#28571)
- `a56e9c3e2a` — fix(agent-composer): restore prompt predictions and make Tab clickable (#28572)
- `99c1464d49` — fix(input-number): leave incomplete drafts alone when stepping (#28319)
- `2a3493bb68` — fix(i18n): use singular wording for a single unsupported file (#28561)
- `b1dee395f7` — fix(knowledge): mark edge Unicode whitespace in directory titles (#28554)
- `8f4b7a9303` — fix(scheduled-tasks): reveal clipped run summaries on hover and focus (#28570)
- `bf31b0b95e` — perf(composer): show quick panel items on the first frame and avoid redundant renders (#28560)
- `d7924df34f` — fix(ui): require delimiter boundaries for GPT-6 dedicated model icons (#28568)
- `2720b5d4d5` — docs(agent-workspace): specify first-turn provisioning progress (#28575)
- `02296d459d` — feat(agent-workspace): show worktree progress and recovery in the conversation (#28576)
- `58af1d265b` — feat(pi-durable): tell the model the user's local date (#28518)
- `825b7df245` — refactor(composer): remove the unused quick panel resource provider (#28579)
- `947a46cdfe` — test(agent-workspace): cover workspace switching during provisioning and cancellation (#28580)
- `347812ec59` — fix(composer): localize fractional attachment sizes (#28349)
- `0a437fde15` — fix(task-plan): preserve explicit hash-prefixed numeric subjects (#28350)
- `5626fd268f` — fix(skills): respect folder origins for names matching wrapper IDs (#28348)
- `52fbd35985` — fix(knowledge): match the Local OCR download label in English guidance (#28355)
- `63c76c84ae` — docs(web-search): list Querit URL fetch capability and relax optional schema fields (#28055)
- `505f071aa3` — fix(mcp-resources): refresh expanded previews after a server restart (#28364)
- `231bc348fc` — fix(chat-translation): localize the unavailable model error (#28356)
- `c0f5b198b0` — fix(plugin-github): fence in-flight writes on cache invalidation and forced reloads (#28328)
- `cb45830097` — fix(feishu-channel): abort in-flight reconnects and reset state on disconnect (#27895)
- `28f47f5fd7` — fix(agent-plan): ignore unapplied TaskCreate and TaskUpdate calls (#27649)
- `6ee468966c` — fix(provider-settings): prevent empty secondary hosts from becoming the default (#28381)
- `1760c3af3a` — fix(mcp-tasks): handle expired and closed tasks safely in server task handles (#28624)
- `d705dd2529` — fix(provider-errors): ignore past moderation diagnostics in SSE frames (#28375)
- `7666fd17eb` — fix(assistant-avatar): preserve historical reply images after reset (#28377)
- `2687c9c17d` — fix(chat-messages): keep completed replies copyable during translation (#28366)
- `4e04d1aa3c` — fix(tool-history): show denied write targets and shell commands (#28378)
- `3dbc617441` — feat(agent-pane): compact subscription quota chips and hover reset countdown (#28628)
- `4db15c3950` — fix(mcp): ignore superseded restart and cancelled connect errors (#27876)
- `d3166223f4` — chore: version packages (#28618)
- `49c26eb09a` — feat(agent-workspace): add create project dialog, workspace icons, and Git/GitHub sources (#28553)
- `f8f35933ca` — docs(extensions): add spec for Extensions Center layout and list polish (#28627)
- `df5bce7fef` — feat(extensions): move Discover types into the sidebar and add My Extensions agents (#28629)
- `891855d067` — chore(electron): upgrade to 45.8.2 (#28679)
- `8456699c4f` — refactor(agent-session): unify session busy checks into one idle readiness query (#26596)
- `868520abd5` — docs(tool-timeline): propose tool results, background activity and composer interactions (#28588)
- `fed7eaef31` — feat(tool-timeline): separate file navigation from per-call diffs (#28590)
- `4f35b537d0` — refactor(model-speed): list reasoning levels and unify response speed choices (#28697)
- `f551b099bc` — feat(assistant-avatar): refresh default avatars for assistants and product feedback (#28698)
- `4ca63425da` — fix(terminal): preserve captured output when host source metadata rolls (#27935)
- `044040bd03` — feat(tool-timeline): show the shell tail and match background work to its call (#28592)
- `bb595eabc7` — fix(agent-workbench): keep dock toggles in the rightmost header (#28711)
- `fd0cb61ff0` — fix(api-gateway): label Gemini tool-result media with the paired call's emitted toolCallId (#28693)
- `9ef321d34e` — fix(knowledge-search): localize empty kb_search details in tool UI (#28637)
- `70c1d88607` — feat(tool-timeline): present web sources and retain MCP identity (#28594)
- `fd63a8f25e` — feat(skill-marketplace): group skills.sh results and share checkouts for batch installs
- `f89613d67d` — docs(plugin-platform): specify official plugin delivery, service ownership and Agent integration (#28589)
- `c80cb33b71` — fix(plugin-vcs): read local branch names with lstrip=2 for worktree ref conflict checks (#28721)
- `9cd8d7bc5f` — feat(plugin-manifest): validate official plugin contracts offline (#28593)
- `be766e719e` — feat(composer): align questions and approvals with Markdown plans (#28665)
- `5c264b161b` — feat(mcp): route elicitation and task questions to the owning composer (#28667)
- `856ead5157` — feat(skill-marketplace): share repository scans and skill details across registries
- `0ee03a5699` — fix(agent-tasks): show queued task runs as queued, not running (#28729)
- `bac99de3e2` — fix(scheduled-task): render literal task names verbatim in archive/delete dialogs (#28725)
- `5db203fa22` — feat(tool-timeline): distinguish delivery and execution in agent activity (#28669)
- `b917f79b04` — feat(html-artifact): prefer source view by default and copy full source (#28737)
- `fffdbd7ea4` — fix(terminal): skip close confirmation for idle user shells
- `527b8b7ee1` — style(tool-timeline): restore file icons and highlight pressed paths (#28670)
- `18e3be5974` — fix(composer): use session working directory for queued follow-up attachments (#27994)
- `2060e8d46a` — feat(skill-marketplace): group CherryIN packages and install selected collection members
- `8d93a03ef6` — fix(plugins): disable Git and GitHub by default
- `ba41245fec` — refactor(mcp): use SDK 2.6.0 for Events and Tasks (#28740)
- `beee91e390` — feat(marketplace): polish Discover catalogs per the Extensions Center spec (#28638)
- `5b1ab15424` — feat(extensions): lay out My Extensions lists as two-column rows (#28641)
- `e73bb4fa35` — feat(extensions): add pill tabs to Sources and Scan and mark the polish spec implemented (#28642)
- `44e71eaac9` — feat(agent-sessions): show agent logo on workdir session rows (#28748)
- `80f5b040f6` — fix(plugin-vcs): inspect provisioned branch reachability on worktree release (#28017)
- `18c9ad2566` — fix(error-category): ignore quoted parameter echoes in content classification (#28051)
- `4a634c730e` — fix(terminal): offer a fresh shell after exit and restore input on takeover (#28120)
- `56d0917f87` — fix(serialize): preserve shared references in lenient diagnostics (#28408)
- `57f7742163` — fix(provider-errors): explain invalid request header characters in chat (#28417)
- `7ee477f2b0` — fix(extensions): explain blocked packages in the Skills dialog (#28396)
- `2386f881dc` — fix(gen-ui): wrap long button labels within narrow action rows (#28397)
- `d818035306` — fix(terminal): report an unavailable local terminal once with retry guidance (#28119)
- `85fd8abc75` — fix(toast): keep long notification content scrollable within the window (#28422)
- `58e42d4cec` — fix(scheduled-tasks): refresh next-run day labels after midnight (#28754)
- `c96f5d427c` — fix(mcp): preserve transport diagnostic when importing config from file (#28474)
- `79009127da` — fix(image-preview): fit SVG blob previews to the viewport (#28469)
- `c53a039939` — docs(website-docs): synchronize shared content (#28447)
- `8c7913e976` — fix(context-settings): flag saved compression models that cannot chat (#28445)
- `413972b747` — fix(agent-workbench): keep keyboard focus on New tab after closing a tab (#28455)
- `b090f07ef6` — fix(mcp): keep import dialog actions visible when many validation errors are shown (#28479)
- `cb38293d2b` — fix(extensions): group navigation and align discovery and import views (#28761)
- `2ee3ab1d5e` — fix(mcp): allow re-importing exported MCP configs with in-file duplicate entries (#28486)
- `c7634b487e` — fix(agent-session): surface delivery reply contract and accurate delegation denials (#21432)
- `a08c50e14e` — fix(plugins): show Expand when plugin description clips horizontally (#28491)
- `9c438d078b` — fix(i18n): unify pt-PT tab terminology (#28815)
- `84ca71a20b` — fix(chat): show localized route names for percent-encoded self-links (#28543)
- `68251b006c` — fix(stream-text): pace the final text after a delayed frame (#28821)
- `170994ff80` — fix(api-gateway): unwrap provider error objects from TypeValidationError and classify 5xx timeout replies as server (#27978)
- `73c9cfb7a5` — fix(messages): downgrade empty turns to terminal error with structured sentinels (#21340)
- `5755828052` — fix(agent): show the full retained reply in the run process dialog (#28573)
- `3254177550` — fix(coding): require text/html before reading the CodeBuddy Web UI title (#28587)
- `c6f4e1466e` — fix(extensions): use consistent Italian terms for installed plugin skills (#28607)
- `8463cd32c0` — fix(ModelSelector): show all reasoning effort levels in model detail card (#28687)
- `0a1d61e232` — fix(agent): reveal clipped task names in the scheduled run process dialog (#28663) (#28675)
- `88eb419a7d` — fix(scheduled-tasks): open scheduled run conversation in place (#28651) (#28671)
- `0d8f35af64` — fix(mcp): reject resuming expired event triggers (#28774)
- `2e7e74d3c5` — fix(plugins): show readable plugin and session names before sending (#28756)
- `ffd31f4cf7` — fix(plugin-github): open CLI docs link when the GitHub plugin is disabled (#28757)
- `706bf8c3b2` — fix(vcs): skip dirty check when re-selecting current branch (#28773)
- `4cc0e330eb` — fix(ai-messages): preserve alpha when compressing CherryIN images (#28800)
- `f3258a9994` — fix(chat): keep text after NUL in branch previews (#28788) (#28798)
- `9550ccb13e` — fix(launchpad): restore focused tile tooltips after keyboard drag (#28787)
- `24bf4f6036` — docs(website-docs): synchronize shared content (#28795)
- `8c93cc306b` — fix(agent): stop pi-durable runtime rebuild loop after quota exhaustion (#28785)
- `d5456ef6f0` — fix(mcp): localize built-in MCP event pause reasons (#28775)
- `fac69afab5` — test(ai): cover persisted MCP tool image replay on OpenAI-compatible wire (#28655)
- `5f811468c4` — fix(chat): route fallback provider errors to the failed provider settings (#28490)
- `59d2e67e51` — fix(settings): collapse navigation rail in narrow settings window (#28810) (#28818)
- `2771dab606` — fix(extensions): keep install dialog actions inside the viewport (#28830)
- `1b0a7dc312` — fix(i18n): use ajan in Turkish agent model runtime hint (#28828)
- `2982eedacb` — fix(chat-composer): reject retained AiHubMix Astra videos on edited resend (#28558)
- `a52972fac8` — fix(mcp): keep loaded resource preview when refresh fails (#28862)
- `2ee4b39fc7` — fix(composer): show loading state in root quick panel search while MCP catalogs load (#28854)
- `181c72280e` — fix(i18n): localize Locked Use help text in Japanese and German (#28850)
- `6bb049d14f` — fix(ui): raise disabled Computer Use label contrast in dark theme (#28851)
- `5d51cdbb77` — docs(chat-timeline): specify tool grouping, reading position and motion (#28747)
- `cf87cce1de` — fix(agent): disable file preview links for deleted paths in tool details (#28945)
- `d4ade52020` — fix(skills): label manifest plugin subskills as Plugin (#28880)
- `10779ed242` — fix(mcp): show semantic errors for valid JSON previews (fixes #28826) (#28833)
- `5aec954046` — fix(markdown): keep streamed blocks current with Streamdown 2.8.3 (#28970)
- `d0096b4e1b` — fix(mcp): refresh task creation receipt after initial status message (#28895)
- `55022f00b4` — fix(terminal): keep the last character at the right margin (#28882)
- `5830c6e6fa` — fix(terminal): encode Zsh shell commands with ANSI-C quoting (#28883)
- `0fb44e24ad` — fix(coding): honor HTML charset when detecting WorkBuddy Code (#28894)
- `b0d260d92e` — fix(image-generation): surface billing-aware error for unusable image responses (#20860)
- `f41a02bcaa` — feat(backup): allow anchoring automatic backups to a chosen time of day (#21982)
- `8cce5d6fb2` — fix(agent-plan): ignore no-op TaskUpdate without effective changes (#28897)
- `895345ea4d` — fix(web-search): reject malformed Querit status codes (#28896)
- `46feef012b` — feat(chat): explain why Edit is disabled for assistant replies (#28694)
- `d3212f16d1` — fix(model-selector): keep Enter aligned with the visible model after scroll (#28660) (#28680)
- `af7c7b0fba` — fix(retry): recognize structured image format rejections in media retry (#28656)
- `4831a827d1` — fix(plugin-vcs): reject tag names when creating a Git source workspace (#28930)
- `2a9ac44591` — fix(chat): report output-limit finishes as truncated turns (#28834)
- `099aa6c3b0` — fix(local-agents): install prerelease-only npm agents with @latest (#28644)
- `b8b263a497` — fix(agent-runtime-pi-durable): ignore preliminary tool output when openChild checks snapshots (#27547)
- `052bbac855` — fix(api-gateway): show copyable model IDs inline (#26362)
- `5d2bcb5991` — feat(cherry-cloud): send notifications and Subscribe prompts in every region (#26325)
- `bc1a026661` — fix(image-toolbar): use one tab stop with arrow navigation (#26218)
- `4691732563` — fix(attachment-preview): support keyboard scrolling and restore focus (#26219)
- `87ad794704` — test(extensions): align batch mcp.json diagnostics expectation (#28999)
- `85fd164f22` — feat(gen-ui): keep inline UI steady while it streams (#29007)
- `35660fef0e` — docs(verification): export a conversation or selected messages as an image (#29001)
- `573f805e61` — fix(plugin-vcs): resolve current branch from full HEAD ref when a tag shares its name (#29002)
- `785985a606` — fix(command): ignore topic.create shortcut while input is focused (#28996)
- `d621151f9f` — docs(website-docs): synchronize shared content (#29012)
- `82b99d0511` — fix(mcp): ignore live catalog notifications while resource observation is active (#29011)
- `f18910d815` — chore: version packages (#28992)
- `b136f8b9cb` — fix(i18n): correct Japanese HTML preview copy tooltip (fixes #28974) (#28983)
- `4ed14fdb4e` — fix(renderer): improve queued status contrast in dark mode (fixes #28976) (#28984)
- `f86814de95` — fix(markdown): reuse growing tables and paragraphs and smooth formula previews (#29018)
- `1ea26bb53f` — fix(workspace): preserve source forms across tabs and GitHub selection across pages (fixes #28917) (#28924)
- `dd30ad0d17` — feat(chat-timeline): keep tool groups stable while agents work (#28783)
- `cabac589fe` — feat(gen-ui): let models draw UI when it serves the user better (#29000)
- `14076340cf` — fix(knowledge): keep trailing whitespace markers visible in directory titles (#29028)
- `e6bc7577ea` — fix(lockfile): drop redundant @pnpm/exe packageManagerDependencies entry (#28978)
- `1c4edc075a` — feat(agent-sessions): add sidebar Show menu and plugin badge slots (#29030)
- `4534c0a3e0` — feat(plugin-schemas): generate and check official schemas in CI (#28595)
- `48db850832` — feat(plugin-archive): pack and inspect reproducible unsigned .cherry payloads (#28666)
- `5efea860d4` — feat(plugin-pack): add pack and verify commands and CI round-trip checks (#28668)
- `53f3aa868b` — fix(plugin-github): keep forced refreshes ahead of concurrent ordinary reads (#29035)
- `d6164b0a41` — refactor(pi-durable): retire agent-behavior and move tool approval into Main (#29029)
- `5f55838af2` — fix(agent): show timestamps and labeled streams in BashOutput details (#28972)
- `6a6c0953e4` — docs(agent-plugins): specify built-in Agent component ownership (#28716)
- `6353f9429a` — docs(agent-overview): propose host-owned layout and plugin placement (#29034)
- `26d09158e1` — feat(agent-overview): unify section layout and control plugin shortcuts (#29041)
- `a64d31ef91` — fix(extensions): stop the plugin skill badge from overlapping the enable toggle (fixes #29047) (#29050)
- `e8d07ca164` — docs(plugin-platform): specify bundled plugin contract exports (#29052)
- `cd0f1455a4` — fix(i18n): use singular Italian skill count in plugin list (#29054)
- `7f60f8bc44` — fix(mcp): stop rewriting third-party MCP pause reasons as circuit breaker (#29085)
- `ed7696f269` — chore(release): sync v2.2.9 metadata (#29082)
- `cf7f87550a` — fix(mcp): publish resource preview refresh failure as accessibility status update (#29099)
- `78b4eda4bc` — fix(agents): keep Work reply when message references are dangling (#29098)
- `cab6843a1c` — fix(agents): show workspace in plugin send confirmation (#29091)
- `f900a5ae2d` — fix(gen-ui): reserve known chart and image sizes while streaming (#29171)
- `b764282dc3` — fix(vcs): localize Git tag rejection in project creation (#29169)
- `627e0aa00f` — fix(mcp): only pause active MCP event subscriptions to preserve pause reasons (#29158)
