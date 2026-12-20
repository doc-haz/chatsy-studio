# CHATSY STUDIO v0.2.4 — Resolución de hallazgos DIESEL (MISIÓN 014-C)

- **Fecha:** 2026-12-20.
- **Rama:** `chatsy-development`.
- **Commit base:** `1613bcacaca9bf541f174af0b0c2d4c436f34d72` (v0.2.3).
- **Fuente obligatoria:** `C:\Azuara\CHATSY_AUDITS\DIESEL_AUDIT_V023.md` (MISIÓN 014-B), leída íntegramente.
- **Objetivo:** cerrar o acotar F-01..F-06 y la deuda de `AiService`, consolidar v0.2.4 y entregar
  evidencia reproducible para la reauditoría dirigida de DIESEL.
- **Alcance preservado:** `ALWAYS PORTABLE`, `PRIVACY FIRST`, sin funciones nuevas, sin cambios de
  branding, sin Native Updater, sin merge upstream masivo, sin push ni release público.

## 1. Estado de cierre

| Hallazgo | Severidad 014-B | Decisión 014-C | Evidencia principal | Límite / pendiente |
|---|---|---|---|---|
| **F-01** Privacidad de logs | MEDIUM | **Corregido en implementación y pruebas** | `redaction.ts`, `LoggerService.ts`, `redaction.test.ts` (79), `LoggerService.test.ts` (16), `LoggerService.fileRedaction.test.ts` (2, archivos reales) | Cobertura por campos/patrones, no DLP universal; texto libre o secretos sin formato reconocido pueden persistir; revisar logs antes de compartir |
| **F-02** Replay MCP | LOW (defensa en profundidad) | **Endurecido** | Reconstrucción explícita `content` + `structuredContent`; basename omitido en media ilegible; `messageCapabilities.test.ts`, `toolMediaStore.test.ts`, `outboundMediaBudget.test.ts` | `structuredContent` es carga de negocio del servidor y se conserva íntegro; los campos superiores no estándar ya no se reenvían |
| **F-03** Terminación nativa renderer | LOW producto / MEDIA arnés | **Registrado, no reproducido, causa indeterminada** | Evidencia original preservada con SHA-256; dos corridas DIESEL 101 archivos/1,888 pruebas PASS | Sin cambio de código productivo; seguimiento en CI con `maxWorkers`/captura de minidump si reaparece |
| **F-04** Pruebas POSIX no ejecutadas | LOW QA/portabilidad | **Corregido el reporte falso-pass; validación Linux trasladada** | `fs.test.ts` y `dataReset.test.ts` usan `it.skipIf`/`itPosix`; `vitest` las reporta `skipped` | La validación dinámica POSIX/symlink/fsync queda pendiente en Linux real (C-01); no se declara soporte Linux |
| **F-05** Evidencia de preservación | LOW evidencia | **Corregido en validador y reporte v0.2.4** | Inventarios completos pre/post, delta clasificado, bytes reales vs UTF-16/code points, hash del reporte | La evidencia histórica v0.2.3 se conserva sin reescribir; se documenta la corrección |
| **F-06** Cobertura funcional | INFORMATIVO/QA | **Complementado** | Pruebas dirigidas nuevas y existentes por unidad; matriz §7 con nivel y plataforma | Proveedores reales, Linux, USB/PC/VM y Norton limpio siguen pendientes del propietario |
| **AiService** | Deuda técnica preexistente | **Registrada sin ocultar** | 2 fallos preexistentes ajenos a U-09, reproducidos contra base v0.2.2; 5 pruebas U-09 pasan | No se alteraron expectativas ni se deshabilitaron pruebas |

**Veredicto de implementación:** listo para reauditoría dirigida de DIESEL como candidato interno
Windows x64; no es release público. La aprobación final corresponde a DIESEL y al propietario.

## 2. F-01 — Endurecimiento de privacidad de logs

### 2.1 Hallazgo reproducido y causa raíz

DIESEL reprodujo que `LoggerService` escribía a archivo `Authorization: Basic …`, cadenas anidadas
con Basic y bloques `-----BEGIN ENCRYPTED PRIVATE KEY-----` sin enmascarar. La causa era doble:
`fileMessage` y `sanitizeLogValue()` solo llamaban a `maskSecretTokens()` (sin la redacción
estructural de `redactSecretText()`), y los patrones reconocidos no cubrían Basic autónomo, PEM
cifrado ni las familias Stripe/Slack/GitHub fine-grained/Google OAuth/Azure SAS.

### 2.2 Cambios implementados

- `src/shared/utils/redaction.ts`:
  - `redactSecretText()` ahora procesa primero bloques PEM multilínea, credenciales userinfo y
    query params sensibles (con claves SAS/AWS), esquemas Bearer/Basic, objetos JSON serializados
    conservando campos hermanos benignos, y luego aplica `maskSecretTokens()` para formas de token.
  - Nuevos patrones independientes: PEM en etiquetas `PRIVATE KEY`, `RSA/EC/DSA/OPENSSH PRIVATE KEY`
    y `ENCRYPTED/RSA ENCRYPTED/EC ENCRYPTED/DSA ENCRYPTED PRIVATE KEY`; Stripe `sk_/rk_ live/test`
    y `whsec_`; Slack `xox*-` y `xapp-`; GitHub clásico `gh[pousr]_` y fine-grained
    `github_pat_`; Google API/OAuth (`AIza…`, `ya29.…`, `GOCSPX-…`); Azure SAS `sig=/signature=`,
    `SharedAccessKey=`, `AccountKey=`, `SharedAccessSignature=`; AWS `AKIA/ASIA` y
    `aws_secret_access_key`; JWT; SSH key content; prefijos de proveedores compatibles
    (`sk-`, `gsk_`, `xai-`, `pplx-`, `hf_`, `glpat-`); cabeceras `Authorization` no estándar;
    userinfo y query params sensibles de URLs.
  - La key de `key=value` se reconoce desde un límite no alfanumérico y con nombres explícitos:
    `promptTokens=123` y `author: Jane` quedan intactos, evitando falsos positivos que inutilicen
    diagnóstico. `isSensitiveKey()` y los mecanismos existentes se preservan; los contadores
    numéricos de tokens conservan la exención de `LoggerService`.
  - `isSensitiveUrlParamKey()` añade `sig`, `signature`, `sas`, claves compartidas Azure/AWS y
    `SharedAccess*` a `redactUrlParams()` sin cambiar `isSensitiveKey()`.
- `src/main/core/logger/LoggerService.ts`:
  - `fileMessage`, strings anidados, mensajes de error y stacks usan `safeText()` completo
    (`redactSecretText()` + `maskSecretTokens()`).
  - Pasada final `sanitizeLogValue(entry)` justo antes de `logger.log` y del observador de errores,
    como defensa en profundidad antes de persistir o transmitir.
  - `isSensitiveKey` se conserva (incluidos `env`/`args` y la exención de contadores numéricos).
- `PRIVACY.md` y `docs/chatsy/SECURITY.md` describen exclusivamente la cobertura demostrada y sus
  límites; no prometen detección universal ni DLP completo.

### 2.3 Pruebas y evidencia

- `src/shared/utils/__tests__/redaction.test.ts`: **79 passed** (53 previas + 26 nuevas de 014-C),
  con credenciales 100 % sintéticas. Cubre cada formato pedido, JSON serializado, URL userinfo/query
  params, cabeceras, PEM cifrado, proveedores y líneas benignas (`promptTokens=123`, `author:`,
  `Bearer authentication`, contadores).
- `src/main/core/logger/__tests__/LoggerService.test.ts`: **16 passed** (sin cambios de
  expectativas; conserva redacción por campo y contadores).
- `src/main/core/logger/__tests__/LoggerService.fileRedaction.test.ts`: **2 passed**; instancia
  `LoggerService` real con transports `DailyRotateFile` en un directorio temporal, escribe y luego
  lee los archivos `.log` generados. Comprueba que Basic/Bearer/PEM cifrado/Stripe/Slack/GitHub/
  Google OAuth/Azure SAS/URL/strings anidados/JSON/contexto/errores/stacks no quedan intactos en
  disco, preserva campos benignos y `promptTokens`/`totalTokens`, y usa solo fixtures sintéticas.
- Conjunto `main` afectado (24 archivos, incluye logger, MCP/media, fs, restore, backups, modelos
  locales, params, MCP tasks, retry y `AiService`): **1,056 passed, 32 skipped, 2 failed** (los dos
  fallos son exclusivamente los preexistentes de `AiService`, §8). El resto de archivos pasó.
- `shared` dirigido: **79 passed**; `scripts` dirigido: **3 passed**; `renderer` afectado
  (`api`, `LocalModelsSection`, `useProviderEndpointActions`): **116 passed**.
- La validación portable v0.2.4 vuelve a comprobar en la app empaquetada que los logs generados
  (y sus sidecars de auditoría) no contienen las credenciales ficticias del recorrido.

### 2.4 Límites documentados

La defensa es por **campos + patrones reconocidos**, no un sistema DLP ni una garantía de ausencia
de secretos. Secretos arbitrarios sin prefijo o formato reconocido, texto libre en prompts o
mensajes, valores bajo nombres no sensibles y formatos no enumerados pueden persistir en logs o
sidecars; los logs pueden contener rutas, texto de usuario o metadatos y deben revisarse antes de
compartirlos. No se modificaron archivos de NOVA (`PRIVACY.en.md`, `SECURITY.md`, `SECURITY.es.md`);
su sincronización editorial queda para NOVA/el propietario.

## 3. F-02 — Endurecimiento del replay MCP

- `src/main/ai/messages/messageCapabilities.ts`: `unformattedMediaContent()` ya no usa una
  denylist de cinco claves. Cuando el resultado tiene `content` de array, reconstruye explícitamente
  la salida modelo desde **`content` + `structuredContent`**, los dos campos de negocio del
  protocolo MCP. Cualquier hermano superior (`_meta`, `metadata`, `isError`, `sourcePath`,
  `fileEntryId`, `internalNote` o claves arbitrarias) se descarta antes de serializar. También
  detecta un envelope MCP con metadatos internos aunque no contenga media, cubriendo resultados MCP
  solo texto cuando el servidor está deshabilitado/desconectado (`bound=false`).
- **Campos de negocio de terceros:** se preservan íntegros dentro de `structuredContent` sin
  filtrar por nombre de clave (probado con `inventoryId`, `stock`, `customField`, objetos
  anidados), y los bloques de `content` legítimos siguen su conversión normal. La decisión se
  documenta: los campos superiores no estándar no son una superficie de datos de negocio MCP
  autorizada para el modelo; la carga de negocio viaja por `content`/`structuredContent`.
- **Basename:** se decidió **omitirlo** en `formatUnavailableMediaPlaceholder()`. El aviso de
  media ilegible conserva modalidad, MIME y dimensiones, pero no nombre de archivo, ruta,
  `fileEntryId` ni detalle de excepción. No es necesario para el modelo porque el archivo no está
  disponible y su nombre puede ser sensible (`diagnostico-clinico.pdf`); se conserva diagnóstico
  suficiente con MIME/dimensiones.
- **Cobertura:** `messageCapabilities.test.ts` añade casos de allowlist, metadata arbitraria,
  `structuredContent` intacto, imagen guardada y ausencia de ruta/clave interna; `toolMediaStore`
  cubre MCP activo (`bound=true`) y deshabilitado/offline (`bound=false`, sin tools), cables
  OpenAI/Ollama/native, modelos de visión y solo texto, presupuesto multi-paso, media ilegible y
  restauración posterior; `outboundMediaBudget.test.ts` verifica que un objeto con `name`/`sourcePath`
  no produce fuga. La validación empaquetada cubre además el arranque y la actualización reales.

**Límite residual:** `structuredContent` es contenido controlado por el servidor MCP y se envía
como carga de negocio; si un servidor coloca datos privados dentro de `structuredContent`, el
modelo los verá por diseño. Los campos superiores no estándar ya no se envían.

## 4. F-03 — Incidente nativo `0xC0000005`

- **Hecho registrado:** durante la misión 014-A, un intento de `vitest` sobre `src/renderer/utils`
  sin límite de workers se interrumpió con código nativo `0xC0000005`; el log original
  (`renderer-broader-023.log`, 15,498 bytes) termina abruptamente tras `RUN v5.1.2` sin resumen,
  traza ni error JavaScript. El reintento con `--maxWorkers=2` pasó 68 archivos/1,451 pruebas.
  DIESEL ejecutó dos corridas independientes de 101 archivos/1,888 pruebas con workers
  predeterminados y ambas terminaron código 0.
- **Clasificación:** **no reproducido, causa indeterminada**. No hay evidencia suficiente para
  atribuirlo a entorno, concurrencia ni defecto del producto; no se afirma ninguna de esas causas.
- **Código productivo:** no se modificó código de producto por este incidente (no hay defecto
  reproducible demostrado).
- **Evidencia preservada sin modificar:** original en
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\renderer-broader-023.log` (15,498 bytes, SHA-256
  `83d2e06aaa207f8ae327cc5d1b29d3c9b19741c76ba6060eb21d4fea9d4b82c3`, mtime 2026-12-20
  11:43:07 UTC); copia de preservación en
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\chatsy-014c-evidence\f03-renderer-incident\renderer-broader-023.log`.
  Log de reintento preservado junto con SHA-256 `19710232c427ba97f953061bd8eb10cdb49c8271dd029ba6e6d21f308881fc66`.
  El original no fue editado ni borrado.
- **Seguimiento si reaparece:** fijar `maxWorkers`/memoria en CI, capturar `$LASTEXITCODE` real,
  timestamp UTC, memoria disponible, PID/evento WER/minidump y repetir la misma suite sin otros
  procesos pesados. No cerrar como «ambiental» sin esa evidencia.

## 5. F-04 — Pruebas POSIX y reporte honesto de skipped

- En Windows, las pruebas que devolvían temprano con `if (process.platform === 'win32') return`
  inflaban el conteo de `passed` sin ejecutar aserciones. Se convirtieron a `itPosix`
  (`it.skipIf(process.platform === 'win32')`) en:
  - `src/main/utils/file/__tests__/fs.test.ts`: 10 pruebas POSIX (modos `mode/umask`, herencia de
    modo en `atomicWriteFile`/`atomicWriteIfUnchanged` y streams, limpieza con `chmod 0555`).
  - `src/main/services/__tests__/dataReset.test.ts`: 5 pruebas de ordenación/fallo de `fsync`
    POSIX.
- `fs.atomic-write-symlink.test.ts` (11) y `LegacyBackupManager.retention.test.ts` (2) ya usaban
  `it.skipIf`; `restorePromotion.test.ts` conserva sus omisiones POSIX preexistentes. El resultado
  de Vitest reporta explícitamente estos casos como `skipped`, no como `passed`.
- **Traslado a misión Linux (C-01):** en Ubuntu x64/ROG Ally X nativo ejecutar al menos:
  `fs.test.ts`, `fs.atomic-write-symlink.test.ts`, `LegacyBackupManager.retention.test.ts`,
  `restorePromotion.test.ts`, `dataReset.test.ts`, `dataReset.paths.test.ts`, más una corrida del
  ZIP Linux real. Criterios: las pruebas POSIX/symlink dejan de estar skipped, verifican herencia
  `0700/0600`, cadenas de symlinks, colgantes, `ELOOP`, retención que excluye enlaces, fallos de
  `rename`/`fsync` y orden de `fsync` de `dataReset`; registrar hashes y resultado reproducible.
- **No se declara soporte Linux estable ni se cierra C-01** hasta ejecutar esa validación real.

## 6. F-05 — Corrección de evidencia de preservación

### 6.1 Correcciones al informe v0.2.3

El informe v0.2.3 registró un crecimiento de `chatsy-data` de 272 a 280 archivos y «2 logs
(109,261 bytes)». La revisión de DIESEL y la nueva medición corrigen la interpretación:

- El conteo 280 correspondía a un corte anterior a dos sidecars `*-audit.json` del logger; el
  estado final tenía **282** archivos.
- Los **272** archivos previos siguen todos presentes (0 faltantes); **47** cambiaron por uso
  normal (cachés/estado Chromium, marcadores `.version` de skills/agentes, logs de la app, SQLite y
  `profile/cache.json`) y **10** son nuevos: **7** `LOG.old` de rotación Chromium/LevelDB, **1**
  respaldo cifrado del vault exportado por el propio validador y **2** sidecars de auditoría del
  logger. Ningún archivo de usuario (`user-files/`, `user-notes/`, `exports/`) ni `vault.json`
  cambió.
- Los **109,261** reportados eran unidades UTF-16 (`String.length`) del contenido unido, no bytes
  en disco: los dos `.log` ocupaban **109,748 bytes** reales (109,749 unidos con salto de línea), y
  el detector antiguo no examinaba sidecars. Es una debilidad de medición/evidencia, no una fuga de
  las credenciales sintéticas.
- La evidencia original v0.2.3 no se reescribió ni se borró; esta sección y `RELEASE_V024.md` la
  corrigen para el siguiente corte. El `validation-report.json` original conserva 131,377 bytes y
  SHA-256 `524bd8ddb274698e6386f91aeba0c17852f41a18ca2f3919c1fa8065238e7acc`; el script
  `validate-portable-023.mjs` conserva 75,393 bytes y SHA-256
  `99011874ef15ff721ea45ba71693d15810bd6bdad65fb6cd26fad8fd1fe6870c`.

### 6.2 Cambios en el validador v0.2.4

`portable-tools/validate-portable-024.mjs` (adaptado de 023) ahora:

- guarda `preUpdate.manifest` y `updatedManifest.full` completos, y escribe
  `pre-update-manifest.json`, `post-update-manifest.json`, `updated-manifest-delta.json`;
- calcula `added`, `removed`, `changed` y los clasifica (`preserved-user-data`,
  `validator-vault-backup`, `chromium-leveldb-rotation`, `app-log`, `logger-audit-sidecar`,
  `sqlite-database`, `skill-agent-version-marker`, `profile-cache`, `chromium-profile-state`);
- afirma 0 archivos previos eliminados y 0 cambios en archivos de usuario/notas/exportaciones/vault;
- para cada log y sidecar registra `diskBytes`, `utf8Bytes`, `utf16CodeUnits`, `codePoints` y
  `sha256`; separa `.log`, sidecars `-audit.json` y otros; escanea todos los archivos de `logs/`
  para las cuatro credenciales ficticias;
- guarda `validation-report.sha256.txt` con el SHA-256 del `validation-report.json`.

### 6.3 Medición v0.2.4

La ejecución v0.2.4 sobre el ZIP real terminó **PASS** con **109 aserciones** y **0 fallos**
(`validation-report.json`, 209,864 bytes; SHA-256
`426f9e4bdd4325b10c239cf26b9958f766bb29c3b9a984e490cdac3cdf1862d5`, confirmado por
`validation-report.sha256.txt`). El reporte guarda `preUpdate.manifest` (271 archivos),
`updatedManifest.full` (280 archivos), `updated-manifest-delta.json` (69,719 bytes) y
`pre-update-manifest.json`/`post-update-manifest.json` (48,667/50,294 bytes).

- **Inventario pre/post:** 271 archivos previos; 280 posteriores. **0 faltantes inesperados**
  (solo desaparecen 2 sidecars efímeros de SQLite, `cherrystudio.sqlite-shm` y `.sqlite-wal`,
  regenerados por el propio motor; categoría `sqlite-ephemeral-sidecar`). **46 cambiados** por uso
  normal: 2 `app-log`, 1 `profile-cache`, 19 `chromium-profile-state`, 16
  `skill-agent-version-marker`, 1 `sqlite-database` y 7 `chromium-leveldb-rotation`. **11 nuevos:**
  1 respaldo cifrado del validador, 2 sidecars de auditoría del logger, 7 `LOG.old` de rotación
  Chromium/LevelDB y 1 de estado de perfil Chromium.
- **Datos preservados:** los 5 archivos de usuario/notas/exportaciones/vault
  (`credentials/vault.json`, export Unicode, `user-files/nota-personal-024.md`,
  `user-files/sub/archivo-ñandú.txt`, `user-notes/nota-portable-024.md`) conservaron tamaño y
  SHA-256 sin cambios.
- **Logs y sidecars medidos por separado:** 2 `.log` (`app.2026-12-20.log` 82,355 bytes;
  `app-error.2026-12-20.log` 10,798 bytes) = **93,153 bytes en disco y UTF-8**, **92,813 unidades
  UTF-16** y **92,813 code points** (92,814/93,154 unidos con salto de línea); 4 sidecars
  `*-audit.json` = 2,528 bytes. Se escanearon los 6 archivos de `logs/`: **0 fugas** de las cuatro
  credenciales sintéticas (`apiKey`, `masterPassword`, `backupPassword`, `sensitivePref`).
- **Diferencia con v0.2.3:** aquel corte reportó 2 logs y 109,261 sin distinguir bytes de unidades
  UTF-16 ni revisar sidecars; v0.2.4 conserva ambas métricas y clasifica cada sidecar. Los logs
  pueden contener rutas/metadatos y los sidecars rutas/hashes (documentado en `PRIVACY.md`).

## 7. F-06 — Cobertura funcional dirigida (12 unidades)

Las pruebas se clasifican por nivel: **U** unitaria, **I** integración con contrato real (fs,
transports, OpenAI-compatible mock, InMemoryTransport), **R** aplicación empaquetada real
(validación portable). Las pruebas nuevas de 014-C se añadieron donde faltaba cobertura directa;
no se presentan los 106/109 smoke como matriz de aceptación.

| Unidad | Pruebas dirigidas (archivo) | Nivel | Escenarios negativos / fallo inyectado | Estado v0.2.4 |
|---|---|---|---|---|
| U-01 Node 26.15.1 | `scripts/__tests__/chatsy-014c-hardening.test.ts`; build/typecheck | U/build | pins `.node-version`/`.nvmrc`/engines; CVE no afecta Electron | PASS |
| U-02 Redacción | `redaction.test.ts` (79), `LoggerService.test.ts` (16), `LoggerService.fileRedaction.test.ts` (2) | U + I archivo real | Basic/PEM cifrado/JSON/anidado/error; benignos y contadores; `isSensitiveKey` | PASS |
| U-03 Replay media/MCP | `messageCapabilities.test.ts`, `outboundMediaBudget.test.ts`, `toolMediaStore.test.ts`, `durableMediaExtension.test.ts`, `reactiveMediaRetry.test.ts` | U + I OpenAI-compatible/MCP | allowlist, metadata arbitraria, visión/texto, MCP activo/inactivo, presupuesto, media ilegible, restauración | PASS |
| U-04 Cuarentena restore | `restorePromotion.test.ts`, `dataReset.paths.test.ts`, `dataReset.test.ts` | U + I fs/fallo inyectado | journal corrupto, crash pre/post commit, revert interrumpido, rename de staging fallido, marker write fallido, allowlist reset | PASS |
| U-05 Retención backups | `LegacyBackupManager.retention.test.ts`, `LegacyBackupManager.test.ts`, `AutoBackupService.test.ts` | U + I fs/WebDAV/S3 mock | timestamp nombre vs mtime, empates 14/17, entrada desaparecida, symlinks skipped Windows | PASS (2 POSIX skipped) |
| U-06 Escritura atómica | `fs.test.ts`, `fs.atomic-write-symlink.test.ts` | U + I fs/fallo inyectado | modo POSIX, `atomicWriteIfUnchanged`, abort/commit, fallo rename, symlink/ELOOP | PASS (POSIX skipped Windows) |
| U-07 Modelos locales | `downloadEngine.test.ts`, `bundleDownload.test.ts`, `BundleInstaller.test.ts`, `LocalModelsSection.test.tsx` | U + I mock fetch | fallback de mirrors, diagnóstico saneado, digest no coincide, cancelación, fallo de runtime | PASS |
| U-08 Host API | `api.test.ts`, `useProviderEndpointActions.test.tsx` | U + renderer | host malformado, espacios/tabs/controles, protocolos no admitidos, reset | PASS |
| U-09 Namespace modelos | `AiService.test.ts` (5 casos nuevos) | U + I | colisiones namespaced/plano, conservación de casos previos | PASS nuevos; 2 fallos preexistentes ajenos (§8) |
| U-10 `tool_choice` huérfano | `customParamsFetch.test.ts`, `buildAgentParams.test.ts` | U + I body HTTP | sin tools/functions se omite; con tools o SDK choice se conserva | PASS |
| U-11 Cancelación MCP | `ClientMcpConnection.tasks.test.ts` | I InMemoryTransport | polling/close sin cancelTask remoto, timeout, tareas modernas/legacy | PASS |
| U-12 cross-spawn 7.1.2 | `chatsy-014c-hardening.test.ts` | U + funcional Windows | versión instalada y ejecución real de shim `.cmd` con argumentos | PASS Windows |
| App empaquetada | `validate-portable-024.mjs` | R | extracción limpia, actualización 0.2.3→0.2.4, vault/backup/restore, logs, red loopback | **PASS** (109 aserciones, 0 fallos; §6.3) |

**Pendientes por plataforma/proveedor:** proveedores reales con credenciales del propietario,
Linux real (C-01), USB físicos, segunda PC/VM limpia/Norton limpio, revisión legal N-07 y pruebas
de campo del futuro Native Updater (no implementado; `CHATSY_APP_UPDATES_ENABLED=false`).

## 8. Deuda técnica de `AiService`

Los dos fallos de `src/main/ai/__tests__/AiService.test.ts` son **preexistentes y ajenos a U-09**:
1. `CherryIN imageCompression middleware wiring` espera `image/png` y recibe `image/webp`.
2. `reports the correct empty image outcome for google (URL: true)` espera el texto en inglés y
   recibe el texto localizado en español.

DIESEL demostró que ambos existen en la base v0.2.2 con los mismos nombres/expectativas; el
objetivo añade +5 pruebas U-09 que pasan (220 passed/2 failed sobre 222). En v0.2.4 no se
alteraron expectativas ni se deshabilitaron pruebas; quedan registrados como deuda técnica para
una misión correctiva separada.

## 9. Consolidación, artefacto y evidencia reproducible

- **Artefacto final:** `dist/CHATSY-STUDIO-0.2.4-win-x64-portable.zip`, **449,391,837 bytes**;
  SHA-256 `9278a21a1184e6f3d83e69db2df2ae270e05dd9e1d5ebd65b253e197edcab2ad`; SHA-512
  `bbf3d8f9072bc5db08f865f75808237644c2d1701c903b8641630af8ee13a6546541d5d8bbd2e5466ce62e8ccc6ab96389cc0043f7491fd8933c8be8616c79b0`;
  `SHA256SUMS-0.2.4.txt` y `SHA512SUMS-0.2.4.txt` coincidentes. Build `chatsy:portable:build`:
  exit 0; `check-chatsy-artifacts` OK (20,498 entradas en `app.asar`, 1,400 archivos
  verificados, 14 marcadores prohibidos ausentes). Históricos v0.1.2..v0.2.3 sin cambios.
- **Validación real v0.2.4:** `PASS`, **109 aserciones**, 0 fallos; `validation-report.json`
  (209,864 bytes) SHA-256
  `426f9e4bdd4325b10c239cf26b9958f766bb29c3b9a984e490cdac3cdf1862d5`; inventarios completos
  `pre-update-manifest.json` (48,667 bytes, SHA-256 `cf044ea4…`), `post-update-manifest.json`
  (50,294 bytes, `3ecdd9ae…`) y `updated-manifest-delta.json` (69,719 bytes, `3146812c…`) en
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-024\evidence\`. Validador
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-tools\validate-portable-024.mjs` (82,345 bytes, SHA-256
  `f4087670179684316f414d7b3ddf967208099ee22dbb452ee9054f55cfb7f292`).
- **Evidencia preservada de intentos previos:** `chatsy-014c-evidence\f05-first-validator-attempt-report.json`
  (188,889 bytes, SHA-256 `8836440e…`) conserva el primer intento del validador v0.2.4 que falló
  por sidecars SQLite efímeros; se corrigió la clasificación del validador (no el producto) y el
  PASS final es el reporte anterior. Incidente F-03:
  `chatsy-014c-evidence\f03-renderer-incident\renderer-broader-023.log` (15,498 bytes, SHA-256
  `83d2e06aaa207f8ae327cc5d1b29d3c9b19741c76ba6060eb21d4fea9d4b82c3`) y
  `renderer-utils-023.log` (16,282 bytes, SHA-256
  `19710232c427ba97f953061bd8eb10cdb49c8271dd029ba6e6d21f308881fc66`), copias sin modificar del
  original.
- **Checkpoint recuperable:** parches y archivos nuevos guardados fuera del repo en
  `C:\Users\doc_haz\AppData\Local\Temp\opencode\chatsy-014c-checkpoints\` (primer corte
  `01-f01-f02-f04\tracked.patch`, 90,464 bytes, SHA-256 `6bf64997…`; el checkpoint final se añade
  antes del commit).
- **Commit local:** sobre `1613bcacaca9bf541f174af0b0c2d4c436f34d72` en
  `chatsy-development`, con lista explícita de archivos de la misión; no incluye rutas NOVA ni
  artefactos de `dist/`, no hace push y no crea release público.

## 10. Coordinación NOVA y bloqueos preservados

- Los commits de NOVA ya integrados en la rama (`a998657622`..`413c84bd29` y posteriores si los
  hubiera) permanecen como commits separados; el commit de EXTRA se limita a su lista explícita de
  archivos y no modifica `README.md`, `docs/README.md`, `.github/**`, `PRIVACY.en.md`,
  `SECURITY.md`, `SECURITY.es.md`, `docs/user/**` ni documentos de Native Updater.
- **Bloqueos que no cierra v0.2.4:** A-02 Authenticode (`NotSigned`), validación real de
  proveedores con credenciales del propietario, Linux real C-01, USB físicos/segunda PC/VM
  limpia/Norton en entorno limpio, revisión legal N-07, riesgos heredados A-06/B-01/B-02;
  `CHATSY_APP_UPDATES_ENABLED=false` y Native Updater no implementado.
