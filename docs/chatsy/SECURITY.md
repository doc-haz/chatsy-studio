# CHATSY STUDIO — Seguridad y privacidad (v0.3.0)

Este documento conserva los controles aplicados en v0.1.0, v0.1.2, v0.2.0 y v0.2.3, las correcciones de v0.2.1 y v0.2.2, y registra el endurecimiento de privacidad de v0.2.4 y el Native Updater de v0.3.0 «ALWAYS PORTABLE». Las pruebas descritas para v0.2.0, v0.2.1, v0.2.2, v0.2.3, v0.2.4 y v0.3.0 se ejecutaron sobre los ZIP portables Windows x64 correspondientes en perfiles aislados; Linux real, USB físico, otra PC y VM limpia siguen pendientes. Los detalles de validación están en `PORTABLE_VALIDATION.md`, `RELEASE_V022.md`, `RELEASE_V023.md`, `RELEASE_V024.md` y `RELEASE_V030.md`; los hallazgos de auditoría cerrados están en `DIESEL_FINDINGS_RESOLUTION.md` y la validación del actualizador en `NATIVE_UPDATER_VALIDATION.md`.

## Controles y correcciones aplicados en v0.3.0

- **Native Updater deshabilitado por defecto:** `CHATSY_APP_UPDATES_ENABLED = false` permanece en los artefactos de distribución y el motor solo se habilita en pruebas controladas mediante `CHATSY_UPDATER_DEV_TEST=1` con feed HTTPS local y clave pública Ed25519 efímera. No incluye tokens de GitHub ni credenciales privadas; solo consulta URLs HTTPS públicas.
- **Integridad y autenticidad:** firmas Ed25519 separadas para descriptor de canal y manifiesto (`node:crypto`, clave fijada por `keyId`, revocación explícita); verificación de tamaño, SHA-256, SHA-512 y Authenticode del ejecutable extraído (obligatoria `Valid` en Stable; Beta/Dev permiten `UNSIGNED` explícito; en Linux no aplica Authenticode). La firma del manifiesto es independiente de Authenticode.
- **Staging y transacción:** descarga reanudable con cancelación en `chatsy-data/updates/staging/`, validación de rutas, rechazo de path traversal, symlinks, reparse points, entradas cifradas, duplicados y límites de tamaño; extracción ZIP/TAR.GZ segura; journal persistente relativo a la raíz portable; helper copiado fuera del árbol reemplazado; intercambio mismo volumen idempotente; check de salud al arrancar; rollback automático; limpieza de obsoletos solo desde inventario anterior y nunca de `chatsy-data`.
- **Datos y respaldo:** respaldo automático verificado de `profile/`, `home/`, `config/`, `credentials/` (vault cifrado tal cual), `logs/` antes de migraciones declaradas o detectadas; restauración con copia de recuperación en `chatsy-data/recovery/`; `chatsy-data/` intacto cuando no hay migración. No exige respaldos manuales para actualizar.
- **Automatización:** comprobaciones automáticas solo por opt-in explícito y apagadas por defecto (`autoInstallOnAppQuit=false` en el actualizador heredado); la UI muestra versión, canal, notas, tamaño, firma y respaldo; cambio de canal con confirmación; downgrade no autorizado rechazado; sin telemetría de actualizaciones.
- **Límites:** el feed público/productivo, la clave Ed25519 real y los certificados Authenticode no están provisionados (solo claves sintéticas de prueba); validación física USB/SSD, segunda PC/VM, Norton limpio, Linux real y revisión legal siguen pendientes; ver `NATIVE_UPDATER_IMPLEMENTATION.md` y `NATIVE_UPDATER_VALIDATION.md`.

## Controles y correcciones aplicados en v0.2.4

- **Privacidad de logs (F-01, endurece U-02):** `src/shared/utils/redaction.ts` amplía la redacción central para Authorization/Proxy-Authorization Basic y Bearer, cabeceras de autenticación comunes, bloques PEM (incluido `ENCRYPTED PRIVATE KEY` y etiquetas RSA/EC/DSA/OPENSSH), Stripe (`sk_/rk_ live/test`, `whsec_`), Slack (`xox*-`, `xapp-`), GitHub clásico y fine-grained (`gh[pousr]_`, `github_pat_`), Google API/OAuth (`AIza…`, `ya29.…`, `GOCSPX-…`), Azure SAS y claves de acceso compartido (`sig`, `signature`, `SharedAccessKey`, `AccountKey`, `SharedAccessSignature`), credenciales en URL y query params sensibles, JWT, AWS y prefijos de proveedores compatibles (`sk-`, `gsk_`, `xai-`, `pplx-`, `hf_`, `glpat-`) en los logs. `LoggerService` aplica `safeText()` a mensajes, strings anidados, contexto, errores y stacks, y una pasada final antes de persistir/observar; conserva `isSensitiveKey` y los contadores numéricos de tokens. Las pruebas reales con `DailyRotateFile` leen los archivos generados. **Límite:** es defensa por campos y patrones, no DLP ni detección universal; secretos arbitrarios sin formato reconocido, texto libre o valores bajo nombres no sensibles pueden persistir.
- **Replay de herramientas MCP (F-02):** `normalizeUnformattedToolMediaOutputs()` reconstruye resultados MCP explícitamente desde `content` + `structuredContent` (únicos campos de negocio del protocolo que se reenvían), descartando todos los hermanos superiores —conocidos o arbitrarios— en vez de usar una denylist; conserva sin filtrar los campos de negocio dentro de `structuredContent`. El aviso de media ilegible omite también el basename (solo modalidad, MIME y dimensiones; sin ruta, nombre, `fileEntryId` ni excepción). Cubre MCP activo/inactivo, modelos de visión y solo texto, y cables OpenAI/Ollama/native.
- **Pruebas POSIX (F-04):** las pruebas que retornaban antes de ejecutar en Windows ahora usan `it.skipIf`/`itPosix` y se reportan como `skipped`; la validación dinámica de modos POSIX, symlinks y fsync queda trasladada a la misión Linux (C-01) y no se declara soporte Linux.
- **Evidencia de validación (F-05):** el validador v0.2.4 guarda inventarios completos pre/post, delta clasificado (rotaciones Chromium/LevelDB, respaldo exportado por el propio validador, logs y sidecars del logger), bytes reales frente a unidades UTF-16/code points y hash SHA-256 del reporte; la evidencia histórica v0.2.3 se conserva sin modificar.
- **Fiabilidad del arnés (F-03):** el incidente nativo `0xC0000005` del lote renderer sin límite de workers se registra como no reproducido y de causa indeterminada; la evidencia original se preserva y no se cambió código productivo por ese incidente.
- **Cobertura funcional (F-06) y deuda técnica:** pruebas funcionales dirigidas cubren las 12 unidades, incluidas redacción real en archivos, replay MCP, cuarentena/restauración, retención, escritura atómica, fallback local, hosts, namespace, `tool_choice`, cancelación MCP y cross-spawn. Los dos fallos de `AiService.test.ts` se registran como deuda técnica preexistente ajena a U-09, sin alterar expectativas ni deshabilitar pruebas.

## Controles y correcciones aplicados en v0.2.3

- **Toolchain de build (CVE-2026-143945):** `.node-version`, `.nvmrc` y `engines.node` fijan Node.js `26.15.1` (primer 26.x que corrige la corrupción de memoria crítica en `JSON.parse` de V8 14.6; afecta a 26 hasta 26.15.0; Node 24/22 no afectados). Electron 45.2.2 y el runtime empaquetado no cambian. El riesgo confirmado era de herramientas de desarrollo/CI/build, no del binario empaquetado. `cross-spawn` se actualiza a 7.1.2 (pin, override y lockfile propios) para la resolución de comandos `.cmd/.bat` en Windows.
- **Privacidad de logs (U-02, cobertura completada en v0.2.4):** `src/shared/utils/redaction.ts` añade patrones Google API key/JWT y `maskSecretTokens()` (conserva dos primeros/cuatro últimos caracteres, esquema Bearer/Basic, clave en `key=value`; redacta PEM completo). `LoggerService` enmascara mensajes, strings anidados, mensajes de error y stacks antes de escribir a disco, y tareas de error/observabilidad; conserva la redacción de campos sensibles de CHATSY (`isSensitiveKey`) con una exención acotada para contadores numéricos de tokens (`promptTokens`, `totalTokens`, etc.). La auditoría v0.2.3 detectó falsos negativos en Basic en texto libre y PEM cifrado; ambos se corrigieron en v0.2.4 (ver arriba). **Límite:** no es DLP completo; secretos arbitrarios sin formato reconocido (p. ej. contraseñas WebDAV/S3 de 40 caracteres sin prefijo) aún requieren no registrarse.
- **Privacidad e integridad del replay de media de herramientas (U-03 + test-only `fac69afab5`):** `messageCapabilities.ts` normaliza salidas de herramientas no vinculadas; `messageRules.ts` hidrata `image_ref` persistida para modelos de visión en cables OpenAI/Ollama, conserva `structuredContent` y campos de negocio, elimina el envelope interno (`image_ref`, `fileEntryId`, `_meta`, `metadata`, `isError`) en replays solo texto y emite un aviso textual si el archivo persistido falta o no puede leerse. **Adaptación CHATSY v0.2.3:** el aviso omitía la ruta local absoluta y conservaba el basename; v0.2.4 (F-02) omite también el basename y reconstruye el envelope con allowlist explícita. `outboundMediaBudget.ts` + `durableMediaExtension.ts` protegen solo resultados posteriores al último assistant en bucles multi-paso. La fila persistida no se modifica; al restaurar el archivo vuelve a hidratarse.
- **Cuarentena de restauración (U-04):** `quarantineCorruptJournal()` renombra el journal corrupto y el árbol `restore-staging` a `*.corrupt-<epoch>` con `renameDurable` en vez de borrar el staging (que puede contener la única copia de la base viva en `aside/`). Si el rename del staging falla, se deja en su sitio y se registra el error. `dataReset.shouldWipe()` limpia únicamente `restore-staging.corrupt-<dígitos>` además de los nombres exactos existentes. **Límite:** las cuarentenas no tienen recolección automática hasta Reset App Data y contienen datos sensibles (pueden ocupar espacio).
- **Retención de respaldos (U-05):** `LegacyBackupManager.cleanupOldBackups()` ordena por timestamp del nombre (14 dígitos normalizados a 17), desempata por `mtime` y nombre; `listLocalBackupFiles()` usa `lstat`, excluye symlinks (incluidos colgantes) y omite con warning entradas ilegibles sin tumbar el listado. Aplica a retención local, WebDAV y S3; no cambia formato ni cifrado de respaldos. Las pruebas de symlinks se omiten en Windows (requieren privilegio de creación); validación Linux real sigue pendiente (C-01).
- **Escritura atómica segura (U-06a/U-06b):** `src/main/utils/file/fs.ts` conserva el modo POSIX (`mode & 0o777`) del destino existente cuando el caller no especifica `mode`; un `mode` explícito sigue ganando. `resolveWriteTarget()` sigue el symlink final (incluida cadena colgante, límite 40 saltos, propaga `ELOOP`/`EACCES`) y escribe el archivo enlazado conservando el enlace. Cubre la ruta buffer `prepareAtomicWrite`/`atomicWriteFile`/`atomicWriteIfUnchanged`; streams y copias entre dispositivos quedan fuera de este cambio. Windows no cambia la herencia de modo.
- **Modelos locales, proveedores y MCP (U-07..U-11):** fallback de descarga con `LocalModelDownloadError` y diagnóstico saneado por intento (`origin+pathname`, sin query/fragmento/ruta local) con límites Zod y `errorDetail` opcional; validación cruda de autoridad `http(s)://` que rechaza prefijos malformados/espacios/controles; merge de IDs de modelos con namespace exacto (`seenFull`/`seenBare`); omisión de `tool_choice` personalizado huérfano cuando no se envían tools/functions; cancelación de `getTask/updateTask/cancelTask` y polling MCP al cerrar la conexión sin cancelar remotamente tareas de usuario. Sin dependencias nuevas ni migración de esquema.

## Controles y correcciones aplicados en v0.2.2

- **SiliconFlow global por defecto y CN regional opcional:** el preset `silicon` usa `https://api.siliconflow.com` (sin `/v1`) en chat, embeddings, Anthropic Messages, imágenes y `GET /v1/models` (la capa de configuración añade `/v1` una sola vez, sin generar `/v1/v1`); `silicon-cn` (`presetProviderId: 'silicon'`) conserva `https://api.siliconflow.cn/v1` y los enlaces de China. No cambia el formato de autenticación ni se añaden destinos de red: solo se corrigen hosts/URLs de documentación y facturación (popups con `sandbox: true`, allowlist de ambos dominios). Las claves, modelos y endpoints personalizados existentes se preservan; el seeding es insert-only. La sincronización real de catálogo fue reportada PASS por el propietario; la generación real de imágenes sigue pendiente.
- **Capacidades de modelos desde metadatos oficiales:** `src/main/ai/provider/modelMetadata.ts` extrae de forma defensiva capacidades, modalidades de entrada/salida, límites y tipos de endpoint desde las respuestas `/models` ya consultadas (OpenRouter, SiliconFlow `sub_type`, AIHubMix, Vercel AI Gateway, Copilot, Ollama, LM Studio, PPIO, OpenAI-compatibles, etc.). La metadata oficial tiene prioridad sobre el catálogo estático, que solo completa campos no declarados; los ajustes manuales/deltas de `user_model` se conservan tras sincronizaciones y actualizaciones de catálogo. No se añadieron proveedores, credenciales, permisos ni solicitudes de red nuevas; el reconocimiento no implica generación ni autoriza por sí solo el uso de un modelo.
- **Identidad de aplicación OpenRouter:** las solicitudes de proveedores canónicos de OpenRouter envían `HTTP-Referer: https://github.com/doc-haz/chatsy-studio` (URL oficial existente del proyecto, ya usada en `package.json#homepage`) y `X-OpenRouter-Title: CHATSY STUDIO` manteniendo `X-Title: CHATSY STUDIO` como alias de compatibilidad. Se elimina `https://cherry-ai.com` como `HTTP-Referer` por defecto. Solo aplica a proveedores canónicos/registrados de OpenRouter; CHATSY HOME (`chatsy-home`) y proveedores personalizados siguen sin atribución automática y conservan sus `settings.extraHeaders` propios. No se inventaron dominios ni se tocaron credenciales, conversaciones o atribuciones legales. OpenRouter no ofrece cabecera/API cliente para favicon: el icono propio y el historial de tokens de 60.1K atribuido a Cherry Studio quedan pendientes de acción del propietario/OpenRouter Support y no se migran automáticamente (`RELEASE_V022.md`).
- **Empaquetado y actualización portable:** el pipeline de `scripts/chatsy/build-portable-zip.mjs` no cambia en su contrato de seguridad: valida el staging completo antes de escribir en `dist/`, calcula SHA-256/SHA-512 en streaming y no toca artefactos históricos. El ZIP `CHATSY-STUDIO-0.2.2-win-x64-portable.zip` conserva la firma Authenticode pendiente (A-02); la actualización desde v0.2.1 se validó copiando `chatsy-data/` a una extracción limpia nueva (ver `PORTABLE_VALIDATION.md`).

## Controles y correcciones aplicados en v0.2.1

- **HOTFIX-001 Command Code GOAT SESSION:** el proveedor Command Code recibe `CommandCode-Session-Id` derivado del identificador persistido de la conversación (`topic.id`) o sesión de agente (`agent_session.id`), normalizado a 1–256 caracteres ASCII imprimibles (un identificador inválido se transforma en `session-<sha256>` determinista). Se aplica en chat/agentes, compresión de contexto y API Gateway HTTP/Pi Durable; encabezados explícitos del proveedor o del llamador tienen prioridad y otros proveedores (incluido OpenCode Go) no se alteran. El valor no es una credencial ni se registra en logs.
- **F-01 privacidad:** `app.notification.center.official.enabled` es `false` por defecto en la fuente de verdad (`scripts/data-classify/data/target-key-definitions.json`) y en el esquema regenerado (`preferenceSchemas.ts`); regenerar preferencias ya no revierte el control. Verificado en perfil nuevo y migrado del ZIP v0.2.1.
- **F-02/F-08 vault y scrypt:** `isValidScryptParams` se aplica tanto a `vault.json` como a respaldos cifrados. Además de exigir `N` potencia de 2 (16384–1048576), `r` 8–32, `p` 1–4, `keyLength` 32 y salt base64 de 16–64 bytes, impone un presupuesto de memoria de 64 MiB (`128 * N * r <= 64 MiB`) antes de derivar la clave. Un respaldo local manipulado con parámetros de varios GiB se rechaza con `VAULT_MALFORMED_FILE` sin agotar memoria; el coste por defecto (`N=32768`, `r=8`, ~32 MiB) y los respaldos legítimos creados por v0.2.0/v0.2.1 siguen siendo compatibles. No se debilitó AES-256-GCM ni scrypt.
- **F-07 IPC:** `ipc/handlers/app.ts` obtiene `isPortable` desde el registro de rutas (`application.getPath('app.portable.root')`) sin importar `constants.ts` ni ejecutar efectos secundarios de Electron al cargar el handler; `app.test.ts` vuelve a cargar y pasar.
- **F-03/F-04 empaquetado:** `scripts/chatsy/build-portable-zip.mjs` calcula SHA-256 y SHA-512 en streaming (sin cargar el ZIP completo en memoria), valida el staging completo con `check-chatsy-artifacts.mjs` antes de escribir el ZIP o los checksums externos en `dist/`, y elimina solo las salidas parciales de la versión actual si falla la creación del ZIP/checksums. Los artefactos históricos no se tocan.
- **UNICODE-001 integridad Unicode y localización:** la causa raíz fue el uso de tuberías de PowerShell 5.1 (`$OutputEncoding` US-ASCII) para introducir texto español en scripts Node durante M008; los caracteres no ASCII se sustituyeron por `?` en 34 cadenas `es-MX` y en el separador `→` de 19 locales, y las 46 claves nuevas de `es-ES` quedaron en inglés. Se corrigieron los textos `es-MX`/`es-ES` (tildes, diéresis, ñ, signos ¿…? y flecha →), se añadió `scripts/chatsy/i18n-integrity.mjs` con decodificación UTF-8 estricta, detección de U+FFFD/mojibake/`?` dentro de palabras/preguntas desbalanceadas en español/paridad de flechas, y se incorporó a `pnpm chatsy:i18n:check`. También se corrigió el decodificador incremental de salida de terminal (`StringDecoder`) y se añadieron pruebas de streaming SSE, API Gateway, terminal, SQLite y archivos con el texto exacto de aceptación. Los scripts de generación usan UTF-8 explícito.

## Controles aplicados en v0.2.0

### Distribución portable autocontenida

- Para v0.2.0 la distribución oficial Windows x64 fue el ZIP `CHATSY-STUDIO-0.2.0-win-x64-portable.zip`; v0.2.1, v0.2.2, v0.2.3, v0.2.4 y v0.3.0 mantienen el mismo contrato con `CHATSY-STUDIO-0.2.1-win-x64-portable.zip`, `CHATSY-STUDIO-0.2.2-win-x64-portable.zip`, `CHATSY-STUDIO-0.2.3-win-x64-portable.zip` y `CHATSY-STUDIO-0.2.4-win-x64-portable.zip` y `CHATSY-STUDIO-0.3.0-win-x64-portable.zip`. Se eliminaron las secciones NSIS y portable de `electron-builder.yml` y el target Windows es `dir` empaquetado por `scripts/chatsy/build-portable-zip.mjs` en `.portable-build/win-unpacked`.
- Marcador `chatsy-portable.json` (`format:1`, `product:"CHATSY STUDIO"`, `distribution:"portable-zip"`) o `CHATSY_PORTABLE_ROOT` absoluto válido activan el layout portable; un marcador o variable inválidos fallan de forma explícita.
- Todo dato persistente queda bajo `chatsy-data/` (`profile`, `home`, `config`, `credentials`, `logs`, `temp`, `backups`, `crashDumps`): `userData=sessionData=chatsy-data/profile`, `CHERRY_HOME=chatsy-data/home`, `BOOT_CONFIG_PATH=chatsy-data/config/boot-config.json`, `app.logs`, `app.temp` y `app.crashDumps` redirigidos. `app.user_data_path`/relocalización de perfil quedan deshabilitados en portable (`portable_mode`).
- `src/main/core/preboot/portableStorage.ts` valida permisos de lectura/escritura con sonda real y exige al menos 64 MiB libres antes de abrir servicios; ante fallo muestra error y sale sin modificar datos personales.
- `BinaryManager.extractBundledBinaries()` usa los binarios empaquetados en `resources/app.asar.unpacked/resources/binaries/<platform-arch>` sin copiarlos a `~/.chatsy-studio/bin`; no se requieren permisos de administrador, Registro de Windows ni actualizaciones automáticas.
- `DbService` realiza snapshot previo a migraciones y checkpoint WAL al cerrar para que la carpeta sea consistente al copiarla con la aplicación cerrada.

### Almacén de credenciales cifrado por contraseña maestra

- Nuevo vault (`src/main/services/credentials/*`, IPC `credential_vault.*`, panel en Configuración → General y banner global) con AES-256-GCM autenticado, DEK aleatoria de 32 bytes, KDF scrypt (`N=32768`, `r=8`, `p=1`, `keyLength=32`), AAD por scope y prefijo de token `CV1:`. La contraseña maestra (mínimo 8 caracteres) nunca se guarda; la DEK se limpia de memoria al bloquear/cerrar. Ver `CREDENTIAL_VAULT.md`.
- Cifra en reposo: `user_provider.api_keys` y `auth_config` con secretos, preferencias sensibles explícitas, `agent_provider.encryptedEnv`, credenciales MCP OAuth, token de Copilot, identidad de acceso remoto y `plugin_secret`. La migración desde SQLite/archivos/safeStorage heredados es automática, idempotente y no destructiva; en modo empaquetado los secretos heredados no se exponen mientras el vault esté bloqueado o sin inicializar.
- Bloqueo manual, cambio de contraseña sin re-cifrar cada secreto, manejo explícito de contraseña incorrecta (`VAULT_INVALID_PASSWORD`) y respaldos cifrados independientes (`chatsy-credential-backup` v1) con contraseña de respaldo propia.
- **Límite explícito:** el vault no cifra conversaciones, mensajes, adjuntos, notas, bases de conocimiento ni la SQLite completa; los backups generales de la aplicación siguen sin cifrado por defecto. No se afirma cifrado integral del perfil.

### Catálogos remotos y consentimiento (N-01)

- Nueva preferencia `app.privacy.remote_catalogs.enabled` con valor por defecto `false` (registrada en `target-key-definitions.json`, `preferenceSchemas.ts` y defaults).
- UI de Extensiones/Marketplace: `RemoteCatalogConsentGate` explica finalidad, funcionamiento offline y lista de destinos (`skills.cherryin.ai`, `skills.sh`, `api.claude-plugins.dev`, `clawhub.ai`, `github.com`, `raw.githubusercontent.com`, `avatars.githubusercontent.com`, `www.modelscope.cn`, `dashscope.aliyuncs.com`, URLs de suscripción del usuario) antes de activar; `RemoteCatalogLoadNotice` exige clic manual en Cargar/Descargar. No hay carga automática al restaurar pestaña ni paginación automática de todas las páginas; los catálogos CherryIN usan una sola página.
- Avatares remotos de GitHub solo se solicitan con consentimiento activo; `MarketplaceMcp` y fuentes de Extensiones dejaron de usar `FallbackFavicon` remoto. Guard en main para handlers `skill.marketplace.*` y `skill.subscription.add|refresh|detail|install` con error `SKILL_REMOTE_CATALOG_CONSENT_REQUIRED`.
- `chromiumFlags.ts` agrega `disable-features` con `NetworkErrorLogging` para evitar reportes NEL a Cloudflare (observados en N-01).
- Pruebas: consentimiento y carga manual en `MarketplacePage`, `MarketplaceMcp`, `ExtensionsSourcesPage`, `RegistrySkillsCatalog`, `SkillMarketplaceDialog`, `useMarketplace` y handlers `skill.test.ts`.

### Corrector ortográfico, NEL y protocolo (N-03/N-04)

- La preferencia de spellcheck se aplica antes de crear ventanas/sesiones (`Application.ts`, `MainWindowService.onInit`, particiones restringidas y `persist:webview`) y las ventanas gestionadas/auxiliares se crean con `spellcheck: false` por defecto; además se desactiva NEL con `disable-features=NetworkErrorLogging`. Mientras el corrector está desactivado, el descargador de diccionarios de las sesiones apunta a un endpoint loopback de descarte (`http://127.0.0.1:9/`), de modo que Chromium no contacta `redirector.gvt1.com` ni descarga `.bdic`. En la validación en vivo, NetLog solo registró el intento local a `127.0.0.1:9` (sin hosts externos, conexiones TCP, peticiones al proxy ni archivos `.bdic`); ver `PORTABLE_VALIDATION.md`.
- `ProtocolService` escribe únicamente `x-scheme-handler/chatsy;` en el `.desktop` de AppImage Linux; `cherrystudio://` deja de registrarse en Linux. La validación real en Ubuntu/ROG Ally X sigue pendiente.

### Higiene de secretos, identidad, enlaces y licencias (N-05/N-06/N-07)

- Retiradas las variables `MAIN_VITE_CHERRYAI_CLIENT_SECRET` y `MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET` de workflows `.github/workflows/{release,preview-release,nightly-build}.yml` y de `scripts/release/js-bundle-cache.js`; `MAIN_VITE_CHERRY_CONFIG_ORIGIN` fuera de `env.d.ts`; `src/main/services/cherryCloud/README.md` marca el servicio como deshabilitado. El literal heredado del sufijo CherryAI se reconstruye por fragmentos solo para el escáner de artefactos y su prueba, sin valor utilizable como credencial.
- Enlaces visibles de Ayuda/Acerca de/menú/actualizador/feedback/notificaciones/integraciones redirigidos con `src/shared/utils/chatsyLinks.ts` a canales CHATSY o referencias upstream explícitas; README/PRIVACY/SECURITY raíz reescritos para CHATSY STUDIO conservando atribución a Cherry Studio 2.2.8 y licencia `AGPL-3.0-or-later`.
- `after-pack.js` exige y conserva `LICENSE.electron.txt` y `LICENSES.chromium.html` en Windows (antes los eliminaba); `electron-builder.yml` dejó de excluir licencias/avisos de `node_modules`; el ZIP incluye `LICENSE`, `THIRD_PARTY_NOTICES.md`, avisos de Electron/Chromium y `SHA256SUMS.txt` interno. `chatsy:artifacts:check` valida licencias, la versión dinámica de `package.json`, ausencia de recursos heredados, 14 marcadores prohibidos y hashes internos. La revisión legal formal de N-07 sigue pendiente.

## Controles aplicados en v0.1.2

### Importación de avatar por URL (A-01)

- `profile.fetch_avatar_url` dejó el `fetch` directo y usa el flujo remoto endurecido: resolución y validación de destino público (bloqueo de loopback, redes privadas, link-local, metadatos y DNS rebinding), revalidación de cada redirección, límite de bytes en streaming y verificación de contenido real de imagen antes de transcodificar y almacenar localmente.
- Pruebas de `profile.test.ts` cubren URL a loopback, redirecciones no permitidas, tamaño excesivo, MIME/contenido falso, timeout y aceptación de imagen válida.

### Consentimiento de privacidad (M-01)

- En instalaciones nuevas la casilla de la bienvenida inicia desmarcada (`aria-checked="false"`, `data-state="unchecked"`) y `app.privacy.policy_version` no se registra sin acción afirmativa.
- Un consentimiento válido previo se conserva y no se renueva automáticamente; la recolección de datos (`app.privacy.data_collection.enabled`) sigue desactivada por defecto.
- Verificado en vivo en perfil nuevo: tras “Continuar sin configurar”, `app.privacy.policy_version = ""` y `app.privacy.data_collection.enabled = false`.

### Aislamiento de Cherry Cloud y CherryAI

- Eliminada la dependencia `@cherryinternal/accounts-portal` de `package.json` y `pnpm-lock.yaml`; ausente del paquete (`app.asar` inspeccionado).
- `CherryCloudService`, `CherryCloudNotificationService` y `OfficialRelayAccessService` dejaron de registrarse en `serviceRegistry`; los consumidores usan `getExisting` o comprueban disponibilidad. El portal de inicio de sesión (`portalSignIn`) resuelve como no disponible.
- Los proveedores gestionados `cherryai` y `cherryai-subscription` fallan cerrados con `ModelUnavailableError`; se retiraron los secretos de compilación y la firma HMAC heredada de CherryAI (`SignatureClient` exige credenciales explícitas).
- Handlers IPC de Cherry Cloud (estado, login, cancelación, planes, suscripción, cuenta, modelos, AMD, notificaciones) quedan inertes o en estado sin sesión; la UI de inicio de sesión, ofertas, cuotas y suscripciones quedó neutralizada.
- El deep link `cherry-cloud://` se ignora sin mostrar la ventana principal; `cherrystudio://` ya no se registra en el sistema operativo, instalador ni Linux (solo `chatsy://`).
- `ui.model_selector.cherryai_pinned` cambió su valor por defecto a `false`.

### Actualizador, catálogo remoto y puente legacy

- `CHATSY_APP_UPDATES_ENABLED = false` se mantiene; `RELEASE_HISTORY_URL` apunta a `https://updates.chatsy.invalid/release-history.json`, `builtinEndpoints()` devuelve `[]` y `ProviderRegistryUpdaterService` queda desactivado salvo bandera explícita de catálogo remoto.
- `electron-builder.yml` usa `publish: []`; los scripts `build:*` agregan `--publish never`; `after-pack.js` elimina `app-update.yml` y su blockmap del paquete; `resources/cherry-studio/release-history.json` queda excluido del empaquetado.
- `latest.yml` se sigue generando en `dist/` como metadato de empaquetado, pero la app no lo consume y no tiene actualizaciones habilitadas.
- `runLegacyUpgradeGate` ya no muestra ventanas de descarga/instalación de Cherry Studio ni consulta orígenes remotos; solo conserva la recuperación local de bandeja para portables interrumpidos (`portableTrayRestore`).
- Región/edición se resuelven localmente por locale del sistema; sin consultas a servicios Cherry.

### Anuncios oficiales y provisión de runtimes

- `app.notification.center.official.enabled` tiene valor por defecto `false`; `ChatsyOfficialAnnouncementDisableSeeder` desactiva el valor heredado activo en perfiles existentes.
- `CHATSY_AUTO_RUNTIME_PROVISIONING_ENABLED = false`: PowerShell y Claude Code no descargan/instalan runtimes automáticamente al iniciar; requieren acción explícita.

### Red, corrector ortográfico y sesiones

- La preferencia de spellcheck se aplica también a las sesiones de partición restringidas (`html-artifact-preview`, `agent-browser`, `agent-dev-preview`, `agent-html-artifact`) y a `persist:webview`, evitando la descarga automática del diccionario de Chromium cuando el corrector está desactivado (por defecto).
- Verificación en vivo del paquete 0.1.2 (42 s, proxy local + sondeo netstat de todos los procesos): 0 solicitudes al proxy, 0 conexiones remotas y 0 archivos `.bdic`; se capturó previamente que el binario anterior solicitaba `https://redirector.gvt1.com/edgedl/chrome/dict/en-us-10-2.bdic`, ya eliminado.

### Empaquetado e identidad

- `package.json` y ejecutables usan identidad propia: `name: chatsy-studio`, versión `0.1.2`, `author: CHATSY STUDIO`, licencia `AGPL-3.0-or-later`, copyright CHATSY STUDIO y descripción propia; `ProductName`/`CompanyName`/`LegalCopyright` CHATSY STUDIO en setup, portable y ejecutable.
- `CHATSY_VERSION` actualizada a `0.1.2`.
- `pnpm chatsy:artifacts:check` valida el conjunto empaquetado: 14 marcadores prohibidos ausentes (incluidos secretos y hosts Cherry Cloud), 20,099 entradas en `app.asar`, 4,553 archivos de texto inspeccionados; `app-update.yml`, `release-history.json` y `@cherryinternal/accounts-portal` ausentes.

### Verificación ejecutada en v0.1.2

- `pnpm build` (incluye typecheck de todo el workspace): OK; `pnpm typecheck:node` y `pnpm typecheck:web`: OK.
- Pruebas dirigidas: 24 archivos / 698 pruebas de la misión + `WebviewService` (37) = todas en verde; incluye `profile.test.ts` (SSRF), onboarding/privacidad, defaults independientes, aislamiento Cherry Cloud, seeder de anuncios, empaquetado y componentes renderer.
- Checks CHATSY: `chatsy:i18n:check` (7,775/425 claves), `chatsy:branding:check` (46 assets/19 recursos), `chatsy:providers:check`, `chatsy:artifacts:check`: OK.
- Pruebas en vivo del paquete Windows x64 (unpacked, migración y portable): bienvenida es-MX, privacidad desmarcada, perfil y avatar con bloqueo SSRF, conversación duplicada, defaults neutrales, anuncios/actualizaciones desactivados y `externalResources: []`; red sin conexiones remotas.
- Artefactos en `dist/` con hashes en `dist/SHA256SUMS.txt`; setup y portable `NotSigned`.

## Controles aplicados en v0.1.0 (histórico)

### Actualizaciones

- `CHATSY_APP_UPDATES_ENABLED = false` en `src/shared/utils/constants.ts`.
- `AppUpdaterService` no programa chequeos automáticos, no consulta el feed, no descarga, no instala y no obtiene historial/notas de releases de Cherry cuando la bandera está desactivada. `queryUpdateAvailability()` devuelve `unsupported`, `checkForUpdates()` no hace red y `getUpgradeReleaseNotes()` devuelve `unavailable` sin CORS/red.
- Preferencia `app.dist.auto_update.enabled` por defecto en `false` en instalaciones nuevas (`classification.json` → `preferenceSchemas.ts`).
- Eliminado el feed `https://releases.cherry-ai.com` de `electron-builder.yml` (`publish`). No se genera feed de actualización de Cherry en el paquete.
- `verifyUpdateCodeSignature` queda en `true` (antes `false`) para no dejar deshabilitada la verificación de firma de actualizaciones.
- `dev-app-update.yml` solo apunta a `127.0.0.1:3378` para desarrollo local; no hay feed Cherry en runtime.

### Telemetría y reportes

- `CHATSY_TELEMETRY_ENABLED = false` en `src/shared/utils/constants.ts`.
- Sentry main y renderer (`src/main/services/errorReporting/sentry.ts`, `src/renderer/services/sentry.ts`) no inicializan ni capturan eventos con la bandera desactivada; `ErrorReportingService.enabled` es `false` y su `onInit` no instala integraciones.
- `AnalyticsService` mantiene `desiredEnabled = false` aunque la preferencia de recolección esté activa; no crea cliente ni envía `trackAppLaunch`/`trackTokenUsage`/`trackAppUpdate`.
- Preferencia `app.privacy.data_collection.enabled` por defecto en `false` en instalaciones nuevas.
- Crash reporter local: `uploadToServer: false`, `submitURL: ''`; identidad `CHATSY STUDIO`. Los crash dumps quedan solo en disco local (`app.getPath('crashDumps')`).
- No se añadieron secretos de terceros ni credenciales a la configuración.

### Registro de credenciales

- `LoggerService` redacta mensajes/stacks de error y claves sensibles en objetos de log (`apiKey`, `token`, `secret`, `auth`, `password`, `cookie`, `session`, `env`, `args`, etc.) usando `isSensitiveKey`/`REDACTED` de `src/shared/utils/redaction.ts`.
- `sanitizeSentryEvent` sigue siendo la segunda capa de sanitización (aunque Sentry está desactivado).
- Los logs de consola de desarrollo no se persistían y se mantienen; los logs a archivo sí pasan por el sanitizador.
- Recomendación: no compartir logs en bruto sin revisión; pueden contener rutas, prompts o metadatos de usuario aunque las credenciales conocidas estén redactadas.

### Autenticación

- No se modificaron los flujos oficiales OAuth/OIDC/PKCE/loopback, device flow, API keys, IAM ni la sesión de proveedores; se conservan tal cual para no romper inicios de sesión existentes.
- **Nota v0.1.2:** Cherry Cloud/CherryAI dejaron de estar disponibles en CHATSY STUDIO; proveedores externos como CherryIN siguen siendo opcionales si el usuario los configura. El acceso remoto directo (LAN/VPN) y el relay personalizado/self-hosted no se tocaron.

### Detecciones de antivirus / Norton

- Las detecciones de Norton se registran en `docs/chatsy/NORTON_DETECTIONS.md` con ejecutable afectado, procedencia, versión, hashes SHA-256, verificación contra la distribución oficial, operación que las provocó e impacto.
- No se desactiva Norton, no se modifican sus configuraciones automáticamente y no se crean exclusiones generales. Si un proceso legítimo resulta bloqueado, se informa al propietario y se continúa con las tareas no afectadas.
- Primera detección registrada: `IDP.HELU.PSE97` sobre `resources/binaries/win32-x64/rg.exe` (ripgrep 14.1.1), verificada íntegra contra el release oficial; falso positivo probable de detección conductual de línea de comandos desde PowerShell.

## Riesgos heredados y pendientes (estado tras v0.1.2)

1. **Credenciales de proveedores en SQLite en claro**: `user_provider.apiKeys` y `authConfig` se guardan como JSON en la base de datos local (sin cifrado por campo).
2. **Secretos de cliente en renderer**: algunos flujos OAuth de proveedores (p. ej. PPIO/AiHubMix) usan secretos embebidos en el renderer; no son secretos de servidor fuertes.
3. **`safeStorage` en Linux sin keyring**: Electron puede degradar a `basic_text`; los tokens locales quedan sin cifrado fuerte en sistemas sin keyring.
4. **Unified Gateway**: CORS abierto (`origin: true`) y gateway local por defecto en `23333`; el acceso remoto directo usa Noise XX y pairing, pero conviene revisar exposición en redes no confiables.
5. **Deep links**: solo se registra `chatsy://`; `cherrystudio://` únicamente se acepta por argv/CLI y `cherry-cloud://` se ignora. Persiste el broadcast por defecto de hosts desconocidos a todos los renderers (`TODO(security)` en `ProtocolService`); los hosts sensibles tienen manejo dedicado.
6. **Actualizaciones**: deshabilitadas y sin `app-update.yml` en el paquete hasta contar con canal propio firmado. No reutilizar el feed de Cherry ni relajar la verificación de firma.
7. **Dependencias**: Electron/Chromium y paquetes npm heredados de upstream pueden tener vulnerabilidades conocidas; se actualizarán con el ciclo de upstream o auditoría propia.
8. **Backups**: los backups locales/ZIP no están cifrados por defecto; su protección depende del destino (S3/WebDAV/Nutstore) y de las credenciales del usuario.
9. **Herramientas locales/agentes**: la ejecución de comandos y herramientas locales sigue las políticas de aprobación/sandbox existentes; la provisión automática de runtimes está desactivada por defecto.
10. **Sentry DSN heredado**: el DSN de Cherry permanece en el código pero es inalcanzable con `CHATSY_TELEMETRY_ENABLED = false`; si en el futuro se habilita telemetría, debe usarse un proyecto propio y consentimiento explícito.
11. **Observaciones menores B-01/B-02**: límite de UI de idioma preferido (80 vs 50 en `AgentLanguageSchema`) y etiquetas fijas en inglés/escape del contexto `<user_profile>` permanecen abiertas; este último solo aplica con `app.user.profile_context_enabled = true` (por defecto `false`).
12. **Firma y distribución**: artefactos Windows x64 `NotSigned`; falta instalar/desinstalar/actualizar en VM limpia y validar Linux x64 real (C-01/A-02).

## Actualización v0.2.0 de riesgos heredados

- **A-06 credenciales en SQLite (mitigación parcial):** en builds empaquetados las credenciales de proveedores, preferencias sensibles explícitas, agentes locales, MCP OAuth, Copilot, identidad remota y secretos de plugins se cifran con el vault por contraseña maestra; ya no dependen solo de `safeStorage`. Persisten sin cifrar conversaciones, mensajes, adjuntos, notas, conocimiento, ajustes no sensibles, la SQLite completa y los backups locales/ZIP generales.
- **Vault:** bloqueo manual sin temporizador de inactividad; la DEK y los secretos descifrados existen en memoria mientras está desbloqueado; la contraseña maestra olvidada sin respaldo cifrado no tiene recuperación criptográfica (ver `CREDENTIAL_VAULT.md`).
- **Red:** los catálogos remotos quedan desactivados por defecto y requieren consentimiento + carga manual; si el usuario los habilita, se contactan los destinos listados en el aviso. Las funciones opcionales (proveedores configurados, web search, canales, MCP remotos, etc.) siguen pudiendo generar red cuando el usuario las usa. Las mediciones de “sin conexiones” se acotan al arranque/reposo y al escenario probado.
- **Norton:** la detección `IDP.HELU.PSD11` del SFX 0.1.2 está documentada; los ZIP 0.2.0, 0.2.1, 0.2.2, 0.2.3, 0.2.4 y 0.3.0 evitan la autoextracción a `%TEMP%` pero siguen sin firma Authenticode. Si Norton bloquea, detener y documentar `BLOCKED` (ver `NORTON_DETECTIONS.md`).
- **Portabilidad:** validada en copia local/perfil aislado Windows x64; siguen pendientes USB físico, segunda PC Windows, VM limpia y Linux x64 real. Algunos componentes del sistema operativo pueden mantener estado fuera de la carpeta portable (drivers, antivirus, recientes del shell, certificados).
- **Licencias (N-07):** se incluyen avisos de Electron/Chromium y licencias de dependencias; la revisión legal formal para distribución pública sigue pendiente. El proyecto declara `AGPL-3.0-or-later` de forma consistente.
