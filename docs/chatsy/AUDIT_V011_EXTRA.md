# CHATSY STUDIO v0.1.1 — Auditoría independiente EXTRA (MISIÓN 004)

> Revisión independiente de la implementación v0.1.1 de CHATSY STUDIO: identidad, bienvenida, perfil y avatares, proveedores, modelos predeterminados, traductor, es-MX, duplicado de conversaciones, seguridad, privacidad, artefactos y validaciones técnicas.
> **Documento de auditoría de solo lectura.** No modifica código, artefactos, configuraciones ni repositorios.

| Campo | Valor |
|---|---|
| Fecha | 2026-12-19 |
| Repositorio | `C:\Azuara\Chatsy Studio` |
| Rama | `chatsy-development` |
| Commit revisado | `41f07b3fe4c19803ee899b312f731cae632a918d` (`41f07b3fe4`) |
| Línea base | `3dc433dbe7495e2e0c6b4af88a72d2f1bdbf0d00` (v0.1.0) |
| Commits nuevos | 10 (`f400aec97a` … `41f07b3fe4`) |
| Archivos cambiados vs base | 106 (0 eliminaciones) |
| Artefactos | `dist/` Windows x64 v0.1.1: setup, portable, blockmap, `latest.yml`, `SHA256SUMS.txt` |
| Restricciones respetadas | Sin cambios de código, sin build de la app, sin instalación, sin ejecución de binarios, sin push, sin release, sin tocar Norton, credenciales reales ni artefactos |
| Único archivo creado | `docs/chatsy/AUDIT_V011_EXTRA.md` |

---

## 1. Dictamen final

## **APPROVED WITH CONDITIONS**

**Alcance del dictamen:**

- **Windows x64 v0.1.1 — candidato para validación interna controlada:** **APROBADO CON CONDICIONES**. Los artefactos son íntegros, corresponden a la versión 0.1.1 y contienen las funciones nuevas; no se encontraron fallos críticos nuevos de integridad ni secretos introducidos. Las condiciones de la sección 1.1 deben cerrarse antes de distribuir esta versión fuera de pruebas internas.
- **Windows x64 — liberación pública/estable:** **NO APROBADO TODAVÍA**. Persisten condiciones heredadas de v0.1.0: sin firma Authenticode, metadatos heredados de Cherry, configuración residual de actualizador, oferta comercial incompleta, riesgos de seguridad heredados y pruebas de instalación/desinstalación/actualización en VM limpia.
- **Linux x64 — estable:** **NO APROBADO / PENDIENTE**. No existen artefactos Linux v0.1.1 ni evidencia de validación real en Ubuntu/ROG Ally X; la propia documentación lo declara pendiente.

**Conteo de hallazgos:** 1 crítico heredado (C-01), 6 altos (1 nuevo de v0.1.1: A-01; 5 heredados: A-02 a A-06), 5 medios (4 de brecha/incompletos de v0.1.1: M-01 a M-04; 1 heredado con evidencia nueva: M-05) y 4 bajos nuevos (B-01 a B-04). **No se encontró ningún defecto crítico nuevo introducido por v0.1.1.**

### 1.1 Condiciones para aprobar el candidato Windows x64 v0.1.1

1. **Cerrar A-01 antes de habilitar la importación de avatar por URL en una versión pública:** reemplazar el `fetch` directo del proceso principal por el flujo seguro existente (`fetchRemoteBytes`/`resolveRemoteFetchUrl`) con bloqueo de red privada/local, redirecciones revalidadas, límite de bytes en streaming y validación real de imagen; o deshabilitar temporalmente la importación por URL.
2. **Corregir M-01:** el consentimiento de privacidad en la bienvenida no debe estar premarcado; debe requerir una acción afirmativa y no registrar `policy_version` como aceptada sin interacción.
3. **Corregir M-02 y M-03:** eliminar el fallback residual a `cherryai::qwen` en nombres automáticos, migrar modelos de agentes que apunten al modelo heredado y hacer que los modelos predeterminados sean realmente independientes o documentar/ajustar el comportamiento de cascada.
4. **Completar M-04:** retirar las referencias a “Cherry Studio”/“Cherry Support” en prompts y textos de respaldo fuera de los catálogos i18n.
5. **Mantener el uso interno** hasta cerrar las condiciones heredadas de liberación: firma Authenticode, metadatos propios, rutas/actualizador/legacy de Cherry, retirada comercial completa (A-04/A-05), riesgos de seguridad heredados (A-06), instalación/desinstalación/actualización en VM limpia y validación Linux real.
6. **No publicar** `dist/` como entrega pública hasta regenerar artefactos tras las correcciones y actualizar hashes, `latest.yml` y `SHA256SUMS.txt`.

---

## 2. Metodología, verificaciones ejecutadas y límites

### 2.1 Verificado directamente en esta auditoría (solo lectura)

| Verificación | Evidencia / comando | Resultado |
|---|---|---|
| Estado Git, rama, HEAD, 10 commits | `git status`, `git log`, `git rev-list --count 3dc433dbe7..HEAD`, `git diff --stat` | **PASS** — árbol versionado limpio; 10 commits; 106 archivos |
| Versión 0.1.1 en fuentes y artefactos | `package.json`, `app.asar/package.json`, manifiesto integrado, `latest.yml`, `release-history.json` | **PASS** — 0.1.1 (salvo constante sin uso `CHATSY_VERSION`, B-03) |
| SHA-256 de artefactos contra `dist/SHA256SUMS.txt` | `Get-FileHash` de setup, portable, blockmap y `latest.yml` | **PASS** — los cuatro coinciden |
| SHA-512 y tamaño del setup contra `dist/latest.yml` | SHA-512 real del setup vs `sha512` de `latest.yml` | **PASS** — coinciden; `latest.yml` UTF-8 válido |
| Paquete `app.asar` contra `out/` actual | SHA-256 de los 4,655 archivos `out/` empaquetados | **PASS** — 4,655/4,655 coinciden; 0 mapas `.map`; 0 `src/`, `docs/`, `scripts/` |
| Marcadores funcionales v0.1.1 dentro de `app.asar` | Búsqueda en `out/main` y `out/renderer` | **PASS** — `chatsy-home`, `user_profile`, `profile.fetch_avatar_url`, `chatsyIdentityUpgrade`, `topic.duplicate`, `feature.reasoning.model_id`, prompt nuevo CHATSY Assistant |
| Firma Authenticode | `Get-AuthenticodeSignature` en setup, portable y `win-unpacked` | **FAIL (heredado)** — los tres `NotSigned` |
| Metadatos de ejecutables y paquete | `VersionInfo`, `app.asar/package.json`, `app-update.yml` | **FAIL (heredado)** — ver A-03/A-04 |
| Escaneo de secretos en líneas añadidas del diff | Patrones de claves/secretos/credenciales/rutas locales sobre el diff de código | **PASS** — 0 coincidencias en líneas añadidas |
| `pnpm chatsy:i18n:check` | Node 26.15.0 / pnpm 12.6.0 | **PASS** — renderer 7,775 claves; main 425; placeholders/etiquetas y términos limpios |
| `pnpm exec tsx scripts/i18n-check.ts` | Catálogos de todos los idiomas | **PASS** — 166,594 traducciones |
| `pnpm chatsy:branding:check` | Generador de marca en modo verificación | **PASS** — 46 assets y 19 recursos |
| `pnpm chatsy:providers:check` | Inventario sin red | **PASS** — 70 proveedores, 43 OpenAI-compatible, OpenCode 67 modelos, Command Code 0 |
| `pnpm build:builtin-knowledge:check` | Verificación de conocimiento integrado | **PASS** |
| `oxlint --deny-warnings` sobre archivos de código cambiados | 59 archivos de código del diff (equivalente al reporte de NOVA) | **PASS** — exit 0 |
| `oxfmt --check` sobre archivos cambiados | 58 archivos (código/JSON locales) | **PASS** — todos con formato correcto |
| `pnpm typecheck` | `pnpm check --all --group types` (node, web, paquetes/plugins) | **PASS** — exit 0; el script ejecutó el paso `postinstall` de build de paquetes del workspace y no dejó cambios versionados |
| Pruebas dirigidas main | 8 archivos del reporte de NOVA: seeders, preferencias, perfil, contexto de perfil | **PASS** — 36/36 pruebas |
| `TopicNamingService.test.ts` | Suite main relacionada con el fallback heredado | **PASS** — 53/53 pruebas (varias aún esperan el fallback CherryAI; ver M-02) |
| Pruebas dirigidas renderer | 11 archivos: onboarding, perfil/avatares, modelos, traductor, duplicado, iconos | **PASS** — 128/128 pruebas |
| Pruebas renderer adicionales | `ProviderList.test.tsx` + `aiGeneration.test.ts` | **PASS** — 30/30 pruebas |

### 2.2 Reportado por NOVA, no reproducido de forma independiente

- `pnpm build` exit 0 (compilación de main/preload/renderer/utility/pi-acp + typecheck integrado).
- `pnpm exec electron-builder --win --x64 --publish never` exit 0 y generación de artefactos 0.1.1.
- Arranque en vivo de `win-unpacked` y portable en perfil aislado, con CDP, es-MX, SQLite y capturas.
- Pruebas en vivo de perfil/avatar vía IPC, perfil 0.1.0 simulado, CHATSY HOME desconectado y comprobaciones `externalResources: []`.
- Pruebas dirigidas adicionales de renderer/main declaradas por NOVA que no se enumeran en la tabla 2.1 (algunas suites se ejecutaron dentro del `typecheck` u otras no se repitieron todas).

### 2.3 No ejecutado / pendiente / bloqueado

| Actividad | Clasificación | Motivo |
|---|---|---|
| `pnpm build` independiente | **NOT TESTED** | No se recompiló para no sobrescribir `out/`/artefactos ni salir del modo de solo lectura; se verificó consistencia de `app.asar` contra `out/` |
| Reempaquetado `electron-builder` independiente | **NOT TESTED** | No se regeneraron artefactos; se verificaron hashes, firma, metadatos y contenido |
| Arranque de portable / `win-unpacked` / instalador | **NOT TESTED / BLOCKED** | Binarios sin firma y restricción de no ejecutar/instalar ni modificar el sistema |
| Instalación, desinstalación, actualización y deep links en VM limpia Windows | **BLOCKED** | Requiere autorización y entorno limpio; no se ejecutó |
| Validación Linux x64 (AppImage/deb/rpm, X11/Wayland) | **NOT TESTED / PENDING** | Sin entorno Ubuntu/ROG Ally X ni artefactos Linux |
| Pruebas en vivo con credenciales reales (CHATSY HOME, Command Code, OpenCode) | **BLOCKED / NOT TESTED** | No se permiten credenciales reales en esta auditoría |
| Pruebas E2E de navegador/UI en vivo de v0.1.1 | **NOT TESTED** | No se ejecutó la app; se revisaron pruebas unitarias/componentes y código |

---

## 3. Artefactos, integridad y correspondencia con el código

### 3.1 Hashes verificados

| Artefacto | Tamaño | SHA-256 real | Coincide con `SHA256SUMS.txt` |
|---|---:|---|---|
| `CHATSY-STUDIO-0.1.1-win-x64-setup.exe` | 334,821,030 | `deb26998c7e28a5c6e7a8a4a1f705cb2d516508bc7c6fb5f1bd2949ac5ee78e1` | **Sí** |
| `CHATSY-STUDIO-0.1.1-win-x64-portable.exe` | 334,289,259 | `3253bac99b78ddb3d81145a48f47a681e620fe9e38aacc81dd6643faf0731144` | **Sí** |
| `CHATSY-STUDIO-0.1.1-win-x64-setup.exe.blockmap` | 350,045 | `3d799a5b375011478375eb9eaee55f227523c0672bf0f48eb95f56d49184fd7b` | **Sí** |
| `latest.yml` | 4,614 | `68bd4a68508ba142733a74d1719011226e3d086826f579eb3dc08d76d8e5c7da` | **Sí** |
| `win-unpacked/resources/app.asar` | 231,754,702 | `be7d32f09a22ea0920a20a19240723f74db194a06584f859896b9cd52cef11a8` | No listado en `SHA256SUMS.txt` (esperado) |

- `latest.yml`: `version: 0.1.1`, `path: CHATSY-STUDIO-0.1.1-win-x64-setup.exe`, `size: 334821030`, `sha512: sJHlSi3MMUkT15gPoD7vZpj5AszvKPT5WnOYqJp9gktHuZLe7PA5E9pAwzihwKWNIZscTy66AycpNj9967eGMg==`. El SHA-512 real del setup coincide exactamente. Es UTF-8 válido (sin carácter de reemplazo), con notas en inglés y zh-CN y `releaseDate: '2026-12-19T16:53:22.333Z'`.
- `dist/` contiene únicamente la entrega 0.1.1, archivos de builder y `win-unpacked`; **no existe `dist/data`** y no se observaron procesos `CHATSY STUDIO` al momento de la revisión.
- `SHA256SUMS.txt` (405 bytes) contiene exactamente los cuatro hashes anteriores.

### 3.2 Contenido empaquetado y correspondencia con HEAD

- `app.asar` tiene **20,103 entradas** de árbol (17,435 archivos y 2,668 directorios).
- Los **4,655 archivos** de `out/` incluidos en `app.asar` tienen SHA-256 idéntico al `out/` local actual. Los 11 archivos de `out/` no incluidos en el asar son: `out/pi-acp/index.mjs` y `LICENSE` (empaquetados aparte en `resources/pi-acp/`) y 9 mapas `.map` de `out/utility-process/` (excluidos correctamente).
- Dentro de `app.asar`: 0 archivos `.map`, 0 rutas `src/`, `docs/` o `scripts/`. `app.asar/package.json`: `version: 0.1.1`, pero `name: CherryStudio`, `author: support@cherry-ai.com`, `homepage: https://github.com/CherryHQ/cherry-studio` (A-03).
- Los recursos integrados `resources/builtin-agents/{cherry-assistant,cherry-support,cherry-doctor}/agent.json` en el asar tienen nombres `CHATSY Assistant`, `CHATSY Support`, `CHATSY Doctor` y avatares `chatsy:*`; `product-manifest.json` tiene versión `0.1.1`; `release-history.json` tiene 36 entradas con 0.1.1 al inicio.
- Los marcadores v0.1.1 están presentes en el paquete compilado: `chatsy-home`, `<user_profile>`, `profile.fetch_avatar_url`, `chatsyIdentityUpgrade`, `chatsyHomeProvider`, `chatsyTranslateDefaultUpgrade`, `topic.duplicate`, `feature.reasoning.model_id` y el prompt nuevo “Within CHATSY STUDIO, you serve as CHATSY Assistant…”. No aparece el prompt antiguo “Within Cherry Studio, you serve as Cherry Assistant…” en `out/`.
- **Observación de trazabilidad:** los archivos de `dist/` tienen marcas de tiempo 10:51–10:53 a. m. (hora local), mientras los commits son de 11:18–11:26. La coincidencia SHA-256 del asar con el `out/` local y la presencia de los marcadores v0.1.1 muestran que el paquete corresponde al código compilado actual, pero **no se ejecutó un rebuild reproducible desde HEAD** para demostrar criptográficamente que `out/` proviene exactamente de HEAD (ver 2.3).

### 3.3 Firma y metadatos medidos

| Archivo | Firma | ProductName / ProductVersion | FileDescription | CompanyName / LegalCopyright |
|---|---|---|---|---|
| `setup.exe` | `NotSigned` | `CHATSY STUDIO` / `0.1.1` | `A powerful AI assistant for producer.` | `support@cherry-ai.com` / `Copyright © 2026 support@cherry-ai.com` |
| `portable.exe` | `NotSigned` | `CHATSY STUDIO` / `0.1.1` | `A powerful AI assistant for producer.` | `support@cherry-ai.com` / `Copyright © 2026 support@cherry-ai.com` |
| `win-unpacked/CHATSY STUDIO.exe` | `NotSigned` | `CHATSY STUDIO` / `0.1.1.0` | `CHATSY STUDIO` | `support@cherry-ai.com` / `Copyright © 2026 support@cherry-ai.com` |

- `win-unpacked/resources/app-update.yml` sigue presente: `owner: doc-haz`, `repo: chatsy-studio`, `provider: github`, `updaterCacheDirName: cherrystudio-updater`.
- **Discrepancia documental de v0.1.1:** `CHATSY_STUDIO_BUILD_PROGRESS.md:242` afirma `FileDescription CHATSY STUDIO` para “instalador y portable”; la medición real muestra que solo el ejecutable desempaquetado tiene `FileDescription=CHATSY STUDIO`, mientras setup y portable conservan la descripción heredada. También la línea 249 afirma `externalResources: []` “sin solicitudes externas automáticas”; esa medición de renderer no cubre las solicitudes del proceso principal de `ProviderRegistryUpdaterService` (M-05).

---

## 4. Resultado por área funcional

| # | Área | Clasificación | Evidencia / conclusión |
|---|---|---|---|
| 1 | Identidad CHATSY Assistant / Support / Doctor | **PASS** con observación M-04 | Recursos y prompts de los tres asistentes actualizados; `ChatsyIdentityUpgradeSeeder` migra solo valores stock exactos (nombres en inglés/chino y avatares emoji) sin tocar personalizaciones; pruebas main y renderer en verde. Quedan prompts/textos residuales “Cherry Studio/Cherry Support” fuera de i18n (M-04). |
| 2 | Pantalla de bienvenida | **PASS** con observación M-01 | Tres opciones: Conectar con CHATSY HOME, Configurar proveedores de IA, Continuar sin configurar; aviso de privacidad local; sin CherryIN como vía principal; pruebas de onboarding en verde. El checkbox de privacidad inicia marcado (M-01). |
| 3 | Migraciones heredadas | **PASS** con observación M-02 | Semillas nuevas y pruebas: identidad, preferencias de traducción solo si están intactas, CHATSY HOME una sola vez sin sobrescribir ediciones; `fr-fr` personalizado preservado. La migración de identidad y traducción está verificada; el fallback residual de CherryAI y modelos de agentes no migrados quedan en M-02. |
| 4 | Perfil de 14 campos | **PASS** (estático) / **NOT TESTED** runtime | 14 campos (nombre + 13 nuevos) persistidos en preferencias existentes; contexto de IA desactivado por defecto; solo se referencia en `PersonalProfileFields`, `userProfileContext` y esquema. Observaciones B-01 (longitud de idioma) y B-02 (escape de contexto). No se probó persistencia en vivo en esta auditoría. |
| 5 | Gestión de avatar | **FAIL** en URL / **PASS** en resto | Archivo/crop/WebP, emoji, presets, portapapeles y restablecimiento tienen validación Zod, límites de tamaño, limpieza de archivo previo y pruebas de propiedad; **la importación por URL tiene riesgo SSRF/DoS y sin pruebas (A-01)**. |
| 6 | Privacidad y consentimiento de contexto IA | **FAIL** (M-01) / PASS parcial | `app.user.profile_context_enabled` por defecto `false` y solo se inyecta en prompts si es `true`; no se encontró envío a telemetría. El consentimiento de política en bienvenida se registra por defecto sin clic afirmativo (M-01) y el aviso “solo a proveedores configurados” omite la consulta automática de catálogo a CherryHQ (M-05). |
| 7 | Configuración CHATSY HOME | **PASS** estático / **NOT TESTED** runtime | `chatsy-home` se siembra una vez como proveedor OpenAI Chat Completions editable, habilitado, URL `http://localhost:3000/v1`, primer lugar; prueba de no sobrescritura pasa. El comportamiento en vivo con el servicio desconectado es reportado por NOVA, no reproducido aquí. |
| 8 | Priorización de proveedores | **PASS** estático | `ProviderList` prioriza CHATSY HOME, Command Code, OpenCode y proveedores locales dentro de habilitados/deshabilitados; pruebas de `ProviderList` pasan, aunque sin prueba específica del nuevo orden (B-04). |
| 9 | Defaults independientes por categoría | **FAIL** (M-02/M-03) | `ModelSettings` y `useDefaultModel` agregan razonamiento, programación, visión y embeddings; `ModelService` y tests de seeders pasan. Pero `setDefaultModel` aún cascada a quick/translate si están vacíos y `resolve.ts` conserva fallbacks al modelo por defecto; además `TopicNamingService` aún usa CherryAI (M-02/M-03). |
| 10 | Independencia de CherryAI | **PREEXISTING ISSUE / parcial** | Se eliminó la siembra automática de proveedor/modelo/preferencias CherryAI y el asistente por defecto nace sin modelo; pruebas pasan. Persisten fallback de `TopicNamingService` (M-02), textos promocionales de suscripción y `cherry_cloud.subscription.start` (A-05, heredado), y catálogo remoto de CherryHQ (M-05, heredado). |
| 11 | Localización es-MX | **PASS** | 7,775 claves renderer y 425 main; sin faltantes/sobrantes/vacíos; placeholders/etiquetas alineados; términos prohibidos limpios; “Automóvil” y “Cherry Studio” ausentes en en-MX; 17 idiomas originales conservados (claves nuevas agregadas). El script de validación pasa. Otros locales siguen con nombre upstream (limitación heredada). |
| 12 | Traductor es-MX | **PASS** estático/pruebas | `es-mx` agregado al catálogo con bandera de México, banda de detección `spa -> es-mx`, defaults `es-mx`, migrador de defaults intactos y preservación de `fr-fr`; pruebas de preferencias, seeders y `useDetectLang` en verde. La UI en vivo no se ejecutó. |
| 13 | Duplicado de conversación | **PASS** con cobertura parcial | Acción en menú contextual, `canDuplicate` basado en nodo activo/último mensaje, uso de `POST /topics/:id/duplicate` con `{ nodeId }`, refresco de `/topics`, toast y pruebas unitarias (6) en verde; endpoint valida `nodeId`/nombre opcional y copia la ruta raíz→nodo. Sin prueba de integración de `TopicListBody` (B-04). |
| 14 | Persistencia de ajustes | **PASS** estático / **NOT TESTED** runtime | Preferencias nuevas declaradas en `classification.json`/`preferenceSchemas.ts`; `PreferenceSeeder` inserta defaults por hash de versión; `useMultiplePreferences` persiste vía IPC. No se ejecutó la app para comprobar persistencia real tras reinicio. |
| 15 | Comportamiento offline | **PREEXISTING ISSUE / NOT TESTED** runtime | `CHATSY_TELEMETRY_ENABLED=false` y `CHATSY_APP_UPDATES_ENABLED=false`; no hay cuenta obligatoria; el proveedor local no requiere red para existir. Pero `ProviderRegistryUpdaterService` contacta CherryHQ a los 30 s y cada 6 h en app empaquetada (M-05), y no se ejecutó prueba offline propia. |

---

## 5. Hallazgos detallados

### 5.1 Crítico

#### C-01 — Linux x64 sin artefactos ni validación real (PREEXISTING ISSUE, no resuelto)

- **Evidencia:** `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md:3` mantiene “Estado: PENDIENTE DE EJECUCIÓN REAL”; no existen AppImage/deb/rpm en `dist/` (solo Windows x64) ni evidencia de arranque en Ubuntu, X11/Wayland, GPU o acceso remoto. La enmienda de plataformas exige paridad Windows/Linux desde v0.1.0.
- **Impacto:** CHATSY STUDIO v0.1.1 no puede declararse validado ni estable en Linux. Es un bloqueo crítico de aceptación multiplataforma heredado; no es una regresión introducida por los cambios de v0.1.1.
- **Acción:** ejecutar el plan de validación en Ubuntu x64/ROG Ally X, generar y verificar AppImage/deb/rpm con hashes y metadatos propios, y registrar evidencia real de arranque X11/Wayland, acceso remoto y identidad es-MX.

### 5.2 Altos

#### A-01 — Importación de avatar por URL: SSRF, redirecciones no validadas y lectura sin límite previo (NUEVO v0.1.1)

- **Evidencia:** `src/main/ipc/handlers/profile.ts:24-46`:
  - `parseAvatarUrl` solo valida esquema `http:`/`https:` y ausencia de credenciales en la URL inicial.
  - `fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15_000) })` usa el `fetch` global del proceso principal; no bloquea `localhost`, rangos privados, link-local (`169.254.169.254`), DNS interno ni redirecciones a esos destinos.
  - Acepta cualquier `Content-Type` que empiece con `image/` y no verifica magic bytes ni decodificación en main antes de devolver los bytes.
  - `new Uint8Array(await response.arrayBuffer())` lee todo el cuerpo en memoria antes de comprobar `data.byteLength > MAX_AVATAR_SOURCE_BYTES` (10 MB); un servidor sin `Content-Length` o con compresión puede consumir memoria/CPU en exceso. El límite de 10 MB no es un límite de streaming.
  - Ya existe una infraestructura segura en el repo: `src/main/utils/remoteUrlSafety.ts` (`resolveRemoteFetchUrl`, bloqueo de rangos privados/locales) y `src/main/utils/remoteFetch.ts` (`fetchRemoteBytes`, límites de bytes en streaming, `maxRedirects`, DNS pinning), pero el handler de avatar no la usa.
  - No existen pruebas para `profile.fetch_avatar_url` ni para redirecciones, hosts privados, tamaño excesivo o MIME falso (B-04).
- **Impacto:** una URL de imagen proporcionada por el usuario (o invocada desde el renderer comprometido) puede hacer que el proceso principal realice peticiones a servicios locales/internos (por ejemplo CHATSY HOME, gateway local, endpoints de metadatos de nube) y devolver los bytes al renderer si el destino responde `image/*`; también puede provocar agotamiento de memoria. El riesgo requiere que el usuario introduzca la URL maliciosa, pero la superficie es nueva y el proceso principal tiene más privilegios que el renderer.
- **Corrección propuesta:** sustituir `fetch` por `fetchRemoteBytes` con `allowPrivateNetwork: false`, `maxBytes: 10 * 1024 * 1024`, `maxRedirects` limitado y revalidación de cada destino; validar MIME exacto de imagen raster (PNG/JPEG/WebP/GIF) y decodificar con `sharp`/equivalente en main con límite de dimensiones; añadir pruebas de rechazo para `localhost`, IP privada, DNS rebinding, redirección a red privada, cuerpo sobredimensionado y SVG/no-imagen. Si no se alcanza a corregir en este corte, deshabilitar temporalmente la opción “Importar desde URL”.

#### A-02 — Artefactos Windows sin firma Authenticode (PREEXISTING ISSUE, no resuelto)

- **Evidencia:** `Get-AuthenticodeSignature` devuelve `NotSigned` y sin `SignerCertificate` para setup, portable y `win-unpacked/CHATSY STUDIO.exe`. No hay certificado configurado; NOVA lo reconoce en la documentación.
- **Impacto:** SmartScreen/UAC mostrarán editor desconocido; no se puede verificar autenticidad/integridad del publisher; una futura actualización firmada requerirá certificado propio. Bloquea liberación pública.
- **Acción:** firmar los tres binarios/instalador con certificado Authenticode propio, sellar con timestamp y verificar `Valid`; mientras tanto mantener uso interno exclusivamente.

#### A-03 — Metadatos heredados de Cherry en ejecutables, paquete y Linux; reporte v0.1.1 inexacto (PREEXISTING ISSUE, no resuelto)

- **Evidencia:**
  - Setup y portable: `FileDescription=A powerful AI assistant for producer.`, `CompanyName=support@cherry-ai.com`, `LegalCopyright=Copyright © 2026 support@cherry-ai.com`.
  - `win-unpacked/CHATSY STUDIO.exe`: `FileDescription=CHATSY STUDIO`, pero conserva `CompanyName` y `LegalCopyright` de Cherry.
  - `app.asar/package.json`: `name: CherryStudio`, `description: A powerful AI assistant for producer.`, `author: support@cherry-ai.com`, `homepage: https://github.com/CherryHQ/cherry-studio`.
  - `package.json` conserva `description`, `homepage` y `author` heredados; `electron-builder.yml:240` conserva `maintainer: electronjs.org`.
  - **Discrepancia de documentación:** `CHATSY_STUDIO_BUILD_PROGRESS.md:242` afirma que instalador y portable tienen `FileDescription CHATSY STUDIO`; la evidencia real muestra que no es así. El `product-manifest.json` de agentes también conserva `package.name=CherryStudio` y la URL de CherryHQ.
- **Impacto:** las propiedades visibles de los archivos y del paquete siguen atribuyendo el producto a Cherry, contradiciendo la identidad CHATSY y la futura firma/distribución. La afirmación de validación de NOVA no coincide con el artefacto.
- **Acción:** definir valores propios (empresa, copyright, descripción, autor, homepage, soporte, maintainer Linux y manifiesto de agentes), aplicar en `package.json`/`electron-builder.yml`/recursos, reconstruir y verificar metadatos de los tres binarios y `app.asar/package.json`; corregir la afirmación de `CHATSY_STUDIO_BUILD_PROGRESS.md:242`.

#### A-04 — Configuración residual de actualizador y enlaces/legado Cherry (PREEXISTING ISSUE, no resuelto)

- **Evidencia:** `dist/win-unpacked/resources/app-update.yml` persiste (`provider: github`, `owner: doc-haz`, `repo: chatsy-studio`, `updaterCacheDirName: cherrystudio-updater`). `dist/latest.yml` se genera aunque `CHATSY_APP_UPDATES_ENABLED=false`. Permanece `resources/cherry-studio/release-history.json` con 36 entradas (incluidas notas históricas Cherry), la UI de actualización/enlaces a CherryHQ y el puente legacy de Cherry Studio documentados en v0.1.0 (A-02/M-06). No se encontró evidencia de push/publicación.
- **Impacto:** aunque el actualizador está bloqueado por bandera, el paquete conserva configuración de updater y rutas de instalación/consulta heredadas; si en el futuro se cambia la bandera o se comparte el árbol `dist`, podría activarse un canal no firmado. Riesgo de confusión y deuda de independencia.
- **Acción:** decidir si se elimina `app-update.yml`/`latest.yml` del paquete hasta contar con canal firmado propio; fijar `--publish never` en todo el procedimiento; retirar o desactivar explícitamente el puente legacy y las URLs/repositorios Cherry; actualizar `updaterCacheDirName` y la UI de actualización.

#### A-05 — Retirada comercial aún incompleta (PREEXISTING ISSUE, no resuelto)

- **Evidencia:** los catálogos es-MX/en-US conservan `chat.input.quota_notice.provider_quota` (“…o suscríbete a Cherry AI para continuar”), `chat.input.quota_notice.subscription_required` (“Suscríbete para usar este modelo”) y `sign_in_required`; `ProviderQuotaNotice.tsx:20` y `CherryCloudQuotaNotice.tsx:21-22` los muestran. `cherry_cloud.subscription.start` sigue registrado/activo en `src/main/ipc/handlers/cherryCloud.ts:37-38`; quedan textos `settings.subscription.*` y componentes sin montar (`SubscriptionSettings`, etc.). Los textos son idénticos a la base v0.1.0 (no fueron corregidos en v0.1.1).
- **Impacto:** no se cumple la condición W-04 de v0.1.0 de eliminar la oferta comercial; siguen existiendo mensajes que promocionan suscripción y una puerta IPC que puede abrir el portal de planes. Las notas de versión v0.1.1 (“no subscription promotion is added”) son ciertas solo para lo nuevo, pero no cierran la deuda existente.
- **Acción:** eliminar o neutralizar los textos promocionales en es-MX/en-US y demás idiomas, desregistrar/bloquear `cherry_cloud.subscription.start`, retirar ramas `showSubscriptionOffers` y código muerto reversible; añadir prueba que garantice que ninguna ruta de UI/IPC abre planes de pago.

#### A-06 — Riesgos de seguridad heredados no resueltos para distribución pública (PREEXISTING ISSUE)

- **Evidencia:** sin cambios respecto a v0.1.0 y documentado en `docs/chatsy/SECURITY.md`: credenciales de proveedor en `user_provider.apiKeys`/`authConfig` como JSON en SQLite sin cifrado por campo; secretos de cliente en renderer; Unified Gateway con CORS `origin: true` (`src/main/features/apiGateway/app.ts:108-110`); `ProtocolService` con broadcast por defecto para hosts desconocidos (`TODO(security)` alrededor de `src/main/services/protocol/ProtocolService.ts:220-248`); `safeStorage` en Linux sin keyring (`basic_text`); backups locales/ZIP sin cifrado. No se modificó negativamente ninguna de estas áreas en v0.1.1.
- **Impacto:** aceptables solo para pruebas internas con propietario asumiendo el riesgo; incrementan la superficie si se publica en red/LAN o se comparten perfiles/backups. Deben aceptarse formalmente o mitigarse antes de release pública.
- **Acción:** priorizar cifrado/almacén seguro de credenciales, restringir CORS a orígenes propios, limitar deep links a allowlist y documentar/limitar uso de Linux sin keyring; registrar aceptación formal temporal si el propietario decide no resolverlas aún.

### 5.3 Medios

#### M-01 — Checkbox de privacidad premarcado registra aceptación sin acción afirmativa (INCOMPLETO v0.1.1 / heredado de la pantalla base)

- **Evidencia:** `src/renderer/windows/main/onboarding/OnboardingPage.tsx:80` inicializa `const [privacyAccepted, setPrivacyAccepted] = useState(true)`. El flujo `persistPrivacyChoice` (`:152-171`) escribe `policyVersion: LATEST_PRIVACY_POLICY_VERSION` cuando se continúa aunque el usuario nunca haya marcado la casilla; la casilla se renderiza con `checked={privacyAccepted}` (`:395`). La prueba `OnboardingPage.test.tsx:690` afirma explícitamente `expect(agreement).toBeChecked()` al inicio. El aviso local está disponible y es correcto en texto, pero la aceptación no es afirmativa.
- **Impacto:** el registro local de consentimiento de política no refleja una acción del usuario. El daño inmediato está acotado porque `CHATSY_TELEMETRY_ENABLED=false` y `app.privacy.data_collection.enabled` por defecto es `false`, pero al habilitar recolección más adelante el usuario podría no recibir el aviso de política si `policy_version` ya quedó en la versión vigente. Es una debilidad de consentimiento/privacidad.
- **Acción:** inicializar `privacyAccepted` en `false`; requerir clic explícito para registrar `policy_version`, o separar la aceptación de la política del permiso de recolección de datos; si el usuario no acepta, mantener `policyVersion=''` y no habilitar recolección; actualizar pruebas para cubrir el estado no marcado y el flujo de omisión.

#### M-02 — Fallback residual a CherryAI en nombres automáticos y modelos de agentes no migrados (INCOMPLETO v0.1.1)

- **Evidencia:**
  - `src/main/services/TopicNamingService.ts:439-448` usa `feature.quick_assistant.model_id ?? chat.default_model_id`; si no hay modelo usable devuelve `CHERRYAI_DEFAULT_UNIQUE_MODEL_ID` (`cherryai::qwen`) y registra “falling back to managed CherryAI default”. v0.1.1 dejó de sembrar el proveedor/modelo CherryAI por defecto (`CherryAiDefaultModelSeeder` v2), por lo que en un perfil nuevo sin modelo seleccionado o con una preferencia inválida/eliminada el fallback apunta a un modelo que ya no está disponible y el nombrado automático falla con aviso.
  - `TopicNamingService.test.ts` (53 pruebas en verde) aún contiene tres pruebas que esperan explícitamente ese fallback a CherryAI (líneas 254, 274 y 731), por lo que la suite no detecta la dependencia residual.
  - `src/main/data/db/seeding/seeders/cherryaiDefaultModelSeeder.ts:55-68` limpia las 8 preferencias de modelo y `assistantTable.modelId`, pero **no limpia `agentTable.model`**. En v0.1.0, `ensureBuiltinAgent` (`AgentService.ts:657-659`, `ensureBuiltinAgent.ts:11-21`) podía asignar el modelo por defecto CherryAI a un agente creado (por ejemplo CHATSY Doctor al abrir System Doctor). En un perfil actualizado esos agentes conservan `cherryai::qwen`; `ChatsyIdentityUpgradeSeeder` solo cambia nombre/avatar y no el modelo; el flujo de onboarding que corrige agentes (`OnboardingPage.updateSeededAgentModels`) no se ejecuta en perfiles existentes que ya completaron onboarding.
- **Impacto:** parte del requisito “eliminar dependencia de CherryAI” no se cumple; pueden aparecer fallos de renombrado automático de conversaciones o agentes con modelo heredado no deseado. No afecta la integridad de los datos ni la seguridad.
- **Acción:** eliminar el fallback CherryAI de `TopicNamingService` (si no hay modelo usable, omitir el renombrado o mostrar un estado controlado sin error); migrar en un seeder las referencias `agentTable.model = cherryai::qwen` a `null` o al modelo elegido por el usuario, con prueba de perfil v0.1.0; actualizar las pruebas de `TopicNamingService` para reflejar el nuevo contrato.

#### M-03 — Defaults “independientes” con cascada automática y fallback inconsistentes (INCOMPLETO v0.1.1)

- **Evidencia:**
  - `src/renderer/hooks/useModel.ts:42-46` elimina el fallback de lectura de `quickModel`/`translateModel` al modelo por defecto y el comentario declara “unset … stays empty (and out of any cascade)”; sin embargo `setDefaultModel` en `:64-69` sigue haciendo `options?.forceCascade || !quickModelId ? setQuickModelId(next.id)` y lo mismo para `translateModelId`. El test `useModel.test.ts` (“cascades setDefaultModel…”) confirma esa cascada.
  - `src/renderer/utils/model/resolve.ts:21-33` mantiene `readQuickModel()` y `readTranslateModel()` con `?? chat.default_model_id`. `src/renderer/utils/aiGeneration.ts:35` y `:88` usan `readQuickModel()`, por lo que el asistente rápido y la generación de resúmenes/notas sí caen al modelo por defecto, mientras los componentes React que usan `useDefaultModel()` no.
  - `ProviderList`/`ModelSettings` nuevos añaden categorías independientes correctamente, pero el comportamiento no es homogéneo entre caminos.
- **Impacto:** el usuario puede seleccionar un modelo de conversación y ver que quick/translate se llenan automáticamente aunque no los haya elegido (posible costo/uso inesperado); en otros flujos React esos mismos valores aparecen vacíos. Contradice el requisito de defaults independientes por categoría y la documentación de v0.1.1.
- **Acción:** definir un único contrato: en settings normales, `setDefaultModel` no debe cascadear salvo en onboarding con bandera explícita; eliminar los fallbacks de `resolve.ts` o documentarlos como intencionales y alinear `useModel`. Añadir pruebas de ambos caminos (React y `readQuickModel`/`readTranslateModel`) y actualizar el texto de ayuda si se conserva alguna cascada.

#### M-04 — Identidad residual “Cherry Studio / Cherry Support” en prompts y textos fuera de i18n (INCOMPLETO v0.1.1)

- **Evidencia:** aunque los catálogos en-US/es-MX están limpios y los recursos de los tres asistentes están rebrandeados, quedan textos de runtime/fuera de i18n:
  - `src/main/ai/tools/genUi.ts:12` — “built from Cherry Studio's design-system components”.
  - `src/main/ai/runtime/piDurable/durableSandbox.ts:42,313` — “Cherry Studio asks the user to approve…”.
  - `src/renderer/components/chat/panes/profile/useProfileStarters.ts:25,41` — prompts que dicen “Cherry Studio Agent / Cherry Studio Assistant”.
  - `src/renderer/utils/resourceCatalog/autoConfigure.ts:50` — “in Cherry Studio”.
  - `src/renderer/components/resourceCatalog/dialogs/edit/AgentEditDialog.tsx:822-825` — texto de respaldo `t(..., 'Shell commands are unavailable to Cherry Support...')`; la clave i18n existente ya dice CHATSY Support, pero el fallback heredado sigue ahí.
  - `src/main/ai/toolApproval/userDataSqliteGuard.ts:41` — razón de bloqueo “Cherry Studio user data”.
  - `resources/builtin-agents/cherry-assistant/product-manifest.json` — `package.name: CherryStudio` y homepage CherryHQ (relacionado con A-03).
- **Impacto:** los modelos pueden autodenominarse Cherry Studio o referirse a funciones de Cherry Support en respuestas/sugerencias; la promesa de identidad CHATSY no es total en prompts de sistema y mensajes de respaldo. No afecta seguridad ni datos.
- **Acción:** actualizar los textos/prompts anteriores a CHATSY STUDIO/CHATSY Support; cambiar el fallback de `AgentEditDialog` y cualquier prueba que lo fije; si se cambia el prompt de `useProfileStarters`, incrementar `AGENT_SUGGESTIONS_VERSION` para invalidar cachés de sugerencias existentes. Revisar también mensajes heredados de `LegacyBackupManager`/`CherryCloudService` cuando se decida el alcance de compatibilidad.

#### M-05 — Servicio de catálogo remoto de CherryHQ sigue consultando red automáticamente en app empaquetada (PREEXISTING ISSUE, evidencia nueva)

- **Evidencia:** `src/main/services/ProviderRegistryUpdaterService.ts:30-35,40,86-119` se inicializa en fase `WhenReady`, y en `app.isPackaged` programa `check()` a los **30 segundos** y cada **6 horas**. `fetchAndValidate()` obtiene `manifest.json`, `models.json` y `provider-models.json` desde `raw.githubusercontent.com/CherryHQ/cherry-studio/...` o `raw.gitcode.com/CherryHQ/...` con `net.fetch`, sin credenciales. No se modificó en v0.1.1.
- **Impacto:** contradice una lectura estricta de “sin solicitudes externas automáticas” y del aviso de bienvenida según el cual “solo se envían datos a los proveedores de IA que configures” (se envía al menos la petición de metadatos/IP/User-Agent a CherryHQ/GitCode). No envía datos de perfil ni credenciales. La evidencia de NOVA `externalResources: []` mide recursos del renderer y no captura este `net.fetch` del proceso principal si la prueba termina antes de 30 s. Es un riesgo heredado de independencia/offline, no una regresión nueva.
- **Acción:** decisión del propietario: desactivar el actualizador de catálogo remoto, sustituirlo por canal propio o documentarlo explícitamente en el aviso de privacidad y en las pruebas de offline; si se mantiene, verificar en una prueba empaquetada >30 s que la política de privacidad lo refleje. Añadir prueba que confirme si la solicitud ocurre o no según la configuración CHATSY.

### 5.4 Bajos

#### B-01 — Idioma preferido del perfil: límite 80 en UI vs 50 en `AgentLanguageSchema` (NUEVO v0.1.1)

- **Evidencia:** `PersonalProfileFields.tsx:177-179` usa `maxLength={80}` para `preferredLanguage`, que se guarda en `agent.language` (`:16`). `src/shared/data/types/agentLanguage.ts:14` y `src/main/ai/utils/agentLanguage.ts` validan el valor con `AgentLanguageSchema` (`.trim().min(1).max(50)` y una sola línea). Un valor de 51–80 caracteres se guarda y muestra “guardado”, pero al construir el prompt se considera inválido y no se aplica; una cadena vacía se guarda pero `min(1)` la invalida para el prompt.
- **Impacto:** inconsistencia de validación percibida por el usuario; no hay corrupción de datos.
- **Acción:** reutilizar el esquema (máximo 50, sin saltos de línea) o convertir el campo en selector de idiomas; permitir explícitamente vacío como “sin preferencia” y mostrar error de validación antes de guardar.

#### B-02 — Contexto de perfil sin escape dentro de `<user_profile>` y etiquetas fijas en inglés (NUEVO v0.1.1)

- **Evidencia:** `src/main/ai/utils/userProfileContext.ts:19-47` concatena valores de preferencias sin escapar dentro de `<user_profile>…</user_profile>` y usa etiquetas fijas en inglés (`Name:`, `Last name:`, etc.). Solo se activa si `app.user.profile_context_enabled === true` (por defecto `false`), y los campos son controlados por el propio usuario.
- **Impacto:** un valor que contenga `</user_profile>` o saltos de línea puede alterar el delimitador del bloque; la inyección es del propio usuario, por lo que el riesgo es bajo. El texto en inglés puede ser inconsistente con la interfaz es-MX, aunque el modelo lo entiende.
- **Acción:** serializar el contexto como JSON o escapar caracteres delimitadores/saltos de línea; considerar etiquetas localizadas o describir el esquema en el prompt; añadir prueba de valor con `</user_profile>`.

#### B-03 — `CHATSY_VERSION` obsoleta (`0.1.0`) y sin uso (NUEVO/INCOMPLETO v0.1.1)

- **Evidencia:** `src/shared/utils/constants.ts:6` define `CHATSY_VERSION = '0.1.0'` aunque `package.json`, `app.asar`, `latest.yml`, `product-manifest.json` y `release-history.json` están en `0.1.1`. No se encontró ningún uso de `CHATSY_VERSION` en el código actual.
- **Impacto:** deuda de versión; si en el futuro se usa para mostrar versión o firmar/identificar builds, reportará 0.1.0. No afecta los artefactos actuales porque no se referencia.
- **Acción:** actualizar a `0.1.1` o eliminarla y derivar la versión de `app.getVersion()`/`package.json` con una prueba de consistencia.

#### B-04 — Cobertura de pruebas insuficiente en rutas nuevas y de seguridad (NUEVO v0.1.1)

- **Evidencia:**
  - No hay pruebas para `profile.fetch_avatar_url`, `profile.get_clipboard_avatar` ni para la rama `kind: 'preset'` de `profile.set_avatar` (búsqueda en `src/*test*` sin coincidencias); `profile.test.ts` solo cubre imagen/emoji/default.
  - No hay prueba de `PersonalProfileFields` ni de persistencia de los 14 campos; no se cubrió la sincronización del formulario si las preferencias cargan después del montaje.
  - No hay prueba de integración de `TopicListBody` para duplicar (documentado por NOVA en `docs/chatsy/UX_FEATURES_V011.md`).
  - No hay prueba específica del orden prioritario de `ProviderList` (`chatsy-home`, Command Code, OpenCode, locales); la suite existente pasa, pero no asegura la nueva priorización.
  - Las pruebas de `TopicNamingService` aún validan el fallback a CherryAI (M-02); `oxlint`/`oxfmt` se ejecutaron solo sobre archivos cambiados (no se ejecutó `pnpm test` completo en esta auditoría).
- **Impacto:** regresiones en la importación de avatares, privacidad, defaults independientes o duplicado podrían no detectarse antes de empaquetar.
- **Acción:** añadir pruebas de rechazo/aceptación para fetch de avatar (URL privada, redirección, MIME, tamaño), clipboard, preset, consentimiento no marcado, defaults independientes, prioridad de proveedores y una prueba de integración de duplicado; ejecutar la suite completa en el siguiente ciclo autorizado.

---

## 6. Regresiones y cambios de comportamiento

- **Sin eliminaciones de código:** el diff de v0.1.1 no elimina archivos fuente; los cambios son aditivos/actualizaciones de identidad, onboarding, perfil, seeders, i18n, modelos y una acción de menú. No se encontraron síntomas de pérdida de funcionalidades base en los módulos revisados.
- **Cambios intencionales de comportamiento a documentar:**
  - En perfiles nuevos los modelos predeterminados quedan `null` hasta ser elegidos; ya no se siembra `cherryai::qwen`. Esto es correcto según el requisito, pero combinado con M-02 deja el fallback de nombres automáticos apuntando a un modelo ausente.
  - `useDefaultModel` ya no lee quick/translate desde el modelo por defecto, pero `resolve.ts` y la cascada de `setDefaultModel` aún lo hacen (M-03). Es una inconsistencia de implementación, no una regresión de datos.
  - Los defaults de traducción `zh-cn` intactos migran a `es-mx`; las selecciones personalizadas se conservan (verificado por prueba). Es el comportamiento correcto.
  - La identidad de los asistentes stock se migra solo con coincidencia exacta; las personalizaciones se preservan (verificado por código y prueba).
- **Riesgo de regresión funcional principal:** nombrado automático de conversaciones cuando no hay quick/default model válido (M-02); y comportamiento inconsistente de quick/translate entre componentes React y utilidades no-React (M-03).

---

## 7. Matriz de riesgos de seguridad y privacidad

| Riesgo | Origen | Estado v0.1.1 | Evidencia |
|---|---|---|---|
| SSRF / redirecciones a red local en importación de avatar URL | Nuevo | **Abierto (A-01)** | `profile.ts:24-46`; existe `remoteFetch`/`remoteUrlSafety` sin usar |
| Denial of service por respuesta HTTP grande antes del límite | Nuevo | **Abierto (A-01)** | `arrayBuffer()` completo antes de validar 10 MB |
| Aceptación de política sin clic afirmativo | Nuevo/incompleto | **Abierto (M-01)** | `OnboardingPage.tsx:80,152-171,395` |
| Envío de perfil a IA sin opt-in | Nuevo | **Mitigado** — `profile_context_enabled` default `false`, solo `buildAgentPrompt`/`assembleSystemPrompt` cuando es `true`; sin uso en telemetría | `preferenceSchemas.ts:879`; `userProfileContext.ts:19` |
| Inyección de delimitadores en contexto de perfil | Nuevo/bajo | **Abierto (B-02)** | `userProfileContext.ts:44-46` |
| Consulta automática a CherryHQ desde app empaquetada | Heredado | **Abierto (M-05)** | `ProviderRegistryUpdaterService.ts:30-35,86-119` |
| Credenciales de proveedores en SQLite en claro | Heredado | **Abierto (A-06)** | `docs/chatsy/SECURITY.md`; sin cambios en v0.1.1 |
| CORS abierto del gateway / broadcast de deep links | Heredado | **Abierto (A-06)** | `apiGateway/app.ts:108-110`; `ProtocolService.ts:220-248` |
| `safeStorage` Linux `basic_text` sin keyring | Heredado | **Abierto (A-06)** | `remoteAccess/deviceIdentity.ts:35-37`; `localAgentCredentials.ts:63-64` |
| Artefactos sin firma Authenticode | Heredado | **Abierto (A-02)** | `Get-AuthenticodeSignature`: `NotSigned` |
| Secretos/credenciales nuevos en el diff | — | **Sin hallazgos** | Escaneo de líneas añadidas: 0 coincidencias; sin nuevos paquetes/lockfile |
| Validación de IPC de perfil | Nuevo | **PASS** | `IpcApiService.ts:54-62` + `validateSender`; `IpcRouter.ts` Zod por ruta; esquemas estrictos en `profile.ts` |
| Limpieza de archivos internos de avatar | Nuevo | **PASS** | `ProfileService` mutex/retiro y `entityImageBinding` con compensación; pruebas de perfil 9/9 |

---

## 8. Funcionalidades verificadas y pendientes

### 8.1 Verificadas (código, estáticas o pruebas unitarias/componentes)

- [x] Identidad de recursos y prompts base de CHATSY Assistant, CHATSY Support y CHATSY Doctor; migrador de nombres/avatares stock con preservación de personalizaciones; pruebas main.
- [x] Pantalla de bienvenida con tres opciones, aviso local de privacidad y exclusión de proveedores Cherry gestionados de la elegibilidad; pruebas de onboarding.
- [x] Perfil de 14 campos en preferencias existentes; contexto de IA opcional desactivado por defecto; pruebas de `userProfileContext` y `profile` (con excepciones B-01/B-02/B-04).
- [x] Avatar local con recorte/WebP, emoji, presets, portapapeles y retiro seguro de archivo previo; validación Zod y pruebas de propiedad de avatar. Importación por URL presente pero **falla seguridad** (A-01).
- [x] CHATSY HOME: proveedor custom editable, siembra única sin sobrescritura, URL local, prueba de seeders; prioridad de proveedores en `ProviderList`.
- [x] Defaults por categoría: UI y hook añaden razonamiento, programación, visión y embeddings; `ModelService` y `useModel.test` pasan; CherryAI default retirado del seeding básico (con M-02/M-03 pendientes).
- [x] Traductor es-MX: lengua independiente, detección de español como es-MX, migración de defaults intactos, preservación de personalización `fr-fr`; pruebas de preferencias, seeder y `useDetectLang`.
- [x] es-MX: 7,775 claves renderer y 425 main completas, placeholders/etiquetas alineados, términos prohibidos eliminados; `i18n-check` completo (166,594 traducciones), branding, proveedores y conocimiento integrado.
- [x] Acción “Duplicar conversación”, endpoint `POST /topics/:id/duplicate` existente con `nodeId`, `canDuplicate` y refresco de temas; pruebas unitarias de menú/acción.
- [x] Integridad SHA-256/SHA-512 de artefactos, correspondencia `app.asar` ↔ `out/` (4,655 archivos), ausencia de mapas/fuentes/secretos en el paquete y versión 0.1.1 en los artefactos.
- [x] `pnpm typecheck`, oxlint/oxfmt sobre cambios, y suites dirigidas main/renderer ejecutadas en esta auditoría.

### 8.2 Pendientes / no verificadas en esta auditoría

- [ ] `pnpm build` y empaquetado reproducibles desde HEAD (NOVA reporta éxito; no se reejecutó).
- [ ] Arranque real de `CHATSY-STUDIO-0.1.1-win-x64-portable.exe` y `win-unpacked` en perfil aislado; verificación visual de bienvenida, perfil/avatares y es-MX; CHATSY HOME desconectado.
- [ ] Instalación NSIS, desinstalación, actualización, accesos directos, `%APPDATA%\ChatsyStudio`, protocolos `chatsy://`/`cherrystudio://` en VM Windows limpia.
- [ ] Validación Linux x64 real (AppImage/deb/rpm, X11/Wayland, GPU, acceso remoto, gateway).
- [ ] Pruebas en vivo de proveedores con credenciales del propietario (CHATSY HOME, Command Code, OpenCode; streaming, tool calling, razonamiento, cancelación, ACP, cuota/ToS).
- [ ] Prueba de privacidad/consentimiento corregida tras M-01; prueba offline >30 s en app empaquetada tras decisión sobre M-05.
- [ ] Pruebas de integración faltantes de B-04 (fetch/clipboard/preset de avatar, campos de perfil, prioridad de proveedores, `TopicListBody` duplicado, migración de modelos de agentes).
- [ ] Flujos de actualización y enlaces heredados si el propietario decide conservarlos; decisión documentada sobre independencia total de CherryHQ.

---

## 9. Recomendaciones priorizadas

### P0 — Antes de cualquier distribución fuera de pruebas internas

1. Corregir **A-01** (SSRF y lectura sin límite en avatar URL) o deshabilitar temporalmente la importación por URL; añadir pruebas de regresión de seguridad.
2. Corregir **M-01** (consentimiento explícito en bienvenida) y **M-02** (eliminar fallback CherryAI y migrar agentes).
3. Resolver condiciones heredadas de liberación: firma Authenticode (**A-02**), metadatos propios (**A-03**), actualizador/legacy y `app-update.yml` (**A-04**), retirada comercial completa (**A-05**) y aceptación formal o mitigación de riesgos heredados (**A-06**).
4. Validar en VM Windows limpia el ciclo instalación/desinstalación/actualización y en Ubuntu x64 real (**C-01**); no declarar soporte Linux hasta contar con evidencia.

### P1 — Antes del siguiente corte interno (v0.1.2)

5. Alinear defaults independientes (**M-03**): quitar cascada implícita o documentarla y eliminar los fallbacks de `resolve.ts`/`useModel`.
6. Completar rebranding de prompts/textos residuales (**M-04**) y actualizar `CHATSY_VERSION` (**B-03**).
7. Decidir y documentar el comportamiento de `ProviderRegistryUpdaterService` (**M-05**) y su reflejo en privacidad/offline.
8. Corregir validación de idioma preferido (**B-01**), escapar contexto de perfil (**B-02**) y ampliar cobertura de pruebas (**B-04**).
9. Corregir la documentación de validación (`CHATSY_STUDIO_BUILD_PROGRESS.md:242,249`) y cualquier afirmación no respaldada por el artefacto.

### P2 — Calidad y preparación de publicación

10. Revisar los otros 17 locales (conservan nombre upstream de forma intencional; decidir política de rebranding o mantener atribución legal separada).
11. Sanitizar rutas locales/usuarios en documentación versionada si el repositorio se compartirá (heredado M-07).
12. Repetir build/empaquetado reproducible y regenerar `latest.yml`/`SHA256SUMS.txt` después de todas las correcciones; firmar antes de publicar.

---

## 10. Correcciones propuestas para NOVA (sin implementar en esta auditoría)

| Prioridad | Archivo / componente | Cambio propuesto |
|---|---|---|
| P0 | `src/main/ipc/handlers/profile.ts` | Reemplazar `fetch` de avatar por `fetchRemoteBytes`/`resolveRemoteFetchUrl` con `allowPrivateNetwork:false`, `maxBytes: 10MB`, `maxRedirects` acotado, MIME allowlist y decodificación segura en main; límite de streaming y manejo de redirects. Añadir pruebas de rechazo SSRF/DoS. |
| P0 | `src/renderer/windows/main/onboarding/OnboardingPage.tsx` | `privacyAccepted` inicial `false`; persistir `policy_version` solo tras clic afirmativo; no escribir aceptación al omitir; pruebas de casilla no marcada y actualización de aviso. |
| P0 | `src/main/services/TopicNamingService.ts`, `cherryaiDefaultModelSeeder.ts` | Eliminar `CHERRYAI_DEFAULT_UNIQUE_MODEL_ID` como fallback de naming; migrar `agentTable.model = cherryai::qwen` en seeders de actualización; actualizar pruebas de TopicNaming y perfiles 0.1.0. |
| P0 | `package.json`, `electron-builder.yml`, recursos de marca, `docs/chatsy/CHATSY_STUDIO_BUILD_PROGRESS.md` | Metadatos propios (empresa, copyright, descripción, autor, homepage, maintainer, manifiesto); corregir las afirmaciones de `FileDescription` y `externalResources`. |
| P0 | `electron-builder.yml`, `resources/cherry-studio/`, UI de actualización | Desactivar/retirar `app-update.yml`/notas/enlaces/puente legacy y feeds Cherry; fijar `--publish never` en scripts/documentación. |
| P0 | i18n es-MX/en-US y `src/main/ipc/handlers/cherryCloud.ts` | Eliminar textos de suscripción Cherry AI (“suscríbete”) y bloquear/retirar `cherry_cloud.subscription.start`; pruebas de no-regresión. |
| P1 | `src/renderer/hooks/useModel.ts`, `src/renderer/utils/model/resolve.ts`, `aiGeneration.ts` | Unificar contrato de defaults independientes; quitar cascada implícita en settings normales y fallbacks no documentados; conservar cascada solo en onboarding si se decide. |
| P1 | `genUi.ts`, `durableSandbox.ts`, `useProfileStarters.ts`, `autoConfigure.ts`, `AgentEditDialog.tsx`, `userDataSqliteGuard.ts` | Rebrandear prompts/textos residuales a CHATSY STUDIO/CHATSY Support; incrementar versión de caché de starters si cambia el prompt. |
| P1 | `src/renderer/components/PersonalProfileFields.tsx` | Reutilizar `AgentLanguageSchema`/límite 50 y manejo de vacío; validar antes de guardar; contemplar sincronización de formulario si la preferencia cambia al cargar. |
| P1 | `src/main/ai/utils/userProfileContext.ts` | Escapar delimitadores/saltos o serializar como JSON; pruebas de valor con `</user_profile>`. |
| P1 | `src/shared/utils/constants.ts` | Actualizar `CHATSY_VERSION` a `0.1.1` o derivarla de la versión de app; prueba de consistencia de versión. |
| P1 | Pruebas | Añadir suites para fetch/clipboard/preset de avatar, consentimiento de privacidad, defaults independientes, prioridad de proveedores, migración de agentes y duplicado desde `TopicListBody`. |
| P1 | `ProviderRegistryUpdaterService.ts` / privacidad | Decidir si se desactiva, se sustituye por canal propio o se documenta en privacidad; prueba empaquetada de comportamiento offline >30 s. |

---

## 11. Conclusión

CHATSY STUDIO v0.1.1 cumple el núcleo funcional de la MISIÓN 004 en código y artefactos Windows x64: identidad de asistentes, bienvenida, perfil de 14 campos, avatares (salvo la importación por URL), CHATSY HOME, priorización de proveedores, categorías de modelos, traductor es-MX, localización, duplicado de conversaciones y pruebas dirigidas en verde. Los artefactos son íntegros y corresponden al `out/` actual. Sin embargo, **no está listo para distribución pública** y requiere las condiciones de la sección 1.1: cerrar la vulnerabilidad de importación de avatar por URL, corregir el consentimiento de privacidad, eliminar los restos de CherryAI y completar las condiciones heredadas de firma, metadatos, actualizador, comercialización, seguridad y validación Linux/VM limpia.

**Veredicto final: `APPROVED WITH CONDITIONS`** — apto únicamente como candidato interno Windows x64 v0.1.1 bajo las condiciones indicadas.
