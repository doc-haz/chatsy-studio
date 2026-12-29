# DIESEL — MISIÓN 014-D — Reauditoría dirigida de privacidad v0.2.4

**Verificación de cierre F-01 a F-06 y autorización para iniciar Native Updater**

| Campo | Valor |
| --- | --- |
| Responsable | DIESEL |
| Versión objetivo | CHATSY STUDIO v0.2.4 |
| Commit objetivo | `223be735082e0280b364bd12d42679bc1210cabc` |
| Base auditada | `1613bcacaca9bf541f174af0b0c2d4c436f34d72` (v0.2.3) |
| Ventana | 2026-12-20, 16:27–16:36 UTC |
| Carácter | Reauditoría dirigida, independiente, de solo lectura sobre el checkout activo; pruebas en clon temporal |
| Estado | **AUDITORÍA COMPLETA — esperando autorización del propietario** |
| Veredicto final | **APPROVED WITH CONDITIONS** para uso interno Windows x64 y para iniciar ingeniería de Native Updater; **distribución pública no aprobada** |

## 1. Dictamen ejecutivo

1. **F-01 queda resuelto para los escenarios que lo motivaron y para los formatos ahora documentados.** Reproduje independientemente la exposición anterior con el `LoggerService` real, transports `DailyRotateFile` reales, credenciales 100 % sintéticas y lectura de los archivos escritos. Basic en mensaje/strings anidados, PEM cifrado, Stripe, Slack, GitHub fine-grained, Google OAuth y SAS `sig=` ya no llegan al disco en claro; el archivo real contiene `<redacted>` y conserva diagnósticos benignos. Las pruebas oficiales nuevas pasan: redacción79/79 y LoggerService real18/18 (16 existentes +2 de archivo real).
2. **F-02 queda resuelto.** La denylist de cinco claves fue sustituida por reconstrucción explícita desde `content` + `structuredContent`; el basename también dejó de enviarse en el aviso de media ilegible. Mi sonda independiente reprodujo la fuga anterior y confirmó que ahora desaparecen `_meta`, `metadata`, `isError`, `sourcePath`, `internalNote`, `fileEntryId`, la ruta y el nombre de archivo, mientras se preserva íntegro el negocio dentro de `structuredContent`. Las cinco suites oficiales de replay pasan82/82.
3. **F-03 permanece correctamente documentado como no reproducido y de causa indeterminada.** El documento no lo atribuye al entorno, a concurrencia ni al producto sin prueba. El log original y su copia preservada coinciden en tamaño y SHA-256; no hubo cambio productivo en `src/renderer/utils` ni en la configuración de Vitest. Clasificación residual: **BACKLOG**, no bloqueador.
4. **F-04 queda resuelto en cuanto al falso verde.** Las pruebas que retornaban temprano en Windows ahora usan `it.skipIf`/`itPosix`. Reejecuté fs y dataReset: **113 passed, 16 skipped** (11 en fs,5 en dataReset); el conjunto main ampliado reporta32 skipped coherentes con toda la deuda POSIX conocida. La validación dinámica en Linux sigue **PLATFORM PENDING**; no impide iniciar ingeniería, pero no permite declarar soporte Linux.
5. **F-05 queda resuelto.** El reporte v0.2.4 conserva inventarios pre/post completos, delta clasificado y hashes verificables. Recalculé **+11 agregados, −2 sidecars SQLite efímeros,46 cambiados,223 sin cambio**. Los cinco archivos de usuario/notas/exportaciones/vault conservaron SHA-256 y tamaño. El estado actual del directorio tiene282 archivos = los280 del manifiesto post + los dos sidecars SQLite `-shm/-wal` regenerados; no hay archivo del manifiesto ausente ni cambiado.
6. **F-06 queda complementado de forma suficiente para continuar ingeniería.** Se añadieron pruebas directas y escenarios negativos para las unidades afectadas; reejecuté un superset main de24 archivos: **1,057 passed,32 skipped,2 failed**, con únicamente los dos fallos históricos de `AiService.test.ts`. Las pruebas nuevas de toolchain pasan3/3, incluyendo un shim `.cmd` real bajo cross-spawn; renderer afectado116/116. No es una garantía de cobertura universal ni reemplaza proveedores reales/campo, pero cierra la objeción de que los smoke fueran la única evidencia.
7. **El artefacto es íntegro según verificación independiente.** Recalculé SHA-256 y SHA-512, extraje el ZIP con Python en un entorno temporal y verifiqué1,401 archivos/301 directorios y1,400/1,400 checksums internos. `app.asar` tiene versión0.2.4 y los patrones nuevos de redacción están en los bundles. El ejecutable continúa `NotSigned`, bloqueo público preexistente A-02.
8. **No hay un BLOCKER real para iniciar el desarrollo del Native Updater.** Los residuales de F-01/F-02 son límites documentados de diseño o defensa en profundidad; F-03 es deuda de fiabilidad del arnés; F-04 es validación posterior de plataforma. Nada de ello impide desarrollar detrás de `CHATSY_APP_UPDATES_ENABLED=false`. Esta conclusión **no autoriza activarlo, publicar releases ni distribuirlo**.
9. **La distribución pública sigue sin aprobación.** Persisten bloqueadores externos ya conocidos: Authenticode `NotSigned` (A-02), validación real de proveedores con credenciales del propietario, Linux real, dispositivos físicos/segunda PC/VM limpia/Norton y revisión legal. No son regresiones de v0.2.4 ni deben usarse para impedir que continúe la ingeniería.

**Veredicto final:** **APPROVED WITH CONDITIONS** para aceptación interna controlada Windows x64 y para iniciar ingeniería del Native Updater. **Autorización técnica para iniciar desarrollo: APPROVED — sin BLOCKER.** **Distribución pública: BLOCKED** por los gates externos preexistentes. No se implementó ningún cambio ni se activó ningún workflow.

## 2. Alcance, método y límites

- El checkout activo permaneció en `chatsy-development`, HEAD `223be735082e0280b364bd12d42679bc1210cabc`, árbol limpio. El objetivo tiene padre único `1613bcaca…` y un solo commit nuevo de versión; no se repitieron las auditorías históricas sin cambios que las justificaran.
- Se usó el clon temporal aislado de la auditoría anterior, actualizado a v0.2.4 en su propio Git y con las dependencias ya instaladas con Node26.15.1/pnpm12.6.0. Se eliminaron primero las sondas temporales de014-B. Las pruebas y sondas nuevas se ejecutaron solo en ese clon; el checkout activo nunca recibió escrituras.
- Se leyeron como afirmaciones de EXTRA `DIESEL_FINDINGS_RESOLUTION.md`, `RELEASE_V024.md`, la sección v0.2.4 de `PORTABLE_VALIDATION.md`, el código final y las pruebas. Se inspeccionaron los artefactos de evidencia originales de EXTRA en `%TEMP%\opencode\portable-val-024\evidence`.
- No se reejecutó el recorrido GUI completo de109 aserciones ni un build desde cero. Se verificaron independientemente hashes, estructura ZIP, asar e inventarios; el estado `PASS`,109 aserciones y0 fallos se corroboró en el JSON aportado. Las pruebas unitarias/integración se reejecutaron independientemente bajo Node26.15.1 real.
- Todas las credenciales de las sondas fueron cadenas sintéticas sin valor real. No se accedió a credenciales del propietario ni a secretos de proveedores.
- Límites de alcance: esta reauditoría no reabre U-01..U-12 salvo evidencia de regresión. Los únicos cambios de producción son `redaction.ts`, `LoggerService.ts`, `messageCapabilities.ts`, `messageRules.ts`, `outboundMediaBudget.ts` y versión; el resto son pruebas/documentación/metadatos. Se comprobó que no hay cambios en vault, branding, workflows ni dependencias.

## 3. Resolución F-01 — Privacidad de logs: CERRADO

### 3.1. Qué cambió

- `redactSecretText()` ahora procesa PEM multilínea antes que los demás pases, credenciales en userinfo/query, esquemas Bearer/Basic con heurística para no confundir prosa, patrones conocidos y `maskSecretTokens()` al final. `SECRET_TOKEN_PATTERNS` incorpora Basic autónomo, Authorization no estándar, Stripe clave/webhook, Slack, GitHub clásico/fine-grained, Google API/OAuth/client secret, Azure SAS/claves compartidas, Groq, xAI, Perplexity, Hugging Face, GitLab, AWS `ASIA`, URLs sensibles y PEM `PRIVATE KEY`/`ENCRYPTED PRIVATE KEY` entre otras variantes.
- `LoggerService.ts:91-104` ahora aplica `safeText()` completo a todo string anidado; `:329` aplica `safeText(message)` al mensaje de archivo; y antes de persistir/observar vuelve a ejecutar `sanitizeLogValue(entry)` como defensa en profundidad. Se conserva `isSensitiveKey`, la redacción de `env`/`args`, la exención solo para contadores numéricos de tokens y la protección del observador de errores.
- La documentación `PRIVACY.md` fue acotada correctamente: cobertura por campos/patrones, no DLP universal; pueden persistir secretos arbitrarios, texto libre en prompts y valores bajo nombres no sensibles; los sidecars de auditoría contienen rutas/hashes y deben tratarse como metadatos sensibles. Ya no afirma cobertura universal de Basic/PEM que el código no tenga.

### 3.2. Verificación oficial reejecutada por DIESEL

| Prueba | Resultado independiente |
| --- | --- |
| `src/shared/utils/__tests__/redaction.test.ts` | **79 passed /79**, incluye los26 casos nuevos de formatos, PEM, URLs, JSON, cabeceras, líneas benignas y contadores |
| `LoggerService.test.ts` | **16 passed /16**, conserva redacción por campo y contadores |
| `LoggerService.fileRedaction.test.ts` | **2 passed /2**, instancia real con `DailyRotateFile`, escribe y lee `.log` de disco; verifica secreto ausente y benigno presente |

### 3.3. Reproducción independiente DIESEL con LoggerService real

Se creó una sonda temporal propia, distinta de la prueba de EXTRA, que importa el `LoggerService` real sin mocks de logger/winston y usa los transports reales `DailyRotateFile` en un directorio temporal. Se registraron cadenas sintéticas en mensaje principal, campo anidado, objeto serializado, contexto, error y stack, además de un mensaje independiente por cada formato de proveedor.

- **Resultado en disco:** el archivo capturado tras `finish()` tiene **3,470 bytes**, contiene **27 marcadores `<redacted>`** y ninguno de los valores sintéticos completos. Comprobaciones exactas: `Basic raw_present=False`, Bearer `False`, Stripe `False`, Slack `False`, GitHub `False`, Google OAuth `False`, Azure SAS `False`, cuerpo del PEM `False`. Los mismos valores tampoco aparecen en el mensaje, el campo `note`, `pemNote`, el JSON anidado, `context`, `errorMessage` ni `stack`.
- **Formatos cubiertos por la sonda real:** Authorization Basic en mensaje y `note`; Bearer; `sk_live_…`; `xoxb-…`; `github_pat_…`; `ya29.…`; URI con userinfo/query `sig=`; `-----BEGIN ENCRYPTED PRIVATE KEY-----…-----END…`. El cuerpo Base64 sintético del PEM tampoco queda.
- **Diagnósticos preservados:** `GET /v1/models 200 in 42ms promptTokens=123 author: Jane id=sk-short`, `model=kept-model`, `context-canary`, `nested-canary`, `json-canary`; contadores numéricos `promptTokens:42`, `totalTokens:77` y `promptTokens:123`, `totalTokens:456`; `note: retry used Bearer authentication after 250ms`. La prueba oficial benigna equivalente también pasa. Un campo de objeto llamado `author` sigue redactándose por el stem preexistente `AUTH`; es el comportamiento anterior de `isSensitiveKey`, no una regresión de esta misión.
- **Sobre-redacción conservadora:** cuando una línea contiene `Authorization: Basic <token>`, el pase estructural puede redactar el resto de la línea; en la sonda el texto posterior al encabezado dejó de ser diagnóstico. Es un precio de privacidad aceptable, no un defecto de seguridad ni pérdida de datos. Los diagnósticos en una línea separada se preservan.
- **Límite confirmado:** una firma Azure aislada sin `sig=` es indistinguible de alta entropía arbitraria y puede persistir; con la forma documentada `sig=<firma>` se redacta. Del mismo modo, un secreto aleatorio sin prefijo, formato o nombre sensible puede persistir. Está explícitamente admitido en `PRIVACY.md:96-103`, no es un incumplimiento de la cobertura anunciada.

**Resolución:** **CERRADO — F-01 corregido**. Severidad original MEDIUM resuelta para los escenarios reproducidos y la lista anunciada. El residual «no es DLP universal» se clasifica **BACKLOG** aceptado; no bloquea ingeniería. No se encontró regresión funcional por la redacción.

## 4. Resolución F-02 — Replay MCP: CERRADO / ENDURECIDO

### 4.1. Implementación definitiva

- `unformattedMediaContent()` (`messageCapabilities.ts:201-217`) reconstruye el resultado MCP **solo** desde `content` y `structuredContent`. Todo hermano superior se descarta, incluidos `_meta`, `metadata`, `isError`, `sourcePath`, `fileEntryId`, `internalNote` o nombres arbitrarios.
- `hasUnformattedEnvelopeMetadata()` (`:226-232`) permite normalizar también resultados MCP solo texto cuando existen marcadores `metadata`/`_meta`/`isError`, o cuando hay `structuredContent` acompañado por un hermano no protocolario. Un objeto `{content:[…], campoNegocio:…}` sin marcadores MCP no se toca, para no destruir resultados de herramientas no MCP; un `{content, structuredContent}` estándar sin media tampoco se reescribe. Esto es una excepción deliberada y documentada, no una denylist de seguridad para envelopes MCP identificables.
- `messageRules.ts:554-567` ya no pasa `name`/`ref.sourcePath` a `formatUnavailableMediaPlaceholder`. `outboundMediaBudget.ts:318-328` eliminó `name` y `sourcePath` del contrato y produce siempre `"media"` con modalidad, MIME y dimensiones opcionales. No se envía basename, ruta, `fileEntryId` ni detalle de excepción.
- `structuredContent` se conserva íntegro, incluidas claves anidadas arbitrarias. Es la carga de negocio autorizada del servidor MCP; si el servidor coloca allí datos privados, el modelo los verá por diseño. Este límite está explícito en la documentación y en el código.

### 4.2. Evidencia oficial reejecutada

Los cinco archivos dirigidos pasaron **82/82**: `messageCapabilities.test.ts`, `outboundMediaBudget.test.ts`, `toolMediaStore.test.ts`, `durableMediaExtension.test.ts`, `reactiveMediaRetry.test.ts`. Incluyen allowlist, metadata superior arbitraria, preservación de negocio, MCP activo/inactivo, solo texto, visión vs texto, presupuesto multi-paso, media ilegible, restauración posterior y ausencia de ruta/nombre/ID. Las pruebas reales OpenAI-compatible serializan el body y comprueban los centinelas.

### 4.3. Sonda independiente DIESEL

Se ejecutaron tres verificaciones temporales propias sobre el código final:

1. **Replay con imagen y envelope enriquecido.** Entrada con `content`, `structuredContent` (incluidos `inventoryId`, `stock`, `customField` anidado), `_meta`, `metadata`, `isError`, `sourcePath`, `internalNote`, `fileEntryId`. La salida serializada contiene texto visible, imagen y el JSON de negocio; **no contiene** `INTERNAL_META_SENTINEL`, `INTERNAL_METADATA_SENTINEL`, `ARBITRARY_TOP_LEVEL_SENTINEL`, `file-entry-internal-sentinel`, `C:/Users/synthetic/private` ni `medical-report.png`. Los tres valores de negocio anidados sí sobreviven, incluso una propiedad interna de `structuredContent` llamada `sourcePath` con un valor de negocio: el contenido de negocio no se filtra por nombre.
2. **MCP solo texto y no-MCP.** Un resultado `{content, _meta, sourcePath, internalNote}` offline se convirtió en texto visible sin ninguno de los centinelas internos. Un `{content, structuredContent}` solo de texto y un `{content, customBusiness}` no MCP quedaron intactos, según el contrato declarado.
3. **Placeholder de media ilegible.** Llamé `formatUnavailableMediaPlaceholder()` pasando además `name: diagnostico-clinico-paciente.png` y `sourcePath` mediante un cast. La salida fue exactamente `[image attachment unavailable: the stored image file could not be read; "media" (image/png, 320x240px).]`: sin nombre, sin ruta, sin identificador; MIME y dimensiones sí.

**Resolución:** **CERRADO — F-02 endurecido y verificado**. La denylist desapareció de la ruta de reconstrucción; el basename fue eliminado. El residual de `structuredContent` es carga de negocio por diseño y los objetos no MCP sin marcadores se preservan; clasificación **BACKLOG / riesgo aceptado**, no bloquea ingeniería ni autoriza a tratar el replay como sanitizador de datos de negocio.

## 5. Resolución F-03 — Incidente renderer: DOCUMENTADO, BACKLOG

- **Estado documental correcto:** `DIESEL_FINDINGS_RESOLUTION.md:126-147` y `RELEASE_V024.md:29-30,187-189` dicen «no reproducido, causa indeterminada»; no atribuyen el fallo a entorno, concurrencia ni producto. Conservan las dos corridas independientes DIESEL de101 archivos/1,888 pruebas y la recomendación de capturar código real, WER/minidump y limitar workers si reaparece.
- **Evidencia intacta:** original `renderer-broader-023.log` y copia preservada: **15,498 bytes**, SHA-256 `83d2e06aaa207f8ae327cc5d1b29d3c9b19741c76ba6060eb21d4fea9d4b82c3`, mtime2026-12-20T11:43:07Z. El log de reintento preservado:16,282 bytes, SHA-256 `19710232c427ba97f953061bd8eb10cdb49c8271dd029ba6e6d21f308881fc66`, coincide con el valor documentado.
- **Sin cambio de producto:** no hay diferencias v0.2.3→v0.2.4 en `src/renderer/utils/**` ni en configuración Vitest. No se repitió la suite amplia porque no hay evidencia de regresión ni cambio relacionado; se mantiene el resultado histórico de DIESEL y la recomendación de CI.

**Resolución:** **SATISFECHO documentalmente**. El residual sigue **BACKLOG** de fiabilidad del arnés, riesgo LOW para producto; no es BLOCKER ni RELEASE BLOCKER.

## 6. Resolución F-04 — Pruebas POSIX: falso verde CERRADO; ejecución PLATFORM PENDING

- `fs.test.ts` ahora define `itPosix = it.skipIf(process.platform === 'win32')`: las10 pruebas POSIX de modos/umask/streams/rename usan ese wrapper y ya no ejecutan `return` temprano. `dataReset.test.ts` convirtió igualmente sus5 pruebas POSIX de fsync/durabilidad. No quedan retornos tempranos `if (win32) return` en esos archivos (grep independiente).
- **DIESEL reejecutó** `fs.test.ts` + `dataReset.test.ts` con reporter verbose: **113 passed, 16 skipped** (11 en fs —10 convertidas más1 POSIX preexistente— y5 en dataReset). Las líneas `↓ … skipped` incluyen expresamente las dos pruebas antes falsas: conservar modo existente tras `atomicWriteFile` y tras `atomicWriteIfUnchanged`, además de umask, streams y fsync de dataReset. El total de cuatro archivos FS/dataReset es **122 passed,27 skipped** (se suman11 symlinks de U-06b).
- El superset main de DIESEL reporta **32 skipped**: coinciden con los16 anteriores +11 symlinks +2 retención de backups +3 restore POSIX preexistentes. No hay un nuevo `passed` ficticio entre las pruebas modificadas.
- **Sigue pendiente:** ejecutar en Linux real Ubuntu/ROG Ally X las pruebas POSIX/symlink/fsync/rename y, cuando exista ZIP Linux, su validación. Hasta entonces no puede declararse soporte Linux estable ni usarse esta evidencia para aprobar una distribución Linux del updater.

**Resolución:** **CERRADO en cuanto al reporte honesto de skipped/falso verde**. El residual de ejecución Linux es **PLATFORM PENDING**, no BLOCKER para iniciar ingeniería; es condición de habilitación/soporte Linux y gate de release para esa plataforma.

## 7. Resolución F-05 — Inventarios, delta y datos de usuario: CERRADO

### 7.1. Evidencia verificada por DIESEL

| Evidencia | Bytes | SHA-256 recalculado |
| --- | ---: | --- |
| `validation-report.json` | 209,864 | `426f9e4bdd4325b10c239cf26b9958f766bb29c3b9a984e490cdac3cdf1862d5` |
| `pre-update-manifest.json` | 48,667 | `cf044ea4acc4ad2c5b35c393936133f9f6058f6969aff5d68c800f072ff3d3d0` |
| `post-update-manifest.json` | 50,294 | `3ecdd9ae805c1d36ba56960cf20e09587137b023abb1d7c03634b91fa6197a59` |
| `updated-manifest-delta.json` | 69,719 | `3146812cf379e9d78741114c5de32c0ce1223d5bf5ce86223bda253b03fc1b2f` |

El SHA-256 del reporte coincide con `validation-report.sha256.txt`. El JSON indica `status=PASS`, **109 assertions**, `failures=[]`. `updatedManifest.full` es exactamente igual al manifiesto post; `preUpdate.manifest` es igual al manifiesto pre. Ya no se pierde la lista completa: la debida trazabilidad de F-05 existe.

### 7.2. Recuento independiente del delta

| Conjunto | Cantidad | Detalle comprobado |
| --- | ---: | --- |
| Pre | **271** | Manifiesto completo con ruta relativa, tamaño y SHA-256 |
| Post | **280** | Manifiesto completo; incluye `updatedManifest.full` |
| Agregados | **11** | 1 respaldo cifrado del vault exportado por el validador; 2 sidecars `*-audit.json`; 7 `LOG.old` de rotación Chromium/LevelDB; 1 `profile/GrShaderCache/f_000009` de estado de perfil Chromium |
| Eliminados | **2** | Solo `profile/Data/cherrystudio.sqlite-shm` y `cherrystudio.sqlite-wal`, efímeros de SQLite; `unexpectedRemoved=[]`. No son datos de usuario y el motor los regenera |
| Cambiados | **46** | 2 logs app; 1 `profile/cache.json`; 19 estado Chromium; 16 marcadores `.version` de skills/agentes; 1 SQLite principal; 7 `LOG` de LevelDB por uso normal |
| Sin cambio | **223** | 271−2−46 = 223; 280−11−46 = 223 |

Los cinco archivos protegidos del manifiesto pre/post conservaron tamaño y SHA-256: `credentials/vault.json`; export UTF-8 con acentos/Ñ/CJK/emoji; `user-files/nota-personal-024.md`; `user-files/sub/archivo-ñandú.txt`; `user-notes/nota-portable-024.md`. El delta los identifica como `preservedUserEntries`. No hay pérdida, corrupción ni migración no justificada de datos de usuario.

### 7.3. Estado actual y medición de logs

- Al revisar el directorio actual de evidencia, DIESEL encontró **282** archivos, no280: comparado con el manifiesto post hay **0 faltantes, 0 hashes cambiados y2 extras**, precisamente los sidecars SQLite `-shm` (32,768 bytes) y `-wal` (0 bytes) que el propio delta había clasificado como efímeros. Es el comportamiento esperado de SQLite al volver a abrir la base; no invalida el corte post280 y ahora es observable gracias a los manifiestos completos.
- **Logs:** métricas del reporte verificadas aritméticamente:2 `.log` =82,355+10,798=**93,153 bytes** en disco/UTF-8 y92,813 unidades UTF-16/code points;4 sidecars `*-audit.json` =**2,528 bytes**; total6 archivos escaneados. Ahora se registran por separado `diskBytes`, `utf8Bytes`, `utf16CodeUnits`, `codePoints` y SHA-256; ya no se etiqueta una longitud UTF-16 como bytes. Los sidecars contienen rutas/hashes y están reconocidos como metadatos sensibles en privacidad. La búsqueda de las cuatro credenciales sintéticas dio `false` en todas y el reporte conserva el primer intento fallido como evidencia histórica.

**Resolución:** **CERRADO — F-05 corregido**. Severidad original LOW de evidencia eliminada. No requiere cambios de producto adicionales. El residual `structuredContent` de F-02 o los secretos arbitrarios de F-01 no deben confundirse con este inventario.

## 8. Resolución F-06 — Cobertura funcional U-01..U-12: CERRADO / COMPLEMENTADO

DIESEL evaluó la matriz de `DIESEL_FINDINGS_RESOLUTION.md §7` contra el diff real y las pruebas ejecutadas. Los cambios de producción se limitan a las defensas F-01/F-02; el resto de la cobertura U-01..U-12 es la ya validada en v0.2.3 más pruebas nuevas de toolchain y regresiones específicas.

| Unidad | Evidencia funcional / negativa añadida o reejecutada | Evaluación DIESEL |
| --- | --- | --- |
| U-01 Node/pins | `chatsy-014c-hardening.test.ts` nuevos: `.node-version`, `.nvmrc`, `engines`; DIESEL ejecutó Node26.15.1 real | **CUBIERTA.** 3/3 scripts; no afecta Electron45.2.2 Node24.22.2 |
| U-02 Redacción | 79 redaction (26 casos nuevos) +16 Logger +2 archivo real + sonda DIESEL independiente de Basic, Bearer, Stripe, Slack, GitHub, Google, Azure, PEM; negativos `promptTokens/author/prosa` preservados | **CUBIERTA Y MEJORADA.** Ya no depende de un mock de transporte; se leyó archivo real |
| U-03 Replay MCP | `messageCapabilities`, `outboundMediaBudget`, `toolMediaStore`, `durableMediaExtension`, `reactiveMediaRetry`: allowlist, negocio anidado, solo texto/offline, activo/inactivo, visión/texto, presupuesto, ilegible y restauración; DIESEL añadió sonda propia | **CUBIERTA.** 5 archivos/82 passed; sin fuga conocida fuera de `structuredContent` de negocio |
| U-04 Restore/cuarentena | `restorePromotion`, `dataReset`, `dataReset.paths`, `backupRestoreGate`, `restoreJournal` ejecutados en superset DIESEL; crash pre/post, revert, staging rename fallido, markers, allowlist | **CUBIERTA en Windows.** Tres fsync POSIX preexistentes siguen skipped; sin cambio productivo respecto a v0.2.3 |
| U-05 Retención | `LegacyBackupManager.retention`, `LegacyBackupManager`, `AutoBackupService`: timestamp/mtime/name, empates, symlinks, desaparecidos | **CUBIERTA en Windows.** 2 pruebas symlink skip siguen PLATFORM PENDING Linux |
| U-06 Escritura atómica | `fs.test`, `fs.atomic-write-symlink`: modos POSIX ahora skipped honestos, OCC, abort/commit, rename lock, enlaces colgantes/ELOOP | **CUBIERTA estáticamente/Windows para lógica común; PLATFORM PENDING dinámico POSIX.** No hay falsos passed nuevos |
| U-07 Modelos locales | `downloadEngine`, `bundleDownload`, `BundleInstaller`, `LocalModelsSection`: mirrors, sanitización, digest inválido, cancelación, runtime | **CUBIERTA con fixtures/mocks.** Sin descarga real de red exigida para este cierre |
| U-08 Host API | `api.test`, `useProviderEndpointActions`, renderer afectado116 passed | **CUBIERTA** entrada malformada, controles, protocolos, reset |
| U-09 Namespace | `AiService.test` cinco casos nuevos pasan; archivo completo220 pass/2 fail históricos; DIESEL confirmó diff vacío v0.2.3→v0.2.4 | **CUBIERTA.** Fallos no ocultados |
| U-10 `tool_choice` | `customParamsFetch`, `buildAgentParams`: sin tools/functions se omite; con tools/SDK choice se conserva | **CUBIERTA** por pruebas de body HTTP/mock |
| U-11 Cancelación MCP | `ClientMcpConnection.tasks`: close/abort/timeout, sin cancelTask espurio, moderno/legacy | **CUBIERTA** con InMemoryTransport/mocks; no servidor externo real |
| U-12 cross-spawn | `chatsy-014c-hardening.test.ts`: versión raíz7.1.2 y shim `.cmd` real con argumentos; DIESEL3/3 | **CUBIERTA Windows**, la plataforma donde ocurre la regresión |

**Pruebas DIESEL (independientes, Node26.15.1):** redaction79 passed; Logger official18 passed; F02 oficial82 passed; FS/dataReset cuatro archivos122 passed/27 skipped; scripts nuevos3 passed (incluido shim real `.cmd`); renderer afectado116 passed; main superset24 archivos **1,057 passed,32 skipped,2 failed**; AiService aislado **220 passed,2 failed de222**. El reporte EXTRA de main22/1,020 passed es coherente: DIESEL añadió dos archivos consumidores existentes (backupRestoreGate/restoreJournal) y sumó37 pruebas verdes; el total cambia, no los fallos.

**Resolución:** **CERRADO/complementado para autorizar ingeniería**. La cobertura nueva es pertinente, negativa y suficiente para afirmar que las defensas F-01/F-02 funcionan y que U-01..U-12 no carecen por completo de pruebas directas. Residuales que no bloquean: proveedores reales, hardware físico, Norton/legal, Linux; son gates de publicación/validación de campo, no Blockers de desarrollo. Los109 smoke siguen siendo valiosos para empaquetado/actualización, no se presentan como cobertura universal ni se exige cobertura del100 % de deuda histórica para continuar.

## 9. Integridad del artefacto v0.2.4

| Comprobación | Resultado DIESEL |
| --- | --- |
| ZIP | `dist\CHATSY-STUDIO-0.2.4-win-x64-portable.zip`, **449,391,837 bytes**, mtime2026-12-20T16:10:51.897Z |
| SHA-256 | `9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad`; coincide con `SHA256SUMS-0.2.4.txt` y `RELEASE_V024.md` |
| SHA-512 | `bbf3d8f9072bc5db08f865f75808237644c2d1701c903b8641630af8ee13a6546541d5d8bbd2e5466ce62e8ccc6ab96389cc0043f7491fd8933c8be8616c79b0`; coincide con `SHA512SUMS-0.2.4.txt` y el informe |
| Extracción independiente | Python `zipfile`: **1,702 entradas =1,401 archivos +301 directorios**, **1,115,417,256 bytes**, 0 nombres absolutos/`..`/duplicados/binarios,0 symlinks,0 cifrado,0 CRC fallido |
| Manifiesto interno | `SHA256SUMS.txt`:1,400 entradas; **1,400/1,400 hashes verificados**, sin mismatch/faltante/sobrante |
| `app.asar` |20,498 entradas; `version=0.2.4`, `name=chatsy-studio`, `productName=CHATSY STUDIO`, `license=AGPL-3.0-or-later`,279 JS main; `chatsy-portable.json` formato1; sin `chatsy-data` ni `app-update.yml` incluidos |
| Marcadores empaquetados | `github_pat_`, `GOCSPX-`, `SharedAccessKey`, `whsec_` en `LoggerService-*.js` y `redaction-*.js`; `attachment unavailable` en persistedToolOutput; `Original path:` ausente; también presentes AWS/Google/CommandCode y marcadores U-04/U-05 de v0.2.3. El bundle de redacción creció de2,013 a7,542 bytes, consistente con el endurecimiento |
| Firma | `Get-AuthenticodeSignature` → **NotSigned**. Riesgo/release blocker preexistente A-02, no regresión |
| Históricos | ZIP v0.2.3 SHA-256 `f1de6b22…a8ffc` y v0.2.2 `dd16b8b1…4eb0` sin cambio; checksums v0.2.2/v0.2.3 con los mismos hashes que la auditoría anterior |

**Veredicto de integridad del artefacto: PASS / VERIFIED.** Los hashes y el contenido extraído son autoconsistentes con la versión/anuncio de EXTRA.

## 10. Regresiones, preservación y deuda AiService

### 10.1. Regresiones

- No se encontró regresión nueva en las pruebas dirigidas. El único archivo con fallos en el superset main es `src/main/ai/__tests__/AiService.test.ts`; todos los demás pasaron (23 archivos verdes de24) y el renderer/scripts/shared pasaron.
- **AiService sigue sin ocultarse:** `git diff --exit-code 1613bcaca… 223be73508 -- src/main/ai/__tests__/AiService.test.ts src/main/ai/AiService.ts` devuelve0 (sin diferencias). No hay `.skip`, `.only`, `.todo` ni `it.skipIf` en el archivo. El archivo SHA-256 es `d4fcd35352b66994b69c4daeaf937f48c8894b78bb0855a569e0285a9dc768c0`.
- Ejecución v0.2.4 aislada: **220 passed,2 failed,222 casos**. Fallos idénticos a v0.2.3/base v0.2.2: CherryIN espera `image/png` y recibe `image/webp`; imagen Google vacía espera inglés y recibe español localizado. Las cinco filas nuevas de U-09 pasan. Deuda histórica **BACKLOG**, no introducida ni empeorada y no bloquea esta reauditoría.
- La eliminación del falso verde POSIX redujo los `passed` aparentes y aumentó los skipped a32 en el conjunto dirigido; no es una regresión de producto sino medición correcta. La validación amplia del renderer F-03 no se repitió porque no hubo cambios en esa ruta.

### 10.2. Preservación de contrato

| Requisito | Evidencia v0.2.4 |
| --- | --- |
| ALWAYS PORTABLE | ZIP autocontenido con `chatsy-portable.json` formato1; `app-update.yml` ausente; sin cambios de layout. `CHATSY_APP_UPDATES_ENABLED=false` y telemetría `false` en código; Electron45.2.2 y dependencias sin cambios; solo `package.json` cambia versión |
| PRIVACY FIRST | Defaults privacidad/actualización/telemetría falsos siguen según validación aportada y constantes; redacción reforzada; documentación ahora reconoce límites; sidecars declarados sensibles. Residuos no-DLP aceptados y documentados |
| Vault | Cero cambios en `src/main/services/credentials`; la actualización0.2.3→0.2.4 aportada conserva vault bloqueado/desbloqueo/respaldo cifrado/restauración; `vault.json` hash pre=post y ninguno de los archivos protegidos cambió |
| Branding / alcance | Cero cambios en `resources/chatsy-branding`, EmojiPicker o workflows; no funciones nuevas ni merge upstream; versión CHATSY `0.2.4`, upstream referencia sigue `2.2.8`; solo pruebas/docs/metadatos acompañan la defensa F-01/F-02 |
| Unicode / i18n | Export y archivos con acentos/Ñ/CJK/emoji preservados por hash; logs y validación sin U+FFFD según evidencia; no se modificaron catálogos de idioma |
| NOVA | Los archivos de política raíz `PRIVACY.en.md`, `SECURITY.md`, `SECURITY.es.md`, docs/user, README y workflows no fueron tocados por el objetivo; `PRIVACY.md` propio sí se actualizó correctamente. El commit de EXTRA es único y separado del historial NOVA |

## 11. Clasificación de residuales según la política de cierre

| Residual | Clasificación | Motivo / efecto |
| --- | --- | --- |
| Secretos arbitrarios, alta entropía sin prefijo/formato, texto libre en prompts o valores bajo nombres no sensibles pueden persistir en logs/sidecars | **BACKLOG** | Límite explícito de una defensa por patrones, no DLP. `PRIVACY.md` ya lo dice. No bloquea ingeniería ni distribución por sí solo; revisar logs antes de compartir |
| `structuredContent` se preserva íntegro y puede contener datos privados decididos por el servidor MCP; objetos no-MCP sin marcadores no se reconstruyen | **BACKLOG / diseño aceptado** | Es la carga de negocio que el modelo debe recibir; filtrarla por nombre rompería herramientas. Campos superiores internos/arbitrarios ya no se envían para envelopes MCP. No bloquea ingeniería |
| F-03 `0xC0000005` no reproducido, causa indeterminada | **BACKLOG** | Riesgo de fiabilidad del arnés, sin defecto de producto demostrado. Documentación honesta y evidencia preservada; capturar dump si reaparece. No bloquea ingeniería |
| Validación POSIX/Linux real (modos, umask, symlink, fsync, TAR.GZ Linux) | **PLATFORM PENDING** | No puede ejecutarse en Windows; las pruebas ahora se reportan skipped. No es BLOCKER de ingeniería; sí condición para soporte Linux y antes de habilitar updater Linux |
| AiService: dos fallos históricos ajenos a U-09 | **BACKLOG** | Sin cambios ni ocultamiento; deuda correctiva separada. No bloquea F-01..F-06 ni Native Updater |
| A-02 Authenticode `NotSigned` | **RELEASE BLOCKER** | Impide distribución pública confiable; no impide seguir desarrollando ni usar internamente con hashes verificados |
| Validación real de proveedores con credenciales del propietario, USB/segunda PC/VM limpia/Norton/legal N-07 | **RELEASE BLOCKER / gates de publicación** | Validación externa pendiente, no regresión de esta misión. No bloquea ingeniería; debe cerrarse o aceptarse explícitamente antes de publicar |
| Native Updater no implementado; feature flag falso; faltan llaves/certificados/canal público/aprobaciones | **No es un blocker de desarrollo: es el trabajo y los prerrequisitos de su misión** | La autorización técnica para iniciar desarrollo no autoriza activar, publicar, generar certificados reales ni distribuir. Se requiere autorización separada del propietario para esas acciones |

**BLOCKER para iniciar desarrollo de Native Updater: NINGUNO.** No se está exigiendo cerrar toda la deuda histórica ni los gates de release para empezar ingeniería. Las condiciones de abajo separan claramente desarrollo, activación y publicación.

## 12. Veredictos independientes y autorización

| Pregunta / dimensión | Veredicto DIESEL |
| --- | --- |
| Resolución F-01 | **CERRADO / APROBADO.** Exposición original corregida y comprobada con logger/archivo real. Límite no-DLP en BACKLOG y documentado |
| Resolución F-02 | **CERRADO / APROBADO.** Allowlist `content`+`structuredContent`, sin rutas/IDs/basename en media ilegible; negocio preservado. Límite de negocio en BACKLOG |
| Resolución F-03 | **DOCUMENTADO CORRECTAMENTE.** No reproducido, causa indeterminada; BACKLOG de arnés, sin cambio de producto |
| Resolución F-04 | **CERRADO el falso verde.** Ejecución POSIX real: **PLATFORM PENDING**, no blocker de ingeniería |
| Resolución F-05 | **CERRADO / APROBADO.** Inventarios completos, delta reconciliado, datos de usuario/vault preservados, métricas de bytes correctas |
| Resolución F-06 | **CERRADO / COMPLEMENTADO.** Cobertura funcional directa adecuada para ingeniería; residuales de campo en gates de publicación |
| Integridad del artefacto | **PASS / VERIFIED.** SHA-256, SHA-512, ZIP, manifiesto interno y asar coherentes; NotSigned conocido |
| Uso interno Windows x64 | **APROBADO.** Candidato v0.2.4 apto para validación/uso interno controlado con hashes verificados; logs tratados como sensibles; no es release público |
| Autorización técnica para iniciar desarrollo del Native Updater | **APPROVED — sin BLOCKER.** El propietario puede autorizar a EXTRA a comenzar la ingeniería detrás de `CHATSY_APP_UPDATES_ENABLED=false`, con entorno aislado/fixtures y sin activar workflows ni publicar |
| Autorización para activar o distribuir el Native Updater | **NO OTORGADA por esta auditoría.** Es una decisión posterior del propietario tras implementación, pruebas de la spec, criptografía real, canal, plataforma y validación de campo |
| Distribución pública de v0.2.4 | **BLOCKED** por RELEASE BLOCKERs externos preexistentes (A-02 NotSigned, validaciones reales pendientes); no bloqueada por F-01..F-06, que están resueltos o correctamente acotados |

**Veredicto final de la misión: APPROVED WITH CONDITIONS.**

Condiciones que acompañan la aprobación, ninguna de las cuales impide iniciar ingeniería:

1. Mantener Native Updater detrás de la bandera falsa mientras se desarrolla; no activarlo ni publicar artefactos como resultado de esta autorización técnica.
2. Tratar logs y sidecars como sensibles: la redacción es mejor esfuerzo por campos/patrones, no DLP; no prometer cobertura universal ni compartir logs crudos.
3. Mantener F-04 como **PLATFORM PENDING** hasta ejecución Linux real; no declarar soporte Linux ni habilitar updater Linux sobre evidencia Windows.
4. No presentar F-03 como causa ambiental confirmada; si reaparece, capturar código/dump/memoria y acotar workers en CI.
5. Mantener los gates de distribución pública (Authenticode, proveedores reales, hardware/VM/Norton/legal) hasta cierre o aceptación explícita del propietario. Esta condición afecta publicar, no continuar ingeniería.

## 13. Checkpoints y cierre

- **Checkpoint 1 —16:27–16:30 UTC:** baseline v0.2.4, padre único, diff de producción acotado, documentos/evidencia localizados, clon aislado actualizado. Guardado en el informe de trabajo.
- **Checkpoint 2 —16:30–16:35 UTC:** F-01/F-02 reproducidos independientemente y corregidos; suites oficiales y sondas propias; F-04 skipped verificados; F-03 evidencia/hash; hashes y extracción del artefacto; F-05 manifiestos y delta; pruebas renderer/scripts/main; guardado.
- **Checkpoint 3 —16:35–16:36 UTC:** cierre consolidado, clasificación de residuales, veredictos y condiciones; checkout activo revalidado sin cambios. Este documento es el informe final.

**No se modificó código, no se hicieron commits/merges/push, no se activaron workflows ni releases y no se usaron credenciales personales. DIESEL espera la autorización del propietario para cualquier paso posterior.**
